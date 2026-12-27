// 인식 자동 맞춤: 등록한 퍽·스틱 색과 이 집의 영상(바닥·조명·그림자·신발·카메라)을 보고
// 색 허용 오차, 인식 해상도, 카메라 프레임을 정한다. 집마다 카메라·각도·퍽·바닥 색이 달라 '인식 세부 조정'을
// 손으로 다시 만지지 않아도 되게 하려는 것.
//
// 허용 오차는 두 값 사이에서 고른다.
//  - need (아래쪽): 등록한 물체 자신이 다 잡히려면 필요한 값 — 그늘·반사·가장자리 때문에 물체 안에서도 색이 퍼져 있다
//    (vision.innerNeed: 등록할 때 잼, 3/3 움직여 보기에서 네 모서리를 돌며 잰 한가운데 색으로 보탬)
//  - 안전 (위쪽): 이 값으로 영역을 칠했을 때 바닥·그림자·얼룩이 '퍽만 한 덩어리'로 생기지 않는 값 (vision.distanceMap 으로 확인)
// need 보다 조금 넓게(× 1.35 → 1.2 → 1.1 중 안전한 가장 큰 값) 잡고, 그래도 안 되면 조금 좁혀 보고(퍽이 일부만 칠해져도
// 추적은 됨), 그래도 안 되면 퍽과 거의 같은 색이 영역에 있는 것이라 need 그대로 두고 알린다.
// 등록한 바로 그 화면에서 바닥이 통째로 칠해지거나 퍽이 안 읽히면, 견주는 방법을 바꿔 본다 (tuneColor, 2026-12-27).
import { labelBlobs, mergeBlobs, makeMatcher, THIN_RHO, THIN_LONG } from './vision.js';

export const TOL_MIN = 25;
export const TOL_MAX = 180;
/** need 에 곱해 볼 배율: 넓게(조명이 바뀌어도 잡히게) → 좁게. 1 미만은 '바닥과 겹쳐 좁힐 수밖에 없을 때' */
export const WIDEN = [1.35, 1.2, 1.1];
export const NARROW = [0.95, 0.85, 0.75];
/** 영역에서 이 비율 넘게 물체 색으로 칠해지면 바닥 자체가 물체 색 (덩어리를 세지 않아도 안전하지 않다) */
export const FLOOR_RATIO = 0.05;
/** 바닥과의 색 차이에 대한 상한 비율: 이보다 넓히면 물체 둘레(바닥과 섞인 테두리·그림자)까지 물체로 번진다 */
export const BG_CAP = 0.6;
/** 등록이 흐려 need 가 커도 넘지 않는 절대 상한 비율 */
export const BG_HARD = 0.7;
/** 칠해진 자리가 판의 이만큼에 퍼져 있으면(spreadOf) 신발이나 스틱이 아니라 바닥 자체다. 집 녹화 5,079장은 모두 0.2 아래, 바닥이 칠해진 사진은 0.36 위 */
export const SPREAD = 0.3;
/** 등록한 퍽이 이만큼 안 읽히면 실제로 찾아지는지 확인해 본다. 잘 되는 조합은 거의 모두 0.7 위, 윗면이 지워진 퍽은 0.55 아래 */
export const READ_MIN = 0.55;
/** 방법을 고를 때 가장 작은 허용 오차: 이보다 좁으면 카메라 잡음과 밝기 차이를 못 견딘다 */
export const TOL_LOW = 24;
/** 고른 값의 이 배에서 바닥이 칠해지면 바닥에 너무 붙은 값이다 (조금만 밝기가 바뀌어도 칠해진다) */
const EDGE = 1.15;
/** 방법을 바꾸려면: 여유(roomOf 의 room)가 ROOM_MIN 은 되고 퍽이 HOLD 만큼은 읽히고 (상표가 큰 퍽은 테두리만 읽혀도 속을 메워 따라간다), 실제 인식이 그 자리에서 퍽을 SEEN 점 넘게 찾아야.
 *  지금대로도 그 자리에서는 찾아지면(바닥만 칠해짐) FIRM 만큼 읽히는 것으로만. 이만하면 됐다고 볼 값은 READ_GOOD 과 ROOM_GOOD (색상만 견주는 방법은 밝기가 바뀌어도 그대로고 회색 물건을 안 집어 와서 ROOM_HUE 면 된다) */
const ROOM_MIN = 1.2, ROOM_GOOD = 2, ROOM_HUE = 1.35, HOLD = 0.3, FIRM = 0.5, READ_GOOD = 0.7;
export const SEEN = 0.4;

