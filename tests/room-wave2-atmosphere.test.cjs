const {test} = require('node:test');
const assert = require('node:assert/strict');
const navigation = require('../study/room-sanctuary/navigation.js');
const sky = require('../study/room-sanctuary/atmosphere.js');
const {whisperFor} = require('../study/room-sanctuary/movement.js');

test('floor clicks retain walkable coordinates and project nearby obstacles to reachable edges', () => {
  const walkable = {x:727.4,y:611.8};
  assert.deepEqual(navigation.nearestWalkable(walkable),walkable);
  assert.deepEqual(navigation.nearestWalkable({x:800,y:600}),{x:800,y:576});
  assert.equal(navigation.nearestWalkable({x:800,y:600},20),null);
  assert.equal(navigation.nearestWalkable({x:673,y:86}),null);
  assert.equal(navigation.nearestWalkable({x:NaN,y:0}),null);
  for (const p of [{x:1150,y:797},{x:750,y:603},{x:1380,y:730},{x:52,y:790}]) {
    const dest = navigation.nearestWalkable(p);
    assert.ok(navigation.isWalkable(dest));
    assert.deepEqual(navigation.findPath(navigation.spawn,dest).at(-1),dest);
  }
});

test('each furniture approach provides an arrival facing', () => {
  assert.deepEqual(Object.fromEntries(navigation.hotspots.map(h=>[h.id,h.facing])), {
    bed:'left', window:'back', fireplace:'back', 'fireside-chair':'right', desk:'back', bookshelf:'back',
    'wardrobe-west':'left', tea:'left', gramophone:'front', vanity:'right', 'wardrobe-east':'right'
  });
});

test('local light periods include each boundary and the midnight wrap', () => {
  const expected = {0:'midnight',4:'midnight',5:'dawn',9:'dawn',10:'afternoon',16:'afternoon',
    17:'dusk',19:'dusk',20:'midnight',23:'midnight'};
  for (const [hour,name] of Object.entries(expected)) assert.equal(sky.periodAt(Number(hour)),name);
});

test('idle whispers use weather, hour, perfume, clothing and collected titles', () => {
  for (const [weather,hint] of Object.entries({rain:'雨',storm:'雷',snow:'雪',clear:'星'})) {
    assert.ok(whisperFor('window',{weather}).includes(hint));
  }
  assert.match(whisperFor('vanity',{scent:'tuberose'}),/晚香玉/);
  assert.match(whisperFor('fireplace',{garment:'crimson_cape'}),/斗篷/);
  assert.match(whisperFor('fireplace',{garment:'lace_shawl'}),/披肩/);
  assert.match(whisperFor('tea',{period:'dawn'}),/晨茶/);
  assert.match(whisperFor('tea',{fortuneTitle:'露水手札'}),/《露水手札》/);
  assert.match(whisperFor('bookshelf',{bookmarkTitle:'雾中来信'}),/《雾中来信》/);
});

function fixture(reduced = false) {
  let next = 0, time = 0;
  const scheduled = new Map(), timers = new Map(), calls = [];
  const host = {
    requestAnimationFrame(fn) { scheduled.set(++next,fn); return next; },
    cancelAnimationFrame(id) { scheduled.delete(id); },
    setTimeout(fn) { timers.set(++next,fn); return next; },
    clearTimeout(id) { timers.delete(id); }
  };
  const gradient = {addColorStop(...args) {calls.push(['colorStop',...args]);}};
  const context = {createRadialGradient() { return gradient; }};
  for (const method of ['beginPath','moveTo','lineTo','closePath','save','restore','clip','fillRect',
    'arc','ellipse','stroke','fill','rotate','translate','scale','clearRect']) {
    context[method] = (...args) => calls.push([method,...args]);
  }
  const position = {x:600,y:430};
  const storage = {value:'snow',getItem() {return this.value;},setItem(key,v) {this.key=key;this.value=v;}};
  const engine = sky.create({getContext:()=>context},{
    position, motion:{matches:reduced,addEventListener() {}}, host, storage,
    advance:()=>false, needsMovementFrames:()=>false
  });
  function tick() {
    assert.equal(scheduled.size,1);
    const [id,callback] = scheduled.entries().next().value;
    scheduled.delete(id);
    calls.length=0;
    callback(time+=40);
  }
  return {engine,storage,scheduled,timers,calls,position,tick};
}

