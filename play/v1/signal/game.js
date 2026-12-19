const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 신호 출발 1차 완성 (12/18). 사용자 선택: G1 빈 판에서 기다리기. 실제 게임 규칙(redesign src/game.js 'signal', _signalStep)을 아케이드 판에 옮김:
// - 가운데 원(반지름 0.055, 판정 1.3배)에 퍽을 두고 정해지지 않은 시간(0.8~2초) 기다리면 바깥 여섯 자리 중 하나(퍽에서 0.2 넘게)에 신호 타겟.
// - 신호 전에 원을 나가면 기다림을 처음부터(부정 출발, 감점 없음). 신호 뒤는 반응 타겟과 같은 판정과 점수(1~10점).
// - 찍으면 다시 가운데로 돌아가 다음 신호를 기다림. 코스에서는 60초.
// 공통: 반응 타겟 1차와 같은 줄어드는 링. 시안 세 가지(기다리는 동안 보이는 것): G1 빈 판, G2 여섯 자리 미리 보기, G3 가운데 원이 방향 알림. 실제 게임 규칙(redesign src/game.js 'reaction')을 아케이드 판에 옮김:
// - 파란 타겟(가운데 흰 점)이 내 퍽에서 0.3~0.5 떨어진 무작위 자리에 나타남. 찍으면 기다림 없이 바로 다음 타겟.
// - 반응 시간 = 타겟이 나온 뒤 퍽이 타겟 쪽으로 빠르게(초당 판 폭 0.4 넘게, 두 장면 연속) 다가가기 시작할 때까지.
// - 점수 = 반응이 빠를수록 1~10점: round(11 - 반응초 x 10). 타겟 반지름 0.032(보통 난이도). 코스에서는 60초.
// 시안 세 가지: R1 점수 숫자(찍을 때 금빛 +N), R2 줄어드는 링(타겟 둘레 링이 1초 동안 줄며 남은 점수를 보여 줌, 출발하면 멈춤),
// R3 빠른 반응 불꽃(0.4초 안 반응 3번 이어지면 불꽃, 점수 2배).
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME;
export const TARGET_R = 0.032 * LV_SIZE;
export const BOX = { w: 0.1, h: 0.1 }, ZONE = { x: 0, w: 0.1, h: 0.6 };
export const HOME_R = 0.055;
export const SPOTS = [[0.15, 0.5], [0.85, 0.5], [0.25, 0.2], [0.75, 0.2], [0.25, 0.8], [0.75, 0.8]].map(([x, y]) => ({ x: x - 0.5, zk: y - 0.5 }));
let DUR = 60, APPROACH = 0.4, FAST = 0.4, SLOW = 0.6;
export const MIN_RT = 0.1;
export const reactPoints = (rt) => Math.max(1, Math.min(10, Math.round(11 - rt * 10)));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'g1'; this.idea = {}; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }
  get beat() { return true; } // 점수판 연속 막대는 늘 가득 (반응 연속은 시간으로 끊기지 않음)
  get left() { return 1; }
  get moving() { return false; }
  get inBox() { return true; }
  get feverOn() { return 0; }
  get pts() { return 1; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = DUR; this.score = 0; this.touches = 0; this.misses = 0; this.setsDone = 0; this.sets = [0, 0, 0]; this.outside = 0; this.outT = 0;
    this.items = []; this.events = []; this.level = 0; this.set = 0; this.holdOn = false;
    this.me = { x: 0, z: 0, vx: 0, vz: 0 }; this.tx = 0; this.tz = 0; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.target = null; this.prev = null; this.times = []; this.travel = []; this.lastRt = null; this.bestPts = 0;
    this.combo = 0; this.comboUntil = 0; this.bestCombo = 0; this.fastRun = 0;
    this.tempo = 0; this.fever = false; this.feverT = 0; this.feverCount = 0;
    this.v = 1; this.cap = 0; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.box = { moveAt: -9 }; this.flash = {};
    this.ap = { id: -1, goAt: 0, speed: 1, bend: 0 };
    this.wait = 'home'; this.waitT = 0; this.waitFor = rand(0.8, 2.5); this.early = 0; this.outAt = -9; this.target = null; this.homeAt = 0; this.spotI = -1;
  }
  get inv() { return false; }

  face() { return { x: 0, z: 0, r: 0.05 }; }
  aim(x, z, byHand) {
    this.tx = clamp(x, -0.5 + this.rMe, 0.5 - this.rMe);
    this.tz = clamp(z, -HALF + this.rMe, HALF - this.rMe);
    if (byHand) this.idle = 0;
  }
  emit(type, x, z, text) { this.events.push({ type, x, z, text }); }

  spot(i) { const s = SPOTS[i]; return { x: s.x, z: s.zk * LEN }; }
  spawn() {
    const m = this.me, ok = SPOTS.map((_, i) => i).filter((i) => { const p = this.spot(i); return Math.hypot(p.x - m.x, p.z - m.z) > 0.2; });
    const i = ok[Math.floor(Math.random() * ok.length)] ?? 0, p = this.spot(i);
    this.spotI = i;
    this.target = { id: (this.target?.id ?? this.round * 1000) + 1, x: p.x, z: p.z, r: TARGET_R, bornT: this.t, movedT: null, n: 0, at: null, lastD: null };
  }
  get inHome() { return Math.hypot(this.me.x, this.me.z) < HOME_R * 1.3; }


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
    const m = this.me;
    if (this.wait === 'home') {
      if (!this.inHome) { if (this.waitT > 0.2) { this.early++; this.outAt = this.t; this.emit('early', 0, 0, ''); } this.waitT = 0; this.prev = { x: m.x, z: m.z }; return; }
      this.waitT += dt;
      if (this.waitT >= this.waitFor) { this.spawn(); this.wait = 'go'; this.prev = null; this.emit('signal', this.target.x, this.target.z, ''); }
      return;
    }
    const tg = this.target;
    // 반응: 타겟 쪽으로 빠르게 다가가기 시작한 때 (두 장면 연속)
    const d = Math.hypot(m.x - tg.x, m.z - tg.z);
    if (tg.movedT == null && dt > 0) {
      const v = tg.lastD != null ? (tg.lastD - d) / dt : 0;
      if (v > APPROACH) { tg.at = tg.at ?? this.t - dt; if (++tg.n >= 2) { tg.movedT = tg.at; this.emit('go', tg.x, tg.z, ''); } }
      else { tg.n = 0; tg.at = null; }
    }
    tg.lastD = d;
    const a = this.prev || m;
    for (let i = 1; i <= 6; i++) {
      const p = { x: a.x + (m.x - a.x) * i / 6, z: a.z + (m.z - a.z) * i / 6 };
      if (Math.hypot(p.x - tg.x, p.z - tg.z) < tg.r + this.rMe * 0.4) { this.hit(); break; }
    }
    this.prev = { x: m.x, z: m.z };
    if (this.fever) this.feverT += dt;
  }

  start() { this.phase = 'play'; this.t = 0; this.prev = null; this.wait = 'home'; this.waitT = 0; this.waitFor = rand(0.8, 2.5); this.target = null; }
  get remain() { const tg = this.wait === 'go' && this.target; return tg ? reactPoints(((tg.movedT ?? this.t) - tg.bornT)) : 10; } // 지금 출발하면 받을 점수 (R2 링)

  hit() {
    const tg = this.target, rt = Math.max(0, (tg.movedT ?? this.t) - tg.bornT), total = this.t - tg.bornT;
    // 12/19 회의: 0.1초보다 빠른 출발은 원래 움직이던 힘이나 미리 움직인 것. 도착 기본 1점만(반응 보너스 없음), 반응 기록에도 넣지 않음
    const early = rt < MIN_RT;
    let pts = early ? 1 : reactPoints(rt);
    if (this.mode === 'r3') {
      this.fastRun = !early && rt < FAST ? this.fastRun + 1 : 0;
      if (!this.fever && this.fastRun >= 3) { this.fever = true; this.feverCount++; this.emit('fever', 0, 0, ''); }
      else if (this.fever && rt >= SLOW) { this.fever = false; this.emit('feverOff', 0, 0, ''); }
      if (this.fever) pts *= 2;
    }
    this.touches++; this.score += pts; if (!early) this.times.push(rt); this.travel.push(total - rt); if (!early) this.lastRt = rt; this.bestPts = Math.max(this.bestPts, pts);
    if (!early && rt < FAST) this.sets[1]++;
    this.combo = rt < SLOW ? this.combo + 1 : 0; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.emit('tgt', tg.x, tg.z, '+' + pts);
    if (this.combo && this.combo % 10 === 0) this.emit('combo', tg.x, tg.z, '');
    this.prev = null;
    this.wait = 'home'; this.waitT = 0; this.waitFor = rand(0.8, 2.5); this.homeAt = this.t;
  }

  stars() { const s = this.score; const b = [130, 160, 190]; return s >= b[2] ? 3 : s >= b[1] ? 2 : s >= b[0] ? 1 : 0; } // 시안용

  // 사람 손처럼: 타겟이 나오면 0.12~0.55초(가끔 0.8초) 뒤 출발, 손 빠르기에 한계, 살짝 휘어 감
  autopilot(dt) {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(this.tx + clamp(f.x - this.tx, -dt, dt), this.tz + clamp(f.z - this.tz, -dt, dt), false); return; }
    if (this.phase !== 'play') return;
    const a = this.ap, tg = this.target;
    if (this.wait === 'home') {
      if (this.t < (a.outUntil || 0)) { this.aim(a.outX, 0, false); return; } // 가끔 성급하게 나감 (0.3초)
      const dx = -this.tx, dz = -this.tz, d = Math.hypot(dx, dz), st = Math.min(d, 1.0 * dt);
      if (d > 0.005) this.aim(this.tx + dx / d * st, this.tz + dz / d * st, false);
      else if (this.waitT > 0.3 && Math.random() < 0.004) { a.outUntil = this.t + 0.3; a.outX = Math.random() < 0.5 ? -0.12 : 0.12; }
      return;
    }
    if (a.id !== tg.id) { a.id = tg.id; a.goAt = this.t + (Math.random() < 0.12 ? rand(0.6, 0.9) : rand(0.12, 0.5)); a.speed = rand(0.85, 1.3); a.bend = rand(-0.3, 0.3); }
    if (this.t < a.goAt) return;
    const dx = tg.x - this.tx, dz = tg.z - this.tz, d = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.02, a.speed * dt);
    const ux = dx / d, uz = dz / d, b = a.bend * Math.min(1, d / 0.3);
    this.aim(this.tx + (ux - uz * b) * st, this.tz + (uz + ux * b) * st, false);
  }
}

export const __unit = { get: () => DUR, set: (s) => { DUR = s; } };