/**
 * 허용 오차 tol 로 칠했을 때 영역에 생기는 '가짜' 덩어리 (등록한 물체 자리는 distanceMap 에서 이미 뺐다).
 * kind 'puck': 추적이 퍽으로 볼 수 있는 크기(등록 면적의 25%~3배)의 덩어리가 하나라도 생기면 안전하지 않다.
 *   그보다 큰 덩어리(스케이트·신발·바지)는 추적이 '너무 큼'으로 거르므로 세지 않는다.
 * kind 'stick': 스틱은 가장 큰 덩어리를 고르므로 등록 면적의 30% 이상이면 크기와 상관없이 안전하지 않다.
 * 반환: { bad, ratio (칠해진 비율), worst (문제 덩어리 가장 큰 면적, 없으면 0) }
 */
export function falseBlobs(map, tol, area, kind = 'puck') {
  const { D, w, h, n } = map;
  const mask = new Uint8Array(w * h);
  let cnt = 0;
  for (let i = 0; i < D.length; i++) if (D[i] <= tol) { mask[i] = 1; cnt++; }
  const ratio = n ? cnt / n : 0;
  if (ratio > FLOOR_RATIO) return { bad: true, ratio, worst: Infinity };
  if (!cnt) return { bad: false, ratio, worst: 0 };
  const lo = Math.max(3, area * (kind === 'stick' ? 0.3 : 0.25)), hi = kind === 'stick' ? Infinity : area * 3;
  const R = Math.sqrt(area / Math.PI);
  let worst = 0;
  for (const b of mergeBlobs(labelBlobs(mask, w, h), 2)) {
    const a = b.px.length;
    // 추적이 지우는 가늘고 긴 줄(퍽 색 스틱 샤프트·그림자, vision THIN_*)은 퍽으로 잡히지 않으므로 세지 않는다
    if (kind === 'puck' && thinLine(b, a, R)) continue;
    if (a >= lo && a <= hi && a > worst) worst = a;
  }
  return { bad: worst > 0, ratio, worst };
}

/**
 * 허용 오차 고르기. need: 물체가 다 잡히는 값, map: vision.distanceMap 결과(없으면 영역 확인 없이 need 기준),
 * area: 등록 면적(처리 px), bgDist: 물체와 바닥 색 차이(모르면 0), read: 허용 오차 -> 퍽이 읽히는 비율 (모르면 null)
 * 반환: { tol, need, status: 'ok' | 'narrow' (바닥과 겹쳐 조금 좁힘) | 'same' (퍽과 거의 같은 색이 영역에 있음), worst, flood (바닥 자체가 칠해짐), room, share (더 좁혔으면 그때의 여유와 퍽이 읽히는 비율), edge (칠해지지는 않았고 바닥에 붙어 있어 당겨 둠) }
 */
export function chooseTolerance({ need, map = null, area = 0, bgDist = 0, kind = 'puck', read = null }) {
  need = clamp(Math.round(need || 0), TOL_MIN, TOL_MAX);
  // need 가 바닥과의 차이보다 커도(흐린 등록) 허용치는 바닥 차이의 BG_HARD 배를 넘지 않는다: 넘으면 바닥이 퍽으로 칠해진다 (2026-12-13 v19 시험)
  const cap = Math.min(bgDist > 0 ? Math.max(need, bgDist * BG_CAP) : TOL_MAX, bgDist > 0 ? Math.max(TOL_MIN, bgDist * BG_HARD) : Infinity);
  const fit = (k) => clamp(Math.round(Math.min(need * k, cap)), 20, 200);
  if (!map || !(area > 0)) return { tol: fit(WIDEN[1]), need, status: 'ok', worst: 0 };
  // 바닥 자체가 칠해지거나 조금만 더 넓으면 칠해질 때(EDGE): 구멍이나 반사 때문에 need 가 실제보다 크게 나왔을 수 있다. 퍽이 읽히는 데까지 좁힌다 (2026-12-27).
  // 신발이나 스틱 하나 때문이면 좁히지 않는다: 빨리 움직여 번진 퍽을 놓친다
  const squeeze = (t) => { const r = read && spreadOf(map, t) >= SPREAD ? roomOf(read, map, area, kind) : null; return r && r.room >= 1 && r.share >= FIRM ? { tol: r.tol, need: Math.round(r.lo), status: 'narrow', worst: 0, room: r.room, share: r.share } : null; };
  for (const k of [...WIDEN, ...NARROW]) {
    const t = fit(k); if (falseBlobs(map, t, area, kind).bad) continue;
    const s = squeeze(t * EDGE); return s && s.tol < t ? { ...s, edge: true } : { tol: t, need, status: k > 1 ? 'ok' : 'narrow', worst: 0 };
  }
  const t = fit(WIDEN[2]), s = squeeze(t), flood = !s && spreadOf(map, t) >= SPREAD;
  return s || { tol: t, need, status: 'same', worst: falseBlobs(map, t, area, kind).worst, ...(flood ? { flood } : {}) };
}

