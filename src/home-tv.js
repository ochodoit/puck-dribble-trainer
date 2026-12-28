// 홈 게임 구역의 TV (2026-12-28 다시 짬): 정지 그림과 ‘체험하기’ 단추는 처음부터 보이고, 진짜 게임(play/v1/<게임>/?demo=1)은 그 뒤에서 미리 켜 둔다.
// 전에는 게임이 다 켜진 뒤에야 그림과 단추가 나와서 휴대폰에서 5초쯤 하얀 화면과 검은 화면만 보였다 (운영자: 창이 늦게 켜진다).
//  - 가까워지면: 파일만 미리 받는다 (화면을 멈추게 하지 않는 일만)
//  - 스크롤과 카드 넘기기가 멈추면: 게임을 그림 뒤에 켜 두고 쉬게 한다
//  - 누르면: 켜져 있으면 바로, 아직이면 단추 안에서 고리가 돌다가 저절로 시작한다
//  - 자유 연습만 예전 판(src/hub-demo.js, .try)이라 누를 때 받는다
import { track } from './analytics.js';
import { V1_NAME } from './v1-names.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => performance.now();
let tv = null, btn = null, frame = null, old = null;
let want = '', up = '', ready = false, pressed = false; // 지금 고른 게임, 뒤에 켜 둔(켜는 중인) 게임, 다 켜졌나, 누르고 기다리는 중인가
let inView = false, turn = 0, busyAt = -1e3, input = 'touch'; // busyAt: 마지막으로 스크롤하거나 카드를 넘긴 때, input: 무엇으로 눌렀나 (통계)
addEventListener('scroll', () => { busyAt = now(); }, { passive: true });

const urlOf = (id) => `/play/v1/${V1_NAME[id]}/?demo=1&hl=${document.documentElement.lang || 'ko'}`;
const game = () => { try { return frame?.contentWindow?.v1 || null; } catch { return null; } };

/** 게임의 파일을 먼저 받아 둔다 (그 쪽의 미리 받기 목록 = tools/v1-preload.mjs). 데이터 아끼기를 켠 사람은 누를 때만 */
const got = new Set();
async function warm(id) {
  if (!V1_NAME[id] || got.has(id) || navigator.connection?.saveData) return;
  got.add(id);
  const take = (u) => fetch(u, { priority: 'low' });
  try {
    const at = new URL(urlOf(id), location.href), html = await (await take(at)).text();
    for (const [, h] of html.matchAll(/<link rel="(?:modulepreload|preload|stylesheet)"[^>]*? href="(\.[^"]+)"/g)) { const u = new URL(h, at).href; if (!got.has(u)) { got.add(u); take(u).catch(() => {}); } }
  } catch { /* 켤 때 받는다 */ }
}

/** 고른 게임을 그림 뒤에 켠다. asap: 눌러서 기다리는 중이라 바로. 아니면 스크롤과 카드가 0.45초 멈춘 뒤에 (켜는 순간 화면이 잠깐 멈추므로) */
async function prepare(asap = false) {
  const my = ++turn, id = want;
  if (!V1_NAME[id] || up === id) return;
  while (!asap && my === turn && now() - busyAt < 450) await sleep(120);
  if (my !== turn || (!asap && !inView)) return;
  // 게임마다 새 창으로: 주소만 바꾸면 '뒤로'를 눌렀을 때 앞 게임으로 돌아간다
  const f = document.createElement('iframe'); f.className = 'try-v1'; f.title = btn.textContent; f.inert = true; f.src = urlOf(id);
  frame?.remove(); ready = false; up = id; frame = f; tv.append(f);
}

/** 그림 뒤에 있거나 화면 밖이면 게임을 쉬게 한다 */
function rest() { const g = game(); if (g) g.paused = g.covered = !(inView && tv.classList.contains('playing')); }

function begin() {
  const g = game(); if (!g?.begin) return;
  pressed = false; frame.inert = false;
  tv.classList.remove('wait', 'done'); tv.classList.add('playing');
  rest(); g.begin();
}
/** 하던 판을 치우고 정지 그림과 단추로 */
function stop() {
  pressed = false;
  if (old && tv.classList.contains('live')) old.show('free');
  tv.classList.remove('playing', 'wait', 'done', 'live', 'is-playing', 'is-ended');
  if (frame) frame.inert = true;
  rest();
}

addEventListener('message', (e) => {
  if (e.origin !== location.origin || !frame || e.source !== frame.contentWindow) return;
  const what = e.data?.v1;
  if (what === 'ready') { ready = true; rest(); if (pressed) begin(); }
  if (what === 'play') { tv.classList.remove('done'); track('demo_play', { mode: up, input }); } // '한 번 더'도 한 판
  if (what === 'end') { tv.classList.add('done'); track('demo_end', { mode: up, score: e.data.score }); }
});

/** 자유 연습: 예전 판을 받아 그 안의 시작 단추를 누른다 */
async function playOld() {
  tv.classList.add('wait');
  try {
    if (!old) {
      const { initDemo } = await import('./hub-demo.js'), b = document.createElement('button');
      b.type = 'button'; b.dataset.mode = 'free'; b.dataset.name = 'free'; b.setAttribute('aria-pressed', 'true'); tv.querySelector('[data-try-modes]').append(b);
      if (want !== 'free') return;
      tv.classList.add('live'); // 캔버스가 보여야 크기를 잰다
      old = initDemo(tv, { still: true });
    }
    if (want !== 'free') return;
    tv.classList.add('live'); tv.querySelector('[data-try-start]').click();
  } catch { /* 못 받으면 정지 그림 그대로 */ } finally { tv.classList.remove('wait'); }
}

async function press(e) {
  if (pressed) return;
  if (!V1_NAME[want]) return playOld();
  const id = want, t0 = now();
  input = e.pointerType === 'mouse' ? 'mouse' : e.pointerType ? 'touch' : e.detail === 0 ? 'key' : 'touch';
  if (ready && up === id && game()?.begin) return begin();
  pressed = true; tv.classList.add('wait'); prepare(true);
  // 켜졌다는 소식을 놓쳐도(바쁜 기기) 시작하고, 20초가 지나도 안 켜지면(끊긴 인터넷) 단추를 되돌려 다시 누르게 한다
  while (pressed && want === id) {
    await sleep(300); if (!pressed || want !== id) return;
    if (now() - t0 > 3000 && up === id && game()?.begin) return begin();
    if (now() - t0 > 20000) { up = ''; stop(); }
  }
}

/** 카드를 넘기면 그 게임으로: 정지 그림은 home.js 가 바꾸고, 여기서는 하던 판을 치우고 다음 게임을 준비한다 */
export function showGame(id) {
  if (id === want) return;
  want = id; busyAt = now();
  if (!tv) return;
  stop(); prepare();
}
/** 지금 하는 중인가 (끝난 카드가 떠 있는 것은 아니다): 카드 위를 스친 마우스가 하던 판을 끊지 않게 */
export const tvPlaying = () => !!tv && tv.matches('.playing:not(.done),.is-playing');

export function initTv(box) {
  tv = box; btn = tv.querySelector('[data-tv-go]');
  btn.addEventListener('click', press);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); warm(want); } }, { rootMargin: '100% 0px' }).observe(tv);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; rest(); if (inView) prepare(); }, { threshold: 0.4 }).observe(tv);
}
