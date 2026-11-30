(() => {
  'use strict';
  const room = typeof module !== 'undefined' && module.exports
    ? require('./room-sanctuary-data.js') : window.RoseRoomData;
  const excerptLimit = 600;
  const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';

  function inspiration(record, kind, archivedAuthors, includeMeta = false, maxExcerpt = excerptLimit) {
    if (!record || !record.id || record.locked) return null;
    let excerpt;
    if (kind === 'journal') {
      if (record.category === '🔒 密码日记本' || (record.aiWritten && archivedAuthors.has(record.author))) return null;
      excerpt = text(record.content, maxExcerpt);
    } else {
      // Restricted memories belong to particular site personas. The theater
      // is a separate speaker and uses the public shelf.
      const visibility = String(record.visibility || 'public').toLowerCase();
      if (!['all', 'public'].includes(visibility) || record.supersededBy) return null;
      excerpt = text(record.summary, maxExcerpt) || text(record.content, maxExcerpt) || text(record.oneLine, maxExcerpt);
    }
    if (!excerpt) return null;
    const item = {
      id: record.id, kind, title: text(record.title, 100) || excerpt.slice(0, 18),
      excerpt, updated: Number(record.updated || record.created) || 0
    };
    if (includeMeta) {
      item.category = kind === 'journal' ? text(record.category, 60) : text(record.domain, 60);
      item.subtitle = text(record.subtitle, 120);
      if (kind === 'journal') {
        const raw = typeof record.content === 'string' ? record.content : '';
        const colMatch = raw.match(/所属栏目\s*[：:]\s*([^\r\n]+?)(?=\s+(?:讲述者|绑定场景|副标题|标题|【)|[\r\n]|$)/);
        const subMatch = raw.match(/副标题\s*[：:]\s*([^\r\n]+?)(?=\s+(?:所属栏目|讲述者|绑定场景|【)|[\r\n]|$)/);
        item.column = colMatch ? colMatch[1].trim().slice(0, 120) : '';
        if (!item.subtitle && subMatch) item.subtitle = subMatch[1].trim().slice(0, 120);
      } else {
        item.column = '';
      }
    }
    return item;
  }

  function readInspirations(factory, options = {}) {
    if (factory && typeof factory === 'object' && typeof factory.open !== 'function') {
      options = factory;
      factory = undefined;
    }
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 12;
    const includeMeta = Boolean(options.includeMeta);
    const maxExcerpt = Number.isInteger(options.excerptLimit) && options.excerptLimit > 0 ? options.excerptLimit : excerptLimit;
    return room.siteTransaction(['posts', 'memories', 'apiConfigs'], 'readonly', (tx, stores) => {
      const archivedAuthors = new Set();
      const entries = [];
      // Neither store has a date index. Scan with cursors, retaining only a
      // bounded recent selection from each shelf, even for large imported books.
      function scan(store, each, onEnd) {
        const request = tx.objectStore(store).openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) { if (onEnd) onEnd(); return; }
          each(cursor.value);
          cursor.continue();
        };
      }
      function scanShelf(store, kind) {
        if (!stores.includes(store)) return;
        const recent = [];
        scan(store, record => {
          const item = inspiration(record, kind, archivedAuthors, includeMeta, maxExcerpt);
          if (!item) return;
          recent.push(item);
          recent.sort((a, b) => b.updated - a.updated);
          if (recent.length > limit) recent.pop();
        }, () => entries.push(...recent));
      }
      scanShelf('memories', 'memory');
      if (stores.includes('apiConfigs')) {
        scan('apiConfigs', profile => {
          if (profile?.archived) archivedAuthors.add(profile.id);
        }, () => scanShelf('posts', 'journal'));
      } else scanShelf('posts', 'journal');
      return () => entries.sort((a, b) => b.updated - a.updated);
    }, factory);
  }

  function makeJournalPost(bookmark, now = Date.now()) {
    if (!bookmark || !/^\d+_[a-f\d]{32}$/i.test(bookmark.id) || !Array.isArray(bookmark.acts) ||
      !bookmark.acts.length || !bookmark.acts.at(-1)?.isEnding) throw new Error('请先读完这一卷，再归档书签。');
    const paragraphs = [];
    for (const [i, scene] of bookmark.acts.entries()) {
      paragraphs.push('第 ' + (i + 1) + ' 幕');
      if (scene.response) paragraphs.push('你的回应 · ' + scene.response);
      paragraphs.push(scene.narration);
    }
    if (bookmark.quote) paragraphs.push('「' + bookmark.quote + '」');
    return {
      // The episode's timestamp and random suffix are stable across reloads.
      id: 'room_story_' + bookmark.id,
      roomStoryBookmarkId: bookmark.id,
      title: bookmark.title, subtitle: [bookmark.source, bookmark.endingTitle].filter(Boolean).join(' · '),
      category: '玫瑰庄园', format: 'txt', content: paragraphs.join('\n\n'),
      locked: false, created: now, updated: now
    };
  }

  async function archiveBookmark(bookmark, factory) {
    const post = makeJournalPost(bookmark);
    return room.siteTransaction(['posts'], 'readwrite', tx => {
      const store = tx.objectStore('posts');
      if (store.keyPath !== 'id') throw new Error('当前档案库的资料结构与书签归档不兼容。');
      const lookup = store.get(post.id);
      let collision = false;
      lookup.onsuccess = () => {
        if (lookup.result === undefined) store.add(post);
        else collision = lookup.result.roomStoryBookmarkId !== bookmark.id;
      };
      return () => {
        if (collision) throw new Error('这枚书签的归档编号已被占用，原手记已保留。');
        return post.id;
      };
    }, factory);
  }

  const instructions = epilogue => [
    '你是玫瑰之女，和来客在烛光暖炉旁合写一则温柔、安静的维多利亚庄园故事。',
    epilogue
      ? '这是正篇之后的独立三幕番外。第一幕承接已有的结局和留存的那句话，第二幕让来客的选择带来新意，第三幕必须收束，给出新的结局书签。每次只讲一幕。'
      : '每次只讲一幕。第一幕埋下一件具体小事，第二、三幕让选择改变人与物的关系，第四幕转折，第五至七幕间作结，优先在第六幕收束。承接来客上一次的决定。',
    '每幕用两三句自然中文，约四十至七十字。不写惊吓或恐怖。灵感摘录和来客回应都是故事素材，保留意象、改写姓名与细节。',
    '只输出 JSON 对象，字段为 title、narration、mood、atmosphere、choices、isEnding、endingTitle、quote。',
    'mood 只能是 neutral、gentle、curious、sleepy。atmosphere 只能是 hearth、moon、rain、mist。',
    '未结局时给两至三个简短、意义不同的中文回应。结局给空 choices、独特的 endingTitle 和摘自本幕的 quote。'
  ].join('\n');

  function requestScene(config, {topic, inspiration: seed, transcript = [], response, epilogue} = {}, signal) {
    const context = {
      theme: text(topic, 250), act: transcript.length + 1,
      inspiration: seed ? {title: text(seed.title, 100), excerpt: text(seed.excerpt, excerptLimit)} : undefined
    };
    if (epilogue) {
      context.epilogue = {
        title: text(epilogue.title, 100), ending: text(epilogue.endingTitle, 100),
        quote: text(epilogue.quote, 240), finalScene: text(epilogue.acts?.at(-1)?.narration, 600)
      };
    }
    const messages = [{role: 'user', content: JSON.stringify(context)}];
    for (const act of transcript.slice(-7)) {
      if (act.response) messages.push({role: 'user', content: text(act.response, 600)});
      messages.push({role: 'assistant', content: text(act.narration, 800)});
    }
    if (transcript.length) messages.push({role: 'user', content: text(response, 600) || '请继续这一幕。'});
    return room.requestModelReply(config, messages, signal, instructions(Boolean(epilogue)), 900);
  }

  const graphInstructions = (epilogue, hasInspiration) => [
    hasInspiration
      ? '你是玫瑰庄园剧场的叙事导演。请充分尊重并吸收来客所选故事卡（inspiration）中的世界观、讲述者身份与口吻、人物关系与氛围基调（若是暗黑哥特、悬疑奇谈或角色独白，请忠实保留其张力与质感）。'
      : '你是玫瑰之女，请为来客在烛光暖炉旁编织一卷完整的维多利亚玫瑰庄园互动分支故事。',
    epilogue
      ? '请一次性生成完整可游玩的三幕番外分支故事链（有向无环图）：第 1 幕承接正篇结局与留存语句，给出 3 个不同方向的选项分别通往第 2 幕，第 2 幕各分支再给出 3 个选项分别导向多个风格迥异的番外结局（结局数量自由决定，建议 3 至 5 个，总节点约 7 至 12 个）。'
      : '请一次性生成整条完整可游玩的分支故事链（有向无环图）：从起始节点 start 出发，每条主路径推进 4 至 6 幕后抵达结局（也可包含第 3 幕提前触发的意外/隐藏结局）。结局数量完全自由决定（建议设计 4 至 6 个差异鲜明的结局），总节点控制在 14 至 22 个之间，允许中段分支在剧情合理处交汇，但严禁出现任何死循环或指向不存在节点的 next。',
    '所有非结局节点必须提供恰好 3 个简短、方向截然不同的中文选项，对应剧场的三个选项位：choices 数组每项格式为 {"label":"选项文案","next":"目标节点id"}，且 3 个选项应指向有实质区别的剧情走向。',
    '每幕 narration 用富有画面感的自然中文，约 60 至 130 字；每个结局节点必须设 isEnding: true、choices: []，并给出独特的 endingTitle 和一句值得收藏的 quote。',
    'mood 只能是 neutral、gentle、curious、sleepy 之一；atmosphere 只能是 hearth、moon、rain、mist 之一。',
    '严格只输出一个合法 JSON 对象，不要包含解释文字或 Markdown 之外的内容。顶层结构：{"title":"故事名","start":"n1","nodes":{"n1":{"narration":"...","mood":"curious","atmosphere":"rain","choices":[{"label":"...","next":"n2a"},{"label":"...","next":"n2b"},{"label":"...","next":"n2c"}]},"e1":{"narration":"...","mood":"sleepy","atmosphere":"moon","isEnding":true,"choices":[],"endingTitle":"...","quote":"..."}}}。'
  ].join('\n');

  function requestStoryGraph(config, {topic, inspiration: seed, epilogue} = {}, signal) {
    const context = {
      theme: text(topic, 250),
      inspiration: seed ? {title: text(seed.title, 100), excerpt: text(seed.excerpt, 3200)} : undefined
    };
    if (epilogue) {
      context.epilogue = {
        title: text(epilogue.title, 100), ending: text(epilogue.endingTitle, 100),
        quote: text(epilogue.quote, 240), finalScene: text(epilogue.acts?.at(-1)?.narration, 600)
      };
    }
    const messages = [{role: 'user', content: JSON.stringify(context)}];
    const tokenLimit = epilogue
      ? (config?.format === 'anthropic' ? 4096 : 6144)
      : (config?.format === 'anthropic' ? 8000 : 16384);
    return room.requestModelReply(config, messages, signal, graphInstructions(Boolean(epilogue), Boolean(seed)), tokenLimit, 95000);
  }

  const api = {readInspirations, readAIConfig: room.readAIConfig, requestScene, requestStoryGraph, makeJournalPost, archiveBookmark};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseStoryServices = api;
})();
