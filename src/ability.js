// 능력치 (오각형): 능력 5개, 능력마다 게임 2~3개 (코스와 같은 묶음). 화면 없는 순수 계산만 (그리기는 ability-ui.js).
// 2026-12-20 운영자 결정으로 12/16 규칙(docs/score-rules-2026-12-16.md)으로 바꿈:
//  - 게임 능력치 = 내림(그 게임 내 최고 기록(1분으로 맞춘 값) ÷ 시작 목표선 R × 100). 최대 없음
//  - 능력 = 그 능력 게임들 가운데 가장 높은 값. 새 게임을 해 봤다고 내려가지 않는다
//  - 지금까지의 최고 기록으로 계산해서 떨어지지 않는다. 다른 아이 기록과 상관없다 (예전: 같은 나이대 1등 대비, 1등이 잘하면 내려감)
//  - 지난달 = 지난달 마지막 날까지의 최고. 기준의 3배(300)를 넘는 기록은 이상한 기록으로 보고 뺀다
//  - 코스 안에서 한 판도 들어간다 (main.js recordPlay). 보통 난이도, 일반(투명 아님) 판만
import { dayKey, keyInfo } from './activity.js';
import { V1_SCALE } from './game.js';

/**
 * 오각형 꼭짓점 순서 (위에서부터 시계 방향). mode = 대표 게임(추천과 랭킹 위치), key = 대표 랭킹 키, games = 이 능력에 드는 게임
 * R = 시작 목표선 (능력치 100): 1분, 보통 난이도에서 별 3개가 되는 점수 = 화면에 보이는 100점 (2026-12-22 부터 모든 게임이 같다, game.js V1_SCALE).
 * 가설 숫자라 한 나이대 한 게임 기록이 30명쯤 모이면 실제 상위 10% 로 바꾼다 (12/16 규칙 3절)
 */
const vis = (...ids) => Object.fromEntries(ids.map((id) => [id, 100 / V1_SCALE[id]])); // 보이는 100점의 원점수
export const ABILITIES = [
  { id: 'speed', name: '스피드', mode: 'quick', key: 'v2_quick@60', games: vis('quick', 'shuttle') },
  { id: 'react', name: '반응', mode: 'reaction', key: 'v2_reaction@60', games: vis('reaction', 'signal', 'choice') },
  { id: 'control', name: '컨트롤', mode: 'figure8', key: 'v2_figure8@60', games: vis('figure8', 'figure8v', 'shape') },
  { id: 'wide', name: '와이드', mode: 'wide', key: 'v2_wide@60', games: vis('wide', 'widths', 'n2w') },
  { id: 'sense', name: '센스', mode: 'arcade', key: 'v2_arcade@60', games: vis('arcade', 'collect') },
];
/** 이 값을 넘는 능력치는 이상한 기록으로 보고 뺀다. 300 이었는데 잘하는 어른의 진짜 기록(1분 350~560점)까지 버려 9배로 올렸다 (2026-12-22) */
export const ABILITY_MAX_SANE = 900;
export const ABILITY_MIN_GROUP = 5;
export const TOP_SHARE = 0.1;

