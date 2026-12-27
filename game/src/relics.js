// The 24 relics. A relic is a passive change to the body and the bell, and some carry one charge
// that Q spends. Years relics pay the debt back: the only way to buy time after a toll.
// `mods` is merged onto the hero's base numbers; `years` is applied once, on pickup.

export const RELICS = [
  { id: 'hourglass', name: 'Ashen Hourglass', years: -7, blurb: 'Seven years run back into you.', mods: {} },
  { id: 'tithe', name: 'Tithe of Years', years: -12, blurb: 'Twelve years, given up by someone else.', mods: { speedMult: 0.94 } },
  { id: 'ledger', name: "Warden's Ledger", years: -5, blurb: 'A page torn out of a life.', mods: { maxHpAdd: 12 } },
  { id: 'cradle', name: 'Cradle Bell', years: -4, blurb: 'A small bell that remembers being young.', mods: { freezeAdd: 0.4 } },
  { id: 'clapper', name: 'Iron Clapper', years: 0, blurb: 'Heavier swing, heavier hand.', mods: { damageMult: 1.28 } },
  { id: 'rope', name: 'Tarred Rope', years: 0, blurb: 'The bell answers a half second faster.', mods: { freezeAdd: 0.6, tollLock: -0.1 } },
  { id: 'censer', name: 'Verdigris Censer', years: 0, blurb: 'Smoke that eats what it touches.', mods: { damageMult: 1.15, reachAdd: 12 } },
  { id: 'greaves', name: 'Bellmetal Greaves', years: 0, blurb: 'You walk like a falling weight.', mods: { speedMult: 1.14 } },
  { id: 'plate', name: 'Rusted Gorget', years: 0, blurb: 'The first blow each chamber is a lesson.', mods: { armor: 3 } },
  { id: 'lantern', name: 'Widow Lantern', years: 0, blurb: 'Light reaches further than your arm.', mods: { lightAdd: 110 } },
  { id: 'ring', name: 'Ring of Nine', years: 0, blurb: 'Nine small bells, one more charge.', mods: { chargesAdd: 1 } },
  { id: 'key', name: 'Vestry Key', years: 0, blurb: 'Doors cost you less than they should.', mods: { doorDiscount: 0.34 } },
  { id: 'tooth', name: 'Warden Tooth', years: 0, blurb: 'Every kill feeds you a little.', mods: { lifesteal: 2 } },
  { id: 'shard', name: 'Ice Shard', years: 0, blurb: 'Frozen things stay frozen longer.', mods: { freezeAdd: 0.9 } },
  { id: 'boots', name: 'Mute Boots', years: 0, blurb: 'Nothing hears you come.', mods: { aggroRange: -90 } },
  { id: 'chalk', name: 'Chalk Stub', years: 0, blurb: 'The floor remembers more of itself.', mods: { mapRadius: 220 } },
  { id: 'coin', name: 'Grave Coin', years: 0, blurb: 'Loot glitters from further off.', mods: { lootMagnet: 150 } },
  { id: 'veil', name: 'Mourning Veil', years: 0, blurb: 'Blows land softer on you.', mods: { armor: 2, maxHpAdd: 8 } },
  { id: 'hammer', name: 'Sexton Hammer', years: 0, blurb: 'A longer reach and a meaner edge.', mods: { reachAdd: 20, damageMult: 1.1 } },
  { id: 'marrow', name: 'Marrow Candle', years: 0, blurb: 'Your body forgives more.', mods: { maxHpAdd: 22 } },
  { id: 'spur', name: 'Bronze Spur', years: 0, blurb: 'Strike again sooner.', mods: { cooldownMult: 0.82 } },
  { id: 'crown', name: 'Cracked Crown', years: -3, blurb: 'Kingship is three years cheaper.', mods: { damageMult: 1.2, speedMult: 0.96 } },
  { id: 'bell', name: 'Second Bell', years: 0, blurb: 'Two charges at every chamber.', mods: { chargesPerChamber: 1 } },
  { id: 'glass', name: 'Hourglass Glass', years: 0, blurb: 'The bell rings the dead back a step.', mods: { knockOnToll: 120, freezeAdd: 0.3 } },
];

const BY_ID = new Map(RELICS.map((r) => [r.id, r]));

export function relicById(id) {
  return BY_ID.get(id);
}

export const BASE_HERO = {
  damageMult: 1,
  reachAdd: 0,
  speedMult: 1,
  maxHpAdd: 0,
  armor: 0,
  lightAdd: 0,
  chargesAdd: 0,
  chargesPerChamber: 0,
  freezeAdd: 0,
  tollLock: 0,
  doorDiscount: 0,
  lifesteal: 0,
  aggroRange: 0,
  mapRadius: 0,
  lootMagnet: 0,
  cooldownMult: 1,
  knockOnToll: 0,
};

/** Base numbers with every equipped relic folded in; called when the inventory changes. */
export function sumMods(equipped) {
  const total = { ...BASE_HERO };
  for (const id of equipped) {
    const relic = BY_ID.get(id);
    if (!relic) continue;
    for (const key of Object.keys(relic.mods)) total[key] += relic.mods[key];
  }
  return total;
}
