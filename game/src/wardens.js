// The three named wardens. Each one keeps a bell and rings it at you: while it winds up a ring the
// screen darkens, and if the ring lands you age two years and stand frozen for a moment. Hit it
// during the wind-up and the ring breaks. They wait at chambers 36, 72 and 108: the middle of
// tiers 4 and 7, then the last chamber of all.

export const WARDENS = [
  {
    id: 'ostrey',
    name: 'Ostrey the Fane',
    title: 'First Warden of the Bell',
    chamber: 36,
    hp: 620,
    speed: 74,
    radius: 26,
    damage: 17,
    windup: 0.52,
    reach: 78,
    ringEvery: 7.5,
    ringWindup: 1.35,
    ringYears: 2,
    ringFreeze: 0.75,
    tint: '#c39a52',
    taunt: 'You rang before you were born. Ring again and I will take the rest.',
  },
  {
    id: 'kettlebone',
    name: 'Kettlebone',
    title: 'Warden of the Ash Stair',
    chamber: 72,
    hp: 1080,
    speed: 92,
    radius: 27,
    damage: 21,
    windup: 0.44,
    reach: 86,
    ringEvery: 6.2,
    ringWindup: 1.2,
    ringYears: 3,
    ringFreeze: 0.9,
    tint: '#8fd0bb',
    taunt: 'I have heard a thousand hands. None of them let go in time.',
  },
  {
    id: 'hundred',
    name: 'The Hundred',
    title: 'Warden of the Hundred Bells',
    chamber: 108,
    hp: 1850,
    speed: 104,
    radius: 30,
    damage: 26,
    windup: 0.38,
    reach: 96,
    ringEvery: 5.2,
    ringWindup: 1.05,
    ringYears: 4,
    ringFreeze: 1.05,
    tint: '#e8894a',
    taunt: 'Every year you spent is mine. Come and count them.',
  },
];

export function wardenForChamber(chamber) {
  return WARDENS.find((w) => w.chamber === chamber) ?? null;
}

/** The next warden still ahead of `chamber`, for the HUD's promise of what is coming. */
export function nextWarden(chamber) {
  return WARDENS.find((w) => w.chamber > chamber) ?? null;
}
