// 내 방을 계정에 저장하는 시험 (2026-12-25, src/room-save.js): 합치는 법, 보안 규칙, 온라인 저장소. 화면은 who.mjs 의 '다른 기기'가 본다
// 사용: node test/room-save.mjs   (run.mjs 에서도 부른다)
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bareRoom, cleanRoom, mixRooms, putRoom, roomHere, sameRoom } from '../src/room-save.js';
import { jerseyAt, loadJersey, saveJersey } from '../src/jersey.js';
import { MAGNETS, fillRoom, joinAsk, joinLater, layout, loadRoom, saveFlag, saveMagnet, savePut, syncRoom, unseen } from '../src/room-items.js';
import { applyProgress, loadProgress, loadLocker, saveLocker } from '../src/progress.js';
import { loadStars, saveStars } from '../src/stars.js';
import { loadDaily } from '../src/daily.js';
import { addTouches, growList, guestTouches, loadTouches, logScore, memberTouches } from '../src/comeback.js';
import { addActivity, cleanActivity, dayKey } from '../src/activity.js';
import { goalOf, loadLog, logActivity, setGoal, weekKeys, weekSummary } from '../src/practice.js';
import { fillFromAccount } from '../src/from-account.js';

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
  check('RS4 things from the other device are not announced as new; the ones not looked at yet still are', unseen(a).join() === 'star,speed' && !unseen(b).includes('speed') && unseen(b).includes('react'), { a: unseen(a), b: unseen(b) });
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
{ // 놓은 자리와 글자 자석 (2026-12-29): 나중에 꾸민 기기의 방이 두 기기에
  const a = box(), b = box(), own = (id) => ['speed', 'star'].includes(id); savePut('speed', 700, 860, layout(own, {}), a); saveFlag('a', 'GO!', a); meet(a, b); const same1 = JSON.stringify(loadRoom(b).put) === JSON.stringify(loadRoom(a).put);
  savePut('speed', 1200, 203, layout(own, loadRoom(b).put), b); savePut('star', null, 0, layout(own, loadRoom(b).put), b); saveMagnet('l-48-red-1', 0.3, 0.9, b); saveMagnet('bear', null, 0, b); saveFlag('a', '별 50개', b); meet(a, b); const r = loadRoom(a);
  check('RS25 where things stand, the letters on the frame and the words on the flags follow to the other device, the one decorated last; put away stays away', same1 && r.put.star.join() === '0,0' && r.put.speed[0] > 0.7 && r.mag['l-48-red-1'].join() === '0.3,0.9' && r.mag.bear.join() === '0,0' && r.flag.a === '별 50개' && r.flag.b === '' && sameRoom(roomHere(a), roomHere(b)), r);
  const plain = cleanRoom({ put: { speed: [0.2, 0.2] } }), odd = cleanRoom({ putAt: 5, put: { speed: [0.2, 9], star: [0.1, 0.1], 'BAD ID': [0, 0] } }); check('RS26 a room nobody decorated carries no places, and odd places are dropped', !('put' in plain) && Object.keys(odd.put).join() === 'star', { plain, odd });
}
{ // 보호자 주간 창: 어느 기기에서나 같은 한 주
  const T = Date.now(), DAY = 864e5, today = dayKey(T); let act = cleanActivity(null, 'U'), saved = null;
  /** 이 기기에서 하나 하고, 점수가 있으면 랭킹 기록도 (main.js noteActivity 와 recordPlay) */
  const play = (s, a, raw = 0, at = T) => { const key = 'quick.normal.60', shown = raw * 2; if (raw) logScore(key, shown, s, at); logActivity({ play: true, sec: 60, ...a, score: raw ? { key, shown } : null }, s, at); if (raw && s !== guest) act = addActivity(act, { key: 'v2_quick@60', score: raw, sec: 60, mode: 'quick' }, at); };
  /** 계정과 맞춘다 (main.js syncMyRoom 과 noteAccount) */
  const open = (s) => { saved = mixRooms(cleanRoom(JSON.parse(JSON.stringify(saved))), roomHere(s)); putRoom(saved, s); fillFromAccount(act, null, s, T); };
  /** 창에 보이는 것: 이번 주 요약, 지난주의 숫자 (지난주에 고른 목표는 안 보인다), 지난주보다 늘어난 게임 */
  const sheet = (s) => JSON.stringify([weekSummary(loadLog(s), T), growList(true, s, T), { ...weekSummary(loadLog(s), T, 1), goal: 0, goalMet: 0, bonus: 0 }]), same = (...s) => new Set(s.map((x) => sheet(x))).size === 1;
  const pad = box(), phone = box(), late = box(); let guest = pad;
  play(pad, { sec: 300, stars: 2, touches: 60 }, 20); play(pad, { sec: 200, stars: 1, touches: 30 }, 22, T - 7 * DAY); // 손님으로
  guest = null; open(pad); play(pad, { sec: 420, stars: 1, touches: 90 }, 45); logActivity({ course: true, train: { id: 'speed', plus: 4 } }, pad, T); logActivity({ sec: 60 }, pad, T); // 가입하고: 한 판, 코스 완주, 화면 없는 드릴
  open(pad); open(phone); const first = same(pad, phone); play(phone, { sec: 100, stars: 3, touches: 25 }, 50); logActivity({ plan: true }, phone, T); setGoal(4, phone, T); for (const s of [phone, pad, late, phone]) open(s); const w = weekSummary(loadLog(late), T), back = weekSummary(loadLog(late), T, 1);
  check('WK1 the parent week sheet is the same on every device: practice made as a guest, on the tablet and on the phone all add up, nothing twice', first && same(pad, phone, late) && w.min === Math.round(880 / 60) && w.plays === 3 && w.stars === 6 && w.courses === 1 && w.plans === 1 && w.touches === 175 && w.train.speed === 4 && back.stars === 1 && back.min === 3, { first, pad: sheet(pad), phone: sheet(phone), late: sheet(late) });
  check('WK14 a day practised as a guest counts as a practice day on the other devices too', [pad, phone, late].every((s) => loadDaily(s, T).days.join() === [dayKey(T - 7 * DAY), today].join()), [pad, phone, late].map((s) => loadDaily(s, T).days));
  check('WK2 the weekly goal chosen on one device is the goal on the others', [pad, phone, late].every((s) => goalOf(loadLog(s), T) === 4));
  for (const s of [pad, phone, late]) open(s); const before = [pad, phone, late].map((s) => sheet(s) + JSON.stringify(roomHere(s))); for (const s of [late, pad, phone, pad, late]) open(s); check('WK3 opening the devices again and again, in any order, changes nothing', before.join() === [pad, phone, late].map((s) => sheet(s) + JSON.stringify(roomHere(s))).join() && !putRoom(saved, pad));
  // 둘이 동시에, 인터넷이 끊긴 채로
  for (let i = 0; i < 3; i++) { play(pad, { stars: 1 }, 60); logActivity({ sec: 30, play: true, touches: 7 }, phone, T); } open(phone); open(pad); open(phone); open(late);
  check('WK4 both devices in use at the same time, one of them without internet: everything is counted once the two have met', same(pad, phone, late) && weekSummary(loadLog(late), T).min === Math.round((880 + 180 + 90) / 60) && weekSummary(loadLog(late), T).plays === 9 && weekSummary(loadLog(late), T).touches === 196, { pad: sheet(pad), late: sheet(late) });
  for (let i = 0; i < 12; i++) play(pad, {}, 70); open(pad); open(late); open(phone); check('WK5 "better than last week" is the same on the other devices, also after more games than the account remembers one by one', same(pad, phone, late) && JSON.parse(sheet(late))[1][0]?.plus > 0 && act.recent['v2_quick@60'].length === 10, { pad: sheet(pad), late: sheet(late) });
  // 칸을 나누기 전(2026-12-25)의 날: 시간은 계정에도 있고 다른 기기에도 옮겨져 있다. 별과 터치는 한 기기에만
  const [mon] = weekKeys(T), oldAct = cleanActivity({ days: { [mon]: { n: 3, s: 700 } } }, 'V'), a = box({ week: { days: { [mon]: { sec: 700, plays: 3, courses: 1, stars: 5, plans: 0, touches: 141, train: { wide: 2 } } } } }), b = box({ week: { days: { [mon]: { sec: 700, plays: 3, courses: 0, stars: 0, plans: 0, train: {} } } } }), c = box(); let room = null;
  for (const s of [a, b, c, a, b]) { room = mixRooms(cleanRoom(room), roomHere(s)); putRoom(room, s); fillFromAccount(oldAct, null, s, T); } const olds = [a, b, c].map((s) => weekSummary(loadLog(s), T));
  check('WK6 days from before this change come along too: the same minutes are not added up twice, stars and touches come from the device that had them', new Set(olds.map((x) => JSON.stringify(x))).size === 1 && olds[2].min === 12 && olds[2].stars === 5 && olds[2].touches === 141 && olds[2].train.wide === 2, olds);
  // 목표를 아직 모르는 기기가 다음 주에 먼저 연습해도, 고른 목표가 이어진다
  const mom = box(), kid = box(), next = T + 7 * DAY; let r2 = null; const meet = (s) => { r2 = mixRooms(cleanRoom(r2), roomHere(s)); putRoom(r2, s); }; logActivity({ sec: 60 }, kid, T); meet(kid); setGoal(4, mom, T); meet(mom); logActivity({ sec: 700 }, kid, next); meet(kid); logActivity({ sec: 700 }, kid, next); meet(kid); meet(mom);
  const auto = box({ week: { days: {}, goals: { [weekKeys(T)[0]]: 2, [weekKeys(next)[0]]: 2 } } }); meet(auto); const goals = [mom, kid, auto].map((s) => [goalOf(loadLog(s), T), goalOf(loadLog(s), next), goalOf(loadLog(s), T, 1)].join('')); const older = box({ week: { days: {}, goal: 3, goals: { [weekKeys(T, 1)[0]]: 3, [weekKeys(T)[0]]: 3, [weekKeys(next)[0]]: 3 } } }); meet(older); goals.push([goalOf(loadLog(older), T), goalOf(loadLog(older), next), goalOf(loadLog(older), T, 1)].join('')); setGoal(3, kid, next); meet(kid); meet(mom); goals.push([goalOf(loadLog(mom), T), goalOf(loadLog(mom), next)].join(''));
  const bare = box({ week: { days: {}, goal: 5 } }), other = box(); let r6 = null; for (const s of [bare, other, bare]) { r6 = mixRooms(cleanRoom(r6), roomHere(s)); putRoom(r6, s); } goals.push([goalOf(loadLog(bare), T), goalOf(loadLog(other), T), goalOf({ days: {} }, T)].join('')); // 고른 주가 안 적힌 것
  check('WK8 a goal lasts until the next one is chosen, also on a device that practised before it heard of it; an earlier week keeps its own', goals.join() === '442,442,442,443,43,552', goals);
  // 부모가 새 아이디로 목표만 골라 둔 방은 빈 방: 아이가 손님으로 모은 것을 이어받는다 (main.js takeGuest)
  const only = box(); setGoal(4, only, T); const made1 = box(); logActivity({ sec: 60, play: true }, made1, T); check('WK9 a room with only a weekly goal still counts as empty, one with practice does not', bareRoom(cleanRoom(null)) && bareRoom(roomHere(only)) && !bareRoom(roomHere(made1)) && !bareRoom(roomHere(box({ stars: { 'quick.normal': 1 } }))));
  // 두 기기에서 서로 모른 채 한 코스: 선수 카드에도 모두
  const c1 = box(), c2 = box(); let r3 = null; const pair = (s) => { r3 = mixRooms(cleanRoom(r3), roomHere(s)); putRoom(r3, s); fillFromAccount(cleanActivity(null, 'P'), null, s, T); }; for (const [s, plus] of [[c1, 4], [c2, 3]]) { applyProgress({ courseDone: 'speed', courseStars: plus, ability: 'speed' }, { totalStars: 0 }, s); logActivity({ course: true, train: { id: 'speed', plus } }, s, T); } for (const s of [c1, c2, c1]) pair(s);
  check('WK10 courses finished on two devices that had not met add up on the player card as well', [c1, c2].every((s) => loadProgress(s).courseRuns === 2 && loadProgress(s).train.speed === 7), [c1, c2].map((s) => loadProgress(s)));
  // 옛 화면이 며칠 열려 있던 기기: 그 시간은 계정에서 채운 다른 기기의 것까지라 더하지 않는다. 별은 그 기기에만 있던 것
  const D = new Date(2027, 0, 5, 12).getTime(), dk = dayKey(D), tab = box({ week: { days: { [dk]: { sec: 900, plays: 3, courses: 0, stars: 2, plans: 0, touches: 9, train: {} } } } }), fine = box(); logActivity({ sec: 600, play: true, stars: 1 }, fine, D); const act4 = cleanActivity({ days: { [dk]: { n: 3, s: 900 } } }, 'T'); let r4 = null; for (const s of [fine, tab, fine]) { r4 = mixRooms(cleanRoom(r4), roomHere(s)); putRoom(r4, s); fillFromAccount(act4, null, s, D); }
  check('WK11 a page left open from before the change does not make the minutes count twice', [fine, tab].every((s) => loadLog(s).days[dk].sec === 900 && loadLog(s).days[dk].stars === 3), [fine, tab].map((s) => loadLog(s).days[dk]));
  // 나누기 전에 열 판 넘게 한 게임의 평균: 계정에는 최근 열 판뿐이라, 그 기기의 것을 나눈다
  const g1 = box(), g2 = box(), wk0 = new Date(2026, 11, 24, 12).getTime(), wk1 = wk0 + 7 * DAY; let act5 = cleanActivity(null, 'G'), r5 = null; g1.setItem('puck-trainer.week.v1', JSON.stringify({ days: { [dayKey(wk0)]: { sec: 1200, plays: 20, courses: 0, stars: 0, plans: 0, train: {} } } }));
  for (let i = 0; i < 20; i++) { const raw = i < 10 ? 20 : 30; logScore('quick.normal.60', raw * 2, g1, wk0); act5 = addActivity(act5, { key: 'v2_quick@60', score: raw, sec: 60, mode: 'quick' }, wk0); } const meet5 = (s) => { r5 = mixRooms(cleanRoom(r5), roomHere(s)); putRoom(r5, s); fillFromAccount(act5, null, s, wk1); }; meet5(g1);
  for (let i = 0; i < 4; i++) { logScore('quick.normal.60', 70, g1, wk1); logActivity({ sec: 60, play: true, score: { key: 'quick.normal.60', shown: 70 } }, g1, wk1); act5 = addActivity(act5, { key: 'v2_quick@60', score: 35, sec: 60, mode: 'quick' }, wk1); } for (const s of [g1, g2, g1]) meet5(s);
  check('WK12 the average of a week before the change is the same on the other device, also with more than ten games', JSON.stringify(growList(true, g1, wk1)) === JSON.stringify(growList(true, g2, wk1)) && growList(true, g2, wk1)[0]?.from === 50, [g1, g2].map((s) => growList(true, s, wk1)));
  // 하다 멈춘 판: 계정의 판 수에는 있지만 '오늘 게임'에는 넣지 않는다. 기기들의 것이 늦게 와도
  const h1 = box(), h2 = box(); logActivity({ sec: 60, play: true }, h1, T); logActivity({ sec: 20 }, h1, T); const act6 = cleanActivity({ days: { [today]: { n: 2, s: 80 } } }, 'H'); fillFromAccount(act6, null, h2, T); const soon = loadLog(h2).days[today].plays; putRoom(roomHere(h1), h2); check('WK13 games stopped half way are not counted as games on the other device once the room has come', soon === 2 && loadLog(h2).days[today].plays === 1 && loadLog(h2).days[today].sec === 80, { soon, now: loadLog(h2).days[today] });
  // 오래 쓰면: 기기가 여럿이어도 모두 합쳐 연습한 날 70일, 기기 스무 칸까지만. 이상한 값은 버린다
  const long = box(), day = (i) => T - i * DAY; for (let i = 90; i >= 0; i--) logActivity({ sec: 60 }, long, day(i)); const crowd = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`d${i + 10}`, { [dayKey(day(i))]: { sec: 60 } }]));
  const big = cleanRoom({ ...roomHere(long), made: { ...roomHere(long).made, ...crowd } }), odd = cleanRoom({ made: { d1: { [today]: { sec: 'x', stars: -3, train: { 'BAD!': 3 }, scores: { 'quick.normal.60': 'x', 'a.b': [1] } } }, 'no way': { [today]: { sec: 5 } }, d2: { nonsense: { sec: 5 } }, d3: 7 }, old: { [today]: null }, goal: { n: 9, at: 5 } });
  const oldPad = box(), newPad = box(); for (let i = 300; i > 230; i--) logActivity({ sec: 60 }, oldPad, day(i)); for (let i = 100; i >= 0; i--) logActivity({ sec: 60 }, newPad, day(i)); const union = Object.values(mixRooms(roomHere(oldPad), roomHere(newPad)).made).flatMap((d) => Object.keys(d));
  check('WK7 70 days in all and twenty devices are kept, the newest ones; odd values are dropped', new Set(union).size === 70 && union.length === 70 && Object.keys(Object.values(roomHere(long).made)[0]).length === 70 && Object.keys(big.made).length === 20 && big.made.d10 && !big.made.d39 && sameRoom(big, cleanRoom(big)) && !Object.keys(odd.made).length && !Object.keys(odd.old).length && !odd.goal, { made: Object.keys(big.made), odd });
}
{ // 손님에게 가입을 권하는 한 줄
  const s = box(), got = (id) => fillRoom({ ...loadRoom(s), got: { ...loadRoom(s).got, [id]: '2026-12-25' } }, s); got('first'); const a = joinAsk(s); joinLater(s); const b = joinAsk(s); got('star'); const c = joinAsk(s); joinLater(s); got('cup'); const d = joinAsk(s);
  check('JN1 a guest is invited to sign up after decorating; "Later" waits for the next new thing, and after the second "Later" it is never asked again', a && !b && c && !d, { a, b, c, d });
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
  const s = box({ stars: { 'quick.normal': 3 }, progress: { comboBest: 22, badges: { first: '2026-12-20' } }, room: { got: { first: '' }, seen: {}, mag: Object.fromEntries(MAGNETS.map((m) => [m.id, [0.5, 0.5]])), magAt: 5, put: { first: [0.4, 0.5] }, putAt: 6, flag: { a: '가나다라마바사아자차', b: '', at: 7 } }, touch: { n: 4, base: 4 } }), doc = (more = {}) => ({ ...roomHere(s), uid: 'U1', updatedAt: Date.now(), ...more });
  logActivity({ sec: 300, play: true, stars: 2, train: { id: 'speed', plus: 3 }, score: { key: 'quick.normal.60', shown: 40 } }, s); setGoal(5, s); const plain = may('create', 'U1', 'U1', doc()) && Object.values(doc().made)[0][dayKey()].stars === 2 && doc().goal.n === 5; saveJersey({ ...RED, name: '👨‍👩‍👧‍👦번개손번개손' }, s); saveLocker({ frame: 'frame-ink' }, s); const full = may('update', 'U1', 'U1', doc());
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
