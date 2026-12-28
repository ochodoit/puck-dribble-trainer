// 홈의 TV 체험 (2026-12-28): 정지 그림과 '체험하기'가 게임보다 먼저 보이고, 설명 없이 바로 해 볼 수 있는지. 휴대폰과 컴퓨터, 13개 게임의 체험 화면.
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/home-tv.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { V1_GAMES } from '../tools/preload.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp4': 'video/mp4' };
let slow = 0, bad = 0; // slow: 그리는 코드(three.js)를 늦게 준다 = 느린 인터넷
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const d = await readFile(join(ROOT, p)); if (slow && p.endsWith('three.js')) await new Promise((r) => setTimeout(r, slow)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(d); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PHONE = { viewport: { width: 402, height: 740 }, isMobile: true, hasTouch: true }, PC = { viewport: { width: 1440, height: 860 } };
const open = async (view, path, locale = 'ko-KR') => {
  const c = await browser.newContext({ ...view, locale, serviceWorkers: 'block' }), errs = [];
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/googletagmanager|google-analytics|firestore\.googleapis|gstatic\.com\/firebasejs/, (r) => r.abort());
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(base + path); return { c, p, errs };
};
const toTv = (p) => p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#real .tv').scrollIntoView({ block: 'center' }); });
const is = (p, f, ms = 30000) => p.waitForFunction(f, null, { timeout: ms, polling: 50 }).then(() => true, () => false);
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#real .tv'), f = t.querySelector('iframe'), v = f?.contentWindow?.v1, b = t.querySelector('[data-tv-go]'), im = t.querySelector('img.now');
  return { cls: t.className, button: getComputedStyle(b).display !== 'none', still: im?.naturalWidth ? im.getAttribute('src').split('/').pop() : '', words: t.innerText.trim(), game: f ? f.src.split('/v1/')[1].split('/')[0] : '', phase: v?.game?.phase || '', rests: !!(v?.covered && v?.paused) };
});

for (const [who, view] of [['phone', PHONE], ['computer', PC]]) {
  const { c, p, errs } = await open(view, ''), go = p.locator('[data-tv-go]'), press = () => (view.hasTouch ? go.tap() : go.click());
  slow = 2500; await p.waitForTimeout(400); await toTv(p);
  await is(p, () => document.querySelector('#real .tv img.now')?.naturalWidth); const a = await look(p);
  check(`TV1 ${who}: the still picture and one button are there before the game is, with no other words on the screen`, a.button && a.still === 'tv-arcade.webp' && !a.phase && a.words === '체험하기', a);
  await press(); await p.waitForTimeout(300); const w = await look(p);
  const on = await is(p, () => document.querySelector('#real .tv.playing iframe')?.contentWindow.v1.game.phase === 'count'); await p.waitForTimeout(300);
  const n = await look(p), inside = await p.evaluate(() => { const d = document.querySelector('#real iframe').contentDocument; return { hand: d.querySelector('.dhand').classList.contains('on'), card: !!d.querySelector('.intro'), board: getComputedStyle(d.querySelector('.hud')).visibility }; });
  check(`TV2 ${who}: pressed too early, a ring turns in the button and the game starts by itself, a hand shows how to move and nothing explains`, / wait/.test(w.cls) && w.button && on && !n.button && inside.hand && !inside.card && inside.board === 'visible', { w, on, n, inside });
  await is(p, () => document.querySelector('#real iframe').contentWindow.v1.game.phase === 'play');
  const box = await p.locator('#real .tv').boundingBox(), at = (k) => ({ x: box.x + box.width * k, y: box.y + box.height * 0.82 });
  if (view.hasTouch) { const s = await c.newCDPSession(p), t = (type, k) => s.send('Input.dispatchTouchEvent', { type, touchPoints: k === null ? [] : [at(k)] }); await t('touchStart', 0.5); for (let i = 1; i <= 8; i++) { await t('touchMove', 0.5 + i * 0.03); await p.waitForTimeout(40); } } else { await p.mouse.move(at(0.5).x, at(0.5).y); await p.mouse.move(at(0.74).x, at(0.74).y, { steps: 8 }); }
  const moved = await is(p, () => document.querySelector('#real iframe').contentWindow.v1.game.me.x > 0.12, 5000);
  await p.evaluate(() => scrollTo(0, 0)); const stops = await is(p, () => document.querySelector('#real iframe').contentWindow.v1.paused, 5000); await toTv(p); const again = await is(p, () => !document.querySelector('#real iframe').contentWindow.v1.paused, 5000);
  check(`TV3 ${who}: the puck follows the ${view.hasTouch ? 'finger' : 'mouse'}, and the game waits while it is off the screen`, moved && stops && again, { moved, stops, again });
  slow = 0; await p.click('#next'); await is(p, () => /tv-collect/.test(document.querySelector('#real .tv img.now')?.src) && document.querySelector('#real .tv img.now').naturalWidth); const next = await look(p);
  const behind = await is(p, () => { const f = document.querySelector('#real iframe'); return /coinrun/.test(f?.src) && f.contentWindow?.v1?.covered; }); const b = await look(p);
  check(`TV4 ${who}: another card shows its own still and button at once, and that game gets ready behind it and rests`, next.button && !/playing/.test(next.cls) && behind && b.rests && b.phase === 'ready' && b.button, { next, b });
  const t0 = Date.now(); await press(); const quick = await is(p, () => document.querySelector('#real .tv.playing iframe')?.contentWindow.v1.game.phase === 'count', 8000);
  check(`TV5 ${who}: once ready, it starts right away`, quick && Date.now() - t0 < 3000, { quick, ms: Date.now() - t0 });
  await p.click('#next'); await is(p, () => /tv-free/.test(document.querySelector('#real .tv img.now')?.src)); const f0 = await look(p); await press(); const free = await is(p, () => document.querySelector('#real .tv.live.is-playing')); await p.click('#prev'); await is(p, () => /tv-collect/.test(document.querySelector('#real .tv img.now')?.src)); const f1 = await look(p);
  check(`TV6 ${who}: free practice (the older screen) works the same way, and going back leaves nothing behind`, f0.button && free && f1.button && !/live|playing/.test(f1.cls), { f0, free, f1 });
  const steps = await p.evaluate(() => history.length); check(`TV7 ${who}: no errors, and the games do not pile up behind the Back button`, !errs.length && steps <= 2, { errs: errs.slice(0, 3), steps });
  await c.close();
}

