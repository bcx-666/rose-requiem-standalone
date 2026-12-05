const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = require('../study/room-sanctuary/room-sanctuary-data.js');

const root = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

function createMockIDBFactory(initial = {}) {
  const stores = new Map();
  for (const [name, records] of Object.entries(initial)) {
    const map = new Map();
    for (const r of records) map.set(r.id, structuredClone(r));
    stores.set(name, map);
  }
  const upgradeCalls = [];
  const factory = {
    upgradeCalls,
    stores,
    open(name, version) {
      assert.equal(name, 'RoseRequiemDB');
      assert.equal(version, 1);
      const req = {};
      const db = {
        objectStoreNames: { contains: storeName => stores.has(storeName) },
        createObjectStore(storeName, opts) {
          assert.deepEqual(opts, { keyPath: 'id' });
          upgradeCalls.push(storeName);
          if (!stores.has(storeName)) stores.set(storeName, new Map());
          return {};
        },
        close() {},
        transaction(names, mode) {
          const tx = {
            objectStore(storeName) {
              assert.ok(names.includes(storeName));
              const map = stores.get(storeName);
              return {
                keyPath: 'id',
                getAll() {
                  const r = { result: [...map.values()].map(v => structuredClone(v)) };
                  queueMicrotask(() => r.onsuccess?.());
                  return r;
                },
                get(id) {
                  const r = { result: map.has(id) ? structuredClone(map.get(id)) : undefined };
                  queueMicrotask(() => r.onsuccess?.());
                  return r;
                },
                put(record) {
                  assert.equal(mode, 'readwrite');
                  map.set(record.id, structuredClone(record));
                },
                add(record) {
                  assert.equal(mode, 'readwrite');
                  map.set(record.id, structuredClone(record));
                },
                delete(id) {
                  assert.equal(mode, 'readwrite');
                  map.delete(id);
                }
              };
            },
            abort() {}
          };
          setImmediate(() => tx.oncomplete?.());
          return tx;
        }
      };
      queueMicrotask(() => {
        req.result = db;
        if (!stores.size) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    }
  };
  return factory;
}

test('standalone study shell exposes six gothic tabs and removes removed modules and iframe scaffolding', () => {
  const html = read('study/index.html');
  const navigation = html.match(/<nav\b[^>]*id="global-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const pages = [['welcome', 'Study'], ['theatre', 'Theatre'], ['room', 'Sanctuary'], ['tarot', 'Tarot'],
    ['observatory', 'Observatory'], ['chronicle', 'Chronicle'], ['settings', 'Settings']];
  const links = [...navigation.matchAll(/<a href="([^"]+)" data-page="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
  assert.deepEqual(links.map(([, href, view, label]) => [href, view, label]),
    pages.map(([view, label]) => [view === 'welcome' ? './' : '?view=' + view, view, label]));
  for (const [view] of pages) {
    assert.match(html, new RegExp(`<section[^>]+id="${view}-page"`));
  }
  for (const removed of ['conservatory', 'letters', 'profile', 'chat', 'circle', 'journal', 'memories', 'core-frame', 'core-page', 'core-theme']) {
    assert.doesNotMatch(html, new RegExp(`data-page="${removed}"|id="${removed}"`));
  }
  assert.doesNotMatch(html, /<iframe\b/i);
  assert.match(html, /data-utility="music"/);
  assert.match(html, /data-utility="settings"/);
  assert.match(html, /id="observatory-page"/);
  assert.match(html, /id="chronicle-page"/);
  assert.match(html, /id="settings-page"/);
  assert.doesNotMatch(html, /class="rain-home-enter"/);
  assert.match(html, /class="rain-home-return" href="\.\.\/"/);
  assert.match(html, /src="tarot\/tarot-view\.js"/);
  assert.match(html, /src="observatory\/observatory-view\.js"/);
  assert.doesNotMatch(html, /conservatory\/conservatory-view\.js|letters\/letters-view\.js/);
  assert.match(html, /assets\/character-restricted\/portraits\/heroine_room_portrait_v2_painterly\.webp/);

  const legacyFrame = 'core' + '-frame';
  const legacyPage = 'application' + '.html';
  const legacyBrand = 'Internal' + 'Beyond';
  const legacyBridge = 'paper-' + 'core:';

  const studyJs = read('study/study.js');
  assert.equal(studyJs.includes(legacyBridge), false);
  assert.equal(studyJs.includes(legacyFrame), false);
  assert.equal(studyJs.includes(legacyPage), false);
  assert.equal(studyJs.includes(legacyBrand), false);
  assert.match(studyJs, /chronicle:\s*'Chronicle'/);
  assert.match(studyJs, /settings:\s*'Settings'/);
  assert.match(studyJs, /PaperRoomSanctuary\?\.toggleMusic/);

  assert.equal(fs.existsSync(path.join(root, 'study/room')), false);
  assert.equal(fs.existsSync(path.join(root, 'study/core')), false);
  assert.equal(fs.existsSync(path.join(root, 'study/conservatory')), false);
  assert.equal(fs.existsSync(path.join(root, 'study/letters')), false);
});

test('runtime files contain zero upstream identifiers or legacy contacts', () => {
  const forbiddenTerms = [
    'Internal' + 'Beyond',
    'Sui' + '-IB',
    'application' + '.html',
    'IB-' + 'icon',
    'bg-' + 'internal',
    'bg-' + 'infernal',
    'paper-' + 'core:'
  ];
  const forbidden = new RegExp(
    [
      ...forbiddenTerms.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      '[A-Za-z0-9._%+-]+@qq\\.com'
    ].join('|'),
    'i'
  );
  const targets = [
    'index.html', 'config.js', 'tools/serve.py',
    'study/index.html', 'study/study.js', 'study/standalone-views.js', 'study/standalone-views.css',
    'study/integration.css', 'study/navigation.css',
    ...fs.readdirSync(path.join(root, 'study/room-sanctuary')).map(f => 'study/room-sanctuary/' + f),
    ...fs.readdirSync(path.join(root, 'study/tarot')).map(f => 'study/tarot/' + f),
    ...fs.readdirSync(path.join(root, 'study/observatory'))
      .filter(f => /\.(js|css)$/.test(f))
      .map(f => 'study/observatory/' + f)
  ];
  for (const rel of targets) {
    assert.doesNotMatch(read(rel), forbidden, `unexpected upstream pattern in ${rel}`);
  }
});

test('character assets are physically isolated under study/assets/character-restricted', () => {
  const restricted = path.join(root, 'study/assets/character-restricted');
  const roomRoot = path.join(root, 'study/assets/room');
  assert.ok(fs.existsSync(path.join(restricted, 'portraits/heroine_room_portrait_v2_painterly.webp')));
  assert.ok(fs.existsSync(path.join(restricted, 'chibi/heroine_chibi_v4_q_oil.webp')));
  assert.ok(fs.existsSync(path.join(restricted, 'poses/chibi_pose_tea_sip_sheet.webp')));
  assert.ok(fs.existsSync(path.join(restricted, 'live2d/rig_manifest.json')));
  assert.equal(fs.existsSync(path.join(restricted, 'live2d_dark')), false);
  assert.equal(fs.existsSync(path.join(roomRoot, 'poses')), false);
  assert.equal(fs.existsSync(path.join(roomRoot, 'live2d')), false);
  assert.ok(fs.existsSync(path.join(roomRoot, 'props/overlay_bed_quilt_front.webp')));
  assert.ok(fs.existsSync(path.join(roomRoot, 'props/overlay_tea_chair_front.webp')));
  assert.ok(fs.existsSync(path.join(roomRoot, 'props/overlay_fireside_chair_front.webp')));
});

test('RoseRequiemDB auto-upgrades stores and supports AI config, chronicle posts, and backup round-trip', async () => {
  const idb = createMockIDBFactory();
  const map = new Map();
  const storage = {
    get length() { return map.size; },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v))
  };

  const firstCfg = await data.saveAIConfig({
    name: 'Gemini 主力',
    provider: 'gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    model: 'gemini-2.5-flash',
    apiKey: 'secret-one',
    active: true
  }, idb);
  assert.deepEqual(idb.upgradeCalls, ['apiConfigs', 'posts', 'memories']);
  assert.equal((await data.readAIConfig(idb)).format, 'gemini');

  const secondCfg = await data.saveAIConfig({
    name: 'OpenAI 备用',
    provider: 'openai',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    apiKey: 'secret-two',
    active: true
  }, idb);
  assert.equal((await data.readAIConfig(idb)).model, 'gpt-4o-mini');
  assert.equal((await data.listAIConfigs(idb)).length, 2);

  await data.activateAIConfig(firstCfg.id, idb);
  assert.equal((await data.readAIConfig(idb)).model, 'gemini-2.5-flash');

  const note = await data.saveChroniclePost({ title: '玫瑰手记', subtitle: '夜雨', content: '窗前有一枝红玫瑰。' }, idb);
  assert.equal((await data.listChroniclePosts(idb)).length, 1);

  data.drawFortune(new Date(2026, 10, 8), storage);
  const safeBackup = await data.exportBackup({ includeApiKeys: false }, idb, storage);
  assert.equal(safeBackup.db.apiConfigs.length, 0);
  assert.equal(safeBackup.db.posts.length, 1);
  assert.ok(safeBackup.local['rose_requiem_room_v1/fortune/2026-11-08']);

  const fullBackup = await data.exportBackup({ includeApiKeys: true }, idb, storage);
  assert.equal(fullBackup.db.apiConfigs.length, 2);

  const freshIdb = createMockIDBFactory({ apiConfigs: [], posts: [], memories: [] });
  const freshMap = new Map();
  const freshStorage = {
    get length() { return freshMap.size; },
    key: i => [...freshMap.keys()][i] ?? null,
    getItem: k => freshMap.get(k) ?? null,
    setItem: (k, v) => freshMap.set(k, String(v))
  };
  const counts = await data.importBackup(JSON.stringify(fullBackup), freshIdb, freshStorage);
  assert.deepEqual(counts, { posts: 1, memories: 0, apiConfigs: 2, localKeys: 1 });
  assert.equal((await data.listChroniclePosts(freshIdb))[0].id, note.id);
  assert.equal(data.listFortunes(freshStorage).length, 1);

  await data.deleteAIConfig(secondCfg.id, idb);
  await data.deleteChroniclePost(note.id, idb);
  assert.equal((await data.listAIConfigs(idb)).length, 1);
  assert.equal((await data.listChroniclePosts(idb)).length, 0);
});

