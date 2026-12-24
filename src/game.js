// 게임/트레이닝 로직. 좌표는 바닥 정규화 좌표 (u: 0..1 가로, v: 0..1 세로)
import { Arcade, SCORE_MULT } from './arcade.js';
import { clockNow } from './clock.js';
import { C } from './theme.js';

// timed: 제한 시간(1·3·5분 선택) 동안의 점수로 겨루는 모드. 목숨 없음 — 충돌은 감점.
// 퍽 피하기(obstacle)와 장애물 숲(gauntlet)은 2026-12-19 목록에서 뺐다 (판정 코드는 코인 모으기 등이 같이 써서 남김)
export const MODES = [
  { id: 'arcade', name: '아케이드', en: 'Arcade', duration: 0, timed: true, levels: true,
    desc: '내 퍽을 좌우로 움직여 빨간 퍽을 피하고 코인을 모아요.' },
  { id: 'wide', name: '와이드 드리블', en: 'Wide Dribble', duration: 0, timed: true, stages: 3,
    desc: '좌우 끝까지 넓게, 3가지 훈련을 이어서.' },
  { id: 'figure8', name: '8자 드리블', en: 'Figure 8', duration: 45, levels: true,
    desc: '두 콘 사이를 8자로 돌며 게이트 통과.' },
  { id: 'quick', name: '퀵 핸즈', en: 'Quick Hands', duration: 0, timed: true, stages: 3,
    desc: '오른쪽 → 앞쪽 → 왼쪽. 세 구역에서 퍽을 빠르게 좌우로 움직여요.' },
  { id: 'reaction', name: '반응 타겟', en: 'Reaction Target', duration: 30, levels: true,
    desc: '나타나는 타겟으로 최대한 빨리 이동. 빨리 출발할수록 점수가 높아요.' },
  { id: 'free', name: '자유 연습', en: 'Free Practice', duration: 0, levels: true,
    desc: '번호를 놓아 나만의 코스로 연습.' },
];

/**
 * 코스 전용 게임 (2026-12-14 시안, 능력치 5개마다 2~3개씩 묶은 코스에서만 고른다. 랭킹·능력치에는 넣지 않는다).
 * kind: 같은 판정 엔진 (wide 구역 터치, reaction 타겟, figure8 게이트와 콘, obstacle 날아오는 퍽). 스틱이 퍽을 오래 덮는 동작(토 드래그, 풀백)은 넣지 않았다
 */
export const SHUTTLE_DRILLS = [{ label: '좁은 왕복', seq: null, endX: 0.33 }];
export const TEMPO_DRILLS = [{ label: '박자 드리블', seq: null, endX: 0.3, beat: true }];
export const WIDTH_DRILLS = [{ label: '폭 1', seq: null, endX: 0.36 }, { label: '폭 2', seq: null, endX: 0.28 }, { label: '폭 3', seq: null, endX: 0.2 }, { label: '폭 4', seq: null, endX: 0.1375 }];
/** 좁게 넓게 (2026-12-15): 똑딱 박자(1초)마다 한 칸. 가운데 두 칸(5, 6)을 좁게 오가다 끝(1, 10)으로 넓게. 운영자 순서 3,2,3,1,3,2,3,2,4,2 (1=왼쪽 끝, 2=가운데 왼쪽, 3=가운데 오른쪽, 4=오른쪽 끝) */
export const N2W_DRILLS = [{ label: '좁게 세 번, 넓게 한 번', seq: [6, 5, 6, 1, 6, 5, 6, 5, 10, 5], beat: true, beatS: 1 }];
export const COURSE_MODES = [
  { id: 'shuttle', kind: 'wide', course: true, name: '좁은 왕복', en: 'Quick Shuttle', duration: 0, timed: true, stages: 1, drills: SHUTTLE_DRILLS,
    desc: '가운데 가까운 두 구역을 최대한 빠르게 오가요.' },
  { id: 'signal', kind: 'reaction', course: true, name: '신호 출발', en: 'Go Signal', duration: 0, timed: true,
    desc: '가운데 원에서 기다리다 파란 신호가 뜨면 바로 출발.' },
  { id: 'choice', kind: 'reaction', course: true, name: '진짜 타겟', en: 'Pick the Target', duration: 0, timed: true,
    desc: '가운데 흰 점이 있는 파란 타겟만 찍어요. 닮은 가짜는 건드리지 마세요.' },
  { id: 'figure8v', kind: 'figure8', course: true, name: '세로 8자', en: 'Vertical 8', duration: 0, timed: true,
    desc: '앞뒤로 놓인 두 콘을 8자로 돌아요.' },
  { id: 'shape', kind: 'figure8', course: true, name: '모양 따라가기', en: 'Shape Trace', duration: 0, timed: true,
    desc: '삼각형, V자, L자, 네모 순서로 점을 이어요.' },
  { id: 'widths', kind: 'wide', course: true, name: '네 가지 폭', en: 'Four Widths', duration: 0, timed: true, stages: 4, drills: WIDTH_DRILLS,
    desc: '좌우 폭을 네 단계로 넓혀 가요.' },
  { id: 'n2w', kind: 'wide', course: true, name: '좁게 넓게', en: 'Narrow to Wide', duration: 0, timed: true, stages: 1, drills: N2W_DRILLS,
    desc: '똑딱 박자에 맞춰 가운데에서 좁게 세 번, 끝까지 넓게 한 번.' },
  { id: 'collect', kind: 'obstacle', course: true, name: '코인 모으기', en: 'Coin Run', duration: 0, timed: true,
    desc: '천천히 오는 빨간 퍽을 피하며 노란 코인을 모아요.' },
];
/** 일반 게임과 코스 전용 게임에서 찾기 */
/**
 * 뺀 게임 (2026-12-19): 게임 고르기, 코스, 랭킹, 챌린지 어디에도 나오지 않는다. 판정 코드는 코인 모으기 등이 같이 쓰고,
 * 예전 기록의 이름을 읽거나 시험할 때만 findMode 로 찾는다 (앱은 목록에 있는 게임만 setMode 한다)
 */
export const RETIRED_MODES = [
  // 박자 드리블: 2026-12-19 스피드 코스에서 뺌 (새 화면 1차에 들지 않음, 운영자 결정). 예전 기록과 링크 때문에 남겨 둠
  { id: 'tempo', kind: 'wide', course: true, retired: true, name: '박자 드리블', en: 'Tempo Dribble', duration: 0, timed: true, stages: 1, drills: TEMPO_DRILLS,
    desc: '똑딱 소리에 맞춰 좌우 구역을 번갈아 찍어요. 점점 빨라져요.' },
  { id: 'obstacle', name: '퍽 피하기', en: 'Dodge', duration: 0, timed: true, levels: true, retired: true,
    desc: '네 변에서 날아오는 빨간 퍽을 피하세요.' },
  { id: 'gauntlet', kind: 'figure8', course: true, name: '장애물 숲', en: 'Gauntlet', duration: 0, timed: true, gateK: 1.5, retired: true,
    desc: '흩어진 콘을 건드리지 않고 위아래 문을 오가요.' },
];
export const findMode = (id) => MODES.find((x) => x.id === id) || COURSE_MODES.find((x) => x.id === id) || RETIRED_MODES.find((x) => x.id === id);
/** 판정 엔진 이름 (코스 전용 게임은 kind, 나머지는 id 그대로) */
export const modeKind = (id) => { const m = findMode(id); return m?.kind || m?.id || id; };

export const PLAY_MINUTES = [1, 3, 5];
export const DODGE_HIT_PENALTY = 50;
/**
 * 난이도 (levels: true 인 모드 = 아케이드·퍽 피하기·8자 드리블·반응 타겟·자유 연습. 와이드·퀵 핸즈는 없음).
 * 아케이드·퍽 피하기는 퍽 수·속도가, 8자·반응 타겟·자유 연습은 목표 크기(ZONE_SCALE)가 바뀐다
 */
