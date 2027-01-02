// 느린 인터넷에서 단추가 보이자마자 누른 첫 누름이 사라지지 않는지 (src/early.js, 2027-01-02). 단추를 움직이는 코드만 늦게 준다
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/early-tap.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), LATE = /\/src\/(home|hub-demo)\.js$/;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp4': 'video/mp4' };
let bad = 0, late = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const d = await readFile(join(ROOT, p)); if (late && LATE.test(p)) await new Promise((r) => setTimeout(r, late)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(d); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (path) => { const c = await browser.newContext({ viewport: { width: 402, height: 740 }, isMobile: true, hasTouch: true, locale: 'ko-KR', serviceWorkers: 'block' }); await c.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort()); const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto(base + path, { waitUntil: 'commit' }); return p; };
const tap = async (p, sel, box = sel) => { await p.locator(sel).first().waitFor({ state: 'attached', timeout: 15000 }); await p.evaluate((s) => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector(s).scrollIntoView({ block: 'center' }); }, box); await p.locator(sel).first().tap({ timeout: 5000 }); };
const until = (p, f, ms = 25000) => p.waitForFunction(f, null, { timeout: ms, polling: 100 }).then(() => true, () => false);
const going = () => /count|play/.test(document.querySelector('.tv.playing iframe,.h-try.is-v1 iframe')?.contentWindow.v1?.game?.phase || '');
const title = () => document.querySelector('#real .say h3').textContent, names = () => [...document.querySelectorAll('#ring li')].map((c) => c.querySelector('h3').textContent);

const CASES = [
  ['EARLY1 home: the first tap on try shows the ring at once and the game starts by itself', '/', async (p) => { await tap(p, '[data-tv-go]'); const ring = await p.evaluate(() => document.querySelector('#real .tv').classList.contains('wait')); return { ring, going: await until(p, going) }; }],
  ['EARLY2 home: one tap on next turns exactly one card', '/', async (p) => { await tap(p, '#next'); await until(p, () => window.earlyDone); await p.waitForTimeout(1500); const [t, n] = [await p.evaluate(title), await p.evaluate(names)], first = await p.evaluate(() => [...document.querySelectorAll('#ring li')].findIndex((c) => c.dataset.m === 'arcade')); return { one: t === n[(first + 1) % n.length] }; }],
  ['EARLY3 home: the camera height button works on the first tap', '/', async (p) => { await tap(p, '#view .seg button[data-v=low]'); return { low: await until(p, () => document.querySelector('#view').dataset.v === 'low') }; }],
  ['EARLY4 column: the small game starts on the first tap', '/columns/stickhandling-practice-at-home/', async (p) => { await tap(p, '[data-taste] [data-try-start]', '[data-taste]'); return { going: await until(p, () => document.querySelector('[data-taste]').classList.contains('is-playing')) }; }],
  ['EARLY5 games page: the game starts on the first tap', '/games/', async (p) => { if (late) await tap(p, '[data-try] [data-try-start]', '[data-try]'); else { await p.evaluate(() => document.querySelector('[data-try]').scrollIntoView({ block: 'center' })); await p.frameLocator('.h-try iframe').locator('.dplay').tap({ timeout: 15000 }); } return { going: await until(p, going) }; }],
];
for (const wait of [2500, 0]) { late = wait; // 코드가 늦을 때와, 바로 올 때(두 번 눌리지 않는지)
  await Promise.all(CASES.map(async ([name, path, run]) => { const p = await open(path); let r; try { if (!wait) await p.waitForFunction(() => window.earlyDone || document.querySelector('[data-taste]'), null, { timeout: 15000 }); r = await run(p); if (!wait) delete r.ring; } catch (e) { r = { error: false, why: e.message.split('\n')[0] }; } check(`${name} (code ${wait ? 'late' : 'ready'})`, Object.values(r).every((v) => v !== false) && !p.errs.length, { ...r, errs: p.errs }); await p.context().close(); }));
}
await browser.close(); server.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
