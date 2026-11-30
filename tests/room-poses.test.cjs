const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const navigation = require('../study/room-sanctuary/navigation.js');
const {POSES} = require('../study/room-sanctuary/movement.js');
const data = require('../study/room-sanctuary/room-sanctuary-data.js');

const expected = {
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
};
const approaches = {fireside:[1102,522], tea:[550,667], bed:[480,495]};
const noop = () => {};
const script = name => fs.readFileSync(path.join(__dirname, '../study/room-sanctuary', name + '.js'), 'utf8');

function fixture({reduced = false, delayed = false, room = false, random = 0} = {}) {
  let now = 0, nextFrame = 0, movement, options;
  const nodes = [], images = new Map(), frames = new Map(), visits = [];
  class Element {
    constructor(tag) {
      this.tag = tag;
      this.children = [];
      this.dataset = {};
      this.style = {setProperty(name,value) { this[name] = value; }};
      this.classes = new Set();
      this.classList = {
        add: name => this.classes.add(name),
        remove: name => this.classes.delete(name),
        contains: name => this.classes.has(name),
        toggle: (name,value) => value ? this.classes.add(name) : this.classes.delete(name)
      };
      this.events = {};
      nodes.push(this);
    }
    addEventListener(event, callback) { this.events[event] = callback; }
    setAttribute(name, value) { this[name] = value; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    get firstElementChild() { return this.children[0]; }
    descendants() { return [this, ...this.children.flatMap(child => child.descendants())]; }
    querySelectorAll() { return []; }
    querySelector(selector) {
      return this.descendants().find(node => selector === node.tag || selector === '.' + node.className);
    }
    contains(node) { return this.descendants().includes(node); }
    focus() { document.activeElement = this; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    animate() { return {cancel:noop}; }
    getBoundingClientRect() { return {left:0,top:0,width:1672,height:941}; }
    getContext() {
      const calls = {draws:[], translations:[], gradients:[]};
      this.drawing = calls;
      return {
        clearRect:noop, beginPath:noop, moveTo:noop, lineTo:noop, closePath:noop,
        clip:noop, fillRect:noop, arc:noop, ellipse:noop, fill:noop, stroke:noop, save:noop, restore:noop,
        rotate:noop, scale:noop,
        translate:(...args) => calls.translations.push(args),
        createRadialGradient:(...args) => { calls.gradients.push(args); return {addColorStop:noop}; },
        drawImage:(image,...rect) => calls.draws.push([image.src.split('/').at(-1),...rect])
      };
    }
  }
  const ids = new Map();
  function node(id) {
    if (!ids.has(id)) ids.set(id, new Element('div'));
    return ids.get(id);
  }
  const document = {
    body:new Element('body'), baseURI:'http://localhost/study/', events:{},
    createElement:tag => new Element(tag), getElementById:node,
    querySelector:() => new Element('button'),
    addEventListener(event, callback) { this.events[event] = callback; }
  };
  const stage = node('rose-stage');
  const motionListeners = [];
  const motion = {
    matches:reduced, addEventListener(_event,callback) { motionListeners.push(callback); }
  };
  class Image {
    get naturalWidth() { return this.src.includes('_walk_sheet') ? 0 : 1024; }
    set src(value) {
      this.url = value;
      images.set(value.split('/').at(-1),this);
      if (!delayed || (!value.includes('/poses/') && !value.includes('/props/'))) this.onload();
    }
    get src() { return this.url; }
  }
  const keys = {};
  const window = {
    RoseNavigation:navigation, localStorage:null,
    addEventListener(event, callback) { keys[event] = callback; },
    requestAnimationFrame(callback) { frames.set(++nextFrame,callback); return nextFrame; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout:noop, clearTimeout:noop
  };
  const observer = class { observe() {} };
  const math = Object.create(Math);
  math.random = () => random;
  const context = vm.createContext({
    window, document, Image, URL, AbortController, Math:math,
    performance:{now:() => now}, matchMedia:() => motion,
    ResizeObserver:observer, MutationObserver:observer,
    setTimeout:noop, clearTimeout:noop, setInterval:noop, clearInterval:noop
  });
  for (const name of ['atmosphere','movement']) vm.runInContext(script(name),context);
  const createSky = window.RoseAtmosphere.create;
  window.RoseAtmosphere.create = (canvas, config) => {
    options = config;
    return createSky(canvas,config);
  };
  if (room) {
    const cue = new Element('span'), scrim = new Element('div');
    cue.className = 'room-continue'; scrim.className = 'room-scrim';
    node('room-dialogue').append(cue);
    node('room-page').append(scrim);
    const form = new Element('form');
    form.append(new Element('input'));
    node('story-free').append(form);
    const {create} = window.RoseMovement;
    Object.assign(window,{
      RoseMovement:{create: (...args) => movement = create(...args)},
      RoseRoomData:data,
      RoseRoomAudio:{create:() => new Proxy({}, {get:() => noop})},
      RoseStoryStage:{createPortraits:() => noop, textPages:text => [text]},
      RoseStoryData:{saveSession:() => true},
      RoseTea:{open:noop},
      RoseStoryLibrary:{create({show,play}) {
        return {setup() {
          const button = new Element('button');
          button.onclick = () => play({
            title:'炉火', mode:'offline', target:3,
            acts:[{atmosphere:'hearth',mood:'neutral',narration:'炉火照亮了书页。',choices:['继续']}]
          });
          show('炉边夜话').body.append(button);
        }};
      }}
    });
    for (const name of ['story','room-sanctuary']) vm.runInContext(script(name),context);
    window.PaperRoomSanctuary.setActive(true);
    node('room-dialogue').onclick();
  } else {
    movement = window.RoseMovement.create(stage,id => visits.push(id));
    movement.setActive(true);
  }
  const find = className => nodes.find(node => node.className === className);
  const drawing = find('rose-pose-sprite').drawing;
  function tick(ms) {
    const end = now + ms;
    while (now < end) {
      now = Math.min(end,now + 50);
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(now);
    }
  }
  function key(key, event = 'keydown') {
    keys[event]({target:stage,key,preventDefault:noop});
  }
  function select(id) {
    nodes.find(node => node.dataset.roomHotspot === id).events.click({stopPropagation:noop});
  }
  function floor(x,y) {
    const target = find('rose-floor');
    target.events.click({target,clientX:x,clientY:y});
  }
  return {
    movement, options, stage, document, node, find, frames, tick, key, select, floor, visits, drawing,
    load:file => images.get(file).onload(),
    setReduced(value) {
      motion.matches = value;
      for (const callback of motionListeners) callback();
    },
    index() {
      const [,x,y] = drawing.draws.at(-1);
      return x / 512 + y / 256;
    }
  };
}

test('pose metadata preserves the production coordinates, sequence and asset names', () => {
  assert.deepEqual(POSES,expected);
});

test('changing pose places both layers and snaps to the walkable return approach', () => {
  const {movement,options,find} = fixture();
  const poseStage = find('rose-pose-stage'), walker = find('rose-walker');
  const sprite = find('rose-pose-sprite'), overlay = find('rose-pose-overlay');
  assert.deepEqual(poseStage.children.map(node => node.className),
    ['rose-pose-sprite','rose-pose-overlay','rose-pose-fx']);
  assert.equal(poseStage['aria-hidden'],'true');
  for (const [id, config] of Object.entries(expected)) {
    movement.setPose(id);
    assert.equal(movement.pose,id);
    assert.equal(poseStage.dataset.pose,id);
    assert.equal(poseStage.hidden,false);
    assert.equal(walker.hidden,true);
    for (const [layer,rect] of [[sprite,config.sprite],[overlay,config.overlay]]) {
      for (const key of ['left','top','width','height']) assert.equal(layer.style[key],rect[key] + 'px');
    }
    assert.equal(overlay.src,'http://localhost/study/assets/room/props/' + config.overlay.file);
    assert.deepEqual([sprite.width,sprite.height],[256,256]);
    assert.deepEqual([options.position.x,options.position.y],approaches[id]);
    assert.ok(navigation.isWalkable(options.position));
  }
  movement.setPose('invalid');
  movement.setPose(['stand']);
  assert.equal(movement.pose,'bed');
  movement.setPose('stand');
  assert.equal(poseStage.hidden,true);
  assert.equal(walker.hidden,false);
  assert.deepEqual([options.position.x,options.position.y],approaches.bed);
});

test('late art keeps the walker visible until both layers of the current pose are ready', () => {
  const {movement,find,load,index,drawing} = fixture({delayed:true});
  movement.setPose('fireside');
  movement.setPose('tea');
  assert.equal(movement.pose,'tea');
  const stage = find('rose-pose-stage');
  for (const art of [expected.fireside.sprite,expected.fireside.overlay,expected.tea.sprite]) load(art.file);
  assert.equal(stage.hidden,true);
  assert.equal(find('rose-walker').hidden,false);
  assert.equal(drawing.draws.length,0);
  load(expected.tea.overlay.file);
  assert.equal(stage.hidden,false);
  assert.equal(stage.dataset.pose,'tea');
  assert.equal(index(),0);
  assert.deepEqual(drawing.draws.at(-1),[expected.tea.sprite.file,0,0,512,512,0,0,256,256]);
});

test('all discrete frame sequences loop while dialogs block walking and Goodnight uses the bed pose', () => {
  for (const [id, config] of Object.entries(expected)) {
    const {movement,options,frames,tick,index,drawing,key,floor,select} = fixture();
    tick(50);
    movement.setBlocked(true);
    if (id === 'bed') movement.setBedside(true); else movement.setPose(id);
    assert.equal(movement.pose,id);
    assert.equal(index(),config.sequence[0]);
    assert.ok(options.needsMovementFrames());
    key('w'); floor(800,576); select('window');
    let draws = 1;
    for (const [offset, frame] of [...config.sequence.slice(1),config.sequence[0]].entries()) {
      tick(config.beat * 1000 + (offset === 0 ? 5 : 0));
      assert.equal(index(),frame,id);
      if (frame !== config.sequence[offset]) draws++;
      assert.equal(drawing.draws.length,draws);
    }
    assert.deepEqual([options.position.x,options.position.y],approaches[id]);
    movement.setActive(false);
    tick(1000);
    assert.equal(frames.size,0);
    assert.equal(drawing.draws.length,draws);
  }
});

test('reduced motion restores frame zero and releases the animation frame', () => {
  const {movement,options,frames,tick,index,setReduced} = fixture();
  tick(50);
  movement.setBedside(true);
  tick(1200);
  assert.equal(index(),1);
  setReduced(true);
  tick(50);
  assert.equal(index(),0);
  assert.equal(options.needsMovementFrames(),false);
  assert.equal(frames.size,0);
  movement.setBedside(false);
  movement.setPose('tea');
  tick(5000);
  assert.equal(index(),0);
  assert.equal(frames.size,0);
});

test('floor, movement keys and other hotspots stand her up, and same-hotspot visits fire at once', () => {
  const {movement,options,visits,floor,key,select,tick} = fixture();
  movement.setPose('bed');
  floor(673,86);
  assert.equal(movement.pose,'bed');
  floor(800,576);
  assert.equal(movement.pose,'stand');
  for (const letter of ['w','a','s','d']) {
    movement.setPose('fireside');
    key(letter);
    assert.equal(movement.pose,'stand');
    key(letter,'keyup');
  }
  movement.setPose('tea');
  select('window');
  assert.equal(movement.pose,'stand');
  assert.deepEqual(visits,[]);
  tick(9000);
  assert.deepEqual(visits,['window']);
  for (const [id, config] of Object.entries(expected)) {
    movement.setPose(id);
    select(config.furnishing);
    assert.equal(movement.pose,'stand');
    assert.equal(visits.at(-1),config.furnishing);
    assert.deepEqual([options.position.x,options.position.y],approaches[id]);
  }
  assert.equal(visits.length,4);
});

test('idle arrivals use the pose artwork for whispers and get up for the next wander', () => {
  for (const [id,random] of [['tea',.5],['fireside',.8],['bed',.99]]) {
    const {movement,find,tick,visits} = fixture({random});
    for (let i = 0; i < 400 && movement.pose === 'stand'; i++) tick(50);
    assert.equal(movement.pose,id);
    const whisper = find('rose-whisper');
    assert.equal(whisper.style['--head-y'],expected[id].sprite.top + 'px');
    assert.ok(whisper.textContent);
    assert.deepEqual(visits,[]);
    tick(18000 + random*8000 - 100);
    assert.equal(whisper.hidden,true);
    assert.equal(movement.pose,id);
    tick(150);
    assert.equal(movement.pose,'stand');
  }
});

test('the lantern follows the walker or the seat and gives way to a soft bed light', () => {
  const {movement,find,tick} = fixture({reduced:true});
  const {translations,gradients} = find('rose-atmosphere-canvas').drawing;
  movement.setWardrobe({accessories:['brass_lantern']});
  tick(50);
  assert.deepEqual(translations.at(-1),[708,465]);
  for (const id of ['fireside','tea']) {
    movement.setPose(id);
    tick(50);
    assert.deepEqual(translations.at(-1),[expected[id].lantern.x,expected[id].lantern.y]);
  }
  movement.setPose('bed');
  translations.length = 0;
  tick(50);
  assert.deepEqual(translations,[]);
  assert.deepEqual(gradients.at(-1),[284,293,0,284,293,95]);
});

test('room menus activate the poses and keep the Goodnight button first', () => {
  const {movement,options,node,select,tick} = fixture({room:true,reduced:true});
  const sheet = node('room-sheet');
  select('bed'); tick(5000);
  const bedActions = () => node('room-sheet-body').descendants().filter(node => node.tag === 'button');
  assert.deepEqual(bedActions().map(button => button.textContent),['晚安助眠模式','在床上小憩一会儿']);
  bedActions()[1].onclick();
  assert.equal(sheet.open,false);
  assert.equal(movement.pose,'bed');
  assert.match(node('room-announcement').textContent,/小憩/);
  select('bed');
  assert.equal(sheet.open,true);
  bedActions()[0].onclick();
  assert.equal(movement.pose,'bed');
  assert.equal(node('room-page').classList.contains('is-sleeping'),true);
  node('room-wake').onclick();
  assert.equal(movement.pose,'stand');
  assert.deepEqual([options.position.x,options.position.y],approaches.bed);
  node('room-dialogue').onclick();

  select('tea'); tick(5000);
  assert.equal(movement.pose,'tea');
  assert.equal(sheet.dataset.scene,'tea');
  node('room-sheet-close').onclick();
  assert.equal(movement.pose,'tea');
  tick(30000);
  assert.equal(movement.pose,'tea');
  select('fireside-chair'); tick(10000);
  assert.equal(movement.pose,'fireside');
  assert.equal(sheet.dataset.storySheet,'true');
  node('room-sheet-close').onclick();
  assert.equal(movement.pose,'fireside');
  select('fireside-chair');
  node('room-sheet-body').firstElementChild.onclick();
  assert.equal(node('story-theater').hidden,false);
  assert.equal(movement.pose,'fireside');
  node('story-exit').onclick();
  assert.equal(node('story-theater').hidden,true);
  assert.equal(movement.pose,'fireside');
});
