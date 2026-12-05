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
  if (root) root.RoseObservatoryInstruments = api;
})(globalThis.window ?? null, function (Astronomy, Data) {
  'use strict';

  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  // Spectral tint palette inspired by antique engraved star atlases (d3-celestial / Atlas of Space)
  const SPECTRAL_TINT = Object.freeze({
    O: '#bfd9ff',
    B: '#cfe2ff',
    A: '#f5f4ff',
    F: '#fff3db',
    G: '#ffe3b3',
    K: '#f7c188',
    M: '#eda082'
  });

  // Curated J2000 Hipparcos bright star catalog: [id, raHours, decDeg, mag, spectral, zhName, enName]
  const STAR_CATALOG = Object.freeze([
    // Ursa Minor / North Pole
    ['polaris', 2.530, 89.264, 1.98, 'F', '北极星', 'Polaris'],
    ['kochab', 14.845, 74.156, 2.08, 'K', '帝星', 'Kochab'],
    ['pherkad', 15.345, 71.834, 3.05, 'A', '太子', 'Pherkad'],
    // Ursa Major (Big Dipper)
    ['dubhe', 11.062, 61.751, 1.79, 'K', '天枢', 'Dubhe'],
    ['merak', 11.031, 56.382, 2.37, 'A', '天璇', 'Merak'],
    ['phecda', 11.897, 53.695, 2.44, 'A', '天玑', 'Phecda'],
    ['megrez', 12.257, 57.033, 3.31, 'A', '天权', 'Megrez'],
    ['alioth', 12.900, 55.960, 1.77, 'A', '玉衡', 'Alioth'],
    ['mizar', 13.399, 54.925, 2.27, 'A', '开阳', 'Mizar'],
    ['alkaid', 13.792, 49.313, 1.86, 'B', '瑶光', 'Alkaid'],
    // Cassiopeia
    ['caph', 0.153, 59.150, 2.27, 'F', '王良一', 'Caph'],
    ['schedar', 0.675, 56.537, 2.23, 'K', '王良四', 'Schedar'],
    ['gamma_cas', 0.945, 60.717, 2.47, 'B', '策星', 'Navi'],
    ['ruchbah', 1.430, 60.235, 2.68, 'A', '阁道三', 'Ruchbah'],
    ['segin', 1.907, 63.670, 3.37, 'B', '阁道二', 'Segin'],
    // Orion
    ['betelgeuse', 5.919, 7.407, 0.50, 'M', '参宿四', 'Betelgeuse'],
    ['rigel', 5.242, -8.202, 0.13, 'B', '参宿七', 'Rigel'],
    ['bellatrix', 5.419, 6.350, 1.64, 'B', '参宿五', 'Bellatrix'],
    ['mintaka', 5.533, -0.299, 2.23, 'O', '参宿三', 'Mintaka'],
    ['alnilam', 5.603, -1.202, 1.69, 'B', '参宿二', 'Alnilam'],
    ['alnitak', 5.679, -1.943, 1.77, 'O', '参宿一', 'Alnitak'],
    ['saiph', 5.796, -9.670, 2.09, 'B', '参宿六', 'Saiph'],
    // Canis Major & Minor
    ['sirius', 6.752, -16.716, -1.46, 'A', '天狼星', 'Sirius'],
    ['mirzam', 6.378, -17.956, 1.98, 'B', '军市一', 'Mirzam'],
    ['adhara', 6.977, -28.972, 1.50, 'B', '弧矢七', 'Adhara'],
    ['wezen', 7.140, -26.393, 1.84, 'F', '弧矢一', 'Wezen'],
    ['aludra', 7.402, -29.303, 2.45, 'B', '弧矢二', 'Aludra'],
    ['procyon', 7.655, 5.225, 0.34, 'F', '南河三', 'Procyon'],
    ['gomeisa', 7.453, 8.289, 2.89, 'B', '南河二', 'Gomeisa'],
    // Taurus
    ['aldebaran', 4.599, 16.509, 0.85, 'K', '毕宿五', 'Aldebaran'],
    ['elnath', 5.438, 28.607, 1.65, 'B', '五车五', 'Elnath'],
    ['alcyone', 3.791, 24.105, 2.87, 'B', '昴宿六', 'Alcyone'],
    ['zeta_tau', 5.627, 21.143, 3.00, 'B', '天关', 'Tianguan'],
    ['ain', 4.477, 19.180, 3.53, 'K', '毕宿一', 'Ain'],
    ['hyadum1', 4.330, 15.628, 3.65, 'K', '毕宿四', 'Prima Hyadum'],
    // Gemini
    ['castor', 7.577, 31.888, 1.58, 'A', '北河二', 'Castor'],
    ['pollux', 7.755, 28.026, 1.14, 'K', '北河三', 'Pollux'],
    ['alhena', 6.629, 16.399, 1.93, 'A', '井宿三', 'Alhena'],
    ['wasat', 7.335, 21.982, 3.53, 'F', '天樽二', 'Wasat'],
    ['mebsuta', 6.732, 25.131, 3.06, 'G', '井宿五', 'Mebsuta'],
    ['tejat', 6.383, 22.514, 2.87, 'M', '井宿一', 'Tejat'],
    // Auriga
    ['capella', 5.278, 45.998, 0.08, 'G', '五车二', 'Capella'],
    ['menkalinan', 5.992, 44.947, 1.90, 'A', '五车三', 'Menkalinan'],
    ['mahasim', 5.995, 37.213, 2.62, 'A', '五车四', 'Mahasim'],
    ['hassaleh', 4.950, 33.166, 2.69, 'K', '五车一', 'Hassaleh'],
    // Leo
    ['regulus', 10.140, 11.967, 1.35, 'B', '轩辕十四', 'Regulus'],
    ['denebola', 11.818, 14.572, 2.14, 'A', '五帝座一', 'Denebola'],
    ['algieba', 10.333, 19.842, 2.08, 'K', '轩辕十二', 'Algieba'],
    ['zosma', 11.235, 20.524, 2.56, 'A', '太微右垣五', 'Zosma'],
    ['chertan', 11.237, 15.430, 3.33, 'A', '太微右垣四', 'Chertan'],
    ['adhafera', 10.278, 23.417, 3.44, 'F', '轩辕十一', 'Adhafera'],
    ['rasalas', 9.879, 26.007, 3.88, 'K', '轩辕九', 'Rasalas'],
    // Virgo & Bootes
    ['spica', 13.420, -11.161, 0.97, 'B', '角宿一', 'Spica'],
    ['porrima', 12.694, -1.449, 2.74, 'F', '太微左垣二', 'Porrima'],
    ['vindemiatrix', 13.036, 10.959, 2.83, 'G', '太微左垣四', 'Vindemiatrix'],
    ['heze', 13.578, -0.596, 3.38, 'A', '角宿二', 'Heze'],
    ['zavijava', 11.845, 1.765, 3.61, 'F', '太微右垣一', 'Zavijava'],
    ['arcturus', 14.261, 19.182, -0.05, 'K', '大角星', 'Arcturus'],
    ['izar', 14.750, 27.074, 2.37, 'K', '梗河一', 'Izar'],
    ['muphrid', 13.911, 18.398, 2.68, 'G', '右摄提一', 'Muphrid'],
    // Cygnus, Lyra, Aquila (Summer Triangle)
    ['vega', 18.616, 38.784, 0.03, 'A', '织女星', 'Vega'],
    ['sheliak', 18.835, 33.363, 3.52, 'B', '渐台二', 'Sheliak'],
    ['sulafat', 18.982, 32.690, 3.24, 'B', '渐台三', 'Sulafat'],
    ['deneb', 20.690, 45.280, 1.25, 'A', '天津四', 'Deneb'],
    ['sadr', 20.370, 40.257, 2.23, 'F', '天津一', 'Sadr'],
    ['gienah_cyg', 20.770, 33.970, 2.48, 'K', '天津九', 'Gienah'],
    ['fawaris', 19.749, 45.131, 2.87, 'B', '天津二', 'Fawaris'],
    ['albireo', 19.512, 27.960, 3.08, 'K', '辇道增七', 'Albireo'],
    ['altair', 19.846, 8.868, 0.77, 'A', '牛郎星', 'Altair'],
    ['tarazed', 19.771, 10.613, 2.72, 'K', '河鼓三', 'Tarazed'],
    ['alshain', 19.922, 6.407, 3.71, 'G', '河鼓一', 'Alshain'],
    // Scorpius
    ['antares', 16.490, -26.432, 0.96, 'M', '心宿二', 'Antares'],
    ['shaula', 17.560, -37.104, 1.62, 'B', '尾宿八', 'Shaula'],
    ['sargas', 17.622, -42.998, 1.87, 'F', '尾宿五', 'Sargas'],
    ['dschubba', 16.006, -22.622, 2.32, 'B', '房宿三', 'Dschubba'],
    ['acrab', 16.091, -19.805, 2.62, 'B', '房宿四', 'Acrab'],
    ['larawag', 16.836, -34.293, 2.29, 'K', '尾宿二', 'Larawag'],
    ['paikauhale', 16.598, -28.216, 2.82, 'K', '心宿三', 'Paikauhale'],
    ['girtab', 17.708, -39.030, 2.41, 'B', '尾宿七', 'Girtab'],
    // Sagittarius (Teapot)
    ['kaus_australis', 18.403, -34.385, 1.85, 'B', '箕宿三', 'Kaus Australis'],
    ['nunki', 18.921, -26.297, 2.02, 'B', '斗宿四', 'Nunki'],
    ['ascella', 19.043, -29.880, 2.59, 'A', '斗宿六', 'Ascella'],
    ['kaus_media', 18.350, -29.828, 2.70, 'K', '箕宿二', 'Kaus Media'],
    ['kaus_borealis', 18.466, -25.422, 2.81, 'K', '斗宿二', 'Kaus Borealis'],
    ['alnasl', 18.097, -30.424, 2.99, 'K', '箕宿一', 'Alnasl'],
    // Pegasus & Andromeda
    ['markab', 23.079, 15.205, 2.49, 'B', '室宿一', 'Markab'],
    ['scheat', 23.063, 28.083, 2.42, 'M', '室宿二', 'Scheat'],
    ['algenib', 0.220, 15.184, 2.83, 'B', '壁宿一', 'Algenib'],
    ['alpheratz', 0.140, 29.091, 2.06, 'B', '壁宿二', 'Alpheratz'],
    ['enif', 21.736, 9.875, 2.39, 'K', '危宿三', 'Enif'],
    ['mirach', 1.162, 35.621, 2.05, 'M', '奎宿九', 'Mirach'],
    ['almach', 2.065, 42.330, 2.10, 'K', '天大将军一', 'Almach'],
    // Aries, Libra, Aquarius, Capricornus, Pisces Austrinus, Southern landmarks
    ['hamal', 2.120, 23.462, 2.00, 'K', '娄宿三', 'Hamal'],
    ['sheratan', 1.911, 20.808, 2.64, 'A', '娄宿一', 'Sheratan'],
    ['zubeneschamali', 15.283, -9.383, 2.61, 'B', '氐宿四', 'Zubeneschamali'],
    ['zubenelgenubi', 14.848, -16.042, 2.75, 'A', '氐宿一', 'Zubenelgenubi'],
    ['sadalmelik', 22.096, -0.320, 2.95, 'G', '危宿一', 'Sadalmelik'],
    ['sadalsuud', 21.526, -5.571, 2.90, 'G', '虚宿一', 'Sadalsuud'],
    ['deneb_algedi', 21.784, -16.127, 2.87, 'A', '垒壁阵四', 'Deneb Algedi'],
    ['dabih', 20.350, -14.781, 3.08, 'G', '牛宿一', 'Dabih'],
    ['fomalhaut', 22.961, -29.622, 1.16, 'A', '北落师门', 'Fomalhaut'],
    ['canopus', 6.399, -52.696, -0.74, 'A', '老人星', 'Canopus'],
    ['achernar', 1.629, -57.237, 0.46, 'B', '水委一', 'Achernar'],
    ['acrux', 12.443, -63.099, 0.77, 'B', '十字架二', 'Acrux'],
    ['mimosa', 12.795, -59.689, 1.25, 'B', '十字架三', 'Mimosa'],
    ['alpha_cen', 14.660, -60.834, -0.01, 'G', '南门二', 'Rigil Kentaurus'],
    ['hadar', 14.064, -60.373, 0.61, 'B', '马腹一', 'Hadar'],
    ['per_mirfak', 3.405, 49.861, 1.79, 'F', '天船三', 'Mirfak'],
    ['algol', 3.136, 40.956, 2.12, 'B', '大陵五', 'Algol'],
    ['rasalhague', 17.582, 12.560, 2.08, 'A', '候星', 'Rasalhague']
  ]);

  const STAR_BY_ID = new Map(STAR_CATALOG.map(s => [s[0], {
    id: s[0], ra: s[1], dec: s[2], mag: s[3], spec: s[4], zhName: s[5], enName: s[6]
  }]));

  const CONSTELLATIONS = Object.freeze([
    { id: 'uma', zhName: '大熊座', lines: [['dubhe', 'merak'], ['merak', 'phecda'], ['phecda', 'megrez'], ['megrez', 'dubhe'], ['megrez', 'alioth'], ['alioth', 'mizar'], ['mizar', 'alkaid']] },
    { id: 'cas', zhName: '仙后座', lines: [['caph', 'schedar'], ['schedar', 'gamma_cas'], ['gamma_cas', 'ruchbah'], ['ruchbah', 'segin']] },
    { id: 'ori', zhName: '猎户座', lines: [['betelgeuse', 'bellatrix'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'], ['mintaka', 'alnilam'], ['alnilam', 'alnitak'], ['mintaka', 'rigel'], ['alnitak', 'saiph'], ['rigel', 'saiph']] },
    { id: 'cma', zhName: '大犬座', lines: [['mirzam', 'sirius'], ['sirius', 'wezen'], ['wezen', 'adhara'], ['wezen', 'aludra']] },
    { id: 'tau', zhName: '金牛座', lines: [['elnath', 'ain'], ['ain', 'hyadum1'], ['hyadum1', 'aldebaran'], ['aldebaran', 'zeta_tau'], ['ain', 'alcyone']] },
    { id: 'gem', zhName: '双子座', lines: [['castor', 'pollux'], ['castor', 'mebsuta'], ['mebsuta', 'tejat'], ['pollux', 'wasat'], ['wasat', 'alhena']] },
    { id: 'aur', zhName: '御夫座', lines: [['capella', 'menkalinan'], ['menkalinan', 'mahasim'], ['mahasim', 'elnath'], ['elnath', 'hassaleh'], ['hassaleh', 'capella']] },
    { id: 'leo', zhName: '狮子座', lines: [['rasalas', 'adhafera'], ['adhafera', 'algieba'], ['algieba', 'regulus'], ['algieba', 'zosma'], ['zosma', 'denebola'], ['denebola', 'chertan'], ['chertan', 'regulus'], ['zosma', 'chertan']] },
    { id: 'vir', zhName: '室女座', lines: [['zavijava', 'porrima'], ['porrima', 'vindemiatrix'], ['porrima', 'spica'], ['spica', 'heze'], ['heze', 'vindemiatrix']] },
    { id: 'cyg', zhName: '天鹅座', lines: [['deneb', 'sadr'], ['sadr', 'albireo'], ['fawaris', 'sadr'], ['sadr', 'gienah_cyg']] },
    { id: 'lyr', zhName: '天琴座', lines: [['vega', 'sheliak'], ['sheliak', 'sulafat'], ['sulafat', 'vega']] },
    { id: 'aql', zhName: '天鹰座', lines: [['tarazed', 'altair'], ['altair', 'alshain']] },
    { id: 'sco', zhName: '天蝎座', lines: [['acrab', 'dschubba'], ['dschubba', 'antares'], ['antares', 'paikauhale'], ['paikauhale', 'larawag'], ['larawag', 'sargas'], ['sargas', 'girtab'], ['girtab', 'shaula']] },
    { id: 'sgr', zhName: '人马座', lines: [['alnasl', 'kaus_media'], ['kaus_media', 'kaus_borealis'], ['kaus_borealis', 'nunki'], ['nunki', 'ascella'], ['ascella', 'kaus_australis'], ['kaus_australis', 'kaus_media'], ['kaus_australis', 'alnasl']] },
    { id: 'peg', zhName: '飞马座', lines: [['markab', 'scheat'], ['scheat', 'alpheratz'], ['alpheratz', 'algenib'], ['algenib', 'markab'], ['markab', 'enif'], ['alpheratz', 'mirach'], ['mirach', 'almach']] },
    { id: 'ari', zhName: '白羊座', lines: [['hamal', 'sheratan']] },
    { id: 'lib', zhName: '天秤座', lines: [['zubeneschamali', 'zubenelgenubi']] },
    { id: 'cap', zhName: '摩羯座', lines: [['dabih', 'deneb_algedi']] }
  ]);

  const PLANET_COLORS = Object.freeze({
    sun: '#f9d98c',
    moon: '#e5ecf8',
    mercury: '#cbb89d',
    venus: '#ebba9a',
    earth: '#6ca4d8',
    mars: '#d96e57',
    jupiter: '#deb47b',
    saturn: '#dfc692',
    uranus: '#8fd2df',
    neptune: '#7d9ee8',
    pluto: '#b78eb8'
  });

  const ORRERY_BODIES = Object.freeze([
    { id: 'mercury', body: 'Mercury', zhName: '水星', glyph: '☿', radiusPx: 4.5, periodDays: 87.97, auNominal: 0.39 },
    { id: 'venus', body: 'Venus', zhName: '金星', glyph: '♀', radiusPx: 6.2, periodDays: 224.7, auNominal: 0.72 },
    { id: 'earth', body: 'Earth', zhName: '地球', glyph: '⊕', radiusPx: 6.8, periodDays: 365.25, auNominal: 1.00 },
    { id: 'mars', body: 'Mars', zhName: '火星', glyph: '♂', radiusPx: 5.4, periodDays: 686.98, auNominal: 1.52 },
    { id: 'jupiter', body: 'Jupiter', zhName: '木星', glyph: '♃', radiusPx: 10.5, periodDays: 4332.6, auNominal: 5.20 },
    { id: 'saturn', body: 'Saturn', zhName: '土星', glyph: '♄', radiusPx: 9.2, periodDays: 10759, auNominal: 9.54, hasRing: true },
    { id: 'uranus', body: 'Uranus', zhName: '天王星', glyph: '♅', radiusPx: 7.4, periodDays: 30688, auNominal: 19.19 },
    { id: 'neptune', body: 'Neptune', zhName: '海王星', glyph: '♆', radiusPx: 7.2, periodDays: 60182, auNominal: 30.07 },
    { id: 'pluto', body: 'Pluto', zhName: '冥王星', glyph: '♇', radiusPx: 4.0, periodDays: 90560, auNominal: 39.48 }
  ]);

  function normalizeDeg(deg) {
    const m = Number(deg) % 360;
    return m < 0 ? m + 360 : m;
  }

  function compressAU(au) {
    // Logarithmic museum-orrery radius scale: keeps inner & outer planets harmoniously separated
    const r = Math.max(0.05, Number(au) || 0.39);
    return 0.14 + 0.255 * Math.log(1 + r * 1.48);
  }

  function galacticToEquatorial(lDeg, bDeg) {
    // IAU 1958 Galactic (l, b) -> J2000 Equatorial (raHours, decDeg)
    const l = lDeg * DEG2RAD;
    const b = bDeg * DEG2RAD;
    const raNGP = 192.8595 * DEG2RAD;
    const decNGP = 27.1284 * DEG2RAD;
    const lNCP = 122.932 * DEG2RAD;

    const sinDec = Math.sin(b) * Math.sin(decNGP) + Math.cos(b) * Math.cos(decNGP) * Math.cos(lNCP - l);
    const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));
    const y = Math.cos(b) * Math.sin(lNCP - l);
    const x = Math.sin(b) * Math.cos(decNGP) - Math.cos(b) * Math.sin(decNGP) * Math.cos(lNCP - l);
    const ra = normalizeDeg((Math.atan2(y, x) + raNGP) * RAD2DEG) / 15;
    return { ra, dec: dec * RAD2DEG };
  }

  function eclipticToEquatorial(lonDeg, epsDeg = 23.4393) {
    const lam = lonDeg * DEG2RAD;
    const eps = epsDeg * DEG2RAD;
    const sinDec = Math.sin(eps) * Math.sin(lam);
    const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD2DEG;
    const ra = normalizeDeg(Math.atan2(Math.sin(lam) * Math.cos(eps), Math.cos(lam)) * RAD2DEG) / 15;
    return { ra, dec };
  }

  function computeSkyDomeState({ date = new Date(), lat = 39.9042, lon = 116.4074, chartPlanets = [] } = {}) {
    const validDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const observer = new Astronomy.Observer(Number(lat) || 0, Number(lon) || 0, 0);

    const stars = [];
    const starHorizonById = new Map();
    for (const entry of STAR_CATALOG) {
      const [id, ra, dec, mag, spec, zhName, enName] = entry;
      const hor = Astronomy.Horizon(validDate, observer, ra, dec, 'normal');
      const item = {
        id, ra, dec, mag, spec, zhName, enName,
        altitude: hor.altitude,
        azimuth: hor.azimuth
      };
      stars.push(item);
      starHorizonById.set(id, item);
    }

    const planetList = (Data?.PLANETS || []).map(meta => {
      const body = Astronomy.Body[meta.body || meta.id];
      const eq = Astronomy.Equator(body, validDate, observer, true, true);
      const hor = Astronomy.Horizon(validDate, observer, eq.ra, eq.dec, 'normal');
      const match = chartPlanets.find(p => p.id === meta.id);
      return {
        ...meta,
        ...(match || {}),
        ra: eq.ra,
        dec: eq.dec,
        altitude: hor.altitude,
        azimuth: hor.azimuth,
        visible: hor.altitude > -1
      };
    });

    const eclipticCurve = [];
    for (let lam = 0; lam <= 360; lam += 5) {
      const eq = eclipticToEquatorial(lam);
      const hor = Astronomy.Horizon(validDate, observer, eq.ra, eq.dec, 'normal');
      eclipticCurve.push({ lon: lam, altitude: hor.altitude, azimuth: hor.azimuth });
    }

    const milkyWay = [];
    for (let l = 0; l <= 360; l += 6) {
      const eq = galacticToEquatorial(l, 0);
      const hor = Astronomy.Horizon(validDate, observer, eq.ra, eq.dec, 'normal');
      milkyWay.push({ altitude: hor.altitude, azimuth: hor.azimuth });
    }

    return {
      date: validDate,
      lat,
      lon,
      stars,
      starHorizonById,
      planets: planetList,
      eclipticCurve,
      milkyWay
    };
  }

  function computeOrreryState({ date = new Date(), chartPlanets = [] } = {}) {
    const validDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const bodies = [];
    let earthPos = { x: 0, y: 0, z: 0 };

    for (const def of ORRERY_BODIES) {
      const body = Astronomy.Body[def.body];
      const vec = Astronomy.HelioVector(body, validDate);
      // Astronomy.HelioVector returns J2000 Equatorial (x, y, z); convert to Ecliptic frame
      const eps = 23.4392911 * DEG2RAD;
      const ex = vec.x;
      const ey = vec.y * Math.cos(eps) + vec.z * Math.sin(eps);
      const ez = -vec.y * Math.sin(eps) + vec.z * Math.cos(eps);
      const distAU = Math.hypot(ex, ey, ez);
      const helioLon = normalizeDeg(Math.atan2(ey, ex) * RAD2DEG);
      const visR = compressAU(distAU);
      const scale = distAU > 1e-6 ? visR / distAU : 1;
      const vx = ex * scale;
      const vy = ey * scale;
      const vz = ez * scale;

      if (def.id === 'earth') earthPos = { x: vx, y: vy, z: vz };

      // Build lightweight elliptical/orbital path & trailing arc
      const trail = [];
      const trailSpanDays = Math.min(def.periodDays * 0.12, 90);
      for (let step = 10; step >= 0; step--) {
        const t = new Date(validDate.getTime() - (trailSpanDays * step / 10) * 86400000);
        const tv = Astronomy.HelioVector(body, t);
        const tex = tv.x;
        const tey = tv.y * Math.cos(eps) + tv.z * Math.sin(eps);
        const tez = -tv.y * Math.sin(eps) + tv.z * Math.cos(eps);
        const td = Math.hypot(tex, tey, tez);
        const ts = td > 1e-6 ? compressAU(td) / td : 1;
        trail.push({ x: tex * ts, y: tey * ts, z: tez * ts });
      }

      const matchChart = chartPlanets.find(p => p.id === def.id) || null;
      bodies.push({
        ...def,
        color: PLANET_COLORS[def.id] || '#dfc08c',
        distAU,
        helioLon,
        visR,
        pos: { x: vx, y: vy, z: vz },
        inclinationZ: distAU > 1e-6 ? ez / distAU : 0,
        trail,
        chartPlanet: matchChart
      });
    }

    // Moon orbiting Earth (visual miniature scale around Earth)
    const moonVec = Astronomy.GeoMoon(validDate);
    const eps = 23.4392911 * DEG2RAD;
    const mx = moonVec.x;
    const my = moonVec.y * Math.cos(eps) + moonVec.z * Math.sin(eps);
    const mz = -moonVec.y * Math.sin(eps) + moonVec.z * Math.cos(eps);
    const md = Math.hypot(mx, my, mz) || 1;
    const moonOrbitR = 0.052;
    const moonMatch = chartPlanets.find(p => p.id === 'moon') || null;
    const moon = {
      id: 'moon',
      zhName: '月亮',
      glyph: '☽',
      color: PLANET_COLORS.moon,
      radiusPx: 3.1,
      pos: {
        x: earthPos.x + (mx / md) * moonOrbitR,
        y: earthPos.y + (my / md) * moonOrbitR,
        z: earthPos.z + (mz / md) * moonOrbitR
      },
      earthPos,
      orbitR: moonOrbitR,
      chartPlanet: moonMatch
    };

    const sunMatch = chartPlanets.find(p => p.id === 'sun') || null;

    return {
      date: validDate,
      bodies,
      moon,
      sun: { id: 'sun', zhName: '太阳', glyph: '☉', color: PLANET_COLORS.sun, chartPlanet: sunMatch }
    };
  }

  function azLabel(azDeg) {
    const dirs = ['北 N', '东北 NE', '东 E', '东南 SE', '南 S', '西南 SW', '西 W', '西北 NW'];
    return dirs[Math.round(normalizeDeg(azDeg) / 45) % 8];
  }

  // ==================== INSTRUMENT 2: CELESTIAL PLANISPHERE ====================
  function createPlanisphere(container, { onSelectPlanet } = {}) {
    if (!container) return null;
    container.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'obs-canvas-stage obs-planisphere-stage';

    const canvas = document.createElement('canvas');
    canvas.className = 'obs-instrument-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '实时天穹星图：可拖拽旋转方位角，点击行星联动解盘');

    const hudHint = document.createElement('div');
    hudHint.className = 'obs-canvas-hud';
    hudHint.textContent = '拖拽旋转方位 · 双击回正北 · 点击行星联动';

    const tooltip = document.createElement('div');
    tooltip.className = 'obs-wheel-tooltip';
    tooltip.hidden = true;

    wrap.append(canvas, hudHint, tooltip);
    container.append(wrap);

    const ctx = canvas.getContext('2d');
    let skyState = null;
    let azRotationDeg = 0; // 0 = North at top
    let focusedPlanetId = null;
    let hoveredTarget = null;
    let hitTargets = [];
    let isDragging = false;
    let dragLastAngle = 0;
    let dragMoved = false;

    let lastCssSize = 0;
    let lastDpr = 0;

    function resize() {
      const rect = wrap.getBoundingClientRect();
      const size = Math.max(220, Math.round(Math.min(rect.width || 480, rect.height || 480)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size !== lastCssSize || dpr !== lastDpr) {
        lastCssSize = size;
        lastDpr = dpr;
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return size;
    }

    // Stereographic zenith projection (sky view: North up, East left, West right)
    function projectSky(altDeg, azDeg, cx, cy, domeR) {
      if (altDeg < -8) return null;
      const zRad = Math.max(0, (90 - altDeg)) * DEG2RAD;
      // Stereographic radius: r = R * tan(z/2) -> at horizon z=90deg, tan(45)=1 -> r=domeR
      const r = domeR * Math.tan(zRad / 2);
      const theta = (azDeg + azRotationDeg) * DEG2RAD;
      // Sky looking up: North (-Y), East (-X), South (+Y), West (+X)
      return {
        x: cx - r * Math.sin(theta),
        y: cy - r * Math.cos(theta),
        r
      };
    }

    function draw() {
      if (!skyState) return;
      const size = resize();
      const cx = size / 2;
      const cy = size / 2;
      const bezelOut = size * 0.488;
      const domeR = size * 0.432;
      hitTargets = [];

      ctx.clearRect(0, 0, size, size);

      // 1. Inner Engraved Brass Compass Ring nested inside outer sculpted rose bezel
      const bezelGrad = ctx.createLinearGradient(0, 0, size, size);
      bezelGrad.addColorStop(0, '#f3ddb1');
      bezelGrad.addColorStop(0.32, '#ba8e50');
      bezelGrad.addColorStop(0.6, '#765128');
      bezelGrad.addColorStop(0.85, '#dab271');
      bezelGrad.addColorStop(1, '#5d3e1e');

      ctx.beginPath();
      ctx.arc(cx, cy, bezelOut, 0, Math.PI * 2);
      ctx.fillStyle = '#120a18';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = bezelGrad;
      ctx.stroke();

      // Compass ticks around bezel (every 5 deg)
      for (let d = 0; d < 360; d += 5) {
        const theta = (d + azRotationDeg) * DEG2RAD;
        const isCard = d % 90 === 0;
        const isMajor = d % 30 === 0;
        const r1 = domeR + 1;
        const r2 = isCard ? domeR + 9 : (isMajor ? domeR + 6 : domeR + 3.5);
        ctx.beginPath();
        ctx.moveTo(cx - r1 * Math.sin(theta), cy - r1 * Math.cos(theta));
        ctx.lineTo(cx - r2 * Math.sin(theta), cy - r2 * Math.cos(theta));
        ctx.strokeStyle = isCard ? '#f4d8a0' : (isMajor ? 'rgba(223,192,140,0.58)' : 'rgba(223,192,140,0.25)');
        ctx.lineWidth = isCard ? 1.5 : 0.8;
        ctx.stroke();
      }

      // Compass N / E / S / W engraved labels
      ctx.font = '600 10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [deg, lbl] of [[0, 'N 北'], [90, 'E 东'], [180, 'S 南'], [270, 'W 西']]) {
        const theta = (deg + azRotationDeg) * DEG2RAD;
        const lr = (domeR + bezelOut) * 0.506;
        const lx = cx - lr * Math.sin(theta);
        const ly = cy - lr * Math.cos(theta);
        ctx.fillStyle = deg === 0 ? '#fbe4b8' : 'rgba(223, 192, 140, 0.88)';
        ctx.fillText(lbl, lx, ly);
      }

      // 2. Clipped Deep Midnight Sky Dome
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
      ctx.clip();

      // Atmospheric night sky gradient (subtly tinted if daytime Sun is up)
      const sunObj = skyState.planets.find(p => p.id === 'sun');
      const sunAlt = sunObj ? sunObj.altitude : -20;
      const skyGrad = ctx.createRadialGradient(cx, cy, domeR * 0.05, cx, cy, domeR);
      if (sunAlt > 0) {
        skyGrad.addColorStop(0, '#181834');
        skyGrad.addColorStop(0.65, '#17122a');
        skyGrad.addColorStop(1, '#26172a');
      } else {
        skyGrad.addColorStop(0, '#070812');
        skyGrad.addColorStop(0.62, '#0d0919');
        skyGrad.addColorStop(1, '#1a0e22');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(cx - domeR, cy - domeR, domeR * 2, domeR * 2);

      // Altitude concentric reticle (30° and 60°) + N-S / E-W zenith cross
      ctx.strokeStyle = 'rgba(218, 184, 128, 0.14)';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([2, 5]);
      for (const alt of [30, 60]) {
        const rr = domeR * Math.tan(((90 - alt) * DEG2RAD) / 2);
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const deg of [0, 90]) {
        const t = (deg + azRotationDeg) * DEG2RAD;
        ctx.beginPath();
        ctx.moveTo(cx - domeR * Math.sin(t), cy - domeR * Math.cos(t));
        ctx.lineTo(cx + domeR * Math.sin(t), cy + domeR * Math.cos(t));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Soft Milky Way galactic band
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [width, alpha] of [[28, 0.045], [14, 0.055]]) {
        ctx.beginPath();
        let started = false;
        for (const pt of skyState.milkyWay) {
          if (pt.altitude < -2) { started = false; continue; }
          const pr = projectSky(pt.altitude, pt.azimuth, cx, cy, domeR);
          if (!pr) { started = false; continue; }
          if (!started) { ctx.moveTo(pr.x, pr.y); started = true; } else { ctx.lineTo(pr.x, pr.y); }
        }
        ctx.strokeStyle = `rgba(182, 198, 236, ${alpha})`;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.restore();

      // Ecliptic highway (dashed gilded arc)
      ctx.save();
      ctx.beginPath();
      let ecStarted = false;
      for (const pt of skyState.eclipticCurve) {
        if (pt.altitude < 0) { ecStarted = false; continue; }
        const pr = projectSky(pt.altitude, pt.azimuth, cx, cy, domeR);
        if (!pr) { ecStarted = false; continue; }
        if (!ecStarted) { ctx.moveTo(pr.x, pr.y); ecStarted = true; } else { ctx.lineTo(pr.x, pr.y); }
      }
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(235, 196, 128, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Track all placed labels across planets, stars, and constellations to eliminate overlaps
      const placedLabels = [];
      const canPlaceLabel = (x, y, w, h = 12) => {
        if (Math.hypot(x - cx, y - cy) > domeR - 14) return false;
        for (const prev of placedLabels) {
          if (Math.abs(prev.x - x) < (prev.w + w) * 0.52 && Math.abs(prev.y - y) < (prev.h + h) * 0.55) {
            return false;
          }
        }
        return true;
      };

      // Pre-reserve visible planet label zones first so stars/constellations never stomp on planets
      const visiblePlanets = [];
      for (const p of skyState.planets) {
        if (p.altitude < -0.5) continue;
        const pr = projectSky(Math.max(0, p.altitude), p.azimuth, cx, cy, domeR);
        if (!pr) continue;
        const baseR = p.id === 'sun' ? 8.5 : (p.id === 'moon' ? 7.5 : 5.5);
        const flipLeft = pr.x > cx + domeR * 0.48;
        const estW = p.zhName.length * 11 + 8;
        let lx = flipLeft ? pr.x - baseR - 5 : pr.x + baseR + 5;
        let ly = pr.y + 3.5;
        const offsets = [0, -13, 13, -25, 25, -36, 36];
        for (const dy of offsets) {
          const candY = pr.y + 3.5 + dy;
          const centerX = flipLeft ? lx - estW / 2 : lx + estW / 2;
          if (canPlaceLabel(centerX, candY - 3, estW, 13)) {
            ly = candY;
            break;
          }
        }
        const finalCenterX = flipLeft ? lx - estW / 2 : lx + estW / 2;
        placedLabels.push({ x: finalCenterX, y: ly - 3, w: estW, h: 13 });
        visiblePlanets.push({ p, pr, baseR, flipLeft, lx, ly });
      }

      // Constellation stick lines & subtle engraved names
      ctx.strokeStyle = 'rgba(176, 196, 234, 0.28)';
      ctx.lineWidth = 0.9;
      for (const con of CONSTELLATIONS) {
        let sumX = 0;
        let sumY = 0;
        let visCount = 0;
        for (const [aId, bId] of con.lines) {
          const sa = skyState.starHorizonById.get(aId);
          const sb = skyState.starHorizonById.get(bId);
          if (!sa || !sb || (sa.altitude < 0 && sb.altitude < 0)) continue;
          const pa = projectSky(Math.max(0, sa.altitude), sa.azimuth, cx, cy, domeR);
          const pb = projectSky(Math.max(0, sb.altitude), sb.azimuth, cx, cy, domeR);
          if (!pa || !pb) continue;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          if (sa.altitude > 4) { sumX += pa.x; sumY += pa.y; visCount++; }
          if (sb.altitude > 4) { sumX += pb.x; sumY += pb.y; visCount++; }
        }
        if (visCount >= 2) {
          const lx = sumX / visCount;
          const ly = sumY / visCount + 11;
          const estW = con.zhName.length * 10.5 + 6;
          if (canPlaceLabel(lx, ly - 3, estW, 12)) {
            placedLabels.push({ x: lx, y: ly - 3, w: estW, h: 12 });
            ctx.font = '400 10px "Study Song", serif';
            ctx.fillStyle = 'rgba(190, 206, 236, 0.42)';
            ctx.textAlign = 'center';
            ctx.fillText(con.zhName, lx, ly);
          }
        }
      }

      // Bright Hipparcos stars scaled by real magnitude
      for (const star of skyState.stars) {
        if (star.altitude < 0) continue;
        const pr = projectSky(star.altitude, star.azimuth, cx, cy, domeR);
        if (!pr) continue;
        const r = Math.max(1.1, Math.min(4.0, 3.1 - star.mag * 0.55));
        const tint = SPECTRAL_TINT[star.spec] || '#f6f2e8';

        if (star.mag < 1.35) {
          const glow = ctx.createRadialGradient(pr.x, pr.y, 0.5, pr.x, pr.y, r * 3.8);
          glow.addColorStop(0, tint);
          glow.addColorStop(0.35, 'rgba(245, 230, 198, 0.35)');
          glow.addColorStop(1, 'rgba(245, 230, 198, 0)');
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, r * 3.8, 0, Math.PI * 2);
          ctx.fillStyle = glow;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, r, 0, Math.PI * 2);
        ctx.fillStyle = tint;
        ctx.fill();

        if (star.mag <= 1.25 || star.id === 'polaris') {
          const flipLeft = pr.x > cx + domeR * 0.48;
          const lx = flipLeft ? pr.x - r - 4 : pr.x + r + 4;
          const ly = pr.y + 3;
          const estW = star.zhName.length * 10 + 6;
          const centerX = flipLeft ? lx - estW / 2 : lx + estW / 2;
          if (canPlaceLabel(centerX, ly - 3, estW, 11)) {
            placedLabels.push({ x: centerX, y: ly - 3, w: estW, h: 11 });
            ctx.font = '400 10px "Study Song", serif';
            ctx.fillStyle = 'rgba(235, 224, 206, 0.72)';
            ctx.textAlign = flipLeft ? 'right' : 'left';
            ctx.fillText(star.zhName, lx, ly);
          }
        }
        hitTargets.push({ kind: 'star', item: star, x: pr.x, y: pr.y, hitR: Math.max(9, r + 6) });
      }

      // Visible Planets (Sun, Moon, Mercury..Pluto)
      for (const { p, pr, baseR, flipLeft, lx, ly } of visiblePlanets) {
        const color = PLANET_COLORS[p.id] || '#f6dfb2';
        const isFocused = focusedPlanetId === p.id;
        const isHovered = hoveredTarget?.kind === 'planet' && hoveredTarget.item.id === p.id;

        const halo = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, baseR * 3.2);
        halo.addColorStop(0, color);
        halo.addColorStop(0.45, 'rgba(235, 198, 134, 0.36)');
        halo.addColorStop(1, 'rgba(235, 198, 134, 0)');
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, baseR * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        if (isFocused || isHovered) {
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, baseR + 6, 0, Math.PI * 2);
          ctx.strokeStyle = '#fbe5b6';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, baseR, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#120818';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (Math.abs(ly - (pr.y + 3.5)) > 8) {
          ctx.beginPath();
          ctx.moveTo(pr.x + (flipLeft ? -baseR : baseR), pr.y);
          ctx.lineTo(lx + (flipLeft ? 2 : -2), ly - 3);
          ctx.strokeStyle = 'rgba(235, 206, 152, 0.42)';
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }

        ctx.font = '600 11px "Study Song", serif';
        ctx.fillStyle = '#fff1d4';
        ctx.textAlign = flipLeft ? 'right' : 'left';
        ctx.fillText(p.zhName, lx, ly);

        hitTargets.push({ kind: 'planet', item: p, x: pr.x, y: pr.y, hitR: baseR + 10 });
      }

      // Zenith crosshair marker
      ctx.strokeStyle = 'rgba(223, 192, 140, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();

      ctx.restore();

      // Inner crisp brass horizon rim
      ctx.beginPath();
      ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(235, 200, 142, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    function pickTarget(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = null;
      let bestDist = Infinity;
      // Prioritize planets over stars
      for (const t of hitTargets) {
        const d = Math.hypot(t.x - x, t.y - y);
        const weight = t.kind === 'planet' ? 0.65 : 1;
        if (d <= t.hitR && d * weight < bestDist) {
          bestDist = d * weight;
          best = t;
        }
      }
      return best;
    }

    canvas.addEventListener('pointerdown', ev => {
      const rect = canvas.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      isDragging = true;
      dragMoved = false;
      dragLastAngle = Math.atan2(ev.clientY - rect.top - cy, ev.clientX - rect.left - cx) * RAD2DEG;
      canvas.setPointerCapture?.(ev.pointerId);
    });

    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      if (isDragging) {
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const ang = Math.atan2(ev.clientY - rect.top - cy, ev.clientX - rect.left - cx) * RAD2DEG;
        let delta = ang - dragLastAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        if (Math.abs(delta) > 0.35) dragMoved = true;
        azRotationDeg = normalizeDeg(azRotationDeg - delta);
        dragLastAngle = ang;
        tooltip.hidden = true;
        draw();
        return;
      }

      const hit = pickTarget(ev.clientX, ev.clientY);
      const changed = hit?.kind !== hoveredTarget?.kind || hit?.item?.id !== hoveredTarget?.item?.id;
      hoveredTarget = hit;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
      if (hit) {
        const item = hit.item;
        const label = hit.kind === 'planet'
          ? `${item.zhName} · 高度 ${item.altitude.toFixed(1)}° · 方位 ${Math.round(item.azimuth)}° (${azLabel(item.azimuth)})`
          : `${item.zhName} ${item.enName} · 视星等 ${item.mag.toFixed(2)} · 高度 ${item.altitude.toFixed(1)}°`;
        tooltip.textContent = label;
        tooltip.style.left = `${Math.max(16, Math.min(84, (hit.x / rect.width) * 100))}%`;
        tooltip.style.top = `${Math.max(8, Math.min(92, ((hit.y - 12) / rect.height) * 100))}%`;
        tooltip.hidden = false;
      } else {
        tooltip.hidden = true;
      }
      if (changed) draw();
    });

    canvas.addEventListener('pointerup', ev => {
      if (isDragging && !dragMoved) {
        const hit = pickTarget(ev.clientX, ev.clientY);
        if (hit?.kind === 'planet') {
          focusedPlanetId = hit.item.id;
          draw();
          onSelectPlanet?.(hit.item, 'primary');
        }
      }
      isDragging = false;
    });

    canvas.addEventListener('pointerleave', () => {
      isDragging = false;
      hoveredTarget = null;
      tooltip.hidden = true;
      draw();
    });

    canvas.addEventListener('dblclick', () => {
      azRotationDeg = 0;
      draw();
    });

    function render({ chart } = {}) {
      if (!chart) return;
      skyState = computeSkyDomeState({
        date: new Date(chart.timestamp || Date.now()),
        lat: chart.location?.lat ?? 39.9042,
        lon: chart.location?.lon ?? 116.4074,
        chartPlanets: chart.planets || []
      });
      draw();
    }

    function focusPlanet(planetId) {
      focusedPlanetId = planetId || null;
      draw();
      return Boolean(planetId);
    }

    function clearHighlight() {
      focusedPlanetId = null;
      draw();
    }

    function destroy() {
      container.innerHTML = '';
    }

    return { render, focusPlanet, clearHighlight, destroy, redraw: draw };
  }

  // ==================== INSTRUMENT 3: 3D MECHANICAL BRASS ORRERY ====================
  function createOrrery(container, { onSelectPlanet } = {}) {
    if (!container) return null;
    container.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'obs-canvas-stage obs-orrery-stage';

    const canvas = document.createElement('canvas');
    canvas.className = 'obs-instrument-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '3D 黄铜机械太阳系仪：可拖拽俯仰旋转、滚轮缩放、点击行星联动');

    const hudHint = document.createElement('div');
    hudHint.className = 'obs-canvas-hud';
    hudHint.textContent = '拖拽 3D 旋转 · 滚轮缩放 · 双击复位 · 点击行星聚焦';

    const tooltip = document.createElement('div');
    tooltip.className = 'obs-wheel-tooltip';
    tooltip.hidden = true;

    wrap.append(canvas, hudHint, tooltip);
    container.append(wrap);

    const ctx = canvas.getContext('2d');
    let orreryState = null;
    let yaw = 0.55;      // horizontal orbit angle (rad)
    let pitch = 0.62;    // tilt elevation angle (rad)
    let zoom = 1.0;
    let focusedPlanetId = null;
    let hoveredId = null;
    let hitTargets = [];
    let isDragging = false;
    let dragStart = { x: 0, y: 0, yaw: 0, pitch: 0 };
    let dragMoved = false;

    let lastCssSize = 0;
    let lastDpr = 0;

    function resize() {
      const rect = wrap.getBoundingClientRect();
      const size = Math.max(220, Math.round(Math.min(rect.width || 480, rect.height || 480)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size !== lastCssSize || dpr !== lastDpr) {
        lastCssSize = size;
        lastDpr = dpr;
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return size;
    }

    function project3D(pt, cx, cy, scale) {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      // Rotate around ecliptic Z axis (yaw), then tilt by pitch
      const rx = pt.x * cosY - pt.y * sinY;
      const ry = pt.x * sinY + pt.y * cosY;
      const rz = pt.z;

      const py = ry * sinP - rz * cosP;
      const pz = ry * cosP + rz * sinP;

      const camDist = 3.4;
      const persp = camDist / Math.max(0.8, camDist - pz);
      return {
        x: cx + rx * scale * zoom * persp,
        y: cy + py * scale * zoom * persp,
        z: pz,
        persp
      };
    }

    function drawBrassClockworkBase(cx, cy, scale) {
      // Twin interlocking Victorian clockwork brass gear wheels under the ecliptic plane
      const drawGear = (gx, gy, outerR, teeth, phase, alpha) => {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= teeth * 2; i++) {
          const ang = (i / (teeth * 2)) * Math.PI * 2 + phase;
          const r = i % 2 === 0 ? outerR : outerR - 0.022;
          const p = project3D({ x: gx + Math.cos(ang) * r, y: gy + Math.sin(ang) * r, z: -0.05 }, cx, cy, scale);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(176, 132, 74, ${(alpha * 0.16).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(232, 192, 128, ${alpha})`;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        // Inner bevel ring & spokes
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const ang = (i / 48) * Math.PI * 2;
          const p = project3D({ x: gx + Math.cos(ang) * (outerR * 0.72), y: gy + Math.sin(ang) * (outerR * 0.72), z: -0.05 }, cx, cy, scale);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = `rgba(223, 184, 120, ${(alpha * 0.65).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        for (let s = 0; s < 6; s++) {
          const ang = (s / 6) * Math.PI * 2 + phase * 0.5;
          const p1 = project3D({ x: gx + Math.cos(ang) * (outerR * 0.18), y: gy + Math.sin(ang) * (outerR * 0.18), z: -0.05 }, cx, cy, scale);
          const p2 = project3D({ x: gx + Math.cos(ang) * (outerR * 0.72), y: gy + Math.sin(ang) * (outerR * 0.72), z: -0.05 }, cx, cy, scale);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(218, 178, 114, ${(alpha * 0.6).toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
        ctx.restore();
      };

      drawGear(0, 0, 0.50, 42, yaw * 0.25, 0.34);
      drawGear(0.56, 0.28, 0.24, 22, -yaw * 0.5, 0.26);
      drawGear(-0.52, -0.34, 0.20, 18, -yaw * 0.55, 0.24);
    }

    function draw3DRing(radius, zOffset, tiltX, tiltY, strokeStyle, lineWidth, cx, cy, scale, dashed = false) {
      const steps = 96;
      ctx.save();
      if (dashed) ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        let x = Math.cos(a) * radius;
        let y = Math.sin(a) * radius;
        let z = zOffset;
        if (tiltX) {
          const ny = y * Math.cos(tiltX) - z * Math.sin(tiltX);
          const nz = y * Math.sin(tiltX) + z * Math.cos(tiltX);
          y = ny; z = nz;
        }
        if (tiltY) {
          const nx = x * Math.cos(tiltY) + z * Math.sin(tiltY);
          const nz = -x * Math.sin(tiltY) + z * Math.cos(tiltY);
          x = nx; z = nz;
        }
        const p = project3D({ x, y, z }, cx, cy, scale);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      if (!orreryState) return;
      const size = resize();
      const cx = size / 2;
      const cy = size / 2;
      const bezelOut = size * 0.488;
      const stageR = size * 0.456;
      const scale = size * 0.32;
      hitTargets = [];

      ctx.clearRect(0, 0, size, size);

      // 1. Inner Brass Portal Rim
      const bezelGrad = ctx.createLinearGradient(0, 0, size, size);
      bezelGrad.addColorStop(0, '#f4dfb4');
      bezelGrad.addColorStop(0.35, '#be9254');
      bezelGrad.addColorStop(0.68, '#745028');
      bezelGrad.addColorStop(1, '#d9b171');

      ctx.beginPath();
      ctx.arc(cx, cy, bezelOut, 0, Math.PI * 2);
      ctx.fillStyle = '#110817';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = bezelGrad;
      ctx.stroke();

      // Clip interior
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, stageR, 0, Math.PI * 2);
      ctx.clip();

      const bgGrad = ctx.createRadialGradient(cx, cy, stageR * 0.04, cx, cy, stageR);
      bgGrad.addColorStop(0, '#221426');
      bgGrad.addColorStop(0.42, '#120a1a');
      bgGrad.addColorStop(1, '#07040b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(cx - stageR, cy - stageR, stageR * 2, stageR * 2);

      // Subtle background starfield dust (deterministic)
      for (let i = 0; i < 64; i++) {
        const sx = cx + Math.sin(i * 12.9898) * stageR * 0.94;
        const sy = cy + Math.cos(i * 78.233) * stageR * 0.94;
        ctx.fillStyle = `rgba(244, 224, 186, ${0.12 + (i % 5) * 0.06})`;
        ctx.fillRect(sx, sy, 1.3, 1.3);
      }

      // 2. Victorian Armillary Outer Gimbal Rings + Clockwork Gear Base
      draw3DRing(1.24, 0, 0.42, 0, 'rgba(223, 192, 140, 0.16)', 1.2, cx, cy, scale);
      draw3DRing(1.24, 0, 0, 0.48, 'rgba(223, 192, 140, 0.12)', 1, cx, cy, scale, true);
      draw3DRing(1.20, 0, 0, 0, 'rgba(232, 194, 132, 0.34)', 1.4, cx, cy, scale);
      drawBrassClockworkBase(cx, cy, scale);

      // Ecliptic 30-deg brass tick marks on outer ecliptic gimbal ring
      for (let d = 0; d < 360; d += 30) {
        const rad = d * DEG2RAD;
        const p1 = project3D({ x: Math.cos(rad) * 1.16, y: Math.sin(rad) * 1.16, z: 0 }, cx, cy, scale);
        const p2 = project3D({ x: Math.cos(rad) * 1.22, y: Math.sin(rad) * 1.22, z: 0 }, cx, cy, scale);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = 'rgba(242, 206, 148, 0.46)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // 3. Planet Orbital Tracks (3D projected gilded rings)
      for (const b of orreryState.bodies) {
        const isFocus = focusedPlanetId === b.id || hoveredId === b.id;
        draw3DRing(
          b.visR,
          0,
          0,
          0,
          isFocus ? 'rgba(248, 218, 158, 0.62)' : 'rgba(218, 180, 120, 0.22)',
          isFocus ? 1.4 : 0.85,
          cx, cy, scale
        );

        // Motion trail arc
        if (b.trail.length > 1) {
          ctx.beginPath();
          for (let i = 0; i < b.trail.length; i++) {
            const p = project3D(b.trail[i], cx, cy, scale);
            if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = isFocus ? b.color : 'rgba(236, 204, 148, 0.36)';
          ctx.lineWidth = isFocus ? 2 : 1.15;
          ctx.stroke();
        }
      }

      // 4. Depth-sorted 3D Render Queue (Sun + Planets + Moon)
      const queue = [];

      const sunProj = project3D({ x: 0, y: 0, z: 0 }, cx, cy, scale);
      queue.push({ kind: 'sun', z: sunProj.z, proj: sunProj, item: orreryState.sun });

      for (const b of orreryState.bodies) {
        const proj = project3D(b.pos, cx, cy, scale);
        queue.push({ kind: 'planet', z: proj.z, proj, item: b });
      }

      const moonProj = project3D(orreryState.moon.pos, cx, cy, scale);
      queue.push({ kind: 'moon', z: moonProj.z, proj: moonProj, item: orreryState.moon });

      // Sort back-to-front (smaller z first)
      queue.sort((a, b) => a.z - b.z);
      const pendingOrreryLabels = [];

      for (const entry of queue) {
        const { kind, proj, item } = entry;

        if (kind === 'sun') {
          const r = 15 * zoom * proj.persp;
          // Sunburst antique gilded rays
          ctx.save();
          for (let ray = 0; ray < 12; ray++) {
            const ang = (ray / 12) * Math.PI * 2 + yaw * 0.3;
            const len = ray % 2 === 0 ? r * 2.25 : r * 1.65;
            ctx.beginPath();
            ctx.moveTo(proj.x + Math.cos(ang) * r * 0.85, proj.y + Math.sin(ang) * r * 0.85);
            ctx.lineTo(proj.x + Math.cos(ang) * len, proj.y + Math.sin(ang) * len);
            ctx.strokeStyle = ray % 2 === 0 ? 'rgba(255, 224, 152, 0.55)' : 'rgba(232, 184, 102, 0.32)';
            ctx.lineWidth = ray % 2 === 0 ? 1.4 : 0.9;
            ctx.stroke();
          }
          ctx.restore();

          // Corona glow
          const corona = ctx.createRadialGradient(proj.x, proj.y, r * 0.25, proj.x, proj.y, r * 3.4);
          corona.addColorStop(0, 'rgba(255, 236, 178, 0.96)');
          corona.addColorStop(0.32, 'rgba(235, 174, 84, 0.44)');
          corona.addColorStop(1, 'rgba(235, 174, 84, 0)');
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, r * 3.4, 0, Math.PI * 2);
          ctx.fillStyle = corona;
          ctx.fill();

          const sunSphere = ctx.createRadialGradient(proj.x - r * 0.25, proj.y - r * 0.25, r * 0.1, proj.x, proj.y, r);
          sunSphere.addColorStop(0, '#fff9e4');
          sunSphere.addColorStop(0.55, '#f2c166');
          sunSphere.addColorStop(1, '#a96223');
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
          ctx.fillStyle = sunSphere;
          ctx.fill();

          hitTargets.push({ kind: 'sun', item, x: proj.x, y: proj.y, hitR: r + 8 });
          continue;
        }

        if (kind === 'moon') {
          // Tiny orbital circle around Earth
          const earthP = project3D(item.earthPos, cx, cy, scale);
          ctx.beginPath();
          ctx.arc(earthP.x, earthP.y, item.orbitR * scale * zoom * earthP.persp, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(220, 230, 248, 0.24)';
          ctx.lineWidth = 0.7;
          ctx.stroke();

          const mr = Math.max(2.3, item.radiusPx * Math.sqrt(zoom) * proj.persp);
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, mr, 0, Math.PI * 2);
          ctx.fillStyle = item.color;
          ctx.fill();
          hitTargets.push({ kind: 'moon', item, x: proj.x, y: proj.y, hitR: mr + 8 });
          continue;
        }

        // Planet sphere with brass mechanical drop-stem to ecliptic plane
        const pr = Math.max(3.5, item.radiusPx * Math.sqrt(zoom) * proj.persp);
        const isFocus = focusedPlanetId === item.id || hoveredId === item.id;

        if (Math.abs(item.pos.z) > 0.008) {
          const foot = project3D({ x: item.pos.x, y: item.pos.y, z: 0 }, cx, cy, scale);
          ctx.beginPath();
          ctx.moveTo(foot.x, foot.y);
          ctx.lineTo(proj.x, proj.y);
          ctx.strokeStyle = 'rgba(223, 192, 140, 0.35)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        // Saturn back half ring
        if (item.hasRing) {
          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(-0.32);
          ctx.beginPath();
          ctx.ellipse(0, 0, pr * 2.25, pr * 0.72, 0, Math.PI, Math.PI * 2);
          ctx.strokeStyle = 'rgba(235, 206, 148, 0.66)';
          ctx.lineWidth = Math.max(1.8, pr * 0.34);
          ctx.stroke();
          ctx.restore();
        }

        // Focus ring
        if (isFocus) {
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, pr + 6, 0, Math.PI * 2);
          ctx.strokeStyle = '#fbe4b8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // 3D shaded orb (lit toward Sun direction)
        const dx = sunProj.x - proj.x;
        const dy = sunProj.y - proj.y;
        const dLen = Math.hypot(dx, dy) || 1;
        const litX = proj.x + (dx / dLen) * pr * 0.35;
        const litY = proj.y + (dy / dLen) * pr * 0.35;
        const orbGrad = ctx.createRadialGradient(litX, litY, pr * 0.12, proj.x, proj.y, pr);
        orbGrad.addColorStop(0, '#fff6e4');
        orbGrad.addColorStop(0.38, item.color);
        orbGrad.addColorStop(1, '#1a1020');

        ctx.beginPath();
        ctx.arc(proj.x, proj.y, pr, 0, Math.PI * 2);
        ctx.fillStyle = orbGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(244, 214, 160, 0.45)';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Saturn front half ring
        if (item.hasRing) {
          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(-0.32);
          ctx.beginPath();
          ctx.ellipse(0, 0, pr * 2.25, pr * 0.72, 0, 0, Math.PI);
          ctx.strokeStyle = 'rgba(246, 220, 166, 0.84)';
          ctx.lineWidth = Math.max(1.8, pr * 0.34);
          ctx.stroke();
          ctx.restore();
        }

        // Collect planet label for post-sphere anti-collision layout
        pendingOrreryLabels.push({ item, proj, pr, isFocus });
        hitTargets.push({ kind: 'planet', item, x: proj.x, y: proj.y, hitR: pr + 10 });
      }

      // Draw collision-resolved 3D Orrery planet labels with leader ticks when displaced
      const sunClearR = 22 * zoom * sunProj.persp;
      const placedOrreryBoxes = [{ x: sunProj.x, y: sunProj.y, w: sunClearR * 1.5, h: sunClearR * 1.4 }];
      for (const entry of pendingOrreryLabels) {
        // Reserve sphere discs so labels avoid covering neighboring planets
        placedOrreryBoxes.push({ x: entry.proj.x, y: entry.proj.y, w: entry.pr * 2 + 4, h: entry.pr * 2 + 4 });
      }
      // Prioritize focused/hovered planets, then outer-to-inner so inner planets fan cleanly outward
      const labelOrder = [...pendingOrreryLabels].sort((a, b) => {
        if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
        return b.item.visR - a.item.visR;
      });
      for (const { item, proj, pr, isFocus } of labelOrder) {
        const estW = item.zhName.length * 11 + 6;
        const estH = 13;
        const preferLeft = proj.x < sunProj.x ? (proj.x > cx - stageR * 0.62) : (proj.x > cx + stageR * 0.48);
        const pad = pr + (item.hasRing ? 12 : 7);
        const candidates = [];
        for (const flip of [preferLeft, !preferLeft]) {
          for (const dy of [0, -14, 14, -27, 27, -40, 40]) {
            const lx = flip ? proj.x - pad : proj.x + pad;
            const ly = proj.y + 3.5 + dy;
            const bx = flip ? lx - estW / 2 : lx + estW / 2;
            const by = ly - 3.5;
            candidates.push({ flip, lx, ly, bx, by, penalty: Math.abs(dy) + (flip === preferLeft ? 0 : 8) });
          }
        }
        candidates.sort((a, b) => a.penalty - b.penalty);
        let chosen = null;
        for (const c of candidates) {
          if (Math.hypot(c.bx - cx, c.by - cy) > stageR - 16) continue;
          const hit = placedOrreryBoxes.some(b =>
            Math.abs(b.x - c.bx) < (b.w + estW) * 0.5 && Math.abs(b.y - c.by) < (b.h + estH) * 0.52
          );
          if (!hit) { chosen = c; break; }
        }
        if (!chosen && isFocus) chosen = candidates[0];
        if (!chosen) continue;

        placedOrreryBoxes.push({ x: chosen.bx, y: chosen.by, w: estW, h: estH });
        if (Math.abs(chosen.ly - (proj.y + 3.5)) > 8) {
          ctx.beginPath();
          ctx.moveTo(proj.x + (chosen.flip ? -pr - 1 : pr + 1), proj.y);
          ctx.lineTo(chosen.lx + (chosen.flip ? 2 : -2), chosen.ly - 3.5);
          ctx.strokeStyle = 'rgba(235, 206, 152, 0.44)';
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
        ctx.font = isFocus ? '600 11.5px "Study Song", serif' : '400 10.5px "Study Song", serif';
        ctx.fillStyle = isFocus ? '#fff3da' : 'rgba(240, 224, 200, 0.9)';
        ctx.textAlign = chosen.flip ? 'right' : 'left';
        ctx.fillText(item.zhName, chosen.lx, chosen.ly);
      }

      ctx.restore();

      // Inner brass portal frame
      ctx.beginPath();
      ctx.arc(cx, cy, stageR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(235, 200, 142, 0.56)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    function pickTarget(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = null;
      let bestDist = Infinity;
      for (const t of hitTargets) {
        const d = Math.hypot(t.x - x, t.y - y);
        if (d <= t.hitR && d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      return best;
    }

    canvas.addEventListener('pointerdown', ev => {
      isDragging = true;
      dragMoved = false;
      dragStart = { x: ev.clientX, y: ev.clientY, yaw, pitch };
      canvas.setPointerCapture?.(ev.pointerId);
    });

    canvas.addEventListener('pointermove', ev => {
      const rect = canvas.getBoundingClientRect();
      if (isDragging) {
        const dx = ev.clientX - dragStart.x;
        const dy = ev.clientY - dragStart.y;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        yaw = dragStart.yaw + dx * 0.009;
        pitch = Math.max(0.14, Math.min(1.48, dragStart.pitch + dy * 0.008));
        tooltip.hidden = true;
        draw();
        return;
      }

      const hit = pickTarget(ev.clientX, ev.clientY);
      const nextId = hit?.item?.id || null;
      const changed = nextId !== hoveredId;
      hoveredId = nextId;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
      if (hit) {
        const item = hit.item;
        let label = item.zhName;
        if (hit.kind === 'planet') {
          label = `${item.zhName} ${item.glyph} · 日心距 ${item.distAU.toFixed(2)} AU · 日心黄经 ${item.helioLon.toFixed(1)}°`;
        } else if (hit.kind === 'sun') {
          label = '太阳 ☉ · 太阳系黄铜枢轴';
        } else if (hit.kind === 'moon') {
          label = '月亮 ☽ · 地月伴行轨道';
        }
        tooltip.textContent = label;
        tooltip.style.left = `${Math.max(16, Math.min(84, (hit.x / rect.width) * 100))}%`;
        tooltip.style.top = `${Math.max(8, Math.min(92, ((hit.y - 14) / rect.height) * 100))}%`;
        tooltip.hidden = false;
      } else {
        tooltip.hidden = true;
      }
      if (changed) draw();
    });

    canvas.addEventListener('pointerup', ev => {
      if (isDragging && !dragMoved) {
        const hit = pickTarget(ev.clientX, ev.clientY);
        if (hit) {
          focusedPlanetId = hit.item.id;
          draw();
          if (hit.item.chartPlanet) {
            onSelectPlanet?.(hit.item.chartPlanet, 'primary');
          }
        }
      }
      isDragging = false;
    });

    canvas.addEventListener('pointerleave', () => {
      isDragging = false;
      hoveredId = null;
      tooltip.hidden = true;
      draw();
    });

    canvas.addEventListener('wheel', ev => {
      ev.preventDefault();
      const factor = ev.deltaY > 0 ? 0.92 : 1.08;
      zoom = Math.max(0.65, Math.min(1.9, zoom * factor));
      draw();
    }, { passive: false });

    canvas.addEventListener('dblclick', () => {
      yaw = 0.55;
      pitch = 0.62;
      zoom = 1.0;
      draw();
    });

    function render({ chart } = {}) {
      if (!chart) return;
      orreryState = computeOrreryState({
        date: new Date(chart.timestamp || Date.now()),
        chartPlanets: chart.planets || []
      });
      draw();
    }

    function focusPlanet(planetId) {
      focusedPlanetId = planetId || null;
      draw();
      return Boolean(planetId);
    }

    function clearHighlight() {
      focusedPlanetId = null;
      draw();
    }

    function destroy() {
      container.innerHTML = '';
    }

    return { render, focusPlanet, clearHighlight, destroy, redraw: draw };
  }

  return {
    STAR_CATALOG,
    CONSTELLATIONS,
    ORRERY_BODIES,
    compressAU,
    computeSkyDomeState,
    computeOrreryState,
    createPlanisphere,
    createOrrery
  };
});
