// Procedural art primitives shared by the world, actors and HUD: beveled panels, serif labels,
// bars, bell and relic icons, flames, rune rings, key caps and small UI glyphs.

import { PALETTE, FONT, FONT_MONO } from './config.js';

export const TAU = Math.PI * 2;

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function roundRectPath(ctx, x, y, w, h, r = 8) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, opts = {}) {
  const {
    fill1 = '#2a1f18',
    fill2 = '#14100d',
    border = PALETTE.bronze,
    accent = PALETTE.verdigris,
    radius = 10,
    shadow = true,
    rivets = true,
    alpha = 1,
    innerLine = true,
    glow = null,
  } = opts;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
  }
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 22;
  }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, fill1);
  g.addColorStop(0.55, fill2);
  g.addColorStop(1, '#0b0806');
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Top sheen and bottom shade make the panel read as carved metal, never a flat rectangle.
  const sheen = ctx.createLinearGradient(x, y, x, y + Math.min(34, h * 0.5));
  sheen.addColorStop(0, 'rgba(255,232,188,0.16)');
  sheen.addColorStop(1, 'rgba(255,232,188,0)');
  roundRectPath(ctx, x + 2, y + 2, w - 4, Math.min(34, h - 4), Math.max(2, radius - 2));
  ctx.fillStyle = sheen;
  ctx.fill();

  if (innerLine) {
    ctx.strokeStyle = 'rgba(8,6,4,0.9)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x + 3.5, y + 3.5, w - 7, h - 7, Math.max(2, radius - 2));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,226,170,0.12)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(2, radius - 3));
    ctx.stroke();
  }

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = border;
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,230,180,0.35)';
  roundRectPath(ctx, x + 1.2, y + 1.2, w - 2.4, h - 2.4, Math.max(1, radius - 1));
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha *= 0.7;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 2.2);
  ctx.lineTo(x + w - 18, y + 2.2);
  ctx.stroke();
  ctx.restore();

  if (rivets && w > 70 && h > 42) {
    const inset = 10;
    for (const [rx, ry] of [[x + inset, y + inset], [x + w - inset, y + inset], [x + inset, y + h - inset], [x + w - inset, y + h - inset]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.6, 0, TAU);
      ctx.fillStyle = '#3a2b1a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx - 0.6, ry - 0.6, 1.5, 0, TAU);
      ctx.fillStyle = '#d8b46a';
      ctx.fill();
    }
  }
  ctx.restore();
}

export function label(ctx, str, x, y, size, color = PALETTE.text, opts = {}) {
  const {
    align = 'left',
    baseline = 'alphabetic',
    weight = 'bold',
    font = FONT,
    stroke = 'rgba(7,5,4,0.92)',
    strokeW = 3,
    shadow = true,
    alpha = 1,
    spacing = 0,
    italic = false,
  } = opts;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (spacing) ctx.letterSpacing = `${spacing}px`;
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.78)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
  }
  if (strokeW > 0) {
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(String(str), x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(String(str), x, y);
  ctx.restore();
}

export function bar(ctx, x, y, w, h, frac, stops, opts = {}) {
  const {
    bg = '#0d0a08',
    border = 'rgba(195,154,82,0.65)',
    radius = h / 2,
    glow = null,
    alpha = 1,
    highlight = true,
  } = opts;
  const f = clamp(frac, 0, 1);
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = bg;
  ctx.fill();
  if (f > 0) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x + w, y);
    for (const [stop, color] of stops) g.addColorStop(stop, color);
    ctx.fillStyle = g;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
    }
    ctx.fillRect(x, y, w * f, h);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    if (highlight) {
      const hg = ctx.createLinearGradient(x, y, x, y + h);
      hg.addColorStop(0, 'rgba(255,255,255,0.34)');
      hg.addColorStop(0.45, 'rgba(255,255,255,0.04)');
      hg.addColorStop(1, 'rgba(0,0,0,0.26)');
      ctx.fillStyle = hg;
      ctx.fillRect(x, y, w * f, h);
    }
    ctx.restore();
  }
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = border;
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
}

