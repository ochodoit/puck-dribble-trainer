// 블렌더가 그린 그림을 사이트용으로 묶는다 (Playwright Chromium 사용)
// 사용: node docs/room-art/pack.mjs items  <물건 폴더> <자석 폴더>   -> img/room/<물건>.webp, mag-<자석>.webp, src/room-sizes.js
//       node docs/room-art/pack.mjs letters <글자 폴더>            -> img/room/let-<벌>-<색>.webp
//       node docs/room-art/pack.mjs spin   <물건 폴더>              -> img/room/spin/<물건>.webp (서른 장을 6 x 5칸 한 장으로)
//       node docs/room-art/pack.mjs room   <방 그림 png>            -> img/room/room.webp, thumb.webp (시작 화면의 작은 방: 액자 자리만 오림)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), OUT = join(ROOT, 'img/room'), [what, A, B] = process.argv.slice(2);
if (!['items', 'letters', 'spin', 'room'].includes(what) || !A || (what === 'items' && !B)) { console.error('사용법은 파일 맨 위에 있습니다'); process.exit(1); }
fs.mkdirSync(join(OUT, 'spin'), { recursive: true });
const b = await chromium.launch(), p = await b.newPage();
const url = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const put = (name, d) => { const f = join(OUT, name); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log(name, Math.round(fs.statSync(f).size / 1024), 'KB'); };
/** 그림 한 장: 폭 w 로 줄이고, shade 면 [색, 번짐, 가로, 세로] 그림자, crop 이면 [x, y, w, h] 만 */
const one = (src, w, q, shade = null, crop = null) => p.evaluate(async ([src, w, q, shade, crop]) => {
  const i = new Image(); i.src = src; await i.decode(); const [x, y, cw, ch] = crop || [0, 0, i.width, i.height], c = document.createElement('canvas'); c.width = w; c.height = Math.round((ch * w) / cw);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (shade) [g.shadowColor, g.shadowBlur, g.shadowOffsetX, g.shadowOffsetY] = shade;
  g.drawImage(i, x, y, cw, ch, 0, 0, c.width, c.height); return c.toDataURL('image/webp', q);
}, [src, w, q, shade, crop]);

if (what === 'room') {
  put('room.webp', await one(url(A), 1672, 0.87));
  put('thumb.webp', await one(url(A), 480, 0.84, null, [590, 100, 560, 448]));
} else if (what === 'items') {
  const items = JSON.parse(fs.readFileSync(join(A, 'items.json'), 'utf8')), mags = JSON.parse(fs.readFileSync(join(B, 'magnets.json'), 'utf8'));
  for (const [id, s] of Object.entries(items)) { const k = 13; put(`${id}.webp`, await one(url(join(A, `${id}.png`)), Math.round(s.w * k), 0.9, ['rgba(84,44,14,.44)', k * 0.7, k * 0.85, k * 0.55])); }
  for (const [id, s] of Object.entries(mags)) { const k = 22; put(`mag-${id}.webp`, await one(url(join(B, `mag-${id}.png`)), Math.round(s.w * k), 0.9, ['rgba(20,34,58,.42)', k * 0.42, k * 0.26, k * 0.34])); }
  const sizes = { ...items, ...Object.fromEntries(Object.entries(mags).map(([k, v]) => [`mag-${k}`, v])) };
  for (const v of Object.values(sizes)) if (!v.hang) delete v.hang;
  fs.writeFileSync(join(ROOT, 'src/room-sizes.js'), `// 방에 놓이는 물건과 자석 그림의 크기(cm), 바닥과 가운데 자리(0~1), hang 은 고리에 거는 메달. 블렌더가 적은 것 (docs/room-art)\nexport const SIZES = ${JSON.stringify(sizes)};\n`);
} else if (what === 'letters') {
  for (const f of fs.readdirSync(A).filter((n) => /^let-[a-z]+-[a-z]+\.png$/.test(n))) put(f.replace('.png', '.webp'), await one(url(join(A, f)), 1100, 0.74, ['rgba(20,34,58,.45)', 5.5, 3, 5]));
} else {
  for (const id of Object.keys(JSON.parse(fs.readFileSync(join(A, 'items.json'), 'utf8')))) {
    const list = Array.from({ length: 30 }, (_, i) => join(A, 'spin', `${id}-${String(i).padStart(2, '0')}.png`)); if (!list.every((f) => fs.existsSync(f))) { console.log('서른 장이 아직 없음:', id); continue; }
    // 유리는 잔무늬가 많아 무겁다: 240 KB 안쪽이 될 때까지 품질을 조금씩 낮춘다
    put(`spin/${id}.webp`, await p.evaluate(async (list) => {
      const N = 300, c = document.createElement('canvas'); c.width = N * 6; c.height = N * 5; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      for (const [n, s] of list.entries()) { const i = new Image(); i.src = s; await i.decode(); g.drawImage(i, (n % 6) * N, Math.floor(n / 6) * N, N, N); }
      let d = ''; for (const q of [0.82, 0.74, 0.66, 0.58, 0.5]) { d = c.toDataURL('image/webp', q); if (d.length * 0.75 < 240 * 1024) break; } return d;
    }, list.map(url)));
  }
}
await b.close();
