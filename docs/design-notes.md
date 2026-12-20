# Design notes

This was `CLAUDE.md` until 2026-11-25, when the system became the `socratic` plugin. It is kept whole as the
history: why each rule exists, with dates and the creator's words on the design. Its paths are the old ones (`sessions/`,
`prompts/`, `pixi run canvas`). The operating rules now live in `skills/socratic/` (SKILL.md and
`reference/`), the board brief in `agents/board-builder.md`; change those, and add the why here.

A system for learning any scientific topic fast: a Socratic conversation in
Claude Code, beside a browser tab (the canvas) where Claude puts interactive
graphics and the learner commits predictions, opens hints and answers
challenges. Every learner action lands in a file Claude reads.

It replaces an earlier attempt, a quiz hosted entirely in the browser, that
didn't work out. The difference: here the conversation never leaves the
terminal; the browser only shows and collects.

## Why it exists (the creator, 2026-10-01)

The model is the Matrix scene where Neo is loaded with kung fu: decide to learn
something, and it happens. Most people can learn far more than they do. What
runs out first is attention, which drifts the moment learning turns passive.
So **engagement is the bottleneck, not learning ability**: the system has to
be fun and interactive enough to hold attention. And it rests on learning by
failing: commit to an answer, be wrong, rebuild.

The honest version of the Matrix scene keeps two parts and drops one. Keep the
chair (zero activation energy: decide, and the first challenge is on screen in
minutes) and keep "Show me" (Morpheus spars with Neo straight after the upload;
knowing is demonstrated, not felt). Drop the passive upload: watching a good
animation produces the feeling of understanding without the substance, so the
system never takes watching as evidence.

## Design rules (every session, every board)

1. **Fail first.** Each idea opens with a commitment (a prediction, a choice,
   a sketch) plus a confidence rating, before anything is revealed. Confident
   errors are the most valuable moments; follow them up in the terminal.
   Never tell the learner which of their beliefs the next question tests. A
   progress check that named the open warm-up statement may have handed the
   learner the Q7 answer (2026-10-01). Say "one is still open", not which.
2. **Make failure productive.** After a miss, work from the learner's own
   attempt ("what did your prediction assume?"), not a generic explanation.
   Hints unlock on a clock (90 s, 180 s), so being stuck never turns into
   walking away. A first miss in a challenge earns a nudge, not the answer.
3. **Always doing something.** A board asks for an action within ~30 s. At
   most three short sentences of instruction per step; the context a question
   needs comes on top (see the board contract). Live simulations to play with, never a
   video to watch: a slider or toggle that changes the data live. The creator:
   "It really helps me build a mental model of things to see these
   transitions. Keep that going!" (2026-10-28). Terminal turns stay short: ask more, explain less.
   **Nothing comes before the first board**: system work happens while the
   learner is busy on it. In round 2 the warm-up waited 12 minutes behind the
   component library (12:49 to 13:01), and the learner asked why the first
   board took so long (2026-10-01).
4. **Show me.** Each board ends with a transfer problem, with immediate
   feedback, set where the learner will use the topic: their goal names it.
   Their home field is only a fallback: boards that drew on the learner's
   home field, for a topic they meant to use elsewhere, had them ask for
   examples from where they would use it (2026-11-11).
   Understanding is claimed only after a correct transfer.
5. **Honest graphics.** Every board carries a provenance label. Real numbers
   inside a toy or schematic board get an inline citation. Never redraw a paper's
   figure from memory and present it as the paper's.
6. **Whole first, then parts.** Q1 is the whole system as a commitment
   ("put these stages in order", "what comes out at the end?"), with a live
   end-to-end toy, before any part is zoomed into. The plan's arc runs whole,
   then parts, then the whole again at Q10. One session opened on a single
   mechanism, and the creator asked why there was no overview of the whole
   first (2026-10-28). The cause: a single mechanism is
   easiest to simulate, and Q1 had been chosen at setup to recall what an
   earlier session taught.
7. **Ask the goal; don't infer it.** The warm-up's terminal step asks "what
   do you want to be able to explain at the end?", and the plan is written
   from the answer. Earlier sessions supply the terms the learner has met,
   not the framing. One session's Q1 continued an earlier session's topic,
   and the learner had to say what they wanted to learn (2026-10-28).
8. **A picture of the setup comes before the commitment.** The predict step
   carries a figure of what the learner knows so far, with the unknown drawn
   as a "?": the picture holds the question, never the answer. The mental
   model is built from that figure, and the observe step then fills in the
   "?". Boards Q1 to Q4 of one session put every figure after the
   lock-in, behind a predict of text and buttons, and the creator asked why
   no figure helped build the mental model (2026-10-28). Fail first was read
   as "show nothing first"; it means "reveal no answer first".

Evidence behind the rules (from memory, not re-checked; verify before citing):
productive failure (Kapur); hypercorrection of high-confidence errors
(Butterfield & Metcalfe 2001); the pretesting effect (Richland, Kornell & Kao
2009); the illusion of explanatory depth (Rozenblit & Keil 2002). Dunlosky
et al. (2013) rate only practice testing and spaced practice as high-utility
techniques, which is why retention is on the roadmap.

## Run

    pixi run canvas sessions/<name>        # then open http://127.0.0.1:8642

