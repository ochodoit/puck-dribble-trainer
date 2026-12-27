// 영상 처리: 흰 바닥 영역, 퍽, 스틱 인식 (의존성 없는 순수 JS)
import { makeFloorMapping, quadBounds, quadScanlines, insetQuad } from './geometry.js';
import { wholeShape, TALL_PUCK_MAX } from './reg-shape.js';

const FLOOR_EMA = 0.15;        // 자동 바닥 영역 스무딩 계수
const FLOOR_ON_FRAMES = 10;    // 흰 바닥으로 전환하기 위한 연속 검출 프레임
const FLOOR_OFF_FRAMES = 90;   // 전체 화면으로 되돌리기 위한 연속 미검출 프레임 (~3초)
const ROW_RATIO = 0.10;        // 바닥으로 인정할 행/열의 흰색 비율
const MIN_FLOOR_SPAN = 0.25;   // 바닥 최소 크기(프레임 대비)
const PUCK_DIAMETER_M = 0.076; // 하키 퍽 지름 (등록 전 퍽 크기 추정)
const CIRCLE_PUCK_RATIO = 2;   // 가운데 원 지름 = 퍽 지름 × 2
const DEFAULT_WIDTH_M = 1.5;   // 게임 영역 실제 폭의 처음 값 (storage.js floorWidthM): 이 값이면 사람이 재서 적은 것이 아니다
// V9 (2026-12-13 ChatGPT 회의 5~8차, 드릴 영상 41구간 정답으로 고름. 개발 CORE 놓침 7.35% -> 4.03%, 오류 0 유지)
// SP3: 퍽 넓이의 1.5배 넘는 중간 크기 덩어리(퍽 + 날 끝)도 예측 자리에 걸치면 떼어 내기를 해 본다 (그 전엔 '너무 큼' 기준을 넘어야만 했음)
const SP3_AREA = 1.5;
// TP: 가는 줄(자루) 지우기가 자루에 닿은 퍽까지 지웠을 때, 따라가던 퍽의 다음 자리 둘레(TP_R × 퍽 반지름)만 되살린다 (놓친 프레임 TP_MISS 이하).
// 지우기 전 그 둘레에 퍽 넓이 절반 넘게 칠해져 있었는데 지운 뒤 TP_LEFT 비율 아래로 남았을 때만 (온전한 퍽 가장자리를 조금 깎은 것은 그대로).
// 되살린 프레임은 퍽 크기와 납작한 정도를 배우지 않는다 (그것이 다음 프레임 지우기 기준을 바꿔 장애물 기억까지 엇갈리게 했음: 검증 v45r)
const TP_R = 1.0, TP_MISS = 3, TP_LEFT = 0.5;
// BIGP (2026-12-14): 영역 테두리에 안 걸친 둥근 덩어리(채움 BIGP_FILL, 가로세로 BIGP_ASP 이상)는 등록 넓이의 BIGP_MAX 배까지 퍽 후보로 받는다.
// 등록 넓이가 실제보다 작게 잡힌 퍽(가까운 큰 퍽, 무늬 있는 공)을 '너무 크다'로 버려 계속 놓치던 것 (쇼츠 dev 놓침 20.8%->18.6%, 나빠진 구간 0). 넓이 점수(areaFit)는 그대로라 등록 크기와 비슷한 후보가 이긴다
const BIGP_MAX = 12, BIGP_FILL = 0.6, BIGP_ASP = 0.6;
const SPLIT_MAX_FRAMES = 45;   // 같은 색 물체에 붙은 퍽을 떼어 내는 것만으로 이어 가는 최대 프레임 (~1.5초)
// 카메라가 낮으면 퍽이 납작한 타원으로 보인다 (세로/가로 0.5 안팎). 온전히 보인 퍽의 테두리 비율을 기억해(this.flat) 떼어 낼 때 그 모양으로 찾는다.
// 2026-12-13 드릴 영상: 검정 퍽이 검정 블레이드 끝에 닿으면, 원으로 찾던 예전 방식은 퍽보다 두꺼운 블레이드 끝(둥근 토)을 퍽으로 골랐다
const FLAT_MIN = 0.4;          // 이보다 납작하게는 보지 않는다 (움직여 번진 퍽·가려진 조각으로 잘못 배우지 않게)
const FLAT_USE = 0.8;          // 세로/가로가 이보다 작을 때만 타원으로 찾는다 (위에서 내려다본 퍽은 예전 그대로 원)
const FLAT_EMA = 0.15;
const FLAT_THIN = 0.6, FLAT_THIN_FULL = 0.5; // 가는 줄 두께 기준을 줄이기 시작하는 납작함(세로/가로), 얇은 쪽 반지름까지 다 줄이는 납작함. 그 사이는 고르게 잇는다
// 자루 끝 덩어리 (스틱 테이프를 지정하지 않았을 때): 가는 줄로 지운 자루에 SHAFT_END_CT 픽셀 넘게 닿아 있는 퍽 색 덩어리는 블레이드(검정 테이프)일 수 있다.
// 그런 덩어리와 자루에 닿지 않은 덩어리는 가까워도 하나로 합치지 않고, 둘 다 퍽 후보면 자루에 닿지 않은 쪽을 퍽으로 고른다.
// 2026-12-13 드릴 영상: 카메라를 향한 검정 블레이드 끝(퍽만 한 둥근 덩어리)이 옆의 퍽과 합쳐진 뒤 퍽 대신 추적됐다
const SHAFT_END_CT = 2;
// 합치기 전 조각도 후보로: 가까운 덩어리끼리 합치는 것(로고로 쪼개진 퍽을 하나로)은 테두리 상자로 재서, 휘어진 블레이드 상자 안에 든 '혼자 있는 퍽'까지
// 블레이드와 한 덩어리가 되어 '너무 큼'으로 버려졌다 (2026-12-13 드릴 영상: 반대쪽으로 밀어 보낸 퍽이 훤히 보이는데 후보가 0개).
// 합쳐진 조각 가운데 혼자서도 퍽 크기(넓이 PART_MIN~PART_MAX 배)이고 꽉 찬(테두리 상자의 PART_FILL 이상) 것은 따로도 후보에 넣어 점수로 겨룬다
const PART_MIN = 0.5, PART_MAX = 1.8, PART_FILL = 0.55;
// 영역 테두리에 가만히 걸친 것(스케이트·신발 앞코)에 붙들린 추적 풀기.
// 2026-12-13 드릴 영상(빙상장): 영역 몸쪽 테두리로 들어온 검정 스케이트 앞코가 퍽만 해서 '확실한 퍽'으로 잡힌 뒤, 진짜 퍽이 영역 안을 좌우로 오가는 내내 스케이트에 머물렀다.
// 따라가는 덩어리가 테두리에 걸친 채 EDGE_STILL 프레임 넘게 제자리(퍽 반지름 안)이고, 그동안 영역 안쪽의 다른 퍽 후보가 ALT_RUN 프레임 넘게 이어지며
// 퍽 반지름의 ALT_TRAVEL 배 넘게 움직였으면 그쪽이 퍽이다. 처음 잡을 때(따라가던 퍽이 없을 때)도 테두리에 걸친 후보는 점수를 EDGE_FRESH_K 배로 낮춰 안쪽 후보를 먼저 본다
const EDGE_STILL = 15, ALT_RUN = 6, ALT_TRAVEL = 5, ALT_MISS = 3;
const ALT_GATE = 0.06;         // 다른 후보를 프레임 사이에 같은 것으로 잇는 거리 (처리 폭의 배수, 놓친 프레임마다 늘림)
const ALT_AREA_MIN = 0.3, ALT_AREA_MAX = 2.2;
const EDGE_FRESH_K = 0.6;
// 2026-12-15 밤 집 녹화 10판(43,737장)에서 '보이는데 놓친 퍽'을 줄인 두 가지 (docs/tracking-home-test-2026-12-15.md)
// N1: 옆에서 얇게 보이는 날과 자루가 퍽에 붙어 한 덩어리가 되면, 그 안에서 퍽만 한 원이 온전히 들어가는 곳만 퍽 후보로 따로 낸다. 따라가던 퍽의 예측 자리에서만.
// CORE_MIN..MAX, DR: 원의 굵기 (이번 판에 혼자 잘 보인 퍽의 굵기와 DR 안), DISC, RING: 원 안이 찬 정도와 바로 바깥 고리가 찬 정도 (진짜 3~18%, 신발과 장갑 20~30%),
// FILL, PA, SHARE: 덩어리가 뭉툭한지 (장갑), LONG: 자루나 날이 붙어 길어진 것만, REACH, GROW: 예측 자리에서 퍽 반지름의 몇 배까지 (놓친 프레임마다 늘림), K: 혼자 보이는 후보를 먼저
const N1_ON = true, CORE_MIN = 0.75, CORE_MAX = 1.3, CORE_DR = 0.2, CORE_SEEN = 5, CORE_DISC = 0.85, CORE_RING = 0.2, CORE_FILL = 0.68, CORE_PA = 3, CORE_SHARE = 0.36, CORE_LONG = 3.2, CORE_REACH = 1.5, CORE_GROW = 0.3, CORE_K = 0.9;
// N2: 반쯤 가린 퍽을 보며 작아진 크기 기억 때문에 다시 다 보이는 퍽을 '너무 크다'고 버리지 않게 (등록한 크기의 N2_BACK 배를 바닥으로)
const N2_ON = true, N2_BACK = 0.6;
// 따라가는 퍽이 있을 때: 예측 자리에서 퍽 반지름의 EDGE_FAR_R 배 넘게 떨어진, 테두리에 걸친 후보는 점수를 EDGE_FAR_K 배로 (따라가던 퍽이 테두리로 간 것은 그대로).
// 퍽이 스케이트 옆을 지날 때 모양 점수가 더 높은 스케이트 앞코가 추적을 가로채던 것
const EDGE_FAR_R = 2.5, EDGE_FAR_K = 0.5;
// 풀어 낸 자리는 기억한다: 테두리에 걸친 후보가 그 자리(퍽 반지름의 DECOY_R 배 안)에 있으면 점수를 DECOY_K 배로 — 퍽을 잠깐 놓칠 때마다 같은 스케이트로 돌아가지 않게.
// 그 자리에 덩어리가 있는 동안은 기억이 이어지고(천천히 옮겨 가면 따라감), 없어진 뒤 DECOY_TTL 프레임이면 잊는다
const DECOY_R = 2, DECOY_K = 0.3, DECOY_TTL = 300, DECOY_MAX = 4;
// 가만히 있는 같은 색 물체 기억 (2026-12-13, ChatGPT 1차 패치의 '고정 장애물 기억'을 옮김): 세로 8자 장애물 퍽, 퍽 바꾸기의 쉬는 퍽.
// 따라가던 퍽에서 퍽 반지름의 OBST_FAR 배 넘게 떨어져 처음 보인 후보가 제자리(OBST_SAME)에 OBST_AGE 프레임 이어서 있으면 가만히 있는 물체로 굳히고 점수를 OBST_K 배로.
// 예측 자리 가까이(nearR)면, 그 둘레(OBST_REACH)에 다른 퍽 후보가 있을 때만 깎는다 (장애물에 한 번 붙은 뒤에도 진짜 퍽이 옆으로 다시 보이면 옮겨 간다).
// 굳은 것은 퍽으로 고른 뒤에도 잊지 않는다. 시작 원의 퍽은 처음부터 따라가던 퍽 자리라 장애물로 굳지 않는다. seedPuck(시작 원)에서 모두 지운다.
// 거리 조건에 화면 폭 기준(ChatGPT 원안 0.12·폭)을 두지 않는다: 퍽이 작게 찍힌 세로 8자 영상에서 장애물이 늘 그 안이라 한 번도 켜지지 않았다
const OB2_ON = true; // OB2: 굳은 장애물 기억을 놓친 동안에도 지키기 (놓친 동안 새로 찾기에서 그 자리를 깎음)
const OB3_ON = true, OB3_R = 1.5, OB3_MAX = 40; // OB3: 따라간 자리는 장애물 감점에서 보호
const OBST_ON = true, OBST_AGE = 4, OBST_SAME = 0.4, OBST_FAR = 4, OBST_K = 0.2, OBST_MAX = 12, OBST_TTL = 5, OBST_REACH = 8;
// 테두리에서 갈아타기 안전장치 (2026-12-13, ChatGPT 검토): 기준 점수(0.18) 넘는 후보로만, 테두리에 붙들린 뒤에 쌓은 것만.
// '갈아탄 프레임은 애매한 자리로'도 시험했지만 빙상 넓은 드리블에서 추적기가 갈아탄 자리를 받지 않아 73.9% -> 61.4% 로 떨어져 넣지 않았다
const ALT_SAFE = true;
// S2: 애매한 조각(doubtful)이 그 자리 바탕 밝기와 거의 같으면(원래 있던 검은 판, 가만있는 장애물 퍽) 퍽으로 받지 않는다 (2026-12-13 ChatGPT 5~8차).
// 바탕은 느린 평균(S2_A, S2_EVERY 프레임마다 갱신), 퍽 원 안에서 S2_D 넘게 달라진 픽셀이 S2_T 비율 아래면 거른다. 검증 HARD 오류 13% -> 6.5%, 튐 4.9% -> 0
const S2_ON = true, S2_A = 0.03, S2_D = 22, S2_T = 0.3, S2_EVERY = 3;
// 드릴 영상 시험 (2026-12-13, ChatGPT 회의 3~4차, 24구간 883 프레임 정답 기준 오류 8.5% -> 2.0%):
// H2: 따라가던 퍽이 움직이며 직접 보일 때 다른 자리에서 같이 보인 것 = 다른 물체. co 번 넘게 같이 보였으면 점수를 깎는다.
//   깎는 세기는 마지막으로 같이 보인 뒤 지난 프레임으로 (15 안 0.15배, 30 안 0.5배, 그 뒤 그대로). 시작 원 자리는 퍽이 떠난 것을 보기 전까지 깎지 않는다.
// G2F (2026-12-14 집 녹화): 블레이드로 이어 붙이는 동안(holdPuckAt)은 missed 가 6 에 묶여 G2S 가 계속 켜져 있었다. 이어 붙인 프레임 수(held)도 같이 본다.
// G2S: 추적 중(놓친 지 G2_HOLD 프레임 안) 예측에서 G2K*R + 1.5*속도*(1+놓친 수) 넘게 먼 후보로는 건너뛰지 않는다. 지난 프레임에도 그 자리에 있던 것(가만히 있는 같은 색 물체)만.
// I1A: 다시 잡는 중 예측 자리에 걸친 큰 덩어리(블레이드, 발에 붙은 퍽)도 떼어 내기를 시도한다.
const H2_CO = 6, H2_CO_MIN = 3, H2_SEP = 2, H2_KEEP = 0.8, H2_K = 0.15, H2_MAX = 24, H2_TTL = 150, H2_HOLD = 60;
const G2_ON = true, G2K = 4, G2_HOLD = 8;
const SHAFT_END_REACH = 6;     // 자루 끝 덩어리에서 퍽 반지름의 이 배수 안에 있는 떨어진 덩어리를 대신 고른다
const SHAFT_END_FRESH_K = 0.6; // 처음 잡을 때(따라가던 퍽이 없을 때) 자루 끝 덩어리의 점수 배율: 둥근 블레이드 끝이 납작한 퍽보다 모양 점수가 높아 먼저 잡히던 것
// 이보다 가늘고 긴 조각(짧은 축/긴 축)은 '애매한 조각': 퍽과 같은 색 스틱 샤프트 토막일 수 있다.
// 퍽은 비스듬히 봐도 옆면(두께)이 보여 0.5 아래로 잘 안 내려가고, 샤프트 토막은 보통 0.4 아래
const THIN_ELONG = 0.4;
// 퍽·스틱 색 거리(colorDist)가 이보다 멀면, 두 색에 다 맞는 픽셀은 더 가까운 쪽 하나로만 본다
// (진한 녹색 퍽과 검정 스틱처럼 어두운 두 색이 허용 오차 안에서 겹쳐, 스틱 전체가 퍽으로도 잡히던 문제).
// 이보다 가까우면 사실상 같은 색이라 나누지 않는다 (나누면 잡음 때문에 두 물체가 다 조각난다)
export const SEPARATE_MIN = 15;
// 등록할 때 '다른 색'으로 볼 색상 차이 (hueOf 거리). 그늘·반사처럼 밝기만 다른 같은 물체는 이보다 가깝다
const HUE_SPLIT = 18;
// 영역만 잘라 읽기: 게임 영역(+여유 ROI_MARGIN px)만 카메라 영상에서 잘라, 예전에 화면 전체에 쓰던 픽셀 수(PW×PH)만큼의
// 해상도로 읽는다. 영역이 화면의 1/4이면 가로·세로 2배로 읽는 셈 (작은 퍽이 더 많은 픽셀로 잡히고 위치가 더 정확해진다).
// 좌표·면적은 예전처럼 처리 해상도(PW×PH) 단위로 돌려준다 (등록한 퍽 크기·추적 기준을 그대로 쓰게)
const ROI_MARGIN = 2;          // 영역 둘레 여유 (처리 px)
const ROI_MAX_SCALE = 3;       // 영역을 읽는 최대 배율 (카메라 원본 해상도보다 더 키우지는 않는다)
// 원본 픽셀 이만큼 이상을 한 픽셀로 줄여 읽을 때는 잡음을 줄여 읽는다 (Vision._grab)
const SMOOTH_SHRINK = 3;
// 가늘고 긴 줄 지우기 (퍽 색만): 퍽과 같은 색(검정) 스틱 샤프트, 스틱·날의 그림자처럼 퍽보다 훨씬 가늘고 긴 줄은 퍽이 될 수 없다.
// 열림 연산(반지름 = 퍽 반지름 × THIN_RHO)으로 깎이는 '가는 부분' 중 길이가 퍽 지름 × THIN_LONG 이상인 줄만 지운다.
// 퍽은 그보다 두꺼워 남고(샤프트·그림자에 닿아 있어도 그 줄만 떨어져 나감), 가려진 퍽 조각처럼 짧은 것은 남긴다.
// 0.7: 날 그림자(날 높이 6~7cm 가 비스듬한 조명에 눕혀진 띠)는 퍽 지름의 절반 넘게 두꺼울 때가 많다. 퍽은 옆면까지 검어
// 카메라가 꽤 낮아도(20° 안팎) 짧은 반지름이 등록 반지름의 0.8배 남짓이라 남는다
export const THIN_RHO = 0.7;
export const THIN_LONG = 2.5;
// 고리 모양 퍽: 가운데 로고·반사가 밝아 퍽 색에서 빠지면 퍽 마스크가 고리(도넛)가 되고, 고리는 ρ 보다 얇아 통째로 '가는 부분'이 된다.
// 샤프트에 닿으면 샤프트와 함께 지워져 보이는 퍽을 놓쳤다 (사용자 녹화에서 퍽을 놓친 프레임의 대부분).
// 그래서 가는 줄을 재기 전에 퍽 색으로 둘러싸인 구멍(그 자리 퍽 넓이의 HOLE_MAX 배까지, 테두리 짧은 변이 긴 변의 HOLE_ROUND 배 이상)을 퍽으로 메운다
export const HOLE_MAX = 0.5;
const HOLE_ROUND = 0.25;
// 영역 테두리(PUCK_EDGE 처리 px 띠)에서 안쪽으로 뻗은 얇은 퍽 후보 = 영역 밖에서 들어온 스틱 샤프트 윗부분(블레이드에 붙는 끝 토막)·발:
// 점수 × EDGE_K, 애매한 조각으로. 얇다 = 두께(가장 깊은 안쪽 거리 / 그 자리 퍽 반지름)가 EDGE_THIN 미만 (온전한 퍽은 녹화에서 0.87 넘게).
// 테두리에 반쯤 걸쳐 잘린 퍽(두께 0.5 안팎)은 긴 축이 테두리와 나란해 건드리지 않는다. 두께는 가려진 퍽 조각·로고 구멍이 열린 퍽도
// 얇게 나와 테두리에 걸치지 않은 후보에는 쓰지 않는다
const PUCK_EDGE = 1.5;
export const EDGE_THIN = 0.8;
// 영역 테두리에 걸친 퍽 후보의 최대 넓이 (등록한 퍽 넓이의 배수). 2026-12-04 녹화 44개: 확실히 추적한 테두리의 퍽은 1.79배를 넘지 않았고,
// 퍽이 없는데 잡힌 테두리 덩어리(영역 밖에서 들어온 손·장갑·스틱 끝)는 223개 중 66개가 2.2배를 넘었다
export const EDGE_AREA_MAX = 2;
// 길쭉한 덩어리라도 안에 퍽만 한 원(깊이 비 이 이상)이 온전히 들어가면 퍽 + 붙은 샤프트 토막 (2026-11-29 녹화: 홀로 있는 퍽 0.8~0.97,
// 토막이 붙은 퍽도 같음. 샤프트만은 0.5 아래). EDGE_THIN 과 같은 '퍽이 온전히 들어감' 기준
export const CORE_FULL = 0.8;
// 색도(색 이름)로 비교하는 최소 채널 차이 (가장 밝은 채널 - 가장 어두운 채널). 테이프·색 퍽(주황 227, 파랑 66)은 넘고, 살짝 색을 띤 검정 퍽(24)은 못 넘는다
export const CHROMA_MIN = 40;
const EDGE_K = 0.5;
// 샤프트 아래 끝(블레이드에 붙어 굽는 곳) 후보: 점수 × HOSEL_K, 애매한 조각. 블레이드 테두리에서 HOSEL_GAP 처리 px 안이면 '바로 옆'
export const HOSEL_K = 0.5;
const HOSEL_GAP = 2;
// 로고 구멍으로 치는 메운 픽셀의 최소 비율 (덩어리 픽셀 중). 2026-12-04 녹화의 로고 퍽은 5% 안팎, 샤프트·블레이드 모서리 틈은 1% 아래
const HOSEL_LOGO_MIN = 0.02;
// 스틱은 게임 영역 가장자리 띠(처리 px)를 읽지 않는다: 영역 테두리에 걸친 바깥 바닥·벽·판 끝 선이 테이프 색으로 잡혀
// 블레이드 대신 '테두리 줄'이 스틱으로 잡히고, 블레이드로 잇는 퍽이 그 줄(판 위쪽 끝)로 튀던 문제. 블레이드는 띠보다 커서 걸쳐도 잡힌다
export const STICK_EDGE = 3;
// 등록한 스틱 넓이를 믿을 수 없을 때(물체에 붙지 못하고 누른 자리 색만 잰 등록: 넓이 4) 블레이드 테이프 넓이 어림 = 퍽 넓이 × STICK_GUESS.
// 넓이 4 를 그대로 쓰면 5px 짜리 아무 테이프 색 조각이나 '블레이드'가 된다
export const STICK_GUESS = 2;
// 그림자 거르기: 그림자는 바닥이 어두워진 것이라 검정·회색 물체보다 훨씬 밝다. 무채색 물체는 '그 자리 바닥 밝기 대비 비율'이
// 물체 자신의 비율에서 바닥 쪽으로 SHADOW_STEP 만큼 간 곳보다 밝으면 그림자로 보고 칠하지 않는다 (색 있는 퍽·테이프는 색으로 이미 갈린다).
// 바닥이 밝고(SHADOW_MIN_FLOOR) 물체보다 충분히 밝을 때만 (어두운 바닥은 그림자가 흐리고 물체와 밝기가 가까워 진짜 물체까지 지울 수 있다)
export const SHADOW_STEP = 0.3;
const SHADOW_MIN_FLOOR = 110;
const SHADOW_MIN_RATIO = 2.2;
// 어두운 속: 무채색 퍽 덩어리에는 퍽 자신의 밝기(바닥 대비 비율 rp) 가까이 어두운 픽셀이 꼭 있다. 그림자 문턱 바로 아래의 중간 밝기
// 픽셀만으로 된 덩어리(영역 끝에 들어온 손·피부, 손·몸의 짙은 그림자)는 퍽 색 허용 오차를 크게(100 넘게) 키웠을 때만 퍽 색이 된다.
// 그림자 거르기가 켜져 있을 때, 덩어리 픽셀 중 rp 에서 바닥 쪽으로 DARK_STEP 안쪽인 픽셀이 DARK_MIN 보다 적으면 퍽 후보에서 뺀다.
// 2026-11-30 녹화(흰 매트, rp 0.22, 문턱 0.34): 진짜 퍽은 덩어리의 55% 넘게가 어두운 속(1,583 프레임 모두), 영역 위쪽 끝의 손은 4% 아래
export const DARK_STEP = 0.15;
export const DARK_MIN = 0.1;
const LUMA_GX = 8, LUMA_GY = 6; // 바닥 밝기를 재는 칸 (영역을 가로 8 × 세로 6)

