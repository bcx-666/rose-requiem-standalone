(() => {
  'use strict';

  // Chapters can take different routes on a rereading. Every choice advances exactly one act.
  const scene = (mood, atmosphere, narration, routes) => ({mood, atmosphere, narration, routes});
  const seal = (mood, atmosphere, narration, endingTitle, quote) => ({
    mood, atmosphere, narration, endingTitle, quote, routes: []
  });
  const stories = [
    {
      id: 'letter', title: '未寄出的蔷薇回信', description: '拆信刀下面压着一只信封。地址被雨晕开了，邮票还在。',
      chapters: [
        [scene('curious', 'rain', '雨水在玻璃上走成一行小字。我从抽屉底摸出一个信封，封口没有粘，上面只写着「给回来的人」。你看，背面还沾着一片蔷薇叶。', [['举到灯下看邮戳', 0], ['翻过信封看叶痕', 1]])],
        [
          scene('curious', 'hearth', '邮戳里露出半截桥的图样。那是溪口旧驿站的章，很多年以前，送信的人会在桥上摇一摇铃。信纸最下端，也画着一只歪歪的小铃。', [['找出旧驿站的登记簿', 0], ['听一听那人写下的话', 1]]),
          scene('gentle', 'moon', '叶片背面留着三道折痕。我认得这个折法，花房里的人用它标记新接的蔷薇。你把叶柄轻轻一拨，藏在下面的字才看得清。', [['去看花房的旧名册', 0], ['读叶柄下的小字', 1]])
        ],
        [
          scene('neutral', 'mist', '名册里没有姓名，只有一连十年的春汛日期。每到溪水没过第三层石阶，庄园就留一间烘衣房给过路人。有人在最后一年，用铅笔描下了钥匙。', [['去试试烘衣房的锁', 0], ['替留下钥匙的人回信', 1]]),
          scene('gentle', 'rain', '「那年我的鞋湿透了。你给我一把钥匙，说天晴再还。」写信人忘记了主人的脸，只记得衣架下有一双小鞋，一直暖在炉边。', [['到炉边看看衣架', 0], ['从那双小鞋开始回信', 1]])
        ],
        [
          scene('curious', 'hearth', '锁簧还很顺。门后那根低低的横杠已经磨出了光，正好够孩子搭一件雨衣。你把旧信搁上去的时候，我忽然知道收信人为什么没有姓名了。', [['给下一个借宿的人留字', 0], ['沿旧邮路寄一声问候', 1]]),
          scene('neutral', 'mist', '我蘸好了墨，你却在称呼的位置停了笔。炉膛里一截木头落下来。「若是十年前的你读到，」我问，「你希望它开头写什么？」', [['写「门没有锁」', 0], ['写「那天我也记得」', 1]])
        ],
        [
          scene('gentle', 'hearth', '「门没有锁。」这一句很轻，落到厚信纸上却刚刚好。我们把信封晾在壁炉架上，给它留了两种去处，一处有门环，一处有邮袋。', [['把回信挂在门边', 0], ['交给清早的邮差', 1]]),
          scene('gentle', 'rain', '窗外的水声小了。「那天我也记得。」墨水收干，我把旧信放回你手里。溪口的邮袋明早会来，烘衣房门口也还空着一枚铜钩。', [['让回信守在原处', 0], ['让它越过那座桥', 1]])
        ],
        [
          seal('sleepy', 'hearth', '第一件挂进来的，是园丁女儿的小雨披。她踮脚读完那行字，把自己的干手帕也搭在横杠上。我们的回信终于有了第一个收信人。', '门前留灯', '门没有锁。你把湿外套挂下，就算到家了。'),
          seal('gentle', 'moon', '邮差把信装进贴胸的口袋。隔了一个星期，溪口送来一枚新戳，没有地址，只有一座桥和桥上两盏相向的灯。我替你把它夹进了名册。', '溪桥双灯', '有些问候，走过一座桥就找得到归处。')
        ]
      ]
    },
    {
      id: 'music', title: '壁炉钟声与第八枚音符', description: '七个齿音依次响过，最后一个位置却擦得最亮。',
      chapters: [
        [scene('curious', 'hearth', '小钟报过九点，八音盒也跟着醒了。七个音过去，滚筒又转了一小段空白。我举起食指轻轻指挥，恰好够你哼出第八个音。', [['再听一遍那一拍空白', 0], ['查看铜盖里的乐谱', 1]])],
        [
          scene('neutral', 'rain', '那一拍里有两种声音，先是窗沿上的一滴水，接着是炭火很轻的一响。我们换个位置，两种声音便倒了过来。我一直以为盒子坏了。', [['把这两种声音记下来', 0], ['找找有没有脱落的铜针', 1]]),
          scene('curious', 'moon', '乐谱被折得很窄，摊开才看见第八格没有五线。那里画了两只小耳朵，笔尖把纸戳破了一个洞。写谱的小姑娘当时一定太用力了。', [['沿着谱边读小字', 0], ['对着灯照那个针孔', 1]])
        ],
        [
          scene('gentle', 'mist', '谱边四个模糊的字是「请你来唱」。我想起外祖母每次打开盒子，都要把它推到桌子正中间。原来那一小块空白，是她替别人拉开的一把椅子。', [['坐下来试着唱一声', 0], ['拉开窗帘让客人入席', 1]]),
          scene('curious', 'hearth', '工具抽屉里果然有一枚铜针，针尾却缠着丝带。纸套上的字十分端正，「若有一天独自听，就装上它。若有人在，让他选。」丝带还系得开。', [['用指甲轻拨那枚铜针', 0], ['请窗外的雨先唱', 1]])
        ],
        [
          scene('gentle', 'hearth', '第八个音比我想象得低，像茶匙搁进白瓷碟。你唱完还不好意思抬头，我已经把它用铅笔轻轻点在空格里，随时都能擦掉。', [['把铅笔记号描深', 0], ['让这个音只响一次', 1]]),
          scene('sleepy', 'rain', '窗一开，紫藤架的水滴正落在空格上。第二遍是一只困倦的斑鸠，第三遍什么也没有。你听得入神，连发条停了都没发觉。', [['为这段雨声记谱', 0], ['等下一种声音来', 1]])
        ],
        [
          scene('neutral', 'moon', '我们把今夜的旋律抄在一张便笺上。它既能垫在盒底，留给冬天某个独自醒来的人，也能折成一架小纸琴，放在炉边让今晚慢慢结束。', [['把谱和铜针一起收好', 0], ['留下最后一格给明天', 1]]),
          scene('gentle', 'mist', '我把发条再上半圈。七个音像七级台阶，把人领到最后一点安静跟前。那枚铜针还在你手心，已经被焐得暖暖的。', [['为独听的人留一页谱', 0], ['给合听的人留一拍静', 1]])
        ],
        [
          seal('gentle', 'hearth', '入冬后一个晴日，调律师来还工具，午休时独自试了那张谱。隔着门，我听见第八个音轻轻升起来，落在了他低低的哼声旁。', '余烬未凉', '把旋律写下来，独坐的人也能和昨夜合奏。'),
          seal('sleepy', 'mist', '明早，厨娘切面包的声音先填进了那一拍。我们交换了一个眼神，谁也没有开口。屋子里的每个人，都已经会用这架八音盒了。', '留白一拍', '乐谱结束的地方，房子替我们接着唱。')
        ]
      ]
    },
    {
      id: 'winter', title: '月光温室里的冬日玫瑰', description: '花展明早开门，温室最后一枚花苞仍裹着青色的衣领。',
      chapters: [
        [scene('neutral', 'moon', '温室玻璃上结了一圈银霜。明天是冬日花展，我们预留的花盆里，那株玫瑰还把花瓣抱得紧紧的。白瓷插牌却已经写上了「盛放」。', [['看看花根下的温度计', 0], ['取下那面白瓷插牌', 1]])],
        [
          scene('curious', 'hearth', '红线停在园丁划的小刻度上。温水壶是满的，炭炉的风门却只开了一线。你发现壶身贴着一张提醒：「夜深了，手凉时别替花做决定。」', [['找园丁的冬季记录', 0], ['摸摸向月的那片叶', 1]]),
          scene('curious', 'mist', '瓷牌背面还留着去年的铅字。它曾属于一株晚开了八日的白玫瑰。八日下面，有人郑重地补上一句：「我正好赶得上。」', [['找找那位迟来的客人', 0], ['到花架另一侧看一眼', 1]])
        ],
        [
          scene('gentle', 'mist', '记录上夹着一封短笺。署名的人每天清晨要送牛奶，只赶得上散场的花展。那株迟开的玫瑰，恰好是她去年看到的第一朵花。', [['替清晨的客人留个位置', 0], ['替明天的来客写一张说明', 1]]),
          scene('curious', 'moon', '叶片朝月亮的一面，比朝灯的一面冷一些。你把提灯熄掉，花苞边缘反倒浮出一圈颜色，浅得像有人隔着青纱点了一粒胭脂。', [['守一会儿这圈花影', 0], ['把刚才的颜色画下来', 1]])
        ],
        [
          scene('sleepy', 'rain', '一场很细的冬雨落在温室顶上。我们搬来了两把藤椅。我只记得有人给我披上毯子，再睁眼时，瓷牌上「盛放」两个字已经被你擦干净了。', [['在瓷牌上记下初开的时辰', 0], ['请每位来客为它题字', 1]]),
          scene('gentle', 'hearth', '你蘸了一点胭脂色，画下还没松开的花瓣。空着的那半张纸比画更引人注意。我替你把它压平，给明天留下可以续画的地方。', [['把画夹留给第一位客人', 0], ['把半张画带到展厅去', 1]])
        ],
        [
          scene('neutral', 'moon', '清晨将到，牛奶罐的碰响已经到了门外。花还差一点才开。有人想让它留在熟悉的窗下，有人想把带着露水的整盆花送到展厅正中。', [['让迟来的花留在窗下', 0], ['让展厅等一等花期', 1]]),
          scene('gentle', 'mist', '瓷牌上终于有了一行新字：「今天也来看一看。」你把它扶正。我们可以把温室的钥匙系在牌旁，也可以把牌和花一起搬到铺着白布的长桌上。', [['留下温室的钥匙', 0], ['一起抬起花盆', 1]])
        ],
        [
          seal('sleepy', 'moon', '花在第三天的黎明开了。送奶的姑娘第一个看见，只把一枚洗净的铜币放在窗台上。那是惯常的门票钱，我们替她换成了一杯热茶。', '月下花期', '花有自己的时辰。门开着，就有人赶得上。'),
          seal('gentle', 'hearth', '整个上午，访客轮流画下花苞的样子。闭馆时白墙挂满了画，最后那一张添了一道绛红的弧线。那天最慢的一幅肖像，是大家一起画完的。', '共候初绽', '把等待分给许多人，便成了一场花展。')
        ]
      ]
    }
  ];

  const moods = ['neutral', 'gentle', 'curious', 'sleepy'];
  const atmospheres = ['hearth', 'moon', 'rain', 'mist'];
  const endingNames = {hearth: '余烬未凉', moon: '月下花期', rain: '檐雨初歇', mist: '烛影成双'};
  const defaultChoices = ['听她把这一段讲完', '和她一起找找线索'];
  const clean = (text, limit) => typeof text === 'string' ? text.trim().slice(0, limit) : '';
  const storyById = id => stories.find(story => story.id === id);

  function decodeString(value) {
    try { return JSON.parse('"' + value + '"'); }
    catch { return value.replace(/\\n/g, '\n').replace(/\\"/g, '"'); }
  }
  function extractFields(text) {
    const result = {};
    // Salvage individually quoted fields even if a provider drops commas or the closing brace.
    const pattern = /["']?(title|narration|mood|atmosphere|endingTitle|quote)["']?\s*:\s*(?:"((?:\\.|[^"\\])*)"|'([^']*)'|([^,}\n]+))/gi;
    for (const match of text.matchAll(pattern)) {
      const value = match[2] === undefined ? (match[3] ?? match[4]).trim().replace(/^["']/, '') : decodeString(match[2]);
      result[match[1]] = value;
    }
    const choices = text.match(/["']?choices["']?\s*:\s*\[([^\]\n]*)/i);
    if (choices) result.choices = Array.from(choices[1].matchAll(/"((?:\\.|[^"\\])*)"|'([^']*)'/g),
      m => m[1] === undefined ? m[2] : decodeString(m[1]));
    result.isEnding = /["']?isEnding["']?\s*:\s*["']?true\b/i.test(text);
    return result;
  }

  function parseScene(raw, act = 1, target = 6) {
    let fields = {};
    const text = clean(raw, 24000).replace(/^```(?:json)?\s*|\s*```$/gi, '').trim();
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      fields = raw;
    } else if (text.includes('{')) {
      const start = text.indexOf('{'), end = text.lastIndexOf('}');
      try {
        fields = JSON.parse(text.slice(start, end > start ? end + 1 : undefined));
      } catch { fields = extractFields(text.slice(start)); }
    } else if (/["']?narration["']?\s*:/.test(text)) {
      fields = extractFields(text);
    }
    const looksStructured = /^\s*\{/.test(text) || /["']narration["']\s*:/.test(text);
    const rawNarration = clean(fields.narration, 900) || (looksStructured ? '' : text);
    const tags = text + ' ' + rawNarration;
    const mood = [fields.mood, tags.match(/\[mood\s*:\s*(\w+)\s*\]/i)?.[1]?.toLowerCase()].find(m => moods.includes(m)) || 'neutral';
    const atmosphere = [fields.atmosphere, tags.match(/\[atmosphere\s*:\s*(\w+)\s*\]/i)?.[1]?.toLowerCase()].find(a => atmospheres.includes(a)) || 'hearth';
    let narration = clean(rawNarration.replace(/\[(?:mood|atmosphere)\s*:[^\]]*\]/gi, ''), 900) || '她扶稳烛台，把书页向你这边移了移。「这段故事还有一处空白，留给我们一起写。」';
    const requestedEnding = fields.isEnding === true || fields.isEnding === 'true';
    const finalAct = target === 3 ? 3 : Math.min(7, Math.max(5, target));
    const isEnding = act >= finalAct || (target !== 3 && act >= 5 && requestedEnding);
    if (isEnding && !requestedEnding) narration += '\n她把方才那句话抄在书末，夹进一瓣干玫瑰。炉火渐低，这一夜的书卷便在这里合上了。';
    const options = Array.isArray(fields.choices) ? fields.choices.map(c => clean(c, 90)).filter(Boolean) : [];
    const choices = [...new Set(options)].slice(0, 3);
    for (const choice of defaultChoices) {
      if (choices.length < 2 && !choices.includes(choice)) choices.push(choice);
    }
    return {
      title: clean(fields.title, 60), narration, mood, atmosphere, choices: isEnding ? [] : choices, isEnding,
      endingTitle: isEnding ? clean(fields.endingTitle, 50) || endingNames[atmosphere] : '',
      quote: isEnding ? clean(fields.quote, 140) || narration.split(/[。！？\n]/u).find(Boolean)?.slice(0, 64) || '炉火正暖。' : ''
    };
  }

  function extractBalancedObjects(text) {
    const found = {};
    const keyRe = /"([^"\\]{1,48})"\s*:\s*\{/g;
    let match;
    while ((match = keyRe.exec(text))) {
      const key = match[1];
      if (['__proto__', 'constructor', 'prototype', 'nodes', 'choices'].includes(key)) continue;
      let depth = 0, inStr = false, esc = false, end = -1;
      const start = match.index + match[0].length - 1;
      for (let i = start; i < text.length; i++) {
        const ch = text[i];
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
        } else if (ch === '"') inStr = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) { end = i; break; }
        }
      }
      if (end > start) {
        try {
          const parsed = JSON.parse(text.slice(start, end + 1));
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof (parsed.narration || parsed.text) === 'string') {
            found[key] = parsed;
            keyRe.lastIndex = end + 1;
          }
        } catch {}
      }
    }
    return found;
  }

  function parseStoryGraph(raw) {
    let payload = null;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      payload = raw;
    } else {
      const stripped = clean(raw, 96000).replace(/^```(?:json)?\s*|\s*```$/gi, '').trim();
      const first = stripped.indexOf('{');
      if (first < 0) return null;
      const last = stripped.lastIndexOf('}');
      const slice = stripped.slice(first, last > first ? last + 1 : undefined);
      try {
        payload = JSON.parse(slice);
      } catch {
        const nodes = extractBalancedObjects(stripped.slice(first));
        if (!Object.keys(nodes).length) return null;
        const meta = extractFields(stripped.slice(first, first + 500));
        const startMatch = stripped.slice(first, first + 500).match(/"start"\s*:\s*"([^"\\]{1,48})"/);
        payload = { title: meta.title || '', start: startMatch ? startMatch[1] : '', nodes };
      }
    }
    if (!payload || typeof payload !== 'object') return null;

    const rawNodes = Object.create(null);
    if (Array.isArray(payload.nodes)) {
      payload.nodes.forEach((node, index) => {
        if (!node || typeof node !== 'object') return;
        const id = clean(String(node.id || 'n' + (index + 1)), 48);
        if (!id || ['__proto__', 'constructor', 'prototype'].includes(id)) return;
        rawNodes[id] = node;
      });
    } else if (payload.nodes && typeof payload.nodes === 'object') {
      for (const [key, node] of Object.entries(payload.nodes)) {
        const id = clean(key, 48);
        if (!id || ['__proto__', 'constructor', 'prototype'].includes(id) || !node || typeof node !== 'object') continue;
        rawNodes[id] = node;
      }
    }
    const allIds = Object.keys(rawNodes).slice(0, 48);
    if (allIds.length < 2) return null;

    const sanitized = Object.create(null);
    for (const id of allIds) {
      const node = rawNodes[id];
      const rawNarration = clean(node.narration || node.text || '', 1200);
      if (!rawNarration) continue;
      const mood = moods.includes(String(node.mood || '').toLowerCase()) ? String(node.mood).toLowerCase() : 'neutral';
      const atmosphere = atmospheres.includes(String(node.atmosphere || '').toLowerCase()) ? String(node.atmosphere).toLowerCase() : 'hearth';
      const explicitEnding = node.isEnding === true || node.isEnding === 'true' || node.ending === true;
      const seenLabels = new Set();
      const choices = [];
      if (!explicitEnding && Array.isArray(node.choices)) {
        for (const item of node.choices) {
          if (!item || typeof item !== 'object') continue;
          const label = clean(item.label || item.text || item.choice || item.option || '', 90);
          const next = clean(String(item.next || item.target || item.to || ''), 48);
          if (!label || !next || next === id || seenLabels.has(label)) continue;
          seenLabels.add(label);
          choices.push({ label, next });
          if (choices.length >= 3) break;
        }
      }
      const isEnding = explicitEnding || choices.length === 0;
      const narration = rawNarration.replace(/\[(?:mood|atmosphere)\s*:[^\]]*\]/gi, '').trim() || rawNarration;
      sanitized[id] = {
        narration, mood, atmosphere, choices: isEnding ? [] : choices, isEnding,
        endingTitle: clean(node.endingTitle || node.ending_title || '', 50),
        quote: clean(node.quote || '', 140)
      };
    }
    const validIds = Object.keys(sanitized);
    if (validIds.length < 2) return null;

    const requestedStart = clean(String(payload.start || ''), 48);
    const startId = (requestedStart && sanitized[requestedStart]) ? requestedStart
      : (sanitized.n1 ? 'n1' : (validIds.find(id => !sanitized[id].isEnding) || validIds[0]));
    if (!startId || sanitized[startId].isEnding) return null;

    // BFS shortest depth from startId to keep reachable nodes and prevent cycles.
    const dist = Object.create(null);
    dist[startId] = 1;
    const queue = [startId];
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      const node = sanitized[u];
      for (const branch of node.choices) {
        if (!sanitized[branch.next] || dist[branch.next] !== undefined) continue;
        dist[branch.next] = dist[u] + 1;
        queue.push(branch.next);
      }
    }
    const reachable = Object.keys(dist);
    if (reachable.length < 2) return null;

    const existingEndings = reachable.filter(id => sanitized[id].isEnding);
    const nodes = Object.create(null);
    for (const id of reachable) {
      const src = sanitized[id];
      const depth = dist[id];
      const validChoices = [];
      const usedTargets = new Set();
      if (!src.isEnding && depth < 12) {
        for (const branch of src.choices) {
          let target = branch.next;
          if (!dist[target] || dist[target] <= depth) {
            // Repair dangling or backward edge cleanly to a deeper ending or node if available.
            const fallbackTarget = existingEndings.find(e => dist[e] > depth && !usedTargets.has(e))
              || reachable.find(r => dist[r] > depth && !usedTargets.has(r));
            if (!fallbackTarget) continue;
            target = fallbackTarget;
          }
          usedTargets.add(target);
          validChoices.push({ label: branch.label, next: target });
        }
      }
      const isEnding = src.isEnding || validChoices.length === 0 || depth >= 12;
      nodes[id] = {
        narration: src.narration,
        mood: src.mood,
        atmosphere: src.atmosphere,
        choices: isEnding ? [] : validChoices,
        isEnding,
        endingTitle: isEnding ? (src.endingTitle || endingNames[src.atmosphere] || '余烬未凉') : '',
        quote: isEnding ? (src.quote || src.narration.split(/[。！？\n]/u).find(Boolean)?.slice(0, 64) || '炉火正暖。') : ''
      };
    }

    // Recompute reachability after edge pruning so counts are exact.
    const finalReach = new Set([startId]);
    const walk = [startId];
    for (let i = 0; i < walk.length; i++) {
      for (const b of nodes[walk[i]].choices) {
        if (!finalReach.has(b.next) && nodes[b.next]) {
          finalReach.add(b.next);
          walk.push(b.next);
        }
      }
    }
    const finalNodes = Object.create(null);
    for (const id of finalReach) finalNodes[id] = nodes[id];
    const endingCount = [...finalReach].filter(id => finalNodes[id].isEnding).length;
    if (finalReach.size < 2 || endingCount < 1 || finalNodes[startId].isEnding) return null;

    // Longest path depth in the cycle-free DAG (1-indexed acts).
    const memo = Object.create(null);
    function depthOf(id) {
      if (memo[id] !== undefined) return memo[id];
      const n = finalNodes[id];
      if (!n || n.isEnding || !n.choices.length) return (memo[id] = 1);
      let best = 1;
      for (const b of n.choices) best = Math.max(best, 1 + depthOf(b.next));
      return (memo[id] = Math.min(12, best));
    }
    const maxDepth = depthOf(startId);
    return {
      title: clean(payload.title || '', 60),
      start: startId,
      nodes: finalNodes,
      endingCount,
      maxDepth
    };
  }

  function graphAct(nodeId, node, response) {
    return {
      narration: node.narration,
      mood: node.mood,
      atmosphere: node.atmosphere,
      choices: node.isEnding ? [] : node.choices.map(c => c.label),
      isEnding: node.isEnding,
      endingTitle: node.endingTitle || '',
      quote: node.quote || '',
      response: clean(response, 800),
      nodeId
    };
  }

  function attachGraph(session, raw) {
    if (!session || session.mode !== 'ai') return null;
    const graph = parseStoryGraph(raw);
    if (!graph) return null;
    const first = graphAct(graph.start, graph.nodes[graph.start], '');
    return {
      ...session,
      title: session.acts.length ? session.title : (graph.title || session.title),
      target: graph.maxDepth,
      graph,
      graphNode: graph.start,
      acts: [first]
    };
  }

  function advanceGraph(session, response) {
    if (!session || session.mode !== 'ai' || !session.graph || !session.graphNode) return null;
    const current = session.graph.nodes?.[session.graphNode];
    if (!current || current.isEnding) return null;
    const branch = current.choices.find(c => c.label === response);
    if (!branch || !session.graph.nodes[branch.next]) return null;
    const nextNode = session.graph.nodes[branch.next];
    return {
      ...session,
      graphNode: branch.next,
      acts: [...session.acts, graphAct(branch.next, nextNode, branch.label)]
    };
  }

  function restartGraph(session) {
    if (!session?.graph?.start || !session.graph.nodes?.[session.graph.start]) return null;
    const fresh = newSession(session.title || session.topic, 'ai', session.source || 'AI', session.inspiration || null);
    const base = session.parentId ? { ...fresh, parentId: session.parentId, epilogue: session.epilogue } : fresh;
    const first = graphAct(session.graph.start, session.graph.nodes[session.graph.start], '');
    return {
      ...base,
      target: session.graph.maxDepth,
      graph: session.graph,
      graphNode: session.graph.start,
      acts: [first]
    };
  }

  function newSession(topic, mode, source, inspiration = null) {
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    return {id: Date.now() + '_' + salt, title: topic, topic, mode, source, inspiration, acts: [], target: 6};
  }
  function startAI(topic, inspiration = null) {
    const note = inspiration && (clean(inspiration.title, 80) || clean(inspiration.excerpt, 3200)) ?
      {title: clean(inspiration.title, 80), excerpt: clean(inspiration.excerpt, 3200)} : null;
    return newSession(clean(topic, 100) || '雨夜庄园奇谈', 'ai', note ? '手记改编' : 'AI', note);
  }
  function startOffline(id) {
    const book = storyById(id);
    if (!book) throw new RangeError('这本典藏书卷尚未入柜。');
    const session = {...newSession(book.title, 'offline', '典藏'), storyId: id};
    return offlineAct(session, 0, '');
  }

  function epilogueChapters(session) {
    const title = session.epilogue?.title || session.parentTitle;
    const quote = session.epilogue?.quote || session.parentQuote;
    return [
      [scene('curious', 'mist', '第二天清早，一张字条从《' + title + '》的封底滑了出来。「' + quote + '」字条背面有一枚茶杯的圆印。你想把这一句带去哪里？', [['带去温室读给花听', 0], ['留在炉边做一封早信', 1]])],
      [
        scene('gentle', 'moon', '天色才泛白，温室里还留着昨夜的月光。你把字条靠在花盆上，我从湿润的砖缝里拾起一粒种子。那半枚茶印恰好能圈住它。', [['把种子装进书页', 0], ['把种子留在窗前', 1]]),
        scene('neutral', 'hearth', '炉边的白信封被余温烘得微卷。你想了一会儿，在字条背面添上一句问候。我取来两枚邮票，一枚印着远山，一枚印着窗前的小花。', [['夹进书里给下次翻阅的人', 0], ['放上窗台等晨风来读', 1]])
      ],
      [
        seal('sleepy', 'mist', '合书时那一页略微鼓起。日后再翻开它，人们总会在那里慢下来一拍，恰好够一件被忘记的小事赶上来。', '书页藏春', '薄薄的一页，也能替明天留一颗种子。'),
        seal('gentle', 'hearth', '午后，窗边多了一只盛水的浅碟。谁也没有问起是谁放的。故事从书里走到窗前，从此每天都有人顺手照料它。', '晨窗续灯', '书卷合上以后，窗前还有新的来客。')
      ]
    ];
  }
  function chapters(session) {
    return session.parentId ? epilogueChapters(session) : storyById(session.storyId).chapters;
  }
  function offlineAct(session, node, response, preface = '') {
    const allChapters = chapters(session);
    const chapterIdx = Math.min(session.acts.length, Math.max(0, allChapters.length - 1));
    const bucket = allChapters[chapterIdx] || allChapters[0];
    const page = bucket?.[node] || bucket?.[0];
    const act = {
      narration: preface + page.narration, mood: page.mood, atmosphere: page.atmosphere, node,
      choices: page.routes.map(([label]) => label), isEnding: page.routes.length === 0,
      endingTitle: page.endingTitle || '', quote: page.quote || '', response
    };
    if (session.inspiration && act.isEnding) {
      act.narration += '合上书时，你把这段结尾抄回「' + (session.inspiration.title || '那页手记') + '」的题签旁。';
    }
    return {...session, acts: [...session.acts, act]};
  }
  function advanceOffline(session, response) {
    const last = session.acts.at(-1);
    if (session.mode !== 'offline' || !last || last.isEnding) return session;
    const routes = chapters(session)[session.acts.length - 1][last.node].routes;
    const choice = routes.find(([label]) => label === response);
    return choice ? offlineAct(session, choice[1], choice[0]) : session;
  }
  function appendAI(session, raw, response = '') {
    if (session.mode !== 'ai' || session.acts.at(-1)?.isEnding) return session;
    const {title, ...act} = parseScene(raw, session.acts.length + 1, session.target);
    return {...session, title: session.acts.length ? session.title : title || session.title,
      acts: [...session.acts, {...act, response: clean(response, 800)}]};
  }

  function fallback(session, response = '') {
    if (session.mode !== 'ai' || session.acts.at(-1)?.isEnding) return session;
    if (session.parentId) {
      const source = session.source === '手记改编' || session.acts.length ? session.source : '典藏';
      const bridge = session.acts.length ? '她翻到原卷结尾，从书签的背面拾起这一段余音。\n' : '';
      return offlineAct({...session, mode: 'offline', source}, 0, clean(response, 800), bridge);
    }
    const topic = session.topic + ' ' + (session.inspiration?.title || '');
    const book = /钟|炉|琴|音|童话/.test(topic) ? stories[1] : /温室|月|冬|失物/.test(topic) ? stories[2] : stories[0];
    const continued = session.acts.length > 0;
    let preface = continued ? '她把你们刚讲过的那一页折了个角，顺着你的话，从架上取出《' + book.title + '》，翻开其中一页接着读。\n' : '';
    if (session.inspiration) {
      const motif = (session.inspiration.excerpt || session.inspiration.title).slice(0, 46);
      preface += '她从手记里摘下「' + motif + '」，写到' + ({letter: '信封背面', music: '乐谱的空行里', winter: '花盆的白瓷牌上'})[book.id] + '。今晚，书里的人也认得这行字了。\n';
    }
    const sessionTitle = continued ? session.title : session.inspiration?.title ? session.inspiration.title + ' · 炉边改编' : book.title;
    return offlineAct({...session, title: sessionTitle, storyId: book.id, mode: 'offline',
      source: session.inspiration ? '手记改编' : continued ? 'AI' : '典藏', target: book.chapters.length}, 0, clean(response, 800), preface);
  }
  function startEpilogue(bookmark) {
    if (!bookmark?.acts?.at(-1)?.isEnding) throw new RangeError('请先读完正篇。');
    const title = bookmark.title.replace(/ · 番外$/, '') + ' · 番外';
    const ending = bookmark.acts.at(-1);
    const live = bookmark.source === 'AI' || (bookmark.source === '手记改编' && bookmark.mode === 'ai');
    const next = {...newSession(title, live ? 'ai' : 'offline', bookmark.source),
      target: 3, parentId: bookmark.id, epilogue: {
        title: bookmark.title, endingTitle: bookmark.endingTitle, quote: bookmark.quote || ending.quote,
        acts: [{narration: ending.narration}]
      }};
    return live ? next : offlineAct(next, 0, '');
  }

  const prefix = 'rose_requiem_room_v1/story/';
  const draftKey = prefix + 'current';
  const bookmarkPrefix = prefix + 'bookmarks/';
  const volatile = new Map();
  function storage() {
    try { return globalThis.localStorage; } catch { return null; }
  }
  function read(key, store) {
    try { return JSON.parse(volatile.get(key) ?? store?.getItem(key) ?? 'null'); }
    catch { return null; }
  }
  function write(key, obj, store) {
    const encoded = JSON.stringify(obj);
    if (store) {
      try { store.setItem(key, encoded); volatile.delete(key); return true; }
      catch { /* Keep this visit available when storage is full or disabled. */ }
    }
    volatile.set(key, encoded);
    return false;
  }
  const episodeId = id => typeof id === 'string' && /^\d{1,16}_[0-9a-f]{32}$/.test(id);
  function validAct(act) {
    return act && typeof act.narration === 'string' && act.narration.length &&
      moods.includes(act.mood) && atmospheres.includes(act.atmosphere) && Array.isArray(act.choices) &&
      typeof act.isEnding === 'boolean' && (act.isEnding ? act.choices.length === 0 : act.choices.length >= 1) &&
      act.choices.length <= 3 && act.choices.every(c => typeof c === 'string' && c.length) &&
      typeof act.response === 'string';
  }
  function validGraph(graph, currentNode) {
    if (!graph || typeof graph !== 'object' || typeof graph.start !== 'string' || !graph.nodes || typeof graph.nodes !== 'object') return false;
    if (!Object.hasOwn(graph.nodes, graph.start)) return false;
    if (currentNode && !Object.hasOwn(graph.nodes, currentNode)) return false;
    return Number.isInteger(graph.endingCount) && graph.endingCount >= 1 &&
      Number.isInteger(graph.maxDepth) && graph.maxDepth >= 2 && graph.maxDepth <= 12;
  }
  function validSession(s) {
    if (!s || !episodeId(s.id) || typeof s.title !== 'string' || typeof s.topic !== 'string' ||
        !['AI', '典藏', '手记改编'].includes(s.source) || !Array.isArray(s.acts) ||
        !Number.isInteger(s.target) || s.acts.length > Math.max(s.target, 12) || !s.acts.every(validAct)) return false;
    const last = s.acts.at(-1);
    if (s.acts.slice(0, -1).some(act => act.isEnding)) return false;
    if (s.mode === 'ai' && s.graph) {
      if (!validGraph(s.graph, s.graphNode)) return false;
      if (s.acts.length > s.target) return false;
      if (s.parentId && (!episodeId(s.parentId) || typeof (s.epilogue?.title ?? s.parentTitle) !== 'string' ||
          typeof (s.epilogue?.quote ?? s.parentQuote) !== 'string')) return false;
      return true;
    }
    if (s.acts.length > s.target || (s.acts.length === s.target && !last?.isEnding)) return false;
    if (s.parentId) {
      const validTarget = s.mode === 'ai' ? (s.target >= 3 && s.target <= 12) : s.target === 3;
      if (!episodeId(s.parentId) || !validTarget || typeof (s.epilogue?.title ?? s.parentTitle) !== 'string' ||
          typeof (s.epilogue?.quote ?? s.parentQuote) !== 'string') return false;
    } else {
      const validTarget = s.mode === 'ai' ? (s.target >= 6 && s.target <= 12) : s.target === 6;
      if (!validTarget) return false;
    }
    if (s.mode === 'ai') return !last?.isEnding || s.acts.length >= (s.parentId ? 3 : 5);
    if (s.mode !== 'offline' || !last || (!s.parentId && !storyById(s.storyId))) return false;
    if (!Number.isInteger(last.node)) return false;
    const page = chapters(s)[s.acts.length - 1]?.[last.node];
    return !!page && page.routes.length === last.choices.length && page.routes.every(([label], i) => label === last.choices[i]);
  }
  function saveSession(session, store = storage()) {
    return validSession(session) && write(draftKey, session, store);
  }
  function loadSession(store = storage()) {
    const current = read(draftKey, store);
    return validSession(current) ? current : null;
  }
  function clearSession(id, store = storage()) {
    if (read(draftKey, store)?.id !== id) return;
    volatile.delete(draftKey);
    try { store?.removeItem(draftKey); } catch { volatile.set(draftKey, 'null'); }
  }
  function validBookmark(mark) {
    return mark && episodeId(mark.id) && typeof mark.title === 'string' && typeof mark.quote === 'string' &&
      typeof mark.endingTitle === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(mark.date) &&
      ['AI', '典藏', '手记改编'].includes(mark.source) && Array.isArray(mark.acts) && mark.acts.length <= 12 &&
      mark.acts.every(validAct) && mark.acts.at(-1)?.isEnding;
  }
  function collectBookmark(session, store = storage(), now = new Date()) {
    if (!validSession(session) || !session.acts.at(-1)?.isEnding) return null;
    const key = bookmarkPrefix + session.id;
    const existing = read(key, store);
    if (validBookmark(existing)) return existing;
    const ending = session.acts.at(-1);
    const date = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const mark = {
      id: session.id, title: session.title, date, collectedAt: now.getTime(), endingTitle: ending.endingTitle,
      quote: ending.quote, mood: ending.mood, source: session.source, mode: session.mode,
      acts: session.acts, parentId: session.parentId || null
    };
    write(key, mark, store);
    return mark;
  }
  function listBookmarks(store = storage()) {
    const keys = new Set([...volatile.keys()].filter(k => k.startsWith(bookmarkPrefix)));
    try {
      for (let i = 0; store && i < store.length; i++) {
        const key = store.key(i);
        if (key?.startsWith(bookmarkPrefix)) keys.add(key);
      }
    } catch { /* Locally collected bookmarks remain readable during this visit. */ }
    return [...keys].map(key => read(key, store)).filter(validBookmark).sort((a, b) => b.collectedAt - a.collectedAt);
  }

  const api = {stories, moods, atmospheres, startOffline, startAI, startEpilogue, parseScene, parseStoryGraph,
    attachGraph, advanceGraph, restartGraph, appendAI, advanceOffline,
    fallback, saveSession, loadSession, clearSession, collectBookmark, listBookmarks};
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseStoryData = api;
})();
