const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const books = require('../study/room-sanctuary/story-data.js');
const source = fs.readFileSync(path.join(__dirname, '../study/room-sanctuary/story-library.js'), 'utf8');

function fixture({bookmarks = [], draft = null} = {}) {
  class Element {
    constructor(tag) {
      this.tag = tag;
      this.children = [];
      this.textContent = '';
      this.className = '';
      this.classList = {add: name => { this.className += ' ' + name; }};
      this.attributes = {};
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    focus() { state.focused = this; }
    scrollIntoView() {}
  }
  const state = {body: new Element('div'), sounds: 0};
  function nodes(parent = state.body) { return [parent, ...parent.children.flatMap(nodes)]; }
  const document = {
    createElement: tag => new Element(tag),
    getElementById: id => nodes().find(node => node.id === id)
  };
  const data = {...books, loadSession: () => draft, listBookmarks: () => bookmarks};
  const window = {RoseStoryData: data, RoseStoryServices: {}};
  vm.runInNewContext(source, {window, document});
  const ui = window.RoseStoryLibrary.create({
    show(title, scene) {
      state.body.replaceChildren();
      state.scene = scene;
      return {body: state.body, signal: new AbortController().signal};
    },
    play(session) { state.session = session; },
    pageTurn() { state.sounds++; }
  });
  return {ui, state, nodes, byId: document.getElementById, text: value => nodes().find(node => node.textContent === value)};
}

function mark(ending = 0) {
  let session = books.startOffline('letter');
  while (!session.acts.at(-1).isEnding) {
    session = books.advanceOffline(session, session.acts.at(-1).choices[ending]);
  }
  return books.collectBookmark(session);
}

test('painted shelf maps all three covers, deduplicates canonical ending seals and resumes the matching draft', () => {
  const first = mark(), second = mark(1), draft = books.startOffline('letter');
  const {ui, state, nodes, byId, text} = fixture({bookmarks: [first, first, second], draft});
  ui.shelf();
  assert.equal(state.scene, 'bookshelf');
  assert.deepEqual(nodes().filter(node => node.tag === 'img').map(node => node.src.split('/').at(-1)),
    ['book_cover_letter.webp', 'book_cover_music.webp', 'book_cover_winter.webp']);
  assert.match(byId('story-volume-letter').attributes['aria-label'], /2 \/ 2/);
  assert.match(byId('story-volume-music').attributes['aria-label'], /0 \/ 2/);
  assert.ok(text('折角续读 · 《' + draft.title + '》'));
  byId('story-volume-letter').onclick();
  assert.equal(state.scene, 'storybook');
  assert.ok(text(first.quote));
  assert.ok(text(second.quote));
  text('放回书架').onclick();
  assert.equal(state.focused.id, 'story-volume-letter');
  byId('story-volume-letter').onclick();
  text('从折角继续').onclick();
  assert.equal(state.session, draft);
});

test('shelf tabs support arrow navigation, veiled endings and distinct new-book and draft actions', () => {
  const completed = mark();
  const {ui, state, byId, text} = fixture({bookmarks: [completed, {...completed, endingTitle: 'other'}]});
  ui.shelf();
  const right = {key:'ArrowRight', preventDefault() {}};
  byId('story-tab-0').onkeydown(right);
  assert.equal(state.focused.id, 'story-tab-1');
  assert.equal(byId('story-tab-1').attributes['aria-selected'], 'true');
  byId('story-tab-1').onkeydown({...right, key:'Home'});
  assert.equal(state.focused.id, 'story-tab-0');
  assert.match(byId('story-volume-letter').attributes['aria-label'], /1 \/ 2/);
  byId('story-volume-letter').onclick();
  assert.ok(text('未启封结局'));
  text('翻开第一幕').onclick();
  assert.equal(state.session.storyId, 'letter');
});

test('replay places the seal and first act on facing pages, then turns through successive pairs of acts', () => {
  const bookmark = mark();
  const {ui, state, byId, text} = fixture({bookmarks:[bookmark]});
  ui.shelf(1);
  byId('story-volume-' + bookmark.id).onclick();
  assert.equal(state.scene, 'storybook');
  assert.ok(text(bookmark.quote));
  assert.ok(text('第 1 幕'));
  assert.equal(text('上一页').disabled, true);
  assert.ok(text('1 / 4'));
  text('下一页').onclick();
  assert.ok(text('第 2 幕'));
  assert.ok(text('第 3 幕'));
  text('下一页').onclick();
  text('下一页').onclick();
  assert.equal(text('下一页').disabled, true);
  assert.ok(text('第 6 幕'));
  assert.equal(state.sounds, 4);
  assert.ok(text('续写番外'));
  assert.ok(text('一键归档进 Journal'));
  text('放回书架').onclick();
  assert.equal(state.focused.id, 'story-volume-' + bookmark.id);
});

test('long saved AI narration and free replies survive pagination without skipped text', () => {
  const bookmark = mark();
  const narration = '炉火暖着窗棂。'.repeat(120);
  const response = '🌹我想再听一会儿。'.repeat(50);
  bookmark.acts = [{response, narration}];
  const {ui, nodes, byId, text} = fixture({bookmarks:[bookmark]});
  ui.shelf(1);
  byId('story-volume-' + bookmark.id).onclick();
  let story = '', reply = '';
  for (;;) {
    for (const leaf of nodes().filter(node => node.className.startsWith('story-leaf'))) {
      if (!leaf.children.some(node => node.textContent === '第 1 幕')) continue;
      for (const part of leaf.children) {
        if (part.tag === 'p') story += part.textContent;
        if (part.tag === 'blockquote') reply += part.textContent;
      }
    }
    if (text('下一页').disabled) break;
    text('下一页').onclick();
  }
  assert.equal(story, narration);
  assert.equal(reply, '你的回应 · ' + response);
});
