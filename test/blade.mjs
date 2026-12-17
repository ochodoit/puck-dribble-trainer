// 테이프 감은 스틱 날 찾기 (src/blade.js, SecondEye.look) 시험. Node 만으로: node test/blade.mjs
import { SecondEye } from '../src/second-eye.js';
import { tapeReadable } from '../src/blade.js';
let failed = false;
const ok = (c, name, info) => { console.log(`${c ? 'PASS' : 'FAIL'} ${name}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); if (!c) failed = true; };
const W = 240, H = 130, FLOOR = [205, 200, 192], mapping = { toUV: (x, y) => [x / W, y / H], toPx: (u, v) => [u * W, v * H] };
const quad = [[10, 6], [230, 6], [230, 124], [10, 124]], puckModel = { r: 62, g: 78, b: 65, area: Math.PI * 36 };
const TAPE = { blue: [20, 52, 105], orange: [200, 90, 25], purple: [90, 45, 120], green: [20, 110, 50] };
/** 날(테이프), 검은 자루, 퍽, 그림자를 그린다. mix: 번져서 바닥색과 섞인 정도 */
function shot({ tape = 'blue', blade = null, puck = null, shade = null, mix = 1, seed = 7, extra = null }) {
  const d = new Uint8ClampedArray(W * H * 4), T = typeof tape === 'string' ? TAPE[tape] : tape; let s = seed; const noise = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s % 9) - 4; };
  const on = (x, y, a, b, wid) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), q = ((x - a[0]) * dx + (y - a[1]) * dy) / l; return q >= 0 && q <= l && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / l <= wid / 2; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = FLOOR; const p = (y * W + x) * 4;
    if (shade && Math.hypot(x - shade[0], y - shade[1]) < shade[2]) c = c.map((v) => v * 0.6);
    if (extra && Math.hypot(x - extra[0], y - extra[1]) < 7) c = extra[2];
    if (blade) {
      const { heel, tip, wid = 6 } = blade, up = [heel[0] + (heel[0] - tip[0]) * 0.2, heel[1] - 50];
      if (on(x, y, up, heel, 4)) c = [30, 30, 32]; else if (on(x, y, heel, tip, wid)) c = T.map((v, i) => v * mix + c[i] * (1 - mix));
    }
    if (puck && Math.hypot(x - puck[0], y - puck[1]) < 6) c = [62, 78, 65];
    for (let q = 0; q < 3; q++) d[p + q] = c[q] + noise();
    d[p + 3] = 255;
  }
  return [{ roi: { x0: 0, y0: 0, sx: 1, sy: 1, W, H, data: d }, bgY: null, bgUnk: null }, { floor: { mapping, quad }, puck: puck ? { x: puck[0], y: puck[1] } : null, puckCandidates: [] }];
}
const set = (t) => { const c = typeof t === 'string' ? TAPE[t] : t; return { puckModel, stickModel: { r: c[0], g: c[1], b: c[2], area: 150 } }; };
const look = (o, eye = new SecondEye({ net: {} }), t = 1000) => eye.look(...shot(o), set(o.tape || 'blue'), t);
const off = (b, { heel, tip }) => b ? +Math.hypot(b.x - (heel[0] + tip[0]) / 2, b.y - (heel[1] + tip[1]) / 2).toFixed(1) : 99;
const turn = (b, { heel, tip }) => { if (!b) return 90; let a = Math.abs(Math.atan2(b.dy, b.dx) - Math.atan2(tip[1] - heel[1], tip[0] - heel[0])) * 180 / Math.PI % 180; return +Math.min(a, 180 - a).toFixed(1); };

{ // 1) 여러 색, 여러 방향
  const r = []; for (const tape of Object.keys(TAPE)) for (const blade of [{ heel: [120, 60], tip: [100, 84] }, { heel: [90, 62], tip: [124, 72] }, { heel: [160, 60], tip: [160, 90] }]) { const b = look({ tape, blade }); r.push([tape, off(b, blade), turn(b, blade)]); }
  ok(r.every((q) => q[1] < 4 && q[2] < 8), 'B1 the taped blade is found with its middle and direction, in four colours and three directions', r);
}
{ // 2) 번져서 옅어진 날, 옆으로 서서 가는 날
  const blade = { heel: [120, 60], tip: [104, 86] }, a = look({ blade, mix: 0.35 }), thin = { ...blade, wid: 2 }, b = look({ blade: thin });
  ok(off(a, blade) < 5 && off(b, blade) < 5, 'B2 a blade blurred into the floor (35% tape) or turned edge-on (2 px) is still found', { blurred: off(a, blade), thin: off(b, blade) });
}
{ // 3) 날이 없으면 없다고: 퍽, 그림자, 검은 물건만 있을 때
  const r = [look({ puck: [100, 60] }), look({ puck: [100, 60], shade: [150, 70, 25] }), look({ extra: [60, 90, [25, 25, 28]] })];
  ok(r.every((b) => b === null), 'B3 no blade: the puck, a shadow or a black object is not called a blade');
}
{ // 4) 퍽이 날을 둘로 끊어도 한 날
  const blade = { heel: [100, 60], tip: [134, 72] }, b = look({ blade, puck: [117, 66] }); ok(off(b, blade) < 4 && b.len > 24, 'B4 a puck in front of the blade does not cut it in two', { off: off(b, blade), len: b?.len });
}
{ // 5) 색기가 없는 테이프는 예전 방식에 맡긴다
  const blade = { heel: [120, 60], tip: [104, 86] }; ok([[30, 30, 32], [235, 235, 235], [120, 120, 122]].every((tape) => look({ tape, blade }) === null), 'B5 black, white and grey tape are left to the older way (null)');
}
{ // 5-2) 등록할 때 알려 줄 테이프 색
  const t = (r, g, b) => tapeReadable({ r, g, b }, { r: 205, g: 200, b: 192 }); ok(Object.values(TAPE).every((c) => t(...c)) && !t(30, 30, 32) && !t(235, 235, 235) && !t(120, 120, 122), 'B5b coloured tape is called readable; black, white and grey are not');
}
{ // 5-3) 색 있는 바닥(나무, 잔디): 흰 테이프는 새 방식으로 안 읽는다 (회색 바지나 신발과 색기가 같다). 파란 테이프는 읽는다
  const wood = { r: 136, g: 93, b: 56 }, turf = { r: 111, g: 125, b: 68 }, blue = { r: 20, g: 52, b: 105 };
  ok([wood, turf].every((f) => !tapeReadable({ r: 202, g: 186, b: 185 }, f) && !tapeReadable({ r: 60, g: 60, b: 62 }, f) && tapeReadable(blue, f)), 'B5c on a coloured floor white and grey tape are still left to the older way, blue tape is read');
}
{ // 6) 영역 밖의 같은 색 물건보다 영역 안의 날
  const blade = { heel: [120, 60], tip: [104, 86] }, b = look({ blade, extra: [2, 60, TAPE.blue] }); ok(off(b, blade) < 4, 'B6 something of the tape colour outside the area is ignored', off(b, blade));
}
{ // 7) 같은 장을 두 번 세지 않는다: look 을 부른 뒤 같은 결과로 step 이 다시 만들지 않는다
  const eye = new SecondEye(), [v, r] = shot({ blade: { heel: [120, 60], tip: [104, 86] }, puck: [60, 60] }), s = set('blue'); eye.look(v, r, s, 1000); const shotOne = eye.shot; eye.step(v, r, s, { state: 'lost', pos: null }, 1000);
  ok(eye.shot === shotOne, 'B7 one camera frame is read once even when both the blade and the puck are checked');
}
process.exit(failed ? 1 : 0);
