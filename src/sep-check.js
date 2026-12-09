// 인식 점검 (시작 준비 3/3 움직여 보기 끝): 퍽·스틱·바닥이 잘 구분되는지 네 항목으로 매기고, 고칠 것을 한 줄씩.
// 재료는 이미 재는 값뿐이다 — 자동 맞춤 상태(autotune chooseTolerance 의 status), 퍽·스틱 색이 겹치는지(colorsTooClose),
// 영역 밝기·영상 잡음(autotune preferLowRate), 3/3 동안 스틱이 보인 영상 중 블레이드 둘레에서 퍽 색 줄(자루·그림자)을 지운 비율.
// 화면 글은 고정 문장(번역 사전에 그대로)이라 여기서 정한다. 판정은 순수 함수 (test/harness.html SC)
import { DARK_LUMA, NOISE_HIGH, preferLowRate } from './autotune.js';

/** 스틱이 보인 영상 중 이 비율 넘게 블레이드 둘레의 퍽 색 줄(자루·그림자)을 지웠으면 '자루가 퍽과 비슷한 색' */
export const SHAFT_OFTEN = 0.4;
/** 스틱이 이만큼(영상 수) 보여야 자루를 판단한다 (네 모서리를 도는 동안 보통 수백 장) */
export const SHAFT_MIN_FRAMES = 20;
/** 블레이드 둘레에서 지운 퍽 색 줄이 퍽 넓이의 이 배 이상이면 그 영상은 '자루·그림자가 퍽 색' */
export const SHAFT_CUT_MIN = 0.3;

/** 밝기 '보통': 영역이 어둡고(DARK_LUMA 아래) 영상 잡음이 '고쳐 주세요' 기준(NOISE_HIGH)의 이 배 넘을 때 */
export const LIGHT_FAIR = 0.6;

/** 보여 주는 순서: 퍽↔바닥, 퍽↔스틱, 밝기, 영역 안 물건 */
export const SEP_ORDER = ['floor', 'stick', 'light', 'clutter'];
/** '이것부터' 고를 순서: 돈 안 드는 것부터 — 불 켜기 -> 물건 치우기 -> 테이프 -> 퍽 바꾸기 */
export const FIX_ORDER = ['light', 'clutter', 'stick', 'floor'];

export const SEP_LABEL = { floor: '퍽 ↔ 바닥', stick: '퍽 ↔ 스틱', light: '밝기', clutter: '게임 판 안 물건' };
export const GRADE_LABEL = { good: '좋아요', fair: '보통', bad: '고쳐 주세요' };

/** 항목·판정·까닭별 한 줄 (good 은 확인 문장, 나머지는 고칠 방법) */
const NOTE = {
  floor: {
    good: '퍽이 바닥과 또렷이 달라요',
    fair: '퍽이 바닥 색과 조금 겹쳐요. 흰 매트엔 검정 퍽, 어두운 바닥엔 밝은 공이나 형광 퍽이 잘 잡혀요',
  },
  stick: {
    good: '등록한 테이프만 스틱으로 읽어요',
    shaft: '스틱 자루와 그림자가 퍽과 비슷한 색이라 빼고 읽고 있어요. 퍽 색을 자루와 다르게(주황 공이나 형광 퍽) 하면 자루 밑에서도 덜 놓쳐요',
    tape: '스틱 테이프가 퍽과 거의 같은 색이에요. 날에 주황이나 파랑처럼 퍽이나 바닥과 다른 색 테이프를 감아 주세요',
    none: '스틱 테이프를 등록하지 않았어요. 등록하면 자루를 퍽으로 헷갈리지 않아요',
  },
  light: {
    good: '밝기가 충분해요',
    fair: '조금 어두워요. 불을 하나 더 켜면 빠르게 움직여도 덜 놓쳐요',
    bad: '어둡고 화면이 자글거려요. 불을 더 켜거나 커튼을 열어 밝게 해 주세요',
  },
  clutter: {
    good: '헷갈릴 물건이 없어요',
    puck: '게임 판 안에 퍽과 비슷한 색 물건(신발, 병뚜껑, 다른 퍽)이 보여요. 치워 주세요',
    stick: '게임 판 안에 스틱 테이프와 같은 색이 보여요. 치우거나 다른 색 테이프를 감아 주세요',
  },
};

