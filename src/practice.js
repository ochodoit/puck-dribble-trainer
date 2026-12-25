// 오늘의 연습, 이번 주 도장판과 목표 횟수, 쉬는 화면, 부모 주간 한 장 (2026-12-19, docs/player-journey-2026-12-19.md 5절)
// 원칙: 짧은 코스를 이어서 연습 한 번을 만든다. 15분마다 쉰다. 주 단위 목표만 두고 끊긴 날로 벌주지 않는다.
// 아이에게 알림을 직접 보내지 않는다 (알림은 보호자 기기의 달력 파일만, hub.js practiceIcs). 이 기기에, 사람마다 따로 저장하고 (mine.js), 회원은 계정에도 (room-save.js): 보호자 주간 창이 어느 기기에서나 같게
import { dayKey } from './activity.js';
import { changedAt, mine } from './mine.js';

/** 연습에 넣는 코스 순서. 시야 코스는 빼기로 해서 넣지 않는다 (2026-12-18 결정) */
export const PLAN_COURSES = ['speed', 'wide', 'control', 'react', 'sense'];
/** 고를 수 있는 연습 길이(분) */
export const PLAN_LENGTHS = [15, 30, 45, 60];
/** 쉬는 화면: 이만큼(분) 이어서 하면 한 번 */
export const REST_EVERY_MIN = 15;
/** 쉬는 화면 길이(초) */
export const REST_SEC = 60;
/** 이번 주 목표를 고르지 않았을 때 (주 2번). 고른 값은 기록의 goal, 주마다 그 주의 목표는 goals[월요일] */
export const WEEK_GOAL = 2;
/** 고를 수 있는 1주일 연습 횟수 */
export const GOAL_CHOICES = [1, 2, 3, 4, 5, 6, 7];
/** 이날 이만큼(분) 넘게 하면 도장 하나 (15분 연습의 실제 게임 시간이 약 12분이라 10분) */
export const STAMP_MIN = 10;
/** 코스 하나 어림 시간(초): 게임 시간 + 게임마다 시작과 안내 약 15초 */
export const courseEstSec = (playSec, games) => playSec + games * 15;

/** 화면 없이 하는 1분 드릴 (인식이 어려운 동작과 몸 쓰기는 화면 밖에서) */
export const DRILLS = [
  { id: 'warm', sec: 60, title: '몸풀기', text: '손목 돌리기 20초, 어깨 돌리기 20초, 제자리 가볍게 뛰기 20초' },
  { id: 'toe', sec: 60, title: '화면 없이 토 드래그', text: '퍽을 날 끝으로 천천히 몸 쪽으로 당기기. 왼쪽과 오른쪽 번갈아' },
  { id: 'stance', sec: 60, title: '하키 자세 버티기', text: '무릎을 굽히고 등을 펴고 30초 버티기, 두 번' },
  { id: 'cool', sec: 60, title: '정리 운동', text: '손목과 다리를 천천히 늘이기. 물 한 모금' },
];
export const findDrill = (id) => DRILLS.find((d) => d.id === id) || null;

/** 나이대로 고른 기본 연습 길이 (부모가 바꿀 수 있음, 가설) */
export function defaultMinutes(ageGroup) {
  if (ageGroup === 'U8') return 15;
  if (ageGroup === 'U10' || ageGroup === 'U12') return 30;
  if (ageGroup) return 45;
  return 15; // 나이를 모르면 짧게
}
/** 하루 권장 상한(분): 부모 화면에만 보이고 막지는 않는다 (가설, 전문가 확인 전) */
export function dayCapMin(ageGroup) {
  if (!ageGroup) return 60; // 나이를 모르면 (손님) 아이일 수 있어서 60분
  return { U8: 30, U10: 45, U12: 60 }[ageGroup] || 90;
}

/**
 * 연습 계획. minutes: 15, 30, 45, 60. weakest: 가장 약한 능력 id (그 코스부터). est(id) = 코스 어림 초.
 * 반환: [{ type: 'drill', id }, { type: 'course', id }, ...]. 코스 셋마다 화면 없는 드릴, 끝에 정리 운동.
 * 쉬는 화면은 계획에 넣지 않고 시간으로 끼운다 (needRest)
 */
