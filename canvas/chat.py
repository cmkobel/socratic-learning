#!/usr/bin/env python3
"""The canvas's chat, wired into a running Claude Code session: a monitor to listen, a tool to speak.

The chat lives on the boards: every step of a board has a thread under it, and the board's end has one more (the
creator, 2026-12-18: the side chat "lives its own life", its timeline apart from the board's). A thread is named by
its board and its step, a step's number from 1 or "end", and every learner and Claude line in chat.jsonl carries both.

    chat.py --watch      the plugin's `socratic-chat` monitor: one line per learner message, and one per commitment
                         on a board (a recall checked, a prediction locked in, a Show me try, the warm-up done or done
                         again, a comment saved, a sketch sent, an error on the board), each of which reaches Claude as
                         a notification
    chat.py              the plugin's `socratic-chat` MCP server, whose one tool, `reply`, writes Claude's answer
    chat.py --status     the plugin's PreToolUse hook (run by hooks/chat-status.sh): while a message waits for its
                         answer, what Claude is doing ("reading sources.md") shows in place of "Claude is thinking…"

The learner types in the canvas; the canvas server appends the message to SESSION/chat.jsonl; the watcher sees the
new line and prints it. Claude answers with `reply`, which appends to the same chat.jsonl, and the canvas server
streams it to the viewer. The file is the only link: neither process needs the other, or the canvas, to start.

Both run outside the sandbox, as Claude Code starts every monitor and MCP server, so they can ask the canvas which
session it serves and write to the session folder, which a sandboxed shell cannot. Neither needs a channel: those
are off by default in Team and Enterprise organizations (tried 2026-12-11), and a custom one needs a
development flag at every start.

Which session: the one the canvas server on SOCRATIC_PORT (default 8642) serves, asked at GET /session. What has
been delivered is kept in SESSION/.chat-delivered (a byte offset), so a restart of Claude Code neither repeats
messages nor drops the ones sent while it was away.

Whose: one Claude Code session's monitor serves a session's chat, never two. The offset is shared, so two monitors on
one session raced for each message, and a window that had finished one session took the first message of a session
another window had just started (2026-12-20). The Claude that starts or resumes a session owns its chat while it
runs (`socratic-canvas start` writes SESSION/.chat-owner); with no owner running (self-serve, or its window closed),
the monitor already listening keeps it while its heartbeat in SESSION/.chat-listening is fresh and its process alive.
Any other monitor stands aside, reading nothing, until that changes.

The monitor starts again on its own file's new code when it changes (a monitor otherwise runs the code it started
with until Claude Code restarts, and a learner's answer was misread by an old one, 2026-12-18); the offsets above
make that seamless. The MCP server does not: a new process would miss the client's handshake.

Standard library only.
"""

import hashlib
import json
import os
import re
import sys
import threading
import time
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

SELF_PATH = Path(__file__).resolve()
CODE = hashlib.sha1(SELF_PATH.read_bytes()).hexdigest()  # the code this process runs
RELOAD_S = 1.0  # how often the monitor looks at its own file
PORT = int(os.environ.get("SOCRATIC_PORT") or 8642)
POLL_S = 0.1  # how often chat.jsonl is read
SESSION_S = 2.0  # how often the canvas is asked which session it serves, once one is known
FIND_S = 1.0  # how often while none is: often enough for a first message, cheap in a session with no canvas
# The canvas is on 127.0.0.1: never look for a proxy, which on macOS can take longer than the timeout below.
LOCAL = urllib.request.build_opener(urllib.request.ProxyHandler({}))
HOME = Path(os.environ.get("SOCRATIC_HOME") or Path.home() / "socratic-sessions")
# Up from a message handed to Claude until its reply: {"session": path, "claude": the Claude Code process}. The hook
# tests for it in the shell before starting Python, since it runs before every tool call of every session with the
# plugin enabled, and writes only for the Claude process whose monitor raised it, not for another session's tools.
WAITING = HOME / ".chat-waiting"
CLAUDE = os.environ.get("CLAUDE_PID", "")  # the Claude Code process this monitor, server or hook belongs to
STALE_S = 30 * 60  # a flag older than this is ignored
# While the monitor runs it touches SESSION/.chat-listening; the canvas server calls the chat on while that is fresh,
# and the viewer and every board then say "the chat" where they would say "the terminal". No monitor (OpenCode, a
# session started before the chat, a monitor that died): the terminal, as before the chat.
HEARTBEAT_S = 2.0
HOLD_S = 3 * HEARTBEAT_S  # a listening monitor whose heartbeat is older than this no longer holds the chat
# The board events that wake Claude: commitments and what the learner hands over. Not hints, steps or views (Claude
# reads those in events.jsonl at its next turn); waking on each would leave no quiet time.
WAKE = {"recall", "predict", "showme", "beliefs", "sketch", "error"}
SURE = {"guess": "guessing", "fair": "fairly sure", "sure": "sure"}
SELF = {"got": "got it", "partly": "partly", "missed": "missed it"}
PROTOCOL = "2025-06-18"  # the MCP revision offered when the client asks for one this server does not know
KNOWN = {"2024-11-05", "2025-03-26", "2025-06-18"}

