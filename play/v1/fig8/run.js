import { boot } from '../common/boot.js';
import { avg } from '../common/rules.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'fig8', title: '8자 드리블', Game, Look,
  intro: {
    goal: '빨간 콘 두 개 사이를 8자로 돌며 파란 원을 지나요. 60초',
    tips: [['gate', '+3', '파란 원 지나기'], ['loop', '+12', '한 바퀴 돌 때마다'], ['cone', '-6', '콘에 닿으면'], ['loop', '', '3바퀴마다 반대로 돌아요']],
  },
  dots: 8,
  lap: ['바퀴', (g) => g.laps],
  rows: [
    ['지난 게이트', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['완주 바퀴', (g) => g.laps],
    ['가장 빠른 바퀴', (g, sec) => (g.lapTimes.length ? sec(Math.min(...g.lapTimes), 1) : '-')],
    ['평균 바퀴', (g, sec) => (g.lapTimes.length ? sec(avg(g.lapTimes), 1) : '-')],
    ['콘 충돌', (g) => g.hits],
    ['바퀴 보너스', (g) => g.laps * 4 + '점'],
  ],
});
