const {test} = require('node:test');
const assert = require('node:assert/strict');
const services = require('../study/room-sanctuary/story-services.js');

// This fixture exposes only the operations the theater may use. There is no
// put/delete/clear, versioned open, or schema management API.
function siteFixture(stores, postKey = 'id') {
  const calls = [];
  const factory = {
    open(name, version) {
      assert.equal(name, 'RoseRequiemDB');
      assert.equal(version, 1);
      const request = {result: {
        objectStoreNames: {contains: name => Object.hasOwn(stores, name)},
        close() { calls.push('close'); },
        transaction(names, mode) {
          calls.push([mode, ...names]);
          const tx = {objectStore(name) {
            assert.ok(names.includes(name));
            const records = stores[name];
            return {
              keyPath: name === 'posts' ? postKey : 'id',
              openCursor() {
                const req = {};
                let i = 0;
                function next() {
                  queueMicrotask(() => {
                    req.result = i < records.length ? {value: records[i++], continue: next} : null;
                    req.onsuccess();
                  });
                }
                next();
                return req;
              },
              get(id) {
                const req = {result: records.find(item => item.id === id)};
                queueMicrotask(() => req.onsuccess());
                return req;
              },
              add(record) {
                assert.equal(mode, 'readwrite');
                assert.equal(name, 'posts');
                assert.equal(records.some(item => item.id === record.id), false);
                records.push(structuredClone(record));
                calls.push('add');
              }
            };
          }};
          tx.abort = () => {};
          setImmediate(() => tx.oncomplete?.());
          return tx;
        }
      }};
      queueMicrotask(() => request.onsuccess());
      return request;
    }
  };
  return {factory, calls};
}

const bookmark = {
  id: '1780000000000_c43be5841d1e457e8bbfc4895a57b276',
  title: '玻璃温室', source: '典藏', endingTitle: '月下花期', quote: '灯下是春天。',
  acts: [
    {response: '', narration: '雨落在玻璃上。'},
    {response: '替她撑伞', narration: '她递来一封信 <摘录>。', isEnding: true}
  ]
};

test('the inspiration picker reads public Journal and Memories fields, excludes private shelves, and caps each list', async () => {
  const journal = {id:'j',title:'新信',content:'x'.repeat(800),created:50,updated:1000};
  const excluded = [
    {...journal,id:'lock',locked:true}, {...journal,id:'old',category:'🔒 密码日记本'},
    {...journal,id:'archived',aiWritten:true,author:'past'}
  ];
  const memory = {id:'m',title:'回忆',content:'全文',summary:'摘要',updated:1100};
  const stores = {
    posts:[...Array.from({length:20}, (_, i) => ({id:'p'+i,content:'手记',created:i})), journal, ...excluded],
    memories:[memory,{id:'legacy',oneLine:'一句话'},...['private','only','except','unknown']
      .map(visibility => ({...memory,id:visibility,visibility}))],
    apiConfigs:[{id:'past', archived:true, apiKey:'fixture-secret'}]
  };
  const before = structuredClone(stores);
  const {factory,calls} = siteFixture(stores);
  const entries = await services.readInspirations(factory);
  assert.deepEqual(calls,[['readonly','posts','memories','apiConfigs'],'close']);
  assert.deepEqual(stores,before);
  assert.equal(entries[0].id,'m');
  assert.equal(entries[0].excerpt,'摘要');
  assert.equal(entries[1].id,'j');
  assert.equal(entries[1].excerpt.length,600);
  assert.deepEqual(Object.keys(entries[1]).sort(),['excerpt','id','kind','title','updated']);
  assert.deepEqual(entries.filter(item => item.kind === 'memory').map(item => item.id),['m','legacy']);
  assert.equal(entries.filter(item => item.kind === 'journal').length,12);
  assert.equal(entries.some(item => [...excluded.map(x => x.id),'p0'].includes(item.id)),false);
  assert.doesNotMatch(JSON.stringify(entries),/fixture-secret/);
  assert.deepEqual(await services.readInspirations(siteFixture({memories:[]}).factory),[]);
});

