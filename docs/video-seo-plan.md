# 첫 화면 플레이 영상: 촬영 목록과 검색(SEO)·AI 노출을 위한 배치

> 2026-12-16: 홈이 방에서 링크장으로 바뀌는 첫 화면으로 새로 만들어지면서 `HERO_VIDEO` 자리는 없앴다. 영상이 생기면 사용 가이드나 홈의 'TV 보며 하기' 구역에 새로 자리를 만든다.

목표: 영상이 ① 처음 온 사람에게 "이게 뭔지" 3초 안에 보여 주고 ② 첫 화면 속도(LCP·CLS)를 떨어뜨리지 않고
③ 구글 동영상 검색·유튜브·AI 답변에서 따로 잡히게 한다. 자리는 이미 만들어 두었다 (`tools/hub-content.mjs` 의 `HERO_VIDEO`).

## 1. 찍을 영상 (3가지면 충분)

| # | 이름 | 길이·비율 | 내용 | 어디에 |
|---|---|---|---|---|
| A | 첫 화면 반복 영상 | 10~15초, 16:9 (1280×720), **소리 없음** | 화면 반은 거실에서 스틱을 움직이는 손·퍽(얼굴 없이 허리 아래), 반은 게임 화면(아케이드: 코인을 먹고 퍽을 피함). 마지막 1초에 점수 | 허브 맨 위 (`/`, `/en/`, `/ja/`) |
| B | 사용법 영상 | 60~90초, 16:9, 말 + 자막 | 휴대폰 세우기(1~1.5m) → 영역 맞추기 → 퍽 등록(원에 3초) → 게임 1판 → 결과 카드 공유 | 유튜브에 올리고 가이드(`/guide/`)에 링크·구조화 데이터 |
| C | 세로 쇼츠 | 15~30초, 9:16 | "이 점수 깰 수 있어?" — 결과 카드로 끝나는 도전 영상. 나라별 자막(한·영·일) | 인스타 릴스·유튜브 쇼츠·틱톡 |

촬영 요령
- 카메라 높이 1~1.5m, 밝은 바닥 + 검정·주황 퍽 (가이드와 같은 세팅이라 영상이 곧 사용법이 된다)
- 아이가 나오면 **보호자 서면 동의**, 얼굴·학교·팀 이름이 보이지 않게 (손·스틱·퍽 위주)
- 게임 화면은 노트북 화면 녹화(OBS·윈도우 Win+Alt+R)와 휴대폰 촬영을 나란히 편집

## 2. 파일 만들기

- A: `media/hero-loop.mp4` (H.264, 1~3MB, `-movflags +faststart`), 선택 `media/hero-loop.webm` (VP9),
  첫 장면 그림 `media/hero-poster.jpg` (1280×720, 100KB 안쪽). ffmpeg 예:
  `ffmpeg -i in.mov -t 14 -vf scale=1280:-2 -an -c:v libx264 -crf 26 -preset slow -movflags +faststart media/hero-loop.mp4`
  `ffmpeg -ss 2 -i media/hero-loop.mp4 -frames:v 1 -q:v 4 media/hero-poster.jpg`
- 말이 있으면 자막 `media/hero.ko.vtt` 등 (A는 말이 없으니 생략)

## 3. 넣는 법 (코드 한 곳)

1. `tools/hub-content.mjs` 의 `HERO_VIDEO` 에 `src`, `webm`, `poster`, `uploadDate`(YYYY-MM-DD), `duration`(예: `PT14S`), 유튜브에 올렸다면 `youtube` 를 채운다
2. `.github/workflows/pages.yml` 의 두 번째 `cp -r` 줄에 `media` 를 더한다 (폴더가 생긴 뒤에만 — 없으면 배포가 실패)
3. `node tools/build-site.mjs` → 허브 맨 위에 `<video autoplay muted loop playsinline preload="metadata" poster>` 와
   `VideoObject` 구조화 데이터(name·description·thumbnailUrl·uploadDate·duration·contentUrl·embedUrl), 포스터 `preload` 가 자동으로 들어간다

## 4. 검색 점수를 지키는 원칙 (이미 만든 자리가 따르는 것)

- **LCP**: 첫 화면에서 가장 큰 요소는 포스터 그림이 되게 한다 → `poster` + `<link rel="preload" as="image">`. 영상 파일은 `preload="metadata"` 로 늦게 받는다
- **CLS 0**: `width/height`(1280×720)를 영상에 적어 자리를 미리 잡는다
- **자동 재생 조건**: `muted` + `playsinline` (아이폰). 소리 있는 영상(B)은 자동 재생하지 말고 유튜브 링크로
- **동영상 검색**: 영상마다 전용 설명 글(무엇을 보여 주는지 2~3문장)을 같은 페이지에 텍스트로 둔다 — `figcaption` 이 그 역할.
  구글은 한 페이지의 **주된 내용이 영상**일 때 동영상 결과로 잘 잡으므로, 사용법 영상(B)은 가이드 페이지에 넣는다
- **AI 답변**: 영상 내용을 글로 옮긴 요약(자막·스크립트)을 페이지에 함께 두면 AI 가 인용할 수 있다. B의 대본을 가이드의 '처음 세팅' 단계와 같은 말로 쓴다
- **유튜브 + 사이트 둘 다**: 유튜브 설명란 첫 줄에 `https://puck-trainer.com/?utm_source=youtube&utm_medium=video` 링크, 사이트에는 `embedUrl` 로 유튜브 주소 (유튜브 iframe 은 CSP 를 바꿔야 하므로 지금은 링크로만)
- **나라별**: 같은 영상이라도 제목·설명·자막을 그 나라 말로 따로 (칼럼처럼 번역 티 안 나게). 일본 쇼츠는 「陸トレ」「ハンドリング練習」, 북미는 "stick handling drills at home" 를 제목 앞쪽에
