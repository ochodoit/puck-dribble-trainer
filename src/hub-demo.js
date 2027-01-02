// 게임 소개 페이지(/games/): 카메라 없이 체험하기 (tools/try-box.mjs). 진짜 게임 코드(game.js·render.js·tracker.js)를 그대로 쓰고,
// 카메라 대신 마우스·손가락(또는 화살표 키)이 퍽이다 — 게임 화면의 ‘카메라 없이 체험’(mouse-input.js)과 같은 방식.
//  - 화면 아래 단추로 게임을 고른다 (아래 게임 카드의 '카메라 없이 체험하기'로도)
//  - 기다리는 동안: 자동으로 퍽을 움직여 고른 게임을 보여 준다 (게임마다 목표를 따라감)
//  - 시작 단추·화면을 누르면: 내 마우스·손가락으로 한 판 (짧게: 20~45초) -> 끝나면 점수, 이 게임 1위, ‘1위 탈환하러 가기’, ‘다음 게임’
//  - 화면 바로 아래 줄: 고른 게임의 진짜 1위 기록 (1분 판, 나이와 난이도 상관없이: topFor = src/week-top.js readGameTop)과
//    ‘1위 탈환하러 가기’ = 그 판의 도전 링크 ?ch=게임.60.난이도.점수 (게임 화면이 ‘도전장이 왔어요! ○점을 넘겨 보세요’). 기록이 없으면 ‘첫 1위 차지하러 가기’
//  - 휴대폰: 기다릴 때는 화면 위로 쓸어도 페이지가 내려가고(손가락은 가만히 톡 눌러야 시작), 하는 동안만 화면이 손가락을 잡는다 (touch-action)
//  - 소리 없음 · 화면 밖이거나 탭이 숨으면 멈춤 · 동작 줄이기 설정이면 자동 움직임 없이 한 장면만 (직접 하기는 그대로)
//  - 통계 (공식 주소에서만, 개인정보 없이 · src/analytics.js): 내가 하는 판만 센다 — demo_play(시작) · demo_end(점수) · demo_pick(게임 고르기: tabs 단추 | card 게임 카드 | next 끝난 화면의 다음 게임)
import { Game, modeKind } from './game.js';
import { FIELD_MARGIN } from './arcade.js';
import { Renderer, dodgeField, FLOOR_FLIP_MODES } from './render.js';
import { Tracker } from './tracker.js';
import { pointerToUV, mouseVisionResult } from './mouse-input.js';
import { F } from './theme.js';
import { tr } from './i18n.js';
import { track } from './analytics.js';
import { V1_NAME } from './v1-names.js';

const PW = 320;                                               // 가짜 영상 처리 크기 (가로). 세로는 화면 비율대로
const DEMO_SEC = { arcade: 30, obstacle: 30, wide: 15, quick: 15, shuttle: 20, tempo: 20, signal: 25, choice: 20, figure8v: 30, shape: 30, widths: 8, n2w: 20, gauntlet: 30, collect: 30 }; // 시간제 게임의 미리 해 보기 시간 (와이드·퀵 핸즈 = 3훈련 × 15초)
const DEMO_DURATION = { figure8: 30, reaction: 20 };          // 정해진 시간 게임은 짧게
const COURSE = [{ n: 1, x: 0.22, y: 0.3 }, { n: 2, x: 0.78, y: 0.3 }, { n: 3, x: 0.78, y: 0.72 }, { n: 4, x: 0.22, y: 0.72 }]; // 자유 연습 코스 (경기장 비율)
const FREE_CYCLES = 3;
const KEY_STEP = 0.035;                                       // 화살표 키 한 번에 움직이는 거리 (바닥 폭 비율)
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const PREROLL_S = 2.6;
// 새 게임 화면 (play/v1, 2026-12-19): 자유 연습을 뺀 게임은 체험 상자도 게임과 같은 화면을 띄운다 (?demo=1: 멈춘 첫 화면과 ‘체험하기’ 단추, 누르면 마우스로 해 봄. 2026-12-21)

