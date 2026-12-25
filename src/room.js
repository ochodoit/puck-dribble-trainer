// 내 방 (2026-12-24): 홈 첫 화면과 같은 분위기의 입체 방. 액자에 내 유니폼, 선반과 고리와 장식장에 받은 물건, 벽에 기록판과 달력.
// 동그란 단추 다섯 개나 물건 자체를 누르면 창이 열린다. 열 때 받는다 (main.js openRoom). 방 그림과 물건 그림: img/room, 만드는 법: docs/room-art
import { ITEMS, MAGNETS, has, loadRoom, markSeen, saveMagnet, magnetAt } from './room-items.js';
import { SIZES } from './room-sizes.js';
import { drawJersey, loadJersey } from './jersey.js';
import { hexMini } from './course.js';

const W = 1672, H = 941, IMG = new URL('../img/room/', import.meta.url).href;
/** 액자 안쪽 (방 그림에서의 자리). 황금비로 나눠 큰 유니폼(뒤, 이름과 번호)과 0.618배 유니폼(앞), 남는 자리는 자석 */
const FRAME = { x: 622, y: 133, w: 495, h: 325 }, GOLD = 0.618;
const pc = (v, all) => `${((v / all) * 100).toFixed(3)}%`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICON = {
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.500 5 3.500 5M17 6h3c0 3-1.500 5-3.500 5M12 14v3M8.500 20h7M10 17h4"/>',
  shirt: '<path d="M8 3L3 6.500 5 11l2-1v11h10V10l2 1 2-4.500L16 3c-1 2-2.300 3-4 3S9 5 8 3z"/>',
  chart: '<path d="M12 3l8.500 6.200L17.200 19H6.800L3.500 9.200zM12 8l4 3-1.500 4.500h-5L8 11z"/>',
  week: '<rect x="3.500" y="5" width="17" height="15" rx="2"/><path d="M3.500 10h17M8 3v4M16 3v4M8 15l2.500 2.500L16 13"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
};
const DOTS = [['cup', '트로피', 205, 250], ['shirt', '유니폼', 968, 488], ['chart', '내 기록', 1424, 180], ['week', '이번 주', 1398, 350], ['play', '연습 시작', 835, 812]];

