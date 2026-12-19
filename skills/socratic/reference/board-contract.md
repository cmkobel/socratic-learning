# The board contract

What the canvas does, and what every board must be. `<session>` is `$SOCRATIC_HOME/<name>`; the canvas code is
in the plugin's `canvas/`. Testing a board is in `running.md`.

## How the canvas works

- `canvas/server.py` (standard library only) serves `canvas/viewer.html` and
  the session directory. A server-sent event stream tells the viewer whenever a
  board appears or changes.
- **Claude writes a board** as one self-contained HTML file:
  `<session>/boards/NNN-slug.html`. The viewer jumps to a new board within
  about a second. An edited board reloads. Every board keeps its own iframe, so
  going back (‹, ←, or the browser's Back) finds it exactly as the learner left it.
  **A board loaded again** (a reload of the canvas, an edited board, a resumed
  session) still shows what the learner committed on it: the server serves it with
  its own events from `events.jsonl`, and `board.js` replays them, logging nothing
  new: the steps revealed, each pick with its confidence and verdict, Show me tries,
  the warm-up's answers (issue #4, 2026-12-12), and its chat threads. What a board holds
  itself (a slider's position, a drawn line) it restores from `board.past`, its own
  events; `board.restoring` is true while the replay fires its `commit`s.
  Each move the learner makes is a history entry named in the hash (`#003-timing`),
  so Back and Forward step through boards, a reload stays on the board and a link
  opens it; a move the learner did not make adds no entry (the creator asked why
  Back left the canvas, 2026-12-07).
- **The server injects `canvas/board.js`** into every board:
  - `board.send(type, data)` appends to `<session>/events.jsonl`.
  - Under every step, `board.js` adds the step's chat thread, and after the board's end one more ("The chat",
    below). A board never writes its own chat box or comment box. The comment box it once added is gone
    (2026-12-18): a thread under the step says the same, where it belongs, and wakes Claude. Copy JSON stays at
    the board's end while there is no chat, for a harness that cannot read `events.jsonl`.
  - `<section class="step">` sections are revealed one at a time by
    `board.next()` or a `[data-next]` button. Each revealed section receives a
    `reveal` event. A `[data-next]` in a step with a commitment (predict, Show me, warm-up, recall) stays hidden
    until it is made, and for good when the commitment reveals the next step itself (no `data-stay`): it let the
    learner past an unanswered recall (2026-12-18). So a recall, predict or warm-up step needs no `[data-next]`.
    The newest step shown is the current one (the blue bar; earlier steps faded) until the learner has had a later
    board on screen: a board come back to marks no step and fades none (the viewer says so, from `view` events).
  - `<details class="hint" data-unlock="90">` stays locked for 90 s after its
    step appears.
  - **Components** build the repeated parts from plain markup (the API is at
    the top of `canvas/board.js`): `div.predict` (options, then a confidence,
    then Lock in; the right option carries `data-correct`, and the verdict opens
    the next step), `div.showme` (a nudge on a first miss, the answer on a hit
    or a second miss), `ol.beliefs` (true or false with a confidence, for a
    warm-up; each statement's `data-truth` goes to the record, never to the
    screen), `div.recall` (an earlier idea written from memory, saying how
    sure in the answer's own words, in the step's thread under "Answer in the chat …" while Claude reads the chat,
    else in a box of its own; sending it checks it against its `.answer`, and the learner scores it: a tick for
    each idea unit their answer had, when the `.answer` is an `ol.units` with one idea per `<li>`, else Got it,
    Partly, Missed it; design rule 9), and `section.step[data-where="terminal"]` (answered in words:
    labelled "Answer in the chat below", answered in the step's own thread, or "in the terminal" with no chat, with the
    confidence ask). The shared colour tokens and base styles come with them; a
    board's own `<style>` overrides any of it. A slider's readout (a `<b>` or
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
- **The chat** (2026-12-11; on the steps since 2026-12-18): a thread under every step, and one after the board's
  end, drawn by `board.js` inside the board: under the step, or beside it on a screen 1320 px wide or more (a column
  of about 60 characters; the page widens by it, so the step keeps its width; a thread taller than its step makes
  the step as tall). The current step's thread is open; an earlier step's opens with "Ask
  about this step"; a thread with messages always shows, and fades with its step. A thread whose box the board waits
  on (a recall not yet checked, the words step not yet answered) is marked in blue until it has its answer, so it
  reads apart from the "Ask" boxes, which look the same. The server appends the learner's
  messages to `<session>/chat.jsonl` with their `board` and `step` (and the step's heading as `label`), and Claude's
  replies, which name the same, come back through the viewer, which hands each board its own lines. A reply on a
  board not on screen shows "New reply on …" in the header; one below the fold on the board on screen, "↓ New
  reply". The server tells the viewer whether a chat monitor is listening, and the viewer tells every board
  (`session-flow.md`, "The chat"). Put steps in `main`, as siblings, not in a column beside a figure: there the
  thread can only go under the step, and is as narrow as the column. The side chat it replaced, with its board dividers and its
  fades, is in `docs/design-notes.md`.
- **Status line**: rewrite `<session>/status.txt` (one line) at every
  question, with progress only: `Q4 of 8` (the warm-up is Q1). The viewer header shows it.
  **Where to answer belongs to each board step, never the status line.** Every
  step says it: a step on the board in its own text ("Choose below", "on the board"); a recall and the step
  answered in words (`data-where="terminal"`) get it from `board.js`, "Answer in the chat …" with the ask for how
  sure, so their text says it no more: a second "Answer in the terminal" in the step's own words repeated the
  label (the creator, 2026-12-19). A question moves between board and chat step by step, and a status line written
  once per question goes stale. It said "predict on the board" while the
  board said "answer in the terminal" (found in testing, Q4, 2026-10-01).
- The viewer logs a `view` event per board shown. Hints log the seconds
  elapsed before they were opened.
- Assets (paper figures, data) go in `<session>/assets/`, referenced
  from a board as `../assets/x.png`.
- **The learner's records stay private.** A session lives in `$SOCRATIC_HOME`,
  outside any repository. `events.jsonl`, `chat.jsonl`, `learner.md`, `terms.md`,
  `reviews.json` and sketches record the learner: never send them anywhere,
  and never copy them into a public repository. A paper figure goes on a board
  only if its licence allows redistribution, since boards may be published as
  examples.

## Board contract

- Label it: `<meta name="kind" content="source|schematic|toy|prompt">` plus
  `<meta name="source" content="…">`. The source is a citation with figure
  number and DOI for `source`, and the model and its invented parameters for
  `toy`. Use `prompt` for a board with no data, such as a reflection question
  with a sketch pad. The viewer shows the label; a missing label shows red.
- **Sketch pad**: `<div class="sketchpad" data-height="360"></div>` gives the
  learner a pad with three colours, Undo (also ⌘Z), Clear and "Send to
  Claude"; a single click makes a dot (the creator asked for both). The PNG lands
  in `<session>/sketches/` and a `sketch` event names the
  file. Read the PNG: you can see it.
- **Say what is optional, and say when the board is done.** An optional part
  is labelled optional where it sits. The board's end ("End of this board",
  and a Next button) is added by `board.js` after the last step, so a board
  never writes its own; one that did showed two endings (2026-10-28).
  Q6's sketch pad was optional, but the learner, with nothing to draw, wrote "I
  cannot proceed" (round 2, 2026-10-01).
- **Name the terminal only as `<span data-place>the terminal</span>`.** A board cannot know whether Claude
  reads the chat; `board.js` turns the span into "the chat below" when it does ("to the right" when the threads
  stand beside their steps) (or into the span's `data-chat`
  text, for a sentence that needs other words). Written plainly it stays "the
  terminal" in a chat session, so the lint logs an error. Text only inside the span.
- Structure: `step` sections in the order recall (from Q3, design rule 9) →
  predict → observe → show me → explain. **The step answered in words comes last**, so nothing is left to click once
  the learner has typed an answer. With explain before show me, the learner kept
  answering in the terminal and leaving the board's Show me behind (Q4-Q8,
  2026-10-01). Boards 001-008 of the PCA session predate this rule.
- **Build commitments with the components, not by hand.** They carry the
  confidence ask, the nudge before the answer and the where-to-answer label, which
  each PCA board rewrote by hand. `board.js` logs an `error` when the words
  step is not last, when a Show me has other than one `data-correct`, when a
  warm-up statement has no `data-truth` (a list with no right answers is
  marked `data-open`), when a recall has no `.answer`, or when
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
- Answers that need words go in the chat, the words step's own thread (the terminal when there is none). Boards collect commitments,
  hint use and challenge attempts. **Ask for a confidence on answers in words
  too.** Unprompted, the learner tagged Q8's answers "(quite sure)" and
  "(guessing)", and the confident one was the error worth chasing.
- **A Show me has exactly one defensible answer, and it is an application.**
  It must not be a guess at the tutor's framing. Q5's right answer was a "look
  first" meta-answer hidden among "what is it" answers, and the learner
  reasonably picked a content answer. The fair versions (Q7-Q9) were answered
  right on the first try.
- **Define every term before a board asks with it.** A board uses a term
  only once the learner has met it, on an earlier board or in the conversation,
  or it defines the term in its own first step. Each session keeps
  `terms.md`: every term, its meaning as taught, and where it came in. Add to
  it whenever a term is introduced, and give it to every builder. It stays
  private, because it traces the learner's path. Q2 asked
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
- **Every question gets a board, even one answered in words.** The
  browser must always show the current question. A question asked only in words, with no
  board, leaves the previous board on screen. Its text then scrolls away under
  tool output, and the learner cannot find it (found in testing, Q3, 2026-10-01).
- Charts follow the `dataviz` skill (validated palette, light and dark, legend,
  hover with a table twin). Load it before writing chart code.
- **Write the text from the numbers, not from the plan.** Simulate a toy
  model first (node, outside the board) and measure what it actually shows,
  then describe that. Q10's first draft said "PC1 splits the bins into two
  clean clouds", but its data put the two clouds on PC2. A board that
  misdescribes its own picture teaches the error (2026-10-01).
