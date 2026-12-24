// 새 게임 화면 13개가 같이 쓰는 규칙 (2026-12-23 정리: 게임마다 복사돼 있던 것을 하나로)
// 좌표: 판 가로 = 1 (x -0.5..0.5), 세로 = 16:9 화면 높이 0.5625 (z 먼 쪽 -..내 쪽 +)
const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV = LV_NAME, LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
export const LEN = 0.5625, HALF = LEN / 2;
// 퍽 크기 통일 (12/18): 내 퍽, 빨간 퍽, 코인 모두 화면에서 반지름 0.014 의 1.3배
const SIZE = 1.3, R_ITEM = 0.014;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rand = (a, b) => a + Math.random() * (b - a);
/** 평면(0~1) 자리를 판 좌표로 */
export const P = (x, y) => ({ x: x - 0.5, z: (y - 0.5) * LEN });
export const avg = (v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0);

/**
 * 게임 하나의 규칙. 게임마다 play(dt) 를 채우고, 필요하면 reset, start, early 를 덧붙인다.
 *  phase: ready(시작 원에 2초) -> count(3, 2, 1) -> play -> end
 */
export class BaseGame {
  static r = 0.0125; // 내 퍽 판정 반지름 (보이는 크기는 빨간 퍽과 같음)
  static unit = 60; // 한 단계 길이(초). 실제 게임이 ready(sec) 로 바꾼다
  static stages = 1; // 단계 수
  static k = 1; // 보이는 점수 = 원점수 x k
  static comboGap = 0; // 연속이 이어지는 시간(초). 0 이면 시간으로 끊기지 않음

