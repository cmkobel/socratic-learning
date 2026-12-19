#!/usr/bin/env python3
"""The static demo: an example session's boards as a site anyone can click through, with no server and no Claude.

    python3 canvas/demo.py OUT [EXAMPLE ...]   # default: every examples/*/ that has boards

OUT/index.html names the examples. OUT/<example>/ is the viewer with the board list in the page (no stream), board.js,
and the example's question boards (question_boards: no intro, warm-up or end board) as the server serves them (server.inject, board.js by a path relative to the board), each with a stand-in
for the server ahead of board.js (STAND_IN): what a visitor does is kept in their tab and sent nowhere, and a board
loaded again shows it. No events.jsonl goes in, so every board starts unanswered.

The GitHub mirror's Pages workflow (.github/workflows/pages.yml) runs this on every push to main. Standard library only.
"""

import html
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import server  # noqa: E402  (inject, boards, status: the demo's boards are the boards served)

REPO = "https://gitlab.com/cm2kobel/socratic-learning"
DOI = "https://doi.org/10.5281/zenodo.25428769"
NOTE = ("A demo: one example session's boards, its learner simulated, running in your browser with no Claude behind "
        "them. What you do on them stays in this tab and is sent nowhere.")

# Ahead of board.js on every board: the server, played in the page. What the visitor does is kept in this tab
# (sessionStorage, shared by the viewer's frames) and never sent: a board loaded again gets its own past, as the server
# would put it in, and an end board would read it back as the session's record. `socraticDemo` is what board.js reads
# where a session's words would be untrue: the sketch pad's Send (nothing reaches Claude), and the last board's ending
# (`last`: the demo ends there, with no board being prepared). LAST is filled in per board.
STAND_IN = """<script>
window.socraticDemo = {last: LAST};
(() => {
  const KEY = 'socratic-demo:events';
  const load = () => { try { const a = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const keep = body => {
    try {
      const e = JSON.parse(body);
      if (!e || typeof e !== 'object' || e.type === 'error') return;
      sessionStorage.setItem(KEY, JSON.stringify([...load(), {t: new Date().toISOString(), ...e}]));
    } catch {}
  };
  const real = window.fetch.bind(window);
  window.fetch = (url, opts) => {
    const u = String(url);
    if (/^\\/(event|chat|sketch)$/.test(u)) {
      if (u === '/event') keep(opts?.body);
      return Promise.resolve(new Response(null, {status: 204}));
    }
    if (/(^|\\/)events\\.jsonl$/.test(u)) return Promise.resolve(new Response(load().map(e => JSON.stringify(e)).join('\\n')));
    if (/(^|\\/)reviews\\.json$/.test(u)) return Promise.resolve(new Response('null'));
    return real(url, opts);
  };
  navigator.sendBeacon = (url, data) => { if (String(url) === '/event' && data instanceof Blob) data.text().then(keep); return true; };
  const name = decodeURIComponent(location.pathname.split('/').pop());
  const past = load().filter(e => e.board === name).map(({t, type, data}) => ({t, type, data}));
  if (past.length) {
    const s = document.createElement('script');
    s.type = 'application/json'; s.id = 'board-past'; s.textContent = JSON.stringify(past).replace(/</g, '\\\\u003c');
    document.head.append(s);
  }
})();
</script>"""


def script_json(id_, data):
    """A JSON script element; `<` escaped, so no text in it can end the element."""
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    return f'<script type="application/json" id="{id_}">{text}</script>'


def about(example):
    """The example's topic and its learner's goal, from plan.md: '# PCA: quiz plan …' and 'Learner's goal: "…"'."""
    topic, goal = example.name, ""
    try:
        lines = (example / "plan.md").read_text(errors="replace").splitlines()
    except OSError:
        return topic, goal
    for line in lines:
        if line.startswith("# ") and topic == example.name:
            topic = line[2:].split(":")[0].strip() or topic
        elif line.startswith("Learner's goal:"):
            goal = line.split(":", 1)[1].strip()
    if goal:  # the goal may run on to the next line
        i = next(i for i, l in enumerate(lines) if l.startswith("Learner's goal:"))
        for l in lines[i + 1:]:
            if not l.strip():
                break
            goal += " " + l.strip()
    return topic, goal


def question_boards(example):
    """The boards a visitor plays: the questions. The intro (progress Start) and the end board (progress End) are the
    session's frame, and the warm-up (the one board with a list of beliefs) is not scored, so a visitor gains nothing
    from them (the creator, 2026-12-19: "No point in showing the warm up board that isn't gauged anyway")."""
    out = []
    for path in server.board_paths(example):
        text = path.read_text(errors="replace")
        meta = server.BoardMeta()
        meta.feed(text[:8192])
        if meta.meta.get("progress") in ("Start", "End") or re.search(r'class="[^"]*\bbeliefs\b', text):
            continue
        out.append(path)
    return out


