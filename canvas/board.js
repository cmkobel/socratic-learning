// board.js: injected by the canvas server into every board, ahead of the board's own scripts.
//
//   board.send(type, data)    log a learner action to events.jsonl, which Claude reads
//   board.tally(type, data)   count a repeatable action; logged once, as a count, at the next step
//   board.next()              reveal the next <section class="step">; the newest step shown is marked .current
//                             and tinted, so the learner sees which part of the board is active
//   <button data-next>        the same, as a button (disabled once used)
//   The end of a board        board.js adds it after the last step, shown once that step is: a Next button that the
//                             viewer turns on when a later board exists. The learner moves on when they choose; a
//                             board never writes its own ending.
//   <details class="hint" data-unlock="90">
//                             a hint that stays locked until 90 s after its step
//                             appears; opening it is logged with the elapsed time
//   The chat              a thread under every step, and one at the board's end: the learner writes under the step a
//                             message is about, and Claude's reply comes in under it (the creator, 2026-12-18: the side
//                             chat "lives its own life"). The current step's thread is open; an earlier step's opens
//                             with "Ask about this step"; a thread with messages always shows. The viewer hands the
//                             board its own lines of chat.jsonl; the board posts the learner's to /chat with its step.
//                             Only inside the viewer, and only while Claude reads the chat or a thread holds messages.
//                             Under its step; on a wide screen (1320 px and up), beside it, about 60 characters wide,
//                             as long as the board's steps sit in <main> (not in a column beside a figure).
//   Where words go        the chat when Claude reads it (the viewer's `state` message carries `chat: true`), else the
//                             terminal. Every place board.js names it, and every <span data-place>the terminal</span>
//                             a board writes, says "the chat below" then ("to the right" when the threads stand
//                             beside their steps; or the span's data-chat text); text only
//                             inside the span. Opened outside the viewer (the selftest), "the terminal". "the
//                             terminal" written outside a span is a lint error: it would stay "the terminal" in a chat
//                             session. The step answered in words is answered in its own thread.
//   Copy JSON             at the board's end while there is no chat: the board's events, for pasting into a harness
//                             that cannot read events.jsonl.
//   <div class="sketchpad" data-height="360">
//                             a pad to draw on (a click makes a dot), with colours, Undo (⌘Z), Clear and Send to Claude;
//                             a sent sketch is saved as a PNG in the session's sketches/
//   A board loaded again      (a reload, an edited board, a resumed session) shows what the learner did on it: the
//                             server puts the board's own events from events.jsonl in the page, and board.js replays
//                             them once every DOMContentLoaded handler has run: the steps revealed, each commitment
//                             (its pick, confidence and verdict, a Show me's tries, the warm-up's answers) and the
//                             comment. Nothing replayed is logged again. A board keeps its own state the same way:
//                             board.past is its events from before this page load ({t, type, data}, oldest first),
//                             and board.restoring is true while board.js replays them (a `commit` or `reveal` then
//                             is a replay, not the learner).
//
// Components: a board writes what it asks, and board.js builds the controls around it.
//   Every commitment below carries a line inviting questions (in the chat or the terminal) before the learner answers.
//   Buttons: black can still be pressed; grey cannot. A locked pick is filled grey, a missed answer marked ✗.
//   <div class="predict" data-id="q4"> option <button>s </div>
//                             adds "How sure are you?" (Guessing, Fairly sure, Sure) and a Lock-in button. Locking
//                             logs a `predict` event, fires `commit` on the div, and reveals the next step
//                             (unless the div has data-stay). Mark the right option data-correct: the verdict
//                             ("Right." / "Not this one: the answer is …") then opens the step it reveals, with
//                             the learner's pick and confidence, so a board never echoes the prediction itself.
//                             A predict with no single right answer says so with data-open; else lint logs an error.
//   <div class="showme" data-id="q4"> option <button>s, exactly one with data-correct;
//                             <p class="nudge">…</p> <div class="answer">…</div> </div>
//                             a first miss shows the nudge (or the missed button's data-nudge), never the answer;
//                             a hit or a second miss opens the answer. Logs `showme` per attempt, fires `resolved`.
//   <ol class="beliefs" data-id="warmup"> <li data-truth="true|false"> statements </ol>
//                             True or False and a confidence for each, and one Done button. Logs `beliefs` (each
//                             statement's pick and confidence, and from data-truth its truth and whether the pick was
//                             right), fires `commit`, and reveals the next step (unless the list has data-stay). No
//                             verdict shows: the questions and the end board settle the warm-up. Every statement
//                             carries data-truth, or the list is marked data-open; else lint logs an error.
//   <div class="recall" data-id="r4"> the question <div class="answer">…</div> </div>
//                             from memory, before any reminder (design rule 9): the answer written in the step's
//                             thread under "Answer in the chat …" (with no chat, in a box of its own), saying how
//                             sure in its own words (guessing, fairly sure, sure; Danish too). Sending it checks it:
//                             the .answer shows and the learner says how theirs compared: with an <ol class="units">
//                             in the .answer (its idea units, one <li> each), by ticking each idea theirs had, then
//                             Done (all ticked is Got it, none Missed it, else Partly); without one, Got it, Partly
//                             or Missed it. An answer with no confidence is asked for one first; "can't recall" in a few
//                             words, or the "I can't recall it" button, shows the answer as a miss. A message ending
//                             in "?" with no confidence is a question for Claude. The answer sent in the thread does
//                             not wake Claude. Logs `recall` {id, answer, confidence, self, units?: the 1-based
//                             ideas ticked, of?: how many there are, via: 'chat'?}, fires
//                             `commit`, and reveals the next step (unless data-stay). Lint logs an error when it has
//                             no .answer.
//   [data-next] beside a commitment (a predict, Show me, warm-up or recall in its step) stays hidden until it is made,
//                             and for good when it reveals the next step itself: pressed then, it would skip one.
//   board.mount(root)          gives the components inside root their controls when a board builds them after loading
//                             (the end board builds the warm-up's rematch from the record), and replays their past.
//   <section class="step" data-where="terminal">
//                             answered in words: labelled "Answer in the chat" or "… in the terminal" (above), with
//                             the ask for a confidence (left out with
//                             data-no-confidence). It must be the board's last step; a board that breaks that logs an error,
//                             as does one whose steps are not siblings (later steps are hidden by a sibling selector).
//
// Charts: what every chart repeated, so a board writes only what its chart shows.
//   const p = board.plot(canvas, {width: 432, height: 300, margin: {l, r, t, b}, x: [lo, hi], y: [lo, hi],
//                                 xlog, ylog, draw(c, p) {…}, points: () => [{x, y}, …], tip: (q, i) => lines,
//                                 snap: 'x', radius: 12, onHover: i => {…}})
//                             a canvas chart. It fills its parent (a <figure>) up to `width`; `height` is px or a
//                             function of the width. It redraws on a resize, on a dark-mode switch and when its step
//                             appears, so a board never writes layout(). `draw` paints after a clear, in a saved
//                             context. `x`/`y` are domains (assign p.x / p.y to change them, then p.render()).
//                             With `points`, the nearest point within `radius` px becomes p.hover, the chart redraws
//                             (`draw` lifts p.hover's mark), and `tip` fills a tooltip beside it. With snap: 'x' the
//                             nearest in x alone wins, a crosshair, and the tooltip keeps to the half of the plot away
//                             from the point. A point may give px/py instead of x/y.
//   p.X(v), p.Y(v), p.invX(px), p.invY(py), p.at(e) → {x, y, px, py}; p.W, p.H, p.ctx; p.render()
//   p.axes({x: {ticks, label, fmt, grid}, y: {…}})   hairline gridlines, tick labels and axis names
//                             ('step →', '↑ loss'); grid: false keeps the labels and drops the lines
//   p.line([[x, y], …], {token, width, dash})        a series, clipped to the plot area; non-finite points break it
//   p.mark(x, y, opts), board.mark(ctx, px, py, {token, shape: 'square', r, hollow, lift})
//                             a marker with a surface ring; `lift` is the hovered mark, larger and outlined in ink
//   Tooltip lines: 'gene A **0.32** · gene B **0.71**' (** marks the values, which go bold), or
//                  {text, sub: true} for a secondary line, {text, key: '--s1'} for a series key.
//   <div class="legend"><span data-key="--s1">test error</span> <span data-key="--muted dash">…</span></div>
//                             each key is drawn from data-key: a colour token, then line (default), dash, dot or square
//   board.table(tableEl, header, rows) fills a table view; board.text(el, 'r = **0.91**') sets a readout's text;
//   board.num(v, digits) formats a number with a true minus sign.
//   <label>voltage <b id="vU">20.0</b> kV <input type="range"></label>
//                             a slider's readout (a <b> or <output> in its label, around the slider or a <label for>
//                             beside it) has tabular digits and never shrinks,
//                             so the slider does not jump as the value's text changes width. Give it
//                             style="min-width: …" for its widest value and the slider never moves.
//   <p class="readout">        a text the board rewrites (also .legend, a figcaption, or [data-steady]) never shrinks in
//                             height, so the figures below it move at most once, never up and down. Reserve the
//                             longest text's height (style="min-height: 3lh") or put it below the figures, and
//                             nothing moves. A control that moves a figure logs a `layout` error.
//   board.selftest()           for a headless test: reveals every step, works every control and sweeps every
//                             slider end to end; resolves with the layout errors found (an empty list passes).
//
// Helpers: board.rng(seed) gives {uniform, gauss} (mulberry32: the same numbers in node, so a simulation can be
// measured there first); board.css('--s1') reads a colour token; board.fit(canvas, w, h) sizes a canvas for the
// screen's pixel density and returns its 2-D context.
//
// Shared look: the colour tokens (--surface, --ink, --ink-2, --muted, --grid, --axis, --border, --s1 … --s8,
// --seq-lo, --seq-hi) are the dataviz skill's validated palette, stepped for light and dark. Base styles carry no
// specificity, so any rule in a board's own <style> wins over them. They include figure, figcaption, canvas.plot,
// .legend, .tooltip and details.twin (the table view), so a board's <style> holds only what is its own.
//
// JavaScript errors and failed loads (a missing figure, an unreachable CDN) are
// logged as well, so a broken board never fails silently.
(() => {
  const name = decodeURIComponent(location.pathname.split('/').pop());
  const sent = [];  // what this page load logged, for the Copy JSON button at the board's end
  // What the learner did on this board before this page load, which the server puts in ahead of this script (issue
  // #4: a board answered minutes before came back with its buttons unmarked). Replayed once the page has loaded.
  const past = (() => {
    try { const p = JSON.parse(document.getElementById('board-past')?.textContent || '[]'); return Array.isArray(p) ? p : []; }
    catch { return []; }
  })();
  let replaying = false;  // while board.js replays the past, nothing is logged: it is in events.jsonl already

  function send(type, data) {
    if (replaying && type !== 'error') return Promise.resolve();
    const event = data === undefined ? {board: name, type} : {board: name, type, data};
    if (type !== 'error') sent.push({t: new Date().toISOString(), type, ...(data === undefined ? {} : {data})});
    return fetch('/event', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(event),
    }).catch(() => {});
  }

  // board.tally(type, data): for actions a learner may repeat a hundred times (a learner pressed
  // "New random genes" 148 times). Counts quietly, and logs one event with the count at the
  // next step, or when the board is hidden or closed.
  const tallies = new Map();
  function tally(type, data) {
    const t = tallies.get(type) || {count: 0};
    tallies.set(type, {count: t.count + 1, last: data});
  }
  function flushTallies() {
    for (const [type, t] of tallies) {
      const event = JSON.stringify({board: name, type, data: {count: t.count, last: t.last}});
      navigator.sendBeacon?.('/event', new Blob([event], {type: 'text/plain'})) || send(type, {count: t.count, last: t.last});
    }
    tallies.clear();
  }
  addEventListener('pagehide', flushTallies);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushTallies(); });

  addEventListener('error', e => {
    if (e instanceof ErrorEvent) send('error', {message: e.message, line: e.lineno, col: e.colno});
    else if (e.target?.src || e.target?.href) send('error', {message: `failed to load ${e.target.src || e.target.href}`});
  }, true);
  addEventListener('unhandledrejection', e => send('error', {message: String(e.reason)}));

  // Later steps are hidden from the first paint, so they can never spoil a prediction.
  // The first step is never hidden, so a board can measure its layout while loading.
  // Beside its step, a thread ends this far above the step's end, so one step's talk and the next's read apart (the
  // creator, 2026-12-18: 'some spacing/padding between the chat of the two sections ... Just enough to separate
  // visually').
  const THREAD_SEP = 32;
  const style = document.createElement('style');
  style.textContent = `
    :root {
      color-scheme: light;
      --surface: #fcfcfb; --ink: #0b0b0b; --ink-2: #52514e; --muted: #898781;
      --grid: #e1e0d9; --axis: #c3c2b7; --border: rgba(11, 11, 11, .10);
      --s1: #2a78d6; --s2: #eb6834; --s3: #1baf7a; --s4: #eda100;
      --s5: #e87ba4; --s6: #008300; --s7: #4a3aa7; --s8: #e34948;
      --seq-lo: #cde2fb; --seq-hi: #0d366b;
    }
    @media (prefers-color-scheme: dark) {
      :root:where(:not([data-theme="light"])) {
        color-scheme: dark;
        --surface: #1a1a19; --ink: #ffffff; --ink-2: #c3c2b7;
        --grid: #2c2c2a; --axis: #383835; --border: rgba(255, 255, 255, .10);
        --s1: #3987e5; --s2: #d95926; --s3: #199e70; --s4: #c98500;
        --s5: #d55181; --s6: #008300; --s7: #9085e9; --s8: #e66767;
        --seq-lo: #184f95; --seq-hi: #cde2fb;
      }
    }
    :where(body) { margin: 0; background: var(--surface); color: var(--ink);
                   font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
    :where(main) { max-width: 920px; margin: 0 auto; padding: 20px 28px 64px; }
    :where(h1) { font-size: 21px; margin: 0 0 12px; }
    :where(h2) { font-size: 16px; margin: 18px 0 8px; }
    :where(p) { margin: 0 0 10px; max-width: 44em; }
    :where(.muted) { color: var(--ink-2); }
    :where(button) { font: inherit; font-size: 14px; padding: 6px 14px; border-radius: 6px; cursor: pointer;
                     border: 1px solid var(--axis); background: transparent; color: var(--ink); text-align: left; }
    :where(button[aria-pressed="true"], button.primary) { background: var(--ink); color: var(--surface); border-color: var(--ink); }
    /* Black can still be pressed; grey cannot. A locked pick stays readable, filled grey instead of black. */
    :where(button:disabled) { cursor: default; opacity: .45; }
    :where(button[aria-pressed="true"]:disabled) { opacity: 1; background: var(--grid); color: var(--ink); border-color: var(--axis); }
    :where(p.ask) { font-size: 13px; color: var(--ink-2); margin: -4px 0 10px; }
    /* The active step: a 3 px bar in the left margin, and earlier steps faded until hovered, so focus comes from
       contrast rather than a box. The bar sits outside the step's box, so nothing on the board moves when it
       shifts. The creator found the earlier full-width tint and ring inelegant (2026-10-28). */
    :where(section.step) { position: relative; scroll-margin: 20px; transition: opacity .4s ease; }
    :where(section.step)::before { content: ""; position: absolute; left: -16px; top: 2px; bottom: 2px; width: 3px;
                                   border-radius: 2px; background: var(--s1); opacity: 0; transition: opacity .4s ease; }
    :where(section.step.current)::before { opacity: 1; }
    :where(section.step.shown:not(.current)) { opacity: .6; }
    :where(section.step.shown:not(.current):hover, section.step.shown:not(.current):focus-within) { opacity: 1; }
    /* A board the learner has finished and come back to: no step is the current one, so none is marked or faded. */
    :where(html.board-done section.step.shown) { opacity: 1; }
    :where(.board-end) { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: 40px 0 0;
                         padding-top: 14px; border-top: 1px solid var(--grid); }
    :where(.board-end p) { margin: 0; flex: 1 1 22em; color: var(--ink-2); }
    :where(.board-end output) { font-size: 13px; color: var(--ink-2); }
    :where(.choices) { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 12px; }
    :where(.feedback) { border-left: 2px solid var(--axis); padding: 4px 0 4px 12px; }
    :where(.source) { font-size: 12.5px; color: var(--ink-2); margin-top: 14px; }
    :where(details.hint) { margin: 10px 0; border: 1px solid var(--border); border-radius: 6px; padding: 8px 12px; }
    :where(details.hint summary) { font-weight: 600; cursor: pointer; }
    :where(details.hint p) { margin: 8px 0 2px; }
    :where(.where) { color: var(--ink-2); }
    :where(.where b) { display: inline-block; background: var(--ink); color: var(--surface); border-radius: 4px;
                       padding: 0 8px; margin-right: 4px; font-weight: 600; }
    :where(ol.beliefs) { list-style: none; padding: 0; margin: 8px 0 14px; counter-reset: belief; max-width: 880px; }
    :where(ol.beliefs > li) { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 9px 0;
                              border-bottom: 1px solid var(--grid); counter-increment: belief; }
    :where(ol.beliefs .statement) { flex: 1 1 300px; }
    :where(ol.beliefs .statement)::before { content: counter(belief) ". "; }
    :where(ol.beliefs .controls) { display: flex; flex-wrap: wrap; gap: 6px 14px; }
    :where(ol.beliefs .choices) { margin: 0; gap: 6px; }
    :where(ol.beliefs button) { padding: 4px 11px; font-size: 13px; }
    :where(div.recall textarea) { display: block; box-sizing: border-box; width: 100%; max-width: 44em; min-height: 3.4em;
                                  margin: 6px 0 8px; font: inherit; padding: 6px 10px; border: 1px solid var(--axis);
                                  border-radius: 6px; background: transparent; color: var(--ink); resize: vertical; }
    :where(div.recall textarea:read-only) { color: var(--ink-2); }
    :where(div.recall > .answer) { margin: 4px 0 10px; }
    :where(div.recall > .need) { font-weight: 600; }
    :where(div.recall .units > li) { margin: 4px 0; }
    :where(div.recall .units button.unit) { margin-left: 8px; padding: 1px 9px; font-size: 13px; vertical-align: 1px; }
    :where(figure) { margin: 4px 0 0; min-width: 0; position: relative; }
    :where(figcaption) { font-size: 12.5px; line-height: 1.45; color: var(--ink-2); margin-top: 6px; }
    :where(canvas.plot) { display: block; outline: 1px solid var(--grid); outline-offset: -1px; border-radius: 6px;
                          touch-action: none; }
    :where(.legend) { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0 0 6px; color: var(--ink-2);
                      font-size: 13px; }
    :where(.legend svg, .tooltip svg) { vertical-align: middle; margin-right: 6px; }
    :where(.tooltip) { position: absolute; pointer-events: none; background: var(--surface); color: var(--ink);
                       border: 1px solid var(--border); border-radius: 6px; padding: 6px 9px; font-size: 12px;
                       line-height: 1.5; box-shadow: 0 2px 8px rgba(0, 0, 0, .08); white-space: nowrap; z-index: 2; }
    :where(.tooltip b, .readout b) { font-variant-numeric: tabular-nums; font-weight: 600; }
    :where(.tooltip .sub) { color: var(--ink-2); }
    :where(details.twin) { margin: 10px 0 0; font-size: 13px; color: var(--ink-2); }
    :where(details.twin summary) { cursor: pointer; }
    :where(details.twin h3) { font-size: 13px; margin: 10px 0 0; color: var(--ink-2); }
    :where(details.twin table) { border-collapse: collapse; margin-top: 6px; font-variant-numeric: tabular-nums;
                                 color: var(--ink); }
    :where(details.twin th, details.twin td) { padding: 3px 12px 3px 0; text-align: right;
                                               border-bottom: 1px solid var(--grid); }
    :where(details.twin th:first-child, details.twin td:first-child) { text-align: left; }
    :where(details.twin th) { font-weight: 600; color: var(--ink-2); }

    /* A slider's readout sits before it in its <label>; as its text changed width, the slider jumped sideways under
       the learner's pointer (2026-11-10). Digits keep one width, and the readout keeps
       the widest width it has shown (steadyReadouts below), so the slider moves at most once, never back and forth.
       This rule covers a slider inside its label; steadyReadouts gives a <label for=…> beside one the same styles. */
    :where(label:has(input[type=range]) > :is(b, output)) { display: inline-block; font-variant-numeric: tabular-nums;
                                                            text-align: right; }
    [hidden] { display: none !important; }  /* a board's own display: flex must not unhide an element */
    section.step ~ section.step:not(.shown) { display: none !important; }
    details.hint.locked > summary { cursor: not-allowed; opacity: .55; }
    div.sketchpad canvas { display: block; width: 100%; touch-action: none; cursor: crosshair;
                           border: 1px solid rgba(127, 127, 127, .35); border-radius: 6px; }
    div.sketchpad .sketchbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    div.sketchpad .swatch { width: 24px; height: 24px; min-width: 0; padding: 0; border-radius: 50%;
                            border: 2px solid transparent; outline: 1px solid rgba(127, 127, 127, .4); }
    div.sketchpad .swatch[aria-pressed="true"] { border-color: currentColor; outline-offset: 2px; }
    div.sketchpad .sketchnote { font-size: 13px; opacity: .8; }

    /* The chat, a thread under each step: monospace like a terminal, so Claude's ASCII diagrams line up (each message
       carries the thread's width in characters). Class selectors, not :where(): a board's own button or p rule must
       not restyle it. */
    .thread { --mono: ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace;
              margin: 16px 0 4px; font: 13px/1.45 var(--mono); color: var(--ink); max-width: none; }
    .thread .thread-msgs:not(:empty) { border-left: 2px solid var(--grid); padding: 2px 0 2px 12px; margin: 0 0 8px; }
    .thread .msg { margin: 0 0 10px; }
    .thread .msg:last-child { margin-bottom: 2px; }
    .thread .msg .body { white-space: pre-wrap; overflow-wrap: anywhere; }
    .thread .msg pre { margin: 6px 0; padding: 0; font: inherit; line-height: 1.2; white-space: pre; overflow-x: auto;
                       color: var(--ink); background: none; }
    .thread .msg.learner { color: var(--ink-2); }
    .thread .msg.learner .body::before { content: "> "; color: var(--muted); }
    .thread .msg .meta { color: var(--muted); font-size: 11px; margin-top: 1px; }
    .thread .msg .meta:empty, .thread .msg.quiet:not(.failed) .meta { display: none; }
    .thread .msg.failed .meta { color: var(--s8); cursor: pointer; }
    .thread .msg.new { animation: thread-rise .22s ease-out; }
    @keyframes thread-rise { from { opacity: 0; transform: translateY(4px); } }
    /* Where the reply will appear, so it grows out of this line (the creator, 2026-12-11: 'the message just appeared
       out of nowhere'). Always three characters: the missing dots are no-break spaces, so the line never rewraps. */
    .thread .thread-working { color: var(--muted); font-style: italic; margin: -2px 0 8px 14px; }
    .thread .thread-working::after { content: "\\a0\\a0\\a0"; animation: thread-dots 1.2s steps(4, end) infinite; }
    @keyframes thread-dots { 0% { content: "\\a0\\a0\\a0"; } 25% { content: ".\\a0\\a0"; } 50% { content: "..\\a0"; }
                             75% { content: "..."; } }
    .thread textarea { display: block; box-sizing: border-box; width: 100%; margin: 0; resize: none; font: inherit;
                       color: var(--ink); background: transparent; border: 1px solid var(--axis); border-radius: 6px;
                       padding: 6px 9px; max-height: calc(8 * 1.45em + 14px); outline: none; }
    .thread textarea:focus { border-color: var(--s1); }
    .thread textarea::placeholder { color: var(--muted); }
    /* The board waits for the learner's answer in this thread (a recall not yet checked, the words step not yet
       answered): marked, so it reads apart from the "Ask about this step" boxes around it, which look the same and
       stood a screen's width from the black "Answer in the chat" label (the creator, 2026-12-18: "highlight the chat
       box when the board is expecting the user to write into it next … off after the user has written there"). One
       pulse as it turns on, no more: the hint clocks and Claude's dots already move. A ring and a tint, so it still
       shows while the box has focus, whose border is the same blue. */
    .thread.due textarea { border-color: var(--s1); background: color-mix(in srgb, var(--s1) 5%, transparent);
                           box-shadow: 0 0 0 3px color-mix(in srgb, var(--s1) 22%, transparent);
                           animation: thread-due 1.4s ease-out; }
    @keyframes thread-due { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--s1) 50%, transparent); }
                            35% { box-shadow: 0 0 0 7px color-mix(in srgb, var(--s1) 30%, transparent); } }
    @media (prefers-reduced-motion: reduce) { .thread.due textarea { animation: none; } }
    .thread .thread-ask { font: 12.5px system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink-2);
                          background: none; border: 0; border-radius: 0; padding: 2px 0; cursor: pointer;
                          text-decoration: underline dotted; text-underline-offset: 3px; }
    .thread .thread-ask:hover { color: var(--ink); }
    .thread .thread-hint { color: var(--s8); font-size: 11.5px; margin-top: 4px; }
    .thread .thread-measure { position: absolute; visibility: hidden; white-space: pre; }
    .thread.flash .thread-msgs { animation: thread-flash 1.4s ease-out; }
    @keyframes thread-flash { from { border-left-color: var(--s1); } }
    /* A wide screen: each thread beside its step instead of under it, so the figure and the talk about it are in view
       together (the creator, 2026-12-18: beside each section, when the screen is wide enough for a ~60-character
       chat). The column is ~60 characters of
       the thread's monospace; main widens by it, so a step keeps its width down to the 744 px every board is tested
       at, which a 1320 px window leaves it. The thread stays in view while a tall step scrolls past (sticky), and one
       taller than its step pushes the next step down (layoutThreads sets the step's min-height). */
    html.threads-side { --thread-w: 490px; --thread-gap: 28px; }
    html.threads-side main { max-width: calc(920px + var(--thread-w) + var(--thread-gap)); }
    html.threads-side .thread-host { position: relative; padding-right: calc(var(--thread-w) + var(--thread-gap)); }
    html.threads-side .thread-host > .thread-col { position: absolute; top: 0; bottom: ${THREAD_SEP}px; right: 0;
                                                width: var(--thread-w); }
    html.threads-side .thread-col > .thread { position: sticky; top: 14px; margin: 0; }
    .thread-new { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 9;
                  font: 12.5px system-ui, -apple-system, sans-serif; color: var(--ink); background: var(--surface);
                  border: 1px solid var(--axis); border-radius: 14px; padding: 4px 14px; cursor: pointer;
                  box-shadow: 0 2px 8px rgba(0, 0, 0, .14); }`;
  (document.head || document.documentElement).append(style);

  const steps = () => [...document.querySelectorAll('section.step')];

  let holding = false;  // while board.mount replays a late component's past: its steps were revealed by the replay already
  function next() {
    if (holding) return;
    const all = steps(), s = all.find(s => !s.classList.contains('shown'));
    if (!s) return;
    const n = all.indexOf(s) + 1;
    s.classList.add('shown');
    focus();
    s.dispatchEvent(new Event('reveal'));
    startHints(s, replaying ? revealedAt(n) : Date.now());
    flushTallies();
    send('step', {step: n});
    if (!replaying) requestAnimationFrame(() => s.scrollIntoView({behavior: 'smooth', block: 'nearest'}));
  }
  // When step n first appeared, by the past: a hint's clock runs from then, not from a reload. Step 1 appeared with
  // the board, at its first event (the viewer's `view`).
  const revealedAt = n => Date.parse((n === 1 ? past[0] : past.find(e => e.type === 'step' && e.data?.step === n))?.t) || Date.now();

  // The newest step shown is the active one; once the last step shows, so does the board's ending. A board the
  // learner has left for a later one, every step shown, has none: its last step kept the blue bar, the others faded,
  // as if the learner were still there (the creator, 2026-12-18: "I just went back a board and now the last section
  // on that board is highlighted with the lateral blue line. Should that really be?").
  let left = false;  // the viewer says the learner has had a later board on screen
  function focus() {
    const shown = steps().filter(s => s.classList.contains('shown'));
    const done = left && shown.length === steps().length;
    document.documentElement.classList.toggle('board-done', done);
    for (const s of shown) s.classList.toggle('current', !done && s === shown.at(-1));
    ending.hidden = shown.length < steps().length;
    layoutThreads();
  }

  // The end of the board. The learner decides when to move on: the viewer turns Next on once a later board exists,
  // and pressing it asks the viewer to show that board. Opened outside the viewer, Next stays off.
  const onward = el('button', {className: 'primary', disabled: true});
  const copier = initCopy();
  const ending = el('div', {className: 'board-end', hidden: true},
                    el('p', {textContent: 'End of this board. Take as long as you like: you decide when to move on.'}),
                    ...copier, onward);
  // The session's last board (<meta name="progress" content="End">) has nothing being prepared after it. Read when the
  // label is set, not here: board.js runs first thing in <head>, before the meta is parsed (the end board said "being
  // prepared…" in every session until 2026-12-19).
  const ready = on => {
    const last = document.querySelector('meta[name="progress"]')?.content === 'End';
    onward.disabled = !on;
    onward.textContent = on ? 'Next board →' : last ? 'The session is complete'
      : window.socraticDemo?.last ? 'The end of the demo' : 'Next board: being prepared…';  // canvas/demo.py
  };
  ready(false);
  document.addEventListener('DOMContentLoaded', () => ready(!onward.disabled));  // the meta is parsed now
  onward.addEventListener('click', () => parent.postMessage({canvas: 'next'}, location.origin));
  // Where the learner's words go: the chat while Claude reads it, else the terminal (the creator, 2026-12-11). A
  // [data-place] holds text only; its words as written are the terminal's, kept to swap back.
  let wordsIn = 'terminal';
  const placeSpan = text => { const e = el('span', {textContent: text}); e.dataset.place = ''; return e; };
  function setPlace(p) {
    wordsIn = p;
    copier[0].hidden = p === 'chat';
    chatOn = p === 'chat';
    document.querySelectorAll('div.recall').forEach(b => recalls.get(b)?.place());
    layoutThreads();
    placeWords();
  }
  // The chat is the thread of the step: "the chat below", or "the chat to the right" when threads stand beside their
  // steps. A span that needs other words gives them in data-chat (the intro: "The chat by each step").
  function placeWords() {
    for (const e of document.querySelectorAll('[data-place]')) {
      e.dataset.terminal ??= e.textContent;
      e.textContent = wordsIn === 'chat'
        ? e.dataset.chat ?? e.dataset.terminal.replace(/\b([Tt])he\s+terminal\b/g, `$1he chat ${beside ? 'to the right' : 'below'}`)
        : e.dataset.terminal;
    }
  }
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== location.origin) return;
    if (e.data?.canvas === 'chat') return chatLines(e.data);
    if (e.data?.canvas === 'goto') return gotoThread(e.data.step);
    if (e.data?.canvas !== 'state') return;
    ready(e.data.next);
    if (typeof e.data.left === 'boolean' && e.data.left !== left) { left = e.data.left; focus(); }
    if (typeof e.data.chat === 'boolean' && (e.data.chat ? 'chat' : 'terminal') !== wordsIn) setPlace(e.data.chat ? 'chat' : 'terminal');
  });

  function startHints(scope, started = Date.now()) {
    scope.querySelectorAll('details.hint:not([data-started])').forEach(d => {
      const step = d.closest('section.step');
      if (step && !step.classList.contains('shown')) return;  // its clock starts when the step appears
      d.dataset.started = '';
      const summary = d.querySelector('summary');
      const label = summary.textContent;
      const unlockAt = started + 1000 * (Number(d.dataset.unlock) || 0);
      summary.addEventListener('click', e => { if (Date.now() < unlockAt) e.preventDefault(); });
      d.addEventListener('toggle', () => {
        // Find-in-page opens a closed <details> that holds a match, with no click to stop: Lassen Q2's hint 2 opened
        // 24 s into its 180 s lock (2026-12-13). A locked hint closes again, unlogged.
        if (d.open && Date.now() < unlockAt) { d.open = false; return; }
        if (d.open) send('hint', {hint: label, after_s: Math.round((Date.now() - started) / 1000)});
      });
      (function tick() {
        const left = Math.ceil((unlockAt - Date.now()) / 1000);
        d.classList.toggle('locked', left > 0);
        summary.textContent = left > 0
          ? `${label} · unlocks in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
          : label;
        if (left > 0) setTimeout(tick, 1000);
      })();
    });
  }

  /* ---- Components ---- */

  function el(tag, props = {}, ...children) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  }
  // A row of buttons of which one is chosen at a time; onPick gets the chosen button.
  function pickOne(buttons, label, onPick) {
    const group = el('div', {className: 'choices'});
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    group.append(...buttons);
    for (const b of buttons) b.setAttribute('aria-pressed', 'false');
    group.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      for (const o of group.querySelectorAll('button')) o.setAttribute('aria-pressed', o === b);
      onPick(b);
    });
    return group;
  }
  const CONFIDENCE = [['guess', 'Guessing'], ['fair', 'Fairly sure'], ['sure', 'Sure']];
  const confidence = onPick => pickOne(CONFIDENCE.map(([c, text]) => {
    const b = el('button', {textContent: text});
    b.dataset.c = c;
    return b;
  }), 'How sure you are', b => onPick(b.dataset.c));
  const optionsOf = box => [...box.querySelectorAll(':scope > button')];  // a component's own option buttons
  // The step whose thread is the place to talk about a commitment, for Claude (the monitor's line names it): its own,
  // or for a prediction whose verdict opens the next step, that one, where the learner then is.
  const stepOf = (box, onward = false) => {
    const all = steps(), i = all.indexOf(box.closest('section.step'));
    return i < 0 ? null : i + 1 + (onward && i + 1 < all.length ? 1 : 0);
  };
  // Questions about a question are welcome before answering it; the line goes once the answer is in.
  const ask = () => el('p', {className: 'ask'}, 'Questions before you answer? Ask in ', placeSpan('the terminal'),
                       '. Asking does not count as answering.');

  // A step's [data-next] waits for the commitments in it: pressable before, it let the learner past a recall not yet
  // answered (the creator, 2026-12-18). One that reveals the next step itself (no data-stay) leaves the button hidden
  // for good, since pressed after, it would skip a step. Returns release(advanced), for when the commitment is made.
  const openIn = new WeakMap(), advancedSteps = new WeakSet();  // step → its commitments still open
  function gate(box) {
    const step = box.closest('section.step');
    if (!step) return () => {};
    const open = openIn.get(step) || new Set();
    openIn.set(step, open);
    open.add(box);
    const buttons = () => step.querySelectorAll('[data-next]');
    for (const b of buttons()) b.hidden = true;
    return advanced => {
      open.delete(box);
      if (advanced) advancedSteps.add(step);
      if (!open.size && !advancedSteps.has(step)) for (const b of buttons()) b.hidden = false;
    };
  }

  function initPredict(box) {
    const options = optionsOf(box);
    const release = gate(box);
    let answer = null, sure = null;
    const lock = el('button', {className: 'primary', textContent: 'Lock in my prediction', disabled: true});
    const ready = () => { lock.disabled = !(answer && sure); };
    const group = pickOne([], 'Your prediction', b => { answer = b; ready(); });
    options[0] ? options[0].before(group) : box.append(group);  // the options move into the group, where they stood
    group.append(...options);
    for (const o of options) o.setAttribute('aria-pressed', 'false');
    const question = ask(), sureGroup = confidence(c => { sure = c; ready(); });
    group.after(question, el('p', {className: 'muted', textContent: 'How sure are you?'}), sureGroup, lock);
    let locked = false;
    replays.push({type: 'predict', id: box.dataset.id, apply: d => {
      const pick = options.find(o => o.textContent.trim() === d.answer)
        ?? options.find(o => d.value != null && o.dataset.value === d.value);
      const c = [...sureGroup.children].find(b => b.dataset.c === d.confidence);
      if (locked || !pick || !c) return false;
      pick.click(); c.click(); lock.click();
      return true;
    }});
    lock.addEventListener('click', () => {
      locked = true;
      for (const b of box.querySelectorAll('button')) b.disabled = true;
      question.hidden = true;
      const right = options.find(o => o.hasAttribute('data-correct'));
      const detail = {id: box.dataset.id, answer: answer.textContent.trim(), value: answer.dataset.value ?? null, confidence: sure,
                      correct: right ? answer === right : null, step: stepOf(box, !box.hasAttribute('data-stay'))};
      send('predict', detail);
      if (right) verdict(box, answer, right, sure);
      box.dispatchEvent(new CustomEvent('commit', {detail, bubbles: true}));
      release(!box.hasAttribute('data-stay'));
      if (!box.hasAttribute('data-stay')) next();
    });
  }

  // Say plainly whether the prediction was right: a confident error only corrects itself once it is noticed.
  function verdict(box, pick, right, sure) {
    const sureText = Object.fromEntries(CONFIDENCE)[sure].toLowerCase();
    const ok = pick === right, said = pick.textContent.trim(), answer = right.textContent.trim();
    if (!ok) pick.prepend('✗ ');
    right.prepend('✓ ');
    const p = el('p', {className: 'verdict feedback'});
    p.append(el('b', {textContent: ok ? 'Right. ' : 'Not this one. '}),
             `You predicted "${said}" (${sureText}).`,
             ...(ok ? [] : [' The answer: ', el('b', {textContent: `"${answer}"`}), '.']));
    const step = box.closest('section.step'), later = step?.nextElementSibling;
    if (box.hasAttribute('data-stay') || !later?.matches('section.step')) { box.after(p); return; }
    const head = later.firstElementChild;
    head && /^H[1-3]$/.test(head.tagName) ? head.after(p) : later.prepend(p);
  }

  function initShowme(box) {
    const options = optionsOf(box), right = options.find(o => o.hasAttribute('data-correct'));
    const nudge = box.querySelector(':scope > .nudge'), answer = box.querySelector(':scope > .answer');
    const release = gate(box);
    const feedback = el('p', {className: 'feedback', hidden: true});
    feedback.setAttribute('aria-live', 'polite');
    for (const x of [nudge, answer]) if (x) x.hidden = true;
    const group = el('div', {className: 'choices'});
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Your answer');
    options[0] ? options[0].before(group) : box.append(group);
    group.append(...options);
    const question = ask();
    group.after(question, feedback);
    for (const o of options) o.setAttribute('aria-pressed', 'false');
    let attempts = 0;
    replays.push({type: 'showme', id: box.dataset.id, apply: d => {
      const b = options.find(o => !o.disabled && o.textContent.trim() === d.answer);
      b?.click();
      return !!b;
    }});
    group.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const correct = b === right;
      send('showme', {id: box.dataset.id, answer: b.textContent.trim(), correct, attempt: ++attempts, step: stepOf(box)});
      b.disabled = true;
      if (!correct) b.prepend('✗ ');
      feedback.hidden = false;
      if (!correct && attempts < 2) {  // a first miss earns a nudge, not the answer
        if (b.dataset.nudge) feedback.textContent = b.dataset.nudge;
        else if (nudge) feedback.replaceChildren(...nudge.cloneNode(true).childNodes);
        else feedback.textContent = 'Not that one. Look again at what the board showed you.';
        return;
      }
      for (const o of options) { o.disabled = true; o.setAttribute('aria-pressed', o === right); }
      right?.prepend('✓ ');
      question.hidden = true;
      feedback.replaceChildren(el('b', {textContent: correct ? 'Yes.' : 'Not this time: the answer is the one marked ✓.'}));
      if (answer) answer.hidden = false;
      release(false);
      box.dispatchEvent(new CustomEvent('resolved', {detail: {correct, attempts}, bubbles: true}));
    });
  }

  function initBeliefs(list) {
    const items = [...list.querySelectorAll(':scope > li')], answers = items.map(() => ({}));
    const release = gate(list);
    const done = el('button', {className: 'primary', textContent: 'Done', disabled: true});
    const ready = () => { done.disabled = !answers.every(a => a.answer && a.confidence); };
    const rows = items.map((li, i) => {
      const statement = el('span', {className: 'statement'}, ...li.childNodes);
      const tf = pickOne(['True', 'False'].map(text => el('button', {textContent: text})), 'True or false',
                         b => { answers[i].answer = b.textContent.toLowerCase(); ready(); });
      const sure = confidence(c => { answers[i].confidence = c; ready(); });
      li.append(statement, el('span', {className: 'controls'}, tf, sure));
      return [tf, sure];
    });
    const question = ask();
    list.after(question, el('p', {className: 'beliefs-done'}, done));  // a commitment, not a board control (steadyLint)
    let finished = false;
    replays.push({type: 'beliefs', id: list.dataset.id, apply: d => {
      if (finished || !Array.isArray(d.beliefs)) return false;
      for (const b of d.beliefs) {
        const [tf, sure] = rows[b?.n - 1] || [];
        [...tf?.children ?? []].find(x => x.textContent.toLowerCase() === b.answer)?.click();
        [...sure?.children ?? []].find(x => x.dataset.c === b.confidence)?.click();
      }
      if (done.disabled) return false;
      done.click();
      return true;
    }});
    done.addEventListener('click', () => {
      finished = true;
      for (const b of [...list.querySelectorAll('button'), done]) b.disabled = true;
      question.hidden = true;
      // The truth goes to the record, never to the screen: Claude and the end board settle each statement later.
      const beliefs = items.map((li, i) => {
        const truth = /^(true|false)$/.test(li.dataset.truth || '') ? li.dataset.truth : null;
        return {n: i + 1, text: li.querySelector('.statement').textContent.trim(), ...answers[i],
                ...(truth ? {truth, correct: answers[i].answer === truth} : {})};
      });
      send('beliefs', {id: list.dataset.id, beliefs, step: stepOf(list)});
      list.dispatchEvent(new CustomEvent('commit', {detail: beliefs, bubbles: true}));
      release(!list.hasAttribute('data-stay'));
      if (!list.hasAttribute('data-stay')) next();
    });
  }

  // From memory, before any reminder (design rule 9). A board used to restate an earlier board's idea ("From Q2 you
  // know…"), which handed over what the learner could have recalled; recalling it is what makes it stick (the testing
  // effect). The learner writes what they recall and how sure they are, sees the board's answer, and says how theirs
  // compared: comparing one's own answer with the right one is practice at judging what one knows.
  // While Claude reads the chat, the answer is written in the step's thread, under a black "Answer in the chat to the
  // right": a box of its own beside the thread was two places to type for one answer (the creator, 2026-12-18: "It
  // doesn't make sense to have the text box in the question"). With no chat (the terminal, the selftest), the box.
  // How sure is said in the answer's own words, and sending the answer checks it: confidence buttons beside a written
  // answer and a "Check my answer" after it were two more things to press for what the words already say (the
  // creator, 2026-12-18: "I should write 'fairly sure' in the text, not press a button"; "the check should come when I
  // answer it"). An answer that says no confidence is asked for one before the answer shows, so the confidence is
  // still the learner's own, given before they know. A message ending in "?" that says no confidence is a question for
  // Claude, not the answer. What is sent in the thread as the answer does not wake Claude: the `recall` event that
  // follows the learner's score carries it.
  // An answer split into its idea units is scored a tick per idea: learners judge a whole answer leniently, and judge it
  // better against its idea units (Dunlosky, Hartwig, Rawson & Lipko 2011); "Partly" then says which part was missed
  // (the creator, 2026-12-18, after scoring a copied answer).
  const SELF = [['got', 'Got it'], ['partly', 'Partly'], ['missed', 'Missed it']];
  // How sure, in the learner's words, English or Danish; the last mention wins ("…, I think. Fairly sure."). Doubt
  // is matched before the plain word, so "not sure" is a guess and "fairly sure" not a "sure".
  const SURE_WORDS = new RegExp([
    String.raw`(?<guess>\bnot\s+(?:very\s+|that\s+|so\s+|too\s+|entirely\s+|completely\s+|really\s+|at\s+all\s+)?(?:sure|certain|confident)\b`
      + String.raw`|\bunsure\b|\buncertain\b|\bguess(?:ing|ed)?\b|\bno\s+idea\b|\bikke\s+(?:helt\s+|særlig\s+)?sikker\b|\busikker\b|\bgætter\b|\bgæt\b)`,
    String.raw`(?<fair>\b(?:fairly|pretty|quite|reasonably|somewhat|moderately|rather|kind\s+of|sort\s+of)\s+(?:sure|certain|confident)\b`
      + String.raw`|\b(?:ret|nogenlunde|temmelig|rimelig|forholdsvis)\s+sikker\b)`,
    String.raw`(?<sure>(?<!\bmake\s)(?<!\bmaking\s)\bsure\b|\bconfident\b(?!\s+interval)`
      + String.raw`|\b(?:i'?m|i\s+am|very|completely|absolutely|totally|quite)\s+certain\b|\bcertain\s*[.!]*\s*$|\bsikker\b)`,
  ].join('|'), 'gi');
  const plain = s => s.replace(/[’‘]/g, "'");
  const sureOf = s => {
    let c = null;
    for (const m of plain(s).matchAll(SURE_WORDS)) c = m.groups.guess ? 'guess' : m.groups.fair ? 'fair' : 'sure';
    return c;
  };
  // Nothing recalled, said in a few words: the answer shows as a miss, as "I can't recall it" does.
  const BLANK = /\b(?:can'?t|cannot|can\s+not|don'?t|do\s+not|couldn'?t)\s+(?:recall|remember)\b|^\W*(?:no\s+idea|i\s+don'?t\s+know|don'?t\s+know|idk|nothing|kan\s+ikke\s+huske(?:\s+det)?|husker\s+(?:det\s+)?ikke|ved\s+(?:det\s+)?ikke|aner\s+(?:det\s+)?ikke)\W*$/i;
  const blankOf = s => plain(s).trim().length <= 40 && BLANK.test(plain(s).trim());
  const SURE_TEXT = Object.fromEntries(CONFIDENCE.map(([c, t]) => [c, t.toLowerCase()]));
  const recalls = new WeakMap();  // div.recall → {id, place(), open(), takes(text), prompt(), add(cid, text)}
  // The recall a thread's messages answer: the first one in its step not yet checked, while Claude reads the chat.
  const openRecall = t => {
    if (!chatOn || !t?.section) return null;
    for (const b of t.section.querySelectorAll('div.recall')) { const r = recalls.get(b); if (r?.open()) return r; }
    return null;
  };
  function initRecall(box) {
    const answer = box.querySelector(':scope > .answer');
    if (answer) { answer.hidden = true; answer.classList.add('feedback'); }
    const release = gate(box);
    const text = el('textarea', {rows: 2, placeholder: 'From memory, in a few words, and how sure you are… (Enter checks)'});
    text.setAttribute('aria-label', 'Your answer, from memory, and how sure you are');
    text.title = 'Enter checks your answer · Shift+Enter starts a new line';
    const howSure = ' and say how sure you are: guessing, fairly sure or sure.';
    const bar = el('p', {className: 'where', hidden: true}, el('b', {}, 'Answer in ', placeSpan('the terminal')),
                   ' from memory, in a few words,', howSure);
    const help = el('p', {className: 'muted'}, 'Write what you remember,', howSure, ' Enter checks it.');
    const need = el('p', {className: 'need', hidden: true});
    const blank = el('button', {textContent: 'I can’t recall it'});
    let sure = null, checked = false, blanked = false, done = false, typed = false, needSure = false;
    const said = new Map();  // cid → what the learner sent in the thread as the answer
    const written = () => [text.value.trim(), ...said.values()].filter(Boolean).join('\n');
    const question = ask();
    text.addEventListener('input', () => { typed = true; });
    text.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      take();
    });
    const how = el('p', {className: 'muted', hidden: true});
    const selfGroup = pickOne(SELF.map(([s, t]) => { const b = el('button', {textContent: t}); b.dataset.self = s; return b; }),
                              'How your answer compared', b => finish(b.dataset.self));
    selfGroup.hidden = true;
    // Its idea units, if the answer lists them: a tick for each one the learner's answer had, then Done.
    const units = answer ? [...answer.querySelectorAll(':scope .units > li')] : [];
    const had = new Set();
    const ticks = units.map((li, i) => {
      const b = el('button', {className: 'unit', textContent: 'I had this'});
      b.dataset.unit = i + 1;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', `I had idea ${i + 1}`);
      b.addEventListener('click', () => {
        if (done) return;
        had.has(i + 1) ? had.delete(i + 1) : had.add(i + 1);
        b.setAttribute('aria-pressed', had.has(i + 1));
        unitsDone.textContent = `Done: ${had.size} of ${units.length}`;
      });
      li.append(b);
      return b;
    });
    const unitsDone = el('button', {className: 'primary', textContent: `Done: 0 of ${units.length}`, hidden: true});
    unitsDone.addEventListener('click', () => finish(had.size === units.length ? 'got' : had.size ? 'partly' : 'missed'));
    const controls = [bar, help, text, need, question, el('div', {className: 'choices'}, blank)];
    answer ? answer.before(...controls) : box.append(...controls);
    box.append(how, selfGroup);
    if (units.length) box.append(el('div', {className: 'choices'}, unitsDone));
    // The chat or the box: the box stays where the learner already wrote in it.
    const place = () => {
      const chat = chatOn && !typed;
      text.hidden = chat;
      help.hidden = chat || checked;
      bar.hidden = !chat || checked;
      question.hidden = chat || checked;
      need.hidden = !needSure || checked;
      need.textContent = chat ? 'How sure are you? Say it in the chat: guessing, fairly sure or sure.'
                              : 'How sure are you? Add it to your answer (guessing, fairly sure or sure) and press Enter.';
    };
    // An answer: the box's text on Enter, or a message sent in the thread. All of it written so far is the answer,
    // and its last word on confidence counts; with one, it is checked.
    function take() {
      const all = written();
      if (checked || !all) return;
      if (blankOf(all)) return giveUp();
      sure = sureOf(all);
      if (sure) return check();
      needSure = true;
      place();
      layoutThreads();
    }
    recalls.set(box, {id: box.dataset.id, place, open: () => !checked && !typed,
                      // A question for Claude, not the answer: ends in "?", says no confidence, none asked for yet.
                      takes: t => needSure || said.size > 0 || !(/\?\s*$/.test(t) && !sureOf(t)),
                      prompt: () => needSure ? ['How sure: guessing, fairly sure or sure… (Enter sends)', 'How sure you are']
                                             : ['From memory, and how sure you are… (Enter sends)', 'Your answer, from memory, and how sure you are'],
                      add(cid, t) { if (!checked && !said.has(cid)) { said.set(cid, t); if (!typed) take(); } }});
    function check() {
      if (checked) return;
      checked = true;
      text.readOnly = true;
      blank.disabled = true;
      place();
      if (answer) answer.hidden = false;
      if (!blanked) {
        how.textContent = units.length
          ? `You were ${SURE_TEXT[sure]}. Which of these ideas did your answer have? Tick each one, then Done.`
          : `You were ${SURE_TEXT[sure]}. How did your answer compare?`;
        how.hidden = false;
        if (units.length) unitsDone.hidden = false; else selfGroup.hidden = false;
      }
      layoutThreads();  // the thread asks for questions again
    }
    function giveUp() { blanked = true; check(); finish('missed'); }
    function finish(self) {
      if (done) return;
      done = true;
      for (const b of [...selfGroup.children, ...ticks, unitsDone]) b.disabled = true;
      if (blanked) for (const b of ticks) b.hidden = true;  // nothing written, nothing to tick
      const detail = {id: box.dataset.id, answer: written(), confidence: blanked ? null : sure, self, step: stepOf(box),
                      ...(units.length && !blanked ? {units: [...had].sort((a, b) => a - b), of: units.length} : {}),
                      ...(said.size ? {via: 'chat'} : {})};
      send('recall', detail);
      box.dispatchEvent(new CustomEvent('commit', {detail, bubbles: true}));
      release(!box.hasAttribute('data-stay'));
      if (!box.hasAttribute('data-stay')) next();
    }
    blank.addEventListener('click', giveUp);
    replays.push({type: 'recall', id: box.dataset.id, apply: d => {
      if (done) return false;
      if (d.via !== 'chat') { text.value = typeof d.answer === 'string' ? d.answer : ''; typed = !!text.value; }
      place();
      if (!d.confidence) { giveUp(); return true; }
      if (!SURE_TEXT[d.confidence]) return false;
      sure = d.confidence;
      check();
      if (units.length && Array.isArray(d.units)) {
        for (const u of d.units) ticks[u - 1]?.click();
        unitsDone.click();
      } else if (units.length) {
        if (SELF.some(([s]) => s === d.self)) finish(d.self);  // scored before the board listed its ideas
      } else [...selfGroup.children].find(b => b.dataset.self === d.self)?.click();
      return done;
    }});
  }

  // Copy JSON, at the board's end while there is no chat: {board, title, events} on the clipboard (the board's actions,
  // before a reload too), for a harness that cannot read events.jsonl. The comment box that stood beside it is gone
  // (2026-12-18): a thread under the step says the same, where it belongs, and Claude hears it.
  function initCopy() {
    const status = el('output', {});
    const say = m => { status.textContent = m; setTimeout(() => { status.textContent = ''; }, 2500); };
    const copy = el('button', {textContent: 'Copy JSON', title: 'Copy what you did on this board, to paste in the terminal'});
    copy.addEventListener('click', async () => {
      const json = JSON.stringify({board: name, title: document.title, events: [...past, ...sent]}, null, 2);
      try { await navigator.clipboard.writeText(json); } catch {
        const tmp = el('textarea', {value: json});
        document.body.append(tmp); tmp.select();
        const ok = document.execCommand('copy'); tmp.remove();
        if (!ok) return say('The browser blocked the copy.');
      }
      say('Copied: paste it in the terminal.');
    });
    return [el('span', {}, copy, ' ', status)];
  }

  /* ---- The chat: a thread under every step ---- */
  // The side chat had its own timeline: everything said, in the order it was said, beside a board ordered by step.
  // A question about a figure sat far from the figure, Claude's answer landed under whatever board was on screen when
  // it came, and the step answered in words sent the learner away from its question (the creator, 2026-12-18:
  // the chat "lives its own life"; better a branched side chat on each question). So every step has its own thread,
  // under its content, and the board's end one more for what belongs to the board as a whole. A thread is its step's:
  // it fades with it, and comes back with it when the learner goes back.
  const MAX_CHAT = 8000;  // characters; the server refuses more
  const inViewer = parent !== window;
  const threads = new Map();  // '1', '2', … or 'end' → the thread
  const pending = new Map();  // cid → {el, t}: messages on screen not yet in chat.jsonl
  const byCid = new Map();    // cid → a learner message's element, for its `delivered` mark
  let chatOn = false, doing = null, noSteps = false;
  const wide = matchMedia('(min-width: 1320px)');  // room for a ~60-column thread beside a step of 744 px
  let beside = false, besideOK = false;  // threads beside their steps now; the board's steps allow it
  const newPill = el('button', {className: 'thread-new', hidden: true, textContent: '↓ New reply'});
  let newAt = null;  // the reply the pill points to

  function makeThread(step, section) {
    const t = {step, section, opened: false, waiting: false};
    // What Claude is told the step is: its heading; the first step often has none, and the board's title is its question.
    const head = section?.querySelector('h1, h2, h3') || (step === 1 && document.querySelector('h1')) || section?.querySelector('p');
    t.label = step === 'end' ? 'the end of the board' : (head?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    t.list = el('div', {className: 'thread-msgs'});
    t.working = el('div', {className: 'thread-working', hidden: true});
    t.ask = el('button', {className: 'thread-ask', type: 'button', hidden: true,
                          textContent: step === 'end' ? 'Ask about this board' : 'Ask about this step'});
    const words = section?.dataset.where === 'terminal';
    t.input = el('textarea', {rows: words ? 3 : 1, placeholder: words
      ? 'Your answer, in words, and how sure you are… (Enter sends)'
      : step === 'end' ? 'Ask about this board… (Enter sends)' : 'Ask about this step… (Enter sends)'});
    t.input.setAttribute('aria-label', words ? 'Your answer' : 'Chat about this step');
    t.asks = [t.input.placeholder, t.input.getAttribute('aria-label')];  // what it says when no recall waits on it
    t.input.title = 'Enter sends · Shift+Enter starts a new line';
    t.hint = el('div', {className: 'thread-hint', hidden: true});
    t.box = el('div', {className: 'thread-box', hidden: true}, t.input, t.hint);
    t.measure = el('span', {className: 'thread-measure', textContent: '0000000000'});
    t.root = el('div', {className: 'thread', hidden: true}, t.measure, t.list, t.working, t.ask, t.box);
    t.root.dataset.step = step;
    t.ask.addEventListener('click', () => { t.opened = true; layoutThreads(); t.input.focus(); });
    t.input.addEventListener('input', () => { grow(t.input); if (t.input.value.trim().length <= MAX_CHAT) t.hint.hidden = true; });
    t.input.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      const text = t.input.value.trim();
      if (!text) return;
      if (text.length > MAX_CHAT) {  // kept in the box, so nothing typed is lost
        t.hint.textContent = `Too long to send: ${text.length.toLocaleString()} characters, the limit is ${MAX_CHAT.toLocaleString()}.`;
        t.hint.hidden = false;
        return;
      }
      t.input.value = '';
      grow(t.input);
      sendChat(t, text);
    });
    threads.set(String(step), t);
    return t;
  }
  // A thread goes in a column of its host (a step, or the board's tail): under the host's content, or beside it.
  function host(h, t) {
    h.classList.add('thread-host');
    t.host = h;
    h.append(el('div', {className: 'thread-col'}, t.root));
    new ResizeObserver(() => fitHost(t)).observe(t.root);
  }
  // Beside its step, a thread taller than the step makes the step that tall, so it pushes the next one down rather
  // than run over its thread.
  function fitHost(t) {
    const h = beside && !t.root.hidden ? Math.ceil(t.root.getBoundingClientRect().height) : 0;
    t.host.style.minHeight = h ? `${h + THREAD_SEP}px` : '';
  }
  // Fits its text, up to max-height. border-box, so the borders are added to scrollHeight (which holds the padding).
  function grow(box) { box.style.height = 'auto'; box.style.height = box.scrollHeight + box.offsetHeight - box.clientHeight + 'px'; }

  function initThreads() {
    if (!inViewer) return;  // the selftest and the harness: a board alone, with no chat
    // Beside a step needs the page's width: steps in <main> (or the body), not in a column beside a figure.
    const home = document.querySelector('main') || document.body;
    besideOK = steps().every(s => s.parentElement === home || s.parentElement === document.body);
    steps().forEach((s, i) => host(s, makeThread(i + 1, s)));
    noSteps = !steps().length;
    const tail = el('div', {className: 'board-tail'});  // the board's end and its thread, side by side when wide
    ending.before(tail);
    tail.append(ending);
    host(tail, makeThread('end', null));
    wide.addEventListener('change', layoutThreads);
    document.body.append(newPill);
    newPill.addEventListener('click', () => {
      newAt?.scrollIntoView({behavior: 'smooth', block: 'center'});
      newPill.hidden = true;
    });
    addEventListener('scroll', () => { if (newAt && inView(newAt)) newPill.hidden = true; }, {passive: true});
  }

  // Shown: while Claude reads the chat, every shown step's thread (the end's only once it holds something, or on a
  // board with no steps); with nobody reading, only threads that hold messages, to read back. The input: the current
  // step's, a thread with messages (the talk goes on), or one the learner opened; the rest offer "Ask about this step".
  function layoutThreads() {
    for (const t of threads.values()) {
      const has = !!t.list.firstElementChild, current = !!t.section?.classList.contains('current');
      t.root.hidden = !(has || (chatOn && (t.step !== 'end' || noSteps)));
      t.box.hidden = !(chatOn && (current || has || t.opened || (t.step === 'end' && noSteps)));
      t.ask.hidden = !chatOn || !t.box.hidden;
      t.working.hidden = !(chatOn && t.waiting);
      const recall = openRecall(t);
      const [ph, label] = recall?.prompt() || t.asks;
      t.input.placeholder = ph; t.input.setAttribute('aria-label', label);
      // Due: the board waits for an answer here, until the recall is checked or the words step has one.
      t.root.classList.toggle('due', !t.box.hidden && (!!recall
        || (chatOn && t.section?.dataset.where === 'terminal' && !t.list.querySelector('.msg.learner'))));
      t.working.textContent = doing ? `Claude · ${doing}` : 'Claude is thinking';
      for (const m of t.list.querySelectorAll('.msg.learner')) m.classList.add('quiet');
      [...t.list.querySelectorAll('.msg.learner')].at(-1)?.classList.remove('quiet');  // only the newest says sent or delivered
    }
    // Beside: a wide screen, steps that allow it, and a thread to show (no chat and nothing said: no column).
    const on = besideOK && wide.matches && [...threads.values()].some(t => !t.root.hidden);
    if (on !== beside) { beside = on; document.documentElement.classList.toggle('threads-side', on); placeWords(); }
    for (const t of threads.values()) fitHost(t);
  }

  // The width Claude's lines get, in characters: the thread's, less the messages' rule and indent (2 + 12 px).
  function cols(t) {
    const ch = t.measure.getBoundingClientRect().width / 10;
    return ch ? Math.max(20, Math.floor((t.root.clientWidth - 14) / ch)) : null;
  }

  function fill(body, text) {  // Claude's text: prose wraps, ``` fences keep their lines exactly
    text.split(/^```[^\n]*\n?/m).forEach((part, i) => {
      if (!part) return;
      const e = el(i % 2 ? 'pre' : 'div');
      if (!(i % 2)) e.className = 'body';
      e.textContent = i % 2 ? part.replace(/\n$/, '') : part.replace(/^\n+|\n+$/g, '');
      body.append(e);
    });
  }
  function msgEl(from, text, fresh) {
    const m = el('div', {className: `msg ${from}${fresh ? ' new' : ''}`});
    if (from === 'claude') fill(m, text);
    else m.append(el('div', {className: 'body', textContent: text}));
    m.append(el('div', {className: 'meta'}));
    return m;
  }
  const setMeta = (m, text) => { m.querySelector('.meta').textContent = text; };
  // History goes above what is still being sent, which is the newest.
  const putMsg = (t, m) => t.list.insertBefore(m, t.list.querySelector(':scope > [data-pending]'));
  const inView = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  // The viewer's lines for this board, each with its step: {from, text, step, cid?, t} and {kind: 'delivered', cid};
  // `reset` with the whole of it (a load, a reconnect); `doing`, what Claude is doing while a thread waits.
  function chatLines({reset, lines = [], doing: d}) {
    if (!threads.size) return;
    if (d !== undefined) doing = d;
    if (reset) {
      for (const t of threads.values()) { t.list.querySelectorAll(':scope > .msg:not([data-pending])').forEach(m => m.remove()); t.waiting = false; }
      byCid.clear();
    }
    let fresh = null;
    for (const r of lines) {
      if (r.kind === 'delivered') { const m = byCid.get(r.cid); if (m) setMeta(m, 'delivered'); continue; }
      if (typeof r.text !== 'string') continue;
      const t = threads.get(String(r.step)) || threads.get('end');
      if (r.from === 'learner') {
        const p = r.cid && pending.get(r.cid);
        // A recall's answer, written in its thread: the board checks it, so nothing waits for Claude.
        const recall = typeof r.recall === 'string' && r.recall;
        if (p) {
          delete p.el.dataset.pending; pending.delete(r.cid);
          setMeta(p.el, recall ? 'your answer' : 'sent');
          if (p.t !== t) putMsg(t, p.el);
          byCid.set(r.cid, p.el);
        } else {
          const m = msgEl('learner', r.text, !reset);
          setMeta(m, recall ? 'your answer' : 'sent');
          putMsg(t, m);
          if (r.cid) byCid.set(r.cid, m);
        }
        if (recall) {  // by id, chat or not: on a load the lines may come before the viewer says the chat is on
          for (const b of t.section?.querySelectorAll('div.recall') || []) if (b.dataset.id === recall) recalls.get(b)?.add(r.cid || r.t, r.text);
        } else t.waiting = true;
      } else if (r.from === 'claude') {
        const m = msgEl('claude', r.text, !reset);
        putMsg(t, m);
        t.waiting = false;
        if (!reset) fresh = m;
      }
    }
    layoutThreads();
    // A reply out of sight: say so, rather than move the board under the learner.
    if (fresh && fresh.getClientRects().length && !inView(fresh)) { newAt = fresh; newPill.hidden = false; }
  }

  async function sendChat(t, text, m) {
    const cid = m?.dataset.pending || Math.random().toString(36).slice(2, 10);
    if (!m) {
      m = msgEl('learner', text, true);
      const r = openRecall(t);  // the answer to the step's recall, not a message for Claude (unless a question)
      if (r?.takes(text)) m.dataset.recall = r.id;
      t.list.append(m);
      layoutThreads();
    }
    m.dataset.pending = cid;
    m.classList.remove('failed');
    setMeta(m, 'sending…');
    pending.set(cid, {el: m, t});
    requestAnimationFrame(() => t.box.scrollIntoView({block: 'nearest'}));
    try {
      const r = await fetch('/chat', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({text, cid, board: name, step: t.step, label: t.label, cols: cols(t),
                              ...(m.dataset.recall ? {recall: m.dataset.recall} : {})}),
      });
      if (r.status === 400 || r.status === 413) {  // refused for what it is: a retry would be refused again
        m.classList.add('failed');
        setMeta(m, 'not sent: the canvas refused it');
        pending.delete(cid);
        return;
      }
      if (!r.ok) throw new Error(r.status);
    } catch {
      m.classList.add('failed');
      setMeta(m, 'not sent · click to retry');
      m.querySelector('.meta').onclick = () => sendChat(t, text, m);
    }
  }

  // The viewer shows this board for a reply that came while another was on screen: go to its thread.
  function gotoThread(step) {
    const t = threads.get(String(step));
    if (!t || t.root.hidden || !t.root.getClientRects().length) return;
    t.root.scrollIntoView({behavior: 'smooth', block: 'center'});
    t.root.classList.remove('flash'); void t.root.offsetWidth; t.root.classList.add('flash');
  }

  function initTerminal(step) {
    const where = el('p', {className: 'where'}, el('b', {}, 'Answer in ', placeSpan('the terminal')));
    if (!step.hasAttribute('data-no-confidence')) where.append(' and say how sure you are: guessing, fairly sure or sure.');
    const head = step.firstElementChild;
    head && /^H[1-3]$/.test(head.tagName) ? head.after(where) : step.prepend(where);
  }

  // The replay: the past in the order it happened, each commitment through its component's own controls, so the
  // verdicts, the steps a lock-in reveals and the board's own `commit` handlers all run as they did. A step event
  // reveals up to its step. Events a component cannot place (an option since renamed, a board rewritten) are skipped.
  const replays = [];  // {type, id, apply(data) → whether it applied}, one per component
  function replay() {
    if (!past.length) return;
    const shown = () => steps().filter(s => s.classList.contains('shown')).length;
    replaying = true;
    try {
      for (const e of past) {
        if (e.type === 'step') {
          while (shown() < Math.min(Number(e.data?.step) || 0, steps().length)) next();
          continue;
        }
        for (const r of replays) if (r.type === e.type && r.id === e.data?.id && r.apply(e.data)) break;
      }
      // A [data-next] whose following step is shown has been used: pressed again, it would skip a step.
      const all = steps();
      for (const b of document.querySelectorAll('section.step [data-next]')) {
        if (all[all.indexOf(b.closest('section.step')) + 1]?.classList.contains('shown')) b.disabled = true;
      }
    } finally {
      replaying = false;
    }
    // Back in the middle of the board (a reload, an edit to the board on screen): at the step the learner is on.
    const current = steps().filter(s => s.classList.contains('shown'));
    if (current.length > 1 && ending.hidden) requestAnimationFrame(() => current.at(-1).scrollIntoView({block: 'start'}));
  }

  function initComponents(root) {
    root.querySelectorAll('div.recall').forEach(initRecall);
    root.querySelectorAll('div.predict').forEach(initPredict);
    root.querySelectorAll('div.showme').forEach(initShowme);
    root.querySelectorAll('ol.beliefs').forEach(initBeliefs);
  }

  // board.mount(root): components a board builds after loading get their controls, and their own past replayed. The
  // steps are not revealed again: the replay of the step events did that when the page loaded. Call it after the
  // window's DOMContentLoaded, so the page's own replay has run.
  function mount(root) {
    const from = replays.length;
    initComponents(root);
    if (wordsIn === 'chat') setPlace('chat');
    const fresh = replays.slice(from);
    if (!fresh.length || !past.length) return;
    replaying = holding = true;
    try {
      for (const e of past) for (const r of fresh) if (r.type === e.type && r.id === e.data?.id && r.apply(e.data)) break;
    } finally {
      replaying = holding = false;
    }
  }

  function lint() {  // the board contract, checked where a mistake would otherwise reach the learner
    const all = steps(), last = all.length - 1;
    if (new Set(all.map(s => s.parentElement)).size > 1) send('error', {message: 'board contract: steps are not siblings, so a later step shows from the first paint'});
    all.forEach((s, i) => {
      if (s.dataset.where === 'terminal' && i !== last) send('error', {message: `board contract: terminal step ${i + 1} is not the last step`});
    });
    document.querySelectorAll('div.predict:not([data-open])').forEach(b => {
      const n = b.querySelectorAll(':scope button[data-correct]').length;
      if (n !== 1) send('error', {message: `board contract: predict "${b.dataset.id}" has ${n} data-correct options, not 1 (or mark it data-open)`});
    });
    document.querySelectorAll('.showme').forEach(b => {
      const n = b.querySelectorAll('button[data-correct]').length;
      if (n !== 1) send('error', {message: `board contract: showme "${b.dataset.id}" has ${n} data-correct options, not 1`});
    });
    // A warm-up statement with no truth can never be settled: the end board re-asks the warm-up and settles each one.
    document.querySelectorAll('ol.beliefs:not([data-open])').forEach(l => {
      const bad = [...l.querySelectorAll(':scope > li')].flatMap((li, i) => (/^(true|false)$/.test(li.dataset.truth || '') ? [] : [i + 1]));
      if (bad.length) send('error', {message: `board contract: warm-up "${l.dataset.id}" statement${bad.length > 1 ? 's' : ''} `
        + `${bad.join(', ')} ${bad.length > 1 ? 'have' : 'has'} no data-truth="true" or "false" (or mark the list data-open)`});
    });
    document.querySelectorAll('div.recall').forEach(b => {
      if (!b.querySelector(':scope > .answer')) send('error', {message: `board contract: recall "${b.dataset.id}" has no .answer to check against`});
    });
    // "the terminal" in a board's own text stays "the terminal" in a chat session unless it is a [data-place].
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {acceptNode: t =>
      t.parentElement.closest('script, style, [data-place], .thread') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
    for (let t; (t = walk.nextNode());) {
      const m = /[^.!?]{0,40}\bthe\s+terminal\b/i.exec(t.textContent);  // a line break may part the words
      if (m) send('error', {message: `board contract: "…${m[0].replace(/\s+/g, ' ').trim()}" names the terminal; write <span data-place>the terminal</span>, which says "the chat" when Claude reads the chat`});
    }
  }

  /* ---- Helpers ---- */

  function rng(seed) {  // mulberry32, as every toy board used before; returns {uniform, gauss}
    let a = seed | 0;
    const uniform = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gauss = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
    return {uniform, gauss};
  }
  const css = v => getComputedStyle(document.body).getPropertyValue(v).trim();
  function fit(canvas, w, h) {  // CSS size w × h, bitmap at the screen's pixel density; returns the context
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* ---- Charts ---- */

  const num = (v, digits) => {  // a true minus sign, and never "−0.00"
    const s = digits === undefined ? String(v) : v.toFixed(digits);
    return s.replace(/^-(?=[0.]*$)/, '').replace('-', '−');
  };
  function rich(text) {  // 'gene A **0.32**' as nodes, the ** parts bold; text only, so a label is never parsed as HTML
    return String(text).split('**').map((s, i) => (i % 2 ? el('b', {textContent: s}) : document.createTextNode(s)));
  }
  const text = (target, s) => target.replaceChildren(...rich(s));
  const SVG = 'http://www.w3.org/2000/svg';
  function key(spec, len = 18) {  // '--s1' a line, '--s1 dash', '--s2 dot', '--s2 square': the series' mark in small
    const [token, kind = 'line'] = spec.trim().split(/\s+/), round = kind === 'dot' || kind === 'square';
    const svg = document.createElementNS(SVG, 'svg'), w = round ? 12 : len, h = round ? 12 : 10;
    svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('aria-hidden', 'true');
    const shape = document.createElementNS(SVG, kind === 'dot' ? 'circle' : kind === 'square' ? 'rect' : 'line');
    const attrs = kind === 'dot' ? {cx: 6, cy: 6, r: 4} : kind === 'square' ? {x: 2, y: 2, width: 8, height: 8}
      : {x1: 1, y1: 5, x2: w - 1, y2: 5};
    for (const [k, v] of Object.entries(attrs)) shape.setAttribute(k, v);
    if (round) shape.style.fill = `var(${token})`;
    else Object.assign(shape.style, {stroke: `var(${token})`, strokeWidth: kind === 'dash' ? 1.5 : 2,
                                     strokeLinecap: kind === 'dash' ? 'butt' : 'round', strokeDasharray: kind === 'dash' ? '4 3' : ''});
    svg.append(shape);
    return svg;
  }
  function tipLine(spec) {
    const s = typeof spec === 'string' ? {text: spec} : spec, div = el('div', {className: s.sub ? 'sub' : ''});
    if (s.key) div.append(key(s.key, 12));
    div.append(...rich(s.text));
    return div;
  }
  function table(target, head, rows) {
    const tr = (cells, tag) => el('tr', {}, ...cells.map(v => el(tag, {textContent: String(v)})));
    target.replaceChildren(tr(head, 'th'), ...rows.map(r => tr(r, 'td')));
  }

  function mark(ctx, px, py, {token = '--s1', shape = 'circle', r = 4.8, hollow = false, lift = false} = {}) {
    const colour = css(token), s = lift ? r * 1.45 : r;
    ctx.save();
    ctx.beginPath();
    if (shape === 'square') ctx.rect(px - 0.94 * s, py - 0.94 * s, 1.88 * s, 1.88 * s);
    else ctx.arc(px, py, s, 0, 2 * Math.PI);
    if (hollow) {
      ctx.fillStyle = css('--surface'); ctx.fill();
      ctx.strokeStyle = colour; ctx.lineWidth = 1.6; ctx.stroke();
    } else if (lift) {
      ctx.fillStyle = colour; ctx.fill();
      ctx.strokeStyle = css('--ink'); ctx.lineWidth = 2; ctx.stroke();
    } else {  // the 2 px surface ring: stroked first, so the fill covers its inner half
      ctx.strokeStyle = css('--surface'); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = colour; ctx.fill();
    }
    if (hollow && lift) { ctx.beginPath(); ctx.arc(px, py, s + 3, 0, 2 * Math.PI); ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.25; ctx.stroke(); }
    ctx.restore();
  }

  // Beside the point, right or left of it; with no room either side, above or below it. A crosshair's tooltip (band
  // given) goes to the half of the plot area away from the point instead, so it never covers the curves there.
  function place(tip, canvas, px, py, band) {
    const w = tip.offsetWidth, h = tip.offsetHeight, W = canvas.clientWidth, H = canvas.clientHeight;
    let left = px + 14, top = Math.max(0, Math.min(py + 14, H - h - 4));
    if (band) top = py < (band[0] + band[1]) / 2 ? band[1] - h - 6 : band[0] + 6;
    if (left + w > W) left = px - 14 - w;
    if (left < 0) {
      left = Math.max(0, Math.min(W - w, px - w / 2));
      top = py - 14 - h >= 0 ? py - 14 - h : py + 14;
    }
    tip.style.left = `${canvas.offsetLeft + left}px`;
    tip.style.top = `${canvas.offsetTop + top}px`;
  }

  const plots = new Set();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => plots.forEach(p => p.render()));

  function plot(canvas, o = {}) {
    const m = {l: 34, r: 14, t: 14, b: 30, ...o.margin}, box = canvas.parentElement;
    const p = {canvas, ctx: null, W: 0, H: 0, m, x: o.x || [0, 1], y: o.y || [0, 1], hover: null};
    let tip = null;  // the tooltip, made below when the chart has points
    const f = log => (log ? Math.log : v => v);
    const fx = f(o.xlog), fy = f(o.ylog), gx = o.xlog ? Math.exp : v => v, gy = o.ylog ? Math.exp : v => v;
    const iw = () => p.W - m.l - m.r, ih = () => p.H - m.t - m.b;
    p.X = v => m.l + (fx(v) - fx(p.x[0])) / (fx(p.x[1]) - fx(p.x[0])) * iw();
    p.Y = v => m.t + (1 - (fy(v) - fy(p.y[0])) / (fy(p.y[1]) - fy(p.y[0]))) * ih();
    p.invX = px => gx(fx(p.x[0]) + (px - m.l) / iw() * (fx(p.x[1]) - fx(p.x[0])));
    p.invY = py => gy(fy(p.y[0]) + (1 - (py - m.t) / ih()) * (fy(p.y[1]) - fy(p.y[0])));
    p.at = e => {
      const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      return {px, py, x: p.invX(px), y: p.invY(py)};
    };

    p.render = () => {
      if (!p.ctx) return;
      p.ctx.clearRect(0, 0, p.W, p.H);
      p.ctx.save();
      o.draw?.(p.ctx, p);
      p.ctx.restore();
      if (tip && !tip.hidden) showTip();  // the hovered point may have moved
    };
    function layout() {
      const w = Math.floor(Math.min(o.width || 640, box.clientWidth));
      if (!w) return;  // hidden in a later step: laid out when it appears
      p.W = w;
      p.H = Math.round(typeof o.height === 'function' ? o.height(w) : o.height || 300);
      p.ctx = fit(canvas, p.W, p.H);
      p.render();
    }
    let boxW = -1;  // a width change only: the chart's own height changes the box too
    new ResizeObserver(() => {
      if (box.clientWidth === boxW) return;
      boxW = box.clientWidth;
      requestAnimationFrame(layout);  // outside the observer's callback, so resizing never loops it
    }).observe(box);

    p.axes = ({x = {}, y = {}} = {}) => {
      const c = p.ctx, l = m.l, r = p.W - m.r, t = m.t, b = p.H - m.b;
      c.save();
      c.font = '11px system-ui, -apple-system, sans-serif';
      c.lineWidth = 1; c.strokeStyle = css('--grid'); c.fillStyle = css('--muted');
      c.textAlign = 'right'; c.textBaseline = 'middle';
      for (const v of y.ticks || []) {
        const py = Math.round(p.Y(v)) + 0.5;
        if (y.grid !== false) { c.beginPath(); c.moveTo(l, py); c.lineTo(r, py); c.stroke(); }
        c.fillText((y.fmt || num)(v), l - 6, py);
      }
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      for (const v of x.ticks || []) {
        const px = Math.round(p.X(v)) + 0.5;
        if (x.grid !== false) { c.beginPath(); c.moveTo(px, t); c.lineTo(px, b); c.stroke(); }
        c.fillText((x.fmt || num)(v), px, b + 14);
      }
      if (x.label) c.fillText(x.label, (l + r) / 2, p.H - 5);
      c.textAlign = 'left';
      if (y.label) c.fillText(y.label, l + 4, t >= 20 ? t - 8 : t + 12);  // above the plot area, or inside its corner
      c.restore();
    };
    p.line = (pts, {token = '--s1', width = 2, dash = null} = {}) => {
      const c = p.ctx;
      c.save();
      c.beginPath(); c.rect(m.l, m.t, iw(), ih()); c.clip();
      c.strokeStyle = css(token); c.lineWidth = width; c.lineJoin = c.lineCap = dash ? 'butt' : 'round';
      if (dash) c.setLineDash(dash);
      c.beginPath();
      let pen = false;
      for (const [x, y] of pts) {
        const px = p.X(x), py = p.Y(y);
        if (!Number.isFinite(px) || !Number.isFinite(py)) { pen = false; continue; }
        pen ? c.lineTo(px, py) : c.moveTo(px, py);
        pen = true;
      }
      c.stroke();
      c.restore();
    };
    p.mark = (x, y, opts) => mark(p.ctx, p.X(x), p.Y(y), opts);

    const pos = q => [q.px ?? p.X(q.x), q.py ?? (q.y === undefined ? m.t : p.Y(q.y))];
    function showTip() {
      const q = p.hover === null ? null : o.points()[p.hover], lines = q && o.tip ? [].concat(o.tip(q, p.hover)).filter(Boolean) : [];
      tip.hidden = !lines.length;
      if (!lines.length) return;
      tip.replaceChildren(...lines.map(tipLine));
      place(tip, canvas, ...pos(q), o.snap === 'x' && [m.t, p.H - m.b]);
    }
    p.setHover = i => {
      if (i === p.hover) return;
      p.hover = i;
      o.onHover?.(i);
      p.render();
      showTip();
    };
    if (o.points) {
      tip = el('div', {className: 'tooltip', hidden: true});
      canvas.after(tip);
      canvas.addEventListener('pointermove', e => {
        const {px, py} = p.at(e);
        let near = null, best = o.snap === 'x' ? Infinity : (o.radius ?? 12);
        o.points().forEach((q, i) => {
          const [qx, qy] = pos(q), d = o.snap === 'x' ? Math.abs(qx - px) : Math.hypot(qx - px, qy - py);
          if (d < best) { best = d; near = i; }
        });
        p.setHover(near);
      });
      canvas.addEventListener('pointerleave', () => p.setHover(null));
    }
    plots.add(p);
    return p;
  }

  async function sketch(canvas) {  // send any canvas as a sketch; resolves to the saved file name
    const res = await fetch('/sketch', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({board: name, png: canvas.toDataURL('image/png')}),
    });
    return res.ok ? (await res.json()).file : null;
  }

  function initSketchpad(pad) {
    const style = getComputedStyle(document.body), varColor = (v, fallback) => style.getPropertyValue(v).trim() || fallback;
    const colours = [style.color, varColor('--s1', '#2a78d6'), varColor('--s2', '#eb6834')];
    const canvas = document.createElement('canvas'), bar = document.createElement('div'), note = document.createElement('span');
    bar.className = 'sketchbar';
    note.className = 'sketchnote';
    const bg = style.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#ffffff' : style.backgroundColor;  // never a transparent PNG
    const strokes = [];  // kept as points, so Undo can redraw everything but the last stroke
    let ctx, colour = colours[0], current = null;
    const h = Number(pad.dataset.height) || 360;
    canvas.style.height = `${h}px`;  // set up front: changing it inside the observer below loops
    const observer = new ResizeObserver(() => {  // the bitmap is sized once, when the pad first has a width
      const w = pad.clientWidth, dpr = window.devicePixelRatio || 1;
      if (!w) return;
      observer.disconnect();
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr); ctx.lineCap = ctx.lineJoin = 'round';
      redraw();
    });
    observer.observe(pad);
    function paint(s, from = 1) {  // a one-point stroke is a dot; longer strokes are segments from `from` on
      const p = s.points;
      ctx.strokeStyle = ctx.fillStyle = s.colour;
      if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], Math.max(2.5, p[0][2]), 0, 2 * Math.PI); ctx.fill(); return; }
      for (let i = Math.max(1, from); i < p.length; i++) {
        ctx.lineWidth = p[i][2];
        ctx.beginPath(); ctx.moveTo(p[i - 1][0], p[i - 1][1]); ctx.lineTo(p[i][0], p[i][1]); ctx.stroke();
      }
    }
    function redraw() {
      if (!ctx) return;
      ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const s of strokes) paint(s);
    }
    function changed() { send.disabled = undo.disabled = !strokes.length; note.textContent = ''; }
    const at = e => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'pen' && e.pressure ? 1 + 4 * e.pressure : 2.5];
    };
    canvas.addEventListener('pointerdown', e => {
      if (!ctx) return;
      canvas.setPointerCapture(e.pointerId);
      current = {colour, points: [at(e)]};
      strokes.push(current);
      paint(current);  // a dot at once: a single click marks a point
      changed();
    });
    canvas.addEventListener('pointermove', e => {
      if (!current) return;
      const coalesced = e.getCoalescedEvents?.();  // can be empty (synthetic events), so fall back to e
      for (const ev of coalesced?.length ? coalesced : [e]) {
        current.points.push(at(ev));
        if (current.points.length === 2) redraw();  // the starting dot gives way to a line
        else paint(current, current.points.length - 1);
      }
    });
    const end = () => { current = null; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    const swatches = colours.map((c, i) => {
      const b = document.createElement('button');
      b.className = 'swatch'; b.style.background = c; b.title = ['ink', 'blue', 'orange'][i];
      b.setAttribute('aria-pressed', i === 0);
      b.addEventListener('click', () => { colour = c; for (const o of swatches) o.setAttribute('aria-pressed', o === b); });
      return b;
    });
    const button = (text, onClick) => { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', onClick); return b; };
    const undoLast = () => { strokes.pop(); redraw(); changed(); };
    const undo = button('Undo', undoLast), clear = button('Clear', () => { strokes.length = 0; redraw(); changed(); });
    undo.title = 'Undo the last stroke (⌘Z)';
    const send = button('Send to Claude', async () => {
      if (window.socraticDemo) { note.textContent = 'A demo: in a session, the sketch goes to Claude.'; return; }  // canvas/demo.py
      send.disabled = true;
      const file = await sketch(canvas).catch(() => null);
      note.textContent = file ? `Sent ✓. Say what it shows in ${wordsIn === 'chat' ? `the chat ${beside ? 'to the right' : 'below'}` : 'the terminal'}.` : 'Sending failed; try again.';
      if (!file) send.disabled = false;
    });
    send.className = 'primary';
    send.disabled = undo.disabled = true;
    document.addEventListener('keydown', e => {  // ⌘Z / Ctrl+Z undoes the last stroke
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && strokes.length) { e.preventDefault(); undoLast(); }
    });
    bar.append(...swatches, undo, clear, send, note);
    pad.append(bar, canvas);  // controls above the pad, so Send is visible without scrolling
  }

  // A slider readout never shrinks: it keeps the widest width its text has needed (see the style above). A board
  // that knows its widest value can set the readout's min-width itself, and then the slider never moves at all.
  function steadyReadouts() {
    const widen = b => {
      const r = document.createRange(); r.selectNodeContents(b);
      const w = Math.ceil(r.getBoundingClientRect().width);
      if (w > (parseFloat(getComputedStyle(b).minWidth) || 0)) b.style.minWidth = w + 'px';  // computed: a board's own ch or em counts
    };
    // input.labels: a slider inside its <label>, or beside a <label for=…>. Only the first was found before, so a
    // Lassen Q2 readout (label for=, 2026-12-13) stayed inline, its min-width ignored, and the slider jumped again.
    document.querySelectorAll('input[type=range]').forEach(input => {
      for (const b of [...input.labels].flatMap(l => [...l.querySelectorAll(':scope > b, :scope > output')])) {
        Object.assign(b.style, {display: 'inline-block', fontVariantNumeric: 'tabular-nums', textAlign: 'right'});
        widen(b);
        new MutationObserver(() => widen(b)).observe(b, {childList: true, characterData: true, subtree: true});
        b.closest('section.step')?.addEventListener('reveal', () => requestAnimationFrame(() => widen(b)));
      }
    });
  }

  // Graphics hold still while the learner works a control. A readout between the sliders and the figures wrapped to
  // one line more or fewer as a slider moved, and every figure below it jumped up and down (2026-11-22:
  // "quite distracting"). So a text the board rewrites (.readout, .legend, a figcaption, or
  // anything marked data-steady) never shrinks: it keeps the tallest height its text has needed at this width, and
  // moves what lies below it at most once, never back and forth. Only a reserved height stops that first move:
  // style="min-height: 3lh" for the longest text, or the readout placed below the figures.
  const steadySel = '.readout, .legend, figcaption, [data-steady]', held = new WeakMap();
  function holdHeight(e) {
    if (!e.getClientRects().length) return;  // hidden: measured when its step appears
    const h = e.getBoundingClientRect().height, s = held.get(e) || {orig: e.style.minHeight, h: 0};
    held.set(e, s);
    if (h <= s.h + 0.5) return;
    s.h = h;
    const cs = getComputedStyle(e), edges = cs.boxSizing === 'border-box' ? 0
      : ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((t, k) => t + parseFloat(cs[k]), 0);
    e.style.minHeight = (h - edges) + 'px';
  }
  function steadyHeights() {
    const all = () => document.querySelectorAll(steadySel);
    all().forEach(holdHeight);
    new MutationObserver(ms => {
      const seen = new Set();
      for (const m of ms) {
        const e = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest(steadySel);
        if (e && !seen.has(e)) { seen.add(e); holdHeight(e); }
      }
    }).observe(document.body, {childList: true, characterData: true, subtree: true});
    document.addEventListener('reveal', e => requestAnimationFrame(() => e.target.querySelectorAll(steadySel).forEach(holdHeight)), true);
    let width = innerWidth;
    addEventListener('resize', () => {  // a new width wraps every text anew: let go, and measure again
      if (innerWidth === width) return;
      width = innerWidth;
      all().forEach(e => { const s = held.get(e); if (s) { e.style.minHeight = s.orig; s.h = 0; } });
      all().forEach(holdHeight);
    });
  }

  // The lint for it: a control that moves a figure, or itself, logs an `error` naming what changed height. A board's
  // own controls count (sliders, toggles, selects, its buttons); a commitment, a hint or Next may reveal things.
  const layoutErrors = [];
  const describe = e => e.id ? '#' + e.id : e.tagName.toLowerCase() + [...e.classList].map(c => '.' + c).join('');
  const control = t => t.closest?.('input, select, button') &&
    !t.closest('div.predict, div.showme, ol.beliefs, .beliefs-done, div.recall, div.sketchpad, details.hint, [data-next], .board-end, .thread');
  function steadyLint() {
    const reported = new Set();
    const watch = ev => {
      if (replaying) return;  // a replayed commitment is not a control the learner worked
      const c = ev.target.closest?.('input, select, button');
      const step = c?.closest('section.step.shown');
      if (!step || !control(ev.target) || layoutErrors.length >= 8) return;
      const top = a => a.getBoundingClientRect().top - step.getBoundingClientRect().top;
      const anchors = [c, ...step.querySelectorAll('figure, canvas, svg')], kids = [...step.children];
      const before = anchors.map(top), heights = kids.map(k => k.getBoundingClientRect().height);
      requestAnimationFrame(() => {
        const worst = Math.max(...anchors.map((a, i) => Math.abs(top(a) - before[i])));
        if (!(worst >= 1)) return;
        const grew = kids.filter((k, i) => Math.abs(k.getBoundingClientRect().height - heights[i]) >= 1).map(describe);
        const message = `layout: ${ev.type} on ${describe(c)} moved a figure by ${Math.round(worst)} px; changed height: `
          + `${grew.join(', ') || 'none found'}. Reserve the longest text's height (min-height: 3lh), or move it below the figures`;
        const key = describe(c) + ' ' + grew.join();
        if (reported.has(key)) return;
        reported.add(key);
        layoutErrors.push(message);
        send('error', {message});
      });
    };
    for (const type of ['input', 'change', 'click']) document.addEventListener(type, watch, true);
  }

  // board.selftest(): for a builder's headless test (`await board.selftest()` in an eval). Reveals every step, then
  // works each board control: every button, checkbox and select option in turn, and after each one every slider from
  // end to end, so the layout lint sees each state. Resolves with the layout errors found, also logged as `error`s.
  async function selftest() {
    while (steps().some(s => !s.classList.contains('shown'))) next();
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise(r => setTimeout(r, 500));  // the charts of the steps just shown size themselves first
    const mine = sel => [...document.querySelectorAll(`section.step ${sel}`)].filter(control);
    const fire = (e, type) => e.dispatchEvent(new Event(type, {bubbles: true}));
    const sweep = async () => {
      for (const s of mine('input[type=range]')) {
        const lo = +s.min || 0, hi = s.max === '' ? 100 : +s.max, v0 = s.value;
        for (let i = 0; i <= 40; i++) { s.value = lo + (hi - lo) * i / 40; fire(s, 'input'); await frame(); }
        s.value = v0; fire(s, 'input'); fire(s, 'change'); await frame();
      }
    };
    await sweep();
    for (const b of mine('button')) { b.click(); await frame(); await sweep(); }
    for (const c of mine('input[type=checkbox], input[type=radio]')) { c.click(); await frame(); await sweep(); }
    for (const sel of mine('select')) {
      for (const o of sel.options) { sel.value = o.value; fire(sel, 'input'); fire(sel, 'change'); await frame(); await sweep(); }
    }
    return layoutErrors.slice();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initComponents(document);
    document.querySelectorAll('section.step[data-where="terminal"]').forEach(initTerminal);
    const last = steps().at(-1);
    last ? last.after(ending) : (document.querySelector('main') || document.body).append(ending);
    initThreads();
    steps()[0]?.classList.add('shown');
    focus();
    if (parent !== window) parent.postMessage({canvas: 'hello'}, location.origin);  // the viewer answers with a state
    startHints(document, revealedAt(1));
    document.querySelectorAll('div.sketchpad').forEach(initSketchpad);
    document.querySelectorAll('.legend [data-key]').forEach(s => s.prepend(key(s.dataset.key)));
    steadyReadouts();
    steadyHeights();
    steadyLint();
    lint();
  });
  // On window, so it runs after every DOMContentLoaded handler on the document, the board's own (its layout, its
  // `commit` listeners) included: the event reaches window last.
  addEventListener('DOMContentLoaded', replay);
  document.addEventListener('click', e => {
    const b = e.target.closest?.('button[data-next]');
    if (b && !b.disabled) { b.disabled = true; next(); }
  });

  window.board = {name, send, tally, next, mount, sketch, rng, css, fit, plot, mark, table, text, num, selftest, past,
                  get restoring() { return replaying; }};
})();
