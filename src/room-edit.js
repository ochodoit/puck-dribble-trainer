// 내 방 꾸미기 (2026-12-29 운영자: 원하는 자리에 내가 넣고 싶은 것을, 장을 열면 쓰고 싶은 알파벳을 꺼내 쓰게). room.js 가 꾸미기를 누를 때 불러 쓴다.
// 서랍에서 누르면 방에 나오고, 다시 누르면 들어간다. 나온 것은 손가락으로 끌거나, 고른 뒤 방의 자리를 눌러 옮긴다. 트로피는 가까운 선반이나 바닥에 앉고, 메달은 벽에 걸린다 (room-items.js place)
import { H, ITEMS, LETTER_MAX, MAGNETS, W, findItem, freeSpot, keepRest, layout, letterOf, letters, loadRoom, magnetAt, nextLetterAt, saveMagnet, savePut, setDecor, waiting } from './room-items.js';
import { LETTERS } from './room-letters.js';
import { IMG, calm, itemImg, letterArt, ownsNow, pc } from './room.js';

const TABS = [['things', '트로피'], ['letters', '글자'], ['pictures', '그림']], SET_NAMES = { abc: 'ABC', ko: 'ㄱㄴㄷ', ja: 'あいう' };
/** 색 단추. mix 는 진짜 글자 자석 상자처럼 글자마다 색이 정해져 있다 */
const COLORS = [['mix', '알록달록'], ['red', '빨강'], ['blue', '파랑'], ['yellow', '노랑'], ['green', '초록'], ['white', '하양']];
const mixOf = (i) => ['red', 'blue', 'yellow', 'green'][(i * 7) % 4];

