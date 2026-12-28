// 새 게임 화면 13개가 같이 쓰는 뼈대 (2026-12-23 정리): 점수판, 안내 카드, 소리, 실제 게임(/play/)과 이어 주는 window.v1, 홈 체험 상자(?demo=1)
// 게임마다 run.js 가 boot({ name, title, Game, Look, intro, ... }) 를 한 번 부른다.
import { startV1I18n } from '../../../src/v1-i18n.js';
import { mountIntro } from './intro.js';
import { HALF, STARS } from './rules.js';

const params = new URLSearchParams(location.search), HL = params.get('hl');
const DEMO = params.has('demo'); // 홈 체험 상자: 마우스, 손가락으로. 결과 카드도 이 화면에
const $ = (id) => document.getElementById(id);
const sec = (v, n) => v.toFixed(n) + '초';
const fmt = (s) => (s >= 60 && s % 60 === 0 ? s / 60 + '분' : s + '초');

// ---------- 소리: 코인, 부딪힘, 좌우 터치는 wav, 나머지는 짧게 만든 음 ----------
let ac = null, soundOn = false, playing = 0;
const lastAt = {}, wav = {};
const FILES = { coin: 'coin.wav', hit: 'collision.wav', tick: 'edge.wav' };
const NOTES = { zone: [[880, 0, 0.05], [1319, 0.045, 0.1]], bounce: [[520, 0, 0.035]], clack: [[760, 0, 0.03]], ting: [[1320, 0, 0.04]], split: [[440, 0, 0.05], [660, 0.05, 0.06]], up: [[784, 0, 0.09], [988, 0.08, 0.09], [1319, 0.16, 0.18]], combo: [[1320, 0, 0.06], [1760, 0.05, 0.08]], beep: [[660, 0, 0.1]], go: [[990, 0, 0.16]], end: [[660, 0, 0.14], [880, 0.16, 0.14], [1320, 0.32, 0.3]] };
async function loadWav() {
  for (const [k, f] of Object.entries(FILES)) {
    try { wav[k] = await ac.decodeAudioData(await (await fetch(new URL('./assets/' + f, import.meta.url))).arrayBuffer()); } catch { /* 없으면 소리 없이 */ }
  }
}
function sound(name) {
  if (!soundOn || !ac) return;
  const now = ac.currentTime;
  if (lastAt[name] && now - lastAt[name] < 0.08) return;
  if (playing >= 2) return;
  lastAt[name] = now; playing++;
  let endT = 0.2;
  if (wav[name]) {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = wav[name]; g.gain.value = 0.8;
    s.connect(g).connect(ac.destination); s.start(); endT = wav[name].duration;
  } else if (NOTES[name]) {
    endT = 0;
    for (const [f, at, dur] of NOTES[name]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + at); g.gain.exponentialRampToValueAtTime(0.16, now + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      o.connect(g).connect(ac.destination); o.start(now + at); o.stop(now + at + dur + 0.02);
      endT = Math.max(endT, at + dur);
    }
  }
  setTimeout(() => { playing--; }, endT * 1000);
}