export class Vision {
  constructor(procWidth = 240) {
    this.PW = procWidth;
    this.PH = Math.round(procWidth * 3 / 4);
    this.canvas = null; this.ctx = null; // 영역(ROI)을 읽는 캔버스: 영상에서 처음 읽을 때 만든다 (읽어 둔 영역만 다시 돌릴 때는 캔버스 없이 — processRoi)
    this.fullCanvas = null;     // 화면 전체(처리 해상도)를 읽는 캔버스: 보정·흰 바닥 자동·설정 미리보기에서만, 필요할 때
    this.mirror = true;
    this._frame = null;         // 화면 전체 ImageData (처리 해상도). frame 으로 읽으면 그때 그린다
    this._video = null;         // 마지막으로 처리한 영상 (frame 을 나중에 그릴 때)
    this.roi = null;            // 이번 프레임에 읽은 영역 {x0,y0,x1,y1 (처리 px), W,H (읽은 px), sx,sy (배율), data}
    this._whiteValid = false;   // whiteMask 가 이번 프레임 것인지 (흰 바닥 자동 모드에서만 계산)
    this.floorAuto = null;      // EMA 적용된 자동 바닥 사다리꼴 {y0,y1,tl,tr,bl,br} (뒤쪽은 좁고 앞쪽은 넓은 원근)
    this.areaCenter = null;     // 게임 영역(바닥) 가운데 (처리 px). 퍽 등록·시작 원 자리
    this.floorLocked = false;
    this.floorPolygon = [];     // 자동 감지 윤곽 (표시용)
    this.floorOnCount = 0; this.floorOffCount = 0;
    this.floorFallback = false; // 흰 바닥이 없어 카메라 화면 전체를 쓰는 중
    this.lastPuck = null;       // {x,y,area,vx,vy,missed} 추적 게이트 (proc px)
    this.splitRun = 0;          // 같은 색 큰 덩어리에서 퍽을 떼어 내 이어 온 연속 프레임 수
    this.flat = 1;              // 온전히 보인 퍽의 세로/가로 (1 = 원, 카메라가 낮을수록 작다)
    this.still = null;          // 따라가는 덩어리가 영역 테두리에 걸친 채 제자리인 프레임 수 {x, y, run}
    this.alt = null;            // 영역 안쪽에서 움직이는 다른 퍽 후보 {x, y, x0, y0, vx, vy, run, miss}
    this.decoys = [];           // 퍽이 아니라고 풀어 낸 테두리 자리 {x, y, ttl}
    this.obst = []; this.n1N = 0; this.n1Dr = 0;             // 가만히 있는 같은 색 물체 {x, y, age, ttl}
    this.h2Map = []; this.h2Lost = 0; this.frameNo = 0; this.h3Hist = []; this.h3Moving = false; this.h3Seed = null; // H2: 따라가던 퍽과 같이 보인 자리 기억
    this.edgeWatch = [];        // 퍽을 따라가는 동안 테두리에 가만히 걸쳐 있는 다른 후보 {x, y, run}
    this._prevCands = [];       // 앞 프레임 후보 자리 (가만히 있던 것은 '움직이는 다른 후보'로 시작하지 않는다)
    this.lastStick = null;
    this.debugImage = null;
    this._alloc();
  }

  _alloc() {
    const n = this.PW * this.PH;
    this.whiteMask = new Uint8Array(n);
    this.colCount = new Uint16Array(this.PW);
    this.rowCount = new Uint16Array(this.PH);
    this._ensureCap(n, true);
    this._frame = null; this.roi = null; this._whiteValid = false;
  }

  /** 영역 버퍼(퍽·스틱 마스크, 라벨링 스택) 크기: 화면 전체(PW×PH)보다 작아지지 않게, 모자랄 때만 늘린다 */
  _ensureCap(n, reset = false) {
    n = Math.max(n, this.PW * this.PH);
    if (!reset && this.puckMask && this.puckMask.length >= n) return;
    this.puckMask = new Uint8Array(n);
    this.darkMask = new Uint8Array(n); // 퍽 색 픽셀 중 '어두운 속' (퍽 자신의 밝기 가까이, DARK_STEP)
    this.cutMask = new Uint8Array(n);  // 가는 줄로 지운 퍽 색 픽셀 (샤프트·그림자 줄) — 샤프트 아래 끝 후보 찾기
    this.holeMask = new Uint8Array(n); // 구멍 메우기로 칠한 픽셀 (로고) — 로고 구멍이 있는 덩어리는 샤프트가 아니다
    this.stickMask = new Uint8Array(n);
    this.bothMask = new Uint8Array(n); // 퍽과 스틱 테이프 두 색에 다 맞는 픽셀 (시작 준비 칠하기의 노랑, 3/3 실시간 판정)
    this.stack = new Int32Array(n);
    this.list = new Int32Array(n);   // 가는 줄 지우기: 한 덩어리의 픽셀 번호
    this.dtA = new Uint16Array(n);   // 가는 줄 지우기: 거리 (챔퍼 3-4)
    this.dtB = new Uint16Array(n);
  }

  /** 화면 전체 ImageData (처리 해상도 PW×PH). 매 프레임 그리지 않고, 보정·미리보기에서 처음 읽을 때 그린다 */
  get frame() {
    if (!this._frame && this._video) this._frame = this._drawFull(this._video);
    return this._frame;
  }
  set frame(v) { this._frame = v; }

  _drawFull(video) {
    const { PW, PH } = this;
    if (!this.fullCanvas) {
      this.fullCanvas = document.createElement('canvas');
      this.fullCtx = this.fullCanvas.getContext('2d', { willReadFrequently: true });
    }
    const vw = video.videoWidth || video.width || PW, vh = video.videoHeight || video.height || PH;
    return this._grab(this.fullCanvas, this.fullCtx, video, 0, 0, vw, vh, PW, PH, 'full');
  }

  /**
   * 영상의 한 부분(원본 px: sx,sy,sw,sh — 거울 모드면 이미 좌우를 바꾼 자리)을 W×H 로 읽는다 (거울 모드면 좌우 반전).
   * 많이 줄일 때(원본 SMOOTH_SHRINK 픽셀 이상 -> 1픽셀)는 두 배 크기로 그린 뒤 2×2 칸씩 평균한다: 한 번에 크게 줄이면(1280 -> 240)
   * 브라우저가 원본 픽셀 몇 개만 집어 와 카메라 잡음이 그대로 남고, 얇은 스틱이 프레임마다 깜박인다. 잡음이 절반으로 줄어 어두운 두 색
   * (진한 녹색·검정)의 경계가 덜 흔들린다. 조금 줄일 때(640 -> 240, 영역만 크게 읽을 때)는 한 번에 그린다: 평균을 내면 멀리 있는
   * 작은 퍽·가려지고 남은 얇은 조각의 대비가 흐려진다. key: 결과 버퍼 이름 (화면 전체 'full' / 영역 'roi' 를 따로 둔다)
   */
  _grab(cv, ctx, video, sx, sy, sw, sh, W, H, key) {
    const smooth = sw / W >= SMOOTH_SHRINK && sh / H >= SMOOTH_SHRINK;
    if (smooth) {
      if (!this.canvas2) { this.canvas2 = document.createElement('canvas'); this.ctx2 = this.canvas2.getContext('2d', { willReadFrequently: true }); }
      cv = this.canvas2; ctx = this.ctx2;
    }
    const dw = smooth ? W * 2 : W, dh = smooth ? H * 2 : H;
    if (cv.width < dw || cv.height < dh) { cv.width = Math.max(cv.width, dw); cv.height = Math.max(cv.height, dh); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.mirror) ctx.setTransform(-1, 0, 0, 1, dw, 0);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const img = ctx.getImageData(0, 0, dw, dh);
    if (!smooth) return img;
    if (!this._smooth) this._smooth = {};
    let out = this._smooth[key];
    if (!out || out.width !== W || out.height !== H) out = this._smooth[key] = new ImageData(W, H);
    const s = img.data, o = out.data, row = dw * 4;
    for (let y = 0, q = 0; y < H; y++) {
      for (let x = 0, p = y * 2 * row; x < W; x++, p += 8, q += 4) {
        o[q] = (s[p] + s[p + 4] + s[p + row] + s[p + row + 4] + 2) >> 2;
        o[q + 1] = (s[p + 1] + s[p + 5] + s[p + row + 1] + s[p + row + 5] + 2) >> 2;
        o[q + 2] = (s[p + 2] + s[p + 6] + s[p + row + 2] + s[p + row + 6] + 2) >> 2;
        o[q + 3] = 255;
      }
    }
    return out;
  }

