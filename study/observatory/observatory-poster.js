(function (root, factory) {
  'use strict';
  const common = typeof module === 'object' && module.exports;
  let DataLib = root?.RoseObservatoryData;
  let WheelLib = root?.RoseObservatoryWheel;
  if (common) {
    if (!DataLib) DataLib = require('./observatory-data.js');
    if (!WheelLib) WheelLib = require('./observatory-wheel.js');
  }
  const api = factory(DataLib, WheelLib);
  if (common) module.exports = api;
  if (root) root.RoseObservatoryPoster = api;
})(globalThis.window ?? null, function (Data, Wheel) {
  'use strict';

  const gold = '#d4af7a';
  const goldBright = '#f1d9ae';
  const ivory = '#f1ded0';
  const serif = '"Study Cormorant", Georgia, serif';
  const readingFace = '"Study Song", "Songti SC", SimSun, serif';

  function computeObservatoryPosterLayout(width = 1080, height = 1920) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new RangeError('海报幅面尺寸无效。');
    }
    const sx = width / 1080;
    const sy = height / 1920;
    const rect = (x, y, w, h) => ({ x: x * sx, y: y * sy, w: w * sx, h: h * sy });

    return {
      width,
      height,
      header: rect(90, 96, 900, 224),
      wheel: rect(150, 354, 780, 780),
      triad: rect(100, 1170, 620, 210),
      moonBox: rect(744, 1170, 236, 210),
      footer: rect(100, 1416, 880, 412)
    };
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('海报素材未能顺利载入：' + src));
      img.src = src;
    });
  }

  function drawCover(ctx, image, x, y, w, h) {
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    const scale = Math.max(w / iw, h / ih);
    ctx.drawImage(image, (iw - w / scale) / 2, (ih - h / scale) / 2, w / scale, h / scale, x, y, w, h);
  }

  function drawLine(ctx, text, x, y, font, color, maxWidth, align = 'center') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(text || ''), x, y, maxWidth);
  }

  function drawWrapped(ctx, text, bounds, font, color, step) {
    const rows = [];
    let row = '';
    ctx.font = font;
    ctx.textAlign = 'center';
    for (const ch of String(text || '').trim().replace(/\s+/g, ' ')) {
      if (row && ctx.measureText(row + ch).width > bounds.w) {
        rows.push(row.trimEnd());
        row = '';
      }
      if (row || ch !== ' ') row += ch;
    }
    if (row) rows.push(row);
    const limit = Math.max(1, Math.floor(bounds.h / step));
    if (rows.length > limit) {
      rows.length = limit;
      rows[limit - 1] = rows[limit - 1].slice(0, -1) + '…';
    }
    rows.forEach((value, idx) => {
      drawLine(ctx, value, bounds.x + bounds.w / 2, bounds.y + idx * step, font, color, bounds.w);
    });
    return rows.length * step;
  }

  async function renderObservatoryPosterCanvas({
    chart,
    natalChart,
    transitChart,
    crossAspects = [],
    mode = 'transit',
    persona = 'classic',
    epigram = '',
    readingExcerpt = ''
  } = {}) {
    const activeChart = chart || transitChart || natalChart;
    if (!activeChart) throw new Error('当前尚无可用于封存海报的星盘数据。');
    const layout = computeObservatoryPosterLayout(1080, 1920);
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const ctx = canvas.getContext('2d');

    const [
      bgImg,
      innerDialImg,
      outerBezelImg,
      compassImg,
      hubImg,
      moonImg,
      slotImg,
      ...planetImgs
    ] = await Promise.all([
      loadImage(Data.SCENES.posterBg),
      loadImage(Data.WHEEL_LAYERS.innerDial),
      loadImage(Data.WHEEL_LAYERS.outerBezel),
      loadImage(Data.WHEEL_LAYERS.cardinalCompass),
      loadImage(Data.WHEEL_LAYERS.centerRoseHub),
      loadImage(activeChart.moon.phase.asset),
      loadImage(Data.UI_ASSETS.slotMedallion),
      ...Data.PLANETS.map(p => loadImage(p.asset))
    ]);

    const planetImageMap = new Map(Data.PLANETS.map((p, idx) => [p.id, planetImgs[idx]]));

    // 1. Background
    drawCover(ctx, bgImg, 0, 0, layout.width, layout.height);
    ctx.fillStyle = 'rgba(12, 6, 15, 0.24)';
    ctx.fillRect(0, 0, layout.width, layout.height);

    // 2. Header
    const { header, wheel, triad, moonBox, footer } = layout;
    const cx = layout.width / 2;
    ctx.textBaseline = 'middle';
    drawLine(ctx, 'ROSE REQUIEM · BRASS OBSERVATORY', cx, header.y + 26, '24px ' + serif, gold, header.w);
    const modeTitle = mode === 'biwheel' ? '流日合盘 · 观测笺' : mode === 'natal' ? '本命星盘 · 观测笺' : '今夜天象 · 观测笺';
    drawLine(ctx, modeTitle, cx, header.y + 92, '52px ' + readingFace, ivory, header.w);
    drawLine(ctx, `${activeChart.dateLabel} · ${activeChart.location?.label || ''}`, cx, header.y + 150, '24px ' + readingFace, goldBright, header.w);
    const personaLabel = persona === 'dark' ? '午夜荆棘' : '古典玫瑰';
    drawLine(ctx, `观测口吻：${personaLabel}`, cx, header.y + 194, '21px ' + readingFace, gold, header.w);

    // 3. Astrolabe wheel composite
    const wCx = wheel.x + wheel.w / 2;
    const wCy = wheel.y + wheel.h / 2;
    const scale = wheel.w / 1024;
    ctx.drawImage(innerDialImg, wheel.x, wheel.y, wheel.w, wheel.h);

    const baseChart = mode === 'biwheel' ? (natalChart || activeChart) : activeChart;
    const ascLon = baseChart.angles?.asc ?? 0;

    // House lines and ring circles
    ctx.save();
    for (const r of [374, 330, 250, 178, 126]) {
      ctx.beginPath();
      ctx.arc(wCx, wCy, r * scale, 0, Math.PI * 2);
      ctx.strokeStyle = r >= 330 ? 'rgba(223, 192, 140, 0.42)' : 'rgba(223, 192, 140, 0.20)';
      ctx.lineWidth = r === 374 ? 1.5 : 1;
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const cuspLon = (baseChart.angles.ascSignIndex + i) * 30;
      const ang = Wheel.eclipticToWheelAngle(cuspLon, ascLon);
      const p1 = Wheel.polarPoint(wCx, wCy, 126 * scale, ang);
      const p2 = Wheel.polarPoint(wCx, wCy, 330 * scale, ang);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(232, 194, 132, 0.48)' : 'rgba(212, 175, 122, 0.18)';
      ctx.lineWidth = i % 3 === 0 ? 1.3 : 0.8;
      ctx.stroke();
    }

    const primaryNodes = Wheel.resolvePlanetCollisions(
      baseChart.planets.map(p => ({ ...p, rawAngle: Wheel.eclipticToWheelAngle(p.longitude, ascLon) })),
      12
    );
    const outerNodes = mode === 'biwheel' && transitChart?.planets?.length
      ? Wheel.resolvePlanetCollisions(
          transitChart.planets.map(p => ({ ...p, rawAngle: Wheel.eclipticToWheelAngle(p.longitude, ascLon) })),
          12
        )
      : [];
    const primaryAngles = new Map(primaryNodes.map(n => [n.id, n.visualAngle]));
    const outerAngles = new Map(outerNodes.map(n => [n.id, n.visualAngle]));

    const activeAspects = mode === 'biwheel' ? crossAspects.slice(0, 14) : baseChart.aspects.slice(0, 14);
    for (const asp of activeAspects) {
      const aAng = mode === 'biwheel' ? outerAngles.get(asp.a) : primaryAngles.get(asp.a);
      const bAng = primaryAngles.get(asp.b);
      if (!Number.isFinite(aAng) || !Number.isFinite(bAng)) continue;
      const p1 = Wheel.polarPoint(wCx, wCy, 124 * scale, aAng);
      const p2 = Wheel.polarPoint(wCx, wCy, 124 * scale, bAng);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = asp.color;
      ctx.globalAlpha = 0.42 + asp.strength * 0.4;
      ctx.lineWidth = 1.2 + asp.strength * 1.4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const drawRing = (nodes, r, size) => {
      for (const n of nodes) {
        const pt = Wheel.polarPoint(wCx, wCy, r * scale, n.visualAngle);
        const s = size * scale;
        ctx.drawImage(slotImg, pt.x - (s + 8) / 2, pt.y - (s + 8) / 2, s + 8, s + 8);
        const img = planetImageMap.get(n.id);
        if (img) ctx.drawImage(img, pt.x - s / 2, pt.y - s / 2, s, s);
      }
    };
    drawRing(primaryNodes, mode === 'biwheel' ? 214 : 284, mode === 'biwheel' ? 36 : 44);
    if (outerNodes.length) drawRing(outerNodes, 294, 38);
    ctx.restore();

    ctx.drawImage(outerBezelImg, wheel.x, wheel.y, wheel.w, wheel.h);
    ctx.drawImage(compassImg, wheel.x, wheel.y, wheel.w, wheel.h);
    const hubSize = wheel.w * 0.115;
    ctx.drawImage(hubImg, wCx - hubSize / 2, wCy - hubSize / 2, hubSize, hubSize);

    // 4. Triad box & Moon box
    ctx.strokeStyle = 'rgba(212, 175, 122, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(triad.x, triad.y, triad.w, triad.h);
    ctx.strokeRect(moonBox.x, moonBox.y, moonBox.w, moonBox.h);

    const sunP = activeChart.planets[0];
    const moonP = activeChart.planets[1];
    drawLine(ctx, 'CORE TRIAD · 观测核心', triad.x + triad.w / 2, triad.y + 34, '20px ' + serif, gold, triad.w - 30);
    drawLine(ctx, `太阳 ${sunP.sign.zhName} · 月亮 ${moonP.sign.zhName}`, triad.x + triad.w / 2, triad.y + 88, '30px ' + readingFace, ivory, triad.w - 36);
    drawLine(ctx, `上升 ${activeChart.angles.ascSign.zhName} · 主导元素 ${activeChart.dominantElement}`, triad.x + triad.w / 2, triad.y + 136, '24px ' + readingFace, goldBright, triad.w - 36);
    const retroLabel = activeChart.retrogradePlanets.length
      ? `逆行：${activeChart.retrogradePlanets.map(p => p.zhName).join('、')}`
      : '十星全顺行';
    drawLine(ctx, retroLabel, triad.x + triad.w / 2, triad.y + 178, '21px ' + readingFace, gold, triad.w - 36);

    const moonSize = 112;
    ctx.drawImage(moonImg, moonBox.x + (moonBox.w - moonSize) / 2, moonBox.y + 18, moonSize, moonSize);
    drawLine(ctx, activeChart.moon.phase.zhName, moonBox.x + moonBox.w / 2, moonBox.y + 154, '22px ' + readingFace, ivory, moonBox.w - 16);
    drawLine(ctx, `照度 ${activeChart.moon.illuminationPct}%`, moonBox.x + moonBox.w / 2, moonBox.y + 186, '19px ' + readingFace, gold, moonBox.w - 16);

    // 5. Footer epigram & excerpt
    const quoteText = epigram || activeChart.epigram || '';
    const qHeight = drawWrapped(ctx, `「${quoteText}」`, { ...footer, h: 96 }, '30px ' + readingFace, goldBright, 42);
    const bodyY = footer.y + qHeight + 22;
    const excerpt = readingExcerpt || `今夜${activeChart.moon.phase.zhName}悬于天幕，${activeChart.bigThree}。`;
    drawWrapped(ctx, excerpt, { ...footer, y: bodyY, h: footer.y + footer.h - bodyY - 56 }, '24px ' + readingFace, ivory, 36);
    drawLine(ctx, 'Rose Requiem · Brass Observatory Archive', cx, footer.y + footer.h - 16, '22px ' + serif, gold, footer.w);

    return canvas;
  }

  async function downloadObservatoryPoster(options = {}) {
    const canvas = await renderObservatoryPosterCanvas(options);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('星象海报未能导出为图像。');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = (options.chart?.dateISO || new Date().toISOString()).slice(0, 10);
    link.download = `RoseRequiem_Observatory_${stamp}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const api = {
    computeObservatoryPosterLayout,
    renderObservatoryPosterCanvas,
    downloadObservatoryPoster
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseObservatoryPoster = api;
  return api;
});
