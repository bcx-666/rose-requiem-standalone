import { StudyTheatreEngine, STAGE_PINS } from './theatre-engine.js';

const MOODS = [
  { id: 'neutral', label: '静听' },
  { id: 'polite_smile', label: '微笑' },
  { id: 'questioning', label: '审视' },
  { id: 'recording', label: '记录' },
  { id: 'startled', label: '惊悸' },
  { id: 'closed_rest', label: '闭目' },
];

const FRAMINGS = [
  { id: 'full', label: '全景' },
  { id: 'consultation', label: '对坐' },
  { id: 'closeup', label: '近景' },
];

const MOOD_LABELS = Object.fromEntries(MOODS.map(m => [m.id, m.label]));
const FRAMING_LABELS = Object.fromEntries(FRAMINGS.map(f => [f.id, f.label]));

const VOICE_QUICK_PROMPTS = [
  { id: 'lamp', label: '开关台灯', prompt: '请帮我切换一下案头的玫瑰台灯' },
  { id: 'watch', label: '轻推怀表', prompt: '能把那枚 8:45 的黄铜怀表推过来看看吗？' },
  { id: 'casebook', label: '翻阅病历', prompt: '请翻开病历手札，看看上一页记了什么' },
  { id: 'wind', label: '微风花瓣', prompt: '起风了，让书架的玫瑰花瓣飘下来吧' },
  { id: 'closeup', label: '近景对视', prompt: '凑近一点看我好吗？' },
];

const HOTSPOT_COPY = {
  lamp: { title: '琥珀玫瑰台灯', hint: '点击熄灭 / 点亮暖灯' },
  watch: { title: '8:45 黄铜怀表', hint: '点击请她轻推怀表' },
  notebook: { title: '问诊病历与星图', hint: '点击请她翻阅病历' },
  mirror: { title: '椭圆雕花镜', hint: '点击试探镜中视差' },
  ink: { title: '鸢尾墨水瓶', hint: '点击抬笔蘸墨' },
  drafts: { title: '病理草稿手稿', hint: '点击审视感官手稿' },
  roses: { title: '书架三枝红玫瑰', hint: '点击唤起微风与花瓣' },
  head_ornament: { title: '蕾丝发饰与红玫瑰', hint: '轻触玫瑰观察她的反应' },
  face_cheeks: { title: '凝视面容', hint: '点击触发温和回应' },
  brooch_cross: { title: '红宝石双十字胸针', hint: '点击触发警惕反应' },
};

