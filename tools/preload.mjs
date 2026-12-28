// '미리 받기' 목록 (2026-12-28): 코드가 여러 단계로 이어져 있으면(run -> boot -> view -> three) 단계마다 인터넷 왕복을 기다린다. 목록이 있으면 한꺼번에 받는다.
// 실제 import 를 읽어 만들고 tools/build-site.mjs 가 게임 첫 화면(/play/ 세 언어)과 새 게임 화면 13쪽(play/v1/<게임>/)에 넣는다. 손으로 고치지 않는다.
// 홈의 TV(src/home-tv.js)도 13쪽의 목록을 읽어 파일을 먼저 받아 둔다. 낡으면 시험(site-check SEO1)이 알려 준다
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const IMPORT = /^\s*(?:import|export)\s[^;]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm;

/** 이 파일에서 이어지는 정적 import 모두 (자기 자신은 빼고, 가까운 것부터). 누를 때 받는 import() 는 넣지 않는다 */
export function deps(entry) {
  const seen = new Set([entry]);
  for (const f of seen) for (const m of read(f).matchAll(IMPORT)) {
    const t = posix.normalize(posix.join(posix.dirname(f), m[1] || m[2]));
    if (!existsSync(join(ROOT, t))) throw new Error(`${f}: 없는 파일 ${t}`);
    seen.add(t);
  }
  seen.delete(entry);
  return [...seen];
}

const START = '<!-- preload:start -->', END = '<!-- preload:end -->';
/** 게임 첫 화면: main.js 와 그 아래 모두, 영어와 일본어는 그 언어 사전도. 주소는 script 와 같이 <base href="/"> 기준 (itch.io 판도 그대로 맞는다) */
export function playPreload(html, lang) {
  const list = ['src/main.js', ...deps('src/main.js'), ...(lang === 'ko' ? [] : [`src/i18n-${lang}.js`])];
  const i = html.indexOf(START), j = html.indexOf(END);
  if (i < 0 || j < i) throw new Error('play/index.html: preload 자리 없음');
  return html.slice(0, i + START.length) + '\n  ' + list.map((f) => `<link rel="modulepreload" href="${f}" />`).join('') + '\n  ' + html.slice(j);
}

export const V1_GAMES = readdirSync(join(ROOT, 'play/v1'), { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(ROOT, 'play/v1', d.name, 'run.js'))).map((d) => d.name);
/** 새 게임 화면 한 쪽: 코드는 modulepreload, 처음부터 보이는 퍽 그림은 preload (three 가 CORS 로 받아서 crossorigin 이 같아야 한 번만 받는다) */
export function v1Page(name) {
  const dir = `play/v1/${name}`, html = read(`${dir}/index.html`).replace(/<link rel="(?:modulepreload|preload)"[^>]*>\n/g, ''), at = '<link rel="stylesheet" href="../common/screen.css">\n';
  if (!html.includes(at)) throw new Error(`${dir}/index.html: screen.css 줄 없음`);
  const rel = (f) => { const r = posix.relative(dir, f); return r.startsWith('.') ? r : './' + r; }, items = /static items = \[([^\]]*)\]/.exec(read(`${dir}/look.js`))?.[1].match(/\w+/g) || [];
  const links = [...deps(`${dir}/run.js`).map((f) => `<link rel="modulepreload" href="${rel(f)}">`), ...['me', ...items].map((k) => `<link rel="preload" as="image" href="../common/assets/${k}.webp" crossorigin="anonymous">`)];
  return html.replace(at, () => at + links.join('\n') + '\n');
}
