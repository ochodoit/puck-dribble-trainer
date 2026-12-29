// 내 방 오른쪽 벽의 네모난 깃발 두 장 (2026-12-29 운영자: 적고 싶은 문구나 목표를 써 놓을 수 있게, 목표 글자가 잘 보이게 네모로). 누르면 깃발 앞으로 다가서고, 적는 대로 천 위에 바로 보인다.
// 천은 방 그림에 그려져 있다 (docs/room-art/flags.py, flags.mjs). 글은 벽의 기울기에 맞춰 여기서 쓴다. 이 기기에, 회원은 계정에도 저장한다 (room-items.js saveFlag, room-save.js)
import { cleanFlag, loadRoom, saveFlag } from './room-items.js';
import { tr } from './i18n.js';

/** 방 그림(1672 x 941)에서 깃발의 자리: 왼쪽 변과 오른쪽 변의 x, 그 변의 [위, 아래]. ink: 글자 색 */
export const FLAGS = [
  { id: 'a', x0: 1466, x1: 1654, left: [126, 214], right: [70, 172], ink: '#FFFFFF' },
  { id: 'b', x0: 1466, x1: 1654, left: [234, 320], right: [196, 296], ink: '#0B1B33' },
];
const FONT = '"Noto Sans KR", "Noto Sans JP", Poppins, system-ui, sans-serif', WIDE = 400, HIGH = 200;
/** 네모 안에 가장 크게 들어가는 줄 나누기: 한 줄이나 두 줄 (띄어쓰기에서, 띄어쓰기가 없으면 반으로) */
function lines(g, text) {
  const size = (rows) => { g.font = `900 100px ${FONT}`; return Math.min(...rows.map((r) => (WIDE * 0.8 * 100) / Math.max(1, g.measureText(r).width)), rows.length === 1 ? HIGH * 0.54 : HIGH * 0.335); };
  const cut = [...text].flatMap((ch, i, a) => (ch === ' ' ? [[a.slice(0, i).join(''), a.slice(i + 1).join('')]] : [])), half = [...text]; if (!cut.length && half.length > 6) cut.push([half.slice(0, Math.ceil(half.length / 2)).join(''), half.slice(Math.ceil(half.length / 2)).join('')]);
  return [[text], ...cut].map((rows) => [rows, size(rows)]).sort((a, b) => b[1] - a[1])[0];
}
/** 깃발 하나에 글을 (g 의 좌표는 방 그림 px, k: 그 1px 가 캔버스의 몇 점) */
function write(g, f, text, k, alpha = 1) {
  const z = Math.max(1, ((f.x1 - f.x0) * k) / WIDE), c = document.createElement('canvas'); c.width = Math.ceil(WIDE * z); c.height = Math.ceil(HIGH * z); const q = c.getContext('2d'); q.scale(z, z);
  const [rows, s] = lines(q, text); q.font = `900 ${s}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = f.ink; q.shadowColor = f.id === 'a' ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.4)'; q.shadowOffsetY = 1.5 * z; q.shadowBlur = z;
  rows.forEach((r, i) => q.fillText(r, WIDE / 2, HIGH / 2 + s * 0.04 + (i - (rows.length - 1) / 2) * s * 1.14));
  const n = Math.round((f.x1 - f.x0) * k); g.save(); g.globalAlpha = alpha; g.imageSmoothingQuality = 'high'; // 세로로 한 점씩 잘라 벽의 기울기대로
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, top = f.left[0] + (f.right[0] - f.left[0]) * t, low = f.left[1] + (f.right[1] - f.left[1]) * t; g.drawImage(c, (i * c.width) / n, 0, c.width / n, c.height, f.x0 + i / k, top, 1 / k, low - top); }
  g.restore();
}
/** 깃발 두 장. k: 방 그림 1px 가 캔버스의 몇 점, hint: 아무것도 안 적었을 때 흐린 안내 (방에서만, 자랑하기 그림에는 없음) */
export function drawFlags(g, flag, k = 1, hint = false) {
  for (const f of FLAGS) if (flag?.[f.id]) write(g, f, flag[f.id], k);
  if (hint && !flag?.a && !flag?.b) write(g, FLAGS[0], tr('내 목표 쓰기'), k, 0.6);
}

/** 적는 칸을 연다. c: { root, id, focus(다가서기), paint(), leave(), hooks } */
export function openFlag({ root, id, paint, leave, hooks }) {
  const was = loadRoom().flag?.[id] || '', box = document.createElement('form'); box.className = 'rm-write';
  box.innerHTML = '<input type="text" maxlength="24" autocomplete="off" enterkeyhint="done" aria-label="깃발에 적을 글" placeholder="예: 별 50개!" data-ugc><button type="submit" class="rt-done">완료</button>';
  const input = box.querySelector('input'); input.value = was; root.append(box);
  const now = () => cleanFlag(input.value); let done = false;
  input.addEventListener('input', () => paint({ ...loadRoom().flag, [id]: now() }));
  const finish = () => { if (done) return; done = true; if (now() !== was) { saveFlag(id, now()); hooks.moved?.(); hooks.track?.('room_flag', { flag: id }); hooks.sound?.('tick'); } box.remove(); leave(); };
  box.addEventListener('submit', (e) => { e.preventDefault(); finish(); });
  input.focus({ preventScroll: true }); input.select(); return finish;
}
