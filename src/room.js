// 내 방 (2026-12-24): 홈 첫 화면과 같은 분위기의 입체 방. 액자에 내 유니폼과 자석, 선반과 벽과 바닥에 받은 물건, 벽에 기록판과 달력.
// 아직 못 받은 것은 방에 보이지 않는다 (2026-12-29 운영자). 무엇을 받을 수 있는지는 진열장(room-case.js)에서만.
// 동그란 단추나 물건 자체를 누르면 창이 열린다. '꾸미기'나 장문을 누르면 서랍이 열린다 (room-edit.js). 열 때 받는다 (main.js openRoom). 방 그림과 물건 그림: img/room, 만드는 법: docs/room-art
import { FRAME, H, LETTER_H, MAGNETS, W, findItem, goals, has, layout, letters, loadRoom, magnetAt, markSeen, saveMagnet, waiting } from './room-items.js';
import { LETTERS } from './room-letters.js';
import { FLAGS, drawFlags, openFlag } from './room-flag.js';
import { SIZES } from './room-sizes.js';
import { drawJersey, loadJersey } from './jersey.js';
import { hexMini } from './course.js';

export const IMG = new URL('../img/room/', import.meta.url).href;
/** 액자 안: 황금비로 나눠 큰 유니폼(뒤, 이름과 번호)과 0.618배 유니폼(앞), 남는 자리는 자석. 그림으로 만들 때(room-card.js)도 같은 자리 */
const GOLD = 0.618, RATIO = 0.95 / 0.97, big = 302, small = big * GOLD, left = FRAME.w * GOLD;
export const CLOTH = [['back', big, (left - big * RATIO) / 2 + 2, (FRAME.h - big) / 2 + 1], ['front', small, left + (FRAME.w - left - small * RATIO) / 2 - 2, 13]].map(([side, h, x, y]) => ({ side, x, y, w: h * RATIO, h }));
export const pc = (v, all) => `${((v / all) * 100).toFixed(3)}%`;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICON = {
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.500 5 3.500 5M17 6h3c0 3-1.500 5-3.500 5M12 14v3M8.500 20h7M10 17h4"/>',
  shirt: '<path d="M8 3L3 6.500 5 11l2-1v11h10V10l2 1 2-4.500L16 3c-1 2-2.300 3-4 3S9 5 8 3z"/>',
  chart: '<path d="M12 3l8.500 6.200L17.200 19H6.800L3.500 9.200zM12 8l4 3-1.500 4.500h-5L8 11z"/>',
  week: '<rect x="3.500" y="5" width="17" height="15" rx="2"/><path d="M3.500 10h17M8 3v4M16 3v4M8 15l2.500 2.500L16 13"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  deco: '<path d="M4 4.500h16v15H4zM4 12h16M10 8.300h4M10 15.800h4"/>',
};
const DOTS = [['cup', '진열장', 205, 250], ['shirt', '유니폼', 968, 488], ['deco', '꾸미기', 990, 646], ['chart', '내 기록', 1424, 180], ['week', '이번 주', 1398, 350], ['play', '연습 시작', 835, 812]];

