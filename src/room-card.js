// 자랑하기 (2026-12-29 운영자: 공유를 누르면 방부터 진열장까지 한눈에 볼 수 있게): 방과, 받은 트로피와 메달을 모두 세운 진열장을 세로 한 장(1080 x 1350, 4:5)에.
// 못 받은 것과 진행률은 넣지 않는다 (자랑이라서). 어린이 보호: 별명은 처음에는 빼고, 켜면 유니폼의 이름과 방 제목에만. 얼굴, 나이, 팀, 회원 번호는 어디에도 없다
import { CLOTH, IMG, ownsNow } from './room.js';
import { drawFlags } from './room-flag.js';
import { FRAME, GOAL, H, ITEMS, LETTER_H, MAGNETS, W, findItem, layout, letters, loadRoom, magnetAt } from './room-items.js';
import { LETTERS } from './room-letters.js';
import { SHELF_IDS } from './room-case.js';
import { SIZES } from './room-sizes.js';
import { drawJersey, loadJersey } from './jersey.js';
import { tr } from './i18n.js';
import { font, F } from './theme.js';
import qrcode from './vendor/qrcode.mjs';

const CW = 1080, CH = 1350, NAVY = '#0B1B33', YELLOW = '#FFC72C';
const loaded = new Map(), load = (name) => { if (!loaded.has(name)) loaded.set(name, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { loaded.delete(name); ok(null); }; i.src = IMG + name; })); return loaded.get(name); };
const round = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
/** 글자가 maxW 보다 넓으면 줄인다 */
function say(g, str, x, y, size, maxW, fam, weight, align = 'left') { let s = size; g.textAlign = align; do { g.font = font(fam, s, weight); s -= 2; } while (s > 14 && g.measureText(str).width > maxW); g.fillText(str, x, y); return g.measureText(str).width; }
/** 제목: 52px 에서 30px 까지 줄이고, 그래도 넘치면 끝을 잘라 … 를 붙인다 */
function fitTitle(g, str, x, y, maxW) {
  let s = 52; g.textAlign = 'left'; const fits = (px) => { g.font = font(F.display, px, 900); return g.measureText(str).width <= maxW; };
  while (s > 30 && !fits(s)) s -= 2;
  if (!fits(s)) { const t = [...str]; while (t.length > 1 && g.measureText(t.join('') + '…').width > maxW) t.pop(); str = t.join('').trimEnd() + '…'; }
  g.fillText(str, x, y);
}

/** 방 그림 위에 지금 놓인 그대로 (좌표는 방 그림 px) */
async function room(g, there, { mag, flag }, jersey, stats, week, k) {
  const bg = await load('room.webp'); if (bg) g.drawImage(bg, 0, 0, W, H); drawFlags(g, flag, k);
  const things = Object.entries(there).sort(([, a], [, b]) => a.y - b.y), thing = async (list) => { for (const [id, p] of list) { const i = await load(`${id}.webp`); if (!i) continue; g.drawImage(i, p.left, p.top, p.w, p.h); } };
  await thing(things.filter(([id, p]) => p.y < 500 && !findItem(id).hang));
  for (const { side, x, y, w, h } of CLOTH) { if (!jersey) break; const c = document.createElement('canvas'); c.width = Math.round(w * 2); c.height = Math.round(h * 2); await drawJersey(c, jersey, { wall: false, side }).catch(() => {}); g.save(); g.shadowColor = 'rgba(20,34,58,.42)'; g.shadowBlur = 8; g.shadowOffsetX = 4; g.shadowOffsetY = 5; g.drawImage(c, FRAME.x + x, FRAME.y + y, w, h); g.restore(); }
  const stick = (cx, cy, r, fn) => { g.save(); g.translate(FRAME.x + cx * FRAME.w, FRAME.y + cy * FRAME.h); g.rotate((r * Math.PI) / 180); fn(); g.restore(); };
  for (const m of MAGNETS) { const at = magnetAt(m, mag), i = at && await load(`mag-${m.id}.webp`); if (!i) continue; const s = SIZES[`mag-${m.id}`], h = m.h * FRAME.h, w = (h * s.w) / s.h; stick(...at, m.r, () => g.drawImage(i, -w / 2, -h / 2, w, h)); }
  for (const l of letters(mag)) { const a = LETTERS.art(l.ch, l.color), i = await load(a.file); if (!i) continue; const h = LETTER_H * FRAME.h, w = (h * LETTERS.cell[0]) / LETTERS.cell[1], sw = i.width / a.cols, sh = i.height / a.rows; stick(...l.at, ((l.n * 37) % 9) - 4, () => g.drawImage(i, a.col * sw, a.row * sh, sw, sh, -w / 2, -h / 2, w, h)); }
  await thing(things.filter(([id, p]) => p.y >= 500 || findItem(id).hang));
  if (bg) { g.save(); g.beginPath(); GOAL.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip(); g.drawImage(bg, 0, 0, W, H); g.restore(); } // 메달이 골대 뒤로
  g.fillStyle = '#44546C'; say(g, tr('지금까지 터치'), 1196, 186, 17, 170, F.sans, 700); g.fillStyle = NAVY; say(g, stats.touches, 1196, 228, 42, 160, F.display, 900); g.fillStyle = '#44546C'; say(g, `★ ${stats.stars}`, 1196, 258, 20, 160, F.sans, 700);
  g.fillStyle = NAVY; say(g, tr('이번 주'), 1200, 376, 17, 150, F.sans, 800);
  for (const [i, d] of week.entries()) { const x = 1206 + i * 21.5; g.fillStyle = '#44546C'; say(g, d.letter, x, 398, 12, 20, F.sans, 700, 'center'); g.beginPath(); g.arc(x, 416, 8.5, 0, 7); if (d.stamp) { g.fillStyle = NAVY; g.fill(); g.fillStyle = YELLOW; say(g, '★', x, 421, 13, 20, F.sans, 700, 'center'); } else { g.strokeStyle = '#9FB3CB'; g.lineWidth = 1.4; g.setLineDash([3, 2.4]); g.stroke(); g.setLineDash([]); } }
}

