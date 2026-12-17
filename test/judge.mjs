// 판정 시험 (Node 만, 브라우저 없이): 카메라 한 장은 한 번만 세고, 못 본 구간으로 득점하지 않고, 튄 값으로 옮겨 가지 않는지.
// 실행: node test/judge.mjs
import { Game } from '../src/game.js';
import { Arcade } from '../src/arcade.js';
import { Tracker } from '../src/tracker.js';
import { StickBridge } from '../src/occlusion.js';

let failed = false;
const ok = (c, name, info) => { if (!c) failed = true; console.log(`${c ? 'PASS' : 'FAIL'} ${name}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); };
const near = (a, b, e = 0.02) => Math.abs(a - b) < e;
const mk = (mode) => { const g = new Game(); g.setMode(mode); return g; };
const puckAt = (tr, u, v, now) => { tr.update({ u, v }, now); };

// 1) 화면 갱신 속도(30, 60, 120Hz)가 달라도 같은 카메라 영상(30fps)이면 반응 시간과 점수가 같다
{
  const play = (hz) => {
    const g = mk('reaction'), tr = new Tracker(); let now = 1000;
    for (let i = 0; i < 10; i++) { puckAt(tr, 0.2, 0.5, now); now += 1000 / 30; }
    g.start(tr);
    const t = g.targets[0]; t.x = 0.7; t.y = 0.5 * g.plane.A;
    const per = hz / 30; let u = 0.2, rt = null;
    for (let f = 0; f < 60 && rt === null; f++) {
      if (f > 6) u = Math.min(0.7, u + 0.03);
      puckAt(tr, u, 0.5, now);
      for (let k = 0; k < per; k++) g.update(1 / hz, tr, now + (k * 1000) / hz);
      now += 1000 / 30;
      if (g.stats.times.length) rt = g.stats.times[0];
    }
    return { rt: rt && +rt.toFixed(3), score: g.score };
  };
  const r = [30, 60, 120].map(play);
  ok(r.every((x) => x.rt === r[0].rt && x.score === r[0].score && x.rt !== null), 'J1 reaction time and score do not depend on the screen refresh rate', r);
}
// 2) 8자 콘: 카메라 한 장으로는 감점하지 않는다 (화면이 여러 번 그려져도)
{
  const run = (photos) => {
    const g = mk('figure8'), tr = new Tracker(); let now = 1000;
    for (let i = 0; i < 10; i++) { puckAt(tr, 0.5, 0.5, now); now += 1000 / 30; }
    g.start(tr, { handsFree: true }); g.score = 10; g.waypoints.forEach((w) => { w.x = -5; });
    const c = g.cones[0];
    for (let i = 0; i < photos; i++) {
      tr.update({ u: 0.5, v: 0.5 }, now);
      tr.pos = { x: c.x, y: c.y / g.plane.A }; tr.confident = true;
      for (let k = 0; k < 4; k++) g.update(1 / 120, tr, now + (k * 1000) / 120);
      now += 1000 / 30;
    }
    return g.stats.hits;
  };
  ok(run(1) === 0 && run(2) === 1, 'J2 one camera frame on a cone is not a hit, two are', { one: run(1), two: run(2) });
}
// 3) 퍽을 1초 놓쳤다가 목표 건너편에서 다시 찾으면 그 사이를 이어 득점하지 않는다. 한두 장만 놓친 것은 잇는다
{
  const gap = (mode, ms) => {
    const g = mk(mode), tr = new Tracker(); let now = 1000;
    for (let i = 0; i < 10; i++) { puckAt(tr, 0.44, 0.5, now); now += 1000 / 30; }
    g.start(tr, { handsFree: true });
    const A = g.plane.A;
    if (mode === 'reaction') Object.assign(g.targets[0], { x: 0.5, y: 0.5 * A, r: 0.01 });
    else { g.cones = []; g.waypoints.forEach((w) => { w.x = 0.5; w.y = 0.5 * A; }); }
    const n = () => g.stats.hits + (g.stats.gates || 0);
    puckAt(tr, 0.43, 0.5, now); g.update(1 / 30, tr, now);
    if (n()) return 'early';
    for (let t = 0; t < ms; t += 1000 / 30) { now += 1000 / 30; tr.update(null, now); if (ms > 500) { tr.state = 'lost'; tr.pos = null; } g.update(1 / 30, tr, now); }
    now += 1000 / 30; tr.reset(); puckAt(tr, 0.57, 0.5, now); g.update(1 / 30, tr, now);
    return n();
  };
  const r = { reactionLong: gap('reaction', 1000), f8Long: gap('figure8', 1000), reactionShort: gap('reaction', 33), f8Short: gap('figure8', 33) };
  ok(r.reactionLong === 0 && r.f8Long === 0 && r.reactionShort === 1 && r.f8Short === 1, 'J3 no score across a one second gap; a one frame gap is still joined', r);
}
// 4) 이쪽저쪽으로 튀는 측정 네 개로는 옮기지 않는다. 같은 자리에서 네 번이면 옮긴다
{
  const feed = (us) => { const tr = new Tracker(); let now = 1000; for (let i = 0; i < 8; i++) { puckAt(tr, 0.5, 0.5, now); now += 33; } for (const u of us) { puckAt(tr, u, 0.5, now); now += 33; } return tr; };
  const a = feed([0.95, 0.05, 0.9, 0.1]), b = feed([0.95, 0.95, 0.95, 0.95]);
  ok(near(a.pos.x, 0.5) && a.state !== 'tracked' && near(b.pos.x, 0.95) && b.state === 'tracked', 'J4 four scattered outliers do not move the puck, four in one place do', { scattered: +a.pos.x.toFixed(2), same: +b.pos.x.toFixed(2) });
  // 흩어진 측정만 계속되면 끝없이 예측으로 남지 않고 놓친 것으로
  const c = feed(Array.from({ length: 70 }, (_, i) => (i % 2 ? 0.05 : 0.95)));
  ok(c.state !== 'tracked' || !c.confident, 'J4b scattered measurements never become a sure position', { state: c.state });
}
// 5) 날에서 떨어져 나간 퍽을 본 뒤 안 보이면 옛 간격으로 날에 다시 붙이지 않는다. 애매한 조각 하나로 붙었다고 보지 않는다
{
  const b = new StickBridge();
  b.step({ u: 0.5, v: 0.5 }, { u: 0.48, v: 0.5 }, 1000);
  b.step({ u: 0.7, v: 0.5 }, { u: 0.48, v: 0.5 }, 1033);
  const r1 = b.step(null, { u: 0.48, v: 0.5 }, 1066);
  const b2 = new StickBridge();
  b2.step({ u: 0.5, v: 0.5, doubtful: true }, { u: 0.48, v: 0.5 }, 1000);
  const r2 = b2.step(null, { u: 0.48, v: 0.5 }, 1033);
  const b3 = new StickBridge();
  b3.step({ u: 0.5, v: 0.5 }, { u: 0.48, v: 0.5 }, 1000);
  const r3 = b3.step(null, { u: 0.5, v: 0.5 }, 1033);
  ok(r1 === null && r2 === null && r3?.bridged && near(r3.u, 0.52), 'J5 a puck seen leaving the blade is not pulled back to it; a doubtful piece alone makes no contact; a covered puck still follows the blade', { r1, r2, r3 });
}
// 6) 두 개에 동시에 닿아도 감점은 한 번 (무적 시간)
{
  const sure = { pos: { x: 0.5, y: 0.5 }, state: 'tracked', confident: true, touches: 0, distance: 0, seq: 1 };
  const g = mk('obstacle'); g.start(sure); g.flySpawnTimer = 1e9;
  const me = g.toPlane(0.5, 0.5), fly = (dx) => ({ x: me.x + dx, y: me.y, vx: 0, vy: 0, r: 0.03, side: 0, launchAt: 0, entered: true, hit: false, counted: false, minDist: Infinity, born: 1000 });
  g.flyers = [fly(-0.01), fly(0.01)];
  g.update(1 / 60, sure, 5000);
  const a = new Arcade(); a.start(sure, 'normal', true); a.phase = 'play'; a.points = 100; a.spawnTimer = a.pickupTimer = 1e9;
  const z = a.toZone(0.5, 0.5), o = (dx) => ({ x: z.x + dx, y: z.y, r: 0.04, vy: 0, color: '#000', minDist: Infinity, passed: false, hit: false, threat: false });
  a.obstacles = [o(-0.05), o(0.05)];
  a.update(1 / 60, sure, 5000);
  ok(g.stats.hits === 1 && a.hits === 1, 'J6 touching two at once costs one hit', { dodge: g.stats.hits, arcade: a.hits });
}
console.log(failed ? '\nSOME JUDGE TESTS FAILED' : '\nALL JUDGE TESTS PASSED');
process.exit(failed ? 1 : 0);
