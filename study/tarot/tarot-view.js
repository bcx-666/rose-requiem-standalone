(() => {
  'use strict';

  const node = typeof module === 'object' && module.exports;
  const data = node ? require('./tarot-data.js') : window.RoseTarotData;
  const engine = node ? require('./tarot-engine.js') : window.RoseTarotEngine;
  const poster = node ? require('./tarot-poster.js') : window.RoseTarotPoster;
  const { SPREADS, PERSONAS, ASSET_ROOT, MAJOR_ARCANA } = data;

  const ROMAN_SLOTS = ['I', 'II', 'III', 'IV', 'V'];
  const SLOT_GEOMETRIES = [
    `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="0.9">
      <circle cx="32" cy="32" r="22" stroke-opacity="0.55"/>
      <circle cx="32" cy="32" r="13" stroke-dasharray="2 3" stroke-opacity="0.72"/>
      <path d="M32 6V58M6 32H58" stroke-opacity="0.65"/>
      <circle cx="32" cy="10" r="1.6" fill="currentColor"/>
      <circle cx="32" cy="54" r="1.6" fill="currentColor"/>
    </svg>`,
    `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="0.9">
      <circle cx="32" cy="32" r="22" stroke-opacity="0.45"/>
      <circle cx="25" cy="32" r="15" stroke-opacity="0.78"/>
      <circle cx="39" cy="32" r="15" stroke-opacity="0.78"/>
      <circle cx="32" cy="16" r="1.5" fill="currentColor"/>
      <circle cx="32" cy="48" r="1.5" fill="currentColor"/>
    </svg>`,
    `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="0.9">
      <circle cx="32" cy="32" r="22" stroke-opacity="0.5"/>
      <polygon points="32,10 51,43 13,43" stroke-opacity="0.82"/>
      <circle cx="32" cy="10" r="1.8" fill="currentColor"/>
      <circle cx="51" cy="43" r="1.8" fill="currentColor"/>
      <circle cx="13" cy="43" r="1.8" fill="currentColor"/>
    </svg>`,
    `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="0.9">
      <circle cx="32" cy="32" r="22" stroke-opacity="0.48"/>
      <polygon points="32,8 56,32 32,56 8,32" stroke-opacity="0.82"/>
      <rect x="20" y="20" width="24" height="24" stroke-opacity="0.58"/>
      <circle cx="32" cy="8" r="1.5" fill="currentColor"/>
      <circle cx="56" cy="32" r="1.5" fill="currentColor"/>
      <circle cx="32" cy="56" r="1.5" fill="currentColor"/>
      <circle cx="8" cy="32" r="1.5" fill="currentColor"/>
    </svg>`,
    `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="0.9">
      <circle cx="32" cy="32" r="22" stroke-opacity="0.55"/>
      <polygon points="32,10 44.9,49.8 11.1,25.2 52.9,25.2 19.1,49.8" stroke-opacity="0.8"/>
      <circle cx="32" cy="10" r="1.6" fill="currentColor"/>
    </svg>`
  ];

  const SPREAD_SIGILS = {
    single: `<svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <circle cx="22" cy="22" r="16.5" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.45" fill="none"/>
      <circle cx="22" cy="22" r="11" stroke="currentColor" stroke-width="0.7" stroke-dasharray="2 3" stroke-opacity="0.6" fill="none"/>
      <path d="M22 6L24.7 19.3L38 22L24.7 24.7L22 38L19.3 24.7L6 22L19.3 19.3Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.15"/>
      <circle cx="22" cy="22" r="2.3" fill="currentColor"/>
    </svg>`,
    trinity: `<svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <circle cx="22" cy="22" r="17" stroke="currentColor" stroke-width="0.85" stroke-opacity="0.42" fill="none"/>
      <polygon points="22,8 34.5,30.5 9.5,30.5" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.1"/>
      <circle cx="22" cy="8" r="2.4" fill="currentColor"/>
      <circle cx="34.5" cy="30.5" r="2.4" fill="currentColor"/>
      <circle cx="9.5" cy="30.5" r="2.4" fill="currentColor"/>
      <circle cx="22" cy="23" r="1.4" fill="currentColor" fill-opacity="0.75"/>
    </svg>`,
    rose_cross: `<svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <circle cx="22" cy="22" r="17" stroke="currentColor" stroke-width="0.85" stroke-opacity="0.42" fill="none"/>
      <path d="M22 6V38M6 22H38" stroke="currentColor" stroke-width="1" stroke-opacity="0.75"/>
      <polygon points="22,12 32,22 22,32 12,22" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1"/>
      <circle cx="22" cy="6.5" r="2" fill="currentColor"/>
      <circle cx="22" cy="37.5" r="2" fill="currentColor"/>
      <circle cx="6.5" cy="22" r="2" fill="currentColor"/>
      <circle cx="37.5" cy="22" r="2" fill="currentColor"/>
      <circle cx="22" cy="22" r="2.8" fill="currentColor"/>
    </svg>`
  };

  let parlor;

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
    )[ch]);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /**
   * Procedural Web Audio generator for subtle tactile card sounds and reveal chimes.
   * AudioContext is created lazily only after an explicit user interaction.
   */
  function createRitualAudio(isReduced) {
    let ctx = null;
    let lastRustleAt = 0;

    function ensureContext() {
      if (isReduced() || typeof window === 'undefined') return null;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        if (!ctx) ctx = new AudioCtor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      } catch {
        return null;
      }
    }

    function playRustle() {
      const now = performance.now();
      if (now - lastRustleAt < 95) return;
      lastRustleAt = now;
      const audio = ensureContext();
      if (!audio) return;
      try {
        const length = Math.floor(audio.sampleRate * 0.045);
        const buffer = audio.createBuffer(1, length, audio.sampleRate);
        const channel = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          const env = Math.sin((i / length) * Math.PI);
          channel[i] = (Math.random() * 2 - 1) * env * 0.4;
        }
        const source = audio.createBufferSource();
        source.buffer = buffer;
        const filter = audio.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1850;
        filter.Q.value = 1.6;
        const gain = audio.createGain();
        gain.gain.setValueAtTime(0.022, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0008, audio.currentTime + 0.045);
        source.connect(filter).connect(gain).connect(audio.destination);
        source.start();
      } catch {}
    }

    function playDeal() {
      const audio = ensureContext();
      if (!audio) return;
      try {
        const t = audio.currentTime;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(92, t + 0.12);
        gain.gain.setValueAtTime(0.032, t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      } catch {}
    }

    function playReveal(reversed) {
      const audio = ensureContext();
      if (!audio) return;
      try {
        const t = audio.currentTime;
        const freqs = reversed ? [293.66, 349.23, 440, 554.37] : [293.66, 440, 587.33, 739.99];
        freqs.forEach((hz, idx) => {
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(hz, t + idx * 0.028);
          const peak = idx === 0 ? 0.034 : 0.018;
          gain.gain.setValueAtTime(0.0001, t + idx * 0.028);
          gain.gain.linearRampToValueAtTime(peak, t + idx * 0.028 + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0005, t + 1.05 + idx * 0.05);
          osc.connect(gain).connect(audio.destination);
          osc.start(t + idx * 0.028);
          osc.stop(t + 1.2 + idx * 0.05);
        });
      } catch {}
    }

    function destroy() {
      if (ctx && typeof ctx.close === 'function') {
        ctx.close().catch(() => {});
      }
      ctx = null;
    }

    return { playRustle, playDeal, playReveal, destroy };
  }

  /**
   * Original spring-damped 3D tilt and specular foil optical controller.
   * Maintains damped rotational physics and drives CSS optical variables per card.
   */
  function createCardSpringEngine(isReduced) {
    const cards = new Map();
    const stiffness = 0.16;
    const damping = 0.72;
    let active = false;
    let rafId = 0;

    function applyVars(el, s) {
      el.style.setProperty('--rx', `${s.rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${s.ry.toFixed(2)}deg`);
      el.style.setProperty('--gx', `${s.gx.toFixed(1)}%`);
      el.style.setProperty('--gy', `${s.gy.toFixed(1)}%`);
      el.style.setProperty('--foil-o', s.mag.toFixed(3));
      const angle = 118 + s.ry * 2.2 - s.rx * 1.4;
      el.style.setProperty('--foil-angle', `${angle.toFixed(1)}deg`);
      el.style.setProperty('--foil-shift-x', `${((s.gx - 50) * 0.95).toFixed(1)}%`);
      el.style.setProperty('--foil-shift-y', `${((s.gy - 50) * 0.95).toFixed(1)}%`);
      el.style.setProperty('--art-px', `${s.px.toFixed(2)}px`);
      el.style.setProperty('--art-py', `${s.py.toFixed(2)}px`);
    }

    function clearEl(el) {
      for (const prop of [
        '--rx', '--ry', '--gx', '--gy', '--foil-o',
        '--foil-angle', '--foil-shift-x', '--foil-shift-y',
        '--art-px', '--art-py'
      ]) {
        el.style.removeProperty(prop);
      }
    }

    function getState(el) {
      let s = cards.get(el);
      if (!s) {
        s = {
          rx: 0, ry: 0, vrx: 0, vry: 0, trx: 0, try: 0,
          gx: 50, gy: 50, tgx: 50, tgy: 50,
          mag: 0, tmag: 0,
          px: 0, py: 0, tpx: 0, tpy: 0,
          hovered: false
        };
        cards.set(el, s);
      }
      return s;
    }

    function step() {
      rafId = 0;
      if (!active || isReduced() || typeof document !== 'undefined' && document.hidden) {
        clear();
        return;
      }
      let anyMoving = false;
      for (const [el, s] of cards.entries()) {
        if (!el.isConnected) {
          cards.delete(el);
          continue;
        }
        s.vrx = (s.vrx + (s.trx - s.rx) * stiffness) * damping;
        s.vry = (s.vry + (s.try - s.ry) * stiffness) * damping;
        s.rx += s.vrx;
        s.ry += s.vry;
        s.gx += (s.tgx - s.gx) * 0.18;
        s.gy += (s.tgy - s.gy) * 0.18;
        s.mag += (s.tmag - s.mag) * 0.16;
        s.px += (s.tpx - s.px) * 0.18;
        s.py += (s.tpy - s.py) * 0.18;
        applyVars(el, s);

        const settled = !s.hovered
          && Math.abs(s.rx) < 0.04 && Math.abs(s.ry) < 0.04
          && Math.abs(s.vrx) < 0.04 && Math.abs(s.vry) < 0.04
          && s.mag < 0.01;
        if (settled) {
          clearEl(el);
          cards.delete(el);
        } else if (
          s.hovered
          || Math.abs(s.trx - s.rx) > 0.04 || Math.abs(s.try - s.ry) > 0.04
          || Math.abs(s.vrx) > 0.03 || Math.abs(s.vry) > 0.03
          || Math.abs(s.tmag - s.mag) > 0.01
          || Math.abs(s.tpx - s.px) > 0.04 || Math.abs(s.tpy - s.py) > 0.04
        ) {
          anyMoving = true;
        }
      }
      if (anyMoving) rafId = window.requestAnimationFrame(step);
    }

    function wake() {
      if (!rafId && active && !isReduced() && typeof window !== 'undefined') {
        rafId = window.requestAnimationFrame(step);
      }
    }

    function aim(el, clientX, clientY, maxDeg = 14) {
      if (!el || !active || isReduced()) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
      const s = getState(el);
      s.hovered = true;
      s.trx = (0.5 - ny) * maxDeg * 2;
      s.try = (nx - 0.5) * maxDeg * 2;
      s.tgx = nx * 100;
      s.tgy = ny * 100;
      s.tmag = 1;
      s.tpx = (0.5 - nx) * 7.5;
      s.tpy = (0.5 - ny) * 7.5;
      wake();
    }

    function release(el) {
      const s = cards.get(el);
      if (!s) return;
      s.hovered = false;
      s.trx = 0;
      s.try = 0;
      s.tgx = 50;
      s.tgy = 50;
      s.tmag = 0;
      s.tpx = 0;
      s.tpy = 0;
      wake();
    }

    function clear() {
      if (rafId && typeof window !== 'undefined') window.cancelAnimationFrame(rafId);
      rafId = 0;
      for (const el of cards.keys()) clearEl(el);
      cards.clear();
    }

    function setActive(next) {
      active = Boolean(next);
      if (!active || isReduced()) clear();
    }

    return { aim, release, clear, setActive };
  }

  /**
   * 60fps Atmospheric Canvas for living candlelight flicker, censer smoke ribbons,
   * drifting golden starlight motes, and directional particle bursts.
   */
  function createTarotFxCanvas(canvas, getPersona, isReduced) {
    if (!canvas) {
      return { setActive() {}, setMouse() {}, burst() {}, shuffleRing() {}, destroy() {} };
    }
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch {}
    if (!ctx) {
      return { setActive() {}, setMouse() {}, burst() {}, shuffleRing() {}, destroy() {} };
    }

    let active = false;
    let rafId = 0;
    let lastStamp = 0;
    let mouseX = 0;
    let mouseY = 0;
    const motion = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;

    const motes = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73 + 17) % 101) / 101,
      y: ((i * 43 + 13) % 97) / 97,
      r: 0.85 + (i % 4) * 0.48,
      speed: 0.012 + (i % 7) * 0.0038,
      phase: i * 1.91
    }));
    const bursts = [];

    function measure() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return null;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const pw = Math.round(w * ratio);
      const ph = Math.round(h * ratio);
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      return { w, h };
    }

    let observer = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => {
        if (active) measure();
      });
      observer.observe(canvas);
    }

    function drawCandlelight(w, h, sec, dark) {
      if (w < 680) return;
      const f1 = 0.84 + 0.1 * Math.sin(sec * 7.3) + 0.06 * Math.sin(sec * 13.7 + 1.1);
      const f2 = 0.85 + 0.09 * Math.sin(sec * 6.1 + 2.3) + 0.06 * Math.sin(sec * 11.9 + 0.4);
      const primary = dark ? '164, 204, 248' : '255, 198, 114';
      const secondary = dark ? '110, 152, 218' : '212, 92, 52';

      const pools = [
        { x: w * 0.072 + mouseX * 4, y: h * 0.65 + mouseY * 2, r: Math.min(w * 0.22, 290) * f1, alpha: 0.22 * f1 },
        { x: w * 0.928 + mouseX * 4, y: h * 0.69 + mouseY * 2, r: Math.min(w * 0.19, 250) * f2, alpha: 0.19 * f2 }
      ];
      for (const p of pools) {
        const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(${primary}, ${p.alpha.toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${secondary}, ${(p.alpha * 0.44).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawIncenseWisps(w, h, sec, dark) {
      if (w < 680) return;
      const originX = w * 0.892 + mouseX * 4;
      const originY = h * 0.72 + mouseY * 2;
      const color = dark ? '186, 210, 245' : '242, 218, 184';

      for (let strand = 0; strand < 3; strand++) {
        ctx.beginPath();
        const height = 165 + strand * 26;
        const drift = (strand - 1) * 9 + mouseX * 7;
        for (let step = 0; step <= 18; step++) {
          const t = step / 18;
          const y = originY - t * height;
          const sway = Math.sin(sec * (1.25 + strand * 0.18) - t * 4.4 + strand * 1.9) * (5 + t * 18);
          const x = originX + sway + drift * t;
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(originX, originY, originX, originY - height);
        grad.addColorStop(0, `rgba(${color}, 0)`);
        grad.addColorStop(0.22, `rgba(${color}, ${(0.12 - strand * 0.025).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${color}, 0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 4.5 - strand * 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    function drawMotes(w, h, sec, dark) {
      const rgb = dark ? '176, 208, 248' : '244, 212, 148';
      for (const m of motes) {
        const py = ((m.y - sec * m.speed) % 1 + 1) % 1 * h;
        const px = ((m.x * w + Math.sin(sec * 0.55 + m.phase) * 20 + mouseX * 6) + w) % w;
        const alpha = 0.14 + 0.28 * (0.5 + 0.5 * Math.sin(sec * 1.45 + m.phase));
        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawBursts(stamp) {
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        const age = (stamp - b.born) / 1000;
        if (age >= b.life) {
          bursts.splice(i, 1);
          continue;
        }
        const progress = age / b.life;
        const alpha = (1 - progress) * (1 - progress * 0.4) * 0.9;
        const x = b.x + b.vx * age;
        const y = b.y + b.vy * age + 24 * age * age;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b.rot + age * b.spin);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = b.color;
        if (b.star) {
          const s = b.size * 1.85;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.26, -s * 0.26);
          ctx.lineTo(s, 0);
          ctx.lineTo(s * 0.26, s * 0.26);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.26, s * 0.26);
          ctx.lineTo(-s, 0);
          ctx.lineTo(-s * 0.26, -s * 0.26);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, b.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function draw(stamp) {
      const dims = measure();
      if (!dims) return;
      const { w, h } = dims;
      ctx.clearRect(0, 0, w, h);
      const sec = stamp / 1000;
      const dark = getPersona() === 'dark';

      drawCandlelight(w, h, sec, dark);
      drawIncenseWisps(w, h, sec, dark);
      drawMotes(w, h, sec, dark);
      drawBursts(stamp);
    }

    function clearCanvas() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function loop(stamp) {
      if (!active || document.hidden || isReduced()) {
        rafId = 0;
        clearCanvas();
        return;
      }
      if (stamp - lastStamp >= 16) {
        draw(stamp);
        lastStamp = stamp;
      }
      rafId = window.requestAnimationFrame(loop);
    }

    function sync() {
      if (active && !document.hidden && !isReduced()) {
        if (!rafId) rafId = window.requestAnimationFrame(loop);
      } else {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        clearCanvas();
      }
    }

    function burst(xPx, yPx, reversed = false, count = 18) {
      if (!active || isReduced()) return;
      const dims = measure();
      if (!dims) return;
      const now = performance.now();
      const palette = reversed
        ? ['rgba(222, 102, 134, 0.95)', 'rgba(182, 206, 248, 0.9)', 'rgba(246, 212, 168, 0.85)']
        : ['rgba(248, 216, 152, 0.95)', 'rgba(255, 242, 208, 0.95)', 'rgba(206, 146, 78, 0.9)'];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 34 + Math.random() * 88;
        bursts.push({
          x: xPx,
          y: yPx,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          rot: angle,
          spin: (i % 2 ? 1 : -1) * (1.8 + Math.random() * 2),
          size: 1.8 + (i % 4) * 0.9,
          star: i % 3 === 0,
          life: 0.72 + Math.random() * 0.45,
          born: now,
          color: palette[i % palette.length]
        });
      }
    }

    function shuffleRing() {
      if (!active || isReduced()) return;
      const dims = measure();
      if (!dims) return;
      const cx = dims.w * 0.5;
      const cy = dims.h * 0.48;
      const radius = Math.min(dims.w, dims.h) * 0.16;
      const now = performance.now();
      for (let i = 0; i < 28; i++) {
        const angle = (Math.PI * 2 * i) / 28;
        const tangent = angle + Math.PI * 0.5;
        bursts.push({
          x: cx + Math.cos(angle) * radius,
          y: cy + Math.sin(angle) * radius,
          vx: Math.cos(tangent) * 65 + Math.cos(angle) * 26,
          vy: Math.sin(tangent) * 65 + Math.sin(angle) * 26,
          rot: angle,
          spin: 3.4,
          size: 2.1 + (i % 3) * 0.8,
          star: i % 2 === 0,
          life: 0.85,
          born: now,
          color: i % 4 === 0 ? 'rgba(255, 240, 206, 0.95)' : 'rgba(232, 186, 112, 0.9)'
        });
      }
    }

    motion?.addEventListener?.('change', sync);
    document?.addEventListener?.('visibilitychange', sync);

    return {
      setActive(next) {
        active = Boolean(next);
        sync();
      },
      setMouse(nx, ny) {
        mouseX = clamp(nx, -1, 1);
        mouseY = clamp(ny, -1, 1);
      },
      burst,
      shuffleRing,
      destroy() {
        active = false;
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        observer?.disconnect();
        motion?.removeEventListener?.('change', sync);
        document?.removeEventListener?.('visibilitychange', sync);
      }
    };
  }

  /**
   * Builds shared 3D card front face markup with parallax art window, foil layers,
   * and masked metallic frame glint.
   */
  function renderCardFrontMarkup(card, reversed, extraClass = '') {
    const face = reversed ? '逆位' : '正位';
    return `<span class="tarot-card-face tarot-card-front${extraClass}" data-reversed="${reversed ? 'true' : 'false'}">
      <span class="tarot-card-art-window">
        <img class="tarot-card-art${reversed ? ' tarot-reversed' : ''}" src="${ASSET_ROOT + card.file}" alt="">
        <span class="tarot-foil-sheen" aria-hidden="true"></span>
        <span class="tarot-card-glare" aria-hidden="true"></span>
      </span>
      <img class="tarot-card-frame" src="${ASSET_ROOT}tarot_card_frame.webp" alt="">
      <span class="tarot-frame-glint" aria-hidden="true"></span>
      <span class="tarot-card-caption"><span>${card.numeral} · ${card.zhName}</span><span>${face}</span></span>
    </span>`;
  }

  function buildParlor(section, bridge) {
    const atmosphere = globalThis.window?.RoseManorAtmosphere;
    const manorAI = globalThis.window?.RoseManorAI;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const isReduced = () => Boolean(reduced.matches);

    section.innerHTML = `
      <div class="tarot-parlor" lang="zh-CN" data-act="threshold" data-spread="trinity">
        <canvas class="tarot-fx-canvas" aria-hidden="true"></canvas>

        <header class="tarot-topbar">
          <div class="tarot-masthead">
            <p class="tarot-kicker" lang="en">ROSE REQUIEM · ARCANA PARLOR</p>
            <h1 id="tarot-heading">暗夜玫瑰塔罗馆</h1>
          </div>
          <div class="tarot-topbar-tools">
            <div class="tarot-attire">
              <button type="button" class="tarot-persona-btn" data-tarot="persona" title="切换解牌人格"></button>
              <details class="tarot-attire-preview"><summary>口吻</summary>
                <div>
                  <p><strong>古典玫瑰</strong> · ${MAJOR_ARCANA[0].classicUpright}</p>
                  <p><strong>午夜荆棘</strong> · ${MAJOR_ARCANA[0].darkUpright}</p>
                </div>
              </details>
            </div>
            <button type="button" class="tarot-chrome-btn" data-tarot="archive" aria-haspopup="dialog">占卜卷宗<span class="tarot-archive-count"></span></button>
            <button type="button" class="tarot-chrome-btn tarot-reset-btn" data-tarot="reset" hidden>重新启阵</button>
          </div>
        </header>

        <div class="tarot-prop tarot-prop-left" aria-hidden="true" data-parallax-depth="0.9">
          <img src="${ASSET_ROOT}prop_tarot_candelabra_left.webp" alt="">
        </div>
        <div class="tarot-prop tarot-prop-right" aria-hidden="true" data-parallax-depth="0.9">
          <img src="${ASSET_ROOT}prop_tarot_censer_right.webp" alt="">
        </div>

        <div class="tarot-astrolabe" aria-hidden="true">
          <img src="${ASSET_ROOT}tarot_astrolabe_ring.webp" alt="">
        </div>

        <div class="tarot-theaters">
          <section class="tarot-stage" aria-label="烛光牌桌">
            <div class="tarot-deck-altar">
              <div class="tarot-altar-ring-wrap" aria-hidden="true">
                <img class="tarot-altar-ring" src="${ASSET_ROOT}tarot_astrolabe_ring.webp" alt="">
              </div>
              <button type="button" class="tarot-deck-stack" data-tarot="start-deck" aria-label="轻触牌堆，洗牌启阵">
                <span class="tarot-stack-layer" aria-hidden="true"></span>
                <span class="tarot-stack-layer" aria-hidden="true"></span>
                <span class="tarot-stack-layer" aria-hidden="true"></span>
                <span class="tarot-stack-layer" aria-hidden="true"></span>
                <span class="tarot-stack-top" aria-hidden="true"></span>
              </button>
            </div>
            <p class="tarot-deck-whisper">轻触牌堆 · 启阵洗牌</p>

            <div class="tarot-vortex" aria-hidden="true" hidden></div>

            <ol class="tarot-slots" data-parallax-depth="0.35"></ol>

            <div class="tarot-threshold-panel">
              <form class="tarot-form">
                <fieldset class="tarot-spreads">
                  <legend>择定牌阵</legend>
                  <div class="tarot-sigil-row">${Object.entries(SPREADS).map(([id, { title, slots }]) => `
                    <label class="tarot-sigil-option">
                      <input type="radio" name="spread" value="${id}" ${id === 'trinity' ? 'checked' : ''}>
                      <span class="tarot-sigil-card">
                        <span class="tarot-sigil-icon">${SPREAD_SIGILS[id]}</span>
                        <span class="tarot-sigil-name">${title}</span>
                        <span class="tarot-sigil-meta">${slots.length} 席</span>
                      </span>
                    </label>`).join('')}
                  </div>
                </fieldset>
                <div class="tarot-intent-row">
                  <label class="tarot-question" for="tarot-question">
                    <span class="tarot-sr">默念垂询</span>
                    <input id="tarot-question" name="question" type="text" placeholder="于烛光下默念心事，或留白启阵…" maxlength="140" autocomplete="off">
                  </label>
                  <button class="tarot-primary" type="submit">洗牌展阵</button>
                </div>
              </form>
            </div>

            <div class="tarot-deck" hidden>
              <div class="tarot-fan" role="group" aria-label="二十二张大阿卡纳"></div>
            </div>

            <div class="tarot-stage-foot">
              <div class="tarot-stage-actions" hidden>
                <button type="button" data-tarot="quick">代我抽牌</button>
                <button type="button" data-tarot="reveal">全部翻牌</button>
                <button type="button" data-tarot="peek-reading" hidden>先窥已揭牌义</button>
              </div>
            </div>
          </section>

          <section class="tarot-reading-stage" aria-label="圣典解牌剧场" hidden>
            <div class="tarot-showcase">
              <div class="tarot-hero-wrap" data-parallax-depth="0.45">
                <p class="tarot-hero-position"></p>
                <div class="tarot-hero-stage">
                  <div class="tarot-hero-ring-wrap" aria-hidden="true">
                    <img class="tarot-hero-ring" src="${ASSET_ROOT}tarot_astrolabe_ring.webp" alt="">
                  </div>
                  <div class="tarot-hero-card" data-reversed="false"></div>
                </div>
              </div>
              <div class="tarot-spread-strip" role="group" aria-label="本局席位切换"></div>
              <div class="tarot-reading-actions">
                <button type="button" data-tarot="poster">导出高清海报</button>
                <button type="button" data-tarot="chronicle">收入书卷档案</button>
                <button type="button" data-tarot="renew">重新洗牌</button>
              </div>
            </div>

            <section class="tarot-reading" aria-labelledby="tarot-reading-heading">
              <span class="tarot-ornate-frame" aria-hidden="true"></span>
              <header class="tarot-folio-header">
                <div>
                  <h2 id="tarot-reading-heading">牌阵圣典</h2>
                  <p class="tarot-folio-meta"></p>
                </div>
                <button type="button" class="tarot-back-altar" data-tarot="back-to-altar" hidden>返回继续翻牌</button>
              </header>

              <nav class="tarot-folio-tabs" role="tablist" aria-label="解牌卷页">
                <button type="button" role="tab" data-tarot="tab" data-tab="overview" aria-selected="true">牌面释义</button>
                <button type="button" role="tab" data-tarot="tab" data-tab="deep" aria-selected="false">深度解牌</button>
                <button type="button" role="tab" data-tarot="tab" data-tab="followup" aria-selected="false">案前追问</button>
              </nav>

              <div class="tarot-folio-body">
                <div class="tarot-tab-panel" data-panel="overview">
                  <div class="tarot-spotlight"></div>
                  <div class="tarot-details"></div>
                  <div class="tarot-verdict" hidden></div>
                </div>

                <div class="tarot-tab-panel" data-panel="deep" hidden>
                  <div class="tarot-deep-controls">
                    <p class="tarot-deep-intro">若已接通庄园模型配置，玫瑰之女将结合此刻庄园记忆与全阵气脉，为你手写长卷判词。</p>
                    <button type="button" class="tarot-primary" data-tarot="deep">请玫瑰之女深度解牌</button>
                  </div>
                  <a href="?view=settings" data-page="settings" class="tarot-settings" hidden>前往 Settings 配置模型</a>
                  <div class="tarot-deep" hidden><h3>玫瑰之女的深度解牌</h3><p></p></div>
                </div>

                <div class="tarot-tab-panel" data-panel="followup" hidden>
                  <div class="tarot-followup">
                    <div class="tarot-followup-head">
                      <h3>案前追问</h3>
                      <button type="button" class="tarot-followup-focus" data-tarot="cycle-focus"></button>
                    </div>
                    <div class="tarot-followup-starters">
                      <button type="button" class="tarot-starter-chip" data-tarot="starter" data-prompt="这张牌最想提醒我什么？">这张牌最想提醒我什么？</button>
                      <button type="button" class="tarot-starter-chip" data-tarot="starter" data-prompt="眼下第一步该如何落子？">眼下第一步该如何落子？</button>
                    </div>
                    <div class="tarot-followup-thread"></div>
                    <form class="tarot-followup-form">
                      <input name="followup" type="text" placeholder="轻点左侧牌面聚焦，向她细问一二…" maxlength="180" autocomplete="off">
                      <button type="submit" class="tarot-followup-send">向她追问</button>
                    </form>
                  </div>
                </div>
              </div>

              <p class="tarot-action-status" role="status" aria-live="polite"></p>
            </section>
          </section>
        </div>

        <dialog class="tarot-archive" aria-labelledby="tarot-archive-heading">
          <span class="tarot-ornate-frame" aria-hidden="true"></span>
          <div class="tarot-archive-header">
            <h2 id="tarot-archive-heading">占卜卷宗</h2>
            <form method="dialog"><button type="submit" autofocus>合上卷宗</button></form>
          </div>
          <div class="tarot-archive-list"></div>
          <p class="tarot-archive-status" role="status" aria-live="polite"></p>
        </dialog>
      </div>`;

    const find = selector => section.querySelector(selector);
    const parlorEl = find('.tarot-parlor');
    const form = find('.tarot-form');
    const slots = find('.tarot-slots');
    const fan = find('.tarot-fan');
    const fanWell = find('.tarot-deck');
    const vortex = find('.tarot-vortex');
    const stageSection = find('.tarot-stage');
    const readingStage = find('.tarot-reading-stage');
    const readingPanel = find('.tarot-reading');
    const stageFoot = find('.tarot-stage-foot');
    const actions = find('.tarot-stage-actions');
    const archive = find('.tarot-archive');
    const actionStatus = find('.tarot-action-status');
    const modelLink = find('.tarot-settings');
    const astrolabe = find('.tarot-astrolabe');
    const heroRingWrap = find('.tarot-hero-ring-wrap');
    const heroCard = find('.tarot-hero-card');
    const heroPosition = find('.tarot-hero-position');
    const spreadStrip = find('.tarot-spread-strip');
    const spotlight = find('.tarot-spotlight');
    const followupBox = find('.tarot-followup');
    const followupFocusBtn = find('.tarot-followup-focus');
    const followupThread = find('.tarot-followup-thread');
    const followupForm = find('.tarot-followup-form');
    const action = name => find('[data-tarot="' + name + '"]');

    const parallax = atmosphere?.attachParallax(section, '[data-parallax-depth]');
    const springEngine = createCardSpringEngine(isReduced);
    const fxCanvas = createTarotFxCanvas(find('.tarot-fx-canvas'), () => persona, isReduced);
    const audio = createRitualAudio(isReduced);

    let room = window.RoseRoomData;
    let context = bridge;
    let session = null;
    let reading = null;
    let persona = 'classic';
    let active = false;
    let request = null;
    let followupRequest = null;
    let focusedSlot = null;
    let followupTurns = [];
    let activeTab = 'overview';
    let isShuffling = false;
    let manualReadingMode = false;
    let savoringReveal = false;
    let shuffleTimer = 0;
    let savorTimer = 0;
    let hoveredFanIdx = -1;

    function clearTimers() {
      if (shuffleTimer) {
        clearTimeout(shuffleTimer);
        shuffleTimer = 0;
      }
      if (savorTimer) {
        clearTimeout(savorTimer);
        savorTimer = 0;
      }
      isShuffling = false;
      savoringReveal = false;
    }

    function dress() {
      return atmosphere?.getPersona?.() === 'dark' ? 'dark' : 'classic';
    }

    function refreshArchiveCount() {
      const badge = find('.tarot-archive-count');
      if (!badge) return;
      const count = engine.listReadings().length;
      badge.textContent = count > 0 ? ` · ${count}` : '';
    }

    function updatePersona() {
      if (!session) persona = dress();
      find('.tarot-persona-btn').textContent = PERSONAS[persona];
      section.dataset.persona = persona;
    }

    function setRingsSpinning(spinning) {
      astrolabe?.classList.toggle('is-spinning', spinning);
      heroRingWrap?.classList.toggle('is-spinning', spinning);
    }

    function computeAct() {
      if (!session) return 'threshold';
      if (isShuffling) return 'shuffling';
      if (session.phase === 'shuffled') return 'drawing';
      if (session.phase === 'revealed' && !savoringReveal) return 'reading';
      if (manualReadingMode && reading?.cards?.length) return 'reading';
      return 'drawn';
    }

    function sealSlot(index, position) {
      return `<li><div class="tarot-card-seat">
          <div class="tarot-empty-card" data-slot-num="${index + 1}" aria-hidden="true">
            <span class="tarot-slot-medallion">
              <span class="tarot-slot-halo" aria-hidden="true"></span>
              <span class="tarot-slot-geometry" aria-hidden="true">${SLOT_GEOMETRIES[index] || ''}</span>
              <span class="tarot-slot-numeral">${ROMAN_SLOTS[index]}</span>
            </span>
          </div>
        </div>
        <span class="tarot-position">${position}</span></li>`;
    }

    function laySlots() {
      const spreadId = session?.spreadId ?? form.elements.spread.value;
      const spread = SPREADS[spreadId];
      parlorEl.dataset.spread = spreadId;
      slots.dataset.count = spread.slots.length;
      slots.innerHTML = spread.slots.map((position, index) => sealSlot(index, position)).join('');
    }

    function layFan() {
      hoveredFanIdx = -1;
      fan.innerHTML = session.deck.map(({ deckSlot }) => {
        const u = (deckSlot - 10.5) / 10.5;
        const curve = u * u;
        const rot = u * 23;
        return `<button type="button" class="tarot-fan-card" data-tarot="draw" data-index="${deckSlot}"
          aria-label="抽取扇面第 ${deckSlot + 1} 张牌"
          style="--arc-u:${u.toFixed(4)};--arc-curve:${curve.toFixed(4)};--arc-rot:${rot.toFixed(2)}deg;--fan-delay:${deckSlot * 16}ms">
          <span aria-hidden="true"></span></button>`;
      }).join('');
    }

    function applyFanWave(centerIdx) {
      if (hoveredFanIdx === centerIdx) return;
      hoveredFanIdx = centerIdx;
      const buttons = fan.children;
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        if (centerIdx < 0 || btn.disabled) {
          btn.style.removeProperty('--wave-lift');
          btn.style.removeProperty('--wave-push');
          btn.style.removeProperty('--wave-scale');
          btn.style.removeProperty('--wave-z');
          continue;
        }
        const dist = Math.abs(i - centerIdx);
        if (dist > 3) {
          btn.style.removeProperty('--wave-lift');
          btn.style.removeProperty('--wave-push');
          btn.style.removeProperty('--wave-scale');
          btn.style.removeProperty('--wave-z');
        } else {
          const weight = Math.cos((dist / 3.5) * (Math.PI / 2));
          const lift = -30 * weight * weight;
          const push = dist === 0 ? 0 : Math.sign(i - centerIdx) * (15 * (1 - dist / 4));
          const scale = 1 + 0.14 * weight * weight;
          btn.style.setProperty('--wave-lift', `${lift.toFixed(1)}px`);
          btn.style.setProperty('--wave-push', `${push.toFixed(1)}px`);
          btn.style.setProperty('--wave-scale', scale.toFixed(3));
          btn.style.setProperty('--wave-z', String(30 - dist * 5));
        }
      }
      if (centerIdx >= 0) audio.playRustle();
    }

    function centerCoordsOf(el) {
      const canvasRect = find('.tarot-fx-canvas')?.getBoundingClientRect();
      const elRect = el?.getBoundingClientRect();
      if (!canvasRect || !elRect || !elRect.width) return null;
      return {
        x: elRect.left + elRect.width * 0.5 - canvasRect.left,
        y: elRect.top + elRect.height * 0.5 - canvasRect.top
      };
    }

    function flyCardGhost(fromEl, toEl, delayMs = 0, onLand) {
      if (!active || isReduced() || !fromEl || !toEl || typeof fromEl.animate !== 'function') {
        onLand?.();
        return;
      }
      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      if (!fromRect.width || !toRect.width) {
        onLand?.();
        return;
      }
      const ghost = document.createElement('span');
      ghost.className = 'tarot-flying-card';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.style.left = `${fromRect.left}px`;
      ghost.style.top = `${fromRect.top}px`;
      ghost.style.width = `${fromRect.width}px`;
      ghost.style.height = `${fromRect.height}px`;
      parlorEl.appendChild(ghost);

      const dx = (toRect.left + toRect.width * 0.5) - (fromRect.left + fromRect.width * 0.5);
      const dy = (toRect.top + toRect.height * 0.5) - (fromRect.top + fromRect.height * 0.5);
      const scaleX = toRect.width / fromRect.width;
      const scaleY = toRect.height / fromRect.height;

      const anim = ghost.animate([
        { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 0.95 },
        { transform: `translate3d(${(dx * 0.48).toFixed(1)}px, ${(dy * 0.48 - 44).toFixed(1)}px, 0) scale(${((1 + scaleX) * 0.55).toFixed(3)}, ${((1 + scaleY) * 0.55).toFixed(3)}) rotate(-6deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}) rotate(0deg)`, opacity: 1 }
      ], {
        duration: 420,
        delay: delayMs,
        easing: 'cubic-bezier(0.22, 0.86, 0.28, 1)',
        fill: 'forwards'
      });

      anim.onfinish = () => {
        ghost.remove();
        onLand?.();
      };
      anim.oncancel = () => ghost.remove();
    }

    function updateSlots(newlyRevealedIndices = []) {
      session.slots.forEach(({ pick, position, revealed }, index) => {
        if (!pick) return;
        const seat = slots.children[index]?.firstElementChild;
        if (!seat) return;
        const { card, reversed } = pick;
        const face = reversed ? '逆位' : '正位';
        let button = seat.querySelector('button');
        if (!button) {
          seat.innerHTML = `<button type="button" class="tarot-card-3d" data-tarot="flip" data-index="${index}" data-reversed="${reversed ? 'true' : 'false'}">
            <span class="tarot-card-turn" aria-hidden="true">
              <span class="tarot-card-face tarot-card-back"></span>
              ${renderCardFrontMarkup(card, reversed)}
            </span>
          </button>`;
          button = seat.firstElementChild;
          if (revealed && session.deck.length === 0) button.classList.add('tarot-card-unsealed');
        }
        const wavePos = newlyRevealedIndices.indexOf(index);
        if (wavePos >= 0) {
          button.style.setProperty('--flip-delay', `${wavePos * 150}ms`);
        } else {
          button.style.removeProperty('--flip-delay');
        }
        button.classList.toggle('tarot-is-revealed', revealed);
        button.classList.toggle('tarot-is-focused', revealed && focusedSlot === index);
        button.setAttribute('aria-label', revealed ? `${position}，${card.zhName}，${face}，聚焦此牌` : `翻开${position}`);
        if (revealed) button.setAttribute('aria-controls', 'tarot-detail-' + index);
      });
    }

    function syncShowcase() {
      if (!reading?.cards?.length) return;
      const item = reading.cards.find(c => c.slotIndex === focusedSlot) || reading.cards[0];
      if (!item) return;
      focusedSlot = item.slotIndex;
      const face = item.reversed ? '逆位' : '正位';
      heroPosition.textContent = `${item.position} · ${face} · ${item.card.element}元素`;
      const prevSlot = heroCard.dataset.slot;
      heroCard.dataset.slot = String(item.slotIndex);
      heroCard.dataset.reversed = item.reversed ? 'true' : 'false';
      heroCard.innerHTML = renderCardFrontMarkup(item.card, item.reversed, ' tarot-hero-face');
      if (prevSlot !== String(item.slotIndex) && !isReduced()) {
        heroCard.classList.remove('tarot-hero-swap');
        void heroCard.offsetWidth;
        heroCard.classList.add('tarot-hero-swap');
      }

      spreadStrip.innerHTML = reading.cards.map(c => {
        const activeChip = c.slotIndex === focusedSlot;
        return `<button type="button" class="tarot-strip-card${activeChip ? ' is-active' : ''}" data-tarot="focus-slot" data-index="${c.slotIndex}" data-reversed="${c.reversed ? 'true' : 'false'}" aria-pressed="${activeChip}">
          <span class="tarot-strip-thumb-wrap"><img class="${c.reversed ? 'tarot-reversed' : ''}" src="${ASSET_ROOT + c.card.file}" alt=""></span>
          <span class="tarot-strip-copy">
            <strong>${c.card.numeral} · ${c.card.zhName}</strong>
            <span>${c.position} · ${c.orientation}</span>
          </span>
        </button>`;
      }).join('');
    }

    function syncTabs() {
      for (const btn of parlorEl.querySelectorAll('[data-tarot="tab"]')) {
        const isCurrent = btn.dataset.tab === activeTab;
        btn.setAttribute('aria-selected', String(isCurrent));
        btn.classList.toggle('is-active', isCurrent);
      }
      for (const panel of parlorEl.querySelectorAll('.tarot-tab-panel')) {
        panel.hidden = panel.dataset.panel !== activeTab;
      }
    }

    function renderFollowup() {
      const complete = session?.phase === 'revealed' && reading?.cards?.length;
      followupBox.hidden = !complete;
      const followupTab = parlorEl.querySelector('[data-tarot="tab"][data-tab="followup"]');
      if (followupTab) followupTab.hidden = !complete;
      if (!complete) {
        if (activeTab === 'followup') activeTab = 'overview';
        syncTabs();
        return;
      }
      const focusItem = reading.cards.find(c => c.slotIndex === focusedSlot) || null;
      followupFocusBtn.textContent = focusItem
        ? `聚焦：${focusItem.position} · ${focusItem.card.zhName}（点此切换）`
        : '聚焦：整副牌阵（点牌面可选定单牌）';
      followupThread.innerHTML = followupTurns.map(turn => `
        <div class="tarot-followup-turn">
          <p class="tarot-followup-q">问${turn.focus ? `〔${escape(turn.focus)}〕` : ''}：${escape(turn.q)}</p>
          <p class="tarot-followup-a">${escape(turn.a)}</p>
        </div>`).join('');
      const reachedLimit = followupTurns.length >= 3;
      followupForm.hidden = reachedLimit;
      find('.tarot-followup-starters').hidden = reachedLimit || Boolean(followupRequest);
    }

    function showReading() {
      const hasCards = Boolean(reading?.cards?.length);
      if (!hasCards) return;
      const complete = session?.phase === 'revealed';
      find('.tarot-folio-meta').textContent = `${reading.spreadTitle} · ${PERSONAS[reading.persona]}${reading.question ? ` · 「${reading.question}」` : ''}`;
      action('back-to-altar').hidden = complete;

      const focusItem = reading.cards.find(c => c.slotIndex === focusedSlot) || reading.cards[0];
      if (focusItem) {
        spotlight.innerHTML = `
          <div class="tarot-spotlight-head">
            <span class="tarot-spotlight-pos">${focusItem.position}</span>
            <span class="tarot-spotlight-orient" data-reversed="${focusItem.reversed ? 'true' : 'false'}">${focusItem.orientation} · ${focusItem.card.element}元素</span>
          </div>
          <h3>${focusItem.card.numeral} · ${focusItem.card.zhName} <small lang="en">${focusItem.card.enName}</small></h3>
          <p class="tarot-keywords">${focusItem.keywords.map(k => `<span>${k}</span>`).join('')}</p>
          <p class="tarot-spotlight-text">${focusItem.interpretation}</p>
          <p class="tarot-spotlight-omen">「${focusItem.card.omenQuote}」</p>`;
      }

      find('.tarot-details').innerHTML = reading.cards.map(item => `
        <article id="tarot-detail-${item.slotIndex}" data-slot="${item.slotIndex}" tabindex="-1" class="tarot-detail${focusedSlot === item.slotIndex ? ' tarot-is-selected' : ''}">
          <img class="tarot-detail-thumb${item.reversed ? ' tarot-reversed' : ''}" src="${ASSET_ROOT + item.card.file}" alt="">
          <div class="tarot-detail-copy">
            <p class="tarot-detail-position">${item.position} <span>${item.orientation}</span></p>
            <h4>${item.card.numeral} · ${item.card.zhName}</h4>
            <p class="tarot-detail-brief">${item.keywords.join(' · ')}</p>
          </div>
        </article>`).join('');

      const verdict = find('.tarot-verdict');
      verdict.hidden = !complete;
      find('.tarot-reading-actions').hidden = !complete;
      if (complete) {
        verdict.innerHTML = '<h3>庄园谏言</h3>' + reading.paragraphs.map(text => '<p>' + escape(text) + '</p>').join('') +
          '<blockquote>「' + escape(reading.quote) + '」</blockquote>';
      }
      find('.tarot-deep').hidden = !reading.deepReading;
      find('.tarot-deep p').textContent = reading.deepReading ?? '';
      find('.tarot-deep-controls').hidden = Boolean(reading.deepReading) && !request;
      action('deep').disabled = Boolean(request) || Boolean(reading.deepReading) || !complete;
      const deepTab = parlorEl.querySelector('[data-tarot="tab"][data-tab="deep"]');
      if (deepTab) deepTab.hidden = !complete;

      syncShowcase();
      renderFollowup();
      syncTabs();
    }

    function updateTable(newlyRevealedIndices = []) {
      const act = computeAct();
      const revealed = session?.slots.filter(slot => slot.revealed).length ?? 0;

      parlorEl.dataset.act = act;
      action('reset').hidden = act === 'threshold';
      vortex.hidden = act !== 'shuffling';
      fanWell.hidden = act !== 'drawing';
      const showFoot = act === 'drawing' || act === 'drawn';
      stageFoot.hidden = !showFoot;
      actions.hidden = !showFoot;
      action('quick').hidden = act !== 'drawing';
      action('reveal').hidden = act !== 'drawn';
      action('peek-reading').hidden = !(act === 'drawn' && revealed > 0);
      stageSection.hidden = act === 'reading';
      readingStage.hidden = act !== 'reading';

      setRingsSpinning(act === 'shuffling' || act === 'drawing' || Boolean(request) || Boolean(followupRequest));

      if (session) {
        for (const button of fan.children) {
          button.disabled = session.slots.some(slot => slot.pick?.deckSlot === Number(button.dataset.index));
        }
        updateSlots(newlyRevealedIndices);
        const nextUnpicked = session.slots.findIndex(slot => !slot.pick);
        for (let idx = 0; idx < slots.children.length; idx++) {
          slots.children[idx].querySelector('.tarot-empty-card')?.classList.toggle('is-next-seat', idx === nextUnpicked && act === 'drawing');
        }
      }

      refreshArchiveCount();
    }

    function focusSlot(slotIndex) {
      if (!reading?.cards?.length) return;
      focusedSlot = slotIndex;
      updateSlots();
      showReading();
    }

    function finishRevealTransition(delayMs) {
      if (delayMs <= 0 || isReduced() || !active) {
        savoringReveal = false;
        manualReadingMode = false;
        updateTable();
        showReading();
        return;
      }
      savoringReveal = true;
      updateTable();
      savorTimer = setTimeout(() => {
        savorTimer = 0;
        savoringReveal = false;
        manualReadingMode = false;
        updateTable();
        showReading();
      }, delayMs);
    }

    function interpret(newlyRevealedIndices = []) {
      reading = engine.synthesizeReading(session, { persona });
      if (session.phase === 'revealed') {
        if (focusedSlot === null) focusedSlot = reading.cards[0]?.slotIndex ?? null;
        engine.saveReading(reading);
        const delay = newlyRevealedIndices.length > 1
          ? 700 + (newlyRevealedIndices.length - 1) * 150
          : 660;
        finishRevealTransition(delay);
        return;
      }
      updateTable(newlyRevealedIndices);
    }

    function clearReading() {
      clearTimers();
      request?.abort();
      followupRequest?.abort();
      request = null;
      followupRequest = null;
      reading = null;
      focusedSlot = null;
      followupTurns = [];
      activeTab = 'overview';
      manualReadingMode = false;
      springEngine.clear();
      modelLink.hidden = true;
      actionStatus.textContent = '';
      fan.replaceChildren();
      vortex.replaceChildren();
    }

    function resetToThreshold() {
      clearReading();
      session = null;
      updatePersona();
      laySlots();
      updateTable();
    }

    function buildVortexCards() {
      vortex.innerHTML = Array.from({ length: 14 }, (_, i) => {
        const deg = (i / 14) * 360;
        return `<span class="tarot-vortex-card" style="--orbit-deg:${deg.toFixed(1)}deg;--orbit-i:${i}"></span>`;
      }).join('');
    }

    function shuffle() {
      clearReading();
      persona = dress();
      session = engine.layDeck(engine.createSession(form.elements.spread.value, form.elements.question.value));
      updatePersona();
      laySlots();
      layFan();
      audio.playDeal();

      if (!isReduced() && active) {
        isShuffling = true;
        buildVortexCards();
        updateTable();
        fxCanvas.shuffleRing();
        shuffleTimer = setTimeout(() => {
          shuffleTimer = 0;
          isShuffling = false;
          vortex.replaceChildren();
          updateTable();
        }, 780);
      } else {
        updateTable();
      }
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      shuffle();
    });

    form.elements.spread.forEach(control => control.addEventListener('change', () => {
      if (session) {
        session = null;
        clearReading();
        updatePersona();
      }
      laySlots();
      updateTable();
    }));

    function showArchive() {
      const list = find('.tarot-archive-list');
      const entries = engine.listReadings().flatMap(saved => {
        const restored = engine.restoreSession(saved);
        return restored ? [engine.synthesizeReading(restored, { persona: saved.persona })] : [];
      });
      list.innerHTML = entries.length ? entries.map(saved => `
        <article class="tarot-archive-entry">
          <div class="tarot-archive-entry-head">
            <h3>${saved.spreadTitle}</h3>
            <time datetime="${escape(saved.date)}">✦ ${escape(saved.date)}</time>
          </div>
          <p class="tarot-archive-cards">${saved.cards.map(item => `<span class="tarot-archive-chip" data-reversed="${item.reversed ? 'true' : 'false'}">${item.card.zhName}<em>${item.orientation}</em></span>`).join('')}</p>
          <div class="tarot-archive-entry-actions">
            <button type="button" class="tarot-archive-restore" data-tarot="restore" data-seal="${escape(saved.id)}">重看此局</button>
            <button type="button" class="tarot-archive-delete" data-tarot="delete" data-seal="${escape(saved.id)}">删除</button>
          </div>
        </article>`).join('') : '<p class="tarot-archive-empty">卷宗尚空。完整揭晓的牌阵会收入此处。</p>';
    }

    function restore(id) {
      const saved = engine.listReadings().find(item => item.id === id);
      const restored = engine.restoreSession(saved);
      if (!restored) return;
      clearReading();
      session = restored;
      persona = saved.persona === 'dark' ? 'dark' : 'classic';
      form.elements.spread.value = session.spreadId;
      form.elements.question.value = session.question;
      reading = engine.synthesizeReading(session, { persona });
      if (typeof saved.deepReading === 'string') reading.deepReading = saved.deepReading;
      focusedSlot = reading.cards[0]?.slotIndex ?? null;
      archive.close();
      updatePersona();
      laySlots();
      updateTable();
      showReading();
      spreadStrip.querySelector('button')?.focus();
    }

    function buildOfflineDeepReading(selected) {
      if (!selected) return '';
      const dark = selected.persona === 'dark';
      const lead = selected.question
        ? (dark
          ? `关于「${selected.question}」，${selected.spreadTitle}已经把暗处的纹路铺在台面上。`
          : `循着你默念的「${selected.question}」，${selected.spreadTitle}铺开的各席彼此呼应。`)
        : (dark
          ? `无题而启的${selected.spreadTitle}，往往映出此刻最不肯妥协的那一面。`
          : `未落成句的心意已收进这局${selected.spreadTitle}，且看牌面如何作答。`);
      const seatLines = selected.cards.map(item => {
        const keywords = Array.isArray(item.keywords) && item.keywords.length
          ? `（关键词：${item.keywords.slice(0, 3).join(' · ')}）`
          : '';
        const body = item.interpretation || item.voice || item.meaning || '';
        return `「${item.position}」落定${item.card.zhName}${item.orientation}${keywords}：${body}`;
      }).join('\n');
      const closingQuote = selected.quote
        ? `箴言：「${selected.quote}」`
        : (selected.closing || (dark ? '先守住眼前能握稳的一端，余下的静候潮退。' : '不妨先顺着最明晰的一处微光慢慢落子。'));
      const tail = [selected.summary || '', closingQuote].filter(Boolean).join('\n');
      return [lead, seatLines, tail.trim()].filter(Boolean).join('\n\n');
    }

    async function seekDeeper() {
      const selected = reading;
      const controller = new AbortController();
      request = controller;
      action('deep').disabled = true;
      modelLink.hidden = true;
      setRingsSpinning(true);
      actionStatus.textContent = '玫瑰之女正在细读星盘与牌阵…';
      const deepBox = find('.tarot-deep');
      const deepPara = deepBox.querySelector('p');
      try {
        const config = await room?.readAIConfig?.();
        if (controller.signal.aborted) return;
        if (!config) {
          const offlineText = buildOfflineDeepReading(selected);
          deepBox.hidden = false;
          deepPara.textContent = '';
          const reply = manorAI?.streamOfflineText
            ? await manorAI.streamOfflineText(offlineText, {
              signal: controller.signal,
              onDelta(_, full) {
                if (!controller.signal.aborted && reading === selected) deepPara.textContent = full;
              }
            })
            : offlineText;
          if (controller.signal.aborted) return;
          selected.deepReading = reply || offlineText;
          deepPara.textContent = selected.deepReading;
          engine.saveReading(selected);
          actionStatus.textContent = '已为你呈上离线牌阵深读（可在 Settings 配置 AI 模型以解锁实时长卷手写）。';
          modelLink.hidden = false;
          return;
        }
        const { systemPrompt, userPrompt } = engine.buildAIPrompt(session, { persona: selected.persona });
        const summary = manorAI?.formatContextSummary(manorAI.collectManorContext());
        const enrichedSystem = summary ? `${systemPrompt}\n\n[庄园现时记忆]\n${summary}` : systemPrompt;
        deepBox.hidden = false;
        deepPara.textContent = '';
        const reply = manorAI?.streamReply
          ? await manorAI.streamReply({
            config,
            messages: [{ role: 'user', content: userPrompt }],
            instruction: enrichedSystem,
            tokenLimit: 1400,
            signal: controller.signal,
            onDelta(_, full) {
              if (!controller.signal.aborted && reading === selected) deepPara.textContent = full;
            }
          })
          : await room.requestModelReply(config, [{ role: 'user', content: userPrompt }],
            controller.signal, enrichedSystem, 1400);
        if (controller.signal.aborted) return;
        selected.deepReading = reply || deepPara.textContent;
        engine.saveReading(selected);
        actionStatus.textContent = '玫瑰之女已落笔解牌。';
      } catch {
        if (!controller.signal.aborted) {
          const offlineText = buildOfflineDeepReading(selected);
          deepBox.hidden = false;
          deepPara.textContent = offlineText;
          selected.deepReading = offlineText;
          engine.saveReading(selected);
          actionStatus.textContent = '实时模型暂未连通，已自动切换为离线牌阵深读。';
          modelLink.hidden = false;
        }
      } finally {
        if (request === controller) {
          request = null;
          updateTable();
          showReading();
        }
      }
    }

    async function submitFollowup(promptText) {
      const q = String(promptText ?? '').trim();
      if (!q || !reading || followupRequest || followupTurns.length >= 3) return;
      const focusItem = reading.cards.find(c => c.slotIndex === focusedSlot) || null;
      const turn = {
        focus: focusItem ? `${focusItem.position}·${focusItem.card.zhName}` : '整副牌阵',
        q,
        a: ''
      };
      followupTurns.push(turn);
      followupForm.elements.followup.value = '';
      const controller = new AbortController();
      followupRequest = controller;
      setRingsSpinning(true);
      renderFollowup();
      const targetPara = followupThread.lastElementChild?.querySelector('.tarot-followup-a');
      try {
        const config = await room?.readAIConfig?.();
        const manorCtx = manorAI?.collectManorContext();
        if (config && manorAI?.streamReply) {
          const { systemPrompt, messages } = manorAI.buildTarotFollowupPrompt({
            reading,
            focusCard: focusItem,
            history: followupTurns.slice(0, -1),
            question: q,
            persona,
            context: manorCtx
          });
          turn.a = await manorAI.streamReply({
            config,
            messages,
            instruction: systemPrompt,
            tokenLimit: 520,
            signal: controller.signal,
            onDelta(_, full) {
              if (!controller.signal.aborted && targetPara) targetPara.textContent = full;
            }
          });
        } else if (manorAI?.streamOfflineText) {
          const offlineText = manorAI.offlineTarotFollowup({
            reading,
            focusCard: focusItem,
            question: q,
            persona,
            context: manorCtx
          });
          turn.a = await manorAI.streamOfflineText(offlineText, {
            signal: controller.signal,
            onDelta(_, full) {
              if (!controller.signal.aborted && targetPara) targetPara.textContent = full;
            }
          });
        } else {
          turn.a = focusItem
            ? `「${focusItem.position}」的${focusItem.card.zhName}正提醒着${focusItem.keywords.slice(0, 2).join('与')}。`
            : reading.summary;
        }
      } catch {
        if (!controller.signal.aborted) {
          turn.a = manorAI?.offlineTarotFollowup?.({ reading, focusCard: focusItem, question: q, persona })
            || '灯影微晃，且先依循主牌所示迈出眼下这一步。';
        }
      } finally {
        if (followupRequest === controller) {
          followupRequest = null;
          updateTable();
          renderFollowup();
        }
      }
    }

    followupForm.addEventListener('submit', event => {
      event.preventDefault();
      submitFollowup(followupForm.elements.followup.value);
    });

    async function sealReading(button, kind) {
      const selected = reading;
      button.disabled = true;
      actionStatus.textContent = kind === 'poster' ? '正在绘制占卜海报…' : '正在誊录书卷…';
      try {
        if (kind === 'poster') await poster.downloadPoster(selected);
        else await room.saveChroniclePost({ ...engine.formatChronicleNote(selected), id: selected.id, created: selected.created });
        const message = kind === 'poster' ? '占卜海报已交付下载。' : '此局已收入书卷档案。';
        if (reading === selected) actionStatus.textContent = message;
        context.showToast?.(message);
      } catch {
        if (reading === selected) actionStatus.textContent = kind === 'poster'
          ? '海报未能绘成，请稍后重试。' : '书卷尚未收录，请稍后重试。';
      } finally {
        button.disabled = false;
      }
    }

    section.addEventListener('click', event => {
      const detailArticle = event.target.closest('.tarot-detail[data-slot]');
      if (detailArticle && !event.target.closest('button, a, input')) {
        focusSlot(Number(detailArticle.dataset.slot));
        return;
      }
      const button = event.target.closest('button[data-tarot]');
      if (!button || button.disabled) return;
      const kind = button.dataset.tarot;
      const index = Number(button.dataset.index);

      if (kind === 'start-deck') {
        shuffle();
      } else if (kind === 'reset') {
        resetToThreshold();
      } else if (kind === 'persona') {
        const nextPersona = atmosphere ? atmosphere.togglePersona() : (persona === 'dark' ? 'classic' : 'dark');
        persona = nextPersona;
        updatePersona();
        if (reading && (session?.phase === 'revealed' || manualReadingMode)) {
          const keptDeep = reading.deepReading;
          reading = engine.synthesizeReading(session, { persona });
          if (keptDeep) reading.deepReading = keptDeep;
          showReading();
        }
      } else if (kind === 'tab') {
        activeTab = button.dataset.tab || 'overview';
        syncTabs();
      } else if (kind === 'focus-slot') {
        focusSlot(index);
      } else if (kind === 'peek-reading') {
        manualReadingMode = true;
        updateTable();
        showReading();
      } else if (kind === 'back-to-altar') {
        manualReadingMode = false;
        updateTable();
      } else if (kind === 'archive') {
        find('.tarot-archive-status').textContent = '';
        showArchive();
        archive.showModal();
      } else if (kind === 'delete') {
        const entry = button.closest('.tarot-archive-entry');
        const focusTarget = entry.nextElementSibling || entry.previousElementSibling;
        if (reading?.id === button.dataset.seal && request) {
          request.abort();
          request = null;
          action('deep').disabled = false;
          actionStatus.textContent = '';
        }
        engine.deleteReading(button.dataset.seal);
        entry.remove();
        refreshArchiveCount();
        if (!focusTarget) showArchive();
        (focusTarget?.querySelector('button') ?? archive.querySelector('button')).focus();
        find('.tarot-archive-status').textContent = '此局已从占卜卷宗移除。';
      } else if (kind === 'restore') {
        restore(button.dataset.seal);
      } else if (kind === 'renew') {
        shuffle();
      } else if (kind === 'draw') {
        const targetSlotIdx = session?.slots.findIndex(s => !s.pick) ?? -1;
        if (targetSlotIdx >= 0 && engine.pickCard(session, index)) {
          audio.playDeal();
          updateTable();
          const seatEl = slots.children[targetSlotIdx]?.firstElementChild;
          if (seatEl && !isReduced()) {
            seatEl.classList.add('tarot-seat-arriving');
            flyCardGhost(button, seatEl, 0, () => {
              seatEl.classList.remove('tarot-seat-arriving');
              const pt = centerCoordsOf(seatEl);
              if (pt) fxCanvas.burst(pt.x, pt.y, false, 14);
            });
          }
          if (session.phase === 'drawn') {
            slots.querySelector('button')?.focus();
          } else if (event.detail === 0) {
            const available = [...fan.querySelectorAll('button:not(:disabled)')];
            (available.find(card => Number(card.dataset.index) > index) ?? available[0])?.focus();
          }
        }
      } else if (kind === 'quick') {
        const unpickedSlotIndices = session.slots
          .map((s, idx) => (s.pick ? -1 : idx))
          .filter(idx => idx >= 0);
        engine.quickDraw(session);
        audio.playDeal();
        updateTable();
        unpickedSlotIndices.forEach((slotIdx, step) => {
          const pickedDeckIdx = session.slots[slotIdx]?.pick?.deckSlot;
          const fanCard = fan.querySelector(`[data-index="${pickedDeckIdx}"]`);
          const seatEl = slots.children[slotIdx]?.firstElementChild;
          if (seatEl && fanCard && !isReduced()) {
            seatEl.classList.add('tarot-seat-arriving');
            flyCardGhost(fanCard, seatEl, step * 85, () => {
              seatEl.classList.remove('tarot-seat-arriving');
              const pt = centerCoordsOf(seatEl);
              if (pt) fxCanvas.burst(pt.x, pt.y, false, 12);
            });
          }
        });
        action('reveal')?.focus();
      } else if (kind === 'flip') {
        if (engine.revealSlot(session, index)) {
          focusedSlot = index;
          const isRev = Boolean(session.slots[index]?.pick?.reversed);
          audio.playReveal(isRev);
          const pt = centerCoordsOf(button);
          if (pt) fxCanvas.burst(pt.x, pt.y, isRev, 20);
          interpret([index]);
        } else {
          focusSlot(index);
        }
      } else if (kind === 'reveal') {
        const unrevealed = session.slots
          .map((s, idx) => (!s.revealed ? idx : -1))
          .filter(idx => idx >= 0);
        engine.revealAll(session);
        if (unrevealed.length) {
          focusedSlot = focusedSlot ?? unrevealed[0];
          unrevealed.forEach((slotIdx, order) => {
            const seatEl = slots.children[slotIdx]?.firstElementChild;
            const isRev = Boolean(session.slots[slotIdx]?.pick?.reversed);
            setTimeout(() => {
              if (!active || !session) return;
              audio.playReveal(isRev);
              const pt = centerCoordsOf(seatEl);
              if (pt) fxCanvas.burst(pt.x, pt.y, isRev, 18);
            }, order * 150 + 200);
          });
          interpret(unrevealed);
        }
      } else if (kind === 'deep') {
        seekDeeper();
      } else if (kind === 'poster' || kind === 'chronicle') {
        sealReading(button, kind);
      } else if (kind === 'cycle-focus' && reading?.cards?.length) {
        const order = [null, ...reading.cards.map(c => c.slotIndex)];
        const idx = order.indexOf(focusedSlot);
        focusSlot(order[(idx + 1) % order.length]);
      } else if (kind === 'starter') {
        submitFollowup(button.dataset.prompt);
      }
    });

    section.addEventListener('pointermove', event => {
      if (!active || isReduced()) return;
      if (event.pointerType === 'mouse') {
        const secRect = section.getBoundingClientRect();
        if (secRect.width && secRect.height) {
          fxCanvas.setMouse(
            ((event.clientX - secRect.left) / secRect.width - 0.5) * 2,
            ((event.clientY - secRect.top) / secRect.height - 0.5) * 2
          );
        }
      }
      if (event.pointerType === 'mouse') {
        const tiltTarget = event.target.closest('.tarot-card-3d.tarot-is-revealed, .tarot-hero-card, .tarot-deck-stack');
        if (tiltTarget) {
          const maxTilt = tiltTarget.classList.contains('tarot-deck-stack') ? 10 : 14;
          springEngine.aim(tiltTarget, event.clientX, event.clientY, maxTilt);
        }
        const fanContainer = event.target.closest('.tarot-fan');
        if (fanContainer) {
          const hoveredBtn = event.target.closest('.tarot-fan-card:not(:disabled)');
          if (hoveredBtn) applyFanWave(Number(hoveredBtn.dataset.index));
        }
      }
    }, { passive: true });

    section.addEventListener('pointerout', event => {
      const tiltTarget = event.target.closest('.tarot-card-3d, .tarot-hero-card, .tarot-deck-stack');
      if (tiltTarget && (!(event.relatedTarget instanceof Node) || !tiltTarget.contains(event.relatedTarget))) {
        springEngine.release(tiltTarget);
      }
      const fanEl = event.target.closest('.tarot-fan');
      if (fanEl && (!(event.relatedTarget instanceof Node) || !fanEl.contains(event.relatedTarget))) {
        applyFanWave(-1);
      }
    });

    fan.addEventListener('focusin', event => {
      const btn = event.target.closest('.tarot-fan-card:not(:disabled)');
      if (btn) applyFanWave(Number(btn.dataset.index));
    });

    fan.addEventListener('focusout', event => {
      if (!(event.relatedTarget instanceof Node) || !fan.contains(event.relatedTarget)) {
        applyFanWave(-1);
      }
    });

    if (atmosphere) {
      globalThis.window?.addEventListener(atmosphere.PERSONA_EVENT, () => {
        if (!session) updatePersona();
      });
    }

    updatePersona();
    laySlots();
    updateTable();

    return {
      section,
      revisit(bridge) {
        context = bridge;
        room = window.RoseRoomData;
        updatePersona();
        refreshArchiveCount();
      },
      setActive(value) {
        active = Boolean(value);
        section.classList.toggle('tarot-attended', active);
        fxCanvas.setActive(active);
        parallax?.setActive(active);
        springEngine.setActive(active);
        if (!active) {
          clearTimers();
          if (vortex.children.length) vortex.replaceChildren();
          updateTable();
          if (section.hidden && archive.open) archive.close();
        }
      }
    };
  }

  function render(section, bridge = {}) {
    if (!section) return;
    if (parlor?.section !== section) parlor = buildParlor(section, bridge);
    else parlor.revisit(bridge);
  }

  function setActive(active) {
    parlor?.setActive(Boolean(active));
  }

  const api = { render, setActive };
  if (node) module.exports = api;
  if (typeof window !== 'undefined') window.RoseTarotView = api;
})();
