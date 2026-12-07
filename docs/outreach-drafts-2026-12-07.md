# 바깥 소개 글 초안 (2026-12-07)

노출 점검 보고서(docs/exposure-report-2026-12-07.md) 6장 2번과 3번을 위한 초안입니다.
모두 사용자 계정으로 올리는 글이라 아직 아무 데도 올리지 않았습니다.

`[ ]` 안은 사용자만 쓸 수 있는 부분입니다(만든 이유 같은 실제 이야기). 사실이 아니면 그 줄을 지웁니다.
글 속 사실은 사이트 FAQ와 가이드(12/7 기준)에서 가져왔습니다.

---

## 1. itch.io

### 먼저 정할 것: 어떤 방식으로 올릴지

| | A. 링크만 있는 페이지 | B. itch.io 안에서 바로 하는 판 |
|---|---|---|
| 하는 일 | 소개 글과 사진, 사이트 링크만 | 게임을 손님 모드로 묶어 올림 (랭킹, 가입 없음. 랭킹은 사이트로 안내) |
| 드는 일 | 페이지만 만들면 끝 | 개발 작업 따로 필요 (주소를 상대 경로로, 로그인 끄기, 묶음 파일 만들기) |
| itch.io 검색과 둘러보기 | **안 나옴**. itch.io 창업자가 "다른 곳 링크만 있는 페이지는 색인하지 않는다"고 밝혔습니다 | 나옴 (HTML5, 웹캠 태그 목록에도) |
| 카메라 | 해당 없음 | 됨. itch.io 게임 창이 카메라를 허용합니다 (Puckcam Arena 페이지에서 확인) |

추천: **B**. AI 들이 Puckcam Arena 를 찾는 이유가 itch.io 의 HTML5, 웹캠 게임 목록에 있어서입니다. A 는 거기에 들어가지 못합니다.
B 를 고르시면 개발 작업부터 하고, 아래 글은 그대로 씁니다.

**12/7 B 로 정함. 묶음 만들어 둠** (`node tools/build-itch.mjs` → `dist/puck-dribble-trainer-itch.zip`, 검사 `node test/itch-check.mjs`)

- 영어가 첫 화면(index.html), 한국어 ko.html, 일본어 ja.html. 언어 단추로 오갑니다.
- 가입, 로그인, 랭킹 창, 커뮤니티, 다른 휴대폰 카메라 연결, 바로가기 칸이 없습니다. 기록은 그 기기에만 남습니다.
- 랭킹 단추, 게임 고르기의 아홉째 칸, 결과 화면은 공식 사이트(새 탭)로 안내합니다. 주소에 `utm_source=itch.io` 가 붙어 사이트 통계에서 나눠 볼 수 있습니다.
- 공식 사이트의 주소 검사는 그대로입니다. itch.io 주소에서도 돌게 하는 스위치(`src/edition.js` 의 `ITCH`)는 묶음 안에서만 켜집니다.

### itch.io 에 올리는 순서 (사용자 계정)

1. itch.io 로그인 → 오른쪽 위 화살표 → **Upload new project**
2. Title, Short description, Classification, Genre, Tags 는 아래 글 그대로
3. **Kind of project: HTML**
4. Uploads: zip 올리고 **This file will be played in the browser** 체크
5. Embed options
   - Viewport dimensions: **960 × 640** (이 크기로 시험함)
   - **Mobile friendly** 체크 (Orientation: Default)
   - **Fullscreen button** 체크
   - SharedArrayBuffer support: 끔
6. Pricing: **No payments** (계속 무료)
7. Visibility: 처음엔 **Draft** 로 저장 → 미리 보기에서 카메라 켜기까지 확인 → **Public**
8. 저장 뒤 Edit theme 은 그대로 둬도 됩니다. 스크린샷 5장은 아래 목록대로

게임을 고친 뒤에는 묶음을 다시 만들어 같은 프로젝트의 Uploads 에서 zip 을 바꿔 올립니다.

### 페이지 글 (영어)

**Title**: Puck Dribble Trainer

**Short description**: Free off-ice stickhandling game. Your phone or laptop camera tracks a real puck on the floor.

**Classification**: Games / **Kind**: HTML / **Genre**: Sports

**Tags**: hockey, ice-hockey, stickhandling, sports, training, webcam, exergame, fitness, family-friendly

**Inputs**: Webcam, Mouse, Touchscreen

**Body**:

> Practice hockey stickhandling at home with a real stick and puck. Your phone, iPad or laptop camera watches the floor and follows your puck, and the game turns it into drills.
>
> **How it works**
> 1. Stand your device 1–1.5 m (3–5 ft) high, looking down at the floor.
> 2. Drag the four corners on screen to fit your practice area.
> 3. Hold your puck in the center circle for 3 seconds. A ball or a bottle cap works too, as long as it stands out from the floor.
>
> **7 games**: Arcade, Dodge, Wide Dribble, Figure 8, Quick Hands, Reaction Target and Free Practice. Arcade, Dodge, Wide Dribble and Quick Hands come in 1, 3 or 5 minute lengths.
>
> **Good to know**
> - Free. No account needed to play.
> - The camera video stays on your device. It is not saved or uploaded.
> - Single-color pucks and balls work best. An orange ball is the safest choice on concrete or outdoors.
> - Available in English, Japanese and Korean.
>
> Leaderboards (world, country, team and age group), the full guide and more drills are on the main site: https://puck-trainer.com/en/

**Screenshots** (5장): 거실 바닥 세팅 사진(손, 스틱, 퍽만), 4 모서리 맞추기 화면, 게임 화면 2장, 결과 화면.
아이 얼굴, 학교, 팀복 이름이 나오는 사진은 쓰지 않습니다(홍보 계획의 규칙).

---

## 2. 레딧

### 게시판 규칙 (12/7 읽음)

| 게시판 | 회원 | 소개 글 규칙 | 할 일 |
|---|---|---|---|
| r/hockeyplayers | 약 3.7만 | 만든 사람이라고 솔직히 밝히기, 다른 글에도 참여하기, 일주일에 한 번 넘게 올리지 않기 | **소개 글 1편** |
| r/youthhockey | | 앱 소개 글은 운영진 승인 필요. 고정된 '하키 앱 모음 글(megathread)'에 올리라고 함 | **모음 글에 댓글 1개** |
| r/hockeycoaches | | 코칭과 직접 관련 있고 쓸모 있는 내용만. 링크만 던지는 홍보 금지 | 위 둘의 반응을 본 뒤, 토론 글로 |
| r/hockey | 약 15만 | 자기 글 1편에 남의 글 3편 비율, 판매 금지 | **올리지 않음** (새 계정은 비율을 못 맞춤) |

올리기 전에: 계정으로 하키 글에 댓글을 며칠 달아 두면 자동 필터에 덜 걸립니다. 같은 글을 여러 게시판에 동시에 올리지 않습니다.

링크 꼬리표: `https://puck-trainer.com/en/play/?utm_source=hockeyplayers&utm_medium=reddit&utm_campaign=holiday_break`
(r/youthhockey 는 `utm_source=youthhockey`)

### r/hockeyplayers 소개 글

**Title**: I made a free browser game that tracks a real puck with your phone camera (off-ice stickhandling)

**Body**:

> Full disclosure: I made this, so this is self-promo.
>
> [Why you made it, in one or two lines. Only if true. For example: who you made it for and what you were missing.]
>
> It's called Puck Dribble Trainer. You stand a phone, iPad or laptop about 3–5 ft up, looking at the floor, mark the four corners of your space and hold your puck in a circle for 3 seconds. Then the camera follows the puck and you play one of 7 drills: dodging, wide dribbles, figure 8s, quick hands, reaction targets and a few more.
>
> - Free, runs in Safari or Chrome, nothing to install
> - No account needed. Sign up only if you want the leaderboards
> - The video stays on your device
>
> What doesn't work well yet: multi-colored balls, and a black puck on dark concrete. An orange ball is the safest bet.
>
> I'd really like to hear from people who train at home. Does tracking hold up on your floor, and what drills would you want next?
>
> (link)

올린 뒤 하루 이틀은 댓글에 직접 답합니다. 비판 댓글에도 고맙다고 하고 고칠 점은 적어 둡니다.

### r/youthhockey 앱 모음 글 댓글