INSTRUCTIONS = """\
The learner's chat in the socratic canvas. It lives on the boards: every step of a board has its own thread under
it, and the board's end has one more. A message the learner types reaches you as a notification from the
`socratic-chat` monitor, one line per message: `socratic chat · sent HH:MM:SS · board B · step S "heading" · C cols ·
learner: "text"`, where B and S name the thread it was written in (S is a step's number, or `end`). The learner reads
the canvas, not the terminal: answer every such message with the `reply` tool, never in the terminal, giving `board`
and `step` from its line so the answer lands in that thread, under the step it is about. Keep it as short as a
terminal turn in the skill would be. Several messages in one thread get one answer; messages in different threads
get one reply each, in its own thread.

A thread is monospace, like a terminal, and C is its width in characters. Prose wraps by itself. An ASCII diagram,
table or aligned layout goes in a ``` fence: fenced lines are shown exactly as written and never wrapped, so keep
every fenced line within C characters (a wider one scrolls sideways).

The same monitor reports what the learner commits on the boards: `socratic board · sent … · board B · step S ·
predict q4: "…" (fairly sure) → wrong`, a recall checked (the answer the learner wrote in its thread, which does not
come to you as a message, and their own score of it), a Show me try, the warm-up done (each statement right or wrong,
which the warm-up never shows), the warm-up again on the end board, a sketch sent, an error on a board. A board line needs no reply: the board shows its own verdict. Reply
only when it is worth it (a confident error to chase once the learner has seen the verdict, a recall scored "got it"
that misses the idea, a sketch to answer), and then in the thread its line names: for a prediction that is the step
its verdict opened, where the learner now is. You may also start a thread yourself, in any step or at a board's end
(`step: "end"`, for what belongs to the board as a whole)."""

TOOLS = [{
    "name": "reply",
    "description": "Send a message to a thread of the learner's chat in the socratic canvas: the thread under a step "
                   "of a board, or the one at a board's end. The learner reads only the canvas.",
    "inputSchema": {
        "type": "object",
        "properties": {
            "text": {"type": "string", "description": "The message, plain text; line breaks kept."},
            "board": {"type": "string", "description": "The board's file name, as the monitor line gives it "
                                                       "(e.g. 004-bends.html). Left out: the thread of the newest "
                                                       "learner message still waiting for an answer."},
            "step": {"type": ["integer", "string"], "description": "The step's number from 1, as the monitor line "
                                                                   "gives it, or \"end\" for the board's own thread "
                                                                   "at its end. Left out with a board: \"end\"."},
        },
        "required": ["text"],
    },
}]

STEP = re.compile(r"""<section\b[^>]*\bclass\s*=\s*["'][^"']*\bstep\b""", re.I)  # a board's steps, counted


