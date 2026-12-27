// The fight: hero movement and rope-bell swings, ten monster behaviours, projectiles, the three
// named wardens and their bell rings, damage, death, and frozen-pose preservation.

import { AGE, HERO, TILE } from './config.js';
import { resolveCircle, solidAt, tileAt, WALL, PILLAR } from './mapgen.js';
import { monsterType, rosterForTier } from './monsters.js';
import { spawnPickup, updatePickups } from './loot.js';
import { nextRelicId } from './inventory.js';
import { emit, toast, burst, floatText, shake, updateFx } from './fx.js';

const TAU = Math.PI * 2;

export function angleDelta(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function spawnMonster(state, typeId, x, y, opts = {}) {
  const type = monsterType(typeId) ?? monsterType('rat');
  const tier = state.tier ?? { hp: 1, dmg: 1 };
  const hpMult = opts.hpMult ?? 1;
  const maxHp = Math.max(1, Math.round(type.hp * (tier.hp ?? 1) * hpMult));
  const id = state.nextId++;
  const m = {
    id,
    type,
    typeId: type.id,
    x,
    y,
    homeX: x,
    homeY: y,
    hp: maxHp,
    maxHp,
    radius: type.radius * (opts.sizeMult ?? 1),
    speed: type.speed * (opts.speedMult ?? 1),
    damage: type.damage * (tier.dmg ?? 1) * (opts.dmgMult ?? 1),
    windup: type.windup,
    reach: type.reach,
    state: opts.state ?? 'idle',
    stateT: opts.stateT ?? 0,
    attackCd: opts.attackCd ?? 0.45 + (id % 5) * 0.14,
    freeze: opts.freeze ?? 0,
    freezeMax: opts.freeze ?? 0,
    hitFlash: 0,
    facing: opts.facing ?? 0,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    lungeT: opts.lungeT ?? 0,
    lungeHit: opts.lungeHit ?? false,
    anim: (id * 1.31) % TAU,
    aggro: opts.aggro ?? false,
    dead: false,
    elite: !!type.elite || !!opts.elite,
    stolenYears: 0,
    label: opts.label ?? type.name,
    wardenEcho: !!opts.wardenEcho,
  };
  state.monsters.push(m);
  return m;
}

export function spawnProjectile(state, opts) {
  const p = {
    id: state.nextId++,
    x: opts.x,
    y: opts.y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    radius: opts.radius ?? 8,
    damage: opts.damage ?? 6,
    life: opts.life ?? 2.4,
    kind: opts.kind ?? 'bog',
    color: opts.color ?? '#8fd0bb',
    freeze: opts.freeze ?? 0,
    freezeMax: opts.freeze ?? 0,
    anim: 0,
    dead: false,
  };
  state.projectiles.push(p);
  return p;
}

export function createWarden(state, data, x, y) {
  return {
    data,
    id: data.id,
    name: data.name,
    title: data.title,
    x,
    y,
    homeX: x,
    homeY: y,
    hp: data.hp,
    maxHp: data.hp,
    radius: data.radius,
    speed: data.speed,
    damage: data.damage,
    windup: data.windup,
    reach: data.reach,
    ringEvery: data.ringEvery,
    ringTimer: Math.min(3.6, data.ringEvery * 0.5),
    ringWindup: 0,
    ringTotal: data.ringWindup,
    ringYears: data.ringYears,
    ringFreeze: data.ringFreeze,
    tint: data.tint,
    taunt: data.taunt,
    facing: Math.PI / 2,
    state: 'chase',
    stateT: 0,
    attackCd: 0.9,
    freeze: 0,
    freezeMax: 0,
    hitFlash: 0,
    anim: (state.nextId++ * 0.7) % TAU,
    phase: 1,
    stagger: 0,
    dead: false,
    deadT: 0,
    tauntT: 0,
  };
}

function clampToMap(state, body, radius) {
  const w = state.map.w * TILE;
  const h = state.map.h * TILE;
  body.x = Math.max(radius + TILE, Math.min(w - radius - TILE, body.x));
  body.y = Math.max(radius + TILE, Math.min(h - radius - TILE, body.y));
}

function moveBody(state, body, dx, dy, radius) {
  if (dx === 0 && dy === 0) return;
  body.x += dx;
  body.y += dy;
  resolveCircle(state.map, body, radius);
  clampToMap(state, body, radius);
}

function floorSpotNear(state, cx, cy, random, minR = 40, maxR = 150) {
  for (let i = 0; i < 28; i += 1) {
    const a = random() * TAU;
    const r = minR + random() * (maxR - minR);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tileAt(state.map, tx, ty) === 0) return { x, y };
  }
  return { x: cx, y: cy };
}

