// 결과 공유 카드: 방금 끝낸 판의 점수를 세로 이미지(1080×1350, 인스타 피드·스토리·카톡·LINE 에 맞음)로 그려
// 휴대폰 공유 시트로 보낸다 (공유 시트가 없는 컴퓨터는 이미지를 내려받고 링크를 복사).
//  - 별명·얼굴·카메라 영상은 넣지 않는다 (어린이 선수 보호): 게임 이름·시간·난이도·점수·결과 숫자 2~3개만
//  - 공유 링크에는 어디서 왔는지 알 수 있게 utm 꼬리표를 붙인다 (Google 애널리틱스가 그대로 읽음)
//  - 그림은 결과 화면이 열릴 때 미리 만들어 둔다: 아이폰 사파리는 버튼을 누른 그 순간에만 공유 시트를 열어 주므로
import { tr, getLang, langUrl } from './i18n.js';
import { C, F, font } from './theme.js';

export const CARD_W = 1080, CARD_H = 1350;
const SITE = 'https://puck-trainer.com';

/** 공유 링크: 공식 주소 + 화면 언어 주소 + 유입 꼬리표 (예: https://puck-trainer.com/en/?utm_source=share_card&…) */
export function shareLink(modeId, lang = getLang()) {
  const q = new URLSearchParams({ utm_source: 'share_card', utm_medium: 'social', utm_campaign: `result_${modeId || 'game'}` });
  return `${SITE}${langUrl(lang, { search: '', hash: '' })}?${q}`;
}

/** 공유 글: "아케이드 · 1분 — 128 · 도전해 볼래요?" (+ 링크는 따로) */
export function shareText({ title, score }) {
  return `${title} — ${score} · ${tr('도전해 볼래요?')}`;
}