test('Journal archival is append-only and idempotent, preserving user edits and unrelated posts', async () => {
  const original = {id:'post_1',content:'原有手记'};
  const posts = [structuredClone(original)];
  const {factory,calls} = siteFixture({posts});
  const expectedId = 'room_story_' + bookmark.id;
  const result = await services.archiveBookmark(bookmark, factory);
  assert.equal(result,expectedId);
  assert.equal(posts.length,2);
  assert.deepEqual(posts[0],original);
  const [entry] = posts.slice(1);
  assert.equal(entry.id,expectedId);
  assert.equal(entry.format,'txt');
  assert.equal(entry.locked,false);
  assert.equal(entry.title,bookmark.title);
  assert.equal(entry.category,'玫瑰庄园');
  assert.equal(entry.subtitle,'典藏 · 月下花期');
  assert.ok(Number.isFinite(entry.created) && entry.updated === entry.created);
  assert.match(entry.content,/第 1 幕[\s\S]*雨落在玻璃上。[\s\S]*第 2 幕[\s\S]*替她撑伞[\s\S]*<摘录>[\s\S]*「灯下是春天。」/);
  entry.content = '用户已改写';
  assert.equal(await services.archiveBookmark(bookmark,factory),result);
  assert.equal(entry.content,'用户已改写');
  assert.deepEqual(calls,[['readwrite','posts'],'add','close',['readwrite','posts'],'close']);
  delete entry.roomStoryBookmarkId;
  await assert.rejects(services.archiveBookmark(bookmark,factory),/已被占用/);
  assert.equal(entry.content,'用户已改写');
  assert.equal(posts.length,2);
});

test('uninitialized DB is aborted by both story operations and no work runs for an invalid bookmark', async () => {
  let aborted = 0;
  const factory = {open(name, version) {
    assert.equal(name,'RoseRequiemDB');
    assert.equal(version, 1);
    const req = {transaction:{abort() { aborted++; req.onerror(); }}};
    queueMicrotask(() => req.onupgradeneeded());
    return req;
  }};
  await assert.rejects(services.archiveBookmark(bookmark,factory), /未就绪/);
  await assert.rejects(services.readInspirations(factory), /未就绪/);
  await assert.rejects(services.archiveBookmark({...bookmark,id:"arbitrary'userID"},factory), /读完/);
  await assert.rejects(services.archiveBookmark({...bookmark,acts:[{}]},factory), /读完/);
  assert.equal(aborted,2);
});

test('incompatible Journal key path rejects archival before touching any post', async () => {
  const posts = [{id:'old',content:'保留'}];
  const before = structuredClone(posts);
  for (const otherKey of [null, 'uuid', ['id', 'author']]) {
    const {factory,calls} = siteFixture({posts},otherKey);
    await assert.rejects(services.archiveBookmark(bookmark,factory),/不兼容/);
    assert.deepEqual(calls,[['readwrite','posts'],'close']);
    assert.deepEqual(posts,before);
  }
});

test('a story model request carries only the selected excerpt, previous choices, and the current act', async t => {
  const fetch = t.mock.method(globalThis,'fetch',async () => ({
    ok:true, json:async () => ({choices:[{message:{content:'下一幕'}}]})
  }));
  const cfg = {endpoint:'https://local.test/chat',apiKey:'fixture-credential',format:'openai',model:'test'};
  const seed = {title:'选中的手记',excerpt:'花窗',hiddenNote:'不相关的记录'};
  const reply = await services.requestScene(cfg,{
    topic:'一封信',inspiration:seed,transcript:bookmark.acts,response:'叩响木门',epilogue:bookmark
  });
  const [url,options] = fetch.mock.calls[0].arguments;
  assert.equal(url,cfg.endpoint);
  assert.equal(reply,'下一幕');
  assert.equal(options.headers.Authorization,'Bearer fixture-credential');
  assert.equal(options.redirect,'error');
  const {messages} = JSON.parse(options.body);
  assert.match(messages[0].content,/独立三幕番外/);
  assert.match(messages[0].content,/第三幕必须收束/);
  assert.doesNotMatch(messages[0].content,/第五至七幕/);
  assert.match(messages[0].content,/endingTitle/);
  const context = JSON.parse(messages[1].content);
  assert.equal(context.act,3);
  assert.deepEqual(context.inspiration,{title:seed.title,excerpt:seed.excerpt});
  assert.equal(context.epilogue.ending,bookmark.endingTitle);
  assert.equal(messages.at(-1).content,'叩响木门');
  assert.match(options.body,/替她撑伞/);
  assert.doesNotMatch(options.body,/不相关的记录|fixture-credential/);
  await services.requestScene(cfg,{topic:'山茶',transcript:[]});
  const mainInstruction = JSON.parse(fetch.mock.calls[1].arguments[1].body).messages[0].content;
  assert.match(mainInstruction,/第五至七幕/);
  assert.doesNotMatch(mainInstruction,/独立三幕番外/);
});
