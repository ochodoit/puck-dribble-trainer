# 내 방 그림 (2026-12-24)

`img/room/` 의 그림을 다시 만들 때만 씁니다. 방에 무엇이 어떤 때 놓이는지는 `src/room-items.js`, 화면은 `src/room.js` 와 `play/room.css` 입니다.

- **방** `room.webp`: ChatGPT 로 그린 빈 방 (1672x941). 원본 PNG 는 문서 폴더 `docs/keep-playing-2026-12-24/room3d/room-b.png`. 거기에 네모난 깃발 두 장을 건 것(`flags.py` 로 천을 그리고 `flags.mjs` 로 벽의 기울기에 맞춰 검)이 지금 방이고, PNG 는 `docs/my-room-tiers-2026-12-29/room-c.png`. 깃발 자리는 `src/room-flag.js` 의 `FLAGS` 와 같습니다. 액자, 선반, 고리, 장식장, 판, 달력이 비어 있어야 하고, 그림을 바꾸면 `src/room-items.js` 의 x, y 와 `src/room.js` 의 `FRAME`, `DOTS`, 기록판과 달력 자리를 새 그림에 맞춥니다.
- **물건 쉰다섯 가지** `<물건>.webp` 와 **돌려 보기** `spin/<물건>.webp`: 블렌더로 만든 입체. 첫 단계는 `items.py`, 높은 단계 마흔 가지는 `tiers.py` (items.py 가 불러 씁니다). 주제마다, 단계마다 모양이 다릅니다: 1 단순한 모양, 2 짝이 생김, 3 월계 잎과 보석, 4 날개나 고리, 5 왕관, 수정, 빛살. 날개와 왕관은 몇 줄에만 씁니다.
- **그림 자석 열한 개** `mag-<자석>.webp`: `magnets.py`.
- **글자 자석** `let-<벌>-<색>.webp`: `letters.py`. 알파벳, 숫자, 기호 / 한글 자모 / 가나, 다섯 가지 색. 칸의 차례와 글자 폭은 `src/room-letters.js` 와 같아야 합니다 (폭은 그릴 때 `letters.json` 에 적힙니다).
- `thumb.webp`: 시작 화면의 작은 방 (방 그림에서 액자 자리만).

블렌더 4.5 에서 (그래픽 카드로 물건과 자석은 몇 분, 돌려 보기 1,650장은 40분쯤):

```
blender -b --factory-startup -P items.py -- <저장 폴더> <방 그림 png>
blender -b --factory-startup -P items.py -- <저장 폴더> <방 그림 png> spin
blender -b --factory-startup -P magnets.py -- <자석 폴더> <방 그림 png>
blender -b --factory-startup -P letters.py -- <글자 폴더> <방 그림 png>
blender -b --factory-startup -P flags.py -- <깃발 폴더> <방 그림 png>
node docs/room-art/flags.mjs <세모 깃발이 있던 방 그림 png> <깃발 폴더> <새 방 그림 png>
node docs/room-art/pack.mjs items <저장 폴더> <자석 폴더>
node docs/room-art/pack.mjs letters <글자 폴더>
node docs/room-art/pack.mjs spin <저장 폴더>
node docs/room-art/pack.mjs room <방 그림 png>
```

- 방 그림은 물건에 비치는 빛으로도 쓰므로, 물건을 그릴 때도 같은 방 그림을 줍니다.
- `draft` 를 붙이면 작게 빨리 봅니다. 물건 하나만 다시 그릴 때는 이름을 붙입니다 (`... cup,star`).
- 물건을 더할 때: `tiers.py` 에 모양 하나, `src/room-items.js` 의 `LINES` 에 받는 때, 목록이 늘었으니 `SET` 을 하나 올리고, 영어와 일본어 사전에 이름. 이름만 다른 물건은 만들지 않습니다 (모양이 달라야 합니다).
- 물건은 사거나 뽑지 않습니다. 배지, 코스 완주, 터치 수처럼 진짜 연습 기록으로만 생깁니다.
- 첫 페이지의 방 사진 `img/home/<언어>/room-mine.webp` 는 다 모은 방을 실제 화면에서 찍은 것입니다. 방이 바뀌면 `/play/#room` 을 1672x941 로 열어 단추와 제목 줄을 감추고 다시 찍습니다.
