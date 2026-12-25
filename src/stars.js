// 별 3개 (2026-12-14, ChatGPT 회의 합의): 게임별, 난이도별 고정 기준. 게임마다 가장 좋은 별만 보관한다 (쓰면 없어지는 재화가 아님).
// ★ 해냈어! (정상적으로 참여하면 대부분) / ★★ 잘했어! (집중하면) / ★★★ 완벽한 도전! (숙련과 반복)
// 기준 숫자는 가설이다. 실제 어린이 기록이 쌓이면 이 표만 고친다. 피버는 점수를 바꾸지 않으므로 별에도 들어가지 않는다. 자유 연습은 별이 없다
import { findMode, modeLevel, scoreScale } from './game.js';
import { keyInfo } from './activity.js';
import { mine } from './mine.js';

/** 기준은 원점수(game.score). 화면에는 보이는 점수(원점수 × 배율 k)로 말한다. base: 이 기준이 맞는 판 길이(초). 실제 판 길이가 다르면 비례해서 바꾼다. unit: 남은 목표를 말할 때 단위 */
export const STAR_RULES = {
  arcade: { base: 60, t: [80, 160, 240], unit: '점' },
  obstacle: { base: 60, t: [400, 650, 850], unit: '점' },
  wide: { base: 60, t: [15, 30, 45], unit: '번' },      // 훈련 하나(기본 1분) 기준, 훈련 수만큼 곱한다
  figure8: { base: 45, t: [8, 16, 24], unit: '점' },   // 원점수 (베타 상위 10~28)
  quick: { base: 60, t: [30, 60, 90], unit: '번' },     // 세트 하나 기준
  reaction: { base: 30, t: [12, 24, 36], unit: '점' },  // 원점수 (베타 상위 5~42)
  // 코스 전용 게임
  shuttle: { base: 60, t: [25, 45, 65], unit: '번' },
  tempo: { base: 60, t: [20, 38, 52], unit: '박자' },
  signal: { base: 60, t: [50, 100, 150], unit: '점' },
  choice: { base: 60, t: [50, 100, 150], unit: '점' },
  figure8v: { base: 60, t: [25, 50, 75], unit: '점' },
  shape: { base: 60, t: [20, 40, 60], unit: '점' },
  widths: { base: 60, t: [15, 30, 45], unit: '번' },    // 폭 4개(각 15초) 합계 기준
  n2w: { base: 60, t: [20, 35, 48], unit: '박자' }, // 2026-12-15: 1초 박자라 1분에 최대 58박
  gauntlet: { base: 90, t: [20, 40, 60], unit: '점' },
  collect: { base: 90, t: [150, 300, 450], unit: '점' },
};
/** 난이도 배율 (아케이드는 점수 배율 SCORE_MULT 가 이미 난이도를 담고 있어 그 비율로) */
const LEVEL_K = { easy: 0.8, normal: 1, hard: 1.2 };
const ARCADE_K = { easy: 1 / 1.5, normal: 1, hard: 2 / 1.5 };

/** 별 기준 세 숫자. seconds = 이번 판 전체 길이(초, 훈련이 여러 개면 합). 별이 없는 게임은 null */
export function starTargets(modeId, seconds, level = 'normal') {
  const r = STAR_RULES[modeId];
  if (!r) return null;
  const lv = modeLevel(modeId, level);
  const k = (modeId === 'arcade' ? ARCADE_K : LEVEL_K)[lv] || 1;
  const len = seconds > 0 ? seconds / r.base : 1;
  return r.t.map((x) => Math.max(1, Math.round(x * k * len)));
}

/** 새 화면 게임: 1분에 보이는 점수가 이만큼이면 별 1, 2, 3개 (play/v1/common/rules.js STARS) */
export const STARS_60 = [40, 70, 100];
/** 랭킹 키와 원점수로 별 수: 계정에 남은 점수에서 별을 다시 셀 때 (src/from-account.js) */
export function starsOfKey(key, raw) {
  const { modeId, seconds, level, v2 } = keyInfo(key);
  return starsFor(raw, v2 ? STARS_60.map((x) => Math.ceil((x * (seconds || 60)) / 60 / scoreScale(key) - 1e-6)) : starTargets(modeId, seconds, level));
}

