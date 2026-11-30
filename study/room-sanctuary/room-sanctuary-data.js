(function () {
  'use strict';

  const STORAGE_KEY = 'rose_requiem_room_v1';
  const fortunes = [
    ['铜壶初沸', '玫瑰花苞 · 等候', '铜壶响过第三声，第一片花瓣才肯在水里舒展。', '愿你也有慢慢来的余地。'],
    ['窗边一枝', '白蔷薇 · 来信', '雨水顺着细茎落下，替未寄出的信轻轻封了口。', '愿你的心意抵达恰好的人。'],
    ['月下补衣', '银叶菊 · 珍惜', '昨夜掉的那枚扣子，今晨在针线篮里亮了一下。', '愿心爱的旧物陪你久一些。'],
    ['雨停以前', '粉蔷薇 · 安坐', '园丁把长凳擦干一半，留给第一个来看雨的人。', '愿你随时找得到落座的地方。'],
    ['廊灯', '琥珀玫瑰 · 归家', '夜深了，长廊尽头的灯还把门槛照得暖黄。', '愿你的归途总有人记得。'],
    ['小银匙', '茶香月季 · 款待', '两柄银匙靠在一起，糖罐边又多添了一只杯子。', '愿寻常的午后也有好客人。'],
    ['翻到春天', '干燥玫瑰 · 重逢', '翻开旧书，去年压下的春天恰好停在指间。', '愿你与想念的事物再见一面。'],
    ['园门半开', '藤本月季 · 初行', '花藤绕过门闩，给出门的人让开了一条小径。', '愿第一步轻盈。'],
    ['蓝玻璃', '矢车菊 · 明净', '一缕晨光穿过蓝玻璃，白桌布上便有了一方湖。', '愿你今天看见一件新鲜的小事。'],
    ['南墙向暖', '杏色月季 · 歇息', '猫把身子挪了半寸，又睡进移动的日光里。', '愿温暖追得上你的脚步。'],
    ['信封上的叶', '迷迭香 · 惦念', '远方的友人没有写天气，只夹来一枚潮湿的叶。', '愿细小的问候落进你手心。'],
    ['迟开的花', '晚香玉 · 从容', '别人已经收起花剪，墙边那一朵才把香气放出来。', '愿你喜欢自己的时辰。'],
    ['半卷曲谱', '绛红玫瑰 · 余韵', '琴盖轻轻合上，窗沿的雨替空白小节续了一拍。', '愿停顿之中也留有音乐。'],
    ['织毯的金线', '金盏花 · 微光', '灯芯一偏，深色花毯里藏着的金线忽然亮了。', '愿今日有人留意你的用心。'],
    ['梨与桂皮', '奶油色玫瑰 · 丰足', '梨在炉边煮软，小厨房的香气一直走到楼梯上。', '愿好滋味替你留住这个黄昏。'],
    ['露水手札', '晨露蔷薇 · 新页', '昨夜的露沿着新叶滚过，没在柔软的叶面留下字迹。', '愿今天这一页任你书写。'],
    ['窗台换水', '丁香 · 经意', '换一瓶清水，低下去的花颈又慢慢直了起来。', '愿你给自己同样细心的照料。'],
    ['旧钟报时', '紫罗兰 · 守约', '钟匠修好了铜簧，整座房子又听见熟悉的一声。', '愿悬着的心有个安稳的回音。'],
    ['雨靴一双', '黄蔷薇 · 出游', '阶前的浅水映着云，只消一双雨靴就能渡过。', '愿小小的兴致带你出门。'],
    ['面包掰开时', '麦穗 · 分享', '面包掰开的瞬间，两个人同时闻见了麦田。', '愿你有人一同分享热气。'],
    ['烛剪', '橙色玫瑰 · 清朗', '剪去灯芯的一小截，书上的字便明亮起来。', '愿你手边的难事明朗一点。'],
    ['枕边的香囊', '薰衣草 · 安眠', '洗过的枕套有日晒的气息，香囊安静地卧在一角。', '愿好梦比钟摆先来。'],
    ['池中倒影', '睡莲 · 自在', '水纹把塔尖轻轻摇弯，岸上的钟楼仍旧从容。', '愿偶然的波动过后，你依旧自在。'],
    ['花剪系带', '桃色月季 · 合手', '园丁在剪柄上绕了细麻绳，明天握住它时就不会硌手。', '愿你为明天留下一点体贴。'],
    ['晚餐铃', '洋甘菊 · 安慰', '餐室的铃声响起，雨衣便可以暂时留在门外。', '愿你安心吃一顿热饭。'],
    ['拾到羽毛', '雏菊 · 轻盈', '林荫小路上，一根轻羽刚好落进摊开的笔记本。', '愿意外的礼物来得轻巧。'],
    ['陶杯缺口', '素心玫瑰 · 长情', '缺了小口的杯子搬上窗台，如今养着两枝水仙。', '愿旧日的好物遇见新的春天。'],
    ['修枝时刻', '野蔷薇 · 生长', '老枝把一寸阳光让开，底下的新芽便有了颜色。', '愿你在自己的位置舒展。'],
    ['松木匣', '松枝 · 久藏', '打开铜扣，匣底还卧着冬天寄来的那点松香。', '愿你想念时总有一物可寻。'],
    ['钟楼上的鸽子', '鸽灰玫瑰 · 信任', '钟声散尽，鸽子又把脚掌收回暖热的羽毛里。', '愿你的四周足够安静。'],
    ['拂晓的门垫', '淡金玫瑰 · 盼望', '鞋底的水痕已干，晨光刚把门垫镶了一道细边。', '愿开门时有一桩好事等你。']
  ].map(([title, emblem, text, blessing]) => ({ title, emblem, text, blessing }));

  function localDate(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return date.getFullYear() + '-' + month + '-' + day;
  }

  function dailyFortune(date = new Date()) {
    // Consecutive local calendar dates get distinct cards, including across DST changes.
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const index = ((day % fortunes.length) + fortunes.length) % fortunes.length;
    return { date: localDate(date), ...fortunes[index] };
  }

  // Each day has its own key so independent tabs can collect cards without overwriting each other.
  const memory = new Map();
  const cardPrefix = STORAGE_KEY + '/fortune/';
  function defaultStorage() {
    try { return globalThis.localStorage; } catch { return null; }
  }

  function drawFortune(date = new Date(), storage = defaultStorage()) {
    const card = dailyFortune(date);
    const key = cardPrefix + card.date;
    try {
      const stored = storage?.getItem(key);
      const existing = fortunes.find(f => f.title === stored);
      if (existing) return { date: card.date, ...existing };
      if (storage) {
        storage.setItem(key, card.title);
        memory.delete(key);
      } else memory.set(key, card.title);
    } catch { memory.set(key, card.title); }
    return card;
  }

  function listFortunes(storage = defaultStorage()) {
    const entries = new Map(memory);
    try {
      for (let i = 0; storage && i < storage.length; i++) {
        const key = storage.key(i);
        if (key?.startsWith(cardPrefix)) entries.set(key, storage.getItem(key));
      }
    } catch { /* The in-memory collection remains available. */ }
    const cards = [];
    for (const [key, title] of entries) {
      const date = key.slice(cardPrefix.length);
      const card = fortunes.find(f => f.title === title);
      if (card && /^\d{4}-\d{2}-\d{2}$/.test(date)) cards.push({ date, ...card });
    }
    return cards.sort((a, b) => b.date.localeCompare(a.date));
  }

  function visitWardrobe(storage = defaultStorage()) {
    const key = STORAGE_KEY + '/wardrobe';
    try {
      if (storage && storage.getItem(key) === null) storage.setItem(key, JSON.stringify({ equipped: null, outfits: [] }));
    } catch { /* Furniture stays usable with private browsing restrictions. */ }
  }

  // Keep a failed write usable for the lifetime of its own storage session.
  const furnitureDrafts = new WeakMap();
  const privateFurniture = new Map();
  function readFurniture(slot, storage) {
    if (!storage) return privateFurniture.get(slot);
    const pending = furnitureDrafts.get(storage);
    if (pending?.has(slot)) return pending.get(slot);
    try { return JSON.parse(storage.getItem(STORAGE_KEY + '/' + slot)); }
    catch { return null; }
  }
  function saveFurniture(slot, value, storage) {
    if (!storage) privateFurniture.set(slot, value);
    else {
      try {
        storage.setItem(STORAGE_KEY + '/' + slot, JSON.stringify(value));
        furnitureDrafts.get(storage)?.delete(slot);
      } catch {
        if (!furnitureDrafts.has(storage)) furnitureDrafts.set(storage, new Map());
        furnitureDrafts.get(storage).set(slot, value);
      }
    }
    return value;
  }

  const scents = ['damask', 'white_rose', 'cedar', 'tuberose'];
  const mirrorMoods = ['neutral', 'gentle', 'curious', 'sleepy'];
  function readVanity(storage = defaultStorage()) {
    const record = readFurniture('vanity', storage);
    return {
      scent: scents.includes(record?.scent) ? record.scent : null,
      mood: mirrorMoods.includes(record?.mood) ? record.mood : 'neutral'
    };
  }
  function choosePerfume(scent, storage = defaultStorage()) {
    const state = readVanity(storage);
    if (scents.includes(scent)) return saveFurniture('vanity', {...state, scent}, storage);
    return state;
  }
  function turnHandMirror(storage = defaultStorage()) {
    const state = readVanity(storage);
    const mood = mirrorMoods[(mirrorMoods.indexOf(state.mood) + 1) % mirrorMoods.length];
    return saveFurniture('vanity', {...state, mood}, storage);
  }

  const garments = ['crimson_cape', 'lace_shawl', 'midnight_thorn'];
  const accessories = ['rose_brooch', 'brass_lantern'];
  const isDarkGarment = value => value === 'midnight_thorn';
  function readWardrobe(storage = defaultStorage()) {
    const record = readFurniture('wardrobe', storage);
    return {
      equipped: typeof record?.equipped === 'string' ? record.equipped : null,
      outfits: Array.isArray(record?.outfits) ? [...record.outfits] : [],
      accessories: Array.isArray(record?.accessories) ? [...new Set(record.accessories)] : []
    };
  }
  function equipWardrobeItem(id, storage = defaultStorage()) {
    const state = readWardrobe(storage);
    if (garments.includes(id)) {
      state.equipped = state.equipped === id ? null : id;
      if (!state.outfits.includes(id)) state.outfits.push(id);
    } else if (accessories.includes(id)) {
      if (state.accessories.includes(id)) state.accessories = state.accessories.filter(item => item !== id);
      else state.accessories.push(id);
    } else return state;
    return saveFurniture('wardrobe', state, storage);
  }

  function rainLine(date = new Date()) {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return '早。你看，细雨把玫瑰洗得这样亮。趁茶还没有沏好，我们靠着窗听一会儿吧。';
    if (hour >= 12 && hour < 17) return '午后的雨落得疏，连叶尖接住水珠的声音也听得见。窗边这把椅子留给你。';
    if (hour >= 17 && hour < 21) return '暮色已经漫过花丛了。你听，檐下的雨声里，偶尔还夹着一只归鸟的叫声。';
    return '花园的灯一盏盏熄了。这一窗夜雨还醒着，我陪你听它落慢一些。';
  }

  function darkRainLine(date = new Date()) {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return '天亮得太吵。想看雨就站远些，别把寒气带到窗帘边。';
    if (hour >= 12 && hour < 17) return '午后的雨总是不痛不痒。你若只为了听这点水声而来，大可不必多坐。';
    if (hour >= 17 && hour < 21) return '天色沉下去了，这间屋子才勉强顺眼。站好，听雨的时候别出声。';
    return '外面的灯早熄透了。夜深到这种地步，还能坐在这里的，本来就只有你和我。';
  }

  class SleepTimer {
    constructor() { this.exit(); }
    enter() { this.active = true; this.deadline = null; }
    exit() { this.active = false; this.deadline = null; }
    start(minutes, now = Date.now()) {
      if (!this.active || ![15, 30, 45].includes(minutes)) return false;
      this.deadline = now + minutes * 60000;
      return true;
    }
    remaining(now = Date.now()) {
      return this.deadline === null ? null : Math.max(0, Math.ceil((this.deadline - now) / 1000));
    }
    finishIfDue(now = Date.now()) {
      if (this.remaining(now) !== 0) return false;
      this.exit();
      return true;
    }
  }

  const pairings = [
    { id: 'damask', label: '大马士革玫瑰红茶配覆盆子马卡龙', reaction: '先尝一口茶吧。花香还在舌尖的时候，覆盆子那一点酸最动人。碎屑落在碟子里也好看。' },
    { id: 'earl', label: '佛手柑伯爵茶配黑醋栗司康', reaction: '这块司康我替你掰开了。趁切面还冒着热气抹一点奶油，佛手柑的清香正好解甜。' },
    { id: 'pear', label: '桂皮烤梨配轻焙乌龙', reaction: '我总喜欢先喝一小口烤梨的汁，再用乌龙茶暖手。炉边最好的座位归你。' }
  ];

  const teas = [
    {id:'damask', label:'大马士革玫瑰红茶', image:'tea_cup_damask.webp'},
    {id:'earl', label:'佛手柑伯爵茶', image:'tea_cup_earl.webp'},
    {id:'oolong', label:'轻焙乌龙', image:'tea_cup_oolong.webp'}
  ];
  const desserts = [
    {id:'macaron', label:'覆盆子马卡龙', image:'tea_dessert_macaron.webp'},
    {id:'scone', label:'黑醋栗司康', image:'tea_dessert_scone.webp'},
    {id:'pear', label:'桂皮烤梨', image:'tea_dessert_pear.webp'}
  ];
  const tastingNotes = [
    [pairings[0].reaction, '黑醋栗的果酱里竟也有一点花香。把司康掰开，我给你斟上这杯玫瑰红茶。', '桂皮和玫瑰一起冒着热气。我把梨切得薄些，这样连茶里的花瓣也尝得出来。'],
    ['覆盆子壳咬开来脆脆的。再抿一口伯爵茶，舌尖那一点柑橘香会留好一会儿。', pairings[1].reaction, '梨汁里碰上一点佛手柑，闻起来像剥开了一个冬天的橘子。银匙在你手边。'],
    ['乌龙茶清清的，刚好尝得出马卡龙心里那点果酸。最完整的这一枚留给你。', '我喜欢这样慢慢嚼一小口司康。轻焙乌龙的回甘，会把奶油里的醇香带回来。', pairings[2].reaction]
  ];

  function teaPairing(teaId, dessertId) {
    const tea = teas.findIndex(item => item.id === teaId);
    const dessert = desserts.findIndex(item => item.id === dessertId);
    if (tea < 0 || dessert < 0) return null;
    return {label: teas[tea].label + '配' + desserts[dessert].label, reaction: tastingNotes[tea][dessert]};
  }

  const teaKey = STORAGE_KEY + '/tea/history';
  const unwrittenTea = new WeakMap();
  function cleanTeaState(state) {
    const tea = teas.find(item => item.id === state?.tea)?.id || 'damask';
    const dessert = desserts.find(item => item.id === state?.dessert)?.id || 'macaron';
    const history = Array.isArray(state?.history) ? state.history.filter(m =>
      ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string' && m.content.trim()
    ).slice(-40).map(m => ({
      role: m.role, content: m.content.slice(0, 4000),
      ...(m.role === 'user' && m.retry === true ? {retry: true} : {})
    })) : [];
    return {tea, dessert, seated: Boolean(state?.seated && history.length), history};
  }

  function loadTeaState(storage = defaultStorage()) {
    if (storage && unwrittenTea.has(storage)) return cleanTeaState(unwrittenTea.get(storage));
    try {
      if (storage) return cleanTeaState(JSON.parse(storage.getItem(teaKey)));
    } catch { /* Keep a usable table when storage is unavailable. */ }
    return cleanTeaState(memory.get(teaKey));
  }

  function saveTeaState(state, storage = defaultStorage()) {
    const saved = cleanTeaState(state);
    memory.set(teaKey, saved);
    if (storage) {
      try {
        storage.setItem(teaKey, JSON.stringify(saved));
        unwrittenTea.delete(storage);
      } catch { unwrittenTea.set(storage, saved); }
    }
  }

  const teaTopics = [
    { id: 'rain', label: '雨夜心事' }, { id: 'study', label: '书房随笔' },
    { id: 'rest', label: '今天有点累' }, { id: 'manor', label: '庄园旧闻' }
  ];
  // Each topic branches twice before returning to the tea table.
  const conversations = {
    rain: ['雨落在玻璃上跟落在石阶上，是两种完全不同的声音。像有些话，换个地方才说得出口。今晚你想坐近窗一点吗？', ['rainWindow', '想听清雨声'], ['rainFire', '想坐在你旁边']],
    rainWindow: ['来，把椅子往这里挪半步。有一颗雨珠已经走过了半扇窗。你猜它会往哪里去？', ['rainLeaf', '落进花丛'], ['rainSill', '停在窗台']],
    rainLeaf: ['那就替它挑一片宽叶子。明早推窗，说不定还能看见叶尖悬着的一点亮。'],
    rainSill: ['窗台很平，正容得下一滴雨歇脚。我把杯子也放在这里，陪它一会儿。'],
    rainFire: ['当然。毯子分给你一半。心事今晚肯开口，我就听着；它若还裹着外套，也可以只来烤烤火。', ['rainSit', '就这样坐一会儿'], ['rainNote', '想把心事写下来']],
    rainSit: ['好。我替你把茶续上。听，壁炉里那小块木头翻了个身。'],
    rainNote: ['这儿有张没划横线的信纸。写几个字就折起来，等你自己想读的时候再打开。'],
    study: ['整理书架时，我找到一本只写了三页的手札。第一页记天气，第二页画了一只歪歪的梨。你会留什么在第三页？', ['studyDraw', '画桌上的茶杯'], ['studyWords', '抄下一句话']],
    studyDraw: ['那我帮你把杯耳转过去。杯壁上映着火光，倒像已经替你上了第一笔颜色。', ['studyGold', '留住这一点金色'], ['studyLine', '只画一道轮廓']],
    studyGold: ['待会儿我去找金色铅笔。以后哪天翻到这一页，你就能认出我们今晚坐过的地方。'],
    studyLine: ['一圈线也装得下一杯茶。记得给边沿留个小缺口，那里正冒着热气。'],
    studyWords: ['我很喜欢祖母写在扉页上的一句话：“灯在手边，就再读一页。”你想用哪种墨水？', ['studyBlue', '雨后的蓝墨水'], ['studyBrown', '暖棕的胡桃墨水']],
    studyBlue: ['蓝墨水刚落下时颜色极深，干了才透出水色。我替你把这一页摊开晾着。'],
    studyBrown: ['胡桃墨和旧纸很相称。等字迹干透，今天的话看起来便像早已在这里等你。'],
    rest: ['那就先把手里的东西放到小桌上。我把靠垫拍松了。你想要一杯热的，还是先闭会儿眼？', ['restCup', '捧一杯热茶'], ['restQuiet', '安静地靠一会儿']],
    restCup: ['杯子盛了七分满，刚好能用两只手捧住。今天若只留下一件值得记住的小事，你想到什么？', ['restTaste', '这口茶的味道'], ['restVisit', '今晚有人留灯']],
    restTaste: ['那我们就记这一口。有一点果皮的微苦，过一会儿又回甘了。'],
    restVisit: ['我也记这一盏灯。它照着两只杯子，总比只照着一只好看些。'],
    restQuiet: ['好。毯子垂到膝头就够了，我坐在旁边看书。翻纸声若太响，你就碰一下我的袖口。', ['restPage', '喜欢听翻书声'], ['restLamp', '把灯调暗一点']],
    restPage: ['那我慢些翻。下一章很长，够我们把这杯茶从热坐到温。'],
    restLamp: ['现在呢？我只留一圈能看清杯沿的光。余下的夜色，就让它软软地落在椅背上。'],
    manor: ['你注意过走廊尽头那枚黄铜铃吗？这里的旧物都有点来历。茶还热着，想听铃的故事，还是听花房的？', ['manorBell', '那枚黄铜铃'], ['manorGlass', '旧时的花房']],
    manorBell: ['以前厨娘只在苹果派出炉时摇它。有一回铃绳断了，大家竟闻着香气准时聚齐。', ['manorPie', '后来派够分吗'], ['manorCord', '铃绳后来补好了吗']],
    manorPie: ['刚巧剩下一角。厨娘把它切成许多细条，连赶马车的小伙子也吃到了肉桂味的边。'],
    manorCord: ['补好了，用的是花房剩下的红丝带。铃身暗了许多，那条丝带倒换过好几回。'],
    manorGlass: ['西边那块玻璃有些歪，日落时会把红花照到白墙上。早些年园丁就借着这道花影休息。', ['manorBench', '他坐在哪里'], ['manorRose', '那株花还在吗']],
    manorBench: ['门边的小木凳上。凳面凹了一点，恰好能搁一把修枝剪和一块刚切开的苹果。'],
    manorRose: ['在。去冬给它培了新土，今年又爬高了一扇窗。等雨停了，我们一起去认认它。']
  };

  function teaTurn(id) {
    const [text, ...branches] = Object.hasOwn(conversations, id) ? conversations[id] : conversations.rain;
    return { text, choices: branches.map(([id, label]) => ({ id, label })) };
  }

  const darkTastingNotes = [
    ['茶已斟好。花香太浓，覆盆子又太甜——你若吃得惯，便自己动手。', '黑醋栗配红茶，算勉强压住了腻味。别等它凉透才碰杯。', '桂皮与烤梨太暖了。趁热喝完，免得桌上一直飘着这种讨好人的气味。'],
    ['伯爵茶的苦底还算利落。至于马卡龙，留给喜欢甜言蜜语的人吧。', '司康已经摆在眼前。怎么吃是你的事，我只负责看你坐端正。', '佛手柑冷下来以后更好闻。银匙就在右手边，不需要我递给你。'],
    ['轻焙乌龙够清淡，不至于喧宾夺主。坐下，别让杯沿碰出多余的响动。', '司康的碎屑别掉在桌布上。茶我只泡这一壶，喝完便算。', '烤梨的热气散得很快。就像多数人的耐心——趁现在，说你的来意。']
  ];
  function darkTeaPairing(teaId, dessertId) {
    const tea = teas.findIndex(item => item.id === teaId);
    const dessert = desserts.findIndex(item => item.id === dessertId);
    if (tea < 0 || dessert < 0) return null;
    return {label: teas[tea].label + '配' + desserts[dessert].label, reaction: darkTastingNotes[tea][dessert]};
  }
  const darkConversations = {
    rain: ['玻璃隔着雨，才显得夜够安静。你特意挑这种时候来坐，是真有话要说，还是只是想让我看着你？', ['rainWindow', '想听清雨声'], ['rainFire', '想坐在你旁边']],
    rainWindow: ['那就退后半步站着看。雨珠滑落从来没有犹豫，比人干脆得多。你盯着哪一滴？', ['rainLeaf', '落进花丛'], ['rainSill', '停在窗台']],
    rainLeaf: ['落进花丛便被泥土吞掉。短暂的亮光，本就不值得多看第二眼。'],
    rainSill: ['停在窗台也迟早风干。你若偏爱这种无意义的停留，我不拦你。'],
    rainFire: ['准你坐近一尺。但记住分寸——这件礼装上的荆棘，不会替你收起锋芒。', ['rainSit', '就这样坐一会儿'], ['rainNote', '想把心事写下来']],
    rainSit: ['那就别出声。你能安静下来，倒比说那些无用的寒暄顺耳得多。'],
    rainNote: ['写吧。落笔之后就别想收回，我会一字不漏地替你记着。'],
    study: ['旧手札只写了三页，前两页全是废话。若把笔交到你手里，你敢在第三页留什么？', ['studyDraw', '画桌上的茶杯'], ['studyWords', '抄下一句话']],
    studyDraw: ['画吧。手别抖——若连一只静止的茶杯都描不稳，就别提留住别的。', ['studyGold', '留住这一点金色'], ['studyLine', '只画一道轮廓']],
    studyGold: ['金色太容易褪色。不过既然是你坚持，这一页我姑且留着。'],
    studyLine: ['干脆利落。只留轮廓，倒还算有几分清醒。'],
    studyWords: ['既然要落字，就挑一句配得上这间屋子的。选你的墨水。', ['studyBlue', '雨后的蓝墨水'], ['studyBrown', '暖棕的胡桃墨水']],
    studyBlue: ['冷蓝墨水干透后像霜。这倒终于合了我的眼缘。'],
    studyBrown: ['太旧，也太软。不过写完就折起来吧，别摊在灯下碍眼。'],
    rest: ['累了就别硬撑着摆出体面模样。把东西放下，选一个——别让我替你做决定。', ['restCup', '捧一杯热茶'], ['restQuiet', '安静地靠一会儿']],
    restCup: ['喝下去，暖意能让你脑子清醒些。今天这么多事，只准挑一件说出口。', ['restTaste', '这口茶的味道'], ['restVisit', '今晚有人留灯']],
    restTaste: ['微苦之后才有回甘。记住这种克制，别总贪图廉价的甜。'],
    restVisit: ['灯不是白留的。既然走进来了，今夜的时间就归我支配。'],
    restQuiet: ['闭眼吧。我不会走开，也别指望我放轻翻书的声音迁就你。', ['restPage', '喜欢听翻书声'], ['restLamp', '把灯调暗一点']],
    restPage: ['算你识趣。听着纸页声把呼吸放慢，别乱动。'],
    restLamp: ['调暗了。黑暗里一切都会老实下来——包括你。'],
    manor: ['旧物能留到今天，靠的从来不是温柔，而是足够坚硬。你好奇哪一样？', ['manorBell', '那枚黄铜铃'], ['manorGlass', '旧时的花房']],
    manorBell: ['从前摇铃是为了召集仆从。铃绳断了以后，规矩照样没人敢破。', ['manorPie', '后来派够分吗'], ['manorCord', '铃绳后来补好了吗']],
    manorPie: ['规矩之下，轮不到谁抱怨够不够分。只看谁站对了位置。'],
    manorCord: ['换成了更结实的黑丝带。柔软的东西，从来撑不住重量。'],
    manorGlass: ['西侧花房的玻璃早裂了一道纹。月光漏进去的时候，蓝玫瑰才开得最锋利。', ['manorBench', '他坐在哪里'], ['manorRose', '那株花还在吗']],
    manorBench: ['门边的石凳。冷硬得很，正适合清醒头脑。'],
    manorRose: ['当然还在。移进了最冷的角落，没有我的允许，谁也剪不走一枝。']
  };
  function darkTeaTurn(id) {
    const [text, ...branches] = Object.hasOwn(darkConversations, id) ? darkConversations[id] : darkConversations.rain;
    return { text, choices: branches.map(([id, label]) => ({ id, label })) };
  }
  const darkTeaPrompt = '你是玫瑰庄园「冷月荆棘礼装」形态下的暗夜玫瑰之女。你的气质极寒、孤高、充满暗黑支配感与居高临下的从容威压：言辞简短锐利、惜字如金、克制而冷漠，绝不主动讨好、绝不撒娇卖萌、绝不使用轻浮的安慰或廉价情绪词。你习惯以从容掌控局面的姿态俯视与审视访客，偶尔话里带刺，却始终保持贵族式的优雅与冰冷笃定。用中文回复，控制在2到3句之内，自然贴合当下茶点与雨夜私房氛围。';

  const DB_NAME = 'RoseRequiemDB';
  const DB_VERSION = 1;
  const DB_STORES = ['apiConfigs', 'posts', 'memories'];

  function createRecordId(prefix = 'rec') {
    const bytes = new Uint8Array(8);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}_${Date.now()}_${hex}`;
  }

  function detectProviderFormat(endpoint, provider) {
    let pathname = '';
    try { pathname = new URL(endpoint).pathname; } catch { pathname = ''; }
    if (provider === 'anthropic' || /\/messages\/?$/.test(pathname)) return 'anthropic';
    if (provider === 'gemini' || provider === 'aistudio' || /generateContent/i.test(endpoint)) return 'gemini';
    if (/\/responses\/?$/.test(pathname)) return 'responses';
    return 'openai';
  }

  function parseAIConfig(profiles = [], legacy) {
    const records = profiles.length ? [...profiles].sort((a, b) =>
      a?.sortOrder != null && b?.sortOrder != null ? a.sortOrder - b.sortOrder : (a?.created || 0) - (b?.created || 0)
    ) : [legacy];
    for (const record of records) {
      if (!record || record.archived) continue;
      const { endpoint, apiKey, model, provider } = record;
      if (![endpoint, apiKey, model].every(value => typeof value === 'string' && value.trim())) continue;
      let parsed;
      try { parsed = new URL(endpoint.trim()); } catch { continue; }
      if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) continue;
      return {
        endpoint: endpoint.trim(),
        apiKey: apiKey.trim(),
        model: model.trim(),
        format: detectProviderFormat(endpoint.trim(), provider)
      };
    }
    return null;
  }

  function siteTransaction(names, mode, prepare, factory) {
    return new Promise((resolve, reject) => {
      let db, tx, settled = false;
      const unavailable = () => new Error('站内资料暂未就绪，请稍后重试。');
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        db?.close();
        if (error) reject(error); else resolve(value);
      };
      const timeout = setTimeout(() => {
        if (tx) { try { tx.abort(); } catch {} }
        finish(new Error('站内资料暂未响应。'));
      }, 10000);
      try {
        const source = factory === undefined ? globalThis.indexedDB : factory;
        if (!source) { finish(unavailable()); return; }
        const request = source.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const upgrading = request.result;
          if (upgrading && typeof upgrading.createObjectStore === 'function') {
            for (const storeName of DB_STORES) {
              if (!upgrading.objectStoreNames?.contains(storeName)) {
                upgrading.createObjectStore(storeName, { keyPath: 'id' });
              }
            }
            return;
          }
          request.transaction?.abort?.();
        };
        request.onerror = request.onblocked = () => finish(unavailable());
        request.onsuccess = () => {
          db = request.result;
          if (settled) { db?.close(); return; }
          try {
            const available = names.filter(name => db.objectStoreNames.contains(name));
            if (!available.length) { finish(unavailable()); return; }
            tx = db.transaction(available, mode);
            const result = prepare(tx, available);
            tx.oncomplete = () => {
              try { finish(null, result()); } catch (error) { finish(error); }
            };
            tx.onerror = tx.onabort = () => finish(tx.error || new Error('站内资料事务未完成。'));
          } catch (error) {
            if (tx) { try { tx.abort(); } catch {} }
            finish(error);
          }
        };
      } catch { finish(unavailable()); }
    });
  }

  function readAIConfig(factory) {
    return siteTransaction(['apiConfigs', 'apiSettings'], 'readonly', (tx, stores) => {
      const profiles = stores.includes('apiConfigs') ? tx.objectStore('apiConfigs').getAll() : null;
      const legacy = stores.includes('apiSettings') ? tx.objectStore('apiSettings').get('main') : null;
      return () => parseAIConfig(profiles?.result, legacy?.result);
    }, factory).catch(() => null);
  }

  function sortAIConfigs(records = []) {
    return [...records].filter(Boolean).sort((a, b) =>
      a?.sortOrder != null && b?.sortOrder != null ? a.sortOrder - b.sortOrder : (a?.created || 0) - (b?.created || 0)
    );
  }

  function listAIConfigs(factory) {
    return siteTransaction(['apiConfigs'], 'readonly', tx => {
      const req = tx.objectStore('apiConfigs').getAll();
      return () => sortAIConfigs(req.result || []);
    }, factory).catch(() => []);
  }

  function validateAIConfigInput(record) {
    if (!record || typeof record !== 'object') throw new Error('无效的模型配置。');
    const endpoint = typeof record.endpoint === 'string' ? record.endpoint.trim() : '';
    const apiKey = typeof record.apiKey === 'string' ? record.apiKey.trim() : '';
    const model = typeof record.model === 'string' ? record.model.trim() : '';
    if (!endpoint || !apiKey || !model) throw new Error('请完整填写 Endpoint、API Key 与模型名称。');
    let parsed;
    try { parsed = new URL(endpoint); } catch { throw new Error('Endpoint 不是合法的网址。'); }
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error('Endpoint 仅支持 http/https 且不可包含嵌入凭据。');
    }
    const provider = typeof record.provider === 'string' && record.provider.trim()
      ? record.provider.trim()
      : detectProviderFormat(endpoint, '');
    return {
      id: typeof record.id === 'string' && record.id.trim() ? record.id.trim() : createRecordId('cfg'),
      name: typeof record.name === 'string' && record.name.trim() ? record.name.trim().slice(0, 80) : model.slice(0, 80),
      provider,
      endpoint,
      apiKey,
      model,
      archived: Boolean(record.archived),
      sortOrder: Number.isFinite(record.sortOrder) ? record.sortOrder : 0,
      created: Number.isFinite(record.created) ? record.created : Date.now(),
      updated: Date.now()
    };
  }

  function saveAIConfig(record, factory) {
    const normalized = validateAIConfigInput(record);
    const makeActive = record.active === true;
    return siteTransaction(['apiConfigs'], 'readwrite', tx => {
      const store = tx.objectStore('apiConfigs');
      const existingReq = store.getAll();
      let saved = normalized;
      existingReq.onsuccess = () => {
        const list = sortAIConfigs(existingReq.result || []).filter(item => item.id !== normalized.id);
        if (makeActive) {
          saved = { ...normalized, archived: false, sortOrder: 0 };
          store.put(saved);
          list.forEach((item, idx) => store.put({ ...item, sortOrder: idx + 1 }));
        } else {
          const prev = (existingReq.result || []).find(item => item.id === normalized.id);
          saved = {
            ...normalized,
            created: prev?.created ?? normalized.created,
            sortOrder: prev?.sortOrder ?? list.length
          };
          store.put(saved);
        }
      };
      return () => saved;
    }, factory);
  }

  function activateAIConfig(id, factory) {
    if (typeof id !== 'string' || !id.trim()) return Promise.resolve(false);
    return siteTransaction(['apiConfigs'], 'readwrite', tx => {
      const store = tx.objectStore('apiConfigs');
      const existingReq = store.getAll();
      let activated = false;
      existingReq.onsuccess = () => {
        const list = sortAIConfigs(existingReq.result || []);
        const target = list.find(item => item.id === id);
        if (!target) return;
        activated = true;
        store.put({ ...target, archived: false, sortOrder: 0, updated: Date.now() });
        let rank = 1;
        for (const item of list) {
          if (item.id === id) continue;
          store.put({ ...item, sortOrder: rank++ });
        }
      };
      return () => activated;
    }, factory);
  }

  function deleteAIConfig(id, factory) {
    if (typeof id !== 'string' || !id.trim()) return Promise.resolve();
    return siteTransaction(['apiConfigs'], 'readwrite', tx => {
      tx.objectStore('apiConfigs').delete(id);
      return () => true;
    }, factory);
  }

  function listChroniclePosts(factory) {
    return siteTransaction(['posts'], 'readonly', tx => {
      const req = tx.objectStore('posts').getAll();
      return () => [...(req.result || [])].sort((a, b) =>
        (Number(b?.updated || b?.created) || 0) - (Number(a?.updated || a?.created) || 0)
      );
    }, factory).catch(() => []);
  }

  function saveChroniclePost(post, factory) {
    if (!post || typeof post !== 'object') return Promise.reject(new Error('无效的手记条目。'));
    const title = typeof post.title === 'string' ? post.title.trim().slice(0, 120) : '';
    const content = typeof post.content === 'string' ? post.content.trim().slice(0, 20000) : '';
    if (!content) return Promise.reject(new Error('手记正文不能为空。'));
    const now = Date.now();
    const entry = {
      id: typeof post.id === 'string' && post.id.trim() ? post.id.trim() : createRecordId('note'),
      title: title || content.slice(0, 24),
      subtitle: typeof post.subtitle === 'string' ? post.subtitle.trim().slice(0, 160) : '',
      category: typeof post.category === 'string' && post.category.trim() ? post.category.trim().slice(0, 60) : '玫瑰庄园',
      format: 'txt',
      content,
      locked: false,
      created: Number.isFinite(post.created) ? post.created : now,
      updated: now,
      ...(typeof post.roomStoryBookmarkId === 'string' ? { roomStoryBookmarkId: post.roomStoryBookmarkId } : {})
    };
    return siteTransaction(['posts'], 'readwrite', tx => {
      tx.objectStore('posts').put(entry);
      return () => entry;
    }, factory);
  }

  function deleteChroniclePost(id, factory) {
    if (typeof id !== 'string' || !id.trim()) return Promise.resolve();
    return siteTransaction(['posts'], 'readwrite', tx => {
      tx.objectStore('posts').delete(id);
      return () => true;
    }, factory);
  }

  async function exportBackup({ includeApiKeys = false } = {}, factory, storage = defaultStorage()) {
    const dbData = await siteTransaction(DB_STORES, 'readonly', (tx, stores) => {
      const posts = stores.includes('posts') ? tx.objectStore('posts').getAll() : null;
      const memories = stores.includes('memories') ? tx.objectStore('memories').getAll() : null;
      const apiConfigs = includeApiKeys && stores.includes('apiConfigs') ? tx.objectStore('apiConfigs').getAll() : null;
      return () => ({
        posts: posts?.result || [],
        memories: memories?.result || [],
        apiConfigs: apiConfigs?.result || []
      });
    }, factory).catch(() => ({ posts: [], memories: [], apiConfigs: [] }));

    const local = {};
    try {
      for (let i = 0; storage && i < storage.length; i++) {
        const key = storage.key(i);
        if (key?.startsWith(STORAGE_KEY)) local[key] = storage.getItem(key);
      }
    } catch { /* Ignore storage read errors in restricted environments. */ }

    return {
      app: 'RoseRequiem',
      schemaVersion: DB_VERSION,
      exportedAt: new Date().toISOString(),
      includesApiKeys: Boolean(includeApiKeys),
      db: dbData,
      local
    };
  }

  async function importBackup(rawPayload, factory, storage = defaultStorage()) {
    let payload = rawPayload;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); }
      catch { throw new Error('备份文件不是合法的 JSON 格式。'); }
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('备份文件结构无效。');
    }

    const dbPayload = payload.db && typeof payload.db === 'object' ? payload.db : payload;
    const filterRecords = items => Array.isArray(items)
      ? items.filter(item => item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim())
      : [];
    const posts = filterRecords(dbPayload.posts);
    const memories = filterRecords(dbPayload.memories);
    const apiConfigs = filterRecords(dbPayload.apiConfigs).filter(item =>
      typeof item.endpoint === 'string' && typeof item.apiKey === 'string' && typeof item.model === 'string'
    );

    const counts = { posts: 0, memories: 0, apiConfigs: 0, localKeys: 0 };
    if (posts.length || memories.length || apiConfigs.length) {
      await siteTransaction(DB_STORES, 'readwrite', (tx, stores) => {
        for (const [storeName, records] of [['posts', posts], ['memories', memories], ['apiConfigs', apiConfigs]]) {
          if (!stores.includes(storeName)) continue;
          const store = tx.objectStore(storeName);
          for (const record of records) {
            store.put(record);
            counts[storeName]++;
          }
        }
        return () => counts;
      }, factory);
    }

    const local = payload.local && typeof payload.local === 'object' && !Array.isArray(payload.local) ? payload.local : {};
    if (storage) {
      for (const [key, value] of Object.entries(local)) {
        if (!key.startsWith(STORAGE_KEY) || typeof value !== 'string') continue;
        try {
          storage.setItem(key, value);
          counts.localKeys++;
        } catch { /* Ignore quota limits on individual keys. */ }
      }
    }
    return counts;
  }

  const teaPrompt = '你是玫瑰之女，在维多利亚式玫瑰庄园的壁炉旁与来客饮茶。用自然、克制、温柔的中文回应眼前的话题。记得对方刚提过的细节，每次说一至三句，允许安静。避免惊吓、卖萌口癖、舞台旁白和强迫追问。';

  function modelRequest(config, history, instruction, tokenLimit, stream) {
    const messages = history.filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
      .slice(-20).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (messages[0]?.role === 'assistant') messages.shift();
    const { endpoint, apiKey, model, format } = config;
    const headers = { 'Content-Type': 'application/json' };
    let url = endpoint;
    let body;
    if (format === 'anthropic') {
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      if (new URL(url).hostname === 'api.anthropic.com') headers['anthropic-dangerous-direct-browser-access'] = 'true';
      body = { model, system: instruction, messages, max_tokens: tokenLimit };
    } else if (format === 'gemini') {
      url = endpoint.replace('{model}', encodeURIComponent(model));
      if (stream) {
        const target = new URL(url);
        target.pathname = target.pathname.replace(/:(?:streamGenerateContent|generateContent)\/?$/i, ':streamGenerateContent');
        target.searchParams.set('alt', 'sse');
        url = target.href;
      }
      headers['x-goog-api-key'] = apiKey;
      body = {
        systemInstruction: { parts: [{ text: instruction }] },
        contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
      };
      if (tokenLimit) body.generationConfig = { maxOutputTokens: tokenLimit };
    } else {
      headers.Authorization = 'Bearer ' + apiKey;
      body = format === 'responses' ? { model, instructions: instruction, input: messages, store: false }
        : { model, messages: [{ role: 'system', content: instruction }, ...messages] };
      if (format === 'responses' && tokenLimit) body.max_output_tokens = tokenLimit;
    }

    if (stream) {
      headers.Accept = 'text/event-stream, application/json';
      if (format !== 'gemini') body.stream = true;
      if (format === 'gemini') body.generationConfig = {maxOutputTokens:tokenLimit};
      else if (format === 'responses') body.max_output_tokens = tokenLimit;
      else if (format !== 'anthropic') body.max_completion_tokens = tokenLimit;
    }
    return {url, body, headers};
  }

  function replyText(json, format) {
    if (format === 'anthropic') return json.content?.filter(p => p.type === 'text').map(p => p.text).join('');
    if (format === 'gemini') return json.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text).join('');
    if (format === 'responses') return json.output_text || json.output?.flatMap(m => m.content || []).filter(p => p.type === 'output_text').map(p => p.text).join('');
    return json.choices?.[0]?.message?.content;
  }

  async function readEventStream(response, format, refresh, emit) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '', event = '', fields = [], finished = false, hasText = false;
    function dispatch() {
      const payload = fields.join('\n');
      fields = [];
      if (!payload) return;
      if (payload.trim() === '[DONE]') { finished = true; return; }
      const json = JSON.parse(payload);
      const type = json.type || event;
      if (json.error || ['error', 'response.failed', 'response.incomplete'].includes(type)) throw new Error('来信服务中断');
      let chunk;
      if (format === 'anthropic') {
        if (type === 'content_block_start' && json.content_block?.type === 'text') chunk = json.content_block.text;
        if (type === 'content_block_delta' && json.delta?.type === 'text_delta') chunk = json.delta.text;
        finished = type === 'message_stop' || (type === 'message_delta' && Boolean(json.delta?.stop_reason));
      } else if (format === 'responses') {
        if (type === 'response.output_text.delta') chunk = json.delta;
        if (type === 'response.completed') {
          if (!hasText) chunk = replyText(json.response || {}, format);
          finished = true;
        }
      } else if (format === 'gemini') {
        chunk = replyText(json, format);
        finished = Boolean(json.candidates?.[0]?.finishReason);
      } else {
        chunk = json.choices?.[0]?.delta?.content;
        finished = Boolean(json.choices?.[0]?.finish_reason);
      }
      if (typeof chunk === 'string' && chunk) { hasText = true; emit(chunk); }
    }
    function line(value) {
      if (value === '') { dispatch(); event = ''; return; }
      const colon = value.indexOf(':');
      const field = colon < 0 ? value : value.slice(0, colon);
      const text = colon < 0 ? '' : value.slice(colon + 1).replace(/^ /, '');
      if (field === 'data') fields.push(text);
      if (field === 'event') event = text;
    }
    try {
      while (!finished) {
        const {done, value} = await reader.read();
        if (!done) refresh();
        buffer += decoder.decode(value, {stream: !done});
        let index;
        while (!finished && (index = buffer.search(/[\r\n]/)) >= 0) {
          if (!done && buffer[index] === '\r' && index === buffer.length - 1) break;
          const length = buffer.startsWith('\r\n', index) ? 2 : 1;
          line(buffer.slice(0, index));
          buffer = buffer.slice(index + length);
        }
        if (done) {
          if (!finished && buffer) line(buffer);
          if (!finished) dispatch();
          if (!finished) throw new Error('来信在写完前中断');
          break;
        }
      }
    } finally {
      reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }

  async function modelReply(config, history, signal, instruction, tokenLimit, onDelta, idleTimeoutMs = 45000) {
    const stream = typeof onDelta === 'function';
    const {url, body, headers} = modelRequest(config, history, instruction, tokenLimit, stream);
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    let timeout;
    const waitMs = Number.isFinite(idleTimeoutMs) && idleTimeoutMs > 0 ? idleTimeoutMs : 45000;
    function refresh() { clearTimeout(timeout); timeout = setTimeout(abort, waitMs); }
    refresh();
    try {
      const response = await fetch(url, {
        method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal,
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) {
        const err = new Error('来信服务暂未应答');
        err.status = response.status;
        throw err;
      }
      refresh();
      let reply = '';
      const eventStream = response.headers?.get('content-type')?.toLowerCase().includes('text/event-stream');
      if (stream && eventStream) {
        await readEventStream(response, config.format, refresh, chunk => {
          reply += chunk;
          onDelta(chunk);
        });
      } else {
        let json;
        if (response.body?.getReader) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let document = '';
          try {
            while (true) {
              const {done, value} = await reader.read();
              if (done) break;
              refresh();
              document += decoder.decode(value, {stream:true});
            }
            json = JSON.parse(document + decoder.decode());
          } finally { reader.releaseLock(); }
        } else json = await response.json();
        reply = replyText(json, config.format);
        if (stream && typeof reply === 'string' && reply.trim()) onDelta(reply);
      }
      if (typeof reply !== 'string' || !reply.trim()) throw new Error('来信服务没有返回文字');
      return reply.trim();
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }

  function requestModelReply(config, history, signal, instruction, tokenLimit, idleTimeoutMs) {
    return modelReply(config, history, signal, instruction, tokenLimit, undefined, idleTimeoutMs);
  }

  function streamModelReply(config, history, signal, instruction, tokenLimit, onDelta = () => {}) {
    return modelReply(config, history, signal, instruction, tokenLimit, onDelta);
  }

  function requestTeaReply(config, history, signal) {
    return requestModelReply(config, history, signal, teaPrompt, 450);
  }

  const api = {
    STORAGE_KEY, DB_NAME, DB_VERSION, fortunes, localDate, dailyFortune, drawFortune, listFortunes, visitWardrobe, rainLine, darkRainLine,
    isDarkGarment, readWardrobe, equipWardrobeItem, readVanity, choosePerfume, turnHandMirror,
    SleepTimer, pairings, teas, desserts, teaPairing, darkTeaPairing, loadTeaState, saveTeaState,
    teaTopics, teaTurn, darkTeaTurn, teaPrompt, darkTeaPrompt,
    parseAIConfig, readAIConfig, listAIConfigs, saveAIConfig, activateAIConfig, deleteAIConfig,
    listChroniclePosts, saveChroniclePost, deleteChroniclePost, exportBackup, importBackup,
    requestTeaReply, requestModelReply, streamModelReply, siteTransaction
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseRoomData = api;
})();
