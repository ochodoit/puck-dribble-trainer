// 모양 따라가기: 점을 차례로 지나 모양을 그린다. 점 1점, 완성 4점. 같은 모양 3번, 다음 모양은 반대 방향 (2026-12-19 운영자)
import { GateGame, P, TURN } from '../common/rules.js';

// closed: 끝 점과 첫 점을 이어야 모양이 되는지
const SHAPES = [
  { closed: true, pts: [[0.5, 0.2], [0.75, 0.8], [0.25, 0.8]] }, // 삼각형
  { closed: false, pts: [[0.25, 0.2], [0.5, 0.8], [0.75, 0.2], [0.5, 0.8]] }, // V자
  { closed: false, pts: [[0.3, 0.2], [0.3, 0.8], [0.72, 0.8], [0.3, 0.8]] }, // L자
  { closed: false, pts: [[0.7, 0.2], [0.7, 0.8], [0.28, 0.8], [0.7, 0.8]] }, // 반대 L자
  { closed: true, pts: [[0.3, 0.22], [0.7, 0.22], [0.7, 0.78], [0.3, 0.78]] }, // 네모
].map((s) => ({ ...s, pts: s.pts.map(([x, y]) => P(x, y)) }));
// 반대 방향: 닫힌 모양은 첫 점에서 거꾸로 돌고, 열린 모양은 반대쪽 끝에서 출발
const REV = SHAPES.map((s) => ({ ...s, pts: s.closed ? [s.pts[0], ...s.pts.slice(1).reverse()] : [s.pts[2], s.pts[1], s.pts[0], s.pts[1]] }));

export class Game extends GateGame {
  reset() { super.reset(); this.shapeI = 0; this.rep = 0; }
  start() { this.wp = 0; this.lapStart = 0; }
  get level() { return this.phase === 'play' ? this.rep : 0; } // 이번 모양을 돈 횟수 (점수판 점 3개)
  set level(_) {}
  get shape() { return (Math.floor(this.laps / TURN) % 2 ? REV : SHAPES)[this.shapeI % SHAPES.length]; }
  get gates() { return this.shape.pts; }
  next() {
    if (++this.wp < this.gates.length) return;
    this.lap(); this.wp = 0;
    if (++this.rep >= TURN) { this.rep = 0; this.shapeI++; }
  }
}
