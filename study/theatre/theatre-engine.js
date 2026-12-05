import { StudyDirector } from './live2d/study_director.js';
import { StudyWebGL } from './live2d/study_webgl.js';

export const ASSET_BASE = 'assets/character-restricted/study-theatre/';
const MEDIA_REV = '?v=seamless-v3';

export const THEATRE_STILLS = Object.freeze({
  empty: `${ASSET_BASE}stills/empty_study.webp`,
  seated_warm: `${ASSET_BASE}stills/seated_warm.webp`,
  seated_moonlight: `${ASSET_BASE}stills/seated_moonlight.webp`,
});

export const THEATRE_ACTIONS = Object.freeze({
  entrance: {
    id: 'entrance',
    label: '叩门入席',
    en: 'Enter Study',
    video: `${ASSET_BASE}videos/01_entrance.mp4`,
    from: 'empty',
    to: 'seated_warm',
    duration: 5.97,
    whisper: '请坐吧。外面的雨一时半会儿停不了，我们先从你记得最清楚的那一晚说起。',
  },
  departure: {
    id: 'departure',
    label: '起身暂离',
    en: 'Step Away',
    video: `${ASSET_BASE}videos/02_departure.mp4`,
    from: 'seated_warm',
    to: 'empty',
    duration: 5.97,
    whisper: '今夜先记到这里。若还有想起来的事，随时再叩门便是。',
  },
  lamp_off: {
    id: 'lamp_off',
    label: '熄灯冷月',
    en: 'Extinguish Lamp',
    video: `${ASSET_BASE}videos/03_lamp_off.mp4`,
    from: 'seated_warm',
    to: 'seated_moonlight',
    duration: 3.92,
    whisper: '熄了灯，就只剩彩窗外透进来的冷月光了……这样你反而更习惯吗？',
  },
  lamp_on: {
    id: 'lamp_on',
    label: '点亮玫瑰灯',
    en: 'Kindle Rose Lamp',
    video: `${ASSET_BASE}videos/04_lamp_on.mp4`,
    from: 'seated_moonlight',
    to: 'seated_warm',
    duration: 3.92,
    whisper: '暖黄灯光能让人放松一点。慢慢说，今夜不必着急。',
  },
  watch_push: {
    id: 'watch_push',
    label: '轻推怀表',
    en: 'Offer 8:45 Watch',
    video: `${ASSET_BASE}videos/05_watch_push.mp4`,
    from: 'seated_warm',
    to: 'seated_warm',
    duration: 4.96,
    whispers: [
      '先别看我。你看到表盘停在几点？',
      '八点四十五……它已经停在这个刻度很久了，可齿轮分明还在轻响。',
      '如果你想确认时间是否还在流逝，不妨自己听一听。',
    ],
  },
  casebook_flip: {
    id: 'casebook_flip',
    label: '翻阅病历',
    en: 'Turn Casebook',
    video: `${ASSET_BASE}videos/06_casebook_flip.mp4`,
    from: 'seated_warm',
    to: 'seated_warm',
    duration: 4.96,
    whispers: [
      '上一页记着你上次提到的彩窗与玫瑰。我核对过日期，字迹却比记忆更早。',
      '星图背后夹着几行旧注脚……不用紧张，我们一页一页慢慢厘清。',
      '刚才那句话，我补进了左页空白处。你愿意再说一遍吗？',
    ],
  },
  rose_touch: {
    id: 'rose_touch',
    label: '轻抚发饰玫瑰',
    en: 'Touch Bonnet Rose',
    video: `${ASSET_BASE}videos/07_rose_touch.mp4`,
    from: 'seated_warm',
    to: 'seated_warm',
    duration: 5.0,
    whispers: [
      '这枝发饰上的玫瑰，是我今夜刻意别上的。你一直看着它，是觉得眼熟吗？',
      '别碰太重……花瓣还带着雨气，丝绒底下却藏着细密的针脚。',
      '看来你的目光，总爱先停在红色上。',
    ],
  },
});

