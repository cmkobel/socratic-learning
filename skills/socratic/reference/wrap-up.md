# Ending a session: `/socratic end <name>`

Run it after the last question's answer in words (or when the learner stops early). A session ends with a
visible end and a review date; before 2026-11-25 it just stopped, and the learner asked "What happens now?".

1. **Close the last question** where the learner answered, as usual: the answer, what it missed, one follow-up.
2. **Record the loose ends in `learner.md`**: every confident error and whether it was rebuilt, probes left
   unanswered, the misconceptions that recurred (a learner's recurring instinct, such as "one-to-one scaling",
   is worth naming in the record), and what they got right first time.
3. **Write `reviews.json`** (`review.md`): one item per learning objective in `plan.md` (`"kind": "objective"`)
   and one per loose end worth retrieving (`"kind": "error"`), each with a plain `idea`, a `why` for the builder,
   interval 1. Until 2026-12-13 only the loose ends were items, so what the learner got right was never retrieved
   again and faded, though a right answer during a session predicts what is kept poorly (Soderstrom & Bjork
   2015). Dates: at most three due tomorrow, the confident and recurring errors first; the rest on the days
   after, at most three a day.
4. **Publish the end board**: copy `<root>/canvas/end.html` to `<session>/boards/NNN-session-end.html` (the
   next number) and set `status.txt` to `Done`. It reads `events.jsonl` and `reviews.json` when it opens and
   holds no data: it opens with a bet on how often the learner's "Sure" was right, then shows the session by
   board and calibration by confidence, re-asks the warm-up and settles each statement, and shows the review
   dates. **A warm-up statement still wrong in the rematch** (the monitor's `warm-up again` line, or the
   `warmup-again` event) becomes an error item due tomorrow: the board tells the learner Claude adds it.
5. **Start review 1's builder at once** (`review.md`, the review brief), so it waits in `queued/` when the
   learner comes back tomorrow.
6. Tell the learner, briefly: the session is done, what stood out, when the first review is due and that
   Claude Code will say so when it opens (`/socratic review <name>`).
7. Fix anything the session found wrong with a board only now, once the learner is done with it (an edited
   live board reloads: its answers come back, but its sliders and drawings reset).
