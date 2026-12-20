---
name: 퍽 드리블 트레이너 (Puck Dribble Trainer)
description: 거실 바닥이 링크가 되는, 카메라로 하는 아이용 하키 스틱핸들링 훈련 게임
colors:
  puck-navy: "#0B1B33"
  puck-navy-lift: "#16305A"
  navy-soft: "#3A4A63"
  navy-mute: "#56657C"
  fresh-ice: "#E8F1F8"
  board-white: "#FFFFFF"
  coin-yellow: "#FFC72C"
  blue-line: "#1666C5"
  goal-lamp-red: "#D4262E"
typography:
  display:
    fontFamily: "Sansita, Noto Sans KR, system-ui, sans-serif"
    fontSize: "clamp(56px, 9vw, 84px)"
    fontWeight: 900
    lineHeight: 1
  headline:
    fontFamily: "Sansita, Noto Sans KR, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Sansita, Noto Sans KR, system-ui, sans-serif"
    fontSize: "clamp(22px, 4.4vw, 31px)"
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Poppins, Noto Sans KR, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Poppins, Noto Sans KR, system-ui, sans-serif"
    fontSize: "14.5px"
    fontWeight: 600
    letterSpacing: "0.01em"
rounded:
  input: "12px"
  card: "18px"
  modal: "26px"
  pill: "999px"
spacing:
  tap-min: "44px"
  button-y: "10px"
  button-x: "20px"
  modal-pad: "22px 26px 26px"
components:
  button-primary-yellow:
    backgroundColor: "{colors.coin-yellow}"
    textColor: "{colors.puck-navy}"
    rounded: "{rounded.pill}"
    padding: "16px 40px"
    height: "58px"
  button-navy:
    backgroundColor: "{colors.puck-navy}"
    textColor: "{colors.board-white}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
    height: "44px"
  button-navy-hover:
    backgroundColor: "{colors.puck-navy-lift}"
  button-ghost:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.puck-navy}"
    rounded: "{rounded.pill}"
    padding: "10px 14px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.fresh-ice}"
  input-field:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.puck-navy}"
    rounded: "{rounded.input}"
    padding: "9px 12px"
  modal-card:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.puck-navy}"
    rounded: "{rounded.modal}"
    padding: "{spacing.modal-pad}"
  chip:
    backgroundColor: "{colors.puck-navy}"
    textColor: "{colors.board-white}"
    rounded: "6px"
    padding: "6px 13px"
---

# Design System: 퍽 드리블 트레이너

## Overview

**Creative North Star: "우리 집 링크"**

거실 바닥이 링크가 됩니다. 화면은 흰 얼음판 위에 남색 선을 긋고, 노란 퍽과 코인을 올려놓은 것처럼 보입니다. 장식보다 알아보기가 먼저입니다. 초등학생이 혼자서 읽고 누를 수 있게 글자는 크고 말은 짧으며, 화면마다 눈에 띄는 단추는 하나뿐입니다.

밝고 또렷합니다. 바탕은 흰색과 얼음색이고 글자와 테두리는 거의 검은 남색이라 대비가 늘 높습니다. 부품은 평평하고 남색 1.5px 테두리로 모양을 잡습니다. 그림자로 띄우지 않습니다. 단추는 둥근 알약 모양에 최소 44px 높이라 장갑 낀 손가락이나 퍽으로도 누르기 쉽습니다.

색은 뜻을 가집니다. 파랑은 가야 할 곳, 노랑은 누를 것과 모을 것, 빨강은 피할 것과 경고입니다. 이 뜻이 흐려지면 아이가 화면을 읽지 못하므로 색을 꾸밈으로 쓰지 않습니다. 크림색이나 종이색 같은 따뜻한 바탕은 쓰지 않습니다.

**Key Characteristics:**
- 흰 얼음판 바탕, 남색 글자와 선, 대비가 늘 높음
- 화면마다 노란 주 단추 하나
- 평평한 면과 1.5px 남색 테두리, 그림자 거의 없음
- 둥근 알약 단추, 최소 44px
- 큰 제목과 숫자는 Sansita와 Noto Sans KR 900
- 게임 판 위에는 글 팝업이나 화살표를 두지 않음