export function planFor(minutes, weakest = null, est = () => 270) {
  const budget = minutes * 60;
  const start = Math.max(0, PLAN_COURSES.indexOf(weakest));
  const order = PLAN_COURSES.map((_, i) => PLAN_COURSES[(start + i) % PLAN_COURSES.length]);
  const steps = [{ type: 'drill', id: 'warm' }];
  let t = 60 + 60, n = 0; // 몸풀기 + 정리 운동
  for (;;) {
    const id = order[n % order.length];
    const add = est(id) + (n > 0 && n % 3 === 0 ? 60 : 0);
    const rests = Math.floor((t + add) / (REST_EVERY_MIN * 60)) * REST_SEC;
    if (n > 0 && t + add + rests > budget + 90) break;
    if (n > 0 && n % 3 === 0) steps.push({ type: 'drill', id: n % 6 === 3 ? 'toe' : 'stance' });
    steps.push({ type: 'course', id });
    t += add; n++;
  }
  steps.push({ type: 'drill', id: 'cool' });
  return steps;
}
/** 계획 어림 시간(분) */
export function planMinutes(steps, est = () => 270) {
  const s = steps.reduce((a, st) => a + (st.type === 'course' ? est(st.id) : findDrill(st.id)?.sec || 60), 0);
  return Math.round((s + Math.floor(s / (REST_EVERY_MIN * 60)) * REST_SEC) / 60);
}
export const planCourses = (steps) => steps.filter((s) => s.type === 'course').length;

// ---------- 쉬는 화면 (과훈련 막기) ----------
/** 이어서 한 시간 시계. 10분 넘게 쉬었으면 새로 센다 */
export const GAP_RESET_MS = 10 * 60 * 1000;
export function newClock(now = Date.now()) { return { since: now, lastRest: now, lastActive: now, skips: 1 }; }
/** 게임을 시작하려 할 때: 쉬어야 하나 */
export function needRest(clock, now = Date.now()) {
  if (!clock) return false;
  return now - clock.lastRest >= REST_EVERY_MIN * 60 * 1000;
}
/** 활동이 있을 때 시계를 앞으로 (오래 쉬었으면 새로) */
export function touchClock(clock, now = Date.now()) {
  if (!clock || now - clock.lastActive > GAP_RESET_MS) return newClock(now);
  clock.lastActive = now; return clock;
}
/** 쉬기를 마쳤거나 건너뛰었을 때 */
export function restDone(clock, now = Date.now(), skipped = false) {
  clock.lastRest = now; clock.lastActive = now;
  if (skipped) clock.skips = Math.max(0, clock.skips - 1);
  return clock;
}

// ---------- 날마다 기록 (도장판, 부모 주간 한 장) ----------
const KEY = 'puck-trainer.week.v1', DAYS = 70, COUNTS = ['sec', 'plays', 'courses', 'stars', 'plans', 'touches'];
const plus = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const named = (v, f) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k]) => /^[a-z0-9.]{2,32}$/.test(k)).map(([k, x]) => [k, f(x)]).filter(([, x]) => x).sort(([a], [b]) => (a < b ? -1 : 1)));
/** 하루 한 장: 시간(초), 끝까지 한 판, 코스, 새로 받은 별, 오늘의 연습, 터치, train: { 능력: 훈련 포인트 }, scores: { 게임(comeback.js growKey): [판 수, 점수 합] }. 저장된 값을 믿지 않고 모양을 맞춘다 */
export const cleanDay = (v) => ({ ...Object.fromEntries(COUNTS.map((k) => [k, Math.round(plus(v?.[k]))])), train: named(v?.train, (n) => Math.round(plus(n))), scores: named(v?.scores, (s) => (Array.isArray(s) && plus(s[0]) && plus(s[1]) ? [Math.round(s[0]), s[1]] : 0)) });
export const hasDay = (d) => COUNTS.some((k) => d[k] > 0) || Object.keys(d.train).length > 0;
function joinDays(a, b, add) {
  const x = cleanDay(a), y = cleanDay(b), n = (p, q) => (add ? p + q : Math.max(p, q));
  for (const k of COUNTS) x[k] = n(x[k], y[k]);
  for (const [k, v] of Object.entries(y.train)) x.train[k] = n(x.train[k] || 0, v);
  for (const [k, v] of Object.entries(y.scores)) { const u = x.scores[k] || [0, 0]; x.scores[k] = add ? [u[0] + v[0], u[1] + v[1]] : v[0] > u[0] || (v[0] === u[0] && v[1] > u[1]) ? v : u; }
  return cleanDay(x);
}
const addDay = (a, b) => joinDays(a, b, true);
export const maxDay = (a, b) => joinDays(a, b, false);

