// 새 게임 화면 13개의 규칙(play/v1/<이름>/game.js)이 바뀌지 않았는지: 같은 난수로 자동 조종을 시켜 점수를 저장해 둔 값과 견준다. 화면 없이 몇 초
// 사용: node test/v1-rules.mjs            (규칙을 일부러 바꿨으면 node test/v1-rules.mjs --save 로 새 값을 저장하고 test/v1-rules.json 을 함께 커밋)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), V1 = join(HERE, '../play/v1'), SAVED = join(HERE, 'v1-rules.json');

export async function playV1() {
  const loc = globalThis.location, rnd = Math.random;
  globalThis.location ??= { search: '' };
  let seed = 1;
  Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try {
    const { fly } = await import('./v1-pilots.js'), { V1_SCALE } = await import('../src/game.js'), out = {};
    for (const name of readdirSync(V1).filter((d) => d !== 'common').sort()) {
      const { Game } = await import(`../play/v1/${name}/game.js`), game = new Game(), rounds = [];
      fly({ name, game });
      for (let s = 1; s <= 6; s++) {
        seed = s * 7919; game.unit = Game.unit; game.reset();
        for (let i = 0; game.phase !== 'end' && i < 60 * 200; i++) { game.idle = 9; game.step(s % 2 ? 1 / 60 : 1 / 30); game.events.length = 0; }
        rounds.push([game.phase === 'end' ? game.score : 'stuck', game.touches, game.bestCombo, game.hits, game.stars()].join('/'));
      }
      out[name] = { k: Game.k, rounds };
    }
    return { out, V1_SCALE };
  } finally { Math.random = rnd; if (!loc) delete globalThis.location; }
}

/** 이름표는 src/main.js V1_NAME 의 반대 */
const MODE = { arcade: 'arcade', coinrun: 'collect', quickhands: 'quick', shuttle: 'shuttle', widths: 'widths', n2w: 'n2w', wide: 'wide', reaction: 'reaction', signal: 'signal', choice: 'choice', fig8: 'figure8', fig8v: 'figure8v', shape: 'shape' };
export async function checkV1Rules(save = false) {
  const { out, V1_SCALE } = await playV1();
  if (save) writeFileSync(SAVED, JSON.stringify(out, null, 1) + '\n');
  const want = JSON.parse(readFileSync(SAVED, 'utf8')), bad = Object.keys(want).filter((g) => JSON.stringify(want[g]) !== JSON.stringify(out[g]));
  const scale = Object.keys(out).filter((g) => (V1_SCALE[MODE[g]] ?? 1) !== out[g].k); // 보이는 점수 배율은 랭킹과 같아야 한다
  const ok = !bad.length && !scale.length && Object.keys(out).length === 13;
  return { ok, log: ok ? 'PASS v1-rules: 13 game screens play out exactly as saved, and their score scale matches the ranking' : `FAIL v1-rules: ${bad.map((g) => `${g} ${JSON.stringify(want[g].rounds)} -> ${JSON.stringify(out[g]?.rounds)}`).join('; ')}${scale.length ? ` scale ${scale}` : ''}` };
}
if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const { ok, log } = await checkV1Rules(process.argv.includes('--save'));
  console.log(log); process.exit(ok ? 0 : 1);
}
