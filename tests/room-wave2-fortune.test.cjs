const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const room = require('../study/room-sanctuary/room-sanctuary-data.js');
const fortune = require('../study/room-sanctuary/fortune.js');

test('seven evenly spaced cards describe a symmetric rising fan', () => {
  assert.deepEqual(fortune.fan.map(card => card.angle), [-24,-16,-8,0,8,16,24]);
  fortune.fan.forEach(({x,y}, i) => {
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100);
    assert.equal(fortune.fan[6-i].y, y);
    if (i) assert.ok(x > fortune.fan[i-1].x);
  });
  assert.ok(fortune.fan[0].y > fortune.fan[3].y);
});

test('each of the 31 fortunes maps to a stable illustrated botanical family', () => {
  const all = room.fortunes.map(fortune.emblemFor);
  assert.equal(all.length, 31);
  assert.deepEqual(new Set(all), new Set(['rose','white_blossom','hearth_gold','moon_herb'].map(id => 'emblem_'+id+'.webp')));
  assert.deepEqual(room.fortunes.map(card => fortune.emblemFor({...card,date:'2041-02-03'})), all);
  for (const [title, family] of [['铜壶初沸','rose'], ['窗边一枝','white_blossom'], ['织毯的金线','hearth_gold'], ['池中倒影','moon_herb']]) {
    assert.equal(fortune.emblemFor(room.fortunes.find(card => card.title === title)), 'emblem_'+family+'.webp');
  }
});

test('collection counts unique flowers and retains repeated dates in the index', () => {
  const cards = [room.dailyFortune(new Date(2026,3,1)),room.dailyFortune(new Date(2026,4,2)),room.dailyFortune(new Date(2026,4,3))];
  const result = fortune.collection({listFortunes: () => cards});
  assert.equal(result.count, 2);
  assert.deepEqual(result.cards, cards);
});

class Node {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.style = {setProperty() {}};
    this.attributes = {};
    this.classList = {add: token => {this.className += ' '+token;}};
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes[name] = value; }
  focus() { this.focused = true; }
  querySelectorAll(selector) {
    const match = node => selector.startsWith('.') ? node.className?.split(' ').includes(selector.slice(1))
      : selector === '[data-mode="'+node.dataset.mode+'"]';
    return this.children.flatMap(child => [...(match(child) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
}

test('drawing any card reveals just one fortune, reopens it and syncs the album across tabs', () => {
  const window = {addEventListener(name, fn) { this[name] = fn; }};
  const source = fs.readFileSync(require.resolve('../study/room-sanctuary/fortune.js'), 'utf8');
  vm.runInNewContext(source, {window,document:{createElement:tag => new Node(tag)}});
  const body = new Node('div');
  const cards = [];
  const data = {...room, listFortunes: () => cards, drawFortune() {
    cards.push(room.dailyFortune());
    return cards[0];
  }};
  let sounds = 0;
  const audio = {pageTurn() { sounds++; }};
  window.RoseFortune.open(body, {data, audio});
  const slots = body.querySelectorAll('.fortune-slot');
  assert.equal(slots.length, 7);
  slots[5].onclick();
  slots[0].onclick();
  assert.equal(cards.length,1);
  assert.equal(sounds,1);
  assert.equal(body.querySelector('.fortune-mat').dataset.revealed,'true');
  assert.ok(slots[5].className.includes('is-picked'));
  assert.ok(slots.every(slot => slot.disabled));
  assert.equal(body.querySelector('.fortune-title').textContent,'《'+cards[0].title+'》');
  body.querySelectorAll('.fortune-action').find(action => action.textContent === '收入压花签册').onclick();
  assert.equal(body.querySelectorAll('.fortune-entry').length,1);
  cards.unshift(room.dailyFortune(new Date(2001,1,2)));
  window.storage({key:room.STORAGE_KEY+'/fortune/2001-02-02'});
  body.querySelector('.fortune-entry').onclick();
  assert.equal(body.querySelector('.fortune-date').textContent,'2001-02-02');
  assert.match(body.querySelector('.fortune-progress').textContent,/\/ 31/);
  window.RoseFortune.open(body,{data, audio});
  assert.ok(body.querySelector('.fortune-reading'));
  assert.equal(body.querySelectorAll('.fortune-slot').length,0);
});

test('export wraps Chinese without splitting code points and paints all card fields inside the frame', () => {
  const width = text => [...text].length*10;
  assert.deepEqual(fortune.wrapLines('甲🌹乙\n丁戊己',20,width), ['甲🌹','乙','丁戊','己']);
  for (const card of room.fortunes) {
    const entry = {...card, date:'2026-11-28'};
    const images = [], lines = [];
    const ctx = {
      drawImage: (...args) => images.push(args),
      measureText(value) { return {width:[...value].length * parseFloat(this.font)}; },
      fillText: (value,x,y,maxWidth) => lines.push({value,x,y,maxWidth})
    };
    fortune.paintFortuneCard(ctx,entry,'frame','emblem');
    assert.deepEqual(images[0], ['frame',0,0,768,1152]);
    assert.equal(images[1][0], 'emblem');
    assert.match(lines.map(line => line.value).join(''),/2026-11-28.*Rose Requiem/);
    for (const field of [entry.title, entry.emblem, entry.text, entry.blessing])
      assert.ok(lines.map(line => line.value).join('').includes(field));
    assert.ok(lines.every(line => line.x===384 && line.y>115 && line.y<1000 && line.maxWidth<768));
  }
});

test('PNG export names the 768×1152 download for the signed date and cancels on scene exit', async () => {
  let download;
  let count = 0;
  const files = [];
  const pending = [];
  class Image {
    set src(url) { files.push(url); queueMicrotask(() => this.onload()); }
  }
  const ctx = {drawImage() {}, fillText() {}, measureText(s) {return {width:s.length*36};}};
  const canvas = {getContext: () => ctx, toBlob(done, type) { done(new Blob(['test'], {type})); }};
  const document = {
    body: {append() {}},
    createElement(tag) {
      if (tag === 'canvas') return canvas;
      return {click() { download = this.download; count++; }, remove() {}};
    }
  };
  const window = {};
  const URL = {createObjectURL(blob) { assert.equal(blob.type,'image/png'); return 'blob:card'; },
    revokeObjectURL(url) {assert.equal(url,'blob:card');}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../study/room-sanctuary/fortune.js'),'utf8'),
    {window,document,Image,URL,setTimeout: action => pending.push(action)});
  const card = room.dailyFortune(new Date(2026,10,28));
  await window.RoseFortune.exportFortuneCardPNG(card);
  assert.deepEqual([canvas.width,canvas.height],[768,1152]);
  assert.equal(download,'rose-fortune-2026-11-28.png');
  assert.equal(files[0],'assets/room/props/wave2/fortune_card_front_frame.webp');
  assert.ok(files[1].endsWith(fortune.emblemFor(card)));
  assert.equal(pending.length,1);
  pending[0]();
  await window.RoseFortune.exportFortuneCardPNG(card, AbortSignal.abort());
  assert.equal(count,1);
});