/** 둥근 사각형 경로 (roundRect 가 없는 오래된 브라우저는 그냥 사각형) */
function box(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

const loadImage = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

/** 글자가 maxW 보다 넓으면 줄인다 */
function fit(ctx, str, size, maxW, family, weight) {
  let s = size;
  ctx.font = font(family, s, weight);
  while (s > 18 && ctx.measureText(str).width > maxW) { s -= 2; ctx.font = font(family, s, weight); }
  return s;
}

/**
 * 카드 그리기. data: { title(이미 번역된 게임 이름·시간·난이도), score(보이는 점수), isBest, stats: [[이름, 값], ...] (이미 번역) }
 * 돌려줌: PNG Blob (그리지 못하면 null)
 */
export async function makeCard(data, doc = globalThis.document) {
  const cv = doc.createElement('canvas');
  cv.width = CARD_W; cv.height = CARD_H;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  // 글꼴이 늦게 오면 대체 글꼴로 그려지므로, 쓰는 굵기를 먼저 불러 둔다 (오프라인이면 그냥 진행)
  try { await Promise.all(['900 120px Fraunces', '700 120px Caveat', '700 40px Poppins', '600 40px Poppins'].map((f) => doc.fonts?.load(f))); } catch { /* 대체 글꼴 */ }
  const art = await loadImage('icons/hero-art.webp');

  // 바탕: 종이색 + 안쪽 잉크 테두리
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = C.ink; ctx.lineWidth = 4;
  box(ctx, 40, 40, CARD_W - 80, CARD_H - 80, 36); ctx.stroke();

  // 로고: Puck Dribble + 빨간 필기체 Trainer
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.ink;
  ctx.font = font(F.display, 104, 900); ctx.fillText('Puck Dribble', 96, 196);
  ctx.fillStyle = C.red; ctx.font = font(F.script, 96, 700); ctx.fillText('Trainer', 420, 276);

  // 게임 이름 · 시간 · 난이도
  ctx.fillStyle = C.ink; ctx.textAlign = 'center';
  fit(ctx, data.title, 52, CARD_W - 200, F.sans, 700);
  ctx.fillText(data.title, CARD_W / 2, 410);

  // 최고 기록 표시
  if (data.isBest) {
    const label = tr('최고 기록!');
    ctx.font = font(F.sans, 40, 700);
    const w = ctx.measureText(label).width + 64;
    ctx.fillStyle = C.red; box(ctx, CARD_W / 2 - w / 2, 446, w, 68, 34); ctx.fill();
    ctx.fillStyle = C.paper; ctx.textBaseline = 'middle'; ctx.fillText(label, CARD_W / 2, 481); ctx.textBaseline = 'alphabetic';
  }

  // 큰 점수
  ctx.fillStyle = C.ink;
  ctx.font = font(F.sans, 38, 600); ctx.fillStyle = C.inkSoft; ctx.fillText(tr('점수'), CARD_W / 2, 574);
  ctx.fillStyle = C.ink;
  fit(ctx, String(data.score), 280, CARD_W - 200, F.display, 900);
  ctx.fillText(String(data.score), CARD_W / 2, 800);

  // 결과 숫자 2~3개 (코인·터치 등)
  const stats = (data.stats || []).slice(0, 3);
  if (stats.length) {
    const gap = 24, boxW = (CARD_W - 192 - gap * (stats.length - 1)) / stats.length, y = 850;
    stats.forEach(([k, v], i) => {
      const x = 96 + i * (boxW + gap);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
      box(ctx, x, y, boxW, 120, 24); ctx.stroke();
      ctx.fillStyle = C.inkSoft; fit(ctx, String(k), 30, boxW - 32, F.sans, 600); ctx.fillText(String(k), x + boxW / 2, y + 44);
      ctx.fillStyle = C.ink; fit(ctx, String(v), 54, boxW - 32, F.display, 900); ctx.fillText(String(v), x + boxW / 2, y + 100);
    });
  }

  // 한 줄 소개 (가운데) — 결과 숫자 바로 아래, 그림보다 위
  ctx.fillStyle = C.ink;
  const tag = tr('카메라로 하는 무료 하키 스틱핸들링 게임');
  fit(ctx, tag, 36, CARD_W - 192, F.sans, 700); ctx.fillText(tag, CARD_W / 2, 1036);

  // 아래: 스틱·퍽 그림 (오른쪽, 곱하기로 종이색에 스며들게) + 주소 (왼쪽)
  if (art) {
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    const w = 480, h = (art.naturalHeight / art.naturalWidth) * w;
    ctx.drawImage(art, CARD_W - w - 24, CARD_H - h - 56, w, h);
    ctx.restore();
  }
  ctx.textAlign = 'left'; ctx.fillStyle = C.ink;
  ctx.font = font(F.sans, 34, 600);
  const host = 'puck-trainer.com', hw = ctx.measureText(host).width + 48;
  ctx.lineWidth = 3; box(ctx, 96, 1206, hw, 64, 32); ctx.stroke();
  ctx.textBaseline = 'middle'; ctx.fillText(host, 120, 1239);

  return new Promise((res) => { try { cv.toBlob((b) => res(b), 'image/png'); } catch { res(null); } });
}

/**
 * 공유: 휴대폰 공유 시트(이미지 + 글 + 링크). 공유 시트가 없거나 파일을 못 보내면 이미지를 내려받고 링크를 복사한다.
 * 돌려줌: 'share' | 'cancel' | 'download'
 */
export async function shareCard({ blob, title, score, modeId }, nav = globalThis.navigator, doc = globalThis.document) {
  const url = shareLink(modeId);
  const text = shareText({ title, score });
  const file = typeof File === 'function' ? new File([blob], 'puck-trainer-score.png', { type: 'image/png' }) : null;
  if (file && nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text: `${text}\n${url}`, title: 'Puck Dribble Trainer' }); return 'share'; } catch (e) {
      if (e?.name === 'AbortError') return 'cancel'; // 사용자가 닫음
    }
  }
  const a = doc.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'puck-trainer-score.png';
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  try { await nav.clipboard?.writeText(`${text}\n${url}`); } catch { /* 복사 못 함: 이미지만 */ }
  return 'download';
}
