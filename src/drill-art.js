// 게임 고르기 카드의 훈련 그림 (2026-12-14, 예시안 B 능력 카드 넘기기).
// 위에서 본 작은 판 위에 그 게임의 동작(구역, 콘, 타겟, 퍽, 코인, 길)을 선으로 그린다. 색은 CSS 클래스로 (style.css 의 .drill)
//   rk 판  pk 내 퍽  zn 구역  cn 콘  co 코인  en 빨간 퍽(ex 흰 X)  pt 점선 길  ar 남색 화살표  ar r 파란 화살표 (내가 갈 쪽)  rg 타겟  rg off 닮은 가짜 타겟 (가운데 점만 다름)

const puck = (x, y, r = 6) => `<circle class="pk" cx="${x}" cy="${y}" r="${r}"/>`;
const zone = (x, y, w, h) => `<rect class="zn" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>`;
const cone = (x, y, s = 1) => `<path class="cn" d="M${x} ${y - 8 * s}L${x + 6 * s} ${y + 5 * s}H${x - 6 * s}Z"/><rect class="cb" x="${x - 7.5 * s}" y="${y + 4 * s}" width="${15 * s}" height="${3 * s}" rx="1.5"/>`;
const coin = (x, y, r = 6) => `<circle class="co" cx="${x}" cy="${y}" r="${r}"/><text class="cc" x="${x}" y="${(y + r * 0.42).toFixed(1)}" font-size="${(r * 1.25).toFixed(1)}">C</text>`; // 게임 속 코인과 같게 C
const enemy = (x, y, r = 5.5) => { const k = +(r * 0.36).toFixed(2); return `<circle class="en" cx="${x}" cy="${y}" r="${r}"/><path class="ex" d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}"/>`; };
const path = (d, dash = true) => `<path class="pt${dash ? ' dash' : ''}" d="${d}"/>`;
const arrow = (x1, y1, x2, y2, both = false, red = false) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 6;
  const head = (x, y, g) => `M${x} ${y}L${(x - h * Math.cos(g - 0.5)).toFixed(1)} ${(y - h * Math.sin(g - 0.5)).toFixed(1)}M${x} ${y}L${(x - h * Math.cos(g + 0.5)).toFixed(1)} ${(y - h * Math.sin(g + 0.5)).toFixed(1)}`;
  return `<path class="ar${red ? ' r' : ''}" d="M${x1} ${y1}L${x2} ${y2}${head(x2, y2, a)}${both ? head(x1, y1, a + Math.PI) : ''}"/>`;
};
const ring = (x, y, r, off = false) => `<circle class="rg${off ? ' off' : ''}" cx="${x}" cy="${y}" r="${r}"/><circle class="rd${off ? ' off' : ''}" cx="${x}" cy="${y}" r="${r * 0.4}"/>`;
const notes = (x, y) => `<path class="nt" d="M${x - 10} ${y}v-12l6-2v12M${x + 8} ${y}v-12l6-2v12"/><circle class="pk" cx="${x - 12}" cy="${y}" r="3"/><circle class="pk" cx="${x + 6}" cy="${y}" r="3"/>`;

