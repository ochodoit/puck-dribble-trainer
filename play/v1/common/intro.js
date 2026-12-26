// 시작 안내 (12/19): 시작 전(ready)에만 판 위에 작은 카드. 카운트다운이 시작되면 사라지고, 게임 중에는 아무것도 띄우지 않는다.
// 처음 3판은 할 일, 점수 칩, 시작 방법을 모두 보이고, 그 뒤에는 할 일과 시작 방법 한 줄만 (이미 아는 아이가 귀찮지 않게).
const asset = (f) => new URL('./assets/' + f, import.meta.url).href;
const IMG = { red: asset('red.webp'), me: asset('me.webp') };
const SVG = {
  loop: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 12c-3-4-8-4-8 0s5 4 8 0 8-4 8 0-5 4-8 0" fill="none" stroke="#5aa2ff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  shape: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 4 21 19H3Z" fill="none" stroke="rgba(120,170,255,.55)" stroke-width="1.6" stroke-dasharray="2 2"/><circle cx="12" cy="4" r="2.6" fill="#1666C5"/><circle cx="21" cy="19" r="2.6" fill="#1666C5"/><circle cx="3" cy="19" r="2.6" fill="#1666C5"/></svg>',
};
// 코인은 게임 속 코인 그대로 (노란 바탕에 남색 C)
const COIN_SVG = '<svg viewBox="0 0 24 24" class="ico"><circle cx="12" cy="12" r="10.6" fill="#ffc72c" stroke="#b8860b" stroke-width="1.6"/><text x="12" y="16.7" text-anchor="middle" font-family="Poppins,sans-serif" font-weight="800" font-size="13.5" fill="#0b1b33">C</text></svg>';
const icon = (k) => k === 'coin' ? COIN_SVG : IMG[k] ? `<img class="ico" src="${IMG[k]}" alt="">` : SVG[k] || (k === 'x2' ? '<span class="ico x2">x2</span>' : `<span class="ico ${k}"></span>`);

