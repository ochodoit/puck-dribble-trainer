// 오늘의 미션 3개와 이번 주 훈련한 날, 기록 유령 (2026-12-14, ChatGPT 회의 합의)
// 원칙: 연속 기록(스트릭)을 끊어서 벌주지 않는다. "이번 주 N일"만 보여 준다. 무작위 보상 없음. 모두 이 기기에, 사람마다 따로 저장 (mine.js)
import { dayKey } from './activity.js';
import { mine, whoAmI } from './mine.js';

// ---------- 오늘의 미션 ----------
/** 미션 종류. check(r) = 한 판 결과 r 로 이 미션을 해냈는지. r = { modeId, stars, comboBest, course, courseDone, reason } */
export const MISSIONS = {
  play1: { text: '아무 게임이나 한 판', check: (r) => r.reason !== 'manual' },
  star2: { text: '별 2개 이상 받기', check: (r) => (r.stars ?? 0) >= 2 },
  star3: { text: '별 3개 받기', check: (r) => (r.stars ?? 0) >= 3 },
  combo10: { text: '10콤보 만들기', check: (r) => (r.comboBest ?? 0) >= 10 },
  combo20: { text: '20콤보 만들기', check: (r) => (r.comboBest ?? 0) >= 20 },
  course1: { text: '코스 하나 끝까지', check: (r) => !!r.courseDone },
  newGame: { text: '오늘 두 가지 게임 하기', check: (r, d) => r.reason !== 'manual' && (d.games || []).length >= 2 },
};
/** 날짜와 사람(seed)마다 정해지는 미션 3개: 첫 칸은 늘 쉬운 '한 판', 나머지 둘은 둘로 고정해서 고른다 (다시 열어도 같음, 사람마다 다름) */
export function missionsFor(day, seed = '') {
  const pool = ['star2', 'combo10', 'course1', 'newGame', 'star3', 'combo20'];
  let h = 0; for (const ch of String(day) + seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const a = pool[h % 4];                                   // 둘째 칸: 앞의 넷 중 하나 (보통 난이도)
  const rest = pool.filter((x) => x !== a);
  const h2 = Math.imul(h ^ (h >>> 13), 0x9E3779B1) >>> 0;   // 둘째 칸과 따로 섞기
  const b = rest[(h2 >>> 11) % rest.length];               // 셋째 칸: 나머지 중 하나
  return ['play1', a, b];
}

const KEY = 'puck-trainer.daily.v1';
/** 누구의 미션인지: 로그인했으면 그 계정, 아니면 이 기기에서 만든 임의 값 (서버로 보내지 않음) */
function deviceSeed(v) { return v.dev || (v.dev = Math.random().toString(36).slice(2, 10)); }
/**
 * 오늘의 미션 상태 { day, done, games, days, list, who }. days: 훈련한 날(최근 60일).
 * 저장: { day, days, dev, by: { [누구]: { list, done, games } } }. 그날 목록도 적어 두어 하루 안에는 바뀌지 않는다
 */
export function loadDaily(store = mine, now = Date.now()) {
  let v = {};
  try { v = JSON.parse(store?.getItem(KEY) || '{}') || {}; } catch { v = {}; }
  const day = dayKey(now), hadDev = !!v.dev, dev = deviceSeed(v), who = whoAmI() || 'guest';
  const days = Array.isArray(v.days) ? v.days : [];
  let by = v.day === day && v.by && typeof v.by === 'object' ? v.by : {};
  if (v.day === day && !v.by && Array.isArray(v.done)) by = { [who]: { list: missionsFor(day), done: v.done, games: v.games || [] } }; // 예전 저장에서 오늘 하던 것
  if (!by[who] && who !== 'guest' && by.guest && Object.keys(by).length === 1) { by[who] = by.guest; delete by.guest; } // 손님으로 하다가 가입: 하던 미션 그대로
  const me = by[who] || (by[who] = { list: missionsFor(day, who === 'guest' ? dev : who), done: [false, false, false], games: [] });
  const out = { day, days, dev, by, who, list: me.list, done: me.done, games: me.games };
  if (!hadDev) saveDaily(out, store); // 기기 값은 처음 한 번 저장해 다시 열어도 같은 미션
  return out;
}
function saveDaily(v, store) {
  try { store?.setItem(KEY, JSON.stringify({ day: v.day, days: v.days, dev: v.dev, by: { ...v.by, [v.who]: { list: v.list, done: v.done, games: v.games } } })); } catch { /* 저장 못 해도 게임은 계속 */ }
}

/** 한 판이 끝나면: 오늘 훈련한 날로 적고, 미션을 확인한다. 반환: 이번에 새로 해낸 미션 번호들 */
export function recordPlay(r, store = mine, now = Date.now()) {
  const d = loadDaily(store, now);
  if (r.reason === 'manual' && !r.courseDone) return { daily: d, newly: [] }; // 중지한 판은 세지 않음
  if (!d.days.includes(d.day)) d.days = [...d.days, d.day].slice(-60);
  if (r.modeId && !d.games.includes(r.modeId)) d.games = [...d.games, r.modeId];
  const newly = [];
  d.list.forEach((id, i) => { if (!d.done[i] && MISSIONS[id]?.check(r, d)) { d.done[i] = true; newly.push(i); } });
  saveDaily(d, store);
  return { daily: d, newly };
}
/** 계정에 적힌 연습한 날을 더한다 (src/from-account.js). 새 날이 있었으면 true */
export function addDays(list, store = mine, now = Date.now()) {
  const d = loadDaily(store, now), days = [...new Set([...d.days, ...list])].sort().slice(-60);
  if (days.join() === d.days.join()) return false;
  saveDaily({ ...d, days }, store); return true;
}

/** 이번 주(월요일부터) 훈련한 날 수 */
export function weekDays(days, now = Date.now()) {
  const t = new Date(now); const dow = (t.getDay() + 6) % 7; // 월=0
  const mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow).getTime();
  const keys = new Set(); for (let i = 0; i < 7; i++) keys.add(dayKey(mon + i * 86400000 + 3600000)); // +1시간: 서머타임 경계
  return (days || []).filter((k) => keys.has(k)).length;
}

