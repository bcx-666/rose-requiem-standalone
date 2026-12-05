(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RoseObservatoryView = api;
})(globalThis.window ?? null, function (root) {
  'use strict';

  let mountedContainer = null;
  let initialized = false;
  let active = false;
  let parallaxController = null;
  let wheelController = null;
  let planisphereController = null;
  let orreryController = null;
  let activeRequest = null;
  let playRafId = null;
  let lastPlayFrameMs = 0;
  let lastPanelSyncMs = 0;
  let natalCacheKey = '';
  let natalCacheChart = null;

  const INSTRUMENTS = [
    { id: 'astrolabe', zhName: '黄铜星盘', enName: 'Astrolabe' },
    { id: 'planisphere', zhName: '天穹星图', enName: 'Planisphere' },
    { id: 'orrery', zhName: '3D天体仪', enName: '3D Orrery' }
  ];

  const PLAY_SPEEDS = [
    { id: '6h', label: '6时/秒', daysPerSec: 0.25 },
    { id: '1d', label: '1日/秒', daysPerSec: 1 },
    { id: '7d', label: '7日/秒', daysPerSec: 7 }
  ];

  const state = {
    mode: 'transit',
    instrument: 'astrolabe',
    persona: 'classic',
    activeTab: 'overview',
    transitDate: new Date(),
    anchorDate: new Date(),
    isPlaying: false,
    playSpeedIndex: 1,
    profile: null,
    chart: null,
    natalChart: null,
    transitChart: null,
    crossAspects: [],
    focusTarget: null,
    readingText: '',
    dualCandle: null,
    qaHistory: [],
    suggestions: [],
    pendingShiftDays: null,
    isStreaming: false,
    birthDrawerOpen: false
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function getModules() {
    return {
      data: root?.RoseObservatoryData,
      engine: root?.RoseObservatoryEngine,
      wheel: root?.RoseObservatoryWheel,
      instruments: root?.RoseObservatoryInstruments,
      poster: root?.RoseObservatoryPoster,
      manorAI: root?.RoseManorAI,
      roomData: root?.RoseRoomData,
      atmosphere: root?.RoseManorAtmosphere,
      sanctuary: root?.PaperRoomSanctuary
    };
  }

  function getActiveInstrumentController() {
    if (state.instrument === 'planisphere') return planisphereController;
    if (state.instrument === 'orrery') return orreryController;
    return wheelController;
  }

  function clearAllInstrumentHighlights() {
    wheelController?.clearHighlight?.();
    planisphereController?.clearHighlight?.();
    orreryController?.clearHighlight?.();
  }

  function formatDateInput(date, tzOffset = 8) {
    const ms = date.getTime() + Math.round(tzOffset * 3600000);
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function formatTimeInput(date, tzOffset = 8) {
    const ms = date.getTime() + Math.round(tzOffset * 3600000);
    const d = new Date(ms);
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }

  function resolveProfileTz(profile, data) {
    if (!profile) return '';
    if (typeof profile.tz === 'string') return profile.tz;
    const city = data?.CITIES?.find?.(c => c.id === profile.cityId);
    return city?.tz || '';
  }

  function computeCurrentState({ persistSnapshot = true } = {}) {
    const { data, engine } = getModules();
    if (!engine) return;
    if (!state.profile) state.profile = engine.loadProfile();

    const p = state.profile;
    const profileTz = resolveProfileTz(p, data);
    const transitLoc = { lat: p.lat, lon: p.lon, tzOffset: p.tzOffset, tz: profileTz, label: p.cityName || '观星点' };
    const natalDate = engine.toUTCDate({ dateStr: p.dateStr, timeStr: p.timeStr, tzOffset: p.tzOffset, tz: profileTz });

    const nextNatalKey = `${natalDate.getTime()}|${p.lat}|${p.lon}|${p.tzOffset}|${profileTz}|${p.label || ''}|${p.cityName || ''}|${state.persona}`;
    if (natalCacheKey !== nextNatalKey || !natalCacheChart) {
      natalCacheChart = engine.computeChart({
        date: natalDate,
        ...transitLoc,
        label: `${p.label || '本命'} · ${p.cityName}`,
        mode: 'natal',
        persona: state.persona
      });
      natalCacheKey = nextNatalKey;
    }

    if (state.mode === 'transit') {
      state.transitChart = engine.computeChart({
        date: state.transitDate,
        ...transitLoc,
        mode: 'transit',
        persona: state.persona
      });
      state.chart = state.transitChart;
      state.natalChart = null;
      state.crossAspects = [];
    } else if (state.mode === 'natal') {
      state.natalChart = natalCacheChart;
      state.chart = state.natalChart;
      state.transitChart = null;
      state.crossAspects = [];
    } else {
      state.natalChart = natalCacheChart;
      state.transitChart = engine.computeChart({
        date: state.transitDate,
        ...transitLoc,
        mode: 'transit',
        persona: state.persona
      });
      state.crossAspects = engine.computeAspects(state.transitChart.planets, state.natalChart.planets, { cross: true, orbScale: 0.72 });
      const epigramChart = { ...state.transitChart, aspects: state.crossAspects.length ? state.crossAspects : state.transitChart.aspects };
      const biEpigram = engine.synthesizeChartSummary(epigramChart, { persona: state.persona, crossAspects: state.crossAspects }).epigram;
      state.chart = {
        ...state.transitChart,
        mode: 'biwheel',
        aspects: state.crossAspects.length ? state.crossAspects : state.transitChart.aspects,
        epigram: biEpigram || state.transitChart.epigram,
        bigThree: state.natalChart.bigThree
      };
    }

    if (persistSnapshot) {
      engine.writeManorSnapshot(state.chart);
      if (natalCacheChart?.bigThree && state.profile.bigThree !== natalCacheChart.bigThree) {
        state.profile.bigThree = natalCacheChart.bigThree;
        engine.saveProfile(state.profile);
      }
    }
  }

  function applyStageActions(actions) {
    if (!actions || typeof actions !== 'object') return;
    const ctrl = getActiveInstrumentController();
    if (actions.focusPlanet && ctrl) {
      ctrl.focusPlanet?.(actions.focusPlanet, state.mode === 'biwheel' ? 'transit' : undefined);
      const targetPlanet = state.chart?.planets?.find(p => p.id === actions.focusPlanet);
      if (targetPlanet) {
        state.focusTarget = { kind: 'planet', planet: targetPlanet, ring: state.mode === 'biwheel' ? 'transit' : 'primary' };
      }
    }
    if (Array.isArray(actions.highlightAspect) && actions.highlightAspect.length === 2 && wheelController) {
      wheelController.highlightAspect(actions.highlightAspect[0], actions.highlightAspect[1]);
    }
    state.pendingShiftDays = Number.isFinite(actions.shiftDays) && actions.shiftDays !== 0 ? actions.shiftDays : null;
    if (Array.isArray(actions.suggestions) && actions.suggestions.length) {
      state.suggestions = actions.suggestions.slice(0, 3);
    }
  }

  function getActiveAspects() {
    if (state.mode === 'biwheel') return state.crossAspects || [];
    return state.chart?.aspects || [];
  }

  function describeFocusTarget() {
    const f = state.focusTarget;
    if (!f) return '全盘星象';
    if (f.kind === 'planet' && f.planet) {
      const prefix = f.ring === 'natal' ? '本命·' : (f.ring === 'transit' ? '流日·' : '');
      return `${prefix}${f.planet.zhName}（${f.planet.sign.zhName} ${f.planet.degreeText} · 第${f.planet.house}宫）`;
    }
    if (f.kind === 'aspect' && f.aspect) {
      return `${f.aspect.aName} ${f.aspect.zhName} ${f.aspect.bName}（容许度 ${f.aspect.orb.toFixed(1)}°）`;
    }
    if (f.kind === 'moon') {
      return `月相聚焦 · ${state.chart?.moon?.phase?.zhName || '今夜月轮'}`;
    }
    return '全盘星象';
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (playRafId !== null) {
      cancelAnimationFrame(playRafId);
      playRafId = null;
    }
    const playBtn = mountedContainer?.querySelector('#obs-play-toggle');
    if (playBtn) {
      playBtn.classList.remove('is-playing');
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.textContent = '▶ 推演';
    }
  }

  function abortOngoingRequest() {
    if (activeRequest) {
      activeRequest.abort();
      activeRequest = null;
    }
    state.isStreaming = false;
  }

  function render(container, { showToast } = {}) {
    if (!container) return;
    const { data, engine, wheel, instruments, poster, manorAI, roomData, atmosphere, sanctuary } = getModules();
    if (!data || !engine || !wheel) return;

    mountedContainer = container;
    if (atmosphere) state.persona = atmosphere.getPersona();

    if (!initialized) {
      initialized = true;
      state.profile = engine.loadProfile();
      computeCurrentState();
      buildShell(container, { showToast });

      window.addEventListener('rose-persona-change', ev => {
        const next = ev?.detail?.persona === 'dark' ? 'dark' : 'classic';
        if (state.persona !== next) {
          state.persona = next;
          computeCurrentState();
          refreshAll(showToast);
        }
      });
    } else {
      computeCurrentState();
      refreshAll(showToast);
    }

    function buildShell(rootEl, helpers) {
      rootEl.innerHTML = '';
      rootEl.dataset.persona = state.persona;

      const stage = el('div', 'obs-stage');
      stage.innerHTML = `
        <div class="obs-stage-backdrop" aria-hidden="true"></div>
        <div class="obs-prop obs-prop-left" data-parallax-depth="1.25" aria-hidden="true">
          <img src="${data.SCENES.armillaryLeft}" alt="" decoding="async">
        </div>
        <div class="obs-prop obs-prop-right" data-parallax-depth="-1.25" aria-hidden="true">
          <img src="${data.SCENES.telescopeRight}" alt="" decoding="async">
        </div>
        <header class="obs-topbar">
          <div class="obs-masthead">
            <img class="obs-corner-ornament" src="${data.UI_ASSETS.cornerFiligree}" alt="" aria-hidden="true">
            <div class="obs-title-plaque">
              <p class="obs-kicker">ROSE REQUIEM · BRASS OBSERVATORY</p>
              <h1 id="observatory-heading">黄铜星象台</h1>
            </div>
          </div>
          <div class="obs-mode-tabs" role="tablist" aria-label="星盘观测模式"></div>
          <div class="obs-topbar-actions">
            <button type="button" class="obs-chrome-btn obs-persona-btn" id="obs-persona-toggle"></button>
            <button type="button" class="obs-chrome-btn" id="obs-archive-open">卷宗归档 <span class="obs-archive-count" id="obs-archive-count"></span></button>
            <button type="button" class="obs-chrome-btn" id="obs-poster-btn">封存星历海报</button>
          </div>
        </header>
        <div class="obs-layout">
          <section class="obs-left-column" aria-label="交互式黄铜星盘舞台">
            <div class="obs-instrument-switcher" role="tablist" aria-label="观测仪器视图"></div>
            <div class="obs-wheel-wrap">
              <div class="obs-instrument-pane" id="obs-wheel-mount" data-instrument-pane="astrolabe"></div>
              <div class="obs-instrument-pane" id="obs-planisphere-mount" data-instrument-pane="planisphere" hidden></div>
              <div class="obs-instrument-pane" id="obs-orrery-mount" data-instrument-pane="orrery" hidden></div>
            </div>
            <div class="obs-epigram-banner" id="obs-epigram-text"></div>
            <div class="obs-scrubber-bar" aria-label="星历时间游标">
              <div class="obs-scrubber-meta">
                <span class="obs-date-readout" id="obs-date-readout"></span>
                <button type="button" class="obs-mini-link" id="obs-birth-toggle">设置本命生辰</button>
              </div>
              <div class="obs-vernier-row">
                <button type="button" class="obs-play-btn" id="obs-play-toggle" aria-pressed="false" title="连续时间推演">▶ 推演</button>
                <button type="button" class="obs-speed-btn" id="obs-speed-toggle" title="切换推演流速">1日/秒</button>
                <div class="obs-slider-wrap">
                  <input type="range" class="obs-time-slider" id="obs-time-slider" min="-180" max="180" step="0.25" value="0" aria-label="连续拨转观星日期（相对基准日天数）">
                </div>
                <span class="obs-offset-readout" id="obs-offset-readout">+0.0日</span>
              </div>
              <div class="obs-scrubber-controls">
                <button type="button" data-shift="-7">-7日</button>
                <button type="button" data-shift="-1">-1日</button>
                <button type="button" data-shift="now" class="is-now">此刻</button>
                <button type="button" data-shift="1">+1日</button>
                <button type="button" data-shift="7">+7日</button>
                <button type="button" data-jump="full">下一满月</button>
                <button type="button" data-jump="new">下一新月</button>
              </div>
              <form class="obs-birth-drawer" id="obs-birth-drawer" hidden>
                <div class="obs-birth-grid">
                  <label><span>称谓</span><input type="text" id="obs-birth-label" maxlength="32"></label>
                  <label><span>出生日期</span><input type="date" id="obs-birth-date" required></label>
                  <label><span>出生时刻</span><input type="time" id="obs-birth-time" required></label>
                  <label><span>观星城市</span><select id="obs-birth-city"></select></label>
                  <label><span>纬度 (°N+)</span><input type="number" id="obs-birth-lat" step="0.01" min="-85" max="85"></label>
                  <label><span>经度 (°E+)</span><input type="number" id="obs-birth-lon" step="0.01" min="-180" max="180"></label>
                  <label><span>时区 (UTC)</span><input type="number" id="obs-birth-tz" step="0.5" min="-12" max="14"></label>
                </div>
                <div class="obs-birth-actions">
                  <button type="submit" class="obs-plate-btn">定格生辰星图</button>
                </div>
              </form>
            </div>
          </section>
          <aside class="obs-right-panel" aria-label="星象解盘与问星台">
            <nav class="obs-panel-tabs" role="tablist" aria-label="右侧详情页签">
              <button type="button" role="tab" data-panel-tab="overview" aria-selected="true">月相与总览</button>
              <button type="button" role="tab" data-panel-tab="ephemeris" aria-selected="false">星历与相位</button>
              <button type="button" role="tab" data-panel-tab="ai" aria-selected="false">案前问星</button>
            </nav>
            <div class="obs-panel-scroll" id="obs-panel-body"></div>
          </aside>
        </div>
        <dialog class="obs-archive-dialog" id="obs-archive-dialog" aria-labelledby="obs-archive-title">
          <div class="obs-dialog-inner">
            <header class="obs-dialog-head">
              <div class="obs-dialog-title-group">
                <img class="obs-dialog-seal-icon" src="${data.UI_ASSETS.waxSealBtn}" alt="" aria-hidden="true">
                <h2 id="obs-archive-title">星象卷宗归档</h2>
              </div>
              <button type="button" class="obs-dialog-close" id="obs-archive-close" aria-label="关闭">×</button>
            </header>
            <div class="obs-dialog-actions">
              <button type="button" class="obs-plate-btn" id="obs-save-snapshot-btn">收存当前星图至卷宗</button>
              <span class="obs-dialog-status" id="obs-archive-status" role="status"></span>
            </div>
            <div class="obs-divider-line" aria-hidden="true"></div>
            <div class="obs-archive-list" id="obs-archive-list"></div>
          </div>
        </dialog>
      `;

      rootEl.append(stage);

      // Populate mode tabs
      const modeBox = stage.querySelector('.obs-mode-tabs');
      for (const m of data.MODES) {
        const btn = el('button', 'obs-mode-crest', '');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.dataset.mode = m.id;
        btn.title = m.desc;
        btn.append(el('span', 'obs-mode-zh', m.zhName), el('small', 'obs-mode-en', m.enName));
        btn.addEventListener('click', () => {
          if (state.mode === m.id) return;
          stopPlayback();
          abortOngoingRequest();
          state.mode = m.id;
          state.focusTarget = null;
          clearAllInstrumentHighlights();
          state.readingText = '';
          state.dualCandle = null;
          state.qaHistory = [];
          state.suggestions = [];
          state.pendingShiftDays = null;
          computeCurrentState();
          refreshAll(helpers?.showToast);
        });
        modeBox.append(btn);
      }

      // Populate 3-way Instrument Switcher (Astrolabe / Planisphere / 3D Orrery)
      const instBar = stage.querySelector('.obs-instrument-switcher');
      for (const inst of INSTRUMENTS) {
        const btn = el('button', 'obs-inst-btn', '');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.dataset.instrument = inst.id;
        btn.append(el('span', 'obs-inst-zh', inst.zhName), el('small', 'obs-inst-en', inst.enName));
        btn.addEventListener('click', () => {
          if (state.instrument === inst.id) return;
          state.instrument = inst.id;
          syncInstrumentPanes();
          renderActiveInstrument();
        });
        instBar.append(btn);
      }

      const handleSelectPlanet = (planet, ringName) => {
        state.focusTarget = { kind: 'planet', planet, ring: ringName };
        if (state.activeTab === 'ephemeris' || state.activeTab === 'ai') {
          renderRightPanel(helpers?.showToast);
        } else {
          renderOverviewHighlightCard();
        }
      };

      // Mount all 3 interactive instruments
      wheelController = wheel.createWheel(stage.querySelector('#obs-wheel-mount'), {
        onSelectPlanet: handleSelectPlanet,
        onSelectAspect(aspect) {
          state.focusTarget = { kind: 'aspect', aspect };
          if (state.activeTab === 'ephemeris' || state.activeTab === 'ai') {
            renderRightPanel(helpers?.showToast);
          } else {
            renderOverviewHighlightCard();
          }
        }
      });

      if (instruments?.createPlanisphere) {
        planisphereController = instruments.createPlanisphere(stage.querySelector('#obs-planisphere-mount'), {
          onSelectPlanet: handleSelectPlanet
        });
      }
      if (instruments?.createOrrery) {
        orreryController = instruments.createOrrery(stage.querySelector('#obs-orrery-mount'), {
          onSelectPlanet: handleSelectPlanet
        });
      }

      function syncInstrumentPanes() {
        stage.querySelectorAll('.obs-inst-btn').forEach(b => {
          const on = b.dataset.instrument === state.instrument;
          b.setAttribute('aria-selected', String(on));
          b.classList.toggle('is-active', on);
        });
        stage.querySelectorAll('[data-instrument-pane]').forEach(pane => {
          pane.hidden = pane.dataset.instrumentPane !== state.instrument;
        });
      }

      function renderActiveInstrument() {
        const payload = {
          mode: state.mode,
          chart: state.chart,
          natalChart: state.natalChart,
          transitChart: state.transitChart,
          crossAspects: state.crossAspects
        };
        if (state.instrument === 'astrolabe') {
          wheelController?.render(payload);
        } else if (state.instrument === 'planisphere') {
          planisphereController?.render(payload);
        } else if (state.instrument === 'orrery') {
          orreryController?.render(payload);
        }
        const ctrl = getActiveInstrumentController();
        if (state.focusTarget?.kind === 'planet' && state.focusTarget.planet) {
          ctrl?.focusPlanet?.(state.focusTarget.planet.id, state.focusTarget.ring);
        } else if (state.focusTarget?.kind === 'aspect' && state.focusTarget.aspect && state.instrument === 'astrolabe') {
          wheelController?.highlightAspect(state.focusTarget.aspect.a, state.focusTarget.aspect.b);
        }
      }

      window.addEventListener('resize', () => {
        if (!active) return;
        if (state.instrument === 'planisphere') planisphereController?.redraw?.();
        if (state.instrument === 'orrery') orreryController?.redraw?.();
      });

      // Populate birth city select & inputs
      const citySelect = stage.querySelector('#obs-birth-city');
      for (const c of data.CITIES) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = `${c.name} (${c.region})`;
        citySelect.append(opt);
      }
      const customOpt = document.createElement('option');
      customOpt.value = 'custom';
      customOpt.textContent = '自定义经纬度';
      citySelect.append(customOpt);

      const birthDateInput = stage.querySelector('#obs-birth-date');
      const birthTimeInput = stage.querySelector('#obs-birth-time');
      const birthTzInput = stage.querySelector('#obs-birth-tz');
      const refreshBirthTzPreview = () => {
        const chosen = data.CITIES.find(c => c.id === citySelect.value);
        const tzName = birthTzInput.dataset.tz ?? chosen?.tz ?? '';
        if (tzName && engine.resolveTimezoneOffsetHours) {
          birthTzInput.value = String(engine.resolveTimezoneOffsetHours(
            birthDateInput.value,
            birthTimeInput.value,
            tzName,
            chosen?.tzOffset ?? 8
          ));
        }
      };

      citySelect.addEventListener('change', () => {
        const chosen = data.CITIES.find(c => c.id === citySelect.value);
        if (chosen) {
          stage.querySelector('#obs-birth-lat').value = String(chosen.lat);
          stage.querySelector('#obs-birth-lon').value = String(chosen.lon);
          birthTzInput.dataset.tz = chosen.tz || '';
          refreshBirthTzPreview();
        } else {
          birthTzInput.dataset.tz = '';
        }
      });
      birthDateInput.addEventListener('change', refreshBirthTzPreview);
      birthTimeInput.addEventListener('change', refreshBirthTzPreview);
      birthTzInput.addEventListener('input', () => {
        birthTzInput.dataset.tz = '';
      });

      stage.querySelector('#obs-birth-toggle').addEventListener('click', () => {
        state.birthDrawerOpen = !state.birthDrawerOpen;
        syncBirthForm();
      });

      stage.querySelector('#obs-birth-drawer').addEventListener('submit', ev => {
        ev.preventDefault();
        const cityId = citySelect.value;
        const chosen = data.CITIES.find(c => c.id === cityId);
        const tzName = typeof birthTzInput.dataset.tz === 'string' ? birthTzInput.dataset.tz : (chosen?.tz || '');
        const dateStr = birthDateInput.value;
        const timeStr = birthTimeInput.value;
        const rawTzOffset = Number(birthTzInput.value);
        const saved = engine.saveProfile({
          label: stage.querySelector('#obs-birth-label').value.trim() || '我的本命盘',
          dateStr,
          timeStr,
          cityId,
          cityName: chosen ? chosen.name : '自定坐标',
          lat: Number(stage.querySelector('#obs-birth-lat').value),
          lon: Number(stage.querySelector('#obs-birth-lon').value),
          tzOffset: tzName && engine.resolveTimezoneOffsetHours
            ? engine.resolveTimezoneOffsetHours(dateStr, timeStr, tzName, rawTzOffset)
            : rawTzOffset,
          tz: tzName
        });
        state.profile = saved;
        state.birthDrawerOpen = false;
        if (state.mode === 'transit') state.mode = 'natal';
        computeCurrentState();
        refreshAll(helpers?.showToast);
        helpers?.showToast?.('生辰星图坐标已定格');
      });

      // Continuous vernier slider & playback controls
      const timeSlider = stage.querySelector('#obs-time-slider');
      const playToggleBtn = stage.querySelector('#obs-play-toggle');
      const speedToggleBtn = stage.querySelector('#obs-speed-toggle');

      function syncScrubberSlider() {
        if (!timeSlider) return;
        const deltaDays = (state.transitDate.getTime() - state.anchorDate.getTime()) / 86400000;
        if (Math.abs(deltaDays) > 180) {
          state.anchorDate = new Date(state.transitDate.getTime());
          timeSlider.value = '0';
        } else {
          timeSlider.value = String(Math.round(deltaDays * 4) / 4);
        }
        const offsetEl = stage.querySelector('#obs-offset-readout');
        if (offsetEl) {
          const shown = (state.transitDate.getTime() - state.anchorDate.getTime()) / 86400000;
          const sign = shown >= 0 ? '+' : '';
          offsetEl.textContent = `${sign}${shown.toFixed(1)}日`;
        }
      }

      function syncModeTabs() {
        stage.querySelectorAll('.obs-mode-crest').forEach(btn => {
          const isCurrent = btn.dataset.mode === state.mode;
          btn.setAttribute('aria-selected', String(isCurrent));
          btn.classList.toggle('is-active', isCurrent);
        });
      }

      function renderLightweightTick() {
        computeCurrentState({ persistSnapshot: false });
        const activeChart = state.chart;
        stage.querySelector('#obs-epigram-text').textContent = activeChart?.epigram ? `「${activeChart.epigram}」` : '';
        stage.querySelector('#obs-date-readout').textContent = `${activeChart?.dateLabel || ''} · ${activeChart?.location?.label || ''}`;
        syncScrubberSlider();
        renderActiveInstrument();
      }

      timeSlider?.addEventListener('input', () => {
        stopPlayback();
        const offsetDays = Number(timeSlider.value) || 0;
        state.transitDate = new Date(state.anchorDate.getTime() + offsetDays * 86400000);
        if (state.mode === 'natal') {
          state.mode = 'transit';
          syncModeTabs();
        }
        renderLightweightTick();
      });

      timeSlider?.addEventListener('change', () => {
        computeCurrentState({ persistSnapshot: true });
        refreshAll(helpers?.showToast);
      });

      speedToggleBtn?.addEventListener('click', () => {
        state.playSpeedIndex = (state.playSpeedIndex + 1) % PLAY_SPEEDS.length;
        speedToggleBtn.textContent = PLAY_SPEEDS[state.playSpeedIndex].label;
      });

      playToggleBtn?.addEventListener('click', () => {
        if (state.isPlaying) {
          stopPlayback();
          computeCurrentState({ persistSnapshot: true });
          refreshAll(helpers?.showToast);
          return;
        }
        if (state.mode === 'natal') {
          state.mode = 'transit';
          syncModeTabs();
        }
        state.isPlaying = true;
        playToggleBtn.classList.add('is-playing');
        playToggleBtn.setAttribute('aria-pressed', 'true');
        playToggleBtn.textContent = '⏸ 暂停';
        lastPlayFrameMs = performance.now();
        lastPanelSyncMs = lastPlayFrameMs;

        const stepFrame = now => {
          if (!state.isPlaying || !active) {
            stopPlayback();
            return;
          }
          const dtSec = Math.min(0.1, Math.max(0, (now - lastPlayFrameMs) / 1000));
          lastPlayFrameMs = now;
          const speed = PLAY_SPEEDS[state.playSpeedIndex] || PLAY_SPEEDS[1];
          state.transitDate = new Date(state.transitDate.getTime() + dtSec * speed.daysPerSec * 86400000);
          renderLightweightTick();
          if (now - lastPanelSyncMs > 420) {
            lastPanelSyncMs = now;
            if (state.activeTab !== 'ai') renderRightPanel(helpers?.showToast);
          }
          playRafId = requestAnimationFrame(stepFrame);
        };
        playRafId = requestAnimationFrame(stepFrame);
      });

      // Scrubber buttons
      stage.querySelectorAll('[data-shift]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopPlayback();
          const val = btn.dataset.shift;
          if (val === 'now') {
            state.transitDate = new Date();
            state.anchorDate = new Date(state.transitDate.getTime());
          } else {
            const days = Number(val);
            state.transitDate = new Date(state.transitDate.getTime() + days * 86400000);
          }
          if (state.mode === 'natal') state.mode = 'transit';
          computeCurrentState();
          refreshAll(helpers?.showToast);
        });
      });

      stage.querySelectorAll('[data-jump]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopPlayback();
          const kind = btn.dataset.jump;
          const targetIso = kind === 'full'
            ? state.chart?.moon?.nextFull?.dateISO
            : state.chart?.moon?.nextNew?.dateISO;
          if (!targetIso) return;
          state.transitDate = new Date(targetIso);
          if (state.mode === 'natal') state.mode = 'transit';
          computeCurrentState();
          refreshAll(helpers?.showToast);
          helpers?.showToast?.(kind === 'full' ? '已拨转至下一满月时刻' : '已拨转至下一新月时刻');
        });
      });

      // Persona toggle
      stage.querySelector('#obs-persona-toggle').addEventListener('click', () => {
        state.persona = atmosphere ? atmosphere.togglePersona() : (state.persona === 'dark' ? 'classic' : 'dark');
        computeCurrentState();
        refreshAll(helpers?.showToast);
      });

      // Panel tabs
      stage.querySelectorAll('[data-panel-tab]').forEach(tab => {
        tab.addEventListener('click', () => {
          state.activeTab = tab.dataset.panelTab || 'overview';
          syncPanelTabs();
          renderRightPanel(helpers?.showToast);
        });
      });

      // Poster export
      stage.querySelector('#obs-poster-btn').addEventListener('click', async () => {
        if (!poster) return;
        const btn = stage.querySelector('#obs-poster-btn');
        btn.disabled = true;
        try {
          const excerpt = manorAI?.stripStageMarkup?.(state.readingText) || '';
          await poster.downloadObservatoryPoster({
            chart: state.chart,
            natalChart: state.natalChart,
            transitChart: state.transitChart,
            crossAspects: state.crossAspects,
            mode: state.mode,
            persona: state.persona,
            epigram: state.chart?.epigram,
            readingExcerpt: excerpt
          });
          helpers?.showToast?.('星象台海报已封存导出');
        } catch (err) {
          helpers?.showToast?.(err?.message || '海报导出失败');
        } finally {
          btn.disabled = false;
        }
      });

      // Archive dialog
      const dialog = stage.querySelector('#obs-archive-dialog');
      stage.querySelector('#obs-archive-open').addEventListener('click', () => {
        renderArchiveList(helpers?.showToast);
        dialog.showModal();
      });
      stage.querySelector('#obs-archive-close').addEventListener('click', () => dialog.close());
      stage.querySelector('#obs-save-snapshot-btn').addEventListener('click', () => {
        if (!state.chart) return;
        const cleanReading = manorAI?.stripStageMarkup?.(state.readingText) || '';
        engine.saveReading({
          mode: state.mode,
          persona: state.persona,
          dateISO: state.chart.dateISO,
          dateLabel: state.chart.dateLabel,
          location: state.chart.location,
          bigThree: state.chart.bigThree,
          moonPhase: state.chart.moon?.phase?.zhName,
          epigram: state.chart.epigram,
          readingExcerpt: cleanReading.slice(0, 360),
          profile: state.profile
        });
        refreshArchiveCount();
        renderArchiveList(helpers?.showToast);
        stage.querySelector('#obs-archive-status').textContent = '已收入星象卷宗。';
        helpers?.showToast?.('星象观测已收入卷宗');
      });

      if (atmosphere?.attachParallax) {
        parallaxController = atmosphere.attachParallax(stage, '[data-parallax-depth]');
        parallaxController.setActive(active);
      }

      refreshAll(helpers?.showToast);
    }

    function syncBirthForm() {
      const stage = mountedContainer?.querySelector('.obs-stage');
      if (!stage || !state.profile) return;
      const drawer = stage.querySelector('#obs-birth-drawer');
      drawer.hidden = !state.birthDrawerOpen;
      stage.querySelector('#obs-birth-toggle').textContent = state.birthDrawerOpen ? '收起生辰面板' : '设置本命生辰';
      if (!state.birthDrawerOpen) return;
      stage.querySelector('#obs-birth-label').value = state.profile.label || '我的本命盘';
      stage.querySelector('#obs-birth-date').value = state.profile.dateStr || '1998-06-21';
      stage.querySelector('#obs-birth-time').value = state.profile.timeStr || '20:30';
      stage.querySelector('#obs-birth-city').value = state.profile.cityId || 'beijing';
      stage.querySelector('#obs-birth-lat').value = String(state.profile.lat);
      stage.querySelector('#obs-birth-lon').value = String(state.profile.lon);
      const tzEl = stage.querySelector('#obs-birth-tz');
      const profileTz = resolveProfileTz(state.profile, data);
      tzEl.dataset.tz = profileTz;
      tzEl.value = profileTz && engine.resolveTimezoneOffsetHours
        ? String(engine.resolveTimezoneOffsetHours(state.profile.dateStr, state.profile.timeStr, profileTz, state.profile.tzOffset))
        : String(state.profile.tzOffset);
    }

    function syncPanelTabs() {
      const stage = mountedContainer?.querySelector('.obs-stage');
      if (!stage) return;
      stage.querySelectorAll('[data-panel-tab]').forEach(btn => {
        const selected = btn.dataset.panelTab === state.activeTab;
        btn.setAttribute('aria-selected', String(selected));
        btn.classList.toggle('is-active', selected);
      });
    }

    function refreshArchiveCount() {
      const badge = mountedContainer?.querySelector('#obs-archive-count');
      if (!badge) return;
      const count = engine.loadArchive().length;
      badge.textContent = count ? `(${count})` : '';
    }

    function refreshAll(toastFn) {
      if (!mountedContainer) return;
      mountedContainer.dataset.persona = state.persona;
      const stage = mountedContainer.querySelector('.obs-stage');
      if (!stage) return;

      const personaBtn = stage.querySelector('#obs-persona-toggle');
      personaBtn.textContent = state.persona === 'dark' ? '午夜荆棘' : '古典玫瑰';

      stage.querySelectorAll('.obs-mode-crest').forEach(btn => {
        const isCurrent = btn.dataset.mode === state.mode;
        btn.setAttribute('aria-selected', String(isCurrent));
        btn.classList.toggle('is-active', isCurrent);
      });

      const activeChart = state.chart;
      stage.querySelector('#obs-epigram-text').textContent = activeChart?.epigram ? `「${activeChart.epigram}」` : '';
      stage.querySelector('#obs-date-readout').textContent = `${activeChart?.dateLabel || ''} · ${activeChart?.location?.label || ''}`;
      const timeSlider = stage.querySelector('#obs-time-slider');
      const offsetEl = stage.querySelector('#obs-offset-readout');
      if (timeSlider) {
        const deltaDays = (state.transitDate.getTime() - state.anchorDate.getTime()) / 86400000;
        if (Math.abs(deltaDays) > 180) {
          state.anchorDate = new Date(state.transitDate.getTime());
          timeSlider.value = '0';
        } else {
          timeSlider.value = String(Math.round(deltaDays * 4) / 4);
        }
        if (offsetEl) {
          const shown = (state.transitDate.getTime() - state.anchorDate.getTime()) / 86400000;
          offsetEl.textContent = `${shown >= 0 ? '+' : ''}${shown.toFixed(1)}日`;
        }
      }

      syncBirthForm();
      syncPanelTabs();
      refreshArchiveCount();

      stage.querySelectorAll('.obs-inst-btn').forEach(b => {
        const on = b.dataset.instrument === state.instrument;
        b.setAttribute('aria-selected', String(on));
        b.classList.toggle('is-active', on);
      });
      stage.querySelectorAll('[data-instrument-pane]').forEach(pane => {
        pane.hidden = pane.dataset.instrumentPane !== state.instrument;
      });

      const payload = {
        mode: state.mode,
        chart: state.chart,
        natalChart: state.natalChart,
        transitChart: state.transitChart,
        crossAspects: state.crossAspects
      };
      if (state.instrument === 'astrolabe') {
        wheelController?.render(payload);
      } else if (state.instrument === 'planisphere') {
        planisphereController?.render(payload);
      } else if (state.instrument === 'orrery') {
        orreryController?.render(payload);
      }
      const ctrl = getActiveInstrumentController();
      if (state.focusTarget?.kind === 'planet' && state.focusTarget.planet) {
        ctrl?.focusPlanet?.(state.focusTarget.planet.id, state.focusTarget.ring);
      } else if (state.focusTarget?.kind === 'aspect' && state.focusTarget.aspect && state.instrument === 'astrolabe') {
        wheelController?.highlightAspect(state.focusTarget.aspect.a, state.focusTarget.aspect.b);
      }

      renderRightPanel(toastFn);
    }

    function renderOverviewHighlightCard() {
      if (state.activeTab === 'overview') renderRightPanel();
    }

    function renderRightPanel(toastFn) {
      const body = mountedContainer?.querySelector('#obs-panel-body');
      if (!body || !state.chart) return;
      body.innerHTML = '';

      if (state.activeTab === 'overview') {
        renderOverviewTab(body, toastFn);
      } else if (state.activeTab === 'ephemeris') {
        renderEphemerisTab(body);
      } else {
        renderAITab(body, toastFn);
      }
    }

    function renderOverviewTab(body, toastFn) {
      const chart = state.chart;
      const summary = engine.synthesizeChartSummary(chart, {
        persona: state.persona,
        crossAspects: state.crossAspects
      });
      const moon = chart.moon;
      const dark = state.persona === 'dark';

      // Moon ritual arched card
      const moonCard = el('section', 'obs-ritual-card');
      const moonHead = el('div', 'obs-ritual-head');
      const moonImg = el('img', 'obs-ritual-moon');
      moonImg.src = moon.phase.asset;
      moonImg.alt = moon.phase.zhName;
      const moonMeta = el('div', 'obs-ritual-meta');
      moonMeta.append(
        el('p', 'obs-ritual-kicker', `${moon.phase.enName.toUpperCase()} · 照度 ${moon.illuminationPct}%`),
        el('h2', 'obs-ritual-title', `${moon.phase.zhName} · ${moon.phase.ritualTitle}`),
        el('p', 'obs-ritual-sign', `月落 ${moon.sign.zhName} · 下次满月约 ${Math.round(moon.nextFull?.daysFromNow ?? 0)} 天后`)
      );
      moonHead.append(moonImg, moonMeta);

      const whisper = el('p', 'obs-whisper-ribbon', dark ? moon.phase.darkWhisper : moon.phase.classicWhisper);
      const ritualActions = el('div', 'obs-ritual-actions');
      const pinMoonBtn = el('button', 'obs-plate-btn', '指星垂询此月相');
      pinMoonBtn.type = 'button';
      pinMoonBtn.addEventListener('click', () => {
        state.focusTarget = { kind: 'moon' };
        state.activeTab = 'ai';
        syncPanelTabs();
        renderRightPanel(toastFn);
      });
      const waltzBtn = el('button', 'obs-ghost-btn', '留声机月夜伴奏');
      waltzBtn.type = 'button';
      waltzBtn.addEventListener('click', () => {
        const playing = sanctuary?.toggleMusic?.();
        toastFn?.(playing ? '已开启留声机圆舞曲伴读' : '留声机已静置');
      });
      ritualActions.append(pinMoonBtn, waltzBtn);
      moonCard.append(moonHead, whisper, ritualActions);
      body.append(moonCard);

      // Selected focus callout if any
      if (state.focusTarget) {
        const focusCard = el('div', 'obs-focus-callout');
        focusCard.append(el('strong', '', '当前星盘指针聚焦：' + describeFocusTarget()));
        const askFocusedBtn = el('button', 'obs-mini-link', '前往案前深问 →');
        askFocusedBtn.type = 'button';
        askFocusedBtn.addEventListener('click', () => {
          state.activeTab = 'ai';
          syncPanelTabs();
          renderRightPanel(toastFn);
        });
        focusCard.append(askFocusedBtn);
        body.append(focusCard);
      }

      // Big Three & Element Balance
      const triadBox = el('section', 'obs-tile-box');
      triadBox.append(el('h3', 'obs-section-title', '星象骨架 · CORE TRIAD'));
      const triadGrid = el('div', 'obs-triad-grid');
      const sunP = chart.planets?.[0];
      const moonP = chart.planets?.[1];
      const ascSign = chart.angles?.ascSign;
      const triadItems = [
        { k: '太阳 SUN', glyph: '☉', sign: sunP?.sign?.zhName || '—', detail: sunP ? `${sunP.degreeText} · 第${sunP.house}宫` : '' },
        { k: '月亮 MOON', glyph: '☽', sign: moonP?.sign?.zhName || '—', detail: moonP ? `${moonP.degreeText} · 第${moonP.house}宫` : '' },
        { k: '上升 ASC', glyph: '↑', sign: ascSign?.zhName || '—', detail: chart.angles ? `${String(Math.floor(chart.angles.asc % 30)).padStart(2, '0')}° · 命宫` : '' }
      ];
      for (const item of triadItems) {
        const cell = el('div', 'obs-triad-cell');
        cell.append(
          el('span', 'obs-triad-kicker', `${item.glyph} ${item.k}`),
          el('strong', 'obs-triad-val', item.sign),
          el('small', 'obs-triad-sub', item.detail)
        );
        triadGrid.append(cell);
      }
      triadBox.append(triadGrid);

      const elMeters = el('div', 'obs-element-meters');
      const totalBodies = Math.max(1, chart.planets?.length || 10);
      for (const [key, label] of [['fire', '火'], ['earth', '土'], ['air', '风'], ['water', '水']]) {
        const count = chart.elements[key] || 0;
        const pct = Math.round((count / totalBodies) * 100);
        const meter = el('div', `obs-el-meter is-${key}`);
        const head = el('div', 'obs-el-meter-head');
        head.append(el('span', '', label), el('strong', '', String(count)));
        const track = el('div', 'obs-el-meter-track');
        const fill = el('div', 'obs-el-meter-fill');
        fill.style.width = `${pct}%`;
        track.append(fill);
        meter.append(head, track);
        elMeters.append(meter);
      }
      triadBox.append(elMeters);

      if (chart.retrogradePlanets.length) {
        const retroLine = el('div', 'obs-retro-strip');
        retroLine.append(
          el('span', 'obs-retro-tag', 'R 逆行'),
          el('span', 'obs-retro-names', chart.retrogradePlanets.map(p => p.zhName).join(' · '))
        );
        triadBox.append(retroLine);
      }
      body.append(triadBox);

      // Offline synthesis scroll
      const scrollBox = el('section', 'obs-scroll-box');
      scrollBox.append(el('h3', 'obs-section-title', '古典占星初解'));
      for (const p of summary.paragraphs) {
        scrollBox.append(el('p', 'obs-scroll-para', p));
      }
      const goAiBtn = el('button', 'obs-plate-btn', '开启案前 AI 深度解盘与双烛对勘');
      goAiBtn.type = 'button';
      goAiBtn.addEventListener('click', () => {
        state.activeTab = 'ai';
        syncPanelTabs();
        renderRightPanel(toastFn);
      });
      scrollBox.append(goAiBtn);
      body.append(scrollBox);
    }

    function renderEphemerisTab(body) {
      const chart = state.chart;
      const dark = state.persona === 'dark';

      // Planets table
      const pHeader = el('div', 'obs-table-header', '行星落座与宫位（点击联动星盘指针）');
      body.append(pHeader);

      const pList = el('div', 'obs-ephemeris-list');
      const targetPlanets = state.mode === 'biwheel' && state.natalChart
        ? [
            ...chart.planets.map(p => ({ p, ring: 'transit', tag: '流日' })),
            ...state.natalChart.planets.map(p => ({ p, ring: 'natal', tag: '本命' }))
          ]
        : chart.planets.map(p => ({ p, ring: 'primary', tag: '' }));

      for (const { p, ring, tag } of targetPlanets) {
        const row = el('div', 'obs-ephemeris-row');
        const isFocused = state.focusTarget?.kind === 'planet' &&
          state.focusTarget.planet?.id === p.id && state.focusTarget.ring === ring;
        row.classList.toggle('is-focused', Boolean(isFocused));

        const left = el('div', 'obs-eph-main');
        const pImg = el('img', 'obs-eph-icon');
        pImg.src = p.asset;
        pImg.alt = p.zhName;
        const zImg = el('img', 'obs-eph-zodiac');
        zImg.src = p.sign.asset;
        zImg.alt = p.sign.zhName;
        const textWrap = el('div', 'obs-eph-text');
        const titleRow = el('div', 'obs-eph-title');
        titleRow.append(el('strong', '', `${tag ? tag + '·' : ''}${p.zhName} ${p.glyph}`));
        if (p.retrograde) {
          const rBadge = el('img', 'obs-retro-icon');
          rBadge.src = data.UI_ASSETS.retrogradeBadge;
          rBadge.alt = '逆行';
          rBadge.title = '逆行 (Retrograde)';
          titleRow.append(rBadge);
        }
        textWrap.append(
          titleRow,
          el('span', 'obs-eph-sub', `${p.sign.zhName} ${p.degreeText} · 第${p.house}宫 (${p.houseMeta.zhName.split('·')[1]?.trim() || ''})`),
          el('p', 'obs-eph-note', dark ? p.darkNote : p.classicNote)
        );
        left.append(pImg, zImg, textWrap);

        const pinBtn = el('button', 'obs-mini-link', '指星垂询');
        pinBtn.type = 'button';
        pinBtn.addEventListener('click', ev => {
          ev.stopPropagation();
          getActiveInstrumentController()?.focusPlanet?.(p.id, ring);
          state.focusTarget = { kind: 'planet', planet: p, ring };
          state.activeTab = 'ai';
          syncPanelTabs();
          renderRightPanel();
        });

        row.addEventListener('click', () => {
          getActiveInstrumentController()?.focusPlanet?.(p.id, ring);
          state.focusTarget = { kind: 'planet', planet: p, ring };
          renderEphemerisTabFocus();
        });

        row.append(left, pinBtn);
        pList.append(row);
      }
      body.append(pList);

      // Aspects table
      const aspects = getActiveAspects();
      const aHeader = el('div', 'obs-table-header', state.mode === 'biwheel' ? '流日 × 本命交叉相位' : '主要托勒密相位');
      body.append(aHeader);

      if (!aspects.length) {
        body.append(el('p', 'obs-empty-hint', '当前时刻无容许度内的主要托勒密相位。'));
      } else {
        const aList = el('div', 'obs-aspect-list');
        for (const asp of aspects) {
          const card = el('div', 'obs-aspect-row');
          card.style.setProperty('--aspect-color', asp.color);
          const isFocused = state.focusTarget?.kind === 'aspect' &&
            state.focusTarget.aspect?.a === asp.a && state.focusTarget.aspect?.b === asp.b;
          card.classList.toggle('is-focused', Boolean(isFocused));

          const info = el('div', 'obs-aspect-info');
          info.append(
            el('strong', '', `${asp.aName} ${asp.glyph} ${asp.bName} · ${asp.zhName} (${asp.orb.toFixed(1)}° ${asp.applying ? '入相' : '出相'})`),
            el('p', '', dark ? asp.darkMean : asp.classicMean)
          );
          const askBtn = el('button', 'obs-mini-link', '问此相位');
          askBtn.type = 'button';
          askBtn.addEventListener('click', ev => {
            ev.stopPropagation();
            wheelController?.highlightAspect(asp.a, asp.b);
            if (state.instrument !== 'astrolabe') {
              getActiveInstrumentController()?.focusPlanet?.(asp.a, state.mode === 'biwheel' ? 'transit' : 'primary');
            }
            state.focusTarget = { kind: 'aspect', aspect: asp };
            state.activeTab = 'ai';
            syncPanelTabs();
            renderRightPanel();
          });
          card.addEventListener('click', () => {
            wheelController?.highlightAspect(asp.a, asp.b);
            if (state.instrument !== 'astrolabe') {
              getActiveInstrumentController()?.focusPlanet?.(asp.a, state.mode === 'biwheel' ? 'transit' : 'primary');
            }
            state.focusTarget = { kind: 'aspect', aspect: asp };
            renderEphemerisTabFocus();
          });
          card.append(info, askBtn);
          aList.append(card);
        }
        body.append(aList);
      }

      function renderEphemerisTabFocus() {
        renderRightPanel();
      }
    }

    function renderAITab(body, toastFn) {
      const chart = state.chart;
      const prefs = manorAI?.getMemoryPrefs?.() || { observatory: true, tarot: true, fortune: true, chronicle: true };
      const previewCtx = manorAI?.collectManorContext?.();

      // 1. Expandable Memory Capsule
      const memDetails = el('details', 'obs-memory-capsule');
      const memSummary = el('summary', 'obs-memory-summary');
      const activeCount = Object.values(prefs).filter(Boolean).length;
      memSummary.append(
        el('span', '', `本次带入庄园记忆 (${activeCount}/4 路)`),
        el('small', '', previewCtx?.tarot?.cards?.length ? `已衔接近局塔罗 ${previewCtx.tarot.cards[0]}` : '跨馆上下文同步')
      );
      const memBody = el('div', 'obs-memory-body');
      const memFields = [
        ['observatory', '本命星盘与今夜天象'],
        ['tarot', '近期塔罗牌阵记忆'],
        ['fortune', '近期玫瑰签语'],
        ['chronicle', '公开书卷手记（自动屏蔽加密日记）']
      ];
      for (const [key, label] of memFields) {
        const lbl = el('label', 'obs-memory-check');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(prefs[key]);
        cb.addEventListener('change', () => {
          manorAI?.setMemoryPrefs?.({ [key]: cb.checked });
          renderRightPanel(toastFn);
        });
        lbl.append(cb, el('span', '', label));
        memBody.append(lbl);
      }
      const previewText = manorAI?.formatContextSummary?.(previewCtx, { memoryPrefs: prefs }) || '';
      memBody.append(el('pre', 'obs-memory-preview', previewText));
      memDetails.append(memSummary, memBody);
      body.append(memDetails);

      // 2. Focus Pin Bar
      const focusBar = el('div', 'obs-ai-focus-bar');
      focusBar.append(el('span', 'obs-ai-focus-label', '垂询聚焦：' + describeFocusTarget()));
      if (state.focusTarget) {
        const clearBtn = el('button', 'obs-mini-link', '重置为全盘');
        clearBtn.type = 'button';
        clearBtn.addEventListener('click', () => {
          state.focusTarget = null;
          clearAllInstrumentHighlights();
          renderRightPanel(toastFn);
        });
        focusBar.append(clearBtn);
      }
      body.append(focusBar);

      // 3. Action Controls
      const controls = el('div', 'obs-ai-actions');
      const deepBtn = el('button', 'obs-plate-btn', state.isStreaming ? '推演中…' : '深度解盘');
      deepBtn.type = 'button';
      deepBtn.disabled = state.isStreaming;

      const dualBtn = el('button', 'obs-plate-btn', '双烛对勘');
      dualBtn.type = 'button';
      dualBtn.disabled = state.isStreaming;

      const condenseBtn = el('button', 'obs-seal-plaque-btn', '');
      condenseBtn.type = 'button';
      condenseBtn.title = '凝练压入书卷档案';
      condenseBtn.setAttribute('aria-label', '凝练压入书卷档案');
      condenseBtn.disabled = state.isStreaming;
      condenseBtn.append(el('span', '', '压入档案'));

      controls.append(deepBtn, dualBtn, condenseBtn);
      body.append(controls);

      // 4. Streaming / Reading Output Container
      const outputBox = el('div', 'obs-ai-output');
      if (state.readingText) {
        outputBox.append(el('p', 'obs-ai-reading-text', manorAI?.stripStageMarkup?.(state.readingText) || state.readingText));
      } else {
        outputBox.append(el('p', 'obs-ai-placeholder', '点击星盘上任意行星或相位弦线即可指星垂询；或点「深度解盘」「双烛对勘」开启本次观星对谈。'));
      }

      if (state.pendingShiftDays) {
        const jumpWrap = el('div', 'obs-stage-jump');
        const label = state.pendingShiftDays > 0 ? `+${state.pendingShiftDays} 天后的天象` : `${state.pendingShiftDays} 天前的天象`;
        const jumpBtn = el('button', 'obs-mini-link', `拨转黄铜游标查看 ${label} →`);
        jumpBtn.type = 'button';
        jumpBtn.addEventListener('click', () => {
          state.transitDate = new Date(state.transitDate.getTime() + state.pendingShiftDays * 86400000);
          state.pendingShiftDays = null;
          if (state.mode === 'natal') state.mode = 'transit';
          computeCurrentState();
          refreshAll(toastFn);
        });
        jumpWrap.append(jumpBtn);
        outputBox.append(jumpWrap);
      }

      if (state.dualCandle) {
        const divider = el('div', 'obs-divider-line');
        divider.setAttribute('aria-hidden', 'true');
        outputBox.append(divider);
        const dualGrid = el('div', 'obs-dual-candle-grid');
        const makeSide = (kind, title, text) => {
          const card = el('article', `obs-candle-card is-${kind}`);
          card.append(el('h4', '', title), el('p', '', text));
          const btn = el('button', 'obs-mini-link', `沿「${kind === 'classic' ? '古典玫瑰' : '午夜荆棘'}」深问`);
          btn.type = 'button';
          btn.disabled = state.isStreaming;
          btn.addEventListener('click', () => {
            if (atmosphere && state.persona !== kind) {
              state.persona = atmosphere.setPersona(kind);
              computeCurrentState();
            }
            askFollowup(`我决定循着${title}的方向继续看，下一步切入口在哪里？`);
          });
          card.append(btn);
          return card;
        };
        dualGrid.append(
          makeSide('classic', '古典玫瑰 · 顺势安顿', state.dualCandle.roseText),
          makeSide('dark', '午夜荆棘 · 直面代价', state.dualCandle.thornText)
        );
        outputBox.append(dualGrid);
      }
      body.append(outputBox);

      // 5. Q&A History
      if (state.qaHistory.length) {
        const thread = el('div', 'obs-qa-thread');
        for (const turn of state.qaHistory) {
          const qNode = el('div', 'obs-qa-q', `来客：${turn.q}`);
          const aNode = el('div', 'obs-qa-a', manorAI?.stripStageMarkup?.(turn.a) || turn.a);
          thread.append(qNode, aNode);
        }
        body.append(thread);
      }

      // 6. Suggestion Chips (诱导追问签)
      const chips = state.suggestions.length
        ? state.suggestions
        : ['这一轮星象最该守住什么边界？', '近期最容易踩中哪颗星的盲区？', '三天后或满月时局面会有何转机？'];
      const chipRow = el('div', 'obs-suggestion-chips');
      for (const chipText of chips) {
        const chipBtn = el('button', 'obs-chip-btn', chipText);
        chipBtn.type = 'button';
        chipBtn.disabled = state.isStreaming;
        chipBtn.addEventListener('click', () => askFollowup(chipText));
        chipRow.append(chipBtn);
      }
      body.append(chipRow);

      // 7. Followup Input Form — input bezel strictly separate from submit button
      const form = el('form', 'obs-ask-form');
      const inputShell = el('div', 'obs-input-shell');
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'obs-ask-input';
      input.placeholder = '输入案前追问，如：这颗逆行水星对我眼下的抉择意味着什么？';
      input.maxLength = 240;
      inputShell.append(input);
      const sendBtn = el('button', 'obs-plate-btn obs-ask-submit', state.isStreaming ? '中止' : '呈问');
      sendBtn.type = state.isStreaming ? 'button' : 'submit';
      if (state.isStreaming) {
        sendBtn.addEventListener('click', () => {
          abortOngoingRequest();
          renderRightPanel(toastFn);
        });
      }
      form.append(inputShell, sendBtn);
      form.addEventListener('submit', ev => {
        ev.preventDefault();
        const q = input.value.trim();
        if (!q || state.isStreaming) return;
        input.value = '';
        askFollowup(q);
      });
      body.append(form);

      // Wire action handlers
      deepBtn.addEventListener('click', () => runDeepReading());
      dualBtn.addEventListener('click', () => runDualCandle());
      condenseBtn.addEventListener('click', () => runChronicleCondense());

      async function resolveContextAndConfig() {
        const ctx = manorAI?.collectManorContextAsync
          ? await manorAI.collectManorContextAsync(undefined, roomData)
          : manorAI?.collectManorContext?.();
        const cfg = roomData?.readAIConfig ? await roomData.readAIConfig().catch(() => null) : null;
        return { ctx, cfg };
      }

      async function runDeepReading() {
        abortOngoingRequest();
        const ctrl = new AbortController();
        activeRequest = ctrl;
        state.isStreaming = true;
        state.readingText = '';
        renderRightPanel(toastFn);

        try {
          const { ctx, cfg } = await resolveContextAndConfig();
          if (ctrl.signal.aborted) return;

          if (cfg && manorAI) {
            const { systemPrompt, messages } = manorAI.buildObservatoryReadingPrompt({
              chart: state.chart,
              natalChart: state.natalChart,
              transitChart: state.transitChart,
              mode: state.mode,
              focusTarget: state.focusTarget,
              persona: state.persona,
              context: ctx
            });
            const raw = await manorAI.streamReply({
              config: cfg,
              messages,
              instruction: systemPrompt,
              tokenLimit: 900,
              signal: ctrl.signal,
              onDelta: (_, full) => {
                if (activeRequest !== ctrl || ctrl.signal.aborted) return;
                state.readingText = full;
                const p = mountedContainer?.querySelector('.obs-ai-reading-text') || mountedContainer?.querySelector('.obs-ai-placeholder');
                if (p) {
                  p.className = 'obs-ai-reading-text';
                  p.textContent = manorAI.stripStageMarkup(full);
                }
              }
            });
            if (activeRequest !== ctrl || ctrl.signal.aborted) return;
            const parsed = manorAI.parseStageActions(raw);
            state.readingText = parsed.cleanText;
            applyStageActions(parsed.actions);
          } else {
            const off = manorAI.offlineObservatoryReading({
              chart: state.chart,
              focusTarget: state.focusTarget,
              persona: state.persona,
              context: ctx
            });
            await manorAI.streamOfflineText(off.text, {
              signal: ctrl.signal,
              onDelta: (_, full) => {
                if (activeRequest !== ctrl || ctrl.signal.aborted) return;
                state.readingText = full;
                const p = mountedContainer?.querySelector('.obs-ai-reading-text') || mountedContainer?.querySelector('.obs-ai-placeholder');
                if (p) {
                  p.className = 'obs-ai-reading-text';
                  p.textContent = full;
                }
              }
            });
            if (activeRequest !== ctrl || ctrl.signal.aborted) return;
            applyStageActions(off.actions);
          }
        } catch (err) {
          if (activeRequest === ctrl && !ctrl.signal.aborted) {
            const off = manorAI?.offlineObservatoryReading?.({
              chart: state.chart,
              focusTarget: state.focusTarget,
              persona: state.persona
            });
            if (off) {
              state.readingText = off.text;
              applyStageActions(off.actions);
            }
            toastFn?.(err?.message ? `已切换离线星象直读（${err.message}）` : '已使用离线星象直读');
          }
        } finally {
          if (activeRequest === ctrl) {
            activeRequest = null;
            state.isStreaming = false;
            renderRightPanel(toastFn);
          }
        }
      }

      async function runDualCandle() {
        abortOngoingRequest();
        const ctrl = new AbortController();
        activeRequest = ctrl;
        state.isStreaming = true;
        renderRightPanel(toastFn);

        try {
          const { ctx, cfg } = await resolveContextAndConfig();
          if (activeRequest !== ctrl || ctrl.signal.aborted) return;

          if (cfg && manorAI) {
            const { systemPrompt, messages } = manorAI.buildDualCandlePrompt({
              chart: state.chart,
              natalChart: state.natalChart,
              transitChart: state.transitChart,
              mode: state.mode,
              focusTarget: state.focusTarget,
              persona: state.persona,
              context: ctx
            });
            const raw = await manorAI.streamReply({
              config: cfg,
              messages,
              instruction: systemPrompt,
              tokenLimit: 950,
              signal: ctrl.signal
            });
            if (activeRequest !== ctrl || ctrl.signal.aborted) return;
            const parsed = manorAI.parseDualCandleReply(raw);
            state.dualCandle = { roseText: parsed.roseText, thornText: parsed.thornText };
            applyStageActions(parsed.actions);
          } else {
            const off = manorAI.offlineDualCandle({
              chart: state.chart,
              focusTarget: state.focusTarget,
              context: ctx
            });
            state.dualCandle = { roseText: off.roseText, thornText: off.thornText };
            applyStageActions(off.actions);
          }
        } catch (err) {
          if (activeRequest === ctrl && !ctrl.signal.aborted) {
            const off = manorAI?.offlineDualCandle?.({ chart: state.chart, focusTarget: state.focusTarget });
            if (off) {
              state.dualCandle = { roseText: off.roseText, thornText: off.thornText };
              applyStageActions(off.actions);
            }
            toastFn?.('已点亮离线双烛对勘');
          }
        } finally {
          if (activeRequest === ctrl) {
            activeRequest = null;
            state.isStreaming = false;
            renderRightPanel(toastFn);
          }
        }
      }

      async function askFollowup(qText) {
        abortOngoingRequest();
        const ctrl = new AbortController();
        activeRequest = ctrl;
        state.isStreaming = true;
        const turn = { q: qText, a: '…' };
        let receivedDelta = false;
        state.qaHistory.push(turn);
        renderRightPanel(toastFn);

        try {
          const { ctx, cfg } = await resolveContextAndConfig();
          if (activeRequest !== ctrl || ctrl.signal.aborted) return;

          if (cfg && manorAI) {
            const { systemPrompt, messages } = manorAI.buildObservatoryFollowupPrompt({
              chart: state.chart,
              natalChart: state.natalChart,
              transitChart: state.transitChart,
              mode: state.mode,
              focusTarget: state.focusTarget,
              history: state.qaHistory.slice(0, -1),
              question: qText,
              persona: state.persona,
              context: ctx
            });
            const raw = await manorAI.streamReply({
              config: cfg,
              messages,
              instruction: systemPrompt,
              tokenLimit: 800,
              signal: ctrl.signal,
              onDelta: (_, full) => {
                if (activeRequest !== ctrl || ctrl.signal.aborted) return;
                receivedDelta = true;
                turn.a = full;
                const nodes = mountedContainer?.querySelectorAll('.obs-qa-a');
                const last = nodes?.[nodes.length - 1];
                if (last) last.textContent = manorAI.stripStageMarkup(full);
              }
            });
            if (activeRequest !== ctrl || ctrl.signal.aborted) return;
            const parsed = manorAI.parseStageActions(raw);
            turn.a = parsed.cleanText;
            applyStageActions(parsed.actions);
          } else {
            const off = manorAI.offlineObservatoryFollowup({
              chart: state.chart,
              focusTarget: state.focusTarget,
              question: qText,
              persona: state.persona,
              context: ctx
            });
            await manorAI.streamOfflineText(off.text, {
              signal: ctrl.signal,
              onDelta: (_, full) => {
                if (activeRequest !== ctrl || ctrl.signal.aborted) return;
                receivedDelta = true;
                turn.a = full;
                const nodes = mountedContainer?.querySelectorAll('.obs-qa-a');
                const last = nodes?.[nodes.length - 1];
                if (last) last.textContent = full;
              }
            });
            if (activeRequest !== ctrl || ctrl.signal.aborted) return;
            applyStageActions(off.actions);
          }
        } catch {
          if (activeRequest === ctrl && !ctrl.signal.aborted) {
            const off = manorAI?.offlineObservatoryFollowup?.({
              chart: state.chart,
              focusTarget: state.focusTarget,
              question: qText,
              persona: state.persona
            });
            if (off) {
              turn.a = off.text;
              applyStageActions(off.actions);
            }
          }
        } finally {
          if (ctrl.signal.aborted && !receivedDelta) {
            const idx = state.qaHistory.indexOf(turn);
            if (idx >= 0) state.qaHistory.splice(idx, 1);
          }
          if (activeRequest === ctrl) {
            activeRequest = null;
            state.isStreaming = false;
            renderRightPanel(toastFn);
          }
        }
      }

      async function runChronicleCondense() {
        if (!roomData?.saveChroniclePost) {
          toastFn?.('书卷档案库暂未就绪');
          return;
        }
        condenseBtn.disabled = true;
        try {
          const { cfg } = await resolveContextAndConfig();
          let notePayload = null;
          if (cfg && manorAI && typeof roomData.requestModelReply === 'function') {
            try {
              const { systemPrompt, messages } = manorAI.buildChronicleCondensePrompt({
                chart: state.chart,
                focusTarget: state.focusTarget,
                readingText: state.readingText,
                qaHistory: state.qaHistory,
                persona: state.persona
              });
              const raw = await roomData.requestModelReply(configFrom(cfg), messages, undefined, systemPrompt, 500);
              const jsonMatch = String(raw || '').match(/\{[\s\S]*\}/);
              if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                if (parsed?.content) {
                  notePayload = {
                    title: parsed.title || '星象观测手记',
                    subtitle: parsed.subtitle || state.chart.bigThree,
                    category: '黄铜星象台',
                    content: parsed.content
                  };
                }
              }
            } catch {}
          }
          if (!notePayload) {
            notePayload = manorAI.offlineChronicleCondense({
              chart: state.chart,
              focusTarget: state.focusTarget,
              readingText: state.readingText,
              qaHistory: state.qaHistory
            });
          }
          await roomData.saveChroniclePost(notePayload);
          toastFn?.('观测批注已凝练压入《书卷档案》');
        } catch (err) {
          toastFn?.(err?.message || '写入书卷档案失败');
        } finally {
          condenseBtn.disabled = false;
        }
      }

      function configFrom(cfg) {
        return cfg;
      }
    }

    function renderArchiveList(toastFn) {
      const listEl = mountedContainer?.querySelector('#obs-archive-list');
      const statusEl = mountedContainer?.querySelector('#obs-archive-status');
      if (!listEl) return;
      listEl.innerHTML = '';
      const entries = engine.loadArchive();
      if (!entries.length) {
        listEl.append(el('p', 'obs-empty-hint', '卷宗里尚未封存星图。点击上方按钮收存当前星象观测。'));
        return;
      }
      for (const entry of entries) {
        const card = el('article', 'obs-archive-card');
        card.append(
          el('h3', '', `${entry.moonPhase || '星象观测'} · ${entry.dateLabel || ''}`),
          el('p', 'obs-archive-meta', `${entry.bigThree || ''} · ${entry.location?.label || ''}`)
        );
        if (entry.epigram) card.append(el('p', 'obs-archive-quote', `「${entry.epigram}」`));
        if (entry.readingExcerpt) card.append(el('p', 'obs-archive-excerpt', entry.readingExcerpt));

        const row = el('div', 'obs-archive-actions');
        const restoreBtn = el('button', 'obs-mini-link', '召回此星图');
        restoreBtn.type = 'button';
        restoreBtn.addEventListener('click', () => {
          stopPlayback();
          abortOngoingRequest();
          state.mode = entry.mode || 'transit';
          state.transitDate = entry.dateISO ? new Date(entry.dateISO) : new Date();
          state.anchorDate = new Date(state.transitDate.getTime());
          state.focusTarget = null;
          state.dualCandle = null;
          state.qaHistory = [];
          state.suggestions = [];
          state.pendingShiftDays = null;
          state.readingText = entry.readingExcerpt || '';
          if (entry.persona === 'classic' || entry.persona === 'dark') {
            state.persona = atmosphere ? atmosphere.setPersona(entry.persona) : entry.persona;
          }
          if (entry.profile) {
            state.profile = { ...entry.profile };
            natalCacheKey = '';
          }
          computeCurrentState();
          refreshAll(toastFn);
          mountedContainer?.querySelector('#obs-archive-dialog')?.close();
          toastFn?.('已回溯该档案快照（未覆盖你的本命档案）');
        });
        const delBtn = el('button', 'obs-mini-link is-danger', '移出卷宗');
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          engine.deleteReading(entry.id);
          refreshArchiveCount();
          renderArchiveList(toastFn);
          if (statusEl) statusEl.textContent = '已移出该星象记录。';
        });
        row.append(restoreBtn, delBtn);
        card.append(row);
        listEl.append(card);
      }
    }
  }

  function setActive(isActive) {
    active = Boolean(isActive);
    parallaxController?.setActive?.(active);
    if (!active) {
      stopPlayback();
      abortOngoingRequest();
    }
  }

  return { render, setActive };
});
