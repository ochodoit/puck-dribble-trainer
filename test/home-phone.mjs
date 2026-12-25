// 휴대폰 홈 시험 (2026-12-23 운영자가 아이폰에서 찾은 것): node test/home-phone.mjs
//  1) 체험하기를 누르고 손가락으로 끌면 열세 게임 모두 퍽이 따라온다 (자리가 NaN 이 되어 퍽이 사라진 적이 있다)
//  2) 주소 막대가 접히며 화면 높이가 바뀌어도 쪽 길이가 그대로다 (툭툭 밀림)
//  3) CSS 보다 코드가 먼저 돌아도 단추 줄을 문장으로 묶지 않는다  4) 영상은 누르지 않아도 되풀이, 질문은 접힌 채, 투명도 막대
//  5) 나이대별 1위와 팀 순위의 이름이 잘리지 않고 나이가 한 줄이다: 폰부터 눕힌 태블릿, PC 까지 세 언어 (2026-12-26)
//  6) 그 제목 줄의 펼침 화살표가 혼자 아랫줄로 떨어지지 않는다: 영어 아이폰에서 그랬다 (2026-12-26)
//  7) 순위를 펼쳤을 때 마지막 줄의 선과 다음 칸의 선이 두 줄로 겹치지 않고, '모두 보기'가 아랫선에 붙지 않는다 (2026-12-26)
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
{
  const out = [], head = [], ends = [];
  for (const [lang, path] of [['ko', ''], ['en', 'en/'], ['ja', 'ja/']]) {
    const c = await b.newContext({ locale: { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' }[lang], viewport: { width: 402, height: 790 } }), p = await c.newPage(), cdp = await c.newCDPSession(p);
    const arrow = async (sel) => { // 펼침 화살표(summary::after)는 요소가 아니라서 개발 도구로 가운데 자리를 읽는다
      const { root } = await cdp.send('DOM.getDocument', { depth: 1 }), { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel }), { node } = await cdp.send('DOM.describeNode', { nodeId });
      const q = (await cdp.send('DOM.getBoxModel', { backendNodeId: node.pseudoElements.find((e) => e.pseudoType === 'after').backendNodeId })).model.border;
      return [(q[0] + q[2] + q[4] + q[6]) / 4, (q[1] + q[3] + q[5] + q[7]) / 4];
    };
    await c.route(/\/src\/firebase-config\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" })); // 순위는 읽지 않고 빈자리를 지키는 동물 선수와 눈사람 팀으로
    await p.goto(base + path);
    await p.evaluate(async () => {
      const W = await import('/src/week-top.js'), T = await import('/src/team-rank.js'); T.saveTeams([]); await W.showMonthTeams(document.querySelector('[data-teams]'));
      const root = document.querySelector('[data-week-top]'); for (const li of root.querySelectorAll('[data-top]')) W.paintTop(root, li, null, 'v2_quick@60');
      document.querySelector('[data-live]').hidden = false; // 진짜 기록이 있을 때처럼 '실시간'까지 (제목 줄이 가장 길 때)
      document.querySelectorAll('.h-ages').forEach((d) => { d.open = true; }); await Promise.all(['800 17px Poppins', 'italic 800 22px Sansita'].map((f) => document.fonts.load(f))); await document.fonts.ready;
    });
    for (const width of [344, 360, 375, 384, 390, 402, 412, 430, 600, 744, 768, 820, 1024, 1080, 1133, 1180, 1280, 1440]) {
      await p.setViewportSize({ width, height: 800 }); await p.waitForTimeout(60);
      out.push(...await p.evaluate(() => {
        const cut = [...document.querySelectorAll('.h-top-who > *, .h-teams-list li > *')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent), r = document.createRange();
        for (const age of document.querySelectorAll('.h-top-age')) for (const n of age.childNodes) { r.selectNodeContents(n); if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) cut.push(`${n.textContent} 두 줄`); }
        return cut;
      }).then((v) => v.map((t) => `${lang} ${width}px ${t}`)));
      if (width <= 900) for (const sel of ['.h-top summary', '.h-teams summary']) {
        const [x, y] = await arrow(sel), r = await p.evaluate((s) => { const e = document.querySelector(s), q = e.getBoundingClientRect(), row = [...e.children].map((n) => n.getBoundingClientRect()); return { mid: q.y + q.height / 2, right: Math.max(...row.map((n) => n.right)), split: row.some((n) => n.top > row[0].bottom - 4) }; }, sel);
        if (r.split || Math.abs(y - r.mid) > 4 || x - r.right < 8) head.push(`${lang} ${width}px ${sel}`);
      }
      if (width <= 900) ends.push(...(await p.evaluate(() => {
        const last = document.querySelector('.h-top-list li:last-child'), teams = document.querySelector('.h-teams'), box = teams.getBoundingClientRect(), line = (e, side) => parseFloat(getComputedStyle(e)[`border${side}Width`]) > 0, all = document.createRange(); all.selectNodeContents(document.querySelector('.h-teams-foot a'));
        return [line(last, 'Bottom') && line(teams, 'Top') && box.top - last.getBoundingClientRect().bottom < 12 && '선 두 줄', line(teams, 'Bottom') && box.bottom - all.getBoundingClientRect().bottom < 10 && '모두 보기가 선에 붙음'].filter(Boolean);
      })).map((t) => `${lang} ${width}px ${t}`));
    }
    if (await p.locator('.h-top-list li.is-pal').count() !== 5 || await p.locator('.h-teams-list li.is-pal').count() !== 1) out.push(`${lang} 순위가 그려지지 않음`);
    await c.close();
  }
  check('HP8 names in the age and team rankings are never cut and each age stays on one line, from phones to PCs in three languages', !out.length, out.slice(0, 12).join(' | '));
  check('HP9 the heading, the live sign and the arrow of both rankings stay on one line on phones and tablets in three languages', !head.length, head.slice(0, 12).join(' | '));
  check('HP10 opened rankings never end in two lines side by side and "See all" keeps clear of the line below it', !ends.length, ends.slice(0, 12).join(' | '));
}
await b.close(); server.close();
process.exit(bad ? 1 : 0);
