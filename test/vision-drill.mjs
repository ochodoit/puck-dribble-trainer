// 드릴 영상(2026-12-13)에서 찾은 놓침을 합성 장면으로 되풀이하는 검사 (Node 만, 브라우저 없이. test/vision-core.mjs 와 같은 길: Vision.processRoi).
// 영상 프레임은 저장소에 올리지 않는다. 여기 장면은 그 상황을 그린 그림이다:
//  - 카메라가 낮아 퍽이 납작한 타원으로 보이고, 블레이드 테이프가 퍽과 같은 검정이라 스틱 테이프를 지정하지 않은 경우
//  - 영역 몸쪽 테두리로 스케이트(신발) 앞코가 들어와 있는 경우
// 사용: node test/vision-drill.mjs  (run.mjs 에서도 호출)
import { normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vision } from '../src/vision.js';

const PW = 240, PH = 180, SCALE = 2;
const QUAD = [[0.2, 0.15], [0.8, 0.15], [0.95, 0.9], [0.05, 0.9]];
const BLACK = [30, 31, 33], FLOOR = [226, 223, 216];
const A = 6.6, B = 2.8; // 납작하게 보이는 퍽의 가로·세로 반지름 (처리 px, 세로/가로 0.42)
const base = { whiteV: 150, whiteC: 55, puckTol: 90, stickTol: 70, floorMode: 'manual', manualQuad: QUAD, debug: false, stickModel: null };
const flatPuck = { ...base, puckModel: { r: BLACK[0], g: BLACK[1], b: BLACK[2], area: Math.PI * A * B } };
const roundPuck = { ...base, puckModel: { r: BLACK[0], g: BLACK[1], b: BLACK[2], area: Math.PI * 4.3 * 4.3 } };

function roiRect() {
  const xs = QUAD.map((p) => p[0] * PW), ys = QUAD.map((p) => p[1] * PH);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2);
  const x1 = Math.min(PW, Math.ceil(Math.max(...xs)) + 2), y1 = Math.min(PH, Math.ceil(Math.max(...ys)) + 2);
  return { x0, y0, x1, y1, W: (x1 - x0) * SCALE, H: (y1 - y0) * SCALE };
}
function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// 도형 (처리 좌표): 안이면 true
const ellipse = (cx, cy, a, b) => (X, Y) => ((X - cx) / a) ** 2 + ((Y - cy) / b) ** 2 < 1;
const disc = (cx, cy, r) => ellipse(cx, cy, r, r);
const line = (x0, y0, x1, y1, hw) => (X, Y) => {
  const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(X - x0 - t * dx, Y - y0 - t * dy) < hw;
};
/** 가운데 (cx,cy), 반지름 r 의 원둘레 가운데 a0~a1 (라디안) 구간을 두께 2·hw 로 */
const arc = (cx, cy, r, a0, a1, hw) => (X, Y) => {
  const d = Math.hypot(X - cx, Y - cy), a = Math.atan2(Y - cy, X - cx);
  return Math.abs(d - r) < hw && a >= a0 && a <= a1;
};

/** 검정 도형들을 바닥 위에 그린 영역 기록 (정해진 씨앗의 잡음) */
function frame(shapes, seed) {
  const R = roiRect(), { W, H } = R, data = new Uint8ClampedArray(W * H * 4), rnd = lcg(5000 + seed);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const X = R.x0 + (x + 0.5) / SCALE, Y = R.y0 + (y + 0.5) / SCALE, n = Math.round((rnd() - 0.5) * 8);
    const c = shapes.some((s) => s(X, Y)) ? BLACK : FLOOR;
    data[i] = c[0] + n; data[i + 1] = c[1] + n; data[i + 2] = c[2] + n; data[i + 3] = 255;
  }
  return { ...R, data };
}

/** 장면을 처음부터 돌려 프레임마다 { puck, want } 를 돌려준다. scene(k) -> { shapes, want: [x,y] | null } */
function play(scene, n, settings) {
  const vision = new Vision(PW), out = [];
  for (let k = 0; k < n; k++) {
    const s = scene(k), r = vision.processRoi(frame(s.shapes, k), settings);
    out.push({ k, puck: r.puck, want: s.want, err: r.puck && s.want ? Math.hypot(r.puck.x - s.want[0], r.puck.y - s.want[1]) : null });
  }
  return { out, vision };
}

