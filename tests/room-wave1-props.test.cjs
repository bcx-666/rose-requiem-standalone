const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const study = path.join(__dirname, '..', 'study');
const read = file => fs.readFileSync(path.join(study, file), 'utf8');
const html = read('index.html');
const loaded = [...html.matchAll(/(?:src|href)="(room-sanctuary\/[^"]+\.(?:js|css))"/g)].map(match => match[1]);

test('the private room loads the artwork and modules for every physical scene', () => {
  const assets = [
    'tea_table_bg.webp', 'tea_cup_damask.webp', 'tea_cup_earl.webp', 'tea_cup_oolong.webp',
    'tea_dessert_macaron.webp', 'tea_dessert_scone.webp', 'tea_dessert_pear.webp',
    'gramophone_stage_bg.webp', 'vinyl_disc.webp', 'vinyl_cover_rain.webp', 'vinyl_cover_hearth.webp',
    'vinyl_cover_moon.webp', 'vinyl_cover_rose.webp', 'bookshelf_bg.webp', 'storybook_open_bg.webp',
    'book_cover_letter.webp', 'book_cover_music.webp', 'book_cover_winter.webp'
  ];
  const source = loaded.map(read).join('\n');
  for (const name of assets) {
    assert.ok(source.includes(name), name + ' must be referenced by an active module');
    assert.ok(fs.statSync(path.join(study, 'assets/room/props', name)).size > 0);
  }
  const controller = loaded.indexOf('room-sanctuary/room-sanctuary.js');
  for (const module of ['audio', 'gramophone', 'tea', 'story-library', 'story']) {
    const at = loaded.indexOf('room-sanctuary/' + module + '.js');
    assert.ok(at >= 0 && at < controller, module);
  }
});

test('only physical sheets use the wide bezel and the room canvas has no outer focus frame', () => {
  const integration = read('integration.css');
  const css = read('room-sanctuary/room-sanctuary.css');
  const bezel = read('room-sanctuary/props-scenes.css');
  const nav = read('navigation.css');
  assert.match(integration, /\.room-page\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*radial-gradient/);
  assert.match(nav, /body\[data-view="room"\] \.app-frame\s*\{[^}]*padding: 0 8px 8px/);
  assert.match(css, /#room-sheet:focus,\s*#room-sheet:focus-visible\s*\{\s*outline: none/);
  assert.doesNotMatch(css, /#rose-stage:focus-visible\s*\{[^}]*outline:\s*2px/);
  assert.match(css, /#room-sheet :is\([^)]*button[^)]*\):focus-visible\s*\{\s*outline: 2px solid/);
  for (const scene of ['tea', 'gramophone', 'bookshelf', 'storybook']) {
    assert.ok(bezel.includes('[data-scene="' + scene + '"]'), scene);
  }
  assert.match(read('room-sanctuary/room-sanctuary.js'), /delete sheet\.dataset\.scene/);
});
