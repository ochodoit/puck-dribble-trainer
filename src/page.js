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
  // 게임으로 가는 링크를 누르면: 어느 단추였는지 (data-cta: hero, week, close, trytop, 위 메뉴 '게임 하기'는 nav, 나머지 글 속 링크는 link)
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    const info = a && playLinkInfo(a.href, a.dataset.cta || (a.classList.contains('play') ? 'nav' : 'link'), location.origin);
    if (info) track('play_click', info);
  }, true);
  if (document.querySelector('[data-week], [data-ads], form[data-news], [data-calendar], [data-unsub]')) import('./hub.js').then((m) => m.initHub());
  if (document.getElementById('hero')) { import('./home.js'); import('./seen.js').then((m) => m.initSeen(track)); } // 어디서 떠나는지, 홈: 방이 링크장으로 바뀌는 첫 화면, 게임 카드, 능력치 비교
  const demo = document.querySelector('[data-try]'); // 게임 소개 페이지: 카메라 없이 체험하기 (진짜 게임 코드)
  // 1위 기록(src/week-top.js readGameTop)은 고른 게임마다 읽는다 (Firebase 는 처음 읽을 때 받는다)
  const topFor = (id) => import('./week-top.js').then((w) => w.readGameTop(id, demo.querySelector('[data-try-top]')?.dataset.anon || ''));
  if (demo) import('./hub-demo.js').then((m) => m.initDemo(demo, { topFor }));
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
