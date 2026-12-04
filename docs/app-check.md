# App Check 켜는 순서 (스팸·자동 가입 막기)

가입 코드 없이 누구나 가입할 수 있게 바꿨기 때문에, 봇이 가입이나 소식 받기를 마구 보낼 수 있습니다.
App Check 를 켜면 **puck-trainer.com 화면에서 온 요청만** Firestore와 로그인을 쓸 수 있습니다.
reCAPTCHA v3 는 화면 뒤에서 사람인지 점수를 매깁니다. 체크 상자나 그림 고르기는 없습니다.

코드는 준비돼 있습니다. `src/firebase-config.js` 의 `appCheckSiteKey` 가 비어 있으면 아무 일도 하지 않습니다.

## 1. reCAPTCHA v3 키 만들기 (운영자가 직접)

1. https://www.google.com/recaptcha/admin/create 에 들어갑니다. Firebase 와 같은 Google 계정을 씁니다.
2. 유형은 **점수 기반(v3)** 을 고릅니다.
3. 도메인에는 `puck-trainer.com` 와 `www.puck-trainer.com` 를 넣습니다. 쓰고 있다면 `ochodoit.github.io` 도 넣습니다.
4. 만들면 키가 두 개 나옵니다.
   - **사이트 키**: 공개값입니다. 코드에 넣어도 됩니다.
   - **비밀 키**: 코드나 git 에 넣으면 안 됩니다. 2단계에서 Firebase 콘솔에만 붙여 넣습니다.

## 2. Firebase 콘솔에 등록

1. Firebase 콘솔에서 headsuppuck 프로젝트를 열고, **App Check → 앱** 으로 갑니다.
2. 웹 앱 `puck-trainer` 에서 **reCAPTCHA** 를 고르고, 1단계의 **비밀 키**를 붙여 넣은 뒤 저장합니다.
3. 아직 **시행(Enforce)은 누르지 않습니다.**

## 3. 사이트 키를 코드에 넣고 배포

`src/firebase-config.js` 를 다음처럼 고칩니다.

```js
export const appCheckSiteKey = "6L…(사이트 키)";
```

그다음 `node tools/build-site.mjs` 를 돌리고 커밋한 뒤 배포합니다.

- 개인정보 처리방침의 수탁자 목록에 reCAPTCHA 가 저절로 들어갑니다. 한국어·영어·일본어 모두 해당합니다.
- 게임, 휴대폰 카메라 화면, 허브(지역 광고·소식 받기)의 요청에 App Check 토큰이 붙습니다.
- 내 컴퓨터(localhost, 192.168.x.x 등)에서는 켜지지 않습니다.

## 4. 1~2주 지켜본 뒤 시행

1. App Check 화면의 **측정항목**에서 Cloud Firestore 와 Authentication 을 봅니다.
2. **확인된 요청**이 대부분이고 **확인되지 않은 요청**이 봇이나 오래된 앱뿐이면, 서비스마다 **시행**을 누릅니다.
3. 시행한 뒤에는 토큰이 없는 요청이 거절됩니다. 문제가 생기면 같은 화면에서 시행을 끄면 바로 원래대로 돌아갑니다.

## 알아 둘 것

- 비용: reCAPTCHA 평가는 요청마다가 아니라 App Check 토큰을 새로 받을 때만 셉니다. 토큰은 기본 1시간마다 받습니다. 무료 한도는 한 달 1만 번 평가로 알려져 있지만 바뀔 수 있으니, 1단계 화면이나 Google Cloud 콘솔에서 지금 한도를 확인합니다. Firebase 는 Spark(무료) 요금제 그대로 씁니다.
- 시행 뒤 로컬에서 시험하려면 App Check 화면에서 **디버그 토큰**을 등록합니다. 지금 코드는 로컬에서 App Check 를 아예 켜지 않으므로, 로컬 시험에는 시행 전 상태가 편합니다.
- Firestore 규칙(`firestore.rules`)에도 이미 막는 장치가 있습니다. 소식 받기는 동의 문구와 시각을 확인하고, 가입은 `openJoinOk` 를 확인합니다. App Check 는 그 앞에서 한 번 더 거릅니다.
