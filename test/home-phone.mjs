// 휴대폰 홈 시험 (2026-12-23 운영자가 아이폰에서 찾은 것): node test/home-phone.mjs
//  1) 체험하기를 누르고 손가락으로 끌면 열세 게임 모두 퍽이 따라온다 (자리가 NaN 이 되어 퍽이 사라진 적이 있다)
//  2) 주소 막대가 접히며 화면 높이가 바뀌어도 쪽 길이가 그대로다 (툭툭 밀림)
//  3) CSS 보다 코드가 먼저 돌아도 단추 줄을 문장으로 묶지 않는다  4) 영상은 누르지 않아도 되풀이, 질문은 접힌 채, 투명도 막대
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json' };
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try {
    const d = await readFile(join(ROOT, p)), m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), h = { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    if (m) { const a = Number(m[1]), b = m[2] ? Number(m[2]) : d.length - 1; r.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${d.length}` }); r.end(d.subarray(a, b + 1)); } else { r.writeHead(200, h); r.end(d); }
  } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, ok));
const base = `http://localhost:${server.address().port}/`;
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ` ${info}` : ''}`); };
const b = await chromium.launch(process.env.HOME_CHROME ? { channel: 'chrome' } : { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const phone = { viewport: { width: 402, height: 690 }, isMobile: true, hasTouch: true, locale: 'ko-KR' };
{
  const p = await (await b.newContext(phone)).newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(base); await p.waitForTimeout(1800);
  const len = () => p.evaluate(() => document.documentElement.scrollHeight);
  const a = await len(); await p.setViewportSize({ width: 402, height: 775 }); await p.waitForTimeout(400); const c = await len(); await p.setViewportSize({ width: 402, height: 690 });
  check('HP1 the page keeps its length when the address bar folds (viewport height changes)', Math.abs(a - c) <= 2, `${a} -> ${c}`);
  await p.evaluate(() => document.querySelector('#proof').scrollIntoView()); await p.waitForTimeout(2500);
  const v = await p.evaluate(() => { const e = [...document.querySelectorAll('.pf video')].find((x) => getComputedStyle(x).display !== 'none'); return { on: !e.paused, t: e.currentTime, btn: getComputedStyle(document.querySelector('.pf-btn')).display, open: document.querySelectorAll('.asks details[open]').length }; });
  check('HP2 the real video loops by itself without a button; questions stay closed until tapped', v.on && v.btn === 'none' && v.open === 0, JSON.stringify(v));
  const o = await p.evaluate(() => { const r = document.querySelector('#tp-r'); r.value = 100; r.dispatchEvent(new Event('input')); return [getComputedStyle(document.querySelector('.tp-puck')).opacity, document.querySelector('.tp-row output').textContent]; });
  check('HP3 the transparency bar fades the puck', o[0] === '0' && o[1] === '100%', o.join());
  check('HP4 no errors', !errors.length, errors.join(' | '));
}
{
  const p = await (await b.newContext(phone)).newPage(), on = () => p.evaluate(() => document.documentElement.classList.contains('on'));
  await p.goto(base); await p.waitForTimeout(1200);
  const size = await p.evaluate(() => { const r = document.querySelector('#flip').getBoundingClientRect(); return Math.min(r.width, r.height); });
  await p.tap('#flip'); await p.waitForFunction(() => document.documentElement.classList.contains('done'), null, { timeout: 15000 }); const a = await on();
  await p.tap('#flip'); await p.waitForTimeout(200); const back = await on(); await p.tap('#flip'); await p.waitForTimeout(200); const again = await on(); // 바뀌는 중에 눌러도 되감긴다
  await p.tap('#flip'); await p.waitForTimeout(3500); const end = await on();
  check('HP7 the small picture button turns the room into a rink and back as often as you tap', size >= 44 && a && !back && again && !end, JSON.stringify({ size, a, back, again, end }));
}
{
  const c = await b.newContext(phone); await c.route(/\/home\.css$/, async (r) => { await new Promise((ok) => setTimeout(ok, 300)); r.fulfill({ contentType: 'text/css', body: '' }); }); // 모양이 없을 때와 같은 상황
  const p = await c.newPage(); await p.goto(base); await p.waitForTimeout(1200);
  const n = await p.evaluate(() => ({ snt: document.querySelectorAll('.act .snt').length, kids: document.querySelector('.act').children.length }));
  check('HP5 the button row is never wrapped as a sentence', n.snt === 0 && n.kids === 3, JSON.stringify(n));
}
{
  const c = await b.newContext(phone), p = await c.newPage(), cdp = await c.newCDPSession(p), out = [];
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  for (const g of ['arcade', 'coinrun', 'quickhands', 'shuttle', 'reaction', 'signal', 'choice', 'fig8', 'fig8v', 'shape', 'widths', 'n2w', 'wide']) {
    await p.goto(`${base}play/v1/${g}/?demo=1&hl=ko`); await p.waitForSelector('.dplay'); await p.waitForTimeout(3200); // 준비 화면에 잠깐 머문 뒤
    await p.tap('.dplay'); await p.waitForFunction(() => window.v1.game.phase === 'play', null, { timeout: 60000 });
    const at = () => p.evaluate(() => { const m = window.v1.game.me; return typeof m === 'object' && m ? [m.x, m.z] : [NaN, NaN]; });
    const r = await p.evaluate(() => { const q = document.querySelector('#cv').getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height * 0.6, q.width]; });
    await touch('touchStart', r[0], r[1]);
    const go = async (d) => { for (let i = 1; i <= 6; i++) { await touch('touchMove', r[0] + d * r[2] * i / 6, r[1]); await p.waitForTimeout(40); } await p.waitForTimeout(700); return at(); };
    const L = await go(-0.2), R = await go(0.2); await touch('touchEnd');
    if (!([...L, ...R].every(Number.isFinite) && R[0] - L[0] > 0.1)) out.push(`${g} ${L} ${R}`);
  }
  check('HP6 in the camera-free trial the puck follows the finger in all 13 games', !out.length, out.join(' | '));
}
await b.close(); server.close();
process.exit(bad ? 1 : 0);
