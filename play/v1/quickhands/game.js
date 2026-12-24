// 퀵 핸즈: 파란 박스 안에서 좌우로 빠르게. 방향을 바꿀 때마다 1점. 20초마다 박스가 3시, 12시, 9시로 천천히 옮겨 간다
import { BaseGame, HALF, LEN, LV_SIZE } from '../common/rules.js';

export const BOX = { w: 0.272 * (2 / 3) * 1.3 * LV_SIZE, h: 0.4 * (2 / 3) * 1.3 * LV_SIZE }; // h 는 경기장 세로 비율
const GAP = (0.25 - BOX.h / 2) * LEN; // 12시 박스가 위 벽에서 떨어진 거리
const SIDE = { x: 0.5 - GAP - BOX.w / 2, y: 1 - (GAP / LEN) - BOX.h / 2 };
const SPOTS = [[SIDE.x, SIDE.y], [0, 0.25], [-SIDE.x, SIDE.y]].map(([x, y]) => ({ x, z: -HALF + y * LEN }));
const MOVE = 3; // 다음 자리로 옮겨 가는 시간(초)
const MIN_SWING = 0.05; // 이보다 작은 방향 바꿈은 떨림이나 인식 흔들림이라 세지 않는다 (12/19)

export class Game extends BaseGame {
  static k = 2; static unit = 20; static stages = 3; static comboGap = 0.8;
  reset() {
    super.reset(); this.sets = [0, 0, 0]; this.dir = 0; this.turnX = null; this.inBox = false;
    this.box = { ...SPOTS[0], fx: SPOTS[0].x, fz: SPOTS[0].z, moveAt: -9 };
  }
  start() { this.box.moveAt = -9; }
  get moving() { return this.phase === 'play' && this.t - this.box.moveAt < MOVE + 1; } // 이동 중과 그 뒤 1초: 봐주는 시간
  slide() {
    const b = this.box, u = Math.min(1, (this.t - b.moveAt) / MOVE), e = u * u * (3 - 2 * u), to = SPOTS[this.set];
    b.x = b.fx + (to.x - b.fx) * e; b.z = b.fz + (to.z - b.fz) * e;
  }
  play(dt) {
    if (this.clock(dt)) return;
    const b = this.box, m = this.me, i = Math.min(2, Math.floor(this.t / this.unit));
    if (i !== this.set) { b.fx = b.x; b.fz = b.z; b.moveAt = this.t; this.set = i; this.level = i + 1; this.emit('move'); }
    this.inBox = Math.abs(m.x - b.x) <= BOX.w / 2 && Math.abs(m.z - b.z) <= BOX.h * LEN / 2;
    const sign = m.vx > 0.12 ? 1 : m.vx < -0.12 ? -1 : 0;
    if (sign) {
      if (this.dir && sign !== this.dir) {
        if (Math.abs(m.x - (this.turnX ?? m.x - 1)) >= MIN_SWING && this.inBox) { this.sets[i]++; this.tap(this.fever ? 2 : 1, m.x, m.z, 0, this.moving ? this.comboGap * 2 : this.comboGap); }
        this.turnX = m.x;
      }
      this.dir = sign;
    }
    this.rhythm(); this.flame(this.tempo >= 3.2, this.tempo < 2.6 || (!this.inBox && !this.moving));
  }
}
