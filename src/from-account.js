// 계정에 쌓인 기록으로 이 사람 칸(mine.js) 채우기 (2026-12-25): 형제와 같이 쓰는 기기나 새 기기에서 로그인해도 별과 메달이 비어 보이지 않게.
// 서버에는 점수, 판 수, 날짜마다의 시간만 있다. 그것으로 알 수 있는 것만 채운다: 별, 연습한 날과 시간, 해 본 게임, 거기서 나오는 배지, 최고 기록.
// 이미 있는 것보다 줄이지 않으니 여러 번 불러도 같다. 유니폼, 자석, 코스 완주, 콤보는 계정에 저장된 방에서 온다 (room-save.js)
import { keyInfo } from './activity.js';
import { ABILITIES, monthBests } from './ability.js';
import { addDays, loadDaily } from './daily.js';
import { fillLog, weekKeys } from './practice.js';
import { fillProgress } from './progress.js';
import { loadStars, saveStars, starsOfKey, totalStars } from './stars.js';
import { saveBest } from './storage.js';
import { mine } from './mine.js';

const FILLED = 'puck-trainer.filled.v1';
/** 한 주에 가장 많이 연습한 날 수 */
function bestWeek(days) {
  const n = {}; for (const d of days) { const w = weekKeys(new Date(`${d}T12:00`).getTime())[0]; n[w] = (n[w] || 0) + 1; }
  return Math.max(0, ...Object.values(n));
}
/** act: 활동 기록 (activity.js), best: 랭킹에 남은 내 최고 기록 [{ mode, score, at }] (아직 안 읽었으면 없음). 새로 채운 것이 있으면 true */
export function fillFromAccount(act, best = null, store = mine, now = Date.now()) {
  const played = Object.entries(act.days).filter(([, d]) => d.n > 0).sort(([a], [b]) => (a < b ? -1 : 1)), days = played.map(([d]) => d);
  let more = false, scored = false;
  for (const month of Object.values(monthBests(act, best || []))) for (const [key, raw] of Object.entries(month)) {
    const { modeId, level } = keyInfo(key), n = ABILITIES.some((a) => modeId in a.games) ? starsOfKey(key, raw) : 0; scored = true; // 없앤 게임의 별은 세지 않는다
    if (n && saveStars(modeId, level, n, store).gained) more = true;
  }
  if (addDays(days, store, now)) more = true;
  if (fillLog(played, store)) more = true;
  const stars = loadStars(store), ctx = { totalStars: totalStars(stars), days: loadDaily(store, now).days.length, week: bestWeek(days) };
  if (fillProgress({ plays: scored ? act.totals.games : 0, games: Object.keys(act.totals.modes), any3: Object.values(stars).includes(3) }, ctx, store)) more = true;
  if (best && !store.getItem(FILLED)) { // 최고 기록은 처음 한 번만: 설정에서 지운 것을 되살리지 않게
    for (const r of best) if (r.score > 0) saveBest(r.mode, r.score, store);
    store.setItem(FILLED, '1');
  }
  return more;
}
