#!/usr/bin/env python3
"""Canvas server: a browser tab that shows the boards Claude writes.

    socratic-canvas start <name>                  # the usual way (bin/socratic-canvas)
    python3 canvas/server.py [SESSION_DIR] [--port 8642]
    python3 canvas/server.py --render BOARD [--events FILE]  # the board as served, for the headless selftest

Claude writes self-contained HTML boards to SESSION_DIR/boards/NNN-slug.html.
The viewer at http://127.0.0.1:8642 jumps to each new board as it appears and
reloads a board when its file changes. What the learner does inside a board
(predictions, hints opened, JavaScript errors) is appended to
SESSION_DIR/events.jsonl, which Claude reads; sketches land in
SESSION_DIR/sketches/ as PNG files Claude can look at. The chat lives on the boards, one thread under each step:
the learner's messages go to SESSION_DIR/chat.jsonl with their thread (board and step), canvas/chat.py hands them to
Claude (a plugin monitor), and Claude's replies land in the same file and are streamed back to the viewer, which hands
each board its own threads.

Standard library only. GET /session says which session a server serves, its pid and its code (a hash of this
file), so socratic-canvas can tell a server of this session from a stale one.

A server outlives the edits to its own code: one started before a change kept running the old code while the boards
it served got the new board.js, and the two disagreed in silence (2026-12-18: the server dropped the `recall` tag
a new board put on the learner's answer, so the answer woke Claude, who graded it in the chat, while the board waited
for an answer it never saw). So a server that sees this file change, into code that compiles, starts again on it.
"""

import argparse
import base64
import binascii
import hashlib
import json
import os
import re
import sys
import threading
import time
from datetime import datetime
from html.parser import HTMLParser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from urllib.parse import unquote, urlsplit

SELF = Path(__file__).resolve()
HERE = SELF.parent
RELOAD_S = 1.0  # how often the server looks at its own file
POLL_S = 0.25  # how often the stream looks at the boards directory
CHAT_POLL_S = 0.1  # how often it looks at chat.jsonl: a reply should feel immediate
PING_S = 15  # a ping event: the server notices a dead connection, the viewer a stream gone quiet
MAX_EVENT = 1 << 20  # bytes
MAX_SKETCH = 8 << 20  # a sketch pad's PNG, base64-encoded
MAX_CHAT = 8000  # characters in one chat message
LISTEN_S = 8.0  # the chat is on while canvas/chat.py's heartbeat (every 2 s) is younger than this
HEAD = re.compile(r"<head(?:\s[^>]*)?>", re.I)
DOCTYPE = re.compile(r"<!doctype[^>]*>", re.I)


def code_hash(src):
    return hashlib.sha1(src).hexdigest()[:12]


CODE = code_hash(SELF.read_bytes())  # the code this process runs


def new_code(path, code):
    """Whether the file on disk is no longer the code this process runs, and compiles (a half-written edit waits)."""
    try:
        src = path.read_bytes()
        if code_hash(src) == code:
            return False
        compile(src, str(path), "exec")
        return True
    except (OSError, SyntaxError, ValueError):
        return False


def reload_on_change():
    """Start again on this file's new code once it changes: the listening socket closes with the old process, the new
    one opens it again, and the viewer's stream reconnects."""
    while True:
        time.sleep(RELOAD_S)
        if new_code(SELF, CODE):
            print("canvas: server.py changed: starting again on the new code", flush=True)
            os.execv(sys.executable, [sys.executable, str(SELF), *sys.argv[1:]])


def inject(html, past=None, src="/board.js", before=""):
    """A board with board.js injected first thing in its <head>, so every board gets the same helpers. The
    headless selftest serves boards through this too (`--render`), so a tested board is the board served.
    `past` (the board's own events, from `past_events`) goes in ahead of board.js as JSON, so a board loaded again
    shows what the learner did on it from its first paint, with no fetch to wait for. `<` is escaped, so no
    text the learner typed can end the script element. The static demo (canvas/demo.py) gives board.js's path
    relative to the board, and `before`: its stand-in for the server, ahead of board.js."""
    m = HEAD.search(html) or DOCTYPE.search(html)
    i = m.end() if m else 0
    tag = before + f'<script src="{src}"></script>'
    if past is not None:
        data = json.dumps(past).replace("<", "\\u003c")
        tag = f'<script type="application/json" id="board-past">{data}</script>' + tag
    return html[:i] + tag + html[i:]


