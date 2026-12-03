import {clamp, smooth} from "./study_physics.js";

const RAD = Math.PI / 180;
const HEAD_MODES = new Set(["head", "hair_front", "hair_back", "bonnet"]);
const GAZE_FEATURES = new Set(["iris", "highlight"]);

function band(bounds, value) {
  return smooth(bounds[0], bounds[1], value);
}

function add(a, b) {
  return [a[0] + b[0], a[1] + b[1]];
}

function subtract(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}

function rotateWith(cos, sin, x, y) {
  return [cos * x - sin * y, sin * x + cos * y];
}

function rotation(degrees) {
  const angle = degrees * RAD;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return ([x, y]) => rotateWith(cos, sin, x, y);
}

function around(pivot, rotate, point) {
  return add(rotate(subtract(point, pivot)), pivot);
}

function spline(knots) {
  const slopes = knots.map((_, i) => {
    if (i === 0 || i === knots.length - 1) return 0;
    const [beforeX, beforeY] = knots[i - 1];
    const [afterX, afterY] = knots[i + 1];
    return (afterY - beforeY) / (afterX - beforeX);
  });
  return (x) => {
    if (x <= knots[0][0]) return knots[0][1];
    if (x >= knots.at(-1)[0]) return knots.at(-1)[1];

    let left = 0;
    let right = knots.length - 1;
    while (right - left > 1) {
      const middle = (left + right) >> 1;
      if (x >= knots[middle][0]) left = middle;
      else right = middle;
    }
    const [startX, startY] = knots[left];
    const [endX, endY] = knots[right];
    const span = endX - startX;
    const t = (x - startX) / span;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * startY + (t3 - 2 * t2 + t) * span * slopes[left]
      + (-2 * t3 + 3 * t2) * endY + (t3 - t2) * span * slopes[right];
  };
}

function ellipseDome(x, y, [rx, ry], knee) {
  const q = 1 - (x / rx) ** 2 - (y / ry) ** 2;
  return q >= knee ? Math.sqrt(q) : Math.sqrt(knee) * Math.exp((q - knee) / (2 * knee));
}

function hairlinePin([x, y], {rect_xyxy: [x0, y0, x1, y1], feather_px: feather}) {
  const distance = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(y0 - y, y - y1, 0));
  return 1 - smooth(0, feather, distance);
}

function bodyMotion(config, params) {
  const rotate = rotation(params.BodyZ * config.roll_gain_deg);
  const [pivotX, pivotY] = config.pivot_xy;
  const [gx, gy] = config.translation_gains;
  const shiftX = gx * params.BodyX;
  const shiftY = gy * params.BodyY - config.breath_chest_gain_px * params.Breath;
  const expand = 1 + config.breath_expand_fraction * params.Breath;
  const delta = ([x, y]) => {
    const dx = x - pivotX;
    const dy = y - pivotY;
    const moved = rotate([dx * expand, dy]);
    const fade = 1 - band(config.lower_fade_y, y);
    return [(moved[0] - dx + shiftX) * fade, (moved[1] - dy + shiftY) * fade];
  };
  return {rotate, delta};
}

