import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'wide', title: '와이드 드리블', Game, Look,
  intro: {
    goal: '20초 훈련 3개! 진한 파란 칸을 차례로 찍어요',
    tips: [['cells', '+3', '칸 찍기'], ['x2', '6점', '빠르게 이어 가면 불꽃'], ['ring', '', '훈련 사이엔 가운데 원에 잠깐']],
  },
  hint: (g) => (g.outT > 0.8 ? '칸 높이 안에서!' : ''),
  rows: [
    ['찍은 칸', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['초당', (g) => (g.touches / g.dur).toFixed(1)],
    ['훈련 1', (g) => g.sets[0]],
    ['훈련 2', (g) => g.sets[1]],
    ['훈련 3', (g) => g.sets[2]],
    ['세트', (g) => g.setsDone],
  ],
});
