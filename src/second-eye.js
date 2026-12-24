// 두 번째 눈: 색으로 읽는 기존 인식(vision.js + tracker.js)과 따로, 학습망(puck-net.js)으로 퍽을 한 번 더 찾아 서로 확인한다 (2026-12-17).
// 둘이 같은 자리면 '확실', 다르면 근거가 뚜렷이 큰 쪽을 쓰거나 '확실하지 않음'으로 둔다. 감점과 득점은 이 결과로 판정한다.
// 두 눈은 서로 자리를 알려 주지 않는다: 두 번째 눈의 자리를 기존 인식에 넣어 봤더니 함께 속는 일이 세 배로 늘었다 (장갑을 올려 둔 녹화).
// 망을 못 돌리거나 기기가 느리면 저절로 꺼지고 기존 인식 그대로 간다.
import { SceneMap, PuckNet } from './puck-net.js';
import { loadWeights } from './puck-net-weights.js';
import { Blade } from './blade.js';
import { PuckState } from './puck-state.js';

// ---- 여러 가설을 함께 이어 가는 추적 (처리 px, 거리는 퍽 반지름 R 로 잰다). 값은 손 정답 영상으로 맞춤 ----
const H = {
  net: 0.55, blob: 1.7, base: 0.17,              // 한 자리의 점수 = net × 망 점수 + blob × 덩어리 점수 - base
  s0: 0.955, sv: 0.572, sm: 3.23, far: 8.23,     // 다음 자리까지 허용하는 거리: 기본, 속도, 놓친 시간. far: 거리 벌점 한도
  miss: 2.51, decay: 0.608, born: 4.3,           // 못 본 장의 벌점, 옛 점수가 남는 비율, 새 가설의 벌점
  move: 0.788, still: 0.374, edge: 0.461,        // 움직이는 것에 덤, 내내 가만히 있는 것과 판 끝에 걸린 것에 벌점
  minNet: -1.08, seed: 8, keep: 8,
  t1: 0.865, t2: 3.17, netSeen: -1.46,           // '봤다'와 '확실하다'에 필요한 둘째 가설과의 점수 차, 봤다고 할 망 점수
};
const FRAME = 0.033, SURE_MS = 100;

export class Hypotheses {
  constructor(R) { this.R = R; this.reset(); }
  reset() { this.list = []; this.t = null; this.since = 0; this.last = null; }

