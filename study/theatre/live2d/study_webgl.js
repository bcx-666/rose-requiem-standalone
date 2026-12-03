import { StudyDeformer } from "./study_deformer.js";
import {
  meshVertex, meshFragment, screenVertex, screenFragment, particleVertex, particleFragment
} from "./study_shaders.js";

const WIDTH = 1920;
const HEIGHT = 1080;
const IDENTITY_TOLERANCE = 1e-9;
const DEFAULT_RIG = new URL("../rig/", import.meta.url);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smoothstep = (low, high, value) => {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};

export function framingRect(framing) {
  const zoom = Math.max(1, framing?.zoom ?? 1);
  const width = WIDTH / zoom;
  const height = HEIGHT / zoom;
  const [x, y] = framing?.focus_xy ?? [WIDTH / 2, HEIGHT / 2];
  return [clamp(x - width / 2, 0, WIDTH - width), clamp(y - height / 2, 0, HEIGHT - height), width, height];
}

async function imageBitmap(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`无法载入 ${url.pathname}（${response.status}）`);
  return createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
    imageOrientation: "none"
  });
}

function makeProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      throw new Error(error);
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(error);
  }
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

function seededFraction(index) {
  const value = Math.sin(129.7 + index * 217.13) * 9173.17;
  return value - Math.floor(value);
}

const motes = Array.from({ length: 48 }, (_, i) => ({
  warm: i < 30,
  x: seededFraction(5 * i),
  y: seededFraction(5 * i + 1),
  speed: seededFraction(5 * i + 2),
  phase: seededFraction(5 * i + 3),
  size: seededFraction(5 * i + 4)
}));

export class StudyWebGL {
  static async create(canvas, model, rigBaseURL = DEFAULT_RIG) {
    const renderer = new StudyWebGL(canvas, model);
    try {
      await renderer.load(new URL(rigBaseURL, document.baseURI));
      return renderer;
    } catch (error) {
      renderer.dispose();
      throw error;
    }
  }

  constructor(canvas, model) {
    this.canvas = canvas;
    this.model = model;
    this.gl = canvas.getContext("webgl2", {
      alpha: false, antialias: false, depth: false, stencil: false
    });
    if (!this.gl) throw new Error("此浏览器未能开启 WebGL2，请启用硬件加速后刷新。");
    this.resources = [];
    this.deformer = new StudyDeformer(model);
  }

  own(kind, resource) {
    this.resources.push([kind, resource]);
    return resource;
  }

  bindTexture(unit, texture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  makeTexture(filter) {
    const gl = this.gl;
    const texture = this.own("Texture", gl.createTexture());
    this.bindTexture(0, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  makeTarget(internalFormat, filter) {
    const gl = this.gl;
    const texture = this.makeTexture(filter);
    gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, WIDTH, HEIGHT);
    const fbo = this.own("Framebuffer", gl.createFramebuffer());
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error("无法分配书房的离屏渲染缓冲区。");
    }
    return { texture, fbo };
  }

  async loadTexture(url, dimensions = null) {
    const bitmap = await imageBitmap(url);
    const gl = this.gl;
    try {
      if (dimensions && (bitmap.width !== dimensions[0] || bitmap.height !== dimensions[1])) {
        throw new Error(`图层尺寸与模型不符（${url.pathname}）`);
      }
      const texture = this.makeTexture(gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      return texture;
    } finally {
      bitmap.close();
    }
  }

  async loadRatio(root) {
    const gl = this.gl;
    const staging = gl.createFramebuffer();
    const source = gl.createTexture();
    const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
    const data = new Float32Array(pixels.length);
    try {
      for (const [name, factor] of [["lamp_ratio_hi.png", 256], ["lamp_ratio_lo.png", 1]]) {
        const bitmap = await imageBitmap(new URL(`lighting/${name}`, root));
        try {
          if (bitmap.width !== WIDTH || bitmap.height !== HEIGHT) throw new Error(`灯光图尺寸与模型不符（${name}）`);
          this.bindTexture(0, source);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        } finally {
          bitmap.close();
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, staging);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, source, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          throw new Error("无法读取灯光比值的原始通道。");
        }
        gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        for (let i = 0; i < pixels.length; i += 4) {
          for (let channel = 0; channel < 3; channel++) data[i + channel] += pixels[i + channel] * factor;
        }
      }
    } finally {
      gl.deleteFramebuffer(staging);
      gl.deleteTexture(source);
    }
    // Every encoded integer remains exact until this one conversion.
    for (let i = 0; i < data.length; i += 4) {
      for (let channel = 0; channel < 3; channel++) data[i + channel] *= 4 / 65535;
      data[i + 3] = 1;
    }
    const filter = this.floatLinear ? gl.LINEAR : gl.NEAREST;
    this.lampRatio = this.makeTexture(filter);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, WIDTH, HEIGHT, 0, gl.RGBA, gl.FLOAT, data);
  }

