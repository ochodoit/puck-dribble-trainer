// itch.io 에 올리는 손님 판 묶음 만들기.
//   node tools/build-itch.mjs  → dist/itch/ 폴더와 dist/puck-dribble-trainer-itch.zip (dist/ 는 저장소에 올리지 않음)
// 만든 뒤 늘 묶음을 검사한다 (주소가 묶음 밖을 가리키거나 온라인 설정이 남아 있으면 종료 코드 1).
//
// 손님 판 = 가입, 로그인, 랭킹, 커뮤니티 없이 게임만 (src/edition.js 의 ITCH 를 true 로, firebase-config.js 를 null 로).
// 기록은 그 기기에만 남고, 랭킹과 가입은 공식 사이트로 안내한다 (src/main.js setupItch, style.css 의 .itch).
//
// itch.io 는 묶음을 html-classic.itch.zone/html/<번호>/ 아래에 풀어 틀(iframe) 안에서 띄운다. 그래서
//   - 게임 화면의 <base href="/"> 를 빼서 모든 파일을 묶음 안의 상대 주소로 읽고,
//   - 사이트 안내 페이지로 가는 /로 시작하는 링크는 공식 사이트 주소(새 탭)로 바꾼다.
// 언어: 영어가 첫 화면(index.html), 한국어 ko.html, 일본어 ja.html. 세 파일 모두 build-site.mjs 가 만든 게임 화면에서 시작한다
// (먼저 node tools/build-site.mjs 로 게임 화면을 최신으로 만들 것).
import { readFile, writeFile, mkdir, rm, readdir, stat } from 'node:fs/promises';
import { join, normalize, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const OUT = join(ROOT, 'dist', 'itch');
const ZIP = join(ROOT, 'dist', 'puck-dribble-trainer-itch.zip');
const SITE = 'https://puck-trainer.com';
const UTM = 'utm_source=itch.io&utm_medium=game';

// 게임 화면 원본 -> 묶음 안의 파일 이름
const PAGES = [['en/play/index.html', 'index.html'], ['play/index.html', 'ko.html'], ['ja/play/index.html', 'ja.html']];
const ITCH_PAGES = { en: 'index.html', ko: 'ko.html', ja: 'ja.html' }; // src/edition.js 의 ITCH_PAGES 와 같게
// 게임 화면이 쓰는 파일 (src 폴더는 통째로). hero-art 는 결과 공유 카드(src/share-card.js)가 쓴다
const FILES = ['style.css', 'favicon.ico', 'icons/itch-art.png', 'icons/itch-art.webp', 'icons/hero-art.png', 'icons/hero-art.webp', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon.svg', 'img/ice-top.webp'];
// 첫 화면 그림: itch.io 판만 게임 느낌 그림(icons/itch-art, 2026-12-07 ChatGPT 로 그림)으로 바꾼다.
// 공식 사이트는 icons/hero-art 와 style.css 그대로 (아래 ITCH_CSS 는 묶음 안의 style.css 에만 덧붙인다)
const ART = { w: 720, h: 409 };
const ITCH_CSS = `
/* itch.io 판만 (tools/build-itch.mjs 가 덧붙임, 2026-12-26 새 첫 화면에 맞춤) */
/* 카메라 단추가 하나뿐이라(휴대폰을 카메라로 쓰는 것은 공식 사이트에서만) 가로로 긴 한 장으로 */
.itch .sp-btns { grid-template-columns: 1fr; max-width: 440px; }
.itch .sp-card { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 14px; row-gap: 2px; min-height: 0; padding: 14px 44px 14px 14px; }
.itch .sp-card .sp-ic { grid-row: 1 / span 2; }
.itch .sp-card .t { max-width: none !important; margin: 0; padding: 0; }
.itch .sp-card::after { top: 50%; margin-top: -6px; }
/* itch.io 손님은 거의 퍽이 옆에 없다: 카메라 없이 체험하기도 같은 폭의 단추로 */
.itch .trial-start { display: block; max-width: 440px; margin: 8px auto 0; text-align: center; }
.itch #btn-mouse { display: flex; justify-content: center; width: 100%; min-height: 48px; border: 2.5px solid var(--ink); border-radius: 22px; background: #fff; color: var(--ink); font-size: 16px; font-weight: 700; text-decoration: none; }
.itch #btn-mouse:hover { background: #F3F7FB; }
.itch .trial-start-note { margin-top: 6px; }
.itch .sp-steps { justify-content: center; margin-left: auto; margin-right: auto; }
.itch .sp-itch img { width: auto; max-width: min(100%, 440px); max-height: 23vh; margin: 0 auto; }
@media (max-width: 699px) and (max-height: 760px) { .itch .sp-itch img { max-height: 19vh; } }
@media (max-width: 699px) and (min-height: 521px) and (max-height: 620px) { .itch .sp-itch { display: none; } }
/* itch.io 의 틀(960×640)과 낮은 화면: 그림은 왼쪽, 글과 단추는 오른쪽. 한 줄로 쌓으면 단추가 화면 밖으로 밀려 그림만 보였다 */
@media (min-width: 700px) and (max-height: 900px), (min-width: 560px) and (max-height: 520px) {
  .itch .ready { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); column-gap: 36px; align-content: center; width: min(1080px, 100%); padding: 0 36px 10px; text-align: left; }
  .itch .ready > * { grid-column: 2; margin-left: 0; margin-right: 0; }
  .itch .ready > .sp-itch { grid-column: 1; grid-row: 1 / span 20; align-self: center; margin: 0; }
  .itch .sp-itch img { width: 100%; max-width: 100%; max-height: none; }
  .itch .sp-steps { justify-content: flex-start; gap: 6px 14px; }
  .itch .sp-steps li { font-size: 14px; gap: 6px; }
  .itch .sp-steps li::after { display: none; }
}
/* 눕힌 휴대폰: 제목과 단추만 */
@media (min-width: 560px) and (max-height: 520px) {
  .itch .ready { column-gap: 24px; padding: 0 20px 6px; }
  .itch .sp-eyebrow, .itch .ready-sub, .itch .sp-steps, .itch .trial-start-note { display: none !important; }
  .itch .ready-h { max-width: none; font-size: 26px; }
  .itch #btn-mouse { min-height: 44px; }
}
`;
// itch.io 의 HTML 게임 한도: 파일 1,000개, 풀었을 때 200MB (https://itch.io/docs/creators/html5)
const MAX_FILES = 1000, MAX_BYTES = 200 * 1024 * 1024;

/** 공식 사이트 주소 + itch.io 에서 왔다는 표시 (#… 는 맨 뒤에 그대로) */
function siteHref(path) {
  const [p, hash] = path.split('#');
  return `${SITE}${p}${p.includes('?') ? '&' : '?'}${UTM}${hash !== undefined ? `#${hash}` : ''}`;
}

/** 게임 화면 하나를 itch.io 판으로 */
export function itchHtml(html) {
  let h = html.replace(/\r\n/g, '\n');
  const must = (re, what) => { if (!re.test(h)) throw new Error(`게임 화면에 ${what} 이(가) 없습니다`); };
  must(/<base href="\/" \/>\n/, '<base href="/">');
  must(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->/, 'seo:start ~ seo:end');
  h = h.replace(/[ \t]*<base href="\/" \/>\n/, '');
  // 검색 정보(설명, canonical, 언어별 주소, 공유 미리보기, 구조화 데이터)는 빼고 제목만. itch.io 쪽 파일은 검색에 따로 잡히지 않게 noindex
  h = h.replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->/, (block) => {
    const title = /<title>[^<]*<\/title>/.exec(block)?.[0] || '<title>Puck Dribble Trainer</title>';
    return `${title}\n  <meta name="robots" content="noindex" />`;
  });
  // 바로가기(설치)와 오프라인 실행은 공식 사이트에서만 (src/install.js) → 앱 정보 파일 링크도 뺀다
  h = h.replace(/[ \t]*<link rel="manifest" href="manifest\.webmanifest" \/>\n/, '');
  // 첫 화면 그림을 itch.io 판 그림으로. 처음 그릴 때부터 itch.io 판 모양이 되게 .itch 도 미리 (main.js setupItch 도 붙인다)
  must(/<source srcset="icons\/hero-art\.webp" type="image\/webp" \/>/, '첫 화면 그림(hero-art.webp)');
  must(/<img class="hero-art" src="icons\/hero-art\.png" width="\d+" height="\d+"/, '첫 화면 그림(hero-art.png)');
  h = h.replace(/[ \t]*<picture class="sp-art"[^\n]*\n/, ''); // 첫 화면 그림은 공식 사이트에서만 (묶음에 넣지 않는다)
  h = h.replace('<source srcset="icons/hero-art.webp" type="image/webp" />', '<source srcset="icons/itch-art.webp" type="image/webp" />')
    .replace(/<img class="hero-art" src="icons\/hero-art\.png" width="\d+" height="\d+"/, `<img class="hero-art" src="icons/itch-art.png" width="${ART.w}" height="${ART.h}"`)
    .replace(/<html lang="(ko|en|ja)">/, '<html lang="$1" class="itch">');
  // 언어 안내 링크(data-lang)는 묶음 안의 그 언어 파일로 (누르면 main.js pickLang 이 옮겨 간다)
  h = h.replace(/<a href="[^"]*" data-lang="(ko|en|ja)"/g, (m, l) => `<a href="${ITCH_PAGES[l]}" data-lang="${l}"`);
  // /로 시작하는 링크(사이트 안내 페이지)와 운영자 도구(clip/)는 공식 사이트로, 새 탭에서
  h = h.replace(/<a ([^>]*?)href="(\/[^"]*|clip\/)"([^>]*)>/g, (m, pre, path, post) => {
    const attrs = `${pre}href="${siteHref(path.startsWith('/') ? path : `/${path}`)}"${post}`;
    return `<a ${attrs}${/\btarget=/.test(attrs) ? '' : ' target="_blank" rel="noopener"'}>`;
  });
  return h;
}

