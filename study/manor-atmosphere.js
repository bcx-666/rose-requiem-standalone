(() => {
  'use strict';

  const PERSONA_EVENT = 'rose-persona-change';
  const PERSONA_KEY = 'rose_requiem_room_v1/persona';
  const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
  const isReducedMotion = () => Boolean(window.matchMedia?.(REDUCED_QUERY).matches);
  let memoryPersona = 'classic';

  function getPersona() {
    try {
      const saved = window.localStorage?.getItem?.(PERSONA_KEY);
      if (saved === 'dark' || saved === 'classic') {
        memoryPersona = saved;
        return saved;
      }
    } catch {}
    return memoryPersona;
  }

  function setPersona(next) {
    const persona = next === 'dark' ? 'dark' : 'classic';
    memoryPersona = persona;
    try {
      window.localStorage?.setItem?.(PERSONA_KEY, persona);
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent(PERSONA_EVENT, { detail: { persona } }));
    } catch {}
    return persona;
  }

  function togglePersona() {
    return setPersona(getPersona() === 'dark' ? 'classic' : 'dark');
  }

  function attachParallax(container, layerSelector = '[data-parallax-depth]') {
    if (!container) return { setActive() {}, destroy() {} };
    let active = false;
    let frame = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const motion = window.matchMedia?.(REDUCED_QUERY);

    const resolveLayers = () => typeof layerSelector === 'string'
      ? [...container.querySelectorAll(layerSelector)]
      : (Array.isArray(layerSelector) ? layerSelector : []);

    function applyTransform(x, y) {
      container.style.setProperty('--mx-shift', `${x.toFixed(2)}px`);
      container.style.setProperty('--my-shift', `${y.toFixed(2)}px`);
      for (const layer of resolveLayers()) {
        const depth = Number(layer.dataset.parallaxDepth) || 1;
        layer.style.transform = `translate3d(${(x * depth).toFixed(2)}px, ${(y * depth).toFixed(2)}px, 0)`;
      }
    }

    function step() {
      frame = 0;
      if (!active || document.hidden || isReducedMotion()) {
        cx = 0;
        cy = 0;
        applyTransform(0, 0);
        return;
      }
      cx += (tx - cx) * 0.11;
      cy += (ty - cy) * 0.11;
      applyTransform(cx, cy);
      if (Math.abs(tx - cx) > 0.04 || Math.abs(ty - cy) > 0.04) {
        frame = window.requestAnimationFrame(step);
      }
    }

    function onMove(event) {
      if (!active || document.hidden || isReducedMotion() || (event.pointerType && event.pointerType !== 'mouse')) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      tx = Math.max(-1, Math.min(1, nx)) * 5;
      ty = Math.max(-1, Math.min(1, ny)) * 3;
      if (!frame) frame = window.requestAnimationFrame(step);
    }

    function onLeave() {
      tx = 0;
      ty = 0;
      if (active && !isReducedMotion() && !frame) frame = window.requestAnimationFrame(step);
    }

    function onMotionChange() {
      if (isReducedMotion()) {
        tx = 0;
        ty = 0;
        cx = 0;
        cy = 0;
        applyTransform(0, 0);
      }
    }

    container.addEventListener('pointermove', onMove, { passive: true });
    container.addEventListener('pointerleave', onLeave);
    motion?.addEventListener?.('change', onMotionChange);

    return {
      setActive(next) {
        active = Boolean(next);
        if (!active || isReducedMotion()) {
          tx = 0;
          ty = 0;
          cx = 0;
          cy = 0;
          window.cancelAnimationFrame(frame);
          frame = 0;
          applyTransform(0, 0);
        }
      },
      destroy() {
        active = false;
        window.cancelAnimationFrame(frame);
        frame = 0;
        container.removeEventListener('pointermove', onMove);
        container.removeEventListener('pointerleave', onLeave);
        motion?.removeEventListener?.('change', onMotionChange);
      }
    };
  }

  function createDustCanvas(canvas, options = {}) {
    if (!canvas) return { setActive() {}, setTint() {}, burst() {}, destroy() {} };
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch {}
    if (!ctx) return { setActive() {}, setTint() {}, burst() {}, destroy() {} };

    const count = Math.max(8, Math.min(80, options.count || 34));
    const baseSpeed = Number.isFinite(options.speed) ? options.speed : 1;
    let tintMode = options.tint === 'dark' ? 'dark' : 'classic';
    let active = false;
    let frame = 0;
    let lastStamp = 0;
    const motion = window.matchMedia?.(REDUCED_QUERY);

    const motes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 73 + 19) % 101) / 101,
      y: ((i * 41 + 11) % 97) / 97,
      r: 0.9 + (i % 5) * 0.42,
      speed: (0.014 + (i % 7) * 0.004) * baseSpeed,
      phase: i * 1.97
    }));
    const bursts = [];

    function resize() {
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
        if (active) resize();
      });
      observer.observe(canvas);
    }

    function rgbFor(mode) {
      if (options.color) return options.color;
      return mode === 'dark' ? '176, 206, 245' : '240, 206, 142';
    }

    function draw(stamp) {
      const dims = resize();
      if (!dims) return;
      const { w, h } = dims;
      ctx.clearRect(0, 0, w, h);
      const sec = stamp / 1000;
      const rgb = rgbFor(tintMode);

      for (const m of motes) {
        const py = ((m.y - sec * m.speed) % 1 + 1) % 1 * h;
        const px = ((m.x * w + Math.sin(sec * 0.55 + m.phase) * 18) + w) % w;
        const alpha = 0.16 + 0.24 * (0.5 + 0.5 * Math.sin(sec * 1.4 + m.phase));
        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        const age = (stamp - b.born) / 1000;
        if (age >= b.life) {
          bursts.splice(i, 1);
          continue;
        }
        const progress = age / b.life;
        const alpha = (1 - progress) * 0.78;
        const x = b.x + b.vx * age;
        const y = b.y + b.vy * age + 28 * age * age;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b.rot + age * b.spin);
        ctx.fillStyle = b.color || `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.size * 1.3, b.size * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function loop(stamp) {
      if (!active || document.hidden || isReducedMotion()) {
        frame = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      if (stamp - lastStamp >= 1000 / 30) {
        draw(stamp);
        lastStamp = stamp;
      }
      frame = window.requestAnimationFrame(loop);
    }

    function sync() {
      if (active && !document.hidden && !isReducedMotion()) {
        if (!frame) frame = window.requestAnimationFrame(loop);
      } else {
        window.cancelAnimationFrame(frame);
        frame = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    motion?.addEventListener?.('change', sync);

    return {
      setActive(next) {
        active = Boolean(next);
        sync();
      },
      setTint(mode) {
        tintMode = mode === 'dark' ? 'dark' : 'classic';
      },
      burst(xNorm = 0.5, yNorm = 0.5, color) {
        if (!active || isReducedMotion()) return;
        const dims = resize();
        if (!dims) return;
        const now = performance.now();
        const ox = dims.w * xNorm;
        const oy = dims.h * yNorm;
        for (let i = 0; i < 12; i++) {
          const angle = (Math.PI * 2 * i) / 12 + (i % 3) * 0.18;
          const speed = 28 + (i % 5) * 14;
          bursts.push({
            x: ox,
            y: oy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 36,
            rot: angle,
            spin: (i % 2 ? 1 : -1) * 2.4,
            size: 3.2 + (i % 3) * 1.2,
            life: 0.95 + (i % 4) * 0.18,
            born: now,
            color: color || null
          });
        }
      },
      destroy() {
        active = false;
        window.cancelAnimationFrame(frame);
        frame = 0;
        observer?.disconnect();
        motion?.removeEventListener?.('change', sync);
      }
    };
  }

  const api = {
    PERSONA_EVENT,
    getPersona,
    setPersona,
    togglePersona,
    attachParallax,
    createDustCanvas
  };
  window.RoseManorAtmosphere = api;
})();
