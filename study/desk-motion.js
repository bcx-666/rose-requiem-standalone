/* Native clockwork and a curved page mesh, registered to the approved 4K plate. */
(() => {
  'use strict';
  const WIDTH = 3840, HEIGHT = 2160;
  const IDLE_MS = 6500, TURN_MS = 4200, CYCLE_MS = IDLE_MS + TURN_MS;
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

  class DeskTimeline {
    constructor() { this.elapsed = 4500; this.last = null; }
    suspend() { this.last = null; }
    update(stamp, running) {
      if (!running) { this.suspend(); return this.sample(); }
      if (this.last !== null) {
        const delta = stamp - this.last;
        if (delta >= 0 && delta < 250) this.elapsed += delta;
      }
      this.last = stamp;
      return this.sample();
    }
    sample() {
      const local = this.elapsed % CYCLE_MS;
      const progress = clamp((local - IDLE_MS) / TURN_MS);
      return {
        active: local >= IDLE_MS,
        progress,
        turn: smooth(progress),
        opacity: smooth(progress / .045) * (1 - smooth((progress - .94) / .06)),
        gearDegrees: this.elapsed / 1000 * 7
      };
    }
  }

  // u runs from the spine to the outside edge; v runs from the front to the back.
  function paperPoint(u, v, left = false) {
    const sx = mix(2644, 2788, v), sy = mix(1597, 1270, v);
    const ex = left ? mix(1850, 2192, v) : mix(3380, 3456, v);
    const ey = left ? mix(1537, 1206, v) : mix(1579, 1254, v);
    const bow = Math.sin(u * Math.PI) * mix(64, 43, v);
    return [mix(sx, ex, u), mix(sy, ey, u) - bow];
  }

  function turnedPoint(u, v, progress) {
    const spine = paperPoint(0, v);
    const theta = Math.PI * progress;
    const bend = Math.sin(theta) * .31 * Math.sin(u * Math.PI) * (1 - .2 * v);
    const angle = theta + bend;
    const left = Math.cos(angle) < 0;
    const rest = paperPoint(u, v, left);
    const across = Math.abs(Math.cos(angle));
    const lift = Math.sin(angle) * mix(550, 430, v) * u;
    return [
      mix(spine[0], rest[0], across) - lift * .065,
      mix(spine[1], rest[1], across) - lift,
      clamp(.91 + .09 * Math.abs(Math.cos(angle)) - .055 * Math.sin(theta) * Math.sin(u * Math.PI), .8, 1)
    ];
  }

  function clockAngles(hour, minute, second, milliseconds = 0, reduced = false) {
    const seconds = reduced ? second : second + milliseconds / 1000;
    return {
      hour: ((hour % 12) + minute / 60 + seconds / 3600) * 30,
      minute: (minute + seconds / 60) * 6,
      second: seconds * 6
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DeskTimeline, paperPoint, turnedPoint, clockAngles, IDLE_MS, TURN_MS, CYCLE_MS };
    return;
  }

  const host = document.querySelector('.rain-home-scene');
  const photo = host?.querySelector('img');
  if (!host || !photo) return;
  const svgNS = 'http://www.w3.org/2000/svg';
  const stage = document.createElement('div');
  stage.className = 'desk-motion-stage';
  stage.setAttribute('aria-hidden', 'true');
  stage.dataset.ready = 'false';
  stage.dataset.bookReady = 'false';
  const cleanUrl = new URL('assets/desk-motion-clean.webp', document.baseURI).href;
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute('width', WIDTH); svg.setAttribute('height', HEIGHT);
  svg.classList.add('desk-motion-art');

  function gear(teeth, radius) {
    const points = [];
    for (let t = 0; t < teeth; t++) {
      for (const [offset, factor] of [[0,.83],[.18,.83],[.27,1],[.62,1],[.72,.83]]) {
        const a = (t + offset) / teeth * Math.PI * 2;
        points.push(`${Math.sin(a)*radius*factor},${Math.cos(a)*radius*factor}`);
      }
    }
    let holes = '';
    for (let i=0; i<5; i++) {
      const a=i*Math.PI*2/5;
      holes += `<circle cx="${Math.sin(a)*radius*.48}" cy="${Math.cos(a)*radius*.48}" r="${radius*.16}" fill="#170a10"/>`;
    }
    return `<path d="M${points.join('L')}Z" fill="url(#desk-gear-metal)" stroke="#7a5c3f" stroke-width=".8"/>${holes}<circle r="${radius*.14}" fill="#6c5037" stroke="#e8cb9b" stroke-width=".8"/>`;
  }

  let marks = '';
  for (let i=0;i<60;i++) {
    const a=i*Math.PI/30, r=i%5?166:162;
    marks += `<path d="M${Math.sin(a)*r} ${-Math.cos(a)*r}L${Math.sin(a)*169} ${-Math.cos(a)*169}" stroke="#c8a068" stroke-width="${i%5?1:1.9}" opacity="${i%5?.48:.86}"/>`;
  }
  ['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{
    const a=i*Math.PI/6;
    marks += `<text x="${Math.sin(a)*145}" y="${-Math.cos(a)*145+9}" text-anchor="middle" fill="#d4af7a" font-family="Study Cormorant,Georgia,serif" font-size="28">${n}</text>`;
  });
  const chamber = 'M-53 42Q0 32 54 42L62 73Q61 94 0 100Q-64 94-62 74Z';
  svg.innerHTML = `<defs>
    <radialGradient id="desk-dial-paper" cx="38%" cy="28%" r="82%"><stop stop-color="#1b1222"/><stop offset=".65" stop-color="#130c18"/><stop offset="1" stop-color="#0b070f"/></radialGradient>
    <linearGradient id="desk-hand-metal" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#f2dcb4"/><stop offset=".43" stop-color="#c8a068"/><stop offset=".55" stop-color="#ebd0a2"/><stop offset="1" stop-color="#7a5a3a"/></linearGradient>
    <linearGradient id="desk-gear-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e5c898"/><stop offset=".6" stop-color="#9e7b4b"/><stop offset="1" stop-color="#5e452d"/></linearGradient>
    <filter id="desk-hand-shadow" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="2" dy="3" stdDeviation="2.2" flood-color="#060208" flood-opacity=".55"/></filter>
    <clipPath id="desk-chamber"><path d="${chamber}"/></clipPath>
    <filter id="desk-patch-feather"><feGaussianBlur stdDeviation="15"/></filter>
    <mask id="desk-clean-mask" maskUnits="userSpaceOnUse" x="1650" y="800" width="1950" height="1000"><path d="M1710 1655L2130 1160L2615 1160Q2830 990 3350 870L3420 960L3515 1245L3520 1685Z" fill="white" filter="url(#desk-patch-feather)"/></mask>
    <clipPath id="desk-spread"><path d="M1840 1544L2190 1205Q2550 1180 2788 1270Q3050 1190 3465 1255L3405 1599Q2920 1533 2644 1597Q2240 1460 1840 1544Z"/></clipPath>
    <filter id="desk-page-shadow-blur"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>
  <g class="desk-book-clean"><image href="${cleanUrl}" width="3840" height="2160" preserveAspectRatio="none" mask="url(#desk-clean-mask)"/><g clip-path="url(#desk-spread)"><path id="desk-page-shadow" fill="#12080d" opacity="0" filter="url(#desk-page-shadow-blur)"/></g></g>
  <g class="desk-live-clock" transform="translate(1432 1171) scale(1.035 1.035)">
    <circle r="175.5" fill="url(#desk-dial-paper)" stroke="#8c6c47" stroke-width="1.4"/>
    <circle r="172" fill="none" stroke="#4e3a2b" stroke-width="1.1"/>
    ${marks}
    <path d="${chamber}" fill="#15080f" stroke="#8c6c47" stroke-width="3"/>
    <g clip-path="url(#desk-chamber)"><g transform="translate(-27 70)"><g data-desk-gear="-1">${gear(20,26)}</g></g><g transform="translate(25 67)"><g data-desk-gear="1.3">${gear(17,23)}</g></g><g transform="translate(1 98)"><g data-desk-gear="-1.85">${gear(13,16)}</g></g></g>
    <path d="${chamber}" fill="none" stroke="#c8a068" stroke-opacity=".72" stroke-width="1.1"/>
    <circle r="29" fill="none" stroke="#6c5037" stroke-opacity=".55" stroke-width=".8"/>
    <g data-desk-hand="hour" filter="url(#desk-hand-shadow)"><path d="M0-95 6-75 3-8 5 15 0 21-5 15-3-8-6-75Z" fill="url(#desk-hand-metal)" stroke="#6c5037" stroke-width=".65"/></g>
    <g data-desk-hand="minute" filter="url(#desk-hand-shadow)"><path d="M0-146 4-124 2-5 3 26 0 29-3 26-2-5-4-124Z" fill="url(#desk-hand-metal)" stroke="#7a5a3a" stroke-width=".65"/></g>
    <g data-desk-hand="second"><path d="M0-150V34" fill="none" stroke="#b84058" stroke-width="1.1"/><circle cy="28" r="4" fill="#631628" stroke="#d4af7a" stroke-width="1"/></g>
    <circle r="8" fill="url(#desk-hand-metal)" stroke="#e8cb9b" stroke-width="1.1"/><circle r="3.4" fill="#631628"/><circle cx="-2" cy="-2" r="1.5" fill="#f2dcb4"/>
  </g>`;
  stage.append(svg);
  host.append(stage);
  const hands = Object.fromEntries(Array.from(svg.querySelectorAll('[data-desk-hand]')).map(el=>[el.dataset.deskHand,el]));
  const gears = Array.from(svg.querySelectorAll('[data-desk-gear]'));
  const shadow = svg.querySelector('#desk-page-shadow');
  const timeline = new DeskTimeline();
  let ready = false, active = false, inViewport = true, layoutDirty = true, mesh = null;
  let lastClockSecond = -1, lastReducedMinute = -1, clockParts = { hour: 0, minute: 0, second: 0 }, wasReduced = false;
  let measuredFrames = 0, measuredCost = 0, measuredAt = 0;
  let cleanLoading = false;
  const clean = new Image(); clean.decoding = 'async';

  function ensureBookMesh(reduced) {
    if (cleanLoading || mesh || reduced || !active) return;
    cleanLoading = true;
    clean.src = cleanUrl;
    clean.decode().then(() => {
      try {
        mesh = prepareMesh(clean);
        stage.dataset.bookReady = String(Boolean(mesh));
        layoutDirty = true;
      } catch {
        stage.dataset.bookReady = 'false';
      }
    }).catch(() => { cleanLoading = false; });
  }

  function prepareMesh(image) {
    const canvas = document.createElement('canvas'); canvas.className = 'desk-page-canvas';
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, preserveDrawingBuffer: false });
    if (!gl) return null;
    const vertex = `attribute vec3 aPosition; attribute vec2 aFront; attribute vec2 aBack; attribute float aShade;
      varying vec2 vFront; varying vec2 vBack; varying float vShade;
      void main(){gl_Position=vec4(aPosition.x/1920.0-1.0,1.0-aPosition.y/1080.0,aPosition.z,1.0);vFront=aFront;vBack=aBack;vShade=aShade;}`;
    const fragment = `precision mediump float; uniform sampler2D uPaper; uniform float uOpacity;
      varying vec2 vFront; varying vec2 vBack; varying float vShade;
      void main(){vec2 uv=gl_FrontFacing?vFront:vBack;vec4 paper=texture2D(uPaper,uv);gl_FragColor=vec4(paper.rgb*vShade*uOpacity,uOpacity);}`;
    const compile = (type, code) => { const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw new Error('Page shader unavailable');}return s; };
    const program=gl.createProgram(), vs=compile(gl.VERTEX_SHADER,vertex), fs=compile(gl.FRAGMENT_SHADER,fragment);
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
    gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
    const nx=32,ny=18, vertices=new Float32Array((nx+1)*(ny+1)*8), indices=[];
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;indices.push(a,b,c,b,d,c);}
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
    const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    for(const [name,size,offset] of [['aPosition',3,0],['aFront',2,12],['aBack',2,20],['aShade',1,28]]){const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset);}
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);
    const opacity=gl.getUniformLocation(program,'uOpacity');
    stage.append(canvas);
    canvas.addEventListener('webglcontextlost', event=>{event.preventDefault();stage.dataset.bookReady='false';mesh=null;cleanLoading=false;});
    return {canvas, resize(scale){const dpr=Math.min(devicePixelRatio||1,1.75);const w=Math.max(1,Math.min(4096,Math.ceil(WIDTH*scale*dpr)));canvas.width=w;canvas.height=Math.ceil(w*HEIGHT/WIDTH);gl.viewport(0,0,canvas.width,canvas.height);},
      draw(state){gl.clearColor(0,0,0,0);gl.clearDepth(1.0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!state.active||state.opacity<=0)return;
        let k=0;for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const u=x/nx,v=y/ny,p=turnedPoint(u,v,state.turn),front=paperPoint(u,v),reverse=paperPoint(u,v,true);const liftNorm=clamp((paperPoint(u,v)[1]-p[1])/620,0,1);vertices[k++]=p[0];vertices[k++]=p[1];vertices[k++]=0.5-liftNorm*0.45-v*0.02;vertices[k++]=front[0]/WIDTH;vertices[k++]=front[1]/HEIGHT;vertices[k++]=reverse[0]/WIDTH;vertices[k++]=reverse[1]/HEIGHT;vertices[k++]=p[2];}
        gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);gl.uniform1f(opacity,state.opacity);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      }
    };
  }

  function layout() {
    const box=host.getBoundingClientRect(), img=photo.getBoundingClientRect();
    if(!img.width||!img.height)return;
    const style=getComputedStyle(photo);
    const fit=style.objectFit;
    const pos=(style.objectPosition||'50% 50%').split(/\s+/);
    const px=(parseFloat(pos[0])||50)/100;
    const py=(parseFloat(pos[1])||50)/100;
    const scale=fit==='contain'?Math.min(img.width/WIDTH,img.height/HEIGHT):Math.max(img.width/WIDTH,img.height/HEIGHT);
    const x=img.left-box.left+(img.width-WIDTH*scale)*px, y=img.top-box.top+(img.height-HEIGHT*scale)*py;
    stage.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${scale.toFixed(6)})`;
    if(mesh)mesh.resize(scale);
    layoutDirty=false;
  }

  function renderShadow(state) {
    if(!state.active){shadow.setAttribute('opacity','0');return;}
    const points=[];
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const spine=paperPoint(0,v), rest=paperPoint(u,v,state.turn>.5), factor=Math.abs(Math.cos(Math.PI*state.turn));
      const lift=Math.sin(Math.PI*state.turn)*u;
      points.push(`${mix(spine[0],rest[0],factor)+lift*45},${mix(spine[1],rest[1],factor)+lift*20}`);
    }
    shadow.setAttribute('d',`M${points.join('L')}Z`);
    shadow.setAttribute('opacity',String((.065+.11*Math.sin(Math.PI*state.turn))*state.opacity));
  }

  function setActive(value) { active=value;if(!value)timeline.suspend();else{layoutDirty=true;ensureBookMesh(wasReduced);} }
  function update(stamp, epoch, {active:visible,reduced=false}={}) {
    const started = performance.now();
    if(active!==visible)setActive(visible);
    if(active&&!reduced)ensureBookMesh(reduced);
    const running=ready&&active&&inViewport&&!document.hidden&&!reduced;
    const state=timeline.update(stamp,running);
    if(!ready||!active||!inViewport||document.hidden)return;
    if(layoutDirty)layout();
    stage.dataset.reduced=String(reduced);
    const second=Math.floor(epoch/1000),minute=Math.floor(epoch/60000);
    if(second!==lastClockSecond){
      const now=new Date(epoch);
      clockParts={hour:now.getHours(),minute:now.getMinutes(),second:now.getSeconds()};
      lastClockSecond=second;
    }
    if(!reduced||minute!==lastReducedMinute||reduced!==wasReduced){
      const a=clockAngles(clockParts.hour,clockParts.minute,clockParts.second,epoch%1000,reduced);
      for(const key of ['hour','minute','second'])hands[key].setAttribute('transform',`rotate(${a[key].toFixed(3)})`);
      lastReducedMinute=minute;
    }
    if(!reduced) gears.forEach(el=>el.setAttribute('transform',`rotate(${(state.gearDegrees*Number(el.dataset.deskGear)).toFixed(2)})`));
    if(mesh){if(!reduced){mesh.draw(state);renderShadow(state);}else if(!wasReduced){mesh.draw({active:false});shadow.setAttribute('opacity','0');}}
    stage.dataset.pageTurn=running&&state.active?state.progress.toFixed(3):'idle';
    wasReduced=reduced;
    measuredFrames++; measuredCost+=performance.now()-started;
    if(stamp-measuredAt>=1000){stage.dataset.frameCost=(measuredCost/measuredFrames).toFixed(2);stage.dataset.updateRate=(measuredFrames*1000/(stamp-measuredAt)).toFixed(1);measuredFrames=0;measuredCost=0;measuredAt=stamp;}
  }

  const observer=new ResizeObserver(()=>{layoutDirty=true;});observer.observe(host);observer.observe(photo);
  window.addEventListener('resize',()=>{layoutDirty=true;},{passive:true});
  new IntersectionObserver(entries=>{inViewport=entries[0].isIntersecting;if(!inViewport)timeline.suspend();}).observe(host);
  document.addEventListener('visibilitychange',()=>timeline.suspend());
  window.addEventListener('pagehide',()=>timeline.suspend());
  photo.decode().then(()=>{ready=true;stage.dataset.ready='true';layoutDirty=true;}).catch(()=>{});
  window.PaperDeskMotion={update,setActive,suspend:()=>timeline.suspend()};
})();
