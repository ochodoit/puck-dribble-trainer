import { LaneView } from '../common/view-parts.js';
import { SPECS } from './game.js';

export class Look extends LaneView {
  lanes() { return SPECS; }
}
