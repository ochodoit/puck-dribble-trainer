// 와이드 드리블: 20초 훈련 3개. 1 좌우 끝, 2 양 끝 짧은 터치, 3 양 끝과 가운데. 훈련 사이에는 가운데 원에 1.5초(시계 멈춤)
import { LaneGame, LV_SIZE, LANES, lane } from '../common/rules.js';

const END = { x: 0.5 - 0.1375, w: 0.065 * LV_SIZE };
// 칸 모양 목록(그리기와 판정에 같이 씀). 'L', 'R' 은 훈련 1의 끝 구역
export const SPECS = [...Array.from({ length: LANES }, (_, i) => lane(i + 1)), { k: 'L', x: -END.x, w: END.w, edge: 'L' }, { k: 'R', x: END.x, w: END.w, edge: 'R' }];
const DRILLS = [['L', 'R'], [1, 2, 1, 10, 9, 10], [1, 2, 1, 6, 5, 10, 9, 10, 5, 6]];
const FEVER_ON = [1.4, 1.7, 1.7], GRACE = 1.2; // 훈련이 바뀐 뒤 봐주는 시간

export class Game extends LaneGame {
  static k = 3; static unit = 20; static stages = 3;
  reset() { super.reset(); this.sets = [0, 0, 0]; this.holdOn = false; this.holdT = 0; this.changeAt = -9; }
  get seq() { return DRILLS[this.set]; }
  play(dt) {
    if (this.holdOn) { // 가운데 원에서 숨 고르기: 시계, 연속, 불꽃도 멈춤
      this.holdT = this.inFace() ? this.holdT + dt : Math.max(0, this.holdT - dt * 2);
      this.comboUntil += dt; this.recent = this.recent.map((s) => s + dt);
      if (this.holdT >= 1.5) { this.holdOn = false; this.changeAt = this.t; this.prev = null; this.emit('move'); }
      return;
    }
    if (this.clock(dt)) return;
    const d = Math.min(2, Math.floor(this.t / this.unit));
    if (d !== this.set) { this.set = d; this.level = d + 1; this.idx = 0; this.prev = null; this.changeAt = this.t; this.holdOn = true; this.holdT = 0; this.emit('move'); return; }
    const z = SPECS.find((q) => q.k === this.cur), late = this.t - this.changeAt < GRACE ? GRACE : 0;
    if (this.onLane(dt, z)) { this.sets[d]++; this.tap(this.fever ? 2 : 1, z.x, this.me.z, late); this.advance(z); }
    this.rhythm(late); this.flame(this.tempo >= FEVER_ON[d], this.tempo < FEVER_ON[d] - 0.5 && !late);
  }
}