  /**
   * 게임 영역 둘레(bounds, 처리 px)만 영상에서 잘라 읽는다. 배율은 읽는 픽셀 수가 화면 전체(PW×PH)를 넘지 않게
   * (0.25 단위, 1 ~ ROI_MAX_SCALE, 카메라 원본 해상도까지). 영역이 화면 전체면 예전과 똑같이 PW×PH 로 읽는다
   */
  _readRoi(video, bounds) {
    const { PW, PH } = this;
    const vw = video.videoWidth || video.width || PW, vh = video.videoHeight || video.height || PH;
    let x0 = Math.max(0, Math.floor(bounds.x0) - ROI_MARGIN), y0 = Math.max(0, Math.floor(bounds.y0) - ROI_MARGIN);
    let x1 = Math.min(PW, Math.ceil(bounds.x1) + ROI_MARGIN), y1 = Math.min(PH, Math.ceil(bounds.y1) + ROI_MARGIN);
    // 영역이 화면 밖으로 나간 경우에도 최소 2×2
    x0 = Math.min(x0, PW - 2); y0 = Math.min(y0, PH - 2); x1 = Math.max(x1, x0 + 2); y1 = Math.max(y1, y0 + 2);
    const rw = x1 - x0, rh = y1 - y0;
    let s = Math.min(Math.sqrt((PW * PH) / (rw * rh)), ROI_MAX_SCALE, vw / PW, vh / PH);
    s = Math.max(1, Math.floor(s * 4) / 4);
    const W = Math.max(2, Math.round(rw * s)), H = Math.max(2, Math.round(rh * s));
    const kx = vw / PW, ky = vh / PH;
    if (!this.canvas) { this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d', { willReadFrequently: true }); }
    const img = this._grab(this.canvas, this.ctx, video, (this.mirror ? PW - x1 : x0) * kx, y0 * ky, rw * kx, rh * ky, W, H, 'roi');
    // 영역이 곧 화면 전체(배율 1)면 보정용 화면 전체로도 쓴다 (다시 그리지 않게)
    if (x0 === 0 && y0 === 0 && x1 === PW && y1 === PH && W === PW && H === PH) this._frame = img;
    return makeRoi(PW, PH, { x0, y0, x1, y1, W, H, data: img.data });
  }

  /**
   * 이번 프레임에 읽은 영역을 따로 떠 둔다 (픽셀은 복사: 읽는 버퍼는 다음 프레임에 덮어쓴다). 무손실 녹화가 이것을 담고,
   * processRoi 에 그대로 넣으면 그 프레임을 카메라 없이 똑같이 다시 인식한다. 아직 읽은 영역이 없으면 null
   */
  roiRecord() {
    const r = this.roi;
    if (!r) return null;
    return { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, W: r.W, H: r.H, data: r.data.slice(0, r.W * r.H * 4) };
  }

  /** 처리 좌표 (x,y) 픽셀이 읽은 영역 버퍼에서 몇 번째인지 (영역 밖이면 -1) */
  _roiIndex(x, y) {
    const r = this.roi;
    if (!r) return -1;
    const hx = Math.floor((x + 0.5 - r.x0) * r.sx), hy = Math.floor((y + 0.5 - r.y0) * r.sy);
    return hx >= 0 && hx < r.W && hy >= 0 && hy < r.H ? hy * r.W + hx : -1;
  }

  setSourceSize(vw, vh) {
    if (!vw || !vh) return;
    this.srcW = vw; this.srcH = vh;
    const ph = Math.max(60, Math.round(this.PW * vh / vw));
    if (ph !== this.PH) {
      this.PH = ph;
      this._alloc();
      this.floorAuto = null;
    }
  }

  /** 인식 해상도 변경 (노트북 웹캠처럼 퍽이 작게 보일 때 320/400으로 올림) */
  setProcWidth(pw) {
    if (pw === this.PW) return;
    const oldW = this.PW, oldH = this.PH;
    this.PW = pw;
    this.PH = this.srcW ? Math.max(60, Math.round(pw * this.srcH / this.srcW)) : Math.round(pw * 3 / 4);
    this._alloc();
    // 기억해 둔 바닥·퍽·스틱 자리는 새 해상도로 환산 (지우면 자동 바닥이 다시 잡힐 때까지 영역이 잠깐 전체 화면으로 바뀐다)
    const kx = pw / oldW, ky = this.PH / oldH;
    const f = this.floorAuto;
    if (f) { for (const k of ['x0', 'x1', 'tl', 'tr', 'bl', 'br']) f[k] *= kx; for (const k of ['y0', 'y1']) f[k] *= ky; }
    const p = this.lastPuck;
    if (p) { p.x *= kx; p.y *= ky; p.vx *= kx; p.vy *= ky; p.area *= kx * ky; }
    if (this.lastStick) { this.lastStick.x *= kx; this.lastStick.y *= ky; }
    this.scan = null; // 옛 해상도 영상·영역은 다음 프레임에 새로 (화면 전체는 frame 을 읽을 때 새 해상도로 다시 그린다)
  }

  /** 화면(정규화 0-1) 좌표 -> 처리 픽셀 좌표 */
  toProc(nx, ny) { return [nx * this.PW, ny * this.PH]; }

  /**
   * 매 프레임 호출. settings: {whiteV, whiteC, puckTol, stickTol, puckModel, stickModel, floorMode, manualQuad, debug}
   * 하는 일은 셋: 바닥 영역 정하기(_decideFloor) -> 그 영역만 영상에서 읽기(_readRoi: 카메라·캔버스를 쓰는 곳은 여기뿐) -> 읽은 픽셀 분석(analyze).
   * 읽은 픽셀을 떠 두었다가(roiRecord) processRoi 에 넣으면 같은 프레임을 카메라 없이 다시 돌릴 수 있다
   */
  process(video, settings) {
    const { PW, PH } = this;
    // 새 프레임: 화면 전체는 필요할 때(보정·흰 바닥 자동·미리보기) frame 으로 읽을 때 그린다
    this._video = video; this._frame = null; this._whiteValid = false;
    const floor = this._decideFloor(settings);
    // 게임 영역만 잘라 읽기 (흰 바닥 자동은 이미 읽은 화면 전체를 그대로)
    let roi = null;
    if (floor.quad) {
      roi = this._whiteValid
        ? makeRoi(PW, PH, { x0: 0, y0: 0, x1: PW, y1: PH, W: PW, H: PH, data: this.frame.data })
        : this._readRoi(video, quadBounds(floor.quad));
    }
    return this.analyze(roi, floor, settings);
  }

  /**
   * 읽어 둔 영역 픽셀로 한 프레임 인식 (카메라·캔버스 없이). 무손실 녹화를 다시 돌릴 때: 같은 픽셀·같은 설정·같은 앞 상태면 process 와 결과가 같다.
   * rec: { x0, y0, x1, y1 (처리 px), W, H (읽은 px), data (RGBA, W×H×4) } — roiRecord 가 뜬 것. 인식 해상도(PW·PH)는 녹화 때와 같아야 한다.
   * 화면 전체가 필요한 것(보정·흰 바닥 자동)은 rec 가 화면 전체(PW×PH)일 때만 된다
   */
  processRoi(rec, settings) {
    const { PW, PH } = this;
    const full = rec.x0 === 0 && rec.y0 === 0 && rec.x1 === PW && rec.y1 === PH && rec.W === PW && rec.H === PH;
    this._video = null; this._whiteValid = false;
    this._frame = full ? { width: PW, height: PH, data: rec.data } : null;
    const manual = settings.floorMode === 'full' || (settings.floorMode === 'manual' && !!settings.manualQuad);
    if (!manual && !full) throw new Error('흰 바닥 자동 모드는 화면 전체 픽셀이 있어야 다시 돌릴 수 있습니다');
    const floor = this._decideFloor(settings);
    return this.analyze(floor.quad ? makeRoi(PW, PH, rec) : null, floor, settings);
  }

  /** 1) 바닥 영역 결정 (흰 바닥 검사는 '흰 바닥 자동' 모드에서만: 지금 앱은 늘 네 모서리 영역이라 건너뛴다). 반환: { quad (처리 px), detected } */
  _decideFloor(settings) {
    const { PW, PH } = this;
    let floorDetected = false;
    let quad = null;
    if (settings.floorMode === 'full') {
      // 카메라 화면 전체를 게임 영역으로 (흰 바닥 없이 노트북 웹캠 앞에서 플레이)
      const mx = PW * 0.02, my = PH * 0.02;
      quad = [[mx, my], [PW - mx, my], [PW - mx, PH - my], [mx, PH - my]];
      floorDetected = true;
      this.floorPolygon = [];
    } else if (settings.floorMode === 'manual' && settings.manualQuad) {
      quad = settings.manualQuad.map(([u, v]) => [u * PW, v * PH]);
      floorDetected = true;
      this.floorPolygon = [];
    } else {
      this._whitePass(this.frame.data, settings);
      const bbox = this._autoFloorBBox();
      if (bbox) {
        floorDetected = true;
        this.floorOffCount = 0; this.floorOnCount++;
        if (!this.floorLocked) {
          if (!this.floorAuto) { if (this.floorOnCount >= FLOOR_ON_FRAMES) this.floorAuto = bbox; }
          else {
            const f = this.floorAuto, a = FLOOR_EMA;
            for (const k of ['y0', 'y1', 'tl', 'tr', 'bl', 'br']) f[k] += (bbox[k] - f[k]) * a;
          }
        }
      } else {
        this.floorOnCount = 0; this.floorOffCount++;
        // 흰 바닥이 3초 넘게 안 보이면(매트·일반 바닥) 전체 화면으로 복귀
        if (this.floorAuto && !this.floorLocked && this.floorOffCount >= FLOOR_OFF_FRAMES) { this.floorAuto = null; this.floorPolygon = []; }
      }
      if (this.floorAuto) {
        const f = this.floorAuto;
        quad = [[f.tl, f.y0], [f.tr, f.y0], [f.br, f.y1], [f.bl, f.y1]];
        this.floorPolygon = this._floorOutline({ x0: Math.min(f.tl, f.bl), x1: Math.max(f.tr, f.br), y0: f.y0, y1: f.y1 });
        this.floorFallback = false;
      } else {
        // 폴백: 흰 바닥 없이도 바로 플레이 (카메라 화면 전체)
        const mx = PW * 0.02, my = PH * 0.02;
        quad = [[mx, my], [PW - mx, my], [PW - mx, PH - my], [mx, PH - my]];
        this.floorPolygon = [];
        this.floorFallback = true;
      }
    }
    return { quad, detected: floorDetected };
  }

  /**
   * 읽은 영역 픽셀 분석: 퍽·스틱 색 칠하기 -> 덩어리 -> 고르기. 영상·캔버스·시계를 쓰지 않는다 (들어온 픽셀과 설정, 앞 프레임에서 이어 온 상태만).
   * roi: _readRoi / makeRoi 가 만든 것, floor: _decideFloor 가 정한 것
   */
  analyze(roi, floor, settings) {
    const { PW, PH } = this;
    const { quad, detected: floorDetected } = floor;
    const mapping = quad ? makeFloorMapping(quad) : null;
    this.useArea(mapping, { area: settings.puckModel?.area || 0, widthM: settings.floorWidthM || 0 });
    this.scan = mapping ? quadScanlines(quad, PH) : null; // 게임 영역 행별 x 범위 (가운데 원의 배경색을 영역 안에서만 재는 데도 씀)
    this._quadN = quad ? quad.map(([x, y]) => [x / PW, y / PH]) : null; // 해상도를 바꾼 직후에도 영역을 알게 (distanceMap)
    const result = {
      floor: { quad, mapping, detected: floorDetected, locked: this.floorLocked, polygon: this.floorPolygon, mode: settings.floorMode, fallback: settings.floorMode === 'auto' && this.floorFallback },
      puck: null,
      stick: null,
      puckCandidates: [],
    };
    if (!mapping) {
      this.lastPuck = null; this.roi = null;
      if (settings.debug) this._buildDebug(null);
      return result;
    }

    // ---- 2) 읽어 온 게임 영역 ----
    const bounds = quadBounds(quad);
    this.roi = roi;
    const { W, H, data: d } = roi;
    this._ensureCap(W * H);
    // 읽은 영역 픽셀 <-> 처리 좌표: x = ax + hx/sx (픽셀 가운데 기준), 면적 = 픽셀 수 / (sx·sy)
    const lift = { ax: roi.x0 + 0.5 / roi.sx - 0.5, ay: roi.y0 + 0.5 / roi.sy - 0.5, ex: roi.x0, ey: roi.y0, ix: 1 / roi.sx, iy: 1 / roi.sy, a2: 1 / (roi.sx * roi.sy) };
    const hiArea = roi.sx * roi.sy; // 처리 px² 하나가 읽은 영역에서 차지하는 픽셀 수

    // ---- 3) 바닥 내부에서 퍽/스틱 색 마스크 (읽은 해상도로) ----
    const quadH = quad.map(([x, y]) => [(x - roi.x0) * roi.sx, (y - roi.y0) * roi.sy]);
    const scan = quadScanlines(quadH, H), bH = quadBounds(quadH);
    const pm = settings.puckModel, sm = settings.stickModel;
    const calibrated = pm.area > 0;
    const pMatch = makeMatcher(pm, settings.puckTol);
    const sMatch = sm ? makeMatcher(sm, settings.stickTol) : null;
    const puckMask = this.puckMask, stickMask = this.stickMask;
    puckMask.fill(0, 0, W * H);
    if (sm) { stickMask.fill(0, 0, W * H); this.bothMask.fill(0, 0, W * H); }
    const bothMask = this.bothMask;
    let both = 0, puckPx = 0, scanned = 0; // 3/3 실시간 판정 재료 (result.mix). both 는 스틱 테이프를 고른 뒤 센다 (_keepTapeBoth)
    // 두 색에 다 맞는 픽셀은 더 가까운 색 쪽으로만 (퍽·스틱 색이 충분히 다를 때)
    const pKey = colorKey(pm), sKey = sm ? colorKey(sm) : null;
    const exclusive = !!sKey && Math.sqrt(colorDist2(sm.r, sm.g, sm.b, pKey)) >= SEPARATE_MIN;
    const y0 = Math.max(0, Math.floor(bH.y0)), y1 = Math.min(H - 1, Math.ceil(bH.y1));
    // 그림자 거르기: 칸마다 바닥 밝기를 재고, 무채색 물체 색이어도 그 밝기 대비 문턱보다 밝으면(어두워진 바닥) 칠하지 않는다
    const fl = this._floorLuma(d, W, H, scan, y0, y1);
    const pCut = fl ? shadowCut(pm, pMatch, fl.global) : 0, sCut = fl && sMatch ? shadowCut(sm, sMatch, fl.global) : 0;
    this.shadow = { puck: +pCut.toFixed(3), stick: +sCut.toFixed(3), floor: fl ? fl.global : 0 }; // 확인용 (테스트·콘솔)
    // 어두운 속 문턱 (그림자 거르기가 켜져 있을 때만): 이 비율 이하인 퍽 색 픽셀을 darkMask 에 표시해 덩어리마다 센다
    const pDark = pCut ? darkCut(pm, fl.global) : 0, darkMask = this.darkMask;
    this.darkCut = +pDark.toFixed(3);
    if (pDark) darkMask.fill(0, 0, W * H);
    this.cutMask.fill(0, 0, W * H); this.holeMask.fill(0, 0, W * H);
    // 칠해진 테두리 (가는 줄 지우기·스틱 정리를 그 안에서만)
    const pb = { x0: W, y0: H, x1: -1, y1: -1 }, sbb = { x0: W, y0: H, x1: -1, y1: -1 }, bbB = { x0: W, y0: H, x1: -1, y1: -1 };
    // 스틱을 읽는 행별 x 범위: 영역을 STICK_EDGE 만큼 안쪽으로 줄인 사각형 (가장자리 띠의 테이프 색은 스틱도 퍽도 아님)
    const scanS = sMatch ? quadScanlines(insetQuad(quadH, STICK_EDGE * roi.sx), H) : null;
    for (let y = y0; y <= y1; y++) {
      const xa = scan[y * 2], xb = scan[y * 2 + 1];
      if (xa < 0) continue;
      const xEnd = Math.min(W - 1, xb), lrow = fl ? fl.cy[y] * fl.GX : 0;
      const sxa = scanS && scanS[y * 2] >= 0 ? scanS[y * 2] : W, sxb = scanS && scanS[y * 2] >= 0 ? scanS[y * 2 + 1] : -1;
      if (xEnd >= xa) scanned += xEnd - xa + 1;
      for (let x = xa, i = y * W + xa, p = i * 4; x <= xEnd; x++, i++, p += 4) {
        const r = d[p], g = d[p + 1], b = d[p + 2];
        let mp = matchPixel(pMatch, r, g, b), ms = !!sMatch && matchPixel(sMatch, r, g, b);
        if ((mp && pCut) || (ms && sCut)) {
          const k = (0.299 * r + 0.587 * g + 0.114 * b) / fl.val[lrow + fl.cx[x]]; // 그 자리 바닥 대비 밝기
          if (mp && pCut) { if (k > pCut) mp = false; else if (k <= pDark) darkMask[i] = 1; }
          if (ms && sCut && k > sCut) ms = false;
        }
        // 어느 쪽으로 나누기 전: 두 색이 겹치는 자리 (스틱 테이프 밖은 아래 _keepTapeBoth 에서 지운다)
        if (mp && ms && x >= sxa && x <= sxb) { bothMask[i] = 1; if (x < bbB.x0) bbB.x0 = x; if (x > bbB.x1) bbB.x1 = x; if (y < bbB.y0) bbB.y0 = y; bbB.y1 = y; }
        if (mp && ms && exclusive) { if (colorDist2(r, g, b, pKey) <= colorDist2(r, g, b, sKey)) ms = false; else mp = false; }
        if (ms && (x < sxa || x > sxb)) ms = false;
        if (mp) { puckMask[i] = 1; puckPx++; if (x < pb.x0) pb.x0 = x; if (x > pb.x1) pb.x1 = x; if (y < pb.y0) pb.y0 = y; pb.y1 = y; }
        if (ms) { stickMask[i] = 1; if (x < sbb.x0) sbb.x0 = x; if (x > sbb.x1) sbb.x1 = x; if (y < sbb.y0) sbb.y0 = y; sbb.y1 = y; }
      }
    }
    // 덩어리 찾기는 읽은 해상도로, 결과(중심·면적·테두리·모양)는 처리 좌표로 바꿔 아래 고르기는 예전 기준 그대로
    const hb = { x0: 0, y0: 0, x1: W - 1, y1: H - 1 };
    const components = (mask, minArea, extra = null) => this._components(mask, hb, Math.max(1, Math.floor(minArea * hiArea)), W, H, extra).map((c) => liftComp(c, lift));

    const floorW = Math.max(10, bounds.x1 - bounds.x0);

    // ---- 4) 스틱 블롭 선택 (퍽보다 먼저: 타격 시 탐색 범위 확대에 사용) ----
    if (sm) {
      const sA = stickArea(sm, pm), expS = sA > 0 ? sA : Math.max(20, 0.785 * Math.pow(floorW * 0.05, 2));
      const minS = Math.max(5, expS * 0.2);
      const scomps = mergeClose(components(stickMask, Math.max(3, Math.floor(minS * 0.5))), 2);
      let sbest = null, sbestScore = 0;
      for (const c of scomps) {
        if (c.area < minS) continue;
        const cx = c.sx / c.area, cy = c.sy / c.area;
        let prox = 1;
        if (this.lastStick) {
          const dx = cx - this.lastStick.x, dy = cy - this.lastStick.y;
          prox = Math.exp(-Math.sqrt(dx * dx + dy * dy) / (0.2 * PW));
        }
        const s = c.area * (0.4 + 0.6 * prox);
        if (s > sbestScore) { sbestScore = s; sbest = c; c.cx = cx; c.cy = cy; }
      }
      if (sbest) {
        result.stick = {
          x: sbest.cx, y: sbest.cy, area: sbest.area,
          bottomX: sbest.bxsum / sbest.bxn, bottomY: sbest.maxy,
          bbox: [sbest.minx, sbest.miny, sbest.maxx, sbest.maxy],
        };
        this.lastStick = { x: sbest.cx, y: sbest.cy };
      } else {
        this.lastStick = null;
      }
      this._markBlob(stickMask, sbest, sbb, W); // 고른 덩어리(블레이드 테이프) = 3, 나머지 테이프 색 = 2
    }
    // 퍽 색 가는 줄(스틱 샤프트·스틱과 날의 그림자) 지우기: 등록한 퍽 크기를 알 때만 (원근대로 줄마다 퍽 크기를 맞춘다).
    // 샤프트 그림 등에 섞인 테이프 색 점(고른 블레이드가 아닌 스틱 색)은 줄을 잇는 데만 쓴다 — 점에 끊긴 샤프트 토막도 한 줄로 보고 지우게.
    // 블레이드는 잇지 않는다: 블레이드에 반쯤 가려진 퍽 조각이 블레이드를 타고 샤프트와 한 줄로 묶여 지워지지 않게
    this.thinRemoved = 0; this.holesFilled = 0;
    let depthOK = false; // 안쪽 거리(dtA)를 이번 프레임 퍽 마스크로 쟀는가 (퍽 후보 두께)
    if (calibrated && pb.x1 >= 0) {
      const R = Math.sqrt((pm.area * hiArea) / Math.PI); // 영역 한가운데 퍽 반지름 (읽은 px)
      // 납작하게 보이는 퍽(this.flat)은 얇은 쪽 반지름이 R·√flat 이라, 두께 기준도 그만큼 줄인다 (원 기준이면 자루에 닿은 퍽이 통째로 '가는 줄'이 되어 지워진다)
      // 스틱 테이프를 등록했을 때: 조금 납작한 퍽(세로/가로 FLAT_THIN 이상)은 원 기준 그대로 둔다. 얇은 쪽 반지름이 아직 기준보다 넉넉히 크고,
      //   기준을 줄이면 굵은 자루 윗부분이 지워지지 않아 블레이드에 가려진 퍽을 테이프로 잇지 못한다 (테스트 B5). 많이 납작하면(FLAT_THIN_FULL 이하) 얇은 쪽 반지름에 맞춘다.
      // 등록하지 않았을 때(블레이드가 퍽과 같은 색): 납작하면 바로 얇은 쪽 반지름에 맞춘다. 안 그러면 자루에 닿은 퍽이 자루와 함께 '가는 줄'로 지워진다 (테스트 DV3).
      //   남는 자루 끝 토막은 아래 '자루 끝' 규칙(SHAFT_END_*)이 거른다
      const ft = !sm ? (this.flat < FLAT_USE ? 1 : 0) : Math.max(0, Math.min(1, (FLAT_THIN - this.flat) / (FLAT_THIN - FLAT_THIN_FULL)));
      this.thinK = 1 + ft * (Math.sqrt(Math.max(FLAT_MIN, this.flat)) - 1);
      this.tpBack = 0; const lp = this.lastPuck, tp = lp && lp.missed <= TP_MISS ? { x: (lp.x + lp.vx - roi.x0) * roi.sx, y: (lp.y + lp.vy - roi.y0) * roi.sy, r: TP_R * R } : null, tpSave = [];
      if (tp) for (let y = Math.max(0, Math.floor(tp.y - tp.r)); y <= Math.min(H - 1, Math.ceil(tp.y + tp.r)); y++) for (let x = Math.max(0, Math.floor(tp.x - tp.r)); x <= Math.min(W - 1, Math.ceil(tp.x + tp.r)); x++) if (Math.hypot(x - tp.x, y - tp.y) <= tp.r && puckMask[y * W + x]) tpSave.push(y * W + x);
      if (R >= 1.5) { this.thinRemoved = this._dropThin(W, H, pb, R, mapping, roi, sm && sbb.x1 >= 0 ? { mask: stickMask, bb: sbb } : null); depthOK = true; }
      if (tp && tpSave.length >= 0.5 * Math.PI * R * R) {
        let left = 0; for (const i of tpSave) if (puckMask[i]) left++;
        if (left < TP_LEFT * tpSave.length) { let back = 0; for (const i of tpSave) if (!puckMask[i]) { puckMask[i] = 1; back++; } this.thinRemoved -= back; this.tpBack = back; }
      }
    }
    // 스틱은 고른 덩어리(블레이드 테이프)만: 샤프트·바닥에 점처럼 섞인 테이프 색은 미리보기에도 칠하지 않는다
    if (sm) this._finishBlob(stickMask, sbb, W);
    // 겹침(노랑)도 스틱 테이프 안에서만: 스틱은 테이프만 읽고 자루와 테이프 밖 날은 읽지 않으니, 그곳이 두 색에 다 맞아도 겹침이 아니다
    if (sm && bbB.x1 >= 0) both = this._keepTapeBoth(W, sbb, bbB);
    // 블레이드 둘레에서 지운 퍽 색 줄(자루 아래쪽·스틱 그림자), 퍽 넓이 배수: 인식 점검(src/sep-check.js)이 '자루가 퍽과 비슷한 색'인지 보는 재료.
    // 블레이드 테두리를 블레이드 크기만큼 넓힌 곳 안에서만 센다 (영역 테두리 선·바닥 줄무늬처럼 스틱과 먼 줄은 빼고)
    result.shaftCut = 0;
    if (result.stick && this.thinRemoved > 0) {
      const [bx0, by0, bx1, by1] = result.stick.bbox, pad = Math.max(bx1 - bx0, by1 - by0);
      const hx0 = Math.max(0, Math.floor((bx0 - pad - lift.ax) * roi.sx)), hx1 = Math.min(W - 1, Math.ceil((bx1 + pad - lift.ax) * roi.sx));
      const hy0 = Math.max(0, Math.floor((by0 - pad - lift.ay) * roi.sy)), hy1 = Math.min(H - 1, Math.ceil((by1 + pad - lift.ay) * roi.sy));
      let n = 0;
      for (let y = hy0; y <= hy1; y++) for (let x = hx0, i = y * W + x; x <= hx1; x++, i++) n += this.cutMask[i];
      result.shaftCut = +(n / (pm.area * hiArea)).toFixed(2);
    }

    // ---- 5) 퍽 블롭 선택 ----
    const expArea = calibrated ? pm.area : Math.max(6, 0.785 * Math.pow(floorW * 0.03, 2));
    // 보정된 경우 크기 범위를 좁혀 신발·바지 등 큰 어두운 물체를 배제
    const minA = Math.max(3, expArea * 0.25);
    // 스틱·발에 반쯤 가린 퍽: 마지막으로 본 자리 바로 근처에서는 작은 조각(원래 크기의 10%~)도 퍽으로 받는다
    const minNear = Math.max(2, expArea * 0.1);
    let maxA = expArea * (calibrated ? 3 : 4.5);
    const areaScale = calibrated ? 1.5 : 2.2;
    const last = this.lastPuck;
    // 빠르게 움직이면 모션 블러로 덩어리가 길어지므로 면적 상한을 넓힘 (추적 끊김 -> 마커 튐 방지)
    if (last) { const sp = Math.hypot(last.vx, last.vy) / PW; maxA *= 1 + Math.min(1.5, sp / 0.02); }
    // 영역 테두리에 걸친 덩어리(c.edge): 영역 밖에서 들어온 것(스틱 샤프트 윗부분·발)이거나 반쯤 나간 퍽
    const scanP = quadScanlines(insetQuad(quadH, PUCK_EDGE * roi.sx), H);
    // 스틱 테이프를 지정하지 않았으면 자루 끝 덩어리(블레이드일 수 있음)와 자루에 닿지 않은 덩어리는 합치지 않는다
    const shaftEnds = calibrated && !sm && this.thinRemoved > 0;
    const rawComps = components(puckMask, Math.max(2, Math.floor((last ? minNear : minA) * 0.6)), { depth: depthOK ? this.dtA : null, scan: scanP, dark: pDark ? darkMask : null, cut: this.cutMask, hole: this.holeMask });
    const parts = calibrated ? rawComps.filter((c) => c.area >= expArea * PART_MIN && c.area <= expArea * PART_MAX && c.area >= PART_FILL * (c.maxx - c.minx + 1) * (c.maxy - c.miny + 1)).map((c) => ({ ...c })) : [];
    const comps = mergeClose(rawComps, 2, shaftEnds ? (a, c) => (a.ct >= SHAFT_END_CT) !== (c.ct >= SHAFT_END_CT) : null);
    for (const p of parts) if (!comps.some((c) => c.area === p.area && c.minx === p.minx && c.miny === p.miny && c.maxx === p.maxx && c.maxy === p.maxy)) {
      // 테두리에 걸친 덩어리의 조각은 그 조각만 안쪽에 있어도 테두리에 걸친 것으로 본다 (스케이트 앞코 조각이 '안쪽 후보'가 되지 않게)
      const host = comps.find((c) => c.minx <= p.minx && c.maxx >= p.maxx && c.miny <= p.miny && c.maxy >= p.maxy);
      if (host && host.edge) p.edge = true;
      p.part = true; comps.push(p);
    }
    const rP = Math.sqrt(expArea / Math.PI), rsc = this._rsc;

    // 추적 게이트: 예측 위치 + 탐색 반경. 스틱이 퍽 근처면(타격 직후) 반경 확대
    let predX = 0, predY = 0, sigma = 0.12 * PW, reacquiring = false;
    if (last) {
      reacquiring = last.missed > 0;
      const k = Math.min(last.missed, 6);
      predX = last.x + last.vx * (1 + k) * 0.8;
      predY = last.y + last.vy * (1 + k) * 0.8;
      const speed = Math.hypot(last.vx, last.vy);
      const stickNear = result.stick && Math.hypot(result.stick.x - last.x, result.stick.y - last.y) < 0.18 * PW;
      if (stickNear || speed > 0.025 * PW) sigma *= 2.4;
      sigma *= 1 + 0.25 * k;
    }

    const nearR = Math.max(4, 0.05 * PW);
    const sBox = result.stick ? result.stick.bbox : null; // 고른 블레이드 테두리 (처리 좌표) — 샤프트 아래 끝 후보 찾기
    // 같은 색 큰 물체(검정 스케이트·신발·검정 테이프)에 퍽이 닿으면 한 덩어리가 되어 '너무 큼'으로 걸러진다 -> 예측 자리에 걸친 큰 덩어리를 기억
    const padP = last ? 2 * Math.sqrt(last.area / Math.PI) : 0;
    let bigNear = false;
    if (N1_ON && calibrated && depthOK && last) for (const c of comps.slice()) {
      const core = !c.part && this._coreOf(c, rP, lift, roi, W, H, quad);
      if (core && Math.hypot(core.cx - predX, core.cy - predY) <= (CORE_REACH + CORE_GROW * last.missed) * rP) comps.push(core);
    }
    let best = null, bestScore = 0;
    if (this.decoys.length) this.decoys = this.decoys.filter((q) => --q.ttl > 0);
    for (const c of comps) {
      const cx = c.sx / c.area, cy = c.sy / c.area;
      const near = !!last && Math.hypot(cx - predX, cy - predY) < nearR;
      if (c.area > maxA && last && predX >= c.minx - padP && predX <= c.maxx + padP && predY >= c.miny - padP && predY <= c.maxy + padP) bigNear = true;
      if (calibrated && last && c.area > expArea * SP3_AREA && predX >= c.minx - padP && predX <= c.maxx + padP && predY >= c.miny - padP && predY <= c.maxy + padP) bigNear = true; // SP3
      let big = false;
      if (calibrated && !c.edge && c.area > maxA && c.area <= expArea * BIGP_MAX) { const bw0 = c.maxx - c.minx + 1, bh0 = c.maxy - c.miny + 1; big = c.area / (bw0 * bh0) >= BIGP_FILL && Math.min(bw0, bh0) / Math.max(bw0, bh0) >= BIGP_ASP; }
      c.big = big;
      if (c.area < (near ? minNear : minA) || (c.area > maxA && !big)) continue;
      // 놓친 뒤 재획득: 마지막으로 본 퍽과 크기가 비슷한 것만 허용 (바로 그 자리면 가려져 작아진 조각도)
      if (last && reacquiring) {
        const ratio = c.area / last.area;
        const tooBig = N2_ON && calibrated ? c.area > 2.5 * Math.max(last.area, N2_BACK * expArea) : ratio > 2.5;
        if (ratio < (near ? 0.15 : 0.4) || (tooBig && !big)) {
          // I1A: 예측 자리에 걸친 큰 덩어리(블레이드, 발에 붙은 퍽)는 버리기만 하지 말고 퍽 모양 떼어 내기를 시도하게
          if (tooBig && predX >= c.minx - padP && predX <= c.maxx + padP && predY >= c.miny - padP && predY <= c.maxy + padP) bigNear = true;
          continue;
        }
      }
      // 어두운 속이 없는 덩어리(손·피부·짙은 그림자): 퍽이 아니다 (퍽 색 허용 오차를 크게 키웠을 때 영역 끝에서 잡히던 것)
      if (pDark && c.darkFrac !== undefined && c.darkFrac < DARK_MIN) continue;
      // 영역 테두리에 걸친 큰 덩어리(등록한 퍽 넓이의 EDGE_AREA_MAX 배 넘게): 영역 밖에서 들어온 손·장갑·스틱 끝은 퍽이 아니다.
      // 따라가던 퍽이 그 안에 있으면(테두리에서 블레이드·샤프트에 붙은 퍽) '너무 큰 덩어리'처럼 예측 자리의 퍽 모양만 떼어 낸다 (애매한 조각)
      if (calibrated && c.edge && c.area > expArea * EDGE_AREA_MAX) {
        if (last && predX >= c.minx - padP && predX <= c.maxx + padP && predY >= c.miny - padP && predY <= c.maxy + padP) bigNear = true;
        continue;
      }
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1;
      const fill = Math.min(1, c.area / (bw * bh));
      const aspect = Math.min(bw, bh) / Math.max(bw, bh);
      let prox = 1;
      if (last) {
        const dx = cx - predX, dy = cy - predY;
        prox = Math.exp(-Math.sqrt(dx * dx + dy * dy) / sigma);
      }
      const areaFit = 1 - Math.min(1, Math.abs(Math.log(c.area / expArea)) / areaScale);
      // 영역 테두리에서 안쪽으로 뻗은 얇은 덩어리(영역 밖에서 들어온 샤프트 윗부분·발): 점수를 깎고 애매한 조각으로.
      // 테두리에 반쯤 걸쳐 잘린 퍽은 얇아도 테두리를 따라 누워 있어(긴 축이 변과 나란) 그대로 둔다
      c.edgeThin = false;
      // 두께: 덩어리 안에 들어가는 가장 큰 원의 반지름 / 그 자리 퍽 반지름 (1 가까우면 퍽만 한 원이 온전히 들어감)
      if (depthOK && c.depth > 0) {
        const hy = Math.min(H - 1, Math.max(0, Math.round(((Number.isFinite(c.dcy) ? c.dcy : cy) - lift.ay) * roi.sy))); // 가장 깊은 곳 줄의 퍽 크기로
        c.depthRatio = c.depth / 3 / roi.sx / (rP * (this.thinK || 1) * (rsc[hy] || 1)); // 납작한 퍽은 얇은 쪽 반지름에 견준다
      }
      if (c.edge && c.depthRatio > 0) {
        if (c.depthRatio < EDGE_THIN) {
          const sh = blobShape(c);
          c.edgeThin = !!sh && sh.elong < 0.8 && Math.abs(Math.cos(sh.angle - nearestEdgeAngle(quad, cx, cy))) < 0.5;
        }
      }
      // 샤프트 아래 끝(블레이드에 붙어 굽는 곳): 가는 줄로 지운 샤프트에 닿아 있고 고른 블레이드 바로 옆이며, 퍽만 한 원이 온전히 들어가지 않는 덩어리.
      // 점수를 깎고 애매한 조각으로 (블레이드 앞의 진짜 퍽과 번갈아 잡혀 퍽이 튀었다 — 2026-12-04 녹화). 블레이드에 가린 퍽 조각도 애매한 조각이라 블레이드로 잇기는 그대로
      // 로고 구멍을 메운 덩어리(속이 밝은 로고 퍽, 메운 픽셀이 덩어리의 HOSEL_LOGO_MIN 넘게)는 샤프트가 아니다 — 블레이드 뒤꿈치에 눌린 진짜 퍽을
      // 애매하다고 하지 않게. 샤프트와 블레이드 사이 모서리의 한두 픽셀 틈을 메운 것은 로고로 치지 않는다
      const logo = c.hf > 0 && c.hf >= HOSEL_LOGO_MIN * c.area * hiArea;
      c.hosel = !!sBox && c.ct > 0 && !logo && c.depthRatio > 0 && c.depthRatio < CORE_FULL
        && c.minx <= sBox[2] + HOSEL_GAP && c.maxx >= sBox[0] - HOSEL_GAP && c.miny <= sBox[3] + HOSEL_GAP && c.maxy >= sBox[1] - HOSEL_GAP;
      const score = fill * (0.5 + 0.5 * aspect) * (0.35 + 0.65 * prox) * (0.3 + 0.7 * areaFit) * (c.edgeThin ? EDGE_K : 1) * (c.hosel ? HOSEL_K : 1) * (c.core ? CORE_K : 1) * (shaftEnds && !last && c.ct >= SHAFT_END_CT ? SHAFT_END_FRESH_K : 1) * (calibrated && c.edge ? (!last ? EDGE_FRESH_K : Math.hypot(cx - predX, cy - predY) > EDGE_FAR_R * rP ? EDGE_FAR_K : 1) : 1);
      c.cx = cx; c.cy = cy; c.score = score;
      c.base = fill * (0.5 + 0.5 * aspect) * (0.3 + 0.7 * areaFit) * (c.edgeThin ? EDGE_K : 1) * (c.hosel ? HOSEL_K : 1); // 앞 자리와의 거리를 뺀 '퍽다움' (second-eye.js)
      if (c.edge && this.decoys.length) for (const q of this.decoys) if (Math.hypot(cx - q.x, cy - q.y) < DECOY_R * rP) { c.decoy = true; c.score = score * DECOY_K; q.x += (cx - q.x) * 0.2; q.y += (cy - q.y) * 0.2; q.ttl = DECOY_TTL; break; }
      if (OB2_ON && OBST_ON && calibrated && !last) { const m = this.obst.find((q) => q.fixed && Math.hypot(cx - q.x, cy - q.y) <= Math.max(1, OBST_SAME * rP)); if (m && !(OB3_ON && this.trail && this.trail.some((p) => Math.hypot(cx - p[0], cy - p[1]) < OB3_R * rP))) { m.seen = true; c.stationary = true; c.score *= OBST_K; } } // OB2: 놓친 동안 새로 찾기에서도 굳은 장애물 자리는 깎는다
      if (OBST_ON && calibrated && last) {
        const m = this.obst.find((q) => Math.hypot(cx - q.x, cy - q.y) <= Math.max(1, OBST_SAME * rP));
        if (m) { m.age++; m.ttl = OBST_TTL; m.seen = true; }
        else if (Math.hypot(cx - last.x, cy - last.y) > OBST_FAR * rP && this.obst.length < OBST_MAX) this.obst.push({ x: cx, y: cy, age: 1, ttl: OBST_TTL, seen: true });
        if (m && m.age >= OBST_AGE) { m.fixed = true; if (!near) { c.stationary = true; c.score *= OBST_K; } else c.obstNear = true; }
      }
      result.puckCandidates.push(c);
      if (c.score > bestScore) { bestScore = c.score; best = c; }
    }
    if (this.obst.length) this.obst = this.obst.filter((q) => { const keep = q.seen || (OB2_ON && !last && q.fixed) || --q.ttl > 0; q.seen = false; return keep; });
    if (OBST_ON && result.puckCandidates.some((c) => c.obstNear)) {
      const other = result.puckCandidates.some((c) => !c.obstNear && !c.stationary && c.score >= 0.18 && !c.edge && !(shaftEnds && c.ct >= SHAFT_END_CT) && Math.hypot(c.cx - predX, c.cy - predY) < OBST_REACH * rP);
      if (other) {
        best = null; bestScore = 0;
        for (const c of result.puckCandidates) { if (c.obstNear) c.score *= OBST_K; if (c.score > bestScore) { bestScore = c.score; best = c; } }
      }
    }
    // H2: 따라가던 퍽과 같은 때에 다른 자리에서 보이던 것은 다른 물체 (같은 색 장애물 퍽, 퍽 색 소품)
    this.frameNo++;
    if (last && last.missed === 0) {
      const h = this.h3Hist; h.push([last.x, last.y]); if (h.length > 4) h.shift();
      this.h3Moving = h.length >= 4 && Math.hypot(h[3][0] - h[0][0], h[3][1] - h[0][1]) >= rP; // 4프레임에 1R 넘게 움직였을 때만 '같이 보임'을 센다
      const sd = this.h3Seed; if (sd && sd.on) { const ds = Math.hypot(last.x - sd.x, last.y - sd.y); if (ds <= 1.5 * rP) sd.near = true; else if (sd.near && ds >= 3 * rP) sd.on = false; }
    } else { this.h3Hist = []; this.h3Moving = false; }
    if (calibrated) {
      const map = this.h2Map, sameR = Math.max(1, 0.5 * rP);
      for (const q of map) q.hit = false;
      for (const c of result.puckCandidates) {
        let q = map.find((m) => Math.hypot(c.cx - m.x, c.cy - m.y) <= sameR);
        if (!q && map.length < H2_MAX) { q = { x: c.cx, y: c.cy, co: 0, hit: false, miss: 0 }; map.push(q); }
        if (!q || q.hit) continue;
        q.hit = true; q.miss = 0;
        if (last && last.missed === 0 && this.h3Moving && Math.hypot(c.cx - last.x, c.cy - last.y) > H2_SEP * rP) { q.co++; q.conf = this.frameNo; }
        c.h2Co = q.co; c.h2Age = q.conf !== undefined ? this.frameNo - q.conf : 1e9;
      }
      this.h2Map = map.filter((m) => m.hit || ++m.miss <= H2_TTL);
      if (last) this.h2Lost = 0; else this.h2Lost++;
      let hit = false;
      for (const c of result.puckCandidates) {
        if (!(c.h2Co >= H2_CO_MIN) || c.longStill) continue;
        if (this.h3Seed && this.h3Seed.on && Math.hypot(c.cx - this.h3Seed.x, c.cy - this.h3Seed.y) <= 1.5 * rP) continue; // 시작 원 자리
        const k = c.h2Co < H2_CO ? 0.7 : c.h2Age <= 15 ? H2_K : c.h2Age <= 30 ? 0.5 : 1;
        if (k >= 1) continue;
        if (last ? Math.hypot(c.cx - last.x, c.cy - last.y) > H2_KEEP * rP : this.h2Lost <= H2_HOLD) { c.h2Other = true; c.longStill = k <= H2_K; c.score *= k; hit = true; }
      }
      if (hit && best && best.h2Other) { best = null; bestScore = 0; for (const c of result.puckCandidates) if (c.score > bestScore) { bestScore = c.score; best = c; } }
    }
    // 히스테리시스: 추적 중이면 예측 위치 근처의 후보를 멀리 있는 고득점 후보보다 우선 (한 프레임 점프 방지)
    if (best && last && !reacquiring) {
      const dBest = Math.hypot(best.cx - predX, best.cy - predY);
      if (dBest > sigma) {
        let near = null, nearScore = 0;
        for (const c of result.puckCandidates) {
          if (c.stationary || c.longStill) continue;
          const dd = Math.hypot(c.cx - predX, c.cy - predY);
          if (dd <= sigma * 0.8 && c.score > nearScore) { near = c; nearScore = c.score; }
        }
        if (near && nearScore >= bestScore * 0.45) { best = near; bestScore = nearScore; }
      }
    }
    // H4: 위 sigma(처리 폭 12%)는 작은 퍽에서 반지름 7배쯤이라 그 안의 다른 물체로 넘어가는 것을 못 막는다.
    // 추적 중 고른 것이 예측에서 퍽 반지름 3배 넘게 멀고, 예측 1.5배 안에 점수가 0.6배 이상인 후보가 있으면 그쪽 (2026-12-13 검증 v46r: 다리에 가리기 직전 신발로 넘어감)
    if (best && last && last.missed <= 2 && !reacquiring && Math.hypot(best.cx - predX, best.cy - predY) > 3 * rP) {
      let nb = null;
      for (const c of result.puckCandidates) {
        if (c === best || c.stationary || c.longStill || c.h2Other) continue;
        if (Math.hypot(c.cx - predX, c.cy - predY) <= 1.5 * rP && c.score >= 0.6 * bestScore && (!nb || c.score > nb.score)) nb = c;
      }
      if (nb) { best = nb; bestScore = nb.score; }
    }
    // 고른 것이 자루 끝 덩어리인데 가까이에 자루에 닿지 않은 후보가 있으면 그쪽이 퍽이다 (자루 끝 = 블레이드)
    if (best && shaftEnds && best.ct >= SHAFT_END_CT) {
      let free = null;
      for (const c of result.puckCandidates) {
        if (c === best || c.ct >= SHAFT_END_CT || c.stationary || !(c.score >= 0.18) || c.area < minA || c.edgeThin) continue;
        if (Math.hypot(c.cx - best.cx, c.cy - best.cy) > SHAFT_END_REACH * rP) continue;
        if (!free || c.score > free.score) free = c;
      }
      if (free) { best.shaftEnd = true; best = free; bestScore = free.score; }
    }
    // 테두리에 가만히 걸친 것에 붙들렸는지: 영역 안쪽에서 움직이는 다른 후보를 이어 보다가 충분히 움직였으면 그쪽으로 옮긴다
    let switched = false;
    if (calibrated) {
      const pick = best && bestScore >= 0.18 ? best : null;
      const st = this.still;
      if (pick && pick.edge && st && Math.hypot(pick.cx - st.x, pick.cy - st.y) < rP) st.run++;
      else this.still = pick && pick.edge ? { x: pick.cx, y: pick.cy, run: 0 } : null;
      if (ALT_SAFE && !this.still) this.alt = null; // 테두리에 붙들린 뒤에만 쌓는다
      let alt = this.alt, got = null, gd = Infinity;
      if (!ALT_SAFE || this.still) for (const c of result.puckCandidates) {
        if (c === pick || c.edge || c.edgeThin || c.hosel || c.stationary || (ALT_SAFE && !(c.score >= 0.18)) || (shaftEnds && c.ct >= SHAFT_END_CT)) continue;
        if (c.area < expArea * ALT_AREA_MIN || c.area > expArea * ALT_AREA_MAX) continue;
        if (pick && Math.hypot(c.cx - pick.cx, c.cy - pick.cy) < 3 * rP) continue;
        if (alt) { const dd = Math.hypot(c.cx - alt.x - alt.vx, c.cy - alt.y - alt.vy); if (dd < ALT_GATE * PW * (1 + alt.miss) && dd < gd) { gd = dd; got = c; } }
        else if (!this._prevCands.some((q) => Math.hypot(q[0] - c.cx, q[1] - c.cy) < 0.5 * rP) && (!got || c.score > got.score)) got = c; // 방금 움직였거나 새로 나타난 것부터
      }
      if (got) {
        if (alt) { const n = 1 + alt.miss; alt.vx = (got.cx - alt.x) / n; alt.vy = (got.cy - alt.y) / n; alt.x = got.cx; alt.y = got.cy; alt.run++; alt.miss = 0; }
        else this.alt = alt = { x: got.cx, y: got.cy, x0: got.cx, y0: got.cy, vx: 0, vy: 0, run: 1, miss: 0 };
      } else if (alt && ++alt.miss > ALT_MISS) this.alt = alt = null;
      if (pick && got && alt && this.still && this.still.run >= EDGE_STILL && alt.run >= ALT_RUN && Math.hypot(alt.x - alt.x0, alt.y - alt.y0) >= ALT_TRAVEL * rP) {
        this.decoys.push({ x: pick.cx, y: pick.cy, ttl: DECOY_TTL }); if (this.decoys.length > DECOY_MAX) this.decoys.shift();
        best = got; bestScore = ALT_SAFE ? got.score : Math.max(0.18, got.score || 0); switched = true;
        this.still = null; this.alt = null;
      }
      // 퍽을 따라가는 동안 테두리에 EDGE_STILL 프레임 넘게 가만히 걸쳐 있는 다른 후보(반대쪽 스케이트)도 미리 기억해 둔다
      const now = switched ? best : pick, watch = [];
      if (now) for (const c of result.puckCandidates) {
        if (c === now || !c.edge || c.decoy || Math.hypot(c.cx - now.cx, c.cy - now.cy) < 3 * rP) continue;
        const w = this.edgeWatch.find((q) => Math.hypot(q.x - c.cx, q.y - c.cy) < rP);
        if (!w) { watch.push({ x: c.cx, y: c.cy, run: 1 }); continue; }
        w.x = c.cx; w.y = c.cy; // 천천히 옮겨 가는 것(카메라가 조금 도는 경우)도 같은 것으로 잇는다
        if (++w.run >= EDGE_STILL) { this.decoys.push({ x: c.cx, y: c.cy, ttl: DECOY_TTL }); if (this.decoys.length > DECOY_MAX) this.decoys.shift(); }
        else watch.push(w);
      }
      this.edgeWatch = watch;
      this._prevCandsOld = this._prevCands; this._prevCands = result.puckCandidates.map((c) => [c.cx, c.cy]);
    }
    // G2S: 추적 중에는 예측에서 먼, 지난 프레임에도 그 자리에 있던 후보(가만히 있는 같은 색 물체)로 한 번에 건너뛰지 않는다. 이번 프레임은 못 찾음으로
    if (G2_ON && best && last && Math.max(last.missed, last.held || 0) <= G2_HOLD && !switched) {
      const lim = G2K * rP + 1.5 * Math.hypot(last.vx, last.vy) * (1 + last.missed);
      const still = (this._prevCandsOld || []).some((q) => Math.hypot(q[0] - best.cx, q[1] - best.cy) < 0.5 * rP);
      if (still && Math.hypot(best.cx - predX, best.cy - predY) > lim) { best = null; bestScore = 0; }
    }
    // 퍽이 같은 색 큰 덩어리에 붙어 사라졌으면(못 찾았거나, 찾은 게 예측 자리에서 먼 다른 물체면) 그 덩어리 안에서 퍽 모양 부분만 떼어 낸다.
    // 붙은 채로 너무 오래(1.5초) 이것만으로 이어지면 그만둔다 (퍽을 집어 갔는데 스케이트 앞코를 퍽으로 계속 잡는 일 방지)
    if (OBST_ON && best && bestScore >= 0.18 && this.obst.length) this.obst = this.obst.filter((q) => q.fixed || Math.hypot(q.x - best.cx, q.y - best.cy) > 1.5 * rP); // 고른 퍽 자리는 잊는다 (장애물로 굳은 것은 남긴다)
    let split = false;
    if (!switched && bigNear && calibrated && this.splitRun < SPLIT_MAX_FRAMES && (!best || bestScore < 0.18 || Math.hypot(best.cx - predX, best.cy - predY) > sigma * 0.8)) {
      const spH = this._splitFromBlob((predX - lift.ax) * roi.sx, (predY - lift.ay) * roi.sy, last.area * hiArea, W, H, this.flat);
      const sp = spH && liftComp(spH, lift);
      if (sp) { best = sp; bestScore = Math.max(0.18, sp.score); split = true; result.puckCandidates.push(sp); }
    }
    this.splitRun = split ? this.splitRun + 1 : best && bestScore >= 0.18 ? 0 : this.splitRun;
    if (best && bestScore >= 0.18) {
      // 애매한 조각(doubtful): 떼어 낸 부분, 가려져 작아진 조각, 가늘고 긴 조각. 스틱 테이프를 지정했으면 StickBridge 가
      // 블레이드 + 간격 자리에서 먼 애매한 조각은 퍽으로 보지 않는다 (퍽과 같은 색 샤프트를 퍽으로 따라가는 일 방지).
      // 빠르게 움직여 번진 퍽은 길쭉한 방향이 움직이는 방향과 같으므로 가늘어도 애매하다고 하지 않는다
      const shape = split ? null : blobShape(best);
      let thin = false, stub = false;
      if (shape && shape.elong < THIN_ELONG) {
        const blur = !!last && Math.hypot(last.vx, last.vy) > 0.02 * PW && Math.abs(Math.cos(shape.angle - Math.atan2(last.vy, last.vx))) > 0.9;
        // 퍽에 샤프트 토막(가는 줄로 지우기엔 짧은 것)이 붙어 길쭉해진 덩어리: 안에 퍽만 한 원이 온전히 들어가면 퍽은 다 보이는 것.
        // 가운데가 토막 쪽으로 끌려가므로(녹화: 퍽 반지름의 2배) 가장 깊은 곳의 가운데를 퍽 자리로 쓰고 애매하다고 하지 않는다
        stub = !blur && best.depthRatio >= CORE_FULL && best.dn > 0 && Number.isFinite(best.dcx);
        thin = !blur && !stub;
      }
      if (stub) { best.cx = best.dcx; best.cy = best.dcy; }
      result.puck = { x: best.cx, y: best.cy, area: best.area, w: best.maxx - best.minx + 1, h: best.maxy - best.miny + 1, score: bestScore, split, stub,
        elong: shape ? shape.elong : 1, edgeThin: !!best.edgeThin, hosel: !!best.hosel, switched, doubtful: split || best.area < minA || thin || !!best.edgeThin || !!best.hosel };
      // S2: 애매한 조각이 바탕과 거의 같으면 이번 프레임은 못 찾음으로
      const s2c = S2_ON && calibrated && this.bgY && result.puck.doubtful ? this._bgChange(best.cx, best.cy, rP, lift, roi) : 1;
      if (s2c < S2_T) { result.puck = null; if (last) { last.missed++; last.vx *= 0.8; last.vy *= 0.8; if (last.missed > 15) this.lastPuck = null; } } else {
      // 가려져 작아진 조각·떼어 낸 부분·토막이 붙은 덩어리는 퍽 크기 기억을 바꾸지 않는다 (다시 다 보일 때 '크기가 다르다'고 거부하지 않게)
      const tpFix = this.tpBack > 0; // TP: 되살린 픽셀이 있는 프레임은 퍽 크기와 모양을 배우지 않는다
      const partial = best.area < minA || split || stub || tpFix;
      // 온전히, 거의 멈춰 보인 퍽이면 납작한 정도를 배운다 (번진 퍽·애매한 조각·크기가 다른 덩어리는 빼고)
      if (calibrated && !tpFix && !result.puck.doubtful && !stub && best.area > expArea * 0.6 && best.area < expArea * 1.7 && (!last || Math.hypot(last.vx, last.vy) < 0.008 * PW)) {
        const f = Math.max(FLAT_MIN, Math.min(1, result.puck.h / Math.max(1, result.puck.w)));
        this.flat += (f - this.flat) * FLAT_EMA;
      }
      if (N1_ON && depthOK && !best.core && !result.puck.doubtful && !stub && !tpFix && best.depthRatio > 0 && best.area > expArea * 0.5 && best.area < expArea * 1.6 && Math.max(result.puck.w, result.puck.h) < 1.6 * Math.min(result.puck.w, result.puck.h)) {
        this.n1N = (this.n1N || 0) + 1; this.n1Dr = this.n1N === 1 ? best.depthRatio : this.n1Dr + (best.depthRatio - this.n1Dr) * 0.1;
      }
      if (OB3_ON && calibrated && !result.puck.doubtful) { const tr = this.trail || (this.trail = []); const lp = tr[tr.length - 1]; if (!lp || Math.hypot(best.cx - lp[0], best.cy - lp[1]) > rP) { tr.push([best.cx, best.cy]); if (tr.length > OB3_MAX) tr.shift(); } } // OB3: 제대로 따라간 퍽 자리 기록 (정지 장애물로 깎지 않게)
      if (last && last.missed === 0 && !switched) {
        const vx = best.cx - last.x, vy = best.cy - last.y;
        this.lastPuck = { x: best.cx, y: best.cy, area: partial ? last.area : last.area + (best.area - last.area) * 0.3, vx: last.vx + (vx - last.vx) * 0.6, vy: last.vy + (vy - last.vy) * 0.6, missed: 0 };
      } else {
        this.lastPuck = { x: best.cx, y: best.cy, area: partial && last ? last.area : best.area, vx: 0, vy: 0, missed: 0 };
      }
      }
    } else if (last) {
      last.missed++;
      last.vx *= 0.8; last.vy *= 0.8;
      if (last.missed > 15) this.lastPuck = null;
    }

    // 3/3 움직여 보기 실시간 판정 재료 (src/sep-check.js liveSep): 두 색에 다 맞는 픽셀이 퍽 넓이의 몇 배인지, 영역에서 퍽 색인 비율,
    // 퍽으로 헷갈릴 만한 다른 덩어리 수 (고른 퍽과 스틱 날 둘레는 빼고: 블레이드에 가려 쪼개진 퍽 조각, 자루 끝)
    if (calibrated) {
      const pick = result.puck ? best : null, far = 3 * rP;
      let decoys = 0;
      for (const c of result.puckCandidates) {
        if (c === pick || c.part || !(c.score >= 0.18) || c.area < minA || c.edgeThin || c.hosel) continue;
        if (pick && Math.hypot(c.cx - pick.cx, c.cy - pick.cy) < far) continue;
        if (sBox && c.maxx >= sBox[0] - far && c.minx <= sBox[2] + far && c.maxy >= sBox[1] - far && c.miny <= sBox[3] + far) continue;
        decoys++;
      }
      // floor: 퍽 색으로 읽힌 픽셀 중 고른 퍽과 가는 줄(자루, 그림자)로 지운 것을 뺀 나머지 = 화면에 빨갛게 남는 바닥, 옷, 물건
      const other = Math.max(0, puckPx - this.thinRemoved - (pick ? pick.area * hiArea : 0));
      result.mix = { both: +(both / Math.max(1, pm.area * hiArea)).toFixed(2), floor: scanned ? +(other / scanned).toFixed(3) : 0, decoys };
    }

    if (S2_ON && calibrated) { this.s2N = (this.s2N || 0) + 1; if (!this.bgY || this.s2N % S2_EVERY === 0) this._bgUpdate(roi, lift, rP); }
    if (settings.debug) this._buildDebug(sm);
    else this.debugImage = null;
    return result;
  }

  /**
   * N1: 덩어리 c 안에서 퍽만 한 원이 들어가는 가장 깊은 곳(c.dcx, c.dcy)만 떼어 낸 후보. 퍽에 얇은 자루와 날이 붙은 모양일 때만:
   * 원 안은 퍽 색으로 차고(CORE_DISC), 바로 바깥 고리는 거의 비어 있어야 한다 (장갑, 신발은 고리까지 차서 걸러진다)
   */
  _coreOf(c, rP, lift, roi, W, H, quad) {
    if (!(c.depth > 0) || !Number.isFinite(c.dcx)) return null;
    const hy = (c.dcy - lift.ay) * roi.sy, hx = (c.dcx - lift.ax) * roi.sx, k = this._rsc[Math.min(H - 1, Math.max(0, Math.round(hy)))] || 1;
    const fl = this.flat < FLAT_USE ? Math.sqrt(Math.max(FLAT_MIN, this.flat)) : 1;
    const dr = c.depth / 3 / roi.sx / (rP * (this.thinK || 1) * k);
    if (dr < CORE_MIN || dr > CORE_MAX) return null;
    if (!(this.n1N >= CORE_SEEN) || Math.abs(dr / this.n1Dr - 1) > CORE_DR) return null; // 이번 판에서 혼자 잘 보인 퍽의 굵기와 맞아야 한다 (신발, 다른 스틱 거르기)
    if (c.area > CORE_PA * Math.PI * rP * rP) return null;
    const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1, R = c.depth / 3 / fl, Rp = R / roi.sx; // R: 이 덩어리에 든 원 (읽은 px)
    if (c.area > CORE_FILL * bw * bh) return null; // 뭉툭한 덩어리 (자루가 붙은 퍽은 상자가 많이 빈다)
    if (Math.max(bw, bh) < CORE_LONG * Rp) return null; // 이미 퍽만 한 덩어리
    const m = this.puckMask, rx = R, ry = R * fl * fl, o = 1.9;
    let nd = 0, d = 0, nr = 0, r = 0, sx = 0, sy = 0, minx = W, maxx = 0, miny = H, maxy = 0;
    for (let y = Math.max(0, Math.floor(hy - o * ry)); y <= Math.min(H - 1, Math.ceil(hy + o * ry)); y++) for (let x = Math.max(0, Math.floor(hx - o * rx)); x <= Math.min(W - 1, Math.ceil(hx + o * rx)); x++) {
      const q = Math.hypot((x - hx) / rx, (y - hy) / ry), v = m[y * W + x];
      if (q <= 1.05) { nd++; if (v) { d++; sx += x; sy += y; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; } } else if (q >= 1.35 && q <= o) { nr++; if (v) r++; }
    }
    if (!nd || d < CORE_DISC * nd || (nr && r > CORE_RING * nr)) return null;
    if (d < CORE_SHARE * (c.area / lift.a2)) return null; // 장갑, 신발: 덩어리에 견줘 퍽만 한 원이 작다
    const e = liftComp({ area: d, sx, sy, minx, maxx, miny, maxy, cx: sx / d, cy: sy / d, score: 0 }, lift);
    return { ...e, depth: c.depth, dcx: c.dcx, dcy: c.dcy, dn: c.dn, edge: quadEdgeDist(quad, e.sx / e.area, e.sy / e.area) < 0.6 * Rp, ct: 0, hf: 0, seed: c.seed, core: true };
  }

  /** S2: 바탕 밝기(천천히 따라가는 평균). 따라가는 퍽 둘레 2.5R 은 배우지 않고, 시작 자리는 퍽이 떠난 뒤 처음 드러난 바닥으로 채운다 */
  _bgUpdate(roi, lift, rP) {
    const { W, H, data: d } = roi, n = W * H;
    if (!this.bgY || this.bgY.length !== n || this.bgW !== W) { this.bgY = new Float32Array(n); this.bgUnk = new Uint8Array(n); this.bgW = W; for (let i = 0; i < n; i++) { const p = i * 4; this.bgY[i] = (2 * d[p] + 5 * d[p + 1] + d[p + 2]) / 8; } }
    const lp = this.lastPuck, R = 2.5 * rP * roi.sx;
    const hx = lp ? (lp.x - lift.ax) * roi.sx : -1e9, hy = lp ? (lp.y - lift.ay) * roi.sy : -1e9;
    if (this.s2Seed) { const sx = (this.s2Seed.x - lift.ax) * roi.sx, sy = (this.s2Seed.y - lift.ay) * roi.sy; for (let y = Math.max(0, Math.floor(sy - R)); y <= Math.min(H - 1, Math.ceil(sy + R)); y++) for (let x = Math.max(0, Math.floor(sx - R)); x <= Math.min(W - 1, Math.ceil(sx + R)); x++) if (Math.hypot(x - sx, y - sy) <= R) this.bgUnk[y * W + x] = 1; this.s2Seed = null; }
    const y0 = Math.floor(hy - R), y1 = Math.ceil(hy + R), x0 = Math.floor(hx - R), x1 = Math.ceil(hx + R), a = 1 - Math.pow(1 - S2_A, S2_EVERY), bg = this.bgY, un = this.bgUnk;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (y >= y0 && y <= y1 && x >= x0 && x <= x1 && (x - hx) * (x - hx) + (y - hy) * (y - hy) <= R * R) continue;
      const i = y * W + x, p = i * 4, v = (2 * d[p] + 5 * d[p + 1] + d[p + 2]) / 8;
      if (un[i]) { bg[i] = v; un[i] = 0; } else bg[i] += (v - bg[i]) * a;
    }
  }

