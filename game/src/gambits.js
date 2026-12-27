// The 36 door gambits. A door never opens for free: the price is printed on the frame before you
// touch it, and it is paid in years, in blood, or in a hand free of gear. `behind` says what the
// door is hiding, in words the player reads before deciding. threat 1-3 is what the fight feels
// like; reward is what waits inside on top of the chamber.

export const GAMBITS = [
  { id: 'tollgate', name: 'Tollgate', price: { years: 3, hp: 0, slot: 0 }, behind: '2 Bog Brides', threat: 2, reward: 'charge' },
  { id: 'bloodward', name: 'Blood Ward', price: { years: 0, hp: 18, slot: 0 }, behind: '3 Candle Rats', threat: 1, reward: 'hp' },
  { id: 'tithedoor', name: 'Tithe Door', price: { years: 0, hp: 0, slot: 1 }, behind: '1 Bell Thief, 2 Wisps', threat: 2, reward: 'relic' },
  { id: 'brideprice', name: 'Bride Price', price: { years: 5, hp: 0, slot: 0 }, behind: '3 Bog Brides', threat: 3, reward: 'years' },
  { id: 'sexton', name: "Sexton's Due", price: { years: 2, hp: 10, slot: 0 }, behind: '1 Hollow Acolyte', threat: 2, reward: 'relic' },
  { id: 'ashgate', name: 'Ash Gate', price: { years: 0, hp: 24, slot: 0 }, behind: '2 Rust Hounds', threat: 2, reward: 'charge' },
  { id: 'mute', name: 'Mute Threshold', price: { years: 4, hp: 0, slot: 0 }, behind: '1 Stone Reaver', threat: 3, reward: 'relic' },
  { id: 'lean', name: 'Lean Ward', price: { years: 0, hp: 12, slot: 0 }, behind: '4 Candle Rats', threat: 1, reward: 'hp' },
  { id: 'old', name: 'Old Debt', price: { years: 0, hp: 0, slot: 1 }, behind: '2 Bone Choristers', threat: 2, reward: 'years' },
  { id: 'cradle', name: 'Cradle Door', price: { years: 1, hp: 0, slot: 0 }, behind: '2 Mud Wretches', threat: 1, reward: 'hp' },
  { id: 'ropeway', name: 'Ropeway', price: { years: 0, hp: 20, slot: 0 }, behind: '2 Bell Thieves', threat: 2, reward: 'relic' },
  { id: 'verdigris', name: 'Verdigris Seal', price: { years: 3, hp: 8, slot: 0 }, behind: '3 Chime Wisps', threat: 2, reward: 'charge' },
  { id: 'iron', name: 'Iron Shut', price: { years: 0, hp: 0, slot: 1 }, behind: '1 Hollow Knight', threat: 3, reward: 'years' },
  { id: 'choir', name: 'Choir Loft', price: { years: 0, hp: 16, slot: 0 }, behind: '3 Bone Choristers', threat: 2, reward: 'relic' },
  { id: 'lantern', name: 'Lantern Wager', price: { years: 2, hp: 0, slot: 0 }, behind: '2 Rust Hounds', threat: 2, reward: 'hp' },
  { id: 'cold', name: 'Cold Threshold', price: { years: 6, hp: 0, slot: 0 }, behind: '1 Hollow Knight, 2 Wisps', threat: 3, reward: 'relic' },
  { id: 'wax', name: 'Wax Seal', price: { years: 0, hp: 14, slot: 0 }, behind: '2 Mud Wretches', threat: 1, reward: 'charge' },
  { id: 'belfry', name: 'Belfry Stair', price: { years: 0, hp: 0, slot: 1 }, behind: '2 Hollow Acolytes', threat: 3, reward: 'years' },
  { id: 'nine', name: 'Nine Bells', price: { years: 4, hp: 0, slot: 0 }, behind: '4 Chime Wisps', threat: 2, reward: 'charge' },
  { id: 'clapper', name: 'Clapper Ward', price: { years: 0, hp: 26, slot: 0 }, behind: '1 Stone Reaver, 2 Rats', threat: 3, reward: 'relic' },
  { id: 'grave', name: 'Grave Price', price: { years: 7, hp: 0, slot: 0 }, behind: '2 Hollow Knights', threat: 3, reward: 'years' },
  { id: 'sworn', name: 'Sworn Door', price: { years: 0, hp: 0, slot: 1 }, behind: '3 Rust Hounds', threat: 2, reward: 'hp' },
  { id: 'quiet', name: 'Quiet Ward', price: { years: 2, hp: 0, slot: 0 }, behind: '1 Bell Thief', threat: 1, reward: 'relic' },
  { id: 'heavy', name: 'Heavy Door', price: { years: 0, hp: 30, slot: 0 }, behind: '2 Stone Reavers', threat: 3, reward: 'charge' },
  { id: 'moth', name: 'Moth Curtain', price: { years: 1, hp: 6, slot: 0 }, behind: '3 Chime Wisps', threat: 1, reward: 'years' },
  { id: 'ringed', name: 'Ringed Door', price: { years: 5, hp: 0, slot: 0 }, behind: '1 Hollow Acolyte, 2 Brides', threat: 3, reward: 'relic' },
  { id: 'ash', name: 'Ash Price', price: { years: 0, hp: 0, slot: 1 }, behind: '4 Bone Choristers', threat: 3, reward: 'charge' },
  { id: 'gilded', name: 'Gilded Ward', price: { years: 3, hp: 0, slot: 0 }, behind: '2 Hollow Knights', threat: 3, reward: 'years' },
  { id: 'leper', name: "Leper's Toll", price: { years: 0, hp: 22, slot: 0 }, behind: '3 Bog Brides', threat: 2, reward: 'relic' },
  { id: 'last', name: 'Last Door', price: { years: 8, hp: 0, slot: 0 }, behind: '1 Warden', threat: 3, reward: 'years' },
  { id: 'candle', name: 'Candle Tax', price: { years: 2, hp: 4, slot: 0 }, behind: '2 Candle Rats, 1 Wretch', threat: 1, reward: 'hp' },
  { id: 'hollow', name: 'Hollow Ward', price: { years: 0, hp: 0, slot: 1 }, behind: '2 Hollow Knights', threat: 3, reward: 'relic' },
  { id: 'stair', name: 'Stair Price', price: { years: 4, hp: 0, slot: 0 }, behind: '3 Rust Hounds', threat: 2, reward: 'charge' },
  { id: 'bellrope', name: 'Bellrope Ward', price: { years: 0, hp: 18, slot: 0 }, behind: '1 Bell Thief, 2 Wisps', threat: 2, reward: 'years' },
  { id: 'verdant', name: 'Verdant Seal', price: { years: 6, hp: 0, slot: 0 }, behind: '1 Stone Reaver, 3 Rats', threat: 3, reward: 'relic' },
  { id: 'hundred', name: 'Hundred Bells', price: { years: 9, hp: 0, slot: 0 }, behind: '1 Warden, 2 Acolytes', threat: 3, reward: 'years' },
];

export const THREAT_WORDS = ['', 'light', 'mean', 'brutal'];

export function gambitById(id) {
  return GAMBITS.find((g) => g.id === id);
}

/** The cost of a gambit after the Vestry Key, as whole numbers. */
export function pricedCost(gambit, discount) {
  const years = Math.round(gambit.price.years * (1 - discount));
  const hp = Math.round(gambit.price.hp * (1 - discount));
  return { years, hp, slot: gambit.price.slot };
}
