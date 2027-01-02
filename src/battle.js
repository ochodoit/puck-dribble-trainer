// 나라 대항 (2027-01-02, 카메라 없는 미니게임이 함께 쓴다): 나라마다 그달 최고 기록의 평균. 이름과 계정은 쓰지 않는다
//  - battle/{게임}-{연월} : 나라마다 사람 수(KRn)와 기록 합(KRs)만. 누구나 읽는다 (볼 때마다 읽기 1건)
//  - battle/{게임}-{연월}/players/{임시 번호} : { c 나라, s 그달 최고 기록, t 시각 }. 본인만 읽는다. 한 사람이 여러 번 해도 가장 좋은 기록 하나만 센다
//  - 두 문서는 한 묶음으로만 바뀐다: 합계가 내 기록이 바뀐 만큼만 움직였는지 firestore.rules battleOk 가 본다
//  - 임시 번호는 익명 로그인으로 따로 받는다 (회원 계정과 잇지 않는다). Firebase SDK 없이 REST 만 써서 가볍다
//  - 달이 바뀌면 새로 시작 (한국 시각). 지난달 players 는 운영자 창을 열 때 지운다 (account-firebase.js purgeOldBattle)
import { firebaseConfig } from './firebase-config.js';
import { appCheckHeaders } from './app-check.js';

export const TEAMS = ['KR', 'JP', 'US', 'CA', 'XX'];
export const MIN_PLAYERS = 3; // 이만큼 모이면 순위가 정해진다
export const BATTLES = { reaction: { min: 120, max: 999 }, lab: { min: 120, max: 999 } }; // firestore.rules battleOk 와 같게. lab: 실제 서버 시험용 (화면에 안 나온다)
const KEY = 'puck.battle.v1';

/** 이번 판의 이름: 한국 시각의 연월 */
export function roundOf(game, now = Date.now()) { const d = new Date(now + 9 * 3600e3); return `${game}-${d.getUTCFullYear() * 100 + d.getUTCMonth() + 1}`; }
/** 이번 달과 마지막 날 (한국 시각) */
export function monthOf(now = Date.now()) { const d = new Date(now + 9 * 3600e3), m = d.getUTCMonth(); return { m: m + 1, last: new Date(Date.UTC(d.getUTCFullYear(), m + 1, 0)).getUTCDate() }; }
/** 읽은 합계 -> 나라 줄 (순위 있는 나라부터, 평균이 빠른 순). rank: 사람이 모자라면 0 */
export function standings(sum = {}) {
  const rows = TEAMS.map((c) => { const n = Math.max(0, sum[`${c}n`] || 0); return { c, n, avg: n ? (sum[`${c}s`] || 0) / n : null }; });
  const ok = (r) => r.n >= MIN_PLAYERS;
  rows.sort((a, b) => ok(b) - ok(a) || (ok(a) ? a.avg - b.avg : b.n - a.n) || TEAMS.indexOf(a.c) - TEAMS.indexOf(b.c));
  let rank = 0, prev = null;
  rows.forEach((r, i) => { if (!ok(r)) { r.rank = 0; return; } const a = Math.round(r.avg); rank = a === prev ? rank : i + 1; prev = a; r.rank = rank; });
  return rows;
}

const P = firebaseConfig?.projectId, K = firebaseConfig?.apiKey;
const ROOT = `projects/${P}/databases/(default)/documents`, DOCS = `https://firestore.googleapis.com/v1/${ROOT}`;
const num = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, Number(v.integerValue ?? v.doubleValue ?? 0)]));
const int = (n) => ({ integerValue: String(n) });

