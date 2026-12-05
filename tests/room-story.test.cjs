const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const story = require('../study/room-sanctuary/story-data.js');

function store() {
  const records = new Map();
  return {
    get length() { return records.size; },
    key: index => Array.from(records.keys())[index],
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key)
  };
}
function finish(session) {
  while (!session.acts.at(-1).isEnding) {
    session = story.advanceOffline(session, session.acts.at(-1).choices[0]);
  }
  return session;
}
test('three collected books have complete six-act routes, two choices at every fork and two distinct seals', () => {
  assert.equal(story.stories.length, 3);
  for (const book of story.stories) {
    let routes = 0;
    const nodes = new Set(), seals = new Set();
    function walk(session) {
      const scene = session.acts.at(-1);
      const n = session.acts.length;
      nodes.add(n + '/' + scene.node);
      assert.ok(n <= 7);
      assert.ok(story.moods.includes(scene.mood) && story.atmospheres.includes(scene.atmosphere));
      assert.ok(scene.narration.length >= 20);
      if (scene.isEnding) {
        routes++;
        seals.add(scene.endingTitle);
        assert.equal(n, 6);
        assert.deepEqual(scene.choices, []);
        assert.ok(scene.quote.length >= 8);
        assert.equal(story.advanceOffline(session, '继续'), session);
        return;
      }
      assert.equal(new Set(scene.choices).size, 2);
      for (const reply of scene.choices) {
        const next = story.advanceOffline(session, reply);
        assert.equal(next.acts.length, n + 1);
        assert.equal(next.acts.at(-1).response, reply);
        assert.equal(session.acts.length, n);
        walk(next);
      }
    }
    walk(story.startOffline(book.id));
    assert.equal(nodes.size, book.chapters.flat().length);
    assert.equal(routes, 32);
    assert.equal(seals.size, 2);
  }
});

test('story parser accepts JSON, fenced JSON and prose-enclosed JSON with escaped characters', () => {
  const payload = {title: '雨窗', narration: '雨写了一个“来”字。\n她说 "好"。', mood: 'curious',
    atmosphere: 'rain', choices: ['读一读', '添一笔'], isEnding: false};
  for (const raw of [payload, JSON.stringify(payload), '```json\n' + JSON.stringify(payload) + '\n```',
    '书页展开了。\n' + JSON.stringify(payload) + '\n剧终前']) {
    const scene = story.parseScene(raw, 3);
    assert.equal(scene.narration, payload.narration);
    assert.equal(scene.title, payload.title);
    assert.equal(scene.mood, 'curious');
    assert.equal(scene.atmosphere, 'rain');
    assert.deepEqual(scene.choices, payload.choices);
  }
});
test('truncated JSON, single quotes, inline directions and unstructured prose stay playable', () => {
  const broken = '{ title: "灯" narration: "她说：\\"好\\"。" mood: "gentle", atmosphere: "moon", choices: ["留下", "离开"';
  const recovered = story.parseScene(broken, 2);
  assert.equal(recovered.narration, '她说："好"。');
  assert.equal(recovered.mood, 'gentle');
  assert.equal(recovered.atmosphere, 'moon');
  assert.deepEqual(recovered.choices, ['留下', '离开']);
  assert.equal(story.parseScene("{'narration':'风止了。','mood':'sleepy'}").mood, 'sleepy');
  assert.equal(story.parseScene('{"narration":"才刚翻开书').narration, '才刚翻开书');
  assert.equal(story.parseScene('门环背面刻着 {R}。').narration, '门环背面刻着 {R}。');
  const tagged = story.parseScene('[mood:curious]窗棂沾了一滴露。[atmosphere:mist]');
  assert.deepEqual([tagged.narration, tagged.mood, tagged.atmosphere], ['窗棂沾了一滴露。', 'curious', 'mist']);
  for (const raw of ['窗棂沾了一滴露。', {narration: '灯还亮着。', mood: 'invalid', choices: ['好', '好', 42]}, '', null, '{}']) {
    const scene = story.parseScene(raw);
    assert.ok(scene.narration.length);
    assert.ok(scene.choices.length >= 2 && new Set(scene.choices).size === scene.choices.length);
    assert.equal(scene.mood, 'neutral');
    assert.equal(scene.atmosphere, 'hearth');
    assert.equal(scene.isEnding, false);
  }
});
test('AI respects a five-act minimum, closes at the target on plain text and cannot exceed seven acts', () => {
  const early = {narration: '她把书放在你手边。', isEnding: true, endingTitle: '烛下新页', quote: '下一页留给你。'};
  const session = story.startAI('邮票');
  let s = session;
  for (let i = 1; i <= 5; i++) {
    s = story.appendAI(s, early, i === 1 ? '' : '我想把信寄出去');
    assert.equal(s.acts.length, i);
    assert.equal(s.acts.at(-1).isEnding, i === 5);
  }
  assert.equal(s.acts.at(-1).endingTitle, early.endingTitle);
  assert.equal(story.appendAI(s, '再来一幕'), s);
  assert.equal(session.acts.length, 0);
  assert.equal(story.parseScene('你想去哪里？', 5, 6).isEnding, false);
  const capped = story.parseScene('你想去哪里？', 6, 6);
  assert.ok(capped.isEnding && capped.endingTitle && capped.quote);
  assert.match(capped.narration, /合上/);
  assert.deepEqual(capped.choices, []);
  assert.equal(story.parseScene('我们沿着小径走。', 6, 9).isEnding, false);
  assert.equal(story.parseScene('我们沿着小径走。', 7, 9).isEnding, true);
});

