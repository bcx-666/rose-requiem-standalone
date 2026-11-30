const {test} = require('node:test');
const assert = require('node:assert/strict');
const {existsSync, readFileSync, statSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const studyDir = path.join(__dirname, '../study');
const read = name => readFileSync(path.join(studyDir, 'room-sanctuary', name), 'utf8');

function library(window, extras = {}) {
  vm.runInNewContext(read('audio.js'), {window, navigator:{}, ...extras});
  return window.RoseRoomAudio;
}
function store() {
  const data = new Map();
  return {getItem: k => data.get(k), setItem: (k, value) => data.set(k, value)};
}

test('all four records reference valid cover and mp3 assets and restore saved state', () => {
  const localStorage = store();
  const audio = library({localStorage});
  const engine = audio.create();
  assert.equal(audio.tracks.map(track => track.id).join(','), 'rain,hearth,moon,rose');
  const sources = new Set();
  for (const {id, title, description, cover, src} of audio.tracks) {
    assert.ok(title && description);
    assert.ok(existsSync(path.join(studyDir, 'assets/room/props', cover)), cover);
    const audioPath = path.join(studyDir, src);
    assert.ok(existsSync(audioPath), src);
    assert.ok(statSync(audioPath).size > 1000000, src);
    sources.add(src);
    engine.setTrack(id);
    assert.equal(engine.state.track, id);
  }
  assert.equal(sources.size, 4);
  engine.setVinylCrackle(true);
  engine.setTrack('missing');
  const restored = audio.create().state;
  assert.equal(restored.track, 'rose');
  assert.equal(restored.vinylCrackle, true);
  assert.equal(restored.playing, false);
  localStorage.setItem('rose_requiem_room_v1/gramophone', 'invalid json');
  assert.equal(audio.create().state.track, 'rain');
});

test('gramophone playback drives loop, track swaps, volume/mute, vinyl crackle, and foley independently', () => {
  const nodes = [];
  const players = [];
  const timers = new Set();
  const param = () => ({setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    cancelScheduledValues() {}, setTargetAtTime() {}});
  function node(type) {
    const n = {type, connections:[], connect(to) { n.connections.push(to); return to; }, disconnect() {}};
    nodes.push(n);
    return n;
  }
  let context;
  class AudioContext {
    constructor() {
      this.sampleRate = 200;
      this.state = 'running';
      this.currentTime = 0;
      this.destination = node('speakers');
      context = this;
    }
    createGain() { return Object.assign(node('gain'), {gain:param()}); }
    createOscillator() {
      return Object.assign(node('osc'), {frequency:{}, start() { this.sounded = true; }, stop(t) { this.until = t; }});
    }
    createBuffer(channels, length) {
      const samples = Array.from({length:channels}, () => new Float32Array(length));
      return {getChannelData: i => samples[i]};
    }
    createBiquadFilter() { return Object.assign(node('filter'), {frequency:{}}); }
    createBufferSource() {
      return Object.assign(node('noise'), {
        set buffer(value) { assert.equal(this.samples, undefined); this.samples = value; },
        start() { this.sounded = true; }, stop(t) { this.until = t; }
      });
    }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
  }
  class FakeAudio {
    constructor() {
      this.src = '';
      this.loop = false;
      this.paused = true;
      this.muted = false;
      this.volume = 1;
      this.plays = 0;
      this.pauses = 0;
      players.push(this);
    }
    play() { this.paused = false; this.plays++; return Promise.resolve(); }
    pause() { this.paused = true; this.pauses++; }
  }
  const sound = library({Audio: FakeAudio, AudioContext, localStorage:store(),
    setInterval(fn) { timers.add(fn); return fn; }, clearInterval(fn) { timers.delete(fn); }}).create();
  const player = players[0];
  assert.ok(player && player.loop === true);
  sound.setActive(true);
  sound.unlock();
  assert.equal(player.src, 'assets/room/audio/black_rose_funeral_waltz.mp3');
  assert.equal(player.paused, true);

  sound.setMusic(true);
  assert.equal(player.paused, false);
  assert.equal(player.plays, 1);
  assert.equal(player.volume, 0.55);

  sound.setTrack('hearth');
  assert.equal(player.src, 'assets/room/audio/clockwork_musicbox_waltz.mp3');
  assert.equal(player.paused, false);
  assert.equal(player.plays, 2);

  sound.setVolume(0.72);
  assert.equal(player.volume, 0.72);
  sound.setMuted(true);
  assert.equal(player.muted, true);
  assert.equal(player.volume, 0);
  sound.setMuted(false);
  assert.equal(player.volume, 0.72);

  sound.setVinylCrackle(true);
  const texture = nodes.find(n => n.loop && n.sounded);
  assert.ok(texture);

  context.currentTime = 0.1;
  sound.setMusic(false);
  assert.equal(player.paused, true);
  assert.ok(texture.until <= 0.26);

  sound.setTrack('moon');
  assert.equal(player.src, 'assets/room/audio/glass_dome_echo_waltz.mp3');
  assert.equal(player.paused, true);

  sound.setMusic(true);
  assert.equal(player.paused, false);
  sound.setActive(false);
  assert.equal(player.paused, true);
  sound.setActive(true);
  assert.equal(player.paused, false);

  const previous = nodes.filter(n => n.sounded).length;
  sound.clink();
  sound.pageTurn();
  sound.needleDrop();
  assert.equal(nodes.filter(n => n.sounded).length - previous, 7);
});

test('the deck and needle share play state, sleeve swaps preserve pause, and reduced motion skips the slide', () => {
  class Element {
    constructor() { this.dataset = {}; this.children = []; this.selectors = new Map(); this.attrs = {}; }
    querySelector(selector) {
      if (!this.selectors.has(selector)) this.selectors.set(selector, new Element());
      return this.selectors.get(selector);
    }
    setAttribute(key, value) { this.attrs[key] = value; }
    append(child) { this.children.push(child); }
    replaceChildren(child) { this.children = [child]; }
    animate() { throw Error('reduced motion must skip the slide'); }
  }
  const window = {localStorage:store(), matchMedia: () => ({matches:true})};
  const audio = library(window).create();
  const document = {createElement: () => new Element()};
  vm.runInNewContext(read('gramophone.js'), {window, document});
  const body = new Element();
  window.RoseGramophone.open(body, {audio, toggleMusic: () => audio.setMusic(!audio.state.playing),
    setVolume: value => audio.setVolume(value)});
  const scene = body.children[0];
  const deck = scene.querySelector('.gram-deck');
  const play = scene.querySelector('.gram-needle');
  const rack = scene.querySelector('.gram-rack');
  assert.equal(rack.children.length, 4);
  rack.children[2].onclick();
  assert.equal(scene.dataset.track, 'moon');
  assert.equal(scene.dataset.playing, 'false');
  assert.equal(rack.children[2].attrs['aria-pressed'], 'true');
  deck.onclick();
  assert.equal(scene.dataset.playing, 'true');
  assert.equal(play.textContent, '抬针');
  rack.children[3].onclick();
  assert.equal(scene.dataset.track, 'rose');
  assert.equal(scene.dataset.playing, 'true');
  play.onclick();
  assert.equal(deck.attrs['aria-pressed'], 'false');
  assert.equal(play.textContent, '落针');
  scene.querySelector('input').value = 67;
  scene.querySelector('input').oninput();
  assert.equal(audio.state.volume, 0.67);
  scene.querySelector('.gram-crackle').onclick();
  assert.equal(audio.state.vinylCrackle, true);
  assert.doesNotMatch(read('gramophone.js'), /gram-site|openSiteMusic/);
  const css = read('gramophone-scene.css');
  assert.match(css, /data-playing="true"\] \.gram-arm-swing\s*\{\s*transform: rotate\(/);
  assert.match(css, /animation: rose-vinyl-spin 4\.2s linear infinite; animation-play-state: paused/);
});
