// 운영자 > 노출 정보: 검색엔진·AI 에 이 사이트가 얼마나 보이는지 점검한 기록(날짜별)을 보여 준다.
// 저장은 visibility/{YYYY-MM-DD} (운영자만 읽고 씀, firestore.rules). 기기 내 저장소에서는 localStorage.
// 점검은 운영자 PC 에서 한다: 매일 VIS_AUTO_HOUR 시에 Claude 앱의 예약 작업(C:\Users\power\.claude\scheduled-tasks\
// puck-trainer-daily-visibility)이 ego-browser 로 검색 결과·콘솔·AI 답변을 보고 아래 cleanSnapshot 형식의 JSON 을 만들어
// '점검 결과 넣기'로 저장한다. 따로 하고 싶으면 Claude 에게 "노출 점검해줘" (README '검색·AI 노출 점검').
//
// 점검 결과 한 건 (모든 칸은 없어도 됨, date 만 꼭):
// { v: 1, date: '2026-11-30', at: '09:12' (점검을 마친 시각), auto: true (예약 작업이 넣었으면), summary: '한 줄 요약',
//   consoles: { google: { indexed, notIndexed, sitemapPages, clicks, impressions, ctr, position, period, note,
//                         queries: [{ name, clicks, impressions }], pages: [...], countries: [...],
//                         daily: [{ date: '2026-12-01', clicks, impressions }],   // 날짜별 숫자 (옛것부터, 추이 그래프)
//                         indexedAsOf: '2026-12-11' (색인 보고서의 최종 업데이트),
//                         fresh: { clicks, impressions, ctr, position, period (몇 시부터 몇 시까지인지 글자), queries: [...] },   // 최근 24시간의 임시 숫자
//                         ai: { clicks, impressions, ctr, period, asOf, pages: [...], countries: [...] } },   // 서치 콘솔 실적의 '생성형 AI 기능' 보고서
//               bing: { indexed, clicks, impressions, period, asOf, note }, naver: {...}, daum: {...} },
//   traffic: { users7d, views7d, organic7d, realtime30m, asOf, note },    // Google 애널리틱스
//   asOf = 그 숫자가 며칠까지의 것인지 ('2026-12-14'). 구글 실적은 없으면 daily 의 마지막 날, 그다음 period 의 끝 날짜로 안다
//   searches: [{ q, google: 1, bing: null, naver: null, daum: 7 }],      // 숫자 = 몇 번째, null = 안 나옴, 칸 없음 = 확인 안 함
//   ai: [{ ai: 'chatgpt', q: '질문 이름', prompt: '실제 질문', result: 'recommended', rank: 2, note }],
//   mentions: [{ where: 'Threads', title, url, note }], todo: ['할 일'] }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const VIS_ENGINES = [['google', '구글'], ['bing', 'Bing'], ['naver', '네이버'], ['daum', '다음']];
export const VIS_AIS = [['chatgpt', 'ChatGPT'], ['claude', 'Claude'], ['gemini', 'Gemini'], ['perplexity', 'Perplexity'], ['copilot', 'Copilot'], ['google-ai-mode', '구글 AI 모드']];
/** 매일 자동 점검 시각 (운영자 PC 의 시각, 오전 0~11시. 화면에 '매일 오전 7시'로 나온다). 바꾸면 예약 작업 puck-trainer-daily-visibility 의 시각도 같이 */
export const VIS_AUTO_HOUR = 7;
/** AI 답변: 추천 목록에 나옴 · 이름으로 물으면 앎 · 안 나옴 · 로그인해야 답함 · 확인 못 함 */
export const VIS_AI_RESULT = { recommended: '추천에 나옴', mentioned: '이름으로 물으면 앎', absent: '안 나옴', login: '로그인 필요', unknown: '확인 못 함' };
const CONSOLES = ['google', 'bing', 'naver', 'daum'];

const num = (v) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const txt = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const link = (v) => { const s = txt(v, 500); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : ''; };
/** 순위 칸: 1~100 = 몇 번째, null = 안 나옴, undefined = 확인 안 함 (저장하지 않음) */
const rankOf = (v) => {
  if (v === undefined || v === '' || v === '-') return undefined;
  if (v === null) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
};
const list = (arr, n, f) => (Array.isArray(arr) ? arr.slice(0, n).map(f).filter(Boolean) : []);
const statRow = (r) => {
  const name = txt(r?.name ?? r?.q ?? r?.url, 120);
  return name ? { name, clicks: num(r.clicks) ?? 0, impressions: num(r.impressions) ?? 0 } : null;
};
/** 날짜별 숫자 한 줄 (구글 서치 콘솔 실적의 '날짜' 표) */
const dayRow = (r) => (/^20\d\d-[01]\d-[0-3]\d$/.test(txt(r?.date, 10)) ? { date: txt(r.date, 10), clicks: num(r.clicks) ?? 0, impressions: num(r.impressions) ?? 0 } : null);
const dayOf = (v) => (/^20\d\d-[01]\d-[0-3]\d$/.test(txt(v, 10)) ? txt(v, 10) : '');
const consoleOf = (c = {}) => ({
  indexed: num(c.indexed), clicks: num(c.clicks), impressions: num(c.impressions), period: txt(c.period, 40), asOf: dayOf(c.asOf), note: txt(c.note, 400),
});
/** 구글이 먼저 보여 주는 최근 24시간의 임시 숫자. 클릭도 노출도 없으면 없는 것으로 */
const freshOf = (f) => (num(f?.clicks) === null && num(f?.impressions) === null ? null
  : { clicks: num(f.clicks), impressions: num(f.impressions), ctr: num(f.ctr), position: num(f.position), period: txt(f.period, 40), queries: list(f.queries, 10, statRow) });

