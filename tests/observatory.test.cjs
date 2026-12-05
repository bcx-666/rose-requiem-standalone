'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const data = require('../study/observatory/observatory-data.js');
const engine = require('../study/observatory/observatory-engine.js');
const wheel = require('../study/observatory/observatory-wheel.js');
const instruments = require('../study/observatory/observatory-sky-orrery.js');
const poster = require('../study/observatory/observatory-poster.js');

const repoRoot = path.join(__dirname, '..');

function mockStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
}

test('all 77 observatory manifest assets are referenced by observatory-data.js and exist on disk', () => {
  const manifestPath = path.join(repoRoot, 'study/assets/observatory/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.count, 77);

  const referenced = new Set([
    ...Object.values(data.SCENES),
    ...Object.values(data.WHEEL_LAYERS),
    ...Object.values(data.UI_ASSETS),
    ...data.MOON_PHASES.map(m => m.asset),
    ...data.PLANETS.map(p => p.asset),
    ...data.ZODIAC_SIGNS.map(z => z.asset)
  ]);

  assert.equal(referenced.size, 77);
  for (const item of manifest.assets) {
    const expectedPath = `${data.ASSET_ROOT}/${item.path}`;
    assert.ok(referenced.has(expectedPath), `missing asset mapping for ${expectedPath}`);
    assert.ok(fs.existsSync(path.join(repoRoot, 'study', expectedPath)), `missing file ${expectedPath}`);
  }
});

test('astronomical engine matches reference equinox, full moon, new moon, and Mercury retrograde dates', () => {
  // 1. J2000 Vernal Equinox: 2000-03-20T07:35:00Z -> Sun near 0 deg Aries
  const equinox = engine.computeChart({ date: new Date('2000-03-20T07:35:00Z'), mode: 'transit' });
  const sunLon = equinox.planets[0].longitude;
  assert.ok(engine.shortestAngleDiff(sunLon, 0) < 0.2, `expected Sun near 0 deg, got ${sunLon}`);

  // 2. Full Moon: 2024-01-25T17:54:00Z
  const fullMoon = engine.computeChart({ date: new Date('2024-01-25T17:54:00Z'), mode: 'transit' });
  assert.equal(fullMoon.moon.phase.id, 'full');
  assert.ok(fullMoon.moon.illumination > 0.98);

  // 3. New Moon: 2024-01-11T11:57:00Z
  const newMoon = engine.computeChart({ date: new Date('2024-01-11T11:57:00Z'), mode: 'transit' });
  assert.equal(newMoon.moon.phase.id, 'new');
  assert.ok(newMoon.moon.illumination < 0.03);

  // 4. Mercury retrograde (2024-04-10) vs direct (2024-05-15)
  const mercRetro = engine.computeChart({ date: new Date('2024-04-10T00:00:00Z'), mode: 'transit' });
  const mercDirect = engine.computeChart({ date: new Date('2024-05-15T00:00:00Z'), mode: 'transit' });
  assert.equal(mercRetro.planets[2].retrograde, true);
  assert.equal(mercDirect.planets[2].retrograde, false);
  // Sun & Moon are never retrograde
  assert.equal(mercRetro.planets[0].retrograde, false);
  assert.equal(mercRetro.planets[1].retrograde, false);
});

test('Whole Sign houses, extreme latitude guard, Ptolemaic aspects, and bi-wheel calculations work reliably', () => {
  const natalDate = engine.toUTCDate({ dateStr: '1998-06-21', timeStr: '20:30', tzOffset: 8 });
  const polar = engine.computeChart({ date: natalDate, lat: 89, lon: 116.4, mode: 'natal' });
  assert.ok(Number.isFinite(polar.angles.asc));
  assert.ok(Number.isFinite(polar.angles.mc));
  assert.equal(polar.houses.length, 12);
  assert.equal(polar.houses[0].signIndex, polar.angles.ascSignIndex);

  const bi = engine.computeBiWheel({
    natalDate,
    natalLocation: { lat: 39.9042, lon: 116.4074, tzOffset: 8, label: '北京' },
    transitDate: new Date('2026-12-01T12:00:00Z')
  });
  assert.equal(bi.mode, 'biwheel');
  assert.equal(bi.natal.planets.length, 10);
  assert.equal(bi.transit.planets.length, 10);
  assert.ok(Array.isArray(bi.crossAspects));
});

test('wheel geometry places ASC at 180 deg and resolves stellium planet collisions without overlap', () => {
  assert.equal(wheel.eclipticToWheelAngle(120, 120), 180);
  assert.equal(wheel.eclipticToWheelAngle(210, 120), 90);
  assert.equal(wheel.eclipticToWheelAngle(300, 120), 0);

  const stellium = [
    { id: 'sun', rawAngle: 180 },
    { id: 'moon', rawAngle: 181 },
    { id: 'mercury', rawAngle: 182 },
    { id: 'venus', rawAngle: 183 },
    { id: 'mars', rawAngle: 184 }
  ];
  const resolved = wheel.resolvePlanetCollisions(stellium, 10);
  assert.equal(resolved.length, 5);
  for (let i = 0; i < resolved.length; i++) {
    for (let j = i + 1; j < resolved.length; j++) {
      const sep = engine.shortestAngleDiff(resolved[i].visualAngle, resolved[j].visualAngle);
      assert.ok(sep >= 9.2, `expected separation >= 9.2 deg, got ${sep}`);
    }
  }
});

test('poster layout stays bounded and non-overlapping inside 1080x1920', () => {
  const layout = poster.computeObservatoryPosterLayout(1080, 1920);
  assert.equal(layout.width, 1080);
  assert.equal(layout.height, 1920);
  assert.ok(layout.header.y + layout.header.h <= layout.wheel.y);
  assert.ok(layout.wheel.y + layout.wheel.h <= layout.triad.y);
  assert.ok(layout.triad.x + layout.triad.w <= layout.moonBox.x);
  assert.ok(layout.triad.y + layout.triad.h <= layout.footer.y);
  assert.ok(layout.footer.y + layout.footer.h <= layout.height);
});

test('observatory profile, snapshot, and 30-entry archive cap persist cleanly', () => {
  const storage = mockStorage();
  const savedProfile = engine.saveProfile({ label: '测试星图', dateStr: '1995-08-12', timeStr: '09:15', cityId: 'shanghai', cityName: '上海', lat: 31.23, lon: 121.47, tzOffset: 8 }, storage);
  assert.equal(engine.loadProfile(storage).cityName, '上海');
  assert.equal(savedProfile.cityId, 'shanghai');

  for (let i = 0; i < 35; i++) {
    engine.saveReading({ id: `rec_${i}`, dateLabel: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`, bigThree: '测试三轴' }, storage);
  }
  const archive = engine.loadArchive(storage);
  assert.equal(archive.length, engine.ARCHIVE_LIMIT);
  assert.equal(archive[0].id, 'rec_34');

  engine.deleteReading('rec_34', storage);
  assert.equal(engine.loadArchive(storage).length, 29);
});

test('planisphere sky dome and 3D brass orrery produce valid real-time astronomical coordinates', () => {
  const starIds = new Set(instruments.STAR_CATALOG.map(s => s[0]));
  assert.ok(starIds.size >= 90);
  for (const con of instruments.CONSTELLATIONS) {
    for (const [a, b] of con.lines) {
      assert.ok(starIds.has(a), `missing star ${a} in ${con.id}`);
      assert.ok(starIds.has(b), `missing star ${b} in ${con.id}`);
    }
  }

  const testDate = new Date('2026-12-01T12:00:00Z');
  const chart = engine.computeChart({ date: testDate, lat: 39.9042, lon: 116.4074, mode: 'transit' });

  const sky = instruments.computeSkyDomeState({ date: testDate, lat: 39.9042, lon: 116.4074, chartPlanets: chart.planets });
  assert.equal(sky.planets.length, 10);
  const polaris = sky.starHorizonById.get('polaris');
  assert.ok(polaris && Math.abs(polaris.altitude - 39.9) < 2.0, `Polaris altitude in Beijing should be near 39.9 deg, got ${polaris?.altitude}`);
  assert.ok(sky.eclipticCurve.length > 60);
  assert.ok(sky.milkyWay.length > 50);

  const orrery = instruments.computeOrreryState({ date: testDate, chartPlanets: chart.planets });
  assert.equal(orrery.bodies.length, 9);
  const earth = orrery.bodies.find(b => b.id === 'earth');
  assert.ok(earth && Math.abs(earth.distAU - 1.0) < 0.03, `Earth heliocentric distance should be near 1 AU, got ${earth?.distAU}`);
  const saturn = orrery.bodies.find(b => b.id === 'saturn');
  assert.ok(saturn && saturn.hasRing && saturn.distAU > 8.5 && saturn.distAU < 10.5);
  assert.ok(Number.isFinite(orrery.moon.pos.x) && Number.isFinite(orrery.moon.pos.y));
});

test('IANA timezone offset resolution handles DST transitions, historical Shanghai DST, Feb day clamping, and numeric fallback', () => {
  assert.equal(engine.resolveTimezoneOffsetHours('2026-07-01', '12:00', 'Europe/London'), 1);
  assert.equal(engine.resolveTimezoneOffsetHours('2026-01-15', '12:00', 'Europe/London'), 0);
  assert.equal(engine.resolveTimezoneOffsetHours('2026-07-01', '12:00', 'America/New_York'), -4);
  assert.equal(engine.resolveTimezoneOffsetHours('2026-01-15', '12:00', 'America/New_York'), -5);
  assert.equal(engine.resolveTimezoneOffsetHours('1988-07-01', '12:00', 'Asia/Shanghai'), 9);
  assert.equal(engine.resolveTimezoneOffsetHours('2026-07-01', '12:00', 'Asia/Shanghai'), 8);
  assert.equal(engine.resolveTimezoneOffsetHours('2026-07-01', '12:00', '', 5.5), 5.5);

  const summerLondon = engine.toUTCDate({ dateStr: '2026-07-01', timeStr: '12:00', tzOffset: 0, tz: 'Europe/London' });
  assert.equal(summerLondon.toISOString(), '2026-07-01T11:00:00.000Z');

  const summerYork = engine.toUTCDate({ dateStr: '2026-07-01', timeStr: '12:00', tzOffset: -5, tz: 'America/New_York' });
  assert.equal(summerYork.toISOString(), '2026-07-01T16:00:00.000Z');

  const febClamped = engine.toUTCDate({ dateStr: '2026-02-30', timeStr: '12:00', tzOffset: 0 });
  assert.equal(febClamped.toISOString(), '2026-02-28T12:00:00.000Z');

  const legacyFallback = engine.toUTCDate({ dateStr: '2026-07-01', timeStr: '12:00', tzOffset: -3 });
  assert.equal(legacyFallback.toISOString(), '2026-07-01T15:00:00.000Z');
});
