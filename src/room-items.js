// 내 방의 트로피와 메달 쉰다섯 가지, 놓는 법, 액자의 자석 (2026-12-24, 단계와 자유롭게 놓기는 2026-12-29). 물건은 사거나 뽑지 않고 진짜 기록으로만 생긴다.
// 이름만이 아니라 모양이 모두 다르고, 같은 줄에서는 단계가 높을수록 화려하다 (그림: docs/room-art). 받은 날, 놓은 자리, 자석은 이 기기에, 사람마다 따로 저장한다 (mine.js). 회원은 계정에도 (room-save.js)
import { BADGES, MAIN_GAMES } from './progress.js';
import { COURSES } from './course.js';
import { V1_NAME } from './v1-names.js';
import { SIZES } from './room-sizes.js';
import { LETTERS } from './room-letters.js';
import { dayKey } from './activity.js';
import { changedAt, mine } from './mine.js';

/** 방 그림의 크기. 아래의 자리는 모두 이 그림에서의 px */
export const W = 1672, H = 941;
const num = (n) => n.toLocaleString('ko'), desc = (id) => BADGES.find((b) => b.id === id).desc;
const GAMES = Object.keys(V1_NAME), stars = (f, id, level) => f.starMap?.[`${id}.${level}`] || 0, best = (f, id) => Math.max(...['easy', 'normal', 'hard'].map((l) => stars(f, id, l)));
const countGames = (f, ok) => GAMES.filter((id) => ok(id)).length;
/**
 * 줄마다 [그림 이름, 이름, 목표, 받는 때, 배지]. 배지가 있으면 그 배지를 받은 때. now(f): 지금 숫자.
 * min: 하나 더 하는 데 걸리는 시간(분) 어림. 가장 가까운 다음 목표를 고를 때만 쓴다
 */
