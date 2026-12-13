// 드릴 영상 시험 도구 모음 (Node 만): PNG 읽고 쓰기, 프레임 묶음, 그림 그리기, 영역 계산
import zlib from 'node:zlib';
import fs from 'node:fs';

// 작업 폴더: 받은 영상 프레임(clips/, frames/)과 결과(out/)가 놓이는 곳. 저장소 밖에 둔다 (영상 프레임은 저장소에 올리지 않는다).
// 환경 변수 DRILL_DIR 로 정한다. clips.json 은 이 폴더(tools/video-replay)의 것을 쓴다.
import os from 'node:os';
import { fileURLToPath } from 'node:url';
export const HERE = fileURLToPath(new URL('.', import.meta.url)).replace(/\\/g, '/');
export const REPO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/');
export const DIR = (process.env.DRILL_DIR || os.tmpdir() + '/puck-drill-video').replace(/\\/g, '/').replace(/\/?$/, '/');
export const CLIPS = HERE + 'clips.json';

// ---------- PNG ----------
export function decodePng(buf) {
  let p = 8, W = 0, H = 0, ct = 6;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('png: only 8-bit non-interlaced'); }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : ct === 0 ? 1 : 0;
  if (!bpp) throw new Error('png: color type ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = W * bpp;
  const out = new Uint8ClampedArray(W * H * 4), cur = new Uint8Array(stride), prev = new Uint8Array(stride);
  for (let y = 0, q = 0; y < H; y++) {
    const f = raw[q++];
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = raw[q++];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
    for (let x = 0, o = y * W * 4; x < W; x++, o += 4) {
      if (bpp === 1) { out[o] = out[o + 1] = out[o + 2] = cur[x]; out[o + 3] = 255; }
      else { out[o] = cur[x * bpp]; out[o + 1] = cur[x * bpp + 1]; out[o + 2] = cur[x * bpp + 2]; out[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255; }
    }
    prev.set(cur);
  }
  return { width: W, height: H, data: out };
}

export function encodePng({ width: W, height: H, data }) {
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0, q = 0, p = 0; y < H; y++) { raw[q++] = 0; for (let x = 0; x < W; x++, p += 4) { raw[q++] = data[p]; raw[q++] = data[p + 1]; raw[q++] = data[p + 2]; } }
  const chunk = (type, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(type, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)) >>> 0, 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- 프레임 묶음 (.pack): [4바이트 머리 길이][머리 JSON][PNG ...] ----------
export function writePack(file, head, pngs) {
  let off = 0;
  head.frames = head.frames.map((f, k) => { const o = { ...f, off, len: pngs[k].length }; off += pngs[k].length; return o; });
  const hb = Buffer.from(JSON.stringify(head), 'utf8'), lb = Buffer.alloc(4); lb.writeUInt32LE(hb.length, 0);
  fs.writeFileSync(file, Buffer.concat([lb, hb, ...pngs]));
}
export function readPack(file) {
  const buf = fs.readFileSync(file), hl = buf.readUInt32LE(0), head = JSON.parse(buf.toString('utf8', 4, 4 + hl)), base = 4 + hl;
  return { head, frame: (k) => decodePng(buf.subarray(base + head.frames[k].off, base + head.frames[k].off + head.frames[k].len)) };
}

// ---------- 영역 계산 (Vision._readRoi 와 같은 셈) ----------
export function procSize(PW, vw, vh) { return { PW, PH: Math.max(60, Math.round(PW * vh / vw)) }; }
export function roiSpec(quadN, PW, vw, vh) {
  const { PH } = procSize(PW, vw, vh);
  const xs = quadN.map((p) => p[0] * PW), ys = quadN.map((p) => p[1] * PH);
  let x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2);
  let x1 = Math.min(PW, Math.ceil(Math.max(...xs)) + 2), y1 = Math.min(PH, Math.ceil(Math.max(...ys)) + 2);
  x0 = Math.min(x0, PW - 2); y0 = Math.min(y0, PH - 2); x1 = Math.max(x1, x0 + 2); y1 = Math.max(y1, y0 + 2);
  const rw = x1 - x0, rh = y1 - y0;
  let s = Math.min(Math.sqrt((PW * PH) / (rw * rh)), 3, vw / PW, vh / PH);
  s = Math.max(1, Math.floor(s * 4) / 4);
  const W = Math.max(2, Math.round(rw * s)), H = Math.max(2, Math.round(rh * s)), kx = vw / PW, ky = vh / PH;
  const src = { sx: x0 * kx, sy: y0 * ky, sw: rw * kx, sh: rh * ky };
  return { PW, PH, x0, y0, x1, y1, W, H, s, src, smooth: src.sw / W >= 3 && src.sh / H >= 3 };
}

