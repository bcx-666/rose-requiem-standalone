const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const data = require('../study/room-sanctuary/room-sanctuary-data.js');

const study = path.join(__dirname, '../study');
const read = file => fs.readFileSync(path.join(study, file), 'utf8');
const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
const tags = Array.from(html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi), ([, tag, attributes]) => ({
  tag, ...Object.fromEntries(Array.from(attributes.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g), m => [m[1], m[3]]))
}));
const byId = id => {
  const matches = tags.filter(tag => tag.id === id);
  assert.equal(matches.length, 1, id + ' should identify exactly one element');
  return matches[0];
};
const roomLinks = tags.filter(tag => tag.tag === 'link' && tag.rel === 'stylesheet' &&
  /^(?:\.\/)?room-sanctuary\//.test(tag.href));
const roomCss = () => roomLinks.map(({href}) => read(href)).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');

test('Study loads the Room ornament stylesheet and its linked Room CSS resolves all twelve production assets', () => {
  assert.equal(roomLinks.filter(link => path.basename(link.href) === 'ui-ornaments.css').length, 1);
  const expected = [
    'ui_frame_9slice.webp', 'ui_damask_tile.webp', 'ui_velvet_linen_tile.webp', 'ui_nameplate_ribbon.webp',
    'ui_button_plate.webp', 'ui_button_plate_hover.webp', 'ui_crest_top.webp', 'ui_divider_ornament.webp',
    'ui_close_medallion.webp', 'ui_wax_seal_btn.webp', 'ui_corner_lace.webp', 'ui_quill_icon.webp'
  ];
  const urls = new Set();
  for (const { href } of roomLinks) {
    const css = read(href).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, url] of css.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/gi)) {
      urls.add(path.resolve(study, path.dirname(href), url.split(/[?#]/)[0]));
    }
  }
  for (const name of expected) {
    const file = path.join(study, 'assets/room/ui', name);
    assert.ok(fs.statSync(file).isFile(), name);
    assert.ok(urls.has(file), name + ' must resolve from an active Room stylesheet');
  }
});

test('the Room controls retain their public IDs, semantic names and live announcements', () => {
  const ids = `room-page room-heading room-directions room-composition rose-stage story-light room-dialogue
    room-speaker room-line room-portrait-stack room-portrait room-mood-portrait story-theater story-chapter-title
    story-exit story-notice story-choices story-free room-tools room-weather room-hints room-ambient room-fortunes
    room-wake room-sleep room-sleep-heading room-countdown room-volume room-mute room-sheet room-sheet-title
    room-sheet-close room-sheet-body room-announcement`.split(/\s+/);
  ids.forEach(byId);
  const contracts = {
    'room-page': {'aria-labelledby': 'room-heading'},
    'rose-stage': {tabindex: '0', 'aria-describedby': 'room-directions'},
    'room-dialogue': {tag: 'button', type: 'button'},
    'story-notice': {role: 'status'},
    'story-choices': {role: 'group'},
    'room-tools': {role: 'group'},
    'room-sleep': {'aria-labelledby': 'room-sleep-heading'},
    'room-sheet': {tag: 'dialog', 'aria-labelledby': 'room-sheet-title'},
    'room-sheet-close': {tag: 'button', type: 'button', 'aria-label': '关闭'},
    'room-sheet-subtitle': {lang: 'en', 'aria-hidden': 'true'},
    'room-announcement': {role: 'status', 'aria-live': 'polite'}
  };
  for (const [id, attributes] of Object.entries(contracts)) {
    for (const [name, value] of Object.entries(attributes)) assert.equal(byId(id)[name], value, id + ' ' + name);
  }
});

test('Room focus and button rules avoid offset four-pixel outlines and saturated yellow borders', () => {
  const css = roomCss();
  assert.doesNotMatch(css, /\boutline-offset\s*:\s*\+?4(?:\.0+)?px\b/i);
  assert.doesNotMatch(css, /\bborder(?:-(?:top|bottom|left|right))?(?:-color)?\s*:[^;{}]*(?:#(?:ffff00|ff0)\b|\byellow\b|rgb\(\s*255[,\s]+255[,\s]+0\s*\))/i);
});

// A small document for running the same room and tea controllers as Study.
// Native cancel and keyboard events are dispatched through their installed listeners.
function roomFixture() {
  const noop = () => {};
  const document = new EventTarget();
  class Element extends EventTarget {
    constructor(tag) {
      super();
      this.tag = tag;
      this.children = [];
      this.dataset = {};
      this.style = {};
      this.classList = {add: noop, remove: noop, toggle: noop, contains: () => false};
    }
    setAttribute(name, value) { this[name] = String(value); }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    get firstElementChild() { return this.children[0]; }
    descendants() { return [this, ...this.children.flatMap(el => el.descendants())]; }
    querySelectorAll() { return []; }
    querySelector(selector) { return this.descendants().find(el => el.className === selector.slice(1)); }
    focus() { document.activeElement = this; }
    contains(target) { return this.descendants().includes(target); }
    showModal() { this.open = true; }
    close() { this.open = false; }
  }
  const nodes = new Map(tags.filter(t => t.id).map(t => [t.id, Object.assign(new Element(t.tag), t)]));
  const node = id => nodes.get(id);
  function child(id, name) {
    const el = new Element('span');
    el.className = name;
    node(id).append(el);
  }
  child('room-dialogue', 'room-continue');
  child('room-page', 'room-scrim');
  document.body = new Element('body');
  document.createElement = tag => new Element(tag);
  document.getElementById = node;
  document.querySelector = () => new Element('button');
  let interact, theater;
  const observer = class { observe() {} };
  const window = {
    RoseRoomData: {...data, loadTeaState: () => data.loadTeaState(null), saveTeaState: noop},
    RoseRoomAudio: {create: () => ({setStorm: noop, setVolume: noop, setActive: noop, unlock: noop})},
    RoseStoryStage: {createPortraits: () => noop},
    RoseStory: {create(controller) { theater = controller; return {active: false}; }},
    RoseAtmosphere: {weatherNames: {rain: '细雨'}},
    RoseMovement: {create(stage, action) {
      interact = action;
      return {weather: 'rain', setActive: noop, setBlocked: noop, setWardrobe: noop, setScent: noop};
    }}
  };
  const context = vm.createContext({window, document, AbortController, clearTimeout, setTimeout,
    ResizeObserver: observer, MutationObserver: observer, matchMedia: () => ({matches: true})});
  for (const file of ['tea.js', 'room-sanctuary.js']) vm.runInContext(read('room-sanctuary/' + file), context);
  window.PaperRoomSanctuary.setActive(true);
  return {node, document, interact, theater};
}

test('keyboard dialogue, painted menus and the tea compose button keep their functional wiring', () => {
  const {node, document, interact, theater} = roomFixture();
  const stage = node('rose-stage'), dialogue = node('room-dialogue'), sheet = node('room-sheet');
  function key(key, code, target) {
    const event = new Event('keydown', {cancelable: true});
    Object.defineProperties(event, {key: {value: key}, code: {value: code}, target: {value: target}});
    document.dispatchEvent(event);
    return event.defaultPrevented;
  }
  assert.equal(document.activeElement, dialogue);
  assert.ok(key(' ', 'Space', dialogue));
  assert.equal(dialogue.hidden, true);
  assert.equal(document.activeElement, stage);

  interact('window');
  assert.equal(sheet.open, true);
  assert.equal(node('room-sheet-title').textContent, '玫瑰雨窗');
  const windowSubtitle = node('room-sheet-subtitle').textContent;
  assert.equal(windowSubtitle, 'Rose Rain Window');
  assert.equal(document.activeElement.tag, 'button');
  sheet.dispatchEvent(new Event('cancel', {cancelable: true}));
  assert.equal(sheet.open, false);
  assert.equal(document.activeElement, stage);

  interact('tea');
  assert.equal(sheet.dataset.scene, 'tea');
  const teaSubtitle = node('room-sheet-subtitle').textContent;
  assert.equal(teaSubtitle, 'Evening Tea Salon');
  const descendants = () => node('room-sheet-body').descendants();
  const seat = descendants().find(el => el.textContent === '入座品茶');
  assert.equal(seat.type, 'button');
  seat.onclick();
  const log = descendants().find(el => el.role === 'log');
  assert.ok(log['aria-label']);
  assert.equal(log.tabIndex, 0);
  assert.equal(document.activeElement, log);
  assert.ok(descendants().some(el => el.role === 'status'));
  const form = descendants().find(el => el.tag === 'form');
  const input = form.descendants().find(el => el.tag === 'input');
  const send = form.descendants().find(el => el.tag === 'button' && el.type === 'submit');
  assert.ok(input['aria-label']);
  assert.equal(send.textContent, '递上');
  for (const button of [seat, send]) {
    const waxRules = Array.from(roomCss().matchAll(/([^{}]+)\{([^{}]*ui_wax_seal_btn\.webp[^{}]*)\}/g));
    assert.ok(waxRules.some(([, selectors]) => button.className.split(/\s+/).some(name => selectors.includes('.' + name))),
      button.textContent + ' should use the wax seal');
  }
  assert.equal(typeof form.onsubmit, 'function');
  node('room-sheet-close').onclick();
  assert.equal(sheet.open, false);
  assert.equal(document.activeElement, stage);

  theater.show('炉边夜话');
  assert.equal(node('room-sheet-subtitle').textContent, 'Fireside Tales');
  theater.narrate(['炉火映在纸上。']);
  assert.ok(key('Escape', 'Escape', dialogue));
  assert.equal(dialogue.hidden, true);
  assert.equal(document.activeElement, stage);
});
