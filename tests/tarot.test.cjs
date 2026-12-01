const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = require('../study/tarot/tarot-data.js');
const engine = require('../study/tarot/tarot-engine.js');
const poster = require('../study/tarot/tarot-poster.js');
const view = require('../study/tarot/tarot-view.js');
const room = require('../study/room-sanctuary/room-sanctuary-data.js');

const assetDir = path.join(__dirname, '../study/assets/tarot');
const props = [
  'tarot_table_bg.webp',
  'tarot_card_back.webp',
  'tarot_card_frame.webp',
  'prop_tarot_candelabra_left.webp',
  'prop_tarot_censer_right.webp',
  'tarot_astrolabe_ring.webp',
  'tarot_reading_scroll_bg.webp'
];

function archiveStorage() {
  const records = new Map();
  return {
    get length() { return records.size; },
    key: index => [...records.keys()][index] ?? null,
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, String(value))
  };
}

function fixedDeck() {
  let count = 0;
  return () => count++ < 21 ? .999 : (count - 22) % 2 ? .34 : .339;
}

function settledSession(spread = 'trinity', question = '如何择定下一程？') {
  const session = engine.createSession(spread, question, fixedDeck());
  return engine.revealAll(engine.quickDraw(engine.layDeck(session)));
}

test('the Major Arcana registry names every portrait and the four parlor assets', () => {
  const numerals = '0 I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI'.split(' ');
  assert.deepEqual(data.MAJOR_ARCANA.map(card => card.numeral), numerals);
  assert.deepEqual(data.MAJOR_ARCANA.map(card => card.zhName), [
    '愚者', '魔术师', '女祭司', '皇后', '皇帝', '教皇', '恋人', '战车', '力量', '隐士', '命运之轮',
    '正义', '倒吊人', '死神', '节制', '恶魔', '高塔', '星星', '月亮', '太阳', '审判', '世界'
  ]);
  assert.equal(new Set(data.MAJOR_ARCANA.map(card => card.id)).size, 22);
  for (const [index, card] of data.MAJOR_ARCANA.entries()) {
    assert.equal(card.index, index);
    assert.equal(card.file, 'major_' + String(index).padStart(2, '0') + '_' + card.id + '.webp');
    assert.match(card.enName, /^[A-Z]/);
    assert.match(card.element, /^[风水火土]$/);
    for (const key of ['keywordsUpright', 'keywordsReversed']) {
      assert.equal(new Set(card[key]).size, 3);
      assert.ok(card[key].every(word => word.length >= 2));
    }
    const passages = ['classicUpright', 'classicReversed', 'darkUpright', 'darkReversed', 'omenQuote'];
    assert.equal(new Set(passages.map(key => card[key])).size, passages.length);
    for (const key of passages) assert.match(card[key], /[\p{Script=Han}]{2}/u);
  }
  const expected = [...props, ...data.MAJOR_ARCANA.map(card => card.file)].sort();
  assert.equal(expected.length, 29);
  assert.deepEqual(fs.readdirSync(assetDir).filter(file => file.endsWith('.webp')).sort(), expected);
  for (const file of expected) {
    const bits = fs.readFileSync(path.join(assetDir, file));
    assert.equal(bits.toString('ascii', 0, 4) + bits.toString('ascii', 8, 12), 'RIFFWEBP');
  }
  assert.equal(typeof view.render, 'function');
  assert.equal(typeof view.setActive, 'function');
});

test('Fisher–Yates consumes 21 swaps before assigning each card its orientation', () => {
  let calls = 0;
  const rigged = engine.shuffleDeck(() => calls++ < 21 ? 0 : .34);
  assert.deepEqual(rigged.map(item => item.card.index), [...Array.from({ length: 21 }, (_, index) => index + 1), 0]);
  assert.deepEqual(rigged.map(item => item.deckSlot), Array.from({ length: 22 }, (_, index) => index));
  assert.ok(rigged.every(item => !item.reversed));
  assert.equal(calls, 43);
  assert.equal(new Set(rigged.map(item => item.card.id)).size, 22);
  const mixed = engine.shuffleDeck(fixedDeck());
  assert.deepEqual(mixed, engine.shuffleDeck(fixedDeck()));
  assert.equal(mixed.filter(item => item.reversed).length, 11);
  let state = 934571;
  const rng = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
  const reversed = Array.from({ length: 400 }, () => engine.shuffleDeck(rng)).flat().filter(card => card.reversed).length;
  assert.ok(Math.abs(reversed / 8800 - .34) < .02);
});

