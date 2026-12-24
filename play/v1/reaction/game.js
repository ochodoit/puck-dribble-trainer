// 반응 타겟: 파란 타겟이 나타나면 바로 출발해 찍는다. 빨리 출발할수록 큰 점수(1~10), 찍으면 바로 다음 타겟
import { ReactGame } from '../common/rules.js';

export class Game extends ReactGame {
  reset() { super.reset(); this.spawnNear(); }
  start() { Object.assign(this.target, { bornT: 0, movedT: null, n: 0, lastD: null }); }
  play(dt) {
    if (this.clock(dt)) return;
    this.chase(dt);
    if (this.reached()) { this.hit(); this.spawnNear(); }
  }
}
