// The 36 priced door gambits: choosing the three doors of a chamber, showing the price in years,
// HP or a gear slot, and paying it. The price is always visible before the door is touched.

import { AGE } from './config.js';
import { GAMBITS, THREAT_WORDS } from './gambits.js';
import { hashSeed } from './rng.js';
import { sacrificeRelic } from './inventory.js';
import { emit, toast, floatText, burst, shake } from './fx.js';

const PURE_YEARS = GAMBITS.filter((g) => g.price.years > 0 && g.price.hp === 0 && g.price.slot === 0);
const PURE_HP = GAMBITS.filter((g) => g.price.hp > 0 && g.price.years === 0 && g.price.slot === 0);
const SLOT_OR_MIXED = GAMBITS.filter((g) => g.price.slot > 0 || (g.price.years > 0 && g.price.hp > 0));

export const REWARD_AMOUNT = { years: 3, hp: 20, charge: 1 };
export const REWARD_LABEL = { relic: 'RELIC', years: 'YEARS BACK', charge: 'BELL CHARGE', hp: 'VIGOR' };

const BEHIND_IDS = {
  rat: 'rat', rats: 'rat', 'candle rat': 'rat', 'candle rats': 'rat',
  wretch: 'wretch', wretches: 'wretch', 'mud wretch': 'wretch', 'mud wretches': 'wretch',
  bride: 'bride', brides: 'bride', 'bog bride': 'bride', 'bog brides': 'bride',
  hound: 'hound', hounds: 'hound', 'rust hound': 'hound', 'rust hounds': 'hound',
  chorister: 'chorister', choristers: 'chorister', 'bone chorister': 'chorister', 'bone choristers': 'chorister',
  wisp: 'wisp', wisps: 'wisp', 'chime wisp': 'wisp', 'chime wisps': 'wisp',
  thief: 'thief', thieves: 'thief', 'bell thief': 'thief', 'bell thieves': 'thief',
  acolyte: 'acolyte', acolytes: 'acolyte', 'hollow acolyte': 'acolyte', 'hollow acolytes': 'acolyte',
  reaver: 'reaver', reavers: 'reaver', 'stone reaver': 'reaver', 'stone reavers': 'reaver',
  knight: 'knight', knights: 'knight', 'hollow knight': 'knight', 'hollow knights': 'knight',
  warden: 'reaver',
};

/** Turn "1 Bell Thief, 2 Wisps" into real spawns. A named Warden is an elite echo. */
export function parseBehind(behind) {
  const out = [];
  for (const part of String(behind).split(',')) {
    const match = part.trim().match(/^(\d+)\s+(.+)$/);
    if (!match) continue;
    const count = Number.parseInt(match[1], 10);
    const name = match[2].trim().toLowerCase();
    const id = BEHIND_IDS[name];
    if (!id) continue;
    out.push({ id, count, wardenEcho: name === 'warden' });
  }
  return out;
}

/**
 * Pick the three gambits of a chamber: the two north doors always price one in years and one in
 * HP, and the east side door carries a gear-slot or mixed price. All 36 gambits are cycled
 * across the 120 chambers. Chamber 1 is fixed so the first fork teaches the choice.
 */
export function chooseChamberGambits(seed, chamber, override = null) {
  if (Array.isArray(override) && override.length >= 3) {
    return override.slice(0, 3).map((g) => (typeof g === 'string' ? GAMBITS.find((x) => x.id === g) : g));
  }
  if (chamber === 1) {
    return ['tollgate', 'bloodward', 'tithedoor'].map((id) => GAMBITS.find((g) => g.id === id));
  }
  const left = PURE_YEARS[hashSeed(seed, chamber, 11) % PURE_YEARS.length];
  const right = PURE_HP[hashSeed(seed, chamber, 23) % PURE_HP.length];
  const side = SLOT_OR_MIXED[hashSeed(seed, chamber, 37) % SLOT_OR_MIXED.length];
  return [left, right, side];
}