export const LINES = [
  { id: 'touch', name: '터치', now: (f) => f.touches, min: 1 / 45, how: (n) => `터치 ${num(n)}번`, steps: [['tape', '테이프 탑', 1000], ['goldpuck', '황금 퍽', 5000], ['touch3', '월계 퍽', 20000], ['touch4', '날개 퍽', 50000], ['touch5', '제왕 퍽', 100000]] },
  { id: 'plays', name: '게임', now: (f) => f.plays, min: 1.4, how: (n) => `게임 ${n}판`, steps: [['first', '첫 퍽', 1, desc('first'), 'first'], ['plays2', '퍽 삼총사', 30], ['plays3', '퍽 피라미드', 100], ['plays4', '퍽 요새', 250], ['plays5', '퍽 왕국', 500]] },
  { id: 'cup', name: '코스 컵', now: (f) => f.courseRuns, min: 5, how: (n) => `코스 ${n}번 완주`, steps: [['cup', '은컵', COURSES.length, desc('course6'), 'course6', (f) => f.courses?.length], ['cup2', '도전 컵', 10], ['cup3', '영광 컵', 25], ['cup4', '챔피언 컵', 50], ['cup5', '전설의 컵', 100]] },
  { id: 'gear', name: '장비', now: (f) => countGames(f, (id) => stars(f, id, 'hard') === 3), min: 8, how: (n) => `어려움에서 별 3개를 받은 게임 ${n}가지`, steps: [['helmet', '헬멧', MAIN_GAMES.length, desc('all7'), 'all7', (f) => f.games], ['gear2', '하키 장갑', GAMES.length, '13가지 게임 모두 별 1개 이상', '', (f) => countGames(f, (id) => best(f, id) > 0)], ['gear3', '황금 스틱', 1], ['gear4', '얼음 스케이트', 5], ['gear5', '골리 마스크', GAMES.length]] },
  { id: 'stars', name: '모은 별', now: (f) => f.stars, min: 4, how: (n) => `별을 ${n}개 모으기`, steps: [['jar', '별 유리병', 10, desc('stars10'), 'stars10'], ['crown', '왕관 메달', 30, desc('stars30'), 'stars30'], ['star3', '별 구슬', 50], ['star4', '별 고리', 75], ['star5', '별 태양', 100]] },
  { id: 'days', name: '연습한 날', now: (f) => f.days, min: 15, how: (n) => `연습한 날 ${n}일`, steps: [['three', '세 잎 메달', 3, desc('week3'), 'week3', (f) => f.weekDays], ['days2', '새싹', 10], ['days3', '어린 나무', 20], ['days4', '금사과 나무', 40], ['days5', '황금 나무', 60]] },
  { id: 'combo', name: '콤보', now: (f) => f.combo, min: 0.7, how: (n) => `한 판에 ${n}콤보`, steps: [['flame', '불꽃 메달', 20, desc('combo20'), 'combo20'], ['combo2', '큰불꽃', 50], ['combo3', '월계 불꽃', 100], ['combo4', '불꽃 방패', 150], ['combo5', '불꽃왕', 200]] },
  { id: 'perfect', name: '별 셋', now: (f) => countGames(f, (id) => best(f, id) === 3), min: 7, how: (n) => `별 3개를 받은 게임 ${n}가지`, steps: [['star', '별 메달', 1, desc('perfect'), 'perfect'], ['perfect2', '별 동전', 3], ['perfect3', '별꽃', 6], ['perfect4', '별날개', 9], ['perfect5', '별왕관', GAMES.length]] },
  ...[['speed', '날개 번개', '쌍번개', '폭풍 번개'], ['wide', '엇갈린 스틱', '스틱 방패', '스틱 왕관'], ['sense', '크리스털', '수정 숲', '수정 행성'], ['react', '골 램프', '쌍둥이 램프', '승리 골대'], ['control', '황금 8자', '날개 8자', '무한 8자']].map(([id, a, b, c]) => {
    const { name } = COURSES.find((x) => x.id === id);
    return { id, name, course: true, now: (f) => f.train?.[id] || 0, min: 1.2, how: (n) => `${name}에서 별 ${n}개 모으기`, steps: [[id, a, 1, `${name} 완주`, '', (f) => (f.courses?.includes(id) ? 1 : 0)], [`${id}2`, b, 20], [`${id}3`, c, 60]] };
  }),
];
/** 한 줄로 편 물건 모두: { id, name, how, line, step(1~5), badge, of(f): [지금, 목표], hang: 거는 메달 } */
export const ITEMS = LINES.flatMap((l) => l.steps.map(([id, name, goal, how, badge, now], i) => ({ id, name, how: how || l.how(goal), line: l.id, step: i + 1, badge, of: (f) => [Number((now || l.now)(f)) || 0, goal], hang: !!SIZES[id]?.hang })));
const BY = new Map(ITEMS.map((it) => [it.id, it]));
export const findItem = (id) => BY.get(id) || null;
export const itemName = (id) => BY.get(id)?.name || '';
/** facts: { badges: {id: 날짜}, courses: [id], touches, plays, courseRuns, train, stars, starMap, combo, weekDays, days, games } 로 이 물건을 받았나 */
export function has(it, f) { if (it.badge) return !!f.badges[it.badge]; const [n, goal] = it.of(f); return n >= goal; }
/** 줄마다 아직 못 받은 첫 물건, 가까운 차례로: [{ it, n, goal }] */
export function goals(f, owns = (it) => has(it, f)) {
  return LINES.map((l) => { const it = ITEMS.find((x) => x.line === l.id && !owns(x)); if (!it) return null; const [n, goal] = it.of(f); return { it, n: Math.min(n, goal), goal, left: Math.max(0.1, goal - n) * (it.step === 1 && l.course ? 5 : l.min) }; })
    .filter(Boolean).sort((a, b) => a.left - b.left || b.n / b.goal - a.n / a.goal);
}

