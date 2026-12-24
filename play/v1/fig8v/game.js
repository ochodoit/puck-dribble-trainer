// 세로 8자: 가로 8자를 돌려 콘을 위아래에, 폭은 55%로 좁게. 규칙은 8자 드리블과 같다
import { Figure8, P, eightWay } from '../common/rules.js';

export class Game extends Figure8 {
  static k = 2;
  static cones = [P(0.5, 0.3), P(0.5, 0.7)];
  static ways = ['L-up', 'R-down'].map((d) => eightWay(d).map(([x, y]) => P(0.5 + (y - 0.5) * 0.55, x)));
}
