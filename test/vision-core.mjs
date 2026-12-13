// 인식 엔진을 카메라 없이 돌리는 검사 (Node 만, 브라우저·Playwright 없이).
// Vision.processRoi 는 읽어 둔 영역 픽셀만으로 한 프레임을 인식한다 (무손실 녹화를 다시 돌리는 길).
// 여기서는 그 길이 (1) 캔버스 없이 돌고, (2) 같은 입력에 늘 같은 결과를 내는지 본다.
// 영상에서 읽은 것(process)과 떠 둔 픽셀로 다시 돌린 것(processRoi)이 같은지는 브라우저가 있어야 해서 test/harness.html (VC 로 시작하는 검사).
// 사용: node test/vision-core.mjs  (run.mjs 에서도 호출)
import { normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vision, makeRoi } from '../src/vision.js';

// ---------- 합성 장면 (정해진 씨앗의 잡음: 돌릴 때마다 같은 픽셀) ----------
const PW = 240, PH = 180; // Vision 기본 (영상 크기를 알리지 않으면 4:3)
const QUAD = [[0.2, 0.15], [0.8, 0.15], [0.95, 0.9], [0.05, 0.9]]; // 원근 사다리꼴 (정규화)
const PUCK = { r: 30, g: 70, b: 45 }, TAPE = { r: 40, g: 80, b: 200 }, FLOOR = [226, 223, 216];
const PUCK_R = 6, SCALE = 2; // 퍽 반지름 (처리 px), 영역을 읽은 배율
const settings = {
  whiteV: 150, whiteC: 55, puckTol: 60, stickTol: 70, floorMode: 'manual', manualQuad: QUAD, debug: false,
  puckModel: { ...PUCK, area: Math.PI * PUCK_R * PUCK_R }, stickModel: { ...TAPE, area: 16 * 6 },
};

/** 영역을 감싼 사각형 (Vision._readRoi 와 같은 셈: 네 모서리 + 둘레 2px) */
function roiRect() {
  const xs = QUAD.map((p) => p[0] * PW), ys = QUAD.map((p) => p[1] * PH);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2);
  const x1 = Math.min(PW, Math.ceil(Math.max(...xs)) + 2), y1 = Math.min(PH, Math.ceil(Math.max(...ys)) + 2);
  return { x0, y0, x1, y1, W: (x1 - x0) * SCALE, H: (y1 - y0) * SCALE };
}

function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

/** k 번째 프레임의 참값 (처리 좌표): 퍽은 좌우로 오가고, 블레이드는 퍽 오른쪽에 붙어 다니다 가끔 퍽을 덮는다 */
function truth(k) {
  const px = 120 + 55 * Math.sin(k * 0.21), py = 105 + 18 * Math.sin(k * 0.13);
  const cover = k % 20 >= 15; // 스무 프레임마다 다섯 프레임은 블레이드가 퍽 위
  return { px, py, bx: cover ? px : px + 16, by: cover ? py : py + 2, cover };
}

/** 영역 기록 하나: 바닥 + 잡음, 퍽 색 자루(가는 줄), 테이프 색 블레이드, 퍽 */
function frame(k) {
  const R = roiRect(), { W, H } = R, data = new Uint8ClampedArray(W * H * 4), rnd = lcg(1000 + k), t = truth(k);
  const put = (i, c, n) => { data[i] = c[0] + n; data[i + 1] = c[1] + n; data[i + 2] = c[2] + n; data[i + 3] = 255; };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const X = R.x0 + (x + 0.5) / SCALE, Y = R.y0 + (y + 0.5) / SCALE; // 이 픽셀 가운데의 처리 좌표
    const n = Math.round((rnd() - 0.5) * 8);
    let c = FLOOR;
    if (Math.abs(X - (t.bx + 8)) < 1.6 && Y < t.by) c = [PUCK.r, PUCK.g, PUCK.b];               // 자루: 블레이드 뒤꿈치에서 위로, 퍽 색
    if (Math.hypot(X - t.px, Y - t.py) < PUCK_R) c = [PUCK.r, PUCK.g, PUCK.b];                    // 퍽
    if (Math.abs(X - t.bx) < 8 && Math.abs(Y - t.by) < 3) c = [TAPE.r, TAPE.g, TAPE.b];          // 블레이드 테이프 (퍽 위에 그린다)
    put(i, c, n);
  }
  return { ...R, data };
}

/** 한 프레임 결과를 비교할 글자로 (자리·넓이·점수는 줄이지 않고 그대로: 한 비트라도 다르면 다르게) */
function sig(vision, r) {
  return JSON.stringify({
    puck: r.puck, stick: r.stick, shaftCut: r.shaftCut, mix: r.mix,
    cands: r.puckCandidates.map((c) => [c.cx, c.cy, c.area, c.score]),
    thin: vision.thinRemoved, holes: vision.holesFilled, last: vision.lastPuck, lastStick: vision.lastStick, split: vision.splitRun,
  });
}

