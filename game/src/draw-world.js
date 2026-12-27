// The living depth scene: camera, the pre-rendered floor, the priced doors, loot, projectiles, the
// ten dead things, the three wardens, the aging Bellwarden and the dark that closes on all of it.

import { VIEW, TILE, AGE, HERO, BELL, PALETTE, FONT } from './config.js';
import { drawMapLayer, drawGroundEffects, drawTorchFlames } from './draw-floor.js';
import { drawBell, drawSkull, drawFlame, drawRuneRing, drawHourglass, TAU, clamp, label } from './art.js';
import { tierFor } from './tiers.js';
import { priceFor, priceParts } from './doors.js';

const ACCENT = {
  1: '#c39a52', 2: '#4e8f7d', 3: '#8b6fa8', 4: '#63b39e', 5: '#e8894a',
  6: '#d8c89a', 7: '#9a8bc2', 8: '#c07a8e', 9: '#7fa6c4', 10: '#e0704a',
};

export function heroScale(age) {
  if (age <= AGE.giantFrom) return 1 + Math.max(0, age - AGE.start) * AGE.scalePerYear * 0.35;
  return 1 + (AGE.giantFrom - AGE.start) * AGE.scalePerYear * 0.35 + (age - AGE.giantFrom) * AGE.scalePerYear;
}

