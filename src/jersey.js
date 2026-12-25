// 내 유니폼 (2026-12-24): 스타일, 세 가지 색, 별명, 등번호와 글자 크기. 조건 없이 누구나 만들고, 카메라가 없어도 된다. 이 기기에, 사람마다 따로 (mine.js). 회원은 계정에도 저장한다 (room-save.js, 2026-12-25)
// 그림은 앞과 뒤 두 벌: 블렌더로 그린 '주름 없이 딱 펴진 하얀 유니폼'(img/jersey/front.webp, back.webp)과 옷 자리(-mask.webp).
// 색, 줄무늬, 박음질, 끈, 글자를 칠하고 하얀 천 그림을 곱해 빛과 두께가 비친다. 다시 그리는 법: docs/jersey-art/kit.py. 등번호와 이름 글자는 src/jersey-type.js
import { lineOf } from './jersey-type.js';
import { changedAt, mine } from './mine.js';
export const COLORS = { white: '#FFFFFF', cream: '#F0E2C4', yellow: '#FFC72C', orange: '#EE6A1F', red: '#C9222B', maroon: '#6E1B2E', purple: '#56349C', navy: '#14305C', blue: '#1666C5', teal: '#149AA0', green: '#17694A', black: '#23272E' };
/** 스타일: 무늬와, 그 무늬에 어울리는 세 색 [옷, 줄 1, 줄 2] */
export const STYLES = {
  classic: ['navy', 'cream', 'red'], retro: ['cream', 'navy', 'orange'], school: ['green', 'cream', 'yellow'], peak: ['purple', 'cream', 'teal'],
  block: ['black', 'cream', 'red'], twin: ['yellow', 'navy', 'navy'], chest: ['white', 'blue', 'navy'], sash: ['red', 'white', 'black'], plain: ['blue', 'white', 'navy'],
};
export const PATTERNS = Object.keys(STYLES), PARTS = ['body', 'trim', 'trim2'];
export const NAME_MAX = 10;
/** 이름과 번호의 크기 0~10 (5 = 보통) */
export const SIZE_MAX = 10, SIZE_MID = 5;
const KEY = 'puck-trainer.jersey.v1';
/** 처음 보이는 유니폼. 이름과 번호 칸을 누르면 바로 바꿔 쓸 수 있다 */
export const FIRST = { body: 'navy', trim: 'cream', trim2: 'red', pattern: 'classic', own: false, name: 'ROOKIE', num: '7', nameSize: SIZE_MID, numSize: SIZE_MID };

const pick = (list, v, def) => (list.includes(v) ? v : def);
const size = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? SIZE_MID : Math.max(0, Math.min(SIZE_MAX, Math.round(Number(v)))));
/** 저장된 값이나 적은 값을 쓸 수 있는 모양으로. own: 색을 직접 골랐나 (그러면 스타일을 바꿔도 색은 그대로) */
export function cleanJersey(v) {
  const s = v && typeof v === 'object' ? v : {}, colors = Object.keys(COLORS), pattern = pick(PATTERNS, s.pattern, FIRST.pattern);
  return {
    ...Object.fromEntries(PARTS.map((p, i) => [p, pick(colors, s[p], STYLES[pattern][i])])), pattern, own: s.own === true,
    name: [...String(s.name ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '')].slice(0, NAME_MAX).join(''), num: String(s.num ?? '').replace(/\D/g, '').slice(0, 2),
    nameSize: size(s.nameSize), numSize: size(s.numSize),
  };
}
/** 스타일을 골랐을 때: 색을 직접 고르기 전이면 그 스타일의 색까지, 골랐으면 무늬만 */
export const withStyle = (d, pattern) => ({ ...d, pattern, ...(d.own ? null : Object.fromEntries(PARTS.map((p, i) => [p, STYLES[pattern][i]]))) });
/** 만든 유니폼 (없으면 null) */
export function loadJersey(store = mine) {
  try { const v = JSON.parse(store?.getItem(KEY) || 'null'); return v ? cleanJersey(v) : null; } catch { return null; }
}
/** 마지막으로 바꾼 때. null: '계정에 저장돼요'라고 알리기 전(2026-12-25)에 만든 것이라 물어보고 저장한다, 0: 이 기기에만 두기로 했다, 1: 처음 모양 그대로 완성을 눌렀다 */
export function jerseyAt(store = mine) { try { const v = JSON.parse(store?.getItem(KEY) || 'null'); return Number.isFinite(v?.at) ? v.at : null; } catch { return null; } }
export function saveJersey(d, store = mine, at = changedAt(jerseyAt(store))) { try { store?.setItem(KEY, JSON.stringify({ ...cleanJersey(d), at })); return true; } catch { return false; } }