function headProjector(shell, curves, mode, depthOffset, params) {
  const [gainX, gainY] = shell.angle_gains_xyz;
  const yaw = gainX * params.AngleX * RAD;
  const pitch = gainY * params.AngleY * RAD;
  if (yaw === 0 && pitch === 0) return (point) => point;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const focal = shell.focal_length_px;
  const k = shell.perspective_k;
  const project = (x, y, z) => {
    const rotatedX = cy * x + sy * z;
    const tiltedZ = cy * z - sy * x;
    const rotatedY = cp * y - sp * tiltedZ;
    const rotatedZ = sp * y + cp * tiltedZ;
    const scale = focal / (focal - k * rotatedZ);
    const originalScale = focal / (focal - k * z);
    return [rotatedX * scale - x * originalScale, rotatedY * scale - y * originalScale];
  };

  return (point) => {
    const [x, y] = point;
    const head = ellipseDome(x, y, shell.head_radii_xyz, shell.rim_knee);
    const mid = curves.yx(y);
    const crest = curves.yz(y) * Math.exp(-(((x - mid) / shell.profile_width) ** 2));
    const headDepth = head * shell.head_radii_xyz[2] + crest;
    if (mode === "head") return add(point, project(x, y, headDepth + depthOffset));

    const dome = ellipseDome(x, y, shell.hair_radii_xyz, shell.rim_knee);
    let depth;
    let follow;
    if (mode === "hair_front") {
      const pin = hairlinePin(point, shell.hairline_pin);
      depth = shell.hair_radii_xyz[2] * dome * (1 + shell.front_bulge) + shell.front_gap_px;
      follow = pin + (1 - pin) * shell.front_temple_follow * band(shell.front_temple_y, y);
    } else if (mode === "hair_back") {
      depth = shell.hair_radii_xyz[2] * dome * shell.rear_depth_fraction;
      follow = shell.rear_face_follow * (1 - band(shell.rear_face_x, Math.abs(x)));
      follow *= band(shell.rear_face_y, y);
    } else {
      const [domeDepth, middleDepth] = shell.bonnet_depth_coefficients;
      depth = domeDepth * dome + middleDepth * (1 - band(shell.bonnet_depth_x, Math.abs(x)));
      follow = shell.bonnet_side_follow * band(shell.bonnet_side_y, y);
    }
    const [dx, dy] = project(x, y, depth + depthOffset);
    const [hx, hy] = project(x, y, headDepth);
    const collar = mode === "hair_back" ? 1 - band(shell.rear_collar_y, y) : 1;
    return [x + (dx + (hx - dx) * follow) * collar, y + (dy + (hy - dy) * follow) * collar];
  };
}

function eyeMotion(controls, eye, side, feature, params) {
  if (feature === "closed") return (point) => point;
  const opening = params["Eye" + side.toUpperCase() + "Open"];
  const {EyeBallX: gazeX, EyeBallY: gazeY, IrisShrink: shrink} = params;
  if (opening === 1 && gazeX === 0 && gazeY === 0 && shrink === 0) return (point) => point;

  const gaze = GAZE_FEATURES.has(feature);
  const center = eye.center;
  const irisScale = 1 - controls.iris_shrink_fraction * shrink;
  const gain = feature === "iris" ? 1 : controls.highlight_gaze_gain;
  const dx = gain * gazeX * eye.range[0];
  const dy = gain * gazeY * eye.range[1];
  const opened = smooth(0, 1, opening);
  const scale = controls.blink_min_scale + (1 - controls.blink_min_scale) * opened;
  const [up, down] = controls.lid_gaze_range_px;
  const lid = opening * (down * Math.max(0, gazeY) + up * Math.min(0, gazeY));
  return (point) => {
    let [x, y] = subtract(point, center);
    if (gaze) {
      x = x * irisScale + dx;
      y = y * irisScale + dy;
    }
    const openY = eye.upper(x);
    const closedY = eye.closed(x);
    const variation = gaze ? 0 : lid * (1 - band(controls.lid_gaze_y, y));
    return [x + center[0], closedY + opened * (openY - closedY) + (y - openY) * scale + variation + center[1]];
  };
}

function segmentDistance([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - (ax + u * dx), y - (ay + u * dy));
}

function penMotion(body, joint, params, bodyDelta, casebookReach) {
  const progress = params.WriteProgress;
  const lift = smooth(0, 1, params.WriteLift);
  const eased = smooth(0, 1, progress);
  const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * body.writing_wave_cycles * progress);
  const dx = body.writing_span_px * eased - 9 * casebookReach;
  const dy = body.writing_page_slope_px * eased - body.writing_wave_depth_px * wave
    - body.writing_lift_rise_px * lift - 7 * casebookReach;
  const rotate = rotation(body.writing_lift_angle_deg * lift - 6 * casebookReach);
  return (point) => {
    const [x, y] = point;
    const hand = band(body.writing_rigid_hand_x, x) * band(body.writing_hand_top_y, y)
      * (1 - band(body.writing_outer_x, x));
    const pen = 1 - band(body.writing_pen_radius_px, segmentDistance(point, body.writing_pen_cap_xy, joint.pen_nib));
    const elbowDistance = Math.hypot(x - joint.elbow[0], y - joint.elbow[1]);
    const elbow = body.writing_elbow_follow * (1 - smooth(0, body.writing_elbow_radius_px, elbowDistance));
    const shoulderDistance = Math.hypot(x - joint.shoulder[0], y - joint.shoulder[1]);
    const shoulder = smooth(0, body.writing_shoulder_radius_px, shoulderDistance);
    const action = shoulder * (1 - (1 - hand) * (1 - pen) * (1 - elbow));
    const follow = (1 - action) * band(body.writing_body_follow_x, x);
    const [movedX, movedY] = around(joint.wrist, rotate, point);
    const delta = bodyDelta(point);
    return [x + action * (movedX + dx - x) + follow * delta[0],
      y + action * (movedY + dy - y) + follow * delta[1]];
  };
}