  /** S2: (cx,cy) 둘레 퍽 반지름 원 안에서 바탕과 밝기가 S2_D 넘게 다른 픽셀 비율. 바탕을 모르는 자리는 달라진 것으로 센다. 전체 밝기 변화는 빼고 잰다 */
  _bgChange(cx, cy, rP, lift, roi) {
    const { W, H, data: d } = roi, hx = (cx - lift.ax) * roi.sx, hy = (cy - lift.ay) * roi.sy, R = Math.max(1.5, rP * roi.sx);
    let n = 0, ch = 0, ring = 0, rn = 0;
    for (let y = Math.max(0, Math.floor(hy - 3 * R)); y <= Math.min(H - 1, Math.ceil(hy + 3 * R)); y++) for (let x = Math.max(0, Math.floor(hx - 3 * R)); x <= Math.min(W - 1, Math.ceil(hx + 3 * R)); x++) {
      const r = Math.hypot(x - hx, y - hy), i = y * W + x, p = i * 4; if (r > 3 * R || this.bgUnk[i]) continue;
      if (r >= 2 * R) { ring += (2 * d[p] + 5 * d[p + 1] + d[p + 2]) / 8 - this.bgY[i]; rn++; }
    }
    const off = rn ? ring / rn : 0;
    for (let y = Math.max(0, Math.floor(hy - R)); y <= Math.min(H - 1, Math.ceil(hy + R)); y++) for (let x = Math.max(0, Math.floor(hx - R)); x <= Math.min(W - 1, Math.ceil(hx + R)); x++) {
      if (Math.hypot(x - hx, y - hy) > R) continue; const i = y * W + x, p = i * 4; n++;
      if (this.bgUnk[i] || Math.abs((2 * d[p] + 5 * d[p + 1] + d[p + 2]) / 8 - off - this.bgY[i]) > S2_D) ch++;
    }
    return n ? ch / n : 1;
  }


  /** 흰 바닥 마스크 + 행/열 히스토그램 (화면 전체, 처리 해상도). '흰 바닥 자동' 모드에서만 */
  _whitePass(d, settings) {
    const { PW, PH } = this;
    const white = this.whiteMask;
    const colCount = this.colCount; colCount.fill(0);
    const rowCount = this.rowCount; rowCount.fill(0);
    const wv = settings.whiteV, wc = settings.whiteC;
    for (let y = 0, i = 0, p = 0; y < PH; y++) {
      let rc = 0;
      for (let x = 0; x < PW; x++, i++, p += 4) {
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
        if (mx >= wv && (mx - mn) <= wc) { white[i] = 1; colCount[x]++; rc++; } else white[i] = 0;
      }
      rowCount[y] = rc;
    }
    this._whiteValid = true;
  }

  /** 흰 바닥 영역을 원근 사다리꼴로 추정: 위쪽 띠와 아래쪽 띠의 좌/우 끝(중앙값) */
  _autoFloorBBox() {
    const { PW, PH, rowCount, colCount, whiteMask } = this;
    const rowMin = PW * ROW_RATIO, colMin = PH * ROW_RATIO;
    let y0 = -1, y1 = -1, x0 = -1, x1 = -1;
    for (let y = 0; y < PH; y++) if (rowCount[y] >= rowMin) { y0 = y; break; }
    for (let y = PH - 1; y >= 0; y--) if (rowCount[y] >= rowMin) { y1 = y; break; }
    for (let x = 0; x < PW; x++) if (colCount[x] >= colMin) { x0 = x; break; }
    for (let x = PW - 1; x >= 0; x--) if (colCount[x] >= colMin) { x1 = x; break; }
    if (y0 < 0 || x0 < 0) return null;
    if ((y1 - y0) < PH * MIN_FLOOR_SPAN || (x1 - x0) < PW * MIN_FLOOR_SPAN) return null;
    const extents = (ya, yb) => {
      const lefts = [], rights = [];
      for (let y = ya; y <= yb; y++) {
        if (rowCount[y] < rowMin) continue;
        const row = y * PW; let lx = -1, rx = -1, run = 0;
        for (let x = x0; x <= x1; x++) { if (whiteMask[row + x]) { if (++run >= 3) { lx = x - 2; break; } } else run = 0; }
        run = 0;
        for (let x = x1; x >= x0; x--) { if (whiteMask[row + x]) { if (++run >= 3) { rx = x + 2; break; } } else run = 0; }
        if (lx >= 0 && rx > lx) { lefts.push(lx); rights.push(rx); }
      }
      if (lefts.length < 2) return null;
      lefts.sort((a, b) => a - b); rights.sort((a, b) => a - b);
      return [lefts[Math.floor(lefts.length / 2)], rights[Math.floor(rights.length / 2)] + 1];
    };
    const band = Math.max(3, Math.round((y1 - y0) * 0.12));
    const top = extents(y0, y0 + band), bot = extents(y1 - band, y1);
    let tl = x0, tr = x1 + 1, bl = x0, br = x1 + 1;
    if (top && top[1] - top[0] >= PW * 0.2) { tl = top[0]; tr = top[1]; }
    if (bot && bot[1] - bot[0] >= PW * 0.2) { bl = bot[0]; br = bot[1]; }
    return { x0, y0, x1: x1 + 1, y1: y1 + 1, tl, tr, bl, br };
  }