export function drawDivider(ctx, x, y, w, color = PALETTE.bronze, alpha = 0.55) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, 'rgba(195,154,82,0)');
  g.addColorStop(0.5, color);
  g.addColorStop(1, 'rgba(195,154,82,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - 4);
  ctx.lineTo(x + w / 2 + 5, y);
  ctx.lineTo(x + w / 2, y + 4);
  ctx.lineTo(x + w / 2 - 5, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBell(ctx, x, y, s, opts = {}) {
  const {
    color = '#c39a52',
    light = '#f0cf88',
    dark = '#4c381a',
    verdigris = '#4e8f7d',
    alpha = 1,
    handle = true,
    clapper = true,
    glow = 0,
  } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alpha;
  const u = s / 40;
  if (glow > 0) {
    const g = ctx.createRadialGradient(0, s * 0.1, 0, 0, s * 0.1, s * 1.2);
    g.addColorStop(0, `rgba(255,205,120,${0.42 * glow})`);
    g.addColorStop(0.5, `rgba(230,170,80,${0.16 * glow})`);
    g.addColorStop(1, 'rgba(230,170,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, s * 0.1, s * 1.2, 0, TAU);
    ctx.fill();
  }
  if (handle) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 5 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.2, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.arc(0, -s * 0.58, s * 0.2, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.stroke();
  }
  // Bell body: dome, waist and flared lip.
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.3, -s * 0.26, -s * 0.3, -s * 0.02, -s * 0.34, s * 0.16);
  ctx.bezierCurveTo(-s * 0.4, s * 0.34, -s * 0.46, s * 0.42, -s * 0.5, s * 0.46);
  ctx.quadraticCurveTo(0, s * 0.62, s * 0.5, s * 0.46);
  ctx.bezierCurveTo(s * 0.46, s * 0.42, s * 0.4, s * 0.34, s * 0.34, s * 0.16);
  ctx.bezierCurveTo(s * 0.3, -s * 0.02, s * 0.3, -s * 0.26, s * 0.2, -s * 0.42);
  ctx.quadraticCurveTo(0, -s * 0.54, -s * 0.2, -s * 0.42);
  ctx.closePath();
  const g = ctx.createLinearGradient(-s * 0.45, -s * 0.4, s * 0.45, s * 0.5);
  g.addColorStop(0, light);
  g.addColorStop(0.28, color);
  g.addColorStop(0.62, '#8c6a33');
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.4 * u;
  ctx.strokeStyle = '#22170b';
  ctx.stroke();
  // Verdigris patina and engraved band.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = verdigris;
  ctx.globalAlpha *= 0.55;
  ctx.beginPath();
  ctx.ellipse(-s * 0.22, s * 0.12, s * 0.16, s * 0.26, -0.35, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.28, s * 0.3, s * 0.12, s * 0.16, 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,20,10,0.65)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, s * 0.1);
  ctx.quadraticCurveTo(0, s * 0.24, s * 0.34, s * 0.1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,190,0.55)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.34);
  ctx.quadraticCurveTo(-s * 0.24, -s * 0.05, -s * 0.3, s * 0.18);
  ctx.stroke();
  // Rim.
  ctx.strokeStyle = '#2a1d0e';
  ctx.lineWidth = 4.5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.48, s * 0.45);
  ctx.quadraticCurveTo(0, s * 0.6, s * 0.48, s * 0.45);
  ctx.stroke();
  ctx.strokeStyle = light;
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, s * 0.43);
  ctx.quadraticCurveTo(0, s * 0.55, s * 0.42, s * 0.43);
  ctx.stroke();
  if (clapper) {
    ctx.fillStyle = '#2a1d0e';
    ctx.beginPath();
    ctx.arc(0, s * 0.58, s * 0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(-s * 0.025, s * 0.55, s * 0.045, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHourglass(ctx, x, y, s, color = '#8fd0bb') {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.6, s * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, -s * 0.46); ctx.lineTo(s * 0.34, -s * 0.46);
  ctx.moveTo(-s * 0.34, s * 0.46); ctx.lineTo(s * 0.34, s * 0.46);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, -s * 0.4);
  ctx.quadraticCurveTo(-s * 0.26, -s * 0.05, 0, 0);
  ctx.quadraticCurveTo(s * 0.26, s * 0.05, s * 0.26, s * 0.4);
  ctx.lineTo(-s * 0.26, s * 0.4);
  ctx.quadraticCurveTo(-s * 0.26, s * 0.05, 0, 0);
  ctx.quadraticCurveTo(s * 0.26, -s * 0.05, s * 0.26, -s * 0.4);
  ctx.closePath();
  ctx.globalAlpha *= 0.28;
  ctx.fill();
  ctx.globalAlpha /= 0.28;
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, s * 0.34);
  ctx.lineTo(s * 0.18, s * 0.34);
  ctx.lineTo(0, s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawDrop(ctx, x, y, s, color = '#f08a4b') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.bezierCurveTo(s * 0.42, -s * 0.02, s * 0.36, s * 0.44, 0, s * 0.46);
  ctx.bezierCurveTo(-s * 0.36, s * 0.44, -s * 0.42, -s * 0.02, 0, -s * 0.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.12, s * 0.12, s * 0.08, s * 0.16, -0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawGear(ctx, x, y, s, color = '#8fd0bb') {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.6, s * 0.1);
  const teeth = 8;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (i / (teeth * 2)) * TAU;
    const r = i % 2 === 0 ? s * 0.46 : s * 0.34;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.globalAlpha *= 0.85;
  ctx.fill();
  ctx.globalAlpha /= 0.85;
  ctx.fillStyle = '#171210';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.16, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawRelicIcon(ctx, id, x, y, s, color = '#e6c27a') {
  ctx.save();
  ctx.translate(x, y);
  const c = color;
  const line = Math.max(1.8, s * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.lineWidth = line;
  const group = {
    hourglass: 'hourglass', glass: 'hourglass',
    tithe: 'coin', coin: 'coin',
    ledger: 'book', chalk: 'chalk',
    cradle: 'bell', clapper: 'bell', ring: 'bell', bell: 'bell',
    rope: 'rope',
    censer: 'censer',
    greaves: 'boot', boots: 'boot', spur: 'boot',
    plate: 'plate', veil: 'plate',
    lantern: 'lantern',
    key: 'key',
    tooth: 'tooth',
    shard: 'shard',
    hammer: 'hammer',
    marrow: 'candle',
    crown: 'crown',
  }[id] ?? 'bell';
  const u = s / 40;
  if (group === 'hourglass') {
    drawHourglass(ctx, 0, 0, s * 0.9, c);
  } else if (group === 'coin') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, TAU); ctx.globalAlpha *= 0.35; ctx.fill(); ctx.globalAlpha /= 0.35;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.18); ctx.lineTo(0, s * 0.18); ctx.moveTo(-s * 0.12, 0); ctx.lineTo(s * 0.12, 0); ctx.stroke();
  } else if (group === 'book') {
    ctx.beginPath(); ctx.rect(-s * 0.34, -s * 0.4, s * 0.68, s * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.16, -s * 0.4); ctx.lineTo(-s * 0.16, s * 0.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.lineTo(s * 0.2, -s * 0.2); ctx.moveTo(0, 0); ctx.lineTo(s * 0.2, 0); ctx.moveTo(0, s * 0.2); ctx.lineTo(s * 0.2, s * 0.2); ctx.stroke();
  } else if (group === 'chalk') {
    ctx.save(); ctx.rotate(-0.6);
    roundRectPath(ctx, -s * 0.12, -s * 0.42, s * 0.24, s * 0.84, s * 0.08); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.12, s * 0.2); ctx.lineTo(s * 0.12, s * 0.2); ctx.stroke();
    ctx.restore();
  } else if (group === 'bell') {
    drawBell(ctx, 0, 0, s * 0.95, { color: c, light: '#fff0c0', dark: '#4c381a', handle: id !== 'cradle', clapper: true });
  } else if (group === 'rope') {
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.34, s * 0.42, 0.3, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.2, s * 0.28, 0.3, 0, TAU);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.24, s * 0.32); ctx.quadraticCurveTo(s * 0.42, s * 0.46, s * 0.36, s * 0.54); ctx.stroke();
  } else if (group === 'censer') {
    ctx.beginPath(); ctx.moveTo(0, -s * 0.46); ctx.lineTo(0, -s * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.3, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.1); ctx.lineTo(s * 0.3, s * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, s * 0.34, s * 0.08, 0, TAU); ctx.fill();
    ctx.globalAlpha *= 0.6;
    ctx.beginPath(); ctx.moveTo(-s * 0.14, -s * 0.34); ctx.quadraticCurveTo(-s * 0.26, -s * 0.46, -s * 0.08, -s * 0.54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.12, -s * 0.34); ctx.quadraticCurveTo(s * 0.24, -s * 0.46, s * 0.06, -s * 0.54); ctx.stroke();
  } else if (group === 'boot') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, -s * 0.42); ctx.lineTo(s * 0.1, -s * 0.42); ctx.lineTo(s * 0.12, s * 0.08);
    ctx.lineTo(s * 0.42, s * 0.24); ctx.lineTo(s * 0.4, s * 0.42); ctx.lineTo(-s * 0.2, s * 0.42); ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.26); ctx.lineTo(s * 0.4, s * 0.3); ctx.stroke();
  } else if (group === 'plate') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, -s * 0.22); ctx.quadraticCurveTo(0, -s * 0.5, s * 0.38, -s * 0.22);
    ctx.lineTo(s * 0.3, s * 0.34); ctx.quadraticCurveTo(0, s * 0.52, -s * 0.3, s * 0.34); ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.18, 0, Math.PI); ctx.stroke();
  } else if (group === 'lantern') {
    ctx.beginPath(); ctx.arc(0, -s * 0.38, s * 0.14, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.rect(-s * 0.26, -s * 0.24, s * 0.52, s * 0.58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.34, s * 0.34); ctx.lineTo(s * 0.34, s * 0.34); ctx.stroke();
    ctx.globalAlpha *= 0.5; ctx.beginPath(); ctx.ellipse(0, s * 0.06, s * 0.12, s * 0.2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.5;
  } else if (group === 'key') {
    ctx.beginPath(); ctx.arc(-s * 0.2, -s * 0.2, s * 0.2, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * 0.06); ctx.lineTo(s * 0.36, s * 0.36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.22, s * 0.22); ctx.lineTo(s * 0.34, s * 0.1); ctx.moveTo(s * 0.32, s * 0.32); ctx.lineTo(s * 0.44, s * 0.2); ctx.stroke();
  } else if (group === 'tooth') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.24, -s * 0.34); ctx.quadraticCurveTo(0, -s * 0.5, s * 0.24, -s * 0.34);
    ctx.quadraticCurveTo(s * 0.34, s * 0.02, s * 0.12, s * 0.48); ctx.quadraticCurveTo(0, s * 0.18, -s * 0.12, s * 0.48);
    ctx.quadraticCurveTo(-s * 0.34, s * 0.02, -s * 0.24, -s * 0.34); ctx.closePath(); ctx.stroke();
  } else if (group === 'shard') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.48); ctx.lineTo(s * 0.28, -s * 0.08); ctx.lineTo(s * 0.16, s * 0.42); ctx.lineTo(-s * 0.14, s * 0.46);
    ctx.lineTo(-s * 0.3, -s * 0.06); ctx.closePath(); ctx.globalAlpha *= 0.45; ctx.fill(); ctx.globalAlpha /= 0.45; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.48); ctx.lineTo(-s * 0.02, s * 0.42); ctx.stroke();
  } else if (group === 'hammer') {
    ctx.save(); ctx.rotate(0.7);
    ctx.beginPath(); ctx.rect(-s * 0.36, -s * 0.34, s * 0.72, s * 0.28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.06); ctx.lineTo(0, s * 0.48); ctx.stroke();
    ctx.restore();
  } else if (group === 'candle') {
    ctx.beginPath(); ctx.rect(-s * 0.16, -s * 0.1, s * 0.32, s * 0.52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -s * 0.1); ctx.quadraticCurveTo(-s * 0.2, -s * 0.34, 0, -s * 0.5); ctx.quadraticCurveTo(s * 0.2, -s * 0.34, 0, -s * 0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.28, s * 0.42); ctx.lineTo(s * 0.28, s * 0.42); ctx.stroke();
  } else if (group === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, s * 0.24); ctx.lineTo(-s * 0.42, -s * 0.24); ctx.lineTo(-s * 0.16, s * 0.02);
    ctx.lineTo(0, -s * 0.42); ctx.lineTo(s * 0.16, s * 0.02); ctx.lineTo(s * 0.42, -s * 0.24); ctx.lineTo(s * 0.38, s * 0.24);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.38, s * 0.24); ctx.lineTo(s * 0.38, s * 0.24); ctx.stroke();
  } else {
    drawBell(ctx, 0, 0, s * 0.9, { color: c });
  }
  ctx.restore();
}

