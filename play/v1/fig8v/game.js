const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 세로 8자 1차 완성 (12/18). 사용자 선택: K1 실제 그대로(폭 55%).
// 사용자 결정(왼손, 오른손 슛 모두 고르게): 한 바퀴마다 길을 거꾸로(L-up 과 R-down 을 번갈아). 실제 게임 규칙(redesign src/game.js figure8VWaypoints): 가로 8자 코스를 돌려 콘을 판 가운데 위아래(세로 0.3, 0.7)에,
// 8자 폭은 55%로 좁게. 게이트 1점, 한 바퀴 4점 더, 콘에 닿으면 2점 깎임. 모습은 8자 드리블 1차(다음 게이트만, 빨간 콘).
// 시안 세 가지: K1 실제 그대로(폭 55%), K2 넓은 8자(폭 80%), K3 바퀴마다 방향 바꿈(먼저 도는 콘과 도는 쪽이 바뀜).
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const TARGET_R = 0.032 * LV_SIZE, GATE_R = 0.028 * LV_SIZE, CONE_R = 0.045;
export const BOX = { w: 0.1, h: 0.1 }, ZONE = { x: 0, w: 0.1, h: 0.6 };
let DUR = 60, PENALTY = 2, INV = 0.8;
// 평면(0~1, 세로 0~1) 자리를 판 좌표로
const P = (x, y) => ({ x: x - 0.5, zk: y - 0.5 });
export const CONES = [P(0.5, 0.3), P(0.5, 0.7)];
// 가로 8자 게이트(실제 figure8Waypoints)를 돌려 세로로: x' = 0.5 + (y - 0.5) * 폭, y' = x
function hWay(dir) {
  const [side, turn] = dir.split('-'), [first, second] = turn === 'down' ? [0.78, 0.22] : [0.22, 0.78];
  const loop = (cx, end) => [[0.5, 0.5], [cx, first], [end, 0.5], [cx, second]];
  const l = loop(0.3, 0.1), r = loop(0.7, 0.9);
  return side === 'R' ? [...r, ...l] : [...l, ...r];
}
export const vGates = (dir, k) => hWay(dir).map(([x, y]) => P(0.5 + (y - 0.5) * k, x));
export const GATES = vGates('L-up', 0.55);
const DIRS = ['L-up', 'R-down', 'L-down', 'R-up'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

const TURN_LAPS = 3; // 2026-12-19 운영자: 3바퀴씩 돌고 방향을 바꾼다
export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'k1'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  get beat() { return true; }
  get left() { return 1; }
  get moving() { return false; }
  get inBox() { return true; }
  get feverOn() { return 0; }
  get pts() { return 1; }
  get level() { return this.phase === 'play' ? (this.wp - 1 + GATES.length) % GATES.length : 0; } // 이번 바퀴에 지난 게이트 수(점수판 점 8개)
  get gk() { return this.mode === 'k2' ? 0.8 : 0.55; }
  course() { this.G = vGates(this.mode === 'k3' ? DIRS[this.laps % DIRS.length] : Math.floor(this.laps / TURN_LAPS) % 2 ? 'R-down' : 'L-up', this.gk); }
  gate(i) { const G = this.G || vGates('L-up', this.gk), g = G[(i + G.length) % G.length]; return { x: g.x, z: g.zk * LEN }; }
  cone(i) { const c = CONES[i]; return { x: c.x, z: c.zk * LEN, r: CONE_R }; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = DUR; this.score = 0; this.touches = 0; this.misses = 0; this.setsDone = 0; this.sets = [0, 0, 0]; this.outside = 0; this.outT = 0;
    this.items = []; this.events = []; this.set = 0; this.holdOn = false;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invT = -9; this.pauseUntil = 0;
    this.wp = 1; this.laps = 0; this.G = null; this.hits = 0; this.touchN = 0; this.prev = null; this.gateAt = -9; this.gateI = -1; this.lapAt = -9; this.lapTimes = []; this.lapStart = 0; this.hitCone = -1; this.hitAt = -9; this.dirN = [0, 0];
    this.combo = 0; this.comboUntil = 0; this.bestCombo = 0; this.lastRt = null;
    this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = {};
    this.ap = { speed: 0.45, wob: rand(0, 6) };
  }
  get inv() { return this.phase === 'play' && this.t < this.invT; }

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
    // 콘: 두 장면 연속 닿으면 감점, 0.8초 무적
    if (!this.inv) {
      const ci = [0, 1].find((i) => { const c = this.cone(i); return Math.hypot(m.x - c.x, m.z - c.z) < c.r + this.rMe * 0.6; });
      if (ci != null && ++this.touchN >= 2) {
        const c = this.cone(ci); this.touchN = 0; this.hits++; this.score = Math.max(0, this.score - PENALTY); this.combo = 0; this.invT = this.t + INV; this.hitCone = ci; this.hitAt = this.t;
        this.emit('cone', c.x, c.z, '-' + PENALTY);
      } else if (ci == null) this.touchN = 0;
    }
  }

  start() { this.phase = 'play'; this.t = 0; this.prev = null; this.wp = 1; this.lapStart = 0; this.course(); }

  pass(gt) {
    this.touches++; this.score += 1; this.gateAt = this.t; this.gateI = this.wp;
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.emit('gate', gt.x, gt.z, '');
    this.wp = (this.wp + 1) % GATES.length;
    if (this.wp === 1) { // 가운데 게이트를 두 번째로 지나 한 바퀴 (처음 가운데에서 출발)
      this.dirN = this.dirN || [0, 0]; this.dirN[Math.floor(this.laps / TURN_LAPS) % 2]++;
      this.laps++; this.score += 4; this.lapAt = this.t; this.lastRt = this.t - this.lapStart; this.lapTimes.push(this.lastRt); this.lapStart = this.t;
      this.emit('lap', 0, 0, '');
      this.course(); // 다음 바퀴는 거꾸로
    }
    this.prev = null;
    // 자동 조종: 가끔 콘 쪽으로 너무 질러감 (사람처럼 콘에 스침)
    if (Math.random() < 0.12) { const nx = this.gate(this.wp), c = this.wp % 4 === 0 ? -1 : [0, 1].reduce((a, b) => (Math.hypot(this.cone(a).x - nx.x, this.cone(a).z - nx.z) <= Math.hypot(this.cone(b).x - nx.x, this.cone(b).z - nx.z) ? a : b)); if (c >= 0) { this.ap.cut = c; this.ap.cutUntil = this.t + 0.7; this.ap.cutHit = this.hitAt; } }
  }

  stars() { const s = this.score, [a, b, c] = this.mode === 'k2' ? [110, 140, 170] : [150, 185, 220]; return s >= c ? 3 : s >= b ? 2 : s >= a ? 1 : 0; } // 시안용

  // 사람 손처럼: 다음 게이트로 일정하지 않은 빠르기로, 콘을 돌 때 살짝 크게. 가끔 콘에 스침
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(this.tx + clamp(f.x - this.tx, -dt, dt), this.tz + clamp(f.z - this.tz, -dt, dt), false); return; }
    if (this.phase !== 'play') return;
    const a = this.ap; let gt = this.gate(this.wp);
    if (this.t < (a.cutUntil || 0) && this.hitAt === a.cutHit) { const c = this.cone(a.cut); gt = { x: c.x + (gt.x - c.x) * 0.15, z: c.z + (gt.z - c.z) * 0.15 }; } else a.cutUntil = 0;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.001) { this.pauseUntil = this.t + rand(0.3, 0.7); return; }
    const sp = 0.42 + 0.1 * Math.sin(this.t * 0.7 + a.wob);
    let dx = gt.x - this.tx, dz = gt.z - this.tz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    // 콘에 너무 붙지 않게(대개). 가끔 덜 비켜서 스침
    for (let i = 0; i < 2; i++) { const c = this.cone(i), cx = this.tx - c.x, cz = this.tz - c.z, cd = Math.hypot(cx, cz); if (cd < 0.085 && !(this.t < (a.cutUntil || 0))) { dx += cx / cd * 0.8; dz += cz / cd * 0.8; } }
    const n = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.01, sp * dt);
    this.aim(this.tx + dx / n * st, this.tz + dz / n * st, false);
  }
}

export const __unit = { get: () => DUR, set: (s) => { DUR = s; } };
