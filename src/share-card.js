// 결과 공유 카드: 방금 끝낸 판을 스포츠 트레이딩 카드처럼 그린 이미지로 만들어
// 휴대폰 공유 시트로 보낸다 (공유 시트가 없는 컴퓨터는 이미지를 내려받고 글·링크를 복사). 크기는 둘:
//  - card  1080×1350 (4:5): 인스타 피드·카톡·LINE
//  - story 1080×1920 (9:16): 인스타 스토리·유튜브 쇼츠·틱톡. 같은 카드를 위아래로 늘린 모양 (늘어난 높이는 그림 창과 큰 점수에)
//    위·아래 STORY_SAFE(250px)는 그 앱들의 버튼·이름이 덮는 자리라 바탕 무늬만 두고 글자·QR 은 그 안쪽에만
//  - 디자인: 잉크 바탕 + 포일(파랑→노랑) 테두리의 흰 카드, 노란 그림 창(스틱·퍽), 이름표, 큰 점수, 기록 3칸,
//    맨 아래 파란 띠에 '이 기록 깨러 가기 →' + QR (도전 링크). 브랜드 색은 theme.js (남색, 흰색, 파랑, 노랑)
//  - 별명·얼굴·카메라 영상은 넣지 않는다 (어린이 선수 보호): 게임 이름·시간·난이도·점수·결과 숫자만 (두 크기 모두)
//  - 링크(=QR): https://puck-trainer.com/<언어>/play/?ch=모드.초.난이도.점수 + utm (main.js readLinkChallenge 가 읽는다)
//    세로 카드는 utm_content=story 를 더 붙여, 그 카드로 온 사람을 구글 애널리틱스에서 따로 볼 수 있게 한다 (도전 내용 ch 는 같음)
//  - 그림은 결과 화면이 열릴 때 두 크기 모두 미리 만들어 둔다: 아이폰 사파리는 버튼을 누른 그 순간에만 공유 시트를 열어 주므로
import { tr, getLang } from './i18n.js';
import { C, F, font } from './theme.js';
import qrcode from './vendor/qrcode.mjs';

export const CARD_W = 1080, CARD_H = 1350;
export const STORY_W = 1080, STORY_H = 1920;
/** 스토리·쇼츠·틱톡 화면에서 위·아래 앱 버튼(프로필·답장·좋아요·설명)이 덮는 높이: 이 안에는 글자·QR 을 두지 않는다 */
export const STORY_SAFE = 250;
/** 고를 수 있는 크기 (앞이 기본) */
export const CARD_SIZES = ['card', 'story'];
const SITE = 'https://puck-trainer.com';

/** 도전 링크: 그 언어의 게임 주소 + ?ch=모드.초.난이도.점수 + 유입 꼬리표 (세로 카드는 utm_content=story) */
export function shareLink({ modeId, seconds = 60, level = 'normal', score = 0, size = 'card' }, lang = getLang()) {
  const base = `${SITE}${lang === 'ko' ? '' : `/${lang}`}/play/`;
  const q = new URLSearchParams({ ch: `${modeId || 'arcade'}.${Math.round(seconds) || 60}.${level || 'normal'}.${Math.round(score) || 0}`, utm_source: 'share_card', utm_medium: 'social', utm_campaign: `result_${modeId || 'game'}` });
  if (size === 'story') q.set('utm_content', 'story');
  return `${base}?${q}`;
}

/**
 * 크기별 자리. card 는 예전 카드 그대로, story 는 카드(포일 테두리)를 위·아래 STORY_SAFE 안쪽에 두고
 * 늘어난 높이를 그림 창(+90)과 큰 점수(200→240px)에 나눠 준다. 아래 날짜 줄(footY)도 안쪽.
 * 돌려줌: 캔버스 W·H, 카드(cx,cy,cw,ch)·종이(ix,iy,iw,ih), 그림 창 높이 ph, 점수 크기·간격, 파란 띠 by, QR 자리, 안전 여백 safe
 */