export async function checkVisionDrill() {
  const logs = []; let ok = true;
  const check = (name, pass, detail) => { if (!pass) ok = false; logs.push(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); };

  // DV1 카메라를 향한 검정 블레이드 끝(자루 끝에 달린 퍽만 한 둥근 덩어리)이 퍽 옆으로 다가와 거의 닿는다 -> 퍽 자리는 그대로 퍽
  {
    const P = [100, 110];
    const scene = (k) => {
      const tx = Math.max(P[0] + A + 1 + 5, 150 - Math.max(0, k - 12) * 4), ty = 108;
      return { shapes: [ellipse(P[0], P[1], A, B), disc(tx, ty, 5), line(tx + 1, ty - 3, tx + 28, 22, 1.2)], want: P };
    };
    const { out, vision } = play(scene, 45, flatPuck);
    const bad = out.filter((o) => o.k >= 2 && !(o.err !== null && o.err < 2.5));
    check('DV1 a black blade toe on a shaft comes up to the flat puck: the puck stays at the puck, not between them or on the toe', bad.length === 0,
      { bad: bad.slice(0, 4).map((o) => [o.k, o.puck && [+o.puck.x.toFixed(1), +o.puck.y.toFixed(1)]]), flat: +(vision.flat ?? 1).toFixed(2) });
    check('DV1b the engine learns that the puck looks flat (height/width well under 1)', (vision.flat ?? 1) < 0.7, { flat: +(vision.flat ?? 1).toFixed(2) });
  }

  // DV2 휘어진 검정 블레이드(큰 덩어리)의 테두리 상자 안에 퍽이 혼자 놓여 있다 -> 블레이드와 한 덩어리로 묶여 버려지지 않는다
  {
    const P = [120, 104];
    const scene = () => ({ shapes: [ellipse(P[0], P[1], A, B), arc(P[0], P[1], 20, -Math.PI * 0.97, -Math.PI * 0.03, 4)], want: P });
    const { out } = play(scene, 12, flatPuck);
    const bad = out.filter((o) => !(o.err !== null && o.err < 2));
    check('DV2 a lone puck inside the bounding box of a curved black blade is still found (not merged into the blade and dropped)', bad.length === 0,
      { bad: bad.slice(0, 4).map((o) => [o.k, o.puck && [+o.puck.x.toFixed(1), +o.puck.y.toFixed(1)]]) });
  }

  // DV3 납작한 퍽이 검정 자루 끝에 닿아 있다 -> 퍽까지 '가는 줄'로 지워지지 않는다
  {
    const P = [120, 108];
    const scene = (k) => {
      const far = k < 12; // 처음에는 떨어져 있다 (퍽 모양을 배우는 동안)
      const ex = far ? P[0] + 40 : P[0] + 3, ey = far ? P[1] - 6 : P[1] - 2;
      return { shapes: [ellipse(P[0], P[1], A, B), line(ex, ey, ex + 26, 22, 1.2)], want: P };
    };
    const { out } = play(scene, 30, flatPuck);
    const bad = out.filter((o) => o.k >= 13 && !(o.err !== null && o.err < 3));
    check('DV3 a flat puck touching the end of a black shaft is not erased as a thin line with the shaft', bad.length === 0,
      { bad: bad.slice(0, 4).map((o) => [o.k, o.puck && [+o.puck.x.toFixed(1), +o.puck.y.toFixed(1)]]) });
  }

  // DV4 영역 몸쪽 테두리에 검정 스케이트 앞코가 가만히 걸쳐 있고, 퍽은 나중에 나타나 영역 안을 가로지른 뒤 사라진다
  {
    const topY = QUAD[0][1] * PH, S = [130, topY + 1];
    const scene = (k) => {
      const shapes = [disc(S[0], S[1], 5)];
      let want = null;
      if (k >= 20 && k <= 60) { want = [70 + (k - 20) * 2.5, 100]; shapes.push(ellipse(want[0], want[1], A, B)); }
      return { shapes, want };
    };
    const { out } = play(scene, 90, flatPuck);
    const late = out.filter((o) => o.k >= 45 && o.k <= 60), onPuck = late.filter((o) => o.err !== null && o.err < 2.5).length;
    check('DV4 a skate toe resting on the area edge does not hold the tracking while the puck moves across the area', onPuck >= late.length - 1,
      { onPuck, of: late.length, at50: out[50].puck && [+out[50].puck.x.toFixed(1), +out[50].puck.y.toFixed(1)] });
    const after = out.filter((o) => o.k >= 64), back = after.filter((o) => o.puck && Math.hypot(o.puck.x - S[0], o.puck.y - S[1]) < 8).length;
    check('DV4b after the puck is gone the engine does not go back to the skate toe it was freed from', back === 0, { back, of: after.length });
  }

  // DV5 (지키기) 위에서 본 둥근 퍽이 영역 오른쪽 테두리로 가서 반쯤 걸친 채 멈춘다 -> 끝까지 그 퍽을 따라간다
  {
    const y = 100, t = (y / PH - QUAD[0][1]) / (QUAD[3][1] - QUAD[0][1]), edgeX = (QUAD[1][0] + (QUAD[2][0] - QUAD[1][0]) * t) * PW;
    const scene = (k) => { const x = Math.min(edgeX - 1, 120 + k * 3); return { shapes: [disc(x, y, 4.3)], want: [x, y] }; };
    const { out, vision } = play(scene, 60, roundPuck);
    const rest = out.filter((o) => o.k >= 35), held = rest.filter((o) => o.puck && Math.abs(o.puck.x - (edgeX - 1)) < 5).length;
    const moving = out.filter((o) => o.k >= 2 && o.k < 28), okMove = moving.filter((o) => o.err !== null && o.err < 2).length;
    check('DV5 a round puck that goes to the area edge and stops half over it is followed all the way (edge rules do not drop the real puck)',
      okMove >= moving.length - 1 && held >= rest.length * 0.9, { okMove, ofMove: moving.length, held, ofRest: rest.length, flat: +(vision.flat ?? 1).toFixed(2) });
    check('DV5b a round puck is not learned as flat', (vision.flat ?? 1) > 0.8, { flat: +(vision.flat ?? 1).toFixed(2) });
  }
  // DV6 세로 8자처럼 같은 색 장애물 퍽이 가만히 있고, 다루는 퍽이 그 옆을 지나다 잠깐 날 밑에 가려진 뒤 반대쪽으로 다시 나온다
  //     -> 장애물에 붙어 남지 않고 다시 나온 퍽으로 옮겨 간다 (ChatGPT 1차 패치의 고정 장애물 기억을 보완해 옮긴 것, 2026-12-13)
  {
    const O = [130, 112], y = 104;
    // 34~43 프레임 장애물 바로 위쪽에서 가려짐. 움직이는 퍽은 조금 번져 납작하게(4.3×3.4), 장애물은 또렷한 원이라 모양 점수는 장애물이 높다
    const at = (k) => (k < 34 ? [70 + k * 1.6, y] : k < 44 ? null : [132 + (k - 44) * 1.2, y]);
    const scene = (k) => { const p = at(k), shapes = [disc(O[0], O[1], 4.3)]; if (p) shapes.push(ellipse(p[0], p[1], 4.3, 3.4)); if (k >= 32 && k < 46) shapes.push(line(122, 100, 150, 30, 1.2)); return { shapes, want: p }; };
    const vision = new Vision(PW), out = [];
    for (let k = 0; k < 75; k++) {
      if (k === 2) vision.seedPuck(at(k)[0], at(k)[1], Math.PI * 4.3 * 4.3); // 시작 원에서 다루는 퍽을 잡고 시작 (앱과 같게)
      const sc = scene(k), r = vision.processRoi(frame(sc.shapes, k), roundPuck);
      out.push({ k, puck: r.puck, err: r.puck && sc.want ? Math.hypot(r.puck.x - sc.want[0], r.puck.y - sc.want[1]) : null, onO: r.puck ? Math.hypot(r.puck.x - O[0], r.puck.y - O[1]) < 3 : false });
    }
    const late = out.filter((o) => o.k >= 52), good = late.filter((o) => o.err !== null && o.err < 3).length;
    check('DV6 a still look-alike obstacle puck does not keep the tracking after the real puck passes it hidden under the blade and comes out the other side',
      good >= late.length - 2, { good, of: late.length, onObstacle: late.filter((o) => o.onO).length, at60: out[60].puck && [+out[60].puck.x.toFixed(1), +out[60].puck.y.toFixed(1)] });
    const early = out.filter((o) => o.k >= 3 && o.k < 31), okEarly = early.filter((o) => o.err !== null && o.err < 2.5).length;
    check('DV6b before that, the real puck is followed while it moves toward the obstacle', okEarly >= early.length - 1, { okEarly, of: early.length });
  }
  return { ok, logs };
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const { ok, logs } = await checkVisionDrill();
  logs.forEach((l) => console.log(l));
  console.log(ok ? `\nvision-drill: all ${logs.length} passed` : '\nvision-drill: FAILED');
  process.exit(ok ? 0 : 1);
}
