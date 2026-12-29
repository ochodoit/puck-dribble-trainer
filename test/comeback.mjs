// 다시 올 이유 시험 (2026-12-24): 지금까지 터치, 지난주보다, 다음에 할 게임, 내 유니폼, 내 방 (src/comeback.js, src/jersey.js, src/jersey-maker.js, src/room.js, src/room-items.js, main.js)
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/comeback.mjs   (run.mjs 에서도 부른다)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { TOUCH_MARKS, nextMark, lastMark, markPart, addTouches, loadTouches, growKey, logScore, growth, growList, growText, saveNext, loadNext, daysSince, suggestNext } from '../src/comeback.js';
import { ITEMS, LINES, MAGNETS, SLOTS, findItem, freeSpot, goals, keepRest, layout, letters, nextLetterAt, place, syncRoom, loadRoom, saveMagnet, savePut, magnetAt, waiting } from '../src/room-items.js';
import { LETTERS } from '../src/room-letters.js';
import { SIZES } from '../src/room-sizes.js';
import { BADGES } from '../src/progress.js';
import { COLORS, STYLES, PATTERNS, SIZE_MAX, cleanJersey, withStyle, mixJersey, markMade, playedAfter, inks, far, under, spots } from '../src/jersey.js';
import { COURSES } from '../src/course.js';

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && info ? ` ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''}`); };
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

// ---------- 계산만 ----------
{
  const s = mem();
  check('CB1 touch marks: first on day one, then every 10,000', nextMark(0) === 100 && nextMark(100) === 500 && nextMark(9999) === 10000 && nextMark(10000) === 20000 && nextMark(25000) === 30000 && lastMark(99) === 0 && lastMark(10000) === 10000 && lastMark(29999) === 20000
    && [0, 1, 99, 100, 4999, 10000, 19999, 123456].every((n) => markPart(n) >= 0 && markPart(n) < 1) && TOUCH_MARKS.every((m, i, a) => !i || m > a[i - 1]));
  addTouches(41, s); addTouches(-5, s); addTouches('x', s); addTouches(9, s);
  check('CB2 touches only add up', loadTouches(s) === 50, loadTouches(s));
}
{
  // 2026-12-24 는 목요일, 그 주의 월요일은 21일
  const at = (d, h = 17) => new Date(2026, 11, d, h).getTime(), now = at(24), key = growKey('quick', 'normal', 60);
  const fill = (rows) => { const s = mem(); for (const [d, ...v] of rows) for (const x of v) logScore(key, x, s, at(d)); return s; };
  const g = (rows, byWeek) => growth(key, fill(rows), now, byWeek);
  const up = g([[16, 58, 62], [18, 60], [24, 80, 84]]);
  check('CB3 clearly better than last week: says so with both averages', up?.back === 1 && up.from === 60 && up.to === 82 && up.plus === 22 && growText(up) === '지난주보다 +22점', up);
  check('CB4 a little better, the same or worse: says nothing', !g([[16, 58, 62], [18, 60], [24, 64, 66]]) && !g([[16, 60, 60], [24, 60]]) && !g([[16, 60, 60], [24, 40]]) && !g([[16, 4], [24, 6]]));
  check('CB5 fewer rounds need a bigger jump (one round each: 30% is not enough, 45% is)', !g([[17, 60], [24, 78]]) && g([[17, 60], [24, 87]])?.back === 1);
  check('CB6 no round last week: compares with the last week played, or with the last day in the same week', g([[9, 60, 60], [24, 90, 90]])?.back === 2 && g([[21, 40, 42], [24, 70, 72]])?.back === 0);
  check('CB7 only for a game played today; the parent week sheet looks at the whole week, week against week', !g([[16, 60, 60], [22, 90, 90]]) && g([[16, 60, 60], [22, 90, 90]], true)?.back === 1 && !g([[21, 40, 42], [24, 70, 72]], true));
  const s = fill([[16, 60, 60], [24, 90, 90]]); for (const v of [50, 50]) logScore(growKey('shuttle', 'normal', 60), v, s, at(17)); for (const v of [55, 55]) logScore(growKey('shuttle', 'normal', 60), v, s, now);
  check('CB8 other games, levels and lengths are never mixed', growList(false, s, now).map((x) => x.modeId).join() === 'quick' && !growth(growKey('quick', 'hard', 60), s, now) && !growth(growKey('quick', 'normal', 180), s, now));
}
{
  const s = mem(); saveNext('shape', s, new Date(2026, 11, 20, 23).getTime());
  const v = loadNext(s); saveNext(null, s);
  check('CB9 the picked game is kept with its day and can be cleared', v.id === 'shape' && daysSince(v.day, new Date(2026, 11, 24, 1).getTime()) === 4 && loadNext(s) === null, v);
  const games = COURSES.flatMap((c) => c.steps.map((x) => ({ id: x.mode, ability: c.id }))), ab = (id) => games.find((x) => x.id === id).ability, all = new Set(games.map((x) => x.id));
  const a = suggestNext({ last: 'quick', played: new Set(['quick', 'wide']), weak: 'wide' }, games), b = suggestNext({ last: 'arcade', played: all, weak: 'react', days: { shape: '2026-12-01', quick: '2026-12-20' } }, games), c = suggestNext({ played: new Set() }, games);
  check('CB10 three different games: the one just played, one never tried, one for the weakest ability; from different abilities when possible',
    a.map((x) => x.why).join() === 'again,new,weak' && a[0].id === 'quick' && a[2].id === 'wide' && new Set(a.map((x) => ab(x.id))).size === 3
    && b.length === 3 && b[1].id === 'reaction' && b[1].why === 'weak' && b[2].why === 'old' && new Set(b.map((x) => x.id)).size === 3 && c.length === 3 && c.every((x) => x.why === 'new'), { a, b, c });
}
{
  const d = cleanJersey({ body: 'pink', trim: 'red', pattern: 'zebra', name: '<b>가나다라마바사아자차카', num: '1a23' }), empty = cleanJersey(null);
  check('CB11 a stored jersey is cleaned: known colors and styles, 10 letters, 2 digits, no tags', d.body === 'navy' && d.trim === 'red' && d.trim2 === 'red' && d.pattern === 'classic' && [...d.name].length === 10 && !/[<>]/.test(d.name) && d.num === '12' && empty.body === 'navy' && empty.name === '', d);
  const all = Object.keys(COLORS), combos = all.flatMap((body) => all.flatMap((trim) => all.flatMap((trim2) => PATTERNS.map((pattern) => ({ body, trim, trim2, pattern })))));
  // 바탕마다 번호나 테두리 가운데 하나는 또렷하다 (2.3배). 이름은 옷 색 위에서
  const dim = combos.filter((x) => { const i = inks(x), hit = (c, q) => c && far(c, q) >= 2.3; return !COLORS[i.num] || i.edge === i.num || !under(x).every((q) => hit(i.num, q) || hit(i.edge, q)) || !hit(i.name, x.body); });
  check(`CB12 name and number can be read on all ${combos.length} color and style combinations`, dim.length === 0, dim.slice(0, 5));
  const own = withStyle({ ...cleanJersey({}), body: 'teal', own: true }, 'peak'), lent = withStyle(cleanJersey({ body: 'teal' }), 'peak');
  check('CB16 a style brings its own colors, but never paints over colors the child picked', own.body === 'teal' && own.pattern === 'peak' && lent.body === STYLES.peak[0] && lent.trim2 === STYLES.peak[2], { own, lent });
  // 이름과 번호 크기 (0~10): 어떻게 키워도 서로 겹치거나 밑단 줄에 닿지 않고, 키우면 커진다
  const LINE = { classic: 0.209, retro: 0.208, school: 0.19, peak: 0.262, block: 0.178, twin: 0.182, chest: 0, sash: 0, plain: 0 }, touch = [], stuck = [];
  for (const side of ['front', 'back']) for (const pattern of PATTERNS) for (let a = 0; a <= SIZE_MAX; a++) for (let b = 0; b <= SIZE_MAX; b++) {
    const at = (x, y) => spots(cleanJersey({ pattern, name: 'HAWK', num: '88', nameSize: x, numSize: y }), side), s = at(a, b), rim = 0.034 * s.num.h;
    if (s.num.y + rim > 0.884 - LINE[pattern] - 0.002 || s.num.y - s.num.h - rim < (s.name ? s.name.y + 0.01 : 0.25) || (s.name && s.name.y - s.name.h < 0.146) || !!s.name !== (side === 'back')) touch.push([side, pattern, a, b]);
    if (side === 'back' && a && at(a - 1, b).name.h >= s.name.h) stuck.push([side, pattern, a, b]);
    if (b && b < 8 && a < 8 && at(a, b - 1).num.h >= s.num.h) stuck.push([side, pattern, a, b]);
  }
  check('CB15 name and number sizes: bigger is bigger, and they never touch each other or the hem stripes', touch.length === 0 && stuck.length === 0 && cleanJersey({}).nameSize === 5 && cleanJersey({ numSize: '99' }).numSize === SIZE_MAX, { touch: touch.slice(0, 4), stuck: stuck.slice(0, 4) });
  let m = cleanJersey({}); const mixes = Array.from({ length: 200 }, () => (m = mixJersey(m)));
  check('CB13 mixing never makes a one-color jersey', mixes.every((x) => x.body !== x.trim && x.pattern !== 'plain'));
  const s = mem(), t = Date.now(), none = playedAfter(s, t); markMade('start', s, t); const first = playedAfter(s, t + 2 * 864e5), again = playedAfter(s, t + 3 * 864e5), late = mem(); markMade('page', late, t);
  check('CB14 a practice within 7 days of making the jersey is counted once', none === null && first.days === 2 && first.from === 'start' && again === null && playedAfter(late, t + 9 * 864e5) === null, { none, first, again });
}

