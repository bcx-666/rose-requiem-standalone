'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const manorAI = require('../study/manor-ai.js');

function mockStorage(seed = {}) {
  const entries = new Map(Object.entries(seed));
  return {
    get length() { return entries.size; },
    key: index => [...entries.keys()][index] ?? null,
    getItem: key => entries.get(key) ?? null,
    setItem: (key, val) => entries.set(key, String(val))
  };
}

test('collectManorContext aggregates persona, weather, and tarot safely', () => {
  const store = mockStorage({
    [manorAI.STORAGE_KEYS.persona]: 'dark',
    [manorAI.STORAGE_KEYS.weather]: 'storm',
    [manorAI.STORAGE_KEYS.tarot]: JSON.stringify([{
      spreadTitle: '圣三角',
      question: '今夜如何抉择',
      cards: [{ card: { zhName: '高塔' }, orientation: '逆位' }]
    }])
  });

  const ctx = manorAI.collectManorContext(store);
  assert.equal(ctx.persona, 'dark');
  assert.equal(ctx.personaLabel, '午夜荆棘');
  assert.equal(ctx.weatherId, 'storm');
  assert.equal(ctx.weatherLabel, '夜雷暴雨');
  assert.equal(ctx.tarot.spreadTitle, '圣三角');
  assert.deepEqual(ctx.tarot.cards, ['高塔(逆位)']);

  const summary = manorAI.formatContextSummary(ctx);
  assert.match(summary, /夜雷暴雨/);
  assert.match(summary, /午夜荆棘/);
  assert.match(summary, /高塔\(逆位\)/);
});

test('Tarot follow-up prompt and offline answers reflect focused card and dual voices', () => {
  const reading = {
    spreadTitle: '圣三角',
    question: '前路何去何从',
    summary: '先稳住步伐。',
    cards: [{
      slotIndex: 1,
      position: '当下之境',
      orientation: '逆位',
      keywords: ['偏航', '失控'],
      card: { numeral: 'VII', zhName: '战车' }
    }]
  };
  const prompt = manorAI.buildTarotFollowupPrompt({
    reading,
    focusCard: reading.cards[0],
    history: [{ q: '第一问', a: '先停步。' }],
    question: '为什么落在当下？',
    persona: 'dark',
    context: { weatherLabel: '夜雷暴雨', personaLabel: '午夜荆棘' }
  });
  assert.match(prompt.systemPrompt, /午夜荆棘/);
  assert.match(prompt.systemPrompt, /夜雷暴雨/);
  assert.equal(prompt.messages.at(-1).content, '为什么落在当下？');

  const classicReply = manorAI.offlineTarotFollowup({ reading, focusCard: reading.cards[0], question: '怎么破局？', persona: 'classic' });
  const darkReply = manorAI.offlineTarotFollowup({ reading, focusCard: reading.cards[0], question: '怎么破局？', persona: 'dark' });
  assert.match(classicReply, /战车（逆位）/);
  assert.match(darkReply, /战车（逆位）/);
  assert.notEqual(classicReply, darkReply);
});

test('streamOfflineText streams cleanly and honours abort signals', async () => {
  // Reduced-motion instant stream
  let seen = '';
  const instant = await manorAI.streamOfflineText('落墨成章', {
    reduced: true,
    onDelta: (_, full) => { seen = full; }
  });
  assert.equal(instant, '落墨成章');
  assert.equal(seen, '落墨成章');

  // Abort cancellation during progressive stream
  const ctrl = new AbortController();
  ctrl.abort();
  const aborted = await manorAI.streamOfflineText('不会被完整输出', { signal: ctrl.signal });
  assert.equal(aborted, '');
});

test('collectManorContext aggregates observatory, fortune, filtered chronicle notes, and honors memoryPrefs', () => {
  const store = mockStorage({
    [manorAI.STORAGE_KEYS.persona]: 'classic',
    [manorAI.STORAGE_KEYS.weather]: 'snow',
    [manorAI.STORAGE_KEYS.observatoryProfile]: JSON.stringify({
      label: '观测者',
      dateStr: '1998-06-21',
      timeStr: '20:30',
      cityName: '北京',
      bigThree: '太阳巨蟹座 · 月亮双子座 · 上升水瓶座'
    }),
    [manorAI.STORAGE_KEYS.observatorySnapshot]: JSON.stringify({
      mode: 'transit',
      moonPhase: '满月 · 望舒',
      illumination: 99,
      retrograde: ['水星'],
      topAspect: '金星拱木星(1.2°)'
    }),
    'rose_requiem_room_v1/fortune/2026-12-01': '铜壶初沸'
  });

  const ctx = manorAI.collectManorContext(store, {
    chronicleNotes: [
      { title: '加密秘密', category: '🔒 密码日记本', content: '不应被带入上下文', locked: false },
      { title: '锁定片段', category: '玫瑰庄园', content: '锁定内容不应带入', locked: true },
      { title: '夜雨随笔', category: '黄铜星象台', content: '今夜听雨整理了近期行运笔记。', locked: false }
    ]
  });

  assert.equal(ctx.observatoryProfile.cityName, '北京');
  assert.equal(ctx.observatorySnapshot.moonPhase, '满月 · 望舒');
  assert.equal(ctx.fortune.title, '铜壶初沸');
  assert.equal(ctx.chronicleNotes.length, 1);
  assert.equal(ctx.chronicleNotes[0].title, '夜雨随笔');

  const fullSummary = manorAI.formatContextSummary(ctx);
  assert.match(fullSummary, /太阳巨蟹座/);
  assert.match(fullSummary, /满月 · 望舒/);
  assert.match(fullSummary, /铜壶初沸/);
  assert.match(fullSummary, /夜雨随笔/);
  assert.doesNotMatch(fullSummary, /不应被带入/);

  const trimmedSummary = manorAI.formatContextSummary(ctx, {
    memoryPrefs: { observatory: true, tarot: false, fortune: false, chronicle: false }
  });
  assert.match(trimmedSummary, /满月 · 望舒/);
  assert.doesNotMatch(trimmedSummary, /铜壶初沸/);
  assert.doesNotMatch(trimmedSummary, /夜雨随笔/);
});

