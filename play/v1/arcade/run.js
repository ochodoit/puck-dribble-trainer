const STARS = [40,70,100]; // 1분에 별 1, 2, 3개가 되는 점수
const SHOW_K = 1; // 보이는 점수 = 원점수 x SHOW_K
// 게임 화면 글자 언어 (?hl=en|ja, 2026-12-22): 화면에 뜨는 한국어를 바꿔 보여 준다
import { startV1I18n } from '../../../src/v1-i18n.js';
startV1I18n(new URLSearchParams(location.search).get('hl'));
// 홈 체험 상자(?demo=1): 손을 떼면 저절로 움직이고 마우스, 손가락으로 해 본다. 결과 카드도 이 화면에
const DEMO = new URLSearchParams(location.search).has('demo');
if (DEMO) document.documentElement.classList.add('demo');
import { Game } from './game.js';
import { View, LOOKS } from './look.js';
import { mountIntro } from './intro.js';

const $ = (id) => document.getElementById(id) || document.createElement('div'); // 시안 페이지의 단추, 설명 칸은 없음
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CARDS = [];

const KEEP = [
  ['떨어지는 속도는 위아래 같게', '판은 윗변이 30% 짧은 사다리꼴이고 먼 쪽 퍽은 30% 작게 보이지만, 화면에서 내려오는 속도는 처음부터 끝까지 같습니다. 진짜 카메라 원근으로 같은 모양을 만들면 가까운 퍽이 70% 넘게 빨라 보여서 이렇게 했습니다.'],
  ['퍽 크기 통일', '내 퍽, 빨간 X 퍽, 노란 코인이 모두 같은 크기입니다(퍽 크기 1.3배 기준). 모든 게임이 같은 크기를 씁니다.'],
  ['내 퍽이 노는 아래 30%는 거의 실제 크기', '아래 구역은 크기 91%에서 100% 사이라 보이는 크기와 판정 크기가 거의 같습니다.'],
  ['난이도 UP은 가운데에 잠깐', '1.4초 동안 판 가운데에 뜨고, 퍽이 오는 길을 오래 가리지 않게 반투명 유리로 둡니다. 실제로 빨라지는 것은 알림 0.5초 뒤부터라 먼저 보고 준비할 수 있습니다.'],
  ['먼 얼음은 미리 보기만', '판 위쪽 너머의 먼 얼음에서는 아무것도 부딪히지 않습니다. 퍽은 먼 곳에서 천천히 오다가 판 위끝에 닿을 때 지금 게임 속도가 되고, 판 안에서는 위아래 같은 속도로 내려옵니다.'],
  ['점수판은 오는 길을 가리지 않게', '점수와 단계는 왼쪽 위, 남은 시간은 오른쪽 위. 퍽이 오는 가운데 위는 비웁니다.'],
  ['빨강은 위험에만', '점수판, 테두리, 조명 어디에도 빨강을 쓰지 않습니다.'],
  ['어두워도 판은 밝게', '바탕과 테두리, 점수판은 어둡게 했지만 얼음은 밝게 두어 빨간 퍽, 노란 코인, 검정 퍽이 또렷합니다. 먼 쪽만 살짝 어둡고 내 쪽 구역은 가장 밝습니다.'],
  ['배경은 움직이지 않음', '바탕 조명, 테두리 광택, 로고는 모두 멈춰 있습니다.'],
];

