// 등록은 됐는데 게임에서 퍽을 못 따라가던 바닥 (2026-12-27). 바닥 사진 40장의 퍽과 바닥을 서로 바꿔 얹은 760가지에서 14가지가 그랬다.
//  - 색상만 견줘 바닥까지 퍽 색이 됨: 파란 매트의 푸르게 비친 검은 퍽, 밝은 타일의 초록 공(그늘 때문에 허용 오차가 너무 큼)
//  - 윗면이 회색으로 빛나는 검은 퍽: 등록 색이 어두운 옆면이라 윗면이 그림자로 지워짐
// 사진에서 잰 색으로 그린 화면을 인식 코드에 바로 넣는다 (브라우저 없이). 사용: node test/puck-color.mjs   (run.mjs 에서도 부른다)
import { Vision, colorsTooClose, looksLike, makeMatcher } from '../src/vision.js';
import { chooseTolerance, tuneColor, spreadOf, readShare, needFromTest, needOrGuess, SPREAD, READ_MIN } from '../src/autotune.js';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../src/storage.js';
import { decideIdle } from '../src/idle-logic.js';

let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const W = 240, H = 300, QUAD = [[0.08, 0.12], [0.92, 0.12], [0.98, 0.96], [0.02, 0.96]];
const mix = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);