export function drawFlame(ctx, x, y, s, t, seed = 0) {
  ctx.save();
  ctx.translate(x, y);
  const f = 1 + Math.sin(t * 9 + seed * 2.1) * 0.08 + Math.sin(t * 17 + seed) * 0.045;
  const sway = Math.sin(t * 7 + seed * 1.7) * s * 0.1;
  const layers = [
    { c: 'rgba(240,120,50,0.85)', w: s * 0.56, h: s * 1.25, dx: 0 },
    { c: 'rgba(255,176,86,0.95)', w: s * 0.38, h: s * 0.98, dx: sway * 0.35 },
    { c: 'rgba(255,238,180,0.95)', w: s * 0.2, h: s * 0.62, dx: sway * 0.55 },
  ];
  for (const l of layers) {
    ctx.beginPath();
    ctx.moveTo(-l.w, 0);
    ctx.bezierCurveTo(-l.w * 1.15, -l.h * 0.42, -l.w * 0.34 + l.dx, -l.h * 0.7, l.dx + sway, -l.h * f);
    ctx.bezierCurveTo(l.w * 0.36 + l.dx, -l.h * 0.68, l.w * 1.15, -l.h * 0.4, l.w, 0);
    ctx.quadraticCurveTo(0, l.w * 0.42, -l.w, 0);
    ctx.closePath();
    ctx.fillStyle = l.c;
    ctx.fill();
  }
  // A few rising sparks.
  for (let i = 0; i < 3; i += 1) {
    const k = ((t * (0.45 + i * 0.11) + seed * 0.37 + i * 0.3) % 1);
    ctx.globalAlpha = (1 - k) * 0.8;
    ctx.fillStyle = '#ffd58a';
    ctx.beginPath();
    ctx.arc(Math.sin(t * 3 + i * 2 + seed) * s * 0.3, -s * (0.5 + k * 1.1), Math.max(1, s * 0.045 * (1 - k * 0.5)), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRuneRing(ctx, x, y, r, t, color = '#8fd0bb', opts = {}) {
  const { alpha = 0.8, width = 3, ticks = 24, fill = 0.06, label: ringLabel = null, inner = true, dashed = true } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alpha;
  // Soft ground glow inside the ring.
  if (fill > 0) {
    const g = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r);
    g.addColorStop(0, 'rgba(78,143,125,0)');
    g.addColorStop(0.72, `rgba(78,143,125,${fill * 0.55})`);
    g.addColorStop(1, `rgba(230,194,122,${fill})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r), 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#e6c27a';
  ctx.lineWidth = Math.max(1, width * 0.45);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r - width * 2.2), 0, TAU);
  ctx.stroke();
  if (dashed) {
    ctx.setLineDash([r * 0.055, r * 0.045]);
    ctx.lineDashOffset = -t * r * 0.08;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, width * 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (inner) {
    ctx.strokeStyle = 'rgba(230,194,122,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < ticks; i += 1) {
    const a = (i / ticks) * TAU + t * 0.05;
    const major = i % 4 === 0;
    const r0 = Math.max(0, r - (major ? width * 4.5 : width * 2.8));
    const r1 = Math.max(r0 + 1, r + (major ? width * 3.2 : width * 1.6));
    ctx.strokeStyle = major ? '#e6c27a' : color;
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  // Rune marks on the four diagonals.
  ctx.fillStyle = '#e6c27a';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + 0.39;
    const rr = r * 0.935;
    ctx.save();
    ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr);
    ctx.rotate(a + Math.PI / 2);
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(5, 0); ctx.lineTo(0, 6); ctx.lineTo(-5, 0); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (ringLabel) {
    label(ctx, ringLabel, 0, -r - 14, 18, '#e6c27a', { align: 'center', font: FONT_MONO, strokeW: 4 });
  }
  ctx.restore();
}

export function drawKeyCap(ctx, key, x, y, size = 26, color = PALETTE.bone) {
  ctx.save();
  const w = Math.max(size, key.length * size * 0.62 + 10);
  const h = size;
  roundRectPath(ctx, x, y, w, h, 5);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#3b2d20');
  g.addColorStop(1, '#17110d');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.bronze;
  ctx.stroke();
  label(ctx, key, x + w / 2, y + h / 2 + 1, size * 0.55, color, { align: 'center', baseline: 'middle', font: FONT_MONO, strokeW: 0, shadow: false });
  ctx.restore();
  return w;
}

export function drawSpeaker(ctx, x, y, s, muted = false, color = PALETTE.bone) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, s * 0.1);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 0.14); ctx.lineTo(-s * 0.2, -s * 0.14); ctx.lineTo(s * 0.06, -s * 0.38);
  ctx.lineTo(s * 0.06, s * 0.38); ctx.lineTo(-s * 0.2, s * 0.14); ctx.lineTo(-s * 0.42, s * 0.14); ctx.closePath();
  ctx.fill();
  if (muted) {
    ctx.strokeStyle = '#f08a4b';
    ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.2); ctx.lineTo(s * 0.48, s * 0.2); ctx.moveTo(s * 0.48, -s * 0.2); ctx.lineTo(s * 0.2, s * 0.2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(s * 0.08, 0, s * 0.28, -0.8, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(s * 0.08, 0, s * 0.48, -0.8, 0.8); ctx.stroke();
  }
  ctx.restore();
}

export function drawPauseGlyph(ctx, x, y, s, color = PALETTE.bone) {
  ctx.save();
  ctx.fillStyle = color;
  roundRectPath(ctx, x - s * 0.34, y - s * 0.42, s * 0.24, s * 0.84, 2); ctx.fill();
  roundRectPath(ctx, x + s * 0.1, y - s * 0.42, s * 0.24, s * 0.84, 2); ctx.fill();
  ctx.restore();
}

export function drawSkull(ctx, x, y, s, color = PALETTE.bone) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, -s * 0.12, s * 0.36, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(s * 0.3, s * 0.2, s * 0.16, s * 0.22);
  ctx.lineTo(s * 0.16, s * 0.42); ctx.lineTo(-s * 0.16, s * 0.42); ctx.lineTo(-s * 0.16, s * 0.22);
  ctx.quadraticCurveTo(-s * 0.3, s * 0.2, -s * 0.36, s * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#171210';
  ctx.beginPath(); ctx.arc(-s * 0.14, -s * 0.08, s * 0.085, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.14, -s * 0.08, s * 0.085, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, s * 0.04); ctx.lineTo(-s * 0.05, s * 0.18); ctx.lineTo(s * 0.05, s * 0.18); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawDiamond(ctx, x, y, s, color = PALETTE.bronze, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0); ctx.closePath();
  if (filled) { ctx.fillStyle = color; ctx.fill(); }
  ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.stroke();
  ctx.restore();
}

export function drawArrow(ctx, x, y, angle, s, color = PALETTE.bronze) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, -s * 0.65); ctx.lineTo(-s * 0.35, 0); ctx.lineTo(-s * 0.7, s * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
