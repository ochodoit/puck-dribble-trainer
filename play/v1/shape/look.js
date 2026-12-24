import { THREE, COL, decal } from '../common/view.js';
import { GateView } from '../common/view-parts.js';

const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 1e-6;

export class Look extends GateView {
  static n = 4; static idle = 0.16;
  decor(s, game) {
    super.decor(s, game);
    // 갈 방향 세모 (2026-12-19 운영자: 점선 대신). 뾰족한 쪽이 +x
    this.tris = Array.from({ length: 120 }, () => { const m = decal(new THREE.CircleGeometry(0.0078, 3), COL.blue, 0, 0.0013); m.visible = false; s.add(m); return m; });
  }
  zones(g) {
    super.zones(g);
    let n = 0;
    if (g.phase !== 'end') {
      // 모든 변에 세모. 지금 가는 변은 진하게, 나머지는 옅게. 같은 변을 되돌아오는 모양(V자, L자)은 먼저 갈 방향만
      const drawn = [];
      for (let j = 0; j < g.gates.length; j++) {
        const p = g.gate(g.wp + j - 1), q = g.gate(g.wp + j), on = j === 0;
        if (same(p, q) || drawn.some(([a, b]) => same(p, b) && same(q, a))) continue;
        drawn.push([p, q]);
        const cnt = Math.max(2, Math.round(Math.hypot(q.x - p.x, q.z - p.z) / 0.034)), ang = Math.atan2(-(q.z - p.z), q.x - p.x);
        for (let i = 1; i < cnt && n < this.tris.length; i++) {
          const u = i / cnt, m = this.tris[n++];
          m.visible = true; m.position.set(p.x + (q.x - p.x) * u, 0.0013, p.z + (q.z - p.z) * u); m.rotation.y = ang; m.material.opacity = on ? 0.7 : 0.26;
        }
      }
    }
    for (; n < this.tris.length; n++) this.tris[n].visible = false;
  }
}
