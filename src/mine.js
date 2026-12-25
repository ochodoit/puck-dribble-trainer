// 사람마다 따로 두는 칸 (2026-12-25 운영자: 한 기기에서 아이디 둘을 번갈아 쓰면 유니폼과 방이 똑같았다)
// 유니폼, 방, 별, 배지, 도장, 최고 기록처럼 '누가 했나'가 있는 것은 모두 여기로 읽고 쓴다.
// 손님은 예전 이름(key) 그대로, 로그인한 사람은 key@계정. 카메라와 퍽 등록, 언어, 난이도처럼 기기의 것은 localStorage 에 바로 둔다
const WHO = 'puck-trainer.who.v1', OWNERS = 'puck-trainer.old-owners.v1';
/** 사람마다 따로인 것 모두. 새로 만들면 여기에도 적는다: 가입할 때 이 목록대로 옮긴다 (빠뜨리면 test/who.mjs 가 알려 준다) */
export const MINE = ['jersey', 'jersey-at', 'room', 'stars', 'progress', 'locker', 'touch', 'grow', 'next', 'week', 'daily', 'ghost', 'ghostRef', 'scores', 'filled'].map((k) => `puck-trainer.${k}.v1`);

let id = null; // 지금 누구의 칸인가: 계정 id, 손님은 ''. null = 아직 안 봤다
/** 계정을 불러오기 전이나 안내 페이지(/jersey/)에서는 지난번에 적어 둔 사람 */
export function whoAmI() {
  if (id === null) try { id = globalThis.localStorage.getItem(WHO) || ''; } catch { id = ''; }
  return id;
}
const slot = (key) => (whoAmI() ? `${key}@${whoAmI()}` : key);
/** localStorage 처럼 쓴다 */
export const mine = {
  getItem: (key) => globalThis.localStorage?.getItem(slot(key)) ?? null,
  setItem: (key, v) => globalThis.localStorage?.setItem(slot(key), v),
  removeItem: (key) => globalThis.localStorage?.removeItem(slot(key)),
};

/** 꾸민 것(유니폼, 자석, 카드)을 바꾼 때. 기기마다 시계가 달라도, 고치기 전 것(was)보다는 늘 나중이다 (room-save.js 가 나중 것을 고른다) */
export const changedAt = (was = 0) => Math.max(Date.now(), (Number(was) || 0) + 1);

/** 나누기 전에 이 기기에서 로그인해 쓴 아이디들 (main.js tidyMyPublic 이 계정마다 한 번 남긴 표시) */
const usedHere = (ls) => Array.from({ length: ls.length }, (_, i) => /^puck-trainer\.tidy-public\.v1\.(.+)\.[01]$/.exec(ls.key(i))?.[1]).filter(Boolean);
/**
 * 지금 누구인지 알려 준다 (main.js: 계정을 불러왔을 때, 로그인, 로그아웃, 가입). 다른 사람이 됐으면 true.
 * joined: 방금 새로 가입했다 -> 손님으로 모은 것을 그대로 가져간다. 있던 아이디로 로그인하면 아무것도 옮기지 않는다 (손님 방은 손님 것).
 * 나누기 전(2026-12-25)에 이 기기에 섞여 쌓인 것은 그때 로그인해 있던 아이디가 이어받는다. 로그아웃해 있었으면 이 기기에서 쓰던 아이디 가운데 먼저 들어온 하나
 */
export function setWho(who, joined = false) {
  const was = whoAmI(), ls = globalThis.localStorage; id = who;
  try {
    const known = ls.getItem(OWNERS), old = known === null ? usedHere(ls) : JSON.parse(known);
    const heir = !!who && (known === null || old.includes(who) || (joined && !old.length));
    if (heir) for (const k of MINE) { const v = ls.getItem(k); if (v !== null) { ls.setItem(slot(k), v); ls.removeItem(k); } }
    if (heir || known === null) ls.setItem(OWNERS, JSON.stringify(heir ? [] : old));
    if (ls.getItem(WHO) !== who) ls.setItem(WHO, who);
  } catch { /* 저장을 막은 브라우저: 이번 방문만 */ }
  return who !== was;
}
