// 선수 성장: 레벨(노력), 배지(추억), 코스 훈련 포인트, 라커 꾸미기 (2026-12-14, ChatGPT 회의 합의)
// "별은 성취, 레벨은 노력, 육각형은 실력, 배지는 추억". 육각형(실력)은 ability.js 의 실제 기록으로만 계산하고 여기서는 건드리지 않는다.
// 모두 이 기기에, 사람마다 따로 저장하고 (mine.js), 회원은 계정에도 (room-save.js). 화면의 내 퍽 색은 꾸미기와 상관없이 늘 검정 (인식, 판정과 헷갈리지 않게)
import { changedAt, mine } from './mine.js';

/** 레벨: 경험치(xp) 기준. xp = 모은 별 × 2 + 훈련한 날 × 3 + 코스 완주 × 2 (숫자는 가설, 기록이 쌓이면 이 표만 고친다) */
export const LEVELS = [
  { id: 'rookie', name: 'Rookie', ko: '루키', xp: 0 },
  { id: 'prospect', name: 'Prospect', ko: '유망주', xp: 20 },
  { id: 'playmaker', name: 'Playmaker', ko: '플레이메이커', xp: 60 },
  { id: 'allstar', name: 'All-Star', ko: '올스타', xp: 120 },
  { id: 'elite', name: 'Elite', ko: '엘리트', xp: 200 },
  { id: 'legend', name: 'Legend', ko: '레전드', xp: 320 },
];
export const xpOf = ({ stars = 0, days = 0, courseRuns = 0 }) => stars * 2 + days * 3 + courseRuns * 2;
/** { i, lv, next, into(이번 레벨에서 쌓은 xp), span(다음 레벨까지 전체), pct } */
export function levelOf(xp) {
  let i = 0; while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const lv = LEVELS[i], next = LEVELS[i + 1] || null;
  const into = xp - lv.xp, span = next ? next.xp - lv.xp : 0;
  return { i, lv, next, into, span, pct: next ? Math.min(1, into / span) : 1 };
}

/** 일곱 가지 기본 게임 (배지 '7가지 게임 모두') */
export const MAIN_GAMES = ['arcade', 'wide', 'figure8', 'quick', 'reaction', 'free']; // 퍽 피하기는 2026-12-19 뺌

/** 배지 8개. test(c): c = { totalStars, any3, comboBest, courses(서로 다른 코스 완주 수), week, games(해 본 기본 게임 수), plays } */
export const BADGES = [
  { id: 'first', name: '첫 훈련', desc: '처음으로 한 판 끝까지', test: (c) => c.plays >= 1 },
  { id: 'stars10', name: '별 10개', desc: '별을 10개 모으기', test: (c) => c.totalStars >= 10 },
  { id: 'stars30', name: '별 30개', desc: '별을 30개 모으기', test: (c) => c.totalStars >= 30 },
  { id: 'perfect', name: '첫 별 3개', desc: '한 게임에서 별 3개', test: (c) => c.any3 },
  { id: 'combo20', name: '20콤보', desc: '한 판에 20콤보', test: (c) => c.comboBest >= 20 },
  { id: 'course6', name: '코스 정복', desc: '코스 5개를 모두 완주', test: (c) => c.courses >= 5 }, // id 는 저장된 배지 때문에 그대로
  { id: 'week3', name: '이번 주 3일', desc: '한 주에 3일 훈련', test: (c) => c.week >= 3 },
  { id: 'all7', name: '올라운더', desc: '대표 게임 6가지를 모두 해 보기', test: (c) => c.games >= MAIN_GAMES.length }, // id 는 그대로
];

