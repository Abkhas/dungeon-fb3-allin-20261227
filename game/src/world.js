// The run: chamber loading, the 108-chamber climb, doors, loot placement, prompts, camera,
// and the one step function that advances a living chamber.

import { VIEW, TILE, BELL, AGE, HERO, CAMERA } from './config.js';
import { createRandom, hashSeed } from './rng.js';
import { TIERS, LAST_CHAMBER, tierFor, chamberName } from './tiers.js';
import { buildChamber, tileAt, resolveCircle, WALL, PILLAR, DOOR, FLOOR as FLOOR_TILE } from './mapgen.js';
import { rosterForTier } from './monsters.js';
import { wardenForChamber, nextWarden } from './wardens.js';
import {
  chooseChamberGambits, priceFor, canPayDoor, payDoor, parseBehind,
  doorRewardPickup, doorSummary, REWARD_AMOUNT, REWARD_LABEL,
} from './doors.js';
import { recomputeMods, nextRelicId, maxBellCharges } from './inventory.js';
import { spawnPickup } from './loot.js';
import { tollBell, updateBell } from './bell.js';
import { stepCombat, spawnMonster, createWarden, floorSpotNear } from './combat.js';
import { emit, toast, burst, floatText, shake, updateFx } from './fx.js';

const ARENA = { left: 7, right: 38, top: 10, bottom: 29 };

export function buildFloorSpots(map) {
  const spots = [];
  for (let y = 1; y < map.h - 1; y += 1) {
    for (let x = 1; x < map.w - 1; x += 1) {
      if (tileAt(map, x, y) !== FLOOR_TILE) continue;
      spots.push({
        x: x * TILE + TILE / 2,
        y: y * TILE + TILE / 2,
        tx: x,
        ty: y,
        alcove: x < ARENA.left || x > ARENA.right || y < ARENA.top || y > ARENA.bottom,
      });
    }
  }
  return spots;
}

function freshHero() {
  return {
    x: 0, y: 0, hp: HERO.hp, maxHp: HERO.hp, age: AGE.start, charges: BELL.startCharges, tolls: 0,
    facing: -Math.PI / 2, cooldown: 0, iframes: 0, hitFlash: 0, tollLock: 0, bellPose: 0,
    stun: 0, stunMax: 1, attack: null, swingSide: 1, walk: 0,
  };
}

export function createRun(seed = 37) {
  const s = (seed >>> 0) || 37;
  const state = {
    seed: s,
    screen: 'title',
    time: 0,
    chamberTime: 0,
    nextId: 1,
    fxSeed: s,
    chamber: 0,
    tier: TIERS[0],
    chamberTitle: '',
    chamberCount: LAST_CHAMBER,
    map: null,
    explored: null,
    doors: [],
    exit: null,
    monsters: [],
    projectiles: [],
    pickups: [],
    particles: [],
    floaters: [],
    hero: freshHero(),
    mods: null,
    owned: [],
    equipped: [],
    warden: null,
    camera: { x: 0, y: 0, zoom: CAMERA.zoom },
    cameraOverride: null,
    pointer: { x: 0, y: 0, active: false },
    hideReticle: false,
    inventoryOpen: false,
    paused: false,
    dead: false,
    deathCause: null,
    victory: false,
    cleared: false,
    tollRing: null,
    wardenShock: null,
    ageFlash: null,
    toast: null,
    shake: 0,
    hitstop: 0,
    freezeCount: 0,
    prompt: null,
    events: [],
    stats: { kills: 0, tolls: 0, yearsPaid: 0, hpPaid: 0, relics: 0, doors: 0, damage: 0, time: 0, chambers: 0 },
    flags: {},
    shotsMode: false,
    lastToll: null,
    bossIntro: null,
    hudPulse: 0,
    audioMuted: false,
    fps: 0,
  };
  recomputeMods(state);
  return state;
}

