// 방 그림의 세모 깃발을 지우고 네모난 깃발 두 장을 건다 (2026-12-29 운영자: 목표 글자가 잘 보이게)
// 사용: node docs/room-art/flags.mjs <방 그림 png> <flags.py 가 그린 폴더> <나올 방 그림 png>
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { FLAGS } from '../../src/room-flag.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const [ROOM, DIR, OUT] = process.argv.slice(2); if (!OUT) { console.error('사용법은 파일 맨 위에 있습니다'); process.exit(1); }
/** 지울 세모 깃발 (그림자까지) */
const OLD = [[[1455, 72], [1664, 42], [1668, 66], [1476, 216], [1456, 216]], [[1482, 182], [1666, 156], [1670, 182], [1504, 304], [1480, 304]]];
const url = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const b = await chromium.launch(), p = await b.newPage();
const d = await p.evaluate(async ({ room, pics, OLD, FLAGS }) => {
  const load = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; }, bg = await load(room), c = document.createElement('canvas'); c.width = bg.width; c.height = bg.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bg, 0, 0);
  // 벽 메우기: 가장자리의 색을 안으로 부드럽게 (라플라스), 벽의 결만큼 아주 옅은 알갱이
  const X = 1440, Y = 30, W = c.width - X, H = 290, m = document.createElement('canvas'); m.width = W; m.height = H; const q = m.getContext('2d'); for (const P of OLD) { q.beginPath(); for (const [x, y] of P) q.lineTo(x - X, y - Y); q.closePath(); q.fill(); q.lineWidth = 6; q.stroke(); }
  const hole = q.getImageData(0, 0, W, H).data, im = g.getImageData(X, Y, W, H), px = im.data, v = new Float32Array(W * H * 3), inside = []; for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) v[i * 3 + k] = px[i * 4 + k]; if (hole[i * 4 + 3] > 8) inside.push(i); }
  let avg = [0, 0, 0], n = 0; for (let i = 0; i < W * H; i++) if (hole[i * 4 + 3] <= 8 && i % W < 60) { for (let k = 0; k < 3; k++) avg[k] += v[i * 3 + k]; n++; } for (const i of inside) for (let k = 0; k < 3; k++) v[i * 3 + k] = avg[k] / n;
  for (let t = 0; t < 2600; t++) for (const i of inside) { const x = i % W, y = (i / W) | 0; for (let k = 0; k < 3; k++) { const a = v[(y ? i - W : i + W) * 3 + k] + v[(y < H - 1 ? i + W : i - W) * 3 + k] + v[(x ? i - 1 : i + 1) * 3 + k] + v[(x < W - 1 ? i + 1 : i - 1) * 3 + k]; v[i * 3 + k] += 1.9 * (a / 4 - v[i * 3 + k]); } }
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2.4; for (const i of inside) { const r = rnd(); for (let k = 0; k < 3; k++) px[i * 4 + k] = Math.max(0, Math.min(255, v[i * 3 + k] + r)); } g.putImageData(im, X, Y);
  // 깃발 걸기: 세로 줄은 곧게, 위아래 변은 벽을 따라 기울게. 두 배로 그려 줄인다
  const K = 4, big = document.createElement('canvas'); big.width = W * K; big.height = 380 * K; const s = big.getContext('2d'); s.imageSmoothingQuality = 'high';
  for (const f of FLAGS) { const pic = await load(pics[f.id]), pad = 20 / 1240, n = Math.round((f.x1 - f.x0) * K); for (let i = -Math.round(n * pad); i < n * (1 + pad); i++) { const t = i / n, top = f.left[0] + (f.right[0] - f.left[0]) * t, low = f.left[1] + (f.right[1] - f.left[1]) * t, grow = (low - top) * (20 / 600), sx = 20 + t * 1200; s.drawImage(pic, Math.max(0, sx), 0, 1.2, 640, (f.x0 - X) * K + i, (top - grow) * K, 1.3, (low - top + grow * 2) * K); } }
  g.save(); g.shadowColor = 'rgba(92,48,20,.55)'; g.shadowBlur = 7; g.shadowOffsetX = 4; g.shadowOffsetY = 6; g.imageSmoothingQuality = 'high'; g.drawImage(big, X, 0, W, 380); g.restore();
  return c.toDataURL('image/png');
}, { room: url(ROOM), pics: { a: url(join(DIR, 'flag-a.png')), b: url(join(DIR, 'flag-b.png')) }, OLD, FLAGS });
fs.writeFileSync(OUT, Buffer.from(d.split(',')[1], 'base64')); console.log(OUT); await b.close();