/** 칠해진 자리가 퍼진 정도: 판을 가로 8 × 세로 6 칸으로 나눠 10% 넘게 칠해진 칸의 비율 */
export function spreadOf(map, tol) {
  const { D, w, h, scan } = map, GX = 8, GY = 6;
  if (!scan) return 0;
  let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1;
  for (let y = 0; y < h; y++) if (scan[y * 2] >= 0) { x0 = Math.min(x0, scan[y * 2]); x1 = Math.max(x1, scan[y * 2 + 1]); y0 = Math.min(y0, y); y1 = y; }
  x0 = Math.max(0, x0); x1 = Math.min(w - 1, x1);
  const n = new Uint32Array(GX * GY), k = new Uint32Array(GX * GY);
  for (let y = y0; y <= y1; y++) {
    const row = Math.floor((y - y0) / (y1 - y0 + 1) * GY) * GX;
    if (scan[y * 2] >= 0) for (let x = Math.max(0, scan[y * 2]); x <= Math.min(w - 1, scan[y * 2 + 1]); x++) { const c = row + Math.floor((x - x0) / (x1 - x0 + 1) * GX); n[c]++; if (D[y * w + x] <= tol) k[c]++; }
  }
  const full = Math.max(...n) * 0.3; // 모서리에 걸린 작은 칸은 뺀다
  let all = 0, on = 0;
  for (let c = 0; c < n.length; c++) if (n[c] && n[c] >= full) { all++; if (k[c] > n[c] * 0.1) on++; }
  return all ? on / all : 0;
}

/** 허용 오차 tol 로 읽히는 비율. d: 작은 것부터 세운 색 거리(distanceMap 의 self) 또는 히스토그램(sampleCore 의 Uint32Array(257), 256 = 못 잡는 색) */
export function readShare(d, tol) {
  let k = 0, all = d.length;
  if (d instanceof Uint32Array) { all = 0; for (let v = 0; v < d.length; v++) { all += d[v]; if (v <= tol && v < 256) k += d[v]; } } else while (k < all && d[k] <= tol) k++;
  return all ? k / all : 0;
}

/**
 * 한 방법으로 고를 수 있는 폭. hi: 바닥이 안전한 가장 큰 값, tol: 그 안에서 고른 값, share: 그때 퍽이 읽히는 비율,
 * lo: 그만큼이 거의 다 읽히기 시작하는 값, room: hi / lo (1 에 가까우면 조금만 어두워져도 퍽을 놓치거나 바닥이 칠해진다). 가를 수 없으면 room 0
 */
export function roomOf(read, map, area, kind = 'puck') {
  let hi = 0;
  for (let t = TOL_LOW; t <= TOL_MAX; t *= 1.1) { if (falseBlobs(map, t, area, kind).bad) break; hi = t; }
  if (!hi) return { hi, lo: Infinity, tol: 0, share: 0, room: 0 };
  const best = read(Math.max(TOL_LOW, hi * 0.9)); let lo = TOL_LOW;
  while (read(lo) < best * 0.85) lo *= 1.06;
  // 여유가 있으면 그 가운데쯤(기하평균): 빨리 움직여 번지거나 어두운 구석으로 가도 읽히게, 바닥에서는 떨어지게
  const top = Math.max(TOL_LOW, hi * 0.9), base = Math.min(lo * WIDEN[0], top), tol = Math.round(Math.sqrt(base * top));
  return { hi, lo, tol, share: read(tol), room: hi / lo };
}

