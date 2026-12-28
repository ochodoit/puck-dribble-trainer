# 게임 화면 (play/v1)

2026-12-23 정리. 그전에는 게임 13개 폴더가 같은 코드를 한 벌씩 갖고 있었고(약 1.6MB), 원본은 저장소 밖의 시안 폴더라 스크립트(make-v1.mjs)로 찍어 냈다. 지금은 여기 있는 파일이 원본이다.

## 무엇이 어디에

| 파일 | 하는 일 |
|---|---|
| `common/rules.js` | 준비, 3, 2, 1, 끝, 퍽 따라오기, 연속과 불꽃, 별. 비슷한 게임끼리 쓰는 틀 (SideGame, LaneGame, ReactGame, GateGame) |
| `common/view.js` | 얼음판, 퍽, 떠오르는 글자와 고리 |
| `common/view-parts.js` | 여러 게임이 쓰는 구역, 칸, 타겟, 콘 |
| `common/boot.js` | 점수판, 소리, 실제 게임과 잇는 `window.v1`, 홈 체험 상자 |
| `common/intro.js`, `screen.css` | 시작 안내 카드, 모양 |
| `<게임>/game.js` | 그 게임의 규칙만 |
| `<게임>/look.js` | 그 게임의 그림만 |
| `<게임>/run.js` | 이름, 안내 문구, 결과 줄 |

## 고칠 때

- 모든 게임에 걸리는 것은 `common` 한 곳만 고친다.
- 규칙을 고쳤으면 `node test/v1-rules.mjs`. 일부러 바꾼 것이면 `--save` 로 새 값을 저장한다.
- 화면 글자를 더했으면 `src/v1-i18n.js` 에 영어, 일본어를 넣고 `node test/v1-i18n.mjs`.
- 새 `THREE.이름` 을 쓰기 시작했으면 `tools/build-three.mjs` 로 묶음을 다시 만든다.
- 점수 배율(`static k`)은 `src/game.js` 의 `V1_SCALE` 과 같아야 한다. 랭킹이 그 값을 쓴다 (시험이 확인한다).

## 체험 (홈의 TV, 게임 소개) 과 켜지는 속도 (2026-12-28)

- 주소 뒤에 `?demo=1` 이 붙으면 체험이다. 시작 안내 카드와 안내 문장이 없고, 누르기 전에는 판과 '체험하기' 단추만 보인다. 움직이는 법은 3, 2, 1 동안 손이 퍽을 끄는 그림으로 알린다. 게임 방법 한 줄은 체험 상자 아래(홈의 카드 설명)에 있다. 끝난 카드는 별, 점수, 한 줄, '한 번 더'뿐이고 누를 때까지 그대로다
- 홈의 TV(`src/home-tv.js`)는 정지 그림(`img/home/tv-<게임>.webp`, 글자 없음)과 단추를 처음부터 보이고, 게임은 그 뒤에서 켜 두었다가 `v1.begin()` 으로 시작한다. 게임이 부모에게 보내는 소식: `{ v1: 'ready' }` 첫 장면을 그렸다, `'play'` 한 판 시작, `'end'` 끝(score)
- 게임 화면의 모양을 바꾸면 정지 그림도 다시 만든다: `node tools/tv-stills.mjs` (playwright 필요)
- `index.html` 13개의 미리 받기 목록은 `tools/preload.mjs` 가 실제 import 를 읽어 만들고 `node tools/build-site.mjs` 가 넣는다. import 를 바꾸면 사이트를 다시 만든다 (안 하면 site-check SEO1 이 알려 준다)
- 켜지는 순간 화면이 멈추지 않게 무거운 모양 만들기를 피한다. 아케이드는 가는 선 하나를 잘게 쪼개느라 켜는 시간의 절반을 썼다 (`board-far.js` strip 으로 고침)
