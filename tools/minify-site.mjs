// 배포할 폴더의 JS 와 CSS 에서 주석과 공백을 뺀다. 저장소의 파일은 그대로 두고, GitHub 배포(pages.yml)가 _site 에만 돌린다.
// 이름은 모듈 안의 것만 줄인다 (파일을 합치지 않으므로 주소와 import 는 그대로). 모두 줄인 뒤에만 덮어써서, 중간에 실패하면 원래 파일이 남는다
// 쓰는 법: node tools/minify-site.mjs <폴더>
import { cpSync, mkdtempSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';

const ESBUILD = 'esbuild@0.28.1';
const dir = resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('폴더를 적어 주세요: node tools/minify-site.mjs _site');
const files = readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.(js|css)$/.test(f) && !f.split(sep).includes('vendor'));
const size = (d) => files.reduce((n, f) => n + statSync(join(d, f)).size, 0), before = size(dir);
const out = mkdtempSync(join(tmpdir(), 'min-')), win = process.platform === 'win32';
execFileSync('npx', ['--yes', ESBUILD, ...files.map((f) => `./${f.split(sep).join('/')}`), '--minify', '--charset=utf8', '--target=esnext', '--log-level=warning', '--outbase=.', `--outdir=${relative(dir, out) || out}`], { cwd: dir, stdio: 'inherit', shell: win });
if (files.some((f) => !statSync(join(out, f)).size)) throw new Error('빈 파일이 나왔습니다');
cpSync(out, dir, { recursive: true });
console.log(`${files.length}개: ${(before / 1024).toFixed(0)}KB -> ${(size(dir) / 1024).toFixed(0)}KB`);
