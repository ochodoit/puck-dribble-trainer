// 팀 대항 순위 (이번 달): 코치·팀이 함께 쓰게 만드는 장치. 첫 화면(이번 달 챌린지 아래, week-top.js)과
// /play/ 랭킹 창의 '이번 달 팀 순위'(main.js, account.js·account-firebase.js teamBoard)가 같이 쓴다.
//  - 기간: 이번 달 1일 0시(기기 시각)부터. 기록 문서의 마지막 쓰기 시각 t 가 그 뒤면 '이번 달에 뛴 선수'
//    (t 는 서버 시각. 최고 기록을 못 넘은 판도 판수를 쓸 때 바뀐다 — 10판마다·화면을 떠날 때, account.js PLAYS_FLUSH)
//  - 게임: 이번 달 챌린지 5개 게임의 1분·보통 랭킹 (CHALLENGE_MODES = tools/hub-content.mjs MONTHLY_MODES, 같은 순서)
//  - 선수 점수: 이번 달에 뛴 챌린지 게임 중 가장 좋은 '보이는 점수' 하나 (game.js shownScore: 게임끼리 같은 기준으로 맞춘 점수).
//    랭킹 문서는 게임마다 최고 기록 하나뿐이라, 예전에 세운 최고 기록도 이번 달에 다시 뛰면 들어간다
//  - 팀 점수: 잘한 5명(TEAM_TOP) 점수의 합. 5명이 안 되면 빈자리는 0점. 2명(TEAM_MIN) 이상 뛴 팀만 오른다
//  - 팀 묶기(teamKey): NFKC·소문자로 바꾸고 띄어쓰기·기호를 뺀 글자가 같으면 같은 팀 ('서울 유스' = '서울유스', 'Boston Jr.' = 'boston jr').
//    나라는 보지 않는다 (랭킹의 '내 팀'과 같음). 보이는 이름은 팀원이 가장 많이 쓴 글자 그대로
//  - 거르기: 팀 이름이 nick-guard.js badNick 에 걸리면 그 선수는 어느 팀에도 넣지 않는다 (팀 줄 자체가 안 보임)
//  - 아이 개인정보: 결과에는 팀 이름·점수·뛴 인원만 (별명·uid·나이 없음). 기기에 기억하는 것도 이 결과뿐
//  - 읽기: 게임마다 이번 달에 뛴 선수 수만큼 (게임당 최대 TEAM_READ_MAX, 빈 게임도 1건). 10분 동안 기기에 기억해 두고 다시 읽지 않는다
import { badNick } from './nick-guard.js';
import { rankKey, shownScore } from './game.js';

/** 이번 달 챌린지 게임 (매달 1일에 이 순서로 다음 게임, src/hub.js challengeMonth) */
export const CHALLENGE_MODES = ['arcade', 'quick', 'wide', 'reaction', 'figure8']; // 퍽 피하기는 2026-12-19 뺌
/** 팀 점수에 들어가는 사람 수 (잘한 순) */
export const TEAM_TOP = 5;
/** 순위에 오르는 최소 인원 (이번 달에 뛴 팀원) */
export const TEAM_MIN = 2;
/** 게임마다 읽는 기록 문서 최대 수 */
export const TEAM_READ_MAX = 500;
/** 기기에 기억해 두는 시간 */
export const TEAM_TTL = 10 * 60 * 1000;
const CACHE_KEY = 'puck-trainer.teams.v1';

/**
 * 아직 기록이 없는 자리를 지키는 동물 선수와 눈사람 팀 (2026-12-25 운영자: 나이대별 1위와 팀 순위가 비어 보이지 않게 하나씩).
 * 지어낸 아이를 진짜처럼 보이게 하지 않는다: 줄마다 동물 얼굴(img/rank)과 '동물 선수'(tools/hub-content.mjs topPal)를 함께 보인다.
 * 저장하지 않고 순위에도 세지 않으며, 진짜 기록이 하나라도 있으면 그 자리에서 비킨다. 점수는 보이는 점수로 별 1개(40점)부터 별 3개(100점) 조금 위까지, 팀은 다섯을 더한 것
 */