test('stripStageMarkup and parseStageActions strip streaming fragments and sanitize valid stage actions', () => {
  assert.equal(manorAI.stripStageMarkup('星盘已经展开。[[STA'), '星盘已经展开。');
  assert.equal(manorAI.stripStageMarkup('星盘已经展开。\n[[STAGE:{"focusPlanet":"mars"}]]'), '星盘已经展开。');

  const raw = [
    '土星正在敲击你的第十宫边界。',
    '[[STAGE:{"focusPlanet":"saturn","highlightAspect":["saturn","moon"],"shiftDays":7,"suggestions":["土星何时会退行？","第十宫与工作有关吗？","下一满月呢？","第四条应被截断"],"mood":"invalid_mood"}]]'
  ].join('\n');

  const parsed = manorAI.parseStageActions(raw);
  assert.equal(parsed.cleanText, '土星正在敲击你的第十宫边界。');
  assert.equal(parsed.actions.focusPlanet, 'saturn');
  assert.deepEqual(parsed.actions.highlightAspect, ['saturn', 'moon']);
  assert.equal(parsed.actions.shiftDays, 7);
  assert.equal(parsed.actions.suggestions.length, 3);
  assert.equal(parsed.actions.mood, null);
});

test('Observatory AI prompts, Dual-Candle parsing, and Chronicle condense work consistently', () => {
  const sampleChart = {
    mode: 'transit',
    dateISO: '2026-12-01T12:00:00Z',
    dateLabel: '2026-12-01 20:00 (UTC+8)',
    location: { label: '北京' },
    bigThree: '太阳射手座 · 月亮处女座 · 上升巨蟹座',
    epigram: '半弦折冲，见分寸。',
    moon: { illumination: 0.72, sign: { zhName: '处女座' }, phase: { zhName: '上弦月 · 决断' } },
    planets: [
      { id: 'sun', zhName: '太阳', glyph: '☉', sign: { zhName: '射手座' }, degreeText: '09°30′', house: 6, retrograde: false },
      { id: 'mercury', zhName: '水星', glyph: '☿', sign: { zhName: '射手座' }, degreeText: '04°10′', house: 6, retrograde: true }
    ],
    retrogradePlanets: [{ id: 'mercury', zhName: '水星' }],
    aspects: [
      { a: 'sun', b: 'mercury', aName: '太阳', bName: '水星', zhName: '合相', orb: 5.3 }
    ]
  };

  const readingPrompt = manorAI.buildObservatoryReadingPrompt({
    chart: sampleChart,
    focusTarget: { kind: 'planet', planet: sampleChart.planets[1] },
    persona: 'dark',
    context: { weatherLabel: '细雨', personaLabel: '午夜荆棘' }
  });
  assert.match(readingPrompt.systemPrompt, /黄铜星象台/);
  assert.match(readingPrompt.messages[0].content, /水星/);

  const dualPrompt = manorAI.buildDualCandlePrompt({ chart: sampleChart });
  assert.match(dualPrompt.systemPrompt, /\[\[ROSE\]\]/);
  assert.match(dualPrompt.systemPrompt, /\[\[THORN\]\]/);

  const parsedDual = manorAI.parseDualCandleReply(
    '[[ROSE]]\n先安顿好作息。\n[[THORN]]\n别再拖延决策。\n[[STAGE:{"focusPlanet":"mercury"}]]'
  );
  assert.equal(parsedDual.roseText, '先安顿好作息。');
  assert.equal(parsedDual.thornText, '别再拖延决策。');
  assert.equal(parsedDual.actions.focusPlanet, 'mercury');

  const offDual = manorAI.offlineDualCandle({ chart: sampleChart, question: '换工作吗' });
  assert.match(offDual.roseText, /换工作吗/);
  assert.match(offDual.thornText, /换工作吗/);

  const condensed = manorAI.offlineChronicleCondense({
    chart: sampleChart,
    readingText: '水星逆行提醒梳理旧稿。[[STAGE:{"focusPlanet":"mercury"}]]',
    qaHistory: [{ q: '何时适合重启？', a: '顺行之后。' }]
  });
  assert.equal(condensed.category, '黄铜星象台');
  assert.match(condensed.content, /水星逆行提醒梳理旧稿/);
  assert.doesNotMatch(condensed.content, /\[\[STAGE/);
});