function buildStageMarkup() {
  const pinMarkup = STAGE_PINS.map(pin => `
    <button
      type="button"
      class="theatre-pin theatre-pin--${pin.kind}"
      data-pin-id="${pin.id}"
      data-pin-action="${pin.action}"
      style="left:${pin.x}%;top:${pin.y}%;"
      aria-label="${pin.label}：${pin.hint}"
    >
      <span class="theatre-pin-pulse" aria-hidden="true"></span>
      <span class="theatre-pin-core" aria-hidden="true"></span>
      <span class="theatre-pin-tag"><strong>${pin.label}</strong><em>${pin.hint}</em></span>
    </button>
  `).join('');

  const moodMarkup = MOODS.map(m => `
    <button type="button" class="popover-chip" data-mood="${m.id}" aria-pressed="${m.id === 'neutral'}">
      ${m.label}
    </button>
  `).join('');

  const framingMarkup = FRAMINGS.map(f => `
    <button type="button" class="popover-chip" data-framing="${f.id}" aria-pressed="${f.id === 'full'}">
      ${f.label}
    </button>
  `).join('');

  const quickPromptMarkup = VOICE_QUICK_PROMPTS.map(item => `
    <button type="button" class="voice-quick-chip" data-voice-prompt="${item.prompt}" data-quick-id="${item.id}">
      ${item.label}
    </button>
  `).join('');

  return `
    <div class="theatre-shell" id="study-theatre-shell" data-state="empty" data-lighting="warm">
      <div class="theatre-proscenium">
        <img
          id="theatre-wing-bleed"
          class="theatre-wing-bleed"
          src="assets/character-restricted/study-theatre/stills/empty_study.webp?v=seamless-v3"
          alt=""
          aria-hidden="true"
          decoding="async"
        >
        <div class="theatre-stage-frame" id="theatre-stage-frame">
          <img
            id="theatre-backdrop"
            class="theatre-layer theatre-backdrop"
            src="assets/character-restricted/study-theatre/stills/empty_study.webp?v=seamless-v3"
            width="1920"
            height="1080"
            alt="玫瑰庄园书房舞台"
            decoding="async"
          >
          <canvas
            id="theatre-live2d"
            class="theatre-layer theatre-live2d"
            width="1920"
            height="1080"
            aria-label="书房实时视角跟随交互画面"
          ></canvas>
          <video
            id="theatre-video"
            class="theatre-layer theatre-video"
            playsinline
            preload="auto"
          ></video>

          <div class="theatre-video-motes" aria-hidden="true"></div>
          <div class="theatre-stage-vignette" aria-hidden="true"></div>

          <div class="theatre-pins" id="theatre-pins" hidden>
            ${pinMarkup}
          </div>

          <div class="theatre-hover-tip" id="theatre-hover-tip" hidden aria-hidden="true">
            <strong></strong>
            <span></span>
          </div>
        </div>
      </div>

      <div class="theatre-entry-knocker" id="theatre-entry-ritual">
        <h1 class="theatre-sr" id="theatre-heading">Rose Requiem · 活态书房剧场</h1>
        <button type="button" class="knocker-trigger" id="theatre-knock-btn" aria-label="叩门入席">
          <img class="knocker-art" src="assets/theatre-ui/knock_knocker.webp" alt="" decoding="async">
          <span class="knocker-caption">
            <strong>叩门入席</strong>
            <em>Knock &amp; Enter</em>
          </span>
        </button>
      </div>

      <div class="theatre-hud" id="theatre-hud" hidden>
        <div class="theatre-whisper" id="theatre-whisper" hidden aria-live="polite">
          <button type="button" class="whisper-plaque-btn" id="theatre-whisper-btn" title="点击收起对白">
            <span class="whisper-text" id="theatre-whisper-text"></span>
          </button>
        </div>

        <nav class="theatre-tray" aria-label="书房印章微栏">
          <div class="tray-coins" role="group" aria-label="书房动作控制">
            <button type="button" class="coin-btn" id="btn-act-presence" data-action="toggle_presence" title="起身暂离 (E)">
              <span class="coin-art"><img src="assets/theatre-ui/seal_door.webp" alt="" decoding="async"></span>
              <span class="coin-tip" id="label-act-presence">暂离</span>
            </button>
            <button type="button" class="coin-btn" id="btn-act-lamp" data-action="toggle_lamp" title="熄灭 / 点亮台灯 (L)">
              <span class="coin-art"><img src="assets/theatre-ui/seal_lamp.webp" alt="" decoding="async"></span>
              <span class="coin-tip" id="label-act-lamp">熄灯</span>
            </button>
            <button type="button" class="coin-btn" id="btn-act-watch" data-action="watch_push" title="轻推怀表 (W)">
              <span class="coin-art"><img src="assets/theatre-ui/seal_watch.webp" alt="" decoding="async"></span>
              <span class="coin-tip">怀表</span>
            </button>
            <button type="button" class="coin-btn" id="btn-act-casebook" data-action="casebook_flip" title="翻阅病历 (B)">
              <span class="coin-art"><img src="assets/theatre-ui/seal_casebook.webp" alt="" decoding="async"></span>
              <span class="coin-tip">病历</span>
            </button>
            <button type="button" class="coin-btn" id="btn-open-voice-panel" aria-expanded="false" aria-controls="theatre-voice-panel" title="实时语音对话与动作联动 (V)">
              <span class="coin-art coin-art--voice">
                <img src="assets/theatre-ui/seal_rose.webp" alt="" decoding="async">
                <span class="coin-voice-dot" aria-hidden="true"></span>
              </span>
              <span class="coin-tip" id="label-voice-coin">语音</span>
            </button>
            <button type="button" class="coin-btn is-active" id="btn-toggle-sound" aria-pressed="true" title="开关音效">
              <span class="coin-art"><img src="assets/theatre-ui/seal_sound.webp" alt="" decoding="async"></span>
              <span class="coin-tip" id="label-sound">音效</span>
            </button>
            <button type="button" class="coin-btn" id="btn-open-drawer" aria-expanded="false" aria-controls="theatre-drawer" title="问诊手札与神态工坊">
              <span class="coin-art"><img src="assets/theatre-ui/seal_gaze.webp" alt="" decoding="async"></span>
              <span class="coin-tip">手札</span>
            </button>
          </div>
        </nav>
      </div>

      <button type="button" class="theatre-exit-immersive" id="btn-exit-immersive" hidden>
        显示微栏 (H)
      </button>

      <section class="theatre-voice-panel" id="theatre-voice-panel" aria-label="书房实时语音沙龙" hidden>
        <header class="voice-panel-head">
          <div class="voice-panel-title-wrap">
            <span class="voice-status-dot" id="theatre-voice-dot" data-state="idle" aria-hidden="true"></span>
            <div class="voice-panel-heading">
              <h2>实时语音沙龙</h2>
              <p id="theatre-voice-panel-status">未连线 · 待唤醒</p>
            </div>
          </div>
          <div class="voice-panel-head-actions">
            <span class="voice-mem-pill" id="theatre-voice-mem-pill" title="已保存的长对话记忆条数">记忆 0</span>
            <a class="popover-voice-link" href="?view=settings" data-page="settings">配置</a>
            <button type="button" class="popover-close" id="btn-close-voice-panel" aria-label="收起语音沙龙">×</button>
          </div>
        </header>

        <div class="voice-control-bar">
          <button type="button" class="popover-chip voice-primary-btn" id="btn-theatre-voice-connect" aria-pressed="false">
            开启语音
          </button>
          <button type="button" class="popover-chip voice-mic-btn" id="btn-theatre-voice-mic" aria-pressed="false" disabled>
            麦克风
          </button>
          <button type="button" class="popover-chip voice-stop-btn" id="btn-theatre-voice-stop" hidden>
            打断
          </button>
          <div class="voice-meter" id="theatre-voice-meter" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>

        <details class="voice-memory-box" id="theatre-memory-box">
          <summary>
            <span>长对话记忆与动作联动</span>
            <em id="theatre-memory-summary-badge">跨刷新自动续接</em>
          </summary>
          <div class="voice-memory-body">
            <div class="voice-memory-toggles">
              <button type="button" class="popover-chip is-active" id="btn-theatre-toggle-memory" aria-pressed="true">长记忆：开</button>
              <button type="button" class="popover-chip is-active" id="btn-theatre-toggle-actions" aria-pressed="true">动作联动：开</button>
            </div>
            <div class="voice-facts-list" id="theatre-voice-facts"></div>
            <p class="voice-memory-digest" id="theatre-voice-summary">尚无较早对话摘要。交谈超过 24 句后会自动凝练前情提要。</p>
            <div class="voice-memory-ops">
              <button type="button" class="popover-chip" id="btn-theatre-archive-memory">收入书卷手记</button>
              <button type="button" class="popover-chip voice-danger-chip" id="btn-theatre-clear-memory">清空本室记忆</button>
            </div>
          </div>
        </details>

        <div class="voice-feed" id="theatre-voice-feed" role="log" aria-live="polite" aria-label="语音对话记录"></div>

        <div class="voice-quick-row" aria-label="快捷语音动作指令">
          ${quickPromptMarkup}
        </div>

        <form class="voice-composer" id="theatre-voice-form">
          <input
            type="text"
            id="theatre-voice-input"
            class="voice-input"
            placeholder="对她说点什么，或指令“熄灯 / 推怀表 / 翻病历”…"
            maxlength="400"
            autocomplete="off"
          >
          <button type="submit" class="popover-chip voice-send-btn" id="btn-theatre-voice-send">发送</button>
        </form>
      </section>

      <aside class="theatre-popover" id="theatre-drawer" aria-label="问诊手札与书房神态" hidden>
        <header class="popover-head">
          <div class="popover-title">
            <img src="assets/theatre-ui/seal_rose.webp" alt="" aria-hidden="true" decoding="async">
            <span>问诊手札</span>
          </div>
          <button type="button" class="popover-close" id="btn-close-drawer" aria-label="关闭">×</button>
        </header>

        <div class="popover-group">
          <h3>实时语音 · Live Voice</h3>
          <div class="popover-voice-row">
            <button type="button" class="popover-chip popover-voice-btn" id="btn-theatre-voice" aria-pressed="false">连接实时语音</button>
            <button type="button" class="popover-chip" id="btn-theatre-open-salon">对话面板</button>
            <a class="popover-voice-link" href="?view=settings" data-page="settings">配置</a>
          </div>
          <p class="popover-voice-meta" id="theatre-voice-meta">请先在 Settings 中配置 Gemini Live 语音接口</p>
        </div>

        <div class="popover-group">
          <h3>神态 · Mood</h3>
          <div class="popover-grid popover-grid--3">${moodMarkup}</div>
        </div>

        <div class="popover-group">
          <h3>景别 · Framing</h3>
          <div class="popover-grid popover-grid--3">${framingMarkup}</div>
        </div>

        <div class="popover-group">
          <h3>氛围 · Atmosphere</h3>
          <div class="popover-grid popover-grid--2">
            <button type="button" class="popover-chip" id="btn-atmo-monologue">问诊独白</button>
            <button type="button" class="popover-chip" id="btn-atmo-wind">微风花瓣</button>
            <button type="button" class="popover-chip" id="btn-atmo-lightning">窗外冷雷</button>
            <button type="button" class="popover-chip is-active" id="btn-flag-tracking" aria-pressed="true">视线跟随：开</button>
            <button type="button" class="popover-chip" id="btn-toggle-pins" aria-pressed="false">道具锚点：关</button>
            <button type="button" class="popover-chip" id="btn-toggle-immersive" aria-pressed="false">隐藏底栏 (H)</button>
          </div>
        </div>
      </aside>
    </div>
  `;
}

