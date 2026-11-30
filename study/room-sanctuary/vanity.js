(() => {
  'use strict';

  const art = 'assets/room/props/wave2/';
  const perfumes = [
    {id: 'damask', name: '大马士革玫瑰花露', notes: '绯玫 · 蜂蜜', whisper: '你闻，最里面那瓣玫瑰还是暖的。', tint: '#f0a38e', shade: '#d95b74'},
    {id: 'white_rose', name: '雨后白蔷薇露', notes: '白蔷薇 · 清露', whisper: '像是方才推开了雨后的窗。', tint: '#d9e7f5', shade: '#eef5fc'},
    {id: 'cedar', name: '雪松琥珀夜香', notes: '雪松 · 琥珀', whisper: '把手递过来，这里有一点炉边的温度。', tint: '#f2bc6d', shade: '#d98742'},
    {id: 'tuberose', name: '晚香玉月影', notes: '晚香玉 · 紫罗兰', whisper: '等烛火低下去，这缕香才肯醒来。', tint: '#cfa8e8', shade: '#9c72c4'}
  ];
  const remarks = {
    neutral: '镜子里的烛光，今天也在原处。',
    gentle: '看见你坐在这里，我就忍不住笑了。',
    curious: '你也看见镜框上那朵最小的玫瑰了吗？',
    sleepy: '眼睛有些困了，留下这一盏灯就好。'
  };
  const darkRemarks = {
    neutral: '镜面太亮了。你盯着看，是在等我开口？',
    gentle: '你想看我笑？那就看清楚，这一丝笑意里没有温度。',
    curious: '站好。你的一举一动，都在这面镜子里。',
    sleepy: '闭眼不是让你放肆的时候。安分坐着。'
  };
  const accessories = [
    {id: 'hand_mirror', name: '雕花手镜'},
    {id: 'sachet', name: '玫瑰干花香囊'}
  ];

  function open(body, signal, {audio, onScentChange, onOpenWardrobe} = {}) {
    const data = window.RoseRoomData;
    const choices = [...perfumes, ...accessories].map(item => {
      const image = (item.notes ? 'perfume_' : 'vanity_') + item.id + '.webp';
      return `<button type="button" class="dressing-prop" data-vanity="${item.id}" aria-label="${item.name}">
        <img src="${art + image}" alt="" draggable="false"><span aria-hidden="true">${item.name}</span></button>`;
    });
    body.innerHTML = `<div class="dressing-panel">
      <div class="dressing-scene vanity-scene" role="group" aria-label="梳妆台上的香水与随身小物">
        <div class="vanity-glass"><img class="vanity-reflection" alt="镜中的玫瑰之女"><div class="vanity-mist" aria-hidden="true"></div></div>
        <div class="vanity-tabletop">${choices.join('')}</div>
      </div>
      <div class="dressing-caption"><div role="status"></div><button type="button" class="vanity-wardrobe" hidden>打开衣橱</button></div>
    </div>`;
    const buttons = body.querySelectorAll('[data-vanity]');
    const glass = body.querySelector('.vanity-glass');
    const reflection = body.querySelector('.vanity-reflection');
    const status = body.querySelector('[role="status"]');
    const shortcut = body.querySelector('.vanity-wardrobe');
    const findScent = id => perfumes.find(item => item.id === id);
    let mist = glass.querySelector('.vanity-mist');
    function applyScent(scent) {
      for (const button of buttons) {
        if (findScent(button.dataset.vanity)) button.setAttribute('aria-pressed', String(button.dataset.vanity === scent?.id));
      }
      if (!scent) return;
      glass.style.setProperty('--mist-light', scent.tint);
      glass.style.setProperty('--mist-shade', scent.shade);
      status.textContent = scent.name + '  ·  ' + scent.notes + '　' + scent.whisper;
    }
    const isDark = () => data.readWardrobe?.().equipped === 'midnight_thorn';
    function showMood(mood) {
      const stage = window.RoseStoryStage;
      const file = stage?.portraitFor ? stage.portraitFor(mood, isDark()) : stage.portraits[mood];
      const prefix = window.RoseCharacterPack?.portraitsDir || 'assets/character-restricted/portraits/';
      reflection.src = prefix + file;
    }
    function bloom() {
      const next = mist.cloneNode(false);
      next.classList.add('is-blooming');
      mist.replaceWith(next);
      mist = next;
    }
    const saved = data.readVanity();
    status.textContent = '选一瓶香露，或拿起手镜，看看烛光里的自己。';
    showMood(saved.mood);
    applyScent(findScent(saved.scent));
    shortcut.addEventListener('click', () => onOpenWardrobe?.(), {signal});
    for (const button of buttons) {
      const id = button.dataset.vanity;
      if (id === 'sachet') button.setAttribute('aria-expanded', 'false');
      button.addEventListener('click', () => {
        const scent = findScent(id);
        if (scent) {
          data.choosePerfume(id);
          applyScent(scent);
          audio?.spritz?.();
          bloom();
          onScentChange?.(id);
        } else if (id === 'hand_mirror') {
          const {mood} = data.turnHandMirror();
          showMood(mood);
          status.textContent = '雕花手镜  ·  ' + (isDark() ? darkRemarks[mood] : remarks[mood]);
        } else {
          shortcut.hidden = !shortcut.hidden;
          button.setAttribute('aria-expanded', String(!shortcut.hidden));
          glass.style.setProperty('--mist-light', '#e7bd9c');
          glass.style.setProperty('--mist-shade', '#af6674');
          bloom();
          status.textContent = shortcut.hidden ? '合拢香囊，枕边留下一丝干玫瑰的香气。' : '枕边放好干玫瑰，再去衣橱里挑件暖和的披肩吧。';
        }
      }, {signal});
    }
  }

  const api = {perfumes, open};
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseVanity = api;
})();
