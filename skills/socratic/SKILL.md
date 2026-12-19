---
name: socratic
description: Socratic learning with a live canvas. Start a quiz of 8 questions, the warm-up included, on any scientific topic (`/socratic TOPIC`, or `/socratic TOPIC --questions N`), resume one (`/socratic resume NAME`), run a spaced-review rematch (`/socratic review [NAME]`), or end a session (`/socratic end NAME`). Use when the learner asks to learn, be quizzed on or review a topic this way, or when the startup notice says a review is due.
argument-hint: "<topic> [--questions N] | resume <name> | review [name] | end <name>"
---

# Socratic learning

A Socratic conversation in a browser tab, the canvas: Claude puts interactive boards there and talks with the
learner in a chat beside them (in the terminal when there is no chat), and the learner commits predictions with a
confidence, opens hints that unlock on a clock, and answers a transfer problem. Every learner action lands in a
file Claude reads, so the next question follows from the last answer. **Engagement, not learning ability, is the
bottleneck**: the learner is always doing something, and understanding counts only once applied.

Arguments: `$ARGUMENTS` (Claude Code fills these in from the slash command; if the placeholder is still literal,
the prompt that loaded this skill names the arguments).

## Where things are
- The plugin, `<root>`: the folder holding `canvas/` and `bin/`. In Claude Code it is `${CLAUDE_PLUGIN_ROOT}`;
  loaded from a checkout it is the folder two levels above this file (`<root>/skills/socratic/SKILL.md`).
  `canvas/` holds the server, `board.js`, `intro.html`, `end.html`. This skill's reference files are in
  `<root>/skills/socratic/reference/`. `<root>/examples/pca/` is the standard example: a whole session under
  today's rules, the model a new board copies its form from when the session has none of its kind yet.
- Sessions: `$SOCRATIC_HOME/<name>/`, by default `~/socratic-sessions/<name>/`, a plain local folder. Board
  tests run in `$SOCRATIC_HOME/qa`. In Bash: `${SOCRATIC_HOME:-$HOME/socratic-sessions}`.
- `socratic-canvas` (start, stop and check a canvas server), `socratic-selftest` (test a board headless, no
  server needed) and `socratic-review` (spaced review): on the Bash tool's PATH in Claude Code, else at
  `<root>/bin/…`. Only `socratic-canvas` runs outside the sandbox, and not even that when the learner starts
  the server themselves (self-serve, `reference/running.md`).
- Boards are built by the `board-builder` agent (`socratic:board-builder` in Claude Code), in the background,
  one question ahead. Its own definition carries the board brief; your prompt gives the question and the paths
  `<root>`, `<session>` and qa. If that agent type is unavailable, use a general-purpose agent and tell it to
  read `<root>/agents/board-builder.md` first, as its brief.
- The chat: on the boards, a thread under every step. In Claude Code the `socratic-chat` monitor starts when this
  skill runs; each message the learner types in a thread reaches you as one of its lines, naming its board and
  step, and the `reply` tool answers in that thread (`reference/session-flow.md`, "The chat").

## What to do
- **`<topic>`** (anything that is not a keyword below): a new session. Read `reference/session-flow.md` and
  `reference/design-rules.md`, then follow "The chair". The quiz itself is `reference/quiz-prompt.md`, the
  creator's prompt, with `[X]` as the topic. A length in the arguments (`--questions 6`, or in words, "in 6
  questions") sets how many questions, the warm-up included; the default is 8, so 10 boards with the start and
  the end (`reference/session-flow.md`, "Length").
- **`resume <name>`**: `reference/session-flow.md`, "resume". First make sure the next board is queued or
  building.
- **`review`** or **`review <name>`**: `reference/review.md`.
- **`end <name>`**: `reference/wrap-up.md`.
- **Nothing**: list the sessions in `$SOCRATIC_HOME` with their `status.txt`, run `socratic-review due`, and
  ask what to do.

Before writing or reviewing any board, read `reference/board-contract.md`; before starting or testing a server,
`reference/running.md`.

## The design rules, in one line each (the full text and reasons: `reference/design-rules.md`)
1. **Fail first**: every idea opens with a commitment and a confidence; never say which belief a question tests.
2. **Make failure productive**: work from the learner's own attempt; hints unlock at 90 and 180 s; a first miss
   earns a nudge, not the answer.
3. **Always doing something**: an action within ~30 s, at most three sentences of instruction a step, live
   controls rather than videos, short turns in the chat; nothing comes before the first board.
4. **Show me**: each board ends with a transfer problem set where the learner will use the topic; from Q4 its wrong
   options include what an earlier idea would predict. An idea counts as understood once also recalled later.
5. **Honest graphics**: a provenance label on every board; real numbers cited; no paper figure redrawn from
   memory.
6. **Whole first, then parts**: Q2, the first after the warm-up, is the whole system; the last question is the
   whole again.
7. **Ask the goal; don't infer it**: the warm-up asks what they want to be able to explain.
8. **A picture of the setup before the commitment**: the "?" holds the question, never the answer.
9. **Recall before reminding**: from Q3, each board opens with a recall of an earlier idea, from memory, two or
   more boards back, mixing the objectives; the check restates it, the board does not.

## Always
- **Read `<session>/events.jsonl` (and any new sketch PNG) at every message**: the predictions, hints and Show me
  attempts since the last one. Ask for a confidence on answers in words too.
- **Answer where the learner wrote**: a chat message with the `reply` tool, in its thread (the board and step its
  line names), never in the terminal (the learner reads the canvas); a message typed in the terminal, in the
  terminal. No chat (OpenCode, no monitor): the terminal,
  and the boards say so themselves.
- **Every question gets a board**; each step says where to act; the status line is progress only.
- Keep `terms.md` and `learner.md` current as you go: they are the session's memory across `/clear`.
- **The learner's records are private.** Never send them, the learner's email or any other identifier to an
  outside service, and never put them in a public repository.
- A message starting with **"dev:"** is someone testing or changing the plugin, not an answer to the quiz.
  System changes belong in the plugin's repository, not in a session.
