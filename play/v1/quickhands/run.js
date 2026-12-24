import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'quickhands', title: '퀵 핸즈', Game, Look,
  intro: {
    goal: '파란 박스 안에서 퍽을 좌우로 빠르게! 60초',
    tips: [['zone', '+2', '방향 바꿀 때마다'], ['x2', '4점', '빠르게 치면 불꽃'], ['zone', '', '20초마다 박스가 옮겨 가요']],
  },
  hint: (g) => (!g.inBox && g.t - g.box.moveAt > 1.2 ? '박스 안으로!' : ''),
  rows: [
    ['터치', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['초당', (g) => (g.touches / g.dur).toFixed(1)],
    ['3시', (g) => g.sets[0]],
    ['12시', (g) => g.sets[1]],
    ['9시', (g) => g.sets[2]],
  ],
});