/**
 * 허용 오차를 고르고, 등록한 바로 그 화면에서 지금 방법으로 안 되면 견주는 방법까지 바꾼다 (2026-12-27).
 *  - 파란 매트의 푸르게 비친 검은 퍽: 색상만 견주면 매트도 같은 색이라 바닥이 다 칠해진다 -> 밝기까지 견준다 (model.rgb)
 *  - 윗면이 회색으로 빛나는 검은 퍽: 등록 색이 어두운 옆면이라 윗면이 그림자로 지워진다 -> 한가운데 색으로
 *  - 흰 상표가 큰 검은 퍽: 등록 색이 검정과 흰색을 섞은 회색이라 아무것도 안 읽힌다 -> 두 색 가운데 하나로
 *  - 공의 구멍이나 반사 때문에 허용 오차가 너무 크다 -> 같은 방법으로 좁힌다
 * 바닥이 안 칠해지고 퍽도 읽히면 아무것도 바꾸지 않는다. 바꿀 때는 그 설정으로 방금 그 화면을 실제로 읽어 보고, 퍽이 찾아지는 것만 쓴다.
 * vision: distanceMap, middleColor, partColors, readBack 을 가진 것, at: 방금 등록한 자리 { x, y } (없으면 방법은 그대로), bg: 바닥색 (방법을 바꾸면 bgDist 를 다시 잼), read: 자리 대신 쓸 읽힌 비율
 * 반환: chooseTolerance 의 것 + { luma, model (바꿨을 때: { r, g, b, rgb, bgDist, was (처음 잰 색: 원 안의 것이 이 퍽인지 알아볼 때) }) }
 */
export function tuneColor(vision, model, { need, zones = [], other = null, kind = 'puck', at = null, bg = null, read = null }) {
  const { area, bgDist = 0 } = model, spot = kind === 'puck' && at ? { x: at.x, y: at.y, area } : null;
  const look = (m) => { const map = vision.distanceMap(m, { exclude: zones, other, at: spot }); return map && { model: m, map, read: map.self ? (t) => readShare(map.self, t) : read }; };
  const cur = look(model), now = chooseTolerance({ need, map: cur?.map || null, area, bgDist, kind, read: cur?.read || null });
  now.luma = cur?.map.luma || 0;
  if (!cur || !spot || !cur.map.self.length) return now;
  const seen = (m, tol) => (vision.readBack(m, tol, spot) ?? 1) >= SEEN, tight = now.room < ROOM_GOOD && !now.edge, found = seen(model, now.tol);
  if (!now.flood && !tight && (cur.read(now.tol) >= READ_MIN || found)) return now;
  // 볼 순서: 색상만 견주는 방법이 밝기가 바뀌어도 그대로라 먼저. 넉넉한 것이 나오면 거기서 멈춘다
  const dye = (c) => ({ ...model, ...c, rgb: false, bgDist: bg ? Math.round(Math.hypot(c.r - bg.r, c.g - bg.g, c.b - bg.b)) : bgDist });
  const near = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 14, hue = (m) => makeMatcher(m, 1).chroma, plan = [cur.model];
  const mid = dye(vision.middleColor(spot)); if (!near(mid, model)) plan.push(mid);
  if (hue(model)) plan.push({ ...model, rgb: true }); if (hue(mid) && !near(mid, model)) plan.push({ ...mid, rgb: true });
  for (const c of vision.partColors(spot).map(dye)) if (!plan.some((m) => near(m, c))) plan.push(c, ...(hue(c) ? [{ ...c, rgb: true }] : []));
  let best = null;
  for (const m of plan) {
    const w = m === cur.model ? cur : look(m), r = roomOf(w.read, w.map, area);
    if (r.room < ROOM_MIN || r.share < (found ? FIRM : HOLD) || !seen(m, r.tol)) continue;
    const good = hue(m) ? ROOM_HUE : ROOM_GOOD, worth = r.share * Math.min(1, r.room / good);
    if (!best || worth > best.worth) best = { m, r, worth };
    if (r.share >= READ_GOOD && r.room >= good) break;
  }
  if (!best) return now;
  const { m, r } = best, out = { tol: r.tol, need: Math.round(r.lo), status: r.room >= ROOM_GOOD ? 'ok' : 'narrow', worst: 0, room: r.room, share: r.share, luma: now.luma };
  if (m !== cur.model) out.model = { r: m.r, g: m.g, b: m.b, bgDist: m.bgDist, rgb: !!m.rgb, was: { r: model.r, g: model.g, b: model.b } };
  return out;
}

/**
 * 맞출 때 쓸 need: 잰 값이 없으면(탭으로 지정해 색 퍼짐을 못 잰 스틱 등) 처음 허용 오차(defaultTol)로 어림한다.
 * 지금 허용 오차로 어림하면 맞출 때마다 WIDEN[0] / 1.2 배씩 커져 끝(TOL_MAX)까지 올라간다 (2026-11-29 녹화: 스틱 180)
 */