function diskProject([x, y], [a, b]) {
  const squared = a * a + b * b;
  if (squared === 0) return [x, y];
  const g = Math.sqrt(1 - squared);
  const dot = a * x + b * y;
  const stretch = (1 - g) / squared * dot;
  return [(a + g * x + stretch * a) / (1 + dot), (b + g * y + stretch * b) / (1 + dot)];
}

function watchMotion(model, layerId, params) {
  const motion = model.props_motion;
  let angle = motion.watch_minute_deg_per_min * params.WatchMinuteOffset + motion.watch_tremor_deg * params.WatchTremor;
  if (angle === 0) return (point) => point;
  if (layerId === "watch_hand_hour") angle *= motion.watch_hour_ratio;

  const watch = model.landmarks.props.watch;
  const {center, semiaxes_major_minor: [a, b], major_axis_degrees_clockwise_from_x: theta} = watch.dial_ellipse;
  const local = rotation(-theta);
  const restore = rotation(theta);
  const spin = rotation(angle);
  const normalize = (point) => {
    const [x, y] = local(subtract(point, center));
    return [x / a, y / b];
  };
  const offset = normalize(watch.hands_pivot_xy);
  const unshift = [-offset[0], -offset[1]];
  return (point) => {
    const unprojected = diskProject(normalize(point), unshift);
    const [x, y] = diskProject(spin(unprojected), offset);
    return add(restore([x * a, y * b]), center);
  };
}

function buildSpring(rest, chain, binding, model, toLocal) {
  const [ax, ay] = subtract(binding.tip_xy, binding.pivot_xy);
  const squared = ax * ax + ay * ay;
  const length = Math.sqrt(squared);
  const direction = [ax / length, ay / length];
  const weights = new Float64Array(rest.length * 2);
  for (let i = 0; i < rest.length; i += 2) {
    const x = rest[i];
    const y = rest[i + 1];
    const rootY = binding.fixed_through_y;
    const u = rootY == null
      ? ((x - binding.pivot_xy[0]) * ax + (y - binding.pivot_xy[1]) * ay) / squared
      : (y - rootY) / (binding.tip_xy[1] - rootY);
    let flex = smooth(model.physics.flex_start, 1, u);
    if (binding.pin_to_scalp) flex *= 1 - hairlinePin(toLocal([x, y]), model.shell.hairline_pin);
    for (let j = 0; j < 4; j++) weights[2 * i + j] = clamp(4 * flex - j, 0, 1);
  }
  return {id: chain.id, direction, weights, scale: binding.amplitude_px / (4 * Math.sin(chain.max_angle_deg * RAD))};
}

function springDeltas(spring, angles) {
  if (!spring || !angles || !angles.some((angle) => angle !== 0)) return null;
  let total = 0;
  return Array.from(angles, (angle) => {
    total += angle;
    return subtract(rotation(total)(spring.direction), spring.direction);
  });
}

function mouthWeight(controls, id, params) {
  const whisper = band(controls.mouth_whisper_transition, params.MouthWhisper);
  if (id === "mouth_whisper") return whisper;
  let left = 1 - whisper;
  const clench = left * band(controls.mouth_clench_transition, params.MouthClench);
  if (id === "mouth_clench") return clench;
  left -= clench;
  const open = left * band(controls.mouth_open_transition, params.MouthOpenY);
  if (id === "mouth_open_a") return open;
  left -= open;
  const smile = left * band(controls.mouth_smile_transition, params.MouthForm);
  return id === "mouth_smile" ? smile : left - smile;
}