  async loadClip(root, name) {
    const url = new URL('../clips/' + name + '/clip.json', root);
    const response = await fetch(url);
    if (!response.ok) return null;
    const { bbox, columns, rows, frames, sheets } = await response.json();
    const width = bbox[2] - bbox[0], height = bbox[3] - bbox[1];
    const textures = await Promise.all(sheets.map(name =>
      this.loadTexture(new URL(name, url), [width * columns, height * rows])));
    return { columns, rows, frames, width, height, textures,
      mesh: { layer: { texture_bbox_xyxy: bbox }, stationary: true, opacity: 1 } };
  }

  buildLayer(layer, texture) {
    const gl = this.gl;
    const vao = this.own("VertexArray", gl.createVertexArray());
    gl.bindVertexArray(vao);
    const rest = new Float64Array(layer.vertices.flat());
    const posed = new Float64Array(rest);
    const positions = new Float32Array(rest);
    const posedBuffer = this.own("Buffer", gl.createBuffer());
    for (const [location, buffer, usage] of [
      [0, posedBuffer, gl.DYNAMIC_DRAW], [1, this.own("Buffer", gl.createBuffer()), gl.STATIC_DRAW]
    ]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, positions, usage);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    }
    const indices = new Uint16Array(layer.triangles.flat());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.own("Buffer", gl.createBuffer()));
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    return {
      layer, rest, posed, positions, posedBuffer, vao, count: indices.length, texture,
      fixed: layer.deform_mode === "fixed" && !layer.spring_chain
    };
  }

  async load(root) {
    const gl = this.gl;
    if (this.model.canvas_size[0] !== WIDTH || this.model.canvas_size[1] !== HEIGHT) {
      throw new Error("书房模型必须使用 1920×1080 坐标。");
    }
    this.floatLinear = Boolean(gl.getExtension("OES_texture_float_linear"));
    gl.disable(gl.DITHER);
    gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const lookup = new Map(this.model.layers.map(layer => [layer.id, layer]));
    const textures = await Promise.all(this.model.draw_order.map(async id => {
      const layer = lookup.get(id);
      const [left, top, right, bottom] = layer.texture_bbox_xyxy;
      return this.loadTexture(new URL(layer.texture, root), [right - left, bottom - top]);
    }));
    await this.loadRatio(root);
    this.clips = {};
    for (const name of ['rose', 'pen_down']) {
      const clip = await this.loadClip(root, name);
      if (clip) this.clips[name] = clip;
    }

    this.layers = this.model.draw_order.map((id, i) => this.buildLayer(lookup.get(id), textures[i]));
    this.masks = new Map(this.layers.filter(mesh => mesh.layer.is_mask).map(mesh =>
      [mesh.layer.id, { mesh, target: this.makeTarget(gl.R8, gl.NEAREST) }]
    ));
    this.scene = this.makeTarget(gl.RGBA8, gl.LINEAR);
    this.screenVAO = this.own("VertexArray", gl.createVertexArray());

    this.meshShader = makeProgram(gl, meshVertex, meshFragment);
    this.screenShader = makeProgram(gl, screenVertex, screenFragment);
    this.particleShader = makeProgram(gl, particleVertex, particleFragment);
    for (const shader of [this.meshShader, this.screenShader, this.particleShader]) this.own("Program", shader.program);

    gl.useProgram(this.meshShader.program);
    const uniforms = this.meshShader.uniforms;
    gl.uniform2f(uniforms.resolution, WIDTH, HEIGHT);
    gl.uniform1i(uniforms.art, 0);
    gl.uniform1i(uniforms.clipMask, 1);
    gl.uniform1i(uniforms.lampRatio, 2);
    gl.uniform1i(uniforms.floatLinear, this.floatLinear);

    gl.useProgram(this.screenShader.program);
    gl.uniform1i(this.screenShader.uniforms.scene, 0);
    gl.uniform2f(this.screenShader.uniforms.resolution, WIDTH, HEIGHT);

    this.particleVAO = this.own("VertexArray", gl.createVertexArray());
    this.particleBuffer = this.own("Buffer", gl.createBuffer());
    this.particleData = new Float32Array((motes.length + 7) * 8);
    gl.bindVertexArray(this.particleVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.particleData.byteLength, gl.DYNAMIC_DRAW);
    for (const [location, size, offset] of [[0, 3, 0], [1, 4, 12], [2, 1, 28]]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 32, offset);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }

  prepare(mesh, params, physics, casebookReach = 0) {
    mesh.opacity = this.deformer.opacity(mesh.layer, params);
    mesh.stationary = mesh.fixed;
    if (mesh.fixed) return;

    this.deformer.vertices(mesh.layer, params, physics, mesh.posed, casebookReach);
    mesh.stationary = mesh.posed.every((value, i) => Math.abs(value - mesh.rest[i]) <= IDENTITY_TOLERANCE);
    if (!mesh.stationary) {
      const gl = this.gl;
      mesh.positions.set(mesh.posed);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posedBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.positions);
    }
  }

  draw(mesh, mode) {
    const gl = this.gl;
    const u = this.meshShader.uniforms;
    const clip = this.masks.get(mesh.layer.clip_to)?.target.texture;
    gl.uniform4fv(u.crop, mesh.layer.texture_bbox_xyxy);
    gl.uniform1i(u.stationary, mesh.stationary);
    gl.uniform1i(u.mode, mode);
    gl.uniform1i(u.clipped, Boolean(clip));
    gl.uniform1f(u.opacity8, Math.floor(clamp(mesh.opacity, 0, 1) * 255 + 0.5));
    this.bindTexture(0, mesh.texture);
    this.bindTexture(1, clip ?? mesh.texture);
    if (mesh.stationary) {
      gl.bindVertexArray(this.screenVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else {
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  clear(target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  drawClip(name, progress, opacity = smoothstep(0, 0.06, progress)) {
    const clip = this.clips?.[name];
    if (!clip) return;
    const { mesh, columns, rows, frames, width, height, textures } = clip;
    const index = Math.round(progress * (frames - 1));
    const slot = index % (columns * rows);
    mesh.texture = textures[Math.floor(index / (columns * rows))];
    // Ease the handover from the breathing rig before her fingertips leave the page.
    mesh.opacity = opacity;
    const origin = this.meshShader.uniforms.atlasOrigin;
    this.gl.uniform2i(origin, (slot % columns) * width, Math.floor(slot / columns) * height);
    this.draw(mesh, 0);
    this.gl.uniform2i(origin, 0, 0);
  }

  beginLayers(params, physics, { diagnostics = false, mirrorScan = 0, casebookReach = 0 } = {}) {
    const gl = this.gl;
    gl.useProgram(this.meshShader.program);
    gl.viewport(0, 0, WIDTH, HEIGHT);
    this.bindTexture(2, this.lampRatio);
    gl.uniform1f(this.meshShader.uniforms.lamp, params.LampIntensity);
    gl.disable(gl.BLEND);
    for (const { mesh, target } of this.masks.values()) {
      this.prepare(mesh, params, physics);
      this.clear(target);
      this.draw(mesh, 1);
    }
    if (diagnostics) return;
    for (const mesh of this.layers) {
      if (mesh.layer.is_mask) continue;
      const layerParams = mirrorScan && mesh.layer.deform_mode === "mirror_reflection"
        ? { ...params, ParallaxX: params.ParallaxX + mirrorScan } : params;
      if (this.deformer.opacity(mesh.layer, layerParams) > 0) this.prepare(mesh, layerParams, physics, casebookReach);
      else mesh.opacity = 0;
    }
  }

  render(overrides = {}, physics = null, options = {}) {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    const params = this.deformer.params(overrides);
    this.beginLayers(params, physics, options);
    this.clear(this.scene);
    gl.enable(gl.BLEND);
    for (const mesh of this.layers) {
      if (mesh.opacity > 0) this.draw(mesh, 0);
      if (options.casebookReach > 0 && mesh.layer.id === 'arm_left_resting') {
        this.drawClip('casebook', options.casebookReach);
      }
    }
    if (options.watchSlide > 0) this.drawClip('watch_slide', options.watchSlide);
    if (options.watchReach > 0) this.drawClip('watch', options.watchReach);
    if (options.penDown > 0) this.drawClip('pen_down', options.penDown);
    if (options.roseReach > 0) this.drawClip('rose', options.roseReach);
    this.present(options, params.LampIntensity);
  }

  present(options, lamp) {
    const gl = this.gl;
    const [maxWidth, maxHeight] = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const box = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = clamp(Math.round((box.width || WIDTH) * dpr), 1, maxWidth);
    const height = clamp(Math.round((box.height || HEIGHT) * dpr), 1, maxHeight);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const frame = framingRect(options.framing);
    const u = this.screenShader.uniforms;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.screenVAO);
    gl.useProgram(this.screenShader.program);
    gl.uniform4fv(u.framing, frame);
    gl.uniform1f(u.lightning, clamp(options.lightning ?? 0, 0, 1));
    this.bindTexture(0, this.scene.texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (options.dust || Number.isFinite(options.petals)) {
      this.drawParticles(frame, options, lamp);
    }
  }

  drawParticles(frame, { dust, petals, time = 0 }, lamp) {
    const gl = this.gl;
    let count = 0;
    if (dust) {
      for (const { warm, x, y, speed, phase, size } of motes) {
        const drift = (y + time * (0.012 + speed * 0.015)) % 1;
        const px = (warm ? 1490 : 90) + x * (warm ? 390 : 340) + Math.sin(time * 0.63 + phase * 7) * 14;
        const py = (warm ? 350 : 110) + drift * (warm ? 615 : 595);
        const fade = Math.sin(Math.PI * drift) * (0.25 + 0.29 * Math.sin(phase * 7 + time) ** 2);
        const color = warm ? [1, 0.76, 0.45, fade * lamp] : [0.69, 0.74, 0.95, fade * 0.65];
        this.particleData.set([px, py, 2 + 5 * size, ...color, -1], count++ * 8);
      }
    }
    if (Number.isFinite(petals) && petals >= 0 && petals < 5) {
      for (let i = 0; i < 7; i++) {
        const age = petals - i * 0.18;
        if (age < 0 || age > 3.8) continue;
        const px = 532 + i * 13 + age * (34 + i * 5) + 24 * Math.sin(age * 1.9 + i);
        const py = 292 + i * 4 + age * (39 + i * 8) + 8 * age * age;
        const alpha = Math.min(age * 4, 1, (3.8 - age) * 1.4) * 0.68;
        this.particleData.set([px, py, 11 + i * 1.2, 0.61, 0.11, 0.2, alpha, age * 2.2 + i], count++ * 8);
      }
    }
    if (!count) return;
    gl.enable(gl.BLEND);
    gl.useProgram(this.particleShader.program);
    const u = this.particleShader.uniforms;
    gl.uniform4fv(u.framing, frame);
    gl.uniform1f(u.scale, this.canvas.width / frame[2]);
    gl.bindVertexArray(this.particleVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleData, 0, count * 8);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
  }

  capture() {
    const gl = this.gl;
    const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo);
    gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.captureCanvas ??= document.createElement("canvas");
    const canvas = this.captureCanvas;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext("2d");
    const data = context.createImageData(WIDTH, HEIGHT);
    const rowSize = WIDTH * 4;
    for (let row = 0; row < HEIGHT; row++) {
      const start = (HEIGHT - 1 - row) * rowSize;
      data.data.set(pixels.subarray(start, start + rowSize), row * rowSize);
    }
    context.putImageData(data, 0, 0);
    return canvas.toDataURL("image/png");
  }

  measureClipping(overrides = {}, physics = null) {
    const gl = this.gl;
    this.diagnostics ??= this.makeTarget(gl.RGBA8, gl.NEAREST);
    const params = this.deformer.params(overrides);
    this.beginLayers(params, physics, { diagnostics: true });
    const results = {};
    for (const mesh of this.layers) {
      if (!mesh.layer.clip_to) continue;
      this.prepare(mesh, params, physics);
      this.clear(this.diagnostics);
      this.draw(mesh, 2);

      let [left, top, right, bottom] = mesh.layer.texture_bbox_xyxy;
      if (!mesh.stationary) {
        left = WIDTH;
        top = HEIGHT;
        right = 0;
        bottom = 0;
        for (let i = 0; i < mesh.posed.length; i += 2) {
          left = Math.min(left, Math.floor(mesh.posed[i]));
          top = Math.min(top, Math.floor(mesh.posed[i + 1]));
          right = Math.max(right, Math.ceil(mesh.posed[i]));
          bottom = Math.max(bottom, Math.ceil(mesh.posed[i + 1]));
        }
      }
      const [x, y] = [Math.max(0, left), Math.max(0, top)];
      const [width, height] = [Math.min(WIDTH, right) - x, Math.min(HEIGHT, bottom) - y];
      const counts = {
        unmasked_outside_pixels: 0, effective_outside_pixels: 0,
        mask_alpha_exceedance_pixels: 0, visible_pixels: 0
      };
      if (width > 0 && height > 0) {
        const pixels = new Uint8Array(width * height * 4);
        gl.readPixels(x, HEIGHT - y - height, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        for (let i = 0; i < pixels.length; i += 4) {
          const [raw, mask, effective] = pixels.subarray(i, i + 3);
          if (raw > 0 && mask === 0) counts.unmasked_outside_pixels++;
          if (effective > 0 && mask === 0) counts.effective_outside_pixels++;
          if (effective > mask) counts.mask_alpha_exceedance_pixels++;
          if (effective > 0) counts.visible_pixels++;
        }
      }
      results[mesh.layer.id] = counts;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return results;
  }

  dispose() {
    for (const [kind, resource] of this.resources) this.gl[`delete${kind}`](resource);
    this.resources.length = 0;
  }
}