/** 처음 만든 때와 자리(from)를 적어 두고, 만든 아이가 7일 안에 카메라로 연습했는지 한 번만 센다. playedAfter: { days, from } 또는 null */
const MADE = 'puck-trainer.jersey-at.v1';
export function markMade(from = '', store = mine, now = Date.now()) { try { if (!store.getItem(MADE)) store.setItem(MADE, `${now}|${from}`); } catch { /* 통계만 못 셈 */ } }
export function playedAfter(store = mine, now = Date.now()) {
  try {
    const [at, from] = String(store.getItem(MADE) || '').split('|'); if (!(Number(at) > 1)) return null;
    store.setItem(MADE, '1'); // 이제 셌음
    const days = Math.floor((now - Number(at)) / 864e5); return days <= 7 ? { days, from } : null;
  } catch { return null; }
}

/** 랜덤 꾸미기: 어울리는 세 색 가운데 하나와 스타일 하나 (이름, 번호, 크기는 그대로) */
const MIXES = [...Object.values(STYLES), ['navy', 'yellow', 'white'], ['white', 'red', 'navy'], ['red', 'white', 'navy'], ['black', 'yellow', 'white'], ['teal', 'white', 'black'], ['purple', 'yellow', 'white'], ['orange', 'navy', 'white'], ['blue', 'white', 'orange'], ['maroon', 'cream', 'teal'], ['cream', 'green', 'yellow'], ['yellow', 'black', 'white'], ['navy', 'orange', 'white'], ['black', 'teal', 'white'], ['green', 'white', 'black'], ['white', 'purple', 'yellow']];
export function mixJersey(d, rnd = Math.random) {
  const one = (list) => list[Math.floor(rnd() * list.length)], c = one(MIXES.filter((m) => m[0] !== d.body));
  return { ...d, ...Object.fromEntries(PARTS.map((p, i) => [p, c[i]])), own: true, pattern: one(PATTERNS.filter((p) => p !== d.pattern && p !== 'plain')) };
}

// ---------- 그리기 (자리는 모두 미터: 어깨 높이의 가운데가 0, x 오른쪽, y 아래. docs/jersey-art/kit.py 의 옷본과 같은 수) ----------
/** 그림 크기(px), 0 자리, 옷 1미터의 길이(px): docs/jersey-art/anchors.json */
const W = 1200, H = 1500, O = [600, 351.55], S = 926.63, MID = 0.418;
const art = {};
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = new URL(`../img/jersey/${src}`, import.meta.url).href; });
const loadArt = (side) => (art[side] ||= Promise.all([load(`${side}.webp`), load(`${side}-mask.webp`)]).catch((e) => { delete art[side]; throw e; }));
const FONT = '"Noto Sans KR", "Noto Sans JP", system-ui, sans-serif';

