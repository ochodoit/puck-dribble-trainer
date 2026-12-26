// 저절로 등록할 때의 문지기 (2026-12-23 회의): 원 안에 놓인 것이 퍽(공)이나 스틱 날처럼 생겼는지 모양과 크기만 본다. 화면 없는 순수 계산.
// 등록 단추를 누르는 방식에서는 쓰지 않는다 (사람이 누른 것이 확인이므로).
// 원 안에 잘린 조각이 아니라 물체 전체를 본다: 원 안 물체에서 시작해 바닥색이 아닌 픽셀을 이어 간다 (장갑, 발, 손은 원 밖으로 이어진다).

/** 물체 전체의 모양. frame: ImageData 꼴, seed: 원 안 물체의 중심과 넓이, bg: 바닥색, th: 바닥과 다르다고 보는 거리, reach: 살펴볼 반지름(px), floor: 비었을 때의 바닥 픽셀 (vision.floorPhoto),
 *  trim: 물체 지름의 1/5 보다 가는 선(판자 이음새, 타일 줄눈)을 떼고 본다 */
export function wholeShape(frame, seed, bg, th, reach, floor = null, trim = false) {
  const { data: d, width: W, height: H } = frame, T2 = th * th;
  const x0 = Math.max(0, Math.floor(seed.x - reach)), x1 = Math.min(W - 1, Math.ceil(seed.x + reach));
  const y0 = Math.max(0, Math.floor(seed.y - reach)), y1 = Math.min(H - 1, Math.ceil(seed.y + reach));
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w < 3 || h < 3) return null;
  const raw = (x, y) => { const p = (y * W + x) * 4, a = d[p] - bg.r, b = d[p + 1] - bg.g, c = d[p + 2] - bg.b; if (a * a + b * b + c * c < T2) return false;
    if (!floor) return true; const e = d[p] - floor[p], f = d[p + 1] - floor[p + 1], g = d[p + 2] - floor[p + 2]; return e * e + f * f + g * g >= 1444; }; // 1444 = 38²: 빈 바닥과 같은 픽셀은 물체가 아니다
  const side = trim ? Math.max(2, Math.round(0.4 * Math.sqrt((seed.area || 20) / Math.PI))) : 1, thick = side > 1 ? thickOnly(raw, x0, y0, w, h, side) : null;
  const on = thick ? (x, y) => thick[(y - y0) * w + x - x0] === 1 : raw;
  // 시작: 중심에서 가장 가까운 물체 픽셀
  let sx = -1, sy = -1, bd = Infinity;
  const near = Math.max(3, Math.sqrt((seed.area || 20) / Math.PI) * 1.5);
  for (let y = Math.max(y0, Math.floor(seed.y - near)); y <= Math.min(y1, Math.ceil(seed.y + near)); y++) for (let x = Math.max(x0, Math.floor(seed.x - near)); x <= Math.min(x1, Math.ceil(seed.x + near)); x++) {
    const q = (x - seed.x) ** 2 + (y - seed.y) ** 2;
    if (q < bd && on(x, y)) { bd = q; sx = x; sy = y; }
  }
  if (sx < 0) return null;
  const seen = new Uint8Array(w * h), st = [(sy - y0) * w + sx - x0]; seen[st[0]] = 1;
  let edge = 0, bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  while (st.length) {
    const j = st.pop(), lx = j % w, ly = (j - lx) / w;
    if (lx < bx0) bx0 = lx; if (lx > bx1) bx1 = lx; if (ly < by0) by0 = ly; if (ly > by1) by1 = ly;
    if (lx === 0 || ly === 0 || lx === w - 1 || ly === h - 1) edge++;
    for (let ny = ly - 1; ny <= ly + 1; ny++) for (let nx = lx - 1; nx <= lx + 1; nx++) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const k = ny * w + nx;
      if (!seen[k] && on(nx + x0, ny + y0)) { seen[k] = 1; st.push(k); }
    }
  }
  // 안쪽 구멍 메우기: 퍽 가운데의 흰 상표 때문에 둥글지 않다고 보던 것 (집 녹화). 상자 가장자리에서 닿을 수 있는 바깥(2)만 빼고 모두 물체로
  const out = [];
  const push = (x, y) => { const k = y * w + x; if (!seen[k]) { seen[k] = 2; out.push(k); } };
  for (let x = bx0; x <= bx1; x++) { push(x, by0); push(x, by1); }
  for (let y = by0; y <= by1; y++) { push(bx0, y); push(bx1, y); }
  while (out.length) { const j = out.pop(), lx = j % w, ly = (j - lx) / w; if (lx > bx0) push(lx - 1, ly); if (lx < bx1) push(lx + 1, ly); if (ly > by0) push(lx, ly - 1); if (ly < by1) push(lx, ly + 1); }
  let n = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (let ly = by0; ly <= by1; ly++) for (let lx = bx0; lx <= bx1; lx++) if (seen[ly * w + lx] !== 2) { n++; mx += lx; my += ly; xx += lx * lx; yy += ly * ly; xy += lx * ly; }
  mx /= n; my /= n;
  const a = xx / n - mx * mx + 1 / 12, b = xy / n - mx * my, c = yy / n - my * my + 1 / 12; // 1/12: 픽셀 하나의 넓이
  const tr = (a + c) / 2, root = Math.sqrt(Math.max(0, ((a - c) / 2) ** 2 + b * b)), l1 = tr + root, l2 = Math.max(1e-6, tr - root);
  return { n, x: mx + x0, y: my + y0, long: 4 * Math.sqrt(l1), short: 4 * Math.sqrt(l2), ratio: Math.sqrt(l1 / l2), angle: 0.5 * Math.atan2(2 * b, a - c), solid: n / (4 * Math.PI * Math.sqrt(l1 * l2)), edge, bw: bx1 - bx0 + 1, bh: by1 - by0 + 1 };
}

