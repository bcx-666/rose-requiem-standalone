const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const studyDir = path.join(__dirname, '..', 'study');
const voice = require(path.join(studyDir, 'manor-voice.js'));

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

test('Gemini 3.8 Live setup includes NON_BLOCKING tools, compression, resumption, and push-to-talk VAD', () => {
  const cfg = voice.normalizeConfig({
    provider: 'gemini-live',
    model: 'gemini-3.8-live',
    voiceName: 'Aoede',
    apiKey: 'AIza-test',
    vadMode: 'push-to-talk',
    enableActionDirectives: true,
  });

  const theatreSetup = voice.buildGeminiSetupMessage(cfg, '书房提示', {
    scope: 'theatre',
    sessionHandle: 'resume-handle-123',
  });
  assert.equal(theatreSetup.setup.model, 'models/gemini-3.8-live');
  assert.deepEqual(theatreSetup.setup.contextWindowCompression, { slidingWindow: {} });
  assert.deepEqual(theatreSetup.setup.sessionResumption, { handle: 'resume-handle-123' });
  assert.equal(theatreSetup.setup.realtimeInputConfig.automaticActivityDetection.disabled, true);

  const decls = theatreSetup.setup.tools[0].functionDeclarations;
  assert.ok(decls.some(d => d.name === 'theatre_lamp' && d.behavior === 'NON_BLOCKING'));
  assert.ok(decls.some(d => d.name === 'theatre_watch' && d.behavior === 'NON_BLOCKING'));
  assert.ok(decls.some(d => d.name === 'theatre_casebook' && d.behavior === 'NON_BLOCKING'));

  // Gemini v1beta Schema rules: no empty OBJECT properties, and enum values must be strings on STRING types
  for (const scopeName of ['theatre', 'sanctuary']) {
    const scopeDecls = voice.buildGeminiToolDeclarations(scopeName)[0].functionDeclarations;
    for (const d of scopeDecls) {
      if (d.parameters) {
        assert.ok(Object.keys(d.parameters.properties || {}).length > 0, `${d.name} must not have empty properties`);
        for (const [propName, propSchema] of Object.entries(d.parameters.properties)) {
          if (propSchema.enum) {
            assert.equal(propSchema.type, 'STRING', `${d.name}.${propName} enum requires STRING type`);
            assert.ok(propSchema.enum.every(v => typeof v === 'string'), `${d.name}.${propName} enum values must be strings`);
          }
        }
      }
    }
  }

  const sanctuaryTools = voice.buildGeminiToolDeclarations('sanctuary')[0].functionDeclarations;
  assert.ok(sanctuaryTools.some(d => d.name === 'sanctuary_weather'));
  assert.ok(sanctuaryTools.some(d => d.name === 'sanctuary_sleep'));
  assert.ok(sanctuaryTools.some(d => d.name === 'sanctuary_prop'));

  const openAITools = voice.buildOpenAITools('theatre');
  assert.ok(openAITools.some(t => t.type === 'function' && t.name === 'theatre_lamp' && t.parameters.type === 'object'));
});

test('inline [[ACTION:...]] parser and natural intent detector cover Theatre and Sanctuary commands', () => {
  const parsed = voice.parseVoiceActions(
    '好的，我替你熄掉暖灯。[[ACTION:{"name":"theatre_lamp","args":{"mode":"off"}}]]'
  );
  assert.equal(parsed.cleanText, '好的，我替你熄掉暖灯。');
  assert.deepEqual(parsed.actions, [{ name: 'theatre_lamp', args: { mode: 'off' } }]);

  assert.equal(voice.stripActionMarkup('先看看怀表[[ACTION:{"name":"theatre_watch"'), '先看看怀表');

  const theatreActs = voice.detectIntentActions('theatre', '把台灯关掉，再帮我轻推怀表并翻开病历本');
  assert.deepEqual(
    theatreActs.map(a => a.name),
    ['theatre_lamp', 'theatre_watch', 'theatre_casebook']
  );
  assert.equal(theatreActs[0].args.mode, 'off');

  const sanctActs = voice.detectIntentActions('sanctuary', '窗外换成下雪吧，放点留声机音乐，然后晚安助眠 30 分钟');
  assert.deepEqual(
    sanctActs.map(a => a.name),
    ['sanctuary_weather', 'sanctuary_music', 'sanctuary_sleep']
  );
  assert.equal(sanctActs[0].args.weather, 'snow');
  assert.equal(sanctActs[1].args.mode, 'on');
  assert.deepEqual(sanctActs[2].args, { mode: 'sleep', minutes: 30 });
});

