(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const page = byId('room-page');
  const stage = byId('rose-stage');
  const composition = byId('room-composition');
  const sheet = byId('room-sheet');
  const sheetBody = byId('room-sheet-body');
  const dialogue = byId('room-dialogue');
  const line = byId('room-line');
  const portrait = byId('room-portrait-stack');
  const setFallbackMood = window.RoseStoryStage.createPortraits([byId('room-portrait'), byId('room-mood-portrait')]);
  const cue = dialogue.querySelector('.room-continue');
  const announcer = byId('room-announcement');
  const data = window.RoseRoomData;
  const timer = new data.SleepTimer();
  let active = false, visited = false, hints = false, rain = false, music = false, muted = false;
  let speech = null, reveal = 0, clock = 0, sheetSession = null;
  let storyAtmosphere = '', storyAudioSpeaking = false;
  let voicePanelOpen = false, voiceState = 'idle', voiceMicActive = false, voiceSpeaking = false;
  let voiceInterimUser = '', voiceInterimModel = '', voiceStatusDetail = '';
  let voiceClearArmed = false, voiceClearTimer = 0;
  const audio = window.RoseRoomAudio.create({
    onPlaybackError() {
      if (!music) return;
      music = false;
      updateSound();
      if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('rose:music-state', { detail: { playing: false } }));
      }
      announce('留声机音频未能播放，请稍后再试。');
    }
  });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const live2d = window.RoseLive2DPortrait?.create?.(portrait, {
    baseUrl: window.RoseCharacterPack?.live2dBase?.() || 'assets/character-restricted/live2d/',
    reducedMotion: motion
  });
  let portraitMood = 'neutral';
  function setMood(mood) {
    setFallbackMood(mood);
    live2d?.setMood?.(mood);
    const gesture = {curious: 'curious_tilt', gentle: 'shy_blush', sleepy: 'goodnight'}[mood];
    if (gesture && mood !== portraitMood) live2d?.playMotion?.(gesture);
    portraitMood = mood;
  }
  const siteMusic = document.querySelector('[data-utility="music"]');
  const weatherNames = window.RoseAtmosphere.weatherNames;
  const weatherModes = Object.keys(weatherNames);
  const movement = window.RoseMovement.create(stage, interact, {
    footstep: () => audio.footstep(),
    getMemory() {
      const today = data.localDate(new Date());
      return {
        fortuneTitle: data.listFortunes().find(card => card.date === today)?.title,
        bookmarkTitle: window.RoseStoryData.listBookmarks()[0]?.title
      };
    }
  });

  function announce(message) {
    if (announcer && message) announcer.textContent = message;
  }

  function resize() {
    if (page.hidden || !page.clientHeight) return;
    const {compact, low, readingSpace, scale} = window.RoseNavigation.fitStage(
      page.clientWidth, page.clientHeight, Boolean(speech || storyAtmosphere), timer.active
    );
    page.classList.toggle('compact', compact);
    page.classList.toggle('low-room', low);
    composition.style.marginBottom = readingSpace + 'px';
    composition.style.width = (1672 * scale) + 'px';
    stage.style.transform = 'scale(' + scale + ')';
    stage.style.setProperty('--room-stage-scale', scale);
  }
  new ResizeObserver(resize).observe(page);
  // On short landscape screens the dialogue height follows its text. Keep
  // the scrollable choices above its actual top edge, including at large zoom.
  const choiceClearance = new ResizeObserver(() => {
    if (!storyAtmosphere || !page.classList.contains('low-room')) return;
    const bottom = composition.getBoundingClientRect().bottom;
    const inset = dialogue.hidden ? 0 : bottom - dialogue.getBoundingClientRect().top + 5;
    composition.style.setProperty('--story-dialogue-clearance', Math.max(0, inset) + 'px');
  });
  choiceClearance.observe(composition);
  choiceClearance.observe(dialogue);

  function syncLayers() {
    dialogue.hidden = !speech;
    page.querySelector('.room-scrim').hidden = !speech;
    const wasHidden = portrait.hidden;
    portrait.hidden = !(timer.active || storyAtmosphere || voicePanelOpen || voiceState === 'connected' || speech?.speaker === '玫瑰之女');
    live2d?.setVisible?.(!portrait.hidden);
    if (active && wasHidden && !portrait.hidden && !timer.active && portraitMood !== 'sleepy') live2d?.playMotion?.('greet');
    movement.setBlocked(Boolean(sheet.open || speech || timer.active || storyAtmosphere || voicePanelOpen));
    if (active) resize();
  }
  function cancelSpeech() {
    if (!voiceSpeaking && !storyAudioSpeaking) live2d?.setSpeaking?.(false);
    clearTimeout(reveal);
    speech = null;
    syncLayers();
  }
  function type() {
    clearTimeout(reveal);
    if (!active || !speech) return;
    const message = speech.lines[0];
    speech.offset = motion.matches ? message.length : Math.min(message.length, speech.offset + 1);
    const ch = message[speech.offset - 1];
    if (speech.speaker === '玫瑰之女' && !storyAudioSpeaking) live2d?.setSpeaking?.(true, ch);
    line.textContent = message.slice(0, speech.offset);
    if (speech.offset < message.length) reveal = setTimeout(type, 32);
    else lineComplete();
  }
  function lineComplete() {
    if (!voiceSpeaking && !storyAudioSpeaking) live2d?.setSpeaking?.(false);
    if (speech?.onRead && speech.lines.length === 1) {
      const ready = speech.onRead;
      speech.onRead = null;
      cue.textContent = ready() || '选择回应 ◆';
    }
  }
  function beginLine() {
    speech.offset = 0;
    cue.textContent = '点击继续 ◆';
    line.textContent = '';
    byId('room-speaker').textContent = speech.speaker;
    announcer.textContent = speech.speaker + '。' + speech.lines[0];
    type();
  }
  function talk(lines, speaker = '玫瑰之女', done = null, onRead = null) {
    closeSheet(false);
    speech = {lines: Array.isArray(lines) ? [...lines] : [lines], speaker, done, onRead, hold: Boolean(onRead), offset: 0};
    syncLayers();
    beginLine();
    if (active) dialogue.focus({preventScroll:true});
  }
  function advance() {
    if (!speech) return;
    if (speech.offset < speech.lines[0].length) {
      if (!voiceSpeaking && !storyAudioSpeaking) live2d?.setSpeaking?.(false);
      clearTimeout(reveal);
      line.textContent = speech.lines[0];
      speech.offset = line.textContent.length;
      lineComplete();
      return;
    }
    if (speech.hold && speech.lines.length === 1) { speech.done(); return; }
    speech.lines.shift();
    if (speech.lines.length) { beginLine(); return; }
    const done = speech.done;
    cancelSpeech();
    if (done) done(); else stage.focus({preventScroll:true});
  }
  function closeSheet(focus = true) {
    sheetSession?.abort();
    sheetSession = null;
    if (sheet.open) sheet.close();
    delete sheet.dataset.storySheet;
    delete sheet.dataset.scene;
    sheetBody.replaceChildren();
    syncLayers();
    if (active && focus) stage.focus({preventScroll:true});
  }
  const subtitles = {
    window: 'Rose Rain Window', bed: 'Velvet Bedchamber', fireplace: 'Fireside Music Box',
    tea: 'Evening Tea Salon', gramophone: 'Brass Gramophone', bookshelf: 'Manor Library',
    storybook: 'The Open Storybook', fortune: 'Rose Fortunes'
  };
  function openSheet(title, scene, furnishing = scene) {
    cancelSpeech();
    closeSheet(false);
    byId('room-sheet-title').textContent = title;
    byId('room-sheet-subtitle').textContent = subtitles[furnishing] || 'Fireside Tales';
    if (scene) sheet.dataset.scene = scene;
    sheetSession = new AbortController();
    sheet.showModal();
    sheetBody.scrollTop = 0;
    syncLayers();
    return sheetSession.signal;
  }
  function paragraph(value, parent = sheetBody) {
    const p = document.createElement('p');
    p.textContent = value;
    parent.append(p);
  }
  function menu(furnishing, title, description, options) {
    openSheet(title, undefined, furnishing);
    if (description) paragraph(description);
    const actions = document.createElement('div');
    actions.className = 'room-actions vertical';
    for (const [label, action] of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = action;
      actions.append(button);
    }
    sheetBody.append(actions);
    actions.firstElementChild.focus({preventScroll:true});
  }
  function fortunes(mode) {
    const signal = openSheet('玫瑰签匣', 'fortune');
    window.RoseFortune.open(sheetBody, {mode, audio, signal});
  }
  function refreshWeather() {
    const button = byId('room-weather');
    const name = weatherNames[movement.weather];
    const next = weatherModes[(weatherModes.indexOf(movement.weather) + 1) % weatherModes.length];
    button.textContent = name;
    button.title = '当前' + name + '，切换到' + weatherNames[next];
    button.setAttribute('aria-label', button.title);
    live2d?.setWeather?.(movement.weather);
    audio.setStorm(movement.weather === 'storm');
  }
  function updateSound() {
    const playingMusic = music && !timer.active;
    audio.setRain?.(rain);
    audio.setStoryRain?.(storyAtmosphere === 'rain');
    audio.setSleep?.(timer.active);
    audio.setMuted?.(timer.active && muted);
    audio.setMusic?.(playingMusic);
    audio.setActive?.(active || timer.active || playingMusic);
    movement.setMusic?.(playingMusic);
    const ambient = byId('room-ambient');
    ambient.title = timer.active ? '助眠环境音' : '雨声';
    ambient.setAttribute('aria-label', ambient.title);
    ambient.setAttribute('aria-pressed', String(timer.active ? !muted : rain));
    byId('room-mute').setAttribute('aria-pressed', String(muted));
    if (siteMusic) {
      siteMusic.classList.toggle('active', playingMusic);
      siteMusic.setAttribute('aria-pressed', String(playingMusic));
    }
  }
  function toggleMusic() {
    music = !music;
    if (music && !timer.active) audio.setActive?.(true);
    audio.unlock?.();
    updateSound();
    const playing = Boolean(music && !timer.active);
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('rose:music-state', { detail: { playing } }));
    }
    return playing;
  }
  function syncSleep() {
    page.classList.toggle('is-sleeping', timer.active);
    byId('room-sleep').hidden = byId('room-wake').hidden = !timer.active;
    movement.setBedside(timer.active);
    setMood(timer.active ? 'sleepy' : 'neutral');
    syncLayers();
    updateSound();
    resize();
  }
  function wake(finished = false) {
    timer.exit();
    timer.save?.();
    clearInterval(clock);
    syncSleep();
    if (finished && !muted) audio.chime();
    talk(finished ? '约好的时间到了。我把床幔掀开一点，等你慢慢醒来。' : '醒了？床边还温着一杯清水。等眼睛适应了灯光，再起来吧。');
  }
  function countdown() {
    if (timer.finishIfDue()) { wake(true); return; }
    const seconds = timer.remaining();
    byId('room-countdown').textContent = seconds === null ? '未设定' :
      Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function startClock() {
    clearInterval(clock);
    countdown();
    if (timer.active) clock = setInterval(countdown, 500);
  }
  function goodnight() {
    timer.enter();
    timer.save?.();
    muted = false;
    page.querySelectorAll('[data-minutes]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    syncSleep();
    startClock();
    talk(['我把灯芯调低了。被角在这里，听着窗外的雨歇一会儿吧。', '今晚的最后一盏灯由我来守。晚安。']);
  }
  function interact(id) {
    if (!active || timer.active) return;
    switch (id) {
      case 'window':
        menu(id, '玫瑰雨窗', '花瓶里有一枝刚剪下的玫瑰，花梗上系着一张小签。', [
          ['摘取今日玫瑰签语', () => fortunes('today')],
          ['倚窗听雨', () => { rain = true; updateSound(); talk(data.rainLine()); }],
          ['翻看玫瑰签匣', () => fortunes('album')]
        ]);
        break;
      case 'gramophone':
        openSheet('黄铜留声机', 'gramophone');
        window.RoseGramophone.open(sheetBody, {
          audio, toggleMusic,
          setVolume(value) {
            byId('room-volume').value = Math.round(value * 100);
            audio.setVolume(value);
          }
        });
        break;
      case 'bed':
        menu(id, '玫瑰帷床', '我刚翻过枕头，靠窗的那一面凉一些。', [
          ['晚安助眠模式', goodnight],
          ['在床上小憩一会儿', () => {
            closeSheet();
            movement.setPose?.('bed');
            announcer.textContent = '玫瑰之女盖好被子，在帷床上小憩。';
          }]
        ]);
        break;
      case 'tea':
        movement.setPose?.('tea');
        window.RoseTea.open(sheetBody, openSheet('炉夜茶歇', 'tea'), audio);
        break;
      case 'fireplace':
        movement.spark();
        audio.crackle();
        menu(id, '炉边八音盒', '新柴在炉膛里轻轻响了一声。', [
          [music ? '停下八音盒' : '转动八音盒的发条', () => { toggleMusic(); closeSheet(); }],
          ['再添一块木柴', () => { closeSheet(); movement.spark(); audio.crackle(); }]
        ]);
        break;
      case 'desk':
      case 'bookshelf':
        story.shelf();
        break;
      case 'fireside-chair':
        story.setup();
        movement.setPose?.('fireside');
        break;
    }
  }

  function stopStoryVoice() {
    storyAudioSpeaking = false;
    window.RoseManorVoice?.stopSpeaking?.();
    if (!voiceSpeaking) live2d?.setSpeaking?.(false);
  }
  function speakStory(text, options = {}) {
    if (!window.RoseManorVoice?.speakText) return Promise.resolve(false);
    audio.unlock?.();
    if (voiceSpeaking) ensureVoiceSession()?.interrupt?.();
    return window.RoseManorVoice.speakText(text, {
      scope: 'sanctuary',
      allowBrowserFallback: true,
      ...options,
      onSpeakingChange(on) {
        storyAudioSpeaking = Boolean(on);
        if (!storyAudioSpeaking && !voiceSpeaking) live2d?.setSpeaking?.(false);
        options.onSpeakingChange?.(storyAudioSpeaking);
      },
      onAmplitude(amp) {
        if (active && !portrait.hidden) {
          live2d?.setSpeaking?.(amp > 0.04, amp > 0.04 ? '啊' : '');
        }
        options.onAmplitude?.(amp);
      }
    });
  }

  const story = window.RoseStory.create({
    closeSheet,
    pageTurn: () => audio.pageTurn(),
    speakStory,
    stopStoryVoice,
    advanceDialogue: advance,
    show(title, scene) {
      const signal = openSheet(title, scene);
      sheet.dataset.storySheet = 'true';
      return {body:sheetBody, signal};
    },
    lighting(atmosphere, mood) {
      storyAtmosphere = atmosphere;
      page.dataset.storyLight = atmosphere;
      setMood(mood);
      updateSound();
      syncLayers();
    },
    narrate(pages, ready, done) { talk(pages, '玫瑰之女', done, ready); },
    leave(focus) {
      stopStoryVoice();
      storyAtmosphere = '';
      delete page.dataset.storyLight;
      setMood('neutral');
      cancelSpeech();
      updateSound();
      if (focus && active) stage.focus({preventScroll:true});
    }
  });
  document.addEventListener('pointerdown', () => page.classList.add('room-pointer-focus'), true);
  document.addEventListener('keydown', () => page.classList.remove('room-pointer-focus'), true);
  composition.addEventListener('pointermove', e => {
    if (active && !portrait.hidden) live2d?.setPointer?.(e.clientX, e.clientY);
  });
  composition.addEventListener('click', e => {
    if (active && !portrait.hidden && !sheet.open &&
        !e.target.closest('#room-dialogue, #story-theater, #room-tools, #room-sleep, button, a, input, summary')) {
      live2d?.handleTap?.(e.clientX, e.clientY);
    }
  });
  dialogue.onclick = advance;
  byId('room-sheet-close').onclick = () => closeSheet();
  sheet.addEventListener('cancel', event => { event.preventDefault(); closeSheet(); });
  byId('room-fortunes').onclick = () => fortunes('album');
  byId('room-weather').onclick = () => {
    movement.setWeather(weatherModes[(weatherModes.indexOf(movement.weather) + 1) % weatherModes.length]);
    refreshWeather();
  };
  refreshWeather();
  byId('room-hints').onclick = event => {
    hints = !hints;
    movement.setHints(hints);
    event.currentTarget.setAttribute('aria-pressed', String(hints));
  };
  byId('room-ambient').onclick = () => {
    if (timer.active) muted = !muted; else rain = !rain;
    updateSound();
  };
  byId('room-wake').onclick = () => wake();
  byId('room-mute').onclick = () => { muted = !muted; updateSound(); };
  byId('room-volume').oninput = event => audio.setVolume(Number(event.target.value) / 100);
  audio.setVolume(Number(byId('room-volume').value) / 100);
  for (const button of page.querySelectorAll('[data-minutes]')) {
    button.onclick = () => {
      if (!timer.start(Number(button.dataset.minutes))) return;
      timer.save?.();
      page.querySelectorAll('[data-minutes]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      countdown();
    };
  }
  page.addEventListener('click', audio.unlock, {capture:true});
  document.addEventListener('keydown', event => {
    if (!active || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (page.contains(event.target) || event.target === document.body || event.target === byId('workspace')) audio.unlock();
    if (sheet.open) return;
    const inField = Boolean(event.target?.closest?.('input, textarea, select, [contenteditable="true"]'));
    if (event.key === 'Escape' && voicePanelOpen) {
      event.preventDefault();
      setVoicePanelOpen(false);
      stage.focus({preventScroll:true});
    } else if (event.key === 'Escape' && story.active) {
      event.preventDefault();
      story.exit();
    } else if (event.key === 'Escape' && speech) {
      event.preventDefault();
      cancelSpeech();
      stage.focus({preventScroll:true});
    } else if (event.key === 'Escape' && timer.active) {
      event.preventDefault();
      wake();
    } else if (!inField && event.code === 'Space' && speech &&
      (event.target === dialogue || !event.target.closest('button, a, input, textarea, select, summary, [contenteditable="true"]'))) {
      event.preventDefault();
      if (!event.repeat) advance();
    }
  });

  const voiceBtn = byId('room-voice');
  const voicePanel = byId('room-voice-panel');
  const voiceCloseBtn = byId('room-voice-close');
  const voiceDot = byId('room-voice-dot');
  const voiceStatusEl = byId('room-voice-status');
  const voiceMemPill = byId('room-voice-mem-pill');
  const voiceConnectBtn = byId('room-voice-connect');
  const voiceMicBtn = byId('room-voice-mic');
  const voiceStopBtn = byId('room-voice-stop');
  const voiceMeter = byId('room-voice-meter');
  const voiceToggleMemBtn = byId('room-voice-toggle-mem');
  const voiceToggleActBtn = byId('room-voice-toggle-act');
  const voiceFactsEl = byId('room-voice-facts');
  const voiceSummaryEl = byId('room-voice-summary');
  const voiceMemBadge = byId('room-voice-mem-badge');
  const voiceArchiveBtn = byId('room-voice-archive');
  const voiceClearBtn = byId('room-voice-clear');
  const voiceFeedEl = byId('room-voice-feed');
  const voiceForm = byId('room-voice-form');
  const voiceInput = byId('room-voice-input');

  const MOOD_LABELS_ROOM = { neutral: '平静', gentle: '温柔', curious: '好奇', sleepy: '微倦' };

  function getRoomStateSnapshot() {
    return {
      weather: movement.weather,
      weatherName: weatherNames[movement.weather] || movement.weather,
      music: Boolean(music && !timer.active),
      rain: Boolean(rain),
      sleeping: Boolean(timer.active),
      mood: portraitMood,
    };
  }

  function getRoomStateSummary() {
    const s = getRoomStateSnapshot();
    return `私房现况：窗外「${s.weatherName}」，留声机音乐${s.music ? '正在播放' : '暂停'}，雨声${s.rain ? '已开' : '已关'}，助眠模式${s.sleeping ? '开启中' : '未开启'}，神态「${MOOD_LABELS_ROOM[s.mood] || s.mood}」。`;
  }

  function updateVoiceMeter(level, mode = 'voice') {
    if (!voiceMeter) return;
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));
    voiceMeter.dataset.mode = clamped > 0.04 ? mode : 'idle';
    const bars = voiceMeter.children;
    const weights = [0.55, 0.85, 1.0, 0.78, 0.48];
    for (let i = 0; i < bars.length; i++) {
      bars[i].style.height = `${Math.round(4 + clamped * 16 * weights[i])}px`;
    }
  }

  async function executeVoiceAction(call) {
    const name = call?.name;
    const args = call?.args || {};

    if (name === 'sanctuary_weather') {
      let target = args.weather || 'next';
      if (target === 'next' || !weatherNames[target]) {
        target = weatherModes[(weatherModes.indexOf(movement.weather) + 1) % weatherModes.length];
      }
      movement.setWeather(target);
      refreshWeather();
      try { window.RoseAtmosphere?.writeWeather?.(window.localStorage, target); } catch {}
      return { ok: true, label: `切换天气 · ${weatherNames[target]}`, detail: `窗外已切换为${weatherNames[target]}`, state: getRoomStateSnapshot() };
    }

    if (name === 'sanctuary_music') {
      const mode = args.mode || 'toggle';
      audio.unlock?.();
      if (mode === 'on') music = true;
      else if (mode === 'off') music = false;
      else music = !music;
      if (music && !timer.active) audio.setActive?.(true);
      updateSound();
      const label = music && !timer.active ? '播放留声机音乐' : '暂停留声机音乐';
      return { ok: true, label, detail: label, state: getRoomStateSnapshot() };
    }

    if (name === 'sanctuary_rain_sound') {
      const mode = args.mode || 'toggle';
      audio.unlock?.();
      if (mode === 'on') rain = true;
      else if (mode === 'off') rain = false;
      else rain = !rain;
      updateSound();
      const label = rain ? '开启窗外雨声' : '关闭窗外雨声';
      return { ok: true, label, detail: label, state: getRoomStateSnapshot() };
    }

    if (name === 'sanctuary_sleep') {
      const mode = args.mode || 'sleep';
      audio.unlock?.();
      if (mode === 'wake') {
        if (timer.active) wake(false);
        return { ok: true, label: '退出晚安助眠', detail: '已轻声唤醒并掀开床幔', state: getRoomStateSnapshot() };
      }
      if (story.active) {
        return { ok: false, label: '晚安助眠', detail: '请先合上书卷再进入晚安助眠。' };
      }
      closeSheet(false);
      if (!timer.active) {
        timer.enter();
        muted = false;
        syncSleep();
        startClock();
      }
      const mins = Number(args.minutes);
      if ([15, 30, 45].includes(mins)) {
        timer.start(mins);
        timer.save?.();
        page.querySelectorAll('[data-minutes]').forEach(btn => {
          btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutes) === mins));
        });
        countdown();
        return { ok: true, label: `晚安助眠 · ${mins} 分钟`, detail: `已调暗炉灯并定时 ${mins} 分钟`, state: getRoomStateSnapshot() };
      }
      timer.save?.();
      page.querySelectorAll('[data-minutes]').forEach(btn => btn.setAttribute('aria-pressed', 'false'));
      return { ok: true, label: '开启晚安助眠', detail: '已调暗炉灯进入晚安助眠模式', state: getRoomStateSnapshot() };
    }

    if (name === 'sanctuary_prop') {
      const prop = args.prop || 'fireplace';
      if (!active || timer.active || story.active) {
        return { ok: false, label: '私房物件互动', detail: '当前处于助眠或剧场状态，请先醒来或合上书卷。' };
      }
      audio.unlock?.();
      if (prop === 'fireplace') {
        movement.spark();
        audio.crackle();
        return { ok: true, label: '壁炉添柴', detail: '壁炉火星轻轻跃起', state: getRoomStateSnapshot() };
      }
      if (prop === 'fortune') {
        fortunes('today');
        return { ok: true, label: '抽取今日玫瑰签', detail: '已展开今日玫瑰签匣', state: getRoomStateSnapshot() };
      }
      if (prop === 'tea') {
        interact('tea');
        return { ok: true, label: '准备炉夜茶歇', detail: '已打开炉夜茶歇席', state: getRoomStateSnapshot() };
      }
      if (prop === 'gramophone') {
        interact('gramophone');
        return { ok: true, label: '查看黄铜留声机', detail: '已打开留声机面板', state: getRoomStateSnapshot() };
      }
      if (prop === 'bookshelf') {
        story.shelf();
        return { ok: true, label: '翻开庄园书架', detail: '已展开炉边夜话书架', state: getRoomStateSnapshot() };
      }
      if (prop === 'bed') {
        movement.setPose?.('bed');
        announce('玫瑰之女盖好被子，在帷床上小憩。');
        return { ok: true, label: '帷床小憩', detail: '玫瑰之女在帷床边稍作歇息', state: getRoomStateSnapshot() };
      }
    }

    if (name === 'sanctuary_mood') {
      const target = MOOD_LABELS_ROOM[args.mood] ? args.mood : 'neutral';
      setMood(target);
      return { ok: true, label: `切换神态 · ${MOOD_LABELS_ROOM[target]}`, detail: `立绘神态已切至${MOOD_LABELS_ROOM[target]}`, state: getRoomStateSnapshot() };
    }

    return { ok: false, label: name || '未知动作', detail: '未识别的私房指令' };
  }

  let voiceSession = null;
  function ensureVoiceSession() {
    if (voiceSession || !window.RoseManorVoice) return voiceSession;
    voiceSession = window.RoseManorVoice.createSession({
      scope: 'sanctuary',
      systemInstruction: '你是玫瑰庄园私房中的玫瑰之女，炉火正暖、窗外细雨微凉。你可以随对话自然切换窗外天气、开关留声机或雨声、添柴、抽签或开启晚安助眠。请用温柔、克制而亲近的中文与访客实时语音交谈。',
      getRoomState: getRoomStateSnapshot,
      getRoomStateSummary,
      onAction: executeVoiceAction,
      onStateChange(next, detail) {
        voiceState = next;
        voiceStatusDetail = detail || '';
        syncVoiceUI(detail);
        syncLayers();
      },
      onMicChange(on) {
        voiceMicActive = Boolean(on);
        syncVoiceUI();
      },
      onMicLevel(level) {
        if (!voiceSpeaking) updateVoiceMeter(level, 'mic');
      },
      onAmplitude(amp) {
        live2d?.setSpeaking?.(amp > 0.04, amp > 0.04 ? '啊' : '');
        updateVoiceMeter(amp, 'voice');
      },
      onSpeakingChange(speaking) {
        voiceSpeaking = Boolean(speaking);
        if (!voiceSpeaking) {
          live2d?.setSpeaking?.(false);
          updateVoiceMeter(0, 'voice');
        }
        syncVoiceUI();
      },
      onUserTranscript(text, meta = {}) {
        voiceInterimUser = meta.final ? '' : (text || '');
        renderVoiceMemory();
      },
      onTranscript(text, meta = {}) {
        voiceInterimModel = meta.final ? '' : (text || '');
        if (active && text && meta.final && !voicePanelOpen) {
          if (!story.active && !sheet.open && !timer.active) talk(text);
          else announce(text);
        }
        renderVoiceMemory();
      },
      onActionExecuted() {
        renderVoiceMemory();
      },
      onMemoryChange() {
        renderVoiceMemory();
      },
      onError(err) {
        if (active && err?.message) {
          voiceStatusDetail = err.message;
          announce(err.message);
          syncVoiceUI(err.message);
        }
      },
    });
    window.RoseManorVoice.subscribe(() => syncVoiceUI());
    return voiceSession;
  }

  function createRoomFeedNode(turn) {
    if (turn.role === 'action') {
      const chip = document.createElement('div');
      chip.className = 'room-voice-action-chip';
      const mark = document.createElement('span');
      mark.textContent = '✦';
      const label = document.createElement('strong');
      label.textContent = turn.actionLabel || '私房联动';
      const desc = document.createElement('em');
      desc.textContent = turn.text && turn.text !== turn.actionLabel ? turn.text : '已执行';
      chip.append(mark, label, desc);
      return chip;
    }
    const row = document.createElement('div');
    row.className = `room-voice-msg room-voice-msg--${turn.role}${turn.interim ? ' is-interim' : ''}`;
    const roleEl = document.createElement('span');
    roleEl.className = 'room-voice-msg-role';
    roleEl.textContent = turn.role === 'user' ? '访客' : '玫瑰之女';
    const body = document.createElement('p');
    body.className = 'room-voice-msg-text';
    body.textContent = turn.text;
    row.append(roleEl, body);
    return row;
  }

  function renderVoiceMemory() {
    if (!voiceFeedEl || typeof document.createElement !== 'function') return;
    const mem = window.RoseManorVoice?.getMemory?.('sanctuary') || { turns: [], facts: [], summary: '', totalTurns: 0 };
    if (voiceMemPill) voiceMemPill.textContent = `记忆 ${mem.totalTurns || 0}`;
    if (voiceMemBadge) {
      voiceMemBadge.textContent = mem.summary
        ? `已凝练前情 · 共 ${mem.totalTurns} 条`
        : (mem.totalTurns ? `近期 ${mem.turns.length} 条上下文` : '跨刷新自动续接');
    }
    if (voiceSummaryEl) {
      voiceSummaryEl.textContent = mem.summary || '尚无较早对话摘要。交谈超过 24 句后会自动凝练前情提要并注入后续对话。';
    }
    if (voiceFactsEl && typeof voiceFactsEl.replaceChildren === 'function') {
      const factNodes = [];
      for (const fact of mem.facts) {
        const chip = document.createElement('span');
        chip.className = 'room-voice-fact';
        chip.textContent = fact;
        factNodes.push(chip);
      }
      voiceFactsEl.replaceChildren(...factNodes);
    }

    const nodes = [];
    if (!mem.turns.length && !voiceInterimUser && !voiceInterimModel) {
      const empty = document.createElement('div');
      empty.className = 'room-voice-empty';
      empty.textContent = '壁炉正暖。开口说话或输入指令，试试让她换窗外天气、放留声机、抽今日玫瑰签或开启晚安助眠。';
      nodes.push(empty);
    } else {
      for (const turn of mem.turns) nodes.push(createRoomFeedNode(turn));
      if (voiceInterimUser) nodes.push(createRoomFeedNode({ role: 'user', text: voiceInterimUser, interim: true }));
      if (voiceInterimModel) nodes.push(createRoomFeedNode({ role: 'assistant', text: voiceInterimModel, interim: true }));
    }
    voiceFeedEl.replaceChildren?.(...nodes);
    voiceFeedEl.scrollTop = voiceFeedEl.scrollHeight;
  }

  function getVoiceStatus() {
    const avail = window.RoseManorVoice?.getScopeAvailability?.('sanctuary') || { ready: false, enabled: false };
    const mem = window.RoseManorVoice?.getMemory?.('sanctuary') || { totalTurns: 0, turns: [] };
    return {
      state: voiceState,
      micActive: voiceMicActive,
      speaking: voiceSpeaking,
      panelOpen: voicePanelOpen,
      memoryTurns: mem.totalTurns || 0,
      ...avail,
    };
  }

  function syncVoiceUI(detail = '') {
    const status = getVoiceStatus();
    const isLive = status.state === 'connected' || status.state === 'connecting';
    const isPtt = status.vadMode === 'push-to-talk';

    if (voiceBtn) {
      voiceBtn.setAttribute('aria-pressed', String(voicePanelOpen || isLive));
      voiceBtn.classList.toggle('active', voicePanelOpen || isLive);
      voiceBtn.title = detail ? `实时语音 · ${detail}` : '实时语音对话 · Voice';
    }
    if (voiceDot) {
      voiceDot.dataset.state = voiceSpeaking ? 'speaking' : status.state;
    }
    if (voiceStatusEl) {
      if (detail || voiceStatusDetail) {
        voiceStatusEl.textContent = detail || voiceStatusDetail;
      } else if (status.state === 'connected') {
        voiceStatusEl.textContent = `${status.model} · ${voiceMicActive ? '麦克风收音中' : '文本 / 语音就绪'}`;
      } else if (status.ready) {
        voiceStatusEl.textContent = `就绪 · ${status.model} (${isPtt ? '按键说话' : '自动 VAD'})`;
      } else {
        voiceStatusEl.textContent = status.reason || '前往 Settings 配置语音或切换离线模式';
      }
      voiceStatusEl.title = voiceStatusEl.textContent;
    }
    if (voiceConnectBtn) {
      voiceConnectBtn.classList.toggle('is-active', isLive);
      voiceConnectBtn.setAttribute('aria-pressed', String(isLive));
      voiceConnectBtn.textContent = status.state === 'connecting'
        ? '连线中…'
        : (status.state === 'connected' ? '断开连线' : (status.ready ? '开启语音' : '待配置'));
    }
    if (voiceMicBtn) {
      voiceMicBtn.disabled = status.state !== 'connected';
      voiceMicBtn.classList.toggle('is-active', voiceMicActive);
      voiceMicBtn.setAttribute('aria-pressed', String(voiceMicActive));
      voiceMicBtn.textContent = isPtt ? '按住说话' : (voiceMicActive ? '静音闭麦' : '开启麦克风');
    }
    if (voiceStopBtn) {
      voiceStopBtn.hidden = !voiceSpeaking;
    }
    if (voiceToggleMemBtn) {
      const memOn = status.enableMemory !== false;
      voiceToggleMemBtn.classList.toggle('is-active', memOn);
      voiceToggleMemBtn.setAttribute('aria-pressed', String(memOn));
      voiceToggleMemBtn.textContent = `长记忆：${memOn ? '开' : '关'}`;
    }
    if (voiceToggleActBtn) {
      const actOn = status.enableActionDirectives !== false;
      voiceToggleActBtn.classList.toggle('is-active', actOn);
      voiceToggleActBtn.setAttribute('aria-pressed', String(actOn));
      voiceToggleActBtn.textContent = `动作联动：${actOn ? '开' : '关'}`;
    }
  }

  function setVoicePanelOpen(open) {
    voicePanelOpen = Boolean(open);
    if (voicePanel) voicePanel.hidden = !voicePanelOpen;
    if (voicePanelOpen) {
      stopStoryVoice();
      ensureVoiceSession();
      if (story.active) {
        if (speech && speech.lines?.length) {
          if (!voiceSpeaking && !storyAudioSpeaking) live2d?.setSpeaking?.(false);
          clearTimeout(reveal);
          while (speech.lines.length > 1) speech.lines.shift();
          line.textContent = speech.lines[0];
          speech.offset = line.textContent.length;
          lineComplete();
        }
      } else {
        cancelSpeech();
      }
      renderVoiceMemory();
    }
    syncVoiceUI();
    syncLayers();
  }

  async function toggleVoiceSession() {
    const session = ensureVoiceSession();
    if (!session || !window.RoseManorVoice) return false;
    const snap = session.getState();
    if (snap.state === 'connected' || snap.state === 'connecting') {
      session.disconnect();
      announce('已断开私房实时语音连线');
      return false;
    }
    if (!snap.availability.ready) {
      setVoicePanelOpen(true);
      announce(snap.availability.reason || '请先前往 Settings 页面配置实时语音接口并启用 Sanctuary。');
      return false;
    }
    setVoicePanelOpen(true);
    const ok = await session.connect();
    const cfg = window.RoseManorVoice.getConfig();
    if (ok && (cfg.provider === 'gemini-live' || cfg.provider === 'openai-realtime') && cfg.vadMode !== 'push-to-talk') {
      await session.startMic();
    }
    return ok;
  }

  async function sendVoiceText(text) {
    const session = ensureVoiceSession();
    const clean = String(text || '').trim();
    if (!session || !clean) return false;
    const status = getVoiceStatus();
    if (!status.ready) {
      voiceStatusDetail = status.reason || '请先前往 Settings 启用或配置语音接口（支持浏览器本地离线语音）。';
      syncVoiceUI(voiceStatusDetail);
      return false;
    }
    return session.sendText(clean);
  }

  if (voiceBtn) {
    voiceBtn.addEventListener('click', () => {
      audio.unlock();
      setVoicePanelOpen(!voicePanelOpen);
    });
  }
  voiceCloseBtn?.addEventListener('click', () => setVoicePanelOpen(false));
  voiceConnectBtn?.addEventListener('click', () => {
    audio.unlock();
    toggleVoiceSession();
  });
  voiceMicBtn?.addEventListener('pointerdown', () => {
    if (getVoiceStatus().vadMode === 'push-to-talk') ensureVoiceSession()?.startPushToTalk();
  });
  const endRoomPtt = () => {
    if (getVoiceStatus().vadMode === 'push-to-talk') ensureVoiceSession()?.stopPushToTalk();
  };
  voiceMicBtn?.addEventListener('pointerup', endRoomPtt);
  voiceMicBtn?.addEventListener('pointerleave', endRoomPtt);
  voiceMicBtn?.addEventListener('click', async () => {
    if (getVoiceStatus().vadMode === 'push-to-talk') return;
    const session = ensureVoiceSession();
    if (!session) return;
    if (voiceMicActive) session.stopMic();
    else await session.startMic();
  });
  voiceStopBtn?.addEventListener('click', () => ensureVoiceSession()?.interrupt());
  voiceToggleMemBtn?.addEventListener('click', () => {
    const cur = window.RoseManorVoice?.getConfig?.();
    if (!cur) return;
    window.RoseManorVoice.saveConfig({ enableMemory: !cur.enableMemory });
    syncVoiceUI();
  });
  voiceToggleActBtn?.addEventListener('click', () => {
    const cur = window.RoseManorVoice?.getConfig?.();
    if (!cur) return;
    window.RoseManorVoice.saveConfig({ enableActionDirectives: !cur.enableActionDirectives });
    syncVoiceUI();
  });
  voiceArchiveBtn?.addEventListener('click', async () => {
    const digest = ensureVoiceSession()?.exportMemoryDigest?.();
    if (!digest || !data?.saveChroniclePost) return;
    try {
      await data.saveChroniclePost(digest);
      voiceStatusDetail = '本次私房语音对话已收入《书卷手记》';
      syncVoiceUI(voiceStatusDetail);
      announce(voiceStatusDetail);
    } catch (err) {
      voiceStatusDetail = err?.message || '归档手记失败';
      syncVoiceUI(voiceStatusDetail);
    }
  });
  voiceClearBtn?.addEventListener('click', () => {
    if (!voiceClearArmed) {
      voiceClearArmed = true;
      voiceClearBtn.textContent = '再点一次确认清空';
      clearTimeout(voiceClearTimer);
      voiceClearTimer = setTimeout(() => {
        voiceClearArmed = false;
        voiceClearBtn.textContent = '清空本室记忆';
      }, 3500);
      return;
    }
    clearTimeout(voiceClearTimer);
    voiceClearArmed = false;
    voiceClearBtn.textContent = '清空本室记忆';
    ensureVoiceSession()?.clearMemory();
    voiceInterimUser = '';
    voiceInterimModel = '';
    renderVoiceMemory();
    announce('已清空私房长对话记忆');
  });
  voicePanel?.querySelectorAll('[data-room-voice-prompt]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock();
      sendVoiceText(btn.dataset.roomVoicePrompt);
    });
  });
  voiceForm?.addEventListener('submit', async e => {
    e.preventDefault();
    const text = voiceInput?.value?.trim();
    if (!text) return;
    voiceInput.value = '';
    audio.unlock();
    await sendVoiceText(text);
  });

  ensureVoiceSession();
  if (timer.restore?.()) {
    muted = false;
    if (timer.minutes) {
      page.querySelectorAll('[data-minutes]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutes) === timer.minutes));
      });
    }
    syncSleep();
    startClock();
  }
  syncVoiceUI();
  renderVoiceMemory();

  window.PaperRoomSanctuary = {
    toggleMusic,
    toggleVoiceSession,
    setVoicePanelOpen,
    sendVoiceText,
    executeVoiceAction,
    getVoiceStatus,
    openGramophone() {
      if (active) interact('gramophone');
    },
    getAudioState() {
      return {
        ...(audio.state || { track: 'rain', playing: false, vinylCrackle: false, volume: 0.55 }),
        activeMusic: music && !timer.active
      };
    },
    setMasterVolume(value) {
      if (!Number.isFinite(value)) return;
      const clamped = Math.min(1, Math.max(0, value));
      byId('room-volume').value = Math.round(clamped * 100);
      audio.setVolume(clamped);
    },
    setActive(value) {
      if (!value && page.hidden && story.active) story.exit(false);
      if (!value && page.hidden && sheet.open) closeSheet(false);
      if (active === value) return;
      active = value;
      page.classList.toggle('is-paused', !active);
      live2d?.setActive?.(active);
      movement.setActive(active);
      audio.setActive(active || timer.active || (music && !timer.active));
      if (!active) {
        stopStoryVoice();
        voiceSession?.disconnect?.();
        if (voicePanelOpen) setVoicePanelOpen(false);
        if (!timer.active) clearInterval(clock);
        live2d?.setSpeaking?.(false);
        clearTimeout(reveal);
        return;
      }
      try {
        const sharedWeather = window.RoseAtmosphere.readWeather(window.localStorage);
        if (sharedWeather && sharedWeather !== movement.weather) {
          movement.setWeather(sharedWeather);
          refreshWeather();
        }
      } catch { /* Ignore storage errors in restricted environments. */ }
      syncVoiceUI();
      renderVoiceMemory();
      resize();
      if (!visited) {
        visited = true;
        talk('外面的雨又密了一些。壁炉里的火还暖着，\n如果你不急着离开，要不要在这里坐一会儿，听一段新的故事？');
      } else if (speech) type();
      if (timer.active) startClock();
    }
  };
})();
