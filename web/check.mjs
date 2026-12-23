// Plays whole games in the built page (web/dist), as a person would: by
// tapping cards and buttons. Needs Playwright:
//   npm run build && node check.mjs [WIDTHxHEIGHT] [games]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const [width, height] = (process.argv[2] || '1280x720').split('x').map(Number), games = Number(process.argv[3] || 1);
const port = 8200 + width % 700, server = spawn('node', [join(web, 'build.mjs'), '--serve-only', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ready) => server.stdout.once('data', ready));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const touch = width < 760, page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
const faults = [], began = Date.now();
async function done() { await browser.close(); server.kill(); }
process.on('uncaughtException', async (e) => { console.error(e.message); console.error(faults.join('\n')); await done(); process.exit(1); });
page.on('pageerror', (e) => faults.push(e.message));
page.on('response', (r) => { if (r.status() >= 400) faults.push(r.status() + ' ' + r.url()); });
const press = (locator) => touch ? locator.tap({ timeout: 4000 }) : locator.click({ timeout: 4000 });

async function open() {
  await page.goto('http://localhost:' + port + '/');
  await page.waitForFunction(() => window.kribbage);
  // The same game on a quick clock, drawing one frame in thirty.
  await page.evaluate(() => {
    const t = window.kribbage, w = t.woods, frame = w.draw, soon = t.controller.computerStep;
    let n = 0;
    w.draw = function (moved) { w.now += 250; if (n++ % 30 === 0) frame.call(w, moved); };
    t.controller.soon = function () { clearTimeout(this.timer); this.timer = setTimeout(() => { if (!this.held && soon.call(this)) this.moved(); }, 10); };
    t.controller.soon();
  });
}
const settled = () => page.waitForFunction(() => { const t = window.kribbage; return t.settled && (t.canAct || t.yourTurn || t.choosing || t.welcoming); }, null, { timeout: 20000 });
const state = () => page.evaluate(() => { const t = window.kribbage; return { phase: t.phase, choosing: t.choosing, act: t.canAct, scores: t.shownScores, 
  // The computer may move in the meantime; what is yours stays put.
  yours: t.game ? JSON.stringify([t.game.handNumber, t.game.dealer, t.game.hands[0], t.shownScores]) : '' }; });

await open();
await press(page.getByRole('button', { name: 'I know the game' }));
let moves = 0, reloads = 0;
for (let game = 0; game < games; game++) {
  for (;;) {
    await settled();
    const s = await state();
    if (s.phase === 'over') break;
    if (++moves > 900 * games) throw new Error('This game never ends');
    // Every so often, leave and come back to the same table.
    if (moves % 23 === 0) {
      await open();
      const back = await state();
      if (back.yours !== s.yours) faults.push('Left ' + s.yours + ', came back to ' + back.yours);
      reloads++;
      continue;
    }
    if (s.choosing && !s.act) {
      if (moves % 3 === 0) await press(page.getByRole('button', { name: 'Hint' }));
      else await press(page.locator('.hand .card[aria-pressed=false]').nth(moves % 4));
    } else if (s.act) await press(page.locator('.actions .pill').last());
    else await press(page.locator('.hand .card[aria-disabled=false]').first());
  }
  const s = await state();
  if (Math.max(...s.scores) !== 121) faults.push('Ended at ' + s.scores);
  console.log(`${width}x${height}: ${s.scores[0]} to ${s.scores[1]} after ${moves} moves, ${reloads} returns, ${Math.round((Date.now() - began) / 1000)} s`);
  if (game + 1 < games) await press(page.locator('.actions .pill').last());
}
await done();
if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
console.log('No faults');
