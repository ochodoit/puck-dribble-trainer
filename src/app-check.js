// Firebase App Check (스팸·자동 가입 막기): 이 사이트의 진짜 화면에서 온 요청만 Firestore·로그인을 쓰게 한다.
// reCAPTCHA v3 가 화면 뒤에서 사람인지 점수를 매기고, 통과한 요청에만 App Check 토큰이 붙는다.
// src/firebase-config.js 의 appCheckSiteKey 가 비어 있으면 아무것도 하지 않는다 (켜는 순서: docs/app-check.md).
//  - 게임(account-firebase.js)·휴대폰 카메라(cam/phone.js): Firebase 앱을 만든 직후 enableAppCheck(app)
//  - 허브·칼럼(hub.js, Firestore REST): appCheckHeaders() 를 fetch 머리에 붙인다
// 내 컴퓨터(localhost)에서는 켜지 않는다 — Firebase 콘솔에서 시행(Enforce)을 켠 뒤 로컬에서 시험하려면 디버그 토큰을 등록해야 한다
import { firebaseConfig, appCheckSiteKey } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';
const isDev = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname || '') || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(globalThis.location?.hostname || '');
const checks = new WeakMap();

/** Firebase 앱에 App Check 를 켠다 (키가 있고 공식 주소일 때만). 앱마다 한 번. 반환: App Check 인스턴스 또는 null */
export async function enableAppCheck(app) {
  if (!appCheckSiteKey || !app || isDev()) return null;
  if (checks.has(app)) return checks.get(app);
  try {
    const { initializeAppCheck, ReCaptchaV3Provider } = await import(`${SDK}/firebase-app-check.js`);
    const check = initializeAppCheck(app, { provider: new ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
    checks.set(app, check);
    return check;
  } catch (e) {
    console.warn('App Check unavailable', e); // 못 켜도 게임은 그대로 (콘솔에서 시행을 켰다면 요청이 거절될 수 있음)
    return null;
  }
}

let hubCheck = null;
/** Firestore REST 요청에 붙일 머리 (허브·칼럼). 키가 없거나 토큰을 못 받으면 빈 머리 — 시행 전에는 그래도 통과 */
export async function appCheckHeaders() {
  if (!appCheckSiteKey || isDev() || !firebaseConfig) return {};
  try {
    if (!hubCheck) {
      const { initializeApp, getApps } = await import(`${SDK}/firebase-app.js`);
      const app = getApps().find((a) => a.name === 'hub') || initializeApp(firebaseConfig, 'hub');
      hubCheck = await enableAppCheck(app);
    }
    const { getToken } = await import(`${SDK}/firebase-app-check.js`);
    const { token } = await getToken(hubCheck, false);
    return token ? { 'X-Firebase-AppCheck': token } : {};
  } catch { return {}; }
}
