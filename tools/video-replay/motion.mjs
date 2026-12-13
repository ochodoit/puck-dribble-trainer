// 추적 결과로 퍽 움직임 재기: node motion.mjs <clip...> [--tag t]
// 좌우 폭, 앞뒤 폭, 방향 바꿈(터치) 횟수, 속도. 길이는 퍽 지름(7.6cm)과 등록 크기로 어림한 바닥 폭으로 환산
import fs from 'node:fs';
import { DIR, CLIPS } from './lib.mjs';
const args = process.argv.slice(2), ti = args.indexOf('--tag'), tag = ti >= 0 ? '.' + args[ti + 1] : '';
const CL = JSON.parse(fs.readFileSync(CLIPS, 'utf8'));
const names = args.filter((a, i) => !a.startsWith('--') && i !== ti + 1 || ti < 0 && !a.startsWith('--'));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const out = {};
for (const name of names.length ? names : Object.keys(CL)) {
  const f = DIR + 'out/' + name + tag + '.rows.json'; if (!fs.existsSync(f)) continue;
  const rows = JSON.parse(fs.readFileSync(f, 'utf8')), reg = JSON.parse(fs.readFileSync(DIR + 'clips/' + name + '.reg.json', 'utf8'));
  // 바닥 폭 어림 (m): 영역 가운데 폭(처리 px) / 퍽 지름(처리 px) x 0.076
  const quad = CL[name].quad, PW = reg.pw, midW = ((quad[1][0] - quad[0][0]) + (quad[2][0] - quad[3][0])) / 2 * PW;
  const diam = 2 * Math.sqrt(reg.settings.puckModel.area / Math.PI), widthM = midW / diam * 0.076;
  const ok = rows.filter((r) => r.state === 'tracked' && r.uv);
  const us = ok.map((r) => r.uv[0]), vs = ok.map((r) => r.uv[1]);
  // 좌우 방향 바꿈: 직전 꼭짓점에서 바닥 폭의 6% 넘게 움직인 뒤 방향이 바뀌면 한 번
  let turns = 0, ext = null, dir = 0, amps = [], last = null, dist = 0, tsum = 0; const sp = [];
  for (const r of ok) {
    const u = r.uv[0];
    if (last && r.t - last.t < 0.12) { const d = Math.hypot(r.uv[0] - last.uv[0], r.uv[1] - last.uv[1]); dist += d; tsum += r.t - last.t; sp.push(d / (r.t - last.t)); }
    last = r;
    if (ext === null) { ext = u; continue; }
    if (dir === 0) { if (Math.abs(u - ext) > 0.06) dir = Math.sign(u - ext), ext = u; continue; }
    if ((u - ext) * dir > 0) ext = u; else if (Math.abs(u - ext) > 0.06) { turns++; amps.push(Math.abs(u - ext)); dir = -dir; ext = u; }
  }
  const dur = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;
  out[name] = { drill: CL[name].drill, floorWidthM: +widthM.toFixed(2), uRange: +(q(us, 0.97) - q(us, 0.03)).toFixed(2), vRange: +(q(vs, 0.97) - q(vs, 0.03)).toFixed(2),
    widthCm: Math.round((q(us, 0.97) - q(us, 0.03)) * widthM * 100), turnsPerSec: +(turns / dur).toFixed(2), meanSpeedMps: +(dist / Math.max(0.01, tsum) * widthM).toFixed(2), p90SpeedMps: +(q(sp, 0.9) * widthM).toFixed(2), tracked: +(ok.length / rows.length).toFixed(2) };
  console.log(name.padEnd(6), JSON.stringify(out[name]));
}
fs.writeFileSync(DIR + 'out/motion' + tag + '.json', JSON.stringify(out, null, 1));
