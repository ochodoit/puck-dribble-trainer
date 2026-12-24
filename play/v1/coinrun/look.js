import { THREE, COL, View, decal, radial } from '../common/view.js';

export class Look extends View {
  static items = ['coin', 'red'];
  /** 둘로 갈라지기 전 0.65초: 빨간 빛이 깜빡임 */
  item(o, m, now) {
    if (o.splitting && !m.warn) {
      this.warnTex ||= radial([[0, 'rgba(255,90,90,0.95)'], [0.35, 'rgba(212,38,46,0.55)'], [1, 'rgba(212,38,46,0)']]);
      m.warn = decal(new THREE.PlaneGeometry(1, 1), COL.white, 1, 0.004); m.warn.material.map = this.warnTex; m.warn.material.depthTest = false;
      m.warn.scale.setScalar(this.game.rRed * 6); m.add(m.warn);
    }
    if (!m.warn) return;
    m.warn.visible = !!o.splitting; m.warn.material.opacity = 0.55 + 0.45 * Math.sin(now / 55);
  }
  fx({ type, x, z, text }, now) {
    const ring = (color, ms, size, sound) => { this.ringAt(x, z, color, ms, now, size); this.sound(sound); return true; };
    if (type === 'knock') return text ? ring(0xffffff, 320, 1.1, 'clack') : ring(0xffffff, 220, 0.7, 'clack');
    if (type === 'split') return ring(COL.red, 320, 1.2, 'split');
    if (type === 'ting') return ring(COL.yellow, 200, 0.6, 'ting');
    if (type === 'clack') return ring(0xffffff, 200, 0.7, 'clack');
    if (type === 'bounce') return ring(0x8fbaf0, 220, 0.55, 'bounce');
    return false;
  }
}