test('long conversation memory extracts facts, rolls older turns into summary, and injects cross-room context', () => {
  const storage = createMemoryStorage();
  voice.saveConfig({ enableMemory: true, shareManorMemory: true, enableActionDirectives: true }, storage);

  voice.rememberTurn('theatre', { role: 'user', text: '我叫林晚，我喜欢听雨夜的怀表滴答声', ts: 1000 }, storage);
  voice.rememberTurn('theatre', { role: 'action', text: '轻推 8:45 黄铜怀表', actionId: 'theatre_watch', actionLabel: '轻推怀表', ts: 2000 }, storage);
  voice.rememberTurn('sanctuary', { role: 'user', text: '在私房听了一会儿初雪落窗', ts: 3000 }, storage);

  // Push beyond 24 hot turns to verify rolling condensation
  for (let i = 0; i < 28; i++) {
    voice.rememberTurn('theatre', {
      role: i % 2 === 0 ? 'user' : 'assistant',
      text: `第 ${i + 1} 轮书房夜谈记录内容`,
      ts: 4000 + i * 3000,
    }, storage);
  }

  const mem = voice.getMemory('theatre', storage);
  assert.ok(mem.turns.length <= 24, 'hot turns should stay bounded');
  assert.ok(mem.totalTurns >= 30, 'totalTurns should track lifetime turns');
  assert.ok(mem.summary.length > 0, 'older turns should condense into rolling summary');
  assert.ok(mem.facts.some(f => f.includes('林晚')), 'visitor name should be extracted into facts');

  const prompt = voice.composeSystemInstruction({
    scope: 'theatre',
    systemInstruction: '你正在书房问诊桌后。',
    roomStateSummary: '舞台状态：琥珀玫瑰台灯正暖。',
  }, storage);
  assert.match(prompt, /林晚/);
  assert.match(prompt, /较早对话摘录/);
  assert.match(prompt, /跨房间余韵/);
  assert.match(prompt, /theatre_lamp/);

  const stats = voice.getMemoryStats(storage);
  assert.ok(stats.theatre.totalTurns >= 30);
  assert.equal(stats.sanctuary.totalTurns, 1);

  const digest = voice.exportMemoryDigest('theatre', storage);
  assert.match(digest.content, /前情摘录/);

  voice.clearMemory('theatre', storage);
  assert.equal(voice.getMemory('theatre', storage).turns.length, 0);
  assert.equal(voice.getMemory('sanctuary', storage).turns.length, 1);
});