def threads(lines):
    """Each learner and Claude line of chat.jsonl with its thread, (board, step), in file order. A learner line from
    before the threads (2026-12-18) has a board and no step: the board's end. A Claude line from before them has
    neither: it answered the learner line above it, and goes in that thread."""
    out, last = [], None
    for r in lines:
        if not isinstance(r, dict) or r.get("from") not in ("learner", "claude"):
            continue
        if r["from"] == "learner" and r.get("recall"):
            continue  # a recall's answer, written in its thread: the board checks it, and waits for no reply
        board, step = r.get("board"), r.get("step")
        if isinstance(board, str) and board:
            th = (board, step if (isinstance(step, int) and not isinstance(step, bool)) or step == "end" else "end")
        elif r["from"] == "claude" and last:
            th = last
        else:
            continue
        if r["from"] == "learner":
            last = th
        out.append((r, th))
    return out


def waiting(lines):
    """The threads whose newest line is the learner's, oldest first: what still waits for an answer."""
    latest = {}
    for i, (r, th) in enumerate(threads(lines)):
        latest[th] = (i, r["from"])
    return [th for th, _ in sorted(((th, i) for th, (i, who) in latest.items() if who == "learner"), key=lambda x: x[1])]


def read_lines(path):
    out = []
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    pass
    except OSError:
        pass
    return out


def shown_board(session):
    """The board the learner last had on screen, from the newest `view` in events.jsonl, or ''."""
    for r in reversed(read_lines(session / "events.jsonl")):
        if isinstance(r, dict) and r.get("type") == "view" and isinstance(r.get("board"), str):
            return r["board"]
    return ""


def where(th):
    return f"board {th[0]} · " + ("the board's end" if th[1] == "end" else f"step {th[1]}")

out_lock = threading.Lock()


def send(msg):
    with out_lock:
        sys.stdout.write(json.dumps(msg, ensure_ascii=False) + "\n")
        sys.stdout.flush()


def now():
    return datetime.now().astimezone().isoformat(timespec="milliseconds")


def write_line(path, rec):
    """Append one JSON line in a single write: the canvas server, the monitor, the reply tool and the hook all append
    to chat.jsonl, and O_APPEND keeps whole writes apart where buffered ones could interleave. UTF-8 whatever the
    locale; text the encoder refuses (a lone surrogate) is written escaped rather than not at all."""
    try:
        data = (json.dumps(rec, ensure_ascii=False) + "\n").encode("utf-8")
    except UnicodeEncodeError:
        data = (json.dumps(rec) + "\n").encode("ascii")
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        os.write(fd, data)
    finally:
        os.close(fd)


def alive(pid):
    try:
        pid = int(pid)
    except (TypeError, ValueError):
        return False
    if pid <= 0:
        return False
    try:
        os.kill(pid, 0)
    except PermissionError:
        return True  # it exists, under another user
    except OSError:
        return False
    return True


def holder(s):
    """The Claude Code process ("" if unknown) whose monitor holds this session's chat, or None if none does: the
    owner that started or resumed it while that runs, else a monitor already listening, alive, with a fresh beat."""
    def read(name):
        try:
            d = json.loads((s / name).read_text())
            return d if isinstance(d, dict) else {}
        except (OSError, ValueError):
            return {}
    owner = str(read(".chat-owner").get("claude") or "")
    if owner and alive(owner):
        return owner
    lis = read(".chat-listening")
    try:
        fresh = time.time() - (s / ".chat-listening").stat().st_mtime < HOLD_S
    except OSError:
        fresh = False
    if fresh and lis.get("pid") != os.getpid() and alive(lis.get("pid")):
        return str(lis.get("claude") or "")
    return None


