import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'n2w', title: '좁게 넓게', Game, Look,
  intro: {
    goal: '진한 파란 칸을 차례로 찍어요. 좁게 세 번, 넓게 한 번. 60초',
    tips: [['cells', '+2', '칸 찍기'], ['x2', '4점', '빠르게 이어 가면 불꽃']],
  },
  rows: [
    ['찍은 칸', (g) => g.touches],
    ['최고 연속', (g) => g.bestCombo],
    ['초당', (g) => (g.touches / g.dur).toFixed(1)],
    ['좁게', (g) => g.sets[0]],
    ['넓게', (g) => g.sets[1]],
    ['세트', (g) => g.setsDone],
  ],
});