export const LEVELS = [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']];
export const levelLabel = (lv) => (LEVELS.find(([k]) => k === lv) || LEVELS[1])[1];
/** 이 모드의 난이도 ('normal' | 'easy' | 'hard'). 난이도가 없는 모드는 항상 'normal' */
export const modeLevel = (modeId, level) => ((findMode(modeId)?.levels || V1_MODES.has(modeId)) && (level === 'easy' || level === 'hard') ? level : 'normal');
/**
 * 랭킹 키: 시간제 모드는 시간별로, 투명 모드는 일반과 따로, 난이도는 쉬움·어려움만 따로 집계
 * (예: arcade@60, arcade@60-inv, arcade@60-hard, arcade@60-inv-easy). 보통은 예전 키 그대로라 기존 기록이 이어진다.
 * community.js 의 bragKey 도 같은 규칙 (2026-11-29 부터 기록 자랑도 난이도별)
 */
/**
 * 새 게임 화면(1차 완성 시안, play/v1/)으로 하는 게임 (2026-12-19 운영자 결정: 시안 규칙대로, 랭킹은 새로).
 * 규칙과 점수가 달라져 랭킹 키는 v2_ 로 새로 시작한다 (예: v2_arcade@60). 판 길이가 정해진 게임은 늘 @초를 붙인다.
 * 난이도(2026-12-19 밤): 쉬움은 목표 1.2배, 퍽 0.85배 속도, 어려움은 목표 0.85배, 퍽 1.15배 속도 (play/v1/common/rules.js LV_SIZE, LV_SPEED).
 * 랭킹은 예전처럼 쉬움, 어려움만 꼬리(-easy, -hard)로 따로 모은다. 점수 배율은 없다 (게임 화면 점수 그대로).
 */
export const V1_MODES = new Set(['arcade', 'collect', 'quick', 'shuttle', 'widths', 'n2w', 'wide', 'reaction', 'signal', 'choice', 'figure8', 'figure8v', 'shape']);
for (const m of [...MODES, ...COURSE_MODES]) if (V1_MODES.has(m.id)) m.levels = true; // 새 화면 게임은 모두 난이도가 있다
export const rankKey = (modeId, seconds, invisible = false, level = 'normal') => {
  const m = findMode(modeId);
  const lv = modeLevel(modeId, level);
  if (V1_MODES.has(modeId)) return `v2_${modeId}@${m?.timed && seconds ? seconds : 60}${invisible ? '-inv' : ''}${lv === 'normal' ? '' : `-${lv}`}`;
  return (m?.timed ? `${modeId}@${seconds}` : modeId) + (invisible ? '-inv' : '') + (lv === 'normal' ? '' : `-${lv}`);
};

/**
 * 점수 기준 하나로 맞추기: 게임마다 원래 점수(원점수)의 크기가 달랐다 (8자 드리블 수십 점, 퍽 피하기 1분 1000점 안팎).
 * 화면에 보이는 점수 = 원점수 × 배율(랭킹 키마다). 1분(한 판)·보통에서 잘한 판이 100점대 후반이고, 시간(1·3·5분 = 1 : 2.1 : 2.9)과
 * 난이도(쉬움·보통·어려움 = 1 : 1.15 : 1.3)에 따라 길고 어려울수록 커져 최대 500점대.
 * 원점수는 그대로 저장·비교한다 (랭킹·최고 기록·자랑 글은 같은 키 안에서만 비교하므로 순서가 그대로) — 보일 때만 배율을 곱한다.
 * 그래서 예전에 플레이한 기록도 보일 때 같은 기준으로 낮춰지거나 높여진다.
 * 기본 배율은 베타 랭킹의 실제 상위 기록으로 맞췄다 (아케이드 1분 200~365, 퍽 피하기 1분 935~1010, 와이드 1분 158~239, 8자 10~28, 반응 타겟 5~42)
 */
/**
 * 새 화면 13게임의 보이는 점수 (2026-12-22 운영자: 게임끼리 점수대를 맞추기). 보이는 점수 = 게임 화면 원점수 × 정수 배수.
 * 자동 조종 1분이 123~559점으로 벌어져 있던 것을 배수로 350~560점에 모았다. 1분, 보통에서 40, 70, 100점이 별 1, 2, 3개 (play/v1/common/rules.js STARS)
 * 저장하고 비교하는 것은 원점수 그대로라 예전 기록과 순위가 그대로다. 시간과 난이도마다 랭킹은 따로
 */
export const V1_SCALE = { arcade: 1, collect: 1, reaction: 1, choice: 1, quick: 2, shuttle: 2, n2w: 2, figure8v: 2, widths: 3, wide: 3, figure8: 3, shape: 3, signal: 3 };
export const SCORE_TIME = { 60: 1, 180: 2.1, 300: 2.9 };
export const SCORE_LEVEL = { easy: 1, normal: 1.15, hard: 1.3 };
// 게임별 기본 배율: 1분(시간이 정해진 게임은 한 판)·쉬움(난이도 없는 게임과 8자·반응 타겟은 보통) 원점수 1점 -> 보이는 점수
export const SCORE_BASE = { arcade: 0.7, obstacle: 0.15, wide: 0.713, quick: 0.437, figure8: 6, reaction: 4 };
const LEGACY_QUICK_SCALE = 4; // 예전 퀵 핸즈(20초 한 판, 시간 없는 키 'quick') 기록

/** 랭킹 키(rankKey)의 점수 배율. 모르는 키·자유 연습은 1 */
export function scoreScale(key) {
  const v2 = /^v2_([a-z0-9]+)@/.exec(String(key || ''));
  if (v2) return V1_SCALE[v2[1]] || 1;
  const m = /^([a-z0-9]+)(?:@(\d+))?(-inv)?(?:-(easy|hard))?$/.exec(String(key || ''));
  if (!m) return 1;
  const id = m[1], sec = m[2] ? Number(m[2]) : 0, lv = m[4] || 'normal';
  const base = SCORE_BASE[id];
  if (id === 'free') return SCORE_LEVEL[lv] / SCORE_LEVEL.normal; // 자유 연습: 보통 기록은 그대로, 쉬움은 조금 낮게, 어려움은 조금 높게
  if (!base) return 1;
  if (id === 'quick' && !sec) return LEGACY_QUICK_SCALE;
  // 원점수는 시간에 비례해 쌓이므로 분으로 나눈 뒤 시간 배율을 곱한다 (시간이 정해진 게임·예전 키는 1)
  const min = sec / 60 || 1, time = (SCORE_TIME[sec] ?? min) / min;
  if (id === 'arcade') return (base * time * SCORE_LEVEL[lv]) / (SCORE_MULT[lv] || 1); // 아케이드 원점수에는 난이도 배율이 이미 들어 있다
  if (id === 'obstacle') return base * time * SCORE_LEVEL[lv];
  // 8자·반응 타겟: 기본 배율은 보통 기준 (난이도가 생기기 전 기록 = 보통 키 그대로). 쉬움·어려움은 같은 1 : 1.15 : 1.3 비율로
  if (id === 'figure8' || id === 'reaction') return (base * time * SCORE_LEVEL[lv]) / SCORE_LEVEL.normal;
  return base * time; // 와이드·퀵 핸즈 (난이도 없음)
}

/**
 * 목표 크기 난이도 (8자 드리블 게이트 · 반응 타겟 · 자유 연습 포인트): 지름 기준 쉬움 2배 · 보통 1.5배 · 어려움 1배(예전 크기).
 * 그린 원이 곧 판정 범위다 — 커진 원에 퍽 원이 30% 걸치면 통과 (= 예전 작은 원 근처만 가도 닿은 것)
 */
export const ZONE_SCALE = { easy: 2, normal: 1.5, hard: 1 };
export const ZONE_MODES = new Set(['figure8', 'reaction', 'free']);
/** 이 모드·난이도의 목표 크기 배율 (목표 크기 난이도가 없는 모드는 1) */
export const zoneScale = (modeId, level) => (ZONE_MODES.has(modeKind(modeId)) ? ZONE_SCALE[modeLevel(modeId, level)] : 1);

/** 보이는 점수 = 원점수 × 배율 (반올림, 0 아래 없음). key: 랭킹 키 */
export const shownScore = (key, raw) => Math.max(0, Math.round((Number(raw) || 0) * scoreScale(key)));

/**
 * 와이드 드리블의 3가지 훈련 (고른 시간만큼 하나씩 이어서).
 * 판(평면 경기장) 가로를 10칸으로 나눠 왼쪽 끝 = 1번, 오른쪽 끝 = 10번. seq 가 없으면 좌우 끝 구역을 번갈아 터치.
 */
export const WIDE_DRILLS = [
  { label: '좌우 끝', seq: null },
  { label: '양 끝 짧은 터치', seq: [1, 2, 1, 10, 9, 10] },
  { label: '양 끝과 가운데', seq: [1, 2, 1, 6, 5, 10, 9, 10, 5, 6] },
];
/** 훈련마다 시작 전 퍽을 가운데 구역에 이만큼(초) 계속 둬야 시작. 그동안 게임 시계는 멈춤 */
export const WIDE_HOLD_SEC = 3;
export const WIDE_HOLD_R = 0.06; // 가운데 대기 동그라미 반지름 (경기장 가로 대비). 판정은 조금 넉넉하게 1.25배
export const WIDE_LANES = 10;
export const WIDE_BAND = 0.6;   // 구역 높이 (경기장 세로 대비, 위아래 가운데)
export const WIDE_END = { x: 0.1375, w: 0.065 }; // 훈련 1의 끝 구역 (0.105~0.17): 안쪽 선(0.17)은 그대로 두고 폭만 절반
/** 와이드 칸 사이 틈 (경기장 가로 대비): 붙은 두 칸을 한 번에 읽지 않게 칸마다 이만큼 띄워 그린다 (판정도 같은 칸) */
export const WIDE_GAP = 0.02;
/** 한 칸을 읽은 뒤 다음 칸을 읽기까지 쉬는 시간(ms): 경계에서 흔들려도 두 칸이 연달아 읽히지 않게 */
export const WIDE_REARM_MS = 120;
/** n번 칸의 가로 가운데 (1 ~ 10) */
export const laneX = (n) => (n - 0.5) / WIDE_LANES;

export const PUCK_R = 0.0125; // 내 퍽(잉크 정원) 반지름 = 목표 판정에 쓰는 크기 (경기장 가로 대비). 예전(0.025)의 절반 — 구역이 겹쳐 읽히지 않게
const CONE_R = 0.045;
// 8자 콘 충돌: 확실한 자리(추적기 confident)가 같은 콘에 이만큼 연속 프레임 닿아야 감점 (한 프레임 튄 값으로 감점하지 않게)
export const CONE_CONFIRM = 2;
// 지나간 선분으로 판정할 때 앞뒤 자리가 이 시간 안이어야 잇는다: 한두 장 놓친 것은 잇고, 그보다 오래 못 본 사이를 지나갔다고 득점하지 않는다 (2026-12-17)
export const SEG_GAP_MS = 120;
const SEG_MAX = 0.15;                  // 추적이 튄 큰 점프는 선분으로 보지 않음 (경기장 폭)
// 목표 지점 크기 (경기장 가로 대비): 예전의 절반 = 어려움 크기. 쉬움·보통은 ZONE_SCALE 배 (game.zoneK)
export const TARGET_DRAW_R = 0.02125; // 반응 타겟 원 반지름 (예전의 절반)
const REACT_APPROACH = 0.4;       // 타겟 쪽으로 이만큼(폭/초) 빠르게 다가가기 시작하면 '반응'
export const GATE_DRAW_R = 0.01875; // 8자 게이트 원 반지름 (예전의 절반)
export const F8_HOLD_R = 0.055;     // 8자 시작 대기 원 반지름 (가운데). 판정은 1.25배
export const F8_HOLD_SEC = 3;       // 가운데 원에 퍽을 둔 채로 3초(3·2·1을 세며 원이 차오름) -> 시작. 그동안 게임 시계는 멈춤
const F8_CONES = [0.3, 0.7];       // 두 콘의 가로 위치 (세로는 가운데)
/**
 * 퀵 핸즈 박스 (경기장 가로·세로 대비). 예전 가운데 박스(0.272 × 0.4)의 2/3 — 세 방향으로 옮겨 다니도록 작게 —
 * 를 가로·세로 1.3배 (2026-11-29: 작아서 박스 안에 머물기 어려웠음). 세 자리 모두 판 안에 들어간다
 */
export const QUICK_SCALE = 1.3;
export const QUICK_BOX = { w: 0.272 * (2 / 3) * QUICK_SCALE, h: 0.4 * (2 / 3) * QUICK_SCALE };
/**
 * 퀵 핸즈 3세트: 고른 시간(1·3·5분)씩 플레이어 기준 3시 → 12시 → 9시 방향 박스에서 (= 한 사이클). x = 경기장 가로, y = 세로(A배) 비율.
 * 3시 = 오른쪽, 9시 = 왼쪽 (거울 화면이라 플레이어의 오른쪽이 화면 오른쪽).
 * 12시 = 화면 위쪽 = 영역의 바깥쪽 앞 (카메라 쪽으로 밀면 내 퍽이 위로 가므로, 몸에서 먼 쪽 — 실제 퍽은 카메라 가까운 쪽).
 * 바로 앞(몸쪽, 6시)이 아니다 (2026-11-30 운영자: '양쪽과 바로 앞 말고 영역 바깥쪽 앞쪽'. 11-25 에 6시로 바꾼 것을 되돌림)
 */
export const QUICK_SETS = [
  { label: '3시 방향', x: 0.75, y: 0.5 },
  { label: '12시 방향', x: 0.5, y: 0.25 },
  { label: '9시 방향', x: 0.25, y: 0.5 },
];

/**
 * 목표 통과 판정: 내 퍽(원)과 목표(원·사각형)가 겹친 넓이가 둘 중 작은 쪽 넓이의 이만큼 이상이면 통과.
 * 점 하나(퍽 가운데)가 아니라 화면에 보이는 퍽 원 전체로 본다 — 퍽이 목표에 걸치기만 해도 인정
 */
export const HIT_OVERLAP = 0.3;

/** 두 원(반지름 r1·r2, 가운데 거리 d)이 겹친 넓이 */
export function circleOverlap(d, r1, r2) {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a = Math.acos(Math.min(1, Math.max(-1, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1))));
  const b = Math.acos(Math.min(1, Math.max(-1, (d * d + r2 * r2 - r1 * r1) / (2 * d * r2))));
  return r1 * r1 * (a - Math.sin(2 * a) / 2) + r2 * r2 * (b - Math.sin(2 * b) / 2);
}

const _reach = new Map();
/** 두 원이 (작은 쪽 넓이 대비) frac 이상 겹치는 가장 먼 가운데 거리. 이 거리보다 가까우면 통과 */
export function overlapReach(r1, r2, frac = HIT_OVERLAP) {
  const key = `${r1}|${r2}|${frac}`;
  let d = _reach.get(key);
  if (d !== undefined) return d;
  const need = frac * Math.PI * Math.min(r1, r2) ** 2;
  let lo = Math.abs(r1 - r2), hi = r1 + r2;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (circleOverlap(m, r1, r2) >= need) lo = m; else hi = m; }
  if (_reach.size > 200) _reach.clear();
  _reach.set(key, lo);
  return lo;
}

/** 원(가운데 c, 반지름 r)과 사각형 z(가운데 x·y, 너비 w, 높이 h)가 겹친 넓이 (세로로 잘라 더함) */
export function discRectOverlap(c, r, z, n = 32) {
  const x0 = Math.max(c.x - r, z.x - z.w / 2), x1 = Math.min(c.x + r, z.x + z.w / 2);
  if (!(x1 > x0)) return 0;
  const y0 = z.y - z.h / 2, y1 = z.y + z.h / 2, dx = (x1 - x0) / n;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * dx, hh = Math.sqrt(Math.max(0, r * r - (x - c.x) ** 2));
    s += Math.max(0, Math.min(c.y + hh, y1) - Math.max(c.y - hh, y0));
  }
  return s * dx;
}

/** 사각형 목표 판정: 내 퍽 원이 사각형과 (작은 쪽 넓이 대비) frac 이상 겹치면 true */
export const discInRect = (c, r, z, frac = HIT_OVERLAP) => discRectOverlap(c, r, z) >= frac * Math.min(Math.PI * r * r, z.w * z.h);