test('selected inspiration survives offline adaptation and fallback preserves every prior act at any point', () => {
  const note = {title: '雨中候车', excerpt: '玻璃上滑下来一弯小月亮。', privateMetadata: 'unused'};
  for (let prior = 0; prior < 6; prior++) {
    let s = story.startAI('旧信与玫瑰园', note);
    assert.deepEqual(Object.keys(s.inspiration).sort(), ['excerpt', 'title']);
    for (let i = 0; i < prior; i++) s = story.appendAI(s, '玻璃窗里的灯又亮了一盏。', i ? '擦亮玻璃' : '');
    const recovered = story.fallback(s, prior ? '续上刚才的半句' : '');
    assert.equal(recovered.id, s.id);
    assert.equal(recovered.mode, 'offline');
    assert.equal(recovered.source, '手记改编');
    assert.equal(recovered.acts.length, prior + 1);
    assert.deepEqual(recovered.acts.slice(0, prior), s.acts);
    assert.ok(recovered.acts.at(-1).narration.includes(note.excerpt));
    assert.equal(finish(recovered).acts.length, 6);
  }
  assert.equal(story.fallback(story.startAI('壁炉童话')).storyId, 'music');
  assert.equal(story.fallback(story.startAI('月下失物回响')).storyId, 'winter');
});

test('saved choice resumes exactly; closing an older episode cannot erase a new draft', () => {
  const local = store();
  const a = story.startOffline('winter');
  const b = story.advanceOffline(a, a.acts[0].choices[1]);
  assert.equal(story.collectBookmark(b, local), null);
  assert.equal(story.saveSession(b, local), true);
  assert.deepEqual(story.loadSession(local), b);
  const next = story.startAI('雨夜');
  story.saveSession(next, local);
  story.clearSession(a.id, local);
  assert.deepEqual(story.loadSession(local), next);
  story.clearSession(next.id, local);
  assert.equal(story.loadSession(local), null);
  local.setItem('rose_requiem_room_v1/story/current', '{bad');
  assert.equal(story.loadSession(local), null);
  local.setItem('rose_requiem_room_v1/story/current', JSON.stringify({...b, storyId: '__proto__'}));
  assert.equal(story.loadSession(local), null);
});
test('bookmark collection is idempotent and a three-act epilogue adds a new transcript to the shelf', () => {
  const local = store();
  local.setItem('rose_requiem_room_v1/wardrobe', 'unrelated');
  const complete = finish(story.startOffline('music'));
  const date = new Date(2026, 10, 3, 23, 58);
  const original = story.collectBookmark(complete, local, date);
  assert.deepEqual(story.collectBookmark(complete, local, new Date(2026, 10, 4)), original);
  assert.equal(original.date, '2026-11-03');
  assert.match(original.id, /^\d+_[a-f0-9]{32}$/);
  const epilogue = story.startEpilogue(original);
  assert.notEqual(epilogue.id, original.id);
  assert.equal(epilogue.parentId, original.id);
  assert.ok(epilogue.acts[0].narration.includes(original.quote));
  assert.equal(story.saveSession(epilogue, local), true);
  const epilogueMark = story.collectBookmark(finish(story.loadSession(local)), local, new Date(2026, 10, 4));
  assert.equal(epilogueMark.acts.length, 3);
  assert.deepEqual(story.listBookmarks(local), [epilogueMark, original]);
  assert.equal(local.getItem('rose_requiem_room_v1/wardrobe'), 'unrelated');
});

