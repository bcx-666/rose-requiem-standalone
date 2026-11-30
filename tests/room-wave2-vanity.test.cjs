const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const data = require('../study/room-sanctuary/room-sanctuary-data.js');
const {portraits} = require('../study/room-sanctuary/story-stage.js');
const source = name => fs.readFileSync(path.join(__dirname, '../study/room-sanctuary', name), 'utf8');

function vanityTable() {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const callbacks = [], sounds = [];
  const window = {RoseStoryStage: {portraits}, RoseRoomData: {
    readVanity: () => data.readVanity(storage), choosePerfume: id => data.choosePerfume(id, storage),
    turnHandMirror: () => data.turnHandMirror(storage)
  }};
  vm.runInNewContext(source('vanity.js'), {window});
  function button(id) {
    return {
      dataset: {vanity: id}, attributes: {}, hidden: false,
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(name, callback) { this[name] = callback; }
    };
  }
  const options = [...window.RoseVanity.perfumes.map(item => item.id), 'hand_mirror', 'sachet'].map(button);
  const shortcut = button('wardrobe');
  shortcut.hidden = true;
  let blooms = 0;
  const mist = {cloneNode() { return this; }, classList: {add() {}}, replaceWith() { blooms++; }};
  const styles = new Map();
  const scene = {
    '.vanity-glass': {querySelector: () => mist, style: {setProperty: (key, value) => styles.set(key, value)}},
    '.vanity-reflection': {}, '[role="status"]': {}, '.vanity-wardrobe': shortcut
  };
  const body = {querySelectorAll: () => options, querySelector: selector => scene[selector]};
  window.RoseVanity.open(body, new AbortController().signal, {
    audio: {spritz: () => sounds.push('spritz')}, onScentChange: id => callbacks.push(id),
    onOpenWardrobe: () => callbacks.push('wardrobe')
  });
  return {options, storage, records, styles, sounds, scene, shortcut, callbacks,
    press: id => options.find(option => option.dataset.vanity === id).click(), bloomCount: () => blooms};
}

test('all four vanity flacons persist a distinct scent and send its mist, sound and room update', () => {
  const table = vanityTable();
  const ids = ['damask', 'white_rose', 'cedar', 'tuberose'];
  const colors = new Set();
  for (const id of ids) {
    table.press(id);
    assert.equal(data.readVanity(table.storage).scent, id);
    assert.equal(JSON.parse(table.records.get('rose_requiem_room_v1/vanity')).scent, id);
    assert.deepEqual(table.options.filter(button => button.attributes['aria-pressed'] === 'true').map(b => b.dataset.vanity), [id]);
    colors.add(table.styles.get('--mist-light'));
  }
  assert.equal(colors.size, 4);
  assert.deepEqual(table.callbacks, ids);
  assert.equal(table.sounds.length, 4);
  assert.equal(table.bloomCount(), 4);
});

test('the hand mirror cycles its actual portraits and the sachet pulses and toggles the wardrobe shortcut', () => {
  const table = vanityTable();
  table.press('cedar');
  for (const mood of ['gentle', 'curious', 'sleepy', 'neutral']) {
    table.press('hand_mirror');
    assert.equal(table.scene['.vanity-reflection'].src, 'assets/character-restricted/portraits/' + portraits[mood]);
    assert.deepEqual(data.readVanity(table.storage), {scent: 'cedar', mood});
  }
  table.press('sachet');
  assert.equal(table.bloomCount(), 2);
  assert.equal(table.shortcut.hidden, false);
  table.shortcut.click();
  assert.deepEqual(table.callbacks, ['cedar', 'wardrobe']);
  table.press('sachet');
  assert.equal(table.shortcut.hidden, true);
  assert.equal(data.readVanity(table.storage).scent, 'cedar');
});

test('room keyboard focus stays flush on buttons and inside the text field frame', () => {
  const css = source('room-sanctuary.css');
  const rules = Array.from(css.matchAll(/(:is\(#room-page,\s*#room-sheet\)[^{]+:focus-visible)\s*\{([^}]+)\}/g));
  assert.ok(rules.some(([,selector, declarations]) => selector.includes('button') && /outline-offset:\s*-2px/.test(declarations)));
  assert.ok(rules.some(([,selector, declarations]) => selector.includes('textarea') && selector.includes('input') &&
    /outline:\s*none/.test(declarations) && /box-shadow:\s*inset/.test(declarations) && /border-color:\s*#e6c289/.test(declarations)));
});
