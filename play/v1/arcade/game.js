// 아케이드: 먼 쪽에서 내려오는 코인은 줍고(+10) 빨간 퍽은 피한다(-3). 좌우로 칠 때마다 +1. 아래 30%가 움직이는 자리
import { BaseGame, HALF, LEN, LV_SPEED, clamp, rand } from '../common/rules.js';

export const ZONE_TOP = HALF - LEN * 0.3;
export const FAR = 0.48; // 판 위끝 너머로 이어진 얼음 길이

export class Game extends BaseGame {
  static r = 0.01125; static unit = 45;
  get top() { return ZONE_TOP; }
  face() { return { x: 0, z: ZONE_TOP + (HALF - ZONE_TOP) * 0.5, r: 0.045 }; }
  reset() {
    super.reset(); this.coins = 0; this.streak = 0; this.next = 0.5; this.hitUntil = -1;
    this.me.x = this.tx = this.from = 0.2; this.me.z = this.tz = HALF - 0.04; this.dir = 0;
    this.v = this.vWant = 0.26 * LV_SPEED; this.coinP = 0.3; this.gap = 0.42;
  }
  follow(dt) {
    const m = this.me, k = Math.min(1, dt * 16), px = m.x;
    m.x += (this.tx - m.x) * k; m.z += (this.tz - m.z) * k; m.vx = (m.x - px) / Math.max(dt, 1e-3);
  }

  play(dt) {
    if (this.clock(dt)) { this.items.length = 0; return; }
    const lv = 1 + Math.floor(this.t / 15), m = this.me; if (lv !== this.level) { this.level = lv; this.levelUp(lv); }
    // 좌우 터치: 방향을 바꿀 때 직전 바꾼 곳에서 판 폭 8% 이상 움직였으면 +1
    const d = Math.sign(m.vx);
    if (Math.abs(m.vx) > 0.05 && d !== this.dir) {
      if (this.dir !== 0 && Math.abs(m.x - this.from) > 0.08) { this.touches++; this.score += 1; this.emit('touch', m.x, m.z, '+1'); }
      this.dir = d; this.from = m.x;
    }
    // 난이도 UP 뒤 0.5초 기다렸다가 0.6초에 걸쳐 빨라짐 (알림을 먼저 보게)
    if (this.t - this.upAt > 0.5) this.v += (this.vWant - this.v) * Math.min(1, dt / 0.25);
    this.next -= dt;
    if (this.next <= 0) { this.spawn(); this.next = this.gap * rand(0.8, 1.2); }

    for (const o of this.items) {
      o.z += this.v * dt;
      if (o.gone || Math.hypot(o.x - m.x, o.z - m.z) >= this.rRed + this.rMe) continue;
      if (o.kind === 'coin') {
        o.gone = true; this.coins++; this.score += 10; this.emit('coin', o.x, o.z, '+10');
        this.bestCombo = Math.max(this.bestCombo, ++this.streak);
        if (this.streak % 5 === 0) this.emit('combo');
      } else if (this.t > this.hitUntil) {
        this.hitUntil = this.t + 1.5; this.hits++; this.score = Math.max(0, this.score - 3); this.streak = 0;
        this.emit('hit', m.x, m.z, '-3');
      }
    }
    this.items = this.items.filter((o) => o.z < HALF + 0.05 && !(o.gone && o.goneT > 0.4));
    for (const o of this.items) if (o.gone) o.goneT = (o.goneT || 0) + dt;
  }

  // 단계가 오를 때: 두 번째는 속도, 그 뒤로는 빨간 퍽
  levelUp(lv) {
    if (lv === 2) { this.vWant = +(this.vWant * 1.15).toFixed(4); this.upText = '속도 UP'; this.upSub = '퍽이 더 빨리 옵니다'; }
    else { this.coinP = Math.max(0.12, this.coinP - 0.08); this.gap = Math.max(0.24, this.gap - 0.07); this.upText = 'X 퍽 UP'; this.upSub = '빨간 퍽이 더 많이 옵니다'; }
    this.upAt = this.t; this.emit('up');
  }

  spawn() {
    const coin = Math.random() < this.coinP;
    let x = rand(-0.46, 0.46);
    if (!coin && Math.random() < 0.35) x = clamp(this.me.x + rand(-0.04, 0.04), -0.46, 0.46);
    for (const o of this.items) if (o.z < -HALF - FAR + 0.05 && Math.abs(o.x - x) < 0.045) x = clamp(x + 0.06 * Math.sign(x - o.x || 1), -0.46, 0.46);
    this.items.push({ kind: coin ? 'coin' : 'red', x, z: -HALF - 0.03 - FAR });
  }
}
