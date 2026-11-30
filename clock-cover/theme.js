/* One continuous dark-night gothic light cycle, sampled by the cover's existing animation loop. */
(() => {
  'use strict';
  const PERIOD_MS = 180000;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const composite = (base, top, alpha) => mix(base, top, alpha);
  const luminance = rgb => rgb.reduce((sum, value, i) => {
    const v = value / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  }, 0);
  const contrast = (a, b) => {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
  };
  const minimumContrast = (ink, backgrounds) => Math.min(...backgrounds.map(bg => contrast(ink, bg)));

  function parseColor(value) {
    const raw = value.trim();
    if (/^#[\da-f]{6}$/i.test(raw)) return [1, 3, 5].map(i => parseInt(raw.slice(i, i + 2), 16));
    if (/^#[\da-f]{3}$/i.test(raw)) return [1, 2, 3].map(i => parseInt(raw[i] + raw[i], 16));
    if (/^\d+(?:\.\d+)?(?:\s*[, ]\s*\d+(?:\.\d+)?){2}$/.test(raw)) return raw.split(/\s*[, ]\s*/).map(Number);
    return null;
  }

  // Crimson candlelight passes through aged amber, withered rose plum, and a cold indigo rain hint, then returns.
  // Each material retains its obsidian-velvet hierarchy while typography, brass highlights and dark dial stay constant.
  const anchorKeys = [
    '--ground', '--ground-top', '--ambient-rgb', '--aura-rgb', '--paper-mid', '--paper-low',
    '--fold-hi', '--fold-mid', '--fold-low', '--steel-mid', '--steel-low',
    '--envelope-front-hi', '--envelope-front-low'
  ];
  const anchors = [
    ['#180e14','#28141e','#6a2232','#8e273d','#1c131d','#100a12','#742537','#461522','#200a11','#c49c64','#6c5037','#481927','#270e17'],
    ['#1a0f14','#2a161f','#722635','#992b40','#1d131d','#110a12','#792838','#4a1723','#220b12','#c69f66','#6e5238','#4b1b28','#290f18'],
    ['#1b1014','#2c181e','#792d34','#a0343e','#1e141d','#110b12','#7b2c37','#4c1922','#240c11','#c9a269','#72553a','#4d1c27','#2b1017'],
    ['#1b1212','#2d1c19','#7f382e','#9d4436','#1e151a','#120c10','#783132','#4b1d1f','#240e10','#cca66d','#76583c','#4c1e22','#2a1014'],
    ['#1b1312','#2e1e1a','#834031','#9c4f38','#1f161a','#120d10','#753433','#492021','#230f11','#cea870','#785a3d','#4a1f23','#291115'],
    ['#191114','#2a1a1c','#773334','#903d3c','#1d151c','#110c12','#6e2b35','#441923','#200c12','#caa36b','#74563b','#461b25','#260f16'],
    ['#160f17','#251625','#62293e','#7c2c4a','#1b131e','#100b13','#63243b','#3c1627','#1d0b14','#c29b67','#6c513a','#401829','#230d18'],
    ['#130e18','#211528','#522846','#642c52','#19121e','#0f0b14','#54233e','#321529','#180a16','#bc9667','#674e3c','#38162a','#1f0d19'],
    ['#110f1a','#1d172c','#3e2c52','#4c3160','#171320','#0d0b16','#462849','#2a1831','#140c1a','#b6936c','#624e40','#301930','#1b0f1c'],
    ['#0e101c','#1a1e31','#2c365c','#363c6c','#151522','#0c0d17','#3a3052','#221c36','#100e1e','#b29676','#5e5047','#281e36','#171222'],
    ['#10101b','#1c1b2e','#383054','#483462','#171421','#0e0d16','#482c4b','#2c1a33','#150d1c','#b79871','#625042','#311b31','#1b101d'],
    ['#140f17','#221625','#54273e','#6f2a4a','#1a131f','#0f0b14','#61253c','#3b1627','#1c0a14','#be9968','#69503b','#3e1829','#220d17']
  ];

  function makeStops(base) {
    return anchors.map(anchor => {
      const colors = { ...base };
      anchorKeys.forEach((key, i) => { colors[key] = parseColor(anchor[i]); });
      colors['--window-rgb'] = colors['--ambient-rgb'];
      colors['--envelope-back-hi'] = mix(colors['--envelope-front-hi'], colors['--paper-low'], .32);
      colors['--envelope-back-low'] = mix(colors['--envelope-front-low'], colors['--paper-low'], .38);
      colors['--envelope-flap-hi'] = mix(colors['--envelope-front-hi'], colors['--fold-hi'], .25);
      colors['--envelope-flap-low'] = mix(colors['--envelope-front-low'], colors['--fold-low'], .3);
      colors['--letter-low'] = mix(base['--letter-low'], colors['--paper-mid'], .3);
      colors['--envelope-crease'] = mix(colors['--envelope-front-low'], colors['--fold-low'], .55);
      colors['--seal-hi'] = mix(base['--seal-hi'], colors['--fold-hi'], .38);
      colors['--seal-low'] = mix(base['--seal-low'], colors['--fold-mid'], .36);
      colors['--seal-ink'] = mix(base['--seal-ink'], colors['--fold-low'], .35);
      colors['--gear-light'] = mix(base['--gear-light'], colors['--steel-mid'], .3);
      colors['--dust-ink'] = mix(base['--dust-ink'], colors['--steel-mid'], .22);
      return colors;
    });
  }

  function backgroundSamples(colors) {
    const ground = colors['--ground'];
    let bright = composite(colors['--ground-top'], colors['--ambient-rgb'], .26);
    bright = composite(bright, colors['--window-rgb'], .22 * .68);
    return [ground, bright, composite(ground, colors['--dust-ink'], .12), composite(bright, colors['--dust-ink'], .12)];
  }

  function samplePalette(stops, phase) {
    const count = stops.length;
    const position = ((phase % 1 + 1) % 1) * count;
    const index = Math.floor(position), t = position - index, s = 1 - t;
    // A periodic cubic B-spline has continuous speed/acceleration at every join.
    // Nonnegative weights also keep every color inside the authored RGB range.
    const weights = [s ** 3 / 6, (3*t**3 - 6*t*t + 4) / 6, (-3*t**3 + 3*t*t + 3*t + 1) / 6, t ** 3 / 6];
    const neighbors = [-1, 0, 1, 2].map(offset => stops[(index + offset + count) % count]);
    const colors = {};
    for (const key of Object.keys(stops[0])) {
      colors[key] = [0, 1, 2].map(channel => neighbors.reduce((sum, stop, i) => sum + stop[key][channel] * weights[i], 0));
    }
    return { colors, entryInk: colors['--ink'], backgrounds: backgroundSamples(colors) };
  }

  class AmbientCycle {
    constructor({ period = PERIOD_MS, reduced = false } = {}) {
      this.period = period; this.phase = 0; this.lastStamp = null; this.reduced = reduced;
    }
    update(now) {
      if (this.reduced) { this.suspend(); return false; }
      const previous = this.lastStamp;
      this.lastStamp = now;
      // The first frame after a suspension or sleep preserves the displayed color.
      if (previous === null || now <= previous || now - previous > 1000) return false;
      this.phase = (this.phase + Math.min(now - previous, 120) / this.period) % 1;
      return true;
    }
    suspend() { this.lastStamp = null; }
    setReducedMotion(reduced) { this.reduced = reduced; this.suspend(); }
  }

  function create(root, options) {
    const style = getComputedStyle(root), base = {}, formats = {};
    for (const key of Array.from(style)) {
      if (!key.startsWith('--')) continue;
      const value = style.getPropertyValue(key).trim(), color = parseColor(value);
      if (!color) continue;
      base[key] = color;
      formats[key] = value.startsWith('#') ? 'color' : value.includes(',') ? 'comma' : 'space';
    }
    const stops = makeStops(base), state = new AmbientCycle(options), painted = new Map();
    let dustColor = '';
    const rgb = color => color.map(v => Number(v.toFixed(3))).join(' ');
    const paint = () => {
      const resolved = samplePalette(stops, state.phase);
      for (const [key, color] of Object.entries(resolved.colors)) {
        const format = formats[key];
        const value = format === 'color' ? `rgb(${rgb(color)})` : format === 'comma' ? color.map(v => v.toFixed(3)).join(',') : rgb(color);
        if (painted.get(key) !== value) { root.style.setProperty(key, value); painted.set(key, value); }
      }
      const ink = `rgb(${rgb(resolved.entryInk)})`;
      if (painted.get('--entry-ink') !== ink) { root.style.setProperty('--entry-ink', ink); painted.set('--entry-ink', ink); }
      dustColor = resolved.colors['--dust-ink'].map(v => v.toFixed(3)).join(',');
    };
    paint();
    return {
      get dustColor() { return dustColor; },
      update(now) { if (state.update(now)) paint(); },
      suspend() { state.suspend(); },
      setReducedMotion(reduced) { state.setReducedMotion(reduced); }
    };
  }
  const api = { create, AmbientCycle, makeStops, samplePalette, parseColor, contrast, minimumContrast, backgroundSamples, PERIOD_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.PaperClockTheme = api;
})();