/** 묶음 안의 파일 하나를 만든다 (폴더도) */
async function put(rel, data) {
  const file = join(OUT, ...rel.split('/'));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, data);
}

async function listFiles(dir, base = '') {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listFiles(join(dir, e.name), rel)));
    else out.push(rel);
  }
  return out.sort();
}

// ---------- 묶음 파일(zip) ----------
// 따로 설치할 것 없이 Node 내장 zlib 로: 파일마다 deflate, 이름은 UTF-8, 시각은 묶음을 만든 때
function dosTime(d) {
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}
export function makeZip(entries, when = new Date()) {
  const { time, date } = dosTime(when);
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data, { level: 9 });
    const useDeflate = packed.length < data.length;
    const body = useDeflate ? packed : data;
    const crc = crc32(data) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(useDeflate ? 8 : 0, 8);
    local.writeUInt16LE(time, 10); local.writeUInt16LE(date, 12); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(useDeflate ? 8 : 0, 10);
    central.writeUInt16LE(time, 12); central.writeUInt16LE(date, 14); central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, body);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// ---------- 검사 ----------
/** 묶음 안에서 주소가 맞는지: 페이지의 상대 링크와 스크립트의 import 가 묶음 안 파일을 가리키는지, /로 시작하는 주소가 남지 않았는지 */
export async function checkBundle(dir = OUT) {
  const problems = [];
  const files = await listFiles(dir);
  const has = new Set(files);
  let bytes = 0;
  for (const f of files) bytes += (await stat(join(dir, ...f.split('/')))).size;
  if (files.length > MAX_FILES) problems.push(`파일이 ${files.length}개 (itch.io 한도 ${MAX_FILES}개)`);
  if (bytes > MAX_BYTES) problems.push(`크기 ${bytes} 바이트 (itch.io 한도 200MB)`);
  for (const [, page] of PAGES) {
    if (!has.has(page)) { problems.push(`${page} 없음`); continue; }
    const h = await readFile(join(dir, page), 'utf8');
    if (/<base\b/.test(h)) problems.push(`${page}: <base> 가 남아 있음`);
    for (const m of h.matchAll(/\b(?:href|src|srcset)="([^"]*)"/g)) {
      const u = m[1];
      if (u.startsWith('/')) problems.push(`${page}: /로 시작하는 주소가 남아 있음 (${u})`);
      else if (!/^(https?:|mailto:|#|data:)/.test(u) && !has.has(u.split(/[?#]/)[0])) problems.push(`${page}: 묶음에 없는 파일 (${u})`);
    }
    if (!/<script type="module" src="src\/main\.js"><\/script>/.test(h)) problems.push(`${page}: src/main.js 를 부르지 않음`);
  }
  for (const f of files.filter((x) => /\.m?js$/.test(x))) {
    const code = await readFile(join(dir, ...f.split('/')), 'utf8');
    for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)'(\.{1,2}\/[^']+)'/g)) {
      const target = posix.normalize(posix.join(posix.dirname(f), m[1]));
      if (!has.has(target)) problems.push(`${f}: 묶음에 없는 모듈 (${m[1]})`);
    }
  }
  for (const f of files.filter((x) => /^play\/v1\/.*\.html$/.test(x))) {
    for (const m of (await readFile(join(dir, ...f.split('/')), 'utf8')).matchAll(/\b(?:href|src)="([^"]*)"/g)) if (!/^https:/.test(m[1]) && !has.has(posix.normalize(posix.join(posix.dirname(f), m[1])))) problems.push(`${f}: 묶음에 없는 파일 (${m[1]})`);
  }
  if (!has.has('play/v1/arcade/index.html')) problems.push('play/v1 게임 화면이 없음');
  const edition = has.has('src/edition.js') ? await readFile(join(dir, 'src/edition.js'), 'utf8') : '';
  if (!/^export const ITCH = true;$/m.test(edition)) problems.push('src/edition.js: ITCH 가 true 가 아님');
  const fb = has.has('src/firebase-config.js') ? await readFile(join(dir, 'src/firebase-config.js'), 'utf8') : '';
  if (!/^export const firebaseConfig = null;$/m.test(fb) || /apiKey/.test(fb)) problems.push('src/firebase-config.js: 온라인 저장소 설정이 남아 있음');
  return { problems, files: files.length, bytes };
}

