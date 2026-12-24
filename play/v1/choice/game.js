// 진짜 타겟: 흰 점이 있는 진짜만 찍는다. 가짜 두 개에 닿으면 3점 깎이고 가짜 자리가 바뀐다
import { ReactGame, HALF, LV, TARGET_R, rand } from '../common/rules.js';

const LOOKS = { easy: ['ring', 'edge'], normal: ['ring', 'edge', 'inkdot', 'nodot'], hard: ['inkdot', 'nodot', 'edge'] }[LV];
const PENALTY = 3;

export class Game extends ReactGame {
  reset() { super.reset(); this.decoys = []; this.wrong = 0; this.touchN = 0; this.invT = -9; this.spawn(); }
  start() { Object.assign(this.target, { bornT: 0, movedT: null, n: 0, lastD: null }); }
  get inv() { return this.phase === 'play' && this.t < this.invT; }
  spawn() { this.spawnNear(); this.spawnDecoys(); }
  spawnDecoys() {
    const m = this.me, tg = this.target, mx = 0.5 - TARGET_R - 0.03, mz = HALF - TARGET_R - 0.03, looks = [...LOOKS].sort(() => Math.random() - 0.5), out = [];
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 120; i++) {
        const x = rand(-mx, mx), z = rand(-mz, mz);
        if (Math.hypot(x - m.x, z - m.z) < 0.22 || Math.hypot(x - tg.x, z - tg.z) < 0.2 || out.some((q) => Math.hypot(x - q.x, z - q.z) < 0.16)) continue;
        out.push({ x, z, look: looks[k % looks.length], bornT: this.t }); break;
      }
    }
    this.decoys = out;
  }
  play(dt) {
    if (this.clock(dt)) return;
    this.chase(dt);
    if (!this.inv) {
      const m = this.me, dc = this.decoys.find((q) => Math.hypot(m.x - q.x, m.z - q.z) < TARGET_R + this.rMe * 0.4);
      if (!dc) this.touchN = 0;
      else if (++this.touchN >= 2) { // 두 장면 연속 닿았을 때만
        this.touchN = 0; this.wrong++; this.score = Math.max(0, this.score - PENALTY); this.combo = 0; this.invT = this.t + 0.8;
        this.emit('wrong', dc.x, dc.z, '-' + PENALTY); this.spawnDecoys();
      }
    }
    if (this.reached()) { this.hit(); this.spawn(); }
  }
}