def past_events(lines, name):
    """Board `name`'s own events among events.jsonl's `lines`, oldest first, errors left out: what the learner did
    on it before this page load. A board loaded again (a reload, an edited board, a resumed session) replays them,
    so its picks and verdicts are back (issue #4: the buttons were unmarked on a board answered minutes before)."""
    out = []
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:  # a damaged line, or one caught mid-write
            continue
        if isinstance(e, dict) and e.get("board") == name and e.get("type") != "error":
            out.append({k: e[k] for k in ("t", "type", "data") if k in e})
    return out


class BoardMeta(HTMLParser):
    """Collects <title> and <meta name=... content=...> from a board."""

    def __init__(self):
        super().__init__()
        self.meta, self.title, self._in_title = {}, "", False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title":
            self._in_title = True
        elif tag == "meta" and a.get("name"):
            self.meta[a["name"].lower()] = a.get("content") or ""

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def write_line(path, record):
    """Append one JSON line in a single write, UTF-8 whatever the locale. chat.jsonl has other writers (canvas/chat.py:
    the monitor, the reply tool, the hook), and O_APPEND keeps whole writes apart. Text the encoder refuses (a lone
    surrogate from a paste) is written escaped rather than failing the request."""
    try:
        data = (json.dumps(record, ensure_ascii=False) + "\n").encode("utf-8")
    except UnicodeEncodeError:
        data = (json.dumps(record) + "\n").encode("ascii")
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        os.write(fd, data)
    finally:
        os.close(fd)


def listening(session):
    """Whether a chat monitor (canvas/chat.py --watch, in a Claude Code session) is reading this session's chat."""
    try:
        return time.time() - (session / ".chat-listening").stat().st_mtime < LISTEN_S
    except OSError:
        return False


def board_paths(session):
    return sorted((session / "boards").glob("*.html"))


def status(session):
    """status.txt, one line of progress for boards made before <meta name="progress">, e.g. 'Q3 of 8'."""
    try:
        return (session / "status.txt").read_text(errors="replace").strip().splitlines()[0][:200]
    except (OSError, IndexError):
        return ""


def signature(session):
    sig = []
    for path in [session / "status.txt", *board_paths(session)]:
        try:
            sig.append((path.name, path.stat().st_mtime_ns))
        except OSError:  # absent, or vanished between listing and stat
            pass
    return sig


def viewed(session):
    """The boards the learner has had on screen, by their `view` events: the viewer's memory of it, after a reload."""
    out = set()
    try:
        with open(session / "events.jsonl", encoding="utf-8", errors="replace") as f:
            for line in f:
                if '"view"' not in line:
                    continue
                try:
                    e = json.loads(line)
                except ValueError:
                    continue
                if isinstance(e, dict) and e.get("type") == "view" and isinstance(e.get("board"), str):
                    out.add(e["board"])
    except OSError:  # no events yet
        pass
    return out


def boards(session):
    out, seen = [], viewed(session)
    for path in board_paths(session):
        try:
            parser = BoardMeta()
            parser.feed(path.read_text(errors="replace")[:8192])
            out.append({
                "name": path.name,
                "mtime": str(path.stat().st_mtime_ns),  # a string: JS numbers would round it
                "title": parser.title.strip() or path.stem,
                "kind": parser.meta.get("kind", ""),
                "source": parser.meta.get("source", ""),
                "progress": parser.meta.get("progress", ""),  # e.g. "Q3 of 8"; the warm-up is Q1
                "viewed": path.name in seen,
            })
        except OSError:
            pass
    return out


def host_ok(headers, port):
    """The request names this server. Without this, a page whose domain re-resolves to 127.0.0.1 (DNS rebinding)
    could read the session's records, learner.md and events.jsonl included, as if it were the viewer."""
    return headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}")


def origin_ok(headers, port):
    """A write comes from the canvas's own pages. Any other page open in the learner's browser can otherwise POST
    to 127.0.0.1 and put text into events.jsonl, which Claude reads at every message. Browsers send Origin on
    every POST; a client with none (curl, a script on this machine) is allowed."""
    origin = headers.get("Origin")
    return origin is None or origin in (f"http://127.0.0.1:{port}", f"http://localhost:{port}")


