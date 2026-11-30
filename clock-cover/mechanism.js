/* A shared, non-stacking response for intentional touches and live hour crossings. */
(() => {
  'use strict';
  class Pulse {
    constructor() { this.cancel(); }
    cancel() { this.started = null; this.cooldownUntil = 0; this.source = null; this.reduced = false; }
    start(now, { source = 'manual', reduced = false } = {}) {
      const current = this.sample(now);
      if (current.active || (source === 'manual' && !current.available) || (source === 'hour' && reduced)) return false;
      this.started = now;
      this.source = source;
      this.reduced = reduced;
      this.cooldownUntil = now + (reduced ? 650 : 4200);
      return true;
    }
    sample(now) {
      const duration = this.reduced ? 220 : 3600;
      const elapsed = this.started === null ? duration : Math.max(0, now - this.started);
      const active = elapsed < duration;
      if (!active) this.started = null;
      return {
        active,
        source: this.source,
        reduced: this.reduced,
        energy: active && !this.reduced ? Math.sin(elapsed / duration * Math.PI) ** 2 : 0,
        available: !active && now >= this.cooldownUntil,
        nextChange: active ? this.started + duration : now < this.cooldownUntil ? this.cooldownUntil : null
      };
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Pulse };
  else window.PaperClockMechanism = { Pulse };
})();
