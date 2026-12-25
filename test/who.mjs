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
  check('WH8 every per-person store is on the list that moves with a sign-up', miss.length === 0 && MINE.length === 15, miss);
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

let hub; { // 손님으로 하다가 가입, 로그아웃, 형제가 가입, 번갈아 로그인 (페이지를 새로 열지 않고)
  const p = await open('/play/', { store: CAMERA }); await dress(p, 'red', 3); await round(p, 'quick', 110, 41); await p.waitForSelector('#guest-join'); const guest = await room(p);
  await round(p, 'quick', 110, 0); await p.waitForSelector('#guest-join'); await p.click('#guest-join'); await signUp(p, 'kidone', '첫째', '9'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'))); const one = await room(p);
  check('WH20 a guest who signs up keeps the jersey, the things, the stamp and the touches', guest.jersey === 'red' && /첫 퍽/.test(guest.things) && /별 메달/.test(guest.things) && guest.touch === '41' && guest.star === '★ 3' && guest.stamps === 1 && same(one, guest) && (await stored(p, K('jersey'))) === null, { guest, one });
  await logout(p); const out = await room(p), outStart = await startJersey(p), page = await p.evaluate(() => document.querySelector('#splash').classList.contains('is-back'));
  check('WH21 after logging out the room is the guest’s: empty, magnets where they started, and the start page shows the first jersey', same({ ...out, magnet: 0 }, { ...EMPTY, magnet: 0 }) && out.magnet !== one.magnet && outStart === 'navy' && page, { out, outStart, page });
  await signUp(p, 'kidtwo', '둘째', '88'); await p.waitForTimeout(300); const left = await p.evaluate(() => window.__puckTrainer.app.lastResult), two0 = await room(p); await dress(p, 'yellow', 6); await round(p, 'shuttle', 75, 7); await p.evaluate(() => document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'))); const two = await room(p);
  check('WH27 the game the first one just played is not left for the second to show off', left === null);
  check('WH22 the second ID starts with an empty room and then has its own', same({ ...two0, magnet: 0 }, { ...EMPTY, magnet: 0 }) && two.jersey === 'yellow' && two.touch === '7' && two.star === '★ 2' && two.magnet !== one.magnet && two.magnet !== two0.magnet, { two0, two });
  await logout(p); await login(p, 'kidone', '첫째'); await p.waitForTimeout(500); const one2 = await room(p), s1 = await startJersey(p); await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(500); const two2 = await room(p), s2 = await startJersey(p);
  check('WH23 going back and forth between the two IDs, each finds its own room, down to the magnets', same(one2, one) && same(two2, two) && s1 === 'red' && s2 === 'yellow', { one, one2, two, two2, s1, s2 });
  await logout(p); await login(p, 'kidone', '첫째'); await p.waitForTimeout(300); await round(p, 'quick', 60, 5); await p.waitForTimeout(300); const sum = (await room(p)).touch; await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(300);
  check('WH26 a round after signing up adds to the touches made as a guest', sum === '46' && (await stored(p, K('activity')))['첫째'].totals.touches === 5, sum);
  // 새로 열기: 계정을 불러오기 전에도 지난번 사람의 것
  let go; p.context().hold = new Promise((ok) => { go = ok; }); await p.reload(); await p.waitForFunction(() => document.querySelector('#back-jersey.on')); const early = await startJersey(p); go(); await ready(p); await p.waitForTimeout(400);
  check('WH24 on the next visit the right jersey is there even before the account has loaded', early === 'yellow' && (await startJersey(p)) === 'yellow' && await p.evaluate(() => window.__puckTrainer.account.current()?.nick === '둘째'), early);
  const j = await p.context().newPage(); await j.goto(`${base}/jersey/`); await j.waitForFunction(() => document.querySelector('.jm-cv')?.width > 300); await j.click('.jm-sw [data-v="green"]'); await j.waitForTimeout(150);
  check('WH25 the jersey page changes the jersey of the person who is logged in, not of the others', (await stored(j, K('jersey', '둘째')))?.body === 'green' && (await stored(j, K('jersey', '첫째')))?.body === 'red' && (await stored(j, K('jersey'))) === null); await j.close();
  hub = await p.evaluate(() => ({ ...localStorage })); await p.context().close();
}
{ // 나누기 전의 기기: 둘의 것이 섞여 있다. 로그인해 있던 첫째가 이어받고, 둘째는 자기 계정이 아는 것으로 채운다
  const keep = Object.fromEntries(Object.entries(hub).filter(([k]) => !k.includes('@') && !/who\.v1|old-owners|session/.test(k)));
  const p = await open('/play/', { store: { ...keep, 'puck-trainer.session.v1': JSON.stringify('첫째'), [K('jersey')]: JERSEY('red', 'FIRST', '9'), [K('stars')]: { 'quick.normal': 3, 'shuttle.normal': 2 }, [K('daily')]: { day: '', days: [day(1), day(0)], dev: 'abcd1234' }, [K('touch')]: { n: 999 }, [K('progress')]: { plays: 3, comboBest: 22, any3: true, courses: ['speed'], courseRuns: 1, games: ['quick'], badges: { first: day(1), perfect: day(1), combo20: day(1) }, train: {}, levelIdx: 0 } } });
  await p.waitForTimeout(500); const one = await room(p); await logout(p); await login(p, 'kidtwo', '둘째'); await p.waitForTimeout(700); const two = await room(p);
  check('WH30 the first visit after the change: the ID that was logged in keeps the room as it was, with its own touch count', one.jersey === 'red' && one.things === '날개 번개,별 메달,불꽃 메달,첫 퍽' && one.star === '★ 5' && one.touch === '5' && one.stamps === 1, one);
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
{ // 인터넷이 끊겨 계정을 못 불러왔다: 지난번 사람의 것이 그대로
  const p = await open('/play/', { config: "export const firebaseConfig = { apiKey: 'x', projectId: 'x', authDomain: 'x' };\nexport const appCheckSiteKey = '';\n", store: { ...CAMERA, 'puck-trainer.first-done': '1', [K('who')]: 'uid1', [K('old-owners')]: '[]', [K('jersey', 'uid1')]: JERSEY('red', 'KID', '9'), [K('jersey')]: JERSEY('yellow', 'GUEST', '1') } });
  const r = await room(p), who = await p.evaluate((k) => localStorage.getItem(k), K('who'));
  check('WH36 with no internet the room of the last person stays, not the guest’s', r.jersey === 'red' && (await startJersey(p)) === 'red' && who === 'uid1', { r, who });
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