/** 불 켜진 진열장: 받은 것을 많은 만큼 여러 줄로. (x, y, w, h) 안에 */
async function shelves(g, ids, x, y, w, h) {
  const n = ids.length, rows = n <= 5 ? 1 : n <= 12 ? 2 : n <= 27 ? 3 : n <= 44 ? 4 : 5, per = Math.ceil(n / rows), rh = h / rows;
  const pics = new Map(await Promise.all(ids.map(async (id) => [id, await load(`${id}.webp`)])));
  for (let r = 0; r < rows; r++) {
    const list = ids.slice(r * per, (r + 1) * per), cell = Math.min(w / per, rh * 1.35), x0 = x + (w - cell * list.length) / 2, base = y + rh * (r + 1) - 16;
    const glow = g.createRadialGradient(x + w / 2, y + rh * r + rh * 0.35, 10, x + w / 2, y + rh * r + rh * 0.4, w * 0.55); glow.addColorStop(0, 'rgba(126,176,232,.34)'); glow.addColorStop(1, 'rgba(126,176,232,0)'); g.fillStyle = glow; g.fillRect(x, y + rh * r, w, rh);
    for (const [i, id] of list.entries()) { const p = pics.get(id); if (!p) continue; const k = Math.min((cell - 10) / p.width, (rh - 34) / p.height), pw = p.width * k, ph = p.height * k; g.drawImage(p, x0 + cell * i + (cell - pw) / 2, base - ph + (findItem(id).hang ? -4 : SIZES[id].ground * ph), pw, ph); }
    const glass = g.createLinearGradient(0, base, 0, base + 9); glass.addColorStop(0, 'rgba(205,230,250,.95)'); glass.addColorStop(1, 'rgba(120,170,215,.5)'); g.fillStyle = glass; round(g, x, base, w, 8, 4); g.fill();
  }
}

/**
 * 자랑하기 그림 한 장. d: { facts, title(방 제목), name: 별명을 넣을지, link }. 반환: 캔버스
 */