/** 목둘레의 안쪽 선과 바깥 선 (오른쪽 반, 앞 트임에서 뒤 가운데까지), 끈 구멍: docs/jersey-art/paint.json */
const IN = [[27, 128], [40.5, 117.5], [54.4, 104.6], [68, 89.4], [80.3, 72], [90.6, 52.5], [98.1, 31.2], [101.8, 8], [102.4, 0], [99.9, -11.6], [91.6, -22.2], [77.8, -31.5], [58.7, -38.8], [34.5, -43.8], [0, -46]];
const OUT = [[46.9, 155.6], [62.4, 143.5], [78.6, 128.5], [94.5, 110.7], [109.2, 89.9], [121.7, 66.3], [131, 39.6], [134, 10.2], [134, 0.9], [127.4, -25], [111.5, -44.3], [90.8, -57], [66.4, -65.6], [38.1, -70.8], [0, -73]];
const EYES = [[0.0305, 0.137], [0.0245, 0.16], [0.0185, 0.183]];
const along = (g, list, m = 1) => list.forEach(([x, y]) => g.lineTo((m * x) / 1000, y / 1000));
const opening = (g) => { along(g, IN); along(g, [...IN].reverse(), -1); g.lineTo(0, 0.214); g.closePath(); };

const hemY = (x) => 0.884 - 0.026 * (x / 0.296) ** 2;
const arm = (g) => { g.moveTo(0.3, 0.066); g.bezierCurveTo(0.268, 0.14, 0.266, 0.24, 0.288, 0.328); };
const armBack = (g) => { g.lineTo(-0.288, 0.328); g.bezierCurveTo(-0.266, 0.24, -0.268, 0.14, -0.3, 0.066); };
/** 어깨 이음선 (앞은 목에서 비스듬히, 뒤는 가로로) */
const yoke = (g, side, dy = 0) => {
  if (side === 'front') { for (const m of [-1, 1]) { g.moveTo(m * 0.094, 0.052 + dy); g.bezierCurveTo(m * 0.15, 0.078 + dy, m * 0.215, 0.118 + dy, m * 0.272, 0.15 + dy); } return; }
  g.moveTo(-0.272, 0.146 + dy); g.bezierCurveTo(-0.2, 0.132 + dy, -0.1, 0.128 + dy, 0, 0.128 + dy); g.bezierCurveTo(0.1, 0.128 + dy, 0.2, 0.132 + dy, 0.272, 0.146 + dy);
};
const CUFF = [0.389, 0.775], TILT = -0.1627;
/** 밑단과 나란한 띠: 밑단에서 from 부터 to 까지 위로 */
function hem(g, from, to) { g.beginPath(); for (let i = 0; i <= 24; i++) { const x = -0.312 + 0.026 * i; g.lineTo(x, hemY(x) - from); } for (let i = 24; i >= 0; i--) { const x = -0.312 + 0.026 * i; g.lineTo(x, hemY(x) - to); } g.closePath(); g.fill(); }
/** 몸판 안에만 */
function torso(g, fn) { g.save(); g.beginPath(); arm(g); g.lineTo(0.302, 0.95); g.lineTo(-0.302, 0.95); armBack(g); g.closePath(); g.clip(); fn(g); g.restore(); }
/** 두 소매에 같은 것: 소매 끝 가운데가 0, 소매 위쪽이 -y */
function sleeves(g, fn) {
  for (const m of [-1, 1]) {
    g.save(); g.scale(m, 1); g.beginPath(); arm(g); g.lineTo(0.302, 0.95); g.lineTo(0.8, 0.95); g.lineTo(0.8, -0.1); g.lineTo(0.3, -0.1); g.closePath(); g.clip();
    g.translate(...CUFF); g.rotate(TILT); fn(g); g.restore();
  }
}
const cuff = (g, from, to) => sleeves(g, () => g.fillRect(-0.15, -to, 0.3, to - from));

