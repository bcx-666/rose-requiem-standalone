const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { Pulse } = require('../clock-cover/mechanism.js');
const source = fs.readFileSync(path.join(__dirname, '../clock-cover/cover.js'), 'utf8');

// Exercise the real clock loop with controlled wall/animation time; palette math has separate tests.
function clockFixture(initial, reduced = false) {
  let wall = initial, stamp = 0, nextFrame = null, nextTimer = 1;
  const timers = new Map();
  const element = () => {
    const classes = new Set(), listeners = new Map(), attrs = {};
    return {
      style: { setProperty(k, v) { this[k] = v; } }, dataset: {}, clientWidth: 800, hidden: false,
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle(c, on) { on ? classes.add(c) : classes.delete(c); } },
      getAttribute: k => attrs[k] ?? null, setAttribute(k, v) { attrs[k] = String(v); }, removeAttribute(k) { delete attrs[k]; },
      addEventListener(k, fn) { if (!listeners.has(k)) listeners.set(k, []); listeners.get(k).push(fn); },
      emit(k, event = {}) { for (const fn of listeners.get(k) ?? []) fn(event); },
      focus() {}, getScreenCTM() { return { inverse: () => ({}) }; }
    };
  };
  const ids = Object.fromEntries(['paper-clock', 'clock-object', 'paper-dust', 'open-letter', 'letter-note', 'close-letter', 'wake-mechanism', 'clockwork-status'].map(id => [id, element()]));
  const root = element(), scene = element(), entry = element(), reflection = element(), light = element(), face = element();
  root.dataset.theme = 'day'; ids['letter-note'].hidden = true;
  const gears = [1, 66 / 54, 66 / 42].map((ratio, i) => Object.assign(element(), { dataset: { ratio, direction: i === 1 ? -1 : 1 } }));
  ids['paper-clock'].querySelectorAll = () => gears;
  ids['paper-clock'].querySelector = s => ({ '.clock-face': face, '.dial-reflection': reflection, '.hour-mark-light': light })[s];
  ids['paper-dust'].getContext = () => null;
  const document = Object.assign(element(), { documentElement: root, hidden: false, fonts: { ready: Promise.resolve() }, getElementById: id => ids[id], querySelector: s => s === '.clock-scene' ? scene : entry });
  const motion = Object.assign(element(), { matches: reduced });
  const pointer = Object.assign(element(), { matches: true });
  let suspensions = 0;
  const window = Object.assign(element(), {
    PaperClockMechanism: { Pulse },
    PaperClockTheme: { create: () => ({ dustColor: '82,123,145', update() {}, suspend() { suspensions++; }, setReducedMotion() {} }) }
  });
  class FakeDate extends Date { constructor(...args) { super(...(args.length ? args : [wall])); } static now() { return wall; } }
  class Point { constructor(x, y) { this.x = x; this.y = y; } matrixTransform() { return this; } }
  vm.runInNewContext(source, {
    window, document, Date: FakeDate, performance: { now: () => stamp }, DOMPoint: Point, Intl, Math, Number, Array,
    innerWidth: 1280, innerHeight: 720, matchMedia: q => q.includes('reduced-motion') ? motion : pointer,
    requestAnimationFrame: fn => (nextFrame = fn, 1), cancelAnimationFrame: () => { nextFrame = null; },
    setTimeout: (fn, delay) => { const id = nextTimer++; timers.set(id, { fn, due: stamp + delay }); return id; },
    clearTimeout: id => timers.delete(id), location: { href: '' }
  });
  return {
    ids, gears, light, document, motion, window, root,
    get suspensions() { return suspensions; },
    wake() { ids['wake-mechanism'].emit('click'); },
    step(ms) {
      wall += ms; stamp += ms;
      const fn = nextFrame; nextFrame = null; if (fn) fn(stamp);
      for (const [id, timer] of [...timers]) if (timer.due <= stamp && timers.has(id)) { timers.delete(id); timer.fn(); }
    }
  };
}
const local = (h, m, s, ms = 0) => new Date(2026, 10, 9, h, m, s, ms).getTime();

test('touching the mechanism accelerates gears while hands retain actual time', () => {
  const f = clockFixture(local(10, 15, 0));
  f.wake(); f.step(1800);
  assert.equal(f.ids['clock-object'].classList.contains('is-hour-mark'), true);
  assert.equal(Number(f.light.style.opacity), .28);
  assert.ok(Math.abs(parseFloat(f.ids['paper-clock'].style['--second-angle']) - 10.8) < .001);
  assert.equal(f.ids['wake-mechanism'].getAttribute('aria-disabled'), 'true');
  f.step(1800);
  assert.equal(f.ids['clock-object'].classList.contains('is-hour-mark'), false);
  assert.equal(Number(f.light.style.opacity), 0);
  f.step(600);
  assert.equal(f.ids['wake-mechanism'].getAttribute('aria-disabled'), 'false');
});

test('a manual response spanning the hour is not restarted by the live hour event', () => {
  const f = clockFixture(local(11, 59, 59, 800));
  f.wake(); f.step(300); f.step(3300);
  assert.equal(f.ids['clock-object'].classList.contains('is-hour-mark'), false);
  const untouched = clockFixture(local(11, 59, 59, 800));
  untouched.step(300);
  assert.equal(untouched.ids['clock-object'].classList.contains('is-hour-mark'), true);
});

test('hiding the page cancels the response, freezes light and resumes quietly', () => {
  const f = clockFixture(local(11, 59, 59, 800));
  f.wake(); f.step(100);
  f.document.hidden = true; f.document.emit('visibilitychange'); f.step(10000);
  assert.equal(f.ids['clock-object'].classList.contains('is-hour-mark'), false);
  assert.ok(f.suspensions > 0);
  f.document.hidden = false; f.document.emit('visibilitychange');
  assert.equal(f.ids['clock-object'].classList.contains('is-hour-mark'), false);
  assert.equal(f.ids['wake-mechanism'].getAttribute('aria-disabled'), 'false');
});

test('reduced-motion manual feedback clears without waiting for the one-second hand update', () => {
  const f = clockFixture(local(10, 15, 0), true);
  f.wake();
  assert.equal(f.ids['wake-mechanism'].classList.contains('is-feedback'), true);
  assert.equal(Number(f.light.style.opacity), 0);
  f.step(240);
  assert.equal(f.ids['wake-mechanism'].classList.contains('is-feedback'), false);
  f.step(430);
  assert.equal(f.ids['wake-mechanism'].getAttribute('aria-disabled'), 'false');
  assert.equal(f.gears[0].style['--gear-angle'], undefined);
});
