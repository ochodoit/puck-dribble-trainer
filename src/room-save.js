// 내 방을 계정에 저장 (2026-12-25 운영자 결정): 어느 기기에서 로그인해도 같은 방이 보이게. 계정마다 문서 하나(rooms/{계정}), 본인만 읽고 쓴다 (firestore.rules 17)
// 담는 것: 유니폼, 자석 자리, 받은 물건과 날짜, 별, 배지와 코스, 카드 꾸미기, 가입하기 전에 손님으로 한 터치. 점수와 연습한 날은 이미 계정에 있다 (from-account.js)
// 합치는 법: 모은 것은 두 쪽을 합쳐 줄지 않게, 꾸민 것(유니폼, 자석, 카드)은 나중에 바꾼 쪽으로. 그래서 몇 번을 맞춰도, 어느 기기가 먼저여도 같은 방이 된다
import { cleanJersey, jerseyAt, loadJersey, saveJersey } from './jersey.js';
import { fillRoom, loadRoom } from './room-items.js';
import { fillProgress, loadProgress, lockerChoice, saveLocker } from './progress.js';
import { fillGuestTouches, guestTouches } from './comeback.js';
import { loadStars, totalStars } from './stars.js';
import { loadDaily } from './daily.js';
import { mine } from './mine.js';

const ID = /^[a-z0-9-]{1,24}$/, STAR = /^[a-z0-9]{2,16}\.(easy|normal|hard)$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
const map = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0), is = (re, v) => typeof v === 'string' && re.test(v);
/** 모양이 맞는 칸만, 이름 차례로 (같은 방이면 늘 같은 글자가 되게). 모르는 이름도 남긴다: 새 물건이 생긴 뒤에 옛 화면이 열려 있어도 지우지 않게 */
const pick = (v, ok, name = ID, max = 60) => Object.fromEntries(Object.entries(map(v)).filter(([k, x]) => name.test(k) && ok(x)).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, max));
const list = (v) => [...new Set(Array.isArray(v) ? v.filter((x) => is(ID, x)) : [])].sort().slice(0, 40);
const spot = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n) && n >= 0 && n <= 1);

/** 저장된 값을 믿지 않고 모양을 맞춘다. 없으면 빈 방 */
export function cleanRoom(v) {
  const r = map(v), p = map(r.progress), j = map(r.jersey), l = map(r.locker);
  return {
    mag: pick(r.mag, spot), magAt: num(r.magAt), got: pick(r.got, (d) => d === '' || is(DAY, d)), stars: pick(r.stars, (n) => [1, 2, 3].includes(n), STAR, 120),
    progress: { badges: pick(p.badges, (d) => d === true || is(DAY, d)), comboBest: num(p.comboBest), any3: p.any3 === true, courses: list(p.courses), courseRuns: num(p.courseRuns), games: list(p.games), train: pick(p.train, (n) => num(n) > 0) },
    guest: num(r.guest),
    ...(num(l.at) ? { locker: { ...Object.fromEntries(['frame', 'tape', 'rim', 'patch'].map((k) => [k, is(ID, l[k]) ? l[k] : null])), at: num(l.at) } } : null),
    ...(num(j.at) ? { jersey: { ...cleanJersey(j), at: num(j.at) } } : null),
  };
}
export const sameRoom = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const both = (a, b, f) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = k in o ? f(o[k], v) : v; return o; };
/** 받은 날은 먼저 받은 날로. 모르는 날('' 이나 true)보다 아는 날 */
const early = (a, b) => { const days = [a, b].filter((d) => is(DAY, d)).sort(); return days.length ? days[0] : a; };
/** 두 방을 하나로. 꾸민 때가 같으면 앞의 것 */
export function mixRooms(a, b) {
  const p = a.progress, q = b.progress, later = (k) => ((b[k]?.at || 0) > (a[k]?.at || 0) ? b[k] : a[k]), put = b.magAt > a.magAt ? b : a;
  return cleanRoom({
    mag: put.mag, magAt: put.magAt, got: both(a.got, b.got, early), stars: both(a.stars, b.stars, Math.max), guest: Math.max(a.guest, b.guest), locker: later('locker'), jersey: later('jersey'),
    progress: { badges: both(p.badges, q.badges, early), comboBest: Math.max(p.comboBest, q.comboBest), any3: p.any3 || q.any3, courses: [...p.courses, ...q.courses], courseRuns: Math.max(p.courseRuns, q.courseRuns), games: [...p.games, ...q.games], train: both(p.train, q.train, Math.max) },
  });
}

/** 이 기기에 있는 이 사람의 방. 유니폼은 계정에 저장한다고 알린 뒤에 만들었거나 '저장하기'를 누른 것만 들어간다 (jersey.js jerseyAt) */
export function roomHere(store = mine) {
  const r = loadRoom(store), j = loadJersey(store);
  return cleanRoom({ mag: r.mag, magAt: r.magAt || (Object.keys(r.mag).length ? 1 : 0), got: r.got, stars: loadStars(store), progress: loadProgress(store), guest: guestTouches(store), locker: lockerChoice(store), jersey: j && { ...j, at: jerseyAt(store) } });
}
/** 맞춘 방을 이 기기에 적는다 (맞추는 사이에 이 기기에서 바꾼 것도 합쳐서). 새로 온 것이 있으면 true */
export function putRoom(room, store = mine) {
  const was = roomHere(store), next = mixRooms(room, was); if (jerseyAt(store) === 0) delete next.jersey; // '이 기기에만'을 고른 유니폼은 그대로 둔다
  if (sameRoom(was, next)) return false;
  const put = (key, v) => { try { store.setItem(`puck-trainer.${key}.v1`, JSON.stringify(v)); } catch { /* 저장을 막은 브라우저 */ } };
  if (next.jersey && !sameRoom(next.jersey, was.jersey)) saveJersey(next.jersey, store, next.jersey.at);
  if (next.locker && !sameRoom(next.locker, was.locker)) saveLocker(next.locker, store, next.locker.at);
  fillRoom(next, store); put('stars', { ...loadStars(store), ...next.stars }); fillGuestTouches(next.guest, store);
  const p = { ...loadProgress(store), ...next.progress }, stars = loadStars(store); put('progress', p);
  fillProgress(p, { totalStars: totalStars(stars), days: loadDaily(store).days.length }, store); // 합쳐서 새로 채워진 배지와 레벨 (전에 한 것이라 축하하지 않는다)
  return true;
}
