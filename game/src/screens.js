// The title, the pause card, the death card and the victory card, drawn on the HUD canvas over the
// living chamber or a dark plate.

import { VIEW, AGE, FONT, FONT_MONO } from './config.js';
import { drawBell, drawKeyCap, drawSkull, drawDivider, label, bar, roundRectPath, TAU, clamp } from './art.js';
import { LAST_CHAMBER } from './tiers.js';
import { WARDENS } from './wardens.js';
import { RELICS } from './relics.js';

function dim(ctx, a) {
  ctx.fillStyle = `rgba(5,3,2,${a})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(ctx, state) {
  dim(ctx, 0.82);
  const t = state.time;
  // A slow haze of embers behind the name.
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 137.5 + t * (6 + (i % 5) * 3)) % VIEW.width;
    const y = VIEW.height - ((i * 97 + t * (10 + (i % 7) * 4)) % (VIEW.height + 40));
    ctx.save();
    ctx.globalAlpha = 0.18 + (i % 3) * 0.06;
    ctx.fillStyle = i % 2 ? '#e8894a' : '#8fd0bb';
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (i % 4), 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawBell(ctx, VIEW.width / 2, 288, 176, { glow: 0.75 + Math.sin(t * 1.6) * 0.2 });

  label(ctx, 'BELLWARDEN', VIEW.width / 2, 520, 92, '#e6c27a', { align: 'center', spacing: 16 });
  label(ctx, 'RING, AND PAY THE YEARS', VIEW.width / 2, 556, 20, '#a89a86', { align: 'center', spacing: 8 });
  label(ctx, 'Ring the hand bell to freeze the dead for three seconds. Every toll costs you one year of life.', VIEW.width / 2, 604, 17, '#e9dcc2', { align: 'center', strokeW: 4 });

  const btnW = 300;
  const btnH = 58;
  const bx = VIEW.width / 2 - btnW / 2;
  const by = 636;
  const pulse = 0.6 + Math.sin(t * 3) * 0.2;
  roundRectPath(ctx, bx, by, btnW, btnH, 12);
  ctx.fillStyle = 'rgba(40,30,18,0.95)';
  ctx.fill();
  ctx.strokeStyle = `rgba(230,194,122,${pulse + 0.3})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, 'RING IN', VIEW.width / 2, by + 38, 26, '#ffe9b8', { align: 'center', spacing: 6 });
  state.titleButton = { x: bx, y: by, w: btnW, h: btnH };

  drawKeyCap(ctx, 'ENTER', 200, 720, 24, '#e9dcc2');
  label(ctx, 'to begin  ·  WASD move  ·  MOUSE aim and swing  ·  Q toll the bell  ·  E open a priced door', VIEW.width / 2, 760, 14, '#a89a86', { align: 'center', spacing: 1.2 });
  label(ctx, `SEED ${state.seed}   ·   N new seed   ·   ${LAST_CHAMBER} CHAMBERS   ·   10 TIERS   ·   ${RELICS.length} RELICS   ·   3 WARDENS`, VIEW.width / 2, 784, 12, '#8a7f70', { align: 'center', spacing: 2 });

  // The three wardens stand in a row along the bottom.
  WARDENS.forEach((w, i) => {
    label(ctx, w.name.toUpperCase(), 168 + i * 472, 62, 14, w.tint, { align: 'center', spacing: 3 });
    label(ctx, `CHAMBER ${w.chamber}`, 168 + i * 472, 80, 11, '#a89a86', { align: 'center', spacing: 2 });
  });
}

