// 기기 크기 시험 (2026-12-24 운영자가 아이폰에서 찾은 것: 라커의 네 번째 칸이 아랫줄로, 방 그림이 끝난 뒤의 빈 벽)
// 창을 연 채로 화면 크기를 바꿔 가며(주소창이 접히고 펴질 때, 눕힐 때처럼) 글자 넘침, 옆으로 밀림, 화면 밖 단추, 겹친 단추, 휑한 끝줄, 방의 빈 벽을 찾는다
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/screens.mjs   (run.mjs 에서도 부른다)
//   SCREENS=all  크기 50가지 (보통은 13가지)      SIZES=402x690,768x954  그 크기만      WINDOWS=record,room  그 창만      SHOTS=폴더  걸린 화면을 그림으로 남긴다
import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ALL = process.env.SCREENS === 'all', SHOTS = process.env.SHOTS || '', [ONLY, OWN] = ['WINDOWS', 'SIZES'].map((k) => (process.env[k] || '').split(',').filter(Boolean));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
/** [손가락 기기, 마우스 기기] 의 화면 크기 (브라우저 막대를 뺀 크기) */
const TOUCH = OWN.length ? OWN.map((s) => s.split('x').map(Number)) : ALL ? [[320, 568], [344, 720], [360, 560], [360, 640], [360, 740], [375, 553], [375, 667], [390, 664], [390, 745], [402, 690], [402, 790], [412, 785], [430, 739], [440, 760],
  [568, 320], [640, 360], [667, 331], [667, 375], [740, 360], [780, 300], [812, 331], [844, 390], [874, 350], [915, 350], [932, 430], [956, 380],
  [507, 910], [600, 880], [673, 760], [744, 1026], [768, 954], [820, 1073], [834, 1087], [1024, 1260], [760, 673], [1024, 698], [1133, 650], [1180, 720], [1194, 734], [1366, 920]]
  : [[320, 568], [360, 640], [402, 690], [402, 790], [667, 331], [844, 390], [768, 954], [820, 1073], [1180, 720]];