// ---------- 기록 유령: 지난번(또는 최고 기록) 판의 같은 시각 점수와 비교 ----------
const GKEY = 'puck-trainer.ghost.v1';
const GREF = 'puck-trainer.ghostRef.v1';
/** 유령 기준: 'best'(최고 기록, 기본) 또는 'last'(지난번) */
export function ghostRef(store = mine) { try { return store?.getItem(GREF) === 'last' ? 'last' : 'best'; } catch { return 'best'; } }
export function setGhostRef(v, store = mine) { try { store?.setItem(GREF, v === 'last' ? 'last' : 'best'); } catch { /* */ } }
/** 판 하나의 열쇠: 게임, 난이도, 판 길이 (조건이 같은 판끼리만 비교) */
export const ghostKey = (modeId, level, seconds) => `${modeId}.${level || 'normal'}.${Math.round(seconds || 0)}`;
function loadGhosts(store) { try { return JSON.parse(store?.getItem(GKEY) || '{}') || {}; } catch { return {}; } }

/** 이 조건의 유령 기록 { pts:[1초마다 점수], score } 또는 null */
export function getGhost(key, ref = 'best', store = mine) {
  const g = loadGhosts(store)[key];
  return (g && g[ref]) || null;
}
/** 한 판의 1초마다 점수(pts)를 보관: 지난번은 늘 바꾸고, 최고 기록은 점수가 더 높을 때만 */
export function saveGhost(key, pts, score, store = mine) {
  if (!pts || pts.length < 3) return;
  const all = loadGhosts(store), cur = all[key] || {};
  const run = { pts: pts.slice(0, 600), score };
  cur.last = run;
  if (!cur.best || score > cur.best.score) cur.best = run;
  all[key] = cur;
  const keys = Object.keys(all); if (keys.length > 40) delete all[keys[0]]; // 오래된 조건부터 정리
  try { store?.setItem(GKEY, JSON.stringify(all)); } catch { /* */ }
}
/** 지금 elapsed 초의 유령 점수 (그 사이는 앞 칸 값) */
export function ghostAt(g, elapsed) {
  if (!g || !g.pts?.length) return null;
  const i = Math.min(g.pts.length - 1, Math.max(0, Math.floor(elapsed)));
  return g.pts[i];
}
/** HUD 한 줄: "최고 기록보다 +3" / "지난번과 같아요" */
export function ghostText(now, ghost, ref) {
  if (ghost === null || ghost === undefined) return '';
  const d = Math.round(now - ghost), v = `${d > 0 ? '+' : ''}${d}`;
  if (ref === 'last') return d === 0 ? '지난번과 나란히' : `지난번보다 ${v}`;
  return d === 0 ? '최고 기록과 나란히' : `최고 기록보다 ${v}`;
}