// ---------- 화면 틀 ----------
const frame = ({ title, name, dots = 3, lap, combo = true, up }) => `
<div class="wrap"><div class="stage" id="stage"${name === 'arcade' ? ' data-fog="top"' : ''}>
  <canvas id="cv" aria-label="${title} 게임 화면"></canvas>
  <div class="fog" aria-hidden="true"></div>
  <div class="hud" id="hud">
    <div class="sb cast">
      <div class="sc"><small>점수</small><b id="sc">0</b></div>
      ${combo ? '<div class="combo" id="combo" aria-live="polite"><small>연속</small><b id="cbn">0</b><span class="x2">x2</span><i><em id="cbb"></em></i></div>' : ''}
      ${lap ? `<div class="lap"><small>${lap[0]}</small><b id="lpb">-</b></div>` : ''}
      <div class="nm"><span>${title}</span><div class="dots" id="dots">${'<i></i>'.repeat(dots)}</div></div>
      <div class="tm"><small>남은 시간</small><b id="tm"></b></div>
    </div>
    ${up ? '<div class="up" id="up" aria-live="polite"><i aria-hidden="true">▲</i><div><small id="upk">난이도 UP</small><b id="upt"></b><span id="ups"></span></div><i aria-hidden="true">▲</i></div>' : ''}
    <div class="msg" id="msg"></div>
    <div class="count" id="count"></div>
    ${DEMO ? '<div class="end" id="end" hidden><section class="card-end"><div class="stars" id="stars"><span>★</span><span>★</span><span>★</span></div><div class="big" id="es"></div><div class="nx" id="nx"></div><button class="go" id="again">한 번 더</button></section></div>' : ''}
  </div>
</div></div>`;

/** 세로 화면 위쪽(아케이드): 큰 점수 아래 별 막대. 별 자리는 판 길이에 맞춘 점수, 끝 = 별 3개 */
function goalBar(game) {
  const el = document.createElement('div'), stage = $('stage');
  el.className = 'goal';
  el.innerHTML = '<div class="gb"><i></i>' + STARS.map((x) => '<svg viewBox="0 0 24 24" aria-hidden="true" style="left:' + (x / STARS[2]) * 100 + '%"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7L12 17.6l-6.4 3.6 1.6-7L1.8 9.4l7.2-.8z"/></svg>').join('') + '</div><p><span></span> <b></b></p>';
  stage.appendChild(el);
  $('sc').after(Object.assign(document.createElement('i'), { className: 'pu', textContent: '점' }));
  let sig = '';
  return () => {
    stage.dataset.phase = game.phase;
    const s = game.score, now = s + ':' + game.dur; if (now === sig) return; sig = now;
    const at = game.targets(), n = game.stars();
    el.querySelector('.gb i').style.width = Math.max(0, Math.min(100, (s / at[2]) * 100)) + '%';
    el.querySelectorAll('svg').forEach((e, i) => e.classList.toggle('on', i < n));
    el.querySelector('span').textContent = n >= 3 ? '별 3개 달성!' : '다음 별까지';
    el.querySelector('b').textContent = n >= 3 ? '' : at[n] - s + '점';
  };
}

/**
 * name, title  폴더 이름, 화면에 뜨는 이름
 * Game, Look   규칙(game.js), 그리기(look.js)
 * intro        시작 안내 { goal, tips, start }. goal 끝의 '60초'는 판 길이로, 단계가 있으면 첫 시간은 한 단계 길이로 바뀐다
 * dots         이름 아래 진행 점 수
 * lap          점수판 추가 칸 [이름, (game) => 값]
 * hint         (game) => 퍽이 자리를 벗어났을 때 한마디
 * rows         결과 줄 [이름, (game, sec) => 값]: 앞 3개는 크게. 실제 게임 결과 창에도 이 순서로
 */
