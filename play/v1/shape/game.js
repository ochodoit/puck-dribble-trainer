const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 모양 따라가기 1차 완성 (12/18). 사용자 선택: S2 모양 전체를 옅게, 같은 모양을 3번 돈 뒤 다음 모양으로.
// 사용자 요청(왼손, 오른손 슛 모두 포핸드와 백핸드를 고르게): 반대 L자 추가, 바퀴마다 시계와 반대 방향을 번갈아. 실제 게임 규칙(redesign src/game.js SHAPES, kind figure8)을 아케이드 판에 옮김:
// - 삼각형, V자, L자, 네모 순서. 모양마다 점을 차례로 지남(점 반지름 0.028, 퍽이 30% 넘게 걸치면 통과 1점).
// - 마지막 점을 지나면 모양 완성 4점 더, 다음 모양으로. 콘은 없음. 실제는 시작 전 가운데 원 3초, 코스에서는 60초.
// 시안 세 가지(모양을 어떻게 보여 주나): S1 다음 점만, S2 모양 전체를 옅게, S3 지나간 길이 선으로 그려짐.
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const TARGET_R = 0.032 * LV_SIZE, GATE_R = 0.028 * LV_SIZE, CONE_R = 0.045;
export const BOX = { w: 0.1, h: 0.1 }, ZONE = { x: 0, w: 0.1, h: 0.6 };
let DUR = 60, REPS = 3; // 같은 모양을 몇 번 돌고 다음 모양으로
const P = (x, y) => ({ x: x - 0.5, zk: y - 0.5 });
// 실제 SHAPES 그대로 (closed: 끝 점과 첫 점을 이어야 모양이 되는지)
export const SHAPES = [
  { label: '삼각형', closed: true, pts: [[0.5, 0.2], [0.75, 0.8], [0.25, 0.8]] },
  { label: 'V자', closed: false, pts: [[0.25, 0.2], [0.5, 0.8], [0.75, 0.2], [0.5, 0.8]] },
  { label: 'L자', closed: false, pts: [[0.3, 0.2], [0.3, 0.8], [0.72, 0.8], [0.3, 0.8]] },
  { label: '반대 L자', closed: false, pts: [[0.7, 0.2], [0.7, 0.8], [0.28, 0.8], [0.7, 0.8]] },
  { label: '네모', closed: true, pts: [[0.3, 0.22], [0.7, 0.22], [0.7, 0.78], [0.3, 0.78]] },
].map((s) => ({ ...s, pts: s.pts.map(([x, y]) => P(x, y)) }));
// 반대 방향: 닫힌 모양(삼각형, 네모)은 첫 점에서 거꾸로 돌고, 열린 모양(V자, L자)은 반대쪽 끝에서 출발
const reverse = (s) => ({ ...s, ccw: true, pts: s.closed ? [s.pts[0], ...s.pts.slice(1).reverse()] : [s.pts[2], s.pts[1], s.pts[0], s.pts[1]] });
const REV = SHAPES.map(reverse);
export const GATES = [0, 1, 2, 3]; // 그림용 칸 수 (모양의 점은 많아야 4개)
export const CONES = [];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 's1'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  get beat() { return true; }
  get left() { return 1; }
  get moving() { return false; }
  get inBox() { return true; }
  get feverOn() { return 0; }
  get pts() { return 1; }
  get level() { return this.phase === 'play' ? this.rep : 0; } // 이번 모양을 돈 횟수(점수판 점 3개)
  get shape() { const i = this.shapeI % SHAPES.length; return Math.floor(this.laps / REPS) % 2 ? REV[i] : SHAPES[i]; } // 같은 모양 3번은 같은 방향, 다음 모양은 반대 방향 (2026-12-19 운영자)
  get count() { return this.shape.pts.length; }
  gate(i, s = this.shape) { const p = s.pts[(i + s.pts.length) % s.pts.length]; return { x: p.x, z: p.zk * LEN }; }
  cone() { return null; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = DUR; this.score = 0; this.touches = 0; this.misses = 0; this.setsDone = 0; this.sets = [0, 0, 0]; this.outside = 0; this.outT = 0;
    this.items = []; this.events = []; this.set = 0; this.holdOn = false;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invT = -9; this.pauseUntil = 0;
    this.wp = 0; this.laps = 0; this.hits = 0; this.prev = null; this.gateAt = -9; this.gateI = -1; this.lapAt = -9; this.lapTimes = []; this.lapStart = 0; this.hitCone = -1; this.hitAt = -9;
    this.shapeI = 0; this.rep = 0; this.lastShape = null; this.dirN = [0, 0];
    this.combo = 0; this.comboUntil = 0; this.bestCombo = 0; this.lastRt = null;
    this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = {};
    this.ap = { wob: rand(0, 6) };
  }
  get inv() { return false; }

  face() { return { x: 0, z: 0, r: 0.05 }; }
  aim(x, z, byHand) {
    this.tx = clamp(x, -0.5 + this.rMe, 0.5 - this.rMe);
    this.tz = clamp(z, -HALF + this.rMe, HALF - this.rMe);
    if (byHand) this.idle = 0;
  }
  emit(type, x, z, text) { this.events.push({ type, x, z, text }); }

  step(dt) {
    dt = Math.min(dt, 0.05);
    this.idle += dt;
    if (this.idle > 2.5) this.autopilot(dt);
    const px = this.me.x, pz = this.me.z, k = Math.min(1, dt * 16);
    this.me.x += (this.tx - this.me.x) * k; this.me.z += (this.tz - this.me.z) * k;
    if (dt > 0) { const a = Math.min(1, dt * 25); this.me.vx += ((this.me.x - px) / dt - this.me.vx) * a; this.me.vz += ((this.me.z - pz) / dt - this.me.vz) * a; }

    if (this.phase === 'ready') {
      const f = this.face();
      const inside = Math.hypot(this.me.x - f.x, this.me.z - f.z) < f.r - this.rMe * 0.3;
      this.hold = inside ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      this.readyT = (this.readyT || 0) + dt; if (this.readyT < (this.readyWait || 0)) this.hold = 0; // 처음 판은 안내를 읽을 시간
      if (this.hold >= 2) { this.readyT = 0; this.phase = 'count'; this.t = 0; }
      return;
    }
    if (this.phase === 'count') {
      this.t += dt;
      if (Math.floor(this.t) !== Math.floor(this.t - dt)) this.emit('beep', 0, 0, '');
      if (this.t >= 3) { this.start(); this.emit('start', 0, -0.06, '시작'); }
      return;
    }
    if (this.phase === 'end') { this.endT += dt; if (this.endT > 7) this.reset(); return; }

    this.t += dt;
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.emit('end', 0, 0, ''); return; }
    const m = this.me, a = this.prev || m, gt = this.gate(this.wp);
    for (let i = 1; i <= 6; i++) {
      const p = { x: a.x + (m.x - a.x) * i / 6, z: a.z + (m.z - a.z) * i / 6 };
      if (Math.hypot(p.x - gt.x, p.z - gt.z) < GATE_R + this.rMe * 0.4) { this.pass(gt); break; }
    }
    this.prev = { x: m.x, z: m.z };
  }

  start() { this.phase = 'play'; this.t = 0; this.prev = null; this.wp = 0; this.lapStart = 0; }

  pass(gt) {
    this.touches++; this.score += 1; this.gateAt = this.t; this.gateI = this.wp;
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.emit('gate', gt.x, gt.z, '');
    this.wp++;
    if (this.wp >= this.count) { // 모양 완성 -> 다음 모양
      this.lastShape = this.shape; this.dirN[this.shape.ccw ? 1 : 0]++;
      this.laps++; this.score += 4; this.lapAt = this.t; this.lastRt = this.t - this.lapStart; this.lapTimes.push(this.lastRt); this.lapStart = this.t;
      this.wp = 0;
      if (++this.rep >= REPS) { this.rep = 0; this.shapeI++; }
      this.emit('lap', 0, 0, '');
    }
    this.prev = null;
  }

  stars() { const s = this.score; return s >= 170 ? 3 : s >= 140 ? 2 : s >= 110 ? 1 : 0; } // 시안용

  // 사람 손처럼: 다음 점으로 일정하지 않은 빠르기로, 가끔 멈칫
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(this.tx + clamp(f.x - this.tx, -dt, dt), this.tz + clamp(f.z - this.tz, -dt, dt), false); return; }
    if (this.phase !== 'play') return;
    const a = this.ap, gt = this.gate(this.wp);
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.002) { this.pauseUntil = this.t + rand(0.3, 0.8); return; }
    const sp = 0.4 + 0.1 * Math.sin(this.t * 0.7 + a.wob);
    const dx = gt.x - this.tx, dz = gt.z - this.tz, d = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.01, sp * dt);
    this.aim(this.tx + dx / d * st, this.tz + dz / d * st, false);
  }
}

export const __unit = { get: () => DUR, set: (s) => { DUR = s; } };
