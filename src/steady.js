// 카메라(휴대폰)를 손에 들고 있는지 (2026-12-27): 카메라를 켠 15명 중 6명이 바닥 맞추기에서 떠났고 모두 휴대폰이었다.
// 손에 든 채 완료를 누르면 다음 단계(퍽 등록)는 될 수 없는데, 앱은 "퍽을 원 안에 놓아요"만 되풀이했다. 세 가지를 본다:
//  1) held(): 휴대폰의 움직임 센서. 이것만 '들고 있다'고 잘라 말한다. 아이폰은 센서에 허락 창이 하나 더 필요해 쓰지 않는다 (null: 모름)
//  2) moving: 영상. 흑백으로 줄인 두 장(0.1초쯤 사이)에서 무늬 있는 칸이 거의 다 함께 움직이나. 드리블하는 집 녹화 2048장에서 잘못 본 것 0장이지만,
//     세워 둔 휴대폰 바로 앞에 사람이 서면(완료를 누를 때) 몸이 화면을 채워 구별되지 않는다: 물어보는 도움말에만 쓴다
//  3) strayed(): 적어 둔 화면과 통째로 달라졌나. 등록에서 견주는 빈 바닥을 새로 적어야 하는지

export const SMALL = 96;   // 줄인 영상의 긴 변 (px)
const CELL = 12;           // 칸 크기 (px)
const TEXTURE = 20;        // 무늬가 있다고 보는 기울기 제곱 평균 (밝기 단계²/px²). 민무늬 바닥은 옮겨 갔는지 알 수 없다
const STILL = 0.06;        // 이보다 적게 옮겨 간 칸은 그대로 (px)
const CHANGED = 0.15;      // 한참 떨어진 두 장: 칸의 무늬가 이만큼 달라졌으면 바뀐 칸 (0 같은 무늬, 1 다른 무늬)

/** a, b: 흑백 영상 (w × h 배열), 앞 장과 뒤 장. 반환: { n 무늬 있는 칸 수, share 그 가운데 옮겨 간 칸 비율, wide 옮겨 간 칸이 퍼진 폭과 높이 (0..1) } */
export function shift(a, b, w, h) {
  const cols = Math.floor(w / CELL), rows = Math.floor(h / CELL), ox = Math.floor((w - cols * CELL) / 2), oy = Math.floor((h - rows * CELL) / 2);
  let n = 0, moved = 0, x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const xa = Math.max(1, ox + c * CELL), xb = Math.min(w - 1, ox + (c + 1) * CELL), ya = Math.max(1, oy + r * CELL), yb = Math.min(h - 1, oy + (r + 1) * CELL);
    let mean = 0, k = 0;
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { mean += b[y * w + x] - a[y * w + x]; k++; }
    mean /= k; // 밝기가 통째로 바뀐 만큼은 움직임이 아니다 (전등, 자동 밝기)
    let xx = 0, yy = 0, xy = 0, xt = 0, yt = 0;
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
      const i = y * w + x, gx = (a[i + 1] - a[i - 1] + b[i + 1] - b[i - 1]) / 4, gy = (a[i + w] - a[i - w] + b[i + w] - b[i - w]) / 4, t = b[i] - a[i] - mean;
      xx += gx * gx; yy += gy * gy; xy += gx * gy; xt += gx * t; yt += gy * t;
    }
    if ((xx + yy) / k < TEXTURE) continue;
    n++;
    // 옮겨 간 거리 (루카스와 카나데). lam: 한 방향 줄무늬만 있는 칸에서 값이 튀지 않게
    const lam = (xx + yy) * 0.02, A = xx + lam, D = yy + lam, det = A * D - xy * xy;
    if (Math.hypot(D * xt - xy * yt, A * yt - xy * xt) / det <= STILL) continue;
    moved++; x0 = Math.min(x0, c / (cols - 1)); x1 = Math.max(x1, c / (cols - 1)); y0 = Math.min(y0, r / (rows - 1)); y1 = Math.max(y1, r / (rows - 1));
  }
  return { n, share: n ? moved / n : 0, wide: moved ? [x1 - x0, y1 - y0] : [0, 0] };
}

/**
 * 한참 떨어진 두 장에서 카메라 자리가 달라졌나. 한 번에 크게 밀리면 겹치는 곳이 없어 옮겨 간 거리로는 못 잰다: 칸마다 무늬가 달라졌는지 본다.
 * 밝기가 통째로 바뀌거나(전등) 서서히 어두워진 것은 같은 무늬다. a 에 무늬가 있던 칸만 본다: 민무늬 바닥에 사람과 스틱이 들어온 것은 카메라가 움직인 것이 아니다
 */
export function changed(a, b, w, h) {
  const cols = Math.floor(w / CELL), rows = Math.floor(h / CELL), ox = Math.floor((w - cols * CELL) / 2), oy = Math.floor((h - rows * CELL) / 2);
  let n = 0, diff = 0, x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, ga = 0, k = 0;
    for (let y = Math.max(1, oy + r * CELL); y < Math.min(h - 1, oy + (r + 1) * CELL); y++) for (let x = Math.max(1, ox + c * CELL); x < Math.min(w - 1, ox + (c + 1) * CELL); x++) {
      const i = y * w + x, p = a[i], q = b[i]; k++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q;
      ga += ((a[i + 1] - a[i - 1]) ** 2 + (a[i + w] - a[i - w]) ** 2) / 4;
    }
    if (ga / k < TEXTURE) continue;
    n++;
    const va = aa - sa * sa / k, vb = bb - sb * sb / k; // 1 - 2ab/(aa+bb): 무늬가 같으면 0, 아무 상관 없으면 1
    if (1 - 2 * (ab - sa * sb / k) / Math.max(1e-6, va + vb) <= CHANGED) continue;
    diff++; x0 = Math.min(x0, c / (cols - 1)); x1 = Math.max(x1, c / (cols - 1)); y0 = Math.min(y0, r / (rows - 1)); y1 = Math.max(y1, r / (rows - 1));
  }
  return { n, share: n ? diff / n : 0, wide: diff ? [x1 - x0, y1 - y0] : [0, 0] };
}
export const apart = (s) => s.n >= 5 && s.share >= 0.6 && s.wide[0] >= 0.6 && s.wide[1] >= 0.6;