  /** 자동 감지 바닥의 좌/우 윤곽선 (행마다 첫/마지막 흰색 런) */
  _floorOutline(f) {
    const { PW, whiteMask } = this;
    const left = [], right = [];
    const ys = Math.max(0, Math.floor(f.y0)), ye = Math.min(this.PH - 1, Math.ceil(f.y1) - 1);
    const xs = Math.max(0, Math.floor(f.x0)), xe = Math.min(PW - 1, Math.ceil(f.x1) - 1);
    const step = Math.max(2, Math.floor((ye - ys) / 24));
    for (let y = ys; y <= ye; y += step) {
      const row = y * PW;
      let lx = -1, run = 0;
      for (let x = xs; x <= xe; x++) {
        if (whiteMask[row + x]) { if (++run >= 3) { lx = x - 2; break; } } else run = 0;
      }
      if (lx < 0) continue;
      let rx = -1; run = 0;
      for (let x = xe; x >= xs; x--) {
        if (whiteMask[row + x]) { if (++run >= 3) { rx = x + 2; break; } } else run = 0;
      }
      if (rx < 0) continue;
      left.push([lx, y]); right.push([rx, y]);
    }
    return left.concat(right.reverse());
  }

  /** 4-연결 컴포넌트 라벨링 (mask를 소비: 방문한 픽셀은 2로 표시). mask 는 PW×PH (기본) 또는 읽은 영역 W×H */
  /**
   * 마스크(1)를 4-연결 덩어리로 (지나간 픽셀은 2). extra (퍽만):
   *  depth — 안쪽 거리 배열(_dropThin 의 챔퍼 3-4): 덩어리마다 가장 깊은 값 c.depth (퍽 크기 원이 들어가는지)
   *  scan  — 행별 x 범위(영역을 조금 줄인 것): 그 밖 픽셀이 있으면 c.edge (영역 테두리에 걸친 덩어리)
   *  dark  — 어두운 속 표시(darkMask): 덩어리 픽셀 중 표시된 픽셀의 비율 c.darkFrac
   *  cut   — 가는 줄로 지운 픽셀 표시(cutMask): 그 픽셀에 4-이웃으로 닿은 덩어리 픽셀 수 c.ct (지운 샤프트에 이어진 끝 토막)
   *  hole  — 구멍 메우기로 칠한 픽셀 표시(holeMask): 덩어리 안의 그 픽셀 수 c.hf (로고 구멍이 있는 퍽)
   */
  _components(mask, bounds, minArea, PW = this.PW, PH = this.PH, extra = null) {
    const { stack } = this;
    const depth = extra?.depth || null, scan = extra?.scan || null, dark = extra?.dark || null, cut = extra?.cut || null, hole = extra?.hole || null;
    const comps = [];
    const bx0 = Math.max(0, Math.floor(bounds.x0)), bx1 = Math.min(PW - 1, Math.ceil(bounds.x1));
    const by0 = Math.max(0, Math.floor(bounds.y0)), by1 = Math.min(PH - 1, Math.ceil(bounds.y1));
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const start = y * PW + x;
        if (mask[start] !== 1) continue;
        let sp = 0;
        stack[sp++] = start;
        mask[start] = 2;
        const c = { area: 0, sx: 0, sy: 0, sxx: 0, syy: 0, sxy: 0, minx: x, maxx: x, miny: y, maxy: y, bxsum: 0, bxn: 0, seed: start, depth: 0, edge: false, dsx: 0, dsy: 0, dn: 0, dk: 0, ct: 0, hf: 0 };
        while (sp > 0) {
          const i = stack[--sp];
          const px = i % PW, py = (i - px) / PW;
          c.area++; c.sx += px; c.sy += py; c.sxx += px * px; c.syy += py * py; c.sxy += px * py;
          // 가장 깊은 곳(안쪽 거리가 가장 큰 픽셀들)의 가운데 = 덩어리 안에 들어가는 가장 큰 원의 가운데 (퍽에 샤프트 토막이 붙어도 퍽 가운데)
          if (depth !== null) { const dv = depth[i]; if (dv > c.depth) { c.depth = dv; c.dsx = px; c.dsy = py; c.dn = 1; } else if (dv === c.depth && dv > 0) { c.dsx += px; c.dsy += py; c.dn++; } }
          if (scan !== null && !c.edge) { const a = scan[py * 2]; if (a < 0 || px < a || px > scan[py * 2 + 1]) c.edge = true; }
          if (dark !== null && dark[i]) c.dk++;
          if (cut !== null && ((px > 0 && cut[i - 1]) || (px < PW - 1 && cut[i + 1]) || (py > 0 && cut[i - PW]) || (py < PH - 1 && cut[i + PW]))) c.ct++;
          if (hole !== null && hole[i]) c.hf++;
          if (px < c.minx) c.minx = px; if (px > c.maxx) c.maxx = px;
          if (py < c.miny) c.miny = py;
          if (py > c.maxy) { c.maxy = py; c.bxsum = px; c.bxn = 1; } else if (py === c.maxy) { c.bxsum += px; c.bxn++; }
          if (px > 0 && mask[i - 1] === 1) { mask[i - 1] = 2; stack[sp++] = i - 1; }
          if (px < PW - 1 && mask[i + 1] === 1) { mask[i + 1] = 2; stack[sp++] = i + 1; }
          if (py > 0 && mask[i - PW] === 1) { mask[i - PW] = 2; stack[sp++] = i - PW; }
          if (py < PH - 1 && mask[i + PW] === 1) { mask[i + PW] = 2; stack[sp++] = i + PW; }
        }
        if (dark !== null) c.darkFrac = c.dk / c.area;
        if (c.area >= minArea) comps.push(c);
      }
    }
    return comps;
  }

  /**
   * 그림자 거르기용 바닥 밝기: 영역(W×H 영상 d, 행마다 x 범위 scan)을 LUMA_GX × LUMA_GY 칸으로 나눠 칸마다 밝기의 75% 분위수
   * (= 바닥: 퍽·발·스틱·그림자는 칸의 일부만 덮는다). 물체가 칸 대부분을 덮어 전체 바닥의 60% 보다 어두우면 그 60% 로
   * (너그럽게: 진짜 물체를 그림자로 지우지 않게). 두 칸 걸러 한 픽셀씩 본다.
   * 반환: { global (영역 전체), val (칸별), cx (열 -> 칸), cy (행 -> 칸 줄), GX } | null (표본이 너무 적음)
   */
  _floorLuma(d, W, H, scan, y0, y1) {
    const GX = LUMA_GX, GY = LUMA_GY, NB = 64, cells = GX * GY;
    if (!this._lh) { this._lh = new Uint16Array(cells * NB); this._lg = new Uint32Array(NB); this._lc = new Uint32Array(cells); this._lv = new Float32Array(cells); }
    const hist = this._lh, gh = this._lg, cnt = this._lc, val = this._lv;
    hist.fill(0); gh.fill(0); cnt.fill(0);
    if (!this._lcx || this._lcx.length < W) this._lcx = new Uint8Array(W);
    if (!this._lcy || this._lcy.length < H) this._lcy = new Uint8Array(H);
    const cx = this._lcx, cy = this._lcy;
    for (let x = 0; x < W; x++) cx[x] = Math.min(GX - 1, Math.floor((x * GX) / W));
    for (let y = 0; y < H; y++) cy[y] = Math.min(GY - 1, Math.floor((y * GY) / H));
    let n = 0;
    for (let y = y0; y <= y1; y += 2) {
      const xa = scan[y * 2];
      if (xa < 0) continue;
      const xb = Math.min(W - 1, scan[y * 2 + 1]), row = cy[y] * GX;
      for (let x = xa; x <= xb; x += 2) {
        const p = (y * W + x) * 4, bin = (77 * d[p] + 150 * d[p + 1] + 29 * d[p + 2]) >> 10, c = row + cx[x];
        hist[c * NB + bin]++; cnt[c]++; gh[bin]++; n++;
      }
    }
    if (n < 60) return null;
    const q75 = (h, off, total) => { const want = total * 0.75; let s = 0; for (let v = 0; v < NB; v++) { s += h[off + v]; if (s >= want) return v * 4 + 2; } return 254; };
    const global = q75(gh, 0, n);
    for (let c = 0; c < cells; c++) val[c] = cnt[c] >= 12 ? Math.max(q75(hist, c * NB, cnt[c]), global * 0.6) : global;
    return { global, val, cx, cy, GX };
  }

  /**
   * 퍽 마스크에서 가늘고 긴 줄 지우기 (THIN_RHO·THIN_LONG): 퍽 색(검정) 스틱 샤프트, 스틱·날의 그림자.
   * 열림 연산(깎기 -> 다시 넓히기, 반지름 ρ = 퍽 반지름 × THIN_RHO)으로 깎이는 '가는 부분'을 덩어리로 묶어, 퍽 지름 × THIN_LONG 보다 긴 것만 지운다.
   * 퍽은 ρ 보다 두꺼워 남고, 퍽에 닿은 샤프트·그림자 줄은 가는 부분으로 떨어져 나가 지워진다. 가려진 퍽 조각처럼 짧은 것은 남긴다.
   * 읽은 영역(W×H) 단위. bb: 퍽 마스크 테두리, R: 영역 한가운데 퍽 반지름 (원근: 줄마다 바닥 넓이 배율로 맞춘다).
   * bridge: { mask, bb } — 그 마스크에서 2 인 픽셀(고른 블레이드가 아닌 테이프 색 점)도 줄의 일부로 본다 (점에 끊긴 샤프트 토막을 한 줄로).
   * 지우는 것은 퍽 마스크뿐. 반환: 지운 픽셀 수
   */
  _dropThin(W, H, bb, R, mapping, roi, bridge = null) {
    const mask = this.puckMask, A = this.dtA, B = this.dtB, BIG = 0xffff, br = bridge ? bridge.mask : null;
    let bx0 = bb.x0, by0 = bb.y0, bx1 = bb.x1, by1 = bb.y1;
    if (bridge) { bx0 = Math.min(bx0, bridge.bb.x0); by0 = Math.min(by0, bridge.bb.y0); bx1 = Math.max(bx1, bridge.bb.x1); by1 = Math.max(by1, bridge.bb.y1); }
    const x0 = Math.max(0, bx0 - 1), x1 = Math.min(W - 1, bx1 + 1), y0 = Math.max(0, by0 - 1), y1 = Math.min(H - 1, by1 + 1);
    const rs = this._rowScales(mapping, roi, x0, x1, y0, y1);
    // 0) 고리 모양 퍽의 구멍(밝은 로고·반사)을 메워 두께를 퍽 그대로 잰다 (고리째 가는 줄로 지우지 않게)
    this.holesFilled = this._fillHoles(W, x0, y0, x1, y1, R, rs, br);
    // 1) 안쪽 거리: 퍽 색(+ 잇는 점) 픽셀에서 가장 가까운 바닥까지 (챔퍼 3-4: 3 = 1px)
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * W + x0; x <= x1; x++, i++) A[i] = mask[i] || (br !== null && br[i] === 2) ? BIG : 0;
    chamfer(A, W, x0, y0, x1, y1, 0);
    // 2) 깎기(안쪽 거리 > ρ) 한 곳에서 다시 ρ 만큼 넓히기 = 두꺼운 부분 (B: 깎고 남은 곳까지의 거리)
    const tk = this.thinK || 1;
    for (let y = y0; y <= y1; y++) { const t = 3 * THIN_RHO * tk * R * rs[y]; for (let x = x0, i = y * W + x0; x <= x1; x++, i++) B[i] = A[i] > t ? 0 : BIG; }
    chamfer(B, W, x0, y0, x1, y1, BIG);
    // 3) 가는 부분 = 퍽 색인데 두꺼운 부분에서 ρ(+1px: 거리 근사로 퍽 가장자리가 빠지지 않게) 안에 들지 않는 곳 (B 에 1.
    //    A 의 안쪽 거리는 그대로 두어 퍽 후보 고를 때 두께로 쓴다)
    let thin = 0;
    for (let y = y0; y <= y1; y++) {
      const t = 3 * THIN_RHO * tk * R * rs[y] + 3;
      for (let x = x0, i = y * W + x0; x <= x1; x++, i++) { const v = (mask[i] || (br !== null && br[i] === 2)) && B[i] > t ? 1 : 0; B[i] = v; thin += v; }
    }
    if (!thin) return 0;
    // 4) 가는 부분을 8-연결 덩어리로 묶어, 길이(테두리 대각선)가 그 자리 퍽 지름 × THIN_LONG 이상이면 지운다.
    //    8-연결: 비스듬한 1~2px 줄(블레이드·샤프트 테두리)은 계단처럼 대각선으로만 이어져, 4-연결로 묶으면 짧은 토막들로 끊겨 하나도 지워지지 않고
    //    퍽 옆에 남아 퍽에 붙었다 (2026-11-30 녹화: 스틱을 지정하지 않아 파랑 블레이드 테두리가 퍽 색)
    const stack = this.stack, list = this.list;
    let removed = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * W + x0; x <= x1; x++, i++) {
      if (B[i] !== 1) continue;
      let sp = 0, n = 0, minx = x, maxx = x, miny = y, maxy = y, sy = 0;
      stack[sp++] = i; B[i] = 2;
      while (sp > 0) {
        const j = stack[--sp], jx = j % W, jy = (j - jx) / W;
        list[n++] = j; sy += jy;
        if (jx < minx) minx = jx; if (jx > maxx) maxx = jx; if (jy < miny) miny = jy; if (jy > maxy) maxy = jy;
        const l = jx > x0, r = jx < x1, u = jy > y0, d = jy < y1;
        if (l && B[j - 1] === 1) { B[j - 1] = 2; stack[sp++] = j - 1; }
        if (r && B[j + 1] === 1) { B[j + 1] = 2; stack[sp++] = j + 1; }
        if (u && B[j - W] === 1) { B[j - W] = 2; stack[sp++] = j - W; }
        if (d && B[j + W] === 1) { B[j + W] = 2; stack[sp++] = j + W; }
        if (u && l && B[j - W - 1] === 1) { B[j - W - 1] = 2; stack[sp++] = j - W - 1; }
        if (u && r && B[j - W + 1] === 1) { B[j - W + 1] = 2; stack[sp++] = j - W + 1; }
        if (d && l && B[j + W - 1] === 1) { B[j + W - 1] = 2; stack[sp++] = j + W - 1; }
        if (d && r && B[j + W + 1] === 1) { B[j + W + 1] = 2; stack[sp++] = j + W + 1; }
      }
      if (Math.hypot(maxx - minx + 1, maxy - miny + 1) >= THIN_LONG * 2 * R * rs[Math.round(sy / n)]) {
        for (let k = 0; k < n; k++) { mask[list[k]] = 0; this.cutMask[list[k]] = 1; }
        removed += n;
      }
    }
    return removed;
  }

  /**
   * 퍽 마스크의 작은 구멍 메우기 (테두리 x0..x1 × y0..y1 안, 읽은 px). 벽 = 퍽 색 + 테이프 색(br 2: 잇는 점, br 3: 고른 블레이드).
   * 테두리에서 시작해 벽을 넘지 않고 닿는 빈 곳은 바깥이고, 닿지 못한 빈 곳이 구멍이다. 구멍마다
   *  - 그 자리 퍽 넓이의 HOLE_MAX 배 이하이고, 가늘고 길지 않으며 (테두리 짧은 변이 긴 변의 HOLE_ROUND 배 이상)
   *  - 둘레의 절반 이상이 퍽 색이면 (샤프트 테이프 점·블레이드로 둘러싸인 바닥은 아님)
   * 퍽 마스크에 칠한다 (벽인 블레이드 픽셀은 칠하지 않는다). 반환: 메운 픽셀 수.
   * 블레이드도 벽: 2026-12-04 녹화 — 로고 퍽이 블레이드에 붙으면 블레이드가 고리를 끊어 로고 구멍이 블레이드를 타고 바깥과 이어져
   * 메워지지 않았고, 고리만 남은 퍽이 가는 줄로 지워져 퍽 대신 샤프트 아래 끝을 퍽으로 잡았다
   */
  _fillHoles(W, x0, y0, x1, y1, R, rs, br) {
    const mask = this.puckMask, L = this.dtB, stack = this.stack, list = this.list;
    // L: 0 벽, 1 빈 곳, 2 바깥, 3 지금 재는 구멍
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * W + x0; x <= x1; x++, i++) L[i] = mask[i] || (br !== null && br[i] >= 2) ? 0 : 1;
    let sp = 0;
    const out = (k) => { if (L[k] === 1) { L[k] = 2; stack[sp++] = k; } };
    for (let x = x0; x <= x1; x++) { out(y0 * W + x); out(y1 * W + x); }
    for (let y = y0 + 1; y < y1; y++) { out(y * W + x0); out(y * W + x1); }
    while (sp > 0) {
      const j = stack[--sp], jx = j % W, jy = (j - jx) / W;
      if (jx > x0) out(j - 1); if (jx < x1) out(j + 1); if (jy > y0) out(j - W); if (jy < y1) out(j + W);
    }
    let filled = 0, onP = 0, onB = 0;
    // 테두리 픽셀은 모두 바깥이나 벽이라 구멍 픽셀의 이웃은 늘 테두리 안
    const hole = (k) => { const v = L[k]; if (v === 1) { L[k] = 3; stack[sp++] = k; } else if (v === 0) { if (mask[k]) onP++; else onB++; } };
    for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1, i = y * W + x; x < x1; x++, i++) {
      if (L[i] !== 1) continue;
      let n = 0, minx = x, maxx = x, miny = y, maxy = y;
      onP = 0; onB = 0; sp = 0; stack[sp++] = i; L[i] = 3;
      while (sp > 0) {
        const j = stack[--sp], jx = j % W, jy = (j - jx) / W;
        list[n++] = j;
        if (jx < minx) minx = jx; if (jx > maxx) maxx = jx; if (jy < miny) miny = jy; if (jy > maxy) maxy = jy;
        hole(j - 1); hole(j + 1); hole(j - W); hole(j + W);
      }
      // 가늘고 긴 틈(샤프트와 그 그림자가 나란히 달리다 둘러싼 틈)은 메우지 않는다: 메우면 두 줄이 두꺼운 띠가 되어 남는다.
      // 한두 픽셀 구멍(로고 글자·반사·잡음)은 메운다 — 녹화에서 퍽 고리를 끊는 대부분이 이것
      const pa = Math.PI * (R * rs[y]) ** 2, bw = maxx - minx + 1, bh = maxy - miny + 1;
      if (n <= HOLE_MAX * pa && Math.min(bw, bh) >= HOLE_ROUND * Math.max(bw, bh) && onP >= onB) {
        for (let k = 0; k < n; k++) { mask[list[k]] = 1; this.holeMask[list[k]] = 1; }
        filled += n;
      }
    }
    return filled;
  }

  /**
   * 줄마다 원근 배율 (읽은 영역 줄 y0..y1, 열 x0..x1 의 가운데 자리): 그 자리 바닥 넓이 배율 / 영역 한가운데 넓이 배율의 제곱근
   * (= 퍽 반지름 배율: 먼 쪽은 작게, 가까운 쪽은 크게). 사상을 모르면 1
   */
  _rowScales(mapping, roi, x0, x1, y0, y1) {
    if (!this._rsc || this._rsc.length < roi.H) this._rsc = new Float32Array(roi.H);
    const s = this._rsc;
    const jac = (u, v) => {
      const e = 0.03, a = mapping.toPx(u - e, v), b = mapping.toPx(u + e, v), c = mapping.toPx(u, v - e), d = mapping.toPx(u, v + e);
      return Math.abs((b[0] - a[0]) * (d[1] - c[1]) - (d[0] - c[0]) * (b[1] - a[1])) / (4 * e * e);
    };
    const j0 = mapping ? jac(0.5, 0.5) : 0;
    const X = roi.x0 + ((x0 + x1) / 2 + 0.5) / roi.sx - 0.5;
    for (let y = y0; y <= y1; y++) {
      let k = 1;
      if (j0 > 0) {
        const [u, v] = mapping.toUV(X, roi.y0 + (y + 0.5) / roi.sy - 0.5), j = jac(u, v);
        if (Number.isFinite(j) && j > 0) k = Math.sqrt(j / j0);
      }
      s[y] = Math.min(2.5, Math.max(0.4, k));
    }
    return s;
  }

  /**
   * 스틱 마스크에서 고른 덩어리(블레이드 테이프)를 3 으로 표시한다. _components 가 지나간 픽셀은 2: 고른 덩어리(합친 조각들의 시작 픽셀 seeds)에서
   * 이어진 픽셀만 3, 나머지(샤프트·바닥에 점처럼 섞인 테이프 색)는 2 그대로. bb: 칠해진 테두리
   */
  _markBlob(mask, comp, bb, W) {
    if (bb.x1 < 0 || !comp) return;
    const stack = this.stack;
    let sp = 0;
    for (const s of comp.seeds || [comp.seed]) if (s >= 0 && mask[s] === 2) { mask[s] = 3; stack[sp++] = s; }
    while (sp > 0) {
      const j = stack[--sp], jx = j % W, jy = (j - jx) / W;
      if (jx > bb.x0 && mask[j - 1] === 2) { mask[j - 1] = 3; stack[sp++] = j - 1; }
      if (jx < bb.x1 && mask[j + 1] === 2) { mask[j + 1] = 3; stack[sp++] = j + 1; }
      if (jy > bb.y0 && mask[j - W] === 2) { mask[j - W] = 3; stack[sp++] = j - W; }
      if (jy < bb.y1 && mask[j + W] === 2) { mask[j + W] = 3; stack[sp++] = j + W; }
    }
  }

  /**
   * 두 색에 다 맞는 픽셀(bothMask) 중 테이프나 퍽인 곳만 남기고 센다: 고른 스틱 덩어리(블레이드 테이프)의 테두리 안이거나, 퍽 색으로 남은 자리(퍽, 퍽만 한 덩어리).
   * 가는 줄로 지운 자루와 그림자, 고른 테이프 밖에 점처럼 묻은 테이프 색은 빼고 지운다 (스틱은 테이프만 읽으니 그곳은 겹침이 아니다).
   * 테두리로 보는 까닭: 퍽 색에 더 가까워 퍽 쪽으로 나뉜 테이프 픽셀도 겹침으로 세려고 (스틱 마스크에는 없다)
   */
  _keepTapeBoth(W, sbb, bb) {
    const st = this.stickMask, bm = this.bothMask, cut = this.cutMask, pk = this.puckMask;
    let tx0 = W, ty0 = -1, tx1 = -1, ty1 = -1;
    if (sbb.x1 >= 0) for (let y = sbb.y0; y <= sbb.y1; y++) for (let x = sbb.x0, i = y * W + x; x <= sbb.x1; x++, i++) {
      if (st[i] === 1) { if (x < tx0) tx0 = x; if (x > tx1) tx1 = x; if (ty0 < 0) ty0 = y; ty1 = y; }
    }
    let n = 0;
    for (let y = bb.y0; y <= bb.y1; y++) for (let x = bb.x0, i = y * W + x; x <= bb.x1; x++, i++) {
      if (!bm[i]) continue;
      if (!cut[i] && (pk[i] || (x >= tx0 && x <= tx1 && y >= ty0 && y <= ty1))) n++; else bm[i] = 0;
    }
    return n;
  }

  /** 스틱 마스크에 표시한 덩어리(3)만 남긴다 (1). 나머지 테이프 색은 0 — 블레이드를 못 찾았으면 모두 0 */
  _finishBlob(mask, bb, W) {
    if (bb.x1 < 0) return;
    for (let y = bb.y0; y <= bb.y1; y++) for (let x = bb.x0, i = y * W + x; x <= bb.x1; x++, i++) mask[i] = mask[i] === 3 ? 1 : 0;
  }

  /**
   * 같은 색 큰 물체에 붙은 퍽 떼어 내기: 예측 자리(px,py) 둘레에서 '퍽 크기 원은 퍽 색으로 꽉 차고, 바로 바깥 고리는 대부분 비어 있는' 곳을 찾는다.
   * 스케이트·신발 안쪽은 고리까지 꽉 차서, 덩어리 가장자리는 원이 반쯤 비어서 걸러진다. 같은 점수면 예측 자리에 가까운 쪽.
   * 좌표·면적·반환값은 퍽 마스크(읽은 영역 W×H) 단위.
   * 반환: 퍽 후보 {cx, cy, area, minx..maxy, score, split:true} | null
   */
  _splitFromBlob(px, py, area, PW = this.PW, PH = this.PH, flat = 1) {
    const { puckMask } = this;
    const rP = Math.max(1.5, Math.sqrt(area / Math.PI));
    // 납작하게 보이는 퍽(flat = 세로/가로)은 같은 넓이의 타원으로: 가로 반지름 rP/√flat, 세로 rP·√flat
    const k = flat < FLAT_USE ? Math.sqrt(Math.max(FLAT_MIN, flat)) : 1, ax = 1 / k, ay = k;
    const rIn = rP * 0.85, r1 = rP * 1.35, r2 = rP * 1.9, R2 = Math.ceil(r2 * ax);
    const disc = [], ring = [];
    for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) {
      const q = (dx / ax) ** 2 + (dy / ay) ** 2;
      if (q <= rIn * rIn) disc.push(dy * PW + dx); else if (q >= r1 * r1 && q <= r2 * r2) ring.push(dy * PW + dx);
    }
    if (disc.length < 3 || ring.length < 6) return null;
    const S = Math.max(3, Math.round(rP * 2)); // 탐색 반경: 퍽 지름만큼
    const x0 = Math.max(R2, Math.round(px - S)), x1 = Math.min(PW - 1 - R2, Math.round(px + S));
    const y0 = Math.max(R2, Math.round(py - S)), y1 = Math.min(PH - 1 - R2, Math.round(py + S));
    let best = null;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dd = Math.hypot(x - px, y - py);
      if (dd > S) continue;
      const i = y * PW + x;
      let inD = 0; for (const o of disc) if (puckMask[i + o]) inD++;
      const dc = inD / disc.length;
      if (dc < 0.7) continue;
      let inR = 0; for (const o of ring) if (puckMask[i + o]) inR++;
      const rc = inR / ring.length;
      if (rc > 0.55) continue;
      const score = dc - rc - 0.15 * dd / S;
      if (score >= 0.4 && (!best || score > best.score)) best = { x, y, score };
    }
    if (!best) return null;
    // 고른 자리 둘레(퍽 반지름 1.1배) 안의 퍽 색 픽셀로 중심·크기를 다시 잰다
    const rr = rP * 1.1, RR = Math.ceil(rr * ax);
    let n = 0, sx = 0, sy = 0, minx = PW, maxx = 0, miny = PH, maxy = 0;
    for (let y = Math.max(0, best.y - RR); y <= Math.min(PH - 1, best.y + RR); y++) for (let x = Math.max(0, best.x - RR); x <= Math.min(PW - 1, best.x + RR); x++) {
      if (((x - best.x) / ax) ** 2 + ((y - best.y) / ay) ** 2 > rr * rr || !puckMask[y * PW + x]) continue;
      n++; sx += x; sy += y;
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
    }
    if (!n) return null;
    // sx·sy 는 liftComp 가 처리 좌표로 바꾸는 합 (cx·cy 는 그 결과로 다시 잡는다)
    return { cx: sx / n, cy: sy / n, sx, sy, area: n, minx, maxx, miny, maxy, score: best.score * 0.6, split: true };
  }

  /**
   * 보정 '터치로 지정': 누른 자리 근처에서 주변 바닥과 색이 다른 물체를 찾아 그 색·크기를 잰다.
   *  - 손가락이 조금 빗나가도(작은 퍽) 가장 가까운 물체로 붙는다
   *  - 색은 바닥과 섞인 가장자리 대신 물체 한가운데(배경과 가장 다른 쪽) 픽셀의 평균
   *  - 크기는 추적할 때와 같은 색 판정으로 잰 면적
   * 반환: { r,g,b, area, cx,cy, snapped:true, tol, dist, bg } — 근처에 물체가 없으면 누른 자리 색 그대로 { r,g,b, area, snapped:false }
   */
  sampleObject(px, py, tol) {
    if (!this.frame) return null;
    const { PW, PH } = this;
    const cx = Math.round(Math.min(PW - 1, Math.max(0, px)));
    const cy = Math.round(Math.min(PH - 1, Math.max(0, py)));
    const snapped = this._pickBlob(cx, cy);
    if (snapped) return snapped;
    return { ...this._sampleAt(cx, cy, tol), snapped: false };
  }

  /** 누른 자리 근처(손가락 오차 반경)에서 배경과 색이 다른 가장 가까운 덩어리. 없으면 null */
  _pickBlob(cx, cy) {
    const { PW, PH } = this; const d = this.frame.data;
    const R = Math.max(5, Math.round(Math.min(PW, PH) * 0.05)); // 손가락 오차: 이 안에 닿는 물체로 붙는다
    const W = R * 3;                                             // 물체 전체를 담는 창 (반폭)
    // 배경: 누른 자리 둘레 고리의 중앙값 (스틱·발이 고리 일부를 덮어도 바닥색)
    const ra = (R * 2.4) ** 2, rb = (R * 3.4) ** 2, RB = Math.ceil(R * 3.4);
    const ring = [];
    for (let y = Math.max(0, cy - RB); y <= Math.min(PH - 1, cy + RB); y++) for (let x = Math.max(0, cx - RB); x <= Math.min(PW - 1, cx + RB); x++) {
      const q = (x - cx) ** 2 + (y - cy) ** 2;
      if (q >= ra && q <= rb) ring.push((y * PW + x) * 4);
    }
    if (ring.length < 12) return null;
    const bg = medianColor(d, ring);
    const th = Math.max(36, Math.min(90, 2.8 * distQuantile(d, ring, bg, 0.5)));
    const x0 = Math.max(0, cx - W), x1 = Math.min(PW - 1, cx + W), y0 = Math.max(0, cy - W), y1 = Math.min(PH - 1, cy + W);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const mask = new Uint8Array(w * h);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const p = (y * PW + x) * 4;
      if (Math.hypot(d[p] - bg.r, d[p + 1] - bg.g, d[p + 2] - bg.b) > th) mask[(y - y0) * w + (x - x0)] = 1;
    }
    const blobs = mergeBlobs(labelBlobs(mask, w, h), 1);
    // 누른 자리에서 가장 가까운 덩어리 (거의 같은 거리면 큰 쪽)
    let best = null, bestD = Infinity;
    for (const b of blobs) {
      let dm = Infinity;
      for (const j of b.px) { const lx = j % w, ly = (j - lx) / w; const q = (lx + x0 - cx) ** 2 + (ly + y0 - cy) ** 2; if (q < dm) dm = q; }
      dm = Math.sqrt(dm);
      if (dm > R) continue;
      if (dm < bestD - 1.5 || (Math.abs(dm - bestD) <= 1.5 && b.px.length > best.px.length)) { best = b; bestD = dm; }
    }
    if (!best || best.px.length < 2) return null;
    const toP = (j) => { const lx = j % w, ly = (j - lx) / w; return ((ly + y0) * PW + lx + x0) * 4; };
    // 누른 물체에 다른 색 물체가 닿아 있으면(퍽에 붙은 스틱 날) 떼어 내고 누른 쪽만 잰다
    const sep = separateTouching(d, best.px, w, h, toP, cx - x0, cy - y0, bg);
    if (sep) best = sep.blob;
    const col = coreColor(d, best.px, toP, bg);
    const dist = Math.hypot(col.r - bg.r, col.g - bg.g, col.b - bg.b);
    const tolS = Math.round(Math.min(120, Math.max(45, dist * 0.5)));
    // 크기: 추적과 같은 색 판정으로 덩어리에서 흘려 채운 면적. 같은 색 큰 물체(신발 등)에 붙어 새면 덩어리 면적으로
    const m = makeMatcher(col, tolS);
    const seeds = best.px.map((j) => toP(j) / 4).filter((i) => matchPixel(m, d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
    const blobArea = best.px.length;
    const clipped = best.minx === 0 || best.miny === 0 || best.maxx === w - 1 || best.maxy === h - 1; // 창보다 큰 물체 (스틱 블레이드)
    const guard = sep ? { self: colorKey(col), other: colorKey(sep.other) } : null; // 떼어 낸 물체 쪽으로는 흘러가지 않게
    let area = seeds.length ? this._floodArea(seeds, m, 4000, guard) : 0;
    if (!(area > 0) || (!clipped && area > blobArea * 4)) area = blobArea;
    const need = innerNeed(d, best.px, toP, col, bg); // 자동 맞춤(autotune)의 아래쪽 기준
    return { r: col.r, g: col.g, b: col.b, area, cx: best.sx / blobArea + x0, cy: best.sy / blobArea + y0, snapped: true, tol: tolS, dist, bg, separated: !!sep, need };
  }

  /** seeds(픽셀 번호)에서 시작해 색 판정 m 에 맞는 이웃으로 흘려 채운 면적 (cap 까지). guard: {self, other} 이면 other 색에 더 가까운 픽셀은 건너뜀 */
  _floodArea(seeds, m, cap, guard = null) {
    const { PW, PH } = this; const d = this.frame.data;
    const visited = new Uint8Array(PW * PH), stack = this.stack;
    let sp = 0, area = 0;
    for (const s of seeds) if (!visited[s]) { visited[s] = 1; stack[sp++] = s; }
    while (sp > 0 && area < cap) {
      const i = stack[--sp], p = i * 4;
      if (!matchPixel(m, d[p], d[p + 1], d[p + 2])) continue;
      if (guard && colorDist2(d[p], d[p + 1], d[p + 2], guard.other) < colorDist2(d[p], d[p + 1], d[p + 2], guard.self)) continue;
      area++;
      const x = i % PW, y = (i - x) / PW;
      if (x > 0 && !visited[i - 1]) { visited[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < PW - 1 && !visited[i + 1]) { visited[i + 1] = 1; stack[sp++] = i + 1; }
      if (y > 0 && !visited[i - PW]) { visited[i - PW] = 1; stack[sp++] = i - PW; }
      if (y < PH - 1 && !visited[i + PW]) { visited[i + PW] = 1; stack[sp++] = i + PW; }
    }
    return area;
  }

  /** 예전 방식: 누른 자리 5×5 평균색 + 같은 색으로 흘려 채운 면적 (근처에 뚜렷한 물체가 없을 때) */
  _sampleAt(cx, cy, tol) {
    const { PW, PH } = this;
    const d = this.frame.data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = cy - 2; y <= cy + 2; y++) {
      if (y < 0 || y >= PH) continue;
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (x < 0 || x >= PW) continue;
        const p = (y * PW + x) * 4;
        r += d[p]; g += d[p + 1]; b += d[p + 2]; n++;
      }
    }
    r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
    // 같은 색 영역을 flood fill로 측정 (임시 마스크)
    const tol2 = tol * tol;
    const visited = new Uint8Array(PW * PH);
    const stack = this.stack;
    let sp = 0, area = 0;
    const start = cy * PW + cx;
    stack[sp++] = start; visited[start] = 1;
    const match = (i) => {
      const p = i * 4;
      const dr = d[p] - r, dg = d[p + 1] - g, db = d[p + 2] - b;
      return dr * dr + dg * dg + db * db <= tol2;
    };
    while (sp > 0 && area < 4000) {
      const i = stack[--sp];
      if (!match(i)) continue;
      area++;
      const x = i % PW, y = (i - x) / PW;
      if (x > 0 && !visited[i - 1]) { visited[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < PW - 1 && !visited[i + 1]) { visited[i + 1] = 1; stack[sp++] = i + 1; }
      if (y > 0 && !visited[i - PW]) { visited[i - PW] = 1; stack[sp++] = i - PW; }
      if (y < PH - 1 && !visited[i + PW]) { visited[i + PW] = 1; stack[sp++] = i + PW; }
    }
    return { r, g, b, area };
  }

  /**
   * 게임 영역(바닥)이 정해지면 그 가운데를 기억한다: 퍽 등록·핸즈프리 시작 원이 영역 한가운데에 오게.
   * mapping: 바닥 사상 (없으면 화면 가운데). 카메라는 process() 가, 마우스 테스트 모드는 main 이 부른다
   */
  useArea(mapping, hint = null) {
    const c = mapping ? mapping.toPx(0.5, 0.5) : null;
    this.areaCenter = c && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? c : null;
    // 영역 한가운데 줄의 바닥 폭(px): 원근 때문에 위·아래 변이 아니라 가운데에서 잰다 (퍽 크기 추정용)
    let w = 0;
    if (this.areaCenter) {
      const a = mapping.toPx(0.4, 0.5), b = mapping.toPx(0.6, 0.5);
      w = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2;
    }
    this.areaWidthPx = Number.isFinite(w) && w > 0 ? w : 0;
    this.puckHint = hint; // { area: 등록된 퍽 면적(px, 0 = 미등록), widthM: 영역 실제 폭(m) }
  }

  /**
   * 퍽이 영역 한가운데에서 보일 반지름(처리 px) 추정.
   * 등록된 퍽이 있으면 그 면적으로, 없으면 영역 폭 × (퍽 지름 7.6cm / 영역 실제 폭) — 실제 폭을 모르면 영역 폭의 3%.
   * 세운 영상은 바닥이 가로로 50~90cm 만 보인다: 폭을 1.5m 로 어림하면 원이 퍽보다 작아져 진짜 퍽이 '너무 큼'이 되었다 (2026-12-26).
   * 1.2m 앞의 퍽(영상 폭의 8%)으로 본다. 설정에서 실제 폭을 적어 두었으면 그 값으로
   */
  expectedPuckR() {
    const h = this.puckHint;
    if (h && h.area > 0) return Math.sqrt(h.area / Math.PI);
    if (this.tall && !(h?.widthM > 0 && h.widthM !== DEFAULT_WIDTH_M)) return this.PW * 0.04;
    const w = this.areaWidthPx || this.PW * 0.96;
    const frac = h && h.widthM > 0 ? PUCK_DIAMETER_M / h.widthM : 0.03;
    return (w * frac) / 2;
  }

  /**
   * 가운데 원 (퍽 등록·핸즈프리 시작): 게임 영역의 한가운데(원근 기준 바닥 가운데). 원이 화면 밖으로 나가지 않게 안쪽으로.
   * 크기는 퍽 지름의 약 2배 (지정한 영역 기준 — 화면이 아니라 퍽에 맞춰 작게). 너무 작으면 놓기 어렵고, 예전 크기(짧은 변의 9.5%)보다는 크지 않게.
   * scale: 인식할 때는 그린 원보다 조금 넓게 본다 (원 가장자리에 걸쳐도 됨) — 자리는 같고 반지름만
   */
  calibCircle(scale = 1, target = 'puck') {
    const { PW, PH } = this, m = Math.min(PW, PH);
    // 스틱 블레이드 테이프는 퍽보다 훨씬 길어서 예전 크기 그대로
    const r0 = target === 'stick' ? m * 0.095 : Math.min(m * 0.095, Math.max(5, m * 0.03, CIRCLE_PUCK_RATIO * this.expectedPuckR()));
    const [cx, cy] = this.areaCenter || [PW / 2, PH / 2];
    const x = Math.min(PW - r0, Math.max(r0, cx)), y = Math.min(PH - r0, Math.max(r0, cy));
    return { x, y, r: r0 * scale };
  }

  /** (x, y) 둘레 고리(r1~r2)의 바닥색. 퍽·스틱처럼 튀는 색은 두 번째 평균에서 뺀다 (진짜 퍽을 덮는 색) */
  ringColor(x, y, r1, r2) {
    const { PW, PH } = this;
    const a = r1 * r1, b = r2 * r2;
    const x0 = Math.max(0, Math.floor(x - r2)), x1 = Math.min(PW - 1, Math.ceil(x + r2));
    const y0 = Math.max(0, Math.floor(y - r2)), y1 = Math.min(PH - 1, Math.ceil(y + r2));
    // 게임 중에는 매 프레임 불리므로 화면 전체를 새로 그리지 않고 이번에 읽은 영역에서 (영역 안 고리가 너무 적을 때만 화면 전체)
    const collect = (fromRoi) => {
      const px = [], d = fromRoi ? this.roi.data : this.frame.data;
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const q = (xx - x) ** 2 + (yy - y) ** 2;
        if (q < a || q > b) continue;
        const i = fromRoi ? this._roiIndex(xx, yy) : yy * PW + xx;
        if (i < 0) continue;
        const p = i * 4; px.push(d[p], d[p + 1], d[p + 2]);
      }
      return px;
    };
    let px = this.roi ? collect(true) : [];
    if (px.length < 12 * 3 && this.frame) px = collect(false); // 영역 안 고리 픽셀이 12개 미만
    if (px.length < 9) return null;
    const mean = (keep) => { let r = 0, g = 0, bl = 0, n = 0; for (let i = 0; i < px.length; i += 3) if (keep(i)) { r += px[i]; g += px[i + 1]; bl += px[i + 2]; n++; } return n ? { r: r / n, g: g / n, b: bl / n, n } : null; };
    const m1 = mean(() => true);
    const m2 = mean((i) => (px[i] - m1.r) ** 2 + (px[i + 1] - m1.g) ** 2 + (px[i + 2] - m1.b) ** 2 < 60 * 60);
    const m = m2 && m2.n >= 6 ? m2 : m1;
    return { r: Math.round(m.r), g: Math.round(m.g), b: Math.round(m.b) };
  }

  /**
   * 가운데 원 안에서 주변 배경(고리 영역)과 색이 다른 픽셀 덩어리를 찾는다. whole: 붙은 다른 색을 떼지 않고 통째로 (상표에 색이 여럿인 퍽, main.js wholePuck)
   * 반환: { status: 'none'|'too_big'|'ok', r,g,b, area, cx, cy, bg:{r,g,b}, dist }
   */
  autoCalibSample(target = 'puck', { wide = false, floor = null, whole = false } = {}) {
    if (!this.frame) return { status: 'none' };
    const { PW, PH } = this; const d = this.frame.data;
    const F = this.fitsFloor(floor) ? floor : null; // 비었을 때의 바닥: 그대로인 픽셀은 물건이 아니다
    const c = this.calibCircle(1.3, target); // 그린 원보다 조금 넓게 (원에 걸친 퍽도 인식)
    // 배경 고리는 예전(큰) 원 크기 바깥에서 잰다: 원보다 큰 물체가 고리까지 덮어 '너무 큼'을 놓치지 않게
    const ringR = Math.min(PW, PH) * 0.19;
    if (wide) c.r = Math.max(c.r, ringR); // 원보다 큰 물체를 온전히: 가까운 카메라의 퍽인지 다시 볼 때 (main.js bigPuck)
    const r2 = c.r * c.r, ring0 = (ringR * 1.1) ** 2, ring1 = (ringR * 1.5) ** 2;
    const x0 = Math.max(0, Math.floor(c.x - ringR * 1.5)), x1 = Math.min(PW - 1, Math.ceil(c.x + ringR * 1.5));
    const y0 = Math.max(0, Math.floor(c.y - ringR * 1.5)), y1 = Math.min(PH - 1, Math.ceil(c.y + ringR * 1.5));
    // 배경색: 고리의 '중앙값' (평균이면 고리에 걸친 다리·스틱·영역 밖 벽 색이 섞여 바닥색이 틀어지고, 그러면 바닥까지 물체로 보여 인식이 안 된다).
    // 게임 영역(바닥) 안쪽 고리만 쓴다. 영역이 작아 고리가 거의 밖이면 원 바로 바깥의 영역 안쪽까지, 그래도 모자라면 고리 전체
    const inArea = [], outArea = [], nearIn = [], near0 = (c.r * 1.1) ** 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - c.x, dy = y - c.y, q = dx * dx + dy * dy;
      if (q < near0 || q > ring1) continue;
      const inside = this._inArea(x, y), p = (y * PW + x) * 4;
      if (q < ring0) { if (inside) nearIn.push(p); continue; }
      (inside ? inArea : outArea).push(p);
    }
    const ring = inArea.length >= 40 ? inArea : inArea.length + nearIn.length >= 40 ? inArea.concat(nearIn) : inArea.concat(outArea);
    if (!ring.length) return { status: 'none' };
    const bgc = medianColor(d, ring);
    // 임계값: 바닥 질감(고리 픽셀이 중앙값에서 떨어진 거리의 중앙값)에 비례. 다리 등 섞인 물체에는 흔들리지 않는다
    const th = Math.max(42, Math.min(90, 2.8 * distQuantile(d, ring, bgc, 0.5)));
    const TH2 = th * th;
    // 원 둘레 색이 적어 둔 바닥의 둘레 색과 다르면 숙인 사람의 옷이 덮은 것이다: 그동안은 바닥을 고쳐 적지 않는다 (옷 색이 바닥으로 적혀, 물러난 뒤 줄눈이 물건으로 보였다)
    const spot = `${c.x | 0},${c.y | 0}`; if (F && F.spot !== spot) { F.spot = spot; F.bg = medianColor(F.d, ring); }
    const calm = F && (bgc.r - F.bg.r) ** 2 + (bgc.g - F.bg.g) ** 2 + (bgc.b - F.bg.b) ** 2 < 40 * 40;
    // 원 안: 배경과 충분히 다른 픽셀을 후보 마스크로
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const mask = new Uint8Array(w * h);
    let inside = 0, cand = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - c.x, dy = y - c.y;
      if (dx * dx + dy * dy > r2) continue;
      inside++;
      const p = (y * PW + x) * 4;
      const er = d[p] - bgc.r, eg = d[p + 1] - bgc.g, eb = d[p + 2] - bgc.b;
      if (er * er + eg * eg + eb * eb < TH2) { if (calm) calmFloor(F, d, p); continue; }
      if (F) { F.calm[p >> 2] = 0; if (sameAsFloor(F.d, d, p)) continue; }
      mask[(y - y0) * w + (x - x0)] = 1; cand++;
    }
    const bgOut = { r: bgc.r, g: bgc.g, b: bgc.b };
    // 아주 작게 보이는 퍽(멀리 둔 카메라·작은 공)도 받도록 최소 크기는 원 넓이의 0.4% (240px 해상도에서 5~6px)
    const minObj = Math.max(5, Math.round(inside * 0.004));
    if (cand < minObj) return { status: 'none', bg: bgOut, th };
    if (cand > inside * 0.85) return { status: 'too_big', bg: bgOut, th };
    // 후보 픽셀을 연결 성분으로 묶고(바닥 무늬·점은 작은 조각으로 흩어짐), 반사광 등으로 갈라진 조각(간격 2px 이하)은 병합해
    // 가장 큰 덩어리를 물체로 본다
    const blobs = mergeBlobs(labelBlobs(mask, w, h), 2);
    blobs.sort((a, b) => b.px.length - a.px.length);
    let best = blobs[0];
    if (!best || best.px.length < minObj) return { status: 'none', bg: bgOut, th, scattered: true };
    const toP = (j) => { const lx = j % w, ly = (j - lx) / w; return ((ly + y0) * PW + lx + x0) * 4; };
    // 원 한가운데 물체에 다른 색 물체가 닿아 있으면(퍽에 붙은 스틱 날) 떼어 내고 가운데 쪽만 잰다.
    // 기준 자리: 원 한가운데가 물체 위면 거기, 아니면(퍽을 원 가장자리에 둠) 덩어리 중심
    const lcx = c.x - x0, lcy = c.y - y0;
    const onCenter = best.px.some((j) => { const lx = j % w; return Math.hypot(lx - lcx, (j - lx) / w - lcy) <= 1.5; });
    const sep = whole ? null : separateTouching(d, best.px, w, h, toP, onCenter ? lcx : best.sx / best.px.length, onCenter ? lcy : best.sy / best.px.length, bgc);
    if (sep) best = sep.blob;
    if (best.px.length < minObj) return { status: 'none', bg: bgOut, th };
    const n = best.px.length;
    // 밀집도: 균일한 원판이면 위치 표준편차 ≈ 0.5*sqrt(area/π)·√2 (2차원)
    const mx = best.sx / n, my = best.sy / n;
    const spread = Math.sqrt(Math.max(0, best.sxx / n - mx * mx) + Math.max(0, best.syy / n - my * my));
    const expected = Math.SQRT2 * 0.5 * Math.sqrt(n / Math.PI);
    if (spread > expected * 2.2) return { status: 'none', bg: bgOut, th, scattered: true };
    // 물체 색: 바닥과 섞인 가장자리를 빼고 한가운데(배경과 가장 다른 쪽) 픽셀의 평균 — 작은 퍽일수록 가장자리 비중이 커서 색이 바닥 쪽으로 틀어진다
    const model = coreColor(d, best.px, toP, bgc);
    const dist = Math.hypot(model.r - bgc.r, model.g - bgc.g, model.b - bgc.b);
    const need = innerNeed(d, best.px, toP, model, bgc); // 자동 맞춤(autotune)의 아래쪽 기준
    return { status: 'ok', r: model.r, g: model.g, b: model.b, area: n, cx: mx + x0, cy: my + y0, bg: bgOut, dist, th, pieces: blobs.length, separated: !!sep, need };
  }

  /** 저절로 등록할 때: 원 안 물체 전체의 모양과 그 줄의 게임 영역 폭 (src/reg-shape.js). sample: autoCalibSample 결과 */
  regShape(sample, floor = null, trim = false) {
    if (!this.frame || sample?.status !== 'ok') return null;
    const y = Math.min(this.PH - 1, Math.max(0, Math.round(sample.cy))), s = this.scan;
    const areaW = s && s[y * 2] >= 0 ? s[y * 2 + 1] - s[y * 2] : this.areaWidthPx || this.PW;
    // 경계는 바닥색과 물체색의 가운데: 하는 사람의 그림자까지 이어 붙이지 않게
    return { shape: wholeShape(this.frame, { x: sample.cx, y: sample.cy, area: sample.area }, sample.bg, Math.max(sample.th, (sample.dist || 0) * 0.5), Math.min(this.PW, this.PH) * 0.35, this.fitsFloor(floor) ? floor.d : null, trim), areaW,
      near: this.tall ? this.PW * TALL_PUCK_MAX : 0 };
  }

  /**
   * 등록 원이 비었을 때의 바닥 모습 (2026-12-26). 나무결, 타일 줄눈, 전등 반사, 매트 이음새도 바닥색과 달라 '무언가 있다'고 보았다:
   * 바닥 사진 40장의 빈 자리 넷 중 하나에서 등록이 시작되지 않았다. 이 모습 그대로인 픽셀은 물건이 아니다. 카메라가 움직이면 맞지 않아 없는 것과 같다
   */
  floorPhoto() { return this.frame ? { d: new Uint8ClampedArray(this.frame.data), calm: new Uint8Array(this.PW * this.PH), w: this.PW, h: this.PH } : null; }
  fitsFloor(f) { return !!f && f.w === this.PW && f.h === this.PH; }

  /** 세운 영상인가 (휴대폰, 아이패드를 세로로) */
  get tall() { return this.srcH > this.srcW; }

  // ---------------- 자동 맞춤(autotune)이 쓰는 측정 ----------------

  /**
   * 게임 영역 안 모든 픽셀이 model 색에서 얼마나 먼지 (matchDistance, 처리 해상도 화면 전체 기준).
   * exclude: [{x,y,r}] 빼고 볼 자리 (등록한 물체와 그 그림자). other: {model, tol} 다른 물체(퍽↔스틱) — 두 색이 충분히 다르면
   * 추적할 때처럼 다른 쪽 허용 오차 안이면서 다른 쪽 색에 더 가까운 픽셀은 이 색으로 잡히지 않으므로 뺀다.
   * at: { x, y, area } 물체 자리를 주면 그 물체 픽셀들의 거리도 self 로 (작은 것부터. 뺄 자리 안이어도 잰다)
   * 반환: { D (영역 밖·뺀 자리 = Infinity), w, h, n (영역 픽셀 수), luma (영역 평균 밝기 0~255), scan (행별 영역 범위), self } — 화면·영역이 없으면 null
   */
  distanceMap(model, { exclude = [], other = null, at = null } = {}) {
    const { PW, PH } = this, f = this.frame;
    // 인식 해상도를 막 바꿨으면 영역 행 범위가 비어 있다 -> 마지막 영역을 새 해상도로
    const s = this.scan || (this._quadN ? quadScanlines(this._quadN.map(([u, v]) => [u * PW, v * PH]), PH) : null);
    if (!f || !s || f.width !== PW || f.height !== PH) return null;
    const d = f.data;
    const m = makeMatcher(model, 100), key = colorKey(model);
    const om = other?.model ? makeMatcher(other.model, other.tol) : null;
    const oKey = om ? colorKey(other.model) : null;
    const exclusive = !!oKey && Math.sqrt(colorDist2(other.model.r, other.model.g, other.model.b, key)) >= SEPARATE_MIN;
    // 그림자: 추적할 때처럼 그 자리 바닥 대비 문턱보다 밝으면 이 색으로 잡히지 않는다 (그림자 때문에 허용 오차를 좁히지 않게)
    const fl = this._floorLuma(d, PW, PH, s, 0, PH - 1);
    const cut = fl ? shadowCut(model, m, fl.global) : 0;
    const D = new Float32Array(PW * PH).fill(Infinity), core = at ? new Uint8Array(PW * PH) : null, self = [];
    if (at) for (const i of this._disc(at, 0.9)) core[i] = 1;
    let n = 0, lum = 0;
    for (let y = 0; y < PH; y++) {
      const xa = s[y * 2], xb = s[y * 2 + 1];
      if (xa < 0) continue;
      for (let x = Math.max(0, xa); x <= Math.min(PW - 1, xb); x++) {
        const i = y * PW + x, p = i * 4, r = d[p], g = d[p + 1], b = d[p + 2];
        const Y = 0.299 * r + 0.587 * g + 0.114 * b;
        n++; lum += Y;
        const out = exclude.some((e) => (x - e.x) ** 2 + (y - e.y) ** 2 <= e.r * e.r), inner = core !== null && core[i] === 1;
        if (out && !inner) continue;
        const off = (exclusive && matchPixel(om, r, g, b) && colorDist2(r, g, b, oKey) < colorDist2(r, g, b, key)) || (cut && Y / fl.val[fl.cy[y] * fl.GX + fl.cx[x]] > cut);
        const v = off ? Infinity : matchDistance(m, r, g, b);
        if (inner) self.push(v);
        if (!out) D[i] = v;
      }
    }
    return { D, w: PW, h: PH, n, luma: n ? lum / n : 0, scan: s, self: core ? Float32Array.from(self).sort() : null };
  }

  /** 물체 자리의 원 안 픽셀 번호. at: { x, y, area } 처리 px, k: 넓이로 셈한 반지름의 배수 */
  _disc({ x, y, area }, k) {
    const { PW, PH } = this, r = k * Math.sqrt(Math.max(1, area) / Math.PI), out = [];
    for (let yy = Math.max(0, Math.ceil(y - r)); yy <= Math.min(PH - 1, Math.floor(y + r)); yy++) for (let xx = Math.max(0, Math.ceil(x - r)); xx <= Math.min(PW - 1, Math.floor(x + r)); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= r * r) out.push(yy * PW + xx);
    return out;
  }
  /** 물체 한가운데(넓이의 절반)의 색. 등록 색(coreColor)은 바닥과 가장 다른 곳이라 윗면이 아니라 어두운 옆면일 때가 있다 */
  middleColor(at) {
    const px = this.frame ? this._disc(at, 0.7) : [];
    return px.length ? medianColor(this.frame.data, px.map((i) => i * 4)) : null;
  }
  /** 물체를 이루는 색 셋까지, 넓은 것부터 (검은 퍽의 흰 상표와 글자: 등록 색은 이들을 섞은 회색이 되기도 한다) */
  partColors(at) {
    const d = this.frame?.data, px = d ? this._disc(at, 0.9).map((i) => i * 4) : [];
    if (px.length < 8) return [];
    const far = (p, c) => (d[p] - c.r) ** 2 + (d[p + 1] - c.g) ** 2 + (d[p + 2] - c.b) ** 2, at3 = (p) => ({ r: d[p], g: d[p + 1], b: d[p + 2] });
    const next = (cs) => { let b = px[0], bq = -1; for (const p of px) { const q = Math.min(...cs.map((k) => far(p, k))); if (q > bq) { bq = q; b = p; } } return at3(b); };
    let cs = [next([medianColor(d, px)])]; cs.push(next(cs)); cs.push(next(cs));
    let sets = [];
    for (let k = 0; k < 6; k++) {
      sets = cs.map(() => []);
      for (const p of px) { let b = 0; for (let i = 1; i < cs.length; i++) if (far(p, cs[i]) < far(p, cs[b])) b = i; sets[b].push(p); }
      cs = cs.map((k0, i) => (sets[i].length ? medianColor(d, sets[i]) : k0));
    }
    return cs.map((k, i) => ({ k, n: sets[i].length })).filter((q) => q.n >= px.length * 0.2).sort((a, b) => b.n - a.n).map((q) => q.k);
  }
  /**
   * 이 퍽 설정으로 방금 읽은 영역을 실제 인식 과정에 한 번 넣어 본다 (등록 직후, autotune.tuneColor). 추적 상태는 건드리지 않는다.
   * 반환: 등록한 자리에서 퍽을 온전히 찾으면 그 점수(0~1), 못 찾으면 0, 읽어 둔 영역이 없으면(해상도를 막 바꿈) null
   */
  readBack(model, tol, { x, y }) {
    const { roi, _quadN: q } = this;
    if (!roi || !q || !(model.area > 0)) return null;
    const v = new Vision(this.PW), R = Math.sqrt(model.area / Math.PI);
    if (this.srcW) v.setSourceSize(this.srcW, this.srcH);
    v.seedPuck(x, y, model.area);
    const p = v.processRoi(roi, { floorMode: 'manual', manualQuad: q, puckModel: model, puckTol: tol, stickModel: null }).puck;
    return p && !p.doubtful && p.area >= model.area * 0.4 && Math.hypot(p.x - x, p.y - y) < 0.6 * R ? Math.min(1, p.score) : 0;
  }

  /**
   * 추적 중인 퍽 한가운데(처리 좌표 x,y, 반지름 r) 픽셀들의 색 거리를 hist(Uint32Array(257): 0~255, 256 = 허용 오차로 못 잡는 색)에 더한다.
   * 이번 프레임에 읽은 영역(ROI)에서 읽는다 (화면 전체를 새로 그리지 않게). 반환: 더한 픽셀 수
   */
  sampleCore(model, x, y, r, hist) {
    const ro = this.roi;
    if (!ro || !(r > 0)) return 0;
    const m = makeMatcher(model, 100), d = ro.data;
    const cx = (x + 0.5 - ro.x0) * ro.sx, cy = (y + 0.5 - ro.y0) * ro.sy, rx = r * ro.sx, ry = r * ro.sy;
    const hx0 = Math.max(0, Math.floor(cx - rx)), hx1 = Math.min(ro.W - 1, Math.ceil(cx + rx));
    const hy0 = Math.max(0, Math.floor(cy - ry)), hy1 = Math.min(ro.H - 1, Math.ceil(cy + ry));
    let k = 0;
    for (let hy = hy0; hy <= hy1; hy++) for (let hx = hx0; hx <= hx1; hx++) {
      if (((hx + 0.5 - cx) / rx) ** 2 + ((hy + 0.5 - cy) / ry) ** 2 > 1) continue;
      const p = (hy * ro.W + hx) * 4, v = matchDistance(m, d[p], d[p + 1], d[p + 2]);
      hist[Number.isFinite(v) ? Math.min(255, Math.round(v)) : 256]++; k++;
    }
    return k;
  }

  /**
   * 영상 자글거림(카메라 잡음): 영역 안 24×24 격자 점의 밝기가 앞 영상과 얼마나 다른지의 평균 (움직인 자리 = 25 이상 차이는 뺀다).
   * 어두운 곳에서 60fps 로 찍으면 노출이 짧아 이 값이 커진다. state: 부르는 쪽이 들고 있는 {} (앞 영상 값을 담아 둠).
   * 처음이거나 영역 크기가 바뀌었거나 화면 절반 넘게 움직였으면 null. 앞 영상과 똑같으면(카메라가 같은 영상을 다시 보냄 —
   * 진짜 카메라 잡음은 0 이 될 수 없다) 세지 않고 null
   */
  noiseProbe(state) {
    const ro = this.roi;
    if (!ro) return null;
    const N = 24, d = ro.data, vals = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const hx = Math.floor(((i + 0.5) / N) * ro.W), hy = Math.floor(((j + 0.5) / N) * ro.H), p = (hy * ro.W + hx) * 4;
      vals[j * N + i] = (77 * d[p] + 150 * d[p + 1] + 29 * d[p + 2]) >> 8;
    }
    const prev = state.prev, same = !!prev && state.W === ro.W && state.H === ro.H;
    state.prev = vals; state.W = ro.W; state.H = ro.H;
    if (!same) return null;
    let sum = 0, n = 0;
    for (let k = 0; k < vals.length; k++) { const dd = Math.abs(vals[k] - prev[k]); if (dd < 25) { sum += dd; n++; } }
    if (!sum) return null;
    return n >= vals.length * 0.5 ? sum / n : null;
  }

  /** 처리 좌표 (x,y) 가 게임 영역(바닥 사다리꼴) 안인지. 영역을 아직 모르면 true */
  _inArea(x, y) {
    const s = this.scan;
    if (!s || y < 0 || y >= this.PH) return true;
    const xa = s[y * 2];
    return xa >= 0 && x >= xa && x <= s[y * 2 + 1];
  }

  /**
   * 스틱이 퍽을 가린 동안: 추적 게이트를 블레이드로 추정한 퍽 자리에 붙들어 둔다.
   * 가림이 풀리면 그 근처에서 바로 다시 잡고, 그사이 '놓침'이 쌓여 게이트가 사라지지 않게
   */
  holdPuckAt(px, py) {
    const l = this.lastPuck;
    if (!l) return;
    l.x = px; l.y = py; l.vx = 0; l.vy = 0; l.missed = Math.min(l.missed, 6);
    l.held = (l.held || 0) + 1; // G2F: 블레이드 자리로 이어 붙인 프레임 수. missed 는 6 에 묶이므로 이것으로 G2S 가 끝없이 걸리지 않게 한다 (2026-12-14 집 녹화)
  }

  /** 보정 터치 위치를 추적 시작점으로 사용 (같은 색의 다른 물체에 처음부터 붙는 것을 방지) */
  seedPuck(px, py, area) {
    this.lastPuck = { x: px, y: py, area: Math.max(3, area), vx: 0, vy: 0, missed: 0 };
    this.h3Seed = { x: px, y: py, on: true, near: true }; this.h3Hist = []; this.h3Moving = false; this.h2Map = []; this.h2Lost = 0;
    this.trail = []; this.obst = []; this.decoys = []; this.n1N = 0; this.n1Dr = 0; this.edgeWatch = []; this.still = null; this.alt = null; // 다시 맞춤: 지난 자리 기억은 버린다
    this.s2Seed = { x: px, y: py }; // S2: 시작 자리는 바탕을 모르는 곳으로
  }

  /** 색이 바닥(흰색)과 구분되는지 */
  isFloorLike(model, settings) {
    const mx = Math.max(model.r, model.g, model.b), mn = Math.min(model.r, model.g, model.b);
    return mx >= settings.whiteV - 15 && (mx - mn) <= settings.whiteC + 10;
  }

  /** 처리 좌표 픽셀 (x,y) 에 이번 프레임 퍽(1)·스틱(2)으로 잡힌 자리인지 (읽은 영역 밖이면 0). 마스크는 읽은 해상도라 가운데 점으로 본다 */
  _maskAt(x, y, withStick) {
    const i = this._roiIndex(x, y);
    if (i < 0) return 0;
    return this.puckMask[i] ? 1 : withStick && this.stickMask[i] ? 2 : 0;
  }

  _buildDebug(stickModel) {
    const { PW, PH } = this;
    if (!this.debugImage || this.debugImage.width !== PW || this.debugImage.height !== PH) {
      this.debugImage = new ImageData(PW, PH);
    }
    const o = this.debugImage.data, white = this._whiteValid ? this.whiteMask : null;
    for (let y = 0, i = 0, p = 0; y < PH; y++) for (let x = 0; x < PW; x++, i++, p += 4) {
      let r = 0, g = 0, b = 0, a = 0;
      if (white && white[i]) { r = 40; g = 90; b = 160; a = 120; }
      const m = this.roi ? this._maskAt(x, y, !!stickModel) : 0;
      if (m === 1) { r = 255; g = 60; b = 60; a = 230; }
      else if (m === 2) { r = 60; g = 255; b = 90; a = 230; }
      o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = a;
    }
  }

  /**
   * 설정 창 '인식 미리보기': out(PW×PH ImageData)에 화면 전체를 흐리게 깔고 퍽(빨강)·스틱(초록)으로 잡힌 자리를 칠한다.
   * 화면 전체가 없으면(마우스 모드 등) false
   */
  paintMaskPreview(out, withStick) {
    const f = this.frame;
    const { PW, PH } = this;
    if (!f || f.width !== PW || f.height !== PH || out.width !== PW || out.height !== PH) return false;
    const s = f.data, o = out.data;
    for (let y = 0, p = 0; y < PH; y++) for (let x = 0; x < PW; x++, p += 4) {
      const m = this.roi ? this._maskAt(x, y, withStick) : 0;
      if (m === 1) { o[p] = 232; o[p + 1] = 38; o[p + 2] = 38; }
      else if (m === 2) { o[p] = 24; o[p + 1] = 196; o[p + 2] = 72; }
      else { o[p] = 140 + s[p] * 0.42; o[p + 1] = 140 + s[p + 1] * 0.42; o[p + 2] = 140 + s[p + 2] * 0.42; } // 바탕은 흐리게
      o[p + 3] = 255;
    }
    return true;
  }

  /**
   * 인식 칠하기 (테스트와 문제 확인용. 2026-12-09 부터 시작 준비 화면에는 그리지 않는다: 너무 복잡해 보인다는 운영자 요청): out(PW×PH ImageData)에
   * 퍽(빨강)과 등록한 스틱 테이프(초록)로 잡힌 자리, 두 색에 다 맞는 자리(노랑: 퍽과 테이프 색이 겹침), 퍽 색이지만 가는 줄이라 퍽으로 보지 않은 자리(회색: 스틱 자루, 그림자, 바닥 선)를 칠하고
   * 나머지는 투명. 카메라 영상은 그 아래에 그대로 보인다. 영역을 아직 안 읽었으면 false
   */
  paintSetupOverlay(out, withStick) {
    const { PW, PH } = this;
    if (!this.roi || out.width !== PW || out.height !== PH) return false;
    const o = out.data, pk = this.puckMask, st = this.stickMask, cut = this.cutMask, bm = this.bothMask;
    for (let y = 0, p = 0; y < PH; y++) for (let x = 0; x < PW; x++, p += 4) {
      const i = this._roiIndex(x, y); // 마스크는 읽은 해상도라 처리 픽셀 가운데 점으로 본다 (_maskAt 과 같게)
      if (i >= 0 && withStick && bm[i]) { o[p] = 255; o[p + 1] = 199; o[p + 2] = 44; o[p + 3] = 220; } // 두 색에 다 맞음 (빨강 + 초록 = 노랑)
      else if (i >= 0 && pk[i]) { o[p] = 232; o[p + 1] = 38; o[p + 2] = 38; o[p + 3] = 190; }
      // 가는 줄로 지운 자루와 그림자는 회색(무시)이 먼저: 테이프 색과 겹쳐도 스틱으로 칠하지 않는다 (스틱은 테이프만)
      else if (i >= 0 && cut[i]) { o[p] = 120; o[p + 1] = 124; o[p + 2] = 134; o[p + 3] = 170; }
      else if (i >= 0 && withStick && st[i]) { o[p] = 24; o[p + 1] = 196; o[p + 2] = 72; o[p + 3] = 190; }
      else o[p + 3] = 0;
    }
    return true;
  }
}

