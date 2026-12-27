// The HUD above the depth: health, bell charges, the aging face, chamber and tier, the giant
// minimap, priced-door prompts, the warden bar, toasts and the relic gear panel.

import { VIEW, AGE, BELL, HERO, PALETTE, FONT, FONT_MONO } from './config.js';
import { drawBell, drawHourglass, drawSkull, drawKeyCap, drawRelicIcon, drawSpeaker, drawPauseGlyph, drawDivider, label, bar, roundRectPath, clamp, TAU } from './art.js';
import { RELICS, relicById } from './relics.js';
import { minimapRect, drawMinimap } from './minimap.js';
import { LAST_CHAMBER } from './tiers.js';
import { nextWarden } from './wardens.js';
import { heroScale } from './draw-world.js';

const TONE = {
  bone: '#f0e6d2',
  bronze: '#e6c27a',
  ember: '#ff9b6a',
  verdigris: '#8fd0bb',
  blood: '#ff8a6a',
  muted: '#a89a86',
};

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${String(ss).padStart(2, '0')}`;
}

/** A small aging face: young and pale at 37, grey and heavied by 100. */
function drawFace(ctx, x, y, r, age, dead) {
  const k = clamp((age - AGE.start) / (AGE.dieAt - AGE.start), 0, 1);
  ctx.save();
  ctx.translate(x, y);
  // Skull ring.
  ctx.fillStyle = dead ? '#5e1b1b' : '#d8c2a2';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,7,5,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Greying.
  ctx.globalAlpha = k * 0.55;
  ctx.fillStyle = '#b8b4ac';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Hair: a cap that thins.
  ctx.fillStyle = dead ? '#2a2018' : k > 0.7 ? '#6d665c' : '#2a2018';
  ctx.beginPath();
  ctx.arc(0, -r * 0.25, r * 0.98, Math.PI, TAU);
  ctx.fill();
  // Eyes sink.
  ctx.fillStyle = '#1a120c';
  const eyeR = Math.max(0.8, r * (0.14 - k * 0.05));
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.1 + k * r * 0.05, eyeR, 0, TAU);
  ctx.arc(r * 0.32, -r * 0.1 + k * r * 0.05, eyeR, 0, TAU);
  ctx.fill();
  // Wrinkles.
  ctx.strokeStyle = 'rgba(60,40,26,0.6)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 2 + Math.floor(k * 3); i += 1) {
    const yy = r * (0.2 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, yy);
    ctx.quadraticCurveTo(0, yy + r * 0.1, r * 0.5, yy);
    ctx.stroke();
  }
  // Mouth.
  ctx.strokeStyle = '#4a2e20';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-r * 0.26, r * 0.5);
  ctx.quadraticCurveTo(0, r * (0.5 + k * 0.16), r * 0.26, r * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawTopBar(ctx, state) {
  const h = state.hero;
  const H = 74;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(12,9,7,0.94)');
  g.addColorStop(0.75, 'rgba(12,9,7,0.86)');
  g.addColorStop(1, 'rgba(12,9,7,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, H + 22);

  // Health.
  bar(ctx, 22, 22, 240, 15, h.hp / h.maxHp, [[0, '#7a1f1f'], [1, '#d8543a']], { glow: '#c0463a' });
  label(ctx, `${Math.ceil(h.hp)}/${Math.round(h.maxHp)}`, 262, 35, 14, TONE.bone, { font: FONT_MONO });

  // Bell charges.
  drawBell(ctx, 36, 66, 22, { glow: h.charges > 0 ? 0.4 : 0 });
  for (let i = 0; i < BELL.maxCharges; i += 1) {
    ctx.fillStyle = i < h.charges ? '#e6c27a' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(56 + i * 11, 66, 3.6, 0, TAU);
    ctx.fill();
  }
  label(ctx, `${h.charges}`, 58 + BELL.maxCharges * 11 + 4, 71, 15, h.charges > 0 ? TONE.bronze : TONE.muted, { font: FONT_MONO });

  // The age: the number the game is priced in, plus the giant's face.
  const ageX = 540;
  drawFace(ctx, ageX, 36, 22, h.age, state.dead);
  const giant = h.age >= AGE.giantFrom;
  label(ctx, `AGE ${Math.floor(h.age)}`, ageX + 34, 33, 20, giant ? '#ff9b6a' : TONE.bone, { font: FONT, spacing: 1 });
  const yearsLeft = Math.max(0, AGE.dieAt - h.age);
  label(ctx, `${yearsLeft} YEAR${yearsLeft === 1 ? '' : 'S'} LEFT`, ageX + 34, 50, 11, yearsLeft <= 10 ? '#ff8a6a' : TONE.muted, { spacing: 1.5 });
  if (giant) {
    label(ctx, `GIANT x${heroScale(h.age).toFixed(2)}`, ageX + 34, 66, 11, '#ffb36b', { spacing: 1.5 });
  }

  // Relic gear slots.
  for (let i = 0; i < HERO.gearSlots; i += 1) {
    const id = state.equipped[i];
    const gx = ageX + 190 + i * 44;
    roundRectPath(ctx, gx, 18, 38, 38, 7);
    ctx.fillStyle = 'rgba(20,14,10,0.9)';
    ctx.fill();
    ctx.strokeStyle = id ? 'rgba(195,154,82,0.8)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (id) drawRelicIcon(ctx, id, gx + 19, 37, 20, '#e6c27a');
  }
  label(ctx, `TAB · GEAR ${state.owned.length}/${RELICS.length}`, ageX + 190, 79, 10, TONE.muted, { spacing: 1.5 });

  // Chamber and tier.
  const cx = 968;
  const tier = state.tier;
  label(ctx, `CHAMBER ${state.chamber}/${LAST_CHAMBER}`, cx, 33, 19, TONE.bone, { font: FONT, spacing: 1 });
  label(ctx, `TIER ${tier.n} · ${tier.name.toUpperCase()}`, cx, 50, 12, '#a89a86', { spacing: 1.5 });
  const nw = nextWarden(state.chamber);
  label(ctx, nw ? `WARDEN AT ${nw.chamber}` : 'THE HUNDRED BELL', cx, 66, 11, nw ? '#ff9b6a' : '#e6c27a', { spacing: 1.5 });

  // Volume and pause glyphs.
  drawSpeaker(ctx, VIEW.width - 34, 30, 20, state.audioMuted);
  drawPauseGlyph(ctx, VIEW.width - 66, 30, 18, 'rgba(240,230,210,0.6)');
  ctx.restore();
}

function drawBossBar(ctx, state) {
  const w = state.warden;
  if (!w) return;
  if (w.dead && w.deadT > 2) return;
  const bx = VIEW.width / 2 - 280;
  const by = VIEW.height - 74;
  const frac = clamp(w.hp / w.maxHp, 0, 1);
  ctx.save();
  roundRectPath(ctx, bx - 8, by - 30, 576, 52, 8);
  ctx.fillStyle = 'rgba(10,7,5,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(195,154,82,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  label(ctx, w.name.toUpperCase(), bx, by - 12, 16, w.tint, { spacing: 2 });
  label(ctx, w.title.toUpperCase(), bx + 560, by - 12, 11, '#a89a86', { align: 'right', spacing: 1.5 });
  bar(ctx, bx, by, 560, 12, frac, [[0, '#5e1b1b'], [0.5, '#c0463a'], [1, w.tint]], { glow: w.tint });
  if (w.ringWindup > 0) {
    label(ctx, 'RING', bx + 280, by - 12, 14, '#ffb36b', { align: 'center', spacing: 3 });
  }
  ctx.restore();
}

function drawPrompt(ctx, state) {
  const p = state.prompt;
  if (!p) return;
  const w = 620;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - 132;
  const tone = TONE[p.tone] ?? TONE.bone;
  ctx.save();
  roundRectPath(ctx, x, y, w, 64, 10);
  ctx.fillStyle = 'rgba(10,7,5,0.88)';
  ctx.fill();
  ctx.strokeStyle = tone;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawKeyCap(ctx, p.key, x + 16, y + 19, 26, tone);
  label(ctx, p.title, x + 60, y + 30, 17, tone, { spacing: 1.5 });
  const sub = p.lines?.join('  ·  ') || p.reason || '';
  if (sub) label(ctx, sub, x + 60, y + 50, 12, p.canPay === false && p.reason ? '#ff8a6a' : '#a89a86', { spacing: 0.6 });
  ctx.restore();
}

function drawToast(ctx, state) {
  const t = state.toast;
  if (!t) return;
  const k = clamp(t.t / 0.35, 0, 1);
  const y = VIEW.height - 168;
  ctx.save();
  ctx.globalAlpha = k;
  const tone = TONE[t.tone] ?? TONE.bone;
  ctx.font = `bold 17px ${FONT}`;
  const w = Math.min(VIEW.width - 80, ctx.measureText(t.text).width + 52);
  roundRectPath(ctx, VIEW.width / 2 - w / 2, y - 20, w, 38, 19);
  ctx.fillStyle = 'rgba(10,7,5,0.86)';
  ctx.fill();
  ctx.strokeStyle = tone;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  label(ctx, t.text, VIEW.width / 2, y + 5, 17, tone, { align: 'center', spacing: 0.8 });
  ctx.restore();
}

function drawBossIntro(ctx, state) {
  const b = state.bossIntro;
  if (!b) return;
  const k = clamp(b.t / b.ttl, 0, 1);
  const inK = Math.min(1, (b.ttl - b.t) / 0.35);
  ctx.save();
  ctx.globalAlpha = Math.min(1, inK) * Math.min(1, k * 2.2);
  ctx.fillStyle = 'rgba(8,5,4,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  label(ctx, b.name.toUpperCase(), VIEW.width / 2, 280, 46, '#ffb36b', { align: 'center', spacing: 6 });
  label(ctx, b.title.toUpperCase(), VIEW.width / 2, 312, 16, '#a89a86', { align: 'center', spacing: 3 });
  label(ctx, `“${b.taunt}”`, VIEW.width / 2, 356, 18, '#e9dcc2', { align: 'center', italic: true, strokeW: 4 });
  ctx.restore();
}

function drawAgeFlash(ctx, state) {
  const f = state.ageFlash;
  if (!f) return;
  const k = clamp(f.t / f.ttl, 0, 1);
  const up = f.to > f.from;
  const y = VIEW.height * 0.32;
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 2);
  const col = up ? '#ffb36b' : '#8fd0bb';
  const txt = `${up ? '+' : ''}${Math.round(f.to - f.from)} YEAR${Math.abs(f.to - f.from) === 1 ? '' : 'S'}`;
  ctx.font = `bold 34px ${FONT}`;
  const w = ctx.measureText(txt).width + 60;
  roundRectPath(ctx, VIEW.width / 2 - w / 2, y - 40, w, 56, 28);
  ctx.fillStyle = 'rgba(10,7,5,0.72)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  label(ctx, txt, VIEW.width / 2, y - 2, 34, col, { align: 'center', spacing: 2 });
  ctx.restore();
}

export function drawHud(ctx, state) {
  ctx.save();
  drawTopBar(ctx, state);
  drawMinimap(ctx, state);
  drawBossBar(ctx, state);
  drawPrompt(ctx, state);
  drawToast(ctx, state);
  drawBossIntro(ctx, state);
  drawAgeFlash(ctx, state);
  if (state.hideReticle === false && !state.inventoryOpen && !state.paused && !state.dead) {
    const p = state.pointer;
    ctx.save();
    ctx.strokeStyle = 'rgba(240,230,210,0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, TAU);
    ctx.moveTo(p.x - 14, p.y);
    ctx.lineTo(p.x - 5, p.y);
    ctx.moveTo(p.x + 5, p.y);
    ctx.lineTo(p.x + 14, p.y);
    ctx.moveTo(p.x, p.y - 14);
    ctx.lineTo(p.x, p.y - 5);
    ctx.moveTo(p.x, p.y + 5);
    ctx.lineTo(p.x, p.y + 14);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawGearPanel(ctx, state) {
  if (!state.inventoryOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(6,4,3,0.86)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pw = 960;
  const ph = 620;
  const px = (VIEW.width - pw) / 2;
  const py = (VIEW.height - ph) / 2;
  roundRectPath(ctx, px, py, pw, ph, 14);
  ctx.fillStyle = 'rgba(17,13,11,0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(195,154,82,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, 'RELIC GEAR', px + 34, py + 48, 30, '#e6c27a', { spacing: 4 });
  label(ctx, `${state.equipped.length}/${HERO.gearSlots} WORN · ${state.owned.length}/${RELICS.length} FOUND`, px + pw - 34, py + 48, 14, '#a89a86', { align: 'right', spacing: 2 });
  drawDivider(ctx, px + 20, py + 66, pw - 40);
  label(ctx, 'TAB / ESC to close  ·  click a relic to wear or stow it  ·  worn relics glow', VIEW.width / 2, py + ph - 26, 13, '#a89a86', { align: 'center', spacing: 1.5 });

  const cols = 6;
  const cw = (pw - 80) / cols;
  const ch = 118;
  const order = [...RELICS].sort((a, b) => (state.owned.includes(b.id) ? 1 : 0) - (state.owned.includes(a.id) ? 1 : 0));
  state.gearHits = [];
  order.forEach((relic, i) => {
    const cx = px + 40 + (i % cols) * cw;
    const cy = py + 86 + Math.floor(i / cols) * ch;
    const owned = state.owned.includes(relic.id);
    const worn = state.equipped.includes(relic.id);
    roundRectPath(ctx, cx + 6, cy + 6, cw - 12, ch - 12, 10);
    ctx.fillStyle = worn ? 'rgba(48,36,20,0.95)' : 'rgba(24,18,14,0.9)';
    ctx.fill();
    ctx.strokeStyle = worn ? '#e6c27a' : owned ? 'rgba(195,154,82,0.5)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = worn ? 2 : 1.2;
    ctx.stroke();
    drawRelicIcon(ctx, relic.id, cx + cw / 2, cy + 40, 26, owned ? '#e6c27a' : 'rgba(255,255,255,0.16)');
    label(ctx, relic.name.toUpperCase(), cx + cw / 2, cy + 74, 10.5, owned ? '#f0e6d2' : 'rgba(255,255,255,0.22)', { align: 'center', strokeW: 0 });
    if (owned) {
      label(ctx, relic.blurb, cx + cw / 2, cy + 94, 9.5, worn ? '#e6c27a' : '#a89a86', { align: 'center', strokeW: 0, weight: 'normal' });
    } else {
      label(ctx, 'NOT YET FOUND', cx + cw / 2, cy + 94, 9, 'rgba(255,255,255,0.2)', { align: 'center', strokeW: 0 });
    }
    if (worn) {
      label(ctx, 'WORN', cx + cw / 2, cy + 108, 8.5, '#8fd0bb', { align: 'center', strokeW: 0, spacing: 2 });
    }
    if (owned) state.gearHits.push({ id: relic.id, x: cx + 6, y: cy + 6, w: cw - 12, h: ch - 12 });
  });
  ctx.restore();
}

export function drawStatusLine(state) {
  const el = document.getElementById('status');
  if (!el) return;
  const h = state.hero;
  const text = state.dead
    ? `You died at age ${Math.floor(h.age)} in chamber ${state.chamber}.`
    : state.victory
      ? `The hundred bells are rung. You reached the heart at age ${Math.floor(h.age)}.`
      : `Chamber ${state.chamber} of ${LAST_CHAMBER}, ${state.tier.name}. Age ${Math.floor(h.age)}, ${Math.ceil(h.hp)} health, ${h.charges} bell charges.`;
  if (el.textContent !== text) el.textContent = text;
}
