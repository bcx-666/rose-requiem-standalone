(function (root, factory) {
  'use strict';
  const common = typeof module === 'object' && module.exports;
  let AstronomyLib = root?.Astronomy;
  let DataLib = root?.RoseObservatoryData;
  if (common) {
    if (!AstronomyLib) AstronomyLib = require('./vendor/astronomy.browser.min.js');
    if (!DataLib) DataLib = require('./observatory-data.js');
  }
  const api = factory(AstronomyLib, DataLib);
  if (common) module.exports = api;
  if (root) root.RoseObservatoryEngine = api;
})(globalThis.window ?? null, function (Astronomy, Data) {
  'use strict';

  const STORAGE_KEYS = Object.freeze({
    profile: 'rose_requiem_room_v1/observatory/profile',
    history: 'rose_requiem_room_v1/observatory/history',
    snapshot: 'rose_requiem_room_v1/observatory/snapshot'
  });

  const ARCHIVE_LIMIT = 30;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;
  const SIX_HOURS_MS = 6 * 3600 * 1000;
  const memoryFallback = {
    profile: null,
    history: [],
    snapshot: null
  };

  function safeStorage(storage) {
    if (storage !== undefined) return storage;
    try { return globalThis.localStorage || null; } catch { return null; }
  }

  function normalizeDeg(deg) {
    const num = Number(deg);
    if (!Number.isFinite(num)) return 0;
    const mod = num % 360;
    return mod < 0 ? mod + 360 : mod;
  }

  function signedAngleDelta(fromDeg, toDeg) {
    return ((normalizeDeg(toDeg) - normalizeDeg(fromDeg) + 540) % 360) - 180;
  }

  function shortestAngleDiff(aDeg, bDeg) {
    return Math.abs(signedAngleDelta(aDeg, bDeg));
  }

  function formatDegreeInSign(degInSign) {
    const clamped = Math.max(0, Math.min(29.9999, Number(degInSign) || 0));
    let deg = Math.floor(clamped);
    let min = Math.round((clamped - deg) * 60);
    if (min >= 60) {
      deg = Math.min(29, deg + 1);
      min = 0;
    }
    return `${String(deg).padStart(2, '0')}°${String(min).padStart(2, '0')}′`;
  }

  function signForLongitude(lon) {
    const idx = Math.floor(normalizeDeg(lon) / 30) % 12;
    return Data.ZODIAC_SIGNS[idx];
  }

  function formatPartsUtcMs(date, tz) {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    const parts = {};
    for (const part of dtf.formatToParts(date)) {
      if (part.type !== 'literal') parts[part.type] = Number(part.value);
    }
    const hour = parts.hour === 24 ? 0 : (parts.hour || 0);
    return Date.UTC(parts.year, (parts.month || 1) - 1, parts.day || 1, hour, parts.minute || 0, parts.second || 0);
  }

  function offsetAtInstant(date, tz, fallbackOffset = 8) {
    const fallback = Number.isFinite(Number(fallbackOffset)) ? Number(fallbackOffset) : 0;
    if (!tz || typeof tz !== 'string' || !tz.trim()) return fallback;
    try {
      const valid = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
      const asUtc = formatPartsUtcMs(valid, tz.trim());
      if (!Number.isFinite(asUtc)) return fallback;
      // Round to nearest minute to avoid sub-second drift in historical LMT offsets
      return Math.round((asUtc - valid.getTime()) / 60000) / 60;
    } catch {
      return fallback;
    }
  }

  function parseCalendarDateTime(dateStr, timeStr = '12:00') {
    const m = typeof dateStr === 'string' && dateStr.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const rawDay = Number(m[3]);
    if (month < 1 || month > 12 || rawDay < 1 || rawDay > 31) return null;
    const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const day = Math.min(rawDay, maxDay);
    const tm = typeof timeStr === 'string' && timeStr.trim().match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
    const hour = tm ? Math.min(23, Math.max(0, Number(tm[1]))) : 12;
    const minute = tm ? Math.min(59, Math.max(0, Number(tm[2]))) : 0;
    const second = tm && tm[3] ? Math.min(59, Math.max(0, Number(tm[3]))) : 0;
    return { year, month, day, hour, minute, second };
  }

  function resolveTimezoneOffsetHours(dateStr, timeStr = '12:00', tz = '', fallbackOffset = 8) {
    const fallback = Number.isFinite(Number(fallbackOffset)) ? Number(fallbackOffset) : 0;
    if (!tz || typeof tz !== 'string' || !tz.trim()) return fallback;
    const parsed = parseCalendarDateTime(dateStr, timeStr);
    if (!parsed) return offsetAtInstant(new Date(), tz, fallback);
    try {
      const cleanTz = tz.trim();
      const guessUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day, parsed.hour, parsed.minute, parsed.second);
      const offset1 = formatPartsUtcMs(new Date(guessUtc), cleanTz) - guessUtc;
      const utc1 = guessUtc - offset1;
      const offset2 = formatPartsUtcMs(new Date(utc1), cleanTz) - utc1;
      if (!Number.isFinite(offset2)) return fallback;
      return Math.round(offset2 / 60000) / 60;
    } catch {
      return fallback;
    }
  }

  function toUTCDate({ dateStr, timeStr = '12:00', tzOffset = 8, tz = '' } = {}) {
    if (dateStr instanceof Date && Number.isFinite(dateStr.getTime())) {
      return new Date(dateStr.getTime());
    }
    const parsed = parseCalendarDateTime(dateStr, timeStr);
    if (!parsed) return new Date();
    const tzHours = tz ? resolveTimezoneOffsetHours(dateStr, timeStr, tz, tzOffset) : (Number.isFinite(Number(tzOffset)) ? Number(tzOffset) : 0);
    const utcMs = Date.UTC(parsed.year, parsed.month - 1, parsed.day, parsed.hour, parsed.minute, parsed.second) - Math.round(tzHours * 3600000);
    const result = new Date(utcMs);
    return Number.isFinite(result.getTime()) ? result : new Date();
  }

  function formatLocalDateTime(date, tzOffset = 8) {
    const ms = (date instanceof Date ? date.getTime() : Date.now()) + Math.round((Number(tzOffset) || 0) * 3600000);
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const h = String(d.getUTCHours()).padStart(2, '0');
    const min = String(d.getUTCMinutes()).padStart(2, '0');
    const tzText = tzOffset >= 0 ? `UTC+${tzOffset}` : `UTC${tzOffset}`;
    return `${y}-${mo}-${day} ${h}:${min} (${tzText})`;
  }

  function computeAngles(date, lat = 39.9042, lon = 116.4074) {
    const time = Astronomy.MakeTime(date);
    const gastHours = Astronomy.SiderealTime(date);
    const tilt = typeof Astronomy.e_tilt === 'function' ? Astronomy.e_tilt(time) : null;
    const obliquityDeg = Number.isFinite(tilt?.tobl) ? tilt.tobl : 23.4392911;

    const lstHours = (gastHours + lon / 15) % 24;
    const ramcDeg = normalizeDeg(lstHours * 15);
    const ramc = ramcDeg * DEG2RAD;
    const eps = obliquityDeg * DEG2RAD;
    const clampedLat = Math.max(-65.5, Math.min(65.5, Number(lat) || 0));
    const phi = clampedLat * DEG2RAD;

    const mc = normalizeDeg(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * RAD2DEG);
    const ic = normalizeDeg(mc + 180);

    const ascRaw = Math.atan2(
      Math.cos(ramc),
      -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))
    ) * RAD2DEG;
    const asc = normalizeDeg(ascRaw);
    const dsc = normalizeDeg(asc + 180);
    const ascSignIndex = Math.floor(asc / 30) % 12;

    return {
      lstHours: (lstHours + 24) % 24,
      ramc: ramcDeg,
      obliquity: obliquityDeg,
      asc,
      dsc,
      mc,
      ic,
      ascSignIndex,
      ascSign: Data.ZODIAC_SIGNS[ascSignIndex],
      mcSign: signForLongitude(mc)
    };
  }

  function getPlanetLongitude(bodyId, date) {
    if (bodyId === 'sun') {
      return normalizeDeg(Astronomy.SunPosition(date).elon);
    }
    if (bodyId === 'moon') {
      return normalizeDeg(Astronomy.EclipticGeoMoon(date).lon);
    }
    const body = Astronomy.Body[Data.PLANETS.find(p => p.id === bodyId)?.body || bodyId];
    const vec = Astronomy.GeoVector(body, date, true);
    return normalizeDeg(Astronomy.Ecliptic(vec).elon);
  }

  function computePlanets(date, ascSignIndex = 0) {
    const before = new Date(date.getTime() - SIX_HOURS_MS);
    const after = new Date(date.getTime() + SIX_HOURS_MS);

    return Data.PLANETS.map(meta => {
      const longitude = getPlanetLongitude(meta.id, date);
      const lonBefore = getPlanetLongitude(meta.id, before);
      const lonAfter = getPlanetLongitude(meta.id, after);
      // Speed in degrees per day over 12-hour centered window
      const speedDegPerDay = signedAngleDelta(lonBefore, lonAfter) * 2;
      const retrograde = meta.id !== 'sun' && meta.id !== 'moon' && speedDegPerDay < 0;

      const signIndex = Math.floor(longitude / 30) % 12;
      const sign = Data.ZODIAC_SIGNS[signIndex];
      const degreeInSign = longitude % 30;
      const house = ((signIndex - ascSignIndex + 12) % 12) + 1;
      const houseMeta = Data.HOUSES[house - 1];

      return {
        ...meta,
        longitude,
        speedDegPerDay,
        retrograde,
        signIndex,
        sign,
        degreeInSign,
        degreeText: formatDegreeInSign(degreeInSign),
        house,
        houseMeta
      };
    });
  }

  function resolveMoonPhaseMeta(phaseAngle) {
    const deg = normalizeDeg(phaseAngle);
    for (const phase of Data.MOON_PHASES) {
      if (phase.minAngle > phase.maxAngle) {
        if (deg >= phase.minAngle || deg < phase.maxAngle) return phase;
      } else if (deg >= phase.minAngle && deg < phase.maxAngle) {
        return phase;
      }
    }
    return Data.MOON_PHASES[0];
  }

  function computeMoonState(date) {
    const phaseAngle = normalizeDeg(Astronomy.MoonPhase(date));
    const illum = Astronomy.Illumination(Astronomy.Body.Moon, date);
    const illumination = Number.isFinite(illum?.phase_fraction)
      ? Math.max(0, Math.min(1, illum.phase_fraction))
      : (1 - Math.cos(phaseAngle * DEG2RAD)) / 2;
    const moonLon = normalizeDeg(Astronomy.EclipticGeoMoon(date).lon);
    const sign = signForLongitude(moonLon);
    const phase = resolveMoonPhaseMeta(phaseAngle);

    let nextNew = null;
    let nextFull = null;
    try {
      const n = Astronomy.SearchMoonPhase(0, date, 40);
      if (n?.date) {
        nextNew = {
          dateISO: n.date.toISOString(),
          daysFromNow: Math.max(0, (n.date.getTime() - date.getTime()) / 86400000)
        };
      }
      const f = Astronomy.SearchMoonPhase(180, date, 40);
      if (f?.date) {
        nextFull = {
          dateISO: f.date.toISOString(),
          daysFromNow: Math.max(0, (f.date.getTime() - date.getTime()) / 86400000)
        };
      }
    } catch {}

    return {
      phaseAngle,
      illumination,
      illuminationPct: Math.round(illumination * 100),
      longitude: moonLon,
      sign,
      phase,
      nextNew,
      nextFull
    };
  }

  function computeAspects(planetsA, planetsB = planetsA, { cross = false, orbScale = 1 } = {}) {
    const listA = Array.isArray(planetsA) ? planetsA : [];
    const listB = Array.isArray(planetsB) ? planetsB : [];
    const results = [];

    for (let i = 0; i < listA.length; i++) {
      const startJ = cross ? 0 : i + 1;
      for (let j = startJ; j < listB.length; j++) {
        const a = listA[i];
        const b = listB[j];
        if (!a || !b) continue;
        if (!cross && a.id === b.id) continue;

        const diff = shortestAngleDiff(a.longitude, b.longitude);
        let best = null;
        for (const asp of Data.ASPECTS) {
          const allowedOrb = asp.orb * orbScale;
          const orb = Math.abs(diff - asp.angle);
          if (orb <= allowedOrb) {
            if (!best || orb < best.orb) {
              best = { asp, orb, allowedOrb };
            }
          }
        }
        if (!best) continue;

        const stepHours = 0.25; // 6 hours in days
        const nextDiff = shortestAngleDiff(
          a.longitude + (a.speedDegPerDay || 0) * stepHours,
          b.longitude + (b.speedDegPerDay || 0) * stepHours
        );
        const nextOrb = Math.abs(nextDiff - best.asp.angle);
        const applying = nextOrb < best.orb;
        const strength = Math.max(0, Math.min(1, 1 - best.orb / best.allowedOrb));

        results.push({
          ...best.asp,
          a: a.id,
          b: b.id,
          aName: cross ? `流日·${a.zhName}` : a.zhName,
          bName: cross ? `本命·${b.zhName}` : b.zhName,
          aGlyph: a.glyph,
          bGlyph: b.glyph,
          cross,
          orb: Number(best.orb.toFixed(2)),
          strength: Number(strength.toFixed(3)),
          applying
        });
      }
    }

    return results.sort((x, y) => x.orb - y.orb);
  }

  function buildEpigram(chart, persona = 'classic') {
    const dark = persona === 'dark';
    const top = chart.aspects?.[0];
    const moon = chart.moon?.phase;
    const retro = chart.retrogradePlanets || [];
    if (top && top.orb <= 2.5) {
      return dark
        ? `${moon?.zhName || '夜空'}之下，${top.aName}${top.zhName}${top.bName}正逼近精确刻度。`
        : `${moon?.zhName || '微光'}与${top.aName}${top.zhName}${top.bName}同行，宜看清眼下分寸。`;
    }
    if (retro.length >= 2) {
      return dark
        ? `${retro.map(p => p.zhName).slice(0, 2).join('与')}双双逆行，旧账与未竟之事会自己敲门。`
        : `${retro.map(p => p.zhName).slice(0, 2).join('、')}正放慢步调，正好回头收拾未完的书页。`;
    }
    return moon ? (dark ? moon.darkWhisper : moon.classicWhisper) : '群星行经黄铜刻度，各自报时。';
  }

  function computeChart({
    date = new Date(),
    lat = 39.9042,
    lon = 116.4074,
    tzOffset = 8,
    tz = '',
    label = '北京',
    mode = 'transit',
    persona = 'classic',
    id
  } = {}) {
    const validDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const effectiveOffset = tz ? offsetAtInstant(validDate, tz, tzOffset) : (Number.isFinite(Number(tzOffset)) ? Number(tzOffset) : 8);
    const angles = computeAngles(validDate, lat, lon);
    const planets = computePlanets(validDate, angles.ascSignIndex);
    const moon = computeMoonState(validDate);
    const aspects = computeAspects(planets, planets, { cross: false, orbScale: 1 });
    const houses = Data.HOUSES.map((h, i) => {
      const signIndex = (angles.ascSignIndex + i) % 12;
      const sign = Data.ZODIAC_SIGNS[signIndex];
      return {
        ...h,
        signIndex,
        sign,
        cuspLongitude: signIndex * 30,
        planets: planets.filter(p => p.house === h.number).map(p => p.id)
      };
    });

    const elements = { fire: 0, earth: 0, air: 0, water: 0 };
    const modalities = { cardinal: 0, fixed: 0, mutable: 0 };
    for (const p of planets) {
      elements[p.sign.element] = (elements[p.sign.element] || 0) + 1;
      modalities[p.sign.modality] = (modalities[p.sign.modality] || 0) + 1;
    }
    const elementZhMap = { fire: '火象', earth: '土象', air: '风象', water: '水象' };
    const dominantKey = Object.entries(elements).sort((a, b) => b[1] - a[1])[0]?.[0] || 'fire';
    const sunPlanet = planets[0];
    const moonPlanet = planets[1];
    const retrogradePlanets = planets.filter(p => p.retrograde);
    const bigThree = `太阳${sunPlanet.sign.zhName} · 月亮${moonPlanet.sign.zhName} · 上升${angles.ascSign.zhName}`;

    const chart = {
      id: id || `obs_${validDate.getTime()}_${Math.random().toString(16).slice(2, 8)}`,
      timestamp: validDate.getTime(),
      dateISO: validDate.toISOString(),
      dateLabel: formatLocalDateTime(validDate, effectiveOffset),
      mode,
      location: { lat: Number(lat), lon: Number(lon), tzOffset: Number(effectiveOffset), tz: tz || '', label: String(label || '观星点') },
      angles,
      houses,
      planets,
      moon,
      aspects,
      elements,
      modalities,
      dominantElement: elementZhMap[dominantKey] || '火象',
      retrogradePlanets,
      bigThree
    };
    chart.epigram = buildEpigram(chart, persona);
    return chart;
  }

  function computeBiWheel({
    natalDate,
    natalLocation = { lat: 39.9042, lon: 116.4074, tzOffset: 8, label: '北京' },
    transitDate = new Date(),
    transitLocation = natalLocation,
    persona = 'classic'
  } = {}) {
    const natal = computeChart({
      date: natalDate || new Date('1998-06-21T08:00:00Z'),
      lat: natalLocation.lat,
      lon: natalLocation.lon,
      tzOffset: natalLocation.tzOffset,
      tz: natalLocation.tz || '',
      label: natalLocation.label || '本命坐标',
      mode: 'natal',
      persona
    });
    const transit = computeChart({
      date: transitDate,
      lat: transitLocation.lat,
      lon: transitLocation.lon,
      tzOffset: transitLocation.tzOffset,
      tz: transitLocation.tz || '',
      label: transitLocation.label || '流日坐标',
      mode: 'transit',
      persona
    });
    // Cross aspects: outer transit planets against inner natal planets
    const crossAspects = computeAspects(transit.planets, natal.planets, { cross: true, orbScale: 0.72 });
    return {
      mode: 'biwheel',
      natal,
      transit,
      crossAspects,
      epigram: buildEpigram({ ...transit, aspects: crossAspects.length ? crossAspects : transit.aspects }, persona)
    };
  }

  function synthesizeChartSummary(chart, { persona = 'classic', crossAspects = null } = {}) {
    const dark = persona === 'dark';
    if (!chart) return { headline: '', paragraphs: [], epigram: '' };
    const sun = chart.planets?.[0];
    const moon = chart.planets?.[1];
    const asc = chart.angles?.ascSign;
    const moonPhase = chart.moon?.phase;
    const activeAspects = Array.isArray(crossAspects) && crossAspects.length ? crossAspects : chart.aspects;
    const topAsp = activeAspects?.[0];

    const p1 = dark
      ? `天顶与地平线合拢于此：太阳落入${sun?.sign?.zhName || ''}第${sun?.house || 1}宫，月亮照在${moon?.sign?.zhName || ''}第${moon?.house || 1}宫，上升定格${asc?.zhName || ''}。${sun?.sign?.darkTone || ''}`
      : `今夜星盘以${chart.bigThree}为经纬。太阳安放于${sun?.sign?.zhName || ''}第${sun?.house || 1}宫，月亮在${moon?.sign?.zhName || ''}第${moon?.house || 1}宫轻声应和。${sun?.sign?.classicTone || ''}`;

    const p2 = topAsp
      ? (dark
        ? `最尖锐的一条相位弦线落在${topAsp.aName}${topAsp.zhName}${topAsp.bName}（容许度 ${topAsp.orb.toFixed(1)}°）：${topAsp.darkMean}`
        : `盘中最清晰的牵引来自${topAsp.aName}${topAsp.zhName}${topAsp.bName}（容许度 ${topAsp.orb.toFixed(1)}°）：${topAsp.classicMean}`)
      : (dark ? '此刻主星间并未咬死在紧相位上，空间空出，反而最考验自律。' : '此刻群星相位疏朗，像雨后静下来的长廊，正适合不紧不慢地整理心绪。');

    const p3 = moonPhase
      ? `${moonPhase.zhName}（照度 ${chart.moon.illuminationPct}%）· ${dark ? moonPhase.darkWhisper : moonPhase.classicWhisper}`
      : '';

    return {
      headline: chart.bigThree,
      epigram: buildEpigram(chart, persona),
      paragraphs: [p1, p2, p3].filter(Boolean)
    };
  }

  function defaultProfile() {
    return {
      label: '我的本命盘',
      dateStr: '1998-06-21',
      timeStr: '20:30',
      cityId: 'beijing',
      cityName: '北京',
      lat: 39.9042,
      lon: 116.4074,
      tzOffset: 8,
      tz: 'Asia/Shanghai'
    };
  }

  function loadProfile(storage) {
    const store = safeStorage(storage);
    try {
      const raw = store?.getItem?.(STORAGE_KEYS.profile);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.dateStr) {
          return { ...defaultProfile(), ...parsed };
        }
      }
    } catch {}
    return memoryFallback.profile ? { ...memoryFallback.profile } : defaultProfile();
  }

  function saveProfile(profile, storage) {
    const store = safeStorage(storage);
    const clean = {
      ...defaultProfile(),
      ...(profile && typeof profile === 'object' ? profile : {}),
      lat: Number.isFinite(Number(profile?.lat)) ? Math.max(-85, Math.min(85, Number(profile.lat))) : 39.9042,
      lon: Number.isFinite(Number(profile?.lon)) ? Math.max(-180, Math.min(180, Number(profile.lon))) : 116.4074,
      tzOffset: Number.isFinite(Number(profile?.tzOffset)) ? Math.max(-12, Math.min(14, Number(profile.tzOffset))) : 8
    };
    memoryFallback.profile = clean;
    try { store?.setItem?.(STORAGE_KEYS.profile, JSON.stringify(clean)); } catch {}
    return clean;
  }

  function loadArchive(storage) {
    const store = safeStorage(storage);
    try {
      const raw = store?.getItem?.(STORAGE_KEYS.history);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          return list.filter(item => item && typeof item === 'object' && item.id);
        }
      }
    } catch {}
    return memoryFallback.history.slice();
  }

  function saveArchiveList(list, storage) {
    const trimmed = list.slice(0, ARCHIVE_LIMIT);
    memoryFallback.history = trimmed;
    const store = safeStorage(storage);
    try { store?.setItem?.(STORAGE_KEYS.history, JSON.stringify(trimmed)); } catch {}
    return trimmed;
  }

  function saveReading(entry, storage) {
    if (!entry || typeof entry !== 'object') return loadArchive(storage);
    const id = typeof entry.id === 'string' && entry.id.trim()
      ? entry.id.trim()
      : `obs_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    const record = {
      ...entry,
      id,
      savedAt: Number(entry.savedAt) || Date.now()
    };
    const current = loadArchive(storage).filter(item => item.id !== id);
    return saveArchiveList([record, ...current], storage);
  }

  function deleteReading(id, storage) {
    if (!id) return loadArchive(storage);
    const next = loadArchive(storage).filter(item => item.id !== id);
    return saveArchiveList(next, storage);
  }

  function writeManorSnapshot(chart, storage) {
    if (!chart || typeof chart !== 'object') return null;
    const top = chart.aspects?.[0];
    const snapshot = {
      mode: chart.mode || 'transit',
      dateLabel: chart.dateLabel || '',
      moonPhase: chart.moon?.phase?.zhName || '',
      illumination: chart.moon?.illuminationPct ?? null,
      bigThree: chart.bigThree || '',
      dominantElement: chart.dominantElement || '',
      retrograde: (chart.retrogradePlanets || []).map(p => p.zhName),
      topAspect: top ? `${top.aName}${top.zhName}${top.bName}(${top.orb.toFixed(1)}°)` : '',
      updatedAt: Date.now()
    };
    memoryFallback.snapshot = snapshot;
    const store = safeStorage(storage);
    try { store?.setItem?.(STORAGE_KEYS.snapshot, JSON.stringify(snapshot)); } catch {}
    return snapshot;
  }

  return {
    STORAGE_KEYS,
    ARCHIVE_LIMIT,
    normalizeDeg,
    signedAngleDelta,
    shortestAngleDiff,
    formatDegreeInSign,
    resolveTimezoneOffsetHours,
    toUTCDate,
    formatLocalDateTime,
    computeAngles,
    computePlanets,
    computeMoonState,
    computeAspects,
    computeChart,
    computeBiWheel,
    synthesizeChartSummary,
    defaultProfile,
    loadProfile,
    saveProfile,
    loadArchive,
    saveReading,
    deleteReading,
    writeManorSnapshot
  };
});