class Chat:
    """The session's chat.jsonl: read new learner lines from the delivered offset, append Claude's replies."""

    def __init__(self):
        self.session, self.asked = None, 0.0

    def current(self):
        if time.monotonic() - self.asked > (SESSION_S if self.session else FIND_S):
            self.asked = time.monotonic()
            try:
                with LOCAL.open(f"http://127.0.0.1:{PORT}/session", timeout=0.5) as r:
                    self.session = Path(json.load(r)["session"])
            except (OSError, ValueError, KeyError):
                pass  # no canvas yet, or it is restarting: keep the last session known
        return self.session

    def unread(self):
        """(session, new learner messages, the offset after them): complete lines from the delivered offset on. The
        caller saves the offset with delivered() once the messages are out, so a crash in between repeats them
        rather than losing them."""
        s = self.current()
        if not s:
            return s, [], None
        try:
            pos = int((s / ".chat-delivered").read_text())
        except (OSError, ValueError):
            pos = None
        try:
            size = (s / "chat.jsonl").stat().st_size
        except OSError:
            size = 0
        if pos is None or pos > size:
            # First contact with this session, or its chat was cut short or replaced (a session merged from another
            # machine): an offset past the end would never see another line.
            pos = self.after_last_reply(s)
        try:
            with open(s / "chat.jsonl", "rb") as f:
                f.seek(pos)
                data = f.read()
        except OSError:
            return s, [], pos
        end = data.rfind(b"\n") + 1
        msgs = []
        for line in data[:end].splitlines():
            try:
                rec = json.loads(line)
            except ValueError:
                continue
            # A recall's answer written in its thread wakes no one: the `recall` event after the check carries it.
            if isinstance(rec, dict) and rec.get("from") == "learner" and str(rec.get("text", "")).strip() \
                    and not rec.get("recall"):
                msgs.append(rec)
        return s, msgs, pos + end

    @staticmethod
    def delivered(s, pos):
        tmp = s / ".chat-delivered.tmp"
        tmp.write_text(str(pos))
        tmp.replace(s / ".chat-delivered")  # whole or not at all

    @staticmethod
    def after_last_reply(s):
        """First contact with a session (a new one, or one from before the chat): start just after Claude's last
        reply, so whatever the learner sent since is still delivered and nothing already answered is replayed."""
        pos = at = 0
        try:
            with open(s / "chat.jsonl", "rb") as f:
                for line in f:  # parsed, not matched as text: another writer may space its JSON differently
                    at += len(line)
                    try:
                        if line.endswith(b"\n") and json.loads(line).get("from") == "claude":
                            pos = at
                    except (ValueError, AttributeError):
                        pass
        except OSError:
            pass
        return pos

    def board_events(self, s):
        """(new board events that wake Claude, the offset after them) from SESSION/.events-delivered on. First
        contact starts at the end: the events before it are the session's past, read at resume, not news."""
        try:
            size = (s / "events.jsonl").stat().st_size
        except OSError:
            return [], None
        try:
            pos = int((s / ".events-delivered").read_text())
        except (OSError, ValueError):
            pos = None
        if pos is None or pos > size:
            pos = size
        with open(s / "events.jsonl", "rb") as f:
            f.seek(pos)
            data = f.read()
        end = data.rfind(b"\n") + 1
        out = []
        for line in data[:end].splitlines():
            try:
                ev = json.loads(line)
            except ValueError:
                continue
            if isinstance(ev, dict) and ev.get("type") in WAKE and isinstance(ev.get("data"), dict):
                out.append(ev)
        return out, pos + end

    def append(self, rec):
        s = self.current()
        if not s:
            raise OSError("no canvas is running, so there is no chat to write to")
        write_line(s / "chat.jsonl", {"t": now(), **rec})


chat = Chat()


def quote(v):
    return json.dumps(str(v), ensure_ascii=False)  # one line, whatever it holds


