# Spaced review

What one session teaches fades without retrieval spread over days (Dunlosky et al. 2013 rate only practice
testing and spaced practice as high-utility). Until 2026-11-25 a finished session simply stopped: the PCA
session's due dates sat in `learner.md`, read by nothing, and passed.

## The pieces
- `<session>/reviews.json`: the session's learning objectives and loose ends as items. Written at the session's
  end (`wrap-up.md`):
  ```json
  {"topic": "…", "items": [{"id": "suppression", "kind": "objective", "idea": "…", "why": "…", "interval": 1,
                            "due": "YYYY-MM-DD", "log": []}]}
  ```
  `idea` is the thing to recall, said plainly; `why` is what the learner did with it, for the builder only and
  never shown (rule 1). `kind` is `objective` or `error`.
- `socratic-review` (the plugin's `bin/`): `due` lists what is due in every session; `list <name>` shows every
  item and its date; `score <name> <board>` reads a review board's recalls, predicts and Show me's by `data-id`;
  `mark <name> <item> hit|miss --confidence sure|fair|guess` moves an item along the ladder (1 day, 1 week,
  1 month). A hit on a guess stays on its rung, since a lucky guess is not recall; a miss goes back to tomorrow.
  **The third hit in a row, each on its own day, retires the item** (a guess neither counts nor breaks the run):
  recall to a criterion, then relearning spread over sessions, keeps an idea for months (successive relearning,
  Rawson & Dunlosky 2011), and a list that never shrinks would bury what is new. Before 2026-12-13 the ladder ran
  to 6 months and nothing retired. `SOCRATIC_TODAY=YYYY-MM-DD` stands in for today, for testing.
- The plugin's SessionStart hook runs `socratic-review due --hook --daily` whenever Claude Code opens, so what is
  due shows to the learner and to Claude, but once a day only (the day is kept in `$SOCRATIC_HOME/.review-noticed`):
  a notice on every startup, resume and `/clear` became noise to skip. `/socratic review` always says what is due.

## `/socratic review` (no name)
`socratic-review due`, then `socratic-review list <name>` for each session it names. Say what is due in a line
or two and offer the rematch. Nothing due: say when the next item is.

## `/socratic review <name>`: the rematch
A 5-to-8-minute retrieval rematch on one board. The design rules and the board contract hold; so does "nothing
comes before the first board".
1. `socratic-canvas start <name>` (outside the sandbox; in self-serve mode the learner runs it, `running.md`).
2. **Publish the board built ahead.** If `<session>/queued/` holds a review board, move it into `boards/` and
   set `status.txt` to `Review <n>`. Say in two lines that a review is on screen. Never say which item it tests
   or what was missed before. If none is queued, start a builder at once (below) and, while it builds, ask one
   quick retrieval question in the chat (the end thread of the board on screen) on the earliest item due.
3. **Follow it**, as in a session: read the events as they come, work from the learner's own answers, ask
   more and explain less. After a miss, one follow-up from what their answer assumed, then the idea in a line.
4. **Score it.** `socratic-review score <name> <board>`; judge the answer in words yourself. Then mark each
   item. A hit is the core idea recalled without a hint or a nudge; a Show me hit after a nudge is a miss. A
   recall comes with the learner's own score, a tick per idea unit (`ideas 1,3 of 3`): read the written answer
   yourself, since a tick can be generous; an idea unit missed is a miss unless it is a detail.
5. **Record.** New loose ends found in the rematch become new items, due tomorrow with interval 1; a line in
   `learner.md`. Tell the learner, in one line, when each item comes back.
6. **Build the next one ahead**: a `board-builder` (`socratic:board-builder` in Claude Code) for the items
   due next, with the review brief below in its prompt. It builds and tests in qa; copy the tested board into
   `<session>/queued/`.

## The review brief (given to the builder after its own board brief)
Write the board to `$SOCRATIC_HOME/qa/boards/<NNN>-review-<n>.html`, titled `Review <n>: <topic>`. Build one
commitment per due item (at most three; the earliest due first). The learner spends 5 to 8 minutes on it.
- **Recall, not reading.** No new teaching. Fresh numbers and a fresh scenario for each item, never the
  session's own question again: a repeated question tests memory of the answer, not of the idea.
- **Never say what the learner got wrong before.** Never quote an item's `why`; it is for the builder only.
  The board says it is a review, nothing more.
- **Recall first.** Open each item with a `div.recall` that asks the idea from memory in a new form (its
  `.answer` an `ol.units`, as in a session), then a
  predict or Show me that applies it. Recall tests give a larger testing effect than picking from options
  (Rowland 2014), and before 2026-12-13 a review was mostly multiple choice.
- **Every recall, predict and Show me names its item**: `data-id` is the item's id, or the id plus a suffix
  (`flight-time`, `flight-time-2`). `socratic-review score` reads the results by that prefix.
- **One item may be free recall in the words step**, last, the strongest test: "From memory: …, and how
  sure you are." Hint 1 points at what to walk through; hint 2 names the parts, not the reasons.
- **The board contract still holds**: a figure with a "?" before each commitment, a live control in each
  observe step, a Show me set where the learner will use the topic, every term restated where it is used.
  Copy the skeleton and toy code from the session's own boards (copy them into qa if missing).
- Report as the board brief says, plus the `data-id` of every recall, predict and Show me.