/** 줄무늬: [줄 1 인가 2 인가, 밑단에서 from, to, 소매 끝에서 from, to] */
const ROWS = {
  classic: [[1, 0.068, 0.115, 0.215, 0.27], [2, 0.115, 0.162, 0.27, 0.325], [1, 0.162, 0.209, 0.325, 0.38]],
  retro: [[1, 0.05, 0.08, 0.215, 0.245], [2, 0.1, 0.16, 0.262, 0.322], [1, 0.178, 0.208, 0.339, 0.369]],
  school: [[1, 0.06, 0.098, 0.19, 0.228], [2, 0.098, 0.15, 0.228, 0.268], [2, 0.15, 0.15, 0.284, 0.324], [1, 0.15, 0.19, 0.324, 0.362]],
  block: [[1, -0.03, 0.05, 0.2, 0.245], [2, 0.05, 0.13, 0.245, 0.335], [1, 0.13, 0.178, 0.335, 0.38]],
  twin: [[1, 0.058, 0.098, 0.215, 0.258], [1, 0.142, 0.182, 0.302, 0.345]],
};
/** 산 모양: 밑단에서 잰 꼭대기 선과 그 아래 두 번째 선 (x, 높이) */
const PEAK = [[-0.32, 0.105], [-0.232, 0.19], [-0.196, 0.15], [-0.064, 0.236], [-0.03, 0.182], [0.082, 0.262], [0.128, 0.205], [0.172, 0.238], [0.226, 0.172], [0.32, 0.215]];
const PEAK2 = [[-0.32, 0.02], [-0.25, 0.1], [-0.2, 0.052], [-0.09, 0.128], [-0.04, 0.068], [0.055, 0.15], [0.11, 0.078], [0.165, 0.128], [0.215, 0.058], [0.32, 0.118]];

/** 이름과 번호가 놓일 자리: 서로 겹치거나 밑단 줄에 닿지 않는다. 앞은 번호만 가슴에 */
const LOW = { classic: 0.648, retro: 0.648, school: 0.668, peak: 0.604, block: 0.68, twin: 0.676, chest: 0.7, sash: 0.73, plain: 0.73 };
export function spots(d, side = 'back') {
  const back = side === 'back', nh = 0.04 + (d.nameSize / SIZE_MAX) * 0.05, base = 0.152 + nh, from = !back ? 0.282 : d.name.trim() ? base + 0.034 : 0.18;
  const room = LOW[d.pattern] - from, h = Math.min(0.18 + (d.numSize / SIZE_MAX) * 0.18, room), y0 = from + (room - h) * (back ? 0.42 : 0.3);
  return { name: back && d.name.trim() ? { y: base, h: nh, max: 0.47 } : null, num: { y: y0 + h, h, max: 0.5 }, band: d.num ? [y0 - 0.032, y0 + h + 0.032] : [0.36, 0.62] };
}
/** 목둘레는 줄 1 의 색, 두 스타일만 줄 2 의 색 */
const collarOf = (d) => (d.pattern === 'retro' || d.pattern === 'school' ? d.trim2 : d.trim);

