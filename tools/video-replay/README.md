# 영상으로 인식 엔진 시험하기

유튜브 드릴 영상의 한 구간을 프레임으로 읽어, 인식 엔진(`src/vision.js`, `src/tracker.js`)을 카메라 없이 돌려 보는 도구다. 2026-12-13 드릴 영상 시험([docs/tracking-video-test-2026-12-13.md](../../docs/tracking-video-test-2026-12-13.md))에 썼다.

영상 프레임은 저장소 밖 작업 폴더에만 둔다. 저장소에는 구간 정보(`clips.json`)와 숫자만 남긴다.

## 준비

- Node 22 이상. 추가 패키지 없음.
- 프레임을 받을 때만 ego-browser 가 필요하다. 이미 받은 프레임으로 다시 돌릴 때는 필요 없다.
- 작업 폴더를 환경 변수로 정한다. 그 안에 `clips/`, `frames/`, `overview/`, `out/` 폴더를 만들어 둔다.

```bash
export DRILL_DIR=/c/somewhere/drill-work
mkdir -p $DRILL_DIR/{clips,frames,overview,out}
```

## 순서

1. 받을 일을 `$DRILL_DIR/jobs.json` 에 적는다. 종류는 `still`(한 장), `grid`(훑어보기 격자), `clip`(영역만 연속 프레임) 세 가지이고 모양은 `cap.mjs` 맨 위에 있다.
2. 프레임 받기. 영상 페이지를 연 ego-browser 작업 공간 안에서 돌린다.

   ```bash
   ego-browser nodejs -e "await import('file:///<저장소>/tools/video-replay/cap.mjs')"
   ```

3. 구간을 `clips.json` 에 적는다. 영상 번호, 시작과 끝 시각, 바닥 네 점(`quad`), 퍽을 누를 자리(`puck`), 등록에 쓸 한 장(`still`).
4. 등록 흉내와 받을 일 만들기: `node tools/video-replay/run.mjs plan <구간>`
5. 기준 경로 만들기: `node tools/video-replay/ref.mjs <구간>`
6. 돌리기: `node tools/video-replay/run.mjs run <구간> [--sheet 0-90 --step 6 --cols 4]`
   - `--sheet` 는 결과를 그림 한 장으로 붙여 준다. `--followref --crop x,y,w,h --zoom 3` 으로 퍽 둘레만 크게 볼 수 있다.
   - `--src <폴더>` 로 다른 판의 엔진(그 폴더의 `src/`)을 돌린다. `--ptol <숫자>` 로 퍽 허용 범위를 고정한다.
7. 고치기 전과 견주기:

   ```bash
   git archive <고치기 전 커밋> | tar -x -C /c/somewhere/base
   BASE=/c/somewhere/base tools/video-replay/cmp.sh atw n2w qd
   ```

8. 퍽이 움직인 폭과 빠르기: `node tools/video-replay/motion.mjs <구간...>`
9. 좌우 스윙 횟수 세기(꺾임점 방식 시안): `MAT=1.2 node tools/video-replay/swing.mjs <tag 또는 -> <구간...>`
   - `run` 이 남긴 궤적(`out/<구간>[.tag].rows.json`)을 읽어 좁음, 중간, 넓음으로 나눠 센다. `MAT` 를 주면 바닥 폭을 그 매트 폭 기준으로 바꾼다.

`clips.json` 의 `seed: true` 는 시작 원 흉내다 (기준 경로가 또렷한 첫 프레임에서 `seedPuck`). `seedK` 를 주면 그 프레임에서 잡는다. 같은 퍽이 여럿인 구간에서 다루는 퍽이 또렷한 프레임을 고를 때 쓴다.

## 숫자 읽는 법

- `clear`: 기준 경로가 또렷한 프레임 수. 이 프레임에서만 센다.
- `ok`: 퍽 반지름 3배 안에서 따라간 비율. `wrong`: 다른 것을 따라간 비율. `miss`: 놓친 비율.
- `wConf`: 확신 상태로 다른 것을 따라간 프레임 수. 게임 점수에 바로 영향을 주는 가장 나쁜 종류다.

## 조심할 것

- 기준 경로는 자동으로 만든 것이다. 같은 색 퍽이 여럿이거나, 퍽이 내내 가만히 있거나, 카메라가 움직이면 틀린다. 숫자가 이상하면 `--sheet` 그림으로 직접 본다.
- 등록에 쓰는 한 장은 퍽이 멈춰 있는 순간으로 고른다. 움직이는 순간이면 허용 범위가 지나치게 넓게 잡힌다.
- 영상은 남의 것이다. 프레임이나 그림을 저장소, 사이트, 바깥에 올리지 않는다.