export function resetRun(state, seed = state.seed, opts = {}) {
  const s = (seed >>> 0) || 1;
  state.seed = s;
  state.fxSeed = s;
  state.nextId = 1;
  state.time = 0;
  state.chamberTime = 0;
  state.events = [];
  state.hero = freshHero();
  state.owned = [...(opts.relics ?? [])];
  state.equipped = [...(opts.equipped ?? state.owned.slice(0, HERO.gearSlots))];
  state.mods = null;
  recomputeMods(state);
  state.hero.hp = opts.hp ?? state.hero.maxHp;
  state.hero.age = opts.age ?? AGE.start;
  state.hero.charges = opts.charges ?? BELL.startCharges;
  state.stats = { kills: 0, tolls: 0, yearsPaid: 0, hpPaid: 0, relics: 0, doors: 0, damage: 0, time: 0, chambers: 0 };
  state.flags = {};
  state.particles = [];
  state.floaters = [];
  state.toast = null;
  state.ageFlash = null;
  state.tollRing = null;
  state.wardenShock = null;
  state.warden = null;
  state.prompt = null;
  state.exit = null;
  state.dead = false;
  state.deathCause = null;
  state.victory = false;
  state.cleared = false;
  state.inventoryOpen = false;
  state.paused = false;
  state.shake = 0;
  state.hitstop = 0;
  state.freezeCount = 0;
  state.lastToll = null;
  state.bossIntro = null;
  state.cameraOverride = opts.cameraOverride ?? null;
  state.shotsMode = opts.shotsMode ?? false;
  state.hideReticle = opts.hideReticle ?? false;
  state.time = opts.time ?? 0;
  const chamber = opts.chamber ?? 1;
  loadChamber(state, chamber, {
    first: chamber === 1,
    gambits: opts.gambits,
    zoom: opts.zoom,
    cameraOverride: opts.cameraOverride ?? null,
    revealAll: opts.revealAll,
    noLoot: opts.noLoot,
  });
  if (opts.afterLoad) opts.afterLoad(state);
  return state;
}

function weightedPick(roster, random) {
  let total = 0;
  for (const m of roster) total += m.weight;
  let roll = random() * total;
  for (const m of roster) {
    roll -= m.weight;
    if (roll <= 0) return m;
  }
  return roster[roster.length - 1];
}

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function pickSpawn(spots, used, random, hero, minDist = 280) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const limit = attempt === 0 ? minDist : 170;
    const candidates = spots.filter((s) => !used.has(s) && Math.hypot(s.x - hero.x, s.y - hero.y) > limit);
    if (candidates.length > 0) {
      const spot = candidates[Math.floor(random() * candidates.length)];
      used.add(spot);
      return spot;
    }
  }
  return spots[Math.floor(random() * spots.length)];
}

function pickFloorSpot(spots, random, hero, opts = {}) {
  const { alcove = false, minHero = 150, avoid = null } = opts;
  const pool = spots.filter((s) => (!alcove || s.alcove) && Math.hypot(s.x - hero.x, s.y - hero.y) > minHero && (!avoid || Math.hypot(s.x - avoid.x, s.y - avoid.y) > (avoid.r ?? 70)));
  const use = pool.length > 0 ? pool : spots;
  return use[Math.floor(random() * use.length)];
}

export function revealExplored(state, x, y, radius) {
  const map = state.map;
  if (!map || !state.explored) return;
  const r = radius / TILE;
  const cx = x / TILE;
  const cy = y / TILE;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(map.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(map.h - 1, Math.ceil(cy + r));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy) <= r) state.explored[ty * map.w + tx] = 1;
    }
  }
}

export function revealAll(state) {
  if (state.explored) state.explored.fill(1);
}