export class StudyTheatreController {
  constructor(mountSection, options = {}) {
    this.mount = mountSection;
    this.options = options;
    this.pinsVisible = false;
    this.immersive = false;
    this.drawerOpen = false;
    this.voicePanelOpen = false;
    this.active = false;
    this.voiceState = 'idle';
    this.voiceMicActive = false;
    this.voiceSpeaking = false;
    this.interimUserText = '';
    this.interimModelText = '';
    this.voiceStatusDetail = '';
    this.clearConfirmTimer = 0;
    this.clearArmed = false;

    this.mount.innerHTML = buildStageMarkup();
    this.bindElements();

    this.engine = new StudyTheatreEngine(
      {
        backdrop: this.backdropEl,
        bleedBackdrop: this.bleedBackdropEl,
        canvas: this.canvasEl,
        video: this.videoEl,
      },
      { reducedMotion: Boolean(options.reducedMotion) },
    );

    this.initVoice();
    this.bindEvents();
    this.renderUI(this.engine.getSnapshot());
    this.syncVoiceUI();
    this.renderVoiceMemory();
  }

  bindElements() {
    const q = sel => this.mount.querySelector(sel);
    this.shell = q('#study-theatre-shell');
    this.stageFrame = q('#theatre-stage-frame');
    this.bleedBackdropEl = q('#theatre-wing-bleed');
    this.backdropEl = q('#theatre-backdrop');
    this.canvasEl = q('#theatre-live2d');
    this.videoEl = q('#theatre-video');
    this.pinsLayer = q('#theatre-pins');
    this.hoverTip = q('#theatre-hover-tip');
    this.entryRitual = q('#theatre-entry-ritual');
    this.knockBtn = q('#theatre-knock-btn');
    this.hud = q('#theatre-hud');
    this.whisperWrap = q('#theatre-whisper');
    this.whisperBtn = q('#theatre-whisper-btn');
    this.whisperText = q('#theatre-whisper-text');
    this.presenceBtn = q('#btn-act-presence');
    this.presenceLabel = q('#label-act-presence');
    this.lampBtn = q('#btn-act-lamp');
    this.lampLabel = q('#label-act-lamp');
    this.watchBtn = q('#btn-act-watch');
    this.casebookBtn = q('#btn-act-casebook');
    this.voiceCoinBtn = q('#btn-open-voice-panel');
    this.voiceCoinLabel = q('#label-voice-coin');
    this.soundBtn = q('#btn-toggle-sound');
    this.soundLabel = q('#label-sound');
    this.drawerBtn = q('#btn-open-drawer');
    this.drawerEl = q('#theatre-drawer');
    this.closeDrawerBtn = q('#btn-close-drawer');
    this.voiceBtn = q('#btn-theatre-voice');
    this.voiceOpenSalonBtn = q('#btn-theatre-open-salon');
    this.voiceMeta = q('#theatre-voice-meta');
    this.pinsBtn = q('#btn-toggle-pins');
    this.immersiveBtn = q('#btn-toggle-immersive');
    this.exitImmersiveBtn = q('#btn-exit-immersive');
    this.trackingBtn = q('#btn-flag-tracking');

    // Voice Salon panel elements
    this.voicePanel = q('#theatre-voice-panel');
    this.closeVoicePanelBtn = q('#btn-close-voice-panel');
    this.voiceDot = q('#theatre-voice-dot');
    this.voicePanelStatus = q('#theatre-voice-panel-status');
    this.voiceMemPill = q('#theatre-voice-mem-pill');
    this.voiceConnectBtn = q('#btn-theatre-voice-connect');
    this.voiceMicBtn = q('#btn-theatre-voice-mic');
    this.voiceStopBtn = q('#btn-theatre-voice-stop');
    this.voiceMeter = q('#theatre-voice-meter');
    this.voiceToggleMemBtn = q('#btn-theatre-toggle-memory');
    this.voiceToggleActBtn = q('#btn-theatre-toggle-actions');
    this.voiceFactsEl = q('#theatre-voice-facts');
    this.voiceSummaryEl = q('#theatre-voice-summary');
    this.voiceSummaryBadge = q('#theatre-memory-summary-badge');
    this.voiceArchiveBtn = q('#btn-theatre-archive-memory');
    this.voiceClearBtn = q('#btn-theatre-clear-memory');
    this.voiceFeedEl = q('#theatre-voice-feed');
    this.voiceForm = q('#theatre-voice-form');
    this.voiceInput = q('#theatre-voice-input');
  }

  getRoomStateSummary() {
    const snap = this.engine.getSnapshot();
    const stateDesc = snap.state === 'empty'
      ? '书房尚空，访客尚未叩门入席'
      : (snap.lighting === 'moonlight' ? '已入席对坐，台灯已熄，窗外冷月光照亮桌面' : '已入席对坐，琥珀玫瑰台灯正暖');
    const moodDesc = MOOD_LABELS[snap.mood] || snap.mood;
    const framingDesc = FRAMING_LABELS[snap.framing] || snap.framing;
    return `舞台状态：${stateDesc}；神态「${moodDesc}」，景别「${framingDesc}」。`;
  }

