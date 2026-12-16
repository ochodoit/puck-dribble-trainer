// 디자인 토큰 (캔버스용). CSS 변수와 같은 값을 유지할 것 — style.css :root 참고.
import { tr } from './i18n.js';
// 컨셉: 링크. 얼음과 흰 바탕, 남색 글자. 파랑 = 가야 할 곳, 노랑 = 모을 것, 빨강 = 피할 것과 경고. 칭찬 글자는 남색(ink).
export const C = {
  paper: '#FFFFFF',   // 흰 바탕, 글자 테두리
  paper2: '#E8F1F8',
  ink: '#0B1B33',     // 남색: 글자, 칭찬, 기록
  inkSoft: '#3A4A63',
  mute: '#56657C',
  red: '#D4262E',     // 피할 퍽, 부딪힘, 경고
  yellow: '#FFC72C',  // 코인과 별
  blue: '#1666C5',    // 가야 할 곳: 과녁, 문, 구역, 시작 원, 진행
};

export const F = {
  display: '"Sansita", "Noto Sans KR", "Noto Sans JP", system-ui, sans-serif', // 큰 숫자와 제목
  logo: '"Fraunces", Georgia, serif', // 로고 글자에만
  sans: '"Poppins", "Noto Sans KR", "Noto Sans JP", system-ui, -apple-system, sans-serif',
  script: '"Sansita", "Noto Sans KR", "Noto Sans JP", system-ui, sans-serif',  // 칭찬 글자 (시작!, 3세트!)
};

export function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const font = (family, size, weight = 700) => `${weight} ${Math.round(size)}px ${family}`;

/** 현재 경로를 흰 테두리 + 남색 선으로 그린다 (영상 위에서도 읽히는 얇은 선) */
export function inkStroke(ctx, width, color = C.ink, halo = 2.2) {
  if (halo) { ctx.save(); ctx.setLineDash([]); ctx.lineWidth = width * (1 + halo); ctx.strokeStyle = rgba(C.paper, 0.9); ctx.stroke(); ctx.restore(); }
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
}

/** 헤일로가 있는 텍스트 */
export function text(ctx, str, x, y, size, { family = F.sans, weight = 600, color = C.ink, align = 'center', baseline = 'middle', halo = true } = {}) {
  str = tr(str); // 화면 언어에 맞춰 번역 (한국어면 그대로)
  ctx.font = font(family, size, weight);
  ctx.textAlign = align; ctx.textBaseline = baseline;
  if (halo) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, Math.min(size * 0.2, 4 + size * 0.05)); ctx.strokeStyle = rgba(C.paper, 0.92); ctx.strokeText(str, x, y); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

/** 판 위에 뜨는 안내: 자막처럼 어두운 띠 + 흰 글자, 모서리는 조금만 둥글게.
 *  양 끝이 둥근 알약 모양은 누르는 단추에만 쓴다 (style.css .hud-instruction 과 같은 규칙). 경고는 bg: C.red */
export function caption(ctx, str, x, y, size, { bg = C.ink, fg = C.paper, weight = 600, family = F.sans, align = 'center', alpha = 0.86 } = {}) {
  str = tr(str);
  ctx.font = font(family, size, weight);
  // 좁은 화면(휴대폰 세로·작은 창)에서 글자가 화면 밖으로 나가지 않게: 넓으면 글자를 줄이고, 알약을 화면 안으로 민다
  const CW = ctx.canvas.width, CH = ctx.canvas.height;
  let tw = ctx.measureText(str).width;
  if (tw + size * 1.5 > CW * 0.96) {
    size = Math.max(size * 0.6, size * (CW * 0.96) / (tw + size * 1.5));
    ctx.font = font(family, size, weight); tw = ctx.measureText(str).width;
  }
  const w = tw + size * 1.5, h = size * 1.9;
  let left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  if (w < CW - 4) left = Math.min(Math.max(left, 2), CW - w - 2);
  if (h < CH - 4) y = Math.min(Math.max(y, h / 2 + 2), CH - h / 2 - 2);
  ctx.beginPath(); ctx.roundRect(left, y - h / 2, w, h, h * 0.22);
  ctx.fillStyle = bg === C.ink || bg === C.paper ? rgba(bg, alpha) : bg; ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, left + w / 2, y + size * 0.04);
  return { w, h };
}

/** 방사형 짧은 선 (일러스트의 '튀는' 모션 표시) */
export function sparks(ctx, x, y, r0, r1, n, color, width, phase = 0) {
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = phase + (i / n) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
  }
}

let _layer = null;
/**
 * drawFn(ctx)이 그리는 내용을 통째로 alpha(0~1)만큼만 보이게 합성한다.
 * 내 퍽 표시(본체·고리·궤적·스파크)를 한 덩어리로 흐리게 하거나 숨길 때 사용 — 헤드업 훈련용.
 * alpha 1이면 그대로 그리고, 0이면 아무것도 그리지 않는다.
 */
export function alphaLayer(ctx, alpha, drawFn) {
  if (alpha >= 0.999) { drawFn(ctx); return; }
  if (alpha <= 0.001) return;
  const cv = ctx.canvas;
  if (!_layer) _layer = document.createElement('canvas');
  if (_layer.width !== cv.width || _layer.height !== cv.height) { _layer.width = cv.width; _layer.height = cv.height; }
  const lc = _layer.getContext('2d');
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, _layer.width, _layer.height);
  lc.globalAlpha = 1; lc.lineJoin = 'round'; lc.lineCap = 'round'; lc.setLineDash([]);
  drawFn(lc);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(_layer, 0, 0);
  ctx.restore();
}