export async function checkVisionCore() {
  const logs = [];
  let ok = true;
  const check = (name, cond, detail) => {
    logs.push(`${cond ? 'PASS' : 'FAIL'} ${name}${cond || detail === undefined ? '' : ' ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))}`);
    if (!cond) ok = false;
  };

  const N = 80;
  const frames = Array.from({ length: N }, (_, k) => frame(k));
  function run() {
    const v = new Vision(PW);
    v.mirror = false;
    const out = [], results = [];
    for (const f of frames) { const r = v.processRoi(f, settings); out.push(sig(v, r)); results.push(r.puck ? { x: r.puck.x, y: r.puck.y, doubtful: r.puck.doubtful } : null); }
    return { out, results, vision: v };
  }

  // ---------- 검사 ----------
  // VC1 document·canvas 없이 만들어지고 돈다 (Node 에는 둘 다 없다)
  let first = null, err = null;
  try { first = run(); } catch (e) { err = e; }
  check('VC1 Vision runs on recorded region pixels with no camera or canvas (processRoi in Node)', !!first && typeof document === 'undefined', String(err?.stack || err));

  if (first) {
    // VC2 퍽이 다 보이는 프레임에서는 참값 자리에 있다 (합성 장면이 정말 인식되는지 — 아래 '늘 같다'가 빈 결과끼리의 비교가 아니게)
    let clear = 0, hit = 0, worst = 0;
    for (let k = 5; k < N; k++) {
      const t = truth(k), p = first.results[k];
      if (t.cover) continue;
      clear++;
      if (!p) continue;
      const d = Math.hypot(p.x - t.px, p.y - t.py);
      if (d < 1.5) hit++; else worst = Math.max(worst, d);
    }
    check('VC2 the puck is found at the true spot on frames where it is fully visible', clear > 40 && hit >= clear * 0.95, { clear, hit, worst: +worst.toFixed(2) });

    // VC3 같은 입력·같은 처음 상태 -> 늘 같은 결과 (10번, 프레임마다 글자 그대로)
    let same = true, where = null;
    for (let n = 0; n < 10 && same; n++) {
      const again = run();
      for (let k = 0; k < N; k++) if (again.out[k] !== first.out[k]) { same = false; where = { run: n + 2, frame: k, a: first.out[k].slice(0, 160), b: again.out[k].slice(0, 160) }; break; }
    }
    check('VC3 ten more runs over the same recorded frames give identical results on every frame', same, where);

    // VC4 넣은 픽셀을 바꾸지 않는다 (다시 돌릴 재료가 그대로)
    const fresh = frame(7);
    check('VC4 processRoi does not change the pixels it is given', frames[7].data.every((b, i) => b === fresh.data[i]));

    // VC5 영역 기록 -> 영역: 배율과 budget
    const R = roiRect(), m = makeRoi(PW, PH, { ...R, data: frames[0].data });
    check('VC5 makeRoi restores the read scale and budget from a region record',
      m.sx === SCALE && m.sy === SCALE && Math.abs(m.budget - Math.sqrt((PW * PH) / ((R.x1 - R.x0) * (R.y1 - R.y0)))) < 1e-12 && first.vision.roi.W === R.W, { sx: m.sx, sy: m.sy, budget: m.budget });

    // VC6 roiRecord 는 읽은 영역을 복사해 준다 (그대로 다시 넣으면 같은 결과)
    const v = new Vision(PW); v.mirror = false;
    const r1 = v.processRoi(frames[0], settings), rec = v.roiRecord();
    const v2 = new Vision(PW); v2.mirror = false;
    const r2 = v2.processRoi(rec, settings);
    check('VC6 roiRecord copies the region just read; feeding it back gives the same result', rec.data !== frames[0].data && rec.data.length === rec.W * rec.H * 4 && sig(v, r1) === sig(v2, r2));

    // VC7 흰 바닥 자동은 화면 전체가 있어야 한다: 영역만 든 기록이면 조용히 틀리지 않고 알린다
    let threw = false;
    try { new Vision(PW).processRoi(frames[0], { ...settings, floorMode: 'auto', manualQuad: null }); } catch { threw = true; }
    check('VC7 auto floor mode refuses a region-only record instead of guessing', threw);
  }
  return { ok, logs };
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const { ok, logs } = await checkVisionCore();
  logs.forEach((l) => console.log(l));
  console.log(ok ? `\nvision-core: all ${logs.length} passed` : '\nvision-core: FAILED');
  process.exit(ok ? 0 : 1);
}
