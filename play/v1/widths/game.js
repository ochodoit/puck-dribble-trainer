const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 네 가지 폭 1차 완성 (12/18). 사용자 선택: W1 넓어지는 구역(리듬 불꽃, 기준은 폭에 맞춰 낮아짐). 실제 게임 규칙(redesign src/game.js 'widths', WIDTH_DRILLS)을 아케이드 판에 옮김:
// - 좌우 두 구역을 왼쪽부터 번갈아 찍는다. 퍽 가운데가 진한 구역의 안쪽 선을 넘으면 1번(벽 쪽으로는 끝까지 인정).
// - 15초마다 구역이 바깥으로: 실제 endX 0.36, 0.28, 0.2, 0.1375 -> 가운데에서 0.14, 0.22, 0.30, 0.3625. 모두 60초.
// - 실제는 단계마다 가운데 원에 3초 멈췄다 시작하지만, 시안은 퀵 핸즈처럼 구역이 2초에 걸쳐 천천히 벌어지고 멈추지 않는다.
// 시안 세 가지: W1 넓어지는 구역(리듬 불꽃, 기준은 폭에 맞춰 낮아짐), W2 폭 자국(W1 + 지난 폭 자리가 옅게 남음),
// W3 넓을수록 큰 점수(불꽃 없이 1, 2, 3, 4점).
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const ENDX = [0.36, 0.28, 0.2, 0.1375];
export const ZONE = { x: 0.5 - ENDX[0], w: 0.065 * LV_SIZE, h: 0.6 };
export const BOX = { w: ZONE.w, h: ZONE.h };
export const FEVER = [2.3, 1.8, 1.4, 1.2]; // 단계별 불꽃 켜짐 (초당 찍기). 꺼짐은 0.5 낮게
let STAGE = 15, GLIDE = 2, REARM = 0.12, COMBO_GAP = 1.4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const zx = (i) => 0.5 - ENDX[i];

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'w1'; this.fv = 'f3'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  zoneAt(side) { return { side, x: (side === 'L' ? -1 : 1) * this.zx, z: 0, w: ZONE.w, h: ZONE.h * LEN }; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = STAGE * ENDX.length; this.score = 0; this.touches = 0; this.sets = ENDX.map(() => 0); this.outside = 0;
    this.items = []; this.events = []; this.level = 1; this.set = 0; this.zx = zx(0); this.zFrom = this.zx; this.moveAt = -9;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.target = 'L'; this.rearm = 0; this.hitAt = { L: -9, R: -9 }; this.prev = null;
    this.combo = 0; this.comboUntil = -1; this.bestCombo = 0; this.inBand = true; this.outT = 0;
    this.recent = []; this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = { L: -9, R: -9 };
    this.ap = { ph: Math.PI, k: 1 };
  }
  get inv() { return false; }
  get moving() { return this.phase === 'play' && this.t - this.moveAt < GLIDE + 1; }
  get inBox() { return this.inBand; }
  get feverOn() { return FEVER[this.set]; }
  get pts() { return this.mode === 'w3' ? this.set + 1 : this.fever ? 2 : 1; }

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
    // 구역은 2초에 걸쳐 천천히 다음 폭으로 (처음과 끝은 부드럽게)
    const u = Math.min(1, (this.t - this.moveAt) / GLIDE), e = u * u * (3 - 2 * u);
    this.zx = this.zFrom + (zx(this.set) - this.zFrom) * e;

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
      if (this.t >= 3) { this.phase = 'play'; this.t = 0; this.prev = null; this.moveAt = -9; this.emit('start', 0, -0.06, '시작'); }
      return;
    }
    if (this.phase === 'end') { this.endT += dt; if (this.endT > 7) this.reset(); return; }

    this.t += dt;
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.emit('end', 0, 0, ''); return; }
    const si = Math.min(ENDX.length - 1, Math.floor(this.t / STAGE));
    if (si !== this.set) { this.zFrom = this.zx; this.moveAt = this.t; this.set = si; this.level = si + 1; this.emit('move', 0, 0, ''); }
    const m = this.me, z = this.zoneAt(this.target);
    this.inBand = Math.abs(m.z) <= z.h / 2;
    this.outT = this.inBand ? 0 : this.outT + dt;
    const inner = z.side === 'L' ? z.x + z.w / 2 : z.x - z.w / 2;
    const past = (p) => (z.side === 'L' ? p.x <= inner : p.x >= inner);
    const a = this.prev || m;
    let hit = false;
    if (this.t >= this.rearm) {
      for (let i = 1; i <= 6 && !hit; i++) {
        const p = { x: a.x + (m.x - a.x) * i / 6, z: a.z + (m.z - a.z) * i / 6 };
        if (past(p) && Math.abs(p.z) <= z.h / 2) hit = true;
      }
    }
    this.prev = { x: m.x, z: m.z };
    if (hit) this.touch(z);
    if (this.combo && this.t > this.comboUntil) this.combo = 0;
    this.recent = this.recent.filter((s) => this.t - s < 2);
    this.tempo = this.recent.length / 2;
    if (this.mode !== 'w3') {
      if (!this.fever && this.tempo >= this.feverOn) { this.fever = true; this.feverCount++; this.emit('fever', 0, -z.h / 2 - 0.02, '불꽃!'); }
      if (this.fever && this.tempo < this.feverOn - 0.5 && !this.moving) { this.fever = false; this.emit('feverOff', 0, 0, ''); }
      if (this.fever) this.feverT += dt;
    } else this.fever = false;
  }

  touch(z) {
    const pts = this.pts;
    this.touches++; this.sets[this.set]++; this.score += pts; this.recent.push(this.t);
    this.combo = this.t <= this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.t + (this.moving ? COMBO_GAP * 1.5 : COMBO_GAP); this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.hitAt[z.side] = this.t; this.flash[z.side] = this.t; this.rearm = this.t + REARM;
    this.target = z.side === 'L' ? 'R' : 'L';
    this.emit('touch', z.x, this.me.z, '+' + pts);
    if (this.combo % 10 === 0) this.emit('combo', this.me.x, this.me.z, this.combo + '연속');
  }

  stars() { const s = this.mode === 'w3' ? this.score / 2.3 : this.touches; return s >= 95 ? 3 : s >= 75 ? 2 : s >= 55 ? 1 : 0; } // 시안용

  // 사람 손처럼: 두 구역 사이를 오가며, 넓어질수록 한 번 오가는 데 오래 걸림. 가끔 쉼
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(f.x, f.z, false); this.ap.ph = Math.PI; return; }
    if (this.phase !== 'play') return;
    const a = this.ap;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.002) { this.pauseUntil = this.t + rand(0.4, 1.4); return; }
    if (Math.random() < 0.01) a.k = rand(0.8, 1.15);
    const amp = this.zx + 0.035, f = a.k * 0.21 / amp; // 넓을수록 느리게
    a.ph += dt * f * Math.PI * 2;
    const s = Math.sin(a.ph), x = Math.sign(s) * Math.pow(Math.abs(s), 0.6) * amp;
    this.aim(x, Math.sin(a.ph * 0.23) * 0.05, false);
  }
}

export const __unit = { get: () => STAGE, set: (s) => { STAGE = s; } };
