(() => {
  'use strict';

  const tracks = [
    {
      id: 'rain',
      title: '黑玫瑰葬礼华尔兹',
      description: 'F 小调 · 雨夜葬礼圆舞曲',
      cover: 'vinyl_cover_rain.webp',
      src: 'assets/room/audio/black_rose_funeral_waltz.mp3'
    },
    {
      id: 'hearth',
      title: '发条八音盒圆舞曲',
      description: 'E 小调 · 炉边发条八音盒',
      cover: 'vinyl_cover_hearth.webp',
      src: 'assets/room/audio/clockwork_musicbox_waltz.mp3'
    },
    {
      id: 'moon',
      title: '玻璃罩残响华尔兹',
      description: 'C 小调 · 玻璃罩残响曲',
      cover: 'vinyl_cover_moon.webp',
      src: 'assets/room/audio/glass_dome_echo_waltz.mp3'
    },
    {
      id: 'rose',
      title: '表世界假面圆舞曲',
      description: 'D 小调 · 沙龙假面圆舞曲',
      cover: 'vinyl_cover_rose.webp',
      src: 'assets/room/audio/surface_masquerade_waltz.mp3'
    }
  ];
  const storageKey = 'rose_requiem_room_v1/gramophone';
  const frequency = note => 440 * 2 ** ((note - 69) / 12);

  function create(options = {}) {
    const { onPlaybackError } = options || {};
    let context, master, noise, rainLoop, surfaceLoop, surfaceNoise;
    const AudioPlayer = typeof window.Audio === 'function'
      ? window.Audio
      : typeof Audio === 'function'
        ? Audio
        : null;
    const player = AudioPlayer ? new AudioPlayer() : null;
    if (player) {
      player.loop = true;
      player.preload = 'none';
    }
    let loadedSrc = '';
    let active = false, rain = false, sleep = false, music = false, muted = false, volume = 0.55;
    let storyRain = false, storm = false, vinylCrackle = false, track = tracks[0];
    let ticker = null, nextEmber = 0;

    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey));
      track = tracks.find(item => item.id === saved?.track) || track;
      vinylCrackle = saved?.vinylCrackle === true;
    } catch { /* Storage may be unavailable in private browsing. */ }

    function saveRecord() {
      try { window.localStorage.setItem(storageKey, JSON.stringify({track: track.id, vinylCrackle})); }
      catch { /* Playback can continue without storage. */ }
    }

    function gainTo(node, value, time = 0.09) {
      node.gain.setTargetAtTime(value, context.currentTime, time);
    }

    function syncPlayerVolume() {
      if (!player) return;
      player.muted = muted;
      player.volume = muted ? 0 : volume;
    }

    function loadTrack(resetTime = false) {
      if (!player) return;
      if (loadedSrc !== track.src) {
        loadedSrc = track.src;
        player.src = track.src;
        resetTime = false;
      }
      if (resetTime) {
        try { player.currentTime = 0; } catch { /* Ignore unseekable media state. */ }
      }
    }

    function syncPlayback() {
      if (!player) return;
      syncPlayerVolume();
      if (active && music) {
        loadTrack(false);
        if (player.paused !== false) {
          try {
            const pending = player.play?.();
            if (pending && typeof pending.catch === 'function') {
              pending.catch(err => {
                if (err?.name !== 'AbortError') onPlaybackError?.(err);
              });
            }
          } catch (err) {
            onPlaybackError?.(err);
          }
        }
      } else {
        player.pause?.();
      }
    }

    function noiseBuffer() {
      const length = Math.round(context.sampleRate * 4);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + 0.025 * white) / 1.025;
        samples[i] = brown * 3.6 + white * 0.06;
      }
      return buffer;
    }

    function newNoise(type, cutoff, buffer = noise) {
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      filter.type = type;
      filter.frequency.value = cutoff;
      source.connect(filter).connect(gain).connect(master);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
      return {source, gain};
    }

    function setRainLayer() {
      if (!context) return;
      if (rain || sleep) {
        if (!rainLoop) {
          rainLoop = newNoise('lowpass', 2200);
          rainLoop.gain.gain.value = 0;
          rainLoop.source.loop = true;
          rainLoop.source.start();
        }
        gainTo(rainLoop.gain, sleep ? 0.17 : storm ? 0.35 : storyRain ? 0.30 : 0.24, 0.25);
      } else if (rainLoop) {
        gainTo(rainLoop.gain, 0);
        rainLoop.source.stop(context.currentTime + 0.65);
        rainLoop = null;
      }
    }

    function updateSurface() {
      if (!context) return;
      if (active && music && vinylCrackle && !surfaceLoop) {
        if (!surfaceNoise) {
          surfaceNoise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
          const samples = surfaceNoise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) {
            const impulse = Math.random() < 10 / context.sampleRate ? 0.7 : 0.035;
            samples[i] = (Math.random() * 2 - 1) * impulse;
          }
        }
        surfaceLoop = newNoise('bandpass', 1850, surfaceNoise);
        surfaceLoop.source.loop = true;
        surfaceLoop.gain.gain.value = 0;
        surfaceLoop.source.start();
        gainTo(surfaceLoop.gain, 0.14);
      } else if ((!active || !music || !vinylCrackle) && surfaceLoop) {
        gainTo(surfaceLoop.gain, 0, 0.025);
        surfaceLoop.source.stop(context.currentTime + 0.15);
        surfaceLoop = null;
      }
    }

    function tone(note, start, duration, strength, bus, type, attack = 0.02) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency(note);
      gain.gain.setValueAtTime(0.00001, start);
      gain.gain.exponentialRampToValueAtTime(strength, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.00001, start + duration);
      oscillator.connect(gain).connect(bus);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }

    function rustle(type, cutoff, start, duration, level, attack) {
      const {source, gain} = newNoise(type, cutoff);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(level, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.start(start, Math.random() * 2);
      source.stop(start + duration);
    }

    function ember(start) {
      rustle('bandpass', 480 + Math.random() * 800, start, 0.06 + Math.random() * 0.12,
        0.16 + Math.random() * 0.15, 0.012);
    }

    function schedule() {
      if (!active || !context || context.state !== 'running') return;
      const now = context.currentTime;
      if (sleep && nextEmber <= now + 0.18) {
        ember(now + 0.025);
        nextEmber = now + 1.3 + Math.random() * 3;
      }
    }

    function updateTicker() {
      const needed = context && active && sleep;
      if (needed && ticker === null) {
        schedule();
        ticker = window.setInterval(schedule, 110);
      } else if (!needed && ticker !== null) {
        window.clearInterval(ticker);
        ticker = null;
      }
    }

    function unlock() {
      if (!active || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
      if (!context) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) {
          try {
            context = new AudioCtor();
            master = context.createGain();
            master.gain.value = muted ? 0 : volume;
            master.connect(context.destination);
            noise = noiseBuffer();
            setRainLayer();
            updateSurface();
          } catch {
            context = null;
          }
        }
      }
      if (context && context.state !== 'running') context.resume().catch(() => {});
      syncPlayback();
      updateTicker();
    }

    return {
      unlock,
      get state() { return {track: track.id, playing: music, vinylCrackle, volume}; },
      setTrack(id) {
        const next = tracks.find(item => item.id === id);
        if (!next || next === track) return;
        track = next;
        saveRecord();
        if (player) {
          player.pause?.();
          loadTrack(true);
          syncPlayback();
        }
      },
      setVinylCrackle(value) {
        vinylCrackle = Boolean(value);
        updateSurface();
        saveRecord();
      },
      setActive(value) {
        if (active === value) return;
        active = value;
        if (context) (active ? context.resume() : context.suspend()).catch(() => {});
        if (active && player && !loadedSrc) loadTrack(false);
        syncPlayback();
        updateSurface();
        updateTicker();
      },
      setRain(value) { rain = value; setRainLayer(); },
      setStoryRain(value) { storyRain = value; setRainLayer(); },
      setStorm(value) { storm = value; setRainLayer(); },
      setSleep(value) { sleep = value; setRainLayer(); updateTicker(); },
      setMusic(value) {
        if (music === value) return;
        music = value;
        syncPlayback();
        updateSurface();
        updateTicker();
      },
      setVolume(value) {
        if (!Number.isFinite(value)) return;
        volume = Math.min(1, Math.max(0, value));
        if (context) gainTo(master, muted ? 0 : volume);
        syncPlayerVolume();
      },
      setMuted(value) {
        muted = Boolean(value);
        if (context) gainTo(master, muted ? 0 : volume);
        syncPlayerVolume();
      },
      chime() {
        if (!context || !active) return;
        [65, 69, 74].forEach((note, i) => tone(note, context.currentTime + i * 0.24, 2, 0.09, master, 'sine'));
      },
      crackle() {
        if (!context || !active) return;
        [0, 0.18, 0.45, 0.9].forEach(offset => ember(context.currentTime + offset));
      },
      clink() {
        if (!context || !active) return;
        [89, 96.7, 104.3].forEach((note, i) => tone(note, context.currentTime, 0.55 - i * 0.12,
          0.055 / (i + 1), master, 'sine', 0.003));
      },
      pageTurn() {
        if (!context || !active) return;
        rustle('highpass', 1200, context.currentTime, 0.26, 0.27, 0.07);
        rustle('bandpass', 1900, context.currentTime + 0.14, 0.14, 0.19, 0.023);
      },
      spritz() {
        if (!context || !active || muted || sleep) return;
        rustle('highpass', 3700, context.currentTime, 0.23, 0.17, 0.014);
      },
      footstep() {
        if (!context || context.state !== 'running' || !active || muted || sleep) return;
        tone(40, context.currentTime, 0.085, 0.025, master, 'triangle', 0.005);
        rustle('lowpass', 620, context.currentTime, 0.065, 0.035, 0.006);
      },
      needleDrop() {
        if (!context || !active) return;
        rustle('bandpass', 920, context.currentTime, 0.105, 0.36, 0.004);
        tone(42, context.currentTime, 0.1, 0.062, master, 'sine', 0.003);
      }
    };
  }

  window.RoseRoomAudio = {create, tracks};
})();