  /** 망 봉우리와 색 덩어리를 합쳐 볼 자리 목록으로. peaks: [{x,y,s}], blobs: [{x,y,q (덩어리 점수), s (그 자리 망 점수), edge, weak, part}] */
  _spots(peaks, blobs) {
    const { R } = this, out = [], used = new Set();
    for (const p of peaks) {
      if (p.s < H.minNet) continue;
      let m = null, md = 1.1 * R;
      for (const b of blobs) { if (b.part) continue; const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < md) { md = d; m = b; } }
      if (m) used.add(m);
      const near = m && md < 0.7 * R;
      out.push({ x: near ? (p.x + m.x) / 2 : p.x, y: near ? (p.y + m.y) / 2 : p.y, s: p.s, q: m ? m.q : 0, edge: !!m?.edge, weak: !!m?.weak });
    }
    for (const b of blobs) if (!used.has(b) && !b.part && b.s > H.minNet && !out.some((d) => Math.hypot(d.x - b.x, d.y - b.y) < 1.2 * R)) out.push({ ...b });
    for (const d of out) d.e = H.net * d.s + H.blob * d.q - H.base - (d.edge ? H.edge : 0) - (d.weak ? H.edge : 0);
    return out;
  }

  /** 등록하거나 시작할 때: 퍽이 여기 있다고 알고 시작 */
  seed(x, y, now) { this.t = now; this.since = 0; this.list = [{ x, y, vx: 0, vy: 0, S: H.seed, gone: 0, n: 9, path: [[x, y, now]], spot: null }]; return this._emit(now, true); }

  step(peaks, blobs, now) {
    const { R } = this, dt = this.t === null ? FRAME : Math.max(0.004, Math.min(0.25, (now - this.t) / 1000)), f = dt / FRAME; this.t = now;
    const spots = this._spots(peaks, blobs), next = [], decay = H.decay ** f;
    for (const h of this.list) {
      const px = h.x + h.vx * dt * 0.9, py = h.y + h.vy * dt * 0.9, speed = Math.hypot(h.vx, h.vy) * dt / R;
      const sig = H.s0 * Math.sqrt(f) + H.sv * speed + H.sm * h.gone;
      for (const d of spots) {
        const q = Math.min(Math.hypot(d.x - px, d.y - py), h.gone > 0.1 ? Math.hypot(d.x - h.x, d.y - h.y) : Infinity) / R;
        const z = q * q / 2 / sig / sig, cost = z < H.far ? z : H.far + Math.log(z / H.far + 1);
        if (cost <= H.far + 1) next.push({ S: decay * h.S + d.e * f - cost, from: h, spot: d, x: d.x, y: d.y });
      }
      next.push({ S: decay * h.S - H.miss * f, from: h, spot: null, x: px, y: py });
    }
    for (const d of spots) if (d.e > 0) next.push({ S: d.e - H.born, from: null, spot: d, x: d.x, y: d.y });
    for (const n of next) if (n.from && n.spot) {
      let far = 0; for (const q of n.from.path) far = Math.max(far, Math.hypot(q[0] - n.x, q[1] - n.y));
      const mv = Math.min(3, far / R) / 3; n.S += (H.move * mv - (mv < 0.25 ? H.still : 0)) * f;
    }
    next.sort((a, b) => b.S - a.S);
    const keep = [];
    for (const n of next) {
      if (keep.some((k) => (n.spot && k.spot === n.spot) || Math.hypot(k.x - n.x, k.y - n.y) < 0.6 * R)) continue;
      const h = n.from; let k;
      if (!h) k = { vx: 0, vy: 0, gone: 0, n: 1, path: [[n.x, n.y, now]] };
      else if (n.spot) {
        const T = dt + h.gone, a = h.n < 2 ? 1 : 0.6;
        k = { vx: h.vx + ((n.x - h.x) / T - h.vx) * a, vy: h.vy + ((n.y - h.y) / T - h.vy) * a, gone: 0, n: h.n + 1, path: [...h.path.filter((q) => now - q[2] < 700), [n.x, n.y, now]] };
      } else k = { vx: h.vx * 0.8 ** f, vy: h.vy * 0.8 ** f, gone: h.gone + dt, n: h.n, path: h.path };
      if (k.gone > 1.5) continue;
      keep.push(Object.assign(k, { x: n.x, y: n.y, S: n.S, spot: n.spot })); if (keep.length >= H.keep) break;
    }
    if (keep.length && keep[0].S < -6) { const up = keep[0].S + 6; for (const k of keep) k.S -= up; }
    this.list = keep;
    return this._emit(now, false);
  }

  /** { state: 'tracked'|'predicted'|'lost', x, y, gap (둘째 가설과의 점수 차), net, sure } */
  _emit(now, seeded) {
    const { R } = this, b = this.list[0]; if (!b) { this.since = 0; this.last = null; return { state: 'lost' }; }
    let gap = 20; for (const h of this.list) if (h !== b && Math.hypot(h.x - b.x, h.y - b.y) > 2 * R) { gap = b.S - h.S; break; }
    const near = this.last && Math.hypot(b.x - this.last.x, b.y - this.last.y) < 12 * R, net = b.spot ? b.spot.s : -9;
    const seen = seeded || (!!b.spot && gap >= H.t1 && net >= H.netSeen && b.n >= 2);
    if (seen && near && gap >= H.t2) this.since = this.since || now; else this.since = 0;
    this.last = { x: b.x, y: b.y };
    return { state: seen ? 'tracked' : 'predicted', x: b.x, y: b.y, gap, net, sure: seen && !!this.since && now - this.since >= SURE_MS };
  }
}