export function drawPause(ctx, state) {
  dim(ctx, 0.72);
  const pw = 560;
  const ph = 380;
  const px = VIEW.width / 2 - pw / 2;
  const py = VIEW.height / 2 - ph / 2 - 40;
  roundRectPath(ctx, px, py, pw, ph, 16);
  ctx.fillStyle = 'rgba(15,11,9,0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(195,154,82,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, 'PAUSED', VIEW.width / 2, py + 62, 44, '#e6c27a', { align: 'center', spacing: 10 });
  drawDivider(ctx, px + 30, py + 88, pw - 60);
  label(ctx, `CHAMBER ${state.chamber} · TIER ${state.tier.n} · ${state.tier.name.toUpperCase()}`, VIEW.width / 2, py + 130, 15, '#e9dcc2', { align: 'center', spacing: 2 });
  label(ctx, `AGE ${Math.floor(state.hero.age)} · ${state.stats.kills} KILLS · ${state.stats.tolls} TOLLS · ${Math.floor(state.stats.time / 60)} MIN`, VIEW.width / 2, py + 160, 13, '#a89a86', { align: 'center', spacing: 1.5 });
  const lines = [
    ['P / ESC', 'resume'],
    ['TAB', 'relic gear'],
    ['M', 'mute'],
    ['R', 'restart this run'],
    ['N', 'new seed'],
  ];
  lines.forEach(([k, v], i) => {
    const y = py + 206 + i * 30;
    drawKeyCap(ctx, k, px + 60, y, 22, '#e9dcc2');
    label(ctx, v, px + 190, y + 17, 16, '#a89a86', { spacing: 1 });
  });
}

export function drawDeath(ctx, state) {
  dim(ctx, 0.86);
  drawSkull(ctx, VIEW.width / 2, 260, 140, '#e9dcc2');
  const cause = state.deathCause === 'age' ? 'You reached your hundredth year.' : state.deathCause === 'warden' ? "The warden's bell took the rest of your life." : 'The tower took your blood.';
  label(ctx, 'THE BELL IS SILENT', VIEW.width / 2, 420, 52, '#ff8a6a', { align: 'center', spacing: 8 });
  label(ctx, cause, VIEW.width / 2, 458, 18, '#e9dcc2', { align: 'center', spacing: 1 });
  label(ctx, `CHAMBER ${state.chamber}/${LAST_CHAMBER} · AGE ${Math.floor(state.hero.age)} · ${state.stats.kills} KILLS · ${state.stats.tolls} TOLLS · ${state.stats.doors} DOORS`, VIEW.width / 2, 510, 14, '#a89a86', { align: 'center', spacing: 1.5 });
  drawKeyCap(ctx, 'R', VIEW.width / 2 - 150, 566, 30, '#ffb36b');
  label(ctx, 'restart this run', VIEW.width / 2 - 96, 588, 18, '#e9dcc2', { spacing: 1 });
  drawKeyCap(ctx, 'N', VIEW.width / 2 + 60, 566, 30, '#8fd0bb');
  label(ctx, 'new seed', VIEW.width / 2 + 112, 588, 18, '#e9dcc2', { spacing: 1 });
}

export function drawVictory(ctx, state) {
  dim(ctx, 0.84);
  drawBell(ctx, VIEW.width / 2, 280, 160, { glow: 1 });
  label(ctx, 'THE HUNDRED BELLS RING', VIEW.width / 2, 430, 54, '#e6c27a', { align: 'center', spacing: 6 });
  label(ctx, 'You carried a body past the hundredth chamber and set the bell down.', VIEW.width / 2, 470, 18, '#e9dcc2', { align: 'center', strokeW: 4 });
  const years = Math.round((AGE.dieAt - state.hero.age));
  label(ctx, `FINISHED AT AGE ${Math.floor(state.hero.age)} · ${years} YEARS IN RESERVE · ${state.stats.tolls} TOLLS PAID`, VIEW.width / 2, 520, 15, '#8fd0bb', { align: 'center', spacing: 1.5 });
  label(ctx, `${state.stats.kills} KILLS · ${state.stats.doors} DOORS OPENED · ${state.stats.relics} RELICS · ${Math.floor(state.stats.time / 60)} MINUTES`, VIEW.width / 2, 548, 13, '#a89a86', { align: 'center', spacing: 1.5 });
  drawKeyCap(ctx, 'R', VIEW.width / 2 - 40, 600, 30, '#e6c27a');
  label(ctx, 'new seed', VIEW.width / 2 + 14, 622, 18, '#e9dcc2', { spacing: 1 });
}
