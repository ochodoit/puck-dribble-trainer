// 퍽 찾기용 작은 학습망: 게임 판 전체를 한 번에 보고 '퍽이 있을 만한 자리'를 점수와 함께 낸다 (second-eye.js 가 쓴다).
// 색 덩어리를 고르는 vision.js 와 달리 색, 모양, 스틱, 바닥과의 차이, 움직임을 함께 본다. 그림은 이 기기 안에서만 계산하고 밖으로 보내지 않는다.
// 입력: 퍽 반지름이 4칸이 되게 줄인 지도 7장. 출력: 4칸마다 [점수, dx, dy]. 가중치는 puck-net-weights.js (손 정답 영상으로 학습)
const CH = 7; // 0 퍽색 닮음, 1 바닥 대비 밝기, 2 스틱색 닮음, 3 빈 바닥과 차이, 4 바닥색과 차이, 5 판 안, 6 앞 영상과 차이
const colorKey = (c) => { const Y = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; return [Y, c.r - Y, c.g - Y, c.b - Y]; };
const FAR = 35 * 35 * Math.log(256); // 이보다 먼 색은 닮음이 0 (바이트로 내림)
/** 색 거리의 제곱 -> 닮음 0~255 */
const likeness = (e) => { if (e > FAR) return 0; const t = Math.sqrt(e) / 35; return 255 * Math.exp(-t * t); };
/** N 칸을 M 칸으로 줄일 때 읽을 자리: 칸마다 n 번, 앞 칸 a, 뒤 칸 b, 섞는 비율 f. 크기가 그대로면 다시 셈하지 않는다 */
function sampleAxis(N, M, n, s) {
  const a = new Int32Array(M * n), b = new Int32Array(M * n), f = new Float64Array(M * n);
  for (let i = 0; i < M; i++) {
    const c = (i + 0.5) * N / M - 0.5;
    for (let k = 0; k < n; k++) {
      const X = c + ((k + 0.5) / n - 0.5) * s, x0 = X < 0 ? 0 : X > N - 1 ? N - 1 : X | 0, q = i * n + k;
      a[q] = x0; b[q] = x0 < N - 1 ? x0 + 1 : x0; f[q] = Math.max(0, Math.min(1, X - x0));
    }
  }
  return { a, b, f };
}