function applyCamera(ctx, state) {
  const cam = state.camera;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  ctx.save();
  ctx.translate(VIEW.width / 2 + shakeX, VIEW.height / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

export function toWorld(state, screenX, screenY) {
  const cam = state.camera;
  return {
    x: (screenX - VIEW.width / 2) / cam.zoom + cam.x,
    y: (screenY - VIEW.height / 2) / cam.zoom + cam.y,
  };
}

/* ---------- the dark: a soft light around the Bellwarden, holes cut for every brazier ---------- */

function drawLighting(ctx, state) {
  const h = state.hero;
  const t = state.time;
  const reach = 300 + (state.mods.lightAdd ?? 0);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const flicker = 1 + Math.sin(t * 3.1) * 0.02 + Math.sin(t * 8.7) * 0.012;
  const r = reach * flicker * heroScale(h.age);
  const g = ctx.createRadialGradient(h.x, h.y - 6, r * 0.22, h.x, h.y - 6, r * 2.1);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.45, 'rgba(3,2,1,0.1)');
  g.addColorStop(0.72, 'rgba(3,2,1,0.58)');
  g.addColorStop(1, 'rgba(2,1,1,0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(state.camera.x - VIEW.width, state.camera.y - VIEW.height, VIEW.width * 2, VIEW.height * 2);
  // Braziers punch holes in the dark.
  ctx.globalCompositeOperation = 'destination-out';
  for (const torch of state.map.torches) {
    const big = torch.kind === 'fork';
    const fr = (big ? 150 : 90) * (1 + Math.sin(t * 7 + torch.x * 0.01) * 0.05);
    const tg = ctx.createRadialGradient(torch.x, torch.y - (big ? 30 : 16), 0, torch.x, torch.y - (big ? 30 : 16), fr);
    tg.addColorStop(0, 'rgba(0,0,0,0.62)');
    tg.addColorStop(0.6, 'rgba(0,0,0,0.3)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(torch.x, torch.y - (big ? 30 : 16), fr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- the hero: a robed keeper whose body thickens with every toll ---------- */

function drawHero(ctx, state) {
  const h = state.hero;
  const t = state.time;
  const s = heroScale(h.age);
  const bob = h.walk ? Math.sin(h.walk * 2) * 1.6 : Math.sin(t * 2.2) * 0.8;
  const x = h.x;
  const y = h.y + bob;
  const r = HERO.radius * s;

  // Shadow.
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(h.x, h.y + 4, r * 1.15, r * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Toll ring pulse on the hero.
  if (h.tollLock > 0) {
    drawRuneRing(ctx, x, y, r + 8, t, '#8fd0bb', { alpha: 0.5, width: 2, ticks: 12, fill: 0 });
  }

  const flash = h.hitFlash > 0;
  const robe = flash ? '#ffffff' : '#2f3b3a';
  const robeDark = flash ? '#dddddd' : '#1c2423';
  const skin = flash ? '#fff4de' : '#c9a886';
  const ageFrac = clamp((h.age - AGE.start) / (AGE.dieAt - AGE.start), 0, 1);
  const pale = 1 - ageFrac * 0.35;

  // Cloak: an ellipse wider than tall, flaring toward the hem, plus a train.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(h.facing);
  const sway = Math.sin(t * 4 + (h.walk ?? 0)) * 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -r * 0.9 + sway * 0.2);
  ctx.quadraticCurveTo(r * 1.5, -r * 1.1, r * 1.55, 0);
  ctx.quadraticCurveTo(r * 1.5, r * 1.1, -r * 0.9, r * 0.9 + sway * 0.2);
  ctx.quadraticCurveTo(-r * 1.4, 0, -r * 0.9, -r * 0.9 + sway * 0.2);
  ctx.closePath();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, robeDark);
  g.addColorStop(0.5, robe);
  g.addColorStop(1, robeDark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(8,6,4,0.8)';
  ctx.stroke();
  // Bronze clasp and belt.
  ctx.fillStyle = PALETTE.bronze;
  ctx.fillRect(r * 0.25, -r * 0.55, 3.2, r * 1.1);
  ctx.restore();

  // Head: a bone-white oval turned with the facing.
  const hx = x + Math.cos(h.facing) * r * 0.28;
  const hy = y + Math.sin(h.facing) * r * 0.28 - r * 0.18;
  ctx.save();
  ctx.fillStyle = skin;
  ctx.globalAlpha = pale;
  ctx.beginPath();
  ctx.ellipse(hx, hy, r * 0.42, r * 0.36, h.facing, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(8,6,4,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Hood rim behind the head.
  ctx.strokeStyle = robe;
  ctx.lineWidth = r * 0.28;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.86, h.facing - 2.4, h.facing - 1.05);
  ctx.stroke();
  // Eyes: two dark pits, closer together as the years thicken.
  const ex = Math.cos(h.facing);
  const ey = Math.sin(h.facing);
  const px = -ey;
  const py = ex;
  ctx.fillStyle = flash ? '#a83232' : '#1a120c';
  ctx.beginPath();
  ctx.arc(hx + ex * r * 0.2 + px * r * 0.14, hy + ey * r * 0.2 + py * r * 0.14, Math.max(1.1, r * 0.07), 0, TAU);
  ctx.arc(hx + ex * r * 0.2 - px * r * 0.14, hy + ey * r * 0.2 - py * r * 0.14, Math.max(1.1, r * 0.07), 0, TAU);
  ctx.fill();
  ctx.restore();

  // The swing: the hand bell is the weapon, and it arcs.
  if (h.attack) {
    const prog = clamp(h.attack.t / h.attack.duration, 0, 1);
    const side = h.attack.side;
    const startA = h.facing - side * 1.1;
    const sweep = 2.2;
    const a = startA + side * sweep * prog;
    const reach = (HERO.attackReach + (state.mods.reachAdd ?? 0)) * s * (0.7 + 0.3 * Math.sin(prog * Math.PI));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(230,194,122,${0.5 * (1 - prog)})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, reach * 0.8, startA, a, side < 0);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(x + Math.cos(a) * reach * 0.72, y + Math.sin(a) * reach * 0.72);
    ctx.rotate(a);
    ctx.scale(0.9 * s, 0.9 * s);
    drawBell(ctx, 0, 0, 26, { glow: 0.4 });
    ctx.restore();
  } else {
    // Resting hand bell on the side away from the swing.
    const hA = h.facing + (h.swingSide ?? 1) * 0.9;
    const bx = x + Math.cos(hA) * r * 0.9;
    const by = y + Math.sin(hA) * r * 0.9;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(t * 5) * 0.08 + (h.bellPose > 0 ? -0.6 : 0));
    drawBell(ctx, 0, 0, 16 * s, { glow: h.bellPose > 0 ? 0.8 : 0 });
    ctx.restore();
  }
}

/* ---------- the ten dead things ---------- */

function drawMonster(ctx, m, state) {
  const t = state.time;
  const x = m.x;
  const y = m.y;
  const r = m.radius;
  const frozen = m.freeze > 0;
  const windup = m.state === 'windup';
  const lunge = m.state === 'lunge';
  const flash = m.hitFlash > 0;
  const idleBob = Math.sin(t * 2.4 + m.anim) * 1.4;
  const yy = y + (m.type.floats ? Math.sin(t * 2 + m.anim) * 6 - 8 : idleBob * 0.4);

  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, r * 1.1, r * 0.5, 0, 0, TAU);
  ctx.fill();

  // Wind-up tell: a red arc ahead of the blow.
  if (windup) {
    const prog = clamp(1 - m.stateT / m.windup, 0, 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(m.facing);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, m.reach + 12);
    g.addColorStop(0, 'rgba(232,60,40,0)');
    g.addColorStop(1, `rgba(232,80,50,${0.08 + prog * 0.16})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, m.reach + 12, -0.38, 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255,140,96,${0.22 + prog * 0.34})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, m.reach + 12, -0.38, 0.38);
    ctx.stroke();
    ctx.restore();
  }

  // Lunge smear.
  if (lunge) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#ffd28a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - m.vx * 0.06, y - m.vy * 0.06);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(x, yy);
  ctx.rotate(m.facing);
  const body = flash ? '#ffffff' : null;
  const ice = frozen ? 0.55 : 0;
  const fill = (c) => {
    if (body) return body;
    if (frozen) return '#bfe6f0';
    return c;
  };
  const stroke = 'rgba(10,7,5,0.85)';

  switch (m.typeId) {
    case 'rat': {
      ctx.fillStyle = fill('#7a5f42');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 0.72, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 1.0, -r * 0.05, r * 0.5, r * 0.42, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 1.05, -r * 0.28, r * 0.3, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = fill('#e0b06a');
      ctx.beginPath();
      ctx.arc(r * 0.6, -r * 0.1, r * 0.16, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = fill('#6d5238');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, 0);
      ctx.quadraticCurveTo(-r * 2.0, r * 0.5, -r * 2.4, r * 0.1);
      ctx.stroke();
      break;
    }
    case 'wretch': {
      ctx.fillStyle = fill('#5c6b45');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.85, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.85, 0, r * 0.55, r * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = fill('#8a9460');
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(r * 0.9, i * r * 0.3);
        ctx.lineTo(r * 1.9, i * r * 0.7);
        ctx.stroke();
      }
      break;
    }
    case 'bride': {
      ctx.fillStyle = fill('#c8c2b2');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 1.0, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#4e8f7d');
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, r * 0.2, r * 0.9, r * 0.6, 0.3, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = fill('#e9dcc2');
      ctx.beginPath();
      ctx.ellipse(r * 0.7, 0, r * 0.34, r * 0.3, 0, 0, TAU);
      ctx.fill();
      break;
    }
    case 'hound': {
      ctx.fillStyle = fill('#8a5a3a');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.3, r * 0.6, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 1.1, 0, r * 0.5, r * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#b0643a');
      for (let i = -1; i <= 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(r * 0.9, i * r * 0.4);
        ctx.lineTo(r * 1.25, i * r * 0.95);
        ctx.lineTo(r * 1.35, i * r * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'chorister': {
      ctx.fillStyle = fill('#d8c89a');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1a120c';
      ctx.beginPath();
      ctx.arc(-r * 0.25, 0, r * 0.14, 0, TAU);
      ctx.arc(r * 0.25, 0, r * 0.14, 0, TAU);
      ctx.fill();
      ctx.fillStyle = fill('#e6c27a');
      ctx.beginPath();
      ctx.moveTo(r * 0.9, 0);
      ctx.lineTo(r * 1.6, -r * 0.3);
      ctx.lineTo(r * 1.6, r * 0.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'wisp': {
      ctx.globalCompositeOperation = 'lighter';
      const wg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2);
      wg.addColorStop(0, 'rgba(169,228,242,0.9)');
      wg.addColorStop(0.5, 'rgba(143,208,187,0.4)');
      wg.addColorStop(1, 'rgba(143,208,187,0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = fill('#e8fbff');
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6, 0, TAU);
      ctx.fill();
      break;
    }
    case 'thief': {
      ctx.fillStyle = fill('#3a3244');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(r * 1.1, 0);
      ctx.lineTo(0, r * 0.8);
      ctx.lineTo(-r * 1.1, 0);
      ctx.lineTo(0, -r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#e6c27a');
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, TAU);
      ctx.fill();
      break;
    }
    case 'acolyte': {
      ctx.fillStyle = fill('#4a3a55');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.95, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#d8c89a');
      ctx.beginPath();
      ctx.arc(r * 0.55, 0, r * 0.36, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(r * 0.55, 0, r * 0.12, 0, TAU);
      ctx.fill();
      break;
    }
    case 'reaver': {
      ctx.fillStyle = fill('#6a665c');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 1.2, -r * 0.5);
      ctx.lineTo(r * 0.6, -r * 1.0);
      ctx.lineTo(-r * 0.6, -r * 1.0);
      ctx.lineTo(-r * 1.2, -r * 0.5);
      ctx.lineTo(-r * 1.0, r * 0.8);
      ctx.lineTo(0, r * 1.1);
      ctx.lineTo(r * 1.0, r * 0.8);
      ctx.lineTo(r * 1.2, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#b0a894');
      ctx.beginPath();
      ctx.ellipse(r * 0.5, 0, r * 0.42, r * 0.55, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ff6a3a';
      ctx.beginPath();
      ctx.arc(r * 0.55, -r * 0.15, r * 0.07, 0, TAU);
      ctx.arc(r * 0.55, r * 0.15, r * 0.07, 0, TAU);
      ctx.fill();
      break;
    }
    case 'knight': {
      ctx.fillStyle = fill('#3f4448');
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.9, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill('#2a2e31');
      ctx.beginPath();
      ctx.ellipse(r * 0.45, 0, r * 0.5, r * 0.42, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ff4a2a';
      ctx.fillRect(r * 0.55, -r * 0.18, r * 0.3, r * 0.1);
      ctx.fillRect(r * 0.55, r * 0.08, r * 0.3, r * 0.1);
      break;
    }
    default: {
      ctx.fillStyle = fill('#a08060');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
    }
  }

  // Frozen shell: a lattice of ice on whatever pose the toll caught.
  if (frozen) {
    ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.1;
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + m.anim;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
      ctx.lineTo(Math.cos(a + 0.4) * r * 1.15, Math.sin(a + 0.4) * r * 1.15);
      ctx.stroke();
    }
    ctx.globalAlpha = ice * 0.35;
    ctx.fillStyle = '#bfe6f0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Health bar above wounded, elite or frozen enemies.
  if (m.hp < m.maxHp || m.elite || frozen) {
    const w = m.elite ? 48 : 34;
    const by = y - r * 2.6 - 8;
    ctx.save();
    ctx.fillStyle = 'rgba(8,5,4,0.85)';
    ctx.fillRect(x - w / 2, by, w, 4);
    ctx.fillStyle = frozen ? '#8fd0bb' : m.elite ? '#e6c27a' : '#c0463a';
    ctx.fillRect(x - w / 2, by, (w * m.hp) / m.maxHp, 4);
    ctx.restore();
  }
  if (m.elite) {
    label(ctx, m.label ?? 'ELITE', x, y - r * 2.6 - 14, 11, '#e6c27a', { align: 'center', spacing: 1.5 });
  }
  if (frozen) {
    label(ctx, `${m.freeze.toFixed(1)}`, x, y - r * 2.6 - 30, 11, '#a9e4f2', { align: 'center', strokeW: 2 });
  }
}

/* ---------- the three wardens: tall bells-with-bodies, each with its own bell ---------- */

function drawWarden(ctx, w, state) {
  const t = state.time;
  const s = w.radius / 26;
  const dead = w.dead;
  const fade = dead ? clamp(1 - w.deadT / 2.2, 0, 1) : 1;
  if (fade <= 0) return;
  const bob = Math.sin(t * 1.8) * 2.2;
  const y = w.y + bob;
  ctx.save();
  ctx.globalAlpha = fade;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 6, w.radius * 1.2, w.radius * 0.55, 0, 0, TAU);
  ctx.fill();

  // Ring wind-up: the warden's bell raised, rune ring across the whole arena.
  if (w.ringWindup > 0 && !dead) {
    drawRuneRing(ctx, w.x, y, 500, t, w.tint, { alpha: 0.55 + Math.sin(t * 12) * 0.1, width: 4, ticks: 32, fill: 0.05 });
  }

  ctx.translate(w.x, y);
  // Robe.
  const robeCol = w.id === 'ostrey' ? '#3a2a1e' : w.id === 'kettlebone' ? '#22322e' : '#33201a';
  ctx.fillStyle = dead ? '#3a3330' : robeCol;
  ctx.strokeStyle = 'rgba(8,6,4,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-w.radius * 1.15, w.radius * 0.9);
  ctx.quadraticCurveTo(-w.radius * 1.5, -w.radius * 0.6, 0, -w.radius * 1.15);
  ctx.quadraticCurveTo(w.radius * 1.5, -w.radius * 0.6, w.radius * 1.15, w.radius * 0.9);
  ctx.quadraticCurveTo(0, w.radius * 1.3, -w.radius * 1.15, w.radius * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bone trim.
  ctx.strokeStyle = w.tint;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w.radius * 0.9, w.radius * 0.7);
  ctx.quadraticCurveTo(0, w.radius * 1.0, w.radius * 0.9, w.radius * 0.7);
  ctx.stroke();
  // Mask.
  ctx.fillStyle = dead ? '#8a8078' : '#e9dcc2';
  ctx.beginPath();
  ctx.ellipse(0, -w.radius * 0.45, w.radius * 0.55, w.radius * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,6,4,0.9)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = w.hitFlash > 0 ? '#ffffff' : w.tint;
  ctx.beginPath();
  ctx.arc(-w.radius * 0.2, -w.radius * 0.48, w.radius * 0.09, 0, TAU);
  ctx.arc(w.radius * 0.2, -w.radius * 0.48, w.radius * 0.09, 0, TAU);
  ctx.fill();

  // Its own bell, held high: raised during a ring wind-up.
  const raise = w.ringWindup > 0 ? clamp(1 - w.ringWindup / w.ringTotal, 0, 1) : 0;
  const bellSize = w.id === 'hundred' ? 64 : w.id === 'kettlebone' ? 50 : 44;
  ctx.save();
  ctx.translate(w.radius * 0.1, -w.radius * (1.35 + raise * 0.7));
  ctx.rotate(Math.sin(t * 2.4) * 0.06 + (w.ringWindup > 0 ? Math.sin(t * 30) * 0.08 * raise : 0));
  drawBell(ctx, 0, 0, bellSize * s, { glow: w.ringWindup > 0 ? 1 : 0.3, color: w.tint, light: '#f0dbaa' });
  ctx.restore();

  // Ring countdown above the warden.
  if (w.ringWindup > 0 && !dead) {
    label(ctx, 'RING', 0, -w.radius * 3.4, 22, '#ffb36b', { align: 'center', spacing: 4 });
  }
  ctx.restore();

  if (dead) return;
  if (w.hitFlash > 0) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(w.x, y - w.radius * 0.3, w.radius * 1.4, w.radius * 1.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (w.freeze > 0) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU + t;
      ctx.beginPath();
      ctx.moveTo(w.x + Math.cos(a) * w.radius * 0.6, y + Math.sin(a) * w.radius * 0.6);
      ctx.lineTo(w.x + Math.cos(a + 0.35) * w.radius * 1.4, y + Math.sin(a + 0.35) * w.radius * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/* ---------- doors with their price printed on the frame ---------- */

function drawDoor(ctx, state, door) {
  const t = state.time;
  const x = door.x;
  const y = door.y;
  const h = state.hero;
  const near = Math.hypot(h.x - x, h.y - y) < 150;
  const pulse = 0.75 + Math.sin(t * 2.6 + door.pulse) * 0.18;
  const sealed = door.sealed;
  const opened = door.opened;
  const summary = priceFor(door.gambit, state.mods.doorDiscount);
  const parts = priceParts(summary);

  ctx.save();
  if (opened) {
    // Open: an arch of light, no price.
    ctx.globalAlpha = 0.75 * pulse;
    const g = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, 46);
    g.addColorStop(0, 'rgba(143,208,187,0.55)');
    g.addColorStop(1, 'rgba(143,208,187,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - 20, 30, 44, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (door.side !== 'side') return;
  }
  ctx.globalAlpha = 1;

  // The frame.
  const fw = 66;
  const fh = 78;
  ctx.fillStyle = sealed ? '#2a2018' : '#3a2b1d';
  ctx.strokeStyle = sealed ? '#5e1b1b' : PALETTE.bronze;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - fw / 2, y);
  ctx.lineTo(x - fw / 2, y - fh * 0.62);
  ctx.quadraticCurveTo(x - fw / 2, y - fh, x, y - fh);
  ctx.quadraticCurveTo(x + fw / 2, y - fh, x + fw / 2, y - fh * 0.62);
  ctx.lineTo(x + fw / 2, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sealed doors: red chains.
  if (sealed) {
    ctx.strokeStyle = '#a83232';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - fw / 2, y - 20 - i * 18);
      ctx.lineTo(x + fw / 2, y - 32 - i * 18);
      ctx.stroke();
    }
  } else if (!opened) {
    // Price plaque under the arch.
    const text = parts.map((p) => p.text).join(' + ') || 'FREE';
    const col = parts[0] ? (parts[0].kind === 'years' ? '#e6c27a' : parts[0].kind === 'hp' ? '#f08a4b' : '#8fd0bb') : '#8fd0bb';
    const w = Math.max(56, text.length * 8 + 16);
    ctx.save();
    ctx.globalAlpha = near ? 1 : 0.85;
    ctx.fillStyle = 'rgba(14,10,8,0.92)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - fh - 62, w, 22, 4);
    ctx.fill();
    ctx.stroke();
    label(ctx, text, x, y - fh - 46, 13, col, { align: 'center', font: FONT, spacing: 1, strokeW: 0 });
    // Threat pips.
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < door.gambit.threat ? '#f08a4b' : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(x - 10 + i * 10, y - fh - 32, 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Hover glow when in reach.
  if (near && !opened) {
    ctx.save();
    ctx.globalAlpha = 0.35 + pulse * 0.3;
    ctx.strokeStyle = sealed ? '#a83232' : '#e6c27a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - fw / 2 - 6, y);
    ctx.lineTo(x - fw / 2 - 6, y - fh * 0.62);
    ctx.quadraticCurveTo(x - fw / 2 - 6, y - fh - 8, x, y - fh - 8);
    ctx.quadraticCurveTo(x + fw / 2 + 6, y - fh - 8, x + fw / 2 + 6, y - fh * 0.62);
    ctx.lineTo(x + fw / 2 + 6, y);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- loot on the floor ---------- */

function drawPickup(ctx, p, state) {
  const t = state.time;
  const bob = Math.sin(t * 3 + p.phase) * 4;
  const y = p.y + bob;
  const col = p.kind === 'relic' ? '#e6c27a' : p.kind === 'years' ? '#8fd0bb' : p.kind === 'heal' ? '#e8894a' : '#e6c27a';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(p.x, y - 6, 0, p.x, y - 6, 26);
  g.addColorStop(0, col);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.35 + Math.sin(t * 4 + p.phase) * 0.1;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, y - 6, 26, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(p.x, y - 10);
  if (p.kind === 'relic') {
    ctx.rotate(Math.sin(t * 2) * 0.15);
    drawBell(ctx, 0, 0, 20, { glow: 0.6 });
  } else if (p.kind === 'years') {
    drawHourglass(ctx, 0, 0, 18, '#8fd0bb');
  } else if (p.kind === 'heal') {
    ctx.fillStyle = '#e8894a';
    ctx.strokeStyle = 'rgba(10,7,5,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-7, -11, 14, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff4de';
    ctx.fillRect(-1.6, -8, 3.2, 12);
    ctx.fillRect(-5, -4.6, 10, 3.2);
  } else {
    ctx.rotate(t * 1.2);
    drawDiamondShape(ctx, 9);
  }
  ctx.restore();
}

function drawDiamondShape(ctx, s) {
  ctx.fillStyle = '#e6c27a';
  ctx.strokeStyle = '#2a1d0e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.8, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/* ---------- projectiles ---------- */

function drawProjectile(ctx, p, state) {
  const t = state.time;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.freeze > 0) {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#bfe6f0';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 2, 0, TAU);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (p.kind === 'chime') {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + Math.sin(t * 14 + p.anim * 3) * 2, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.5, 0, TAU);
    ctx.fill();
  } else if (p.kind === 'note') {
    ctx.rotate(t * 3);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius, p.radius * 0.6, 0.6, 0, TAU);
    ctx.fill();
    ctx.fillRect(p.radius * 0.6, -p.radius * 2.2, 2.2, p.radius * 2.4);
  } else {
    // Bog glob.
    ctx.fillStyle = p.color;
    ctx.strokeStyle = 'rgba(10,7,5,0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.2, p.radius * 0.9, Math.atan2(p.vy, p.vx), 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(-p.radius * 0.3, -p.radius * 0.3, p.radius * 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- particles ---------- */

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const k = p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = clamp(k, 0, 1);
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4 * k + 0.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1 - k) * 26 + 2, 0, TAU);
      ctx.stroke();
    } else if (p.kind === 'frost') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 5, p.y - 5);
      ctx.lineTo(p.x + 8, p.y + 2);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const k = clamp(f.t / f.ttl, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 1.6);
    label(ctx, f.text, f.x, f.y, f.size, f.color, { align: 'center', strokeW: 3 });
    ctx.restore();
  }
}

/* ---------- the scene, in order ---------- */

export function drawScene(ctx, state) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (!state.map) return;

  applyCamera(ctx, state);
  drawMapLayer(ctx, state);
  drawGroundEffects(ctx, state);

  // Pickups and projectiles sit on the floor under the bodies.
  for (const p of state.pickups) if (!p.taken) drawPickup(ctx, p, state);

  // Sort bodies by y so the camera reads the room in depth.
  const bodies = [];
  for (const m of state.monsters) if (!m.dead) bodies.push({ y: m.y, draw: () => drawMonster(ctx, m, state) });
  if (state.warden) bodies.push({ y: state.warden.y, draw: () => drawWarden(ctx, state.warden, state) });
  bodies.push({ y: state.hero.y, draw: () => drawHero(ctx, state) });
  bodies.sort((a, b) => a.y - b.y);
  for (const b of bodies) b.draw();

  for (const p of state.projectiles) if (!p.dead) drawProjectile(ctx, p, state);

  // Doors and the exit arch stand on the walls, drawn after bodies.
  for (const d of state.doors) drawDoor(ctx, state, d);
  if (state.exit?.open) {
    const e = state.exit;
    ctx.save();
    ctx.strokeStyle = e.kind === 'heart' ? '#e8894a' : '#8fd0bb';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.6 + Math.sin(state.time * 4) * 0.2;
    ctx.beginPath();
    ctx.moveTo(e.x - 40, e.y);
    ctx.lineTo(e.x - 40, e.y - 40);
    ctx.quadraticCurveTo(e.x, e.y - 90, e.x + 40, e.y - 40);
    ctx.lineTo(e.x + 40, e.y);
    ctx.stroke();
    ctx.restore();
  }

  drawTorchFlames(ctx, state);
  drawLighting(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);

  ctx.restore();
}