  constructor() {
    const C = this.constructor;
    this.k = C.k; this.unit = C.unit; this.comboGap = C.comboGap;
    this.rMe = C.r * SIZE; this.rRed = this.rCoin = R_ITEM * SIZE; this.rShow = this.rMe * (R_ITEM / C.r);
    this.readyWait = 0; this.readyT = 0; this.reset();
  }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0;
    this.dur = this.unit * this.constructor.stages;
    this.score = 0; this.touches = 0; this.hits = 0; this.items = []; this.events = []; this.level = 1; this.set = 0;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.prev = null;
    this.combo = 0; this.comboUntil = -1; this.bestCombo = 0;
    this.recent = []; this.tempo = 0; this.fever = false; // 리듬 불꽃: 최근 2초 빠르기
    this.outT = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
  }

  /** 퍽이 갈 수 있는 먼 쪽 끝 */
  get top() { return -HALF; }
  /** 시작 원 */
  face() { return { x: 0, z: 0, r: 0.05 }; }
  inFace() { const f = this.face(); return Math.hypot(this.me.x - f.x, this.me.z - f.z) < f.r - this.rMe * 0.3; }
  /** 잠깐 무적 (깜빡임) */
  get inv() { return false; }
  /** '지금까지 터치'에 더할 수 (src/comeback.js): 점수로 인정한 것만 */
  get taps() { return this.touches; }

  aim(x, z, byHand) {
    this.tx = clamp(x, -0.5 + this.rMe, 0.5 - this.rMe);
    this.tz = clamp(z, this.top + this.rMe, HALF - this.rMe);
    if (byHand) this.idle = 0;
  }
  /** 화면과 소리에 알릴 일. '+1' 같은 점수 글자는 보이는 점수로 */
  emit(type, x = 0, z = 0, text = '') {
    if (this.k > 1 && /^[+-]\d+$/.test(text)) text = text[0] + text.slice(1) * this.k;
    this.events.push({ type, x, z, text });
  }

  /** 퍽이 손을 따라감 */
  follow(dt, smooth = 25) {
    const m = this.me, px = m.x, pz = m.z, k = Math.min(1, dt * 16);
    m.x += (this.tx - m.x) * k; m.z += (this.tz - m.z) * k;
    if (dt > 0) { const a = Math.min(1, dt * smooth); m.vx += ((m.x - px) / dt - m.vx) * a; m.vz += ((m.z - pz) / dt - m.vz) * a; }
  }
  slide() {} // 준비 때도 도는 움직임 (박스, 구역이 미끄러지는 것)
  counting() {}
  start() {}

  step(dt) {
    dt = Math.min(dt, 0.05);
    this.idle += dt;
    if (this.idle > 2.5) this.pilot?.(dt); // 손을 뗐을 때: 홈 체험 상자와 시험만 넣는다
    this.follow(dt);
    this.slide(dt);
    if (this.phase === 'ready') {
      this.hold = this.inFace() ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      this.readyT += dt; if (this.readyT < this.readyWait) this.hold = 0; // 처음 판은 안내를 읽을 시간
      if (this.hold >= 2) { this.readyT = 0; this.phase = 'count'; this.t = 0; }
    } else if (this.phase === 'count') {
      const t0 = this.t;
      this.t += dt;
      this.counting(t0);
      if (Math.floor(this.t) !== Math.floor(this.t - dt)) this.emit('beep');
      if (this.t >= 3) { this.phase = 'play'; this.t = 0; this.prev = null; this.start(); this.emit('start', 0, this.top > -HALF ? this.top - 0.08 : -0.06, '시작'); }
    } else if (this.phase === 'end') {
      this.endT += dt; if (this.endT > 7) this.reset();
    } else this.play(dt);
  }

  /** 시간이 다 됐으면 끝내고 true */
  clock(dt) {
    this.t += dt;
    return this.t >= this.dur && this.finish();
  }
  finish() { this.phase = 'end'; this.endT = 0; this.emit('end'); return true; }

  /** 지난 장면과 이은 선 위에서 처음으로 ok 인 곳이 있나 (빠르게 지나쳐도 놓치지 않게) */
  sweep(ok) {
    const m = this.me, a = this.prev || m;
    let hit = false;
    for (let i = 1; i <= 6 && !hit; i++) hit = ok({ x: a.x + (m.x - a.x) * i / 6, z: a.z + (m.z - a.z) * i / 6 });
    this.prev = { x: m.x, z: m.z };
    return hit;
  }

  /** 찍기 한 번: 점수, 연속, 빠르기. late: 단계가 바뀌는 동안 봐주는 시간, keep: 이번에 이어질 시간 */
  tap(pts, x, z, late = 0, keep = this.comboGap) {
    this.touches++; this.score += pts; this.recent.push(this.t);
    this.combo = this.t <= this.comboUntil + late ? this.combo + 1 : 1; this.comboUntil = this.t + keep;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.emit('touch', x, z, '+' + pts);
    if (this.combo % 10 === 0) this.emit('combo');
  }
  /** 연속이 끊겼는지, 최근 2초 빠르기(초당) */
  rhythm(late = 0) {
    if (this.combo && this.t > this.comboUntil + late) this.combo = 0;
    this.recent = this.recent.filter((s) => this.t - s < 2);
    this.tempo = this.recent.length / 2;
  }
  /** 리듬 불꽃 켜고 끄기 */
  flame(on, off) {
    if (!this.fever && on) { this.fever = true; this.emit('fever'); }
    if (this.fever && off) this.fever = false;
  }

  /** 1분에 40, 70, 100점이면 별 1, 2, 3개 (2026-12-22: 어느 게임이나 같은 기준). 실제 기록이 게임마다 30명쯤 모이면 다시 맞춘다 */
  targets() { return STARS.map((x) => Math.ceil((x * this.dur) / 60 / this.k - 1e-6)); }
  stars() { return this.targets().filter((x) => this.score >= x).length; }
}
export const STARS = [40, 70, 100];

/** 좌우로 번갈아 찍는 구역 (좁은 왕복, 네 가지 폭) */
export class SideGame extends BaseGame {
  static w = 0.065 * LV_SIZE; static h = 0.6 * LEN; // 구역 폭, 높이
  reset() { super.reset(); this.target = 'L'; this.rearm = 0; this.flash = { L: -9, R: -9 }; }
  /** 퍽이 지금 구역의 안쪽 선을 넘었으면 그 구역 */
  crossed(dt, zx) {
    const C = SideGame, left = this.target === 'L', x = left ? -zx : zx, inner = left ? x + C.w / 2 : x - C.w / 2;
    this.outT = Math.abs(this.me.z) <= C.h / 2 ? 0 : this.outT + dt;
    const ready = this.t >= this.rearm;
    if (!this.sweep((p) => ready && (left ? p.x <= inner : p.x >= inner) && Math.abs(p.z) <= C.h / 2)) return null;
    const side = this.target;
    this.flash[side] = this.t; this.rearm = this.t + 0.12; this.target = left ? 'R' : 'L';
    return { side, x };
  }
}

