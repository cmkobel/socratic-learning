# Design rules

The rules every session and every board follow, with the reason each one exists. The longer history is in
the plugin repo's `docs/design-notes.md`.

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

## The rules (every session, every board)

1. **Fail first.** Each idea opens with a commitment (a prediction, a choice,
   a sketch) plus a confidence rating, before anything is revealed. Confident
   errors are the most valuable moments; follow them up in the chat.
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
   transitions. Keep that going!" (2026-10-28). Turns in the chat stay short: ask more, explain less.
   **Nothing comes before the first board**: system work happens while the
   learner is busy on it. In round 2 the warm-up waited 12 minutes behind the
   component library (12:49 to 13:01), and the learner asked why the first
   board took so long (2026-10-01).
4. **Show me.** Each board ends with a transfer problem, with immediate
   feedback, set where the learner will use the topic: their goal names it.
   Their home field is only a fallback: boards that drew on the learner's
   home field, for a topic they meant to use elsewhere, had them ask for
   examples from where they would use it (2026-11-11).
   From Q4 on, the Show me's wrong options include what an earlier board's
   idea would predict, where one fits, so the learner must choose which idea
   applies, not just apply the one in front of them (interleaving).
   A correct transfer straight after the board is a start, not proof: an idea
   counts as understood once it is also recalled later, in a new form (a
   recall opener or a review). Performance during learning predicts retention
   poorly (Soderstrom & Bjork 2015).
5. **Honest graphics.** Every board carries a provenance label. Real numbers
   inside a toy or schematic board get an inline citation. Never redraw a paper's
   figure from memory and present it as the paper's.
6. **Whole first, then parts.** The first question after the warm-up (Q2)
   is the whole system as a commitment ("put these stages in order", "what
   comes out at the end?"), with a live end-to-end toy, before any part is
   zoomed into. The plan's arc runs whole, then parts, then the whole again
   at the last question. One session opened on a single mechanism, and the
   creator asked why there was no overview of the whole first (2026-10-28). The cause: a single mechanism is easiest to simulate,
   and that first question had been chosen at setup to recall what an
   earlier session taught.
7. **Ask the goal; don't infer it.** The warm-up's last step, in words, asks "what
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
9. **Recall before reminding.** From Q3 on, each board opens with a recall
   (`div.recall`): an idea from an earlier board, written from memory with a
   confidence, then checked against the answer, in under a minute. Reach two
   or more boards back when there are that many, and rotate across the
   objectives, so the recall is spaced and mixed. A board that would restate
   an earlier idea ("From Q2 you know…") asks it instead and lets the check
   restate it: the restatement handed over what the learner could have
   recalled, and retrieval is what makes an idea stick (the testing effect).
   Before this rule only the step back retrieved anything inside a session
   (2026-12-13).

Evidence behind the rules (from memory, not re-checked; verify before citing):
productive failure (Kapur); hypercorrection of high-confidence errors
(Butterfield & Metcalfe 2001); the pretesting effect (Richland, Kornell & Kao
2009); the illusion of explanatory depth (Rozenblit & Keil 2002). Dunlosky
et al. (2013) rate only practice testing and spaced practice as high-utility
techniques, which is why boards open with a recall (rule 9) and every session
ends with spaced reviews (`review.md`). Recall tests give a larger testing
effect than recognition (Rowland 2014); mixing problem types trains telling
them apart (Rohrer & Taylor 2007; Brunmair & Richter 2019). Checked:
Soderstrom & Bjork 2015, doi:10.1177/1745691615569000; Rawson & Dunlosky 2011,
doi:10.1037/a0023956; Butler, Fazio & Marsh 2011, doi:10.3758/s13423-011-0173-y.
