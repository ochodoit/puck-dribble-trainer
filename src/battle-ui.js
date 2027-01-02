// 나라 대항 칸의 화면 (글은 tools/battle-content.mjs 가 HTML 에 넣어 둔다). 미니게임마다 initBattle 하나
//  - 못 읽으면 칸을 통째로 숨긴다: 놀이는 그대로 된다
//  - 처음에는 사람이 단추를 눌러야 올라간다. 그달에 한 번 올린 뒤에는 더 좋은 기록이 나오면 저절로 바꾼다
//  통계: battle_join { game, team } (그달 처음 올림)   battle_better { game } (더 좋은 기록으로 바꿈)
import { Battle, BATTLES, MIN_PLAYERS, monthOf } from './battle.js';
import { countryGuess } from './hub.js';
import { track } from './analytics.js';

export const teamGuess = (g = countryGuess()) => (['KR', 'JP', 'US', 'CA'].includes(g) ? g : 'XX');

/** el: [data-battle] 칸, show: 기록을 글자로(초 등), onTeam: 팀이 정해지면. 반환 { score(ms), clear(), team(), ready } */
export function initBattle(el, { show, onTeam = () => {}, battle = null }) {
  const ui = JSON.parse(el.dataset.ui), $ = (k) => el.querySelector(`[data-bt="${k}"]`), game = el.dataset.battle;
  const put = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k]);
  let store = null; try { store = localStorage; } catch { /* 사생활 보호 모드 */ }
  const b = battle || new Battle(game, { store });
  let pick = b.mine()?.c || b.lastTeam() || teamGuess(), now = null, busy = false;
  const { m, last } = monthOf(b.now()), month = ui.months ? ui.months[m - 1] : String(m);
  $('title').textContent = put(ui.title, { m: month }); $('until').textContent = put(ui.until, { m: month, d: last });
  const say = (t) => { $('say').textContent = t; };

  function rows(list) {
    const mine = b.mine()?.c, box = el.querySelector('.bt-rows');
    for (const r of list) {
      const li = box.querySelector(`[data-c="${r.c}"]`), q = (s) => li.querySelector(s);
      li.dataset.rank = r.rank; li.classList.toggle('mine', r.c === mine);
      if (r.c === mine) li.setAttribute('aria-label', `${ui.mine}: ${ui.teams[r.c]}`); else li.removeAttribute('aria-label');
      q('.bt-rank').textContent = r.rank || '';
      q('.bt-avg').textContent = r.rank ? show(Math.round(r.avg)) : '';
      q('.bt-n').textContent = r.n ? (r.n === 1 && ui.one) || put(ui.people, { n: r.n.toLocaleString('en-US') }) : ui.none;
      if (r.n && !r.rank) q('.bt-n').textContent += put(ui.more, { n: MIN_PLAYERS - r.n });
      box.append(li); // 순서대로 다시 놓는다
    }
    el.hidden = false;
  }
  const label = () => { $('go').textContent = put(ui.join, { t: ui.teams[pick] }); el.querySelectorAll('[data-team]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.team === pick))); };
  const close = () => { $('pick').hidden = true; $('more').setAttribute('aria-expanded', 'false'); };

  async function send() {
    if (busy || now == null) return;
    const s = now; busy = true; $('go').disabled = true; $('go').textContent = ui.busy;
    try {
      const r = await b.join(pick, s); pick = r.c; rows(r.rows); $('join').hidden = true;
      say(r.first ? put(ui.first, { t: ui.teams[r.c], n: r.n }) : r.sent ? ui.better : put(ui.kept, { s: show(b.mine().s) }));
      if (r.first) track('battle_join', { game, team: r.c }); else if (r.sent) track('battle_better', { game });
      onTeam(r.c);
    } catch { say(ui.fail); $('join').hidden = false; }
    busy = false; $('go').disabled = false; label();
  }
  $('go').addEventListener('click', send);
  $('more').addEventListener('click', () => { const open = $('pick').hidden; $('pick').hidden = !open; $('more').setAttribute('aria-expanded', String(open)); });
  el.querySelectorAll('[data-team]').forEach((x) => x.addEventListener('click', () => { pick = x.dataset.team; label(); close(); $('go').focus({ preventScroll: true }); }));
  label(); say(b.mine() ? put(ui.kept, { s: show(b.mine().s) }) : ui.idle);
  const ready = b.read().then(rows).catch(() => { el.hidden = true; });

  return {
    ready, team: () => b.mine()?.c || null, name: (c) => ui.teams[c],
    shareLead: () => (b.mine() ? put(ui.share, { t: ui.teams[b.mine().c] }) : ''),
    /** 놀이가 끝남: 이번 기록을 올릴 수 있게 */
    score(s) {
      now = null; const lim = BATTLES[game], me = b.mine();
      if (s < lim.min) { $('join').hidden = true; say(ui.soft); return; }
      if (s > lim.max) return;
      now = s; if (!me) { $('join').hidden = false; say(''); return; }
      $('join').hidden = true;
      if (s < me.s) send(); else say(put(ui.kept, { s: show(me.s) }));
    },
    clear() { now = null; $('join').hidden = true; close(); },
  };
}
