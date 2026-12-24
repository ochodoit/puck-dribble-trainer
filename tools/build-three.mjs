// three.js 에서 우리 게임 화면(play/v1)이 쓰는 것만 골라 한 파일로 줄인다 (전송량 260KB -> 134KB, 2026-12-23)
// play/v1 에서 새 THREE.이름 을 쓰기 시작했으면 다시 만든다. three 원본(0.170.0)은 저장소에 두지 않는다: npm pack three@0.170.0 으로 받아 푼 폴더를 넘긴다
// 쓰는 법: node tools/build-three.mjs <three 폴더>   (esbuild 는 npx 가 불러 온다)
import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), V1 = join(ROOT, 'play/v1'), SRC = resolve(process.argv[2] || '');
export const usedNames = () => {
  const names = new Set();
  for (const d of readdirSync(V1)) for (const f of readdirSync(join(V1, d)).filter((x) => x.endsWith('.js')))
    for (const m of readFileSync(join(V1, d, f), 'utf8').matchAll(/THREE\.([A-Za-z]\w*)/g)) names.add(m[1]);
  return [...names].sort();
};
if (process.argv[2]) {
  const entry = join(SRC, '_puck-entry.js');
  writeFileSync(entry, `export { ${usedNames().join(', ')} } from './build/three.module.js';\nexport { RoomEnvironment } from './examples/jsm/environments/RoomEnvironment.js';\nexport { TessellateModifier } from './examples/jsm/modifiers/TessellateModifier.js';\n`);
  execFileSync('npx', ['--yes', 'esbuild@0.28.1', entry, '--bundle', '--minify', '--format=esm', '--target=es2022', '--legal-comments=inline', `--alias:three=${join(SRC, 'build/three.module.js')}`, `--outfile=${join(ROOT, 'src/vendor/three/three.js')}`], { stdio: 'inherit', shell: process.platform === 'win32' });
  rmSync(entry);
}