/**
 * { days: { 'YYYY-MM-DD': 하루 한 장 } } 최근 70일. 화면은 이것만 읽는다: 이 사람이 어느 기기에서든 한 것을 모두 더한 것
 * id: 이 기기 칸의 번호(아무 글자), made: { 번호: { 날짜: 한 장 } } 기기마다 제가 한 것만. 계정에 저장해 서로 나눈다 (room-save.js).
 *   제 칸만 늘리니 어떤 차례로 합쳐도 두 번 세거나 빠지지 않고, 가입하기 전이나 인터넷 없이 한 것도 나중에 더해진다
 * old: 칸을 나누기 전(2026-12-25)의 날들. 다른 기기의 시간이 섞여 있을 수 있어서, 기기끼리 더하지 않고 큰 쪽으로
 * goal: 지금 1주일 목표, goalAt: 고른 때, goals: { 고른 주의 월요일: 목표 }. 다음에 고를 때까지 그대로 이어진다 (goalOf)
 */
export function loadLog(store = mine) {
  try { const v = JSON.parse(store?.getItem(KEY) || '{}'); return v && typeof v.days === 'object' ? v : { days: {} }; } catch { return { days: {} }; }
}
function saveLog(v, store) {
  for (const days of [v.days, v.old || {}, ...Object.values(v.made || {})]) for (const k of Object.keys(days).sort().slice(0, -DAYS)) delete days[k];
  try { store?.setItem(KEY, JSON.stringify(v)); } catch { /* 저장 못 해도 게임은 계속 */ }
}
const SPLIT = '2026-12-26'; // 칸을 나눈 다음 날. 이날부터 old 로 들어오는 날은 옛 화면이 계속 열려 있던 것: 그 시간은 계정에도 있고 다른 기기의 것까지 섞여 있어서 뺀다
/** 이 기기 칸의 번호. days 를 고치기 전에 늘 부른다 (처음 한 번 그때까지의 날들을 old 로, grow: 그날 게임마다의 점수도 comeback.js 의 것에서) */
function own(v, grow = null) {
  if (v.id) return v;
  const old = Object.fromEntries(Object.entries(v.days).map(([day, d]) => [day, day < SPLIT ? { ...d } : { ...d, sec: 0, plays: 0 }]));
  for (const [key, days] of Object.entries(grow || {})) for (const [day, s] of Object.entries(days)) if (old[day]) old[day].scores = { ...old[day].scores, [key]: s };
  return Object.assign(v, { id: `d${Math.random().toString(36).slice(2, 10)}`, made: {}, old });
}
const growOf = (store) => { try { return JSON.parse(store?.getItem('puck-trainer.grow.v1') || 'null'); } catch { return null; } };
/** days 를 다시 센다: 기기마다 한 것을 더하고 old 도. acct: 계정에 쌓인 그날의 시간과 판 수 (더 길 때만. 이 판 수에는 하다 멈춘 판도 있어서, 기기들의 것이 오면 그것으로 바꾼다). 나머지는 이미 센 것보다 줄지 않는다. 바뀌었으면 true */
function count(v, acct = {}) {
  const all = Object.values(v.made); let more = false;
  for (const day of [...new Set([v.old, acct, ...all].flatMap((x) => Object.keys(x)))].sort().slice(-DAYS)) {
    const was = cleanDay(v.days[day]), sum = all.reduce((d, m) => (m[day] ? addDay(d, m[day]) : d), cleanDay(v.old[day]));
    const got = acct[day]?.sec > sum.sec ? maxDay(sum, acct[day]) : sum, now = { ...maxDay(was, got), plays: got.plays };
    if (JSON.stringify(now) !== JSON.stringify(was)) { v.days[day] = now; more = true; }
  }
  return more;
}
/** 활동 하나 적기. a = { sec, play, course, stars, plan, touches, train: { id, plus }, score: { key, shown } }. 반환: 그날 기록과 이번에 도장을 새로 받았는지 */
export function logActivity(a, store = mine, now = Date.now()) {
  const v = own(loadLog(store)), day = dayKey(now), mark = STAMP_MIN * 60, was = v.days[day]?.sec || 0, here = v.made[v.id] || {};
  const done = { sec: a.sec, plays: a.play ? 1 : 0, courses: a.course ? 1 : 0, stars: a.stars, plans: a.plan ? 1 : 0, touches: a.touches, train: a.train?.id && { [a.train.id]: a.train.plus }, scores: a.score && { [a.score.key]: [1, a.score.shown] } };
  v.made[v.id] = { ...here, [day]: addDay(here[day], done) };
  const d = v.days[day] = addDay(v.days[day], done);
  saveLog(v, store);
  return { day: d, stamped: was < mark && d.sec >= mark };
}
/** 계정에 쌓인 날마다의 시간과 판 수로 채운다 (src/from-account.js). rows: [[날짜, { n: 판 수, s: 초 }]] 날짜순. 바뀌었으면 true */
export function fillLog(rows, store = mine) {
  const v = own(loadLog(store), growOf(store)), more = count(v, Object.fromEntries(rows.slice(-DAYS).map(([day, { n, s }]) => [day, { plays: n, sec: s }])));
  if (more) saveLog(v, store);
  return more;
}
/** 계정에 저장할 것 (room-save.js): 기기마다 한 날들, old, 1주일 목표 { n, goals, at } (고른 적이 없으면 null) */
export function weekHere(store = mine) {
  const v = own(loadLog(store), growOf(store));
  return { made: v.made, old: v.old, goal: v.goal ? { n: v.goal, goals: v.goals, at: v.goalAt || 1 } : null };
}
/** 계정에서 온 것과 합친 것을 적고 다시 센다 */
export function fillWeek({ made, old, goal }, store = mine) {
  const v = Object.assign(own(loadLog(store), growOf(store)), { made, old }); count(v);
  if (goal) Object.assign(v, { goal: goal.n, goals: goal.goals, goalAt: goal.at });
  saveLog(v, store);
}
/** 이번 주(월요일부터) 7일 열쇠 */
export function weekKeys(now = Date.now(), back = 0) {
  const t = new Date(now); const dow = (t.getDay() + 6) % 7; // 월=0
  const mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow - back * 7).getTime();
  return Array.from({ length: 7 }, (_, i) => dayKey(mon + i * 86400000 + 3600000)); // +1시간: 서머타임 경계
}
/** 그 주의 목표 횟수 (back=0 이번 주): 그 주나 그 전에 마지막으로 고른 것 (나중에 바꿔도 지난주는 그대로). 고른 적이 없으면 2 */
export function goalOf(log, now = Date.now(), back = 0) {
  const week = weekKeys(now, back)[0], weeks = Object.keys(log.goals || {}).sort(), last = weeks.filter((k) => k <= week).at(-1);
  return Math.min(7, Math.max(1, Math.round(Number(weeks.length ? log.goals[last] : log.goal) || WEEK_GOAL))); // 고른 주를 모르면 지금 목표로
}
/** 1주일에 몇 번 연습할지 정하기: 이번 주부터 바로 */
export function setGoal(n, store = mine, now = Date.now()) {
  const v = loadLog(store), g = Math.min(7, Math.max(1, Math.round(n)));
  v.goal = g; v.goalAt = changedAt(v.goalAt); v.goals = { ...(v.goals || {}), [weekKeys(now)[0]]: g };
  for (const k of Object.keys(v.goals).sort().slice(0, -12)) delete v.goals[k];
  saveLog(v, store);
  return g;
}
/** 도장판 7칸: [{ day, min, stamp, today }] */
export function weekStamps(log, now = Date.now()) {
  const today = dayKey(now);
  return weekKeys(now).map((day) => { const d = log.days[day]; const min = Math.round((d?.sec || 0) / 60); return { day, min, stamp: (d?.sec || 0) >= STAMP_MIN * 60, today: day === today }; });
}
/** 한 주 요약 (back=1 이면 지난주) */
export function weekSummary(log, now = Date.now(), back = 0) {
  const keys = weekKeys(now, back);
  const s = { days: 0, stamps: 0, min: 0, plays: 0, courses: 0, stars: 0, plans: 0, touches: 0, train: {}, perDay: [] };
  for (const k of keys) {
    const d = log.days[k];
    s.perDay.push({ day: k, min: Math.round((d?.sec || 0) / 60) });
    if (!d) continue;
    if (d.sec > 0) s.days++;
    if (d.sec >= STAMP_MIN * 60) s.stamps++;
    s.min += d.sec / 60; s.plays += d.plays; s.courses += d.courses; s.stars += d.stars; s.plans += d.plans; s.touches += d.touches || 0;
    for (const [id, p] of Object.entries(d.train || {})) s.train[id] = (s.train[id] || 0) + p;
  }
  s.min = Math.round(s.min);
  s.goal = goalOf(log, now, back); s.goalMet = s.stamps >= s.goal; s.bonus = Math.max(0, s.stamps - s.goal);
  return s;
}
/** 오늘 한 시간(분) */
export const todayMin = (log, now = Date.now()) => Math.round((log.days[dayKey(now)]?.sec || 0) / 60);

/** 다음 주 제안 한 줄 (요약 s, 가장 약한 능력 이름 weakName) */
export function nextWeekTip(s, weakName) {
  if (s.stamps === 0) return '이번 주에 15분 연습부터 해 봐요';
  if (!s.goalMet) return `${s.goal - s.stamps}번만 더 하면 이번 주 목표 달성`;
  if (weakName) return `다음 주에는 ${weakName} 코스부터 시작해 봐요`;
  return '다음 주에도 같은 요일에 해 봐요';
}
