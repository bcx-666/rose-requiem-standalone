/* Live obsidian-and-gold pocket watch overlay registered to the 4K Rose Requiem cover plate. */
(() => {
  'use strict';
  const root = document.documentElement;
  const svg = document.getElementById('paper-clock');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const WIDTH = 3840, HEIGHT = 2160;
  const cx = 2636, cy = 998, dialR = 459;
  const escX = 2636, escY = 1244, escR = 178;
  const polar = (r, a, x = cx, y = cy) => ({x: x + r * Math.sin(a), y: y - r * Math.cos(a)});
  const point = p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;

  function gear(teeth, radius, spokes, reverse, period) {
    const pts = [];
    for (let t = 0; t < teeth; t++) {
      for (const [offset, factor] of [[0,.83],[.15,.83],[.27,1],[.62,1],[.74,.83]]) {
        pts.push(point(polar(radius * factor, (t + offset) * Math.PI * 2 / teeth, 0, 0)));
      }
    }
    let holes = '';
    for (let i = 0; i < spokes; i++) {
      const p = polar(radius * .5, i * Math.PI * 2 / spokes, 0, 0);
      holes += `<circle cx="${p.x}" cy="${p.y}" r="${radius * .18}" fill="var(--gear-dark)" stroke="var(--gear-line)" stroke-width="1.6"/>`;
    }
    return `<g class="gear-rotor" data-ratio="${66/period}" data-direction="${reverse ? -1 : 1}"><path d="M${pts.join('L')}Z" fill="url(#gear-metal)" stroke="var(--gear-line)" stroke-width="1.6"/><circle r="${radius * .68}" fill="none" stroke="var(--gear-line)" stroke-width="1.5"/>${holes}<circle r="${radius * .2}" fill="var(--steel-mid)" stroke="var(--steel-low)" stroke-width="1.4"/><circle r="5.5" fill="var(--gear-dark)"/></g>`;
  }

  let guilloche = '';
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    guilloche += `<path d="M${point(polar(228, a))}L${point(polar(280, a))}" stroke="var(--steel-mid)" stroke-width="1" opacity=".1"/>`;
  }
  for (const r of [398, 392, 294, 280, 228]) {
    guilloche += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--steel-mid)" stroke-opacity=".14" stroke-width="1.2"/>`;
  }

  let ticks = '', numerals = '';
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    if (i % 5 === 0) {
      const p = polar(426, a);
      ticks += `<polygon points="${p.x},${p.y-7} ${p.x+6},${p.y} ${p.x},${p.y+7} ${p.x-6},${p.y}" fill="var(--dial-ink)" opacity=".88"/>`;
    } else {
      ticks += `<path d="M${point(polar(421,a))}L${point(polar(433,a))}" stroke="var(--dial-ink)" stroke-width="2" opacity=".55"/>`;
    }
  }
  const roman = ['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'];
  roman.forEach((n, i) => {
    if (i >= 5 && i <= 7) return;
    const p = polar(350, i * Math.PI / 6);
    numerals += `<text class="dial-number" x="${p.x}" y="${p.y + 6}">${n}</text>`;
  });

  svg.innerHTML = `<defs>
    <radialGradient id="face" cx="42%" cy="32%" r="72%"><stop stop-color="#201627"/><stop offset=".62" stop-color="var(--dial)"/><stop offset="1" stop-color="var(--dial-edge)"/></radialGradient>
    <radialGradient id="dial-recess" cx="52%" cy="54%" r="54%"><stop offset=".76" stop-color="#040108" stop-opacity="0"/><stop offset=".92" stop-color="#040108" stop-opacity=".62"/><stop offset="1" stop-color="#020005" stop-opacity=".88"/></radialGradient>
    <radialGradient id="crystal-dome-sheen" cx="34%" cy="24%" r="58%"><stop stop-color="#fff4e6" stop-opacity=".18"/><stop offset=".45" stop-color="#e8cb9b" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="silver" x1=".1" x2=".9" y2="1"><stop stop-color="var(--steel-hi)"/><stop offset=".3" stop-color="var(--steel-mid)"/><stop offset=".5" stop-color="var(--steel-hi)"/><stop offset=".76" stop-color="var(--steel-low)"/><stop offset="1" stop-color="var(--steel-mid)"/></linearGradient>
    <linearGradient id="gear-metal" x1="0" x2=".85" y2="1"><stop stop-color="var(--steel-hi)"/><stop offset=".45" stop-color="var(--gear-light)"/><stop offset="1" stop-color="var(--steel-low)"/></linearGradient>
    <radialGradient id="chamber"><stop stop-color="#240b16"/><stop offset=".68" stop-color="#13070e"/><stop offset="1" stop-color="#080307"/></radialGradient>
    <radialGradient id="dial-glass-light"><stop stop-color="#f6e5c8" stop-opacity=".22"/><stop offset=".35" stop-color="#e4c593" stop-opacity=".09"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="hour-chamber-light"><stop stop-color="#d45870" stop-opacity=".75"/><stop offset="1" stop-color="#8e273d" stop-opacity="0"/></radialGradient>
    <filter id="hand-shadow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="6" dy="10" stdDeviation="5.5" flood-color="var(--hand-shadow)" flood-opacity=".82"/></filter>
    <filter id="dial-enamel" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="7" result="n"/><feColorMatrix type="matrix" values="0 0 0 0 .9 0 0 0 0 .82 0 0 0 0 .7 0 0 0 .045 0" in="n"/></filter>
    <clipPath id="mechanics-window"><circle cx="${escX}" cy="${escY}" r="${escR}"/></clipPath>
    <clipPath id="dial-glass-clip"><circle cx="${cx}" cy="${cy}" r="${dialR - 4}"/></clipPath>
  </defs>
  <g class="clock-layer clock-face">
    <circle cx="${cx}" cy="${cy}" r="${dialR}" fill="url(#face)" stroke="#7e5f3e" stroke-width="5"/>
    <circle cx="${cx}" cy="${cy}" r="${dialR - 3}" fill="url(#dial-recess)"/>
    <circle cx="${cx}" cy="${cy}" r="${dialR - 4}" filter="url(#dial-enamel)" opacity=".9" clip-path="url(#dial-glass-clip)"/>
    <circle cx="${cx}" cy="${cy}" r="${dialR - 10}" fill="none" stroke="var(--steel-mid)" stroke-opacity=".46" stroke-width="1.8"/>
    <path d="M${cx - dialR + 90} ${cy + dialR - 102} A${dialR - 12} ${dialR - 12} 0 0 0 ${cx + dialR - 92} ${cy - dialR + 106}" fill="none" stroke="var(--steel-hi)" stroke-opacity=".22" stroke-width="1.6"/>
    ${guilloche}${ticks}${numerals}
    <text class="dial-signature" x="${cx}" y="${cy - 176}">ROSE REQUIEM</text>
    <text class="dial-submark" x="${cx}" y="${cy - 142}">VIII · XLV</text>
    <circle cx="${escX}" cy="${escY}" r="${escR + 7}" fill="#140910" stroke="url(#silver)" stroke-width="7"/>
    <g clip-path="url(#mechanics-window)">
      <circle cx="${escX}" cy="${escY}" r="${escR}" fill="url(#chamber)"/>
      <g transform="translate(${escX - 76} ${escY - 26})" opacity=".84">${gear(22, 92, 5, false, 66)}</g>
      <g transform="translate(${escX + 76} ${escY - 22})" opacity=".92">${gear(18, 76, 4, true, 54)}</g>
      <g transform="translate(${escX} ${escY + 62})">${gear(14, 62, 4, false, 42)}</g>
      <g transform="translate(${escX} ${escY - 48})">
        <g class="balance-wheel">
          <circle r="44" fill="none" stroke="url(#silver)" stroke-width="3.2"/>
          <circle r="35" fill="none" stroke="var(--gear-line)" stroke-width="1" stroke-dasharray="6 5"/>
          <path d="M0 -42V42M-36.4 21L36.4 -21M-36.4 -21L36.4 21" stroke="url(#silver)" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M0 -13a13 13 0 1 1-11 6.5c2.2-3.8 7-5 10.6-2.7 2.8 1.8 3.6 5.5 1.8 8.3" fill="none" stroke="var(--steel-hi)" stroke-width="1.1" opacity=".75"/>
          <circle r="6" fill="var(--steel-mid)" stroke="#3d2817" stroke-width="1.4"/>
        </g>
      </g>
      <ellipse class="hour-mark-light" cx="${escX}" cy="${escY}" rx="${escR}" ry="${escR}" fill="url(#hour-chamber-light)"/>
      <path d="M${escX - escR - 6} ${escY + 12} Q${escX} ${escY - 24} ${escX + escR + 6} ${escY + 12} L${escX + escR + 6} ${escY + 26} Q${escX} ${escY - 8} ${escX - escR - 6} ${escY + 26} Z" fill="url(#silver)" stroke="#3d2817" stroke-width="2"/>
      <circle cx="${escX}" cy="${escY + 2}" r="18" fill="url(#silver)" stroke="#3d2817" stroke-width="2"/>
      <circle cx="${escX}" cy="${escY + 2}" r="9.5" fill="#9c223c"/>
      <circle cx="${escX - 3}" cy="${escY - 1}" r="2.8" fill="#f7cbd4" opacity=".85"/>
    </g>
    <circle cx="${escX}" cy="${escY}" r="${escR}" fill="none" stroke="var(--steel-hi)" stroke-opacity=".55" stroke-width="1.8"/>
    <g class="clock-hand hand-hour" filter="url(#hand-shadow)">
      <path d="M${cx} ${cy - 248} L${cx + 12} ${cy - 196} L${cx + 22} ${cy - 170} L${cx + 9} ${cy - 144} L${cx + 8} ${cy + 42} L${cx} ${cy + 58} L${cx - 8} ${cy + 42} L${cx - 9} ${cy - 144} L${cx - 22} ${cy - 170} L${cx - 12} ${cy - 196} Z" fill="url(#silver)" stroke="#3a2617" stroke-width="1.8"/>
      <circle cx="${cx}" cy="${cy - 172}" r="7.5" fill="#170f1d" stroke="var(--steel-hi)" stroke-width="1.5"/>
      <path d="M${cx} ${cy - 140} V${cy - 18}" stroke="var(--steel-hi)" stroke-width="2.2" opacity=".85"/>
    </g>
    <g class="clock-hand hand-minute" filter="url(#hand-shadow)">
      <path d="M${cx} ${cy - 368} L${cx + 9} ${cy - 282} L${cx + 16} ${cy - 256} L${cx + 7} ${cy - 230} L${cx + 6} ${cy + 48} L${cx} ${cy + 68} L${cx - 6} ${cy + 48} L${cx - 7} ${cy - 230} L${cx - 16} ${cy - 256} L${cx - 9} ${cy - 282} Z" fill="url(#silver)" stroke="#3a2617" stroke-width="1.6"/>
      <circle cx="${cx}" cy="${cy - 256}" r="5.5" fill="#170f1d" stroke="var(--steel-hi)" stroke-width="1.3"/>
      <path d="M${cx} ${cy - 224} V${cy - 16}" stroke="var(--steel-hi)" stroke-width="2" opacity=".88"/>
    </g>
    <g class="clock-hand hand-second" filter="url(#hand-shadow)">
      <path d="M${cx} ${cy - 394} V${cy + 98}" stroke="#c8445c" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy + 78}" r="11" fill="var(--seal-low)" stroke="var(--steel-hi)" stroke-width="2.2"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="24" fill="url(#silver)" stroke="#3a2617" stroke-width="2" filter="url(#hand-shadow)"/>
    <circle cx="${cx}" cy="${cy}" r="10" fill="var(--seal-low)"/>
    <circle cx="${cx - 3}" cy="${cy - 3}" r="3.2" fill="var(--steel-hi)"/>
    <g clip-path="url(#dial-glass-clip)" aria-hidden="true">
      <g class="crystal-dome">
        <ellipse cx="${cx - 110}" cy="${cy - 150}" rx="340" ry="220" transform="rotate(-24 ${cx - 110} ${cy - 150})" fill="url(#crystal-dome-sheen)"/>
        <path d="M${cx - 342} ${cy - 40} A${dialR - 54} ${dialR - 54} 0 0 1 ${cx + 128} ${cy - 376}" fill="none" stroke="#fff4e4" stroke-opacity=".22" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M${cx + 210} ${cy + 318} A${dialR - 42} ${dialR - 42} 0 0 0 ${cx + 382} ${cy - 44}" fill="none" stroke="#d88296" stroke-opacity=".14" stroke-width="2" stroke-linecap="round"/>
      </g>
      <g class="dial-reflection"><ellipse rx="210" ry="330" transform="rotate(-28)" fill="url(#dial-glass-light)"/><path d="M-98 200Q-180 22-122-174" fill="none" stroke="#f6e5c8" stroke-opacity=".14" stroke-width="3" stroke-linecap="round"/></g>
    </g>
  </g>`;

  const scene = document.getElementById('cover-scene') || document.querySelector('.clock-scene');
  const parallaxLayer = document.getElementById('cover-parallax-layer');
  const coverPhoto = document.getElementById('cover-photo');
  const watchStage = document.getElementById('cover-watch-stage');
  const canvas = document.getElementById('paper-dust');
  const dust = canvas.getContext('2d');
  const letterButton = document.getElementById('open-letter');
  const letterNote = document.getElementById('letter-note');
  const closeLetter = document.getElementById('close-letter');
  const clock = document.getElementById('clock-object');
  const clockFace = svg.querySelector('.clock-face');
  const crystalDome = svg.querySelector('.crystal-dome');
  const reflection = svg.querySelector('.dial-reflection');
  const hourLight = svg.querySelector('.hour-mark-light');
  const balanceWheel = svg.querySelector('.balance-wheel');
  const soundToggle = document.getElementById('sound-toggle');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const theme = window.PaperClockTheme.create(root, { reduced: motion.matches });
  const pulse = new window.PaperClockMechanism.Pulse();
  const mechanismButton = document.getElementById('wake-mechanism');
  const clockworkStatus = document.getElementById('clockwork-status');
  let feedbackTimer = 0, lastPulseActive = false, lastPulseSource = null;
  let lastMinute = '', lastSecond = -1, lastFrame = 0, frame = 0;
  let gearPhase = 0;
  const gearSpeed = 360 / 66;
  let environmentTime = 0;
  let fieldWidth = 0, fieldHeight = 0, motes = [], dustColor = '', leaving = false, entryTimer = 0;
  let mouseX = 0, mouseY = 0, pointerAvailable = false;
  let reflectionX = cx, reflectionY = cy, reflectionOpacity = 0, domeShiftX = 0, domeShiftY = 0;
  let parallaxX = 0, parallaxY = 0, watchHovered = false;
  let observedHour = '', lastMarkedHour = '', lastClockSample = null;
  const gears = Array.from(svg.querySelectorAll('.gear-rotor'));

  const soundscape = (() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let ctx = null, master = null, enabled = false;
    function ensure() {
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = 0.22;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    function click(freq, dur, vol) {
      const c = ensure();
      if (!c || c.state !== 'running') return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * .42), now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g); g.connect(master);
      osc.start(now); osc.stop(now + dur + 0.01);
    }
    return {
      get active() { return enabled; },
      toggle() {
        if (!AudioCtx) return false;
        enabled = !enabled;
        if (enabled) { ensure(); click(1950, 0.022, 0.14); }
        else if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
        return enabled;
      },
      suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
      resume() { if (enabled && ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
      playTick(even) { if (enabled) click(even ? 1680 : 1420, 0.016, 0.08); },
      playWind() {
        if (!enabled) return;
        const c = ensure();
        if (!c) return;
        for (let i = 0; i < 7; i++) {
          setTimeout(() => { if (enabled && !document.hidden) click(2200 + i * 95, 0.018, 0.09); }, i * 62);
        }
      },
      playChime() {
        if (!enabled) return;
        const c = ensure();
        if (!c || c.state !== 'running') return;
        const now = c.currentTime;
        for (const [mult, vol] of [[1, .16], [2.01, .07], [2.98, .04]]) {
          const osc = c.createOscillator(), g = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440 * mult, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(vol, now + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
          osc.connect(g); g.connect(master);
          osc.start(now); osc.stop(now + 2.45);
        }
      }
    };
  })();

  function syncWatchStage() {
    if (!scene?.getBoundingClientRect || !coverPhoto?.getBoundingClientRect || !watchStage) return;
    let w = 0, h = 0, dx = 0, dy = 0;
    if (parallaxLayer && scene.clientWidth && scene.clientHeight) {
      w = scene.clientWidth; h = scene.clientHeight;
    } else {
      const box = scene.getBoundingClientRect();
      const img = coverPhoto.getBoundingClientRect();
      w = img.width; h = img.height;
      dx = img.left - box.left; dy = img.top - box.top;
    }
    if (!w || !h) return;
    const scale = Math.max(w / WIDTH, h / HEIGHT);
    const pos = getComputedStyle(coverPhoto).objectPosition.split(/\s+/);
    const px = (parseFloat(pos[0]) || 50) / 100;
    const py = (parseFloat(pos[1]) || 50) / 100;
    const x = dx + (w - WIDTH * scale) * px;
    const y = dy + (h - HEIGHT * scale) * py;
    watchStage.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${scale.toFixed(6)})`;
    scene.style.setProperty('--clock-scale', scale.toFixed(5));
  }

  function resizeAtmosphere() {
    clearReflection();
    fieldWidth = innerWidth; fieldHeight = innerHeight;
    canvas.width = fieldWidth; canvas.height = fieldHeight;
    dustColor = theme.dustColor;
    syncWatchStage();
    const count = fieldWidth < 760 ? 18 : 38;
    motes = Array.from({ length: count }, (_, i) => ({ x: ((i * 71 + 19) % 101) / 101, y: ((i * 43 + 7) % 97) / 97, size: .75 + (i % 4) * .3, speed: 1 + (i % 5) * .25, phase: i * 1.73 }));
    if (motion.matches && dust) dust.clearRect(0, 0, fieldWidth, fieldHeight);
  }
  function clearReflection() {
    pointerAvailable = false; reflectionOpacity = 0; reflection.style.opacity = '0';
    domeShiftX = 0; domeShiftY = 0;
    parallaxX = 0; parallaxY = 0;
    if (watchHovered) { watchHovered = false; root.classList.remove('is-watch-hover'); }
    root.style.setProperty('--parallax-x', '0');
    root.style.setProperty('--parallax-y', '0');
    crystalDome?.removeAttribute?.('transform');
  }
  function paintReflection(dt) {
    let targetOpacity = 0, targetX = reflectionX, targetY = reflectionY;
    let targetDomeX = 0, targetDomeY = 0, targetParallaxX = 0, targetParallaxY = 0, nextHover = false;
    if (pointerAvailable && finePointer.matches && (!letterNote || letterNote.hidden) && !leaving) {
      if (fieldWidth && fieldHeight) {
        targetParallaxX = (mouseX / fieldWidth - .5) * 2;
        targetParallaxY = (mouseY / fieldHeight - .5) * 2;
        targetDomeX = (mouseX / fieldWidth - .5) * 16;
        targetDomeY = (mouseY / fieldHeight - .5) * 12;
      }
      const matrix = clockFace.getScreenCTM();
      if (matrix) {
        const local = new DOMPoint(mouseX, mouseY).matrixTransform(matrix.inverse());
        const distance = Math.hypot(local.x - cx, local.y - cy);
        if (Number.isFinite(distance) && distance < dialR) {
          targetX = local.x; targetY = local.y;
          targetOpacity = .5 * Math.min(1, (dialR - distance) / 96);
        }
        const escDist = Math.hypot(local.x - escX, local.y - escY);
        if (Number.isFinite(escDist) && escDist <= escR + 28) nextHover = true;
      }
    }
    if (nextHover !== watchHovered) { watchHovered = nextHover; root.classList.toggle('is-watch-hover', watchHovered); }
    if (reflectionOpacity < .001 && targetOpacity > 0) { reflectionX = targetX; reflectionY = targetY; }
    const blend = 1 - Math.exp(-dt * 9);
    const parallaxBlend = 1 - Math.exp(-dt * 4.8);
    reflectionX += (targetX - reflectionX) * blend; reflectionY += (targetY - reflectionY) * blend;
    domeShiftX += (targetDomeX - domeShiftX) * blend; domeShiftY += (targetDomeY - domeShiftY) * blend;
    parallaxX += (targetParallaxX - parallaxX) * parallaxBlend; parallaxY += (targetParallaxY - parallaxY) * parallaxBlend;
    reflectionOpacity += (targetOpacity - reflectionOpacity) * (1 - Math.exp(-dt * (targetOpacity ? 7 : 11)));
    if (reflectionOpacity < .0005) reflectionOpacity = 0;
    reflection.setAttribute('transform', `translate(${reflectionX.toFixed(2)} ${reflectionY.toFixed(2)})`);
    reflection.style.opacity = reflectionOpacity.toFixed(4);
    root.style.setProperty('--parallax-x', parallaxX.toFixed(4));
    root.style.setProperty('--parallax-y', parallaxY.toFixed(4));
    if (crystalDome?.setAttribute) crystalDome.setAttribute('transform', `translate(${domeShiftX.toFixed(2)} ${domeShiftY.toFixed(2)})`);
  }
  function updateMechanism(stamp) {
    const state = pulse.sample(stamp);
    hourLight.style.opacity = (state.energy * .28).toFixed(4);
    clock.classList.toggle('is-hour-mark', state.active && !state.reduced);
    clock.classList.toggle('is-wound', state.active && state.source === 'manual');
    mechanismButton.classList.toggle('is-feedback', state.active && state.reduced);
    const unavailable = String(!state.available);
    if (mechanismButton.getAttribute('aria-disabled') !== unavailable) mechanismButton.setAttribute('aria-disabled', unavailable);
    if (lastPulseActive && !state.active && lastPulseSource === 'manual' && !document.hidden && !leaving) clockworkStatus.textContent = 'The watch mechanism is quiet again.';
    lastPulseActive = state.active; lastPulseSource = state.source;
    clearTimeout(feedbackTimer); feedbackTimer = 0;
    if (motion.matches && state.nextChange !== null) feedbackTimer = setTimeout(() => updateMechanism(performance.now()), Math.max(1, state.nextChange - stamp + 10));
    return state.energy;
  }
  function stopHourMark() {
    clearTimeout(feedbackTimer); feedbackTimer = 0; pulse.cancel(); updateMechanism(performance.now());
  }
  function startMechanism(stamp, source) {
    if (document.hidden || leaving || !pulse.start(stamp, { source, reduced: motion.matches })) return false;
    if (source === 'manual') {
      clockworkStatus.textContent = motion.matches ? 'The watch mechanism responds quietly.' : 'The watch mechanism stirs.';
      soundscape.playWind();
    } else if (source === 'hour') {
      soundscape.playChime();
    }
    updateMechanism(stamp);
    return true;
  }
  function resetHourObservation() {
    observedHour = ''; lastClockSample = null; stopHourMark();
  }
  function observeHour(now, stamp) {
    const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getTimezoneOffset()}`;
    const sample = now.getTime(), gap = lastClockSample === null ? Infinity : sample - lastClockSample;
    if (observedHour && key !== observedHour && key !== lastMarkedHour && gap > 0 && gap < 1500 && now.getMinutes() === 0 && now.getSeconds() < 2 && !motion.matches && !document.hidden && !leaving) {
      lastMarkedHour = key; startMechanism(stamp, 'hour');
    }
    observedHour = key; lastClockSample = sample;
  }
  function paintAtmosphere(dt) {
    environmentTime += dt;
    if (!dust) return;
    dust.clearRect(0, 0, fieldWidth, fieldHeight);
    const driftX = parallaxX * 16, driftY = parallaxY * 12;
    for (let i = 0; i < motes.length; i++) {
      const mote = motes[i];
      const x = mote.x * fieldWidth + Math.sin(environmentTime * .16 + mote.phase) * 21 + driftX;
      const y = ((mote.y * fieldHeight - environmentTime * mote.speed * 2.4) % (fieldHeight + 20) + fieldHeight + 20) % (fieldHeight + 20) - 10 + driftY;
      const alpha = .14 + .18 * (.5 + .5 * Math.sin(environmentTime * .65 + mote.phase));
      if (i % 6 === 0) {
        dust.save();
        dust.translate(x, y);
        dust.rotate(environmentTime * .22 + mote.phase);
        dust.fillStyle = `rgba(154,44,68,${(alpha * 1.18).toFixed(3)})`;
        dust.beginPath();
        dust.ellipse(0, 0, mote.size * 1.9, mote.size * .95, 0, 0, Math.PI * 2);
        dust.fill();
        dust.restore();
      } else if (i % 5 === 0) {
        dust.save();
        dust.fillStyle = `rgba(${dustColor},${(alpha * 1.45).toFixed(3)})`;
        dust.shadowColor = `rgba(${dustColor},.55)`;
        dust.shadowBlur = 6;
        dust.beginPath();
        dust.arc(x, y, mote.size * 1.1, 0, Math.PI * 2);
        dust.fill();
        dust.restore();
      } else {
        dust.strokeStyle = `rgba(${dustColor},${alpha})`; dust.lineWidth = mote.size * .65; dust.lineCap = 'round';
        dust.beginPath(); dust.moveTo(x - mote.size, y); dust.quadraticCurveTo(x, y - mote.size * .4, x + mote.size * .7, y + mote.size * .35); dust.stroke();
      }
    }
  }
  function showLetter(open, restoreFocus = false) {
    if (!letterNote || !letterButton) return;
    letterNote.hidden = !open;
    letterButton.classList.toggle('is-open', open);
    letterButton.setAttribute('aria-expanded', String(open));
    if (restoreFocus) letterButton.focus({ preventScroll: true });
  }
  resizeAtmosphere();
  if (typeof ResizeObserver !== 'undefined' && coverPhoto) {
    const observer = new ResizeObserver(syncWatchStage);
    observer.observe(coverPhoto);
    if (scene) observer.observe(scene);
  }
  coverPhoto?.decode?.().then(syncWatchStage).catch(() => {});
  window.addEventListener('resize', resizeAtmosphere, { passive: true });
  window.addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType === 'touch' || leaving) { clearReflection(); return; }
    mouseX = event.clientX; mouseY = event.clientY; pointerAvailable = event.pointerType === 'mouse';
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', clearReflection);
  window.addEventListener('pointercancel', clearReflection);
  finePointer.addEventListener('change', clearReflection);
  mechanismButton.addEventListener('click', () => startMechanism(performance.now(), 'manual'));
  soundToggle?.addEventListener('click', () => {
    const on = soundscape.toggle();
    soundToggle.setAttribute('aria-pressed', String(on));
    soundToggle.setAttribute('title', on ? 'Sound · On' : 'Sound · Off');
  });
  letterButton?.addEventListener('click', () => showLetter(letterNote.hidden));
  closeLetter?.addEventListener('click', () => showLetter(false, true));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && letterNote && !letterNote.hidden) { event.preventDefault(); showLetter(false, true); } });
  const entryLink = document.querySelector('.enter-link');
  const configuredEntryUrl = window.CLOCK_COVER_CONFIG?.entryUrl;
  if (typeof configuredEntryUrl === 'string' && configuredEntryUrl.trim()) {
    entryLink.href = configuredEntryUrl.trim();
  }
  entryLink.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (leaving) return;
    if (!motion.matches) startMechanism(performance.now(), 'manual');
    leaving = true; showLetter(false); clearReflection(); soundscape.suspend();
    root.classList.add('is-leaving');
    event.currentTarget.setAttribute('aria-busy', 'true');
    const destination = event.currentTarget.href;
    entryTimer = setTimeout(() => { location.href = destination; }, motion.matches ? 120 : 850);
  });
  document.fonts.ready.then(() => { root.classList.add('is-ready'); });
  function setTime(stamp = performance.now()) {
    const now = new Date();
    observeHour(now, stamp);
    const wholeSecond = Math.floor(now.getTime() / 1000);
    if (wholeSecond !== lastSecond) {
      if (lastSecond !== -1 && soundscape.active && !document.hidden && !leaving && !motion.matches) {
        soundscape.playTick(wholeSecond % 2 === 0);
      }
      lastSecond = wholeSecond;
    }
    const seconds = now.getSeconds() + (!motion.matches ? now.getMilliseconds() / 1000 : 0);
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (now.getHours() % 12) + minutes / 60;
    svg.style.setProperty('--hour-angle', `${hours * 30}deg`);
    svg.style.setProperty('--minute-angle', `${minutes * 6}deg`);
    svg.style.setProperty('--second-angle', `${seconds * 6}deg`);
    const minuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
    if (minuteKey !== lastMinute) {
      lastMinute = minuteKey;
      const localTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
      svg.setAttribute('aria-label', `Rose Requiem pocket watch, local time ${localTime}`);
    }
  }
  function tick(stamp) {
    if (document.hidden) { frame = 0; return; }
    if (stamp - lastFrame >= (motion.matches ? 1000 : 40)) {
      const dt = Math.min((stamp - lastFrame) / 1000, .12);
      if (!motion.matches) paintReflection(dt);
      theme.update(stamp); dustColor = theme.dustColor;
      setTime(stamp); lastFrame = stamp;
      const energy = updateMechanism(stamp);
      if (!motion.matches) {
        gearPhase = (gearPhase + gearSpeed * (1 + 4 * energy) * dt) % 22680;
        gears.forEach(gearEl => gearEl.style.setProperty('--gear-angle', `${gearPhase * Number(gearEl.dataset.ratio) * Number(gearEl.dataset.direction)}deg`));
        balanceWheel?.style?.setProperty('--balance-angle', `${(Math.sin(environmentTime * 11.5) * (24 + 36 * energy)).toFixed(2)}deg`);
        paintAtmosphere(dt);
      }
    }
    frame = requestAnimationFrame(tick);
  }
  setTime(); frame = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    root.classList.toggle('cover-paused', document.hidden);
    resetHourObservation(); clearReflection();
    theme.suspend();
    if (document.hidden) { soundscape.suspend(); cancelAnimationFrame(frame); frame = 0; }
    else { soundscape.resume(); if (!frame) { lastFrame = 0; setTime(); frame = requestAnimationFrame(tick); } }
  });
  motion.addEventListener('change', () => { theme.setReducedMotion(motion.matches); resetHourObservation(); clearReflection(); setTime(); resizeAtmosphere(); });
  window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); frame = 0; clearTimeout(entryTimer); theme.suspend(); soundscape.suspend(); resetHourObservation(); clearReflection(); });
  window.addEventListener('pageshow', () => { theme.suspend(); leaving = false; root.classList.remove('is-leaving'); document.querySelector('.enter-link').removeAttribute('aria-busy'); resetHourObservation(); clearReflection(); soundscape.resume(); if (!frame && !document.hidden) { lastFrame = 0; setTime(); frame = requestAnimationFrame(tick); } });
})();