const ART = {
  quick: () => zone(116, 34, 34, 34) + zone(63, 10, 34, 26) + zone(10, 34, 34, 34) + arrow(122, 51, 144, 51, true) + arrow(69, 23, 91, 23, true) + arrow(16, 51, 38, 51, true) + puck(80, 70),
  shuttle: () => zone(48, 32, 26, 40) + zone(86, 32, 26, 40) + arrow(58, 52, 102, 52, true, true) + puck(80, 82, 5.5),
  tempo: () => zone(18, 34, 30, 34) + zone(112, 34, 30, 34) + arrow(36, 51, 124, 51, true, true) + notes(80, 26) + puck(80, 80, 5.5),
  reaction: () => ring(122, 30, 11) + path('M42 76Q70 40 112 34') + puck(42, 76),
  signal: () => `<circle class="wt" cx="80" cy="64" r="16"/>` + puck(80, 64) + `<circle class="rg" cx="80" cy="20" r="8"/>` + [0, 1, 2, 3, 4].map((i) => { const a = Math.PI * (1 + i / 4); return `<path class="ar r" d="M${(80 + 12 * Math.cos(a)).toFixed(1)} ${(20 + 12 * Math.sin(a)).toFixed(1)}L${(80 + 17 * Math.cos(a)).toFixed(1)} ${(20 + 17 * Math.sin(a)).toFixed(1)}"/>`; }).join(''),
  choice: () => ring(40, 30, 10) + ring(112, 24, 10, true) + ring(126, 70, 10, true) + path('M78 76Q58 58 46 38') + puck(78, 76),
  figure8: () => path('M80 50C95 24 128 24 128 50C128 76 95 76 80 50C65 24 32 24 32 50C32 76 65 76 80 50', false) + cone(54, 52) + cone(106, 52) + puck(80, 50, 5),
  figure8v: () => path('M80 50C106 38 106 12 80 12C54 12 54 38 80 50C106 62 106 88 80 88C54 88 54 62 80 50', false) + cone(80, 32) + cone(80, 70) + puck(80, 50, 5),
  shape: () => path('M80 16L124 80L36 80Z') + [[80, 16, 1], [124, 80, 2], [36, 80, 3]].map(([x, y, n]) => `<circle class="dot" cx="${x}" cy="${y}" r="8"/><text class="dn" x="${x}" y="${y + 3.5}">${n}</text>`).join('') + puck(80, 56, 5),
  wide: () => zone(6, 30, 22, 44) + zone(132, 30, 22, 44) + arrow(16, 52, 144, 52, true, true) + puck(80, 82, 5.5),
  widths: () => [30, 22, 14, 6].map((x, i) => `<path class="ar w${i}${i === 3 ? ' r' : ''}" d="M${x} ${26 + i * 15}V${36 + i * 15}M${x} ${31 + i * 15}H${160 - x}M${160 - x} ${26 + i * 15}V${36 + i * 15}"/>`).join('') + puck(80, 14, 5),
  n2w: () => arrow(66, 30, 94, 30, true) + arrow(66, 44, 94, 44, true) + arrow(66, 58, 94, 58, true) + arrow(14, 76, 146, 76, true, true),
  obstacle: () => enemy(80, 14) + arrow(80, 22, 80, 40) + enemy(16, 50) + arrow(24, 50, 50, 50) + enemy(144, 36) + arrow(136, 38, 112, 46) + puck(80, 62, 6.5),
  gauntlet: () => `<path class="ar gate" d="M56 10H104M56 90H104"/>` + [[46, 34], [78, 40], [112, 30], [60, 62], [100, 64], [128, 52], [34, 58]].map(([x, y]) => cone(x, y, 0.75)).join('') + path('M80 84Q96 66 88 52Q74 40 86 18') + puck(80, 84, 5),
  // 아케이드 (2026-12-19 실제 화면대로): 코인과 빨간 퍽이 위에서 내려오고, 파란 선 아래 구역에서 퍽을 좌우로
  arcade: () => `<path class="zl" d="M3 68H157"/>` + coin(34, 20) + arrow(34, 30, 34, 44) + enemy(70, 30, 6) + arrow(70, 40, 70, 54) + coin(104, 16) + arrow(104, 26, 104, 40) + enemy(132, 38, 6) + arrow(132, 48, 132, 60) + arrow(52, 84, 108, 84, true, true) + puck(80, 84, 6.5),
  collect: () => coin(30, 26) + coin(62, 44) + coin(104, 22) + coin(128, 62) + coin(48, 74) + enemy(110, 84, 5) + path('M84 70Q70 58 64 48') + puck(84, 72, 5.5),
};

/** 게임 하나의 훈련 그림 (없는 게임은 빈 판) */
export function drillSvg(modeId) {
  const art = ART[modeId] ? ART[modeId]() : '';
  return `<svg class="drill" viewBox="0 0 160 100" aria-hidden="true" focusable="false"><rect class="rk" x="2" y="2" width="156" height="96" rx="20"/><path class="rl" d="M80 2V98"/><circle class="rc" cx="80" cy="50" r="13"/>${art}</svg>`;
}

/** 능력 문장: 육각형 안에 능력 영어 약자 (SPEED, REACT ...) */
export function abilityEmblem(id) {
  const code = String(id || '').toUpperCase();
  const size = code.length > 6 ? 12.5 : code.length > 5 ? 15 : 18;
  return `<svg class="ab-emblem" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="eh" d="M50 4L90 27V73L50 96L10 73V27Z"/><text class="et" x="50" y="${50 + size * 0.36}" font-size="${size}">${code}</text></svg>`;
}

export const DRILL_IDS = Object.keys(ART);