function cards() {
  if (!CARDS.length) return;
  $('cards').innerHTML = CARDS.map((c) => `<article class="card"><h3>${esc(LOOKS[c.k].name)}</h3><p class="how">${esc(c.how)}</p><p>${esc(c.say)}</p><button class="opt try" data-k="${c.k}">이 안으로 해 보기</button></article>`).join('');
  for (const b of document.querySelectorAll('.try')) b.addEventListener('click', () => { pick(b.dataset.k); history.replaceState(null, '', '#' + b.dataset.k); $('stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
$('keep').innerHTML = KEEP.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join('');

// ---------- 소리: 코인, 부딪힘, 좌우 터치는 ChatGPT 꾸러미의 wav, 나머지는 짧게 만든 음 ----------
let ac = null, soundOn = false, playing = 0;
const lastAt = {}, wav = {};
const FILES = { coin: './assets/coin.wav', hit: './assets/collision.wav', tick: './assets/edge.wav' };
const NOTES = { zone: [[880, 0, 0.05], [1319, 0.045, 0.1]], up: [[784, 0, 0.09], [988, 0.08, 0.09], [1319, 0.16, 0.18]], combo: [[1320, 0, 0.06], [1760, 0.05, 0.08]], beep: [[660, 0, 0.1]], go: [[990, 0, 0.16]], end: [[660, 0, 0.14], [880, 0.16, 0.14], [1320, 0.32, 0.3]] };
async function loadWav() {
  for (const [k, f] of Object.entries(FILES)) {
    try { wav[k] = await ac.decodeAudioData(await (await fetch(f)).arrayBuffer()); } catch { /* 없으면 소리 없이 */ }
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
$('snd').addEventListener('click', async () => {
  try { if (!ac) { ac = new AudioContext(); loadWav(); } await ac.resume(); soundOn = !soundOn; } catch { soundOn = false; }
  $('snd').setAttribute('aria-pressed', String(soundOn)); $('snd').textContent = soundOn ? '소리 끄기' : '소리 켜기';
});

const game = new Game(); window.__g = game;
const view = new View($('cv'), $('hud'), sound); window.__v = view;
const fromHash = () => { const h = location.hash.slice(1); return LOOKS[h] ? h : null; };
let key = 'v1';
let best = 0, shownEnd = false, tagAt = 0, tagText = '';

const BEST_KEY = 'best:' + location.port + location.pathname;
// 별 하나 더 받으려면 얼마나 더 해야 하는지: 점수나 횟수를 조금씩 올려 보며 stars() 가 바뀌는 곳을 찾는다
function nextStar() {
  const n = game.stars();
  if (n >= 3) return '별 3개 달성!';
  for (const [k, unit] of [['score', '점'], ['touches', '번']]) {
    const keep = game[k];
    let need = 0;
    for (let d = 1; d <= 3000; d++) { game[k] = keep + d; if (game.stars() > n) { need = d; break; } }
    game[k] = keep;
    if (need) return `별 ${n + 1}개까지 ${need * (k === 'score' ? SHOW_K : 1)}${unit} 더!`;
  }
  return '';
}
try { best = +(localStorage.getItem(BEST_KEY) || 0); } catch (e) { /* 무시 */ }

function pick(k) {
  key = k; game.round = 0; game.mode = LOOKS[k].mode; game.reset(); view.use(k, game); delete $('stage').dataset.stage; tagText = '';
  $('stage').dataset.look = LOOKS[k].look || k; $('stage').dataset.hud = LOOKS[k].hud; $('stage').dataset.fog = LOOKS[k].fog || ''; $('mn').textContent = LOOKS[k].name;
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', String(b.dataset.k === k));
  $('hud').querySelectorAll('.pop').forEach((e) => e.remove());
  shownEnd = false;
}
for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => { pick(b.dataset.k); history.replaceState(null, '', '#' + b.dataset.k); });
addEventListener('hashchange', () => { const k = fromHash(); if (k && k !== key) pick(k); });
$('big').addEventListener('click', () => {
  game.size = game.size === 1.3 ? 1 : 1.3;
  $('big').setAttribute('aria-pressed', String(game.size === 1));
  $('big').textContent = game.size === 1.3 ? '퍽 크기 1.3배 (지금 게임과 비교)' : '지금 게임 크기로 보는 중 (1.3배로)';
});
$('skip').addEventListener('click', () => { if (game.phase !== 'play') { game.phase = 'play'; game.t = 0; } const to = game.t < 14 ? 14 : 29; while (game.t < to) game.step(1 / 60); game.events.length = 0; });
$('again').addEventListener('click', () => { game.reset(); shownEnd = false; delete $('stage').dataset.stage; tagText = ''; });
$('back').addEventListener('click', () => { game.reset(); shownEnd = false; });

const st = $('stage');
const move = (e) => { if (e.target.closest('button')) return; const p = view.pointer(e.clientX, e.clientY); if (p) game.aim(p.x, p.z, true); };
if (DEMO) st.addEventListener('pointermove', move);
if (DEMO) st.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; st.setPointerCapture?.(e.pointerId); move(e); });

new ResizeObserver(() => view.resize()).observe($('cv'));

cards();
pick(key);

// 세로 화면 위쪽: 큰 점수 아래 별 막대. 별 자리는 판 길이에 맞춘 점수 (끝 = 별 3개)
const goalEl = document.createElement('div');
goalEl.className = 'goal';
goalEl.innerHTML = '<div class="gb"><i></i>' + STARS.map((x) => '<svg viewBox="0 0 24 24" aria-hidden="true" style="left:' + (x / STARS[2]) * 100 + '%"><path d="M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7L12 17.6l-6.4 3.6 1.6-7L1.8 9.4l7.2-.8z"/></svg>').join('') + '</div><p><span></span> <b></b></p>';
$('stage').appendChild(goalEl);
{ const u = document.createElement('i'); u.className = 'pu'; u.textContent = '점'; $('sc').after(u); }
let goalSig = '';
function goalBar() {
  $('stage').dataset.phase = game.phase;
  const s = game.score * SHOW_K, at = STARS.map((x) => Math.ceil((x * game.dur) / 60 - 1e-6)), n = at.filter((x) => s >= x).length;
  const sig = s + ':' + game.dur;
  if (sig === goalSig) return;
  goalSig = sig;
  goalEl.querySelector('.gb i').style.width = Math.max(0, Math.min(100, (s / at[2]) * 100)) + '%';
  goalEl.querySelectorAll('svg').forEach((e, i) => e.classList.toggle('on', i < n));
  goalEl.querySelector('span').textContent = n >= 3 ? '별 3개 달성!' : '다음 별까지';
  goalEl.querySelector('b').textContent = n >= 3 ? '' : at[n] - s + '점';
}

const introTick = mountIntro($('stage'), 'arcade', {"top": true, "goal": "좌우로 드리블하며 코인은 줍고, 빨간 퍽은 피해요. 45초", "tips": [["coin", "+10", "코인 줍기"], ["red", "-3", "빨간 퍽에 닿으면"], ["me", "+1", "좌우로 한 번 칠 때마다"]], "start": "퍽을 아래쪽 파란 원에 두면 시작"});
function hud() {
  introTick(game.phase); game.readyWait = introTick.wait();
  const tm = game.phase === 'play' ? Math.ceil(game.dur - game.t) : game.phase === 'end' ? 0 : game.dur;
  $('sc').textContent = game.score * SHOW_K; $('tm').textContent = Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0');
  $('spd').textContent = (game.v / 0.26).toFixed(2) + '배'; $('cp').textContent = Math.round(game.coinP * 100) + '%';
  view.jumbo(game.score * SHOW_K, tm, game.level);
  goalBar();
  // 난이도 UP: 가운데에 1.4초
  const upKey = game.phase === 'play' && game.t - game.upAt < 1.4 ? game.round + ':' + game.upAt : '';
  if (upKey && upKey !== tagText) {
    tagText = upKey; $('upt').textContent = game.upText; $('ups').textContent = game.upSub;
    const u = $('up'); u.classList.remove('on'); void u.offsetWidth; u.classList.add('on');
  }
  if (!upKey && game.phase !== 'play') $('up').classList.remove('on');
  [...$('dots').children].forEach((d, i) => d.classList.toggle('on', i < game.level));
  $('msg').textContent = game.phase === 'ready' ? '' : '';
  $('count').textContent = game.phase === 'count' ? String(3 - Math.floor(game.t)) : '';
  const end = game.phase === 'end';
  $('end').hidden = !end;
  if (end && !shownEnd) {
    shownEnd = true;
    $('es').textContent = game.score * SHOW_K; $('ec').textContent = game.coins; $('et').textContent = game.touches; $('eh').textContent = game.hits;
    // 결과 카드 (12/19 회의): 내 최고와 비교, 별 하나 더까지 남은 양
    const prev = best;
    $('best').textContent = (game.score * SHOW_K) > prev || !prev ? (prev ? `내 최고 기록 경신 +${(game.score * SHOW_K) - prev}` : '첫 기록') : (game.score * SHOW_K) === prev ? '내 최고와 같아요' : `내 최고 ${prev}점까지 ${prev - (game.score * SHOW_K)}점`;
    best = Math.max(best, game.score * SHOW_K);
    try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* 저장 못 해도 진행 */ }
    const nx = $('nx') || $('best').insertAdjacentElement('afterend', Object.assign(document.createElement('div'), { id: 'nx', className: 'nx' }));
    nx.textContent = nextStar();
    const n = game.stars();
    [...$('stars').children].forEach((s, i) => { s.classList.toggle('on', i < n); s.style.animationDelay = (0.3 + i * 0.45) + 's'; });
  }
}

let last = performance.now(), fpsN = 0, fpsT = 0, msSum = 0;
// 시험용: 화면이 숨어 있어도 n 장면을 앞으로 돌린다
window.__tick = (n) => { for (let i = 0; i < n; i++) { game.step(1 / 60); view.frame(1 / 60, performance.now() + i * 16); } hud(); };
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!window.v1?.paused) game.step(dt);
  const calls = view.frame(dt, now);
  hud();
  fpsN++; fpsT += dt; msSum += view.ms || 0;
  if (fpsT > 0.5) { $('fps').textContent = Math.round(fpsN / fpsT); $('ms').textContent = (msSum / fpsN).toFixed(1); $('dc').textContent = calls; fpsN = 0; fpsT = 0; msSum = 0; }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------- /play/ 와 이어 주기 (make-v1.mjs 가 붙임) ----------
import * as G from './game.js';
// 손을 떼도 저절로 움직이지 않는다. 홈 체험 상자(2026-12-21부터)는 준비 화면에서 퍽을 시작 원에 놓아 두는 것만
{ const ap0 = game.autopilot.bind(game); game.autopilot = DEMO ? (dt) => { if (game.phase === 'ready' || game.phase === 'count') ap0(dt); } : () => {}; } // dt 를 빼먹어 퍽 자리가 NaN 이 되고 퍽이 사라졌다 (2026-12-23)

const D0 = game.dur;
let want = 0;
{
  const reset0 = game.reset.bind(game);
  game.reset = (again) => { reset0(again); if (want) game.dur = want; };
  // 별: 보이는 점수를 1분으로 바꿔 어느 게임이나 같은 기준 (2026-12-22). 실제 기록이 게임마다 30명쯤 모이면 다시 맞춘다
  game.stars = () => { const s = (game.score * SHOW_K * 60) / game.dur; return [40,70,100].filter((x) => s >= x - 1e-6).length; };
  if (SHOW_K > 1) { const emit0 = game.emit.bind(game); game.emit = (type, x, z, text) => emit0(type, x, z, /^[+-]\d+$/.test(text) ? text[0] + text.slice(1) * SHOW_K : text); }
}
window.v1 = {
  name: 'arcade', game, view, paused: false,
  /** 실제 게임의 바닥 좌표 (u 왼쪽 0 오른쪽 1, v 먼 쪽 0 내 쪽 1) -> 이 판의 좌표 */
  map(u, v) { return [u - 0.5, G.ZONE_TOP + v * (G.HALF - G.ZONE_TOP)]; },
  aim(u, v) { const [x, z] = this.map(u, v); game.aim(x, z, true); game.idle = 0; },
  /** 새 판 준비. sec: 판 길이(초), 0 이면 시안 길이 */
  ready(sec = 0) {
    want = sec || 0;
    
    game.round = 0; game.reset(); shownEnd = false; delete $('stage').dataset.stage; tagText = '';
    $('hud').querySelectorAll('.pop').forEach((e) => e.remove());
    // 안내 카드의 시간 (시안 글은 45초, 60초): 이번 판 길이로
    // 2026-12-20 점검: 첫 숫자를 바꾸던 탓에 '15초마다 넓어져요'가 '1분마다'가 되었다. 끝의 시간은 판 전체, 단계가 있는 화면(퀵 핸즈, 와이드, 네 가지 폭)은 앞의 시간을 한 단계 길이로
    const fmt = (s) => (s >= 60 && s % 60 === 0 ? (s / 60) + '분' : s + '초');
    const ig = document.querySelector('.ig');
    if (ig) {
      let t = __ko(ig); // 화면 글자가 영어, 일본어로 바뀌어 있어도 원래 한국어로 (src/v1-i18n.js)
      const n = (t.match(/[0-9]+(초|분)/g) || []).length, tail = /[0-9]+(초|분)$/.test(t), u = 0;
      if (tail) t = t.replace(/[0-9]+(초|분)$/, fmt(Math.round(game.dur)));
      if (u && (n > 1 || !tail)) t = t.replace(/[0-9]+(초|분)/, fmt(u));
      ig.textContent = t;
    }
  },
  /** 체험(마우스) 모드: 화면 좌표를 판 좌표로 바로 */
  point(cx, cy) {
    const p = view.pointer(cx, cy); if (!p) return;
    game.aim(p.x, p.z, true);
    // 퍽이 못 가는 먼 쪽을 가리키면 앞뒤는 멈춘 자리, 좌우는 그 자리의 원근으로 다시: 퍽이 손가락 바로 아래에 (2026-12-22 아케이드가 옆으로 최대 61px 벌어졌다)
    if (typeof game.tz === 'number' && game.tz !== p.z) game.aim(p.xAt(game.tz), p.z, true);
    game.idle = 0;
  },
  /** 결과: 점수, 별, 결과 카드의 줄들 */
  result() {
    hud();
    const items = [...document.querySelectorAll('#end li')].map((li) => [__ko(li.firstChild).trim(), __ko(li.querySelector('b')).trim()]); // 결과 줄 이름은 한국어로 넘긴다: 실제 게임 결과 창이 한국어 이름으로 알아보고 자기 사전으로 바꾼다
    // 별 기준: 점수(또는 터치 수)를 0부터 올려 보며 별이 바뀌는 곳 (실제 게임 결과 창의 '다음 별까지'에 씀)
    let targets = null, unit = '점';
    for (const f of ['score', 'touches']) {
      if (typeof game[f] !== 'number') continue;
      const keep = game[f], tg = [];
      for (let lv = 1; lv <= 3; lv++) {
        let found = 0;
        for (let x = 0; x <= 30000; x += x < 300 ? 1 : x < 3000 ? 5 : 25) { game[f] = x; if (game.stars() >= lv) { found = x; break; } }
        tg.push(found);
      }
      game[f] = keep;
      if (tg.every((x) => x > 0)) { targets = tg; unit = f === 'touches' ? '번' : '점'; break; }
    }
    return { score: game.score, stars: game.stars(), items, dur: game.dur, targets, unit };
  },
  /** 화면 방향 (2026-12-20 기반): 'portrait' 이면 <html data-orient="portrait">. 판 맞춤은 view.resize (화면 크기를 보고 place). 세로 전용 모양은 각 화면 CSS 에서 [data-orient=portrait] 로 */
  orient(o) {
    document.documentElement.dataset.orient = o === 'portrait' ? 'portrait' : 'landscape';
    try { view.resize(); } catch { /* 크기 0 이면 다음 resize 에 */ }
  },
  /** 내 퍽 표시 농도 (1 또렷이, 0 안 보임): 실제 게임의 퍽 투명도 설정 (2026-12-20). 재질은 내 퍽 것만 따로 복사해 바꾼다 */
  alpha(a) {
    a = Math.max(0, Math.min(1, Number(a)));
    if (!(a >= 0)) a = 1;
    if (view.meAlpha === a || !view.me) return;
    view.meAlpha = a;
    view.me.traverse((o) => {
      if (!o.material) return;
      const list = () => (Array.isArray(o.material) ? o.material : [o.material]);
      if (!o.userData.ownMat) {
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        o.userData.ownMat = true;
        o.userData.base = list().map((m) => ({ op: m.opacity, tr: m.transparent, dw: m.depthWrite }));
      }
      list().forEach((m, i) => {
        const b = o.userData.base[i] || { op: 1, tr: false, dw: true };
        m.opacity = b.op * a; m.transparent = b.tr || a < 1; m.depthWrite = a < 1 ? false : b.dw; m.needsUpdate = true;
      });
    });
  },
  /** 준비를 마치고 저절로 시작하는 첫 판: '원에 두면 시작' 줄을 감춘다 (2026-12-23) */
  auto(on) { document.documentElement.toggleAttribute('data-auto', !!on); },
  async sound(on) {
    try { if (on && !ac) { ac = new AudioContext(); loadWav(); } if (ac) await ac.resume(); soundOn = !!on && !!ac; } catch { soundOn = false; }
  },
};
// 홈 체험 상자: '체험하기'를 누르기 전에는 준비 화면에 머물고(시작 원에 있어도 넘어가지 않음), 누르면 바로 3, 2, 1.
// 시작 원에 2초 두는 단계는 건너뛴다. '한 번 더'도 바로 3, 2, 1부터. 글자는 홈 언어(?hl=)로 (2026-12-21 운영자, ChatGPT 협의)
if (DEMO) {
  const LABEL = { ko: ['체험하기', '마우스나 손가락으로 움직여요.'], en: ['Try it', 'Move it with your mouse or finger.'], ja: ['体験する', 'マウスや指で動かします。'] };
  const L = LABEL[new URLSearchParams(location.search).get('hl')] || LABEL.ko;
  let gated = true;
  const gate = document.createElement('div');
  gate.className = 'dgate';
  gate.innerHTML = '<button type="button" class="dplay"><i aria-hidden="true"></i>' + L[0] + '</button><p>' + L[1] + '</p>';
  $('stage').appendChild(gate);
  for (const ev of ['pointermove', 'pointerdown']) gate.addEventListener(ev, (e) => e.stopPropagation()); // 막 위에서는 퍽이 따라오지 않게
  const go = () => { if (game.phase === 'ready') { game.phase = 'count'; game.t = 0; game.readyT = 0; game.hold = 0; } };
  const step0 = game.step.bind(game);
  game.step = (dt) => { if (gated) game.hold = 0; step0(dt); };
  const reset1 = game.reset;
  game.reset = (again) => { reset1(again); if (!gated) go(); };
  gate.addEventListener('click', () => {
    gated = false; gate.remove(); go();
    window.parent?.postMessage?.({ v1: 'play' }, location.origin);
  });
}
window.parent?.postMessage?.({ v1: 'ready' }, location.origin);