def board_line(ev, seen):
    """One line for a board event, or None. `seen` keeps an error from being reported twice for a board."""
    d, kind = ev["data"], ev["type"]
    sure = lambda: f" ({SURE.get(d.get('confidence'), d.get('confidence'))})" if d.get("confidence") else ""
    verdict = lambda: {True: " → right", False: " → wrong"}.get(d.get("correct"), "")
    if kind == "predict":
        what = f"predict {d.get('id') or '?'}: {quote(d.get('answer', ''))}{sure()}{verdict()}"
    elif kind == "showme":
        what = f"show me {d.get('id') or '?'}, try {d.get('attempt', '?')}: {quote(d.get('answer', ''))}{verdict()}"
    elif kind == "recall":
        said = quote(d["answer"]) if d.get("answer") else "could not recall"
        what = f"recall {d.get('id') or '?'}: {said}{sure()} → learner says {SELF.get(d.get('self'), d.get('self') or '?')}"
        if isinstance(d.get("units"), list) and d.get("of"):  # the answer's idea units, ticked by the learner
            had = ", ".join(str(u) for u in d["units"]) or "none"
            what += f" (ideas had: {had}, of {d['of']})"
    elif kind == "beliefs":
        items = [b for b in d.get("beliefs") or [] if isinstance(b, dict)]
        mark = lambda b: {True: " → right", False: " → wrong"}.get(b.get("correct"), "")
        what = ("warm-up again: " if d.get("id") == "warmup-again" else "warm-up done: ") + "; ".join(
            f"{b.get('n', '?')} {b.get('answer', '?')}" + (f" ({SURE.get(b.get('confidence'), b.get('confidence'))})"
                                                             if b.get("confidence") else "") + mark(b) for b in items)
    elif kind == "sketch":
        what = f"sketch sent: {d.get('file', '?')} (look at it)"
    else:  # error: a broken board matters; contract and layout errors are the selftest's, not news mid-session
        msg = str(d.get("message", ""))
        if msg.startswith(("board contract:", "layout:")) or (ev.get("board"), msg) in seen:
            return None
        seen.add((ev.get("board"), msg))
        what = f"error on the board: {quote(msg)}"
    at = [f"sent {str(ev.get('t', ''))[11:19]}"] if ev.get("t") else []
    at += [f"board {ev['board']}"] if ev.get("board") else []
    step = d.get("step")
    at += [f"step {step}"] if isinstance(step, int) and not isinstance(step, bool) else []
    return " · ".join(["socratic board", *at, what])


def new_code():
    """Whether this file on disk is no longer the code this process runs, and compiles (a half-written edit waits)."""
    try:
        src = SELF_PATH.read_bytes()
        if hashlib.sha1(src).hexdigest() == CODE:
            return False
        compile(src, str(SELF_PATH), "exec")
        return True
    except (OSError, SyntaxError, ValueError):
        return False


def watch():
    """The monitor: print every new learner message as one line, and mark it delivered in the chat. Nothing may end
    this loop: a monitor that exits leaves the session deaf to the chat until Claude Code restarts."""
    last, elast, beat, seen, looked, aside = None, None, (None, 0.0), set(), time.monotonic(), None
    while True:
        try:
            if time.monotonic() - looked >= RELOAD_S:  # between rounds, with every offset saved
                looked = time.monotonic()
                if new_code():
                    print("socratic-chat: chat.py changed: starting again on the new code", file=sys.stderr, flush=True)
                    os.execv(sys.executable, [sys.executable, str(SELF_PATH), *sys.argv[1:]])
            s = chat.current()
            h = holder(s) if s else None
            if h is not None and h != CLAUDE:  # another Claude Code session's chat: leave it to that one
                if s != aside:
                    print(f"socratic-chat: {s.name} is another Claude Code session's (process {h or '?'}): "
                          "leaving its chat to that one", file=sys.stderr, flush=True)
                    aside = s
                beat = (None, 0.0)
                time.sleep(POLL_S)
                continue
            aside = None
            s, msgs, pos = chat.unread()
            if s and (s != beat[0] or time.monotonic() - beat[1] >= HEARTBEAT_S):
                (s / ".chat-listening").write_text(json.dumps({"claude": CLAUDE, "pid": os.getpid()}))
                beat = (s, time.monotonic())
            for m in msgs:
                # When it was sent: Claude cannot otherwise tell a message typed during its last turn from a new one.
                at = [f"sent {str(m['t'])[11:19]}"] if m.get("t") else []
                at += [f"board {m['board']}"] if m.get("board") else []
                step = m.get("step", "end")
                if step == "end" or not isinstance(step, int):
                    at += ["step end"]
                else:
                    at += [f"step {step}" + (f" {quote(m['label'])}" if m.get("label") else "")]
                at += [f"{m['cols']} cols"] if m.get("cols") else []
                text = json.dumps(str(m["text"]), ensure_ascii=False)  # one line, whatever the message holds
                print(" · ".join(["socratic chat", *at, f"learner: {text}"]), flush=True)
                if m.get("cid"):
                    chat.append({"from": "system", "kind": "delivered", "cid": m["cid"]})
            if msgs:
                WAITING.write_text(json.dumps({"session": str(s), "claude": CLAUDE}))
            if s and pos is not None and (s, pos) != last:
                chat.delivered(s, pos)
                last = (s, pos)
            if s:
                evs, epos = chat.board_events(s)
                for ev in evs:
                    line = board_line(ev, seen)
                    if line:
                        print(line, flush=True)
                if epos is not None and (s, epos) != elast:  # saved after the lines are out, as for the chat
                    tmp = s / ".events-delivered.tmp"
                    tmp.write_text(str(epos))
                    tmp.replace(s / ".events-delivered")
                    elast = (s, epos)
        except Exception as e:  # noqa: BLE001 — report and carry on
            print(f"socratic-chat: {type(e).__name__}: {e}", file=sys.stderr, flush=True)
        time.sleep(POLL_S)