test('Gemini Live session executes toolCall, sends toolResponse, warms memory via clientContent, and stores transcript', async () => {
  const prevStorage = globalThis.localStorage;
  const prevWS = globalThis.WebSocket;
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  const sent = [];
  let activeSocket = null;
  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      activeSocket = this;
      queueMicrotask(() => this.onopen?.());
    }
    send(payload) {
      sent.push(JSON.parse(payload));
    }
    close() {
      this.readyState = 3;
      this.onclose?.({ code: 1000 });
    }
  }
  globalThis.WebSocket = MockWebSocket;

  try {
    voice.saveConfig({
      provider: 'gemini-live',
      apiKey: 'AIza-mock-token',
      model: 'gemini-3.8-live',
      enableMemory: true,
      enableActionDirectives: true,
    });
    voice.rememberTurn('theatre', { role: 'user', text: '上次我们聊到八点四十五', ts: 1000 });

    const executed = [];
    const transcripts = [];
    const session = voice.createSession({
      scope: 'theatre',
      onAction: async call => {
        executed.push(call);
        return { ok: true, label: '熄灭玫瑰台灯', detail: '已切入冷月光' };
      },
      onTranscript: (text, meta) => {
        if (meta?.final) transcripts.push(text);
      },
    });

    const connectPromise = session.connect();
    await new Promise(r => setImmediate(r));
    assert.ok(sent[0]?.setup?.tools?.[0]?.functionDeclarations?.length > 0);

    // Server sends setupComplete
    await activeSocket.onmessage({ data: JSON.stringify({ setupComplete: {} }) });
    const connected = await connectPromise;
    assert.equal(connected, true);

    // Memory warmup via clientContent should have been sent
    assert.ok(sent.some(m => m.clientContent?.turns?.some(t => t.parts[0].text.includes('八点四十五'))));

    // Server invokes async toolCall + sessionResumptionUpdate + outputTranscription
    await activeSocket.onmessage({
      data: JSON.stringify({
        sessionResumptionUpdate: { newHandle: 'handle-xyz-999' },
        toolCall: {
          functionCalls: [{ id: 'call_1', name: 'theatre_lamp', args: { mode: 'off' } }],
        },
      }),
    });

    assert.equal(executed.length, 1);
    assert.equal(executed[0].name, 'theatre_lamp');
    const toolResp = sent.find(m => m.toolResponse);
    assert.ok(toolResp, 'client must reply with toolResponse');
    assert.equal(toolResp.toolResponse.functionResponses[0].id, 'call_1');
    assert.equal(toolResp.toolResponse.functionResponses[0].response.ok, true);

    await activeSocket.onmessage({
      data: JSON.stringify({
        serverContent: {
          outputTranscription: { text: '暖灯已经合上了，冷月光刚好照在怀表上。' },
          turnComplete: true,
        },
      }),
    });

    assert.deepEqual(transcripts, ['暖灯已经合上了，冷月光刚好照在怀表上。']);
    const savedMem = voice.getMemory('theatre');
    assert.equal(savedMem.sessionHandle, 'handle-xyz-999');
    assert.ok(savedMem.turns.some(t => t.role === 'action' && t.actionId === 'theatre_lamp'));
    assert.ok(savedMem.turns.some(t => t.role === 'assistant' && t.text.includes('冷月光')));

    session.destroy();
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.WebSocket = prevWS;
  }
});