/** 선분 a→b 가 상자 [x0,x1]×[y0,y1] 를 지나는지 (한 프레임 사이에 빠르게 지나쳐도 인정) */
export function segHitsBox(a, b, [x0, x1, y0, y1]) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

/**
 * 와이드 구역의 판정 상자: 퍽 가운데(점)가 파란 구역 안에 들어가면 인정.
 * 양 끝 구역(edge)은 바깥(벽 쪽)으로 끝까지 — 안쪽 선만 넘으면 더 밀어도 인정
 */
export function wideHitBox(z) {
  return [z.edge === 'L' ? -1 : z.x - z.w / 2, z.edge === 'R' ? 2 : z.x + z.w / 2, z.y - z.h / 2, z.y + z.h / 2];
}

/** 반응 타겟 하나 (평면 좌표: 세로는 A배. 무작위 자리. r: 난이도에 맞춘 반지름) */
const newTarget = (A = 1, r = TARGET_DRAW_R) => ({ x: rand(0.12, 0.88), y: rand(0.15, 0.85) * A, r, born: clockNow(), lastD: null, lastAt: 0, approachN: 0, approachAt: 0 });

/** 8자 방향: 가운데에서 어느 콘으로 먼저 가는지(L/R) × 콘을 위·아래 어느 쪽부터 도는지(up/down) */
export const FIGURE8_DIRS = ['L-up', 'L-down', 'R-up', 'R-down'];
/**
 * 8자 코스의 게이트 순서. 가운데에서 출발해 첫 콘을 위(또는 아래)부터 한 바퀴 돌고 가운데로,
 * 가운데를 엇갈려 지나 반대쪽 콘도 같은 쪽(위 또는 아래)부터 돌아 가운데로 = 8자 한 바퀴
 */
export function figure8Waypoints(dir = 'L-up') {
  const [side, turn] = FIGURE8_DIRS.includes(dir) ? dir.split('-') : ['L', 'up'];
  const [first, second] = turn === 'down' ? [0.78, 0.22] : [0.22, 0.78];
  const loop = (cx, end) => [{ x: 0.5, y: 0.5 }, { x: cx, y: first }, { x: end, y: 0.5 }, { x: cx, y: second }];
  const left = loop(F8_CONES[0], 0.1), right = loop(F8_CONES[1], 0.9);
  return side === 'R' ? [...right, ...left] : [...left, ...right];
}

/** 세로 8자: 가로 8자 코스를 돌려 앞뒤로 (콘은 가운데 세로줄 위아래). 평면 세로 A 에 맞춰 x 는 좁게 */
export function figure8VWaypoints(A = 1) {
  return figure8Waypoints('L-up').map((p) => ({ x: 0.5 + (p.y - 0.5) * 0.55, y: (0.5 + (p.x - 0.5)) * A }));
}
/** 모양 따라가기: 한 바퀴마다 다음 모양 (평면 비율, 세로는 A배) */
export const SHAPES = [
  { label: '삼각형', pts: [[0.5, 0.2], [0.75, 0.8], [0.25, 0.8]] },
  { label: 'V자', pts: [[0.25, 0.2], [0.5, 0.8], [0.75, 0.2], [0.5, 0.8]] },
  { label: 'L자', pts: [[0.3, 0.2], [0.3, 0.8], [0.72, 0.8], [0.3, 0.8]] },
  { label: '네모', pts: [[0.3, 0.22], [0.7, 0.22], [0.7, 0.78], [0.3, 0.78]] },
];
/** 장애물 숲 콘이 좌우로 오가는 빠르기 (game.js 의 움직이는 콘: 한 번 오가는 데 2.2/speed 초) */
/** 장애물 숲 고깔 크기 배율 (2026-12-15: 너무 커 보여 조금 작게. 그림과 충돌 판정이 같이 작아진다) */
export const GAUNTLET_CONE_K = 0.82;
export const GAUNTLET_DRIFT = { easy: 0.25, normal: 0.4, hard: 0.6 };
/** 두 움직이는 콘(가로 선분)이 가장 가까워지는 거리 */
const driftGap = (a, b) => Math.hypot(Math.max(0, Math.abs(a.baseX - b.baseX) - a.amp - b.amp), a.y - b.y);
/**
 * 장애물 숲: 위아래 문 사이 가운데 띠에 콘 n개. 콘마다 좌우로 천천히 오간다 (2026-12-14: 계속 바뀌는 게 더 재미있게).
 * 오가는 범위끼리도 떨어지고(겹쳐 보이지 않게), 지금 퍽 자리는 오가는 범위 전체가 피한다. drift = 빠르기 (0이면 가만히)
 */
export function gauntletCones(A = 1, n = 6, avoid = null, drift = GAUNTLET_DRIFT.normal) {
  let best = [];
  for (let round = 0; round < 30 && best.length < n; round++) { // 앞에 놓은 콘 때문에 자리가 막히면(가끔 5개) 처음부터 다시 흩는다
    const out = [];
    for (let tries = 0; out.length < n && tries < 400; tries++) {
      const amp = drift > 0 ? rand(0.02, 0.04) : 0;
      const x = rand(0.15 + amp, 0.85 - amp);
      const c = { x, baseX: x, amp, phase: rand(0, Math.PI * 2), speed: drift, y: rand(0.28, 0.72) * A, r: CONE_R * GAUNTLET_CONE_K, moving: drift > 0, hitUntil: 0 };
      if (out.some((o) => dist(o, c) < 0.16 || driftGap(o, c) < 0.1)) continue;
      if (avoid && coneDist(avoid, c) < 0.14) continue;
      out.push(c);
    }
    if (out.length > best.length) best = out;
  }
  return best;
}
/** 장애물 숲 문: 위(top) 또는 아래 끝 띠의 아무 가로 자리 (지날 때마다 새 자리). 판 구석의 방향 글자와 겹치지 않게 가로는 0.2~0.8 */
export function gauntletGate(A = 1, top = true, prevX = null) {
  let x = rand(0.2, 0.8);
  for (let i = 0; i < 8 && prevX !== null && Math.abs(x - prevX) < 0.15; i++) x = rand(0.2, 0.8); // 같은 자리 근처는 피한다
  return { x, y: (top ? rand(0.08, 0.12) : rand(0.88, 0.92)) * A };
}
/** 박자 드리블: 박자 간격(초). 1초에서 8박마다 0.05초씩 빨라지고 0.5초 아래로는 안 간다 (카메라로 퍽을 읽는 속도를 생각해 너무 빠르지 않게) */
export const tempoPeriod = (beats) => Math.max(0.5, 1 - 0.05 * Math.floor(beats / 8));
/** 신호 출발: 신호가 뜰 수 있는 자리 (평면 비율) */
const SIGNAL_SPOTS = [[0.15, 0.5], [0.85, 0.5], [0.25, 0.2], [0.75, 0.2], [0.25, 0.8], [0.75, 0.8]];
const HOME_R = 0.055; // 신호 출발 가운데 원
/** 인식 보호: 퍽을 이만큼(초) 넘게 못 찾으면 게임을 멈춘다. 다시 보이면 READY_S 뒤 이어서 */
export const LOST_PAUSE_S = 1.2, READY_S = 1;
/**
 * 콤보와 피버 (2026-12-14, ChatGPT 회의 합의). 성공이 이어지면 콤보가 늘고, 확실한 실수(확실한 위치로 판정한 충돌, 회색 터치, 박자 놓침)에만 끊긴다.
 * 확실하게 추적되는 동안 COMBO_GAP_S 넘게 성공이 없어도 끊긴다 (인식이 흔들리거나 멈춘 시간은 세지 않음).
 * 10콤보마다 보호막 1개(최대 1개, 실수 한 번을 막음)와 피버 FEVER_S 초. 피버는 연출만 하고 점수, 별, 랭킹, 능력치에는 아무것도 더하지 않는다
 */
export const COMBO_GAP_S = 3.5, FEVER_EVERY = 10, FEVER_S = 7;

/** 퍽 피하기 빨간 퍽 속도 (평면 폭/초): 난이도와 상관없이 모두 같다. 예전 가장 느린 퍽(쉬움 최저) 빠르기 (2026-12-14: 너무 빠르다는 운영자 의견) */
export const FLY_SPEED = 0.18;
/** 코인 모으기: 동시에 나오는 빨간 퍽 최대 수 (2026-12-14 운영자 요청) */
export const COLLECT_RED = { easy: 5, normal: 7, hard: 10 };
/** 코인 모으기 점수: 코인 하나 +10, 빨간 퍽에 닿으면 −20 (시작 전 안내와 점수 계산이 같은 값을 쓴다) */
export const COLLECT_COIN = 10, COLLECT_HIT = 20;
/**
 * 반응 타겟 한 개의 원점수 (2026-12-14): 반응 시간에 비례. 0.1초 이하 10점, 0.1초 늦을 때마다 1점씩 줄고, 1초가 넘으면 1점.
 * 예전 식(10 − 8×반응)과 흔한 반응 0.3~0.6초에서 같은 점수라 기록을 그대로 비교할 수 있다
 */
/**
 * 진짜 타겟의 가짜 (2026-12-14 운영자 요청: 회색 대신 진짜와 살짝 다른 모양, 집중해서 골라내는 훈련).
 * 진짜 = 빨간 원 + 가운데 흰 점. 가짜는 한 가지만 다르다: ring 가운데가 비었음, edge 검은 테두리, inkdot 가운데 검은 점, nodot 가운데 점 없음, bigdot 흰 점이 큼.
 * 쉬움은 잘 보이는 차이 1개, 보통 2개, 어려움은 작은 차이 3개
 */
export const DECOY_LOOKS = { easy: ['ring', 'edge'], normal: ['ring', 'edge', 'inkdot', 'nodot'], hard: ['inkdot', 'nodot', 'bigdot'] };
export const DECOY_COUNT = { easy: 1, normal: 2, hard: 3 };
export const DECOY_PENALTY = 3;
export const reactPoints = (rt) => Math.max(1, Math.min(10, Math.round(11 - rt * 10)));
const DIFF = {
  // 퍽 피하기는 난이도마다 나오는 퍽 수만 다르다 (flyers 처음 수, flyEvery 초마다 하나 더, flyMax_n 최대). 속도는 FLY_SPEED 하나
  // flyMin~flyMax: 코인 모으기의 날아오는 코인 속도 범위를 정하는 값 (그대로 둠, 아래 coin 에서 줄여 씀)
  easy:   { cones: 2, moving: 0,   speed: 0.10, addEvery: 20, maxCones: 4, flyers: 1, flyEvery: 12, flyMin: 0.18, flyMax: 0.55, flyMax_n: 10 },
  normal: { cones: 3, moving: 0.5, speed: 0.16, addEvery: 15, maxCones: 6, flyers: 2, flyEvery: 9,  flyMin: 0.25, flyMax: 0.85, flyMax_n: 12 },
  hard:   { cones: 5, moving: 1,   speed: 0.24, addEvery: 12, maxCones: 8, flyers: 3, flyEvery: 7,  flyMin: 0.35, flyMax: 1.10, flyMax_n: 14 },
};
export const FLYER_R = 0.0175;     // 날아오는 빨간 퍽 반지름 (평면 폭 단위)
const FLYER_WARN_MS = 650;         // 출발 전 가장자리 경고 시간
const FLYER_MARGIN = 0.12;         // 바닥 바깥 출발/소멸 여유

