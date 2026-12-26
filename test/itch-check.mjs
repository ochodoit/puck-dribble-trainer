// itch.io 판 검사: 주소 검사(guard.js)가 itch.io 판에서만 itch.io 주소를 허용하는지, 게임 화면 변환, 묶음(zip)을 실제로 풀어 원본과 같은지.
// 사용: node test/itch-check.mjs  (dist/itch 와 dist/puck-dribble-trainer-itch.zip 을 새로 만든다)
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync, crc32 } from 'node:zlib';
import { siteAllowed } from '../src/guard.js';
import { ITCH, isItchHost, itchPage, siteUrl } from '../src/edition.js';
import { itchHtml, buildItch, checkBundle, makeZip } from '../tools/build-itch.mjs';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
let fails = 0;
const ok = (cond, name) => { if (!cond) { fails++; console.error(`실패: ${name}`); } else console.log(`통과: ${name}`); };
const loc = (href) => { const u = new URL(href); return { protocol: u.protocol, hostname: u.hostname, pathname: u.pathname }; };

// 1) 저장소의 edition.js 는 늘 공식 사이트 판
ok(ITCH === false, '저장소의 src/edition.js 는 ITCH = false');

// 2) 주소 검사
const GAME = 'https://html-classic.itch.zone/html/12345678/index.html';
ok(siteAllowed(loc('https://puck-trainer.com/play/'), false) && siteAllowed(loc('https://puck-trainer.com/play/'), true), '공식 주소는 두 판 모두 허용');
ok(!siteAllowed(loc(GAME), false), '공식 사이트 판은 itch.io 주소에서 멈춤');
ok(siteAllowed(loc(GAME), true), 'itch.io 판은 html-classic.itch.zone 에서 실행');
ok(siteAllowed(loc('https://v6p9d9t4.ssl.hwcdn.net/html/1/index.html'), true), 'itch.io 판은 예전 주소(*.ssl.hwcdn.net)에서도 실행');
ok(!siteAllowed(loc('http://html-classic.itch.zone/html/1/index.html'), true), 'itch.io 판도 http 는 거부');
ok(!siteAllowed(loc('https://itch.zone.example.com/index.html'), true) && !siteAllowed(loc('https://evilitch.zone/index.html'), true), '비슷한 가짜 주소는 거부');
ok(!siteAllowed(loc('https://example.com/puck/'), true), 'itch.io 판도 다른 사이트에서는 멈춤');
ok(isItchHost(loc('https://ochodoit.itch.io/puck-dribble-trainer')), 'itch.io 페이지 주소도 itch.io 로 봄');

// 3) 언어별 파일과 공식 사이트 주소
ok(itchPage('en') === 'index.html' && itchPage('ko') === 'ko.html' && itchPage('ja') === 'ja.html' && itchPage('xx') === 'index.html', '언어별 파일 이름');
ok(siteUrl('ko', 'play/') === 'https://puck-trainer.com/play/' && siteUrl('en', 'play/') === 'https://puck-trainer.com/en/play/' && siteUrl('ja') === 'https://puck-trainer.com/ja/', '공식 사이트 언어별 주소');

