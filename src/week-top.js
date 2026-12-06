// 첫 화면 노란 띠(이번 달 챌린지)의 나이대별 1위: 이번 달 게임 랭킹(scores_<랭킹 키>)에서 나이대마다 가장 높은 기록 하나.
// Firestore 실시간 구독(onSnapshot)이라 누가 1위를 깨면 새로 고치지 않아도 바로 바뀐다.
//  - 나이대 안의 순위는 기록 문서의 순위 색인 칸 ags('U12|1000001234')의 범위로 찾는다 (account.js rankIdx, 기본 색인만)
//  - 읽기: 시작할 때 나이대마다 1건 + 1위가 바뀔 때마다 1건. 노란 띠가 화면에 들어올 때 시작하고 탭이 숨으면 멈춘다
//  - 보이는 것: 공개 랭킹 문서의 별명·등번호·팀·점수뿐 (로그인 아이디·정확한 나이는 공개 문서에 없다).
//    욕설 같은 별명은 '선수 #등번호'로 가린다 (src/nick-guard.js)
//  - 다섯 나이대가 다 비면 목록 대신 한 줄(data-top-all)과 '실시간' 숨김, 못 읽으면 data-top-fail. 1위가 바뀔 때만 숨은 알림(data-top-say)
// 그 아래 '이번 달 팀 순위'(showMonthTeams)도 여기서 그린다 — 계산은 src/team-rank.js
import { firebaseConfig } from './firebase-config.js';
import { enableAppCheck } from './app-check.js';
import { rankKey, shownScore } from './game.js';
import { rankIdx, SCORE_MAX } from './account.js';
import { shownNick } from './nick-guard.js';
import { teamRanking, readMonthBoards, monthStart, cachedTeams, saveTeams } from './team-rank.js';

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
  /** 다섯 나이대를 다 읽은 뒤: 다 비면 한 줄로 접고 '실시간'을 숨긴다 */
  const settle = () => {
    if (shown.size < rows.size) return;
    const quiet = [...shown.values()].every((v) => !v);
    root.classList.toggle('is-quiet', quiet);
    $('[data-top-all]').hidden = !quiet;
    $('[data-live]').hidden = quiet;
  };

  function show(group, d) {
    const li = rows.get(group);
    if (!li) return;
    const nick = li.querySelector('[data-nick]'), team = li.querySelector('[data-team]'), score = li.querySelector('[data-score]');
    li.classList.remove('is-loading');
    li.classList.toggle('is-empty', !d);
    if (!d) { nick.textContent = root.dataset.empty; team.textContent = ''; score.textContent = ''; shown.set(group, ''); return; }
    const sig = `${d.uid}|${d.score}`;
    nick.textContent = whoOf(d, root.dataset.anon);
    team.textContent = shownNick(String(d.team || '').slice(0, 30), ''); // 팀 이름도 같은 거르기 (걸리면 비움)
    score.textContent = `${shownScore(key, d.score).toLocaleString()} ${root.dataset.pts}`;
    if (shown.get(group) && shown.get(group) !== sig) {
      li.classList.remove('is-new'); void li.offsetWidth; li.classList.add('is-new');
      $('[data-top-say]').textContent = `${root.dataset.new}${document.documentElement.lang === 'ja' ? '、' : ', '}${li.dataset.age}: ${nick.textContent}, ${score.textContent}`;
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
 * 첫 화면 '이번 달 팀 순위' (src/team-rank.js): 챌린지 6개 게임에서 이번 달에 뛴 팀원 중 잘한 5명 점수의 합, 2명 이상 뛴 팀만. 위 TEAMS_SHOWN 팀.
 *  - 실시간 구독이 아니라 한 번 읽고 10분 동안 기기에 기억해 둔다 (읽기: 게임마다 이번 달에 뛴 선수 수만큼, 기억이 있으면 0건)
 *  - 보이는 것: 순위·팀 이름·뛴 인원·점수뿐 (별명 없음). 욕설 같은 팀 이름은 team-rank.js 가 순위에서 뺀다
 *  - 비면 data-teams-empty, 못 읽으면 data-teams-fail (나이대별 1위·도전하기는 그대로)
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
  const shown = rows.slice(0, TEAMS_SHOWN);
  list.replaceChildren(...shown.map((r) => {
    const li = document.createElement('li');
    const cell = (tag, cls, text) => { const el = document.createElement(tag); el.className = cls; el.textContent = text; li.append(el); };
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0); // 기억해 둔 값이 숫자가 아니면 0
    cell('span', 'h-teams-rank', String(n(r.rank)));
    cell('b', 'h-teams-name', String(r.name ?? ''));
    cell('span', 'h-teams-players', root.dataset.players.replace('{n}', String(n(r.players))));
    cell('span', 'h-teams-score', `${n(r.score).toLocaleString()} ${root.dataset.pts}`);
    if (n(r.rank) <= 3) li.className = `is-top${n(r.rank)}`;
    return li;
  }));
  list.hidden = !shown.length;
  $('[data-teams-empty]').hidden = shown.length > 0;
  finish();
}