/** 구글의 생성형 AI 기능에 나온 숫자 (서치 콘솔 실적의 생성형 AI 보고서). 검색어는 구글이 주지 않는다 */
const aiOf = (a) => (num(a?.clicks) === null && num(a?.impressions) === null ? null
  : { clicks: num(a.clicks), impressions: num(a.impressions), ctr: num(a.ctr), period: txt(a.period, 40), asOf: dayOf(a.asOf), pages: list(a.pages, 10, statRow), countries: list(a.countries, 10, statRow) });

/** 붙여 넣은 점검 결과를 저장할 모양으로: 칸·길이·개수를 정리하고 모르는 칸은 버린다 (Firestore 는 undefined 를 못 씀) */
export function cleanSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('점검 결과 형식이 아닙니다');
  const date = txt(raw.date, 10);
  if (!/^20\d\d-[01]\d-[0-3]\d$/.test(date)) throw new Error('날짜(date)는 2026-11-30 꼴로 적어 주세요');
  const c = raw.consoles || {};
  const g = c.google || {};
  const t = raw.traffic || {};
  return {
    v: 1, date, at: /^([01]\d|2[0-3]):[0-5]\d$/.test(txt(raw.at, 5)) ? txt(raw.at, 5) : '', auto: raw.auto === true, summary: txt(raw.summary, 800),
    consoles: {
      google: {
        ...consoleOf(g), notIndexed: num(g.notIndexed), sitemapPages: num(g.sitemapPages), ctr: num(g.ctr), position: num(g.position),
        queries: list(g.queries, 20, statRow), pages: list(g.pages, 20, statRow), countries: list(g.countries, 20, statRow),
        daily: list(g.daily, 60, dayRow).sort((x, y) => (x.date < y.date ? -1 : 1)),
        indexedAsOf: dayOf(g.indexedAsOf), fresh: freshOf(g.fresh), ai: aiOf(g.ai),
      },
      bing: consoleOf(c.bing), naver: consoleOf(c.naver), daum: consoleOf(c.daum),
    },
    traffic: { users7d: num(t.users7d), views7d: num(t.views7d), organic7d: num(t.organic7d), realtime30m: num(t.realtime30m), asOf: dayOf(t.asOf), note: txt(t.note, 400) },
    searches: list(raw.searches, 40, (r) => {
      const q = txt(r?.q, 80);
      if (!q) return null;
      const o = { q };
      for (const [k] of VIS_ENGINES) { const v = rankOf(r[k]); if (v !== undefined) o[k] = v; }
      return o;
    }),
    ai: list(raw.ai, 40, (r) => {
      const ai = VIS_AIS.find(([k]) => k === r?.ai)?.[0];
      const q = txt(r?.q, 60);
      if (!ai || !q) return null;
      const o = { ai, q, prompt: txt(r.prompt, 300), result: VIS_AI_RESULT[r.result] ? r.result : 'unknown', note: txt(r.note, 400) };
      const rk = num(r.rank);
      if (Number.isInteger(rk) && rk >= 1 && rk <= 50) o.rank = rk;
      return o;
    }),
    mentions: list(raw.mentions, 30, (r) => {
      const title = txt(r?.title, 120);
      return title ? { where: txt(r.where, 30), title, url: link(r.url), note: txt(r.note, 200) } : null;
    }),
    todo: list(raw.todo, 20, (s) => txt(s, 300) || null),
  };
}

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * 오늘 자동 점검 상태. snaps = 점검 기록(아무 순서), now = 지금 (시험용).
 * done = 오늘 것이 들어옴, wait = 아직 점검 시각 전, late = 시각이 지났는데 아직 없음 (PC 나 Claude 앱이 꺼져 있었거나 점검 중)
 */
export function autoStatus(snaps, now = new Date()) {
  const t = snaps.find((s) => s.date === dayKey(now));
  if (t) return { state: 'done', text: t.at ? `오늘 ${t.at} 점검이 들어와 있어요` : '오늘 점검이 들어와 있어요' };
  if (now.getHours() < VIS_AUTO_HOUR) return { state: 'wait', text: '오늘 점검은 아직 할 시각 전이에요' };
  return { state: 'late', text: '오늘 점검이 아직 없어요. 점검 중이거나 운영자 PC와 Claude 앱이 꺼져 있었어요 (켜면 바로 돌아요)' };
}

