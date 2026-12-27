// The giant minimap: the whole 46x34 chamber at a glance, drawn from the explored mask, with the
// priced doors, loot, the dead, the Bellwarden's own light and the camera's window marked.

import { TILE, VIEW } from './config.js';
import { tileAt, WALL, PILLAR, DOOR } from './mapgen.js';
import { priceFor, priceParts } from './doors.js';
import { roundRectPath, label, TAU } from './art.js';

export function minimapRect() {
  return { x: VIEW.width - 300, y: 96, w: 276, h: 204 };
}

export function drawMinimap(ctx, state) {
  const map = state.map;
  if (!map) return;
  const r = minimapRect();
  const sx = r.w / map.w;
  const sy = r.h / map.h;
  const sc = Math.min(sx, sy);
  const ox = r.x + (r.w - map.w * sc) / 2;
  const oy = r.y + (r.h - map.h * sc) / 2;

  ctx.save();
  roundRectPath(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 10);
  ctx.fillStyle = 'rgba(10,7,5,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(195,154,82,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Floor and walls from the explored mask.
  const explored = state.explored;
  for (let y = 0; y < map.h; y += 1) {
    for (let x = 0; x < map.w; x += 1) {
      if (!explored[y * map.w + x]) continue;
      const t = tileAt(map, x, y);
      if (t === WALL) ctx.fillStyle = 'rgba(107,83,58,0.55)';
      else if (t === PILLAR) ctx.fillStyle = 'rgba(150,120,80,0.8)';
      else if (t === DOOR) ctx.fillStyle = 'rgba(230,194,122,0.9)';
      else ctx.fillStyle = 'rgba(42,32,25,0.9)';
      ctx.fillRect(ox + x * sc, oy + y * sc, Math.ceil(sc), Math.ceil(sc));
    }
  }

  // Doors.
  for (const d of state.doors) {
    if (!explored[d.ty * map.w + d.tx]) continue;
    const px = ox + d.x / TILE * sc;
    const py = oy + d.y / TILE * sc;
    const parts = priceParts(priceFor(d.gambit, state.mods.doorDiscount));
    const col = d.sealed ? '#a83232' : d.opened ? '#8fd0bb' : parts[0]?.kind === 'years' ? '#e6c27a' : parts[0]?.kind === 'hp' ? '#f08a4b' : '#8fd0bb';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Loot.
  for (const p of state.pickups) {
    if (p.taken) continue;
    ctx.fillStyle = p.kind === 'relic' ? '#e6c27a' : p.kind === 'years' ? '#8fd0bb' : p.kind === 'heal' ? '#e8894a' : '#fff4de';
    ctx.beginPath();
    ctx.arc(ox + p.x / TILE * sc, oy + p.y / TILE * sc, 2.2, 0, TAU);
    ctx.fill();
  }

  // The dead, only where the keeper has seen.
  for (const m of state.monsters) {
    if (m.dead) continue;
    const tx = Math.floor(m.x / TILE);
    const ty = Math.floor(m.y / TILE);
    if (!explored[ty * map.w + tx]) continue;
    ctx.fillStyle = m.elite ? '#e6c27a' : '#c0463a';
    ctx.beginPath();
    ctx.arc(ox + m.x / TILE * sc, oy + m.y / TILE * sc, m.elite ? 2.8 : 2, 0, TAU);
    ctx.fill();
  }

  // The warden.
  if (state.warden && !state.warden.dead) {
    const w = state.warden;
    ctx.save();
    ctx.globalAlpha = 0.6 + Math.sin(state.time * 5) * 0.3;
    ctx.fillStyle = w.tint;
    ctx.beginPath();
    ctx.arc(ox + w.x / TILE * sc, oy + w.y / TILE * sc, 4.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // The exit.
  if (state.exit?.open) {
    ctx.fillStyle = state.exit.kind === 'heart' ? '#e8894a' : '#8fd0bb';
    ctx.beginPath();
    ctx.arc(ox + state.exit.x / TILE * sc, oy + state.exit.y / TILE * sc, 4, 0, TAU);
    ctx.fill();
  }

  // The hero.
  const h = state.hero;
  ctx.fillStyle = '#fff4de';
  ctx.beginPath();
  ctx.arc(ox + h.x / TILE * sc, oy + h.y / TILE * sc, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,194,122,0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ox + h.x / TILE * sc, oy + h.y / TILE * sc);
  ctx.lineTo(ox + (h.x + Math.cos(h.facing) * 40) / TILE * sc, oy + (h.y + Math.sin(h.facing) * 40) / TILE * sc);
  ctx.stroke();

  // Camera window.
  const cam = state.camera;
  const vw = (VIEW.width / cam.zoom) / TILE * sc;
  const vh = (VIEW.height / cam.zoom) / TILE * sc;
  ctx.strokeStyle = 'rgba(255,244,222,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox + cam.x / TILE * sc - vw / 2, oy + cam.y / TILE * sc - vh / 2, vw, vh);

  label(ctx, 'MAP', r.x - 2, r.y - 12, 13, '#e6c27a', { spacing: 2 });
  label(ctx, `${state.tier.name.toUpperCase()}`, r.x + r.w + 2, r.y - 12, 13, '#a89a86', { align: 'right', spacing: 1 });
  ctx.restore();
}