/** 모양(play/room.css)을 다 받은 뒤에 보여 준다 */
const styled = () => (styled.p ||= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../play/room.css', import.meta.url).href; l.onload = l.onerror = () => ok(); document.head.append(l); }));
const itemImg = (id) => `<img src="${IMG}${id}.webp" alt="" decoding="async">`;

/**
 * root 에 방을 그린다. hooks: { moved(): 자석을 옮겼다, facts(): 지금 기록, day(날짜): 그 언어의 날짜 글, week(): [{ letter, stamp }], open: { shirt, chart, week, play, cup, item(id) }, sound(이름) }
 * 다시 부르면 새 기록으로 다시 칠한다
 */
export async function mountRoom(root, hooks) {
  await styled();
  if (!root.querySelector('.rm-scene')) build(root, hooks);
  root.room.paint();
}

function build(root, hooks) {
  root.innerHTML = `<div class="rm-pan"><div class="rm-scene"><img class="rm-bg" src="${IMG}room.webp" alt="" width="${W}" height="${H}"></div></div>`;
  const sum = root.parentElement.querySelector('.rm-sum'), pan = root.querySelector('.rm-pan'), scene = root.querySelector('.rm-scene'), things = {}, dots = {};
  const button = (cls, label, css, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.style.cssText = css; b.innerHTML = html; b.addEventListener('click', fn); scene.append(b); return b; };
  // 받은 물건
  for (const it of ITEMS) {
    const s = SIZES[it.id], w = s.w * it.k, h = s.h * it.k;
    things[it.id] = button(`rm-thing${it.low ? ' low' : ''}`, it.name, `left:${pc(it.x - s.cx * w, W)};top:${pc(it.hang ? it.y : it.y - (1 - s.ground) * h, H)};width:${pc(w, W)};height:${pc(h, H)}`, itemImg(it.id), () => hooks.open.item(it.id));
    things[it.id].addEventListener('animationend', () => things[it.id].classList.remove('pop')); // 다시 칠해도 나타나는 중인 것은 끊지 않는다
  }
  // 액자: 유니폼 두 벌과 자석
  const frame = document.createElement('div'); frame.className = 'rm-frame'; frame.style.cssText = `left:${pc(FRAME.x, W)};top:${pc(FRAME.y, H)};width:${pc(FRAME.w, W)};height:${pc(FRAME.h, H)}`; scene.append(frame);
  const uni = document.createElement('button'); uni.type = 'button'; uni.className = 'rm-uni'; uni.setAttribute('aria-label', '내 유니폼'); uni.addEventListener('click', () => hooks.open.shirt()); frame.append(uni);
  const RATIO = 0.95 / 0.97, big = 302, small = big * GOLD, left = FRAME.w * GOLD, cloth = [['back', big, (left - big * RATIO) / 2 + 2, (FRAME.h - big) / 2 + 1], ['front', small, left + (FRAME.w - left - small * RATIO) / 2 - 2, 13]].map(([side, h, x, y]) => {
    const c = document.createElement('canvas'), w = h * RATIO; c.width = Math.round(w * 2); c.height = Math.round(h * 2); c.style.cssText = `left:${pc(x, FRAME.w)};top:${pc(y, FRAME.h)};width:${pc(w, FRAME.w)};height:${pc(h, FRAME.h)}`; uni.append(c); return [side, c];
  });
  const stick = []; // 자석을 이 사람이 둔 자리로
  for (const m of MAGNETS) {
    const s = SIZES[`mag-${m.id}`], b = document.createElement('button'), h = m.h, w = (m.h * FRAME.h * (s.w / s.h)) / FRAME.w;
    b.type = 'button'; b.className = 'rm-mag'; b.setAttribute('aria-label', m.name); b.style.cssText = `width:${(w * 100).toFixed(2)}%;height:${(h * 100).toFixed(2)}%;--r:${m.r}deg`; b.innerHTML = itemImg(`mag-${m.id}`);
    frame.append(b); stick.push(magnet(b, m, frame, hooks));
  }
  // 기록판과 달력
  const board = button('rm-board', '내 기록', `left:${pc(1172, W)};top:${pc(142, H)};width:${pc(208, W)};height:${pc(143, H)}`, '', () => hooks.open.chart());
  const cal = button('rm-cal', '이번 주', `left:${pc(1183, W)};top:${pc(331, H)};width:${pc(174, W)};height:${pc(115, H)}`, '', () => hooks.open.week());
  for (const [icon, name, x, y] of DOTS) dots[icon] = button(`rm-dot ${icon}`, name, `left:${pc(x, W)};top:${pc(y, H)}`, `<i><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}</svg></i><b>${name}</b>`, () => hooks.open[icon]());

  // 세로 화면: 옆으로 밀어 본다. 브라우저 스크롤에 맡기지 않고 그림을 직접 옮긴다. 아이폰은 주소창이 접히고 펴질 때 그림 너비만 바꾸고 민 자리는 그대로 둬서, 그림이 끝난 뒤의 빈 벽이 화면 반을 채웠다 (2026-12-24)
  let at = 0, far = 0, run = 0; // 민 거리, 밀 수 있는 끝, 움직이는 중
  const put = (x) => { at = Math.max(0, Math.min(far, x)); scene.style.transform = far ? `translate3d(${-at}px, 0, 0)` : ''; for (const [b, way] of sides) b.hidden = far < 5 || (way < 0 ? at < 6 : at > far - 6); };
  /** ms 동안 where(0~1) 자리로 옮긴다. 손이 닿으면 멈춘다 */
  const slide = (ms, where) => { cancelAnimationFrame(run); const t0 = performance.now(); (function step(t) { const p = Math.min(1, Math.max(0, (t - t0) / ms)); put(where(p)); if (p < 1 && pan.isConnected) run = requestAnimationFrame(step); })(t0); };
  const ease = (p) => p * p * (3 - 2 * p), go = (to) => { const from = at; if (calm()) put(to); else slide(420, (p) => from + (Math.max(0, Math.min(far, to)) - from) * ease(p)); };
  // 옆으로 더 있다는 화살표 두 개 (끝에 닿으면 숨는다). 고르기 창의 ‹ › 와 같은 모양
  const sides = [['왼쪽 보기', -1, 'M15 5l-7 7 7 7'], ['오른쪽 보기', 1, 'M9 5l7 7-7 7']].map(([name, way, d]) => { const b = document.createElement('button'); b.type = 'button'; b.className = `rm-side ${way < 0 ? 'l' : 'r'}`; b.setAttribute('aria-label', name); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; b.addEventListener('click', () => go(at + way * pan.clientWidth * 0.8)); root.append(b); return [b, way]; });
  let hold = null, slid = false, glide = 0; // 누른 손가락, 밀었는지 (밀었으면 놓을 때 단추를 누른 것으로 치지 않는다), 미끄러지는 동안
  pan.addEventListener('pointerdown', (e) => {
    cancelAnimationFrame(run); slid = e.timeStamp < glide; glide = 0; // 미끄러지는 그림에 손을 대면 멈추기만 한다
    if (far && !e.button && e.isPrimary && !e.target.closest('.rm-mag')) hold = { id: e.pointerId, x: e.clientX, t: e.timeStamp, v: 0 };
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
    const f = hooks.facts(), seen = loadRoom().seen; let n = 0, got = 0;
    for (const it of ITEMS) {
      const el = things[it.id], on = has(it, f), fresh = on && !seen[it.id]; if (on) got++;
      el.classList.toggle('none', !on);
      if (fresh) { if (!n) aim = it.x; el.style.animationDelay = `${300 + n++ * 130}ms`; el.classList.add('pop'); }
    }
    if (n) hooks.sound?.('got');
    markSeen();
    board.innerHTML = `${hexMini(f.res)}<span><small>지금까지 터치</small><b>${f.touches.toLocaleString(hooks.lang())}</b><em>★ ${f.stars}</em></span>`;
    cal.innerHTML = `<b>이번 주</b><ol>${hooks.week().map((d) => `<li${d.stamp ? ' class="on"' : ''}><small>${d.letter}</small><i></i></li>`).join('')}</ol>`;
    sum.querySelector('em').textContent = `${got} / ${ITEMS.length}`; sum.querySelector('i').style.width = `${(got / ITEMS.length) * 100}%`;
    for (const f of stick) f();
    paintJersey(); fit();
  }
  /** 칸에 맞추기: 가로로 넓으면 꽉 채우고(위아래를 조금 자른다), 세로면 액자가 다 보일 만큼 키우고 옆으로 밀어 본다 (남는 높이는 위에: 천장과 같은 색) */
  let old = null, aim = null; // 앞서 맞춘 칸 너비와 그림 너비, 새로 온 물건이 있는 곳
  function fit() {
    const w = pan.clientWidth, h = pan.clientHeight; if (!w || !h) return;
    const wide = w / h >= W / H, sh = wide ? (w * H) / W : Math.min(h, w * 1.86), sw = (sh * W) / H;
    scene.style.width = `${sw}px`; scene.style.height = `${sh}px`; const u = sw / W, top = wide ? Math.min(0, (h - sh) * 0.3) : h - sh;
    scene.style.marginTop = `${top}px`; scene.style.setProperty('--u', `${u}px`);
    dots.play.style.top = pc(Math.min(812, (h - top - 74) / u), H); // 눕힌 휴대폰처럼 아래가 잘려도 연습 시작은 보이게
    const mid = old && old.sw > old.w + 4 ? (at + old.w / 2) / old.sw : 0.52; // 보던 곳을 그대로 가운데에 (처음과 눕혔다 세웠을 때는 액자)
    far = sw > w + 4 ? sw - w : 0; old = { w, sw }; root.classList.toggle('pan', far > 0); root.classList.toggle('low', h < 466); for (const [b] of sides) b.style.top = `${top + (488 * u + Math.min(812 * u, h - top - 74)) / 2 + 10}px`; // 유니폼 단추(488) 이름표와 연습 시작(812) 사이
    put(mid * sw - w / 2); if (far && (aim !== null || !look.done)) look(aim); aim = null;
  }
  /** 옆으로 더 있다는 것을 알게, 처음에 선반 쪽에서 가운데로 한 번 둘러본다. 새로 온 물건이 있으면 (휴대폰에서는 화면 밖일 수 있어) 그 물건을 먼저 보고 온다. 손이 닿으면 멈춘다 */
  function look(x) {
    const spot = () => (x === null ? old.sw * 0.09 : Math.max(0, Math.min(far, (x / W) * old.sw - old.w / 2))), wait = x === null ? 500 : 1500, all = wait + 1700;
    if (calm()) { if (x !== null) put(spot()); return; }
    look.done = true; slide(all, (p) => { const from = spot(); return from + (old.sw * 0.52 - old.w / 2 - from) * ease(Math.max(0, (p * all - wait) / 1700)); });
  }
  new ResizeObserver(fit).observe(pan);
  root.room = { paint, paintJersey, view: () => ({ at, far }) };
}

/** 자석: 손가락으로 옮기고, 놓은 자리를 기억한다. 화살표 자판으로도 옮긴다. 반환: 적어 둔 자리로 되돌리기 (다른 아이디로 들어왔을 때) */
function magnet(el, m, frame, hooks) {
  let x, y, hold = null;
  const put = () => { el.style.left = `${(x * 100).toFixed(2)}%`; el.style.top = `${(y * 100).toFixed(2)}%`; }, clamp = (v) => Math.max(0.03, Math.min(0.97, v)), back = () => { if (!hold) { [x, y] = magnetAt(m, loadRoom().mag); put(); } };
  const drop = () => { saveMagnet(m.id, x, y); el.classList.remove('up'); hooks.sound?.('tick'); hooks.moved?.(); };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; hold = { id: e.pointerId, px: e.clientX, py: e.clientY, x, y, moved: false }; el.setPointerCapture(e.pointerId); el.classList.add('up'); el.style.zIndex = ++magnet.top; }); // 만진 것이 맨 위로 (자리를 옮겨 붙이면 손에서 놓친다)
  el.addEventListener('pointermove', (e) => { if (!hold || e.pointerId !== hold.id) return; const r = frame.getBoundingClientRect(); x = clamp(hold.x + (e.clientX - hold.px) / r.width); y = clamp(hold.y + (e.clientY - hold.py) / r.height); put(); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (hold) { hold = null; drop(); } });
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); x = clamp(x + d[0] * 0.02); y = clamp(y + d[1] * 0.03); put(); drop(); });
  back(); return back;
}

