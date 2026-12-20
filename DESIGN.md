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

<!-- impeccable:design-map -->
Name: 퍽 드리블 트레이너 (Puck Dribble Trainer)
Colors: primary: puck-navy #0B1B33; secondary: blue-line #1666C5; tertiary: goal-lamp-red #D4262E; neutral: board-white #FFFFFF; primary: coin-yellow #FFC72C; neutral: fresh-ice #E8F1F8 (+3 more in the sidecar)
Fonts: Sansita (display, headline, title); Poppins (body, label)
Spacing: tap-min 44px, button-y 10px, button-x 20px, modal-pad 22px 26px 26px
Radius: input 12px, card 18px, modal 26px, pill 999px
North Star: "우리 집 링크"
Rules:
- The One Coin Rule. 노랑은 화면마다 주 단추 하나와 코인, 별에만 씁니다.
- The Meaning Rule. 파랑은 갈 곳, 노랑은 누를 것과 모을 것, 빨강은 위험과 오류입니다.
- The Cold Ice Rule. 바탕은 흰색과 얼음색뿐입니다.
- The Short Line Rule. 아이가 읽는 화면의 안내는 한 줄, 길어도 두 줄입니다.
- The Flat Ice Rule. 카드와 단추는 쉬는 동안 평평합니다.
- The Two Doors Rule. /play/ 첫 페이지는 우리 집 방 그림(img/home/room) 위에 같은 크기의 큰 단추 둘뿐입니다 (카메라 켜고 시작, 다른 휴대폰을 카메라로 연결).
- The One Kit Rule. 주 단추와 보조 단추는 알약(2px 테두리), 고르기 상자는 모서리 12px에 고르면 파랑, 카드는 18px. 시간, 난이도처럼 자주 고르는 것은 접지 않고 상자로 늘 보입니다.
Elevation:
- 떠 있는 메뉴: 0 18px 40px rgba(11, 27, 51, 0.18)
- 퍽으로 고르는 중: 0 0 0 calc(var(--dwell) * 9px) rgba(22, 102, 197, 0.45)
Don't:
- Don't 크림색, 종이색, 베이지 바탕을 쓰지 않습니다.
- Don't 빨강 #D4262E를 위험, 오류, 피할 것 말고 쓰지 않습니다.
- Don't 게임 판 위에 글 팝업이나 화살표를 두지 않습니다.
- Don't 카드와 단추를 그림자로 띄우지 않습니다.
- Don't 별의 색을 노랑 말고 다른 색으로 바꾸지 않습니다.
Do:
- Do 화면마다 노란 주 단추를 하나만 둡니다 (#FFC72C).
- Do 모든 단추에 1.5px 남색 테두리와 최소 44px 높이를 둡니다.
- Do 파랑 #1666C5는 가야 할 곳, 지금 고른 것, 초점에만 씁니다.
- Do 큰 숫자와 제목은 Sansita 또는 Noto Sans KR 900으로, 숫자는 고정폭으로 씁니다.
- Do 길어지는 정보는 "자세한 기록"처럼 접어 둡니다.
Full: .impeccable/design-full.md (read a section when you need its detail)
