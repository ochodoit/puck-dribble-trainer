// 온라인 계정·랭킹 (Firebase Auth + Firestore). firebase-config.js 가 채워졌을 때만 로드됨.
// 로그인 = 아이디 + 비밀번호(8자 이상, 영문+숫자), 랭킹에 보이는 이름 = 별명 (따로 정함. 별명은 공개되므로 로그인에 쓰지 않는다).
// 아이디 -> 가상 이메일 id.<아이디>@<이 프로젝트의 Firebase 도메인>, 비밀번호 -> Firebase Auth 비밀번호.
// 예전 계정(별명 + 숫자 6자리): 로그인 주소가 u-<별명 hex>@<도메인> (더 예전은 @puck-trainer.app).
//   별명 + 예전 비밀번호로 로그인하면 아이디·새 비밀번호를 만들 때까지 로그인 전으로 둔다 (needsUpgrade, upgradeLogin).
//   로그인 주소를 아이디 주소로 바꾸지 못하면(프로젝트 설정) ids/{아이디} 에 적힌 예전 주소로 로그인한다.
// 비밀번호를 잊으면: 보호자 메일을 연결한 계정은 그 메일로 다시 정한다 (linkEmail, sendReset). 아니면 가상 이메일이라 메일을 받을 수 없어 운영자가 tools/admin/reset-password.mjs 로 임시 비밀번호를 주고
//   users/{uid}.tempPw = true 를 적는다. 그 계정은 로그인한 뒤 새 비밀번호를 정할 때까지 로그인 전으로 둔다 (resetTempPassword).
// 컬렉션: users/{uid} 프로필(= 정회원), nicks/{nickLower} 별명 고유성, ids/{아이디} 아이디 고유성·로그인 주소, scores_{mode}/{uid} 모드별 최고 기록,
//         codes/{CODE} 가입 코드(오픈베타·1회용·회원의 초대 코드), meta/members 회원 수(정회원 번호), config/site 게스트 안내·베타 종료일,
//         config/lottery 의견 추첨 결과, visibility/{날짜} 노출 점검 기록(운영자만), admins/{uid} 운영자(콘솔에서 만듦),
//         feedback/{uid} 개발자에게 (베타 종료일 전에 보내면 3개월 이용권 추첨 대상),
//         clipReports/{uid}_{0~2} (+ parts/{0~3}) 플레이어가 보낸 인식 장면 (장면 보내기에 동의한 회원만, clip-report.js),
//         activity/{uid} 활동 기록(activity.js), rooms/{uid} 내 방(room-save.js): 본인만
import { validateProfile, ageGroupOf, matches, jerseyOf, normCode, CODE_RE, codeStatus, codeInfo, makeCode, toMs, NOT_READY, betaState, isActiveMember, isBetaUser, LAPSED, validateFeedback, validateEdit, INVITE_MAX, COUPON_MONTHS, SCORE_MAX, RANK_FIELDS, rankGroup, rankIdx, rankIdxFields, activeFilters, competitionRanks, publicAuthor, teamShown, LOGIN_ID_RE, NICK_RE, normLoginId, validateLoginId, validateNewPassword, BAD_LOGIN_MSG, USE_ID_MSG, ID_TAKEN, NEED_TEMP_MSG, SAME_PW_MSG, RELOGIN_MSG, PendingPlays, PLAYS_FLUSH, PLAYS_STEP_MAX, guardianEdit, FREE_FOREVER } from './account.js';
import { cleanActivity, addActivity } from './activity.js';
import { refOf, ABILITY_MIN_GROUP, TOP_SHARE } from './ability.js';
import {
  clipConsent, chooseSlot, clipHead, makeRev, validClipReport, clipTextOf, needsGuardian, CLIP_SLOTS, CLIP_MAX_PARTS, CLIP_LIST_MAX, CLIP_KEEP_DAYS, CLIP_OFF_MSG,
} from './clip-report.js';
/** 운영자가 한 묶음에 지우는 장면 수: 장면 하나 = 문서 5개(머리 + 조각 4), 지우기마다 규칙이 운영자 문서를 한 번 본다 — 묶음당 20번 아래로 */
const CLIP_DEL_BATCH = 4;