const MOUSE = OWN.length ? TOUCH : ALL ? [[683, 650], [900, 1200], [1024, 600], [1280, 600], [1280, 720], [1366, 650], [1440, 780], [1536, 730], [1920, 950], [2560, 1300]] : [[683, 650], [1024, 698], [1366, 650], [1920, 950]];

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && info ? ` ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''}`); };
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const errors = [];
const day = (back) => { const t = new Date(Date.now() - back * 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
/** 며칠 해 본 아이의 기기 */
const STORE = {
  'puck-trainer.settings.v1': { puckModel: { r: 20, g: 20, b: 22, area: 90 }, stickModel: { r: 220, g: 90, b: 40, area: 300 }, floorMode: 'manual', manualQuad: [[0.25, 0.3], [0.75, 0.3], [0.85, 0.8], [0.15, 0.8]], sound: false },
  'puck-trainer.daily.v1': { day: '', days: [day(3), day(1)], dev: 'abcd1234' }, 'puck-trainer.first-done': '1', 'puck-trainer.touch.v1': { n: 12640 },
  'puck-trainer.scores.v1': { 'v2_quick@60': 52, 'v2_figure8@60': 21, 'v2_arcade@60': 88 }, 'puck-trainer.stars.v1': { 'quick.normal': 3, 'figure8.normal': 1, 'arcade.normal': 2 },
  'puck-trainer.progress.v1': { plays: 24, comboBest: 22, any3: true, courses: ['speed'], courseRuns: 2, games: ['quick', 'figure8', 'arcade'], badges: { first: '2026-12-20', perfect: '2026-12-21' }, train: { speed: 5 }, levelIdx: 0 },
  'puck-trainer.jersey.v1': { pattern: 'retro', name: 'HAWK', num: '9' },
};
async function open(path, vp, { lang = 'ko-KR', touch = true, store = STORE } = {}) {
  const c = await browser.newContext({ locale: lang, viewport: vp, permissions: ['camera'], isMobile: touch, hasTouch: touch });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  await c.addInitScript((s) => { window.__puckNoV1 = true; if (sessionStorage.getItem('seed')) return; sessionStorage.setItem('seed', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, store);
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`${path} ${e.message}`));
  await p.goto(base + path); await p.waitForFunction(() => window.__puckTrainer?.account); await p.waitForTimeout(400);
  return p;
}
const click = (p, q) => p.evaluate((q) => document.querySelector(q).click(), q);
const shut = (p) => p.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')));
const show = (p, id) => p.evaluate((id) => document.getElementById(id).classList.remove('hidden'), id);
/** 화면 어디서나 창을 여는 단추를 잠깐 만들어 누른다 */
const by = (p, attr) => p.evaluate((a) => { const b = document.createElement('button'); b.setAttribute(a, 'back'); document.body.append(b); b.click(); b.remove(); }, attr);
const room = async (p) => { await by(p, 'data-open-room'); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); };
const result = (p) => p.evaluate(() => {
  const g = window.__puckTrainer.game; g.setMode('quick');
  g.onEnd({ mode: g.mode, score: 46, shown: 92, reason: 'time', elapsed: 60, limit: 60, seconds: 60, invisible: false, level: 'normal', rankKey: 'v2_quick@60', comboBest: 18, items: [['점수', 92], ['터치', 41], ['최고 연속', 18], ['초당', '0.7'], ['3시', 15], ['12시', 12], ['9시', 14]], trackRate: 0.97, moved: 30, v1: { stars: 2, targets: [20, 35, 50], unit: '점', dur: 60, touches: 41 } });
});
const WINDOWS = {
  start: ['#splash', async () => {}],
  record: ['#panel-card', (p) => by(p, 'data-open-card')],
  room: ['#panel-room', room],
  trophies: ['#panel-wins', async (p) => { await room(p); await click(p, '.rm-dot.cup'); await p.waitForSelector('.cs-case'); }],
  trophy: ['#panel-wins', async (p) => { await room(p); await click(p, '.rm-dot.cup'); await p.waitForSelector('.cs-case'); await click(p, '[data-item="speed"]'); }],
  goal: ['#panel-wins', async (p) => { await room(p); await click(p, '.rm-next'); await p.waitForSelector('.rm-show'); }],
  decorate: ['#panel-room', async (p) => { await room(p); await click(p, '.rm-dot.deco'); await p.waitForSelector('.rm-tray.on'); }],
  letters: ['#panel-room', async (p) => { await room(p); await click(p, '.rm-dot.deco'); await p.waitForSelector('.rm-tray.on'); await click(p, '[data-tab="letters"]'); }],
  pictures: ['#panel-room', async (p) => { await room(p); await click(p, '.rm-dot.deco'); await p.waitForSelector('.rm-tray.on'); await click(p, '[data-tab="pictures"]'); }],
  flag: ['#panel-room', async (p) => { await room(p); await click(p, '.rm-flag'); await p.waitForSelector('.rm-write'); }],
  brag: ['#panel-brag', async (p) => { await room(p); await click(p, '[data-brag="room"]'); await p.waitForSelector('#brag-body:not(.busy) .bg-pic img[src]', { timeout: 15000 }); }],
  jersey: ['#panel-jersey', async (p) => { await by(p, 'data-open-jersey'); await p.waitForSelector('#panel-jersey:not(.hidden) .jm-cv'); }],
  week: ['#panel-week', async (p) => { await room(p); await click(p, '.rm-dot.week'); }],
  result: ['#panel-result', result],
  finish: ['#panel-finish', async (p) => { await result(p); await click(p, '#btn-result-finish'); }],
  picker: ['#panel-mode', async (p) => { await result(p); await click(p, '#btn-result-mode'); await p.waitForSelector('#panel-mode:not(.hidden)'); await click(p, '#mode-list .deck-pager button[data-i="1"]'); }], // 게임이 셋이고 이름이 긴 카드
  ranking: ['#panel-rank', async (p) => { await result(p); await shut(p); await click(p, '#btn-rank'); }],
  settings: ['#panel-settings', (p) => show(p, 'panel-settings')],
  login: ['#panel-login', (p) => click(p, '#btn-splash-login')],
  asked: ['#panel-room', async (p) => { // 로그인한 아이의 방: 제목에 긴 별명, 예전에 만든 유니폼을 계정에도 저장할지 묻는 줄 (로그인하므로 맨 끝에)
    await p.evaluate(async () => { const a = window.__puckTrainer.account, nick = { ko: '번개손스틱왕김하늘이당', en: 'Alexander_99', ja: 'スティック王者ハルト九' }[document.documentElement.lang]; await a.register({ loginId: 'longname1', password: 'Hockey9087', nick, country: 'KR', team: '', age: 15, stick: 'L', number: 9 }); localStorage.setItem(`puck-trainer.jersey.v1@${a.current().id}`, JSON.stringify({ pattern: 'retro', name: 'HAWK', num: '9' })); document.querySelector('#btn-settings').click(); });
    await shut(p); await room(p); await p.waitForSelector('#room-ask:not([hidden])');
  }],
};
/** 보이는 창 하나를 훑는다 */
const audit = (p, sel) => p.evaluate((sel) => {
  const root = document.querySelector(sel), out = { text: [], side: [], off: [], hit: [], hole: [], wall: [] };
  const seen = (e) => { if (e.checkVisibility && !e.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) return false; for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (+s.opacity < 0.05 || s.clipPath?.includes('50%') || (s.clip && s.clip !== 'auto' && s.position === 'absolute')) return false; } const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const nm = (e) => `${e.id ? `#${e.id}` : e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/)[0]}` : ''}`;
  const SLIDE = '.rm-pan, .jm-pt, .rt-strip', APART = '.deck-card:not(.cur), [inert], [aria-hidden="true"]'; // 옆으로 미는 칸, 고르기 창에서 옆으로 내민 카드
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) { // 글자가 칸(테두리, 바탕, 넘침 가림이 있는 가장 가까운 것)이나 화면 밖으로
    const t = n.nodeValue.trim(), e = n.parentElement; if (!t || !e || e.closest(APART) || !seen(e)) continue;
    const R = document.createRange(); R.selectNodeContents(n); const rs = [...R.getClientRects()].filter((r) => r.width > 0.5); if (!rs.length) continue;
    const l = Math.min(...rs.map((r) => r.left)), r = Math.max(...rs.map((r) => r.right)); let box = e;
    while (box && box !== root) { const s = getComputedStyle(box); if (s.display !== 'inline' && (parseFloat(s.borderLeftWidth) > 0 || !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(s.backgroundColor) || s.overflowX !== 'visible')) break; box = box.parentElement; }
    const b = (box || root).getBoundingClientRect(), over = Math.max(b.left - l, r - b.right);
    if (over > 0.5) out.text.push(`${nm(box || root)} "${t.slice(0, 16)}" +${Math.round(over)}`); else if (!e.closest(SLIDE) && (l < -0.5 || r > innerWidth + 0.5)) out.text.push(`screen "${t.slice(0, 16)}"`);
  }
  for (const e of [document.documentElement, ...root.querySelectorAll('.modal-card')]) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'hidden') out.side.push(`${nm(e)} +${e.scrollWidth - e.clientWidth}`);
  const bs = [...root.querySelectorAll('button, a[href], input, select')].filter((e) => !e.closest(`.rm-frame, ${APART}`) && !e.matches('.rm-thing, .rm-board, .rm-cal, .rm-cabinet, .rm-flag') && seen(e)), box = bs.map((e) => e.getBoundingClientRect());
  const stuck = (e) => { for (let x = e; x && x !== root; x = x.parentElement) if (/sticky|fixed/.test(getComputedStyle(x).position)) return true; return false; }, page = document.scrollingElement;
  bs.forEach((e, i) => {
    const a = box[i]; if (!e.closest(SLIDE) && (a.left < -1 || a.right > innerWidth + 1)) out.off.push(`${nm(e)} sideways ${Math.round(Math.max(-a.left, a.right - innerWidth))}`);
    let sc = e.parentElement; while (sc && sc !== document.documentElement && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight + 1)) sc = sc.parentElement;
    if ((!sc || sc === document.documentElement) && page.scrollHeight <= page.clientHeight + 1 && (a.top < -1 || a.bottom > innerHeight + 1)) out.off.push(`${nm(e)} ${Math.round(Math.max(-a.top, a.bottom - innerHeight))}`); // 내려서 볼 수도 없는 단추
    bs.forEach((f, j) => { if (j <= i || e.contains(f) || f.contains(e) || stuck(e) !== stuck(f)) return; const d = box[j]; if (Math.min(a.right, d.right) - Math.max(a.left, d.left) > 2 && Math.min(a.bottom, d.bottom) - Math.max(a.top, d.top) > 2) out.hit.push(`${nm(e)} / ${nm(f)}`); });
  });
  for (const g of root.querySelectorAll('.deck-card.cur .deck-game')) { // 고르기 창의 게임 한 칸: 그림, 이름과 설명, 별, 시간, 최고 점수가 서로 겹치거나 칸 밖으로
    const G = g.getBoundingClientRect(), parts = [...g.querySelectorAll('.drill, b, .card-stars, .time, .best')].filter(seen), lines = (e) => { if (!e.matches('b, .time, .best')) return [e.getBoundingClientRect()]; const R = document.createRange(); R.selectNodeContents(e); return [...R.getClientRects()].filter((r) => r.width > 1); }, at = parts.map(lines);
    parts.forEach((a, i) => { for (const r of at[i]) if (r.left < G.left - 1 || r.right > G.right + 1 || r.top < G.top - 1 || r.bottom > G.bottom + 1) out.text.push(`game row ${nm(a)} +${Math.round(Math.max(G.left - r.left, r.right - G.right, G.top - r.top, r.bottom - G.bottom))}`); parts.forEach((b, j) => { if (j > i && at[i].some((r) => at[j].some((d) => Math.min(r.right, d.right) - Math.max(r.left, d.left) > 3 && Math.min(r.bottom, d.bottom) - Math.max(r.top, d.top) > 4))) out.hit.push(`game row ${nm(a)} / ${nm(b)}`); }); });
  }
  for (const g of root.querySelectorAll('.pc-badges, .pc-lk-row, .pc-train, .cs-row, .cs-goals, .jm-pt, .fn-next, .sp-mins, .tips')) { // 칸을 늘어놓은 곳: 앞줄은 꽉 찼는데 어느 줄이 삼분의 일 넘게 비었다
    if (!seen(g)) continue; const G = g.getBoundingClientRect(), rows = [];
    for (const x of g.children) { const r = x.getBoundingClientRect(), m = rows.find((q) => r.top < q.b - 4 && r.bottom > q.t + 4); if (m) { m.l = Math.min(m.l, r.left); m.r = Math.max(m.r, r.right); m.n++; } else rows.push({ t: r.top, b: r.bottom, l: r.left, r: r.right, n: 1 }); }
    if (rows.some((q) => (q.r - q.l) / G.width < 0.67)) out.hole.push(`${nm(g)} ${rows.map((q) => q.n).join('+')}`);
  }
  const pan = sel === '#panel-room' && root.querySelector('.room-view:not(.editing) > .rm-pan'); // 꾸밀 때는 방이 다 보이게 물러서서 옆이 빈다
   if (pan) { const a = pan.getBoundingClientRect(), b = pan.querySelector('.rm-scene').getBoundingClientRect(), gap = Math.max(b.left - a.left, a.right - b.right); if (gap > 0.6) out.wall.push(`+${Math.round(gap)}`); }
  return out;
}, sel);

