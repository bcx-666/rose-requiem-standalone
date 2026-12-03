(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const labels = {
    welcome: 'The Study',
    theatre: 'Theatre',
    room: 'Sanctuary',
    tarot: 'Tarot',
    observatory: 'Observatory',
    chronicle: 'Chronicle',
    settings: 'Settings'
  };
  const aliases = {
    study: 'welcome',
    consultation: 'theatre',
    salon: 'theatre',
    live2d: 'theatre',
    sanctuary: 'room',
    oracle: 'tarot',
    divination: 'tarot',
    astrology: 'observatory',
    astrolabe: 'observatory',
    stars: 'observatory',
    journal: 'chronicle',
    memories: 'chronicle',
    more: 'settings'
  };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ambient = window.PaperClockTheme.create(document.documentElement, { reduced: reduced.matches });

  let page = 'welcome';
  let frame = 0;
  let lastFrame = 0;
  let toastTimer = 0;

  function showToast(message) {
    const toast = $('toast');
    if (!toast || !message) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3400);
  }

  function applyMotion() {
    ambient.setReducedMotion(reduced.matches);
    window.RoseStudyTheatre?.setReducedMotion?.(reduced.matches);
  }

  function focusPage() {
    if (document.hidden || $('room-sheet')?.open) return;
    const target = page === 'room'
      ? ($('room-dialogue')?.hidden ? $('rose-stage') : $('room-dialogue'))
      : $('workspace');
    target?.focus?.({ preventScroll: true });
  }

  function resolvePage(next) {
    const normalized = typeof next === 'string' ? next.trim().toLowerCase() : '';
    const mapped = aliases[normalized] || normalized;
    return Object.prototype.hasOwnProperty.call(labels, mapped) ? mapped : 'welcome';
  }

  function standaloneViews() {
    return {
      tarot: window.RoseTarotView,
      observatory: window.RoseObservatoryView
    };
  }

  function attendStandaloneViews(views = standaloneViews()) {
    for (const [name, view] of Object.entries(views)) {
      view?.setActive?.(page === name && !document.hidden);
    }
  }

  function show(next, options = {}) {
    const resolved = resolvePage(next);
    const enteringRoom = page !== 'room' && resolved === 'room';
    page = resolved;
    document.body.dataset.view = page;

    for (const name of Object.keys(labels)) $(name + '-page').hidden = page !== name;

    $('prototype-label').textContent = '资料仅保存在当前浏览器本地';
    document.title = labels[page] + ' · Rose Requiem';

    window.PaperRoomSanctuary?.setActive?.(page === 'room' && !document.hidden);
    window.RoseStudyTheatre?.setActive?.(page === 'theatre' && !document.hidden);
    window.PaperDeskMotion?.setActive?.(page === 'welcome');

    document.querySelectorAll('#global-nav [data-page]').forEach(link => {
      const active = link.dataset.page === page;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const navigation = $('global-nav');
    const currentLink = navigation.querySelector('[aria-current="page"]');
    if (currentLink && navigation.scrollWidth > navigation.clientWidth) {
      const track = navigation.getBoundingClientRect();
      const link = currentLink.getBoundingClientRect();
      if (link.left < track.left) navigation.scrollLeft += link.left - track.left;
      else if (link.right > track.right) navigation.scrollLeft += link.right - track.right;
    }

    const settingsBtn = document.querySelector('[data-utility="settings"]');
    if (settingsBtn) {
      const onSettings = page === 'settings';
      settingsBtn.classList.toggle('active', onSettings);
      settingsBtn.setAttribute('aria-pressed', String(onSettings));
    }

    if (page === 'chronicle') {
      window.RoseStandaloneViews?.renderChronicle?.($('chronicle-page'), { showToast });
    } else if (page === 'settings') {
      window.RoseStandaloneViews?.renderSettings?.($('settings-page'), { showToast });
    }

    const views = standaloneViews();
    if (Object.prototype.hasOwnProperty.call(views, page)) {
      const section = $(page + '-page');
      if (views[page]?.render) views[page].render(section, { showToast, navigate });
      else if (!section.firstElementChild) {
        const heading = document.createElement('h1');
        heading.id = page + '-heading';
        heading.textContent = labels[page];
        section.append(heading);
      }
    }
    attendStandaloneViews(views);

    if (options.history !== false) {
      const url = new URL(location.href);
      ['view', 'person', 'topic', 'entry'].forEach(key => url.searchParams.delete(key));
      if (page !== 'welcome') url.searchParams.set('view', page);
      history[options.replace ? 'replaceState' : 'pushState']({ page }, '', url);
    }

    if (enteringRoom || options.focus !== false) focusPage();
  }

  function navigate(next, options = {}) {
    const target = resolvePage(next);
    show(target, options);
  }

  document.addEventListener('click', event => {
    const util = event.target.closest('[data-utility]');
    if (util) {
      event.preventDefault();
      const action = util.dataset.utility;
      if (action === 'music') {
        const playing = window.PaperRoomSanctuary?.toggleMusic?.();
        util.classList.toggle('active', Boolean(playing));
        util.setAttribute('aria-pressed', String(Boolean(playing)));
      } else if (action === 'settings') {
        navigate('settings');
      }
      return;
    }

    const target = event.target.closest('[data-page]');
    if (!target) return;
    if (target.matches('a') && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return;
    event.preventDefault();
    navigate(target.dataset.page);
  });

  function tick(stamp) {
    if (document.hidden) { frame = 0; return; }
    const step = 1000 / 30;
    if (stamp - lastFrame >= step) {
      ambient.update(stamp);
      const epoch = Date.now();
      window.PaperDeskMotion?.update(stamp, epoch, { active: page === 'welcome', reduced: reduced.matches });
      lastFrame = stamp - (stamp - lastFrame) % step;
    }
    frame = requestAnimationFrame(tick);
  }

  document.addEventListener('visibilitychange', () => {
    window.PaperRoomSanctuary?.setActive?.(page === 'room' && !document.hidden);
    window.RoseStudyTheatre?.setActive?.(page === 'theatre' && !document.hidden);
    attendStandaloneViews();
    ambient.suspend();
    window.PaperDeskMotion?.suspend();
    document.body.dataset.pageVisible = String(!document.hidden);
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) {
      lastFrame = 0;
      frame = requestAnimationFrame(tick);
    }
  });

  window.addEventListener('popstate', () => {
    navigate(new URLSearchParams(location.search).get('view'), { history: false, focus: false });
  });

  reduced.addEventListener('change', applyMotion);
  applyMotion();
  navigate(new URLSearchParams(location.search).get('view'), { replace: true, focus: false });
  frame = requestAnimationFrame(tick);
})();