test('one, three, and five seats reject duplicate picks and complete the ritual exactly once', () => {
  const expected = {
    single: ['今日核心启示'],
    trinity: ['往昔之因', '当下之境', '将至之势'],
    rose_cross: ['中心现状', '横亘之碍', '隐秘之心', '庄园谏言', '终局归宿']
  };
  for (const [id, positions] of Object.entries(expected)) {
    const session = engine.createSession(id, '  ' + '玫'.repeat(141) + '  ', fixedDeck());
    assert.equal(session.phase, 'ready');
    assert.equal(session.question.length, 140);
    assert.deepEqual(session.slots.map(slot => slot.position), positions);
    engine.layDeck(session);
    assert.equal(session.phase, 'shuffled');
    assert.equal(engine.revealSlot(session, 0), false);
    assert.equal(engine.pickCard(session, -1), false);
    assert.equal(engine.pickCard(session, 0.5), false);
    assert.equal(engine.pickCard(session, 7), true);
    assert.equal(engine.pickCard(session, 7), false);
    engine.quickDraw(session);
    assert.equal(session.phase, 'drawn');
    assert.equal(session.slots[0].pick.deckSlot, 7);
    assert.equal(new Set(session.slots.map(slot => slot.pick.deckSlot)).size, positions.length);
    assert.equal(engine.pickCard(session, 21), false);
    assert.equal(engine.revealSlot(session, 0), true);
    assert.equal(engine.revealSlot(session, 0), false);
    assert.equal(session.phase, positions.length === 1 ? 'revealed' : 'drawn');
    engine.revealAll(session);
    assert.equal(session.phase, 'revealed');
    assert.ok(session.slots.every(slot => slot.revealed));
    assert.equal(engine.quickDraw(session), session);
  }
  assert.throws(() => engine.createSession('constructor'), RangeError);
});

test('the offline voices and model instructions honour the same question, positions and orientations', () => {
  const session = settledSession('rose_cross');
  const classic = engine.synthesizeReading(session);
  const dark = engine.synthesizeReading(session, { persona: 'dark' });
  assert.equal(classic.paragraphs.length, 7);
  assert.match(classic.paragraphs[0], /如何择定下一程？.*暗夜玫瑰十字.*正位 2 张、逆位 3 张/);
  assert.match(classic.summary, /离席时.*庄园谏言/);
  assert.match(dark.summary, /裁定.*判词/);
  for (const reading of [classic, dark]) {
    const { systemPrompt, userPrompt } = engine.buildAIPrompt(session, { persona: reading.persona });
    assert.ok(systemPrompt.includes(data.PERSONAS[reading.persona]));
    assert.ok(userPrompt.includes(session.question));
    for (const [index, item] of reading.cards.entries()) {
      assert.equal(item.interpretation, item.card[reading.persona + (item.reversed ? 'Reversed' : 'Upright')]);
      assert.ok(reading.paragraphs[index + 1].includes(item.interpretation));
      assert.ok(userPrompt.includes(item.position + '｜' + item.card.numeral + ' · ' + item.card.zhName));
      assert.ok(userPrompt.split('\n')[index + 3].includes('｜' + item.orientation + '｜'));
    }
  }
  assert.notEqual(classic.cards[0].interpretation, dark.cards[0].interpretation);
  const undisclosed = engine.createSession('trinity', '', fixedDeck());
  engine.quickDraw(undisclosed);
  engine.revealSlot(undisclosed, 1);
  const partial = engine.synthesizeReading(undisclosed);
  assert.deepEqual(partial.cards.map(item => item.slotIndex), [1]);
  assert.doesNotMatch(engine.buildAIPrompt(undisclosed).userPrompt, /愚者|女祭司|往昔之因|将至之势/);
});

