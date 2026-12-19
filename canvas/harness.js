// Open a board headless with no canvas server. Playwright answers every request the server would, from disk and
// inside this process: nothing listens on a port and nothing reaches the network, so a board is tested inside Claude
// Code's sandbox, where localhost is out of reach, and a test's clicks can never land in a learner's events.jsonl
// (they did once, 2026-11-25). Used by bin/socratic-selftest; a `--run` script gets the page opened here.
//
//   const {openBoard} = require('<root>/canvas/harness.js');
//   const b = await openBoard('/…/qa/boards/004-x.html', {width: 800, past: events});
//   past          optional: events as `b.events` holds them, served with the board as the canvas serves a board's
//                 own events from events.jsonl, so the board opens as loaded again (a reload) and replays them
//   b.page        a Playwright page showing the board at the path the live canvas would give it
//   b.events      what the board logged ({t, board, type, data}), as events.jsonl would have it
//   b.problems()  {pageErrors, boardErrors, unrouted}: uncaught errors, `error` events, requests off the canvas
//   await b.close();
//
// The session is the board's folder's parent (boards/ or queued/), so ../assets/ resolves as it will live.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), {execFileSync} = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'http://127.0.0.1:8643';  // any origin would do: nothing listens there, every request is answered here
const SETUP = `run ${path.join(ROOT, 'bin', 'socratic-setup')} once, outside the sandbox (it downloads)`;

class SetupError extends Error {}

// `socratic-canvas start` begins socratic-setup in the background when the browser is missing (a first session), so a
// board test that comes before the download is done waits for it rather than failing: Q2's build once stalled on it
// (2026-12-19). .setup.running exists while it runs; the log's last line is `socratic-setup exit N`.
const HOME = process.env.SOCRATIC_HOME || path.join(os.homedir(), 'socratic-sessions');
const SETUP_RUNNING = path.join(HOME, '.setup.running'), SETUP_LOG = path.join(HOME, '.setup.log');
const SETUP_WAIT_MS = 5 * 60_000, SETUP_STALE_MS = 30 * 60_000;  // a marker older than that is from a dead download

function setupRunning() {
  const s = fs.statSync(SETUP_RUNNING, {throwIfNoEntry: false});
  return !!s && Date.now() - s.mtimeMs < SETUP_STALE_MS;
}

// Resolves once no background setup is running, or after SETUP_WAIT_MS; once per process, so it says so once.
let settling;
function setupSettled() {
  return settling ??= (async () => {
    if (!setupRunning()) return;
    console.error(`waiting for the board test's browser, which the canvas is downloading (log: ${SETUP_LOG})`);
    for (const end = Date.now() + SETUP_WAIT_MS; setupRunning() && Date.now() < end;)
      await new Promise(r => setTimeout(r, 2000));
  })();
}

function setupError(what) {
  if (setupRunning())
    return new SetupError(`${what} is not installed yet: the canvas's download of it is still running after ` +
                          `${SETUP_WAIT_MS / 60_000} minutes (log: ${SETUP_LOG}); try again when it is done`);
  let exit = null;
  try { exit = fs.readFileSync(SETUP_LOG, 'utf8').match(/socratic-setup exit (\d+)\s*$/)?.[1]; } catch {}
  if (exit && exit !== '0')
    return new SetupError(`${what} is not installed: the download the canvas started failed (see ${SETUP_LOG}); ${SETUP}`);
  return new SetupError(`${what} is not installed: ${SETUP}`);
}

// The pinned Playwright in the plugin's own node_modules: Claude Code runs `npm install` there when the plugin is
// installed or updated (package.json and its lockfile); in a checkout, socratic-setup does.
function playwright() {
  try { return require(require.resolve('playwright', {paths: [ROOT]})); }
  catch { throw setupError('Playwright'); }
}

