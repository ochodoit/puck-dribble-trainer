// 코인 모으기: 코인은 늘 3개. 빨간 퍽 5개가 벽과 서로에게, 내 퍽에게도 튕기며 돈다. 이어서 주우면 +2씩 더, 마지막 10초는 2배
// - 빨간 퍽은 카운트다운 때 미리 놓이고 시작에 출발. X 퍽 UP 때는 도는 퍽이 0.65초 깜빡인 뒤 둘로 갈라진다 (5 -> 7 -> 8개)
// - 내 퍽은 손이 잡고 있어 무거운 벽처럼: 다가가며 치면 빨라지고 물러나며 받으면 느려졌다가 1.5초쯤에 원래 빠르기로
import { BaseGame, HALF, LV_SPEED, clamp, rand } from '../common/rules.js';

const INV = 1.2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Game extends BaseGame {
  static unit = 90; static comboGap = 1.6;
  reset() {
    super.reset(); this.coins = 0; this.invUntil = -1; this.rushOn = false; this.cap = 5;
    this.me.z = this.tz = HALF * 0.4; this.v = this.vWant = LV_SPEED;
  }
  get inv() { return this.t < this.invUntil; }
  get taps() { return this.coins; } // 주운 코인마다 퍽을 한 번 옮긴 것
  get rush() { return this.phase === 'play' && this.dur - this.t <= 10; }
  follow(dt) { super.follow(dt, 20); } // 부딪힐 때 쓰는 속도라 손 떨림에 덜 흔들리게
  slide(dt) { for (const o of this.items) if (o.gone) o.goneT = (o.goneT || 0) + dt; }
  counting(t0) { if (t0 === 0) this.placeReds(this.cap); } // 카운트다운 시작 때 판 위에 미리 놓음
  start() { this.coinsFill(); }

  play(dt) {
    if (this.clock(dt)) { this.items.length = 0; return; }
    const lv = 1 + Math.floor(this.t / 18); if (lv !== this.level) { this.level = lv; this.levelUp(lv); }
    if (this.t - this.upAt > 0.5) this.v += (this.vWant - this.v) * Math.min(1, dt / 0.25);
    if (this.rush && !this.rushOn) { this.rushOn = true; this.upAt = this.t; this.upText = '코인 2배'; this.upSub = '마지막 10초'; this.emit('up'); }
    if (this.combo && this.t > this.comboUntil) this.combo = 0;

    const now = this.t, W = 0.5 - this.rRed, H = HALF - this.rRed;
    for (const o of this.items) {
      if (o.kind !== 'red') continue;
      if (o.splitAt) { o.splitting = now < o.splitAt; if (!o.splitting) { o.splitAt = 0; this.split(o); } }
      o.x += o.vx * this.v * dt; o.z += o.vz * this.v * dt;
      // 벽에 튕김 (판 밖으로 나가지 않음)
      if (o.x > W) { o.x = 2 * W - o.x; o.vx = -Math.abs(o.vx); this.bounce(W + this.rRed, o.z); }
      if (o.x < -W) { o.x = -2 * W - o.x; o.vx = Math.abs(o.vx); this.bounce(-W - this.rRed, o.z); }
      if (o.z > H) { o.z = 2 * H - o.z; o.vz = -Math.abs(o.vz); this.bounce(o.x, H + this.rRed); }
      if (o.z < -H) { o.z = -2 * H - o.z; o.vz = Math.abs(o.vz); this.bounce(o.x, -H - this.rRed); }
      // 원래 빠르기로 천천히 돌아감
      const sp = Math.hypot(o.vx, o.vz);
      if (sp > 0) { const want = sp + (o.base - sp) * Math.min(1, dt / 1.5); o.vx *= want / sp; o.vz *= want / sp; }
      // 내 퍽과 부딪힘: 내 퍽 쪽으로 오는 성분만 되튕김 (반발 0.9), 내 퍽이 움직이던 속도가 더해짐
      const dx = o.x - this.me.x, dz = o.z - this.me.z, d = Math.hypot(dx, dz), min = this.rRed + this.rMe;
      if (d < min && d > 0) {
        const nx = dx / d, nz = dz / d;
        o.x = this.me.x + nx * min; o.z = this.me.z + nz * min; // 겹친 만큼 밀어냄
        const rx = o.vx * this.v - this.me.vx, rz = o.vz * this.v - this.me.vz, rn = rx * nx + rz * nz;
        if (rn < 0) {
          let ux = o.vx * this.v - 1.9 * rn * nx, uz = o.vz * this.v - 1.9 * rn * nz;
          const us = Math.hypot(ux, uz), lo = o.base * this.v * 0.5, hi = o.base * this.v * 2.6;
          const c = us < lo ? lo / us : us > hi ? hi / us : 1; ux *= c; uz *= c;
          o.vx = ux / this.v; o.vz = uz / this.v;
          this.emit('knock', o.x, o.z, Math.hypot(ux, uz) > o.base * this.v * 1.3 ? 'hard' : '');
        }
        if (!this.inv) {
          this.hits++; this.score = Math.max(0, this.score - 20); this.invUntil = now + INV; this.combo = 0;
          this.emit('hit', this.me.x, this.me.z, '-20');
        }
      }
    }
    const live = this.items.filter((o) => o.kind === 'red');
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = this.rRed * 2;
      if (d >= min || d === 0) continue;
      const nx = dx / d, nz = dz / d, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      const push = (min - d) / 2; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      if (rel <= 0) continue; // 이미 멀어지는 중
      a.vx -= rel * nx; a.vz -= rel * nz; b.vx += rel * nx; b.vz += rel * nz; // 같은 무게: 부딪힌 방향 속도를 맞바꿈
      this.emit('clack', (a.x + b.x) / 2, (a.z + b.z) / 2);
    }
    this.coinPhysics(dt, live);
    for (const o of this.items) {
      if (o.kind !== 'coin' || o.gone || dist(o, this.me) >= (this.rShow + this.rCoin) * 1.05) continue;
      this.combo = this.t <= this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.t + this.comboGap;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const pts = (10 + Math.min(10, 2 * (this.combo - 1))) * (this.rush ? 2 : 1);
      o.gone = true; this.coins++; this.score += pts;
      this.emit('coin', o.x, o.z, '+' + pts); if (this.combo >= 2) this.emit('combo');
      this.coinsFill();
    }
    this.items = this.items.filter((o) => !(o.gone && o.goneT > 0.4));
  }

  coinPhysics(dt, reds) {
    const W = 0.5 - this.rCoin, H = HALF - this.rCoin, f = Math.exp(-dt * 1.8);
    for (const c of this.items) {
      if (c.kind !== 'coin' || c.gone) continue;
      c.x += c.vx * dt; c.z += c.vz * dt; c.vx *= f; c.vz *= f;
      if (c.x > W) { c.x = W; c.vx = -Math.abs(c.vx) * 0.7; } if (c.x < -W) { c.x = -W; c.vx = Math.abs(c.vx) * 0.7; }
      if (c.z > H) { c.z = H; c.vz = -Math.abs(c.vz) * 0.7; } if (c.z < -H) { c.z = -H; c.vz = Math.abs(c.vz) * 0.7; }
      for (const o of reds) {
        const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz), min = this.rRed + this.rCoin;
        if (d >= min || d === 0) continue;
        const nx = dx / d, nz = dz / d;
        const ovx = o.vx * this.v, ovz = o.vz * this.v;
        // 빨간 퍽 무게 1, 코인 0.6, 반발 0.85
        const m1 = 1, m2 = 0.6, e = 0.85, push = min - d;
        o.x -= nx * push * m2 / (m1 + m2); o.z -= nz * push * m2 / (m1 + m2); c.x += nx * push * m1 / (m1 + m2); c.z += nz * push * m1 / (m1 + m2);
        const rel = (ovx - c.vx) * nx + (ovz - c.vz) * nz;
        if (rel <= 0) continue;
        const j = (1 + e) * rel / (1 / m1 + 1 / m2);
        o.vx = (ovx - j / m1 * nx) / this.v; o.vz = (ovz - j / m1 * nz) / this.v;
        c.vx += j / m2 * nx; c.vz += j / m2 * nz;
        this.emit('ting', c.x, c.z);
      }
    }
  }

  bounce(x, z) { this.emit('bounce', x, z); }

  levelUp(lv) {
    if (lv % 2 === 0) { this.vWant *= 1.1; this.upText = '속도 UP'; this.upSub = '빨간 퍽이 더 빨라집니다'; }
    else {
      const add = Math.min(8, this.cap + 2) - this.cap; this.cap += add; // 5 -> 7 -> 8 (최대 8개, 12/18)
      const pick = this.items.filter((o) => o.kind === 'red' && !o.splitAt).sort((a, b) => dist(b, this.me) - dist(a, this.me)).slice(0, add);
      pick.forEach((o, i) => { o.splitAt = this.t + 0.65 + i * 0.15; o.splitting = true; });
      this.upText = 'X 퍽 UP'; this.upSub = `빨간 퍽 ${add}개가 둘로 갈라집니다`;
    }
    this.upAt = this.t; this.emit('up');
  }

  // 코인은 늘 3개 (내 퍽, 다른 코인, 빨간 퍽과 떨어진 자리, 벽에 너무 붙지 않게)
  coinsFill() {
    const live = () => this.items.filter((o) => o.kind === 'coin' && !o.gone);
    for (let tries = 0; live().length < 3 && tries < 300; tries++) {
      const c = { kind: 'coin', x: rand(-0.42, 0.42), z: rand(-HALF + 0.07, HALF - 0.07) };
      if (dist(c, this.me) < 0.22 || live().some((q) => dist(q, c) < 0.16)) continue;
      if (this.items.some((q) => q.kind === 'red' && [0, 0.2, 0.4, 0.6].some((s) => Math.hypot(q.x + q.vx * this.v * s - c.x, q.z + q.vz * this.v * s - c.z) < 0.09))) continue;
      c.vx = 0; c.vz = 0;
      this.items.push(c);
    }
  }

  // 카운트다운 때 빨간 퍽을 판 위에 흩어 놓음 (가운데 시작 원과 서로에게서 떨어지게, 판 가운데 쪽으로 향하게)
  placeReds(n) {
    const H = HALF;
    for (let tries = 0; this.items.filter((o) => o.kind === 'red').length < n && tries < 2000; tries++) {
      const s = { x: rand(-0.43, 0.43), z: rand(-H + 0.06, H - 0.06) };
      const k = Math.max(0.4, 1 - tries / 500); // 잘 안 들어가면 간격을 조금씩 줄임 (늘 n개)
      if (Math.hypot(s.x, s.z) < 0.26 * k || this.items.some((q) => dist(q, s) < 0.16 * k)) continue;
      const aim = { x: rand(-0.25, 0.25), z: rand(-H * 0.5, H * 0.5) };
      const dx = aim.x - s.x, dz = aim.z - s.z, len = Math.hypot(dx, dz) || 1, sp = rand(0.16, 0.21); // 많아도 읽을 수 있게 조금 느리게
      this.items.push({ kind: 'red', x: s.x, z: s.z, vx: dx / len * sp, vz: dz / len * sp, base: sp });
    }
  }

  // 하나가 둘로: 가던 방향에서 좌우 28도씩, 서로 겹치지 않게 옆으로 벌려 놓음
  split(o) {
    const th = 28 * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), vx = o.vx, vz = o.vz, l = Math.hypot(vx, vz) || 1;
    const nx = -vz / l, nz = vx / l, gap = this.rRed + 0.002, W = 0.5 - this.rRed, H = HALF - this.rRed;
    const b = { kind: 'red', x: o.x - nx * gap, z: o.z - nz * gap, vx: vx * c + vz * s, vz: -vx * s + vz * c, base: o.base };
    o.x += nx * gap; o.z += nz * gap; o.vx = vx * c - vz * s; o.vz = vx * s + vz * c;
    for (const q of [o, b]) { q.x = clamp(q.x, -W, W); q.z = clamp(q.z, -H, H); }
    this.items.push(b); this.emit('split', (o.x + b.x) / 2, (o.z + b.z) / 2);
  }
}