  async executeVoiceAction(call) {
    const name = call?.name;
    const args = call?.args || {};
    const snap = this.engine.getSnapshot();

    if (name === 'theatre_lamp') {
      const mode = args.mode || 'toggle';
      if (mode === 'on') {
        if (snap.state === 'seated_warm') {
          return { ok: true, label: '玫瑰台灯本就亮着', detail: '琥珀暖灯已亮', state: this.engine.getSnapshot() };
        }
        await this.engine.triggerAction(snap.state === 'empty' ? 'entrance' : 'lamp_on');
        return { ok: true, label: '点亮琥珀玫瑰灯', detail: '已点亮暖黄台灯', state: this.engine.getSnapshot() };
      }
      if (mode === 'off') {
        if (snap.state === 'seated_moonlight') {
          return { ok: true, label: '此刻已是冷月光', detail: '台灯已熄灭', state: this.engine.getSnapshot() };
        }
        await this.engine.triggerAction('toggle_lamp');
        return { ok: true, label: '熄灭玫瑰台灯', detail: '已熄灯切入冷月光', state: this.engine.getSnapshot() };
      }
      const nextLabel = snap.state === 'seated_moonlight' ? '点亮琥珀玫瑰灯' : '熄灭玫瑰台灯';
      await this.engine.triggerAction('toggle_lamp');
      return { ok: true, label: nextLabel, detail: nextLabel, state: this.engine.getSnapshot() };
    }

    if (name === 'theatre_watch') {
      await this.engine.triggerAction('watch_push');
      return { ok: true, label: '轻推 8:45 黄铜怀表', detail: '已将停在 8:45 的黄铜怀表推至访客面前', state: this.engine.getSnapshot() };
    }

    if (name === 'theatre_casebook') {
      await this.engine.triggerAction('casebook_flip');
      return { ok: true, label: '翻阅问诊病历', detail: '已翻开案头的问诊病历与星图', state: this.engine.getSnapshot() };
    }

    if (name === 'theatre_presence') {
      const mode = args.mode || 'toggle';
      if (mode === 'enter') {
        if (snap.isSeated) return { ok: true, label: '已在问诊桌后入席', detail: '已在席上', state: snap };
        await this.engine.triggerAction('entrance');
        return { ok: true, label: '叩门入席', detail: '已落座问诊桌后', state: this.engine.getSnapshot() };
      }
      if (mode === 'leave') {
        if (!snap.isSeated) return { ok: true, label: '书房已是空席', detail: '已离席', state: snap };
        await this.engine.triggerAction('toggle_presence');
        return { ok: true, label: '起身暂离', detail: '已起身暂离书房', state: this.engine.getSnapshot() };
      }
      const label = snap.isSeated ? '起身暂离' : '叩门入席';
      await this.engine.triggerAction('toggle_presence');
      return { ok: true, label, detail: label, state: this.engine.getSnapshot() };
    }

    if (name === 'theatre_mood') {
      const target = MOOD_LABELS[args.mood] ? args.mood : 'neutral';
      if (!snap.isSeated) await this.engine.triggerAction('entrance');
      this.engine.setMood(target);
      return { ok: true, label: `切换神态 · ${MOOD_LABELS[target]}`, detail: `神态已切换为${MOOD_LABELS[target]}`, state: this.engine.getSnapshot() };
    }

    if (name === 'theatre_framing') {
      const target = FRAMING_LABELS[args.framing] ? args.framing : 'consultation';
      if (!snap.isSeated) await this.engine.triggerAction('entrance');
      this.engine.setFraming(target);
      return { ok: true, label: `切换景别 · ${FRAMING_LABELS[target]}`, detail: `镜头已切至${FRAMING_LABELS[target]}`, state: this.engine.getSnapshot() };
    }

    if (name === 'theatre_atmosphere') {
      const effect = args.effect || 'wind';
      if (!snap.isSeated) await this.engine.triggerAction('entrance');
      if (effect === 'wind') {
        this.engine.triggerWind();
        return { ok: true, label: '唤起微风花瓣', detail: '一阵微风拂过书架玫瑰', state: this.engine.getSnapshot() };
      }
      if (effect === 'lightning') {
        this.engine.triggerLightning();
        return { ok: true, label: '窗外冷雷闪过', detail: '彩窗外掠过一道冷雷', state: this.engine.getSnapshot() };
      }
      const microMap = {
        mirror: '试探椭圆雕花镜',
        ink: '抬笔蘸取鸢尾墨水',
        drafts: '审视病理草稿手稿',
        roses: '轻拂书架三枝红玫瑰',
      };
      if (microMap[effect]) {
        this.engine.triggerMicroHotspot(effect);
        return { ok: true, label: microMap[effect], detail: microMap[effect], state: this.engine.getSnapshot() };
      }
    }

    return { ok: false, label: name || '未知动作', detail: '未识别的书房指令' };
  }

  initVoice() {
    const voiceApi = window.RoseManorVoice;
    if (!voiceApi) {
      this.voiceSession = null;
      return;
    }
    this.voiceSession = voiceApi.createSession({
      scope: 'theatre',
      systemInstruction: '你正坐在玫瑰庄园雨夜书房的问诊桌后，桌面有 8:45 黄铜怀表、病历星图与琥珀玫瑰台灯。请用轻柔、克制、富有温度的中文与访客实时语音交谈。',
      getRoomState: () => this.engine.getSnapshot(),
      getRoomStateSummary: () => this.getRoomStateSummary(),
      onAction: call => this.executeVoiceAction(call),
      onStateChange: (next, detail) => {
        this.voiceState = next;
        this.voiceStatusDetail = detail || '';
        this.syncVoiceUI(detail);
      },
      onMicChange: active => {
        this.voiceMicActive = Boolean(active);
        this.syncVoiceUI();
      },
      onMicLevel: level => {
        if (!this.voiceSpeaking) this.updateVoiceMeter(level, 'mic');
      },
      onAmplitude: amp => {
        this.engine.setVoiceAmplitude(amp);
        this.updateVoiceMeter(amp, 'voice');
      },
      onSpeakingChange: speaking => {
        this.voiceSpeaking = Boolean(speaking);
        if (!speaking) {
          this.engine.setVoiceAmplitude(0);
          this.updateVoiceMeter(0, 'voice');
        }
        this.syncVoiceUI();
      },
      onUserTranscript: (text, meta = {}) => {
        this.interimUserText = meta.final ? '' : (text || '');
        this.renderVoiceMemory();
      },
      onTranscript: (text, meta = {}) => {
        this.interimModelText = meta.final ? '' : (text || '');
        if (this.active && text) this.engine.say(text, meta.final ? 8500 : 12000);
        this.renderVoiceMemory();
      },
      onActionExecuted: () => {
        this.renderVoiceMemory();
      },
      onMemoryChange: () => {
        this.renderVoiceMemory();
      },
      onError: err => {
        if (this.active && err?.message) {
          this.voiceStatusDetail = err.message;
          this.engine.say(err.message, 5200);
          this.syncVoiceUI(err.message);
        }
      },
    });
    voiceApi.subscribe(() => this.syncVoiceUI());
  }

