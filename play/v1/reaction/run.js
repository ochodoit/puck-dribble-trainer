import { boot } from '../common/boot.js';
import { avg } from '../common/rules.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'reaction', title: '반응 타겟', Game, Look,
  intro: {
    goal: '파란 타겟이 나타나면 바로 출발해 찍어요. 60초',
    tips: [['target', '1~10', '빨리 출발할수록 큰 점수'], ['target', '', '찍으면 바로 다음 타겟']],
  },
  dots: 0,
  lap: ['반응', (g) => (g.lastRt == null ? '-' : g.lastRt.toFixed(2) + '초')],
  rows: [
    ['찍은 타겟', (g) => g.touches],
    ['빠른 반응 연속', (g) => g.bestCombo],
    ['평균 반응', (g, sec) => (g.times.length ? sec(avg(g.times), 2) : '-')],
    ['가장 빠른 반응', (g, sec) => (g.times.length ? sec(Math.min(...g.times), 2) : '-')],
    ['0.4초 안', (g) => g.fast],
    ['평균 이동', (g, sec) => (g.travel.length ? sec(avg(g.travel), 2) : '-')],
    ['한 번 최고', (g) => g.bestPts + '점'],
  ],
});