export class Battle {
  constructor(game, { fetchFn = (...a) => fetch(...a), store = null, now = () => Date.now() } = {}) { Object.assign(this, { game, fetchFn, store, now }); this.sum = null; this.mem = null; }
  get round() { return roundOf(this.game, this.now()); }
  _load() { try { return JSON.parse(this.store?.getItem(KEY)) || this.mem || {}; } catch { return this.mem || {}; } }
  _save(v) { this.mem = v; try { this.store?.setItem(KEY, JSON.stringify(v)); } catch { /* 사생활 보호 모드: 이 창에서만 기억 */ } }
  /** 내가 고른 나라와 이번 달 올린 기록. 아직이면 null */
  mine() { const r = this._load().rounds?.[this.round]; return r && TEAMS.includes(r.c) ? r : null; }
  /** 지난번에 고른 나라 */
  lastTeam() { const c = this._load().c; return TEAMS.includes(c) ? c : null; }

  async _ask(url, opt = {}) {
    const r = await this.fetchFn(url, { ...opt, headers: { ...(opt.headers || {}), ...(url.startsWith(DOCS) ? await appCheckHeaders() : {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(`battle ${r.status}`), { status: r.status });
    return j;
  }
  async read() {
    try { this.sum = num((await this._ask(`${DOCS}/battle/${this.round}?key=${K}`)).fields); } catch (e) { if (e.status !== 404) throw e; this.sum = {}; }
    return standings(this.sum);
  }
  /** 임시 번호로 들어가기: 있던 번호를 이어 쓰고, 지워졌으면 새로 */
  async _login() {
    const v = this._load(), json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (this.tok && this.tok.until > this.now()) return this.tok;
    const keep = (uid, id, refresh, secs, fresh) => { this._save({ ...this._load(), u: uid, r: refresh }); return (this.tok = { uid, id, fresh, until: this.now() + (Number(secs) - 120) * 1000 }); };
    if (v.r) {
      try { const j = await this._ask(`https://securetoken.googleapis.com/v1/token?key=${K}`, json({ grant_type: 'refresh_token', refresh_token: v.r })); return keep(j.user_id, j.id_token, j.refresh_token, j.expires_in, false); }
      catch (e) { if (e.status !== 400) throw e; } // 400: 오래 안 와서 지워진 번호
    }
    const j = await this._ask(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${K}`, json({ returnSecureToken: true }));
    return keep(j.localId, j.idToken, j.refreshToken, j.expiresIn, true);
  }
  /** 기록 올리기. 반환 { rows, first (이번 달 처음), sent (이번에 올렸나), n (우리 팀에서 몇 번째: 처음일 때만), c } */
  async join(c, s) {
    const { min, max } = BATTLES[this.game];
    if (!TEAMS.includes(c) || !Number.isInteger(s) || s < min || s > max) throw new Error('battle range');
    const round = this.round, t = await this._login(), auth = { Authorization: `Bearer ${t.id}` }, me = `${ROOT}/battle/${round}/players/${t.uid}`;
    let was = null;
    if (!t.fresh) { try { const d = (await this._ask(`https://firestore.googleapis.com/v1/${me}?key=${K}`, { headers: auth })).fields; was = { c: d.c.stringValue, s: Number(d.s.integerValue) }; } catch (e) { if (e.status !== 404) throw e; } }
    const keep = (r) => { const v = this._load(); this._save({ ...v, c: r.c, rounds: { [round]: r } }); };
    if (was && was.s <= s) { keep(was); return { rows: await this.read(), first: false, sent: false, n: 0, c: was.c }; }
    const team = was ? was.c : c, add = (k, n) => ({ fieldPath: team + k, increment: int(n) });
    const j = await this._ask(`${DOCS}:commit?key=${K}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify({ writes: [
      { update: { name: me, fields: { c: { stringValue: team }, s: int(s) } }, currentDocument: { exists: Boolean(was) }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] },
      { transform: { document: `${ROOT}/battle/${round}`, fieldTransforms: was ? [add('s', s - was.s)] : [add('n', 1), add('s', s)] } },
    ] }) });
    keep({ c: team, s }); t.fresh = false;
    const n = was ? 0 : Number(j.writeResults?.[1]?.transformResults?.[0]?.integerValue || 0);
    return { rows: await this.read(), first: !was, sent: true, n, c: team };
  }
}