// ---------- 놓기 (2026-12-29 운영자: 원하는 자리에 내가 넣고 싶은 것을. 저녁에 정해진 칸으로: 메달 넷, 선반 셋씩 여섯, 장 위 다섯) ----------
/**
 * 정해진 자리 15칸. 골대, 바닥, 침대, 벽 아무 데나는 놓지 않는다 (2026-12-29 운영자). 한 칸에 하나.
 * k: 1cm 가 몇 px, tall: 이보다 크면 줄여서 놓는다 (선반 사이, 액자 앞). 장 위 오른쪽 끝은 큰 컵 자리
 */
const shelf = (y, k, tall) => (x) => ({ x, y, k, tall }), hook = (x) => ({ x, y: 402, hang: true });
export const SLOTS = [
  ...[313.5, 381.5, 450, 518.5].map(hook),
  ...[291, 414, 532].map(shelf(203, 4.4, 145)), ...[290, 411, 529].map(shelf(319, 4.6, 90)),
  ...[604, 740, 877, 1013, 1150].map((x) => shelf(518, 4.7, x > 1090 ? 182 : 112)(x)),
].map((s, i) => ({ ...s, i, hang: !!s.hang }));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** 칸에 앉힌 모습: { x, y, w, h, left, top, slot } */
function seat(id, s) {
  const z = SIZES[id];
  if (s.hang) { const k = Math.min(3.7, 94 / z.w), w = z.w * k, h = z.h * k; return { x: s.x, y: s.y, w, h, left: s.x - z.cx * w, top: s.y, slot: s.i }; }
  const k = Math.min(s.k, s.tall / z.h), w = z.w * k, h = z.h * k; return { x: s.x, y: s.y, w, h, left: s.x - z.cx * w, top: s.y - (1 - z.ground) * h, slot: s.i };
}
/** (x, y) 에서 가까운 차례로, 이 물건이 들어갈 수 있는 칸 (메달은 고리, 트로피는 선반과 장 위). 위로 들어 올린 손이 아래 칸에 앉지 않게 높이를 더 무겁게 본다 */
const near = (id, x, y) => SLOTS.filter((s) => s.hang === !!BY.get(id).hang).sort((a, b) => Math.hypot(a.x - x, (a.y - y) * 1.4) - Math.hypot(b.x - x, (b.y - y) * 1.4));
/** (x, y) 에 놓으려고 할 때 앉는 칸 (비었는지는 보지 않는다) */
export const place = (id, x, y) => seat(id, near(id, x, y)[0]);
/** 꾸미기 전의 방: 칸마다 그 차례에서 가장 높은 단계 하나 (낮은 단계는 서랍과 진열장에) */
const line = (id, from = 1) => ITEMS.filter((it) => it.line === id && it.step >= from).map((it) => it.id);
const HOMES = [ // [차례, 칸 번호]
  [line('speed'), 4], [line('wide'), 5], [line('sense'), 6], [line('react'), 7], [line('control'), 8], [line('touch'), 9],
  [line('perfect'), 0], [line('combo'), 1], [['three'], 2], [['crown'], 3],
  [line('gear'), 10], [line('plays'), 11], [line('days', 2), 12], [['jar', ...line('stars', 3)], 13], [line('cup'), 14],
];
const spotOk = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n) && n >= 0 && n <= 1), away = (p) => !p[0] && !p[1];
/** 손으로 꾸민 방인가: 그때부터는 아이가 놓은 그대로 두고, 새로 받은 것도 저절로 놓지 않는다 */
export const decorated = (put) => Object.values(put).some(spotOk);
/**
 * 방에 보이는 물건과 자리: { 물건: seat }. put: { 물건: [x, y] (0~1), [0, 0] 은 서랍에 넣음 }.
 * 예전 방(바닥, 골대, 벽 못에 놓았던 것)은 가까운 빈칸으로 옮겨 보이고, 칸이 모자라면 서랍에 있는 것으로 본다
 */