export const SEP_REASON = '구분이 잘 될수록 퍽을 놓치지 않아 점수가 정확해져요';
export const SEP_ALL_GOOD = '퍽과 스틱 구분이 잘 돼요';

/**
 * 판정. puckStatus·stickStatus: 자동 맞춤 상태 ('ok' | 'narrow' 바닥과 겹쳐 조금 좁힘 | 'same' 같은 색 물체가 보임, 모르면 'ok'),
 * stick: 스틱 테이프를 등록했는지, clash: 퍽·스틱 색이 거의 같은지, luma: 영역 평균 밝기(0 = 모름), noise: 영상 잡음 중앙값,
 * stickFrames: 3/3 동안 스틱이 보인 영상 수, shaftFrames: 그중 블레이드 둘레에서 퍽 색 줄을 지운 영상 수.
 * 반환: { items: [{ key, grade, label, gradeLabel, note }] (SEP_ORDER 순), allGood, first (FIX_ORDER 로 처음 고칠 항목, 없으면 null) }
 */
export function sepCheck({ puckStatus = 'ok', stickStatus = 'ok', stick = true, clash = false, luma = 0, noise = 0, stickFrames = 0, shaftFrames = 0 } = {}) {
  const g = {};
  // 퍽 ↔ 바닥: 자동 맞춤이 바닥과 겹쳐 허용 오차를 좁혔으면 보통 ('같은 색 물체'는 영역 안 물건 항목)
  g.floor = { grade: puckStatus === 'narrow' ? 'fair' : 'good', why: puckStatus === 'narrow' ? 'fair' : 'good' };
  // 퍽 ↔ 스틱: 테이프가 퍽과 같은 색이면 고쳐야 하고, 자루·그림자가 퍽 색이면(빼고 읽지만 퍽이 그 밑에 들어가면 놓칠 수 있음) 보통
  const shaft = stickFrames >= SHAFT_MIN_FRAMES && shaftFrames / stickFrames > SHAFT_OFTEN;
  g.stick = !stick ? { grade: 'fair', why: 'none' } : clash ? { grade: 'bad', why: 'tape' } : shaft ? { grade: 'fair', why: 'shaft' } : { grade: 'good', why: 'good' };
  // 밝기: 어둡고 자글거리면 고쳐야 하고(자동 맞춤이 카메라를 30fps 로 낮추는 조건과 같음), 어두운데 조금 자글거리면 보통.
  // 어둡기만 하고 영상이 깨끗하면 좋음 — 바닥(검정 매트·짙은 마루) 자체가 어두운 것일 수 있다
  const dark = luma > 0 && preferLowRate({ noise, luma });
  const dim = luma > 0 && luma < DARK_LUMA && noise > NOISE_HIGH * LIGHT_FAIR;
  g.light = dark ? { grade: 'bad', why: 'bad' } : dim ? { grade: 'fair', why: 'fair' } : { grade: 'good', why: 'good' };
  // 영역 안 물건: 퍽(또는 테이프)과 같은 색 물체가 보이면 고쳐야 한다
  g.clutter = puckStatus === 'same' ? { grade: 'bad', why: 'puck' } : stickStatus === 'same' ? { grade: 'bad', why: 'stick' } : { grade: 'good', why: 'good' };
  const items = SEP_ORDER.map((key) => ({ key, grade: g[key].grade, label: SEP_LABEL[key], gradeLabel: GRADE_LABEL[g[key].grade], note: NOTE[key][g[key].why] }));
  const first = FIX_ORDER.find((k) => g[k].grade !== 'good') || null;
  return { items, allGood: !first, first };
}

// ---- 3/3 움직여 보기 동안의 실시간 판정 (화면의 색 칠하기와 같은 재료) ----
// 영상마다 vision 이 세는 값(result.mix): 두 색에 다 맞는 픽셀(노랑으로 칠함)이 퍽 넓이의 몇 배인지, 영역에서 퍽 색인 비율,
// 퍽만 한 다른 빨간 덩어리 수. 최근 LIVE_N 장 중 몇 장이 그랬는지로 판정한다 (한두 장 튀는 것은 무시)

