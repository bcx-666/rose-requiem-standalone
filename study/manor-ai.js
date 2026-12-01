(function (root, factory) {
  'use strict';
  const common = typeof module === 'object' && module.exports;
  const api = factory(root);
  if (common) module.exports = api;
  if (root) root.RoseManorAI = api;
})(globalThis.window ?? null, function (root) {
  'use strict';

  const STORAGE_KEYS = Object.freeze({
    persona: 'rose_requiem_room_v1/persona',
    weather: 'rose_requiem_room_v1/weather',
    tarot: 'rose_requiem_room_v1/tarot/history'
  });

  const WEATHER_LABELS = Object.freeze({
    rain: '细雨',
    storm: '夜雷暴雨',
    snow: '月夜初雪',
    clear: '暖金晴夜'
  });

  const PERSONA_META = Object.freeze({
    classic: {
      id: 'classic',
      label: '古典玫瑰',
      tone: '温柔、克制、富有诗意与体察的维多利亚庄园女主人，语言典雅含蓄。'
    },
    dark: {
      id: 'dark',
      label: '午夜荆棘',
      tone: '冷静、锐利、直面代价的维多利亚暗夜贵族女主人，措辞干练而有张力。'
    }
  });

  function safeStorage(storage) {
    if (storage !== undefined) return storage;
    try { return globalThis.localStorage || null; } catch { return null; }
  }

  function safeJson(storage, key) {
    try {
      const raw = storage?.getItem?.(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeText(value, limit = 400) {
    return typeof value === 'string' ? value.trim().slice(0, limit) : '';
  }

  function normalizePersona(value) {
    return value === 'dark' || value === 'midnight_thorn' ? 'dark' : 'classic';
  }

  function collectManorContext(storage) {
    const store = safeStorage(storage);
    let persona = 'classic';
    try {
      const rawPersona = store?.getItem?.(STORAGE_KEYS.persona);
      if (rawPersona) persona = normalizePersona(rawPersona);
    } catch {}

    let weatherId = 'rain';
    try {
      const rawWeather = store?.getItem?.(STORAGE_KEYS.weather);
      if (rawWeather && WEATHER_LABELS[rawWeather]) weatherId = rawWeather;
    } catch {}

    const tarotHistory = safeJson(store, STORAGE_KEYS.tarot);
    let latestTarot = null;
    if (Array.isArray(tarotHistory) && tarotHistory.length) {
      const top = tarotHistory[0];
      const cards = Array.isArray(top.cards)
        ? top.cards.map(c => `${c.card?.zhName || ''}(${c.orientation || '正位'})`).filter(Boolean)
        : [];
      latestTarot = {
        spreadTitle: safeText(top.spreadTitle, 40),
        question: safeText(top.question, 100),
        cards
      };
    }

    return {
      persona,
      personaLabel: PERSONA_META[persona].label,
      weatherId,
      weatherLabel: WEATHER_LABELS[weatherId] || '细雨',
      tarot: latestTarot
    };
  }

  function formatContextSummary(ctx) {
    if (!ctx || typeof ctx !== 'object') return '';
    const lines = [
      `当前夜色与口吻：庄园此刻正值「${ctx.weatherLabel || '细雨'}」，你正以「${ctx.personaLabel || '古典玫瑰'}」相伴。`
    ];
    if (ctx.tarot?.cards?.length) {
      const q = ctx.tarot.question ? `，所问「${ctx.tarot.question}」` : '';
      lines.push(`近期塔罗占卜：曾展开「${ctx.tarot.spreadTitle || '牌阵'}」${q}，见 ${ctx.tarot.cards.join('、')}。`);
    }
    return lines.join('\n');
  }

  async function streamReply({ config, messages, instruction, tokenLimit = 900, signal, onDelta }) {
    const roomData = root?.RoseRoomData;
    if (!config || !roomData) throw new Error('尚未配置可用模型');
    if (typeof roomData.streamModelReply === 'function') {
      let full = '';
      const reply = await roomData.streamModelReply(config, messages, signal, instruction, tokenLimit, chunk => {
        if (typeof chunk === 'string' && chunk) {
          full += chunk;
          onDelta?.(chunk, full);
        }
      });
      return typeof reply === 'string' && reply.trim() ? reply.trim() : full.trim();
    }
    const text = await roomData.requestModelReply(config, messages, signal, instruction, tokenLimit);
    if (typeof text === 'string' && text.trim()) {
      onDelta?.(text.trim(), text.trim());
      return text.trim();
    }
    throw new Error('模型未返回有效文本');
  }

  function streamOfflineText(text, { signal, onDelta, cps = 42, reduced = false } = {}) {
    const clean = String(text ?? '');
    if (!clean) return Promise.resolve('');
    if (signal?.aborted) return Promise.resolve('');
    const reduceMotion = Boolean(reduced || root?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    if (reduceMotion) {
      onDelta?.(clean, clean);
      return Promise.resolve(clean);
    }
    return new Promise(resolve => {
      let idx = 0;
      const step = Math.max(1, Math.round(cps / 20));
      const intervalMs = 45;
      let timer = 0;
      const cleanup = () => {
        if (timer) clearInterval(timer);
        signal?.removeEventListener?.('abort', onAbort);
      };
      const onAbort = () => {
        cleanup();
        resolve(clean.slice(0, idx));
      };
      signal?.addEventListener?.('abort', onAbort, { once: true });
      timer = setInterval(() => {
        if (signal?.aborted) {
          onAbort();
          return;
        }
        const nextIdx = Math.min(clean.length, idx + step);
        const chunk = clean.slice(idx, nextIdx);
        idx = nextIdx;
        if (chunk) onDelta?.(chunk, clean.slice(0, idx));
        if (idx >= clean.length) {
          cleanup();
          resolve(clean);
        }
      }, intervalMs);
    });
  }

  function buildTarotFollowupPrompt({ reading, focusCard, history = [], question, persona = 'classic', context }) {
    const mode = normalizePersona(persona);
    const voice = PERSONA_META[mode];
    const summary = formatContextSummary(context);
    const cardList = (reading?.cards || []).map(c =>
      `${c.position}｜${c.card?.numeral || ''} ${c.card?.zhName || ''}（${c.orientation || '正位'}）｜关键词：${(c.keywords || []).join('、')}`
    ).join('\n');
    const focusLabel = focusCard
      ? `来客此刻将指尖停在「${focusCard.position} · ${focusCard.card?.zhName}（${focusCard.orientation}）」上。`
      : '来客正俯瞰整副牌阵。';
    const systemPrompt = [
      `你是玫瑰庄园的「${voice.label}」，${voice.tone}`,
      '你正在烛光丝绒桌前回答来客对本局塔罗的后续追问。',
      '请结合已揭开的牌面、牌意以及来客此刻指尖聚焦的牌位作答，用 2 至 4 句自然优雅的中文回应，既有洞察又留有分寸，禁止卖萌、表情符号或编造未抽出的牌。',
      summary ? `\n[庄园现时记忆]\n${summary}` : ''
    ].filter(Boolean).join('\n');

    const messages = [
      {
        role: 'user',
        content: [
          `牌阵：${reading?.spreadTitle || '塔罗牌阵'}`,
          `初始垂询：${reading?.question || '未写明'}`,
          '已揭开牌面：\n' + cardList,
          focusLabel
        ].join('\n')
      },
      {
        role: 'assistant',
        content: safeText(reading?.deepReading || reading?.summary || '灯影已落在牌面上，你想从哪一席细问？', 600)
      }
    ];
    for (const turn of (history || []).slice(-4)) {
      if (turn?.q) messages.push({ role: 'user', content: safeText(turn.q, 240) });
      if (turn?.a) messages.push({ role: 'assistant', content: safeText(turn.a, 500) });
    }
    messages.push({ role: 'user', content: safeText(question, 240) });
    return { systemPrompt, messages };
  }

  function offlineTarotFollowup({ reading, focusCard, question, persona = 'classic', context }) {
    const mode = normalizePersona(persona);
    const dark = mode === 'dark';
    const q = safeText(question, 120);
    const target = focusCard || reading?.cards?.[0];
    const weather = context?.weatherLabel || '细雨';
    if (!target) {
      return dark
        ? '桌心尚静，先翻开牌面，我再替你拆解其中关节。'
        : '烛火还亮着，等牌面都映进眼底，我们再逐一细看。';
    }
    const cardName = `${target.card?.zhName || '此牌'}（${target.orientation || '正位'}）`;
    const kw = (target.keywords || []).slice(0, 2).join('与') || '分寸';
    const askRef = q ? `你问及「${q}」时，` : '';
    if (dark) {
      return `${askRef}窗外${weather}未歇，而「${target.position}」上的${cardName}已经把话说得很清楚：症结恰在${kw}。别把力气耗在反复试探上，先定一个可验明结果的期限，把边界画直再动身。`;
    }
    return `${askRef}守着这夜的${weather}细看，「${target.position}」里的${cardName}正轻轻提醒着${kw}。不必急着把所有门一次推开——先拣眼前最能握稳的那一小步走实，剩下的光景自会慢慢现出轮廓。`;
  }

  return {
    STORAGE_KEYS,
    WEATHER_LABELS,
    PERSONA_META,
    collectManorContext,
    formatContextSummary,
    streamReply,
    streamOfflineText,
    buildTarotFollowupPrompt,
    offlineTarotFollowup
  };
});
