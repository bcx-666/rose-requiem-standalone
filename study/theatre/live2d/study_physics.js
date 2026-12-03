const INPUTS = ["AngleX", "AngleY", "AngleZ", "BodyX", "BodyZ", "Breath", "Wind"];
const SEGMENTS = 4;

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function smooth(low, high, value) {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

export function breathPhase(seconds, model) {
  const {period_s: period, inhale_fraction: inhale} = model.breathing;
  const cycles = seconds / period;
  const phase = cycles - Math.floor(cycles);
  return smooth(0, inhale, phase) * (1 - smooth(inhale, 1, phase));
}

export class StudyPhysics {
  constructor(model) {
    this.config = model.physics;
    this.inputs = model.parameters;
    this.chains = model.spring_chains.map((chain) => ({
      id: chain.id,
      limit: chain.max_angle_deg / SEGMENTS,
      driver: Object.entries(chain.driver_params),
      stiffness: this.config.segment_stiffness.map((scale) => chain.stiffness * scale),
      damping: this.config.segment_damping.map((scale) => chain.damping * scale),
    }));
    this.q = Object.fromEntries(this.chains.map(({id}) => [id, new Float64Array(SEGMENTS)]));
    this.v = Object.fromEntries(this.chains.map(({id}) => [id, new Float64Array(SEGMENTS)]));
    this.reset();
  }

  reset() {
    for (const {id} of this.chains) {
      this.q[id].fill(0);
      this.v[id].fill(0);
    }
    this.previous = null;
    this.accumulator = 0;
    this.time = 0;
  }

  step(params = {}) {
    const config = this.config;
    const dt = config.dt;
    const drivers = {};
    const values = {};
    for (const name of INPUTS) {
      const rule = this.inputs[name];
      const value = clamp(params[name] ?? rule.default, rule.min, rule.max) / rule.max;
      const previous = this.previous?.[name] ?? value;
      values[name] = value;
      drivers[name] = name === "Breath" || name === "Wind"
        ? value
        : config.drive_position * value + config.drive_velocity * (value - previous) / dt;
    }
    for (const chain of this.chains) {
      const q = this.q[chain.id];
      const v = this.v[chain.id];
      const {limit} = chain;
      const excitation = chain.driver.reduce((sum, [name, gain]) => sum + drivers[name] * gain, 0);
      const drive = limit * clamp(excitation, -1, 1);
      let neighborAngle = 0;
      let neighborVelocity = 0;
      for (let j = 0; j < SEGMENTS; j++) {
        const angle = q[j];
        const velocity = v[j];
        const coupling = config.neighbor_position * neighborAngle + config.neighbor_velocity * neighborVelocity;
        const target = clamp(drive * config.response[j] + coupling, -limit, limit);
        const nextVelocity = velocity + dt * (chain.stiffness[j] * (target - angle) - chain.damping[j] * velocity);
        const trial = angle + dt * nextVelocity;
        q[j] = clamp(trial, -limit, limit);
        v[j] = Math.abs(trial) > limit ? 0 : nextVelocity;
        neighborAngle = angle;
        neighborVelocity = velocity;
      }
    }
    this.previous = values;
    this.time += dt;
    return this;
  }

  advance(elapsedSeconds, paramsOrTickCallback = {}) {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new RangeError("Physics elapsed time must be finite and nonnegative");
    }
    const dt = this.config.dt;
    const sample = typeof paramsOrTickCallback === "function";
    this.accumulator += elapsedSeconds;
    let ticks = 0;
    while (this.accumulator + 1e-12 >= dt) {
      this.accumulator = Math.max(0, this.accumulator - dt);
      this.step(sample ? paramsOrTickCallback(this.time + dt) : paramsOrTickCallback);
      ticks++;
    }
    return ticks;
  }
}

export function runPhysicsSequence(model, sequence = []) {
  const physics = new StudyPhysics(model);
  for (const {params, steps} of sequence) {
    for (let step = 0; step < steps; step++) {
      physics.step(params);
    }
  }
  return physics;
}