/** 장면 지도 만들기 (학습할 때와 똑같은 셈이어야 한다: 값을 바꾸면 망도 다시 학습해야 함) */
export class SceneMap {
  constructor() { this.w = 0; this.h = 0; this.prev = null; this.cur = null; this.hasPrev = false; }
  reset() { this.hasPrev = false; }
  /** roi: { data, W, H }, bg: { y, unknown } 빈 바닥 밝기 (없으면 null), R: 읽은 px 로 잰 퍽 반지름 */
  build(roi, bg, puckModel, stickModel, R) {
    const { data: d, W, H } = roi, s = R / 4;
    const w = Math.max(16, Math.round(W / s)), h = Math.max(16, Math.round(H / s));
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h; this.out = new Uint8Array(w * h * CH); this.rgb = new Float32Array(w * h * 3); this.base = new Float32Array(w * h);
      this.prev = new Float32Array(w * h); this.cur = new Float32Array(w * h); this.hasPrev = false;
    }
    const { out, prev, cur, rgb, base } = this, pk = colorKey(puckModel), sk = stickModel ? colorKey(stickModel) : null;
    // 바닥색: 판 전체의 가운뎃값
    const hist = this.hist ||= [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)], [hr, hg, hb] = hist; hr.fill(0); hg.fill(0); hb.fill(0); let count = 0;
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const p = (y * W + x) * 4; hr[d[p]]++; hg[d[p + 1]]++; hb[d[p + 2]]++; count++; }
    const mid = hist.map((q) => { let a = 0, i = 0; for (; i < 256; i++) { a += q[i]; if (a > count / 2) break; } return i; });
    this.mid = { r: mid[0], g: mid[1], b: mid[2] }; const fk = colorKey(this.mid), floorY = Math.max(30, fk[0]);
    const by = bg && bg.y && bg.y.length === W * H ? bg.y : null, un = by ? bg.unknown : null;
    const n = Math.max(1, Math.min(3, Math.round(s))), m = n * n, sig = `${W},${H},${w},${h},${s}`;
    if (this.sig !== sig) { this.sig = sig; this.ax = sampleAxis(W, w, n, s); this.ay = sampleAxis(H, h, n, s); }
    const { a: xa, b: xb, f: xf } = this.ax, { a: ya, b: yb, f: yf } = this.ay, [p0, p1, p2, p3] = pk, [s0, s1, s2, s3] = sk || [0, 0, 0, 0], [f0, f1, f2, f3] = fk, hasPrev = this.hasPrev;
    for (let j = 0, q = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, q += CH, o++) {
      let r = 0, g = 0, b = 0, B = 0, skip = 0;
      for (let k = i * n; k < i * n + n; k++) {
        const x0 = xa[k], x1 = xb[k], fx = xf[k];
        for (let l = j * n; l < j * n + n; l++) {
          const r0 = ya[l] * W, r1 = yb[l] * W, fy = yf[l], at = r0 + x0, i0 = at * 4, i1 = (r0 + x1) * 4, i2 = (r1 + x0) * 4, i3 = (r1 + x1) * 4;
          const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
          r += d[i0] * w0 + d[i1] * w1 + d[i2] * w2 + d[i3] * w3;
          g += d[i0 + 1] * w0 + d[i1 + 1] * w1 + d[i2 + 1] * w2 + d[i3 + 1] * w3;
          b += d[i0 + 2] * w0 + d[i1 + 2] * w1 + d[i2 + 2] * w2 + d[i3 + 2] * w3;
          if (by !== null) { if (un[at]) skip++; else B += by[at]; }
        }
      }
      r /= m; g /= m; b /= m;
      const Y = 0.299 * r + 0.587 * g + 0.114 * b, a1 = r - Y, a2 = g - Y, a3 = b - Y, floor = by !== null && skip < m ? B / (m - skip) : -1;
      cur[o] = Y; rgb[o * 3] = r; rgb[o * 3 + 1] = g; rgb[o * 3 + 2] = b; base[o] = floor < 0 ? 0 : floor; // 날 찾기(blade.js)가 같이 쓴다
      out[q] = likeness(0.25 * (Y - p0) * (Y - p0) + (a1 - p1) * (a1 - p1) + (a2 - p2) * (a2 - p2) + (a3 - p3) * (a3 - p3));
      out[q + 1] = Math.min(255, 170 * Y / floorY);
      out[q + 2] = sk ? likeness(0.25 * (Y - s0) * (Y - s0) + (a1 - s1) * (a1 - s1) + (a2 - s2) * (a2 - s2) + (a3 - s3) * (a3 - s3)) : 0;
      out[q + 3] = floor < 0 ? 128 : Math.min(255, 4 * Math.abs((2 * r + 5 * g + b) / 8 - floor));
      out[q + 4] = Math.min(255, 2.5 * Math.sqrt(0.25 * (Y - f0) * (Y - f0) + (a1 - f1) * (a1 - f1) + (a2 - f2) * (a2 - f2) + (a3 - f3) * (a3 - f3)));
      out[q + 5] = 255;
      out[q + 6] = hasPrev ? Math.min(255, 4 * Math.abs(Y - prev[o])) : 0;
    }
    this.prev = cur; this.cur = prev; this.hasPrev = true;
    return this;
  }
}

