// 내 방을 계정에 저장하는 시험 (2026-12-25, src/room-save.js): 합치는 법, 보안 규칙, 온라인 저장소. 화면은 who.mjs 의 '다른 기기'가 본다
// 사용: node test/room-save.mjs   (run.mjs 에서도 부른다)
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanRoom, mixRooms, putRoom, roomHere, sameRoom } from '../src/room-save.js';
import { jerseyAt, loadJersey, saveJersey } from '../src/jersey.js';
import { MAGNETS, fillRoom, loadRoom, saveMagnet, syncRoom, unseen } from '../src/room-items.js';
import { loadProgress, loadLocker, saveLocker } from '../src/progress.js';
import { loadStars, saveStars } from '../src/stars.js';
import { addTouches, guestTouches, loadTouches, memberTouches } from '../src/comeback.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0; const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && info ? ` ${JSON.stringify(info)}` : ''}`); };
const box = (start = {}) => { const m = new Map(Object.entries(start).map(([k, v]) => [`puck-trainer.${k}.v1`, JSON.stringify(v)])); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const RED = { body: 'red', trim: 'white', trim2: 'black', pattern: 'plain', own: true, name: 'KID', num: '9' };
/** 두 기기를 한 번씩 맞춘 뒤의 계정 (먼저 맞춘 기기는 한 번 더) */
const meet = (a, b) => { let saved = null; for (const s of [a, b, a]) { saved = mixRooms(cleanRoom(saved), roomHere(s)); putRoom(saved, s); } return saved; };

{ // 모은 것은 합치고, 꾸민 것은 나중 것
  const pad = () => box({ stars: { 'quick.normal': 3, 'wide.hard': 1 }, progress: { plays: 9, comboBest: 22, any3: true, courses: ['speed'], courseRuns: 2, games: ['quick', 'wide'], badges: { first: '2026-12-20', perfect: '2026-12-21', combo20: true }, train: { speed: 5 }, levelIdx: 1 }, room: { got: { speed: '2026-12-21', first: '2026-12-20', star: '' }, seen: { first: 1 }, mag: { bear: [0.2, 0.3] }, magAt: 100 }, jersey: { ...RED, at: 100 }, touch: { n: 90, base: 40 }, locker: { frame: 'frame-ink', tape: 'tape-plain', rim: 'rim-none', patch: null, at: 50 } });
  const pc = () => box({ stars: { 'quick.normal': 1, 'signal.easy': 2 }, progress: { plays: 3, comboBest: 9, any3: false, courses: ['react'], courseRuns: 1, games: ['reaction'], badges: { first: '2026-12-22', combo20: '2026-12-23' }, train: { react: 2, speed: 1 }, levelIdx: 0 }, room: { got: { react: '2026-12-23', first: '2026-12-22', star: '2026-12-24' }, seen: {}, mag: { puck: [0.9, 0.9] }, magAt: 200 }, jersey: { ...RED, body: 'blue', at: 200 }, touch: { n: 10, base: 0 } });
  const a = pad(), b = pc(), one = meet(a, b), c = pad(), d = pc(), two = meet(d, c), p = loadProgress(a), r = loadRoom(a);
  check('RS1 two devices end up with one room, whichever comes first, and nothing that was earned is lost', sameRoom(one, two) && [a, b, c, d].every((s) => sameRoom(roomHere(s), one)) && one.stars['quick.normal'] === 3 && one.stars['signal.easy'] === 2 && p.courses.join() === 'react,speed' && p.comboBest === 22 && p.any3 && p.courseRuns === 2 && p.train.speed === 5 && p.train.react === 2 && p.games.length === 3, { one, two });
  check('RS2 a thing keeps the day it was first received, a known day beats an unknown one', r.got.first === '2026-12-20' && r.got.star === '2026-12-24' && r.got.react === '2026-12-23' && p.badges.combo20 === '2026-12-23' && p.badges.first === '2026-12-20', { got: r.got, badges: p.badges });
  check('RS3 the jersey, the magnets and the card are the ones changed last', loadJersey(a).body === 'blue' && jerseyAt(a) === 200 && r.mag.puck.join() === '0.9,0.9' && !r.mag.bear && loadLocker(1, {}, b).frame === 'frame-ink', { jersey: loadJersey(a), mag: r.mag });
  check('RS4 things from the other device are not announced as new; the ones not looked at yet still are', unseen(a).join() === 'speed,star' && !unseen(b).includes('speed') && unseen(b).includes('react'), { a: unseen(a), b: unseen(b) });
  check('RS5 the same room again changes nothing', !putRoom(one, a) && !putRoom(one, b) && p.plays === 9 && loadProgress(b).plays === 3);
  const facts = { badges: loadProgress(b).badges, courses: loadProgress(b).courses, touches: 0, stars: 6, combo: 22, weekDays: 0, games: 3 }; syncRoom(facts, b, Date.now(), true); const next = syncRoom(facts, b); // main.js roomCame, 그다음 판
  check('RS6 a medal that follows from the joined record comes quietly with its day, and the next round does not call it new', next.fresh.length === 0 && loadRoom(b).got.flame === '2026-12-23' && !unseen(b).includes('flame'), [next.fresh, loadRoom(b)]);
}
{ // 유니폼: 알리기 전에 만든 것은 물어보고
  const s = box({ jersey: RED }), none = roomHere(s).jersey; saveJersey(loadJersey(s), s, 0); const here = roomHere(s).jersey, asked = jerseyAt(s); saveJersey({ ...loadJersey(s), body: 'green' }, s); const sent = roomHere(s).jersey;
  check('RS7 a jersey made under "saved only on this device" stays there until the person says so, "only here" stays here, and a later change goes to the account', none === undefined && here === undefined && asked === 0 && sent?.body === 'green' && sent.at > 1e12, { none, here, asked, sent });
  const old = box({ jersey: { ...RED, name: 'OLD' } }); putRoom(cleanRoom({ jersey: { ...RED, name: 'NEW', at: 7 } }), old); check('RS8 the jersey in the account hangs on every device, also where an old one was', loadJersey(old).name === 'NEW' && jerseyAt(old) === 7);
  const keep = box({ jersey: { ...RED, name: 'HERE', at: 0 } }), came = putRoom(cleanRoom({ jersey: { ...RED, name: 'NEW', at: 7 }, got: { cup: '2026-12-25' } }), keep), again = putRoom(cleanRoom({ jersey: { ...RED, name: 'NEW', at: 7 }, got: { cup: '2026-12-25' } }), keep);
  check('RS21 a jersey kept "only on this device" stays on the wall even when the account has another; the rest of the room still comes', loadJersey(keep).name === 'HERE' && jerseyAt(keep) === 0 && came && !again && loadRoom(keep).got.cup === '2026-12-25', { came, again, j: loadJersey(keep) });
  const plain = box({ jersey: { ...RED, name: 'ROOKIE', at: 1 } }), sentPlain = roomHere(plain).jersey?.name; putRoom(cleanRoom({ jersey: { ...RED, name: 'REAL', at: 2 } }), plain);
  check('RS22 the first jersey, kept without changing anything, goes to an empty account but never replaces a real one', sentPlain === 'ROOKIE' && loadJersey(plain).name === 'REAL', { sentPlain, now: loadJersey(plain) });
  const far = Date.now() + 400 * 864e5, t = box({ jersey: { ...RED, at: far }, room: { got: {}, seen: {}, mag: { bear: [0.1, 0.1] }, magAt: far }, locker: { frame: 'frame-ink', at: far } }); saveJersey({ ...RED, body: 'navy' }, t); saveMagnet('bear', 0.5, 0.5, t); saveLocker({ frame: 'frame-paper' }, t); const v = roomHere(t);
  check('RS9 a device whose clock is a year ahead does not lock the room: a later change is always later', v.jersey.at === far + 1 && v.magAt === far + 1 && v.locker.at === far + 1, v);
}
{ // 자석, 터치
  const s = box(), m = MAGNETS.find((x) => x.id === 'bear'); saveMagnet('bear', m.x, m.y, s); const still = loadRoom(s).magAt; saveMagnet('bear', 0.4, 0.4, s); const at = loadRoom(s).magAt; saveMagnet('bear', 0.4, 0.4, s);
  check('RS10 touching a magnet without moving it is not a change', still === 0 && at > 1e12 && loadRoom(s).magAt === at, { still, at });
  const pad = box(), pc = box(); addTouches(41, pad); memberTouches(0, true, 0, pad); meet(pad, pc); check('RS11 touches made before signing up count on the other device too', guestTouches(pc) === 41 && memberTouches(5, false, 0, pc) === 46 && memberTouches(5, false, 46, pad) === 46 && loadTouches(pc) === 46, [guestTouches(pc), loadTouches(pc)]);
}
{ // 믿지 않는 값
  const junk = cleanRoom({ jersey: { at: 5, body: 'url(x)', name: '<b>abcdefghijklmnop', num: '12a3' }, got: { speed: ['2026-12-25'], cup: '2026-12-25', 'BAD KEY': '2026-12-25', later2: '2026-12-26' }, mag: { bear: [2, 0], puck: [0.1, 0.1], fox: 'x' }, magAt: 'soon', stars: { 'quick.normal': 9, 'wide.easy': 2, x: 1 }, progress: { badges: { first: 'yesterday', perfect: true }, comboBest: -3, courses: [{}, 'speed', 'speed'], train: { speed: NaN } }, guest: Infinity, locker: { at: 1, frame: {} } });
  check('RS12 a broken or odd document cannot break the room; a thing this version does not know yet is kept', junk.jersey.body === 'navy' && junk.jersey.name === 'babcdefghi' && junk.jersey.num === '12' && Object.keys(junk.got).join() === 'cup,later2' && Object.keys(junk.mag).join() === 'puck' && junk.magAt === 0 && JSON.stringify(junk.stars) === '{"wide.easy":2}' && JSON.stringify(junk.progress) === '{"badges":{"perfect":true},"comboBest":0,"any3":false,"courses":["speed"],"courseRuns":0,"games":[],"train":{}}' && junk.guest === 0 && junk.locker.frame === null && [null, 7, [], 'x'].every((v) => sameRoom(cleanRoom(v), cleanRoom({}))), junk);
  check('RS13 an empty room is not sent', sameRoom(mixRooms(cleanRoom(null), roomHere(box())), cleanRoom(null)));
}

// ---------- 보안 규칙 (firestore.rules 17): 규칙 글을 그대로 읽어 앱이 쓰는 문서와 이상한 문서를 넣어 본다 ----------
const rules = (await readFile(join(ROOT, 'firestore.rules'), 'utf8')).replace(/\r\n/g, '\n');
/** 규칙의 값처럼: 없는 칸을 읽으면 오류(거절), 맵과 글자는 size(), 맵은 keys().hasOnly() */
const val = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? new Proxy(v, { has: (o, k) => k in o, get: (o, k) => { if (k === 'IS') return 'map'; if (k === 'size') return () => Object.keys(o).length; if (k === 'keys') return () => ({ hasOnly: (l) => Object.keys(o).every((x) => l.includes(x)) }); if (!(k in o)) throw new Error(`no ${String(k)}`); return val(o[k]); } }) : typeof v === 'string' ? { IS: 'string', size: () => [...v].length, valueOf: () => v, [Symbol.toPrimitive]: () => v } : v);
const is = (v, t) => (t === 'number' ? typeof v === 'number' : v?.IS === t);
const js = (s) => s.replace(/([\w.]+) is (\w+)/g, "is($1, '$2')"), body = (name) => { const m = new RegExp(`function ${name}\\(([^)]*)\\) \\{\\s*return ([\\s\\S]*?);\\s*\\}`).exec(rules); return [m[1], js(m[2])]; };
const block = /match \/rooms\/\{uid\} \{([\s\S]*?)\n    \}/.exec(rules)[1], allow = (what) => js(new RegExp(`allow [^:]*\\b${what}\\b[^:]*: if ([\\s\\S]*?);`).exec(block)[1]);
const [sa, sb] = body('smallMap'), [va, vb] = body('validRoom');
const may = (what, me, uid, data = {}) => { try { return !!new Function('request', 'uid', 'is', 'isAdmin', `const smallMap = (${sa}) => ${sb}, validRoom = (${va}) => ${vb}; return ${allow(what)};`)({ auth: me && { uid: me }, resource: { data: val(data) } }, uid, is, () => me === 'boss'); } catch { return false; } };
{
  const s = box({ stars: { 'quick.normal': 3 }, progress: { comboBest: 22, badges: { first: '2026-12-20' } }, room: { got: { first: '' }, seen: {}, mag: Object.fromEntries(MAGNETS.map((m) => [m.id, [0.5, 0.5]])), magAt: 5 }, touch: { n: 4, base: 4 } }), doc = (more = {}) => ({ ...roomHere(s), uid: 'U1', updatedAt: Date.now(), ...more });
  const plain = may('create', 'U1', 'U1', doc()); saveJersey({ ...RED, name: '👨‍👩‍👧‍👦번개손번개손' }, s); saveLocker({ frame: 'frame-ink' }, s); const full = may('update', 'U1', 'U1', doc());
  check('RS14 the rules accept what the app writes, with and without a jersey', plain && full, { plain, full, doc: doc() });
  check('RS15 only the person can read and write the room; the operator can only delete it', may('get', 'U1', 'U1') && !may('get', 'U2', 'U1') && !may('get', 'boss', 'U1') && !may('get', null, 'U1') && !may('update', 'U2', 'U1', doc()) && !may('update', 'boss', 'U1', doc()) && !may('update', null, 'U1', doc()) && may('delete', 'boss', 'U1') && may('delete', 'U1', 'U1') && !may('delete', 'U2', 'U1') && !/allow [^:]*\blist\b|allow read/.test(block));
  const wrong = { otherUid: doc({ uid: 'U2' }), extra: doc({ admin: true }), longName: doc({ jersey: { ...RED, name: 'x'.repeat(41) } }), noName: doc({ jersey: { body: 'red', num: '1' } }), text: doc({ mag: 'x' }), many: doc({ stars: Object.fromEntries(Array.from({ length: 121 }, (_, i) => [`s${i}`, 1])) }), noMag: (({ mag, ...d }) => d)(doc()) };
  check('RS16 the rules refuse someone else’s id, unknown fields, oversized or missing parts', Object.values(wrong).every((d) => !may('create', 'U1', 'U1', d)), Object.fromEntries(Object.entries(wrong).map(([k, d]) => [k, may('create', 'U1', 'U1', d)])));
}