/** 한 변 side 인 네모가 들어가는 굵기만 남긴다 (여는 연산). 누적합으로 */
function thickOnly(on, x0, y0, w, h, side) {
  const sum = (get) => { const s = new Int32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += get(x, y); s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row; } return s; };
  const box = (s, ax, ay, bx, by) => s[by * (w + 1) + bx] - s[ay * (w + 1) + bx] - s[by * (w + 1) + ax] + s[ay * (w + 1) + ax]; // [ax, bx) x [ay, by)
  const a = sum((x, y) => (on(x + x0, y + y0) ? 1 : 0)), full = side * side;
  const b = sum((x, y) => (x + side <= w && y + side <= h && box(a, x, y, x + side, y + side) === full ? 1 : 0)); // 왼쪽 위 모서리가 (x, y) 인 네모가 꽉 찼나
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (box(b, Math.max(0, x - side + 1), Math.max(0, y - side + 1), x + 1, y + 1) > 0) out[y * w + x] = 1;
  return out;
}

/** 퍽이나 공으로 볼 수 있는 폭: 게임 영역 폭 대비 (매트 0.6m 에 퍽이면 0.13, 3m 에 작은 공이면 0.014) */
export const PUCK_REL = [0.01, 0.15];
/**
 * 세운 영상은 바닥이 좁게 보여 진짜 퍽도 영역 폭의 15%를 넘는다: 영상 폭의 이만큼(그림자까지 80cm 앞의 퍽)까지는 퍽 크기로 본다.
 * 눕힌 영상의 15%는 그대로 둔다: 집 녹화의 장갑이 17%이고 모양은 퍽만큼 둥글어 크기로만 갈린다 (2026-12-26, 바닥 사진 40장과 집 녹화)
 */
export const TALL_PUCK_MAX = 0.16;
/** 스틱 날(테이프)은 등록한 퍽 지름의 몇 배보다 긴지 (집 녹화: 날 5배, 벗어 둔 장갑 2.6배) */
export const BLADE_LEN = 3;

/**
 * 원 안의 물체를 저절로 등록해도 되는지.
 * 'ok' | 'big'(퍽보다 큼: 장갑, 발) | 'shape'(둥글지 않음) | 'held'(손, 스틱, 다리가 닿아 있음) | 'puck'(스틱 차례인데 퍽) | 'short'(스틱 날로 보기에 짧음)
 * likePuck: 물체 색이 등록한 퍽과 비슷한지. 날에 퍽이 붙어 같이 놓이면 퍽 색이 스틱으로 등록되므로, 날만큼 넓을 때(퍽의 3배)만 받는다 (검정 퍽에 검정 테이프는 통과)
 * s: vision.autoCalibSample 결과 (status 'ok'), w: wholeShape 결과, areaW: 그 줄의 게임 영역 폭(px), puck: 등록한 퍽 (스틱 차례)
 * near: 폭이 이 px 까지면 영역 폭과 상관없이 퍽 크기로 본다 (세운 영상, TALL_PUCK_MAX)
 */
export function regVerdict(target, s, w, areaW, puck = null, likePuck = false, near = 0) {
  if (!w || !(areaW > 0)) return 'shape';
  const flat = Math.abs(w.angle) < 0.25; // 카메라가 낮으면 퍽은 옆으로 납작해 보인다
  // 원보다 큰 것(s.wide)과 영역 폭의 15%를 넘는 것은 가까이 보이는 퍽일 때만 받는다: 가까우면 내려다보여 더 둥글다. 장갑은 1.33~1.38 (집 녹화)
  const near1 = target === 'puck' && (s.wide || w.long > areaW * PUCK_REL[1]);
  const round = near1 ? w.solid > 0.9 && w.ratio < 1.3 : w.solid > 0.86 && w.ratio < (flat ? 1.8 : 1.4);
  if (target === 'stick') {
    const pd = puck?.area > 0 ? 2 * Math.sqrt(puck.area / Math.PI) : 0;
    if (pd && (round && w.long < pd * 1.6 || likePuck && s.area < puck.area * 3)) return 'puck';
    // 날은 가늘고 길거나(2.2배) 자루와 꺾여 속이 빈다(0.8 아래). 장갑, 신발은 속이 찬 덩어리 (집 녹화: 장갑 0.94, 날 0.15~0.6)
    if (round || (pd && w.long < pd * BLADE_LEN) || (w.solid > 0.8 && w.ratio < 2.2)) return 'short';
    return 'ok';
  }
  const rel = w.long / areaW;
  // 색이 둘로 갈라져도 전체가 둥글면 닿은 것이 아니라 퍽의 옆면과 그림자다 (2026-12-26 바닥 사진: 햇빛에 선 퍽이 '손과 스틱을 떼면'에 걸렸다)
  if (w.edge > 0 || (rel > 0.3 && w.long > near) || (s.separated && w.n > s.area * 1.6 && !round)) return 'held';
  if (rel > PUCK_REL[1] && w.long > near) return 'big';
  if (!round || rel < PUCK_REL[0]) return 'shape';
  return 'ok';
}

