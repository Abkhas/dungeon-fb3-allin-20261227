// BELLWARDEN: the entry point. One run state, a fixed 60 Hz step, the scene canvas through a WebGL
// post-pass, the HUD over it, and the screen flow from the title to the hundredth bell.

import { VIEW, STEP, AGE, BELL } from './config.js';
import { createRun, resetRun, stepGame, interact, loadChamber } from './world.js';
import { tollBell } from './bell.js';
import { drawScene, toWorld } from './draw-world.js';
import { drawHud, drawGearPanel, drawStatusLine } from './hud.js';
import { drawTitle, drawPause, drawDeath, drawVictory } from './screens.js';
import { createPost } from './postfx.js';
import { createInput } from './input.js';
import { toggleRelic } from './inventory.js';
import { clamp } from './art.js';

const scene = document.getElementById('scene');
const post = document.getElementById('post');
const hud = document.getElementById('hud');
const sctx = scene.getContext('2d');
const hctx = hud.getContext('2d', { alpha: true });
const fx = createPost(post);
if (!fx) document.body.classList.add('fallback');

let dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  const w = Math.max(320, Math.floor(VIEW.width * scale));
  const h = Math.max(200, Math.floor(VIEW.height * scale));
  for (const c of [scene, post, hud]) {
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    c.style.left = `${Math.floor((window.innerWidth - w) / 2)}px`;
    c.style.top = `${Math.floor((window.innerHeight - h) / 2)}px`;
  }
  scene.width = Math.round(VIEW.width * dpr);
  scene.height = Math.round(VIEW.height * dpr);
  post.width = Math.round(VIEW.width * dpr);
  post.height = Math.round(VIEW.height * dpr);
  hud.width = Math.round(VIEW.width * dpr);
  hud.height = Math.round(VIEW.height * dpr);
  if (fx) fx.resize(post.width, post.height);
}
window.addEventListener('resize', resize);

const input = createInput(post);
const state = createRun(Number(new URLSearchParams(location.search).get('seed')) || 37);
state.hero.age = AGE.start;
let best = null;
try {
  best = JSON.parse(localStorage.getItem('bellwarden.best') ?? 'null');
} catch {
  best = null;
}

const time = { last: performance.now(), acc: 0 };
let timeValue = 0;
let hurtFlash = 0;
let tollFlash = 0;
// The screenshot and playthrough tools point the keeper: a position in view coordinates and a
// short click. Nothing in the game reads it unless a tool sets it.
window.__click = (x, y) => {
  input.pointer.x = x;
  input.pointer.y = y;
  input.pointer.active = true;
  window.__autoClick = 0.12;
};

function startRun(seed) {
  resetRun(state, seed, {});
  loadChamber(state, 1, { first: true });
  state.screen = 'play';
}

function finish(kind) {
  if (state.screen !== 'play') return;
  state.screen = kind;
  if (!best || state.chamber > (best.chamber ?? 0)) {
    best = { chamber: state.chamber, age: Math.floor(state.hero.age), tolls: state.stats.tolls, victory: state.victory };
    try {
      localStorage.setItem('bellwarden.best', JSON.stringify(best));
    } catch {
      /* storage may be off; the run still counts */
    }
  }
}

function handleKeys() {
  const p = input.pressed;
  if (p.has('KeyM')) state.audioMuted = !state.audioMuted;
  if (state.screen === 'title') {
    if (p.has('KeyN')) {
      state.seed = (state.seed * 1664525 + 1013904223) >>> 0;
    }
    if (p.has('Enter') || p.has('Space') || p.has('KeyE')) startRun(state.seed);
    return;
  }
  if (state.dead || state.victory) {
    if (p.has('KeyR')) startRun(state.seed);
    if (p.has('KeyN')) {
      const next = (state.seed * 1664525 + 1013904223) >>> 0;
      startRun(next);
    }
    return;
  }
  if (p.has('KeyP') || p.has('Escape')) {
    if (state.inventoryOpen) state.inventoryOpen = false;
    else state.paused = !state.paused;
  }
  if (p.has('Tab') || p.has('KeyI')) {
    if (!state.paused) state.inventoryOpen = !state.inventoryOpen;
  }
  if (p.has('KeyR') && !state.inventoryOpen) startRun(state.seed);
  if (p.has('KeyN') && !state.inventoryOpen) {
    const next = (state.seed * 1664525 + 1013904223) >>> 0;
    startRun(next);
  }
}

