import { boot } from '../common/boot.js';
import { Game } from './game.js';
import { Look } from './look.js';

boot({
  name: 'arcade', title: '아케이드', Game, Look,
  intro: {
    goal: '좌우로 드리블하며 코인은 줍고, 빨간 퍽은 피해요. 45초',
    tips: [['coin', '+10', '코인 줍기'], ['red', '-3', '빨간 퍽에 닿으면'], ['me', '+1', '좌우로 한 번 칠 때마다']],
    start: '퍽을 아래쪽 파란 원에 두면 시작',
  },
  goal: true, up: true, combo: false,
  rows: [
    ['코인', (g) => g.coins],
    ['좌우 터치', (g) => g.touches],
    ['부딪힘', (g) => g.hits],
  ],
});
