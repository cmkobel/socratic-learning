# Running the canvas, and testing boards

## The canvas server
One server, serving the learner's session folder in `$SOCRATIC_HOME` (default `~/socratic-sessions`). Boards
are tested without one (below), so there is no test canvas to start.

    socratic-canvas start <name>              # the learner's canvas: http://127.0.0.1:8642
    socratic-canvas status [--port N]         # which session a port serves
    socratic-canvas stop [--port N]

`socratic-canvas` (the plugin's `bin/`, on the Bash tool's PATH in Claude Code, else at `<root>/bin/`) starts
the server detached, so it outlives the call that started it, and keeps a server that already serves the
session, unless it runs older code (a server starts again on its own file's new code once it changes, but one
from before that cannot). One serving another session is stopped first, or the viewer shows the wrong boards. **Run it with
localhost access allowed**: a sandboxed shell cannot bind a port. In Claude Code pass
`dangerouslyDisableSandbox: true`; in another harness use its equivalent shell permission. This is the one
command that needs it. **Never start a server as a harness background task**: those stop after two hours, and
in round 2 both canvas servers did, seconds after a board went up. A detached server ran 18 hours
(2026-10-06).

Open the viewer for the learner once, in their own browser (they may already have it open:
http://127.0.0.1:8642). It follows the session: a new board shows within a second.

## Self-serve: the learner starts the server (no sandbox bypass)
A learner who would rather not let Claude run shell commands outside the sandbox can start the canvas
themselves. Use this mode when they ask for it, or when `SOCRATIC_SELF_SERVE=1` is set in the environment
(`echo $SOCRATIC_SELF_SERVE`; in Claude Code it can be set under `env` in settings).
- **Claude never passes `dangerouslyDisableSandbox`**, and runs nothing that touches localhost: no
  `socratic-canvas`, no curl.
- Instead, give the learner the command to run in their own terminal, with `<root>` written out as an
  absolute path: `<root>/bin/socratic-canvas start <name>`. They say when it is up; a new session or a resume
  asks again. Their canvas start also downloads the board test's browser the first time; if
  `socratic-selftest` still reports it missing, they run `<root>/bin/socratic-setup` once.
- Everything else stays inside the sandbox, board tests included: `socratic-selftest` needs no server.

## Testing a board before the learner sees it
**The viewer shows a board the instant it lands in the live session's `boards/`.** So a board is written to
`$SOCRATIC_HOME/qa/boards/` first (its data in `qa/assets/`), tested there, and copied into the live session
only once it passes.

- `socratic-selftest <board.html>` tests it headless, **with no server, inside the sandbox**: Playwright
  answers every request the canvas would, from disk, and keeps the board's events in memory, so a test's
  clicks never reach any `events.jsonl` (they once landed in the learner's, 2026-11-25). It runs
  `board.selftest()`, which works every control and sweeps every slider, at widths 800 and 1400, and prints
  one JSON line per width (800: a narrow window, or the board beside the side chat it once had in a 1280 px
  window, where two example boards jumped and 900 did not show it, 2026-12-11). A board passes when `layout`, `pageErrors`, `boardErrors` (the board's `error`
  events: contract errors, failed loads) and `unrouted` (requests off the canvas, which a self-contained board
  never makes) are all empty, and `restore` too (first width only): a scripted learner commits everything on
  the board, the board is opened again with those events as a reload serves it, and each difference between
  the two is listed, as is anything the replay logs. `--shot file.png` saves full-page screenshots (`file-800.png`, `file-1400.png`).
- For what the selftest does not cover (a miss on the Show me shows the nudge, not the answer; a readout
  against node; hover on a chart), `--run steps.js` drives the board with your own Playwright script,
  `module.exports = async (page, {events, width}) => result`. The line carries the result and every event,
  and fails on any error. Write such scripts in `$TMPDIR`.
- It needs the pinned Playwright (`package.json`; Claude Code installs it with the plugin) and Playwright's
  headless Chromium, which no plugin install can fetch (npm scripts are off). **`socratic-canvas start`
  downloads what is missing in the background** and says so in one line: one sandbox prompt instead of two,
  and the download runs during the warm-up, where it once stalled Q2's build (2026-12-19). A selftest that
  comes first waits for it. If the selftest still says something is missing, `<root>/bin/socratic-setup
  --check` says what (downloads nothing), and `<root>/bin/socratic-setup` installs it: it downloads, so
  outside the sandbox (self-serve: the learner runs it); a line saying Node.js is missing or too old means the
  learner installs Node.js 20 or newer. Only that browser, in one process, starts inside the macOS sandbox;
  Chrome itself cannot (design notes, 2026-12-07).

## Before pointing the learner at a board
Look at it (`--shot`), check that the selftest passed with no `boardErrors`, then read its text against
`terms.md` and the context rule. A builder's board can pass every test and still ask with an
undefined word: Q3's first draft used "ReLU" and "max(0, w·x + b)" unexplained, caught before publishing
(2026-10-01). **Editing a live board reloads it in the viewer**: its steps and commitments come back, but
whatever the board holds itself (sliders, drawings, a half-chosen option) resets, so a fix to a board the
learner is on waits until they are done with it.
