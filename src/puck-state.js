// 퍽이 지금 어떤 상태인지 여섯 가지로 판단한다 (2026-12-18, second-eye.js 가 마지막에 부른다).
//   visible    보임: 퍽을 직접 보고 있다. 득점과 감점 판정에 쓴다
//   blade      날 밑: 날 바로 옆이나 밑에서 사라졌다 (퍽을 가진 채 가려졌을 가능성이 크다)
//   hidden     다른 것에 가림: 판 안쪽에서 날과 떨어져 사라졌다 (자루, 발 등)
//   outside    판 밖: 판 끝 가까이에서, 또는 끝을 향해 움직이다 사라졌다
//   searching  찾는 중: 가린 채로 너무 오래 지났거나 사라진 까닭을 모른다
//   reacquire  다시 찾음: 안 보이던 퍽을 다시 본 것 같지만 아직 검증 중이다
// 안 보이던 동안 새로 본 자리는 '다시 나타날 만한 곳'(사라진 자리, 퍽이 가던 길, 날 둘레, 판 끝)이면 2장, 아니면 4장 이어서 봐야 받는다.
// 그래서 가려진 동안 엉뚱한 물체를 퍽이라고 하거나 '확실'로 판정하지 않는다. 좌표는 처리 px, 거리는 퍽 반지름 R 로 잰다
const K = {
  jump: 6, jumpV: 1.5,      // 보이는 동안 다음 자리가 (jump R + 속도 × 시간 × jumpV) 넘게 튀면 퍽이 사라지고 다른 것을 본 것으로 친다
  blade: 2.5,                 // 날(테이프) 선분에서 이 거리(R) 안에서 사라지면 날 밑
  edge: 0.06, edgeAhead: 0.12, // 판 끝 폭(바닥 좌표), 사라지기 직전 속도로 이만큼(초) 뒤 판 밖이면 밖으로 나간 것
  near: 4, nearBlade: 3,    // 다시 나타날 만한 곳: 사라진 자리에서 (near R + 가던 속도 × 지난 시간), 날 선분에서 nearBlade R
  needNear: 1, needFar: 3,    // 다시 받는 데 이어서 봐야 하는 장 수
  hold: 2.5,                  // 다시 찾는 중 다음 장이 이만큼(R + 움직임) 안에 이어져야 같은 후보
  hiddenMs: 600, bladeMs: 1500, bladeGoneMs: 300, // 이만큼 지나면 '찾는 중'으로
  quickMs: 250,               // 이보다 짧게 끊겼다가 사라진 자리 곁에서 다시 보이면 바로 받는다
  lead: 1, spF: 2,          // 다시 나타날 곳 반경에 더하는 '가던 속도 × 지난 시간'의 배수
};
if (typeof process !== 'undefined' && process.env?.PS) Object.assign(K, JSON.parse(process.env.PS));
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };

export class PuckState {
  constructor(R) { this.R = R; this.reset(); }
  reset() { this.bladeAt = null; this.bladeSpeed = 0; this.status = 'searching'; this.cause = 'searching'; this.last = null; this.since = 0; this.cand = null; this.events = 0; }
  /** 등록하거나 시작할 때: 퍽이 여기 보인다 */
  seed(x, y, now) { this.status = 'visible'; this.last = { x, y, vx: 0, vy: 0, t: now, uv: null }; this.cand = null; }

  _bladeDist(p, blade) { // 날 선분까지, 날을 못 읽었으면 스틱 덩이 상자까지 (R)
    if (!blade) return Infinity;
    if (blade.heel) return segDist(p, blade.heel, blade.tip) / this.R;
    const [x0, y0, x1, y1] = blade.box; return Math.hypot(Math.max(x0 - p[0], 0, p[0] - x1), Math.max(y0 - p[1], 0, p[1] - y1)) / this.R;
  }
  _cause(blade, now) {
    const L = this.last; if (!L) return 'searching';
    // 판 끝을 향해 가다 사라지면 밖, 날 곁이면 날 밑 (판 끝에서 날로 덮은 것 포함), 판 끝 띠에서 날 없이 사라지면 밖, 나머지는 다른 것에 가림
    const ahead = L.uv ? [L.uv[0] + L.vu * K.edgeAhead, L.uv[1] + L.vv * K.edgeAhead] : null;
    if (ahead && ahead.some((q) => q < 0 || q > 1)) return 'outside';
    if (this._bladeDist([L.x, L.y], blade) < K.blade || this._bladeDist([L.x, L.y], L.blade) < K.blade) return 'blade';
    if (L.uv && Math.min(L.uv[0], L.uv[1], 1 - L.uv[0], 1 - L.uv[1]) < K.edge) return 'outside';
    return 'hidden';
  }
  _likely(p, blade, now) { // 다시 나타날 만한 곳인가
    const L = this.last; if (!L) return false;
    const dt = Math.min(1, (now - L.t) / 1000), sp = Math.hypot(L.vx, L.vy);
    if (Math.hypot(p[0] - L.x, p[1] - L.y) <= K.near * this.R + sp * dt * K.spF) return true;
    if (Math.hypot(p[0] - L.x - L.vx * dt, p[1] - L.y - L.vy * dt) <= K.near * this.R + sp * dt * (K.spF - 1)) return true;
    if (this._bladeDist(p, blade) < K.nearBlade + this.bladeSpeed * dt * K.spF / this.R) return true; // 날 둘레, 날이 빠르면 날이 미는 쪽으로 더 넓게
    if (this.cause === 'outside' && p.uv && Math.min(p.uv[0], p.uv[1], 1 - p.uv[0], 1 - p.uv[1]) < 2 * K.edge) return true;
    return false;
  }
  _see(p, blade, now) {
    const L = this.last, dt = L ? Math.max(0.004, (now - L.t) / 1000) : 0.033;
    const vx = L ? (p[0] - L.x) / dt : 0, vy = L ? (p[1] - L.y) / dt : 0, a = L && now - L.t < 150 ? 0.6 : 1;
    const vu = L?.uv && p.uv ? (p.uv[0] - L.uv[0]) / dt : 0, vv = L?.uv && p.uv ? (p.uv[1] - L.uv[1]) / dt : 0;
    this.last = { x: p[0], y: p[1], t: now, uv: p.uv, blade, vx: L ? L.vx + (vx - L.vx) * a : 0, vy: L ? L.vy + (vy - L.vy) * a : 0, vu: L?.vu !== undefined ? L.vu + (vu - L.vu) * a : vu, vv: L?.vv !== undefined ? L.vv + (vv - L.vv) * a : vv };
  }