export function boot(cfg) {
  const { name, Game, Look, intro, rows, hint, lap, goal } = cfg;
  startV1I18n(HL); // 화면에 뜨는 한국어를 영어, 일본어로 (?hl=en|ja)
  document.documentElement.classList.toggle('demo', DEMO);
  document.body.insertAdjacentHTML('beforeend', frame(cfg));
  const stage = $('stage'), hudEl = $('hud'), game = new Game(), view = new Look($('cv'), hudEl, game, sound);
  // 체험에는 설명 카드가 없다 (2026-12-28 운영자: 단추에 가려 겹쳤다). 게임 방법은 체험 상자 아래의 한 줄
  const introTick = DEMO ? Object.assign(() => {}, { wait: () => 0, hand() {} }) : mountIntro(stage, name, intro), goalTick = goal ? goalBar(game) : null, up = $('up'), combo = $('combo'), dots = [...$('dots').children];
  const shown = {}, text = (id, s) => { if (shown[id] !== s) { shown[id] = s; $(id).textContent = s; } }; // 바뀔 때만 고쳐 쓴다 (매 장면 화면을 다시 재지 않게)
  let upShown = '', ended = false;

  function hud() {
    const play = game.phase === 'play', end = game.phase === 'end';
    introTick(game.phase); game.readyWait = introTick.wait();
    const left = play ? Math.ceil(game.dur - game.t) : end ? 0 : game.dur;
    text('sc', String(game.score * game.k)); text('tm', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
    if (lap) text('lpb', String(lap[1](game)));
    goalTick?.();
    if (combo) { // 연속 칸: 2 이상일 때만, 남은 시간 막대. 불꽃이면 노란 바탕에 x2
      const on = play && game.combo >= 2;
      combo.classList.toggle('hot', game.fever); combo.classList.toggle('on', on);
      text('cbn', on ? String(game.combo) : '0');
      $('cbb').style.width = !on ? '0%' : !game.comboGap ? '100%' : Math.max(0, (game.comboUntil - game.t) / game.comboGap) * 100 + '%';
    }
    if (up) { // 난이도 UP: 가운데에 1.4초
      const key = play && game.t - game.upAt < 1.4 ? game.upAt + game.upText : '';
      if (key && key !== upShown) {
        text('upt', game.upText); text('ups', game.upSub); text('upk', game.upText === '코인 2배' ? '보너스' : '난이도 UP');
        up.classList.remove('on'); void up.offsetWidth; up.classList.add('on');
      }
      if (key) upShown = key; else if (!play) up.classList.remove('on');
    }
    dots.forEach((d, i) => d.classList.toggle('on', i < game.level));
    text('msg', (play && hint?.(game)) || '');
    text('count', game.phase === 'count' ? String(3 - Math.floor(game.t)) : '');
    if (DEMO && end !== ended) { ended = end; $('end').hidden = !end; stage.toggleAttribute('data-done', end); if (end) card(); }
  }
  const items = () => rows.map(([k, f]) => [k, String(f(game, sec))]);

  /** 체험을 마친 카드: 별, 점수, 한 줄, '한 번 더'만. 휴대폰의 작은 TV 에 다 들어가게 (2026-12-28 전에는 줄이 많아 단추가 잘려 안 보였다) */
  function card() {
    const key = 'best:' + location.pathname, score = game.score * game.k, n = game.stars();
    let best = 0; try { best = +(localStorage.getItem(key) || 0); } catch { /* 무시 */ }
    text('es', String(score));
    text('nx', best && score > best ? `내 최고 기록 경신 +${score - best}` : n >= 3 ? '별 3개 달성!' : `별 ${n + 1}개까지 ${(game.targets()[n] - game.score) * game.k}점 더!`);
    try { localStorage.setItem(key, String(Math.max(best, score))); } catch { /* 저장 못 해도 진행 */ }
    [...$('stars').children].forEach((s, i) => { s.classList.toggle('on', i < n); s.style.animationDelay = 0.3 + i * 0.45 + 's'; });
    tell({ v1: 'end', score });
  }

  let last = performance.now(), still = 0, drawn = 0, tick = null;
  const tell = (m) => window.parent?.postMessage?.(m, location.origin);
  const ready = () => { if (drawn < 0) return; drawn = -1e9; tell({ v1: 'ready' }); }; // 첫 장면을 그린 뒤에 알린다: 알리자마자 보여 줘도 빈 화면이 안 나오게
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!v1.paused) game.step(dt);
    still = v1.covered ? still + 1 : 0;
    if (still < 4) { view.frame(dt, now); hud(); tick?.(); if (++drawn === 2) ready(); } // 고르기 창이나 설정이 덮고 있으면 쉰다: 안 보이는 판을 계속 그리느라 휴대폰이 바빴다 (2026-12-26)
    requestAnimationFrame(loop);
  }

  /** 실제 게임(src/main.js)이 부르는 곳 */
  const v1 = window.v1 = {
    name, game, view, paused: false, covered: false, // covered: 실제 게임의 창이 이 화면을 덮고 있다
    /** 실제 게임의 바닥 좌표 (u 왼쪽 0 오른쪽 1, v 먼 쪽 0 내 쪽 1) 로 퍽 옮기기 */
    aim(u, v) { game.aim(u - 0.5, game.top + v * (HALF - game.top), true); },
    /** 새 판 준비. sec: 한 단계 길이(초), 0 이면 원래 길이 */
    ready(s = 0) {
      game.unit = s || Game.unit; game.reset(); upShown = '';
      hudEl.querySelectorAll('.pop').forEach((e) => e.remove());
      // 안내의 시간을 이번 판 길이로: 끝의 시간은 판 전체, 단계가 있으면 앞의 시간은 한 단계
      const stage1 = (t) => (Game.stages > 1 ? t.replace(/[0-9]+초/, fmt(Math.round(game.unit))) : t);
      document.querySelector('.ig').textContent = stage1(intro.goal.replace(/[0-9]+초$/, fmt(Math.round(game.dur))));
      document.querySelectorAll('.ic span:not(.ico)').forEach((e, i) => { e.textContent = stage1(intro.tips[i][2]); });
    },
    /** 체험(마우스) 모드: 화면 좌표로 */
    point(cx, cy) {
      const p = view.pointer(cx, cy); if (!p) return;
      game.aim(p.x, p.z, true);
      // 퍽이 못 가는 먼 쪽을 가리키면 앞뒤는 멈춘 자리, 좌우는 그 자리의 원근으로: 퍽이 손가락 바로 아래에 (2026-12-22)
      if (game.tz !== p.z) game.aim(p.xAt(game.tz), p.z, true);
    },
    /** 결과: 점수, 별, 결과 줄 (이름은 한국어 그대로: 실제 게임 결과 창이 자기 사전으로 바꾼다) */
    result() { return { score: game.score, stars: game.stars(), items: items(), dur: game.dur, targets: game.targets(), combo: game.bestCombo, touches: game.taps }; },
    /** 화면 방향: 'portrait' 이면 <html data-orient="portrait">. 세로 전용 모양은 screen.css 의 [data-orient=portrait] */
    orient(o) { document.documentElement.dataset.orient = o === 'portrait' ? 'portrait' : 'landscape'; view.resize(); },
    /** 내 퍽 농도 (1 또렷이, 0 안 보임): 실제 게임의 퍽 투명도 설정. 재질은 내 퍽 것만 따로 */
    alpha(a) {
      a = Number(a); a = a >= 0 ? Math.min(1, a) : 1;
      if (view.meAlpha === a) return;
      view.meAlpha = a;
      for (const o of view.me.children) { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; } o.material.opacity = a; }
    },
    /** 무엇으로 하나: '' 카메라 속 퍽, 'touch' 손가락, 'mouse' 마우스 (카메라 없이 체험). 안내 카드의 시작 방법이 달라진다 */
    hand(k) { introTick.hand(k); },
    /** 준비를 마치고 저절로 시작하는 첫 판: '원에 두면 시작' 줄을 감춘다 */
    auto(on) { document.documentElement.toggleAttribute('data-auto', !!on); },
    async sound(on) {
      try { if (on && !ac) { ac = new AudioContext(); loadWav(); } if (ac) await ac.resume(); soundOn = !!on && !!ac; } catch { soundOn = false; }
    },
  };

  new ResizeObserver(() => { still = 0; view.resize(); }).observe($('cv'));
  if (DEMO) tick = demo(game, view, stage, v1, tell);
  requestAnimationFrame(loop);
  setTimeout(ready, 1500); // 장면 그리기가 늦는 기기에서도 알린다
}