/** 라커 아이템: 레벨이나 배지로 열린다 (사서 열지 않음, 무작위 없음). kind: frame 카드 틀, tape 테이프 무늬, rim 퍽 테두리(카드 그림 속 퍽), patch 패치 */
export const LOCKER = [
  { id: 'frame-paper', kind: 'frame', name: '기본 틀', unlock: { level: 0 } },
  { id: 'frame-ink', kind: 'frame', name: '먹선 틀', unlock: { level: 1 } },
  { id: 'frame-red', kind: 'frame', name: '레드 라인 틀', unlock: { level: 2 } },
  { id: 'frame-gold', kind: 'frame', name: '골드 틀', unlock: { level: 4 } },
  { id: 'tape-plain', kind: 'tape', name: '검정 테이프', unlock: { level: 0 } },
  { id: 'tape-stripe', kind: 'tape', name: '줄무늬 테이프', unlock: { badge: 'week3' } },
  { id: 'tape-check', kind: 'tape', name: '체크 테이프', unlock: { level: 3 } },
  { id: 'tape-gold', kind: 'tape', name: '골드 테이프', unlock: { badge: 'stars30' } },
  { id: 'rim-none', kind: 'rim', name: '테두리 없음', unlock: { level: 0 } },
  { id: 'rim-dash', kind: 'rim', name: '점선 테두리', unlock: { badge: 'combo20' } },
  { id: 'rim-gold', kind: 'rim', name: '골드 테두리', unlock: { badge: 'perfect' } },
  { id: 'patch-first', kind: 'patch', name: '첫 훈련 패치', unlock: { badge: 'first' } },
  { id: 'patch-star', kind: 'patch', name: '별 패치', unlock: { badge: 'stars10' } },
  { id: 'patch-map', kind: 'patch', name: '코스 정복 패치', unlock: { badge: 'course6' } },
  { id: 'patch-all', kind: 'patch', name: '올라운더 패치', unlock: { badge: 'all7' } },
];
export const lockerOpen = (item, lvIdx, badges) => (item.unlock.badge ? !!badges[item.unlock.badge] : lvIdx >= (item.unlock.level || 0));
export const unlockText = (item) => (item.unlock.badge ? `배지 '${BADGES.find((b) => b.id === item.unlock.badge)?.name}'` : `레벨 ${LEVELS[item.unlock.level]?.name}`);

/** 잠긴 아이템 설명: "레벨 Elite에서 열려요" */

export const lockTitle = (item) => `${unlockText(item)}에서 열려요`;

// ---------- 보관 ----------
const KEY = 'puck-trainer.progress.v1';
const LKEY = 'puck-trainer.locker.v1';
const blank = () => ({ plays: 0, comboBest: 0, any3: false, courses: [], courseRuns: 0, games: [], badges: {}, train: {}, levelIdx: 0 });
export function loadProgress(store = mine) {
  try { return { ...blank(), ...(JSON.parse(store?.getItem(KEY) || '{}') || {}) }; } catch { return blank(); }
}
/** 배지와 레벨을 따질 때 보는 것 */
const facts = (p, ctx) => ({ totalStars: ctx.totalStars || 0, any3: p.any3, comboBest: p.comboBest, courses: p.courses.length, week: ctx.week || 0, games: p.games.length, plays: p.plays });
function save(p, store) { try { store?.setItem(KEY, JSON.stringify(p)); } catch { /* 저장 못 해도 게임은 계속 */ } }

/**
 * 한 판(또는 코스 완주) 뒤 성장 반영.
 * ev = { modeId, comboBest, stars, reason } 또는 { courseDone: 코스 id, courseStars, ability: 코스 능력 id }
 * ctx = { totalStars, days, week } (stars.js totalStars, daily.js 의 훈련한 날)
 * 반환: { p, xp, level, levelUp: {from, to} | null, newBadges: [badge], train: {id, plus} | null }
 */
