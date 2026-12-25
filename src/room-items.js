// 내 방에 놓이는 물건 열다섯 가지와 액자의 자석 (2026-12-24). 물건은 사거나 뽑지 않고, 지금까지의 진짜 기록(배지, 코스, 터치 수)으로만 생긴다.
// 이름만이 아니라 모양이 모두 다르다 (그림: docs/room-art/items.py, magnets.py). 받은 날과 자석 자리는 이 기기에, 사람마다 따로 저장한다 (mine.js). 회원은 계정에도 (room-save.js)
import { BADGES } from './progress.js';
import { COURSES } from './course.js';
import { dayKey } from './activity.js';
import { changedAt, mine } from './mine.js';

const desc = (id) => BADGES.find((b) => b.id === id).desc, course = (id) => `${COURSES.find((c) => c.id === id).name} 완주`;
/**
 * id: 그림 이름, name, how: 받는 때 한 줄, badge: 이 배지를 받으면 / of(facts): [지금, 목표] 를 채우면.
 * x, y: 방 그림(1672 x 941)에서 놓이는 바닥(hang 은 고리)의 자리, k: 1cm 가 몇 px. 크기(cm)와 바닥 자리는 room-sizes.js
 */
export const ITEMS = [
  { id: 'speed', name: '날개 번개', how: course('speed'), course: 'speed', x: 291, y: 203, k: 4.3 },
  { id: 'wide', name: '엇갈린 스틱', how: course('wide'), course: 'wide', x: 414, y: 203, k: 4.2 },
  { id: 'sense', name: '크리스털', how: course('sense'), course: 'sense', x: 532, y: 203, k: 4.7 },
  { id: 'react', name: '골 램프', how: course('react'), course: 'react', x: 290, y: 319, k: 5 },
  { id: 'control', name: '황금 8자', how: course('control'), course: 'control', x: 411, y: 319, k: 4.4 },
  { id: 'goldpuck', name: '황금 퍽', how: '터치 5,000번', of: (f) => [f.touches, 5000], x: 529, y: 319, k: 4.8 },
  { id: 'star', name: '별 메달', how: desc('perfect'), badge: 'perfect', x: 313.5, y: 402, k: 3.7, hang: true },
  { id: 'flame', name: '불꽃 메달', how: desc('combo20'), badge: 'combo20', of: (f) => [f.combo, 20], x: 381.5, y: 402, k: 3.7, hang: true },
  { id: 'three', name: '세 잎 메달', how: desc('week3'), badge: 'week3', of: (f) => [f.weekDays, 3], x: 450, y: 402, k: 3.7, hang: true },
  { id: 'crown', name: '왕관 메달', how: desc('stars30'), badge: 'stars30', of: (f) => [f.stars, 30], x: 518.5, y: 402, k: 3.7, hang: true },
  { id: 'helmet', name: '헬멧', how: desc('all7'), badge: 'all7', of: (f) => [f.games, 6], x: 590, y: 518, k: 4.5, low: true },
  { id: 'first', name: '첫 퍽', how: desc('first'), badge: 'first', x: 706, y: 518, k: 4.7, low: true },
  { id: 'tape', name: '테이프 탑', how: '터치 1,000번', of: (f) => [f.touches, 1000], x: 806, y: 518, k: 4.6, low: true },
  { id: 'cup', name: '은컵', how: desc('course6'), badge: 'course6', of: (f) => [f.courses.length, COURSES.length], x: 1132, y: 518, k: 4.7, low: true },
  { id: 'jar', name: '별 유리병', how: desc('stars10'), badge: 'stars10', of: (f) => [f.stars, 10], x: 1366, y: 523, k: 5, low: true },
];
export const itemName = (id) => ITEMS.find((it) => it.id === id)?.name || '';
/** facts: { badges: {id: 날짜}, courses: [id], touches, stars, combo, weekDays, games } 로 이 물건을 받았나 */
export function has(it, f) {
  if (it.badge) return !!f.badges[it.badge];
  if (it.course) return f.courses.includes(it.course);
  const [n, goal] = it.of(f); return n >= goal;
}

/** 액자에 붙이는 자석. x, y: 액자 안의 가운데 자리(0~1), h: 액자 높이의 몇 배, r: 기울기. 오른쪽 아래 구석은 은컵이 가리므로 비워 둔다 */
export const MAGNETS = [
  { id: 'puck', name: '웃는 퍽', x: 0.062, y: 0.13, h: 0.17, r: -8 }, { id: 'flake', name: '눈꽃', x: 0.594, y: 0.115, h: 0.17, r: 6 },
  { id: 'skate', name: '스케이트', x: 0.068, y: 0.905, h: 0.155, r: -4 }, { id: 'ball', name: '주황 공', x: 0.594, y: 0.925, h: 0.115, r: 0 },
  { id: 'penguin', name: '펭귄', x: 0.692, y: 0.8, h: 0.31, r: -3 }, { id: 'bear', name: '북극곰', x: 0.846, y: 0.848, h: 0.25, r: 6 },
  { id: 'g', name: '글자 G', x: 0.782, y: 0.68, h: 0.14, r: -9 }, { id: 'o', name: '글자 O', x: 0.835, y: 0.668, h: 0.14, r: 5 }, { id: 'x', name: '느낌표', x: 0.878, y: 0.652, h: 0.14, r: 9 },
  { id: 'heart', name: '하트', x: 0.772, y: 0.93, h: 0.11, r: -9 }, { id: 'star', name: '웃는 별', x: 0.945, y: 0.655, h: 0.12, r: 10 },
];

