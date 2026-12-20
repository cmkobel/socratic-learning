# A session, from the chair to the last question

`<session>` is `$SOCRATIC_HOME/<name>` (default `~/socratic-sessions/<name>`); `<root>` is the plugin root,
given in SKILL.md. A session runs `quiz-prompt.md`, the creator's prompt, with the canvas beside it.

## Files of a session
```
<session>/boards/NNN-slug.html   what the learner sees, in order (000 is the intro, the last is the end board)
<session>/queued/                boards built ahead and tested, waiting to be published
<session>/assets/                figures and data a board loads as ../assets/x.png
<session>/status.txt             one line, progress only: "Q4 of 8"
<session>/events.jsonl           every learner action on the boards (written by the server)
<session>/plan.md, sources.md    the plan shown to the learner; the literature notes, the only citable source
<session>/terms.md               every term the learner has met, its meaning as taught, and where
<session>/learner.md             answers, confidences, confident errors, loose ends, where we are
<session>/reviews.json           spaced-review items (written at the end; see review.md)
<session>/sketches/              PNGs from the sketch pad
```
`learner.md` is the record that survives a `/clear` or a switch of machine: keep "where we are" current
(which board is live, which is queued or building, what was asked and not yet answered).

## Length
**8 questions, the warm-up being Q1**, unless the learner asked for another number (`/socratic <topic>
--questions N`, or in words); with the start and the end board, 10 boards. Sessions had ten questions after the
warm-up, and one ran to 14 boards. The creator: "10 questions is too much", and the warm-up counts "as it
challenges the user on their knowledge" (2026-12-11).
- The arc, for N questions: Q1 the warm-up, Q2 the whole (rule 6), then the parts, and QN the whole again. The
  progress check comes halfway (after Q4 of 8), in the chat; the question after it is the step back.
- At least 4: the warm-up, the whole, one part, the whole again. Below 6 there is no room for a step-back board,
  so ask for the mental model in the chat.
- Write N into `plan.md` and the status (`Q3 of 8`). If the learner asks partway for more or fewer, re-plan the
  arc from the next question and rewrite both.
- After QN's answer, end the session (`wrap-up.md`): the end board is the last.

## The chair: `/socratic <topic>`
**Nothing comes before the first board.** In round 2 the warm-up waited 12 minutes behind system work, and the
learner asked why the first board took so long. Decision to first prediction in about 2 minutes:
1. Pick a short slug, make `<session>/`, and copy `<root>/canvas/intro.html` to
   `<session>/boards/000-how-this-works.html`: the first board says how the quiz works and why (the bets, the
   confidence ratings, the clocked hints), so the learner never wonders what a step is for. It says "eight
   questions": with another length, change the number in the copy.
2. `socratic-canvas start <name>` (outside the sandbox; in self-serve mode the learner runs it, `running.md`).
   On a first session it also starts the board test's browser downloading in the background and says so; go
   on, since Q2's test waits for it. A line that board tests cannot run (no Node.js 20+) goes to the learner.
3. Write the warm-up board yourself, straight into `boards/001-warmup.html`: an `ol.beliefs` of 5 or 6
   statements on the topic, each true or false with a confidence, and a step answered in words asking **"what do you
   want to be able to explain at the end?"** (rule 7: ask the goal, don't infer it). Status `Q1 of 8`: the
   warm-up is a question too. Every statement carries its answer, `<li data-truth="true">` or `"false"`: the
   board never shows it, and the end board re-asks the warm-up and settles each statement against it.
   **Each statement has one reading for someone who knows the topic**: before using it, ask whether a learner who
   holds the right model could still answer the other way, and if so rewrite it. A statement read two ways scores a
   right model as a confident error, which the session then chases and the reviews bring back (2026-12-19).
   The standard example's warm-up, `<root>/examples/pca/boards/001-warmup.html`, is one done right: copy its
   skeleton, not its statements.
4. While the learner is on it, start in the background, in one message:
   - **the literature agent**: fetch and read sources, write `<session>/sources.md` with exact quotes, figure
     numbers and DOIs, and what is verified versus from memory. Its prompt **forbids sending the learner's
     email or any other identifier to any service** (in the PCA test one gave the learner's email address to
     api.unpaywall.org, which requires one; such services are skipped);
   - **Q2's builder** (`board-builder`, `socratic:board-builder` in Claude Code): the overview board
     (rule 6, whole first), which holds whatever the learner's goal turns out to be. Zoom-in boards wait for
     the goal.
