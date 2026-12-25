// 오늘의 연습, 이번 주 도장판과 목표 횟수, 쉬는 화면, 부모 주간 한 장 (2026-12-19, docs/player-journey-2026-12-19.md 5절)
// 원칙: 짧은 코스를 이어서 연습 한 번을 만든다. 15분마다 쉰다. 주 단위 목표만 두고 끊긴 날로 벌주지 않는다.
// 아이에게 알림을 직접 보내지 않는다 (알림은 보호자 기기의 달력 파일만, hub.js practiceIcs). 모두 이 기기에, 사람마다 따로 저장 (mine.js)
import { dayKey } from './activity.js';
import { mine } from './mine.js';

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
const KEY = 'puck-trainer.week.v1';
/** { days: { 'YYYY-MM-DD': { sec, plays, courses, stars, plans, train: { 능력id: 포인트 } } } } 최근 70일 */
export function loadLog(store = mine) {
  try { const v = JSON.parse(store?.getItem(KEY) || '{}'); return v && typeof v.days === 'object' ? v : { days: {} }; } catch { return { days: {} }; }
}
function saveLog(v, store) {
  const keys = Object.keys(v.days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 70))) delete v.days[k];
  try { store?.setItem(KEY, JSON.stringify(v)); } catch { /* 저장 못 해도 게임은 계속 */ }
}
/** 활동 하나 적기. a = { sec, play, course, stars, plan, touches, train: { id, plus } }. 반환: 그날 기록과 이번에 도장을 새로 받았는지 */
export function logActivity(a, store = mine, now = Date.now()) {
  const v = loadLog(store), day = dayKey(now);
  const d = v.days[day] || { sec: 0, plays: 0, courses: 0, stars: 0, plans: 0, train: {} };
  const mon = weekKeys(now)[0];
  v.goals = v.goals || {}; v.goals[mon] = v.goals[mon] || v.goal || WEEK_GOAL; // 이 주의 목표를 적어 둔다 (나중에 바꿔도 지난주는 그대로)
  const before = d.sec >= STAMP_MIN * 60;
  d.sec += Math.max(0, Math.round(a.sec || 0));
  if (a.play) d.plays += 1;
  if (a.course) d.courses += 1;
  if (a.stars) d.stars += a.stars;
  if (a.plan) d.plans += 1;
  if (a.touches) d.touches = (d.touches || 0) + a.touches;
  if (a.train?.id) d.train[a.train.id] = (d.train[a.train.id] || 0) + (a.train.plus || 0);
  v.days[day] = d;
  saveLog(v, store);
  return { day: d, stamped: !before && d.sec >= STAMP_MIN * 60 };
}
/** 계정에 적힌 그날 시간이 더 길면 그것으로 (다른 기기에서 한 것까지, src/from-account.js). rows: [[날짜, { n: 판 수, s: 초 }]] 날짜순. 바뀌었으면 true */
export function fillLog(rows, store = mine) {
  const v = loadLog(store); let more = false;
  for (const [day, { n, s }] of rows.slice(-70)) {
    const d = v.days[day] || { sec: 0, plays: 0, courses: 0, stars: 0, plans: 0, train: {} };
    if (s > d.sec) { v.days[day] = { ...d, sec: s, plays: Math.max(d.plays, n) }; more = true; }
  }
  if (more) saveLog(v, store);
  return more;
}
/** 이번 주(월요일부터) 7일 열쇠 */
export function weekKeys(now = Date.now(), back = 0) {
  const t = new Date(now); const dow = (t.getDay() + 6) % 7; // 월=0
  const mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow - back * 7).getTime();
  return Array.from({ length: 7 }, (_, i) => dayKey(mon + i * 86400000 + 3600000)); // +1시간: 서머타임 경계
}
/** 그 주의 목표 횟수 (back=0 이번 주). 안 골랐으면 2 */
export function goalOf(log, now = Date.now(), back = 0) {
  const n = Number(log.goals?.[weekKeys(now, back)[0]] || log.goal) || WEEK_GOAL;
  return Math.min(7, Math.max(1, Math.round(n)));
}
/** 1주일에 몇 번 연습할지 정하기: 이번 주부터 바로 */
export function setGoal(n, store = mine, now = Date.now()) {
  const v = loadLog(store), g = Math.min(7, Math.max(1, Math.round(n)));
  v.goal = g; v.goals = { ...(v.goals || {}), [weekKeys(now)[0]]: g };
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