function heroHit(state, target, baseDamage, opts = {}) {
  const h = state.hero;
  const mods = state.mods;
  let dmg = baseDamage * mods.damageMult;
  const frozen = (target.freeze ?? 0) > 0;
  if (frozen) dmg *= 1.25;
  dmg = Math.max(1, Math.round(dmg));
  target.hp -= dmg;
  target.hitFlash = 0.16;
  const dx = target.x - h.x;
  const dy = target.y - h.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  const kb = (HERO.knockback * (opts.knockScale ?? 1)) / (target.elite || target.data ? 2.2 : 1);
  if (!target.data) {
    moveBody(state, target, ux * kb, uy * kb, target.radius);
  }
  burst(state, target.x, target.y - 8, {
    count: frozen ? 12 : 8,
    color: frozen ? '#a9e4f2' : '#ffd28a',
    color2: frozen ? '#8fd0bb' : '#e8894a',
    speed: 170,
    life: 0.42,
    size: 2.6,
    kind: 'spark',
    angle: Math.atan2(uy, ux),
    spread: 1.8,
  });
  floatText(state, target.x, target.y - (target.radius ?? 24) * 2 - 8, `${dmg}${frozen ? ' ❄' : ''}`, frozen ? '#a9e4f2' : '#fff4de', 0.72, target.elite || target.data ? 26 : 20);
  emit(state, 'hit', { x: target.x, y: target.y, elite: !!target.elite, warden: !!target.data });
  shake(state, target.data ? 5 : target.elite ? 4 : 2.4);
  state.hitstop = Math.max(state.hitstop ?? 0, target.data ? 0.035 : 0.018);
  if (mods.lifesteal > 0) h.hp = Math.min(h.maxHp, h.hp + mods.lifesteal);
  return dmg;
}

function performHeroHit(state) {
  const h = state.hero;
  const reach = HERO.attackReach + (state.mods.reachAdd ?? 0);
  const arc = HERO.attackArc;
  const half = arc / 2;
  let landed = 0;
  for (const m of state.monsters) {
    if (m.dead) continue;
    const dx = m.x - h.x;
    const dy = m.y - h.y;
    const dist = Math.hypot(dx, dy);
    const diff = Math.abs(angleDelta(Math.atan2(dy, dx), h.facing));
    if (dist <= reach + m.radius && (diff <= half || dist < 28)) {
      landed += 1;
      heroHit(state, m, HERO.attackDamage, { knockScale: m.typeId === 'reaver' ? 0.35 : 1 });
      if (m.hp <= 0) killMonster(state, m);
    }
  }
  const w = state.warden;
  if (w && !w.dead) {
    const dx = w.x - h.x;
    const dy = w.y - h.y;
    const dist = Math.hypot(dx, dy);
    const diff = Math.abs(angleDelta(Math.atan2(dy, dx), h.facing));
    if (dist <= reach + w.radius && (diff <= half || dist < 34)) {
      landed += 1;
      heroHit(state, w, HERO.attackDamage, { knockScale: 0 });
      if (w.ringWindup > 0) breakWardenRing(state, w);
      if (w.hp <= 0) killWarden(state, w);
    }
  }
  if (landed === 0) emit(state, 'whiff');
}