export const STAGE_PINS = Object.freeze([
  {
    id: 'lamp',
    action: 'toggle_lamp',
    label: '琥珀玫瑰台灯',
    hint: '熄灭 / 点亮暖灯',
    x: 89.2,
    y: 55.5,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'cinema',
  },
  {
    id: 'watch',
    action: 'watch_push',
    label: '8:45 黄铜怀表',
    hint: '请她轻推怀表',
    x: 79.5,
    y: 84.8,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'cinema',
  },
  {
    id: 'notebook',
    action: 'casebook_flip',
    label: '问诊病历与星图',
    hint: '请她翻阅记录',
    x: 49.0,
    y: 75.8,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'cinema',
  },
  {
    id: 'mirror',
    action: 'live2d:mirror',
    label: '椭圆雕花镜',
    hint: '试探镜中视差',
    x: 11.4,
    y: 56.0,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'micro',
  },
  {
    id: 'ink',
    action: 'live2d:ink',
    label: '鸢尾墨水瓶',
    hint: '抬笔蘸墨',
    x: 25.5,
    y: 72.5,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'micro',
  },
  {
    id: 'drafts',
    action: 'live2d:drafts',
    label: '感官手稿草图',
    hint: '查看案头手稿',
    x: 22.8,
    y: 86.5,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'micro',
  },
  {
    id: 'roses',
    action: 'live2d:roses',
    label: '书架三枝红玫瑰',
    hint: '唤起微风与花瓣',
    x: 29.8,
    y: 36.2,
    states: ['seated_warm', 'seated_moonlight'],
    kind: 'micro',
  },
]);

/**
 * Pure state-transition planner. Guarantees lighting & presence continuity
 * by inserting prerequisite actions (e.g., lamp_on before watch_push in moonlight).
 */
export function planActionSequence(currentState, requestedAction) {
  if (requestedAction === 'toggle_lamp') {
    if (currentState === 'seated_warm') return ['lamp_off'];
    if (currentState === 'seated_moonlight') return ['lamp_on'];
    if (currentState === 'empty') return ['entrance', 'lamp_off'];
    return [];
  }
  if (requestedAction === 'toggle_presence') {
    if (currentState === 'empty') return ['entrance'];
    if (currentState === 'seated_warm') return ['departure'];
    if (currentState === 'seated_moonlight') return ['lamp_on', 'departure'];
    return [];
  }
  const spec = THEATRE_ACTIONS[requestedAction];
  if (!spec) return [];

  if (currentState === spec.from) return [requestedAction];

  if (currentState === 'empty') {
    if (spec.from === 'seated_warm') return ['entrance', requestedAction];
    if (spec.from === 'seated_moonlight') return ['entrance', 'lamp_off', requestedAction];
  }
  if (currentState === 'seated_moonlight' && spec.from === 'seated_warm') {
    return ['lamp_on', requestedAction];
  }
  if (currentState === 'seated_warm' && spec.from === 'seated_moonlight') {
    return ['lamp_off', requestedAction];
  }
  return [];
}

function waitForFirstVideoFrame(video) {
  return new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const fallbackTimer = setTimeout(finish, 420);
    const done = () => {
      clearTimeout(fallbackTimer);
      finish();
    };
    if (typeof video.requestVideoFrameCallback === 'function') {
      video.requestVideoFrameCallback(() => done());
    } else if (video.readyState >= 2) {
      requestAnimationFrame(() => requestAnimationFrame(done));
    } else {
      video.addEventListener('playing', () => requestAnimationFrame(done), { once: true });
    }
  });
}