test('live epilogues carry the actual ending, close on act three and can recover locally on any extra turn', () => {
  const local = store();
  let original = story.startAI('银色纽扣');
  while (!original.acts.at(-1)?.isEnding) {
    original = story.appendAI(original, {narration: '银扣回到衣领，旧斗篷又能穿了。', isEnding: true,
      endingTitle: '银扣归衣', quote: '补一针，冬天就暖一点。'}, original.acts.length ? '穿起它' : '');
  }
  const bookmark = story.collectBookmark(original, local);
  const saved = structuredClone(bookmark);
  const oldBookmark = {...bookmark};
  delete oldBookmark.mode;
  for (let failAt = 0; failAt <= 3; failAt++) {
    let extra = story.startEpilogue(oldBookmark);
    assert.equal(extra.mode, 'ai');
    assert.equal(extra.target, 3);
    assert.deepEqual(extra.epilogue.acts, [{narration: original.acts.at(-1).narration}]);
    for (let i = 0; i < failAt; i++) {
      extra = story.appendAI(extra, {narration: '斗篷又过了一个冬天。', isEnding: true}, i ? '添一道针脚' : '');
      assert.equal(extra.acts.at(-1).isEnding, i === 2);
      assert.ok(story.saveSession(extra, local));
    }
    if (failAt < 3) {
      const earlier = extra.acts.slice();
      extra = story.fallback(extra, failAt ? '把针线递给她' : '');
      assert.equal(extra.mode, 'offline');
      assert.ok(story.saveSession(extra, local));
      assert.deepEqual(extra.acts.slice(0, failAt), earlier);
      extra = finish(story.loadSession(local));
    }
    const mark = story.collectBookmark(extra, local);
    assert.equal(mark.acts.length, 3);
    assert.equal(mark.parentId, bookmark.id);
  }
  assert.deepEqual(bookmark, saved);
  assert.equal(story.listBookmarks(local).length, 5);
  assert.equal(story.startEpilogue({...oldBookmark, source: '手记改编'}).mode, 'offline');
});

