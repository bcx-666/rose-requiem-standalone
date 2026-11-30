(() => {
  'use strict';

  const art = 'assets/room/props/';
  const tonearm = `
    <svg class="gram-arm" viewBox="0 0 1536 1024" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gram-brass" x1="0" y1="0" x2="1" y2=".2" gradientUnits="objectBoundingBox">
          <stop stop-color="#57351d"/><stop offset=".24" stop-color="#b48752"/>
          <stop offset=".42" stop-color="#f2d29a"/><stop offset=".61" stop-color="#ab7944"/>
          <stop offset=".84" stop-color="#704124"/><stop offset="1" stop-color="#c99a5d"/>
        </linearGradient>
        <radialGradient id="gram-pivot-glint" cx=".38" cy=".28" r=".72">
          <stop stop-color="#fff4c4"/><stop offset=".26" stop-color="#d4a35f"/>
          <stop offset=".72" stop-color="#77431f"/><stop offset="1" stop-color="#32180f"/>
        </radialGradient>
      </defs>
      <g fill="url(#gram-brass)" stroke="#542d1a" stroke-width="3">
        <ellipse cx="1063" cy="730" rx="22" ry="11"/>
        <path d="M1055 727v-15l4-5 5 9 7-8 4 5-4 15z"/>
      </g>
      <g class="gram-arm-swing">
        <path d="M1114 448 C1140 489 1136 514 1128 553 L1101 670 Q1097 692 1071 708"
          fill="none" stroke="#33180f" stroke-width="23" stroke-linecap="round"/>
        <path d="M1114 448 C1140 489 1136 514 1128 553 L1101 670 Q1097 692 1071 708"
          fill="none" stroke="url(#gram-brass)" stroke-width="17" stroke-linecap="round"/>
        <path d="M1108 452 C1132 488 1131 512 1123 553 L1096 670 Q1091 690 1069 703"
          fill="none" stroke="#e2bd7c" stroke-opacity=".75" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M1118 563l16 4m-18 3 16 4m-36 87 16 4m-18 3 16 4" stroke="#5f381e" stroke-width="3"/>
        <path d="M1080 692l11 15-21 21-20-13 6-16z" fill="url(#gram-brass)" stroke="#563217" stroke-width="3"/>
        <path d="M1051 713l19 14-9 5-14-10z" fill="#573521"/>
        <path d="M1055 727l-5 12" stroke="#e3cfb2" stroke-width="3"/>
        <circle cx="1114" cy="448" r="23" fill="url(#gram-brass)" stroke="#54321f" stroke-width="4"/>
        <circle cx="1114" cy="448" r="15" fill="url(#gram-pivot-glint)" stroke="#ddaf6e" stroke-width="2"/>
      </g>
    </svg>`;

  function open(body, {audio, toggleMusic, setVolume}) {
    const scene = document.createElement('div');
    scene.className = 'gram-scene';
    scene.innerHTML = `
      <button type="button" class="gram-deck">
        <img class="gram-cabinet" src="${art}gramophone_stage_bg.webp" alt="">
        <span class="gram-spindle"><span class="gram-disc-slide"><img class="gram-disc" src="${art}vinyl_disc.webp" alt=""></span></span>
        ${tonearm}
      </button>
      <div class="gram-console">
        <span class="gram-now" aria-live="polite"></span>
        <button class="gram-needle" type="button"></button>
        <label class="gram-volume">音量 <input type="range" min="0" max="100" step="1"></label>
        <button class="gram-crackle" type="button">黑胶微噪</button>
      </div>
      <div class="gram-rack" role="group" aria-label="唱片架"></div>`;

    const deck = scene.querySelector('.gram-deck');
    const now = scene.querySelector('.gram-now');
    const needle = scene.querySelector('.gram-needle');
    const level = scene.querySelector('input');
    const surface = scene.querySelector('.gram-crackle');
    const rack = scene.querySelector('.gram-rack');
    const slide = scene.querySelector('.gram-disc-slide');
    const tracks = window.RoseRoomAudio.tracks;
    let exchange;
    function refresh() {
      const {track, playing, vinylCrackle, volume} = audio.state;
      const selected = tracks.find(item => item.id === track);
      scene.dataset.playing = String(playing);
      scene.dataset.track = track;
      const action = playing ? '抬针' : '落针';
      now.textContent = selected.title;
      needle.textContent = action;
      deck.setAttribute('aria-label', action + ' · ' + selected.title);
      deck.setAttribute('aria-pressed', String(playing));
      needle.setAttribute('aria-pressed', String(playing));
      surface.setAttribute('aria-pressed', String(vinylCrackle));
      level.value = Math.round(volume * 100);
      for (const sleeve of rack.children) {
        sleeve.setAttribute('aria-pressed', String(sleeve.dataset.track === track));
      }
    }
    function playPause() {
      audio.unlock();
      audio.needleDrop();
      toggleMusic();
      refresh();
    }
    deck.onclick = needle.onclick = playPause;
    surface.onclick = () => {
      audio.setVinylCrackle(!audio.state.vinylCrackle);
      refresh();
    };
    level.oninput = () => setVolume(Number(level.value) / 100);

    for (const track of tracks) {
      const sleeve = document.createElement('button');
      sleeve.type = 'button';
      sleeve.className = 'gram-sleeve';
      sleeve.dataset.track = track.id;
      sleeve.innerHTML = `<span class="gram-sleeve-art"><img src="${art}${track.cover}" alt=""></span>
        <span class="gram-sleeve-title">${track.title}</span><small>${track.description}</small>`;
      sleeve.onclick = () => {
        if (audio.state.track === track.id) return;
        audio.setTrack(track.id);
        exchange?.cancel();
        if (slide.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          exchange = slide.animate([
            {transform:'translate(20%, -17%) rotate(-14deg)', opacity:0},
            {transform:'translate(0, 0) rotate(0)', opacity:1}
          ], {duration:550, easing:'cubic-bezier(.22,1,.36,1)'});
        }
        if (audio.state.playing) audio.needleDrop();
        refresh();
      };
      rack.append(sleeve);
    }
    refresh();
    body.replaceChildren(scene);
  }

  window.RoseGramophone = {open};
})();