function killMonster(state, m) {
  if (m.dead) return;
  m.dead = true;
  const h = state.hero;
  state.stats.kills += 1;
  burst(state, m.x, m.y - 8, {
    count: m.elite ? 26 : 14,
    color: m.typeId === 'wisp' || m.typeId === 'bride' ? '#8fd0bb' : '#e8894a',
    color2: '#e6c27a',
    speed: m.elite ? 230 : 160,
    life: 0.65,
    size: 3,
    kind: 'mote',
  });
  if (m.stolenYears > 0) {
    const from = h.age;
    h.age = Math.max(AGE.min, h.age - m.stolenYears);
    state.ageFlash = { from, to: h.age, t: 1.8, ttl: 1.8 };
    toast(state, `${m.stolenYears} stolen year${m.stolenYears === 1 ? '' : 's'} returned`, 'verdigris', 1.8);
    emit(state, 'years', { amount: m.stolenYears });
  }
  if (state.mods.lifesteal > 0) h.hp = Math.min(h.maxHp, h.hp + state.mods.lifesteal);
  const k = state.stats.kills;
  if (k % 4 === 0) spawnPickup(state, 'heal', m.x, m.y, { amount: 8 });
  if (k % 7 === 0) spawnPickup(state, 'years', m.x, m.y, { amount: 1 });
  if (k % 11 === 0) spawnPickup(state, 'charge', m.x, m.y, { amount: 1 });
  emit(state, 'kill', { elite: m.elite, id: m.typeId });
  shake(state, m.elite ? 6 : 3);
  state.hitstop = Math.max(state.hitstop ?? 0, m.elite ? 0.045 : 0.025);
}

function hurtHero(state, amount, sx = null, sy = null, source = null) {
  const h = state.hero;
  if (state.dead || h.iframes > 0) return;
  const dmg = Math.max(1, Math.round(amount - (state.mods.armor ?? 0)));
  h.hp -= dmg;
  h.iframes = HERO.iframes;
  h.hitFlash = 0.26;
  state.stats.damage += dmg;
  shake(state, 6.5);
  emit(state, 'hurt', { amount: dmg });
  floatText(state, h.x, h.y - 48, `-${dmg}`, '#ff8a6a', 0.9, 22);
  burst(state, h.x, h.y - 10, { count: 10, color: '#a83232', color2: '#e8894a', speed: 120, life: 0.5, size: 2.6, kind: 'spark' });
  if (sx !== null && sy !== null) {
    const dx = h.x - sx;
    const dy = h.y - sy;
    const d = Math.hypot(dx, dy) || 1;
    moveBody(state, h, (dx / d) * 16, (dy / d) * 16, HERO.radius);
  }
  if (source?.type?.stealsYears) {
    source.stolenYears = (source.stolenYears ?? 0) + 1;
    const from = h.age;
    h.age = Math.min(AGE.dieAt, h.age + 1);
    state.ageFlash = { from, to: h.age, t: 1.8, ttl: 1.8 };
    toast(state, 'BELL THIEF STOLE A YEAR — kill it to take it back', 'ember', 2.2);
    emit(state, 'steal');
    if (h.age >= AGE.dieAt) {
      state.dead = true;
      state.deathCause = 'age';
      emit(state, 'death', { cause: 'age' });
      return;
    }
  }
  if (h.hp <= 0) {
    h.hp = 0;
    state.dead = true;
    state.deathCause = 'hp';
    emit(state, 'death', { cause: 'hp' });
  }
}

function breakWardenRing(state, w) {
  w.ringWindup = 0;
  w.state = 'stagger';
  w.stagger = 1.35;
  w.ringTimer = w.ringEvery * 0.82;
  toast(state, 'RING BROKEN', 'verdigris', 1.9);
  floatText(state, w.x, w.y - 96, 'RING BROKEN', '#8fd0bb', 1.25, 28);
  burst(state, w.x, w.y - 40, { count: 26, color: '#8fd0bb', color2: '#e6c27a', speed: 240, life: 0.8, size: 3.2, kind: 'mote' });
  emit(state, 'ringBreak');
  shake(state, 8);
  state.hitstop = Math.max(state.hitstop ?? 0, 0.05);
}