function theaterFixture(services) {
  class Element {
    constructor() { this.children = []; this.hidden = false; this.value = ''; }
    replaceChildren() { this.children.length = 0; }
    append(child) { this.children.push(child); }
    get firstElementChild() { return this.children[0]; }
    focus() { this.focused = true; }
  }
  const ids = ['story-theater', 'story-choices', 'story-free', 'story-notice', 'story-chapter-title', 'story-exit'];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  const form = new Element(), input = new Element();
  nodes['story-free'].querySelector = () => form;
  form.querySelector = () => input;
  const local = store();
  const seen = {narrations: [], lighting: [], rewards: [], exits: [], local, nodes, form, input};
  const window = {
    RoseStoryData: {...story, saveSession: s => story.saveSession(s, local),
      clearSession: id => story.clearSession(id, local), collectBookmark: s => story.collectBookmark(s, local)},
    RoseStoryServices: services, RoseStoryStage: {textPages: text => [text]},
    RoseStoryLibrary: {create: ({play}) => ({
      setup: () => play(story.startAI('炉边夜话')), shelf: () => play(story.startOffline('letter')),
      reward: bookmark => seen.rewards.push(bookmark)
    })}
  };
  const doc = {getElementById: id => nodes[id], createElement: () => new Element()};
  const source = fs.readFileSync(path.join(__dirname, '../study/room-sanctuary/story.js'), 'utf8');
  vm.runInNewContext(source, {window, document: doc, AbortController});
  seen.controller = window.RoseStory.create({
    closeSheet() {},
    narrate(pages, ready) { seen.narrations.push(pages.join('')); ready(); },
    lighting(atmosphere, mood) { seen.lighting.push([atmosphere, mood]); },
    leave(focus) { seen.exits.push(focus); }
  });
  return seen;
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('desk entry drives the stage through six scenes and saves an independently readable reward', () => {
  const ui = theaterFixture({});
  ui.controller.shelf();
  assert.ok(ui.controller.active);
  const choices = ui.nodes['story-choices'];
  for (let i = 1; i < 6; i++) {
    assert.equal(story.loadSession(ui.local).acts.length, i);
    assert.equal(choices.children.length, 2);
    assert.equal(ui.nodes['story-free'].hidden, true);
    choices.children[i % 2].onclick();
  }
  assert.equal(choices.children.length, 1);
  choices.firstElementChild.onclick();
  assert.equal(ui.controller.active, false);
  assert.equal(ui.nodes['story-theater'].hidden, true);
  assert.equal(ui.narrations.length, 6);
  assert.equal(ui.lighting.length, 6);
  assert.equal(ui.rewards[0].acts.length, 6);
  assert.deepEqual(story.listBookmarks(ui.local), ui.rewards);
  assert.equal(story.loadSession(ui.local), null);
});

test('fireside stage sends a free-text response, preserves its transcript on API failure, and closes to a resumable fold', async () => {
  const calls = [];
  const ui = theaterFixture({
    readAIConfig: async () => ({}),
    requestScene: async (_, request) => {
      calls.push(request);
      if (calls.length > 1) throw new Error('offline fixture');
      return '[mood:curious][atmosphere:moon]钟声停下了。';
    }
  });
  ui.controller.setup();
  await settle();
  assert.equal(ui.nodes['story-free'].hidden, false);
  assert.deepEqual(ui.lighting.at(-1), ['moon', 'curious']);
  ui.input.value = '把钟拨慢一格';
  ui.form.onsubmit({preventDefault() {}});
  await settle();
  assert.equal(calls[1].response, '把钟拨慢一格');
  assert.match(ui.nodes['story-notice'].textContent, /典藏/);
  assert.equal(ui.nodes['story-free'].hidden, true);
  ui.nodes['story-exit'].onclick();
  const saved = story.loadSession(ui.local);
  assert.equal(saved.mode, 'offline');
  assert.deepEqual(saved.acts.map(act => act.response), ['', '把钟拨慢一格']);
  assert.equal(finish(saved).acts.length, 6);
});

test('turn cancellation prevents a late AI answer from replacing another book or overwriting its draft', async () => {
  let send, pending;
  const ui = theaterFixture({
    readAIConfig: async () => ({}),
    requestScene: (_, __, signal) => { pending = signal; return new Promise(resolve => { send = resolve; }); }
  });
  ui.controller.setup();
  await settle();
  ui.controller.exit(false);
  assert.ok(pending.aborted);
  ui.controller.shelf();
  const saved = story.loadSession(ui.local);
  send('这是上一卷的回信。');
  await settle();
  assert.deepEqual(story.loadSession(ui.local), saved);
  assert.equal(ui.narrations.length, 1);
  assert.equal(ui.nodes['story-free'].hidden, true);
});

test('whole-story graph supports 3 choices per act, arbitrary endings, cycle repair, and zero-latency playback', async () => {
  const graphPayload = {
    title: '八点四十五分的钟摆',
    start: 'n1',
    nodes: {
      n1: {
        narration: '雨点敲在落地钟的玻璃上，指针死死停在八点四十五分。',
        mood: 'curious', atmosphere: 'rain',
        choices: [
          { label: '推开客厅双开门', next: 'n2a' },
          { label: '检查钟摆背面', next: 'n2b' },
          { label: '转身走回雨夜', next: 'e_early' }
        ]
      },
      n2a: {
        narration: '长桌旁坐着三位不肯抬头的客人，银杯里冒着冷雾。',
        mood: 'neutral', atmosphere: 'mist',
        choices: [
          { label: '向老管家发问', next: 'e1' },
          { label: '掀开银色餐盖', next: 'e2' },
          { label: '回到门厅（测试环修复）', next: 'n1' }
        ]
      },
      n2b: {
        narration: '钟壳暗格里压着一张泛黄名单，写着四个名字。',
        mood: 'gentle', atmosphere: 'hearth',
        choices: [
          { label: '划掉最后一个名字', next: 'e3' },
          { label: '将名单投进壁炉', next: 'e4' },
          { label: '把名单藏进大衣', next: 'e2' }
        ]
      },
      e_early: { narration: '你退回暴雨之中，身后的铁门悄无声息落锁。', mood: 'sleepy', atmosphere: 'rain', isEnding: true, endingTitle: '门外之人', quote: '雨停前不要回头。' },
      e1: { narration: '老管家合上怀表，替你留了一盏走廊壁灯。', mood: 'gentle', atmosphere: 'hearth', isEnding: true, endingTitle: '守夜人的回音', quote: '钟停了，守夜还在继续。' },
      e2: { narration: '餐盖下只放着一枚沾露的暗红玫瑰与旧钥匙。', mood: 'curious', atmosphere: 'moon', isEnding: true, endingTitle: '银盘玫瑰', quote: '钥匙一直等你来拿。' },
      e3: { narration: '墨迹干透时，落地钟终于轻轻走过八点四十六分。', mood: 'gentle', atmosphere: 'moon', isEnding: true, endingTitle: '重新走动的表盘', quote: '这一分钟来得太晚，却正好。' },
      e4: { narration: '火光吞没纸页，灰烬在炉口盘旋成一圈红瓣。', mood: 'sleepy', atmosphere: 'hearth', isEnding: true, endingTitle: '灰烬之约', quote: '烧掉名字，才能留住人。' }
    }
  };
  let graphCalls = 0, sceneCalls = 0;
  const ui = theaterFixture({
    readAIConfig: async () => ({ endpoint: 'https://example.test', apiKey: 'k', model: 'm', format: 'openai' }),
    requestStoryGraph: async () => { graphCalls++; return JSON.stringify(graphPayload); },
    requestScene: async () => { sceneCalls++; return JSON.stringify({ narration: '即兴续写。', mood: 'gentle', atmosphere: 'moon', choices: ['继续', '告别'] }); }
  });
  ui.controller.setup();
  await settle();
  assert.equal(graphCalls, 1);
  assert.equal(sceneCalls, 0);
  assert.equal(ui.nodes['story-choices'].children.length, 3);
  assert.match(ui.nodes['story-chapter-title'].textContent, /共 5 结局/);

  // Advance synchronously through pre-generated chain with ZERO additional API calls.
  ui.nodes['story-choices'].children[1].onclick(); // n1 -> n2b
  assert.equal(graphCalls, 1);
  assert.equal(sceneCalls, 0);
  assert.equal(ui.nodes['story-choices'].children.length, 3);
  const midSaved = story.loadSession(ui.local);
  assert.equal(midSaved.graphNode, 'n2b');
  assert.equal(midSaved.graph.endingCount, 5);

  ui.nodes['story-choices'].children[0].onclick(); // n2b -> e3 (ending)
  assert.equal(graphCalls, 1);
  assert.equal(sceneCalls, 0);
  assert.equal(ui.nodes['story-choices'].children.length, 1); // 拾起故事书签
  ui.nodes['story-choices'].firstElementChild.onclick();
  assert.equal(ui.rewards.length, 1);
  assert.equal(ui.rewards[0].endingTitle, '重新走动的表盘');

  // Verify restartGraph starts a fresh branch with 0 extra API calls and early ending works.
  const restarted = story.restartGraph(midSaved);
  assert.equal(restarted.acts.length, 1);
  const early = story.advanceGraph(restarted, '转身走回雨夜');
  assert.equal(early.acts.length, 2);
  assert.equal(early.acts.at(-1).isEnding, true);
  assert.equal(early.acts.at(-1).endingTitle, '门外之人');
  assert.equal(story.saveSession(early, ui.local), true);
  assert.ok(story.collectBookmark(early, ui.local));
});

test('storybook automatically narrates acts, stops on transition/exit, toggles auto-read, and handles voice branch selection', async () => {
  const voiceMod = require('../study/manor-voice.js');
  class Element {
    constructor() { this.children = []; this.hidden = false; this.value = ''; this.attrs = {}; this.classes = new Set(); }
    replaceChildren() { this.children.length = 0; }
    append(child) { this.children.push(child); }
    get firstElementChild() { return this.children[0]; }
    focus() { this.focused = true; }
    setAttribute(k, v) { this.attrs[k] = v; }
    get classList() {
      return { toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)) };
    }
  }
  const ids = [
    'story-theater', 'story-choices', 'story-free', 'story-notice', 'story-chapter-title', 'story-exit',
    'story-voice-toggle', 'story-voice-replay', 'story-voice-mic', 'story-free-mic'
  ];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  const form = new Element(), input = new Element();
  nodes['story-free'].querySelector = () => form;
  form.querySelector = () => input;
  const local = store();
  let autoSpeak = true;
  const spoken = [];
  let stopCount = 0;
  const windowObj = {
    RoseStoryData: {
      ...story,
      saveSession: s => story.saveSession(s, local),
      clearSession: id => story.clearSession(id, local),
      collectBookmark: s => story.collectBookmark(s, local)
    },
    RoseStoryServices: {},
    RoseStoryStage: { textPages: text => [text] },
    RoseStoryLibrary: {
      create: ({ play }) => ({
        setup: () => play(story.startAI('炉边夜话')),
        shelf: () => play(story.startOffline('letter')),
        reward: () => {}
      })
    },
    RoseManorVoice: {
      getConfig: () => ({ storyAutoSpeak: autoSpeak }),
      saveConfig: patch => { if (typeof patch?.storyAutoSpeak === 'boolean') autoSpeak = patch.storyAutoSpeak; },
      subscribe: () => () => {},
      matchStoryVoiceChoice: voiceMod.matchStoryVoiceChoice,
      stopSpeaking: () => { stopCount++; }
    }
  };
  const doc = { getElementById: id => nodes[id], createElement: () => new Element() };
  const source = fs.readFileSync(path.join(__dirname, '../study/room-sanctuary/story.js'), 'utf8');
  vm.runInNewContext(source, { window: windowObj, document: doc, AbortController });
  const ctrl = windowObj.RoseStory.create({
    closeSheet() {},
    narrate(pages, ready) { ready(); },
    lighting() {},
    leave() {},
    speakStory(text, opts) {
      spoken.push({ text, mood: opts.mood });
      opts.onEngine?.('gemini-tts', 'Gemini 3.8 TTS · Aoede');
      opts.onSpeakingChange?.(true);
      opts.onSpeakingChange?.(false);
      return Promise.resolve(true);
    },
    stopStoryVoice() { stopCount++; }
  });

  ctrl.shelf();
  await settle();
  assert.equal(spoken.length, 1);
  assert.equal(nodes['story-voice-toggle'].textContent, '语音：开');

  // Voice transcript picks the second choice directly
  const firstActChoices = story.loadSession(local).acts.at(-1).choices;
  assert.equal(ctrl.handleVoiceTranscript('选第二个'), true);
  await settle();
  assert.equal(story.loadSession(local).acts.length, 2);
  assert.equal(story.loadSession(local).acts.at(-1).response, firstActChoices[1]);
  assert.equal(spoken.length, 2);

  // Turning auto-read off stops auto-narrating on next choice, while replay button still reads on demand
  nodes['story-voice-toggle'].onclick();
  assert.equal(autoSpeak, false);
  assert.equal(nodes['story-voice-toggle'].textContent, '语音：关');
  nodes['story-choices'].children[0].onclick();
  await settle();
  assert.equal(spoken.length, 2);
  nodes['story-voice-replay'].onclick();
  await settle();
  assert.equal(spoken.length, 3);

  const stopsBeforeExit = stopCount;
  ctrl.exit();
  assert.ok(stopCount > stopsBeforeExit);
});