const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** 선분 a-b 와 점 p 의 거리 (빠르게 지나가 프레임 사이에 원을 건너뛰어도 통과로 본다) */
const segDist = (a, b, p) => {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** 점과 콘 사이 거리. 움직이는 콘은 좌우 이동 범위(선분) 전체를 차지하는 것으로 계산 */
const coneDist = (p, c) => {
  if (!c.moving) return dist(p, c);
  const x0 = c.baseX - c.amp, x1 = c.baseX + c.amp;
  return Math.hypot(p.x - Math.min(x1, Math.max(x0, p.x)), p.y - c.y);
};

export class Game {
  constructor(sfx) {
    this.sfx = sfx;
    this.arcade = new Arcade(sfx);
    this.mode = MODES[0];
    this.difficulty = 'normal';
    this.playSeconds = 60;   // 시간제 모드의 제한 시간 (60 | 180 | 300)
    this.overrideSec = 0;    // 코스: 시간제가 아닌 게임의 판 길이(초). 0 = 모드 기본
    this.invisible = false;  // 투명 모드: 플레이 중 내 퍽을 숨김 (랭킹 키가 따로)
    this.figure8Dir = 'L-up'; // 8자 방향 (FIGURE8_DIRS)
    // 퍽 피하기의 평면: 가로 1 × 세로 A (같은 단위). flip = 카메라 쪽으로 밀면 위로. main이 화면에 맞춰 설정
    this.plane = { A: 1, flip: false };
    this.me = null;          // 평면 위의 내 퍽 위치
    // 자유 연습 코스: points = [{n, x, y}] (x, y는 평면 경기장의 0~1 비율), 번호 순으로 정렬. reach = 도착 판정 반경(평면 폭 단위)
    // cycles = 목표 사이클 수(10~100). 한 사이클 = 놓은 포인트를 번호 순서대로 한 번 다 찍는 것
    this.course = { points: [], reach: 0.04, cycles: 10 };
    this.onEnd = null;
    this.running = false;
    this.resetState();
  }

  /** 이 판의 제한 시간(초). 0이면 무제한(자유 연습). 여러 훈련을 잇는 모드(와이드)는 훈련 수 × 고른 시간 */
  get limit() { if (this.v1) return 0; // 새 화면 게임은 화면이 시간을 센다
    if (this.overrideSec > 0) return this.overrideSec; return this.mode.timed ? this.playSeconds * (this.mode.stages || 1) : this.mode.duration; } // overrideSec: 코스에서 판 길이를 정한 게임 (8자, 반응 타겟)
  /** 지금 몇 번째 훈련인지 (0부터) */
  get stage() { return this.mode.stages ? Math.min(this.mode.stages - 1, Math.floor(this.elapsed / this.playSeconds)) : 0; }
  /** 지금 게임(모드·시간·투명·난이도)의 점수 배율 (scoreScale) */
  get scoreK() { return scoreScale(rankKey(this.mode.id, this.playSeconds, this.invisible, this.difficulty)); }
  /** 화면에 보이는 점수 = 원점수(this.score) × 배율 */
  get shownScore() { return Math.max(0, Math.round((Number(this.score) || 0) * this.scoreK)); }
  /** 목표 크기 배율 (8자·반응 타겟·자유 연습: 쉬움 2 · 보통 1.5 · 어려움 1, 다른 모드 1) */
  get zoneK() { return zoneScale(this.mode.id, this.difficulty); }
  /** 판정 엔진 (코스 전용 게임은 같은 엔진의 변형) */
  get kind() { return this.mode.kind || this.mode.id; }
  /** 와이드 엔진의 훈련 목록 */
  get drills() { return this.mode.drills || WIDE_DRILLS; }
  /** 8자 게이트 원 반지름 (그린 원 = 판정 범위) */
  get gateR() { return GATE_DRAW_R * this.zoneK * (this.mode.gateK || 1); }
  /** 자유 연습 포인트의 도착 원 반지름 (화면 최소 크기 course.reach × 난이도 배율) */
  get courseReach() { return this.course.reach * this.zoneK; }
  /** 지금 훈련의 남은 시간(초) */
  get stageLeft() { return this.mode.stages ? Math.max(0, Math.min(this.timeLeft, this.playSeconds * (this.stage + 1) - this.elapsed)) : this.timeLeft; }

  resetState() {
    this.timeLeft = this.limit;
    this.elapsed = 0;
    this.score = 0;
    this.hits = 0;
    this.instruction = '';
    this.cones = [];
    this.targets = [];
    this.zones = [];
    this.waypoints = [];
    this.flyers = [];
    this.me = null;
    this.courseIdx = 0; this.lapStart = 0; this.courseLeft = true;
    this.wpIndex = 0;
    this.wide = null;
    this.effects = [];
    this.stats = {};
    this.invulnUntil = 0;
    this.lastTickSec = -1;
    this._puckTouchesBase = 0;
    this._f8Prev = null;
    this._coneTouch = null; // 8자: 지금 닿아 있는 콘과 연속 프레임 수 (CONE_CONFIRM)
    this._prevMe = null;
    this._seq = null;       // 마지막으로 판정한 카메라 프레임 번호 (tracker.seq)
    this.f8Hold = null; // 8자 시작 대기 {t: 가운데 원에 퍽을 둔 시간(초)}. null 이면 진행 중
    this.quickSet = 0;  // 퀵 핸즈: 지금 세트 (0 = 3시, 1 = 12시, 2 = 9시)
    this.shapeIdx = 0;  // 모양 따라가기: 지금 모양
    this.lostPause = null; this._lostT = 0; // 인식 보호: 퍽을 오래 놓쳐 멈춘 상태
    this.combo = 0; this.comboBest = 0; this.shield = false; this.fever = null; this._comboIdle = 0; this._sure = false; this.feverCount = 0; // 콤보와 피버 (연출 전용)
    this.signal = null; // 신호 출발: { phase: 'home'|'go', t: 가운데에 둔 시간, wait: 기다릴 시간 }
    this._decoyTouch = 0; // 진짜 타겟: 회색 타겟에 연속으로 닿은 프레임
    this._A = this.plane.A; // 경기장 세로 비율이 바뀌면(화면 회전 등) 코스·목표를 다시 맞춘다
    if (this.mode && this.kind === 'figure8') this._figure8Course(); // 시작 전에도 코스와 첫 방향(점선)을 미리 보여 준다
    if (this.mode?.id === 'quick') this.zones = [{ ...this._quickZone(0), active: false }]; // 시작 전 첫 세트(3시) 박스 미리보기
  }

  /** 8자 코스 (평면 좌표: 가로 1 × 세로 A). 게이트·콘 자리는 경기장 비율로 정하고 세로만 A배 */
  _figure8Course() {
    const A = this.plane.A;
    this.wpIndex = 0;
    if (this.mode.id === 'figure8v') { this.cones = [0.3, 0.7].map((y) => ({ x: 0.5, y: y * A, r: CONE_R, moving: false, hitUntil: 0 })); this.waypoints = figure8VWaypoints(A); return; }
    if (this.mode.id === 'shape') { this.cones = []; const s = SHAPES[(this.shapeIdx || 0) % SHAPES.length]; this.waypoints = s.pts.map(([x, y]) => ({ x, y: y * A })); return; }
    // 장애물 숲: 콘은 게임이 시작될 때 생긴다 (시작 전 대기 화면에는 콘도 문도 없이 가운데 원만)
    if (this.mode.id === 'gauntlet') { this.cones = this.running ? gauntletCones(A, 6, this.me, GAUNTLET_DRIFT[this.difficulty] ?? GAUNTLET_DRIFT.normal) : []; this.waypoints = [gauntletGate(A, true), gauntletGate(A, false)]; return; }
    this.cones = F8_CONES.map((x) => ({ x, y: 0.5 * A, r: CONE_R, moving: false, hitUntil: 0 }));
    this.waypoints = figure8Waypoints(this.figure8Dir).map((p) => ({ x: p.x, y: p.y * A }));
  }

  /** 퀵 핸즈 박스 (평면 좌표): set 번째 세트의 방향 자리 */
  _quickZone(set = 0) {
    const A = this.plane.A, s = QUICK_SETS[set] || QUICK_SETS[0];
    return { id: 'C', x: s.x, y: s.y * A, w: QUICK_BOX.w, h: QUICK_BOX.h * A, active: true, warn: false };
  }

  /**
   * 퀵 핸즈: i번째 세트 시작 (고른 시간이 지나면 다음 방향 박스로). 처음 세트는 알림 없이.
   * 바뀔 때는 소리만 — '12시 방향' 같은 글자는 플레이를 가려서 띄우지 않는다 (박스가 옮겨 가는 것으로 충분)
   */
  _quickStage(i) {
    const first = this.quickSet === i;
    this.quickSet = i;
    this.zones = [this._quickZone(i)];
    if (first) return;
    this.sfx?.target();
  }

  /** 경기장 세로 비율(A)이 바뀌었을 때: 코스·박스·타겟을 새 비율에 맞춘다 (진행 상황은 그대로) */
  _replane() {
    const A = this.plane.A, old = this._A;
    this._A = A;
    if (!(old > 0) || old === A) return;
    const k = A / old;
    if (this.kind === 'figure8') { const i = this.wpIndex; this._figure8Course(); this.wpIndex = i; }
    if (this.mode.id === 'quick' && this.zones.length) this.zones = [this._quickZone(this.quickSet)];
    for (const t of this.targets) t.y *= k;
    if (this._prevMe) this._prevMe.y *= k;
    if (this._f8Prev) this._f8Prev.y *= k;
  }

  /** 가운데 원 판정 (8자 시작 대기): 평면 좌표의 경기장 가운데 */
  get center() { return { x: 0.5, y: 0.5 * this.plane.A }; }

  /** 8자 방향 바꾸기 (게임 중에도). 게이트를 새 방향으로 다시 놓고 가운데 게이트부터 — 점수·바퀴 수·시간은 그대로 */
  setFigure8Dir(dir) {
    this.figure8Dir = FIGURE8_DIRS.includes(dir) ? dir : 'L-up';
    if (this.mode?.id !== 'figure8') return;
    this._figure8Course();
    this._f8Prev = null;
    // 게임 중에 바꾸면 시계를 멈추고, 다시 가운데 원 3초 -> 3·2·1 로 이어서 (점수·바퀴 수·남은 시간은 그대로)
    if (this.running) { this.f8Hold = { t: 0 }; this._f8HoldText(); }
  }

  /** 8자 시작 대기 한 프레임: 가운데 원에 퍽을 둔 채로 3·2·1 (벗어나면 처음부터) -> 다 세면 바로 시작. me: 평면 좌표 */
  _f8HoldStep(dt, me, puck) {
    const h = this.f8Hold, c = this.center;
    const inside = me && puck.state !== 'lost' && Math.hypot(me.x - c.x, me.y - c.y) < F8_HOLD_R * 1.25;
    const before = h.t;
    h.t = inside ? h.t + dt : 0;
    if (inside && before === 0) this.sfx?.tick();                                        // 3
    else if (inside && Math.floor(h.t) > Math.floor(before) && h.t < F8_HOLD_SEC) this.sfx?.tick(); // 2, 1
    if (h.t >= F8_HOLD_SEC) {
      this.f8Hold = null; this._f8Prev = null; this.wpIndex = 0;
      this._pop(c.x, c.y, '시작!', C.ink, 'script');
      this.sfx?.go();
      this.instruction = '진한 파란 원으로. 옅은 원이 그다음';
      return;
    }
    this._f8HoldText();
  }

  _f8HoldText() {
    const h = this.f8Hold;
    if (!h) return;
    this.instruction = h.t > 0 ? `그대로 두세요 (${Math.ceil(F8_HOLD_SEC - h.t)})` : '퍽을 가운데 원에 3초 두세요';
  }

  setMode(id) {
    this.mode = findMode(id) || MODES[0];
    this.onModeChange?.(this.mode); // main: 모드마다 다른 앞뒤 방향(plane.flip)을 바로 맞춘다
    this.resetState();
  }

  start(puck, opts = {}) {
    this.resetState();
    this.tracker = puck;
    this.running = true;
    this.startedAt = clockNow();
    if (this.v1) { this.instruction = ''; this.v1Result = null; this.sfx?.start(); return; } // 새 화면 게임: 규칙, 시간, 점수는 화면(play/v1) 쪽
    const p = puck?.pos ? this.toPlane(puck.pos.x, puck.pos.y) : this.center; // 평면 좌표의 지금 내 퍽 자리

    switch (this.kind) {
      case 'arcade':
        this.arcade.start(puck, this.difficulty, !!opts.handsFree);
        this.arcade.scoreK = this.scoreK; // 아케이드가 띄우는 +코인·충돌 숫자도 보이는 점수 기준으로
        this.instruction = this.arcade.instruction;
        break;
      case 'obstacle':
        this.stats = { dodged: 0, hits: 0, close: 0, maxFlyers: 0, coins: 0 };
        this.flyers = [];
        this.flySpawnTimer = 0.6;
        this.instruction = '사방에서 날아오는 빨간 퍽을 피하세요!';
        if (this.mode.id === 'collect') { this.targets = []; this._spawnCoins(p); this.instruction = '노란 코인을 모으세요'; }
        break;
      case 'wide':
        this.stats = { reps: 0, drills: this.drills.map(() => 0), sets: this.drills.map(() => 0), onBeat: 0, missBeat: 0 };
        this._wideStage(0);
        // 시작 원에 퍽을 3초 둬서 시작했으면(자동 시작) 이미 준비된 것: 훈련 1은 바로. 버튼으로 시작하면 훈련 1도 가운데 대기부터
        if (opts.handsFree) { this.wide.hold = null; this._wideZones(); }
        break;
      case 'figure8':
        this._figure8Course();
        this.stats = { laps: 0, gates: 0, hits: 0, shapes: 0 };
        this.instruction = this.mode.id === 'gauntlet' ? '' : '진한 파란 원으로. 옅은 원이 그다음'; // 장애물 숲은 문이 계속 움직여 판 위 자막이 문을 가리므로 없음
        // 시작 원에서 이미 3·2·1을 셌으면(자동 시작) 바로 시작. 버튼으로 시작하면 가운데 원에 3초부터 (장애물 숲은 콘이 가운데에 있을 수 있어 바로)
        this.f8Hold = opts.handsFree || this.mode.id === 'gauntlet' ? null : { t: 0 };
        this._f8HoldText();
        break;
      case 'quick':
        this._quickStage(0); // 첫 세트: 3시 방향
        this.stats = { touches: 0, outside: 0, sets: QUICK_SETS.map(() => 0) };
        this._puckTouchesBase = puck?.touches || 0;
        this.instruction = '박스 안에서 빠르게 좌우로!';
        break;
      case 'reaction':
        this.stats = { hits: 0, times: [], travel: [], wrong: 0, early: 0 };
        if (this.mode.id === 'signal') { this.signal = { phase: 'home', t: 0, wait: rand(0.8, 2) }; this._signalHome(); break; }
        this._spawnTarget(p, 0.3, 0.5); // spawnedAt은 첫 update에서 게임 시계 기준으로 기록
        if (this.mode.id === 'choice') this._spawnDecoy(p);
        this.instruction = this.mode.id === 'choice' ? '흰 점 타겟만! 닮은 가짜는 피하기' : '타겟이 나타나면 바로 출발!';
        break;
      default: // free: 직접 만든 코스를 번호 순서대로
        this.timeLeft = 0;
        this.stats = { reached: 0, laps: 0, lapTimes: [], touches: 0, distance: 0 };
        this.courseIdx = 0; this.lapStart = 0; this.courseLeft = true;
        this.instruction = this.course.points.length ? `${this.course.points[0].n}번으로` : '자유롭게 드리블하세요';
    }
    this.sfx?.start();
  }

  stop(reason = 'manual') {
    if (!this.running) return;
    this.beforeStop?.(reason); // main: 새 화면 게임이면 그때까지의 점수를 받아 둔다
    this.running = false;
    const result = this._buildResult(reason);
    if (this.mode.id === 'arcade') this.arcade.phase = 'idle';
    this.sfx?.end();
    this.onEnd?.(result);
    return result;
  }

  /** dt: 초, puck: Tracker, now: ms */
  update(dt, puck, now) {
    if (this._A !== this.plane.A) this._replane();
    // 인식 보호 (2026-12-14): 퍽을 LOST_PAUSE_S 넘게 못 찾으면 시계와 판정을 멈추고, 다시 보이면 READY_S 뒤 이어서 (아케이드는 자체 일시정지)
    const paused = this.running && (this.v1 || this.kind !== 'arcade') && this._lostPauseStep(dt, puck, now);
    this.lostPaused = !!paused; // 새 화면 게임도 퍽을 놓치면 멈춘다 (main 이 화면에 알림)
    // 와이드 드리블: 훈련 전 가운데 대기 중에는 게임 시계가 멈춤
    if (!paused && !(this.running && ((this.wide && this.wide.hold != null) || this.f8Hold))) this.elapsed += dt;
    for (const e of this.effects) e.age = (now - e.t0) / e.dur;
    this.effects = this.effects.filter((e) => e.age < 1);
    if (paused) return;

    if (!this.running) return;
    if (this.v1) return; // 새 화면 게임: 판정은 화면 쪽 (main.js v1Frame)
    const d = DIFF[this.difficulty] || DIFF.normal;

    if (this.limit > 0) {
      this.timeLeft = Math.max(0, this.limit - this.elapsed);
      const left = this.mode.stages ? this.stageLeft : this.timeLeft; // 훈련마다 끝나기 3초 전부터 똑딱
      const sec = Math.ceil(left);
      if (sec <= 3 && sec !== this.lastTickSec && sec > 0) { this.sfx?.tick(); this.lastTickSec = sec; }
      if (this.timeLeft <= 0) { this.stop('time'); return; }
    }

    // 움직이는 콘
    for (const c of this.cones) {
      if (c.moving) {
        c.phase += dt * c.speed * Math.PI * 2 / 2.2;
        c.x = c.baseX + Math.sin(c.phase) * c.amp;
      }
    }

    // 새 카메라 영상인지: 이 함수는 화면을 그릴 때마다 불려서 같은 영상이 두세 번 들어온다. '몇 번 연속'과 다가가는 속도는 새 영상에서만 센다
    const fresh = puck.seq === undefined || puck.seq !== this._seq;
    this._seq = puck.seq;
    const pos = puck.pos;
    const tracked = puck.state === 'tracked';
    this._sure = tracked && puck.confident !== false;
    this._comboStep(dt, now);
    const pp = pos ? { x: pos.x, y: pos.y } : null;
    // 아케이드를 뺀 모든 모드는 평면 경기장(가로 1 × 세로 A)에서 판정한다 — 화면에 보이는 그대로
    const me = pp && this.kind !== 'arcade' ? this.toPlane(pp.x, pp.y) : null;
    if (this.kind !== 'arcade') this.me = me;

    switch (this.kind) {
      case 'arcade': {
        this.arcade.update(dt, puck, now);
        this.score = this.arcade.score; this.hits = this.arcade.hits; this.instruction = this.arcade.instruction;
        this.elapsed = this.arcade.elapsed; // 카운트다운·일시정지 동안은 시계가 멈춤
        this.timeLeft = Math.max(0, this.limit - this.elapsed);
        break;
      }
      case 'obstacle': {
        const A = this.plane.A;
        // 시간이 지날수록 동시에 날아오는 퍽 수 증가
        const coin = this.mode.id === 'collect';
        const dd0 = coin ? { ...d, flyMin: d.flyMin * 0.55, flyMax: d.flyMax * 0.45 } : { ...d, flyMin: FLY_SPEED, flyMax: FLY_SPEED };
        // 코인 모으기 (2026-12-14): 동시에 나오는 빨간 퍽 최대 쉬움 5, 보통 7, 어려움 10. 최대의 반부터 시작해 8초마다 하나씩 는다
        const cap = COLLECT_RED[this.difficulty] ?? COLLECT_RED.normal;
        const want = coin ? Math.min(cap, Math.ceil(cap / 2) + Math.floor(this.elapsed / 8)) : Math.min(d.flyMax_n, d.flyers + Math.floor(this.elapsed / d.flyEvery));
        this.flySpawnTimer -= dt;
        if (this.flyers.length < want && this.flySpawnTimer <= 0) {
          this._spawnFlyer(me, dd0, now, A);
          this.flySpawnTimer = this.flyers.length < want ? rand(0.25, 0.6) : 0;
        }
        this.stats.maxFlyers = Math.max(this.stats.maxFlyers, this.flyers.length);
        this.hits = this.stats.hits;
        this.score = coin ? Math.max(0, this.stats.coins * COLLECT_COIN - this.stats.hits * COLLECT_HIT) : Math.max(0, Math.floor(this.elapsed) * 10 + this.stats.dodged * 5 + this.stats.close * 15 - this.stats.hits * DODGE_HIT_PENALTY);
        if (coin && me && tracked) {
          const prevC = this._prevMe && dist(this._prevMe, me) < 0.15 ? this._prevMe : me; // 튄 큰 점프는 선분으로 보지 않음
          this._prevMe = { x: me.x, y: me.y };
          for (const t of [...this.targets]) if (segDist(prevC, me, t) < overlapReach(PUCK_R, t.r)) {
            this.stats.coins++; this._ring(t.x, t.y, t.r, now); this._pop(t.x, t.y - 0.06, '+10', C.ink); this.sfx?.coin ? this.sfx.coin() : this.sfx?.rep(); this._success(now);
            this.targets = this.targets.filter((q) => q !== t); this._spawnCoins(me);
          }
        }
        // 감점은 확실한 자리로만 (블레이드로 이은 자리·튄 직후 자리로 '맞았다'고 하지 않게)
        const canHit = me && tracked && puck.confident !== false && now >= this.invulnUntil;
        for (const f of this.flyers) {
          if (now < f.launchAt) continue;              // 가장자리 경고 중
          f.x += f.vx * dt; f.y += f.vy * dt;           // 직선 이동 (속도 일정)
          const inside = f.x > -0.02 && f.x < 1.02 && f.y > -0.02 && f.y < A + 0.02;
          if (inside) f.entered = true;
          if (me) {
            const dd = dist(me, f);
            f.minDist = Math.min(f.minDist, dd);
            // 확실하지 않은 자리로 닿음: 감점하지 않고 넘기되 날아오는 퍽마다 한 번 센다 (인식 기록)
            if (!canHit && !f.hit && !f.unsure && tracked && puck.confident === false && now >= this.invulnUntil && dd < FLYER_R + PUCK_R) { f.unsure = true; this.stats.unsure = (this.stats.unsure || 0) + 1; }
            if (canHit && now >= this.invulnUntil && !f.hit && dd < FLYER_R + PUCK_R) { // 무적 시간은 부딪힐 때마다 다시 본다
              f.hit = true; this.stats.hits++; // 목숨 없음: 감점 + 1.2초 무적
              this.invulnUntil = now + 1200;
              this._pop(f.x, f.y - 0.08, `충돌 −${coin ? 20 : Math.max(1, Math.round(DODGE_HIT_PENALTY * this.scoreK))}`, C.red);
              this.effects.push({ type: 'flash', t0: now, dur: 350, age: 0 });
              this.sfx?.hit();
              this._miss(now);
            }
          }
          const gone = f.x < -FLYER_MARGIN - 0.05 || f.x > 1 + FLYER_MARGIN + 0.05 || f.y < -FLYER_MARGIN - 0.05 || f.y > A + FLYER_MARGIN + 0.05;
          if (gone && f.entered && !f.counted) {
            f.counted = true;
            if (!f.hit) {
              this.stats.dodged++; this._success(now);
              if (!coin && f.minDist < FLYER_R + PUCK_R + 0.035) { this.stats.close++; this._pop(me?.x ?? 0.5, (me?.y ?? A / 2) - 0.1, `아슬! +${Math.max(1, Math.round(15 * this.scoreK))}`, C.ink, 'script'); this.sfx?.rep(); }
            }
          }
        }
        this.flyers = this.flyers.filter((f) => !f.counted && now - f.born < 20000);
        const n = this.flyers.filter((f) => now >= f.launchAt).length;
        this.instruction = coin ? `코인 ${this.stats.coins}개` : `동시에 ${Math.max(n, 1)}개`;
        break;
      }
      case 'wide': {
        if (this.stage !== this.wide.stage) this._wideStage(this.stage); // 고른 시간이 지나면 다음 훈련
        else if (this.wide.A !== this.plane.A) this._wideZones();         // 화면 크기가 바뀌면 구역 높이도
        const w = this.wide;
        if (w.hold != null) {
          // 시작 전: 가운데 구역에 3초 계속 두면 시작 (벗어나거나 퍽을 놓치면 처음부터)
          const c = this.zones.find((zz) => zz.hold);
          const inside = me && puck.state !== 'lost' && c && Math.hypot(me.x - c.x, me.y - c.y) < c.r * 1.25;
          const before = Math.floor(w.hold);
          w.hold = inside ? w.hold + dt : 0;
          if (inside && Math.floor(w.hold) > before && w.hold < WIDE_HOLD_SEC) this.sfx?.tick();
          if (w.hold >= WIDE_HOLD_SEC) {
            w.hold = null;
            this._pop(0.5, this.plane.A * 0.5, '시작!', C.ink, 'script');
            this.sfx?.go();
          }
          this._wideZones();
          break;
        }
        if (w.beat) { this._tempoStep(now); }
        const z = this.zones.find((zz) => zz.active && !zz.done);
        // 퍽 가운데가 파란 구역에 들어가면 (빠르게 지나쳐도 선분으로). 칸 사이 틈 + 읽은 뒤 잠깐 쉼 -> 붙은 두 칸을 한 번에 읽지 않음
        const prevW = me && tracked ? this._segFrom(w.prev, me, now) : me;
        if (me && tracked) w.prev = { x: me.x, y: me.y, t: now };
        if (me && tracked && z && now >= (w.rearmAt || 0) && segHitsBox(prevW, me, wideHitBox(z))) {
          w.rearmAt = now + WIDE_REARM_MS;
          w.prev = null; // 다음 칸은 이 자리부터 새로
          if (w.beat) { w.hitThisBeat = true; this.stats.reps++; this.stats.drills[w.stage]++; this.sfx?.rep(); this._success(now); this._pop(z.x, z.y, '좋아요', C.ink); this._wideZones(); break; } // 박자 드리블: 박자가 올 때 다음 구역으로
          this.stats.reps++; this.stats.drills[w.stage]++; this.score = this.stats.reps;
          this.sfx?.rep(); this._success(now);
          if (w.seq) {
            w.idx = (w.idx + 1) % w.seq.length;
            if (w.idx === 0) { this.stats.sets[w.stage]++; this._pop(0.5, this.plane.A * 0.5, `${this.stats.sets[w.stage]}세트!`, C.ink, 'script'); this.sfx?.target(); }
            else this._pop(z.x, z.y, '+1', C.ink);
          } else {
            this._pop(z.x, z.y, '+1', C.ink);
            w.idx = 1 - w.idx;
          }
          this._wideZones();
        }
        break;
      }
      case 'figure8': {
        if (this.f8Hold) { this._f8HoldStep(dt, me, puck); break; }
        if (me && tracked) {
          const wp = this.waypoints[this.wpIndex];
          const prev = this._segFrom(this._f8Prev, me, now);
          this._f8Prev = { x: me.x, y: me.y, t: now };
          // 퍽 원이 게이트 원(난이도 크기)에 30% 이상 겹치면 통과 (빠르게 지나가 프레임 사이에 건너뛰어도 선분으로)
          if (segDist(prev, me, wp) < overlapReach(PUCK_R, this.gateR)) {
            this.stats.gates++; this.score += 1;
            this._ring(wp.x, wp.y, this.gateR, now); // 숫자 대신 지나간 자리에 퍼지는 고리
            this.sfx?.gate ? this.sfx.gate() : this.sfx?.rep(); this._success(now);
            const passed = this.wpIndex;
            this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
            if (this.mode.id === 'gauntlet') { // 문을 지날 때마다 콘을 새로 흩고, 지난 문은 같은 쪽 끝의 새 자리로 (게이트 2점)
              this.score += 1; this.cones = gauntletCones(this.plane.A, 6, me, GAUNTLET_DRIFT[this.difficulty] ?? GAUNTLET_DRIFT.normal); this._coneTouch = null;
              this.waypoints[passed] = gauntletGate(this.plane.A, passed === 0, wp.x);
            }
            else if (this.wpIndex === 0) {
              this.stats.laps++; this.score += 4;
              if (this.mode.id === 'shape') { this.stats.shapes++; this.shapeIdx++; const s = SHAPES[this.shapeIdx % SHAPES.length]; this.waypoints = s.pts.map(([x, y]) => ({ x, y: y * this.plane.A })); this._pop(this.center.x, this.center.y, s.label, C.ink, 'script'); }
              else this._pop(this.center.x, this.center.y, `${this.stats.laps}바퀴!`, C.ink, 'script');
              this.sfx?.target();
            }
            if (this.mode.id !== 'gauntlet') this.instruction = `다음 게이트 ${this.wpIndex + 1}/${this.waypoints.length}`;
          }
          // 게이트 통과는 블레이드로 이은 자리로도 세지만(블레이드 밑에 덮고 끌고 가는 퍽), 콘 충돌(감점)은 확실한 자리로만
          if (fresh) this._checkCones(me, now, () => { this.stats.hits++; this.score = Math.max(0, this.score - 2); this._miss(now); }, puck.confident !== false);
        } else this._coneTouch = null;
        break;
      }
      case 'quick': {
        if (this.stage !== this.quickSet) this._quickStage(this.stage); // 고른 시간이 지나면 다음 방향 박스로 (3시 → 12시 → 9시)
        const z = this.zones[0];
        if (me && tracked) {
          if (discInRect(me, PUCK_R, z)) {
            const touches = puck.touches - this._puckTouchesBase;
            if (touches > this.stats.touches) { this.sfx?.rep(); this.stats.sets[this.quickSet] += touches - this.stats.touches; for (let k = this.stats.touches; k < touches; k++) this._success(now); }
            this.stats.touches = touches; this.score = touches;
            this.instruction = '좋아요, 계속!';
            z.warn = false;
          } else {
            this._puckTouchesBase = puck.touches - this.stats.touches; // 밖에서의 터치는 제외
            this.instruction = '박스 안으로!';
            z.warn = true;
          }
        }
        break;
      }
      case 'reaction': {
        // 시작 안내는 잠깐만 (2026-12-14: 계속 떠 있어 거슬림). 신호 출발은 안내가 신호 자체라 그대로
        if (this.mode.id !== 'signal' && this.instruction && this.elapsed > (this.mode.id === 'choice' ? 5 : 2.5)) this.instruction = '';
        if (this.mode.id === 'signal' && this._signalStep(dt, me, tracked, puck, now)) break;
        if (this.mode.id === 'choice') this._decoyStep(me, tracked, puck, now);
        const t = this.targets.find((q) => !q.decoy && !q.home);
        if (t && !t.spawnedAt) t.spawnedAt = now;
        // 반응 시간 = 타겟 출현 후 퍽이 그 타겟 쪽으로 움직이기 시작할 때까지 (이동 시간과 분리).
        // 도착하자마자 다음 타겟이 나오므로 '움직이는 중'이 아니라 '새 타겟 쪽으로 방향을 잡았는가'로 본다 (2프레임 연속)
        if (t && !t.movedAt && tracked && me && fresh) {
          const d = dist(me, t);
          const v = t.lastD != null && now > t.lastAt ? (t.lastD - d) / ((now - t.lastAt) / 1000) : 0;
          if (v > REACT_APPROACH) { t.approachAt = t.approachAt || t.lastAt; if (++t.approachN >= 2) t.movedAt = t.approachAt; }
          else { t.approachN = 0; t.approachAt = 0; }
          t.lastD = d; t.lastAt = now;
        }
        if (me && tracked) {
          const prev = this._segFrom(this._prevMe, me, now); // 빠르게 지나가도 선분으로
          this._prevMe = { x: me.x, y: me.y, t: now };
          this._checkTargets(prev, me, (t) => {
            const total = (now - t.spawnedAt) / 1000;
            const rt = ((t.movedAt || now) - t.spawnedAt) / 1000;
            this.stats.times.push(rt); this.stats.travel.push(total - rt); this.stats.hits++; this._success(now);
            this._ring(t.x, t.y, t.r, now);
            const pts = reactPoints(rt);
            this.score += pts;
            this._pop(t.x, t.y, `+${Math.max(1, Math.round(pts * this.scoreK))}  ${rt.toFixed(2)}s`, C.ink); // 받은 점수(화면 점수 기준)와 반응 시간
            this.sfx?.target();
            if (this.mode.id === 'signal') { this.signal = { phase: 'home', t: 0, wait: rand(0.8, 2) }; this._signalHome(); return; } // 신호 출발: 가운데로 돌아가 다음 신호를 기다린다
            // 도착 즉시 다음 타겟을 무작위 자리에 (기다림 없음)
            this._spawnTarget(me, 0.3, 0.5);
            this.targets[0].spawnedAt = now;
            if (this.mode.id === 'choice') this._spawnDecoy(me);
          });
        }
        break;
      }
      default: { // free: 평면에서 번호 순서대로 포인트에 퍽을 가져다 놓기
        const A = this.plane.A;
        const pts = this.course.points, reach = this.courseReach; // 도착 원 = 난이도 크기
        if (pts.length && me && tracked) {
          const tg = pts[this.courseIdx % pts.length];
          const dd = Math.hypot(me.x - tg.x, me.y - tg.y * A);
          if (dd > reach * 1.6) this.courseLeft = true; // 같은 포인트를 다시 찍으려면 한 번 벗어나야 함
          if (dd < overlapReach(PUCK_R, reach) && this.courseLeft) { // 퍽 원이 목표 원에 30% 이상 걸치면
            this.stats.reached++;
            this.sfx?.rep(); this._success(now);
            this.courseIdx++;
            if (pts.length === 1) this.courseLeft = false;
            if (this.courseIdx >= pts.length) {
              // 한 사이클 완료: 걸린 시간 기록
              this.courseIdx = 0;
              const lt = this.elapsed - this.lapStart;
              this.stats.laps++; this.stats.lapTimes.push(lt);
              this._pop(tg.x, tg.y * A - 0.07, `사이클 ${this.stats.laps}, ${lt.toFixed(1)}s`, C.ink, 'script');
              this.sfx?.target();
              this.lapStart = this.elapsed;
              if (this.stats.laps >= (this.course.cycles || 10)) { this.score = this.stats.laps; this.stop('done'); return; } // 목표 사이클 달성
            }
            this.instruction = `${pts[this.courseIdx].n}번으로`;
          }
        }
        this.score = pts.length ? this.stats.laps : puck.touches;
        this.stats.touches = puck.touches; this.stats.distance = puck.distance;
      }
    }
  }

  // ---------- 내부 ----------
  /** 추적 좌표(u,v) -> 평면 좌표 (가로 1 × 세로 A, 같은 단위) */
  toPlane(u, v) { return { x: u, y: (this.plane.flip ? 1 - v : v) * this.plane.A }; }

  /** 평면(가로 1 × 세로 A) 바깥 네 변에서 출발해 안쪽 목표점을 향해 직선으로 날아오는 빨간 퍽 */
  _spawnFlyer(playerPos, d, now, A = 1) {
    const p = playerPos || { x: 0.5, y: A / 2 };
    for (let tries = 0; tries < 20; tries++) {
      const side = Math.floor(Math.random() * 4); // 0 위, 1 오른쪽, 2 아래, 3 왼쪽
      const m = FLYER_MARGIN;
      const start = side === 0 ? { x: rand(0.05, 0.95), y: -m } : side === 1 ? { x: 1 + m, y: rand(0.05, 0.95) * A }
        : side === 2 ? { x: rand(0.05, 0.95), y: A + m } : { x: -m, y: rand(0.05, 0.95) * A };
      // 절반은 플레이어 근처를 겨냥, 절반은 무작위 지점
      const aim = Math.random() < 0.5
        ? { x: clamp01(p.x + rand(-0.12, 0.12)), y: Math.min(A, Math.max(0, p.y + rand(-0.12, 0.12))) }
        : { x: rand(0.15, 0.85), y: rand(0.15, 0.85) * A };
      const dx = aim.x - start.x, dy = aim.y - start.y;
      const len = Math.hypot(dx, dy) || 1;
      const speed = rand(d.flyMin, d.flyMax); // 속도는 퍽마다 랜덤, 이후 일정
      const f = { x: start.x, y: start.y, vx: dx / len * speed, vy: dy / len * speed, speed, r: FLYER_R, side,
        launchAt: now + FLYER_WARN_MS, entered: false, hit: false, counted: false, minDist: Infinity, born: now };
      // 플레이어 바로 옆에서 출발하거나(거의 즉시 충돌) 다른 퍽과 겹쳐 출발하지 않도록
      if (dist(f, p) < 0.25) continue;
      if (this.flyers.some((o) => now < o.launchAt && dist(o, f) < 0.1)) continue;
      this.flyers.push(f);
      return f;
    }
    return null;
  }

  /** 반응 타겟을 평면 경기장의 무작위 자리에 (avoid: 지금 내 퍽 자리, 평면 좌표. 그 자리에서 min~max 거리) */
  _spawnTarget(avoid, minDist = 0.25, maxDist = Infinity) {
    const A = this.plane.A, r = TARGET_DRAW_R * this.zoneK; // 타겟 크기는 난이도대로
    for (let tries = 0; tries < 80; tries++) {
      const t = newTarget(A, r);
      const dd = dist(t, avoid);
      if (dd < minDist || dd > maxDist) continue;
      if (this.cones.some((c) => coneDist(t, c) < c.r + t.r + 0.04)) continue;
      this.targets = [t];
      return;
    }
    // 빈자리를 못 찾으면(경기장이 납작해 거리 범위를 못 맞춤 등) 범위에 가장 가까운 후보를 사용
    let bestT = null, bestD = Infinity;
    for (let i = 0; i < 60; i++) {
      const t = newTarget(A, r);
      const dd = dist(t, avoid), off = dd < minDist ? minDist - dd : dd > maxDist ? dd - maxDist : 0;
      if (off < bestD) { bestD = off; bestT = t; }
    }
    this.targets = [bestT];
  }

  /** 선분 판정의 시작 자리: 앞 자리가 방금(SEG_GAP_MS) 것이고 멀리 튀지 않았으면 앞 자리, 아니면 지금 자리 */
  _segFrom(prev, me, now) { return prev && now - prev.t <= SEG_GAP_MS && dist(prev, me) < SEG_MAX ? prev : me; }

  /** 반응 타겟 판정: 이번 프레임에 퍽이 지나간 선분(prev -> me)이 타겟과 30% 이상 겹치면 */
  _checkTargets(prev, me, onHit) {
    for (const t of [...this.targets]) {
      if (t.decoy || t.home) continue;
      if (segDist(prev, me, t) < overlapReach(PUCK_R, t.r)) { onHit(t); return; }
    }
  }

  /**
   * 콘 충돌. sure: 확실한 자리(추적기 confident — 직접 본 퍽이 이어짐)일 때만 센다. 블레이드로 이은 자리·예측 자리·튄 직후 자리로는 감점하지 않는다.
   * 같은 콘에 CONE_CONFIRM 프레임 연속 닿아야 충돌 (한 프레임 튄 값으로 감점하지 않게)
   */
  _checkCones(pp, now, onHit, sure = true) {
    if (now < this.invulnUntil) { this._coneTouch = null; this._unsureCone = null; return; }
    let over = null;
    for (const c of this.cones) if (dist(pp, c) < c.r + PUCK_R) { over = c; break; }
    // 확실하지 않은 자리로 콘에 닿음(감점하지 않고 넘김): 닿을 때마다 한 번 센다 (인식 기록 — 넘긴 충돌이 진짜였는지 녹화로 확인)
    if (over && !sure) { if (this._unsureCone !== over) { this._unsureCone = over; this.stats.unsure = (this.stats.unsure || 0) + 1; } } else if (!over) this._unsureCone = null;
    const touching = sure ? over : null;
    const prev = this._coneTouch;
    this._coneTouch = touching ? { cone: touching, n: prev && prev.cone === touching ? prev.n + 1 : 1 } : null;
    if (!touching || this._coneTouch.n < CONE_CONFIRM) return;
    this._coneTouch = null;
    const c = touching;
    c.hitUntil = now + 500;
    this.invulnUntil = now + 1200;
    this._pop(c.x, c.y - 0.08, '충돌!', C.red);
    this.effects.push({ type: 'flash', t0: now, dur: 350, age: 0 });
    this.sfx?.hit();
    onHit(c);
  }

/**
   * 인식 보호: 이번 프레임을 멈출지. 퍽이 없는 상태(lost, 위치 없음)가 LOST_PAUSE_S 를 넘으면 멈추고,
   * 퍽이 다시 보인 뒤 READY_S 동안 준비 시간을 준다. 멈춘 동안은 시계, 점수, 감점, 날아오는 퍽이 모두 멈춘다
   */
  _lostPauseStep(dt, puck, now) {
    const lost = !puck || !puck.pos || puck.state === 'lost';
    this._lostT = lost ? (this._lostT || 0) + dt : 0;
    if (!this.lostPause && this._lostT > LOST_PAUSE_S) { this.lostPause = { ready: 0, instr: this.instruction }; this.sfx?.tick(); }
    const lp = this.lostPause;
    if (!lp) return false;
    if (lost) { lp.ready = 0; this.instruction = '퍽을 찾고 있어요. 퍽을 화면에 보여 주세요'; return true; }
    lp.ready += dt;
    if (lp.ready < READY_S) { this.instruction = '찾았어요! 다시 시작해요'; return true; }
    this.instruction = lp.instr; this.lostPause = null; this._prevMe = null; this.invulnUntil = now + 600; // 다시 시작하자마자 부딪히지 않게
    return false;
  }

  /** 성공 한 번: 콤보 +1, 10콤보마다 보호막과 피버 (점수에는 더하지 않음) */
  _success(now) {
    this.combo++; this._comboIdle = 0;
    if (this.combo > this.comboBest) this.comboBest = this.combo;
    if (this.combo >= 3 && (this.kind !== 'quick' || this.combo % 5 === 0)) this.sfx?.comboStep?.(Math.min(this.combo, 20)); // 빠른 퀵 핸즈는 5번마다만 (소리가 겹쳐 피곤하지 않게)
    if (this.combo % FEVER_EVERY === 0) {
      if (!this.shield && this.kind !== 'reaction' && this.kind !== 'quick') { this.shield = true; /* 반응 게임과 퀵 핸즈는 실수가 없어 보호막이 필요 없다 (2026-12-14, 12-15) */ this._pop(this.me?.x ?? 0.5, (this.me?.y ?? this.plane.A / 2) - 0.12, '보호막!', C.ink, 'script'); }
      this.fever = { until: this.elapsed + FEVER_S, start: now, nextPulse: this.elapsed + 0.5 }; this.feverCount++;
      this.effects.push({ type: 'fever', t0: now, dur: 900, age: 0 });
      this.sfx?.feverStart?.();
    }
  }

  /** 확실한 실수 한 번: 보호막이 있으면 보호막만 쓰고, 없으면 콤보가 0 */
  _miss(now) {
    if (this.combo <= 0) return;
    if (this.shield) { this.shield = false; this._pop(this.me?.x ?? 0.5, (this.me?.y ?? this.plane.A / 2) - 0.12, '보호막이 막았어요', C.ink); return; }
    this.combo = 0; this.fever = null; this._comboIdle = 0;
  }

  /** 프레임마다: 확실히 추적되는 동안만 성공 없는 시간을 세고(COMBO_GAP_S 넘으면 콤보 끝), 피버 박자와 끝 */
  _comboStep(dt) {
    if (this.combo > 0 && this._sure) { this._comboIdle += dt; if (this._comboIdle > COMBO_GAP_S) { this.combo = 0; this.fever = null; this._comboIdle = 0; } }
    const f = this.fever;
    if (!f) return;
    if (this.elapsed >= f.until) { this.fever = null; this.sfx?.feverEnd?.(); return; }
    if (this.elapsed >= f.nextPulse) { f.nextPulse += 0.5; this.sfx?.feverPulse?.(); } // 120BPM, 실제 경기 시간 기준이라 멈추면 같이 멈춤
  }

  /** 코인 모으기: 코인이 3개가 되게 (내 퍽, 다른 코인과 떨어진 자리) */
  _spawnCoins(avoid) {
    const A = this.plane.A, p = avoid || this.center;
    for (let tries = 0; this.targets.length < 3 && tries < 200; tries++) {
      const c = { x: rand(0.1, 0.9), y: rand(0.12, 0.88) * A, r: 0.03, coin: true, born: clockNow() };
      if (dist(c, p) < 0.2 || this.targets.some((q) => dist(q, c) < 0.15)) continue;
      this.targets.push(c);
    }
  }

  /** 진짜 타겟: 닮은 가짜를 난이도만큼 (진짜 타겟, 내 퍽, 서로와 떨어진 자리). 모양은 겹치지 않게 골라 섞는다 */
  _spawnDecoy(avoid) {
    const A = this.plane.A, real = this.targets.find((q) => !q.decoy), r = TARGET_DRAW_R * this.zoneK;
    this.targets = this.targets.filter((q) => !q.decoy);
    const lv = DECOY_COUNT[this.difficulty] ? this.difficulty : 'normal';
    const looks = [...DECOY_LOOKS[lv]].sort(() => Math.random() - 0.5);
    for (let k = 0; k < DECOY_COUNT[lv]; k++) {
      for (let tries = 0; tries < 120; tries++) {
        const c = newTarget(A, r); c.decoy = true; c.look = looks[k % looks.length];
        if (avoid && dist(c, avoid) < 0.22) continue;
        if (real && dist(c, real) < 0.2) continue;
        if (this.targets.some((q) => q.decoy && dist(c, q) < 0.16)) continue;
        this.targets.push(c); break;
      }
    }
  }

  /** 진짜 타겟: 가짜에 닿으면 감점. 감점은 확실한 자리(confident)로 2프레임 연속 닿았을 때만 (튄 자리로 감점하지 않게) */
  _decoyStep(me, tracked, puck, now) {
    if (!me || !tracked || puck.confident === false || now < this.invulnUntil) { this._decoyTouch = 0; return; }
    const dc = this.targets.find((q) => q.decoy && dist(me, q) < overlapReach(PUCK_R, q.r));
    if (!dc) { this._decoyTouch = 0; return; }
    if (++this._decoyTouch < CONE_CONFIRM) return;
    this._decoyTouch = 0; this.stats.wrong++; this.score = Math.max(0, this.score - DECOY_PENALTY);
    this.invulnUntil = now + 800;
    this._pop(dc.x, dc.y - 0.06, `가짜! −${Math.max(1, Math.round(DECOY_PENALTY * this.scoreK))}`, C.red); this.sfx?.hit(); this._miss(now);
    this._spawnDecoy(me);
  }

  /** 신호 출발: 가운데 원만 보이는 상태 */
  _signalHome() {
    const c = this.center;
    this.targets = [{ x: c.x, y: c.y, r: HOME_R, home: true, born: clockNow() }];
    this.instruction = '가운데 원에서 기다리세요';
  }

  /**
   * 신호 출발 한 프레임. 가운데 원에 퍽을 두고 정해지지 않은 시간(0.8~2초) 기다리면 파란 신호가 바깥 자리 하나에 뜬다.
   * 신호 전에 원을 나가면 기다림을 처음부터 (부정 출발, 감점 없음). 신호가 뜬 뒤는 반응 타겟과 같은 판정. 반환: 이번 프레임을 여기서 끝냈는지
   */
  _signalStep(dt, me, tracked, puck, now) {
    const s = this.signal; if (!s || s.phase !== 'home') return false;
    const c = this.center, inside = me && puck.state !== 'lost' && dist(me, c) < HOME_R * 1.3;
    if (!inside) { if (s.t > 0.2) { this.stats.early++; this.instruction = '신호 전에 나갔어요. 가운데로'; } s.t = 0; return true; }
    s.t += dt;
    this.instruction = '기다리세요';
    if (s.t < s.wait) return true;
    const A = this.plane.A, spots = SIGNAL_SPOTS.filter(([x, y]) => dist({ x, y: y * A }, me) > 0.2), [x, y] = spots[Math.floor(Math.random() * spots.length)] || SIGNAL_SPOTS[0];
    const t = newTarget(A, TARGET_DRAW_R * this.zoneK); t.x = x; t.y = y * A; t.spawnedAt = now; t.born = clockNow();
    this.targets = [t]; s.phase = 'go'; this._prevMe = null;
    this.instruction = '출발!'; this.sfx?.go();
    return true;
  }

  /** 박자 드리블: 박자마다 지금 구역을 찍었는지 보고 다음 구역으로. 박자 소리(똑딱)에 맞춘다 */
  _tempoStep(now) {
    const w = this.wide;
    const per = (b) => w.beatS || tempoPeriod(b); // 좁게 넓게는 고정 박자, 박자 드리블은 점점 빨라짐
    if (w.nextBeat == null) { w.nextBeat = this.elapsed + per(0) * 2; w.beats = 0; w.hitThisBeat = false; return; } // 처음 두 박은 준비 (가운데에서 첫 구역까지 갈 시간)
    if (this.elapsed < w.nextBeat) return;
    if (w.hitThisBeat) { this.stats.onBeat++; this.score = this.stats.onBeat; } else { this.stats.missBeat++; if (this._sure) this._miss(now); const z = this.zones.find((q) => q.active); if (z) this._pop(z.x, z.y, '놓침', C.red); }
    w.beats++; w.hitThisBeat = false;
    if (w.seq) {
      w.idx = (w.idx + 1) % w.seq.length;
      if (w.idx === 0) { this.stats.sets[w.stage]++; this._pop(0.5, this.plane.A * 0.5, `${this.stats.sets[w.stage]}세트!`, C.ink, 'script'); }
    } else w.idx = 1 - w.idx;
    w.nextBeat = this.elapsed + per(w.beats);
    this.sfx?.tick();
    this._wideZones();
    this.instruction = w.beatS ? '' : `박자 ${tempoPeriod(w.beats).toFixed(2)}초`;
  }

  /** 와이드 드리블: i번째 훈련 시작 (처음 또는 시간이 지나 다음 훈련으로) */
  _wideStage(i) {
    const first = !this.wide;
    const d = this.drills[i];
    this.wide = { stage: i, seq: d.seq, idx: 0, hold: 0, prev: null, rearmAt: 0, endX: d.endX ?? WIDE_END.x, beat: !!d.beat, beatS: d.beatS || 0 }; // hold: 가운데에 둔 시간(초). null 이면 훈련 진행 중
    this._wideZones();
    if (!first) {
      this._pop(0.5, this.plane.A * 0.5, d.label, C.ink, 'script'); // 바뀐 훈련 이름만 (숫자 없이)
      this.sfx?.target();
    }
  }

  /** 지금 목표 구역(빨강)과 그다음 구역(점선)을 평면 좌표로. 구역은 위아래 가운데, 높이 WIDE_BAND */
  _wideZones() {
    const w = this.wide, A = this.plane.A;
    const y = A / 2, h = WIDE_BAND * A;
    w.A = A;
    // 칸 k (1 ~ 10): 칸 폭에서 틈만큼 빼고 그린다. 1번·10번은 벽 쪽으로 열린 끝 칸
    const lane = (k, active) => ({ id: k, n: k, x: laneX(k), y, w: 1 / WIDE_LANES - WIDE_GAP, h, active, next: !active, edge: k === 1 ? 'L' : k === WIDE_LANES ? 'R' : null, done: active && !!w.beat && !!w.hitThisBeat });
    // 훈련 1의 끝 구역 (L·R)
    const end = (side, active) => ({ id: side, x: side === 'L' ? w.endX : 1 - w.endX, y, w: WIDE_END.w, h, active, edge: side, done: active && !!w.beat && !!w.hitThisBeat });
    if (w.hold != null) {
      // 시작 전: 가운데 대기 구역(차오르는 정도 = progress) + 첫 목표를 옅게 미리
      const first = w.seq ? { ...lane(w.seq[0], false) } : { ...end('L', false), next: true };
      this.zones = [{ id: 'C', x: 0.5, y, r: WIDE_HOLD_R, w: WIDE_HOLD_R * 2, h: WIDE_HOLD_R * 2, active: false, hold: true, progress: Math.min(1, w.hold / WIDE_HOLD_SEC) }, first];
      this.instruction = w.hold > 0 ? `그대로 두세요 (${Math.ceil(WIDE_HOLD_SEC - w.hold)})` : '퍽을 가운데 동그라미에 3초 두세요';
      return;
    }
    if (!w.seq) {
      // 훈련 1: 좌우 끝 구역을 번갈아 (idx 0 = 왼쪽부터)
      this.zones = [end('L', w.idx === 0), end('R', w.idx === 1)];
      if (!w.beat) this.instruction = ''; // 시간 밑 좌우 방향 안내는 없앤다: 진한 파란 구역이 곧 안내 (2026-12-15)
      return;
    }
    const n = w.seq[w.idx], next = w.seq[(w.idx + 1) % w.seq.length];
    const prev = w.seq[(w.idx + w.seq.length - 1) % w.seq.length];
    this.zones = [lane(n, true), lane(next, false)];
    // 화면에 숫자를 쓰지 않으므로 안내도 방향으로 (직전 자리 기준)
    if (!w.beat) this.instruction = n < prev ? '← 진한 파란 영역으로' : '진한 파란 영역으로 →'; // 좁게 넓게(박자)는 똑딱 소리와 파란 칸이 안내
  }

  /** 목표를 지나간 자리에 잠깐 퍼지며 사라지는 잉크 고리 */
  _ring(x, y, r, now) { this.effects.push({ type: 'ring', x, y, r, t0: now, dur: 450, age: 0 }); }

  _pop(x, y, text, color = C.ink, style = 'display') { this.effects.push({ type: 'pop', x, y, text, color, style, t0: clockNow(), dur: 900, age: 0 }); }

  _buildResult(reason) {
    const r = { comboBest: this.comboBest, feverCount: this.feverCount, mode: this.mode, score: this.score, reason, elapsed: this.elapsed, limit: this.limit, seconds: this.mode.timed ? this.playSeconds : 0, invisible: this.invisible, level: modeLevel(this.mode.id, this.difficulty), rankKey: rankKey(this.mode.id, this.playSeconds, this.invisible, this.difficulty), items: [] };
    const minutes = `${Math.round(this.playSeconds / 60)}분`;
    const s = this.stats;
    const id = this.mode.id;
    if (this.v1) { // 새 화면 게임: 화면이 넘겨준 점수와 결과 카드 줄 (중지하면 그때까지)
      const v = this.v1Result || { score: 0, stars: 0, items: [] };
      r.score = this.score = Math.max(0, Math.round(v.score) || 0);
      const shown = shownScore(r.rankKey, r.score);
      r.items = [['점수', shown], ...v.items.filter(([k]) => k && k !== '점수')];
      r.v1 = { stars: v.stars, targets: v.targets || null, unit: v.unit || '점', dur: v.dur || 0, touches: Math.max(0, Math.round(v.touches) || 0) };
      r.comboBest = v.combo || 0; // 미션과 배지의 콤보 (2026-12-23: 새 화면 게임은 늘 0이라 콤보 미션을 깰 수 없었다)
      r.shown = shown;
      if (this.tracker?.frames) { r.trackRate = this.tracker.trackRate; r.moved = this.tracker.distance; r.items.push(['퍽 추적률', `${Math.round(r.trackRate * 100)}%`]); }
      return r;
    }
    switch (this.kind) {
      case 'arcade': {
        const a = this.arcade.result(this.tracker);
        r.items = [...a.items_, ['게임 시간', minutes]]; r.arcade = a;
        break;
      }
      case 'obstacle':
        r.items = id === 'collect' ? [['점수', this.score], ['모은 코인', s.coins], ['충돌', s.hits]] : [['점수', this.score], ['피한 퍽', s.dodged], ['아슬아슬 회피', s.close], ['충돌', s.hits], ['최대 동시 퍽', s.maxFlyers], ['게임 시간', minutes]];
        break;
      case 'wide':
        if (id === 'tempo') { r.items = [['점수', this.score], ['박자 맞춤', s.onBeat], ['박자 놓침', s.missBeat]]; break; }
        if (id === 'n2w') { r.items = [['점수', this.score], ['박자 맞춤', s.onBeat], ['박자 놓침', s.missBeat], ['세트', s.sets[0]]]; break; }
        if (this.mode.course) { r.items = [['점수', this.score], ...this.drills.map((d, i) => [d.label, d.seq ? `${s.drills[i]} (${s.sets[i]}세트)` : s.drills[i]])]; break; }
        r.items = [['점수', this.score],
          ...WIDE_DRILLS.map((d, i) => [`훈련 ${i + 1}: ${d.label}`, d.seq ? `${s.drills[i]} (${s.sets[i]}세트)` : s.drills[i]]),
          ['분당 터치', Math.round(s.reps / Math.max(1, this.elapsed) * 60)], ['게임 시간', `${minutes} × ${this.mode.stages}`]];
        break;
      case 'figure8':
        r.items = id === 'shape' ? [['점수', this.score], ['완성한 모양', s.shapes], ['통과 점', s.gates]] : id === 'gauntlet' ? [['점수', this.score], ['지난 문', s.gates], ['콘 충돌', s.hits]] : [['점수', this.score], ['완주 바퀴', s.laps], ['통과 게이트', s.gates], ['콘 충돌', s.hits]];
        break;
      case 'quick':
        r.items = [['점수', this.score], ['터치 수', s.touches], ...QUICK_SETS.map((q, i) => [q.label, s.sets?.[i] ?? 0]),
          ['초당 터치', (s.touches / Math.max(1, this.elapsed)).toFixed(2)], ['게임 시간', `${minutes} × ${this.mode.stages}`]];
        break;
      case 'reaction': {
        const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
        const best = s.times.length ? Math.min(...s.times) : 0;
        r.items = [['점수', this.score], ['타겟 성공', s.hits], ['평균 반응', `${mean(s.times).toFixed(2)}s`], ['최고 반응', `${best.toFixed(2)}s`], ['평균 이동', `${mean(s.travel).toFixed(2)}s`]];
        if (id === 'choice') r.items.push(['가짜 터치', s.wrong]);
        if (id === 'signal') r.items.push(['부정 출발', s.early]);
        break;
      }
      default: {
        const lt = s.lapTimes || [];
        const sec = (v) => `${v.toFixed(1)}s`;
        const target = this.course.cycles || 10; // 값이 없으면 기본 10 사이클
        r.cycles = { done: s.laps || 0, target, avg: lt.length ? lt.reduce((a, b) => a + b, 0) / lt.length : null, best: lt.length ? Math.min(...lt) : null };
        r.items = this.course.points.length
          ? [['완료 사이클', `${s.laps || 0} / ${target}`],
            ['평균 사이클', lt.length ? sec(r.cycles.avg) : '-'], ['가장 빠른 사이클', lt.length ? sec(r.cycles.best) : '-'], ['가장 느린 사이클', lt.length ? sec(Math.max(...lt)) : '-'],
            ['통과한 포인트', s.reached || 0], ['총 시간', sec(this.elapsed)], ['이동 거리', `${(s.distance || 0).toFixed(1)} 폭`]]
          : [['터치(방향 전환)', s.touches || 0], ['이동 거리', `${(s.distance || 0).toFixed(1)} 폭`], ['연습 시간', `${Math.round(this.elapsed)}s`]];
      }
    }
    // 보이는 점수 (원점수 × 배율): 결과 화면의 '점수'는 이것으로. r.score 는 원점수 그대로 (최고 기록·랭킹에 저장·비교)
    r.shown = shownScore(r.rankKey, r.score);
    for (const it of r.items) if (it[0] === '점수') it[1] = r.shown;
    if (this.tracker?.frames) {
      r.trackRate = this.tracker.trackRate;
      r.moved = this.tracker.distance; // 퍽이 움직인 거리 (바닥 폭 단위, 0점 이유에 씀)
      r.items.push(['퍽 추적률', `${Math.round(r.trackRate * 100)}%`]);
    }
    return r;
  }
}