  /** p: 엔진이 '보인다'고 낸 자리 [x, y] (uv 를 p.uv 에) 또는 null, blade: { heel, tip } 또는 { box: [x0, y0, x1, y1] } 또는 null. 반환: 상태 이름 */
  step(p, blade, now) {
    const R = this.R;
    { const c = blade ? (blade.heel ? [(blade.heel[0] + blade.tip[0]) / 2, (blade.heel[1] + blade.tip[1]) / 2] : [(blade.box[0] + blade.box[2]) / 2, (blade.box[1] + blade.box[3]) / 2]) : null, B = this.bladeAt; // 날이 움직이는 빠르기 (px/초, 부드럽게)
      if (c && B && now > B.t) this.bladeSpeed += (Math.hypot(c[0] - B.x, c[1] - B.y) / ((now - B.t) / 1000) - this.bladeSpeed) * 0.5; else if (!c) this.bladeSpeed *= 0.8;
      this.bladeAt = c ? { x: c[0], y: c[1], t: now } : B; }
    if (this.status === 'visible') {
      if (p) {
        const L = this.last, dt = L ? (now - L.t) / 1000 : 0, sp = L ? Math.hypot(L.vx, L.vy) : 0;
        const kick = this._bladeDist([L?.x, L?.y], blade) < K.nearBlade ? this.bladeSpeed * dt * K.spF : 0; // 날 곁의 퍽은 날이 친 만큼 더 튈 수 있다 (슛, 빠른 드리블)
        const ok = !L || Math.hypot(p[0] - L.x - L.vx * dt * K.lead, p[1] - L.y - L.vy * dt * K.lead) <= K.jump * R + sp * dt * K.jumpV + kick || this._bladeDist(p, blade) < K.nearBlade && this._bladeDist([L.x, L.y], blade) < K.nearBlade;
        if (ok) { this._see(p, blade, now); return this.status; }
      }
      this.cause = this._cause(blade, now); this.status = this.cause;
      if (!p) return this.status;
    }
    if (this.status === 'reacquire') {
      const c = this.cand;
      const cdt = (now - c.t) / 1000; // 두 번째 장은 빠른 퍽이 한 장에 갈 만한 거리(2 jump R) 안, 그 뒤로는 후보가 가던 길 근처
      if (p && (c.n === 1 ? Math.hypot(p[0] - c.x, p[1] - c.y) <= 2 * K.jump * R : Math.hypot(p[0] - c.x - c.vx * cdt, p[1] - c.y - c.vy * cdt) <= K.hold * R + Math.hypot(c.vx, c.vy) * cdt * 0.5)) {
        const dt = Math.max(0.004, (now - c.t) / 1000); c.vx = (p[0] - c.x) / dt; c.vy = (p[1] - c.y) / dt; c.x = p[0]; c.y = p[1]; c.t = now;
        if (++c.n >= c.need) { this.status = 'visible'; this.last = { ...this.last, x: p[0], y: p[1], t: now, uv: p.uv, vx: c.vx * 0.5, vy: c.vy * 0.5, vu: 0, vv: 0, blade }; this.cand = null; }
        return this.status;
      }
      this.status = this.cause; this.cand = null;
    }
    // 안 보이는 동안 (blade, hidden, outside, searching)
    if (p) {
      this.cand = { x: p[0], y: p[1], vx: 0, vy: 0, t: now, n: 1, need: this._likely(p, blade, now) ? (now - this.since <= K.quickMs ? 1 : K.needNear) : K.needFar };
      if (this.cand.need <= 1) { this.status = 'visible'; this._see(p, blade, now); this.cand = null; return this.status; } this.status = 'reacquire'; return this.status; }
    const gone = now - this.since;
    if ((this.cause === 'hidden' && gone > K.hiddenMs) || (this.cause === 'blade' && (gone > K.bladeMs || (!blade && gone > K.bladeGoneMs)))) { this.cause = 'searching'; this.status = 'searching'; }
    return this.status;
  }
}
