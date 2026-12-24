import { LaneView } from '../common/view-parts.js';
import { LANES, lane } from '../common/rules.js';

export class Look extends LaneView {
  lanes() { return Array.from({ length: LANES }, (_, i) => lane(i + 1)); }
  fx({ type, x, z, text }) { if (type !== 'set') return false; this.label(x, z, text, 'gold', 900); this.sound('up'); return true; }
}
