import { mountStudyTheatre } from './theatre-ui.js';

const mountNode = document.getElementById('theatre-page');
if (mountNode) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let controller = null;
  let pendingReduced = reduced.matches;

  function ensureMounted() {
    if (!controller) {
      controller = mountStudyTheatre(mountNode, { reducedMotion: pendingReduced });
    }
    return controller;
  }

  window.RoseStudyTheatre = {
    get controller() {
      return controller;
    },
    setActive(active) {
      if (!active && !controller) return;
      ensureMounted().setActive(active);
    },
    setReducedMotion(isReduced) {
      pendingReduced = Boolean(isReduced);
      controller?.setReducedMotion?.(pendingReduced);
    },
    triggerAction(actionId) {
      return ensureMounted().engine.triggerAction(actionId);
    },
    getState() {
      return controller ? controller.engine.getSnapshot() : null;
    },
    getVoiceStatus() {
      return ensureMounted().getVoiceStatus();
    },
    toggleVoiceSession() {
      return ensureMounted().toggleVoiceSession();
    },
    setVoicePanelOpen(open) {
      return ensureMounted().setVoicePanelOpen(open);
    },
    sendVoiceText(text) {
      return ensureMounted().sendVoiceText(text);
    },
    executeVoiceAction(call) {
      return ensureMounted().executeVoiceAction(call);
    },
  };

  reduced.addEventListener('change', () => {
    pendingReduced = reduced.matches;
    controller?.setReducedMotion?.(pendingReduced);
  });

  const isTheatreVisible = document.body.dataset.view === 'theatre' && !document.hidden;
  if (isTheatreVisible) {
    ensureMounted().setActive(true);
  }
}