/**
 * 3-4 챔퍼 거리 (앞뒤로 두 번 훑기, 3 = 1px). A: 0 = 거리 0인 곳(그대로 둠), 나머지는 큰 값에서 시작.
 * 테두리 [x0..x1]×[y0..y1] 바깥 이웃은 out 으로 본다 (0 = 바닥, 0xffff = 없음)
 */
/**
 * 영역 기록 -> 인식이 쓰는 영역: 읽은 배율(sx·sy)과 budget 을 붙인다.
 * rec: { x0, y0, x1, y1 (처리 px 의 자른 자리), W, H (읽은 px), data (RGBA) }
 * budget: 픽셀 수만 따진 배율 (해상도·카메라 원본과 무관한 영역 크기 몫) — 인식 해상도를 바꾸면 배율이 어떻게 될지 어림할 때 (autotune)
 */
export function makeRoi(PW, PH, { x0, y0, x1, y1, W, H, data }) {
  const rw = x1 - x0, rh = y1 - y0;
  return { x0, y0, x1, y1, W, H, sx: W / rw, sy: H / rh, data, budget: Math.sqrt((PW * PH) / (rw * rh)) };
}

function chamfer(A, W, x0, y0, x1, y1, out) {
  for (let y = y0; y <= y1; y++) {
    const top = y > y0;
    for (let x = x0, i = y * W + x0; x <= x1; x++, i++) {
      let v = A[i];
      if (!v) continue;
      const l = x > x0 ? A[i - 1] : out, u = top ? A[i - W] : out;
      const ul = top && x > x0 ? A[i - W - 1] : out, ur = top && x < x1 ? A[i - W + 1] : out;
      if (l + 3 < v) v = l + 3; if (u + 3 < v) v = u + 3; if (ul + 4 < v) v = ul + 4; if (ur + 4 < v) v = ur + 4;
      A[i] = v;
    }
  }
  for (let y = y1; y >= y0; y--) {
    const bot = y < y1;
    for (let x = x1, i = y * W + x1; x >= x0; x--, i--) {
      let v = A[i];
      if (!v) continue;
      const r = x < x1 ? A[i + 1] : out, dn = bot ? A[i + W] : out;
      const dr = bot && x < x1 ? A[i + W + 1] : out, dl = bot && x > x0 ? A[i + W - 1] : out;
      if (r + 3 < v) v = r + 3; if (dn + 3 < v) v = dn + 3; if (dr + 4 < v) v = dr + 4; if (dl + 4 < v) v = dl + 4;
      A[i] = v;
    }
  }
}

