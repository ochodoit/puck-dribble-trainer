import { boot } from '../common/boot.js';
import { avg } from '../common/rules.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'shape', title: '모양 따라가기', Game, Look,
  intro: {
    goal: '세모가 가리키는 쪽으로 점을 차례로 지나 모양을 그려요. 60초',
    tips: [['gate', '+3', '점 지나기'], ['shape', '+12', '모양 완성할 때마다'], ['shape', '', '3번 그리면 다음 모양, 반대 방향']],
  },
  lap: ['모양', (g) => g.laps],
  rows: [
    ['지난 점', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['완성한 모양', (g) => g.laps],
    ['가장 빠른 모양', (g, sec) => (g.lapTimes.length ? sec(Math.min(...g.lapTimes), 1) : '-')],
    ['평균 모양', (g, sec) => (g.lapTimes.length ? sec(avg(g.lapTimes), 1) : '-')],
    ['점 하나 평균', (g, sec) => (g.lapTimes.length ? sec(avg(g.lapTimes) / 4, 1) : '-')],
    ['모양 보너스', (g) => g.laps * 4 + '점'],
  ],
});
