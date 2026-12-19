const LV_NAME = (() => { try { return ['easy', 'normal', 'hard'].find((k) => k === new URLSearchParams(location.search).get('lv')) || 'normal'; } catch { return 'normal'; } })();
export const LV_SIZE = { easy: 1.2, normal: 1, hard: 0.85 }[LV_NAME], LV_SPEED = { easy: 0.85, normal: 1, hard: 1.15 }[LV_NAME];
// 코인 모으기 1차 완성 (12/18 사용자 결정)
// - 네 변이 닫힌 16:9 판, 원근 없음. 퍽 크기 1.3배. 코스 길이 그대로 90초.
// - 코인은 늘 3개, 퍽과 같은 크기. 하나 주우면 다른 자리에 하나.
// - 코인과 빨간 퍽은 겹치지 않는다. 빨간 퍽이 코인을 쳐서 밀어냄 (코인이 조금 가볍고 얼음에서 미끄러지다 멈춤)
// - 빨간 퍽 5개는 카운트다운 때 이미 판 위에 놓여 있다가 '시작'에 출발. X 퍽 UP 때는 새로 들어오지 않고,
//   이미 도는 빨간 퍽(내 퍽에서 먼 것부터)이 0.65초 빨갛게 깜빡인 뒤 둘로 갈라진다 (좌우 28도씩, 같은 빠르기). 1.6초 안에 이어 주우면 콤보 (+2씩, 최대 +10).
// - 빨간 퍽은 테두리 바깥에서 0.65초 깜빡인 뒤 들어와, 나가지 않고 벽과 서로에게 튕기며 계속 돈다.
// - 내 퍽과 부딪혀도 튕긴다. 내 퍽은 손이 잡고 있어 무거운 벽처럼 움직이는 것으로 보고,
//   내 퍽이 다가가며 치면 빨라지고, 물러나며 받으면 느려진다. 그 뒤 1.5초쯤에 걸쳐 원래 빠르기로 돌아간다.
// - 난이도 UP: 18초 속도, 36초 빨간 퍽 7개, 54초 속도, 72초 빨간 퍽 8개(최대). 마지막 10초 코인 2배.
export let LEN = 0.5625, HALF = LEN / 2, ZONE_TOP = -HALF;
export function setShape(len) { LEN = len; HALF = len / 2; ZONE_TOP = -HALF; }
// 퍽 크기 통일 (12/18): 내 퍽, 빨간 퍽, 코인 모두 화면에서 반지름 0.014 (x 퍽 크기 1.3배). 모든 게임 같음.
export const R_ME = 0.0125, R_RED = 0.014, R_COIN = 0.014;
export const SHOW = R_RED / R_ME; // 내 퍽은 판정 0.0125, 보이는 크기는 빨간 퍽과 같게
const WARN = 0.65, INV = 1.2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Game {
  constructor() { this.size = 1.3; this.round = 0; this.far = 0; this.mode = 'mix'; this.idea = { rush: true }; this.reset(); }
  get rMe() { return R_ME * this.size; }
  get rRed() { return R_RED * this.size; }
  get rCoin() { return R_COIN * this.size; }

  reset() {
    this.phase = 'ready'; this.t = 0; this.hold = 0; this.endT = 0; this.round++; this.camBusy = false;
    this.dur = 90; this.score = 0; this.coins = 0; this.hits = 0; this.bounces = 0; this.golds = 0; this.clacks = 0;
    this.combo = 0; this.comboUntil = -1; this.bestCombo = 0;
    this.items = []; this.events = []; this.level = 1; this.streak = 0;
    this.me = { x: 0, z: HALF * 0.4, vx: 0, vz: 0 }; this.tx = 0; this.tz = this.me.z; this.idle = 9; this.invUntil = -1; this.pauseUntil = 0;
    this.v = LV_SPEED; this.vWant = LV_SPEED; this.cap = 5; this.upAt = -9; this.upText = ''; this.upSub = '';
    this.goldAt = 8; this.rushOn = false;
  }

  face() { return { x: 0, z: 0, r: 0.05 }; }
  aim(x, z, byHand) {
    this.tx = clamp(x, -0.5 + this.rMe, 0.5 - this.rMe);
    this.tz = clamp(z, -HALF + this.rMe, HALF - this.rMe);
    if (byHand) this.idle = 0;
  }
  emit(type, x, z, text) { this.events.push({ type, x, z, text }); }
  get inv() { return this.t < this.invUntil; }
  get rush() { return !!this.idea.rush && this.phase === 'play' && this.dur - this.t <= 10; }

  step(dt) {
    dt = Math.min(dt, 0.05);
    this.idle += dt;
    if (this.idle > 2.5) this.autopilot();
    const k = Math.min(1, dt * 16);
    const px = this.me.x, pz = this.me.z;
    this.me.x += (this.tx - this.me.x) * k; this.me.z += (this.tz - this.me.z) * k;
    // 내 퍽 속도 (부딪힐 때 씀), 손 떨림에 덜 흔들리게 조금 고르게
    if (dt > 0) { const a = Math.min(1, dt * 20); this.me.vx += ((this.me.x - px) / dt - this.me.vx) * a; this.me.vz += ((this.me.z - pz) / dt - this.me.vz) * a; }
    for (const o of this.items) if (o.gone) o.goneT = (o.goneT || 0) + dt;

    if (this.phase === 'ready') {
      const f = this.face();
      const inside = Math.hypot(this.me.x - f.x, this.me.z - f.z) < f.r - this.rMe * 0.3;
      this.hold = inside ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      this.readyT = (this.readyT || 0) + dt; if (this.readyT < (this.readyWait || 0)) this.hold = 0; // 처음 판은 안내를 읽을 시간
      if (this.hold >= 2) { this.readyT = 0; this.phase = 'count'; this.t = 0; }
      return;
    }
    if (this.phase === 'count') {
      this.t += dt;
      if (this.t === dt) this.placeReds(this.cap); // 카운트다운 시작 때 판 위에 미리 놓음
      if (Math.floor(this.t) !== Math.floor(this.t - dt)) this.emit('beep', 0, 0, '');
      if (this.t >= 3) { this.phase = 'play'; this.t = 0; this.emit('start', 0, -0.06, '시작'); this.coinsFill(); }
      return;
    }
    if (this.phase === 'end') { this.endT += dt; if (this.endT > 7) this.reset(); return; }

    this.t += dt;
    const lv = 1 + Math.floor(this.t / 18); if (lv !== this.level && this.t < this.dur) { this.level = lv; this.levelUp(lv); }
    if (this.t >= this.dur) { this.phase = 'end'; this.endT = 0; this.items.length = 0; this.emit('end', 0, 0, ''); return; }
    if (this.t - this.upAt > 0.5) this.v += (this.vWant - this.v) * Math.min(1, dt / 0.25);
    // 마지막 10초 코인 2배 (아이디어)
    if (this.rush && !this.rushOn) { this.rushOn = true; this.upAt = this.t; this.upText = '코인 2배'; this.upSub = '마지막 10초'; this.emit('up', 0, 0, this.upText); }
    // 골드 코인 (아이디어): 8초마다 코인 하나가 5초 동안 금빛, +30
    if (this.idea.gold && this.t >= this.goldAt) {
      this.goldAt = this.t + 8;
      const c = this.items.filter((o) => o.kind === 'coin' && !o.gone && !o.gold).sort((a, b) => dist(b, this.me) - dist(a, this.me))[0];
      if (c) { c.gold = true; c.goldUntil = this.t + 5; }
    }
    for (const o of this.items) if (o.gold && this.t > o.goldUntil) o.gold = false;

    if (this.combo && this.t > this.comboUntil) this.combo = 0;
    const reds = this.items.filter((o) => o.kind === 'red');
    if (!reds.length) this.placeReds(this.cap); // 카운트다운을 건너뛴 경우

    const now = this.t, W = 0.5 - this.rRed, H = HALF - this.rRed;
    for (const o of this.items) {
      if (o.kind !== 'red') continue;
      o.warn = now < o.launchAt;
      if (o.warn) continue;
      if (o.splitAt) { o.splitting = now < o.splitAt; if (!o.splitting) { o.splitAt = 0; this.split(o); } }
      o.x += o.vx * this.v * dt; o.z += o.vz * this.v * dt;
      if (!o.inside) { if (Math.abs(o.x) < W && Math.abs(o.z) < H) o.inside = true; }
      else {
        // 벽에 튕김 (판 밖으로 나가지 않음)
        if (o.x > W) { o.x = 2 * W - o.x; o.vx = -Math.abs(o.vx); this.bounce(W + this.rRed, o.z); }
        if (o.x < -W) { o.x = -2 * W - o.x; o.vx = Math.abs(o.vx); this.bounce(-W - this.rRed, o.z); }
        if (o.z > H) { o.z = 2 * H - o.z; o.vz = -Math.abs(o.vz); this.bounce(o.x, H + this.rRed); }
        if (o.z < -H) { o.z = -2 * H - o.z; o.vz = Math.abs(o.vz); this.bounce(o.x, -H - this.rRed); }
      }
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
    const live = this.items.filter((o) => o.kind === 'red' && !o.warn && o.inside);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = this.rRed * 2;
      if (d >= min || d === 0) continue;
      const nx = dx / d, nz = dz / d, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      const push = (min - d) / 2; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      if (rel <= 0) continue; // 이미 멀어지는 중
      a.vx -= rel * nx; a.vz -= rel * nz; b.vx += rel * nx; b.vz += rel * nz; // 같은 무게: 부딪힌 방향 속도를 맞바꿈
      this.clacks++; this.emit('clack', (a.x + b.x) / 2, (a.z + b.z) / 2, '');
    }
    this.coinPhysics(dt, live);
    for (const o of this.items) {
      if (o.kind !== 'coin' || o.gone) continue;
      if (dist(o, this.me) < (this.rMe * SHOW + this.rCoin) * 1.05) {
        this.combo = this.t <= this.comboUntil ? this.combo + 1 : 1; this.comboUntil = this.t + 1.6;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        const pts = ((o.gold ? 30 : 10) + Math.min(10, 2 * (this.combo - 1))) * (this.rush ? 2 : 1);
        o.gone = true; this.coins++; if (o.gold) this.golds++; this.score += pts;
        this.emit(o.gold ? 'gold' : 'coin', o.x, o.z, '+' + pts); if (this.combo >= 2) this.emit('combo', o.x, o.z, '연속 ' + this.combo);
        this.coinsFill();
      }
    }
    this.items = this.items.filter((o) => !(o.gone && o.goneT > 0.4));
  }

  coinPhysics(dt, reds) {
    const W = 0.5 - this.rCoin, H = HALF - this.rCoin, f = Math.exp(-dt * 1.8);
    for (const c of this.items) {
      if (c.kind !== 'coin' || c.gone) continue;
      {
        c.x += (c.vx || 0) * dt; c.z += (c.vz || 0) * dt; c.vx = (c.vx || 0) * f; c.vz = (c.vz || 0) * f;
        if (c.x > W) { c.x = W; c.vx = -Math.abs(c.vx) * 0.7; } if (c.x < -W) { c.x = -W; c.vx = Math.abs(c.vx) * 0.7; }
        if (c.z > H) { c.z = H; c.vz = -Math.abs(c.vz) * 0.7; } if (c.z < -H) { c.z = -H; c.vz = Math.abs(c.vz) * 0.7; }
      }
      for (const o of reds) {
        const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz), min = this.rRed + this.rCoin;
        if (d >= min || d === 0) continue;
        const nx = dx / d, nz = dz / d;
        const ovx = o.vx * this.v, ovz = o.vz * this.v;
        {
          // 빨간 퍽 무게 1, 코인 0.6, 반발 0.85
          const m1 = 1, m2 = 0.6, e = 0.85, push = min - d;
          o.x -= nx * push * m2 / (m1 + m2); o.z -= nz * push * m2 / (m1 + m2); c.x += nx * push * m1 / (m1 + m2); c.z += nz * push * m1 / (m1 + m2);
          const rel = (ovx - c.vx) * nx + (ovz - c.vz) * nz;
          if (rel > 0) {
            const j = (1 + e) * rel / (1 / m1 + 1 / m2);
            o.vx = (ovx - j / m1 * nx) / this.v; o.vz = (ovz - j / m1 * nz) / this.v;
            c.vx += j / m2 * nx; c.vz += j / m2 * nz;
            this.emit('ting', c.x, c.z, '');
          }
        }
      }
    }
  }

  bounce(x, z) { this.bounces++; this.emit('bounce', x, z, ''); }

  levelUp(lv) {
    const kind = this.mode === 'mix' ? (lv % 2 === 0 ? 'speed' : 'red') : this.mode;
    if (kind === 'speed') { this.vWant *= 1.1; this.upText = '속도 UP'; this.upSub = '빨간 퍽이 더 빨라집니다'; }
    else {
      const add = Math.min(8, this.cap + 2) - this.cap; this.cap += add; // 5 -> 7 -> 8 (최대 8개, 12/18)
      const pick = this.items.filter((o) => o.kind === 'red' && !o.splitAt).sort((a, b) => dist(b, this.me) - dist(a, this.me)).slice(0, add);
      pick.forEach((o, i) => { o.splitAt = this.t + 0.65 + i * 0.15; o.splitting = true; });
      this.upText = 'X 퍽 UP'; this.upSub = `빨간 퍽 ${add}개가 둘로 갈라집니다`;
    }
    this.upAt = this.t; this.emit('up', 0, 0, this.upText);
  }

  // 코인은 늘 5개 (내 퍽, 다른 코인, 빨간 퍽과 떨어진 자리, 벽에 너무 붙지 않게)
  coinsFill() {
    const live = () => this.items.filter((o) => o.kind === 'coin' && !o.gone);
    for (let tries = 0; live().length < 3 && tries < 300; tries++) {
      const c = { kind: 'coin', x: rand(-0.42, 0.42), z: rand(-HALF + 0.07, HALF - 0.07), born: this.t };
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
      this.items.push({ kind: 'red', x: s.x, z: s.z, vx: dx / len * sp, vz: dz / len * sp, base: sp, born: 0, launchAt: 0, warn: false, inside: true });
    }
  }

  // 하나가 둘로: 가던 방향에서 좌우 28도씩, 서로 겹치지 않게 옆으로 벌려 놓음
  split(o) {
    const th = 28 * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), vx = o.vx, vz = o.vz, l = Math.hypot(vx, vz) || 1;
    const nx = -vz / l, nz = vx / l, gap = this.rRed + 0.002, W = 0.5 - this.rRed, H = HALF - this.rRed;
    const b = { kind: 'red', x: o.x - nx * gap, z: o.z - nz * gap, vx: vx * c + vz * s, vz: -vx * s + vz * c, base: o.base, born: this.t, launchAt: 0, warn: false, inside: true };
    o.x += nx * gap; o.z += nz * gap; o.vx = vx * c - vz * s; o.vz = vx * s + vz * c;
    for (const q of [o, b]) { q.x = clamp(q.x, -W, W); q.z = clamp(q.z, -H, H); }
    this.items.push(b); this.emit('split', (o.x + b.x) / 2, (o.z + b.z) / 2, '');
  }

  stars() { return this.score >= 1000 ? 3 : this.score >= 700 ? 2 : this.score >= 400 ? 1 : 0; } // 시안용 기준 (90초, 코인 3개, 자동 조종 690~1000점)

  autopilot() {
    if (this.phase === 'ready' || this.phase === 'count') { const f = this.face(); this.aim(f.x, f.z, false); return; }
    // 사람 손에 가깝게: 느린 손, 짧게 내다봄, 가끔 머뭇거림 (점수 가늠용)
    if (this.t < (this.pauseUntil || 0)) return;
    if (Math.random() < 0.004) { this.pauseUntil = this.t + rand(0.3, 0.7); return; }
    const coins = this.items.filter((o) => o.kind === 'coin' && !o.gone);
    const tgt = coins.sort((a, b) => dist(a, this.me) - dist(b, this.me))[0] || { x: 0, z: 0 };
    let ax = tgt.x - this.me.x, az = tgt.z - this.me.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    for (const o of this.items) {
      if (o.kind !== 'red' || o.warn) continue;
      for (let s = 0.1; s <= 0.3; s += 0.1) {
        const fx = o.x + o.vx * this.v * s, fz = o.z + o.vz * this.v * s;
        const d = Math.hypot(fx - this.me.x, fz - this.me.z);
        if (d < 0.06) { ax += (this.me.x - fx) / d * 1.2; az += (this.me.z - fz) / d * 1.2; break; }
      }
    }
    const l2 = Math.hypot(ax, az) || 1;
    this.aim(this.me.x + ax / l2 * 0.013, this.me.z + az / l2 * 0.013, false);
  }

}
