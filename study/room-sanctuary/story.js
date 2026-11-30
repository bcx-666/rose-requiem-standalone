(() => {
  'use strict';
  const data = window.RoseStoryData;
  const services = window.RoseStoryServices;
  function create(host) {
    const $ = id => document.getElementById(id);
    const theater = $('story-theater'), choices = $('story-choices'), free = $('story-free');
    const note = $('story-notice'), header = $('story-chapter-title');
    const form = free.querySelector('form'), input = form.querySelector('input');
    const library = window.RoseStoryLibrary.create({show:host.show, pageTurn:host.pageTurn, play});
    let session = null, request = null, durable = true;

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
      request?.abort();
      request = session = null;
      resetControls();
      notice();
      theater.hidden = true;
      host.leave(focus);
    }
    function finish() {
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
    }
    async function generateGraph() {
      if (request) return;
      const turn = new AbortController();
      request = turn;
      resetControls();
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
      const turn = new AbortController();
      request = turn;
      resetControls();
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
          session = { ...session, graph: null, graphNode: null, target: session.parentId ? 3 : 6 };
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
      if (session.acts.length) render();
      else {
        header.textContent = '《' + session.title + '》 · 序幕';
        host.lighting('hearth', 'neutral');
        if (typeof services.requestStoryGraph === 'function') generateGraph();
        else nextAI('');
      }
    }
    $('story-exit').onclick = () => exit();
    form.onsubmit = event => {
      event.preventDefault();
      const text = input.value.trim();
      if (text && session?.mode === 'ai' && !free.hidden) choose(text, true);
    };
    return {setup:library.setup, shelf:library.shelf, exit, get active() { return Boolean(session); }};
  }
  window.RoseStory = {create};
})();
