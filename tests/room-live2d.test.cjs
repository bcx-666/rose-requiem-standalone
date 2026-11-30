const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../study/room-sanctuary/live2d-portrait');
const root = path.resolve(__dirname, '../study');
const assets = path.join(root, 'assets/character-restricted/live2d');
const rig = require(path.join(assets, 'rig_manifest.json'));
const source = file => fs.readFileSync(path.join(root, file), 'utf8');

test('all 20 packed textures match the manifest canvas, ordering and mask references', () => {
  assert.equal(rig.version, 1);
  assert.deepEqual(rig.canvas, {width:1280, height:1600});
  assert.deepEqual(rig.layers.map(l => l.zOrder), Array.from({length:19}, (_, i) => i));
  const files = new Set(rig.layers.map(l => l.file));
  assert.equal(files.size, 19);
  assert.equal(rig.compositing.canvasSupport.file, 'canvas_grain.webp');
  for (const l of [rig.compositing.canvasSupport, ...rig.layers]) {
    const [x, y, w, h] = l.rect;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1280 && y + h <= 1600);
    const bytes = fs.readFileSync(path.join(assets, l.file));
    if (l.file.endsWith('.png')) {
      assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
      assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [w, h]);
    } else assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    if (l.clipMask) assert.equal(rig.layers.find(m => m.file === l.clipMask)?.blend, 'clipOnly');
  }
});

function clock() {
  let now = 0, id = 0, pose;
  const pending = new Map();
  const c = api.createController({random: () => .5, render(p) { pose = {...p}; },
    requestFrame(fn) { pending.set(++id, fn); return id; }, cancelFrame(i) { pending.delete(i); }});
  c.setVisible(true);
  c.setActive(true);
  function tick(count = 1) {
    for (let i = 0; i < count; i++) {
      now += 10;
      const callbacks = [...pending.values()];
      pending.clear();
      for (const fn of callbacks) fn(now);
    }
    return pose;
  }
  return {c, pending, tick, get pose() {return pose;}};
}
test('gaze follows a pointer at bounded speed and relaxes during sleep', () => {
  const {c, tick} = clock();
  assert.deepEqual(api.clampGaze(-99, 99), {x:-6, y:4});
  c.setPointer(100, -100);
  let p = tick(100);
  assert.ok(p.gx > 5.9 && p.gx <= 6 && p.gy >= -4 && p.gy < -3.9);
  assert.ok(Math.abs(p.tilt) <= 3.2 && Math.abs(p.nod) <= 2.2);
  assert.equal(p.breathPeriod, 5.6);
  c.setMood('sleepy');
  p = tick(180);
  assert.equal(p.eyeOpen, 0);
  assert.equal(p.breathPeriod, 7.8);
  assert.ok(Math.abs(p.gx) < .01 && Math.abs(p.gy) < .01);
  assert.ok(Math.max(...Array.from({length:780}, () => tick().breath)) > 1.44);
});

test('blink traverses half, closed and half while smile stays active', () => {
  const {c, tick} = clock();
  c.setMood('gentle');
  tick(499);
  const eyes = Array.from({length:36}, () => tick().eyeOpen);
  const closed = eyes.indexOf(0);
  assert.ok(closed > 0);
  assert.ok(eyes.slice(0, closed).some(v => v > .38 && v < .55));
  assert.ok(eyes.slice(closed).some(v => v > .38 && v < .55));
  assert.equal(eyes.at(-1), 1);
  assert.ok(tick().smile > .99);
  assert.deepEqual(api.computeBlinkWeights(0), {half:0, closed:1});
  assert.deepEqual(api.computeBlinkWeights(.45), {half:1, closed:0});
  assert.deepEqual(api.computeBlinkWeights(1), {half:0, closed:0});
});

test('typing opens the mouth and punctuation, silence and completion close it', () => {
  const {c, tick} = clock();
  for (const ch of '，。！？；、…\n') assert.ok(api.isPausePunctuation(ch));
  c.setSpeaking(true, '夜');
  const open = tick(7).mouthOpen;
  assert.ok(open > .2 && open <= .85);
  c.setSpeaking(true, '，');
  assert.ok(tick(10).mouthOpen < open / 10);
  c.setSpeaking(true, '深');
  assert.ok(tick(9).mouthOpen > .15);
  assert.equal(tick(60).mouthOpen, 0);
  c.setSpeaking(true, '了');
  tick(8);
  c.setSpeaking(false);
  assert.equal(tick(40).mouthOpen, 0);
});