export function layout(owns, put) {
  const out = {}, used = new Set();
  if (!decorated(put)) { for (const [ids, i] of HOMES) { const id = ids.filter(owns).at(-1); if (id) out[id] = seat(id, SLOTS[i]); } return out; }
  const want = Object.entries(put).filter(([id, p]) => BY.has(id) && spotOk(p) && !away(p) && owns(id)).map(([id, p]) => { const list = near(id, p[0] * W, p[1] * H), s = list[0]; return { id, list, d: Math.hypot(s.x - p[0] * W, s.y - p[1] * H) }; });
  for (const { id, list } of want.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))) { const s = list.find((q) => !used.has(q.i)); if (s) { used.add(s.i); out[id] = seat(id, s); } }
  return out;
}
/** 가까운 빈칸 (there: 지금 방에 보이는 것). 빈칸이 없으면 null */
export function freeSpot(id, x, y, there) {
  const taken = new Set(Object.entries(there).filter(([o]) => o !== id).map(([, p]) => p.slot)), s = near(id, x, y).find((q) => !taken.has(q.i));
  return s ? seat(id, s) : null;
}
/** 골대의 앞모습 (방 그림 px 다각형): 고리에 건 메달이 길게 내려오면 골대 뒤로 들어간다. 방(room.js)과 자랑하기 그림(room-card.js)이 이 모양만큼 방 그림을 다시 덮는다 */
export const GOAL = [[194, 760], [194, 506], [204, 492], [215, 482], [228, 475], [242, 470], [470, 470], [483, 474], [494, 481], [503, 491], [512, 506], [512, 760]];
/** 그 칸에 있는 다른 물건 */
export const slotOwner = (slot, there, but) => Object.entries(there).find(([o, p]) => o !== but && p.slot === slot)?.[0] || null;

// ---------- 액자의 자석 ----------
/** 그림 자석. x, y: 액자 안의 처음 자리(0~1), h: 액자 높이의 몇 배, r: 기울기. 오른쪽 아래 구석은 은컵이 가리므로 비워 둔다 */
export const MAGNETS = [
  { id: 'puck', name: '웃는 퍽', x: 0.062, y: 0.13, h: 0.17, r: -8 }, { id: 'flake', name: '눈꽃', x: 0.594, y: 0.115, h: 0.17, r: 6 },
  { id: 'skate', name: '스케이트', x: 0.068, y: 0.905, h: 0.155, r: -4 }, { id: 'ball', name: '주황 공', x: 0.594, y: 0.925, h: 0.115, r: 0 },
  { id: 'penguin', name: '펭귄', x: 0.692, y: 0.8, h: 0.31, r: -3 }, { id: 'bear', name: '북극곰', x: 0.846, y: 0.848, h: 0.25, r: 6 },
  { id: 'g', name: '글자 G', x: 0.782, y: 0.68, h: 0.14, r: -9 }, { id: 'o', name: '글자 O', x: 0.835, y: 0.668, h: 0.14, r: 5 }, { id: 'x', name: '느낌표', x: 0.878, y: 0.652, h: 0.14, r: 9 },
  { id: 'heart', name: '하트', x: 0.772, y: 0.93, h: 0.11, r: -9 }, { id: 'star', name: '웃는 별', x: 0.945, y: 0.655, h: 0.12, r: 10 },
];
/** 액자의 크기 (방 그림 px). 글자 자석의 높이는 액자의 몇 배, 액자에 붙일 수 있는 글자 수 */
export const FRAME = { x: 622, y: 133, w: 495, h: 325 }, LETTER_H = 0.165, LETTER_MAX = 40;
/** 자석의 지금 자리: 옮겼으면 그 자리, 아니면 처음 자리. 서랍에 넣었으면 null */
export function magnetAt(m, mag) { const p = mag[m.id]; return spotOk(p) ? (away(p) ? null : p) : [m.x, m.y]; }
/** 글자 자석의 이름: l-<글자 번호>-<색>-<몇 번째>. 같은 글자를 여러 번 쓸 수 있다 */
export function letterOf(id) { const m = /^l-([0-9a-f]{2,5})-([a-z]+)-(\d{1,3})$/.exec(id); if (!m) return null; const ch = String.fromCodePoint(parseInt(m[1], 16)); return LETTERS.has(ch) && LETTERS.colors.includes(m[2]) ? { ch, color: m[2], n: Number(m[3]) } : null; }
/** 액자에 붙은 글자 [{ id, ch, color, at: [x, y] }], 붙인 차례로 */
export const letters = (mag) => Object.entries(mag).flatMap(([id, at]) => { const l = letterOf(id); return l && spotOk(at) && !away(at) ? [{ id, at, ...l }] : []; }).sort((a, b) => a.n - b.n);
/** 다음 글자를 붙일 자리: 마지막 글자의 오른쪽 (첫 글자는 아래 왼쪽). 그림 자석은 건너뛰고, 칸이 모자라면 윗줄 처음으로 */
export function nextLetterAt(mag, ch) {
  const last = letters(mag).at(-1), per = (LETTER_H * FRAME.h * (LETTERS.cell[0] / LETTERS.cell[1])) / FRAME.w, half = (LETTERS.wide(ch) * per) / 2, round = (v) => Math.round(v * 1000) / 1000;
  const pics = MAGNETS.flatMap((m) => { const p = magnetAt(m, mag), s = SIZES[`mag-${m.id}`]; return p ? [{ x: p[0], y: p[1], w: (m.h * FRAME.h * (s.w / s.h)) / FRAME.w / 2, h: m.h / 2 }] : []; });
  let x = last ? last.at[0] + (LETTERS.wide(last.ch) * per) / 2 + 0.006 : 0.035, y = last ? last.at[1] : 0.9; // x: 글자의 왼쪽 끝
  for (let i = 0; i < 40; i++) {
    const hit = pics.find((p) => Math.abs(p.y - y) < p.h * 0.8 + 0.05 && x < p.x + p.w * 0.5 && x + half * 2 > p.x - p.w * 0.5);
    if (!hit && x + half * 2 <= 0.985) return [round(x + half), round(y)];
    if (hit) x = hit.x + hit.w * 0.5 + 0.002; if (x + half * 2 > 0.985) { x = 0.035; y = y - 0.17 > 0.08 ? y - 0.17 : 0.9; }
  }
  return [round(0.035 + half), 0.9];
}