const found = { text: [], side: [], off: [], hit: [], hole: [], wall: [] }; let looked = 0;
for (const [lang, root] of [['ko-KR', '/play/'], ['en-US', '/en/play/'], ['ja-JP', '/ja/play/']]) for (const touch of [true, false]) {
  const sizes = (touch ? TOUCH : MOUSE).map(([width, height]) => ({ width, height })), p = await open(root, sizes[0], { lang, touch });
  for (const [name, [sel, go]] of Object.entries(WINDOWS)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    await p.setViewportSize(sizes[0]); await shut(p); await go(p); await p.waitForSelector(sel, { timeout: 8000 }); await p.waitForTimeout(sel === '#panel-room' ? 2500 : 400);
    for (const s of sizes) {
      await p.setViewportSize(s); await p.waitForTimeout(140); const r = await audit(p, sel); looked++; const at = `${lang.slice(0, 2)} ${name} ${s.width}x${s.height}`, any = Object.entries(r).filter(([, v]) => v.length);
      for (const [k, v] of any) found[k].push(`${at}: ${[...new Set(v)].slice(0, 3).join(', ')}`);
      if (SHOTS && any.length) await p.screenshot({ path: join(SHOTS, `${at.replaceAll(' ', '-')}.png`) });
    }
  }
  await p.context().close();
}
const few = (a) => `${a.length}: ${a.slice(0, 6).join(' | ')}`;
check(`SZ1 text stays inside its box and the screen (${looked} screens: ${Object.keys(WINDOWS).length} windows, 3 languages, phones to big monitors)`, !found.text.length, few(found.text));
check('SZ2 no window slides sideways', !found.side.length, few(found.side));
check('SZ3 every button is on the screen or can be scrolled to', !found.off.length, few(found.off));
check('SZ4 no two buttons cover each other, and nothing inside a game row does', !found.hit.length, few(found.hit));
check('SZ5 rows of cards have no lonely last card', !found.hole.length, few(found.hole));
check('SZ6 the picture of my room always fills its window, whatever size the window becomes', !found.wall.length, few(found.wall));