export async function drawRoomCard(d) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); if (!g) return null; g.imageSmoothingQuality = 'high';
  try { await Promise.all(['900 60px Sansita', '700 30px Poppins'].map((f) => document.fonts?.load(f))); } catch { /* 대체 글꼴 */ }
  const r = loadRoom(), owns = ownsNow(d.facts, r.got), there = layout(owns, r.put), mine = loadJersey(), jersey = mine && (d.name ? mine : { ...mine, name: '' }), order = [...new Set([...SHELF_IDS.flat()])].filter(owns), n = order.length, lang = document.documentElement.lang || 'ko';
  g.fillStyle = NAVY; g.fillRect(0, 0, CW, CH);
  // 위: 제목 줄. 오른쪽 숫자를 먼저 그리고 남은 폭에 제목을 맞춘다 (긴 별명이 '트로피와 메달'과 겹치지 않게)
  g.textBaseline = 'alphabetic';
  const cup = `${n} / ${ITEMS.length}`; g.fillStyle = YELLOW; const cw = say(g, cup, CW - 44, 76, 40, 260, F.display, 900, 'right'); g.fillStyle = '#C9DBF0'; const lw = say(g, tr('트로피와 메달'), CW - 44 - cw - 14, 74, 24, 260, F.sans, 700, 'right');
  g.fillStyle = '#fff'; fitTitle(g, d.name ? d.title : tr('나의 하키 방'), 44, 78, CW - 44 - cw - 14 - lw - 32 - 44);
  // 가운데: 방 전체 (깃발까지). 아직 받은 것이 없으면 진열장 대신 방을 크게
  const rh = n ? Math.round(((CW - 48) * H) / W) : CH - 112 - 132, caseH = n ? CH - 112 - rh - 24 - 132 : 0, k = Math.max((CW - 48) / W, rh / H), vw = (CW - 48) / k, sx = Math.max(0, Math.min(W - vw, 868 - vw / 2)), sy = 0;
  g.save(); round(g, 24, 112, CW - 48, rh, 26); g.clip(); g.translate(24 - sx * k, 112 - sy * k); g.scale(k, k); await room(g, there, r, jersey, { touches: d.facts.touches.toLocaleString(lang), stars: d.facts.stars }, d.week, k); g.restore();
  // 아래: 진열장
  if (n) { const y = 112 + rh + 24; const back = g.createLinearGradient(0, y, 0, y + caseH); back.addColorStop(0, '#1B3A68'); back.addColorStop(1, '#122A50'); g.fillStyle = back; round(g, 24, y, CW - 48, caseH, 26); g.fill(); g.save(); round(g, 24, y, CW - 48, caseH, 26); g.clip(); await shelves(g, order, 48, y + 10, CW - 96, caseH - 14); g.restore(); g.strokeStyle = '#C58A3F'; g.lineWidth = 6; round(g, 24, y, CW - 48, caseH, 26); g.stroke(); }
  // 맨 아래: 어디에서 만든 것인지
  g.fillStyle = '#fff'; say(g, 'Puck Dribble Trainer', 44, CH - 68, 34, 700, F.display, 900); g.fillStyle = '#C9DBF0'; say(g, tr('카메라로 하는 무료 하키 스틱핸들링 게임'), 44, CH - 30, 24, 780, F.sans, 600);
  try { const q = qrcode(0, 'M'); q.addData(d.link); q.make(); const m = q.getModuleCount(), s = 104, x = CW - 44 - s, y = CH - 118, u = s / (m + 2); g.fillStyle = '#fff'; round(g, x, y, s, s, 10); g.fill(); g.fillStyle = NAVY; for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) if (q.isDark(a, b)) g.fillRect(x + (b + 1) * u, y + (a + 1) * u, Math.ceil(u), Math.ceil(u)); } catch { /* QR 없이 */ }
  return c;
}
export const roomLink = (lang) => `https://puck-trainer.com${lang === 'ko' ? '' : `/${lang}`}/?utm_source=room_card&utm_medium=social&utm_campaign=my_room`;

/**
 * 자랑하기 창: 그림을 먼저 보여 주고, 공유하거나 저장한다. 아이폰은 단추를 누른 그 순간에만 공유 시트를 열어 주므로 그림을 미리 만들어 둔다.
 * hooks: { facts(), week(), lang(), title(): 방 제목, nick: 별명이 있나, track(이름, 값), say(글) }
 */
export async function openCard(body, hooks) {
  let name = false, blob = null, turn = 0; const lang = hooks.lang(), hasName = !!loadJersey()?.name?.trim() || hooks.nick;
  body.innerHTML = `<div class="bg-pic"><img alt="내 방과 진열장을 한 장에 담은 그림"></div><div class="bg-side">${hasName ? '<label class="bg-name"><input type="checkbox"><span>이름도 넣기</span></label>' : ''}<button type="button" class="btn btn-primary bg-share">공유하기</button><button type="button" class="btn bg-save">그림 저장</button></div>`;
  const img = body.querySelector('img'), share = body.querySelector('.bg-share'), keep = body.querySelector('.bg-save'), file = () => new File([blob], 'my-hockey-room.png', { type: 'image/png' });
  const can = (() => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } })(); if (!can) { share.remove(); keep.classList.add('btn-primary'); } // 공유 시트가 없는 컴퓨터는 저장만
  async function make() {
    const me = ++turn; body.classList.add('busy'); share.disabled = keep.disabled = true;
    const c = await drawRoomCard({ facts: hooks.facts(), week: hooks.week(), title: tr(hooks.title()), name, link: roomLink(lang) }), b = c && await new Promise((ok) => c.toBlob(ok, 'image/png')); if (me !== turn || !b) return;
    blob = b; if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(b); share.disabled = keep.disabled = false; body.classList.remove('busy');
  }
  body.querySelector('.bg-name input')?.addEventListener('change', (e) => { name = e.target.checked; make(); });
  share.addEventListener('click', async () => { try { await navigator.share({ files: [file()], text: roomLink(lang) }); hooks.track('room_share', { method: 'share' }); } catch (e) { if (e?.name !== 'AbortError') save(); } });
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-hockey-room.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); hooks.track('room_share', { method: 'download' }); hooks.say('그림을 저장했어요'); };
  keep.addEventListener('click', save); await make();
}