// ---- 합성곱 한 층을 WebAssembly SIMD 로 (자바스크립트의 5~6배 빠름). 외부 파일 없이 여기서 명령을 만들어 낸다 ----
const u = (n) => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; };
const sN = (n) => { const o = []; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && (b & 64))) { o.push(b); return o; } o.push(b | 128); } };
/** 3x3 합성곱 + ReLU. 매개변수: 입력, 가중치, 치우침, 출력 주소, 입력 폭과 높이, 출력 폭과 높이, 입력 장 수, 출력 장 수/4, 건너뛰기, 벌리기 */
export function convModule() {
  const I = 0x7f, V = 0x7b, sec = (id, b) => [id, ...u(b.length), ...b], vec = (a) => [...u(a.length), ...a.flat()];
  const get = (i) => [0x20, ...u(i)], set = (i) => [0x21, ...u(i)], tee = (i) => [0x22, ...u(i)], c = (n) => [0x41, ...sN(n)];
  const add = [0x6a], sub = [0x6b], mul = [0x6c], shl = [0x74], lt = [0x48], ge = [0x4e], and = [0x71], iff = [0x04, 0x40], end = [0x0b];
  const op = (n) => [0xfd, ...u(n)], load = [...op(0), 2, 0], store = [...op(11), 2, 0], splat = [...op(9), 2, 0], fmul = op(230), fadd = op(228), fmax = op(233);
  const [A, WT, B, Z, AW, AH, OW, OH, CI, NV, ST, DL, y, x, j, i, yy, xx, p, k, e, v, q, t, VAL, ZERO] = Array.from({ length: 26 }, (_, n) => n);
  const loop = (body) => [0x02, 0x40, 0x03, 0x40, ...body, 0x0c, 0, 0x0b, 0x0b], until = (l, lim) => [...get(l), ...lim, ...ge, 0x0d, 1];
  const inc = (l, by) => [...get(l), ...by, ...add, ...set(l)], zero = (l) => [...c(0), ...set(l)], at = (l) => [...get(l), ...get(v), ...add];
  const bytes = [...get(NV), ...c(4), ...shl];
  const body = [
    ...zero(y), ...get(Z), ...set(q),
    ...loop([...until(y, get(OH)), ...zero(x),
      ...loop([...until(x, get(OW)),
        ...zero(v), ...loop([...until(v, bytes), ...at(q), ...at(B), ...load, ...store, ...inc(v, c(16))]),
        ...zero(j), ...loop([...until(j, c(3)),
          ...get(y), ...get(ST), ...mul, ...get(j), ...c(1), ...sub, ...get(DL), ...mul, ...add, ...set(yy),
          ...get(yy), ...c(0), ...ge, ...get(yy), ...get(AH), ...lt, ...and, ...iff,
          ...zero(i), ...loop([...until(i, c(3)),
            ...get(x), ...get(ST), ...mul, ...get(i), ...c(1), ...sub, ...get(DL), ...mul, ...add, ...set(xx),
            ...get(xx), ...c(0), ...ge, ...get(xx), ...get(AW), ...lt, ...and, ...iff,
            ...get(A), ...get(yy), ...get(AW), ...mul, ...get(xx), ...add, ...get(CI), ...mul, ...c(2), ...shl, ...add, ...set(p),
            ...get(WT), ...get(j), ...c(3), ...mul, ...get(i), ...add, ...get(CI), ...mul, ...bytes, ...mul, ...add, ...set(k),
            ...zero(e), ...loop([...until(e, get(CI)), ...get(p), ...splat, ...set(VAL),
              ...zero(v), ...loop([...until(v, bytes), ...at(q), ...tee(t), ...get(t), ...load, ...get(VAL), ...get(k), ...load, ...fmul, ...fadd, ...store, ...inc(k, c(16)), ...inc(v, c(16))]),
              ...inc(p, c(4)), ...inc(e, c(1))]),
            ...end, ...inc(i, c(1))]),
          ...end, ...inc(j, c(1))]),
        ...zero(v), ...loop([...until(v, bytes), ...at(q), ...tee(t), ...get(t), ...load, ...get(ZERO), ...fmax, ...store, ...inc(v, c(16))]),
        ...inc(q, bytes), ...inc(x, c(1))]),
      ...inc(y, c(1))]), 0x0b];
  const code = [...vec([[...u(12), I], [...u(2), V]]), ...body];
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...sec(1, vec([[0x60, ...vec(Array(12).fill([I])), 0]])), ...sec(2, vec([[1, 0x65, 1, 0x6d, 2, 0, 1]])),
    ...sec(3, vec([[0]])), ...sec(7, vec([[1, 0x63, 0, 0]])), ...sec(10, vec([[...u(code.length), ...code]]))]);
}

const pad4 = (n) => (n + 3) & ~3, align = (n) => (n + 63) & ~63;
const LAYERS = [[2, 1], [2, 1], [1, 1], [1, 2]]; // [건너뛰기, 벌리기]

/** model: puck-net-weights.js 의 { f: [장 수...], layers: [{ w, b }], out: { w, b } } (Float32Array) */
export class PuckNet {
  constructor(model, { wasm = true } = {}) {
    this.model = model; this.fast = false;
    const L = this.layers = []; let ci = CH;
    model.layers.forEach((m, n) => { const co = model.f[n]; L.push({ st: LAYERS[n][0], dl: LAYERS[n][1], ci, co, w: m.w, b: m.b }); ci = co; });
    if (wasm) { try { this._initWasm(); this.fast = true; } catch { /* SIMD 가 없거나 막힌 브라우저: 자바스크립트로 */ } }
  }

  _initWasm() {
    this.mem = new WebAssembly.Memory({ initial: 32 });
    this.conv = new WebAssembly.Instance(new WebAssembly.Module(convModule()), { e: { m: this.mem } }).exports.c;
    let at = 64, ciP = CH; const put = [];
    this.plan = this.layers.map((l) => {
      const cp = pad4(l.co), w = new Float32Array(9 * ciP * cp), b = new Float32Array(cp);
      for (let k = 0; k < 9; k++) for (let e = 0; e < l.ci; e++) for (let c = 0; c < l.co; c++) w[(k * ciP + e) * cp + c] = l.w[(k * l.ci + e) * l.co + c];
      b.set(l.b);
      const o = { st: l.st, dl: l.dl, ci: ciP, cp, w: at, b: at + w.byteLength };
      put.push([o.w, w], [o.b, b]); at = align(o.b + b.byteLength); ciP = cp;
      return o;
    });
    this.base = at; this._grow(at + 4096);
    for (const [p, a] of put) new Float32Array(this.mem.buffer, p, a.length).set(a);
  }

