// 신호 출발: 가운데 원에서 기다리다 신호가 뜨면 빠르게 찍고 돌아온다. 신호는 0.8~2.5초 뒤, 여섯 자리 가운데 하나
import { ReactGame, P, rand } from '../common/rules.js';

export const HOME_R = 0.055;
const SPOTS = [P(0.15, 0.5), P(0.85, 0.5), P(0.25, 0.2), P(0.75, 0.2), P(0.25, 0.8), P(0.75, 0.8)];

export class Game extends ReactGame {
  static k = 3;
  reset() { super.reset(); this.early = 0; this.goHome(); }
  start() { this.goHome(); this.target = null; }
  goHome() { this.wait = 'home'; this.waitT = 0; this.waitFor = rand(0.8, 2.5); }
  get inHome() { return Math.hypot(this.me.x, this.me.z) < HOME_R * 1.3; }

  play(dt) {
    if (this.clock(dt)) return;
    if (this.wait === 'home') {
      if (!this.inHome) { if (this.waitT > 0.2) { this.early++; this.emit('early'); } this.waitT = 0; this.prev = { x: this.me.x, z: this.me.z }; return; } // 신호 전에 나가면 다시 기다린다
      this.waitT += dt;
      if (this.waitT < this.waitFor) return;
      const ok = SPOTS.filter((p) => Math.hypot(p.x - this.me.x, p.z - this.me.z) > 0.2), p = ok[Math.floor(Math.random() * ok.length)] || SPOTS[0];
      this.put(p.x, p.z); this.wait = 'go'; this.prev = null; this.emit('signal');
      return;
    }
    this.chase(dt);
    if (this.reached()) { this.hit(); this.goHome(); }
  }
}
