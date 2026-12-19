# CLAUDE.md — developing the socratic plugin

This repository is the `socratic` Claude Code plugin: learn any scientific topic fast through a Socratic quiz in
the terminal beside a live canvas. This file is for working **on** the plugin; running a session is the skill's
job (`/socratic <topic>`), and its rules are in the skill, not here. The repository is public.

## Layout
- `skills/socratic/SKILL.md`: the skill, dispatching on its arguments (`<topic>`, `resume`, `review`, `end`).
- `skills/socratic/reference/`: the operating rules, loaded when needed: `design-rules.md` (the nine rules and
  why), `board-contract.md` (what board.js does, what every board must be), `running.md` (servers, testing),
  `session-flow.md` (the chair, build one ahead, resume), `review.md` (spaced review and the review brief),
  `wrap-up.md` (ending a session), `quiz-prompt.md` (the creator's prompt, verbatim).
- `agents/board-builder.md`: the board brief, as the `socratic:board-builder` agent.
- `opencode/`: the OpenCode adapter, one file. It registers — never copies — the skill, a `/socratic` command
  (an OpenCode skill takes no arguments), the board-builder as a subagent, and the due-review notice that
  Claude Code gets from the hook; `opencode.json` loads it for this checkout.
- `hooks/hooks.json`: SessionStart runs `socratic-review due --hook`, so due reviews show when Claude Code opens;
  PreToolUse runs `hooks/chat-status.sh`, which runs `canvas/chat.py --status` only while a chat message waits
  (what Claude is doing, shown in the chat). A hook command names its file from `${CLAUDE_PLUGIN_ROOT}` and uses
  no other variable: the plugin directory refuses anything else.
- The canvas chat, a thread under every step of a board (drawn by `canvas/board.js`, fed by `canvas/viewer.html`):
  `canvas/chat.py` is the `socratic-chat` monitor (`monitors/monitors.json`, armed when the skill
  runs; one line per learner message or board commitment wakes Claude) and the `socratic-chat` MCP server in
  `.claude-plugin/plugin.json` (its one tool, `reply`). `SESSION/chat.jsonl` and `events.jsonl` are the only links
  between them and the canvas server.
- `bin/`: `socratic-canvas`, `socratic-selftest`, `socratic-chattest`, `socratic-review`, `socratic-setup` (on the
  Bash tool's PATH when the plugin is enabled).
- `canvas/`: `server.py` (standard library only), `viewer.html`, `board.js` (components, charts, the layout
  lint, `board.selftest()`), `harness.js` (a board headless with no server, for `socratic-selftest`),
  `intro.html` and `end.html` (copied into every session), `demo.py` (the examples' question boards as a static site with no server:
  the viewer reads its board list from the page, and a stand-in ahead of board.js keeps what a visitor does in their
  tab; `.github/workflows/pages.yml` builds it on GitHub Pages at every push the mirror receives).
- `package.json`, `package-lock.json`: the one Node dependency, Playwright, pinned, for the board test.
- `examples/pca/`: the standard example, a whole session of eight questions under the rules of 2026-12-19, its
  learner simulated (`plan.md` says so); committed without the learner's records. Serve it with
  `python3 canvas/server.py examples/pca`. The skill and the board-builder point to it as the model a new board
  copies its form from (the warm-up, the whole, a part with its recall, the step back), and the board and chat
  tests run on it: so when a rule changes what a board must be, rebuild the boards it touches in the same change,
  or every session copies the old rule.
- `docs/design-notes.md`: the history, the old CLAUDE.md kept whole: why each rule exists, with dates and the
  creator's words, and the roadmap. `docs/dev-test-round.md`: a quiz in which the learner also tests the system.

## Working on it
- Load the plugin from this checkout so edits take effect: once, `claude plugin marketplace add <this folder>`
  and `claude plugin install socratic@socratic-learning`; after an edit, `/reload-plugins` (or start Claude
  Code with `--plugin-dir <this folder>`). Check with `claude plugin validate .`. A reload re-reads hooks but
  does not restart a monitor or MCP server already running: after editing `canvas/chat.py`, restart Claude Code.
- **A rule change goes into the skill** (`skills/socratic/…` or `agents/board-builder.md`), in a line or two
  with its reason; **the story behind it goes into `docs/design-notes.md`**, with the date and the creator's
  words on the design. Never what traces a person's learning: no session's topic, field, data or answers (say
  "one session", "the learner"), no names, emails or workplaces. Write in English; translate a quote. The rules carry their reasons because the reasons are what guide judgement.
- Sessions live in `$SOCRATIC_HOME` (default `~/socratic-sessions`), outside this repository. **Never commit a
  learner's records** (`events.jsonl`, `chat.jsonl`, `learner.md`, `terms.md`, `reviews.json`, sketches);
  `.gitignore` keeps them out of `examples/` as a safety net. To replace the example with a finished
  session's boards, copy its `boards/`, `assets/`, `plan.md`, `sources.md` and `status.txt` into `examples/pca/` (or a new
  `examples/<name>/`, with the chat test's board names updated).
- Board tests need the pinned Playwright and its headless Chromium: `bin/socratic-setup` once (it downloads,
  so outside the sandbox). Claude Code installs a plugin's dependencies only with a lockfile: bump Playwright in
  `package.json` and the lockfile together, `npm install --save-exact --package-lock=true playwright@<version>`
  (the flag beats a global `package-lock=false`; no `.npmrc` for it, which the plugin directory refuses beside a
  lockfile).
- A change to `canvas/board.js` or `canvas/harness.js` is tested against every example board:
  `bin/socratic-selftest examples/*/boards/*.html --jobs 8` must pass all of them (about 20 seconds, no server,
  inside the sandbox).
- A change to the chat (`canvas/chat.py`, the chat parts of `canvas/server.py`, `canvas/viewer.html`, the threads in
  `canvas/board.js`) is tested
  with `bin/socratic-chattest`: a server, the monitor, the reply server and the hook in a temporary
  `SOCRATIC_HOME` on port 8699, headless Chromium as the learner, the script as Claude (about 5 minutes; it binds
  a port, so outside the sandbox). All its checks must pass.
- A change to `canvas/viewer.html`, `board.js` or `server.py`'s `inject` also reaches the demo: build it with
  `python3 canvas/demo.py <dir>`, serve `<dir>` under a subpath (`python3 -m http.server`, as GitHub Pages serves
  `/socratic-learning/`) and click through it; nothing may be POSTed, and a board reloaded shows what you did on it.
- The OpenCode adapter reads the same files, so it needs no edit when a rule changes. After touching it, check
  it loads: open OpenCode in this checkout, then `opencode api get '/api/skill?location[directory]='$PWD` lists
  `socratic`, and `/api/command` and `/api/agent` list the command and `board-builder` (`mode: subagent`).
- Commit at natural breaks; push when the creator says so.
- A message starting with "dev:" during a session is the creator testing the system.