def build_example(example, out):
    site = out / example.name
    (site / "s" / "boards").mkdir(parents=True)
    shutil.copy(HERE / "board.js", site / "board.js")
    if (example / "assets").is_dir():
        shutil.copytree(example / "assets", site / "s" / "assets")
    paths = question_boards(example)
    for path in paths:
        stand_in = STAND_IN.replace("LAST", "true" if path == paths[-1] else "false")
        page = server.inject(path.read_text(errors="replace"), src="../../board.js", before=stand_in)
        (site / "s" / "boards" / path.name).write_text(page, encoding="utf-8")
    # Each question keeps its number in the session (the warm-up was Q1), so the header agrees with the board's title.
    framed = [b for b in server.boards(example) if b["progress"] not in ("Start", "End")]
    for i, b in enumerate(framed, 1):
        b["progress"] = b["progress"] or f"Q{i} of {len(framed)}"
    names = {p.name for p in paths}
    listing = {"session": example.name, "status": "Demo", "note": NOTE, "boards": [b for b in framed if b["name"] in names]}
    viewer = (HERE / "viewer.html").read_text()
    assert viewer.count("</head>") == 1
    viewer = viewer.replace("</head>", script_json("static-session", listing) + "\n</head>")
    (site / "index.html").write_text(viewer, encoding="utf-8")
    return len(listing["boards"])


def landing(entries):
    items = "\n".join(
        f'<li><a href="{html.escape(name)}/"><b>{html.escape(topic)}</b></a> · {n} questions'
        + (f'<br><span class="goal">The learner\'s goal: {html.escape(goal)}</span>' if goal else "") + "</li>"
        for name, topic, goal, n in entries)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>socratic: a demo of Socratic learning with a live canvas</title>
<meta name="description" content="Click through the interactive boards of an example session of socratic, a Claude Code and OpenCode plugin for learning a scientific topic fast: predictions with a confidence, clocked hints, transfer problems.">
<style>
  :root {{ color-scheme: light; --page: #f9f9f7; --ink: #0b0b0b; --ink-2: #52514e; --hairline: #e1e0d9; --accent: #2a78d6; }}
  @media (prefers-color-scheme: dark) {{ :root {{ color-scheme: dark; --page: #0d0d0d; --ink: #fff; --ink-2: #c3c2b7; --hairline: #2c2c2a; --accent: #3987e5; }} }}
  body {{ margin: 0 auto; max-width: 42em; padding: 48px 24px; background: var(--page); color: var(--ink);
          font: 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }}
  a {{ color: var(--accent); }}
  h1 {{ font-size: 26px; margin: 0 0 8px; }}
  .lede {{ font-size: 18px; margin: 0 0 24px; }}
  ul {{ padding-left: 1.2em; }} li {{ margin-bottom: 12px; }}
  .goal, .muted {{ color: var(--ink-2); }}
  footer {{ margin-top: 40px; padding-top: 16px; border-top: 1px solid var(--hairline); color: var(--ink-2); font-size: 14px; }}
</style>
</head>
<body>
<h1>socratic: a demo</h1>
<p class="lede">A Claude Code and OpenCode plugin for learning a scientific topic fast: a Socratic quiz in the terminal,
beside a live canvas of interactive boards in your browser, with spaced reviews afterwards.</p>
<p>Click through the boards of an example session. Bet before anything is revealed, say how sure you are, open
hints as their clocks run out, and see each verdict.</p>
<ul>
{items}
</ul>
<p class="muted">{html.escape(NOTE)} In a real session Claude builds each board for you, one question ahead, reads
everything you do on it, and answers in the terminal.</p>
<footer><a href="{REPO}">Source and install</a> · <a href="{DOI}">Cite (Zenodo)</a> · MIT licence</footer>
</body>
</html>
"""


def main():
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"):
        sys.exit(__doc__)
    out = Path(sys.argv[1])
    examples = [Path(a).resolve() for a in sys.argv[2:]] or sorted(
        p for p in (ROOT / "examples").iterdir() if server.board_paths(p))
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    entries = []
    for example in examples:
        n = build_example(example, out)
        entries.append((example.name, *about(example), n))
        print(f"demo: {example.name}: {n} question boards", flush=True)
    (out / "index.html").write_text(landing(entries), encoding="utf-8")


if __name__ == "__main__":
    main()