/** 색칠 */
function dye(g, d, side) {
  const c1 = COLORS[d.trim], c2 = COLORS[d.trim2], front = side === 'front';
  g.fillStyle = COLORS[d.body]; g.fillRect(-0.7, -0.1, 1.4, 1.2);
  for (const [n, a, b, p, q] of ROWS[d.pattern] || []) { g.fillStyle = n === 1 ? c1 : c2; hem(g, a, b); cuff(g, p, q); }
  if (d.pattern === 'retro') { // 어깨판과 소매 위쪽을 덮는 색, 가장자리에 줄 2
    const edge = () => { g.beginPath(); if (front) { g.moveTo(-0.6, 0.46); g.bezierCurveTo(-0.44, 0.29, -0.34, 0.19, -0.272, 0.168); g.bezierCurveTo(-0.2, 0.14, -0.13, 0.108, -0.06, 0.09); g.lineTo(0.06, 0.09); g.bezierCurveTo(0.13, 0.108, 0.2, 0.14, 0.272, 0.168); } else { g.moveTo(-0.6, 0.46); g.bezierCurveTo(-0.44, 0.29, -0.34, 0.158, -0.272, 0.146); g.bezierCurveTo(-0.2, 0.132, -0.1, 0.128, 0, 0.128); g.bezierCurveTo(0.1, 0.128, 0.2, 0.132, 0.272, 0.146); } g.bezierCurveTo(0.34, front ? 0.19 : 0.158, 0.44, 0.29, 0.6, 0.46); };
    edge(); g.lineTo(0.6, -0.1); g.lineTo(-0.6, -0.1); g.closePath(); g.fillStyle = c1; g.fill(); edge(); g.lineWidth = 0.021; g.strokeStyle = c2; g.stroke();
  }
  if (d.pattern === 'peak') {
    const range = (top, low, dy, c, up = 0) => { g.beginPath(); for (const [x, h] of top) g.lineTo(x, hemY(x) - h - up); for (const [x, h] of [...low].reverse()) g.lineTo(x, hemY(x) - h + dy - up); g.closePath(); g.fillStyle = c; g.fill(); };
    torso(g, () => { range(PEAK, PEAK2, 0, c2); range(PEAK, PEAK, 0.046, c1); });
    sleeves(g, () => { const z = [[-0.15, 0.31], [-0.045, 0.4], [-0.012, 0.35], [0.05, 0.42], [0.15, 0.3]], w = [[-0.15, 0.2], [-0.03, 0.29], [0.02, 0.215], [0.07, 0.275], [0.15, 0.19]]; const put = (a, b, dy, c) => { g.beginPath(); for (const [x, y] of a) g.lineTo(x, -y); for (const [x, y] of [...b].reverse()) g.lineTo(x, -y + dy); g.closePath(); g.fillStyle = c; g.fill(); }; put(z, w, 0, c2); put(z, z, 0.045, c1); });
  }
  if (d.pattern === 'chest') { const [a, b] = spots(d, side).band; torso(g, () => { g.fillStyle = c2; g.fillRect(-0.4, a - 0.02, 0.8, b - a + 0.04); g.fillStyle = c1; g.fillRect(-0.4, a, 0.8, b - a); }); g.fillStyle = c2; cuff(g, 0.225, 0.375); g.fillStyle = c1; cuff(g, 0.243, 0.357); }
  if (d.pattern === 'sash') { torso(g, () => { g.translate(0, 0.55); g.rotate((front ? 1 : -1) * 0.56); g.fillStyle = c2; g.fillRect(-1, -0.105, 2, 0.21); g.fillStyle = c1; g.fillRect(-1, -0.085, 2, 0.17); }); g.fillStyle = c2; cuff(g, 0.1, 0.22); g.fillStyle = c1; cuff(g, 0.118, 0.202); }
  const collar = COLORS[collarOf(d)];
  if (front) {
    g.save(); g.beginPath(); opening(g); g.clip(); // 목 안쪽: 옷감의 속, 라벨, 트임 뒤의 천
    g.fillStyle = COLORS[d.body]; g.fillRect(-0.2, -0.1, 0.4, 0.4); g.fillStyle = 'rgba(10,14,24,.42)'; g.fillRect(-0.2, -0.1, 0.4, 0.4);
    g.fillStyle = '#E8EBEF'; g.fillRect(-0.017, 0.016, 0.034, 0.024); g.fillStyle = 'rgba(11,27,51,.55)'; g.fillRect(-0.011, 0.022, 0.022, 0.0035); g.fillRect(-0.011, 0.029, 0.014, 0.0035);
    g.beginPath(); for (const [x, y] of [[-0.034, 0.092], [0.034, 0.092], [0.04, 0.13], [0.01, 0.212], [0, 0.224], [-0.01, 0.212], [-0.04, 0.13]]) g.lineTo(x, y); g.closePath(); g.fillStyle = c2; g.fill(); g.restore();
    g.beginPath(); along(g, IN); along(g, [...IN].reverse(), -1); along(g, OUT, -1); along(g, [...OUT].reverse()); g.closePath(); g.fillStyle = collar; g.fill('evenodd');
    // 앞 트임에서 두 끝이 갈라진다
  } else { g.beginPath(); g.moveTo(-0.16, -0.09); g.lineTo(-0.102, 0.004); g.bezierCurveTo(-0.086, 0.019, -0.045, 0.027, 0, 0.027); g.bezierCurveTo(0.045, 0.027, 0.086, 0.019, 0.102, 0.004); g.lineTo(0.16, -0.09); g.closePath(); g.fillStyle = collar; g.fill(); }
}