/** 저절로 이어 가는 등록의 차례. 시간 제한은 없다: 조건이 맞을 때까지 그 자리에서 기다린다 */
export const REG_TIME = { ready: 2, empty: 1, clear: 2, turn: 2 };
/** 원 안에 보이는 두 덩어리가 같은 자리의 같은 것인가 (바닥 무늬는 가만히 있고, 손과 스틱은 움직인다) */
const sameSpot = (a, b) => a.status === b.status && (a.status !== 'ok' || (Math.hypot(a.cx - b.cx, a.cy - b.cy) < 2 && Math.abs(a.area - b.area) <= Math.max(6, b.area * 0.25)));
/** 자리는 처음 본 그대로여야 하고, 크기는 조금씩 바뀌는 것을 따라간다 (밝기에 따라 커지고 줄어드는 전등 반사) */
const follows = (m, s) => { if (!sameSpot(m, s)) return false; m.area = s.area; return true; };
export class RegFlow {
  /** target: 'puck' (준비 2초 -> 원이 1초 빔 -> 놓기) | 'stick' (퍽을 빼 원이 2초 빔 -> 이번엔 스틱 2초 -> 놓기) */
  constructor(target) { this.target = target; this.phase = target === 'stick' ? 'clear' : 'ready'; this.t = 0; this.busy = false; this.why = ''; this.whyT = 0; this.marks = []; this.odd = null; this.still = 0; }
  get open() { return this.phase === 'place'; }
  /**
   * 원이 비었나 (2026-12-26). odd: 놓인 물건으로 볼 것 (퍽 차례엔 퍽처럼 생긴 것, 스틱 차례엔 방금 등록한 퍽).
   * 그 밖에 보이는 것은 가만히 있으면 바닥 무늬다. 처음 보는 자리에 나타나면(움직이는 손, 스틱, 밝기에 따라 커지는 반사) null.
   * 퍽 차례에 퍽처럼 생긴 것이 5초 동안 꼼짝 않으면 둥근 전등 반사 같은 무늬로 보고 넘어간다. 처음부터 놓여 있던 진짜 퍽이면 들었다 놓을 때 등록된다.
   * 스틱 차례에 퍽을 빼기를 기다리는 데에는 시간 제한이 없다
   */
  clear(s, odd, dt = 0) {
    if (s.status === 'none') return true;
    if (odd) {
      if (this.odd && follows(this.odd, s)) this.still += dt; else { this.odd = { ...s }; this.still = 0; }
      return this.target === 'puck' && this.still >= 5;
    }
    if (this.marks.some((m) => follows(m, s))) return true;
    this.marks.push({ ...s }); if (this.marks.length > 6) this.marks.shift();
    return null;
  }
  _to(phase) { this.phase = phase; this.t = 0; }
  /** 처음부터 원 안에 있던 것이 치워졌나 */
  left(s) { return !this.odd || !sameSpot(this.odd, s); }
  /** empty: 원이 비었는지 (true, false. null 은 아직 모름: 처음 보는 무늬. 시간을 처음부터 다시 세지 않고 조금만 물린다). 반환: 차례가 바뀌었으면 true */
  step(empty, dt) {
    const was = this.phase; this.busy = !empty;
    if (this.phase === 'ready' || this.phase === 'turn') { this.t += dt; if (this.t >= REG_TIME[this.phase]) this._to(this.phase === 'ready' ? 'empty' : 'place'); }
    else if (this.phase === 'empty' || this.phase === 'clear') { this.t = empty ? this.t + dt : empty === null ? Math.max(0, this.t - dt * 4) : 0; if (this.t >= REG_TIME[this.phase]) this._to(this.phase === 'empty' ? 'place' : 'turn'); }
    return was !== this.phase;
  }
  /** 까닭 글이 깜박이지 않게: 같은 까닭이 0.5초 이어질 때만 바꾼다 */
  reason(v, dt) { if (v === this.why) { this.whyT = 0; return false; } this.whyT = v === this._next ? this.whyT + dt : 0; this._next = v; if (this.whyT < 0.5) return false; this.why = v; this.whyT = 0; return true; }
}