// 퍽을 끄는 손 (손끝이 퍽 위에)
const HAND = '<svg viewBox="0 0 34 42" aria-hidden="true"><path d="M9.6 5.4a3.4 3.4 0 0 1 6.8 0v12.2l8.7 2.1c2.9.7 4.8 3.4 4.4 6.4l-1 7.3a6.6 6.6 0 0 1-6.5 5.7h-6.6a6.8 6.8 0 0 1-5.4-2.7L3.5 27.7a3.1 3.1 0 0 1 4.6-4.1l1.5 1.4z" fill="#fff" stroke="#0B1B33" stroke-width="2" stroke-linejoin="round"/></svg>';

/**
 * 체험 상자 (홈, 게임 소개). 누르기 전에는 판과 '체험하기' 단추 하나만 보이고 (점수판과 설명 없음), 누르면 바로 3, 2, 1. '한 번 더'도 바로 3, 2, 1부터.
 * 움직이는 법은 글자 대신 그림으로: 3, 2, 1 동안 손이 퍽을 좌우로 끈다. 내가 움직이면 사라진다 (2026-12-28 지피티와 정함)
 * 홈은 자기 단추를 쓰고 v1.begin() 으로 시작한다 (src/home-tv.js). 돌려주는 값: 장면마다 부르는 함수
 */
