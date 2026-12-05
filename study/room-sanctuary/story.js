(() => {
  'use strict';
  const data = window.RoseStoryData;
  const services = window.RoseStoryServices;
  function create(host) {
    const $ = id => document.getElementById(id);
    const theater = $('story-theater'), choices = $('story-choices'), free = $('story-free');
    const note = $('story-notice'), header = $('story-chapter-title');
    const voiceToggleBtn = $('story-voice-toggle');
    const voiceReplayBtn = $('story-voice-replay');
    const voiceMicBtn = $('story-voice-mic');
    const freeMicBtn = $('story-free-mic');
    const form = free.querySelector('form'), input = form.querySelector('input');
    const library = window.RoseStoryLibrary.create({
      show: host.show,
      pageTurn: host.pageTurn,
      play,
      speakPage: host.speakStory,
      stopSpeak: host.stopStoryVoice,
    });
    let session = null, request = null, durable = true;
    let voiceAutoFallback = true;
    let voiceSpeaking = false, voiceSynthesizing = false, voiceListening = false;
    let voiceEngineLabel = '', speakRunId = 0, recognition = null;

    const getVoiceApi = () => window.RoseManorVoice || null;
    function isAutoSpeakEnabled() {
      const api = getVoiceApi();
      if (typeof api?.getConfig === 'function') {
        return api.getConfig().storyAutoSpeak !== false;
      }
      return voiceAutoFallback;
    }
    function setAutoSpeakEnabled(next) {
      const enabled = Boolean(next);
      voiceAutoFallback = enabled;
      const api = getVoiceApi();
      if (typeof api?.saveConfig === 'function') {
        api.saveConfig({ storyAutoSpeak: enabled });
      }
      syncVoiceControls();
    }
    function syncVoiceControls() {
      const autoOn = isAutoSpeakEnabled();
      const activeAudio = voiceSpeaking || voiceSynthesizing;
      if (voiceToggleBtn) {
        voiceToggleBtn.textContent = autoOn ? '语音：开' : '语音：关';
        voiceToggleBtn.setAttribute?.('aria-pressed', String(autoOn));
        voiceToggleBtn.title = voiceEngineLabel
          ? `自动语音朗读（${voiceEngineLabel}）`
          : '开启或关闭故事书自动语音朗读';
      }
      if (voiceReplayBtn) {
        voiceReplayBtn.textContent = voiceSynthesizing && !voiceSpeaking
          ? '合成中…'
          : (activeAudio ? '停止' : '朗读');
        voiceReplayBtn.disabled = !session || !session.acts?.length;
        voiceReplayBtn.classList?.toggle?.('is-speaking', activeAudio);
        voiceReplayBtn.title = activeAudio
          ? '停止当前朗读'
          : (voiceEngineLabel ? `朗读这一幕（${voiceEngineLabel}）` : '朗读当前这一幕');
      }
      if (voiceMicBtn) {
        voiceMicBtn.textContent = voiceListening ? '聆听中…' : '语音回应';
        voiceMicBtn.disabled = !session || Boolean(request) || !session.acts?.length;
        voiceMicBtn.setAttribute?.('aria-pressed', String(voiceListening));
        voiceMicBtn.classList?.toggle?.('is-listening', voiceListening);
      }
      if (freeMicBtn) {
        freeMicBtn.textContent = voiceListening ? '聆听中' : '语音';
        freeMicBtn.setAttribute?.('aria-pressed', String(voiceListening));
        freeMicBtn.classList?.toggle?.('is-listening', voiceListening);
      }
    }
    function stopListening() {
      voiceListening = false;
      if (recognition) {
        const rec = recognition;
        recognition = null;
        try { rec.onresult = rec.onerror = rec.onend = null; rec.abort?.(); } catch {}
        try { rec.stop?.(); } catch {}
      }
      syncVoiceControls();
    }
    function stopNarration() {
      speakRunId++;
      voiceSpeaking = false;
      voiceSynthesizing = false;
      if (typeof host.stopStoryVoice === 'function') host.stopStoryVoice();
      else getVoiceApi()?.stopSpeaking?.();
      syncVoiceControls();
    }
    function speakCurrentAct(force = false) {
      if (!session || !session.acts?.length) return false;
      const act = session.acts.at(-1);
      if (!act?.narration) return false;
      if (!force && !isAutoSpeakEnabled()) return false;
      const speakerFn = typeof host.speakStory === 'function'
        ? host.speakStory
        : (text, opts) => getVoiceApi()?.speakText?.(text, { ...opts, scope: 'sanctuary', allowBrowserFallback: true });
      if (typeof speakerFn !== 'function') return false;
      stopListening();
      stopNarration();
      const runId = ++speakRunId;
      voiceSynthesizing = true;
      voiceSpeaking = false;
      syncVoiceControls();
      Promise.resolve(speakerFn(act.narration, {
        mood: act.mood,
        atmosphere: act.atmosphere,
        title: session.title,
        onEngine(_id, label) {
          if (runId !== speakRunId) return;
          if (label) voiceEngineLabel = label;
          syncVoiceControls();
        },
        onSpeakingChange(on) {
          if (runId !== speakRunId) return;
          voiceSpeaking = Boolean(on);
          if (voiceSpeaking) voiceSynthesizing = false;
          syncVoiceControls();
        },
      })).catch(() => false).finally(() => {
        if (runId !== speakRunId) return;
        voiceSynthesizing = false;
        voiceSpeaking = false;
        syncVoiceControls();
      });
      return true;
    }
    function handleVoiceTranscript(transcript, target = 'stage') {
      const clean = String(transcript || '').trim();
      if (!clean || !session || request) return false;
      const act = session.acts.at(-1);
      if (!act) return false;
      if (target === 'free') {
        if (session.mode !== 'ai') return false;
        free.hidden = false;
        free.open = true;
        input.value = clean;
        input.focus?.({ preventScroll: true });
        notice('已填入语音回应：「' + clean + '」，可直接点「续写」或修改。');
        return true;
      }
      const matcher = getVoiceApi()?.matchStoryVoiceChoice;
      const result = typeof matcher === 'function'
        ? matcher(clean, act.choices || [], {
            isEnding: Boolean(act.isEnding),
            allowFreeInput: session.mode === 'ai',
          })
        : { kind: session.mode === 'ai' ? 'free' : 'unmatched', text: clean };

      if (result.kind === 'command') {
        if (result.command === 'replay') {
          notice('好的，再为你念一遍这一幕。');
          speakCurrentAct(true);
          return true;
        }
        if (result.command === 'next') {
          host.advanceDialogue?.();
          return true;
        }
        if (result.command === 'exit') {
          exit();
          return true;
        }
      }
      if (result.kind === 'finish' && act.isEnding) {
        finish();
        return true;
      }
      if (result.kind === 'choice' && result.choice) {
        notice('语音已选：「' + result.choice + '」');
        choose(result.choice, false);
        return true;
      }
      if (result.kind === 'free' && session.mode === 'ai') {
        input.value = result.text;
        notice('已口述回应：「' + result.text + '」');
        choose(result.text, true);
        return true;
      }
      notice('听见「' + clean + '」——可说出选项关键词，或说「第一个 / 第二个 / 第三个」。');
      return false;
    }
    function startVoiceInput(target = 'stage') {
      if (!session || request) return false;
      if (voiceListening) {
        stopListening();
        notice();
        return false;
      }
      const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (typeof Rec !== 'function') {
        notice('当前浏览器暂不支持语音识别，请使用 Chrome / Edge，或直接点击选项 / 打字回应。');
        return false;
      }
      stopNarration();
      try {
        const rec = new Rec();
        recognition = rec;
        rec.lang = 'zh-CN';
        rec.interimResults = true;
        rec.continuous = false;
        let finalText = '';
        rec.onstart = () => {
          if (recognition !== rec) return;
          voiceListening = true;
          syncVoiceControls();
          notice(target === 'free'
            ? '正在聆听你的自定义回应…'
            : '正在聆听——请说出选项关键词、第几个，或直接口述你的回应…');
        };
        rec.onresult = event => {
          if (recognition !== rec) return;
          let interim = '';
          for (let i = event.resultIndex || 0; i < event.results.length; i++) {
            const seg = event.results[i]?.[0]?.transcript || '';
            if (event.results[i]?.isFinal) finalText += seg;
            else interim += seg;
          }
          const preview = (finalText || interim).trim();
          if (preview) notice('正在聆听：「' + preview + '」');
        };
        rec.onerror = event => {
          if (recognition !== rec) return;
          const code = event?.error || '';
          stopListening();
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            notice('麦克风权限未开启，请在浏览器地址栏允许访问麦克风后重试。');
          } else if (code === 'no-speech') {
            notice('没有听清声音，可以再点一次「语音回应」。');
          } else if (code !== 'aborted') {
            notice('语音识别暂不可用，请改用点击选项或打字回应。');
          }
        };
        rec.onend = () => {
          if (recognition !== rec) return;
          const heard = finalText.trim();
          stopListening();
          if (heard) handleVoiceTranscript(heard, target);
        };
        rec.start();
        return true;
      } catch {
        stopListening();
        notice('无法启动语音识别，请检查麦克风权限。');
        return false;
      }
    }

    function notice(message = '') {
      note.textContent = message;
      note.hidden = !message;
    }
    function resetControls() {
      choices.replaceChildren();
      free.open = false;
      free.hidden = true;
      input.value = '';
    }
    function exit(focus = true) {
      if (!session) return;
      stopListening();
      stopNarration();
      request?.abort();
      request = session = null;
      resetControls();
      notice();
      theater.hidden = true;
      host.leave(focus);
      syncVoiceControls();
    }
    function finish() {
      stopListening();
      stopNarration();
      const replaySource = session.graph && session.graph.endingCount > 1 ? session : null;
      const bookmark = data.collectBookmark(session);
      data.clearSession(session.id);
      exit(false);
      library.reward(bookmark, replaySource ? () => {
        const again = data.restartGraph(replaySource);
        if (again) play(again);
      } : null);
    }
    function offer(label, action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      const art = document.createElement('i');
      art.className = 'story-choice-art';
      art.ariaHidden = 'true';
      button.append(art);
      button.onclick = action;
      choices.append(button);
    }
    function render(message) {
      stopListening();
      stopNarration();
      resetControls();
      notice([message, durable ? '' : '浏览器暂时不能保存进度，此次折角仅在本次打开期间保留。'].filter(Boolean).join(' '));
      const act = session.acts.at(-1);
      const number = session.acts.length;
      if (session.graph) {
        header.textContent = '《' + session.title + '》 · ' + (act.isEnding ? '终幕' : '第 ' + number + ' 幕') +
          ' · 共 ' + session.graph.endingCount + ' 结局';
      } else {
        header.textContent = '《' + session.title + '》 · 第 ' + number + ' / ' + (act.isEnding ? number : session.target) + ' 幕';
      }
      host.lighting(act.atmosphere, act.mood);
      const ready = () => {
        if (act.isEnding) offer('拾起故事书签', finish);
        else {
          for (const response of act.choices) offer(response, () => choose(response, false));
          free.hidden = session.mode !== 'ai';
        }
        return act.isEnding ? '拾起书签 ◆' : '选择回应 ◆';
      };
      host.narrate(window.RoseStoryStage.textPages(act.narration), ready,
        () => act.isEnding ? finish() : choices.firstElementChild?.focus({preventScroll:true}));
      syncVoiceControls();
      speakCurrentAct(false);
    }
    async function generateGraph() {
      if (request) return;
      stopListening();
      stopNarration();
      const turn = new AbortController();
      request = turn;
      resetControls();
      syncVoiceControls();
      notice('玫瑰之女正在编织今夜的完整故事链，请稍候片刻…');
      $('story-exit').focus({preventScroll:true});
      let message = '';
      try {
        const config = await services.readAIConfig();
        if (turn.signal.aborted) return;
        if (config) {
          const raw = await services.requestStoryGraph(config, {
            topic: session.topic, inspiration: session.inspiration, epilogue: session.epilogue
          }, turn.signal);
          if (turn.signal.aborted) return;
          const attached = data.attachGraph(session, raw);
          session = attached || data.appendAI(session, raw, '');
        } else {
          session = data.fallback(session, '');
          message = '尚未配置站内 AI。今夜由典藏书卷接着讲。';
        }
      } catch (err) {
        if (turn.signal.aborted) return;
        session = data.fallback(session, '');
        const statusNote = err?.status ? '（HTTP ' + err.status + '）' : '';
        message = '远方的回信暂未抵达' + statusNote + '，接下来的故事由典藏书卷续上。';
      } finally {
        if (request === turn) request = null;
      }
      durable = data.saveSession(session);
      render(message);
    }
    async function nextAI(response) {
      if (request) return;
      stopListening();
      stopNarration();
      const turn = new AbortController();
      request = turn;
      resetControls();
      syncVoiceControls();
      notice('玫瑰之女正在续写下一页…');
      $('story-exit').focus({preventScroll:true});
      let message = '';
      try {
        const config = await services.readAIConfig();
        if (turn.signal.aborted) return;
        if (config) {
          const raw = await services.requestScene(config, {
            topic:session.topic, inspiration:session.inspiration, transcript:session.acts, response, epilogue:session.epilogue
          }, turn.signal);
          if (turn.signal.aborted) return;
          session = data.appendAI(session, raw, response);
        } else {
          session = data.fallback(session, response);
          message = '尚未配置站内 AI。今夜由典藏书卷接着讲。';
        }
      } catch (err) {
        if (turn.signal.aborted) return;
        session = data.fallback(session, response);
        const statusNote = err?.status ? '（HTTP ' + err.status + '）' : '';
        message = '远方的回信暂未抵达' + statusNote + '，接下来的故事由典藏书卷续上。';
      } finally {
        if (request === turn) request = null;
      }
      durable = data.saveSession(session);
      render(message);
    }
    function choose(response, freeInput = false) {
      if (!session || request) return;
      stopListening();
      stopNarration();
      if (session.mode === 'ai') {
        if (!freeInput && session.graph) {
          const advanced = data.advanceGraph(session, response);
          if (advanced) {
            session = advanced;
            durable = data.saveSession(session);
            render();
            return;
          }
        }
        if (session.graph) {
          const baseTarget = session.parentId ? 3 : 6;
          session = {
            ...session,
            graph: null,
            graphNode: null,
            target: Math.min(12, Math.max(baseTarget, session.acts.length + 1))
          };
        }
        nextAI(response);
        return;
      }
      session = data.advanceOffline(session, response);
      durable = data.saveSession(session);
      render();
    }
    function play(book) {
      host.closeSheet(false);
      session = book;
      theater.hidden = false;
      durable = data.saveSession(session);
      syncVoiceControls();
      if (session.acts.length) render();
      else {
        header.textContent = '《' + session.title + '》 · 序幕';
        host.lighting('hearth', 'neutral');
        if (typeof services.requestStoryGraph === 'function') generateGraph();
        else nextAI('');
      }
    }
    $('story-exit').onclick = () => exit();
    if (voiceToggleBtn) {
      voiceToggleBtn.onclick = () => {
        const next = !isAutoSpeakEnabled();
        setAutoSpeakEnabled(next);
        if (!next) stopNarration();
        else speakCurrentAct(true);
      };
    }
    if (voiceReplayBtn) {
      voiceReplayBtn.onclick = () => {
        if (voiceSpeaking || voiceSynthesizing) stopNarration();
        else speakCurrentAct(true);
      };
    }
    if (voiceMicBtn) {
      voiceMicBtn.onclick = () => startVoiceInput('stage');
    }
    if (freeMicBtn) {
      freeMicBtn.onclick = () => startVoiceInput('free');
    }
    getVoiceApi()?.subscribe?.(() => syncVoiceControls());
    syncVoiceControls();
    form.onsubmit = event => {
      event.preventDefault();
      const text = input.value.trim();
      if (text && session?.mode === 'ai' && !free.hidden) choose(text, true);
    };
    return {
      setup: library.setup,
      shelf: library.shelf,
      exit,
      speakCurrentAct,
      stopNarration,
      handleVoiceTranscript,
      get active() { return Boolean(session); }
    };
  }
  window.RoseStory = {create};
})();
