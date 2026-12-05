(() => {
  'use strict';

  const data = typeof module === 'object' && module.exports
    ? require('./tarot-data.js') : window.RoseTarotData;
  const { ASSET_ROOT, MAJOR_ARCANA, PERSONAS } = data;
  const gold = '#d4af7a';
  const ivory = '#f1ded0';
  const serif = '"Study Cormorant", Georgia, serif';
  const readingFace = '"Study Song", "Songti SC", SimSun, serif';

  function computePosterLayout(cardCount, width = 1080, height = 1620) {
    const settings = {
      1: { rows: [1], cardWidth: 388, top: 419, gap: 0, pitch: 0 },
      3: { rows: [3], cardWidth: 252, top: 495, gap: 46, pitch: 0 },
      5: { rows: [3, 2], cardWidth: 200, top: 404, gap: 58, pitch: 390 }
    }[Number.isInteger(cardCount) ? cardCount : 0];
    if (!settings || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new RangeError('海报须有一张、三张或五张牌，并具有有效幅面。');
    }
    const rect = (x, y, w, h) => ({
      x: x * width / 1080, y: y * height / 1620,
      w: w * width / 1080, h: h * height / 1620
    });
    const { rows, cardWidth, top, gap, pitch } = settings;
    const cards = rows.flatMap((count, row) => {
      const start = (1080 - count * cardWidth - (count - 1) * gap) / 2;
      return Array.from({ length: count }, (_, column) =>
        rect(start + column * (cardWidth + gap), top + row * pitch, cardWidth, cardWidth * 1.5)
      );
    });
    return {
      width, height, cards,
      header: rect(92, 88, 896, 302),
      footer: rect(105, cardCount === 5 ? 1212 : 1158, 870, cardCount === 5 ? 312 : 366)
    };
  }

  function loadArtwork(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('海报所需的牌画未能展开。'));
      image.src = src;
    });
  }

  function cover(ctx, image, x, y, w, h) {
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    const scale = Math.max(w / iw, h / ih);
    ctx.drawImage(image, (iw - w / scale) / 2, (ih - h / scale) / 2, w / scale, h / scale, x, y, w, h);
  }

  function line(ctx, value, x, y, font, color, maxWidth) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, maxWidth);
  }

  const NO_START = new Set([...'，。！？；：、」』）》】〉…—·,.!?;:)']);
  const NO_END = new Set([...'「『（《【〈([']);

  function wrapped(ctx, text, bounds, font, color, step) {
    const rows = [];
    let row = '';
    ctx.font = font;
    for (const glyph of Array.from(String(text).trim().replace(/\s+/g, ' '))) {
      if (!row && glyph === ' ') continue;
      if (row && ctx.measureText(row + glyph).width > bounds.w) {
        if (NO_START.has(glyph) && row.length > 1) {
          const carry = row.slice(-1);
          rows.push(row.slice(0, -1).trimEnd());
          row = carry + glyph;
          continue;
        }
        const tail = row.slice(-1);
        if (NO_END.has(tail) && row.length > 1) {
          rows.push(row.slice(0, -1).trimEnd());
          row = tail + glyph;
          continue;
        }
        rows.push(row.trimEnd());
        row = glyph === ' ' ? '' : glyph;
      } else {
        row += glyph;
      }
    }
    if (row) rows.push(row);
    const limit = Math.max(1, Math.floor(bounds.h / step));
    if (rows.length > limit) {
      rows.length = limit;
      rows[limit - 1] = rows[limit - 1].replace(/[，。、；：,.!?;:\s]?$/, '') + '…';
    }
    rows.forEach((value, index) => line(ctx, value, bounds.x + bounds.w / 2,
      bounds.y + index * step, font, color, bounds.w));
    return rows.length * step;
  }

  function drawOrnament(ctx, width, height) {
    const foil = ctx.createLinearGradient(0, 0, width, height);
    foil.addColorStop(0, '#82553b');
    foil.addColorStop(.32, '#e0be85');
    foil.addColorStop(.56, '#866140');
    foil.addColorStop(.78, '#d4af7a');
    foil.addColorStop(1, '#865039');
    ctx.strokeStyle = ctx.fillStyle = foil;
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, width - 68, height - 68);
    ctx.lineWidth = 1;
    ctx.strokeRect(48, 48, width - 96, height - 96);
    for (const x of [48, width - 48]) {
      for (const y of [48, height - 48]) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + 9, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 9, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  async function renderPosterCanvas(reading, { loadImage = loadArtwork } = {}) {
    const layout = computePosterLayout(reading.cards.length);
    const { width, height, header, footer } = layout;
    const canonical = reading.cards.map(item => MAJOR_ARCANA[item.card.index]);
    const fonts = document.fonts;
    const sample = reading.spreadTitle + reading.question + reading.quote + reading.summary +
      reading.cards.map(item => item.position + item.card.zhName).join('') + '古典玫瑰午夜荆棘正位逆位';
    const artwork = Promise.all([
      'tarot_table_bg.webp', 'tarot_card_frame.webp', ...canonical.map(card => card.file)
    ].map(file => loadImage(ASSET_ROOT + file)));
    const [[backdrop, frame, ...portraits]] = await Promise.all([artwork,
      fonts?.load('26px ' + readingFace, sample).catch(() => []),
      fonts?.load('28px ' + serif).catch(() => [])
    ]);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#100a14';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = .32;
    cover(ctx, backdrop, 0, 0, width, height);
    ctx.globalAlpha = 1;
    const dusk = ctx.createRadialGradient(540, 703, 150, 540, 789, 855);
    dusk.addColorStop(0, 'rgba(91, 35, 49, .10)');
    dusk.addColorStop(1, 'rgba(10, 5, 13, .92)');
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
    drawOrnament(ctx, width, height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const center = header.x + header.w / 2;
    line(ctx, 'ROSE REQUIEM · ARCANA READING', center, header.y + 29, '28px ' + serif, gold, header.w);
    line(ctx, reading.spreadTitle, center, header.y + 102, '58px ' + readingFace, ivory, header.w);
    line(ctx, reading.date, center - 105, header.y + 166, '26px ' + serif, ivory, 160);
    ctx.strokeStyle = gold;
    ctx.strokeRect(center + 2, header.y + 147, 124, 37);
    line(ctx, PERSONAS[reading.persona], center + 64, header.y + 166, '21px ' + readingFace, gold, 106);
    if (reading.question) {
      wrapped(ctx, '「' + reading.question + '」', { ...header, y: header.y + 205, h: 112 },
        '21px ' + readingFace, ivory, 27);
    }

    layout.cards.forEach(({ x, y, w, h }, index) => {
      const item = reading.cards[index];
      const card = canonical[index];
      ctx.save();
      ctx.beginPath();
      const insetX = .082;
      const insetY = .072;
      const innerW = 1 - insetX * 2;
      const innerH = 1 - insetY * 2;
      ctx.roundRect(x + w * insetX, y + h * insetY, w * innerW, h * innerH, w * .035);
      ctx.clip();
      ctx.translate(x + w / 2, y + h / 2);
      if (item.reversed) ctx.rotate(Math.PI);
      cover(ctx, portraits[index], -w * innerW / 2, -h * innerH / 2, w * innerW, h * innerH);
      ctx.restore();
      ctx.drawImage(frame, x, y, w, h);
      line(ctx, card.numeral + ' · ' + card.zhName, x + w / 2, y + h + 22, '28px ' + readingFace, ivory, w + 20);
      line(ctx, item.position + ' · ' + (item.reversed ? '逆位' : '正位'),
        x + w / 2, y + h + 56, '21px ' + readingFace, gold, w + 25);
    });

    ctx.strokeStyle = gold;
    ctx.beginPath();
    ctx.moveTo(center - 104, footer.y - 22);
    ctx.lineTo(center + 104, footer.y - 22);
    ctx.stroke();
    const quoteHeight = wrapped(ctx, '「' + reading.quote + '」', { ...footer, h: 76 },
      '32px ' + readingFace, gold, 40);
    const summaryY = footer.y + quoteHeight + 19;
    wrapped(ctx, reading.summary, { ...footer, y: summaryY, h: footer.y + footer.h - summaryY - 54 },
      '26px ' + readingFace, ivory, 39);
    line(ctx, 'Rose Requiem · Private Archive', center, footer.y + footer.h - 13, '25px ' + serif, gold, footer.w);
    return canvas;
  }

  async function downloadPoster(reading) {
    const canvas = await renderPosterCanvas(reading);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('海报未能封存为图像。');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'RoseRequiem_Tarot_' + reading.date + '.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const api = { computePosterLayout, renderPosterCanvas, downloadPoster };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseTarotPoster = api;
})();