export function cardLayout(size = 'card') {
  const story = size === 'story';
  const W = story ? STORY_W : CARD_W, H = story ? STORY_H : CARD_H;
  const cx = 56, cw = W - 112, cy = story ? 272 : 48, ch = story ? 1336 : H - 150;
  const ix = cx + 16, iy = cy + 16, iw = cw - 32, ih = ch - 32;
  const by = iy + ih - 196; // 맨 아래 파란 띠 (높이 196)
  return {
    size: story ? 'story' : 'card', W, H, cx, cy, cw, ch, ix, iy, iw, ih, by,
    ph: story ? 470 : 380, scoreSize: story ? 240 : 200, scoreGap: story ? 344 : 306,
    footY: story ? cy + ch + 44 : H - 44,
    qr: { x: ix + iw - 214, y: by + 20, s: 176 },
    safe: story ? STORY_SAFE : 0,
  };
}

/** 공유 글: "아케이드, 1분: 128. 이 기록 깰 수 있어요?" (+ 링크는 따로. 일본어는 ：와 。) */
export function shareText({ title, score }) {
  const q = tr('이 기록 깰 수 있어요?');
  return getLang() === 'ja' ? `${title}：${score}。${q}` : `${title}: ${score}. ${q}`;
}

const loadImage = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

