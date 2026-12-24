import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'shuttle', title: '좁은 왕복', Game, Look,
  intro: {
    goal: '진한 파란 구역을 왼쪽부터 번갈아 찍어요. 60초',
    tips: [['zone', '+2', '구역 안쪽 선 넘기'], ['x2', '4점', '빠르게 오가면 불꽃']],
  },
  hint: (g) => (g.outT > 0.8 ? '구역 높이 안에서!' : ''),
  rows: [
    ['찍기', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['초당', (g) => (g.touches / g.dur).toFixed(1)],
    ['왼쪽', (g) => g.sets[0]],
    ['오른쪽', (g) => g.sets[1]],
    ['최고 왕복', (g, sec) => (g.bestLap ? sec(g.bestLap, 2) : '-')],
  ],
});