test('local browser-speech session triggers intent actions, persists memory, and replies in character', async () => {
  const prevStorage = globalThis.localStorage;
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  try {
    voice.saveConfig({
      provider: 'browser-speech',
      apiKey: '',
      enableMemory: true,
      enableActionDirectives: true,
    });

    const actions = [];
    const replies = [];
    const session = voice.createSession({
      scope: 'theatre',
      onAction: async call => {
        actions.push(call);
        return { ok: true, label: call.name === 'theatre_watch' ? '轻推怀表' : '熄灯', detail: '已执行' };
      },
      onTranscript: (text, meta) => {
        if (meta?.final) replies.push(text);
      },
    });

    assert.equal(await session.connect(), true);
    assert.equal(await session.sendText('帮我推一下 8:45 怀表看看'), true);

    assert.equal(actions.length, 1);
    assert.equal(actions[0].name, 'theatre_watch');
    assert.equal(replies.length, 1);
    assert.match(replies[0], /怀表|八点四十五/);

    const mem = voice.getMemory('theatre');
    assert.equal(mem.turns.filter(t => t.role === 'user').length, 1);
    assert.equal(mem.turns.filter(t => t.role === 'action').length, 1);
    assert.equal(mem.turns.filter(t => t.role === 'assistant').length, 1);

    session.destroy();
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('study shell loads manor-voice before room-sanctuary and wires voice panels in both rooms', () => {
  const html = fs.readFileSync(path.join(studyDir, 'index.html'), 'utf8');
  const voiceIdx = html.indexOf('manor-voice.js');
  const sanctIdx = html.indexOf('room-sanctuary/room-sanctuary.js');
  assert.ok(voiceIdx > 0 && sanctIdx > voiceIdx, 'manor-voice.js must load before room-sanctuary.js');
  assert.match(html, /id="room-voice-panel"/);

  const sanctJs = fs.readFileSync(path.join(studyDir, 'room-sanctuary', 'room-sanctuary.js'), 'utf8');
  assert.match(sanctJs, /function announce\(/);
  assert.match(sanctJs, /executeVoiceAction/);

  const theatreJs = fs.readFileSync(path.join(studyDir, 'theatre', 'theatre-ui.js'), 'utf8');
  assert.match(theatreJs, /id="theatre-voice-panel"/);
  assert.match(theatreJs, /executeVoiceAction/);
});

test('model pickers expose official presets, ephemeral token URL routing, extended-thinking setup, and live model fetch', async t => {
  const standalone = require(path.join(studyDir, 'standalone-views.js'));

  // Official preset catalogs exist for both AI and Voice providers
  assert.ok(standalone.PROVIDERS.gemini.models.some(m => m.id === 'gemini-4-hydrogen'));
  assert.ok(standalone.PROVIDERS.openai.models.some(m => m.id === 'gpt-4.1-mini'));
  assert.ok(voice.VOICE_PROVIDERS['gemini-live'].models.some(m => m.id === 'gemini-3.8-live'));
  assert.ok(voice.VOICE_PROVIDERS['gemini-live'].models.some(m => m.id === 'gemini-3.8-live-extended-thinking'));

  // Extended thinking model automatically attaches thinkingConfig; standard 3.8-live omits it
  const stdSetup = voice.buildGeminiSetupMessage({ provider: 'gemini-live', model: 'gemini-3.8-live' });
  assert.equal(stdSetup.setup.generationConfig.thinkingConfig, undefined);
  const extSetup = voice.buildGeminiSetupMessage({ provider: 'gemini-live', model: 'gemini-3.8-live-extended-thinking' });
  assert.deepEqual(extSetup.setup.generationConfig.thinkingConfig, { thinkingLevel: 'low' });

  // API key vs ephemeral token URL routing
  const keyUrl = voice.buildGeminiWebSocketUrl({
    endpoint: voice.VOICE_PROVIDERS['gemini-live'].endpoint,
    apiKey: 'AIza-standard-key',
  });
  assert.match(keyUrl, /BidiGenerateContent\?key=AIza-standard-key$/);
  const ephUrl = voice.buildGeminiWebSocketUrl({
    endpoint: voice.VOICE_PROVIDERS['gemini-live'].endpoint,
    apiKey: 'auth_tokens/short-lived-123',
  });
  assert.match(ephUrl, /BidiGenerateContentConstrained\?access_token=auth_tokens%2Fshort-lived-123$/);

  // Live model fetch filters Google AI Studio models accurately
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({
      models: [
        { name: 'models/gemini-4-hydrogen', displayName: 'Gemini 4 Hydrogen', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-3.8-live', displayName: 'Gemini 3.8 Live', supportedGenerationMethods: ['bidiGenerateContent'] },
        { name: 'models/gemini-embedding-2', displayName: 'Embedding', supportedGenerationMethods: ['embedContent'] },
      ],
    }),
  }));

  const aiRes = await standalone.fetchAvailableAIModels({ provider: 'gemini', apiKey: 'AIza-test' });
  assert.equal(aiRes.ok, true);
  assert.deepEqual(aiRes.models.map(m => m.id), ['gemini-4-hydrogen']);

  const voiceRes = await voice.fetchAvailableVoiceModels({ provider: 'gemini-live', apiKey: 'AIza-test' });
  assert.equal(voiceRes.ok, true);
  assert.deepEqual(voiceRes.models.map(m => m.id), ['gemini-3.8-live']);
});

test('storybook TTS builds Gemini 3.8 Interactions payload, caches audio, falls back to local speech, and matches spoken choices', async t => {
  const prevStorage = globalThis.localStorage;
  const prevAudio = globalThis.Audio;
  const prevCreateUrl = URL.createObjectURL;
  const prevRevokeUrl = URL.revokeObjectURL;
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  try {
    voice.saveConfig({
      provider: 'gemini-live',
      apiKey: 'AIza-story-key',
      voiceName: 'Aoede',
      storyAutoSpeak: true,
    });

    const req = voice.buildGeminiTtsRequest(voice.getConfig(), '窗外细雨微凉，炉火正暖。', { mood: 'gentle' });
    assert.equal(req.url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
    assert.equal(req.headers['x-goog-api-key'], 'AIza-story-key');
    assert.equal(req.body.model, 'gemini-3.8-flash-tts');
    assert.equal(req.body.input[0].content[0].text, '窗外细雨微凉，炉火正暖。');
    assert.equal(req.body.input[0].content[0].annotations[0].type, 'speech_metadata');
    assert.match(req.body.input[0].content[0].annotations[0].style, /fireside storyteller/i);
    assert.deepEqual(req.body.response_format, { type: 'audio' });
    assert.deepEqual(req.body.generation_config.speech_config, [{ voice: 'Aoede' }]);

    const extracted = voice.extractGeminiInteractionAudio({
      steps: [
        { type: 'model_output', content: [{ type: 'audio', mime_type: 'audio/wav', data: 'UklGRg==' }] },
      ],
    });
    assert.deepEqual(extracted, { data: 'UklGRg==', mimeType: 'audio/wav' });

    // Mock fetch + Audio to verify synthesis + LRU cache hit
    let fetchCount = 0;
    t.mock.method(globalThis, 'fetch', async () => {
      fetchCount++;
      return {
        ok: true,
        json: async () => ({
          steps: [{ type: 'model_output', content: [{ type: 'audio', mime_type: 'audio/wav', data: 'UklGRg==' }] }],
        }),
      };
    });
    URL.createObjectURL = () => 'blob:mock-story-wav';
    URL.revokeObjectURL = () => {};
    let playCount = 0;
    globalThis.Audio = class MockAudio {
      constructor() { this.volume = 1; }
      play() {
        playCount++;
        queueMicrotask(() => {
          this.onplay?.();
          this.onended?.();
        });
        return Promise.resolve();
      }
      pause() {}
    };

    const engines = [];
    const ok1 = await voice.speakText('二楼廊道忽然响起一声清脆的琴音。', {
      scope: 'sanctuary',
      mood: 'curious',
      allowBrowserFallback: true,
      onEngine: (_id, label) => engines.push(label),
    });
    assert.equal(ok1, true);
    assert.equal(fetchCount, 1);
    assert.equal(playCount, 1);
    assert.ok(engines.some(l => /Gemini 3\.8 TTS.*Aoede/.test(l)));

    // Second read of identical act + mood should hit cache without refetching
    const ok2 = await voice.speakText('二楼廊道忽然响起一声清脆的琴音。', {
      scope: 'sanctuary',
      mood: 'curious',
      allowBrowserFallback: true,
    });
    assert.equal(ok2, true);
    assert.equal(fetchCount, 1);
    assert.equal(playCount, 2);

    // Spoken branch & command matcher
    const choices = [
      '推开正门步入暖炉大厅',
      '绕往闪烁微光的玻璃温室',
      '循着琴声摸索侧翼楼梯',
    ];
    assert.equal(voice.matchStoryVoiceChoice('选第二个', choices).choice, choices[1]);
    assert.equal(voice.matchStoryVoiceChoice('去玻璃温室吧', choices).choice, choices[1]);
    assert.equal(voice.matchStoryVoiceChoice('循着琴声上楼梯', choices).choice, choices[2]);
    assert.deepEqual(voice.matchStoryVoiceChoice('再念一遍', choices).command, 'replay');
    assert.deepEqual(voice.matchStoryVoiceChoice('合上书卷', choices).command, 'exit');
    assert.equal(voice.matchStoryVoiceChoice('拾起书签', [], { isEnding: true }).kind, 'finish');
    assert.deepEqual(
      voice.matchStoryVoiceChoice('我蹲下来轻嗅地毯上的玫瑰花瓣', choices, { allowFreeInput: true }),
      { kind: 'free', text: '我蹲下来轻嗅地毯上的玫瑰花瓣' }
    );
    assert.equal(
      voice.matchStoryVoiceChoice('完全无关的话', choices, { allowFreeInput: false }).kind,
      'unmatched'
    );

    // HTML wires storybook voice buttons
    const html = fs.readFileSync(path.join(studyDir, 'index.html'), 'utf8');
    assert.match(html, /id="story-voice-toggle"/);
    assert.match(html, /id="story-voice-replay"/);
    assert.match(html, /id="story-voice-mic"/);
    assert.match(html, /id="story-free-mic"/);
  } finally {
    voice.stopSpeaking();
    globalThis.localStorage = prevStorage;
    globalThis.Audio = prevAudio;
    URL.createObjectURL = prevCreateUrl;
    URL.revokeObjectURL = prevRevokeUrl;
  }
});

test('feiyu-local provider validates without API key, checks /health, and speaks via local WAV endpoint', async t => {
  const prevStorage = globalThis.localStorage;
  const prevAudio = globalThis.Audio;
  const prevCreateUrl = URL.createObjectURL;
  const prevRevokeUrl = URL.revokeObjectURL;
  globalThis.localStorage = createMemoryStorage();

  try {
    voice.saveConfig({
      provider: 'feiyu-local',
      voiceName: 'gentle',
      apiKey: '',
    });
    const avail = voice.getScopeAvailability('sanctuary');
    assert.equal(avail.ready, true);
    assert.equal(avail.provider, 'feiyu-local');

    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
      calls.push({ url, method: init?.method || 'GET', body: init?.body ? JSON.parse(init.body) : null });
      if (String(url).endsWith('/health')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: 'ok', cuda: true, styles: ['gentle', 'cute'] }),
        };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'audio/wav' },
        arrayBuffer: async () => new Uint8Array([82, 73, 70, 70]).buffer,
      };
    });

    const health = await voice.testConnection(voice.getConfig());
    assert.equal(health.ok, true);
    assert.match(health.message, /CUDA 加速/);

    URL.createObjectURL = () => 'blob:mock-feiyu-wav';
    URL.revokeObjectURL = () => {};
    globalThis.Audio = class MockAudio {
      constructor() { this.volume = 1; }
      play() {
        queueMicrotask(() => { this.onplay?.(); this.onended?.(); });
        return Promise.resolve();
      }
      pause() {}
    };

    const engines = [];
    const ok = await voice.speakText('壁炉里的火还暖着，我陪你听一会儿雨。', {
      scope: 'sanctuary',
      mood: 'sleepy',
      onEngine: (_id, label) => engines.push(label),
    });
    assert.equal(ok, true);
    const speechCall = calls.find(c => c.url.endsWith('/v1/audio/speech'));
    assert.equal(speechCall.body.voice, 'gentle');
    assert.equal(speechCall.body.speed, 0.92);
    assert.ok(engines.some(l => /肥鱼本地 TTS.*温柔/.test(l)));
  } finally {
    voice.stopSpeaking();
    globalThis.localStorage = prevStorage;
    globalThis.Audio = prevAudio;
    URL.createObjectURL = prevCreateUrl;
    URL.revokeObjectURL = prevRevokeUrl;
  }
});