test('free-text submission exits a deep story graph cleanly up to 12 acts and offlineAct clamps chapter depth', async () => {
  const graphPayload = {
    title: '暴雨夜的长廊',
    start: 'g1',
    nodes: {
      g1: { narration: '第一幕。', mood: 'curious', atmosphere: 'rain', choices: [{ label: '继续前进', next: 'g2' }] },
      g2: { narration: '第二幕。', mood: 'neutral', atmosphere: 'rain', choices: [{ label: '推开铜门', next: 'g3' }] },
      g3: { narration: '第三幕。', mood: 'gentle', atmosphere: 'hearth', choices: [{ label: '走上阶梯', next: 'g4' }] },
      g4: { narration: '第四幕。', mood: 'curious', atmosphere: 'moon', choices: [{ label: '点亮烛台', next: 'g5' }] },
      g5: { narration: '第五幕。', mood: 'neutral', atmosphere: 'hearth', choices: [{ label: '靠近窗台', next: 'g6' }] },
      g6: { narration: '第六幕。', mood: 'gentle', atmosphere: 'moon', choices: [{ label: '拨开帷幕', next: 'end' }] },
      end: { narration: '终幕。', mood: 'sleepy', atmosphere: 'hearth', isEnding: true, endingTitle: '廊尽之处', quote: '灯始终亮着。' }
    }
  };
  let aiCalls = 0;
  const ui = theaterFixture({
    readAIConfig: async () => ({ endpoint: 'https://example.test', apiKey: 'k', model: 'm', format: 'openai' }),
    requestStoryGraph: async () => JSON.stringify(graphPayload),
    requestScene: async () => {
      aiCalls++;
      return JSON.stringify({
        narration: `自由续写第 ${aiCalls} 幕。`,
        mood: 'gentle',
        atmosphere: 'moon',
        choices: ['继续追问', '先听雨声']
      });
    }
  });
  ui.controller.setup();
  await settle();
  for (let i = 0; i < 5; i++) {
    ui.nodes['story-choices'].children[0].onclick();
  }
  const beforeFree = story.loadSession(ui.local);
  assert.equal(beforeFree.acts.length, 6);
  assert.ok(beforeFree.graph);

  ui.input.value = '我想先问问墙上的画';
  ui.form.onsubmit({ preventDefault() {} });
  await settle();

  const afterFree = story.loadSession(ui.local);
  assert.equal(aiCalls, 1);
  assert.equal(afterFree.graph, null);
  assert.equal(afterFree.acts.length, 7);
  assert.equal(afterFree.target, 7);
  assert.equal(story.saveSession(afterFree, ui.local), true);
  assert.equal(story.loadSession(ui.local)?.acts.length, 7);

  const deepAI = {
    ...afterFree,
    acts: Array.from({ length: 10 }, (_, idx) => ({ ...afterFree.acts[0], response: `步骤${idx}` })),
    target: 11
  };
  assert.equal(story.saveSession(deepAI, ui.local), true);
  const fallen = story.fallback(deepAI, '继续倾听');
  assert.equal(fallen.acts.length, 11);
  assert.equal(typeof fallen.acts.at(-1).narration, 'string');
  assert.ok(fallen.acts.at(-1).narration.length > 0);
});
