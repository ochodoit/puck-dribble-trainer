// 퍽 궤적에서 좌우 스윙(꺾임점 사이 폭)을 세어 좁음, 중간, 넓음으로 나눈다 (2026-12-13, ChatGPT 와 맞춘 꺾임점 방식 시안)
// 사용: node tools/video-replay/swing.mjs <tag 또는 -> <구간...>   (MAT=1.2 이면 바닥 폭을 1.2m 매트 폭 기준으로 바꿔 센다)
// 꺾임점: 방향이 바뀌기 전까지 간 가장 먼 자리. 꺾임 확정은 직접 본 측정(이음, 애매 아님)일 때만. lost 와 300ms 넘는 공백은 처음부터.
import fs from 'node:fs';
import { DIR } from './lib.mjs';
// narrow[0] 은 일반 드릴 0.10, 퀵 핸즈처럼 빠르기를 세는 게임은 0.08 (ChatGPT 합의). depth 는 바닥 세로/가로 실제 비율,
// lateral 은 좌우 스윙으로 칠 때 좌우 폭이 그 스윙 동안 앞뒤로 움직인 폭의 몇 배여야 하는지 (세로 8자를 좌우로 세지 않게)
export const SWING = { noise: 0.015, rev: 0.025, minSwing: 0.08, narrow: [0.10, 0.25], wide: 0.45, minMs: 70, gapMs: 300, hideMs: 300, depth: 1, lateral: 1.0 };
export function detectSwings(rows, axis = 0, P = SWING) {
  let start = null, ext = null, dir = 0, tStart = 0, lastT = null, yLo = 0, yHi = 0; const out = { narrow: 0, mid: 0, wide: 0, buffer: 0, notLateral: 0, swings: [] };
  const reset = () => { start = ext = null; dir = 0; };
  const other = 1 - axis; let lastDirect = null, hiddenT = null;
  for (const x of rows) {
    const direct = x.state === 'tracked' && x.meas && !x.meas.b && !x.meas.d;
    if (x.state === 'lost' || !x.uv) { reset(); continue; }
    if (lastT != null && (x.t - lastT) * 1000 > P.gapMs) reset();
    lastT = x.t; const u = x.uv[axis], yv = x.uv[other];
    if (start === null) { if (direct) { start = ext = u; tStart = x.t; yLo = yHi = yv; } continue; }
    // hideMs 넘게 가려졌다(예측, 이음, 애매) 다시 보인 자리가 마지막으로 본 자리에서 최소 스윙 넘게 떨어져 있으면, 그 사이를 스윙으로 치지 않고 거기서 새로 시작.
    // 한두 프레임 애매한 것은 빠른 드리블에서 늘 생기므로 건너뛰지 않는다
    if (direct && hiddenT !== null && (x.t - hiddenT) * 1000 >= P.hideMs && lastDirect !== null && Math.abs(u - lastDirect) >= P.minSwing) { start = ext = u; dir = 0; tStart = x.t; yLo = yHi = yv; }
    if (direct) { hiddenT = null; lastDirect = u; } else if (hiddenT === null) hiddenT = x.t;
    yLo = Math.min(yLo, yv); yHi = Math.max(yHi, yv);
    if (dir === 0) { if (Math.abs(u - start) >= P.noise) { dir = Math.sign(u - start); ext = u; } continue; }
    const d = u - ext;
    if (Math.sign(d) === dir) { ext = dir > 0 ? Math.max(ext, u) : Math.min(ext, u); continue; }
    if (Math.abs(d) >= P.rev && direct) {
      const w = Math.abs(ext - start), ms = (x.t - tStart) * 1000;
      const lateral = w >= P.lateral * (yHi - yLo) * P.depth;
      if (w >= P.minSwing && ms >= P.minMs && !lateral) { out.notLateral++; }
      else if (w >= P.minSwing && ms >= P.minMs) { out[w >= P.wide ? 'wide' : w > P.narrow[1] ? 'mid' : w >= P.narrow[0] ? 'narrow' : 'buffer']++; out.swings.push(+w.toFixed(2)); }
      start = ext; tStart = x.t; dir = -dir; ext = u; yLo = yHi = yv;
    }
  }
  return out;
}
// 헛스윙 지키기: 가만히 있는 퍽 10초, 가려졌다 다른 자리에서 다시 잡힌 퍽은 0번이어야 한다 (배포 전 필수, ChatGPT 합의)
export function selfTest() {
  const rows = (fn, n) => Array.from({ length: n }, (_, k) => fn(k, k / 60));
  const noise = (k) => Math.sin(k * 12.9898) * 0.006;
  const still = detectSwings(rows((k, t) => ({ t, state: 'tracked', meas: {}, uv: [0.5 + noise(k), 0.5 + noise(k + 7)] }), 600));
  const hide = detectSwings(rows((k, t) => k < 60 ? { t, state: 'tracked', meas: {}, uv: [0.3 + noise(k), 0.5] }
    : k < 80 ? { t, state: 'predicted', meas: null, uv: [0.3, 0.5] }
    : { t, state: 'tracked', meas: {}, uv: [0.7 + noise(k), 0.5] }, 300));
  const real = detectSwings(rows((k, t) => ({ t, state: 'tracked', meas: {}, uv: [0.5 + 0.08 * Math.sin(t * 2 * Math.PI), 0.5] }), 600)); // 좌우 16% 폭, 1초에 한 번 왕복
  return { still: still.narrow + still.mid + still.wide + still.buffer, hidden: hide.narrow + hide.mid + hide.wide + hide.buffer, real: real.narrow };
}
if (process.argv[2] === '--selftest') { const r = selfTest(); console.log(JSON.stringify(r), r.still === 0 && r.hidden === 0 && r.real >= 18 ? 'PASS' : 'FAIL'); }
else if (process.argv[1] && process.argv[1].endsWith('swing.mjs')) {
  const tag = process.argv[2] === '-' ? '' : '.' + process.argv[2];
  for (const c of process.argv.slice(3)) {
    const rows = JSON.parse(fs.readFileSync(`${DIR}out/${c}${tag}.rows.json`, 'utf8'));
    const k = +(process.env.MAT || 0) ? JSON.parse(fs.readFileSync(`${DIR}clips/${c}.reg.json`, 'utf8')).settings.floorWidthM / +process.env.MAT : 1;
    const P = { ...SWING, narrow: [+(process.env.NARROW_MIN || SWING.narrow[0]), SWING.narrow[1]], depth: +(process.env.DEPTH || 1) };
    const o = detectSwings(rows.map((x) => (x.uv ? { ...x, uv: [x.uv[0] * k, x.uv[1] * k] } : x)), 0, P);
    console.log(c.padEnd(5), JSON.stringify({ narrow: o.narrow, mid: o.mid, wide: o.wide, buffer: o.buffer, notLateral: o.notLateral }), 'widths', o.swings.join(' '));
  }
}
