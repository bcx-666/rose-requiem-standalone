const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const data = require('../study/room-sanctuary/room-sanctuary-data.js');
const {portraits} = require('../study/room-sanctuary/story-stage.js');
const wardrobeSource = fs.readFileSync(path.join(__dirname, '../study/room-sanctuary/wardrobe.js'), 'utf8');
const wardrobeKey = data.STORAGE_KEY + '/wardrobe';

function store() {
  const values = new Map();
  return {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
}

test('visiting a legacy wardrobe preserves its original data while equipment toggles upgrade it', () => {
  const storage = store();
  data.visitWardrobe(storage);
  assert.deepEqual(JSON.parse(storage.getItem(wardrobeKey)), {equipped: null, outfits: []});
  const legacy = '{"equipped":"rose","outfits":["rose"]}';
  storage.setItem(wardrobeKey, legacy);
  data.visitWardrobe(storage);
  assert.equal(storage.getItem(wardrobeKey), legacy);
  data.equipWardrobeItem('crimson_cape', storage);
  const state = data.equipWardrobeItem('lace_shawl', storage);
  assert.equal(state.equipped, 'lace_shawl');
  assert.deepEqual(state.outfits, ['rose', 'crimson_cape', 'lace_shawl']);
  data.equipWardrobeItem('rose_brooch', storage);
  assert.deepEqual(data.equipWardrobeItem('brass_lantern', storage).accessories, ['rose_brooch', 'brass_lantern']);
  data.equipWardrobeItem('lace_shawl', storage);
  data.equipWardrobeItem('brass_lantern', storage);
  assert.deepEqual(data.readWardrobe(storage), {equipped: null, outfits: state.outfits, accessories: ['rose_brooch']});
});

test('malformed and read-only wardrobe storage stays usable without leaking to other storage sessions', () => {
  const denied = {getItem() { return '{'; }, setItem() { throw Error('read only'); }};
  data.visitWardrobe(denied);
  data.equipWardrobeItem('brass_lantern', denied);
  assert.deepEqual(data.readWardrobe(denied).accessories, ['brass_lantern']);
  assert.deepEqual(data.readWardrobe(store()).accessories, []);
  assert.deepEqual(data.equipWardrobeItem('unknown', denied), data.readWardrobe(denied));
});

test('each cabinet entrance highlights its own pair and updates the mirror and room lantern together', () => {
  for (const side of ['east', 'west']) {
    const storage = store();
    const window = {RoseStoryStage: {portraits}, RoseRoomData: {
      visitWardrobe: () => data.visitWardrobe(storage), readVanity: () => ({mood: 'gentle'}),
      readWardrobe: () => data.readWardrobe(storage), equipWardrobeItem: id => data.equipWardrobeItem(id, storage)
    }};
    vm.runInNewContext(wardrobeSource, {window});
    const items = window.RoseWardrobe.items;
    const expected = side === 'east' ? ['crimson_cape', 'brass_lantern'] : ['lace_shawl', 'rose_brooch'];
    assert.deepEqual(Array.from(items.filter(item => item.side === side), item => item.id), expected);
    const choices = items.map(item => ({
      dataset: {wardrobe: item.id}, setAttribute(name, value) { this[name] = value; },
      addEventListener(name, callback) { this[name] = callback; }
    }));
    const badges = ['rose_brooch', 'brass_lantern'].map(accessory => ({dataset: {accessory}}));
    const scene = {dataset: {}, querySelectorAll: key => key === '[data-wardrobe]' ? choices : badges};
    const status = {};
    const body = {querySelector: key => key === '.wardrobe-scene' ? scene : status};
    const lantern = [];
    window.RoseWardrobe.open(body, new AbortController().signal, {side, onEquip: state => lantern.push(state.accessories.includes('brass_lantern'))});
    assert.ok(body.innerHTML.includes('data-entry="' + side + '" role="group"'));
    assert.ok(body.innerHTML.includes(portraits.gentle));
    assert.ok(status.textContent.startsWith(side === 'east' ? '东柜' : '西柜'));
    choices[0].click();
    assert.equal(scene.dataset.garment, 'crimson_cape');
    assert.equal(choices[0]['aria-pressed'], 'true');
    choices[3].click();
    assert.equal(badges[1].hidden, false);
    choices[3].click();
    assert.equal(badges[1].hidden, true);
    assert.deepEqual(lantern, [false, true, false]);
  }
});