5. From the warm-up answers and the stated goal, write `plan.md` and show the plan as the quiz prompt asks
   (objectives, the arc, how the modes vary). The arc is in "Length": whole, then parts, then the whole again.
   The plan covers every warm-up statement, the confident errors first: an uncorrected confident error is the
   kind that comes back a week later (Butler, Fazio & Marsh 2011). Keep the objectives' ids in `plan.md`; they
   become review items at the end (`wrap-up.md`).

## Each question: build one ahead
While the learner answers Q(n), a background `board-builder` (`socratic:board-builder` in Claude Code) builds
Q(n+1) in `$SOCRATIC_HOME/qa`, where it simulates, measures and tests the board headless, so the viewer never
shows it early. Its prompt
gives the question's job, its steps and sources, the paths (`<root>`, `<session>`, qa), and `terms.md`; the
agent's own definition carries the board brief, the checklist every board must pass, so no rule depends on a
brief written by hand. Give it a tested board of this session to copy and a 15-minute budget: copied boards
took 7 to 9 minutes, against about 10 a learner spends on a question; a new model 15 to 30. Before this session
has one (Q2), or for a kind it has not had yet (the first recall, the step back, the last whole), name the
standard example's board of that kind, in `<root>/examples/pca/boards/`: a whole session under today's rules,
its learner simulated (the creator, 2026-12-19).
- **From Q3, name the recall the board opens with** (design rule 9): one earlier idea, its question in a new form
  and its answer. Pick it two or more boards back when there are that many, rotating across the objectives, first
  an idea the learner got right only on a guess or with a nudge, or got wrong and was shown; never a warm-up
  statement still open (rule 1), never this board's own answer. From Q4, also name the earlier ideas a Show me
  lure may come from (rule 4). Read each recall's result in the events: a "got it" whose written answer misses
  the idea is worth one line in the chat, and the idea goes into `learner.md` as a loose end.
- After the learner's answer, adjust or replace the queued board, test it again, and publish: move it into
  `<session>/boards/`, rewrite `status.txt`, add its new terms to `terms.md`.
- **Publishing Q(n) and starting Q(n+1)'s builder are one step.** A `/clear` once left the record saying only
  that Q8 was queued; Q8 went live with no Q9 builder, and the learner asked why Q9 was not ready.
