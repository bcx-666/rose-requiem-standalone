const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {portraits, createPortraits, textPages} = require('../study/room-sanctuary/story-stage.js');
const {hotspots} = require('../study/room-sanctuary/navigation.js');
const read = file => readFileSync(path.join(__dirname, '../study', file), 'utf8');

function face(src, visible) {
  const classes = new Set(visible ? ['is-current'] : []);
  return {src, classes, classList: {add: name => classes.add(name), remove: name => classes.delete(name)}};
}
const base = 'http://localhost/study/assets/character-restricted/portraits/' + portraits.neutral;
test('all four moods use the same portrait geometry, cache successful edits, and restore neutral for unavailable art', async () => {
  const layers = [face(base, true), face('', false)];
  const calls = [];
  const setMood = createPortraits(layers, async url => { calls.push(url); return !url.endsWith(portraits.sleepy); });
  const visible = () => {
    const current = layers.filter(layer => layer.classes.has('is-current'));
    assert.equal(current.length, 1);
    return current[0].src;
  };
  for (const mood of ['neutral','gentle','curious','gentle','sleepy','sleepy','unknown']) {
    await setMood(mood);
    assert.equal(visible(), new URL(portraits[mood === 'sleepy' || mood === 'unknown' ? 'neutral' : mood], base).href);
  }
  assert.equal(calls.length, 3);
  const html = read('index.html');
  assert.match(html, /id="room-portrait-stack"[\s\S]+?id="room-portrait" class="room-face is-current"[\s\S]+?id="room-mood-portrait" class="room-face"/);
  assert.match(read('room-sanctuary/room-sanctuary.css'), /\.room-face\s*\{[^}]*transition: opacity 260ms/);
});
test('a pending expression cannot replace a newer selection or reappear after story exit', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const layers = [face(base, true), face('', false)];
  const setMood = createPortraits(layers, url => url.endsWith(portraits.curious) ? wait : Promise.resolve(true));
  const pending = setMood('curious');
  await setMood('gentle');
  await setMood('neutral');
  release(true);
  await pending;
  assert.deepEqual(layers.filter(layer => layer.classes.has('is-current')).map(layer => layer.src), [base]);
});
test('long narration breaks into V6 pages without losing words, punctuation or multi-unit characters', () => {
  const text = '信纸上的墨色尚浅，雪落到窗沿上。'.repeat(13) + '𠮷';
  const pages = textPages(text);
  assert.ok(pages.length > 1);
  assert.equal(pages.join(''), text);
  assert.ok(pages.every(page => Array.from(page).length <= 48));
});

test('story rain follows the ambient switch and restores the room rain level on exit', () => {
  const levels = [];
  let loops = 0;
  function node() { return {connect(next) { return next; }, disconnect() {}}; }
  class AudioContext {
    constructor() { this.sampleRate = 10; this.state = 'running'; this.currentTime = 0; this.destination = node(); }
    createGain() { return {...node(), gain:{setTargetAtTime(value) { levels.push(value); }}}; }
    createBuffer() { return {getChannelData: () => new Float32Array(40)}; }
    createBufferSource() { return {...node(), start() { loops++; }, stop() { loops--; }}; }
    createBiquadFilter() { return {...node(), frequency:{}}; }
  }
  const window = {AudioContext};
  vm.runInNewContext(read('room-sanctuary/audio.js'), {window, navigator:{userActivation:{hasBeenActive:true}}});
  const sound = window.RoseRoomAudio.create();
  sound.setActive(true);
  sound.unlock();
  sound.setStoryRain(true);
  assert.equal(loops, 0);
  sound.setRain(true);
  assert.equal(loops, 1);
  const raised = levels.at(-1);
  sound.setStoryRain(false);
  assert.ok(levels.at(-1) > 0 && levels.at(-1) < raised);
  sound.setRain(false);
  assert.equal(loops, 0);
  assert.equal(levels.at(-1), 0);
});

function contains(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
test('the high-backed chair, clockwork box and hearth have distinct clickable painting regions', () => {
  for (const [x,y,id] of [[1143,340,'fireside-chair'], [1130,443,'fireside-chair'],
    [1018,201,'fireplace'], [988,338,'fireplace'], [1321,284,'desk'], [1540,221,'bookshelf']]) {
    assert.deepEqual(hotspots.filter(h => contains(h.outline,x,y)).map(h => h.id), [id]);
  }
});
test('returning focus supports mouse and keyboard modalities and both story doorways are wired', () => {
  const css = read('room-sanctuary/room-sanctuary.css');
  const js = read('room-sanctuary/room-sanctuary.js');
  assert.match(css, /#rose-stage:focus:not\(:focus-visible\)[^{]*\{\s*outline: none/);
  assert.match(css, /#rose-stage:focus-visible\s*\{\s*outline: none;\s*box-shadow: inset/);
  assert.match(js, /'pointerdown', [^\n]*classList\.add\('room-pointer-focus'\)/);
  assert.match(js, /'keydown', [^\n]*classList\.remove\('room-pointer-focus'\)/);
  assert.match(js, /case 'desk':\s*case 'bookshelf':\s*story\.shelf\(\)/);
  assert.match(js, /case 'fireside-chair':\s*story\.setup\(\)/);
  const html = read('index.html');
  for (const module of ['story-data','story-services','story-stage','story-library','story']) {
    assert.ok(html.indexOf('room-sanctuary/' + module + '.js" defer') > 0);
    assert.ok(html.indexOf('room-sanctuary/' + module + '.js" defer') < html.indexOf('room-sanctuary/room-sanctuary.js" defer'));
  }
});