class Handler(BaseHTTPRequestHandler):
    session: Path  # set in main()
    port: int  # set in main()
    lock = threading.Lock()

    def do_GET(self):
        if not host_ok(self.headers, self.port):
            return self.send_error(HTTPStatus.FORBIDDEN)
        path = unquote(urlsplit(self.path).path)
        if path == "/":
            self.send_file(HERE / "viewer.html")
        elif path == "/board.js":
            self.send_file(HERE / "board.js")
        elif path == "/stream":
            self.stream()
        elif path == "/session":
            self.send_body(json.dumps({"session": str(self.session), "pid": os.getpid(), "code": CODE}).encode(), "application/json")
        elif path.startswith("/s/"):
            target = (self.session / path[3:]).resolve()
            if not target.is_relative_to(self.session) or not target.is_file():
                self.send_error(HTTPStatus.NOT_FOUND)
            elif target.parent == self.session / "boards" and target.suffix == ".html":
                self.send_board(target)
            else:
                self.send_file(target)
        else:
            self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in ("/event", "/sketch", "/chat"):
            return self.send_error(HTTPStatus.NOT_FOUND)
        if not (host_ok(self.headers, self.port) and origin_ok(self.headers, self.port)):
            return self.send_error(HTTPStatus.FORBIDDEN)
        n = int(self.headers.get("Content-Length") or 0)
        if n > (MAX_SKETCH if path == "/sketch" else MAX_EVENT):
            return self.send_error(HTTPStatus.REQUEST_ENTITY_TOO_LARGE)
        try:
            event = json.loads(self.rfile.read(n))
            if not isinstance(event, dict):
                raise ValueError
            if path == "/chat":
                return self.save_chat(event)
            if path == "/sketch":
                event = self.save_sketch(event)
        except (ValueError, binascii.Error):
            return self.send_error(HTTPStatus.BAD_REQUEST)
        event.pop("t", None)
        record = {"t": datetime.now().astimezone().isoformat(timespec="seconds"), **event}
        with self.lock:
            write_line(self.session / "events.jsonl", record)
        if path == "/sketch":
            return self.send_body(json.dumps(event["data"]).encode(), "application/json")
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def save_chat(self, event):
        """A learner's chat message, to SESSION/chat.jsonl, with its thread: the board and the step it was written
        under (a step's number, or "end" for the thread at the board's end), and the step's heading for Claude.
        `cid` is the board's own id for it, so the board can match the line streamed back to the message it shows."""
        text = event.get("text")
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_CHAT:
            raise ValueError
        step = event.get("step")
        if not ((isinstance(step, int) and not isinstance(step, bool) and 1 <= step <= 999) or step == "end"):
            step = "end"  # no step named: the board's own thread
        record = {"t": datetime.now().astimezone().isoformat(timespec="milliseconds"), "from": "learner",
                  "text": text.strip(), "board": str(event.get("board") or "")[:200], "step": step,
                  "cid": str(event.get("cid") or "")[:64]}
        label = event.get("label")
        if isinstance(label, str) and label.strip():
            record["label"] = " ".join(label.split())[:120]
        recall = event.get("recall")
        if isinstance(recall, str) and recall.strip():
            record["recall"] = recall.strip()[:64]  # a recall's answer, written in its thread: the board checks it
        cols = event.get("cols")
        if isinstance(cols, int) and 20 <= cols <= 400:
            record["cols"] = cols  # the thread's width in monospace characters, for Claude's diagrams
        with self.lock:
            write_line(self.session / "chat.jsonl", record)
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def save_sketch(self, event):
        """Write a sketch pad's PNG to SESSION/sketches/; the logged event keeps only the file name."""
        head, _, b64 = str(event.pop("png", "")).partition(",")
        if head != "data:image/png;base64":
            raise ValueError
        stem = re.sub(r"[^A-Za-z0-9_-]", "", Path(str(event.get("board", "board"))).stem) or "board"
        name = f"{stem}-{datetime.now():%H%M%S}.png"
        (self.session / "sketches").mkdir(exist_ok=True)
        (self.session / "sketches" / name).write_bytes(base64.b64decode(b64, validate=True))
        return {"board": event.get("board"), "type": "sketch", "data": {"file": f"sketches/{name}"}}

    def send_board(self, path):
        try:
            with open(self.session / "events.jsonl", encoding="utf-8", errors="replace") as f:
                past = past_events(f, path.name)
        except OSError:  # no events yet
            past = []
        self.send_body(inject(path.read_text(errors="replace"), past).encode(), "text/html")

    def send_file(self, path):
        self.send_body(path.read_bytes(), guess_type(path.name)[0] or "application/octet-stream")

    def send_body(self, body, ctype):
        if ctype.startswith("text/"):
            ctype += "; charset=utf-8"
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def chat_lines(self, pos):
        """chat.jsonl's complete lines from byte `pos` on, and the offset after them."""
        try:
            with open(self.session / "chat.jsonl", "rb") as f:
                f.seek(pos)
                data = f.read()
        except OSError:
            return [], pos
        end = data.rfind(b"\n") + 1
        lines = []
        for line in data[:end].splitlines():
            try:
                lines.append(json.loads(line))
            except ValueError:
                pass
        return lines, pos + end

    def stream(self):
        """Server-sent events: the board list, re-sent whenever a board appears or changes, and the chat, whole on
        connect (`reset`), then each new line as it is written; and whether a chat monitor is listening, on connect
        and whenever that changes."""
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        sent, last, pinged, looked = None, None, time.monotonic(), 0.0
        chat_pos, reset, heard = 0, True, None
        try:
            while True:
                try:
                    if (self.session / "chat.jsonl").stat().st_size < chat_pos:
                        chat_pos, reset = 0, True  # cut short or replaced: send it whole again
                except OSError:
                    if chat_pos:
                        chat_pos, reset = 0, True  # removed
                lines, chat_pos = self.chat_lines(chat_pos)
                if lines or reset:
                    # Escaped to ASCII: a lone surrogate (half an emoji, pasted) cannot be encoded as UTF-8, and
                    # failing here broke the stream for every viewer, every time it reconnected (QA, 2026-12-11).
                    data = json.dumps({"reset": reset, "lines": lines})
                    self.wfile.write(f"event: chat\ndata: {data}\n\n".encode())
                    reset, pinged = False, time.monotonic()
                if time.monotonic() - looked >= POLL_S:
                    looked = time.monotonic()
                    on = listening(self.session)
                    if on != heard:  # whether Claude reads the chat: the boards show their threads and say "the chat"
                        self.wfile.write(f"event: listening\ndata: {json.dumps({'on': on})}\n\n".encode())
                        heard, pinged = on, time.monotonic()
                    sig = signature(self.session)
                    # Send only once the directory has held still for one poll, so a
                    # board caught mid-write is not shown half-finished.
                    if sig == last and sig != sent:
                        data = json.dumps({"session": self.session.name, "status": status(self.session),
                                           "boards": boards(self.session)}, ensure_ascii=False)
                        self.wfile.write(f"event: boards\ndata: {data}\n\n".encode())
                        sent, pinged = sig, time.monotonic()
                    last = sig
                if time.monotonic() - pinged > PING_S:
                    self.wfile.write(b"event: ping\ndata: {}\n\n")
                    pinged = time.monotonic()
                time.sleep(CHAT_POLL_S)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_request(self, code="-", size="-"):
        pass  # errors still reach stderr through log_error


