(function (factory) {
  const api = factory();
  if (typeof window !== 'undefined') window.RoseLive2DPortrait = api;
  if (typeof module !== 'undefined') module.exports = api;
})(function () {
  'use strict';
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const tau = 2 * Math.PI;
  const radians = Math.PI / 180;
  const defaultBounds = { maxOffsetX: 6, maxOffsetY: 4 };
  function clampGaze(x, y, bounds = defaultBounds) {
    return { x: clamp(x, -bounds.maxOffsetX, bounds.maxOffsetX), y: clamp(y, -bounds.maxOffsetY, bounds.maxOffsetY) };
  }
  function computeBlinkWeights(open) {
    const closed = clamp(1 - open / 0.45);
    return { half: clamp((1 - open) / 0.55) * (1 - closed), closed };
  }
  function computeClipWeight(currentTime, duration, fadeIn = 0.18, fadeOut = 0.24) {
    if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) return 0;
    if (currentTime < 0 || currentTime >= duration) return 0;
    const inW = fadeIn > 0 ? clamp(currentTime / fadeIn) : 1;
    const outW = fadeOut > 0 ? clamp((duration - currentTime) / fadeOut) : 1;
    return Math.min(inW, outW);
  }
  const isPausePunctuation = ch => /[，。！？；、…\n,.!?;]/u.test(ch || '');
  function stepSpring(spring, target, dt, stiffness = 62, damping = 8) {
    let { position, velocity } = spring;
    for (let remaining = clamp(dt, 0, 0.1); remaining > 0; remaining -= 1 / 120) {
      const h = Math.min(remaining, 1 / 120);
      velocity += ((target - position) * stiffness - damping * velocity) * h;
      position += velocity * h;
    }
    return { position, velocity };
  }
  function hitTestTapZone(x, y, rect, zones) {
    if (!rect?.width || !rect.height) return null;
    const u = (x - rect.left) / rect.width, v = (y - rect.top) / rect.height;
    return Object.keys(zones).find(name => {
      const [left, top, right, bottom] = zones[name];
      return u >= left && u <= right && v >= top && v <= bottom;
    }) || null;
  }

  const gestures = {
    // tilt, nod, blush, smile, glance, cape, spring impulse
    greet: [1.2, 1.5, 0, .35, 0, 0, 3],
    nod: [0, 2.4, 0, 0, 0, 0, 5],
    curious_tilt: [-2.4, 0, 0, 0, -1.5, 0, -3],
    shy_blush: [1.8, 1, .9, .75, 1, 0, 3],
    cold_avert: [-1.8, -.8, 0, 0, -2.5, 0, -2],
    cold_stare: [0, .4, 0, 0, 0, 0, 1],
    pendant_tap: [.8, 1.2, 0, 0, 1, 0, 25],
    cape_flutter: [0, 0, 0, 0, 0, 3.2, 3],
    goodnight: [-1.2, 1.8, 0, 0, 0, 0, -2]
  };
  function createController(options = {}) {
    const { render = () => {}, random = Math.random, bounds = defaultBounds, sampleClip = null, onMotion = null } = options;
    const request = options.requestFrame || (fn => window.requestAnimationFrame(fn));
    const cancel = options.cancelFrame || (id => window.cancelAnimationFrame(id));
    let active = false, visible = false, reduced = !!options.reducedMotion;
    let persona = options.persona === 'dark' ? 'dark' : 'default';
    let frame = null, previous = null, t = 0, phase = 0, lastPointer = -10;
    let gaze = {x: 0, y: 0}, mood = 'neutral', weather = 'clear', speaking = false;
    let nextBlink = 3.5 + random() * 3, doubleBlink = false, sleep = 0;
    let gesture = 'greet', started = -10, pauseUntil = 0, lastCharAt = -10;
    let springs = Array.from({length: 4}, () => ({position: 0, velocity: 0}));
    const pose = {gx: 0, gy: 0, tilt: 0, nod: 0, smile: 0, curious: 0, mouthOpen: 0};
    function update(dt) {
      t += dt;
      const dark = persona === 'dark';
      const ease = reduced ? 1 : 1 - Math.exp(-dt * (dark ? 4.2 : 8));
      const follow = (a, b) => a + (b - a) * ease;
      sleep = follow(sleep, Number(mood === 'sleepy'));
      if (Math.abs(sleep - Number(mood === 'sleepy')) < .001) sleep = Number(mood === 'sleepy');
      pose.breathPeriod = (dark ? 7.2 : 5.6) + (dark ? 2.4 : 2.2) * sleep;
      phase += dt * tau / pose.breathPeriod;
      pose.breath = reduced ? 0 : Math.sin(phase) * (dark ? (.68 + .32 * sleep) : (1 + .45 * sleep));
      const age = t - started;
      const envelope = reduced || age >= 1.65 ? 0 : Math.sin(Math.PI * age / 1.65) ** 2;
      const [tilt, nod, blush, smile, glance, cape] = gestures[gesture];
      const idle = t - lastPointer > 2;
      const awake = reduced ? 0 : 1 - sleep;
      const idleScale = dark ? .45 : 1;
      const target = clampGaze(awake * ((idle ? .7 * idleScale * Math.sin(t * (dark ? 1.5 : 2.3)) : gaze.x) + glance * envelope),
        awake * (idle ? .4 * idleScale * Math.sin(t * (dark ? 1.1 : 1.7)) : gaze.y), bounds);
      pose.gx = follow(pose.gx, target.x);
      pose.gy = follow(pose.gy, target.y);
      const maxTilt = dark ? 1.8 : 3.2, maxNod = dark ? 1.2 : 2.2;
      pose.tilt = follow(pose.tilt, clamp(pose.gx * (dark ? .2 : .32) + tilt * envelope, -maxTilt, maxTilt));
      pose.nod = follow(pose.nod, clamp(pose.gy * (dark ? .2 : .35) + nod * envelope, -maxNod, maxNod));
      pose.blush = dark ? 0 : blush * envelope;
      pose.smile = follow(pose.smile, Math.max(Number(mood === 'gentle'), dark ? 0 : smile * envelope));
      const aloofPulse = dark && (gesture === 'cold_avert' || gesture === 'cold_stare' || gesture === 'shy_blush') ? .92 : 0;
      pose.curious = follow(pose.curious, Math.max(Number(mood === 'curious'), aloofPulse * envelope));
      let blinkAge = t - nextBlink;
      if (blinkAge > .28) {
        const repeat = !doubleBlink && random() < .13;
        nextBlink = t + (repeat ? .14 : 3.5 + random() * 3);
        doubleBlink = repeat;
        blinkAge = -1;
      }
      const open = blinkAge < 0 || reduced ? 1 : clamp(Math.max(1 - blinkAge / .095, (blinkAge - .13) / .15));
      pose.eyeOpen = (1 - sleep) * open;
      const voiced = !reduced && speaking && t >= pauseUntil && t - lastCharAt < .24;
      const mouth = voiced ? .47 + .27 * Math.sin(t * 28) + .1 * Math.sin(t * 47) : 0;
      pose.mouthOpen += (mouth - pose.mouthOpen) * (reduced ? 1 : 1 - Math.exp(-dt * 30));
      if (pose.mouthOpen < .001) pose.mouthOpen = 0;
      const wind = ({storm: 2.8, rain: 1.5, mist: .7})[weather] || .6;
      pose.wind = reduced ? 0 : wind * (Math.sin(t * 1.35) + .3 * Math.sin(t * 2.1));
      pose.cape = pose.wind + cape * envelope;
      const targets = [pose.tilt, pose.tilt * -.45 + pose.wind * .7, -pose.tilt * .75 + pose.wind * .8, -pose.gx * .42];
      springs = springs.map((s, i) => reduced ? {position: 0, velocity: 0} : stepSpring(s, targets[i], dt, 38 + i * 5, i === 3 ? 8 : 11));
      [pose.bonnet, pose.hair, pose.tassel, pose.pendant] = springs.map(s => s.position);
      const clip = !reduced && active && visible && mood !== 'sleepy' && sampleClip ? sampleClip() : null;
      const rawClipWeight = clip && clip.weight > 0 ? clamp(clip.weight) : 0;
      const clipWeight = rawClipWeight * clamp(1 - pose.mouthOpen * 2.4);
      if (clipWeight > 0 && clip.video) {
        const damp = 1 - clipWeight;
        render({
          ...pose,
          gx: pose.gx * damp,
          gy: pose.gy * damp,
          tilt: pose.tilt * damp,
          nod: pose.nod * damp,
          breath: pose.breath * damp,
          smile: pose.smile * damp,
          curious: pose.curious * damp,
          blush: pose.blush * damp,
          mouthOpen: pose.mouthOpen * damp,
          wind: pose.wind * damp,
          cape: pose.cape * damp,
          bonnet: pose.bonnet * damp,
          hair: pose.hair * damp,
          tassel: pose.tassel * damp,
          pendant: pose.pendant * damp,
          eyeOpen: 1 - (1 - pose.eyeOpen) * damp,
          clipVideo: clip.video,
          clipWeight
        });
      } else {
        render(pose);
      }
    }
    function schedule() {
      if (active && visible && !reduced && frame === null) frame = request(tick);
    }
    function tick(now) {
      frame = null;
      update(previous === null ? 0 : clamp((now - previous) / 1000, 0, .1));
      previous = now;
      schedule();
    }
    function sync() {
      if (frame !== null) cancel(frame);
      frame = previous = null;
      if (active && visible) update(0);
      schedule();
    }
    return {
      setActive(v) { if (active !== v) { active = v; sync(); } },
      setVisible(v) { if (visible !== v) { visible = v; sync(); } },
      setReducedMotion(v) { reduced = v; sync(); },
      setMood(v) { mood = v; if (active && visible && reduced) update(0); },
      setPersona(v) {
        const next = v === 'dark' ? 'dark' : 'default';
        if (persona !== next) {
          persona = next;
          if (active && visible) update(0);
        }
      },
      setWeather(v) { weather = v; },
      setSpeaking(v, ch) {
        speaking = v;
        lastCharAt = t;
        if (v && isPausePunctuation(ch)) pauseUntil = t + .13;
      },
      setPointer(x, y) { gaze = clampGaze(x, y, bounds); lastPointer = t; },
      playMotion(name) {
        if (reduced || !Object.hasOwn(gestures, name)) return;
        gesture = name;
        started = t;
        springs.forEach((s, i) => { s.velocity += gestures[name][6] * (i === 3 && name === 'pendant_tap' ? 2 : 1); });
        onMotion?.(name);
      },
      redraw() { if (active && visible) update(0); }
    };
  }

  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  function facePainter(layers) {
    const head = layers.head_base;
    const [x, y, w, h] = head.rect;
    const canvas = surface(w, h), ctx = canvas.getContext('2d', {willReadFrequently: true});
    const eyes = ['left', 'right'].map(side => {
      const iris = layers['iris_' + side], mask = layers['eye_mask_' + side];
      const [mx, my, mw, mh] = mask.rect;
      const eye = surface(mw, mh), ec = eye.getContext('2d');
      return pose => {
        ec.globalCompositeOperation = 'copy';
        ec.drawImage(mask.image, 0, 0);
        ec.globalCompositeOperation = 'source-in';
        ec.drawImage(iris.image, iris.rect[0] - mx + pose.gx, iris.rect[1] - my + pose.gy);
        ctx.drawImage(eye, mx - x, my - y);
      };
    });
    function overlay(layer, opacity) {
      if (opacity < 1 / 510) return;
      ctx.globalAlpha = opacity;
      ctx.drawImage(layer.image, layer.rect[0] - x, layer.rect[1] - y);
    }
    return pose => {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(head.image, 0, 0);
      ctx.globalCompositeOperation = 'source-atop';
      for (const eye of eyes) eye(pose);
      overlay(layers.expr_smile, pose.smile);
      overlay(layers.expr_curious, pose.curious);
      const blink = computeBlinkWeights(pose.eyeOpen);
      overlay(layers.eyelid_half, blink.half);
      overlay(layers.eyelid_closed, blink.closed);
      overlay(layers.mouth_open, pose.mouthOpen);
      overlay(layers.blush_soft, pose.blush);
      return canvas;
    };
  }

  function grid(layer, cols, rows) {
    const vertices = new Float32Array((cols + 1) * (rows + 1) * 4);
    const indices = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const k = j * (cols + 1) + i;
        vertices[k * 4 + 2] = i / cols;
        vertices[k * 4 + 3] = j / rows;
        if (i < cols && j < rows) indices.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      }
    }
    return {...layer, vertices, indices: new Uint16Array(indices)};
  }
  function capeWeight(x, y, [left, top, right, bottom]) {
    return Math.sin(Math.PI * clamp((x - left) / (right - left))) *
      Math.sin(Math.PI * clamp((y - top) / (bottom - top)));
  }
  function bodyOffset(x, y, zone, pose) {
    const [cx, cy] = zone.chest_breath_center;
    const pin = clamp((zone.skirt_bottom_y - y) / 450);
    const chest = Math.exp(-(((x - cx) / 290) ** 2 + ((y - cy) / 250) ** 2));
    const shoulder = Math.exp(-(((y - zone.shoulder_y) / 160) ** 2));
    const wing = capeWeight(x, y, zone.cape_right_region) - capeWeight(x, y, zone.cape_left_region);
    return [
      pin * (pose.gx * .3 + (x - cx) * chest * pose.breath * .012 + wing * pose.cape),
      pin * (pose.breath * ((y - cy) * chest * .008 - 2.3 * shoulder) - wing * pose.cape * .5)
    ];
  }
  function buildScene(manifest, layers) {
    const zone = manifest.meshZones.torso_body;
    const meshes = Object.values(layers).filter(l => l.blend === 'paintUnion').map(l => {
      if (l.name === 'torso_body') return grid(l, 24, 32);
      if (manifest.meshZones.hair[l.name]) return grid(l, 4, 16);
      return grid(l, 1, 1);
    });
    const grain = grid(layers.grain, 1, 1);
    const head = facePainter(layers);
    const [nx, ny] = manifest.anchors.neckPivot;
    function place(mesh, pose, neck, clasp) {
      const {vertices, rect, name, pivot = [0, 0]} = mesh;
      const ribbon = manifest.meshZones.hair[name];
      const bonnet = name === 'back_hair_bonnet', pendant = name === 'pendant_cross';
      const tassel = name.startsWith('tassel');
      const onHead = mesh.parent === 'head';
      const localAngle = pendant ? pose.pendant : tassel ? clamp(pose.tassel * .65, -4.5, 4.5) : 0;
      const cos = Math.cos(localAngle * radians), sin = Math.sin(localAngle * radians);
      const headAngle = bonnet ? pose.tilt + clamp((pose.bonnet - pose.tilt) * .12, -.35, .35) : pose.tilt;
      const hc = Math.cos(headAngle * radians), hs = Math.sin(headAngle * radians);
      const isBangs = name === 'hair_bangs_front';
      const maxSway = isBangs ? 2 : 5.5;
      const swayScale = isBangs ? .18 : .52;
      for (let i = 0; i < vertices.length; i += 4) {
        let x = rect[0] + vertices[i + 2] * rect[2], y = rect[1] + vertices[i + 3] * rect[3];
        if (ribbon) {
          const f = clamp((y - pivot[1]) / (ribbon.tipY * manifest.canvas.height - pivot[1]));
          const bend = clamp((pose.hair * 1.1 + Math.sin(f * 3) * pose.wind * .7) * swayScale, -maxSway, maxSway);
          x += f * f * bend;
        }
        if (localAngle) {
          const dx = x - pivot[0], dy = y - pivot[1];
          x = pivot[0] + cos * dx - sin * dy;
          y = pivot[1] + sin * dx + cos * dy;
        }
        if (onHead) {
          const dx = (x - nx) * (1 - .0003 * Math.abs(pose.gx));
          const dy = (y - ny) * (1 - .0012 * pose.nod);
          const px = bonnet ? pose.gx * mesh.parallax[0] * .25 : 0;
          const py = bonnet ? pose.gy * mesh.parallax[1] * .25 : 0;
          x = nx + neck[0] + pose.gx * .16 + px + hc * dx - hs * dy;
          y = ny + neck[1] + py + hs * dx + hc * dy;
        } else if (pendant || name === 'torso_body') {
          const offset = pendant ? clasp : bodyOffset(x, y, zone, pose);
          x += offset[0]; y += offset[1];
        }
        vertices[i] = x; vertices[i + 1] = y;
      }
    }
    place(grain, {}, [], []);
    return { grain, meshes, update(pose) {
      const neck = bodyOffset(nx, ny, zone, pose);
      const clasp = bodyOffset(...layers.pendant_cross.pivot, zone, pose);
      for (const m of meshes) {
        if (m.name === 'head_base') m.image = head(pose);
        place(m, pose, neck, clasp);
      }
    }};
  }


  function gpuRenderer(gl, scene, size) {
    const vertex = `#version 300 es
      layout(location=0) in vec4 vertex;
      uniform vec2 canonical;
      uniform int mode;
      out vec2 uv;
      void main() {
        vec2 p = 2.0 * vertex.xy / canonical - 1.0;
        gl_Position = vec4(p.x, mode == 2 ? -p.y : p.y, 0, 1);
        uv = vertex.zw;
      }`;
    const fragment = `#version 300 es
      precision highp float;
      precision highp int;
      uniform highp sampler2D layer, previous, clipTex;
      uniform float clipWeight;
      uniform int mode;
      in vec2 uv;
      out vec4 color;
      vec4 premultipliedTexel(ivec2 pixel, ivec2 size) {
        vec4 c = texelFetch(layer, clamp(pixel, ivec2(0), size - 1), 0);
        return vec4(c.rgb * c.a, c.a);
      }
      vec4 samplePaint() {
        ivec2 size = textureSize(layer, 0);
        vec2 pixel = uv * vec2(size) - 0.5;
        ivec2 base = ivec2(floor(pixel));
        vec2 f = fract(pixel);
        return mix(
          mix(premultipliedTexel(base, size), premultipliedTexel(base + ivec2(1,0), size), f.x),
          mix(premultipliedTexel(base + ivec2(0,1), size), premultipliedTexel(base + ivec2(1,1), size), f.x),
          f.y);
      }
      void main() {
        if (mode == 2) {
          vec4 group = texture(layer, uv);
          vec4 basePremul = vec4(group.rgb * group.a, group.a);
          if (clipWeight > 0.001) {
            float cy = clamp(uv.y, 0.0015, 0.9985);
            vec3 clipRgb = texture(clipTex, vec2(uv.x, cy * 0.5)).rgb;
            float rawA = texture(clipTex, vec2(uv.x, 0.5 + cy * 0.5)).r;
            float clipA = clamp((rawA - 0.02) / 0.96, 0.0, 1.0);
            vec4 clipPremul = vec4(clipRgb * clipA, clipA);
            color = mix(basePremul, clipPremul, clipWeight);
          } else {
            color = basePremul;
          }
          return;
        }
        vec4 src = samplePaint();
        vec4 dst = vec4(0);
        if (mode == 1) dst = texelFetch(previous, ivec2(gl_FragCoord.xy), 0);
        float a = max(dst.a, src.a);
        // Only sampling uses premultiplied values. Keep straight paint in each RGBA8 FBO.
        vec3 rgb = a > 0.0 ? (dst.rgb * (a - src.a) + src.rgb) / a : vec3(0);
        color = floor(vec4(rgb, a) * 255.0 + 0.50001) / 255.0;
      }`;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform = name => gl.getUniformLocation(program, name);
    const mode = uniform('mode');
    const clipWeightLoc = uniform('clipWeight');
    gl.uniform2f(uniform('canonical'), size.width, size.height);
    gl.uniform1i(uniform('layer'), 0);
    gl.uniform1i(uniform('previous'), 1);
    gl.uniform1i(uniform('clipTex'), 2);
    gl.uniform1f(clipWeightLoc, 0);
    gl.disable(gl.DITHER);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    function texture() {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }
    const clipTex = texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    const resources = new Map();
    for (const mesh of [scene.grain, ...scene.meshes]) {
      const tex = texture(), vao = gl.createVertexArray(), buf = gl.createBuffer();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mesh.image);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      resources.set(mesh, {tex, vao, buf});
    }
    const targets = [0, 1].map(() => ({tex: texture(), fbo: gl.createFramebuffer()}));
    let width = 0, height = 0;
    function draw(mesh, pass, tex) {
      const r = resources.get(mesh);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex || r.tex);
      if (mesh.name === 'head_base') gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, mesh.image);
      gl.bindVertexArray(r.vao);
      if (pass === 1) {
        gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.vertices);
      }
      gl.uniform1i(mode, pass);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    }
    return pose => {
      if (gl.isContextLost()) throw Error('WebGL context lost');
      const resized = width !== gl.canvas.width || height !== gl.canvas.height;
      if (resized) {
        width = gl.canvas.width; height = gl.canvas.height;
        gl.viewport(0, 0, width, height);
        for (const {tex, fbo} of targets) {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete portrait framebuffer');
        }
      }
      let [prev, next] = targets;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, resources.get(scene.grain).tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, prev.fbo);
      draw(scene.grain, 0);
      for (const mesh of scene.meshes) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, next.fbo);
        gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, prev.tex);
        draw(mesh, 1);
        [prev, next] = [next, prev];
      }
      const cw = pose?.clipWeight > 0.001 && pose?.clipVideo?.readyState >= 2 ? pose.clipWeight : 0;
      if (cw > 0) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, clipTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pose.clipVideo);
      }
      gl.uniform1f(clipWeightLoc, cw);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      draw(scene.grain, 2, prev.tex);
      if (resized && gl.getError() !== gl.NO_ERROR) throw Error('Portrait draw failed');
    };
  }

  // Rasterize the same indexed mesh in scanline spans. Each pixel belongs to one
  // triangle, avoiding the antialiased cracks introduced by Canvas clip paths.
  function rasterize(mesh, src, output, sx, sy) {
    const {vertices, indices} = mesh, {width, height, data} = output;
    const pixels = src.data, sw = src.width, sh = src.height;
    for (let i = 0; i < indices.length; i += 3) {
      const corners = [indices[i], indices[i + 1], indices[i + 2]].map(index => {
        const k = index * 4;
        return {x: vertices[k] * sx, y: vertices[k + 1] * sy,
          u: vertices[k + 2] * sw - .5, v: vertices[k + 3] * sh - .5};
      }).sort((a, b) => a.y - b.y);
      const [top, mid, bottom] = corners;
      for (let y = Math.max(0, Math.ceil(top.y - .5)); y < Math.min(height, bottom.y - .5); y++) {
        const cy = y + .5;
        const first = cy < mid.y ? top : mid, last = cy < mid.y ? mid : bottom;
        const f = (cy - top.y) / (bottom.y - top.y), g = (cy - first.y) / (last.y - first.y);
        let x0 = top.x + f * (bottom.x - top.x), x1 = first.x + g * (last.x - first.x);
        const u0 = top.u + f * (bottom.u - top.u), v0 = top.v + f * (bottom.v - top.v);
        const du = (first.u + g * (last.u - first.u) - u0) / (x1 - x0);
        const dv = (first.v + g * (last.v - first.v) - v0) / (x1 - x0);
        const start = Math.max(0, Math.ceil(Math.min(x0, x1) - .5));
        const end = Math.min(width, Math.max(x0, x1) - .5);
        let u = u0 + (start + .5 - x0) * du, v = v0 + (start + .5 - x0) * dv;
        for (let x = start; x < end; x++, u += du, v += dv) {
          const px = clamp(u, 0, sw - 1), py = clamp(v, 0, sh - 1);
          const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
          const a = 4 * (iy * sw + ix), b = ix + 1 < sw ? a + 4 : a;
          const c = iy + 1 < sh ? a + sw * 4 : a, d = c + b - a;
          const wa = (1-fx)*(1-fy)*pixels[a+3], wb = fx*(1-fy)*pixels[b+3];
          const wc = (1-fx)*fy*pixels[c+3], wd = fx*fy*pixels[d+3];
          const alpha = wa + wb + wc + wd;
          if (!alpha) continue;
          const k = (y * width + x) * 4, union = Math.max(alpha, data[k + 3]);
          for (let j = 0; j < 3; j++) {
            data[k+j] = (data[k+j] * (union-alpha) + wa*pixels[a+j] + wb*pixels[b+j] +
              wc*pixels[c+j] + wd*pixels[d+j]) / union;
          }
          data[k+3] = union;
        }
      }
    }
  }
  function softwareRenderer(canvas, scene, size) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Canvas2D unavailable');
    function read(image) {
      const c = surface(image.width, image.height).getContext('2d', {willReadFrequently: true});
      c.drawImage(image, 0, 0);
      return c.getImageData(0, 0, image.width, image.height);
    }
    const pixels = new Map(scene.meshes.filter(m => m.name !== 'head_base').map(m => [m, read(m.image)]));
    let plate, output;
    return () => {
      const {width, height} = canvas;
      if (!output || output.width !== width || output.height !== height) {
        ctx.globalCompositeOperation = 'copy';
        ctx.drawImage(scene.grain.image, 0, 0, width, height);
        plate = ctx.getImageData(0, 0, width, height);
        output = ctx.createImageData(width, height);
      }
      output.data.set(plate.data);
      for (const m of scene.meshes) {
        const data = pixels.get(m) || m.image.getContext('2d').getImageData(0, 0, m.image.width, m.image.height);
        rasterize(m, data, output, width / size.width, height / size.height);
      }
      ctx.putImageData(output, 0, 0);
    };
  }

  async function loadRig(baseUrl) {
    const response = await fetch(baseUrl + 'rig_manifest.json');
    if (!response.ok) throw Error('Missing portrait manifest');
    const manifest = await response.json();
    const entries = [...manifest.layers, manifest.compositing.canvasSupport];
    const layers = Object.fromEntries(await Promise.all(entries.map(async layer => {
      const image = new Image();
      image.src = baseUrl + layer.file;
      await image.decode();
      if (image.naturalWidth !== layer.rect[2] || image.naturalHeight !== layer.rect[3]) throw Error(layer.file);
      const name = layer === manifest.compositing.canvasSupport ? 'grain' : layer.file.split('.')[0];
      return [name, {...layer, image, name}];
    })));
    return {manifest, scene: buildScene(manifest, layers)};
  }
  function createClipPlayer(baseUrl, manifest) {
    const noop = {has: () => false, play: () => false, stop: () => {}, sample: () => ({video: null, weight: 0})};
    const raw = manifest?.actionClips;
    if (!raw || typeof raw !== 'object' || typeof document === 'undefined' || typeof document.createElement !== 'function') return noop;
    const specs = Object.fromEntries(
      Object.entries(raw).filter(([, spec]) => spec && typeof spec.file === 'string' && spec.layout === 'vertical_rgb_alpha')
    );
    const names = Object.keys(specs);
    if (!names.length) return noop;
    const videos = new Map();
    let current = null;
    function stop() {
      if (!current) return;
      const {video} = current;
      current = null;
      try { video.pause?.(); } catch {}
    }
    function ensureVideo(name) {
      if (videos.has(name)) return videos.get(name);
      const spec = specs[name];
      if (!spec) return null;
      const video = document.createElement('video');
      if (!video || typeof video.play !== 'function' || typeof video.addEventListener !== 'function') return null;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.crossOrigin = 'anonymous';
      video.src = baseUrl + spec.file;
      const clearIfActive = () => { if (current?.video === video) current = null; };
      video.addEventListener('ended', clearIfActive);
      video.addEventListener('error', clearIfActive);
      videos.set(name, video);
      return video;
    }
    return {
      has: name => Object.hasOwn(specs, name),
      play(name) {
        if (!Object.hasOwn(specs, name)) return false;
        stop();
        const video = ensureVideo(name);
        if (!video) return false;
        current = {name, video, spec: specs[name]};
        try { video.currentTime = 0; } catch {}
        try {
          const promise = video.play();
          if (promise && typeof promise.catch === 'function') {
            promise.catch(() => { if (current?.video === video) stop(); });
          }
        } catch {
          stop();
          return false;
        }
        return true;
      },
      stop,
      sample() {
        if (!current) return {video: null, weight: 0};
        const {video, spec} = current;
        if (video.ended || video.error) { current = null; return {video: null, weight: 0}; }
        if (video.readyState < 2) return {video: null, weight: 0};
        const weight = computeClipWeight(video.currentTime, video.duration, spec.fadeIn ?? 0.18, spec.fadeOut ?? 0.24);
        return {video, weight};
      }
    };
  }
  function create(stack, {baseUrl = (typeof window !== 'undefined' && window.RoseCharacterPack?.live2dDir) || 'assets/character-restricted/live2d/', reducedMotion = false} = {}) {
    const media = typeof reducedMotion === 'object' ? reducedMotion : null;
    let currentBaseUrl = baseUrl, active = false, visible = !stack.hidden, reduced = media ? media.matches : reducedMotion;
    let loading = false, failed = false, rig, canvas, draw, software = false;
    let observer, width = 0, height = 0, lastDraw = -Infinity, loadSeq = 0;
    let clipPlayer = null, pendingMotion = null, currentMood = 'neutral';
    const rigCache = new Map();
    const clipCache = new Map();
    const bounds = {...defaultBounds};
    function detach() {
      clipPlayer?.stop?.();
      stack.classList.remove('has-live2d');
      canvas?.removeEventListener('webglcontextlost', lost);
      canvas?.remove();
      canvas = draw = null;
    }
    function fail() {
      failed = true;
      pendingMotion = null;
      detach();
      controller.setActive(false);
      observer?.disconnect();
      rig = null;
      clipPlayer = null;
    }
    function measure() {
      if (!rig) return;
      const rect = stack.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.min(rig.manifest.canvas.width, Math.round(rect.width * dpr));
      height = Math.min(rig.manifest.canvas.height, Math.round(rect.height * dpr));
    }
    function attach(cpu) {
      detach();
      software = cpu;
      canvas = surface(width || 1, height || 1);
      canvas.id = 'room-portrait-live2d';
      canvas.className = 'room-live2d-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      if (cpu) draw = softwareRenderer(canvas, rig.scene, rig.manifest.canvas);
      else {
        const gl = canvas.getContext('webgl2', {alpha: true, premultipliedAlpha: true, antialias: true});
        if (!gl) throw Error('WebGL2 unavailable');
        draw = gpuRenderer(gl, rig.scene, rig.manifest.canvas);
        canvas.addEventListener('webglcontextlost', lost);
      }
      stack.append(canvas);
    }
    function lost() {
      try {
        attach(true);
        lastDraw = -Infinity;
        controller.redraw();
      } catch { fail(); }
    }
    function render(pose) {
      if (!draw || !width || !height) return;
      const now = performance.now();
      if (software && !reduced && now - lastDraw < 65) return;
      lastDraw = now;
      try {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        rig.scene.update(pose);
        draw(pose);
        stack.classList.add('has-live2d');
      } catch {
        if (software) fail(); else lost();
      }
    }
    const controller = createController({
      render,
      reducedMotion: reduced,
      bounds,
      sampleClip: () => (!software && clipPlayer ? clipPlayer.sample() : null),
      onMotion(name) {
        if (!rig) {
          pendingMotion = name;
          return;
        }
        if (!software && active && visible && !reduced && currentMood !== 'sleepy' && clipPlayer?.has(name)) {
          clipPlayer.play(name);
        } else {
          clipPlayer?.stop();
        }
      }
    });
    async function mountUrl(url) {
      const seq = ++loadSeq;
      loading = true;
      try {
        let nextRig = rigCache.get(url);
        if (!nextRig) {
          nextRig = await loadRig(url);
          rigCache.set(url, nextRig);
        }
        if (seq !== loadSeq || url !== currentBaseUrl) return;
        rig = nextRig;
        let nextPlayer = clipCache.get(url);
        if (!nextPlayer) {
          nextPlayer = createClipPlayer(url, rig.manifest);
          clipCache.set(url, nextPlayer);
        }
        clipPlayer = nextPlayer;
        Object.assign(bounds, rig.manifest.gazeBounds);
        controller.setPersona(rig.manifest.persona === 'dark' ? 'dark' : 'default');
        measure();
        try { attach(false); } catch { attach(true); }
        if (!observer) {
          observer = new ResizeObserver(() => {
            measure();
            lastDraw = -Infinity;
            controller.redraw();
          });
          observer.observe(stack);
        }
        lastDraw = -Infinity;
      } catch {
        if (seq === loadSeq) fail();
        return;
      } finally {
        if (seq === loadSeq) loading = false;
      }
      controller.setVisible(visible);
      controller.setActive(active);
      if (pendingMotion && active && visible && !reduced && currentMood !== 'sleepy') {
        const queued = pendingMotion;
        pendingMotion = null;
        controller.playMotion(queued);
      } else {
        pendingMotion = null;
      }
      if (active && visible) controller.redraw();
    }
    async function sync() {
      if (failed) return;
      if (!rig && active && visible && !loading) {
        await mountUrl(currentBaseUrl);
        return;
      }
      if (!rig) return;
      if (!active || !visible) {
        pendingMotion = null;
        clipPlayer?.stop();
      }
      controller.setVisible(visible);
      controller.setActive(active);
    }
    function setBaseUrl(nextUrl) {
      if (!nextUrl || nextUrl === currentBaseUrl) return;
      currentBaseUrl = nextUrl;
      failed = false;
      pendingMotion = null;
      clipPlayer?.stop();
      if (active && visible) {
        mountUrl(nextUrl);
      } else {
        rig = null;
        clipPlayer = null;
        detach();
      }
    }
    function setReducedMotion(value) {
      reduced = value;
      if (reduced) {
        pendingMotion = null;
        clipPlayer?.stop();
      }
      controller.setReducedMotion(value);
    }
    media?.addEventListener?.('change', event => setReducedMotion(event.matches));
    const taps = {head_bonnet: 'nod', face_cheek: 'shy_blush', collar_pendant: 'pendant_tap', torso_cape: 'cape_flutter'};
    const darkTaps = {head_bonnet: 'cold_stare', face_cheek: 'cold_avert', collar_pendant: 'pendant_tap', torso_cape: 'cape_flutter'};
    return {...controller, setReducedMotion, setBaseUrl,
      setMood(v) {
        currentMood = v;
        if (v === 'sleepy') {
          pendingMotion = null;
          clipPlayer?.stop();
        }
        controller.setMood(v);
      },
      setActive(v) { active = v; sync(); },
      setVisible(v) { visible = v; sync(); },
      setPointer(x, y) {
        if (!rig || reduced) return;
        const r = stack.getBoundingClientRect();
        if (r.width && r.height) controller.setPointer(((x-r.left)/r.width*2-1)*bounds.maxOffsetX,
          ((y-r.top)/r.height*2-1)*bounds.maxOffsetY);
      },
      handleTap(x, y) {
        if (!rig || !active || !visible) return null;
        const zone = hitTestTapZone(x, y, stack.getBoundingClientRect(), rig.manifest.tapZones);
        if (zone) {
          const map = rig.manifest.persona === 'dark' ? darkTaps : taps;
          controller.playMotion(map[zone]);
        }
        return zone;
      }
    };
  }
  return {create, createController, hitTestTapZone, clampGaze, computeBlinkWeights, computeClipWeight, stepSpring, isPausePunctuation};
});
