// 번역 누락 검사: 소스(index.html, src/*.js, 휴대폰 카메라 페이지 cam/)의 한국어 문구가 영어 사전으로 모두 번역되는지 확인한다.
// 사용: node test/i18n-coverage.mjs  (run.mjs 에서도 호출)
import { readFile, readdir } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const HANGUL = /[ㄱ-ㆎ가-힣]/;

// 번역 대상이 아닌 문구 (개발자 콘솔 경고, 언어 이름, 기호 설명 등)
const SKIP = [
  /^[ㄱ-ㆎ]+$/, // 글자 자석의 자모 (글자 그대로)
  /저장소를 열지 못해 기기 내 저장소를 사용합니다/, // console.warn
  /^한국어$/, /^언어 \/ Language/,
  /^퍽 드리블$/,                                  // 홈 화면 앱 이름(meta)
  /^\[\\p\{L\}/, /가-힣/,                          // 정규식
  /^· /, /^승리!$/,                               // 다른 문구 뒤에 이어 붙는 조각 (이어 붙은 전체 문구로 번역됨)
  /^— (시간 종료|완주)$/,                          // 결과 제목 끝 조각: ' — ' 로 나뉘어 '시간 종료'·'완주' 로 번역됨
  /^한국어로 보기/,                                // 영어 화면의 '한국어로 보기 →' 링크 (한국어 그대로)
];

/** ${...} 를 (중괄호 짝을 맞춰) 숫자 7로 바꾼다. `cond ? '...' : ''` 꼴의 덧붙는 조각은 빈 문자열로 */
function fillTemplate(s) {
  let out = '', i = 0;
  while (i < s.length) {
    if (s[i] === '$' && s[i + 1] === '{') {
      let depth = 1; i += 2; const from = i;
      while (i < s.length && depth > 0) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; i++; }
      out += /: ''\s*$/.test(s.slice(from, i - 1)) ? '' : '7';
    } else out += s[i++];
  }
  return out;
}

export async function collectStrings() {
  const found = new Map(); // 문구 -> 출처
  const add = (s, src) => {
    s = s.replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\"/g, '"');
    // HTML 조각은 태그를 기준으로 나눠 텍스트만
    for (let part of s.split(/<[^>]*>/)) {
      part = part.replace(/&[a-z]+;/g, ' ').trim();
      if (part && HANGUL.test(part) && !SKIP.some((re) => re.test(part))) found.set(part, src);
    }
  };
  // 게임 화면(play/index.html)과 휴대폰 카메라 페이지(cam/index.html). 허브·칼럼(/, /columns/)은 언어마다 따로 만든 정적 페이지라 번역 대상이 아님
  for (const page of ['play/index.html', 'cam/index.html']) {
    let html = await readFile(join(ROOT, page), 'utf8');
    html = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    for (const m of html.matchAll(/>([^<>]+)</g)) add(m[1].replace(/\s+/g, ' '), page);
    for (const m of html.matchAll(/(?:placeholder|aria-label|title|data-label|alt)="([^"]+)"/g)) add(m[1], `${page}@attr`);
  }
  const jsFiles = [
    ...(await readdir(join(ROOT, 'src'))).filter((x) => x.endsWith('.js') && !x.startsWith('i18n') && x !== 'nick-guard.js' && x !== 'linebreak.js' && x !== 'v1-i18n.js').map((x) => `src/${x}`), // nick-guard.js: 거르는 말 목록, linebreak.js: 줄내림 규칙의 낱말 목록 (둘 다 화면 문구 아님), v1-i18n.js: 게임 화면 자체 사전 (test/v1-i18n.mjs 가 검사)
    ...(await readdir(join(ROOT, 'cam'))).filter((x) => x.endsWith('.js')).map((x) => `cam/${x}`),
  ];
  for (const f of jsFiles) {
    let code = await readFile(join(ROOT, f), 'utf8');
    code = code.replace(/\/\*[\s\S]*?\*\//g, '');
    code = code.split('\n').map((l) => (/['"`].*\/\//.test(l) ? l.replace(/\s\/\/ [^'"`]*$/, '') : l.split('//')[0])).join('\n');
    for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) add(m[1], f);
    for (const m of code.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) add(m[1], f);
    for (const m of code.matchAll(/`((?:[^`\\]|\\.)*)`/g)) add(fillTemplate(m[1]), f);
  }
  return found;
}

export async function checkCoverage(lang = 'en') {
  const { tr, setLang, loadLang } = await import('../src/i18n.js');
  await loadLang(lang);
  setLang(lang);
  const strings = await collectStrings();
  const missing = [];
  for (const [s, src] of strings) {
    const out = tr(s);
    if (HANGUL.test(out)) missing.push({ src, s, out });
  }
  setLang('ko');
  return { total: strings.size, missing };
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  let failed = 0;
  for (const lang of ['en', 'ja']) {
    const { total, missing } = await checkCoverage(lang);
    for (const m of missing) console.log(`MISSING ${lang} [${m.src}] ${JSON.stringify(m.s)}${m.out !== m.s ? ` -> ${JSON.stringify(m.out)}` : ''}`);
    console.log(`${missing.length ? 'FAIL' : 'PASS'} i18n coverage (${lang}): ${total - missing.length}/${total} strings translated`);
    failed += missing.length;
  }
  process.exit(failed ? 1 : 0);
}
