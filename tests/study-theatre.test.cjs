const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const studyDir = path.join(root, 'study');

async function loadEngineModule() {
  return import(pathToFileURL(path.join(studyDir, 'theatre', 'theatre-engine.js')).href);
}

test('all 7 cinema action videos, 3 anchor stills, Live2D rig, and 13 UI assets exist', async () => {
  const { THEATRE_ACTIONS, THEATRE_STILLS, ASSET_BASE } = await loadEngineModule();
  assert.equal(Object.keys(THEATRE_ACTIONS).length, 7);

  for (const [id, spec] of Object.entries(THEATRE_ACTIONS)) {
    const abs = path.join(studyDir, spec.video);
    assert.ok(fs.existsSync(abs), `Missing video for ${id}: ${spec.video}`);
    assert.ok(fs.statSync(abs).size > 1_000_000, `Video too small for ${id}`);
  }

  for (const [state, rel] of Object.entries(THEATRE_STILLS)) {
    const abs = path.join(studyDir, rel);
    assert.ok(fs.existsSync(abs), `Missing still for ${state}: ${rel}`);
    assert.ok(fs.statSync(abs).size > 100_000, `Still too small for ${state}`);
  }

  const rigJson = path.join(studyDir, ASSET_BASE, 'rig', 'study_heroine.rose2d.json');
  const interJson = path.join(studyDir, ASSET_BASE, 'study_interaction.json');
  assert.ok(fs.existsSync(rigJson), 'Missing Live2D rig manifest');
  assert.ok(fs.existsSync(interJson), 'Missing Live2D interaction manifest');

  const uiAssets = [
    'seal_rose.webp',
    'seal_lamp.webp',
    'seal_watch.webp',
    'seal_casebook.webp',
    'seal_door.webp',
    'seal_gaze.webp',
    'seal_sound.webp',
    'dock_tray.webp',
    'whisper_plaque.webp',
    'knock_knocker.webp',
    'divider_filigree.webp',
    'corner_filigree.webp',
    'escutcheon_keyhole.webp',
  ];
  for (const name of uiAssets) {
    const abs = path.join(studyDir, 'assets', 'theatre-ui', name);
    assert.ok(fs.existsSync(abs), `Missing UI asset: ${name}`);
    assert.ok(fs.statSync(abs).size > 10_000, `UI asset too small: ${name}`);
  }
});

test('planActionSequence enforces lighting and presence continuity across all states', async () => {
  const { planActionSequence } = await loadEngineModule();

  assert.deepEqual(planActionSequence('empty', 'entrance'), ['entrance']);
  assert.deepEqual(planActionSequence('empty', 'toggle_presence'), ['entrance']);
  assert.deepEqual(planActionSequence('empty', 'watch_push'), ['entrance', 'watch_push']);
  assert.deepEqual(planActionSequence('empty', 'casebook_flip'), ['entrance', 'casebook_flip']);
  assert.deepEqual(planActionSequence('empty', 'rose_touch'), ['entrance', 'rose_touch']);
  assert.deepEqual(planActionSequence('empty', 'toggle_lamp'), ['entrance', 'lamp_off']);

  assert.deepEqual(planActionSequence('seated_warm', 'toggle_lamp'), ['lamp_off']);
  assert.deepEqual(planActionSequence('seated_warm', 'watch_push'), ['watch_push']);
  assert.deepEqual(planActionSequence('seated_warm', 'casebook_flip'), ['casebook_flip']);
  assert.deepEqual(planActionSequence('seated_warm', 'rose_touch'), ['rose_touch']);
  assert.deepEqual(planActionSequence('seated_warm', 'toggle_presence'), ['departure']);

  assert.deepEqual(planActionSequence('seated_moonlight', 'toggle_lamp'), ['lamp_on']);
  assert.deepEqual(planActionSequence('seated_moonlight', 'watch_push'), ['lamp_on', 'watch_push']);
  assert.deepEqual(planActionSequence('seated_moonlight', 'casebook_flip'), ['lamp_on', 'casebook_flip']);
  assert.deepEqual(planActionSequence('seated_moonlight', 'rose_touch'), ['lamp_on', 'rose_touch']);
  assert.deepEqual(planActionSequence('seated_moonlight', 'toggle_presence'), ['lamp_on', 'departure']);
});

test('study shell preserves original rainy-desk cover and mounts standalone Theatre view', () => {
  const html = fs.readFileSync(path.join(studyDir, 'index.html'), 'utf8');
  assert.match(html, /assets\/rain-desk-4k\.webp/);
  assert.match(html, /src="desk-motion\.js/);
  assert.match(html, /src="manor-voice\.js/);
  assert.match(html, /id="room-voice"/);
  assert.match(html, /href="theatre\/theatre\.css/);
  assert.match(html, /src="theatre\/bootstrap\.js/);
  assert.match(html, /href="\?view=theatre" data-page="theatre">Theatre<\/a>/);
  assert.match(html, /<section id="theatre-page" class="theatre-page" hidden/);

  const theatreUi = fs.readFileSync(path.join(studyDir, 'theatre', 'theatre-ui.js'), 'utf8');
  assert.doesNotMatch(theatreUi, /theatre-now-playing|theatre-skip-btn/);
  assert.match(theatreUi, /id="btn-theatre-voice"/);
  assert.match(theatreUi, /id="theatre-wing-bleed"/);
});

test('manor-voice supports Gemini Live setup, Settings persistence, and Sanctuary/Theatre readiness', () => {
  const voice = require(path.join(studyDir, 'manor-voice.js'));
  const backing = new Map();
  const mockStorage = {
    getItem: k => (backing.has(k) ? backing.get(k) : null),
    setItem: (k, v) => backing.set(k, String(v)),
  };

  // Default Gemini Live without API key is not ready yet
  const beforeSanct = voice.getScopeAvailability('sanctuary', mockStorage);
  const beforeTheatre = voice.getScopeAvailability('theatre', mockStorage);
  assert.equal(beforeSanct.ready, false);
  assert.equal(beforeTheatre.ready, false);

  // Saving Gemini Live key makes BOTH Sanctuary & Theatre ready
  const saved = voice.saveConfig({
    provider: 'gemini-live',
    model: 'gemini-3.8-live',
    voiceName: 'Aoede',
    apiKey: 'AIza-demo-test-token',
    enabledSanctuary: true,
    enabledTheatre: true,
  }, mockStorage);
  assert.equal(saved.provider, 'gemini-live');
  assert.equal(voice.getScopeAvailability('sanctuary', mockStorage).ready, true);
  assert.equal(voice.getScopeAvailability('theatre', mockStorage).ready, true);

  // Authentic Gemini Live setup payload
  const setup = voice.buildGeminiSetupMessage(saved, '测试系统提示');
  assert.equal(setup.setup.model, 'models/gemini-3.8-live');
  assert.deepEqual(setup.setup.generationConfig.responseModalities, ['AUDIO']);
  assert.equal(setup.setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Aoede');

  // Local browser speech works without API key for both Sanctuary & Theatre
  voice.saveConfig({ provider: 'browser-speech', apiKey: '' }, mockStorage);
  assert.equal(voice.getScopeAvailability('sanctuary', mockStorage).ready, true);
  assert.equal(voice.getScopeAvailability('theatre', mockStorage).ready, true);

  // Disabling Sanctuary keeps Theatre ready
  voice.saveConfig({ enabledSanctuary: false, enabledTheatre: true }, mockStorage);
  assert.equal(voice.getScopeAvailability('sanctuary', mockStorage).ready, false);
  assert.equal(voice.getScopeAvailability('theatre', mockStorage).ready, true);
});
