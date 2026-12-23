// 능력치 카드 그리기 (오각형 + 종합 + 능력별 표). 내 정보와 운영자 회원 기록 창이 같이 쓴다. 계산은 ability.js.
//  - 채움 = 지금, 점선 = 지난달 말, 진한 선 = 100 (시작 목표선). 바깥 끝은 125, 더 높은 값이 있으면 25씩 넓힌다 (12/16 규칙)
import { loadAbilities, ABILITIES } from './ability.js';
import { keyInfo } from './activity.js';
const keyMode = (key) => keyInfo(key).modeId;

const CX = 170, CY = 150, R = 104;
const N = ABILITIES.length; // 능력 5개 = 오각형
const ang = (i) => ((i * (360 / N) - 90) * Math.PI) / 180;
/** 바깥 끝 값: 125, 더 높은 값이 있으면 25 단위로 올림 */
export const outerOf = (list) => { const m = Math.max(0, ...list.map((x) => x.value || 0)), g = m > 300 ? 100 : 25; return Math.max(125, Math.ceil(m / g) * g); };
let OUT = 125;
const at = (i, v) => { const r = (R * Math.max(0, Math.min(OUT, v || 0))) / OUT; return [CX + r * Math.cos(ang(i)), CY + r * Math.sin(ang(i))]; };
const poly = (vals) => vals.map((v, i) => at(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');

/** 능력치 오각형 SVG. 게임 고르기 코스 칸 가운데에도 같은 그림을 쓴다 */
export function hexSvg(res) {
  const L = res.list;
  OUT = outerOf(L);
  const steps = []; const gap = OUT > 300 ? 100 : 25; for (let v = gap; v <= OUT; v += gap) steps.push(v); // 잘하면 300을 넘는다: 고리가 너무 촘촘하지 않게
  const rings = steps.map((v) => `<polygon class="ab-ring${v === 100 ? ' goal' : v === OUT ? ' out' : ''}" points="${poly(L.map(() => v))}" />`).join('');
  const axes = L.map((_, i) => { const [x, y] = at(i, OUT); return `<line class="ab-axis" x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" />`; }).join('');
  const top = '';
  const prev = L.some((x) => x.prev != null) ? `<polygon class="ab-prev" points="${poly(L.map((x) => x.prev))}" />` : '';
  const cur = L.some((x) => x.value != null) ? `<polygon class="ab-cur" points="${poly(L.map((x) => x.value))}" />` : '';
  const dots = L.map((x, i) => { if (x.value == null) return ''; const [px, py] = at(i, x.value); return `<circle class="ab-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" />`; }).join('');
  const labels = L.map((x, i) => {
    const [lx, ly] = at(i, OUT * 1.22), c = Math.cos(ang(i));
    const anchor = c > 0.2 ? 'start' : c < -0.2 ? 'end' : 'middle';
    const s = Math.sin(ang(i)), y = i === 0 ? ly - 4 : s > 0.5 ? ly + 12 : ly + 4;
    return `<text x="${lx.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"><tspan class="ab-n">${x.name}</tspan> <tspan class="ab-v${x.value == null ? ' none' : ''}">${x.value == null ? '-' : x.value}</tspan></text>`;
  }).join('');
  return `<svg class="ab-hex" viewBox="0 0 340 300" role="img" aria-label="능력치 오각형">${rings}${axes}${top}${prev}${cur}${dots}${labels}</svg>`;
}

/** 종합 변화: 지난달 값이 없으면 '이번 달 첫 능력치', 같으면 '지난달과 같아요' (능력치는 떨어지지 않아 늘 0 이상) */
function deltaHtml(d) {
  if (d == null) return '<p class="ab-delta muted">이번 달 첫 능력치</p>';
  if (!(d > 0)) return '<p class="ab-delta">지난달과 같아요</p>';
  return `<p class="ab-delta">지난달보다 +${d}</p>`;
}

/** 능력치 카드 HTML. opts: { esc, gameName(modeId), ageGroup } */
export function abilityHtml(res, { esc, gameName, ageGroup }) {
  const L = res.list, group = ageGroup || '나이대';
  const legend = `<div class="ab-legend"><span><i class="sw cur"></i>지금</span>${L.some((x) => x.prev != null) ? '<span><i class="sw prev"></i>지난달</span>' : ''}<span><i class="sw goal"></i>100 = 시작 목표선</span></div>`;
  const sign = (d) => (d > 0 ? `<span class="ab-up">+${d}</span>` : '<span class="muted">0</span>');
  const rows = L.map((x) => {
    // 내 위치: 기록이 적으면(20개 미만) 순위로, 많으면 상위 %로
    const who = x.scope === 'all' ? '전체' : esc(group);
    const where = !x.rank ? '-' : x.of < 20 ? `${who} ${x.rank}위 / ${x.of}명` : `${who} 상위 ${x.pct}%`;
    const val = x.value == null ? '<span class="muted">-</span>' : `${x.value}`;
    return `<tr><td><b>${x.name}</b></td><td class="muted">${esc(gameName(x.value != null ? keyMode(x.key) : x.mode))}</td><td class="num">${val}</td><td class="num">${x.delta == null ? '<span class="muted">-</span>' : sign(x.delta)}</td><td>${where}</td></tr>`;
  }).join('');
  const played = L.some((x) => x.value != null);
  const head = played
    ? `<div class="ab-ovr"><b>${res.ovr}</b><span>종합</span></div>`
      + deltaHtml(res.delta)
      + (res.count < L.length ? `<p class="muted ab-sub">능력 ${L.length}개 중 ${res.count}개로 계산</p>` : '')
    : '<p class="muted">게임이나 코스를 끝까지 하면 능력치가 생겨요. 코스 하나가 능력 하나예요</p>';
  const w = res.weakest;
  const hint = !w ? '' : w.value == null
    ? `<p class="ab-hint">아직 안 한 능력: ${w.name}. 추천 게임: ${esc(gameName(w.mode))}</p>`
    : `<p class="ab-hint">가장 약한 능력: ${w.name}. 다음 목표 ${w.goal}. 추천 게임: ${esc(gameName(w.mode))}</p>`;
  const note = '';
  return `<div class="ab-card"><div class="ab-fig">${hexSvg(res)}${legend}</div>`
    + `<div class="ab-side">${head}<table class="ab-table"><thead><tr><th>능력</th><th>게임</th><th class="num">능력치</th><th class="num">지난달 대비</th><th>위치</th></tr></thead><tbody>${rows}</tbody></table>${hint}${note}</div></div>`
    + '<p class="muted ab-note">능력치 = 내 최고 기록 ÷ 시작 목표선 × 100. 코스 판도 들어가고, 떨어지지 않아요 (보통 난이도, 일반 모드)</p>';
}

/** 불러와서 그리기. box: 그릴 칸. opts: { store, act, best, ageGroup, esc, tr, gameName } */
export async function renderAbility(box, { store, act, best, ageGroup, esc, tr, gameName }) {
  if (!box) return null;
  if (!store?.abilityRef) { box.innerHTML = ''; return null; }
  box.innerHTML = `<p class="muted">${esc(tr('불러오는 중…'))}</p>`;
  let res;
  try { res = await loadAbilities(store, { act, best, ageGroup }); } catch { box.innerHTML = '<p class="muted">능력치를 불러오지 못했습니다</p>'; return null; }
  box.innerHTML = abilityHtml(res, { esc, gameName, ageGroup });
  return res;
}
