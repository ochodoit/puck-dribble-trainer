// 어디까지 읽고 어디서 떠났는지 (홈). 구역 이름은 data-see="01_hero" 처럼 순서가 붙은 이름이라 통계 목록이 화면 순서로 줄을 선다.
//  - see_<구역>: 그 구역이 화면의 절반 이상(또는 구역의 60%)을 1초 넘게 차지하면, 방문마다 구역별로 한 번
//  - leave_<구역>: 게임으로 가지 않고 떠날 때 가장 멀리 본 구역. 더 내려간 뒤 다시 떠나면 다시 보낸다 (seconds = 화면을 본 시간)
//  - stay_5s, stay_30s: 화면을 실제로 본 시간이 5초, 30초를 넘음
// 이름에 구역이 들어 있어 GA 에서 맞춤 측정기준을 등록하지 않아도 이벤트 목록에서 바로 센다. 개인정보는 없다
export function initSeen(track, doc = document) {
  const w = doc.defaultView, secs = [...doc.querySelectorAll('[data-see]')];
  if (!secs.length || !w.IntersectionObserver) return;
  const seen = new Set(), timer = new Map();
  let far = -1, left = -1, toGame = false, sec = 0;
  const see = (e) => { const i = secs.indexOf(e); if (seen.has(i) || doc.hidden) return; seen.add(i); far = Math.max(far, i); track(`see_${e.dataset.see}`, { seconds: Math.round(sec) }); };
  const io = new w.IntersectionObserver((es) => es.forEach((e) => {
    const on = e.isIntersecting && (e.intersectionRect.height >= w.innerHeight * 0.5 || e.intersectionRatio >= 0.6);
    if (on && !timer.has(e.target)) timer.set(e.target, w.setTimeout(() => see(e.target), 1000));
    if (!on && timer.has(e.target)) { w.clearTimeout(timer.get(e.target)); timer.delete(e.target); }
  }), { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] });
  secs.forEach((e) => io.observe(e));
  const clock = w.setInterval(() => { if (doc.hidden) return; sec++; if (sec === 5 || sec === 30) track(`stay_${sec}s`); if (sec >= 600) w.clearInterval(clock); }, 1000);
  doc.addEventListener('click', (e) => { const a = e.target.closest?.('a[href]'); if (a && /\/play\/($|[?#])/.test(a.href)) toGame = true; }, true);
  const leave = () => { if (toGame || far <= left || far < 0) return; left = far; track(`leave_${secs[far].dataset.see}`, { seconds: sec }); };
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) leave(); else toGame = false; });
  w.addEventListener('pagehide', leave);
}
