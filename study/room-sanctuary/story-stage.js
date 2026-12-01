(() => {
  'use strict';
  const portraits = {
    neutral: 'heroine_room_portrait_v2_painterly.webp',
    gentle: 'heroine_room_portrait_v2_smile.webp',
    curious: 'heroine_room_portrait_v2_curious.webp',
    sleepy: 'heroine_room_portrait_v2_sleep.webp'
  };
  function portraitFor(mood) {
    return Object.hasOwn(portraits, mood) ? portraits[mood] : portraits.neutral;
  }
  function loadImage(url) {
    return new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth > 0);
      image.onerror = () => resolve(false);
      image.src = url;
    });
  }
  function createPortraits(layers, probe = loadImage) {
    const base = layers[0].src;
    const cache = new Map();
    let current = 0, version = 0;
    return async function setMood(mood) {
      const request = ++version;
      let url = base;
      if (Object.hasOwn(portraits, mood) && mood !== 'neutral') {
        const candidate = new URL(portraits[mood], base).href;
        if (!cache.has(candidate)) cache.set(candidate, probe(candidate).catch(() => false));
        if (await cache.get(candidate)) url = candidate;
      }
      if (request !== version || url === layers[current].src) return;
      const next = 1 - current;
      layers[next].src = url;
      layers[next].classList.add('is-current');
      layers[current].classList.remove('is-current');
      current = next;
    };
  }
  // The velvet frame has room for two full lines in the desktop composition.
  function textPages(text) {
    const characters = Array.from(text.trim().replace(/\s+/gu, ' '));
    const pages = [];
    for (let start = 0; start < characters.length;) {
      let end = Math.min(start + 48, characters.length);
      if (end < characters.length) {
        for (let i = end; i > start + 22; i--) {
          if (/[。！？；，、.!?,\s”]/u.test(characters[i - 1])) { end = i; break; }
        }
      }
      pages.push(characters.slice(start, end).join(''));
      start = end;
    }
    return pages;
  }
  const api = {portraits, portraitFor, createPortraits, textPages};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RoseStoryStage = api;
})();