export class StudyTheatreEngine extends EventTarget {
  constructor(elements, options = {}) {
    super();
    this.backdropEl = elements.backdrop;
    this.bleedBackdropEl = elements.bleedBackdrop || null;
    this.canvasEl = elements.canvas;
    this.videoEl = elements.video;
    this.baseURL = options.baseURL || new URL('../', import.meta.url);
    this.reducedMotion = Boolean(options.reducedMotion);

    this.state = 'empty'; // 'empty' | 'seated_warm' | 'seated_moonlight'
    this.playingAction = null;
    this.queue = [];
    this.active = true;
    this.muted = false;
    this.live2dReady = false;
    this.live2dFailed = false;
    this.contextLost = false;
    this.live2dLoading = null;
    this.model = null;
    this.interaction = null;
    this.director = null;
    this.renderer = null;
    this.rafId = 0;
    this.lastStamp = null;
    this.whisperCounters = new Map();
    this.preloadedVideos = new Set();
    this.currentWhisper = '';
    this.whisperTimer = 0;
    this.playbackToken = 0;

    this.drawLoop = this.drawLoop.bind(this);
    this.configureVideoElement();
    this.bindCanvasContextEvents();
    this.setBackdropForState('empty');
  }

  bindCanvasContextEvents() {
    if (!this.canvasEl || typeof this.canvasEl.addEventListener !== 'function') return;
    this.canvasEl.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.contextLost = true;
      this.live2dReady = false;
      this.stopLive2DLoop();
      this.canvasEl?.classList.remove('is-live');
      try { this.renderer?.dispose?.(); } catch {}
      this.renderer = null;
      this.notifyState();
    });
    this.canvasEl.addEventListener('webglcontextrestored', async () => {
      if (!this.model) return;
      try {
        const rigBase = new URL(`${ASSET_BASE}rig/`, this.baseURL);
        this.renderer = await StudyWebGL.create(this.canvasEl, this.model, rigBase);
        this.contextLost = false;
        this.live2dReady = true;
        this.syncLive2DVisibility();
        this.notifyState();
      } catch (err) {
        this.live2dFailed = true;
        this.emit('live2d-fallback', { error: err });
        this.notifyState();
      }
    });
  }

  configureVideoElement() {
    const v = this.videoEl;
    if (!v) return;
    v.playsInline = true;
    v.preload = 'auto';
    v.muted = this.muted;
    v.setAttribute('playsinline', '');
  }

  resolveAsset(relPath) {
    const suffix = /\.(mp4|webp)$/i.test(relPath) ? MEDIA_REV : '';
    return new URL(relPath + suffix, this.baseURL).href;
  }

  emit(type, detail = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  getSnapshot() {
    const directorStatus = this.director ? this.director.status() : null;
    return {
      state: this.state,
      lighting: this.state === 'seated_moonlight' ? 'moonlight' : 'warm',
      isSeated: this.state === 'seated_warm' || this.state === 'seated_moonlight',
      isPlaying: Boolean(this.playingAction),
      playingAction: this.playingAction,
      live2dReady: this.live2dReady,
      live2dFailed: this.live2dFailed,
      muted: this.muted,
      whisper: this.currentWhisper,
      mood: directorStatus?.mood ?? 'neutral',
      framing: directorStatus?.framing ?? 'full',
      writing: directorStatus?.writing ?? false,
      flags: directorStatus?.flags ?? { tracking: true, autonomy: true, dust: true, hotspots: true },
    };
  }

  notifyState() {
    this.emit('statechange', this.getSnapshot());
  }

  say(text, durationMs = 6800) {
    clearTimeout(this.whisperTimer);
    this.currentWhisper = text || '';
    this.emit('whisper', { text: this.currentWhisper });
    this.notifyState();
    if (this.currentWhisper && durationMs > 0) {
      this.whisperTimer = setTimeout(() => {
        this.currentWhisper = '';
        this.emit('whisper', { text: '' });
        this.notifyState();
      }, durationMs);
    }
  }

  dismissWhisper() {
    clearTimeout(this.whisperTimer);
    if (this.director) this.director.dismiss();
    if (!this.currentWhisper) return;
    this.currentWhisper = '';
    this.emit('whisper', { text: '' });
    this.notifyState();
  }

  setBackdropForState(state) {
    const src = THEATRE_STILLS[state] || THEATRE_STILLS.empty;
    const resolved = this.resolveAsset(src);
    if (this.backdropEl && this.backdropEl.src !== resolved) {
      this.backdropEl.src = resolved;
    }
    if (this.bleedBackdropEl && this.bleedBackdropEl.src !== resolved) {
      this.bleedBackdropEl.src = resolved;
    }
  }

  setVoiceAmplitude(level) {
    if (!this.live2dReady || !this.director || this.playingAction) return;
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));
    this.director.setParam('MouthOpenY', clamped > 0.03 ? clamped : null);
  }

  warmVideo(actionId) {
    const spec = THEATRE_ACTIONS[actionId];
    if (!spec || this.preloadedVideos.has(actionId)) return;
    this.preloadedVideos.add(actionId);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'video';
    link.href = this.resolveAsset(spec.video);
    document.head.append(link);
  }

  async ensureLive2D() {
    if (this.live2dReady) return true;
    if (this.live2dFailed) return false;
    if (this.live2dLoading) return this.live2dLoading;

    this.live2dLoading = (async () => {
      try {
        const rigBase = new URL(`${ASSET_BASE}rig/`, this.baseURL);
        const [modelRes, interRes] = await Promise.all([
          fetch(new URL('study_heroine.rose2d.json', rigBase)),
          fetch(new URL(`${ASSET_BASE}study_interaction.json`, this.baseURL)),
        ]);
        if (!modelRes.ok || !interRes.ok) throw new Error('Unable to load Live2D manifest.');
        this.model = await modelRes.json();
        this.interaction = await interRes.json();
        this.director = new StudyDirector(this.model, this.interaction);
        this.director.addEventListener('change', () => {
          if (this.director.line && this.director.line !== this.currentWhisper && !this.playingAction) {
            this.say(this.director.line, 7200);
          }
          this.notifyState();
        });
        this.renderer = await StudyWebGL.create(this.canvasEl, this.model, rigBase);
        this.live2dReady = true;
        this.syncLive2DVisibility();
        this.notifyState();
        return true;
      } catch (err) {
        this.live2dFailed = true;
        this.emit('live2d-fallback', { error: err });
        this.notifyState();
        return false;
      }
    })();
    return this.live2dLoading;
  }

  syncLive2DVisibility() {
    const shouldRender = this.active && this.live2dReady && !this.contextLost && !this.playingAction &&
      (this.state === 'seated_warm' || this.state === 'seated_moonlight');
    if (this.canvasEl) {
      this.canvasEl.classList.toggle('is-live', shouldRender);
    }
    if (shouldRender) {
      const lampVal = this.state === 'seated_moonlight' ? 0 : 1;
      if (Math.abs(this.director.lamp.to - lampVal) > 0.01) {
        this.director.setLampImmediate(lampVal);
      }
      this.renderLive2DFrameOnce();
      this.startLive2DLoop();
    } else {
      this.stopLive2DLoop();
    }
  }

  renderLive2DFrameOnce() {
    if (!this.live2dReady || !this.renderer || !this.director) return;
    this.renderer.render(this.director.params, this.director.physics, {
      ...this.director.effects,
      framing: this.director.frame,
    });
  }

  startLive2DLoop() {
    if (this.rafId || !this.live2dReady) return;
    this.lastStamp = null;
    this.rafId = requestAnimationFrame(this.drawLoop);
  }

  stopLive2DLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.lastStamp = null;
  }

  drawLoop(stamp) {
    this.rafId = 0;
    if (!this.active || !this.live2dReady || this.contextLost || this.playingAction) return;
    if (this.state !== 'seated_warm' && this.state !== 'seated_moonlight') return;
    const elapsed = this.lastStamp === null ? 0 : (stamp - this.lastStamp) / 1000;
    this.lastStamp = stamp;
    this.director.update(elapsed);
    this.renderer.render(this.director.params, this.director.physics, {
      ...this.director.effects,
      framing: this.director.frame,
    });
    this.rafId = requestAnimationFrame(this.drawLoop);
  }

  setActive(active) {
    this.active = Boolean(active);
    if (!this.active) {
      this.stopLive2DLoop();
      if (this.videoEl && !this.videoEl.paused) {
        this.videoEl.pause();
      }
    } else {
      if (this.playingAction && this.videoEl && this.videoEl.paused) {
        this.videoEl.play().catch(() => {});
      }
      this.syncLive2DVisibility();
      this.warmVideo('entrance');
      this.ensureLive2D();
    }
  }

  setReducedMotion(reduced) {
    this.reducedMotion = Boolean(reduced);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.videoEl) this.videoEl.muted = this.muted;
    this.notifyState();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  pickActionWhisper(spec) {
    if (Array.isArray(spec.whispers) && spec.whispers.length) {
      const idx = this.whisperCounters.get(spec.id) ?? 0;
      this.whisperCounters.set(spec.id, idx + 1);
      return spec.whispers[idx % spec.whispers.length];
    }
    return spec.whisper || '';
  }

  async triggerAction(requestedAction) {
    if (this.playingAction) return false;
    const sequence = planActionSequence(this.state, requestedAction);
    if (!sequence.length) return false;

    this.queue = [...sequence];
    return this.drainQueue();
  }

  async drainQueue() {
    while (this.queue.length) {
      const nextId = this.queue.shift();
      const spec = THEATRE_ACTIONS[nextId];
      if (!spec) continue;
      await this.playClip(spec);
    }
    return true;
  }

  async playClip(spec) {
    const token = ++this.playbackToken;
    this.dismissWhisper();

    // If Live2D camera was zoomed in, smoothly ease back to full 16:9 frame (0.56s duration) first
    if (this.live2dReady && this.director && this.director.framing !== 'full') {
      this.director.setFraming('full');
      this.notifyState();
      await new Promise(r => setTimeout(r, 560));
      if (token !== this.playbackToken) return;
    }

    if (this.reducedMotion || !this.videoEl) {
      this.finishClipInstant(spec);
      return;
    }

    this.playingAction = spec;
    this.notifyState();

    const video = this.videoEl;
    const url = this.resolveAsset(spec.video);
    video.muted = this.muted;
    if (video.src !== url) {
      video.src = url;
      video.load();
    } else {
      try { video.currentTime = 0; } catch {}
    }

    // Play video (retry muted if browser blocked unmuted autoplay)
    let started = false;
    try {
      await video.play();
      started = true;
    } catch {
      try {
        video.muted = true;
        this.muted = true;
        await video.play();
        started = true;
      } catch {
        started = false;
      }
    }

    if (token !== this.playbackToken) return;
    if (!started) {
      this.finishClipInstant(spec);
      return;
    }

    // Wait for actual first painted video frame before hiding Live2D
    await waitForFirstVideoFrame(video);
    if (token !== this.playbackToken) return;

    video.classList.add('is-visible');
    this.stopLive2DLoop();
    if (this.canvasEl) this.canvasEl.classList.remove('is-live');

    // Prepare the exact end-state backdrop & Live2D state hidden behind the playing video
    this.setBackdropForState(spec.to);
    if (this.live2dReady && this.director) {
      const targetLamp = spec.to === 'seated_moonlight' ? 0 : 1;
      this.director.snapToAnchor(targetLamp);
      if (spec.to !== 'empty') {
        this.renderLive2DFrameOnce();
      }
    }

    // Warm sibling clips while this clip plays
    if (spec.to === 'seated_warm') {
      this.warmVideo('lamp_off');
      this.warmVideo('watch_push');
      this.warmVideo('casebook_flip');
      this.warmVideo('departure');
    } else if (spec.to === 'seated_moonlight') {
      this.warmVideo('lamp_on');
    }

    let preHandedOff = false;
    const beginSeamlessHandoff = () => {
      if (preHandedOff || token !== this.playbackToken) return;
      preHandedOff = true;
      this.state = spec.to;
      this.setBackdropForState(this.state);
      // Wake Live2D underneath while video is still inside its final feathered 0.30s settle
      const shouldShowLive = this.active && this.live2dReady &&
        (this.state === 'seated_warm' || this.state === 'seated_moonlight');
      if (shouldShowLive && this.canvasEl) {
        const lampVal = this.state === 'seated_moonlight' ? 0 : 1;
        this.director.setLampImmediate(lampVal);
        this.renderLive2DFrameOnce();
        this.canvasEl.classList.add('is-live');
        this.startLive2DLoop();
      }
      video.classList.remove('is-visible');
    };

    await new Promise(resolve => {
      let pollId = 0;
      const checkTail = () => {
        pollId = 0;
        if (token !== this.playbackToken || preHandedOff) return;
        const dur = video.duration;
        if (Number.isFinite(dur) && dur > 0.6 && (dur - video.currentTime) <= 0.30) {
          beginSeamlessHandoff();
          return;
        }
        if (!video.paused && !video.ended) {
          pollId = requestAnimationFrame(checkTail);
        }
      };
      const onEnd = () => {
        cleanup();
        resolve();
      };
      const onErr = () => {
        cleanup();
        resolve();
      };
      const onSkip = () => {
        cleanup();
        resolve();
      };
      const cleanup = () => {
        if (pollId) cancelAnimationFrame(pollId);
        video.removeEventListener('ended', onEnd);
        video.removeEventListener('error', onErr);
        this.removeEventListener('internal-skip', onSkip);
      };
      video.addEventListener('ended', onEnd, { once: true });
      video.addEventListener('error', onErr, { once: true });
      this.addEventListener('internal-skip', onSkip, { once: true });
      pollId = requestAnimationFrame(checkTail);
    });

    if (token !== this.playbackToken) return;

    // Finalize target state cleanly
    this.state = spec.to;
    this.playingAction = null;
    this.setBackdropForState(this.state);
    this.syncLive2DVisibility();

    if (!preHandedOff) {
      requestAnimationFrame(() => {
        video.classList.remove('is-visible');
        setTimeout(() => {
          if (!this.playingAction) video.pause();
        }, 300);
      });
    } else {
      setTimeout(() => {
        if (!this.playingAction) video.pause();
      }, 120);
    }

    const whisper = this.pickActionWhisper(spec);
    if (whisper) this.say(whisper, 7000);
    this.notifyState();
  }

  finishClipInstant(spec) {
    this.state = spec.to;
    this.playingAction = null;
    if (this.videoEl) {
      this.videoEl.classList.remove('is-visible');
      this.videoEl.pause();
    }
    this.setBackdropForState(this.state);
    if (this.live2dReady && this.director) {
      this.director.snapToAnchor(this.state === 'seated_moonlight' ? 0 : 1);
    }
    this.syncLive2DVisibility();
    const whisper = this.pickActionWhisper(spec);
    if (whisper) this.say(whisper, 7000);
    this.notifyState();
  }

  skipCurrentClip() {
    if (!this.playingAction) return;
    this.queue = [];
    this.dispatchEvent(new Event('internal-skip'));
  }

  // Pointer & Live2D delegation
  handlePointerMove(normX, normY, px, py, width, height) {
    if (!this.live2dReady || !this.director || this.playingAction) return null;
    if (this.state !== 'seated_warm' && this.state !== 'seated_moonlight') return null;

    this.director.movePointer(normX * 2 - 1, normY * 2 - 1);
    const pt = this.director.fromViewport(px, py, width, height);
    return this.director.hitTest(pt[0], pt[1]);
  }

  handlePointerLeave() {
    this.director?.leavePointer();
  }

  handleStageClick(px, py, width, height, pointerType = 'mouse') {
    if (this.playingAction) return;

    if (this.state === 'empty') {
      const nx = px / width;
      const ny = py / height;
      // Clicking chair area or center study knocks & enters
      if (nx >= 0.25 && nx <= 0.78 && ny >= 0.10 && ny <= 0.78) {
        this.triggerAction('entrance');
      }
      return;
    }

    // If Live2D is ready, use exact polygon hit-testing from the rig
    if (this.live2dReady && this.director) {
      const pt = this.director.fromViewport(px, py, width, height);
      if (this.director.onFlower(pt[0], pt[1])) {
        this.director.lastHotspot = 'head_ornament';
        this.triggerAction('rose_touch');
        return;
      }

      const zone = this.director.hitTest(pt[0], pt[1]);
      if (!zone) {
        this.director.releaseFlower();
        return;
      }
      // Route the major desk props & bonnet rose ornament to our 1080p seamless cinema action videos!
      if (zone.id === 'head_ornament') {
        this.triggerAction('rose_touch');
        return;
      }
      if (zone.id === 'lamp') {
        this.triggerAction('toggle_lamp');
        return;
      }
      if (zone.id === 'watch') {
        this.triggerAction('watch_push');
        return;
      }
      if (zone.id === 'notebook') {
        this.triggerAction('casebook_flip');
        return;
      }
      // Other props (mirror, ink, drafts, roses, face, brooch) trigger real-time Live2D micro-reactions
      this.director.activate(zone.id);
      if (this.director.line) this.say(this.director.line, 7000);
      return;
    }

    // Fallback bounding boxes if WebGL2 is unavailable
    const nx = (px / width) * 100;
    const ny = (py / height) * 100;
    if (nx >= 40 && nx <= 64 && ny >= 10 && ny <= 34) {
      this.triggerAction('rose_touch');
    } else if (nx >= 80 && nx <= 98 && ny >= 34 && ny <= 77) {
      this.triggerAction('toggle_lamp');
    } else if (nx >= 70 && nx <= 90 && ny >= 76 && ny <= 95) {
      this.triggerAction('watch_push');
    } else if (nx >= 30 && nx <= 66 && ny >= 68 && ny <= 83) {
      this.triggerAction('casebook_flip');
    }
  }

  triggerMicroHotspot(hotspotId) {
    if (this.playingAction) return;
    if (this.state === 'empty') {
      this.triggerAction('entrance');
      return;
    }
    if (this.live2dReady && this.director) {
      this.director.activate(hotspotId);
      if (this.director.line) this.say(this.director.line, 7000);
    }
  }

  setMood(mood) {
    if (!this.live2dReady || !this.director || this.playingAction) return;
    this.director.setMood(mood);
    this.notifyState();
  }

  setFraming(framing) {
    if (!this.live2dReady || !this.director || this.playingAction) return;
    this.director.setFraming(framing);
    this.notifyState();
  }

  projectPinPercent(xPct, yPct, framingName = null) {
    const activeFraming = framingName || (this.director ? this.director.framing : 'full');
    if (!this.director || !activeFraming || activeFraming === 'full') {
      return { x: xPct, y: yPct, visible: true };
    }
    const spec = this.director.framings?.[activeFraming];
    if (!spec) return { x: xPct, y: yPct, visible: true };
    const zoom = Math.max(1, Number(spec.zoom) || 1);
    const [fx, fy] = spec.focus_xy || [960, 540];
    const vw = 1920 / zoom;
    const vh = 1080 / zoom;
    const left = Math.min(1920 - vw, Math.max(0, fx - vw / 2));
    const top = Math.min(1080 - vh, Math.max(0, fy - vh / 2));
    const sx = (xPct / 100) * 1920;
    const sy = (yPct / 100) * 1080;
    const px = ((sx - left) / vw) * 100;
    const py = ((sy - top) / vh) * 100;
    const visible = px >= 4 && px <= 96 && py >= 5 && py <= 95;
    return { x: px, y: py, visible };
  }

  setFlag(name, value) {
    if (!this.live2dReady || !this.director) return;
    this.director.setFlag(name, value);
    this.notifyState();
  }

  triggerWind() {
    if (!this.live2dReady || !this.director || this.playingAction) return;
    this.director.triggerWind();
    if (this.director.line) this.say(this.director.line, 6800);
  }

  triggerLightning() {
    if (!this.live2dReady || !this.director || this.playingAction) return;
    this.director.triggerLightning();
  }

  advanceMonologue() {
    if (this.playingAction) return;
    if (this.state === 'empty') {
      this.triggerAction('entrance');
      return;
    }
    if (this.live2dReady && this.director) {
      this.director.advanceMonologue();
      if (this.director.line) this.say(this.director.line, 7400);
    }
  }
}