def main():
    ap = argparse.ArgumentParser(description="Canvas server for learning sessions.")
    home = Path(os.environ.get("SOCRATIC_HOME") or Path.home() / "socratic-sessions")
    ap.add_argument("session", nargs="?", default=str(home / "scratch"),
                    help="session directory, created if missing (default: $SOCRATIC_HOME/scratch, "
                         "SOCRATIC_HOME defaulting to ~/socratic-sessions)")
    ap.add_argument("--port", type=int, default=8642)
    ap.add_argument("--render", metavar="BOARD", help="print BOARD as it is served (board.js injected) and exit")
    ap.add_argument("--events", metavar="FILE", help="with --render: an events.jsonl ('-' for stdin) whose events "
                                                     "for BOARD it is served with, as the server would")
    args = ap.parse_args()
    if args.render:
        past = None
        if args.events:
            with (sys.stdin if args.events == "-" else open(args.events, encoding="utf-8", errors="replace")) as f:
                past = past_events(f, Path(args.render).name)
        sys.stdout.buffer.write(inject(Path(args.render).read_text(errors="replace"), past).encode())
        return

    session = Path(args.session).resolve()
    for sub in ("boards", "assets"):
        (session / sub).mkdir(parents=True, exist_ok=True)
    Handler.session, Handler.port = session, args.port
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"canvas: http://127.0.0.1:{args.port}  ·  session {session}", flush=True)
    threading.Thread(target=reload_on_change, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
