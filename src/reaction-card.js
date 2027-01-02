// 반응속도 결과 그림 (1080×1350, 인스타와 카톡). 이름 없이 기록과 QR 만. QR 은 그 기록에 도전하는 주소
import { C, F, font } from './theme.js';
import { box, fit, drawQR } from './share-card.js';
import { sec, shotDistance, challengeLink } from './reaction.js';

export async function makeReactionCard({ ms, lang, ui, h1 }, doc = document) {
  const W = 1080, H = 1350, cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), put = (s, k, v) => s.replace(`{${k}}`, v);
  try { await Promise.all(['900 200px Sansita', '700 40px Poppins'].map((f) => doc.fonts.load(f, h1))); } catch { /* 대체 글꼴 */ }
  c.fillStyle = C.paper2; c.fillRect(0, 0, W, H);
  // 페이스오프 원과 떨어진 퍽
  c.lineWidth = 16; c.strokeStyle = C.blue; c.beginPath(); c.arc(W / 2, 590, 400, 0, Math.PI * 2); c.stroke();
  c.fillStyle = C.paper; c.beginPath(); c.arc(W / 2, 590, 392, 0, Math.PI * 2); c.fill();
  c.fillStyle = C.ink; c.beginPath(); c.ellipse(W / 2, 428, 104, 40, 0, 0, Math.PI * 2); c.fill(); c.fillRect(W / 2 - 104, 390, 208, 38);
  c.fillStyle = C.inkSoft; c.beginPath(); c.ellipse(W / 2, 390, 104, 40, 0, 0, Math.PI * 2); c.fill();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.fillStyle = C.ink; fit(c, h1, 66, W - 120, F.display, 900); c.fillText(h1, W / 2, 120);
  const t = put(ui.time, 't', sec(ms)); fit(c, t, 190, 700, F.display, 900); c.fillText(t, W / 2, 730);
  const shot = put(ui.shot, 'm', shotDistance(ms, lang)); c.fillStyle = C.ink; fit(c, shot, 38, W - 120, F.sans, 700); c.fillText(shot, W / 2, 1060);
  // 아래 띠: 도전 문구와 QR
  c.fillStyle = C.ink; c.fillRect(0, 1120, W, 230); c.textAlign = 'left'; c.fillStyle = C.paper;
  fit(c, ui.card, 64, 700, F.display, 900); c.fillText(ui.card, 60, 1232);
  c.font = font(F.sans, 32, 600); c.fillText(`puck-trainer.com${lang === 'ko' ? '' : `/${lang}`}/reaction`, 60, 1292);
  drawQR(c, challengeLink(ms, lang, 'image'), W - 50 - 200, 1135, 200);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}