export function applyProgress(ev, ctx, store = mine) {
  const p = loadProgress(store);
  let train = null;
  if (ev.courseDone) {
    p.courseRuns += 1;
    if (!p.courses.includes(ev.courseDone)) p.courses = [...p.courses, ev.courseDone];
    const plus = Math.max(1, ev.courseStars || 0); // 코스 훈련 포인트: 그 코스에서 모은 별 (최소 1, 끝까지 한 노력)
    if (ev.ability) { p.train[ev.ability] = (p.train[ev.ability] || 0) + plus; train = { id: ev.ability, plus }; }
  } else if (ev.reason !== 'manual') {
    p.plays += 1;
    p.comboBest = Math.max(p.comboBest, ev.comboBest || 0);
    if ((ev.stars || 0) >= 3) p.any3 = true;
    if (MAIN_GAMES.includes(ev.modeId) && !p.games.includes(ev.modeId)) p.games = [...p.games, ev.modeId];
  }
  const c = facts(p, ctx);
  const newBadges = BADGES.filter((b) => !p.badges[b.id] && b.test(c));
  for (const b of newBadges) p.badges[b.id] = ctx.today || true;
  const xp = xpOf({ stars: ctx.totalStars || 0, days: ctx.days || 0, courseRuns: p.courseRuns });
  const level = levelOf(xp);
  const levelUp = level.i > (p.levelIdx || 0) ? { from: LEVELS[p.levelIdx || 0], to: level.lv } : null;
  p.levelIdx = Math.max(p.levelIdx || 0, level.i);
  save(p, store);
  return { p, xp, level, levelUp, newBadges, train };
}
/**
 * 계정의 기록으로 알 수 있는 만큼 채운다 (src/from-account.js): 판 수, 해 본 게임, 별 3개, 거기서 나오는 배지(받은 날은 모름)와 레벨.
 * 전에 이미 받은 것이라 축하하지 않는다. 바뀌었으면 true
 */
export function fillProgress({ plays, games, any3, courseRuns = 0, train = {} }, ctx, store = mine) {
  const p = loadProgress(store), was = JSON.stringify(p);
  p.plays = Math.max(p.plays, plays); p.any3 = p.any3 || any3; p.courseRuns = Math.max(p.courseRuns, courseRuns);
  for (const [id, n] of Object.entries(train)) p.train[id] = Math.max(p.train[id] || 0, n);
  p.games = [...new Set([...p.games, ...games.filter((id) => MAIN_GAMES.includes(id))])];
  const c = facts(p, ctx);
  for (const b of BADGES) if (!p.badges[b.id] && b.test(c)) p.badges[b.id] = true;
  p.levelIdx = Math.max(p.levelIdx || 0, levelOf(xpOf({ stars: ctx.totalStars, days: ctx.days, courseRuns: p.courseRuns })).i);
  if (JSON.stringify(p) === was) return false;
  save(p, store); return true;
}

/** 라커에서 고른 것 { frame, tape, rim, patch } (열리지 않은 것은 기본으로) */
export function loadLocker(lvIdx, badges, store = mine) {
  let v = {};
  try { v = JSON.parse(store?.getItem(LKEY) || '{}') || {}; } catch { v = {}; }
  const pick = (kind) => {
    const it = LOCKER.find((x) => x.id === v[kind] && x.kind === kind);
    return it && lockerOpen(it, lvIdx, badges) ? it.id : (kind === 'patch' ? null : LOCKER.find((x) => x.kind === kind).id);
  };
  return { frame: pick('frame'), tape: pick('tape'), rim: pick('rim'), patch: pick('patch') };
}
/** 고른 그대로 { frame, tape, rim, patch, at: 고른 때 } (고른 적이 없으면 null) */
export function lockerChoice(store = mine) { try { const v = JSON.parse(store?.getItem(LKEY) || 'null'); return v ? { ...v, at: Number(v.at) || 1 } : null; } catch { return null; } }
export function saveLocker(choice, store = mine, at = changedAt(lockerChoice(store)?.at)) { try { store?.setItem(LKEY, JSON.stringify({ ...choice, at })); } catch { /* */ } }

/** OVR(종합)은 다섯 능력이 모두 실제 기록으로 잴 수 있을 때만 (아니면 null: 화면에 숫자를 보이지 않는다) */
export function ovrIfEnough(res) {
  const list = res?.list || [];
  return list.length > 0 && list.every((x) => x.value != null) ? Math.round(res.ovr) : null;
}
