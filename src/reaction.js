// 하키 반응속도 테스트 (/reaction/): 페이스오프 원에 퍽이 떨어지는 순간 누른다. 다섯 번 평균. 카메라, 가입 없음
//  - 시작은 퍽이 그려진 다음 화면 프레임의 시각, 끝은 누른 순간의 시각(event.timeStamp). 둘 다 performance.now() 와 같은 시계
//  - 0.1초보다 빠르면 미리 누른 것으로 보고 그 번은 다시. 2초 동안 안 누르면 그 번은 다시
//  - 화면 바꾸기는 프레임마다 시각을 보고 한다 (setTimeout 하나에 맡기면 바쁜 아이폰에서 밀린다)
//  - 도전장: 주소 뒤 ?r=243 (천분의 1초). 숫자만 받고, 100~999 가 아니면 없는 것으로 본다
//  - 통계: reaction_start { from: challenge | direct }   reaction_done { ms, result: win | lose | tie | none }   reaction_share { method }   reaction_save { method }
import { track } from './analytics.js';
import { copyText, canShare } from './later.js';
import { initBattle } from './battle-ui.js'; // 나라 대항 (결과 바로 아래로 옮겨 놓는다)

export const TRIES = 5, TOO_FAST = 100, TOO_SLOW = 2000;
const WAIT_MIN = 1200, WAIT_MAX = 3200, SHOW_MS = 900, NOTE_MS = 1300;
const BEST_KEY = 'puck.reaction.best';
const SITE = 'https://puck-trainer.com';

export const mean = (a) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
export const sec = (ms) => (ms / 1000).toFixed(3);
/** 도전장의 기록 (천분의 1초). 이상한 값이면 null */
export function readRival(search) {
  const v = new URLSearchParams(search).get('r') || '';
  return /^[1-9]\d\d$/.test(v) ? Number(v) : null;
}
/** 그 시간 동안 슛이 날아가는 거리: 영어는 시속 60마일을 피트로, 나머지는 시속 100km 를 미터로 */
export const shotDistance = (ms, lang) => (lang === 'en' ? String(Math.round((ms / 1000) * 88)) : ((ms / 1000) * (100 / 3.6)).toFixed(1));
export function challengeLink(ms, lang, medium = 'social') {
  const q = new URLSearchParams({ r: String(ms), utm_source: 'reaction_challenge', utm_medium: medium }); // 짧게: 그림의 QR 이 촘촘하면 잘 안 읽힌다
  return `${SITE}${lang === 'ko' ? '' : `/${lang}`}/reaction/?${q}`;
}
export const verdict = (ms, rival) => (rival == null ? 'none' : ms < rival ? 'win' : ms > rival ? 'lose' : 'tie');

/** 한 판의 규칙만 (화면 없이 시험할 수 있게). 시각은 바깥에서 넣는다 */
export class FaceOff {
  constructor(rand = Math.random) { this.rand = rand; this.phase = 'idle'; this.times = []; this.at = 0; this.shownAt = null; }
  start(now) { this.times = []; this.arm(now); }
  arm(now) { this.phase = 'wait'; this.shownAt = null; this.at = now + WAIT_MIN + this.rand() * (WAIT_MAX - WAIT_MIN); }
  note(phase, now, ms) { this.phase = phase; this.at = now + ms; }
  /** 프레임마다. 화면이 바뀌어야 하면 true */
  tick(now) {
    const before = this.phase;
    if (this.phase === 'go') {
      if (this.shownAt == null) this.shownAt = now; // 퍽을 그린 다음 프레임: 이제 눈에 보인다
      else if (now - this.shownAt > TOO_SLOW) this.note('miss', now, NOTE_MS);
    } else if (now >= this.at) {
      if (this.phase === 'wait') this.phase = 'go';
      else if (this.phase === 'hit' && this.times.length >= TRIES) this.phase = 'done';
      else if (['hit', 'early', 'miss'].includes(this.phase)) this.arm(now);
    }
    return this.phase !== before;
  }
  press(at) {
    if (this.phase === 'wait') { this.note('early', at, NOTE_MS); return true; }
    if (this.phase !== 'go') return false;
    const ms = this.shownAt == null ? 0 : Math.round(at - this.shownAt);
    if (ms < TOO_FAST) this.note('early', at, NOTE_MS);
    else { this.times.push(ms); this.note('hit', at, SHOW_MS); }
    return true;
  }
  /** 다른 앱에 다녀오면 그 번만 처음부터 */
  pause(now) { if (this.phase === 'wait' || this.phase === 'go') this.arm(now); }
}

