// 보호자 주간 한 장 (2026-12-19): 이번 주 연습한 날, 시간, 코스, 별, 훈련 포인트, 다음 주 제안. 화면과 저장 그림. 손님은 이 기기의 기록, 회원은 어느 기기에서나 같은 기록 (practice.js loadLog)
// 아이 이름과 얼굴은 넣지 않는다. 숫자는 practice.js 의 weekSummary 그대로
import { STAMP_MIN, weekStamps, weekSummary, todayMin, dayCapMin, nextWeekTip } from './practice.js';

/** 요일 한 글자 (그 언어로) */
export function dowLetter(day, lang = 'ko') {
  const [y, m, d] = day.split('-').map(Number);
  try { return new Intl.DateTimeFormat(lang, { weekday: 'narrow' }).format(new Date(y, m - 1, d)); } catch { return ''; }
}

/** 화면과 그림이 같이 쓰는 숫자 묶음. abilities: [{id, name}], weakName: 가장 약한 능력 이름, total: 지금까지 터치, grown: 지난주보다 늘어난 게임 [{ name, text }] */
export function weekData(log, { now = Date.now(), ageGroup = null, abilities = [], weakName = null, total = 0, grown = [] } = {}) {
  const s = weekSummary(log, now), last = weekSummary(log, now, 1);
  const train = abilities.filter((a) => s.train[a.id]).map((a) => ({ name: a.name, plus: s.train[a.id] }));
  const cap = dayCapMin(ageGroup), today = todayMin(log, now);
  return { s, last, stamps: weekStamps(log, now), train, today, cap, over: today >= cap, tip: nextWeekTip(s, weakName), total, grown };
}

/** 화면용 HTML. esc: 글자 안전하게, lang: 요일 글자 언어 */
export function weekHtml(w, { esc, lang = 'ko' }) {
  const { s } = w;
  const stamps = w.stamps.map((d) => `<li class="wk-day${d.stamp ? ' on' : ''}${d.today ? ' today' : ''}"><i class="wk-stamp" aria-hidden="true"></i><b>${esc(dowLetter(d.day, lang))}</b><small>${d.min}분</small></li>`).join('');
  const goal = s.goalMet ? `<span class="wk-met">목표 달성</span>` : '';
  const diff = s.min - w.last.min, sign = diff >= 0 ? '+' : '';
  const cmp = w.last.min || s.min ? `<p class="wk-cmp">지난주 ${w.last.min}분, 이번 주 ${s.min}분 (${sign + diff}분)</p>` : '';
  const more = (s.touches ? `<p class="wk-cmp">이번 주 터치 ${s.touches.toLocaleString(lang)}번, 지금까지 ${Math.max(w.total || 0, s.touches).toLocaleString(lang)}번</p>` : '')
    + (w.grown || []).map((g) => `<p class="wk-cmp"><b>${esc(g.name)}</b> <span class="grow">${g.text}</span></p>`).join('');
  const train = w.train.length ? `<div class="wk-train"><small>훈련 포인트</small>${w.train.map((t) => `<span>${esc(t.name)} <b>+${t.plus}</b></span>`).join('')}</div>` : '';
  const today = `<p class="wk-today${w.over ? ' over' : ''}">${w.over ? `오늘 ${w.today}분 했어요. 오늘은 충분해요` : `오늘 ${w.today}분 (하루 권장 약 ${w.cap}분까지)`}</p>`;
  return `<div class="wk-goal"><b>이번 주 ${Math.min(s.stamps, s.goal)}/${s.goal}번</b>${s.bonus ? `<span class="wk-bonus">+${s.bonus}</span>` : ''}${goal}<small>${STAMP_MIN}분 넘게 한 날에 도장 하나</small></div>`
    + `<ol class="wk-days">${stamps}</ol>`
    + `<div class="wk-stats"><div><small>연습한 날</small><b>${s.days}일</b></div><div><small>연습 시간</small><b>${s.min}분</b></div><div><small>끝까지 한 코스</small><b>${s.courses}개</b></div><div><small>새로 받은 별</small><b>${s.stars}개</b></div></div>`
    + train + cmp + more + today
    + `<p class="wk-tip"><small>다음 주 제안</small><b>${esc(w.tip)}</b></p>`;
}