/** 판 가로 10칸 중 차례대로 찍기 (좁게 넓게, 와이드 드리블). 끝 칸은 벽 쪽으로 끝까지 */
export const LANES = 10, LANE_H = 0.6 * LEN;
export const lane = (k) => ({ k, x: (k - 0.5) / LANES - 0.5, w: (1 / LANES - 0.02) * LV_SIZE, edge: k === 1 ? 'L' : k === LANES ? 'R' : null });
export class LaneGame extends BaseGame {
  static comboGap = 1.5;
  reset() { super.reset(); this.idx = 0; this.setsDone = 0; this.rearm = 0; this.hitAt = -9; this.hitK = 0; }
  get cur() { return this.seq[this.idx]; }
  get nxt() { return this.seq[(this.idx + 1) % this.seq.length]; }
  onLane(dt, z) {
    const x0 = z.edge === 'L' ? -1 : z.x - z.w / 2, x1 = z.edge === 'R' ? 1 : z.x + z.w / 2, ready = this.t >= this.rearm;
    this.outT = Math.abs(this.me.z) <= LANE_H / 2 ? 0 : this.outT + dt;
    return this.sweep((p) => ready && p.x >= x0 && p.x <= x1 && Math.abs(p.z) <= LANE_H / 2);
  }
  /** 찍었으니 다음 칸. 한 바퀴를 다 돌면 true */
  advance(z) {
    this.hitAt = this.t; this.hitK = z.k; this.rearm = this.t + 0.12;
    this.idx = (this.idx + 1) % this.seq.length;
    if (this.idx === 0) this.setsDone++;
    return this.idx === 0;
  }
}

/** 나타난 타겟으로 빨리 출발해 찍기 (반응 타겟, 신호 출발, 진짜 타겟) */
export const TARGET_R = 0.032 * LV_SIZE;
const FAST = 0.4, SLOW = 0.6, MIN_RT = 0.1;
export class ReactGame extends BaseGame {
  reset() {
    super.reset(); this.level = 0;
    this.target = null; this.times = []; this.travel = []; this.lastRt = null; this.bestPts = 0; this.fast = 0;
    this.nextId = 0;
  }
  put(x, z) { this.target = { id: this.nextId++, x, z, bornT: this.t, movedT: null, n: 0, at: null, lastD: null }; }
  /** 내 퍽에서 0.3~0.5 떨어진 자리 */
  spawnNear() {
    const m = this.me, mx = 0.5 - TARGET_R - 0.03, mz = HALF - TARGET_R - 0.03;
    let best = null, bo = 1e9;
    for (let i = 0; i < 80; i++) {
      const x = rand(-mx, mx), z = rand(-mz, mz), d = Math.hypot(x - m.x, z - m.z), off = d < 0.3 ? 0.3 - d : d > 0.5 ? d - 0.5 : 0;
      if (off < bo) { bo = off; best = { x, z }; } if (!off) break;
    }
    this.put(best.x, best.z);
  }
  /** 출발한 때(타겟 쪽으로 빠르게 다가가기 시작, 두 장면 연속)를 재고, 닿았으면 true */
  chase(dt) {
    const m = this.me, tg = this.target, d = Math.hypot(m.x - tg.x, m.z - tg.z);
    if (tg.movedT == null && dt > 0) {
      const v = tg.lastD != null ? (tg.lastD - d) / dt : 0;
      if (v > 0.4) { tg.at = tg.at ?? this.t - dt; if (++tg.n >= 2) tg.movedT = tg.at; } else { tg.n = 0; tg.at = null; }
    }
    tg.lastD = d;
  }
  reached() { const tg = this.target; return this.sweep((p) => Math.hypot(p.x - tg.x, p.z - tg.z) < TARGET_R + this.rMe * 0.4); }
  hit() {
    const tg = this.target, rt = Math.max(0, (tg.movedT ?? this.t) - tg.bornT), total = this.t - tg.bornT;
    // 12/19 회의: 0.1초보다 빠른 출발은 원래 움직이던 힘이나 미리 움직인 것. 도착 기본 1점만, 반응 기록에도 넣지 않음
    const early = rt < MIN_RT, pts = early ? 1 : Math.max(1, Math.min(10, Math.round(11 - rt * 10)));
    this.touches++; this.score += pts; this.travel.push(total - rt); this.bestPts = Math.max(this.bestPts, pts);
    if (!early) { this.times.push(rt); this.lastRt = rt; if (rt < FAST) this.fast++; }
    this.combo = rt < SLOW ? this.combo + 1 : 0; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.emit('tgt', tg.x, tg.z);
    if (this.combo && this.combo % 10 === 0) this.emit('combo');
  }
}

