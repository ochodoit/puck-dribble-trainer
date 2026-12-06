// 하키 허브·칼럼 페이지에서 움직이는 부분 (글자는 tools/hub-content.mjs → 정적 HTML 에 이미 들어 있다. 여기서는 글자를 만들지 않는다)
//  - 이번 달 챌린지: 매달 1일(기기 시각)에 다음 게임으로 (예전엔 매주 월요일, 2026-12-06 부터 달마다)
//  - 내 주변 하키 소식(지역 광고): Firestore ads 를 읽어 [나라 전체] 또는 [도시 중심 + 반경] 이 맞는 것만 보인다.
//    위치는 ① 사람이 고른 지역 ② '내 주변 소식 보기'로 받은 브라우저 위치(이 기기 안에서만 쓰고 저장·전송하지 않음, 가까운 도시로만 기억)
//    ③ 시간대·브라우저 언어로 어림한 나라 순서로 정한다. 정확한 위치가 없으면 나라 전체 광고만
//  - 소식 받기: 나라별 동의 칸을 모두 체크해야 보낸다. Firestore subscribers 에 동의 기록(판 번호·시각)과 함께 저장 (firestore.rules 가 칸을 검사)
//  - 캘린더: 매주 화·목 저녁 연습 알림 .ics 파일 (이메일 없이)
//  - 소식 받기 해지(/unsubscribe/?id=…)
// Firebase SDK 없이 Firestore REST 를 쓴다 (안내 페이지를 가볍게)
import { firebaseConfig } from './firebase-config.js';
import { track } from './analytics.js';
import { appCheckHeaders } from './app-check.js'; // 키를 넣으면 요청에 App Check 토큰이 붙는다

const PROJECT = firebaseConfig?.projectId, KEY = firebaseConfig?.apiKey;
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const AREA_KEY = 'puck-trainer.area.v1';

// ---------- Firestore REST ----------
function fromValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  return null;
}
const fromFields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fromValue(v)]));
function toValue(v) {
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { nullValue: null };
}

/** 지금 켜진 광고 전부 (ads 컬렉션은 누구나 읽기, 쓰기는 운영자만) */
export async function listAds(fetchFn = fetch) {
  const r = await fetchFn(`${DOCS}/ads?pageSize=300&key=${KEY}`, { headers: await appCheckHeaders() });
  if (!r.ok) throw new Error(`ads ${r.status}`);
  const j = await r.json();
  return (j.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fromFields(d.fields) }));
}

/** 20자 무작위 (영문·숫자) — 해지 링크의 열쇠 */
export function randomId(n = 20) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => A[x % A.length]).join('');
}

