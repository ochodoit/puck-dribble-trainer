// 느린 인터넷: 단추는 벌써 보이는데 그 단추를 움직이는 코드(home.js, hub-demo.js)가 아직 오지 않은 사이의 누름을 기억했다가, 준비되면 차례대로 대신 누른다.
// (2027-01-02: 홈의 체험하기, 다음 게임, 카메라 높이와 칼럼 맛보기의 첫 누름이 사라졌다)
// 모듈이 아니라 아주 작은 파일로 먼저 받는다 (tools/build-site.mjs 가 그런 단추가 있는 쪽에만 넣는다). 코드가 준비되면 page.js 가 earlyTaps() 를 부른다
(() => {
  if (window.earlyDone) return; // 이 파일이 더 늦게 왔으면 할 일이 없다
  const held = [], tv = () => document.querySelector('#real .tv');
  const hold = (e) => {
    const b = e.target.closest?.('[data-tv-go],#prev,#next,#flip,#view .seg button,[data-try-start]');
    if (!b) return;
    held.push([b, e.pointerType, e.detail]);
    if (b.matches('[data-tv-go]')) { tv()?.classList.add('wait'); setTimeout(() => window.earlyTaps && tv()?.classList.remove('wait'), 20000); } // 눌렸다는 표시(도는 고리). 끝내 안 오면 되돌린다
  };
  addEventListener('click', hold, true);
  window.earlyTaps = () => {
    removeEventListener('click', hold, true); delete window.earlyTaps;
    for (const [b, pointerType, detail] of held) b.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType, detail }));
  };
})();
