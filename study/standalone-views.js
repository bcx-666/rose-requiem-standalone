(() => {
  'use strict';

  const PROVIDERS = {
    openai: {
      label: 'OpenAI / 兼容接口',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini'
    },
    gemini: {
      label: 'Google AI Studio / Gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
      model: 'gemini-2.5-flash'
    },
    anthropic: {
      label: 'Anthropic Claude',
      endpoint: 'https://api.anthropic.com/v1/messages',
      model: 'claude-sonnet-4-20250514'
    },
    responses: {
      label: 'OpenAI Responses API',
      endpoint: 'https://api.openai.com/v1/responses',
      model: 'gpt-4.1-mini'
    }
  };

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

  let chronicleTab = 'notes';

  async function renderChronicle(container, { showToast } = {}) {
    if (!container) return;
    const roomData = window.RoseRoomData;
    const storyData = window.RoseStoryData;
    const storyServices = window.RoseStoryServices;

    const obsEngine = window.RoseObservatoryEngine;
    const obsRecords = obsEngine?.loadArchive?.() || [];

    const [posts, bookmarks, fortunes] = await Promise.all([
      roomData?.listChroniclePosts?.() || Promise.resolve([]),
      Promise.resolve(storyData?.listBookmarks?.() || []),
      Promise.resolve(roomData?.listFortunes?.() || [])
    ]);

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

    const tabDefs = [
      ['notes', `书卷手记 (${posts.length})`],
      ['bookmarks', `夜话书签 (${bookmarks.length})`],
      ['fortunes', `玫瑰签匣 (${fortunes.length})`],
      ['observatory', `星象卷宗 (${obsRecords.length})`]
    ];
    for (const [id, label] of tabDefs) {
      const btn = el('button', 'rose-tab', label);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(chronicleTab === id));
      btn.onclick = () => {
        chronicleTab = id;
        renderChronicle(container, { showToast });
      };
      tabs.append(btn);
    }
    head.append(titleBox, tabs);
    shell.append(head);

    if (chronicleTab === 'notes') {
      const composePanel = el('section', 'rose-panel');
      composePanel.append(
        el('h2', 'rose-panel-title', '撰写庄园手记'),
        el('p', 'rose-panel-desc', '写下的手记保存在本地 RoseRequiemDB 中，可在 Sanctuary「炉边夜话」里选作故事灵感。')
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
      if (!posts.length) {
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
          delBtn.onclick = async () => {
            await roomData.deleteChroniclePost(post.id);
            showToast?.('已移除该手记');
            renderChronicle(container, { showToast });
          };
          cHead.append(left, delBtn);
          card.append(cHead, el('div', 'rose-card-body', post.content || ''));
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
              showToast?.('已归档至书卷手记');
            } catch (err) {
              showToast?.(err?.message || '归档失败');
            } finally {
              archiveBtn.disabled = false;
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
          delBtn.onclick = () => {
            obsEngine?.deleteReading?.(rec.id);
            showToast?.('已移除该星象记录');
            renderChronicle(container, { showToast });
          };
          cHead.append(info, delBtn);
          card.append(cHead);
          if (rec.epigram) card.append(el('blockquote', 'rose-card-quote', `「${rec.epigram}」`));
          if (rec.readingExcerpt) card.append(el('div', 'rose-card-body', rec.readingExcerpt));
          grid.append(card);
        }
        panel.append(grid);
      }
      shell.append(panel);
    }

    container.replaceChildren(shell);
  }

  async function renderSettings(container, { showToast } = {}) {
    if (!container) return;
    const roomData = window.RoseRoomData;
    const sanctuary = window.PaperRoomSanctuary;
    const configs = await (roomData?.listAIConfigs?.() || Promise.resolve([]));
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

    const dropdown = el('div', 'rose-dropdown');
    const trigger = Object.assign(el('button', 'rose-dropdown-trigger'), {
      type: 'button',
      id: 'settings-ai-provider-trigger'
    });
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'settings-ai-provider-menu');
    const triggerLabel = el('span', 'rose-dropdown-label', PROVIDERS[providerSelect.value]?.label || PROVIDERS.openai.label);
    const triggerChevron = el('span', 'rose-dropdown-chevron');
    triggerChevron.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 6L8 10.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    trigger.append(triggerLabel, triggerChevron);

    const menu = Object.assign(el('ul', 'rose-dropdown-menu'), {
      id: 'settings-ai-provider-menu',
      hidden: true
    });
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-labelledby', trigger.id);

    const providerEntries = Object.entries(PROVIDERS);
    const optionEls = providerEntries.map(([value, info]) => {
      const item = el('li', 'rose-dropdown-option');
      item.setAttribute('role', 'option');
      item.tabIndex = -1;
      item.dataset.value = value;
      item.append(
        el('span', 'rose-dropdown-option-mark', '◆'),
        el('span', 'rose-dropdown-option-label', info.label),
        el('span', 'rose-dropdown-option-hint', info.model)
      );
      return item;
    });
    menu.append(...optionEls);
    dropdown.append(trigger, menu);

    function syncDropdown() {
      const current = providerSelect.value;
      triggerLabel.textContent = PROVIDERS[current]?.label || '';
      for (const item of optionEls) {
        const selected = item.dataset.value === current;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-selected', String(selected));
      }
    }

    function setDropdownOpen(open) {
      menu.hidden = !open;
      dropdown.classList.toggle('is-open', open);
      aiPanel.classList.toggle('has-open-dropdown', open);
      trigger.setAttribute('aria-expanded', String(open));
    }

    function selectProvider(value, closeMenu = true) {
      if (!PROVIDERS[value]) return;
      providerSelect.value = value;
      syncDropdown();
      providerSelect.onchange?.();
      if (closeMenu) {
        setDropdownOpen(false);
        trigger.focus();
      }
    }

    trigger.onclick = () => {
      setDropdownOpen(menu.hidden);
    };

    trigger.onkeydown = event => {
      const keys = ['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Escape') {
        setDropdownOpen(false);
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        setDropdownOpen(menu.hidden);
        return;
      }
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const idx = Math.max(0, providerEntries.findIndex(([v]) => v === providerSelect.value));
      const nextIdx = (idx + delta + providerEntries.length) % providerEntries.length;
      if (menu.hidden) setDropdownOpen(true);
      selectProvider(providerEntries[nextIdx][0], false);
    };

    menu.onclick = event => {
      const item = event.target.closest('.rose-dropdown-option');
      if (!item) return;
      selectProvider(item.dataset.value, true);
    };

    const onDocPointerDown = event => {
      if (!dropdown.isConnected) {
        document.removeEventListener('pointerdown', onDocPointerDown);
        return;
      }
      if (!dropdown.contains(event.target)) setDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onDocPointerDown);

    syncDropdown();
    providerField.append(
      Object.assign(el('label', '', '接口协议'), { htmlFor: trigger.id }),
      providerSelect,
      dropdown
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
    const modelInput = Object.assign(el('input', 'rose-input'), {
      id: 'settings-ai-model', type: 'text', value: PROVIDERS.openai.model, required: true
    });
    modelField.append(Object.assign(el('label', '', '模型 ID'), { htmlFor: modelInput.id }), modelInput);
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
    const presetModels = new Set(Object.values(PROVIDERS).map(p => p.model));
    providerSelect.onchange = () => {
      const preset = PROVIDERS[providerSelect.value];
      if (!preset) return;
      if (!endpointInput.value.trim() || presetEndpoints.has(endpointInput.value.trim())) endpointInput.value = preset.endpoint;
      if (!modelInput.value.trim() || presetModels.has(modelInput.value.trim())) modelInput.value = preset.model;
    };

    const formActions = el('div', 'rose-actions');
    const saveBtn = Object.assign(el('button', 'rose-btn primary', '保存模型配置'), { type: 'submit' });
    const testBtn = Object.assign(el('button', 'rose-btn', '测试连接'), { type: 'button' });
    const testResult = el('div', 'rose-status-line');
    testResult.hidden = true;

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
          32,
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
          name: nameInput.value,
          provider: providerSelect.value,
          endpoint: endpointInput.value,
          model: modelInput.value,
          apiKey: keyInput.value,
          active: activeCheckbox.checked
        });
        showToast?.('AI 模型配置已保存');
        await renderSettings(container, { showToast });
      } catch (err) {
        showToast?.(err?.message || '保存配置失败');
      } finally {
        saveBtn.disabled = false;
      }
    };

    formActions.append(saveBtn, testBtn);
    form.append(row1, row2, keyField, activeLabel, formActions, testResult);
    aiPanel.append(form);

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
            await roomData.activateAIConfig(cfg.id);
            showToast?.(`已切换至 ${cfg.name || cfg.model}`);
            renderSettings(container, { showToast });
          };
          cActions.append(useBtn);
        }
        const delBtn = Object.assign(el('button', 'rose-btn danger', '删除'), { type: 'button' });
        delBtn.onclick = async () => {
          await roomData.deleteAIConfig(cfg.id);
          showToast?.('已删除该模型配置');
          renderSettings(container, { showToast });
        };
        cActions.append(delBtn);
        card.append(cHead, el('p', 'rose-card-meta', cfg.endpoint), cActions);
        list.append(card);
      }
      aiPanel.append(list);
    }
    shell.append(aiPanel);

    // 2. Backup & Restore Panel
    const backupPanel = el('section', 'rose-panel');
    backupPanel.append(
      el('h2', 'rose-panel-title', '整站存档导出与恢复'),
      el('p', 'rose-panel-desc', '可将书卷手记、夜话书签、玫瑰签匣、塔罗与黄铜星象台档案进度打包为独立 JSON 文件备份，或从本地 JSON 恢复。')
    );
    const includeKeyLabel = el('label', 'rose-checkbox');
    const includeKeyCheck = Object.assign(el('input'), { type: 'checkbox', checked: false });
    includeKeyLabel.append(includeKeyCheck, el('span', '', '导出时包含 API 密钥（默认不包含，更安全）'));

    const backupActions = el('div', 'rose-actions');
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
    importInput.onchange = async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      try {
        const raw = await file.text();
        const counts = await roomData.importBackup(raw);
        showToast?.(`已恢复 ${counts.posts} 篇手记、${counts.apiConfigs} 条模型配置、${counts.localKeys} 项本地进度`);
        await renderSettings(container, { showToast });
      } catch (err) {
        showToast?.(err?.message || '导入存档失败');
      } finally {
        importInput.value = '';
      }
    };
    importLabel.append(importInput);
    backupActions.append(exportBtn, importLabel);
    backupPanel.append(includeKeyLabel, backupActions);
    shell.append(backupPanel);

    // 3. Audio & Privacy Panel
    const audioPanel = el('section', 'rose-panel');
    audioPanel.append(
      el('h2', 'rose-panel-title', '留声机音频与本地存储声明'),
      el('p', 'rose-panel-desc', '站内留声机华尔兹与环境音效均在浏览器本地调度；您的 API 密钥、手记与房间状态仅存放在本地 IndexedDB (RoseRequiemDB) 与 localStorage，不会上传至任何 Rose Requiem 服务器。')
    );
    const audioState = sanctuary?.getAudioState?.() || { volume: 0.55, activeMusic: false };
    const audioRow = el('div', 'rose-volume-row');
    const volLabel = el('label', '', `主音量 (${Math.round((audioState.volume ?? 0.55) * 100)}%)`);
    volLabel.htmlFor = 'settings-master-volume';
    const volSlider = Object.assign(el('input'), {
      id: 'settings-master-volume',
      type: 'range',
      min: '0',
      max: '100',
      value: String(Math.round((audioState.volume ?? 0.55) * 100))
    });
    volSlider.oninput = () => {
      const pct = Number(volSlider.value);
      volLabel.textContent = `主音量 (${pct}%)`;
      sanctuary?.setMasterVolume?.(pct / 100);
    };
    const musicToggle = Object.assign(el('button', 'rose-btn', audioState.activeMusic ? '暂停留声机音乐' : '播放留声机音乐'), { type: 'button' });
    musicToggle.onclick = () => {
      const playing = sanctuary?.toggleMusic?.();
      musicToggle.textContent = playing ? '暂停留声机音乐' : '播放留声机音乐';
    };
    audioRow.append(volLabel, volSlider, musicToggle);
    audioPanel.append(audioRow);
    shell.append(audioPanel);

    container.replaceChildren(shell);
  }

  const api = { PROVIDERS, maskSecret, renderChronicle, renderSettings };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RoseStandaloneViews = api;
})();
