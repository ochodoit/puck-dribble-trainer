// 등록 크기 검사 (시작 준비 3/3 움직여 보기): 퍽을 등록한 뒤 움직이는 퍽의 크기를 3초 모아,
// 그 가운데값이 등록한 크기와 2배 넘게 다르면 '퍽 다시 등록'을 안내한다.
// 등록할 때 퍽 일부만(반사, 가림) 잡혔거나 다른 물건(공의 무늬, 날)까지 잡히면 등록 크기가 틀어지고,
// 그러면 엔진이 진짜 퍽을 '너무 크다/작다'로 버려 자주 놓친다 (쇼츠 dev 놓침의 절반이 이런 구간, 2026-12-14).
// 크기는 등록 크기에 대한 비율로 모은다 (3/3 끝 자동 맞춤이 인식 해상도를 바꿔도 비율은 그대로). 판정은 순수 함수 (test/harness.html RS)

/** 움직이는 퍽을 이만큼(초) 모으면 판정 */
export const REG_SIZE_SECONDS = 3;
/** 적어도 이만큼(영상 수) 모여야 판정 (느린 기기에서 3초 동안 영상이 적으면 더 기다린다) */
export const REG_SIZE_MIN_FRAMES = 20;
/** 등록 크기의 이 배 넘게 크거나, 이 배의 역수보다 작으면 다시 등록 */
export const REG_SIZE_RATIO = 2;
/** 바닥 좌표로 한 영상 사이에 이만큼 넘게 옮겨 가야 '움직이는 퍽' (바닥 폭 1.5m 에서 약 0.5cm) */
export const REG_SIZE_MOVE = 0.003;
/** 영상 사이 시간이 이보다 길면(멈칫, 탭 전환) 그만큼만 센다 */
const MAX_STEP = 0.2;

export const REG_SIZE_NOTE = {
  big: '움직일 때 퍽이 등록할 때보다 2배 넘게 크게 보여요. 퍽만 원 안에 두고 [퍽 다시]로 다시 등록해 주세요',
  small: '움직일 때 퍽이 등록할 때보다 2배 넘게 작게 보여요. 퍽만 원 안에 두고 [퍽 다시]로 다시 등록해 주세요',
};
export const REG_SIZE_HINT = '퍽 크기가 등록과 달라요. 퍽 다시';

/** 새 창 (3/3 을 시작할 때마다, 퍽을 다시 등록하면 새로) */
export function regSizeWindow() {
  return { ratios: [], moveT: 0, last: null, at: null, verdict: null };
}

/**
 * 새 영상 하나를 넣는다. at: 영상 시각(ms), pos: 추적 중인 퍽 바닥 좌표 {x,y} (못 잡았으면 null),
 * area: 그 영상에서 온전히 보인 퍽 넓이 (가려진 조각, 떼어 낸 조각이면 0), regArea: 지금 등록 넓이 (같은 단위).
 * 판정이 나면(처음 한 번) 그 판정을 돌려주고, 아니면 null. 판정 뒤에는 더 모으지 않는다
 */
export function regSizePush(w, { at, pos, area, regArea }) {
  if (w.verdict) return null;
  const step = w.at == null ? 0 : Math.min(MAX_STEP, Math.max(0, (at - w.at) / 1000));
  w.at = at;
  if (!pos) { w.last = null; return null; }
  const moved = w.last && Math.hypot(pos.x - w.last.x, pos.y - w.last.y) > REG_SIZE_MOVE;
  w.last = { x: pos.x, y: pos.y };
  if (!moved || !(area > 0) || !(regArea > 0)) return null;
  w.moveT += step;
  w.ratios.push(area / regArea);
  const v = regSizeVerdict(w);
  if (v.status === 'wait') return null;
  w.verdict = v;
  return v;
}

/** 판정: { status: 'wait' | 'ok' | 'big' | 'small', ratio (가운데값, wait 이면 null), frames } */
export function regSizeVerdict(w) {
  const n = w.ratios.length;
  if (w.moveT < REG_SIZE_SECONDS || n < REG_SIZE_MIN_FRAMES) return { status: 'wait', ratio: null, frames: n };
  const s = w.ratios.slice().sort((a, b) => a - b);
  const ratio = n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const status = ratio > REG_SIZE_RATIO ? 'big' : ratio < 1 / REG_SIZE_RATIO ? 'small' : 'ok';
  return { status, ratio: +ratio.toFixed(2), frames: n };
}
