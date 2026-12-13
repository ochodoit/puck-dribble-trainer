// 기준 궤적 만들기 (엔진과 다른 방법, 앞뒤 프레임을 다 보고 정함): node ref.mjs <clip...>
//  1) 화소마다 시간 중앙값 = 배경 (바닥, 놓여 있는 장애물 퍽, 선). 2) 배경에서 퍽 색 쪽으로 간 정도 S.
//  3) 퍽 크기 상자 안 평균 - 둘레 고리 평균 = 외따로 있는 퍽 모양 점수. 4) 프레임마다 후보 몇 개 + '안 보임' 을 비터비로 이어 가장 그럴듯한 길.
import fs from 'node:fs';
import { DIR, CLIPS, REPO, readPack } from './lib.mjs';
const CL = JSON.parse(fs.readFileSync(CLIPS, 'utf8'));
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const name of names.length ? names : Object.keys(CL)) {
  if (!fs.existsSync(DIR + 'clips/' + name + '.pack')) continue;
  const reg = JSON.parse(fs.readFileSync(DIR + 'clips/' + name + '.reg.json', 'utf8')), pack = readPack(DIR + 'clips/' + name + '.pack'), head = pack.head;
  const W = head.W, H = head.H, N = head.frames.length, NP = W * H, pm = reg.settings.puckModel;
  const s = W / (head.roi.x1 - head.roi.x0), rP = Math.sqrt(pm.area / Math.PI) * s, flat = CL[name].flat || 0.6;
  const a = Math.max(1, Math.round(rP / Math.sqrt(flat) * 0.8)), b = Math.max(1, Math.round(rP * Math.sqrt(flat) * 0.8));
  const a2 = Math.round(a * 1.6) + 1, b2 = Math.round(b * 1.6) + 1, a3 = Math.round(a * 2.4) + 2, b3 = Math.round(b * 2.4) + 2;
  // 1) 배경: 25장 고르게 뽑아 화소마다 채널별 중앙값
  const M = Math.min(25, N), pick = [...Array(M)].map((_, i) => Math.floor((i + 0.5) * N / M)), smp = pick.map((k) => pack.frame(k).data);
  const B = new Uint8Array(NP * 3), tmp = new Uint8Array(M);
  for (let i = 0; i < NP; i++) for (let c = 0; c < 3; c++) { for (let m = 0; m < M; m++) tmp[m] = smp[m][i * 4 + c]; const t = Array.from(tmp).sort((x, y) => x - y); B[i * 3 + c] = t[M >> 1]; }
  // 퍽의 진짜 색 방향: 등록 색이 바닥과 섞였어도 '배경 -> 퍽' 방향만 쓰고 길이는 넉넉히 (1.3 까지)
  const S = new Float32Array(NP), I = new Float64Array((W + 1) * (H + 1));
  const box = (x0, y0, x1, y1) => { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1); const n = (x1 - x0 + 1) * (y1 - y0 + 1); return n > 0 ? [I[(y1 + 1) * (W + 1) + x1 + 1] - I[y0 * (W + 1) + x1 + 1] - I[(y1 + 1) * (W + 1) + x0] + I[y0 * (W + 1) + x0], n] : [0, 0]; };
  const cands = [];
  for (let k = 0; k < N; k++) {
    const d = pack.frame(k).data;
    for (let i = 0; i < NP; i++) {
      const br = B[i * 3], bg = B[i * 3 + 1], bb = B[i * 3 + 2], mr = pm.r - br, mg = pm.g - bg, mb = pm.b - bb, mm = mr * mr + mg * mg + mb * mb;
      if (mm < 40 * 40) { S[i] = 0; continue; }
      const t = ((d[i * 4] - br) * mr + (d[i * 4 + 1] - bg) * mg + (d[i * 4 + 2] - bb) * mb) / mm;
      // 방향에서 벗어난 정도(다른 색 물체: 살색, 빨간 신발)는 깎는다
      const ex = d[i * 4] - br - t * mr, ey = d[i * 4 + 1] - bg - t * mg, ez = d[i * 4 + 2] - bb - t * mb, off = Math.sqrt((ex * ex + ey * ey + ez * ez) / mm);
      S[i] = Math.max(0, Math.min(1.3, t) - off);
    }
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += S[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    const R = new Float32Array(NP);
    for (let y = b; y < H - b; y++) for (let x = a; x < W - a; x++) {
      const [si, ni] = box(x - a, y - b, x + a, y + b), [s2, n2] = box(x - a2, y - b2, x + a2, y + b2), [s3, n3] = box(x - a3, y - b3, x + a3, y + b3);
      R[y * W + x] = si / ni - (n3 > n2 ? (s3 - s2) / (n3 - n2) : 0);
    }
    const list = [], used = [];
    for (let it = 0; it < 14; it++) {
      let bi = -1, bv = 0.22;
      for (let i = 0; i < NP; i++) if (R[i] > bv) { const x = i % W, y = (i - x) / W; if (x < 2 * a + 2 || x >= W - 2 * a - 2 || y < 4 * b + 4 || y >= H - 3 * b - 2) continue; /* 영역 테두리에 걸친 것(발)은 기준에서 뺀다 */ if (used.some(([ux, uy]) => Math.abs(ux - x) <= 2 * a + 1 && Math.abs(uy - y) <= 2 * b + 1)) continue; bv = R[i]; bi = i; }
      if (bi < 0) break;
      const x = bi % W, y = (bi - x) / W; used.push([x, y]);
      // 가운데 다듬기: 상자 안 S 무게중심
      let sx = 0, sy = 0, sw = 0; for (let yy = Math.max(0, y - b - 1); yy <= Math.min(H - 1, y + b + 1); yy++) for (let xx = Math.max(0, x - a - 1); xx <= Math.min(W - 1, x + a + 1); xx++) { const w = S[yy * W + xx]; sx += w * xx; sy += w * yy; sw += w; }
      // 외따로 있는가: 그 자리에서 S > 0.35 로 이어진 덩어리 넓이가 퍽 넓이의 2.2배를 넘으면 무엇(블레이드, 자루, 스케이트)에 붙은 것 -> 점수 절반 (뚜렷한 프레임에서 뺌)
      const exp = Math.PI * rP * rP, cap = Math.ceil(exp * 6), seen = new Set(), st = [];
      let seed = -1, sv = 0.35; for (let yy = Math.max(0, y - b); yy <= Math.min(H - 1, y + b); yy++) for (let xx = Math.max(0, x - a); xx <= Math.min(W - 1, x + a); xx++) if (S[yy * W + xx] > sv) { sv = S[yy * W + xx]; seed = yy * W + xx; }
      if (seed >= 0) { st.push(seed); seen.add(seed); }
      while (st.length && seen.size < cap) { const i = st.pop(), ix = i % W, iy = (i - ix) / W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = ix + dx, ny = iy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!seen.has(j) && S[j] > 0.35) { seen.add(j); st.push(j); } } }
      const big = seen.size > exp * 2.2;
      list.push({ x: +(sx / sw).toFixed(1), y: +(sy / sw).toFixed(1), r: +(bv * (big ? 0.5 : 1)).toFixed(2), n: seen.size });
    }
    cands.push(list);
  }
  // 4) 비터비: 상태 = 후보들 + 안 보임(-1)
  const LAM = 4, HID = 0.3 * LAM, SW = 0.6, dmax = 0.13 * W;
  const cost = [], back = [];
  for (let k = 0; k < N; k++) {
    const cs = cands[k], n = cs.length, c = new Float64Array(n + 1), bk = new Int32Array(n + 1);
    for (let j = 0; j <= n; j++) {
      const em = j < n ? -cs[j].r * LAM : -HID;
      if (k === 0) { c[j] = em; bk[j] = -1; continue; }
      const ps = cands[k - 1], pc = cost[k - 1]; let bestC = Infinity, bestI = 0;
      for (let i = 0; i <= ps.length; i++) {
        let tr;
        if (i < ps.length && j < n) { const dd = Math.hypot(ps[i].x - cs[j].x, ps[i].y - cs[j].y) / dmax; tr = dd * dd * 1.5; }
        else if (i === ps.length && j === n) tr = 0; else tr = SW;
        if (pc[i] + tr < bestC) { bestC = pc[i] + tr; bestI = i; }
      }
      c[j] = bestC + em; bk[j] = bestI;
    }
    cost.push(c); back.push(bk);
  }
  const path = new Array(N); let j = 0; { const c = cost[N - 1]; for (let i = 1; i < c.length; i++) if (c[i] < c[j]) j = i; }
  for (let k = N - 1; k >= 0; k--) { path[k] = j < cands[k].length ? cands[k][j] : null; j = back[k][j]; }
  const vis = path.filter((p) => p && p.r >= 0.55).length;
  fs.writeFileSync(DIR + 'out/' + name + '.ref.json', JSON.stringify({ rP: +rP.toFixed(2), a, b, path }));
  console.log(name.padEnd(6), 'frames', N, 'ref found', path.filter(Boolean).length, 'clear', vis, 'rP', rP.toFixed(1), 'box', a, b);
}