export function priceFor(gambit, discount = 0) {
  const d = Math.max(0, Math.min(0.6, discount || 0));
  const years = gambit.price.years > 0 ? Math.max(1, Math.round(gambit.price.years * (1 - d))) : 0;
  const hp = gambit.price.hp > 0 ? Math.max(1, Math.round(gambit.price.hp * (1 - d))) : 0;
  return { years, hp, slot: gambit.price.slot };
}

export function priceParts(price) {
  const parts = [];
  if (price.years > 0) parts.push({ kind: 'years', value: price.years, text: `${price.years} YEAR${price.years === 1 ? '' : 'S'}` });
  if (price.hp > 0) parts.push({ kind: 'hp', value: price.hp, text: `${price.hp} HP` });
  if (price.slot > 0) parts.push({ kind: 'slot', value: price.slot, text: `${price.slot} GEAR SLOT${price.slot === 1 ? '' : 'S'}` });
  return parts;
}

export function priceText(price) {
  return priceParts(price).map((p) => p.text).join(' + ') || 'FREE';
}

export function priceColor(kind) {
  if (kind === 'years') return '#e6c27a';
  if (kind === 'hp') return '#f08a4b';
  return '#8fd0bb';
}

export function rewardText(reward) {
  return REWARD_LABEL[reward] ?? String(reward).toUpperCase();
}

export function threatText(gambit) {
  return String(THREAT_WORDS[gambit.threat] ?? '').toUpperCase();
}

export function canPayDoor(state, door) {
  const price = priceFor(door.gambit, state.mods.doorDiscount);
  if (price.years > 0 && state.hero.age + price.years >= AGE.dieAt) {
    return { ok: false, price, reason: 'That toll would take your hundredth year' };
  }
  if (price.hp > 0 && state.hero.hp <= 1) {
    return { ok: false, price, reason: 'No blood left to pay' };
  }
  if (price.slot > 0 && state.equipped.length === 0) {
    return { ok: false, price, reason: 'No equipped gear to surrender' };
  }
  return { ok: true, price, reason: '' };
}

export function payDoor(state, door) {
  const check = canPayDoor(state, door);
  if (!check.ok) return check;
  const { price } = check;
  const h = state.hero;
  const paid = [];
  let sacrificed = null;
  if (price.years > 0) {
    const from = h.age;
    h.age = Math.min(AGE.dieAt, h.age + price.years);
    state.ageFlash = { from, to: h.age, t: 2.2, ttl: 2.2 };
    state.stats.yearsPaid += price.years;
    paid.push(`${price.years} year${price.years === 1 ? '' : 's'}`);
  }
  if (price.hp > 0) {
    h.hp = Math.max(1, h.hp - price.hp);
    h.hitFlash = 0.3;
    state.stats.hpPaid += price.hp;
    paid.push(`${price.hp} HP`);
  }
  if (price.slot > 0) {
    sacrificed = sacrificeRelic(state);
    if (!sacrificed) return { ok: false, price, reason: 'No equipped gear to surrender' };
    paid.push('a gear slot');
  }
  emit(state, 'doorPay', { price, sacrificed });
  shake(state, 5);
  if (h.age >= AGE.dieAt) {
    state.dead = true;
    state.deathCause = 'years';
    emit(state, 'death', { cause: 'years' });
  }
  return { ok: true, price, sacrificed, paid };
}

export function doorRewardPickup(state, door) {
  const reward = door.gambit.reward;
  if (reward === 'years') return { kind: 'years', data: { amount: REWARD_AMOUNT.years } };
  if (reward === 'hp') return { kind: 'heal', data: { amount: REWARD_AMOUNT.hp } };
  if (reward === 'charge') return { kind: 'charge', data: { amount: REWARD_AMOUNT.charge } };
  return { kind: 'relic', data: { id: null } };
}

export function doorSummary(state, door) {
  const price = priceFor(door.gambit, state.mods.doorDiscount);
  return {
    price,
    priceText: priceText(price),
    behind: door.gambit.behind,
    threat: threatText(door.gambit),
    reward: rewardText(door.gambit.reward),
    name: door.gambit.name,
  };
}

export { PURE_YEARS, PURE_HP, SLOT_OR_MIXED };