export class StudyDeformer {
  constructor(model) {
    this.model = model;
    const shell = model.shell;
    const local = rotation(-shell.roll_degrees);
    const canvas = rotation(shell.roll_degrees);
    this.toLocal = (point) => local(subtract(point, shell.center_xy));
    this.toCanvas = (point) => add(canvas(point), shell.center_xy);
    this.curves = {yx: spline(shell.profile_yx), yz: spline(shell.profile_yz)};
    const controls = model.local_controls;
    this.eyes = Object.fromEntries(["l", "r"].map((side) => {
      const eye = controls["eye_" + side];
      return [side, {
        center: this.toLocal(eye.center_xy),
        brow: this.toLocal(eye.brow_pivot_xy),
        range: eye.gaze_range_px,
        upper: spline(eye.upper_curve),
        closed: spline(eye.closed_curve),
      }];
    }));
    this.mouthPivot = this.toLocal(controls.mouth_pivot_xy);
    const chains = new Map(model.spring_chains.map((chain) => [chain.id, chain]));
    this.layers = new Map(model.layers.map((layer) => {
      const rest = Float64Array.from(layer.vertices.flat());
      const chain = chains.get(layer.spring_chain);
      const spring = chain ? buildSpring(rest, chain, chain.bindings[layer.id], model, this.toLocal) : null;
      return [layer.id, {layer, rest, spring}];
    }));
  }

  params(overrides = {}) {
    const values = {};
    for (const [name, rule] of Object.entries(this.model.parameters)) {
      const value = overrides[name] ?? rule.default;
      if (!Number.isFinite(value)) throw new TypeError("Nonfinite rig parameter " + name);
      values[name] = clamp(value, rule.min, rule.max);
    }
    return values;
  }

  opacity(layerOrId, overrides = {}) {
    const layer = typeof layerOrId === "string" ? this.layers.get(layerOrId).layer : layerOrId;
    const id = layer.id;
    const controls = this.model.local_controls;
    const params = this.params(overrides);
    let weight = Number(layer.neutral_visible ?? layer.default_visible ?? true);
    if (id.startsWith("mouth_")) {
      weight = mouthWeight(controls, id, params);
    } else if (id.startsWith("eye_")) {
      const side = id[4];
      const feature = id.slice(6);
      const open = band(controls.blink_open_opacity, params["Eye" + side.toUpperCase() + "Open"]);
      weight = open;
      if (feature === "closed") weight = 1 - open;
      if (feature === "tear_glint") weight = open * params.TearGlint;
      if (feature === "highlight") {
        const shade = Math.max(params.HighlightDim, controls.highlight_dread_dim * params.IrisShrink);
        weight = open * (1 - shade);
      }
    } else if (id === "cheek_blush") {
      weight = params.CheekBlush;
    } else if (id === "dread_forehead_shadow") {
      weight = params.ForeheadShade;
    }
    return weight * (layer.opacity ?? 1);
  }

  faceMotion(id, params) {
    const controls = this.model.local_controls;
    if (id.startsWith("eye_")) {
      const side = id[4];
      const feature = id.slice(6);
      return eyeMotion(controls, this.eyes[side], side, feature, params);
    }
    if (id.startsWith("brow_")) {
      const side = id.at(-1);
      const axis = side.toUpperCase();
      const pivot = this.eyes[side].brow;
      const rotate = rotation(params["Brow" + axis + "Angle"] * controls.brow_angle_gain_deg);
      const shift = params["Brow" + axis + "Y"] * controls.brow_y_gain_px;
      return (point) => {
        const [x, y] = around(pivot, rotate, point);
        return [x, y + shift];
      };
    }
    if (id.startsWith("mouth_")) {
      const form = params.MouthForm;
      const scaleX = 1 + controls.mouth_horizontal_form * form;
      const [low, high] = controls.mouth_open_scale_range;
      const weight = id === "mouth_whisper" ? Math.max(params.MouthOpenY, params.MouthWhisper) : params.MouthOpenY;
      const scaleY = id === "mouth_open_a" || id === "mouth_whisper" ? low + (high - low) * weight : 1;
      const frown = controls.frown_drop_px * Math.max(0, -form);
      return (point) => {
        let [x, y] = subtract(point, this.mouthPivot);
        x *= scaleX;
        y = y * scaleY + frown * smooth(0, controls.frown_halfwidth_px, Math.abs(x));
        return add([x, y], this.mouthPivot);
      };
    }
    return (point) => point;
  }

