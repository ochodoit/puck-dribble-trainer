// 8자 드리블: 빨간 콘 두 개를 8자로 돈다. 게이트 1점, 한 바퀴 4점, 콘에 닿으면 2점 깎임. 왼손, 오른손 슛 모두 고르게 3바퀴마다 거꾸로
import { Figure8, P, eightWay } from '../common/rules.js';

export class Game extends Figure8 {
  static cones = [P(0.3, 0.5), P(0.7, 0.5)];
  static ways = ['L-up', 'R-down'].map((d) => eightWay(d).map(([x, y]) => P(x, y)));
}
