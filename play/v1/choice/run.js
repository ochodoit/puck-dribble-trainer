import { boot } from '../common/boot.js';
import { avg } from '../common/rules.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'choice', title: '진짜 타겟', Game, Look,
  intro: {
    goal: '흰 점이 있는 진짜 타겟만 찍어요. 60초',
    tips: [['target', '1~10', '진짜, 빨리 출발할수록 크게'], ['decoy', '-3', '가짜에 닿으면']],
  },
  dots: 0,
  lap: ['반응', (g) => (g.lastRt == null ? '-' : g.lastRt.toFixed(2) + '초')],
  rows: [
    ['찍은 타겟', (g) => g.touches],
    ['빠른 반응 연속', (g) => g.bestCombo],
    ['평균 반응', (g, sec) => (g.times.length ? sec(avg(g.times), 2) : '-')],
    ['가장 빠른 반응', (g, sec) => (g.times.length ? sec(Math.min(...g.times), 2) : '-')],
    ['0.4초 안', (g) => g.fast],
    ['가짜 터치', (g) => g.wrong],
    ['한 번 최고', (g) => g.bestPts + '점'],
  ],
});