- **While a board is still building, keep the learner on quick questions in the chat** about the last one (in its
  words step's thread, where the talk already is). The
  creator welcomes the wait: it is time to sit with the question and their answer. So spend it on board
  quality, and don't race to cut latency.
- One question ahead, not more: more would waste builds whenever an answer changes the plan.
- Builders that measured first have corrected the brief (an all-zero start never moves; a chain of
  one-neuron layers blocks all blame). Read a builder's report against your intent, then look at the board yourself
  (`running.md`, "Before pointing the learner at a board").

## In the conversation
Ask more, explain less; turns stay short. Work from what the learner actually said: after a miss,
"what did your answer assume?" before any explanation. Chase confident errors. Halfway (after Q4 of 8), a
progress check ("here's what you're grasping, here's what's still fuzzy"), never naming which open belief a
coming question tests (rule 1). The question after it, a step back: the learner describes the mental model they
are building. Record every answer, its confidence and what it showed in `learner.md` as you go, and for each
idea whether it has been recalled later, in a new form: only then does it count as understood (rule 4).

## The chat
The chat lives on the boards: **every step has a thread under it**, and the board's end has one more, for what
belongs to the board as a whole. In Claude Code it is where the learner writes; the terminal is for work on the
plugin ("dev:"). The creator asked for a chat so the learner never leaves the canvas (2026-12-11), and for threads on the
steps because one stream beside the board "lives its own life", its timeline apart from the board's (2026-12-18).
A question sits under what it asks about, the answer comes in under it, and going back to a board brings its talk.
- **While the `socratic-chat` monitor runs** (it starts when this skill runs), each message arrives as one line:
  `socratic chat · sent HH:MM:SS · board B · step S "heading" · C cols · learner: "…"`, where B and S name its
  thread (S a step's number, or `end`), and `sent` tells a message typed during your last turn from a new one.
  Answer with the `reply` tool, never in the terminal, **with `board` and `step` from the line**, so the answer
  lands under the step it is about. Several messages in one thread get one answer; in different threads, one
  reply each. With no thread named, `reply` goes to the newest thread still waiting, and says which others wait.
- **The step answered in words is answered in its own thread**: its input is the answer box, and your follow-up
  on the answer goes there too. The talk while the next board builds goes on in that thread.
- **A recall is answered in its thread too**, but the board checks it: the learner's answer, with how sure in
  its own words, is checked as it is sent, and reaches you only in the `recall` board line (with their score of
  it), never as a chat message, so you never answer a recall before its check. A question about the recall
  (ending in "?", no confidence) does reach you: answer it without giving the answer away.
- **Where you start a thread yourself**: a confident error to chase in the step its line names (for a prediction,
  the step its verdict opened, where the learner is); the progress check, a step back asked in words, the recall
  after a break, anything about the board as a whole: at the board's end (`step: "end"`) of the board on screen.
- **The boards report too**: `socratic board · sent … · board B · step S · predict q4: "…" (fairly sure) → wrong`,
  and likewise a recall checked, a Show me try, the warm-up done, a sketch sent, an error on a board. Before,
  Claude saw a lock-in only when the learner next typed. A board line needs no reply, since the board shows its
  verdict; reply only when it is worth it: a confident error to chase once they have read the verdict, a sketch to
  answer, a broken board to fix. Hints and steps are not reported: read them in `events.jsonl`.
- **A reply on another board** than the one on screen: the header says "New reply on …" and takes the learner
  there; while you work on a thread elsewhere, it says "Claude is answering on …". So answer in the thread the
  message came from, even when the learner has moved on: they will find it.
- **One Claude Code window owns a session's chat**: the one that ran `socratic-canvas start` for it (new or resumed),
  while it runs. Another window's monitor stands aside, so a window left open on a finished session no longer takes
  the next session's messages (2026-12-20). To move a session to another window, resume it there.
- **No monitor** (OpenCode, or it stopped): no thread takes input, what was said stays readable, and boards say
  "in the terminal". Messages sent meanwhile wait in `chat.jsonl` and arrive once a monitor runs again.
- **Monospace, `C` columns wide**, like a terminal: an ASCII sketch, table or aligned layout goes in a ``` fence
  within C columns (fenced lines never wrap; prose does). C depends on where the thread stands: on a wide screen
  (1320 px and up) beside its step, about 60 columns; narrower, under it, about 110; under a step in a column beside
  a figure, fewer. Draw to the C of the line you answer. A sketch in a thread helps a reply; the question itself
  still gets a board.
- While you work, the waiting thread shows what you are doing (a hook): no need to announce it. Turns stay short.
- `chat.jsonl` is the learner's record like `events.jsonl`: private, read it on resume, never commit it. Each
  learner and Claude line carries its `board` and `step`; a line from before the threads has none, and shows at
  its board's end.

## `/socratic resume <name>`
After a `/clear`, a crash or a switch of machine: read `learner.md` ("where we are"), `terms.md`,
`status.txt`, the tail of `events.jsonl` and of `chat.jsonl`; `socratic-canvas start <name>` (it keeps a running
server); then
**check that the next board is queued or building, and start its builder if not**, before saying anything
else. Then pick up the conversation where the record says it stopped. **After a break of a day or more** (the
last event's date), recall first, as the intro board promises: before pointing at a board, ask in the chat (the end
thread of the board on screen) for the last two boards' ideas from memory, with a confidence, then go on. Until 2026-12-13 the intro promised this and
resume did not do it.

## Moving between machines
Sessions are a plain local folder. To continue on another machine, copy `<session>/` across. If the other
machine already has the session, merge rather than unpack over it: events concatenated in time order, the newer
`learner.md` and `terms.md` as the base plus whatever only the other side had. A plain unpack once lost the
warm-up answers on one side.
