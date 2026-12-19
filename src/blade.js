// 테이프 감은 스틱 날 찾기 (2026-12-17). 영역 안에는 바닥, 퍽, 스틱뿐이라고 보고 날의 가운데, 방향, 두 끝을 낸다.
// 예전(vision.js)은 테이프 색에 가까운 픽셀만 골라서, 빨리 움직여 바닥색과 섞이거나 옆으로 서서 가늘어진 날을 못 읽었다 (집 녹화에서 장의 10~42%).
// 여기서는 밝기와 그림자를 걷어 낸 '색기'로 칸마다 테이프가 섞인 비율을 재고, 약한 신호도 덩어리 전체로 모은다 (같은 녹화에서 88~99%).
// 퍽을 날에 이어 붙이는 일(occlusion.js)에는 쓰지 않는다: 날을 더 자주 읽는다고 이어 붙인 퍽 자리가 나아지지 않았다.
// 검정, 흰색, 회색처럼 색기가 없는 테이프는 null 을 내고 예전 방식에 맡긴다.
const B = {
  chroma: 35,              // 테이프 색이 바닥과도 회색과도 이만큼은 달라야 쓴다. 바닥과만 견주면 색 있는 바닥(나무, 타일)에서 흰 테이프와 회색 바지, 신발이 같은 색기가 된다
  lo: 0.05, ratio: 0.12,   // 테이프가 섞인 비율의 바닥값, 어두워진 정도에 견준 비율 (그림자와 검은 자루를 거른다)
  perp: 0.75, dark: 0.08,  // 다른 색기(빨간 자루, 초록 퍽)가 섞인 정도의 한도, 바닥보다 어두운 정도
  seed: 0.08, grow: 0.45, total: 0.1, // 덩어리를 시작하고 넓히는 문턱, 날로 볼 가장 작은 양 (퍽 반지름² 기준)
  soft: 0.45, near: 5,     // 안 보이면 방금 있던 자리 near R 안에서만 문턱을 soft 배로 낮춰 한 번 더
  join: 6, off: 1, long: 7, // 퍽에 끊긴 조각을 잇는 거리, 옆으로 벗어난 한도, 날 길이의 한도 (R)
  prior: 0.12, hold: 250, margin: 1, edge: 0.6, cut: 0.03,
};
const CELLS = 4; // 퍽 반지름이 몇 칸인가 (puck-net.js 의 SceneMap 과 같다)
const lum = (c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;

/** 이 테이프 색이면 날을 새 방식으로 읽을 수 있는가 (검정, 흰색, 회색은 바닥을 어둡게 한 것과 구별이 안 된다). floor 를 모르면 흰 바닥으로 본다 */
export function tapeReadable(tape, floor = { r: 215, g: 215, b: 215 }) {
  const Y = lum(tape), k = Y / (lum(floor) || 1), far = (r, g, b) => Math.hypot(tape.r - r, tape.g - g, tape.b - b) >= B.chroma;
  return far(floor.r * k, floor.g * k, floor.b * k) && far(Y, Y, Y);
}

export class Blade {
  constructor() { this.n = 0; this.last = null; }
  reset() { this.last = null; }

  /**
   * map: SceneMap (rgb 칸 색, base 빈 바닥 밝기(모르면 0), mid 바닥색), tape: 등록한 테이프 색, puck: 등록한 퍽 색,
   * quad: 게임 영역 네 모서리(칸), at: 퍽 자리(칸)를 알면 [x, y]. 반환: null 또는 { x, y, dx, dy, len, wid, amount, ends } (칸)
   */
  find(map, tape, puck, quad, now, at = null) {
    const { w, h, rgb, base, mid } = map, n = w * h, R = CELLS;
    if (this.n !== n) { this.n = n; this.m = new Float32Array(n); this.s = new Float32Array(n); this.inside = new Uint8Array(n); this.lab = new Int32Array(n); this.q = new Int32Array(n); this.key = null; }
    const key = quad ? quad.join() : ''; if (key !== this.key) { this.key = key; this._area(w, h, quad, R); }
    const fY = lum(mid) || 1, tY = lum(tape), f = [mid.r - fY, mid.g - fY, mid.b - fY];
    const tint = (c) => { const Y = lum(c), k = Y / fY; return [c.r - Y - f[0] * k, c.g - Y - f[1] * k, c.b - Y - f[2] * k]; }; // 바닥색을 어둡게 한 것과 다른 만큼
    const t = tint(tape), tt = t[0] * t[0] + t[1] * t[1] + t[2] * t[2]; if (!tapeReadable(tape, mid)) return null;
    const p = tint(puck), alike = (p[0] * t[0] + p[1] * t[1] + p[2] * t[2]) / tt > 0.06; // 퍽에도 테이프 색기가 조금 있다: 퍽 자리의 옅은 신호는 버린다
    const { m, s, inside } = this;
    for (let i = 0, q = 0; i < n; i++, q += 3) {
      m[i] = 0; if (!inside[i]) continue;
      const r = rgb[q], g = rgb[q + 1], b = rgb[q + 2], Y = 0.299 * r + 0.587 * g + 0.114 * b, k = Y / fY;
      const d0 = r - Y - f[0] * k, d1 = g - Y - f[1] * k, d2 = b - Y - f[2] * k, a = (d0 * t[0] + d1 * t[1] + d2 * t[2]) / tt; if (a <= B.lo) continue;
      const F = base[i] > 0 ? base[i] : fY, D = (F - Y) / Math.max(20, F - Math.min(tY, F - 20)); if (D < B.dark || a < B.ratio * D) continue;
      if (alike && at && a < 0.5 && Math.hypot(i % w - at[0], ((i / w) | 0) - at[1]) < 1.15 * R) continue;
      const e0 = d0 - a * t[0], e1 = d1 - a * t[1], e2 = d2 - a * t[2]; if (Math.sqrt((e0 * e0 + e1 * e1 + e2 * e2) / tt) < B.perp * a + 0.04) m[i] = Math.min(1.2, a);
    }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      let v = 2 * m[i];
      for (let j = -1; j <= 1; j++) for (let e = -1; e <= 1; e++) { if (!j && !e) continue; const X = x + e, Z = y + j; if (X >= 0 && Z >= 0 && X < w && Z < h) v += m[Z * w + X] * (j && e ? 0.5 : 1); }
      s[i] = v / 8;
    }
    const last = this.last && now - this.last.t < B.hold ? this.last : null, hit = this._pick(w, h, R, 1, last) || (last ? this._pick(w, h, R, B.soft, last) : null);
    if (hit) this.last = { x: hit.x, y: hit.y, t: now };
    return hit;
  }

  /** 칸마다 0 영역 밖, 1 안, 2 안쪽 가장자리 */
  _area(w, h, quad, R) {
    const a = this.inside.fill(1); if (!quad) return;
    const cx = quad.reduce((z, p) => z + p[0], 0) / 4, cy = quad.reduce((z, p) => z + p[1], 0) / 4;
    for (let i = 0; i < 4; i++) {
      const p = quad[i], q = quad[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, c = -nx * p[0] - ny * p[1];
      if (nx * cx + ny * cy + c < 0) { nx = -nx; ny = -ny; c = -c; }
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) { const d = nx * x + ny * y + c; if (d < -B.margin * R) a[k] = 0; else if (d < B.edge * R && a[k]) a[k] = 2; }
    }
  }

  _pick(w, h, R, k, last) {
    const unit = R * R; let parts = this._parts(w, h, B.seed * k).filter((o) => o.A > 0.04 * unit);
    if (k < 1) parts = parts.filter((o) => Math.hypot(o.x - last.x, o.y - last.y) < B.near * R);
    if (!parts.length) return null;
    // 짙고 큰 덩어리가 날. 방금 있던 자리에서 멀거나, 날보다 길거나, 영역 가장자리에 걸친 것(바깥 물건)은 깎는다
    for (const o of parts) {
      const len = 3.46 * Math.sqrt(o.l1) / R; o.rank = o.E / unit - (last ? B.prior * Math.hypot(o.x - last.x, o.y - last.y) / R : 0) - (len > B.long ? 0.5 * (len - B.long) : 0);
      if (o.edge > 0.15 && parts.length > 1) o.rank -= 0.3 * Math.min(1, o.E / unit);
    }
    parts.sort((a, b) => b.rank - a.rank); let o = parts[0], span = this._span(o, w);
    for (const c of parts.slice(1)) {
      const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy); if (d > B.join * R || !(o.l1 / o.l2 > 4 ? Math.abs(dx * o.dy - dy * o.dx) < B.off * R : d < 4 * R)) continue;
      const u = this._merge(o, c), e = this._span(u, w); if (e[1] - e[0] <= B.long * R) { o = u; span = e; }
    }
    if (o.A < B.total * k * unit) return null;
    const [lo, hi] = span, c = (lo + hi) / 2, at = (z) => [o.x + z * o.dx, o.y + z * o.dy], [x, y] = at(c);
    return { x, y, dx: o.dx, dy: o.dy, len: hi - lo, wid: 3.46 * Math.sqrt(o.l2), amount: o.A / unit, ends: [at(lo), at(hi)] };
  }

  _parts(w, h, seed) {
    const { m, s, lab, q, inside } = this, n = w * h, out = []; lab.fill(0);
    for (let z = 0; z < n; z++) {
      if (lab[z] || !m[z] || s[z] < seed) continue;
      let a = 0, b = 0, edge = 0; const id = out.length + 1, o = { A: 0, E: 0, sx: 0, sy: 0, xx: 0, yy: 0, xy: 0 }; lab[z] = id; q[b++] = z;
      while (a < b) {
        const i = q[a++], x = i % w, y = (i / w) | 0, v = m[i]; if (inside[i] === 2) edge++;
        o.A += v; o.E += 2 * v * v; o.sx += v * x; o.sy += v * y; o.xx += v * x * x; o.yy += v * y * y; o.xy += v * x * y;
        for (let j = -1; j <= 1; j++) for (let e = -1; e <= 1; e++) { const X = x + e, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const r = Y * w + X; if (!lab[r] && m[r] > 0 && s[r] > seed * B.grow) { lab[r] = id; q[b++] = r; } }
      }
      o.cells = q.slice(0, b); o.edge = edge / b; out.push(this._axis(o));
    }
    return out;
  }
  _axis(o) {
    const x = o.sx / o.A, y = o.sy / o.A, a = o.xx / o.A - x * x, d = o.yy / o.A - y * y, b = o.xy / o.A - x * y, r = Math.sqrt((a - d) * (a - d) / 4 + b * b), th = 0.5 * Math.atan2(2 * b, a - d);
    return Object.assign(o, { x, y, l1: (a + d) / 2 + r, l2: Math.max(0.05, (a + d) / 2 - r), dx: Math.cos(th), dy: Math.sin(th) });
  }
  _merge(a, b) { const o = { edge: a.edge, rank: a.rank }; for (const k of ['A', 'E', 'sx', 'sy', 'xx', 'yy', 'xy']) o[k] = a[k] + b[k]; o.cells = new Int32Array(a.cells.length + b.cells.length); o.cells.set(a.cells); o.cells.set(b.cells, a.cells.length); return this._axis(o); }
  /** 축을 따라 잰 두 끝 (양 끝 3%는 버린다) */
  _span(o, w) { const p = new Float32Array(o.cells.length); o.cells.forEach((i, k) => { p[k] = (i % w - o.x) * o.dx + (((i / w) | 0) - o.y) * o.dy; }); p.sort(); return [p[(p.length * B.cut) | 0], p[Math.min(p.length - 1, (p.length * (1 - B.cut)) | 0)]]; }
}
