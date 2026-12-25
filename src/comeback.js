// 다시 올 이유 (2026-12-24, 운영자와 정한 첫 묶음): 지금까지 터치 수, 정말 늘었을 때만 한 줄, 다음에 할 게임 하나.
// 원칙: 상품이 아니라 기록이다. 하루 빠져도 줄지 않고, 늘지 않았으면 아무 말도 하지 않는다. 모두 이 기기에, 사람마다 따로 저장 (mine.js. 로그인하면 터치 수는 계정의 것)
import { dayKey } from './activity.js';
import { mine } from './mine.js';
import { weekKeys } from './practice.js';

const read = (key, store) => { try { const v = JSON.parse(store?.getItem(key) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const write = (key, v, store) => { try { store?.setItem(key, JSON.stringify(v)); } catch { /* 저장 못 해도 게임은 계속 */ } };

// ---------- 지금까지 터치 ----------
// 게임이 점수로 인정한 것만 센다: 방향을 바꿔 친 것, 구역과 칸, 문, 타겟, 코인 모으기는 주운 코인 (play/v1/common/boot.js result().touches)
const TOUCH = 'puck-trainer.touch.v1';
/** 이정표. 처음 것은 첫날에 넘고, 1만 번부터는 1만 번마다 */
export const TOUCH_MARKS = [100, 500, 1000, 2500, 5000, 10000];
export const nextMark = (n) => TOUCH_MARKS.find((m) => m > n) ?? (Math.floor(n / 10000) + 1) * 10000;
export const lastMark = (n) => (n >= 10000 ? Math.floor(n / 10000) * 10000 : TOUCH_MARKS.filter((m) => m <= n).at(-1) || 0);
/** 앞 이정표에서 다음 이정표까지 온 만큼 (0~1) */
export const markPart = (n) => (n - lastMark(n)) / (nextMark(n) - lastMark(n));
export const loadTouches = (store = mine) => Math.max(0, Math.floor(Number(read(TOUCH, store)?.n)) || 0);
export function addTouches(n, store = mine) {
  const total = loadTouches(store) + Math.max(0, Math.round(Number(n) || 0));
  write(TOUCH, { ...read(TOUCH, store), n: total }, store);
  return total;
}
/**
 * 회원의 지금까지 터치 = 계정의 수(server) + 가입하기 전에 손님으로 한 수(base). fresh: 계정에 아직 판이 없다 = 이 칸에 있는 것은 모두 손님 때 것.
 * least 보다 줄지 않는다 (방금 한 판이 서버에 닿기 전). 다음에 열 때 계정을 읽기 전에도 같은 수가 보이게 적어 둔다
 */
export function memberTouches(server, fresh, least = 0, store = mine) {
  const base = read(TOUCH, store)?.base ?? (fresh ? loadTouches(store) : 0), n = Math.max(server + base, least);
  write(TOUCH, { n, base }, store);
  return n;
}
/** 가입하기 전에 손님으로 한 터치. 계정에 저장해 두어 다른 기기에서도 같이 센다 (room-save.js) */
export const guestTouches = (store = mine) => Math.max(0, Math.floor(Number(read(TOUCH, store)?.base)) || 0);
export function fillGuestTouches(base, store = mine) { const more = base - guestTouches(store); if (more > 0) write(TOUCH, { n: loadTouches(store) + more, base }, store); }

// ---------- 지난주보다 ----------
// 같은 게임, 같은 난이도, 같은 길이끼리만 견준다. 이번 주 평균이 지난주 평균보다 '우연으로 보기 어려울 만큼' 높을 때만.
// 한 판 점수는 실력이 그대로여도 15%쯤 흔들린다고 보고(가설) 판 수가 적을수록 더 크게 늘어야 한다. 어림해 보면 실력이 그대로일 때 잘못 뜨는 주는 열에 하나쯤
const GROW = 'puck-trainer.grow.v1', GROW_DAYS = 70, GROW_KEYS = 40, GROW_COEF = 0.25, GROW_MIN = 3;
export const growKey = (modeId, level, sec, invisible = false) => `${modeId}.${level || 'normal'}.${Math.round(sec) || 60}${invisible ? '.inv' : ''}`;
/** 한 판 점수(보이는 점수)를 그날 칸에 더한다: { 열쇠: { 날짜: [판 수, 합] } } */
export function logScore(key, score, store = mine, now = Date.now()) {
  const all = read(GROW, store) || {}, day = dayKey(now), days = all[key] || {}, [n, sum] = days[day] || [0, 0];
  delete all[key]; // 방금 한 게임을 맨 뒤로 (오래 안 한 것부터 지운다)
  days[day] = [n + 1, sum + Number(score)];
  for (const d of Object.keys(days).sort().slice(0, -GROW_DAYS)) delete days[d];
  all[key] = days;
  for (const k of Object.keys(all).slice(0, -GROW_KEYS)) delete all[k];
  write(GROW, all, store);
}
/** 다른 기기에서 한 것까지 그날 칸을 채운다 (from-account.js). rows: [[열쇠, 날짜, [판 수, 합]]]. 적힌 판이 더 많으면 그대로. 바뀌었으면 true */
export function fillScores(rows, store = mine) {
  const all = read(GROW, store) || {}; let more = false;
  for (const [key, day, v] of rows) if (v[0] > (all[key]?.[day]?.[0] || 0)) { (all[key] ||= {})[day] = v; more = true; }
  if (more) write(GROW, all, store);
  return more;
}
/**
 * 이번 주(이번 주에 처음 한 게임이면 오늘)가 앞보다 늘었나: { from, to, plus, back } 또는 null. back: 몇 주 전과 견줬는지, 0 이면 이번 주 안의 지난번.
 * byWeek: 주끼리만 (보호자 주간 한 장), 아니면 오늘 한 게임만
 */
export function growth(key, store = mine, now = Date.now(), byWeek = false) {
  const days = (read(GROW, store) || {})[key] || {}, today = dayKey(now), week = weekKeys(now);
  const sum = (list) => list.reduce((a, d) => (days[d] ? [a[0] + days[d][0], a[1] + days[d][1]] : a), [0, 0]);
  let back = 1, cur = sum(week), old = [0, 0];
  if (byWeek ? !cur[0] : !days[today]) return null;
  for (; back <= 8; back++) { old = sum(weekKeys(now, back)); if (old[0]) break; }
  if (!old[0]) { if (byWeek) return null; back = 0; cur = days[today]; const before = week.filter((d) => d < today && days[d]).at(-1); if (!before) return null; old = days[before]; }
  const from = old[1] / old[0], to = cur[1] / cur[0], plus = Math.round(to) - Math.round(from);
  return from > 0 && plus >= GROW_MIN && to / from - 1 >= GROW_COEF * Math.sqrt(1 / old[0] + 1 / cur[0]) ? { from: Math.round(from), to: Math.round(to), plus, back } : null;
}
/** 화면 글: "지난주보다 +12점" */
export const growText = ({ plus, back }) => (back === 0 ? `지난번보다 +${plus}점` : back === 1 ? `지난주보다 +${plus}점` : `${back}주 전보다 +${plus}점`);
/** 늘어난 게임들, 많이 늘어난 것부터: [{ modeId, from, to, plus, back }]. 오늘 한 게임만, byWeek 면 이번 주에 한 게임 모두 */
export function growList(byWeek = false, store = mine, now = Date.now()) {
  const best = {};
  for (const key of Object.keys(read(GROW, store) || {})) {
    const g = growth(key, store, now, byWeek), modeId = key.split('.')[0];
    if (g && !(best[modeId]?.plus >= g.plus)) best[modeId] = { modeId, ...g };
  }
  return Object.values(best).sort((a, b) => b.to / b.from - a.to / a.from);
}
/** 게임마다 마지막으로 한 날 { modeId: 'YYYY-MM-DD' } */
export function lastPlayed(store = mine) {
  const out = {};
  for (const [key, days] of Object.entries(read(GROW, store) || {})) { const id = key.split('.')[0], d = Object.keys(days).sort().at(-1) || ''; if (!(out[id] > d)) out[id] = d; }
  return out;
}

// ---------- 다음에 할 게임 ----------
const NEXT = 'puck-trainer.next.v1';
/** 아이가 골라 둔 게임 { id, day } (없으면 null) */
export function loadNext(store = mine) { const v = read(NEXT, store); return v && typeof v.id === 'string' ? v : null; }
export function saveNext(id, store = mine, now = Date.now()) { if (id) write(NEXT, { id, day: dayKey(now) }, store); else try { store?.removeItem(NEXT); } catch { /* 없음 */ } }
/** 고른 날에서 며칠 지났나 */
export const daysSince = (day, now = Date.now()) => { const [y, m, d] = String(day).split('-').map(Number), t = new Date(now); return Math.max(0, Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(y, m - 1, d)) / 864e5)) || 0; };

/**
 * 고를 게임 셋: 방금 하던 게임(again), 아직 안 해 본 게임(new), 약한 능력의 게임(weak). 모자라면 오래 안 한 게임(old).
 * games: [{ id, ability }] 차례대로, played: 해 본 게임 Set, days: lastPlayed(). 되도록 서로 다른 능력으로
 */
export function suggestNext({ last, played, weak, days = {} }, games) {
  const out = [], ability = (id) => games.find((g) => g.id === id)?.ability;
  const free = (g) => !out.some((x) => x.id === g.id), far = (g) => free(g) && !out.some((x) => ability(x.id) === g.ability);
  const add = (g, why) => { if (g && out.length < 3) out.push({ id: g.id, why }); };
  add(games.find((g) => g.id === last), 'again');
  const fresh = games.filter((g) => !played.has(g.id));
  add(fresh.find(far) || fresh.find(free), 'new');
  const w = games.filter((g) => g.ability === weak && free(g)), weakOne = w.find((g) => played.has(g.id)) || w[0];
  if (weakOne) add(weakOne, played.has(weakOne.id) ? 'weak' : 'new');
  const old = games.filter((g) => played.has(g.id)).sort((a, b) => ((days[a.id] || '') < (days[b.id] || '') ? -1 : 1));
  while (out.length < 3) { const g = old.find(far) || fresh.find(far) || old.find(free) || fresh.find(free); if (!g) break; add(g, played.has(g.id) ? 'old' : 'new'); }
  return out;
}
