(() => {
  'use strict';

  const base = 'assets/character-restricted/';
  const portraitsDir = base + 'portraits/';
  const chibiDir = base + 'chibi/';
  const posesDir = base + 'poses/';
  const live2dDir = base + 'live2d/';
  const live2dDarkDir = base + 'live2d_dark/';

  const resolve = (prefix, file) => new URL(prefix + file, document.baseURI).href;

  const api = {
    base,
    portraitsDir,
    chibiDir,
    posesDir,
    live2dDir,
    live2dDarkDir,
    portraitPath: file => portraitsDir + file,
    portraitUrl: file => resolve(portraitsDir, file),
    chibiUrl: file => resolve(chibiDir, file),
    poseUrl: file => resolve(posesDir, file),
    live2dBase: dark => (dark ? live2dDarkDir : live2dDir)
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseCharacterPack = api;
})();
