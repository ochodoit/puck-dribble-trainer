// 글쓰기 기준 검사 (docs/writing-style.md): 화면에 보이는 글에 가운데점(·)과 문장 속 긴 줄표(—)가 없는지.
// 보는 곳: 만든 페이지(index.html·404.html)의 글과 alt·aria-label·title·placeholder·검색 설명(meta content),
//          게임 화면 글(번역 사전의 한국어 키와 영어 값, 일본어 사전의 일본어 값)
// 그대로 두는 것: 법령 용어 '개인정보 수집·이용', 굳은 줄임말 '초·중·고', '시·도'. 표 빈칸처럼 '—' 하나만 있는 칸.
// 사용: node test/style-check.mjs [--all]  (site-check.mjs 에서도 STY1 로 부른다)
import { readFile, readdir } from 'node:fs/promises';
import { join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const SKIP_DIRS = new Set(['node_modules', '.git', 'test', 'tools', 'src', 'img', 'icons', 'docs', '.github', '.claude', 'cam', 'clip']);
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
  process.exit(v.length ? 1 : 0);
}
