// 두 번째 눈 (src/puck-net.js, src/second-eye.js) 시험. Node 만으로: node test/second-eye.mjs
import { readFileSync } from 'node:fs';
import { PuckNet, SceneMap } from '../src/puck-net.js';
import { loadWeights } from '../src/puck-net-weights.js';
import { SecondEye, CrossCheck, Hypotheses } from '../src/second-eye.js';
import { Tracker } from '../src/tracker.js';
let failed = false;
const ok = (c, name, info) => { console.log(`${c ? 'PASS' : 'FAIL'} ${name}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); if (!c) failed = true; };

// 밝은 바닥에 짙은 원(퍽)과 파란 띠(테이프) 그림. W×H 픽셀
const W = 240, H = 130;
function scene({ puck, tape = null, floor = [205, 200, 192], color = [38, 38, 42] }) {
  const d = new Uint8ClampedArray(W * H * 4); let s = 7; const noise = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s % 9) - 4; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4; let c = floor;
    if (tape && Math.abs(x - tape.x) < 16 && Math.abs(y - tape.y) < 4) c = [35, 70, 190];
    if (puck && Math.hypot(x - puck.x, y - puck.y) < 6) c = color;
    for (let q = 0; q < 3; q++) d[p + q] = c[q] + noise();
    d[p + 3] = 255;
  }
  return { data: d, W, H };
}
const puckModel = { r: 38, g: 38, b: 42, area: Math.PI * 36 }, stickModel = { r: 35, g: 70, b: 190, area: 200 };

// 1) 빠른 계산(WebAssembly)과 자바스크립트 계산이 같은 값을 낸다
{
  const M = loadWeights(), js = new PuckNet(M, { wasm: false }), wa = new PuckNet(M), m = new SceneMap().build(scene({ puck: { x: 90, y: 60 } }), null, puckModel, stickModel, 6);
  const a = Float32Array.from(js.run(m.out, m.w, m.h).out), b = wa.run(m.out, m.w, m.h).out; let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
  ok(wa.fast && !js.fast && a.length === b.length && d < 1e-3, 'E1 the fast (WebAssembly) and the plain JavaScript network give the same numbers', { fast: wa.fast, maxDiff: d });
}

// 앱과 같은 꼴의 입력: 처리 좌표 = 그림 좌표, 바닥 좌표 = 0~1
const mapping = { toUV: (x, y) => [x / W, y / H], toPx: (u, v) => [u * W, v * H] };
const frame = (o, blobs = []) => [{ roi: { x0: 0, y0: 0, sx: 1, sy: 1, ...scene(o) }, bgY: null, bgUnk: null, seedPuck(x, y) { this.seeded = [x, y]; } }, { floor: { mapping }, puckCandidates: blobs.map(([cx, cy]) => ({ cx, cy, base: 0.8 })) }];
const settings = { puckModel, stickModel }, at = (v) => [Math.round(v.pos.x * W), Math.round(v.pos.y * H)];

// 2) 두 눈이 같은 퍽을 보면 기존 자리 그대로, 확실한 자리로
{
  const eye = new SecondEye(), tr = new Tracker(); let v; eye.seed(60, 60);
  for (let i = 0; i < 20; i++) { const x = 60 + i * 2, t = 1000 + i * 33; tr.update({ u: x / W, v: 60 / H }, t); v = eye.step(...frame({ puck: { x, y: 60 } }, [[x, 60]]), settings, tr, t); }
  ok(v.state === 'tracked' && v.confident && !v.second && v.pos === tr.pos && v.seq === tr.seq, 'E2 both eyes on the same puck: the usual position is kept and it is sure', { at: at(v), sure: v.confident });
}

// 3) 기존 인식이 엉뚱한 곳에 붙들려 있으면: 그 자리를 확실하다고 하지 않고, 진짜 퍽 자리를 쓴다. 기존 인식은 건드리지 않는다
{
  const eye = new SecondEye(), tr = new Tracker(); let v, vis, sure = 0; eye.seed(60, 60);
  for (let i = 0; i < 20; i++) { const x = 60 + i * 2, t = 1000 + i * 33, args = frame({ puck: { x, y: 60 } }, [[x, 60]]); vis = args[0]; tr.update({ u: 200 / W, v: 100 / H }, t); v = eye.step(...args, settings, tr, t); if (v.confident) sure++; }
  ok(Math.abs(at(v)[0] - 98) <= 4 && v.second && sure === 0 && !vis.seeded && Math.abs(tr.pos.x * W - 200) < 1, 'E3 when the usual eye is stuck elsewhere that place is never called sure, the real puck is used, and the usual eye is left alone', { at: at(v), sure });
}

// 4) 맞춰 보기 규칙
{
  const a = (x, net, extra = {}) => ({ state: 'tracked', x, y: 0, net, sure: true, ...extra }), b = (x, net, gap = 5, extra = {}) => ({ state: 'tracked', x, y: 0, net, gap, sure: true, ...extra });
  const c = new CrossCheck(5), r = []; for (let i = 0; i < 4; i++) r.push(c.step(a(0, 2), b(2, 2)).sure);
  const far = new CrossCheck(5), f = []; for (let i = 0; i < 4; i++) f.push(far.step(a(0, -1), b(100, 2.5)).by);
  const near = new CrossCheck(5), n = []; for (let i = 0; i < 6; i++) n.push(near.step(a(0, -0.5), b(20, 0.6)).by);
  const gone = new CrossCheck(5).step({ state: 'lost', net: -5 }, b(50, 0.5, 1));
  ok(r.join() === 'false,false,true,true' && f.join() === 'a,a,b,b' && n.every((x) => x === 'a') && gone.state === 'predicted', 'E4 agreeing three frames is sure; the second eye takes over only after three clear wins, and needs more when the two are close (stick heel)', { r, f, n, gone: gone.state });
}

// 4-3) 기존 자리가 짐작(예측, 날에 가려 이어 붙인 자리)일 때 두 번째 눈이 퍽을 보고 있으면 본 자리를 쓴다. 안 보고 있으면 짐작 그대로
{
  const b = (net, state = 'tracked') => ({ state, x: 6, y: 0, net, gap: 5, sure: false }), a = (state, guess) => ({ state, guess, x: 0, y: 0, net: -5, sure: false }), by = (p, q) => new CrossCheck(5).step(p, q).by;
  const r = [by(a('predicted', false), b(1)), by(a('tracked', true), b(1)), by(a('tracked', true), b(1, 'predicted')), by(a('tracked', true), b(-0.5)), by(a('tracked', false), b(1))];
  ok(r.join() === 'b,b,a,a,a', 'E8 when the usual place is only a guess and the second eye really sees the puck close by, the seen place is used', r);
}

// 4-2) 둘이 같은 자리라도 망이 퍽으로 보지 않으면 확실하지 않다. 어긋났다 다시 만난 뒤에는 더 오래 같아야 한다
{
  const a = { state: 'tracked', x: 0, y: 0, net: 0, sure: true }, b = (x, net) => ({ state: 'tracked', x, y: 0, net, gap: 5, sure: true });
  const c = new CrossCheck(5); let weak = 0; for (let i = 0; i < 10; i++) weak += c.step(a, b(1, 0.2)).sure ? 1 : 0;
  const d = new CrossCheck(5); for (let i = 0; i < 5; i++) d.step(a, b(1, 2)); d.step(a, b(60, 0)); let wait = 0; while (!d.step(a, b(1, 2)).sure && wait < 50) wait++;
  ok(weak === 0 && wait === 7, 'E4b the same place is not sure unless the network also sees a puck there, and meeting again takes longer', { weak, wait });
}

// 4-4) 방향을 꺾는 순간 (2026-12-22 집 녹화): 기존 자리는 짐작이고 둘레가 빈 바닥이면, 앞 자리 곁에서 퍽을 보고 있는 두 번째 눈으로 바로. 점수가 낮거나 앞 자리에서 멀면 그대로
{
  const a = (extra) => ({ state: 'tracked', guess: true, blind: true, from: [0, 0], x: 40, y: 0, net: -5, sure: false, ...extra }), b = (x, net, state = 'tracked') => ({ state, x, y: 0, net, gap: 5, sure: false }), by = (p, q) => new CrossCheck(5).step(p, q).by;
  const r = [by(a(), b(5, 0.7)), by(a({ blind: false }), b(5, 0.7)), by(a(), b(5, 0.1)), by(a(), b(80, 0.7)), by(a(), b(5, 0.7, 'predicted'))];
  ok(r.join() === 'b,a,a,a,a', 'E9 when the usual place is a guess over empty floor, the puck the second eye sees next to the last seen place is used at once', r);
}

// 4-5) 퍽이 판 밖에 있거나 잃은 동안: 옆으로 선 날만큼의 점수(0~0.6)로는 퍽이라 하지 않는다. 뚜렷하거나 꼼짝 않는 것은 받는다
{
  const b = (net) => ({ state: 'tracked', x: 100, y: 0, net, gap: 5, sure: true }), lost = (net, still = false) => new CrossCheck(5).step({ state: 'lost', net: -5, still }, b(net)).state;
  const away = (net, still = false) => { const c = new CrossCheck(5); let r; for (let i = 0; i < 8; i++) r = c.step({ state: 'predicted', x: 0, y: 0, net: -5, away: true, still, sure: false }, b(net)); return r.by; };
  const r = [lost(0.5), lost(2), lost(0.5, true), away(0.5), away(2), away(0.5, true)];
  ok(r.join() === 'predicted,tracked,tracked,a,b,b', 'E10 while the puck is off the board a weak look-alike (an edge-on blade) is not taken for it, a clear or resting one is', r);
}

// 4-6) 게임 화면(play/v1)은 두 번째 눈까지 확인한 자리(puckView)를 받는다. 1차 추적기의 tracker.pos 를 바로 쓰지 않는다 (12/19~12/22 에 그랬다)
{
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), fn = src.slice(src.indexOf('function v1Frame()'), src.indexOf('function paintV1Cover'));
  ok(fn.length > 500 && /const p = puckView\.pos/.test(fn) && !/[^.\w]tracker\.pos/.test(fn.replace(/\/\/.*$/gm, '')), 'E11 the game screens get the checked puck position, not the raw one');
}

// 5) 판 밖의 퍽을 판 끝에 붙이지 않는다
{
  const eye = new SecondEye(), tr = new Tracker(), m = { toUV: (x, y) => [x / W, (y - 70) / 60], toPx: (u, v) => [u * W, v * 60 + 70] }; let v; eye.seed(60, 30);
  for (let i = 0; i < 12; i++) { const args = frame({ puck: { x: 60 + i * 2, y: 30 } }, [[60 + i * 2, 30]]); args[1].floor = { mapping: m }; tr.update(null, 1000 + i * 33); v = eye.step(...args, settings, tr, 1000 + i * 33); }
  ok(v.state !== 'tracked' && !v.confident, 'E5 a puck outside the play area is not pulled onto its edge', { state: v.state });
}

// 6) 느린 기기, 쓸 수 없는 입력: 기존 추적기를 그대로 돌려준다
{
  const eye = new SecondEye(), tr = new Tracker(); tr.update({ u: 0.5, v: 0.5 }, 1000);
  const none = eye.step({ roi: null }, { floor: { mapping } }, settings, tr, 1000) === tr;
  for (let i = 0; i < 200; i++) eye._pace(40);
  ok(none && eye.off && eye.step(...frame({ puck: { x: 60, y: 60 } }), settings, tr, 1033) === tr, 'E6 a slow device or a missing picture falls back to the usual tracker', { off: eye.off });
}

// 7) 가설 추적: 한 장 튄 봉우리로 옮겨 가지 않고, 안 보이는 동안은 '봤다'고 하지 않는다
{
  const h = new Hypotheses(5); h.seed(50, 50, 0); let r;
  for (let i = 1; i < 8; i++) r = h.step([{ x: 50 + i * 3, y: 50, s: 2.5 }], [], i * 33);
  const jump = h.step([{ x: 180, y: 90, s: 3 }, { x: 74, y: 50, s: 1.5 }], [], 8 * 33), hid = h.step([], [], 9 * 33);
  ok(r.state === 'tracked' && Math.abs(jump.x - 74) < 3 && hid.state === 'predicted', 'E7 one stray peak does not take the puck away; an unseen puck is only predicted', { jump: Math.round(jump.x), hidden: hid.state });
}
console.log(failed ? '\nSOME SECOND EYE TESTS FAILED' : '\nALL SECOND EYE TESTS PASSED');
process.exit(failed ? 1 : 0);