test('the latest thirty seals survive deduplication, deletion and a Manor backup round trip', async () => {
  assert.equal(engine.STORAGE_KEY, 'rose_requiem_room_v1/tarot/history');
  const storage = archiveStorage();
  const reading = engine.synthesizeReading(settledSession('rose_cross'), { persona: 'dark' });
  for (let index = 0; index < 34; index++) engine.saveReading({ ...reading, id: 'seal-' + index }, storage);
  assert.equal(engine.listReadings(storage).length, 30);
  assert.equal(engine.listReadings(storage).at(-1).id, 'seal-4');
  engine.saveReading({ ...reading, id: 'seal-12', deepReading: '灯下的判词。' }, storage);
  assert.equal(engine.listReadings(storage)[0].deepReading, '灯下的判词。');
  assert.equal(engine.listReadings(storage).filter(item => item.id === 'seal-12').length, 1);
  assert.equal(engine.deleteReading('seal-20', storage), true);
  assert.equal(engine.deleteReading('seal-20', storage), false);
  const backup = await room.exportBackup({}, undefined, storage);
  assert.equal(backup.local[engine.STORAGE_KEY], storage.getItem(engine.STORAGE_KEY));
  const restored = archiveStorage();
  assert.equal((await room.importBackup(JSON.stringify(backup), undefined, restored)).localKeys, 1);
  assert.deepEqual(engine.listReadings(restored), engine.listReadings(storage));
  const saved = engine.listReadings(restored)[0];
  assert.deepEqual(engine.restoreSession(saved).slots.map(slot => slot.pick.card.index), reading.cards.map(item => item.card.index));
  const tainted = structuredClone(saved);
  tainted.cards[0].card.file = 'untrusted.webp';
  assert.equal(engine.restoreSession(tainted).slots[0].pick.card.file, reading.cards[0].card.file);
});

test('a barred or malformed archive fails gracefully and retains current-session entries', () => {
  const barred = { getItem() { throw new Error('barred'); }, setItem() { throw new Error('barred'); } };
  const malformed = { getItem: () => '{' };
  assert.deepEqual(engine.listReadings(barred), []);
  assert.deepEqual(engine.listReadings(malformed), []);
  engine.saveReading({ id: 'seal' }, barred);
  assert.deepEqual(engine.listReadings(barred), [{ id: 'seal' }]);
  assert.equal(engine.deleteReading('seal', barred), true);
  assert.deepEqual(engine.listReadings(barred), []);
});

test('each poster composition centres its rows and leaves non-overlapping space for text', () => {
  for (const count of [1, 3, 5]) {
    const { width, height, cards, header, footer } = poster.computePosterLayout(count);
    assert.deepEqual([width, height, cards.length], [1080, 1620, count]);
    const rectangles = [header, ...cards, footer];
    for (const [index, rect] of rectangles.entries()) {
      assert.ok(rect.x >= 0 && rect.y >= 0 && rect.w > 0 && rect.h > 0);
      assert.ok(rect.x + rect.w <= width && rect.y + rect.h <= height);
      for (const other of rectangles.slice(index + 1)) {
        assert.ok(rect.x + rect.w <= other.x || other.x + other.w <= rect.x ||
          rect.y + rect.h <= other.y || other.y + other.h <= rect.y);
      }
    }
    const rows = [...new Set(cards.map(rect => rect.y))].map(y => cards.filter(rect => rect.y === y));
    assert.deepEqual(rows.map(row => row.length), count === 5 ? [3, 2] : [count]);
    for (const row of rows) {
      const last = row.at(-1);
      assert.equal((row[0].x + last.x + last.w) / 2, width / 2);
      assert.equal(last.h / last.w, 1.5);
    }
  }
  const half = poster.computePosterLayout(3, 540, 810);
  assert.equal(half.cards[0].w, 126);
  assert.throws(() => poster.computePosterLayout(2), RangeError);
  assert.throws(() => poster.computePosterLayout(1, 0), RangeError);
});

test('Chronicle receives a complete note with question, verdict and optional private reply', () => {
  const reading = engine.synthesizeReading(settledSession('single'), { persona: 'dark' });
  const note = engine.formatChronicleNote({ ...reading, deepReading: '请先守住门槛。' });
  assert.deepEqual(Object.keys(note), ['title', 'subtitle', 'category', 'content']);
  assert.equal(note.title, '暗夜塔罗 · 单牌日启');
  assert.equal(note.subtitle, reading.date + ' · 午夜荆棘');
  assert.equal(note.category, '暗夜塔罗');
  assert.ok(note.content.includes(reading.paragraphs.join('\n\n')));
  assert.ok(note.content.includes(reading.quote));
  assert.ok(note.content.endsWith('请先守住门槛。'));
});
