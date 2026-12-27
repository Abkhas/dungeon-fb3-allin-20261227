// Tuning numbers, controls and the palette, in one place. World units are pixels; the logical
// view is a fixed 1280x800 box scaled to the window, so no rule depends on the screen size.

export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const TILE = 32;

/** The bell, the age and the body: the three numbers the whole game is priced in. */
export const BELL = {
  freeze: 3.0,
  wardenFreeze: 1.2,
  yearsPerToll: 1,
  startCharges: 3,
  chargePerChamber: 1,
  maxCharges: 9,
  ringRadius: 420,
  ringTime: 1.15,
  recovery: 0.55,
};

export const AGE = {
  start: 37,
  min: 18,
  dieAt: 100,
  giantFrom: 52,
  scalePerYear: 0.011,
};

export const HERO = {
  radius: 15,
  speed: 196,
  hp: 100,
  attackWindup: 0.06,
  attackActive: 0.12,
  attackCooldown: 0.36,
  attackArc: 1.15,
  attackReach: 84,
  attackDamage: 22,
  knockback: 190,
  iframes: 0.55,
  tollLock: 0.30,
  gearSlots: 4,
};

export const FLOOR = {
  width: 46,
  height: 34,
  wallHeight: 22,
};

export const LOOT = {
  pickupRadius: 34,
  magnetBase: 92,
  magnetSpeed: 380,
};

export const CAMERA = {
  zoom: 1.22,
  smooth: 6.5,
  titleZoom: 1.12,
};

/** Bell-bronze against verdigris, umber and bone: no other game's colours. */
export const PALETTE = {
  void: '#080605',
  deep: '#100c0a',
  floorA: '#2a2019',
  floorB: '#33261d',
  floorC: '#241b15',
  grout: '#171009',
  wallTop: '#4a3a2b',
  wallFace: '#2b2018',
  wallEdge: '#6b533a',
  bronze: '#c39a52',
  bronzeLight: '#e6c27a',
  bronzeDark: '#7d5f2e',
  bronzeDeep: '#4c381a',
  verdigris: '#4e8f7d',
  verdigrisPale: '#8fd0bb',
  verdigrisDeep: '#23473f',
  bone: '#e9dcc2',
  boneDim: '#b9aa90',
  ember: '#e8894a',
  emberBright: '#ffb36b',
  emberDeep: '#8a3b1f',
  ice: '#a9e4f2',
  iceDeep: '#4a8fa8',
  blood: '#a83232',
  bloodDeep: '#5e1b1b',
  shadow: '#050403',
  text: '#f0e6d2',
  muted: '#a89a86',
  panel: '#171210',
  panel2: '#241b15',
  panel3: '#0e0b09',
  gold: '#e2b35e',
  white: '#fff4de',
};

export const FONT = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const FONT_MONO = '"Consolas", "DejaVu Sans Mono", monospace';

/** The controls shown in the HUD, title, pause and dossier. */
export const CONTROLS = [
  ['WASD', 'move'],
  ['MOUSE', 'aim / swing'],
  ['E', 'open / descend'],
  ['Q', 'toll bell'],
  ['TAB', 'relic gear'],
  ['M', 'mute'],
  ['P', 'pause'],
  ['R', 'restart'],
  ['N', 'new seed'],
];