export function openTray(c) {
  const { root, pan, scene, frame, hooks, edit } = c, back = []; // back: 되돌리기
  let tab = c.tab, set = 'abc', color = 'mix', picked = null, moved = false; // picked: 방에서 고른 것 (물건 이름이나 자석 이름)
  const box = document.createElement('div'); box.className = 'rm-tray';
  box.innerHTML = `<div class="rt-top"><div class="rt-tabs" role="tablist">${TABS.map(([id, name]) => `<button type="button" role="tab" data-tab="${id}">${name}</button>`).join('')}</div><button type="button" class="rt-undo" aria-label="되돌리기" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6L4 11l5 5M4.500 11H14a5.500 5.500 0 0 1 0 11h-2"/></svg></button><button type="button" class="rt-done">완료</button></div><div class="rt-body"></div>`;
  const body = box.querySelector('.rt-body'), undo = box.querySelector('.rt-undo');
  // 고른 것 위의 작은 단추: 서랍에 넣기
  const off = document.createElement('button'); off.type = 'button'; off.className = 'rm-off'; off.hidden = true; off.setAttribute('aria-label', '서랍에 넣기'); off.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const facts = hooks.facts(), owns = ownsNow(facts), mine = ITEMS.filter((it) => owns(it.id)), now = () => layout(owns, loadRoom().put);
  /** 바꾸기 전의 모습을 적어 두고 바꾼다 */
  const change = (fn) => { const r = loadRoom(); back.push({ mag: { ...r.mag }, put: { ...r.put } }); if (back.length > 40) back.shift(); undo.disabled = false; fn(); moved = true; hooks.moved?.(); c.paint(); marks(); choose(picked); };

  // ---------- 고르기 ----------
  const elOf = (id) => c.things[id] || c.mags[id] || null, isMag = (id) => !!c.mags[id] && !c.things[id];
  function choose(id) {
    for (const el of [...Object.values(c.things), ...Object.values(c.mags)]) el.classList.remove('pick');
    picked = id && elOf(id) ? id : null; off.hidden = !picked; if (!picked) return;
    const el = elOf(picked), host = isMag(picked) ? frame : scene; el.classList.add('pick'); host.append(off);
    const x = parseFloat(el.style.left), y = parseFloat(el.style.top), w = parseFloat(el.style.width), h = parseFloat(el.style.height); // 자석은 가운데, 물건은 왼쪽 위가 기준
    off.style.left = `${Math.min(97, isMag(picked) ? x + w / 2 : x + w * 0.92)}%`; off.style.top = `${Math.max(2, isMag(picked) ? y - h / 2 : y + h * 0.06)}%`;
  }
  const putAway = (id) => change(() => { if (isMag(id)) saveMagnet(id, null); else savePut(id, null, 0, now()); hooks.sound?.('tick'); });
  off.addEventListener('click', (e) => { e.stopPropagation(); if (picked) { const id = picked; picked = null; putAway(id); } });

  // ---------- 서랍 안 ----------
  const thumb = (id) => `<button type="button" data-thing="${id}" aria-label="${findItem(id).name}">${itemImg(id)}</button>`;
  function draw() {
    for (const b of box.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    box.dataset.tab = tab;
    if (tab === 'things') {
      const fresh = new Set(waiting(owns, loadRoom().put)), list = [...mine].sort((a, b) => fresh.has(b.id) - fresh.has(a.id));
      body.innerHTML = list.length ? `<div class="rt-strip">${list.map((it) => thumb(it.id)).join('')}</div>` : '<p class="rt-none">연습하면 트로피와 메달이 여기에 모여요</p>';
      for (const id of fresh) body.querySelector(`[data-thing="${id}"]`)?.classList.add('new');
    } else if (tab === 'letters') {
      const sets = LETTERS.sets(hooks.lang()), chars = LETTERS.chars(set);
      body.innerHTML = `<div class="rt-row">${sets.length > 1 ? `<div class="rt-sets" role="group" aria-label="글자 고르기">${sets.map((s) => `<button type="button" data-set="${s}" aria-pressed="${s === set}">${SET_NAMES[s]}</button>`).join('')}</div>` : ''}<div class="rt-colors" role="group" aria-label="색">${COLORS.map(([id, name]) => `<button type="button" data-color="${id}" class="${id}" aria-label="${name}" aria-pressed="${id === color}"></button>`).join('')}</div></div>
        <div class="rt-letters">${chars.map((ch, i) => `<button type="button" data-ch="${ch}" data-c="${color === 'mix' ? mixOf(i) : color}" aria-label="${ch}"><i style='${letterArt(ch, color === 'mix' ? mixOf(i) : color)}'></i></button>`).join('')}</div>`;
    } else body.innerHTML = `<div class="rt-strip">${MAGNETS.map((m) => `<button type="button" data-mag="${m.id}" aria-label="${m.name}">${itemImg(`mag-${m.id}`)}</button>`).join('')}</div>`;
    marks();
  }
  /** 방에 나와 있는 것은 흐리게, 표시와 함께 */
  function marks() {
    const there = now(), mag = loadRoom().mag;
    for (const b of body.querySelectorAll('[data-thing]')) { const on = !!there[b.dataset.thing]; b.classList.toggle('out', on); b.setAttribute('aria-pressed', String(on)); }
    for (const b of body.querySelectorAll('[data-mag]')) { const on = !!magnetAt(MAGNETS.find((m) => m.id === b.dataset.mag), mag); b.classList.toggle('out', on); b.setAttribute('aria-pressed', String(on)); }
  }
  function go(to) {
    const zoom = to !== 'things'; picked = null; off.hidden = true; tab = to; draw();
    if (zoom !== !!edit.zoom) c.glideTo(() => { edit.zoom = zoom; root.classList.toggle('zoom', zoom); }); choose(null);
  }

  // ---------- 물건 놓기 ----------
  const spot = (e) => { const r = scene.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  /** 서랍에서 눌러 꺼낼 때: 지금 보이는 곳의 빈자리 */
  function takeOut(id) {
    const a = pan.getBoundingClientRect(), r = scene.getBoundingClientRect(), mid = ((a.left + a.width / 2 - r.left) / r.width) * W, there = now(), it = findItem(id);
    const tries = it.hang ? [[313, 402], [381, 402], [450, 402], [518, 402], [255, 487], [330, 487], [405, 487], [476, 487], [1240, 455], [1320, 455]] : [[291, 203], [414, 203], [532, 203], [290, 319], [411, 319], [529, 319], [604, 518], [712, 518], [820, 518], [1040, 518], [1150, 518], [640, 840], [1120, 800], [1290, 850]];
    const free = tries.map(([x, y]) => ({ p: freeSpot(id, x, y, there), x, y })).filter(({ p, x }) => Math.abs(p.x - x) < 30), best = (free.length ? free : tries.map(([x, y]) => ({ p: freeSpot(id, x, y, there) }))).sort((m, n) => Math.abs(m.p.x - mid) - Math.abs(n.p.x - mid))[0].p;
    change(() => savePut(id, best.x, best.y, there)); choose(id); see(best); c.things[id]?.classList.add('pop'); hooks.sound?.('tick');
  }
  /** 화면 밖에 놓였으면 그쪽으로 민다 */
  function see(p) { const a = pan.getBoundingClientRect(), r = scene.getBoundingClientRect(), x = r.left + (p.x / W) * r.width, half = (p.w / W) * r.width * 0.5 + 12; if (x - half < a.left) c.roll(x - half - a.left); else if (x + half > a.right) c.roll(x + half - a.right); }
  let hold = null;
  /** 끌기 시작. from: 방에서 잡은 것이면 손가락과 물건의 어긋난 만큼 */
  function grab(id, e, from) {
    hold = { id, pointer: e.pointerId, from, go: !from, there: now(), last: e, edge: 0 }; if (from) return; // 방에서 잡은 것은 조금 움직인 뒤부터
    choose(null);
  }
  function drag(e) {
    const it = findItem(hold.id), [px, py] = spot(e), lift = it.hang ? 0 : e.pointerType === 'mouse' ? 0 : 14, x = px + (hold.from?.dx || 0), y = py + (hold.from?.dy ?? (it.hang ? -30 : 40)) - lift;
    const el = c.show(hold.id, freeSpot(hold.id, x, y, hold.there)); el.classList.add('up'); hold.at = [x, y]; hold.last = e;
    const t = box.getBoundingClientRect(); hold.away = e.clientX > t.left && e.clientX < t.right && e.clientY > t.top; box.classList.toggle('drop', hold.away); el.classList.toggle('ghost', hold.away);
    const a = pan.getBoundingClientRect(), near = e.clientX < a.left + 44 ? -1 : e.clientX > a.right - 44 ? 1 : 0; // 화면 끝에 대면 방이 따라 민다
    if (near !== hold.edge) { hold.edge = near; if (near) requestAnimationFrame(roll); }
  }
  function roll() { if (!hold?.edge) return; c.roll(hold.edge * 7); drag(hold.last); requestAnimationFrame(roll); }
  function letGo(e, cancel) {
    const h = hold; hold = null; box.classList.remove('drop'); c.things[h.id]?.classList.remove('up', 'ghost');
    if (!h.go) { choose(h.id); return; }
    if (cancel || !h.at) { c.paint(); return; }
    if (h.away) { if (h.there[h.id]) putAway(h.id); else c.paint(); choose(null); return; }
    const p = freeSpot(h.id, ...h.at, h.there); change(() => savePut(h.id, p.x, p.y, h.there)); choose(h.id); hooks.sound?.('tick');
  }
  const on = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); gone.push(() => el.removeEventListener(type, fn, opt)); }, gone = [];
  on(scene, 'pointerdown', (e) => { const el = e.target.closest('.rm-thing'); if (!el || e.button || !e.isPrimary || edit.zoom) return; const p = now()[el.dataset.thing], [x, y] = spot(e); if (p) { grab(el.dataset.thing, e, { dx: p.x - x, dy: p.y - y, cx: e.clientX, cy: e.clientY }); el.setPointerCapture(e.pointerId); } });
  on(root, 'pointermove', (e) => { if (e.pointerId !== hold?.pointer) return; if (!hold.go) { if (Math.hypot(e.clientX - hold.from.cx, e.clientY - hold.from.cy) < 7) return; hold.go = true; choose(null); } drag(e); });
  for (const n of ['pointerup', 'pointercancel']) on(root, n, (e) => { if (e.pointerId === hold?.pointer) letGo(e, n === 'pointercancel'); });
  // 고른 것을 옮길 자리를 누른다
  on(pan, 'click', (e) => { if (edit.zoom || e.target.closest('.rm-thing, .rm-off, .rm-mag')) return; if (!picked || !c.things[picked]) return; const id = picked, [x, y] = spot(e), there = now(), p = freeSpot(id, x, y + (findItem(id).hang ? -20 : 0), there); change(() => savePut(id, p.x, p.y, there)); choose(id); hooks.sound?.('tick'); });
  on(scene, 'keydown', (e) => {
    const id = e.target.dataset?.thing || e.target.dataset?.mag; if (!id) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); putAway(id); return; }
    const d = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] }[e.key]; if (!d || !e.target.dataset.thing) return;
    e.preventDefault(); const there = now(), at = there[id], p = freeSpot(id, at.x + d[0], at.y + d[1] * (findItem(id).hang ? 0.3 : 1.7), there); change(() => savePut(id, p.x, p.y, there)); choose(id);
  });

  // ---------- 자석 (room.js 의 자석이 부른다) ----------
  edit.pick = (id) => choose(id);
  edit.drop = (id, x, y) => { const was = magnetAtId(id), same = was && Math.abs(was[0] - x) < 0.0006 && Math.abs(was[1] - y) < 0.0006; if (same) choose(id); else { change(() => saveMagnet(id, x, y)); choose(id); } };
  const magnetAtId = (id) => { const m = MAGNETS.find((q) => q.id === id), { mag } = loadRoom(); return m ? magnetAt(m, mag) : mag[id]; };
  function addLetter(ch, col) {
    const { mag } = loadRoom(), all = letters(mag); if (all.length >= LETTER_MAX) { hooks.say?.('글자는 마흔 개까지 붙일 수 있어요'); return; }
    const n = Math.max(0, ...all.map((l) => l.n)) + 1, id = `l-${ch.codePointAt(0).toString(16)}-${col}-${n}`; if (!letterOf(id)) return;
    change(() => saveMagnet(id, ...nextLetterAt(mag, ch))); choose(id); c.mags[id]?.classList.add('pop'); hooks.sound?.('tick');
  }

  // ---------- 서랍의 단추 ----------
  let swipe = null; // 서랍의 물건을 방 쪽으로(위로, 서랍이 옆에 있으면 왼쪽으로) 끌면 바로 손에 들린다
  on(body, 'pointerdown', (e) => { const b = e.target.closest('[data-thing]'); if (b && !e.button && e.isPrimary) swipe = { id: b.dataset.thing, x: e.clientX, y: e.clientY, p: e.pointerId, b }; });
  on(body, 'pointermove', (e) => { if (!swipe || e.pointerId !== swipe.p) return; const beside = box.offsetLeft > 0, dy = swipe.y - e.clientY, dx = Math.abs(e.clientX - swipe.x), out = beside ? swipe.x - e.clientX : dy; if ((out > 12 && out > (beside ? Math.abs(dy) : dx)) || (e.pointerType === 'mouse' && dx > 8)) { const s = swipe; swipe = null; s.b.dataset.held = '1'; root.setPointerCapture(e.pointerId); grab(s.id, e, null); drag(e); } });
  for (const n of ['pointerup', 'pointercancel']) on(body, n, () => { swipe = null; });
  on(body, 'wheel', (e) => { const s = body.querySelector('.rt-strip'); if (s && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { s.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  on(box, 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.held) { delete d.held; return; }
    if (d.tab) go(d.tab); else if (d.set) { set = d.set; draw(); } else if (d.color) { color = d.color; draw(); } else if (d.ch) addLetter(d.ch, d.c);
    else if (d.thing) { if (now()[d.thing]) { picked = null; putAway(d.thing); } else takeOut(d.thing); }
    else if (d.mag) { const m = MAGNETS.find((q) => q.id === d.mag); if (magnetAt(m, loadRoom().mag)) { picked = null; putAway(m.id); } else { change(() => saveMagnet(m.id, m.x, m.y)); choose(m.id); hooks.sound?.('tick'); } }
    else if (b === undo) { const v = back.pop(); undo.disabled = !back.length; if (v) { setDecor(v); hooks.moved?.(); picked = null; c.paint(); marks(); choose(null); } }
    else if (b.classList.contains('rt-done')) finish();
  });

  /** 장문 넷: 방 그림에서 문만 오려 열리게 한다 */
  const doors = document.createElement('div'); doors.className = 'rm-doors'; doors.innerHTML = [[577, 146, 'l'], [722, 141, 'r'], [879, 142, 'l'], [1021, 140, 'r']].map(([x, w, side]) => `<i class="${side}" style="left:${pc(x, W)};top:${pc(539, H)};width:${pc(w, W)};height:${pc(149, H)}"><b style="background-image:url('${IMG}room.webp');background-size:${(W / w) * 100}% ${(H / 149) * 100}%;background-position:${(x / (W - w)) * 100}% ${(539 / (H - 149)) * 100}%"></b></i>`).join(''); scene.append(doors);

  function finish() {
    for (const f of gone) f(); choose(null); off.remove(); box.classList.remove('on'); doors.classList.remove('on');
    keepRest(owns); if (moved) hooks.moved?.(); const end = () => { box.remove(); doors.remove(); }; root.classList.remove('zoom'); edit.finish = null; c.leave(); if (calm()) end(); else { box.classList.add('bye'); setTimeout(end, 260); }
  }
  edit.finish = finish;
  root.append(box); edit.zoom = tab !== 'things'; root.classList.toggle('zoom', edit.zoom); draw(); c.glideTo(() => {}); requestAnimationFrame(() => { box.classList.add('on'); doors.classList.add('on'); });
}
