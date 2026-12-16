// 게임 판의 모습: 위에서 본 링크 얼음, 진한 테두리 하나, 고무 퍽 (2026-12-16).
// 판정 크기와 좌표는 그대로 두고 보이는 모습만 그린다.
// 얼음, 바깥, 퍽은 크기마다 한 번만 그려 두고 찍어 쓴다: 매 프레임 흐림(ctx.filter)을 쓰면 휴대폰에서 느리고, 사파리 일부는 ctx.filter 를 모른다.
import { C } from './theme.js';

const doc = typeof document === 'undefined' ? null : document;
const ice = typeof Image === 'undefined' ? null : new Image();
let iceLoaded = false;
/** 얼음 그림을 받아 둔다. 실패해도 게임은 그대로 (얼음색 바탕) */
export const iceReady = ice ? new Promise((ok) => {
  ice.onload = () => { iceLoaded = true; ok(true); }; ice.onerror = () => ok(false);
  ice.src = new URL('../img/ice-top.webp', import.meta.url).href;
}) : Promise.resolve(false);

const canvas = (w, h) => { const c = doc.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** 판 테두리와 바깥 */
export const BOARD = '#050B18';
const OUT = ['#16294A', '#0A1730'];
export const boardLine = (w) => Math.max(3, w * 0.009);
export const boardRadius = (w) => w * 0.03;

let iceCache = null, iceKey = '';
function iceTile(w, h) {
  const key = `${Math.round(w)}x${Math.round(h)}:${iceLoaded}`;
  if (key === iceKey) return iceCache;
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#F3F8FC'; x.fillRect(0, 0, c.width, c.height);
  if (iceLoaded) {
    const s = Math.max(c.width / ice.naturalWidth, c.height / ice.naturalHeight), iw = ice.naturalWidth * s, ih = ice.naturalHeight * s;
    x.imageSmoothingQuality = 'high'; x.drawImage(ice, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih);
  }
  // 가운데는 밝고 가장자리는 살짝 어둡게: 링크 조명 아래 얼음
  // 판 모양(가로, 세로)에 맞춰 늘인 타원: 세로 화면에서 동그란 조명처럼 잘려 보이지 않게
  const g = x.createRadialGradient(0, -0.04, 0.15, 0, 0, 0.74);
  g.addColorStop(0, 'rgba(255,255,255,.30)'); g.addColorStop(0.55, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(22,48,90,.26)');
  x.save(); x.translate(c.width / 2, c.height / 2); x.scale(c.width, c.height); x.fillStyle = g; x.fillRect(-0.5, -0.5, 1, 1); x.restore();
  iceKey = key; iceCache = c;
  return c;
}

/** path(ctx) 가 만든 경로 안을 얼음으로. f: 감싸는 사각형, alpha: 배경 투명도(1 = 카메라를 다 덮음) */
export function fillIce(ctx, path, f, alpha = 1) {
  if (alpha <= 0.001 || f.w < 2 || f.h < 2) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.beginPath(); path(ctx); ctx.clip();
  ctx.drawImage(iceTile(f.w, f.h), f.x, f.y, f.w, f.h);
  ctx.restore();
}

let outKey = '', outFill = null;
/** 판 바깥은 어두운 남색, 판에는 진한 테두리 선 하나. outAlpha: 바깥이 카메라를 덮는 정도 */
export function drawBoards(ctx, W, H, path, lineW, outAlpha = 1) {
  const key = `${W}x${H}`;
  if (key !== outKey) { outFill = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.62); outFill.addColorStop(0, OUT[0]); outFill.addColorStop(1, OUT[1]); outKey = key; }
  ctx.save(); ctx.lineJoin = 'round';
  if (outAlpha > 0.001) {
    ctx.save(); ctx.globalAlpha *= outAlpha;
    ctx.beginPath(); ctx.rect(0, 0, W, H); path(ctx); ctx.fillStyle = outFill; ctx.fill('evenodd'); ctx.restore();
  }
  ctx.beginPath(); path(ctx); ctx.lineWidth = lineW; ctx.strokeStyle = BOARD; ctx.stroke();
  ctx.restore();
}

export const ME_LOOK = 1.35; // 내 퍽은 판정보다 조금 크게 보인다 (옆면과 질감이 보이게). 판정 크기는 그대로
const TONE = { black: ['#3B3F46', '#1D2025', '#0C0E11', '#50555D'], red: ['#F0525A', C.red, '#8E1219', '#FF9AA0'] };
const sprites = new Map();
/** 고무 퍽 한 장: 바닥 그림자, 옆면, 윗면, 깎인 모서리, 빛. 그림 가운데 = 윗면 가운데 */
function sprite(tone, r) {
  const q = Math.max(2, Math.round(r * 2) / 2), key = tone + q;
  let c = sprites.get(key);
  if (c) return c;
  if (sprites.size > 60) sprites.clear(); // 창 크기를 계속 바꿀 때 쌓이지 않게
  const pad = Math.ceil(q * 1.75) + 2; c = canvas(pad * 2, pad * 2); c.r = q; c.pad = pad;
  const x = c.getContext('2d'), [hi, mid, side, rim] = TONE[tone], t = q * 0.3, ky = 0.9;
  x.translate(pad, pad);
  const disc = (cy, rr = q) => { x.beginPath(); x.ellipse(0, cy, rr, rr * ky, 0, 0, Math.PI * 2); };
  // 그림자: 흐림 대신 바깥으로 옅어지는 원
  x.save(); x.translate(q * 0.16, t + q * 0.12); x.scale(1, 0.88);
  const sh = x.createRadialGradient(0, 0, q * 0.7, 0, 0, q * 1.4); sh.addColorStop(0, 'rgba(11,27,51,.42)'); sh.addColorStop(1, 'rgba(11,27,51,0)');
  x.fillStyle = sh; x.beginPath(); x.arc(0, 0, q * 1.4, 0, Math.PI * 2); x.fill(); x.restore();
  x.fillStyle = side; disc(t); x.fill(); x.fillRect(-q, 0, q * 2, t);
  if (q > 7) {
    x.lineWidth = Math.max(0.6, q * 0.045); x.strokeStyle = rim; x.globalAlpha = 0.4;
    for (let i = -6; i <= 6; i++) { const a = i / 7, px = Math.sin(a * 1.5) * q * 0.99, py = Math.cos(a * 1.5) * q * ky; x.beginPath(); x.moveTo(px, py + t * 0.22); x.lineTo(px, py + t * 0.82); x.stroke(); }
    x.globalAlpha = 1;
  }
  const g = x.createRadialGradient(-q * 0.35, -q * 0.45, q * 0.05, 0, 0, q * 1.15); g.addColorStop(0, hi); g.addColorStop(0.65, mid); g.addColorStop(1, mid);
  disc(0); x.fillStyle = g; x.fill();
  disc(0, q * 0.95); x.lineWidth = Math.max(0.7, q * 0.06); x.strokeStyle = rim; x.globalAlpha = 0.75; x.stroke();
  if (tone === 'red') { // 피할 퍽: 색을 구분하기 어려워도 모양으로 알 수 있게 흰 X (윗면 지름의 절반, 윗면과 같은 비율로 눌림)
    const k = q * 0.35; x.globalAlpha = 1; x.lineCap = 'round'; x.lineWidth = Math.max(1.4, q * 0.19); x.strokeStyle = '#FFFFFF';
    x.beginPath(); x.moveTo(-k, -k * ky); x.lineTo(k, k * ky); x.moveTo(k, -k * ky); x.lineTo(-k, k * ky); x.stroke();
  }
  sprites.set(key, c);
  return c;
}
export function drawPuck(ctx, x, y, r, tone = 'black', alpha = 1) {
  const c = sprite(tone, r), k = r / c.r, s = c.pad * 2 * k;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(c, x - s / 2, y - s / 2, s, s); ctx.restore();
}
