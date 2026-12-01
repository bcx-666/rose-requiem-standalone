'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const manorAI = require('../study/manor-ai.js');

function mockStorage(seed = {}) {
  const entries = new Map(Object.entries(seed));
  return {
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