import { enableAppCheck } from './app-check.js';
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';
const normNick = (n) => String(n).trim().toLowerCase();
const nickLocal = (nick) => `u-${[...new TextEncoder().encode(normNick(nick))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
// 예전 로그인 주소의 도메인. 우리가 가진 도메인이 아니라서(누구나 살 수 있음) 새 계정에는 쓰지 않는다.
// 새 계정은 이 프로젝트의 Firebase 도메인(authDomain)을 쓴다: 아무도 그 주소로 메일을 받을 수 없어 비밀번호 재설정 메일로 계정을 뺏을 수 없다.
const LEGACY_DOMAIN = 'puck-trainer.app';
/** 리더보드를 다시 읽지 않는 시간 (랭킹 화면에서 조건을 바꿔 보는 동안) */
const BOARD_TTL = 60 * 1000;
const REF_TTL = 10 * 60 * 1000; // 능력치 기준(나이대 1등·상위 10%)은 10분 동안 다시 읽지 않음
// 보호자 메일 연결 (2026-12-20, 선택): 로그인 주소를 가상 주소에서 보호자 메일로 바꾼다 (verifyBeforeUpdateEmail, 확인 링크를 눌러야 바뀜).
// 그 뒤로는 그 메일로 비밀번호를 다시 정할 수 있다 (sendPasswordResetEmail). 메일은 Firebase Auth 에만 있고 Firestore(공개 문서 포함)에는 쓰지 않는다.
// 아이디로 로그인하려면 로그인 주소를 알아야 해서, 이 기기는 아이디 -> 메일을 기억한다 (MAIL_KEY). 다른 기기에서는 아이디 칸에 메일을 적는다
const MAIL_KEY = 'puck-trainer.login-mail.v1';
const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const mailMap = () => { try { return JSON.parse(localStorage.getItem(MAIL_KEY) || '{}') || {}; } catch { return {}; } };
const rememberMail = (lid, email) => {
  if (!lid) return;
  try { const m = mailMap(); if (email) m[lid] = email; else delete m[lid]; localStorage.setItem(MAIL_KEY, JSON.stringify(m)); } catch { /* 사생활 보호 모드 */ }
};
/** 로그아웃을 눌렀는데 보내던 것(방, 판수)이 끝나기를 기다리는 계정. 그사이에 창을 닫아도, 다음에 열 때는 나가 있다 */
const LEAVE_KEY = 'puck-trainer.leaving.v1';
const leaving = () => { try { return localStorage.getItem(LEAVE_KEY); } catch { return null; } };
const setLeaving = (uid) => { try { if (uid) localStorage.setItem(LEAVE_KEY, uid); else localStorage.removeItem(LEAVE_KEY); } catch { /* 사생활 보호 모드 */ } };
const BAD_LOGIN = ['auth/user-not-found', 'auth/invalid-credential', 'auth/wrong-password', 'auth/invalid-login-credentials', 'auth/invalid-email'];

export class FirebaseAccountStore {
  constructor(config) {
    this.kind = 'firebase'; this.config = config; this.user = null; this.site = {}; this._boards = new Map(); this._mine = null;
    // 로그인했지만 아직 못 들어온 계정: { nick, admin, kind, loginId, temp }
    //   kind 'id' = 예전 계정이라 아이디·새 비밀번호를 만들어야 함, 'password' = 임시 비밀번호라 새 비밀번호를 정해야 함
    this.upgrade = null;
    this.lostId = null; // 로그인은 남아 있는데 프로필을 못 읽은 계정 (끊긴 인터넷): 화면은 손님이어도 기기에 모은 것은 이 사람 것 (main.js whoNow)
    this.pending = new PendingPlays(); // 아직 쓰지 않은 판수
  }

  async ready() {
    const [{ initializeApp }, auth, fs] = await Promise.all([
      import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
    ]);
    this.A = auth; this.F = fs;
    this.app = initializeApp(this.config);
    await enableAppCheck(this.app); // 키가 있으면 로그인·Firestore 요청에 App Check 토큰 (스팸 가입 막기)
    // getAuth 는 구글 팝업 로그인용 스크립트(apis.google.com)를 미리 불러오는데, 이 사이트는 익명과 아이디, 비밀번호 로그인만 써서
    // 보안 정책(CSP)에 막혀 콘솔 오류만 남겼다 (2026-12-22 사이트 시험). 같은 저장소(IndexedDB 먼저)를 써서 기존 로그인은 그대로 이어진다
    this.auth = auth.initializeAuth(this.app, { persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence, auth.browserSessionPersistence] });
    this.db = fs.getFirestore(this.app);
    await this.getSiteConfig(); // 베타 종료일 (정회원 유지 판단)
    await new Promise((resolve) => { const un = auth.onAuthStateChanged(this.auth, async (u) => {
      un(); u = await this._stillIn(u);
      // 프로필을 못 읽어도(끊긴 인터넷, 할당량) 여기서 멈추지 않는다: 한 번 더 해 보고, 안 되면 로그인 전으로 연다 (2026-12-23: '계정 불러오는 중'에 갇혔다)
      if (u) { try { await this._settle(); } catch { await new Promise((r) => setTimeout(r, 1500)); try { await this._settle(); } catch (e) { console.warn('account', e); this.user = null; this.lostId = u.isAnonymous ? null : u.uid; } } }
      resolve();
    }); });
    // 저장돼 있던 로그인으로 들어왔는데 아이디·새 비밀번호를 정해야 하면: 로그인이 오래됐으면 비밀번호를 바꿀 수 없으니(requires-recent-login)
    // 정하는 칸을 보여 주는 대신 로그인부터 다시 하게 한다
    if (this.upgrade && !this._recentLogin()) this._staleLogout();
    return this;
  }

  /** 저장돼 있던 로그인: 로그아웃을 누르고 보내는 사이에 창을 닫은 계정이면 지금 마저 나가고 null */
  async _stillIn(u) {
    if (!u || leaving() !== u.uid) { setLeaving(null); return u; }
    try { await this.A.signOut(this.auth); setLeaving(null); } catch { /* 이번에는 손님으로, 다음에 열 때 다시 */ }
    return null;
  }

  /** 마지막 로그인이 비밀번호를 바꿀 수 있을 만큼 최근인가 (Firebase 는 약 5분. 여유를 두고 4분) */
  _recentLogin(now = Date.now()) {
    const t = Date.parse(this.auth.currentUser?.metadata?.lastSignInTime || '');
    return Number.isFinite(t) ? now - t < 4 * 60 * 1000 : true;
  }
  /** 오래된 로그인: 내보내고 다시 로그인하게 한다 */
  _staleLogout() { this.user = null; this.upgrade = null; this.lostId = null; this._mine = null; this.A.signOut(this.auth); }
  /** 비밀번호 바꾸기 (아이디 만들기·임시 비밀번호): 로그인이 오래됐으면 내보내고 다시 로그인하라고 알린다 */
  async _setPassword(cu, password) {
    try { await this.A.updatePassword(cu, String(password)); }
    catch (e) {
      if (e.code === 'auth/requires-recent-login') { this._staleLogout(); throw new Error(RELOGIN_MSG); }
      throw new Error(`비밀번호를 바꾸지 못했습니다 (${e.code || e.message})`);
    }
  }

  /** 로그인한 계정의 프로필을 읽고, 아이디가 없는 예전 계정·임시 비밀번호 계정이면 새 비밀번호를 정할 때까지 로그인 전으로 둔다 */
  async _settle() {
    const u = await this._loadProfile(this.auth.currentUser.uid);
    if (u && (!u.loginId || u.tempPw)) {
      this.upgrade = { nick: u.nick, admin: !!u.admin, kind: u.loginId ? 'password' : 'id', loginId: u.loginId || null, temp: !!u.tempPw };
      this.user = null; return null;
    }
    this.upgrade = null;
    return u;
  }
  /** 예전 계정이 아이디를 만들어야 하거나(kind 'id') 임시 비밀번호를 바꿔야 하면(kind 'password') { nick, admin, kind, loginId }, 아니면 null */
  needsUpgrade() { return this.upgrade; }

  current() { return this.user; }
  /**
   * 손님이 휴대폰 카메라를 연결할 때만 (2026-12-21): 익명 로그인으로 연결 문서를 쓸 수 있게 한다.
   * 프로필이 없으니 this.user 는 그대로 null (화면은 손님 그대로). 이미 로그인돼 있으면 그 계정을 쓴다
   */
  async guestAuth() {
    await this._leaving;
    if (this.auth.currentUser) return this.auth.currentUser.uid;
    const c = await this.A.signInAnonymously(this.auth);
    return c.user.uid;
  }
  _doc(...path) { return this.F.doc(this.db, ...path); }
  _domain(legacy = false) { return legacy || !this.config.authDomain ? LEGACY_DOMAIN : this.config.authDomain; }
  /** 예전 계정: 별명 -> 로그인용 가상 이메일 (legacy = 더 예전 도메인) */
  _email(nick, legacy = false) { return `${nickLocal(nick)}@${this._domain(legacy)}`; }
  /** 아이디 -> 로그인용 가상 이메일 */
  _idEmail(id) { return `id.${normLoginId(id)}@${this._domain()}`; }

  async _loadProfile(uid) {
    const snap = await this.F.getDoc(this._doc('users', uid));
    if (!snap.exists()) { this.user = null; return null; }
    let admin = false, feedbackAt = null;
    try { admin = (await this.F.getDoc(this._doc('admins', uid))).exists(); } catch { admin = false; }
    try { const fb = await this.F.getDoc(this._doc('feedback', uid)); feedbackAt = fb.exists() ? toMs(fb.data().at) : null; } catch { feedbackAt = null; }
    const d = snap.data();
    this.user = { id: uid, ...d, until: toMs(d.until), feedbackAt, admin, clipOk: d.clipOk === true, guardianOk: d.guardianOk === true, teamShow: d.teamShow === true }; // clipOk·guardianOk: 예전 프로필은 없음 = 동의 안 함
    return this.user;
  }

  /** 지금 로그인한 계정의 정회원 등급 상태 (account.js betaState 참고) */
  memberState(now = Date.now()) { return betaState(this.user, this.site.betaEndsAt, now); }

  async checkCode(code) {
    const key = normCode(code);
    if (!CODE_RE.test(key)) return { code: key, status: 'format' };
    try {
      const snap = await this.F.getDoc(this._doc('codes', key));
      return codeInfo(key, snap.exists() ? snap.data() : null, Date.now(), this.site.betaEndsAt);
    } catch { return { code: key, status: 'error' }; }
  }

  /**
   * 내 초대 코드 (3명까지). 없으면 처음 한 번 만든다 — 정회원(베타 기간 중·유지·이용권)만.
   * 코드 문서와 프로필의 invite 칸을 한 묶음으로 쓴다 (규칙: 한 사람당 하나, 3명, 추가 없음)
   */
  async myInvite() {
    if (!this.user) return null;
    const uid = this.user.id, end = this.site.betaEndsAt;
    if (this.user.invite) {
      const s = await this.F.getDoc(this._doc('codes', this.user.invite));
      if (s.exists()) return codeInfo(this.user.invite, s.data(), Date.now(), end);
    }
    if (!isActiveMember(this.memberState())) return null;
    for (let i = 0; i < 6; i++) {
      const code = makeCode(), ref = this._doc('codes', code);
      if ((await this.F.getDoc(ref)).exists()) continue;
      const data = { type: 'invite', uses: 0, maxUses: INVITE_MAX, expiresAt: null, off: false, note: '', createdAt: Date.now(), by: uid, nick: this.user.nick };
      const b = this.F.writeBatch(this.db);
      b.set(ref, data);
      b.update(this._doc('users', uid), { invite: code });
      await b.commit();
      this.user.invite = code;
      return codeInfo(code, data, Date.now(), end);
    }
    throw new Error('코드를 만들지 못했습니다. 다시 시도하세요');
  }

  /** 가입 = 정회원. 쓸 수 있는 코드가 있어야 하며, 코드 사용·회원 번호·프로필·별명을 한 트랜잭션으로 쓴다 (규칙이 함께 검사) */
  /**
   * 가입 = 정회원. 쓸 수 있는 코드가 있어야 하며, 코드 사용·회원 번호·프로필·별명·아이디를 한 트랜잭션으로 쓴다 (규칙이 함께 검사).
   * 로그인 계정은 아이디 주소(id.<아이디>@…)로 만든다 — 같은 아이디는 Firebase Auth 와 ids/{아이디} 가 둘 다 막는다.
   * guardian: 만 14세 미만 가입의 보호자 동의 (없으면 가입 안 됨, 있으면 guardianOk — 규칙도 검사).
   * clipOk: 인식 오류 장면 보내기 (선택). 만 14세 미만은 clipGuardian 이 없으면 false 로 저장
   */
  async register({ loginId, password, nick, country, team, age, number, code, stick, guardian = false, clipOk = false, clipGuardian = false, teamShow = false }) {
    const err = validateProfile({ loginId, password, nick, country, team, age, number, stick, guardian });
    if (err) throw new Error(err);
    await this._leaving; // 앞사람이 나가는 중이면 끝난 뒤에
    // 가입 코드는 선택 (2026-12-05 부터 누구나 무료): 초대 링크로 와서 쓸 수 있는 코드면 그 코드로(가입 경로 기록), 아니면 자유 가입(via 'open')
    const ckey0 = normCode(code);
    const ckey = ckey0 && CODE_RE.test(ckey0) && (await this.checkCode(ckey0).catch(() => null))?.status === 'ok' ? ckey0 : null;
    const key = normNick(nick), lid = normLoginId(loginId);
    const nickRef = this._doc('nicks', key), idRef = this._doc('ids', lid), codeRef = ckey ? this._doc('codes', ckey) : null, metaRef = this._doc('meta', 'members');
    if (await this._idTaken(idRef)) throw new Error(ID_TAKEN);
    if ((await this.F.getDoc(nickRef)).exists()) throw new Error('이미 사용 중인 별명입니다');
    if (!(await this.F.getDoc(metaRef)).exists()) throw new Error(NOT_READY);
    let cred;
    try { cred = await this.A.createUserWithEmailAndPassword(this.auth, this._idEmail(lid), String(password)); }
    catch (e) { throw new Error(e.code === 'auth/email-already-in-use' ? ID_TAKEN : `가입 실패 (${e.code || e.message})`); }
    const uid = cred.user.uid;
    try {
      const profile = await this.F.runTransaction(this.db, async (tx) => {
        const [m, c, n, i] = await Promise.all([tx.get(metaRef), codeRef ? tx.get(codeRef) : null, tx.get(nickRef), tx.get(idRef)]);
        if (i.exists()) throw new Error(ID_TAKEN);
        if (n.exists()) throw new Error('이미 사용 중인 별명입니다');
        if (!m.exists()) throw new Error(NOT_READY);
        const cd0 = c?.exists() ? c.data() : null;
        const cd = cd0 && codeStatus(cd0, Date.now(), this.site.betaEndsAt) === 'ok' ? cd0 : null; // 그새 마감됐으면 자유 가입으로
        const no = (m.data().count || 0) + 1, now = Date.now();
        const p = {
          loginId: lid, nick: String(nick).trim(), nickLower: key, number: jerseyOf(number), country, team: String(team).trim(), age: Number(age), ageGroup: ageGroupOf(age), stick, createdAt: now,
          ...(cd ? { code: ckey, via: cd.type, beta: cd.type === 'beta' } : { via: 'open', beta: false }), memberNo: no, joinedAt: now,
        };
        // 장면 보내기 동의는 켰을 때만 칸을 쓴다 (칸이 없으면 꺼짐 — 예전 프로필과 같음. 동의하지 않은 가입은 예전 규칙에서도 그대로 된다)
        if (clipConsent({ on: clipOk, age, guardian: clipGuardian })) p.clipOk = true;
        if (needsGuardian(age) && teamShow === true) p.teamShow = true; // 만 14세 미만: 보호자가 팀 이름 공개를 켰을 때만 (없으면 팀은 공개 문서에 안 씀)
        if (needsGuardian(age)) p.guardianOk = true; // 만 14세 미만: 보호자 동의 (validateProfile 이 확인함. 규칙: 13세 이하면 꼭 있어야 함)
        tx.set(this._doc('users', uid), p);
        tx.set(nickRef, { uid });
        tx.set(idRef, { uid, email: cred.user.email });
        if (cd) tx.update(codeRef, { uses: (cd.uses || 0) + 1, lastAt: this.F.serverTimestamp() });
        tx.update(metaRef, { count: no });
        return p;
      });
      this.upgrade = null;
      this.user = { id: uid, ...profile, feedbackAt: null, admin: false, clipOk: profile.clipOk === true, guardianOk: profile.guardianOk === true, teamShow: profile.teamShow === true };
      return this.user;
    } catch (e) {
      // 프로필을 못 만들었으면 방금 만든 로그인 계정도 지운다 (같은 아이디·별명으로 다시 가입할 수 있게)
      try { await this.A.deleteUser(cred.user); } catch { this.A.signOut(this.auth); }
      throw new Error(e.code === 'permission-denied' ? '가입을 마치지 못했습니다. 잠시 뒤 다시 해 보세요 (서버 규칙 확인 중)' : e.message || String(e));
    }
  }

  /**
   * 아이디가 이미 쓰이는지 (ids/{아이디}). 서버 규칙이 이 읽기를 막으면(규칙을 아직 게시하지 않았거나 반영 전)
   * Firestore 의 영어 오류 대신 알아볼 수 있는 말로 알린다
   */
  async _idTaken(idRef) {
    try { return (await this.F.getDoc(idRef)).exists(); }
    catch (e) { throw new Error(e.code === 'permission-denied' ? '서버 준비가 아직 끝나지 않아 아이디를 확인하지 못했습니다. 잠시 뒤 다시 해 보세요' : `아이디를 확인하지 못했습니다 (${e.code || e.message})`); }
  }

  /** 로그인 시도 하나: 되면 true, 아이디·비밀번호가 틀리면 false, 그 밖의 오류(요청이 너무 많음 등)는 던진다 */
  async _try(email, password) {
    try { await this.A.signInWithEmailAndPassword(this.auth, email, String(password)); return true; }
    catch (e) { if (BAD_LOGIN.includes(e.code)) return false; throw new Error(`로그인 실패 (${e.code || e.message})`); }
  }

  /**
   * 로그인: 아이디 + 비밀번호.
   * 예전 계정(아이디 없음)은 별명 + 숫자 6자리로 들어오고, 아이디·새 비밀번호를 만들 때까지 current() 가 null (needsUpgrade() 가 { nick }).
   * 아이디를 만든 계정이 별명으로 들어오면 내보내고 아이디로 로그인하라고 알린다
   */
  async login(id, password) {
    await this._leaving; // 앞사람이 나가는 중이면 끝난 뒤에 (늦게 나가면서 새로 들어온 사람을 내보내지 않게)
    const raw = String(id ?? '').trim();
    if (raw.includes('@')) { // 보호자 메일을 연결한 계정: 아이디 칸에 그 메일
      const mail = raw.toLowerCase();
      if (!MAIL_RE.test(mail) || !(await this._try(mail, password))) throw new Error(BAD_LOGIN_MSG);
      const u = await this._settle();
      if (u?.loginId) rememberMail(u.loginId, mail);
      return u;
    }
    const lid = normLoginId(id);
    if (LOGIN_ID_RE.test(lid)) {
      if (await this._try(this._idEmail(lid), password)) return this._settle();
      const mem = mailMap()[lid]; // 이 기기에서 보호자 메일을 연결했거나 그 메일로 로그인한 적이 있으면
      if (mem && await this._try(mem, password)) return this._settle();
      // 아이디를 만든 예전 계정: 로그인 주소를 아이디 주소로 못 바꿨으면 ids/{아이디} 에 적힌 주소로
      let email = null;
      try { const s = await this.F.getDoc(this._doc('ids', lid)); email = s.exists() ? s.data().email : null; } catch { email = null; }
      if (email && email !== this._idEmail(lid) && await this._try(email, password)) return this._settle();
    }
    const nick = String(id ?? '').trim();
    if (NICK_RE.test(nick)) {
      const tries = [this._email(nick), this._email(nick, true)].filter((e, i, a) => a.indexOf(e) === i);
      for (const email of tries) {
        if (!(await this._try(email, password))) continue;
        const u = await this._settle();
        if (u || this.upgrade?.loginId) { this.logout(); throw new Error(USE_ID_MSG); }
        return null; // 아이디 만들기 (needsUpgrade)
      }
    }
    throw new Error(BAD_LOGIN_MSG);
  }

  /**
   * 예전 계정: 아이디와 새 비밀번호 만들기 (별명 + 예전 비밀번호로 로그인한 뒤 한 번).
   * 비밀번호를 먼저 바꾸고(실패하면 아무것도 안 바뀜), ids/{아이디} 와 프로필의 loginId 를 한 묶음으로 쓴 뒤,
   * 로그인 주소를 아이디 주소로 바꿔 본다 (프로젝트 설정상 안 되면 ids 에 적힌 예전 주소로 로그인됨)
   */
  async upgradeLogin(loginId, password) {
    const cu = this.auth.currentUser, up = this.upgrade;
    if (!up || !cu) throw new Error('먼저 별명과 예전 비밀번호로 로그인하세요');
    if (up.kind === 'password') throw new Error(NEED_TEMP_MSG);
    const err = validateLoginId(loginId, up.nick) || validateNewPassword(password, { id: loginId, nick: up.nick, admin: up.admin });
    if (err) throw new Error(err);
    const lid = normLoginId(loginId), idRef = this._doc('ids', lid);
    if (await this._idTaken(idRef)) throw new Error(ID_TAKEN);
    if (up.temp && await this._samePassword(cu, password)) throw new Error(SAME_PW_MSG);
    await this._setPassword(cu, password);
    const b = this.F.writeBatch(this.db);
    b.set(idRef, { uid: cu.uid, email: cu.email });
    b.update(this._doc('users', cu.uid), up.temp ? { loginId: lid, tempPw: this.F.deleteField() } : { loginId: lid });
    try { await b.commit(); }
    catch (e) { throw new Error(e.code === 'permission-denied' ? ID_TAKEN : `아이디를 만들지 못했습니다 (${e.code || e.message})`); }
    try { await this.A.updateEmail(cu, this._idEmail(lid)); } catch { /* 그대로: ids 의 주소로 로그인 */ }
    return this._settle();
  }

  /** 지금 로그인한 계정의 비밀번호가 password 와 같은지 (임시 비밀번호를 그대로 쓰지 못하게) */
  async _samePassword(cu, password) {
    try { await this.A.reauthenticateWithCredential(cu, this.A.EmailAuthProvider.credential(cu.email, String(password))); return true; }
    catch { return false; }
  }

  /**
   * 임시 비밀번호(운영자가 줌)로 로그인한 뒤 새 비밀번호 정하기.
   * 비밀번호를 먼저 바꾸고 tempPw 표시를 지운다 (표시를 못 지우면 다음 로그인 때 한 번 더 정하게 됨)
   */
  async resetTempPassword(password) {
    const cu = this.auth.currentUser, up = this.upgrade;
    if (!cu || up?.kind !== 'password') throw new Error(NEED_TEMP_MSG);
    const err = validateNewPassword(password, { id: up.loginId, nick: up.nick, admin: up.admin });
    if (err) throw new Error(err);
    if (await this._samePassword(cu, password)) throw new Error(SAME_PW_MSG);
    await this._setPassword(cu, password);
    try { await this.F.updateDoc(this._doc('users', cu.uid), { tempPw: this.F.deleteField() }); }
    catch (e) { throw new Error(`비밀번호는 바뀌었지만 마무리하지 못했습니다. 새 비밀번호로 다시 로그인하세요 (${e.code || e.message})`); }
    return this._settle();
  }

  /** left: 이 계정으로 보내던 것 (내 방, main.js doLogout) */
  logout(left = null) {
    // 모아 둔 판수와 보내던 것을 먼저 보내고 로그인 계정에서 나간다 (화면은 바로 로그아웃 상태로)
    const u = this.user, plays = u && Object.keys(this.pending.of(u.id)).length ? this.flushPlays(null, u).catch(() => {}) : null;
    this.user = null; this.upgrade = null; this.lostId = null;
    const uid = this.auth.currentUser?.uid; let mark = false;
    // 적어 둔 표시가 바뀌었으면 다른 탭이 마저 내보낸 것이다: 그사이 거기서 들어온 사람을 내보내지 않는다
    const out = async () => { this._mine = null; if (mark && leaving() !== uid) return; await this.A.signOut(this.auth); setLeaving(null); };
    if (!plays && !left) { this._leaving = out().catch(() => {}); return; }
    setLeaving(uid); mark = !!uid && leaving() === uid;
    this._leaving = Promise.race([Promise.all([plays, left]), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).then(out).catch(() => {}); // 오프라인이면 보내기가 끝나지 않으니 3초만
  }

  /** 보호자 메일이 연결돼 있으면 그 메일 (로그인 주소가 이 프로젝트의 가상 주소가 아니면), 아니면 null */
  linkedEmail() {
    const e = String(this.auth?.currentUser?.email || '').toLowerCase();
    if (!e || e.endsWith(`@${this._domain()}`) || e.endsWith(`@${this._domain(true)}`)) return null;
    return e;
  }
  /** 확인 링크를 누른 뒤 바뀐 로그인 주소를 다시 읽는다 */
  async refreshEmail() {
    try { await this.auth.currentUser?.reload(); } catch { /* 오프라인 */ }
    const e = this.linkedEmail();
    if (e && this.user?.loginId) rememberMail(this.user.loginId, e);
    return e;
  }
  /**
   * 보호자 메일 연결 (선택): 지금 비밀번호로 다시 확인한 뒤, 그 메일로 확인 링크를 보낸다.
   * 링크를 눌러야 로그인 주소가 바뀐다 (그 전에는 그대로). 이 기기는 아이디 -> 메일을 기억해 아이디로도 들어온다
   */
  async linkEmail(email, password) {
    const cu = this.auth.currentUser;
    if (!this.user || !cu) throw new Error('로그인이 필요합니다');
    const e = String(email ?? '').trim().toLowerCase();
    if (!MAIL_RE.test(e) || e.length > 120) throw new Error('메일 주소를 다시 확인해 주세요');
    if (e.endsWith(`@${this._domain()}`)) throw new Error('메일 주소를 다시 확인해 주세요');
    if (e === this.linkedEmail()) throw new Error('이미 연결된 메일이에요');
    try { await this.A.reauthenticateWithCredential(cu, this.A.EmailAuthProvider.credential(cu.email, String(password))); }
    catch (er) { throw new Error(BAD_LOGIN.includes(er.code) ? '지금 비밀번호가 맞지 않습니다' : `확인 실패 (${er.code || er.message})`); }
    try { this.auth.useDeviceLanguage?.(); await this.A.verifyBeforeUpdateEmail(cu, e); }
    catch (er) {
      throw new Error(er.code === 'auth/email-already-in-use' ? '이미 다른 계정에 연결된 메일이에요'
        : er.code === 'auth/invalid-email' || er.code === 'auth/invalid-new-email' ? '메일 주소를 다시 확인해 주세요'
        : er.code === 'auth/too-many-requests' ? '잠시 뒤 다시 해 보세요' : `확인 메일을 보내지 못했습니다 (${er.code || er.message})`);
    }
    if (this.user.loginId) rememberMail(this.user.loginId, e); // 링크를 누른 뒤 이 기기에서 아이디로 로그인할 때 쓴다 (안 누르면 가상 주소가 먼저 맞는다)
    return e;
  }
  /** 비밀번호 다시 정하기 메일 (로그인 칸의 '비밀번호를 잊었어요'). 연결 안 된 메일이어도 같은 답 (어떤 메일이 회원인지 알려 주지 않게) */
  async sendReset(email) {
    const e = String(email ?? '').trim().toLowerCase();
    if (!MAIL_RE.test(e) || e.length > 120) throw new Error('메일 주소를 다시 확인해 주세요');
    try { this.auth.useDeviceLanguage?.(); await this.A.sendPasswordResetEmail(this.auth, e); }
    catch (er) {
      if (er.code === 'auth/user-not-found') return true;
      throw new Error(er.code === 'auth/invalid-email' ? '메일 주소를 다시 확인해 주세요' : er.code === 'auth/too-many-requests' ? '잠시 뒤 다시 해 보세요' : `메일을 보내지 못했습니다 (${er.code || er.message})`);
    }
    return true;
  }

  /** 비밀번호 바꾸기 (내 정보·운영자 화면): 지금 비밀번호로 다시 확인한 뒤 새 비밀번호로 (회원 8자 이상 영문+숫자, 운영자는 12자 이상도) */
  async changePassword(current, next) {
    const cu = this.auth.currentUser;
    if (!this.user || !cu) throw new Error('로그인이 필요합니다');
    const err = validateNewPassword(next, { id: this.user.loginId, nick: this.user.nick, admin: !!this.user.admin });
    if (err) throw new Error(err);
    if (String(next) === String(current)) throw new Error('새 비밀번호가 지금 비밀번호와 같습니다');
    try { await this.A.reauthenticateWithCredential(cu, this.A.EmailAuthProvider.credential(cu.email, String(current))); }
    catch (e) { throw new Error(BAD_LOGIN.includes(e.code) ? '지금 비밀번호가 맞지 않습니다' : `확인 실패 (${e.code || e.message})`); }
    try { await this.A.updatePassword(cu, String(next)); }
    catch (e) { throw new Error(`비밀번호를 바꾸지 못했습니다 (${e.code || e.message})`); }
    return true;
  }

  /** guardian: 만 14세 미만의 보호자 동의 칸 (account.js guardianEdit. 규칙: 나이를 13세 이하로 바꾸면 guardianOk 가 있어야 함) */
  async updateProfile({ country, team, age, number, stick, guardian = false, teamShow }) {
    if (!this.user) throw new Error('로그인이 필요합니다');
    const err = validateEdit({ team, age, number, stick });
    if (err) throw new Error(err);
    const g = guardianEdit(this.user, age, guardian);
    if (g.error) throw new Error(g.error);
    const patch = {};
    if (g.record) patch.guardianOk = true;
    if (typeof teamShow === 'boolean') patch.teamShow = teamShow;
    if (stick !== undefined) patch.stick = stick;
    if (number !== undefined) patch.number = jerseyOf(number);
    if (country) patch.country = country;
    if (team !== undefined) patch.team = String(team).trim();
    if (age !== undefined) { patch.age = Number(age); patch.ageGroup = ageGroupOf(age); }
    await this.F.updateDoc(this._doc('users', this.user.id), patch);
    Object.assign(this.user, patch);
    return this.user;
  }

  // ---- 랭킹 ----
  // 읽기를 아끼려고 순위는 count 쿼리로 센다 (일치하는 기록 1,000개당 읽기 1건). 연령대·국가·팀 안의 순위는
  // 기록 문서의 색인 칸(ags·cts·tms, account.js rankIdx)의 범위로 센다: 칸 하나의 범위라 복합 색인이 필요 없다.
  // 그래서 게임 한 판 끝(회원): 내 기록 1 + 전체 순위 2 + 연령대 순위 2 ≈ 읽기 5건 (예전: 상위 300개를 두 번 ≈ 600건)
  _scoreCol(mode) { return this.F.collection(this.db, `scores_${mode}`); }
  /** 묶음(연령대·국가·팀) 안의 범위 조건: 색인 칸이 lo(포함, op '>=') 또는 lo 초과(op '>')부터 그 묶음의 끝까지 */
  _groupWhere(key, value, lo = 0, op = '>=') {
    const { where } = this.F, field = RANK_FIELDS[key], g = rankGroup(key, value);
    return [where(field, op, rankIdx(g, lo)), where(field, '<=', rankIdx(g, SCORE_MAX))];
  }
  async _count(mode, ...cons) { return (await this.F.getCountFromServer(this.F.query(this._scoreCol(mode), ...cons))).data().count; }
  /** score 보다 높은 기록 수 (key 가 있으면 그 묶음 안에서) */
  _above(mode, score, key = null, value = null) {
    return key ? this._count(mode, ...this._groupWhere(key, value, score, '>')) : this._count(mode, this.F.where('score', '>', score));
  }
  /** 기록 수 (key 가 있으면 그 묶음 안에서) */
  _total(mode, key = null, value = null) { return key ? this._count(mode, ...this._groupWhere(key, value)) : this._count(mode); }

  /** 내 기록 문서를 기억해 둔다 (같은 판의 순위 계산·내 정보에서 다시 읽지 않게). data = null 이면 기록 없음 */
  _remember(mode, data) {
    if (!this._mine || this._mine.uid !== this.user?.id) this._mine = { uid: this.user?.id, docs: new Map() };
    this._mine.docs.set(mode, data ? { ...data, t: null } : null);
  }
  /** 내 기록 문서 (기억해 둔 것이 있으면 읽지 않음). 색인 칸이 없거나 틀리면 채워 둔다 */
  async _myScore(mode) {
    if (this._mine?.uid === this.user.id && this._mine.docs.has(mode)) return this._mine.docs.get(mode);
    const snap = await this.F.getDoc(this._doc(`scores_${mode}`, this.user.id));
    const data = snap.exists() ? snap.data() : null;
    this._remember(mode, data);
    if (data) this._fixIdx(mode, data);
    return data;
  }
  /**
   * 예전에 쓴 내 기록 문서에 순위 색인 칸 채우기 (규칙: 색인 칸만 바꾸는 수정은 본인이 할 수 있음).
   * 색인 칸이 없는 문서는 연령대·국가·팀 순위에서 빠지므로, 내 정보를 열거나 순위를 볼 때 조용히 채운다
   */
  _fixIdx(mode, d) {
    const want = rankIdxFields(d);
    if (d.uid !== this.user?.id || Object.keys(want).every((f) => d[f] === want[f])) return;
    this.F.updateDoc(this._doc(`scores_${mode}`, d.uid), want).then(() => {
      const c = this._mine?.docs.get(mode);
      if (c) Object.assign(c, want);
    }).catch(() => {});
  }
  /**
   * 예전에 쓴 내 랭킹 문서에서 등번호, 정확한 나이, (팀 비공개면) 팀과 팀 순위 색인을 지운다 (2026-12-20 개인정보 줄이기).
   * keys = 내가 기록한 모드 키 (내 정보의 누적 기록). 규칙 privacyStripOnly: 지우기만 하는 수정은 본인이 할 수 있다. 반환: 고친 문서 수
   */
  async tidyPublic(keys = []) {
    const u = this.user;
    if (!u) return 0;
    const del = this.F.deleteField(), hideTeam = !teamShown(u);
    let n = 0;
    for (const mode of new Set(keys)) {
      if (!/^[A-Za-z0-9@_-]{1,40}$/.test(mode)) continue;
      const d = await this._scoreDoc(u.id, mode).catch(() => null);
      if (!d) continue;
      const patch = {};
      for (const k of ['number', 'age']) if (k in d) patch[k] = del;
      if (hideTeam && 'team' in d) { patch.team = del; if ('tms' in d) patch.tms = del; }
      if (!Object.keys(patch).length) continue;
      try {
        await this.F.updateDoc(this._doc(`scores_${mode}`, u.id), patch);
        const c = this._mine?.docs.get(mode);
        if (c) for (const k of Object.keys(patch)) delete c[k];
        n++;
      } catch { /* 다음에 다시 */ }
    }
    if (n) this._boards.clear();
    return n;
  }
  _dropBoards(mode) { for (const k of this._boards.keys()) if (k.startsWith(`${mode}|`)) this._boards.delete(k); }

  /**
   * 기록 문서 하나 (작성자 칸은 지금 프로필로: 규칙이 프로필과 같은지 본다). t = 서버 시간 (규칙이 2초에 한 번만 받음).
   * 정확한 나이는 쓰지 않는다 (공개 문서라 나이대만)
   */
  _entry(u, mode, score, at, plays) {
    const e = { ...publicAuthor(u), ageGroup: u.ageGroup, mode, score, at, plays, t: this.F.serverTimestamp() };
    return Object.assign(e, rankIdxFields(e));
  }
  /** 내 기록 문서 (uid 를 직접 받음: 로그아웃하는 중에도 쓸 수 있게) */
  async _scoreDoc(uid, mode) {
    if (this._mine?.uid === uid && this._mine.docs.has(mode)) return this._mine.docs.get(mode);
    const snap = await this.F.getDoc(this._doc(`scores_${mode}`, uid));
    const data = snap.exists() ? snap.data() : null;
    if (this.user?.id === uid) this._remember(mode, data);
    return data;
  }

  /**
   * 한 판 등록. 최고 기록이 오를 때만 기록 문서를 쓰고 (모아 둔 판수도 함께 더함),
   * 못 넘은 판은 판수만 기기에 모아 둔다 (PLAYS_FLUSH 판이 모이면 한 번에 씀). 반환: { best, improved, entry }
   */
  async submitScore(mode, score) {
    if (!this.user) throw new Error('로그인이 필요합니다');
    if (!isActiveMember(this.memberState())) throw new Error(LAPSED);
    await this._flushing; // 판수를 쓰는 중이면 끝난 뒤에 (같은 판수를 두 번 더하지 않게)
    const u = this.user, s = Math.round(score), ref = this._doc(`scores_${mode}`, u.id);
    for (let attempt = 0; ; attempt++) {
      const prev = await this._myScore(mode);
      if (prev && prev.score >= s) {
        const n = this.pending.add(u.id, mode);
        if (n >= PLAYS_FLUSH) this.flushPlays(mode).catch(() => {});
        return { best: prev.score, improved: false, entry: { ...prev, plays: (prev.plays || 1) + n } };
      }
      const add = Math.min(this.pending.get(u.id, mode), PLAYS_STEP_MAX - 1);
      const entry = this._entry(u, mode, s, Date.now(), (prev ? prev.plays || 1 : 0) + add + 1);
      try { await this.F.setDoc(ref, entry); }
      catch (err) {
        // 다른 기기에서 기록·판수가 바뀌었으면 기억해 둔 문서가 낡았다: 다시 읽고 한 번 더
        if (err?.code !== 'permission-denied' || attempt) throw err;
        this._mine?.docs.delete(mode);
        continue;
      }
      if (add) this.pending.take(u.id, mode, add);
      this._remember(mode, entry);
      this._dropBoards(mode);
      // 챌린지 게임 기록이 오르면 기억해 둔 팀 순위는 낡았다 (다음에 열 때 다시 읽음)
      import('./team-rank.js').then((m) => { if (m.CHALLENGE_MODES.map(m.challengeKey).includes(mode)) m.dropTeams(); }).catch(() => {});
      return { best: s, improved: true, entry };
    }
  }

  /**
   * 모아 둔 판수를 기록 문서에 쓴다 (mode 를 주면 그 게임만, 한 번에 PLAYS_STEP_MAX 판까지). 점수·기록 시각은 그대로.
   * 기록 문서가 없으면(운영자가 지움) 모아 둔 판수는 버린다. 한 번에 하나씩 돈다. 반환: 쓴 판수
   */
  flushPlays(mode = null, u = this.user) {
    const run = Promise.resolve(this._flushing).then(() => this._flush(mode, u));
    this._flushing = run.catch(() => {});
    return run;
  }
  async _flush(mode, u) {
    if (!u) return 0;
    let done = 0;
    for (const [m, n] of Object.entries(this.pending.of(u.id))) {
      if (mode && m !== mode) continue;
      const prev = await this._scoreDoc(u.id, m);
      if (!prev) { this.pending.take(u.id, m, n); continue; }
      const add = Math.min(n, PLAYS_STEP_MAX);
      const entry = this._entry(u, m, prev.score, prev.at, (prev.plays || 1) + add);
      try { await this.F.setDoc(this._doc(`scores_${m}`, u.id), entry); }
      catch (err) {
        if (err?.code !== 'permission-denied') throw err;
        if (this._mine?.uid === u.id) this._mine.docs.delete(m); // 낡은 문서였을 수 있다: 다음에 다시 읽고 시도
        continue;
      }
      this.pending.take(u.id, m, add);
      if (this.user?.id === u.id) this._remember(m, entry);
      done += add;
    }
    return done;
  }

  /**
   * 리더보드 (점수 높은 순, 같은 점수는 같은 순위). 필터 하나는 서버에서 색인 칸으로 거르고,
   * 겹친 조건(연령대 + 국가·팀)은 그 묶음의 상위 300개를 받아 화면에서 거른다. 1분 동안은 다시 읽지 않는다
   */
  async leaderboard(mode, filters = {}, limit = 100) {
    const keys = activeFilters(filters);
    const n = keys.length > 1 ? Math.max(limit, 300) : limit; // 받아 올 개수 (겹친 조건은 항상 300개: 랭킹 표와 내 순위가 같이 씀)
    const key = `${mode}|${keys.map((k) => `${k}=${rankGroup(k, filters[k])}`).join('&')}|${n}`;
    let hit = this._boards.get(key);
    if (!hit || Date.now() - hit.at >= BOARD_TTL) {
      const { query, orderBy, limit: lim, getDocs } = this.F;
      let q;
      if (!keys.length) q = query(this._scoreCol(mode), orderBy('score', 'desc'), lim(n));
      else {
        const k = ['team', 'country', 'ageGroup'].find((x) => keys.includes(x)); // 가장 좁은 묶음으로 서버에서 거름
        q = query(this._scoreCol(mode), ...this._groupWhere(k, filters[k]), orderBy(RANK_FIELDS[k], 'desc'), lim(n));
      }
      const snap = await getDocs(q);
      hit = { at: Date.now(), rows: competitionRanks(snap.docs.map((d) => d.data()).filter((s) => matches(s, filters))) };
      this._boards.set(key, hit);
    }
    return hit.rows.slice(0, limit);
  }

  /** 내 순위 { rank, total, score } (이 조건에 내 기록이 없으면 null) */
  async myRank(mode, filters = {}) {
    if (!this.user) return null;
    const mine = await this._myScore(mode);
    if (!mine || !matches(mine, filters)) return null;
    const keys = activeFilters(filters);
    if (keys.length > 1) { // 겹친 조건: 그 묶음의 상위 300개 안에서
      const rows = await this.leaderboard(mode, filters, 300);
      const me = rows.find((r) => r.uid === this.user.id);
      return me ? { rank: me.rank, total: rows.length, score: me.score } : null;
    }
    const [k] = keys;
    const [above, total] = await Promise.all([this._above(mode, mine.score, k, filters[k]), this._total(mode, k, filters[k])]);
    return { rank: above + 1, total: Math.max(total, above + 1), score: mine.score };
  }

  /** 게스트 점수가 정회원 랭킹에 있었다면 몇 위였을까 (같은 점수는 앞에 둠) — account.js rankAmong 과 같은 값 */
  async wouldRank(mode, score) {
    const [above, total] = await Promise.all([this._above(mode, Math.round(score)), this._total(mode)]);
    return { rank: above + 1, total: total + 1 };
  }

  /**
   * 이번 달 팀 순위 [{ rank, name, score, players }] (team-rank.js: 챌린지 5개 게임 · 잘한 5명 합 · 2명 이상).
   * 읽기: 게임마다 이번 달에 뛴 선수 수만큼. 첫 화면과 같은 기억(기기, 10분)을 같이 써서 첫 화면에서 본 뒤엔 다시 읽지 않는다
   */
  async teamBoard() {
    const { teamRanking, readMonthBoards, monthStart, cachedTeams, saveTeams } = await import('./team-rank.js');
    const hit = cachedTeams();
    if (hit) return hit;
    const since = monthStart();
    const rows = teamRanking(await readMonthBoards(this.F, this.db, since), { since });
    saveTeams(rows);
    return rows;
  }

  // ---- 내 정보 (활동 기록은 activity/{uid}: 본인만 읽고 씀) ----
  /** 내 게임별 최고 기록. keys: 확인할 랭킹 키 목록 (scores_{key}/{uid} 를 한 번에 읽음) */
  async myScores(keys = []) {
    if (!this.user) return [];
    const uid = this.user.id;
    const snaps = await Promise.all(keys.map((k) => this.F.getDoc(this._doc(`scores_${k}`, uid)).catch(() => null)));
    snaps.forEach((s, i) => { if (!s) return; const d = s.exists() ? s.data() : null; this._remember(keys[i], d); if (d) this._fixIdx(keys[i], d); });
    // 판수 = 기록 문서의 판수 + 아직 쓰지 않고 기기에 모아 둔 판수
    return snaps.map((s, i) => (s && s.exists() ? { mode: keys[i], score: s.data().score, at: s.data().at, plays: (s.data().plays || 1) + this.pending.get(uid, keys[i]) } : null)).filter(Boolean);
  }
  /** 이 게임에서 내 순위: { world: { rank, total }, country: { rank }, team: { rank } } (내 국가·팀 기록이 없으면 null) */
  async rankSummary(mode) {
    const u = this.user;
    if (!u) return null;
    const mine = await this._myScore(mode);
    if (!mine) return null;
    const part = async (k) => (u[k] && matches(mine, { [k]: u[k] }) ? { rank: (await this._above(mode, mine.score, k, u[k])) + 1 } : null);
    const [above, total, country, team] = await Promise.all([this._above(mode, mine.score), this._total(mode), part('country'), part('team')]);
    return { world: { rank: above + 1, total: Math.max(total, above + 1) }, country, team };
  }
  /**
   * 능력치 기준 (ability.js): 이 게임 나이대 1등·상위 10% 점수. 나이대 기록이 적으면 전체 기준.
   * 읽기: 기록 수 1~2 + 상위 10% 만큼 (10분 동안은 다시 읽지 않음)
   */
  async abilityRef(mode, ageGroup) {
    const ck = `${mode}|${ageGroup || ''}`, hit = (this._refs ||= new Map()).get(ck);
    if (hit && Date.now() - hit.at < REF_TTL) return hit.ref;
    let scope = 'group', total = ageGroup ? await this._total(mode, 'ageGroup', ageGroup) : 0;
    if (total < ABILITY_MIN_GROUP) { scope = 'all'; total = await this._total(mode); }
    let ref = null;
    if (total) {
      const rows = await this.leaderboard(mode, scope === 'group' ? { ageGroup } : {}, Math.max(1, Math.ceil(total * TOP_SHARE)));
      ref = refOf(rows.map((r) => r.score), total, scope);
    }
    this._refs.set(ck, { at: Date.now(), ref });
    return ref;
  }
  /** 이 점수가 그 기준(나이대 또는 전체) 안에서 몇 위인지 (같은 점수는 같은 순위) */
  async abilityRank(mode, score, ageGroup, scope = 'group') {
    return (await (scope === 'group' && ageGroup ? this._above(mode, score, 'ageGroup', ageGroup) : this._above(mode, score))) + 1;
  }
  /** maxAge: 읽은 지 이만큼(ms) 지났으면 다시 읽는다 (다른 기기에서 한 것을 보려고) */
  async getActivity(maxAge = Infinity) {
    if (!this.user) return null;
    const uid = this.user.id;
    if (this._act?.uid === uid && Date.now() - this._act.at <= maxAge) return this._act.data;
    const t = Date.now(), snap = await this.F.getDoc(this._doc('activity', uid));
    if (this._act?.uid === uid && this._act.at >= t) return this._act.data; // 읽는 사이에 한 판을 더했으면 그것이 새것이다 (옛것으로 덮지 않게)
    const data = cleanActivity(snap.exists() ? snap.data() : null, uid);
    this._act = { uid, data, at: Date.now() };
    return data;
  }
  /** 활동 더하기 (entry 가 없으면 오늘 출석만) */
  async recordActivity(entry = null) {
    if (!this.user) return null;
    // 차례로 더하고, 더한 값을 곧바로 기억한다: 서버 답을 기다리는 동안 다음 판이 끝나면 앞 판이 지워졌다 (2026-12-23)
    const uid = this.user.id, ref = this._doc('activity', uid);
    const add = (this._actTurn || Promise.resolve()).then(async () => {
      // 아이패드와 노트북을 번갈아 쓰면 서로 덮지 않게, 읽은 지 1분이 지났으면 다시 읽는다
      if (this._act?.uid === uid && Date.now() - (this._act.at || 0) > 60000) {
        const snap = await this.F.getDoc(ref).catch(() => null);
        if (snap?.exists()) this._act = { uid, data: cleanActivity(snap.data(), uid), at: Date.now() };
      }
      const a = addActivity(await this.getActivity(), entry);
      this._act = { uid, data: a, at: Date.now() };
      return a;
    });
    this._actTurn = add.catch(() => {});
    const a = await add;
    await this.F.setDoc(ref, a);
    return a;
  }

  /**
   * 내 방 맞추기 (room-save.js): 계정에 저장된 방(없으면 null)을 mix 에 넘기고, 새 방을 돌려주면 쓴다 (null 이면 이미 같아서 읽기 한 번으로 끝).
   * 쓸 때는 다시 읽고 합쳐서 쓴다: 그사이 다른 기기가 바꾼 것을 덮지 않게 (트랜잭션이라 mix 를 여러 번 부를 수 있다). uid 를 직접 받음: 로그아웃하는 중에도 그 사람 것으로
   */
  async syncRoom(uid, mix) {
    const ref = this._doc('rooms', uid), read = (s) => (s.exists() ? s.data() : null);
    if (!mix(read(await this.F.getDoc(ref)))) return;
    await this.auth?.currentUser?.getIdToken?.(); // 로그인 표가 오래됐는데 인터넷이 없으면 여기서 멈춘다 (트랜잭션 안에서는 답이 영영 안 올 수 있다)
    await this.F.runTransaction(this.db, async (tx) => { const was = read(await tx.get(ref)), next = mix(was); if (next) tx.set(ref, { ...was, ...next, uid, updatedAt: Date.now() }); });
  }

  /** 보내던 기록이 서버에 닿을 때까지 기다린다 (인터넷이 끊겼으면 ms 만). 화면을 새로 열기 전에 부른다 */
  settled(ms = 3000) {
    const sent = (async () => { await this._actTurn; await this.F.waitForPendingWrites(this.db); })().catch(() => {});
    return Promise.race([sent, new Promise((r) => setTimeout(r, ms))]);
  }

  // ---- 운영자 (규칙이 admins/{uid} 로 다시 검사) ----
  _needAdmin() { if (!this.user?.admin) throw new Error('운영자만 할 수 있습니다'); }
  _expiry(ms) { return ms == null ? null : this.F.Timestamp.fromMillis(ms); }

  async issueCode({ type = 'one', maxUses = 0, expiresAt = null, note = '' } = {}) {
    this._needAdmin();
    for (let i = 0; i < 6; i++) {
      const code = makeCode();
      const ref = this._doc('codes', code);
      if ((await this.F.getDoc(ref)).exists()) continue;
      const data = { type, uses: 0, maxUses: type === 'one' ? 1 : Math.max(0, Math.floor(Number(maxUses) || 0)), expiresAt: this._expiry(expiresAt), off: false, note: String(note || '').slice(0, 60), createdAt: Date.now(), by: this.user.id };
      await this.F.setDoc(ref, data);
      return { code, ...data, expiresAt: toMs(data.expiresAt) };
    }
    throw new Error('코드를 만들지 못했습니다. 다시 시도하세요');
  }

  /** 운영자가 만든 코드(오픈베타·1회용)만. 회원들의 초대 코드는 넣지 않는다 (단일 필드 색인만 쓰도록 정렬은 화면에서) */
  async listCodes() {
    this._needAdmin();
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'codes'), this.F.where('type', 'in', ['beta', 'one']), this.F.limit(300)));
    return snap.docs.map((d) => ({ code: d.id, ...d.data(), expiresAt: toMs(d.data().expiresAt), lastAt: toMs(d.data().lastAt) }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 100);
  }

  async updateCode(code, patch) {
    this._needAdmin();
    const p = {};
    if ('off' in patch) p.off = !!patch.off;
    if ('note' in patch) p.note = String(patch.note || '').slice(0, 60);
    if ('expiresAt' in patch) p.expiresAt = this._expiry(patch.expiresAt);
    if ('maxUses' in patch) p.maxUses = Math.max(0, Math.floor(Number(patch.maxUses) || 0));
    await this.F.updateDoc(this._doc('codes', normCode(code)), p);
    return { code: normCode(code), ...patch };
  }

  async membersInfo() {
    const snap = await this.F.getDoc(this._doc('meta', 'members'));
    return { ready: snap.exists(), count: snap.exists() ? snap.data().count || 0 : 0 };
  }

  /** 가입 준비(처음 한 번): 코드 없이 가입했던 예전 계정에 가입 순서대로 번호를 매기고 베타 멤버로 표시, 회원 수 문서를 만든다 */
  async initMembers() {
    this._needAdmin();
    const metaRef = this._doc('meta', 'members');
    if ((await this.F.getDoc(metaRef)).exists()) return { assigned: 0, ...(await this.membersInfo()) };
    const snap = await this.F.getDocs(this.F.collection(this.db, 'users'));
    const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    let no = Math.max(0, ...all.map((u) => (Number.isInteger(u.memberNo) ? u.memberNo : 0)));
    const legacy = all.filter((u) => !Number.isInteger(u.memberNo)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    for (let i = 0; i < legacy.length; i += 400) {
      const batch = this.F.writeBatch(this.db);
      for (const u of legacy.slice(i, i + 400)) batch.update(this._doc('users', u.id), { memberNo: ++no, beta: true });
      await batch.commit();
    }
    await this.F.setDoc(metaRef, { count: no });
    if (this.user) await this._loadProfile(this.user.id);
    return { assigned: legacy.length, ready: true, count: no };
  }

  // ---- 지역 광고(ads)·소식 받기(subscribers): 운영자 화면 › 광고·소식 (src/ops-ui.js). 규칙 16: 광고는 운영자만 쓰고, 신청 목록은 운영자만 읽는다 ----
  async listAds() {
    const snap = await this.F.getDocs(this.F.collection(this.db, 'ads'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  /** 광고 저장 (id 가 없으면 새로). 칸은 규칙이 허용하는 것만 */
  async saveAd(ad) {
    const keys = ['title', 'body', 'url', 'sponsor', 'country', 'lang', 'city', 'lat', 'lng', 'radiusKm', 'start', 'end', 'active', 'weight', 'createdAt'];
    const d = Object.fromEntries(keys.filter((k) => ad[k] !== undefined).map((k) => [k, ad[k]]));
    const ref = ad.id ? this._doc('ads', ad.id) : this.F.doc(this.F.collection(this.db, 'ads'));
    await this.F.setDoc(ref, d);
    return ref.id;
  }
  async deleteAd(id) { await this.F.deleteDoc(this._doc('ads', id)); }
  async listSubscribers() {
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'subscribers'), this.F.limit(5000)));
    return snap.docs.map((d) => { const x = d.data(); return { id: d.id, ...x, at: toMs(x.at) }; });
  }
  async deleteSubscriber(id) { await this.F.deleteDoc(this._doc('subscribers', id)); }

  async getSiteConfig() {
    try {
      const snap = await this.F.getDoc(this._doc('config', 'site'));
      const d = snap.exists() ? snap.data() : {};
      this.site = { ...d, betaEndsAt: FREE_FOREVER ? null : toMs(d.betaEndsAt) }; // 계속 무료: 베타 종료일은 쓰지 않음
      return this.site;
    } catch { return this.site || {}; }
  }

  async setSiteConfig(patch) {
    this._needAdmin();
    const p = { ...patch };
    if ('betaEndsAt' in p) p.betaEndsAt = this._expiry(p.betaEndsAt);
    await this.F.setDoc(this._doc('config', 'site'), p, { merge: true });
    return this.getSiteConfig();
  }

  // ---- 개발자에게 (한 사람당 문서 하나, 다시 보내면 고쳐짐. 처음 보낸 시각(at)은 서버 시간으로 남고 바뀌지 않음) ----
  _fb(d) { return { ...d, at: toMs(d.at), updatedAt: toMs(d.updatedAt) }; }

  async getMyFeedback() {
    if (!this.user) return null;
    const snap = await this.F.getDoc(this._doc('feedback', this.user.id));
    return snap.exists() ? this._fb(snap.data()) : null;
  }

  async sendFeedback({ good, fix }) {
    if (!this.user) throw new Error('로그인이 필요합니다');
    const err = validateFeedback({ good, fix });
    if (err) throw new Error(err);
    const u = this.user, ref = this._doc('feedback', u.id);
    const data = { uid: u.id, nick: u.nick, memberNo: Number.isInteger(u.memberNo) ? u.memberNo : null, good: String(good || '').trim(), fix: String(fix || '').trim(), updatedAt: this.F.serverTimestamp() };
    if ((await this.F.getDoc(ref)).exists()) await this.F.updateDoc(ref, data);
    else await this.F.setDoc(ref, { ...data, at: this.F.serverTimestamp() });
    const out = this._fb((await this.F.getDoc(ref)).data());
    this.user.feedbackAt = out.at;
    return out;
  }

  async listFeedback() {
    this._needAdmin();
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'feedback'), this.F.orderBy('updatedAt', 'desc'), this.F.limit(300)));
    return snap.docs.map((d) => this._fb(d.data()));
  }

  /**
   * 운영자: 전체 회원 목록 (가입 번호 순, 의견 보낸 시각·유지 여부 포함).
   * 베타 링크로 가입한 베타 멤버뿐 아니라 1회용 코드로 가입한 정회원, 코드 없이 가입했던 예전 계정까지 모두
   */
  async memberList(feedback = null) {
    this._needAdmin();
    // feedback: 부르는 쪽이 이미 읽은(또는 읽는 중인) 의견 목록 — 운영자 화면이 의견을 두 번 읽지 않게 (main.js adminData)
    const [us, fb] = await Promise.all([
      this.F.getDocs(this.F.query(this.F.collection(this.db, 'users'), this.F.limit(1000))),
      feedback || this.listFeedback(),
    ]);
    const at = new Map(fb.map((f) => [f.uid, f.at]));
    return us.docs.map((d) => ({ id: d.id, ...d.data(), until: toMs(d.data().until), feedbackAt: at.get(d.id) ?? null })).sort((a, b) => (a.memberNo || 0) - (b.memberNo || 0));
  }

  /** 운영자: 베타 멤버만 (베타 링크로 가입 또는 예전 계정) */
  async betaMembers() { return (await this.memberList()).filter(isBetaUser); }

  /** 운영자: 모든 회원의 활동 기록 activity/{uid} (출석·판 수·훈련 시간 통계용. 규칙: 운영자만 목록 읽기) */
  async activityList() {
    this._needAdmin();
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'activity'), this.F.limit(2000)));
    return snap.docs.map((d) => cleanActivity(d.data(), d.id));
  }

  /** 운영자: 회원 한 명의 게임별 최고 기록 (keys: 확인할 랭킹 키). 그 회원 기기에 모여 있는 판수는 아직 안 쓴 것이라 빠진다 */
  async memberScores(uid, keys = []) {
    this._needAdmin();
    const snaps = await Promise.all(keys.map((k) => this.F.getDoc(this._doc(`scores_${k}`, uid)).catch(() => null)));
    return snaps.map((s, i) => (s && s.exists() ? { mode: keys[i], score: s.data().score, at: s.data().at, plays: s.data().plays || 1 } : null)).filter(Boolean);
  }

  /** 운영자: 코드 하나 지우기 */
  async deleteCode(code) {
    this._needAdmin();
    await this.F.deleteDoc(this._doc('codes', normCode(code)));
  }

  /** 운영자: 랭킹 기록 하나 지우기 (욕설 같은 별명·이상한 기록을 공개 화면에서 내림. 규칙: scores_* 는 본인·운영자만 지움) */
  async deleteScore(mode, uid) {
    this._needAdmin();
    await this.F.deleteDoc(this._doc(`scores_${mode}`, uid));
    this._dropBoards(mode); // 지운 줄이 1분 동안 남아 보이지 않게
  }

  /** 운영자: 개발자에게 온 의견 하나 지우기 (그 멤버의 '의견 보냄' 기록도 함께 사라짐) */
  async deleteFeedback(uid) {
    this._needAdmin();
    await this.F.deleteDoc(this._doc('feedback', uid));
  }

  /**
   * 운영자: 베타 멤버(가입 정보) 지우기 — 프로필·의견·별명·아이디·활동 기록·내 방 문서를 지운다.
   * 로그인 계정(Firebase Auth)은 브라우저에서 지울 수 없어 콘솔에 남는다.
   */
  async deleteMember(uid) {
    this._needAdmin();
    if (uid === this.user?.id) throw new Error('지금 로그인한 운영자 계정은 지울 수 없습니다');
    const snap = await this.F.getDoc(this._doc('users', uid));
    const nickLower = snap.exists() ? snap.data().nickLower : null, loginId = snap.exists() ? snap.data().loginId : null;
    const b = this.F.writeBatch(this.db);
    b.delete(this._doc('users', uid));
    b.delete(this._doc('feedback', uid));
    if (nickLower) b.delete(this._doc('nicks', nickLower));
    if (loginId) b.delete(this._doc('ids', loginId));
    b.delete(this._doc('activity', uid));
    b.delete(this._doc('rooms', uid));
    await b.commit();
    // 그 회원이 보낸 인식 장면도 (따로 한 묶음: 지우기마다 규칙이 운영자 문서를 보므로 위 묶음과 합치면 한도에 가깝다)
    const c = this.F.writeBatch(this.db);
    for (let s = 0; s < CLIP_SLOTS; s++) this._dropClipInto(c, `${uid}_${s}`);
    await c.commit();
  }

  /** 운영자: 베타가 끝나도 정회원으로 유지 (기한 없음) */
  async keepMember(uid, kept = true) {
    this._needAdmin();
    await this.F.updateDoc(this._doc('users', uid), { kept: !!kept });
    if (this.user?.id === uid) this.user.kept = !!kept;
    return { id: uid, kept: !!kept };
  }

  /**
   * 운영자: 이용권 주기(until = 기한 ms) / 거두기(until = null). 규칙이 베타 종료 뒤 until 까지 정회원으로 본다.
   * kind = 이용권 종류 (추첨 '3m', 회원 현황에서 달력으로 연장 'ext')
   */
  async grantCoupon(uid, until, kind = `${COUPON_MONTHS}m`) {
    this._needAdmin();
    const patch = { until: until ? this.F.Timestamp.fromMillis(until) : null, coupon: until ? kind : null };
    await this.F.updateDoc(this._doc('users', uid), patch);
    if (this.user?.id === uid) Object.assign(this.user, { until: until ?? null, coupon: patch.coupon });
    return { id: uid, until: until ?? null };
  }

  /** 의견 추첨 결과 config/lottery (공개: 당첨 발표용 별명·번호만) */
  async getLottery() {
    const snap = await this.F.getDoc(this._doc('config', 'lottery'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return { ...d, at: toMs(d.at), until: toMs(d.until) };
  }
  async saveLottery(data) {
    this._needAdmin();
    await this.F.setDoc(this._doc('config', 'lottery'), data);
    return data;
  }

  /** 운영자 > 노출 정보: visibility/{YYYY-MM-DD} 검색·AI 노출 점검 기록 (운영자만, 새것부터 60개) */
  async listVisibility() {
    this._needAdmin();
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'visibility'), this.F.orderBy('date', 'desc'), this.F.limit(60)));
    return snap.docs.map((d) => d.data());
  }
  async saveVisibility(snap) {
    this._needAdmin();
    await this.F.setDoc(this._doc('visibility', snap.date), snap);
    return snap;
  }
  async deleteVisibility(date) {
    this._needAdmin();
    await this.F.deleteDoc(this._doc('visibility', date));
  }

  // ---- 인식 오류 장면 보내기 (opt-in, clip-report.js): clipReports/{uid}_{0~2} 머리 문서 + parts/{0~3} 조각 (firestore.rules 14) ----
  _clipDoc(id, part = null) { return part == null ? this._doc('clipReports', id) : this._doc('clipReports', id, 'parts', String(part)); }
  /** 장면 하나(머리 문서 + 조각 0~3) 지우기를 묶음에 더한다 (없는 문서를 지워도 된다) */
  _dropClipInto(b, id) {
    b.delete(this._clipDoc(id));
    for (let i = 0; i < CLIP_MAX_PARTS; i++) b.delete(this._clipDoc(id, i));
  }

  /**
   * 장면 보내기 켜기·끄기 (내 정보). 만 14세 미만은 guardian(보호자가 함께 읽고 동의함)이 있어야 켜진다.
   * 끄면 내가 보낸 장면도 지운다 (프로필 수정과 한 묶음). 반환: { clipOk, deleted (지운 장면 수) }
   */
  async setClipConsent(on, { guardian = false } = {}) {
    if (!this.user) throw new Error('로그인이 필요합니다');
    const uid = this.user.id, clipOk = clipConsent({ on, age: this.user.age, guardian });
    const used = clipOk ? [] : (await this.clipSlots()).filter((s) => s.at != null);
    const b = this.F.writeBatch(this.db);
    b.update(this._doc('users', uid), { clipOk });
    for (const s of used) this._dropClipInto(b, `${uid}_${s.slot}`);
    await b.commit();
    this.user.clipOk = clipOk;
    return { clipOk, deleted: used.length };
  }

  /** 내 장면 칸 [{ slot, at }] (at 이 null 이면 빈 칸). 규칙: 본인은 자기 칸 머리 문서만 읽는다 */
  async clipSlots() {
    if (!this.user) return [];
    const uid = this.user.id;
    const snaps = await Promise.all(Array.from({ length: CLIP_SLOTS }, (_, s) => this.F.getDoc(this._clipDoc(`${uid}_${s}`))));
    return snaps.map((s, slot) => ({ slot, at: s.exists() ? toMs(s.data().at) ?? 0 : null }));
  }

  /**
   * 장면 하나 보내기 (rep = clip-report.js packClip + { mode, reason, q }): 빈 칸, 없으면 가장 오래된 칸에.
   * 머리 문서와 조각을 한 묶음으로 쓰고, 그 칸에 예전 장면의 남는 조각이 있으면 함께 지운다. 반환: { id, slot }
   */
  async sendClipReport(rep) {
    if (!this.user) throw new Error('로그인이 필요합니다');
    if (this.user.clipOk !== true) throw new Error(CLIP_OFF_MSG);
    const err = validClipReport(rep);
    if (err) throw new Error(err);
    const uid = this.user.id, slot = chooseSlot(await this.clipSlots()), id = `${uid}_${slot}`, rev = makeRev();
    const b = this.F.writeBatch(this.db);
    b.set(this._clipDoc(id), { ...clipHead(this.user, rep, rev), at: this.F.serverTimestamp() });
    rep.parts.forEach((p, i) => b.set(this._clipDoc(id, i), { rev, i, b: this.F.Bytes.fromUint8Array(p) }));
    for (let i = rep.parts.length; i < CLIP_MAX_PARTS; i++) b.delete(this._clipDoc(id, i));
    await b.commit();
    return { id, slot };
  }

  /** 내가 보낸 장면 모두 지우기. 반환: 지운 장면 수 */
  async deleteMyClipReports() {
    if (!this.user) return 0;
    const uid = this.user.id, used = (await this.clipSlots()).filter((s) => s.at != null);
    if (!used.length) return 0;
    const b = this.F.writeBatch(this.db);
    for (const s of used) this._dropClipInto(b, `${uid}_${s.slot}`);
    await b.commit();
    return used.length;
  }

  /** 운영자: 플레이어가 보낸 장면 목록 (새것부터 n개) */
  async listClipReports(n = CLIP_LIST_MAX) {
    this._needAdmin();
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'clipReports'), this.F.orderBy('at', 'desc'), this.F.limit(n)));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id, at: toMs(d.data().at) }));
  }

  /** 운영자: 장면 하나 받기 — 조각을 차례로 읽어 rev 를 확인하고 이어 붙여 푼다. 반환: { head, text (장면 파일 JSON) } */
  async readClipReport(id) {
    this._needAdmin();
    const h = await this.F.getDoc(this._clipDoc(id));
    if (!h.exists()) throw new Error('없는 장면입니다');
    const head = { ...h.data(), id, at: toMs(h.data().at) };
    const n = Math.max(1, Math.min(CLIP_MAX_PARTS, Number(head.parts) || 1));
    const snaps = await Promise.all(Array.from({ length: n }, (_, i) => this.F.getDoc(this._clipDoc(id, i))));
    const parts = snaps.map((s) => (s.exists() && s.data().b?.toUint8Array ? { rev: s.data().rev, i: s.data().i, b: s.data().b.toUint8Array() } : null));
    return { head, text: await clipTextOf(head, parts) };
  }

  /** 운영자: 장면 하나 지우기 (머리 문서 + 조각) */
  async deleteClipReport(id) {
    this._needAdmin();
    const b = this.F.writeBatch(this.db);
    this._dropClipInto(b, id);
    await b.commit();
  }

  /** 운영자: 끝난 휴대폰 카메라 연결 문서(rtc) 지우기 (운영자 창을 열 때). exp 가 지난 문서는 이미 못 쓰지만 네트워크 주소가 남아 있을 수 있다.
   *  자동 삭제(TTL 정책)는 결제 계정이 있어야 해서 이렇게 지운다 (2026-12-22). 반환: 지운 수 */
  async purgeOldRtc() {
    this._needAdmin();
    const now = this.F.Timestamp.fromMillis(Date.now());
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'rtc'), this.F.where('exp', '<', now), this.F.limit(200)));
    for (let i = 0; i < snap.docs.length; i += CLIP_DEL_BATCH) {
      const b = this.F.writeBatch(this.db);
      for (const d of snap.docs.slice(i, i + CLIP_DEL_BATCH)) b.delete(d.ref);
      await b.commit();
    }
    return snap.docs.length;
  }

  /** 운영자: 지난달까지의 나라 대항 한 사람 기록(battle/…/players) 지우기 (운영자 창을 열 때). 나라 합계는 남긴다. 반환: 지운 수 */
  async purgeOldBattle(games = ['reaction', 'lab'], now = Date.now()) {
    this._needAdmin();
    const d = new Date(now + 9 * 3600e3), months = [1, 2, 3].map((k) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, 1)); return x.getUTCFullYear() * 100 + x.getUTCMonth() + 1; });
    let gone = 0;
    for (const g of games) for (const m of months) {
      const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'battle', `${g}-${m}`, 'players'), this.F.limit(400)));
      for (let i = 0; i < snap.docs.length; i += 100) {
        const b = this.F.writeBatch(this.db);
        for (const x of snap.docs.slice(i, i + 100)) b.delete(x.ref);
        await b.commit();
      }
      gone += snap.docs.length;
    }
    return gone;
  }

  /** 운영자: days 일 지난 장면 지우기 (운영자 목록을 열 때). 반환: 지운 수 */
  async purgeClipReports(days = CLIP_KEEP_DAYS) {
    this._needAdmin();
    const cutoff = this.F.Timestamp.fromMillis(Date.now() - days * 86400000);
    const snap = await this.F.getDocs(this.F.query(this.F.collection(this.db, 'clipReports'), this.F.where('at', '<', cutoff), this.F.limit(100)));
    for (let i = 0; i < snap.docs.length; i += CLIP_DEL_BATCH) {
      const b = this.F.writeBatch(this.db);
      for (const d of snap.docs.slice(i, i + CLIP_DEL_BATCH)) this._dropClipInto(b, d.id);
      await b.commit();
    }
    return snap.docs.length;
  }
}
