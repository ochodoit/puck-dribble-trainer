import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'widths', title: '네 가지 폭', Game, Look,
  intro: {
    goal: '좌우 파란 구역을 번갈아 찍어요. 15초마다 넓어져요. 60초',
    tips: [['zone', '+3', '구역 찍기'], ['x2', '6점', '빠르게 오가면 불꽃']],
  },
  dots: 4,
  hint: (g) => (g.outT > 0.8 ? '구역 높이 안에서!' : ''),
  rows: [
    ['찍기', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['초당', (g) => (g.touches / g.dur).toFixed(1)],
    ['폭 1', (g) => g.sets[0]],
    ['폭 2', (g) => g.sets[1]],
    ['폭 3', (g) => g.sets[2]],
    ['폭 4', (g) => g.sets[3]],
  ],
});