function handleClicks() {
  if (input.clicks.length === 0) return;
  const c = input.clicks[input.clicks.length - 1];
  if (state.screen === 'title') {
    const b = state.titleButton;
    if (b && c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) startRun(state.seed);
    else startRun(state.seed);
    return;
  }
  if (state.inventoryOpen) {
    for (const hit of state.gearHits ?? []) {
      if (c.x >= hit.x && c.x <= hit.x + hit.w && c.y >= hit.y && c.y <= hit.y + hit.h) {
        toggleRelic(state, hit.id);
        break;
      }
    }
    return;
  }
}

function update() {
  timeValue += STEP;
  hurtFlash = Math.max(0, hurtFlash - STEP * 1.6);
  tollFlash = Math.max(0, tollFlash - STEP * 0.9);

  if (state.screen === 'title') {
    state.time += STEP;
    if (state.hudPulse !== undefined) state.hudPulse += STEP;
    return;
  }
  if (state.screen === 'play') {
    if (state.dead) {
      finish('death');
      return;
    }
    if (state.victory) {
      finish('victory');
      return;
    }
  }

  const move = input.move();
  const aim = toWorld(state, input.pointer.x, input.pointer.y);
  window.__autoClick = Math.max(0, (window.__autoClick ?? 0) - STEP);
  const attack = input.pointer.down || input.keys.has('Space') || window.__autoClick > 0;
  stepGame(state, STEP, {
    moveX: move.x,
    moveY: move.y,
    aimActive: input.pointer.active,
    aimX: aim.x,
    aimY: aim.y,
    attack,
  });
  state.pointer.x = input.pointer.x;
  state.pointer.y = input.pointer.y;
  if (state.dead) {
    finish('death');
    return;
  }
  if (state.victory) {
    finish('victory');
    return;
  }
}

function handlePlayKeys() {
  if (state.screen !== 'play' || state.dead || state.victory) return;
  if (state.paused || state.inventoryOpen) return;
  const p = input.pressed;
  if (p.has('KeyQ')) {
    if (tollBell(state)) {
      tollFlash = 1;
      hurtFlash = Math.max(hurtFlash, 0.2);
    }
  }
  if (p.has('KeyE')) interact(state);
}

function render() {
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  const k = dpr;
  sctx.setTransform(k, 0, 0, k, 0, 0);
  sctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawScene(sctx, state);

  hctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.clearRect(0, 0, hud.width, hud.height);
  hctx.setTransform(k, 0, 0, k, 0, 0);

  if (state.screen === 'title') {
    drawTitle(hctx, state);
  } else {
    drawHud(hctx, state);
    drawGearPanel(hctx, state);
    if (state.paused) drawPause(hctx, state);
    if (state.screen === 'death') drawDeath(hctx, state);
    if (state.screen === 'victory') drawVictory(hctx, state);
  }

  if (fx) {
    const ageK = clamp((state.hero.age - AGE.start) / (AGE.dieAt - AGE.start), 0, 1);
    const hurt = state.hero.hitFlash > 0 ? 1 : hurtFlash;
    fx.render(scene, {
      time: timeValue,
      age: state.screen === 'title' ? 0.1 : ageK,
      toll: tollFlash,
      freeze: state.freezeCount > 0 ? 1 : 0,
      dark: state.screen === 'play' ? 0 : 0.4,
      hurt,
      zoom: state.camera.zoom,
    });
  }
}

function frameLoop(now) {
  const dt = Math.min(0.1, (now - time.last) / 1000);
  time.last = now;
  time.acc += dt;
  let steps = 0;
  handleKeys();
  handleClicks();
  while (time.acc >= STEP && steps < 5) {
    handlePlayKeys();
    update();
    input.endFrame();
    time.acc -= STEP;
    steps += 1;
  }
  render();
  drawStatusLine(state);
  requestAnimationFrame(frameLoop);
}

resize();
requestAnimationFrame(frameLoop);

// A small hook for the screenshot tool: read the run, drive the clock, jump chambers.
window.bellwarden = {
  state,
  startRun,
  tollBell: () => tollBell(state),
  interact: () => interact(state),
  jump: (chamber, opts = {}) => {
    state.screen = 'play';
    state.dead = false;
    state.victory = false;
    loadChamber(state, chamber, { first: chamber === 1, ...opts });
  },
  // Advance the simulation by hand and draw once, for the headless tools whose browser
  // throttles requestAnimationFrame.
  step: (steps = 1, keys = [], draw = true) => {
    for (const code of keys) input.keys.add(code);
    for (let i = 0; i < steps; i += 1) {
      handleClicks();
      handlePlayKeys();
      update();
      input.endFrame();
    }
    for (const code of keys) input.keys.delete(code);
    if (draw) render();
    return { screen: state.screen, chamber: state.chamber, dead: state.dead, victory: state.victory };
  },
};
