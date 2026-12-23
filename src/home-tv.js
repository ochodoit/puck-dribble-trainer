// 홈 게임 구역의 TV: 정지 그림 위에 진짜 게임(src/hub-demo.js)을 켠다. 저절로 움직이지 않고, 가운데 ‘체험하기’를 누르면 마우스나 손가락으로 한 판 (2026-12-21 운영자).
// 게임 코드는 이 구역이 가까워졌을 때만 받는다 (첫 화면이 늦어지지 않게). 못 받으면 정지 그림 그대로
let api = null, want = null;
/** 스크롤이 잠깐(0.25초) 멈출 때까지: 게임 화면을 불러오는 무거운 일이 스크롤과 겹치지 않게 */
let moved = -1e3; addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
export const scrollRest = async () => { while (performance.now() - moved < 250) await new Promise((r) => setTimeout(r, 100)); };
export function showGame(id) { want = id; api?.show(id); }

export function initTv(tv, games) {
  const start = () => scrollRest().then(() => import('./hub-demo.js')).then((m) => {
    const modes = tv.querySelector('[data-try-modes]');
    for (const g of games) { const b = document.createElement('button'); b.type = 'button'; b.dataset.mode = g.id; b.dataset.name = g.name; b.setAttribute('aria-pressed', String(g.id === want)); modes.append(b); }
    tv.classList.add('live'); // 캔버스가 보여야 크기를 잰다
    api = m.initDemo(tv, { still: true, rest: scrollRest });
    if (api) api.show(want); else tv.classList.remove('live');
  }).catch(() => tv.classList.remove('live'));
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '0px 0px -12% 0px' });
  io.observe(tv);
}