export const monthKey = (ms = Date.now()) => dayKey(ms).slice(0, 7);
export function prevMonthKey(mk) {
  const [y, m] = mk.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** 능력치에 쓰는 기록인지: 그 게임의 새 화면(v2_) 보통 난이도, 일반 모드 */
export function isStatKey(key, modeId) {
  const k = keyInfo(key);
  return k.modeId === modeId && k.level === 'normal' && !k.invisible && k.v2;
}

/** 한 기록 -> 그 게임 능력치 (1분으로 맞춰서 R 과 비교). 모르는 게임이나 이상한 기록은 null */
export function gameStat(key, score) {
  const k = keyInfo(key);
  if (!k.v2 || k.level !== 'normal' || k.invisible || !Number.isFinite(score) || score <= 0) return null;
  const ab = ABILITIES.find((a) => k.modeId in a.games);
  if (!ab) return null;
  const per60 = (score * 60) / (k.seconds || 60);
  const v = Math.floor((100 * per60) / ab.games[k.modeId]);
  return v > ABILITY_MAX_SANE ? null : v;
}

/** 능력 하나의 값: months 가운데 upTo 달까지(그 달 포함)의 기록으로, 게임 능력치 가운데 가장 높은 것 { value, key, score } */
function bestOf(months, ab, upTo) {
  let out = null;
  for (const [mk, keys] of Object.entries(months)) {
    if (mk > upTo) continue;
    for (const [key, score] of Object.entries(keys || {})) {
      if (!(keyInfo(key).modeId in ab.games)) continue;
      const v = gameStat(key, score);
      if (v != null && (!out || v > out.value)) out = { value: v, key, score };
    }
  }
  return out;
}

/**
 * 월별 게임별 최고 점수 { 'YYYY-MM': { 랭킹 키: 점수 } }.
 * 저장해 둔 월별 기록(totals.months) + 최근 10판(recent) + 최고 기록 문서(best: [{ mode, score, at }])를 합친다
 * (월별 기록을 쌓기 전의 달도 남아 있는 만큼 채워진다)
 */
export function monthBests(act, best = []) {
  const out = {};
  const put = (mk, key, s) => {
    if (!Number.isFinite(s)) return;
    const m = out[mk] || (out[mk] = {});
    if (!(key in m) || s > m[key]) m[key] = s;
  };
  for (const [mk, keys] of Object.entries(act?.totals?.months || {})) for (const [k, s] of Object.entries(keys || {})) put(mk, k, s);
  for (const [k, list] of Object.entries(act?.recent || {})) for (const r of list || []) if (Number.isFinite(r?.at)) put(monthKey(r.at), k, r.s);
  for (const b of best || []) if (b && Number.isFinite(b.at)) put(monthKey(b.at), b.mode, b.score);
  return out;
}

/** 내 위치(랭킹 순위)를 읽을 대표 랭킹 키: 기록이 있는 능력의 대표 키만 */
export function abilityKeys(months, now = Date.now()) {
  const cur = monthKey(now);
  return ABILITIES.filter((ab) => bestOf(months, ab, cur)).map((ab) => ab.key);
}

/** 점수 높은 순 기록들 -> 기준 { scope, total, top, top10 } (내 위치 계산용. total = 전체 기록 수) */
export function refOf(sortedScores, total = sortedScores.length, scope = 'group') {
  if (!sortedScores.length || !total) return null;
  const n = Math.max(1, Math.ceil(total * TOP_SHARE));
  return { scope, total, top: sortedScores[0], top10: sortedScores[Math.min(n, sortedScores.length) - 1] };
}

const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
/** 다음 목표: 100 전에는 다음 10의 배수, 100부터는 다음 5의 배수 (12/16 규칙) */
export const nextGoal = (v) => (v < 100 ? Math.floor(v / 10) * 10 + 10 : Math.floor(v / 5) * 5 + 5);

/**
 * 능력치 계산. months = monthBests 결과
 * 반환: { month, prevMonth, list: [{ id, name, mode, key, value, prev, delta, score, goal }], ovr, prevOvr, delta, count, weakest }
 *  - value = 지금까지의 최고 (떨어지지 않음), prev = 지난달 말까지의 최고, delta = value - prev (0 이상)
 */
export function computeAbilities(months, now = Date.now()) {
  const cur = monthKey(now), prev = prevMonthKey(cur);
  const list = ABILITIES.map((ab) => {
    const a = bestOf(months, ab, cur), b = bestOf(months, ab, prev);
    const value = a ? a.value : null, p = b ? b.value : null;
    return { ...ab, key: a ? a.key : ab.key, value, prev: p, delta: value != null && p != null ? value - p : null, score: a ? a.score : null, goal: value != null ? nextGoal(value) : null };
  });
  const played = list.filter((x) => x.value != null);
  const both = list.filter((x) => x.delta != null);
  const weakest = list.find((x) => x.value == null) || played.slice().sort((x, y) => x.value - y.value)[0] || null;
  return {
    month: cur, prevMonth: prev, list,
    ovr: avg(played.map((x) => x.value)), count: played.length,
    prevOvr: avg(list.filter((x) => x.prev != null).map((x) => x.prev)),
    delta: both.length ? avg(both.map((x) => x.delta)) : null,
    weakest,
  };
}

/**
 * 능력치 불러오기 (기준 읽기 + 계산 + 나이대 안 내 위치). store: abilityRef(key, ageGroup)·abilityRank(key, score, ageGroup, scope) 가 있는 계정 저장소.
 * best = 게임별 최고 기록 [{ mode, score, at }] (내 위치는 최고 기록으로: 랭킹과 같은 값)
 */
export async function loadAbilities(store, { act, best = [], ageGroup = null, now = Date.now() }) {
  const months = monthBests(act, best);
  const res = computeAbilities(months, now);
  // 내 위치: 대표 게임(1분 보통 랭킹)의 최고 기록이 있을 때만. 능력치 값에는 쓰지 않는다
  await Promise.all(res.list.map(async (x) => {
    const b = (best || []).find((r) => r.mode === x.key);
    if (!b || x.value == null || !store?.abilityRef) return;
    try {
      const ref = await store.abilityRef(x.key, ageGroup);
      if (!ref) return;
      const rank = await store.abilityRank(x.key, b.score, ageGroup, ref.scope);
      x.rank = rank; x.of = Math.max(ref.total, rank); x.scope = ref.scope;
      x.pct = Math.max(1, Math.round((rank / x.of) * 100));
    } catch { /* 위치 없이 보여 줌 */ }
  }));
  return res;
}