/** 소식 받기 저장 (만든 문서 id = 해지 열쇠). at 은 서버 시각 (규칙: at == request.time) */
export async function subscribe(data, fetchFn = fetch) {
  const id = randomId();
  const body = { writes: [{
    update: { name: `projects/${PROJECT}/databases/(default)/documents/subscribers/${id}`, fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, toValue(v)])) },
    currentDocument: { exists: false },
    updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
  }] };
  const r = await fetchFn(`${DOCS}:commit?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await appCheckHeaders()) }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`subscribe ${r.status}`);
  return id;
}

export async function unsubscribe(id, fetchFn = fetch) {
  if (!/^[A-Za-z0-9]{20}$/.test(id || '')) throw new Error('bad id');
  const r = await fetchFn(`${DOCS}/subscribers/${id}?key=${KEY}`, { method: 'DELETE', headers: await appCheckHeaders() });
  if (!r.ok) throw new Error(`unsubscribe ${r.status}`);
}

// ---------- 지역 ----------
/** 시간대 -> 나라 (러시아 등 그 밖은 null). 미국·캐나다는 시간대 이름으로 가른다 */
const CA_TZ = /^America\/(Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Yellowknife|Iqaluit|Dawson_Creek|Creston|Fort_Nelson|Swift_Current|Rankin_Inlet|Cambridge_Bay|Inuvik|Atikokan|Blanc-Sablon|Nipigon|Thunder_Bay|Rainy_River|Pangnirtung|Resolute)$/;
export function countryGuess(tz = Intl.DateTimeFormat().resolvedOptions().timeZone, lang = navigator.language) {
  if (tz === 'Asia/Seoul') return 'KR';
  if (tz === 'Asia/Tokyo') return 'JP';
  if (CA_TZ.test(tz || '')) return 'CA';
  if (/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Indiana\/.*|Kentucky\/.*|North_Dakota\/.*|Menominee|Sitka|Nome|Adak)|Pacific\/Honolulu)$/.test(tz || '')) return 'US';
  const region = String(lang || '').split('-')[1]?.toUpperCase();
  return ['KR', 'JP', 'US', 'CA'].includes(region) ? region : null;
}
/** 두 점 사이 거리 (km) */
export function distanceKm(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
/**
 * 이 사람에게 보일 광고. place: { country, lat?, lng? } (lat·lng 는 고른 도시 중심)
 *  - 켜져 있고(active) 기간 안(start~end, 날짜 글자) 이고, 화면 언어가 맞고(lang '*' 또는 같음)
 *  - 나라가 같고: 반경 0 = 그 나라 전체, 반경 > 0 = 위치가 있을 때 도시 중심에서 반경 안
 */
export function pickAds(ads, place, lang, now = new Date()) {
  const d = today(now);
  return ads.filter((a) => a.active !== false
    && (!a.start || a.start <= d) && (!a.end || d <= a.end)
    && (!a.lang || a.lang === '*' || a.lang === lang)
    && place?.country && (a.country === place.country || a.country === '*')
    && (!(a.radiusKm > 0) || (Number.isFinite(place.lat) && Number.isFinite(a.lat) && distanceKm(place, a) <= a.radiusKm)))
    .sort((x, y) => (y.radiusKm > 0) - (x.radiusKm > 0) || (y.weight || 0) - (x.weight || 0));
}

function loadArea() { try { return JSON.parse(localStorage.getItem(AREA_KEY) || 'null'); } catch { return null; } }
function saveArea(a) { try { localStorage.setItem(AREA_KEY, JSON.stringify(a)); } catch { /* 저장 불가 */ } }

let areasCache = null;
const areas = async () => (areasCache ||= fetch('/areas.json').then((r) => r.json()).catch(() => []));

// ---------- 이번 달 챌린지 ----------
/**
 * 이번 달 챌린지 순번: 달이 바뀔 때마다 1 씩 (기기 시각으로 매달 1일 0시). 게임 = MONTHLY_MODES[순번 % 6].
 * 2026년 12월 = 1 (퀵 핸즈): 매주 바꾸던 때 마지막으로 보이던 게임을 12월 끝까지 이어 가고, 2027년 1월 장애물부터 차례로
 */
export function challengeMonth(d = new Date()) {
  return (d.getFullYear() - 2026) * 12 + d.getMonth() - 10;
}
/** 이번 달 챌린지 게임 (modes = MONTHLY_MODES 순서) */
export const monthGame = (modes, d = new Date()) => modes[((challengeMonth(d) % modes.length) + modes.length) % modes.length];
function initWeek(root) {
  const modes = root.dataset.modes.split(','), names = JSON.parse(root.dataset.names || '{}');
  const id = monthGame(modes);
  // 게임 이름·시간·도전 링크를 한꺼번에 (정적 HTML 에는 제목만 — 처음에 다른 게임이 잠깐 보이지 않게)
  root.querySelector('[data-week-name]').textContent = names[id] || id;
  root.querySelector('[data-week-link]').href = `${root.dataset.play}?ch=${id}.60.normal`;
  const time = root.querySelector('[data-week-time]'), times = JSON.parse(root.dataset.times || '{}');
  if (time && times[id]) { time.textContent = times[id]; time.hidden = false; }
  const go = root.querySelector('[data-week-go]');
  if (go) go.hidden = false;
  // 나이대별 1위 (실시간) + 이번 달 팀 순위: 노란 띠가 화면 가까이 오면 그때 Firestore 를 불러 읽는다 (안 내려 보면 읽기 0건)
  const top = root.querySelector('[data-week-top]'), teams = root.querySelector('[data-teams]');
  if (top && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const topFail = () => { top.querySelector('[data-top-fail]').hidden = false; markTopFail(top); };
      const teamFail = () => { if (!teams) return; teams.querySelector('[data-teams-fail]').hidden = false; teams.removeAttribute('aria-busy'); };
      import('./week-top.js').then((m) => {
        m.watchWeekTop(top, id).catch(topFail);
        if (teams) m.showMonthTeams(teams).catch(teamFail);
      }).catch(() => { topFail(); teamFail(); });
    }, { rootMargin: '300px' });
    io.observe(top);
  }
}

/** 나이대별 1위를 못 읽었을 때: 아직 '불러오는 중'인 칸은 '—' 로 ('아직 등록된 기록이 없어요'와 헷갈리지 않게) */
export function markTopFail(top) {
  top.querySelectorAll('li.is-loading [data-nick]').forEach((n) => { n.textContent = '—'; });
  top.querySelectorAll('li.is-loading').forEach((li) => li.classList.remove('is-loading'));
}

// ---------- 캘린더 (.ics) ----------
/** 매주 화·목 19:00 15분, 이 기기의 시간대로. 이메일·개인정보 없이 파일만 */
export function practiceIcs(title, link, now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const start = new Date(now); start.setHours(19, 0, 0, 0);
  while (![2, 4].includes(start.getDay()) || start < now) start.setDate(start.getDate() + 1), start.setHours(19, 0, 0, 0);
  const end = new Date(start.getTime() + 15 * 60000);
  const local = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const esc = (s) => String(s).replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Puck Dribble Trainer//Practice//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:practice-${stamp}@puck-trainer.com`, `DTSTAMP:${stamp}`, `DTSTART:${local(start)}`, `DTEND:${local(end)}`,
    'RRULE:FREQ=WEEKLY;BYDAY=TU,TH', `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(link)}`, `URL:${link}`,
    'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
export function downloadIcs(title, link) {
  const blob = new Blob([practiceIcs(title, link)], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'puck-practice.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  track('calendar_reminder');
}

// ---------- 화면 ----------
async function initAds(root) {
  const box = root.querySelector('[data-ads]');
  const lang = box.dataset.lang, label = box.dataset.adLabel || 'Ad';
  const empty = box.innerHTML;
  const sel = root.querySelector('[data-area]'), near = root.querySelector('[data-near]');
  let all = null;
  const place = async () => {
    const saved = loadArea();
    if (saved?.id) { const a = (await areas()).find((x) => x.id === saved.id); if (a) return { country: a.country, lat: a.lat, lng: a.lng, id: a.id }; }
    return { country: countryGuess() };
  };
  const render = async () => {
    try { all ||= await listAds(); } catch { all = []; }
    const p = await place();
    if (sel && p.id) sel.value = p.id;
    const list = pickAds(all, p, lang).slice(0, 3);
    // 허브 첫 화면에서는 광고가 있을 때만 이 칸을 보인다 (data-local-wrap)
    const wrap = root.closest('[data-local-wrap]');
    if (wrap) wrap.hidden = !list.length;
    if (!list.length) { box.innerHTML = empty; return; }
    box.innerHTML = '';
    for (const ad of list) {
      const card = document.createElement('a');
      card.className = 'ad-card';
      card.href = /^https:\/\//.test(ad.url || '') ? ad.url : '#local';
      card.target = '_blank'; card.rel = 'noopener sponsored';
      const tag = document.createElement('span'); tag.className = 'ad-tag'; tag.textContent = `${label}${ad.sponsor ? ` · ${ad.sponsor}` : ''}${ad.city ? ` · ${ad.city}` : ''}`;
      const t = document.createElement('b'); t.textContent = ad.title || '';
      const b = document.createElement('span'); b.textContent = ad.body || '';
      card.append(tag, t, b);
      card.addEventListener('click', () => track('ad_click', { ad: ad.id }));
      box.appendChild(card);
      track('ad_view', { ad: ad.id });
    }
  };
  sel?.addEventListener('change', async () => {
    const a = (await areas()).find((x) => x.id === sel.value);
    saveArea(a ? { id: a.id } : null);
    track('area_pick', { area: a?.id || 'none' });
    render();
  });
  near?.addEventListener('click', () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      // 정확한 위치는 쓰고 버린다: 가장 가까운 도시 이름만 이 기기에 기억 (서버로 보내지 않음)
      const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const list = await areas();
      const best = list.map((a) => [a, distanceKm(me, a)]).sort((x, y) => x[1] - y[1])[0];
      if (best && best[1] < 150) { saveArea({ id: best[0].id }); track('area_near', { area: best[0].id }); }
      render();
    }, () => render(), { maximumAge: 3600000, timeout: 10000 });
  });
  render();
}

