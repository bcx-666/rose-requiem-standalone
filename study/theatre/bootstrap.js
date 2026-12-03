import { mountStudyTheatre } from './theatre-ui.js';

const mountNode = document.getElementById('theatre-page');
if (mountNode) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = mountStudyTheatre(mountNode, { reducedMotion: reduced.matches });

  window.RoseStudyTheatre = {
    controller,
    setActive(active) {
      controller.setActive(active);
    },
    setReducedMotion(isReduced) {
      controller.setReducedMotion(isReduced);
    },
    triggerAction(actionId) {
      return controller.engine.triggerAction(actionId);
    },
    getState() {
      return controller.engine.getSnapshot();
    },
    getVoiceStatus() {
      return controller.getVoiceStatus();
    },
    toggleVoiceSession() {
      return controller.toggleVoiceSession();
    },
    setVoicePanelOpen(open) {
      return controller.setVoicePanelOpen(open);
    },
    sendVoiceText(text) {
      return controller.sendVoiceText(text);
    },
    executeVoiceAction(call) {
      return controller.executeVoiceAction(call);
    },
  };

  reduced.addEventListener('change', () => {
    controller.setReducedMotion(reduced.matches);
  });

  const isTheatreVisible = document.body.dataset.view === 'theatre' && !document.hidden;
  controller.setActive(isTheatreVisible);
}