## Colors

얼음과 남색 선 위에 뜻이 정해진 세 가지 강조색만 얹는 팔레트입니다.

### Primary
- **퍽 남색** (#0B1B33): 글자, 테두리, 어두운 띠, 남색 단추, 칩 바탕. 화면의 뼈대입니다.
- **코인 노랑** (#FFC72C): 화면마다 하나인 주 단추, 코인, 별. 점수판에서 최고 기록 밑줄.

### Secondary
- **블루라인 파랑** (#1666C5): 가야 할 곳, 지금 고른 것, 진행, 초점 테두리, 링크.

### Tertiary
- **골 램프 빨강** (#D4262E): 피할 퍽, 오류, 삭제, 경고. 로고의 Trainer 글자만 예외입니다.

### Neutral
- **보드 흰색** (#FFFFFF): 주 바탕, 창 바탕.
- **새 얼음** (#E8F1F8): 둘째 바탕, 막대의 빈 곳, 덜 중요한 단추에 올렸을 때.
- **퍽 남색 리프트** (#16305A): 남색 단추에 올렸을 때, 어두운 판 위의 칸 바탕.
- **흐린 남색** (#3A4A63): 보조 글자, 작은 제목표.
- **안개 남색** (#56657C): 얼음색 위 작은 글자와 입력 칸 안내 글. 4.5:1을 넘깁니다.

### Named Rules
**The One Coin Rule.** 노랑은 화면마다 주 단추 하나와 코인, 별에만 씁니다. 노란 단추가 둘이면 아이가 무엇을 눌러야 할지 모릅니다.

**The Meaning Rule.** 파랑은 갈 곳, 노랑은 누를 것과 모을 것, 빨강은 위험과 오류입니다. 빨강을 강조나 꾸밈으로 쓰지 않습니다.

**The Cold Ice Rule.** 바탕은 흰색과 얼음색뿐입니다. 크림색, 종이색, 베이지처럼 따뜻한 바탕은 쓰지 않습니다.

## Typography

**Display Font:** Sansita (한국어는 Noto Sans KR 900, 일본어는 Noto Sans JP 900)
**Body Font:** Poppins (한국어는 Noto Sans KR, 일본어는 Noto Sans JP)
**Logo Font:** Fraunces와 Caveat (로고에만)

**Character:** 두껍고 동글한 Sansita가 점수판처럼 숫자와 제목을 크게 외치고, 반듯한 Poppins와 Noto Sans가 짧은 안내를 조용히 받쳐 줍니다.

### Hierarchy
- **Display** (900, clamp(56px, 9vw, 84px), 1): 결과 화면 점수, 경기 중 시간. 숫자는 고정폭(tabular-nums).
- **Headline** (900, 30px, 1.1): 창 제목.
- **Title** (900, clamp(22px, 4.4vw, 31px), 1.2): 시작 화면 안내 제목처럼 한 줄 큰 말.
- **Body** (400, 15px, 1.5): 안내 글. 한국어는 단어 단위로 줄을 바꿉니다(keep-all).
- **Label** (600, 14.5px, 0.01em): 단추 글자.

### Named Rules
**The Short Line Rule.** 아이가 읽는 화면의 안내는 한 줄, 길어도 두 줄입니다. 더 할 말은 접어 두고 "자세히"로 엽니다.

## Layout

화면 폭에 맞춰 늘어나는 한 줄 흐름이 기본입니다. 창은 너비 min(820px, 100%)에서 가운데로 모이고, 휴대폰(600px 이하)에서는 아래에서 올라오는 시트나 꽉 찬 창이 됩니다. 가로 휴대폰처럼 높이가 낮은 화면(520px 이하)은 따로 줄입니다. 게임 판은 4:3 카메라 영상 위에 얹히고, 그 둘레는 어두운 남색 무대(#0A1730)입니다. 휴대폰 노치와 홈 막대는 safe-area 값만큼 비웁니다. 결과 화면은 스크롤 없이 "한 번 더"까지 보여야 합니다.

## Elevation & Depth

평평합니다. 깊이는 그림자가 아니라 남색 테두리와 바탕색 차이(흰색과 얼음색)로 냅니다. 그림자는 화면 위에 뜨는 메뉴처럼 정말 떠 있는 것에만 아주 엷게 씁니다.

### Shadow Vocabulary
- **떠 있는 메뉴** (`box-shadow: 0 18px 40px rgba(11, 27, 51, 0.18)`): 더 보기 메뉴처럼 판 위에 뜨는 목록에만.
- **퍽으로 고르는 중** (`box-shadow: 0 0 0 calc(var(--dwell) * 9px) rgba(22, 102, 197, 0.45)`): 퍽을 칸 위에 두는 동안 파란 고리가 차오릅니다.

### Named Rules
**The Flat Ice Rule.** 카드와 단추는 쉬는 동안 평평합니다. 그림자로 띄우지 말고 테두리로 모양을 잡습니다.

## Shapes

둥근 알약 단추(999px), 둥근 카드(18px), 크게 둥근 창(26px), 입력 칸(12px)입니다. 모든 틀에는 1.5px 남색 선이 있습니다. 테두리 없는 단추는 그냥 글자처럼 보여 누를 수 있는지 모르므로, 덜 중요한 단추에도 테두리를 둡니다.

## Components

### Buttons
- **Shape:** 둥근 알약 (999px), 최소 높이 44px
- **Primary (노랑):** 코인 노랑 바탕, 퍽 남색 글자, 2px 남색 테두리, 16px 40px, 높이 58px. 화면마다 하나.
- **Navy:** 퍽 남색 바탕에 흰 글자. 올리면 퍽 남색 리프트.
- **Ghost:** 흰 바탕(또는 투명)에 남색 테두리와 글자. 올리면 새 얼음 바탕.
- **Press:** 누르면 0.97배로 살짝 작아집니다(0.1s). 꺼지면 투명도 0.45.

### Chips
- **Style:** 반투명 퍽 남색 바탕(74%), 흰 글자, 6px 모서리. 영상 위 상태 표시에 씁니다.

### Cards / Containers
- **Corner Style:** 창 26px, 카드 18px
- **Background:** 보드 흰색
- **Shadow Strategy:** 없음 (Elevation 참고)
- **Border:** 1.5px 퍽 남색
- **Internal Padding:** 22px 26px 26px

### Inputs / Fields
- **Style:** 흰 바탕, 1.5px 남색 선, 12px 모서리, 15px 글자
- **Placeholder:** 안개 남색
- **Error:** 골 램프 빨강 글자 한 줄

### Result Why Box (signature)
0점이나 기록 제외 이유를 한 줄로 알리는 상자입니다. 파랑 테두리(문제가 크면 빨강)에 제목 한 줄, 설명 한 줄, 고치는 단추 하나가 들어갑니다.

## Do's and Don'ts

### Do:
- **Do** 화면마다 노란 주 단추를 하나만 둡니다 (#FFC72C).
- **Do** 모든 단추에 1.5px 남색 테두리와 최소 44px 높이를 둡니다.
- **Do** 파랑 #1666C5는 가야 할 곳, 지금 고른 것, 초점에만 씁니다.
- **Do** 큰 숫자와 제목은 Sansita 또는 Noto Sans KR 900으로, 숫자는 고정폭으로 씁니다.
- **Do** 길어지는 정보는 "자세한 기록"처럼 접어 둡니다.

### Don't:
- **Don't** 크림색, 종이색, 베이지 바탕을 쓰지 않습니다.
- **Don't** 빨강 #D4262E를 위험, 오류, 피할 것 말고 쓰지 않습니다.
- **Don't** 게임 판 위에 글 팝업이나 화살표를 두지 않습니다.
- **Don't** 카드와 단추를 그림자로 띄우지 않습니다.
- **Don't** 별의 색을 노랑 말고 다른 색으로 바꾸지 않습니다.
