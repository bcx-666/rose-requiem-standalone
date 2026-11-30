const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const theme = require('../clock-cover/theme.js');
const { Pulse } = require('../clock-cover/mechanism.js');

const css = fs.readFileSync(path.join(__dirname, '../clock-cover/cover.css'), 'utf8');
const day = {};
for (const [, block] of css.matchAll(/:root\s*\{([^}]+)\}/g)) {
  for (const item of block.split(';')) {
    const separator = item.indexOf(':');
    if (separator < 0) continue;
    const key = item.slice(0, separator).trim();
    const color = theme.parseColor(item.slice(separator + 1));
    if (color) day[key] = color;
  }
}
const stops = theme.makeStops(day);

test('light starts automatically and completes a full loop in 180 visible seconds', () => {
  assert.equal(theme.PERIOD_MS, 180000);
  const cycle = new theme.AmbientCycle();
  assert.equal(cycle.update(0), false);
  for (let stamp = 40; stamp <= theme.PERIOD_MS / 2; stamp += 40) cycle.update(stamp);
  assert.ok(Math.abs(cycle.phase - .5) < 1e-10);
  for (let stamp = theme.PERIOD_MS / 2 + 40; stamp <= theme.PERIOD_MS; stamp += 40) cycle.update(stamp);
  assert.ok(Math.min(cycle.phase, 1 - cycle.phase) < 1e-10);
});

test('all intermediate colors keep copy and every entry interaction readable', () => {
  const entryFill = day['--entry-fill'] ?? [110, 29, 48];
  for (let i = 0; i <= 10000; i++) {
    const result = theme.samplePalette(stops, i / 10000);
    for (const key of ['--ink', '--muted', '--accent-deep']) {
      assert.ok(theme.minimumContrast(result.colors[key], result.backgrounds) >= 4.5, `copy ${key} at ${i / 10000}`);
    }
    for (const alpha of [.1, .18, .24, .34]) {
      const entryBackgrounds = result.backgrounds.map(bg => bg.map((v, c) => v * (1 - alpha) + entryFill[c] * alpha));
      assert.ok(theme.minimumContrast(result.entryInk, entryBackgrounds) >= 4.5, `entry alpha=${alpha} at ${i / 10000}`);
    }
    assert.ok(theme.contrast(result.colors['--note-ink'], result.colors['--note-paper']) >= 4.5);
    for (const color of Object.values(result.colors)) assert.ok(color.every(v => Number.isFinite(v) && v >= -1e-10 && v <= 255 + 1e-10));
    for (const key of ['--ink', '--muted', '--accent-deep']) result.colors[key].forEach((value, channel) => assert.ok(Math.abs(value - day[key][channel]) < 1e-10));
  }
});

test('every color and its speed remain continuous at all joins and the loop seam', () => {
  const epsilon = 1e-6;
  for (let join = 0; join <= stops.length; join++) {
    const phase = join / stops.length;
    const before = theme.samplePalette(stops, phase - epsilon).colors;
    const at = theme.samplePalette(stops, phase).colors;
    const after = theme.samplePalette(stops, phase + epsilon).colors;
    for (const key of Object.keys(at)) for (let channel = 0; channel < 3; channel++) {
      assert.ok(Math.abs(after[key][channel] - before[key][channel]) < .002, `${key} at ${phase}`);
      const left = (at[key][channel] - before[key][channel]) / epsilon;
      const right = (after[key][channel] - at[key][channel]) / epsilon;
      assert.ok(Math.abs(left - right) < .03, `speed of ${key} at ${phase}`);
    }
  }
  const start = theme.samplePalette(stops, 0).colors;
  assert.deepEqual(theme.samplePalette(stops, 1).colors, start);
  const changed = theme.samplePalette(stops, .80).colors;
  assert.ok(Math.abs(changed['--ground-top'][2] - start['--ground-top'][2]) > 12, 'the color drift has a visible range');
  for (const key of ['--paper-hi', '--dial', '--steel-hi']) {
    changed[key].forEach((value, channel) => assert.ok(Math.abs(value - start[key][channel]) < 1e-10));
  }
});

test('the crimson candle peak differs from cold midnight rain while highlights and text stay stable', () => {
  const warm = theme.samplePalette(stops, .25).colors;
  const cool = theme.samplePalette(stops, .80).colors;
  assert.ok(warm['--ground'][0] > warm['--ground'][2]);
  assert.ok(cool['--ground'][2] > cool['--ground'][0]);
  assert.ok(warm['--fold-mid'][0] - warm['--fold-mid'][2] > 30);
  assert.ok(cool['--fold-mid'][2] - cool['--fold-mid'][0] > 10);
  assert.ok(warm['--seal-low'][0] > warm['--seal-low'][2]);
  for (const key of ['--paper-hi', '--dial', '--steel-hi', '--ink', '--muted', '--accent-deep']) {
    warm[key].forEach((value, channel) => assert.ok(Math.abs(value - cool[key][channel]) < 1e-10));
  }
});

test('hidden pages, sleep and changing reduced motion freeze color without resetting phase', () => {
  const cycle = new theme.AmbientCycle();
  cycle.update(0); cycle.update(40);
  const shown = cycle.phase;
  cycle.suspend(); cycle.update(60000);
  assert.equal(cycle.phase, shown);
  cycle.update(60040);
  assert.ok(cycle.phase > shown);
  const beforeSleep = cycle.phase;
  cycle.update(3600000);
  assert.equal(cycle.phase, beforeSleep);
  cycle.setReducedMotion(true); cycle.update(3600040);
  assert.equal(cycle.phase, beforeSleep);
  cycle.setReducedMotion(false); cycle.update(3600080);
  assert.equal(cycle.phase, beforeSleep);
  cycle.update(3600120);
  assert.ok(cycle.phase > beforeSleep);
  const reduced = new theme.AmbientCycle({ reduced: true });
  reduced.update(0); reduced.update(40);
  assert.equal(reduced.phase, 0);
});

test('manual activation has one bounded rise, peak, settle and cooldown', () => {
  const pulse = new Pulse();
  assert.equal(pulse.start(100), true);
  assert.equal(pulse.sample(100).energy, 0);
  assert.equal(pulse.start(300), false);
  assert.equal(pulse.sample(1900).energy, 1);
  assert.equal(pulse.sample(3700).active, false);
  assert.equal(pulse.sample(3700).energy, 0);
  assert.equal(pulse.start(4000), false);
  assert.equal(pulse.start(4300), true);
});

test('live hours and user touches never stack or extend an active response', () => {
  const pulse = new Pulse();
  pulse.start(0, { source: 'manual' });
  assert.equal(pulse.start(1500, { source: 'hour' }), false);
  assert.equal(pulse.sample(3600).active, false);
  assert.equal(pulse.start(4000, { source: 'hour' }), true);
  assert.equal(pulse.start(5000, { source: 'manual' }), false);
  pulse.cancel();
  assert.equal(pulse.sample(5001).active, false);
  assert.equal(pulse.sample(5001).available, true);
});

test('reduced motion keeps intentional static feedback and suppresses automatic pulses', () => {
  const pulse = new Pulse();
  assert.equal(pulse.start(0, { source: 'hour', reduced: true }), false);
  assert.equal(pulse.start(100, { source: 'manual', reduced: true }), true);
  assert.equal(pulse.sample(200).active, true);
  assert.equal(pulse.sample(200).energy, 0);
  assert.equal(pulse.sample(320).active, false);
  assert.equal(pulse.sample(749).available, false);
  assert.equal(pulse.sample(750).available, true);
});
