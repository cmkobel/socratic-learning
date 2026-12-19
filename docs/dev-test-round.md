# A dev-test round

A realistic quiz in which the learner is also the tester. The learner takes the
quiz for real; Claude may change the system whenever something breaks or chafes.
Round 1 was PCA (2026-10-01). Everything it taught is in the
skill's `reference/design-rules.md` and `board-contract.md`; read those first, all of them.

## Setup, before the first question

1. Create the session: `$SOCRATIC_HOME/<slug>/`. Start the learner's canvas
   (`socratic-canvas start <slug>`, port 8642) yourself. Not as a background task: those stop after two hours.
   Boards are tested with `socratic-selftest`, which needs no server (`running.md`).
2. Open the viewer for the learner in their own browser
   (http://127.0.0.1:8642/). Never script that session.
3. Start a background agent on the literature. It writes
   `$SOCRATIC_HOME/<slug>/sources.md`, and it must not send the learner's email or any
   other identifier to any service. Start Q1's builder beside it (see "Build one
   question ahead"); Q1 follows from the warm-up, so it needn't wait for the plan.
4. While it reads, build the warm-up board with the components in `board.js`
   (`div.predict`, `ol.beliefs`): a quick hands-on round plus belief statements
   rated for confidence. Test it, publish it, and only then do any system work,
   behind it. Round 2 built the component library first, and the learner waited
   12 minutes for the first board (2026-10-01).
5. Show the plan once the sources are in, per `skills/socratic/reference/quiz-prompt.md`.

## During the quiz

- A message that starts with "dev:" is the creator testing the system, not an
  answer to the quiz.

- **Build one question ahead.** While the learner answers Q(n), a background
  subagent builds Q(n+1) into `$SOCRATIC_HOME/qa/boards/`. Its prompt is
  the `socratic:board-builder` agent (its definition is the board brief), with the question's own spec. It simulates first, writes
  the text from the measured numbers, gives the question enough context to be
  worked out (the setup, and the formula or mechanism in a line or two), and
  tests the board headless. After the
  learner's answer, adjust or replace the board, then copy it into the session.
  If it isn't ready when the learner is, ask quick questions in the terminal
  about the last board.
  This is a roadmap item, so test it as a feature: note what works and what
  does not.
- Every question gets a board. The status line is progress only. The terminal
  step is each board's last step. Keep `$SOCRATIC_HOME/<slug>/terms.md` and put it in
  every builder's brief: a board may only ask with terms the learner has met.
- Read `events.jsonl` (and any sketch PNG) at every message. Record the learner
  in `$SOCRATIC_HOME/<slug>/learner.md`, which stays local.
- **Every system fix:** test it, commit it, write the rule into `skills/socratic/` and the why into `docs/design-notes.md`.
  Do not push until the creator says so.
