import { THREE, COL, decal } from '../common/view.js';
import { TargetView, pop } from '../common/view-parts.js';
import { TARGET_R } from '../common/rules.js';

export class Look extends TargetView {
  static ring = false;
  decor(s) {
    super.decor(s);
    // 가짜: 원, 가운데 점(색과 크기는 모양마다), 진한 테두리
    this.dc = [0, 1].map(() => {
      const g = new THREE.Group(), dot = decal(new THREE.CircleGeometry(1, 32), 0xffffff, 1, 0.0004), edge = decal(new THREE.RingGeometry(TARGET_R * 0.84, TARGET_R, 48), 0x0b1d3a, 1, 0.0006);
      g.add(decal(new THREE.CircleGeometry(TARGET_R, 48), COL.blue, 0.88), dot, edge); g.renderOrder = 1; for (const m of g.children) m.renderOrder = 0;
      g.visible = false; s.add(g); return { g, dot, edge };
    });
  }
  zones(g) {
    this.dc.forEach((D, i) => {
      const q = g.phase === 'play' ? g.decoys[i] : null; D.g.visible = !!q; if (!q) return;
      pop(this, D.g, q, g.t);
      const r = TARGET_R * (q.look === 'ring' ? 0.62 : 0.3);
      D.dot.visible = q.look !== 'nodot'; D.dot.scale.set(r, 1, r);
      D.dot.material.color.setHex(q.look === 'ring' ? 0xeef3f8 : q.look === 'inkdot' ? 0x1a1f2b : 0xffffff);
      D.edge.visible = q.look === 'edge';
    });
    this.drawTarget(g);
  }
}