function initNews(form) {
  // 레코딩 '공개되면 알림 받기'(/news/?topic=recording)로 왔으면 그 주제로 신청
  if (new URLSearchParams(location.search).get('topic') === 'recording') { form.dataset.topic = 'recording'; form.dataset.source = 'recording'; }
  const sel = form.querySelector('select[name=country]');
  const guess = countryGuess();
  if (guess && sel.querySelector(`option[value="${guess}"]`)) sel.value = guess;
  const show = () => form.querySelectorAll('.consent').forEach((f) => {
    const on = f.dataset.country === sel.value;
    f.hidden = !on;
    f.querySelectorAll('input').forEach((i) => { i.disabled = !on; });
  });
  sel.addEventListener('change', show);
  show();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const done = form.querySelector('.news-done'), err = form.querySelector('.news-error');
    done.hidden = true; err.hidden = true;
    const email = form.email.value.trim().toLowerCase();
    const box = form.querySelector(`.consent[data-country="${sel.value}"]`);
    const checks = [...box.querySelectorAll('input[type=checkbox]')];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120 || !checks.every((c) => c.checked)) { err.hidden = false; return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const id = await subscribe({
        email, lang: form.dataset.lang, country: sel.value, topics: [form.dataset.topic || 'news'],
        consentPrivacy: true, consentMarketing: true, ageOk: true, consentVer: form.dataset.ver, source: form.dataset.source,
      });
      try { localStorage.setItem('puck-trainer.news.v1', id); } catch { /* 저장 불가 */ }
      form.querySelectorAll('input, select, button').forEach((x) => { x.disabled = true; });
      done.hidden = false;
      track('newsletter_signup', { source: form.dataset.source, country: sel.value });
    } catch { err.hidden = false; btn.disabled = false; }
  });
}

