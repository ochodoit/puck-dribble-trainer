// 온라인 랭킹(모든 기기 공유)용 Firebase 웹 앱 설정값 (프로젝트: headsuppuck, 앱: puck-trainer)
// 비밀번호가 아니라 웹페이지에 공개로 들어가는 값입니다. 보안은 firestore.rules가 담당합니다.
// null로 바꾸면 기기 내 저장소(localStorage)로 동작합니다.
export const firebaseConfig = {
  apiKey: "AIzaSyDOpF2qa1H2TIbSnbrEH3JDH7ibt0fzLBo",
  authDomain: "headsuppuck.firebaseapp.com",
  projectId: "headsuppuck",
  storageBucket: "headsuppuck.firebasestorage.app",
  messagingSenderId: "1005757240381",
  appId: "1:1005757240381:web:2df00a53dfad027471c654",
};

// App Check(스팸·자동 가입 막기)용 reCAPTCHA v3 '사이트 키'. 이것도 공개값입니다 (비밀 키는 Firebase 콘솔에만 넣습니다).
// 비어 있으면 App Check 를 쓰지 않습니다. 켜는 순서: docs/app-check.md
export const appCheckSiteKey = "";