/** 바닥과 퍽 하나를 그린다. puck: { top, side (퍽의 옆면. 공은 없음), shine (밝은 자리), shade ([위쪽 색, 아래쪽 색]: 빛과 그늘), rim (공 아래쪽의 짙은 그늘), logo, word (상표 한가운데 글자), r }, at: 자리 (없으면 빈 바닥), extra: [{ x, y, rx, ry, c }] */
function draw({ floor, grain = 5, puck, extra = [] }, at, n = 0) {
  const d = new Uint8ClampedArray(W * H * 4); let s = 77 + n * 131; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const { top, side = null, shine = null, shade = null, rim = null, logo = null, word = null, r = 9 } = puck, ry = r * 0.72, deep = r * 0.42;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = floor;
    for (const e of extra) if (((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2 <= 1) c = e.c;
    if (at) {
      const X = x - at[0], Y = y - at[1] + deep / 2, up = Math.hypot(X / r, Y / ry), low = Math.hypot(X / r, (Y - deep) / ry), sh = Math.hypot((X - r * 0.2) / (r * 1.15), (Y - deep * 1.5) / (ry * 1.1));
      if (sh <= 1) c = mix(c, [0, 0, 0], 0.3);
      if (side && (low <= 1 || (Math.abs(X) <= r && Y >= 0 && Y <= deep))) c = side;
      if (up <= 1) { c = shade ? mix(shade[0], shade[1], (Y / ry + 1) / 2) : top; if (rim && Y > ry * 0.62) c = rim; if (shine && Math.hypot(X + r * 0.3, Y + ry * 0.35) < r * 0.34) c = shine; if (logo && Math.hypot(X / r, Y / ry) < logo.k) c = logo.c; if (word && Math.hypot(X / r, 1.3 * Y / ry) < word.k) c = word.c; }
    }
    const g = (rnd() - 0.5) * 2 * grain, p = (y * W + x) * 4; d[p] = c[0] + g; d[p + 1] = c[1] + g; d[p + 2] = c[2] + g; d[p + 3] = 255;
  }
  return { x0: 0, y0: 0, x1: W, y1: H, W, H, data: d };
}

/** 앱처럼 등록하고(가운데 원), 예전 규칙과 새 규칙으로 허용 오차를 고른다 */
function register(sc) {
  const v = new Vision(W); v.mirror = false; v.setSourceSize(720, 900);
  const settings = { ...structuredClone(DEFAULT_SETTINGS), floorMode: 'manual', manualQuad: QUAD, puckModel: { r: 0, g: 0, b: 0, area: 0 }, stickModel: null };
  v.processRoi(draw(sc, null), settings); const floor = v.floorPhoto(), c = v.calibCircle(1, 'puck');
  v.processRoi(draw(sc, [c.x, c.y + (sc.puck.r || 9) * 0.21], 1), settings); // 윗면 한가운데가 원 한가운데로
  let s = v.autoCalibSample('puck', { floor }); if (s.status !== 'ok') return { s }; const part = s.area;
  if (s.separated && v.regShape(s, floor)?.shape?.n > s.area * 1.6) s = { ...v.autoCalibSample('puck', { floor, whole: true }), r: s.r, g: s.g, b: s.b, dist: s.dist, need: s.need }; // main.js wholePuck
  const model = { r: s.r, g: s.g, b: s.b, area: s.area, need: s.need, bgDist: Math.round(s.dist) }, zone = { x: s.cx, y: s.cy, r: Math.max(6, 2.6 * Math.sqrt(s.area / Math.PI)) };
  const map = v.distanceMap(model, { exclude: [zone], at: { x: s.cx, y: s.cy, area: s.area } }), need = needOrGuess(model.need, DEFAULT_SETTINGS.puckTol);
  const was = chooseTolerance({ need, map, area: s.area, bgDist: model.bgDist }), now = tuneColor(v, model, { need, zones: [zone], at: zone, bg: s.bg });
  return { v, s, part, model, zone, was, now, spread: spreadOf(map, was.tol), read: readShare(map.self, was.tol), settings, next: now.model ? { ...model, ...now.model } : model };
}
/** 등록한 자리에서 네 곳으로 옮긴다: 멈춘 자리마다 첫 번째 인식이 퍽 자리를 읽었나 */
function follow(sc, reg, model, tol) {
  const v = new Vision(W); v.mirror = false; v.setSourceSize(720, 900); const st = { ...reg.settings, puckModel: model, puckTol: tol }; v.seedPuck(reg.s.cx, reg.s.cy, model.area);
  const R = sc.puck.r || 9; let at = [reg.s.cx, reg.s.cy], good = 0, k = 2;
  for (const to of [[70, 170], [175, 150], [120, 85], [90, 240]]) { let r; for (let i = 1; i <= 7; i++) { const f = Math.min(1, i / 5); r = v.processRoi(draw(sc, [at[0] + (to[0] - at[0]) * f, at[1] + (to[1] - at[1]) * f], k++), st); } at = to; if (r.puck && Math.hypot(r.puck.x - to[0], r.puck.y - to[1]) < R * 0.8) good++; }
  return good;
}
const show = (r) => r.now && ({ was: r.was, now: r.now, spread: +r.spread.toFixed(2), read: +r.read.toFixed(2), col: [r.s.r, r.s.g, r.s.b], need: r.s.need });

// 1) 파란 매트 위의 푸르게 비친 검은 퍽: 색상이 같아 매트가 다 칠해졌다 -> 밝기까지 견준다
{
  const sc = { floor: [42, 115, 200], puck: { shade: [[50, 76, 104], [16, 40, 74]], side: [16, 32, 56] } }, r = register(sc);
  const before = r.v && follow(sc, r, r.model, r.was.tol), after = r.v && follow(sc, r, r.next, r.now.tol);
  check('PC1 a black puck tinted blue on a blue mat: hue alone paints the whole mat (never followed); now brightness is compared too and it is followed',
    r.v && r.was.status === 'same' && r.was.flood && r.spread > 0.9 && before === 0 && r.next.rgb === true && !r.now.flood && after === 4, { ...show(r), before, after });
}
// 1b) 색이 고른 푸른 퍽: 좁은 값에서는 매트가 안 칠해지는데 실제로 쓰는 값에서 칠해졌다
{
  const sc = { floor: [42, 115, 200], grain: 7, puck: { shade: [[33, 58, 90], [22, 44, 76]], side: [18, 36, 62], r: 11 } }, r = register(sc);
  const before = r.v && follow(sc, r, r.model, r.was.tol), after = r.v && follow(sc, r, r.next, r.now.tol);
  check('PC1b an evenly tinted puck on the blue mat: the mat is checked at the tolerance that is really used', r.v && r.s.need < 24 && r.spread > 0.5 && before === 0 && after === 4 && !r.now.flood, { ...show(r), before, after });
}
// 2) 밝은 타일의 초록 공: 그늘진 쪽은 색상으로 못 읽어 허용 오차가 끝까지 커지고 타일까지 칠해졌다 -> 읽히는 만큼만
{
  const sc = { floor: [204, 175, 142], puck: { shade: [[176, 200, 132], [44, 96, 2]], rim: [22, 37, 8], r: 10 } }, r = register(sc);
  const before = r.v && follow(sc, r, r.model, r.was.tol), after = r.v && follow(sc, r, r.next, r.now.tol);
  check('PC2 a green ball with a dark underside on light tiles: the tolerance no longer reaches the tiles, and the ball is followed',
    r.v && r.s.need >= 150 && r.was.flood && before === 0 && !r.now.flood && r.now.tol < r.was.tol && after === 4, { ...show(r), before, after });
}
// 3) 회색 바닥 위, 윗면이 천장 불빛으로 회색인 검은 퍽: 윗면이 그림자로 지워졌다 -> 한가운데 색으로
{
  const sc = { floor: [133, 131, 126], puck: { top: [68, 70, 72], side: [20, 20, 21], r: 10 } }, r = register(sc);
  const before = r.v && follow(sc, r, r.model, r.was.tol), after = r.v && follow(sc, r, r.next, r.now.tol);
  check('PC3 a black puck whose top shines gray under the ceiling light: the top is no longer erased as a shadow, and it is followed',
    r.v && r.read < READ_MIN && before === 0 && r.next.r > 50 && after === 4, { ...show(r), before, after });
}
// 4) 잘 되던 것은 그대로: 흰 매트의 검은 퍽, 회색 바닥의 주황 공, 판 끝에 걸친 검은 신발, 퍽과 똑같은 병뚜껑
{
  const black = { top: [30, 31, 33], side: [22, 22, 24] }, list = {
    mat: { floor: [214, 212, 206], puck: black }, ball: { floor: [140, 138, 132], puck: { shade: [[246, 124, 56], [212, 82, 20]], side: [190, 72, 18] } },
    shoe: { floor: [214, 212, 206], puck: black, extra: [{ x: 60, y: 270, rx: 34, ry: 26, c: [44, 46, 52] }] }, twin: { floor: [214, 212, 206], puck: black, extra: [{ x: 180, y: 210, rx: 9, ry: 7, c: [30, 31, 33] }] },
  }, out = {};
  for (const [k, sc] of Object.entries(list)) { const r = register(sc); out[k] = r.v ? { same: r.now.tol === r.was.tol && r.now.status === r.was.status && !r.now.model, status: r.now.status, tol: r.now.tol, spread: +r.spread.toFixed(2), read: +r.read.toFixed(2), ok: follow(sc, r, r.next, r.now.tol) } : r.s; }
  check('PC4 what already worked is left alone: a black puck on a white mat, an orange ball on gray, a shoe at the edge, and a twin object (still reported)',
    Object.values(out).every((o) => o.same && o.spread < SPREAD) && out.mat.ok === 4 && out.ball.ok === 4 && out.shoe.ok === 4 && out.twin.status === 'same', out);
}
// 5) 흰 상표가 윗면을 반쯤 덮은 검은 퍽: 나무와 파란 매트에서는 검정과 흰색을 섞은 회색이 등록돼 아무것도 안 읽혔다. 흰 매트에서는 되던 그대로
{
  const logo = { k: 0.72, c: [206, 204, 200] }, out = {};
  for (const [k, floor] of [['white', [214, 212, 206]], ['wood', [140, 104, 74]], ['blue', [42, 115, 200]]]) { const sc = { floor, puck: { top: [28, 29, 32], side: [22, 22, 25], logo, r: 11 } }, r = register(sc); out[k] = r.v ? { read: +r.read.toFixed(2), tol: r.now.tol, was: r.was.tol, col: [r.s.r, r.s.g, r.s.b], next: [r.next.r, r.next.g, r.next.b], before: follow(sc, r, r.model, r.was.tol), after: follow(sc, r, r.next, r.now.tol) } : r.s; }
  check('PC5 a black puck with a big white logo: not registered as a gray that matches nothing, and left alone where it already worked',
    out.white.next?.join() === out.white.col?.join() && out.white.tol === out.white.was && out.white.after === 4 && ['wood', 'blue'].every((k) => out[k].before < 4 && out[k].after === 4 && out[k].next[0] < 60), out);
}
// 5b) 상표 한가운데 빨간 글자: 그 조각만 떼어 등록하지 않고 퍽을 통째로
{
  const sc = { floor: [140, 104, 74], puck: { top: [28, 29, 32], side: [22, 22, 25], logo: { k: 0.74, c: [206, 204, 200] }, word: { k: 0.5, c: [176, 42, 46] }, r: 12 } }, r = register(sc), after = r.v && follow(sc, r, r.next, r.now.tol);
  check('PC5b red letters in the middle of the logo: the whole puck is registered, not the letters, and it is followed', r.v && r.part < 90 && r.s.area > 220 && after === 4, { ...show(r), part: r.part, area: r.s.area, after });
}
// 6) 움직여 보기 뒤 다시 맞출 때: 공의 구멍 때문에 필요한 값이 끝까지 커져도 바닥까지 넓히지 않는다. 신발 때문이면 넓은 값을 그대로 둔다
{
  const sc = { floor: [180, 147, 108], puck: { top: [190, 180, 18], side: [150, 138, 12], shine: [226, 222, 120], r: 10 } }, r = register(sc), hist = new Uint32Array(257); for (let i = 0; i < 400; i++) hist[i % 12 === 0 ? 256 : 6 + (i * 7) % 22]++;
  const need = needFromTest(hist, r.now.need), again = tuneColor(r.v, { ...r.next, need }, { need, zones: [r.zone], read: (t) => readShare(hist, t) }), map = r.v.distanceMap(r.next, { exclude: [r.zone] });
  const sh = { floor: [214, 212, 206], puck: { top: [30, 31, 33] }, extra: [{ x: 60, y: 262, rx: 40, ry: 34, c: [60, 62, 70] }] }, q = register(sh), wide = tuneColor(q.v, { ...q.model, need: 170 }, { need: 170, zones: [q.zone], read: () => 1 });
  check('PC6 tuning again after the test move never spreads onto the floor, and does not squeeze a wide tolerance because of one shoe',
    need >= 150 && !again.flood && spreadOf(map, again.tol) < SPREAD && readShare(hist, again.tol) > 0.6 && wide.tol > 120 && !wide.model, { need, again, spread: spreadOf(map, again.tol), wide });
}
// 7) 바뀐 방법이 저장되고, 읽는 색을 바꾼 퍽도 같은 퍽으로 알아본다 (스틱 차례의 '퍽을 빼세요', 대기 원의 '다른 물체')
{
  const sc = { floor: [140, 104, 74], puck: { top: [28, 29, 32], side: [22, 22, 25], logo: { k: 0.72, c: [206, 204, 200] }, r: 11 } }, r = register(sc);
  const save = (m) => sanitizeSettings({ ...structuredClone(DEFAULT_SETTINGS), puckModel: m }).puckModel, kept = save({ ...r.next, rgb: true }), odd = save({ ...r.next, rgb: 'yes', was: { r: 1, g: 'x' } });
  const blue = { r: 24, g: 52, b: 90 }, idle = (sample) => decideIdle({ registered: true, puckInCircle: false, sample, model: r.next, tol: 40 });
  check('PC7 the choice is saved, and a puck read by another color is still known as the same puck',
    kept.rgb === true && kept.was.r === r.s.r && !('rgb' in odd) && !('was' in odd) && makeMatcher(blue, 50).chroma && !makeMatcher({ ...blue, rgb: true }, 50).chroma
    && !colorsTooClose(r.s, r.next) && looksLike(r.s, kept) && !looksLike({ ...r.s, r: 236, g: 96, b: 24 }, kept) && idle(r.s) === 'refresh' && idle({ ...r.s, r: 236, g: 96, b: 24 }) === 'mismatch', { kept, odd, s: r.s, next: r.next });
}

console.log(bad ? `\nPUCK COLOR: ${bad} FAILED` : '\nPUCK COLOR: ALL PASSED');
process.exit(bad ? 1 : 0);