magnet.top = 1;

/** 트로피와 메달 창. id 를 주면 그 물건 하나를 크게 */
export async function openWins(body, hooks, id = null) {
  await styled();
  body.wins?.(); body.wins = null;
  const f = hooks.facts(), { got } = loadRoom(), day = (it) => (got[it.id] ? hooks.day(got[it.id]) : '');
  const left = (it) => { if (!it.of) return ''; const [n, goal] = it.of(f); return `${Math.min(n, goal).toLocaleString(hooks.lang())} / ${goal.toLocaleString(hooks.lang())}`; };
  if (!id) {
    body.innerHTML = `<div class="rm-wins">${ITEMS.map((it) => `<button type="button" data-item="${it.id}"${has(it, f) ? '' : ' class="none"'}>${itemImg(it.id)}<b>${it.name}</b><small>${has(it, f) ? day(it) : it.how}</small></button>`).join('')}</div>`;
    body.querySelector('.rm-wins').addEventListener('click', (e) => { const b = e.target.closest('[data-item]'); if (b) openWins(body, hooks, b.dataset.item); });
    return;
  }
  const it = ITEMS.find((x) => x.id === id), on = has(it, f), n = it.of && !on ? it.of(f) : null;
  body.innerHTML = `<div class="rm-show${on ? '' : ' none'}"><div class="rm-stage">${itemImg(id)}${on ? '<small>손가락으로 돌려 보세요</small>' : ''}</div><div><h3>${it.name}</h3><p>${it.how}</p>${on ? (day(it) ? `<p class="rm-day">${day(it)}에 받았어요</p>` : '') : n ? `<span class="rm-bar"><i style="width:${Math.max(3, Math.min(100, (n[0] / n[1]) * 100))}%"></i></span><p class="rm-day">${left(it)}</p>` : ''}<button type="button" class="btn btn-ghost rm-all">모두 보기</button></div></div>`;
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
