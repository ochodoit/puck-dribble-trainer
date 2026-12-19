// 여섯 상태 판단 모의 시험: 정해 둔 움직임을 30fps 로 흘려 넣고 상태가 맞는지 본다 (R = 4px, 판 = 400x300 px, uv = px / 판 크기)
import { PuckState } from '../src/puck-state.js';
const R = 4, W = 400, H = 300, dt = 1000 / 30; let fail = 0;
const P = (x, y) => { const p = [x, y]; p.uv = [x / W, y / H]; return p; };
const blade = (x, y) => ({ heel: [x - 10, y + 2], tip: [x + 10, y - 2] });
function run(name, frames, check) {
  const s = new PuckState(R); s.seed(frames[0].p[0], frames[0].p[1], 0); const out = [];
  frames.forEach((f, i) => out.push(s.step(f.p ? P(...f.p) : null, f.b ? blade(...f.b) : null, i * dt)));
  const why = check(out); const ok = why === true; if (!ok) fail++;
  console.log((ok ? '통과 ' : '실패 ') + name + (ok ? '' : ' : ' + why) + '\n     ' + out.map((q) => ({ visible: 'V', blade: 'B', hidden: 'H', outside: 'O', searching: 'S', reacquire: 'R' })[q]).join(''));
}
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// 1. 퍽을 날로 덮고 끌고 다니기: 보이다가 날 밑으로, 날이 움직이는 동안 날 밑, 날 옆에서 다시 보이면 바로 보임
run('날로 덮고 끌기', [...range(10, (i) => ({ p: [100 + i * 3, 150], b: [100 + i * 3 + 6, 150] })), ...range(20, (i) => ({ p: null, b: [130 + i * 3 + 2, 150] })), ...range(5, (i) => ({ p: [190 + i * 3, 150], b: [190 + i * 3 + 6, 150] }))],
  (o) => o.slice(10, 30).every((q) => q === 'blade') && o[30] === 'visible' || '날 밑 20장 뒤 바로 보임이어야 함');
// 2. 퍽을 멈춰 두고 날만 지나가기: 가려진 동안 날 밑, 날이 지나간 뒤 그 자리에서 다시 보이면 보임
run('멈춘 퍽 위로 날 지나가기', [...range(5, () => ({ p: [200, 150], b: [150, 150] })), ...range(4, (i) => ({ p: null, b: [195 + i * 4, 150] })), ...range(5, () => ({ p: [200, 150], b: [230, 150] }))],
  (o) => o.slice(5, 9).every((q) => q === 'blade') && o[9] === 'visible' || '');
// 3. 판 끝으로 빠르게 나가기: 밖
run('판 오른쪽 끝으로 나가기', [...range(12, (i) => ({ p: [300 + i * 8, 150], b: [100, 150] })), ...range(15, () => ({ p: null, b: [100, 150] }))],
  (o) => o.slice(12).every((q) => q === 'outside') || '밖이어야 함');
// 4. 판 가운데에서 날과 멀리 떨어져 사라짐(발 등): 다른 것에 가림, 오래면 찾는 중
run('가운데에서 다른 것에 가림', [...range(5, (i) => ({ p: [200 + i, 150], b: [80, 80] })), ...range(30, () => ({ p: null, b: [80, 80] }))],
  (o) => o[5] === 'hidden' && o[34] === 'searching' || '가림 뒤 찾는 중이어야 함');
// 5. 가려진 동안 엉뚱한 곳에 한 장 나타난 것: 바로 받지 않음
run('가려진 동안 먼 곳 한 장', [...range(5, () => ({ p: [200, 150], b: [205, 150] })), ...range(3, () => ({ p: null, b: [205, 150] })), { p: [50, 40], b: [205, 150] }, ...range(3, () => ({ p: null, b: [205, 150] })), ...range(3, () => ({ p: [208, 150], b: [215, 150] }))],
  (o) => o[8] === 'reacquire' && o[9] === 'blade' && o.slice(12).every((q) => q === 'visible') || '먼 한 장은 다시 찾음, 그 뒤 날 밑');
// 6. 먼 곳에 퍽이 정말 있으면 3장 이어서 보고 받음
run('먼 곳에서 3장 이어 봄', [...range(5, () => ({ p: [200, 150], b: [205, 150] })), ...range(3, () => ({ p: null, b: [205, 150] })), ...range(5, (i) => ({ p: [60 + i * 2, 60], b: [205, 150] }))],
  (o) => o[8] === 'reacquire' && o[9] === 'reacquire' && o[10] === 'visible' || '3장째에 보임');
// 7. 날이 퍽을 빠르게 쳐서 보냄: 날 옆에서 사라졌다가 날 앞쪽 멀리서 보임 -> 3장 안에 보임
run('날로 쳐 보내기', [...range(6, (i) => ({ p: [150, 150], b: [140 + i * 2, 150] })), ...range(2, () => ({ p: null, b: [152, 150] })), ...range(6, (i) => ({ p: [180 + i * 12, 150], b: [156, 150] }))],
  (o) => o.slice(6, 8).every((q) => q === 'blade') && o.slice(10).every((q) => q === 'visible') || '쳐 보낸 뒤 3장 안에 보임');
// 8. 날이 사라지면(화면에서 스틱이 빠짐) 날 밑은 곧 찾는 중
run('날 밑인데 스틱도 안 보임', [...range(5, () => ({ p: [200, 150], b: [205, 150] })), ...range(15, () => ({ p: null, b: null }))],
  (o) => o[5] === 'blade' && o[19] === 'searching' || '');
// 9. 빠른 드리블(한 장에 6R 움직임)은 계속 보임
run('빠른 드리블 (날이 퍽을 따라감)', range(30, (i) => ({ p: [200 + 100 * Math.sin(i / 3), 150 + 20 * Math.cos(i / 3)], b: [206 + 100 * Math.sin(i / 3), 150 + 20 * Math.cos(i / 3)] })),
  (o) => o.every((q) => q === 'visible') || '계속 보임이어야 함');
run('멈춘 퍽을 세게 치기 (날 한 장 5R, 퍽 한 장 10R)', [...range(5, (i) => ({ p: [100, 150], b: [12 + i * 20, 150] })), ...range(10, (i) => ({ p: [140 + i * 40, 150], b: [112 + i * 8, 150] }))].filter((f) => f.p[0] < 390),
  (o) => o.every((q) => q === 'visible') || '계속 보임이어야 함');
run('천천히 움직이던 퍽을 엉뚱한 곳으로 갈아탐', [...range(8, (i) => ({ p: [200 + i, 150], b: [100, 80] })), ...range(4, () => ({ p: [60, 250], b: [100, 80] })), ...range(3, () => ({ p: [208, 150], b: [100, 80] }))],
  (o) => o[8] === 'reacquire' && o[9] === 'reacquire' || '엉뚱한 곳 첫 두 장은 다시 찾음(판정 안 씀)이어야 함');
// 12. 판 끝에 멈춘 퍽을 날로 덮었다가 안쪽으로 가져옴: 밖이 아니라 날 밑
run('판 끝에서 날로 덮기', [...range(5, () => ({ p: [392, 150], b: [370, 150] })), ...range(10, (i) => ({ p: null, b: [388 - i, 150] })), ...range(5, (i) => ({ p: [370 - i * 3, 150], b: [376 - i * 3, 150] }))],
  (o) => o.slice(5, 15).every((q) => q === 'blade') && o[15] === 'visible' || '날 밑이어야 함');
console.log(fail ? '실패 ' + fail : '모두 통과'); process.exitCode = fail ? 1 : 0;