function demo(game, view, stage, v1, tell) {
  const root = document.documentElement, gate = document.createElement('div'), hand = document.createElement('div');
  gate.className = 'dgate';
  gate.innerHTML = `<button type="button" class="dplay"><i aria-hidden="true"></i>${{ en: 'Try it', ja: '体験する' }[HL] || '체험하기'}</button>`;
  hand.className = 'dhand'; hand.innerHTML = HAND;
  stage.append(gate, hand); root.classList.add('gated');
  for (const ev of ['pointermove', 'pointerdown']) gate.addEventListener(ev, (e) => e.stopPropagation()); // 단추 위에서는 퍽이 따라오지 않게
  const byHand = () => game.idle < 2.5; // 지금 내가 움직이고 있나
  let from = null; // 마우스는 단추를 누른 자리에서 조금이라도 옮긴 뒤부터 (누르자마자 손 그림이 사라지지 않게)
  const move = (e) => {
    if (e.target.closest('button')) return;
    if (game.phase === 'count' && e.pointerType === 'mouse' && !byHand()) { from ||= [e.clientX, e.clientY]; if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 14) return; }
    const p = view.pointer(e.clientX, e.clientY); if (p) game.aim(p.x, p.z, true);
  };
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; stage.setPointerCapture?.(e.pointerId); from = [-99, -99]; move(e); });
  // 손을 떼면 준비 화면에서는 퍽을 시작 원에 놓아 두고, 3, 2, 1 동안에는 손 그림과 함께 좌우로
  game.pilot = () => { if (game.phase !== 'ready' && game.phase !== 'count') return; const f = game.face(); game.aim(f.x + (game.phase === 'count' ? Math.sin(game.t * 4.2) * 0.12 : 0), f.z); };
  const step0 = game.step.bind(game), reset0 = game.reset.bind(game);
  game.step = (dt) => { if (gate.isConnected) game.hold = 0; game.endT = 0; step0(dt); }; // endT: 끝난 카드는 누를 때까지 그대로 (저절로 다시 시작하지 않는다)
  game.reset = () => { reset0(); if (!gate.isConnected) { game.phase = 'count'; game.t = 0; game.readyT = 0; from = null; } };
  /** 처음부터 한 판 */
  v1.begin = () => { gate.remove(); root.classList.remove('gated'); game.reset(); tell({ v1: 'play' }); };
  $('again').addEventListener('click', v1.begin);
  gate.addEventListener('click', v1.begin);
  return () => {
    const on = game.phase === 'count' && !byHand();
    hand.classList.toggle('on', on); if (!on) return;
    const [x, y] = view.spot(game.me.x, game.me.z); hand.style.left = x + '%'; hand.style.top = y + '%';
  };
}