/** 넓이 평균으로 줄이기 (화면 전체를 처리 해상도로: 등록·자동 맞춤용) */
export function shrink(img, W, H) {
  const { width: sw, height: sh, data: s } = img, out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const ya = Math.floor((y * sh) / H), yb = Math.max(ya + 1, Math.floor(((y + 1) * sh) / H));
    for (let x = 0; x < W; x++) {
      const xa = Math.floor((x * sw) / W), xb = Math.max(xa + 1, Math.floor(((x + 1) * sw) / W));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = ya; yy < yb; yy++) for (let xx = xa, p = (yy * sw + xa) * 4; xx < xb; xx++, p += 4) { r += s[p]; g += s[p + 1]; b += s[p + 2]; n++; }
      const o = (y * W + x) * 4; out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255;
    }
  }
  return { width: W, height: H, data: out };
}

// ---------- 그림 ----------
export function canvas(W, H, fill = [30, 30, 30]) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = fill[0]; data[i * 4 + 1] = fill[1]; data[i * 4 + 2] = fill[2]; data[i * 4 + 3] = 255; }
  return { width: W, height: H, data };
}
export function px(img, x, y, c, a = 1) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
  const o = (y * img.width + x) * 4, d = img.data;
  d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a;
}
export function blit(dst, src, dx, dy, k = 1) {
  for (let y = 0; y < src.height * k; y++) for (let x = 0; x < src.width * k; x++) {
    const X = dx + x, Y = dy + y;
    if (X < 0 || Y < 0 || X >= dst.width || Y >= dst.height) continue;
    const p = (Math.floor(y / k) * src.width + Math.floor(x / k)) * 4, o = (Y * dst.width + X) * 4;
    dst.data[o] = src.data[p]; dst.data[o + 1] = src.data[p + 1]; dst.data[o + 2] = src.data[p + 2];
  }
}
export function ring(img, cx, cy, r, c, w = 1) {
  const n = Math.max(12, Math.ceil(r * 7));
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; for (let j = 0; j < w; j++) px(img, cx + (r + j) * Math.cos(a), cy + (r + j) * Math.sin(a), c); }
}
export function line(img, x0, y0, x1, y1, c) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1;
  for (let k = 0; k <= n; k++) px(img, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c);
}
export function rect(img, x0, y0, x1, y1, c) { line(img, x0, y0, x1, y0, c); line(img, x1, y0, x1, y1, c); line(img, x1, y1, x0, y1, c); line(img, x0, y1, x0, y0, c); }
export function cross(img, cx, cy, r, c) { line(img, cx - r, cy, cx + r, cy, c); line(img, cx, cy - r, cx, cy + r, c); }
const FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  '.': '000000000000010', '-': '000000111000000', ' ': '000000000000000', T: '111010010010010', P: '111101111100100', L: '100100100100111', J: '001001001101111', D: '110101101101110', B: '110101110101110', S: '111100111001111', X: '101101010101101', M: '101111111101101', O: '111101101101111', K: '101110100110101', ':': '000010000010000', '%': '101001010100101' };
export function text(img, x, y, str, c = [255, 255, 255], k = 2, bg = [0, 0, 0]) {
  str = String(str).toUpperCase();
  if (bg) for (let yy = -1; yy < 5 * k + 1; yy++) for (let xx = -1; xx < str.length * 4 * k; xx++) px(img, x + xx, y + yy, bg);
  for (let i = 0; i < str.length; i++) { const g = FONT[str[i]] || FONT[' ']; for (let j = 0; j < 15; j++) if (g[j] === '1') for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) px(img, x + i * 4 * k + (j % 3) * k + a, y + Math.floor(j / 3) * k + b, c); }
}
export function savePng(file, img) { fs.writeFileSync(file, encodePng(img)); }