// ---------- 온라인 저장소 (account-firebase.js) ----------
{
  const { FirebaseAccountStore } = await import('../src/account-firebase.js'), docs = new Map(), log = []; let meddle = null;
  const F = { doc: (_db, ...p) => ({ path: p.join('/') }), getDoc: async (r) => { log.push(`get ${r.path}`); return { exists: () => docs.has(r.path), data: () => docs.get(r.path) }; }, runTransaction: async (_db, fn) => { for (let i = 0; i < 5; i++) { const ops = [], seen = new Map(); await fn({ get: async (r) => { seen.set(r.path, docs.get(r.path)); log.push(`get ${r.path}`); return { exists: () => docs.has(r.path), data: () => docs.get(r.path) }; }, set: (r, d) => ops.push([r.path, d]) }); meddle?.(); meddle = null; if ([...seen].some(([k, v]) => docs.get(k) !== v)) continue; for (const [k, d] of ops) { docs.set(k, d); log.push(`set ${k}`); } return; } throw new Error('aborted'); }, writeBatch: () => { const ops = []; return { delete: (r) => ops.push(r.path), commit: async () => { ops.forEach((k) => { docs.delete(k); log.push(`del ${k}`); }); } }; } };
  const st = Object.assign(new FirebaseAccountStore({}), { F, db: {}, site: {}, user: { id: 'U1', nick: 'kid' } });
  const pad = box({ stars: { 'quick.normal': 2 } }), pc = box({ stars: { 'wide.easy': 1 }, jersey: { ...RED, at: 9 } });
  const go = async (s) => { let all; await st.syncRoom('U1', (raw) => { const there = cleanRoom(raw); all = mixRooms(there, roomHere(s)); return sameRoom(all, there) ? null : all; }); return putRoom(all, s); };
  await go(pad); const w1 = log.join(), at = log.length; await go(pad); const w2 = log.slice(at).join(); docs.set('rooms/U1', { ...docs.get('rooms/U1'), future: { a: 1 } });
  meddle = () => docs.set('rooms/U1', { ...docs.get('rooms/U1'), guest: 12 }); const came = await go(pc), saved = docs.get('rooms/U1');
  check('RS17 one document per person: read once when nothing changed, written only when something did', w1 === 'get rooms/U1,get rooms/U1,set rooms/U1' && w2 === 'get rooms/U1' && saved.uid === 'U1' && saved.updatedAt > 1e12, { w1, w2 });
  check('RS18 a change from another device in the middle is not overwritten, and a field from a later version stays', came && saved.guest === 12 && saved.stars['quick.normal'] === 2 && saved.stars['wide.easy'] === 1 && saved.jersey.body === 'red' && saved.future.a === 1 && guestTouches(pc) === 12, saved);
  const order = [], nap = () => new Promise((r) => setTimeout(r, 30)), flag = box(); globalThis.localStorage = flag; const LEAVE = 'puck-trainer.leaving.v1'; let done; st.pending = { of: () => ({}) }; st.auth = { currentUser: { uid: 'U1' } };
  st.A = { signOut: async () => { order.push('out'); }, signInWithEmailAndPassword: async () => { order.push('in'); throw Object.assign(new Error('x'), { code: 'auth/wrong-password' }); } };
  st.logout(new Promise((ok) => { done = () => { order.push('sent'); ok(); }; })); const next = st.login('mom@example.com', 'pass1234').catch(() => {}); await nap(); const early = order.join(), gone = st.current(), marked = flag.getItem(LEAVE); done(); await next; await nap();
  check('RS19 logging out shows at once; the account is let go after the room was sent, and the next person comes in only after that', early === '' && gone === null && marked === 'U1' && order.join() === 'sent,out,in' && flag.getItem(LEAVE) === null, { early, order, marked });
  order.length = 0; st.auth = { currentUser: { uid: 'U1' } }; st.logout(new Promise((ok) => { done = ok; })); await nap(); flag.removeItem(LEAVE); done(); await nap(); // 그사이 다른 탭이 마저 내보내고 형제가 들어왔다
  check('RS23 a tab that wakes up late does not log out the person who came in through another tab', order.length === 0, order);
  let slept = 0; const real = F.runTransaction; F.runTransaction = async () => { slept++; }; st.auth = { currentUser: { uid: 'U1', getIdToken: async () => { throw Object.assign(new Error('x'), { code: 'auth/network-request-failed' }); } } }; const why = await go(box({ stars: { 'shape.hard': 3 } })).then(() => 'ok', (e) => e.code); F.runTransaction = real; st.auth = { currentUser: { uid: 'U1' } };
  check('RS24 with an old login and no internet the save fails at once instead of waiting for ever', why === 'auth/network-request-failed' && slept === 0, { why, slept }); delete globalThis.localStorage;
  Object.assign(st, { user: { id: 'boss', admin: true } }); docs.set('users/U1', { nickLower: 'kid', loginId: 'kid01' }); await st.deleteMember('U1'); check('RS20 deleting a member deletes the room as well', !docs.has('rooms/U1') && log.includes('del activity/U1'));
}
console.log(bad ? `FAIL room-save: ${bad}` : 'PASS room-save: 내 방을 계정에, 어느 기기에서나 같은 방');
process.exit(bad ? 1 : 0);