// ---------- 저장 ----------
const KEY = 'puck-trainer.room.v1', SET = 2; // SET: 물건 목록의 판. 목록이 늘면 올린다 (전부터 쌓인 기록으로 받는 것을 오늘 새로 왔다고 하지 않게)
const pack = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
/** { got: { 물건: 받은 날 ('' 은 언제인지 모름) }, seen: { 물건: 1 } (방에서 본 것), mag: { 자석: [x, y] }, magAt, put: { 물건: [x, y] }, putAt: 마지막으로 놓은 때, flag: { a, b: 깃발에 적은 글, at } } */
export function loadRoom(store = mine) {
  let v = null; try { v = JSON.parse(store?.getItem(KEY) || 'null'); } catch { /* 처음부터 */ }
  return { got: pack(v?.got), seen: pack(v?.seen), mag: pack(v?.mag), magAt: Number(v?.magAt) || 0, put: pack(v?.put), putAt: Number(v?.putAt) || 0, flag: pack(v?.flag), set: Number(v?.set) || 1, was: !!v?.got };
}
function save(v, store) { try { store?.setItem(KEY, JSON.stringify({ got: v.got, seen: v.seen, mag: v.mag, magAt: v.magAt, put: v.put, putAt: v.putAt, flag: v.flag, set: v.set })); } catch { /* 저장 못 해도 방은 보인다 */ } }
/** 계정에 저장된 방에서 온 것을 적는다 (room-save.js). 다른 기기에서 받은 물건은 이미 본 것이라 새로 왔다고 하지 않는다 */
export function fillRoom({ got, mag, magAt, put, putAt, flag }, store = mine) { const v = loadRoom(store); for (const id of Object.keys(got)) if (!(id in v.got)) v.seen[id] = 1; save({ ...v, got, mag, magAt, put: put || v.put, putAt: putAt || v.putAt, flag: flag || v.flag }, store); }
/**
 * 지금 기록으로 받은 물건을 적어 둔다. 반환: { got, fresh: 이번에 새로 받은 것 [id] }.
 * 방이 생기기 전이나 물건이 늘기 전의 기록으로 받은 것은 받은 날을 모르므로(배지는 앎) 비워 두고, 새로 받았다고 하지 않는다.
 * quiet: 회원의 계정에 전부터 쌓여 있던 기록을 읽었을 때도 같다 (오늘 받은 것이 아니라서 '새로 왔어요'에도 넣지 않는다)
 */