// 움직임 시범 (12/19 회의): 처음 3판만, 카드 왼쪽 작은 판에서 퍽이 할 일을 직접 보여 준다. 글자와 화살표 없음.
const ICE = '<rect x="2" y="2" width="156" height="86" rx="12" fill="#e8f1f8" stroke="#2c4a75" stroke-width="2"/>';
const Z = (x, y, w, h, o = 0.32) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#1666c5" fill-opacity="${o}"/>`;
const G = (x, y, r = 7.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1666c5" fill-opacity=".85"/>`;
const C = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#d4262e"/><circle cx="${x}" cy="${y}" r="3.8" fill="#fff"/><circle cx="${x}" cy="${y}" r="1.9" fill="#d4262e"/>`;
const P = (path, dur, extra = '') => `<circle r="9.5" fill="#22262b" stroke="#fff" stroke-opacity=".5" stroke-width="1"><animateMotion dur="${dur}s" repeatCount="indefinite" path="${path}" ${extra}/></circle>`;
const TRAIL = (d) => `<path d="${d}" fill="none" stroke="#1666c5" stroke-opacity=".22" stroke-width="3" stroke-dasharray="1 5" stroke-linecap="round"/>`;
const blink = (inner, values, times, dur) => `<g opacity="0">${inner}<animate attributeName="opacity" values="${values}" keyTimes="${times}" dur="${dur}s" repeatCount="indefinite"/></g>`;
const CO = (x, y, r = 8.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffc72c" stroke="#b8860b" stroke-width="1.2"/><text x="${x}" y="${y + r * 0.42}" text-anchor="middle" font-family="Poppins,sans-serif" font-weight="800" font-size="${r * 1.2}" fill="#0b1b33">C</text>`;
const cells = (o = 0.14) => Array.from({ length: 10 }, (_, i) => Z(10 + i * 14, 30, 12, 30, o)).join('');
const DEMO = {
  quickhands: Z(92, 34, 50, 40) + P('M100 54 L134 54 Z', 0.7),
  shuttle: Z(10, 18, 24, 54) + Z(126, 18, 24, 54) + P('M22 45 L138 45 Z', 1.6),
  widths: Z(54, 22, 14, 46, 0.32) + Z(92, 22, 14, 46, 0.32) + Z(12, 22, 16, 46, 0.16) + Z(132, 22, 16, 46, 0.16) + P('M61 45 L99 45 L61 45 L99 45 L20 45 L140 45 L20 45 L140 45 L61 45', 4.2),
  n2w: cells() + Z(66, 30, 12, 30, 0.38) + Z(80, 30, 12, 30, 0.38) + Z(10, 30, 12, 30, 0.38) + Z(136, 30, 12, 30, 0.38) + P('M72 45 L86 45 L72 45 L86 45 L142 45 L86 45 L72 45 L86 45 L72 45 L16 45 L72 45', 4.6),
  wide: cells() + Z(10, 30, 12, 30, 0.38) + Z(136, 30, 12, 30, 0.38) + P('M16 45 L142 45 Z', 1.8),
  arcade: blink('<g><animateTransform attributeName="transform" type="translate" values="112 10;112 72" dur="1.8s" repeatCount="indefinite"/>' + CO(0, 0, 8) + '</g>', '1;1;0', '0;.9;1', 1.8)
    + '<g><animateTransform attributeName="transform" type="translate" values="0 4;0 90" dur="1.8s" repeatCount="indefinite"/><circle cx="48" cy="0" r="8" fill="#d4262e"/><path d="M44 -4 L52 4 M52 -4 L44 4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>'
    + P('M84 74 L136 74 L84 74 L112 74', 1.8, 'keyPoints="0;.4;.8;1;1" keyTimes="0;.28;.56;.7;1" calcMode="linear"'),
  coinrun: blink(CO(124, 28), '1;1;0;0', '0;.6;.62;1', 2.6)
    + '<g><animateMotion dur="2.6s" repeatCount="indefinite" path="M146 78 L104 80 L140 54 Z"/><circle r="8" fill="#d4262e"/><path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>'
    + P('M30 66 Q70 44 124 28', 2.6, 'keyPoints="0;1;1" keyTimes="0;.6;1" calcMode="linear"'),
  reaction: blink('<circle cx="122" cy="26" r="10" fill="#1666c5"/><circle cx="122" cy="26" r="14" fill="none" stroke="#1666c5" stroke-width="2"/>', '1;1;0;0', '0;.25;.26;1', 3)
    + blink('<circle cx="38" cy="64" r="10" fill="#1666c5"/><circle cx="38" cy="64" r="14" fill="none" stroke="#1666c5" stroke-width="2"/>', '0;0;1;1;0;0', '0;.25;.26;.75;.76;1', 3)
    + P('M80 45 L122 26 L38 64 L80 45', 3),
  signal: '<circle cx="80" cy="45" r="15" fill="none" stroke="#1666c5" stroke-width="2"/>'
    + blink('<circle cx="132" cy="24" r="10" fill="#1666c5"/><circle cx="132" cy="24" r="14" fill="none" stroke="#1666c5" stroke-width="2"/>', '0;0;1;1;0;0', '0;.4;.41;.6;.62;1', 3.2)
    + P('M80 45 L132 24 L80 45', 3.2, 'keyPoints="0;0;.5;1;1" keyTimes="0;.42;.6;.86;1" calcMode="linear"'),
  choice: '<circle cx="40" cy="30" r="11" fill="#1666c5" fill-opacity=".85"/><circle cx="40" cy="30" r="3.8" fill="#0b1b33"/>'
    + '<circle cx="124" cy="28" r="11" fill="#1666c5"/><circle cx="124" cy="28" r="4" fill="#fff"/>'
    + P('M80 70 L124 28', 2.4, 'keyPoints="0;0;1;1" keyTimes="0;.25;.7;1" calcMode="linear"'),
  fig8: C(52, 45) + C(108, 45) + G(80, 45) + G(136, 45) + G(24, 45) + TRAIL('M80 45 C92 22 136 22 136 45 C136 68 92 68 80 45 C68 22 24 22 24 45 C24 68 68 68 80 45')
    + P('M80 45 C92 22 136 22 136 45 C136 68 92 68 80 45 C68 22 24 22 24 45 C24 68 68 68 80 45', 3.4),
  fig8v: C(80, 24) + C(80, 66) + G(80, 45) + TRAIL('M80 45 C104 40 104 8 80 8 C56 8 56 40 80 45 C104 50 104 84 80 84 C56 84 56 50 80 45')
    + P('M80 45 C104 40 104 8 80 8 C56 8 56 40 80 45 C104 50 104 84 80 84 C56 84 56 50 80 45', 3.4),
  shape: [[93, 29.5, 50], [106, 45, 50], [119, 60.5, 50], [106, 76, 180], [80, 76, 180], [54, 76, 180], [41, 60.5, -50], [54, 45, -50], [67, 29.5, -50]].map(([x, y, a]) => `<path d="M4 0 L-3 -3.4 L-3 3.4 Z" fill="#1666c5" fill-opacity=".5" transform="translate(${x} ${y}) rotate(${a})"/>`).join('') + G(80, 14) + G(132, 76) + G(28, 76)
    + P('M80 14 L132 76 L28 76 Z', 3.2),
};
const demoSvg = (key) => DEMO[key] ? `<svg class="dm" viewBox="0 0 160 90" aria-hidden="true">${ICE}${DEMO[key]}</svg>` : '';

export function mountIntro(stage, key, data) {
  let seen = 0;
  try { seen = +(localStorage.getItem('intro:' + key) || 0); } catch (e) { /* 저장 못 하면 늘 자세히 */ }
  const el = document.createElement('div');
  el.className = 'intro' + (data.top ? ' top' : '');
  el.id = 'intro';
  el.dataset.full = seen < 3 ? '1' : '0';
  el.innerHTML = demoSvg(key) + `<div class="ix"><p class="ig">${data.goal}</p>`
    + `<ul class="ic">${data.tips.map(([k, v, t]) => `<li>${icon(k)}<b class="${String(v).startsWith('-') ? 'neg' : ''}">${v}</b><span>${t}</span></li>`).join('')}</ul>`
    + '<p class="is"><i></i><span></span></p></div>';
  stage.appendChild(el);
  // 시작 방법 한 줄. 카메라 없이 하는 체험은 손가락이나 마우스가 곧 퍽 (2026-12-26: 퍽이 없다는 사람에게 퍽을 두라고 했다)
  const START = { '': data.start || '퍽을 가운데 파란 원에 두면 시작', touch: '손가락을 파란 원에 대면 시작', mouse: '마우스를 파란 원에 두면 시작' };
  let hand = null;
  let last = '';
  const tick = (phase) => {
    if (phase === last) return;
    if (last === 'ready' && phase === 'count') { seen++; try { localStorage.setItem('intro:' + key, String(seen)); } catch (e) { /* 무시 */ } }
    last = phase;
    el.classList.toggle('on', phase === 'ready');
  };
  // 처음 3판은 카드가 뜬 뒤 2.5초가 지나야 시작 고리가 차기 시작 (퍽이 처음부터 원 안에 있어도 안내를 읽을 시간)
  tick.wait = () => (seen < 3 ? 2.5 : 0);
  tick.hand = (k) => { if (k !== hand) { hand = k; el.querySelector('.is span').textContent = START[k]; } };
  tick.hand('');
  return tick;
}
