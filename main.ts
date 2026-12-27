// BELLWARDEN's hand-in (Node 22, standard library only).
//
// The game is this repository's game/ folder: plain static files a desktop browser opens with no
// build step and no network request. This program copies game/ and screenshots/ beside it into the
// output directory, then writes dossier.json there with the kit's vendored library — the summary
// the judge reads, with the screenshots inside it as base64.
//
// Local run, with out/ standing in for the grader's /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps this competition's gate takes (its reference/gate.json). Only text_max_bytes shapes the
// dossier's bytes; the rest refuse here what the gate would refuse there, so a local run is the
// place to read the refusal instead of the grader.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

handIn();

/** Copy the game and its screenshots into the output, then write the dossier; exit 1 on refusal. */
function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(root, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outDir, 'screenshots'), { recursive: true });

  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal. List every one it would make, so one run shows the
    // whole list, and exit 1: the grader keeps its own output, so this stderr is where it is read.
    console.error(explainRefusal(outDir, caps, err));
    process.exitCode = 1;
  }
}

/**
 * Every reason buildDossier would refuse this hand-in, one line each, plus its own words. It reads
 * only directory listings, file sizes and the first eight bytes of each screenshot.
 */
function explainRefusal(dir: string, limits: DossierCaps, err: Error): string {
  const problems = walkProblems(dir, limits);
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length} reason${problems.length === 1 ? '' : 's'}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

/** The caps' own numbers, in the thousands, so a refusal reads like the gate's. */
function count(v: number): string {
  return v.toLocaleString('en-US');
}

/** Is this path a directory? A path that cannot be read is not one. */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function walkProblems(dir: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  problems.push(...gameTreeProblems(dir, limits));

  // screenshots/: its plain files whose names do not start with '.', in name order, as the library
  // reads them. The first by name is the cover.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }
  const names = entriesOf(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) {
    problems.push(`dossier cap: screenshots/ has ${count(names.length)} files (max ${count(maxShots)}): ${names.join(', ')}`);
  }
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${count(bytes)} bytes (max ${count(maxShotBytes)})`);
    const magic = firstBytes(path, 8);
    if (!isPng(magic) && !isJpeg(magic)) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return problems;
}

/** game/ walked as the library walks it: every file, directory and link is one entry, sizes summed. */
function gameTreeProblems(dir: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  const tree = join(dir, 'game');
  if (!isDir(tree)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return problems;
  }

  const maxEntries = limits.game_max_files ?? Infinity;
  const maxBytes = limits.game_max_bytes ?? Infinity;
  const maxPathBytes = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const files: { path: string; bytes: number }[] = [];
  const dirs: string[] = [];
  const longPaths: string[] = [];
  // Entries per top-level item, for the count refusal's "the most in".
  const perTop = new Map<string, number>();
  let entries = 0;

  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const here = rel === '' ? tree : join(tree, rel);
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    for (const e of entriesOf(here, shown, problems)) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        longPaths.push(`dossier cap: game/${path} is a path of ${count(pathBytes)} bytes (max ${count(maxPathBytes)})`);
      }
      entries += 1;
      const top = path.split('/')[0]!;
      const st = lstatSync(join(tree, path));
      if (st.isDirectory()) {
        dirs.push(path);
        stack.push(path);
      } else if (st.isFile()) {
        files.push({ path, bytes: st.size });
      } else {
        problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
    }
  }

  problems.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) {
    problems.push(`dossier cap: ... and ${count(longPaths.length - 5)} more paths under game/ over ${count(maxPathBytes)} bytes`);
  }
  if (entries > maxEntries) {
    const most = [...perTop]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, n]) => `game/${top}/ (${count(n)})`);
    problems.push(`dossier cap: game/ has ${count(entries)} files and directories (max ${count(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
  }
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxBytes) {
    const largest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.path} (${count(f.bytes)} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${count(total)} bytes (max ${count(maxBytes)}); the largest: ${largest.join(', ')}`);
  }

  const page = files.find((f) => f.path === 'index.html');
  if (dirs.includes('index.html')) problems.push('dossier: game/index.html is a directory, not the page');
  else if (page === undefined) problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
  else if (page.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${count(page.bytes)} bytes (max ${count(INDEX_HTML_MAX_BYTES)})`);
  }
  return problems;
}

/** The entries of one directory, or an empty list and a problem when it cannot be read. */
function entriesOf(path: string, shown: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/** The first `n` bytes of a file, for the screenshot's format. */
function firstBytes(path: string, n: number): Buffer {
  const buf = Buffer.alloc(n);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, buf, 0, n, 0);
  } finally {
    closeSync(fd);
  }
  return buf;
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function isPng(magic: Buffer): boolean {
  return magic.equals(PNG_MAGIC);
}

function isJpeg(magic: Buffer): boolean {
  return magic[0] === 0xff && magic[1] === 0xd8 && magic[2] === 0xff;
}
