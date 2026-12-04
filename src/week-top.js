// 첫 화면 노란 띠(이번 주 챌린지)의 나이대별 1위: 이번 주 게임 랭킹(scores_<랭킹 키>)에서 나이대마다 가장 높은 기록 하나.
// Firestore 실시간 구독(onSnapshot)이라 누가 1위를 깨면 새로 고치지 않아도 바로 바뀐다.
//  - 나이대 안의 순위는 기록 문서의 순위 색인 칸 ags('U12|1000001234')의 범위로 찾는다 (account.js rankIdx, 기본 색인만)
//  - 읽기: 시작할 때 나이대마다 1건 + 1위가 바뀔 때마다 1건. 노란 띠가 화면에 들어올 때 시작하고 탭이 숨으면 멈춘다
//  - 보이는 것: 공개 랭킹 문서의 별명·등번호·팀·점수뿐 (로그인 아이디·정확한 나이는 공개 문서에 없다)
import { firebaseConfig } from './firebase-config.js';
import { enableAppCheck } from './app-check.js';
import { rankKey, shownScore } from './game.js';
import { rankIdx, SCORE_MAX } from './account.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';

/** 이번 주 게임의 랭킹 키: 1분·보통·투명 아님 (도전 링크 ?ch=게임.60.normal 과 같은 판) */
export const weekKey = (modeId) => rankKey(modeId, 60, false, 'normal');

/** 화면에 보일 이름: 별명 + 등번호 (#9) */
export const whoOf = (d) => `${String(d.nick || '').slice(0, 12)}${Number.isInteger(d.number) ? ` #${d.number}` : ''}`;

export async function watchWeekTop(root, modeId) {
  if (!firebaseConfig) return;
  const key = weekKey(modeId);
  const rows = new Map([...root.querySelectorAll('[data-top]')].map((li) => [li.dataset.top, li]));
  const [{ initializeApp, getApps }, F] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore.js`)]);
  const app = getApps().find((a) => a.name === 'hub') || initializeApp(firebaseConfig, 'hub');
  await enableAppCheck(app);
  const db = F.getFirestore(app);
  const col = F.collection(db, `scores_${key}`);
  const shown = new Map(); // 나이대 -> 지금 보이는 '별명|점수' (바뀌면 반짝)

  function show(group, d) {
    const li = rows.get(group);
    if (!li) return;
    const nick = li.querySelector('[data-nick]'), team = li.querySelector('[data-team]'), score = li.querySelector('[data-score]');
    li.classList.toggle('is-empty', !d);
    if (!d) { nick.textContent = root.dataset.empty; team.textContent = ''; score.textContent = ''; shown.set(group, ''); return; }
    const sig = `${d.uid}|${d.score}`;
    nick.textContent = whoOf(d);
    team.textContent = String(d.team || '').slice(0, 30);
    score.textContent = `${shownScore(key, d.score).toLocaleString()} ${root.dataset.pts}`;
    if (shown.get(group) && shown.get(group) !== sig) { li.classList.remove('is-new'); void li.offsetWidth; li.classList.add('is-new'); }
    shown.set(group, sig);
  }

  let subs = [];
  const start = () => {
    if (subs.length) return;
    subs = [...rows.keys()].map((g) => F.onSnapshot(
      F.query(col, F.where('ags', '>=', rankIdx(g, 0)), F.where('ags', '<=', rankIdx(g, SCORE_MAX)), F.orderBy('ags', 'desc'), F.limit(1)),
      (snap) => { show(g, snap.empty ? null : snap.docs[0].data()); root.querySelector('[data-live]').hidden = false; },
      () => { root.querySelector('[data-live]').hidden = true; }, // 읽지 못하면 '—' 그대로
    ));
  };
  const stop = () => { subs.forEach((un) => un()); subs = []; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (!document.hidden) start();
}