  _grow(need) { const have = this.mem.buffer.byteLength; if (need > have) this.mem.grow(Math.ceil((need - have) / 65536)); }

  /** map: Uint8Array w*h*7. 반환: this (out, ow, oh) */
  run(map, w, h) {
    let a, aw = w, ah = h, stride;
    if (this.fast) {
      let end = align(this.base + 4 * map.length); { let x = w, y = h; for (const l of this.plan) { x = Math.ceil(x / l.st); y = Math.ceil(y / l.st); end = align(end + 4 * x * y * l.cp); } }
      this._grow(end);
      const x = new Float32Array(this.mem.buffer, this.base, map.length); for (let i = 0; i < map.length; i++) x[i] = map[i] / 255;
      let src = this.base, dst = align(src + 4 * map.length);
      for (const l of this.plan) {
        const ow = Math.ceil(aw / l.st), oh = Math.ceil(ah / l.st);
        this.conv(src, l.w, l.b, dst, aw, ah, ow, oh, l.ci, l.cp / 4, l.st, l.dl);
        src = dst; dst = align(dst + 4 * ow * oh * l.cp); aw = ow; ah = oh; stride = l.cp;
      }
      a = new Float32Array(this.mem.buffer, src, aw * ah * stride);
    } else {
      a = new Float32Array(map.length); for (let i = 0; i < map.length; i++) a[i] = map[i] / 255;
      for (const l of this.layers) { a = this._convJs(l, a, aw, ah); aw = Math.ceil(aw / l.st); ah = Math.ceil(ah / l.st); stride = l.co; }
    }
    const N = aw * ah, { w: O, b } = this.model.out, co = this.model.f[this.model.f.length - 1];
    if (!this.out || this.out.length !== N * 3) this.out = new Float32Array(N * 3);
    const o = this.out;
    for (let q = 0; q < N; q++) {
      let s0 = b[0], s1 = b[1], s2 = b[2];
      for (let c = 0; c < co; c++) { const v = a[q * stride + c]; if (v === 0) continue; s0 += v * O[c * 3]; s1 += v * O[c * 3 + 1]; s2 += v * O[c * 3 + 2]; }
      o[q * 3] = s0; o[q * 3 + 1] = s1; o[q * 3 + 2] = s2;
    }
    this.ow = aw; this.oh = ah;
    return this;
  }

  _convJs(l, a, aw, ah) {
    const { ci, co, st, dl, w: W, b: B } = l, ow = Math.ceil(aw / st), oh = Math.ceil(ah / st), n = ow * oh * co;
    if (!l.z || l.z.length !== n) l.z = new Float32Array(n);
    const z = l.z;
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const q = (y * ow + x) * co;
      for (let c = 0; c < co; c++) z[q + c] = B[c];
      for (let j = 0; j < 3; j++) {
        const yy = st * y + (j - 1) * dl; if (yy < 0 || yy >= ah) continue;
        for (let i = 0; i < 3; i++) {
          const xx = st * x + (i - 1) * dl; if (xx < 0 || xx >= aw) continue;
          let p = (yy * aw + xx) * ci, k = (j * 3 + i) * ci * co;
          for (let e = 0; e < ci; e++, p++, k += co) { const v = a[p]; if (v !== 0) for (let c = 0; c < co; c++) z[q + c] += v * W[k + c]; }
        }
      }
      for (let c = 0; c < co; c++) if (z[q + c] < 0) z[q + c] = 0;
    }
    return z;
  }

  /** 봉우리 [{ x, y (지도 칸), s (점수: 0 = 반반) }] 점수 큰 순, 1.5 반지름 안에 겹치는 것은 큰 쪽만 */
  peaks(max = 10, min = -4) {
    const { out: o, ow: w, oh: h } = this, found = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = (y * w + x) * 3, s = o[q]; if (s < min) continue;
      let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) {
        const X = x + i, Y = y + j; if ((!i && !j) || X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const t = o[(Y * w + X) * 3]; if (t > s || (t === s && (j < 0 || (j === 0 && i < 0)))) { top = false; break; }
      }
      if (top) found.push({ x: 4 * (x + o[q + 1]) + 0.5, y: 4 * (y + o[q + 2]) + 0.5, s });
    }
    found.sort((a, b) => b.s - a.s);
    const keep = []; for (const p of found) { if (keep.every((r) => Math.hypot(r.x - p.x, r.y - p.y) > 6)) keep.push(p); if (keep.length >= max) break; }
    return keep;
  }

  /** 지도 칸 자리 둘레에서 가장 높은 점수 */
  scoreAt(x, y) {
    const i = Math.round((x - 0.5) / 4), j = Math.round((y - 0.5) / 4), { ow, oh, out } = this; let m = -9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < ow && Y < oh) m = Math.max(m, out[(Y * ow + X) * 3]); }
    return m;
  }
}
