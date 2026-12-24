import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'coinrun', title: '코인 모으기', Game, Look,
  intro: {
    goal: '코인을 줍고, 튕기며 도는 빨간 퍽은 피해요. 90초',
    tips: [['coin', '+10', '이어서 주우면 더 커져요'], ['red', '-20', '빨간 퍽에 닿으면'], ['x2', '2배', '마지막 10초 코인']],
  },
  up: true,
  rows: [
    ['코인', (g) => g.coins],
    ['최고 연속', (g) => g.bestCombo],
    ['부딪힘', (g) => g.hits],
  ],
});