export function loadChamber(state, index, opts = {}) {
  const chamber = Math.max(1, Math.min(LAST_CHAMBER, index));
  state.chamber = chamber;
  state.tier = tierFor(chamber);
  state.chamberTitle = chamberName(chamber, createRandom(hashSeed(state.seed, chamber, 3)));
  const map = buildChamber(state.seed, chamber);
  map.floorSpots = buildFloorSpots(map);
  state.map = map;
  state.explored = new Uint8Array(map.w * map.h);
  state.monsters = [];
  state.projectiles = [];
  state.pickups = [];
  state.particles = [];
  state.floaters = [];
  state.warden = null;
  state.tollRing = null;
  state.wardenShock = null;
  state.ageFlash = null;
  state.toast = null;
  state.shake = 0;
  state.hitstop = 0;
  state.freezeCount = 0;
  state.cleared = false;
  state.exit = null;
  state.prompt = null;
  state.bossIntro = null;
  state.dead = false;
  state.deathCause = null;
  state.victory = false;
  state.chamberTime = 0;
  state.lastToll = null;
  state.events = [];

  const h = state.hero;
  h.x = map.hero.x;
  h.y = map.hero.y;
  h.attack = null;
  h.cooldown = 0;
  h.iframes = 0;
  h.hitFlash = 0;
  h.tollLock = 0;
  h.bellPose = 0;
  h.stun = 0;
  h.facing = -Math.PI / 2;
  h.walk = 0;
  if (!opts.first) {
    const gain = BELL.chargePerChamber + (state.mods.chargesPerChamber ?? 0);
    h.charges = Math.min(maxBellCharges(state), h.charges + gain);
  }

  const wardenData = wardenForChamber(chamber);
  const gambits = chooseChamberGambits(state.seed, chamber, opts.gambits);
  state.doors = map.doors.map((d, i) => ({
    ...d,
    index: i,
    gambit: gambits[i],
    opened: false,
    sealed: !!wardenData,
    rewardClaimed: false,
    pulse: i * 1.7,
  }));

  const random = createRandom(hashSeed(state.seed, chamber, 101));
  const roster = rosterForTier(state.tier.n);
  const nonElite = roster.filter((m) => !m.elite);
  const elites = roster.filter((m) => m.elite);
  const used = new Set();
  const arenaSpots = map.spawns;

  if (wardenData) {
    const wx = Math.floor((ARENA.left + ARENA.right) / 2) * TILE + TILE;
    const wy = (ARENA.top + 4) * TILE;
    state.warden = createWarden(state, wardenData, wx, wy);
    state.bossIntro = { name: wardenData.name, title: wardenData.title, taunt: wardenData.taunt, t: 2.8, ttl: 2.8 };
    for (let i = 0; i < 2; i += 1) {
      const type = nonElite[(state.nextId + i * 3) % nonElite.length];
      const spot = pickSpawn(arenaSpots, used, random, h, 240);
      spawnMonster(state, type.id, spot.x, spot.y, { aggro: false, attackCd: 0.9 + i * 0.35 });
    }
    emit(state, 'bossIntro', { id: wardenData.id });
  } else {
    const total = state.tier.count;
    const eliteCount = Math.min(state.tier.elites, elites.length);
    for (let i = 0; i < eliteCount; i += 1) {
      const type = elites[i % elites.length];
      const spot = pickSpawn(arenaSpots, used, random, h, 300);
      spawnMonster(state, type.id, spot.x, spot.y, { aggro: false, attackCd: 1.0 + i * 0.3 });
    }
    for (let i = eliteCount; i < total; i += 1) {
      const type = weightedPick(nonElite, random);
      const spot = pickSpawn(arenaSpots, used, random, h, 260);
      spawnMonster(state, type.id, spot.x, spot.y, { aggro: false, attackCd: 0.55 + random() * 0.8 });
    }
  }

  if (!opts.noLoot) {
    const lootRandom = createRandom(hashSeed(state.seed, chamber, 211));
    const spots = map.floorSpots;
    const relicSpot = pickFloorSpot(spots, lootRandom, h, { alcove: true, minHero: 180 });
    spawnPickup(state, 'relic', relicSpot.x, relicSpot.y, { id: nextRelicId(state, 0) });
    const healSpot = pickFloorSpot(spots, lootRandom, h, { minHero: 150, avoid: { x: relicSpot.x, y: relicSpot.y, r: 80 } });
    spawnPickup(state, 'heal', healSpot.x, healSpot.y, { amount: 14 + Math.floor(lootRandom() * 8) });
    const yearSpot = pickFloorSpot(spots, lootRandom, h, { minHero: 150, avoid: { x: relicSpot.x, y: relicSpot.y, r: 80 } });
    spawnPickup(state, 'years', yearSpot.x, yearSpot.y, { amount: 1 + Math.floor(lootRandom() * 2) });
    const extra = Math.max(0, state.tier.loot - 3);
    for (let i = 0; i < extra; i += 1) {
      const spot = pickFloorSpot(spots, lootRandom, h, { minHero: 150, avoid: { x: relicSpot.x, y: relicSpot.y, r: 70 } });
      if (lootRandom() < 0.45) spawnPickup(state, 'charge', spot.x, spot.y, { amount: 1 });
      else spawnPickup(state, 'heal', spot.x, spot.y, { amount: 10 });
    }
  }

  state.stats.chambers = Math.max(state.stats.chambers, chamber);
  state.camera.zoom = opts.zoom ?? CAMERA.zoom;
  state.camera.x = h.x;
  state.camera.y = h.y - 20;
  state.cameraOverride = opts.cameraOverride ?? null;
  revealExplored(state, h.x, h.y, 270 + (state.mods.mapRadius ?? 0));
  if (opts.revealAll) revealAll(state);
  updatePrompt(state);
  state.cleared = state.monsters.length === 0 && (!state.warden || state.warden.dead);
  return state;
}

