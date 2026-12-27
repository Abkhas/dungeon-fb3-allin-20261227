// Loot on the floor: relics, years bought back, vigor and bell charges. Pickups bob, glitter,
// drift toward the hero inside the magnet radius and are collected on contact.

import { AGE, LOOT } from './config.js';
import { addRelic, maxBellCharges } from './inventory.js';
import { emit, toast, burst, floatText } from './fx.js';

export function spawnPickup(state, kind, x, y, data = {}) {
  const pickup = {
    id: state.nextId++,
    kind,
    x,
    y,
    data,
    phase: (state.nextId * 1.37) % 6.283,
    taken: false,
    age: 0,
  };
  state.pickups.push(pickup);
  return pickup;
}

export function collectPickup(state, pickup) {
  if (pickup.taken) return;
  pickup.taken = true;
  const h = state.hero;
  const { kind, data } = pickup;
  if (kind === 'relic') {
    addRelic(state, data.id);
    return;
  }
  if (kind === 'years') {
    const amount = data.amount ?? 2;
    const from = h.age;
    h.age = Math.max(AGE.min, h.age - amount);
    state.ageFlash = { from, to: h.age, t: 1.9, ttl: 1.9 };
    emit(state, 'pickup', { kind: 'years' });
    toast(state, `+${amount} YEARS RETURNED`, 'verdigris', 1.8);
    floatText(state, h.x, h.y - 58, `+${amount} YRS`, '#8fd0bb', 1.1, 22);
    burst(state, pickup.x, pickup.y, { count: 14, color: '#8fd0bb', color2: '#e6c27a', speed: 110, life: 0.7, kind: 'mote' });
    return;
  }
  if (kind === 'heal') {
    const amount = data.amount ?? 15;
    const before = h.hp;
    h.hp = Math.min(h.maxHp, h.hp + amount);
    emit(state, 'pickup', { kind: 'heal' });
    toast(state, `+${Math.round(h.hp - before)} VIGOR`, 'blood', 1.5);
    floatText(state, h.x, h.y - 58, `+${Math.round(h.hp - before)} HP`, '#ff9b7a', 1.0, 22);
    burst(state, pickup.x, pickup.y, { count: 12, color: '#e8894a', speed: 100, life: 0.6, kind: 'mote' });
    return;
  }
  if (kind === 'charge') {
    const amount = data.amount ?? 1;
    const max = maxBellCharges(state);
    const before = h.charges;
    h.charges = Math.min(max, h.charges + amount);
    emit(state, 'pickup', { kind: 'charge' });
    toast(state, `+${h.charges - before} BELL CHARGE`, 'bronze', 1.5);
    floatText(state, h.x, h.y - 58, `+${h.charges - before} BELL`, '#e6c27a', 1.0, 22);
    burst(state, pickup.x, pickup.y, { count: 12, color: '#e6c27a', speed: 100, life: 0.6, kind: 'mote' });
  }
}

export function updatePickups(state, dt) {
  const h = state.hero;
  const magnet = LOOT.magnetBase + (state.mods.lootMagnet ?? 0);
  const reach = LOOT.pickupRadius + Math.min(90, (state.mods.lootMagnet ?? 0) * 0.25);
  for (const p of state.pickups) {
    if (p.taken) continue;
    p.age += dt;
    const dx = h.x - p.x;
    const dy = h.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < magnet) {
      const pull = LOOT.magnetSpeed * (0.45 + 0.55 * (1 - dist / magnet));
      const step = Math.min(dist, pull * dt);
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
    if (dist < reach) collectPickup(state, p);
  }
  if (state.pickups.some((p) => p.taken)) state.pickups = state.pickups.filter((p) => !p.taken);
}