if (!ONLY.length || ONLY.includes('room')) { // 방을 손가락으로 민다 (가입을 권하는 줄은 닫아 둔 손님). 크기는 아이폰 크롬: 주소창이 접히면 402x790, 펴지면 402x690
  const p = await open('/play/', { width: 402, height: 790 }, { store: { ...STORE, 'puck-trainer.join-ask.v1': { n: 2, got: 0 } } }), cdp = await p.context().newCDPSession(p); await room(p);
  const view = () => p.evaluate(() => { const a = document.querySelector('.rm-pan').getBoundingClientRect(), s = document.querySelector('.rm-scene').getBoundingClientRect(), go = document.querySelector('.rm-dot.play').getBoundingClientRect(); return { ...document.querySelector('#room-view').room.view(), full: s.left <= a.left + 0.6 && s.right >= a.right - 0.6, w: s.width, go: go.left >= 0 && go.right <= innerWidth, side: [...document.querySelectorAll('.rm-side')].map((b) => !b.hidden).join() }; });
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), rest = (ms) => p.waitForTimeout(ms);
  const swipe = async (x0, x1, ms, y = 640) => { await touch('touchStart', x0, y); for (let i = 1; i <= 6; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / 6, y); await rest(ms / 6); } await touch('touchEnd'); };
  const mid = (q) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q), shown = (id) => p.evaluate((id) => !document.querySelector(id).classList.contains('hidden'), id);
  await rest(1000); const fresh = await p.evaluate(() => { const r = document.querySelector('.rm-thing:not(.none)').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }); await rest(3000); const home = await view();
  check('SZ7 a newly earned thing is shown first, then the view comes back to the practice button', fresh && home.go && home.full, { fresh, home });
  for (let i = 0; i < 4; i++) await swipe(380, 40, 60); await rest(1500); const end = await view(); await p.setViewportSize({ width: 402, height: 690 }); await rest(200); const bar = await view(); await p.setViewportSize({ width: 402, height: 790 }); await rest(200); const back = await view();
  check('SZ8 swiped hard to the right end, and the address bar comes and goes: never past the picture', end.full && end.at === end.far && end.side === 'true,false' && bar.full && bar.w < end.w - 100 && back.full, { end, bar, back });
  await touch('touchStart', 300, 600); await touch('touchMove', 200, 600); await p.setViewportSize({ width: 402, height: 690 }); await rest(150); await touch('touchMove', 40, 600); const during = await view(); await touch('touchEnd'); await rest(1400); await p.setViewportSize({ width: 874, height: 350 }); await rest(200); const flat = await view(); await p.setViewportSize({ width: 402, height: 690 }); await rest(200); const up = await view();
  check('SZ9 the same while a finger is on it, on its side, and turned back up (with the practice button in view)', during.full && flat.full && flat.far === 0 && up.full && up.go, { during, flat, up });
  for (let i = 0; i < 2; i++) { await click(p, '.rm-side.l'); await rest(600); } const left = await view(); let [x, y] = await mid('.rm-dot.cup'); await touch('touchStart', x, y); await touch('touchMove', x - 40, y); await touch('touchMove', x - 70, y); await rest(150); await touch('touchEnd'); await rest(300); const slid = await view(), quiet = !(await shown('#panel-wins')); [x, y] = await mid('.rm-dot.cup'); await p.touchscreen.tap(x, y); await rest(400);
  check('SZ10 a drag that starts on a button only moves the room, a tap opens its window', left.at === 0 && left.side === 'false,true' && slid.at > 20 && quiet && await shown('#panel-wins'), { left, slid, quiet });
  await click(p, '[data-close="panel-wins"]'); await p.evaluate(() => document.querySelector('[data-close="panel-room"]').focus()); let stops = 0, lost = 0; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); await rest(15); const r = await p.evaluate(() => { const e = document.activeElement; if (!document.querySelector('.rm-pan').contains(e)) return null; const a = e.getBoundingClientRect(); return a.left >= -1 && a.right <= innerWidth + 1; }); if (r !== null) { stops++; if (!r) lost++; } }
  check('SZ11 with a keyboard every thing in the room comes into view', stops > 14 && !lost && (await view()).full, { stops, lost }); await p.context().close();
}
check('SZ99 no errors on any of these screens', errors.length === 0, [...new Set(errors)].slice(0, 5));
await browser.close(); server.close();
console.log(bad ? `FAIL screens: ${bad}` : 'PASS screens: 기기 크기마다 창 열세 개와 방 밀기');
process.exit(bad ? 1 : 0);
