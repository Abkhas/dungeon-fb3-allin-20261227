// One chamber, carved from a seeded grid: an arena with pillars, two or three alcoves hung off
// its walls, two priced doors in the north wall (the fork) and a side door for the greedy. Nothing
// here draws: it hands back a tile grid, door positions, torch spots and monster spawn points.

import { TILE } from './config.js';
import { createRandom, hashSeed, intRange, pick } from './rng.js';

export const FLOOR = 0;
export const WALL = 1;
export const DOOR = 2;
export const PILLAR = 3;

const W = 46;
const H = 34;

function blank() {
  return { w: W, h: H, tiles: new Uint8Array(W * H).fill(WALL), doors: [], torches: [], pillars: [], spawns: [], hero: { x: 0, y: 0 } };
}

function carve(chamber, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (x > 0 && y > 0 && x < W - 1 && y < H - 1) chamber.tiles[y * W + x] = FLOOR;
    }
  }
}

function tunnel(chamber, x0, y0, x1, y1) {
  const stepX = x1 >= x0 ? 1 : -1;
  for (let x = x0; x !== x1 + stepX; x += stepX) {
    for (let y = y0 - 1; y <= y0 + 1; y += 1) if (x > 0 && x < W - 1 && y > 0 && y < H - 1) chamber.tiles[y * W + x] = FLOOR;
  }
  const stepY = y1 >= y0 ? 1 : -1;
  for (let y = y0; y !== y1 + stepY; y += stepY) {
    for (let x = x1 - 1; x <= x1 + 1; x += 1) if (x > 0 && x < W - 1 && y > 0 && y < H - 1) chamber.tiles[y * W + x] = FLOOR;
  }
}

/** A chamber for `index` (1-based) of a run seeded by `seed`. */
export function buildChamber(seed, index) {
  const random = createRandom(hashSeed(seed, index, 7));
  const chamber = blank();
  const top = 10;
  const bottom = H - 5;
  const left = 7;
  const right = W - 8;
  carve(chamber, left, top, right, bottom);

  // Alcoves: two or three small rooms hung off the arena, each with a torch and a chance of loot.
  const alcoves = 2 + (random() < 0.5 ? 1 : 0);
  for (let i = 0; i < alcoves; i += 1) {
    const side = i === 0 ? -1 : i === 1 ? 1 : random() < 0.5 ? -1 : 1;
    const ax = side < 0 ? left - 7 : right + 1;
    const ay = intRange(random, top + 2, bottom - 8);
    carve(chamber, ax, ay, ax + 6, ay + 5);
    tunnel(chamber, side < 0 ? ax + 6 : ax, ay + 2, side < 0 ? left : right, ay + 2);
    chamber.torches.push({ x: (ax + 3) * TILE, y: (ay + 5) * TILE + 6, kind: 'sconce' });
  }

  // Pillars: the arena reads as a room with structure, never a flat box.
  const pillarCount = 3 + intRange(random, 0, 3);
  for (let i = 0; i < pillarCount; i += 1) {
    const px = intRange(random, left + 3, right - 4);
    const py = intRange(random, top + 4, bottom - 4);
    const size = random() < 0.3 ? 2 : 1;
    for (let dy = 0; dy < size; dy += 1) {
      for (let dx = 0; dx < size; dx += 1) chamber.tiles[(py + dy) * W + px + dx] = PILLAR;
    }
    chamber.pillars.push({ x: px * TILE, y: py * TILE, size: size * TILE });
  }

  // The fork: two doors in the north wall, close enough to read as one choice.
  const mid = Math.floor((left + right) / 2);
  const dx = 5;
  for (const [offset, side] of [[-dx, 'left'], [dx, 'right']]) {
    const x = mid + offset;
    chamber.tiles[(top - 1) * W + x] = DOOR;
    chamber.tiles[(top - 1) * W + x + 1] = DOOR;
    chamber.tiles[(top - 2) * W + x] = WALL;
    chamber.doors.push({ tx: x, ty: top - 1, side, dir: 'north', x: x * TILE + TILE, y: (top - 1) * TILE + TILE });
  }
  // A third door, off to the side: the route nobody priced for you.
  const sy = intRange(random, top + 3, bottom - 4);
  chamber.tiles[sy * W + (right + 1)] = DOOR;
  chamber.doors.push({ tx: right + 1, ty: sy, side: 'side', dir: 'east', x: (right + 1) * TILE + TILE / 2, y: sy * TILE + TILE });

  // Torches on the arena walls, and one hanging over the fork.
  chamber.torches.push({ x: (mid - 2) * TILE, y: top * TILE + 4, kind: 'fork' });
  for (let i = 0; i < 4; i += 1) {
    const tx = left + 2 + i * Math.floor((right - left - 4) / 3);
    chamber.torches.push({ x: tx * TILE, y: (random() < 0.5 ? top : bottom) * TILE + 8, kind: 'sconce' });
  }

  // Where things stand: the hero comes in at the south of the arena.
  chamber.hero = { x: mid * TILE, y: (bottom - 3) * TILE };
  for (let y = top + 1; y < bottom; y += 1) {
    for (let x = left + 1; x < right; x += 1) {
      if (chamber.tiles[y * W + x] === FLOOR) chamber.spawns.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, x0: x, y0: y });
    }
  }
  chamber.spawns = chamber.spawns.filter((s) => Math.hypot(s.x - chamber.hero.x, s.y - chamber.hero.y) > 190);
  return chamber;
}

export function tileAt(chamber, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= chamber.w || ty >= chamber.h) return WALL;
  return chamber.tiles[ty * chamber.w + tx];
}

/** Is the world point inside something solid? Doors are open once walked into. */
export function solidAt(chamber, x, y) {
  const tile = tileAt(chamber, Math.floor(x / TILE), Math.floor(y / TILE));
  return tile === WALL || tile === PILLAR;
}

/** Push a circle out of walls and pillars: the cheap collision every body in the tower uses. */
export function resolveCircle(chamber, body, radius) {
  for (let pass = 0; pass < 2; pass += 1) {
    const tx0 = Math.floor((body.x - radius) / TILE);
    const tx1 = Math.floor((body.x + radius) / TILE);
    const ty0 = Math.floor((body.y - radius) / TILE);
    const ty1 = Math.floor((body.y + radius) / TILE);
    for (let ty = ty0; ty <= ty1; ty += 1) {
      for (let tx = tx0; tx <= tx1; tx += 1) {
        if (tileAt(chamber, tx, ty) !== WALL && tileAt(chamber, tx, ty) !== PILLAR) continue;
        const left = tx * TILE;
        const top = ty * TILE;
        const nearestX = Math.max(left, Math.min(body.x, left + TILE));
        const nearestY = Math.max(top, Math.min(body.y, top + TILE));
        const dx = body.x - nearestX;
        const dy = body.y - nearestY;
        const distance = Math.hypot(dx, dy);
        if (distance >= radius || distance === 0) continue;
        const push = radius - distance;
        body.x += (dx / distance) * push;
        body.y += (dy / distance) * push;
      }
    }
  }
}

export { pick };
