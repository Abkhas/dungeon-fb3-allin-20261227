// The ten dead things that walk the tower, as data: what they cost, how far they reach, how long
// they telegraph a blow, and which tier first holds them. combat.js runs them; render.js draws them.

export const MONSTERS = [
  { id: 'rat', name: 'Candle Rat', hp: 16, speed: 128, radius: 11, damage: 5, windup: 0.34, reach: 30, tier: 1, shape: 'rat', weight: 26 },
  { id: 'wretch', name: 'Mud Wretch', hp: 30, speed: 84, radius: 14, damage: 8, windup: 0.5, reach: 34, tier: 1, shape: 'wretch', weight: 24 },
  { id: 'bride', name: 'Bog Bride', hp: 26, speed: 70, radius: 13, damage: 9, windup: 0.62, reach: 260, tier: 2, shape: 'bride', weight: 18, ranged: true },
  { id: 'hound', name: 'Rust Hound', hp: 24, speed: 176, radius: 12, damage: 10, windup: 0.28, reach: 40, tier: 2, shape: 'hound', weight: 18, lunge: 330 },
  { id: 'chorister', name: 'Bone Chorister', hp: 34, speed: 62, radius: 13, damage: 7, windup: 0.7, reach: 300, tier: 3, shape: 'chorister', weight: 13, ranged: true },
  { id: 'wisp', name: 'Chime Wisp', hp: 18, speed: 150, radius: 10, damage: 6, windup: 0.4, reach: 210, tier: 3, shape: 'wisp', weight: 14, ranged: true, floats: true },
  { id: 'thief', name: 'Bell Thief', hp: 28, speed: 142, radius: 12, damage: 4, windup: 0.36, reach: 44, tier: 4, shape: 'thief', weight: 12, stealsYears: true },
  { id: 'acolyte', name: 'Hollow Acolyte', hp: 40, speed: 96, radius: 14, damage: 11, windup: 0.55, reach: 52, tier: 5, shape: 'acolyte', weight: 12 },
  { id: 'reaver', name: 'Stone Reaver', hp: 62, speed: 78, radius: 17, damage: 15, windup: 0.66, reach: 62, tier: 6, shape: 'reaver', weight: 9, elite: true },
  { id: 'knight', name: 'Hollow Knight', hp: 74, speed: 112, radius: 16, damage: 14, windup: 0.46, reach: 58, tier: 8, shape: 'knight', weight: 8, elite: true },
];

const BY_ID = new Map(MONSTERS.map((m) => [m.id, m]));

export function monsterType(id) {
  return BY_ID.get(id);
}

/** Which archetypes a tier may spawn, weighted; deeper tiers hold more of the cruel ones. */
export function rosterForTier(tier) {
  return MONSTERS.filter((m) => m.tier <= tier && (tier >= 6 || !m.elite || tier - m.tier >= 2));
}
