// 어디까지 읽고 어디서 떠났는지 (홈). 구역 이름은 data-see="01_hero" 처럼 순서가 붙은 이름이라 통계 목록이 화면 순서로 줄을 선다.
//  - see_<구역>: 그 구역이 화면의 절반 이상(또는 구역의 60%)을 1초 넘게 차지하면, 방문마다 구역별로 한 번
//  - leave_<구역>: 게임으로 가지 않고 떠날 때 가장 멀리 본 구역. 더 내려간 뒤 다시 떠나면 다시 보낸다 (seconds = 화면을 본 시간)
//  - stay_5s, stay_30s: 화면을 실제로 본 시간이 5초, 30초를 넘음
// 이름에 구역이 들어 있어 GA 에서 맞춤 측정기준을 등록하지 않아도 이벤트 목록에서 바로 센다. 개인정보는 없다
// 칼럼(2026-12-21): markColumn 이 글 조각에 data-see 를 붙이고 prefix 'col_' 로 보낸다 (col_see_03_s3, col_leave_07_faq).
//  같은 이름이 글마다 다른 내용이라 GA 에서는 '페이지 경로'와 함께 본다. part 값은 그 조각의 소제목 (등록하면 보고서에 보임)
const part = (e, p) => (e.dataset.seePart ? { ...p, part: e.dataset.seePart } : p);

export function initSeen(track, doc = document, { prefix = '', stays = [5, 30] } = {}) {
  const w = doc.defaultView, secs = [...doc.querySelectorAll('[data-see]')];
  if (!secs.length || !w.IntersectionObserver) return;
  const seen = new Set(), timer = new Map();
  let far = -1, left = -1, toGame = false, sec = 0;
  const see = (e) => { const i = secs.indexOf(e); if (seen.has(i) || doc.hidden) return; seen.add(i); far = Math.max(far, i); track(`${prefix}see_${e.dataset.see}`, part(e, { seconds: Math.round(sec) })); };
  const io = new w.IntersectionObserver((es) => es.forEach((e) => {
    const on = e.isIntersecting && (e.intersectionRect.height >= w.innerHeight * 0.5 || e.intersectionRatio >= 0.6);
    if (on && !timer.has(e.target)) timer.set(e.target, w.setTimeout(() => see(e.target), 1000));
    if (!on && timer.has(e.target)) { w.clearTimeout(timer.get(e.target)); timer.delete(e.target); }
  }), { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] });
  secs.forEach((e) => io.observe(e));
  const clock = w.setInterval(() => { if (doc.hidden) return; sec++; if (stays.includes(sec)) track(`${prefix}stay_${sec}s`); if (sec >= 600) w.clearInterval(clock); }, 1000);
  doc.addEventListener('click', (e) => { const a = e.target.closest?.('a[href]'); if (a && /\/play\/($|[?#])/.test(a.href)) toGame = true; }, true);
  const leave = () => { if (toGame || far <= left || far < 0) return; left = far; track(`${prefix}leave_${secs[far].dataset.see}`, part(secs[far], { seconds: sec })); };
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) leave(); else toGame = false; });
  w.addEventListener('pagehide', leave);
}

// 칼럼 글을 화면 순서대로 조각낸다: 00_top(제목), 01_s1 처럼 소제목 절(section#s1..), 맛보기 taste, 게임 안내 상자 cta, 글 가운데 작은 상자 mid,
// 자주 묻는 질문 faq, 참고 자료 src, 다른 칼럼 more, 소식 받기 news. 조각 수를 돌려준다
export function markColumn(doc = document) {
  if (!doc.querySelector('article.column')) return 0;
  const kind = (e) => (e.matches('h1') ? 'top' : e.matches('[data-taste]') ? 'taste' : e.matches('.col-cta') ? 'cta' : e.matches('.col-mid') ? 'mid' : e.id === 'faq' ? 'faq'
    : e.matches('.sources') ? 'src' : e.matches('.related') ? 'more' : e.id === 'news' ? 'news' : /^s\d+$/.test(e.id) ? e.id : '');
  const parts = [...doc.querySelectorAll('article.column h1, article.column section[id], main [data-taste], main .col-cta, main .col-mid, main .sources, main .related, main #news')].filter(kind);
  let no = -1; // 글 가운데 상자(mid)는 앞 절의 번호를 같이 쓴다: 나머지 조각의 번호가 밀리면 앞 숫자와 견줄 수 없다
  parts.forEach((e) => {
    if (kind(e) !== 'mid') no++;
    e.dataset.see = `${String(no).padStart(2, '0')}_${kind(e)}`;
    const h = e.matches('h1') ? e : e.querySelector('h2, b');
    if (h) e.dataset.seePart = h.textContent.trim().slice(0, 90);
  });
  return parts.length;
}