export function spawnDoorThreat(state, door) {
  const entries = parseBehind(door.gambit.behind);
  let serial = 0;
  for (const entry of entries) {
    for (let i = 0; i < entry.count; i += 1) {
      const seed = hashSeed(state.seed, state.chamber, 400 + door.index * 31 + serial * 7);
      const rnd = createRandom(seed);
      const baseX = door.dir === 'east' ? door.x - 90 : door.x + (i - (entry.count - 1) / 2) * 54;
      const baseY = door.dir === 'east' ? door.y + (i - (entry.count - 1) / 2) * 46 : door.y + 96 + (serial % 2) * 42;
      const spot = floorSpotNear(state, baseX, baseY, rnd, 20, 120);
      spawnMonster(state, entry.id, spot.x, spot.y, {
        aggro: true,
        attackCd: 0.7 + serial * 0.16,
        hpMult: entry.wardenEcho ? 1.35 : 1,
        speedMult: entry.wardenEcho ? 1.05 : 1,
        dmgMult: entry.wardenEcho ? 1.15 : 1,
        elite: entry.wardenEcho,
        label: entry.wardenEcho ? 'Warden Echo' : undefined,
        wardenEcho: entry.wardenEcho,
      });
      serial += 1;
    }
  }
}

export function spawnDoorReward(state, door) {
  const reward = doorRewardPickup(state, door);
  const rnd = createRandom(hashSeed(state.seed, state.chamber, 500 + door.index * 13));
  const baseX = door.dir === 'east' ? door.x - 110 : door.x;
  const baseY = door.dir === 'east' ? door.y : door.y + 118;
  const spot = floorSpotNear(state, baseX, baseY, rnd, 10, 70);
  if (reward.kind === 'relic') {
    spawnPickup(state, 'relic', spot.x, spot.y, { id: nextRelicId(state, 0) });
  } else {
    spawnPickup(state, reward.kind, spot.x, spot.y, reward.data);
  }
  door.rewardClaimed = true;
}