test('per-provider API key isolation prevents key leakage across providers and clearCredentials wipes all keys', async t => {
  const prevStorage = globalThis.localStorage;
  const prevAudio = globalThis.Audio;
  const prevCreateUrl = URL.createObjectURL;
  const prevRevokeUrl = URL.revokeObjectURL;
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  try {
    voice.saveConfig({ provider: 'gemini-live', apiKey: 'AIza-gemini-only' });
    assert.equal(voice.getConfig().apiKey, 'AIza-gemini-only');

    // Switching to openai-realtime without passing apiKey must NOT copy Gemini key
    const oaiCfg = voice.saveConfig({ provider: 'openai-realtime' });
    assert.equal(oaiCfg.apiKey, '');
    assert.equal(oaiCfg.apiKeys['gemini-live'], 'AIza-gemini-only');

    // Switching back restores Gemini key
    const restoredGemini = voice.saveConfig({ provider: 'gemini-live' });
    assert.equal(restoredGemini.apiKey, 'AIza-gemini-only');

    // Switching to feiyu-local keeps apiKey empty and never sends Authorization header during speakText
    const feiyuCfg = voice.saveConfig({ provider: 'feiyu-local', voiceName: 'gentle' });
    assert.equal(feiyuCfg.apiKey, '');

    const observedHeaders = [];
    t.mock.method(globalThis, 'fetch', async (_url, init) => {
      observedHeaders.push(init?.headers || {});
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'audio/wav' },
        arrayBuffer: async () => new Uint8Array([82, 73, 70, 70]).buffer,
      };
    });
    URL.createObjectURL = () => 'blob:mock-feiyu-clean';
    URL.revokeObjectURL = () => {};
    globalThis.Audio = class MockAudio {
      constructor() { this.volume = 1; }
      play() {
        queueMicrotask(() => { this.onplay?.(); this.onended?.(); });
        return Promise.resolve();
      }
      pause() {}
    };

    await voice.speakText('窗外起风了。', { scope: 'sanctuary' });
    assert.equal(observedHeaders.length, 1);
    assert.equal(observedHeaders[0].Authorization, undefined);

    const cleared = voice.clearCredentials();
    assert.equal(cleared.apiKey, '');
    assert.deepEqual(cleared.apiKeys, {});
    assert.equal(voice.saveConfig({ provider: 'gemini-live' }).apiKey, '');
  } finally {
    voice.stopSpeaking();
    globalThis.localStorage = prevStorage;
    globalThis.Audio = prevAudio;
    URL.createObjectURL = prevCreateUrl;
    URL.revokeObjectURL = prevRevokeUrl;
  }
});