/** 저장 그림 (1080 x 1350). tr: 번역 함수. 반환: canvas */
export function drawWeekCard(w, { tr = (x) => x, lang = 'ko', doc = globalThis.document } = {}) {
  const W = 1080, H = 1350, cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const NAVY = '#0b1f3a', ICE = '#eef4fb', BLUE = '#1666C5', GOLD = '#FFC72C', MUTE = '#5b6b80';
  const font = (px, w = 700) => `${w} ${px}px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`;
  g.fillStyle = ICE; g.fillRect(0, 0, W, H);
  g.fillStyle = NAVY; g.fillRect(0, 0, W, 210);
  g.fillStyle = '#fff'; g.font = font(64, 800); g.fillText(tr('이번 주 연습'), 72, 118);
  g.fillStyle = GOLD; g.font = font(34, 700); g.fillText(tr('퍽 드리블 트레이너'), 72, 172);
  const { s } = w;
  g.fillStyle = NAVY; g.font = font(58, 800);
  g.fillText(tr(`이번 주 ${Math.min(s.stamps, s.goal)}/${s.goal}번`), 72, 320);
  if (s.goalMet) { g.fillStyle = BLUE; g.font = font(36, 800); g.fillText(tr('목표 달성'), 520, 318); }
  // 도장 7칸
  const x0 = 72, gap = (W - 144) / 7;
  w.stamps.forEach((d, i) => {
    const cx = x0 + gap * i + gap / 2, cy = 430;
    g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2);
    g.fillStyle = d.stamp ? BLUE : '#fff'; g.fill();
    g.lineWidth = 4; g.strokeStyle = d.stamp ? BLUE : '#c6d3e3'; g.stroke();
    if (d.stamp) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 20, cy + 2); g.lineTo(cx - 4, cy + 18); g.lineTo(cx + 24, cy - 16); g.stroke(); }
    g.fillStyle = NAVY; g.font = font(32, 800); g.textAlign = 'center';
    g.fillText(dowLetter(d.day, lang), cx, cy + 100);
    g.fillStyle = MUTE; g.font = font(26, 600); g.fillText(tr(`${d.min}분`), cx, cy + 138);
    g.textAlign = 'left';
  });
  // 숫자 넷
  const stats = [[tr('연습한 날'), tr(`${s.days}일`)], [tr('연습 시간'), tr(`${s.min}분`)], [tr('끝까지 한 코스'), tr(`${s.courses}개`)], [tr('새로 받은 별'), tr(`${s.stars}개`)]];
  stats.forEach(([k, v], i) => {
    const bx = 72 + (i % 2) * 478, by = 640 + Math.floor(i / 2) * 190;
    g.fillStyle = '#fff'; g.fillRect(bx, by, 458, 160);
    g.fillStyle = MUTE; g.font = font(30, 600); g.fillText(k, bx + 32, by + 56);
    g.fillStyle = NAVY; g.font = font(64, 800); g.fillText(v, bx + 32, by + 130);
  });
  let y = 1060;
  if (w.train.length) {
    g.fillStyle = MUTE; g.font = font(30, 600); g.fillText(tr('훈련 포인트'), 72, y);
    g.fillStyle = NAVY; g.font = font(36, 800);
    g.fillText(w.train.map((t) => `${tr(t.name)} +${t.plus}`).join('   '), 72, y + 52); y += 120;
  }
  g.fillStyle = MUTE; g.font = font(30, 600); g.fillText(tr('다음 주 제안'), 72, y);
  g.fillStyle = BLUE; g.font = font(38, 800); g.fillText(tr(w.tip), 72, y + 54);
  g.fillStyle = MUTE; g.font = font(24, 600); g.fillText('puck-trainer.com', 72, H - 48);
  return cv;
}
