const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 좁게 넓게 1차 완성 (12/18). 사용자 선택: N2 박자 없이, 리듬 불꽃. 실제 게임 규칙(redesign src/game.js 'n2w', N2W_DRILLS)을 아케이드 판에 옮김:
// - 판 가로를 10칸으로 나눠 왼쪽 끝 1번, 오른쪽 끝 10번. 순서 6, 5, 6, 1, 6, 5, 6, 5, 10, 5 (가운데 두 칸을 좁게 오가다 끝으로 넓게).
// - 진한 칸을 찍으면 다음 칸. 끝 칸(1, 10)은 벽 쪽으로 열려 있음. 칸 높이는 판의 60%, 칸 사이 틈 0.02.
// - 실제는 1초 박자마다 한 칸(박자 사이에 못 찍으면 놓침). 60초. 열 칸을 다 돌면 1세트.
// 시안 세 가지: N1 박자 그대로(1초, 칸이 줄어드는 시계), N2 박자 없이(찍으면 바로 다음 칸, 리듬 불꽃),
// N3 박자 없이 넓게 3점(끝 칸은 3점, 불꽃 없음).
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const LANES = 10, GAP = 0.02, BAND = 0.6;
export const SEQ = [6, 5, 6, 1, 6, 5, 6, 5, 10, 5];
export const laneX = (k) => (k - 0.5) / LANES - 0.5;
export const ZONE = { x: 0.2, w: (1 / LANES - GAP) * LV_SIZE, h: BAND };
export const BOX = { w: ZONE.w, h: ZONE.h };
let DUR = 60, BEAT = 1, REARM = 0.12, COMBO_GAP = 1.5, FEVER_ON = 1.7, FEVER_OFF = 1.2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'n2'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  get beat() { return this.mode === 'n1'; }
  lane(k) { return { k, x: laneX(k), z: 0, w: ZONE.w, h: BAND * LEN, edge: k === 1 ? 'L' : k === LANES ? 'R' : null }; }
  get cur() { return SEQ[this.idx]; }
  get nxt() { return SEQ[(this.idx + 1) % SEQ.length]; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = DUR; this.score = 0; this.touches = 0; this.misses = 0; this.setsDone = 0; this.sets = [0, 0]; this.outside = 0;
    this.items = []; this.events = []; this.level = 1; this.set = 0;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.idx = 0; this.hitThisBeat = false; this.rearm = 0; this.prev = null; this.hitAt = -9; this.hitK = 0;
    this.lastBeat = 0; this.nextBeat = 0; this.beatAt = -9; this.beats = 0;
    this.combo = 0; this.comboUntil = -1; this.bestCombo = 0; this.inBand = true; this.outT = 0;
    this.recent = []; this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = { L: -9, R: -9 };
    this.ap = { goAt: 0, speed: 1, lastIdx: -1 };
  }
  get inv() { return false; }
  get moving() { return false; }
  get inBox() { return this.inBand; }
  get left() { return this.phase === 'play' && this.beat ? clamp((this.nextBeat - this.t) / (this.nextBeat - this.lastBeat), 0, 1) : 1; }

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
    this.level = Math.min(3, 1 + Math.floor(this.t / 20));
    const m = this.me, z = this.lane(this.cur);
    this.inBand = Math.abs(m.z) <= z.h / 2;
    this.outT = this.inBand ? 0 : this.outT + dt;
    // 진한 칸 안에 퍽 가운데가 들어가면 (빠르게 지나쳐도 지난 장면과 이은 선으로). 끝 칸은 벽 쪽으로 끝까지
    const x0 = z.edge === 'L' ? -1 : z.x - z.w / 2, x1 = z.edge === 'R' ? 1 : z.x + z.w / 2;
    const a = this.prev || m;
    if (this.t >= this.rearm && !(this.beat && this.hitThisBeat)) {
      for (let i = 1; i <= 6; i++) {
        const p = { x: a.x + (m.x - a.x) * i / 6, z: a.z + (m.z - a.z) * i / 6 };
        if (p.x >= x0 && p.x <= x1 && Math.abs(p.z) <= z.h / 2) { this.touch(z); break; }
      }
    }
    this.prev = { x: m.x, z: m.z };
    if (this.beat && this.t >= this.nextBeat) {
      if (!this.hitThisBeat) { this.misses++; this.combo = 0; this.emit('miss', z.x, -z.h / 2 - 0.03, '놓침'); }
      this.advance(); this.hitThisBeat = false; this.beats++;
      this.lastBeat = this.t; this.nextBeat = this.t + BEAT; this.beatAt = this.t; this.emit('beat', 0, 0, '');
    }
    if (!this.beat && this.combo && this.t > this.comboUntil) this.combo = 0;
    this.recent = this.recent.filter((s) => this.t - s < 2);
    this.tempo = this.recent.length / 2;
    if (this.mode === 'n2') {
      if (!this.fever && this.tempo >= FEVER_ON) { this.fever = true; this.feverCount++; this.emit('fever', 0, -z.h / 2 - 0.02, '불꽃!'); }
      if (this.fever && this.tempo < FEVER_OFF) { this.fever = false; this.emit('feverOff', 0, 0, ''); }
      if (this.fever) this.feverT += dt;
    } else this.fever = false;
  }

  start() { this.phase = 'play'; this.t = 0; this.prev = null; this.lastBeat = 0; this.nextBeat = BEAT * 2; this.beatAt = 0; }

  advance() {
    this.idx = (this.idx + 1) % SEQ.length;
    if (this.idx === 0) { this.setsDone++; this.emit('set', 0, -BAND * LEN / 2 - 0.03, this.setsDone + '세트'); }
  }

  touch(z) {
    const wide = z.edge != null;
    const pts = this.mode === 'n3' && wide ? 3 : this.fever ? 2 : 1;
    this.touches++; this.sets[wide ? 1 : 0]++; this.score += pts; this.recent.push(this.t);
    this.combo = this.beat || this.t <= this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.t + COMBO_GAP; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.hitAt = this.t; this.hitK = z.k; this.rearm = this.t + REARM; this.prev = null;
    this.emit('touch', z.x, this.me.z, '+' + pts);
    if (this.beat) this.hitThisBeat = true; else this.advance();
    if (this.combo % 10 === 0) this.emit('combo', this.me.x, this.me.z, this.combo + '연속');
  }

  stars() { const s = this.touches; const b = this.beat ? [45, 52, 58] : [80, 100, 120]; return s >= b[2] ? 3 : s >= b[1] ? 2 : s >= b[0] ? 1 : 0; } // 시안용

  // 사람 손처럼: 칸이 바뀌면 조금 늦게 출발, 손 빠르기에 한계. 박자 안이면 다음 박자를 기다림
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(f.x, f.z, false); return; }
    if (this.phase !== 'play') return;
    const a = this.ap;
    if (a.lastIdx !== this.idx) { a.lastIdx = this.idx; a.goAt = this.t + (Math.random() < 0.1 ? rand(0.6, 1.0) : rand(0.08, 0.25)); a.speed = rand(0.75, 1.15); }
    if (this.t < a.goAt || this.t < this.pauseUntil) return;
    if (Math.random() < 0.0015) { this.pauseUntil = this.t + rand(0.4, 1.0); return; }
    const z = this.lane(this.cur), gx = z.edge === 'L' ? z.x - 0.01 : z.edge === 'R' ? z.x + 0.01 : z.x;
    const dx = gx - this.tx, st = a.speed * dt;
    this.aim(this.tx + clamp(dx, -st, st), Math.sin(this.t * 0.9) * 0.05, false);
  }
}

export const __unit = { get: () => DUR, set: (s) => { DUR = s; } };