/** '점검 결과 넣기' 글자 -> 점검 결과 목록 (한 건 또는 [여러 건]) */
export function parseSnapshots(text) {
  let raw;
  try { raw = JSON.parse(String(text || '').trim()); } catch (e) { throw new Error(`JSON을 읽지 못했습니다: ${e.message}`); }
  const arr = Array.isArray(raw) ? raw : [raw];
  if (!arr.length || arr.length > 30) throw new Error('한 번에 1~30개까지 넣을 수 있습니다');
  return arr.map(cleanSnapshot);
}

// ---------- 화면 (대시보드) ----------
// 위에서 아래로: 요약과 지표 칸 → 할 일 → 구글 검색 추이(그래프) → 구글 AI 답변 속 숫자 → 검색 순위 격자 → AI 답변 격자 → 검색엔진별 칸 → 서치 콘솔 표 → 방문자 → 외부 언급.
// 색은 잉크 한 가지(진할수록 좋음)와 빨강(나빠짐, 강조)만 쓴다. 뜻은 늘 글자로도 적는다 (색만으로 알리지 않음).
const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US'));
const pages = (v) => (v === null || v === undefined ? '—' : `${fmt(v)}쪽`);
/** 지난 점검과의 차이 (숫자가 클수록 좋음) */
function diff(now, prev) {
  if (!Number.isFinite(now) || !Number.isFinite(prev) || now === prev) return '';
  const d = Math.round((now - prev) * 10) / 10;
  return ` <small class="vis-d ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</small>`;
}
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
/** 채움 막대: n / total (둘 다 있을 때만) */
const meter = (n, total) => (fin(n) && fin(total) && total > 0
  ? `<span class="vis-meter" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, Math.round((n / total) * 100)))}%"></i></span>` : '');
/** 지표 칸의 작은 추이선: 점검할 때마다의 값 (옛것부터). 두 점 이상일 때만 그린다 */
function spark(vals) {
  const pts = vals.filter(fin);
  if (pts.length < 2) return '';
  const W = 96, H = 26, pad = 4, lo = Math.min(...pts), span = Math.max(...pts) - lo || 1;
  const xy = pts.map((v, i) => [pad + (i * (W - pad * 2)) / (pts.length - 1), H - pad - ((v - lo) * (H - pad * 2)) / span]);
  const [ex, ey] = xy[xy.length - 1];
  return `<svg class="vis-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3"/></svg>`;
}
const kpi = (label, value, d = '', sub = '', extra = '', tag = '') => `<div class="me-stat vis-kpi"><span>${label}</span><b>${value}${d}</b>${sub ? `<small>${sub}</small>` : ''}${extra}${tag}</div>`;

/** 검색어 중 어느 검색엔진에서든 10위 안에 든 것의 수 (첫 쪽) */
const firstPage = (x) => (x ? x.searches.filter((r) => VIS_ENGINES.some(([k]) => Number.isInteger(r[k]) && r[k] <= 10)).length : null);
/** 이름을 묻는 질문('영어 이름' 등)은 추천할 일이 없으니 AI 추천 칸의 분모에서 뺀다 */
const isNameQ = (a) => a.result === 'mentioned' || /이름|name/i.test(a.q || '') || /^what is puck dribble trainer/i.test(a.prompt || '');
const recs = (x) => (x ? x.ai.filter((a) => a.result === 'recommended' && !isNameQ(a)).length : null);
const answered = (x) => (x ? x.ai.filter((a) => !isNameQ(a) && a.result !== 'unknown' && a.result !== 'login').length : null);

