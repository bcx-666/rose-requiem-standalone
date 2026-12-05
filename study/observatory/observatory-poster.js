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

  const gold = '#dfc08c';
  const goldBright = '#f7e4bc';
  const ivory = '#f4e6d8';
  const serif = '"Study Cormorant", Georgia, serif';
  const readingFace = '"Study Song", "Noto Serif SC", "Songti SC", SimSun, serif';
  const NO_LINE_START = new Set([...'，。！？；：、」』）》】〉…—·,.!?;:)']);
  const NO_LINE_END = new Set([...'「『（《【〈([']);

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

  function drawNineSlice(ctx, img, box, sliceX, sliceY, borderW, borderH) {
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    const sx = [0, sliceX, sw - sliceX, sw];
    const sy = [0, sliceY, sh - sliceY, sh];
    const bw = Math.min(borderW, box.w * 0.45);
    const bh = Math.min(borderH, box.h * 0.45);
    const dx = [box.x, box.x + bw, box.x + box.w - bw, box.x + box.w];
    const dy = [box.y, box.y + bh, box.y + box.h - bh, box.y + box.h];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cw = sx[c + 1] - sx[c];
        const ch = sy[r + 1] - sy[r];
        const tw = dx[c + 1] - dx[c];
        const th = dy[r + 1] - dy[r];
        if (cw > 0 && ch > 0 && tw > 0 && th > 0) {
          ctx.drawImage(img, sx[c], sy[r], cw, ch, dx[c], dy[r], tw, th);
        }
      }
    }
  }

  function drawLine(ctx, text, x, y, font, color, maxWidth, align = 'center') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(text || ''), x, y, maxWidth);
  }

  function wrapKinsokuLines(ctx, text, maxWidth) {
    const chars = Array.from(String(text || '').trim().replace(/\s+/g, ' '));
    const rows = [];
    let row = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (!row && ch === ' ') continue;
      if (row && ctx.measureText(row + ch).width > maxWidth) {
        if (NO_LINE_START.has(ch) && row.length > 1) {
          const carry = row.slice(-1);
          rows.push(row.slice(0, -1).trimEnd());
          row = carry + ch;
          continue;
        }
        const lastChar = row.slice(-1);
        if (NO_LINE_END.has(lastChar) && row.length > 1) {
          rows.push(row.slice(0, -1).trimEnd());
          row = lastChar + ch;
          continue;
        }
        rows.push(row.trimEnd());
        row = ch === ' ' ? '' : ch;
      } else {
        row += ch;
      }
    }
    if (row) rows.push(row.trimEnd());
    return rows;
  }

  function drawWrapped(ctx, text, bounds, font, color, step) {
    ctx.font = font;
    ctx.textAlign = 'center';
    const rows = wrapKinsokuLines(ctx, text, bounds.w);
    const limit = Math.max(1, Math.floor(bounds.h / step));
    if (rows.length > limit) {
      rows.length = limit;
      rows[limit - 1] = rows[limit - 1].replace(/[，。、；：,.!?;:\s]?$/, '') + '…';
    }
    rows.forEach((value, idx) => {
      drawLine(ctx, value, bounds.x + bounds.w / 2, bounds.y + idx * step, font, color, bounds.w);
    });
    return rows.length * step;
  }

  async function ensurePosterFonts(sampleText) {
    if (!document.fonts?.load) return;
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load(`52px ${readingFace}`, sampleText),
          document.fonts.load(`28px ${readingFace}`, sampleText),
          document.fonts.load(`24px ${serif}`, 'ROSE REQUIEM 0123456789'),
          document.fonts.ready
        ]),
        new Promise(resolve => setTimeout(resolve, 800))
      ]);
    } catch {
      // Proceed gracefully with available fallback fonts
    }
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

    const modeTitle = mode === 'biwheel' ? '流日合盘 · 观测笺' : mode === 'natal' ? '本命星盘 · 观测笺' : '今夜天象 · 观测笺';
    const quoteText = epigram || activeChart.epigram || '';
    const excerpt = readingExcerpt || `今夜${activeChart.moon.phase.zhName}悬于天幕，${activeChart.bigThree}。`;
    await ensurePosterFonts(`${modeTitle}${quoteText}${excerpt}${activeChart.bigThree || ''}`);

    const layout = computeObservatoryPosterLayout(1080, 1920);
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Serialize the live high-precision geometric SVG astrolabe wheel at 2x supersampled resolution (1560x1560)
    const wheelPixelSize = Math.round(layout.wheel.w * 2);
    const svgMarkup = Wheel.buildWheelSvgMarkup({
      mode,
      chart: activeChart,
      natalChart,
      transitChart,
      crossAspects
    }, wheelPixelSize);
    const svgDataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);

    const [
      bgImg,
      wheelSvgImg,
      moonImg,
      tileFrameImg,
      ritualFrameImg,
      dividerImg
    ] = await Promise.all([
      loadImage(Data.SCENES.posterBg),
      loadImage(svgDataUrl),
      loadImage(activeChart.moon.phase.asset),
      loadImage(Data.UI_ASSETS.tileFrame),
      loadImage(Data.UI_ASSETS.ritualCardFrame),
      loadImage(Data.UI_ASSETS.dividerOrnament)
    ]);

    // 1. Background
    drawCover(ctx, bgImg, 0, 0, layout.width, layout.height);
    ctx.fillStyle = 'rgba(10, 5, 14, 0.30)';
    ctx.fillRect(0, 0, layout.width, layout.height);

    // 2. Header
    const { header, wheel, triad, moonBox, footer } = layout;
    const cx = layout.width / 2;
    ctx.textBaseline = 'middle';
    drawLine(ctx, 'ROSE REQUIEM · BRASS OBSERVATORY', cx, header.y + 24, '23px ' + serif, gold, header.w);
    drawLine(ctx, modeTitle, cx, header.y + 88, '50px ' + readingFace, ivory, header.w);
    drawLine(ctx, `${activeChart.dateLabel} · ${activeChart.location?.label || ''}`, cx, header.y + 148, '24px ' + readingFace, goldBright, header.w);
    const personaLabel = persona === 'dark' ? '午夜荆棘' : '古典玫瑰';
    drawLine(ctx, `观测口吻：${personaLabel}`, cx, header.y + 190, '21px ' + readingFace, gold, header.w);
    ctx.drawImage(dividerImg, cx - 180, header.y + 206, 360, 18);

    // 3. High-resolution Geometric SVG Astrolabe Wheel (complete with 12 Zodiac signs, houses, degrees & aspects)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.drawImage(wheelSvgImg, wheel.x, wheel.y, wheel.w, wheel.h);
    ctx.restore();

    // 4. Skeuomorphic Brass Triad Box & Moon Box
    drawNineSlice(ctx, tileFrameImg, triad, 220, 168, 36, 28);
    drawNineSlice(ctx, ritualFrameImg, moonBox, 84, 84, 22, 22);

    const sunP = activeChart.planets[0];
    const moonP = activeChart.planets[1];
    drawLine(ctx, 'CORE TRIAD · 观测核心', triad.x + triad.w / 2, triad.y + 38, '19px ' + serif, gold, triad.w - 64);
    drawLine(ctx, `太阳 ${sunP.sign.zhName} · 月亮 ${moonP.sign.zhName}`, triad.x + triad.w / 2, triad.y + 90, '29px ' + readingFace, ivory, triad.w - 68);
    drawLine(ctx, `上升 ${activeChart.angles.ascSign.zhName} · 主导元素 ${activeChart.dominantElement}`, triad.x + triad.w / 2, triad.y + 136, '23px ' + readingFace, goldBright, triad.w - 68);
    const retroLabel = activeChart.retrogradePlanets.length
      ? `逆行：${activeChart.retrogradePlanets.map(p => p.zhName).join('、')}`
      : '十星全顺行';
    drawLine(ctx, retroLabel, triad.x + triad.w / 2, triad.y + 176, '20px ' + readingFace, gold, triad.w - 68);

    const moonSize = 104;
    ctx.drawImage(moonImg, moonBox.x + (moonBox.w - moonSize) / 2, moonBox.y + 20, moonSize, moonSize);
    drawLine(ctx, activeChart.moon.phase.zhName, moonBox.x + moonBox.w / 2, moonBox.y + 150, '22px ' + readingFace, ivory, moonBox.w - 32);
    drawLine(ctx, `照度 ${activeChart.moon.illuminationPct}%`, moonBox.x + moonBox.w / 2, moonBox.y + 182, '19px ' + readingFace, gold, moonBox.w - 32);

    // 5. Framed Footer Epigram & Excerpt
    drawNineSlice(ctx, tileFrameImg, footer, 220, 168, 42, 34);
    const innerFooter = {
      x: footer.x + 48,
      y: footer.y + 52,
      w: footer.w - 96,
      h: footer.h - 104
    };
    const qHeight = drawWrapped(ctx, `「${quoteText}」`, { ...innerFooter, h: 92 }, '28px ' + readingFace, goldBright, 42);
    const bodyY = innerFooter.y + qHeight + 20;
    drawWrapped(ctx, excerpt, { ...innerFooter, y: bodyY, h: Math.max(40, footer.y + footer.h - 68 - bodyY) }, '23px ' + readingFace, ivory, 36);
    drawLine(ctx, 'Rose Requiem · Brass Observatory Archive', cx, footer.y + footer.h - 32, '20px ' + serif, gold, footer.w - 84);

    return canvas;
  }

  async function downloadObservatoryPoster(options = {}) {
    const canvas = await renderObservatoryPosterCanvas(options);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('星象海报未能导出为图像。');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const now = new Date();
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const labelStamp = typeof options.chart?.dateLabel === 'string' && /^\d{4}-\d{2}-\d{2}/.test(options.chart.dateLabel)
      ? options.chart.dateLabel.slice(0, 10)
      : localToday;
    link.download = `RoseRequiem_Observatory_${labelStamp}.png`;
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