/** 모양(play/room.css)을 다 받은 뒤에 보여 준다 */
export const styled = () => (styled.p ||= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../play/room.css', import.meta.url).href; l.onload = l.onerror = () => ok(); document.head.append(l); }));
export const itemImg = (id) => `<img src="${IMG}${id}.webp" alt="" decoding="async">`;

/** 이 물건을 받았나: 지금 기록으로 받았거나, 전에 받아 적어 둔 것 */
export const ownsNow = (f, got = loadRoom().got) => (id) => id in got || has(findItem(id), f);
/** 글자 자석 하나의 그림 (한 장에서 그 칸만) */
export const letterArt = (ch, color) => { const a = LETTERS.art(ch, color); return `background-image:url("${IMG}${a.file}");background-size:${a.cols * 100}% ${a.rows * 100}%;background-position:${(a.col / (a.cols - 1)) * 100}% ${(a.row / (a.rows - 1)) * 100}%`; };

/**
 * root 에 방을 그린다. hooks: { moved(): 자석을 옮겼다, facts(): 지금 기록, day(날짜): 그 언어의 날짜 글, week(): [{ letter, stamp }], open: { shirt, chart, week, play, cup, item(id) }, sound(이름) }
 * 다시 부르면 새 기록으로 다시 칠한다
 */
export async function mountRoom(root, hooks) {
  await styled();
  if (!root.querySelector('.rm-scene')) build(root, hooks);
  root.room.done(); root.room.paint();
}

function build(root, hooks) {
  root.innerHTML = `<div class="rm-pan"><div class="rm-scene"><img class="rm-bg" src="${IMG}room.webp" alt="" width="${W}" height="${H}"></div></div>`;
  const pan = root.querySelector('.rm-pan'), scene = root.querySelector('.rm-scene'), things = {}, dots = {}; let edit = null; // edit: 꾸미는 중 (room-edit.js)
  const button = (cls, label, css, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.style.cssText = css; b.innerHTML = html; b.addEventListener('click', fn); scene.append(b); return b; };
  // 장문: 왼쪽은 물건, 오른쪽은 글자 자석
  for (const [name, x, tab] of [['트로피와 메달 꺼내기', 560, 'things'], ['글자 자석 꺼내기', 872, 'letters']]) button('rm-cabinet', name, `left:${pc(x, W)};top:${pc(536, H)};width:${pc(304, W)};height:${pc(156, H)}`, '', () => decorate(tab));
  /** 물건 하나를 그 자리에 (room-items.js place). 없으면 만든다 */
  const show = (id, p) => {
    const it = findItem(id), el = (things[id] ||= (() => { const b = button('rm-thing', it.name, '', itemImg(id), () => { if (!edit) hooks.open.item(id); }); b.dataset.thing = id; b.addEventListener('animationend', () => b.classList.remove('pop')); return b; })()); // 다시 칠해도 나타나는 중인 것은 끊지 않는다
    el.style.cssText = `left:${pc(p.left, W)};top:${pc(p.top, H)};width:${pc(p.w, W)};height:${pc(p.h, H)};z-index:${it.hang ? 4 : p.y > 700 ? Math.round(p.y) : p.y > 500 ? 3 : 1}`;
    el.classList.toggle('low', !it.hang && p.y > 500); el.classList.toggle('nail', p.nail); return el;
  };
  // 액자: 유니폼 두 벌과 자석
  const frame = document.createElement('div'); frame.className = 'rm-frame'; frame.style.cssText = `left:${pc(FRAME.x, W)};top:${pc(FRAME.y, H)};width:${pc(FRAME.w, W)};height:${pc(FRAME.h, H)}`; scene.append(frame);
  const uni = document.createElement('button'); uni.type = 'button'; uni.className = 'rm-uni'; uni.setAttribute('aria-label', '내 유니폼'); uni.addEventListener('click', () => hooks.open.shirt()); frame.append(uni);
  const cloth = CLOTH.map(({ side, x, y, w, h }) => { const c = document.createElement('canvas'); c.width = Math.round(w * 2); c.height = Math.round(h * 2); c.style.cssText = `left:${pc(x, FRAME.w)};top:${pc(y, FRAME.h)};width:${pc(w, FRAME.w)};height:${pc(h, FRAME.h)}`; uni.append(c); return [side, c]; });
  const mags = {}; // 붙어 있는 자석: 이름 -> 단추
  function paintMagnets() {
    const mag = loadRoom().mag, on = new Map([...MAGNETS.map((m) => [m.id, magnetAt(m, mag)]).filter(([, at]) => at), ...letters(mag).map((l) => [l.id, l.at])]);
    for (const id of Object.keys(mags)) if (!on.has(id)) { mags[id].remove(); delete mags[id]; }
    for (const [id, at] of on) { (mags[id] ||= magnet(id, frame, { hooks, done: (x, y) => (edit?.drop ? edit.drop(id, x, y) : (saveMagnet(id, x, y), hooks.moved?.())), hold: () => edit?.pick?.(id) })).move(...at); }
  }
  // 깃발 두 개: 누르면 적는다
  const cloths = document.createElement('canvas'), FX = 1456, FY = 60, FW = 208, FH = 268; let unit = 1, draft = null; /* unit: 방 그림 1px 의 화면 크기, draft: 깃발에 적는 중인 글 */ cloths.className = 'rm-cloths'; cloths.setAttribute('aria-hidden', 'true'); cloths.style.cssText = `left:${pc(FX, W)};top:${pc(FY, H)};width:${pc(FW, W)};height:${pc(FH, H)}`; scene.append(cloths);
  const paintFlags = () => { const g = cloths.getContext('2d'), k = Math.max(1, Math.min(6, unit * (devicePixelRatio || 1))); cloths.width = Math.round(FW * k); cloths.height = Math.round(FH * k); g.setTransform(k, 0, 0, k, -FX * k, -FY * k); drawFlags(g, draft || loadRoom().flag, k, true); }; // 화면의 점에 꼭 맞게 그려야 글자가 거칠지 않다
  for (const f of FLAGS) { const y = f.right[0], w = f.x1 - f.x0, h = f.left[1] - y; button('rm-flag', '깃발에 적기', `left:${pc(f.x0, W)};top:${pc(y, H)};width:${pc(w, W)};height:${pc(h, H)};clip-path:polygon(0 ${pc(f.left[0] - y, h)},100% 0,100% ${pc(f.right[1] - y, h)},0 100%)`, '', () => scribble(f.id)); }
  // 기록판과 달력
  const board = button('rm-board', '내 기록', `left:${pc(1172, W)};top:${pc(142, H)};width:${pc(208, W)};height:${pc(143, H)}`, '', () => hooks.open.chart());
  const cal = button('rm-cal', '이번 주', `left:${pc(1183, W)};top:${pc(331, H)};width:${pc(174, W)};height:${pc(115, H)}`, '', () => hooks.open.week());
  for (const [icon, name, x, y] of DOTS) dots[icon] = button(`rm-dot ${icon}`, name, `left:${pc(x, W)};top:${pc(y, H)}`, `<i><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}</svg></i><b>${name}</b>`, () => (icon === 'deco' ? decorate() : hooks.open[icon]()));
  // 가장 가까운 다음 목표 하나: 누르면 그 물건을 크게
  const next = document.createElement('button'); next.type = 'button'; next.className = 'rm-next'; next.addEventListener('click', () => hooks.open.item(next.dataset.item)); root.append(next);

  // 세로 화면: 옆으로 밀어 본다. 브라우저 스크롤에 맡기지 않고 그림을 직접 옮긴다. 아이폰은 주소창이 접히고 펴질 때 그림 너비만 바꾸고 민 자리는 그대로 둬서, 그림이 끝난 뒤의 빈 벽이 화면 반을 채웠다 (2026-12-24)
  let at = 0, far = 0, run = 0, near = 0; // 민 거리, 밀 수 있는 끝, 움직이는 중, 액자 앞에 다가섰을 때 옮긴 거리 (자석 꾸미기)
  const put = (x) => { at = Math.max(0, Math.min(far, x)); scene.style.transform = near ? `translate3d(${-near}px, 0, 0)` : far ? `translate3d(${-at}px, 0, 0)` : ''; for (const [b, way] of sides) b.hidden = far < 5 || (way < 0 ? at < 6 : at > far - 6); };
  /** ms 동안 where(0~1) 자리로 옮긴다. 손이 닿으면 멈춘다 */
  const slide = (ms, where) => { cancelAnimationFrame(run); const t0 = performance.now(); (function step(t) { const p = Math.min(1, Math.max(0, (t - t0) / ms)); put(where(p)); if (p < 1 && pan.isConnected) run = requestAnimationFrame(step); })(t0); };
  const ease = (p) => p * p * (3 - 2 * p), go = (to) => { const from = at; if (calm()) put(to); else slide(420, (p) => from + (Math.max(0, Math.min(far, to)) - from) * ease(p)); };
  // 옆으로 더 있다는 화살표 두 개 (끝에 닿으면 숨는다). 고르기 창의 ‹ › 와 같은 모양
  const sides = [['왼쪽 보기', -1, 'M15 5l-7 7 7 7'], ['오른쪽 보기', 1, 'M9 5l7 7-7 7']].map(([name, way, d]) => { const b = document.createElement('button'); b.type = 'button'; b.className = `rm-side ${way < 0 ? 'l' : 'r'}`; b.setAttribute('aria-label', name); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; b.addEventListener('click', () => go(at + way * pan.clientWidth * 0.8)); root.append(b); return [b, way]; });
  let hold = null, slid = false, glide = 0; // 누른 손가락, 밀었는지 (밀었으면 놓을 때 단추를 누른 것으로 치지 않는다), 미끄러지는 동안
  pan.addEventListener('pointerdown', (e) => {
    cancelAnimationFrame(run); slid = e.timeStamp < glide; glide = 0; // 미끄러지는 그림에 손을 대면 멈추기만 한다
    if (far && !e.button && e.isPrimary && !e.target.closest('.rm-mag') && !(edit && e.target.closest('.rm-thing'))) hold = { id: e.pointerId, x: e.clientX, t: e.timeStamp, v: 0 };
  });
  pan.addEventListener('pointermove', (e) => {
    if (e.pointerId !== hold?.id) return; const d = hold.x - e.clientX, dt = e.timeStamp - hold.t;
    if (slid) { put(at + d); if (dt > 0) hold.v += (d / dt - hold.v) * 0.6; } else if (Math.abs(d) < 8) return;
    slid = true; hold.x = e.clientX; hold.t = e.timeStamp; if (!pan.hasPointerCapture(e.pointerId)) pan.setPointerCapture(e.pointerId);
  });
  for (const n of ['pointerup', 'pointercancel']) pan.addEventListener(n, (e) => { // 휙 밀면 조금 더 미끄러진다
    if (e.pointerId !== hold?.id) return; const { v, t } = hold, from = at; hold = null;
    if (slid && e.timeStamp - t < 90 && Math.abs(v) > 0.05) { glide = e.timeStamp + 600; slide(1300, (p) => from + v * 260 * (1 - Math.exp(-5 * p))); }
  });
  pan.addEventListener('click', (e) => { if (slid && e.detail) { e.preventDefault(); e.stopPropagation(); } slid = false; }, true);
  pan.addEventListener('wheel', (e) => { if (!far || e.ctrlKey) return; e.preventDefault(); cancelAnimationFrame(run); put(at + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 24 : 1)); }, { passive: false });
  // 자판이나 화면 읽기로 안 보이는 곳에 가면 그쪽을 보여 준다. 브라우저가 칸을 스스로 민 만큼도 여기로 옮겨 적는다
  scene.addEventListener('focusin', (e) => { if (!far || !e.target.matches(':focus-visible')) return; const r = e.target.getBoundingClientRect(), p = pan.getBoundingClientRect(); if (r.left < p.left + 12) put(at + r.left - p.left - 12); else if (r.right > p.right - 12) put(at + r.right - p.right + 12); });
  pan.addEventListener('scroll', () => { const d = pan.scrollLeft; if (d || pan.scrollTop) { pan.scrollLeft = pan.scrollTop = 0; put(at + d); } });

  let turn = 0;
  async function paintJersey() {
    const mine = loadJersey(), me = ++turn; uni.classList.toggle('none', !mine);
    dots.shirt.classList.toggle('now', !mine); dots.shirt.querySelector('b').textContent = mine ? '유니폼' : '유니폼 만들기'; // 처음 온 날의 첫 할 일
    for (const [side, c] of cloth) { if (me !== turn) return; await drawJersey(c, mine || {}, { wall: false, side }).catch(() => {}); } // 그리는 사이에 사람이 바뀌면 그만
  }
  function paint() {
    const f = hooks.facts(), r = loadRoom(), owns = ownsNow(f, r.got), there = layout(owns, r.put); let n = 0;
    for (const id of Object.keys(things)) if (!there[id]) { things[id].remove(); delete things[id]; }
    for (const [id, p] of Object.entries(there)) {
      const el = show(id, p);
      if (!r.seen[id] && !edit) { if (!n) aim = p.x; el.style.animationDelay = `${300 + Math.min(n++, 6) * 130}ms`; el.classList.add('pop'); }
    }
    if (n) hooks.sound?.('got');
    markSeen();
    const wait = waiting(owns, r.put).length, goal = goals(f, (it) => owns(it.id))[0]; // 꾸민 방에 새로 온 것은 서랍에서 기다린다
    dots.deco.classList.toggle('new', wait > 0); dots.deco.querySelector('b').textContent = wait ? `새 물건 ${wait}개` : '꾸미기';
    next.hidden = !goal; if (goal) { next.dataset.item = goal.it.id; next.setAttribute('aria-label', `다음 목표: ${goal.it.name}`); next.innerHTML = `${itemImg(goal.it.id)}<span><b>${goal.it.name}</b><i class="rm-bar"><i style="width:${Math.max(4, (goal.n / goal.goal) * 100)}%"></i></i><small>${goal.n.toLocaleString(hooks.lang())} / ${goal.goal.toLocaleString(hooks.lang())}</small></span>`; next.classList.toggle('one', goal.goal === 1); if (goal.goal === 1) next.querySelector('span').innerHTML = `<b>${goal.it.name}</b><small>${goal.it.how}</small>`; }
    board.innerHTML = `${hexMini(f.res)}<span><small>지금까지 터치</small><b${f.touches > 99999 ? ' class="long"' : ''}>${f.touches.toLocaleString(hooks.lang())}</b><em>★ ${f.stars}</em></span>`;
    cal.innerHTML = `<b>이번 주</b><ol>${hooks.week().map((d) => `<li${d.stamp ? ' class="on"' : ''}><small>${d.letter}</small><i></i></li>`).join('')}</ol>`;
    paintMagnets();
    paintJersey(); fit();
  }
  /** 칸에 맞추기: 가로로 넓으면 꽉 채우고(위아래를 조금 자른다), 세로면 액자가 다 보일 만큼 키우고 옆으로 밀어 본다 (남는 높이는 위에: 천장과 같은 색) */
  let old = null, aim = null; // 앞서 맞춘 칸 너비와 그림 너비, 새로 온 물건이 있는 곳
  function fit() {
    const w = pan.clientWidth, h = pan.clientHeight; if (!w || !h) return;
    if (edit?.zoom) { // 자석을 꾸밀 때는 액자 앞으로, 깃발에 적을 때는 깃발 앞으로 다가선다
      const flag = edit.zoom === 'flag', bar = flag && w < 560 ? 76 : 6, u = flag ? Math.max(w / W, Math.min(w / 250, (h - bar) / 270, 1.9)) : Math.min(w / 540, h / 372, 2), cx = flag ? 1560 : FRAME.x + FRAME.w / 2, cy = flag ? 195 - bar / 2 / u : FRAME.y + FRAME.h / 2; far = 0; near = Math.min(cx * u - w / 2, W * u - w); old = null;
      scene.style.width = `${W * u}px`; scene.style.height = `${H * u}px`; scene.style.marginTop = `${Math.min(0, h / 2 - cy * u)}px`; scene.style.setProperty('--u', `${u}px`); unit = u; paintFlags(); root.classList.remove('pan'); for (const [b] of sides) b.hidden = true; put(0); return;
    }
    near = 0;
    const wide = w / h >= W / H, sh = wide ? (edit ? h : (w * H) / W) : Math.min(h, w * 1.86), sw = (sh * W) / H; // 꾸밀 때는 넓은 화면에서도 방이 다 보이게
    scene.style.width = `${sw}px`; scene.style.height = `${sh}px`; const u = sw / W, top = wide ? Math.min(0, (h - sh) * 0.3) : h - sh;
    scene.style.marginTop = `${top}px`; scene.style.setProperty('--u', `${u}px`); unit = u; paintFlags();
    dots.play.style.top = pc(Math.min(812, (h - top - 74) / u), H); dots.deco.style.top = pc(Math.min(646, (h - top - 62) / u), H); // 눕힌 휴대폰처럼 아래가 잘려도 연습 시작은 보이게
    const mid = old && old.sw > old.w + 4 ? (at + old.w / 2) / old.sw : 0.52; // 보던 곳을 그대로 가운데에 (처음과 눕혔다 세웠을 때는 액자)
    far = sw > w + 4 ? sw - w : 0; old = { w, sw }; root.classList.toggle('pan', far > 0); root.classList.toggle('low', h < 492); for (const [b] of sides) b.style.top = `${top + Math.min(812 * u, h - top - 74)}px`; // 연습 시작(812)과 나란히
    if (edit && sw < w) { near = (sw - w) / 2; put(0); aim = null; return; }
    put(mid * sw - w / 2); if (!edit && far && (aim !== null || !look.done)) look(aim); aim = null;
  }
  /** 옆으로 더 있다는 것을 알게, 처음에 선반 쪽에서 가운데로 한 번 둘러본다. 새로 온 물건이 있으면 (휴대폰에서는 화면 밖일 수 있어) 그 물건을 먼저 보고 온다. 손이 닿으면 멈춘다 */
  function look(x) {
    const spot = () => (x === null ? old.sw * 0.09 : Math.max(0, Math.min(far, (x / W) * old.sw - old.w / 2))), wait = x === null ? 500 : 1500, all = wait + 1700;
    if (calm()) { if (x !== null) put(spot()); return; }
    look.done = true; slide(all, (p) => { const from = spot(); return from + (old.sw * 0.52 - old.w / 2 - from) * ease(Math.max(0, (p * all - wait) / 1700)); });
  }
  new ResizeObserver(fit).observe(pan);
  /** 한 자리에서 다른 자리로 다가서거나 물러선다: 앞의 크기와 자리에서 부드럽게 */
  function glideTo(change) {
    const a = scene.getBoundingClientRect(); change(); fit(); if (calm() || !scene.animate) return;
    const b = scene.getBoundingClientRect(), k = a.width / b.width, base = scene.style.transform || 'none'; if (Math.abs(k - 1) < 0.01 && Math.abs(a.left - b.left) < 2) return;
    scene.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) ${base === 'none' ? '' : base} scale(${k})` }, { transformOrigin: '0 0', transform: base }], { duration: 360, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  }
  /** 서랍을 연다: tab = things(트로피와 메달) | letters(글자 자석) | pictures(그림 자석). 정하지 않으면 받은 것이 있을 때 물건부터 */
  async function decorate(tab) {
    if (edit) return; cancelAnimationFrame(run); const { openTray } = await import('./room-edit.js'); if (edit) return;
    edit = {}; root.classList.add('editing');
    openTray({ root, pan, scene, frame, things, mags, hooks, edit, show, glideTo, paint, roll: (d) => put(at + d), tab: tab || (Object.keys(loadRoom().got).length ? 'things' : 'letters'), leave: () => { glideTo(() => { edit = null; root.classList.remove('editing'); }); paint(); } });
    hooks.track?.('room_decorate', { from: tab || 'button' });
  }
  /** 깃발에 적기 */
  function scribble(id) {
    if (edit) return; cancelAnimationFrame(run); edit = { zoom: 'flag' }; glideTo(() => root.classList.add('editing', 'zoom'));
    edit.finish = openFlag({ root, id, hooks, paint: (f) => { draft = f; paintFlags(); }, leave: () => { draft = null; glideTo(() => { edit = null; root.classList.remove('editing', 'zoom'); }); paint(); } });
  }
  root.room = { paint, paintJersey, view: () => ({ at, far }), decorate, done: () => edit?.finish?.() };
}

/** 자석: 손가락으로 옮기고, 놓은 자리를 기억한다. 화살표 자판으로도 옮긴다. move: 적어 둔 자리로 (다른 아이디로 들어왔거나 되돌렸을 때) */
function magnet(id, frame, { hooks, done, hold: held }) {
  const m = MAGNETS.find((q) => q.id === id), l = m ? null : letters({ [id]: [0.5, 0.5] })[0], el = document.createElement('button'), s = m ? SIZES[`mag-${id}`] : null;
  const h = m ? m.h : LETTER_H, w = (h * FRAME.h * (m ? s.w / s.h : LETTERS.cell[0] / LETTERS.cell[1])) / FRAME.w; let x = 0, y = 0, hold = null;
  el.type = 'button'; el.className = `rm-mag${l ? ' let' : ''}`; el.dataset.mag = id; el.setAttribute('aria-label', m ? m.name : l.ch); el.style.cssText = `width:${(w * 100).toFixed(2)}%;height:${(h * 100).toFixed(2)}%;--r:${m ? m.r : ((l.n * 37) % 9) - 4}deg;${l ? letterArt(l.ch, l.color) : ''}`; if (m) el.innerHTML = itemImg(`mag-${id}`); frame.append(el);
  const put = () => { el.style.left = `${(x * 100).toFixed(2)}%`; el.style.top = `${(y * 100).toFixed(2)}%`; }, clamp = (v) => Math.max(0.03, Math.min(0.97, v)), drop = () => { el.classList.remove('up'); hooks.sound?.('tick'); done(x, y); };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; hold = { id: e.pointerId, px: e.clientX, py: e.clientY, x, y }; el.setPointerCapture(e.pointerId); el.classList.add('up'); el.style.zIndex = ++magnet.top; held?.(); }); // 만진 것이 맨 위로 (자리를 옮겨 붙이면 손에서 놓친다)
  el.addEventListener('pointermove', (e) => { if (!hold || e.pointerId !== hold.id) return; const r = frame.getBoundingClientRect(); x = clamp(hold.x + (e.clientX - hold.px) / r.width); y = clamp(hold.y + (e.clientY - hold.py) / r.height); put(); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (hold) { hold = null; drop(); } });
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); x = clamp(x + d[0] * 0.02); y = clamp(y + d[1] * 0.03); put(); drop(); });
  el.move = (a, b) => { if (!hold) { x = a; y = b; put(); } }; return el;
}

magnet.top = 1;
