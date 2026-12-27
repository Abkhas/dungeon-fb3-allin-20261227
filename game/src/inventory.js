// The relic satchel and four gear slots. Relics change the body and the bell; negative-year
// relics buy years back the moment they are picked up, and a door priced in gear takes the
// last equipped relic.

import { AGE, BELL, HERO } from './config.js';
import { RELICS, relicById, sumMods } from './relics.js';
import { emit, toast, floatText, burst } from './fx.js';

export function maxBellCharges(state) {
  return BELL.maxCharges + (state.mods?.chargesAdd ?? 0);
}

export function recomputeMods(state) {
  const hero = state.hero;
  const oldMax = hero.maxHp || HERO.hp;
  const mods = sumMods(state.equipped);
  state.mods = mods;
  const maxHp = Math.max(20, HERO.hp + mods.maxHpAdd);
  hero.maxHp = maxHp;
  if (maxHp > oldMax) hero.hp = Math.min(maxHp, hero.hp + (maxHp - oldMax));
  else hero.hp = Math.min(hero.hp, maxHp);
  hero.charges = Math.min(hero.charges, maxBellCharges(state));
  return mods;
}

export function satchelIds(state) {
  return state.owned.filter((id) => !state.equipped.includes(id));
}

export function addRelic(state, id, opts = {}) {
  const relic = relicById(id);
  if (!relic) return { ok: false };
  const hero = state.hero;
  if (state.owned.includes(id)) {
    const from = hero.age;
    hero.age = Math.max(AGE.min, hero.age - 2);
    state.ageFlash = { from, to: hero.age, t: 1.8, ttl: 1.8 };
    emit(state, 'pickup', { kind: 'years' });
    toast(state, `${relic.name} melts to dust — 2 years returned`, 'verdigris');
    burst(state, hero.x, hero.y - 20, { count: 12, color: '#8fd0bb', speed: 90, life: 0.6, kind: 'mote' });
    return { ok: true, duplicate: true };
  }
  state.owned.push(id);
  const fromAge = hero.age;
  if (relic.years) {
    hero.age = Math.max(AGE.min, Math.min(AGE.dieAt, hero.age + relic.years));
    if (relic.years < 0) state.ageFlash = { from: fromAge, to: hero.age, t: 2.0, ttl: 2.0 };
  }
  let equipped = false;
  if (state.equipped.length < HERO.gearSlots) {
    state.equipped.push(id);
    equipped = true;
  }
  recomputeMods(state);
  if (equipped && relic.mods.chargesAdd) {
    hero.charges = Math.min(maxBellCharges(state), hero.charges + relic.mods.chargesAdd);
  }
  if (!opts.silent) {
    emit(state, 'pickup', { kind: 'relic', id });
    const yearsNote = relic.years < 0 ? ` · ${-relic.years} years returned` : '';
    toast(state, `RELIC · ${relic.name} — ${relic.blurb}${yearsNote}`, relic.years < 0 ? 'verdigris' : 'bronze', 3.0);
    floatText(state, hero.x, hero.y - 64, relic.name, relic.years < 0 ? '#8fd0bb' : '#e6c27a', 1.4, 22);
    burst(state, hero.x, hero.y - 18, { count: 22, color: '#e6c27a', color2: '#8fd0bb', speed: 150, life: 0.8, kind: 'mote' });
  }
  return { ok: true, equipped };
}

export function equipRelic(state, id) {
  if (!state.owned.includes(id) || state.equipped.includes(id)) return false;
  if (state.equipped.length >= HERO.gearSlots) state.equipped.shift();
  state.equipped.push(id);
  recomputeMods(state);
  const relic = relicById(id);
  if (relic?.mods.chargesAdd) state.hero.charges = Math.min(maxBellCharges(state), state.hero.charges + relic.mods.chargesAdd);
  emit(state, 'equip', { id });
  toast(state, `EQUIPPED · ${relic?.name ?? id}`, 'bronze', 1.4);
  return true;
}

export function unequipRelic(state, id) {
  const at = state.equipped.indexOf(id);
  if (at < 0) return false;
  state.equipped.splice(at, 1);
  recomputeMods(state);
  emit(state, 'equip', { id });
  toast(state, `STOWED · ${relicById(id)?.name ?? id}`, 'muted', 1.2);
  return true;
}

export function toggleRelic(state, id) {
  if (state.equipped.includes(id)) return unequipRelic(state, id);
  return equipRelic(state, id);
}

export function sacrificeRelic(state) {
  if (state.equipped.length === 0) return null;
  const id = state.equipped.pop();
  recomputeMods(state);
  return id;
}

/** The next relic the tower gives up, in a stable order with an offset for variety. */
export function nextRelicId(state, offset = 0) {
  const unowned = RELICS.filter((r) => !state.owned.includes(r.id));
  if (unowned.length === 0) return RELICS[Math.abs(offset) % RELICS.length].id;
  return unowned[Math.abs(offset) % unowned.length].id;
}
