// The ten tiers of the tower, about eleven chambers each: 108 chambers in all, so tier 1 holds
// chambers 1-10 and tier 10 runs to the last chamber. The wardens at 36, 72 and 108 stand on
// tiers 4, 7 and 10. Each tier carries its own air, its own difficulty numbers and its own
// chamber names.

export const CHAMBERS_PER_TIER = 10.8;

export const TIERS = [
  { n: 1, name: 'The Vestry', air: '#3a2a1e', haze: '#2a1f18', hp: 1.0, dmg: 1.0, count: 4, elites: 0, loot: 3, freeze: 1.0, names: ['Vestry of Coats', 'Rope Loft', 'Cold Font', 'Candle Cloister'] },
  { n: 2, name: 'The Drowned Steps', air: '#26302f', haze: '#1b2524', hp: 1.16, dmg: 1.1, count: 5, elites: 0, loot: 3, freeze: 1.0, names: ['Flood Stair', 'Bride Chapel', 'Mud Landing', 'Silt Door'] },
  { n: 3, name: 'The Choir Below', air: '#332a35', haze: '#241d27', hp: 1.34, dmg: 1.22, count: 6, elites: 0, loot: 3, freeze: 1.0, names: ['Broken Choir', 'Loft of Teeth', 'Hymn Vault', 'Throat Stair'] },
  { n: 4, name: 'The Verdigris Ward', air: '#22322e', haze: '#182422', hp: 1.55, dmg: 1.36, count: 6, elites: 1, loot: 4, freeze: 1.0, names: ['Copper Ward', 'Patina Hall', 'Green Seam', 'Warden Gate'] },
  { n: 5, name: 'The Ash Gallery', air: '#33241d', haze: '#241a15', hp: 1.78, dmg: 1.5, count: 7, elites: 1, loot: 4, freeze: 1.0, names: ['Ash Gallery', 'Soot Walk', 'Ember Cloister', 'Kiln Mouth'] },
  { n: 6, name: 'The Bone Belfry', air: '#2e2a22', haze: '#211e18', hp: 2.02, dmg: 1.66, count: 8, elites: 1, loot: 4, freeze: 1.0, names: ['Bone Belfry', 'Marrow Walk', 'Rib Arcade', 'Toll Chamber'] },
  { n: 7, name: 'The Hundred Stair', air: '#2b2530', haze: '#1f1b24', hp: 2.3, dmg: 1.84, count: 8, elites: 2, loot: 4, freeze: 1.0, names: ['Hundred Stair', 'Step of Names', 'Kettle Landing', 'Long Count'] },
  { n: 8, name: 'The Hollow Crown', air: '#302528', haze: '#221a1d', hp: 2.62, dmg: 2.04, count: 9, elites: 2, loot: 5, freeze: 1.0, names: ['Hollow Crown', 'Crown Vault', 'Silent Court', 'Regent Door'] },
  { n: 9, name: 'The Last Rope', air: '#26262b', haze: '#1a1a1e', hp: 2.98, dmg: 2.28, count: 10, elites: 2, loot: 5, freeze: 1.0, names: ['Last Rope', 'Frayed Hall', 'Drop Chamber', 'Noose Gallery'] },
  { n: 10, name: 'The Belfry Heart', air: '#332019', haze: '#241610', hp: 3.4, dmg: 2.55, count: 11, elites: 3, loot: 5, freeze: 1.0, names: ['Belfry Heart', 'Iron Throat', 'The Hundred', 'Heart Chamber'] },
];

export const LAST_CHAMBER = 108;

export function tierFor(chamber) {
  const index = Math.min(TIERS.length - 1, Math.max(0, Math.floor((chamber + 0.7) / CHAMBERS_PER_TIER)));
  return TIERS[index];
}

/** A chamber's name: its tier's names cycle, so a floor reads as one place with many rooms. */
export function chamberName(chamber, random) {
  const tier = tierFor(chamber);
  const local = Math.floor((chamber - 1) % CHAMBERS_PER_TIER);
  const base = tier.names[local % tier.names.length];
  if (local < tier.names.length) return base;
  const suffix = ['Lower', 'Upper', 'Inner', 'Outer', 'Back'];
  return `${base} ${suffix[(local - tier.names.length + Math.floor(random() * 2)) % suffix.length]}`;
}