test('exportBackup strips voice API keys unless requested, rejects DB errors, and inspectBackup/importBackup enforce strict validation', async () => {
  const idb = createMockIDBFactory({
    apiConfigs: [{
      id: 'cfg_1',
      provider: 'gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
      model: 'gemini-4-hydrogen',
      apiKey: 'secret-db-key'
    }],
    posts: [{ id: 'note_1', title: '夜雨手记', content: '窗外微雨。', locked: false }],
    memories: []
  });

  const backing = new Map([
    ['rose_requiem_room_v1/voice/config', JSON.stringify({
      provider: 'gemini-live',
      apiKey: 'AIza-voice-secret',
      apiKeys: { 'gemini-live': 'AIza-voice-secret', 'openai-realtime': 'sk-voice-secret' },
      voiceName: 'Aoede'
    })],
    ['rose_requiem_room_v1/fortune/2026-12-04', '铜壶初沸']
  ]);
  const storage = {
    get length() { return backing.size; },
    key: i => [...backing.keys()][i] ?? null,
    getItem: k => backing.get(k) ?? null,
    setItem: (k, v) => backing.set(k, String(v))
  };

  const safeBackup = await data.exportBackup({ includeApiKeys: false }, idb, storage);
  assert.equal(safeBackup.db.apiConfigs.length, 0);
  const safeVoice = JSON.parse(safeBackup.local['rose_requiem_room_v1/voice/config']);
  assert.equal(safeVoice.apiKey, '');
  assert.equal(safeVoice.apiKeys, undefined);
  assert.equal(safeVoice.voiceName, 'Aoede');

  const fullBackup = await data.exportBackup({ includeApiKeys: true }, idb, storage);
  assert.equal(fullBackup.db.apiConfigs.length, 1);
  const fullVoice = JSON.parse(fullBackup.local['rose_requiem_room_v1/voice/config']);
  assert.equal(fullVoice.apiKey, 'AIza-voice-secret');
  assert.equal(fullVoice.apiKeys['openai-realtime'], 'sk-voice-secret');

  // Unparseable voice config string must be dropped rather than leaked when includeApiKeys is false
  const corruptBacking = new Map([['rose_requiem_room_v1/voice/config', '{broken-secret-raw']]);
  const corruptStorage = {
    get length() { return corruptBacking.size; },
    key: i => [...corruptBacking.keys()][i] ?? null,
    getItem: k => corruptBacking.get(k) ?? null,
    setItem: (k, v) => corruptBacking.set(k, String(v))
  };
  const corruptSafeBackup = await data.exportBackup({ includeApiKeys: false }, idb, corruptStorage);
  assert.equal(corruptSafeBackup.local['rose_requiem_room_v1/voice/config'], undefined);

  // IndexedDB failure must reject export rather than silently exporting empty data
  const brokenIdb = {
    open() {
      const req = {};
      queueMicrotask(() => req.onerror?.());
      return req;
    }
  };
  await assert.rejects(
    data.exportBackup({ includeApiKeys: false }, brokenIdb, storage),
    /导出已中止/
  );

  // inspectBackup detects keys and reports counts
  const inspection = data.inspectBackup(JSON.stringify(fullBackup));
  assert.equal(inspection.hasApiKeys, true);
  assert.equal(inspection.hasVoiceApiKey, true);
  assert.deepEqual(inspection.counts, { posts: 1, memories: 0, apiConfigs: 1, localKeys: 2 });

  // importBackup({ includeApiKeys: false }) omits apiConfigs and strips voice keys
  const targetIdb = createMockIDBFactory({ apiConfigs: [], posts: [], memories: [] });
  const targetMap = new Map();
  const targetStorage = {
    get length() { return targetMap.size; },
    key: i => [...targetMap.keys()][i] ?? null,
    getItem: k => targetMap.get(k) ?? null,
    setItem: (k, v) => targetMap.set(k, String(v))
  };
  const noKeyCounts = await data.importBackup(JSON.stringify(fullBackup), targetIdb, targetStorage, { includeApiKeys: false });
  assert.equal(noKeyCounts.apiConfigs, 0);
  assert.equal(noKeyCounts.posts, 1);
  assert.equal((await data.listAIConfigs(targetIdb)).length, 0);
  const importedVoice = JSON.parse(targetMap.get('rose_requiem_room_v1/voice/config'));
  assert.equal(importedVoice.apiKey, '');
  assert.equal(importedVoice.apiKeys, undefined);

  // Validation rejects invalid app, future schemaVersion, oversized input, and unsafe endpoints
  await assert.rejects(data.importBackup(JSON.stringify({ app: 'OtherApp', db: {} })), /有效的 Rose Requiem/);
  await assert.rejects(data.importBackup(JSON.stringify({ app: 'RoseRequiem', schemaVersion: 99, db: {} })), /版本高于/);
  assert.throws(() => data.inspectBackup('x'.repeat(10 * 1024 * 1024 + 1)), /过大/);

  const badEndpointPayload = {
    app: 'RoseRequiem',
    schemaVersion: 1,
    db: {
      posts: [],
      memories: [],
      apiConfigs: [{
        id: 'evil_1',
        endpoint: 'javascript:alert(1)',
        apiKey: 'k',
        model: 'm'
      }]
    },
    local: {}
  };
  const unsafeRes = data.inspectBackup(badEndpointPayload);
  assert.equal(unsafeRes.counts.apiConfigs, 0);
});
