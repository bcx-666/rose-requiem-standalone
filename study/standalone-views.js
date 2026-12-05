(() => {
  'use strict';

  const PROVIDERS = {
    openai: {
      label: 'OpenAI / 兼容接口',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4.1-mini',
      models: [
        { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini', hint: '均衡高速 · 推荐' },
        { id: 'gpt-4.1', label: 'GPT-4.1', hint: '旗舰长文本' },
        { id: 'gpt-4o-mini', label: 'GPT-4o Mini', hint: '轻量多模态' },
        { id: 'gpt-4o', label: 'GPT-4o', hint: '经典多模态' },
        { id: 'o4-mini', label: 'o4-mini', hint: '推理模型' },
      ]
    },
    gemini: {
      label: 'Google AI Studio / Gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
      model: 'gemini-4-hydrogen',
      models: [
        { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', hint: '均衡高速 · 推荐' },
        { id: 'gemini-4-argon', label: 'Gemini 4 Argon', hint: '高效推理' },
        { id: 'gemini-4-neon', label: 'Gemini 4 Neon', hint: '旗舰高智' },
        { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon', hint: '深度推理旗舰' },
        { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', hint: '极速低成本' },
        { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite', hint: '轻量高频' },
      ]
    },
    anthropic: {
      label: 'Anthropic Claude',
      endpoint: 'https://api.anthropic.com/v1/messages',
      model: 'claude-sonnet-4-20250514',
      models: [
        { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4', hint: '均衡主力 · 推荐' },
        { id: 'claude-opus-4-20250514', label: 'Claude Opus 4', hint: '旗舰深度写作' },
        { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet', hint: '经典平衡' },
        { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku', hint: '极速轻量' },
      ]
    },
    responses: {
      label: 'OpenAI Responses API',
      endpoint: 'https://api.openai.com/v1/responses',
      model: 'gpt-4.1-mini',
      models: [
        { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini', hint: '均衡高速 · 推荐' },
        { id: 'gpt-4.1', label: 'GPT-4.1', hint: '旗舰推理写作' },
        { id: 'gpt-4o-mini', label: 'GPT-4o Mini', hint: '轻量低成本' },
        { id: 'o4-mini', label: 'o4-mini', hint: '高阶推理' },
      ]
    }
  };

  const CUSTOM_MODEL_SENTINEL = '__custom__';

  function resolveModelsUrl(endpoint) {
    const parsed = new URL(endpoint || 'https://api.openai.com/v1/chat/completions');
    let pathname = parsed.pathname.replace(/\/+$/, '');
    if (/\/models$/i.test(pathname)) {
      return `${parsed.origin}${pathname}`;
    }
    pathname = pathname
      .replace(/\/(?:chat\/completions|completions|responses|audio\/speech|speech|realtime)$/i, '')
      .replace(/\/+$/, '');
    return pathname ? `${parsed.origin}${pathname}/models` : `${parsed.origin}/v1/models`;
  }

  async function fetchAvailableAIModels({ provider, endpoint, apiKey } = {}) {
    const key = typeof apiKey === 'string' ? apiKey.trim() : '';
    const ep = typeof endpoint === 'string' ? endpoint.trim() : '';
    if (!key) return { ok: false, models: [], message: '请先填写 API Key 再拉取可用模型列表。' };

    if (provider === 'gemini' || /generativelanguage\.googleapis\.com/i.test(ep)) {
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
          headers: { 'x-goog-api-key': key }
        });
        if (!res.ok) return { ok: false, models: [], message: `拉取失败 (HTTP ${res.status})，请核对 API Key 或网络代理。` };
        const data = await res.json();
        const items = Array.isArray(data?.models) ? data.models : [];
        const models = items
          .filter(m => {
            const methods = Array.isArray(m?.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
            const id = String(m?.name || '');
            return methods.includes('generateContent') && !/embedding|imagen|veo|aqa/i.test(id);
          })
          .map(m => {
            const id = String(m.name || '').replace(/^models\//, '');
            return { id, label: m.displayName || id, hint: 'Google AI Studio 可用' };
          })
          .filter(m => m.id)
          .slice(0, 60);
        return {
          ok: true,
          models,
          message: models.length ? `已从 Google AI Studio 拉取 ${models.length} 个对话模型。` : '未检索到可用对话模型，已保留预设。'
        };
      } catch (err) {
        return { ok: false, models: [], message: `拉取模型失败：${err?.message || '请检查网络连通性。'}` };
      }
    }

    if (provider === 'anthropic') {
      return { ok: false, models: PROVIDERS.anthropic.models, message: 'Anthropic 浏览器端受 CORS 限制，已提供最新官方预设并支持自定义输入。' };
    }

    try {
      const modelsUrl = resolveModelsUrl(ep || 'https://api.openai.com/v1/chat/completions');
      const res = await fetch(modelsUrl, { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) return { ok: false, models: [], message: `拉取失败 (HTTP ${res.status})，请检查端点与密钥。` };
      const data = await res.json();
      const raw = Array.isArray(data?.data) ? data.data : [];
      const models = raw
        .map(m => String(m?.id || '').trim())
        .filter(id => id && !/embedding|whisper|tts|dall-e|moderation/i.test(id))
        .slice(0, 60)
        .map(id => ({ id, label: id, hint: '接口返回' }));
      return {
        ok: true,
        models,
        message: models.length ? `已从接口拉取 ${models.length} 个模型。` : '接口未返回模型列表，已保留预设。'
      };
    } catch (err) {
      return { ok: false, models: [], message: `拉取模型失败：${err?.message || '请检查地址或跨域策略。'}` };
    }
  }

  function createModelPicker({ id, panelEl, initialValue = '', options = [], placeholder = '输入自定义模型 ID', onFetchModels = null, signal = null }) {
    const wrap = el('div', 'rose-model-picker');
    const row = el('div', 'rose-model-picker-row');
    const dropdown = el('div', 'rose-dropdown');

    const trigger = Object.assign(el('button', 'rose-dropdown-trigger'), {
      type: 'button',
      id: `${id}-trigger`
    });
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', `${id}-menu`);

    const triggerLabel = el('span', 'rose-dropdown-label', initialValue || '选择模型');
    const triggerChevron = el('span', 'rose-dropdown-chevron');
    triggerChevron.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 6L8 10.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    trigger.append(triggerLabel, triggerChevron);

    const menu = Object.assign(el('ul', 'rose-dropdown-menu'), {
      id: `${id}-menu`,
      hidden: true
    });
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-labelledby', trigger.id);
    dropdown.append(trigger, menu);

    const input = Object.assign(el('input', 'rose-input rose-model-custom-input'), {
      id,
      type: 'text',
      value: initialValue,
      placeholder,
      required: true,
      autocomplete: 'off'
    });

    let currentOptions = [];
    let customMode = false;
    let focusedIndex = -1;

    function dedupeOptions(list) {
      const seen = new Set();
      const out = [];
      for (const item of (list || [])) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        out.push({ id: item.id, label: item.label || item.id, hint: item.hint || '' });
      }
      return out;
    }

    function syncActiveDescendant() {
      for (let i = 0; i < menu.children.length; i++) {
        menu.children[i].classList.toggle('is-focused', !menu.hidden && i === focusedIndex);
      }
      if (menu.hidden) {
        trigger.removeAttribute('aria-activedescendant');
        return;
      }
      const activeNode = (focusedIndex >= 0 && menu.children[focusedIndex]) || menu.querySelector('.rose-dropdown-option.is-selected');
      if (activeNode?.id) trigger.setAttribute('aria-activedescendant', activeNode.id);
      else trigger.removeAttribute('aria-activedescendant');
    }

    function setOpen(open) {
      menu.hidden = !open;
      dropdown.classList.toggle('is-open', open);
      panelEl?.classList.toggle('has-open-dropdown', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        const activeKey = customMode ? CUSTOM_MODEL_SENTINEL : input.value.trim();
        focusedIndex = Array.from(menu.children).findIndex(n => n.dataset.value === activeKey);
        if (focusedIndex < 0) focusedIndex = 0;
      } else {
        focusedIndex = -1;
      }
      syncActiveDescendant();
    }

    function syncVisual() {
      const val = input.value.trim();
      const matched = currentOptions.find(opt => opt.id === val);
      if (!customMode && matched) {
        triggerLabel.textContent = matched.label === matched.id ? matched.id : `${matched.label} (${matched.id})`;
        input.hidden = true;
      } else if (customMode || (val && !matched)) {
        customMode = true;
        triggerLabel.textContent = val ? `自定义 · ${val}` : '自定义模型 ID…';
        input.hidden = false;
      } else if (currentOptions[0]) {
        const first = currentOptions[0];
        input.value = first.id;
        triggerLabel.textContent = first.label === first.id ? first.id : `${first.label} (${first.id})`;
        input.hidden = true;
      }

      const activeKey = customMode ? CUSTOM_MODEL_SENTINEL : input.value.trim();
      for (const node of menu.children) {
        const selected = node.dataset.value === activeKey;
        node.classList.toggle('is-selected', selected);
        node.setAttribute('aria-selected', String(selected));
      }
      syncActiveDescendant();
    }

    function rebuildMenu() {
      const items = [];
      currentOptions.forEach((opt, idx) => {
        const li = el('li', 'rose-dropdown-option');
        li.id = `${id}-opt-${idx}`;
        li.setAttribute('role', 'option');
        li.tabIndex = -1;
        li.dataset.value = opt.id;
        li.append(
          el('span', 'rose-dropdown-option-mark', '◆'),
          el('span', 'rose-dropdown-option-label', opt.id),
          el('span', 'rose-dropdown-option-hint', opt.hint || opt.label)
        );
        items.push(li);
      });
      const customLi = el('li', 'rose-dropdown-option');
      customLi.id = `${id}-opt-custom`;
      customLi.setAttribute('role', 'option');
      customLi.tabIndex = -1;
      customLi.dataset.value = CUSTOM_MODEL_SENTINEL;
      customLi.append(
        el('span', 'rose-dropdown-option-mark', '✦'),
        el('span', 'rose-dropdown-option-label', '自定义模型 ID…'),
        el('span', 'rose-dropdown-option-hint', '手动填写')
      );
      items.push(customLi);
      menu.replaceChildren(...items);
      syncVisual();
    }

    function setOptions(nextOptions, nextValue) {
      currentOptions = dedupeOptions(nextOptions);
      if (nextValue !== undefined) {
        input.value = nextValue;
        customMode = Boolean(nextValue && !currentOptions.some(o => o.id === nextValue));
      } else if (!customMode && !currentOptions.some(o => o.id === input.value.trim()) && currentOptions[0]) {
        input.value = currentOptions[0].id;
      }
      rebuildMenu();
    }

    function mergeFetchedOptions(fetched) {
      const merged = dedupeOptions([...currentOptions, ...(fetched || [])]);
      currentOptions = merged;
      if (customMode && currentOptions.some(o => o.id === input.value.trim())) {
        customMode = false;
      }
      rebuildMenu();
    }

    function selectValue(val, closeMenu = true) {
      if (val === CUSTOM_MODEL_SENTINEL) {
        const hadPresetVal = currentOptions.some(o => o.id === input.value.trim());
        customMode = true;
        if (hadPresetVal) input.value = '';
        syncVisual();
        if (closeMenu) setOpen(false);
        input.focus();
        input.select?.();
        return;
      }
      customMode = false;
      input.value = val;
      syncVisual();
      if (closeMenu) {
        setOpen(false);
        trigger.focus();
      }
    }

    trigger.onclick = () => setOpen(menu.hidden);
    trigger.onkeydown = event => {
      const keys = ['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Escape') { setOpen(false); return; }
      const vals = [...currentOptions.map(o => o.id), CUSTOM_MODEL_SENTINEL];
      if (event.key === 'Enter' || event.key === ' ') {
        if (menu.hidden) {
          setOpen(true);
        } else {
          const chosen = vals[Math.max(0, focusedIndex)] ?? vals[0];
          selectValue(chosen, true);
        }
        return;
      }
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      if (menu.hidden) {
        setOpen(true);
      } else {
        focusedIndex = (focusedIndex + delta + vals.length) % vals.length;
        syncActiveDescendant();
        menu.children[focusedIndex]?.scrollIntoView?.({ block: 'nearest' });
      }
    };

    menu.onclick = event => {
      const item = event.target.closest('.rose-dropdown-option');
      if (!item) return;
      selectValue(item.dataset.value, true);
    };

    input.oninput = () => {
      if (customMode) syncVisual();
    };

    const onDocDown = event => {
      if (!dropdown.isConnected) {
        document.removeEventListener('pointerdown', onDocDown);
        return;
      }
      if (!dropdown.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDocDown, signal ? { signal } : undefined);

    row.append(dropdown);
    let fetchBtn = null;
    if (typeof onFetchModels === 'function') {
      fetchBtn = Object.assign(el('button', 'rose-btn rose-model-fetch-btn', '拉取模型'), {
        type: 'button',
        id: `${id}-fetch`,
        title: '使用当前 API Key 从接口获取账号可用模型列表'
      });
      fetchBtn.onclick = async () => {
        fetchBtn.disabled = true;
        fetchBtn.textContent = '拉取中…';
        try {
          const result = await onFetchModels();
          if (result?.models?.length) {
            mergeFetchedOptions(result.models);
            setOpen(true);
          }
        } finally {
          fetchBtn.disabled = false;
          fetchBtn.textContent = '拉取模型';
        }
      };
      row.append(fetchBtn);
    }

    wrap.append(row, input);
    setOptions(options, initialValue);

    return {
      element: wrap,
      input,
      trigger,
      fetchBtn,
      getValue: () => input.value.trim(),
      setValue: val => {
        input.value = val || '';
        customMode = Boolean(val && !currentOptions.some(o => o.id === val));
        syncVisual();
      },
      setOptions,
      mergeFetchedOptions,
      setFetchVisible: visible => {
        if (fetchBtn) fetchBtn.hidden = !visible;
      }
    };
  }

  function createSelectDropdown({ selectEl, panelEl, signal = null, getHint = null }) {
    selectEl.classList.add('rose-select-native');
    selectEl.tabIndex = -1;
    selectEl.setAttribute('aria-hidden', 'true');

    const baseId = selectEl.id || ('rose-sel-' + Math.random().toString(36).slice(2, 8));
    const dropdown = el('div', 'rose-dropdown');
    const trigger = Object.assign(el('button', 'rose-dropdown-trigger'), {
      type: 'button',
      id: `${baseId}-trigger`
    });
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', `${baseId}-menu`);

    const triggerLabel = el('span', 'rose-dropdown-label', '');
    const triggerChevron = el('span', 'rose-dropdown-chevron');
    triggerChevron.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 6L8 10.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    trigger.append(triggerLabel, triggerChevron);

    const menu = Object.assign(el('ul', 'rose-dropdown-menu'), {
      id: `${baseId}-menu`,
      hidden: true
    });
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-labelledby', trigger.id);
    dropdown.append(trigger, menu);

    let optionEls = [];
    let focusedIndex = -1;

    function syncActiveDescendant() {
      optionEls.forEach((node, idx) => {
        node.classList.toggle('is-focused', !menu.hidden && idx === focusedIndex);
      });
      if (menu.hidden) {
        trigger.removeAttribute('aria-activedescendant');
        return;
      }
      const activeNode = (focusedIndex >= 0 && optionEls[focusedIndex]) || optionEls.find(item => item.dataset.value === selectEl.value);
      if (activeNode?.id) trigger.setAttribute('aria-activedescendant', activeNode.id);
      else trigger.removeAttribute('aria-activedescendant');
    }

    function sync() {
      const current = selectEl.value;
      const activeOpt = Array.from(selectEl.options || selectEl.children || []).find(o => o.value === current);
      triggerLabel.textContent = activeOpt?.textContent || current || '';
      for (const item of optionEls) {
        const selected = item.dataset.value === current;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-selected', String(selected));
      }
      syncActiveDescendant();
    }

    function rebuild() {
      const nativeOptions = Array.from(selectEl.options || selectEl.children || []);
      optionEls = nativeOptions.map((opt, idx) => {
        const item = el('li', 'rose-dropdown-option');
        item.id = `${baseId}-opt-${idx}`;
        item.setAttribute('role', 'option');
        item.tabIndex = -1;
        item.dataset.value = opt.value;
        const hintText = typeof getHint === 'function' ? (getHint(opt.value) || '') : '';
        item.append(
          el('span', 'rose-dropdown-option-mark', '◆'),
          el('span', 'rose-dropdown-option-label', opt.textContent || opt.value),
          el('span', 'rose-dropdown-option-hint', hintText)
        );
        return item;
      });
      menu.replaceChildren(...optionEls);
      sync();
    }

    function setOpen(open) {
      menu.hidden = !open;
      dropdown.classList.toggle('is-open', open);
      panelEl?.classList.toggle('has-open-dropdown', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        focusedIndex = optionEls.findIndex(o => o.dataset.value === selectEl.value);
        if (focusedIndex < 0) focusedIndex = 0;
      } else {
        focusedIndex = -1;
      }
      syncActiveDescendant();
    }

    function choose(value, closeMenu = true) {
      const exists = optionEls.some(o => o.dataset.value === value);
      if (!exists) return;
      const changed = selectEl.value !== value;
      selectEl.value = value;
      sync();
      if (changed) selectEl.onchange?.();
      if (closeMenu) {
        setOpen(false);
        trigger.focus();
      }
    }

    trigger.onclick = () => setOpen(menu.hidden);
    trigger.onkeydown = event => {
      const keys = ['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Escape') { setOpen(false); return; }
      if (event.key === 'Enter' || event.key === ' ') {
        if (menu.hidden) {
          setOpen(true);
        } else if (optionEls[focusedIndex]) {
          choose(optionEls[focusedIndex].dataset.value, true);
        }
        return;
      }
      if (!optionEls.length) return;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      if (menu.hidden) {
        setOpen(true);
      } else {
        focusedIndex = (focusedIndex + delta + optionEls.length) % optionEls.length;
        syncActiveDescendant();
        optionEls[focusedIndex]?.scrollIntoView?.({ block: 'nearest' });
      }
    };

    menu.onclick = event => {
      const item = event.target.closest('.rose-dropdown-option');
      if (!item) return;
      choose(item.dataset.value, true);
    };

    const onDocPointerDown = event => {
      if (!dropdown.isConnected) {
        document.removeEventListener('pointerdown', onDocPointerDown);
        return;
      }
      if (!dropdown.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDocPointerDown, signal ? { signal } : undefined);

    rebuild();
    return { element: dropdown, trigger, rebuild, sync, choose, setOpen };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function formatStamp(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '近期';
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
      }).format(new Date(ms));
    } catch {
      return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function maskSecret(key) {
    if (typeof key !== 'string' || !key) return '未设置';
    if (key.length <= 8) return '••••••••';
    return key.slice(0, 3) + '••••••' + key.slice(-4);
  }

  function attachConfirmAction(btn, { confirmLabel = '确认操作？', onConfirm, signal = null, onError = null } = {}) {
    if (!btn) return;
    const defaultLabel = btn.textContent;
    let confirming = false;
    let timer = 0;
    const reset = () => {
      confirming = false;
      clearTimeout(timer);
      timer = 0;
      btn.classList.remove('is-confirming');
      btn.textContent = defaultLabel;
    };
    signal?.addEventListener('abort', () => clearTimeout(timer), { once: true });
    btn.onclick = async () => {
      if (!confirming) {
        confirming = true;
        btn.classList.add('is-confirming');
        btn.textContent = confirmLabel;
        clearTimeout(timer);
        timer = setTimeout(reset, 4000);
        return;
      }
      reset();
      btn.disabled = true;
      try {
        await onConfirm?.();
      } catch (err) {
        onError?.(err);
      } finally {
        btn.disabled = false;
      }
    };
  }

  function isLocalhostHost() {
    const host = globalThis.location?.hostname ?? '';
    return host === '' || host === '127.0.0.1' || host === 'localhost' || host === '::1';
  }

  let chronicleTab = 'notes';

  async function renderChronicle(container, { showToast, restoreTabFocus = false } = {}) {
    if (!container) return;
    container._roseChronicleAbort?.abort();
    const controller = new AbortController();
    container._roseChronicleAbort = controller;
    const { signal } = controller;

    const roomData = window.RoseRoomData;
    const storyData = window.RoseStoryData;
    const storyServices = window.RoseStoryServices;

    const obsEngine = window.RoseObservatoryEngine;
    const obsRecords = obsEngine?.loadArchive?.() || [];

    let posts = [];
    let postsError = null;
    try {
      posts = await (roomData?.listChroniclePosts?.() || Promise.resolve([]));
    } catch (err) {
      postsError = err;
    }
    if (signal.aborted) return;

    const bookmarks = storyData?.listBookmarks?.() || [];
    const fortunes = roomData?.listFortunes?.() || [];

    function appendClampedBody(card, text) {
      const value = String(text || '');
      const body = el('div', 'rose-card-body', value);
      card.append(body);
      if (value.length > 240) {
        body.classList.add('is-clamped');
        const toggle = Object.assign(el('button', 'rose-expand-btn', '展开全文'), { type: 'button' });
        toggle.setAttribute('aria-expanded', 'false');
        toggle.onclick = () => {
          const collapsed = body.classList.toggle('is-clamped');
          toggle.textContent = collapsed ? '展开全文' : '收起';
          toggle.setAttribute('aria-expanded', String(!collapsed));
        };
        card.append(toggle);
      }
    }

    const shell = el('div', 'standalone-shell');
    const head = el('header', 'standalone-head');
    const titleBox = el('div');
    titleBox.append(
      el('p', 'standalone-kicker', 'ROSE REQUIEM · CHRONICLE'),
      Object.assign(el('h1', 'standalone-title', '书卷档案'), { id: 'chronicle-heading' }),
      el('p', 'standalone-subtitle', '整理私房故事书签、玫瑰签语、星象卷宗与个人庄园手记；写入手记的片段可直接作为剧场灵感。')
    );

    const tabs = el('div', 'standalone-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '档案分类');

    let notesCount = posts.length;
    let notesTabBtn = null;
    const tabDefs = [
      ['notes', `书卷手记 (${notesCount})`],
      ['bookmarks', `夜话书签 (${bookmarks.length})`],
      ['fortunes', `玫瑰签匣 (${fortunes.length})`],
      ['observatory', `星象卷宗 (${obsRecords.length})`]
    ];
    for (const [id, label] of tabDefs) {
      const btn = el('button', 'rose-tab', label);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(chronicleTab === id));
      if (id === 'notes') notesTabBtn = btn;
      btn.onclick = () => {
        chronicleTab = id;
        renderChronicle(container, { showToast, restoreTabFocus: true });
      };
      tabs.append(btn);
    }
    head.append(titleBox, tabs);
    shell.append(head);

    if (chronicleTab === 'notes') {
      const composePanel = el('section', 'rose-panel');
      composePanel.append(
        el('h2', 'rose-panel-title', '撰写庄园手记'),
        el('p', 'rose-panel-desc', '写下的手记保存在当前浏览器的本地存档中，可在 Sanctuary「炉边夜话」里选作故事灵感。')
      );
      const form = el('form', 'rose-form');
      const row = el('div', 'rose-form-row');
      const titleField = el('div', 'rose-field');
      const titleInput = Object.assign(el('input', 'rose-input'), {
        id: 'chronicle-note-title', type: 'text', placeholder: '例如：雨夜书房手记', maxLength: 120
      });
      titleField.append(Object.assign(el('label', '', '标题'), { htmlFor: titleInput.id }), titleInput);

      const subField = el('div', 'rose-field');
      const subInput = Object.assign(el('input', 'rose-input'), {
        id: 'chronicle-note-subtitle', type: 'text', placeholder: '可选副题或栏目', maxLength: 120
      });
      subField.append(Object.assign(el('label', '', '副题 / 标签'), { htmlFor: subInput.id }), subInput);
      row.append(titleField, subField);

      const contentField = el('div', 'rose-field');
      const contentInput = Object.assign(el('textarea', 'rose-textarea'), {
        id: 'chronicle-note-content', placeholder: '记录庄园夜雨、灵感片段或人物随笔…', required: true, maxLength: 20000
      });
      contentField.append(Object.assign(el('label', '', '正文'), { htmlFor: contentInput.id }), contentInput);

      const actions = el('div', 'rose-actions');
      const submitBtn = Object.assign(el('button', 'rose-btn primary', '收入书卷手记'), { type: 'submit' });
      actions.append(submitBtn);
      form.append(row, contentField, actions);
      form.onsubmit = async event => {
        event.preventDefault();
        submitBtn.disabled = true;
        try {
          await roomData.saveChroniclePost({
            title: titleInput.value,
            subtitle: subInput.value,
            content: contentInput.value
          });
          showToast?.('手记已收入书卷档案');
          await renderChronicle(container, { showToast });
        } catch (err) {
          showToast?.(err?.message || '保存手记失败');
        } finally {
          submitBtn.disabled = false;
        }
      };
      composePanel.append(form);
      shell.append(composePanel);

      const listPanel = el('section', 'rose-panel');
      listPanel.append(el('h2', 'rose-panel-title', '已收录手记'));
      if (postsError) {
        listPanel.append(el('p', 'rose-status-line is-error', '本地手记数据库读取失败：' + (postsError?.message || '请检查浏览器存储权限后重试。')));
      } else if (!posts.length) {
        listPanel.append(el('div', 'rose-empty', '尚无手记条目。可在上方撰写新随笔，或在「夜话书签」中将故事结局归档到这里。'));
      } else {
        const grid = el('div', 'rose-grid');
        for (const post of posts) {
          const card = el('article', 'rose-card');
          const cHead = el('div', 'rose-card-head');
          const left = el('div');
          left.append(
            el('h3', 'rose-card-title', post.title || '无题手记'),
            el('p', 'rose-card-meta', [post.category || '玫瑰庄园', post.subtitle, formatStamp(post.updated || post.created)].filter(Boolean).join(' · '))
          );
          const delBtn = Object.assign(el('button', 'rose-btn danger', '删除'), { type: 'button' });
          attachConfirmAction(delBtn, {
            confirmLabel: '确认删除？',
            signal,
            onConfirm: async () => {
              await roomData.deleteChroniclePost(post.id);
              showToast?.('已移除该手记');
              await renderChronicle(container, { showToast });
            },
            onError: err => showToast?.(err?.message || '删除手记失败')
          });
          cHead.append(left, delBtn);
          card.append(cHead);
          appendClampedBody(card, post.content || '');
          grid.append(card);
        }
        listPanel.append(grid);
      }
      shell.append(listPanel);
    }

    if (chronicleTab === 'bookmarks') {
      const panel = el('section', 'rose-panel');
      panel.append(
        el('h2', 'rose-panel-title', '炉边夜话书签'),
        el('p', 'rose-panel-desc', '在 Sanctuary 剧场中读完任意结局后会留下一枚书签；可将其一键归档为长期手记。')
      );
      if (!bookmarks.length) {
        panel.append(el('div', 'rose-empty', '还没有已收藏的故事书签。前往 Sanctuary 书架或壁炉扶手椅，听完一卷故事吧。'));
      } else {
        const grid = el('div', 'rose-grid');
        for (const mark of bookmarks) {
          const card = el('article', 'rose-card');
          const cHead = el('div', 'rose-card-head');
          const left = el('div');
          left.append(
            el('h3', 'rose-card-title', mark.title),
            el('p', 'rose-card-meta', [mark.endingTitle, mark.date, mark.source].filter(Boolean).join(' · '))
          );
          const archiveBtn = Object.assign(el('button', 'rose-btn primary', '归档到手记'), { type: 'button' });
          archiveBtn.onclick = async () => {
            archiveBtn.disabled = true;
            try {
              await storyServices.archiveBookmark(mark);
              notesCount += 1;
              if (notesTabBtn) notesTabBtn.textContent = `书卷手记 (${notesCount})`;
              archiveBtn.textContent = '已归档 ✓';
              showToast?.('已归档至书卷手记');
            } catch (err) {
              archiveBtn.disabled = false;
              showToast?.(err?.message || '归档失败');
            }
          };
          cHead.append(left, archiveBtn);
          card.append(cHead);
          if (mark.quote) card.append(el('blockquote', 'rose-card-quote', `「${mark.quote}」`));
          if (Array.isArray(mark.acts) && mark.acts.length) {
            const details = el('details', 'rose-details');
            details.append(el('summary', '', `展开 ${mark.acts.length} 幕摘录`));
            const ol = el('ol', 'rose-act-list');
            for (const act of mark.acts) {
              const li = el('li');
              li.textContent = (act.response ? `[回应: ${act.response}] ` : '') + (act.narration || '');
              ol.append(li);
            }
            details.append(ol);
            card.append(details);
          }
          grid.append(card);
        }
        panel.append(grid);
      }
      shell.append(panel);
    }

    if (chronicleTab === 'fortunes') {
      const panel = el('section', 'rose-panel');
      panel.append(
        el('h2', 'rose-panel-title', '玫瑰签匣'),
        el('p', 'rose-panel-desc', '每日在 Sanctuary 玫瑰雨窗或签匣抽取的花语签语。')
      );
      if (!fortunes.length) {
        panel.append(el('div', 'rose-empty', '签匣目前空着。去 Sanctuary 窗前摘取今日的第一支玫瑰签吧。'));
      } else {
        const grid = el('div', 'rose-grid');
        for (const cardData of fortunes) {
          const card = el('article', 'rose-card');
          const cHead = el('div', 'rose-card-head');
          cHead.append(
            el('h3', 'rose-card-title', cardData.title),
            el('span', 'rose-badge', cardData.date)
          );
          card.append(
            cHead,
            el('p', 'rose-card-meta', cardData.emblem),
            el('p', 'rose-card-body', cardData.text),
            el('blockquote', 'rose-card-quote', cardData.blessing)
          );
          grid.append(card);
        }
        panel.append(grid);
      }
      shell.append(panel);
    }

    if (chronicleTab === 'observatory') {
      const panel = el('section', 'rose-panel');
      panel.append(
        el('h2', 'rose-panel-title', '星象卷宗'),
        el('p', 'rose-panel-desc', '在「黄铜星象台」封存的观测快照与题辞记录；点击「凝练压入档案」后生成的深度摘要会归入「书卷手记」。')
      );
      if (!obsRecords.length) {
        panel.append(el('div', 'rose-empty', '卷宗尚空。前往 Observatory 收存一次天象或本命观测吧。'));
      } else {
        const grid = el('div', 'rose-grid');
        for (const rec of obsRecords) {
          const card = el('article', 'rose-card');
          const cHead = el('div', 'rose-card-head');
          const info = el('div');
          info.append(
            el('h3', 'rose-card-title', `${rec.moonPhase || '星象观测'} · ${rec.dateLabel || ''}`),
            el('p', 'rose-card-meta', [rec.bigThree, rec.location?.label].filter(Boolean).join(' · '))
          );
          const delBtn = Object.assign(el('button', 'rose-btn danger', '移除'), { type: 'button' });
          attachConfirmAction(delBtn, {
            confirmLabel: '确认移除？',
            signal,
            onConfirm: () => {
              obsEngine?.deleteReading?.(rec.id);
              showToast?.('已移除该星象记录');
              renderChronicle(container, { showToast });
            },
            onError: err => showToast?.(err?.message || '移除记录失败')
          });
          cHead.append(info, delBtn);
          card.append(cHead);
          if (rec.epigram) card.append(el('blockquote', 'rose-card-quote', `「${rec.epigram}」`));
          if (rec.readingExcerpt) appendClampedBody(card, rec.readingExcerpt);
          grid.append(card);
        }
        panel.append(grid);
      }
      shell.append(panel);
    }

    container.replaceChildren(shell);
    if (restoreTabFocus) {
      shell.querySelector('.rose-tab[aria-selected="true"]')?.focus({ preventScroll: true });
    }
  }

  async function renderSettings(container, { showToast, restoreFocusSelector = '' } = {}) {
    if (!container) return;
    container._roseSettingsAbort?.abort();
    const viewAbort = new AbortController();
    container._roseSettingsAbort = viewAbort;
    const { signal } = viewAbort;

    const roomData = window.RoseRoomData;
    const sanctuary = window.PaperRoomSanctuary;
    let configs = [];
    let configsError = null;
    try {
      configs = await (roomData?.listAIConfigs?.() || Promise.resolve([]));
    } catch (err) {
      configsError = err;
    }
    const activeParsed = roomData?.parseAIConfig?.(configs) || null;

    const shell = el('div', 'standalone-shell');
    const head = el('header', 'standalone-head');
    const titleBox = el('div');
    titleBox.append(
      el('p', 'standalone-kicker', 'ROSE REQUIEM · SETTINGS'),
      Object.assign(el('h1', 'standalone-title', '庄园设置与档案工坊'), { id: 'settings-heading' }),
      el('p', 'standalone-subtitle', '配置你自己的 AI 接口、导出或恢复本地存档，以及管理声音偏好。所有凭据仅留存在当前浏览器中。')
    );
    head.append(titleBox);
    shell.append(head);

    // 1. AI Configuration Panel
    const aiPanel = el('section', 'rose-panel');
    const aiHead = el('div', 'rose-panel-head');
    const activeStatus = el('span', 'rose-badge' + (activeParsed ? ' is-ok' : ''));
    activeStatus.textContent = activeParsed
      ? `当前启用 · ${activeParsed.model}`
      : '未启用 · 离线典藏可用';
    aiHead.append(el('h2', 'rose-panel-title', 'AI 模型接口配置'), activeStatus);
    aiPanel.append(
      aiHead,
      el('p', 'rose-panel-desc', '用于 Sanctuary 茶歇与夜话剧场、Tarot 深度解牌与案前追问。若不配置，仍可离线游玩全部内置典藏与互动分支。')
    );

    const form = el('form', 'rose-form');
    const row1 = el('div', 'rose-form-row');
    const providerField = el('div', 'rose-field');
    const providerSelect = Object.assign(el('select', 'rose-select rose-select-native'), {
      id: 'settings-ai-provider',
      tabIndex: -1
    });
    providerSelect.setAttribute('aria-hidden', 'true');
    for (const [value, info] of Object.entries(PROVIDERS)) {
      const option = el('option', '', info.label);
      option.value = value;
      providerSelect.append(option);
    }

    const providerDropdown = createSelectDropdown({
      selectEl: providerSelect,
      panelEl: aiPanel,
      signal,
      getHint: val => PROVIDERS[val]?.model || ''
    });
    const trigger = providerDropdown.trigger;
    const syncDropdown = () => providerDropdown.sync();
    const selectProvider = (value, closeMenu = true) => providerDropdown.choose(value, closeMenu);
    providerField.append(
      Object.assign(el('label', '', '接口协议'), { htmlFor: trigger.id }),
      providerSelect,
      providerDropdown.element
    );

    const nameField = el('div', 'rose-field');
    const nameInput = Object.assign(el('input', 'rose-input'), {
      id: 'settings-ai-name', type: 'text', placeholder: '例如：主用 Gemini / 夜间模型', maxLength: 80
    });
    nameField.append(Object.assign(el('label', '', '配置备注名（可选）'), { htmlFor: nameInput.id }), nameInput);
    row1.append(providerField, nameField);

    const row2 = el('div', 'rose-form-row');
    const endpointField = el('div', 'rose-field');
    const endpointInput = Object.assign(el('input', 'rose-input'), {
      id: 'settings-ai-endpoint', type: 'url', value: PROVIDERS.openai.endpoint, required: true
    });
    endpointField.append(Object.assign(el('label', '', 'API Endpoint'), { htmlFor: endpointInput.id }), endpointInput);

    const modelField = el('div', 'rose-field');
    const aiModelPicker = createModelPicker({
      id: 'settings-ai-model',
      panelEl: aiPanel,
      initialValue: PROVIDERS.openai.model,
      options: PROVIDERS.openai.models,
      placeholder: '输入自定义模型 ID（例如 gemini-4-hydrogen）',
      signal,
      onFetchModels: async () => {
        const res = await fetchAvailableAIModels({
          provider: providerSelect.value,
          endpoint: endpointInput.value,
          apiKey: keyInput.value
        });
        showToast?.(res.message);
        return res;
      }
    });
    const modelInput = aiModelPicker.input;
    modelField.append(Object.assign(el('label', '', '模型 ID'), { htmlFor: aiModelPicker.trigger.id }), aiModelPicker.element);
    row2.append(endpointField, modelField);

    const keyField = el('div', 'rose-field');
    const keyWrap = el('div', 'rose-secret-wrap');
    const keyInput = Object.assign(el('input', 'rose-input'), {
      id: 'settings-ai-key', type: 'password', placeholder: '输入你的 API Key（仅存本地 IndexedDB）', required: true, autocomplete: 'off'
    });
    const toggleKeyBtn = Object.assign(el('button', 'rose-btn', '显示'), { type: 'button' });
    toggleKeyBtn.onclick = () => {
      const hidden = keyInput.type === 'password';
      keyInput.type = hidden ? 'text' : 'password';
      toggleKeyBtn.textContent = hidden ? '隐藏' : '显示';
    };
    keyWrap.append(keyInput, toggleKeyBtn);
    keyField.append(Object.assign(el('label', '', 'API Key'), { htmlFor: keyInput.id }), keyWrap);

    const activeLabel = el('label', 'rose-checkbox');
    const activeCheckbox = Object.assign(el('input'), { type: 'checkbox', checked: true });
    activeLabel.append(activeCheckbox, el('span', '', '保存并设为当前优先模型'));

    const presetEndpoints = new Set(Object.values(PROVIDERS).map(p => p.endpoint));
    const presetModels = new Set(Object.values(PROVIDERS).flatMap(p => [p.model, ...(p.models || []).map(m => m.id)]));
    providerSelect.onchange = () => {
      const preset = PROVIDERS[providerSelect.value];
      if (!preset) return;
      if (!endpointInput.value.trim() || presetEndpoints.has(endpointInput.value.trim())) endpointInput.value = preset.endpoint;
      const keepCustom = modelInput.value.trim() && !presetModels.has(modelInput.value.trim());
      aiModelPicker.setOptions(preset.models || [{ id: preset.model, label: preset.model }], keepCustom ? modelInput.value.trim() : preset.model);
      aiModelPicker.setFetchVisible(providerSelect.value !== 'anthropic');
    };

    let editingConfigId = null;
    const formActions = el('div', 'rose-actions');
    const saveBtn = Object.assign(el('button', 'rose-btn primary', '保存模型配置'), { type: 'submit', id: 'settings-ai-save' });
    const cancelEditBtn = Object.assign(el('button', 'rose-btn', '取消编辑'), { type: 'button', hidden: true });
    const testBtn = Object.assign(el('button', 'rose-btn', '测试连接'), { type: 'button' });
    const testResult = el('div', 'rose-status-line');
    testResult.hidden = true;

    function resetAIForm() {
      editingConfigId = null;
      saveBtn.textContent = '保存模型配置';
      cancelEditBtn.hidden = true;
      nameInput.value = '';
      providerSelect.value = 'openai';
      syncDropdown();
      endpointInput.value = PROVIDERS.openai.endpoint;
      aiModelPicker.setOptions(PROVIDERS.openai.models, PROVIDERS.openai.model);
      aiModelPicker.setFetchVisible(true);
      keyInput.value = '';
      activeCheckbox.checked = true;
    }

    cancelEditBtn.onclick = () => {
      resetAIForm();
      showToast?.('已退出编辑模式');
    };

    testBtn.onclick = async () => {
      const candidate = roomData?.parseAIConfig?.([{
        provider: providerSelect.value,
        endpoint: endpointInput.value,
        model: modelInput.value,
        apiKey: keyInput.value
      }]);
      if (!candidate) {
        testResult.hidden = false;
        testResult.className = 'rose-status-line is-error';
        testResult.textContent = '请先填写合法的 Endpoint、Model 与 API Key。';
        return;
      }
      testBtn.disabled = true;
      testResult.hidden = false;
      testResult.className = 'rose-status-line';
      testResult.textContent = '正在向模型发送连通测试…';
      const ctrl = new AbortController();
      try {
        const reply = await roomData.requestModelReply(
          candidate,
          [{ role: 'user', content: '请只回复“连线成功”四个字。' }],
          ctrl.signal,
          '你正在进行接口连通性测试，请简短回应。',
          1024,
          20000
        );
        testResult.className = 'rose-status-line is-ok';
        testResult.textContent = `连接成功 · 返回：${reply.slice(0, 80)}`;
      } catch (err) {
        testResult.className = 'rose-status-line is-error';
        const code = err?.status ? ` (HTTP ${err.status})` : '';
        testResult.textContent = `连接未通过${code}：${err?.message || '请检查接口地址、密钥或跨域权限。'}`;
      } finally {
        testBtn.disabled = false;
      }
    };

    form.onsubmit = async event => {
      event.preventDefault();
      saveBtn.disabled = true;
      try {
        await roomData.saveAIConfig({
          id: editingConfigId || undefined,
          name: nameInput.value,
          provider: providerSelect.value,
          endpoint: endpointInput.value,
          model: modelInput.value,
          apiKey: keyInput.value,
          active: activeCheckbox.checked
        });
        showToast?.(editingConfigId ? 'AI 模型配置已更新' : 'AI 模型配置已保存');
        await renderSettings(container, { showToast, restoreFocusSelector: '#settings-ai-save' });
      } catch (err) {
        showToast?.(err?.message || '保存配置失败');
      } finally {
        saveBtn.disabled = false;
      }
    };

    formActions.append(saveBtn, cancelEditBtn, testBtn);
    form.append(row1, row2, keyField, activeLabel, formActions, testResult);
    aiPanel.append(form);

    if (configsError) {
      const dbErrLine = el('div', 'rose-status-line is-error', configsError.message || '读取已保存模型配置失败。');
      aiPanel.append(dbErrLine);
    }

    if (configs.length) {
      const list = el('div', 'rose-grid');
      for (const cfg of configs) {
        const card = el('article', 'rose-card');
        const parsedCfg = roomData.parseAIConfig([cfg]);
        const isCurrent = Boolean(
          activeParsed && parsedCfg &&
          activeParsed.endpoint === parsedCfg.endpoint &&
          activeParsed.model === parsedCfg.model &&
          activeParsed.apiKey === parsedCfg.apiKey &&
          configs.find(c => !c.archived && roomData.parseAIConfig([c]))?.id === cfg.id
        );
        const cHead = el('div', 'rose-card-head');
        const info = el('div');
        info.append(
          el('h3', 'rose-card-title', cfg.name || cfg.model || '未命名配置'),
          el('p', 'rose-card-meta', `${(cfg.provider || 'openai').toUpperCase()} · ${cfg.model} · 密钥 ${maskSecret(cfg.apiKey)}`)
        );
        if (isCurrent) cHead.append(info, el('span', 'rose-badge', '当前启用'));
        else cHead.append(info);

        const cActions = el('div', 'rose-actions');
        if (!isCurrent) {
          const useBtn = Object.assign(el('button', 'rose-btn primary', '设为启用'), { type: 'button' });
          useBtn.onclick = async () => {
            useBtn.disabled = true;
            try {
              await roomData.activateAIConfig(cfg.id);
              showToast?.(`已切换至 ${cfg.name || cfg.model}`);
              await renderSettings(container, { showToast });
            } catch (err) {
              showToast?.(err?.message || '切换启用配置失败');
            } finally {
              useBtn.disabled = false;
            }
          };
          cActions.append(useBtn);
        }
        const editBtn = Object.assign(el('button', 'rose-btn', '编辑'), { type: 'button' });
        editBtn.onclick = () => {
          const targetProvider = PROVIDERS[cfg.provider] ? cfg.provider : 'openai';
          editingConfigId = cfg.id;
          nameInput.value = cfg.name || '';
          selectProvider(targetProvider, false);
          endpointInput.value = cfg.endpoint || PROVIDERS[targetProvider].endpoint;
          aiModelPicker.setValue(cfg.model || '');
          keyInput.value = cfg.apiKey || '';
          activeCheckbox.checked = isCurrent;
          saveBtn.textContent = '更新模型配置';
          cancelEditBtn.hidden = false;
          form.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
          nameInput.focus();
        };
        cActions.append(editBtn);

        const delBtn = Object.assign(el('button', 'rose-btn danger', '删除'), { type: 'button' });
        attachConfirmAction(delBtn, {
          confirmLabel: '确认删除？',
          signal,
          onConfirm: async () => {
            await roomData.deleteAIConfig(cfg.id);
            showToast?.('已删除该模型配置');
            await renderSettings(container, { showToast });
          },
          onError: err => showToast?.(err?.message || '删除模型配置失败')
        });
        cActions.append(delBtn);
        card.append(cHead, el('p', 'rose-card-meta', cfg.endpoint), cActions);
        list.append(card);
      }
      aiPanel.append(list);
    }
    shell.append(aiPanel);

    // 1.5 Real-Time Voice & Gemini Live Configuration Panel
    const voiceApi = window.RoseManorVoice;
    if (voiceApi) {
      const voiceCfg = voiceApi.getConfig();
      const voiceProviders = voiceApi.VOICE_PROVIDERS;
      const sanctAvail = voiceApi.getScopeAvailability('sanctuary');
      const theatreAvail = voiceApi.getScopeAvailability('theatre');

      const voicePanel = el('section', 'rose-panel');
      voicePanel.id = 'settings-voice-panel';
      const voiceHead = el('div', 'rose-panel-head');
      const voiceBadges = el('div', 'rose-actions');
      const sanctBadge = el('span', 'rose-badge' + (sanctAvail.ready ? ' is-ok' : ''),
        `Sanctuary · ${sanctAvail.ready ? '已就绪' : (sanctAvail.enabled ? '待配密钥' : '已停用')}`);
      const theatreBadge = el('span', 'rose-badge' + (theatreAvail.ready ? ' is-ok' : ''),
        `Theatre · ${theatreAvail.ready ? '已就绪' : (theatreAvail.enabled ? '待配密钥' : '已停用')}`);
      voiceBadges.append(sanctBadge, theatreBadge);
      voiceHead.append(el('h2', 'rose-panel-title', '实时语音与对话接口（Gemini Live / Realtime）'), voiceBadges);
      voicePanel.append(
        voiceHead,
        el('p', 'rose-panel-desc', '为 Sanctuary（庄园私房）与 Theatre（活态书房剧场）提供低延迟实时语音对话、语音转写与口型联动。支持 Gemini Live API 原生 WebSocket、OpenAI Realtime、兼容 TTS 与浏览器本地离线语音。')
      );

      const vForm = el('form', 'rose-form');
      const vRow1 = el('div', 'rose-form-row');

      const showFeiyuLocal = isLocalhostHost() || voiceCfg.provider === 'feiyu-local';
      const vProvField = el('div', 'rose-field');
      const vProvSelect = Object.assign(el('select', 'rose-select'), { id: 'settings-voice-provider' });
      for (const [id, info] of Object.entries(voiceProviders)) {
        if (id === 'feiyu-local' && !showFeiyuLocal) continue;
        const opt = el('option', '', info.label);
        opt.value = id;
        vProvSelect.append(opt);
      }
      vProvSelect.value = voiceCfg.provider;
      const vProvDropdown = createSelectDropdown({
        selectEl: vProvSelect,
        panelEl: voicePanel,
        signal,
        getHint: val => voiceProviders[val]?.model || ''
      });
      vProvField.append(
        Object.assign(el('label', '', '语音协议'), { htmlFor: vProvDropdown.trigger.id }),
        vProvSelect,
        vProvDropdown.element
      );

      const vVoiceField = el('div', 'rose-field');
      const vVoiceSelect = Object.assign(el('select', 'rose-select'), { id: 'settings-voice-timbre' });
      let vVoiceDropdown = null;
      function populateVoices(providerId, selectedVoice) {
        vVoiceSelect.replaceChildren();
        const preset = voiceProviders[providerId] || voiceProviders['gemini-live'];
        for (const item of preset.voices) {
          const opt = el('option', '', item.label);
          opt.value = item.id;
          vVoiceSelect.append(opt);
        }
        vVoiceSelect.value = preset.voices.some(v => v.id === selectedVoice) ? selectedVoice : preset.voiceName;
        vVoiceDropdown?.rebuild();
      }
      populateVoices(voiceCfg.provider, voiceCfg.voiceName);
      vVoiceDropdown = createSelectDropdown({
        selectEl: vVoiceSelect,
        panelEl: voicePanel,
        signal
      });
      vVoiceField.append(
        Object.assign(el('label', '', '声线音色'), { htmlFor: vVoiceDropdown.trigger.id }),
        vVoiceSelect,
        vVoiceDropdown.element
      );
      vRow1.append(vProvField, vVoiceField);

      const vRow2 = el('div', 'rose-form-row');
      const vEndField = el('div', 'rose-field');
      const vEndInput = Object.assign(el('input', 'rose-input'), {
        id: 'settings-voice-endpoint',
        type: 'text',
        value: voiceCfg.endpoint,
        required: true
      });
      vEndField.append(Object.assign(el('label', '', 'WebSocket / HTTP Endpoint'), { htmlFor: vEndInput.id }), vEndInput);

      const vModelField = el('div', 'rose-field');
      const vInitPreset = voiceProviders[voiceCfg.provider] || voiceProviders['gemini-live'];
      const voiceModelPicker = createModelPicker({
        id: 'settings-voice-model',
        panelEl: voicePanel,
        initialValue: voiceCfg.model,
        options: vInitPreset.models || [{ id: vInitPreset.model, label: vInitPreset.model }],
        placeholder: '输入自定义实时语音模型 ID（例如 gemini-3.8-live）',
        signal,
        onFetchModels: async () => {
          const res = await voiceApi.fetchAvailableVoiceModels(collectVoiceCandidate());
          showToast?.(res.message);
          return res;
        }
      });
      voiceModelPicker.setFetchVisible(voiceCfg.provider !== 'browser-speech' && voiceCfg.provider !== 'feiyu-local');
      const vModelInput = voiceModelPicker.input;
      vModelField.append(Object.assign(el('label', '', '实时语音模型 ID'), { htmlFor: voiceModelPicker.trigger.id }), voiceModelPicker.element);
      vRow2.append(vEndField, vModelField);

      const draftVoiceKeys = { ...(voiceCfg.apiKeys || {}) };
      if (voiceCfg.apiKey && voiceProviders[voiceCfg.provider]?.requiresKey) {
        draftVoiceKeys[voiceCfg.provider] = voiceCfg.apiKey;
      }
      let currentVoiceProvider = voiceCfg.provider;

      const vRow3 = el('div', 'rose-form-row rose-form-row--key');
      const vKeyField = el('div', 'rose-field');
      const vKeyWrap = el('div', 'rose-secret-wrap');
      const vKeyInput = Object.assign(el('input', 'rose-input'), {
        id: 'settings-voice-key',
        type: 'password',
        value: voiceProviders[voiceCfg.provider]?.requiresKey ? (draftVoiceKeys[voiceCfg.provider] || '') : '',
        placeholder: '输入 Gemini API Key / Ephemeral Token（仅存本地）',
        autocomplete: 'off'
      });
      const vToggleKey = Object.assign(el('button', 'rose-btn', '显示'), { type: 'button' });
      vToggleKey.onclick = () => {
        const hidden = vKeyInput.type === 'password';
        vKeyInput.type = hidden ? 'text' : 'password';
        vToggleKey.textContent = hidden ? '隐藏' : '显示';
      };
      vKeyWrap.append(vKeyInput, vToggleKey);

      const existingGemini = configs.find(c => c.provider === 'gemini' && c.apiKey);
      let reuseBtn = null;
      if (existingGemini) {
        reuseBtn = Object.assign(el('button', 'rose-btn', '复用 Gemini 密钥'), { type: 'button' });
        reuseBtn.onclick = () => {
          vKeyInput.value = existingGemini.apiKey;
          if (voiceProviders[vProvSelect.value]?.requiresKey) {
            draftVoiceKeys[vProvSelect.value] = existingGemini.apiKey;
          }
          showToast?.('已填入上方已保存的 Gemini API Key');
        };
        vKeyWrap.append(reuseBtn);
      }

      function syncVoiceKeyField(providerId) {
        const preset = voiceProviders[providerId];
        const requiresKey = Boolean(preset?.requiresKey);
        vKeyInput.disabled = !requiresKey;
        vToggleKey.disabled = !requiresKey;
        if (reuseBtn) reuseBtn.hidden = providerId !== 'gemini-live';
        if (!requiresKey) {
          vKeyInput.value = '';
          vKeyInput.placeholder = '当前本地语音协议无需 API Key';
        } else {
          vKeyInput.value = draftVoiceKeys[providerId] || '';
          vKeyInput.placeholder = providerId === 'gemini-live'
            ? '输入 Gemini API Key / Ephemeral Token（仅存本地）'
            : '输入当前语音协议 API Key（仅存本地）';
        }
      }
      syncVoiceKeyField(voiceCfg.provider);
      vKeyField.append(Object.assign(el('label', '', 'API Key / 临时 Token'), { htmlFor: vKeyInput.id }), vKeyWrap);

      const vVadField = el('div', 'rose-field');
      const vVadSelect = Object.assign(el('select', 'rose-select'), { id: 'settings-voice-vad' });
      vVadSelect.append(
        Object.assign(el('option', '', '自动语音检测（VAD · 自然打断）'), { value: 'auto' }),
        Object.assign(el('option', '', '按键说话（Push-to-Talk）'), { value: 'push-to-talk' })
      );
      vVadSelect.value = voiceCfg.vadMode;
      const vVadDropdown = createSelectDropdown({
        selectEl: vVadSelect,
        panelEl: voicePanel,
        signal
      });
      vVadField.append(
        Object.assign(el('label', '', '收音触发模式'), { htmlFor: vVadDropdown.trigger.id }),
        vVadSelect,
        vVadDropdown.element
      );
      vRow3.append(vKeyField, vVadField);

      const vHintLine = el('p', 'rose-card-meta', voiceProviders[voiceCfg.provider]?.hint || '');

      const vCheckboxGrid = el('div', 'rose-checkbox-grid');
      const vSanctLabel = el('label', 'rose-checkbox');
      const vSanctCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.enabledSanctuary, id: 'settings-voice-sanctuary' });
      vSanctLabel.append(vSanctCheck, el('span', '', '启用 Sanctuary（私房）实时语音与口型联动'));

      const vTheatreLabel = el('label', 'rose-checkbox');
      const vTheatreCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.enabledTheatre, id: 'settings-voice-theatre' });
      vTheatreLabel.append(vTheatreCheck, el('span', '', '启用 Theatre（书房剧场）实时语音与对话'));

      const vActionLabel = el('label', 'rose-checkbox');
      const vActionCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.enableActionDirectives !== false, id: 'settings-voice-actions' });
      vActionLabel.append(vActionCheck, el('span', '', '启用动作指令联动（开关灯/推怀表/翻病历/切天气）'));

      const vMemLabel = el('label', 'rose-checkbox');
      const vMemCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.enableMemory !== false, id: 'settings-voice-memory' });
      vMemLabel.append(vMemCheck, el('span', '', '启用长对话记忆上下文（自动摘要与跨刷新续接）'));

      const vShareLabel = el('label', 'rose-checkbox');
      const vShareCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.shareManorMemory !== false, id: 'settings-voice-share-memory' });
      vShareLabel.append(vShareCheck, el('span', '', '融合跨室庄园记忆（串联剧场 / 私房 / 塔罗 / 星象）'));

      const vStoryAutoLabel = el('label', 'rose-checkbox');
      const vStoryAutoCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.storyAutoSpeak !== false, id: 'settings-voice-story-autospeak' });
      vStoryAutoLabel.append(vStoryAutoCheck, el('span', '', '故事书自动语音朗读（炉边夜话 / 书签回读）'));

      const vAutoLabel = el('label', 'rose-checkbox');
      const vAutoCheck = Object.assign(el('input'), { type: 'checkbox', checked: voiceCfg.autoSpeakLines, id: 'settings-voice-autospeak' });
      vAutoLabel.append(vAutoCheck, el('span', '', '自动朗读书房台词与耳语'));

      vCheckboxGrid.append(vSanctLabel, vTheatreLabel, vActionLabel, vMemLabel, vShareLabel, vStoryAutoLabel, vAutoLabel);

      const memStats = voiceApi.getMemoryStats?.() || {
        theatre: { totalTurns: 0, factsCount: 0 },
        sanctuary: { totalTurns: 0, factsCount: 0 }
      };
      const vMemLine = el(
        'p',
        'rose-card-meta',
        `当前已存语音记忆：Theatre ${memStats.theatre.totalTurns} 条（线索 ${memStats.theatre.factsCount} 项） · Sanctuary ${memStats.sanctuary.totalTurns} 条（线索 ${memStats.sanctuary.factsCount} 项）`
      );
      vMemLine.id = 'settings-voice-memory-stats';

      const vPresetEndpoints = new Set(Object.values(voiceProviders).map(p => p.endpoint));
      const vPresetModels = new Set(Object.values(voiceProviders).flatMap(p => [p.model, ...(p.models || []).map(m => m.id)]));
      vProvSelect.onchange = () => {
        const preset = voiceProviders[vProvSelect.value];
        if (!preset) return;
        if (voiceProviders[currentVoiceProvider]?.requiresKey) {
          const prevKey = vKeyInput.value.trim();
          if (prevKey) draftVoiceKeys[currentVoiceProvider] = prevKey;
          else delete draftVoiceKeys[currentVoiceProvider];
        }
        currentVoiceProvider = preset.id;
        syncVoiceKeyField(preset.id);
        if (!vEndInput.value.trim() || vPresetEndpoints.has(vEndInput.value.trim())) vEndInput.value = preset.endpoint;
        const keepCustom = vModelInput.value.trim() && !vPresetModels.has(vModelInput.value.trim());
        voiceModelPicker.setOptions(preset.models || [{ id: preset.model, label: preset.model }], keepCustom ? vModelInput.value.trim() : preset.model);
        voiceModelPicker.setFetchVisible(preset.id !== 'browser-speech' && preset.id !== 'feiyu-local');
        populateVoices(preset.id, preset.voiceName);
        vHintLine.textContent = preset.hint;
      };

      const vActions = el('div', 'rose-actions');
      const vSaveBtn = Object.assign(el('button', 'rose-btn primary', '保存语音配置'), { type: 'submit', id: 'settings-voice-save' });
      const vTestBtn = Object.assign(el('button', 'rose-btn', '测试实时语音连线'), { type: 'button', id: 'settings-voice-test' });
      const vClearMemBtn = Object.assign(el('button', 'rose-btn', '清空全部语音记忆'), { type: 'button', id: 'settings-voice-clear-memory' });
      const vClearBtn = Object.assign(el('button', 'rose-btn danger', '清除密钥'), { type: 'button', id: 'settings-voice-clear-keys' });
      const vStatus = el('div', 'rose-status-line');
      vStatus.hidden = true;

      const collectVoiceCandidate = () => {
        const activeProv = vProvSelect.value;
        const requiresKey = Boolean(voiceProviders[activeProv]?.requiresKey);
        const activeKey = requiresKey ? vKeyInput.value.trim() : '';
        const mergedKeys = { ...draftVoiceKeys };
        if (requiresKey) {
          if (activeKey) mergedKeys[activeProv] = activeKey;
          else delete mergedKeys[activeProv];
        }
        return {
          provider: activeProv,
          endpoint: vEndInput.value,
          model: vModelInput.value,
          apiKey: activeKey,
          apiKeys: mergedKeys,
          voiceName: vVoiceSelect.value,
          vadMode: vVadSelect.value,
          enabledSanctuary: vSanctCheck.checked,
          enabledTheatre: vTheatreCheck.checked,
          autoSpeakLines: vAutoCheck.checked,
          storyAutoSpeak: vStoryAutoCheck.checked,
          enableActionDirectives: vActionCheck.checked,
          enableMemory: vMemCheck.checked,
          shareManorMemory: vShareCheck.checked,
        };
      };

      vTestBtn.onclick = async () => {
        vTestBtn.disabled = true;
        vStatus.hidden = false;
        vStatus.className = 'rose-status-line';
        vStatus.textContent = '正在执行语音接口握手与连通检测…';
        try {
          const result = await voiceApi.testConnection(collectVoiceCandidate());
          vStatus.className = 'rose-status-line ' + (result.ok ? 'is-ok' : 'is-error');
          vStatus.textContent = result.message;
        } catch (err) {
          vStatus.className = 'rose-status-line is-error';
          vStatus.textContent = err?.message || '语音连线测试失败。';
        } finally {
          vTestBtn.disabled = false;
        }
      };

      attachConfirmAction(vClearMemBtn, {
        confirmLabel: '确认清空记忆？',
        signal,
        onConfirm: async () => {
          voiceApi.clearMemory?.('all');
          showToast?.('已清空 Theatre 与 Sanctuary 的全部语音记忆');
          await renderSettings(container, { showToast, restoreFocusSelector: '#settings-voice-clear-memory' });
        }
      });

      attachConfirmAction(vClearBtn, {
        confirmLabel: '确认清除密钥？',
        signal,
        onConfirm: async () => {
          voiceApi.clearCredentials();
          showToast?.('已清除全部本地语音密钥');
          await renderSettings(container, { showToast, restoreFocusSelector: '#settings-voice-clear-keys' });
        }
      });

      vForm.onsubmit = event => {
        event.preventDefault();
        voiceApi.saveConfig(collectVoiceCandidate());
        showToast?.('实时语音配置已保存，Sanctuary 与 Theatre 已同步');
        renderSettings(container, { showToast, restoreFocusSelector: '#settings-voice-save' });
      };

      vActions.append(vSaveBtn, vTestBtn, vClearMemBtn, vClearBtn);
      vForm.append(vRow1, vRow2, vRow3, vHintLine, vCheckboxGrid, vMemLine, vActions, vStatus);
      voicePanel.append(vForm);
      shell.append(voicePanel);
    }

    // 2. Backup & Restore Panel
    const backupPanel = el('section', 'rose-panel');
    backupPanel.append(
      el('h2', 'rose-panel-title', '整站存档导出与恢复'),
      el('p', 'rose-panel-desc', '可将书卷手记、夜话书签、玫瑰签匣、塔罗与黄铜星象台档案进度打包为独立 JSON 文件备份，或从本地 JSON 恢复。')
    );
    const includeKeyLabel = el('label', 'rose-checkbox');
    const includeKeyCheck = Object.assign(el('input'), { type: 'checkbox', checked: false });
    includeKeyLabel.append(includeKeyCheck, el('span', '', '导出时包含 API 密钥（默认不包含，更安全）'));

    const backupActions = el('div', 'rose-actions rose-actions--backup');
    const exportBtn = Object.assign(el('button', 'rose-btn primary', '导出整站存档 (.json)'), { type: 'button' });
    exportBtn.onclick = async () => {
      exportBtn.disabled = true;
      try {
        const snapshot = await roomData.exportBackup({ includeApiKeys: includeKeyCheck.checked });
        const stamp = roomData.localDate(new Date());
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `RoseRequiem_backup_${stamp}.json`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast?.('整站存档已导出');
      } catch (err) {
        showToast?.(err?.message || '导出存档失败');
      } finally {
        exportBtn.disabled = false;
      }
    };

    const importLabel = el('label', 'rose-btn rose-file-label', '导入备份存档 (.json)');
    const importInput = Object.assign(el('input'), { type: 'file', accept: '.json,application/json' });
    const importPreviewHost = el('div');
    importInput.onchange = async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      importPreviewHost.replaceChildren();
      try {
        if (file.size > 10 * 1024 * 1024) {
          throw new Error('备份文件过大（超过 10 MB），已取消导入。');
        }
        const raw = await file.text();
        const summary = roomData.inspectBackup(raw);
        const preview = el('div', 'rose-import-preview');
        const exportedLabel = summary.exportedAt ? formatStamp(Date.parse(summary.exportedAt)) : '未知时间';
        const countsText = `包含 ${summary.counts.posts} 篇手记、${summary.counts.memories} 条记忆、${summary.counts.apiConfigs} 条模型配置、${summary.counts.localKeys} 项本地进度`;
        preview.append(
          el('h3', 'rose-card-title', `待确认导入：${file.name}`),
          el('p', 'rose-card-meta', `导出时间：${exportedLabel} · ${countsText}`),
          el('p', 'rose-panel-desc', '注意：确认导入将覆盖同 ID 手记与当前本地进度。')
        );

        let importKeyCheck = null;
        if (summary.hasApiKeys) {
          const importKeyLabel = el('label', 'rose-checkbox');
          importKeyCheck = Object.assign(el('input'), { type: 'checkbox', checked: false });
          importKeyLabel.append(importKeyCheck, el('span', '', '同时导入备份中的 API 密钥（默认不导入以保护现有密钥）'));
          preview.append(importKeyLabel);
        }

        const previewActions = el('div', 'rose-actions');
        const confirmBtn = Object.assign(el('button', 'rose-btn primary', '确认导入并覆盖'), { type: 'button' });
        const cancelBtn = Object.assign(el('button', 'rose-btn', '取消'), { type: 'button' });

        confirmBtn.onclick = async () => {
          confirmBtn.disabled = true;
          try {
            const counts = await roomData.importBackup(raw, undefined, undefined, {
              includeApiKeys: Boolean(importKeyCheck?.checked)
            });
            showToast?.(`已恢复 ${counts.posts} 篇手记、${counts.apiConfigs} 条模型配置、${counts.localKeys} 项本地进度`);
            await renderSettings(container, { showToast });
          } catch (err) {
            showToast?.(err?.message || '导入存档失败');
          } finally {
            confirmBtn.disabled = false;
          }
        };
        cancelBtn.onclick = () => {
          importPreviewHost.replaceChildren();
        };

        previewActions.append(confirmBtn, cancelBtn);
        preview.append(previewActions);
        importPreviewHost.append(preview);
      } catch (err) {
        showToast?.(err?.message || '读取备份文件失败');
      } finally {
        importInput.value = '';
      }
    };
    importLabel.append(importInput);
    backupActions.append(exportBtn, importLabel);
    backupPanel.append(includeKeyLabel, backupActions, importPreviewHost);
    shell.append(backupPanel);

    // 3. Audio & Privacy Panel
    const audioPanel = el('section', 'rose-panel');
    audioPanel.append(
      el('h2', 'rose-panel-title', '留声机音频与本地存储声明'),
      el('p', 'rose-panel-desc', '站内留声机华尔兹与环境音效均在浏览器本地调度；您的 API 密钥、手记与房间状态仅存放在本地 IndexedDB (RoseRequiemDB) 与 localStorage，不会上传至任何 Rose Requiem 服务器。')
    );
    const audioState = sanctuary?.getAudioState?.() || { volume: voiceApi?.getConfig?.()?.volume ?? 0.55, activeMusic: false };
    const initialVolPct = Math.round((audioState.volume ?? 0.55) * 100);
    const audioRow = el('div', 'rose-volume-row');
    const volLabel = el('label', '', `主音量 (${initialVolPct}%)`);
    volLabel.htmlFor = 'settings-master-volume';
    const volSlider = Object.assign(el('input'), {
      id: 'settings-master-volume',
      type: 'range',
      min: '0',
      max: '100',
      value: String(initialVolPct)
    });
    volSlider.oninput = () => {
      const pct = Number(volSlider.value);
      const unit = pct / 100;
      volLabel.textContent = `主音量 (${pct}%)`;
      sanctuary?.setMasterVolume?.(unit);
      voiceApi?.saveConfig?.({ volume: unit });
    };
    const musicToggle = Object.assign(el('button', 'rose-btn', audioState.activeMusic ? '暂停留声机音乐' : '播放留声机音乐'), { type: 'button' });
    const syncMusicBtnLabel = playing => {
      musicToggle.textContent = playing ? '暂停留声机音乐' : '播放留声机音乐';
    };
    musicToggle.onclick = () => {
      const playing = sanctuary?.toggleMusic?.();
      syncMusicBtnLabel(playing);
      window.dispatchEvent(new CustomEvent('rose:music-state', { detail: { playing: Boolean(playing) } }));
    };
    window.addEventListener('rose:music-state', event => {
      syncMusicBtnLabel(Boolean(event?.detail?.playing));
    }, { signal });
    audioRow.append(volLabel, volSlider, musicToggle);
    audioPanel.append(audioRow);
    shell.append(audioPanel);

    container.replaceChildren(shell);
    if (restoreFocusSelector) {
      shell.querySelector(restoreFocusSelector)?.focus?.({ preventScroll: true });
    }
  }

  const api = { PROVIDERS, maskSecret, fetchAvailableAIModels, renderChronicle, renderSettings };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseStandaloneViews = api;
})();
