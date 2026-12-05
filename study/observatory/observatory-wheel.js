(function (root, factory) {
  'use strict';
  const common = typeof module === 'object' && module.exports;
  let DataLib = root?.RoseObservatoryData;
  if (common && !DataLib) DataLib = require('./observatory-data.js');
  const api = factory(DataLib);
  if (common) module.exports = api;
  if (root) root.RoseObservatoryWheel = api;
})(globalThis.window ?? null, function (Data) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CENTER = 512;
  const DEG2RAD = Math.PI / 180;

  const ELEMENT_COLORS = Object.freeze({
    fire: '#e67e63',
    earth: '#c7a46b',
    air: '#9bc4e2',
    water: '#7ea8c9'
  });

  const PLANET_TINTS = Object.freeze({
    sun: '#f7d58b',
    moon: '#e7edf7',
    mercury: '#d8c29d',
    venus: '#e8a8b4',
    mars: '#e37b6b',
    jupiter: '#deb474',
    saturn: '#c2a67d',
    uranus: '#8ed2df',
    neptune: '#8aa8eb',
    pluto: '#c78fc2'
  });

  // Pure SVG 24x24 geometric stroke paths so zodiac & planet symbols never render as OS emoji
  const ZODIAC_PATHS = Object.freeze({
    aries: 'M12 20V9M12 9C12 5 8 4 6 6C4.5 7.5 5 10 7 10M12 9C12 5 16 4 18 6C19.5 7.5 19 10 17 10',
    taurus: 'M6 5C7.5 9.5 16.5 9.5 18 5M12 10.5A5 5 0 1 0 12 20.5A5 5 0 1 0 12 10.5',
    gemini: 'M6 5C9.5 6.8 14.5 6.8 18 5M6 19C9.5 17.2 14.5 17.2 18 19M9.2 6.2V17.8M14.8 6.2V17.8',
    cancer: 'M5.5 9.5A2.8 2.8 0 1 0 11.1 9.5A2.8 2.8 0 1 0 5.5 9.5M8.5 6.8C13.5 6.2 17.2 8.2 18.8 11M12.9 14.5A2.8 2.8 0 1 0 18.5 14.5A2.8 2.8 0 1 0 12.9 14.5M15.5 17.2C10.5 17.8 6.8 15.8 5.2 13',
    leo: 'M6 14A2.5 2.5 0 1 0 11 14A2.5 2.5 0 1 0 6 14M10.5 12.4C11.2 8 14.5 6 16.8 8C18.8 9.8 16.8 14.5 15.5 16.5C14.8 17.6 15.6 19.2 17.2 19C18.2 18.8 18.8 18 19 17.2',
    virgo: 'M5 7V17M5 9.5C6.4 7 8.8 7 9.4 9.5V17M9.4 9.5C10.8 7 13.2 7 13.8 9.5V17C13.8 18.8 15.6 19.5 17.5 18.5M13.8 10.5C16.2 8.5 18.5 9.8 18 12.6C17.4 15.5 14 17.2 11.5 19',
    libra: 'M4.5 17.5H19.5M4.5 13.5H8.6A3.6 3.6 0 1 1 15.4 13.5H19.5',
    scorpio: 'M4.8 7V16.8M4.8 9.5C6.2 7 8.4 7 9.2 9.5V16.8M9.2 9.5C10.6 7 12.8 7 13.6 9.5V16.2C13.6 18 15.6 18.4 17.6 16.6L19.5 14.8M17.2 14.6L19.6 14.7L19.1 17.2',
    sagittarius: 'M6 18L18 6M12.5 6H18V11.5M8.2 11.2L12.8 15.8',
    capricorn: 'M5 8C6.6 6.2 8.2 6.8 8.8 9.4L10.4 16.2M8.9 10C10.4 7.2 13 7.4 13.6 10.2C14.1 12.8 13.2 16 14.4 17.6C15.8 19.4 18.8 18.4 19 16C19.2 13.8 16.6 12.8 15 14.2C13.6 15.4 14 18.2 11.6 19.2',
    aquarius: 'M4.5 10L7.5 7.4L10.5 10L13.5 7.4L16.5 10L19.5 7.4M4.5 15.4L7.5 12.8L10.5 15.4L13.5 12.8L16.5 15.4L19.5 12.8',
    pisces: 'M6.8 5.2C10.2 8.8 10.2 15.2 6.8 18.8M17.2 5.2C13.8 8.8 13.8 15.2 17.2 18.8M5.5 12H18.5'
  });

  const PLANET_PATHS = Object.freeze({
    sun: 'M12 6A6 6 0 1 0 12 18A6 6 0 1 0 12 6M12 11.2A0.8 0.8 0 1 0 12 12.8A0.8 0.8 0 1 0 12 11.2',
    moon: 'M15.6 6.4A6.2 6.2 0 1 0 15.6 17.6A4.8 4.8 0 1 1 15.6 6.4Z',
    mercury: 'M8.2 4.6C9.5 7.4 14.5 7.4 15.8 4.6M12 7.6A3.8 3.8 0 1 0 12 15.2A3.8 3.8 0 1 0 12 7.6M12 15.2V20M9.2 17.8H14.8',
    venus: 'M12 5A4.4 4.4 0 1 0 12 13.8A4.4 4.4 0 1 0 12 5M12 13.8V20M9 17.2H15',
    mars: 'M10 10.2A4.4 4.4 0 1 0 10 19A4.4 4.4 0 1 0 10 10.2M13.2 11.4L18.4 6.2M14.2 6.2H18.4V10.4',
    jupiter: 'M7 8.4C8.4 6.2 11.6 6.4 11.8 9C12 11.4 9.5 13 7 14.8H16.8M14.4 7V19',
    saturn: 'M7.5 6.5H13.5M10 4.5V18M10 12.2C11.8 10 15.2 10.2 15.4 13C15.6 15.6 13.2 17.6 15 19C16 19.6 17.2 19.2 17.8 18.4',
    uranus: 'M7.2 6V14M16.8 6V14M7.2 10H16.8M12 5.4V14.4M12 14.4A2.7 2.7 0 1 0 12 19.8A2.7 2.7 0 1 0 12 14.4',
    neptune: 'M6.8 6.4V10.8C6.8 13.6 17.2 13.6 17.2 10.8V6.4M12 5.4V19.6M9 16.8H15',
    pluto: 'M7.6 6.4C7.6 11.4 16.4 11.4 16.4 6.4M12 5.5A2.2 2.2 0 1 0 12 9.9A2.2 2.2 0 1 0 12 5.5M12 12.4V19.6M9 16.4H15'
  });

  function renderSymbolIcon(pathData, cx, cy, size, strokeColor, strokeWidth = 1.8) {
    const scale = size / 24;
    const g = svgEl('g', {
      transform: `translate(${(cx - size / 2).toFixed(2)} ${(cy - size / 2).toFixed(2)}) scale(${scale.toFixed(4)})`
    });
    g.append(svgEl('path', {
      d: pathData,
      fill: 'none',
      stroke: strokeColor,
      'stroke-width': strokeWidth,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }));
    return g;
  }

  function normalizeDeg(deg) {
    const mod = Number(deg) % 360;
    return mod < 0 ? mod + 360 : mod;
  }

  function signedDelta(fromDeg, toDeg) {
    return ((normalizeDeg(toDeg) - normalizeDeg(fromDeg) + 540) % 360) - 180;
  }

  // Places Ascendant at 9 o'clock (180 deg) with ecliptic degrees progressing counter-clockwise
  function eclipticToWheelAngle(longitude, ascLongitude = 0) {
    return normalizeDeg(180 - (normalizeDeg(longitude) - normalizeDeg(ascLongitude)));
  }

  function polarPoint(cx, cy, radius, angleDeg) {
    const rad = angleDeg * DEG2RAD;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad)
    };
  }

  function resolvePlanetCollisions(items, minSeparationDeg = 10.5) {
    if (!Array.isArray(items) || !items.length) return [];
    const nodes = items.map((item, idx) => ({
      ...item,
      _origIndex: idx,
      rawAngle: normalizeDeg(item.rawAngle ?? 0),
      visualAngle: normalizeDeg(item.rawAngle ?? 0)
    }));

    if (nodes.length === 1) return nodes;
    const safeSep = Math.min(minSeparationDeg, 320 / nodes.length);

    for (let iter = 0; iter < 64; iter++) {
      if (iter < 24) {
        for (const node of nodes) {
          const spring = signedDelta(node.visualAngle, node.rawAngle);
          node.visualAngle = normalizeDeg(node.visualAngle + spring * 0.06);
        }
      }
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const diff = signedDelta(nodes[i].visualAngle, nodes[j].visualAngle);
          const absDiff = Math.abs(diff);
          if (absDiff < safeSep) {
            const push = (safeSep - absDiff) * 0.55 + 0.05;
            const dir = diff > 0 ? 1 : (diff < 0 ? -1 : (i < j ? 1 : -1));
            nodes[i].visualAngle = normalizeDeg(nodes[i].visualAngle - dir * push);
            nodes[j].visualAngle = normalizeDeg(nodes[j].visualAngle + dir * push);
            moved = true;
          }
        }
      }
      if (!moved && iter >= 24) break;
    }

    // Final hard angular enforcement pass for dense 4-5 planet stelliums
    const ordered = [...nodes].sort((a, b) => a.visualAngle - b.visualAngle);
    for (let pass = 0; pass < 12; pass++) {
      let adjusted = false;
      for (let i = 0; i < ordered.length; i++) {
        const curr = ordered[i];
        const next = ordered[(i + 1) % ordered.length];
        const diff = ((next.visualAngle - curr.visualAngle + 360) % 360);
        if (diff < safeSep * 0.95) {
          const push = (safeSep * 0.95 - diff) * 0.5;
          curr.visualAngle = normalizeDeg(curr.visualAngle - push);
          next.visualAngle = normalizeDeg(next.visualAngle + push);
          adjusted = true;
        }
      }
      if (!adjusted) break;
    }

    return nodes;
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
    return node;
  }

  function sectorPath(cx, cy, rInner, rOuter, startDeg, endDeg) {
    const p1 = polarPoint(cx, cy, rOuter, startDeg);
    const p2 = polarPoint(cx, cy, rOuter, endDeg);
    const p3 = polarPoint(cx, cy, rInner, endDeg);
    const p4 = polarPoint(cx, cy, rInner, startDeg);
    // Counter-clockwise arc from startDeg to endDeg (30 deg sector, sweepFlag = 0)
    return [
      `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 0 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 0 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
      'Z'
    ].join(' ');
  }

  function buildDefs(uid) {
    const defs = svgEl('defs');

    // Outer engraved brass rim gradient
    const brassRim = svgEl('linearGradient', { id: `${uid}-brass-rim`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    brassRim.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#f5e1b6' }),
      svgEl('stop', { offset: '28%', 'stop-color': '#c79a5b' }),
      svgEl('stop', { offset: '55%', 'stop-color': '#8a6234' }),
      svgEl('stop', { offset: '80%', 'stop-color': '#dcb575' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#6e4c26' })
    );

    // Subtle bezel bevel sheen
    const bezelFill = svgEl('radialGradient', { id: `${uid}-bezel-fill`, cx: '50%', cy: '50%', r: '50%' });
    bezelFill.append(
      svgEl('stop', { offset: '84%', 'stop-color': '#18101c' }),
      svgEl('stop', { offset: '90%', 'stop-color': '#352417' }),
      svgEl('stop', { offset: '95%', 'stop-color': '#6c4d2b' }),
      svgEl('stop', { offset: '98.2%', 'stop-color': '#3d2817' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#1b110a' })
    );

    // Nocturnal velvet dial gradient
    const dialVelvet = svgEl('radialGradient', { id: `${uid}-dial-velvet`, cx: '48%', cy: '44%', r: '56%' });
    dialVelvet.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#1a1122' }),
      svgEl('stop', { offset: '48%', 'stop-color': '#110a17' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#09050e' })
    );

    // Central aspect chamber velvet gradient
    const aspectChamber = svgEl('radialGradient', { id: `${uid}-aspect-chamber`, cx: '50%', cy: '50%', r: '50%' });
    aspectChamber.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#170d1f' }),
      svgEl('stop', { offset: '75%', 'stop-color': '#0d0713' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#07040b' })
    );

    // Planet enamel medallion fill
    const medalFill = svgEl('radialGradient', { id: `${uid}-medal`, cx: '35%', cy: '30%', r: '70%' });
    medalFill.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#2b1b32' }),
      svgEl('stop', { offset: '70%', 'stop-color': '#150c1b' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#0a050f' })
    );

    // Transit medallion fill (slightly warmer bronze)
    const transitMedalFill = svgEl('radialGradient', { id: `${uid}-medal-transit`, cx: '35%', cy: '30%', r: '70%' });
    transitMedalFill.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#382422' }),
      svgEl('stop', { offset: '70%', 'stop-color': '#1b1116' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#0d070c' })
    );

    // Soft glow filter for focused elements
    const glow = svgEl('filter', { id: `${uid}-glow`, x: '-35%', y: '-35%', width: '170%', height: '170%' });
    const blur = svgEl('feGaussianBlur', { stdDeviation: '3.2', result: 'blur' });
    const merge = svgEl('feMerge');
    merge.append(svgEl('feMergeNode', { in: 'blur' }), svgEl('feMergeNode', { in: 'SourceGraphic' }));
    glow.append(blur, merge);

    defs.append(brassRim, bezelFill, dialVelvet, aspectChamber, medalFill, transitMedalFill, glow);
    return defs;
  }

  function createWheel(container, { onSelectPlanet, onSelectAspect } = {}) {
    if (!container) return null;

    const uid = `obs-w-${Math.random().toString(36).slice(2, 8)}`;
    container.innerHTML = '';
    const stage = document.createElement('div');
    stage.className = 'obs-wheel-stage';

    const svg = svgEl('svg', {
      class: 'obs-wheel-svg',
      viewBox: '0 0 1024 1024',
      role: 'img',
      'aria-label': '玫瑰庄园精密黄铜交互星盘'
    });

    const tooltip = document.createElement('div');
    tooltip.className = 'obs-wheel-tooltip';
    tooltip.hidden = true;

    stage.append(svg, tooltip);
    container.append(stage);

    let lastRender = null;
    let alidadeAngle = 0;
    let alidadeGroup = null;
    let focusedPlanetKey = null;
    let highlightedAspect = null;
    let nodeAngleIndex = new Map();
    let planetRadiusIndex = new Map();

    function setAlidade(targetDeg, targetRadius) {
      if (!Number.isFinite(targetDeg) || !alidadeGroup) return;
      const delta = signedDelta(alidadeAngle, targetDeg);
      alidadeAngle += delta;
      alidadeGroup.setAttribute('transform', `rotate(${alidadeAngle.toFixed(2)} ${CENTER} ${CENTER})`);
      alidadeGroup.classList.add('is-engaged');
      const reticle = alidadeGroup.querySelector('.obs-alidade-reticle');
      if (reticle && Number.isFinite(targetRadius)) {
        reticle.setAttribute('cx', String(CENTER + targetRadius));
      }
    }

    function showTooltip(text, x, y) {
      if (!text) {
        tooltip.hidden = true;
        return;
      }
      tooltip.textContent = text;
      const clampedX = Math.max(110, Math.min(914, x));
      const clampedY = Math.max(46, Math.min(960, y));
      tooltip.style.left = `${(clampedX / 1024) * 100}%`;
      tooltip.style.top = `${(clampedY / 1024) * 100}%`;
      tooltip.hidden = false;
    }

    function hideTooltip() {
      tooltip.hidden = true;
    }

    function applyHighlightState() {
      const hasFocus = Boolean(focusedPlanetKey || highlightedAspect);
      svg.classList.toggle('has-focus', hasFocus);

      const relatedPlanetIds = new Set();
      if (highlightedAspect) {
        relatedPlanetIds.add(highlightedAspect[0]);
        relatedPlanetIds.add(highlightedAspect[1]);
      }

      svg.querySelectorAll('[data-aspect-chord]').forEach(el => {
        const a = el.dataset.a;
        const b = el.dataset.b;
        const matchAspect = highlightedAspect &&
          ((highlightedAspect[0] === a && highlightedAspect[1] === b) ||
            (highlightedAspect[0] === b && highlightedAspect[1] === a));
        const matchPlanet = focusedPlanetKey &&
          (focusedPlanetKey.endsWith(':' + a) || focusedPlanetKey.endsWith(':' + b) ||
            focusedPlanetKey === a || focusedPlanetKey === b);
        if (matchPlanet) {
          relatedPlanetIds.add(a);
          relatedPlanetIds.add(b);
        }
        el.classList.toggle('is-active', Boolean(matchAspect));
        el.classList.toggle('is-related', Boolean(!matchAspect && matchPlanet));
        el.classList.toggle('is-dimmed', Boolean(hasFocus && !matchAspect && !matchPlanet));
      });

      svg.querySelectorAll('[data-planet-node]').forEach(el => {
        const id = el.dataset.planetId;
        const ring = el.dataset.ring || 'primary';
        const key = `${ring}:${id}`;
        const active = focusedPlanetKey === key || focusedPlanetKey === id ||
          (highlightedAspect && (highlightedAspect[0] === id || highlightedAspect[1] === id));
        const related = !active && relatedPlanetIds.has(id);
        el.classList.toggle('is-active', Boolean(active));
        el.classList.toggle('is-related', Boolean(related));
        el.classList.toggle('is-dimmed', Boolean(hasFocus && !active && !related));
      });
    }

    function render({ mode = 'transit', chart, natalChart, transitChart, crossAspects = [] } = {}) {
      lastRender = { mode, chart, natalChart, transitChart, crossAspects };
      svg.innerHTML = '';
      nodeAngleIndex = new Map();
      planetRadiusIndex = new Map();

      const baseChart = mode === 'biwheel' ? (natalChart || chart) : chart;
      if (!baseChart) return;
      const ascLon = baseChart.angles?.asc ?? 0;

      // Geometry radii (AstroChart + Prague Orloj inspired proportions)
      const R_BEZEL_OUT = 498;
      const R_BEZEL_IN = 462;
      const R_ZODIAC_OUT = 458;
      const R_ZODIAC_IN = 390;
      const R_SCALE_OUT = 390;
      const R_SCALE_IN = 368;
      const R_HOUSE_OUT = mode === 'biwheel' ? 210 : 228;
      const R_ASPECT_RING = mode === 'biwheel' ? 174 : 188;

      svg.append(buildDefs(uid));

      // 1. Outer Engraved Brass Bezel & Nocturnal Velvet Dial Base
      const baseGroup = svgEl('g', { class: 'obs-svg-base' });
      baseGroup.append(
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_BEZEL_OUT,
          fill: `url(#${uid}-bezel-fill)`,
          stroke: `url(#${uid}-brass-rim)`,
          'stroke-width': 3.2
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: 486,
          fill: 'none',
          stroke: 'rgba(243, 217, 166, 0.34)',
          'stroke-width': 1,
          'stroke-dasharray': '2 6'
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_BEZEL_IN,
          fill: `url(#${uid}-dial-velvet)`,
          stroke: `url(#${uid}-brass-rim)`,
          'stroke-width': 2
        })
      );

      // Four cardinal brass diamond finials on outer bezel (0, 90, 180, 270)
      for (const deg of [0, 90, 180, 270]) {
        const pt = polarPoint(CENTER, CENTER, 480, deg);
        const star = svgEl('path', {
          d: `M ${pt.x} ${pt.y - 10} L ${pt.x + 6} ${pt.y} L ${pt.x} ${pt.y + 10} L ${pt.x - 6} ${pt.y} Z`,
          fill: '#e6c58b',
          stroke: '#3a2514',
          'stroke-width': 1,
          transform: `rotate(${deg + 90} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`
        });
        baseGroup.append(star);
      }

      // Subtle stereographic astrolabe altitude arcs in dial background (atmospheric depth, zero noise)
      const reticleGroup = svgEl('g', { class: 'obs-svg-reticle', opacity: '0.16' });
      for (const rr of [324, 278, 232]) {
        reticleGroup.append(svgEl('circle', {
          cx: CENTER, cy: CENTER, r: rr,
          fill: 'none',
          stroke: '#d6b277',
          'stroke-width': 0.75,
          'stroke-dasharray': '2 7'
        }));
      }
      baseGroup.append(reticleGroup);
      svg.append(baseGroup);

      // 2. Zodiac Sign Ring (r = 390..458)
      const zodiacGroup = svgEl('g', { class: 'obs-svg-zodiac-ring' });
      for (let i = 0; i < 12; i++) {
        const sign = Data.ZODIAC_SIGNS[i];
        const startLon = i * 30;
        const endLon = (i + 1) * 30;
        const startAng = eclipticToWheelAngle(startLon, ascLon);
        const endAng = eclipticToWheelAngle(endLon, ascLon);
        const midAng = eclipticToWheelAngle(startLon + 15, ascLon);
        const elColor = ELEMENT_COLORS[sign.element] || '#dfc08c';

        const sector = svgEl('g', { class: 'obs-zodiac-sector' });
        sector.append(svgEl('path', {
          d: sectorPath(CENTER, CENTER, R_ZODIAC_IN, R_ZODIAC_OUT, startAng, endAng),
          fill: i % 2 === 0 ? 'rgba(223, 192, 140, 0.045)' : 'rgba(12, 6, 18, 0.35)',
          stroke: 'rgba(223, 192, 140, 0.28)',
          'stroke-width': 1
        }));

        // Element color micro-arc on outer edge of zodiac band
        const arcStart = eclipticToWheelAngle(startLon + 2, ascLon);
        const arcEnd = eclipticToWheelAngle(endLon - 2, ascLon);
        const a1 = polarPoint(CENTER, CENTER, R_ZODIAC_OUT - 3.5, arcStart);
        const a2 = polarPoint(CENTER, CENTER, R_ZODIAC_OUT - 3.5, arcEnd);
        sector.append(svgEl('path', {
          d: `M ${a1.x.toFixed(2)} ${a1.y.toFixed(2)} A ${R_ZODIAC_OUT - 3.5} ${R_ZODIAC_OUT - 3.5} 0 0 0 ${a2.x.toFixed(2)} ${a2.y.toFixed(2)}`,
          fill: 'none',
          stroke: elColor,
          'stroke-width': 2.2,
          'stroke-opacity': 0.55
        }));

        // Crisp pure-SVG engraved zodiac symbol & subtle Chinese name
        const gp = polarPoint(CENTER, CENTER, 432, midAng);
        const zPath = ZODIAC_PATHS[sign.id];
        if (zPath) {
          sector.append(renderSymbolIcon(zPath, gp.x, gp.y, 24, '#f1d7a8', 1.75));
        }

        const np = polarPoint(CENTER, CENTER, 404, midAng);
        const label = svgEl('text', {
          x: np.x.toFixed(2),
          y: np.y.toFixed(2),
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          fill: 'rgba(232, 202, 152, 0.88)',
          'font-size': '13.5',
          'font-family': '"Study Song", "Songti SC", serif',
          'letter-spacing': '0.06em'
        });
        label.textContent = sign.zhName.replace('座', '');

        const title = svgEl('title');
        title.textContent = `${sign.zhName} ${sign.enName} (${sign.elementZh})`;
        sector.append(title, label);
        zodiacGroup.append(sector);
      }
      svg.append(zodiacGroup);

      // 3. Precision 360-Degree Brass Protractor Scale (r = 368..390)
      const scaleGroup = svgEl('g', { class: 'obs-svg-scale' });
      scaleGroup.append(
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_ZODIAC_OUT,
          fill: 'none', stroke: 'rgba(232, 196, 134, 0.58)', 'stroke-width': 1.4
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_SCALE_OUT,
          fill: 'none', stroke: 'rgba(232, 196, 134, 0.62)', 'stroke-width': 1.3
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_SCALE_IN,
          fill: 'none', stroke: 'rgba(214, 175, 118, 0.42)', 'stroke-width': 1
        })
      );

      for (let d = 0; d < 360; d++) {
        const ang = eclipticToWheelAngle(d, ascLon);
        const isSign = d % 30 === 0;
        const isTen = d % 10 === 0;
        const isFive = d % 5 === 0;
        const rIn = isSign ? R_SCALE_IN : (isTen ? R_SCALE_IN + 5 : (isFive ? R_SCALE_IN + 10 : R_SCALE_IN + 15));
        const p1 = polarPoint(CENTER, CENTER, rIn, ang);
        const p2 = polarPoint(CENTER, CENTER, R_SCALE_OUT, ang);
        scaleGroup.append(svgEl('line', {
          x1: p1.x.toFixed(2), y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2), y2: p2.y.toFixed(2),
          stroke: isSign ? '#f0cf92' : (isTen ? 'rgba(232, 194, 132, 0.62)' : (isFive ? 'rgba(218, 180, 120, 0.42)' : 'rgba(212, 175, 122, 0.22)')),
          'stroke-width': isSign ? 1.5 : (isTen ? 1.05 : 0.7)
        }));
      }
      svg.append(scaleGroup);

      // 4. Whole Sign House Divisions & House Ring
      const housesGroup = svgEl('g', { class: 'obs-svg-houses' });
      if (mode === 'biwheel') {
        housesGroup.append(svgEl('circle', {
          cx: CENTER, cy: CENTER, r: 288,
          fill: 'none', stroke: 'rgba(223, 192, 140, 0.28)', 'stroke-width': 1, 'stroke-dasharray': '4 4'
        }));
      }
      housesGroup.append(
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_HOUSE_OUT,
          fill: 'none', stroke: 'rgba(223, 192, 140, 0.36)', 'stroke-width': 1.1
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_ASPECT_RING,
          fill: `url(#${uid}-aspect-chamber)`,
          stroke: 'rgba(232, 194, 132, 0.56)',
          'stroke-width': 1.4
        })
      );

      for (let i = 0; i < 12; i++) {
        const cuspLon = (baseChart.angles.ascSignIndex + i) * 30;
        const cuspAng = eclipticToWheelAngle(cuspLon, ascLon);
        const midAng = eclipticToWheelAngle(cuspLon + 15, ascLon);
        const isAngular = i % 3 === 0;

        const h1 = polarPoint(CENTER, CENTER, R_ASPECT_RING, cuspAng);
        const h2 = polarPoint(CENTER, CENTER, R_SCALE_IN, cuspAng);
        housesGroup.append(svgEl('line', {
          x1: h1.x.toFixed(2), y1: h1.y.toFixed(2),
          x2: h2.x.toFixed(2), y2: h2.y.toFixed(2),
          stroke: isAngular ? 'rgba(236, 198, 134, 0.44)' : 'rgba(212, 175, 122, 0.16)',
          'stroke-width': isAngular ? 1.2 : 0.85,
          'stroke-dasharray': isAngular ? '' : '3 5'
        }));

        const numR = (R_ASPECT_RING + R_HOUSE_OUT) / 2;
        const hp = polarPoint(CENTER, CENTER, numR, midAng);
        const hText = svgEl('text', {
          x: hp.x.toFixed(2),
          y: hp.y.toFixed(2),
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          fill: isAngular ? 'rgba(244, 214, 158, 0.9)' : 'rgba(218, 186, 136, 0.62)',
          'font-size': isAngular ? '14.5' : '13',
          'font-family': '"Study Cormorant", Georgia, serif',
          'font-weight': isAngular ? '600' : '400',
          'letter-spacing': '0.06em'
        });
        hText.textContent = Data.HOUSES[i].numeral;
        housesGroup.append(hText);
      }
      if (mode === 'biwheel') {
        const legendTop = svgEl('text', {
          x: CENTER,
          y: (CENTER - R_ASPECT_RING + 18).toFixed(2),
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          fill: 'rgba(235, 204, 152, 0.74)',
          'font-size': '11.5',
          'font-family': '"Study Song", "Songti SC", serif',
          'letter-spacing': '0.08em'
        });
        legendTop.textContent = '内环·本命 ◈ 外环·流日';
        housesGroup.append(legendTop);
      }
      svg.append(housesGroup);

      // 5. Cardinal Axes (ASC / DSC / MC / IC) positioned cleanly outside central chord chamber
      const axisGroup = svgEl('g', { class: 'obs-svg-axes' });
      const cardinals = [
        { label: 'ASC', lon: baseChart.angles.asc, primary: true },
        { label: 'DSC', lon: baseChart.angles.dsc, primary: false },
        { label: 'MC', lon: baseChart.angles.mc, primary: true },
        { label: 'IC', lon: baseChart.angles.ic, primary: false }
      ];
      const placedAxisAngles = [];
      for (const axis of cardinals) {
        const ang = eclipticToWheelAngle(axis.lon, ascLon);
        const p1 = polarPoint(CENTER, CENTER, R_ASPECT_RING, ang);
        const p2 = polarPoint(CENTER, CENTER, R_SCALE_OUT, ang);
        axisGroup.append(svgEl('line', {
          x1: p1.x.toFixed(2), y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2), y2: p2.y.toFixed(2),
          stroke: axis.primary ? 'rgba(246, 214, 154, 0.72)' : 'rgba(223, 192, 140, 0.42)',
          'stroke-width': axis.primary ? 1.6 : 1.1
        }));

        if (axis.primary) {
          const tip = polarPoint(CENTER, CENTER, R_SCALE_IN - 2, ang);
          const leftWing = polarPoint(CENTER, CENTER, R_SCALE_IN - 12, ang - 1.5);
          const rightWing = polarPoint(CENTER, CENTER, R_SCALE_IN - 12, ang + 1.5);
          axisGroup.append(svgEl('polygon', {
            points: `${tip.x.toFixed(2)},${tip.y.toFixed(2)} ${leftWing.x.toFixed(2)},${leftWing.y.toFixed(2)} ${rightWing.x.toFixed(2)},${rightWing.y.toFixed(2)}`,
            fill: '#f4d69c'
          }));
        }

        const nearExisting = placedAxisAngles.some(prev => Math.abs(signedDelta(prev, ang)) < 14);
        const plaqueR = nearExisting ? R_SCALE_IN - 38 : R_SCALE_IN - 18;
        placedAxisAngles.push(ang);
        const lp = polarPoint(CENTER, CENTER, plaqueR, ang);
        const pill = svgEl('rect', {
          x: (lp.x - 20).toFixed(2),
          y: (lp.y - 9.5).toFixed(2),
          width: 40,
          height: 19,
          rx: 3,
          fill: 'rgba(15, 8, 21, 0.95)',
          stroke: axis.primary ? 'rgba(244, 212, 152, 0.82)' : 'rgba(218, 180, 120, 0.5)',
          'stroke-width': 1
        });
        const tx = svgEl('text', {
          x: lp.x.toFixed(2),
          y: lp.y.toFixed(2),
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          fill: axis.primary ? '#fbe5bc' : '#d8ba88',
          'font-size': '11',
          'font-family': '"Study Cormorant", Georgia, serif',
          'font-weight': '600',
          'letter-spacing': '0.08em'
        });
        tx.textContent = axis.label;
        axisGroup.append(pill, tx);
      }
      svg.append(axisGroup);

      // 6. Compute placed planet rings (AstroChart collision-free layout)
      const primaryPlanets = (mode === 'biwheel' ? (natalChart || baseChart).planets : baseChart.planets) || [];
      const primaryRadius = mode === 'biwheel' ? 248 : 302;
      const primaryNodes = resolvePlanetCollisions(
        primaryPlanets.map(p => ({
          ...p,
          ring: mode === 'biwheel' ? 'natal' : 'primary',
          rawAngle: eclipticToWheelAngle(p.longitude, ascLon)
        })),
        mode === 'biwheel' ? 14.5 : 13
      );

      let outerNodes = [];
      if (mode === 'biwheel' && transitChart?.planets?.length) {
        outerNodes = resolvePlanetCollisions(
          transitChart.planets.map(p => ({
            ...p,
            ring: 'transit',
            rawAngle: eclipticToWheelAngle(p.longitude, ascLon)
          })),
          12.5
        );
      }

      const primaryAngleById = new Map(primaryNodes.map(n => [n.id, n.visualAngle]));
      const outerAngleById = new Map(outerNodes.map(n => [n.id, n.visualAngle]));
      for (const n of primaryNodes) {
        const key = `${n.ring}:${n.id}`;
        nodeAngleIndex.set(key, n.visualAngle);
        planetRadiusIndex.set(key, primaryRadius);
        if (!nodeAngleIndex.has(n.id)) {
          nodeAngleIndex.set(n.id, n.visualAngle);
          planetRadiusIndex.set(n.id, primaryRadius);
        }
      }
      for (const n of outerNodes) {
        nodeAngleIndex.set(`transit:${n.id}`, n.visualAngle);
        planetRadiusIndex.set(`transit:${n.id}`, 328);
      }

      // 7. Central Aspect Geometry Chamber (unobstructed velvet space)
      const chamberDecor = svgEl('g', { class: 'obs-svg-chamber-decor', 'pointer-events': 'none' });
      chamberDecor.append(
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: R_ASPECT_RING - 34,
          fill: 'none', stroke: 'rgba(218, 180, 120, 0.1)', 'stroke-width': 0.8, 'stroke-dasharray': '2 6'
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: 16,
          fill: '#13091a', stroke: 'rgba(223, 192, 140, 0.42)', 'stroke-width': 1.2
        }),
        svgEl('circle', {
          cx: CENTER, cy: CENTER, r: 4,
          fill: '#dfc08c'
        })
      );
      svg.append(chamberDecor);

      const chordsGroup = svgEl('g', { class: 'obs-svg-chords' });
      const activeAspects = mode === 'biwheel'
        ? (crossAspects || []).slice(0, 18)
        : (baseChart.aspects || []).slice(0, 18);

      const chordR = R_ASPECT_RING - 4;
      for (const asp of activeAspects) {
        const angA = mode === 'biwheel' ? outerAngleById.get(asp.a) : primaryAngleById.get(asp.a);
        const angB = primaryAngleById.get(asp.b);
        if (!Number.isFinite(angA) || !Number.isFinite(angB)) continue;
        const p1 = polarPoint(CENTER, CENTER, chordR, angA);
        const p2 = polarPoint(CENTER, CENTER, chordR, angB);

        const chordGroup = svgEl('g', {
          class: 'obs-aspect-chord',
          'data-aspect-chord': '1',
          'data-a': asp.a,
          'data-b': asp.b,
          tabindex: '0',
          role: 'button',
          'aria-label': `${asp.aName} ${asp.zhName} ${asp.bName} 容许度 ${asp.orb.toFixed(1)} 度`
        });

        const hitLine = svgEl('line', {
          x1: p1.x.toFixed(2), y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2), y2: p2.y.toFixed(2),
          stroke: 'transparent',
          'stroke-width': 14
        });
        const visLine = svgEl('line', {
          class: 'obs-aspect-line',
          x1: p1.x.toFixed(2), y1: p1.y.toFixed(2),
          x2: p2.x.toFixed(2), y2: p2.y.toFixed(2),
          stroke: asp.color,
          'stroke-width': (1.15 + asp.strength * 1.45).toFixed(2),
          'stroke-opacity': (0.44 + asp.strength * 0.44).toFixed(2),
          'stroke-dasharray': asp.dash || ''
        });
        // Small endpoint anchor dots on the aspect ring
        const dot1 = svgEl('circle', {
          cx: p1.x.toFixed(2), cy: p1.y.toFixed(2), r: 2.3,
          fill: asp.color, 'fill-opacity': 0.78
        });
        const dot2 = svgEl('circle', {
          cx: p2.x.toFixed(2), cy: p2.y.toFixed(2), r: 2.3,
          fill: asp.color, 'fill-opacity': 0.78
        });

        chordGroup.append(visLine, dot1, dot2, hitLine);

        const label = `${asp.aName} ${asp.glyph} ${asp.bName} · ${asp.zhName} (${asp.orb.toFixed(1)}° ${asp.applying ? '入相' : '出相'})`;
        const triggerAspect = () => {
          highlightedAspect = [asp.a, asp.b];
          focusedPlanetKey = null;
          setAlidade(angA, planetRadiusIndex.get(asp.a) || primaryRadius);
          applyHighlightState();
          onSelectAspect?.(asp);
        };
        chordGroup.addEventListener('mouseenter', () => {
          showTooltip(label, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - 12);
        });
        chordGroup.addEventListener('mouseleave', hideTooltip);
        chordGroup.addEventListener('click', triggerAspect);
        chordGroup.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerAspect();
          }
        });
        chordsGroup.append(chordGroup);
      }
      svg.append(chordsGroup);

      // 8. Delicate Skeletonized Brass Alidade Sight-Wire (NEVER obscures center aspect chords)
      alidadeGroup = svgEl('g', {
        class: 'obs-svg-alidade',
        transform: `rotate(${alidadeAngle.toFixed(2)} ${CENTER} ${CENTER})`,
        'pointer-events': 'none'
      });
      // Outer sighting needle from aspect ring edge to bezel scale + opposite vernier tail
      alidadeGroup.append(
        svgEl('line', {
          x1: CENTER + R_ASPECT_RING + 4, y1: CENTER,
          x2: CENTER + R_SCALE_OUT + 4, y2: CENTER,
          stroke: '#f7dfa8', 'stroke-width': 1.5, 'stroke-opacity': 0.85
        }),
        svgEl('polygon', {
          points: `${CENTER + R_SCALE_OUT + 6},${CENTER} ${CENTER + R_SCALE_OUT - 6},${CENTER - 4.5} ${CENTER + R_SCALE_OUT - 6},${CENTER + 4.5}`,
          fill: '#f7dfa8'
        }),
        svgEl('circle', {
          class: 'obs-alidade-reticle',
          cx: CENTER + primaryRadius, cy: CENTER, r: 28,
          fill: 'none', stroke: '#f7dfa8', 'stroke-width': 1.2, 'stroke-dasharray': '4 4', 'stroke-opacity': 0.72
        }),
        svgEl('line', {
          x1: CENTER - R_SCALE_OUT, y1: CENTER,
          x2: CENTER - R_SCALE_IN - 6, y2: CENTER,
          stroke: 'rgba(232, 194, 132, 0.45)', 'stroke-width': 1.1
        })
      );
      svg.append(alidadeGroup);

      // 9. High-Contrast Engraved Planet Medallions
      function drawPlanetRing(nodes, radius, medalR, ringName) {
        const group = svgEl('g', { class: `obs-svg-planets obs-ring-${ringName}` });
        const tickOuter = ringName === 'natal' && mode === 'biwheel' ? 286 : R_SCALE_IN;
        const fillGrad = ringName === 'transit' ? `url(#${uid}-medal-transit)` : `url(#${uid}-medal)`;

        for (const node of nodes) {
          const tickPt = polarPoint(CENTER, CENTER, tickOuter, node.rawAngle);
          const nodePt = polarPoint(CENTER, CENTER, radius, node.visualAngle);
          const tint = PLANET_TINTS[node.id] || '#f1d7a8';

          // True ecliptic degree leader & brass rivet dot
          const leader = svgEl('g', { class: 'obs-planet-leader', 'pointer-events': 'none' });
          leader.append(
            svgEl('line', {
              x1: tickPt.x.toFixed(2), y1: tickPt.y.toFixed(2),
              x2: nodePt.x.toFixed(2), y2: nodePt.y.toFixed(2),
              stroke: ringName === 'transit' ? 'rgba(247, 217, 156, 0.48)' : 'rgba(218, 180, 120, 0.36)',
              'stroke-width': 1
            }),
            svgEl('circle', {
              cx: tickPt.x.toFixed(2), cy: tickPt.y.toFixed(2), r: 2.8,
              fill: tint, stroke: '#100816', 'stroke-width': 0.8
            })
          );
          group.append(leader);

          const pGroup = svgEl('g', {
            class: 'obs-planet-node',
            'data-planet-node': '1',
            'data-planet-id': node.id,
            'data-ring': ringName,
            tabindex: '0',
            role: 'button',
            'aria-label': `${ringName === 'transit' ? '流日' : ''}${node.zhName} 落 ${node.sign.zhName} ${node.degreeText} 第${node.house}宫${node.retrograde ? ' 逆行' : ''}`
          });

          // Outer hover halo
          pGroup.append(svgEl('circle', {
            class: 'obs-planet-halo',
            cx: nodePt.x.toFixed(2), cy: nodePt.y.toFixed(2), r: (medalR + 5).toFixed(2)
          }));

          // Dark enamel medallion body with beveled brass rim
          pGroup.append(svgEl('circle', {
            class: 'obs-planet-disc',
            cx: nodePt.x.toFixed(2), cy: nodePt.y.toFixed(2), r: medalR.toFixed(2),
            fill: fillGrad,
            stroke: ringName === 'transit' ? '#f2cf8e' : 'rgba(223, 192, 140, 0.72)',
            'stroke-width': ringName === 'transit' ? 1.8 : 1.4
          }));

          // Subtle inner hairline ring
          pGroup.append(svgEl('circle', {
            cx: nodePt.x.toFixed(2), cy: nodePt.y.toFixed(2), r: (medalR - 3.2).toFixed(2),
            fill: 'none',
            stroke: tint,
            'stroke-opacity': 0.35,
            'stroke-width': 0.75
          }));

          // High-contrast pure-SVG engraved planetary symbol
          const pPath = PLANET_PATHS[node.id];
          if (pPath) {
            pGroup.append(renderSymbolIcon(pPath, nodePt.x, nodePt.y, medalR >= 21 ? 24 : 20, tint, 1.9));
          }

          // Compact degree readout tucked inward along the radius (single-wheel mode for maximum clarity)
          if (mode !== 'biwheel') {
            const degPt = polarPoint(CENTER, CENTER, radius - medalR - 14, node.visualAngle);
            const degLabel = svgEl('text', {
              x: degPt.x.toFixed(2),
              y: degPt.y.toFixed(2),
              'text-anchor': 'middle',
              'dominant-baseline': 'central',
              fill: 'rgba(238, 212, 168, 0.86)',
              'font-size': '12',
              'font-family': '"Study Cormorant", Georgia, serif'
            });
            degLabel.textContent = `${Math.floor(node.degreeInSign)}°`;
            pGroup.append(degLabel);
          }

          // Clean vector retrograde badge
          if (node.retrograde) {
            const rx = nodePt.x + medalR * 0.76;
            const ry = nodePt.y - medalR * 0.72;
            pGroup.append(
              svgEl('circle', {
                cx: rx.toFixed(2), cy: ry.toFixed(2), r: 8.5,
                fill: '#6d182d', stroke: '#f0b8a8', 'stroke-width': 1
              }),
              (() => {
                const rt = svgEl('text', {
                  x: rx.toFixed(2), y: (ry + 0.5).toFixed(2),
                  'text-anchor': 'middle', 'dominant-baseline': 'central',
                  fill: '#ffe6de', 'font-size': '10.5',
                  'font-family': '"Study Cormorant", Georgia, serif', 'font-weight': '700'
                });
                rt.textContent = 'R';
                return rt;
              })()
            );
          }

          const tipText = `${ringName === 'transit' ? '流日 · ' : (ringName === 'natal' ? '本命 · ' : '')}${node.zhName} ${node.glyph} · ${node.sign.zhName} ${node.degreeText} · 第${node.house}宫${node.retrograde ? ' · 逆行' : ''}`;
          const activatePlanet = () => {
            focusedPlanetKey = `${ringName}:${node.id}`;
            highlightedAspect = null;
            setAlidade(node.visualAngle, radius);
            applyHighlightState();
            onSelectPlanet?.(node, ringName);
          };

          pGroup.addEventListener('mouseenter', () => showTooltip(tipText, nodePt.x, nodePt.y - medalR - 12));
          pGroup.addEventListener('mouseleave', hideTooltip);
          pGroup.addEventListener('click', activatePlanet);
          pGroup.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              activatePlanet();
            }
          });
          group.append(pGroup);
        }
        svg.append(group);
      }

      drawPlanetRing(primaryNodes, primaryRadius, mode === 'biwheel' ? 18 : 22, mode === 'biwheel' ? 'natal' : 'primary');
      if (outerNodes.length) {
        drawPlanetRing(outerNodes, 328, 19, 'transit');
      }

      applyHighlightState();
    }

    function focusPlanet(planetId, preferredRing) {
      if (!planetId) return false;
      const key = preferredRing && nodeAngleIndex.has(`${preferredRing}:${planetId}`)
        ? `${preferredRing}:${planetId}`
        : (nodeAngleIndex.has(`transit:${planetId}`) ? `transit:${planetId}` : planetId);
      const angle = nodeAngleIndex.get(key);
      if (!Number.isFinite(angle)) return false;
      focusedPlanetKey = key;
      highlightedAspect = null;
      setAlidade(angle, planetRadiusIndex.get(key));
      applyHighlightState();
      return true;
    }

    function highlightAspect(planetA, planetB) {
      if (!planetA || !planetB) return false;
      highlightedAspect = [planetA, planetB];
      focusedPlanetKey = null;
      const key = nodeAngleIndex.has(`transit:${planetA}`) ? `transit:${planetA}` : planetA;
      const angle = nodeAngleIndex.get(key);
      if (Number.isFinite(angle)) setAlidade(angle, planetRadiusIndex.get(key));
      applyHighlightState();
      return true;
    }

    function clearHighlight() {
      focusedPlanetKey = null;
      highlightedAspect = null;
      alidadeGroup?.classList.remove('is-engaged');
      applyHighlightState();
    }

    function destroy() {
      container.innerHTML = '';
    }

    return {
      render,
      focusPlanet,
      highlightAspect,
      clearHighlight,
      destroy,
      getSvgElement: () => svg,
      getLastRender: () => lastRender
    };
  }

  function buildWheelSvgMarkup(options = {}, pixelSize = 1560) {
    const host = document.createElement('div');
    const instance = createWheel(host);
    instance.render(options);
    const svg = instance.getSvgElement();
    svg.setAttribute('xmlns', SVG_NS);
    svg.setAttribute('width', String(pixelSize));
    svg.setAttribute('height', String(pixelSize));
    return svg.outerHTML;
  }

  return {
    normalizeDeg,
    eclipticToWheelAngle,
    polarPoint,
    resolvePlanetCollisions,
    createWheel,
    buildWheelSvgMarkup
  };
});
