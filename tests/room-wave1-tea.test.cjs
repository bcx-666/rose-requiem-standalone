const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const room = require('../study/room-sanctuary/room-sanctuary-data.js');

const profiles = {
  openai: {endpoint:'/v1/chat/completions', delta: text => ({choices:[{delta:{content:text}}]}), final:{choices:[{message:{content:'回信'}}]}},
  responses: {endpoint:'/v1/responses', delta: delta => ({type:'response.output_text.delta',delta}), final:{output:[{content:[{type:'output_text',text:'回信'}]}]}},
  anthropic: {endpoint:'/v1/messages', delta: text => ({type:'content_block_delta',delta:{type:'text_delta',text}}), final:{content:[{type:'text',text:'回信'}]}},
  gemini: {endpoint:'/models/{model}:generateContent?extra=1', delta: text => ({candidates:[{content:{parts:[{thought:true,text:'hidden'}, {text}]}}]}), final:{candidates:[{content:{parts:[{text:'回信'}]}}]}}
};
const config = format => ({model:'test-model', apiKey:'test-only', format, endpoint:'https://example.invalid'+profiles[format].endpoint});
const history = [{role:'user',content:'请坐。'}];
function memoryStorage() {
  const records = new Map();
  return {getItem:key => records.get(key) ?? null, setItem:(key,value) => records.set(key,value)};
}

test('the three signature teas extend to nine distinct illustrated pairings', () => {
  const reactions = new Set();
  for (const tea of room.teas) for (const dessert of room.desserts) {
    const pair = room.teaPairing(tea.id,dessert.id);
    assert.ok(pair.label.includes(tea.label) && pair.label.includes(dessert.label));
    reactions.add(pair.reaction);
  }
  assert.equal(reactions.size,9);
  assert.ok(room.pairings.every(p => reactions.has(p.reaction)));
  assert.equal(room.teaPairing('missing','pear'),null);
});

for (const [format, protocol] of Object.entries(profiles)) {
  test(format + ' delivers deltas before EOF across split UTF-8 and split SSE boundaries', async t => {
    let controller, begin;
    const first = new Promise(resolve => { begin = resolve; });
    const stream = new ReadableStream({start(c) { controller = c; }});
    const fetchStub = t.mock.method(globalThis,'fetch',async () =>
      new Response(stream, {headers:{'Content-Type':'text/event-stream; charset=utf-8'}}));
    const received = [];
    const pending = room.streamModelReply(config(format),history,undefined,'测试',450,chunk => {
      received.push(chunk);
      begin();
    });
    const encoder = new TextEncoder();
    const event = text => 'data: ' + JSON.stringify(protocol.delta(text)) + '\r\n\r\n';
    const bytes = encoder.encode(': heartbeat\r\n\r\n'+event('慢'));
    for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
    await first;
    assert.deepEqual(received,['慢']);
    const terminal = {
      openai: {choices:[{delta:{},finish_reason:'stop'}]},
      responses:{type:'response.completed',response:protocol.final},
      anthropic:{type:'message_stop'},
      gemini:{candidates:[{finishReason:'STOP'}]}
    };
    controller.enqueue(encoder.encode(event('慢来。')+'data: '+JSON.stringify(terminal[format])+'\n\n'));
    controller.close();
    assert.equal(await pending,'慢慢来。');
    assert.deepEqual(received,['慢','慢来。']);
    const [url, options] = fetchStub.mock.calls[0].arguments;
    const request = JSON.parse(options.body);
    const limit = {openai:request.max_completion_tokens, responses:request.max_output_tokens,
      anthropic:request.max_tokens, gemini:request.generationConfig?.maxOutputTokens};
    assert.equal(limit[format],450);
    if (format === 'gemini') assert.match(url,/test-model:streamGenerateContent\?extra=1&alt=sse$/);
    else assert.equal(JSON.parse(options.body).stream, true);
    assert.equal(options.redirect,'error');
  });
  test(format + ' accepts non-streaming JSON from a proxy without resending', async t => {
    const stub = t.mock.method(globalThis,'fetch',async () => Response.json(protocol.final));
    const chunks = [];
    assert.equal(await room.streamModelReply(config(format),history,null,'测试',450,text => chunks.push(text)), '回信');
    assert.deepEqual(chunks,['回信']);
    assert.equal(stub.mock.callCount(),1);
  });
}

test('an SSE error interrupts a partial reply instead of persisting it as complete', async t => {
  const packet = 'data: {"type":"response.output_text.delta","delta":"半句"}\n\nevent: error\ndata: {"message":"interrupted"}\n\n';
  t.mock.method(globalThis,'fetch',async () => new Response(packet,{headers:{'content-type':'text/event-stream'}}));
  const chunks = [];
  await assert.rejects(room.streamModelReply(config('responses'),history,null,'测试',450,x=>chunks.push(x)));
  assert.deepEqual(chunks,['半句']);
});

test('a partial event stream without a terminal event remains retryable even on a clean HTTP EOF', async t => {
  const response = new Response('data: {"choices":[{"delta":{"content":"半句"}}]}\n\n',
    {headers:{'content-type':'text/event-stream'}});
  t.mock.method(globalThis,'fetch',async () => response);
  const chunks = [];
  await assert.rejects(room.streamModelReply(config('openai'),history,null,'测试',450,x=>chunks.push(x)),/中断/);
  assert.deepEqual(chunks,['半句']);
});

