// The depth-2D chamber: a pre-rendered stone floor with cracks, moss, mosaics, extruded walls,
// pillars, brazier bases and alcove clutter, plus the ground-level toll and warden rings.

import { PALETTE, TILE, FONT } from './config.js';
import { tileAt, WALL, PILLAR, DOOR, FLOOR as FLOOR_TILE } from './mapgen.js';
import { drawRuneRing, drawSkull, drawFlame, roundRectPath, TAU, clamp } from './art.js';

const TIER_ACCENT = {
  1: '#c39a52', 2: '#4e8f7d', 3: '#8b6fa8', 4: '#63b39e', 5: '#e8894a',
  6: '#d8c89a', 7: '#9a8bc2', 8: '#c07a8e', 9: '#7fa6c4', 10: '#e0704a',
};

function hash2(x, y, salt = 0) {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ Math.imul(salt + 1, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawFloorTile(ctx, x, y, tx, ty, tier) {
  const px = tx * TILE;
  const py = ty * TILE;
  const h = hash2(tx, ty, tier.n);
  const h2 = hash2(tx, ty, tier.n + 91);
  const base = h < 0.34 ? PALETTE.floorA : h < 0.68 ? PALETTE.floorB : PALETTE.floorC;
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // Tier-coloured wash.
  ctx.save();
  ctx.globalAlpha = 0.13 + tier.n * 0.006;
  ctx.fillStyle = tier.air;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.restore();
  // Grout and bevel.
  ctx.strokeStyle = 'rgba(10,7,5,0.72)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px + 0.7, py + 0.7, TILE - 1.4, TILE - 1.4);
  ctx.strokeStyle = 'rgba(255,220,170,0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 2, py + TILE - 2);
  ctx.lineTo(px + 2, py + 2);
  ctx.lineTo(px + TILE - 2, py + 2);
  ctx.stroke();
  // Cracks.
  if (h2 < 0.22) {
    ctx.strokeStyle = 'rgba(8,6,4,0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    const sx = px + 4 + h * 22;
    const sy = py + 5 + h2 * 20;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 6 + h * 8, sy + 4);
    ctx.lineTo(sx + 10 + h2 * 8, sy + 12);
    ctx.lineTo(sx + 5, sy + 18);
    ctx.stroke();
  }
  // Verdigris moss / damp patches.
  if (h2 > 0.78) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = PALETTE.verdigris;
    ctx.beginPath();
    ctx.ellipse(px + 8 + h * 16, py + 10 + h2 * 12, 7 + h * 5, 4 + h2 * 3, h * 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // A few inlaid rune tiles.
  if (hash2(tx, ty, 17) > 0.955) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = TIER_ACCENT[tier.n] ?? PALETTE.bronze;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px + 16, py + 16, 8, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 8); ctx.lineTo(px + 16, py + 24);
    ctx.moveTo(px + 8, py + 16); ctx.lineTo(px + 24, py + 16);
    ctx.stroke();
    ctx.restore();
  }
  // Occasional tiny pebbles / bone chips.
  if (h > 0.86) {
    ctx.fillStyle = 'rgba(233,220,194,0.22)';
    ctx.beginPath();
    ctx.ellipse(px + 7 + h2 * 18, py + 20 + h * 6, 2.4, 1.3, h * 4, 0, TAU);
    ctx.fill();
  }
}

