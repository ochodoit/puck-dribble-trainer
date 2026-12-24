import { COL, goalRing, setProgress } from '../common/view.js';
import { TargetView } from '../common/view-parts.js';
import { HOME_R } from './game.js';

export class Look extends TargetView {
  decor(s) { super.decor(s); this.home = goalRing(HOME_R); s.add(this.home); }
  zones(g) {
    // 가운데 원(기다리는 곳): 원 밖이면 회색으로 옅게
    this.home.visible = g.phase === 'play' && g.wait === 'home';
    if (this.home.visible) {
      const inn = g.inHome, [floor, edge] = this.home.children;
      floor.material.opacity = inn ? 0.16 : 0.06; edge.material.color.setHex(inn ? COL.blue : 0xa9b6c7); setProgress(this.home, 0);
    }
    this.drawTarget(g, g.wait === 'go' ? g.target : null);
  }
  fx({ type }) { if (type === 'signal') this.sound('go'); else if (type === 'early') this.sound('bounce'); else return false; return true; }
}
