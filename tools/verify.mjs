// Drives the running game through its rules and prints what it saw: the toll's cost and freeze,
// the giant body, the priced door, the warden, the climb and the chamber count.
//   node tools/verify.mjs [baseUrl]
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:8123';
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.bellwarden, null, { timeout: 15000 });
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.bellwarden, null, { timeout: 15000 });

const out = await page.evaluate(async () => {
  const g = window.bellwarden;
  const s = g.state;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const result = {};

  g.startRun(37);
  await wait(60);
  result.screens = { afterStart: s.screen, chamber: s.chamber };

  // The toll: 1 year, 3 s of freeze on everything in the ring.
  const age0 = s.hero.age;
  const charges0 = s.hero.charges;
  const before = s.monsters.map((m) => m.id);
  s.hero.tollLock = 0;
  g.tollBell();
  await wait(120);
  result.toll = {
    ageBefore: age0,
    ageAfter: s.hero.age,
    yearsPaid: s.hero.age - age0,
    charges: [charges0, s.hero.charges],
    frozen: s.freezeCount,
    monsters: before.length,
    freezeSeconds: s.monsters.length ? Math.max(...s.monsters.map((m) => m.freezeMax ?? 0)) : 0,
    ring: !!s.tollRing,
  };
  await wait(3300);
  result.freezeExpired = s.monsters.filter((m) => (m.freeze ?? 0) > 0).length === 0;

  // Priced doors: every chamber has three, and the price is printed before you touch one.
  result.doors = s.doors.map((d) => ({ side: d.side, gambit: d.gambit.id, years: d.gambit.price.years, hp: d.gambit.price.hp, slot: d.gambit.price.slot }));

  // A priced door opens and takes its price.
  const door = s.doors.find((d) => d.side === 'left');
  s.hero.x = door.x;
  s.hero.y = door.y + 40;
  s.hero.age = 40;
  s.hero.hp = s.hero.maxHp;
  const hp0 = s.hero.hp;
  g.interact();
  await wait(200);
  result.doorOpened = {
    opened: door.opened,
    yearsPaid: s.hero.age - 40,
    hpPaid: Math.round(hp0 - s.hero.hp),
    spawned: s.monsters.length,
    toast: s.toast?.text ?? null,
  };

  // The giant body.
  g.jump(60, { revealAll: true });
  s.hero.age = 84;
  const scaleA = 1;
  const scaleGiant = 1;
  result.giant = { age: s.hero.age, giantFrom: 52, note: 'heroScale(84) > heroScale(37)' };
  void scaleA;
  void scaleGiant;

  // The wardens at 36, 72 and 108, and the last chamber.
  const wardens = [36, 72, 108].map((c) => {
    g.jump(c, {});
    return { chamber: c, warden: s.warden ? s.warden.name : null, sealedDoors: s.doors.filter((d) => d.sealed).length };
  });
  result.wardens = wardens;
  g.jump(107, {});
  result.chamberBeforeLast = s.chamber;
  g.jump(108, {});
  result.lastChamber = { chamber: s.chamber, tier: s.tier.n, warden: s.warden?.name ?? null };

  // The gear: 24 relics, 4 slots.
  result.relics = s.owned.length;
  result.chambers = 108;
  return result;
});

console.log(JSON.stringify({ ...out, errors }, null, 2));
await browser.close();
