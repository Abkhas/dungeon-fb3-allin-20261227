// Screenshots of the running game at 1024x640, four of them, into screenshots/.
// The headless browser throttles requestAnimationFrame, so each shot advances the game by hand.
//   node tools/shots.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:8123';
const out = new URL('../screenshots/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

const shot = async (name) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 88 });
};

await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.bellwarden, null, { timeout: 15000 });
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.bellwarden, null, { timeout: 15000 });
await page.evaluate(() => window.bellwarden.step(40));
await shot('1-title');

await page.evaluate(() => {
  const g = window.bellwarden;
  g.startRun(37);
  g.step(30, ['KeyW']);
  window.__click(600, 300);
  g.step(16);
});
await shot('2-chamber');

await page.evaluate(() => {
  const g = window.bellwarden;
  g.tollBell();
  g.step(10);
});
await shot('3-toll');

await page.evaluate(() => {
  const g = window.bellwarden;
  const s = g.state;
  g.jump(36, { revealAll: true });
  s.hero.age = 71;
  s.hero.charges = 5;
  s.hero.hp = s.hero.maxHp;
  s.bossIntro = null;
  s.hero.x = s.warden.x + 20;
  s.hero.y = s.warden.y + 200;
  s.cameraOverride = { x: s.warden.x, y: s.warden.y + 90, zoom: 1.1 };
  s.warden.ringTimer = 0.15;
  g.step(24);
});
await shot('4-warden');

console.log(JSON.stringify({ errors }, null, 2));
await browser.close();