/**
 * 그림자 문턱 (그 자리 바닥 밝기 대비 비율): 이보다 밝은 픽셀은 이 물체 색에 맞아도 그림자(어두워진 바닥)로 보고 칠하지 않는다.
 * 무채색(검정·회색) 물체만 — 색 있는 퍽·테이프는 색도로 비교해 무채색 그림자가 이미 걸러진다.
 * 물체 비율 rp = 물체 밝기 / 지금 바닥 밝기 (아주 검은 물체도 영상에선 16 아래로 잘 안 내려감), 문턱 = rp 에서 바닥 쪽으로 SHADOW_STEP.
 * 0 = 거르지 않음 (색 있는 물체, 바닥이 어둡거나 물체와 밝기가 가까움)
 */
/**
 * 등록한 스틱(블레이드 테이프) 넓이를 믿을 수 없는가: 물체에 붙지 못하고 누른 자리 색만 잰 등록(바닥과의 색 차이를 모름)인데
 * 등록한 퍽 넓이의 절반도 안 된다 (예: 넓이 4). 이때는 다시 지정하면 더 정확하다고 알려 준다
 */
export function stickSizeUnknown(sm, pm) {
  return !!sm && !(sm.bgDist > 0) && pm?.area > 0 && !(sm.area >= pm.area * 0.5);
}

/** 스틱 덩어리 크기 기준으로 쓸 블레이드 테이프 넓이 (처리 px). 믿을 수 없는 등록이면 퍽 넓이 × STICK_GUESS, 스틱이 없으면 0 */
export function stickArea(sm, pm) {
  if (!sm) return 0;
  return stickSizeUnknown(sm, pm) ? Math.max(sm.area || 0, pm.area * STICK_GUESS) : sm.area;
}

export function shadowCut(model, matcher, floorY) {
  if (!model || !matcher || matcher.chroma) return 0;
  const Yp = Math.max(16, 0.299 * model.r + 0.587 * model.g + 0.114 * model.b);
  if (!(floorY >= SHADOW_MIN_FLOOR) || floorY < Yp * SHADOW_MIN_RATIO) return 0;
  const rp = Yp / floorY;
  return rp + SHADOW_STEP * (1 - rp);
}

/** 어두운 속 문턱 (바닥 대비 비율): 물체 비율 rp 에서 바닥 쪽으로 DARK_STEP. 그림자 문턱(shadowCut)이 있을 때만 쓴다 */
export function darkCut(model, floorY) {
  const Yp = Math.max(16, 0.299 * model.r + 0.587 * model.g + 0.114 * model.b);
  const rp = Math.min(1, Yp / floorY);
  return rp + DARK_STEP * (1 - rp);
}

/**
 * 색 매처 생성. 채도가 높은 색(주황·파랑 테이프 등)은 조명 밝기에 따라 RGB가 크게 변하므로
 * 정규화 색도(r/(r+g+b), g/(r+g+b))로 비교해 허용 폭을 넓힌다. 어두운 색(검정 퍽)은 RGB 거리 사용.
 */
export function makeMatcher(model, tol) {
  const { r, g, b } = model;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const sat = mx > 0 ? (mx - mn) / mx : 0;
  // 색도 비교는 진짜 색 있는 물체만 (채널 차이 CHROMA_MIN 이상). 검정 퍽이 카메라 색 때문에 살짝 초록·파랑을 띠면
  // (2026-11-30 녹화: rgb(41,65,54), 채도 0.37 · 차이 24) 색도로만 비교해 밝기를 보지 않아, 베이지 매트 가장자리·밝은 회색까지 '퍽 색'이 됐다
  // model.rgb: 바닥과 색상이 같아(파란 매트의 푸르게 비친 검은 퍽) 밝기까지 봐야 갈리는 퍽 (autotune.tuneColor 가 등록할 때 정한다, 2026-12-27)
  if (!model.rgb && sat > 0.35 && mx > 60 && mx - mn >= CHROMA_MIN) {
    const sum = r + g + b;
    const tolC = tol * 0.6;
    return {
      chroma: true,
      nr: (r / sum) * 255, ng: (g / sum) * 255,
      tol2: tolC * tolC,
      minV: Math.max(35, mx * 0.3),
      minChroma: Math.max(12, (mx - mn) * 0.4),
    };
  }
  return { chroma: false, r, g, b, tol2: tol * tol };
}

export function matchPixel(m, r, g, b) {
  if (!m.chroma) {
    const dr = r - m.r, dg = g - m.g, db = b - m.b;
    return dr * dr + dg * dg + db * db <= m.tol2;
  }
  const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
  const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
  if (mx < m.minV || (mx - mn) < m.minChroma) return false;
  const sum = r + g + b;
  const dr = (r / sum) * 255 - m.nr, dg = (g / sum) * 255 - m.ng;
  return dr * dr + dg * dg <= m.tol2;
}

/**
 * matchPixel 과 같은 판정의 '거리' (허용 오차 단위): 허용 오차가 이 값 이상이면 이 픽셀이 그 색으로 잡힌다.
 * 채도 높은 색(색도 비교)은 색도 거리 / 0.6 (makeMatcher 의 tolC = tol × 0.6), 밝기·채도 문턱에 걸리면 Infinity (허용 오차로는 못 잡음)
 */