function initUnsub(root) {
  const id = new URLSearchParams(location.search).get('id');
  const go = root.querySelector('[data-unsub-go]');
  go.addEventListener('click', async () => {
    go.disabled = true;
    try { await unsubscribe(id); root.querySelector('[data-unsub-done]').hidden = false; track('newsletter_unsubscribe'); }
    catch { root.querySelector('[data-unsub-error]').hidden = false; go.disabled = false; }
  });
}

// 화면에 들어올 때 한 번 나타나는 그림 (첫 화면 육각형). 스크립트가 없거나 움직임 줄이기면 처음부터 다 보인다 (hub.css)
function initReveal(el) {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.dataset.reveal = 'wait';
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    el.classList.add('is-in');
  }, { threshold: 0.3 });
  io.observe(el);
}

// 휴대폰: 첫 화면을 지나면 아래에 '무료로 시작하기'가 붙는다 (세 걸음부터 마무리 구간 전까지. 마무리 구간에는 같은 단추가 있다)
// 스크립트가 없으면 hidden 그대로. 큰 화면은 hub.css 가 숨긴다 (머리줄에 게임 하기가 있음)
function initDock(dock, doc) {
  const from = doc.querySelector('#how'), to = doc.querySelector('.h-close');
  if (!from || !to) return;
  const narrow = matchMedia('(max-width: 720px)');
  let raf = 0;
  const update = () => {
    raf = 0;
    const vh = innerHeight;
    dock.classList.toggle('is-on', narrow.matches && from.getBoundingClientRect().top < vh * 0.6 && to.getBoundingClientRect().top > vh * 0.85);
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(update); };
  dock.hidden = false;
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  update();
}

export function initHub(doc = document) {
  const week = doc.querySelector('[data-week]');
  if (week) initWeek(week);
  doc.querySelectorAll('[data-reveal]').forEach(initReveal);
  const dock = doc.querySelector('[data-dock]');
  if (dock) initDock(dock, doc);
  doc.querySelectorAll('.hub-local').forEach(initAds);
  doc.querySelectorAll('form[data-news]').forEach(initNews);
  doc.querySelectorAll('[data-calendar]').forEach((b) => b.addEventListener('click', () => downloadIcs(b.dataset.title, b.dataset.url)));
  const unsub = doc.querySelector('[data-unsub]');
  if (unsub) initUnsub(unsub);
}
