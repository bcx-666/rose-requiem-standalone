const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const room = require('../study/room-sanctuary/room-sanctuary-data.js');

const day = (day, hour = 12) => new Date(2026, 10, day, hour);

function memoryStorage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { data.set(key, String(value)); },
    key(index) { return [...data.keys()][index] ?? null; }
  };
}

test('daily fortunes follow the local calendar and every card is drawable', () => {
  assert.ok(room.fortunes.length >= 30);
  const titles = new Set();
  for (let i = 1; i <= room.fortunes.length; i++) {
    const card = room.dailyFortune(day(i, 0));
    assert.deepEqual(card, room.dailyFortune(day(i, 23)));
    assert.ok(card.title && card.text && card.emblem && card.blessing);
    titles.add(card.title);
  }
  assert.equal(titles.size, room.fortunes.length);
  assert.equal(room.dailyFortune(day(28, 23)).date, '2026-11-28');
});

test('fortune collection persists once per date, lists newest first, and ignores unknown entries', () => {
  const storage = memoryStorage();
  const first = room.drawFortune(day(7), storage);
  const second = room.drawFortune(day(8), storage);
  assert.deepEqual(room.drawFortune(day(7, 23), storage), first);
  assert.deepEqual(room.listFortunes(storage), [second, first]);
  assert.equal(storage.length, 2);
  storage.setItem('rose_requiem_room_v1/fortune/2026-12-25', 'unrecognized');
  assert.deepEqual(room.listFortunes(storage), [second, first]);
});

test('a private-storage failure leaves the current visit playable', () => {
  const denied = { getItem() { throw new Error('denied'); } };
  const card = room.drawFortune(day(14), denied);
  assert.ok(room.listFortunes(denied).some(saved => saved.title === card.title));
});

test('rain listening has distinct lines for morning, afternoon, dusk and night', () => {
  assert.equal(new Set([6, 13, 18, 23].map(hour => room.rainLine(day(8, hour)))).size, 4);
});

test('the rest timer accepts three durations, reschedules, expires once, and clears on waking', () => {
  const timer = new room.SleepTimer();
  assert.equal(timer.start(15, 0), false);
  timer.enter();
  assert.equal(timer.active, true);
  assert.equal(timer.remaining(), null);
  assert.equal(timer.start(20, 0), false);
  for (const minutes of [45, 15, 30]) {
    assert.equal(timer.start(minutes, 3000), true);
    assert.equal(timer.remaining(3000), minutes * 60);
    assert.equal(timer.remaining(3001), minutes * 60);
  }
  const end = 3000 + 30 * 60000;
  assert.equal(timer.finishIfDue(end - 1), false);
  assert.equal(timer.finishIfDue(end + 60000), true);
  assert.equal(timer.active, false);
  assert.equal(timer.finishIfDue(end + 60000), false);
  timer.enter();
  timer.start(45, 0);
  timer.exit();
  assert.equal(timer.finishIfDue(9999999), false);
  assert.equal(timer.remaining(0), null);
});

test('every tea topic offers two rounds of choices and distinct conclusions', () => {
  assert.equal(new Set(room.pairings.map(p => p.reaction)).size, room.pairings.length);
  assert.deepEqual(room.teaTopics.map(t => t.label), ['雨夜心事', '书房随笔', '今天有点累', '庄园旧闻']);
  const leaves = new Set();
  for (const topic of room.teaTopics) {
    const start = room.teaTurn(topic.id);
    assert.ok(start.choices.length >= 2 && start.text);
    for (const choice of start.choices) {
      const next = room.teaTurn(choice.id);
      assert.ok(choice.label && next.text && next.choices.length >= 2);
      for (const end of next.choices) {
        const last = room.teaTurn(end.id);
        assert.ok(end.label && last.text);
        assert.deepEqual(last.choices, []);
        leaves.add(last.text);
      }
    }
  }
  assert.equal(leaves.size, 16);
});

const profile = {
  id: 'friend_example', provider: 'custom', endpoint: 'https://example.test/v1/chat/completions',
  model: 'room-test', apiKey: 'fixture-only', created: 12
};

test('AI config extraction honors Settings ordering, exclusions, and legacy main without mutation', () => {
  const preferred = { ...profile, sortOrder: 0, id: 'first', model: 'first-model' };
  const records = [null, { ...profile, sortOrder: 2 }, { ...profile, apiKey: '', sortOrder: -1 }, preferred];
  const before = structuredClone(records);
  assert.equal(room.parseAIConfig(records, profile).model, 'first-model');
  assert.deepEqual(records, before);
  assert.equal(room.parseAIConfig([{ ...profile, archived: true }], profile), null);
  assert.equal(room.parseAIConfig([{ ...profile, endpoint: 'javascript:void(0)' }]), null);
  assert.equal(room.parseAIConfig([{ ...profile, model: ' ' }]), null);
  assert.equal(room.parseAIConfig([], profile).format, 'openai');
  for (const [endpoint, format] of [
    ['https://example.test/v1/messages?test=1', 'anthropic'],
    ['https://example.test/{model}:generateContent', 'gemini'],
    ['https://example.test/v1/responses', 'responses']
  ]) assert.equal(room.parseAIConfig([{ ...profile, endpoint }]).format, format);
});