test('idle deadline renews on a heartbeat and aborts a stalled stream after 45 seconds', async t => {
  const timers = new Map();
  t.mock.method(globalThis,'setTimeout',(action, delay) => {
    const id = Symbol('idle');
    timers.set(id, {action, delay});
    return id;
  });
  t.mock.method(globalThis,'clearTimeout',id => timers.delete(id));
  let upstream;
  t.mock.method(globalThis,'fetch',async (url, {signal}) => {
    const stream = new ReadableStream({start(controller) { upstream = controller; }});
    signal.addEventListener('abort', () => upstream.error(new Error('fixture timeout')));
    return new Response(stream, {headers:{'Content-Type':'text/event-stream'}});
  });
  const result = room.streamModelReply(config('openai'),history,null,'测试',450);
  await new Promise(resolve => setImmediate(resolve));
  const [initial] = timers.keys();
  upstream.enqueue(new TextEncoder().encode(': heartbeat\n\n'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(timers.size,1);
  assert.ok(!timers.has(initial));
  const [current] = timers.values();
  assert.equal(current.delay,45000);
  current.action();
  await assert.rejects(result, /fixture timeout/);
  assert.equal(timers.size,0);
});

test('tea history restores selection, caps messages, drops unknown fields, and accepts a reset', () => {
  const storage = memoryStorage();
  const messages = Array.from({length:60},(_,i) => ({role:'user',content:String(i),retry:i===59,apiKey:'never-save'}));
  room.saveTeaState({tea:'oolong', dessert:'scone',seated:true,history:messages}, storage);
  const saved = room.loadTeaState(storage);
  assert.deepEqual([saved.tea,saved.dessert,saved.seated],['oolong','scone',true]);
  assert.deepEqual(saved.history.map(m=>m.content),messages.slice(-40).map(m=>m.content));
  assert.equal(saved.history.at(-1).retry,true);
  assert.doesNotMatch(storage.getItem('rose_requiem_room_v1/tea/history'),/never-save/);
  const readOnly = {getItem:storage.getItem,setItem() { throw new Error('storage full'); }};
  room.saveTeaState({...saved,tea:'earl'},readOnly);
  assert.equal(room.loadTeaState(readOnly).tea,'earl');
  room.saveTeaState({},storage);
  assert.deepEqual(room.loadTeaState(storage),{tea:'damask',dessert:'macaron',seated:false,history:[]});
});

function chatFixture() {
  class Element {
    constructor(tag) {
      this.tag = tag; this.children = []; this.dataset = {}; this.attributes = {};
      this.textContent = ''; this.value = ''; this.hidden = false;
      this.classList = {add: name => { this.className += ' '+name; }};
    }
    setAttribute(key,value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    append(...nodes) {
      for (const node of nodes) {
        if (typeof node === 'string') this.textContent += node;
        else { this.children.push(node); node.parent = this; }
      }
    }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    after(node) { this.parent.children.splice(this.parent.children.indexOf(this)+1,0,node); node.parent=this.parent; }
    querySelector(tag) { return this.children.find(n => n.tag === tag); }
    get firstElementChild() { return this.children[0]; }
    focus() {}
  }
  const storage = memoryStorage(), body = new Element('div');
  const window = {RoseRoomData:{
    ...room, loadTeaState:()=>room.loadTeaState(storage), saveTeaState:s=>room.saveTeaState(s,storage),
    readAIConfig:async()=>config('openai')
  }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../study/room-sanctuary/tea.js'),'utf8'),
    {window,document:{createElement: tag => new Element(tag)},AbortController});
  function nodes(parent = body) { return [parent,...parent.children.flatMap(nodes)]; }
  function open() { body.replaceChildren(); window.RoseTea.open(body,new AbortController().signal,{}); }
  return {data:window.RoseRoomData,open,load:()=>room.loadTeaState(storage),nodes,
    label:text => nodes().find(n=>n.textContent===text), tag:tag => nodes().find(n=>n.tag===tag)};
}

test('a failed message keeps compose enabled and offline topics usable; retry survives reopening without duplicating the user turn', async () => {
  const ui = chatFixture();
  ui.open(); ui.label('入座品茶').onclick();
  ui.data.streamModelReply = async () => { throw Error('fixture'); };
  ui.tag('input').value = '再坐一会。';
  ui.tag('form').onsubmit({preventDefault(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(ui.tag('form').hidden,false);
  assert.ok(!ui.tag('input').disabled && !ui.label('递上').disabled);
  assert.ok(ui.label('再递一次'));
  ui.label('雨夜心事').onclick();
  assert.ok(ui.label('想听清雨声'));
  ui.open();
  ui.data.streamModelReply = async (_,messages,signal,instruction,limit,onDelta) => {
    assert.equal(messages.at(-1).content,'再坐一会。');
    onDelta('好'); return '好。';
  };
  await ui.label('再递一次').onclick();
  const messages = ui.load().history;
  assert.equal(messages.filter(m=>m.content==='再坐一会。').length,1);
  assert.equal(messages[messages.findIndex(m=>m.content==='再坐一会。')+1].content,'好。');
  assert.ok(!ui.label('再递一次'));
});
