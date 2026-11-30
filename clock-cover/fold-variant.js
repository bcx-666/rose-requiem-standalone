/* Independent comparison: soften only the 48 folded-paper faces and their edges. */
(() => {
  'use strict';
  const svg = document.getElementById('paper-clock');
  const defs = svg?.querySelector('defs');
  const folds = svg?.querySelector('.paper-folds');
  if (!defs || !folds || !CSS.supports('color', 'color-mix(in srgb, white 82%, black)')) return;

  const soften = value => value === 'var(--fold-hi)' || value === 'var(--fold-low)'
    ? `color-mix(in srgb, ${value} 82%, var(--fold-mid))`
    : value;

  // These source gradients also shade a backing ring. Clone them so it stays original.
  for (const name of ['fold-a', 'fold-b']) {
    const source = defs.querySelector(`#${name}`);
    if (!source) return;
    const gradient = source.cloneNode(true);
    gradient.id = `soft-${name}`;
    for (const stop of gradient.querySelectorAll('stop')) {
      stop.setAttribute('stop-color', soften(stop.getAttribute('stop-color')));
    }
    defs.append(gradient);
  }

  for (const face of folds.children) {
    const fill = face.getAttribute('fill');
    if (fill === 'url(#fold-a)' || fill === 'url(#fold-b)') {
      face.setAttribute('fill', fill.replace('#fold-', '#soft-fold-'));
      face.setAttribute('stroke', soften(face.getAttribute('stroke')));
    }
  }
})();