// 13개 게임의 체험 화면: 휴대폰 홈의 TV 크기에서. 끝난 카드의 단추까지 화면 안에, 저절로 다시 시작하지 않는다
{
  const wrong = [], { c, p, errs } = await open({ viewport: { width: 287, height: 180 }, isMobile: true, hasTouch: true }, 'play/v1/arcade/?demo=1&hl=ko');
  for (const g of V1_GAMES) for (const hl of g === 'arcade' ? ['ko', 'en', 'ja'] : ['ko']) {
    await p.goto(`${base}play/v1/${g}/?demo=1&hl=${hl}`); await is(p, () => window.v1?.begin);
    const first = await p.evaluate(() => ({ play: !!document.querySelector('.dplay')?.getClientRects().length, words: document.body.innerText.trim(), board: getComputedStyle(document.querySelector('.hud')).visibility }));
    await p.evaluate(() => window.v1.begin()); const hand = await is(p, () => document.querySelector('.dhand.on'), 6000); await is(p, () => window.v1.game.phase === 'play');
    await p.evaluate(() => { const G = window.v1.game; G.score = 41; G.t = G.dur; }); await is(p, () => !document.querySelector('#end').hidden, 8000);
    const end = await p.evaluate(async () => { const r = (q) => document.querySelector(q).getBoundingClientRect(), again = r('#again'), card = r('.card-end'); window.v1.game.step(0.05); for (let i = 0; i < 200; i++) window.v1.game.step(0.05); return { phase: window.v1.game.phase, bottom: Math.round(again.bottom), tall: Math.round(again.height), top: Math.round(card.top), wide: Math.round(card.width), h: innerHeight, w: innerWidth }; });
    const ok = first.play && first.board === 'hidden' && first.words === { ko: '체험하기', en: 'Try it', ja: '体験する' }[hl] && hand && end.phase === 'end' && end.bottom <= end.h && end.top >= 0 && end.tall >= 44 && end.wide <= end.w;
    if (!ok) wrong.push(`${g} ${hl} ${JSON.stringify({ first, hand, end })}`);
  }
  check('TV8 all 13 games in the smallest TV: one button and no words before, a hand while counting, and the end card fits with its button and stays until pressed', !wrong.length && !errs.length, { wrong: wrong.slice(0, 3), errs: errs.slice(0, 3) });
  await c.close();
}
await browser.close(); server.close();
console.log(bad ? `\nHOME TV: ${bad} FAILED` : '\nHOME TV: ALL PASSED');
process.exit(bad ? 1 : 0);
