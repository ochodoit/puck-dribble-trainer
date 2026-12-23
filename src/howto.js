// 처음 준비하기(/howto/): 고른 기기의 영상과 그림만 보여 준다. 주소 뒤 #laptop 으로 바로 열 수 있다
export function initHowto(track) {
  const cards = [...document.querySelectorAll('.hw-card')], sets = [...document.querySelectorAll('.hw-set')];
  const show = (id) => {
    if (!sets.some((s) => s.id === id)) return false;
    for (const c of cards) { if (c.dataset.setup === id) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); }
    for (const s of sets) { s.hidden = s.id !== id; if (s.hidden) s.querySelector('video').pause(); }
    return true;
  };
  for (const c of cards) c.addEventListener('click', (e) => {
    e.preventDefault(); show(c.dataset.setup); history.replaceState(null, '', `#${c.dataset.setup}`); track('howto_pick', { setup: c.dataset.setup });
    document.getElementById(c.dataset.setup).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  for (const v of document.querySelectorAll('.hw-set video')) {
    v.addEventListener('play', () => track('howto_play', { setup: v.closest('.hw-set').id }), { once: true });
    v.addEventListener('ended', () => track('howto_end', { setup: v.closest('.hw-set').id }), { once: true });
  }
  if (!show(location.hash.slice(1))) show(sets[0].id);
  addEventListener('hashchange', () => show(location.hash.slice(1)));
}
