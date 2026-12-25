// 첫 화면 노란 띠(이번 달 챌린지)의 나이대별 1위: 이번 달 게임 랭킹(scores_<랭킹 키>)에서 나이대마다 가장 높은 기록 하나.
// Firestore 실시간 구독(onSnapshot)이라 누가 1위를 깨면 새로 고치지 않아도 바로 바뀐다.
//  - 나이대 안의 순위는 기록 문서의 순위 색인 칸 ags('U12|1000001234')의 범위로 찾는다 (account.js rankIdx, 기본 색인만)
//  - 읽기: 시작할 때 나이대마다 1건 + 1위가 바뀔 때마다 1건. 노란 띠가 화면에 들어올 때 시작하고 탭이 숨으면 멈춘다
//  - 보이는 것: 공개 랭킹 문서의 별명·등번호·팀·점수뿐 (로그인 아이디·정확한 나이는 공개 문서에 없다).
//    욕설 같은 별명은 '선수 #등번호'로 가린다 (src/nick-guard.js)
//  - 기록이 없는 나이대는 동물 선수가 지킨다 (team-rank.js PALS). 다섯 나이대가 다 비면 '실시간'은 숨김, 못 읽으면 data-top-fail. 1위가 바뀔 때만 숨은 알림(data-top-say)
// 그 아래 '이번 달 팀 순위'(showMonthTeams)도 여기서 그린다 — 계산은 src/team-rank.js
// 첫 화면 체험 상자의 '1위 탈환' 줄(readGameTop, src/hub-demo.js)도 같은 Firestore 를 쓴다
import { firebaseConfig } from './firebase-config.js';
import { enableAppCheck } from './app-check.js';
import { rankKey, shownScore, MODES } from './game.js';
import { rankIdx, SCORE_MAX } from './account.js';
import { shownNick } from './nick-guard.js';
import { teamRanking, readMonthBoards, monthStart, cachedTeams, saveTeams, PALS, PAL_TEAM } from './team-rank.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';
/** 첫 화면에 보이는 팀 수 (나머지는 /play/?rank=teams 에서) */
export const TEAMS_SHOWN = 5;

