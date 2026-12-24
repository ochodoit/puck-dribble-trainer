// 시험용 자동 조종 (사람 손처럼: 조금 늦게 출발, 손 빠르기에 한계, 가끔 쉼). 실제 게임에는 들어가지 않는다.
// 쓰는 법: import('/test/v1-pilots.js').then((m) => m.fly(window.v1)) 뒤에 game.idle 을 9로 두면 스스로 논다
import { HALF, clamp, lane, rand } from '../play/v1/common/rules.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const PLAY = {
  arcade(dt) {
    let best = this.tx, bestS = -1e9;
    for (let i = 0; i <= 20; i++) {
      const x = -0.46 + (0.92 * i) / 20;
      let s = -Math.abs(x - this.me.x) * 0.8;
      for (const o of this.items) {
        if (o.gone || o.z > this.me.z + 0.03 || o.z < this.me.z - 0.3) continue;
        const near = Math.max(0, 1 - Math.abs(o.x - x) / 0.045);
        const soon = 1 - (this.me.z - o.z) / 0.3;
        s += (o.kind === 'coin' ? 1.2 : -3) * near * (0.4 + soon);
      }
      if (s > bestS) { bestS = s; best = x; }
    }
    this.aim(best, HALF - 0.04, false);
  },
  coinrun(dt) {
    // 사람 손에 가깝게: 느린 손, 짧게 내다봄, 가끔 머뭇거림 (점수 가늠용)
    if (this.t < (this.pauseUntil || 0)) return;
    if (Math.random() < 0.004) { this.pauseUntil = this.t + rand(0.3, 0.7); return; }
    const coins = this.items.filter((o) => o.kind === 'coin' && !o.gone);
    const tgt = coins.sort((a, b) => dist(a, this.me) - dist(b, this.me))[0] || { x: 0, z: 0 };
    let ax = tgt.x - this.me.x, az = tgt.z - this.me.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    for (const o of this.items) {
      if (o.kind !== 'red') continue;
      for (let s = 0.1; s <= 0.3; s += 0.1) {
        const fx = o.x + o.vx * this.v * s, fz = o.z + o.vz * this.v * s;
        const d = Math.hypot(fx - this.me.x, fz - this.me.z);
        if (d < 0.06) { ax += (this.me.x - fx) / d * 1.2; az += (this.me.z - fz) / d * 1.2; break; }
      }
    }
    const l2 = Math.hypot(ax, az) || 1;
    this.aim(this.me.x + ax / l2 * 0.013, this.me.z + az / l2 * 0.013, false);
  },
  reaction(dt) {
    const a = this.ap, tg = this.target;
    if (a.id !== tg.id) { a.id = tg.id; a.goAt = this.t + (Math.random() < 0.12 ? rand(0.6, 0.9) : rand(0.12, 0.5)); a.speed = rand(0.85, 1.3); a.bend = rand(-0.3, 0.3); }
    if (this.t < a.goAt) return;
    const dx = tg.x - this.tx, dz = tg.z - this.tz, d = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.02, a.speed * dt);
    const ux = dx / d, uz = dz / d, b = a.bend * Math.min(1, d / 0.3);
    this.aim(this.tx + (ux - uz * b) * st, this.tz + (uz + ux * b) * st, false);
  },
  signal(dt) {
    const a = this.ap, tg = this.target;
    if (this.wait === 'home') {
      if (this.t < (a.outUntil || 0)) { this.aim(a.outX, 0, false); return; } // 가끔 성급하게 나감 (0.3초)
      const dx = -this.tx, dz = -this.tz, d = Math.hypot(dx, dz), st = Math.min(d, 1.0 * dt);
      if (d > 0.005) this.aim(this.tx + dx / d * st, this.tz + dz / d * st, false);
      else if (this.waitT > 0.3 && Math.random() < 0.004) { a.outUntil = this.t + 0.3; a.outX = Math.random() < 0.5 ? -0.12 : 0.12; }
      return;
    }
    if (a.id !== tg.id) { a.id = tg.id; a.goAt = this.t + (Math.random() < 0.12 ? rand(0.6, 0.9) : rand(0.12, 0.5)); a.speed = rand(0.85, 1.3); a.bend = rand(-0.3, 0.3); }
    if (this.t < a.goAt) return;
    const dx = tg.x - this.tx, dz = tg.z - this.tz, d = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.02, a.speed * dt);
    const ux = dx / d, uz = dz / d, b = a.bend * Math.min(1, d / 0.3);
    this.aim(this.tx + (ux - uz * b) * st, this.tz + (uz + ux * b) * st, false);
  },
  choice(dt) {
    const a = this.ap, tg = this.target;
    if (a.id !== tg.id) { a.id = tg.id; a.goAt = this.t + (Math.random() < 0.12 ? rand(0.6, 0.9) : rand(0.12, 0.5)); a.speed = rand(0.85, 1.3); a.bend = rand(-0.3, 0.3); }
    if (this.t < a.goAt) return;
    // 가끔 가짜를 진짜로 착각 . 가짜에 닿아 감점되면 진짜로
    if (a.mid !== tg.id) { a.mid = tg.id; a.fooled = Math.random() < 0.12 && this.decoys.length ? this.decoys[0] : null; a.wrongSeen = this.wrong; }
    if (a.fooled && (this.wrong !== a.wrongSeen || !this.decoys.includes(a.fooled))) a.fooled = null;
    const goal = a.fooled || tg;
    const dx = goal.x - this.tx, dz = goal.z - this.tz, d = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.02, a.speed * dt);
    let ux = dx / d, uz = dz / d; const b = a.bend * Math.min(1, d / 0.3);
    if (a.careful == null || a.cid !== tg.id) { a.cid = tg.id; a.careful = Math.random() < 0.85; }
    if (a.careful && !a.fooled) for (const q of this.decoys) { // 가짜를 옆으로 비켜 가기
      const qx = q.x - this.tx, qz = q.z - this.tz, along = qx * ux + qz * uz, side = qx * -uz + qz * ux;
      if (along > 0 && along < 0.12 && Math.abs(side) < 0.06) { const s = side > 0 ? -1 : 1; ux += -uz * s * 1.2; uz += ux * s * 1.2; const n = Math.hypot(ux, uz); ux /= n; uz /= n; }
    }
    this.aim(this.tx + (ux - uz * b) * st, this.tz + (uz + ux * b) * st, false);
  },
  fig8(dt) {
    const a = this.ap; let gt = this.gate(this.wp);
    if (this.t < (a.cutUntil || 0) && this.hitAt === a.cutHit) { const c = this.constructor.cones[a.cut]; gt = { x: c.x + (gt.x - c.x) * 0.15, z: c.z + (gt.z - c.z) * 0.15 }; } else a.cutUntil = 0;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.001) { this.pauseUntil = this.t + rand(0.3, 0.7); return; }
    const sp = 0.42 + 0.1 * Math.sin(this.t * 0.7 + a.wob);
    let dx = gt.x - this.tx, dz = gt.z - this.tz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    // 콘에 너무 붙지 않게(대개). 가끔 덜 비켜서 스침
    for (let i = 0; i < 2; i++) { const c = this.constructor.cones[i], cx = this.tx - c.x, cz = this.tz - c.z, cd = Math.hypot(cx, cz); if (cd < 0.085 && !(this.t < (a.cutUntil || 0))) { dx += cx / cd * 0.8; dz += cz / cd * 0.8; } }
    const n = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.01, sp * dt);
    this.aim(this.tx + dx / n * st, this.tz + dz / n * st, false);
  },
  shape(dt) {
    const a = this.ap, gt = this.gate(this.wp);
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.002) { this.pauseUntil = this.t + rand(0.3, 0.8); return; }
    const sp = 0.4 + 0.1 * Math.sin(this.t * 0.7 + a.wob);
    const dx = gt.x - this.tx, dz = gt.z - this.tz, d = Math.hypot(dx, dz) || 1, st = Math.min(d + 0.01, sp * dt);
    this.aim(this.tx + dx / d * st, this.tz + dz / d * st, false);
  },
  n2w(dt) {
    const a = this.ap;
    if (a.lastIdx !== this.idx) { a.lastIdx = this.idx; a.goAt = this.t + (Math.random() < 0.1 ? rand(0.6, 1.0) : rand(0.08, 0.25)); a.speed = rand(0.75, 1.15); }
    if (this.t < a.goAt || this.t < this.pauseUntil) return;
    if (Math.random() < 0.0015) { this.pauseUntil = this.t + rand(0.4, 1.0); return; }
    const z = lane(this.cur), gx = z.edge === 'L' ? z.x - 0.01 : z.edge === 'R' ? z.x + 0.01 : z.x;
    const dx = gx - this.tx, st = a.speed * dt;
    this.aim(this.tx + clamp(dx, -st, st), Math.sin(this.t * 0.9) * 0.05, false);
  },
  wide(dt) {
    const a = this.ap;
    if (a.lastIdx !== this.idx || a.lastDrill !== this.set) { a.lastIdx = this.idx; a.lastDrill = this.set; a.goAt = this.t + (Math.random() < 0.1 ? rand(0.5, 0.9) : rand(0.08, 0.25)); a.speed = rand(0.8, 1.2); }
    if (this.t < a.goAt || this.t < this.pauseUntil) return;
    if (Math.random() < 0.0015) { this.pauseUntil = this.t + rand(0.4, 1.0); return; }
    const z = WIDE_LANE(this.cur), gx = z.edge === 'L' ? z.x - 0.012 : z.edge === 'R' ? z.x + 0.012 : z.x;
    const dx = gx - this.tx, st = a.speed * dt;
    this.aim(this.tx + clamp(dx, -st, st), Math.sin(this.t * 0.9) * 0.05, false);
  },
  quickhands(dt) {
    const a = this.ap;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.0025) { this.pauseUntil = this.t + rand(0.3, 0.8); return; }
    const goal = { x: this.box.x, z: this.box.z }; // 움직이는 박스를 따라감
    a.ph += dt * a.f * Math.PI * 2;
    if (Math.random() < 0.01) { a.f = rand(1.2, 1.85); a.amp = rand(0.05, 0.09); }
    this.aim(goal.x + Math.sin(a.ph) * a.amp, goal.z + Math.sin(a.ph * 0.37) * 0.02, false);
  },
  shuttle(dt) {
    const a = this.ap;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.002) { this.pauseUntil = this.t + rand(0.4, 1.6); return; }
    a.ph += dt * a.f * Math.PI * 2;
    if (Math.random() < 0.01) { a.f = rand(0.85, 1.3); a.amp = rand(0.165, 0.21); }
    const s = Math.sin(a.ph), x = Math.sign(s) * Math.pow(Math.abs(s), 0.6) * a.amp;
    this.aim(x, Math.sin(a.ph * 0.23) * 0.05, false);
  },
  widths(dt) {
    const a = this.ap;
    if (this.t < this.pauseUntil) return;
    if (Math.random() < 0.002) { this.pauseUntil = this.t + rand(0.4, 1.4); return; }
    if (Math.random() < 0.01) a.k = rand(0.8, 1.15);
    const amp = this.zx + 0.035, f = a.k * 0.21 / amp; // 넓을수록 느리게
    a.ph += dt * f * Math.PI * 2;
    const s = Math.sin(a.ph), x = Math.sign(s) * Math.pow(Math.abs(s), 0.6) * amp;
    this.aim(x, Math.sin(a.ph * 0.23) * 0.05, false);
  },
};
PLAY.fig8v = PLAY.fig8;
const END = 0.5 - 0.1375;
const WIDE_LANE = (k) => (k === 'L' ? { x: -END, edge: 'L' } : k === 'R' ? { x: END, edge: 'R' } : lane(k));
const FRESH = {
  arcade: () => ({}), coinrun: () => ({}),
  reaction: () => ({ id: -1, goAt: 0, speed: 1, bend: 0 }), fig8: () => ({ speed: 0.45, wob: rand(0, 6) }), shape: () => ({ wob: rand(0, 6) }),
  n2w: () => ({ goAt: 0, speed: 1, lastIdx: -1 }), wide: () => ({ goAt: 0, speed: 1, lastIdx: -1, lastDrill: -1 }),
  quickhands: () => ({ ph: 0, f: 1.5, amp: 0.07 }), shuttle: () => ({ ph: Math.PI, f: 1.05, amp: 0.2 }), widths: () => ({ ph: Math.PI, k: 1 }),
};
FRESH.signal = FRESH.choice = FRESH.reaction; FRESH.fig8v = FRESH.fig8;

export function fly({ name, game }) {
  const reset0 = game.reset.bind(game);
  game.reset = () => { if (name !== 'arcade') game.pauseUntil = 0; const early = /fig8|shape/.test(name) && FRESH[name](); reset0(); game.ap = early || FRESH[name](); };
  if (/fig8/.test(name)) { // 가끔 콘 쪽으로 너무 질러감 (사람처럼 콘에 스침)
    const pass0 = game.pass.bind(game), cones = game.constructor.cones;
    game.pass = (gt) => {
      pass0(gt);
      if (Math.random() >= 0.12) return;
      const nx = game.gate(game.wp), c = game.wp % 4 === 0 ? -1 : dist(cones[0], nx) <= dist(cones[1], nx) ? 0 : 1;
      if (c >= 0) Object.assign(game.ap, { cut: c, cutUntil: game.t + 0.7, cutHit: game.hitAt });
    };
  }
  game.pilot = (dt) => {
    if (game.phase === 'ready' || game.phase === 'count' || game.holdOn) {
      const f = game.face();
      if (name === 'wide') game.aim(game.tx + clamp(f.x - game.tx, -dt, dt), f.z); else game.aim(f.x, f.z);
    } else if (game.phase === 'play') PLAY[name].call(game, dt);
  };
}