test('tap zones use the scaled client rectangle and pendant impulses settle', () => {
  const rect = {left:70, top:40, width:320, height:400};
  for (const [zone, [x0,y0,x1,y1]] of Object.entries(rig.tapZones)) {
    assert.equal(api.hitTestTapZone(70+(x0+x1)*160, 40+(y0+y1)*200, rect, rig.tapZones), zone);
  }
  assert.equal(api.hitTestTapZone(20, 30, rect, rig.tapZones), null);
  const {c, tick} = clock();
  c.playMotion('pendant_tap');
  assert.ok(tick(10).pendant > 1);
  let s = {position:0, velocity:45};
  for (let i = 0; i < 220; i++) s = api.stepSpring(s, 0, .016);
  assert.ok(Math.abs(s.position) < .001);
  c.playMotion('shy_blush');
  assert.ok(tick(80).blush > .8);
});

test('hidden, inactive and reduced-motion portraits release every scheduled callback', () => {
  const h = clock();
  h.tick(50);
  h.c.setReducedMotion(true);
  assert.equal(h.pending.size, 0);
  assert.equal(h.pose.breath, 0);
  h.c.setMood('sleepy');
  assert.equal(h.pose.eyeOpen, 0);
  h.c.setReducedMotion(false);
  assert.equal(h.pending.size, 1);
  h.c.setVisible(false);
  assert.equal(h.pending.size, 0);
  h.c.setActive(false);
  h.c.setVisible(true);
  assert.equal(h.pending.size, 0);
  h.c.setActive(true);
  h.c.setActive(true);
  assert.equal(h.pending.size, 1);
  h.c.setActive(false);
  assert.equal(h.pending.size, 0);
});

