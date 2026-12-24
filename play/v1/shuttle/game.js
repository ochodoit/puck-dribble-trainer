// 좁은 왕복: 가운데 가까운 좌우 두 구역을 왼쪽부터 번갈아. 최근 2초가 초당 2.4번을 넘으면 불꽃(2점), 2번 아래면 꺼짐
import { SideGame } from '../common/rules.js';

export const ZX = 0.17; // 가운데에서 구역 가운데까지

export class Game extends SideGame {
  static k = 2; static comboGap = 1.2;
  reset() { super.reset(); this.sets = [0, 0]; this.laps = []; this.bestLap = 0; }
  play(dt) {
    if (this.clock(dt)) return;
    this.level = Math.min(3, 1 + Math.floor(this.t / 20));
    const z = this.crossed(dt, ZX);
    if (z) {
      this.sets[z.side === 'L' ? 0 : 1]++;
      this.tap(this.fever ? 2 : 1, z.x, this.me.z);
      // 왕복 시간: 같은 쪽을 다시 찍기까지 (연속일 때만)
      this.laps.push(this.t); if (this.laps.length > 3) this.laps.shift();
      if (this.laps.length === 3 && this.combo >= 3) this.bestLap = Math.min(this.bestLap || 1e9, this.laps[2] - this.laps[0]);
    }
    this.rhythm(); this.flame(this.tempo >= 2.4, this.tempo < 2);
  }
}