def handle(msg):
    method, mid, params = msg.get("method"), msg.get("id"), msg.get("params") or {}
    if not isinstance(params, dict):
        raise ValueError("params must be an object")
    if method == "initialize":
        asked = params.get("protocolVersion")
        return {"protocolVersion": asked if asked in KNOWN else PROTOCOL,
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "socratic-chat", "version": "0.1.0"},
                "instructions": INSTRUCTIONS}
    if method == "ping":
        return {}
    if method == "tools/list":
        return {"tools": TOOLS}
    if method == "tools/call":
        if params.get("name") != "reply":
            raise LookupError(f"unknown tool {params.get('name')!r}")
        args = params.get("arguments") or {}
        if not isinstance(args, dict):
            args = {}
        fail = lambda why: {"content": [{"type": "text", "text": why}], "isError": True}
        text = str(args.get("text", "")).strip()
        if not text:
            return fail("nothing sent: the text was empty")
        s = chat.current()
        if not s:
            return fail("not sent: no canvas is running, so there is no chat to write to")
        lines = read_lines(s / "chat.jsonl")
        th, why = thread_for(s, lines, args.get("board"), args.get("step"))
        if not th:
            return fail(f"not sent: {why}")
        try:
            chat.append({"from": "claude", "text": text, "board": th[0], "step": th[1]})
        except OSError as e:
            return fail(f"not sent: {e}")
        lines.append({"from": "claude", "board": th[0], "step": th[1]})
        still = waiting(lines)
        if not still:
            try:
                # Nothing waits in this chat any more. Matched by session, not by Claude process: Claude Code gives an
                # MCP server no CLAUDE_PID (the monitor and hooks have one).
                if json.loads(WAITING.read_text()).get("session") == str(s):
                    WAITING.unlink()
            except (OSError, ValueError, AttributeError):
                pass
        said = f"sent to {where(th)}"
        if still:
            said += "; still waiting for an answer: " + "; ".join(where(w) for w in still)
        return {"content": [{"type": "text", "text": said}]}
    if mid is None:
        return None  # a notification this server does not use
    raise LookupError(f"method not found: {method}")