test('model fetch sends Gemini key via header (not URL) and preserves proxy path prefixes', async t => {
  const standalone = require(path.join(studyDir, 'standalone-views.js'));
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers || {} });
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return {
        ok: true,
        json: async () => ({
          models: [
            { name: 'models/gemini-4-hydrogen', displayName: 'Gemini 4 Hydrogen', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.8-live', displayName: 'Gemini 3.8 Live', supportedGenerationMethods: ['bidiGenerateContent'] },
          ],
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        data: [{ id: 'gpt-4o-realtime-preview' }, { id: 'gpt-4.1-mini' }],
      }),
    };
  });

  await standalone.fetchAvailableAIModels({ provider: 'gemini', apiKey: 'AIza-header-secret' });
  await voice.fetchAvailableVoiceModels({ provider: 'gemini-live', apiKey: 'AIza-header-secret' });
  assert.equal(calls[0].url, 'https://generativelanguage.googleapis.com/v1beta/models');
  assert.equal(calls[0].headers['x-goog-api-key'], 'AIza-header-secret');
  assert.equal(calls[1].url, 'https://generativelanguage.googleapis.com/v1beta/models');
  assert.equal(calls[1].headers['x-goog-api-key'], 'AIza-header-secret');

  await standalone.fetchAvailableAIModels({
    provider: 'openai',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey: 'sk-or-test',
  });
  await voice.fetchAvailableVoiceModels({
    provider: 'openai-realtime',
    endpoint: 'wss://gateway.example.com/proxy/v1/realtime',
    apiKey: 'sk-proxy-test',
  });
  assert.equal(calls[2].url, 'https://openrouter.ai/api/v1/models');
  assert.equal(calls[3].url, 'https://gateway.example.com/proxy/v1/models');
});

