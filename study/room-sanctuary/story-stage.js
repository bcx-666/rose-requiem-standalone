(() => {
  'use strict';
  const portraits = {
    neutral: 'heroine_room_portrait_v2_painterly.webp',
    gentle: 'heroine_room_portrait_v2_smile.webp',
    curious: 'heroine_room_portrait_v2_curious.webp',
    sleepy: 'heroine_room_portrait_v2_sleep.webp'
  };
  const darkPortraits = {
    neutral: 'heroine_room_portrait_dark_neutral.webp',
    gentle: 'heroine_room_portrait_dark_smile.webp',
    curious: 'heroine_room_portrait_dark_curious.webp',
    sleepy: 'heroine_room_portrait_dark_sleep.webp'
  };
  function portraitFor(mood, dark = false) {
    const map = dark ? darkPortraits : portraits;
    return Object.hasOwn(map, mood) ? map[mood] : map.neutral;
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
    let current = 0, version = 0, theme = 'default', lastMood = 'neutral';
    async function setMood(mood) {
      lastMood = mood;
      const request = ++version;
      const map = theme === 'dark' ? darkPortraits : portraits;
      let url = theme === 'dark' ? new URL(map.neutral, base).href : base;
      if (Object.hasOwn(map, mood) && (theme === 'dark' || mood !== 'neutral')) {
        const candidate = new URL(map[mood], base).href;
        if (!cache.has(candidate)) cache.set(candidate, probe(candidate).catch(() => false));
        if (await cache.get(candidate)) url = candidate;
      }
      if (request !== version || url === layers[current].src) return;
      const next = 1 - current;
      layers[next].src = url;
      layers[next].classList.add('is-current');
      layers[current].classList.remove('is-current');
      current = next;
    }
    setMood.setTheme = nextTheme => {
      const normalized = nextTheme === 'dark' ? 'dark' : 'default';
      if (theme === normalized) return;
      theme = normalized;
      setMood(lastMood);
    };
    return setMood;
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
  const api = {portraits, darkPortraits, portraitFor, createPortraits, textPages};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RoseStoryStage = api;
})();