  headMotion(mode, depth, params, body, layerId = "") {
    const shell = this.model.shell;
    const pivot = shell.collar_pivot_xy;
    const face = this.faceMotion(layerId, params);
    const project = headProjector(shell, this.curves, mode, depth, params);
    const headRoll = rotation(shell.angle_gains_xyz[2] * params.AngleZ);
    const bodyShift = body.delta(pivot);
    return (point) => {
      const local = face(this.toLocal(point));
      const tilted = this.toCanvas(project(local));
      const rolled = around(pivot, headRoll, tilted);
      return add(around(pivot, body.rotate, rolled), bodyShift);
    };
  }

  layerMotion(layer, params, casebookReach = 0) {
    const model = this.model;
    const mode = layer.deform_mode;
    const body = bodyMotion(model.body, params);
    if (HEAD_MODES.has(mode)) return this.headMotion(mode, layer.depth_offset, params, body, layer.id);
    if (mode === "neck_collar") {
      const shell = model.shell;
      const side = shell.neck_side_follow;
      const head = this.headMotion("head", 0, params, body);
      return (point, [restX, restY]) => {
        const edge = Math.abs(restX - shell.collar_pivot_xy[0]);
        const follow = (side + (1 - side) * (1 - band(shell.neck_shear_x, edge)))
          * (1 - band(shell.neck_shear_y, restY));
        const top = head(point);
        const bottom = add(point, body.delta(point));
        return [bottom[0] + (top[0] - bottom[0]) * follow, bottom[1] + (top[1] - bottom[1]) * follow];
      };
    }
    if (mode === "body") return (point) => add(point, body.delta(point));
    if (mode === "arm_left_resting") {
      return (point) => {
        const follow = band(model.body.resting_lock_x, point[0]);
        const [dx, dy] = body.delta(point);
        return [point[0] + follow * dx, point[1] + follow * dy];
      };
    }
    if (mode === "arm_right_writing") {
      return penMotion(model.body, model.landmarks.rig_pivots_xy.arm_right_writing, params, body.delta, casebookReach);
    }
    if (mode.startsWith("watch_hand_")) return watchMotion(model, layer.id, params);

    const prop = model.props_motion;
    const {ParallaxX: x, ParallaxY: y} = params;
    if (mode === "room_bg") {
      const {overscan_center_xy: [cx, cy], overscan_scale: zoom, shift_per_unit_xy: [sx, sy]} = prop.room;
      const scale = 1 + zoom * Math.max(Math.abs(x), Math.abs(y));
      return ([px, py]) => [(px - cx) * scale + cx + x * sx, (py - cy) * scale + cy + y * sy];
    }
    if (mode === "chair_leather" || mode === "mirror_reflection") {
      const [sx, sy] = mode === "chair_leather" ? prop.chair_shift_per_unit_xy : prop.mirror_shift_per_unit_xy;
      return ([px, py]) => [px + x * sx, py + y * sy];
    }
    return (point) => point;
  }

  vertices(layerOrId, overrides = {}, physics = null, output = null, casebookReach = 0) {
    const id = typeof layerOrId === "string" ? layerOrId : layerOrId.id;
    const {layer, rest, spring} = this.layers.get(id);
    const posed = output ?? new Float64Array(rest.length);
    if (posed.length !== rest.length) throw new RangeError("Vertex output size mismatch for " + id);
    if (layer.deform_mode === "fixed" && !spring) {
      posed.set(rest);
      return posed;
    }

    const params = this.params(overrides);
    const motion = this.layerMotion(layer, params, casebookReach);
    const springStep = springDeltas(spring, physics?.q?.[spring?.id]);
    for (let i = 0; i < rest.length; i += 2) {
      const original = [rest[i], rest[i + 1]];
      let point = original;
      if (springStep) {
        let dx = 0;
        let dy = 0;
        for (let j = 0; j < 4; j++) {
          const weight = spring.weights[2 * i + j];
          dx += springStep[j][0] * weight;
          dy += springStep[j][1] * weight;
        }
        point = [original[0] + dx * spring.scale, original[1] + dy * spring.scale];
      }
      const [x, y] = motion(point, original);
      posed[i] = x;
      posed[i + 1] = y;
    }
    return posed;
  }
}