test('DB access reads only apiConfigs and apiSettings/main and closes the connection', async () => {
  const calls = [];
  const tx = {
    objectStore(name) {
      calls.push(name);
      return {
        getAll: () => ({ result: [] }),
        get(key) { calls.push(key); return { result: profile }; }
      };
    }
  };
  const db = {
    objectStoreNames: { contains: () => true },
    close() { calls.push('closed'); },
    transaction(names, mode) {
      assert.deepEqual(names, ['apiConfigs', 'apiSettings']);
      assert.equal(mode, 'readonly');
      queueMicrotask(() => tx.oncomplete());
      return tx;
    }
  };
  const factory = {
    open(name, version) {
      assert.equal(name, 'RoseRequiemDB');
      assert.equal(version, 1);
      const request = { result: db };
      queueMicrotask(() => request.onsuccess());
      return request;
    }
  };
  assert.equal((await room.readAIConfig(factory)).model, profile.model);
  assert.deepEqual(calls, ['apiConfigs', 'apiSettings', 'main', 'closed']);
});

test('an unusable site DB upgrade aborts safely and returns null', async () => {
  let aborted = false;
  const factory = {
    open() {
      const request = { transaction: { abort() { aborted = true; request.onerror(); } } };
      queueMicrotask(() => request.onupgradeneeded());
      return request;
    }
  };
  assert.equal(await room.readAIConfig(factory), null);
  assert.ok(aborted);
});

test('tea requests use the selected protocol and only the room conversation, and surface errors for offline fallback', async t => {
  const history = [{ role: 'user', content: '雨停了吗？' }, { role: 'assistant', content: '还有几滴。' }, { role: 'user', content: '那就再坐一会。' }];
  let reply;
  const stub = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => reply }));
  for (const [format, payload] of [
    ['openai', { choices: [{ message: { content: '我把茶续上。' } }] }],
    ['anthropic', { content: [{ type: 'text', text: '我把茶续上。' }] }],
    ['gemini', { candidates: [{ content: { parts: [{ text: '我把茶续上。' }] } }] }],
    ['responses', { output: [{ content: [{ type: 'output_text', text: '我把茶续上。' }] }] }]
  ]) {
    reply = payload;
    assert.equal(await room.requestTeaReply({ ...profile, format }, history), '我把茶续上。');
    const [url, options] = stub.mock.calls.at(-1).arguments;
    assert.equal(url, profile.endpoint);
    assert.match(options.body, /玫瑰之女/);
    for (const m of history) assert.ok(options.body.includes(m.content));
    assert.doesNotMatch(options.body, /fixture-only/);
    assert.equal(options.redirect, 'error');
  }
  stub.mock.mockImplementation(async () => ({ ok: false }));
  await assert.rejects(room.requestTeaReply({ ...profile, format: 'openai' }, history));
  stub.mock.mockImplementation(async (_, options) => {
    assert.equal(options.signal.aborted, true);
    throw new Error('aborted');
  });
  await assert.rejects(room.requestTeaReply(profile, history, AbortSignal.abort()), /aborted/);
});

test('the room wires the V6 art, optional art slots and heroine speaker name', () => {
  const study = path.join(__dirname, '../study');
  const html = fs.readFileSync(path.join(study, 'index.html'), 'utf8');
  const files = fs.readdirSync(path.join(study, 'room-sanctuary')).filter(f => /\.(css|js)$/.test(f));
  const source = [html, ...files.map(f => fs.readFileSync(path.join(study, 'room-sanctuary', f), 'utf8'))].join('\n');
  assert.match(html, /id="room-speaker"[^>]*>\s*玫瑰之女\s*</);
  for (const [asset, rel] of [
    ['heroine_private_room_v3.webp', 'assets/room/heroine_private_room_v3.webp'],
    ['heroine_chibi_v4_q_oil.webp', 'assets/character-restricted/chibi/heroine_chibi_v4_q_oil.webp'],
    ['dialogue_box_v1_sanctuary.webp', 'assets/room/dialogue_box_v1_sanctuary.webp'],
    ['heroine_room_portrait_v2_painterly.webp', 'assets/character-restricted/portraits/heroine_room_portrait_v2_painterly.webp']
  ]) {
    assert.ok(source.includes(asset), asset + ' is used in the stage');
    assert.ok(fs.existsSync(path.join(study, rel)));
  }
  for (const asset of ['heroine_chibi_v4_walk_sheet.webp', 'heroine_room_portrait_v2_sleep.webp']) assert.ok(source.includes(asset));
  assert.ok(!source.includes('heroine_private_room_v3_4k.png'));
});

