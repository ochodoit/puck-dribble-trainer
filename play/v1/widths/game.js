// 네 가지 폭: 좌우 구역을 번갈아 찍는다. 15초마다 구역이 바깥으로 넓어진다(2초에 걸쳐 미끄러짐)
import { SideGame } from '../common/rules.js';

const ZX = [0.36, 0.28, 0.2, 0.1375].map((x) => 0.5 - x);
const FEVER = [2.3, 1.8, 1.4, 1.2]; // 단계별 불꽃 켜짐 (초당 찍기). 꺼짐은 0.5 낮게
const GLIDE = 2;

export class Game extends SideGame {
  static k = 3; static unit = 15; static stages = 4; static comboGap = 1.4;
  reset() { super.reset(); this.sets = [0, 0, 0, 0]; this.zx = this.zFrom = ZX[0]; this.moveAt = -9; }
  start() { this.moveAt = -9; }
  get moving() { return this.t - this.moveAt < GLIDE + 1; }
  slide() {
    const u = Math.min(1, (this.t - this.moveAt) / GLIDE), e = u * u * (3 - 2 * u);
    this.zx = this.zFrom + (ZX[this.set] - this.zFrom) * e;
  }
  play(dt) {
    if (this.clock(dt)) return;
    const i = Math.min(3, Math.floor(this.t / this.unit));
    if (i !== this.set) { this.zFrom = this.zx; this.moveAt = this.t; this.set = i; this.level = i + 1; this.emit('move'); }
    const z = this.crossed(dt, this.zx);
    if (z) { this.sets[i]++; this.tap(this.fever ? 2 : 1, z.x, this.me.z, 0, this.moving ? this.comboGap * 1.5 : this.comboGap); }
    this.rhythm(); this.flame(this.tempo >= FEVER[i], this.tempo < FEVER[i] - 0.5 && !this.moving);
  }
}
