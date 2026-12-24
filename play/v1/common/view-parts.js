// 여러 게임이 같이 쓰는 판 위 그림: 좌우 구역, 칸, 타겟, 콘과 게이트
import { THREE, COL, View, decal, rr } from './view.js';
import { CONE_R, GATE_R, LANE_H, SideGame, TARGET_R } from './rules.js';

/** 흰빛 번쩍: at 부터 ms 동안 max 에서 0 으로 */
const flash = (t, at, sec, max) => { const a = (t - at) / sec; return a >= 0 && a < 1 ? max * (1 - a) : 0; };

/** 바닥 구역 하나: 테두리 없는 옅은 바닥과, 찍었을 때 번쩍이는 흰빛 */
function zone(s, x, w, h, opacity) {
  const geo = () => new THREE.ShapeGeometry(rr(new THREE.Shape(), w, h, 0.016), 16);
  const fill = decal(geo(), COL.blue, opacity, 0.0015), glow = decal(geo(), 0xffffff, 0, 0.002);
  fill.position.x = glow.position.x = x; s.add(fill, glow);
  return { fill, glow };
}

/** 좌우 두 구역: 지금 목표는 진한 파랑, 다른 쪽은 아주 옅게 */
export class SideView extends View {
  decor(s) { this.zn = {}; for (const side of ['L', 'R']) this.zn[side] = zone(s, 0, SideGame.w, SideGame.h, 0.1); }
  zones(g) {
    const play = g.phase === 'play', x = this.zoneX(g);
    for (const side of ['L', 'R']) {
      const q = this.zn[side], on = play ? g.target === side : side === 'L';
      q.fill.position.x = q.glow.position.x = side === 'L' ? -x : x;
      q.fill.material.opacity = g.phase !== 'end' && on ? 0.3 : 0.08;
      q.glow.material.opacity = play ? flash(g.t, g.flash[side], 0.3, 0.75) : 0;
    }
  }
}

/** 가로 칸들: 지금 찍을 칸(진한 파랑)과 다음 칸(아주 옅게)만 */
export class LaneView extends View {
  lanes() { return []; }
  decor(s) { this.zn = this.lanes().map(({ k, x, w }) => ({ k, ...zone(s, x, w, LANE_H, 0) })); }
  zones(g) {
    const play = g.phase === 'play', wait = g.phase === 'ready' || g.phase === 'count';
    for (const q of this.zn) {
      const cur = (play || wait) && q.k === g.cur, nxt = play && !cur && q.k === g.nxt;
      q.fill.material.opacity = cur ? (wait ? 0.1 : g.holdOn ? 0.07 : 0.32) : nxt && !g.holdOn ? 0.07 : 0;
      q.glow.material.opacity = play && q.k === g.hitK ? flash(g.t, g.hitAt, 0.3, 0.75) : 0;
    }
  }
}

/** 파란 타겟: 원, 흰 점. ring 이면 늦을수록 줄어드는 바깥 고리까지 */
export class TargetView extends View {
  static ring = true;
  decor(s) { this.tg = target(s); }
  zones(g) { this.drawTarget(g); }
  drawTarget(g, t = g.target) {
    const T = this.tg, on = g.phase === 'play' && !!t;
    T.g.visible = on; T.ring.visible = false;
    if (!on) return;
    pop(this, T.g, t, g.t);
    if (!this.constructor.ring) return;
    const k = Math.max(0, 1 - ((t.movedT ?? g.t) - t.bornT)), fade = t.movedT == null ? 1 : Math.max(0, 1 - (g.t - t.movedT) / 0.25);
    T.ring.visible = fade > 0;
    const r = TARGET_R * (1 + 1.3 * k); this.put(T.ring, t.x, t.z); T.ring.position.y = 0.0015; T.ring.scale.set(r, 1, r); T.ring.material.opacity = (0.25 + 0.4 * k) * fade;
  }
}
/** 나타날 때 0.12초 동안 커지며 */
export function pop(view, m, t, now) {
  const a = Math.min(1, (now - t.bornT) / 0.12), sc = 0.4 + 0.6 * a * (2 - a);
  view.put(m, t.x, t.z); m.position.y = 0.0016; m.scale.set(sc, 1, sc);
}
function target(s) {
  const g = new THREE.Group(), disc = decal(new THREE.CircleGeometry(TARGET_R, 48), COL.blue, 0.88), dot = decal(new THREE.CircleGeometry(TARGET_R * 0.3, 32), 0xffffff, 1, 0.0004);
  g.add(disc, dot); g.renderOrder = 1; disc.renderOrder = dot.renderOrder = 0;
  const ring = decal(new THREE.RingGeometry(0.88, 1, 64), COL.blue, 0.55);
  g.visible = ring.visible = false; s.add(g, ring);
  return { g, ring };
}

/** 콘을 돌며 점 지나기: 다음 게이트만 진하게 */
export class GateView extends View {
  static n = 8;
  static idle = 0; // 지금 갈 차례가 아닌 점의 진하기
  decor(s, game) {
    this.gates = Array.from({ length: this.constructor.n }, () => { const m = decal(new THREE.CircleGeometry(GATE_R, 40), COL.blue, 0); s.add(m); return m; });
    // 위에서 본 콘(작전판 그림처럼 납작하게): 닿는 범위 옅은 원, 빨간 몸, 흰 띠
    this.cones = game.constructor.cones.map((c) => {
      const g = new THREE.Group(), r = CONE_R, body = decal(new THREE.CircleGeometry(r * 0.7, 48), COL.red, 0.95, 0.0018);
      g.add(decal(new THREE.CircleGeometry(r, 48), COL.red, 0.1, 0.001), body, decal(new THREE.RingGeometry(r * 0.34, r * 0.48, 48), 0xffffff, 1, 0.0022));
      g.renderOrder = 1; for (const m of g.children) m.renderOrder = 0;
      this.put(g, c.x, c.z); s.add(g); return body;
    });
  }
  zones(g) {
    const play = g.phase === 'play', n = g.gates.length, nx = g.wp % n, at = g.gate(nx);
    this.gates.forEach((m, i) => {
      m.visible = i < n && g.phase !== 'end';
      if (!m.visible) return;
      const p = g.gate(i); this.put(m, p.x, p.z); m.position.y = 0.0016;
      // 같은 자리에 두 번 오는 점(V자, L자의 끝, 8자 가운데)은 지금 갈 차례인 것만 진하게
      const same = i !== nx && Math.hypot(p.x - at.x, p.z - at.z) < 1e-6;
      m.material.opacity = i === nx ? 0.85 : same ? 0 : this.constructor.idle;
      if (play && i === g.gateI && g.t - g.lapAt > 0.01) m.material.opacity = Math.max(m.material.opacity, flash(g.t, g.gateAt, 0.25, 0.6));
    });
    this.cones.forEach((body, i) => body.material.color.setHex(play && g.hitCone === i && g.t - g.hitAt < 0.4 ? 0x7a0f14 : COL.red));
  }
}
