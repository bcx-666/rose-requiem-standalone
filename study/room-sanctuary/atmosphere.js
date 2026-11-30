// All painting uses the private room's native 1672 × 941 coordinate system.
(() => {
  'use strict';
  const weatherNames = Object.freeze({rain:'细雨', storm:'夜雷暴雨', snow:'月夜初雪', clear:'暖金晴夜'});
  const weatherKey = 'rose_requiem_room_v1/weather';
  const scents = {
    damask:['#f0a38e', '#d95b74'], white_rose:['#d9e7f5', '#eef5fc'],
    cedar:['#f2bc6d', '#d98742'], tuberose:['#cfa8e8', '#9c72c4']
  };
  const periods = {
    dawn:['#f2c9aa','#e6b2a0'], afternoon:['#edcc95','#e9bc84'],
    dusk:['#ce8293','#cb876d'], midnight:['#738ebc','#a49bc3']
  };
  function periodAt(hour) {
    if (hour >= 5 && hour < 10) return 'dawn';
    if (hour >= 10 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 20) return 'dusk';
    return 'midnight';
  }
  function readWeather(storage) {
    try {
      const saved = storage.getItem(weatherKey);
      if (Object.hasOwn(weatherNames, saved)) return saved;
    } catch { /* Private windows still get a working weather selector. */ }
    return 'rain';
  }
  function browserStorage() {
    try { return window.localStorage; } catch { return null; }
  }
  const windowGlass = [[527,225],[573,178],[635,81],[672,52],[708,78],[760,175],[818,225],[818,331],[527,331]];
  function glassPath(ctx) {
    ctx.beginPath();
    for (const [i, [x,y]] of windowGlass.entries()) {
      if (i === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.closePath();
  }
  function glow(ctx, x, y, radius, color, opacity) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,color + '00');
    ctx.fillStyle = gradient;
    ctx.globalAlpha = opacity;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    ctx.globalAlpha = 1;
  }
  function dot(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.fill();
  }
  // Fixed starting positions keep a weather change or resumed tab from jumping.
  const grains = Array.from({length:76}, (_,i) => ({
    x:((i*317 + 37) % 797)/797, y:((i*563 + 161) % 787)/787,
    size:((i*29 + 7)%53)/53
  }));
  function paintWindow(ctx, weather, time, daylight, reduced) {
    ctx.save();
    glassPath(ctx);
    ctx.clip();
    ctx.fillStyle = daylight;
    ctx.globalAlpha = .14;
    ctx.fillRect(527,52,291,279);
    const count = {storm:76,rain:29,snow:44,clear:24}[weather];
    if (weather === 'clear') {
      ctx.globalAlpha = .20;
      ctx.fillStyle = '#242c60';
      ctx.fillRect(527,52,291,279);
    }
    for (let i=0; i<count; i++) {
      const grain = grains[i];
      let x = 527 + grain.x*291, y = 52 + grain.y*279;
      if (weather === 'clear') {
        ctx.fillStyle = '#f8e4bc';
        ctx.globalAlpha = .42 + .20*Math.sin(time*.55+i);
        dot(ctx,x,y,.75+grain.size);
      } else if (weather === 'snow') {
        y = 49 + (grain.y*290 + time*(8+13*grain.size))%290;
        x += Math.sin(time*.5+i)*6;
        ctx.fillStyle = '#eff4fc';
        ctx.globalAlpha = .40+grain.size*.32;
        dot(ctx,x,y,1+grain.size*1.8);
      } else {
        const storm = weather === 'storm';
        const speed = storm ? 146+grain.size*118 : 22+grain.size*46;
        const travel = time*speed + 3*Math.sin(time*2+i);
        y = 38 + (grain.y*316 + travel)%316;
        x += storm ? (y-187)*.23 : Math.sin(y*.025+i)*1.7;
        const tail = (storm?17:7)+grain.size*8;
        ctx.globalAlpha = storm ? .32 : .26;
        ctx.strokeStyle = '#d3dfec';
        ctx.lineWidth = .7+grain.size*.6;
        ctx.beginPath();
        ctx.moveTo(x-(storm?tail*.23:.45),y-tail);
        ctx.lineTo(x,y);
        ctx.stroke();
        if (!storm) {
          ctx.fillStyle = '#d9e8f3';
          ctx.globalAlpha = .54;
          dot(ctx,x,y, .85+grain.size*.65);
        }
      }
    }
    if (weather === 'storm' && !reduced) {
      // One broad, low-contrast swell of distant light every 15 seconds.
      const phase = (time+4)%15;
      if (phase < 1.8) {
        ctx.globalAlpha = Math.sin(Math.PI*phase/1.8)**2*.14;
        ctx.fillStyle = '#b6ccf0';
        ctx.fillRect(527,52,291,279);
      }
    }
    ctx.restore();
    if (weather === 'snow') {
      ctx.save();
      ctx.translate(740,432);
      ctx.rotate(.43);
      ctx.scale(2.85,.58);
      glow(ctx,0,0,89,'#c6dbea',.13);
      ctx.restore();
    }
  }
  function paintMotes(ctx, weather, scent, time) {
    const colors = scents[scent] || ['#f8d6a2','#c69558'];
    const count = weather === 'clear' ? 28 : 16;
    for (let i=0; i<count; i++) {
      const grain = grains[i];
      const x = 260 + grain.x*1120 + 10*Math.sin(time*.26+i);
      const y = 242 + (grain.y*518 + time*(2+grain.size*3))%518;
      ctx.fillStyle = colors[i%2];
      ctx.globalAlpha = .27+.22*Math.sin(time*.7+i);
      if (weather === 'clear' && i%4===0) {
        ctx.beginPath();
        ctx.ellipse(x,y,1.3,3.5,Math.sin(time*.5+i),0,Math.PI*2);
        ctx.fill();
      } else {
        dot(ctx,x,y, .8+grain.size*1.4);
      }
    }
    ctx.globalAlpha = 1;
    if (scent && Object.hasOwn(scents,scent)) glow(ctx,893,463,265,colors[0],.035);
  }
  function paintHearth(ctx, time, burstAt) {
    const flicker = Math.sin(time*2.8)*.03+Math.sin(time*4.9)*.017;
    glow(ctx,1015,355,111,'#ff9c44',.21+flicker);
    for (const x of [461,875,1154]) glow(ctx,x,158,29,'#ffc37e',.12+flicker);
    const burstAge = time-burstAt;
    const count = burstAge < 1.8 ? 23 : 7;
    for (let i=0; i<count; i++) {
      const grain = grains[i];
      const age = i<7 ? (time*.42+grain.y)%1 : Math.min(1,burstAge/(1.1+grain.y*.7));
      ctx.globalAlpha = (1-age)*.72;
      ctx.fillStyle = i%2 ? '#f9c987' : '#ec9054';
      dot(ctx,986+grain.x*53+Math.sin(i+age*3)*age*11,353-age*(23+grain.size*52),1+grain.size*.6);
    }
    ctx.globalAlpha = 1;
  }
  function create(canvas, {position, advance, needsMovementFrames, motion, host=window, storage=browserStorage()}) {
    let ctx;
    try { ctx = canvas.getContext('2d'); } catch { /* The room keeps its CSS lighting. */ }
    let weather = readWeather(storage), scent = null, lantern = false;
    let poseAnchor;
    let active = false, frame = null, last = null, elapsed = 0, painted = -1, burstAt = -Infinity;
    let dirty = true, drawing = false, nextPeriodCheck = 0, period, lightTimer = null;
    function syncStaticLight() {
      host.clearTimeout(lightTimer);
      lightTimer = null;
      if (!active || !motion.matches || !ctx) return;
      // A static painting needs one wakeup at the next period boundary.
      const now = new Date();
      const boundary = new Date(now);
      const hour = [5,10,17,20].find(h => h > now.getHours()) ?? 29;
      boundary.setHours(hour,0,0,0);
      lightTimer = host.setTimeout(() => {
        nextPeriodCheck = 0;
        invalidate();
        syncStaticLight();
      },boundary-now);
    }
    function invalidate() {
      dirty = true;
      if (active && !drawing && frame === null) frame = host.requestAnimationFrame(tick);
    }
    function tick(now) {
      frame = null;
      if (!active) return;
      drawing = true;
      const dt = last === null ? 0 : Math.min(.05,(now-last)/1000);
      last = now;
      elapsed += dt;
      const moved = advance(now,dt);
      // Static mode only repaints after a user change, including moving the lantern.
      if (ctx && (dirty || (!motion.matches && elapsed-painted>=1/30) || (lantern && moved && motion.matches))) {
        if (!period || now >= nextPeriodCheck) {
          period = periodAt(new Date().getHours());
          nextPeriodCheck = now+30000;
        }
        const t = motion.matches ? 0 : elapsed;
        ctx.clearRect(0,0,1672,941);
        paintWindow(ctx,weather,t,periods[period][0],motion.matches);
        glow(ctx,889,400,340,periods[period][1],.046);
        paintMotes(ctx,weather,scent,t);
        paintHearth(ctx,t,motion.matches ? -Infinity : burstAt);
        if (poseAnchor === null) glow(ctx,284,293,95,'#ffbe7f',.16);
        if (lantern && poseAnchor !== null) {
          ctx.save();
          ctx.translate(poseAnchor?.x ?? position.x,poseAnchor?.y ?? position.y-15);
          ctx.scale(1.25,.72);
          glow(ctx,0,0,85,'#ffae56',poseAnchor ? .25 : .37);
          ctx.restore();
        }
        painted = elapsed;
      }
      dirty = false;
      drawing = false;
      if (active && ((ctx && !motion.matches) || needsMovementFrames())) {
        frame = host.requestAnimationFrame(tick);
      } else last = null;
    }
    motion.addEventListener('change',() => { syncStaticLight(); invalidate(); });
    return {
      get weather() { return weather; },
      get supported() { return Boolean(ctx); },
      invalidate,
      setActive(value) {
        if (value === active) return;
        active = value;
        syncStaticLight();
        last = null;
        nextPeriodCheck = 0;
        if (value) invalidate();
        else if (frame !== null) {
          host.cancelAnimationFrame(frame);
          frame = null;
        }
      },
      setWeather(value) {
        if (!Object.hasOwn(weatherNames,value)) return;
        weather = value;
        try { storage?.setItem(weatherKey,value); } catch { /* Keep the choice in memory. */ }
        invalidate();
      },
      setScent(value) { scent = Object.hasOwn(scents,value) ? value : null; invalidate(); },
      setLantern(value) { lantern = Boolean(value); invalidate(); },
      setPoseAnchor(anchor) { poseAnchor = anchor; invalidate(); },
      spark() { if (active && !motion.matches) { burstAt = elapsed; invalidate(); } }
    };
  }
  const api = {weatherNames, periodAt, readWeather, create};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RoseAtmosphere = api;
})();