let hub = null;
/** 첫 화면용 Firestore (이름 'hub' 앱 · App Check). 1위판과 팀 순위가 같이 쓴다 (한 번만 연다) */
function hubDb() {
  return (hub ||= (async () => {
    const [{ initializeApp, getApps }, F] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore.js`)]);
    const app = getApps().find((a) => a.name === 'hub') || initializeApp(firebaseConfig, 'hub');
    await enableAppCheck(app);
    return { F, db: F.getFirestore(app) };
  })());
}

/** 이번 달 게임의 랭킹 키: 1분·보통·투명 아님 (도전 링크 ?ch=게임.60.normal 과 같은 판) */
export const weekKey = (modeId) => rankKey(modeId, 60, false, 'normal');

/** 화면에 보일 이름: 별명 + 등번호 (#9). 거른 별명은 anon ('선수') */
export const whoOf = (d, anon) => `${shownNick(String(d.nick || '').slice(0, 12), anon)}${Number.isInteger(d.number) ? ` #${d.number}` : ''}`;

const TOP_KEY = 'puck.gameTop.v1';
const TOP_TTL = 10 * 60 * 1000;
/** 이 게임 1위를 찾을 판: 1분, 투명 아님. 난이도가 있는 게임은 쉬움·보통·어려움 판 모두 */
export const topLevels = (modeId) => (MODES.find((m) => m.id === modeId)?.levels ? ['easy', 'normal', 'hard'] : ['normal']);

/** 판마다 1위 문서 하나씩(levels 와 같은 순서, 없으면 null) -> 보이는 점수가 가장 큰 기록 { who, team, score, level } 또는 null */
export function pickGameTop(modeId, docs, anon = '') {
  let best = null;
  topLevels(modeId).forEach((lv, i) => {
    const d = docs[i];
    if (!d) return;
    const score = shownScore(rankKey(modeId, 60, false, lv), d.score);
    if (best && score <= best.score) return;
    best = { who: whoOf(d, anon), team: shownNick(String(d.team || '').slice(0, 30), ''), score, level: lv };
  });
  return best;
}

/**
 * 첫 화면 체험 상자의 '1위 탈환' 줄 (src/hub-demo.js): 이 게임 1분 판에서 나이와 난이도에 상관없이 가장 높은 기록 하나 (투명 모드는 뺀다).
 * 판마다 점수 순 1건을 읽어 보이는 점수(shownScore: 어려울수록 배율이 크다)로 비교한다. 공개 랭킹 문서의 별명·등번호·팀·점수만 쓴다.
 *  - 돌려줌: { who, team, score, level } | null (아직 기록 없음) | undefined (읽을 곳이 없음: Firebase 설정 없음)
 *  - 읽기: 판마다 1건 (게임 하나에 1~3건). 10분 동안 기기에 기억해 같은 게임을 다시 골라도 읽지 않는다. 못 읽으면 throw
 */
export async function readGameTop(modeId, anon = '', storage = globalThis.localStorage) {
  if (!firebaseConfig) return undefined;
  let all = {};
  try { all = JSON.parse(storage?.getItem(TOP_KEY) || '{}') || {}; } catch { all = {}; }
  const hit = all[modeId], now = Date.now();
  if (hit && now - hit.at >= 0 && now - hit.at < TOP_TTL && (hit.rec === null || Number.isFinite(hit.rec?.score))) return hit.rec;
  const { F, db } = await hubDb();
  const snaps = await Promise.all(topLevels(modeId).map((lv) => F.getDocs(F.query(F.collection(db, `scores_${rankKey(modeId, 60, false, lv)}`), F.orderBy('score', 'desc'), F.limit(1)))));
  const rec = pickGameTop(modeId, snaps.map((s) => (s.empty ? null : s.docs[0].data())), anon);
  all[modeId] = { at: now, rec };
  try { storage?.setItem(TOP_KEY, JSON.stringify(all)); } catch { /* 저장이 안 되면 다음에 다시 읽는다 */ }
  return rec;
}

/** 동물 얼굴 그림 (img/rank). 이름과 '동물 선수' 글이 곁에 있어 읽어 주지 않는다 */
function palFace(face) { const img = document.createElement('img'); Object.assign(img, { src: `/img/rank/${face}.svg`, alt: '', width: 64, height: 64 }); return img; }
/** 나이대 한 칸을 그린다. d: 공개 랭킹 문서, 없으면 동물 선수. 돌려줌: 지금 보이는 '누구|점수' (동물 선수면 '') */
export function paintTop(root, li, d, key) {
  const put = (sel, text) => { li.querySelector(sel).textContent = text; }, pal = PALS[li.dataset.top], face = li.querySelector('.h-face');
  li.classList.remove('is-loading');
  li.classList.toggle('is-pal', !d);
  face.classList.toggle('is-real', !!d);
  face.replaceChildren(d ? '1' : palFace(pal.face));
  put('[data-nick]', d ? whoOf(d, root.dataset.anon) : pal.name);
  put('[data-team]', d ? shownNick(String(d.team || '').slice(0, 30), '') : root.dataset.pal); // 팀 이름도 같은 거르기 (걸리면 비움)
  put('[data-score]', `${(d ? shownScore(key, d.score) : pal.score).toLocaleString()} ${root.dataset.pts}`);
  return d ? `${d.uid}|${d.score}` : '';
}
/** 다섯 나이대를 다 읽은 뒤. sigs: 칸마다 paintTop 이 돌려준 것 */
export function settleTop(root, sigs) {
  const $ = (sel) => root.querySelector(sel), pals = sigs.some((v) => !v);
  $('[data-live]').hidden = sigs.every((v) => !v);
  $('[data-pal-note]').hidden = !pals; $('[data-real-note]').hidden = pals;
}

export async function watchWeekTop(root, modeId) {
  if (!firebaseConfig) { // 순위를 읽을 곳이 없으면 '불러오는 중'에 멈추지 않게 '—'
    root.querySelectorAll('li.is-loading').forEach((li) => { li.querySelector('[data-nick]').textContent = '—'; li.classList.remove('is-loading'); });
    return;
  }
  const key = weekKey(modeId);
  const rows = new Map([...root.querySelectorAll('[data-top]')].map((li) => [li.dataset.top, li]));
  const { F, db } = await hubDb();
  const col = F.collection(db, `scores_${key}`);
  const shown = new Map(); // 나이대 -> 지금 보이는 '별명|점수' (바뀌면 반짝), 빈 나이대는 ''
  const $ = (sel) => root.querySelector(sel);
  const settle = () => { if (shown.size === rows.size) settleTop(root, [...shown.values()]); };

  function show(group, d) {
    const li = rows.get(group);
    if (!li) return;
    const sig = paintTop(root, li, d, key), text = (sel) => li.querySelector(sel).textContent;
    if (sig && shown.has(group) && shown.get(group) !== sig) { // 1위가 바뀌었거나 동물 선수의 자리에 첫 기록이 왔다
      li.classList.remove('is-new'); void li.offsetWidth; li.classList.add('is-new');
      $('[data-top-say]').textContent = `${root.dataset.new}${document.documentElement.lang === 'ja' ? '、' : ', '}${li.dataset.age}: ${text('[data-nick]')}, ${text('[data-score]')}`;
    }
    shown.set(group, sig);
  }

  let subs = [];
  const start = () => {
    if (subs.length) return;
    subs = [...rows.keys()].map((g) => F.onSnapshot(
      F.query(col, F.where('ags', '>=', rankIdx(g, 0)), F.where('ags', '<=', rankIdx(g, SCORE_MAX)), F.orderBy('ags', 'desc'), F.limit(1)),
      (snap) => { show(g, snap.empty ? null : snap.docs[0].data()); $('[data-top-fail]').hidden = true; settle(); },
      () => { // 읽지 못하면 '불러오는 중' 칸을 '—' 로 + 한 줄 안내 (도전하기는 그대로)
        $('[data-live]').hidden = true; $('[data-top-fail]').hidden = false;
        root.querySelectorAll('li.is-loading [data-nick]').forEach((n) => { n.textContent = '—'; });
        root.querySelectorAll('li.is-loading').forEach((li) => li.classList.remove('is-loading'));
      },
    ));
  };
  const stop = () => { subs.forEach((un) => un()); subs = []; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (!document.hidden) start();
}

/**
 * 첫 화면 '이번 달 팀 순위' (src/team-rank.js): 챌린지 5개 게임에서 이번 달에 뛴 팀원 중 잘한 5명 점수의 합, 2명 이상 뛴 팀만. 위 TEAMS_SHOWN 팀.
 *  - 실시간 구독이 아니라 한 번 읽고 10분 동안 기기에 기억해 둔다 (읽기: 게임마다 이번 달에 뛴 선수 수만큼, 기억이 있으면 0건)
 *  - 보이는 것: 순위·팀 이름·뛴 인원·점수뿐 (별명 없음). 욕설 같은 팀 이름은 team-rank.js 가 순위에서 뺀다
 *  - 비면 눈사람 팀 한 줄(team-rank.js PAL_TEAM)과 data-teams-empty, 못 읽으면 data-teams-fail (나이대별 1위·도전하기는 그대로)
 */
export async function showMonthTeams(root) {
  const $ = (sel) => root.querySelector(sel);
  const list = $('[data-teams-list]');
  const finish = () => root.removeAttribute('aria-busy');
  let rows = cachedTeams();
  if (!rows) {
    if (!firebaseConfig) { finish(); return; }
    try {
      const { F, db } = await hubDb();
      const since = monthStart();
      rows = teamRanking(await readMonthBoards(F, db, since), { since });
      saveTeams(rows);
    } catch {
      $('[data-teams-fail]').hidden = false;
      finish();
      return;
    }
  }
  const none = !rows.length, shown = none ? [PAL_TEAM] : rows.slice(0, TEAMS_SHOWN);
  list.replaceChildren(...shown.map((r) => {
    const li = document.createElement('li');
    const cell = (tag, cls, text) => { const el = document.createElement(tag); el.className = cls; el.textContent = text; li.append(el); };
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0); // 기억해 둔 값이 숫자가 아니면 0
    cell('span', none ? 'h-face' : 'h-teams-rank', none ? '' : String(n(r.rank)));
    if (none) li.firstChild.append(palFace(r.face));
    cell('b', 'h-teams-name', String(r.name ?? ''));
    cell('span', 'h-teams-players', none ? root.dataset.pal : root.dataset.players.replace('{n}', String(n(r.players)))); // '눈사람 팀' 표시는 이름과 다른 칸에: 이름이 길어 잘려도 늘 보이게
    cell('span', 'h-teams-score', `${n(r.score).toLocaleString()} ${root.dataset.pts}`);
    if (none) li.className = 'is-pal'; else if (n(r.rank) <= 3) li.className = `is-top${n(r.rank)}`;
    return li;
  }));
  list.hidden = false;
  $('[data-teams-empty]').hidden = !none;
  finish();
}