/** 이음선과 두 줄 박음질. 어느 색 위에서도 보이게 어두운 줄 옆에 밝은 줄 */
function sew(g, side) {
  const line = (draw, w, dark, light, dash = []) => { for (const [c, o] of [[`rgba(0,0,0,${dark})`, 0], [`rgba(255,255,255,${light})`, 0.002]]) { g.save(); g.translate(0, o); g.beginPath(); draw(g); g.lineWidth = w; g.setLineDash(dash); g.strokeStyle = c; g.stroke(); g.restore(); } };
  const both = (draw, ...a) => { for (const m of [-1, 1]) { g.save(); g.scale(m, 1); line(draw, ...a); g.restore(); } };
  const ST = [0.005, 0.0028], hemLine = (o) => (q) => { for (let i = 0; i <= 22; i++) { const x = -0.297 + 0.027 * i; q.lineTo(x, hemY(x) - o); } };
  line((q) => yoke(q, side), 0.002, 0.26, 0.1); line((q) => yoke(q, side, 0.0078), 0.0014, 0.24, 0.14, ST);
  both((q) => arm(q), 0.0024, 0.32, 0.1); both((q) => { q.translate(-0.008, 0); arm(q); }, 0.0014, 0.24, 0.14, ST);
  for (const o of [0.019, 0.0265]) { line(hemLine(o), 0.0014, 0.24, 0.14, ST); sleeves(g, (q) => line((r) => { r.moveTo(-0.15, -o); r.lineTo(0.15, -o); }, 0.0014, 0.24, 0.14, ST)); }
}
/** 끈 목: 구멍 여섯, X 두 번, 늘어뜨린 두 가닥 */
function laces(g) {
  g.save(); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = 'rgba(15,20,30,.75)'; for (const [x, y] of EYES) for (const m of [-1, 1]) { g.beginPath(); g.arc(m * x, y, 0.0046, 0, 7); g.fill(); }
  const cord = () => {
    g.beginPath();
    for (const m of [-1, 1]) {
      for (let i = 0; i < 2; i++) { g.moveTo(m * EYES[i][0], EYES[i][1]); g.lineTo(-m * EYES[i + 1][0], EYES[i + 1][1]); }
      g.moveTo(m * 0.0185, 0.183); g.lineTo(m * 0.001, 0.188);
      g.moveTo(m * 0.0305, 0.137); g.bezierCurveTo(m * 0.041, 0.142, m * 0.0438, 0.16, m * 0.0435, 0.18); g.lineTo(m * 0.0425, 0.222); g.lineTo(m * 0.043, 0.248);
    }
    g.moveTo(-0.0305, 0.137); g.quadraticCurveTo(0, 0.131, 0.0305, 0.137);
  };
  cord(); g.lineWidth = 0.0074; g.strokeStyle = '#F6F2E8'; g.stroke(); g.restore();
}
/** 하키 옷의 그물 짜임 (작게 그릴 때는 뺀다: 무늬가 어른거린다) */
let mesh = null;
function knit(g, k) {
  const cell = 0.0112; if (cell * S * k < 5) return;
  if (!mesh) {
    mesh = document.createElement('canvas'); mesh.width = mesh.height = 32; const m = mesh.getContext('2d');
    for (const [x, y] of [[8, 8], [24, 24]]) { m.fillStyle = 'rgba(0,0,0,.15)'; m.beginPath(); m.ellipse(x, y, 3.6, 5, 0, 0, 7); m.fill(); m.fillStyle = 'rgba(255,255,255,.12)'; m.beginPath(); m.ellipse(x, y + 6.6, 3.4, 1.5, 0, 0, 7); m.fill(); }
  }
  g.save(); g.scale(cell / 32, cell / 32); g.fillStyle = g.createPattern(mesh, 'repeat'); g.fillRect(-0.6 * 32 / cell, -0.1 * 32 / cell, 1.2 * 32 / cell, 1.1 * 32 / cell); g.restore();
}

