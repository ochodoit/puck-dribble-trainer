// 글쓰기 기준 검사 (docs/writing-style.md): 화면에 보이는 글에 가운데점(·)과 문장 속 긴 줄표(—)가 없는지.
// 보는 곳: 만든 페이지(index.html·404.html)의 글과 alt·aria-label·title·placeholder·검색 설명(meta content),
//          게임 화면 글(번역 사전의 한국어 키와 영어 값, 일본어 사전의 일본어 값)
// 그대로 두는 것: 법령 용어 '개인정보 수집·이용', 굳은 줄임말 '초·중·고', '시·도'. 표 빈칸처럼 '—' 하나만 있는 칸.
// 사용: node test/style-check.mjs [--all]  (site-check.mjs 에서도 STY1, STY2 로 부른다)
import { readFile, readdir } from 'node:fs/promises';
import { join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const SKIP_DIRS = new Set(['node_modules', '.git', 'test', 'tools', 'src', 'img', 'icons', 'docs', '.github', '.claude', 'cam', 'clip', 'dist']); // dist: itch.io 판 같은 만든 결과물
/** 바꾸지 않는 표현 (검사 전에 지운다) */
export const STYLE_KEEP = [/개인정보 수집·이용/g, /초·중·고/g, /시·도/g];
const DOT = '·';
const DASH = '—';

async function pageFiles(dir = ROOT, out = []) {
  for (const f of await readdir(dir, { withFileTypes: true })) {
    if (f.isDirectory()) { if (!SKIP_DIRS.has(f.name)) await pageFiles(join(dir, f.name), out); } else if (f.name === 'index.html' || f.name === '404.html') out.push(join(dir, f.name));
  }
  return out;
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&middot;/g, DOT).replace(/&mdash;/g, DASH).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** 한 덩어리 글에서 어긋난 곳 (앞뒤 글자 조금) */
export function styleHits(text) {
  let t = text;
  for (const re of STYLE_KEEP) t = t.replace(re, '');
  const hits = [];
  const trimmed = t.trim();
  if (trimmed === DASH) return hits; // 빈칸 표시
  for (let i = 0; i < t.length; i += 1) {
    if (t[i] === DOT || t[i] === DASH) hits.push(t.slice(Math.max(0, i - 18), i + 18).replace(/\s+/g, ' ').trim());
  }
  return hits;
}

/** 페이지 HTML 에서 사람이 보는 글 덩어리들 (태그 사이 글 + 보이는 속성) */
export function visibleChunks(html) {
  const h = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  const chunks = [];
  for (const m of h.matchAll(/\s(?:alt|aria-label|title|placeholder)="([^"]*)"/g)) chunks.push(decode(m[1]));
  for (const m of h.matchAll(/<meta\s[^>]*(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"[^>]*content="([^"]*)"/g)) chunks.push(decode(m[1]));
  for (const m of h.matchAll(/<meta\s[^>]*content="([^"]*)"[^>]*(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"/g)) chunks.push(decode(m[1]));
  for (const seg of h.split(/<[^>]+>/)) { const s = decode(seg).trim(); if (s) chunks.push(s); }
  return chunks;
}

/** 번역 사전 문자열들: [키, 값] */
async function dictPairs(file, q) {
  const s = await readFile(join(ROOT, file), 'utf8');
  const re = q === "'" ? /^\s*'((?:[^'\\]|\\.)*)':\s*'((?:[^'\\]|\\.)*)'/gm : /^\s*"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)"/gm;
  return [...s.matchAll(re)].map((m) => [m[1], m[2]]);
}

/** 어긋난 곳 모두: [{ where, hit }] */
export async function styleViolations() {
  const out = [];
  for (const f of await pageFiles()) {
    const rel = relative(ROOT, f).split(sep).join('/');
    const html = await readFile(f, 'utf8');
    for (const c of visibleChunks(html)) for (const hit of styleHits(c)) out.push({ where: rel, hit });
  }
  const en = await dictPairs('src/i18n-en.js', "'");
  for (const [ko, v] of en) {
    for (const hit of styleHits(ko)) out.push({ where: 'game ko', hit });
    for (const hit of styleHits(v)) out.push({ where: 'game en', hit });
  }
  for (const [, v] of await dictPairs('src/i18n-ja.js', '"')) for (const hit of styleHits(v)) out.push({ where: 'game ja', hit });
  return out;
}

/**
 * 용어집 (docs/glossary.md): 같은 것은 한 이름으로. 은퇴한 이름이 화면 글에 다시 나오면 STY2 가 실패한다.
 * sub = 글 속 어디든, exact = 글 한 덩어리가 그 말 하나일 때 (단추 이름). 게임 속 과녁 '영역', 일본어 '初期設定'(기본값)처럼 뜻이 다른 말은 넣지 않는다.
 */
export const RETIRED = {
  ko: {
    sub: ['보정', '세팅', '모드 선택', '게임 선택', '모드 창', '사다리꼴', '미지정', '(조작)', '도전하기', '카메라로 진짜 하기', '지금 무료로 시작하기', '바로 해 보기',
      '게임으로 바로 연습하기', '미리 해 보기', '마우스로 체험하기', '손가락으로 체험하기', '처음 설정', '영역 다시', '/ 3 영역', '게임 영역', '(영역)', '영역(', '영역 맞추기',
      '영역 버튼', '‘영역’', '등록을 건너뛰었어요', '첫 화면에서 로그인', '로그인 없이 하면 게스트', '허용 오차', '게스트로 시작'],
    exact: ['모드', '영역', '다시 하기'],
  },
  en: {
    sub: ['Calibrat', 'Choose mode', 'trapezoid', 'Take the challenge', 'Play for real', 'Start free now', 'First-time setup', '(control)', 'Practice it as a game',
      'Try it with your mouse', 'Try it with your finger', 'No login = guest', 'mode window', 'Fit the area', 'Area button', 'first screen', 'color tolerance', 'Start as guest'],
    exact: ['Mode'],
  },
  ja: {
    sub: ['モード選択', '台形', '（操作）', 'カメラで本番に挑戦', 'ゲームですぐ練習する', '最初の画面', 'はじめての設定', 'マウスで試す', '指で試す', 'モード画面', '調整の', 'エリアを合わせ', '「エリア」', 'すぐ遊ぶ'],
    exact: ['モード', 'エリア', '調整'],
  },
};
/** 게임 화면(/play/)을 그냥 여는 링크의 이름 (특정 게임으로 가는 ?ch= 링크는 '<게임> 시작하기') */
export const PLAY_NAME = { ko: '게임 시작하기', en: 'Start playing', ja: 'ゲームをはじめる' };
/** 첫 화면 노란 띠의 이번 달 챌린지 단추 (처음엔 /play/, 화면이 이번 달 게임 링크로 바꾼다) */
export const CHALLENGE_NAME = { ko: '챌린지 하기', en: 'Play the challenge', ja: 'チャレンジする' };
/** 홈 첫 화면 노란 단추가 방 그림일 때 (2026-12-21 운영자: 방은 '게임 준비하기', 링크장으로 바뀌면 '게임 시작하기') */
export const PREP_NAME = { ko: '게임 준비하기', en: 'Get ready to play', ja: 'ゲームの準備をする' };
const PLAY_LINK_OK = new Set([...Object.values(PLAY_NAME), ...Object.values(PREP_NAME), ...Object.values(CHALLENGE_NAME), '게임 화면', 'game screen', 'ゲーム画面', '퍽 드리블 트레이너', 'Puck Dribble Trainer', 'パックドリブルトレーナー']);

export function retiredHits(lang, text) {
  const r = RETIRED[lang];
  const hits = r.sub.filter((w) => text.includes(w));
  if (r.exact.includes(text.trim())) hits.push(`=${text.trim()}`);
  return hits;
}

/** 용어집에 어긋난 곳 모두: [{ where, hit }] */
export async function glossaryViolations() {
  const out = [];
  for (const f of await pageFiles()) {
    const rel = relative(ROOT, f).split(sep).join('/');
    const lang = rel.startsWith('en/') ? 'en' : rel.startsWith('ja/') ? 'ja' : 'ko';
    const html = await readFile(f, 'utf8');
    for (const c of visibleChunks(html)) for (const w of retiredHits(lang, c)) out.push({ where: rel, hit: `${w} (${c.slice(0, 40)})` });
    const body = html.replace(/<script[\s\S]*?<\/script>/g, ' ');
    for (const m of body.matchAll(/<a\s[^>]*href="(?:https:\/\/puck-trainer\.com)?\/(?:en\/|ja\/)?play\/"[^>]*>([\s\S]*?)<\/a>/g)) {
      const text = decode(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').replace(/\s*→$/, '').trim();
      if (!PLAY_LINK_OK.has(text)) out.push({ where: rel, hit: `play link "${text}"` });
    }
  }
  const en = await dictPairs('src/i18n-en.js', "'");
  for (const [ko, v] of en) {
    for (const w of retiredHits('ko', ko)) out.push({ where: 'game ko', hit: `${w} (${ko.slice(0, 40)})` });
    for (const w of retiredHits('en', v)) out.push({ where: 'game en', hit: `${w} (${v.slice(0, 40)})` });
  }
  for (const [, v] of await dictPairs('src/i18n-ja.js', '"')) for (const w of retiredHits('ja', v)) out.push({ where: 'game ja', hit: `${w} (${v.slice(0, 40)})` });
  return out;
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const v = await styleViolations();
  const by = {};
  for (const x of v) by[x.where] = (by[x.where] || 0) + 1;
  const all = process.argv.includes('--all');
  for (const [w, n] of Object.entries(by).sort((a, b) => b[1] - a[1])) {
    console.log(`${n}\t${w}`);
    if (all) for (const x of v.filter((y) => y.where === w)) console.log(`\t\t${x.hit}`);
  }
  console.log(v.length ? `FAIL STY1 writing style: ${v.length} middle dots or dashes in visible text (docs/writing-style.md)` : 'PASS STY1 writing style: no middle dots or dashes in visible text');
  const g = await glossaryViolations();
  if (all) for (const x of g) console.log(`\t${x.where}\t${x.hit}`);
  console.log(g.length ? `FAIL STY2 glossary: ${g.length} retired names in visible text (docs/glossary.md)` : 'PASS STY2 glossary: one name for each thing (docs/glossary.md)');
  process.exit(v.length || g.length ? 1 : 0);
}