function killWarden(state, w) {
  if (w.dead) return;
  w.dead = true;
  w.deadT = 0;
  w.hp = 0;
  w.ringWindup = 0;
  state.stats.kills += 1;
  emit(state, 'wardenDown', { id: w.id });
  toast(state, `${w.name} falls. The stair opens.`, 'bronze', 3.2);
  burst(state, w.x, w.y - 36, { count: 64, color: '#e6c27a', color2: '#8fd0bb', speed: 330, life: 1.2, size: 4, kind: 'mote' });
  burst(state, w.x, w.y - 20, { count: 26, color: '#ffb36b', color2: '#a83232', speed: 240, life: 0.9, size: 3.4, kind: 'spark' });
  shake(state, 16);
  state.hitstop = Math.max(state.hitstop ?? 0, 0.08);
  const final = state.chamber >= 108;
  state.exit = { x: w.x, y: w.y + 8, kind: final ? 'heart' : 'stair', open: true };
  const rnd = (() => { let s = (w.x * 13 + w.y * 7 + state.chamber) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();
  spawnPickup(state, 'relic', ...Object.values(floorSpotNear(state, w.x - 64, w.y + 34, rnd, 30, 80)), { id: nextRelicId(state, state.chamber) });
  spawnPickup(state, 'years', ...Object.values(floorSpotNear(state, w.x + 64, w.y + 34, rnd, 30, 80)), { amount: 5 });
  spawnPickup(state, 'heal', ...Object.values(floorSpotNear(state, w.x, w.y + 72, rnd, 30, 80)), { amount: 25 });
  spawnPickup(state, 'charge', ...Object.values(floorSpotNear(state, w.x + 10, w.y - 54, rnd, 30, 80)), { amount: 2 });
}

function updateWarden(state, dt) {
  const w = state.warden;
  if (!w) return;
  const h = state.hero;
  w.hitFlash = Math.max(0, w.hitFlash - dt);
  if (w.dead) {
    w.deadT += dt;
    return;
  }
  if (w.freeze > 0) {
    w.freeze = Math.max(0, w.freeze - dt);
    if (w.freeze <= 0) w.freeze = 0;
    return;
  }
  w.anim += dt;
  w.attackCd = Math.max(0, w.attackCd - dt);
  if (w.stagger > 0) {
    w.stagger = Math.max(0, w.stagger - dt);
    if (w.stagger <= 0) w.state = 'chase';
    return;
  }
  const frac = w.hp / w.maxHp;
  const nextPhase = frac < 0.33 ? 3 : frac < 0.66 ? 2 : 1;
  if (nextPhase > w.phase) {
    w.phase = nextPhase;
    w.speed *= 1.1;
    w.ringEvery *= 0.84;
    w.ringTimer = Math.min(w.ringTimer, 1.15);
    w.attackCd = Math.min(w.attackCd, 0.4);
    toast(state, `PHASE ${w.phase === 2 ? 'II' : 'III'} — ${w.name} calls the choir`, 'ember', 2.4);
    emit(state, 'bossPhase', { phase: w.phase });
    burst(state, w.x, w.y - 30, { count: 34, color: w.tint, color2: '#ffb36b', speed: 240, life: 0.9, size: 3.4, kind: 'mote' });
    shake(state, 10);
    const rnd = (() => { let s = (state.nextId * 31 + w.phase * 17) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();
    const roster = rosterForTier(state.tier.n).filter((m) => !m.elite);
    for (let i = 0; i < 2; i += 1) {
      const type = roster[(state.nextId + i * 3) % roster.length];
      const spot = floorSpotNear(state, w.x, w.y, rnd, 90, 190);
      spawnMonster(state, type.id, spot.x, spot.y, { aggro: true, attackCd: 0.9 + i * 0.3 });
    }
  }
  const dx = h.x - w.x;
  const dy = h.y - w.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  w.facing = Math.atan2(dy, dx);

  if (w.ringWindup > 0) {
    w.ringWindup -= dt;
    if (w.ringWindup <= 0) {
      w.ringWindup = 0;
      w.ringTimer = w.ringEvery;
      w.state = 'chase';
      w.attackCd = Math.max(w.attackCd, 0.55);
      const ringR = 500;
      state.wardenShock = { x: w.x, y: w.y, r: 0, maxR: ringR, t: 0, dur: 0.8 };
      shake(state, 14);
      burst(state, w.x, w.y - 30, { count: 36, color: w.tint, color2: '#ffb36b', speed: 360, life: 0.9, size: 3.6, kind: 'ring' });
      if (Math.hypot(h.x - w.x, h.y - w.y) <= ringR) {
        const from = h.age;
        h.age = Math.min(AGE.dieAt, h.age + w.ringYears);
        h.stun = Math.max(h.stun, w.ringFreeze);
        h.hitFlash = 0.35;
        state.ageFlash = { from, to: h.age, t: 2.2, ttl: 2.2 };
        emit(state, 'wardenRing', { hit: true, years: w.ringYears });
        toast(state, `THE WARDEN'S BELL · +${w.ringYears} YEARS · FROZEN`, 'ember', 2.8);
        floatText(state, h.x, h.y - 64, `+${w.ringYears} YRS`, '#ffb36b', 1.2, 24);
        if (h.age >= AGE.dieAt) {
          state.dead = true;
          state.deathCause = 'warden';
          emit(state, 'death', { cause: 'warden' });
        }
      } else {
        emit(state, 'wardenRing', { hit: false });
        toast(state, 'The ring passes over you', 'verdigris', 1.8);
      }
    }
    return;
  }

  if (w.state === 'meleeWindup') {
    w.stateT -= dt;
    if (w.stateT <= 0) {
      if (Math.hypot(h.x - w.x, h.y - w.y) <= w.reach + HERO.radius + 22) {
        hurtHero(state, w.damage, w.x, w.y, w);
      }
      emit(state, 'wardenSwing');
      w.state = 'chase';
      w.stateT = 0;
      w.attackCd = Math.max(w.attackCd, 0.7);
    }
    return;
  }

  w.ringTimer -= dt;
  if (w.ringTimer <= 0) {
    w.ringTotal = w.data.ringWindup * (w.phase === 3 ? 0.82 : w.phase === 2 ? 0.92 : 1);
    w.ringWindup = w.ringTotal;
    w.state = 'ring';
    w.ringTimer = 999;
    emit(state, 'wardenWarn');
    toast(state, `${w.name} raises the bell — break the ring!`, 'ember', 2.2);
    shake(state, 4);
    return;
  }
  if (dist > w.reach * 0.72 + HERO.radius) {
    moveBody(state, w, ux * w.speed * dt, uy * w.speed * dt, w.radius);
  } else if (w.attackCd <= 0) {
    w.state = 'meleeWindup';
    w.stateT = w.windup;
    w.attackCd = w.windup + 1.05;
    emit(state, 'wardenTell');
  }
}

function updateMonsters(state, dt) {
  const h = state.hero;
  const mods = state.mods;
  const list = state.monsters;
  for (const m of list) {
    if (m.dead) continue;
    m.hitFlash = Math.max(0, m.hitFlash - dt);
    if (m.freeze > 0) {
      m.freeze = Math.max(0, m.freeze - dt);
      if (m.freeze <= 0) {
        m.freeze = 0;
        m.freezeMax = 0;
        if (m.state === 'lunge') {
          m.state = 'recover';
          m.stateT = 0.45;
          m.vx = 0;
          m.vy = 0;
        }
      }
      continue;
    }
    m.anim += dt;
    m.attackCd = Math.max(0, m.attackCd - dt);
    const dx = h.x - m.x;
    const dy = h.y - m.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    m.facing = Math.atan2(dy, dx);

    if (m.state === 'lunge') {
      moveBody(state, m, m.vx * dt, m.vy * dt, m.radius);
      m.lungeT -= dt;
      if (!m.lungeHit && dist < m.radius + HERO.radius + 10) {
        m.lungeHit = true;
        hurtHero(state, m.damage * 1.15, m.x, m.y, m);
      }
      if (m.lungeT <= 0) {
        m.state = 'recover';
        m.stateT = 0.55;
        m.vx = 0;
        m.vy = 0;
      }
      continue;
    }

    if (m.state === 'windup') {
      m.stateT -= dt;
      if (m.stateT <= 0) {
        if (m.type.lunge) {
          m.state = 'lunge';
          m.lungeT = 0.25;
          m.lungeHit = false;
          m.vx = ux * 520;
          m.vy = uy * 520;
          emit(state, 'lunge', { x: m.x, y: m.y });
        } else if (m.type.ranged) {
          const speed = m.typeId === 'wisp' ? 255 : m.typeId === 'bride' ? 225 : 215;
          const kind = m.typeId === 'bride' ? 'bog' : m.typeId === 'wisp' ? 'chime' : 'note';
          const color = m.typeId === 'bride' ? '#8fd0bb' : m.typeId === 'wisp' ? '#a9e4f2' : '#e6c27a';
          spawnProjectile(state, {
            x: m.x + ux * (m.radius + 8),
            y: m.y + uy * (m.radius + 8),
            vx: ux * speed,
            vy: uy * speed,
            radius: m.typeId === 'chorister' ? 9 : 7,
            damage: m.damage,
            life: 2.8,
            kind,
            color,
          });
          emit(state, 'cast', { kind });
          m.state = 'recover';
          m.stateT = 0.4;
        } else {
          if (dist <= m.type.reach + HERO.radius + 14) {
            hurtHero(state, m.damage, m.x, m.y, m);
          }
          emit(state, 'monsterSwing', { x: m.x, y: m.y });
          m.state = 'recover';
          m.stateT = m.type.elite ? 0.55 : 0.42;
        }
      }
      continue;
    }

    if (m.state === 'recover') {
      m.stateT -= dt;
      if (m.stateT <= 0) m.state = 'chase';
      continue;
    }

    if (!m.aggro) {
      const aggroRange = 560 + (mods.aggroRange ?? 0);
      if (dist < aggroRange) m.aggro = true;
      else continue;
    }

    if (m.type.ranged) {
      const want = m.typeId === 'wisp' ? 190 : m.typeId === 'bride' ? 250 : 235;
      let mx = 0;
      let my = 0;
      if (dist > want + 35) {
        mx = ux;
        my = uy;
      } else if (dist < want - 80) {
        mx = -ux;
        my = -uy;
      } else {
        const side = m.id % 2 === 0 ? 1 : -1;
        mx = -uy * side * 0.55;
        my = ux * side * 0.55;
      }
      const sp = m.speed * (m.state === 'idle' ? 0.6 : 1);
      moveBody(state, m, mx * sp * dt, my * sp * dt, m.radius);
      if (m.attackCd <= 0 && dist < m.type.reach && dist > 40) {
        m.state = 'windup';
        m.stateT = m.type.windup;
        m.attackCd = m.type.windup + (m.typeId === 'wisp' ? 1.35 : 1.55);
        emit(state, 'tell', { id: m.id });
      }
    } else if (m.type.lunge) {
      if (m.attackCd <= 0 && dist < 225 && dist > 36) {
        m.state = 'windup';
        m.stateT = m.type.windup;
        m.attackCd = m.type.windup + 1.25;
        emit(state, 'tell', { id: m.id });
      } else if (dist > m.radius + HERO.radius + 4) {
        moveBody(state, m, ux * m.speed * dt, uy * m.speed * dt, m.radius);
      }
    } else {
      const stop = m.type.reach * 0.72 + HERO.radius;
      if (dist > stop) moveBody(state, m, ux * m.speed * dt, uy * m.speed * dt, m.radius);
      if (dist < m.type.reach + HERO.radius && m.attackCd <= 0) {
        m.state = 'windup';
        m.stateT = m.type.windup;
        m.attackCd = m.type.windup + (m.type.elite ? 1.15 : 0.95);
        emit(state, 'tell', { id: m.id });
      }
    }
  }
  // Soft separation so packs do not stack into one silhouette.
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    if (a.dead) continue;
    for (let j = i + 1; j < list.length; j += 1) {
      const b = list[j];
      if (b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const min = a.radius + b.radius - 4;
      if (d < min) {
        const push = (min - d) * 0.5;
        const ux = dx / d;
        const uy = dy / d;
        if (!(a.freeze > 0)) moveBody(state, a, -ux * push, -uy * push, a.radius);
        if (!(b.freeze > 0)) moveBody(state, b, ux * push, uy * push, b.radius);
      }
    }
  }
  if (list.some((m) => m.dead)) state.monsters = list.filter((m) => !m.dead);
}

function updateProjectiles(state, dt) {
  const h = state.hero;
  for (const p of state.projectiles) {
    if (p.dead) continue;
    p.anim += dt;
    if (p.freeze > 0) {
      p.freeze = Math.max(0, p.freeze - dt);
      if (p.freeze <= 0) p.freeze = 0;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0 || solidAt(state.map, p.x, p.y)) {
      p.dead = true;
      burst(state, p.x, p.y, { count: 5, color: p.color, speed: 70, life: 0.3, size: 2, kind: 'mote' });
      continue;
    }
    if (Math.hypot(h.x - p.x, h.y - p.y) < p.radius + HERO.radius + 2) {
      hurtHero(state, p.damage, p.x, p.y, null);
      p.dead = true;
      burst(state, p.x, p.y, { count: 8, color: p.color, speed: 100, life: 0.4, size: 2.4, kind: 'mote' });
    }
  }
  if (state.projectiles.some((p) => p.dead)) state.projectiles = state.projectiles.filter((p) => !p.dead);
}

export function stepCombat(state, dt, input = {}) {
  const h = state.hero;
  const mods = state.mods;
  h.cooldown = Math.max(0, h.cooldown - dt);
  h.iframes = Math.max(0, h.iframes - dt);
  h.hitFlash = Math.max(0, h.hitFlash - dt);
  h.stun = Math.max(0, h.stun - dt);

  const moveX = input.moveX ?? 0;
  const moveY = input.moveY ?? 0;
  const moving = Math.abs(moveX) + Math.abs(moveY) > 0.01;
  if (input.aimActive && Number.isFinite(input.aimX) && Number.isFinite(input.aimY)) {
    h.facing = Math.atan2(input.aimY - h.y, input.aimX - h.x);
  } else if (moving) {
    h.facing = Math.atan2(moveY, moveX);
  }

  if (!state.dead && h.stun <= 0) {
    if (moving) {
      const len = Math.hypot(moveX, moveY) || 1;
      const speed = HERO.speed * mods.speedMult * (h.attack ? 0.72 : 1);
      moveBody(state, h, (moveX / len) * speed * dt, (moveY / len) * speed * dt, HERO.radius);
      h.walk = (h.walk ?? 0) + dt * 10;
    }
    if (input.attack && h.cooldown <= 0 && h.tollLock <= 0 && !h.attack) {
      const side = h.swingSide ?? 1;
      h.swingSide = -side;
      h.cooldown = HERO.attackCooldown * mods.cooldownMult;
      h.attack = { t: 0, hit: false, side, duration: HERO.attackWindup + HERO.attackActive };
      emit(state, 'swing', { side });
    }
  }
  if (h.attack) {
    h.attack.t += dt;
    if (!h.attack.hit && h.attack.t >= HERO.attackWindup) {
      h.attack.hit = true;
      performHeroHit(state);
    }
    if (h.attack.t >= h.attack.duration) h.attack = null;
  }

  updateMonsters(state, dt);
  updateWarden(state, dt);
  updateProjectiles(state, dt);
  updatePickups(state, dt);

  let frozen = 0;
  for (const m of state.monsters) if (m.freeze > 0) frozen += 1;
  for (const p of state.projectiles) if (p.freeze > 0) frozen += 1;
  if (state.warden && !state.warden.dead && state.warden.freeze > 0) frozen += 1;
  state.freezeCount = frozen;
  state.cleared = state.monsters.length === 0 && (!state.warden || state.warden.dead);
  updateFx(state, dt);
}

export { hurtHero, floorSpotNear };