/** 두 색의 밝기 차이 (1 = 같음) */
const lum = (c) => { const n = parseInt(COLORS[c].slice(1), 16), f = (v) => ((v /= 255) <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) + 0.05; };
export const far = (a, b) => Math.max(lum(a), lum(b)) / Math.min(lum(a), lum(b));
/** 두 색이 얼마나 달라 보이나 (빛깔까지) */
const apart = (a, b) => Math.hypot(...[16, 8, 0].map((s) => ((parseInt(COLORS[a].slice(1), 16) >> s) & 255) - ((parseInt(COLORS[b].slice(1), 16) >> s) & 255)));
/** 번호가 놓이는 바탕 색들 */
export const under = (d) => (d.pattern === 'chest' ? [d.trim] : d.pattern === 'sash' ? [d.body, d.trim] : [d.body]);
/** 이름, 번호, 번호 테두리의 색: 팀 색(두 줄 색)부터 쓰고, 어떻게 골라도 바탕마다 번호나 테두리 가운데 하나는 또렷하다 (2.3배) */
export function inks(d) {
  const on = under(d), CLEAR = 2.3, rest = ['white', 'black', 'navy', 'yellow'], least = (c, list) => Math.min(...list.map((q) => far(c, q)));
  const team = (list, grounds) => [...new Set(list)].sort((a, b) => least(b, grounds) - least(a, grounds));
  const mine = team(d.pattern === 'chest' ? [d.body, d.trim2] : [d.trim, d.trim2], on), split = (f, e) => !e || apart(f, e) > 70;
  let num = 'white', edge = 'black';
  for (const f of [...mine, ...rest]) {
    const e = [...mine.filter((c) => c !== f), null, ...rest].filter((c) => split(f, c)).find((c) => on.every((q) => far(f, q) >= CLEAR || (c && far(c, q) >= CLEAR)));
    if (e !== undefined) { num = f; edge = e; break; }
  }
  return { name: [...team([d.trim, d.trim2], [d.body]), ...rest].find((c) => far(c, d.body) >= CLEAR), num, edge };
}
/** 천을 덧대고 가장자리를 촘촘히 박은 글자. edge: 바깥에 한 겹 더 댄 색 */
function patch(g, text, at, ink, edge, k) {
  const l = lineOf(text, (px) => `900 ${px}px ${FONT}`), squeeze = Math.min(1, Math.max(0.64, at.max / (l.w * at.h))), h = Math.min(at.h, at.max / (l.w * squeeze)); // 긴 이름은 진짜 유니폼처럼 글자를 좁힌다
  const px = l.k / h, e = edge ? 0.034 * h : 0, big = at.h > 0.12; // px: 1미터가 글자 자리에서 얼마인지, e: 테두리 폭
  const tone = (c) => (lum(c) > 0.25 ? `rgba(0,0,0,${big ? 0.26 : 0.18})` : `rgba(255,255,255,${big ? 0.28 : 0.2})`);
  g.save(); g.translate(0, at.y - (at.h - h) / 2); g.scale(h * squeeze, h); g.lineJoin = 'miter'; g.miterLimit = 2.5;
  const shade = (on) => { g.shadowColor = on ? 'rgba(0,0,0,.4)' : 'transparent'; g.shadowBlur = on ? 0.005 * S * k : 0; g.shadowOffsetY = on ? 0.002 * S * k : 0; g.shadowOffsetX = on ? 0.001 * S * k : 0; };
  const rim = (w, c, dash) => { g.lineWidth = w * px; g.strokeStyle = c; g.setLineDash(dash ? [0.0024 * px, 0.0024 * px] : []); l.stroke(g); };
  if (edge) { shade(true); rim(e * 2, COLORS[edge]); shade(false); rim(e * 2 + 0.0008, tone(edge), true); rim(Math.max(0.001, e * 2 - 0.0052), COLORS[edge]); }
  shade(true); g.fillStyle = COLORS[ink]; l.fill(g); shade(false);
  rim(big ? 0.0038 : 0.0026, tone(ink), true); // 가장자리 박음질
  g.restore();
}