/** 점수로 별 수 (0~3) */
export function starsFor(score, targets) {
  if (!targets) return 0;
  return targets.filter((x) => Number(score) >= x).length;
}

/** 다음 별까지: { stars, need, unit } (별 3개면 need 0). k = 보이는 점수 배율: 1이 아니면 '점'으로 말한다 */
export function nextStar(modeId, score, targets, k = 1) {
  const stars = starsFor(score, targets);
  if (!targets) return null;
  const unit = k === 1 ? STAR_RULES[modeId]?.unit || '점' : '점';
  return { stars, need: stars >= 3 ? 0 : Math.max(1, Math.ceil((targets[stars] - score) * k)), unit };
}

/** 별 칸 글자 ★★☆ */
export const starText = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

/** "3번만 더!" (단위마다 통째 문구: 번역 사전이 문구 하나로 알아보게) */
export function needText(need, unit) {
  if (unit === '번') return `${need}번만 더!`;
  if (unit === '박자') return `${need}박자만 더!`;
  return `${need}점만 더!`;
}
/** 결과: "다음 ★★★ 144점부터" */
export function nextFromText(stars, v, unit) {
  if (unit === '번') return `다음 ${stars} ${v}번부터`;
  if (unit === '박자') return `다음 ${stars} ${v}박자부터`;
  return `다음 ${stars} ${v}점부터`;
}
/** 플레이 중 안내 한 줄: "★★☆ 3번만 더!" (별 3개면 "★★★ 완벽해요!") */
export function starHint(modeId, score, targets, k = 1) {
  const s = nextStar(modeId, score, targets, k);
  if (!s) return '';
  return s.stars >= 3 ? `${starText(3)} 완벽해요!` : `${starText(s.stars)} ${needText(s.need, s.unit)}`;
}

/** 결과 한마디 */
export const STAR_WORDS = ['다음엔 별 하나!', '해냈어!', '잘했어!', '완벽한 도전!'];

// ---------- 보관 (이 기기, 사람마다). 게임과 난이도마다 가장 좋은 별 ----------
const KEY = 'puck-trainer.stars.v1';
export function loadStars(store = mine) {
  try { const v = JSON.parse(store?.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
export const starKey = (modeId, level) => `${modeId}.${modeLevel(modeId, level)}`;
/** 이번 판 별을 보관. 반환: { best, before, gained } (gained = 새로 늘어난 별 수) */
export function saveStars(modeId, level, stars, store = mine) {
  const all = loadStars(store), k = starKey(modeId, level), before = all[k] || 0;
  const best = Math.max(before, stars);
  if (best !== before) { all[k] = best; try { store?.setItem(KEY, JSON.stringify(all)); } catch { /* 저장 못 해도 게임은 계속 */ } }
  return { best, before, gained: best - before };
}
/** 이 게임의 가장 좋은 별 (난이도를 주면 그 난이도, 아니면 모든 난이도 중 최고) */
export function bestStars(modeId, level = null, all = loadStars()) {
  if (level) return all[starKey(modeId, level)] || 0;
  return Math.max(0, ...Object.entries(all).filter(([k]) => k.split('.')[0] === modeId).map(([, v]) => v));
}
/** 모은 별 합계 (게임과 난이도마다 최고 별의 합) */
export const totalStars = (all = loadStars()) => Object.values(all).reduce((s, v) => s + (Number(v) || 0), 0);

/** 결과에서 별 계산: result = game._buildResult() (mode, score, limit, level). 자유 연습과 중지한 판은 null */
export function resultStars(result) {
  const id = result?.mode?.id;
  if (!id || id === 'free' || result.reason === 'manual' || !findMode(id)) return null;
  if (result.v1) return result.v1.targets ? { stars: result.v1.stars, targets: result.v1.targets } : null; // 새 화면 게임: 화면의 별 기준
  const targets = starTargets(id, result.limit || result.elapsed, result.level);
  if (!targets) return null;
  return { stars: starsFor(result.score, targets), targets };
}
