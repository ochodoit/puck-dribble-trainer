// 반응속도 테스트 시험: node test/reaction.mjs [그림 폴더]   규칙(화면 없이), 세 언어와 화면 크기, 도전장, 결과 그림
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { FaceOff, mean, readRival, shotDistance, challengeLink, verdict } from '../src/reaction.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2];
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ` ${info}` : ''}`); };

{ // 규칙
  const g = new FaceOff(() => 0); g.start(0);
  g.press(500); check('RX1 a tap before the puck drops is not counted', g.phase === 'early' && !g.times.length);
  let t = 500; const until = (p) => { while (g.phase !== p && t < 90000) { t += 16; g.tick(t); } };
  until('go'); g.press(t); check('RX2 a tap before the puck is on screen is not counted', g.phase === 'early' && !g.times.length);
  until('go'); t += 16; g.tick(t); g.press(t + 99); check('RX3 under 0.1 s counts as a guess', g.phase === 'early' && !g.times.length);
  until('go'); until('miss'); check('RX4 no tap for two seconds: that drop is repeated', !g.times.length);
  for (const ms of [200, 210, 220, 230, 240]) { until('go'); t += 16; g.tick(t); g.press(t + ms); g.press(t + ms + 5); t += ms; }
  until('done'); check('RX5 five drops, one tap each, averaged', g.times.join() === '200,210,220,230,240' && mean(g.times) === 220, g.times.join());
  check('RX6 challenge values: only 100 to 999', readRival('?r=243') === 243 && ['?r=99', '?r=1000', '?r=2x3', '?r=-20', '?r=<b>', ''].every((x) => readRival(x) === null));
  check('RX7 win, lose, tie; distance; link', verdict(240, 243) === 'win' && verdict(250, 243) === 'lose' && verdict(243, 243) === 'tie' && verdict(243, null) === 'none'
    && shotDistance(243, 'ko') === '6.8' && shotDistance(250, 'en') === '22' && challengeLink(243, 'ja').startsWith('https://puck-trainer.com/ja/reaction/?r=243&'));
}

const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer(async (q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => server.listen(0, ok));
const base = `http://localhost:${server.address().port}`, b = await chromium.launch();
const path = { ko: '/reaction/', en: '/en/reaction/', ja: '/ja/reaction/' };
const SIZES = [[320, 568], [360, 640], [375, 667], [402, 690], [690, 330], [768, 1024], [1024, 768], [1440, 900]];
/** 퍽이 보이면 ms 뒤에 누른다 (다섯 번) */
const play = async (p, ms = 230) => {
  await p.locator('.rx-pad').click();
  for (let i = 0; i < 5; i++) { await p.waitForFunction((n) => document.querySelector('.rx-pad').dataset.phase === 'go' && document.querySelectorAll('.rx-slots .on').length === n, i, { polling: 'raf', timeout: 9000 }); await p.waitForTimeout(ms); await p.locator('.rx-pad').dispatchEvent('pointerdown', { isPrimary: true, button: 0 }); }
  await p.waitForSelector('.rx-result:not([hidden])');
};
/** 가로로 넘치거나, 칸 밖으로 나가거나, 단추 글이 잘린 것 */
const layout = (p) => p.evaluate(() => {
  const out = [], W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W) out.push(`page ${document.documentElement.scrollWidth}>${W}`);
  const seen = [...document.querySelectorAll('.rx *, .rx-play *')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  for (const e of seen) { const r = e.getBoundingClientRect(); if (r.left < -0.5 || r.right > W + 0.5) out.push(`${e.className} out`); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${e.className} cut`); }
  for (const e of document.querySelectorAll('.rx button, .rx-play a')) if (e.getClientRects().length && e.getBoundingClientRect().height < 44) out.push(`${e.className} small`);
  const pad = document.querySelector('.rx-pad').getBoundingClientRect(), kids = ['.rx-text', '.rx-ring', '.rx-start'].map((s) => document.querySelector(s).getBoundingClientRect());
  if (pad.height) { if (kids.some((k) => k.top < pad.top || k.bottom > pad.bottom + 0.5)) out.push('pad overflow'); if (kids[0].bottom > kids[1].top + 0.5 || kids[1].bottom > kids[2].top + 0.5) out.push('pad overlap'); }
  const texts = ['.rx-who', '.rx-big', '.rx-sub'].map((s) => document.querySelector(s)).filter((e) => e.textContent && e.getClientRects().length).map((e) => e.getBoundingClientRect());
  texts.forEach((x, i) => { if (i && texts[i - 1].bottom > x.top + 0.5) out.push('pad text overlap'); });
  return out;
});
await Promise.all(Object.keys(path).map(async (lang) => {
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await c.newPage(), errors = [], faults = [];
  await c.route(/googleapis\.com\/v1/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"fields":{}}', headers: { 'access-control-allow-origin': '*' } })); // 나라 대항: 아직 아무도 없는 판 (test/battle.mjs 가 따로 본다)
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // 복사 칸은 컴퓨터에 하나뿐이라 동시에 돌리면 섞인다: 이 쪽이 복사한 글을 따로 적어 둔다
  await p.addInitScript(() => { try { delete Navigator.prototype.share; } catch { /* 없음 */ } const w = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = (t) => { window.copied = t; return w(t); }; });
  const shot = async (n) => { if (OUT) await p.screenshot({ path: join(OUT, `${lang}-${n}.png`) }); };
  const sizes = async (tag) => { for (const [w, h] of SIZES) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(60); for (const x of await layout(p)) faults.push(`${tag} ${w}: ${x}`); } await p.setViewportSize({ width: 375, height: 667 }); };
  await p.goto(base + path[lang], { waitUntil: 'networkidle' }); await p.waitForSelector('.rx-pad:not([disabled])'); await shot('1-start'); await sizes('start');
  const startSeen = await p.evaluate(() => document.querySelector('.rx-start').getBoundingClientRect().bottom <= innerHeight);
  await p.locator('.rx-pad').click(); await p.waitForTimeout(200); await p.locator('.rx-pad').dispatchEvent('pointerdown', { isPrimary: true, button: 0 }); await p.waitForTimeout(80);
  const early = await p.evaluate(() => document.querySelector('.rx-pad').dataset.phase); await shot('2-early'); await sizes('early');
  await p.waitForFunction(() => document.querySelector('.rx-pad').dataset.phase === 'go', null, { polling: 'raf' }); await shot('3-go'); await sizes('go');
  await p.goto(`${base + path[lang]}?r=400`, { waitUntil: 'networkidle' }); await p.waitForSelector('.rx-pad:not([disabled])'); await shot('4-challenge'); await sizes('challenge');
  const rival = await p.locator('.rx-big').textContent();
  await play(p); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('.rx').scrollIntoView()); await shot('5-result'); await sizes('result');
  const r = await p.evaluate(() => ({ v: document.querySelector('.rx-versus').dataset.v, score: document.querySelector('.rx-score').textContent, best: localStorage.getItem('puck.reaction.best') }));
  await p.locator('.rx-send').click(); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => window.copied || ''); await shot('6-sent');
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.locator('[data-rx="save"]').click()]);
  if (OUT) await d.saveAs(join(OUT, `${lang}-card.png`));
  const png = await readFile(await d.path());
  await p.locator('[data-rx="again"]').click(); const again = await p.evaluate(() => document.querySelector('.rx-pad').dataset.phase);
  check(`RX8 ${lang}: start button on the first screen, early tap, friend's time, result, challenge link, picture, again`, startSeen && early === 'early' && rival.includes('0.400') && r.v === 'win' && r.best && clip.includes(`reaction/?r=${r.best}&`) && png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1350 && again === 'wait', JSON.stringify({ startSeen, early, rival, ...r, clip, again }));
  check(`RX9 ${lang}: nothing overflows, overlaps or is cut at ${SIZES.length} sizes`, !faults.length, [...new Set(faults)].join(' | '));
  check(`RX10 ${lang}: no script or security policy errors`, !errors.length, errors.join(' | '));
  // 글쇠판으로도
  await p.goto(base + path[lang], { waitUntil: 'networkidle' }); await p.locator('.rx-pad').focus(); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.rx-pad').dataset.phase === 'go', null, { polling: 'raf' }); await p.waitForTimeout(180); await p.keyboard.press(' ');
  check(`RX11 ${lang}: works from the keyboard`, await p.evaluate(() => document.querySelector('.rx-pad').dataset.phase) === 'hit');
  await c.close();
}));
await b.close(); server.close();
console.log(bad ? `FAIL ${bad}` : 'PASS reaction test'); process.exit(bad ? 1 : 0);
