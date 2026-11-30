(() => {
  'use strict';
  const propAsset = name => new URL('assets/room/props/' + name, document.baseURI).href;
  const chibiAsset = name => window.RoseCharacterPack?.chibiUrl
    ? window.RoseCharacterPack.chibiUrl(name)
    : new URL('assets/character-restricted/chibi/' + name, document.baseURI).href;
  const poseAsset = name => window.RoseCharacterPack?.poseUrl
    ? window.RoseCharacterPack.poseUrl(name)
    : new URL('assets/character-restricted/poses/' + name, document.baseURI).href;
  const rows = { front: 0, left: 1, right: 2, back: 3 };
  const stillFrames = [[8,328,327,672], [344,330,288,666], [640,329,293,667], [947,334,327,663]];
  const directions = {
    arrowup:[0,-1], w:[0,-1], arrowdown:[0,1], s:[0,1],
    arrowleft:[-1,0], a:[-1,0], arrowright:[1,0], d:[1,0]
  };
  const POSES = Object.freeze({
    fireside: {
      furnishing:'fireside-chair',
      sprite:{file:'chibi_pose_fireside_sit_sheet.webp',left:1048.98,top:307.11,width:143.53,height:143.53},
      overlay:{file:'overlay_fireside_chair_front.webp',left:1120,top:370,width:98,height:130},
      sequence:[0,0,2,2,0,1,3,0], beat:.95, lantern:{x:1118,y:392}
    },
    tea: {
      furnishing:'tea',
      sprite:{file:'chibi_pose_tea_sip_sheet.webp',left:251.39,top:586.57,width:145.15,height:145.15},
      overlay:{file:'overlay_tea_chair_front.webp',left:218,top:622,width:212,height:168},
      sequence:[0,0,2,1,1,3,0], beat:.85, lantern:{x:324,y:668}
    },
    bed: {
      furnishing:'bed',
      sprite:{file:'chibi_pose_bed_sleep_sheet.webp',left:241.46,top:252.92,width:93.07,height:93.07},
      overlay:{file:'overlay_bed_quilt_front.webp',left:174,top:312,width:216,height:170},
      sequence:[0,1,2,3], beat:1.15, lantern:null
    }
  });
  const poseByFurnishing = Object.fromEntries(Object.entries(POSES).map(([id, config]) => [config.furnishing, id]));
  const scenicStops = ['window','fireplace','bookshelf','tea','vanity','fireside-chair','bed'];
  const restingLabelY = {'fireside-chair':302, tea:562, bed:232};
  const windowLines = {
    rain:'看，这两滴雨沿着窗棂走到一起了。', storm:'刚才那声雷很远。要一起数到下一声吗？',
    snow:'那片雪在玻璃上停了一下，才慢慢化开。', clear:'花圃上方那颗星，从这里看得最清楚。'
  };
  const perfumeLines = {
    damask:'手腕上还留着大马士革玫瑰的香气。', white_rose:'白蔷薇的香气，像雨后的清晨。',
    cedar:'袖口的雪松香被烛火烘暖了。', tuberose:'这时候，晚香玉的香气刚好。'
  };
  const teaLines = {
    dawn:'第一壶晨茶，我想泡得淡一些。', afternoon:'午后的茶，还有一杯给你。',
    dusk:'趁天色还亮，给杯子添一点热茶吧。', midnight:'夜深了，今晚只温一小壶水。'
  };
  const darkWindowLines = {
    rain: '雨声还算安静。你站在那里别动，免得吵了这扇窗。',
    storm: '雷声近了。怎么，这点动静就让你坐不住了？',
    snow: '雪落在玻璃上很快会化。像多数人自以为是的执念。',
    clear: '月色够冷了。今晚这间屋子，总算合我心意。'
  };
  const darkPerfumeLines = {
    damask: '红玫瑰太暖，沾在这件礼装上倒显得格格不入。',
    white_rose: '白蔷薇的冷意，勉强配得上今夜。',
    cedar: '雪松够沉静，至少不会像甜香那样令人厌烦。',
    tuberose: '夜香只在暗处清醒。就像此刻的你我。'
  };
  const darkTeaLines = {
    dawn: '天刚亮就打扰人，你最好有足够分量的理由。',
    afternoon: '茶已经凉了一半。站好，自己决定喝不喝。',
    dusk: '天黑下来之前，把你的来意说清楚。',
    midnight: '夜深了。既已走进这里，就别急着开口告辞。'
  };
  function whisperFor(stop, context) {
    if (context.garment === 'midnight_thorn') {
      if (stop === 'window') return darkWindowLines[context.weather] || darkWindowLines.rain;
      if (stop === 'vanity') return darkPerfumeLines[context.scent] || '镜子里太冷清。站近点，让我看清你的表情。';
      if (stop === 'bookshelf') return context.bookmarkTitle
        ? '《' + context.bookmarkTitle + '》我看完了。下一回，挑点更配得上我时间的书。'
        : '旧书翻来覆去都是陈词滥调。你若无趣，可别比它们更糟。';
      if (stop === 'fireside-chair') return '炉火太吵。你站得也太近了。';
      if (stop === 'bed') return '我要闭目片刻。不准出声，也不准擅自离开。';
      if (stop === 'fireplace') return '荆棘只扎不知进退的人。别把火光凑到衣角边。';
      return darkTeaLines[context.period] || darkTeaLines.midnight;
    }
    if (stop === 'window') return windowLines[context.weather] || windowLines.rain;
    if (stop === 'vanity') return perfumeLines[context.scent] || '明天，再换一朵新鲜的玫瑰放在镜前。';
    if (stop === 'bookshelf') return context.bookmarkTitle
      ? '《' + context.bookmarkTitle + '》的书签，我夹好了。' : '这本书，还有几页舍不得读完。';
    if (stop === 'fireside-chair') return '壁炉边真暖。今晚就在这里多坐一会儿吧。';
    if (stop === 'bed') return '枕头还留着一点玫瑰香。我想闭一会儿眼。';
    if (stop === 'fireplace') {
      if (context.garment === 'crimson_cape') return '斗篷上的凉意，一到炉边就散了。';
      if (context.garment === 'lace_shawl') return '披肩的金线，在火光里也亮起来了。';
      if (context.lantern) return '提灯的火苗，也跟着炉火轻轻晃呢。';
      return '听，木柴在炉膛里轻轻响了一声。';
    }
    if (context.fortuneTitle) return '今天的《' + context.fortuneTitle + '》，配这杯茶正好。';
    return teaLines[context.period] || teaLines.midnight;
  }
  const compactLabels = {
    bed:'卧床', window:'雨窗', fireplace:'壁炉', 'fireside-chair':'夜话', desk:'书桌', bookshelf:'书架',
    'wardrobe-west':'西橱', tea:'茶歇', gramophone:'唱机', vanity:'妆台', 'wardrobe-east':'东橱'
  };
  function element(tag, className, parent) {
    const el = document.createElement(tag);
    el.className = className;
    parent.append(el);
    return el;
  }
  function place(el, {left, top, width, height}) {
    Object.assign(el.style, {left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  }
  function fitSheet(image) {
    const canvas = document.createElement('canvas');
    const w = image.naturalWidth / 3, h = image.naturalHeight / 4;
    canvas.width = 72; canvas.height = Math.max(1, Math.round(72 * h / w));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    // Use one camera for the whole sheet: a swinging sleeve must never recenter the body.
    let left = canvas.width, top = canvas.height, right = -1, bottom = -1;
    for (let i = 0; i < 12; i++) {
      const x = i % 3 * w, y = Math.floor(i / 3) * h;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,x,y,w,h,0,0,canvas.width,canvas.height);
      const rgba = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let visible = false;
      for (let j = 3; j < rgba.length; j += 4) {
        if (rgba[j] < 16) continue;
        visible = true;
        const pixel = (j - 3) / 4, px = pixel % canvas.width, py = Math.floor(pixel / canvas.width);
        left = Math.min(left,px); right = Math.max(right,px);
        top = Math.min(top,py); bottom = Math.max(bottom,py);
      }
      if (!visible) return null;
    }
    const inset = Math.max(0, Math.min(left, canvas.width - 1 - right) - 1);
    const cropX = inset * w / canvas.width;
    const cropY = Math.max(0, top - 1) * h / canvas.height;
    const cropHeight = Math.min(bottom + 2, canvas.height) * h / canvas.height - cropY;
    return Array.from({length:12}, (_, i) =>
      [(i % 3) * w + cropX, Math.floor(i / 3) * h + cropY, w - 2 * cropX, cropHeight]);
  }
  function create(stage, onInteract, {footstep, getMemory} = {}) {
    const nav = window.RoseNavigation;
    const surface = element('div', 'rose-floor', stage);
    const atmosphere = element('div','rose-atmosphere',surface);
    atmosphere.setAttribute('aria-hidden','true');
    const canvas = element('canvas','rose-atmosphere-canvas',atmosphere);
    canvas.width = 1672; canvas.height = 941;
    canvas.setAttribute('aria-hidden','true');
    const notes = element('div','rose-horn-notes',atmosphere);
    for (const [i,glyph] of ['♪','♫','♪'].entries()) {
      const note = element('i','rose-note',notes);
      note.textContent = glyph;
      note.style.setProperty('--note-time', -(i*1.6)+'s');
      note.style.setProperty('--note-x', (i*12-18)+'px');
    }
    const position = {...nav.spawn};
    const ripple = element('div','rose-floor-ripple',surface);
    ripple.setAttribute('aria-hidden','true');
    const actor = element('div','rose-walker',surface);
    actor.setAttribute('aria-hidden','true');
    element('i','rose-shadow',actor);
    const sprite = element('canvas','rose-walker-art',actor);
    sprite.width = 248; sprite.height = 252;
    const ctx = sprite.getContext('2d');
    const poseStage = element('div','rose-pose-stage',surface);
    poseStage.setAttribute('aria-hidden','true');
    poseStage.hidden = true;
    poseStage.dataset.pose = 'stand';
    const poseSprite = element('canvas','rose-pose-sprite',poseStage);
    poseSprite.width = poseSprite.height = 256;
    const poseCtx = poseSprite.getContext('2d');
    const poseOverlay = element('img','rose-pose-overlay',poseStage);
    poseOverlay.alt = '';
    poseOverlay.setAttribute('aria-hidden','true');
    const poseFx = element('div','rose-pose-fx',poseStage);
    for (const [i,glyph] of ['z','Z','z'].entries()) {
      const steam = element('i','rose-tea-steam',poseFx);
      steam.style.setProperty('--rise-delay', -(i*1.25)+'s');
      steam.style.marginLeft = [0,-4,5][i]+'px';
      const sleep = element('i','rose-sleep-glyph',poseFx);
      sleep.textContent = glyph;
      sleep.style.setProperty('--rise-delay', -(i*1.8)+'s');
      sleep.style.marginLeft = (i*6)+'px';
    }
    element('i','rose-pose-firelight',poseFx);
    const buttons = element('div','rose-furnishings',surface);
    const labelLayer = element('div','rose-labels',surface);
    labelLayer.setAttribute('aria-hidden','true');
    const whisper = element('span','rose-whisper',labelLayer);
    const keys = new Set();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const poseSheets = Object.create(null), darkPoseSheets = Object.create(null), poseOverlays = Object.create(null);
    const poseItems = Object.fromEntries(nav.hotspots.filter(item => Object.hasOwn(poseByFurnishing,item.id))
      .map(item => [poseByFurnishing[item.id], item]));
    const stops = scenicStops.map(id => nav.hotspots.find(item => item.id === id));
    const DARK_WALK_FILE = 'heroine_chibi_dark_walk_sheet.webp';
    const DARK_POSE_FILES = {
      fireside: 'chibi_pose_dark_fireside_sit_sheet.webp',
      tea: 'chibi_pose_dark_tea_sip_sheet.webp',
      bed: 'chibi_pose_dark_bed_sleep_sheet.webp'
    };
    let pose = 'stand', poseElapsed = 0, poseFrame = -1, idlePose = false;
    let face = 'front', frameKey = '', still, cycle, walkFrames, darkCycle, darkWalkFrames, path = [], arrival = null;
    let active = false, blocked = false, bedside = false, rippleAnimation;
    let scent = null, garment = null, lantern = false;
    let idleAt = 0, bubbleUntil = 0, stride = 0, moving = false, loaded = false, darkLoaded = false;
    const isDarkGarment = () => garment === 'midnight_thorn';
    const activeWalkSheet = () => (isDarkGarment() && darkCycle ? darkCycle : cycle);
    const activeWalkFrames = () => (isDarkGarment() && darkCycle ? darkWalkFrames : walkFrames);
    const activePoseSheet = id => (isDarkGarment() && darkPoseSheets[id] ? darkPoseSheets[id] : poseSheets[id]);
    const sky = window.RoseAtmosphere.create(canvas, {
      position, motion:reduced, advance:frame,
      needsMovementFrames:() => active && ((pose !== 'stand' && !reduced.matches) ||
        (!blocked && !bedside && (!reduced.matches || keys.size || path.length || moving)))
    });
    if (!sky.supported) {
      element('div','rose-hearth-glow',atmosphere);
      element('div','rose-window-rain',atmosphere);
      atmosphere.dataset.weather = sky.weather;
    }

    function actorDepth(y) {
      return y < 480 ? 1 - (480-y)/790 : 1 + (y-480)/4225;
    }
    function paintActor() {
      const step = moving && !reduced.matches ? [0,1,2,1][Math.floor(stride*7)%4] : 1;
      const sheet = activeWalkSheet();
      const frames = activeWalkFrames();
      const key = (isDarkGarment() && darkCycle ? 'dark:' : '') + face + (sheet ? step : 'still');
      if (ctx && key !== frameKey && (sheet || still)) {
        frameKey = key;
        const rect = sheet ? frames[rows[face]*3+step] : stillFrames[rows[face]];
        const scale = Math.min(sprite.height / rect[3], sprite.width / rect[2]);
        const w = rect[2]*scale, h = rect[3]*scale;
        ctx.clearRect(0,0,sprite.width,sprite.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sheet || still, ...rect, (sprite.width-w)/2,sprite.height-h,w,h);
      }
      const depth = actorDepth(position.y);
      actor.style.transform = 'translate('+position.x+'px,'+position.y+'px) scale('+depth+')';
      actor.classList.toggle('rose-walking',moving && !reduced.matches);
    }
    function paintPose() {
      if (poseStage.hidden) return;
      const sheet = activePoseSheet(pose);
      if (!sheet) return;
      const {sequence, beat} = POSES[pose];
      const index = sequence[reduced.matches ? 0 : Math.floor(poseElapsed / beat) % sequence.length];
      if (index === poseFrame) return;
      poseFrame = index;
      const cell = 512;
      poseCtx.clearRect(0,0,poseSprite.width,poseSprite.height);
      poseCtx.imageSmoothingQuality = 'high';
      poseCtx.drawImage(sheet, index % 2 * cell, Math.floor(index / 2) * cell, cell, cell,
        0,0,poseSprite.width,poseSprite.height);
    }
    function syncPoseArt() {
      const visible = Boolean(poseCtx && activePoseSheet(pose) && poseOverlays[pose]);
      if (visible) {
        const config = POSES[pose];
        place(poseSprite,config.sprite);
        place(poseOverlay,config.overlay);
        poseOverlay.src = poseOverlays[pose].src;
        poseOverlay.style.setProperty('--quilt-cycle', (config.beat * config.sequence.length) + 's');
        poseOverlay.style.setProperty('--quilt-delay', -poseElapsed + 's');
      }
      poseStage.dataset.pose = pose;
      poseStage.hidden = !visible;
      actor.hidden = visible;
      paintPose();
      sky.setPoseAnchor?.(visible ? POSES[pose].lantern : undefined);
      sky.invalidate();
    }
    function setPose(id) {
      if (typeof id !== 'string' || id === pose || (id !== 'stand' && !Object.hasOwn(POSES,id))) return;
      if (id !== 'stand') {
        keys.clear(); path = []; arrival = null; moving = false;
        const item = poseItems[id];
        Object.assign(position,item.approach);
        face = item.facing;
        idleAt = performance.now() + 18000 + Math.random()*8000;
      }
      pose = id;
      poseElapsed = 0;
      poseFrame = -1;
      idlePose = false;
      whisper.hidden = true;
      paintActor();
      syncPoseArt();
    }
    reduced.addEventListener('change', () => {
      poseElapsed = 0;
      poseOverlay.style.setProperty('--quilt-delay','0s');
      paintPose();
    });
    function loadDarkArt() {
      if (darkLoaded) return;
      darkLoaded = true;
      const sheet = new Image();
      sheet.onload = () => {
        if (sheet.naturalWidth < 3 || sheet.naturalHeight < 4) return;
        const frames = fitSheet(sheet);
        if (!frames) return;
        darkWalkFrames = frames;
        darkCycle = sheet;
        frameKey = '';
        paintActor();
      };
      sheet.src = chibiAsset(DARK_WALK_FILE);
      for (const [id, file] of Object.entries(DARK_POSE_FILES)) {
        const poseSheet = new Image();
        poseSheet.onload = () => {
          darkPoseSheets[id] = poseSheet;
          if (pose === id && isDarkGarment()) { poseFrame = -1; syncPoseArt(); }
        };
        poseSheet.src = poseAsset(file);
      }
    }
    function loadArt() {
      if (loaded) return;
      loaded = true;
      const image = new Image();
      image.onload = () => { still = image; frameKey = ''; paintActor(); };
      image.src = chibiAsset('heroine_chibi_v4_q_oil.webp');
      const sheet = new Image();
      sheet.onload = () => {
        if (sheet.naturalWidth < 3 || sheet.naturalHeight < 4) return;
        walkFrames = fitSheet(sheet);
        if (!walkFrames) return;
        cycle = sheet; frameKey = '';
        actor.classList.add('rose-has-walk-sheet'); paintActor();
      };
      sheet.src = chibiAsset('heroine_chibi_v4_walk_sheet.webp');
      for (const [id, config] of Object.entries(POSES)) {
        const overlay = new Image();
        overlay.onload = () => {
          poseOverlays[id] = overlay;
          if (pose === id && activePoseSheet(id)) syncPoseArt();
        };
        overlay.src = propAsset(config.overlay.file);
        const poseSheet = new Image();
        poseSheet.onload = () => {
          poseSheets[id] = poseSheet;
          if (pose === id) syncPoseArt();
        };
        poseSheet.src = poseAsset(config.sprite.file);
      }
      if (isDarkGarment()) loadDarkArt();
    }
    function postponeIdle() { idleAt = performance.now() + 10000 + Math.random()*6000; }
    function input() { postponeIdle(); whisper.hidden = true; }
    function go(to, item = null, visit = false) {
      if (visit && nav.distance(position,to) === 0) {
        path = []; arrival = null; moving = false;
        arrive(item,visit);
        paintActor();
        sky.invalidate();
        return true;
      }
      path = nav.findPath(position, to);
      arrival = path.length && item ? {item, visit} : null;
      sky.invalidate();
      return path.length > 0;
    }
    function showRipple(to) {
      rippleAnimation?.cancel();
      ripple.style.left = to.x + 'px';
      ripple.style.top = to.y + 'px';
      const start = reduced.matches ? .95 : .35;
      rippleAnimation = ripple.animate([
        {opacity:.85,transform:'translate(-50%, -50%) scale('+start+')'},
        {opacity:0,transform:'translate(-50%, -50%) scale(1)'}
      ],{duration:reduced.matches ? 240 : 620,easing:'ease-out'});
    }
    function select(item) {
      if (!active || blocked || bedside) return;
      input(); keys.clear();
      stage.focus({preventScroll:true});
      setPose('stand');
      go(item.approach,item,true);
    }
    for (const item of nav.hotspots) {
      const button = element('button','rose-furniture',buttons);
      button.type = 'button'; button.dataset.roomHotspot = item.id;
      button.setAttribute('aria-label', item.label);
      const xs = item.outline.map(p=>p.x), ys = item.outline.map(p=>p.y);
      const left = Math.min(...xs), top = Math.min(...ys);
      const w = Math.max(...xs)-left, h = Math.max(...ys)-top;
      button.style.cssText = 'left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px';
      button.style.clipPath = 'polygon('+item.outline.map(p=>(p.x-left)+'px '+(p.y-top)+'px').join(',')+')';
      const caption = element('span','rose-furniture-label',labelLayer);
      caption.textContent = item.label;
      element('i','rose-nameplate-art',caption).setAttribute('aria-hidden','true');
      caption.dataset.compactLabel = compactLabels[item.id];
      const cx = Math.min(1548, Math.max(124, Math.round(left + w / 2)));
      const cy = restingLabelY[item.id] ?? Math.min(896, Math.max(48, Math.round(top + h / 2)));
      if (Object.hasOwn(restingLabelY,item.id)) caption.dataset.restingLabel = '';
      caption.style.left = cx + 'px';
      caption.style.setProperty('--anchor-x', cx + 'px');
      caption.style.top = cy + 'px';
      button.addEventListener('pointerenter', () => caption.classList.add('is-active'));
      button.addEventListener('pointerleave', () => caption.classList.remove('is-active'));
      button.addEventListener('focus', () => caption.classList.toggle('is-focus',button.matches(':focus-visible')));
      button.addEventListener('blur', () => caption.classList.remove('is-focus'));
      button.addEventListener('click', event => { event.stopPropagation(); select(item); });
    }
    surface.addEventListener('click', event => {
      if (!active || blocked || bedside || event.target !== surface) return;
      input(); stage.focus({preventScroll:true});
      const r = stage.getBoundingClientRect();
      const to = nav.nearestWalkable({x:(event.clientX-r.left)*1672/r.width, y:(event.clientY-r.top)*941/r.height});
      if (to) {
        setPose('stand');
        if (go(to)) showRipple(to);
      }
    });
    function allowKeys(event) {
      return active && !blocked && !bedside && !event.defaultPrevented &&
        !event.ctrlKey && !event.altKey && !event.metaKey &&
        (event.target === document.body || event.target === document.documentElement ||
          event.target === stage || buttons.contains(event.target));
    }
    window.addEventListener('keydown', event => {
      if (!allowKeys(event)) return;
      const key = event.key.toLowerCase();
      if (Object.hasOwn(directions,key)) {
        event.preventDefault(); input(); setPose('stand');
        path = []; arrival = null; keys.add(key); sky.invalidate();
      } else if (key === 'e' || key === 'enter') {
        // Enter on a focused furnishing already activates its native button.
        if (key === 'enter' && buttons.contains(event.target)) return;
        event.preventDefault();
        if (event.repeat) return;
        const focused = nav.hotspots.find(item => item.id === event.target.dataset?.roomHotspot);
        const nearby = [...nav.hotspots].sort((a,b)=>nav.distance(position,a.approach)-nav.distance(position,b.approach))[0];
        select(focused || nearby);
      }
    });
    window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => keys.clear());
    function move(dx,dy) {
      const next = {x:position.x+dx, y:position.y+dy};
      if (!nav.canWalkSegment(position,next)) return false;
      if (Math.abs(dx)+Math.abs(dy) > 0.01) {
        face = Math.abs(dx)>Math.abs(dy) ? (dx<0?'left':'right') : (dy<0?'back':'front');
      }
      Object.assign(position,next);
      return true;
    }
    function arrive(item, visit) {
      face = item.facing;
      if (visit) { onInteract(item.id); return; }
      const id = poseByFurnishing[item.id];
      if (id) {
        setPose(id);
        idlePose = true;
      }
      whisper.textContent = whisperFor(item.id, {
        ...getMemory?.(), weather:sky.weather, period:window.RoseAtmosphere.periodAt(new Date().getHours()),
        scent, garment, lantern
      });
      element('i','rose-nameplate-art',whisper).setAttribute('aria-hidden','true');
      const resting = POSES[pose]?.sprite;
      const headX = resting ? resting.left + resting.width / 2 : position.x;
      const headY = resting?.top ?? position.y - 139 * actorDepth(position.y);
      whisper.style.setProperty('--anchor-x', headX + 'px');
      whisper.style.setProperty('--head-y', headY + 'px');
      whisper.hidden = false;
      bubbleUntil = performance.now() + 4500;
    }
    function advance(dt) {
      const speed = 185*dt;
      if (keys.size) {
        let x=0, y=0;
        for (const key of keys) { x+=directions[key][0]; y+=directions[key][1]; }
        const length = Math.hypot(x,y);
        if (!length) return false;
        const dx = speed*x/length, dy = speed*y/length;
        return move(dx,dy) || (dx && move(dx,0)) || (dy && move(0,dy));
      }
      if (!path.length) return false;
      const dest = path[0], length = nav.distance(position,dest);
      if (length <= speed) {
        move(dest.x-position.x,dest.y-position.y); path.shift();
        if (!path.length && arrival) {
          const {item, visit} = arrival;
          arrival = null;
          arrive(item,visit);
        }
      } else {
        move((dest.x-position.x)*speed/length,(dest.y-position.y)*speed/length);
      }
      return true;
    }
    function wander() {
      postponeIdle();
      if (reduced.matches) return;
      setPose('stand');
      const choices = stops.filter(item => item && nav.distance(position,item.approach)>64);
      const stop = choices[Math.floor(Math.random()*choices.length)];
      if (stop) go(stop.approach,stop);
    }
    function frame(now,dt) {
      if (!active) return;
      if (now > bubbleUntil) whisper.hidden = true;
      if (pose !== 'stand') {
        if (!reduced.matches) poseElapsed += dt;
        paintPose();
        if (idlePose && !blocked && !bedside && now >= idleAt) wander();
        return;
      }
      if (blocked || bedside) return;
      const wasMoving = moving;
      const tookStep = advance(dt);
      if (pose !== 'stand') return false;
      moving = Boolean(tookStep && active && !blocked && !bedside);
      if (moving) {
        const beat = Math.floor(stride*3.5);
        stride += dt;
        if (Math.floor(stride*3.5) !== beat) footstep?.();
      } else if (wasMoving) postponeIdle();
      else if (now >= idleAt) wander();
      if (moving || wasMoving) paintActor();
      return moving || wasMoving;
    }
    function sync() {
      keys.clear(); moving = false;
      rippleAnimation?.cancel();
      if (pose === 'stand') input();
      paintActor();
      const available = active && !blocked && !bedside;
      buttons.inert = !available;
      surface.classList.toggle('rose-input-paused',!available);
      surface.classList.toggle('rose-inactive',!active);
      sky.setActive(active);
      sky.invalidate();
    }
    whisper.hidden = true;
    sync();
    return {
      setActive(value) {
        if (active === value) return;
        active = value; if (active) loadArt();
        sync();
      },
      setBlocked(value) {
        if (blocked === value) return;
        blocked = value; path = []; arrival = null; sync();
      },
      setHints(value) { surface.classList.toggle('rose-show-hints',value); },
      setMusic(value) { notes.classList.toggle('rose-playing',value); },
      setBedside(value) {
        if (bedside === value) return;
        bedside = value;
        if (value) {
          setPose('bed');
          idlePose = false;
        } else {
          Object.assign(position,poseItems.bed.approach);
          face = 'front';
          setPose('stand');
        }
        path = []; arrival = null; sync();
      },
      get pose() { return pose; },
      setPose,
      get weather() { return sky.weather; },
      setWeather(id) {
        sky.setWeather(id);
        if (!sky.supported) atmosphere.dataset.weather = sky.weather;
      },
      setScent(id) { scent = id; sky.setScent(id); },
      setWardrobe(state) {
        const prev = garment;
        garment = state?.equipped;
        lantern = Boolean(state?.accessories?.includes('brass_lantern'));
        sky.setLantern(lantern);
        if (isDarkGarment() && loaded) loadDarkArt();
        if (prev !== garment) {
          frameKey = '';
          poseFrame = -1;
          paintActor();
          if (pose !== 'stand') syncPoseArt();
        }
      },
      spark:sky.spark
    };
  }
  const api = {create,whisperFor,POSES};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RoseMovement = api;
})();