// ---- 두 눈 맞춰 보기 ----
const J = {
  agree: 1.6,               // 이 거리(R) 안이면 같은 자리
  need: 3,                  // 두 번째 눈으로 옮기려면 이만큼 이어서 이겨야 한다
  gap: 1.2, seen: 0, lead: 1, // 망 점수 차, 두 번째 눈의 망 점수, 둘째 가설과의 차
  near: 8, nearGap: 1.5, nearSeen: 1, // 가까이(날 목처럼 같은 스틱 위일 수 있는 거리)에서 어긋나면 더 뚜렷해야 옮긴다
  doubt: -1.5, doubtNear: 0.5, // 기존 자리의 망 점수가 이보다 낮으면 '봤다'로 치지 않는다 (가까이면 두 번째 눈의 점수가 doubtNear 를 넘을 때만)
  sure: 0.5,                // 같은 자리라도 망이 퍽이라고 보는 점수가 이만큼은 되어야 확실 (둘이 같은 엉뚱한 물체를 볼 수 있다)
  snap: 0.3, snapGap: 2, snapReach: 6, // 기존 자리가 짐작이고 그 둘레에 퍽 같은 것이 전혀 없으면(blind) 세 장을 기다리지 않고 바로: 두 번째 눈의 망 점수, 가설 차, 바로 앞 자리에서의 거리(R)
  lone: 1, away: 1,         // 기존 인식이 퍽을 잃었거나(lone) 퍽이 판 밖으로 나갔다고 볼 때(away) 두 번째 눈 혼자 '봤다'고 하려면 이만큼 (옆으로 선 날과 자루의 점수는 0~0.6)
  still: 30,                // 다만 두 번째 눈의 자리가 이만큼(장) 꼼짝 않으면 예전 기준으로 (멈춰 있는 진짜 퍽)
  meet: 3, rejoin: 5, calm: 30, // 이어서 같은 자리여야 하는 장 수, 어긋났다 다시 만난 뒤에는 더 (calm 장 동안 같으면 잊는다)
};
export class CrossCheck {
  constructor(R) { this.R = R; this.reset(); }
  reset() { this.run = 0; this.second = false; this.same = 0; this.apart = false; }
  /** a: 기존 인식 { state, x, y, sure, net (그 자리 망 점수) }, b: 두 번째 눈 (Hypotheses). 반환: { by: 'a'|'b', state, sure } */
  step(a, b) {
    if (b.x === undefined) return { by: 'a', state: a.state, sure: false };
    if (a.x === undefined || a.state === 'lost') { this.same = 0; return { by: 'b', state: b.state === 'tracked' && b.net > (a.still ? J.seen : J.lone) && b.gap > 2 * J.lead ? 'tracked' : 'predicted', sure: false }; }
    const d = Math.hypot(a.x - b.x, a.y - b.y) / this.R;
    if (d <= J.agree) {
      this.run = 0; this.second = false; if (++this.same > J.calm) this.apart = false;
      // 기존 자리가 짐작(예측, 날에 가린 동안 이어 붙인 자리)이고 두 번째 눈은 퍽을 실제로 보고 있으면 본 자리를 쓴다
      const by = (a.state !== 'tracked' || a.guess) && b.state === 'tracked' && b.net > J.seen ? 'b' : 'a';
      return { by, same: true, state: a.state === 'tracked' || b.state === 'tracked' ? 'tracked' : 'predicted', sure: this.same >= J.meet + (this.apart ? J.rejoin : 0) && (a.sure || b.sure) && b.net > J.sure };
    }
    this.same = 0; this.apart = true;
    // 방향을 확 꺾거나 날에 반쯤 가린 순간: 기존 자리는 짐작이고 그 둘레는 빈 바닥인데 두 번째 눈은 바로 앞 자리 곁에서 퍽을 보고 있다 (2026-12-22 집 녹화: 한 장씩 옛 방향으로 튀었다)
    if (a.blind && b.state === 'tracked' && b.net > J.snap && b.gap > J.snapGap && a.from && Math.hypot(b.x - a.from[0], b.y - a.from[1]) < J.snapReach * this.R) return { by: 'b', state: 'tracked', sure: false };
    const near = d < J.near, win = b.state === 'tracked' && b.net > J.seen + (near ? J.nearSeen : 0) + (a.away && !a.still ? J.away : 0) && b.net - a.net > J.gap + (near ? J.nearGap : 0) && b.gap > J.lead;
    this.run = win ? this.run + 1 : Math.max(0, this.run - 1);
    if (this.run >= J.need) this.second = true;
    else if (a.net - b.net > J.gap || (near && b.net < J.seen + J.nearSeen / 2)) { this.second = false; this.run = 0; }
    if (this.second) return { by: 'b', state: b.state, sure: false };
    return { by: 'a', state: a.net < J.doubt && b.net > (near ? J.doubtNear : a.net) ? 'predicted' : a.state, sure: false };
  }
}

