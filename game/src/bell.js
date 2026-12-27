// The hand bell: Q freezes everything in its 420px ring for three seconds, ages the Bellwarden
// one year, and kills at the hundredth year. Frozen monsters keep the pose they were caught in.

import { AGE, BELL, HERO } from './config.js';
import { emit, toast, burst, shake, floatText } from './fx.js';

export function tollBell(state) {
  const h = state.hero;
  if (state.dead || state.victory || state.inventoryOpen || state.paused) return false;
  if (h.tollLock > 0) return false;
  if (h.charges <= 0) {
    toast(state, 'The bell is silent — no charges left', 'ember', 1.6);
    emit(state, 'deny', { what: 'bell' });
    return false;
  }
  h.charges -= 1;
  const from = h.age;
  h.age = Math.min(AGE.dieAt, h.age + BELL.yearsPerToll);
  h.tolls += 1;
  state.stats.tolls += 1;
  h.tollLock = Math.max(0.08, HERO.tollLock + (state.mods.tollLock ?? 0));
  h.bellPose = 0.78;
  h.attack = null;
  state.ageFlash = { from, to: h.age, t: 2.2, ttl: 2.2 };

  const radius = BELL.ringRadius;
  const freeze = BELL.freeze + (state.mods.freezeAdd ?? 0);
  state.tollRing = {
    x: h.x,
    y: h.y,
    r: 0,
    maxR: radius,
    t: 0,
    dur: BELL.ringTime,
    hold: freeze,
    life: freeze + 0.2,
    freeze,
  };

  let frozen = 0;
  for (const m of state.monsters) {
    if (m.dead) continue;
    const d = Math.hypot(m.x - h.x, m.y - h.y);
    if (d <= radius + m.radius) {
      m.freeze = Math.max(m.freeze, freeze);
      m.freezeMax = Math.max(m.freezeMax, m.freeze);
      frozen += 1;
      if (state.mods.knockOnToll) {
        const ux = (m.x - h.x) / (d || 1);
        const uy = (m.y - h.y) / (d || 1);
        m.x += ux * state.mods.knockOnToll * 0.35;
        m.y += uy * state.mods.knockOnToll * 0.35;
      }
      burst(state, m.x, m.y - 6, { count: 5, color: '#a9e4f2', color2: '#8fd0bb', speed: 70, life: 0.6, size: 2.4, kind: 'frost' });
    }
  }
  for (const p of state.projectiles) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if (d <= radius) {
      p.freeze = Math.max(p.freeze ?? 0, freeze);
      p.freezeMax = Math.max(p.freezeMax ?? 0, p.freeze);
      frozen += 1;
    }
  }
  if (state.warden && !state.warden.dead) {
    const w = state.warden;
    const d = Math.hypot(w.x - h.x, w.y - h.y);
    if (d <= radius + w.radius) {
      w.freeze = Math.max(w.freeze, BELL.wardenFreeze);
      w.freezeMax = Math.max(w.freezeMax, w.freeze);
      frozen += 1;
      burst(state, w.x, w.y - 20, { count: 10, color: '#a9e4f2', speed: 100, life: 0.7, size: 3, kind: 'frost' });
    }
  }
  state.freezeCount = frozen;
  state.lastToll = { from, to: h.age, frozen, t: state.time };
  shake(state, 7);
  burst(state, h.x, h.y - 10, { count: 30, color: '#e6c27a', color2: '#8fd0bb', speed: 330, life: 0.85, size: 3.2, kind: 'ring' });
  burst(state, h.x, h.y - 10, { count: 16, color: '#8fd0bb', speed: 210, life: 0.9, size: 2.6, kind: 'mote' });
  emit(state, 'toll', { frozen, age: h.age });
  toast(state, `TOLL PAID · 1 YEAR · ${frozen} FROZEN`, 'bronze', 2.5);
  floatText(state, h.x, h.y - 78, 'TOLL', '#e6c27a', 0.8, 22);
  if (h.age >= AGE.dieAt) {
    state.dead = true;
    state.deathCause = 'age';
    emit(state, 'death', { cause: 'age' });
  }
  return true;
}

export function updateBell(state, dt) {
  const h = state.hero;
  if (h.tollLock > 0) h.tollLock = Math.max(0, h.tollLock - dt);
  if (h.bellPose > 0) h.bellPose = Math.max(0, h.bellPose - dt);
  if (state.ageFlash) {
    state.ageFlash.t -= dt;
    if (state.ageFlash.t <= 0) state.ageFlash = null;
  }
  if (state.tollRing) {
    const r = state.tollRing;
    r.t += dt;
    const k = Math.min(1, r.t / (r.dur * 0.45));
    r.r = r.maxR * (1 - (1 - k) ** 3);
    if (r.t >= r.life) state.tollRing = null;
  }
  if (state.wardenShock) {
    const s = state.wardenShock;
    s.t += dt;
    s.r = s.maxR * Math.min(1, s.t / s.dur) ** 0.7;
    if (s.t >= s.dur + 0.15) state.wardenShock = null;
  }
}
