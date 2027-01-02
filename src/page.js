// 안내 페이지(허브·칼럼·가이드·게임·FAQ)용: 방문 통계 (공식 주소에서만, 개인정보 없이). 게임 코드는 불러오지 않는다
import { initAnalytics, track, playLinkInfo } from './analytics.js';
import { initLineBreaks } from './linebreak.js';

// 한국어 페이지: 안내문장이 애매한 자리에서 줄을 바꾸지 않게 (src/linebreak.js)
initLineBreaks();

// 2026-12-05 부터 첫 화면은 하키 허브, 게임은 /play/. 예전 주소로 오는 것은 게임으로 넘긴다:
//  - 초대 링크 /?c=코드, 도전 링크 /?ch=…  - 홈 화면에 추가한 예전 앱(전체 화면으로 열림)
const HUB_ROOT = /^\/((en|ja)\/)?(index\.html)?$/;
// 예전 앱 실행(바로 열림 = referrer 없음)만 넘긴다: 앱 안에서 '하키 홈'을 눌러 온 것은 허브를 그대로 보여 준다
const standalone = (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true) && !document.referrer;
const q = new URLSearchParams(location.search);
if (HUB_ROOT.test(location.pathname) && (q.has('c') || q.has('ch') || standalone)) {
  location.replace(location.pathname.replace(/index\.html$/, '') + 'play/' + location.search + location.hash);
} else {
  initAnalytics();
  // 게임으로 가는 링크를 누르면: 어느 단추였는지 (data-cta: hero, try, trytop, week, close, dock, 칼럼 맛보기의 끝 taste, 칼럼 안내 상자 colcta, 글 가운데 작은 상자 colmid, 위 메뉴 '게임 하기'는 nav, 나머지 글 속 링크는 link)
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    const info = a && playLinkInfo(a.href, a.dataset.cta || (a.classList.contains('play') ? 'nav' : 'link'), location.origin);
    if (info) track('play_click', info);
  }, true);
  document.addEventListener('click', (e) => { const q = e.target.closest?.('[data-quick]'); if (q) track('quick_click', { from: q.dataset.quick }); }, true); // 미니게임으로 가는 띠 (tools/battle-content.mjs quickBand)
  if (document.querySelector('[data-week], [data-ads], form[data-news], [data-calendar], [data-unsub]')) import('./hub.js').then((m) => m.initHub());
  // 단추보다 늦게 온 코드가 준비됐다: 그 사이에 누른 것을 대신 누른다 (src/early.js)
  const early = () => { window.earlyDone = true; window.earlyTaps?.(); };
  if (document.getElementById('hero')) { import('./home.js').then(early); import('./seen.js').then((m) => m.initSeen(track)); } // 어디서 떠나는지, 홈: 방이 링크장으로 바뀌는 첫 화면, 게임 카드, 능력치 비교
  // 칼럼: 어느 소제목까지 읽고 어디서 떠났는지 (col_see_, col_leave_, 머문 시간 col_stay_30s, 60s, 180s)
  else if (document.querySelector('article.column')) import('./seen.js').then((m) => { if (m.markColumn()) m.initSeen(track, document, { prefix: 'col_', stays: [30, 60, 180] }); });
  const demo = document.querySelector('[data-try]'); // 게임 소개 페이지: 카메라 없이 체험하기 (진짜 게임 코드)
  // 1위 기록(src/week-top.js readGameTop)은 고른 게임마다 읽는다 (Firebase 는 처음 읽을 때 받는다)
  const topFor = (id) => import('./week-top.js').then((w) => w.readGameTop(id, demo.querySelector('[data-try-top]')?.dataset.anon || ''));
  if (demo) import('./hub-demo.js').then((m) => { m.initDemo(demo, { topFor }); early(); });
  // 칼럼 안 맛보기: 게임 코드는 그 자리에 가까워질 때만 받는다 (글이 뜨는 속도를 지키려고). 반쯤 보이면 demo_view 한 번
  const taste = document.querySelector('[data-taste]');
  if (taste) {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); import('./hub-demo.js').then((m) => { m.initDemo(taste); early(); }); } }, { rootMargin: '200px 0px' });
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); track('demo_view', { mode: taste.dataset.mode }); } }, { threshold: 0.5 });
    near.observe(taste); seen.observe(taste);
  }
  if (document.querySelector('.hw-cards')) import('./howto.js').then((m) => m.initHowto(track)); // 처음 준비하기: 기기 고르기
  const jersey = document.querySelector('[data-jersey]'); // 내 유니폼 만들기 (/jersey/)
  if (jersey) import('./jersey-maker.js').then((m) => m.mountMaker(jersey));
  const rx = document.querySelector('[data-reaction]'); // 반응속도 테스트 (/reaction/)
  if (rx) import('./reaction.js').then((m) => m.initReaction(rx));
  if (document.querySelector('[data-later]')) import('./later.js').then((m) => m.initLater());
}

// 사용 가이드의 목차: 지금 읽는 절을 표시한다. 넓은 화면은 왼쪽에 따라다니는 목차, 휴대폰·태블릿은 위에 붙는 가로 띠 —
// 가로 띠는 지금 칸이 보이게 옆으로 민다
const toc = document.querySelector('.toc');
if (toc) {
  const list = toc.querySelector('ol');
  const links = [...toc.querySelectorAll('a[href^="#"]')];
  const secs = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  const wideMq = matchMedia('(min-width: 1040px)');
  let cur = -1, ticking = false;
  const mark = () => {
    ticking = false;
    const wide = wideMq.matches;
    const line = wide ? 140 : toc.getBoundingClientRect().bottom + 30; // 이 높이를 지난 마지막 절이 지금 절
    let i = 0;
    secs.forEach((s, k) => { if (s && s.getBoundingClientRect().top <= line) i = k; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) i = secs.length - 1; // 맨 아래면 마지막 절
    if (i === cur) return;
    cur = i;
    links.forEach((a, k) => {
      a.classList.toggle('on', k === i);
      if (k === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    if (!wide && list.scrollWidth > list.clientWidth) {
      const a = links[i];
      list.scrollTo({ left: Math.max(0, a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2), behavior: 'smooth' });
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }, { passive: true });
  addEventListener('resize', () => { cur = -1; mark(); });
  mark();
}
