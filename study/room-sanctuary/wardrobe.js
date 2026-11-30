(() => {
  'use strict';

  const art = 'assets/room/props/wave2/';
  const items = [
    {id: 'crimson_cape', name: '绯红天鹅绒冬氅', side: 'east', line: '再靠近炉火一点，这圈软绒很快就暖了。'},
    {id: 'lace_shawl', name: '鎏金黑蕾丝披肩', side: 'west', line: '金线在灯下才看得清，今晚披着它去书房吧。'},
    {id: 'rose_brooch', name: '红宝石玫瑰胸针', side: 'west', accessory: true, line: '别在这儿正好，烛光照过来，像刚绽开一样。'},
    {id: 'brass_lantern', name: '琉璃黄铜提灯', side: 'east', accessory: true, line: '走吧，我提着灯，地毯边的花纹也能看清了。'},
    {id: 'midnight_thorn', name: '冷月荆棘礼装', side: 'center', line: '你执意要见这一面。那就记住——站在荆棘面前，别指望我会放软声音。'}
  ];
  const openingLines = {
    east: '东柜的冬氅还暖着，架上的琉璃提灯也添好了灯油。',
    west: '西柜收着晚宴的披肩。试试那枚胸针，金线就有了伴。'
  };
  function isEquipped(state, id) {
    return state.equipped === id || state.accessories.includes(id);
  }
  function resolvePortrait(mood, dark) {
    const stage = window.RoseStoryStage;
    if (stage?.portraitFor) return stage.portraitFor(mood, dark);
    const map = stage?.portraits || {};
    return Object.hasOwn(map, mood) ? map[mood] : map.neutral;
  }

  function open(body, signal, {side = 'west', mood, onEquip} = {}) {
    const data = window.RoseRoomData;
    data.visitWardrobe();
    const entry = side === 'east' ? 'east' : 'west';
    const currentMood = mood || data.readVanity().mood;
    const saved = data.readWardrobe();
    const portraitPrefix = window.RoseCharacterPack?.portraitsDir || 'assets/character-restricted/portraits/';
    const portrait = resolvePortrait(currentMood, saved.equipped === 'midnight_thorn');
    const accessoryItems = items.filter(item => item.accessory);
    const buttons = items.map(item => `<button type="button" class="dressing-prop" data-wardrobe="${item.id}"
      data-entry="${item.side}" aria-label="${item.name}"><img src="${art}outfit_${item.id}.webp" alt="" draggable="false">
      <span aria-hidden="true">${item.name}</span></button>`);
    body.innerHTML = `<div class="dressing-panel">
      <div class="dressing-scene wardrobe-scene" data-entry="${entry}" role="group" aria-label="衣橱内的衣物与配饰">
        <div class="wardrobe-cabinet">${buttons.join('')}</div>
        <div class="wardrobe-glass"><img class="wardrobe-reflection" src="${portraitPrefix}${portrait}" alt="衣橱镜中的玫瑰之女">
          <div class="wardrobe-badges">${accessoryItems.map(item => `<img data-accessory="${item.id}" src="${art}outfit_${item.id}.webp" alt="${item.name}" hidden>`).join('')}</div>
        </div>
      </div>
      <div class="dressing-caption"><div role="status"></div></div>
    </div>`;
    const scene = body.querySelector('.wardrobe-scene');
    const reflection = scene.querySelector?.('.wardrobe-reflection');
    const choices = scene.querySelectorAll('[data-wardrobe]');
    const badges = scene.querySelectorAll('[data-accessory]');
    const status = body.querySelector('[role="status"]');
    function reflect(state) {
      scene.dataset.garment = state.equipped || '';
      if (reflection) reflection.src = portraitPrefix + resolvePortrait(currentMood, state.equipped === 'midnight_thorn');
      for (const choice of choices) choice.setAttribute('aria-pressed', String(isEquipped(state, choice.dataset.wardrobe)));
      for (const badge of badges) badge.hidden = !state.accessories.includes(badge.dataset.accessory);
    }
    status.textContent = openingLines[entry];
    reflect(saved);
    for (const choice of choices) {
      const item = items.find(option => option.id === choice.dataset.wardrobe);
      choice.addEventListener('click', () => {
        const state = data.equipWardrobeItem(item.id);
        reflect(state);
        delete scene.dataset.entry;
        status.textContent = isEquipped(state, item.id)
          ? item.name + '  ·  ' + item.line
          : (item.id === 'midnight_thorn' ? '礼装收进暗柜了。炉火总算又暖起来一点。' : '收好' + item.name + '了，下次还在这里。');
        onEquip?.(state);
      }, {signal});
    }
  }

  const api = {items, open};
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseWardrobe = api;
})();