/** 점을 차례로 지나 한 바퀴 (8자 드리블, 세로 8자, 모양 따라가기) */
export const GATE_R = 0.028 * LV_SIZE, CONE_R = 0.045, TURN = 3; // TURN: 3바퀴마다 방향을 바꾼다 (2026-12-19 운영자)
export class GateGame extends BaseGame {
  static k = 3;
  static cones = [];
  reset() {
    super.reset();
    this.wp = 0; this.laps = 0; this.lapTimes = []; this.lapStart = 0; this.gateAt = -9; this.gateI = -1; this.lapAt = -9;
    this.touchN = 0; this.invT = -9; this.hitCone = -1; this.hitAt = -9;
  }
  get inv() { return this.phase === 'play' && this.t < this.invT; }
  gate(i, G = this.gates) { return G[(i + G.length) % G.length]; }
  play(dt) {
    if (this.clock(dt)) return;
    const gt = this.gate(this.wp), m = this.me;
    if (this.sweep((p) => Math.hypot(p.x - gt.x, p.z - gt.z) < GATE_R + this.rMe * 0.4)) this.pass(gt);
    const cones = this.constructor.cones;
    if (this.inv || !cones.length) return;
    // 콘: 두 장면 연속 닿으면 감점, 0.8초 무적
    const i = cones.findIndex((c) => Math.hypot(m.x - c.x, m.z - c.z) < CONE_R + this.rMe * 0.6);
    if (i < 0) this.touchN = 0;
    else if (++this.touchN >= 2) {
      this.touchN = 0; this.hits++; this.score = Math.max(0, this.score - 2); this.combo = 0; this.invT = this.t + 0.8; this.hitCone = i; this.hitAt = this.t;
      this.emit('cone', cones[i].x, cones[i].z, '-2');
    }
  }
  pass(gt) {
    this.touches++; this.score++; this.gateAt = this.t; this.gateI = this.wp;
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.emit('gate', gt.x, gt.z);
    this.next();
  }
  lap() {
    this.laps++; this.score += 4; this.lapAt = this.t; this.lapTimes.push(this.t - this.lapStart); this.lapStart = this.t;
    this.emit('lap');
  }
}
/** 콘 두 개를 도는 8자: 게이트 8개, 3바퀴마다 거꾸로 */
export class Figure8 extends GateGame {
  static ways = []; // [처음 방향, 거꾸로]
  reset() { super.reset(); this.wp = 1; }
  start() { this.wp = 1; this.lapStart = 0; }
  get level() { return this.phase === 'play' ? (this.wp + 7) % 8 : 0; } // 이번 바퀴에 지난 게이트 수 (점수판 점 8개)
  set level(_) {}
  get gates() { return this.constructor.ways[this.phase === 'play' ? Math.floor(this.laps / TURN) % 2 : 0]; }
  next() { this.wp = (this.wp + 1) % 8; if (this.wp === 1) this.lap(); } // 가운데 게이트를 두 번째로 지나면 한 바퀴
}
/** 가로 8자 게이트 (0~1): 왼쪽 콘 위부터 도는 길과 그 길을 거꾸로 */
export const eightWay = (dir) => {
  const [side, turn] = dir.split('-'), [first, second] = turn === 'down' ? [0.78, 0.22] : [0.22, 0.78];
  const loop = (cx, end) => [[0.5, 0.5], [cx, first], [end, 0.5], [cx, second]], l = loop(0.3, 0.1), r = loop(0.7, 0.9);
  return side === 'R' ? [...r, ...l] : [...l, ...r];
};
