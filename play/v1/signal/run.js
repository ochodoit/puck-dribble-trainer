import { boot } from '../common/boot.js';
import { avg } from '../common/rules.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'signal', title: '신호 출발', Game, Look,
  intro: {
    goal: '신호가 뜨면 빠르게 찍고 가운데로 돌아와요. 60초',
    tips: [['target', '3~30', '빨리 출발할수록 큰 점수'], ['ring', '', '돌아와야 다음 신호'], ['ring', '', '신호 전에 나가면 다시 기다려요']],
  },
  dots: 0,
  lap: ['반응', (g) => (g.lastRt == null ? '-' : g.lastRt.toFixed(2) + '초')],
  rows: [
    ['찍은 신호', (g) => g.touches],
    ['빠른 반응 연속', (g) => g.bestCombo],
    ['평균 반응', (g, sec) => (g.times.length ? sec(avg(g.times), 2) : '-')],
    ['가장 빠른 반응', (g, sec) => (g.times.length ? sec(Math.min(...g.times), 2) : '-')],
    ['0.4초 안', (g) => g.fast],
    ['성급한 출발', (g) => g.early],
    ['한 번 최고', (g) => g.bestPts + '점'],
  ],
});
