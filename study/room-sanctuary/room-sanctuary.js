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
  const audio = window.RoseRoomAudio.create();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const live2d = window.RoseLive2DPortrait?.create?.(portrait, {
    baseUrl: window.RoseCharacterPack?.live2dBase?.(false) || 'assets/character-restricted/live2d/',
    reducedMotion: motion
  });
  let portraitMood = 'neutral', darkPersona = false;
  function setMood(mood) {
    setFallbackMood(mood);
    live2d?.setMood?.(mood);
    const gesture = darkPersona
      ? {curious: 'cold_stare', gentle: 'cold_stare', sleepy: 'goodnight'}[mood]
      : {curious: 'curious_tilt', gentle: 'shy_blush', sleepy: 'goodnight'}[mood];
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
  let active = false, visited = false, hints = false, rain = false, music = false, muted = false;
  let speech = null, reveal = 0, clock = 0, sheetSession = null;
  let storyAtmosphere = '';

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
    portrait.hidden = !(timer.active || storyAtmosphere || speech?.speaker === '玫瑰之女');
    live2d?.setVisible?.(!portrait.hidden);
    if (active && wasHidden && !portrait.hidden && !timer.active && portraitMood !== 'sleepy') live2d?.playMotion?.('greet');
    movement.setBlocked(Boolean(sheet.open || speech || timer.active || storyAtmosphere));
    if (active) resize();
  }
  function cancelSpeech() {
    live2d?.setSpeaking?.(false);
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
    if (speech.speaker === '玫瑰之女') live2d?.setSpeaking?.(true, ch);
    line.textContent = message.slice(0, speech.offset);
    if (speech.offset < message.length) reveal = setTimeout(type, 32);
    else lineComplete();
  }
  function lineComplete() {
    live2d?.setSpeaking?.(false);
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
      live2d?.setSpeaking?.(false);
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
    storybook: 'The Open Storybook', vanity: 'Candlelit Vanity', fortune: 'Rose Fortunes',
    wardrobe: 'Carved Wardrobe'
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
  function wearWardrobe(state) {
    darkPersona = state?.equipped === 'midnight_thorn';
    page.dataset.garment = state?.equipped || '';
    page.dataset.persona = darkPersona ? 'dark' : 'default';
    page.dataset.accessories = (state?.accessories || []).join(' ');
    setFallbackMood.setTheme?.(darkPersona ? 'dark' : 'default');
    live2d?.setBaseUrl?.(window.RoseCharacterPack?.live2dBase?.(darkPersona)
      || (darkPersona ? 'assets/character-restricted/live2d_dark/' : 'assets/character-restricted/live2d/'));
    movement.setWardrobe(state);
  }
  function openWardrobe(side) {
    const signal = openSheet('雕花玫瑰衣橱', 'wardrobe');
    window.RoseWardrobe.open(sheetBody, signal, {side, mood: data.readVanity().mood, onEquip: wearWardrobe});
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
    audio.setActive?.(active || playingMusic);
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
    return music && !timer.active;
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
    clearInterval(clock);
    syncSleep();
    if (finished && !muted) audio.chime();
    if (darkPersona) {
      talk(finished
        ? '时间到了。睁开眼——我给了你休息的宽限，现在该清醒了。'
        : '醒了就自己起身。桌上的水我没替你温，冷一点正好醒神。');
      return;
    }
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
    if (active && timer.active) clock = setInterval(countdown, 500);
  }
  function goodnight() {
    timer.enter();
    muted = false;
    page.querySelectorAll('[data-minutes]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    syncSleep();
    startClock();
    talk(darkPersona
      ? ['灯已经熄了。要睡就老实闭眼，别发出多余的声音。', '这间屋子的夜归我守着，不会放任何东西进来打扰你。']
      : ['我把灯芯调低了。被角在这里，听着窗外的雨歇一会儿吧。', '今晚的最后一盏灯由我来守。晚安。']);
  }
  function interact(id) {
    if (!active || timer.active) return;
    switch (id) {
      case 'window':
        menu(id, '玫瑰雨窗', darkPersona
          ? '窗台上的蓝玫瑰带着露水。别碰刺，选你想做的事。'
          : '花瓶里有一枝刚剪下的玫瑰，花梗上系着一张小签。', [
          ['摘取今日玫瑰签语', () => fortunes('today')],
          ['倚窗听雨', () => { rain = true; updateSound(); talk(darkPersona && data.darkRainLine ? data.darkRainLine() : data.rainLine()); }],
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
        menu(id, '玫瑰帷床', darkPersona
          ? '帷幔已经拉严了。决定好是休息，还是继续站着。'
          : '我刚翻过枕头，靠窗的那一面凉一些。', [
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
        menu(id, '炉边八音盒', darkPersona
          ? '火星太喧闹了。八音盒要开要停，你来定。'
          : '新柴在炉膛里轻轻响了一声。', [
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
      case 'vanity':
        window.RoseVanity.open(sheetBody, openSheet('烛光梳妆镜台', 'vanity'), {
          audio, onScentChange: scent => movement.setScent(scent),
          onOpenWardrobe: () => openWardrobe('west')
        });
        break;
      case 'wardrobe-east':
      case 'wardrobe-west':
        openWardrobe(id === 'wardrobe-east' ? 'east' : 'west');
        break;
    }
  }

  const story = window.RoseStory.create({
    closeSheet,
    pageTurn: () => audio.pageTurn(),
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
  movement.setScent(data.readVanity().scent);
  wearWardrobe(data.readWardrobe());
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
      page.querySelectorAll('[data-minutes]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      countdown();
    };
  }
  page.addEventListener('click', audio.unlock, {capture:true});
  document.addEventListener('keydown', event => {
    if (!active || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (page.contains(event.target) || event.target === document.body || event.target === byId('workspace')) audio.unlock();
    if (sheet.open) return;
    if (event.key === 'Escape' && story.active) {
      event.preventDefault();
      story.exit();
    } else if (event.key === 'Escape' && speech) {
      event.preventDefault();
      cancelSpeech();
      stage.focus({preventScroll:true});
    } else if (event.key === 'Escape' && timer.active) {
      event.preventDefault();
      wake();
    } else if (event.code === 'Space' && speech &&
      (event.target === dialogue || !event.target.closest('button, a, input, textarea, select, summary, [contenteditable="true"]'))) {
      event.preventDefault();
      if (!event.repeat) advance();
    }
  });
  window.PaperRoomSanctuary = {
    toggleMusic,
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
      audio.setActive(active || (music && !timer.active));
      if (!active) {
        clearInterval(clock);
        live2d?.setSpeaking?.(false);
        clearTimeout(reveal);
        return;
      }
      resize();
      if (!visited) {
        visited = true;
        talk(darkPersona
          ? '雨声吵得人心烦。既然推门进来了，就站定说话——\n今夜的时间归我支配，别浪费在无谓的寒暄上。'
          : '外面的雨又密了一些。壁炉里的火还暖着，\n如果你不急着离开，要不要在这里坐一会儿，听一段新的故事？');
      } else if (speech) type();
      if (timer.active) startClock();
    }
  };
})();