// Playwright's headless shell, in one process. In the macOS sandbox a full Chrome cannot make its profile's Unix
// socket (ProcessSingleton), and the headless shell's child processes cannot meet: the sandbox refuses the Mach
// service they meet through (bootstrap_check_in: Permission denied). One process needs neither (2026-12-07). The
// cost: one page per browser, since a second page closes it, so every board gets a browser of its own.
async function launch() {
  await setupSettled();
  try { return await playwright().chromium.launch({args: ['--single-process']}); }
  catch (e) {
    if (e instanceof SetupError || !/Executable doesn't exist/.test(e.message)) throw e;
    throw setupError("Playwright's headless Chromium");
  }
}

// The board as the server serves it: one rule for injecting board.js, the server's own, and with `past`, the server's
// own rule for picking the board's events out of events.jsonl.
function render(file, past) {
  const args = ['-I', path.join(ROOT, 'canvas', 'server.py'), '--render', file];
  if (!past) return execFileSync('python3', args, {stdio: 'pipe'});
  return execFileSync('python3', [...args, '--events', '-'],
                      {input: past.map(e => JSON.stringify(e)).join('\n'), stdio: 'pipe'});
}

const isFile = f => !!fs.statSync(f, {throwIfNoEntry: false})?.isFile();

async function openBoard(file, {width = 800, height = 900, session, past} = {}) {
  file = path.resolve(file);
  if (!isFile(file)) throw new Error(`no board at ${file}`);
  session = path.resolve(session || path.dirname(path.dirname(file)));
  const name = path.basename(file), boards = path.join(session, 'boards');
  const events = [], pageErrors = [], unrouted = [];
  const log = event => events.push({t: new Date().toISOString(), ...event});

  // A request the handler cannot serve gets a 500, which board.js logs as a failed load, never a crash here.
  const answer = route => serve(route).catch(e => { pageErrors.push(`serving ${route.request().url()}: ${e.message}`);
                                                    return route.fulfill({status: 500}).catch(() => {}); });

  async function serve(route) {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== ORIGIN) { unrouted.push(url.href); return route.abort(); }
    const p = decodeURIComponent(url.pathname);
    if (req.method() === 'POST') {
      if (p !== '/event' && p !== '/sketch') return route.fulfill({status: 404});
      let event;
      try { event = JSON.parse(req.postData() || ''); } catch { return route.fulfill({status: 400}); }
      if (p === '/event') { log(event); return route.fulfill({status: 204}); }
      // The server saves the PNG to sketches/ and answers with the file name; a test keeps neither.
      const data = {file: `sketches/${path.parse(String(event.board || 'board')).name}-selftest.png`};
      log({board: event.board, type: 'sketch', data});
      return route.fulfill({json: data});
    }
    if (p === '/board.js') return route.fulfill({path: path.join(ROOT, 'canvas', 'board.js')});
    if (!p.startsWith('/s/')) return route.fulfill({status: 404});
    if (p === `/s/boards/${name}`) return route.fulfill({body: render(file, past), contentType: 'text/html; charset=utf-8'});
    const target = path.resolve(session, p.slice(3));
    if (!target.startsWith(session + path.sep) || !isFile(target)) return route.fulfill({status: 404});
    if (path.dirname(target) === boards && target.endsWith('.html'))
      return route.fulfill({body: render(target), contentType: 'text/html; charset=utf-8'});
    return route.fulfill({path: target});
  }

  const browser = await launch();
  try {
    const page = await browser.newPage({viewport: {width, height}});
    page.on('pageerror', e => pageErrors.push(String(e)));
    await page.route('**/*', answer);
    await page.goto(`${ORIGIN}/s/boards/${encodeURIComponent(name)}`);
    await page.waitForTimeout(400);  // the charts size themselves first
    const problems = () => ({
      pageErrors: [...pageErrors],
      boardErrors: events.filter(e => e.type === 'error').map(e => e.data?.message ?? JSON.stringify(e.data)),
      unrouted: [...unrouted],
    });
    return {page, events, problems, close: () => browser.close()};
  } catch (e) {
    await browser.close();
    throw e;
  }
}

// A learner, in the page: commits every component as it comes into view, in order, revealing steps the way the board
// does (a lock-in, a [data-next], or board.next() when nothing else would). A predict gets a
// wrong option where there is one (so a ✗ shows), a Show me a miss and then the hit, the warm-up mixed answers, a
// recall a written answer saying "fairly sure", sent with Enter and scored Partly (its first idea unit ticked, if it
// lists them).
async function walk() {
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const visible = e => !e.closest('section.step:not(.shown), [hidden]');
  const done = new Set();
  for (let guard = 0; guard < 200; guard++) {
    const c = [...document.querySelectorAll('div.predict, div.showme, ol.beliefs, div.recall')].find(c => !done.has(c) && visible(c));
    if (c) {
      done.add(c);
      if (c.matches('div.recall')) {
        const t = c.querySelector('textarea');
        t.value = 'What I recall, written. Fairly sure.';
        t.dispatchEvent(new Event('input', {bubbles: true}));
        t.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        const ticks = c.querySelectorAll('button.unit');  // idea units: the first one ticked, then Done (Partly)
        if (ticks.length) { ticks[0].click(); c.querySelector(':scope > .choices > button.primary').click(); }
        else c.querySelector('[aria-label="How your answer compared"]').children[1].click();
      } else if (c.matches('div.predict')) {
        const [options, sure] = c.querySelectorAll(':scope > .choices');
        ([...options.children].find(b => !b.hasAttribute('data-correct')) || options.children[0])?.click();
        sure.children[1].click();
        c.querySelector(':scope > button.primary').click();
      } else if (c.matches('div.showme')) {
        const options = [...c.querySelector(':scope > .choices').children];
        options.find(b => !b.hasAttribute('data-correct'))?.click();
        await frame();
        options.find(b => b.hasAttribute('data-correct') && !b.disabled)?.click();
      } else {
        c.querySelectorAll(':scope > li').forEach((li, i) => {
          const [tf, sure] = li.querySelectorAll('.choices');
          tf.children[i % 2].click();
          sure.children[i % 3].click();
        });
        c.nextElementSibling?.nextElementSibling?.querySelector('button.primary')?.click();
      }
      await frame();
      continue;
    }
    const button = [...document.querySelectorAll('section.step.shown [data-next]')].find(b => !b.disabled && visible(b));
    if (button) button.click();
    else if (document.querySelector('section.step:not(.shown)')) board.next();
    else break;
    await frame();
  }
}