export function matchDistance(m, r, g, b) {
  if (!m.chroma) return Math.sqrt((r - m.r) ** 2 + (g - m.g) ** 2 + (b - m.b) ** 2);
  const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
  const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
  if (mx < m.minV || (mx - mn) < m.minChroma) return Infinity;
  const sum = r + g + b;
  return Math.hypot((r / sum) * 255 - m.nr, (g / sum) * 255 - m.ng) / 0.6;
}

/**
 * 등록한 물체가 '다 잡히려면' 필요한 허용 오차 (자동 맞춤의 아래쪽 기준).
 * 몸통(물체 픽셀의 75%)과 한가운데(배경에서 가장 먼 쪽, coreColor 와 같은 기준)의 95% 가 잡히는 값 중 큰 쪽.
 * 바닥과 섞인 가장자리 끝까지 맞추려 하면 허용 오차가 바닥 쪽으로 너무 넓어지므로 몸통은 75% 까지만
 */
export function innerNeed(d, px, toP, model, bg) {
  const m = makeMatcher(model, 100);
  const n = px.length;
  if (!n) return 0;
  const all = new Float32Array(n), toBg = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const p = toP(px[k]);
    all[k] = matchDistance(m, d[p], d[p + 1], d[p + 2]);
    toBg[k] = bg ? Math.hypot(d[p] - bg.r, d[p + 1] - bg.g, d[p + 2] - bg.b) : 0;
  }
  const body = quantileOf(all, 0.75);
  let core = body;
  if (bg && n >= 4) {
    const cut = Float32Array.from(toBg).sort()[Math.min(n - 1, Math.floor(n * 0.9))] * 0.7;
    const sel = [];
    for (let k = 0; k < n; k++) if (toBg[k] >= cut) sel.push(all[k]);
    if (sel.length) core = quantileOf(Float32Array.from(sel), 0.95);
  }
  const v = Math.max(body, core);
  return Number.isFinite(v) ? Math.round(v) : 200;
}

/** 값 배열의 분위수 (q: 0~1). Infinity 도 크기 순서대로 센다 */
export function quantileOf(values, q) {
  if (!values.length) return 0;
  const s = Float32Array.from(values).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * q)))];
}

/**
 * 색 거리용 특징: 밝기 Y 와 각 채널의 '밝기를 뺀 색' (r-Y, g-Y, b-Y).
 * colorDist2 는 밝기 차이는 1/4 만 세고 색 차이는 그대로 센다: 그늘·조명으로 밝기만 바뀐 같은 물체는 가깝고,
 * 진한 녹색과 검정처럼 둘 다 어두워도 색이 다른 것은 멀다 (RGB 거리로는 둘이 30 정도밖에 안 떨어져 허용 오차 안에서 겹친다)
 */
export function colorKey(c) {
  const Y = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  return { Y, r: c.r - Y, g: c.g - Y, b: c.b - Y };
}
export function colorDist2(r, g, b, k) {
  const Y = 0.299 * r + 0.587 * g + 0.114 * b;
  const dY = Y - k.Y, dr = r - Y - k.r, dg = g - Y - k.g, db = b - Y - k.b;
  return 0.25 * dY * dY + dr * dr + dg * dg + db * db;
}
/** 두 색 사이 거리 (colorDist2 의 제곱근) */
export function colorDist(a, b) { return Math.sqrt(colorDist2(a.r, a.g, a.b, colorKey(b))); }
/** 퍽·스틱으로 등록한 두 색이 너무 비슷해 서로 구분할 수 없는지 */
export function colorsTooClose(a, b) { return !!(a && b) && colorDist(a, b) < SEPARATE_MIN; }
/** 원 안의 것(autoCalibSample)이 등록한 그 퍽 색인지: 읽는 색을 바꾼 퍽(autotune.tuneColor)은 처음 잰 색(was)과 견준다 */
export const looksLike = (sample, model) => colorsTooClose(sample, model?.was || model);

/** 밝기에 덜 흔들리는 색상: (각 채널 - 밝기) 를 밝기로 나눈 값 (아주 어두운 픽셀이 튀지 않게 +20) */
function hueOf(r, g, b) {
  const Y = 0.299 * r + 0.587 * g + 0.114 * b, s = 100 / (Y + 20);
  return [(r - Y) * s, (g - Y) * s, (b - Y) * s];
}

/** 색상 h 에서 선분 a~b (색상 공간) 까지의 거리 */
function hueSegDist(h, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], vl = vx * vx + vy * vy + vz * vz;
  const t = vl ? Math.max(0, Math.min(1, ((h[0] - a[0]) * vx + (h[1] - a[1]) * vy + (h[2] - a[2]) * vz) / vl)) : 0;
  return Math.hypot(h[0] - a[0] - t * vx, h[1] - a[1] - t * vy, h[2] - a[2] - t * vz);
}

/**
 * 등록할 때 붙어 있는 다른 색 물체 떼어 내기. 퍽에 스틱 날이 닿은 채로 등록하면 둘이 한 덩어리로 잡혀 두 색이 섞이고,
 * 퍽과 스틱이 '둘 다 비슷한 색'으로 등록되던 문제.
 *  - 기준: (sx, sy) 에 가장 가까운 픽셀 몇 개(누른 자리·원 한가운데)의 중앙값 색
 *  - 같은 물체로 보는 것: 기준과 색상이 같은 픽셀(밝기만 다른 그늘·반사), 바닥색과 기준색을 잇는 직선 위의 픽셀
 *    (바닥과 섞인 가장자리, 또는 기준이 가장자리에 걸렸을 때의 더 진한 한가운데)
 *  - 바닥 그림자·반사광(바닥과 같은 색상에 밝기만 조금 다름)은 어느 쪽도 아님
 *  - 나머지(다른 물체)가 덩어리의 8% 넘으면 붙은 물체가 있는 것. 그러면 같은 물체 쪽 색에 더 가까우면서 기준 픽셀과 이어진 부분만 남긴다
 * px: 덩어리 픽셀(창 w×h 안의 번호), toP: 창 번호 -> 영상 RGBA 위치, bg: 바닥색.
 * 반환: { blob (labelBlobs 와 같은 꼴), other: 떼어 낸 물체 색 } | null (떼어 낼 것이 없음)
 */
export function separateTouching(d, px, w, h, toP, sx, sy, bg) {
  const n = px.length;
  if (n < 8 || !bg) return null;
  const near = new Float32Array(n);
  for (let k = 0; k < n; k++) { const x = px[k] % w, y = (px[k] - x) / w; near[k] = (x - sx) ** 2 + (y - sy) ** 2; }
  const order = Array.from({ length: n }, (_, k) => k).sort((a, b) => near[a] - near[b]);
  // 기준: 가까운 픽셀 몇 개 중 바닥과 가장 다른(진한) 쪽. 기준 자리가 물체 가장자리에 걸려도 바닥과 섞인 색이 기준이 되지 않게.
  // 너무 많이 잡으면 붙은 물체까지 들어가므로 30개까지
  const seedK = order.slice(0, Math.min(30, Math.max(6, Math.round(n * 0.25))));
  const seed = coreColor(d, seedK.map((k) => px[k]), toP, bg);
  const sh = hueOf(seed.r, seed.g, seed.b), bh = hueOf(bg.r, bg.g, bg.b);
  const bgY = 0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b, seedY = 0.299 * seed.r + 0.587 * seed.g + 0.114 * seed.b;
  const bx = bg.r - seed.r, by = bg.g - seed.g, bz = bg.b - seed.b, bl = bx * bx + by * by + bz * bz || 1;
  const same = [], other = [];
  for (let k = 0; k < n; k++) {
    const p = toP(px[k]), r = d[p], g = d[p + 1], b = d[p + 2];
    const hh = hueOf(r, g, b);
    if (Math.hypot(hh[0] - sh[0], hh[1] - sh[1], hh[2] - sh[2]) <= HUE_SPLIT) { same.push(px[k]); continue; }
    const t = ((r - seed.r) * bx + (g - seed.g) * by + (b - seed.b) * bz) / bl;
    if (t >= -3 && t <= 1 && Math.hypot(r - seed.r - t * bx, g - seed.g - t * by, b - seed.b - t * bz) <= 18) { same.push(px[k]); continue; }
    const Y = 0.299 * r + 0.587 * g + 0.114 * b;
    if (Y >= bgY * 0.45 && Math.hypot(hh[0] - bh[0], hh[1] - bh[1], hh[2] - bh[2]) <= HUE_SPLIT) continue;
    // 퍽 그림자(어두워진 바닥)와 섞인 가장자리: 색상이 바닥~기준 사이이고, 밝기가 기준보다 어둡지 않음.
    // 검정 스틱은 색상이 바닥 쪽이어도 기준과 그림자보다 훨씬 어두워 여기에 들지 않는다
    if (Y >= Math.min(seedY, bgY * 0.45) && hueSegDist(hh, bh, sh) <= HUE_SPLIT) { same.push(px[k]); continue; }
    other.push(p);
  }
  if (other.length < Math.max(4, n * 0.08) || same.length < 2) return null;
  const oc = medianColor(d, other);
  const sc = coreColor(d, same, toP, bg); // 같은 물체 쪽의 한가운데 색 (기준이 가장자리였어도)
  const sk = colorKey(sc), ok = colorKey(oc);
  if (Math.sqrt(colorDist2(oc.r, oc.g, oc.b, sk)) < SEPARATE_MIN) return null;
  // 기준 색에 더 가까운 픽셀만 남기고, 기준 픽셀에서 4-연결로 이어진 부분
  const allow = new Uint8Array(w * h);
  for (let k = 0; k < n; k++) {
    const p = toP(px[k]);
    if (colorDist2(d[p], d[p + 1], d[p + 2], sk) <= colorDist2(d[p], d[p + 1], d[p + 2], ok)) allow[px[k]] = 1;
  }
  const stack = [], keep = [];
  for (const k of seedK) if (allow[px[k]] === 1) { allow[px[k]] = 2; stack.push(px[k]); }
  while (stack.length) {
    const j = stack.pop(); keep.push(j);
    const x = j % w, y = (j - x) / w;
    if (x > 0 && allow[j - 1] === 1) { allow[j - 1] = 2; stack.push(j - 1); }
    if (x < w - 1 && allow[j + 1] === 1) { allow[j + 1] = 2; stack.push(j + 1); }
    if (y > 0 && allow[j - w] === 1) { allow[j - w] = 2; stack.push(j - w); }
    if (y < h - 1 && allow[j + w] === 1) { allow[j + w] = 2; stack.push(j + w); }
  }
  if (keep.length < 2) return null;
  return { blob: blobStats(keep, w), other: oc };
}

/**
 * 덩어리 모양 (2차 모멘트): elong = 짧은 축 / 긴 축 (원·퍽 1에 가깝고, 가늘고 길수록 0), angle = 긴 축 방향(라디안).
 * 모멘트가 없는 덩어리(떼어 낸 조각 등)는 null
 */
/** 점 (x, y) 에서 가장 가까운 다각형 변의 방향 (라디안) */
export function nearestEdgeAngle(quad, x, y) {
  let best = Infinity, ang = 0;
  for (let k = 0; k < quad.length; k++) {
    const [ax, ay] = quad[k], [bx, by] = quad[(k + 1) % quad.length], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) { best = d; ang = Math.atan2(dy, dx); }
  }
  return ang;
}

export function blobShape(c) {
  if (!c || c.sxx === undefined || !(c.area > 0)) return null;
  const n = c.area, mx = c.sx / n, my = c.sy / n;
  // 픽셀 한 칸의 폭(분산 1/12)을 더해 1~2px 짜리 조각이 '무한히 가늘게' 잡히지 않게
  const cxx = c.sxx / n - mx * mx + 1 / 12, cyy = c.syy / n - my * my + 1 / 12, cxy = c.sxy / n - mx * my;
  const t = (cxx + cyy) / 2, d = Math.sqrt(((cxx - cyy) / 2) ** 2 + cxy * cxy);
  const l1 = t + d, l2 = Math.max(1e-6, t - d);
  return { elong: Math.sqrt(l2 / l1), angle: 0.5 * Math.atan2(2 * cxy, cxx - cyy) };
}

/**
 * 읽은 영역(배율 sx·sy)에서 찾은 덩어리를 처리 좌표 단위로 바꾼다 (제자리에서 고치고 돌려줌).
 * f: { ax, ay: 영역 픽셀 0 의 가운데 처리 좌표, ex, ey: 영역 왼쪽·위 끝, ix, iy: 1/배율, a2: 1/(sx·sy) }.
 * 합(sx, sxx, sxy …)은 '평균 × 처리 면적'으로 바꿔 두어 mergeClose·blobShape 가 예전처럼 c.sx / c.area 로 평균을 낸다.
 * 테두리(minx..maxy)는 'maxx - minx + 1 = 처리 px 폭'이 되게. 배율 1이면 예전 값과 똑같다
 */
export function liftComp(c, f) {
  const n = c.area, mx = c.sx / n, my = c.sy / n, area = n * f.a2;
  const lx = f.ax + mx * f.ix, ly = f.ay + my * f.iy;
  if (c.sxx !== undefined) {
    const exx = f.ax * f.ax + 2 * f.ax * f.ix * mx + f.ix * f.ix * (c.sxx / n);
    const eyy = f.ay * f.ay + 2 * f.ay * f.iy * my + f.iy * f.iy * (c.syy / n);
    const exy = f.ax * f.ay + f.ax * f.iy * my + f.ay * f.ix * mx + f.ix * f.iy * (c.sxy / n);
    c.sxx = exx * area; c.syy = eyy * area; c.sxy = exy * area;
  }
  if (c.bxn) c.bxsum = c.bxn * f.ax + c.bxsum * f.ix;
  if (c.dn) { c.dcx = f.ax + (c.dsx / c.dn) * f.ix; c.dcy = f.ay + (c.dsy / c.dn) * f.iy; } // 가장 깊은 곳의 가운데 (처리 좌표)
  c.sx = lx * area; c.sy = ly * area; c.cx = lx; c.cy = ly;
  c.maxx = f.ex + (c.maxx + 1) * f.ix - 1; c.minx = f.ex + c.minx * f.ix;
  c.maxy = f.ey + (c.maxy + 1) * f.iy - 1; c.miny = f.ey + c.miny * f.iy;
  c.area = area;
  return c;
}

/** 반사광 등으로 조각난 덩어리 병합: bbox 간격이 gap 이하인 컴포넌트를 합침 */
export function mergeClose(comps, gap, apart = null) {
  if (comps.length < 2 || comps.length > 40) return comps;
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < comps.length; i++) {
      for (let j = i + 1; j < comps.length; j++) {
        const a = comps[i], c = comps[j];
        if (a.minx > c.maxx + gap || c.minx > a.maxx + gap || a.miny > c.maxy + gap || c.miny > a.maxy + gap) continue;
        if (apart !== null && apart(a, c)) continue;
        if (a.darkFrac !== undefined || c.darkFrac !== undefined) a.darkFrac = ((a.darkFrac ?? 1) * a.area + (c.darkFrac ?? 1) * c.area) / (a.area + c.area);
        if (a.ct !== undefined || c.ct !== undefined) a.ct = (a.ct || 0) + (c.ct || 0);
        if (a.hf !== undefined || c.hf !== undefined) a.hf = (a.hf || 0) + (c.hf || 0);
        a.area += c.area; a.sx += c.sx; a.sy += c.sy;
        if (a.sxx !== undefined && c.sxx !== undefined) { a.sxx += c.sxx; a.syy += c.syy; a.sxy += c.sxy; }
        if (c.depth > (a.depth || 0)) { a.depth = c.depth; a.dcx = c.dcx; a.dcy = c.dcy; a.dn = c.dn; }
        if (c.edge) a.edge = true;
        // 합친 조각들의 시작 픽셀 (스틱 마스크에 고른 덩어리만 남길 때 이 자리들에서 다시 이어 칠한다)
        if (a.seed !== undefined || c.seed !== undefined) a.seeds = (a.seeds || (a.seed !== undefined ? [a.seed] : [])).concat(c.seeds || (c.seed !== undefined ? [c.seed] : []));
        a.minx = Math.min(a.minx, c.minx); a.maxx = Math.max(a.maxx, c.maxx);
        a.miny = Math.min(a.miny, c.miny);
        if (c.maxy > a.maxy) { a.maxy = c.maxy; a.bxsum = c.bxsum; a.bxn = c.bxn; }
        else if (c.maxy === a.maxy) { a.bxsum += c.bxsum; a.bxn += c.bxn; }
        comps.splice(j, 1);
        merged = true;
        break outer;
      }
    }
  }
  return comps;
}

/** 픽셀들(idx = RGBA 배열 위치)의 채널별 중앙값 색. 섞인 물체가 절반 미만이면 바닥색 그대로 */
export function medianColor(d, idx) {
  const hr = new Uint32Array(256), hg = new Uint32Array(256), hb = new Uint32Array(256);
  for (const p of idx) { hr[d[p]]++; hg[d[p + 1]]++; hb[d[p + 2]]++; }
  const half = idx.length / 2;
  const med = (hst) => { let s = 0; for (let v = 0; v < 256; v++) { s += hst[v]; if (s >= half) return v; } return 255; };
  return { r: med(hr), g: med(hg), b: med(hb) };
}

/** 픽셀들이 색 c 에서 떨어진 거리(RGB)의 분위수 (q: 0~1) */
export function distQuantile(d, idx, c, q) {
  if (!idx.length) return 0;
  const hst = new Uint32Array(443);
  for (const p of idx) hst[Math.min(442, Math.round(Math.hypot(d[p] - c.r, d[p + 1] - c.g, d[p + 2] - c.b)))]++;
  const want = idx.length * q;
  let s = 0;
  for (let v = 0; v < 443; v++) { s += hst[v]; if (s >= want) return v; }
  return 442;
}

function blobStats(px, w) {
  const b = { px, sx: 0, sy: 0, sxx: 0, syy: 0, minx: 1e9, maxx: -1, miny: 1e9, maxy: -1 };
  for (const j of px) {
    const x = j % w, y = (j - x) / w;
    b.sx += x; b.sy += y; b.sxx += x * x; b.syy += y * y;
    if (x < b.minx) b.minx = x; if (x > b.maxx) b.maxx = x; if (y < b.miny) b.miny = y; if (y > b.maxy) b.maxy = y;
  }
  return b;
}

/** 0/1 마스크(w×h)를 4-연결 덩어리로 묶는다 (mask 를 소비). 덩어리: { px:[지역 번호], sx,sy,sxx,syy, minx..maxy } */
export function labelBlobs(mask, w, h) {
  const stack = new Int32Array(w * h), blobs = [];
  for (let i = 0; i < w * h; i++) {
    if (mask[i] !== 1) continue;
    const px = [];
    let sp = 0; stack[sp++] = i; mask[i] = 2;
    while (sp > 0) {
      const j = stack[--sp]; px.push(j);
      const x = j % w, y = (j - x) / w;
      if (x > 0 && mask[j - 1] === 1) { mask[j - 1] = 2; stack[sp++] = j - 1; }
      if (x < w - 1 && mask[j + 1] === 1) { mask[j + 1] = 2; stack[sp++] = j + 1; }
      if (y > 0 && mask[j - w] === 1) { mask[j - w] = 2; stack[sp++] = j - w; }
      if (y < h - 1 && mask[j + w] === 1) { mask[j + w] = 2; stack[sp++] = j + w; }
    }
    blobs.push(blobStats(px, w));
  }
  return blobs;
}

/** bbox 간격이 gap 이하인 덩어리를 합친다 (반사광·스틱 자루로 갈라진 조각) */
export function mergeBlobs(blobs, gap) {
  let merged = true;
  while (merged && blobs.length > 1 && blobs.length <= 60) {
    merged = false;
    outer: for (let a = 0; a < blobs.length; a++) for (let b = a + 1; b < blobs.length; b++) {
      const A = blobs[a], B = blobs[b];
      if (A.minx > B.maxx + gap || B.minx > A.maxx + gap || A.miny > B.maxy + gap || B.miny > A.maxy + gap) continue;
      for (const k of ['sx', 'sy', 'sxx', 'syy']) A[k] += B[k];
      A.px = A.px.concat(B.px);
      A.minx = Math.min(A.minx, B.minx); A.maxx = Math.max(A.maxx, B.maxx); A.miny = Math.min(A.miny, B.miny); A.maxy = Math.max(A.maxy, B.maxy);
      blobs.splice(b, 1); merged = true; break outer;
    }
  }
  return blobs;
}

/**
 * 덩어리의 '가운데 색': 배경에서 가장 먼 쪽(상위 10% 기준의 70% 이상) 픽셀의 평균.
 * 가장자리는 바닥과 섞여 색이 흐리므로 빼고, 그늘처럼 약하게 다른 부분이 붙어 있어도 진짜 물체 색을 고른다
 */
export function coreColor(d, px, toP, bg) {
  const n = px.length, dist = new Float32Array(n), pos = new Int32Array(n);
  for (let k = 0; k < n; k++) { const p = toP(px[k]); pos[k] = p; dist[k] = Math.hypot(d[p] - bg.r, d[p + 1] - bg.g, d[p + 2] - bg.b); }
  const sorted = Float32Array.from(dist).sort();
  const cut = n >= 4 ? sorted[Math.min(n - 1, Math.floor(n * 0.9))] * 0.7 : 0;
  let r = 0, g = 0, b = 0, m = 0;
  for (let k = 0; k < n; k++) if (dist[k] >= cut) { const p = pos[k]; r += d[p]; g += d[p + 1]; b += d[p + 2]; m++; }
  return { r: Math.round(r / m), g: Math.round(g / m), b: Math.round(b / m) };
}

/** 가운데 원 안의 물체가 3초간 같은 색·크기로 머물면 확정 */
/** 빈 바닥 사진과 같은 색인가 (노출이 조금 바뀌어도 같게) */
const FLOOR_SAME2 = 38 * 38;
export const sameAsFloor = (f, d, p) => { const a = d[p] - f[p], b = d[p + 1] - f[p + 1], c = d[p + 2] - f[p + 2]; return a * a + b * b + c * c < FLOOR_SAME2; };
/** 바닥색으로 돌아온 픽셀: 잠깐(15장, 반 초쯤) 이어지면 사진에도 적는다. 사진을 찍을 때 원에 걸쳐 있던 스틱이나 손, 처음부터 있던 퍽의 자리가 지워진다 */
function calmFloor(F, d, p) { const i = p >> 2; if (F.calm[i] < 15) { F.calm[i]++; return; } F.d[p] = d[p]; F.d[p + 1] = d[p + 1]; F.d[p + 2] = d[p + 2]; }

export class AutoCalibrator {
  constructor(holdSec = 3) { this.holdSec = holdSec; this.reset(); }
  reset() { this.hold = 0; this.avg = null; this.status = 'none'; this.sample = null; }
  /** sample: vision.autoCalibSample() 결과. 반환: 확정된 모델 또는 null */
  update(sample, dt) {
    this.status = sample.status;
    this.sample = sample;
    if (sample.status !== 'ok') { this.hold = Math.max(0, this.hold - dt * 2); if (this.hold === 0) this.avg = null; return null; }
    if (!this.avg) { this.avg = { r: sample.r, g: sample.g, b: sample.b, area: sample.area, need: sample.need || 0 }; this.hold = 0; return null; }
    const a = this.avg;
    const colorDiff = Math.hypot(sample.r - a.r, sample.g - a.g, sample.b - a.b);
    const areaRatio = sample.area / a.area;
    // 작은 물체는 한두 픽셀만 달라져도 크기 비율이 크게 흔들리므로 허용 폭을 넓힌다 (가만히 있는데 셈이 자꾸 처음부터 되는 것 방지)
    const small = a.area < 30;
    if (colorDiff > (small ? 50 : 35) || areaRatio < (small ? 0.45 : 0.6) || areaRatio > (small ? 2.2 : 1.6)) { this.avg = { r: sample.r, g: sample.g, b: sample.b, area: sample.area, need: sample.need || 0 }; this.hold = 0; return null; }
    a.r += (sample.r - a.r) * 0.2; a.g += (sample.g - a.g) * 0.2; a.b += (sample.b - a.b) * 0.2; a.area += (sample.area - a.area) * 0.2;
    // 3초 동안 잰 '필요한 허용 오차'는 가장 큰 값 쪽으로 (조명이 깜박이거나 그늘이 지나가도 다 잡히게)
    a.need = Math.max(a.need * 0.95, sample.need || 0);
    this.hold += dt;
    if (this.hold < this.holdSec) return null;
    const tol = Math.round(Math.min(120, Math.max(45, sample.dist * 0.5)));
    return { r: Math.round(a.r), g: Math.round(a.g), b: Math.round(a.b), area: Math.round(a.area), tol, cx: sample.cx, cy: sample.cy, bg: sample.bg, need: Math.round(a.need), dist: sample.dist, piece: sample.piece || null };
  }
}

/** 네 변 안쪽으로 얼마나 들어와 있는지 (처리 px, 밖이면 음수) */
function quadEdgeDist(quad, x, y) {
  let m = Infinity;
  for (let i = 0; i < 4; i++) { const a = quad[i], b = quad[(i + 1) % 4], ax = Array.isArray(a) ? a[0] : a.x, ay = Array.isArray(a) ? a[1] : a.y, dx = (Array.isArray(b) ? b[0] : b.x) - ax, dy = (Array.isArray(b) ? b[1] : b.y) - ay; m = Math.min(m, (dx * (y - ay) - dy * (x - ax)) / Math.hypot(dx, dy)); }
  return m;
}
