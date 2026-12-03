import { StudyPhysics, breathPhase } from './study_physics.js';
import { framingRect } from './study_webgl.js';

const HANDS = { label_cn: '执笔与怀表', zoom: 1.54, focus_xy: [1120, 828] };
const UNFRAMED = { zoom: 1, focus_xy: [960, 540] };
const WATCH_REACH_START = 0.48;
const WATCH_PUSH_START = 1.32;
const WATCH_END = 2.14;
export const DEFAULT_FLAGS = { tracking: true, autonomy: true, dust: true, hotspots: true };
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const mix = (from, to, weight) => from + (to - from) * weight;
const ease = value => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const approach = (value, target, dt, rate) => mix(value, target, 1 - Math.exp(-rate * dt));
const impulse = (age, attack, duration) => ease(age / attack) * (1 - ease((age - attack) / (duration - attack)));
const asFrame = ([x, y, width, height]) => ({ zoom: 1920 / width, focus_xy: [x + width / 2, y + height / 2] });

function containsPolygon(polygon, x, y) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const [ax, ay] = polygon[previous];
    const [bx, by] = polygon[index];
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(cross) < 1e-7 && x >= Math.min(ax, bx) && x <= Math.max(ax, bx) &&
        y >= Math.min(ay, by) && y <= Math.max(ay, by)) return true;
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export class StudyDirector extends EventTarget {
  constructor(model, interaction) {
    super();
    this.model = model;
    this.interaction = interaction;
    this.defaults = Object.fromEntries(Object.entries(model.parameters).map(([name, def]) => [name, def.default]));
    this.framings = { ...interaction.camera_framings, hands: HANDS };
    this.hotspots = interaction.hotspots.map(zone => ({
      ...zone,
      hint_cn: zone.action === 'mirror_glimpse' ? '点击试探镜面' : zone.hint_cn,
      polygon: model.landmarks.props[zone.use_landmark_polygon]?.polygon_xy ?? null,
    }));
    this.flags = { ...DEFAULT_FLAGS };
    this.physics = new StudyPhysics(model);
    this.reset();
  }

  notify() {
    this.dispatchEvent(new Event('change'));
  }

  reset() {
    this.params = { ...this.defaults };
    this.time = 0;
    this.mood = 'neutral';
    this.moodPose = { ...this.defaults };
    this.writing = false;
    this.writingBlend = 0;
    this.writeClock = 0;
    this.casebookPrimed = false;
    this.coverStarted = null;
    this.coverSpoken = false;
    this.coverProgress = 0;
    this.handKind = null;
    this.handTarget = null;
    this.handTime = 0;
    this.flowerHovered = false;
    this.roseQuestion = false;
    this.watchSpoken = false;
    this.watchTremorAt = -Infinity;
    this.lift = 0;
    this.lampIndex = 0;
    this.lamp = { from: 1, to: 1, start: -1 };
    this.framing = 'full';
    this.frame = UNFRAMED;
    this.camera = { from: framingRect(UNFRAMED), to: framingRect(UNFRAMED), start: -1 };
    this.pointer = { x: 0, y: 0, active: false, moved: -1 };
    this.motion = [0, 0];
    this.trackEyes = [0, 0];
    this.trackHead = [0, 0];
    this.blinkAt = this.nextBlink();
    this.doubleBlink = false;
    this.monologue = -1;
    this.line = '';
    this.lineUntil = -1;
    this.lastHotspot = null;
    this.gesture = null;
    this.gustAt = -Infinity;
    this.thunderAt = -Infinity;
    this.wipeAt = -Infinity;
    this.locks = new Map();
    this.lineCounters = new Map();
    this.physics.reset();
    this.effects = { dust: this.flags.dust, lightning: 0, petals: null, time: this.time };
    this.notify();
  }

  nextBlink() {
    return this.time + 3.2 + Math.random() * 3;
  }

  onFlower(x, y, expanded = false) {
    const scale = expanded ? 1.55 : 1;
    return [[1153, 158, 55, 52], [829, 222, 38, 48]].some(([cx, cy, rx, ry]) =>
      ((x - cx) / (rx * scale)) ** 2 + ((y - cy) / (ry * scale)) ** 2 <= 1);
  }

  hitTest(x, y) {
    if (this.onFlower(x, y)) return this.zone('head_ornament');
    const slide = this.handKind === 'watch' ? ease((this.handTime - WATCH_PUSH_START) / (WATCH_END - WATCH_PUSH_START)) : 0;
    return this.hotspots.find(zone => {
      if (zone.id === 'watch' && slide > 0) {
        // The dial follows the hand. The links nearest the far end move progressively less.
        const follow = clamp((1704 - x) / (178 + 26 * slide), 0, 1);
        const u = x + 26 * slide * follow;
        const squeeze = u < 1534 ? 1 : 1 - 0.24 * slide * (1 - follow);
        const v = 900 + (y - 900 - 76 * slide * follow) / squeeze;
        return containsPolygon(zone.polygon, u, v);
      }
      if (zone.polygon) return containsPolygon(zone.polygon, x, y);
      const [left, top, right, bottom] = zone.bbox_xyxy;
      return x >= left && x <= right && y >= top && y <= bottom;
    }) ?? null;
  }

  fromViewport(x, y, width, height) {
    const [left, top, visibleWidth, visibleHeight] = framingRect(this.frame);
    return [left + x * visibleWidth / width, top + y * visibleHeight / height];
  }

  toViewport(x, y, width, height) {
    const [left, top, visibleWidth, visibleHeight] = framingRect(this.frame);
    return [(x - left) * width / visibleWidth, (y - top) * height / visibleHeight];
  }

  movePointer(x, y) {
    const nextX = clamp(x, -1, 1);
    const nextY = clamp(y, -1, 1);
    if (this.pointer.active) {
      this.motion[0] = clamp(this.motion[0] + (nextX - this.pointer.x) * 0.52, -0.44, 0.44);
      this.motion[1] = clamp(this.motion[1] + (nextY - this.pointer.y) * 0.35, -0.35, 0.35);
    }
    this.pointer = { x: nextX, y: nextY, active: true, moved: this.time };
  }

  setFlowerHover(inside) {
    if (inside === this.flowerHovered) return;
    this.flowerHovered = inside;
    if (inside) this.startHand('rose');
    else this.releaseFlower();
  }

  releaseFlower() {
    if (this.handTarget !== 'rose') return;
    this.roseQuestion = this.handKind === 'rose' && this.handTime >= 0.23;
    this.handTarget = null;
  }

  startHand(kind) {
    this.coverStarted = null;
    this.casebookPrimed = false;
    this.gesture = null;
    this.writing = false;
    this.mood = 'neutral';
    this.line = '';
    this.roseQuestion = false;
    this.watchSpoken = false;
    if (kind === 'watch') this.watchTremorAt = this.time;
    this.handTarget = kind;
    this.notify();
  }

  cancelHand() {
    this.handTarget = null;
    this.roseQuestion = false;
  }

  leavePointer() {
    this.setFlowerHover(false);
    this.pointer.active = false;
  }

  say(line) {
    this.line = line;
    this.lineUntil = this.time + clamp([...line].length * 0.18, 5, 13);
  }

  dismiss() {
    this.line = '';
    this.notify();
  }

  setFlag(name, value) {
    if (!(name in this.flags)) return;
    this.flags[name] = Boolean(value);
    if (name === 'autonomy' && value) this.blinkAt = this.nextBlink();
    this.notify();
  }

  setMood(mood) {
    if (!(mood in this.model.moods)) return;
    this.coverStarted = null;
    this.cancelHand();
    this.mood = mood;
    this.notify();
  }

  setLampImmediate(value) {
    if (!Number.isFinite(value)) return;
    const to = clamp(value, 0, 1);
    this.locks.delete('LampIntensity');
    this.lamp = { from: to, to, start: -1 };
    this.params.LampIntensity = to;
    this.moodPose.LampIntensity = to;
    const presetIndex = this.interaction.lamp_presets.findIndex(item => item.intensity === to);
    if (presetIndex >= 0) this.lampIndex = presetIndex;
    this.notify();
  }

  snapToAnchor(lampValue = null) {
    this.cancelHand();
    this.coverStarted = null;
    this.coverProgress = 0;
    this.casebookPrimed = false;
    this.writing = false;
    this.writingBlend = 0;
    this.gesture = null;
    this.mood = 'neutral';
    this.framing = 'full';
    this.frame = UNFRAMED;
    this.camera = { from: framingRect(UNFRAMED), to: framingRect(UNFRAMED), start: -1 };
    this.trackEyes = [0, 0];
    this.trackHead = [0, 0];
    this.motion = [0, 0];
    this.pointer.active = false;
    for (const name of Object.keys(this.defaults)) {
      this.moodPose[name] = this.defaults[name];
      this.params[name] = this.defaults[name];
    }
    if (lampValue !== null) {
      this.setLampImmediate(lampValue);
    } else {
      const currentLamp = this.lamp.to;
      this.lamp = { from: currentLamp, to: currentLamp, start: -1 };
      this.params.LampIntensity = currentLamp;
    }
    this.physics.reset();
    this.notify();
  }

  setLamp(value, speak = false) {
    if (!Number.isFinite(value)) return;
    const to = clamp(value, 0, 1);
    this.locks.delete('LampIntensity');
    this.lamp = { from: this.params.LampIntensity, to, start: this.time };
    const presetIndex = this.interaction.lamp_presets.findIndex(item => item.intensity === to);
    if (presetIndex >= 0) {
      this.lampIndex = presetIndex;
      if (speak) this.say(this.interaction.lamp_presets[presetIndex].line);
    }
    this.notify();
  }

  cycleLamp() {
    const presets = this.interaction.lamp_presets;
    this.setLamp(presets[(this.lampIndex + 1) % presets.length].intensity, true);
    this.react(this.zone('lamp'), 1.45);
    this.notify();
  }

  setWriting(writing, speak = false) {
    this.cancelHand();
    this.casebookPrimed = false;
    this.coverStarted = null;
    this.gesture = null;
    const next = Boolean(writing);
    this.writing = next;
    this.mood = next ? 'recording' : 'neutral';
    if (speak) {
      const notebook = this.zone('notebook');
      this.say(next ? notebook.line_write : notebook.line_pause);
    }
    this.notify();
  }

  touchCasebook() {
    if (!this.casebookPrimed) {
      this.setWriting(!this.writing, true);
      this.casebookPrimed = true;
      return;
    }
    this.casebookPrimed = false;
    this.writing = false;
    this.gesture = null;
    this.mood = 'questioning';
    this.coverStarted = this.time;
    this.coverSpoken = false;
    this.line = '';
    this.notify();
  }

  setFraming(name) {
    const next = this.framings[name];
    if (!next || this.framing === name) return;
    this.framing = name;
    this.camera = { from: framingRect(this.frame), to: framingRect(next), start: this.time };
    this.notify();
  }

  setParam(name, value) {
    const def = this.model.parameters[name];
    if (!def) return;
    if (value === null) {
      this.locks.delete(name);
    } else if (Number.isFinite(value)) {
      this.locks.set(name, clamp(value, def.min, def.max));
    }
    this.notify();
  }

  unlockAll() {
    this.locks.clear();
    this.notify();
  }

  zone(id) {
    return this.hotspots.find(zone => zone.id === id);
  }

  react(zone, duration, mood = null, kind = '') {
    this.cancelHand();
    this.coverStarted = null;
    this.gesture = { gaze: zone.gaze_xy, start: this.time, duration, mood, kind };
  }

  advanceMonologue() {
    const lines = this.interaction.monologue_lines;
    this.monologue = (this.monologue + 1) % lines.length;
    const line = lines[this.monologue];
    this.writing = line.writing;
    this.mood = line.mood;
    this.react(line, 3.5);
    this.say(line.text);
    this.notify();
  }

  triggerWatch() {
    if (this.handTarget === 'watch') {
      this.cancelHand();
      this.line = '';
      this.notify();
    } else {
      this.startHand('watch');
    }
  }

  triggerWind() {
    const zone = this.zone('roses');
    this.gustAt = this.time;
    this.react(zone, 2.1);
    this.say(this.pickLine(zone));
    this.notify();
  }

  triggerLightning() {
    this.cancelHand();
    this.coverStarted = null;
    this.thunderAt = this.time;
    this.gesture = { gaze: [-0.72, -0.19], start: this.time, duration: 1.7, mood: 'startled', kind: '' };
    this.notify();
  }

  pickLine(zone) {
    const index = this.lineCounters.get(zone.id) ?? 0;
    this.lineCounters.set(zone.id, index + 1);
    return zone.lines[index % zone.lines.length];
  }

  activate(id) {
    const zone = this.zone(id);
    if (!zone) return;
    this.lastHotspot = id;
    switch (zone.action) {
      case 'cycle_lamp': this.cycleLamp(); return;
      case 'watch_anomaly': this.triggerWatch(); return;
      case 'touch_casebook': this.touchCasebook(); return;
      case 'wind_roses': this.triggerWind(); return;
      case 'mirror_glimpse': this.react(zone, 2.5, null, 'mirror'); break;
      case 'dip_ink': this.react(zone, 2.15, 'recording', 'ink'); break;
      case 'inspect_drafts': this.react(zone, 2.5, 'questioning'); break;
      case 'touch_head':
        this.react(zone, 2.3, 'questioning');
        this.wipeAt = this.time;
        break;
      case 'touch_face': this.react(zone, 2.3, 'polite_smile'); break;
      case 'touch_brooch':
        this.react(zone, 2.35, 'questioning');
        this.wipeAt = this.time;
        break;
    }
    this.say(this.pickLine(zone));
    this.notify();
  }

  blink() {
    const age = this.time - this.blinkAt;
    if (age < 0) return 1;
    if (age < 0.19) return 1 - impulse(age, 0.065, 0.19);
    if (!this.doubleBlink && Math.random() < 0.13) {
      this.doubleBlink = true;
      this.blinkAt = this.time + 0.16;
    } else {
      this.doubleBlink = false;
      this.blinkAt = this.nextBlink();
    }
    return 1;
  }

  updateHand(dt) {
    if (!this.handKind && this.handTarget && this.coverProgress === 0) this.handKind = this.handTarget;
    const kind = this.handKind;
    if (!kind) return;
    const limit = kind === 'rose' ? 1.02 : WATCH_END;
    this.handTime = clamp(this.handTime + dt * (this.handTarget === kind ? 1 : -1.18), 0, limit);
    if (kind === 'watch' && this.handTime === limit && !this.watchSpoken) {
      this.watchSpoken = true;
      this.say(this.zone('watch').lines[0]);
      this.notify();
    }
    if (this.handTime === 0 && this.handTarget !== kind) {
      this.handKind = null;
      if (this.roseQuestion) {
        this.roseQuestion = false;
        this.react({ gaze_xy: [0, 0] }, 2.2, 'questioning');
        this.say(this.zone('head_ornament').line_release);
      }
      this.notify();
    }
  }

  update(elapsed) {
    const dt = clamp(elapsed, 0, 0.08);
    this.time += dt;
    const t = this.time;
    if (this.line && t >= this.lineUntil) this.dismiss();
    this.updateHand(dt);
    const rose = this.handKind === 'rose' ? this.handTime : 0;
    const watch = this.handKind === 'watch' ? this.handTime : 0;
    // Each atlas is sampled at equal time intervals, including its own easing.
    const roseReach = clamp((rose - 0.16) / 0.86, 0, 1);
    const watchSlide = clamp((watch - WATCH_PUSH_START) / (WATCH_END - WATCH_PUSH_START), 0, 1);
    const penSettle = ease(watch / 0.12);
    const penDown = ease((watch - 0.08) / 0.44);
    const handFocus = Math.max(penDown, ease(rose / 0.18));
    const covering = this.coverStarted !== null && !this.handKind;
    const coverAge = covering ? t - this.coverStarted : 0;
    this.coverProgress = clamp(this.coverProgress + dt * (covering ? 1.28 : -1.6), 0, 1);
    if (covering && !this.coverSpoken && coverAge >= 1.13) {
      this.coverSpoken = true;
      this.say(this.zone('notebook').line_cover);
      this.notify();
    }

    const transition = ease((t - this.camera.start) / 0.56);
    this.frame = asFrame(this.camera.from.map((value, i) => mix(value, this.camera.to[i], transition)));
    const reaction = this.gesture;
    const age = reaction ? t - reaction.start : Infinity;
    const weight = reaction ? impulse(age, 0.23, reaction.duration) : 0;
    const action = weight > 0 ? reaction.kind : '';
    const targetMood = covering && coverAge < 0.54 ? 'recording' :
      weight > 0 && reaction.mood ? reaction.mood : this.mood;
    const preset = this.model.moods[targetMood];
    const activePointer = this.flags.tracking && this.pointer.active;
    const hasIdleGaze = this.flags.autonomy && (!activePointer || t - this.pointer.moved > 3.5);
    const idle = hasIdleGaze ? [Math.sin(t * 0.66) * 0.09, Math.sin(t * 0.39) * 0.055] : [0, 0];

    this.writingBlend = approach(this.writingBlend, Number(this.writing), dt, 6);
    if (this.writing && action !== 'ink') this.writeClock += dt;

    for (let axis = 0; axis < 2; axis++) {
      const cursor = activePointer ? (axis ? this.pointer.y : this.pointer.x) : 0;
      const view = cursor * (1 - 0.94 * this.writingBlend) + idle[axis];
      const goal = covering
        ? mix(axis ? 0.63 : -0.32, 0, ease((coverAge - 0.52) / 0.43))
        : mix(view, reaction?.gaze[axis] ?? 0, weight);
      const gaze = mix(goal, 0, handFocus);
      this.trackEyes[axis] = approach(this.trackEyes[axis], gaze, dt, 16);
      this.trackHead[axis] = approach(this.trackHead[axis], gaze, dt, 4.8);
      this.motion[axis] *= Math.exp(-6 * dt);
    }

    const params = {};
    const moodBlend = 1 - Math.exp(-8 * dt);
    for (const name of Object.keys(this.defaults)) {
      this.moodPose[name] = mix(this.moodPose[name], preset[name] ?? this.defaults[name], moodBlend);
      params[name] = this.moodPose[name];
    }
    params.EyeBallX += this.trackEyes[0] * 0.76;
    params.EyeBallY += this.trackEyes[1] * 0.73;
    params.AngleX += this.trackHead[0] * 9.5;
    params.AngleY -= this.trackHead[1] * 7.6;
    const avoid = impulse(rose, 0.25, 0.92);
    params.AngleZ += this.trackHead[0] * 1.35 - 3.8 * avoid;
    params.AngleX -= 2.5 * avoid;
    params.BodyX += this.trackHead[0] * 1.25;
    params.BodyY -= this.trackHead[1] * 0.65;
    params.BodyZ += this.trackHead[0] * 0.65;
    params.LampIntensity = mix(this.lamp.from, this.lamp.to, ease((t - this.lamp.start) / 0.45));

    const blink = this.flags.autonomy ? this.blink() : 1;
    if (this.flags.autonomy) params.Breath = Math.max(params.Breath, breathPhase(t, this.model));
    const gestureBodyLock = Math.max(ease(rose / 0.14), ease(watch / 0.14), ease(this.coverProgress / 0.14));
    for (const name of ['Breath', 'BodyX', 'BodyY', 'BodyZ']) params[name] *= 1 - gestureBodyLock;
    params.EyeLOpen *= blink;
    params.EyeROpen *= blink;

    const phase = (this.writeClock % 6.4) / 6.4;
    const penReturn = ease((phase - 0.81) / 0.19);
    params.WriteProgress = this.writeClock > 0 ? ease(phase / 0.81) * (1 - penReturn) : params.WriteProgress;
    const tip = impulse(phase, 0.02, 0.074) + impulse(phase - 0.84, 0.035, 0.155);
    const writingLift = Math.max(tip * this.writingBlend, this.moodPose.WriteLift);
    const pauseLift = this.writeClock > 0 ? (1 - this.writingBlend) * 0.72 : 0;
    const actionLift = action === 'ink' ? weight : 0;
    this.lift = approach(this.lift, Math.max(writingLift, pauseLift, actionLift), dt, 13);
    params.WriteLift = this.lift * (1 - penSettle);
    params.WriteProgress *= (1 - penSettle) * (1 - ease(this.coverProgress * 1.6));
    if (action === 'ink') params.WriteProgress *= 1 - weight * 0.75;
    const tremorAge = t - this.watchTremorAt;
    if (this.handKind === 'watch' && this.handTarget === 'watch' && watchSlide === 0 &&
        tremorAge >= 0 && tremorAge < 1.15) {
      const rebound = Math.sin(16 * tremorAge) * Math.exp(-2.8 * tremorAge) *
        ease(tremorAge / 0.055) * (1 - ease((tremorAge - 1) / 0.15));
      params.WatchTremor = rebound;
      params.WatchMinuteOffset = 5.2 * rebound;
    }

    const gustAge = t - this.gustAt;
    const touchAge = t - this.wipeAt;
    const gust = impulse(gustAge, 0.21, 3.4) * (0.44 + 0.22 * Math.sin(gustAge * 5.2));
    const touch = impulse(touchAge, 0.095, 1.1) * 0.26;
    params.Wind = (this.flags.tracking ? this.motion[0] * 0.78 - this.motion[1] * 0.27 : 0) +
      (Number.isFinite(gust) ? gust : 0) + touch;
    const thunderAge = t - this.thunderAt;
    this.effects = {
      dust: this.flags.dust,
      casebookReach: this.coverProgress,
      roseReach, watchSlide, penDown,
      watchReach: (clamp((watch - WATCH_REACH_START) / (WATCH_PUSH_START - WATCH_REACH_START), 0, 1) + watchSlide) / 2,
      mirrorScan: action === 'mirror' ? reaction.gaze[0] * weight : 0,
      petals: gustAge < 4.3 ? gustAge : null,
      lightning: 0.63 * impulse(thunderAge, 0.022, 0.26) + 0.31 * impulse(thunderAge - 0.21, 0.025, 0.30),
      time: t,
    };

    for (const [name, def] of Object.entries(this.model.parameters)) {
      params[name] = clamp(this.locks.get(name) ?? params[name], def.min, def.max);
    }
    this.params = params;
    this.physics.advance(dt, params);
  }

  status() {
    return {
      mood: this.mood,
      writing: this.writing,
      coveringCasebook: this.coverStarted !== null,
      handGesture: this.handTarget,
      lamp: this.params.LampIntensity,
      lampTarget: this.lamp.to,
      framing: this.framing,
      params: { ...this.params },
      locks: Object.fromEntries(this.locks),
      flags: { ...this.flags },
      lastHotspot: this.lastHotspot,
      line: this.line,
      monologue: this.monologue,
      effects: { ...this.effects },
    };
  }
}

