# 내 유니폼 그림 (2026-12-24)

`img/jersey/front.webp`, `back.webp`(주름 없이 딱 펴진 하얀 유니폼의 앞과 뒤)와 `front-mask.webp`, `back-mask.webp`(옷 자리)를 다시 그릴 때만 씁니다. 색, 줄무늬, 박음질, 그물 짜임, 끈, 이름, 번호는 그림이 아니라 `src/jersey.js` 가 화면에서 칠합니다. 이름과 번호의 블록체는 `src/jersey-type.js` 입니다.

블렌더 4.5 에서 한 번 돌립니다 (그래픽 카드로 1분쯤).

```
blender -b --factory-startup -P kit.py -- <저장할 폴더>
```

- `kit.py`: 하키 상의 앞뒤 옷본(미터)에서 바로 만든다. 소매를 내린 제품 사진 모양이고, 천을 흔들지 않아 주름이 없다. 끝에 `draft` 를 붙이면 반 크기로 빨리 본다.
- `front.png`, `back.png`, `front-mask.png`, `back-mask.png`(투명 바탕), `anchors.json`, `paint.json` 이 나온다. PNG 를 webp 로 바꾼다 (옷 품질 84, mask 는 투명도만 쓰므로 품질 50).
- 카메라나 옷본을 바꿨으면 `anchors.json` 의 `o`(어깨 높이의 가운데)와 `x1 - o`(1미터의 길이)를 `src/jersey.js` 의 `O`, `S` 에, `paint.json` 의 목둘레 두 선(`ring` 안쪽, `ringIn` 바깥쪽)과 끈 구멍을 `IN`, `OUT`, `EYES` 에 옮겨 적고, 옷본의 곡선(`arm`, `yoke`, `hemY`, `CUFF`)도 같은 수로 맞춘다.
- 공유 미리보기 `icons/og-jersey.png` 는 `drawJersey` 로 앞과 뒤를 나란히 그린 1200x630 그림이다.
