// A full run from chamber 1 to chamber 108 with no human input: the keeper teleports onto each
// body, swings, kills the wardens, pays a door and descends. Any page error, or a run that stops
// before the victory card, is reported. This is a rule check, not a bot that plays well.
//   node tools/fullrun.mjs [baseUrl]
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

const report = await page.evaluate(() => {
  const g = window.bellwarden;
  const s = g.state;
  const out = { chambers: [], wardens: [], dead: false, victory: false, stuck: null };
  g.startRun(37);
  const swing = () => {
    window.__click(560, 320);
    g.step(14, [], false);
  };
  const killAll = (limit) => {
    let guard = 0;
    while ((s.monsters.length > 0 || (s.warden && !s.warden.dead)) && guard < limit) {
      guard += 1;
      const target = s.warden && !s.warden.dead ? s.warden : s.monsters[0];
      if (!target) break;
      s.hero.x = target.x - 20;
      s.hero.y = target.y + 5;
      s.hero.hp = s.hero.maxHp;
      s.hero.cooldown = 0;
      s.hero.iframes = 0.5;
      s.hero.age = Math.max(30, s.hero.age - 0.5);
      swing();
    }
    return guard;
  };

  for (let guard = 0; guard < 400 && !s.dead && !s.victory; guard += 1) {
    if (s.screen !== 'play') {
      if (s.screen === 'death') out.dead = true;
      if (s.screen === 'victory') out.victory = true;
      break;
    }
    killAll(600);
    if (s.dead) {
      out.dead = true;
      break;
    }
    const door = s.doors.find((d) => d.side === 'left');
    out.chambers.push({
      chamber: s.chamber,
      tier: s.tier.n,
      warden: s.warden?.name ?? null,
      sealed: door.sealed,
    });
    if (s.warden && !out.wardens.some((w) => w.chamber === s.chamber)) {
      out.wardens.push({ chamber: s.chamber, name: s.warden.name, dead: s.warden.dead });
    }

    if (s.warden) {
      // A warden's chamber has no priced door: the stair opens where it fell.
      if (s.exit?.open) {
        s.hero.x = s.exit.x;
        s.hero.y = s.exit.y + 20;
        s.monsters = [];
        g.step(1, [], false);
        g.interact();
        g.step(3, [], false);
      }
      continue;
    }

    // Pay the left door, clear what it hides, then descend through it.
    s.hero.hp = Math.max(s.hero.hp, 60);
    s.hero.age = Math.min(95, s.hero.age);
    s.hero.x = door.x;
    s.hero.y = door.y + 34;
    const opened = g.interact();
    g.step(3, [], false);
    killAll(400);
    s.hero.x = door.x;
    s.hero.y = door.y + 30;
    const before = s.chamber;
    const did = g.interact();
    g.step(3, [], false);
    if (s.chamber === before && !opened && !did) {
      out.stuck = { chamber: before, door: { opened: door.opened, sealed: door.sealed } };
      break;
    }
  }
  out.finalChamber = s.chamber;
  out.screen = s.screen;
  out.stats = { ...s.stats, time: Math.round(s.stats.time) };
  return out;
});

const seen = new Set(report.chambers.map((c) => c.chamber));
console.log(JSON.stringify({
  errors,
  chambersVisited: seen.size,
  wardens: report.wardens,
  dead: report.dead,
  victory: report.victory,
  stuck: report.stuck,
  finalChamber: report.finalChamber,
  screen: report.screen,
  stats: report.stats,
}, null, 2));
await browser.close();