/** 영상 한 장 사이에 카메라가 움직였나. 무늬 있는 칸이 너무 적으면 모른다(null) */
export const cameraMoved = (s) => (s.n < 5 ? null : s.share >= 0.7 && s.wide[0] >= 0.6 && s.wide[1] >= 0.6);

const EVERY = 95, SPAN = 1500; // 0.1초마다 한 번, 지난 1.5초를 본다
const TURNS = 2000, CALM = 400, TREMOR = 0.35; // 센서: 지난 2초 가운데 가장 잠잠한 0.4초의 떨림이 이 값(도/초)을 넘으면 손. 거치대는 0.1 안팎, 손은 0.5~3
export class HandWatch {
  constructor() { this.canvas = null; this.turns = []; this.reset(); }
  /** 움직임 센서 값 하나: 세 축으로 도는 빠르기 (도/초) */
  turn(a, b, c, now) { this.turns.push([a || 0, b || 0, c || 0, now]); while (now - this.turns[0][3] > TURNS) this.turns.shift(); }
  /** 손에 들고 있나 (true, false). 센서가 없거나 막 켜졌으면 모른다(null). 화면을 누를 때 거치대가 흔들려도 사이사이 잠잠한 때가 있다 */
  held(now = performance.now()) {
    const t = this.turns, n = t.length;
    if (n < 20 || now - t[n - 1][3] > 500 || t[n - 1][3] - t[0][3] < TURNS * 0.5) return null;
    let calm = Infinity;
    for (let i = 0; i < n; i += 4) {
      let j = i; const s = [0, 0, 0]; while (j < n && t[j][3] - t[i][3] < CALM) { for (let k = 0; k < 3; k++) s[k] += t[j][k]; j++; }
      if (j >= n && t[n - 1][3] - t[i][3] < CALM * 0.9) break;
      const m = j - i; if (m < 5) continue;
      let v = 0; for (let q = i; q < j; q++) for (let k = 0; k < 3; k++) v += (t[q][k] - s[k] / m) ** 2; // 센서의 치우침(늘 같은 값)은 뺀다
      calm = Math.min(calm, Math.sqrt(v / m));
    }
    return calm === Infinity ? null : calm > TREMOR;
  }
  reset() { this.prev = null; this.at = -1e9; this.log = []; this.dim = ''; }
  /** 새 카메라 영상 (화면 고리에서 부른다) */
  look(video, now) {
    if (now - this.at < EVERY) return;
    const W = video.videoWidth, H = video.videoHeight;
    if (!W || !H) return;
    const k = SMALL / Math.max(W, H), w = Math.max(CELL * 2, Math.round(W * k)), h = Math.max(CELL * 2, Math.round(H * k)), dim = `${w}x${h}`;
    this.canvas ||= document.createElement('canvas');
    if (this.dim !== dim) { this.canvas.width = w; this.canvas.height = h; this.ctx = this.canvas.getContext('2d', { willReadFrequently: true }); this.dim = dim; this.prev = null; this.log = []; }
    this.ctx.imageSmoothingQuality = 'high';
    this.ctx.drawImage(video, 0, 0, w, h);
    const d = this.ctx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    if (this.prev && now - this.at < 500) { const s = shift(this.prev, g, w, h); this.add(cameraMoved(s), now, s.share); } else this.log = []; // 화면이 멈췄다 이어진 사이는 견주지 않는다
    this.prev = g; this.at = now;
  }
  add(moved, now, share = 0) { this.log.push({ moved, now, share }); while (this.log.length && now - this.log[0].now > SPAN) this.log.shift(); }
  /** 지난 0.4초 동안 화면이 잠잠했나 (멀리 선 사람쯤은 움직여도) */
  get quiet() { const t = this.log.slice(-4); return t.length === 4 && t.every((x) => x.share <= 0.3); }
  /**
   * 지금 화면을 적어 둔다 (sure: 그때 화면이 잠잠했다) / 그때와 통째로 달라졌나.
   * 카메라가 옮겨졌거나(손에 들었다가 세움, 건드림) 사람 몸이 화면을 거의 다 가렸다. 사람은 곧 물러나고 화면이 돌아온다: 얼마나 오래 그런지는 부르는 쪽이 센다
   */
  view() { return this.prev && { g: this.prev, dim: this.dim, sure: this.quiet }; }
  strayed(v) {
    if (!v || !this.prev) return false;
    if (this._s?.v !== v || this._s.g !== this.prev) this._s = { v, g: this.prev, r: v.dim !== this.dim || apart(changed(v.g, this.prev, this.canvas.width, this.canvas.height)) }; // 새 영상마다 한 번만 잰다
    return this._s.r;
  }
  /** 지난 1.5초 내내 화면이 통째로 움직였나 (손에 들었거나, 사람이 카메라 바로 앞에 있거나) */
  get moving() {
    const seen = this.log.filter((x) => x.moved !== null);
    return seen.length >= 5 && seen[seen.length - 1].now - seen[0].now > SPAN * 0.6 && seen.filter((x) => x.moved).length >= seen.length * 0.7;
  }
}
