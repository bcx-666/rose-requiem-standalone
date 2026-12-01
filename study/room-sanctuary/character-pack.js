(() => {
  'use strict';

  const base = 'assets/character-restricted/';
  const portraitsDir = base + 'portraits/';
  const chibiDir = base + 'chibi/';
  const posesDir = base + 'poses/';
  const live2dDir = base + 'live2d/';

  const resolve = (prefix, file) => new URL(prefix + file, document.baseURI).href;

  const api = {
    base,
    portraitsDir,
    chibiDir,
    posesDir,
    live2dDir,
    portraitPath: file => portraitsDir + file,
    portraitUrl: file => resolve(portraitsDir, file),
    chibiUrl: file => resolve(chibiDir, file),
    poseUrl: file => resolve(posesDir, file),
    live2dBase: () => live2dDir
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseCharacterPack = api;
})();
