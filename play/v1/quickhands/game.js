const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 퀵 핸즈 1차 완성 (12/18). 실제 게임 규칙(redesign src/game.js 'quick')을 아케이드 판에 옮김:
// - 세 방향 박스를 차례로: 3시(오른쪽 아래) -> 12시(위 가운데) -> 9시(왼쪽 아래). 방향마다 20초, 모두 60초.
//   벽과의 간격은 세 자리 모두 같게 (12시가 위 벽에서 떨어진 만큼).
// - 방향이 바뀔 때 박스가 3초에 걸쳐 천천히 다음 자리로 이동하고, 그동안에도 박스 안 터치는 센다.
//   이동하는 동안과 그 뒤 1초는 연속이 끊기지 않게 기다리는 시간을 늘리고(0.8초 -> 1.6초), 박스 밖이어도 불꽃이 꺼지지 않는다.
// - 박스 안에서 퍽이 좌우 방향을 바꾸면 터치 1번 = 1점. 박스 밖 터치는 세지 않음.
// - 박스 크기는 실제와 같게: 가로 0.236, 세로 경기장의 0.347. 퍽 크기 통일 규칙(화면 반지름 0.014 x 1.3).
// 연출은 리듬 불꽃(Q3)으로 확정: 최근 2초 초당 3.2번 넘으면 불꽃(금빛 박스, 2점), 2.6 아래면 꺼짐.
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const MIN_SWING = 0.05; // 박스 너비(0.236)의 약 5분의 1
export const BOX = { w: 0.272 * (2 / 3) * 1.3 * LV_SIZE, h: 0.4 * (2 / 3) * 1.3 * LV_SIZE }; // h 는 경기장 세로 비율
const GAP = (0.25 - BOX.h / 2) * 0.5625; // 12시 박스가 위 벽에서 떨어진 거리 (판 가로 기준)
export const SETS = [
  { label: '3시', x: 0.5 - GAP - BOX.w / 2, y: 1 - (GAP / 0.5625) - BOX.h / 2 },
  { label: '12시', x: 0, y: 0.25 },
  { label: '9시', x: -(0.5 - GAP - BOX.w / 2), y: 1 - (GAP / 0.5625) - BOX.h / 2 },
];
const MOVE = 3; // 다음 자리로 옮겨 가는 시간(초)
let SET_SEC = 20, DIR_V = 0.12, COMBO_GAP = 0.8, FEVER_ON = 3.2, FEVER_OFF = 2.6;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'q3'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  boxAt(i) { const s = SETS[i]; return { x: s.x, z: -HALF + s.y * LEN, w: BOX.w, h: BOX.h * LEN, label: s.label }; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = SET_SEC * SETS.length; this.score = 0; this.touches = 0; this.sets = SETS.map(() => 0); this.outside = 0;
    this.items = []; this.events = []; this.level = 1; this.set = 0;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.dir = 0; this.turnX = null; this.combo = 0; this.comboUntil = -1; this.bestCombo = 0; this.inBox = false; this.outT = 0;
    this.recent = []; this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    const b = this.boxAt(0); this.box = { ...b, fx: b.x, fz: b.z, moveAt: -9 }; this.flash = { L: -9, R: -9 };
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.ap = { ph: 0, f: 1.5, amp: 0.07, react: 0 };
  }
  get inv() { return false; }
  get moving() { return this.phase === 'play' && this.t - this.box.moveAt < MOVE + 1; } // 이동 중과 그 뒤 1초: 봐주는 시간
  get next() { return this.set < SETS.length - 1 ? this.boxAt(this.set + 1) : null; }
  get soon() { return this.phase === 'play' && this.next && this.t > (this.set + 1) * SET_SEC - 2; }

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
    // 박스는 3초에 걸쳐 천천히 다음 자리로 (처음과 끝은 부드럽게)
    const bm = Math.min(1, (this.t - this.box.moveAt) / MOVE), e = bm * bm * (3 - 2 * bm);
    this.box.x = this.box.fx + (this.boxAt(this.set).x - this.box.fx) * e; this.box.z = this.box.fz + (this.boxAt(this.set).z - this.box.fz) * e;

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
      if (this.t >= 3) { this.phase = 'play'; this.t = 0; this.box.moveAt = -9; this.emit('start', 0, -0.06, '시작'); }
      return;
    }
    if (this.phase === 'end') { this.endT += dt; if (this.endT > 7) this.reset(); return; }

    this.t += dt;
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.emit('end', 0, 0, ''); return; }
    const si = Math.min(SETS.length - 1, Math.floor(this.t / SET_SEC));
    if (si !== this.set) {
      this.box.fx = this.box.x; this.box.fz = this.box.z; this.box.moveAt = this.t; this.set = si; this.level = si + 1;
      const b = this.boxAt(si); this.emit('move', b.x, b.z, b.label + ' 방향으로');
    }
    const b = this.box, m = this.me;
    this.inBox = Math.abs(m.x - b.x) <= b.w / 2 && Math.abs(m.z - b.z) <= b.h / 2;
    if (!this.inBox) this.outT += dt;
    // 좌우 방향 바꿈 = 터치
    const sign = m.vx > DIR_V ? 1 : m.vx < -DIR_V ? -1 : 0;
    if (sign) {
      if (this.dir && sign !== this.dir) {
        // 12/19 회의: 제자리 떨림이나 인식 흔들림은 세지 않는다. 지난 방향 바꿈 자리에서 MIN_SWING 넘게 움직였을 때만
        const swing = Math.abs(m.x - (this.turnX ?? m.x - 1));
        if (swing >= MIN_SWING) {
          if (this.inBox) this.touch(this.dir > 0 ? 'R' : 'L');
          else this.outside++;
        }
        this.turnX = m.x;
      }
      this.dir = sign;
    }
    if (this.combo && this.t > this.comboUntil) this.combo = 0;
    // 리듬 (최근 2초 터치 수)
    this.recent = this.recent.filter((s) => this.t - s < 2);
    this.tempo = this.recent.length / 2;
    if (this.mode === 'q3') {
      if (!this.fever && this.tempo >= FEVER_ON) { this.fever = true; this.feverCount++; this.emit('fever', b.x, b.z - b.h / 2 + 0.035, '불꽃!'); }
      if (this.fever && (this.tempo < FEVER_OFF || (!this.inBox && !this.moving))) { this.fever = false; this.emit('feverOff', 0, 0, ''); }
      if (this.fever) this.feverT += dt;
    } else this.fever = false;
  }

  touch(side) {
    const pts = this.fever ? 2 : 1;
    this.touches++; this.sets[this.set]++; this.score += pts; this.recent.push(this.t);
    this.combo = this.t <= this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.t + (this.moving ? COMBO_GAP * 2 : COMBO_GAP); this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.flash[side] = this.t;
    this.emit('touch', this.me.x, this.me.z, '+' + pts);
    if (this.combo % 10 === 0) this.emit('combo', this.me.x, this.me.z, this.combo + '연속');
  }

  stars() { return this.touches >= 170 ? 3 : this.touches >= 130 ? 2 : this.touches >= 90 ? 1 : 0; } // 시안용 (60초, 초당 1.5, 2.2, 2.8번)

  // 사람 손처럼: 박스 가운데에서 좌우로 흔들기, 박스가 옮겨 가면 0.4초 늦게 따라감, 가끔 쉼
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(f.x, f.z, false); return; }
    if (this.phase !== 'play') return;
    const a = this.ap;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.0025) { this.pauseUntil = this.t + rand(0.3, 0.8); return; }
    const goal = { x: this.box.x, z: this.box.z }; // 움직이는 박스를 따라감
    a.ph += dt * a.f * Math.PI * 2;
    if (Math.random() < 0.01) { a.f = rand(1.2, 1.85); a.amp = rand(0.05, 0.09); }
    this.aim(goal.x + Math.sin(a.ph) * a.amp, goal.z + Math.sin(a.ph * 0.37) * 0.02, false);
  }
}

export const __unit = { get: () => SET_SEC, set: (s) => { SET_SEC = s; } };