test('four weather presets draw and persist, with one frame source and no inactive work', () => {
  const {engine,storage,scheduled,tick,calls} = fixture();
  assert.equal(engine.weather,'snow');
  assert.equal(scheduled.size,0);
  engine.setActive(true);
  engine.setActive(true);
  for (const weather of ['rain','storm','snow','clear']) {
    engine.setWeather(weather);
    assert.equal(storage.key,'rose_requiem_room_v1/weather');
    assert.equal(sky.readWeather(storage),weather);
    tick();
    assert.ok(calls.some(([op])=>op === 'clip'));
    assert.ok(calls.some(([op])=>op === 'clearRect'));
  }
  engine.setWeather('invalid');
  assert.equal(engine.weather,'clear');
  engine.setActive(false);
  engine.spark(); engine.setScent('cedar');
  assert.equal(scheduled.size,0);
  assert.equal(sky.readWeather({getItem() {throw Error('unavailable');}}),'rain');
});

test('static mode redraws scent and tracked lantern after a change and then releases its frame', () => {
  const {engine,calls,position,tick,scheduled,timers} = fixture(true);
  engine.setActive(true);
  engine.setScent('tuberose');
  engine.setLantern(true);
  tick();
  assert.ok(calls.some(([op,zero,color])=>op==='colorStop' && zero===0 && color==='#cfa8e8'));
  assert.ok(calls.some(([op,x,y])=>op==='translate' && x===600 && y===415));
  assert.equal(scheduled.size,0);
  Object.assign(position,{x:840,y:510});
  engine.invalidate();
  tick();
  assert.ok(calls.some(([op,x,y])=>op==='translate' && x===840 && y===495));
  engine.setLantern(false); tick();
  assert.ok(!calls.some(([op,x])=>op==='translate' && x===840));
  assert.equal(scheduled.size,0);
  assert.equal(timers.size,1);
  engine.setActive(false);
  assert.equal(timers.size,0);
});

test('walking emits footsteps, projects clicks and visits scenic stops without opening their dialogs', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../study/room-sanctuary/movement.js'),'utf8');
  let clock = 0, controller, footsteps = 0, seenFace, opened;
  const nodes = [];
  function element() {
    const listeners = {};
    const node = {
      listeners, style:{setProperty() {}}, dataset:{}, classList:{add() {},toggle() {},remove() {}},
      append() {}, setAttribute() {}, focus() {}, contains:()=>false, matches:()=>false,
      animate:()=>({cancel() {}}),
      addEventListener(event,cb) { listeners[event]=cb; },
      getContext:()=>({clearRect() {},drawImage(_image,sourceX) { seenFace=sourceX; }}),
      getBoundingClientRect:()=>({left:0,top:0,width:1672,height:941})
    };
    nodes.push(node);
    return node;
  }
  const atmosphere = {periodAt:sky.periodAt,create(_canvas,options) {
    controller=options;
    return {weather:'snow',supported:true,setActive() {},invalidate() {}};
  }};
  class Still {
    set src(url) {
      // An installation can lack the optional animated sheet.
      this.naturalWidth=url.includes('walk_sheet') ? 0 : 1280;
      this.onload();
    }
  }
  const window = {RoseNavigation:navigation,RoseAtmosphere:atmosphere,addEventListener() {}};
  const math = Object.create(Math);
  math.random=()=>0; // Earliest idle tick, first scenic destination (the window).
  vm.runInNewContext(source,{
    window, document:{createElement:element,baseURI:'http://localhost/study/'}, URL, Image:Still,
    performance:{now:()=>clock}, matchMedia:()=>({matches:false,addEventListener() {}}), Math:math
  });
  const stage=element();
  const walker=window.RoseMovement.create(stage,id=>{opened=id;},{footstep:()=>footsteps++});
  const floor=nodes.find(n=>n.className==='rose-floor');
  const ripple=nodes.find(n=>n.className==='rose-floor-ripple');
  const whisper=nodes.find(n=>n.className==='rose-whisper');
  const advance=n=>{for (let i=0;i<n;i++) controller.advance(clock+=40,.04);};
  walker.setActive(true);
  floor.listeners.click({target:floor,clientX:800,clientY:600});
  assert.equal(ripple.style.left,'800px');
  assert.equal(ripple.style.top,'576px');
  advance(30);
  assert.equal(controller.position.x,800);
  assert.equal(controller.position.y,576);
  assert.ok(footsteps>0);
  advance(295); // 10 seconds of stillness, followed by the short walk to the glass.
  const windowStop = navigation.hotspots.find(h=>h.id==='window');
  assert.equal(controller.position.x,windowStop.approach.x);
  assert.equal(controller.position.y,windowStop.approach.y);
  assert.equal(seenFace,947); // Rear portrait crop.
  assert.match(whisper.textContent,/雪/);
  assert.equal(whisper.hidden,false);
  assert.equal(opened,undefined);
  walker.setBlocked(true);
  floor.listeners.click({target:floor,clientX:700,clientY:480});
  const stopped=footsteps;
  advance(40);
  assert.equal(footsteps,stopped);
  assert.equal(controller.position.x,windowStop.approach.x);
});
