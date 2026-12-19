// 코스 (2026-12-14 시안, 2026-12-19 시야 코스 뺌): 능력치 5개마다 게임 2~3개를 한 세트로 이어서 (한 코스 약 3분).
// 게임은 일반 게임과 코스 전용 게임(game.js COURSE_MODES, 같은 엔진의 변형)을 섞는다. 스틱이 퍽을 오래 덮는 동작(토 드래그, 풀백)은 넣지 않았다.
// 코스 기록은 랭킹과 최고 기록에는 넣지 않고, 능력치와 훈련 시간에는 넣는다 (2026-12-20 운영자 결정, main.js recordPlay).
// sec: 시간이 정해진 게임은 한 훈련의 길이(훈련이 여럿이면 훈련마다), 나머지(8자, 반응 타겟)는 판 길이
import { ABILITIES } from './ability.js';

export const COURSES = [
  { id: 'speed', name: '스피드 코스', sub: '손목을 빠르게, 짧은 터치', steps: [{ mode: 'quick', sec: 30 }, { mode: 'shuttle', sec: 90 }] },
  { id: 'react', name: '반응 코스', sub: '보이면 바로 출발', steps: [{ mode: 'reaction', sec: 60 }, { mode: 'signal', sec: 60 }, { mode: 'choice', sec: 60 }] },
  { id: 'control', name: '컨트롤 코스', sub: '돌면서도 퍽 지키기', steps: [{ mode: 'figure8', sec: 60 }, { mode: 'figure8v', sec: 60 }, { mode: 'shape', sec: 60 }] },
  { id: 'wide', name: '와이드 코스', sub: '퍽을 몸 밖까지 넓게', steps: [{ mode: 'widths', sec: 15 }, { mode: 'n2w', sec: 60 }, { mode: 'wide', sec: 20 }] },
  { id: 'sense', name: '센스 코스', sub: '순간 판단으로 빈자리 찾기', steps: [{ mode: 'arcade', sec: 90 }, { mode: 'collect', sec: 90 }] },
];

export const findCourse = (id) => COURSES.find((c) => c.id === id) || null;

/**
 * 코스 한 번의 길이(초). minutes(1, 3, 5)를 주면 게임마다 그 시간 (2026-12-19 운영자 결정: 5분 = 2게임 10분, 1분 = 2게임 2분).
 * 주지 않으면 계획한 기본 길이 (오늘의 연습): stagesOf(modeId) = 그 게임의 훈련 수 (없으면 1)
 */
export const courseSeconds = (c, stagesOf = () => 1, minutes = 0) => (minutes ? c.steps.length * minutes * 60 : c.steps.reduce((s, st) => s + st.sec * (stagesOf(st.mode) || 1), 0));
/** 코스 안 게임 하나의 전체 길이(초): 고른 시간 그대로. 골드 러시 보너스는 30초 그대로, minutes 가 0(오늘의 연습)이면 계획 길이 x 훈련 수 */
export const courseStepSec = (st, minutes = 0, stages = 1) => (st.bonus ? st.sec : minutes ? minutes * 60 : st.sec * stages);

/**
 * 게임 고르기 코스 칸 (2026-12-14 운영자 요청): 코스 6개를 육각형 꼭짓점 자리에 (위 = 스피드, 오른쪽 위 = 반응, 오른쪽 아래 = 컨트롤,
 * 아래 = 와이드, 왼쪽 아래 = 시야, 왼쪽 위 = 센스). 가운데 = 내 능력치 육각형 + 퍽 대기. 자유 연습은 빼고, 커뮤니티는 제목 줄 단추로.
 * 자리는 CSS grid-area 이름(셀 id, 가운데는 wait)으로 정한다. 순서는 화면 읽기 순서
 */
export const COURSE_CELLS = ['speed', 'sense', 'react', 'wait', 'control', 'wide']; // 시야 코스는 2026-12-19 뺌

/** 코스 결과 요약: 게임별 점수와 합계 */
export function courseSummary(results) {
  const main = results.filter((r) => !r.bonus); // 골드 러시 보너스는 합계와 별에서 뺀다
  const total = main.reduce((s, r) => s + (Number(r.score) || 0), 0);
  return { total, games: main.length };
}

/** 골드 러시 (2026-12-14 회의 합의): 코스 끝에 붙는 30초 보너스. 코인 모으기를 그대로 쓰고, 합계와 별에는 넣지 않는다 (즐거운 마무리) */
export const GOLD_RUSH = { mode: 'collect', sec: 30, bonus: true };
/** 코스에서 실제로 할 게임들: 코인 모으기가 이미 있는 코스(센스)는 보너스 없이 */
export const courseSteps = (def) => (def.steps.some((s) => s.mode === GOLD_RUSH.mode) ? def.steps.slice() : [...def.steps, GOLD_RUSH]);

/**
 * 게임 고르기 가운데의 작은 능력치 그림(오각형, SVG). res: computeAbilities 결과 (없으면 빈 그림).
 * 꼭짓점 순서는 ABILITIES (스피드부터 시계 방향). 가장 약한 능력은 파란 점으로
 */
export function hexMini(res) {
  const n = ABILITIES.length, C = 50, R = 34, ang = (i) => ((i * (360 / n) - 90) * Math.PI) / 180; // 능력 5개 = 오각형
  const at = (i, v) => { const r = (R * Math.max(0, Math.min(100, v || 0))) / 100; return [C + r * Math.cos(ang(i)), C + r * Math.sin(ang(i))]; };
  const poly = (vals) => vals.map((v, i) => at(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');
  const list = res?.list || ABILITIES.map((a) => ({ ...a, value: null }));
  const ring = `<polygon class="hx-ring" points="${poly(list.map(() => 100))}" />`;
  const mid = `<polygon class="hx-ring mid" points="${poly(list.map(() => 50))}" />`;
  const has = list.some((x) => x.value != null);
  const cur = has ? `<polygon class="hx-cur" points="${poly(list.map((x) => x.value || 0))}" />` : '';
  const weak = has && res?.weakest ? list.findIndex((x) => x.id === res.weakest.id) : -1; // 기록이 없으면 약한 능력 표시 없음
  const dots = list.map((x, i) => {
    const [px, py] = at(i, 100);
    return `<circle class="hx-tip${i === weak ? ' weak' : ''}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${i === weak ? 3.4 : 2}" />`;
  }).join('');
  return `<svg class="hx" viewBox="0 0 100 100" aria-hidden="true">${ring}${mid}${cur}${dots}</svg>`;
}