// 칼럼 안 맛보기 (root.dataset.taste, 2026-12-17): 게임 하나(data-mode), 짧게(data-sec), 1위 줄과 게임 고르기 없이.
// 글 읽기를 방해하지 않게 자동 움직임은 data-calm 초 뒤에 멈춘다. 끝난 화면의 단추는 tools/build-hub.mjs tasteBox
/** 돌려주는 show(게임 id): 그 게임을 보여 준다 (홈의 게임 카드가 쓴다, src/home-tv.js).
 *  still: 저절로 움직이지 않고 첫 장면에서 멈춰 ‘체험하기’를 기다린다 (홈, 2026-12-21 운영자) */
export function initDemo(root, { topFor, onEnd, still = false, rest = null } = {}) {
  const canvas = root.querySelector('canvas[data-try-canvas]');
  if (!canvas?.getContext) return;
  const $ = (s) => root.querySelector(s);
  const hud = $('[data-try-hud]'), startBtn = $('[data-try-start]'), end = $('[data-try-end]');
  const modeBtns = [...root.querySelectorAll('[data-mode]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 캔버스 글꼴: 첫 화면에 이미 받은 글꼴로 (게임 화면의 Fraunces·Poppins 는 여기서 받지 않는다)
  const css = getComputedStyle(document.documentElement);
  const hd = css.getPropertyValue('--hd').trim();
  if (hd) { F.display = hd; F.sans = `system-ui, -apple-system, "Segoe UI", ${hd}`; }

  const game = new Game(null);
  const tracker = new Tracker();
  const renderer = new Renderer(canvas);
  renderer.topInset = 0; renderer.wash = 1; renderer.puckAlpha = 1; renderer.drillLabel = false; renderer.noHints = true; // 위 칩(시간, 안내, 점수)이 대신 알린다
  Object.assign(game.arcade, { noHints: true, wash: 1, puckAlpha: 1, idleAutoStart: false, flipY: true });
  game.course = { points: COURSE.map((p) => ({ ...p })), reach: 0.04, cycles: FREE_CYCLES };
  // 앞뒤 방향은 게임 화면의 기본값과 같게 (와이드만 그대로, 나머지는 위아래 반대) — 마우스 좌표는 pointerToUV 가 되돌려 맞춘다
  game.onModeChange = () => { game.arcade.flipY = true; game.plane.flip = game.mode.id !== 'wide'; };

  let modeId = modeBtns.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.mode || root.dataset.mode || 'arcade';
  const tasteSec = Number(root.dataset.sec) || 0, calm = Number(root.dataset.calm) || 0;
  let state = 'attract';       // attract(자동) | play(내가) | end(점수 화면)
  let switching = false;       // 게임을 바꾸며 멈출 때는 끝난 화면을 띄우지 않는다
  let client = null;           // 마지막 포인터 자리 (화면 px)
  let cur = { u: 0.5, v: 0.5 };   // 지금 퍽 자리 (바닥 비율)
  let spring = { u: 0.5, v: 0.5, vu: 0, vv: 0 }; // 자동 움직임의 퍽 자리와 속도 (용수철처럼 따라감)
  let dribble = 0, arcPick = 0.5, arcHold = 0, reactFor = null, reactAt = 0; // 드리블 세기 · 아케이드에서 골라 둔 칸 · 반응 타겟 출발 시각
  let t = 0, last = 0, raf = 0, onScreen = true, restartAt = 0, hudAt = 0, PH = 200;
  let input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'; // 마지막으로 시작한 방법 (통계: mouse | touch | key)
  let pickFrom = 'tabs';  // 게임을 어디서 골랐나 (통계: tabs 화면 아래 단추 | card 게임 카드 | next 끝난 화면의 ‘다음 게임’)

  // ---- 1위 탈환 줄: 고른 게임의 진짜 1위 (topFor) ----
  const bar = $('[data-try-top]'), vs = $('[data-try-vs]'), nextBtn = $('[data-try-next]');
  const goLinks = [$('[data-try-go]')].filter(Boolean);
  const order = modeBtns.filter((b) => !b.hidden).map((b) => b.dataset.mode); // ‘다음 게임’ 차례 (보이는 6가지)
  const nameOf = (id) => modeBtns.find((b) => b.dataset.mode === id)?.dataset.name || '';
  const nextOf = (id) => order[(order.indexOf(id) + 1) % order.length];
  const pts = (n) => `${Number(n).toLocaleString()}${/^[a-z]/i.test(root.dataset.pts) ? ' ' : ''}${root.dataset.pts}`; // 187점, 187 pts, 187点
  let topId = null, topTok = 0, top = { state: 'loading', rec: null }; // state: loading | top | none(기록 없음) | fail(못 읽음) | free(자유 연습)
  const levelOf = (rec) => (rec && rec.level !== 'normal' ? JSON.parse(bar?.dataset.levels || '{}')[rec.level] || '' : '');

  /** 지금 top 을 줄과 끝난 화면의 단추에 그린다. 단추 = 그 판의 도전 링크 (1위 점수가 있으면 점수까지) */
  function paintTop(id) {
    const has = top.state === 'top', rec = top.rec, dare = has && !(bar && 'plain' in bar.dataset); // plain: 도전 링크 대신 보통 난이도
    const href = id === 'free' ? root.dataset.play : `${root.dataset.play}?ch=${id}.60.${dare ? rec.level : 'normal'}${dare ? `.${rec.score}` : ''}`;
    const d = bar?.dataset || {};
    const text = has ? d.go : top.state === 'none' ? d.first : d.real || '';
    for (const a of goLinks) { a.href = href; const s = a.querySelector('[data-go-text]'); if (s && text) s.textContent = text; }
    if (!bar) return;
    bar.dataset.state = top.state;
    $('[data-top-rank]').textContent = top.state === 'fail' || top.state === 'free' ? d.note : d.rank.replace('{0}', nameOf(id));
    const lv = $('[data-top-lv]'), lvText = has ? levelOf(rec) : '';
    lv.textContent = lvText; lv.hidden = !lvText;
    $('[data-top-score]').textContent = has ? rec.score.toLocaleString() : '';
    $('[data-top-unit]').hidden = !has;
    $('[data-top-name]').textContent = has ? [rec.who, rec.team].filter(Boolean).join(', ') : top.state === 'none' ? d.none : top.state === 'loading' ? d.loading : '';
  }
  async function loadTop(id) {
    const tok = ++topTok;
    if (id === 'free' || !topFor) { top = { state: id === 'free' ? 'free' : 'fail', rec: null }; paintTop(id); return; }
    top = { state: 'loading', rec: null }; paintTop(id);
    try {
      const rec = await topFor(id);
      if (tok !== topTok) return;
      top = rec === undefined ? { state: 'fail', rec: null } : rec ? { state: 'top', rec } : { state: 'none', rec: null };
    } catch {
      if (tok !== topTok) return;
      top = { state: 'fail', rec: null };
    }
    paintTop(id);
  }
  /** 게임이 바뀔 때만 읽는다. 처음 한 번은 첫 화면이 다 그려진 뒤에 (Firebase 를 받느라 첫 화면이 늦어지지 않게) */
  function showTop(id) {
    if (id === topId) return;
    const first = topId === null;
    topId = id;
    if (!first) { loadTop(id); return; }
    top = { state: 'loading', rec: null }; paintTop(id);
    (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(() => { if (topId === id) loadTop(id); }, { timeout: 2000 });
  }

  function layout() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.resize(r.width, r.height);
    PH = Math.round(PW * (r.height / r.width));
    game.arcade.aspect = r.height / r.width;
    const f = dodgeField(canvas.width, canvas.height, 0);
    game.plane = { A: f.h / f.w, flip: game.mode.id !== 'wide' };
  }

  /** 마우스와 같이: 튀지 않는 측정이라 매 프레임 새로 잡은 것처럼 넣는다 (game 화면 stepMouse 와 같음) */
  function feed(m, now) {
    if (tracker.pos) {
      const dt = tracker.lastTime ? Math.max(1e-3, Math.min(0.1, (now - tracker.lastTime) / 1000)) : 1 / 60;
      tracker.vel = { x: (m.u - tracker.pos.x) / dt, y: (m.v - tracker.pos.y) / dt };
      tracker.pos = { x: m.u - tracker.vel.x * dt, y: m.v - tracker.vel.y * dt };
    }
    tracker.update({ u: m.u, v: m.v }, now);
  }

  const pointerCtx = () => ({
    view: canvas, canvas, game, topInset: 0, floorMap: null, PW, PH,
    puckFlip: renderer.view === 'floor' && FLOOR_FLIP_MODES.has(game.mode.id) && game.plane.flip,
    modeOpen: false, resultOpen: false,
  });

  /** 게임 시작 (as: 'attract' 자동 | 'play' 내가) */
  // 새 화면 체험: 캔버스 위에 같은 크기로 겹친다. 화면에 보일 때만 불러온다 (홈 첫 화면이 무거워지지 않게)
  let v1f = null, v1want = '', v1go = false; // v1go: 화면이 뜨기 전에 이미 눌렀다 (src/early.js). 준비되면 바로 시작한다
  function v1Show(id) {
    const name = window.__puckNoV1 || tasteSec ? '' : V1_NAME[id]; // 시험(test/run.mjs)과 칼럼 맛보기(가벼운 예전 판)는 예전 판 화면으로
    root.classList.toggle('is-v1', !!name);
    if (!name) { if (v1f) v1f.hidden = true; v1want = ''; return false; }
    if (!v1f) {
      v1f = document.createElement('iframe');
      v1f.className = 'try-v1'; v1f.title = nameOf(id) || 'game'; v1f.loading = 'lazy';
      canvas.parentElement.appendChild(v1f);
      addEventListener('message', (e) => { // 새 화면 안에서 누르고 끝낸 판도 센다
        if (e.origin !== location.origin || e.source !== v1f.contentWindow) return;
        if (e.data?.v1 === 'ready' && v1go) { v1go = false; v1f.contentWindow.v1?.begin?.(); }
        if (e.data?.v1 === 'play') track('demo_play', { mode: modeId, input }); else if (e.data?.v1 === 'end') track('demo_end', { mode: modeId, score: e.data.score });
      });
    }
    v1f.hidden = false; v1want = `/play/v1/${name}/?demo=1&hl=${document.documentElement.lang || 'ko'}`; // hl: 체험하기 단추 글자
    v1Load();
    return true;
  }
  async function v1Load() {
    await rest?.(); // 홈: 스크롤이 멈춘 뒤에
    if (v1f && v1want && onScreen && v1f.getAttribute('src') !== v1want) v1f.setAttribute('src', v1want);
  }

  function begin(id, as) {
    if (v1Show(id)) { // 새 화면: 시작, 점수, 끝난 화면은 그 화면 안에서
      if (game.running) { switching = true; game.stop('manual'); switching = false; }
      modeId = id; showTop(id); state = 'v1';
      root.classList.remove('is-playing', 'is-ended');
      end.hidden = true; startBtn.hidden = true; hud.hidden = true;
      v1go = as === 'play'; // 판 수는 그 화면이 보내는 'play' 소식으로 센다
      return;
    }
    switching = true;
    if (game.running) game.stop('manual');
    switching = false;
    modeId = id;
    showTop(id);
    game.playSeconds = tasteSec || DEMO_SEC[id] || 60;
    game.setMode(id);
    if (DEMO_DURATION[id]) { game.mode = { ...game.mode, duration: tasteSec || DEMO_DURATION[id] }; game.resetState(); }
    layout();
    state = as;
    root.classList.toggle('is-playing', as === 'play');
    root.classList.remove('is-ended');
    if (as === 'play') track('demo_play', { mode: id, input });
    end.hidden = true;
    startBtn.hidden = as === 'play';
    hud.hidden = as !== 'play';
    tracker.reset();
    spring = { u: 0.5, v: 0.5, vu: 0, vv: 0 }; dribble = 0; arcPick = 0.5; arcHold = 0; reactFor = null;
    cur = { u: 0.5, v: 0.5 };
    // 자동 움직임은 PREROLL_S 초 앞에서 시작한 것처럼 미리 돌려 둔다: 첫 장면이 빈 판이 아니라 빨간 퍽·코인이 있는 장면 (동작 줄이기의 한 장면도)
    const pre = as === 'attract' && !still ? PREROLL_S : 0, step = 1 / 30;
    let now = performance.now() - pre * 1000;
    feed(cur, now - 16); feed(cur, now);
    game.start(tracker, { handsFree: true }); // 가운데 원 3초 대기 없이 바로
    t = 0;
    for (let s = 0; s < pre && game.running; s += step) { now += step * 1000; t += step; cur = steer(step); feed(cur, now); game.update(step, tracker, now); }
    wake();
  }

  game.onEnd = () => {
    if (switching) return;
    if (state === 'attract') { restartAt = performance.now() + 1400; return; }
    state = 'end';
    root.classList.remove('is-playing');
    hud.hidden = true;
    const laps = game.mode.id === 'free';
    const n = laps ? game.stats.laps || 0 : game.shownScore;
    const fin = $('[data-try-final]');
    fin.textContent = String(n);
    const unit = document.createElement('small'); unit.textContent = laps ? root.dataset.laps : root.dataset.pts;
    fin.append(unit);
    // 0점(퍽을 거의 안 움직임): 큰 0 대신 어떻게 움직이는지 한 줄 + ‘다시 하기’를 앞에 (try.css .is-zero)
    const zero = n === 0;
    track('demo_end', { mode: game.mode.id, score: n });
    end.classList.toggle('is-zero', zero);
    $('[data-try-zero]').hidden = !zero;
    // 이 게임의 진짜 1위 (카메라로 1분) 한 줄과 ‘다음 게임: ○○’ (6가지를 차례로 맛보게). 1위 탈환은 바로 아래 줄의 노란 단추
    const has = top.state === 'top' && topId === game.mode.id;
    if (vs) {
      vs.hidden = !has;
      if (has) { const lv = levelOf(top.rec); vs.textContent = `${bar.dataset.rank.replace('{0}', nameOf(topId))} ${pts(top.rec.score)}${lv ? ` (${lv})` : ''}`; }
    }
    if (nextBtn) { nextBtn.hidden = order.length < 2; nextBtn.textContent = `${bar?.dataset.next || ''}: ${nameOf(nextOf(game.mode.id))} →`; }
    end.hidden = false;
    onEnd?.(game.mode.id, n);
    root.classList.add('is-ended'); // 아래 ‘1위 탈환하러 가기’ 단추가 한 번 빛난다 (try.css)
  };

  /**
   * 자동 움직임 (사람이 하는 것처럼): 게임마다 지금 목표를 정하고, 퍽은 용수철처럼 부드럽게 따라간다 (출발·멈춤이 매끄럽게).
   *  - 아케이드: 앞으로 떨어질 퍽을 미리 보고 안전한 칸을 골라 두고(자주 바꾸지 않음), 그 자리에서 좌우로 툭툭 드리블 (터치 = 점수)
   *  - 반응 타겟: 타겟이 나오고 0.25초 뒤에 출발 · 퀵 핸즈: 박스 가운데에서 빠르게 좌우로
   */
  function steer(dt) {
    const g = game, A = g.plane.A, id = modeKind(g.mode.id);
    const uv = (x, y) => ({ u: x, v: g.plane.flip ? 1 - y / A : y / A });
    let tg = null, k = 22, max = 1.2, wiggle = 0, hz = 0;
    if (id === 'arcade') {
      const a = g.arcade, M = FIELD_MARGIN, toU = (x) => clamp01((x - M) / (1 - 2 * M));
      const ay = a.avatar ? a.avatar.y : a.zoneTop + a.zoneH / 2, here = M + spring.u * (1 - 2 * M);
      const coin = a.pickups.filter((p) => p.y < ay && ay - p.y < 0.6).sort((p, q) => q.y - p.y)[0];
      let best = here, bestS = -Infinity;
      for (let x = M + 0.06; x <= 1 - M - 0.06; x += 0.03) {
        let sc = -Math.abs(x - here) * 0.9 - Math.abs(x - 0.5) * 0.3;     // 가까운 칸·가운데 쪽을 좋아함 (자꾸 바꾸지 않게)
        if (coin) sc -= Math.abs(coin.x - x) * 1.4;
        for (const o of a.obstacles) {
          const dy = ay - o.y, gap = Math.abs(o.x - x) - o.r - 0.03;
          if (dy > -0.04 && dy < 0.5 && gap < 0.07) sc -= (0.07 - gap) * 40 * (1.3 - dy / 0.5);
        }
        if (sc > bestS) { bestS = sc; best = x; }
      }
      arcPick = Math.abs(best - arcPick) > 0.05 || t > arcHold ? (arcHold = t + 0.45, best) : arcPick;
      tg = { u: toU(arcPick), v: 0.5 + 0.08 * Math.sin(t * 0.5) };
      k = 30; max = 1.5; wiggle = 0.045; hz = 2.2;
    } else if (g.mode.id === 'collect') {
      const c = g.targets.slice().sort((p, q) => Math.hypot(p.x - spring.u, uv(p.x, p.y).v - spring.v) - Math.hypot(q.x - spring.u, uv(q.x, q.y).v - spring.v))[0];
      if (c) tg = uv(c.x, c.y); k = 12; max = 0.7;
    } else if (id === 'obstacle') {
      tg = { u: 0.5 + 0.28 * Math.cos(t * 0.7), v: 0.5 + 0.24 * Math.sin(t * 1.05) }; k = 10;
    } else if (id === 'figure8') {
      const w = g.waypoints[g.wpIndex]; if (w) tg = uv(w.x, w.y); k = 16; max = 0.8;
      // 장애물 숲: 가는 길의 콘을 옆으로 비켜 간다
      if (tg && g.mode.id === 'gauntlet') for (const c of g.cones) { const q = uv(c.x, c.y), dx = spring.u - q.u, d = Math.hypot(dx, spring.v - q.v); if (d < 0.2) tg = { u: clamp01(tg.u + (dx < 0 ? -1 : 1) * (0.2 - d) * 2.4), v: tg.v }; }
    } else if (id === 'reaction') {
      const w = g.targets.find((q) => !q.decoy);
      if (w && w !== reactFor) { reactFor = w; reactAt = t + 0.25; }
      if (w && t >= reactAt) tg = uv(w.x, w.y);
      k = 34; max = 1.5;
    } else if (id === 'free') {
      const p = g.course.points[g.courseIdx % g.course.points.length]; if (p) tg = uv(p.x, p.y * A); k = 16; max = 0.9;
    } else if (id === 'wide') {
      const z = g.zones.find((zz) => zz.active) || g.zones.find((zz) => zz.hold); if (z) tg = uv(z.x, z.y); k = 26; max = 1.6;
    } else if (id === 'quick') {
      const z = g.zones[0]; if (z) { tg = uv(z.x, z.y); wiggle = z.w * 0.26; hz = 3; } k = 20;
    }
    if (tg) {
      const c = 2 * Math.sqrt(k); // 임계 감쇠: 넘치지 않고 매끄럽게 멈춤
      spring.vu += (k * (tg.u - spring.u) - c * spring.vu) * dt;
      spring.vv += (k * (tg.v - spring.v) - c * spring.vv) * dt;
      const sp = Math.hypot(spring.vu, spring.vv);
      if (sp > max) { spring.vu *= max / sp; spring.vv *= max / sp; }
      spring.u = clamp01(spring.u + spring.vu * dt); spring.v = clamp01(spring.v + spring.vv * dt);
    }
    // 드리블: 목표 자리에 거의 왔을 때만 좌우로 (이동 중에는 흔들지 않음). 진폭은 부드럽게 커지고 작아진다
    const near = tg ? Math.hypot(tg.u - spring.u, tg.v - spring.v) < 0.06 : false;
    dribble += ((near && wiggle ? 1 : 0) - dribble) * Math.min(1, dt * 4);
    return { u: clamp01(spring.u + Math.sin(t * Math.PI * 2 * (hz || 1)) * wiggle * dribble), v: spring.v };
  }

  function updateHud(now) {
    if (hud.hidden || now - hudAt < 120) return;
    hudAt = now;
    const time = $('[data-try-time]'), say = $('[data-try-say]'), score = $('[data-try-score]');
    if (game.limit > 0) { const s = Math.ceil(game.timeLeft); time.textContent = `0:${String(Math.min(59, s)).padStart(2, '0')}`; }
    else time.textContent = `${game.stats.laps || 0}/${FREE_CYCLES} ${root.dataset.laps}`;
    say.textContent = game.instruction ? tr(game.instruction) : '';
    score.textContent = `${game.mode.id === 'free' ? game.stats.reached || 0 : game.shownScore} ${game.mode.id === 'free' ? '' : root.dataset.pts}`.trim();
  }

  function frame(now) {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now; t += dt;
    if (state === 'v1') return; // 새 화면이 맡음
    if (state === 'attract' && !still) cur = steer(dt);
    else if (state === 'play' && client) cur = pointerToUV(client.x, client.y, pointerCtx());
    if (state !== 'end') feed(cur, now);
    if (!(still && state === 'attract')) game.update(dt, tracker, now);
    renderer.draw({ vision: mouseVisionResult(PW, PH, cur), puck: tracker, game, procSize: { PW, PH }, now });
    updateHud(now);
    if (state === 'attract' && !game.running && now > restartAt) begin(modeId, 'attract');
    if (state === 'end' && !game.effects.length) return; // 점수 화면: 남은 효과가 끝나면 멈춘다
    if (reduce && state === 'attract') return;           // 동작 줄이기: 자동 움직임 없이 한 장면
    if (still && state === 'attract') return;            // 홈: 멈춘 첫 장면, ‘체험하기’를 기다림
    if (calm && state === 'attract' && t > calm) return; // 칼럼 안: 잠깐만 움직이고 멈춘다
    wake();
  }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---- 조작 ----
  const play = (how) => { if (how) input = how; client = null; begin(modeId, 'play'); canvas.focus({ preventScroll: true }); };
  // 단추를 누른 방법: 키보드(Enter·스페이스)면 detail 0, 마우스·손가락은 pointerType (없는 브라우저는 지난 값 그대로)
  const how = (e) => (e.pointerType === 'mouse' ? 'mouse' : e.pointerType ? 'touch' : e.detail === 0 ? 'key' : '');
  startBtn.addEventListener('click', (e) => play(how(e)));
  $('[data-try-again]').addEventListener('click', (e) => play(how(e)));
  // 손가락: 기다리는 동안에는 가만히 톡 눌렀다 뗄 때만 시작한다 (화면 위로 쓸어 페이지를 내리다가 게임이 시작되지 않게 — 쓸면 브라우저가
  // pointercancel 을 보낸다). 하는 동안에는 처음 댄 손가락 하나만 따라간다 (두 번째 손가락은 무시). 마우스는 누르면 바로 시작
  let tap = null, finger = null;
  canvas.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType !== 'mouse';
    if (state !== 'play' && touch) { tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; return; }
    if (touch && finger !== null && finger !== e.pointerId) return;
    if (state !== 'play') { input = 'mouse'; begin(modeId, 'play'); }
    client = { x: e.clientX, y: e.clientY };
    if (touch) { finger = e.pointerId; canvas.setPointerCapture?.(e.pointerId); } // 손가락이 화면 밖으로 나가도 계속
  });
  canvas.addEventListener('pointerup', (e) => {
    if (finger === e.pointerId) finger = null;
    if (!tap || tap.id !== e.pointerId) return;
    const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12 && performance.now() - tap.t < 700;
    tap = null;
    if (still && state !== 'play') { input = 'touch'; begin(modeId, 'play'); client = { x: e.clientX, y: e.clientY }; canvas.focus({ preventScroll: true }); }
  });
  // 쓸어서 스크롤이 됐거나(pointercancel) 붙잡기가 풀리면: 누르던 것을 잊는다 (다음 톡·끌기는 처음처럼)
  const drop = (e) => { if (tap?.id === e.pointerId) tap = null; if (finger === e.pointerId) finger = null; };
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('lostpointercapture', drop);
  addEventListener('blur', () => { tap = null; finger = null; });
  addEventListener('pointermove', (e) => { if (state === 'play' && (e.pointerType === 'mouse' || canvas.hasPointerCapture?.(e.pointerId))) client = { x: e.clientX, y: e.clientY }; }, { passive: true });
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { if (state !== 'play') { e.preventDefault(); play('key'); } return; }
    if (!k || state !== 'play') return;
    e.preventDefault();
    // 화살표: 화면에서 보이는 방향대로 (위아래가 뒤집힌 게임은 v 를 반대로)
    const flipV = game.mode.id === 'arcade' ? game.arcade.flipY : game.mode.id !== 'wide' && game.plane.flip;
    client = null;
    cur = { u: clamp01(cur.u + k[0] * KEY_STEP), v: clamp01(cur.v + k[1] * KEY_STEP * (flipV ? -1 : 1)) };
  });
  // 게임 고르기: 하는 중이면 바로 그 게임으로 한 판, 아니면 자동으로 보여 주기
  function pick(b, as) {
    modeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const what = $('[data-try-what]'); if (what) what.textContent = b.dataset.what;
    track('demo_pick', { mode: b.dataset.mode, from: pickFrom });
    begin(b.dataset.mode, as);
  }
  for (const b of modeBtns) b.addEventListener('click', () => pick(b, state === 'play' ? 'play' : 'attract'));
  // 끝난 화면의 ‘다음 게임: ○○’: 다음 게임으로 바로 한 판 (내 마우스·손가락으로)
  nextBtn?.addEventListener('click', (e) => {
    const b = modeBtns.find((x) => x.dataset.mode === nextOf(modeId));
    if (!b) return;
    const h = how(e);
    if (h) input = h;
    client = null;
    pickFrom = 'next'; pick(b, 'play'); pickFrom = 'tabs';
    canvas.focus({ preventScroll: true });
  });
  // 아래 게임 카드의 '카메라 없이 체험하기' (data-try-mode): 이 화면을 그 게임으로 바꾸고 화면까지 올라온다
  document.addEventListener('click', (e) => {
    const card = e.target.closest?.('[data-try-mode]');
    const b = card && modeBtns.find((x) => x.dataset.mode === card.dataset.tryMode);
    if (!b) return;
    e.preventDefault();
    pickFrom = 'card'; b.click(); pickFrom = 'tabs';
    root.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    canvas.focus({ preventScroll: true });
  });

  // 화면 크기가 바뀌면 경기장 비율도 (휴대폰 회전 등)
  new ResizeObserver(() => { layout(); wake(); }).observe(canvas);
  // 첫 화면이 안 보이면 멈춤
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) { v1Load(); wake(); } }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  begin(modeId, 'attract');
  return { show: (id) => { if (id !== modeId || state !== 'attract') begin(id, 'attract'); } };
}