export const PALS = { U8: { name: 'penguin08', face: 'penguin', score: 40 }, U10: { name: 'owl_10', face: 'owl', score: 60 }, U12: { name: 'husky12', face: 'husky', score: 80 }, U14: { name: 'reindeer14', face: 'reindeer', score: 100 }, U16: { name: 'polarbear16', face: 'bear', score: 120 } };
export const PAL_TEAM = { rank: 1, name: 'snowmen', face: 'snowman', score: Object.values(PALS).reduce((sum, p) => sum + p.score, 0) };
/** 챌린지 게임의 랭킹 키: 1분·보통·투명 아님 (week-top.js weekKey 와 같음) */
export const challengeKey = (id) => rankKey(id, 60, false, 'normal');
/** 팀 묶음 값: NFKC·소문자, 띄어쓰기와 기호(따옴표·백틱은 \u 로 적음: 번역 검사가 문자열로 읽지 않게)를 뺀다 */
export const teamKey = (name) => String(name ?? '').normalize('NFKC').toLowerCase()
  .replace(/[\s.,·・_\-'‘’"“”`~!?()[\]{}&+/\\|:;]+/g, '');
/** 이번 달 1일 0시 (기기 시각, ms) */
export const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1).getTime();
/** 'YYYY-MM' (기억해 둔 결과가 이번 달 것인지 볼 때) */
export const monthId = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/** 기록 문서의 마지막 쓰기 시각(ms): Firestore Timestamp·숫자 모두. 없으면 기록 시각 at */
export function wroteAt(d) {
  const t = d?.t;
  if (t && typeof t.toMillis === 'function') return t.toMillis();
  const n = Number(t ?? d?.at);
  return Number.isFinite(n) ? n : 0;
}

/**
 * 팀 순위 계산. boards = { 랭킹 키: [기록 문서…] } (챌린지 게임들), since = 이번 달 시작(ms).
 * 반환: [{ rank, name, score, players }] 점수 높은 순 (같으면 뛴 인원 많은 순, 그다음 이름 순). 점수·인원이 같으면 같은 순위
 */
export function teamRanking(boards, { since = monthStart(), top = TEAM_TOP, min = TEAM_MIN } = {}) {
  const best = new Map(); // uid -> { score, team, at } (선수 한 명은 한 번만: 게임 중 가장 좋은 점수, 가장 최근 문서의 팀)
  for (const [key, docs] of Object.entries(boards || {})) {
    for (const d of docs || []) {
      if (!d || typeof d.uid !== 'string' || !d.uid) continue;
      const at = wroteAt(d);
      if (at < since) continue;
      const score = shownScore(key, d.score);
      const p = best.get(d.uid);
      if (!p) { best.set(d.uid, { score, team: d.team, at }); continue; }
      if (score > p.score) p.score = score;
      if (at > p.at) { p.at = at; p.team = d.team; }
    }
  }
  const teams = new Map(); // 묶음 값 -> { scores, names: 글자 -> { n, best } }
  for (const p of best.values()) {
    const name = String(p.team ?? '').trim().slice(0, 30);
    const k = teamKey(name);
    if (!k || badNick(name)) continue;
    let t = teams.get(k);
    if (!t) teams.set(k, (t = { scores: [], names: new Map() }));
    t.scores.push(p.score);
    const nm = t.names.get(name) || { n: 0, best: 0 };
    nm.n += 1;
    nm.best = Math.max(nm.best, p.score);
    t.names.set(name, nm);
  }
  const rows = [];
  for (const t of teams.values()) {
    if (t.scores.length < min) continue;
    t.scores.sort((a, b) => b - a);
    const score = t.scores.slice(0, top).reduce((s, x) => s + x, 0);
    const [name] = [...t.names.entries()].sort((a, b) => b[1].n - a[1].n || b[1].best - a[1].best || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))[0];
    rows.push({ name, score, players: t.scores.length });
  }
  rows.sort((a, b) => b.score - a.score || b.players - a.players || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  let rank = 0, last = null;
  return rows.map((r, i) => {
    const sig = `${r.score}|${r.players}`;
    if (sig !== last) { rank = i + 1; last = sig; }
    return { rank, ...r };
  });
}

/** 순위에서 이 팀 이름의 줄 (띄어쓰기·대소문자 무시). 없으면 null */
export const findTeam = (rows, team) => { const k = teamKey(team); return (k && rows.find((r) => teamKey(r.name) === k)) || null; };

/**
 * 이번 달에 뛴 기록 문서를 챌린지 게임마다 읽는다. F = Firestore 모듈(firebase-firestore.js), db = Firestore.
 * 칸 하나(t)의 범위라 기본 색인으로 된다. 반환 { 랭킹 키: [문서 데이터…] }
 */
export async function readMonthBoards(F, db, since = monthStart(), modes = CHALLENGE_MODES) {
  const keys = modes.map(challengeKey);
  const snaps = await Promise.all(keys.map((k) => F.getDocs(F.query(F.collection(db, `scores_${k}`), F.where('t', '>=', new Date(since)), F.limit(TEAM_READ_MAX)))));
  return Object.fromEntries(keys.map((k, i) => [k, snaps[i].docs.map((d) => d.data())]));
}

/** 기억해 둔 이번 달 팀 순위 (10분 안·같은 달). 없으면 null */
export function cachedTeams(storage = globalThis.localStorage, now = Date.now()) {
  try {
    const c = JSON.parse(storage?.getItem(CACHE_KEY) || 'null');
    if (!c || c.month !== monthId(new Date(now)) || !(now - c.at >= 0 && now - c.at < TEAM_TTL) || !Array.isArray(c.rows)) return null;
    return c.rows;
  } catch { return null; }
}
/** 이번 달 팀 순위를 기억해 둔다 (팀 이름·점수·인원뿐) */
export function saveTeams(rows, storage = globalThis.localStorage, now = Date.now()) {
  try { storage?.setItem(CACHE_KEY, JSON.stringify({ month: monthId(new Date(now)), at: now, rows: rows.slice(0, 100) })); } catch { /* 저장 불가: 다음에 다시 읽을 뿐 */ }
}
/** 기억해 둔 팀 순위를 버린다 (내 기록이 올라 순위가 바뀌었을 때) */
export function dropTeams(storage = globalThis.localStorage) { try { storage?.removeItem(CACHE_KEY); } catch { /* 저장 불가 */ } }