export function finishChamber(state) {
  if (state.chamber >= LAST_CHAMBER) {
    state.victory = true;
    emit(state, 'victory', {});
    return true;
  }
  const from = state.chamber;
  const next = from + 1;
  emit(state, 'descend', { from, to: next });
  loadChamber(state, next);
  toast(state, `CHAMBER ${next} · ${state.tier.name.toUpperCase()}`, 'bronze', 2.2);
  emit(state, 'chamber', { chamber: next, tier: state.tier.n });
  return true;
}

export function interact(state) {
  if (state.dead || state.victory || state.inventoryOpen || state.paused) return false;
  const h = state.hero;
  const w = state.warden;
  if (w) {
    if (!w.dead) {
      toast(state, `${w.name} bars the way — break the bell!`, 'ember', 1.8);
      emit(state, 'deny', { what: 'warden' });
      return false;
    }
    if (state.exit && state.exit.open && Math.hypot(h.x - state.exit.x, h.y - state.exit.y) < 125) {
      if (state.monsters.length > 0) {
        toast(state, "The warden's choir still stands", 'ember', 1.6);
        emit(state, 'deny', { what: 'choir' });
        return false;
      }
      return finishChamber(state);
    }
    return false;
  }
  let best = null;
  let bestD = Infinity;
  for (const d of state.doors) {
    const dist = Math.hypot(h.x - d.x, h.y - d.y);
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  if (!best || bestD > 108) return false;
  if (best.sealed) {
    toast(state, "The warden's seal holds this door", 'ember', 1.6);
    emit(state, 'deny', { what: 'seal' });
    return false;
  }
  if (!best.opened) {
    const check = canPayDoor(state, best);
    if (!check.ok) {
      toast(state, check.reason, 'ember', 1.8);
      emit(state, 'deny', { what: 'price' });
      return false;
    }
    const paid = payDoor(state, best);
    if (!paid.ok) {
      toast(state, paid.reason, 'ember', 1.8);
      return false;
    }
    if (state.dead) return true;
    best.opened = true;
    state.stats.doors += 1;
    spawnDoorThreat(state, best);
    spawnDoorReward(state, best);
    const summary = doorSummary(state, best);
    emit(state, 'doorOpen', { side: best.side, price: paid.price, name: best.gambit.name });
    toast(state, `DOOR OPENED · ${summary.priceText} · ${best.gambit.behind}`, 'bronze', 2.6);
    burst(state, best.x, best.y - 30, { count: 24, color: '#e6c27a', color2: '#8fd0bb', speed: 180, life: 0.8, size: 3, kind: 'mote' });
    shake(state, 6);
    state.hitstop = Math.max(state.hitstop ?? 0, 0.03);
    updatePrompt(state);
    return true;
  }
  if (best.side === 'side') {
    toast(state, 'The side door stands open', 'muted', 1.3);
    emit(state, 'deny', { what: 'side' });
    return false;
  }
  if (state.monsters.length > 0) {
    toast(state, 'Clear the chamber before descending', 'ember', 1.6);
    emit(state, 'deny', { what: 'clear' });
    return false;
  }
  return finishChamber(state);
}

export function updatePrompt(state) {
  state.prompt = null;
  if (state.dead || state.victory || state.inventoryOpen || state.paused) return;
  const h = state.hero;
  const w = state.warden;
  if (w) {
    if (w.dead && state.exit?.open && Math.hypot(h.x - state.exit.x, h.y - state.exit.y) < 125) {
      const blocked = state.monsters.length > 0;
      state.prompt = {
        kind: 'exit',
        title: state.exit.kind === 'heart' ? 'RING THE HEART BELL' : 'DESCEND THE WARDEN STAIR',
        key: 'E',
        tone: 'bronze',
        canPay: !blocked,
        reason: blocked ? "Clear the warden's choir first" : '',
        lines: blocked ? ["The warden's choir still stands"] : [state.exit.kind === 'heart' ? 'End the hundred bells' : `Enter chamber ${state.chamber + 1}`],
      };
    }
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const d of state.doors) {
    const dist = Math.hypot(h.x - d.x, h.y - d.y);
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  if (!best || bestD > 112) return;
  if (best.sealed) {
    state.prompt = { kind: 'door', door: best, title: 'SEALED BY THE WARDEN', key: 'E', tone: 'ember', canPay: false, reason: 'Break the warden first', lines: [] };
    return;
  }
  const summary = doorSummary(state, best);
  if (!best.opened) {
    const check = canPayDoor(state, best);
    state.prompt = {
      kind: 'door',
      door: best,
      title: `OPEN · ${summary.name.toUpperCase()}`,
      key: 'E',
      tone: check.ok ? 'bronze' : 'ember',
      canPay: check.ok,
      reason: check.reason,
      summary,
      lines: [`Pay ${summary.priceText}`, `Behind: ${summary.behind} · ${summary.threat}`, `Reward: ${summary.reward}`],
    };
    return;
  }
  if (best.side === 'side') {
    state.prompt = { kind: 'door', door: best, title: `${summary.name.toUpperCase()} · OPEN`, key: 'E', tone: 'muted', canPay: false, reason: 'Side door opened', lines: [`Reward: ${summary.reward}`] };
    return;
  }
  const blocked = state.monsters.length > 0;
  state.prompt = {
    kind: 'exit',
    door: best,
    title: blocked ? 'CHAMBER NOT CLEAR' : `DESCEND · CHAMBER ${state.chamber + 1}`,
    key: 'E',
    tone: blocked ? 'ember' : 'verdigris',
    canPay: !blocked,
    reason: blocked ? 'Clear the chamber first' : '',
    lines: blocked ? [`${state.monsters.length} still stand`] : [`Enter ${state.tier.n < 10 && tierFor(state.chamber + 1).n !== state.tier.n ? 'the next tier' : 'the next chamber'}`],
  };
}

function updateCamera(state, dt) {
  const cam = state.camera;
  if (state.cameraOverride) {
    cam.x = state.cameraOverride.x;
    cam.y = state.cameraOverride.y;
    cam.zoom = state.cameraOverride.zoom ?? CAMERA.zoom;
    return;
  }
  const h = state.hero;
  const zoom = CAMERA.zoom;
  const tx = h.x + Math.cos(h.facing) * 24;
  const ty = h.y - 52 + Math.sin(h.facing) * 18;
  const k = Math.min(1, dt * CAMERA.smooth);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.zoom += (zoom - cam.zoom) * k;
  const halfW = VIEW.width / (2 * cam.zoom);
  const halfH = VIEW.height / (2 * cam.zoom);
  const mapW = state.map.w * TILE;
  const mapH = state.map.h * TILE;
  cam.x = Math.max(halfW - 40, Math.min(mapW - halfW + 40, cam.x));
  cam.y = Math.max(halfH - 20, Math.min(mapH - halfH + 20, cam.y));
}

export function stepGame(state, dt, input = {}) {
  if (state.dead || state.victory || state.paused || state.inventoryOpen) return;
  state.time += dt;
  state.chamberTime += dt;
  state.stats.time += dt;
  state.hudPulse += dt;
  updateBell(state, dt);
  stepCombat(state, dt, input);
  const h = state.hero;
  revealExplored(state, h.x, h.y, 260 + (state.mods.mapRadius ?? 0));
  updateCamera(state, dt);
  updatePrompt(state);
  if (state.bossIntro) {
    state.bossIntro.t -= dt;
    if (state.bossIntro.t <= 0) state.bossIntro = null;
  }
  state.cleared = state.monsters.length === 0 && (!state.warden || state.warden.dead);
}

export { tollBell, nextWarden, priceFor, REWARD_LABEL, REWARD_AMOUNT };