export function initReaction(root) {
  const ui = JSON.parse(root.dataset.ui), lang = document.documentElement.lang, $ = (k) => root.querySelector(`[data-rx="${k}"]`);
  const put = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k]);
  const pad = $('pad'), big = $('big'), sub = $('sub'), result = $('result'), done = $('sent'), slots = [...root.querySelectorAll('.rx-slots li')];
  const rival = readRival(location.search), game = new FaceOff();
  let best = null, shownDone = 0, score = 0, card = null, raf = 0;
  const btEl = document.querySelector('[data-battle="reaction"]'), home = btEl && document.createComment('battle');
  const bt = btEl && initBattle(btEl, { show: (ms) => put(ui.time, { t: sec(ms) }), onTeam: () => mainBtn() });
  if (btEl) btEl.before(home);
  /** 노란 단추는 하나만: 아직 기록을 안 올렸으면 '팀에 기록 더하기', 올린 뒤에는 도전장 */
  const mainBtn = () => $('send').classList.toggle('calm', Boolean(btEl && !btEl.hidden && !btEl.querySelector('[data-bt="join"]').hidden));
  bt?.ready.then(() => mainBtn());
  try { const b = Number(localStorage.getItem(BEST_KEY)); if (b >= TOO_FAST && b < TOO_SLOW) best = b; } catch { /* 사생활 보호 모드 */ }

  const draw = () => {
    const p = game.phase;
    pad.dataset.phase = p;
    slots.forEach((li, i) => { li.textContent = game.times[i] ? sec(game.times[i]) : ''; li.classList.toggle('on', Boolean(game.times[i])); });
    if (p === 'idle') {
      big.textContent = rival ? put(ui.time, { t: sec(rival) }) : ''; sub.textContent = rival ? ui.friendSub : ''; $('who').textContent = rival ? ui.friend : '';
      return;
    }
    $('who').textContent = '';
    big.textContent = { wait: ui.ready, go: ui.go, early: ui.early, miss: ui.miss, hit: put(ui.time, { t: sec(game.times.at(-1) || 0) }), done: '' }[p];
    sub.textContent = { early: ui.earlySub, miss: ui.missSub }[p] || '';
    if (p === 'done') finish();
  };
  const loop = (now) => { raf = 0; if (game.tick(now)) draw(); if (!['idle', 'done'].includes(game.phase)) raf = requestAnimationFrame(loop); };
  const run = () => { if (!raf) raf = requestAnimationFrame(loop); };

  function begin() {
    result.hidden = true; pad.hidden = false; done.hidden = true; if (bt) { bt.clear(); home.after(btEl); }
    game.start(performance.now()); draw(); run();
    track('reaction_start', { from: rival ? 'challenge' : 'direct' });
  }
  function finish() {
    score = mean(game.times); card = null; shownDone = performance.now();
    const v = verdict(score, rival), first = best == null, isBest = first || score < best;
    $('score').textContent = put(ui.time, { t: sec(score) });
    $('shot').textContent = put(ui.shot, { m: shotDistance(score, lang) });
    const d = rival == null ? '' : sec(Math.abs(score - rival));
    $('versus').textContent = v === 'none' ? '' : put(ui[v], { d }); $('versus').hidden = v === 'none'; $('versus').dataset.v = v;
    $('best').textContent = first ? '' : isBest ? ui.best : put(ui.bestWas, { t: sec(best) }); $('best').hidden = first;
    if (isBest) { best = score; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* 저장 못 함 */ } }
    const list = $('tries'); list.replaceChildren(...game.times.map((t) => { const li = document.createElement('li'); li.textContent = sec(t); return li; }));
    if (bt) { result.insertBefore(btEl, $('btns')); bt.score(score); mainBtn(); }
    pad.hidden = true; result.hidden = false; $('score').focus({ preventScroll: true });
    track('reaction_done', { ms: score, result: v });
    // 그림은 미리: 아이폰은 누른 그 순간에만 공유 창을 열어 준다
    const mine = score; import('./reaction-card.js').then((m) => m.makeReactionCard({ ms: mine, lang, ui, h1: root.dataset.title })).then((b) => { if (mine === score) card = b; }).catch(() => {});
  }
  const say = (text, url = '') => { done.replaceChildren(text); if (url) { const c = document.createElement('code'); c.textContent = url; done.append(c); } done.hidden = false; };

  // 누르는 순간을 재야 하므로 click 이 아니라 pointerdown
  const press = (e) => {
    if (game.phase === 'idle') return;
    e.preventDefault();
    const now = performance.now(), at = e.timeStamp > 0 && Math.abs(now - e.timeStamp) < 1000 ? e.timeStamp : now;
    if (game.press(at)) draw();
  };
  pad.addEventListener('pointerdown', (e) => { if (e.isPrimary && !e.button) press(e); });
  pad.addEventListener('keydown', (e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) press(e); });
  pad.addEventListener('click', () => { if (game.phase === 'idle') begin(); });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => { game.pause(performance.now()); if (!['idle', 'done'].includes(game.phase)) { draw(); run(); } });

  // 마지막으로 누른 손가락이 결과의 단추까지 누르지 않게 잠깐 막는다
  const ready = () => performance.now() - shownDone > 450;
  $('again').addEventListener('click', () => { if (ready()) { begin(); pad.focus({ preventScroll: true }); } });
  $('send').addEventListener('click', async () => {
    if (!ready()) return;
    const url = challengeLink(score, lang), text = (bt?.shareLead() || '') + put(ui.share, { t: sec(score) });
    if (canShare()) {
      try { await navigator.share({ title: root.dataset.title, text, url }); track('reaction_share', { method: 'share' }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    if (await copyText(`${text}\n${url}`)) { say(ui.copied); track('reaction_share', { method: 'copy' }); } else say(ui.failed, url);
  });
  $('save').addEventListener('click', async () => {
    if (!ready() || !card) return;
    const file = new File([card], 'hockey-reaction.png', { type: 'image/png' });
    if (canShare() && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); track('reaction_save', { method: 'share' }); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(card); a.download = file.name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say(ui.saved); track('reaction_save', { method: 'download' });
  });
  pad.disabled = false; draw();
}