const {spawn,hotspots,isWalkable,canWalkSegment,findPath} = require('../study/room-sanctuary/navigation.js');
const at = (x,y) => ({x,y});

test('the complete stage fits desktop, portrait and short landscape views in each reading state', () => {
  const {fitStage} = require('../study/room-sanctuary/navigation.js');
  for (const [w,h] of [[320,544], [390,720], [844,276], [1100,600], [1672,941], [2560,975]]) {
    for (const [dialogue,sleep] of [[false,false], [true,false], [true,true]]) {
      const layout = fitStage(w,h,dialogue,sleep);
      assert.ok(layout.scale > 0);
      assert.ok(1672 * layout.scale <= w + 1e-8);
      assert.ok(941 * layout.scale + layout.readingSpace <= h + 1e-8);
      assert.ok(!layout.compact || !layout.low);
    }
  }
  assert.equal(fitStage(1672,941,true,false).scale,1);
  assert.equal(fitStage(390,720,true,false).readingSpace,204);
  assert.equal(fitStage(390,720,false,false).readingSpace,0);
  assert.equal(fitStage(844,276,true,false).low,true);
});

test('feet spawn on the parquet; walls, furniture, planters and the raised central rose block walking', () => {
  assert.deepEqual(spawn,at(708,480));
  assert.ok(isWalkable(spawn));
  for (const p of [at(-1,650),at(900,940),at(700,350),at(300,490),at(1100,465),
    at(430,690),at(820,622),at(1390,732),at(1550,640),at(100,765),at(1150,798),at(490,808)]) {
    assert.equal(isWalkable(p),false,JSON.stringify(p));
    assert.deepEqual(findPath(spawn,p),[]);
    assert.deepEqual(findPath(p,spawn),[]);
  }
});
test('every furniture approach is reachable from spawn and every other approach by collision-free segments', () => {
  assert.equal(new Set(hotspots.map(h=>h.id)).size,8);
  const destinations = [spawn,...hotspots.map(h=>h.approach)];
  for (const a of destinations) for (const b of destinations) {
    const path = findPath(a,b);
    assert.deepEqual(path.at(-1),b,`no route from ${JSON.stringify(a)} to ${JSON.stringify(b)}`);
    let prev = a;
    for (const p of path) {
      assert.ok(canWalkSegment(prev,p));
      for (let i=0;i<=10;i++) assert.ok(isWalkable(at(prev.x+(p.x-prev.x)*i/10,prev.y+(p.y-prev.y)*i/10)));
      prev = p;
    }
  }
});
test('path preserves exact endpoints and detours around the carpet relief at any approach angle', () => {
  const a = at(714,619), b = at(919.5,619.5);
  assert.equal(canWalkSegment(a,b),false);
  assert.ok(findPath(a,b).length>1);
  assert.deepEqual(findPath(a,b).at(-1),b);
  assert.deepEqual(findPath(spawn,at(722.3,515.8)),[at(722.3,515.8)]);
  assert.equal(canWalkSegment(at(720,577),at(906,577)),false);
});

test('dailyFortune varies across the seven slots and SleepTimer save/restore preserves active deadlines', () => {
  const roomData = require('../study/room-sanctuary/room-sanctuary-data.js');
  const map = new Map();
  const storage = {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
  const date = new Date(2026, 4, 10, 12, 0, 0);
  const titles = new Set();
  for (let slot = 0; slot < 7; slot++) {
    titles.add(roomData.dailyFortune(date, slot).title);
  }
  assert.equal(titles.size, 7);

  const drawn = roomData.drawFortune(date, storage, 3);
  assert.equal(drawn.title, roomData.dailyFortune(date, 3).title);
  assert.equal(roomData.drawFortune(date, storage, 1).title, drawn.title);

  const now = 1_780_000_000_000;
  const timer = new roomData.SleepTimer();
  timer.enter();
  assert.equal(timer.start(30, now), true);
  assert.equal(timer.save(storage), true);

  const restored = new roomData.SleepTimer();
  assert.equal(restored.restore(storage, now + 60_000), true);
  assert.equal(restored.active, true);
  assert.equal(restored.minutes, 30);
  assert.equal(restored.remaining(now + 60_000), 1740);

  const expired = new roomData.SleepTimer();
  assert.equal(expired.restore(storage, now + 31 * 60_000), false);
  assert.equal(expired.active, false);
  assert.equal(storage.getItem(`${roomData.STORAGE_KEY}/sleep`), null);
});