> Puck Dribble Trainer (I'm the maker): a free browser game for off-ice stickhandling. The phone or laptop camera tracks a real puck or ball on the floor, with 7 drills. No app and no account needed to play. Leaderboards are split by age group (U8 to U18). Feedback from parents very welcome: (link)

### r/hockeycoaches 토론 글 (나중에)

> **Title**: How do you handle off-ice homework over the holiday break?
>
> For U10–U14, do you give players anything to do at home over the break? Stickhandling, dryland, nothing at all?
>
> I'm curious what actually gets done. [Your own experience in one line, only if true. Otherwise delete this.]
>
> Disclosure: I built a free camera-based stickhandling game for this (link in comments if anyone wants it), but I'm more interested in what has worked for you.

링크는 본문이 아니라 누가 물어보면 댓글로 답니다(게시판 3번 규칙).

---

## 3. 네이버 블로그

목적: 네이버 검색에 사이트가 아직 0건이라, 블로그 글로 먼저 검색에 들어가고 사이트로 연결합니다.
노리는 검색어: `아이스하키 집에서 연습`, `스틱핸들링 연습`, `아이스하키 지상훈련`, `퍽 드리블 트레이너`.

**제목**: 아이스하키 집에서 연습하는 법, 휴대폰 카메라로 하는 무료 스틱핸들링 게임

**본문**:

> 링크 시간이 부족한 겨울, 집에서 스틱핸들링을 연습할 방법을 찾는 분들이 많아요.
> 거실 바닥에 퍽을 놓고 휴대폰 카메라로 하는 무료 게임, 퍽 드리블 트레이너를 소개합니다.
>
> [만든 이유 한두 줄. 사실일 때만.]
>
> **어떤 게임인가요**
> 휴대폰, 아이패드, 노트북 카메라가 바닥의 진짜 퍽을 따라가요. 스틱으로 퍽을 움직이면 그게 게임 조작이 됩니다.
> 앱 설치 없이 사파리나 크롬에서 바로 하고, 가입하지 않아도 7가지 게임을 모두 무료로 할 수 있어요.
>
> [사진: 거실 바닥에 퍽과 스틱, 휴대폰을 세워 둔 모습. 손, 스틱, 퍽만 나오게]
>
> **준비는 세 단계예요**
> 1. 휴대폰이나 노트북을 바닥에서 1~1.5m 높이에 두고 바닥을 내려다보게 세워요.
> 2. 화면에서 네 모서리를 끌어 연습 구역에 맞춰요.
> 3. 퍽을 가운데 원에 3초 두면 색을 익혀요. 퍽이 없으면 바닥과 색이 다른 공이나 병뚜껑도 돼요.
>
> [사진: 네 모서리 맞추는 화면]
>
> **7가지 게임**
> 아케이드, 퍽 피하기, 와이드 드리블, 8자 드리블, 퀵 핸즈, 반응 타겟, 자유 연습.
> 아케이드, 퍽 피하기, 와이드 드리블, 퀵 핸즈는 1분, 3분, 5분 중에 골라서 하루 15분 루틴으로 쓰기 좋아요.
>
> [사진: 게임 화면]
>
> **잘 되는 바닥과 퍽**
> 흰 슈팅 패드나 밝은 단색 매트가 가장 잘 돼요. 흰 바닥엔 검정, 주황, 빨간 퍽이나 공이 좋고, 어두운 바닥엔 흰색이나 형광이 좋아요.
> 차고 콘크리트나 바깥에서는 주황 공이 가장 안정적이었어요.
>
> **자주 묻는 것**
> - 무료인가요? 네. 7가지 게임 모두 무료이고, 가입도 무료예요.
> - 카메라 영상이 저장되나요? 아니요. 퍽 위치를 찾는 데만 쓰고 저장하거나 보내지 않아요.
> - 몇 살부터 하나요? 나이 제한은 없어요. 어린 선수는 부모님과 같이 시작하는 걸 권해요.
> - TV로 볼 수 있나요? 네. 노트북과 웹캠을 HDMI로 TV에 연결하는 방법이 가장 좋아요.
>
> 집에서 하는 연습 루틴이 더 궁금하시면 아래 글도 참고하세요.
> - 아이스하키 집에서 연습하는 법: 스틱핸들링 15분 루틴 (https://puck-trainer.com/columns/stickhandling-practice-at-home/)
> - 아이스하키 스틱 길이와 플렉스 고르는 법 (https://puck-trainer.com/columns/youth-hockey-stick-size/)
>
> 게임 바로 하기: https://puck-trainer.com/play/

**태그**: 아이스하키, 아이스하키연습, 스틱핸들링, 아이스하키지상훈련, 유소년아이스하키, 하키맘, 퍽드리블트레이너

블로그 글과 사이트 글이 문장까지 똑같으면 네이버가 유사 문서로 볼 수 있어서, 사이트 칼럼을 그대로 붙이지 않고 요약해서 링크합니다.

---

## 4. GitHub 저장소

**12/7 바꿈** (사용자 승인 뒤 브라우저로. GitHub API 로 설명, 홈페이지, 주제 8개 모두 확인)

바꾸기 전: 설명 없음, 홈페이지 주소가 예전 `https://ochodoit.github.io/puck-dribble-trainer/`, 주제(topics) 없음.

바꿀 값:

- **Description**: `Free browser game for off-ice hockey stickhandling: your phone, iPad or laptop camera tracks a real puck. 7 games, no app. Play at puck-trainer.com`
- **Website**: `https://puck-trainer.com/en/`
- **Topics**: `hockey`, `ice-hockey`, `stickhandling`, `computer-vision`, `webcam`, `browser-game`, `pwa`, `sports-training`

바꾸는 곳: 저장소 첫 화면 오른쪽 About 옆 톱니바퀴. 이 PC에는 GitHub CLI(gh)가 없어서, 승인하시면 브라우저로 바꾸거나 직접 바꾸시면 됩니다.