const SLOW_MS = 12;   // 한 장에 평균 이만큼 넘게 걸리는 기기에서는 끈다 (게임이 끊기는 것보다 낫다)
const SLOW_FRAMES = 90;
const WARM_FRAMES = 10;

export class SecondEye {
  constructor({ net = null, wasm = true } = {}) { this.net = net; this.wasm = wasm; this.map = new SceneMap(); this.blade = new Blade(); this.shot = null; this.off = false; this.ms = 0; this.frames = 0; this.R = 0; this.want = null; this.bladeSeen = null; this.switches = 0; this.rest = null; }
  reset() { this.rest = null; this.map.reset(); this.blade.reset(); this.shot = null; this.hyp?.reset(); this.cross?.reset(); this.state?.reset(); this.want = null; }
  /** 퍽 등록처럼 자리를 아는 순간 (처리 px) */
  seed(x, y) { this.reset(); this.want = { x, y }; }

  /**
   * 영상 한 장에 한 번: 장면 지도를 만들고 스틱 날(등록한 테이프)을 찾는다. 추적기보다 먼저 부른다 (스틱으로 하는 게임이 날 자리를 바로 쓴다).
   * 반환: { x, y, bbox, tip, heel, dx, dy, len } (처리 px, tip 은 화면 아래쪽 끝) 또는 null
   */
  look(vision, result, settings, now) {
    const roi = vision.roi, model = settings.puckModel, tape = settings.stickModel; this.shot = null; this.bladeSeen = null;
    if (this.off || !roi || !result.floor?.mapping || !(model?.area > 0)) return null;
    const t0 = performance.now(), R = Math.sqrt(model.area / Math.PI), map = this.map.build(roi, { y: vision.bgY, unknown: vision.bgUnk }, model, tape, Math.max(1.5, R * Math.sqrt(roi.sx * roi.sy)));
    // 처리 px <-> 지도 칸
    const kx = roi.W / map.w, ky = roi.H / map.h, ax = roi.x0 + 0.5 / roi.sx - 0.5, ay = roi.y0 + 0.5 / roi.sy - 0.5;
    const toPx = (x, y) => [ax + (x * kx - 0.5) / roi.sx, ay + (y * ky - 0.5) / roi.sy], toCell = (x, y) => [((x - ax) * roi.sx + 0.5) / kx, ((y - ay) * roi.sy + 0.5) / ky];
    this.shot = { result, map, toPx, toCell, ms: 0 };
    let out = null;
    if (tape) {
      const { quad } = result.floor, half = ([x, y]) => [x - 0.5, y - 0.5], b = this.blade.find(map, tape, model, quad ? quad.map((p) => half(toCell(p[0], p[1]))) : null, now, result.puck ? half(toCell(result.puck.x, result.puck.y)) : null);
      if (b) {
        const px = (x, y) => toPx(x + 0.5, y + 0.5), [x, y] = px(b.x, b.y), [p, q] = b.ends.map((e) => px(e[0], e[1])).sort((u, v) => u[1] - v[1]), len = Math.hypot(q[0] - p[0], q[1] - p[1]), pad = b.wid / 2 * kx / roi.sx;
        out = { x, y, area: b.amount * model.area / Math.PI, bbox: [Math.min(p[0], q[0]) - pad, p[1] - pad, Math.max(p[0], q[0]) + pad, q[1] + pad], heel: p, tip: q, dx: (q[0] - p[0]) / (len || 1), dy: (q[1] - p[1]) / (len || 1), len, wid: 2 * pad };
      }
    }
    this.shot.ms = performance.now() - t0; this.bladeSeen = out;
    return out;
  }