// 4) 게임 화면 변환
const en = itchHtml(await readFile(join(ROOT, 'en/play/index.html'), 'utf8'));
ok(!/<base\b/.test(en), '<base href="/"> 를 뺌');
ok(!/seo:start|rel="canonical"|hreflang|application\/ld\+json|og:image/.test(en), '검색 정보(canonical, hreflang, 구조화 데이터, 공유 미리보기)를 뺌');
ok(/<meta name="robots" content="noindex" \/>/.test(en) && /<title>[^<]+<\/title>/.test(en), '제목은 남기고 noindex');
ok(!/\b(?:href|src)="\//.test(en), '/로 시작하는 주소가 남지 않음');
ok(/<a href="https:\/\/puck-trainer\.com\/en\/faq\/\?utm_source=itch\.io&utm_medium=game" target="_blank" rel="noopener">/.test(en), '안내 페이지 링크는 공식 사이트 새 탭 + 유입 표시');
ok(/<a href="ko\.html" data-lang="ko"/.test(en), '언어 안내 링크는 묶음 안의 파일로');
ok(!/manifest\.webmanifest/.test(en), '앱 정보 파일(manifest) 링크를 뺌');
ok(/<source srcset="icons\/itch-art\.webp"/.test(en) && /<img class="hero-art" src="icons\/itch-art\.png" width="720" height="409"/.test(en) && !/hero-art\.(webp|png)/.test(en), '첫 화면 그림은 itch.io 판 그림(icons/itch-art)으로');
ok(/<html lang="en" class="itch">/.test(en), '처음 그릴 때부터 itch.io 판 모양(.itch)');
const sitePlay = await readFile(join(ROOT, 'play/index.html'), 'utf8');
const siteCss = await readFile(join(ROOT, 'style.css'), 'utf8');
ok(/icons\/hero-art\.webp/.test(sitePlay) && !/itch-art/.test(sitePlay) && !/\.itch #btn-mouse/.test(siteCss), '공식 사이트는 원래 그림(hero-art)과 style.css 그대로');

// 5) zip 만들기: 직접 풀어서 이름, 내용, CRC 가 같은지 (itch.io 가 푸는 표준 형식)
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('중앙 목록 형식 오류');
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), csize = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    const lnlen = buf.readUInt16LE(off + 26), lelen = buf.readUInt16LE(off + 28);
    const raw = buf.subarray(off + 30 + lnlen + lelen, off + 30 + lnlen + lelen + csize);
    const data = method === 8 ? inflateRawSync(raw) : Buffer.from(raw);
    if (data.length !== size || (crc32(data) >>> 0) !== crc) throw new Error(`${name}: 크기나 CRC 불일치`);
    out.set(name, data);
    p += 46 + nlen + elen + clen;
  }
  return out;
}
const sample = [{ name: 'index.html', data: Buffer.from('<p>안녕 hello</p>') }, { name: 'src/a.js', data: Buffer.alloc(5000, 'a') }, { name: 'icons/x.png', data: Buffer.from([1, 2, 3]) }];
const back = unzip(makeZip(sample));
ok(sample.every(({ name, data }) => back.get(name)?.equals(data)), 'zip 을 풀면 원본과 같음 (압축, 비압축 모두)');

// 6) 실제 묶음
const { files, zip } = await buildItch();
const { problems } = await checkBundle();
ok(problems.length === 0, `묶음 검사 (파일 ${files}개)${problems.length ? `: ${problems.join(', ')}` : ''}`);
const entries = unzip(await readFile(zip));
ok(entries.has('index.html') && entries.has('ko.html') && entries.has('ja.html') && entries.has('src/main.js'), 'zip 맨 위에 index.html (itch.io 가 여는 파일)');
ok(/^export const ITCH = true;$/m.test(entries.get('src/edition.js').toString()), 'zip 안의 edition.js 는 ITCH = true');
ok(entries.has('icons/itch-art.webp') && entries.has('icons/itch-art.png') && /\.itch \.sp-itch img \{ width: auto/.test(entries.get('style.css').toString()), 'zip 에 itch.io 판 그림과 첫 화면 모양 규칙');
ok(!/apiKey/.test(entries.get('src/firebase-config.js').toString()), 'zip 안에 온라인 저장소 설정 없음');
ok(['quickhands', 'shuttle', 'reaction', 'signal', 'choice', 'fig8', 'fig8v', 'shape', 'widths', 'n2w', 'wide', 'arcade', 'coinrun'].every((n) => entries.has(`play/v1/${n}/index.html`)), 'zip 에 코스 게임 13개의 화면이 모두 있음');
ok([...entries.keys()].every((n) => !/firebase-adminsdk|service-?account|\.env|puck-clip-|오류모음/i.test(n)), 'zip 에 비밀 파일이나 녹화 장면 없음');

if (fails) { console.error(`\nitch.io 판 검사 실패 ${fails}개`); process.exit(1); }
console.log('\nitch.io 판 검사 모두 통과');