/** 둥근 사각형 경로 (roundRect 가 없는 오래된 브라우저는 그냥 사각형) */
export function box(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

/** 글자가 maxW 보다 넓으면 줄인다 */
export function fit(ctx, str, size, maxW, family, weight) {
  let s = size;
  ctx.font = font(family, s, weight);
  while (s > 16 && ctx.measureText(str).width > maxW) { s -= 2; ctx.font = font(family, s, weight); }
  return s;
}

/** QR 을 (x, y) 에 size 크기로 (흰 바탕 + 잉크 칸) */
export function drawQR(ctx, text, x, y, size) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), quiet = 2, cell = size / (n + quiet * 2);
  ctx.fillStyle = '#FFFFFF'; box(ctx, x, y, size, size, 14); ctx.fill();
  ctx.fillStyle = C.ink;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(x + (c + quiet) * cell, y + (r + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
}

/** 별 하나 (등급 표시) */
function star(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}

/**
 * 카드 그리기. data: { title(번역된 게임 이름·시간·난이도), modeName, sub(시간·난이도), score, isBest, level, stats: [[이름, 값], ...], link }
 * size: 'card'(4:5) | 'story'(9:16). 돌려줌: 다 그린 캔버스 (그리지 못하면 null)
 */
export async function drawCard(data, size = 'card', doc = globalThis.document) {
  const L = cardLayout(size);
  const cv = doc.createElement('canvas');
  cv.width = L.W; cv.height = L.H;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  // 글꼴이 늦게 오면 대체 글꼴로 그려지므로, 쓰는 굵기를 먼저 불러 둔다 (오프라인이면 그냥 진행)
  try { await Promise.all(['900 120px Sansita', '900 58px Fraunces', '700 120px Caveat', '700 40px Poppins', '600 40px Poppins'].map((f) => doc.fonts?.load(f))); } catch { /* 대체 글꼴 */ }
  const art = await loadImage('icons/hero-art.webp');
  const { W, H } = L;

  // 1) 바탕: 잉크 + 대각선 줄무늬 (파랑과 노랑, 아주 옅게). 세로 카드는 앱 버튼이 덮는 위·아래까지 이 무늬만
  ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.16; ctx.lineWidth = 26;
  for (let i = -H; i < W + H; i += 120) { ctx.strokeStyle = (i / 120) % 2 ? C.blue : C.yellow; ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke(); }
  ctx.restore();

  // 2) 카드: 포일 테두리 + 흰 바탕
  const { cx, cy, cw, ch, ix, iy, iw, ih } = L;
  const foil = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
  foil.addColorStop(0, C.blue); foil.addColorStop(0.2, '#D6E8FA'); foil.addColorStop(0.35, C.yellow); foil.addColorStop(0.5, '#FFF6DA'); foil.addColorStop(0.65, C.yellow); foil.addColorStop(0.8, '#D6E8FA'); foil.addColorStop(1, C.blue);
  ctx.fillStyle = foil; box(ctx, cx, cy, cw, ch, 44); ctx.fill();
  ctx.fillStyle = C.paper; box(ctx, ix, iy, iw, ih, 32); ctx.fill();
  ctx.save(); box(ctx, ix, iy, iw, ih, 32); ctx.clip();

  // 3) 머리띠: 로고 + 등급(난이도 별)
  ctx.fillStyle = C.ink; ctx.fillRect(ix, iy, iw, 132);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.paper; ctx.font = font(F.logo, 58, 900); ctx.fillText('Puck Dribble', ix + 36, iy + 84);
  ctx.fillStyle = C.red; ctx.font = font('"Caveat", cursive', 60, 700); ctx.fillText('Trainer', ix + 412, iy + 108);
  const stars = { easy: 1, normal: 2, hard: 3 }[data.level] || 2;
  ctx.fillStyle = C.yellow;
  for (let i = 0; i < 3; i++) { ctx.globalAlpha = i < stars ? 1 : 0.25; star(ctx, ix + iw - 150 + i * 46, iy + 52, 18); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'right'; ctx.font = font(F.sans, 22, 700); ctx.fillStyle = C.paper;
  ctx.fillText(String(data.tier || '').toUpperCase(), ix + iw - 36, iy + 104);

  // 4) 그림 창: 노랑 + 속도선 + 스틱·퍽 (곱하기)
  const px = ix + 32, py = iy + 160, pw = iw - 64, ph = L.ph;
  ctx.save(); box(ctx, px, py, pw, ph, 24); ctx.clip();
  const glow = ctx.createRadialGradient(px + pw * 0.55, py + ph * 0.6, 20, px + pw * 0.55, py + ph * 0.6, pw * 0.7);
  glow.addColorStop(0, '#FFE28A'); glow.addColorStop(1, C.yellow);
  ctx.fillStyle = glow; ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(11,27,51,0.13)'; ctx.lineWidth = 6;
  for (let i = 0, n = Math.floor((ph - 30) / 26) + 1; i < n; i++) { const yy = py + 30 + i * 26; ctx.beginPath(); ctx.moveTo(px + 20 + (i % 3) * 40, yy); ctx.lineTo(px + 260 + (i % 4) * 50, yy); ctx.stroke(); }
  ctx.fillStyle = 'rgba(22,102,197,0.2)';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 9; c++) { ctx.beginPath(); ctx.arc(px + pw - 40 - c * 22, py + 26 + r * 22, 4 + (c + r) % 3, 0, Math.PI * 2); ctx.fill(); }
  if (art) {
    ctx.globalCompositeOperation = 'multiply';
    const w = pw * 0.92, h = (art.naturalHeight / art.naturalWidth) * w;
    ctx.drawImage(art, px + pw - w - 6, py + ph - h + 14, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 5; box(ctx, px, py, pw, ph, 24); ctx.stroke();
  if (data.isBest) { // 신기록 도장
    ctx.save(); ctx.translate(px + 150, py + 70); ctx.rotate(-0.14);
    const label = tr('최고 기록!');
    ctx.font = font(F.sans, 36, 700); const w = ctx.measureText(label).width + 52;
    ctx.fillStyle = C.ink; box(ctx, -w / 2, -34, w, 68, 34); ctx.fill();
    ctx.strokeStyle = C.paper; ctx.lineWidth = 4; box(ctx, -w / 2 + 6, -28, w - 12, 56, 28); ctx.stroke();
    ctx.fillStyle = C.paper; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 2);
    ctx.restore();
  }

  // 5) 이름표: 게임 이름 + 시간·난이도
  const ny = py + ph - 26;
  ctx.fillStyle = C.ink; box(ctx, px + 40, ny, pw - 80, 104, 18); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.paper; fit(ctx, data.modeName || data.title, 50, pw - 140, F.display, 900); ctx.fillText(data.modeName || data.title, W / 2, ny + 56);
  ctx.fillStyle = C.yellow; fit(ctx, data.sub || '', 26, pw - 140, F.sans, 700); ctx.fillText(data.sub || '', W / 2, ny + 90);

  // 6) 큰 점수 (노랑 그림자 + 남색)
  const sy = ny + L.scoreGap;
  ctx.font = font(F.sans, 30, 700); ctx.fillStyle = C.inkSoft; ctx.fillText(tr('점수'), W / 2, ny + 146);
  const s = String(data.score);
  const scoreSize = fit(ctx, s, L.scoreSize, iw - 160, F.display, 900);
  ctx.font = font(F.display, scoreSize, 900);
  ctx.fillStyle = C.yellow; ctx.fillText(s, W / 2 + 9, sy + 9);
  ctx.fillStyle = C.ink; ctx.fillText(s, W / 2, sy);

  // 7) 기록 3칸
  const stats = (data.stats || []).slice(0, 3);
  if (stats.length) {
    const gap = 18, top = sy + 24, bw = (iw - 96 - gap * (stats.length - 1)) / stats.length;
    stats.forEach(([k, v], i) => {
      const x = ix + 48 + i * (bw + gap);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; box(ctx, x, top, bw, 96, 18); ctx.stroke();
      ctx.fillStyle = C.inkSoft; fit(ctx, String(k), 24, bw - 24, F.sans, 600); ctx.fillText(String(k), x + bw / 2, top + 34);
      ctx.fillStyle = C.ink; fit(ctx, String(v), 46, bw - 24, F.display, 900); ctx.fillText(String(v), x + bw / 2, top + 80);
    });
  }

  // 8) 맨 아래 파란 띠: 도전 문구 + QR
  const { by, qr } = L;
  ctx.fillStyle = C.blue; ctx.fillRect(ix, by, iw, 196);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.paper; fit(ctx, tr('이 기록 깨러 가기 →'), 52, iw - 300, F.sans, 700); ctx.fillText(tr('이 기록 깨러 가기 →'), ix + 40, by + 86);
  ctx.fillStyle = C.paper; ctx.globalAlpha = 0.9; fit(ctx, tr('카메라로 하는 무료 하키 스틱핸들링 게임'), 26, iw - 300, F.sans, 600); ctx.fillText(tr('카메라로 하는 무료 하키 스틱핸들링 게임'), ix + 40, by + 130);
  ctx.font = font(F.sans, 26, 700); ctx.globalAlpha = 1; ctx.fillText('puck-trainer.com', ix + 40, by + 168);
  if (data.link) try { drawQR(ctx, data.link, qr.x, qr.y, qr.s); } catch { /* QR 없이 */ }
  ctx.restore();

  // 9) 카드 아래: 날짜 · 카드 번호 (모으는 카드 느낌)
  const d = new Date();
  ctx.textBaseline = 'alphabetic'; ctx.font = font(F.sans, 24, 600); ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'left'; ctx.fillText(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`, cx + 8, L.footY);
  ctx.textAlign = 'right'; ctx.fillText(`#${String(data.code || 'PDT').toUpperCase()}-${String(data.score).padStart(4, '0')}`, cx + cw - 8, L.footY);
  return cv;
}

/** 카드 그림 (PNG Blob, 그리지 못하면 null). size: 'card'(1080×1350) | 'story'(1080×1920) */
export async function makeCard(data, size = 'card', doc = globalThis.document) {
  const cv = await drawCard(data, size, doc);
  if (!cv) return null;
  return new Promise((res) => { try { cv.toBlob((b) => res(b), 'image/png'); } catch { res(null); } });
}

/** 저장·공유할 때의 파일 이름 */
export const cardFileName = (size) => (size === 'story' ? 'puck-trainer-story.png' : 'puck-trainer-card.png');

/**
 * 공유: 휴대폰 공유 시트(이미지 + 글 + 링크). 공유 시트가 없거나 파일을 못 보내면 이미지를 내려받고 글·링크를 복사한다.
 * 돌려줌: 'share' | 'cancel' | 'download'
 */
export async function shareCard({ blob, title, score, link, size }, nav = globalThis.navigator, doc = globalThis.document) {
  const text = shareText({ title, score }), name = cardFileName(size);
  const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
  if (file && nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text: `${text}\n${link}`, title: 'Puck Dribble Trainer' }); return 'share'; } catch (e) {
      if (e?.name === 'AbortError') return 'cancel'; // 사용자가 닫음
    }
  }
  const a = doc.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  try { await nav.clipboard?.writeText(`${text}\n${link}`); } catch { /* 복사 못 함: 이미지만 */ }
  return 'download';
}
