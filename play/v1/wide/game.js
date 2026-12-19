const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 와이드 드리블 1차 완성 (12/18). 사용자 선택: D2 가운데 원에서 숨 고르기. 실제 게임 규칙(redesign src/game.js 'wide', WIDE_DRILLS)을 아케이드 판에 옮김:
// - 훈련 3개, 20초씩. 1: 좌우 끝 구역 번갈아(구역 가운데가 벽에서 0.1375, 폭 0.065, 벽 쪽으로 열림)
//   2: 10칸 중 1, 2, 1, 10, 9, 10   3: 1, 2, 1, 6, 5, 10, 9, 10, 5, 6
// - 실제는 훈련마다 시작 전 가운데에 3초 두기(그동안 시계 멈춤).
// 공통: 박자 없음(좁게 넓게 1차와 같이 찍으면 바로 다음 칸), 리듬 불꽃(2점), 판 위 불꽃 표시 없음.
// 시안 세 가지(훈련이 바뀌는 순간): D1 바로 이어서, D2 가운데 원 1.5초(시계 멈춤), D3 훈련마다 한 번에 1, 2, 3점(불꽃 없음).
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const LANES = 10, GAP = 0.02, BAND = 0.6;
export const laneX = (k) => (k - 0.5) / LANES - 0.5;
export const ZONE = { x: 0.2, w: (1 / LANES - GAP) * LV_SIZE, h: BAND };
export const BOX = { w: ZONE.w, h: ZONE.h };
const END = { x: 0.5 - 0.1375, w: 0.065 * LV_SIZE };
// 칸 모양 목록(그리기와 판정에 같이 씀). 'L', 'R' 은 훈련 1의 끝 구역
export const SPECS = [
  ...Array.from({ length: LANES }, (_, i) => ({ k: i + 1, x: laneX(i + 1), w: ZONE.w, edge: i === 0 ? 'L' : i === LANES - 1 ? 'R' : null })),
  { k: 'L', x: -END.x, w: END.w, edge: 'L' }, { k: 'R', x: END.x, w: END.w, edge: 'R' },
];
export const DRILLS = [
  { label: '좌우 끝', seq: ['L', 'R'] },
  { label: '양 끝 짧은 터치', seq: [1, 2, 1, 10, 9, 10] },
  { label: '양 끝과 가운데', seq: [1, 2, 1, 6, 5, 10, 9, 10, 5, 6] },
];
let STAGE = 20, HOLD = 1.5, REARM = 0.12, COMBO_GAP = 1.5, FEVER_ON = [1.4, 1.7, 1.7], GRACE = 1.2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'd2'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  get beat() { return false; }
  get seq() { return DRILLS[this.drill].seq; }
  zone(k) { const s = SPECS.find((q) => q.k === k); return { ...s, z: 0, h: BAND * LEN }; }
  get cur() { return this.seq[this.idx]; }
  get nxt() { return this.seq[(this.idx + 1) % this.seq.length]; }
  get feverOn() { return FEVER_ON[this.drill]; }
  get pts() { return this.mode === 'd3' ? this.drill + 1 : this.fever ? 2 : 1; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = STAGE * 3; this.score = 0; this.touches = 0; this.misses = 0; this.setsDone = 0; this.sets = [0, 0, 0]; this.outside = 0;
    this.items = []; this.events = []; this.level = 1; this.set = 0; this.drill = 0; this.holdOn = false; this.holdT = 0; this.changeAt = -9;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.idx = 0; this.hitThisBeat = false; this.rearm = 0; this.prev = null; this.hitAt = -9; this.hitK = 0;
    this.combo = 0; this.comboUntil = -1; this.bestCombo = 0; this.inBand = true; this.outT = 0;
    this.recent = []; this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = { L: -9, R: -9 };
    this.ap = { goAt: 0, speed: 1, lastIdx: -1, lastDrill: -1 };
  }
  get inv() { return false; }
  get moving() { return this.t - this.changeAt < GRACE; }
  get inBox() { return this.inBand; }
  get left() { return 1; }

  face() { return { x: 0, z: 0, r: 0.05 }; }
  aim(x, z, byHand) {
    this.tx = clamp(x, -0.5 + this.rMe, 0.5 - this.rMe);
    this.tz = clamp(z, -HALF + this.rMe, HALF - this.rMe);
    if (byHand) this.idle = 0;
  }
  emit(type, x, z, text) { this.events.push({ type, x, z, text }); }
  inFace() { const f = this.face(); return Math.hypot(this.me.x - f.x, this.me.z - f.z) < f.r - this.rMe * 0.3; }

  step(dt) {
    dt = Math.min(dt, 0.05);
    this.idle += dt;
    if (this.idle > 2.5) this.autopilot(dt);
    const px = this.me.x, pz = this.me.z, k = Math.min(1, dt * 16);
    this.me.x += (this.tx - this.me.x) * k; this.me.z += (this.tz - this.me.z) * k;
    if (dt > 0) { const a = Math.min(1, dt * 25); this.me.vx += ((this.me.x - px) / dt - this.me.vx) * a; this.me.vz += ((this.me.z - pz) / dt - this.me.vz) * a; }

    if (this.phase === 'ready') {
      this.hold = this.inFace() ? this.hold + dt : Math.max(0, this.hold - dt * 2);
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

    // D2: 훈련 사이 가운데 원(시계 멈춤, 연속과 불꽃도 멈춤)
    if (this.holdOn) {
      this.holdT = this.inFace() ? this.holdT + dt : Math.max(0, this.holdT - dt * 2);
      this.comboUntil += dt; this.recent = this.recent.map((s) => s + dt);
      if (this.holdT >= HOLD) { this.holdOn = false; this.changeAt = this.t; this.prev = null; this.emit('go', 0, 0, ''); }
      return;
    }

    this.t += dt;
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.emit('end', 0, 0, ''); return; }
    const d = Math.min(2, Math.floor(this.t / STAGE));
    if (d !== this.drill) {
      this.drill = d; this.level = d + 1; this.idx = 0; this.prev = null; this.changeAt = this.t;
      this.emit('drill', 0, 0, '');
      if (this.mode === 'd2') { this.holdOn = true; this.holdT = 0; return; }
    }
    const m = this.me, z = this.zone(this.cur);
    this.inBand = Math.abs(m.z) <= z.h / 2;
    this.outT = this.inBand ? 0 : this.outT + dt;
    const x0 = z.edge === 'L' ? -1 : z.x - z.w / 2, x1 = z.edge === 'R' ? 1 : z.x + z.w / 2;
    const a = this.prev || m;
    if (this.t >= this.rearm) {
      for (let i = 1; i <= 6; i++) {
        const p = { x: a.x + (m.x - a.x) * i / 6, z: a.z + (m.z - a.z) * i / 6 };
        if (p.x >= x0 && p.x <= x1 && Math.abs(p.z) <= z.h / 2) { this.touch(z); break; }
      }
    }
    this.prev = { x: m.x, z: m.z };
    const gap = this.moving ? COMBO_GAP + GRACE : COMBO_GAP;
    if (this.combo && this.t > this.comboUntil + (this.moving ? GRACE : 0)) this.combo = 0;
    this.recent = this.recent.filter((s) => this.t - s < 2);
    this.tempo = this.recent.length / 2;
    if (this.mode !== 'd3') {
      if (!this.fever && this.tempo >= this.feverOn) { this.fever = true; this.feverCount++; this.emit('fever', 0, 0, ''); }
      if (this.fever && this.tempo < this.feverOn - 0.5 && !this.moving) { this.fever = false; this.emit('feverOff', 0, 0, ''); }
      if (this.fever) this.feverT += dt;
    } else this.fever = false;
  }

  start() { this.phase = 'play'; this.t = 0; this.prev = null; }

  touch(z) {
    const pts = this.pts;
    this.touches++; this.sets[this.drill]++; this.score += pts; this.recent.push(this.t);
    this.combo = this.t <= this.comboUntil + (this.moving ? GRACE : 0) ? this.combo + 1 : 1; this.comboUntil = this.t + COMBO_GAP; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.hitAt = this.t; this.hitK = z.k; this.rearm = this.t + REARM; this.prev = null;
    this.emit('touch', z.x, this.me.z, '+' + pts);
    this.idx = (this.idx + 1) % this.seq.length;
    if (this.idx === 0) this.setsDone++;
    if (this.combo % 10 === 0) this.emit('combo', this.me.x, this.me.z, this.combo + '연속');
  }

  stars() { const s = this.touches; return s >= 105 ? 3 : s >= 90 ? 2 : s >= 70 ? 1 : 0; } // 시안용

  // 사람 손처럼: 칸이 바뀌면 조금 늦게 출발, 손 빠르기에 한계, 가끔 늦음
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count' || this.holdOn) { const f = this.face(); this.aim(this.tx + clamp(f.x - this.tx, -dt, dt), f.z, false); return; }
    if (this.phase !== 'play') return;
    const a = this.ap;
    if (a.lastIdx !== this.idx || a.lastDrill !== this.drill) { a.lastIdx = this.idx; a.lastDrill = this.drill; a.goAt = this.t + (Math.random() < 0.1 ? rand(0.5, 0.9) : rand(0.08, 0.25)); a.speed = rand(0.8, 1.2); }
    if (this.t < a.goAt || this.t < this.pauseUntil) return;
    if (Math.random() < 0.0015) { this.pauseUntil = this.t + rand(0.4, 1.0); return; }
    const z = this.zone(this.cur), gx = z.edge === 'L' ? z.x - 0.012 : z.edge === 'R' ? z.x + 0.012 : z.x;
    const dx = gx - this.tx, st = a.speed * dt;
    this.aim(this.tx + clamp(dx, -st, st), Math.sin(this.t * 0.9) * 0.05, false);
  }
}

export const __unit = { get: () => STAGE, set: (s) => { STAGE = s; } };