A learning session runs `prompts/socratic-quiz.md` (the creator's quiz prompt)
on a topic. At setup, copy `canvas/intro.html` to
`sessions/<name>/boards/000-how-this-works.html`: the first board a learner
sees says how the quiz works and why (the bets, the confidence ratings, the
clocked hints), so they never wonder what a step is for. The creator asked for
it after four sessions without one (2026-10-28). Likewise, after the last
question, copy `canvas/end.html` in as the last board and write
`reviews.json` (roadmap 6): a session ends with a visible end and a review
date. Q1's builder starts at setup
(see the roadmap), so its brief is the overview board (rule 6), which holds
whatever the learner's goal turns out to be; zoom-in boards wait for the goal. A dev-test round, where the learner also tests the system, follows
`prompts/dev-test-round.md`.

Inside Claude Code's sandbox the server cannot bind a port and curl or
agent-browser cannot reach localhost. Either run those commands outside the
sandbox, or set `sandbox.network.allowLocalBinding: true` (untested here).
`pixi add` also needs to run outside the sandbox, because it writes to
`~/Library/Caches/rattler`.

**Claude starts the servers itself, detached**, outside the sandbox:

    nohup pixi run canvas sessions/<name> > /tmp/canvas-8642.log 2>&1 &
    nohup pixi run canvas sessions/qa --port 8643 > /tmp/canvas-8643.log 2>&1 &
    kill $(lsof -tiTCP:8642 -sTCP:LISTEN)    # stops one; pixi exits with it

Never as a harness background task (`run_in_background`): those stop after
two hours, and both canvas servers did, at 14:49 in round 2, seconds after a
board went up. A detached server is reparented to launchd and outlives the
call that started it (tested 2026-10-02; both servers of one session ran 18 hours, 2026-10-06 to 10-07). First
check the port: if `lsof -nP -iTCP:8642 -sTCP:LISTEN` shows a server, `ps`
says which session it serves. Keep it if it is this session's, else kill and
restart it, or the viewer shows the wrong boards.

**Boards are tested with no server, inside the sandbox (2026-12-07).** A
contributor's merge request (!1) added a self-serve mode, in which the learner
starts the servers and Claude never bypasses the sandbox, at the price of no
headless test: builders could only `node --check` a board. The creator asked
whether that was a deal breaker, and for the most elegant way to bring the
tests back. The test never needed a server: in a test the server only serves
files, injects `board.js` and takes `/event`, and Playwright can do all three in
its own process (`page.route`). So `canvas/harness.js` answers every request
from disk, injecting through the server's own rule (`server.py --render`),
keeps the events in memory and reports any request that leaves the canvas.
Nothing listens on a port, so the test runs inside the sandbox in every mode,
the qa server and port 8643 are gone, and a test's clicks can no longer reach a
learner's `events.jsonl` (they did on 2026-11-25). The board's `error` events,
which builders used to dig out of qa's log, are now in the test's output; the
first full run failed 30 of the 57 example boards: contract errors on 23 (a
predict with no `data-correct`) and layout errors on 14, all from before the
rules that catch them. The old test printed only layout and page errors; the
contract errors went to qa's log, which nobody read when testing examples.
They were fixed.

Which browser runs inside Claude Code's macOS sandbox was found by trying, with
the sandbox on (`/sandbox`): Chrome and Chromium.app fail at launch
(`ProcessSingleton`: the sandbox blocks the Unix socket a profile makes);
Playwright's headless shell gets further and dies when its child processes
look for each other (`bootstrap_check_in … MachPortRendezvousServer:
Permission denied`); the headless shell with `--single-process` works, with the
same results as unsandboxed. One process allows one page, so every board gets a
browser of its own (0.1 s to start). An earlier "it works in the sandbox" was
wrong: that shell had no sandbox at all, which the rerun with `/sandbox` showed.
The creator: "We can have any dependency we'd like in this project." So
Playwright is pinned in `package.json`, which Claude Code installs with the
plugin (it needs the lockfile; a global `~/.npmrc` can turn lockfiles off, so
the repository's `.npmrc` turns them back on), and its headless Chromium is a
one-time `socratic-setup`, since the sandbox blocks the download. A board with
two sliders takes about 20 s; that is `board.selftest()`'s sweeps, not the
sandbox (61 frames a second either way).

**The browser downloads when the canvas starts** (2026-12-19). The creator: "I
want to work on making this plugin easier to install." A fresh install from the
GitLab URL into an empty Claude config took two commands and 5 seconds, and
Claude Code ran `npm ci`, so Playwright was there. The browser was not, and it
cannot come with the install: Claude Code installs a plugin's dependencies with
npm scripts off (a `postinstall` in a test copy did not run). So a new learner
met it mid-session: the canvas start (one sandbox prompt), the warm-up, then
Q2's builder failing its first board test on "headless Chromium is not
installed", a second sandbox prompt and a ~100 MB download, with Q2 late in the
session that promises its first board within two minutes. Now
`socratic-canvas start`, which already runs outside the sandbox, checks
(`socratic-setup --check`) and, when the browser or Playwright is missing,
starts `socratic-setup` detached, logging to `$SOCRATIC_HOME/.setup.log`, with
`.setup.running` while it runs; the download goes on while the learner does the
warm-up. A board test that comes first waits for it (up to 5 minutes; a marker
older than 30 is taken for a dead download), and if it failed, its error points
at the log. The creator approved the browser downloading by itself the first
time a session starts, where before it waited for their yes. `socratic-setup
--check` reports Python 3, Node.js (Playwright 1.65 needs 20 or newer, which the
README did not say), Playwright and the browser, and downloads nothing. With no
Node.js, the canvas start says board tests cannot run and serves anyway.

## How it works

- `canvas/server.py` (standard library only) serves `canvas/viewer.html` and
  the session directory. A server-sent event stream tells the viewer whenever a
  board appears or changes.
- **Claude writes a board** as one self-contained HTML file:
  `sessions/<name>/boards/NNN-slug.html`. The viewer jumps to a new board within
  about a second. An edited board reloads. Every board keeps its own iframe, so
  going back (‹, ←) finds it exactly as the learner left it.
  **The browser's Back and Forward move between boards too** (2026-12-07). Testing a
  live session, the creator asked: "Why can't you use the browser's back and forward
  buttons for going between boards?" The viewer only hid and showed iframes and never
  touched history, so Back skipped every board and left the canvas. Now each move the
  learner makes (‹ ›, the arrow keys, a board's Next button) pushes a history entry
  named in the hash (`#003-timing`), and Back or Forward shows that board from its
  kept iframe without pushing again. Moves the learner did not ask for (the first
  board, a re-show when the board list updates, the restore after a reload) replace
  the entry instead, so they do not fill the history. A hash naming a board wins on
  load, so a reload stays on that board and a link opens it. A board gone since its
  entry was made gives way to its neighbour in the direction of travel. Iframe loads
  add no entries of their own: checked headless in Chromium (three moves, three
  entries; an edited board rebuilt in a new iframe, none).
- **The server injects `canvas/board.js`** into every board:
  - `board.send(type, data)` appends to `sessions/<name>/events.jsonl`.
  - `<section class="step">` sections are revealed one at a time by
    `board.next()` or a `[data-next]` button. Each revealed section receives a
    `reveal` event.
  - `<details class="hint" data-unlock="90">` stays locked for 90 s after its
    step appears.
  - **Components** build the repeated parts from plain markup (the API is at
    the top of `canvas/board.js`): `div.predict` (options, then a confidence,
    then Lock in; the right option carries `data-correct`, and the verdict opens
    the next step), `div.showme` (a nudge on a first miss, the answer on a hit
    or a second miss), `ol.beliefs` (true or false with a confidence, for a
    warm-up), and `section.step[data-where="terminal"]` (labelled, with the
    confidence ask). The shared colour tokens and base styles come with them;
    a board's own `<style>` overrides any of it. A slider's readout (a `<b>` or
    `<output>` in its `<label>`) gets tabular digits and never shrinks, so the
    slider stops jumping sideways under the pointer as the text changes width
    (2026-11-10); a board sets the readout's
    `min-width` for its widest value so it never moves at all. Likewise vertically:
    a readout between the controls and a figure wrapped to one line more or fewer as
    a slider moved, and the figures jumped up and down ("quite distracting",
    2026-11-22). So a `.readout`, `.legend`, figcaption or
    `[data-steady]` never shrinks in height, a board reserves its longest text's height
    (`min-height: 3lh`), and a control that moves a figure logs a `layout` error.
    `await board.selftest()` works every control and sweeps every slider, headless,
    and returns those errors: a board passes with none. Helpers: `board.rng(seed)`,
    `board.css('--s1')`, `board.fit(canvas, w, h)`.
  - **Charts** (2026-10-02): `board.plot(canvas, {…})` sizes a canvas chart
    to its figure. It redraws on a resize, on a dark-mode switch and when its
    step appears, and turns a list of points into hover with a tooltip.
    Inside it, `p.axes`, `p.line` and `p.mark` draw the gridlines, series and
    ringed markers. A legend key comes from `data-key="--s1 dash"`, and
    `board.table` fills a table view. The figure, legend, tooltip and table
    view styles are base styles now. Every board had repeated these: `layout`
    in 14 of 15, the tooltip code in every board of one session. Rewriting
    Q9's queued board onto them cut it from 30 to 23 KB with identical
    readouts and tables. A board still draws whatever is its own (a draggable
    line, a shaded region) on `p.ctx`.
  - JavaScript errors and failed loads are logged automatically.
- **Status line**: rewrite `sessions/<name>/status.txt` (one line) at every
  question, with progress only: `Q4 of 10`. The viewer header shows it.
  **Where to answer belongs to each board step, never the status line.** Every
  step says it in its own text, e.g. "Answer **in the terminal**". A question
  moves between board and terminal step by step, and a status line written
  once per question goes stale. It said "predict on the board" while the
  board said "answer in the terminal" (found in testing, Q4, 2026-10-01).
- The viewer logs a `view` event per board shown. Hints log the seconds
  elapsed before they were opened.
- Assets (paper figures, data) go in `sessions/<name>/assets/`, referenced
  from a board as `../assets/x.png`.
- **This repository is public.** Boards and assets are committed. Anything
  that records the learner (`events.jsonl`, `learner.md`, `terms.md`,
  sketches) stays local and git-ignored. Paper figures go in only if their
  licence allows redistribution. Commit at natural breaks in a session, not
  only at the end.

- **The chat** (2026-12-11). Issue #3, the creator: "Instead of sidecar-ing the terminal, just put a chat in
  the bottom right corner that the user can use for textual interactions. … Then the terminal is strictly for
  development work." Built the same day, with the creator testing it live:
  - *How it wakes Claude.* Claude Code runs a turn only when the user types or a watched task finishes. A
    channel (an MCP server that pushes messages into the session) was tried first, but it is a research preview:
    a custom one needs a development flag at every start, and it was "blocked by org policy" where it was
    tried, as it is by default in Team and Enterprise ones ("This policy is probably a default"). So:
    a plugin monitor (`canvas/chat.py --watch`, one line per learner message, armed when the skill runs) to
    listen, and an MCP tool (`reply`) to speak; no setting, no flag. `chat.jsonl` is the only link.
  - *Monospace* (the creator: "claude is quite good at drawing things with ascii … By knowing the width of the
    chat window, the graphics could be on par with claude code in the terminal"): each message carries the
    chat's width in characters; prose wraps, a ``` fence never does.
  - *While it waits.* "Claude is thinking…" where the reply will appear (the first reply "just appeared out of
    nowhere"; "shouldn't 'claude is writing' be 'claude is thinking'?"), replaced by what Claude is doing, from
    a PreToolUse hook ("A hook is probably the simplest?"). The waiting flag belongs to the Claude process whose
    monitor raised it, so a second session's tools never show in the learner's chat.
  - *Docked, not floating.* A QA run found the floating panel covering the board's Lock in and Save buttons; it
    is a column beside the board, a strip below it on a narrow screen. A Comments toggle in the header hides the
    comment box (the creator asked for it).
  - *Chat or terminal* (the creator: "Go for it"). The monitor's heartbeat tells the viewer that Claude reads
    the chat; then every board says "the chat" where it would say "the terminal" (`<span data-place>`, linted).
    No monitor (OpenCode, or it stopped): no chat, or a notice, and the terminal as before.
  - *The boards wake Claude too.* Before, a lock-in reached Claude only when the learner next typed. The monitor
    now reports each commitment (a prediction, a Show me try, the warm-up done), a saved comment, a sent sketch
    and an error on a live board, as one line each; hints, steps and views it leaves to `events.jsonl`. A board
    line needs no reply: the board shows its own verdict. Issue #1 (Alen Trgovcevic) proposed the same wake-up
    from Save, with a watcher on `events.jsonl`.
  - *Boards tested at 800 px*, not 900: the board beside the docked chat in a 1280 px window. Two example boards
    moved a figure there and not at 900 (a readout that wrapped beside its slider, a note under the chips).
  - QA rounds (now `bin/socratic-chattest`, 158 checks, headless, with a stand-in Claude) found what manual
    testing would not: one pasted half-emoji broke the chat stream for every viewer, a monitor that hit any
    error ended for the session, and a 3000-line chat took over 20 s to draw.
  - *The past fades* (2026-12-12). The creator: "In the chat, I think there should be something that marks when
    text is no longer relevant. Say when you go to the next question, and the previous one is faded out in the
    main view, then the chat text for the faded question should also become faded." The fade goes by time, not
    by which question a message was about: it marks the moment the learner first reaches a step or board (a
    `moved` line, written by the server from the `step` and `view` events), and everything above the latest one
    fades, at the board's .6 and back to full on hover. Tying each message to a (board, step) and lighting the
    ones that match the screen was rejected: a look back at an earlier board would light old talk and darken the
    newest, and it would hang on every board's step surviving a reload. Only new ground counts, so browsing back
    and forth or reloading changes nothing.
  - *Board flips in the chat* (2026-12-12). The creator, on a reply that ended "Q8 is up: time and leaks.": "I
    think it would be useful if there was a 'the user switched to board N' or something so it is easier to
    navigate the chat and see what chat content is for which board", "Basically logging the board flips", and
    "If the user does many flips, only record the last one before anything new is added to the chat. This way you
    can flip past boards without it spamming the chat". The server writes a `flip` line whenever the board shown
    is not the one shown last (a reload writes none). The viewer draws it as a divider with the board's title,
    which shows that board when clicked. Each flip is in `chat.jsonl`, but a divider with nothing said under it
    gives way to the next one, and a flip back to the board the talk above was on leaves none. Unlike the fade,
    the dividers follow every switch, back as well as forward: they record where the learner was, not how far
    they had got. They are not faded with the past, since they are headings. Each is pinned at the top of the
    chat while its talk scrolls under it (the creator: "Good idea with the pinning"), so reading back always
    shows which board the talk was about.
  - *The fade follows the board on screen* (2026-12-12, the same day). With the dividers in, the creator: "Could
    it be made so text is faded when it is not the current boards? Isn't that better than the current model?"
    It replaces the fade by new ground above. The talk under the dividers of the board on screen is lit and the
    rest is faded; flip back to Q3 and what was said about Q3 lights up, which is what the dividers are for. The
    two reasons this was rejected earlier the same day no longer hold. Looking back at an earlier board now lights its
    talk and dims the newest on purpose, because the learner is on that board and anything they type lands
    under its divider. And the sections come from `flip` lines in `chat.jsonl`, not from board state that has to
    survive a reload. Steps still fade within a board: a `moved` line now means a step reached for the first time
    on that board (it was new ground in the whole session, so a step first revealed on an earlier board moved
    nothing), and that board's talk from before it fades. Claude's reply lands under the divider where it
    arrives. If the learner flipped while Claude was writing, it sits with the new board, and nothing tries to
    guess which board a reply was about. Talk from before the first divider (a session older than the dividers)
    has no board and stays faded. The viewer draws a divider itself the moment the learner switches, and the
    server's line confirms it. The full test run found a message typed right after a switch, before the `flip`
    line came back, filed under the board before.
  - *A thread under each step* (2026-12-18). It replaces the side chat, its dividers and both fades. After trying
    LearnHarness, the creator: the chat on the right "lives its own life"; the board's and the chat's timelines
    are asynchronous; instead of one long run, a branched side chat on each question of the board, with the reply
    directly under it, inviting a new response under it. The
    board is ordered by place and the chat was ordered by time, and every message is about a place: the dividers and
    fades mapped time back onto place after the fact. What it cost: a question sat away from the figure it was about
    (split attention); Claude's reply landed under whatever board was on screen when it came; the step answered in
    words said "Answer in the chat", sending the learner away from its own question; and a chase of a confident
    error on Q3 came in while the learner was on Q4. LearnHarness answers with one linear transcript; here the
    conversation moves into the board instead. Every step gets a thread under its content (inside the board, so it
    scrolls and fades with its step), the board's end one more for the board as a whole, and `reply` names the
    thread (`board`, `step`); with none, the newest thread still waiting. The creator chose (2026-12-18): under the
    step, not beside it (a right-hand gutter would have been about 45 columns, narrow for Claude's
    diagrams, while under the step a thread gets the step's ~110); the input open only on the current step, "Ask
    about this step" on the rest; no global chat panel (an overview of all threads, if missed, is for after a real
    session); and the comment box retired, since a thread under the step says the same and wakes Claude. The words
    step's thread is its answer box. A reply on a board not on screen shows "New reply on …" in the header, which
    takes the learner there; while Claude works on a thread elsewhere, "Claude is answering on …". A board event
    names the step to talk in (a prediction: the step its verdict opened). `chat.jsonl` stays the one record; old
    lines with no step go to their board's end. The old PCA boards put their steps in a column beside the figure,
    and there a thread is as narrow as that column (about 60 columns); boards since put steps in `main`.
  - *Beside the step on a wide screen* (2026-12-18, the same day). With the threads under the steps built, the
    creator asked whether the chat could sit right of each section when the screen is wide enough for a
    ~60-character chat. The objection to a gutter had been its ~45 columns;
    at 60 most ASCII sketches fit, and beside the step the figure and the talk about it are in view together, which
    under it they are not. From 1320 px (a 490 px column, and the step left the 744 px every board is tested at) each
    thread stands in a column right of its step, level with its top; `main` widens by the column, so the step keeps
    its width. The thread is sticky, so a step taller than the window keeps it in view, and a thread taller than its
    step stretches the step, so nothing runs under the next one. Narrower, or on a board whose steps sit in a column
    beside a figure (the old PCA boards), the threads stay under their steps. The words follow: "the chat to the
    right" beside, "the chat below" under; the monitor line's cols tells Claude the width either way. The chattest
    checks every example board at 1440 px: 50 of 57 beside, none overlapped.
  - *The recall answered in its thread* (2026-12-18, the same day). With the threads beside their steps, a recall
    showed its own answer box on the left and the thread's "Ask about this step" on the right: two places to type.
    The creator: "It doesn't make sense to have the text box in the question. The user should write in the right
    hand side chat", and "there should be a black bar like the others that say to answer in the chat to the right".
    So while Claude reads the chat, a recall shows the words step's black bar, "Answer in the chat to the right",
    hides its box and the "Questions before you answer?" line, and its thread asks "From memory, in a few words".
    What the learner sends there before "Check my answer" is the answer (`recall` in its chat.jsonl line): it wakes
    no one and shows no "Claude is thinking", since the board checks it and the `recall` event after the check
    carries it to Claude, with the learner's own score; Claude replying first could only give the answer away. With
    no chat the box stays, as the board alone (the selftest) needs it.
  - *Sending the recall checks it* (2026-12-18, the same evening). The first real recall in a thread
    went wrong three ways. The creator: "the 'Next' button in the bottom was pressable before I answered the
    question in the top. Secondly, I should write 'fairly sure' in the text, not press a button. Third, I should
    not have to press check my answer - the check should come when I answer it." So the confidence buttons and
    "Check my answer" are gone: the answer says how sure in its own words (English or Danish, the last mention
    counting), and sending it checks it, reading the confidence back ("You were fairly sure. How did your answer
    compare?"). An answer with no confidence is asked for one before the answer shows, so the confidence is still
    given blind. "Can't recall" in a few words is a miss; a message ending in "?" with no confidence is a question
    for Claude. The self-score stays as buttons: a quick judgement made on seeing the answer. And a `[data-next]`
    in a step with a commitment stays hidden until it is made, for good when the commitment reveals the next step
    itself (pressed then, it skipped one); before, only a Show me hid it. Predict keeps its confidence buttons,
    since its options are buttons too.
    The same answer showed a deeper fault: the canvas server and the monitor had started before the recall moved
    into the thread, 3 minutes earlier, and ran the old code while the board ran the new. The old server dropped the
    `recall` tag on the answer, so it woke Claude, who graded it in the chat, while the board, never seeing an answer,
    kept "Check my answer" grey. So the server and the monitor now start again on their own file's new code once it
    changes and compiles, and `socratic-canvas start` replaces a server of the session that runs older code (one from
    before that). The MCP reply server cannot: a new process would miss the client's handshake.
  - *The box the board waits on, marked* (2026-12-18, the same evening). On a wide screen the words step's answer
    box stood a screen's width from its black "Answer in the chat to the right", and looked exactly like the "Ask
    about this step" box above it. The creator: "Would it make sense to highlight the chat box when the board is
    expecting the user to write into it next? The highlight should go off after the user has written there." So a
    thread whose box the board waits on (a recall not yet checked, the words step with no message yet) has a blue
    border, ring and tint, with one pulse as it turns on and no more (the hint clocks and Claude's dots already
    move; none with reduced motion). It stays on through a question to Claude and through "How sure are you?",
    since the board still waits, and goes when the answer is in. No autofocus: beside the step, it would take keys
    meant for the board.
  - *A recall scored by its idea units* (2026-12-18, the same evening). A recall went in as an example
    sentence Claude had written in the terminal, copied, and the board offered Got it, Partly, Missed it. The
    creator asked: "Is there a learning psychologic argument why the user should mark whether they got it right?"
    There is: judging one's answer against the right one makes the feedback read, not skimmed, and trains the
    judgement of what one knows; successive relearning needs a score. But learners score a whole answer
    leniently, and score it much more accurately against its idea units (Dunlosky, Hartwig, Rawson & Lipko 2011;
    Rawson & Dunlosky 2007). The creator: "Good idea to make the idea-unit ticks." So a recall's `.answer` may be
    an `ol.units`, one idea per item, each with an "I had this" toggle and one Done ("Done: 2 of 3"): all ticked
    is Got it, none Missed it, else Partly, and the `recall` event carries the ideas ticked (`units`, `of`), so
    Partly says which part was missed and a review can bring back that part. Builders write the units (two to
    four); a recall without them keeps the three buttons, so older boards and the examples are unchanged.
  - *A warm-up statement has one reading* (2026-12-19). In a session's end-board rematch, two warm-up statements
    turned out to have two readings. One, of the form "A and B are the same number in two formats", was meant false
    (only a counter is shared; B holds more), and the learner, who held exactly that model, answered true, sure, on
    both days, reading "the same number" as the same counter, and called it a misleading question. The other was
    true only under a condition that was itself the hard part. A confident wrong answer to an ambiguous statement
    looks just like a confident error, so Claude had already added it as a review item before the learner's
    explanation took it out again. So the warm-up's statements are checked for a second reading before use: could
    a learner with the right model answer the other way? A clearer form asks one thing ("A contains everything
    needed to find B"). The creator agreed to the rule the same day.
  - *One window owns a session's chat* (2026-12-20). The creator finished one session in a Claude Code window and
    started the next in another, with the first still open. Its monitor still ran, and a monitor follows whichever
    session the canvas serves, so both listened to the new session; their delivered offset is shared, so whichever
    read first took the learner's first message ("This is so cool"), and it reached the window that was not running
    the session, whose hook then wrote its status lines into that session's chat. The creator: "Yes. Fix it now."
    So the Claude that runs `socratic-canvas start` for a session, new or resumed, owns its chat while it runs
    (`.chat-owner`); with none running (self-serve, or its window closed), the monitor already listening keeps it
    while its heartbeat is fresh and its process alive; any other monitor stands aside and reads nothing. Ownership
    goes with the start rather than the first monitor to look, since an old window looks at a new session as soon
    as the canvas switches.
  - *A finished board marks no step* (2026-12-18, the same evening). The creator, back on Q7 from Q8: "I just went
    back a board and now the last section on that board is highlighted with the lateral blue line. Should that
    really be?" The bar says where the learner is on a board; on one finished and come back to they are nowhere on
    it, and the last step's bar ran the height of its long thread beside it, the earlier steps faded. Finished is
    "a later board has been on screen": the viewer knows it live, and the server lists each board's `viewed` from
    the `view` events, so a reload still knows (and › stops calling a seen board new). Not "the last step
    answered": the words step may be answered in the terminal, where the board cannot see it.
- **Ten boards, not ten questions** (2026-12-11). Issue #2, the creator: "10 questions is too much. and the
  warm-up should be included in the count, as it challenges the user on their knowledge. Maybe an option to decide
  how many from the start, and default to 8?", then: "Let's say, all in all, there should be 10 boards. Including
  start, warm-up and ending." A session had been the start board, the warm-up, ten questions and, since
  2026-11-25, the end board: one session ran to 14 boards (eleven after the warm-up). Now the warm-up is Q1 of 8,
  so the start and the end make 10 boards; `/socratic <topic> --questions N` (or "in N questions") sets another
  length, at least 4 (warm-up, whole, one part, whole again). The arc scales with N: the whole at Q2, the
  progress check halfway, the step back after it, the whole again at QN. The quiz prompt stays verbatim, with a
  note on how its numbers map to N.
- **A board remembers its answers** (2026-12-12). Issue #4, the creator: "Right now the buttons are unmarked on
  previous boards which is confusing to look at, because I just answered a few minutes ago..". Going back kept a
  board as it was, since each board keeps its iframe, but a board loaded again (the canvas reloaded, a board edited
  and rebuilt, a session resumed) started blank: the pick unmarked, Lock in black again, though `events.jsonl` held
  the answer. Now the server puts the board's own events in the page, as JSON ahead of `board.js` (no fetch, so no
  blank first paint), and `board.js` replays them through the components' own controls once every
  DOMContentLoaded handler has run, so the verdict, the steps a lock-in reveals and a board's own `commit` handlers
  all run as they did. Nothing replayed is logged again: the chat monitor would wake Claude with each commitment a
  second time. A hint's clock runs from when its step first appeared, and a board left halfway opens at its
  current step. What a board holds itself (a drawn line, a slider) is the board's to restore, from `board.past`.
  `socratic-selftest` checks every board for it: a scripted learner commits everything, the board is loaded again
  with those events, and the two must match; all 57 example boards do.

## Board contract

- Label it: `<meta name="kind" content="source|schematic|toy|prompt">` plus
  `<meta name="source" content="…">`. The source is a citation with figure
  number and DOI for `source`, and the model and its invented parameters for
  `toy`. Use `prompt` for a board with no data, such as a reflection question
  with a sketch pad. The viewer shows the label; a missing label shows red.
- **Sketch pad**: `<div class="sketchpad" data-height="360"></div>` gives the
  learner a pad with three colours, Undo (also ⌘Z), Clear and "Send to
  Claude"; a single click makes a dot (the creator asked for both). The PNG lands
  in `sessions/<name>/sketches/` (git-ignored) and a `sketch` event names the
  file. Read the PNG: you can see it.
- **Say what is optional, and say when the board is done.** An optional part
  is labelled optional where it sits. The board's end ("End of this board",
  and a Next button) is added by `board.js` after the last step, so a board
  never writes its own; one that did showed two endings (2026-10-28).
  Q6's sketch pad was optional, but the learner, with nothing to draw, wrote "I
  cannot proceed" (round 2, 2026-10-01).
- Structure: `step` sections in the order predict → observe → show me →
  explain. **The terminal step comes last**, so nothing is left to click once
  the learner has typed an answer. With explain before show me, the learner kept
  answering in the terminal and leaving the board's Show me behind (Q4-Q8,
  2026-10-01). Boards 001-008 of the PCA session predate this rule.
- **Build commitments with the components, not by hand.** They carry the
  confidence ask, the nudge before the answer and the terminal label, which
  each PCA board rewrote by hand. `board.js` logs an `error` when the terminal
  step is not last, when a Show me has other than one `data-correct`, or when
  the steps are not siblings. They must be: the rule that hides later steps
  uses the sibling combinator, so a step in another container shows from the
  first paint.
- **A prediction gets a verdict, said plainly.** Mark the right option of a
  `div.predict` with `data-correct`. On lock-in, `board.js` marks it ✓ (and the
  pick ✗) and opens the next step with "Right." or "Not this one. You predicted
  … (fairly sure). The answer: …". A board never writes its own "You
  predicted" line. A predict with no single right answer is marked
  `data-open`; otherwise the lint logs an error. Boards 001-005 of one
  session echoed the pick and its confidence beside the right
  answer, but never said which way it went; the creator asked whether
  that was pedagogy or an error (2026-11-06). It was an error: a confident
  error corrects itself only once it is noticed (hypercorrection).
- Answers that need words go in the terminal. Boards collect commitments,
  hint use and challenge attempts. **Ask for a confidence on terminal answers
  too.** Unprompted, the learner tagged Q8's answers "(quite sure)" and
  "(guessing)", and the confident one was the error worth chasing.
- **A Show me has exactly one defensible answer, and it is an application.**
  It must not be a guess at the tutor's framing. Q5's right answer was a "look
  first" meta-answer hidden among "what is it" answers, and the learner
  reasonably picked a content answer. The fair versions (Q7-Q9) were answered
  right on the first try.
- **Define every term before a board asks with it.** A board uses a term
  only once the learner has met it, on an earlier board or in the terminal,
  or it defines the term in its own first step. Each session keeps
  `terms.md`: every term, its meaning as taught, and where it came in. Add to
  it whenever a term is introduced, and give it to every builder. It is
  git-ignored, because it traces the learner's path. Q2 asked
  about "squashing" and "depth", defined nowhere, and the learner asked how
  they were meant to answer (round 2, 2026-10-01). **Restate a term where a
  step uses it** if it was defined only in a glossary higher up or more than
  two boards back. One Show me used an abbreviation defined only under the
  predict, and the next board quoted scores whose scale was last given on Q2;
  the learner asked about both (2026-11-22, 2026-11-25).
- **Give enough context to work the question out.** Each question carries
  what the learner needs to reason it through: the setup, the mechanism or
  formula in a line or two, and what the picture shows. A few lines, not
  pages. Q5 asked about the chain rule and showed no math. The creator: "there
  is often too little context for the learner to figure out the question …
  a little bit would help a lot" (2026-10-01).
- **Every question gets a board, even one answered in the terminal.** The
  browser must always show the current question. A terminal question with no
  board leaves the previous board on screen. Its text then scrolls away under
  tool output, and the learner cannot find it (found in testing, Q3, 2026-10-01).
- Charts follow the `dataviz` skill (validated palette, light and dark, legend,
  hover with a table twin). Load it before writing chart code.
- **Write the text from the numbers, not from the plan.** Simulate a toy
  model first (node, outside the board) and measure what it actually shows,
  then describe that. Q10's first draft said "PC1 splits the bins into two
  clean clouds", but its data put the two clouds on PC2. A board that
  misdescribes its own picture teaches the error (2026-10-01).
- **Test a board before the learner can see it.** The viewer shows a board the
  instant it lands in the live session's `boards/`. So write it to
  `sessions/qa/boards/` first (git-ignored), serve that with
  `pixi run canvas sessions/qa --port 8643`, and drive it in
  `agent-browser --session qa --headed false`. With a config
  that defaults to headed, every test without the flag pops up a window and
  distracts the learner. Test events then stay out of
  the learner's log.
  Copy the board into the live session only once it passes.
- Before pointing the learner at a board, look at it and read `events.jsonl` for
  `error` events, then read its text against `terms.md` and the context rule:
  a builder's board can pass every test and still ask with an undefined word
  (Q3's first draft used "ReLU" and "max(0, w·x + b)" unexplained, caught here
  before publishing, 2026-10-01). To look at it, take an agent-browser
  screenshot, run outside the sandbox. Three things to know about agent-browser here:
  - `find` does not search inside iframes; use `snapshot -i` refs, or `eval`
    on `document.querySelector('iframe').contentDocument`.
  - Real mouse moves do not reach the iframe. Test hover with a synthetic
    `PointerEvent`, or open the board directly at `/s/boards/<board>.html`,
    where real `mouse move` / `mouse down` / `mouse up` drags work.
  - `mouse move` takes integer coordinates only, and `find role button
    --name "Sure"` also matches "Fairly sure" unless you add `--exact`.
  - Close the browser afterwards.
  - Never script a session the learner can see. They can drive any agent-browser
    session from its dashboard, so test in a separate `--session qa`, then
    delete the test's events before they start.

## Roadmap

1. ~~The construct~~: server, viewer, board.js, the reference board (2026-10-01).
2. **The operator's monitor.** A `UserPromptSubmit` hook prints the events
   that arrived since the last message, so Claude sees every prediction
   without being told. Its plain stdout is injected into context, with a
   10,000-character limit. The sketch pad, the other half of this step, was
   built during the PCA test.
3. ~~**One real topic, end to end**~~: PCA, `sessions/pca/`, 2026-10-01, all
   ten questions. The creator called the interactive graphics, timed hints and
   analogies "absolutely hilarious and fun" and the whole "a super efficient
   framework". The friction was all system plumbing; about 15 fixes, each now
   a rule above. The creator welcomes the wait while the next board is built:
   it is time to sit with the question and their answer. So spend that time
   on board quality, and don't race to cut latency.
4. **A second test round, on a different topic** (the creator, 2026-10-01), to
   flush out the remaining teething problems: round 2, stopped after Q7 of
   10 (the creator's call).
   ~~Move what every board repeats into `board.js`~~: done 2026-10-01, the
   components above. **Verdict on building one question ahead:** it works once
   a builder copies a tested board on a 15-minute budget. Q2 to Q5 took 7 to 9
   minutes each, inside the roughly 10 the learner spent per question; Q1 from
   scratch took 35, and boards needing a new model took 15 to 30 (Q7 to Q10).
   Builders that measured first corrected two of Claude's briefs: an
   all-zero start never moves, and a one-neuron-per-layer chain of ramps
   blocks all blame. What failed were the
   briefs, not the building: undefined terms (Q2, Q3) and too little context
   (Q5), now rules and `prompts/board-brief.md`. Q8 to Q10 were built but
   never shown.
   Then **build one question ahead** (the creator's idea, 2026-10-01). While
   the learner answers Q(n), a background subagent builds Q(n+1) into the qa
   session. There it simulates, measures and tests the board headless, so the
   viewer never shows it early. Its prompt starts with `prompts/board-brief.md`,
   verbatim: the checklist every board must pass, so no rule depends on a
   brief written by hand. After the answer, Claude adjusts or replaces
   the queued board and publishes it. **Publishing Q(n) and starting Q(n+1)'s
   builder are one step**, and a resumed session (after `/clear` or a switch of
   machine) first checks that the next board is queued or building. In one
   session a `/clear` left the record saying only that Q8 was
   queued; Q8 went live with no Q9 builder, and the learner asked why Q9 was
   not ready (2026-11-22). **While a board is still building, keep
   the learner on quick terminal questions** about the last one ("Good idea",
   the creator, 2026-10-01). Start Q1's builder at setup, beside the literature
   agent: launched during the warm-up, it had written nothing 8 minutes later,
   when the plan was already shown (round 2, 2026-10-01). It then took 35
   minutes in all (13:04 to 13:39), against about 10 a learner spends on a
   question: give a builder a 15-minute budget and a tested board to copy. The subagent's work never scrolls the
   terminal, and the board code stays out of the main context, which in the
   PCA session filled mostly with board code. One question ahead removes the
   forced wait without losing adaptivity; more would waste builds whenever an
   answer changes the plan.
5. **The chair.** `/learn <topic>` goes from decision to first prediction in
   under ~2 minutes. A background agent fetches and reads the literature while
   the learner is already answering the first challenge; in the PCA test that
   took 20 min, and a warm-up board covered the wait. The research agent's
   prompt must forbid sending the learner's email or any other identifier to a
   service. In the PCA test it gave the learner's email address to
   api.unpaywall.org, which requires one; skip such services instead.
6. **Staying loaded: spaced review** (the creator asked for it, 2026-10-01;
   first version built 2026-11-25, when a session ended and the
   creator asked "What happens now?"). Until then a finished session simply
   stopped: the PCA session's due dates (2026-10-02, 2026-10-08) sat in
   `learner.md`, read by nothing, and passed. Now:
   - `sessions/<name>/reviews.json` (git-ignored): the session's loose ends as
     items, each with an `idea`, a `why` (for the builder only, never shown),
     an interval and a due date. Written at the session's end, every item due
     the next day.
   - `canvas/review.py`: `due` lists what is due in every session; `score`
     reads a review board's predicts and Show me's by `data-id` prefix; `mark`
     moves an item along the ladder (1 day, 1 week, 1 month, 3, 6 months; a hit
     on a guess stays put, a miss goes back to tomorrow).
   - A `SessionStart` hook (`.claude/settings.json`) prints what is due when
     Claude Code opens, to the learner and to Claude. Once a day since 2026-12-18: it ran on every startup,
     resume and `/clear`, so a day of plugin work repeated the same notice in session after session, each
     time asking Claude to offer the review first. The creator: "These reminders should only come _once_ per
     day ish." `due --daily` keeps the day it last spoke in `$SOCRATIC_HOME/.review-noticed`.
   - `/socratic-review <session>` (`.claude/skills/socratic-review/`): publishes the review
     board built ahead, follows it, scores it, and starts the next one's builder
     (`prompts/board-brief.md` then `prompts/review-brief.md`). Review 1's builder
     starts the moment the session's last question is answered.
   - `canvas/end.html`, copied in as the session's last board: the learner's own
     record read live from `events.jsonl` (calibration: how often "sure" was
     right), and the review dates. It holds no data, so it is committed.
   Still missing: a learner model across topics, and reviews for sessions that
   ended before this.
7. **Figures from papers.** Crop them from PDFs (PyMuPDF via pixi), cited on
   the board.
8. **Copy JSON off by default (dev note, the creator, 2026-12-07; done 2026-12-13).** Since 2026-12-04 (`a345738`, Alen
   Trgovcevic) every board ends with a comment box and a Copy JSON button. In one session (Q3) the
   learner asked "Why can I select to copy JSON now?"; Claude reads `events.jsonl` directly, so the button
   did nothing for them. The creator: "this should be an option that the user can enable. It shouldn't be
   on by default." Copy JSON is for a harness that cannot read `events.jsonl` (browser and agent on
   different machines, a sandbox that denies reading the session folder, a harness with no file tool).
   The note planned a switch for Copy JSON alone (`SOCRATIC_COPY_JSON=1` or a per-session setting),
   with the comment box staying as it was. On 2026-12-13 the creator said "It should be off by default",
   then "It can be together with the comments box as they probably correlate". Asked whether Copy JSON
   should get its own toggle beside Comments or share it, the creator chose one toggle, both off. The
   viewer's Comments toggle now shows or hides the comment box and its Copy JSON together, and it starts
   off. It is remembered under a new key (`canvas:comments`): the old `canvas:notes` was written as on at
   every page load while on was the default, so it recorded nothing anyone chose. Inside the viewer the
   box is hidden from the first paint, so it does not flash before the viewer's `state` message. Opened
   alone (the selftest), the box shows, so the layout lint still checks it.
9. **The science of learning, applied (2026-12-13).** The creator asked for a critical review of the plugin
   against the scientific psychology of learning: "The goal is to make use of as many elements of the
   scientific psychology of learning, in order to increase the efficiency of learning for the user." The
   verdict: strong inside a board (a bet with a confidence before any reveal, a plain verdict, a nudge before
   the answer, live models), weak across boards and days. Almost nothing was retrieved inside a session: boards
   restated earlier ideas ("From Q2 and Q3 you know…"), handing over what the learner could have recalled.
   Practice was blocked, each predict and Show me testing only its own board's idea. Spaced review held only
   the loose ends, so everything got right was never retrieved again, though in round 2 a count right on a
   board was missed 39 minutes later. The warm-up had no answer key: a statement no question covered was never
   settled, and the end board's calibration left the warm-up out. And two texts disagreed: the intro board
   promised "after a break, you recall first", which resume did not do, and rule 4 claimed understanding after
   an immediate transfer while the intro said only once right again later. The creator: "Put it in an
   untracked doc and start implementing." The top three, done the same day:
   - **Recall before reminding** (design rule 9): a `div.recall` component, an earlier idea written from
     memory with a confidence, checked against the board's answer and scored by the learner. From Q3 each
     board opens with one, two or more boards back, rotating across the objectives; a recap becomes the
     check's answer. From Q4, a Show me lure is what an earlier idea would predict (interleaving). Rule 4 now
     counts an idea as understood once it is also recalled later.
   - **Reviews hold the objectives and retire**: one item per learning objective as well as per loose end;
     the ladder is 1 day, 1 week, 1 month, and the third hit in a row, each on its own day, retires an item
     (successive relearning, Rawson & Dunlosky 2011). Review boards open each item with a recall.
   - **The warm-up is settled**: every statement carries `data-truth`, logged but never shown; the end board
     re-asks the warm-up and settles each statement, with the start beside now; one still wrong becomes a
     review item. `board.mount` gives components a board builds after loading (that rematch) their controls
     and replay.
   Found on the way: the warm-up's Done button sat outside `ol.beliefs`, so the layout lint took it for a board
   control, and every learner's Done logged a false layout error. The rest of the review (draw-your-prediction,
   worked examples for novices on procedures, fewer new terms per board, running calibration, two sittings,
   measuring retention from the review log) is still to do.
10. **One example, kept current (2026-12-19).** `examples/` held six sessions' boards and a demo; each passed the selftest, but each showed the rules of its own
   day, and four had stopped partway. The creator: "They're outdated and some are not even finished", then "Maybe we
   should just have a single good example - like PCA". PCA's own boards were the oldest (round 1, drawn by hand
   before the components), so the example was rebuilt instead: a whole session of eight questions under the rules of
   that day, with a simulated learner. The persona and the goal are round 1's, the sources round 1's
   `sources.md`; the confident errors are those round 1 found (units, "the biggest variance is the biology").
   `plan.md` says the learner was simulated. The chat test, which borrowed boards from two examples, now runs on
   this one, and writes its own board for the one layout no example should have (steps in a column beside a
   figure). Then: "Implement this as the standard example". Nothing in the skill had pointed at an example: a
   builder copied the session's previous board, and the warm-up and Q2 had none to copy. Now the board-builder
   opens the example's board of its own kind (whole, part, step back, last), the chair copies its warm-up, and a
   rule that changes what a board must be rebuilds the example's boards in the same change. The creator then: "This
   is the reference quiz so it should be correct. Correct the wrong wording." Every words step said where to answer
   twice: `board.js`'s label ("Answer in the chat and say how sure you are") and then the board's own "Answer in the
   terminal", which the contract had asked for since 2026-10-01, before `board.js` labelled the step. The contract
   now leaves it to the label; the example's boards and `end.html` lost the second line.
