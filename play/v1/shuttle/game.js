const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 좁은 왕복 1차 완성 (12/18). 실제 게임 규칙(redesign src/game.js 'shuttle', kind 'wide')을 아케이드 판에 옮김:
// - 판 가운데 가까운 좌우 두 구역(실제 endX 0.33, 폭 0.065, 높이 경기장의 0.6)을 왼쪽부터 번갈아 찍는다.
// - 퍽 가운데가 지금 목표 구역의 안쪽 선을 넘으면(벽 쪽으로는 끝까지 인정) 1점, 그다음은 반대쪽. 읽은 뒤 0.12초 쉼.
// - 코스에서는 60초. 퍽 크기 통일 규칙(화면 반지름 0.014 x 1.3).
// 연출은 리듬 불꽃(S3)으로 확정: 최근 2초 초당 2.4번 넘으면 불꽃(금빛 구역, 2점), 2.0 아래면 꺼짐. 퀵 핸즈 1차와 같은 방식.
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const ZONE = { x: 0.5 - 0.33, w: 0.065 * LV_SIZE, h: 0.6 }; // x: 가운데에서 구역 가운데까지, h: 경기장 세로 비율
export const BOX = { w: ZONE.w, h: ZONE.h };
let DUR = 60, REARM = 0.12, COMBO_GAP = 1.2, FEVER_ON = 2.4, FEVER_OFF = 2.0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 's3'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  zoneAt(side) { return { side, x: (side === 'L' ? -1 : 1) * ZONE.x, z: 0, w: ZONE.w, h: ZONE.h * LEN }; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = DUR; this.score = 0; this.touches = 0; this.sets = [0, 0]; this.outside = 0;
    this.items = []; this.events = []; this.level = 1; this.set = 0;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.target = 'L'; this.rearm = 0; this.hitAt = { L: -9, R: -9 }; this.prev = null;
    this.combo = 0; this.comboUntil = -1; this.bestCombo = 0; this.inBand = true; this.outT = 0;
    this.hits = []; this.lap = 0; this.bestLap = 0; this.lapAt = -9; this.lapBest = false;
    this.recent = []; this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = { L: -9, R: -9 };
    this.ap = { ph: 0, f: 1.05, amp: 0.2 };
  }
  get inv() { return false; }
  get moving() { return false; }
  get inBox() { return this.inBand; }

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
      if (this.t >= 3) { this.phase = 'play'; this.t = 0; this.prev = null; this.emit('start', 0, -0.06, '시작'); }
      return;
    }
    if (this.phase === 'end') { this.endT += dt; if (this.endT > 7) this.reset(); return; }

    this.t += dt;
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.emit('end', 0, 0, ''); return; }
    this.level = Math.min(3, 1 + Math.floor(this.t / 20));
    const m = this.me, z = this.zoneAt(this.target);
    this.inBand = Math.abs(m.z) <= z.h / 2;
    this.outT = this.inBand ? 0 : this.outT + dt;
    // 목표 구역: 안쪽 선을 넘으면 (빠르게 지나쳐도 지난 장면과 이은 선으로)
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
    if (this.mode === 's3') {
      if (!this.fever && this.tempo >= FEVER_ON) { this.fever = true; this.feverCount++; this.emit('fever', 0, -z.h / 2 - 0.02, '불꽃!'); }
      if (this.fever && this.tempo < FEVER_OFF) { this.fever = false; this.emit('feverOff', 0, 0, ''); }
      if (this.fever) this.feverT += dt;
    } else this.fever = false;
  }

  touch(z) {
    const pts = this.fever ? 2 : 1;
    this.touches++; this.sets[z.side === 'L' ? 0 : 1]++; this.score += pts; this.recent.push(this.t);
    this.combo = this.t <= this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.t + COMBO_GAP; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.hitAt[z.side] = this.t; this.flash[z.side] = this.t; this.rearm = this.t + REARM;
    // 왕복 시간: 같은 쪽을 다시 찍기까지 (연속일 때만)
    this.hits.push(this.t); if (this.hits.length > 3) this.hits.shift();
    this.lapBest = false;
    if (this.hits.length === 3 && this.combo >= 3) {
      this.lap = this.hits[2] - this.hits[0]; this.lapAt = this.t;
      if (!this.bestLap || this.lap < this.bestLap) { this.lapBest = this.bestLap > 0; this.bestLap = this.lap; }
    }
    this.target = z.side === 'L' ? 'R' : 'L';
    this.emit('touch', z.x, this.me.z, '+' + pts);
    if (this.mode === 's2' && this.lapAt === this.t) this.emit('lap', z.x, -z.h / 2 - 0.03, this.lap.toFixed(2) + '초');
    if (this.combo % 10 === 0) this.emit('combo', this.me.x, this.me.z, this.combo + '연속');
  }

  stars() { return this.touches >= 130 ? 3 : this.touches >= 100 ? 2 : this.touches >= 70 ? 1 : 0; } // 시안용 (60초, 초당 1.2, 1.7, 2.2번)

  // 사람 손처럼: 두 구역 사이를 오가며, 가끔 덜 가거나 쉼
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(f.x, f.z, false); this.ap.ph = Math.PI; return; }
    if (this.phase !== 'play') return;
    const a = this.ap;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.002) { this.pauseUntil = this.t + rand(0.4, 1.6); return; }
    a.ph += dt * a.f * Math.PI * 2;
    if (Math.random() < 0.01) { a.f = rand(0.85, 1.3); a.amp = rand(0.165, 0.21); }
    const s = Math.sin(a.ph), x = Math.sign(s) * Math.pow(Math.abs(s), 0.6) * a.amp;
    this.aim(x, Math.sin(a.ph * 0.23) * 0.05, false);
  }
}

export const __unit = { get: () => DUR, set: (s) => { DUR = s; } };