export function syncRoom(facts, store = mine, now = Date.now(), quiet = false) {
  const v = loadRoom(store), fresh = [], grew = v.was && v.set < SET, old = !v.was || quiet || grew; let more = !v.was || grew; v.set = SET;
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
const r3 = (n) => Math.round(clamp(n, 0, 1) * 1e4) / 1e4;
/** 자석을 옮긴다. x 가 null 이면 서랍에 (글자는 지우고, 그림 자석은 [0, 0] 으로 적어 둔다). 만지기만 하고 제자리에 놓은 것은 적지 않는다 */
export function saveMagnet(id, x, y, store = mine) {
  const v = loadRoom(store), m = MAGNETS.find((q) => q.id === id), was = m ? magnetAt(m, v.mag) : v.mag[id];
  if (x === null) { if (!was) return; if (m) v.mag[id] = [0, 0]; else delete v.mag[id]; } else { const to = [x, y].map((n) => Math.round(n * 1000) / 1000); if (was?.join() === to.join()) return; v.mag[id] = to; }
  v.magAt = changedAt(v.magAt); save(v, store);
}
/** 물건을 놓는다 (x, y: 방 그림 px, null 이면 서랍에). 처음 꾸밀 때 지금 보이는 방을 그대로 적고 시작한다. there: 지금 방에 보이는 것 (layout) */
export function savePut(id, x, y, there, store = mine) {
  const v = loadRoom(store); if (!decorated(v.put)) for (const [o, p] of Object.entries(there)) v.put[o] = [r3(p.x / W), r3(p.y / H)];
  v.put[id] = x === null ? [0, 0] : [r3(x / W), r3(y / H)]; v.putAt = changedAt(v.putAt); save(v, store);
}
/** 꾸미기를 마칠 때: 서랍에 남긴 새 물건도 이제 본 것으로 적는다 */
export function keepRest(owns, store = mine) { const v = loadRoom(store); if (!decorated(v.put)) return; let more = false; for (const it of ITEMS) if (owns(it.id) && !v.put[it.id]) { v.put[it.id] = [0, 0]; more = true; } if (more) { v.putAt = changedAt(v.putAt); save(v, store); } }
/** 꾸민 방에서 아직 놓을지 정하지 않은 새 물건 */
export const waiting = (owns, put) => (decorated(put) ? ITEMS.filter((it) => owns(it.id) && !put[it.id]).map((it) => it.id) : []);
/** 되돌리기, 처음처럼: 자석과 놓은 자리를 통째로 바꾼다 */
export function setDecor({ mag, put }, store = mine) { const v = loadRoom(store); if (mag) { v.mag = mag; v.magAt = changedAt(v.magAt); } if (put) { v.put = put; v.putAt = changedAt(v.putAt); } save(v, store); }
/** 깃발에 적은 글: 한글 열네 자나 영어 스물네 자쯤까지 (더 길면 멀리서 읽을 수 없다) */
export function cleanFlag(v) { let n = 0; return [...String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trimStart()].filter((ch) => (n += ch > '\u2e80' || (ch >= '\u1100' && ch < '\u1200') ? 1 : 0.6) <= 14.6).join('').slice(0, 24).trimEnd(); }
export function saveFlag(id, text, store = mine) { const v = loadRoom(store); v.flag = { a: '', b: '', ...v.flag, [id]: cleanFlag(text), at: changedAt(v.flag.at) }; save(v, store); }