  updateVoiceMeter(level, mode = 'voice') {
    if (!this.voiceMeter) return;
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));
    this.voiceMeter.dataset.mode = clamped > 0.04 ? mode : 'idle';
    const bars = this.voiceMeter.children;
    const weights = [0.55, 0.85, 1.0, 0.78, 0.48];
    for (let i = 0; i < bars.length; i++) {
      const h = Math.round(4 + clamped * 16 * weights[i]);
      bars[i].style.height = `${h}px`;
    }
  }

  getVoiceStatus() {
    const avail = window.RoseManorVoice?.getScopeAvailability?.('theatre') || { ready: false, enabled: false };
    const mem = window.RoseManorVoice?.getMemory?.('theatre') || { totalTurns: 0, turns: [] };
    return {
      state: this.voiceState,
      micActive: this.voiceMicActive,
      speaking: this.voiceSpeaking,
      panelOpen: this.voicePanelOpen,
      memoryTurns: mem.totalTurns || 0,
      ...avail,
    };
  }

  setVoicePanelOpen(open) {
    this.voicePanelOpen = Boolean(open);
    if (this.voicePanel) this.voicePanel.hidden = !this.voicePanelOpen;
    if (this.voiceCoinBtn) {
      this.voiceCoinBtn.setAttribute('aria-expanded', String(this.voicePanelOpen));
      this.voiceCoinBtn.classList.toggle('is-active', this.voicePanelOpen || this.voiceState === 'connected');
    }
    if (this.voicePanelOpen) {
      if (this.immersive) this.setImmersive(false);
      if (this.drawerOpen && window.innerWidth < 1440) this.setDrawerOpen(false);
      this.syncVoiceUI();
      this.renderVoiceMemory();
    }
  }

  async toggleVoiceSession() {
    if (!this.voiceSession || !window.RoseManorVoice) return false;
    const snap = this.voiceSession.getState();
    if (snap.state === 'connected' || snap.state === 'connecting') {
      this.voiceSession.disconnect();
      return false;
    }
    if (!snap.availability.ready) {
      this.setVoicePanelOpen(true);
      this.engine.say(snap.availability.reason || '请先前往 Settings 页面配置实时语音接口并启用 Theatre。', 5500);
      return false;
    }
    if (!this.engine.getSnapshot().isSeated) {
      this.engine.triggerAction('entrance');
    }
    this.setVoicePanelOpen(true);
    const ok = await this.voiceSession.connect();
    const cfg = window.RoseManorVoice.getConfig();
    if (ok && (cfg.provider === 'gemini-live' || cfg.provider === 'openai-realtime') && cfg.vadMode !== 'push-to-talk') {
      await this.voiceSession.startMic();
    }
    return ok;
  }

  async toggleVoiceMic() {
    if (!this.voiceSession) return false;
    const snap = this.voiceSession.getState();
    if (snap.state !== 'connected') {
      const ok = await this.toggleVoiceSession();
      if (!ok) return false;
    }
    if (this.voiceMicActive) {
      this.voiceSession.stopMic();
      return false;
    }
    return this.voiceSession.startMic();
  }

  async sendVoiceText(text) {
    if (!this.voiceSession) return false;
    const clean = String(text || '').trim();
    if (!clean) return false;
    if (!this.engine.getSnapshot().isSeated) {
      await this.engine.triggerAction('entrance');
    }
    const status = this.getVoiceStatus();
    if (!status.ready) {
      this.engine.say(status.reason || '请先在 Settings 中启用或配置语音接口（可切换浏览器本地离线语音）。', 5200);
      return false;
    }
    return this.voiceSession.sendText(clean);
  }

  renderVoiceMemory() {
    if (!this.voiceFeedEl) return;
    const voiceApi = window.RoseManorVoice;
    const mem = voiceApi?.getMemory?.('theatre') || { turns: [], facts: [], summary: '', totalTurns: 0 };

    if (this.voiceMemPill) {
      this.voiceMemPill.textContent = `记忆 ${mem.totalTurns || 0}`;
    }
    if (this.voiceSummaryBadge) {
      this.voiceSummaryBadge.textContent = mem.summary
        ? `已凝练前情 · 共 ${mem.totalTurns} 条`
        : (mem.totalTurns ? `近期 ${mem.turns.length} 条上下文` : '跨刷新自动续接');
    }
    if (this.voiceSummaryEl) {
      this.voiceSummaryEl.textContent = mem.summary || '尚无较早对话摘要。交谈超过 24 句后会自动凝练前情提要并注入后续对话。';
    }
    if (this.voiceFactsEl) {
      this.voiceFactsEl.replaceChildren();
      if (mem.facts.length) {
        for (const fact of mem.facts) {
          const chip = document.createElement('span');
          chip.className = 'voice-fact-chip';
          chip.textContent = fact;
          this.voiceFactsEl.append(chip);
        }
      }
    }

    const frag = document.createDocumentFragment();
    if (!mem.turns.length && !this.interimUserText && !this.interimModelText) {
      const empty = document.createElement('div');
      empty.className = 'voice-feed-empty';
      empty.textContent = '雨夜书房已备好收音与动作联动。开口或输入指令，试试让她熄灯、轻推怀表或翻阅病历。';
      frag.append(empty);
    } else {
      for (const turn of mem.turns) {
        frag.append(this.createFeedNode(turn));
      }
      if (this.interimUserText) {
        frag.append(this.createFeedNode({ role: 'user', text: this.interimUserText, interim: true }));
      }
      if (this.interimModelText) {
        frag.append(this.createFeedNode({ role: 'assistant', text: this.interimModelText, interim: true }));
      }
    }
    this.voiceFeedEl.replaceChildren(frag);
    this.voiceFeedEl.scrollTop = this.voiceFeedEl.scrollHeight;
  }

  createFeedNode(turn) {
    if (turn.role === 'action') {
      const chip = document.createElement('div');
      chip.className = 'voice-action-chip';
      const mark = document.createElement('span');
      mark.className = 'voice-action-mark';
      mark.textContent = '✦';
      const label = document.createElement('strong');
      label.textContent = turn.actionLabel || '动作联动';
      const desc = document.createElement('em');
      desc.textContent = turn.text && turn.text !== turn.actionLabel ? turn.text : '已同步舞台';
      chip.append(mark, label, desc);
      return chip;
    }
    const row = document.createElement('div');
    row.className = `voice-msg voice-msg--${turn.role}${turn.interim ? ' is-interim' : ''}`;
    const roleEl = document.createElement('span');
    roleEl.className = 'voice-msg-role';
    roleEl.textContent = turn.role === 'user' ? '访客' : '玫瑰之女';
    const body = document.createElement('p');
    body.className = 'voice-msg-text';
    body.textContent = turn.text;
    row.append(roleEl, body);
    return row;
  }

  syncVoiceUI(detail = '') {
    const status = this.getVoiceStatus();
    const isLive = status.state === 'connected' || status.state === 'connecting';
    const isPtt = status.vadMode === 'push-to-talk';

    if (this.voiceBtn) {
      this.voiceBtn.classList.toggle('is-active', isLive);
      this.voiceBtn.setAttribute('aria-pressed', String(isLive));
      this.voiceBtn.textContent = status.state === 'connecting'
        ? '正在连线…'
        : (status.state === 'connected' ? '断开实时语音' : (status.ready ? '开启实时语音' : '待配置语音接口'));
    }

    if (this.voiceMeta) {
      if (detail || this.voiceStatusDetail) {
        this.voiceMeta.textContent = detail || this.voiceStatusDetail;
      } else if (status.ready) {
        this.voiceMeta.textContent = `已就绪 · ${status.model} (${status.voiceName})`;
      } else {
        this.voiceMeta.textContent = status.reason || '前往 Settings 配置 Gemini Live / 实时语音';
      }
    }

    if (this.voiceCoinBtn) {
      this.voiceCoinBtn.classList.toggle('is-voice-live', status.state === 'connected');
      this.voiceCoinBtn.classList.toggle('is-voice-speaking', this.voiceSpeaking);
      this.voiceCoinBtn.classList.toggle('is-active', this.voicePanelOpen || isLive);
      if (this.voiceCoinLabel) {
        this.voiceCoinLabel.textContent = this.voiceSpeaking
          ? '回应中'
          : (this.voiceMicActive ? '聆听中' : (status.state === 'connected' ? '已连线' : '语音'));
      }
    }

    if (this.voiceDot) {
      this.voiceDot.dataset.state = this.voiceSpeaking ? 'speaking' : status.state;
    }

    if (this.voicePanelStatus) {
      if (detail || this.voiceStatusDetail) {
        this.voicePanelStatus.textContent = detail || this.voiceStatusDetail;
      } else if (status.state === 'connected') {
        this.voicePanelStatus.textContent = `${status.model} · ${this.voiceMicActive ? '麦克风收音中' : '文本 / 语音就绪'}`;
      } else if (status.ready) {
        this.voicePanelStatus.textContent = `就绪 · ${status.model} (${isPtt ? '按键说话' : '自动 VAD'})`;
      } else {
        this.voicePanelStatus.textContent = status.reason || '前往 Settings 配置语音或切换离线模式';
      }
      this.voicePanelStatus.title = this.voicePanelStatus.textContent;
    }

    if (this.voiceConnectBtn) {
      this.voiceConnectBtn.classList.toggle('is-active', isLive);
      this.voiceConnectBtn.setAttribute('aria-pressed', String(isLive));
      this.voiceConnectBtn.textContent = status.state === 'connecting'
        ? '连线中…'
        : (status.state === 'connected' ? '断开连线' : (status.ready ? '开启语音' : '前往配置'));
    }

    if (this.voiceMicBtn) {
      this.voiceMicBtn.disabled = status.state !== 'connected';
      this.voiceMicBtn.classList.toggle('is-active', this.voiceMicActive);
      this.voiceMicBtn.setAttribute('aria-pressed', String(this.voiceMicActive));
      this.voiceMicBtn.textContent = isPtt
        ? '按住说话 (V)'
        : (this.voiceMicActive ? '静音闭麦' : '开启麦克风');
    }

    if (this.voiceStopBtn) {
      this.voiceStopBtn.hidden = !this.voiceSpeaking;
    }

    if (this.voiceToggleMemBtn) {
      const memOn = status.enableMemory !== false;
      this.voiceToggleMemBtn.classList.toggle('is-active', memOn);
      this.voiceToggleMemBtn.setAttribute('aria-pressed', String(memOn));
      this.voiceToggleMemBtn.textContent = `长记忆：${memOn ? '开' : '关'}`;
    }

    if (this.voiceToggleActBtn) {
      const actOn = status.enableActionDirectives !== false;
      this.voiceToggleActBtn.classList.toggle('is-active', actOn);
      this.voiceToggleActBtn.setAttribute('aria-pressed', String(actOn));
      this.voiceToggleActBtn.textContent = `动作联动：${actOn ? '开' : '关'}`;
    }
  }

  bindEvents() {
    this.engine.addEventListener('statechange', e => this.renderUI(e.detail));
    this.engine.addEventListener('whisper', e => {
      const text = e.detail?.text;
      if (!text || !this.active || this.voiceState === 'connected') return;
      const avail = window.RoseManorVoice?.getScopeAvailability?.('theatre');
      if (avail?.ready && avail?.autoSpeakLines) {
        window.RoseManorVoice.speakText(text, {
          scope: 'theatre',
          onSpeakingChange: speaking => this.engine.setVoiceAmplitude(speaking ? 0.55 : 0),
          onAmplitude: amp => this.engine.setVoiceAmplitude(amp),
        });
      }
    });

    this.knockBtn.addEventListener('click', () => {
      this.engine.triggerAction('entrance');
    });

    this.whisperBtn.addEventListener('click', () => {
      this.engine.dismissWhisper();
    });

    this.mount.querySelectorAll('.coin-btn[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.engine.triggerAction(btn.dataset.action);
      });
    });

    this.voiceCoinBtn.addEventListener('click', e => {
      e.stopPropagation();
      this.setVoicePanelOpen(!this.voicePanelOpen);
    });

    this.closeVoicePanelBtn.addEventListener('click', () => {
      this.setVoicePanelOpen(false);
    });

    this.voiceOpenSalonBtn?.addEventListener('click', () => {
      this.setVoicePanelOpen(true);
    });

    this.voiceConnectBtn.addEventListener('click', () => {
      const status = this.getVoiceStatus();
      if (!status.ready && status.state === 'idle') {
        this.engine.say(status.reason || '请先前往 Settings 配置实时语音或选择浏览器本地离线语音。', 5200);
        return;
      }
      this.toggleVoiceSession();
    });

    // Mic button supports both click-to-toggle (auto VAD) and hold-to-talk (push-to-talk)
    this.voiceMicBtn.addEventListener('pointerdown', () => {
      if (this.getVoiceStatus().vadMode === 'push-to-talk') {
        this.voiceSession?.startPushToTalk();
      }
    });
    const endPtt = () => {
      if (this.getVoiceStatus().vadMode === 'push-to-talk') {
        this.voiceSession?.stopPushToTalk();
      }
    };
    this.voiceMicBtn.addEventListener('pointerup', endPtt);
    this.voiceMicBtn.addEventListener('pointerleave', endPtt);
    this.voiceMicBtn.addEventListener('click', () => {
      if (this.getVoiceStatus().vadMode !== 'push-to-talk') {
        this.toggleVoiceMic();
      }
    });

    this.voiceStopBtn.addEventListener('click', () => {
      this.voiceSession?.interrupt();
    });

    this.voiceToggleMemBtn.addEventListener('click', () => {
      const cur = window.RoseManorVoice?.getConfig?.();
      if (!cur) return;
      window.RoseManorVoice.saveConfig({ enableMemory: !cur.enableMemory });
      this.syncVoiceUI();
    });

    this.voiceToggleActBtn.addEventListener('click', () => {
      const cur = window.RoseManorVoice?.getConfig?.();
      if (!cur) return;
      window.RoseManorVoice.saveConfig({ enableActionDirectives: !cur.enableActionDirectives });
      this.syncVoiceUI();
    });

    this.voiceArchiveBtn.addEventListener('click', async () => {
      const digest = this.voiceSession?.exportMemoryDigest?.();
      const roomData = window.RoseRoomData;
      if (!digest || !roomData?.saveChroniclePost) {
        this.engine.say('暂无法写入书卷手记。', 3600);
        return;
      }
      try {
        await roomData.saveChroniclePost(digest);
        this.engine.say('本次书房语音对话已整理并收入《书卷手记》。', 4800);
      } catch (err) {
        this.engine.say(err?.message || '归档手记失败。', 4200);
      }
    });

    this.voiceClearBtn.addEventListener('click', () => {
      if (!this.clearArmed) {
        this.clearArmed = true;
        this.voiceClearBtn.textContent = '再点一次确认清空';
        clearTimeout(this.clearConfirmTimer);
        this.clearConfirmTimer = setTimeout(() => {
          this.clearArmed = false;
          this.voiceClearBtn.textContent = '清空本室记忆';
        }, 3500);
        return;
      }
      clearTimeout(this.clearConfirmTimer);
      this.clearArmed = false;
      this.voiceClearBtn.textContent = '清空本室记忆';
      this.voiceSession?.clearMemory();
      this.interimUserText = '';
      this.interimModelText = '';
      this.renderVoiceMemory();
      this.engine.say('本室的旧日对话记忆已轻轻合卷清空。', 4200);
    });

    this.voicePanel.querySelectorAll('[data-voice-prompt]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sendVoiceText(btn.dataset.voicePrompt);
      });
    });

    this.voiceForm.addEventListener('submit', async e => {
      e.preventDefault();
      const text = this.voiceInput.value.trim();
      if (!text) return;
      this.voiceInput.value = '';
      await this.sendVoiceText(text);
    });

    this.pinsLayer.addEventListener('click', e => {
      const btn = e.target.closest('[data-pin-action]');
      if (!btn) return;
      e.stopPropagation();
      const act = btn.dataset.pinAction;
      if (act.startsWith('live2d:')) {
        this.engine.triggerMicroHotspot(act.slice(7));
      } else {
        this.engine.triggerAction(act);
      }
    });

    this.stageFrame.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const box = this.stageFrame.getBoundingClientRect();
      const px = e.clientX - box.left;
      const py = e.clientY - box.top;
      const nx = Math.min(1, Math.max(0, px / box.width));
      const ny = Math.min(1, Math.max(0, py / box.height));
      const zone = this.engine.handlePointerMove(nx, ny, px, py, box.width, box.height);
      if (e.target.closest('.theatre-pin')) {
        this.hideHoverTip();
      } else {
        this.updateHoverTip(zone, px, py, box.width, box.height);
      }
    });

    this.stageFrame.addEventListener('pointerleave', () => {
      this.engine.handlePointerLeave();
      this.hideHoverTip();
    });

    this.stageFrame.addEventListener('click', e => {
      if (this.drawerOpen && !e.target.closest('#theatre-drawer, #btn-open-drawer')) {
        this.setDrawerOpen(false);
      }
      if (e.target.closest('button, a, #theatre-voice-panel')) return;
      const box = this.stageFrame.getBoundingClientRect();
      this.engine.handleStageClick(
        e.clientX - box.left,
        e.clientY - box.top,
        box.width,
        box.height,
        e.pointerType || 'mouse',
      );
    });

    this.soundBtn.addEventListener('click', () => {
      this.engine.toggleMute();
    });

    this.voiceBtn.addEventListener('click', () => {
      this.toggleVoiceSession();
    });

    this.pinsBtn.addEventListener('click', () => {
      this.pinsVisible = !this.pinsVisible;
      this.renderUI(this.engine.getSnapshot());
    });

    this.immersiveBtn.addEventListener('click', () => {
      this.setImmersive(!this.immersive);
    });
    this.exitImmersiveBtn.addEventListener('click', () => this.setImmersive(false));

    this.drawerBtn.addEventListener('click', e => {
      e.stopPropagation();
      this.setDrawerOpen(!this.drawerOpen);
    });
    this.closeDrawerBtn.addEventListener('click', () => this.setDrawerOpen(false));

    this.drawerEl.querySelectorAll('[data-mood]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!this.engine.getSnapshot().isSeated) return;
        this.engine.setMood(btn.dataset.mood);
      });
    });

    this.drawerEl.querySelectorAll('[data-framing]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!this.engine.getSnapshot().isSeated) return;
        this.engine.setFraming(btn.dataset.framing);
      });
    });

    this.drawerEl.querySelector('#btn-atmo-monologue').addEventListener('click', () => {
      this.engine.advanceMonologue();
    });
    this.drawerEl.querySelector('#btn-atmo-wind').addEventListener('click', () => {
      this.engine.triggerWind();
    });
    this.drawerEl.querySelector('#btn-atmo-lightning').addEventListener('click', () => {
      this.engine.triggerLightning();
    });
    this.trackingBtn.addEventListener('click', () => {
      const snap = this.engine.getSnapshot();
      this.engine.setFlag('tracking', !snap.flags.tracking);
    });

    document.addEventListener('keydown', e => {
      if (!this.active) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (this.engine.getSnapshot().isPlaying) this.engine.skipCurrentClip();
        else if (this.drawerOpen) this.setDrawerOpen(false);
        else if (this.voicePanelOpen) this.setVoicePanelOpen(false);
        else if (this.immersive) this.setImmersive(false);
        return;
      }
      if (key === 'v') {
        if (this.getVoiceStatus().vadMode === 'push-to-talk' && this.voiceState === 'connected') {
          if (!e.repeat) this.voiceSession?.startPushToTalk();
        } else if (!e.repeat) {
          this.setVoicePanelOpen(!this.voicePanelOpen);
        }
        return;
      }
      if (key === 'h') {
        e.preventDefault();
        this.setImmersive(!this.immersive);
      } else if (key === 'l') {
        this.engine.triggerAction('toggle_lamp');
      } else if (key === 'w') {
        this.engine.triggerAction('watch_push');
      } else if (key === 'b') {
        this.engine.triggerAction('casebook_flip');
      } else if (key === 'e') {
        this.engine.triggerAction('toggle_presence');
      } else if (key === 'g') {
        this.engine.triggerWind();
      } else if (key === ' ') {
        if (e.target?.closest?.('button, a, summary, [role="button"], [role="combobox"]')) return;
        e.preventDefault();
        this.engine.advanceMonologue();
      }
    });

    document.addEventListener('keyup', e => {
      if (!this.active) return;
      if (e.key.toLowerCase() === 'v' && this.getVoiceStatus().vadMode === 'push-to-talk') {
        this.voiceSession?.stopPushToTalk();
      }
    });
  }

  updateHoverTip(zone, px, py, width, height) {
    const snap = this.engine.getSnapshot();
    if (!zone || snap.isPlaying || !snap.isSeated || this.immersive) {
      this.hideHoverTip();
      return;
    }
    const copy = HOTSPOT_COPY[zone.id];
    if (!copy) {
      this.hideHoverTip();
      return;
    }
    this.stageFrame.classList.add('is-hovering-target');
    this.hoverTip.firstElementChild.textContent = copy.title;
    this.hoverTip.lastElementChild.textContent = copy.hint;
    this.hoverTip.hidden = false;

    const tipW = this.hoverTip.offsetWidth || 168;
    const tipH = this.hoverTip.offsetHeight || 44;
    const left = Math.max(14, Math.min(width - tipW - 14, px + 18));
    const top = py + tipH + 22 < height ? py + 16 : Math.max(14, py - tipH - 14);
    this.hoverTip.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  }

  hideHoverTip() {
    this.stageFrame.classList.remove('is-hovering-target');
    this.hoverTip.hidden = true;
  }

  setDrawerOpen(open) {
    this.drawerOpen = Boolean(open);
    if (this.drawerOpen && this.voicePanelOpen && window.innerWidth < 1440) {
      this.setVoicePanelOpen(false);
    }
    this.drawerEl.hidden = !this.drawerOpen;
    this.drawerBtn.setAttribute('aria-expanded', String(this.drawerOpen));
    this.drawerBtn.classList.toggle('is-active', this.drawerOpen);
    if (this.drawerOpen) this.syncVoiceUI();
  }

  setImmersive(immersive) {
    this.immersive = Boolean(immersive);
    if (this.immersive && this.drawerOpen) this.setDrawerOpen(false);
    if (this.immersive && this.voicePanelOpen) this.setVoicePanelOpen(false);
    this.shell.classList.toggle('is-immersive', this.immersive);
    document.body.classList.toggle('theatre-immersive', this.immersive);
    this.immersiveBtn.setAttribute('aria-pressed', String(this.immersive));
    this.exitImmersiveBtn.hidden = !this.immersive;
    if (this.immersive) this.hideHoverTip();
  }

  setActive(active) {
    this.active = Boolean(active);
    if (!this.active) {
      this.voiceSession?.disconnect?.();
      if (this.immersive) this.setImmersive(false);
      if (this.drawerOpen) this.setDrawerOpen(false);
      if (this.voicePanelOpen) this.setVoicePanelOpen(false);
    } else {
      this.syncVoiceUI();
      this.renderVoiceMemory();
    }
    this.engine.setActive(this.active);
  }

  setReducedMotion(reduced) {
    this.engine.setReducedMotion(reduced);
  }

  renderUI(snap) {
    this.shell.dataset.state = snap.isPlaying ? 'playing' : snap.state;
    this.shell.dataset.lighting = snap.lighting;
    if (this.active) {
      document.body.dataset.studyLighting = snap.lighting;
    }

    const isEmpty = snap.state === 'empty';
    this.entryRitual.hidden = !isEmpty || snap.isPlaying;
    this.hud.hidden = isEmpty && !snap.isPlaying;
    if (isEmpty && this.drawerOpen) this.setDrawerOpen(false);
    if (snap.isPlaying) this.hideHoverTip();

    const showPins = snap.isSeated && !snap.isPlaying && this.pinsVisible && !this.immersive;
    this.pinsLayer.hidden = !showPins;
    if (showPins && typeof this.engine.projectPinPercent === 'function') {
      this.pinsLayer.querySelectorAll('.theatre-pin').forEach(btn => {
        const pinDef = STAGE_PINS.find(p => p.id === btn.dataset.pinId);
        if (!pinDef) return;
        const proj = this.engine.projectPinPercent(pinDef.x, pinDef.y, snap.framing);
        btn.style.left = `${proj.x.toFixed(2)}%`;
        btn.style.top = `${proj.y.toFixed(2)}%`;
        btn.classList.toggle('is-out-of-frame', !proj.visible);
      });
    }

    this.presenceLabel.textContent = isEmpty ? '入席' : '暂离';
    this.lampLabel.textContent = snap.state === 'seated_moonlight' ? '开灯' : '熄灯';
    this.lampBtn.classList.toggle('is-moonlight', snap.state === 'seated_moonlight');

    const disabled = snap.isPlaying;
    [this.presenceBtn, this.lampBtn, this.watchBtn, this.casebookBtn].forEach(btn => {
      btn.disabled = disabled;
    });
    this.presenceBtn.classList.toggle('is-current', snap.playingAction?.id === 'entrance' || snap.playingAction?.id === 'departure');
    this.lampBtn.classList.toggle('is-current', snap.playingAction?.id === 'lamp_off' || snap.playingAction?.id === 'lamp_on');
    this.watchBtn.classList.toggle('is-current', snap.playingAction?.id === 'watch_push');
    this.casebookBtn.classList.toggle('is-current', snap.playingAction?.id === 'casebook_flip');

    this.soundBtn.classList.toggle('is-active', !snap.muted);
    this.soundBtn.classList.toggle('is-muted', snap.muted);
    this.soundBtn.setAttribute('aria-pressed', String(!snap.muted));
    this.soundLabel.textContent = snap.muted ? '静音' : '音效';

    const hasWhisper = Boolean(snap.whisper) && !snap.isPlaying && !isEmpty;
    this.whisperWrap.hidden = !hasWhisper;
    if (hasWhisper) {
      this.whisperText.textContent = snap.whisper;
    }

    this.drawerEl.querySelectorAll('[data-mood]').forEach(btn => {
      const on = btn.dataset.mood === snap.mood;
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-active', on);
    });
    this.drawerEl.querySelectorAll('[data-framing]').forEach(btn => {
      const on = btn.dataset.framing === snap.framing;
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-active', on);
    });
    this.trackingBtn.setAttribute('aria-pressed', String(snap.flags.tracking));
    this.trackingBtn.classList.toggle('is-active', snap.flags.tracking);
    this.trackingBtn.textContent = `视线跟随：${snap.flags.tracking ? '开' : '关'}`;

    this.pinsBtn.setAttribute('aria-pressed', String(this.pinsVisible));
    this.pinsBtn.classList.toggle('is-active', this.pinsVisible);
    this.pinsBtn.textContent = `道具锚点：${this.pinsVisible ? '开' : '关'}`;
  }
}

export function mountStudyTheatre(mountSection, options = {}) {
  return new StudyTheatreController(mountSection, options);
}
