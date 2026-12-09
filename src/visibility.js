// 운영자 > 노출 정보: 검색엔진·AI 에 이 사이트가 얼마나 보이는지 점검한 기록(날짜별)을 보여 준다.
// 저장은 visibility/{YYYY-MM-DD} (운영자만 읽고 씀, firestore.rules). 기기 내 저장소에서는 localStorage.
// 점검은 운영자 PC 에서 한다: 매일 VIS_AUTO_HOUR 시에 Claude 앱의 예약 작업(C:\Users\power\.claude\scheduled-tasks\
// puck-trainer-daily-visibility)이 ego-browser 로 검색 결과·콘솔·AI 답변을 보고 아래 cleanSnapshot 형식의 JSON 을 만들어
// '점검 결과 넣기'로 저장한다. 따로 하고 싶으면 Claude 에게 "노출 점검해줘" (README '검색·AI 노출 점검').
//
// 점검 결과 한 건 (모든 칸은 없어도 됨, date 만 꼭):
// { v: 1, date: '2026-11-30', at: '09:12' (점검을 마친 시각), auto: true (예약 작업이 넣었으면), summary: '한 줄 요약',
//   consoles: { google: { indexed, notIndexed, sitemapPages, clicks, impressions, ctr, position, period, note,
//                         queries: [{ name, clicks, impressions }], pages: [...], countries: [...] },
//               bing: { indexed, clicks, impressions, period, note }, naver: {...}, daum: {...} },
//   traffic: { users7d, views7d, organic7d, realtime30m, note },          // Google 애널리틱스
//   searches: [{ q, google: 1, bing: null, naver: null, daum: 7 }],      // 숫자 = 몇 번째, null = 안 나옴, 칸 없음 = 확인 안 함
//   ai: [{ ai: 'chatgpt', q: '질문 이름', prompt: '실제 질문', result: 'recommended', rank: 2, note }],
//   mentions: [{ where: 'Threads', title, url, note }], todo: ['할 일'] }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const VIS_ENGINES = [['google', '구글'], ['bing', 'Bing'], ['naver', '네이버'], ['daum', '다음']];
export const VIS_AIS = [['chatgpt', 'ChatGPT'], ['claude', 'Claude'], ['gemini', 'Gemini'], ['perplexity', 'Perplexity'], ['copilot', 'Copilot'], ['google-ai-mode', '구글 AI 모드']];
/** 매일 자동 점검 시각 (운영자 PC 의 시각, 오전 0~11시. 화면에 '매일 오전 9시'로 나온다). 바꾸면 예약 작업 puck-trainer-daily-visibility 의 시각도 같이 */
export const VIS_AUTO_HOUR = 9;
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
const consoleOf = (c = {}) => ({
  indexed: num(c.indexed), clicks: num(c.clicks), impressions: num(c.impressions), period: txt(c.period, 40), note: txt(c.note, 400),
});