export const needOrGuess = (need, defaultTol) => (need > 0 ? need : defaultTol / 1.2);

/** 색 거리 히스토그램(Uint32Array(257), 256 = 못 잡는 색)의 분위수 */
export function histQuantile(hist, q) {
  let total = 0;
  for (let v = 0; v < hist.length; v++) total += hist[v];
  if (!total) return 0;
  const want = total * q;
  let s = 0;
  for (let v = 0; v < hist.length; v++) { s += hist[v]; if (s >= want) return v >= 256 ? Infinity : v; }
  return Infinity;
}

/**
 * 3/3 움직여 보기에서 네 모서리를 돌며 잰 퍽 한가운데 색 -> need (등록 때 잰 값과 큰 쪽).
 * 한가운데의 95% 가 잡히는 값 × 1.1 (먼 쪽 어두운 모서리·창가 밝은 모서리까지). 표본이 적으면 등록 값 그대로
 */
export function needFromTest(hist, registered) {
  let total = 0;
  for (let v = 0; v < hist.length; v++) total += hist[v];
  if (total < 60) return registered || 0;
  const q = histQuantile(hist, 0.95);
  const v = Number.isFinite(q) ? Math.round(q * 1.1) : TOL_MAX;
  return Math.max(registered || 0, Math.min(TOL_MAX, v));
}

/** 인식 해상도 후보 (설정 창과 같은 값) */
export const PROC_WIDTHS = [240, 320, 400];
/** 먼 쪽 모서리에서 퍽이 실제로 읽히는 픽셀 수(영역 배율 포함)가 이 이상이면 충분 — 덩어리 모양·중심이 안정적 */
export const FAR_WANT = 30;
/** 인식이 이 fps 아래면(기기가 버거움) 해상도를 올리지 않고, 내려도 되면 내린다 */
export const SLOW_FPS = 24;

/**
 * 인식 해상도 고르기 (3/3 움직여 보기 끝에).
 * far: 먼 쪽 표적에서 잰 퍽 면적 (지금 해상도 pw 의 처리 px), budget: 영역 크기 몫 배율 (vision.roi.budget),
 * srcW: 카메라 원본 폭, fps: 지금 인식 fps (0 = 모름).
 * 먼 쪽 퍽이 FAR_WANT 픽셀 이상 읽히는 가장 낮은 해상도 (낮을수록 가볍다). 어느 것도 안 되면 가장 높은 것.
 * 기기가 버거우면 올리지 않고, 기준의 60% 만 넘어도 낮은 쪽으로
 */
export function chooseProcWidth({ far, pw, budget = 1, srcW = 0, fps = 0 }) {
  if (!(far > 0) || !(pw > 0)) return pw;
  const eff = (P) => {
    const cap = Math.min(budget, 3, srcW > 0 ? srcW / P : 3);
    const s = Math.max(1, Math.floor(cap * 4) / 4);
    return far * (P / pw) ** 2 * s * s;
  };
  const slow = fps > 0 && fps < SLOW_FPS;
  const want = slow ? FAR_WANT * 0.6 : FAR_WANT;
  let pick = PROC_WIDTHS.find((P) => eff(P) >= want) ?? PROC_WIDTHS[PROC_WIDTHS.length - 1];
  if (slow && pick > pw) pick = pw;
  return pick;
}

/** 영상 자글거림(vision.noiseProbe 평균)이 이보다 크고 화면이 어두우면 카메라를 30fps 로 (노출이 길어져 잡음이 준다) */
export const NOISE_HIGH = 3.5;
export const DARK_LUMA = 110;
/** 카메라 프레임 자동: 어둡고 자글거리면 true (30fps 로 낮출 것) */
export function preferLowRate({ noise, luma }) {
  return noise > NOISE_HIGH && luma > 0 && luma < DARK_LUMA;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 덩어리가 퍽보다 가늘고 긴 줄인지 (길이 = 테두리 대각선 ≥ 퍽 지름 × THIN_LONG, 평균 폭 = 면적 / 길이 ≤ 2ρ). R: 퍽 반지름 */
function thinLine(b, a, R) {
  if (!(R > 0)) return false;
  const len = Math.hypot(b.maxx - b.minx + 1, b.maxy - b.miny + 1);
  return len >= THIN_LONG * 2 * R && a / len <= 2 * THIN_RHO * R;
}