/** 실시간 판정에 쓰는 최근 영상 수 (30fps 에서 약 1.5초) */
export const LIVE_N = 45;
/** 한 영상에서 두 색에 다 맞는 픽셀이 퍽 넓이의 이 비율을 넘으면 그 영상은 '겹침' */
export const LIVE_BOTH = 0.3;
/** 영역에서 이 비율 넘게 퍽 색이면 그 영상은 '바닥이 퍽 색' (autotune FLOOR_RATIO 와 같은 값) */
export const LIVE_FLOOR = 0.05;
/** 최근 영상 중 이 비율 넘게 그러면 그 문제로 본다 */
export const LIVE_SHARE = 0.4;
/** 판정하려면 최근 영상이 이만큼은 있어야 한다 */
export const LIVE_MIN = 12;

export const LIVE_TEXT = {
  wait: '퍽은 빨강, 스틱 테이프는 초록으로 보이면 돼요',
  nostick: '스틱 테이프도 게임 판 안에서 움직여 보세요',
  clash: '퍽과 스틱 테이프 색이 비슷해요(노랑). 날에 다른 색 테이프를 감고 스틱 다시',
  floor: '바닥도 빨갛게 보여요. 자동 맞추기를 눌러 보세요',
  decoy: '게임 판 안에 퍽과 비슷한 물건이 빨갛게 보여요. 치우거나 자동 맞추기',
  good: '잘 나뉘어요. 퍽은 빨강, 스틱 테이프는 초록',
  goodNoStick: '퍽이 잘 보여요. 스틱 테이프도 등록하면 초록으로 보여요',
};
/** 원인별로 먼저 눌러 볼 단추 (3/3 막대): restick 스틱 다시, tune 자동 맞추기 */
export const LIVE_FIX = { clash: 'restick', floor: 'tune', decoy: 'tune' };

/**
 * 최근 영상 세기 -> 판정. counts: { n 영상 수, puck 퍽이 보인 수, stick 스틱 날이 보인 수, both 겹침 수, floor 바닥이 퍽 색인 수, decoy 다른 빨간 덩어리가 있던 수 },
 * stickModel: 스틱 테이프를 등록했는지, clash: 등록한 두 색이 거의 같은지 (colorsTooClose, 보지 않아도 겹침).
 * 반환: { key, grade: 'good' | 'wait' | 'bad', text, fix: 'restick' | 'tune' | null }
 */
export function liveSep({ n = 0, puck = 0, stick = 0, both = 0, floor = 0, decoy = 0 } = {}, { stickModel = true, clash = false } = {}) {
  const out = (key, grade) => ({ key, grade, text: LIVE_TEXT[key], fix: LIVE_FIX[key] || null });
  if (stickModel && clash) return out('clash', 'bad');
  if (n < LIVE_MIN) return out('wait', 'wait');
  const over = (k) => k / n > LIVE_SHARE;
  if (stickModel && over(both)) return out('clash', 'bad');
  if (over(floor)) return out('floor', 'bad');
  if (over(decoy)) return out('decoy', 'bad');
  if (puck / n < 0.3) return out('wait', 'wait');
  if (stickModel && stick / n < 0.1) return out('nostick', 'wait');
  return out(stickModel ? 'good' : 'goodNoStick', 'good');
}

/** 최근 LIVE_N 장의 영상별 표시를 모아 세는 창. push(flags) 로 넣고 counts() 로 센다 */
export const LIVE_BITS = { puck: 1, stick: 2, both: 4, floor: 8, decoy: 16 };
export function liveWindow(N = LIVE_N) {
  const ring = new Uint8Array(N);
  let len = 0, at = 0;
  return {
    push(f) { ring[at] = f; at = (at + 1) % N; if (len < N) len++; },
    reset() { len = 0; at = 0; },
    counts() {
      const c = { n: len, puck: 0, stick: 0, both: 0, floor: 0, decoy: 0 };
      for (let i = 0; i < len; i++) { const f = ring[i]; for (const k in LIVE_BITS) if (f & LIVE_BITS[k]) c[k]++; }
      return c;
    },
  };
}

/** 한 영상의 vision 결과 -> 창에 넣을 표시. seen: 추적기가 퍽을 보고 있는지 */
export function liveFlags(res, seen) {
  const m = res?.mix, B = LIVE_BITS;
  let f = seen ? B.puck : 0;
  if (res?.stick) f |= B.stick;
  if (m) {
    if (m.both > LIVE_BOTH) f |= B.both;
    if (m.floor > LIVE_FLOOR) f |= B.floor;
    if (m.decoys > 0) f |= B.decoy;
  }
  return f;
}