def thread_for(s, lines, board, step):
    """The thread a reply goes to, (board, step), or (None, why not). Named: that board's step, checked against the
    board. Not named: the newest thread still waiting for an answer, else the newest the learner wrote in, else the
    end of the board on the learner's screen."""
    if board is None or board == "":
        if step not in (None, ""):
            return None, "a step was given without its board; give both, as the monitor line names them"
        wait = waiting(lines)
        if wait:
            return wait[-1], ""
        mine = [th for r, th in threads(lines) if r["from"] == "learner"]
        if mine:
            return mine[-1], ""
        shown = shown_board(s)
        return ((shown, "end"), "") if shown else (None, "no board named, and none on the learner's screen yet")
    board = str(board).strip()
    if not board.endswith(".html"):
        board += ".html"
    path = s / "boards" / board
    if "/" in board or not path.is_file():
        names = sorted(p.name for p in (s / "boards").glob("*.html"))
        return None, f"there is no board {board}; the boards are: {', '.join(names) or 'none yet'}"
    if step in (None, "", "end"):
        return (board, "end"), ""
    try:
        n = int(step)
    except (TypeError, ValueError):
        return None, f"step must be a step's number from 1, or \"end\", not {step!r}"
    count = len(STEP.findall(path.read_text(errors="replace")))
    if not 1 <= n <= max(count, 1):
        return None, f"{board} has {count} step{'s' if count != 1 else ''}; step {n} is not one of them (or use \"end\")"
    return (board, n), ""


def doing(tool, args):
    """A few words on what a tool call is doing, for the learner; None for calls not worth showing."""
    name = lambda: Path(str(args.get("file_path") or args.get("notebook_path") or "a file")).name
    if tool.startswith("mcp__plugin_socratic_socratic-chat__") or tool in ("ToolSearch", "TodoWrite"):
        return None
    if tool == "Read":
        return f"reading {name()}"
    if tool == "Write":
        return f"writing {name()}"
    if tool in ("Edit", "MultiEdit", "NotebookEdit"):
        return f"editing {name()}"
    if tool in ("Bash", "Monitor"):
        d = str(args.get("description") or "").strip()
        return d[:1].lower() + d[1:] if d else "running a command"
    if tool in ("Grep", "Glob"):
        return "searching the files"
    if tool == "WebSearch":
        return "searching the web"
    if tool == "WebFetch":
        return "reading " + (urllib.parse.urlsplit(str(args.get("url", ""))).hostname or "a web page")
    if tool in ("Agent", "Task"):
        d = str(args.get("description") or "").strip()
        return f"starting a helper: {d[:1].lower() + d[1:]}" if d else "starting a helper"
    if tool == "Skill":
        return "reading its instructions"
    return None


def status():
    """The hook: one `status` line in the waiting session's chat, never any output (the hook must not block)."""
    try:
        # A flag left up (no reply came: Claude answered in the terminal, or stopped) would otherwise send every tool
        # call of every session to that chat for good; a turn that answers a message is done well within this.
        if time.time() - WAITING.stat().st_mtime > STALE_S:
            return
        flag = json.loads(WAITING.read_text())
        if flag.get("claude") and CLAUDE and flag["claude"] != CLAUDE:
            return  # another session is waiting for a reply; this tool call is not its work
        session = Path(flag["session"])
        hook = json.load(sys.stdin)
        what = doing(str(hook.get("tool_name", "")), hook.get("tool_input") or {})
        if what and (session / "chat.jsonl").exists():
            write_line(session / "chat.jsonl", {"t": now(), "from": "system", "kind": "status", "text": what[:80]})
    except Exception:  # noqa: BLE001 — a hook must never get in the way of the tool call
        pass


def main():
    for stream in (sys.stdin, sys.stdout):  # UTF-8 on every platform, whatever the locale
        stream.reconfigure(encoding="utf-8", errors="backslashreplace")
    if sys.argv[1:] == ["--watch"]:
        return watch()
    if sys.argv[1:] == ["--status"]:
        return status()
    for line in sys.stdin:
        try:
            msg = json.loads(line)
        except ValueError:
            continue
        if not isinstance(msg, dict):
            continue
        mid = msg.get("id")
        try:
            result = handle(msg)
            if mid is not None and "method" in msg:
                send({"jsonrpc": "2.0", "id": mid, "result": result})
        except LookupError as e:
            if mid is not None:
                send({"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": str(e)}})
        except Exception as e:  # noqa: BLE001 — one bad request must not take the reply tool away for the session
            if mid is not None:
                send({"jsonrpc": "2.0", "id": mid, "error": {"code": -32603, "message": f"{type(e).__name__}: {e}"}})


if __name__ == "__main__":
    main()