/**
 * 캔버스에 벽과 유니폼을 그린다. 캔버스 크기(px)는 부르는 쪽이 정하고, 유니폼이 꽉 차게 자른다.
 * d: 유니폼, side: 'back'(이름과 번호) 또는 'front'(끈 목과 번호), wall: false 면 유니폼만 (배경 없이), close: 납작한 칸에 이름과 번호만 크게
 */
export async function drawJersey(cv, d, { wall = true, side = 'back', close = false } = {}) {
  d = cleanJersey(d);
  const [cloth, mask] = await loadArt(side);
  if (side === 'back' && /[^\x00-\x7f]/.test(d.name)) try { await Promise.all(['"Noto Sans KR"', '"Noto Sans JP"'].map((f) => document.fonts.load(`900 60px ${f}`, d.name))); } catch { /* 대체 글꼴로 */ }
  const cw = cv.width, ch = cv.height, r = cw / ch, box = wall ? [1.02, 1.03] : [0.95, 0.97], want = Math.max(box[0], box[1] * r) * S;
  const wide = wall && !close && want > W, w = wide ? want : Math.min(W, want), h = Math.min(H, w / r), x = (W - w) / 2, k = cw / w; // wide: 벽 그림보다 옆으로 긴 칸
  const y = Math.max(0, Math.min(H - h, O[1] + (close ? 0.38 : MID) * S - h / 2));
  const at = (g, img) => { const q = img.width / W; if (wide) g.drawImage(img, 0, y * q, img.width, h * q, -x * k, 0, W * k, ch); else g.drawImage(img, x * q, y * q, w * q, h * q, 0, 0, cw, ch); };
  const layer = document.createElement('canvas'); layer.width = cw; layer.height = ch;
  const g = layer.getContext('2d'), ink = inks(d), spot = spots(d, side);
  g.setTransform(S * k, 0, 0, S * k, (O[0] - x) * k, (O[1] - y) * k);
  dye(g, d, side); knit(g, k); sew(g, side);
  if (spot.name) patch(g, d.name.trim().toUpperCase(), spot.name, ink.name, null, k);
  if (d.num) patch(g, d.num, spot.num, ink.num, ink.edge, k);
  if (side === 'front') laces(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'multiply'; at(g, cloth);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.07; at(g, cloth); g.globalAlpha = 1; // 남색과 검정에서도 두께가 보이게
  g.globalCompositeOperation = 'destination-in'; at(g, mask);
  const out = cv.getContext('2d');
  out.clearRect(0, 0, cw, ch);
  if (wide) { const q = cloth.width / W; out.drawImage(cloth, 0, y * q, 24 * q, h * q, 0, 0, cw / 2, ch); out.drawImage(cloth, (W - 24) * q, y * q, 24 * q, h * q, cw / 2, 0, cw / 2, ch); } // 양옆은 벽의 가장자리를 늘여서
  if (wall) at(out, cloth);
  out.drawImage(layer, 0, 0);
  return cv;
}

/** 저장, 공유할 그림 (1080 x 1350, 인스타 피드와 메신저 크기): 앞과 뒤를 함께 */
export async function jerseyPicture(d) {
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
  const g = cv.getContext('2d'), [bg] = await loadArt('back');
  g.drawImage(bg, 0, 0, 200, 120, 0, 0, 1080, 1350); // 벽의 밝은 쪽을 크게
  for (const [side, x, y] of [['back', 372, 56], ['front', 8, 520]]) {
    const one = document.createElement('canvas'); one.width = 700; one.height = 715; await drawJersey(one, d, { wall: false, side });
    g.save(); g.shadowColor = 'rgba(20,40,70,.34)'; g.shadowBlur = 34; g.shadowOffsetX = 14; g.shadowOffsetY = 20; g.drawImage(one, x, y); g.restore();
  }
  g.textAlign = 'right'; g.fillStyle = '#0B1B33'; g.font = '900 36px Sansita, system-ui, sans-serif'; g.fillText('puck-trainer.com', 1040, 1306);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}
