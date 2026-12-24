import { View } from '../common/view.js';
import { HALF } from '../common/rules.js';
import { FAR, ZONE_TOP } from './game.js';
import { boardFar } from './board-far.js';

export class Look extends View {
  static items = ['coin', 'red'];
  board(s) { boardFar(s, ZONE_TOP); }
  item(o, m) { const r = this.game.rRed; m.visible = o.z > -HALF - FAR - 0.1 + r * 0.2 && o.z < HALF + r * 0.4; } // 판 밖은 그리지 않음
  fx({ type, x, z, text }) { if (type !== 'touch') return false; this.label(x, z - 0.035, text, 'soft', 400); this.burst(x, z, 4); this.sound('tick'); return true; }
}