const niceMax = (v) => { if (v <= 4) return 4; const p = 10 ** Math.floor(Math.log10(v)); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
const md = (date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
// 기준 날짜 꼬리표: 숫자마다 언제 것인지 적는다. 점검한 날 바로 본 것은 채운 점(now), 늦게 들어오는 자료는 빈 점
const mon = (date) => Number(date.slice(5, 7)), dom = (date) => Number(date.slice(8, 10));
const tagSeen = (date) => `<small class="vis-asof now">${mon(date)}/${dom(date)} 확인</small>`;
const tagUntil = (date) => (date ? `<small class="vis-asof">${mon(date)}/${dom(date)}까지</small>` : '');
const tagBase = (date) => (date ? `<small class="vis-asof">${mon(date)}/${dom(date)} 기준</small>` : '');
/** 이 콘솔 숫자가 며칠까지의 것인지: asOf, 날짜별 숫자의 마지막 날, 기간 글자의 끝 날짜 순서로 찾는다. 모르면 '' */
const untilOf = (c) => c.asOf || c.daily?.at(-1)?.date || (c.period.match(/20\d\d-[01]\d-[0-3]\d/g) || []).at(-1) || '';
/**
 * 추이 그래프 한 장 (SVG). pts = [{ label: '12/1', v }], kind = 'bar' (막대) | 'line' (선).
 * 축은 하나, 계열도 하나라 범례가 없다 (제목이 무엇인지 말한다). 점마다 .vis-pt 에 올리면 값 말풍선 (createVisibility)
 */
function trendChart(pts, kind, label) {
  const W = 320, H = 132, L = 30, R = 12, top = 16, base = 104;
  const max = niceMax(Math.max(1, ...pts.map((p) => p.v)));
  const step = (W - L - R) / pts.length;
  const x = (i) => L + step * i + step / 2, y = (v) => base - ((base - top) * v) / max;
  const grid = [0, max / 2, max].map((t) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${L - 5}" y="${y(t) + 3}" text-anchor="end">${fmt(t)}</text>`).join('');
  const marks = [...new Set([0, Math.floor((pts.length - 1) / 2), pts.length - 1])];
  const xs = marks.map((i) => `<text class="ax" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(pts[i].label)}</text>`).join('');
  const bw = Math.min(14, Math.max(2, step - 2));
  let body = '';
  if (kind === 'line') {
    const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const last = pts.length - 1;
    const vy = Math.max(9, Math.min(...pts.slice(-4).map((p) => y(p.v))) - 8); // 값 글자는 끝쪽 선보다 위에 (선과 겹치지 않게)
    body = `<polygon class="area" points="${x(0).toFixed(1)},${base} ${line} ${x(last).toFixed(1)},${base}"/><polyline class="ln" points="${line}"/>`
      + `<circle class="end" cx="${x(last).toFixed(1)}" cy="${y(pts[last].v).toFixed(1)}" r="4"/><text class="val" x="${x(last).toFixed(1)}" y="${vy.toFixed(1)}" text-anchor="end">${fmt(pts[last].v)}</text>`;
  } else {
    const hi = pts.reduce((m, p, i) => (p.v > pts[m].v ? i : m), 0);
    if (pts[hi].v > 0) body = `<text class="val" x="${x(hi).toFixed(1)}" y="${(y(pts[hi].v) - 4).toFixed(1)}" text-anchor="middle">${fmt(pts[hi].v)}</text>`;
  }
  const hits = pts.map((p, i) => {
    const cx = x(i).toFixed(1), cy = y(p.v).toFixed(1);
    const mark = kind === 'line' ? `<line class="cross" x1="${cx}" x2="${cx}" y1="${top}" y2="${base}"/><circle class="dot" cx="${cx}" cy="${cy}" r="4"/>`
      : (p.v > 0 ? `<rect class="bar" x="${(x(i) - bw / 2).toFixed(1)}" y="${cy}" width="${bw.toFixed(1)}" height="${(base - y(p.v)).toFixed(1)}" rx="${Math.min(2, bw / 2)}"/>` : '');
    return `<g class="vis-pt" data-tip="${esc(p.label)}: ${fmt(p.v)}"><rect class="hit" x="${(L + step * i).toFixed(1)}" y="${top - 8}" width="${step.toFixed(1)}" height="${base - top + 8}"/>${mark}</g>`;
  }).join('');
  return `<figure class="vis-chart"><figcaption>${label}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${grid}${xs}${body}${hits}</svg></figure>`;
}

/** 순위 칸: 1~3위 진하게, 4~10위 옅게, 그 아래는 글자만. null = 안 나옴(줄표), undefined = 확인 안 함(빈칸) */
function rankCell(now, prev) {
  if (now === undefined) return '<td class="vis-na"></td>';
  if (now === null) return `<td class="vis-miss">—${Number.isInteger(prev) ? ' <small class="vis-d down">빠짐</small>' : ''}</td>`;
  let d = '';
  if (Number.isInteger(prev) && prev !== now) d = ` <small class="vis-d ${now < prev ? 'up' : 'down'}">${now < prev ? '▲' : '▼'}${Math.abs(prev - now)}</small>`;
  else if (prev === null) d = ' <small class="vis-d up">새로</small>';
  return `<td class="vis-rank ${now <= 3 ? 't3' : now <= 10 ? 't10' : 't20'}"><b>${now}위</b>${d}</td>`;
}
/** '검색어 (미국)' → ['검색어', '미국']. 나라가 안 붙었으면 ['검색어', ''] */
const splitCountry = (q) => { const m = /^(.*\S)\s*\((미국|캐나다|일본|한국)\)$/.exec(q); return m ? [m[1], m[2]] : [q, '']; };

function statTable(title, rows) {
  if (!rows.length) return '';
  const top = Math.max(1, ...rows.map((r) => r.impressions));
  const body = rows.map((r) => `<tr><td><span data-ugc>${esc(r.name.replace(/^https?:\/\/(www\.)?puck-trainer\.com(?=\/)/, ''))}</span><i class="vis-bar" style="width:${Math.round((r.impressions / top) * 100)}%"></i></td><td class="num">${fmt(r.clicks)}</td><td class="num">${fmt(r.impressions)}</td></tr>`).join('');
  return `<div class="vis-mini"><div class="rank-table-wrap"><table class="rank-table adm-table"><thead><tr><th>${title}</th><th>클릭</th><th>노출</th></tr></thead><tbody>${body}</tbody></table></div></div>`;
}

/**
 * 점검 한 건을 대시보드로 그린다. prev = 바로 앞 점검 (비교용, 없으면 비교 안 함),
 * hist = 이 점검까지의 기록 (옛것부터, 이 점검 포함. 지표 칸의 추이선과 날짜별 숫자가 없을 때의 그래프에 씀)
 */
export function renderSnapshot(s, prev, hist = []) {
  if (!s) return `<section class="adm-sec"><p class="muted">아직 점검 기록이 없습니다. 아래 '점검 결과 넣기'에 붙여 넣으세요.</p></section>`;
  const g = s.consoles.google, pg = prev?.consoles.google || {};
  const pc = prev?.consoles || {};
  const checked = answered(s);
  const t = s.traffic, pt = prev?.traffic || {};
  const out = [];
  const series = (f) => spark(hist.map(f));

  // 칸 글자는 따로 만든다 (템플릿 안의 템플릿은 번역 검사(test/i18n-coverage.mjs)가 읽지 못함)
  const gSub = g.sitemapPages !== null ? `사이트맵 ${g.sitemapPages}쪽 중` : '';
  const clickSub = g.ctr !== null ? `클릭률 ${g.ctr}%` : '';
  const impSub = g.position !== null ? `평균 ${g.position}위` : '';
  const nowSub = t.realtime30m !== null ? `지금(30분) ${fmt(t.realtime30m)}명` : '';
  const aiValue = checked ? `${recs(s)}/${checked}` : '—';
  const rankValue = s.searches.length ? `${firstPage(s)}/${s.searches.length}` : '—';
  const cmp = prev ? `${esc(prev.date)} 점검과 비교` : '처음 점검이라 비교할 기록이 없습니다';
  const when = [s.auto && '<span>자동 점검</span>', s.at && `<span>점검 시각 ${s.at}</span>`].filter(Boolean).join('. ');
  const seen = tagSeen(s.date), gUntil = untilOf(g), gTag = tagUntil(gUntil);
  const tiles = [
    kpi('구글 클릭', fmt(g.clicks), diff(g.clicks, pg.clicks), clickSub, series((x) => x.consoles.google.clicks), gTag),
    kpi('구글 노출', fmt(g.impressions), diff(g.impressions, pg.impressions), impSub, series((x) => x.consoles.google.impressions), gTag),
    kpi('구글 색인', pages(g.indexed), diff(g.indexed, pg.indexed), gSub, meter(g.indexed, g.sitemapPages), tagBase(g.indexedAsOf)),
    kpi('첫 쪽에 나온 검색어', rankValue, diff(firstPage(s), firstPage(prev)), '10위 안 / 점검한 검색어', meter(firstPage(s), s.searches.length), s.searches.length ? seen : ''),
    kpi('AI 추천', aiValue, diff(recs(s), recs(prev)), '추천에 나온 답 / 확인한 추천 질문 답', meter(recs(s), checked), checked ? seen : ''),
    kpi('방문자 7일', fmt(t.users7d), diff(t.users7d, pt.users7d), nowSub, series((x) => x.traffic.users7d), tagUntil(t.asOf)),
  ].join('');
  const lag = gUntil ? '<p class="vis-lag">칸 아래 날짜는 그 숫자가 언제 것인지입니다. 구글은 클릭과 노출을 2~3일, 색인 수를 그보다 늦게 줍니다.</p>' : '';
  const sum = s.summary ? `<p class="vis-sum" data-ugc>${esc(s.summary)}</p>` : '';
  out.push(`<section class="adm-sec"><h3>한눈에</h3>${sum}<p class="muted">${when ? `${when}. ` : ''}<span>${cmp}</span></p><div class="me-stats vis-kpis">${tiles}</div>${lag}</section>`);

  if (s.todo.length) out.push(`<section class="adm-sec vis-todo"><h3>할 일</h3><ol class="vis-list" data-ugc>${s.todo.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>`);

  // 구글 최근 24시간: 서치 콘솔의 하루 보기에 나오는 임시 숫자 (아래 그래프보다 새롭지만 나중에 바뀔 수 있음)
  if (g.fresh) {
    const f = g.fresh;
    const facts = [['클릭', fmt(f.clicks)], ['노출', fmt(f.impressions)], f.position !== null && ['평균 순위', `${f.position}위`]].filter(Boolean)
      .map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');
    const per = f.period ? `<small class="vis-asof now" data-ugc>${esc(f.period)}</small>` : seen;
    out.push(`<section class="adm-sec"><h3>구글 최근 24시간</h3>${per}<div class="vis-fresh"><dl>${facts}</dl>${statTable('검색어', f.queries.slice(0, 5))}</div>
      <p class="muted">구글이 먼저 보여 주는 임시 숫자라 나중에 조금 바뀔 수 있습니다. 확정된 숫자는 아래 그래프에 쌓입니다.</p></section>`);
  }

  // 구글 검색 추이: 날짜별 숫자(daily)가 있으면 그것으로, 없으면 점검한 날마다의 숫자로 (두 번 이상 점검했을 때)
  const daily = g.daily.length >= 2;
  const byCheck = hist.filter((x) => x.consoles.google.clicks !== null || x.consoles.google.impressions !== null);
  if (daily || byCheck.length >= 2) {
    const src = daily ? g.daily.map((r) => ({ label: md(r.date), date: r.date, clicks: r.clicks, impressions: r.impressions }))
      : byCheck.map((x) => ({ label: md(x.date), date: x.date, clicks: x.consoles.google.clicks ?? 0, impressions: x.consoles.google.impressions ?? 0 }));
    const charts = trendChart(src.map((r) => ({ label: r.label, v: r.clicks })), 'bar', '구글 클릭') + trendChart(src.map((r) => ({ label: r.label, v: r.impressions })), 'line', '구글 노출');
    const rows = src.map((r) => `<tr><td>${esc(r.date)}</td><td class="num">${fmt(r.clicks)}</td><td class="num">${fmt(r.impressions)}</td></tr>`).join('');
    const note = daily ? '날짜별로 확정된 숫자입니다 (구글 서치 콘솔 실적). 구글이 2~3일 늦게 주기 때문에 어제와 오늘은 아직 없습니다.' : '점검한 날마다 본 숫자입니다. 날짜별 숫자는 다음 점검부터 쌓입니다.';
    out.push(`<section class="adm-sec"><h3>구글 검색 추이</h3>${daily ? tagUntil(g.daily.at(-1).date) : ''}<p class="muted">${note}</p><div class="vis-charts">${charts}</div>
      <details class="adm-more"><summary>표로 보기</summary><div class="vis-mini"><div class="rank-table-wrap"><table class="rank-table adm-table"><thead><tr><th>날짜</th><th>클릭</th><th>노출</th></tr></thead><tbody>${rows}</tbody></table></div></div></details></section>`);
  }

  // 구글 AI 답변 속 이 사이트: 서치 콘솔의 생성형 AI 보고서 (일반 검색 숫자와 따로 본다)
  if (g.ai) {
    const a = g.ai, pa = pg.ai || {};
    const facts = [['클릭', a.clicks, pa.clicks, ''], ['노출', a.impressions, pa.impressions, ''], ['클릭률', a.ctr, pa.ctr, '%']].filter(([, v]) => v !== null)
      .map(([l, v, p, unit]) => `<div><dt>${l}</dt><dd>${fmt(v)}${unit}${diff(v, p)}</dd></div>`).join('');
    const per = a.period ? `<small data-ugc>${esc(a.period)}</small>` : '';
    out.push(`<section class="adm-sec"><h3>구글 AI 답변에 나온 횟수</h3>${tagUntil(a.asOf)} ${per}<div class="vis-fresh vis-gai"><dl>${facts}</dl><div class="vis-minis">${statTable('페이지', a.pages.slice(0, 5))}${statTable('국가', a.countries.slice(0, 5))}</div></div>
      <p class="muted">구글 검색의 생성형 AI 기능에 이 사이트가 나온 횟수와 눌린 횟수입니다. 어떤 질문에 나왔는지는 구글이 알려 주지 않습니다.</p></section>`);
  }

  if (s.searches.length) {
    let group = '';
    const rows = s.searches.map((r) => {
      const p = prev?.searches.find((x) => x.q === r.q);
      const [q, country] = splitCountry(r.q);
      const head = country && country !== group ? `<tr class="vis-grp"><th colspan="${VIS_ENGINES.length + 1}">${country}</th></tr>` : '';
      group = country;
      return `${head}<tr><td data-ugc>${esc(q)}</td>${VIS_ENGINES.map(([k]) => rankCell(r[k], p ? p[k] : undefined)).join('')}</tr>`;
    }).join('');
    out.push(`<section class="adm-sec"><h3>검색 순위</h3>${seen}
      <p class="muted">숫자는 검색 결과에서 이 사이트가 처음 나온 자리입니다. 줄표는 안 나옴, 빈칸은 확인 안 함, ▲▼는 지난 점검과 비교한 변화입니다.</p>
      <p class="vis-key"><span><i class="t3"></i>1~3위</span><span><i class="t10"></i>4~10위</span><span><i class="t20"></i>11위부터</span></p>
      <div class="rank-table-wrap"><table class="rank-table adm-table vis-table"><thead><tr><th>검색어</th>${VIS_ENGINES.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>`);
  }

  if (s.ai.length) {
    const qs = [...new Set(s.ai.map((a) => a.q))];
    const ais = VIS_AIS.filter(([k]) => s.ai.some((a) => a.ai === k));
    const rows = qs.map((q) => `<tr><td data-ugc>${esc(q)}</td>${ais.map(([k]) => {
      const a = s.ai.find((x) => x.q === q && x.ai === k);
      if (!a) return '<td class="vis-na"></td>';
      const p = prev?.ai.find((x) => x.q === q && x.ai === k);
      const was = p && p.result !== a.result ? ` <small class="vis-d ${a.result === 'recommended' ? 'up' : 'down'}">전: ${VIS_AI_RESULT[p.result]}</small>` : '';
      return `<td class="vis-ai ${a.result}">${VIS_AI_RESULT[a.result]}${a.rank && a.result === 'recommended' ? `<span> (${a.rank}번째)</span>` : ''}${was}</td>`;
    }).join('')}</tr>`).join('');
    const notes = s.ai.filter((a) => a.note);
    const noteList = notes.length ? `<ul class="vis-list">${notes.map((a) => `<li><b>${VIS_AIS.find(([k]) => k === a.ai)[1]}</b> <span data-ugc>${esc(a.q)}: ${esc(a.note)}</span></li>`).join('')}</ul>` : '';
    const asked = qs.map((q) => [q, s.ai.find((a) => a.q === q && a.prompt)?.prompt]).filter(([, p]) => p);
    const askedList = asked.length ? `<details class="adm-more"><summary>실제로 물어본 질문</summary><ul class="vis-list" data-ugc>${asked.map(([q, p]) => `<li><b>${esc(q)}</b> ${esc(p)}</li>`).join('')}</ul></details>` : '';
    out.push(`<section class="adm-sec"><h3>AI 답변</h3>${seen}
      <p class="muted">같은 질문을 AI 에 물어 이 사이트를 추천하는지 봅니다. 추천에 나오면 몇 번째로 나왔는지 괄호에 적습니다.</p>
      <div class="rank-table-wrap"><table class="rank-table adm-table vis-table"><thead><tr><th>질문</th>${ais.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      ${noteList}${askedList}</section>`);
  }

  // 검색엔진별 칸: 색인 수(지난 점검과 차이), 클릭과 노출, 메모
  const engs = VIS_ENGINES.map(([k, label]) => {
    const c = s.consoles[k];
    const meta = [c.clicks !== null && `클릭 ${fmt(c.clicks)}`, c.impressions !== null && `노출 ${fmt(c.impressions)}`].filter(Boolean).join(', ');
    const period = c.period ? `<small data-ugc>${esc(c.period)}</small>` : '';
    const tag = k === 'google' ? tagBase(c.indexedAsOf) : c.indexed !== null ? seen : '';
    const note = c.note ? `<p class="vis-note" data-ugc>${esc(c.note)}</p>` : '';
    return `<div class="vis-eng"><h4>${label}</h4><b>${pages(c.indexed)}${diff(c.indexed, pc[k]?.indexed)}</b><span>색인</span>${tag}${meta ? `<small>${meta}</small>` : ''}${period}${note}</div>`;
  }).join('');
  out.push(`<section class="adm-sec"><h3>검색엔진별</h3><div class="vis-engs">${engs}</div></section>`);

  const gMeta = [g.period && `기간 ${g.period}`, g.clicks !== null && `클릭 ${fmt(g.clicks)}`, g.impressions !== null && `노출 ${fmt(g.impressions)}`,
    g.ctr !== null && `클릭률 ${g.ctr}%`, g.position !== null && `평균 ${g.position}위`, g.notIndexed !== null && `색인 안 됨 ${g.notIndexed}쪽`].filter(Boolean).join(', ');
  const minis = statTable('검색어', g.queries) + statTable('페이지', g.pages) + statTable('국가', g.countries);
  if (gMeta || minis) out.push(`<section class="adm-sec"><h3>구글 서치 콘솔</h3><p class="muted">${esc(gMeta)}</p><div class="vis-minis">${minis}</div></section>`);

  const tMeta = [t.users7d !== null && `지난 7일 ${fmt(t.users7d)}명`, t.views7d !== null && `조회 ${fmt(t.views7d)}`, t.organic7d !== null && `검색으로 온 방문 ${fmt(t.organic7d)}`,
    t.realtime30m !== null && `지금(30분) ${fmt(t.realtime30m)}명`].filter(Boolean).join(', ');
  if (tMeta || t.note) out.push(`<section class="adm-sec"><h3>방문자 (Google 애널리틱스)</h3>${tagUntil(t.asOf)}<p class="muted">${esc(tMeta)}</p>${t.note ? `<p class="vis-note" data-ugc>${esc(t.note)}</p>` : ''}</section>`);

  if (s.mentions.length) {
    out.push(`<section class="adm-sec"><h3>외부 언급</h3><ul class="vis-list" data-ugc>${s.mentions.map((m) => `<li>${m.where ? `<b>${esc(m.where)}</b> ` : ''}${m.url
      ? `<a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.title)}</a>` : esc(m.title)}${m.note ? `: ${esc(m.note)}` : ''}</li>`).join('')}</ul></section>`);
  }
  return out.join('');
}

/**
 * 노출 정보 탭: root = #adm-tab-seo (그 안의 #vis-date·#vis-body·#vis-json·버튼), getStore = 지금 계정 저장소.
 * refresh() 로 점검 기록을 다시 읽어 그린다 (탭을 열 때마다)
 */
export function createVisibility(root, getStore) {
  // 예전 HTML(서비스 워커 캐시 등)에 탭이 없으면 아무것도 하지 않는다 — 앱의 나머지 준비를 막지 않게
  if (!root?.querySelector('#vis-body')) return { refresh() {} };
  const q = (sel) => root.querySelector(sel);
  let snaps = [], cur = 0, loadedAt = 0, busy = false;
  const msg = (text, bad = false) => { const m = q('#vis-msg'); m.textContent = text; m.classList.toggle('error', bad); };
  /** 맨 위 한 줄: 매일 몇 시 자동 점검인지와 오늘 상태 (예전 HTML 에 칸이 없으면 건너뜀) */
  const paintAuto = () => {
    const box = q('#vis-auto');
    if (!box) return;
    const st = autoStatus(snaps);
    const b = document.createElement('b'); b.textContent = `매일 오전 ${VIS_AUTO_HOUR}시 자동 점검`;
    const sp = document.createElement('span'); sp.textContent = st.text;
    box.replaceChildren(b, document.createTextNode(' '), sp);
    box.dataset.state = st.state;
  };
  const draw = () => {
    const sel = q('#vis-date');
    sel.innerHTML = snaps.map((s, i) => `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(s.date)}</option>`).join('');
    sel.disabled = !snaps.length;
    q('#vis-del').disabled = !snaps.length;
    q('#vis-body').innerHTML = renderSnapshot(snaps[cur], snaps[cur + 1], snaps.slice(cur, cur + 12).reverse());
  };
  // 그래프의 값 말풍선: 점(.vis-pt)에 마우스를 올리거나 손가락으로 누르면 그 날짜와 값을 보여 준다
  const tip = document.createElement('div');
  tip.className = 'vis-tip hidden';
  tip.setAttribute('data-ugc', '');
  root.append(tip);
  const showTip = (e) => {
    const pt = e.target.closest?.('.vis-pt');
    if (!pt) { tip.classList.add('hidden'); return; }
    const r = pt.getBoundingClientRect();
    tip.textContent = pt.dataset.tip;
    tip.style.left = `${r.left + r.width / 2}px`;
    tip.style.top = `${r.top}px`;
    tip.classList.remove('hidden');
  };
  q('#vis-body').addEventListener('pointerover', showTip);
  q('#vis-body').addEventListener('pointerdown', showTip);
  q('#vis-body').addEventListener('pointerleave', () => tip.classList.add('hidden'));
  async function refresh() {
    const a = getStore();
    if (!a?.listVisibility || busy) return;
    busy = true;
    msg('불러오는 중…');
    try {
      snaps = (await a.listVisibility()).map((s) => { try { return cleanSnapshot(s); } catch { return null; } })
        .filter(Boolean).sort((x, y) => (x.date < y.date ? 1 : -1));
      cur = Math.min(cur, Math.max(0, snaps.length - 1));
      msg(snaps.length ? `점검 ${snaps.length}번, 마지막 ${snaps[0].date}` : '');
    } catch (e) {
      msg(`노출 정보를 불러오지 못했습니다: ${e.message || e}`, true);
    }
    busy = false;
    loadedAt = Date.now();
    draw();
    paintAuto();
  }
  // 탭을 열어 둔 채로 점검 시각이 지나면: 오늘 것이 들어올 때까지 5분마다 다시 읽는다 (보이고 있을 때만. 다른 앱에 갔다 오면 바로)
  const tick = () => {
    if (document.hidden || root.offsetParent === null || !loadedAt) return;
    paintAuto();
    if (autoStatus(snaps).state === 'late' && Date.now() - loadedAt > 5 * 60e3) refresh();
  };
  setInterval(tick, 60e3);
  document.addEventListener('visibilitychange', tick);
  q('#vis-date').addEventListener('change', (e) => { cur = Number(e.target.value) || 0; draw(); });
  q('#vis-refresh').addEventListener('click', refresh);
  q('#vis-save').addEventListener('click', async () => {
    let items;
    try { items = parseSnapshots(q('#vis-json').value); } catch (e) { msg(e.message, true); return; }
    try { for (const s of items) await getStore().saveVisibility(s); } catch (e) { msg(`저장하지 못했습니다: ${e.message || e}`, true); return; }
    q('#vis-json').value = '';
    cur = 0;
    await refresh();
    msg(`점검 ${items.length}건을 저장했습니다. 마지막 ${snaps[0]?.date || ''}`);
  });
  q('#vis-del').addEventListener('click', async () => {
    const s = snaps[cur];
    if (!s || !confirm(`${s.date} 점검 기록을 지울까요?`)) return;
    try { await getStore().deleteVisibility(s.date); } catch (e) { msg(`지우지 못했습니다: ${e.message || e}`, true); return; }
    cur = 0;
    await refresh();
  });
  return { refresh };
}
