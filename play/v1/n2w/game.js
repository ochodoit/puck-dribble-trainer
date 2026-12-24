// 좁게 넓게: 10칸 가운데 진한 칸을 차례로. 좁게 세 번, 넓게 한 번. 최근 2초가 초당 1.7번을 넘으면 불꽃(2점)
import { LaneGame, LANE_H, lane } from '../common/rules.js';

export class Game extends LaneGame {
  static k = 2;
  seq = [6, 5, 6, 1, 6, 5, 6, 5, 10, 5];
  reset() { super.reset(); this.sets = [0, 0]; }
  play(dt) {
    if (this.clock(dt)) return;
    this.level = Math.min(3, 1 + Math.floor(this.t / 20));
    const z = lane(this.cur);
    if (this.onLane(dt, z)) {
      this.sets[z.edge ? 1 : 0]++;
      this.tap(this.fever ? 2 : 1, z.x, this.me.z);
      if (this.advance(z)) this.emit('set', 0, -LANE_H / 2 - 0.03, this.setsDone + '세트');
    }
    this.rhythm(); this.flame(this.tempo >= 1.7, this.tempo < 1.2);
  }
}
