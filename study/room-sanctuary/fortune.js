(function () {
  'use strict';

  const art = 'assets/room/props/wave2/';
  const serif = '"Study Song", "Songti SC", SimSun, serif';

  // Group by the flower printed on each fortune, independently of its date.
  const families = {
    rose: ['玫瑰花苞', '粉蔷薇', '干燥玫瑰', '藤本月季', '绛红玫瑰', '桃色月季', '野蔷薇'],
    white_blossom: ['白蔷薇', '奶油色玫瑰', '晨露蔷薇', '丁香', '薰衣草', '洋甘菊', '雏菊', '素心玫瑰', '鸽灰玫瑰'],
    hearth_gold: ['琥珀玫瑰', '茶香月季', '杏色月季', '金盏花', '黄蔷薇', '麦穗', '橙色玫瑰', '淡金玫瑰'],
    moon_herb: ['银叶菊', '矢车菊', '迷迭香', '晚香玉', '紫罗兰', '睡莲', '松枝']
  };
  const flowerFamilies = new Map(Object.entries(families).flatMap(([family, names]) =>
    names.map(name => [name, family])));
  function emblemFor(card) {
    return 'emblem_' + flowerFamilies.get(card.emblem.split(' · ')[0]) + '.webp';
  }

  const fan = Array.from({length: 7}, (_, index) => {
    const step = index - 3;
    return {angle: step * 8, x: 50 + step * 10.7, y: 47 + step * step * 1.35};
  });

  function collection(data) {
    const cards = data.listFortunes();
    return {cards, count: new Set(cards.map(card => card.title)).size};
  }

  const KINSOKU_HEAD = /^[，。！？；：、）》」』”’,.!?;:)]/u;
  function wrapLines(text, maxWidth, measure) {
    const lines = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const letter of paragraph) {
        if (line && measure(line + letter) > maxWidth) {
          if (KINSOKU_HEAD.test(letter) && [...line].length > 1) {
            const chars = [...line];
            const tail = chars.pop();
            lines.push(chars.join(''));
            line = tail + letter;
            continue;
          }
          lines.push(line);
          line = '';
        }
        line += letter;
      }
      lines.push(line);
    }
    return lines;
  }

  function paintFortuneCard(ctx, card, frame, stamp) {
    ctx.drawImage(frame, 0, 0, 768, 1152);
    ctx.drawImage(stamp, 294, 212, 180, 180);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    function line(text, y, size, color, weight = 400) {
      ctx.font = weight + ' ' + size + 'px ' + serif;
      ctx.fillStyle = color;
      ctx.fillText(text, 384, y, 552);
    }
    function passage(text, y, size, color, lineRatio = 1.54) {
      ctx.font = size + 'px ' + serif;
      for (const part of wrapLines(text, 548, value => ctx.measureText(value).width)) {
        line(part, y, size, color);
        y += size * lineRatio;
      }
      return y;
    }
    line(card.date, 162, 29, '#694732');
    line('《' + card.title + '》', 452, 48, '#502034', 600);
    line(card.emblem, 524, 28, '#7b3b45');
    const afterVerse = passage(card.text, 608, 33, '#3f2920', 1.52);
    passage(card.blessing, Math.min(afterVerse + 26, 838), 30, '#642e3a', 1.48);
    line('Rose Requiem', 958, 24, '#80594b');
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('无法载入签卡插画'));
      image.src = art + file;
    });
  }

  async function exportFortuneCardPNG(card, signal) {
    const fontWarmup = Promise.all([
      document.fonts?.load?.('400 33px ' + serif),
      document.fonts?.load?.('600 48px ' + serif),
      document.fonts?.ready
    ]).catch(() => {});
    const [frame, stamp] = await Promise.all([loadImage('fortune_card_front_frame.webp'),
      loadImage(emblemFor(card)), fontWarmup]);
    if (signal?.aborted) return;
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 1152;
    paintFortuneCard(canvas.getContext('2d'), card, frame, stamp);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (signal?.aborted) return;
    if (!blob) throw new Error('无法生成签卡图片');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rose-fortune-' + card.date + '.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function button(label, cls, click) {
    const node = element('button', cls, label);
    node.type = 'button';
    node.onclick = click;
    return node;
  }

  function face(card) {
    const front = element('span', 'fortune-face');
    const content = element('span', 'fortune-inscription');
    const date = element('time', 'fortune-date', card.date);
    date.dateTime = card.date;
    const stamp = element('img', 'fortune-emblem');
    stamp.src = art + emblemFor(card);
    stamp.alt = '';
    stamp.draggable = false;
    content.append(date, stamp, element('strong', 'fortune-title', '《' + card.title + '》'),
      element('span', 'fortune-botany', card.emblem), element('span', 'fortune-verse', card.text),
      element('span', 'fortune-blessing', card.blessing));
    front.append(content);
    return front;
  }

  function open(body, {mode = 'today', audio, signal, data = window.RoseRoomData} = {}) {
    const tabs = element('div', 'fortune-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '玫瑰签匣');
    const panel = element('section', 'fortune-panel');
    panel.id = 'fortune-panel';
    panel.setAttribute('role', 'tabpanel');
    const table = element('div', 'fortune-table');
    const mat = element('div', 'fortune-mat');
    const bar = element('div', 'fortune-bar');
    const message = element('span', 'fortune-message');
    message.setAttribute('role', 'status');
    table.append(mat);
    panel.append(table, bar);
    body.replaceChildren(tabs, panel);
    let selection;

    function exportButton(card) {
      return button('保存复古签卡 PNG', 'fortune-action', async event => {
        const control = event.currentTarget;
        control.disabled = true;
        try {
          await exportFortuneCardPNG(card, signal);
        } catch {
          message.textContent = '签卡暂时无法保存，请再试一次。';
        } finally {
          control.disabled = false;
        }
      });
    }

    function drawActions(card) {
      const save = exportButton(card);
      bar.replaceChildren(save, button('收入压花签册', 'fortune-action', () => {
        selection = card.date;
        switchMode('album', true);
      }), message);
      return save;
    }

    function reveal(picked, slotIndex = 0) {
      if (mat.dataset.revealed === 'true') return;
      const card = data.drawFortune(new Date(), undefined, slotIndex);
      audio?.pageTurn();
      picked.querySelector('.fortune-turn').append(face(card));
      for (const other of mat.querySelectorAll('.fortune-slot')) {
        other.disabled = true;
        if (other !== picked) other.setAttribute('aria-hidden', 'true');
      }
      picked.classList.add('is-picked');
      picked.setAttribute('aria-label', [card.date, card.title, card.emblem, card.text, card.blessing].join('。'));
      mat.dataset.revealed = 'true';
      const save = drawActions(card);
      message.textContent = '今日玫瑰签：《' + card.title + '》';
      save.focus({preventScroll:true});
    }

    function todayView(cards) {
      const today = data.localDate(new Date());
      const drawn = cards.find(card => card.date === today);
      mat.dataset.revealed = String(Boolean(drawn));
      if (drawn) {
        const card = element('article', 'fortune-reading');
        card.append(face(drawn));
        mat.append(card);
        drawActions(drawn);
        return;
      }
      for (const [i, pos] of fan.entries()) {
        const slot = button('', 'fortune-slot', () => reveal(slot, i));
        slot.setAttribute('aria-label', '抽取第' + (i + 1) + '张玫瑰签');
        slot.style.setProperty('--angle', pos.angle + 'deg');
        slot.style.setProperty('--x', pos.x + '%');
        slot.style.setProperty('--y', pos.y + '%');
        const turn = element('span', 'fortune-turn');
        turn.append(element('span', 'fortune-back'));
        slot.append(turn);
        mat.append(slot);
      }
      bar.replaceChildren(element('span', 'fortune-prompt', '从七张玫瑰签中轻取一张。'), message);
    }

    function albumView(cards, count) {
      const preview = element('article', 'fortune-album-preview');
      const index = element('div', 'fortune-index');
      index.setAttribute('aria-label', '收藏日期与签名');
      index.setAttribute('role', 'group');
      const progress = element('span', 'fortune-progress', '已收藏 ' + count + ' / ' + data.fortunes.length + ' 枚玫瑰签');
      function show(card) {
        selection = card.date;
        preview.replaceChildren(face(card));
        for (const entry of index.children) entry.setAttribute('aria-pressed', String(entry.dataset.date === card.date));
        bar.replaceChildren(progress, exportButton(card), message);
      }
      if (cards.length) {
        for (const card of cards) {
          const entry = button('', 'fortune-entry', () => show(card));
          const date = element('time', '', card.date);
          date.dateTime = card.date;
          entry.dataset.date = card.date;
          entry.append(date, element('span', '', card.title));
          index.append(entry);
        }
        show(cards.find(card => card.date === selection) || cards[0]);
      } else {
        preview.classList.add('is-empty');
        preview.setAttribute('aria-hidden', 'true');
        index.append(element('span', 'fortune-empty', '签册还空着。'),
          button('摘取第一枚签', 'fortune-action', () => switchMode('today', true)));
        bar.replaceChildren(progress, message);
      }
      mat.append(preview, index);
    }

    function switchMode(next, focus = false) {
      mode = next;
      message.textContent = '';
      mat.replaceChildren();
      delete mat.dataset.revealed;
      table.dataset.mode = mode;
      const active = tabs.querySelector('[data-mode="' + mode + '"]');
      for (const tab of tabs.children) {
        tab.setAttribute('aria-selected', String(tab === active));
        tab.tabIndex = tab === active ? 0 : -1;
      }
      panel.setAttribute('aria-labelledby', active.id);
      const {cards, count} = collection(data);
      if (mode === 'album') albumView(cards, count);
      else todayView(cards);
      if (focus) active.focus({preventScroll:true});
    }
    for (const [key, label] of [['today', '今日抽签'], ['album', '压花签册']]) {
      const tab = button(label, 'fortune-tab', () => switchMode(key));
      tab.id = 'fortune-tab-' + key;
      tab.dataset.mode = key;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      tab.onkeydown = event => {
        let next;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = key === 'today' ? 'album' : 'today';
        if (event.key === 'Home') next = 'today';
        if (event.key === 'End') next = 'album';
        if (next) {
          event.preventDefault();
          switchMode(next, true);
        }
      };
      tabs.append(tab);
    }
    switchMode(mode, true);
    window.addEventListener('storage', event => {
      if (event.key === null || event.key.startsWith(data.STORAGE_KEY + '/fortune/')) switchMode(mode);
    }, {signal});
  }

  const api = {open, fan, emblemFor, collection, wrapLines, paintFortuneCard, exportFortuneCardPNG};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseFortune = api;
})();
