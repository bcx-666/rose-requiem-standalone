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
    tarot: 'rose_requiem_room_v1/tarot/history',
    observatorySnapshot: 'rose_requiem_room_v1/observatory/snapshot',
    observatoryProfile: 'rose_requiem_room_v1/observatory/profile',
    fortune: 'rose_requiem_room_v1',
    fortunePrefix: 'rose_requiem_room_v1/fortune/',
    memoryPrefs: 'rose_requiem_room_v1/ai/memoryPrefs'
  });

  const DEFAULT_MEMORY_PREFS = Object.freeze({
    observatory: true,
    tarot: true,
    fortune: true,
    chronicle: true
  });

  const VALID_PLANETS = Object.freeze([
    'sun', 'moon', 'mercury', 'venus', 'mars',
    'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'
  ]);

  const VALID_MOODS = Object.freeze(['neutral', 'gentle', 'curious', 'sleepy']);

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

  function normalizeMemoryPrefs(raw) {
    const prefs = { ...DEFAULT_MEMORY_PREFS };
    if (raw && typeof raw === 'object') {
      for (const key of Object.keys(DEFAULT_MEMORY_PREFS)) {
        if (typeof raw[key] === 'boolean') prefs[key] = raw[key];
      }
    }
    return prefs;
  }

  function getMemoryPrefs(storage) {
    const store = safeStorage(storage);
    return normalizeMemoryPrefs(safeJson(store, STORAGE_KEYS.memoryPrefs));
  }

  function setMemoryPrefs(nextPrefs, storage) {
    const store = safeStorage(storage);
    const merged = normalizeMemoryPrefs({ ...getMemoryPrefs(store), ...(nextPrefs || {}) });
    try {
      store?.setItem?.(STORAGE_KEYS.memoryPrefs, JSON.stringify(merged));
    } catch {}
    return merged;
  }

  function localDateString(now = new Date()) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function readLatestFortune(store, now = new Date()) {
    if (!store) return null;
    const today = localDateString(now);
    const todayKey = STORAGE_KEYS.fortunePrefix + today;
    try {
      const todayTitle = safeText(store.getItem?.(todayKey), 60);
      if (todayTitle) return { date: today, title: todayTitle };
    } catch {}
    try {
      let bestDate = '';
      let bestTitle = '';
      const len = Number(store.length) || 0;
      for (let i = 0; i < len; i++) {
        const key = store.key?.(i);
        if (typeof key !== 'string' || !key.startsWith(STORAGE_KEYS.fortunePrefix)) continue;
        const date = key.slice(STORAGE_KEYS.fortunePrefix.length);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
        if (date > bestDate) {
          const title = safeText(store.getItem?.(key), 60);
          if (title) {
            bestDate = date;
            bestTitle = title;
          }
        }
      }
      if (bestDate && bestTitle) return { date: bestDate, title: bestTitle };
    } catch {}
    const legacy = safeJson(store, STORAGE_KEYS.fortune);
    if (legacy && typeof legacy === 'object' && legacy.fortuneTitle) {
      return { date: safeText(legacy.date, 20) || today, title: safeText(legacy.fortuneTitle, 60) };
    }
    return null;
  }

  function filterChronicleNotes(notes) {
    if (!Array.isArray(notes)) return [];
    const results = [];
    for (const note of notes) {
      if (!note || typeof note !== 'object' || note.locked) continue;
      if (note.category === '🔒 密码日记本') continue;
      const body = safeText(note.content || note.summary || '', 120);
      const title = safeText(note.title || '', 48);
      if (!body && !title) continue;
      results.push({
        title: title || body.slice(0, 20),
        category: safeText(note.category || '', 30),
        excerpt: body
      });
      if (results.length >= 2) break;
    }
    return results;
  }

  function collectManorContext(storage, options = {}) {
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

    const memoryPrefs = normalizeMemoryPrefs(options.memoryPrefs || getMemoryPrefs(store));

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

    const rawProfile = safeJson(store, STORAGE_KEYS.observatoryProfile);
    let observatoryProfile = null;
    if (rawProfile && typeof rawProfile === 'object' && rawProfile.dateStr) {
      observatoryProfile = {
        name: safeText(rawProfile.label || rawProfile.name || '来客本命', 40),
        dateStr: safeText(rawProfile.dateStr, 20),
        timeStr: safeText(rawProfile.timeStr, 10),
        cityName: safeText(rawProfile.cityName || '', 40),
        bigThree: safeText(rawProfile.bigThree || '', 80)
      };
    }

    const rawSnapshot = safeJson(store, STORAGE_KEYS.observatorySnapshot);
    let observatorySnapshot = null;
    if (rawSnapshot && typeof rawSnapshot === 'object') {
      observatorySnapshot = {
        mode: safeText(rawSnapshot.mode, 20),
        dateLabel: safeText(rawSnapshot.dateLabel, 40),
        moonPhase: safeText(rawSnapshot.moonPhase, 30),
        illumination: Number.isFinite(rawSnapshot.illumination) ? rawSnapshot.illumination : null,
        bigThree: safeText(rawSnapshot.bigThree, 80),
        dominantElement: safeText(rawSnapshot.dominantElement, 20),
        retrograde: Array.isArray(rawSnapshot.retrograde)
          ? rawSnapshot.retrograde.map(x => safeText(x, 20)).filter(Boolean).slice(0, 5)
          : [],
        topAspect: safeText(rawSnapshot.topAspect, 80)
      };
    }

    const fortune = readLatestFortune(store, options.now);
    const chronicleNotes = filterChronicleNotes(options.chronicleNotes);

    return {
      persona,
      personaLabel: PERSONA_META[persona].label,
      weatherId,
      weatherLabel: WEATHER_LABELS[weatherId] || '细雨',
      memoryPrefs,
      tarot: latestTarot,
      observatoryProfile,
      observatorySnapshot,
      fortune,
      chronicleNotes
    };
  }

  async function collectManorContextAsync(storage, roomData = root?.RoseRoomData) {
    let chronicleNotes = [];
    try {
      if (typeof roomData?.listChroniclePosts === 'function') {
        const posts = await roomData.listChroniclePosts();
        chronicleNotes = filterChronicleNotes(posts);
      }
    } catch {}
    return collectManorContext(storage, { chronicleNotes });
  }

  function formatContextSummary(ctx, options = {}) {
    if (!ctx || typeof ctx !== 'object') return '';
    const prefs = normalizeMemoryPrefs(options.memoryPrefs || ctx.memoryPrefs);
    const lines = [
      `当前夜色与口吻：庄园此刻正值「${ctx.weatherLabel || '细雨'}」，你正以「${ctx.personaLabel || '古典玫瑰'}」相伴。`
    ];
    if (prefs.observatory) {
      if (ctx.observatoryProfile?.bigThree) {
        lines.push(`来客本命底色：${ctx.observatoryProfile.bigThree}（${ctx.observatoryProfile.cityName || '观星点'}）。`);
      }
      if (ctx.observatorySnapshot) {
        const snap = ctx.observatorySnapshot;
        const parts = [];
        if (snap.moonPhase) parts.push(`月相「${snap.moonPhase}」`);
        if (snap.retrograde?.length) parts.push(`逆行：${snap.retrograde.join('、')}`);
        if (snap.topAspect) parts.push(`主相位：${snap.topAspect}`);
        if (parts.length) lines.push(`星象台天象：${parts.join('，')}。`);
      }
    }
    if (prefs.tarot && ctx.tarot?.cards?.length) {
      const q = ctx.tarot.question ? `，所问「${ctx.tarot.question}」` : '';
      lines.push(`近期塔罗占卜：曾展开「${ctx.tarot.spreadTitle || '牌阵'}」${q}，见 ${ctx.tarot.cards.join('、')}。`);
    }
    if (prefs.fortune && ctx.fortune?.title) {
      lines.push(`近日常抽玫瑰签语：「${ctx.fortune.title}」（${ctx.fortune.date}）。`);
    }
    if (prefs.chronicle && Array.isArray(ctx.chronicleNotes) && ctx.chronicleNotes.length) {
      const snippets = ctx.chronicleNotes
        .map(n => `《${n.title}》${n.excerpt ? '：' + n.excerpt.slice(0, 70) : ''}`)
        .join('；');
      lines.push(`书卷手记摘录：${snippets}`);
    }
    const joined = lines.join('\n');
    return joined.length > 850 ? joined.slice(0, 847) + '…' : joined;
  }

  function stripStageMarkup(text) {
    const raw = String(text ?? '');
    // Remove complete [[STAGE:...]] blocks first
    let cleaned = raw.replace(/\[\[\s*STAGE\s*:[\s\S]*?\]\]/gi, '');
    // Hide an incomplete trailing [[STAGE... or lone trailing [[ while streaming
    cleaned = cleaned.replace(/\[\[\s*(?:S(?:T(?:A(?:G(?:E(?:\s*:[\s\S]*)?)?)?)?)?)?$/i, '');
    return cleaned.trimEnd();
  }

  function sanitizeActions(raw) {
    const out = {
      focusPlanet: null,
      highlightAspect: null,
      shiftDays: null,
      suggestions: [],
      mood: null
    };
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.focusPlanet === 'string') {
      const pid = raw.focusPlanet.trim().toLowerCase();
      if (VALID_PLANETS.includes(pid)) out.focusPlanet = pid;
    }
    if (Array.isArray(raw.highlightAspect) && raw.highlightAspect.length >= 2) {
      const a = String(raw.highlightAspect[0] || '').trim().toLowerCase();
      const b = String(raw.highlightAspect[1] || '').trim().toLowerCase();
      if (VALID_PLANETS.includes(a) && VALID_PLANETS.includes(b) && a !== b) {
        out.highlightAspect = [a, b];
      }
    }
    if (Number.isFinite(Number(raw.shiftDays))) {
      const days = Math.round(Number(raw.shiftDays));
      if (days !== 0 && days >= -365 && days <= 365) out.shiftDays = days;
    }
    if (Array.isArray(raw.suggestions)) {
      out.suggestions = raw.suggestions
        .map(s => safeText(typeof s === 'string' ? s : '', 42))
        .filter(Boolean)
        .slice(0, 3);
    }
    if (typeof raw.mood === 'string') {
      const m = raw.mood.trim().toLowerCase();
      if (VALID_MOODS.includes(m)) out.mood = m;
    }
    return out;
  }

  function parseStageActions(text) {
    const raw = String(text ?? '');
    const regex = /\[\[\s*STAGE\s*:\s*(\{[\s\S]*?\})\s*\]\]/gi;
    let lastMatch = null;
    for (const match of raw.matchAll(regex)) {
      lastMatch = match[1];
    }
    let actions = sanitizeActions(null);
    if (lastMatch) {
      try {
        actions = sanitizeActions(JSON.parse(lastMatch));
      } catch {
        actions = sanitizeActions(null);
      }
    }
    const cleanText = raw
      .replace(/\[\[\s*STAGE\s*:[\s\S]*?\]\]/gi, '')
      .replace(/\[\[\s*STAGE\s*:[\s\S]*$/i, '')
      .trim();
    return { cleanText, actions };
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

  function formatChartBrief({ chart, natalChart, transitChart, mode, focusTarget }) {
    const activeChart = chart || transitChart || natalChart;
    if (!activeChart) return '星盘尚未起算。';
    const lines = [];
    const modeLabel = mode === 'biwheel' ? '本命与流日合盘' : mode === 'natal' ? '本命星盘' : '今夜天象';
    lines.push(`星盘模式：${modeLabel}｜观测时间：${activeChart.dateLabel || activeChart.dateISO || ''}｜地点：${activeChart.location?.label || '格林威治'}`);
    if (activeChart.bigThree) lines.push(`核心三轴：${activeChart.bigThree}`);
    if (activeChart.moon?.phase) {
      const illum = Math.round((activeChart.moon.illumination ?? 0) * 100);
      lines.push(`月相：${activeChart.moon.phase.zhName}（照度 ${illum}%，位于${activeChart.moon.sign?.zhName || ''}）`);
    }
    if (Array.isArray(activeChart.planets) && activeChart.planets.length) {
      const planetLines = activeChart.planets.map(p =>
        `${p.zhName}落${p.sign?.zhName || ''}${p.degreeText || ''}（第${p.house || 1}宫${p.retrograde ? '·逆行' : ''}）`
      );
      lines.push('行星位置：' + planetLines.join('；'));
    }
    if (Array.isArray(activeChart.aspects) && activeChart.aspects.length) {
      const asp = activeChart.aspects.slice(0, 6).map(a =>
        `${a.aName}${a.zhName}${a.bName}（容许度${a.orb.toFixed(1)}°）`
      );
      lines.push('主要相位：' + asp.join('、'));
    }
    if (mode === 'biwheel' && natalChart && transitChart) {
      lines.push(`本命太阳：${natalChart.planets?.[0]?.sign?.zhName || ''}｜流日太阳：${transitChart.planets?.[0]?.sign?.zhName || ''}`);
    }
    if (focusTarget?.kind === 'planet' && focusTarget.planet) {
      const p = focusTarget.planet;
      lines.push(`来客指尖聚焦：${p.zhName}（${p.id}），位于${p.sign?.zhName || ''}第${p.house || 1}宫${p.retrograde ? '（逆行中）' : ''}。`);
    } else if (focusTarget?.kind === 'aspect' && focusTarget.aspect) {
      const a = focusTarget.aspect;
      lines.push(`来客指尖聚焦相位：${a.aName} ${a.zhName} ${a.bName}（容许度 ${a.orb.toFixed(1)}°）。`);
    } else if (focusTarget?.kind === 'moon') {
      lines.push('来客指尖聚焦：今夜月相与仪式节律。');
    }
    return lines.join('\n');
  }

  const STAGE_PROTOCOL_GUIDE = [
    '在正文末尾另起一行附上单行 JSON 控制标记（前端会自动隐藏并执行舞台联动，禁止在正文中提及该标记）：',
    '[[STAGE:{"focusPlanet":"sun|moon|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto","highlightAspect":["planetA","planetB"],"shiftDays":0,"suggestions":["不超过18字的后续追问1","追问2","追问3"]}]]',
    '仅填入确实需要联动拨动星盘的字段；若无需改时间则省略 shiftDays 或设为 0；suggestions 提供 2 至 3 条精炼、有针锋相对感的追问签。'
  ].join('\n');

  function buildObservatoryReadingPrompt({ chart, natalChart, transitChart, mode = 'transit', focusTarget = null, question = '', persona = 'classic', context }) {
    const voice = PERSONA_META[normalizePersona(persona)];
    const summary = formatContextSummary(context);
    const brief = formatChartBrief({ chart, natalChart, transitChart, mode, focusTarget });
    const systemPrompt = [
      `你是玫瑰庄园黄铜星象台的主人「${voice.label}」，${voice.tone}`,
      '你精通古典占星整宫制、托勒密五大相位与月相节律。请结合星盘实算数据进行精准、克制而有诗意张力的深度解盘，严禁捏造未出现的星位或相位，严禁卖萌或使用表情符号。',
      '若记忆中存在近期塔罗或手记线索且确实形成呼应，可自然点破一笔，不要生硬罗列。',
      STAGE_PROTOCOL_GUIDE,
      summary ? `\n[庄园现时记忆]\n${summary}` : ''
    ].filter(Boolean).join('\n');

    const messages = [{
      role: 'user',
      content: [
        brief,
        question ? `来客垂询焦点：${safeText(question, 220)}` : '请结合今夜天象与紧要相位，为我梳理此刻真正需要正视的星象脉络与行动节律。'
      ].join('\n\n')
    }];
    return { systemPrompt, messages };
  }

  function buildObservatoryFollowupPrompt({ chart, natalChart, transitChart, mode = 'transit', focusTarget = null, history = [], question, persona = 'classic', context }) {
    const voice = PERSONA_META[normalizePersona(persona)];
    const summary = formatContextSummary(context);
    const brief = formatChartBrief({ chart, natalChart, transitChart, mode, focusTarget });
    const systemPrompt = [
      `你是玫瑰庄园黄铜星象台的「${voice.label}」，${voice.tone}`,
      '你正在黄铜星盘旁回答来客的案前追问。用 2 至 4 句精练中文直击问题核心，严格基于已知星象事实作答，禁止卖萌或表情符号。',
      STAGE_PROTOCOL_GUIDE,
      summary ? `\n[庄园现时记忆]\n${summary}` : ''
    ].filter(Boolean).join('\n');

    const messages = [{ role: 'user', content: `当前星盘底表：\n${brief}` }];
    for (const turn of (history || []).slice(-4)) {
      if (turn?.q) messages.push({ role: 'user', content: safeText(turn.q, 240) });
      if (turn?.a) messages.push({ role: 'assistant', content: safeText(stripStageMarkup(turn.a), 500) });
    }
    messages.push({ role: 'user', content: safeText(question, 240) || '请再拆解这枚星位。' });
    return { systemPrompt, messages };
  }

  function buildDualCandlePrompt({ chart, natalChart, transitChart, mode = 'transit', focusTarget = null, question = '', context }) {
    const summary = formatContextSummary(context);
    const brief = formatChartBrief({ chart, natalChart, transitChart, mode, focusTarget });
    const systemPrompt = [
      '你要在一张答卷上同时点亮玫瑰庄园的两支烛台，对同一张星盘做出「双烛对勘」：',
      '1. [[ROSE]] 古典玫瑰视角（温柔、体察、安顿人心、指出可顺势滋养之处，2 至 3 句）；',
      '2. [[THORN]] 午夜荆棘视角（冷峻、锐利、直面代价与逃避、给出果断止损建议，2 至 3 句）；',
      '严格按以下格式分段输出，最后附带一行 [[STAGE:{...}]]：',
      '[[ROSE]]\n（古典玫瑰解语）\n[[THORN]]\n（午夜荆棘解语）\n[[STAGE:{"focusPlanet":"...","highlightAspect":["...","..."],"suggestions":["...","..."]}]]',
      '禁止卖萌、表情符号或编造未观测到的相位。',
      summary ? `\n[庄园现时记忆]\n${summary}` : ''
    ].filter(Boolean).join('\n');

    const messages = [{
      role: 'user',
      content: [
        brief,
        question ? `对勘问题：${safeText(question, 220)}` : '请从截然相反的两重尺度，拆解我此刻盘中最矛盾也最关键的课题。'
      ].join('\n\n')
    }];
    return { systemPrompt, messages };
  }

  function parseDualCandleReply(rawText) {
    const { cleanText, actions } = parseStageActions(rawText);
    const roseMatch = cleanText.match(/\[\[\s*ROSE\s*\]\]([\s\S]*?)(?=\[\[\s*THORN\s*\]\]|$)/i);
    const thornMatch = cleanText.match(/\[\[\s*THORN\s*\]\]([\s\S]*)$/i);
    let roseText = roseMatch ? roseMatch[1].trim() : '';
    let thornText = thornMatch ? thornMatch[1].trim() : '';
    if (!roseText && !thornText && cleanText) {
      const parts = cleanText.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
      roseText = parts[0] || cleanText;
      thornText = parts.slice(1).join('\n') || '夜色未明，另一支烛台尚待点亮。';
    }
    return { roseText, thornText, actions };
  }

  function buildChronicleCondensePrompt({ chart, focusTarget, readingText, qaHistory = [], persona = 'classic' }) {
    const voice = PERSONA_META[normalizePersona(persona)];
    const brief = formatChartBrief({ chart, focusTarget });
    const qaSummary = (qaHistory || []).slice(-3).map(t => `问：${safeText(t.q, 100)}\n答：${safeText(stripStageMarkup(t.a), 160)}`).join('\n');
    const systemPrompt = [
      `你是玫瑰庄园书卷档案的执笔人「${voice.label}」。`,
      '请把刚才黄铜星象台的观测与问星对话凝练成一篇可收录进《书卷档案》的手记。',
      '只输出 JSON 对象：{"title":"不超过20字的雅致标题","subtitle":"星位与月相副题","content":"120至220字的凝练手记正文，第一或第二人称皆可，严禁表情符号或卖萌"}。'
    ].join('\n');
    const messages = [{
      role: 'user',
      content: [brief, readingText ? `解盘摘录：${safeText(stripStageMarkup(readingText), 500)}` : '', qaSummary].filter(Boolean).join('\n\n')
    }];
    return { systemPrompt, messages };
  }

  function pickFocusPlanet(chart, focusTarget) {
    if (focusTarget?.kind === 'planet' && focusTarget.planet) return focusTarget.planet;
    if (focusTarget?.kind === 'aspect' && focusTarget.aspect) {
      return chart?.planets?.find(p => p.id === focusTarget.aspect.a) || chart?.planets?.[0] || null;
    }
    if (chart?.retrogradePlanets?.length) return chart.retrogradePlanets[0];
    return chart?.planets?.[1] || chart?.planets?.[0] || null;
  }

  function buildOfflineSuggestions(chart, focusPlanet, topAspect) {
    const list = [];
    if (focusPlanet) {
      list.push(`${focusPlanet.zhName}落第${focusPlanet.house || 1}宫最需留意什么？`);
    }
    if (topAspect) {
      list.push(`${topAspect.aName}${topAspect.zhName}${topAspect.bName}何时退行？`);
    }
    list.push('三天后或下次满月天象有何变化？');
    return list.slice(0, 3);
  }

  function offlineObservatoryReading({ chart, focusTarget = null, persona = 'classic', context }) {
    const dark = normalizePersona(persona) === 'dark';
    const focusPlanet = pickFocusPlanet(chart, focusTarget);
    const topAspect = focusTarget?.aspect || chart?.aspects?.[0] || null;
    const moonName = chart?.moon?.phase?.zhName || '月轮';
    const weather = context?.weatherLabel || '细雨';
    const tarotEcho = context?.memoryPrefs?.tarot && context?.tarot?.cards?.length
      ? `（这与你近局塔罗里的${context.tarot.cards[0]}正隔空呼应）`
      : '';
    const planetDesc = focusPlanet
      ? `${focusPlanet.zhName}行经${focusPlanet.sign?.zhName || ''}第${focusPlanet.house || 1}宫${focusPlanet.retrograde ? '且处于逆行' : ''}`
      : '众星各守其位';
    const aspectDesc = topAspect
      ? `${topAspect.aName}与${topAspect.bName}正成${topAspect.zhName}（${topAspect.orb.toFixed(1)}°）`
      : '天穹此刻相位疏朗';

    const text = dark
      ? `窗外正值${weather}，星盘已把底牌摊在黄铜刻度上：${planetDesc}，而${aspectDesc}${tarotEcho}。${moonName}之下别把犹豫伪装成慎重——先挑出盘面上耗神最久的那一环，今天就做出非此即彼的取舍。`
      : `守着今夜的${weather}与${moonName}细看，${planetDesc}，${aspectDesc}${tarotEcho}。星象从来不是替你下判词的锁链，而是给你指明潮汐方向的刻度；先护住内心最稳的那一处秩序，其余变化自会依次显形。`;

    return {
      text,
      actions: sanitizeActions({
        focusPlanet: focusPlanet?.id || 'moon',
        highlightAspect: topAspect ? [topAspect.a, topAspect.b] : null,
        suggestions: buildOfflineSuggestions(chart, focusPlanet, topAspect)
      })
    };
  }

  function offlineObservatoryFollowup({ chart, focusTarget = null, question = '', persona = 'classic', context }) {
    const dark = normalizePersona(persona) === 'dark';
    const focusPlanet = pickFocusPlanet(chart, focusTarget);
    const topAspect = focusTarget?.aspect || chart?.aspects?.[0] || null;
    const q = safeText(question, 100);
    const askRef = q ? `围绕你所问的「${q}」，` : '';
    const pLabel = focusPlanet ? `${focusPlanet.zhName}（${focusPlanet.sign?.zhName || ''}·第${focusPlanet.house || 1}宫）` : '今夜星野';
    const nextShift = /满月|几天|变化|后续|未来/.test(q) ? 3 : 0;

    const text = dark
      ? `${askRef}黄铜指针直指${pLabel}。星盘给出的信号相当直白：与其继续等外界给出保票，不如先验证你手头已掌握的证据，把不合时宜的承诺尽早撤回。`
      : `${askRef}游标正停在${pLabel}上。这枚星位提醒你在${context?.weatherLabel || '夜色'}里放慢半拍，把精力收回到真正可控的一两件实事上，答案会在几日后的月相推移里渐渐清晰。`;

    return {
      text,
      actions: sanitizeActions({
        focusPlanet: focusPlanet?.id || 'sun',
        highlightAspect: topAspect ? [topAspect.a, topAspect.b] : null,
        shiftDays: nextShift || null,
        suggestions: buildOfflineSuggestions(chart, focusPlanet, topAspect)
      })
    };
  }

  function offlineDualCandle({ chart, focusTarget = null, question = '', context }) {
    const focusPlanet = pickFocusPlanet(chart, focusTarget);
    const topAspect = focusTarget?.aspect || chart?.aspects?.[0] || null;
    const pText = focusPlanet ? `${focusPlanet.zhName}在${focusPlanet.sign?.zhName || ''}第${focusPlanet.house || 1}宫` : '盘心主星';
    const qHint = question ? `针对「${safeText(question, 60)}」，` : '';
    const roseText = `${qHint}${pText}带来一段适合向内整理与修复的窗口。试着接纳眼下节律的微妙停顿，把注意力放回自身感受与长期滋养的关系上，温和而不失笃定地走好眼前这一程。`;
    const thornText = `${qHint}${pText}${topAspect ? `并牵动${topAspect.aName}${topAspect.zhName}${topAspect.bName}` : ''}，正在暴露你一直绕着走的那块短板。继续温和拖延只会让代价滚大，今天就划清边界，删掉一件毫无产出的执念。`;
    return {
      roseText,
      thornText,
      actions: sanitizeActions({
        focusPlanet: focusPlanet?.id || 'moon',
        highlightAspect: topAspect ? [topAspect.a, topAspect.b] : null,
        suggestions: buildOfflineSuggestions(chart, focusPlanet, topAspect)
      })
    };
  }

  function offlineChronicleCondense({ chart, focusTarget, readingText, qaHistory = [] }) {
    const moonName = chart?.moon?.phase?.zhName || '夜月';
    const focusPlanet = pickFocusPlanet(chart, focusTarget);
    const dateStamp = safeText(chart?.dateLabel || chart?.dateISO || localDateString(), 32);
    const title = `星象手记 · ${moonName}${focusPlanet ? '与' + focusPlanet.zhName : ''}`;
    const subtitle = [dateStamp, chart?.bigThree || '黄铜星象台'].filter(Boolean).join(' · ');
    const blocks = [];
    if (chart?.epigram) blocks.push(`星盘题辞：「${chart.epigram}」`);
    const cleanReading = stripStageMarkup(readingText || '');
    if (cleanReading) blocks.push(cleanReading.slice(0, 420));
    if (qaHistory?.length) {
      const last = qaHistory[qaHistory.length - 1];
      if (last?.q) blocks.push(`案前垂询：${last.q}`);
      if (last?.a) blocks.push(`烛下答语：${stripStageMarkup(last.a).slice(0, 260)}`);
    }
    return {
      title: title.slice(0, 80),
      subtitle: subtitle.slice(0, 120),
      category: '黄铜星象台',
      content: blocks.join('\n\n') || `${dateStamp} 观测记录：${chart?.bigThree || moonName}`
    };
  }

  return {
    STORAGE_KEYS,
    DEFAULT_MEMORY_PREFS,
    VALID_PLANETS,
    WEATHER_LABELS,
    PERSONA_META,
    getMemoryPrefs,
    setMemoryPrefs,
    collectManorContext,
    collectManorContextAsync,
    formatContextSummary,
    stripStageMarkup,
    parseStageActions,
    streamReply,
    streamOfflineText,
    buildTarotFollowupPrompt,
    offlineTarotFollowup,
    buildObservatoryReadingPrompt,
    buildObservatoryFollowupPrompt,
    buildDualCandlePrompt,
    parseDualCandleReply,
    buildChronicleCondensePrompt,
    offlineObservatoryReading,
    offlineObservatoryFollowup,
    offlineDualCandle,
    offlineChronicleCondense
  };
});