/** 붙여 넣은 점검 결과를 저장할 모양으로: 칸·길이·개수를 정리하고 모르는 칸은 버린다 (Firestore 는 undefined 를 못 씀) */
export function cleanSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('점검 결과 형식이 아닙니다');
  const date = txt(raw.date, 10);
  if (!/^20\d\d-[01]\d-[0-3]\d$/.test(date)) throw new Error('날짜(date)는 2026-11-30 꼴로 적어 주세요');
  const c = raw.consoles || {};
  const g = c.google || {};
  const t = raw.traffic || {};
  return {
    v: 1, date, at: /^([01]\d|2[0-3]):[0-5]\d$/.test(txt(raw.at, 5)) ? txt(raw.at, 5) : '', auto: raw.auto === true, summary: txt(raw.summary, 400),
    consoles: {
      google: {
        ...consoleOf(g), notIndexed: num(g.notIndexed), sitemapPages: num(g.sitemapPages), ctr: num(g.ctr), position: num(g.position),
        queries: list(g.queries, 20, statRow), pages: list(g.pages, 20, statRow), countries: list(g.countries, 20, statRow),
      },
      bing: consoleOf(c.bing), naver: consoleOf(c.naver), daum: consoleOf(c.daum),
    },
    traffic: { users7d: num(t.users7d), views7d: num(t.views7d), organic7d: num(t.organic7d), realtime30m: num(t.realtime30m), note: txt(t.note, 400) },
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

// ---------- 화면 ----------
const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US'));
const pages = (v) => (v === null || v === undefined ? '—' : `${fmt(v)}쪽`);
/** 지난 점검과의 차이 (숫자가 클수록 좋음) */
function diff(now, prev) {
  if (!Number.isFinite(now) || !Number.isFinite(prev) || now === prev) return '';
  const d = Math.round((now - prev) * 10) / 10;
  return ` <small class="vis-d ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</small>`;
}
const tile = (value, label, sub = '', d = '') => `<div class="me-stat"><b>${value}${d}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;

function rankCell(now, prev) {
  if (now === undefined) return '<td class="vis-na"></td>';
  if (now === null) return `<td class="vis-miss">—${Number.isInteger(prev) ? ' <small class="vis-d down">빠짐</small>' : ''}</td>`;
  let d = '';
  if (Number.isInteger(prev) && prev !== now) d = ` <small class="vis-d ${now < prev ? 'up' : 'down'}">${now < prev ? '▲' : '▼'}${Math.abs(prev - now)}</small>`;
  else if (prev === null) d = ' <small class="vis-d up">새로</small>';
  return `<td><b>${now}위</b>${d}</td>`;
}

function statTable(title, rows) {
  if (!rows.length) return '';
  const body = rows.map((r) => `<tr><td data-ugc>${esc(r.name)}</td><td class="num">${fmt(r.clicks)}</td><td class="num">${fmt(r.impressions)}</td></tr>`).join('');
  return `<div class="vis-mini"><div class="rank-table-wrap"><table class="rank-table adm-table"><thead><tr><th>${title}</th><th>클릭</th><th>노출</th></tr></thead><tbody>${body}</tbody></table></div></div>`;
}

/** 점검 한 건을 그린다. prev = 바로 앞 점검 (비교용, 없으면 비교 안 함) */
export function renderSnapshot(s, prev) {
  if (!s) return `<section class="adm-sec"><p class="muted">아직 점검 기록이 없습니다. 아래 '점검 결과 넣기'에 붙여 넣으세요.</p></section>`;
  const g = s.consoles.google, pg = prev?.consoles.google || {};
  const pc = prev?.consoles || {};
  const recs = (x) => (x ? x.ai.filter((a) => a.result === 'recommended').length : null);
  const answered = (x) => (x ? x.ai.filter((a) => a.result !== 'unknown' && a.result !== 'login').length : null);
  const checked = answered(s);
  const t = s.traffic, pt = prev?.traffic || {};
  const out = [];

  // 칸 글자는 따로 만든다 (템플릿 안의 템플릿은 번역 검사(test/i18n-coverage.mjs)가 읽지 못함)
  const gSub = [g.sitemapPages !== null && `사이트맵 ${g.sitemapPages}쪽 중`].filter(Boolean).join(', ');
  const clickSub = [g.impressions !== null && `노출 ${fmt(g.impressions)}`, g.position !== null && `평균 ${g.position}위`].filter(Boolean).join(', ');
  const bingSub = s.consoles.bing.clicks !== null ? `클릭 ${fmt(s.consoles.bing.clicks)}` : '';
  const nowSub = t.realtime30m !== null ? `지금(30분) ${fmt(t.realtime30m)}명` : '';
  const aiValue = checked ? `${recs(s)}/${checked}` : '—';
  const cmp = prev ? `${esc(prev.date)} 점검과 비교` : '처음 점검이라 비교할 기록이 없습니다';
  const when = [s.auto && '<span>자동 점검</span>', s.at && `<span>점검 시각 ${s.at}</span>`].filter(Boolean).join('. ');
  const tiles = [
    tile(pages(g.indexed), '구글 색인', gSub, diff(g.indexed, pg.indexed)),
    tile(fmt(g.clicks), '구글 클릭', clickSub, diff(g.clicks, pg.clicks)),
    tile(fmt(s.consoles.bing.impressions), 'Bing 노출', bingSub, diff(s.consoles.bing.impressions, pc.bing?.impressions)),
    tile(pages(s.consoles.naver.indexed), '네이버 색인', '', diff(s.consoles.naver.indexed, pc.naver?.indexed)),
    tile(pages(s.consoles.daum.indexed), '다음 색인', '', diff(s.consoles.daum.indexed, pc.daum?.indexed)),
    tile(aiValue, 'AI 추천', '추천에 나온 답 / 확인한 답', diff(recs(s), recs(prev))),
    tile(fmt(t.users7d), '방문자 7일', nowSub, diff(t.users7d, pt.users7d)),
  ].join('');
  const sum = s.summary ? `<p class="vis-sum" data-ugc>${esc(s.summary)}</p>` : '';
  out.push(`<section class="adm-sec"><h3>한눈에</h3>${sum}<p class="muted">${when ? `${when}. ` : ''}<span>${cmp}</span></p><div class="me-stats">${tiles}</div></section>`);

  if (s.searches.length) {
    const rows = s.searches.map((r) => {
      const p = prev?.searches.find((x) => x.q === r.q);
      return `<tr><td data-ugc>${esc(r.q)}</td>${VIS_ENGINES.map(([k]) => rankCell(r[k], p ? p[k] : undefined)).join('')}</tr>`;
    }).join('');
    out.push(`<section class="adm-sec"><h3>검색 순위</h3>
      <p class="muted">숫자는 검색 결과에서 이 사이트가 처음 나온 자리입니다. 줄표는 안 나옴, 빈칸은 확인 안 함, ▲▼는 지난 점검과 비교한 변화입니다.</p>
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
      return `<td class="vis-ai ${a.result}">${VIS_AI_RESULT[a.result]}${a.rank ? ` (${a.rank}번째)` : ''}${was}</td>`;
    }).join('')}</tr>`).join('');
    const notes = s.ai.filter((a) => a.note || a.prompt);
    out.push(`<section class="adm-sec"><h3>AI 답변</h3>
      <p class="muted">같은 질문을 AI 에 물어 이 사이트를 추천하는지 봅니다. 추천에 나오면 몇 번째로 나왔는지 괄호에 적습니다.</p>
      <div class="rank-table-wrap"><table class="rank-table adm-table vis-table"><thead><tr><th>질문</th>${ais.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      ${notes.length ? `<ul class="vis-list">${notes.map((a) => `<li><b>${VIS_AIS.find(([k]) => k === a.ai)[1]}</b> <span data-ugc>${esc(a.q)}${a.prompt ? ` ("${esc(a.prompt)}")` : ''}${a.note ? `: ${esc(a.note)}` : ''}</span></li>`).join('')}</ul>` : ''}</section>`);
  }

  const gMeta = [g.period && `기간 ${g.period}`, g.clicks !== null && `클릭 ${fmt(g.clicks)}`, g.impressions !== null && `노출 ${fmt(g.impressions)}`,
    g.ctr !== null && `클릭률 ${g.ctr}%`, g.position !== null && `평균 ${g.position}위`, g.notIndexed !== null && `색인 안 됨 ${g.notIndexed}쪽`].filter(Boolean).join(', ');
  const minis = statTable('검색어', g.queries) + statTable('페이지', g.pages) + statTable('국가', g.countries);
  if (gMeta || minis) out.push(`<section class="adm-sec"><h3>구글 서치 콘솔</h3><p class="muted">${esc(gMeta)}</p><div class="vis-minis">${minis}</div></section>`);

  const tMeta = [t.users7d !== null && `지난 7일 ${fmt(t.users7d)}명`, t.views7d !== null && `조회 ${fmt(t.views7d)}`, t.organic7d !== null && `검색으로 온 방문 ${fmt(t.organic7d)}`,
    t.realtime30m !== null && `지금(30분) ${fmt(t.realtime30m)}명`].filter(Boolean).join(', ');
  if (tMeta || t.note) out.push(`<section class="adm-sec"><h3>방문자 (Google 애널리틱스)</h3><p class="muted">${esc(tMeta)}</p>${t.note ? `<p class="vis-note" data-ugc>${esc(t.note)}</p>` : ''}</section>`);

  const notes = CONSOLES.map((k) => [k, s.consoles[k].note]).filter(([, n]) => n);
  if (notes.length) {
    out.push(`<section class="adm-sec"><h3>엔진별 메모</h3><ul class="vis-list">${notes.map(([k, n]) => `<li><b>${VIS_ENGINES.find(([e]) => e === k)[1]}</b> <span data-ugc>${esc(n)}</span></li>`).join('')}</ul></section>`);
  }
  if (s.mentions.length) {
    out.push(`<section class="adm-sec"><h3>외부 언급</h3><ul class="vis-list" data-ugc>${s.mentions.map((m) => `<li>${m.where ? `<b>${esc(m.where)}</b> ` : ''}${m.url
      ? `<a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.title)}</a>` : esc(m.title)}${m.note ? `: ${esc(m.note)}` : ''}</li>`).join('')}</ul></section>`);
  }
  if (s.todo.length) out.push(`<section class="adm-sec"><h3>할 일</h3><ol class="vis-list" data-ugc>${s.todo.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>`);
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
    q('#vis-body').innerHTML = renderSnapshot(snaps[cur], snaps[cur + 1]);
  };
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
