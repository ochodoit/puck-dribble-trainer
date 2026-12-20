const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 아케이드 규칙만 담은 시안용 게임 (실제 src/arcade.js 의 규칙을 줄여 옮김)
// 좌표: 실제 게임처럼 판 가로 = 1 (x -0.5..0.5), 세로 = 16:9 화면 높이 0.5625 (z 먼 쪽 -..내 쪽 +).
// 아래 30%가 플레이 영역. 크기와 속도는 실제 아케이드 보통 난이도 값 (src/arcade.js).
export const LEN = 0.5625, HALF = LEN / 2;
export const ZONE_TOP = HALF - LEN * 0.3;
// 퍽 크기 통일 (12/18): 내 퍽, 빨간 퍽, 코인 모두 화면에서 반지름 0.014 (x 퍽 크기 1.3배). 모든 게임 같음.
export const R_ME = 0.01125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME; // 내 퍽은 판정 0.01125, 보이는 크기는 빨간 퍽과 같게
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'mix'; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }

  reset(again) {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = 45; this.score = 0; this.coins = 0; this.hits = 0; this.touches = 0;
    this.items = []; this.events = []; this.next = 0.5; this.level = 1; this.streak = 0;
    this.me = { x: 0.2, z: HALF - 0.04 }; this.tx = this.me.x; this.tz = this.me.z;
    this.hitUntil = -1; this.dir = 0; this.from = this.me.x; this.idle = 9;
    this.v = 0.26 * LV_SPEED; this.vWant = 0.26 * LV_SPEED; this.coinP = 0.3; this.gap = 0.42; this.upAt = -9; this.upText = ''; this.upSub = '';
  }

  face() { return { x: 0, z: ZONE_TOP + (HALF - ZONE_TOP) * 0.5, r: 0.045 }; }

  aim(x, z, byHand) {
    this.tx = clamp(x, -0.5 + this.rMe, 0.5 - this.rMe);
    this.tz = clamp(z, ZONE_TOP + this.rMe, HALF - this.rMe);
    if (byHand) this.idle = 0;
  }

  emit(type, x, z, text) { this.events.push({ type, x, z, text }); }

  step(dt) {
    dt = Math.min(dt, 0.05);
    this.idle += dt;
    if (this.idle > 2.5) this.autopilot();
    const k = Math.min(1, dt * 16);
    const px = this.me.x;
    this.me.x += (this.tx - this.me.x) * k;
    this.me.z += (this.tz - this.me.z) * k;
    this.me.vx = (this.me.x - px) / Math.max(dt, 1e-3);

    if (this.phase === 'ready') {
      const f = this.face();
      const inside = Math.hypot(this.me.x - f.x, this.me.z - f.z) < f.r - this.rMe * 0.3;
      this.hold = inside ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      this.readyT = (this.readyT || 0) + dt; if (this.readyT < (this.readyWait || 0)) this.hold = 0; // 처음 판은 안내를 읽을 시간
      if (this.hold >= 2) { this.readyT = 0; this.phase = 'count'; this.t = 0; }
      return;
    }
    if (this.phase === 'count') {
      if (this.camBusy) return; // 카메라가 다 내려온 뒤에 카운트다운
      this.t += dt;
      if (Math.floor(this.t) !== Math.floor(this.t - dt)) this.emit('beep', 0, 0, ''); if (this.t >= 3) { this.phase = 'play'; this.t = 0; this.emit('start', 0, ZONE_TOP - 0.08, '시작'); if (this.far0 != null && this.far > this.far0) this.fillRail(this.far0); }
      return;
    }
    if (this.phase === 'end') {
      this.endT += dt;
      if (this.endT > 7) this.reset(true);
      return;
    }

    this.t += dt;
    const lv = 1 + Math.floor(this.t / 15); if (lv !== this.level && this.t < this.dur) { this.level = lv; this.levelUp(lv); } // 끝나는 순간에는 올리지 않음
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.items.length = 0; this.emit('end', 0, 0, ''); return; }

    // 좌우 터치: 방향을 바꿀 때 직전 바꾼 곳에서 판 폭 8% 이상 움직였으면 +1
    const d = Math.sign(this.me.vx);
    if (Math.abs(this.me.vx) > 0.05 && d !== 0 && d !== this.dir) {
      if (this.dir !== 0 && Math.abs(this.me.x - this.from) > 0.08) {
        this.touches++; this.score += 1; this.emit('touch', this.me.x, this.me.z, '+1');
      }
      this.dir = d; this.from = this.me.x;
    }

    // 난이도 UP 뒤 0.5초 기다렸다가 0.6초에 걸쳐 빨라짐 (알림을 먼저 보게)
    if (this.t - this.upAt > 0.5) this.v += (this.vWant - this.v) * Math.min(1, dt / 0.25);
    const speed = this.v;
    this.next -= dt;
    if (this.next <= 0) { this.spawn(); this.next = this.gap * rand(0.8, 1.2); }

    for (const o of this.items) {
      o.z += speed * dt;
      if (o.gone) continue;
      const r = o.kind === 'coin' ? this.rCoin : this.rRed;
      if (Math.hypot(o.x - this.me.x, o.z - this.me.z) < r + this.rMe) {
        if (o.kind === 'coin') {
          o.gone = true; this.coins++; this.score += 10; this.emit('coin', o.x, o.z, '+10'); this.streak++; if (this.streak % 5 === 0) this.emit('combo', o.x, o.z, this.streak + '연속');
        } else if (this.t > this.hitUntil) {
          this.hitUntil = this.t + 1.5; this.hits++; this.score = Math.max(0, this.score - 3);
          this.emit('hit', this.me.x, this.me.z, '-3'); this.streak = 0;
        }
      }
    }
    this.items = this.items.filter((o) => o.z < HALF + 0.05 && !(o.gone && o.goneT > 0.4));
    for (const o of this.items) if (o.gone) o.goneT = (o.goneT || 0) + dt;
  }

  // 단계가 오를 때: 속도 UP, X 퍽 UP, 또는 번갈아
  levelUp(lv) {
    const kind = this.mode === 'mix' ? (lv === 2 ? 'speed' : 'red') : this.mode;
    if (kind === 'speed') {
      this.vWant = +(this.vWant * 1.15).toFixed(4);
      this.upText = '속도 UP'; this.upSub = '퍽이 더 빨리 옵니다';
    } else {
      this.coinP = Math.max(0.12, this.coinP - 0.08); this.gap = Math.max(0.24, this.gap - 0.07);
      this.upText = 'X 퍽 UP'; this.upSub = '빨간 퍽이 더 많이 옵니다';
    }
    this.upAt = this.t; this.emit('up', 0, 0, this.upText);
  }

  // 별: 시안용 기준 (45초 판). 실제 기준은 게임별 기록으로 정한다.
  stars() { return this.score >= 160 ? 3 : this.score >= 100 ? 2 : this.score >= 50 ? 1 : 0; }

  /** 레일이 길어졌을 때 (세로 화면): 늘어난 구간에 그동안 나왔을 퍽을 미리 놓는다. 줄어들면 너무 먼 퍽은 뺀다 */
  fillRail(oldFar) {
    if (this.phase !== 'play' && this.phase !== 'count') return;
    if (this.far < oldFar) { this.items = this.items.filter((o) => o.z > -HALF - 0.03 - this.far); return; }
    if (this.phase !== 'play') return; // 카운트다운 중이면 시작할 때 채운다
    const T = (this.far - oldFar) / Math.max(0.05, this.v);
    for (let a = this.gap * Math.random(); a < T; a += this.gap * rand(0.8, 1.2)) { this.spawn(); this.items[this.items.length - 1].z += this.v * a; }
  }

  spawn() {
    const coin = Math.random() < this.coinP;
    let x = rand(-0.46, 0.46);
    if (!coin && Math.random() < 0.35) x = clamp(this.me.x + rand(-0.04, 0.04), -0.46, 0.46);
    for (const o of this.items) if (o.z < -HALF - this.far + 0.05 && Math.abs(o.x - x) < 0.045) x = clamp(x + 0.06 * Math.sign(x - o.x || 1), -0.46, 0.46);
    this.items.push({ kind: coin ? 'coin' : 'red', x, z: -HALF - 0.03 - this.far, spin: rand(0, 6.28) });
  }

  // 손을 떼고 있으면 저절로 피하고 줍는다 (시안이 늘 움직이게)
  autopilot() {
    if (this.phase === 'ready' || this.phase === 'count') {
      const f = this.face(); this.aim(f.x, f.z, false); return;
    }
    let best = this.tx, bestS = -1e9;
    for (let i = 0; i <= 20; i++) {
      const x = -0.46 + (0.92 * i) / 20;
      let s = -Math.abs(x - this.me.x) * 0.8;
      for (const o of this.items) {
        if (o.gone || o.z > this.me.z + 0.03 || o.z < this.me.z - 0.3) continue;
        const near = Math.max(0, 1 - Math.abs(o.x - x) / 0.045);
        const soon = 1 - (this.me.z - o.z) / 0.3;
        s += (o.kind === 'coin' ? 1.2 : -3) * near * (0.4 + soon);
      }
      if (s > bestS) { bestS = s; best = x; }
    }
    this.aim(best, HALF - 0.04, false);
  }
}
