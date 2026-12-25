// 한 기기에서 아이디를 번갈아 쓰는 시험 (2026-12-25): 유니폼, 방, 별, 도장이 사람마다 따로인가 (src/mine.js, src/from-account.js, main.js switchWho)
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/who.mjs   (run.mjs 에서도 부른다)
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && info ? ` ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''}`); };
/** 브라우저의 localStorage 흉내. full: 이만큼 쓰면 가득 찼다고 한다 */
const box = (start = {}) => {
  const m = new Map(Object.entries(start).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])), s = { full: Infinity, all: () => Object.fromEntries(m), get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), setItem: (k, v) => { if (s.full-- <= 0) throw new Error('QuotaExceededError'); m.set(k, String(v)); } };
  return (globalThis.localStorage = s);
};
const K = (k, who = '') => `puck-trainer.${k}.v1${who ? `@${who}` : ''}`, FLAG = (uid) => `puck-trainer.tidy-public.v1.${uid}.0`;
let n = 0; const fresh = () => import(`../src/mine.js?${++n}`); // 페이지를 새로 연 것처럼
const day = (back) => { const t = new Date(Date.now() - back * 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };

// ---------- 계산만 ----------
{ // 사람마다 따로
  box(); const m = await fresh(); m.setWho(''); m.mine.setItem(K('jersey'), 'guest');
  const a1 = m.setWho('a'), none = m.mine.getItem(K('jersey')); m.mine.setItem(K('jersey'), 'A'); const same = m.setWho('a');
  m.setWho('b'); const b0 = m.mine.getItem(K('jersey')); m.mine.setItem(K('jersey'), 'B'); m.setWho('a'); const a = m.mine.getItem(K('jersey')); m.mine.removeItem(K('jersey'));
  m.setWho('b'); const b = m.mine.getItem(K('jersey')); m.setWho('');
  check('WH1 two IDs and the guest each keep their own; an ID that logs in takes nothing from the guest', a1 && !same && none === null && b0 === null && a === 'A' && b === 'B' && m.mine.getItem(K('jersey')) === 'guest', { a1, same, none, b0, a, b });
  m.setWho('b'); const later = await fresh(); check('WH2 before the account has loaded (and on the jersey page) it is still the last person', later.whoAmI() === 'b' && later.mine.getItem(K('jersey')) === 'B');
}
{ // 나누기 전에 섞여 쌓인 것
  const old = { [K('jersey')]: 'J', [K('stars')]: 'S', 'puck-trainer.settings.v1': 'cam', 'puck-trainer.first-done': '1' };
  const s = box({ ...old, [FLAG('b')]: '1' }), m = await fresh(), moved = m.setWho('a');
  check('WH3 what was on the device before goes to the ID that was logged in, once; device settings stay', moved && s.getItem(K('jersey', 'a')) === 'J' && s.getItem(K('stars', 'a')) === 'S' && s.getItem(K('jersey')) === null && s.getItem('puck-trainer.settings.v1') === 'cam' && s.getItem('puck-trainer.first-done') === '1', s.all());
  m.setWho('b'); check('WH4 the second ID starts clean', m.mine.getItem(K('jersey')) === null && m.mine.getItem(K('stars')) === null);
  const g = box({ ...old, [FLAG('a')]: '1' }), q = await fresh(); q.setWho(''); const guest = q.mine.getItem(K('jersey'));
  q.setWho('cousin'); const cousin = q.mine.getItem(K('jersey')); q.setWho(''); const still = q.mine.getItem(K('jersey')); q.setWho('new', true); const joined = q.mine.getItem(K('jersey'));
  q.setWho('a'); const owner = q.mine.getItem(K('jersey')); q.setWho(''); q.mine.setItem(K('jersey'), 'G'); q.setWho('a'); const again = q.mine.getItem(K('jersey'));
  check('WH5 logged out at the time: the old things wait for an ID that was used here; a visitor and a new ID do not get them', guest === 'J' && cousin === null && still === 'J' && joined === null && owner === 'J' && again === 'J' && g.getItem(K('jersey')) === 'G', { guest, cousin, still, joined, owner, again });
}
{ // 예전에 다른 아이디가 쓰던 기기에서 지금은 손님: 맡아 둔 것과 손님이 새로 만든 것을 섞지 않는다 (2026-12-25)
  const start = { [K('jersey')]: 'BRO', [K('stars')]: 'S1', [K('week')]: 'W1', [K('daily')]: 'D1', [FLAG('bro')]: '1' };
  const s = box(start), m = await fresh(); m.setWho(''); m.mine.setItem(K('jersey'), 'SIS'); m.mine.setItem(K('week'), 'W1+sis'); m.mine.setItem(K('daily'), 'D2'); const p = await fresh(); p.setWho(''); p.setWho('sis', true); const sis = ['jersey', 'week', 'daily', 'stars'].map((k) => p.mine.getItem(K(k)));
  p.setWho(''); const guest = ['jersey', 'stars'].map((k) => p.mine.getItem(K(k))); p.setWho('bro'); const bro = ['jersey', 'stars', 'week', 'daily'].map((k) => p.mine.getItem(K(k))); const left = Object.keys(s.all()).filter((k) => /~old$/.test(k) || (!/@/.test(k) && /jersey|stars|week|daily/.test(k)));
  check('WH55 on a device another ID used before, signing up takes what the guest made, not what waits for that ID; the ID gets its own back without the guest’s practice', sis.join() === 'SIS,W1+sis,D2,' && guest.join() === ',S1' && bro.join() === 'BRO,S1,W1,D1' && !left.length, { sis, guest, bro, left });
  const t = box(start), q = await fresh(); q.setWho(''); q.mine.setItem(K('daily'), 'D2'); q.setWho('new', true); const none = Object.keys(t.all()).filter((k) => /@new$/.test(k)); q.setWho(''); q.mine.setItem(K('jersey'), 'SIS'); q.setWho('bro'); q.setWho(''); const stays = q.mine.getItem(K('jersey'));
  const u = box({ [K('jersey')]: 'BRO', [K('stars')]: 'S1', [FLAG('bro')]: '1', 'puck-trainer.old-owners.v1': '["bro"]' }), r = await fresh(); r.setWho(''); r.mine.setItem(K('jersey'), 'SIS'); r.setWho('sis', true); const live = [r.mine.getItem(K('jersey')), r.mine.getItem(K('stars'))]; r.setWho('bro'); live.push(r.mine.getItem(K('jersey')));
  check('WH56 only looking around takes nothing along; what the guest made stays with the guest when the old ID comes back; a device that was already waiting works the same', !none.length && stays === 'SIS' && t.getItem(K('jersey', 'bro')) === 'BRO' && live.join() === 'SIS,,BRO', { none, stays, live, u: u.all() });
}
{ // 가입하면 손님으로 모은 것이 이어진다
  const s = box(), m = await fresh(); m.setWho(''); m.mine.setItem(K('jersey'), 'G'); m.mine.setItem(K('week'), 'W'); m.setWho('new', true);
  check('WH6 signing up carries on with what the guest made', m.mine.getItem(K('jersey')) === 'G' && m.mine.getItem(K('week')) === 'W' && s.getItem(K('jersey')) === null);
  const f = box({ [K('jersey')]: 'J', [K('stars')]: 'S', [K('week')]: 'W' }), q = await fresh(); f.full = 1; q.setWho('a'); const kept = Object.values(f.all()).sort().join(''); f.full = Infinity;
  const r = await fresh(); r.setWho('a'); check('WH7 a full storage in the middle loses nothing, and the next visit finishes the move', kept === 'JSW' && ['jersey', 'stars', 'week'].every((k) => r.mine.getItem(K(k))) && f.getItem(K('stars')) === null, { kept, all: f.all() });
}
{ // 사람의 것을 쓰는 곳이 모두 목록에 있나: 빠뜨리면 가입할 때 안 따라온다
  const { MINE } = await fresh(), DEVICE = ['settings', 'who', 'old-owners'].map((k) => K(k)), miss = [];
  for (const f of await readdir(join(ROOT, 'src'))) {
    if (!f.endsWith('.js') || f === 'main.js') continue; const t = await readFile(join(ROOT, 'src', f), 'utf8');
    if (f === 'mine.js' || /from '\.\/mine\.js'/.test(t)) for (const [k] of t.matchAll(/(?<=['"])puck-trainer\.[\w-]+\.v1(?=['"])/g)) if (!MINE.includes(k) && !DEVICE.includes(k)) miss.push(`${f} ${k}`);
  }
  const rules = await readFile(join(ROOT, 'play/v1/common/rules.js'), 'utf8'), { STARS_60, starsOfKey } = await import('../src/stars.js');
  check('WH8 every per-person store is on the list that moves with a sign-up', miss.length === 0 && MINE.length === 16, miss);
  check('WH9 stars counted from an old score use the same limits as the game screens', rules.includes(`export const STARS = [${STARS_60.join(', ')}];`) && [19, 20, 34, 35, 49, 50].map((x) => starsOfKey('v2_quick@60', x)).join('') === '011223' && starsOfKey('v2_quick@180', 59) === 0 && starsOfKey('v2_quick@180', 60) === 1 && starsOfKey('v2_reaction@60-hard', 70) === 2 && starsOfKey('free', 99) === 0);
}
{ // 계정에 쌓인 기록으로 채우기
  const s = box(), { fillFromAccount } = await import('../src/from-account.js'), { loadStars } = await import('../src/stars.js'), { loadProgress } = await import('../src/progress.js'), { loadDaily } = await import('../src/daily.js'), { loadLog, weekKeys } = await import('../src/practice.js'), { loadScores, clearScores, saveBest } = await import('../src/storage.js');
  const wk = weekKeys(Date.now(), 1), act = { days: { [wk[0]]: { n: 3, s: 700 }, [wk[2]]: { n: 2, s: 300 }, [wk[4]]: { n: 1, s: 60 }, [day(0)]: { n: 0, s: 0 } }, totals: { games: 6, sec: 1060, dist: 0, touches: 500, modes: { quick: 3, reaction: 2, signal: 1 }, months: { '2026-12': { 'v2_quick@20': 14 } } }, recent: { 'v2_quick@60': [{ s: 36, at: Date.now() }], 'obstacle@60': [{ s: 900, at: Date.now() }] } };
  const best = [{ mode: 'v2_quick@60', score: 52, at: Date.now() }, { mode: 'v2_reaction@60-hard', score: 45, at: Date.now() }];
  const early = fillFromAccount(act), two = loadStars()['quick.normal']; const more = fillFromAccount(act, best), p = loadProgress(), log = loadLog(), d = loadDaily();
  check('WH10 an ID that logs in on another device gets what its account knows: stars, days, minutes, games and the badges that follow, without made-up dates or a level-up cheer', early && two === 2 && more && loadStars()['quick.normal'] === 3 && loadStars()['reaction.hard'] === 1 && !Object.keys(loadStars()).some((k) => /obstacle/.test(k))
    && log.days[wk[0]].sec === 700 && log.days[wk[0]].plays === 3 && d.days.join() === [wk[0], wk[2], wk[4]].join() && p.games.join() === 'quick,reaction' && p.any3 && p.badges.first === true && p.badges.perfect === true && p.badges.week3 === true && !p.badges.stars10 && p.levelIdx === 0 && loadScores()['v2_quick@60'] === 52, { two, stars: loadStars(), p, log, d });
  const was = JSON.stringify(s.all()), twice = fillFromAccount(act, best); clearScores(); fillFromAccount(act, best); const gone = loadScores()['v2_quick@60']; saveBest('v2_quick@60', 9);
  check('WH11 filling again changes nothing, and best scores cleared in the settings stay cleared', !twice && gone === undefined && JSON.parse(was)[K('stars')] === s.getItem(K('stars')), { twice, gone });
  const { memberTouches, addTouches, loadTouches } = await import('../src/comeback.js'); s.removeItem(K('touch')); addTouches(80); const a = memberTouches(0, true); addTouches(20); const b = memberTouches(20, false), c = memberTouches(0, false, 100); s.removeItem(K('touch')); addTouches(900); const e = memberTouches(50, false);
  check('WH12 touches made as a guest are kept after signing up; touches other people made on the device are not added', a === 80 && b === 100 && c === 100 && e === 50 && loadTouches() === 50, { a, b, c, e });
}
delete globalThis.localStorage;

// ---------- 화면 ----------
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), errors = [], PW = 'Hockey9087';
/** 바닥, 퍽, 스틱 준비를 마친 기기 */
const CAMERA = { 'puck-trainer.settings.v1': { puckModel: { r: 20, g: 20, b: 22, area: 90 }, stickModel: { r: 220, g: 90, b: 40, area: 300 }, floorMode: 'manual', manualQuad: [[0.25, 0.3], [0.75, 0.3], [0.85, 0.8], [0.15, 0.8]], sound: false } };
const JERSEY = (body, name, num) => ({ body, trim: 'white', trim2: 'black', pattern: 'plain', own: true, name, num });
async function open(path, { store = {}, config = "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" } = {}) {
  const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1180, height: 820 } });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, async (r) => { await c.hold; r.fulfill({ status: 200, contentType: 'text/javascript', body: config }); });
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  await c.addInitScript((s) => { window.__puckNoV1 = true; window.__puckNoLineBreak = true; if (localStorage.getItem('seed')) return; localStorage.setItem('seed', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, store);
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`${path} ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text())) errors.push(`${path} ${m.text().slice(0, 160)}`); });
  await p.goto(base + path); if (/play\//.test(path)) await ready(p);
  return p;
}
const ready = (p) => p.waitForFunction(() => window.__puckTrainer?.account && !document.querySelector('#auth-store-note').textContent.includes('불러오는'));
const press = (p, q) => p.evaluate((q) => document.querySelector(q).click(), q);
const stored = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
const waitWho = (p, nick) => p.waitForFunction((nick) => (window.__puckTrainer.account.current()?.nick || '') === nick && document.querySelector('#panel-login').classList.contains('hidden'), nick);
/** 진짜 가입 창으로 */
async function signUp(p, id, nick, number) {
  if (await p.evaluate(() => document.querySelector('#panel-login').classList.contains('hidden'))) await press(p, '#btn-splash-register');
  const step = (s) => p.evaluate((s) => window.__puckTrainer.authStep(s), s);
  await step(1); for (const [q, v] of [['#auth-age', '15'], ['#auth-id', id], ['#auth-pin', PW], ['#auth-pin2', PW]]) await p.fill(q, v);
  await step(2); await p.fill('#auth-nick', nick); await p.fill('#auth-number', number); await p.click('#auth-stick [data-stick="L"]');
  await step(3); await p.evaluate(() => document.querySelector('#auth-form').requestSubmit()); await waitWho(p, nick);
}
async function login(p, id, nick) { await press(p, '#btn-splash-login'); await p.fill('#auth-id', id); await p.fill('#auth-pin', PW); await p.evaluate(() => document.querySelector('#auth-form').requestSubmit()); await waitWho(p, nick); }
const logout = async (p) => { await press(p, '#btn-settings-logout'); await waitWho(p, ''); };
/** 카메라로 한 판을 마친 것처럼 결과를 넘긴다 (12분 하고 별 3개) */
const round = (p, id, shown, touches) => p.evaluate(([id, shown, touches]) => {
  const T = window.__puckTrainer, g = T.game; document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); g.setMode(id); const k = { quick: 2, shuttle: 2, reaction: 1 }[id];
  g.onEnd({ mode: g.mode, score: shown / k, shown, reason: 'time', elapsed: 720, limit: 60, seconds: 60, invisible: false, level: 'normal', rankKey: `v2_${id}@60`, comboBest: 3, items: [['점수', shown]], trackRate: 0.97, moved: 20, v1: { stars: shown >= 100 ? 3 : 2, targets: [20, 35, 50], unit: '점', dur: 60, touches } });
}, [id, shown, touches]);
/** 캔버스에 칠해진 것의 평균 색으로: red, yellow, navy … */
const HUE = `(cv) => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 250) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } r /= n; g /= n; b /= n; return !n ? '-' : r > 120 && g > 100 && b < g * 0.7 ? 'yellow' : r > g * 1.8 && r > b * 1.8 ? 'red' : b > r ? 'navy' : 'other'; }`;
const openRoom = async (p) => { await p.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); document.querySelector('[data-open-room="start"]').click(); }); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); };
/** 방에 보이는 것 */
async function room(p, open = false) {
  if (!open) await openRoom(p); await p.waitForTimeout(700);
  const v = await p.evaluate((HUE) => { const q = (s) => document.querySelector(s), hue = eval(HUE), m = q('.rm-mag[aria-label="펭귄"]').style; return { jersey: q('.rm-uni').classList.contains('none') ? '-' : hue(document.querySelectorAll('.rm-uni canvas')[0]), things: [...document.querySelectorAll('.rm-thing:not(.none)')].map((b) => b.getAttribute('aria-label')).join(), touch: q('.rm-board b').textContent, star: q('.rm-board em').textContent, stamps: document.querySelectorAll('.rm-cal li.on').length, magnet: `${Math.round(parseFloat(m.left))},${Math.round(parseFloat(m.top))}` }; }, HUE);
  if (!open) await press(p, '[data-close="panel-room"]'); return v;
}
const startJersey = (p) => p.evaluate((HUE) => eval(HUE)(document.querySelector('#back-jersey')), HUE);
/** 유니폼 만들기 창에서 옷 색을 고르고 방에 건다. 펭귄 자석도 옮긴다 (자판으로 위로 n번) */
async function dress(p, color, up) {
  await openRoom(p); await press(p, '.rm-dot.shirt'); await p.waitForSelector('#panel-jersey:not(.hidden) .jm-cv'); await p.click('.jm-pt [data-v="plain"]'); await p.click(`.jm-sw [data-v="${color}"]`); await p.click('.jm-go');
  for (let i = 0; i < up; i++) { await p.focus('.rm-mag[aria-label="펭귄"]'); await p.keyboard.press('ArrowUp'); }
  await press(p, '[data-close="panel-room"]');
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), EMPTY = { jersey: '-', things: '', touch: '0', star: '★ 0', stamps: 0 };
const title = (p) => p.evaluate(() => document.querySelector('#panel-room h2').textContent), asks = (p) => p.evaluate(() => !document.querySelector('#room-ask').hidden);
/** 보호자 주간 창의 글 */
const weekOf = async (p) => { await openRoom(p); await press(p, '.rm-dot.week'); await p.waitForSelector('#panel-week:not(.hidden) .wk-stats'); const t = await p.evaluate(() => document.querySelector('#week-body').innerText.replace(/\s+/g, ' ')); await press(p, '[data-close="panel-week"]'); await press(p, '[data-close="panel-room"]'); return t; };
/** 서버에 있는 것만 (기기 내 저장소의 계정 칸): 새 기기에 이것만 옮기면 그 기기에서 로그인한 것과 같다 */
const CLOUD = /users|activity|scores-ranked|members|rooms\.v1/, cloudOf = (all) => Object.fromEntries(Object.entries(all).filter(([k]) => CLOUD.test(k) && !k.includes('@')));

let hub, rooms; { // 손님으로 하다가 가입, 로그아웃, 형제가 가입, 번갈아 로그인 (페이지를 새로 열지 않고)
  const p = await open('/play/', { store: CAMERA }); await dress(p, 'red', 3); await round(p, 'quick', 110, 41); await p.waitForSelector('#guest-join'); const guest = await room(p);
  await round(p, 'quick', 110, 0); await p.waitForSelector('#guest-join'); await p.click('#guest-join'); await signUp(p, 'kidone', '첫째', '9'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'))); const one = await room(p);
  check('WH20 a guest who signs up keeps the jersey, the things, the stamp and the touches', guest.jersey === 'red' && /첫 퍽/.test(guest.things) && /별 메달/.test(guest.things) && guest.touch === '41' && guest.star === '★ 3' && guest.stamps === 1 && same(one, guest) && (await stored(p, K('jersey'))) === null, { guest, one });
  await logout(p); const out = await room(p), outStart = await startJersey(p), page = await p.evaluate(() => document.querySelector('#splash').classList.contains('is-back'));
  check('WH21 after logging out the room is the guest’s: empty, magnets where they started, and the start page shows the first jersey', same({ ...out, magnet: 0 }, { ...EMPTY, magnet: 0 }) && out.magnet !== one.magnet && outStart === 'navy' && page, { out, outStart, page });
  await signUp(p, 'kidtwo', '둘째', '88'); await p.waitForTimeout(300); const left = await p.evaluate(() => window.__puckTrainer.app.lastResult), two0 = await room(p); await dress(p, 'yellow', 6); await round(p, 'shuttle', 75, 7); await p.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'))); const two = await room(p);
  check('WH27 the game the first one just played is not left for the second to show off', left === null);
  await openRoom(p); const named = await title(p); await press(p, '[data-close="panel-room"]');
  check('WH22 the second ID starts with an empty room and then has its own', same({ ...two0, magnet: 0 }, { ...EMPTY, magnet: 0 }) && two.jersey === 'yellow' && two.touch === '7' && two.star === '★ 2' && two.magnet !== one.magnet && two.magnet !== two0.magnet, { two0, two });
  await logout(p); await openRoom(p); const guestTitle = await title(p); await press(p, '[data-close="panel-room"]'); check('WH29 the title says whose room it is; a guest’s is just "my room"', named === '둘째의 방' && guestTitle === '내 방', { named, guestTitle });
  await login(p, 'kidone', '첫째'); await p.waitForTimeout(500); const one2 = await room(p), s1 = await startJersey(p); await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(500); const two2 = await room(p), s2 = await startJersey(p);
  check('WH23 going back and forth between the two IDs, each finds its own room, down to the magnets', same(one2, one) && same(two2, two) && s1 === 'red' && s2 === 'yellow', { one, one2, two, two2, s1, s2 });
  await logout(p); await login(p, 'kidone', '첫째'); await p.waitForTimeout(300); await round(p, 'quick', 60, 5); await p.waitForTimeout(300); const sum = (await room(p)).touch; await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(300);
  check('WH26 a round after signing up adds to the touches made as a guest', sum === '46' && (await stored(p, K('activity')))['첫째'].totals.touches === 5, sum);
  // 새로 열기: 계정을 불러오기 전에도 지난번 사람의 것
  let go; p.context().hold = new Promise((ok) => { go = ok; }); await p.reload(); await p.waitForFunction(() => document.querySelector('#back-jersey.on')); const early = await startJersey(p); go(); await ready(p); await p.waitForTimeout(400);
  check('WH24 on the next visit the right jersey is there even before the account has loaded', early === 'yellow' && (await startJersey(p)) === 'yellow' && await p.evaluate(() => window.__puckTrainer.account.current()?.nick === '둘째'), early);
  const j = await p.context().newPage(); await j.goto(`${base}/jersey/`); await j.waitForFunction(() => document.querySelector('.jm-cv')?.width > 300); await j.click('.jm-sw [data-v="green"]'); await j.waitForTimeout(150);
  const says = await j.evaluate(() => [...document.querySelectorAll('.jm-note')].filter((x) => !x.hidden).map((x) => x.dataset.for).join());
  check('WH25 the jersey page changes the jersey of the person who is logged in, not of the others, and says it is kept in the account', says === 'member' && (await stored(j, K('jersey', '둘째')))?.body === 'green' && (await stored(j, K('jersey', '첫째')))?.body === 'red' && (await stored(j, K('jersey'))) === null); await j.close();
  const before = (await stored(p, K('rooms')))['둘째'].jersey.body; await p.reload(); await ready(p); await p.waitForTimeout(400); const after = (await stored(p, K('rooms')))['둘째'].jersey.body;
  check('WH28 a jersey changed on the jersey page is in the account after the next visit to the game', before === 'yellow' && after === 'green', { before, after });
  rooms = { two: await room(p) }; await logout(p); await login(p, 'kidone', '첫째'); await p.waitForTimeout(400); rooms.one = await room(p);
  hub = await p.evaluate(() => ({ ...localStorage })); await p.context().close();
}
{ // 나누기 전의 기기: 둘의 것이 섞여 있다. 로그인해 있던 첫째가 이어받고, 둘째는 자기 계정이 아는 것으로 채운다
  const keep = Object.fromEntries(Object.entries(hub).filter(([k]) => !k.includes('@') && !/who\.v1|old-owners|session|rooms\.v1/.test(k)));
  const p = await open('/play/', { store: { ...keep, 'puck-trainer.session.v1': JSON.stringify('첫째'), [K('jersey')]: JERSEY('red', 'FIRST', '9'), [K('stars')]: { 'quick.normal': 3, 'shuttle.normal': 2 }, [K('daily')]: { day: '', days: [day(1), day(0)], dev: 'abcd1234' }, [K('touch')]: { n: 999 }, [K('progress')]: { plays: 3, comboBest: 22, any3: true, courses: ['speed'], courseRuns: 1, games: ['quick'], badges: { first: day(1), perfect: day(1), combo20: day(1) }, train: {}, levelIdx: 0 } } });
  await p.waitForTimeout(500); const one = await room(p); await openRoom(p); const ask = await asks(p); await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(700); const two = await room(p);
  check('WH30 the first visit after the change: the ID that was logged in keeps the room as it was, with its own touch count', one.jersey === 'red' && one.things === '날개 번개,별 메달,불꽃 메달,첫 퍽' && one.star === '★ 5' && one.touch === '5' && one.stamps === 1, one);
  check('WH38 a jersey made when the maker said "only on this device" is not sent to the account; the room asks first', ask && !(await stored(p, K('rooms')))['첫째'].jersey && !(await asks(p)), { ask });
  check('WH31 the other ID does not see that room, but does see what its own account remembers', two.jersey === '-' && two.things === '첫 퍽' && two.star === '★ 2' && two.touch === '7' && two.stamps === 1, two);
  const said = await p.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); return document.querySelector('#result-body')?.textContent.includes('내 방에 새로'); }); await press(p, '#btn-result-finish'); await p.waitForSelector('#panel-finish:not(.hidden)');
  check('WH32 things it already had are not announced as new', !said && !(await p.evaluate(() => document.querySelector('.fn-room'))));
  await press(p, '#btn-finish-week'); const note = await p.evaluate(() => ({ here: document.querySelector('#week-here').classList.contains('hidden'), text: document.querySelector('#week-body').innerText })); check('WH33 the parent week sheet of a member counts the minutes in the account and does not say "this device only"', note.here && /12분/.test(note.text), note);
  await p.context().close();
}
{ // 손님의 방이 있는 기기에 있던 아이디가 들어온다
  const users = Object.fromEntries(Object.entries(hub).filter(([k]) => /users|activity|scores-ranked|members/.test(k))), guest = { ...CAMERA, ...users, [K('jersey')]: JERSEY('navy', 'GUEST', '1'), [K('progress')]: { plays: 1, badges: { first: day(2) } } };
  const p = await open('/play/', { store: guest }); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(500); const two = await room(p); await logout(p); const back = await room(p);
  check('WH34 an ID that played elsewhere logs in on someone’s device: it does not take the guest’s jersey, and the guest’s room is still there after it logs out', two.jersey === '-' && back.jersey === 'navy' && /첫 퍽/.test(back.things), { two, back });
  await p.evaluate(async (pw) => { const a = window.__puckTrainer.account; await a.register({ loginId: 'fresh01', password: pw, nick: '새아이', country: 'KR', team: '', age: 15, stick: 'L', number: 5, guardian: true }); a.logout(); }, PW);
  await login(p, 'fresh01', '새아이'); await p.waitForTimeout(500); const nu = await room(p);
  check('WH35 an ID a parent made elsewhere and never used yet carries on with what the child made as a guest', nu.jersey === 'navy' && /첫 퍽/.test(nu.things) && (await stored(p, K('jersey'))) === null, nu);
  await p.context().close();
}
{ // 다른 기기에서 로그인: 계정에 저장된 방이 그대로 (src/room-save.js)
  const p = await open('/play/', { store: cloudOf(hub) }); await dress(p, 'navy', 1); await login(p, 'kidone', '첫째'); await p.waitForTimeout(500);
  /** 유니폼 만들기 창의 저장 안내 */
  const note = async () => { await openRoom(p); await press(p, '.rm-dot.shirt'); await p.waitForSelector('#panel-jersey:not(.hidden) .jm-cv'); const t = await p.evaluate(() => [...document.querySelectorAll('.jm-note')].filter((x) => !x.hidden).map((x) => x.textContent).join()); await press(p, '[data-close="panel-jersey"]'); await press(p, '[data-close="panel-room"]'); return t; };
  await openRoom(p); const quiet = await p.evaluate(() => document.querySelectorAll('.rm-thing.pop').length); await press(p, '[data-close="panel-room"]'); const one = await room(p), member = await note();
  await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(500); const two = await room(p); await logout(p); const out = await room(p), guest = await note();
  check('WH40 on another device each ID finds its own room after logging in: jersey, magnets, things, touches, stars, stamps', same(one, rooms.one) && same(two, rooms.two) && quiet === 0, { one, two, rooms });
  check('WH41 the guest’s room on that device stays the guest’s', out.jersey === 'navy' && out.touch === '0', out);
  check('WH42 the jersey maker says where it is kept: a guest on this device, a member in the account', /가입하기 전에는 지금 쓰는 기기에만/.test(guest) && /내 계정에 저장돼서 다른 기기에서도/.test(member), { guest, member });
  // 이 기기에서 바꾸고 코스를 마치면, 처음 기기에 그대로 (새로 왔다고 하지 않는다)
  await login(p, 'kidone', '첫째'); await p.waitForTimeout(400); await dress(p, 'yellow', 9); await p.evaluate(() => { const T = window.__puckTrainer; T.app.course = { def: { id: 'wide', name: '와이드', steps: [] }, i: 0, steps: [{ mode: 'wide' }], results: [] }; }); await round(p, 'wide', 80, 12); await p.waitForTimeout(3200); await p.evaluate(() => { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); document.querySelector('#btn-mode').click(); document.querySelector('[data-pop="week"]').click(); document.querySelector('[data-goal="4"]').click(); document.querySelector('#daily-pop .dp-x').click(); }); await p.waitForTimeout(2900); const mine = await room(p), week = await weekOf(p), cloud = cloudOf(await p.evaluate(() => ({ ...localStorage })));
  const pad = await open('/play/', { store: { ...hub, ...cloud, 'puck-trainer.session.v1': JSON.stringify('첫째') } }); await pad.waitForTimeout(500); const jersey = await startJersey(pad), pops = await pad.evaluate(() => { document.querySelector('[data-open-room="start"]').click(); return new Promise((ok) => setTimeout(() => ok(document.querySelectorAll('.rm-thing.pop').length), 900)); }), back = await room(pad, true); await press(pad, '[data-close="panel-room"]'); const weekPad = await weekOf(pad), fresh = await open('/play/', { store: cloud }); await login(fresh, 'kidone', '첫째'); await fresh.waitForTimeout(700); const weekNew = await weekOf(fresh); await fresh.context().close();
  check('WH50 the parent week sheet is the same on the first device, on this one and on a new one: minutes, courses, stars, points, touches, the goal', week === weekPad && week === weekNew && /이번 주 1\/4번/.test(week) && /끝까지 한 코스 1개/.test(week) && !/새로 받은 별 0개/.test(week) && /이번 주 터치 [1-9]/.test(week), { week, weekPad, weekNew });
  check('WH43 what was changed and won there is here on the next visit, without calling it new', same(back, mine) && mine.jersey === 'yellow' && jersey === 'yellow' && /엇갈린 스틱/.test(back.things) && pops === 0, { back, mine, jersey, pops });
  await pad.context().close(); await p.context().close();
}
{ // 부모가 만들어 둔 새 아이디: 방의 답이 늦게 와도(3초 넘게) 손님으로 만든 것을 이어받는다. 처음 모양 그대로 완성을 눌러도 계정의 진짜 유니폼을 덮지 않는다
  const p = await open('/play/', { store: { ...CAMERA, [K('jersey')]: { ...JERSEY('red', 'GUEST', '1'), at: 5 }, [K('progress')]: { plays: 1, badges: { first: day(2) } }, [K('touch')]: { n: 80 } } });
  await p.evaluate(async (pw) => { const a = window.__puckTrainer.account; await a.register({ loginId: 'late0001', password: pw, nick: '늦은아이', country: 'KR', team: '', age: 15, stick: 'L', number: 5, guardian: true }); a.logout(); const go = a.syncRoom.bind(a); a.syncRoom = async (...x) => { await new Promise((r) => setTimeout(r, 4200)); return go(...x); }; }, PW);
  await login(p, 'late0001', '늦은아이'); await p.waitForTimeout(5200); const nu = await room(p); check('WH46 an unused ID takes over what the guest made even when the answer about its room comes late', nu.jersey === 'red' && nu.touch === '80' && /첫 퍽/.test(nu.things) && (await stored(p, K('jersey'))) === null, nu);
  await p.context().close();
  const q = await open('/jersey/', { store: { [K('who')]: '첫째', [K('old-owners')]: '[]' } }); await q.waitForFunction(() => document.querySelector('.jm-cv')?.width > 300); await q.evaluate(() => { document.querySelector('.jm-go').addEventListener('click', (e) => e.preventDefault()); document.querySelector('.jm-go').click(); }); const at = (await stored(q, K('jersey', '첫째')))?.at;
  check('WH47 the first jersey hung up as it is on the jersey page does not count as newer than the one in the account', at === 1, at); await q.context().close();
}
{ // 처음 온 손님: 먼저 꾸미고, 유니폼이 걸린 뒤에 가입을 권한다 (2026-12-25)
  const joins = (p) => p.evaluate(() => !document.querySelector('#room-join').hidden), p = await open('/play/'); await openRoom(p); const empty = await joins(p); await press(p, '[data-close="panel-room"]'); await dress(p, 'red', 2);
  await openRoom(p); const made = await joins(p); await p.click('#room-join [data-join="later"]'); const later = await joins(p); await press(p, '[data-close="panel-room"]'); await openRoom(p); const again = await joins(p); await press(p, '[data-close="panel-room"]');
  await round(p, 'quick', 60, 5); await p.waitForSelector('#guest-join'); await openRoom(p); const won = await joins(p); await p.click('#room-join [data-join="yes"]'); await p.waitForSelector('#panel-login:not(.hidden)'); const form = await p.evaluate(() => document.querySelector('#panel-login h2').textContent);
  await signUp(p, 'newkid01', '새손님', '3'); await p.waitForTimeout(500); const after = { title: await title(p), room: await p.evaluate(() => !document.querySelector('#panel-room').classList.contains('hidden') && document.querySelector('#panel-result').classList.contains('hidden')), join: await joins(p), ask: await asks(p), jersey: (await stored(p, K('rooms')))['새손님']?.jersey?.body, rank: Object.values(await stored(p, 'puck-trainer.scores-ranked.v1') || {}).some((s) => s.nick === '새손님') };
  check('WH51 a guest decorates first; the line to sign up comes when the jersey hangs in the room, "Later" hides it until the next new thing', !empty && made && !later && !again && won, { empty, made, later, again, won });
  check('WH52 signing up from the room keeps the room open with the new name on it, saves it without asking once more, and the last score goes to the ranking', form === '회원가입' && after.title === '새손님의 방' && after.room && !after.join && !after.ask && after.jersey === 'red' && after.rank, { form, after });
  await p.context().close();
  const q = await open('/play/', { store: { [K('jersey')]: JERSEY('red', 'OLD', '1') } }); await openRoom(q); await q.click('#room-join [data-join="yes"]'); await signUp(q, 'oldkid01', '옛손님', '4'); await q.waitForTimeout(500); const old = [await asks(q), (await stored(q, K('rooms')))['옛손님']?.jersey?.name]; check('WH53 an older jersey is saved too when the guest signs up from that line, and is not asked about again', !old[0] && old[1] === 'OLD', old); await q.context().close();
  const few = await open('/play/'); await press(few, '#btn-mouse'); await few.waitForSelector('#panel-mode:not(.hidden)'); const see = await few.evaluate(() => ['#btn-mode-room', '#btn-mode-community', '[data-pop="mission"]'].map((x) => document.querySelector(x)?.getClientRects().length > 0)); check('WH54 a newcomer sees my room in the picker from the start', see.join() === 'true,false,false', see); await few.context().close();
}
{ // 예전에 만든 유니폼: 저장하기와 이 기기에만
  const base = { ...cloudOf(hub), 'puck-trainer.session.v1': JSON.stringify('첫째'), [K('who')]: '첫째', [K('old-owners')]: '[]', [K('jersey', '첫째')]: JERSEY('red', 'OLD', '9') }, only = JSON.parse(base[K('rooms')]); delete only['첫째'].jersey; base[K('rooms')] = JSON.stringify(only);
  const yes = await open('/play/', { store: base }); await openRoom(yes); await yes.waitForFunction(() => !document.querySelector('#room-ask').hidden); await yes.click('#room-ask .yes'); await yes.waitForTimeout(300); const saved = (await stored(yes, K('rooms')))['첫째'].jersey, gone = !(await asks(yes)); await yes.context().close();
  const no = await open('/play/', { store: base }); await openRoom(no); await no.waitForFunction(() => !document.querySelector('#room-ask').hidden); await no.click('#room-ask [data-keep="no"]'); await no.waitForTimeout(300); await no.reload(); await ready(no); await openRoom(no); await no.waitForTimeout(500); const kept = (await stored(no, K('rooms')))['첫째'].jersey, quiet = !(await asks(no)), here = await room(no, true); await press(no, '.rm-dot.shirt'); await no.waitForSelector('#panel-jersey:not(.hidden) .jm-cv'); await no.click('.jm-sw [data-v="yellow"]'); await no.click('.jm-go'); await no.waitForTimeout(300); const later = (await stored(no, K('rooms')))['첫째'].jersey; await no.context().close();
  check('WH44 "Save" puts the old jersey in the account and the question is gone', saved?.name === 'OLD' && saved.body === 'red' && gone, { saved, gone });
  check('WH45 "Only here" keeps it out of the account and is not asked again; changing the jersey later saves it', kept === undefined && quiet && here.jersey === 'red' && later?.body === 'yellow', { kept, quiet, here, later });
}
{ // 느린 인터넷: 로그인해 둔 휴대폰에서 계정이 오기 전에 체험을 누른다 (2026-12-25 운영자: 내 방이 안 보이다가 옆으로 넘겨야 나왔다)
  const seen = (p) => p.evaluate(() => { const on = (q) => document.querySelector(q)?.getClientRects().length > 0; return { few: document.querySelector('#panel-mode').classList.contains('newbie'), room: on('#btn-mode-room'), community: on('#btn-mode-community'), plan: document.querySelector('#daily-strip [data-pop="plan"] b').textContent, mission: on('#daily-strip [data-pop="mission"]') }; });
  const out = {}; for (const known of [true, false]) {
    const p = await open('/play/', { store: { ...cloudOf(hub), 'puck-trainer.session.v1': JSON.stringify('첫째'), [K('old-owners')]: '[]' } }); if (!known) await p.evaluate((k) => localStorage.removeItem(k), K('who'));
    let go; p.context().hold = new Promise((ok) => { go = ok; }); await p.reload(); await p.waitForFunction(() => document.querySelector('#btn-mouse')?.getClientRects().length); await p.waitForTimeout(300); await press(p, '#btn-mouse'); await p.waitForSelector('#panel-mode:not(.hidden)'); const first = await seen(p);
    await press(p, '[data-chip-rank]'); await p.waitForSelector('#panel-rank:not(.hidden)'); const guest = await p.evaluate(() => /로그인하면 등수/.test(document.querySelector('#rank-cards').textContent)); go(); await ready(p); await p.waitForTimeout(500);
    out[known] = { first, then: await seen(p), guest, rank: await p.evaluate(() => /로그인하면 등수/.test(document.querySelector('#rank-cards').textContent)) }; await p.context().close();
  }
  const full = (v) => !v.few && v.room && v.community && v.mission;
  check('WH48 a phone someone is logged in on shows the whole picker at once, before the account has arrived', full(out[true].first), out[true]);
  check('WH49 when the account arrives the open windows become that person’s by themselves: my room, the practice length for the age, the ranks', full(out[true].then) && full(out[false].then) && out[false].first.few && out[true].then.plan === '45분' && out[false].then.plan === '45분' && !out[true].rank && !out[false].rank, out);
}
{ // 인터넷이 끊겨 계정을 못 불러왔다: 지난번 사람의 것이 그대로
  const p = await open('/play/', { config: "export const firebaseConfig = { apiKey: 'x', projectId: 'x', authDomain: 'x' };\nexport const appCheckSiteKey = '';\n", store: { ...CAMERA, 'puck-trainer.first-done': '1', [K('who')]: 'uid1', [K('who-nick')]: '번개손', [K('old-owners')]: '[]', [K('jersey', 'uid1')]: JERSEY('red', 'KID', '9'), [K('jersey')]: JERSEY('yellow', 'GUEST', '1') } });
  const r = await room(p), who = await p.evaluate((k) => localStorage.getItem(k), K('who')), whose = await title(p);
  check('WH36 with no internet the room of the last person stays, not the guest’s, and the title says whose it is', whose === '번개손의 방' && r.jersey === 'red' && (await startJersey(p)) === 'red' && who === 'uid1', { r, who });
  await p.context().close();
}
{ // 주소로 방을 바로 열었을 때: 계정이 늦게 와도 그 사람의 수로
  const p = await open('/play/#room', { store: { ...Object.fromEntries(Object.entries(hub).filter(([k]) => !/session/.test(k))), 'puck-trainer.session.v1': JSON.stringify('첫째') } });
  await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); await p.waitForTimeout(900); const r = await room(p, true);
  check('WH37 opening the room by its address shows the logged-in person once the account arrives', r.jersey === 'red' && r.touch === '46' && r.star === '★ 3' && await p.evaluate(() => !!window.__puckTrainer.app.abilityRes), r);
  await p.context().close();
}
check('WH99 no errors on any of these screens', errors.length === 0, [...new Set(errors)].slice(0, 5));
await browser.close(); server.close();
console.log(bad ? `FAIL who: ${bad}` : 'PASS who: 한 기기에서 아이디마다 따로인 유니폼, 방, 별, 도장');
process.exit(bad ? 1 : 0);
