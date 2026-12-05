(function (root, factory) {
  'use strict';
  const common = typeof module === 'object' && module.exports;
  const api = factory(root);
  if (common) module.exports = api;
  if (root) root.RoseManorVoice = api;
})(globalThis.window ?? null, function (root) {
  'use strict';

  const STORAGE_KEY = 'rose_requiem_room_v1/voice/config';
  const MEMORY_KEY_PREFIX = 'rose_requiem_room_v1/voice/memory/';
  const MAX_HOT_TURNS = 24;
  const ROLL_BATCH_SIZE = 8;
  const MAX_FACTS = 10;
  const MAX_SUMMARY_CHARS = 640;
  const SESSION_HANDLE_TTL_MS = 12 * 60 * 1000;

  const VOICE_PROVIDERS = Object.freeze({
    'gemini-live': {
      id: 'gemini-live',
      label: 'Gemini Live API (WebSocket 实时语音)',
      transport: 'websocket',
      endpoint: 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent',
      model: 'gemini-3.8-live',
      models: [
        { id: 'gemini-3.8-live', label: 'Gemini 3.8 Live', hint: '低延迟实时语音 · 推荐' },
        { id: 'gemini-3.8-live-extended-thinking', label: 'Gemini 3.8 Live Extended Thinking', hint: '后台深度思考 + 实时语音' },
        { id: 'gemini-3.5-live-translate-preview', label: 'Gemini 3.5 Live Translate', hint: '多语种实时同声传译' },
        { id: 'gemini-3.5-transcribe-live', label: 'Gemini 3.5 Transcribe Live', hint: '实时流式语音转写' },
      ],
      voiceName: 'Aoede',
      voices: [
        { id: 'Aoede', label: 'Aoede · 柔婉女声（推荐）' },
        { id: 'Kore', label: 'Kore · 清澈知性' },
        { id: 'Leda', label: 'Leda · 沉静典雅' },
        { id: 'Zephyr', label: 'Zephyr · 轻灵清透' },
        { id: 'Puck', label: 'Puck · 温和明快' },
        { id: 'Charon', label: 'Charon · 低沉叙事' },
      ],
      requiresKey: true,
      hint: '支持原生双工 16kHz/24kHz 音频流、异步动作工具调用、实时字幕与语音打断（VAD）。',
    },
    'openai-realtime': {
      id: 'openai-realtime',
      label: 'OpenAI Realtime (WebSocket 兼容)',
      transport: 'websocket',
      endpoint: 'wss://api.openai.com/v1/realtime',
      model: 'gpt-realtime',
      models: [
        { id: 'gpt-realtime', label: 'GPT Realtime', hint: '默认推荐' },
        { id: 'gpt-4o-realtime-preview', label: 'GPT-4o Realtime Preview', hint: '标准实时语音' },
        { id: 'gpt-4o-mini-realtime-preview', label: 'GPT-4o Mini Realtime', hint: '轻量低延迟' },
      ],
      voiceName: 'shimmer',
      voices: [
        { id: 'shimmer', label: 'Shimmer · 温柔细腻' },
        { id: 'coral', label: 'Coral · 自然清丽' },
        { id: 'sage', label: 'Sage · 沉静从容' },
        { id: 'alloy', label: 'Alloy · 中性平衡' },
        { id: 'verse', label: 'Verse · 叙事感' },
      ],
      requiresKey: true,
      hint: '支持 OpenAI Realtime 或兼容网关（支持工具调用；浏览器直连建议使用临时 Token）。',
    },
    'custom-tts': {
      id: 'custom-tts',
      label: 'OpenAI 兼容 TTS (HTTP 单轮合成)',
      transport: 'http',
      endpoint: 'https://api.openai.com/v1/audio/speech',
      model: 'gpt-4o-mini-tts',
      models: [
        { id: 'gpt-4o-mini-tts', label: 'GPT-4o Mini TTS', hint: '情感自然 · 推荐' },
        { id: 'tts-1', label: 'TTS-1', hint: '低延迟标准合成' },
        { id: 'tts-1-hd', label: 'TTS-1 HD', hint: '高清音质合成' },
      ],
      voiceName: 'shimmer',
      voices: [
        { id: 'shimmer', label: 'Shimmer' },
        { id: 'coral', label: 'Coral' },
        { id: 'sage', label: 'Sage' },
        { id: 'nova', label: 'Nova' },
        { id: 'alloy', label: 'Alloy' },
      ],
      requiresKey: true,
      hint: '适用于单轮对话播报，可结合站点 AI 文本接口与本地语音识别实现完整语音互动。',
    },
    'feiyu-local': {
      id: 'feiyu-local',
      label: '肥鱼本地 TTS (WSL CUDA · 免费原声)',
      transport: 'http',
      endpoint: 'http://127.0.0.1:9880/v1/audio/speech',
      model: 'feiyu-cosyvoice3',
      models: [
        { id: 'feiyu-cosyvoice3', label: 'Feiyu CosyVoice3 (本地 CUDA 常驻)', hint: '原版肥鱼声库 · 零费用' },
      ],
      voiceName: 'gentle',
      voices: [
        { id: 'gentle', label: 'Gentle · 肥鱼温柔声线（推荐故事书）' },
        { id: 'cute', label: 'Cute · 肥鱼可爱声线（活泼日常）' },
      ],
      requiresKey: false,
      hint: '直连本机 WSL 肥鱼 CosyVoice3 常驻推理服务（默认 127.0.0.1:9880），免 API Key、支持温柔 / 可爱双声线与故事书自动朗读。',
    },
    'browser-speech': {
      id: 'browser-speech',
      label: '浏览器本地语音 (离线零配置)',
      transport: 'local',
      endpoint: 'local://speech-synthesis',
      model: 'web-speech-synthesis',
      models: [
        { id: 'web-speech-synthesis', label: 'Web Speech Synthesis', hint: '浏览器内置离线引擎' },
      ],
      voiceName: 'auto',
      voices: [
        { id: 'auto', label: '自动匹配系统中文女声' },
      ],
      requiresKey: false,
      hint: '完全本地运行，无需密钥，支持离线语音朗读、动作指令联动与长对话记忆。',
    },
  });

  const DEFAULT_CONFIG = Object.freeze({
    provider: 'gemini-live',
    endpoint: VOICE_PROVIDERS['gemini-live'].endpoint,
    model: VOICE_PROVIDERS['gemini-live'].model,
    apiKey: '',
    apiKeys: Object.freeze({}),
    voiceName: VOICE_PROVIDERS['gemini-live'].voiceName,
    vadMode: 'auto', // 'auto' | 'push-to-talk'
    enabledSanctuary: true,
    enabledTheatre: true,
    autoSpeakLines: false,
    storyAutoSpeak: true,
    enableMemory: true,
    shareManorMemory: true,
    enableActionDirectives: true,
    volume: 0.85,
    systemPrompt: '你是玫瑰庄园的玫瑰之女，声音轻柔沉静、带着维多利亚哥特书房的温润与微凉。请用自然、克制、富有温度的中文与访客交谈。',
  });

  const ROOM_ACTION_CATALOG = Object.freeze({
    theatre: Object.freeze([
      {
        name: 'theatre_lamp',
        label: '开关玫瑰台灯',
        description: '点亮或熄灭书房案头的琥珀玫瑰台灯，在暖灯与彩窗冷月光之间切换。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mode: {
              type: 'STRING',
              enum: ['toggle', 'on', 'off'],
              description: '灯光指令：on 开灯（暖黄），off 熄灯（冷月），toggle 切换。',
            },
          },
          required: ['mode'],
        },
      },
      {
        name: 'theatre_watch',
        label: '轻推 8:45 怀表',
        description: '将桌面停在 8:45 的黄铜怀表轻推到访客面前，展示并谈论停滞的时间。',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'theatre_casebook',
        label: '翻阅问诊病历',
        description: '翻开案头的问诊病历与星图手札，查阅或补记刚才的对话线索。',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'theatre_presence',
        label: '入席 / 起身暂离',
        description: '叩门入席坐回问诊桌后，或起身暂离书房舞台。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mode: {
              type: 'STRING',
              enum: ['enter', 'leave', 'toggle'],
              description: 'enter 入席，leave 暂离，toggle 切换。',
            },
          },
          required: ['mode'],
        },
      },
      {
        name: 'theatre_mood',
        label: '调整书房神态',
        description: '切换玫瑰之女在书房中的神情（静听、微笑、审视、记录、惊悸、闭目）。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mood: {
              type: 'STRING',
              enum: ['neutral', 'polite_smile', 'questioning', 'recording', 'startled', 'closed_rest'],
              description: '目标神态标识。',
            },
          },
          required: ['mood'],
        },
      },
      {
        name: 'theatre_framing',
        label: '切换镜头景别',
        description: '调整书房舞台镜头距离：全景（full）、对坐（consultation）或近景（closeup）。',
        parameters: {
          type: 'OBJECT',
          properties: {
            framing: {
              type: 'STRING',
              enum: ['full', 'consultation', 'closeup'],
              description: '目标景别。',
            },
          },
          required: ['framing'],
        },
      },
      {
        name: 'theatre_atmosphere',
        label: '书房微交互与氛围',
        description: '唤起微风花瓣、窗外冷雷，或与雕花镜、鸢尾墨水瓶、感官手稿、红玫瑰互动。',
        parameters: {
          type: 'OBJECT',
          properties: {
            effect: {
              type: 'STRING',
              enum: ['wind', 'lightning', 'mirror', 'ink', 'drafts', 'roses'],
              description: '氛围或案头微交互类型。',
            },
          },
          required: ['effect'],
        },
      },
    ]),
    sanctuary: Object.freeze([
      {
        name: 'sanctuary_weather',
        label: '切换私房窗外天气',
        description: '切换玫瑰雨窗外的夜色天气：细雨（rain）、夜雷暴雨（storm）、月夜初雪（snow）或暖金晴夜（clear）。',
        parameters: {
          type: 'OBJECT',
          properties: {
            weather: {
              type: 'STRING',
              enum: ['rain', 'storm', 'snow', 'clear', 'next'],
              description: '目标天气模式。',
            },
          },
          required: ['weather'],
        },
      },
      {
        name: 'sanctuary_music',
        label: '开关留声机音乐',
        description: '开启或暂停私房里的黄铜留声机与炉边八音盒旋律。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mode: {
              type: 'STRING',
              enum: ['toggle', 'on', 'off'],
              description: 'on 播放音乐，off 暂停，toggle 切换。',
            },
          },
          required: ['mode'],
        },
      },
      {
        name: 'sanctuary_rain_sound',
        label: '开关窗外雨声',
        description: '打开或关闭私房的雨声环境白噪音。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mode: {
              type: 'STRING',
              enum: ['toggle', 'on', 'off'],
              description: 'on 开启雨声，off 关闭雨声，toggle 切换。',
            },
          },
          required: ['mode'],
        },
      },
      {
        name: 'sanctuary_sleep',
        label: '晚安助眠 / 唤醒',
        description: '调暗炉灯进入晚安助眠模式（可选 15/30/45 分钟定时），或从助眠状态醒来。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mode: {
              type: 'STRING',
              enum: ['sleep', 'wake'],
              description: 'sleep 进入晚安模式，wake 唤醒。',
            },
            minutes: {
              type: 'INTEGER',
              description: '可选助眠定时分钟数，仅支持 15、30 或 45。',
            },
          },
          required: ['mode'],
        },
      },
      {
        name: 'sanctuary_prop',
        label: '私房物件互动',
        description: '在私房中触发玫瑰签语、炉夜茶歇、拨旺壁炉木柴、打开留声机、翻开书架夜话或在帷床小憩。',
        parameters: {
          type: 'OBJECT',
          properties: {
            prop: {
              type: 'STRING',
              enum: ['fortune', 'tea', 'fireplace', 'gramophone', 'bookshelf', 'bed'],
              description: '要互动的私房物件。',
            },
          },
          required: ['prop'],
        },
      },
      {
        name: 'sanctuary_mood',
        label: '调整私房神态',
        description: '切换玫瑰之女在私房立绘中的情绪神态（平静、温柔微笑、好奇、微倦）。',
        parameters: {
          type: 'OBJECT',
          properties: {
            mood: {
              type: 'STRING',
              enum: ['neutral', 'gentle', 'curious', 'sleepy'],
              description: '目标神态标识。',
            },
          },
          required: ['mood'],
        },
      },
    ]),
  });

  const listeners = new Set();
  const memoryListeners = new Set();

  function safeStorage(storage) {
    if (storage !== undefined) return storage;
    try { return globalThis.localStorage || null; } catch { return null; }
  }

  function safeText(val, max = 400) {
    return typeof val === 'string' ? val.trim().slice(0, max) : '';
  }

  function normalizeScope(scope) {
    return scope === 'sanctuary' ? 'sanctuary' : 'theatre';
  }

  function clamp(v, lo, hi) {
    const n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function makeId(prefix = 'vt') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizeConfig(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const providerId = Object.prototype.hasOwnProperty.call(VOICE_PROVIDERS, input.provider)
      ? input.provider
      : DEFAULT_CONFIG.provider;
    const preset = VOICE_PROVIDERS[providerId];
    const rawEndpoint = safeText(input.endpoint, 500);
    const endpointValidForTransport = preset.transport === 'websocket'
      ? /^wss?:\/\//i.test(rawEndpoint)
      : (preset.transport === 'http' ? /^https?:\/\//i.test(rawEndpoint) : Boolean(rawEndpoint));
    const apiKeys = {};
    if (input.apiKeys && typeof input.apiKeys === 'object' && !Array.isArray(input.apiKeys)) {
      for (const [keyProvider, val] of Object.entries(input.apiKeys)) {
        if (!VOICE_PROVIDERS[keyProvider]?.requiresKey) continue;
        const cleanVal = safeText(val, 300);
        if (cleanVal) apiKeys[keyProvider] = cleanVal;
      }
    }
    let apiKey = '';
    if (preset.requiresKey) {
      if (typeof input.apiKey === 'string') {
        apiKey = safeText(input.apiKey, 300);
        if (apiKey) apiKeys[providerId] = apiKey;
        else delete apiKeys[providerId];
      } else {
        apiKey = apiKeys[providerId] || '';
      }
    }
    return {
      provider: providerId,
      endpoint: endpointValidForTransport ? rawEndpoint : preset.endpoint,
      model: safeText(input.model, 120) || preset.model,
      apiKey,
      apiKeys,
      voiceName: safeText(input.voiceName, 60) || preset.voiceName,
      vadMode: input.vadMode === 'push-to-talk' ? 'push-to-talk' : 'auto',
      enabledSanctuary: typeof input.enabledSanctuary === 'boolean' ? input.enabledSanctuary : true,
      enabledTheatre: typeof input.enabledTheatre === 'boolean' ? input.enabledTheatre : true,
      autoSpeakLines: typeof input.autoSpeakLines === 'boolean' ? input.autoSpeakLines : false,
      storyAutoSpeak: typeof input.storyAutoSpeak === 'boolean' ? input.storyAutoSpeak : true,
      enableMemory: typeof input.enableMemory === 'boolean' ? input.enableMemory : true,
      shareManorMemory: typeof input.shareManorMemory === 'boolean' ? input.shareManorMemory : true,
      enableActionDirectives: typeof input.enableActionDirectives === 'boolean' ? input.enableActionDirectives : true,
      volume: clamp(input.volume ?? DEFAULT_CONFIG.volume, 0, 1),
      systemPrompt: safeText(input.systemPrompt, 1200) || DEFAULT_CONFIG.systemPrompt,
    };
  }

  function getConfig(storage) {
    const store = safeStorage(storage);
    try {
      const raw = store?.getItem?.(STORAGE_KEY);
      if (!raw) return normalizeConfig(DEFAULT_CONFIG);
      return normalizeConfig(JSON.parse(raw));
    } catch {
      return normalizeConfig(DEFAULT_CONFIG);
    }
  }

  function notifyChange(cfg) {
    for (const fn of listeners) {
      try { fn(cfg); } catch {}
    }
  }

  function notifyMemoryChange(scope, mem) {
    for (const fn of memoryListeners) {
      try { fn(scope, mem); } catch {}
    }
  }

  function saveConfig(partial, storage) {
    const store = safeStorage(storage);
    const current = getConfig(store);
    const hasPartial = Boolean(partial && typeof partial === 'object');
    const nextProvider = hasPartial && Object.prototype.hasOwnProperty.call(VOICE_PROVIDERS, partial.provider)
      ? partial.provider
      : current.provider;
    const hasExplicitKeysMap = hasPartial && Object.prototype.hasOwnProperty.call(partial, 'apiKeys');
    const nextApiKeys = hasExplicitKeysMap ? {} : { ...(current.apiKeys || {}) };
    if (!hasExplicitKeysMap && VOICE_PROVIDERS[current.provider]?.requiresKey && current.apiKey) {
      nextApiKeys[current.provider] = current.apiKey;
    }
    if (hasExplicitKeysMap && partial.apiKeys && typeof partial.apiKeys === 'object' && !Array.isArray(partial.apiKeys)) {
      for (const [k, v] of Object.entries(partial.apiKeys)) {
        if (!VOICE_PROVIDERS[k]?.requiresKey) continue;
        const cleanVal = safeText(v, 300);
        if (cleanVal) nextApiKeys[k] = cleanVal;
      }
    }
    const nextPreset = VOICE_PROVIDERS[nextProvider];
    let nextApiKey = '';
    if (hasPartial && Object.prototype.hasOwnProperty.call(partial, 'apiKey')) {
      if (nextPreset?.requiresKey) {
        nextApiKey = safeText(partial.apiKey, 300);
        if (nextApiKey) nextApiKeys[nextProvider] = nextApiKey;
        else delete nextApiKeys[nextProvider];
      }
    } else if (nextPreset?.requiresKey) {
      nextApiKey = nextApiKeys[nextProvider] || '';
    }
    const next = normalizeConfig({
      ...current,
      ...(hasPartial ? partial : {}),
      provider: nextProvider,
      apiKey: nextApiKey,
      apiKeys: nextApiKeys,
    });
    try {
      store?.setItem?.(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    notifyChange(next);
    return next;
  }

  function clearCredentials(storage) {
    return saveConfig({ apiKey: '', apiKeys: {} }, storage);
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function subscribeMemory(fn) {
    if (typeof fn !== 'function') return () => {};
    memoryListeners.add(fn);
    return () => memoryListeners.delete(fn);
  }

  function validateConfig(cfg) {
    const normalized = normalizeConfig(cfg);
    const preset = VOICE_PROVIDERS[normalized.provider];
    if (!preset) return { ok: false, reason: '未知的语音接口协议。' };
    if (preset.transport === 'websocket') {
      let parsed;
      try { parsed = new URL(normalized.endpoint); } catch { parsed = null; }
      if (!parsed || !['wss:', 'ws:'].includes(parsed.protocol)) {
        return { ok: false, reason: 'WebSocket 接口地址必须为合法的 wss:// 或 ws:// 地址。' };
      }
      if (parsed.username || parsed.password) {
        return { ok: false, reason: '接口地址不可包含内嵌用户名或密码。' };
      }
      if (!normalized.model) return { ok: false, reason: '请填写实时语音模型 ID。' };
      if (preset.requiresKey && !normalized.apiKey) {
        return { ok: false, reason: '请先填写 API Key 或临时 Token。' };
      }
      return { ok: true, config: normalized };
    }
    if (preset.transport === 'http') {
      let parsed;
      try { parsed = new URL(normalized.endpoint); } catch { parsed = null; }
      if (!parsed || !['https:', 'http:'].includes(parsed.protocol)) {
        return { ok: false, reason: 'HTTP 语音接口必须为合法的 https:// 或 http:// 地址。' };
      }
      if (parsed.username || parsed.password) {
        return { ok: false, reason: '接口地址不可包含内嵌用户名或密码。' };
      }
      if (preset.requiresKey && !normalized.apiKey) {
        return { ok: false, reason: '请先填写语音接口 API Key。' };
      }
      return { ok: true, config: normalized };
    }
    return { ok: true, config: normalized };
  }

  function getScopeAvailability(scope, storage) {
    const normScope = normalizeScope(scope);
    const cfg = getConfig(storage);
    const preset = VOICE_PROVIDERS[cfg.provider];
    const scopeKey = normScope === 'sanctuary' ? 'enabledSanctuary' : 'enabledTheatre';
    const enabled = Boolean(cfg[scopeKey]);
    const validation = validateConfig(cfg);
    const ready = enabled && validation.ok;
    return {
      scope: normScope,
      enabled,
      ready,
      provider: cfg.provider,
      providerLabel: preset?.label || cfg.provider,
      model: cfg.model,
      voiceName: cfg.voiceName,
      vadMode: cfg.vadMode,
      autoSpeakLines: cfg.autoSpeakLines,
      storyAutoSpeak: cfg.storyAutoSpeak,
      enableMemory: cfg.enableMemory,
      shareManorMemory: cfg.shareManorMemory,
      enableActionDirectives: cfg.enableActionDirectives,
      reason: !enabled ? `未在 Settings 中开启 ${normScope}` : (validation.ok ? '' : validation.reason),
    };
  }

  // ==================== Long-Conversation Memory Context ====================

  function createEmptyMemory(scope) {
    return {
      version: 1,
      scope: normalizeScope(scope),
      summary: '',
      facts: [],
      turns: [],
      sessionHandle: '',
      sessionHandleUpdatedAt: 0,
      totalTurns: 0,
      updatedAt: 0,
    };
  }

  function normalizeMemory(raw, scope) {
    const base = createEmptyMemory(scope);
    if (!raw || typeof raw !== 'object') return base;
    const turns = Array.isArray(raw.turns)
      ? raw.turns
          .filter(t => t && typeof t === 'object' && typeof t.text === 'string' && t.text.trim())
          .map(t => ({
            id: safeText(t.id, 40) || makeId('vt'),
            role: t.role === 'user' || t.role === 'action' ? t.role : 'assistant',
            text: safeText(t.text, 500),
            actionId: safeText(t.actionId || '', 48) || undefined,
            actionLabel: safeText(t.actionLabel || '', 60) || undefined,
            ts: Number.isFinite(Number(t.ts)) ? Number(t.ts) : Date.now(),
          }))
          .slice(-MAX_HOT_TURNS)
      : [];
    const facts = Array.isArray(raw.facts)
      ? [...new Set(raw.facts.map(f => safeText(f, 80)).filter(Boolean))].slice(-MAX_FACTS)
      : [];
    return {
      version: 1,
      scope: base.scope,
      summary: safeText(raw.summary, MAX_SUMMARY_CHARS),
      facts,
      turns,
      sessionHandle: safeText(raw.sessionHandle, 300),
      sessionHandleUpdatedAt: Number.isFinite(Number(raw.sessionHandleUpdatedAt)) ? Number(raw.sessionHandleUpdatedAt) : 0,
      totalTurns: Number.isFinite(Number(raw.totalTurns)) ? Math.max(turns.length, Number(raw.totalTurns)) : turns.length,
      updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : 0,
    };
  }

  function memoryStorageKey(scope) {
    return MEMORY_KEY_PREFIX + normalizeScope(scope);
  }

  function getMemory(scope, storage) {
    const normScope = normalizeScope(scope);
    const store = safeStorage(storage);
    try {
      const raw = store?.getItem?.(memoryStorageKey(normScope));
      if (!raw) return createEmptyMemory(normScope);
      return normalizeMemory(JSON.parse(raw), normScope);
    } catch {
      return createEmptyMemory(normScope);
    }
  }

  function saveMemory(scope, mem, storage) {
    const normScope = normalizeScope(scope);
    const store = safeStorage(storage);
    const normalized = normalizeMemory(mem, normScope);
    try {
      store?.setItem?.(memoryStorageKey(normScope), JSON.stringify(normalized));
    } catch {}
    notifyMemoryChange(normScope, normalized);
    return normalized;
  }

  function extractFactsFromTurn(turn) {
    if (!turn || !turn.text) return [];
    const out = [];
    const text = turn.text.trim();
    if (turn.role === 'user') {
      const nameMatch = text.match(/(?:我叫|我是|叫我|可以叫我)([\u4e00-\u9fa5A-Za-z0-9·_-]{1,12})/);
      if (nameMatch && !/什么|谁|怎么|哪里|有点|累|困|想|在/.test(nameMatch[1])) {
        out.push(`访客称呼：${nameMatch[1]}`);
      }
      const prefMatch = text.match(/(?:我喜欢|我偏爱|我习惯|我最近在)([^，。！？,.!?]{2,22})/);
      if (prefMatch) {
        out.push(`访客提及：${prefMatch[0].slice(0, 28)}`);
      }
      const moodMatch = text.match(/(?:今天|最近|刚才|此刻)(?:有点|有些|很|特别)?(累|疲惫|焦虑|开心|难过|失眠|睡不着|平静|迷茫|想你)/);
      if (moodMatch) {
        out.push(`近期心绪：${moodMatch[0].slice(0, 24)}`);
      }
    } else if (turn.role === 'action' && turn.actionLabel) {
      out.push(`曾互动：${turn.actionLabel}`);
    }
    return out;
  }

  function condenseTurnsIntoSummary(existingSummary, batch) {
    const parts = [];
    for (const item of batch) {
      if (!item?.text) continue;
      if (item.role === 'user') parts.push(`客问「${item.text.slice(0, 34)}」`);
      else if (item.role === 'assistant') parts.push(`答以「${item.text.slice(0, 38)}」`);
      else if (item.role === 'action') parts.push(`[${item.actionLabel || item.text.slice(0, 20)}]`);
    }
    const digest = parts.join('；');
    if (!digest) return existingSummary || '';
    const merged = existingSummary ? `${existingSummary}\n· ${digest}` : `· ${digest}`;
    if (merged.length <= MAX_SUMMARY_CHARS) return merged;
    return '…' + merged.slice(merged.length - (MAX_SUMMARY_CHARS - 1));
  }

  function rememberTurn(scope, entry, storage) {
    const normScope = normalizeScope(scope);
    const cleanText = safeText(entry?.text, 500);
    if (!cleanText) return getMemory(normScope, storage);
    const mem = getMemory(normScope, storage);
    const role = entry?.role === 'user' || entry?.role === 'action' ? entry.role : 'assistant';
    const turn = {
      id: safeText(entry?.id, 40) || makeId('vt'),
      role,
      text: cleanText,
      actionId: safeText(entry?.actionId || '', 48) || undefined,
      actionLabel: safeText(entry?.actionLabel || '', 60) || undefined,
      ts: Number.isFinite(Number(entry?.ts)) ? Number(entry.ts) : Date.now(),
    };

    // Deduplicate rapid identical consecutive turn
    const last = mem.turns[mem.turns.length - 1];
    if (last && last.role === turn.role && last.text === turn.text && Math.abs(turn.ts - last.ts) < 2500) {
      return mem;
    }

    mem.turns.push(turn);
    mem.totalTurns = (mem.totalTurns || 0) + 1;
    mem.updatedAt = turn.ts;

    const newFacts = extractFactsFromTurn(turn);
    if (newFacts.length) {
      mem.facts = [...new Set([...mem.facts, ...newFacts])].slice(-MAX_FACTS);
    }

    if (mem.turns.length > MAX_HOT_TURNS) {
      const overflow = mem.turns.splice(0, Math.max(ROLL_BATCH_SIZE, mem.turns.length - (MAX_HOT_TURNS - ROLL_BATCH_SIZE)));
      mem.summary = condenseTurnsIntoSummary(mem.summary, overflow);
    }

    return saveMemory(normScope, mem, storage);
  }

  function updateSessionHandle(scope, handle, storage) {
    const normScope = normalizeScope(scope);
    const mem = getMemory(normScope, storage);
    mem.sessionHandle = safeText(handle, 300);
    mem.sessionHandleUpdatedAt = mem.sessionHandle ? Date.now() : 0;
    return saveMemory(normScope, mem, storage);
  }

  function getFreshSessionHandle(scope, storage, now = Date.now()) {
    const mem = getMemory(scope, storage);
    if (!mem.sessionHandle || !mem.sessionHandleUpdatedAt) return '';
    if (now - mem.sessionHandleUpdatedAt > SESSION_HANDLE_TTL_MS) return '';
    return mem.sessionHandle;
  }

  function clearMemory(scope = 'all', storage) {
    const store = safeStorage(storage);
    const targets = scope === 'all' ? ['theatre', 'sanctuary'] : [normalizeScope(scope)];
    for (const s of targets) {
      try { store?.removeItem?.(memoryStorageKey(s)); } catch {}
      notifyMemoryChange(s, createEmptyMemory(s));
    }
    return true;
  }

  function getMemoryStats(storage) {
    const t = getMemory('theatre', storage);
    const s = getMemory('sanctuary', storage);
    return {
      theatre: {
        turns: t.turns.length,
        totalTurns: t.totalTurns,
        hasSummary: Boolean(t.summary),
        factsCount: t.facts.length,
        updatedAt: t.updatedAt,
      },
      sanctuary: {
        turns: s.turns.length,
        totalTurns: s.totalTurns,
        hasSummary: Boolean(s.summary),
        factsCount: s.facts.length,
        updatedAt: s.updatedAt,
      },
    };
  }

  function exportMemoryDigest(scope, storage) {
    const normScope = normalizeScope(scope);
    const mem = getMemory(normScope, storage);
    const roomLabel = normScope === 'sanctuary' ? '庄园私房（Sanctuary）' : '活态书房剧场（Theatre）';
    const blocks = [];
    if (mem.facts.length) blocks.push(`记下线索：${mem.facts.join('；')}`);
    if (mem.summary) blocks.push(`前情摘录：\n${mem.summary}`);
    const recent = mem.turns.slice(-10).map(t => {
      if (t.role === 'user') return `访客：${t.text}`;
      if (t.role === 'action') return `【动作】${t.actionLabel || t.text}`;
      return `玫瑰之女：${t.text}`;
    });
    if (recent.length) blocks.push(recent.join('\n'));
    return {
      title: `${normScope === 'sanctuary' ? '私房夜话手记' : '书房问诊语音手记'} · ${new Date().toISOString().slice(0, 10)}`,
      subtitle: `${roomLabel} · 共 ${mem.totalTurns} 条对话记忆`,
      category: normScope === 'sanctuary' ? '私房语音' : '书房问诊',
      content: blocks.join('\n\n') || '今夜尚静，未录得对白。',
    };
  }

  // ==================== Action Tools & Intent Detection ====================

  function getRoomActions(scope) {
    return ROOM_ACTION_CATALOG[normalizeScope(scope)] || [];
  }

  function buildGeminiToolDeclarations(scope) {
    const list = getRoomActions(scope);
    if (!list.length) return [];
    return [{
      functionDeclarations: list.map(item => {
        const decl = {
          name: item.name,
          description: item.description,
          behavior: 'NON_BLOCKING',
        };
        const props = item.parameters?.properties;
        if (props && Object.keys(props).length > 0) {
          decl.parameters = item.parameters;
        }
        return decl;
      }),
    }];
  }

  function buildOpenAITools(scope) {
    return getRoomActions(scope).map(item => ({
      type: 'function',
      name: item.name,
      description: item.description,
      parameters: convertSchemaToLowercaseTypes(item.parameters),
    }));
  }

  function convertSchemaToLowercaseTypes(schema) {
    if (!schema || typeof schema !== 'object') return schema;
    if (Array.isArray(schema)) return schema.map(convertSchemaToLowercaseTypes);
    const out = {};
    for (const [k, v] of Object.entries(schema)) {
      if (k === 'type' && typeof v === 'string') out[k] = v.toLowerCase();
      else out[k] = convertSchemaToLowercaseTypes(v);
    }
    return out;
  }

  function stripActionMarkup(text) {
    const raw = String(text ?? '');
    let cleaned = raw.replace(/\[\[\s*ACTION\s*:[\s\S]*?\]\]/gi, '');
    cleaned = cleaned.replace(/\[\[\s*(?:A(?:C(?:T(?:I(?:O(?:N(?:\s*:[\s\S]*)?)?)?)?)?)?)?$/i, '');
    return cleaned.trim();
  }

  function parseVoiceActions(text) {
    const raw = String(text ?? '');
    const actions = [];
    const regex = /\[\[\s*ACTION\s*:\s*(\{[\s\S]*?\})\s*\]\]/gi;
    for (const match of raw.matchAll(regex)) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
          actions.push({
            name: parsed.name.trim(),
            args: parsed.args && typeof parsed.args === 'object' ? parsed.args : {},
          });
        }
      } catch {}
    }
    return {
      cleanText: stripActionMarkup(raw),
      actions,
    };
  }

  function detectIntentActions(scope, text, roomState = {}) {
    const normScope = normalizeScope(scope);
    const raw = safeText(text, 400);
    if (!raw) return [];
    const actions = [];
    const pushUnique = (name, args = {}) => {
      if (!actions.some(a => a.name === name)) actions.push({ name, args });
    };

    if (normScope === 'theatre') {
      if (/(?:把(?:玫瑰)?台?灯(?:关|熄|灭)|关掉(?:玫瑰)?台?灯|熄灭(?:玫瑰)?台?灯|关灯|熄灯|灭灯|暗一点|月光模式|turn off.*lamp|lamp off)/i.test(raw)) {
        pushUnique('theatre_lamp', { mode: 'off' });
      } else if (/(?:把(?:玫瑰)?台?灯(?:开|点|亮)|打开(?:玫瑰)?台?灯|点亮(?:玫瑰)?台?灯|开灯|点灯|亮灯|太暗了|暖灯|turn on.*lamp|lamp on)/i.test(raw)) {
        pushUnique('theatre_lamp', { mode: 'on' });
      } else if (/(?:开关(?:玫瑰)?台?灯|切换(?:玫瑰)?台?灯|切换灯光|换个灯|toggle.*lamp)/i.test(raw)) {
        pushUnique('theatre_lamp', { mode: 'toggle' });
      }

      if (/(?:推.*怀表|轻推怀表|看.*怀表|八点四十五|8[:：]45|黄铜怀表|push.*watch|pocket watch)/i.test(raw)) {
        pushUnique('theatre_watch', {});
      }

      if (/(?:翻.*病历|看.*病历|翻开病历|查.*病历|星图手札|翻手札|病历本|casebook|flip.*book)/i.test(raw)) {
        pushUnique('theatre_casebook', {});
      }

      if (/(?:叩门|入席|请进|坐下吧|回来坐|enter study)/i.test(raw)) {
        pushUnique('theatre_presence', { mode: 'enter' });
      } else if (/(?:起身暂离|暂离|先离开|起身吧|step away|leave desk)/i.test(raw)) {
        pushUnique('theatre_presence', { mode: 'leave' });
      }

      if (/(?:近景|凑近一点|离近点|看清楚点|close ?up)/i.test(raw)) {
        pushUnique('theatre_framing', { framing: 'closeup' });
      } else if (/(?:对坐|坐近点|问诊视角|consultation)/i.test(raw)) {
        pushUnique('theatre_framing', { framing: 'consultation' });
      } else if (/(?:全景|拉远一点|看整个书房|full view)/i.test(raw)) {
        pushUnique('theatre_framing', { framing: 'full' });
      }

      if (/(?:笑一下|微笑|笑一笑)/i.test(raw)) pushUnique('theatre_mood', { mood: 'polite_smile' });
      else if (/(?:闭目|闭上眼|歇会儿)/i.test(raw)) pushUnique('theatre_mood', { mood: 'closed_rest' });
      else if (/(?:记下来|帮我记|记录一下)/i.test(raw)) pushUnique('theatre_mood', { mood: 'recording' });

      if (/(?:微风|花瓣|起风|吹风)/i.test(raw)) pushUnique('theatre_atmosphere', { effect: 'wind' });
      else if (/(?:打雷|冷雷|闪电|雷声)/i.test(raw)) pushUnique('theatre_atmosphere', { effect: 'lightning' });
      else if (/(?:雕花镜|看看镜子|照镜子)/i.test(raw)) pushUnique('theatre_atmosphere', { effect: 'mirror' });
      else if (/(?:蘸墨|墨水瓶|提笔)/i.test(raw)) pushUnique('theatre_atmosphere', { effect: 'ink' });
      else if (/(?:手稿|草稿)/i.test(raw)) pushUnique('theatre_atmosphere', { effect: 'drafts' });
      else if (/(?:红玫瑰|书架.*玫瑰)/i.test(raw)) pushUnique('theatre_atmosphere', { effect: 'roses' });
    } else {
      if (/(?:暴雨|雷雨|暴风雨|storm)/i.test(raw)) pushUnique('sanctuary_weather', { weather: 'storm' });
      else if (/(?:下雪|初雪|飘雪|snow)/i.test(raw)) pushUnique('sanctuary_weather', { weather: 'snow' });
      else if (/(?:晴夜|晴天|天晴|暖金|放晴|clear)/i.test(raw)) pushUnique('sanctuary_weather', { weather: 'clear' });
      else if (/(?:细雨|小雨|下雨|切换.*细雨)/i.test(raw)) pushUnique('sanctuary_weather', { weather: 'rain' });
      else if (/(?:换个天气|切换天气)/i.test(raw)) pushUnique('sanctuary_weather', { weather: 'next' });

      if (/(?:停.*音乐|关.*音乐|停.*留声机|停.*八音盒|静音音乐)/i.test(raw)) {
        pushUnique('sanctuary_music', { mode: 'off' });
      } else if (/(?:放.*音乐|开.*音乐|播.*音乐|留声机.*放|八音盒|来点音乐)/i.test(raw)) {
        pushUnique('sanctuary_music', { mode: 'on' });
      } else if (/(?:切换音乐|开关音乐)/i.test(raw)) {
        pushUnique('sanctuary_music', { mode: 'toggle' });
      }

      if (/(?:关.*雨声|停.*雨声)/i.test(raw)) pushUnique('sanctuary_rain_sound', { mode: 'off' });
      else if (/(?:开.*雨声|听雨|放.*雨声)/i.test(raw)) pushUnique('sanctuary_rain_sound', { mode: 'on' });

      if (/(?:晚安|助眠|想睡|要睡了|哄我睡|睡一会)/i.test(raw)) {
        const minMatch = raw.match(/(15|30|45)\s*分钟/);
        const mins = minMatch ? Number(minMatch[1]) : undefined;
        pushUnique('sanctuary_sleep', mins ? { mode: 'sleep', minutes: mins } : { mode: 'sleep' });
      } else if (/(?:醒来|我醒了|取消助眠|退出助眠|起床)/i.test(raw) && roomState?.sleeping) {
        pushUnique('sanctuary_sleep', { mode: 'wake' });
      }

      if (/(?:抽.*签|玫瑰签|今日签|签语|fortune)/i.test(raw)) pushUnique('sanctuary_prop', { prop: 'fortune' });
      else if (/(?:喝茶|泡茶|茶歇|tea)/i.test(raw)) pushUnique('sanctuary_prop', { prop: 'tea' });
      else if (/(?:添柴|壁炉|炉火|火花)/i.test(raw)) pushUnique('sanctuary_prop', { prop: 'fireplace' });
      else if (/(?:打开留声机|看看留声机|唱片)/i.test(raw)) pushUnique('sanctuary_prop', { prop: 'gramophone' });
      else if (/(?:翻书|书架|听故事|炉边夜话)/i.test(raw)) pushUnique('sanctuary_prop', { prop: 'bookshelf' });
      else if (/(?:小憩|去床上|躺会儿)/i.test(raw)) pushUnique('sanctuary_prop', { prop: 'bed' });

      if (/(?:微笑|温柔点)/i.test(raw)) pushUnique('sanctuary_mood', { mood: 'gentle' });
      else if (/(?:好奇|歪头)/i.test(raw)) pushUnique('sanctuary_mood', { mood: 'curious' });
      else if (/(?:困了|犯困)/i.test(raw)) pushUnique('sanctuary_mood', { mood: 'sleepy' });
    }

    return actions;
  }

  function composeSystemInstruction(options = {}, storage) {
    const normScope = normalizeScope(options.scope);
    const cfg = getConfig(storage);
    const sections = [];

    const basePrompt = safeText(options.systemInstruction, 1200) || cfg.systemPrompt;
    sections.push(basePrompt);
    if (options.systemInstruction && cfg.systemPrompt && !options.systemInstruction.includes(cfg.systemPrompt.slice(0, 12))) {
      sections.push(`声线与人格基调：${cfg.systemPrompt}`);
    }

    const roomStateText = typeof options.getRoomStateSummary === 'function'
      ? safeText(options.getRoomStateSummary(), 360)
      : safeText(options.roomStateSummary, 360);
    if (roomStateText) {
      sections.push(`[当前舞台实况]\n${roomStateText}`);
    }

    if (cfg.shareManorMemory && root?.RoseManorAI?.collectManorContext) {
      try {
        const manorCtx = root.RoseManorAI.collectManorContext(storage);
        const manorSummary = root.RoseManorAI.formatContextSummary(manorCtx);
        if (manorSummary) sections.push(`[庄园跨室记忆]\n${manorSummary}`);
      } catch {}
    }

    if (cfg.enableMemory) {
      const mem = getMemory(normScope, storage);
      const memLines = [];
      if (mem.facts.length) memLines.push(`已记住的访客线索：${mem.facts.join('；')}`);
      if (mem.summary) memLines.push(`较早对话摘录：\n${mem.summary}`);
      const recentDialogue = mem.turns
        .filter(t => t.role === 'user' || t.role === 'assistant')
        .slice(-8)
        .map(t => `${t.role === 'user' ? '访客' : '你'}：${t.text.slice(0, 110)}`);
      if (recentDialogue.length) {
        memLines.push(`最近交谈回顾：\n${recentDialogue.join('\n')}`);
      }
      if (memLines.length) {
        sections.push(`[本室长对话记忆]\n${memLines.join('\n')}`);
      }

      if (cfg.shareManorMemory) {
        const otherScope = normScope === 'sanctuary' ? 'theatre' : 'sanctuary';
        const otherMem = getMemory(otherScope, storage);
        const otherRecent = otherMem.turns.filter(t => t.role === 'user' || t.role === 'assistant').slice(-2);
        if (otherRecent.length) {
          const otherLabel = otherScope === 'sanctuary' ? '庄园私房' : '活态书房剧场';
          const snippet = otherRecent.map(t => `${t.role === 'user' ? '访客' : '你'}「${t.text.slice(0, 48)}」`).join(' / ');
          sections.push(`[跨房间余韵] 访客先前在${otherLabel}曾谈及：${snippet}。若自然契合可轻描淡写照应一笔。`);
        }
      }
    }

    if (cfg.enableActionDirectives) {
      const actionList = getRoomActions(normScope)
        .map(a => `- ${a.name}（${a.label}）：${a.description}`)
        .join('\n');
      sections.push([
        '[舞台动作指令联动规范]',
        '当访客请求或语境自然需要改变环境或做出动作时，请直接调用对应工具函数；若当前协议不支持工具调用，可在回复末尾附带单行标记 [[ACTION:{"name":"工具名","args":{...}}]]（前端会自动隐藏并执行，请勿在口语中念出标记）。',
        actionList,
      ].join('\n'));
    }

    return sections.filter(Boolean).join('\n\n').slice(0, 4600);
  }

  function buildGeminiSetupMessage(cfg, systemInstructionOverride = '', options = {}) {
    const normalized = normalizeConfig(cfg);
    const modelPath = normalized.model.startsWith('models/') ? normalized.model : `models/${normalized.model}`;
    const instruction = safeText(systemInstructionOverride, 4600) || normalized.systemPrompt;
    const setup = {
      model: modelPath,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: normalized.voiceName || 'Aoede',
            },
          },
        },
      },
      systemInstruction: {
        parts: [{ text: instruction }],
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: {
        slidingWindow: {},
      },
      sessionResumption: options.sessionHandle ? { handle: options.sessionHandle } : {},
    };

    if (/extended-thinking/i.test(normalized.model)) {
      setup.generationConfig.thinkingConfig = { thinkingLevel: 'low' };
    }

    if (normalized.vadMode === 'push-to-talk') {
      setup.realtimeInputConfig = {
        automaticActivityDetection: {
          disabled: true,
        },
      };
    }

    const scope = options.scope;
    const tools = Array.isArray(options.tools)
      ? options.tools
      : (scope && normalized.enableActionDirectives ? buildGeminiToolDeclarations(scope) : []);
    if (tools.length) {
      setup.tools = tools;
    }

    return { setup };
  }

  function buildGeminiWebSocketUrl(cfg) {
    let base = cfg.endpoint.trim();
    const key = safeText(cfg.apiKey, 300);
    const isEphemeral = /^auth_tokens\//i.test(key);
    if (isEphemeral) {
      base = base.replace(/BidiGenerateContent(?![A-Za-z])/i, 'BidiGenerateContentConstrained');
    }
    const sep = base.includes('?') ? '&' : '?';
    const paramName = isEphemeral ? 'access_token' : 'key';
    return `${base}${sep}${paramName}=${encodeURIComponent(key)}`;
  }

  function resolveModelsUrl(endpoint) {
    const httpUrl = String(endpoint || '').trim().replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:');
    const parsed = new URL(httpUrl);
    let pathname = parsed.pathname.replace(/\/+$/, '');
    if (/\/models$/i.test(pathname)) {
      return `${parsed.origin}${pathname}`;
    }
    pathname = pathname
      .replace(/\/(?:chat\/completions|completions|responses|audio\/speech|speech|realtime)$/i, '')
      .replace(/\/+$/, '');
    return pathname ? `${parsed.origin}${pathname}/models` : `${parsed.origin}/v1/models`;
  }

  async function fetchAvailableVoiceModels(candidate) {
    const cfg = normalizeConfig(candidate);
    const preset = VOICE_PROVIDERS[cfg.provider];
    if (!preset) return { ok: false, models: [], message: '未知的语音接口协议。' };
    if (cfg.provider === 'browser-speech' || cfg.provider === 'feiyu-local') {
      return { ok: true, models: preset.models || [], message: cfg.provider === 'feiyu-local' ? '肥鱼本地 TTS 已使用本机 CosyVoice3 预设模型。' : '本地浏览器语音无需远端拉取模型。' };
    }
    if (!cfg.apiKey) {
      return { ok: false, models: preset.models || [], message: '请先填写 API Key 再拉取可用模型列表。' };
    }

    if (cfg.provider === 'gemini-live') {
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
          headers: { 'x-goog-api-key': cfg.apiKey },
        });
        if (!res.ok) return { ok: false, models: preset.models || [], message: `拉取失败 (HTTP ${res.status})，请核对 API Key 或网络代理。` };
        const data = await res.json();
        const items = Array.isArray(data?.models) ? data.models : [];
        const liveModels = items
          .filter(m => {
            const methods = Array.isArray(m?.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
            return methods.some(method => /bidiGenerateContent/i.test(method)) || /live/i.test(m?.name || '');
          })
          .map(m => {
            const id = String(m.name || '').replace(/^models\//, '');
            return {
              id,
              label: m.displayName || id,
              hint: 'Google AI Studio 可用',
            };
          })
          .filter(m => m.id);
        return {
          ok: true,
          models: liveModels,
          message: liveModels.length
            ? `已从 Google AI Studio 拉取 ${liveModels.length} 个实时语音模型。`
            : '接口连通正常，但未筛选到标记 bidiGenerateContent 的模型，已保留官方推荐预设。',
        };
      } catch (err) {
        return { ok: false, models: preset.models || [], message: `拉取模型失败：${err?.message || '请检查网络连通性。'}` };
      }
    }

    // OpenAI Realtime / Custom TTS compatible /v1/models lookup
    try {
      const modelsUrl = resolveModelsUrl(cfg.endpoint);
      const res = await fetch(modelsUrl, {
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      });
      if (!res.ok) return { ok: false, models: preset.models || [], message: `拉取失败 (HTTP ${res.status})，请检查端点或密钥。` };
      const data = await res.json();
      const rawList = Array.isArray(data?.data) ? data.data : [];
      const matcher = cfg.provider === 'custom-tts' ? /tts|speech|audio/i : /realtime|audio/i;
      const filtered = rawList
        .map(m => String(m?.id || '').trim())
        .filter(Boolean)
        .filter(id => matcher.test(id));
      const chosen = (filtered.length ? filtered : rawList.map(m => String(m?.id || '').trim()).filter(Boolean)).slice(0, 40);
      const models = chosen.map(id => ({ id, label: id, hint: '接口返回' }));
      return {
        ok: true,
        models,
        message: models.length ? `已从接口拉取 ${models.length} 个模型。` : '接口未返回模型列表，已保留预设。',
      };
    } catch (err) {
      return { ok: false, models: preset.models || [], message: `拉取模型失败：${err?.message || '请检查跨域或地址。'}` };
    }
  }

  function buildOpenAIRealtimeUrl(cfg) {
    const base = cfg.endpoint.trim();
    if (/model=/i.test(base)) return base;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}model=${encodeURIComponent(cfg.model)}`;
  }

  function base64ToInt16(b64) {
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return new Int16Array(bytes.buffer);
  }

  function int16ToBase64(int16) {
    const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function float32ToPcm16(float32) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  function resampleToPcm16(float32, inputRate, targetRate = 16000) {
    if (!inputRate || inputRate === targetRate) return float32ToPcm16(float32);
    const ratio = inputRate / targetRate;
    const newLen = Math.max(1, Math.round(float32.length / ratio));
    const result = new Float32Array(newLen);
    for (let i = 0; i < newLen; i++) {
      const idx = Math.min(float32.length - 1, Math.round(i * ratio));
      result[i] = float32[idx];
    }
    return float32ToPcm16(result);
  }

  function computeRms(float32) {
    if (!float32 || !float32.length) return 0;
    let sumSq = 0;
    for (let i = 0; i < float32.length; i++) sumSq += float32[i] * float32[i];
    return Math.min(1, Math.sqrt(sumSq / float32.length) * 4.2);
  }

  class PcmAudioPlayer {
    constructor(volume = 0.85, onSpeakingChange = null, onAmplitude = null) {
      this.volume = volume;
      this.onSpeakingChange = onSpeakingChange;
      this.onAmplitude = onAmplitude;
      this.ctx = null;
      this.gain = null;
      this.nextTime = 0;
      this.sources = new Set();
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) throw new Error('当前浏览器不支持 Web Audio API。');
        this.ctx = new AC({ sampleRate: 24000 });
        this.gain = this.ctx.createGain();
        this.gain.gain.value = this.volume;
        this.gain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setVolume(v) {
      this.volume = clamp(v, 0, 1);
      if (this.gain) this.gain.gain.value = this.volume;
    }

    enqueuePcm16(int16, sampleRate = 24000) {
      if (!int16 || !int16.length) return;
      this.ensureContext();
      const floatData = new Float32Array(int16.length);
      let sumSq = 0;
      for (let i = 0; i < int16.length; i++) {
        const v = int16[i] / 32768;
        floatData[i] = v;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / int16.length);
      this.onAmplitude?.(Math.min(1, rms * 3.8));

      const buffer = this.ctx.createBuffer(1, floatData.length, sampleRate);
      buffer.copyToChannel(floatData, 0);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.gain);

      const now = this.ctx.currentTime;
      const startAt = Math.max(now + 0.015, this.nextTime);
      this.nextTime = startAt + buffer.duration;

      const wasSilent = this.sources.size === 0;
      this.sources.add(src);
      if (wasSilent) this.onSpeakingChange?.(true);

      src.onended = () => {
        this.sources.delete(src);
        if (this.sources.size === 0) {
          this.onAmplitude?.(0);
          this.onSpeakingChange?.(false);
        }
      };
      src.start(startAt);
    }

    interrupt() {
      for (const src of this.sources) {
        try { src.onended = null; src.stop(); } catch {}
      }
      this.sources.clear();
      this.nextTime = this.ctx ? this.ctx.currentTime : 0;
      this.onAmplitude?.(0);
      this.onSpeakingChange?.(false);
    }

    stop() {
      this.interrupt();
      this.nextTime = 0;
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
        this.gain = null;
      }
    }
  }

  function generateFallbackReply(scope, userText, executedActions = [], memory = null, roomState = {}) {
    const normScope = normalizeScope(scope);
    const clean = safeText(userText, 160);
    const actionLabels = executedActions.map(a => a.label || a.detail).filter(Boolean);
    const nameFact = memory?.facts?.find(f => f.startsWith('访客称呼：'));
    const guestName = nameFact ? nameFact.replace('访客称呼：', '') : '';
    const prefix = guestName ? `${guestName}，` : '';

    if (actionLabels.length) {
      if (normScope === 'theatre') {
        const first = executedActions[0];
        if (first.name === 'theatre_lamp') {
          return first.args?.mode === 'off' || roomState?.lighting === 'moonlight'
            ? `${prefix}暖灯已经合上了，彩窗外的冷月光正好落在案头。这样说话，你会更自在些吗？`
            : `${prefix}我把琥珀玫瑰灯重新点亮了。光影稳下来之后，我们可以继续刚才的话题。`;
        }
        if (first.name === 'theatre_watch') {
          return `${prefix}怀表推到你手边了。表针依然停在八点四十五，但你若贴近听，还能听见齿轮轻轻走动。`;
        }
        if (first.name === 'theatre_casebook') {
          return `${prefix}我把病历翻到了最新一页，刚才谈到的线索也一并留白记好了。你想先核对哪一处？`;
        }
        if (first.name === 'theatre_atmosphere') {
          return `${prefix}书房里的气息随你动了一下——${actionLabels.join('、')}已经照办。继续说吧，我在听。`;
        }
        return `${prefix}已经照你的意思完成了「${actionLabels.join('、')}」。案头的灯影正静，我们接着聊吧。`;
      }
      const first = executedActions[0];
      if (first.name === 'sanctuary_sleep') {
        return first.args?.mode === 'wake'
          ? `${prefix}已经把窗幔轻轻掀开了。先缓一缓眼睛，不急着起身。`
          : `${prefix}炉灯调暗了，雨声也替你留着。安心歇一会儿，今晚我守着这盏灯。`;
      }
      if (first.name === 'sanctuary_weather') {
        return `${prefix}窗外的夜色已经换了光景（${actionLabels.join('、')}）。窝在炉边看外头，倒更衬今夜的茶香。`;
      }
      return `${prefix}已经为你安排好了「${actionLabels.join('、')}」。炉火还暖着，你还有什么想做的吗？`;
    }

    if (/记得|刚才|上次|之前|还记/.test(clean) && memory?.turns?.length > 1) {
      const prior = [...memory.turns].reverse().find(t => t.role === 'user' && t.text !== clean);
      if (prior) {
        return `${prefix}当然记得。你先前才提过「${prior.text.slice(0, 32)}」${memory.facts.length ? `，我也还留心着${memory.facts[memory.facts.length - 1]}` : ''}。今夜想沿着那件事往下说吗？`;
      }
    }

    if (normScope === 'theatre') {
      if (/累|疲惫|烦|难过|失眠|睡不着/.test(clean)) {
        return `${prefix}先把肩头松下来吧。今夜不必急着把所有症结都拆开，你愿意的话，我可以先熄掉台灯，只留冷月光陪你坐一会儿。`;
      }
      return clean
        ? `${prefix}我把你说的「${clean.slice(0, 26)}」记进手札里了。窗外雨声还匀，你想让我推过怀表，还是翻开上一页病历细看？`
        : `${prefix}问诊桌前的灯还亮着。你随时开口，或者让我替你熄灯、推怀表、翻病历都可以。`;
    }

    if (/累|困|睡|休息/.test(clean)) {
      return `${prefix}听得出你今天走了很长一段路。要不要我为你开启晚安助眠，或者放一首轻一点的留声机华尔兹？`;
    }
    return clean
      ? `${prefix}听见了——「${clean.slice(0, 26)}」。壁炉的火光正好落在茶杯边，若想换窗外天气、放段音乐或抽一支今日玫瑰签，直接告诉我就好。`
      : `${prefix}我在壁炉边听着呢。想聊些什么，或者让我替你换个窗外夜色？`;
  }

  async function testConnection(candidate) {
    const check = validateConfig(candidate);
    if (!check.ok) {
      return { ok: false, message: check.reason };
    }
    const cfg = check.config;

    if (cfg.provider === 'browser-speech') {
      const synth = globalThis.speechSynthesis;
      if (!synth) return { ok: false, message: '当前浏览器不支持 Web Speech API。' };
      const voices = synth.getVoices ? synth.getVoices() : [];
      const zhCount = voices.filter(v => /zh|cmn|chinese/i.test(v.lang || v.name)).length;
      const hasStt = Boolean(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition);
      return {
        ok: true,
        latencyMs: 0,
        message: `浏览器本地语音就绪（检测到 ${voices.length} 个音色，其中中文 ${zhCount} 个；麦克风转写${hasStt ? '可用' : '需用文本输入'}）。`,
      };
    }

    if (cfg.provider === 'gemini-live') {
      if (typeof globalThis.WebSocket !== 'function') {
        return { ok: false, message: '当前环境不支持 WebSocket。' };
      }
      const started = Date.now();
      return new Promise(resolve => {
        let settled = false;
        let ws = null;
        const done = result => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try { ws?.close(); } catch {}
          resolve(result);
        };
        const timer = setTimeout(() => {
          done({ ok: false, message: '握手超时（10s），请检查网络代理、端点地址或 API Key。' });
        }, 10000);

        try {
          ws = new WebSocket(buildGeminiWebSocketUrl(cfg));
        } catch (err) {
          done({ ok: false, message: `无法创建 WebSocket：${err?.message || err}` });
          return;
        }

        ws.onopen = () => {
          ws.send(JSON.stringify(buildGeminiSetupMessage(cfg, '', { scope: 'theatre' })));
        };
        ws.onmessage = async event => {
          try {
            const rawText = typeof event.data === 'string'
              ? event.data
              : (event.data instanceof Blob ? await event.data.text() : '');
            const msg = JSON.parse(rawText || '{}');
            if (msg.setupComplete !== undefined) {
              done({
                ok: true,
                latencyMs: Date.now() - started,
                message: `Gemini Live 握手成功（${Date.now() - started}ms · 模型 ${cfg.model} · 音色 ${cfg.voiceName} · 工具联动就绪）。`,
              });
            }
          } catch {}
        };
        ws.onerror = () => {
          done({ ok: false, message: 'WebSocket 连接失败，请核对 API Key、模型 ID 与网络连通性。' });
        };
        ws.onclose = event => {
          if (!settled) {
            const reason = event.reason ? `：${event.reason}` : '';
            done({ ok: false, message: `连接在握手前关闭 (code ${event.code})${reason}` });
          }
        };
      });
    }

    if (cfg.provider === 'openai-realtime') {
      const started = Date.now();
      return {
        ok: true,
        latencyMs: Date.now() - started,
        message: `OpenAI Realtime 配置格式已校验通过（模型 ${cfg.model} · 音色 ${cfg.voiceName}；支持工具指令与实时音频）。`,
      };
    }

    if (cfg.provider === 'feiyu-local') {
      const started = Date.now();
      try {
        const parsed = new URL(cfg.endpoint);
        const healthUrl = `${parsed.origin}/health`;
        const res = await fetch(healthUrl, { method: 'GET' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.status !== 'ok') {
          const detail = data.status === 'loading'
            ? '肥鱼本地模型正在加载显存，请等待数秒后重试。'
            : `服务返回 HTTP ${res.status}${data.error ? `（${data.error}）` : ''}。`;
          return { ok: false, message: detail };
        }
        const styles = Array.isArray(data.styles) && data.styles.length ? data.styles.join(' / ') : 'gentle / cute';
        return {
          ok: true,
          latencyMs: Date.now() - started,
          message: `肥鱼本地 TTS 已就绪（${Date.now() - started}ms · ${data.cuda ? 'CUDA 加速' : 'CPU'} · 可用声线 ${styles}）。`,
        };
      } catch (err) {
        return {
          ok: false,
          message: `无法连接本地肥鱼 TTS（${cfg.endpoint}）：${err?.message || '请确认 WSL 肥鱼服务已在 9880 端口运行。'}`,
        };
      }
    }

    if (cfg.provider === 'custom-tts') {
      const started = Date.now();
      try {
        const res = await fetch(cfg.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: cfg.model,
            voice: cfg.voiceName,
            input: '连线成功。',
          }),
        });
        if (!res.ok) {
          return { ok: false, message: `TTS 接口返回 HTTP ${res.status}，请检查端点与密钥。` };
        }
        return {
          ok: true,
          latencyMs: Date.now() - started,
          message: `TTS 语音合成接口连通成功（${Date.now() - started}ms · ${cfg.model}）。`,
        };
      } catch (err) {
        return { ok: false, message: `TTS 请求失败：${err?.message || '请检查地址或跨域策略。'}` };
      }
    }

    return { ok: false, message: '不支持的语音协议。' };
  }

  function startSimulatedAmplitude(onAmplitude) {
    if (typeof onAmplitude !== 'function') return () => {};
    let phase = 0;
    const id = setInterval(() => {
      phase += 0.65;
      const amp = 0.28 + 0.34 * Math.abs(Math.sin(phase)) + 0.16 * Math.abs(Math.sin(phase * 2.3));
      onAmplitude(Math.min(0.95, amp));
    }, 90);
    return () => {
      clearInterval(id);
      onAmplitude(0);
    };
  }

  const STORY_MOOD_STYLES = Object.freeze({
    neutral: 'gentle, poised Victorian gothic storyteller, warm and unhurried in natural Mandarin',
    gentle: 'softly smiling, tender, intimate fireside storyteller in natural Mandarin',
    curious: 'intrigued, lightly mysterious, inquisitive storytelling tone in natural Mandarin',
    sleepy: 'hushed, drowsy, soothing late-night whisper by candlelight in natural Mandarin',
  });

  const MAX_TTS_CACHE_ITEMS = 16;
  const ttsAudioCache = new Map();
  let activeSpeakCleanup = null;

  function cacheGetAudio(key) {
    if (!ttsAudioCache.has(key)) return null;
    const val = ttsAudioCache.get(key);
    ttsAudioCache.delete(key);
    ttsAudioCache.set(key, val);
    return val;
  }

  function cacheSetAudio(key, entry) {
    if (!key || !entry) return;
    if (ttsAudioCache.has(key)) ttsAudioCache.delete(key);
    ttsAudioCache.set(key, entry);
    while (ttsAudioCache.size > MAX_TTS_CACHE_ITEMS) {
      const oldestKey = ttsAudioCache.keys().next().value;
      ttsAudioCache.delete(oldestKey);
    }
  }

  function stopSpeaking() {
    if (typeof activeSpeakCleanup === 'function') {
      const fn = activeSpeakCleanup;
      activeSpeakCleanup = null;
      try { fn(); } catch {}
    } else {
      try { globalThis.speechSynthesis?.cancel?.(); } catch {}
    }
  }

  function resolveNarrationStyle(options = {}) {
    const custom = safeText(options.style, 240);
    if (custom) return custom;
    const mood = typeof options.mood === 'string' ? options.mood.toLowerCase() : 'neutral';
    return STORY_MOOD_STYLES[mood] || STORY_MOOD_STYLES.neutral;
  }

  function buildGeminiTtsRequest(cfg, text, options = {}) {
    const normalized = normalizeConfig(cfg);
    const clean = stripActionMarkup(safeText(text, 900));
    const model = safeText(options.ttsModel, 80) || 'gemini-3.8-flash-tts';
    const voice = safeText(options.voiceName, 60) || normalized.voiceName || 'Aoede';
    const style = resolveNarrationStyle(options);
    return {
      url: 'https://generativelanguage.googleapis.com/v1beta/interactions',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': normalized.apiKey,
      },
      body: {
        model,
        input: [{
          type: 'user_input',
          content: [{
            type: 'text',
            text: clean,
            annotations: [{
              type: 'speech_metadata',
              style,
            }],
          }],
        }],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice }],
        },
      },
    };
  }

  function extractGeminiInteractionAudio(payload) {
    if (!payload || typeof payload !== 'object') return null;
    if (payload.output_audio?.data) {
      return {
        data: payload.output_audio.data,
        mimeType: payload.output_audio.mime_type || payload.output_audio.mimeType || 'audio/wav',
      };
    }
    const steps = Array.isArray(payload.steps) ? payload.steps : [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      if (!step || (step.type && step.type !== 'model_output')) continue;
      const content = Array.isArray(step.content) ? step.content : [];
      for (let j = content.length - 1; j >= 0; j--) {
        const block = content[j];
        if (block?.type === 'audio' && typeof block.data === 'string' && block.data) {
          return {
            data: block.data,
            mimeType: block.mime_type || block.mimeType || 'audio/wav',
          };
        }
      }
    }
    const outputs = Array.isArray(payload.outputs) ? payload.outputs : [];
    for (let i = outputs.length - 1; i >= 0; i--) {
      const out = outputs[i];
      if (out?.type === 'audio' && typeof out.data === 'string' && out.data) {
        return {
          data: out.data,
          mimeType: out.mime_type || out.mimeType || 'audio/wav',
        };
      }
    }
    return null;
  }

  function base64ToUint8Array(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function playEncodedAudio(arrayBuffer, mimeType, options = {}, registerCancel = () => {}) {
    const volume = clamp(options.volume ?? 0.85, 0, 1);
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (AC && typeof arrayBuffer?.slice === 'function') {
      return new Promise(resolve => {
        let settled = false;
        let ctx = null;
        let src = null;
        let meterId = 0;
        const done = ok => {
          if (settled) return;
          settled = true;
          clearInterval(meterId);
          if (src) {
            try { src.onended = null; src.stop(); } catch {}
            src = null;
          }
          if (ctx) {
            ctx.close().catch(() => {});
            ctx = null;
          }
          options.onAmplitude?.(0);
          options.onSpeakingChange?.(false);
          resolve(ok);
        };
        registerCancel(() => done(false));
        if (options.signal?.aborted) { done(false); return; }
        (async () => {
          try {
            ctx = new AC();
            if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
            const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
            if (settled || options.signal?.aborted) { done(false); return; }
            src = ctx.createBufferSource();
            src.buffer = decoded;
            const gain = ctx.createGain();
            gain.gain.value = volume;
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            analyser.connect(gain);
            gain.connect(ctx.destination);
            const samples = new Float32Array(analyser.fftSize);
            options.onSpeakingChange?.(true);
            meterId = setInterval(() => {
              if (settled || !ctx) return;
              try {
                analyser.getFloatTimeDomainData(samples);
                options.onAmplitude?.(computeRms(samples));
              } catch {}
            }, 55);
            src.onended = () => done(true);
            src.start(0);
          } catch {
            if (settled) return;
            if (ctx) {
              ctx.close().catch(() => {});
              ctx = null;
            }
            if (typeof globalThis.Audio === 'function' && typeof URL?.createObjectURL === 'function') {
              playViaHtmlAudio(arrayBuffer, mimeType, options, registerCancel).then(ok => {
                if (!settled) { settled = true; resolve(ok); }
              });
            } else {
              done(false);
            }
          }
        })();
      });
    }
    return playViaHtmlAudio(arrayBuffer, mimeType, options, registerCancel);
  }

  function playViaHtmlAudio(arrayBuffer, mimeType, options = {}, registerCancel = () => {}) {
    if (typeof globalThis.Audio !== 'function' || typeof URL?.createObjectURL !== 'function') {
      return Promise.resolve(false);
    }
    return new Promise(resolve => {
      let settled = false;
      let stopWave = () => {};
      const blob = new Blob([arrayBuffer], { type: mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = clamp(options.volume ?? 0.85, 0, 1);
      const done = ok => {
        if (settled) return;
        settled = true;
        stopWave();
        try { audio.pause(); audio.src = ''; } catch {}
        try { URL.revokeObjectURL(url); } catch {}
        options.onAmplitude?.(0);
        options.onSpeakingChange?.(false);
        resolve(ok);
      };
      registerCancel(() => done(false));
      if (options.signal?.aborted) { done(false); return; }
      audio.onplay = () => {
        options.onSpeakingChange?.(true);
        stopWave = startSimulatedAmplitude(options.onAmplitude);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio.play().catch(() => done(false));
    });
  }

  function speakWithBrowserSpeech(clean, cfg, options = {}, registerCancel = () => {}) {
    const synth = globalThis.speechSynthesis;
    if (!synth || typeof globalThis.SpeechSynthesisUtterance !== 'function') {
      return Promise.resolve(false);
    }
    options.onEngine?.('browser-speech', '浏览器本地语音');
    return new Promise(resolve => {
      let settled = false;
      let stopWave = () => {};
      const done = ok => {
        if (settled) return;
        settled = true;
        stopWave();
        options.onAmplitude?.(0);
        options.onSpeakingChange?.(false);
        resolve(ok);
      };
      registerCancel(() => {
        try { synth.cancel(); } catch {}
        done(false);
      });
      if (options.signal?.aborted) { done(false); return; }
      try {
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'zh-CN';
        utter.volume = clamp(cfg?.volume ?? 0.85, 0, 1);
        const mood = typeof options.mood === 'string' ? options.mood.toLowerCase() : 'neutral';
        utter.rate = mood === 'sleepy' ? 0.88 : (mood === 'curious' ? 1.0 : (mood === 'gentle' ? 0.94 : 0.96));
        utter.pitch = mood === 'sleepy' ? 0.96 : (mood === 'curious' ? 1.07 : 1.04);
        const voices = synth.getVoices ? synth.getVoices() : [];
        const zhVoice = voices.find(v => /zh-CN|zh_CN/i.test(v.lang)) || voices.find(v => /zh/i.test(v.lang));
        if (zhVoice) utter.voice = zhVoice;
        utter.onstart = () => {
          if (settled) return;
          options.onSpeakingChange?.(true);
          stopWave = startSimulatedAmplitude(options.onAmplitude);
        };
        utter.onend = () => done(true);
        utter.onerror = () => done(false);
        synth.speak(utter);
      } catch {
        done(false);
      }
    });
  }

  async function synthesizeGeminiTts(clean, cfg, options, signal) {
    const mood = typeof options.mood === 'string' ? options.mood.toLowerCase() : 'neutral';
    const voice = safeText(options.voiceName, 60) || cfg.voiceName || 'Aoede';
    const cacheKey = `gemini-tts|${voice}|${mood}|${clean}`;
    const cached = cacheGetAudio(cacheKey);
    if (cached) return cached;

    const candidates = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
    for (const ttsModel of candidates) {
      if (signal?.aborted) return null;
      const req = buildGeminiTtsRequest(cfg, clean, { ...options, voiceName: voice, ttsModel });
      try {
        const res = await fetch(req.url, {
          method: 'POST',
          headers: req.headers,
          body: JSON.stringify(req.body),
          signal,
        });
        if (!res.ok) continue;
        const payload = await res.json();
        const audioBlock = extractGeminiInteractionAudio(payload);
        if (!audioBlock?.data) continue;
        const bytes = base64ToUint8Array(audioBlock.data);
        const entry = {
          buffer: bytes.buffer,
          mimeType: audioBlock.mimeType || 'audio/wav',
          engineLabel: `Gemini 3.8 TTS · ${voice}`,
        };
        cacheSetAudio(cacheKey, entry);
        return entry;
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return null;
      }
    }
    return null;
  }

  async function synthesizeOpenAiStyleTts(endpoint, model, voice, apiKey, clean, style, signal, extraBody = {}) {
    const speedKey = extraBody.speed ? `|s${extraBody.speed}` : '';
    const cacheKey = `http-tts|${endpoint}|${model}|${voice}${speedKey}|${clean}`;
    const cached = cacheGetAudio(cacheKey);
    if (cached) return cached;
    const body = { model, voice, input: clean, ...extraBody };
    if (style && /gpt-4o-mini-tts/i.test(model)) body.instructions = style;
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      });
      if (!res.ok) return null;
      const buffer = await res.arrayBuffer();
      if (!buffer || !buffer.byteLength) return null;
      const entry = {
        buffer,
        mimeType: res.headers?.get?.('content-type') || 'audio/wav',
        engineLabel: `${model} · ${voice}`,
      };
      cacheSetAudio(cacheKey, entry);
      return entry;
    } catch {
      return null;
    }
  }

  async function speakText(text, options = {}) {
    stopSpeaking();
    const clean = stripActionMarkup(safeText(text, 900));
    if (!clean) return false;
    const scope = normalizeScope(options.scope || 'theatre');
    const avail = getScopeAvailability(scope);
    const cfg = getConfig();
    const allowFallback = Boolean(options.allowBrowserFallback);

    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    let cancelPlayback = null;
    let cancelled = false;
    const cleanup = () => {
      if (cancelled) return;
      cancelled = true;
      try { ctrl?.abort(); } catch {}
      try { cancelPlayback?.(); } catch {}
      cancelPlayback = null;
    };
    activeSpeakCleanup = cleanup;
    if (options.signal) {
      if (options.signal.aborted) { cleanup(); return false; }
      options.signal.addEventListener('abort', cleanup, { once: true });
    }
    const registerCancel = fn => {
      cancelPlayback = fn;
      if (cancelled) try { fn(); } catch {}
    };
    const playOpts = {
      ...options,
      volume: cfg.volume,
      signal: ctrl?.signal,
    };

    try {
      if (!avail.ready) {
        if (!allowFallback) return false;
        return await speakWithBrowserSpeech(clean, cfg, playOpts, registerCancel);
      }

      if (cfg.provider === 'browser-speech') {
        return await speakWithBrowserSpeech(clean, cfg, playOpts, registerCancel);
      }

      if (cfg.provider === 'gemini-live') {
        const canCallGeminiRest = Boolean(cfg.apiKey) && !/^auth_tokens\//i.test(cfg.apiKey);
        if (canCallGeminiRest && typeof globalThis.fetch === 'function') {
          options.onEngine?.('gemini-tts', `Gemini 3.8 TTS · ${cfg.voiceName}`);
          const entry = await synthesizeGeminiTts(clean, cfg, options, ctrl?.signal);
          if (cancelled) return false;
          if (entry) {
            options.onEngine?.('gemini-tts', entry.engineLabel);
            return await playEncodedAudio(entry.buffer, entry.mimeType, playOpts, registerCancel);
          }
        }
        if (cancelled) return false;
        if (allowFallback) {
          return await speakWithBrowserSpeech(clean, cfg, playOpts, registerCancel);
        }
        return false;
      }

      if (cfg.provider === 'openai-realtime') {
        if (cfg.apiKey && typeof globalThis.fetch === 'function') {
          try {
            const httpUrl = cfg.endpoint.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:');
            const speechUrl = `${new URL(httpUrl).origin}/v1/audio/speech`;
            const voice = cfg.voiceName || 'shimmer';
            options.onEngine?.('openai-tts', `OpenAI TTS · ${voice}`);
            const entry = await synthesizeOpenAiStyleTts(
              speechUrl, 'gpt-4o-mini-tts', voice, cfg.apiKey, clean, resolveNarrationStyle(options), ctrl?.signal
            );
            if (cancelled) return false;
            if (entry) {
              return await playEncodedAudio(entry.buffer, entry.mimeType, playOpts, registerCancel);
            }
          } catch {}
        }
        if (cancelled) return false;
        if (allowFallback) {
          return await speakWithBrowserSpeech(clean, cfg, playOpts, registerCancel);
        }
        return false;
      }

      if (cfg.provider === 'feiyu-local') {
        if (typeof globalThis.fetch === 'function') {
          const voiceStyle = cfg.voiceName === 'cute' ? 'cute' : 'gentle';
          const mood = typeof options.mood === 'string' ? options.mood.toLowerCase() : 'neutral';
          const speed = mood === 'sleepy' ? 0.92 : (mood === 'curious' ? 1.03 : 1.0);
          const styleTag = voiceStyle === 'cute' ? '可爱' : '温柔';
          options.onEngine?.('feiyu-local', `肥鱼本地 TTS · ${styleTag}`);
          const entry = await synthesizeOpenAiStyleTts(
            cfg.endpoint, cfg.model || 'feiyu-cosyvoice3', voiceStyle, '', clean, '', ctrl?.signal, { speed }
          );
          if (cancelled) return false;
          if (entry) {
            return await playEncodedAudio(entry.buffer, entry.mimeType || 'audio/wav', playOpts, registerCancel);
          }
        }
        if (cancelled) return false;
        if (allowFallback) {
          return await speakWithBrowserSpeech(clean, cfg, playOpts, registerCancel);
        }
        return false;
      }

      if (cfg.provider === 'custom-tts') {
        if (typeof globalThis.fetch === 'function') {
          options.onEngine?.('custom-tts', `${cfg.model} · ${cfg.voiceName}`);
          const entry = await synthesizeOpenAiStyleTts(
            cfg.endpoint, cfg.model, cfg.voiceName, cfg.apiKey, clean, resolveNarrationStyle(options), ctrl?.signal
          );
          if (cancelled) return false;
          if (entry) {
            return await playEncodedAudio(entry.buffer, entry.mimeType, playOpts, registerCancel);
          }
        }
        if (cancelled) return false;
        if (allowFallback) {
          return await speakWithBrowserSpeech(clean, cfg, playOpts, registerCancel);
        }
        return false;
      }

      return false;
    } finally {
      if (activeSpeakCleanup === cleanup) activeSpeakCleanup = null;
    }
  }

  function normalizeVoicePhrase(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[，。！？、；："'“”‘’《》【】（）()\s·…—\-]/g, '');
  }

  function matchStoryVoiceChoice(transcript, choices = [], options = {}) {
    const clean = safeText(transcript, 240);
    if (!clean) return { kind: 'empty', text: '' };
    const norm = normalizeVoicePhrase(clean);

    if (/^(?:重读|再念一遍|再读一遍|再听一遍|朗读|读一遍|念一遍)$/.test(norm)) {
      return { kind: 'command', command: 'replay', text: clean };
    }
    if (/^(?:下一页|下一句|继续|翻页)$/.test(norm)) {
      return { kind: 'command', command: 'next', text: clean };
    }
    if (/^(?:合上书卷|退出故事|关闭故事|关掉故事|结束阅读)$/.test(norm)) {
      return { kind: 'command', command: 'exit', text: clean };
    }

    if (options.isEnding) {
      if (/拾起|书签|收下|收藏|完成|结束/.test(norm)) {
        return { kind: 'finish', text: clean };
      }
      return { kind: 'unmatched', text: clean };
    }

    const list = Array.isArray(choices) ? choices.filter(c => typeof c === 'string' && c.trim()) : [];
    if (list.length) {
      const ordinalPatterns = [
        /(?:^|选|选择|要|走|去)(?:第)?(?:1|一)(?:个|项|条|路|种)?$/,
        /(?:^|选|选择|要|走|去)(?:第)?(?:2|二|两)(?:个|项|条|路|种)?$/,
        /(?:^|选|选择|要|走|去)(?:第)?(?:3|三)(?:个|项|条|路|种)?$/,
        /(?:^|选|选择|要|走|去)(?:第)?(?:4|四)(?:个|项|条|路|种)?$/,
      ];
      for (let i = 0; i < Math.min(list.length, ordinalPatterns.length); i++) {
        if (ordinalPatterns[i].test(norm)) {
          return { kind: 'choice', index: i, choice: list[i], text: clean };
        }
      }

      const stripped = norm.replace(/^(?:我选|选择|我要|我想|那就|去|走|选)/, '') || norm;
      let bestIndex = -1;
      let bestScore = 0;
      for (let i = 0; i < list.length; i++) {
        const target = normalizeVoicePhrase(list[i]);
        if (!target) continue;
        let score = 0;
        if (stripped === target) {
          score = 1;
        } else if (stripped.length >= 2 && target.includes(stripped)) {
          score = 0.65 + 0.35 * (stripped.length / target.length);
        } else if (target.length >= 2 && stripped.includes(target)) {
          score = 0.85;
        } else {
          // Bigram overlap for natural spoken paraphrases (e.g. "去玻璃温室" vs "绕往闪烁微光的玻璃温室")
          let bigramHits = 0;
          const totalBigrams = Math.max(1, stripped.length - 1);
          for (let j = 0; j < stripped.length - 1; j++) {
            const bg = stripped.slice(j, j + 2);
            if (target.includes(bg)) bigramHits++;
          }
          let charHits = 0;
          const uniqueChars = [...new Set(stripped)];
          for (const ch of uniqueChars) {
            if (target.includes(ch)) charHits++;
          }
          const bgRatio = stripped.length >= 2 ? bigramHits / totalBigrams : 0;
          const charRatio = uniqueChars.length ? charHits / uniqueChars.length : 0;
          if (bigramHits >= 2 || (bigramHits >= 1 && charHits >= 3)) {
            score = bgRatio * 0.6 + charRatio * 0.4;
          }
        }
        if (score > bestScore) {
          bestScore = score;
          bestIndex = i;
        }
      }
      if (bestIndex >= 0 && bestScore >= 0.42) {
        return { kind: 'choice', index: bestIndex, choice: list[bestIndex], score: bestScore, text: clean };
      }
    }

    if (options.allowFreeInput) {
      return { kind: 'free', text: clean };
    }
    return { kind: 'unmatched', text: clean };
  }

  function createSession(options = {}) {
    const scope = normalizeScope(options.scope || 'theatre');
    let state = 'idle'; // 'idle' | 'connecting' | 'connected' | 'error'
    let ws = null;
    let activeProvider = '';
    let micStream = null;
    let micCtx = null;
    let micProcessor = null;
    let speechRec = null;
    let micActive = false;
    let micStartPromise = null;
    let micSessionToken = 0;
    let pttActive = false;
    let speakingNow = false;
    let player = null;
    let pendingUserTranscript = '';
    let pendingModelTranscript = '';
    let recentActionStamps = new Map();
    let localTurnBusy = false;

    const unsubMem = subscribeMemory((changedScope, mem) => {
      if (changedScope === scope) options.onMemoryChange?.(mem);
    });

    function setState(next, detail = '') {
      state = next;
      options.onStateChange?.(state, detail);
    }

    function setSpeaking(next) {
      speakingNow = Boolean(next);
      options.onSpeakingChange?.(speakingNow);
    }

    function recordMemory(entry) {
      const cfg = getConfig();
      if (!cfg.enableMemory) return getMemory(scope);
      return rememberTurn(scope, entry);
    }

    async function executeActionCall(call, source = 'tool') {
      const cfg = getConfig();
      if (!cfg.enableActionDirectives && source !== 'manual') {
        return { ok: false, skipped: true, reason: '动作联动已在设置中关闭' };
      }
      const name = safeText(call?.name, 64);
      const args = call?.args && typeof call.args === 'object' ? call.args : {};
      if (!name) return { ok: false, reason: '缺少动作名' };

      const dedupeKey = `${name}:${JSON.stringify(args)}`;
      const now = Date.now();
      const prev = recentActionStamps.get(dedupeKey) || 0;
      if (source !== 'manual' && now - prev < 2400) {
        return { ok: true, deduplicated: true, label: name };
      }
      recentActionStamps.set(dedupeKey, now);

      const catalogEntry = getRoomActions(scope).find(item => item.name === name);
      let outcome = { ok: false, label: catalogEntry?.label || name, detail: '该场景未注册动作处理器' };
      if (typeof options.onAction === 'function') {
        try {
          const res = await options.onAction({ id: call?.id, name, args, source });
          if (res && typeof res === 'object') {
            outcome = {
              ok: res.ok !== false,
              label: res.label || catalogEntry?.label || name,
              detail: res.detail || res.result || '',
              state: res.state,
            };
          } else {
            outcome = { ok: Boolean(res), label: catalogEntry?.label || name, detail: '' };
          }
        } catch (err) {
          outcome = { ok: false, label: catalogEntry?.label || name, detail: err?.message || '动作执行异常' };
        }
      }

      if (outcome.ok) {
        const actionRecord = {
          id: makeId('act'),
          name,
          args,
          label: outcome.label,
          detail: outcome.detail,
          source,
          ts: now,
        };
        recordMemory({
          role: 'action',
          text: outcome.detail || outcome.label,
          actionId: name,
          actionLabel: outcome.label,
          ts: now,
        });
        options.onActionExecuted?.(actionRecord);
      }
      return outcome;
    }

    async function flushUserTranscript() {
      const clean = safeText(pendingUserTranscript, 500);
      pendingUserTranscript = '';
      if (!clean) return;
      recordMemory({ role: 'user', text: clean });
      options.onUserTranscript?.(clean, { final: true });
      const cfg = getConfig();
      if (cfg.enableActionDirectives && activeProvider !== 'gemini-live' && activeProvider !== 'openai-realtime') {
        const roomState = typeof options.getRoomState === 'function' ? options.getRoomState() : {};
        for (const act of detectIntentActions(scope, clean, roomState)) {
          await executeActionCall(act, 'intent');
        }
      }
    }

    async function flushModelTranscript() {
      const raw = pendingModelTranscript;
      pendingModelTranscript = '';
      if (!raw || !raw.trim()) return;
      const { cleanText, actions } = parseVoiceActions(raw);
      if (actions.length) {
        for (const act of actions) {
          await executeActionCall(act, 'directive');
        }
      }
      if (cleanText) {
        recordMemory({ role: 'assistant', text: cleanText });
        options.onTranscript?.(cleanText, { final: true });
      }
    }

    function sendGeminiMemoryWarmup() {
      const cfg = getConfig();
      if (!cfg.enableMemory || !ws || ws.readyState !== 1) return;
      const mem = getMemory(scope);
      const recent = mem.turns
        .filter(t => t.role === 'user' || t.role === 'assistant')
        .slice(-6);
      if (!recent.length) return;
      const turns = recent.map(t => ({
        role: t.role === 'user' ? 'user' : 'model',
        parts: [{ text: t.text }],
      }));
      try {
        ws.send(JSON.stringify({
          clientContent: {
            turns,
            turnComplete: false,
          },
        }));
      } catch {}
    }

    async function connectGeminiLive(cfg) {
      setState('connecting', '正在连接 Gemini Live…');
      player = new PcmAudioPlayer(cfg.volume, setSpeaking, options.onAmplitude);
      const systemText = composeSystemInstruction({
        scope,
        systemInstruction: options.systemInstruction || '',
        getRoomStateSummary: options.getRoomStateSummary,
      });
      const freshHandle = cfg.enableMemory ? getFreshSessionHandle(scope) : '';

      return new Promise(resolve => {
        let resolved = false;
        let wasConnected = false;
        let manualClose = false;
        const finish = ok => {
          if (resolved) return;
          resolved = true;
          resolve(ok);
        };

        let socket = null;
        try {
          socket = new WebSocket(buildGeminiWebSocketUrl(cfg));
          socket._markManualClose = () => { manualClose = true; };
          ws = socket;
          activeProvider = 'gemini-live';
        } catch (err) {
          setState('error', err?.message || 'WebSocket 初始化失败');
          options.onError?.(err);
          finish(false);
          return;
        }

        socket.onopen = () => {
          if (ws !== socket) {
            try { socket.close(1000); } catch {}
            finish(false);
            return;
          }
          socket.send(JSON.stringify(buildGeminiSetupMessage(cfg, systemText, {
            scope,
            sessionHandle: freshHandle || undefined,
          })));
        };

        socket.onmessage = async event => {
          if (ws !== socket) return;
          try {
            const rawText = typeof event.data === 'string'
              ? event.data
              : (event.data instanceof Blob ? await event.data.text() : '');
            if (ws !== socket) return;
            const msg = JSON.parse(rawText || '{}');

            if (msg.setupComplete !== undefined) {
              wasConnected = true;
              if (!freshHandle) sendGeminiMemoryWarmup();
              setState('connected', `已连线 · ${cfg.model}${cfg.vadMode === 'push-to-talk' ? ' · 按键说话' : ''}`);
              finish(true);
              return;
            }

            if (msg.sessionResumptionUpdate?.newHandle && cfg.enableMemory) {
              updateSessionHandle(scope, msg.sessionResumptionUpdate.newHandle);
            }

            if (msg.goAway) {
              setState('connected', '会话即将续期，记忆已自动封存');
            }

            // Asynchronous non-blocking tool calls
            if (msg.toolCall?.functionCalls?.length) {
              const responses = [];
              for (const call of msg.toolCall.functionCalls) {
                const outcome = await executeActionCall(call, 'tool');
                responses.push({
                  id: call.id,
                  name: call.name,
                  response: {
                    ok: Boolean(outcome.ok),
                    label: outcome.label || call.name,
                    result: outcome.detail || (outcome.ok ? '动作已执行' : '动作执行失败'),
                    state: outcome.state || undefined,
                  },
                });
              }
              if (ws === socket && socket.readyState === 1 && responses.length) {
                socket.send(JSON.stringify({
                  toolResponse: { functionResponses: responses },
                }));
              }
            }

            const sc = msg.serverContent;
            if (sc) {
              if (sc.interrupted) {
                player?.interrupt();
                await flushModelTranscript();
              }

              if (sc.inputTranscription?.text) {
                pendingUserTranscript += sc.inputTranscription.text;
                options.onUserTranscript?.(pendingUserTranscript, { final: false });
              }

              if (sc.outputTranscription?.text) {
                if (pendingUserTranscript) await flushUserTranscript();
                pendingModelTranscript += sc.outputTranscription.text;
                const clean = stripActionMarkup(pendingModelTranscript);
                if (clean) options.onTranscript?.(clean, { final: false });
              }

              const parts = sc.modelTurn?.parts;
              if (Array.isArray(parts)) {
                if (pendingUserTranscript) await flushUserTranscript();
                for (const part of parts) {
                  if (part.inlineData?.data && /^audio\/pcm/i.test(part.inlineData.mimeType || 'audio/pcm')) {
                    player?.enqueuePcm16(base64ToInt16(part.inlineData.data), 24000);
                  } else if (part.text) {
                    pendingModelTranscript += part.text;
                    const clean = stripActionMarkup(pendingModelTranscript);
                    if (clean) options.onTranscript?.(clean, { final: false });
                  }
                }
              }

              if (sc.turnComplete) {
                await flushUserTranscript();
                await flushModelTranscript();
              }
            }

            if (msg.interactionStatus === 'IDLE') {
              await flushUserTranscript();
              await flushModelTranscript();
            }
          } catch {}
        };

        socket.onerror = () => {
          if (ws !== socket) {
            finish(false);
            return;
          }
          setState('error', 'Gemini Live 连接中断，请检查网络代理、模型 ID 或 API Key。');
          options.onError?.(new Error('Gemini Live WebSocket error'));
          finish(false);
        };

        socket.onclose = event => {
          if (ws !== socket) {
            finish(false);
            return;
          }
          ws = null;
          stopMic();
          flushUserTranscript();
          flushModelTranscript();
          const code = event?.code;
          const reason = safeText(event?.reason || '', 220);
          if (manualClose || code === 1000) {
            if (state !== 'idle') setState('idle', '语音会话已断开');
          } else {
            const codeHint = code ? ` (code ${code})` : '';
            const detail = reason
              ? `连接关闭${codeHint}：${reason}`
              : (!wasConnected ? `握手前连接关闭${codeHint}，请核对模型与网络` : `语音会话意外断开${codeHint}`);
            setState('error', detail);
            options.onError?.(new Error(detail));
          }
          finish(false);
        };
      });
    }

    async function connectOpenAIRealtime(cfg) {
      setState('connecting', '正在连接 OpenAI Realtime…');
      player = new PcmAudioPlayer(cfg.volume, setSpeaking, options.onAmplitude);
      const systemText = composeSystemInstruction({
        scope,
        systemInstruction: options.systemInstruction || '',
        getRoomStateSummary: options.getRoomStateSummary,
      });

      return new Promise(resolve => {
        let resolved = false;
        const finish = ok => {
          if (resolved) return;
          resolved = true;
          resolve(ok);
        };

        let socket = null;
        try {
          const url = buildOpenAIRealtimeUrl(cfg);
          const protocols = cfg.apiKey
            ? ['realtime', `openai-insecure-api-key.${cfg.apiKey}`, 'openai-beta.realtime-v1']
            : ['realtime'];
          socket = new WebSocket(url, protocols);
          ws = socket;
          activeProvider = 'openai-realtime';
        } catch (err) {
          setState('error', err?.message || 'Realtime WebSocket 初始化失败');
          options.onError?.(err);
          finish(false);
          return;
        }

        socket.onopen = () => {
          if (ws !== socket) {
            try { socket.close(1000); } catch {}
            finish(false);
            return;
          }
          const tools = cfg.enableActionDirectives ? buildOpenAITools(scope) : [];
          socket.send(JSON.stringify({
            type: 'session.update',
            session: {
              modalities: ['audio', 'text'],
              instructions: systemText,
              voice: cfg.voiceName || 'shimmer',
              input_audio_format: 'pcm16',
              output_audio_format: 'pcm16',
              input_audio_transcription: { model: 'whisper-1' },
              turn_detection: cfg.vadMode === 'push-to-talk' ? null : { type: 'server_vad' },
              tools,
              tool_choice: tools.length ? 'auto' : 'none',
            },
          }));
          setState('connected', `已连线 · ${cfg.model}`);
          finish(true);
        };

        socket.onmessage = async event => {
          if (ws !== socket) return;
          try {
            const msg = JSON.parse(typeof event.data === 'string' ? event.data : '{}');
            if (msg.type === 'input_audio_buffer.speech_started') {
              player?.interrupt();
            } else if (msg.type === 'response.audio.delta' && msg.delta) {
              player?.enqueuePcm16(base64ToInt16(msg.delta), 24000);
            } else if (msg.type === 'response.audio_transcript.delta' && msg.delta) {
              pendingModelTranscript += msg.delta;
              const clean = stripActionMarkup(pendingModelTranscript);
              if (clean) options.onTranscript?.(clean, { final: false });
            } else if (msg.type === 'response.audio_transcript.done') {
              if (msg.transcript && !pendingModelTranscript) pendingModelTranscript = msg.transcript;
              await flushModelTranscript();
            } else if (msg.type === 'conversation.item.input_audio_transcription.completed' && msg.transcript) {
              pendingUserTranscript = msg.transcript;
              await flushUserTranscript();
            } else if (msg.type === 'response.function_call_arguments.done') {
              let parsedArgs = {};
              try { parsedArgs = JSON.parse(msg.arguments || '{}'); } catch {}
              const outcome = await executeActionCall({ id: msg.call_id, name: msg.name, args: parsedArgs }, 'tool');
              if (ws === socket && socket.readyState === 1) {
                socket.send(JSON.stringify({
                  type: 'conversation.item.create',
                  item: {
                    type: 'function_call_output',
                    call_id: msg.call_id,
                    output: JSON.stringify({
                      ok: outcome.ok,
                      label: outcome.label,
                      result: outcome.detail || '已执行',
                    }),
                  },
                }));
                socket.send(JSON.stringify({ type: 'response.create' }));
              }
            } else if (msg.type === 'error') {
              options.onError?.(new Error(msg.error?.message || 'Realtime 接口返回错误'));
            }
          } catch {}
        };

        socket.onerror = () => {
          if (ws !== socket) {
            finish(false);
            return;
          }
          setState('error', 'OpenAI Realtime 连接中断，请检查网关地址或临时 Token。');
          options.onError?.(new Error('OpenAI Realtime WebSocket error'));
          finish(false);
        };

        socket.onclose = () => {
          if (ws !== socket) {
            finish(false);
            return;
          }
          ws = null;
          stopMic();
          flushUserTranscript();
          flushModelTranscript();
          if (state !== 'idle') setState('idle', '语音会话已断开');
          finish(false);
        };
      });
    }

    async function connect() {
      const avail = getScopeAvailability(scope);
      if (!avail.ready) {
        const msg = avail.reason || '请先在 Settings 中配置并启用语音接口。';
        setState('error', msg);
        options.onError?.(new Error(msg));
        return false;
      }
      const cfg = getConfig();
      disconnect();

      if (cfg.provider === 'browser-speech' || cfg.provider === 'custom-tts' || cfg.provider === 'feiyu-local') {
        activeProvider = cfg.provider;
        setState('connected', `${VOICE_PROVIDERS[cfg.provider].label} 已就绪`);
        options.onMemoryChange?.(getMemory(scope));
        return true;
      }

      if (cfg.provider === 'openai-realtime') {
        return connectOpenAIRealtime(cfg);
      }

      return connectGeminiLive(cfg);
    }

    async function startLocalSpeechRecognition() {
      const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
      if (!SR) {
        options.onError?.(new Error('当前浏览器不支持本地语音识别，可直接在下方输入文字对话并语音朗读。'));
        return false;
      }
      try {
        speechRec = new SR();
        speechRec.lang = 'zh-CN';
        speechRec.continuous = getConfig().vadMode !== 'push-to-talk';
        speechRec.interimResults = true;
        speechRec.onresult = ev => {
          let interim = '';
          let finalText = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (res.isFinal) finalText += res[0]?.transcript || '';
            else interim += res[0]?.transcript || '';
          }
          if (interim) options.onUserTranscript?.(interim, { final: false });
          if (finalText.trim()) sendText(finalText.trim());
        };
        speechRec.onerror = ev => {
          if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
            options.onError?.(new Error(`语音识别异常：${ev.error}`));
          }
        };
        speechRec.onend = () => {
          if (micActive && getConfig().vadMode !== 'push-to-talk') {
            try { speechRec.start(); } catch { micActive = false; options.onMicChange?.(false); }
          } else {
            micActive = false;
            options.onMicChange?.(false);
          }
        };
        speechRec.start();
        micActive = true;
        options.onMicChange?.(true);
        return true;
      } catch (err) {
        options.onError?.(err);
        return false;
      }
    }

    async function startMic() {
      if (micActive) return true;
      if (micStartPromise) return micStartPromise;
      if (activeProvider === 'browser-speech' || activeProvider === 'custom-tts' || activeProvider === 'feiyu-local') {
        return startLocalSpeechRecognition();
      }
      if (!ws || ws.readyState !== 1) return false;
      if (!navigator.mediaDevices?.getUserMedia) {
        options.onError?.(new Error('当前浏览器不支持麦克风权限访问。'));
        return false;
      }

      const token = ++micSessionToken;
      const socketAtStart = ws;

      micStartPromise = (async () => {
        let stream = null;
        let ctx = null;
        let processor = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
          });
          if (token !== micSessionToken || ws !== socketAtStart || !ws || ws.readyState !== 1) {
            stream.getTracks().forEach(t => t.stop());
            return false;
          }

          const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
          ctx = new AC();
          const source = ctx.createMediaStreamSource(stream);
          processor = ctx.createScriptProcessor(4096, 1, 1);
          const cfg = getConfig();
          const targetRate = activeProvider === 'openai-realtime' ? 24000 : 16000;
          processor.onaudioprocess = ev => {
            if (!micActive || ws !== socketAtStart || !ws || ws.readyState !== 1) return;
            if (cfg.vadMode === 'push-to-talk' && !pttActive) {
              options.onMicLevel?.(0);
              return;
            }
            const samples = ev.inputBuffer.getChannelData(0);
            options.onMicLevel?.(computeRms(samples));
            const pcm = resampleToPcm16(samples, ctx.sampleRate, targetRate);
            if (activeProvider === 'openai-realtime') {
              socketAtStart.send(JSON.stringify({
                type: 'input_audio_buffer.append',
                audio: int16ToBase64(pcm),
              }));
            } else {
              socketAtStart.send(JSON.stringify({
                realtimeInput: {
                  audio: {
                    mimeType: 'audio/pcm;rate=16000',
                    data: int16ToBase64(pcm),
                  },
                },
              }));
            }
          };
          source.connect(processor);
          processor.connect(ctx.destination);

          micStream = stream;
          micCtx = ctx;
          micProcessor = processor;
          micActive = true;
          options.onMicChange?.(true);
          return true;
        } catch (err) {
          if (processor) {
            try { processor.disconnect(); } catch {}
          }
          if (ctx) {
            try { ctx.close(); } catch {}
          }
          if (stream) {
            stream.getTracks().forEach(t => t.stop());
          }
          micStream = null;
          micCtx = null;
          micProcessor = null;
          options.onError?.(err);
          return false;
        }
      })().finally(() => {
        micStartPromise = null;
      });

      return micStartPromise;
    }

    function stopMic() {
      micSessionToken++;
      const wasActive = micActive;
      micActive = false;
      pttActive = false;
      options.onMicLevel?.(0);
      options.onMicChange?.(false);
      if (speechRec) {
        try { speechRec.abort(); } catch {}
        speechRec = null;
      }
      if (wasActive && activeProvider === 'gemini-live' && ws && ws.readyState === 1) {
        try {
          ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
        } catch {}
      }
      if (micProcessor) {
        try { micProcessor.disconnect(); } catch {}
        micProcessor = null;
      }
      if (micCtx) {
        try { micCtx.close(); } catch {}
        micCtx = null;
      }
      if (micStream) {
        micStream.getTracks().forEach(t => t.stop());
        micStream = null;
      }
    }

    async function startPushToTalk() {
      if (state !== 'connected') {
        const ok = await connect();
        if (!ok) return false;
      }
      if (!micActive) {
        const started = await startMic();
        if (!started) return false;
      }
      pttActive = true;
      if (activeProvider === 'gemini-live' && ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
      }
      return true;
    }

    function stopPushToTalk() {
      if (!pttActive) return;
      pttActive = false;
      options.onMicLevel?.(0);
      if (activeProvider === 'gemini-live' && ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
      } else if (activeProvider === 'openai-realtime' && ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
        ws.send(JSON.stringify({ type: 'response.create' }));
      } else if (speechRec) {
        try { speechRec.stop(); } catch {}
      }
    }

    function interrupt() {
      player?.interrupt();
      stopSpeaking();
      setSpeaking(false);
      options.onAmplitude?.(0);
    }

    async function runLocalOrHybridTextTurn(clean) {
      if (localTurnBusy) return false;
      localTurnBusy = true;
      try {
        const cfg = getConfig();
        recordMemory({ role: 'user', text: clean });
        options.onUserTranscript?.(clean, { final: true });

        const roomState = typeof options.getRoomState === 'function' ? options.getRoomState() : {};
        const executed = [];
        if (cfg.enableActionDirectives) {
          for (const act of detectIntentActions(scope, clean, roomState)) {
            const res = await executeActionCall(act, 'intent');
            if (res.ok && !res.deduplicated) {
              executed.push({ ...act, label: res.label, detail: res.detail });
            }
          }
        }

        // Try site-configured LLM for rich contextual reply if available; fall back cleanly to built-in gothic reply
        let replyText = '';
        const roomData = root?.RoseRoomData;
        if (typeof roomData?.readAIConfig === 'function' && typeof roomData?.requestModelReply === 'function') {
          try {
            const aiCfg = await roomData.readAIConfig();
            if (aiCfg) {
              const systemPrompt = composeSystemInstruction({
                scope,
                systemInstruction: options.systemInstruction || '',
                getRoomStateSummary: options.getRoomStateSummary,
              });
              const mem = getMemory(scope);
              const history = mem.turns
                .filter(t => t.role === 'user' || t.role === 'assistant')
                .slice(-10)
                .map(t => ({ role: t.role, content: t.text }));
              const extraActionHint = executed.length
                ? `\n（系统已同步执行舞台动作：${executed.map(e => e.label).join('、')}，请自然承接该变化，用 1 至 3 句优雅简洁的中文回应。）`
                : '';
              const messages = history.length
                ? [...history.slice(0, -1), { role: 'user', content: clean + extraActionHint }]
                : [{ role: 'user', content: clean + extraActionHint }];
              const rawReply = await roomData.requestModelReply(aiCfg, messages, undefined, systemPrompt, 1024, 15000);
              if (typeof rawReply === 'string' && rawReply.trim()) {
                const parsed = parseVoiceActions(rawReply);
                for (const act of parsed.actions) {
                  await executeActionCall(act, 'directive');
                }
                replyText = parsed.cleanText;
              }
            }
          } catch {}
        }

        if (!replyText) {
          const freshState = typeof options.getRoomState === 'function' ? options.getRoomState() : roomState;
          replyText = generateFallbackReply(scope, clean, executed, getMemory(scope), freshState);
        }

        recordMemory({ role: 'assistant', text: replyText });
        options.onTranscript?.(replyText, { final: true });

        await speakText(replyText, {
          scope,
          onSpeakingChange: setSpeaking,
          onAmplitude: options.onAmplitude,
        });
        return true;
      } finally {
        localTurnBusy = false;
      }
    }

    async function sendText(text) {
      const clean = safeText(text, 800);
      if (!clean) return false;
      const cfg = getConfig();

      if (activeProvider === 'gemini-live' && ws && ws.readyState === 1) {
        recordMemory({ role: 'user', text: clean });
        options.onUserTranscript?.(clean, { final: true });
        ws.send(JSON.stringify({
          realtimeInput: { text: clean },
        }));
        return true;
      }

      if (activeProvider === 'openai-realtime' && ws && ws.readyState === 1) {
        recordMemory({ role: 'user', text: clean });
        options.onUserTranscript?.(clean, { final: true });
        ws.send(JSON.stringify({
          type: 'conversation.item.create',
          item: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: clean }],
          },
        }));
        ws.send(JSON.stringify({ type: 'response.create' }));
        return true;
      }

      if (state !== 'connected' && (cfg.provider === 'browser-speech' || cfg.provider === 'custom-tts' || cfg.provider === 'feiyu-local')) {
        const ok = await connect();
        if (!ok) return false;
      }
      return runLocalOrHybridTextTurn(clean);
    }

    async function triggerQuickAction(name, args = {}) {
      return executeActionCall({ name, args }, 'manual');
    }

    function disconnect() {
      const oldWs = ws;
      ws = null;
      stopMic();
      if (oldWs) {
        try { oldWs._markManualClose?.(); oldWs.close(1000); } catch {}
      }
      activeProvider = '';
      if (player) {
        player.stop();
        player = null;
      }
      try { globalThis.speechSynthesis?.cancel?.(); } catch {}
      setSpeaking(false);
      pendingUserTranscript = '';
      pendingModelTranscript = '';
      if (state !== 'idle') setState('idle', '');
    }

    const unsubCfg = subscribe(cfg => {
      if (player && Number.isFinite(cfg?.volume)) {
        player.setVolume(cfg.volume);
      }
    });

    function destroy() {
      disconnect();
      unsubMem();
      unsubCfg();
    }

    return {
      scope,
      connect,
      disconnect,
      destroy,
      startMic,
      stopMic,
      startPushToTalk,
      stopPushToTalk,
      interrupt,
      sendText,
      triggerQuickAction,
      getMemory: () => getMemory(scope),
      clearMemory: () => clearMemory(scope),
      exportMemoryDigest: () => exportMemoryDigest(scope),
      getState: () => ({
        state,
        micActive,
        pttActive,
        speaking: speakingNow,
        provider: activeProvider || getConfig().provider,
        availability: getScopeAvailability(scope),
        memory: getMemory(scope),
      }),
    };
  }

  return Object.freeze({
    STORAGE_KEY,
    MEMORY_KEY_PREFIX,
    VOICE_PROVIDERS,
    DEFAULT_CONFIG,
    ROOM_ACTION_CATALOG,
    normalizeConfig,
    getConfig,
    saveConfig,
    clearCredentials,
    subscribe,
    subscribeMemory,
    validateConfig,
    getScopeAvailability,
    getMemory,
    rememberTurn,
    clearMemory,
    getMemoryStats,
    exportMemoryDigest,
    getRoomActions,
    buildGeminiToolDeclarations,
    buildOpenAITools,
    stripActionMarkup,
    parseVoiceActions,
    detectIntentActions,
    composeSystemInstruction,
    generateFallbackReply,
    buildGeminiSetupMessage,
    buildGeminiWebSocketUrl,
    fetchAvailableVoiceModels,
    testConnection,
    STORY_MOOD_STYLES,
    buildGeminiTtsRequest,
    extractGeminiInteractionAudio,
    matchStoryVoiceChoice,
    speakText,
    stopSpeaking,
    createSession,
  });
});