const KEY = 'puck-trainer.room.v1';
const pack = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
/** { got: { 물건: 받은 날 ('' 은 언제인지 모름) }, seen: { 물건: 1 } (방에서 본 것), mag: { 자석: [x, y] }, magAt: 자석을 마지막으로 옮긴 때 } */
export function loadRoom(store = mine) {
  let v = null; try { v = JSON.parse(store?.getItem(KEY) || 'null'); } catch { /* 처음부터 */ }
  return { got: pack(v?.got), seen: pack(v?.seen), mag: pack(v?.mag), magAt: Number(v?.magAt) || 0, was: !!v?.got };
}
function save(v, store) { try { store?.setItem(KEY, JSON.stringify({ got: v.got, seen: v.seen, mag: v.mag, magAt: v.magAt })); } catch { /* 저장 못 해도 방은 보인다 */ } }
/** 계정에 저장된 방에서 온 것을 적는다 (room-save.js). 다른 기기에서 받은 물건은 이미 본 것이라 새로 왔다고 하지 않는다 */
export function fillRoom({ got, mag, magAt }, store = mine) { const v = loadRoom(store); for (const id of Object.keys(got)) if (!(id in v.got)) v.seen[id] = 1; save({ ...v, got, mag, magAt }, store); }
/**
 * 지금 기록으로 받은 물건을 적어 둔다. 반환: { got, fresh: 이번에 새로 받은 것 [id] }.
 * 방이 생기기 전에 이미 받은 것은 받은 날을 모르므로(배지는 앎) 비워 두고, 새로 받았다고 하지 않는다.
 * quiet: 회원의 계정에 전부터 쌓여 있던 기록을 읽었을 때도 같다 (오늘 받은 것이 아니라서 '새로 왔어요'에도 넣지 않는다)
 */
export function syncRoom(facts, store = mine, now = Date.now(), quiet = false) {
  const v = loadRoom(store), fresh = [], old = !v.was || quiet; let more = !v.was;
  for (const it of ITEMS) {
    if (it.id in v.got || !has(it, facts)) continue;
    const day = it.badge && typeof facts.badges[it.badge] === 'string' ? facts.badges[it.badge] : old ? '' : dayKey(now);
    v.got[it.id] = day; more = true; if (!old) fresh.push(it.id); if (quiet) v.seen[it.id] = 1;
  }
  if (more) save(v, store);
  return { got: v.got, fresh };
}
// 손님에게 가입을 권하는 한 줄 (2026-12-25 운영자와 정함): 먼저 마음껏 꾸미고, 유니폼이 방에 걸린 뒤에 권한다. '나중에'를 누르면, 그 뒤에 새 물건을 받았을 때 한 번만 더
const JOIN = 'puck-trainer.join-ask.v1';
const joinSaid = (store) => { try { return JSON.parse(store?.getItem(JOIN) || 'null') || { n: 0, got: 0 }; } catch { return { n: 0, got: 0 }; } }, gotCount = (store) => Object.keys(loadRoom(store).got).length;
export function joinAsk(store = mine) { const v = joinSaid(store); return !v.n || (v.n === 1 && gotCount(store) > v.got); }
export function joinLater(store = mine) { try { store?.setItem(JOIN, JSON.stringify({ n: joinSaid(store).n + 1, got: gotCount(store) })); } catch { /* 다음에 또 권할 뿐 */ } }

/** 아직 방에서 못 본 물건 (끝내기 창의 '오늘 받은 것', 방에 들어갔을 때 하나씩 나타나기) */
export const unseen = (store = mine) => { const v = loadRoom(store); return ITEMS.filter((it) => it.id in v.got && !v.seen[it.id]).map((it) => it.id); };
export function markSeen(store = mine) { const v = loadRoom(store); for (const id of Object.keys(v.got)) v.seen[id] = 1; save(v, store); }
/** 만지기만 하고 제자리에 놓은 것은 적지 않는다 */
export function saveMagnet(id, x, y, store = mine) {
  const v = loadRoom(store), to = [x, y].map((n) => Math.round(n * 1000) / 1000); if (magnetAt(MAGNETS.find((m) => m.id === id), v.mag).join() === to.join()) return;
  v.mag[id] = to; v.magAt = changedAt(v.magAt); save(v, store);
}
/** 자석의 지금 자리: 옮겼으면 그 자리, 아니면 처음 자리 */
export function magnetAt(m, mag) { const p = mag[m.id]; return Array.isArray(p) && p.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) ? p : [m.x, m.y]; }