test('concurrent startMic calls coalesce and stopMic during pending getUserMedia stops returned tracks', async () => {
  const prevStorage = globalThis.localStorage;
  const prevWS = globalThis.WebSocket;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevAC = globalThis.AudioContext;

  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  const sockets = [];
  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      sockets.push(this);
      queueMicrotask(() => this.onopen?.());
    }
    send() {}
    close(code = 1000) {
      this.readyState = 3;
      this.onclose?.({ code });
    }
  }
  globalThis.WebSocket = MockWebSocket;

  let resolveStream = null;
  let getUserMediaCount = 0;
  let stoppedTracks = 0;
  const mockTrack = { stop: () => { stoppedTracks++; } };
  const mockStream = { getTracks: () => [mockTrack] };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: {
      mediaDevices: {
        getUserMedia: () => {
          getUserMediaCount++;
          return new Promise(resolve => { resolveStream = resolve; });
        },
      },
    },
  });
  globalThis.AudioContext = class MockAudioContext {
    constructor() { this.sampleRate = 48000; this.destination = {}; }
    createMediaStreamSource() { return { connect() {} }; }
    createScriptProcessor() { return { connect() {}, disconnect() {} }; }
    close() {}
  };

  try {
    voice.saveConfig({ provider: 'gemini-live', apiKey: 'AIza-mic-test', model: 'gemini-3.8-live' });
    const session = voice.createSession({ scope: 'theatre' });
    const connP = session.connect();
    await new Promise(r => setImmediate(r));
    await sockets[0].onmessage({ data: JSON.stringify({ setupComplete: {} }) });
    await connP;

    // Concurrent startMic calls must coalesce to a single getUserMedia call
    const p1 = session.startMic();
    const p2 = session.startMic();
    assert.equal(getUserMediaCount, 1);

    // Calling stopMic while getUserMedia is still pending cancels startup and stops tracks upon resolve
    session.stopMic();
    resolveStream(mockStream);
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(r1, false);
    assert.equal(r2, false);
    assert.equal(stoppedTracks, 1);
    assert.equal(session.getState().micActive, false);

    session.destroy();
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.WebSocket = prevWS;
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    else delete globalThis.navigator;
    globalThis.AudioContext = prevAC;
  }
});