function drawArenaMosaic(ctx, map, tier) {
  const cx = Math.floor((7 + 38) / 2) * TILE + TILE;
  const cy = Math.floor((10 + 29) / 2) * TILE + TILE;
  const accent = TIER_ACCENT[tier.n] ?? PALETTE.bronze;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.34;
  // Outer bronze ring and verdigris inlay.
  ctx.strokeStyle = PALETTE.bronze;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 214, 0, TAU); ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([16, 10]);
  ctx.beginPath(); ctx.arc(0, 0, 196, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.verdigris;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 142, 0, TAU); ctx.stroke();
  // Radial spokes and small diamonds.
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    ctx.strokeStyle = i % 2 === 0 ? PALETTE.bronze : accent;
    ctx.lineWidth = i % 2 === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 146, Math.sin(a) * 146);
    ctx.lineTo(Math.cos(a) * 190, Math.sin(a) * 190);
    ctx.stroke();
    const rr = 164;
    ctx.save();
    ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr);
    ctx.rotate(a + Math.PI / 4);
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  }
  // Central bell sigil.
  ctx.globalAlpha = 0.42;
  ctx.strokeStyle = PALETTE.bronze;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-22, -12);
  ctx.bezierCurveTo(-34, 12, -44, 34, -54, 44);
  ctx.quadraticCurveTo(0, 64, 54, 44);
  ctx.bezierCurveTo(44, 34, 34, 12, 22, -12);
  ctx.quadraticCurveTo(0, -34, -22, -12);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 50, 9, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -46, 12, Math.PI, 0); ctx.stroke();
  // Four age numerals at the cardinal points.
  ctx.fillStyle = accent;
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [txt, dx, dy] of [['XXXVII', 0, -168], ['LII', 168, 0], ['C', 0, 168], ['X', -168, 0]]) {
    ctx.fillText(txt, dx, dy);
  }
  ctx.restore();
}

