import { THREE, COL, View, decal, rr } from '../common/view.js';
import { LEN } from '../common/rules.js';
import { BOX } from './game.js';

export class Look extends View {
  decor(s) { this.box = decal(new THREE.ShapeGeometry(rr(new THREE.Shape(), BOX.w, BOX.h * LEN, 0.022), 16), COL.blue, 0.2, 0.0015); s.add(this.box); }
  zones(g, now) {
    this.box.position.x = g.box.x; this.box.position.z = g.box.z;
    // 밖에 있으면 박스가 숨 쉬듯 진해졌다 옅어짐
    this.box.material.opacity = g.phase === 'play' && !g.inBox && !g.moving ? 0.2 + 0.14 * (0.5 + 0.5 * Math.sin(now / 80)) : 0.2;
  }
  fx({ type, x, z }, now) { if (type !== 'touch') return false; this.ringAt(x, z, 0xffffff, 170, now, 0.5); this.sound('tick'); return true; }
}