test('room preserves image markup, script order, opacity transitions and input exclusions', () => {
  const html = source('index.html'), css = source('room-sanctuary/room-sanctuary.css');
  assert.match(html, /live2d-portrait\.js" defer><\/script>\s*<script src="room-sanctuary\/story-stage\.js/);
  assert.match(html, /id="room-portrait-stack" hidden aria-hidden="true">\s*<img id="room-portrait" class="room-face is-current"[^>]*>\s*<img id="room-mood-portrait" class="room-face"/);
  assert.match(css, /\.room-face \{[^}]*transition: opacity 260ms ease/);
  assert.match(css, /\.room-live2d-canvas \{[^}]*pointer-events: none/);
  assert.match(css, /has-live2d \.room-face \{ opacity: 0 !important/);
  const js = source('room-sanctuary/room-sanctuary.js');
  assert.match(js, /!sheet.open &&\s*!e.target.closest\('#room-dialogue, #story-theater, #room-tools, #room-sleep, button, a, input, summary'\)/);
});

test('room VM boots and activates with only the original portrait service', () => {
  const noop = () => {};
  const node = {hidden:true, style:{setProperty:noop}, dataset:{}, classList:{toggle:noop, contains:noop},
    querySelector:() => node, querySelectorAll:() => [], addEventListener:noop, focus:noop,
    replaceChildren:noop, setAttribute:noop};
  const stub = new Proxy({}, {get:() => noop});
  const window = {RoseStoryStage:{createPortraits:() => noop}, RoseRoomAudio:{create:() => stub},
    RoseRoomData:{SleepTimer:class {}, readVanity:() => ({}), readWardrobe:() => ({accessories:[]})},
    RoseAtmosphere:{weatherNames:{clear:'晴'}}, RoseMovement:{create:() => stub}, RoseStory:{create:() => stub}};
  const observer = class { observe() {} };
  vm.runInNewContext(source('room-sanctuary/room-sanctuary.js'), {window,
    document:{getElementById:() => node, querySelector:() => node, addEventListener:noop},
    matchMedia:() => ({matches:true}), ResizeObserver:observer, MutationObserver:observer,
    clearInterval:noop, clearTimeout:noop, setTimeout:noop});
  window.PaperRoomSanctuary.setActive(true);
  assert.equal(node.hidden, false);
});

function softwareRoom({missing = false} = {}) {
  const textureSizes = new Map([...rig.layers, rig.compositing.canvasSupport].map(l => [l.file, l.rect.slice(2)]));
  const draws = [], hooks = new Set();
  let output, mediaChange, now = 300, nextFrame;
  class Image {
    set src(url) {
      this.file = url.split('/').pop();
      [this.width, this.height] = textureSizes.get(this.file);
      this.naturalWidth = this.width;
      this.naturalHeight = this.height;
    }
    async decode() { if (missing && this.file === 'head_base.webp') throw Error('missing asset'); }
  }
  const makeImageData = (width, height) => ({width, height, data:new Uint8ClampedArray(width * height * 4)});
  function makeCanvas() {
    const ctx = {
      drawImage(img) {
        this.last = img;
        draws.push([img.file, this.globalCompositeOperation, this.globalAlpha]);
      },
      createImageData:makeImageData,
      getImageData(x, y, w, h) {
        const image = makeImageData(w, h);
        const grain = this.last?.file === 'canvas_grain.webp';
        for (let k = 0; k < image.data.length; k += 4) {
          image.data[k + (grain ? 2 : 0)] = 255;
          image.data[k + 3] = grain ? 128 : 64;
        }
        return image;
      },
      putImageData(image) { output = image; }
    };
    return {setAttribute() {}, remove() {}, removeEventListener() {}, getContext:k => k === '2d' ? ctx : null};
  }
  let canvas;
  const stack = {hidden:false, append(c) { canvas = c; }, getBoundingClientRect:() => ({left:20,top:30,width:32,height:40}),
    classList:{add:k => hooks.add(k), remove:k => hooks.delete(k)}};
  const ctx = {window:{devicePixelRatio:1, requestAnimationFrame(fn) { nextFrame = fn; return 1; },
    cancelAnimationFrame() { nextFrame = null; }}, performance:{now:() => now}, document:{createElement:makeCanvas}, Image,
    fetch:async () => ({ok:true, json:async () => rig}), ResizeObserver:class {observe() {}}};
  vm.runInNewContext(source('room-sanctuary/live2d-portrait.js'), ctx);
  const c = ctx.window.RoseLive2DPortrait.create(stack, {reducedMotion:{matches:true,
    addEventListener(_, fn) { mediaChange = fn; }}});
  return {c, hooks, draws, get output() {return output;}, get canvas() {return canvas;},
    change:matches => mediaChange({matches}),
    tick() { now += 70; nextFrame(now); }};
}
test('Canvas2D fallback composites translucent mesh pixels and paints eyelids after expressions', async () => {
  const h = softwareRoom();
  h.c.setActive(true);
  assert.equal(h.hooks.size, 0);
  await new Promise(setImmediate);
  assert.ok(h.hooks.has('has-live2d'));
  assert.equal(h.canvas.id, 'room-portrait-live2d');
  const {width, data} = h.output;
  const k = (30 * width + 16) * 4;
  assert.deepEqual(Array.from(data.slice(k,k+4)), [128,0,128,128]);
  h.c.setMood('gentle');
  assert.ok(h.draws.some(([file, op, alpha]) => file === 'expr_smile.webp' && op === 'source-atop' && alpha === 1));
  h.change(false);
  h.c.setMood('sleepy');
  h.tick();
  h.draws.length = 0;
  h.tick();
  const smile = h.draws.findIndex(([file]) => file === 'expr_smile.webp');
  assert.ok(smile >= 0 && h.draws.findIndex(([file]) => file === 'eyelid_half.webp') > smile);
  h.change(true);
  assert.ok(h.draws.some(([file, op, alpha]) => file === 'eyelid_closed.webp' && op === 'source-atop' && alpha === 1));
  const iris = h.draws.findIndex(([file]) => file === 'iris_left.webp');
  assert.equal(h.draws[iris-1][0], 'eye_mask_left.webp');
  assert.equal(h.draws[iris][1], 'source-in');
  assert.equal(h.c.handleTap(36,42), 'face_cheek');
  h.c.setVisible(false);
  assert.equal(h.c.handleTap(36,42), null);
  h.change(true);
});
test('a failed texture decode keeps the existing images visible', async () => {
  const h = softwareRoom({missing:true});
  h.c.setActive(true);
  await new Promise(setImmediate);
  assert.equal(h.canvas, undefined);
  assert.equal(h.hooks.size, 0);
  assert.equal(h.c.handleTap(36,42), null);
});
test('back_hair_bonnet stays locked to head node rotation around neckPivot', () => {
  const js = source('room-sanctuary/live2d-portrait.js');
  assert.match(js, /const onHead = mesh\.parent === 'head';/);
  assert.doesNotMatch(js, /const onHead = mesh\.parent === 'head' && !bonnet;/);
});

test('dark rose live2d_dark rig has all 20 valid textures, dark persona, and glacial kinematics', () => {
  const darkAssets = path.join(root, 'assets/character-restricted/live2d_dark');
  const darkRig = require(path.join(darkAssets, 'rig_manifest.json'));
  assert.equal(darkRig.version, 1);
  assert.equal(darkRig.persona, 'dark');
  assert.deepEqual(darkRig.canvas, {width:1280, height:1600});
  assert.deepEqual(darkRig.layers.map(l => l.zOrder), Array.from({length:19}, (_, i) => i));
  for (const l of [darkRig.compositing.canvasSupport, ...darkRig.layers]) {
    const [x, y, w, h] = l.rect;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1280 && y + h <= 1600);
    const bytes = fs.readFileSync(path.join(darkAssets, l.file));
    if (l.file.endsWith('.png')) {
      assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
      assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [w, h]);
    } else assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
  const {c, tick} = clock();
  c.setPersona('dark');
  c.setPointer(100, -100);
  c.playMotion('cold_avert');
  const p = tick(80);
  assert.equal(p.breathPeriod, 7.2);
  assert.equal(p.blush, 0);
  assert.ok(Math.abs(p.tilt) <= 1.8 && Math.abs(p.nod) <= 1.2);
  assert.ok(p.curious > 0.3);
});