test('stale WebSocket onclose after reconnect does not tear down the active session', async () => {
  const prevStorage = globalThis.localStorage;
  const prevWS = globalThis.WebSocket;
  const storage = createMemoryStorage();
  globalThis.localStorage = storage;

  const sockets = [];
  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      sockets.push(this);
      queueMicrotask(() => this.onopen?.());
    }
    send() {}
    close() {
      // Deliberately defer onclose to simulate async close event firing after reconnect
      this.readyState = 3;
    }
  }
  globalThis.WebSocket = MockWebSocket;

  try {
    voice.saveConfig({ provider: 'gemini-live', apiKey: 'AIza-ws-race', model: 'gemini-3.8-live' });
    const states = [];
    const session = voice.createSession({
      scope: 'theatre',
      onStateChange: st => states.push(st),
    });

    const p1 = session.connect();
    await new Promise(r => setImmediate(r));
    await sockets[0].onmessage({ data: JSON.stringify({ setupComplete: {} }) });
    await p1;

    // Immediately reconnect; sockets[0] fires late onclose after sockets[1] connects
    const p2 = session.connect();
    await new Promise(r => setImmediate(r));
    await sockets[1].onmessage({ data: JSON.stringify({ setupComplete: {} }) });
    assert.equal(await p2, true);
    assert.equal(session.getState().state, 'connected');

    sockets[0].onclose?.({ code: 1006, reason: 'stale drop' });
    assert.equal(session.getState().state, 'connected');
    assert.equal(states.at(-1), 'connected');

    session.destroy();
  } finally {
    globalThis.localStorage = prevStorage;
    globalThis.WebSocket = prevWS;
  }
});