  /** 기존 추적기(tracker)를 확인해 게임에 줄 추적 값을 낸다. 쓸 수 없으면 tracker 그대로 */
  step(vision, result, settings, tracker, now) {
    const roi = vision.roi, m = result.floor?.mapping, model = settings.puckModel;
    if (this.off || !roi || !m || !(model?.area > 0)) return tracker;
    const t0 = performance.now();
    try { this.net = this.net || new PuckNet(loadWeights(), { wasm: this.wasm }); } catch (e) { this.off = true; console.warn('second eye', e); return tracker; }
    const looked = this.shot?.result === result; if (!looked) this.look(vision, result, settings, now); // 한 장에 한 번만 (시계가 거친 사파리에서 두 번 보면 움직임이 지워졌다)
    const before = looked ? this.shot.ms : 0;
    const R = Math.sqrt(model.area / Math.PI), { map, toPx, toCell } = this.shot;
    if (R !== this.R) { this.R = R; this.hyp = new Hypotheses(R); this.cross = new CrossCheck(R); this.state = new PuckState(R); }
    const net = this.net.run(map.out, map.w, map.h);
    const peaks = net.peaks().map((p) => { const [x, y] = toPx(p.x, p.y); return { x, y, s: p.s }; });
    const blobs = result.puckCandidates.map((c) => ({ x: c.cx, y: c.cy, q: c.base ?? 0, s: net.scoreAt(...toCell(c.cx, c.cy)), edge: !!c.edge, weak: !!(c.hosel || c.edgeThin), part: !!c.part }));
    const seeded = this.want; const b = this.want ? this.hyp.seed(this.want.x, this.want.y, now) : this.hyp.step(peaks, blobs, now); this.want = null; if (seeded) this.state.seed(seeded.x, seeded.y, now);
    const a = { state: tracker.state, sure: tracker.confident, guess: !!tracker.bridged, net: -5 };
    if (tracker.pos) { [a.x, a.y] = m.toPx(tracker.pos.x, tracker.pos.y); for (const p of [...peaks, ...blobs]) if (Math.hypot(p.x - a.x, p.y - a.y) < 1.2 * R) a.net = Math.max(a.net, p.s); }
    // 빠르게 튄 퍽: 추적기가 한 장 기다리느라 버린 '직접 본 자리'를 망도 퍽이라 하고 옛 자리는 비었으면 그 자리로
    const P = result.puck, st = this.state; a.blind = a.net <= -5 && !!tracker.pos && !tracker.seen || a.net <= -5 && tracker.outliers > 0;
    if (a.net <= -5 && tracker.outliers > 0 && P && !P.doubtful && tracker.pend?.t === now) { let s = -5; for (const p of [...peaks, ...blobs]) if (Math.hypot(p.x - P.x, p.y - P.y) < 1.2 * R) s = Math.max(s, p.s); if (s > J.snap) { a.x = P.x; a.y = P.y; a.net = s; a.state = 'tracked'; a.sure = a.guess = a.blind = false; a.moved = true; } }
    if (st.status === 'visible' && st.last) a.from = [st.last.x, st.last.y];
    if (b.x !== undefined && this.rest && Math.hypot(b.x - this.rest.x, b.y - this.rest.y) < 0.7 * R) this.rest.n++; else this.rest = b.x === undefined ? null : { x: b.x, y: b.y, n: 0 };
    a.still = this.rest?.n >= J.still;
    a.away = st.cause === 'outside' && st.status !== 'visible';
    const was = this.cross.second, j = this.cross.step(a, b); if (this.cross.second && !was) this.switches++;
    // 두 번째 눈이 본 퍽이 판 밖이면: 그 자리로 옮기지 않고, 판 안의 기존 자리도 '봤다'로 치지 않는다
    const uv = b.x === undefined ? null : m.toUV(b.x, b.y), out = !uv || !(uv[0] > -0.05 && uv[0] < 1.05 && uv[1] > -0.05 && uv[1] < 1.05);
    if (j.by === 'b' && out) { j.by = 'a'; j.state = tracker.pos ? 'predicted' : 'lost'; j.sure = false; }
    this.seen = { a, b, by: j.by }; // 마지막 판단 (시험과 인식 기록용)
    this._pace(performance.now() - t0 + before);
    // 추적기의 나머지 값(속도, 이동 거리, 장 번호)은 그대로 보이고 자리와 상태만 바꾼 겉옷
    const view = Object.create(tracker), own = (key, value) => Object.defineProperty(view, key, { value, writable: true, enumerable: true, configurable: true });
    own('state', j.state); own('confident', j.sure && j.state === 'tracked'); own('second', j.by === 'b' && !j.same);
    if (j.by === 'b') { own('pos', { x: Math.min(1, Math.max(0, uv[0])), y: Math.min(1, Math.max(0, uv[1])) }); own('bridged', false); if (!j.same) own('trail', []); }
    else if (a.moved) { const q = m.toUV(a.x, a.y); own('pos', { x: Math.min(1, Math.max(0, q[0])), y: Math.min(1, Math.max(0, q[1])) }); }
    const v = this._status(view, m, now, result);
    // 퍽이 안 보이는 동안 두 번째 눈 혼자의 짐작으로 퍽을 옮기지 않는다: 마지막으로 본 자리에 둔다 (자루나 날로 건너뛰던 것)
    if (j.by === 'b' && !j.same && v.state !== 'tracked' && this.state.last?.uv) own('pos', { x: this.state.last.uv[0], y: this.state.last.uv[1] });
    return v;
  }

