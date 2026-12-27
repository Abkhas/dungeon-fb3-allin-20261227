// Transient feedback: particles, floating numbers, toasts, screen shake and the event queue
// that audio and the live status line consume. Nothing here changes game rules.

export function fxRandom(state) {
  state.fxSeed = (Math.imul((state.fxSeed ?? 1) >>> 0, 1664525) + 1013904223) >>> 0;
  return state.fxSeed / 4294967296;
}

export function emit(state, type, data = {}) {
  if (!state.events) state.events = [];
  state.events.push({ type, ...data });
  if (state.events.length > 80) state.events.shift();
}

export function toast(state, text, tone = 'bone', ttl = 2.4) {
  state.toast = { text, tone, t: ttl, ttl };
}

export function floatText(state, x, y, text, color = '#e9dcc2', ttl = 0.9, size = 20) {
  if (!state.floaters) state.floaters = [];
  state.floaters.push({ x, y, text, color, t: ttl, ttl, size, vy: -38 });
  if (state.floaters.length > 40) state.floaters.shift();
}

export function shake(state, amount) {
  state.shake = Math.max(state.shake ?? 0, amount);
}

export function burst(state, x, y, opts = {}) {
  const {
    count = 10,
    color = '#c39a52',
    color2 = null,
    speed = 130,
    speedMin = 25,
    life = 0.5,
    size = 3,
    gravity = 0,
    angle = 0,
    spread = Math.PI * 2,
    kind = 'spark',
    drag = 2.2,
  } = opts;
  if (!state.particles) state.particles = [];
  for (let i = 0; i < count; i += 1) {
    const a = angle + (fxRandom(state) - 0.5) * spread;
    const v = speedMin + fxRandom(state) * (speed - speedMin);
    const l = life * (0.55 + fxRandom(state) * 0.65);
    state.particles.push({
      x: x + (fxRandom(state) - 0.5) * 8,
      y: y + (fxRandom(state) - 0.5) * 8,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: l,
      maxLife: l,
      size: size * (0.55 + fxRandom(state) * 0.8),
      color: color2 && fxRandom(state) < 0.45 ? color2 : color,
      gravity,
      drag,
      kind,
    });
  }
  if (state.particles.length > 360) state.particles.splice(0, state.particles.length - 360);
}

export function updateFx(state, dt) {
  if (state.particles) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  if (state.floaters) {
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.t -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.max(0, 1 - 1.6 * dt);
      if (f.t <= 0) state.floaters.splice(i, 1);
    }
  }
  if (state.toast) {
    state.toast.t -= dt;
    if (state.toast.t <= 0) state.toast = null;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 34);
  if (state.hitstop > 0) state.hitstop = Math.max(0, state.hitstop - dt);
}