{ // 내 방: 물건은 진짜 기록으로만
  const none = { badges: {}, courses: [], touches: 0, stars: 0, combo: 0, weekDays: 0, games: 0 }, s = mem(), t = Date.now(), d = new Date(t), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const old = syncRoom({ ...none, badges: { first: '2026-12-20' }, courses: ['speed'] }, s, t), more = { ...none, badges: { first: '2026-12-20', combo20: '2026-12-24' }, courses: ['speed', 'wide'], touches: 1200 }, now = syncRoom(more, s, t), again = syncRoom(more, s, t);
  check('RM1 things earned before the room existed are simply there; new ones are announced once, with the day', old.fresh.length === 0 && old.got.first === '2026-12-20' && old.got.speed === '' && now.fresh.join() === 'tape,flame,wide' && now.got.wide === today && now.got.flame === '2026-12-24' && again.fresh.length === 0, { old, now, again });
  const q = mem(); syncRoom(none, q, t); const acct = syncRoom({ ...none, touches: 6000 }, q, t, true), later = syncRoom({ ...none, touches: 6000, courses: ['sense'] }, q, t);
  check('RM16 touches a member already had in the account bring their things without a made-up date', acct.fresh.length === 0 && acct.got.goldpuck === '' && acct.got.tape === '' && later.fresh.join() === 'sense' && later.got.sense === today && later.got.goldpuck === '', { acct, later });
  const files = await Promise.all(ITEMS.flatMap((it) => [`${it.id}.webp`, `spin/${it.id}.webp`]).concat(MAGNETS.map((m) => `mag-${m.id}.webp`), ['abc', 'ko', 'ja'].flatMap((s) => LETTERS.colors.map((c) => `let-${s}-${c}.webp`)), 'room.webp', 'thumb.webp').map((f) => readFile(new URL(`../img/room/${f}`, import.meta.url)).then(() => '', () => f)));
  const uniq = (a) => new Set(a).size === a.length;
  check('RM2 fifty-five things, each with its own name, shape and turning picture; every badge has one, every course has three', ITEMS.length === 55 && uniq(ITEMS.map((x) => x.name)) && uniq(ITEMS.map((x) => x.id)) && ITEMS.every((x) => SIZES[x.id]) && MAGNETS.every((m) => SIZES[`mag-${m.id}`]) && BADGES.every((b) => ITEMS.some((x) => x.badge === b.id)) && COURSES.every((c) => ITEMS.filter((x) => x.line === c.id).length === 3) && files.every((f) => !f), files.filter(Boolean));
  saveMagnet('bear', 0.2, 0.3, s); const v = loadRoom(s), bear = MAGNETS.find((m) => m.id === 'bear');
  check('RM3 a moved magnet stays where it was put; a broken place falls back to the first one', magnetAt(bear, v.mag).join() === '0.2,0.3' && magnetAt(bear, { bear: [9, 'x'] }).join() === `${bear.x},${bear.y}` && v.got.first === '2026-12-20' && loadRoom(mem()).was === false);
  // 단계, 다음 목표 (2026-12-29)
  const steps = LINES.map((l) => ITEMS.filter((x) => x.line === l.id).map((x) => x.of({ ...none, badges: {} })[1])), up = LINES.every((l, i) => steps[i].slice(l.id === 'gear' ? 2 : 1).every((n, k, a) => !k || n > a[k - 1]));
  const half = { ...none, touches: 4873, plays: 24, badges: { first: '2026-12-20' }, courses: ['speed'], train: { speed: 11 }, starMap: { 'quick.hard': 3 } }, next = goals(half);
  check('RM20 every step of a line asks for more than the one before; the next goals are one per line, the nearest first, never something already there', up && next.length === LINES.length && new Set(next.map((g) => g.it.line)).size === LINES.length && next.every((g) => g.n < g.goal || g.it.badge) && next.find((g) => g.it.line === 'touch').it.id === 'goldpuck' && next.find((g) => g.it.line === 'speed').it.id === 'speed2' && next.every((g, i) => !i || g.left >= next[i - 1].left), next.map((g) => [g.it.id, g.n, g.goal]));
  const have = (...ids) => (id) => ids.includes(id), first = layout(have('first', 'plays2', 'speed', 'speed2', 'star', 'days2'), {});
  check('RM21 a room nobody has decorated shows the highest step in each place, and only what was earned', Object.keys(first).sort().join() === 'days2,plays2,speed2,star', Object.keys(first));
  const r = mem(), own = have('first', 'speed', 'star'); savePut('speed', 700, 860, layout(own, {}), r); const deco = loadRoom(r).put, own2 = have('first', 'speed', 'star', 'plays2'), seen2 = layout(own2, deco), wait = waiting(own2, deco); keepRest(own2, r); const rest = loadRoom(r).put;
  savePut('star', null, 0, seen2, r); const gone = layout(own2, loadRoom(r).put);
  check('RM22 once decorated, everything stays where the child put it (a trophy let go on the floor sits on the cabinet); a new thing waits in the drawer until it is taken out', Object.keys(deco).sort().join() === 'first,speed,star' && seen2.speed.y === 518 && !seen2.plays2 && wait.join() === 'plays2' && !waiting(own2, rest).length && !gone.star && gone.first && loadRoom(r).putAt > 1e12, { deco, wait, rest });
  const bad = []; for (const it of ITEMS) for (let x = -50; x <= 1750; x += 90) for (let y = -50; y <= 1000; y += 70) { const p = place(it.id, x, y), s = SLOTS[p.slot]; if (!(p.left > 90 && p.left + p.w < 1540 && p.top > 34 && p.top + p.h < 941) || !s || s.hang !== !!it.hang || p.x !== s.x || p.y !== s.y) bad.push([it.id, x, y, Math.round(p.left), Math.round(p.top)]); }
  check('RM23 wherever a finger lets go, a medal hangs on one of the four hooks and a trophy stands in one of the six shelf spots or the five on the cabinet; never the floor, the goal, the bed or a nail, and nothing leaves the picture', bad.length === 0 && SLOTS.filter((q) => q.hang).length === 4 && SLOTS.filter((q) => q.y === 203).length === 3 && SLOTS.filter((q) => q.y === 319).length === 3 && SLOTS.filter((q) => q.y === 518).length === 5, bad.slice(0, 5));
  { // 한 칸에 하나: 예전 방(바닥, 골대, 벽 못)도 빈칸으로 옮겨 보이고, 칸보다 많으면 서랍에. 빈칸이 없으면 놓을 곳이 없다
    const all = () => true, at = (x, y) => [x / 1672, y / 941], old = { star: at(313.5, 402), flame: at(381.5, 402), three: at(450, 402), crown: at(518.5, 402), combo2: at(300, 487), combo3: at(1240, 455), speed: at(291, 203), jar: at(800, 840), goldpuck: at(1120, 800), first: at(640, 860), cup5: at(1290, 850), cup: at(1150, 518) };
    const seen = layout(all, old), slots = Object.values(seen).map((p) => p.slot), medals = Object.keys(seen).filter((id) => findItem(id).hang);
    const full = Object.fromEntries(SLOTS.map((q, i) => [`x${i}`, { slot: i }])), none = freeSpot('star', 313, 402, full) === null && freeSpot('cup', 600, 518, full) === null;
    check('RM27 one thing per spot: an old room with things on the floor, the goal or a nail shows them in free spots, the rest wait in the drawer; with every spot taken there is nowhere to put more', new Set(slots).size === slots.length && medals.length === 4 && !seen.combo2 && !seen.combo3 && seen.jar && seen.goldpuck && seen.first && seen.cup5 && seen.cup.slot === 14 && Object.values(seen).every((p) => p.y !== 742 && p.y < 600) && none, Object.entries(seen).map(([id, p]) => `${id}@${p.slot}`));
  }
  const w = mem(); let lost = 0; for (const ch of 'HOCKEYHOCKEYHOCKEY') { const { mag } = loadRoom(w), n = letters(mag).length + 1, at = nextLetterAt(mag, ch); if (at.some((v) => v < 0.02 || v > 0.98)) lost++; saveMagnet('l-' + ch.codePointAt(0).toString(16) + '-red-' + n, ...at, w); }
  const row = letters(loadRoom(w).mag), clash = row.filter((a, i) => row.slice(i + 1).some((b) => Math.abs(a.at[0] - b.at[0]) < 0.05 && Math.abs(a.at[1] - b.at[1]) < 0.1)); saveMagnet(row[0].id, null, 0, w); saveMagnet('bear', null, 0, w);
  check('RM24 the same letter can be used again and again, words run on side by side, and letters and pictures go back into the drawer', row.length === 18 && row.map((l) => l.ch).join('') === 'HOCKEYHOCKEYHOCKEY' && !clash.length && !lost && letters(loadRoom(w).mag).length === 17 && magnetAt(bear, loadRoom(w).mag) === null, { n: row.length, clash: clash.length, lost });
  const older = mem(); older.setItem('puck-trainer.room.v1', JSON.stringify({ got: { first: '2026-12-20' }, seen: { first: 1 }, mag: {}, magAt: 0 })); const grown = syncRoom({ ...none, badges: { first: '2026-12-20' }, plays: 120, touches: 21000 }, older, t), then = syncRoom({ ...none, badges: { first: '2026-12-20' }, plays: 260, touches: 21000 }, older, t);
  check('RM25 when the collection grew, things the old practice already covers come without "new today"; the next one is new again', !grown.fresh.length && grown.got.plays3 === '' && grown.got.touch3 === '' && then.fresh.join() === 'plays4' && then.got.plays4 === today, { grown, then });
}
// ---------- 화면 ----------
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
/** 준비를 마친 기기처럼: 바닥, 퍽, 스틱과 어제 한 날 */
const READY = {
  'puck-trainer.settings.v1': { puckModel: { r: 20, g: 20, b: 22, area: 90 }, stickModel: { r: 220, g: 90, b: 40, area: 300 }, floorMode: 'manual', manualQuad: [[0.25, 0.3], [0.75, 0.3], [0.85, 0.8], [0.15, 0.8]], sound: false },
  'puck-trainer.daily.v1': { day: '', days: [day(1)], dev: 'abcd1234' }, 'puck-trainer.first-done': '1',
};
async function open(path, { store = {}, vp = { width: 1180, height: 820 }, lang = 'ko-KR', phone = false } = {}) {
  const c = await browser.newContext({ locale: lang, viewport: vp, permissions: ['camera'], isMobile: phone, hasTouch: phone });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  await c.addInitScript((s) => { window.__puckNoV1 = true; window.__puckNoLineBreak = true; if (sessionStorage.getItem('seed')) return; sessionStorage.setItem('seed', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, store);
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`${path} ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text())) errors.push(`${path} ${m.text().slice(0, 160)}`); });
  await p.goto(base + path); if (/play\//.test(path)) await p.waitForFunction(() => window.__puckTrainer?.account);
  return p;
}
const item = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), `puck-trainer.${k}.v1`);
const shown = (p, q) => p.evaluate((q) => !!document.querySelector(q)?.getClientRects().length, q);
/** 카메라로 한 판을 마친 것처럼 결과를 넘긴다 */
const finishRound = (p, id, shownScore, touches, reason = 'time') => p.evaluate(([id, shownScore, touches, reason]) => {
  const T = window.__puckTrainer, g = T.game; document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); g.setMode(id); const k = { quick: 2, shuttle: 2, reaction: 1 }[id];
  g.onEnd({ mode: g.mode, score: shownScore / k, shown: shownScore, reason, elapsed: 60, limit: 60, seconds: 60, invisible: false, level: 'normal', rankKey: `v2_${id}@60`, comboBest: 0, items: [['점수', shownScore], ['찍기', touches], ['최고 연속', 9]], trackRate: 0.97, moved: 20, v1: { stars: 2, targets: [20, 35, 50], unit: '점', dur: 60, touches } });
}, [id, shownScore, touches, reason]);
/** 방을 연다 (from: start 처음 온 화면, back 다시 온 화면, pick 고르기 창) */
const openRoom = async (p, from = 'start') => { await p.evaluate((f) => document.querySelector(`[data-open-room="${f}"]`).click(), from); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); await p.waitForTimeout(300); };
const press = (p, q) => p.evaluate((q) => document.querySelector(q).click(), q);
const startBack = async (p, btn) => { await p.click(btn); await p.waitForFunction(() => window.__puckTrainer.app.setup === 'quick', null, { timeout: 15000 }); await p.evaluate(() => document.querySelector('#quick-go').click()); await p.waitForFunction(() => !window.__puckTrainer.app.setup); };

{ // 결과, 끝내기, 다시 온 화면
  const p = await open('/play/', { store: { ...READY, 'puck-trainer.touch.v1': { n: 80 }, 'puck-trainer.grow.v1': { 'quick.normal.60': { [day(7)]: [3, 150] }, 'shuttle.normal.60': { [day(7)]: [3, 240] } } } });
  const first = await p.evaluate(() => ({ next: !!document.querySelector('#btn-back-next').getClientRects().length, game: document.querySelector('#btn-back-game').textContent.trim(), touch: document.querySelector('#back-touch').innerText.replace(/\s+/g, ' ') }));
  check('CB20 start page for a returning child: touches so far, no picked game yet', !first.next && first.game === '게임 하나만 하기' && /80/.test(first.touch) && /다음 100번/.test(first.touch), first);
  await startBack(p, '#btn-back-game');
  await finishRound(p, 'quick', 92, 41); await p.waitForTimeout(200);
  const r1 = await p.evaluate(() => ({ tw: document.querySelector('#result-body .tw').innerText.replace(/\s+/g, ' '), on: !!document.querySelector('#result-body .tw.on'), grow: document.querySelector('#result-body .grow')?.textContent, more: document.querySelector('.res-more').textContent }));
  check('CB21 result: touches added, the mark just passed, and the better-than-last-week line with both averages in the details', /121/.test(r1.tw) && /\+41/.test(r1.tw) && /100번 넘었어요!/.test(r1.tw) && r1.on && r1.grow === '지난주보다 +42점' && /지난주 평균50/.test(r1.more) && /이번 주 평균92/.test(r1.more), r1);
  await p.keyboard.press('Escape'); await p.waitForTimeout(80);
  check('CB32 Escape still closes the result (its close button is not shown) and goes to the game picker', !(await shown(p, '#panel-result .modal-card')) && await shown(p, '#panel-mode .modal-card'));
  await finishRound(p, 'shuttle', 70, 30); await p.waitForTimeout(150);
  check('CB22 result: not better than last week, so nothing is said', !(await p.evaluate(() => document.querySelector('#result-body .grow'))) && (await item(p, 'touch')).n === 151);
  await finishRound(p, 'shuttle', 70, 12, 'manual'); const n1 = (await item(p, 'touch')).n, rounds = Object.values((await item(p, 'grow'))['shuttle.normal.60']).at(-1)[0];
  check('CB23 a stopped round keeps its touches but not its score', n1 === 163 && rounds === 1, { n1, rounds });
  await p.click('#btn-result-finish'); await p.waitForSelector('#panel-finish:not(.hidden)');
  const f = await p.evaluate(() => ({ day: [...document.querySelectorAll('.fn-day b')].map((b) => b.textContent), grow: document.querySelector('.fn-grow').innerText.replace(/\s+/g, ' '), next: [...document.querySelectorAll('#finish-next [data-next]')].map((b) => b.dataset.next), why: [...document.querySelectorAll('#finish-next small')].map((b) => b.textContent), msg: document.querySelector('#finish-msg').textContent, stamps: document.querySelectorAll('.fn-stamps i').length, close: !document.querySelector('[data-close="panel-result"]').classList.contains('hidden') }));
  check('CB24 finish window (the only button at the top of the result): today in numbers, what got better, three different games with a reason', f.day[0] === '2판' && f.day[1] === '83' && f.stamps === 2 && !f.close && /퀵 핸즈 지난주보다 \+42점/.test(f.grow) && new Set(f.next).size === 3 && f.next[0] === 'shuttle' && f.why.every(Boolean) && /골라 두면/.test(f.msg), f);
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Space'); await p.waitForTimeout(80);
  check('CB33 a key press does not start a game behind the finish window', await shown(p, '#panel-finish .modal-card') && !(await p.evaluate(() => window.__puckTrainer.game.running)));
  await p.click('#btn-finish-week'); const wk = await p.evaluate(() => document.querySelector('#week-body').innerText); await p.click('[data-close="panel-week"]'); await p.waitForTimeout(60);
  check('CB25 the parent week sheet shows touches and what got better, and closing it returns to the finish window', /이번 주 터치 83번, 지금까지 163번/.test(wk) && /퀵 핸즈/.test(wk) && await shown(p, '#panel-finish .modal-card'), wk.slice(0, 200));
  await p.click(`#finish-next [data-next="${f.next[1]}"]`); const on = await item(p, 'next'); await p.click(`#finish-next [data-next="${f.next[1]}"]`); const off = await item(p, 'next'); await p.click(`#finish-next [data-next="${f.next[1]}"]`);
  check('CB26 tapping a game picks it, tapping again unpicks it', on?.id === f.next[1] && off === null && (await item(p, 'next')).id === f.next[1] && /부터 시작해요/.test(await p.textContent('#finish-msg')), { on, off });
  await p.click('#btn-finish'); await p.waitForFunction(() => window.__puckTrainer?.account && !window.__puckTrainer.app.started && document.querySelector('#splash.is-back'), null, { timeout: 15000 });
  const back = await p.evaluate(() => ({ next: document.querySelector('#btn-back-next').innerText.replace(/\s+/g, ' '), other: document.querySelector('#btn-back-other').textContent.trim(), yellow: [...document.querySelectorAll('#sp-back button')].filter((b) => b.getClientRects().length && getComputedStyle(b).backgroundColor === 'rgb(255, 199, 44)').map((b) => b.id).join() }));
  check('CB27 "Done" turns the camera off and the start page offers the picked game first, as the only yellow button', /내가 고른 게임/.test(back.next) && back.other === '다른 게임' && back.yellow === 'btn-back-next', back);
  // 고른 게임을 눌렀는데 카메라가 안 켜졌다가 '다른 게임'으로 다시: 앞의 선택이 남아 그 게임으로 들어가면 안 된다
  await p.evaluate(() => { const m = navigator.mediaDevices; window.__gum = m.getUserMedia.bind(m); m.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await p.click('#btn-back-next'); await p.waitForFunction(() => !document.querySelector('#splash-error').classList.contains('hidden'), null, { timeout: 15000 });
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = window.__gum; }); errors.splice(0, errors.length, ...errors.filter((e) => e !== '/play/ NotAllowedError: no')); // 일부러 낸 오류 한 줄
  await startBack(p, '#btn-back-other'); await p.waitForTimeout(150);
  check('CB34 after a failed camera start, "another game" opens the picker, not the earlier pick', await shown(p, '#panel-mode .modal-card') && await shown(p, '.deck-card.cur .dk-next'));
  await p.reload(); await p.waitForFunction(() => window.__puckTrainer?.account);
  await startBack(p, '#btn-back-next'); await p.waitForTimeout(150);
  const direct = await p.evaluate(() => ({ mode: window.__puckTrainer.game.mode.id, picker: !document.querySelector('#panel-mode').classList.contains('hidden') }));
  check('CB28 the picked game opens at once, without the game picker', direct.mode === f.next[1] && !direct.picker, direct);
  await finishRound(p, f.next[1] === 'reaction' ? 'reaction' : 'quick', 60, 20); if (f.next[1] === 'reaction') check('CB29 after playing it the pick is used up', (await item(p, 'next')) === null);
  await p.context().close();
}
{ // 회원: 터치는 계정의 수로
  const p = await open('/play/', { store: READY });
  await p.evaluate(async () => { const a = window.__puckTrainer.account; await a.register({ loginId: 'cbkid01', password: 'Hockey9087', nick: 'cbkid', country: 'KR', team: '', age: 15, stick: 'L', number: 12, guardian: true, code: 'BETA2026' }).catch((e) => { window.__regErr = e.message; }); });
  const who = await p.evaluate(() => ({ nick: window.__puckTrainer.account.current()?.nick, err: window.__regErr }));
  await startBack(p, '#btn-back-game'); await p.waitForTimeout(400); await finishRound(p, 'quick', 50, 33); await p.waitForTimeout(400);
  const act = await p.evaluate(async () => (await window.__puckTrainer.account.getActivity())?.totals.touches), total = await p.evaluate(() => document.querySelector('#result-body .tw b').textContent);
  check('CB30 a member sees the touches kept in the account, counted the same way as in the game', who.nick === 'cbkid' && act === 33 && total === '33', { who, act, total });
  await p.context().close();
}
{ // 체험은 세지 않는다
  const p = await open('/play/'); await p.click('#btn-mouse'); await p.waitForSelector('#panel-mode:not(.hidden)'); await finishRound(p, 'quick', 92, 41); await p.waitForTimeout(150);
  check('CB31 the camera-free trial adds no touches and has no finish button', (await item(p, 'touch')) === null && !(await shown(p, '#btn-result-finish')) && await shown(p, '[data-close="panel-result"]') && !(await p.evaluate(() => document.querySelector('#result-body .tw'))));
  await p.context().close();
}
{ // 유니폼 만들기: 게임 화면의 창
  const p = await open('/play/', { vp: { width: 390, height: 760 }, phone: true });
  await openRoom(p); const day0 = await p.evaluate(() => ({ things: document.querySelectorAll('.rm-thing').length, uni: document.querySelector('.rm-uni').classList.contains('none'), say: document.querySelector('.rm-dot.shirt b').textContent, next: document.querySelector('.rm-next').innerText, hue: getComputedStyle(document.querySelector('.rm-dot.shirt i')).backgroundColor, play: getComputedStyle(document.querySelector('.rm-dot.play i')).backgroundColor }));
  check('RM4 a first visit: nothing stands in for things not earned yet, one next goal, and one yellow button: make a jersey', day0.things === 0 && /첫 퍽/.test(day0.next) && /한 판/.test(day0.next) && day0.uni && day0.say === '유니폼 만들기' && day0.hue === 'rgb(255, 199, 44)' && day0.play === 'rgb(255, 255, 255)', day0);
  await press(p, '.rm-dot.shirt'); await p.waitForSelector('#panel-jersey:not(.hidden) .jm-cv'); await p.waitForTimeout(500);
  const size = await p.evaluate(() => { const c = document.querySelector('#panel-jersey .modal-card'), small = [...document.querySelectorAll('#jersey-maker button, #panel-jersey header button')].map((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }).filter((x) => x < 44); return { over: c.scrollWidth - c.clientWidth, small }; });
  check('CB40 jersey maker fits a 390px phone and every button is at least 44px', size.over <= 0 && size.small.length === 0, size);
  const px = () => p.evaluate(() => { const c = document.querySelector('.jm-cv'), d = c.getContext('2d').getImageData(Math.round(c.width * 0.5), Math.round(c.height * 0.3), 1, 1).data; return [...d].slice(0, 3); });
  const a = await px(); await p.tap('.jm-sw [data-v="red"]'); await p.waitForTimeout(350); const b = await px();
  // 자판이 올라온 화면(위 430px 만 보인다고 치고)에서 유니폼과 적는 칸이 같이 보인다. 아래 완성 줄은 적는 동안 비켜 준다
  await p.tap('.jm-name'); await p.waitForTimeout(200);
  const type = await p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), v = r('.jm-view'), i = r('.jm-name'); return { view: Math.round(v.bottom - v.top), under: Math.round(i.top - v.bottom), bottom: Math.round(i.bottom) }; });
  check('CB47 while typing on a phone the jersey and the field stay together above the keyboard', type.view >= 110 && type.under > 0 && type.bottom < 430, type);
  await p.fill('.jm-name', '번개손'); await p.fill('.jm-num', 'x7'); await p.fill('.jm-num', '87'); await p.waitForTimeout(200); const v = await item(p, 'jersey');
  check('CB41 a color tap repaints the jersey and everything is saved at once', a[2] > a[0] && b[0] > 120 && b[0] > b[2] * 2 && v.body === 'red' && v.name === '번개손' && v.num === '87', { a, b, v });
  // 크기 막대를 끝까지 밀면 저장되고, 등판 글자가 실제로 커진다 (번호 색 칸 수)
  const inkCount = () => p.evaluate(() => { const c = document.querySelector('.jm-cv'), t = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < t.length; i += 4) if (t[i] > 180 && t[i + 1] > 130 && t[i + 2] < 110) n++; return n; });
  await p.evaluate(() => document.querySelector('#jersey-maker').jersey.change({ body: 'navy', trim: 'yellow', trim2: 'white', pattern: 'plain' })); await p.waitForTimeout(250); const mid = await inkCount();
  for (const [key, to] of [['nameSize', '10'], ['numSize', '10']]) await p.evaluate(([key, to]) => { const b = document.querySelector(`[data-size="${key}"]`); b.value = to; b.dispatchEvent(new Event('input', { bubbles: true })); }, [key, to]);
  await p.waitForTimeout(250); const big = await inkCount(), sized = await item(p, 'jersey');
  check('CB48 the size sliders make the name and number bigger and are saved', big > mid * 1.4 && sized.nameSize === 10 && sized.numSize === 10, { mid, big, sized });
  await p.fill('.jm-name', '씨발'); await p.waitForTimeout(150);
  check('CB42 a rude name is not kept', (await item(p, 'jersey')).name === '번개손' && await shown(p, '.jm-bad'));
  // 스타일, 칠할 곳, 뒤집기
  await p.fill('.jm-name', '번개손'); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(400);
  await p.tap('.jm-part [data-part="trim2"]'); await p.tap('.jm-sw [data-v="orange"]'); await p.tap('.jm-pt [data-v="peak"]'); await p.waitForTimeout(400); const dressed = await item(p, 'jersey');
  const face = await p.evaluate(() => document.querySelector('#jersey-maker').dataset.side); await p.tap('.jm-flip'); await p.waitForTimeout(700); const turned = await p.evaluate(() => document.querySelector('#jersey-maker').dataset.side);
  check('CB49 a color goes to the part that was picked, a style keeps those colors, and the jersey turns over', dressed.trim2 === 'orange' && dressed.body === 'navy' && dressed.pattern === 'peak' && dressed.own === true && face === 'back' && turned === 'front', { dressed, face, turned });
  await p.fill('.jm-name', '번개손'); await p.tap('.jm-go'); await p.waitForTimeout(200);
  check('CB43 Done closes the maker and the jersey hangs in the room', !(await shown(p, '#panel-jersey .modal-card')) && await shown(p, '#panel-room .rm-scene') && await p.evaluate(() => !document.querySelector('.rm-uni').classList.contains('none') && document.querySelector('.rm-dot.shirt b').textContent === '유니폼' && getComputedStyle(document.querySelector('.rm-dot.play i')).backgroundColor === 'rgb(255, 199, 44)'));
  await p.context().close();
  const w = await open('/play/'); await openRoom(w); await press(w, '.rm-dot.shirt'); await w.waitForSelector('#panel-jersey:not(.hidden) .jm-go'); await w.click('.jm-go'); await w.waitForTimeout(150);
  check('CB46 Done without changing anything keeps the first jersey as mine', (await item(w, 'jersey'))?.name === 'ROOKIE' && await w.evaluate(() => !document.querySelector('.rm-uni').classList.contains('none')));
  await w.context().close();
  const q = await open('/play/', { store: { ...READY, 'puck-trainer.jersey.v1': { body: 'green', trim: 'white', trim2: 'black', pattern: 'chest', name: 'HAWK', num: '9' } } });
  await q.waitForSelector('#back-jersey.on'); await startBack(q, '#btn-back-game'); await q.click('#btn-mode-room'); await q.waitForSelector('#panel-room:not(.hidden) .rm-scene'); await press(q, '.rm-dot.chart'); await q.waitForSelector('.pc-jersey canvas.on');
  const card = await q.evaluate(() => ({ nick: document.querySelector('.pc-nick').getBoundingClientRect().height, paused: window.__puckTrainer.app.paused })); await q.click('.pc-jersey'); await q.waitForSelector('#panel-jersey:not(.hidden)'); await q.click('.jm-sw [data-v="blue"]'); await q.click('.jm-go'); await q.waitForTimeout(150);
  check('CB44 the jersey hangs on the start page and on the player card, and can be changed from the card', card.nick > 20 && (await item(q, 'jersey')).body === 'blue' && await shown(q, '#panel-card .modal-card') && !(await shown(q, '#panel-jersey .modal-card')), card);
  await q.context().close();
}
for (const [lang, path, word] of [['ko-KR', '/jersey/', '내 방에 걸기'], ['en-US', '/en/jersey/', 'Hang it in my room'], ['ja-JP', '/ja/jersey/', '部屋にかざる']]) { // 안내 페이지
  const p = await open(path, { lang, vp: { width: 360, height: 740 }, phone: true }); await p.waitForFunction(() => document.querySelector('.jm-cv')?.width > 300); await p.waitForTimeout(400);
  const peek = await p.evaluate(async () => { const bar = document.querySelector('.jm-acts'), row = document.querySelector('.jm-pt'), out = []; for (let y = 0; y < 900; y += 40) { scrollTo(0, y); await new Promise(requestAnimationFrame); const r = bar.getBoundingClientRect(); for (const x of [10, innerWidth - 10]) if (row.contains(document.elementFromPoint(x, r.top + r.height / 2))) out.push([x, y]); } scrollTo(0, 0); return out; });
  check(`CB52 ${path}: nothing shows beside the bar at the bottom`, peek.length === 0, peek);
  await p.tap('.jm-part [data-part="trim"]'); await p.tap('.jm-sw [data-v="red"]'); await p.fill('.jm-num', '19'); await p.waitForTimeout(250);
  const v = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, go: document.querySelector('.jm-go').textContent, href: document.querySelector('.jm-go').getAttribute('href'), ko: /[가-힣]/.test(document.querySelector('main').innerText), sw: getComputedStyle(document.querySelector('.jm-sw button'), '::before').backgroundColor })), j = await item(p, 'jersey');
  await p.tap('.jm-go'); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); v.hung = await p.evaluate(() => !document.querySelector('.rm-uni').classList.contains('none'));
  check(`CB45 ${path}: works on a 360px phone in its own language, saves, and hangs the jersey in the room`, v.over <= 0 && v.go === word && v.hung && v.href.endsWith('/play/#room') && v.ko === (lang === 'ko-KR') && j.trim === 'red' && j.num === '19' && v.sw === 'rgb(255, 255, 255)', { v, j });
  await p.context().close();
}
{ // 내 방: 받은 물건, 단추 다섯, 자석
  const got = { first: day(20), perfect: day(15), combo20: day(9), week3: day(4), stars10: day(6) };
  const store = { ...READY, 'puck-trainer.touch.v1': { n: 1640 }, 'puck-trainer.jersey.v1': { pattern: 'retro', name: 'HAWK', num: '9' }, 'puck-trainer.progress.v1': { plays: 24, comboBest: 22, any3: true, courses: ['speed', 'react'], courseRuns: 3, games: ['quick', 'wide'], badges: got, train: {}, levelIdx: 0 } };
  const p = await open('/play/', { store }); await openRoom(p, 'back');
  const see = await p.evaluate(() => ({ on: [...document.querySelectorAll('.rm-thing')].map((b) => b.getAttribute('aria-label')).join(), next: document.querySelector('.rm-next').dataset.item, touch: document.querySelector('.rm-board b').textContent, days: document.querySelectorAll('.rm-cal li').length, wide: (() => { const c = document.querySelector('.rm-uni canvas').getBoundingClientRect(); return c.width / c.height; })(), two: (() => { const [a, b] = [...document.querySelectorAll('.rm-uni canvas')].map((c) => c.getBoundingClientRect().height); return b / a; })() }));
  check('RM5 the room shows what was really earned; the jerseys keep their true shape and the small one is 0.618 of the big one', see.on === '날개 번개,골 램프,테이프 탑,별 메달,불꽃 메달,세 잎 메달,첫 퍽,별 유리병' && see.next && !['speed', 'react', 'star', 'flame', 'three', 'first', 'tape', 'jar'].includes(see.next) && see.touch === '1,640' && see.days === 7 && Math.abs(see.wide - 0.95 / 0.97) < 0.01 && Math.abs(see.two - 0.618) < 0.01, see);
  const opened = {};
  for (const [dot, panel] of [['cup', 'panel-wins'], ['shirt', 'panel-jersey'], ['chart', 'panel-card'], ['week', 'panel-week']]) { await press(p, `.rm-dot.${dot}`); await p.waitForSelector(`#${panel}:not(.hidden)`); await p.waitForTimeout(150); opened[dot] = await p.evaluate((id) => { const r = document.querySelector(`#${id} .modal-card`).getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + 12); return !!top?.closest(`#${id}`); }, panel); await press(p, `[data-close="${panel}"]`); await p.waitForTimeout(80); opened[dot] = opened[dot] && await shown(p, '#panel-room .rm-scene'); }
  check('RM6 four round buttons open their windows above the room, and closing comes back to the room', Object.values(opened).every(Boolean), opened);
  await press(p, '.rm-thing[aria-label="골 램프"]'); await p.waitForSelector('.rm-turn', { timeout: 15000 }); const a1 = await p.evaluate(() => document.querySelector('.rm-turn').style.backgroundPosition); await p.waitForTimeout(700); const a2 = await p.evaluate(() => document.querySelector('.rm-turn').style.backgroundPosition), lamp = await p.textContent('#wins-body');
  await press(p, '.rm-all'); await p.waitForSelector('.cs-case'); const shelf = await p.evaluate(() => ({ all: document.querySelectorAll('.cs-row button').length, on: document.querySelectorAll('.cs-row .on').length, next: document.querySelectorAll('.cs-row .next').length, goals: document.querySelectorAll('.cs-goals button').length, sum: document.querySelector('.cs-sum').textContent }));
  check('RM26 the trophy case: every step of every line on its shelf, what is earned lit up, one next step per line, three nearest goals on top', shelf.all === 55 && shelf.on === 8 && shelf.next === 13 && shelf.goals === 3 && shelf.sum === '8 / 55', shelf); await press(p, '[data-item="goldpuck"]'); const locked = await p.textContent('#wins-body'); await press(p, '[data-close="panel-wins"]');
  check('RM7 an earned thing turns around; one not earned yet says how, and how far', a1 !== a2 && /반응 코스 완주/.test(lamp) && /터치 5,000번/.test(locked) && /1,640 \/ 5,000/.test(locked) && !/받았어요/.test(locked), { a1, a2, lamp, locked });
  const at = () => p.evaluate(() => { const m = document.querySelector('.rm-mag[aria-label="펭귄"]').getBoundingClientRect(), f = document.querySelector('.rm-frame').getBoundingClientRect(); return [m.x + m.width / 2, m.y + m.height / 2, f.x, f.y, f.width, f.height]; });
  const [mx, my, fx, fy, fw, fh] = await at(); await p.mouse.move(mx, my); await p.mouse.down(); await p.mouse.move(mx - 60, my - 40, { steps: 6 }); await p.mouse.move(fx + fw * 0.5, fy + fh * 0.12, { steps: 8 }); await p.mouse.up(); const moved = await item(p, 'room');
  await p.mouse.move(fx + fw * 0.5, fy + fh * 0.12); await p.mouse.down(); await p.mouse.move(fx - 400, fy - 300, { steps: 4 }); await p.mouse.up(); const edge = (await item(p, 'room')).mag.penguin;
  check('RM8 a magnet can be moved by hand, never leaves the frame, and does not open the jersey maker', Math.abs(moved.mag.penguin[0] - 0.5) < 0.03 && Math.abs(moved.mag.penguin[1] - 0.12) < 0.04 && edge.every((n) => n === 0.03) && !(await shown(p, '#panel-jersey .modal-card')), { moved: moved.mag, edge });
  await p.reload(); await p.waitForFunction(() => window.__puckTrainer?.account); await openRoom(p, 'back'); const [nx, ny, gx, gy, gw, gh] = await at(), kept = [(nx - gx) / gw, (ny - gy) / gh]; check('RM9 the magnet is still there next time', Math.abs(kept[0] - edge[0]) < 0.02 && Math.abs(kept[1] - edge[1]) < 0.02, { kept, edge });
  // 꾸미기: 끌어 놓기, 서랍, 되돌리기, 글자, 자랑하기 (2026-12-29)
  const spot = (q) => p.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, q), to = (x, y) => p.evaluate(([x, y]) => { const r = document.querySelector('.rm-scene').getBoundingClientRect(); return [r.x + (x / 1672) * r.width, r.y + (y / 941) * r.height]; }, [x, y]), put = async () => (await item(p, 'room')).put, thing = (id) => '.rm-thing[data-thing="' + id + '"]';
  const drag = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await p.mouse.move(...b, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(80); };
  await press(p, '.rm-dot.deco'); await p.waitForSelector('.rm-tray.on'); await p.waitForTimeout(600); await drag(await spot(thing('speed')), await to(700, 850)); const p1 = await put(); await drag(await spot(thing('flame')), await to(1240, 510)); const p2 = await put(), peg = await p.evaluate((q) => document.querySelector(q).classList.contains('nail'), thing('flame'));
  await drag(await spot(thing('tape')), await spot('.rt-body')); const p3 = await put(), out = await shown(p, thing('tape')); await press(p, '.rt-undo'); const back2 = await shown(p, thing('tape')); await press(p, '.rt-strip [data-thing="jar"]'); const inn = await shown(p, thing('jar')); await press(p, '.rt-strip [data-thing="jar"]'); const again2 = await shown(p, thing('jar'));
  check('RM27 decorating: a trophy goes to the floor, a medal gets its own nail, dropping on the drawer or tapping puts away, and undo brings back', p1.speed[1] * 941 > 740 && Object.keys(p1).length === 8 && peg && Math.abs(p2.flame[0] * 1672 - 1240) < 45 && p3.tape.join() === '0,0' && !out && back2 && !inn && again2, { p1, p2, p3, peg, out, back2, inn, again2 });
  await press(p, '[data-tab="letters"]'); await p.waitForTimeout(500); for (const c of 'GOGO') await press(p, '[data-ch="' + c + '"]'); const word = Object.entries((await item(p, 'room')).mag).filter(([k]) => k.startsWith('l-')); await press(p, '.rm-off'); const word2 = Object.keys((await item(p, 'room')).mag).filter((k) => k.startsWith('l-'));
  await press(p, '.rt-done'); await p.waitForTimeout(500); const put1 = await put(); await p.reload(); await p.waitForFunction(() => window.__puckTrainer?.account); await openRoom(p, 'back'); const put2 = await put(), lets = await p.evaluate(() => document.querySelectorAll('.rm-mag.let').length);
  check('RM28 letters from the drawer: tap to stick them on, the same one twice, the cross takes one off, and all is there next time', word.length === 4 && new Set(word.map(([, a]) => a.join())).size === 4 && word2.length === 3 && lets === 3 && JSON.stringify(put1) === JSON.stringify(put2) && !(await shown(p, '.rm-tray')), { word, word2, lets });
  // 깃발에 적기
  const cloth = () => p.evaluate(() => { const c = document.querySelector('.rm-cloths'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let white = 0, navy = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 240) { if (d[i] > 230 && d[i + 2] > 230) white++; else if (d[i] < 40 && d[i + 2] < 90) navy++; } return [white, navy]; }); const bare = await cloth();
  await press(p, '.rm-flag'); await p.waitForSelector('.rm-write input'); await p.waitForTimeout(450); await p.keyboard.type('GO 50!'); const live = await cloth(); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelectorAll('.rm-flag')[1].click()); await p.waitForSelector('.rm-write input'); await p.fill('.rm-write input', '매일 <b>10분 연습하고 또 하고 또 하기'); await p.click('.rm-write button'); await p.waitForTimeout(300); const both = await cloth(), said = (await item(p, 'room')).flag;
  check('RM30 the two flags: what is typed appears on the cloth at once and stays; long lines and odd signs are cut', bare[0] === 0 && live[0] > 400 && both[1] > 120 && said.a === 'GO 50!' && said.b.length <= 24 && said.b.startsWith('매일 b10분 연습하고') && !(await shown(p, '.rm-write')) && await shown(p, '.rm-dot.play'), { bare, live, both, said });
  await press(p, '[data-brag="room"]'); await p.waitForSelector('#brag-body:not(.busy) .bg-pic img[src]', { timeout: 15000 }); const card = await p.evaluate(async () => { const i = document.querySelector('.bg-pic img'); await i.decode(); const b = document.querySelector('.bg-name input'), px = () => { const c = document.createElement('canvas'); c.width = 270; c.height = 338; const g = c.getContext('2d'); g.drawImage(document.querySelector('.bg-pic img'), 0, 0, 270, 338); return [...g.getImageData(0, 0, 270, 338).data]; }, was = i.src, one = px(); b.click(); while (document.querySelector('#brag-body').classList.contains('busy') || i.src === was) await new Promise((r) => setTimeout(r, 50)); await i.decode(); const two = px(); return { w: i.naturalWidth, h: i.naturalHeight, off: !b.defaultChecked, moved: one.filter((v, k) => Math.abs(v - two[k]) > 24).length }; });
  check('RM29 showing off: one 1080 x 1350 picture of the room and the trophy case; the name on the jersey is only in it when asked for', card.w === 1080 && card.h === 1350 && card.off && card.moved > 60, card); await press(p, '[data-close="panel-brag"]');
  await press(p, '.rm-dot.play'); await p.waitForFunction(() => window.__puckTrainer.app.setup === 'quick', null, { timeout: 15000 }); check('RM10 "Practice" in the room starts the camera on a device that is ready', !(await shown(p, '#panel-room .rm-scene')));
  await p.context().close();
}
{ // 새로 받은 물건: 결과 창, 끝내기 창, 방
  const p = await open('/play/', { store: READY }); await startBack(p, '#btn-back-game'); await finishRound(p, 'quick', 92, 41);
  await p.waitForSelector('.result-news.got', { timeout: 12000 }); const news = await p.evaluate(() => ({ text: [...document.querySelectorAll('.result-news.got')].map((x) => x.textContent), pic: document.querySelector('.result-news.got img').getAttribute('src') }));
  await p.click('#btn-result-finish'); await p.waitForSelector('#panel-finish:not(.hidden) .fn-room'); const row = await p.evaluate(() => ({ text: document.querySelector('.fn-room').textContent, pics: document.querySelectorAll('.fn-got img').length }));
  await p.click('.fn-room'); await p.waitForSelector('#panel-room:not(.hidden) .rm-thing.pop'); const under = await shown(p, '#panel-finish .modal-card'); await press(p, '[data-close="panel-room"]'); await p.waitForTimeout(150);
  check('RM11 the first round brings the first puck: told in the result, shown in the finish window, placed in the room, and back to the finish window', news.text.includes('내 방에 새로 왔어요: 첫 퍽') && news.pic === '/img/room/first.webp' && /내 방에 새로 왔어요/.test(row.text) && row.pics === 1 && !under && await shown(p, '#panel-finish .modal-card') && !(await shown(p, '.fn-room')), { news, row, under });
  await p.context().close();
}
for (const [name, vp, phone] of [['laptop', { width: 1366, height: 768 }, false], ['phone', { width: 390, height: 844 }, true], ['small phone', { width: 360, height: 640 }, true], ['phone on its side', { width: 844, height: 390 }, true], ['iPad', { width: 820, height: 1180 }, true]]) {
  const p = await open('/play/#room', { vp, phone }); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); await p.waitForTimeout(2700);
  const v = await p.evaluate(() => { const pan = document.querySelector('.rm-pan').getBoundingClientRect(), box = (q) => document.querySelector(q).getBoundingClientRect(), go = box('.rm-dot.play'), f = box('.rm-frame'); return { play: go.top >= pan.top && go.bottom <= pan.bottom + 1 && go.left >= -1 && go.right <= innerWidth + 1, frame: f.left >= -2 && f.right <= innerWidth + 2 && f.top >= pan.top, over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.rm-dot i, .rm-side:not([hidden])')].filter((x) => x.getBoundingClientRect().width < 44).length, hash: location.hash }; });
  const wide = vp.width > vp.height, arrows = await p.evaluate(async () => { const at = () => document.querySelector('#room-view').room.view().at, press = async (n) => { for (let i = 0; i < n; i++) { document.querySelector('.rm-side.r').click(); await new Promise((ok) => setTimeout(ok, 600)); } }, on = () => [...document.querySelectorAll('.rm-side')].map((b) => !b.hidden).join(), first = on(), x0 = at(); await press(1); const x1 = at(); await press(4); return { first, moved: x1 - x0, end: on() }; });
  check(`RM14 ${name}: ${wide ? 'the whole room fits, so no arrows' : 'arrows show there is more to the sides, move the view, and hide at the end'}`, wide ? arrows.first === 'false,false' : arrows.first === 'true,true' && arrows.moved > 60 && arrows.end === 'true,false', arrows);
  check(`RM12 ${name}: the home page link opens the room, the frame and the practice button are in view, nothing sticks out`, v.play && v.frame && v.over <= 0 && v.small === 0 && v.hash === '', v); await p.context().close();
}
for (const [lang, path] of [['en-US', '/en/play/#room'], ['ja-JP', '/ja/play/#room']]) {
  const p = await open(path, { lang }); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); await press(p, '.rm-dot.cup'); await p.waitForSelector('.cs-case'); await p.waitForTimeout(250);
  await press(p, '.rm-dot.deco'); await p.waitForSelector('.rm-tray.on'); await press(p, '[data-tab="letters"]'); await press(p, '[data-ch="A"]'); await press(p, '[data-brag="case"]'); await p.waitForSelector('#brag-body:not(.busy) .bg-pic img[src]', { timeout: 15000 });
  const ko = await p.evaluate(() => { const text = (q) => document.querySelector(q).innerText, names = [...document.querySelectorAll('#panel-room [aria-label], #panel-wins [aria-label]')].map((b) => b.getAttribute('aria-label')).join(' '); return (text('#panel-room') + text('#panel-wins') + text('#panel-brag') + [...document.querySelectorAll('#panel-brag [alt]')].map((i) => i.alt).join(' ') + names).match(/[가-힣]+/g); });
  check(`RM13 ${path}: the room speaks its own language`, !ko, ko?.slice(0, 8)); await p.context().close();
}
for (const [lang, path] of [['ko-KR', '/'], ['en-US', '/en/'], ['ja-JP', '/ja/']]) for (const [name, vp, phone] of [['phone', { width: 390, height: 844 }, true], ['laptop', { width: 1366, height: 768 }, false]]) { // 첫 페이지의 내 방 칸
  const p = await open(path, { lang, vp, phone }), top = () => p.evaluate(() => scrollTo(0, document.querySelector('#myroom').getBoundingClientRect().top + scrollY - 60)); await p.waitForTimeout(500); await top();
  await p.waitForFunction(() => { const i = document.querySelector('#myroom img'); return i.complete && i.naturalWidth > 300; }, null, { timeout: 15000 }); await top(); await p.waitForTimeout(200);
  const v = await p.evaluate(() => { const s = document.querySelector('#myroom'), g = s.querySelector('.go'), r = g.getBoundingClientRect(); return { href: g.getAttribute('href'), h: Math.round(r.height), seen: r.top > 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, pic: s.querySelector('img').currentSrc.split('/').slice(-2).join('/'), alt: s.querySelector('img').alt.length > 30, over: document.documentElement.scrollWidth - innerWidth }; });
  check(`RM15 ${path} ${name}: the home page shows the finished room, and its button is in the same view and opens the room`, v.href === `${path}play/#room` && v.h >= 44 && v.seen && v.pic.startsWith(`${path === '/' ? 'ko' : path.slice(1, 3)}/room-mine`) && v.alt && v.over <= 0, v); await p.context().close();
}
for (const [name, lang, vp, phone] of [['laptop window', 'ko-KR', { width: 1366, height: 650 }, false], ['phone on its side', 'ja-JP', { width: 844, height: 390 }, true], ['small phone on its side', 'ko-KR', { width: 667, height: 375 }, true]]) { // 낮은 화면: 단추가 잘리거나 서로 가리지 않는다 (2026-12-24 배포 뒤에 찾은 것)
  const p = await open(`${lang === 'ja-JP' ? '/ja' : ''}/play/#room`, { store: READY, lang, vp, phone }); await p.waitForSelector('#panel-room:not(.hidden) .rm-scene'); await p.waitForTimeout(600);
  const hit = await p.evaluate(() => { const b = [...document.querySelectorAll('.rm-dot')].map((x) => [x.className, x.getBoundingClientRect()]); return b.flatMap(([n, a], i) => b.slice(i + 1).filter(([, c]) => a.left < c.right - 2 && c.left < a.right - 2 && a.top < c.bottom - 2 && c.top < a.bottom - 2).map(([m]) => `${n} / ${m}`)); });
  check(`RM17 ${name}: the six round buttons do not cover each other`, hit.length === 0, hit);
  await press(p, '.rm-dot.shirt'); await p.waitForSelector('#panel-jersey:not(.hidden) .jm-cv'); await p.waitForTimeout(300);
  const cut = await p.evaluate(() => { const c = document.querySelector('.jm-card').getBoundingClientRect(), end = Math.min(c.bottom, innerHeight); return ['.jm-go', '.jm-save', '.jm-mix', '.jm-flip', '.jm-pt button'].filter((q) => { const b = document.querySelector(`#panel-jersey ${q}`).getBoundingClientRect(); return b.bottom > end || b.top < c.top; }); });
  check(`CB50 ${name}: the jersey, the styles and the buttons below are in view without scrolling`, cut.length === 0, cut);
  await finishRound(p, 'quick', 92, 41); await p.waitForTimeout(150); await press(p, '#btn-result-finish'); await p.waitForSelector('#panel-finish:not(.hidden)'); await press(p, '#finish-next [data-next]'); await p.waitForTimeout(800);
  const left = await p.evaluate(() => Math.round(Math.min(document.querySelector('.finish-card').getBoundingClientRect().bottom, innerHeight) - document.querySelector('#btn-finish').getBoundingClientRect().bottom));
  check(`CB51 ${name}: once the next game is picked, the done button is in view`, left >= 8, left); await p.context().close();
}
check('CB99 no errors on any of these screens', errors.length === 0, [...new Set(errors)].slice(0, 5));
await browser.close(); server.close();
console.log(bad ? `FAIL comeback: ${bad}` : 'PASS comeback: 터치, 지난주보다, 다음 게임, 유니폼, 내 방');
process.exit(bad ? 1 : 0);