// ---------- 만들기 ----------
export async function buildItch() {
  await rm(OUT, { recursive: true, force: true });
  for (const [src, dest] of PAGES) await put(dest, itchHtml(await readFile(join(ROOT, src), 'utf8')));
  const art = await readFile(join(ROOT, 'icons/itch-art.png'));
  if (art.readUInt32BE(16) !== ART.w || art.readUInt32BE(20) !== ART.h) throw new Error(`icons/itch-art.png 크기가 ${ART.w}×${ART.h} 가 아닙니다 (ART 를 고칠 것)`);
  for (const f of FILES) {
    const data = await readFile(join(ROOT, f));
    await put(f, f === 'style.css' ? Buffer.concat([data, Buffer.from(ITCH_CSS)]) : data);
  }
  for (const f of await listFiles(join(ROOT, 'src'))) {
    let data = await readFile(join(ROOT, 'src', ...f.split('/')));
    if (f === 'edition.js') {
      const s = data.toString('utf8');
      if (!/^export const ITCH = false;$/m.test(s)) throw new Error('src/edition.js 에서 ITCH = false 줄을 찾지 못했습니다');
      data = Buffer.from(s.replace(/^export const ITCH = false;$/m, 'export const ITCH = true;'));
    }
    if (f === 'firebase-config.js') {
      // 손님 판: 온라인 저장소 없이 기기 내 저장소로 (설정값 자체를 넣지 않는다). App Check 도 끔
      data = Buffer.from('// itch.io 판 (tools/build-itch.mjs): 온라인 저장소를 쓰지 않는다. 기록은 그 기기의 저장소에만\nexport const firebaseConfig = null;\nexport const appCheckSiteKey = "";\n');
    }
    await put(`src/${f}`, data);
  }
  for (const f of await listFiles(join(ROOT, 'play/v1'))) await put(`play/v1/${f}`, await readFile(join(ROOT, 'play/v1', ...f.split('/')))); // 게임 화면 13개 (2026-12-23: 빠져 있어 게임 이름만 뜨고 멈췄다)
  const names = await listFiles(OUT);
  const entries = [];
  for (const name of names) entries.push({ name, data: await readFile(join(OUT, ...name.split('/'))) });
  await mkdir(dirname(ZIP), { recursive: true });
  await writeFile(ZIP, makeZip(entries));
  return { files: names.length, zip: ZIP };
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const { files, zip } = await buildItch();
  const { problems, bytes } = await checkBundle();
  const zipSize = (await stat(zip)).size;
  console.log(`itch.io 묶음: 파일 ${files}개, 풀었을 때 ${(bytes / 1024 / 1024).toFixed(2)}MB, zip ${(zipSize / 1024 / 1024).toFixed(2)}MB`);
  console.log(`  폴더 ${OUT}\n  zip  ${zip}`);
  if (problems.length) {
    console.error(`문제 ${problems.length}개:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('검사 통과');
}
