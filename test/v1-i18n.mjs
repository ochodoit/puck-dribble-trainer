// 새 게임 화면(play/v1/) 글자 번역 검사 (2026-12-22): 화면에 뜰 수 있는 한국어가 영어, 일본어 사전(src/v1-i18n.js)에 모두 있는지
// 쓰는 법: node test/v1-i18n.mjs  (빠진 문구가 있으면 목록을 보이고 1로 끝남)
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trV1, V1_ROWS } from '../src/v1-i18n.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const H = /[\uAC00-\uD7A3]/;
// 화면에 붙지 않는 시안용 글자 (설명 카드, 크기 비교 단추: run.js 의 $() 가 빈 요소를 돌려준다), 이어 붙이는 조각
const SKIP = new Set(['퍽 크기 1.3배 (지금 게임과 비교)', '지금 게임 크기로 보는 중 (1.3배로)', '초', '분', '점', '번', '개', '배', '방향으로']);
// 게임이 숫자를 붙여 만드는 글자: 실제로 뜨는 꼴로 시험
const SAMPLES = ['12연속', '연속 5', '3세트', '12시 방향으로', '9시', '0.32초', '1점', '2점', '2배', '45초 끝', '2분 끝', '별 3개 달성!', '별 2개까지 30점 더!',
  '별 1개까지 5번 더!', '내 최고 120점까지 20점', '내 최고 기록 경신 +15', '빨간 퍽 2개가 둘로 갈라집니다', '코인 2배', '마지막 10초', '0.4초 안',
  '좌우 파란 구역을 번갈아 찍어요. 20초마다 넓어져요. 2분', '30초 훈련 3개! 진한 파란 칸을 차례로 찍어요', '30초마다 박스가 옮겨 가요', '좌우로 드리블하며 코인은 줍고, 빨간 퍽은 피해요. 1분'];

export function checkV1I18n() {
const logs = [];
const found = new Map();
const add = (s, where) => { s = s.trim(); if (!H.test(s) || SKIP.has(s) || s.includes('<')) return; if (!found.has(s)) found.set(s, where); };
const games = readdirSync(join(ROOT, 'play/v1'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
for (const g of games) {
  for (const f of ['index.html', 'run.js', 'game.js', 'intro.js']) {
    let s = readFileSync(join(ROOT, 'play/v1', g, f), 'utf8');
    if (f.endsWith('.js')) {
      s = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
      if (f === 'run.js') s = s.replace(/const CARDS = \[[\s\S]*?\n\];/, ''); // 시안 설명 카드 (화면에 없음)
      for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) add((m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, '7'), `${g}/${f}`);
    } else {
      const body = s.slice(s.indexOf('<body'));
      for (const m of body.matchAll(/>([^<>]+)</g)) add(m[1], `${g}/${f}`);
      for (const m of body.matchAll(/(?:aria-label|title|alt)="([^"]+)"/g)) add(m[1], `${g}/${f}`);
    }
  }
}
for (const s of SAMPLES) found.set(s, '(숫자 붙인 꼴)');

let bad = 0;
for (const hl of ['en', 'ja']) {
  for (const [s, where] of found) {
    const t = trV1(s, hl);
    if (t == null || H.test(t)) { bad++; logs.push(`FAIL ${hl} 번역 없음: "${s}"  [${where}]`); }
  }
}
// 사전 자체: 키마다 영어, 일본어가 다 있고 {n} 자리가 맞는지
for (const [ko, en, ja] of V1_ROWS) {
  const need = new Set((ko.match(/\{\d\}/g) || []).map((x) => x[1]));
  for (const [hl, v] of [['en', en], ['ja', ja]]) {
    if (!v) { bad++; logs.push(`FAIL ${hl} 빈 값: "${ko}"`); continue; }
    for (const i of (v.match(/\{(\d)#?\}/g) || []).map((x) => x[1])) if (!need.has(i)) { bad++; logs.push(`FAIL ${hl} 없는 자리 {${i}}: "${ko}"`); }
  }
}
logs.push(bad ? `FAIL v1-i18n: ${bad} missing game-screen translations` : `PASS v1-i18n: game screens (play/v1) have English and Japanese for all ${found.size} phrases`);
return { bad, logs };
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const { bad, logs } = checkV1I18n();
  for (const l of logs) console.log(l);
  process.exit(bad ? 1 : 0);
}
