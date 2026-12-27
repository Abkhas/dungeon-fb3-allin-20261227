// A short unattended playthrough: the keeper walks, swings at the nearest body and tolls when the
// bell is full, for as many seconds as asked. Any page error stops the report with its message.
//   node tools/play.mjs [seconds] [baseUrl]
import { chromium } from 'playwright-core';

const seconds = Number(process.argv[2] ?? 25);
const base = process.argv[3] ?? 'http://localhost:8123';
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
await page.mouse.move(560, 300);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.bellwarden, null, { timeout: 15000 });
await page.evaluate(() => window.bellwarden.startRun(37));

const start = Date.now();
let last = null;
while (Date.now() - start < seconds * 1000 && errors.length === 0) {
  last = await page.evaluate(() => {
    const g = window.bellwarden;
    const s = g.state;
    if (s.screen === 'death' || s.screen === 'victory') {
      g.startRun((s.seed * 1664525 + 1013904223) >>> 0);
      return { restarted: true };
    }
    const h = s.hero;
    const alive = s.monsters.filter((m) => !m.dead);
    const target = alive.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    if (target) {
      const d = Math.hypot(target.x - h.x, target.y - h.y);
      if (d > 60) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: target.y < h.y ? 'KeyW' : 'KeyS' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: target.x < h.x ? 'KeyA' : 'KeyD' }));
        setTimeout(() => {
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }));
        }, 300);
      }
    }
    if (h.charges > 0 && alive.length >= 2 && h.tollLock <= 0 && alive.some((m) => Math.hypot(m.x - h.x, m.y - h.y) < 300)) g.tollBell();
    if (target && h.cooldown <= 0 && Math.hypot(target.x - h.x, target.y - h.y) < 110) {
      const sx = 512 + (target.x - h.x) * 0.4;
      const sy = 320 + (target.y - h.y) * 0.4;
      window.__click(sx, sy);
    }
    return {
      chamber: s.chamber,
      age: h.age,
      hp: Math.round(h.hp),
      monsters: alive.length,
      frozen: s.freezeCount,
      dead: s.dead,
    };
  });
  await page.waitForTimeout(250);
}

console.log(JSON.stringify({ seconds, last, errors }, null, 2));
await browser.close();
