// 진열장 (2026-12-24 트로피와 메달 창, 2026-12-29 줄과 단계): 불 켜진 유리 장. 줄마다 다섯 단계가 한 선반에 놓이고, 받은 것은 환하게, 다음 것은 제 색으로 흐리게, 그 뒤는 어둡게.
// 방에는 받은 것만 보이므로, 앞으로 무엇을 받을 수 있는지는 여기서 본다. 물건을 누르면 크게 돌려 볼 수 있다
import { ITEMS, LINES, findItem, goals, loadRoom } from './room-items.js';
import { IMG, calm, itemImg, ownsNow, styled } from './room.js';

const COURSE = LINES.filter((l) => l.course), SHELVES = [...LINES.filter((l) => !l.course).map((l) => ({ name: l.name, ids: l.steps.map(([id]) => id) })), ...[0, 1, 2].map((i) => ({ name: ['코스', '코스 별 20개', '코스 별 60개'][i], ids: COURSE.map((l) => l.steps[i][0]) }))];
export const SHELF_IDS = SHELVES.map((s) => s.ids);

/** 진열장 창. id 를 주면 그 물건 하나를 크게 */
export async function openWins(body, hooks, id = null) {
  await styled();
  body.wins?.(); body.wins = null;
  const f = hooks.facts(), { got } = loadRoom(), owns = ownsNow(f, got), num = (n) => n.toLocaleString(hooks.lang()), list = goals(f, (it) => owns(it.id)), next = new Map(list.map((g) => [g.it.id, g])), bar = (g) => `<span class="rm-bar"><i style="width:${Math.max(4, (g.n / g.goal) * 100)}%"></i></span>`;
  body.closest('.modal-card').querySelector('.cs-sum').textContent = `${ITEMS.filter((it) => owns(it.id)).length} / ${ITEMS.length}`;
  if (!id) {
    const cell = (x) => { const it = findItem(x), g = next.get(x), on = owns(x); return `<button type="button" data-item="${x}" class="${on ? 'on' : g ? 'next' : 'far'}" aria-label="${it.name}">${itemImg(x)}${g && g.goal > 1 ? bar(g) : ''}</button>`; };
    body.innerHTML = `${list.length ? `<h3 class="cs-h">다음 목표</h3><div class="cs-goals">${list.slice(0, 3).map((g) => `<button type="button" data-item="${g.it.id}">${itemImg(g.it.id)}<b>${g.it.name}</b>${g.goal > 1 ? `${bar(g)}<small>${num(g.n)} / ${num(g.goal)}</small>` : `<small>${g.it.how}</small>`}</button>`).join('')}</div>` : ''}
      <div class="cs-case">${SHELVES.map((s) => { const g = s.ids.map((x) => next.get(x)).find(Boolean); return `<section><h3>${s.name}${g && s.ids.filter((x) => next.has(x)).length === 1 ? `<small>${num(g.n)} / ${num(g.goal)}</small>` : ''}</h3><div class="cs-row">${s.ids.map(cell).join('')}</div></section>`; }).join('')}</div>`;
    for (const el of body.querySelectorAll('.cs-goals, .cs-case')) el.addEventListener('click', (e) => { const b = e.target.closest('[data-item]'); if (b) openWins(body, hooks, b.dataset.item); });
    body.closest('.modal-card').scrollTop = 0; return;
  }
  const it = findItem(id), on = owns(id), [n, goal] = it.of(f), day = got[id] ? hooks.day(got[id]) : '';
  body.innerHTML = `<div class="rm-show${on ? '' : ' none'}"><div class="rm-stage">${itemImg(id)}${on ? '<small>손가락으로 돌려 보세요</small>' : ''}</div><div><h3>${it.name}</h3><p>${it.how}</p>${on ? (day ? `<p class="rm-day">${day}에 받았어요</p>` : '') : goal > 1 ? `${bar({ n: Math.min(n, goal), goal })}<p class="rm-day">${num(Math.min(n, goal))} / ${num(goal)}</p>` : ''}<button type="button" class="btn btn-ghost rm-all">모두 보기</button></div></div>`;
  body.querySelector('.rm-all').addEventListener('click', () => openWins(body, hooks));
  if (on) body.wins = turn(body.querySelector('.rm-stage'), id);
}

/** 손으로 돌려 보기: 미리 그린 서른 장(6 x 5칸 한 장)을 각도에 맞춰 보여 준다. 반환: 멈추는 함수 */
function turn(box, id) {
  const COLS = 6, ROWS = 5, ALL = COLS * ROWS, view = document.createElement('div'); view.className = 'rm-turn';
  let angle = 0, speed = 0, grab = null, live = true, last = 0, shown = -1;
  const pic = new Image(); pic.src = `${IMG}spin/${id}.webp`;
  pic.onload = () => { if (!live || !box.isConnected) return; view.style.backgroundImage = `url("${pic.src}")`; box.querySelector('img')?.remove(); box.prepend(view); if (!calm()) speed = 40; last = performance.now(); requestAnimationFrame(step); };
  function step(t) {
    if (!live || !box.isConnected) { live = false; return; }
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!grab) { const rest = calm() ? 0 : 40 * (speed < 0 ? -1 : 1); speed += (rest - speed) * Math.min(1, dt * 1.6); angle += speed * dt; }
    const n = ((Math.round((angle / 360) * ALL) % ALL) + ALL) % ALL;
    if (n !== shown) { shown = n; view.style.backgroundPosition = `${((n % COLS) / (COLS - 1)) * 100}% ${(Math.floor(n / COLS) / (ROWS - 1)) * 100}%`; }
    requestAnimationFrame(step);
  }
  box.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, t: performance.now() }; box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', (e) => { if (!grab) return; const t = performance.now(), d = (e.clientX - grab.x) * 0.9; angle += d; speed = Math.max(-420, Math.min(420, d / Math.max(0.008, (t - grab.t) / 1000))); grab = { x: e.clientX, t }; });
  for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { grab = null; });
  return () => { live = false; };
}
