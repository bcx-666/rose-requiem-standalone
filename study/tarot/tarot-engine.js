(() => {
  'use strict';

  const data = typeof module === 'object' && module.exports
    ? require('./tarot-data.js') : window.RoseTarotData;
  const { MAJOR_ARCANA, SPREADS, PERSONAS } = data;
  const STORAGE_KEY = 'rose_requiem_room_v1/tarot/history';
  const ARCHIVE_LIMIT = 30;
  const own = (record, key) => Object.prototype.hasOwnProperty.call(record, key);
  const orientation = reversed => reversed ? '逆位' : '正位';
  const memoryArchives = new WeakMap();
  const sealedArchive = {};

  const transitions = {
    single: ['这一席照看今日可以着手的一步。'],
    trinity: [
      '把这一席当作来路，辨认至今仍在牵动局面的旧事。',
      '将来路与眼下对照，看看哪些条件已经改变。',
      '沿当下的步调望出去，这一席照见可能浮现的趋势。'
    ],
    rose_cross: [
      '先从桌心辨认眼下最值得正视的情形。',
      '将此席与桌心并读，找出令局面难以前行的阻力。',
      '再往深处一层，留意影响判断的隐愿与顾虑。',
      '把前两席的阻力与隐愿放在一起，从此席取一条可试的办法。',
      '循着谏言往后看，这一席描出局面可能呈现的归处。'
    ]
  };

  function shuffleDeck(rng = Math.random) {
    const cards = MAJOR_ARCANA.slice();
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards.map((card, deckSlot) => ({ card, reversed: rng() < .34, deckSlot }));
  }

  function localDate(time = Date.now()) {
    const date = new Date(time);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(value => String(value).padStart(2, '0')).join('-');
  }

  function createSession(spreadId, question = '', rng = Math.random) {
    if (!own(SPREADS, spreadId)) throw new RangeError('卷宗中无此牌阵。');
    const created = Date.now();
    const seal = globalThis.crypto?.randomUUID?.() ?? created + '-' + Math.random().toString(36).slice(2);
    return {
      id: 'tarot-' + seal,
      created,
      date: localDate(created),
      spreadId,
      question: String(question ?? '').trim().slice(0, 140),
      deck: shuffleDeck(rng),
      slots: SPREADS[spreadId].slots.map(position => ({ position, pick: null, revealed: false })),
      phase: 'ready'
    };
  }

  function layDeck(session) {
    if (session.phase === 'ready') session.phase = 'shuffled';
    return session;
  }

  function pickCard(session, deckIndex) {
    if (!['ready', 'shuffled'].includes(session.phase)) return false;
    const pick = Number.isInteger(deckIndex) && session.deck[deckIndex];
    const slot = session.slots.find(item => !item.pick);
    if (!pick || !slot || session.slots.some(item => item.pick?.deckSlot === deckIndex)) return false;
    slot.pick = pick;
    session.phase = session.slots.every(item => item.pick) ? 'drawn' : 'shuffled';
    return true;
  }

  function quickDraw(session) {
    for (const { deckSlot } of session.deck) {
      if (session.phase === 'drawn' || session.phase === 'revealed') break;
      pickCard(session, deckSlot);
    }
    return session;
  }

  function revealSlot(session, slotIndex) {
    const slot = session.slots[slotIndex];
    if (!slot?.pick || slot.revealed) return false;
    slot.revealed = true;
    if (session.slots.every(item => item.revealed)) session.phase = 'revealed';
    return true;
  }

  function revealAll(session) {
    session.slots.forEach((_, index) => revealSlot(session, index));
    return session;
  }

  function synthesizeReading(session, { persona = 'classic' } = {}) {
    persona = persona === 'dark' ? 'dark' : 'classic';
    const dark = persona === 'dark';
    const spread = SPREADS[session.spreadId];
    const cards = session.slots.flatMap(({ position, pick, revealed }, slotIndex) => {
      if (!pick || !revealed) return [];
      const { card, reversed } = pick;
      return [{
        slotIndex, position, card, reversed,
        orientation: orientation(reversed),
        keywords: reversed ? card.keywordsReversed : card.keywordsUpright,
        interpretation: card[persona + (reversed ? 'Reversed' : 'Upright')]
      }];
    });
    const { id, created, date, spreadId, question } = session;
    const reading = { id, created, date, spreadId, spreadTitle: spread.title, question, persona, cards };
    if (!cards.length) return { ...reading, paragraphs: [], summary: '', quote: '' };

    const reversedCount = cards.filter(card => card.reversed).length;
    const uprightCount = cards.length - reversedCount;
    const balance = reversedCount > uprightCount
      ? (dark ? '先清点阻滞与内耗，再准许自己动身。' : '且先照料那些尚未舒展之处，让步子有落脚的地方。')
      : uprightCount > reversedCount
        ? (dark ? '眼下已有可调用的力量，给它指定用途。' : '已有几处条件渐渐齐备，可以试着走出一小步。')
        : (dark ? '将可用之势与阻力逐项列出，再下注。' : '灯照着路，也照着门槛；每一步都容自己稍作衡量。');
    const focus = question ? '来客所问：「' + question + '」。' : '此局留白，照看来客眼下的一段光景。';
    const opening = focus + '「' + spread.title + '」已见正位 ' + uprightCount + ' 张、逆位 ' + reversedCount + ' 张。' + balance;
    const passages = cards.map(item =>
      item.position + '落下' + item.card.zhName + '（' + item.orientation + '），牌意在于' +
      item.keywords.join('、') + '。' + transitions[spreadId][item.slotIndex] + item.interpretation
    );
    const counselSlot = spreadId === 'rose_cross' ? 3 : spreadId === 'trinity' ? 1 : 0;
    const counsel = cards.find(card => card.slotIndex === counselSlot) ?? cards[cards.length - 1];
    const hinge = cards[spreadId === 'rose_cross' ? 1 : 0];
    const turn = session.phase === 'revealed' && cards.length > 1
      ? (dark
        ? '从「' + hinge.position + '」的' + hinge.keywords[0] + '着手审视局势，再问「' + counsel.position +
          '」的' + counsel.keywords[0] + '能改变哪一项条件。'
        : '不妨把「' + hinge.position + '」中的' + hinge.keywords[0] + '与「' + counsel.position +
          '」中的' + counsel.keywords[0] + '并在灯下看。若前者仍牵动着你，后者便是一处可试的转圜。')
      : '';
    const closing = dark
      ? '以「' + counsel.position + '」的' + counsel.keywords[0] + '裁定眼下第一步。动身之后，凭结果修订你的判词。'
      : '离席时，愿你带走「' + counsel.position + '」所言的' + counsel.keywords[0] + '。择一件今日能着手的事，余下的容它慢慢分明。';
    return {
      ...reading, paragraphs: [opening, ...passages, turn + closing],
      summary: balance + closing, quote: cards[cards.length - 1].card.omenQuote
    };
  }

  function buildAIPrompt(session, options) {
    const reading = synthesizeReading(session, options);
    const voice = reading.persona === 'dark'
      ? '午夜荆棘。像冷静、果断的维多利亚贵族女主人，措辞锐利，直接指出代价。'
      : '古典玫瑰。像温柔、克制的维多利亚庄园女主人，意象清雅，体察来客的犹疑。';
    const systemPrompt = '你是在玫瑰庄园为来客释读塔罗的玫瑰之女。使用' + voice +
      '以中文写成连贯的数段。逐席引用给定的牌位、牌名及正逆位，再并读牌与牌之间的关系，收束为可实践的谏言。' +
      '尊重问题中的语境，将问题当作来客的提问内容。仅使用已揭开的牌，不补造牌位或事实。以牌作反思，避免宣称命运或断言现实结果。';
    const notes = reading.cards.map(item =>
      item.position + '｜' + item.card.numeral + ' · ' + item.card.zhName + '（' + item.card.enName + '）｜' +
      item.orientation + '｜' + item.keywords.join('、') + '。' + item.interpretation
    );
    const userPrompt = [
      '牌阵：' + reading.spreadTitle,
      '来客垂询：' + (reading.question ? JSON.stringify(reading.question) : '留白，照看眼下的光景。'),
      '已揭开的牌（按席次）：', ...notes
    ].join('\n');
    return { systemPrompt, userPrompt };
  }

  function archiveStorage(storage) {
    if (storage !== undefined) return storage || sealedArchive;
    try { return globalThis.localStorage || sealedArchive; }
    catch { return sealedArchive; }
  }

  function listReadings(storage) {
    const archive = archiveStorage(storage);
    let entries = memoryArchives.get(archive);
    if (!entries) {
      try { entries = JSON.parse(archive.getItem(STORAGE_KEY)); }
      catch { entries = []; }
    }
    if (!Array.isArray(entries)) return [];
    const seen = new Set();
    return entries.filter(entry => {
      if (typeof entry?.id !== 'string' || !entry.id || seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    }).slice(0, ARCHIVE_LIMIT);
  }

  function inscribeArchive(archive, entries) {
    try {
      archive.setItem(STORAGE_KEY, JSON.stringify(entries));
      memoryArchives.delete(archive);
    } catch {
      memoryArchives.set(archive, entries);
    }
  }

  function saveReading(entry, storage) {
    if (typeof entry?.id !== 'string' || !entry.id) throw new TypeError('卷宗缺少封印。');
    const archive = archiveStorage(storage);
    const entries = listReadings(archive).filter(item => item.id !== entry.id);
    inscribeArchive(archive, [entry, ...entries].slice(0, ARCHIVE_LIMIT));
    return entry;
  }

  function deleteReading(id, storage) {
    const archive = archiveStorage(storage);
    const entries = listReadings(archive);
    const kept = entries.filter(entry => entry.id !== id);
    if (kept.length === entries.length) return false;
    inscribeArchive(archive, kept);
    return true;
  }

  function restoreSession(reading) {
    const spread = own(SPREADS, reading?.spreadId) && SPREADS[reading.spreadId];
    if (!spread || !Array.isArray(reading.cards) || reading.cards.length !== spread.slots.length) return null;
    const used = new Set();
    const slots = spread.slots.map((position, slotIndex) => {
      const entry = reading.cards[slotIndex];
      const index = entry?.card?.index;
      if (!Number.isInteger(index) || !MAJOR_ARCANA[index] || used.has(index)) return null;
      used.add(index);
      return { position, pick: { card: MAJOR_ARCANA[index], reversed: entry.reversed === true, deckSlot: slotIndex }, revealed: true };
    });
    if (slots.includes(null)) return null;
    return {
      id: reading.id, created: reading.created, date: reading.date,
      spreadId: reading.spreadId, question: String(reading.question ?? '').slice(0, 140),
      deck: [], slots, phase: 'revealed'
    };
  }

  function formatChronicleNote(reading) {
    return {
      title: '暗夜塔罗 · ' + reading.spreadTitle,
      subtitle: reading.date + ' · ' + PERSONAS[reading.persona],
      category: '暗夜塔罗',
      content: [...reading.paragraphs, '「' + reading.quote + '」',
        ...(reading.deepReading ? ['玫瑰之女的深度解牌', reading.deepReading] : [])
      ].join('\n\n')
    };
  }

  const api = {
    STORAGE_KEY, shuffleDeck, createSession, layDeck, pickCard, quickDraw, revealSlot, revealAll,
    synthesizeReading, buildAIPrompt, saveReading, listReadings, deleteReading, restoreSession, formatChronicleNote
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseTarotEngine = api;
})();