test('midnight_thorn wardrobe garment persists and switches dark whispers and tea dialogue', () => {
  const data = require('../study/room-sanctuary/room-sanctuary-data');
  const movement = require('../study/room-sanctuary/movement');
  const store = new Map();
  const storage = {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v)};
  const equipped = data.equipWardrobeItem('midnight_thorn', storage);
  assert.equal(equipped.equipped, 'midnight_thorn');
  assert.ok(data.isDarkGarment(equipped.equipped));
  assert.match(data.darkTeaPrompt, /冷月荆棘礼装/);
  assert.ok(data.darkTeaTurn('rain').text.length > 10);
  assert.match(movement.whisperFor('fireplace', {garment: 'midnight_thorn'}), /荆棘/);
  const unequipped = data.equipWardrobeItem('midnight_thorn', storage);
  assert.equal(unequipped.equipped, null);
});

test('actionClips manifest entry exists and computeClipWeight fades cleanly', () => {
  assert.equal(rig.actionClips?.greet?.layout, 'vertical_rgb_alpha');
  const clipPath = path.join(assets, rig.actionClips.greet.file);
  assert.ok(fs.existsSync(clipPath));
  assert.ok(fs.statSync(clipPath).size > 100000);

  assert.equal(api.computeClipWeight(-0.1, 4, 0.2, 0.2), 0);
  assert.equal(api.computeClipWeight(0, 4, 0.2, 0.2), 0);
  assert.ok(Math.abs(api.computeClipWeight(0.1, 4, 0.2, 0.2) - 0.5) < 1e-6);
  assert.equal(api.computeClipWeight(1.5, 4, 0.2, 0.2), 1);
  assert.ok(Math.abs(api.computeClipWeight(3.9, 4, 0.2, 0.2) - 0.5) < 1e-6);
  assert.equal(api.computeClipWeight(4.0, 4, 0.2, 0.2), 0);
  assert.equal(api.computeClipWeight(1, NaN), 0);

  let latestPose;
  let weight = 0;
  const pending = new Map();
  let id = 0, now = 0;
  const ctrl = api.createController({
    random: () => 0.5,
    render(p) { latestPose = {...p}; },
    sampleClip: () => ({video: {readyState: 4}, weight}),
    requestFrame(fn) { pending.set(++id, fn); return id; },
    cancelFrame(i) { pending.delete(i); }
  });
  ctrl.setVisible(true);
  ctrl.setActive(true);
  ctrl.setPointer(100, -100);
  for (let i = 0; i < 60; i++) {
    now += 16;
    const fns = [...pending.values()];
    pending.clear();
    for (const fn of fns) fn(now);
  }
  const liveGx = latestPose.gx;
  assert.ok(liveGx > 5);
  weight = 0.5;
  now += 16;
  for (const fn of [...pending.values()]) fn(now);
  assert.ok(Math.abs(latestPose.gx - liveGx * 0.5) < 0.2);
  assert.equal(latestPose.clipWeight, 0.5);
});
