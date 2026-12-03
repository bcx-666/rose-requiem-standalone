(() => {
  'use strict';
  const books = window.RoseStoryData;
  const services = window.RoseStoryServices;
  const themes = ['雨夜庄园奇谈', '壁炉边的温柔童话', '旧信与玫瑰园', '月下失物回响'];
  const moods = {neutral:'沉静', gentle:'温柔', curious:'思索', sleepy:'晚安'};
  const covers = {
    letter: 'book_cover_letter.webp',
    music: 'book_cover_music.webp',
    winter: 'book_cover_winter.webp'
  };
  function cover(story) {
    const image = el('img');
    image.src = 'assets/room/props/' + covers[story.id];
    image.width = 448;
    image.height = 640;
    image.alt = '';
    return image;
  }
  function endingSeals(story, bookmarks) {
    return story.chapters.at(-1).map(ending => bookmarks.find(mark =>
      !mark.parentId && mark.source === '典藏' && mark.title === story.title && mark.endingTitle === ending.endingTitle));
  }

  // Keep an act together on ordinary spreads. Long AI prose and replies can continue across leaves.
  function replayLeaves(bookmark) {
    const leaves = [{cover: true}];
    for (const [index, act] of bookmark.acts.entries()) {
      const paragraphs = [];
      if (act.response) paragraphs.push(['blockquote', '你的回应 · ' + act.response]);
      paragraphs.push(['p', act.narration]);
      let parts = [], remaining = 115;
      for (const [tag, content] of paragraphs) {
        const letters = Array.from(content);
        while (letters.length) {
          let take = Math.min(remaining, letters.length);
          if (take < letters.length) {
            for (let i = take; i > take / 2; i--) {
              if (/[。！？；，、.!?,\s]/u.test(letters[i - 1])) { take = i; break; }
            }
          }
          parts.push([tag, letters.splice(0, take).join('')]);
          remaining -= take;
          if (letters.length || remaining < 16) {
            leaves.push({act: index + 1, parts});
            parts = [];
            remaining = 115;
          }
        }
      }
      if (parts.length) leaves.push({act: index + 1, parts});
    }
    return leaves;
  }

  function el(tag, value, className) {
    const item = document.createElement(tag);
    if (value) item.textContent = value;
    if (className) item.className = className;
    return item;
  }
  function button(text, click, className) {
    const item = el('button', text, className);
    item.type = 'button';
    item.onclick = click;
    return item;
  }
  function actions(parent) {
    const row = el('div', '', 'room-actions');
    parent.append(row);
    return row;
  }
  function bookmarkMeta(bookmark) {
    const meta = el('small', '', 'story-book-meta');
    const date = el('time', bookmark.date);
    date.dateTime = bookmark.date;
    meta.append(date, el('span', bookmark.source, 'story-source'),
      el('span', moods[bookmark.mood] || moods.neutral, 'story-mood-tag'));
    return meta;
  }
  function matchesTheme(item, theme) {
    if (!item || item.kind !== 'journal' || !theme) return false;
    return [item.category, item.title, item.subtitle, item.column]
      .some(value => typeof value === 'string' && value.includes(theme));
  }
  function leadingNumber(title) {
    const match = typeof title === 'string' && title.match(/^\s*(\d+)(?=[^\d]|$)/);
    return match ? Number(match[1]) : Infinity;
  }
  function sortStoryCards(items) {
    return [...items].sort((a, b) => {
      const na = leadingNumber(a.title), nb = leadingNumber(b.title);
      if (na !== nb) return na - nb;
      return (b.updated || 0) - (a.updated || 0);
    });
  }
  function create({show, play, pageTurn = () => {}, speakPage = null, stopSpeak = null}) {
    function start(make) {
      const saved = books.loadSession();
      if (!saved) { play(make()); return; }
      const {body} = show('案上还有一卷未读完的书');
      body.append(el('p', '《' + saved.title + '》的折角还在。打开新卷会替换这处阅读进度。'));
      actions(body).append(button('从折角继续', () => play(saved)), button('换读新卷', () => play(make())));
    }
    function resumeRow(parent) {
      const saved = books.loadSession();
      if (!saved) return;
      parent.append(button('从折角继续 · ' + saved.title, () => play(saved), 'story-resume'));
    }
    function entryMetaText(item) {
      if (item.kind === 'journal') return item.category ? 'Journal · ' + item.category : 'Journal · 手记';
      return 'Memories · 回忆';
    }
    function renderInspirationEntries(container, items, select, emptyText, onShowAll) {
      container.replaceChildren();
      if (!items.length) {
        const empty = el('p', emptyText, 'story-caption story-filter-empty');
        container.append(empty);
        if (onShowAll) container.append(button('切换到「查看全部」', onShowAll, 'story-filter-link'));
        return;
      }
      for (const item of items) {
        const entry = button('', () => select(item), 'story-list-entry');
        entry.append(el('small', entryMetaText(item)),
          el('strong', item.title), el('span', item.excerpt.slice(0, 100)));
        container.append(entry);
      }
    }
    async function loadAllInspirations(signal) {
      let items;
      try { items = await services.readInspirations({ limit: 300, includeMeta: true, excerptLimit: 3200 }); } catch { items = []; }
      if (signal.aborted) return null;
      return items;
    }
    async function inspirationList(parent, signal, select, { getTheme = null, showAllInit = true, showThemePills = false } = {}) {
      const message = el('p', '正在翻找书页…');
      parent.append(message);
      const items = await loadAllInspirations(signal);
      if (!items || !parent.isConnected) return null;
      if (!items.length) {
        message.textContent = '暂时没有可选的公开手记或回忆。你也可以自拟一个故事题目。';
        return null;
      }
      message.remove();
      let showAll = showAllInit;
      let activeTheme = getTheme ? getTheme() : '';

      const controls = el('div', '', 'story-filter-bar');
      const status = el('span', '', 'story-filter-status');
      const toggle = button('查看全部', () => {
        showAll = !showAll;
        draw();
      }, 'story-filter-toggle');
      controls.append(status, toggle);

      let pills = null;
      if (showThemePills) {
        pills = el('div', '', 'story-theme-pills');
        pills.setAttribute('role', 'group');
        pills.setAttribute('aria-label', '按主题筛选故事卡');
        for (const theme of themes) {
          const count = items.filter(item => matchesTheme(item, theme)).length;
          const chip = button(theme + ' (' + count + ')', () => {
            activeTheme = theme;
            showAll = false;
            draw();
          }, 'story-theme-pill');
          chip.dataset.theme = theme;
          pills.append(chip);
        }
        const allChip = button('查看全部 (' + items.length + ')', () => {
          showAll = true;
          draw();
        }, 'story-theme-pill');
        allChip.dataset.theme = '__all__';
        pills.append(allChip);
        parent.append(pills);
      } else {
        parent.append(controls);
      }

      const caption = el('p', '开始 AI 夜话时，所选摘录会随故事题目发送至站内配置的模型。', 'story-caption');
      const entriesBox = el('div', '', 'story-entries-box');
      parent.append(caption, entriesBox);

      function draw() {
        const current = getTheme ? getTheme() : activeTheme;
        const filtering = !showAll && Boolean(current);
        const visible = filtering
          ? sortStoryCards(items.filter(item => matchesTheme(item, current)))
          : [
              ...sortStoryCards(items.filter(item => item.kind === 'journal')),
              ...items.filter(item => item.kind !== 'journal')
            ];
        if (pills) {
          for (const chip of pills.children) {
            const pressed = chip.dataset.theme === '__all__' ? showAll : (!showAll && chip.dataset.theme === current);
            chip.setAttribute('aria-pressed', String(pressed));
          }
        } else {
          toggle.setAttribute('aria-pressed', String(showAll));
          toggle.textContent = showAll ? '仅看当前分类' : '查看全部';
          status.textContent = filtering
            ? '当前分类：' + current + '（' + visible.length + ' 篇）'
            : '全部灵感（' + visible.length + ' 条，含手记与 Memories）';
        }
        const emptyText = filtering
          ? '「' + current + '」下暂未匹配到故事卡（自动按 Journal 分类名、标题或「所属栏目」识别）。'
          : '暂时没有可选的公开手记或回忆。你也可以自拟一个故事题目。';
        renderInspirationEntries(entriesBox, visible, select, emptyText, filtering ? () => {
          showAll = true;
          draw();
        } : null);
      }
      draw();
      return {
        syncTheme() {
          showAll = false;
          draw();
        }
      };
    }
    function setup() {
      const {body, signal} = show('炉边夜话 · AI 互动剧场');
      resumeRow(body);
      const form = el('form', '', 'story-setup');
      const presets = el('fieldset');
      presets.append(el('legend', '今夜想听怎样的故事？'));
      for (const [i, theme] of themes.entries()) {
        const label = el('label');
        const radio = el('input');
        radio.name = 'story-theme'; radio.type = 'radio'; radio.value = theme; radio.checked = i === 0;
        label.append(radio, el('span', theme)); presets.append(label);
      }
      const custom = el('input');
      custom.maxLength = 160; custom.placeholder = '或写下你自己的题目'; custom.setAttribute('aria-label', '自拟故事题目');
      const picker = el('details');
      const label = el('summary', '从我的 Journal 手记 / Memories 抽取灵感');
      const list = el('div', '', 'story-inspiration-list');
      const chosen = el('p', '', 'story-caption');
      const clear = button('取下摘录', () => {
        inspiration = null; chosen.textContent = ''; clear.hidden = true;
      });
      clear.hidden = true;
      let inspiration = null, loaded = false, pickerCtrl = null;
      const selectedTheme = () => form.elements['story-theme']?.value || themes[0];
      picker.append(label, list);
      presets.addEventListener('change', () => {
        pickerCtrl?.syncTheme();
      });
      picker.ontoggle = () => {
        if (!picker.open || loaded) return;
        loaded = true;
        inspirationList(list, signal, item => {
          inspiration = item; chosen.textContent = '灵感摘录 · ' + item.title;
          clear.hidden = false; picker.open = false; label.focus();
        }, { getTheme: selectedTheme, showAllInit: false }).then(ctrl => {
          pickerCtrl = ctrl;
        });
      };
      const submit = el('button', '展开第一幕', 'story-primary');
      submit.type = 'submit';
      form.append(presets, custom, picker, chosen, clear, submit);
      form.onsubmit = event => {
        event.preventDefault();
        const topic = custom.value.trim() || selectedTheme();
        start(() => books.startAI(topic, inspiration));
      };
      body.append(form);
    }
    function archiveAction(bookmark, parent, text) {
      const result = el('p', '', 'story-caption');
      result.setAttribute('role','status');
      const save = button(text, async () => {
        save.disabled = true;
        try {
          await services.archiveBookmark(bookmark);
          result.textContent = '已归档，可在 Journal 中阅读全文。';
          save.textContent = '已归档进 Journal';
        } catch {
          result.textContent = '手记尚未打开或暂时无法写入。书签已保留，可在打开 Journal 后重试。';
          save.disabled = false;
        }
      });
      parent.append(save, result);
    }
    function seal(parent, bookmark) {
      const card = el('article', '', 'story-seal');
      card.append(bookmarkMeta(bookmark), el('h3', bookmark.endingTitle),
        el('p', '《' + bookmark.title + '》'), el('blockquote', bookmark.quote));
      parent.append(card);
    }
    function spread(body) {
      const paper = el('div', '', 'story-spread');
      const left = el('article', '', 'story-leaf story-leaf-left');
      const right = el('article', '', 'story-leaf story-leaf-right');
      paper.append(left, right);
      body.append(paper);
      return {left, right, paper};
    }
    function preview(story) {
      pageTurn();
      const {body} = show(story.title, 'storybook');
      const {left, right} = spread(body);
      const front = el('div', '', 'story-frontispiece');
      front.append(cover(story), el('h3', story.title));
      left.append(front, el('p', story.description));
      const seals = el('ul', '', 'story-ending-seals');
      seals.setAttribute('aria-label', '结局收藏');
      for (const mark of endingSeals(story, books.listBookmarks())) {
        const item = el('li');
        item.append(el('strong', mark ? mark.endingTitle : '未启封结局'));
        if (mark) item.append(el('span', mark.quote));
        seals.append(item);
      }
      left.append(seals);
      right.classList.add('story-opening');
      const opening = story.chapters[0][0];
      right.append(el('small', '卷首 · ' + moods[opening.mood]), el('blockquote', opening.narration));
      const draft = books.loadSession();
      const matching = draft && !draft.parentId && draft.source === '典藏' && draft.storyId === story.id;
      const enter = button(matching ? '从折角继续' : '翻开第一幕', () => {
        pageTurn();
        if (matching) play(draft);
        else start(() => books.startOffline(story.id));
      }, 'story-wax-action');
      right.append(enter, button('放回书架', () => shelf(0, story.id), 'story-paper-link'));
    }
    function replay(bookmark) {
      pageTurn();
      const {body, signal} = show(bookmark.title, 'storybook');
      const {left, right, paper} = spread(body);
      const leaves = replayLeaves(bookmark);
      const total = Math.ceil(leaves.length / 2);
      let current = 0;
      let reading = false;
      const stopReading = () => {
        reading = false;
        if (typeof stopSpeak === 'function') stopSpeak();
        else window.RoseManorVoice?.stopSpeaking?.();
        readBtn.textContent = '朗读本页';
        readBtn.setAttribute('aria-pressed', 'false');
      };
      signal?.addEventListener?.('abort', stopReading, { once: true });
      const nav = el('nav', '', 'story-page-turns');
      nav.setAttribute('aria-label', '翻阅书页');
      const number = el('span');
      number.setAttribute('aria-live', 'polite');
      const previous = button('上一页', () => turn(-1));
      const next = button('下一页', () => turn(1));
      const readBtn = button('朗读本页', () => {
        if (reading) { stopReading(); return; }
        const textBlocks = [];
        for (const side of [0, 1]) {
          const leafPage = leaves[current * 2 + side];
          if (!leafPage) continue;
          if (leafPage.cover) {
            textBlocks.push([bookmark.title, bookmark.endingTitle, bookmark.quote].filter(Boolean).join('。'));
          } else if (Array.isArray(leafPage.parts)) {
            textBlocks.push(leafPage.parts.map(([, content]) => content).join(''));
          }
        }
        const text = textBlocks.join(' ').trim();
        if (!text) return;
        const speaker = typeof speakPage === 'function'
          ? speakPage
          : (t, opts) => window.RoseManorVoice?.speakText?.(t, { ...opts, scope: 'sanctuary', allowBrowserFallback: true });
        if (typeof speaker !== 'function') return;
        reading = true;
        readBtn.textContent = '停止朗读';
        readBtn.setAttribute('aria-pressed', 'true');
        Promise.resolve(speaker(text, {
          mood: bookmark.mood || 'neutral',
          signal,
          onSpeakingChange(on) {
            if (!on && reading) {
              reading = false;
              readBtn.textContent = '朗读本页';
              readBtn.setAttribute('aria-pressed', 'false');
            }
          }
        })).finally(() => {
          reading = false;
          readBtn.textContent = '朗读本页';
          readBtn.setAttribute('aria-pressed', 'false');
        });
      });
      readBtn.setAttribute('aria-pressed', 'false');
      nav.append(previous, number, readBtn, next);
      paper.append(nav);
      function draw() {
        for (const [side, leaf] of [left, right].entries()) {
          const page = leaves[current * 2 + side];
          leaf.replaceChildren();
          leaf.scrollTop = 0;
          if (!page) { leaf.append(el('p', '全卷终', 'story-colophon')); continue; }
          if (page.cover) {
            leaf.append(el('small', '藏书印记'), el('h3', bookmark.title), bookmarkMeta(bookmark),
              el('h4', bookmark.endingTitle), el('blockquote', bookmark.quote));
          } else {
            leaf.append(el('h4', '第 ' + page.act + ' 幕'));
            for (const [tag, content] of page.parts) leaf.append(el(tag, content));
          }
        }
        number.textContent = (current + 1) + ' / ' + total;
        previous.disabled = current === 0;
        next.disabled = current + 1 === total;
      }
      function turn(direction) {
        const destination = current + direction;
        if (destination < 0 || destination >= total) return;
        stopReading();
        current = destination;
        pageTurn();
        draw();
        if (next.disabled) previous.focus({preventScroll:true});
        if (previous.disabled) next.focus({preventScroll:true});
        paper.scrollIntoView({block:'nearest'});
      }
      draw();
      const row = actions(body);
      row.classList.add('story-reader-actions');
      row.append(button('续写番外', () => start(() => books.startEpilogue(bookmark))));
      archiveAction(bookmark, row, '一键归档进 Journal');
      row.append(button('放回书架', () => shelf(1, bookmark.id)));
    }
    function reward(bookmark, onReplayBranch = null) {
      const {body} = show('玫瑰故事书签');
      seal(body, bookmark);
      const row = actions(body);
      archiveAction(bookmark, row, '收藏并归档进 Journal');
      if (typeof onReplayBranch === 'function') row.append(button('重溯本卷其他分支', onReplayBranch));
      row.append(button('续写一幕番外', () => start(() => books.startEpilogue(bookmark))),
        button('收入书柜书签匣', () => shelf(1)));
    }
    function shelf(initial = 0, focusId = '') {
      const {body, signal} = show('玫瑰庄园典藏书卷', 'bookshelf');
      const bookmarks = books.listBookmarks();
      const draft = books.loadSession();
      const tabs = el('div', '', 'story-tabs'), panel = el('div');
      panel.id = 'story-library-panel'; panel.setAttribute('role','tabpanel');
      tabs.setAttribute('role','tablist'); tabs.setAttribute('aria-label','典藏书卷');

      function cabinet() {
        const stage = el('div', '', 'story-cabinet');
        if (draft) stage.append(button('折角续读 · 《' + draft.title + '》', () => play(draft), 'story-draft-ribbon'));
        const top = el('div', '', 'story-upper-shelf');
        for (const story of books.stories) {
          const count = endingSeals(story, bookmarks).filter(Boolean).length;
          const volume = button('', () => preview(story), 'story-volume');
          volume.id = 'story-volume-' + story.id;
          volume.setAttribute('aria-label', '《' + story.title + '》，已启封 ' + count + ' / 2 个结局');
          const binding = el('span', '', 'story-binding');
          binding.append(cover(story), el('small', count + '/2', 'story-wax-pip'));
          volume.append(binding, el('span', story.title, 'story-titleplate'));
          top.append(volume);
        }
        const ledge = el('div', '', 'story-lower-shelf');
        const slips = el('div', '', 'story-ribbon-box');
        if (bookmarks.length) {
          for (const mark of bookmarks.slice(0, 3)) {
            const slip = button(mark.endingTitle, () => replay(mark), 'story-ribbon-slip');
            slip.setAttribute('aria-label', '翻阅《' + mark.title + '》书签 · ' + mark.endingTitle);
            slips.append(slip);
          }
          if (bookmarks.length > 3) slips.append(button('翻阅全部书签', () => selectTab(1), 'story-all-marks'));
        } else {
          slips.append(el('p', '读完一卷，即可在这里收藏第一枚结局书签。', 'story-empty-plaque'));
        }
        const journal = button('', () => selectTab(2), 'story-journal-volume');
        journal.append(el('strong', '手记剧场'), el('span', 'Journal / Memories'));
        ledge.append(slips, journal);
        stage.append(top, ledge);
        return stage;
      }

      function switchTo(index) {
        [...tabs.children].forEach((tab,i) => {
          tab.tabIndex = i === index ? 0 : -1;
          tab.setAttribute('aria-selected', String(i === index));
        });
        panel.setAttribute('aria-labelledby', tabs.children[index].id);
        if (index === 0) { panel.replaceChildren(cabinet()); return; }
        const entries = el('div', '', 'story-shelf-index');
        panel.replaceChildren(entries);
        if (index === 1) {
          if (!bookmarks.length) entries.append(el('p', '读完一卷故事，就能把它的结局和你说过的话一起收在这里。'));
          for (const bookmark of bookmarks) {
            const entry = button('', () => replay(bookmark), 'story-list-entry');
            entry.id = 'story-volume-' + bookmark.id;
            entry.append(bookmarkMeta(bookmark), el('strong', bookmark.title + ' · ' + bookmark.endingTitle),
              el('span', bookmark.quote));
            entries.append(entry);
          }
        } else {
          entries.append(button('自拟故事题目', setup, 'story-index-compose'));
          inspirationList(entries, signal, item => start(() => books.startAI(item.title, item)), {
            showAllInit: true,
            showThemePills: true
          });
        }
      }
      function selectTab(index) {
        switchTo(index);
        tabs.children[index].focus({preventScroll:true});
      }
      for (const [i,title] of ['典藏书架','故事书签','手记剧场'].entries()) {
        const tab = button(title, () => selectTab(i));
        tab.id = 'story-tab-' + i; tab.setAttribute('role','tab'); tab.setAttribute('aria-controls',panel.id);
        tab.onkeydown = event => {
          const target = {ArrowLeft:(i + 2) % 3, ArrowRight:(i + 1) % 3, Home:0, End:2}[event.key];
          if (target === undefined) return;
          event.preventDefault(); selectTab(target);
        };
        tabs.append(tab);
      }
      body.append(tabs, panel);
      switchTo(initial);
      const focusTarget = focusId && document.getElementById('story-volume-' + focusId);
      (focusTarget || tabs.children[initial]).focus({preventScroll:true});
    }
    return {setup, shelf, reward};
  }
  window.RoseStoryLibrary = {create};
})();