// What a learner sees of their commitments: the steps shown, each component's buttons (text, ✓ ✗, * pressed,
// + still pressable) and its text, the verdicts, the [data-next] buttons on screen used or not.
function snapshot() {
  const text = e => e.innerText.replace(/\s+/g, ' ').trim();
  const visible = e => !e.closest('section.step:not(.shown), [hidden]');
  const buttons = es => es.flatMap(e => [...e.querySelectorAll('button')]).map(b =>
    b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '') + (b.disabled ? '' : '+')).join(' | ');
  const out = {
    steps: [...document.querySelectorAll('section.step')].map(s => (s.classList.contains('shown') ? '1' : '0')).join(''),
    ending: String(!document.querySelector('.board-end').hidden),
    verdicts: [...document.querySelectorAll('p.verdict')].map(text).join(' / '),
    asks: [...document.querySelectorAll('p.ask')].map(p => (p.hidden ? 'hidden' : 'shown')).join(' '),
    next: [...document.querySelectorAll('[data-next]')].filter(visible).map(b => (b.disabled ? 'used' : 'open')).join(' '),
  };
  document.querySelectorAll('div.predict, div.showme, ol.beliefs, div.recall').forEach((c, i) => {
    const parts = c.matches('ol.beliefs') ? [c, c.nextElementSibling, c.nextElementSibling?.nextElementSibling].filter(Boolean) : [c];
    const written = c.querySelector('textarea');  // a recall's answer: a textarea's value is not in its innerText
    out[`${c.matches('ol') ? 'beliefs' : c.matches('.recall') ? 'recall' : c.matches('.predict') ? 'predict' : 'showme'} ${c.dataset.id ?? i}`] =
      `${buttons(parts)} :: ${parts.filter(e => !e.hidden).map(text).join(' / ')}`
      + (written ? ` :: wrote "${written.value}"${written.readOnly ? ' (read-only)' : ''}` : '');
  });
  return out;
}

// Does the board come back as the learner left it? A learner commits everything on it (walk), then the board is
// opened again with those events, as the canvas serves a board loaded again (a reload, an edit, a resumed session).
// The two must look the same, and the replay must log nothing (its events are in events.jsonl already). Returns the
// differences, empty when it does.
async function restoreCheck(file, {width = 800} = {}) {
  const out = [], errorsOf = b => { const p = b.problems(); return [...p.pageErrors, ...p.boardErrors.filter(m => !/^layout: /.test(m))]; };
  const first = await openBoard(file, {width});
  let before, events, onLoad;
  try {
    onLoad = first.events.filter(e => e.type !== 'error').length;
    await first.page.evaluate(walk);
    before = await first.page.evaluate(snapshot);
    events = first.events.filter(e => e.type !== 'error');
    out.push(...errorsOf(first).map(m => `while answering: ${m}`));
  } finally {
    await first.close();
  }
  const again = await openBoard(file, {width, past: events});
  try {
    const after = await again.page.evaluate(snapshot);
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (before[k] !== after[k]) out.push(`${k}: answered "${before[k]}", loaded again "${after[k]}"`);
    }
    const logged = again.events.filter(e => e.type !== 'error');
    if (logged.length > onLoad) out.push(`loaded again, it logged ${logged.slice(onLoad).map(e => e.type).join(', ')}`);
    out.push(...errorsOf(again).map(m => `loaded again: ${m}`));
  } finally {
    await again.close();
  }
  return out;
}

module.exports = {openBoard, restoreCheck, setupSettled, SetupError, ROOT};