function drawWallTile(ctx, x, y, tier, tx, ty) {
  const px = x * TILE;
  const py = y * TILE;
  const h = hash2(tx, ty, tier.n + 33);
  const topY = py - 18;
  // Top face.
  const g = ctx.createLinearGradient(px, topY, px, py + 16);
  g.addColorStop(0, '#5a4633');
  g.addColorStop(0.55, '#3c2d20');
  g.addColorStop(1, '#2b2018');
  ctx.fillStyle = g;
  ctx.fillRect(px, topY, TILE, 34);
  // Front face.
  const fg = ctx.createLinearGradient(px, py + 14, px, py + TILE);
  fg.addColorStop(0, '#3b2b1e');
  fg.addColorStop(0.35, '#2a1f17');
  fg.addColorStop(1, '#160f0b');
  ctx.fillStyle = fg;
  ctx.fillRect(px, py + 14, TILE, TILE - 14);
  // Stone joints.
  ctx.strokeStyle = 'rgba(9,6,4,0.7)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(px + 0.6, topY + 0.6, TILE - 1.2, 33);
  ctx.beginPath();
  ctx.moveTo(px, py + 14.5); ctx.lineTo(px + TILE, py + 14.5);
  ctx.moveTo(px + (h > 0.5 ? 11 : 21), py + 15); ctx.lineTo(px + (h > 0.5 ? 11 : 21), py + TILE);
  ctx.moveTo(px, py + 23.5); ctx.lineTo(px + TILE, py + 23.5);
  ctx.stroke();
  // Top edge highlight and front lip.
  ctx.strokeStyle = 'rgba(255,222,170,0.2)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px + 1, topY + 1.2); ctx.lineTo(px + TILE - 1, topY + 1.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(195,154,82,0.28)';
  ctx.beginPath();
  ctx.moveTo(px + 1, py + 14.5); ctx.lineTo(px + TILE - 1, py + 14.5);
  ctx.stroke();
  // Moss / patina on some top faces.
  if (h > 0.62) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = tier.n >= 4 ? PALETTE.verdigris : '#6b6a3a';
    ctx.beginPath();
    ctx.ellipse(px + 6 + h * 18, topY + 8 + h * 14, 9 + h * 5, 4 + h * 2, h * 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawPillar(ctx, p, tier) {
  const w = p.size;
  const h = p.size;
  const x = p.x;
  const y = p.y;
  const cx = x + w / 2;
  // Drop shadow.
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx + 14, y + h * 0.62, w * 0.62, h * 0.34, 0.15, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Plinth.
  ctx.fillStyle = '#1b130e';
  roundRectPath(ctx, x - 4, y + h - 22, w + 8, 24, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(195,154,82,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Shaft.
  const g = ctx.createLinearGradient(x, y - 26, x + w, y + h);
  g.addColorStop(0, '#6a543c');
  g.addColorStop(0.45, '#433326');
  g.addColorStop(1, '#211711');
  ctx.fillStyle = g;
  roundRectPath(ctx, x + 5, y - 30, w - 10, h + 8, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,6,4,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Flutes.
  ctx.strokeStyle = 'rgba(15,10,7,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 2; i += 1) {
    const fx = x + 5 + ((w - 10) * i) / 3;
    ctx.beginPath();
    ctx.moveTo(fx, y - 22);
    ctx.lineTo(fx, y + h - 26);
    ctx.stroke();
  }
  // Capital / top cap.
  const cg = ctx.createLinearGradient(x, y - 42, x, y - 12);
  cg.addColorStop(0, '#7a6042');
  cg.addColorStop(0.5, '#4a3828');
  cg.addColorStop(1, '#2a1f16');
  ctx.fillStyle = cg;
  roundRectPath(ctx, x - 4, y - 44, w + 8, 24, 5);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bronze;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.verdigris;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 3, y - 36);
  ctx.lineTo(x + w - 3, y - 36);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,230,180,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, y - 40, w * 0.32, 3.5, 0, 0, TAU);
  ctx.fill();
}

function drawBrazierBase(ctx, t, big) {
  const x = t.x;
  const y = t.y;
  ctx.save();
  ctx.translate(x, y);
  if (big) {
    // Fork brazier: heavy pedestal, bronze bowl, verdigris rim, chains.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.ellipse(0, 8, 34, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1d12';
    roundRectPath(ctx, -22, -6, 44, 16, 4); ctx.fill();
    ctx.strokeStyle = PALETTE.bronzeDark; ctx.lineWidth = 2; ctx.stroke();
    const g = ctx.createLinearGradient(0, -34, 0, 2);
    g.addColorStop(0, '#e6c27a'); g.addColorStop(0.45, '#a47a3c'); g.addColorStop(1, '#3d2b14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-30, -28); ctx.quadraticCurveTo(0, -8, 30, -28);
    ctx.quadraticCurveTo(22, 2, 0, 4); ctx.quadraticCurveTo(-22, 2, -30, -28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1d130a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = PALETTE.verdigris; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-28, -25); ctx.quadraticCurveTo(0, -9, 28, -25); ctx.stroke();
    ctx.fillStyle = '#3a1b0e';
    ctx.beginPath(); ctx.ellipse(0, -27, 22, 6, 0, 0, TAU); ctx.fill();
    // chains to the wall
    ctx.strokeStyle = 'rgba(195,154,82,0.6)'; ctx.lineWidth = 2;
    for (const dx of [-32, 32]) {
      ctx.beginPath(); ctx.moveTo(dx, -26); ctx.quadraticCurveTo(dx * 1.3, -48, dx * 0.8, -62); ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, 4, 14, 6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a1d14'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -12); ctx.stroke();
    const g = ctx.createLinearGradient(0, -24, 0, -8);
    g.addColorStop(0, '#c39a52'); g.addColorStop(1, '#3d2b14');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(12, -22); ctx.lineTo(8, -10); ctx.lineTo(-8, -10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1b120a'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.restore();
}

function drawClutter(ctx, map, tier) {
  const spots = map.floorSpots ?? [];
  if (spots.length === 0) return;
  const pick = (i, salt) => spots[Math.floor(hash2(i, salt, tier.n + 7) * spots.length)];
  // Skulls and bone piles near walls and alcoves.
  for (let i = 0; i < 10; i += 1) {
    const s = pick(i, 3);
    if (!s || Math.hypot(s.x - map.hero.x, s.y - map.hero.y) < 120) continue;
    if (hash2(i, 9, tier.n) > 0.55) continue;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.translate(s.x + (hash2(i, 2, 1) - 0.5) * 18, s.y + (hash2(i, 4, 2) - 0.5) * 18);
    ctx.rotate((hash2(i, 5, 3) - 0.5) * 1.4);
    drawSkull(ctx, 0, 0, 15, '#cfc0a2');
    ctx.strokeStyle = 'rgba(207,192,162,0.7)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(9, 5); ctx.lineTo(22, 2); ctx.stroke();
    ctx.restore();
  }
  // Urns / rubble in alcoves.
  for (let i = 0; i < 8; i += 1) {
    const s = pick(i + 20, 13);
    if (!s || !s.alcove) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(3, 8, 13, 6, 0, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(-10, -14, 12, 12);
    g.addColorStop(0, '#6d5b45'); g.addColorStop(0.6, '#3a2c20'); g.addColorStop(1, '#1d140e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 14, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = PALETTE.verdigris; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.moveTo(-10, -3); ctx.quadraticCurveTo(0, 3, 10, -3); ctx.stroke();
    ctx.restore();
  }
  // Candle clusters.
  for (let i = 0; i < 12; i += 1) {
    const s = pick(i + 40, 23);
    if (!s) continue;
    ctx.save();
    ctx.translate(s.x + (hash2(i, 7, 5) - 0.5) * 20, s.y + (hash2(i, 8, 6) - 0.5) * 20);
    for (let c = 0; c < 3; c += 1) {
      const cx = (c - 1) * 5;
      const ch = 7 + hash2(i, c, tier.n) * 8;
      ctx.fillStyle = '#d9c9a4';
      ctx.fillRect(cx - 1.6, -ch, 3.2, ch);
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath(); ctx.ellipse(cx, -ch - 2.4, 1.7, 3.2, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

export function buildMapLayer(map, tier) {
  const canvas = document.createElement('canvas');
  canvas.width = map.w * TILE;
  canvas.height = map.h * TILE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Floor first.
  for (let y = 0; y < map.h; y += 1) {
    for (let x = 0; x < map.w; x += 1) {
      const t = tileAt(map, x, y);
      if (t === FLOOR_TILE || t === DOOR) {
        if (t === DOOR) {
          ctx.fillStyle = '#2f241b';
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
          ctx.fillStyle = 'rgba(195,154,82,0.28)';
          ctx.fillRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8);
          ctx.strokeStyle = 'rgba(10,7,5,0.7)';
          ctx.strokeRect(x * TILE + 0.7, y * TILE + 0.7, TILE - 1.4, TILE - 1.4);
        } else {
          drawFloorTile(ctx, x, y, x, y, tier);
        }
      }
    }
  }
  drawArenaMosaic(ctx, map, tier);

  // Wall drop shadows onto floor.
  for (let y = 0; y < map.h; y += 1) {
    for (let x = 0; x < map.w; x += 1) {
      if (tileAt(map, x, y) !== WALL) continue;
      const g = ctx.createLinearGradient(0, y * TILE + 12, 0, y * TILE + 54);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x * TILE, y * TILE + 12, TILE, 42);
    }
  }

  // Walls, drawn top to bottom so lower wall faces overlap upper ones cleanly.
  for (let y = 0; y < map.h; y += 1) {
    for (let x = 0; x < map.w; x += 1) {
      if (tileAt(map, x, y) === WALL) drawWallTile(ctx, x, y, tier, x, y);
    }
  }

  // Pillars.
  for (const p of map.pillars) drawPillar(ctx, p, tier);

  // Brazier bases.
  for (const t of map.torches) drawBrazierBase(ctx, t, t.kind === 'fork');

  // Clutter.
  drawClutter(ctx, map, tier);

  // Tier haze wash and edge darkening.
  const haze = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 160, canvas.width / 2, canvas.height / 2, canvas.width * 0.62);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, 'rgba(4,3,2,0.5)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = tier.air;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  return canvas;
}

export function drawMapLayer(ctx, state) {
  const map = state.map;
  if (!map) return;
  if (!map.layer) map.layer = buildMapLayer(map, state.tier);
  ctx.drawImage(map.layer, 0, 0);
}

export function drawGroundEffects(ctx, state) {
  const t = state.time;
  // Toll radius ring: expands fast, then holds at 420px while the freeze lasts.
  const ring = state.tollRing;
  if (ring) {
    const fade = clamp((ring.life - ring.t) / 0.5, 0, 1);
    const pulse = 0.82 + Math.sin(t * 6) * 0.08;
    drawRuneRing(ctx, ring.x, ring.y, ring.r, t, '#8fd0bb', {
      alpha: (0.72 * fade + 0.12) * pulse,
      width: 3.4,
      ticks: 28,
      fill: 0.075,
      label: `TOLL RADIUS · ${Math.max(0, ring.hold - ring.t).toFixed(1)}s`,
    });
    // Bright shock front during the first part of the toll.
    if (ring.t < ring.dur) {
      const k = 1 - ring.t / ring.dur;
      ctx.save();
      ctx.globalAlpha = k * 0.8;
      ctx.strokeStyle = '#e6c27a';
      ctx.lineWidth = 5 + k * 7;
      ctx.shadowColor = '#8fd0bb';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Warden ring telegraph on the ground.
  const w = state.warden;
  if (w && !w.dead && w.ringWindup > 0) {
    const prog = 1 - w.ringWindup / w.ringTotal;
    drawRuneRing(ctx, w.x, w.y, 500, t, w.tint, {
      alpha: 0.62 + Math.sin(t * 12) * 0.12,
      width: 4,
      ticks: 32,
      fill: 0.06 + prog * 0.06,
      label: null,
    });
    ctx.save();
    ctx.strokeStyle = '#ffb36b';
    ctx.lineWidth = 7;
    ctx.shadowColor = '#e8894a';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 500, -Math.PI / 2, -Math.PI / 2 + TAU * prog);
    ctx.stroke();
    ctx.restore();
  }
  if (w && !w.dead && w.state === 'meleeWindup') {
    const prog = clamp(1 - w.stateT / w.windup, 0, 1);
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.facing);
    const g = ctx.createRadialGradient(0, 0, w.reach * 0.2, 0, 0, w.reach + 34);
    g.addColorStop(0, 'rgba(232,137,74,0)');
    g.addColorStop(1, `rgba(232,137,74,${0.22 + prog * 0.3})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, w.reach + 34, -0.62, 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255,179,107,${0.45 + prog * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, w.reach + 34, -0.62, 0.62);
    ctx.stroke();
    ctx.restore();
  }
  // Released warden ring shockwave.
  if (state.wardenShock) {
    const s = state.wardenShock;
    const fade = clamp(1 - s.t / (s.dur + 0.15), 0, 1);
    ctx.save();
    ctx.globalAlpha = fade * 0.9;
    ctx.strokeStyle = '#ffb36b';
    ctx.lineWidth = 8 * fade + 2;
    ctx.shadowColor = '#e8894a';
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#e6c27a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 0.93, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // Exit ground glow.
  if (state.exit?.open) {
    const e = state.exit;
    const pulse = 0.65 + Math.sin(t * 4) * 0.2;
    const col = e.kind === 'heart' ? '232,137,74' : '143,208,187';
    const g = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, 110);
    g.addColorStop(0, `rgba(${col},${0.42 * pulse})`);
    g.addColorStop(0.5, `rgba(${col},${0.16 * pulse})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, 110, 76, 0, 0, TAU);
    ctx.fill();
  }
}

export function drawTorchFlames(ctx, state) {
  const map = state.map;
  if (!map) return;
  const t = state.time;
  for (let i = 0; i < map.torches.length; i += 1) {
    const torch = map.torches[i];
    const big = torch.kind === 'fork';
    const s = big ? 46 : 24;
    const fy = torch.y - (big ? 30 : 16);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(torch.x, fy - s * 0.3, 0, torch.x, fy - s * 0.3, big ? 150 : 80);
    g.addColorStop(0, big ? 'rgba(255,190,110,0.42)' : 'rgba(255,170,90,0.28)');
    g.addColorStop(0.45, 'rgba(232,137,74,0.12)');
    g.addColorStop(1, 'rgba(232,137,74,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(torch.x, fy - s * 0.3, big ? 150 : 80, 0, TAU);
    ctx.fill();
    ctx.restore();
    drawFlame(ctx, torch.x, fy, s, t, i * 1.7 + (big ? 3 : 0));
  }
}

export { TIER_ACCENT };