  /** 여섯 상태 (puck-state.js): '보임'이 아니면 게임 판정에 쓰지 않는다 (자리는 화면 표시용으로 남긴다) */
  _status(view, m, now, result) {
    const sees = view.state === 'tracked' && !view.bridged && view.pos;
    let p = null; if (sees) { p = m.toPx(view.pos.x, view.pos.y); p.uv = [view.pos.x, view.pos.y]; }
    const bl = this.bladeSeen?.heel && this.bladeSeen?.tip ? { heel: this.bladeSeen.heel, tip: this.bladeSeen.tip } : result.stick?.bbox ? { box: result.stick.bbox } : null;
    const st = this.state.step(p, bl, now);
    Object.defineProperty(view, 'status', { value: st, writable: true, enumerable: true, configurable: true });
    if (st !== 'visible' && view.state === 'tracked' && !view.bridged) { // 날로 이은 자리는 지금처럼 흐리게만 (판정에 안 씀). 다시 찾는 중인 후보와 튄 자리는 예측으로 내린다
       Object.defineProperty(view, 'state', { value: 'predicted', writable: true, enumerable: true, configurable: true }); Object.defineProperty(view, 'confident', { value: false, writable: true, enumerable: true, configurable: true }); }
    return view;
  }

  _pace(ms) {
    if (++this.frames <= WARM_FRAMES) return; // 처음 몇 장은 준비하느라 느리다: 셈에 넣으면 괜찮은 기기에서도 꺼졌다 (2026-12-23)
    this.ms = this.ms ? this.ms + (ms - this.ms) * 0.05 : ms;
    if (this.frames > SLOW_FRAMES && this.ms > SLOW_MS) this.off = true;
  }
}
