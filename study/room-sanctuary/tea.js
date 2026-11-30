(() => {
  'use strict';
  const data = window.RoseRoomData;
  const art = 'assets/room/props/';

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  }
  function button(label, className, action) {
    const node = element('button', className, label);
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  function picture(item) {
    const img = element('img');
    img.alt = '';
    img.draggable = false;
    img.src = art + item.image;
    return img;
  }
  function paintedIcon(file) {
    const img = element('img');
    img.src = 'assets/room/ui/' + file;
    img.alt = '';
    img.draggable = false;
    img.setAttribute('aria-hidden', 'true');
    return img;
  }

  function tabletop(state) {
    const stage = element('div', 'tea-tabletop');
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', data.teaPairing(state.tea, state.dessert).label);
    for (const [kind, items] of [['tea', data.teas], ['dessert', data.desserts]]) {
      const slot = element('div', 'tea-slot');
      slot.dataset.slot = kind;
      slot.append(picture(items.find(item => item.id === state[kind])));
      if (kind === 'tea') slot.append(element('i', 'tea-steam'));
      stage.append(slot);
    }
    return stage;
  }

  function flyToTray(image, slot, body, signal) {
    if (!image.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = image.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const viewport = body.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const flyer = image.cloneNode();
    flyer.className = 'tea-flying-prop';
    Object.assign(flyer.style, {
      left: (from.left - viewport.left + body.scrollLeft) + 'px',
      top: (from.top - viewport.top + body.scrollTop) + 'px',
      width: from.width + 'px', height: from.height + 'px'
    });
    body.append(flyer);
    const x = to.left - from.left, y = to.top - from.top, scale = to.width / from.width;
    const transform = (dx, dy, size) => 'translate(' + dx + 'px,' + dy + 'px) scale(' + size + ')';
    const flight = flyer.animate([
      {transform: transform(0, 0, 1)},
      {transform: transform(x * .43, y * .64 - 38, (1 + scale) / 2), offset:.46},
      {transform: transform(x, y, scale)}
    ], {duration:460, easing:'cubic-bezier(.22,.66,.28,1)'});
    const landing = slot.animate([{opacity:0}, {opacity:0}], {duration:460});
    if (to.bottom < viewport.top || to.top > viewport.bottom) slot.scrollIntoView({block:'center', behavior:'smooth'});
    const cancel = () => flight.cancel();
    const finish = () => {
      flyer.remove();
      signal.removeEventListener('abort', cancel);
      landing.cancel();
    };
    flight.onfinish = flight.oncancel = finish;
    signal.addEventListener('abort', cancel, {once:true});
    return cancel;
  }

  function open(body, signal, audio) {
    let state = data.loadTeaState();
    let view;
    const save = () => data.saveTeaState(state);
    function renew() {
      view?.abort();
      view = new AbortController();
      body.replaceChildren();
      body.scrollTop = 0;
      return view.signal;
    }
    signal.addEventListener('abort', () => view?.abort(), {once:true});

    function select() {
      const life = renew();
      const stage = tabletop(state);
      const setting = element('div', 'tea-setting');
      const rack = element('div', 'tea-rack');
      const flights = new Map();
      for (const [kind, title, items] of [['tea','茶盏',data.teas], ['dessert','甜点',data.desserts]]) {
        const group = element('fieldset', 'tea-shelf');
        group.append(element('legend', '', title));
        for (const item of items) {
          const img = picture(item);
          const choice = button('', 'tea-choice', () => {
            flights.get(kind)?.();
            state[kind] = item.id;
            save();
            for (const sibling of group.querySelectorAll('button')) {
              sibling.setAttribute('aria-pressed', String(sibling === choice));
            }
            const slot = stage.querySelector('[data-slot="' + kind + '"]');
            slot.querySelector('img').src = img.src;
            stage.setAttribute('aria-label', data.teaPairing(state.tea, state.dessert).label);
            flights.set(kind, flyToTray(img, slot, body, life));
            audio.clink();
          });
          choice.setAttribute('aria-pressed', String(state[kind] === item.id));
          choice.append(img, element('span', '', item.label));
          group.append(choice);
        }
        rack.append(group);
      }
      const isDark = () => data.readWardrobe?.().equipped === 'midnight_thorn';
      const seat = button('入座品茶', 'tea-wax-button', () => {
        state.seated = true;
        const pairing = (isDark() && data.darkTeaPairing ? data.darkTeaPairing : data.teaPairing)(state.tea, state.dessert);
        state.history.push({role:'assistant', content:pairing.reaction});
        state.history = state.history.slice(-40);
        save();
        chat(true);
      });
      stage.append(seat);
      // The illustrated surface has a descriptive name; its action remains an accessible control.
      stage.setAttribute('role', 'group');
      setting.append(stage, rack);
      body.append(setting);
    }

    function chat(focusLog = false) {
      const life = renew();
      const pairing = data.teaPairing(state.tea, state.dessert);
      const banner = element('div', 'tea-banner');
      const tools = element('div', 'tea-service-tools');
      const actions = element('div', 'tea-service-actions');
      const kicker = element('i', 'tea-service-kicker', 'EVENING TEA SERVICE');
      kicker.lang = 'en';
      const teaName = data.teas.find(item => item.id === state.tea).label;
      const dessertName = data.desserts.find(item => item.id === state.dessert).label;
      tools.append(kicker, element('strong', 'tea-pairing', teaName + ' · ' + dessertName));
      actions.append(
        button('更换茶点', 'tea-text-button', () => { state.seated = false; save(); select(); body.querySelector('.tea-wax-button').focus({preventScroll:true}); }),
        button('重沏一壶', 'tea-text-button', () => {
          state = {tea:'damask', dessert:'macaron', seated:false, history:[]};
          save(); select(); body.querySelector('.tea-wax-button').focus({preventScroll:true});
        }));
      tools.append(actions);
      banner.append(tabletop(state), tools);
      const panel = element('div', 'tea-conversation');
      const log = element('div', 'tea-log');
      log.setAttribute('role', 'log');
      log.setAttribute('aria-label', '茶叙');
      log.tabIndex = 0;
      const choices = element('div', 'tea-topics');
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', '桌边话题');
      const status = element('p', 'tea-status');
      status.setAttribute('role', 'status');
      const form = element('form', 'tea-compose');
      const input = element('input');
      input.placeholder = '给玫瑰之女捎句话…';
      input.setAttribute('aria-label', '茶叙留言');
      input.maxLength = 1600;
      const field = element('span', 'tea-writing-field');
      field.append(input, paintedIcon('ui_quill_icon.webp'));
      const send = element('button', 'tea-send-seal', '递上');
      send.type = 'submit';
      const seal = element('span', 'tea-seal-action');
      seal.append(paintedIcon('ui_wax_seal_btn.webp'), send);
      form.append(field, seal);
      panel.append(log, choices, form, status);
      body.append(banner, panel);
      let busy = false;

      function bubble(m) {
        const row = element('p', 'tea-message');
        row.dataset.role = m.role;
        row.append(element('strong', '', m.role === 'assistant' ? '玫瑰之女' : '你'), element('span', '', m.content));
        if (m.retry && !busy) row.append(button('再递一次', 'tea-retry tea-text-button', () => deliver(m)));
        return row;
      }
      function paint() {
        log.replaceChildren(...state.history.map(bubble));
        log.scrollTop = log.scrollHeight;
      }
      function persist() {
        state.history = state.history.slice(-40);
        save();
      }
      const isDark = () => data.readWardrobe?.().equipped === 'midnight_thorn';
      function topics(options) {
        choices.replaceChildren();
        for (const option of options) {
          choices.append(button(option.label, '', () => {
            const turn = (isDark() && data.darkTeaTurn ? data.darkTeaTurn : data.teaTurn)(option.id);
            state.history.push({role:'user', content:option.label}, {role:'assistant', content:turn.text});
            persist(); paint();
            topics(turn.choices.length ? turn.choices : data.teaTopics);
            choices.firstElementChild.focus({preventScroll:true});
          }));
        }
      }
      async function deliver(message) {
        if (busy || life.aborted) return;
        busy = true;
        send.disabled = true;
        choices.inert = true;
        status.textContent = isDark() ? '她微微垂眸，指尖轻敲杯沿…' : '她搁下了茶杯，正在回信…';
        const index = state.history.indexOf(message);
        paint();
        const row = bubble({role:'assistant', content:''});
        const text = row.querySelector('span');
        row.classList.add('tea-writing');
        log.children[index].after(row);
        log.setAttribute('aria-busy', 'true');
        try {
          const config = await data.readAIConfig();
          if (life.aborted) return;
          if (!config) {
            status.textContent = isDark()
              ? '还没有配置模型，就别指望我多言。去 Settings 备好，或者先挑桌边的话题。'
              : '来信还需要在 Settings 配置模型。也可以点桌边的话题，我们慢慢聊。';
            return;
          }
          const prompt = isDark() && data.darkTeaPrompt ? data.darkTeaPrompt : data.teaPrompt;
          const reply = await data.streamModelReply(config, state.history.slice(0, index + 1), life,
            prompt + '今晚的茶点是' + pairing.label + '。', 450, delta => {
              if (life.aborted) return;
              const nearBottom = log.scrollHeight - log.clientHeight - log.scrollTop < 48;
              text.append(delta);
              if (nearBottom) log.scrollTop = log.scrollHeight;
            });
          if (life.aborted) return;
          delete message.retry;
          state.history.splice(index + 1, 0, {role:'assistant', content:reply});
          persist();
          status.textContent = '';
        } catch {
          if (!life.aborted) status.textContent = '来信暂时未能送达。茶还热着，可以再递一次，也可以选个话题聊聊。';
        } finally {
          if (!life.aborted) {
            busy = false;
            send.disabled = choices.inert = false;
            log.removeAttribute('aria-busy');
            paint();
          }
        }
      }
      form.onsubmit = event => {
        event.preventDefault();
        const content = input.value.trim();
        if (!content || busy) return;
        const message = {role:'user', content, retry:true};
        state.history.push(message);
        persist();
        input.value = '';
        void deliver(message);
      };
      topics(data.teaTopics);
      paint();
      if (focusLog) log.focus({preventScroll:true});
    }
    if (state.seated) chat(); else select();
  }

  window.RoseTea = {open};
})();
