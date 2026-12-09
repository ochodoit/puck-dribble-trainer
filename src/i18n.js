// 언어 전환 (한국어 · English · 日本語).
// 코드와 저장 데이터는 한국어 원문을 그대로 쓰고, 화면에 나가는 경계에서만 번역한다:
//  - DOM: 텍스트 노드와 placeholder/title/aria-label/data-label/alt 속성을 MutationObserver로 따라가며 바꾼다
//  - 캔버스: theme.js 의 text()/caption() 이 tr() 을 거친다
// 사용자가 쓴 글(별명·팀·커뮤니티 글)은 data-ugc 속성 아래에 두면 번역하지 않는다.

import { ITCH, itchPage } from './edition.js';

const KEY = 'puck-trainer.lang.v1';
const HANGUL = /[ㄱ-ㆎ가-힣]/;
const ATTRS = ['placeholder', 'title', 'aria-label', 'data-label', 'alt'];
export const LANGS = ['ko', 'en', 'ja'];
/**
 * 언어별 사전 (한국어 원문 -> 그 언어). 한국어는 원문 그대로.
 * 사전은 그 언어 것만 받는다 (영어 127KB · 일본어 145KB): 지금 페이지 언어는 이 모듈을 읽을 때 기다려서 받고,
 * 다른 언어는 게임 중에 바꿀 때 받는다 (setLang). 오프라인용으로는 install.js 가 두 사전을 모두 저장해 둔다
 */
const DICTS = {};
const LOADERS = { en: () => import('./i18n-en.js').then((m) => m.EN), ja: () => import('./i18n-ja.js').then((m) => m.JA) };
/** 그 언어 사전을 받아 둔다 (한국어·이미 받은 언어는 바로 끝) */
export async function loadLang(l) {
  if (!LOADERS[l] || DICTS[l]) return;
  DICTS[l] = await LOADERS[l]();
}

/** 브라우저 언어 -> 화면 언어 (한국어 = 한국어, 일본어 = 일본어, 그 밖 = 영어) */
export const navLang = (n) => (/^ko\b/i.test(String(n || '')) ? 'ko' : /^ja\b/i.test(String(n || '')) ? 'ja' : 'en');

/** 저장된 선택이 없으면 브라우저 언어를 따른다 */
export function detectLang(saved, nav) {
  if (LANGS.includes(saved)) return saved;
  return navLang(nav);
}

function readSaved() { try { return localStorage.getItem(KEY); } catch { return null; } }

// ---- 언어별 주소: 한국어 = /, 영어 = /en/, 일본어 = /ja/ (검색엔진이 언어마다 따로 색인하도록 화면 언어는 주소로 정한다) ----
/** 주소 경로 -> 화면 언어 */
export const pageLang = (path) => { const m = /^\/(en|ja)(\/|$)/.exec(String(path || '')); return m ? m[1] : 'ko'; };
/** 게임 화면 주소인가 (/play/, /en/play/, /ja/play/) */
export const isPlayPath = (path) => /^\/((en|ja)\/)?play\/?(index\.html)?$/.test(String(path || ''));
/**
 * 그 언어의 같은 화면 주소: 게임이면 /<언어>/play/, 아니면 그 언어의 첫 화면(하키 허브).
 * 초대 코드 같은 ?c=… 와 #… 는 그대로. section 'play' 를 주면 지금 주소와 상관없이 게임 주소
 */
export const langUrl = (l, loc = globalThis.location, section = isPlayPath(loc?.pathname) ? 'play' : '') =>
  (l === 'ko' || !LANGS.includes(l) ? '/' : `/${l}/`) + (section ? `${section}/` : '') + (loc?.search || '') + (loc?.hash || '');
/** 직접 고른 언어 (없으면 null) */
export const savedLang = () => { const s = readSaved(); return LANGS.includes(s) ? s : null; };
/** 고른 언어를 기억만 한다 (다른 주소로 옮겨 가기 전에) */
export function rememberLang(l) { if (LANGS.includes(l)) try { localStorage.setItem(KEY, l); } catch { /* 사생활 보호 모드 */ } }

const here = typeof document !== 'undefined' ? globalThis.location : null;
// itch.io 판은 주소가 itch.io 의 것이라 언어를 페이지의 <html lang> 으로 정한다 (index.html = en, ko.html = ko, ja.html = ja)
const itchLang = () => { const l = globalThis.document?.documentElement?.lang; return LANGS.includes(l) ? l : 'en'; };
let lang = here ? (ITCH ? itchLang() : pageLang(here.pathname)) : detectLang(readSaved(), globalThis.navigator?.language);
/**
 * 예전에 다른 언어를 직접 골랐으면 그 언어 주소로 옮긴다 (게임 주소에서만. 검색 크롤러는 고른 기록이 없어 그대로)
 * true 면 main.js 가 앱을 시작하지 않는다
 */
export const redirecting = !!(here && savedLang() && savedLang() !== lang && (ITCH || isPlayPath(here.pathname)));
if (redirecting) here.replace(ITCH ? itchPage(savedLang()) + here.search + here.hash : langUrl(savedLang(), here));
// 이 페이지 언어의 사전 (받지 못하면 한국어 원문 그대로 — 화면이 멈추지는 않게)
else await loadLang(lang).catch(() => {});

// ---- 사전 준비: {0} 자리표시자가 있는 키는 패턴으로 컴파일 (고정 글자가 많은 것부터 시도, 언어마다 처음 쓸 때 한 번) ----
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 이어 붙인 문구의 조각 구분자: 줄바꿈, 마침표(문장 둘), 쉼표(짧은 정보), 느낌표나 물음표 뒤 띄어쓰기,
// 예전에 저장된 글(기록 자랑 제목 등)의 ' · ', ' — '. 화면 글에는 가운데점과 긴 줄표를 쓰지 않는다 (docs/writing-style.md)
const SEP = '\\n|\\. |, |(?<=[!?]) | · | — ';
const SEP_SPLIT = new RegExp(`(${SEP})`);
// {0} = 아무 글자(단, 조각 구분자는 넘지 않음. 넘는 값은 조각으로 나눠도 안 될 때만 loose 로), {0#} = 숫자(소수점, 쉼표 포함)만
const HOLE = /(\{\d#?\})/;
const holeRe = (k, any) => new RegExp('^' + k.split(HOLE).map((part) => (/^\{\d#\}$/.test(part) ? '(\\d[\\d.,]*)' : /^\{\d\}$/.test(part) ? (any ? '(.+?)' : `((?:(?!${SEP}).)+?)`) : escRe(part))).join('') + '$');
const compile = (dict) => Object.keys(dict).filter((k) => HOLE.test(k))
  .map((k) => ({
    re: holeRe(k, false),
    loose: /^\{\d/.test(k) ? null : holeRe(k, true), // 구분자를 넘는 값은 '도전: {0}' 처럼 고정 글자로 시작하는 키만
    order: [...k.matchAll(/\{(\d)#?\}/g)].map((m) => Number(m[1])),
    out: dict[k],
    weight: k.replace(/\{\d#?\}/g, '').length,
  }))
  .sort((a, b) => b.weight - a.weight);
const compiled = {};
const patterns = () => (compiled[lang] ||= compile(DICTS[lang] || {}));
const dict = () => DICTS[lang] || {};

const cache = new Map();
/** 번역하지 못한 문구 (테스트·점검용) */
export const missing = new Set();

export const getLang = () => lang;

/** 한국어 원문 -> 현재 언어. 사전에 없으면 원문 그대로 */
export function tr(s) {
  if (lang === 'ko' || typeof s !== 'string' || !HANGUL.test(s)) return s;
  let out = cache.get(s);
  if (out !== undefined) return out;
  out = translate(s);
  if (cache.size > 4000) cache.clear();
  cache.set(s, out);
  return out;
}

function translate(s) {
  const lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s.slice(lead.length))[0];
  const core = s.slice(lead.length, s.length - trail.length);
  if (!core) return s;
  const hit = lookup(core);
  if (hit !== null) return lead + hit + trail;
  // 통째로 없으면 구분자로 나눠 조각별로
  const parts = core.split(SEP_SPLIT);
  if (parts.length > 1) return lead + joinParts(parts) + trail;
  missing.add(core);
  return s;
}

// 구분자를 그 언어 문장부호로 (일본어: 。、, 느낌표 뒤 띄어쓰기 없음). 앞 조각이 이미 문장부호로 끝나면 마침표는 겹치지 않게
const SEP_OUT = { ja: { '. ': '。', ', ': '、', ' ': '' } };
const sepOut = (sep, before) => {
  const o = SEP_OUT[lang]?.[sep] ?? sep;
  return /^[.。]/.test(o) && /[.!?。！？]$/.test(before) ? o.slice(1) : o;
};

/**
 * 구분자로 나뉜 조각(짝수 칸 = 글, 홀수 칸 = 구분자): 사전에 있는 가장 긴 이음부터 번역한다.
 * 한 조각도 안 맞으면 자리표시자가 구분자를 넘는 패턴(쉼표가 든 글 제목, 오류 문구)으로 여러 조각을 묶어 본다
 */
function joinParts(parts) {
  const last = parts.length - 1;
  let out = '', cap = false;
  for (let i = 0; i <= last;) {
    let [t, j] = longestRun(parts, i, false);
    // 뒤에 남은 조각에 한국어가 없으면(영어 오류 문구 등) 자리표시자가 끝까지 받는다: 그 글의 마침표, 쉼표는 그대로
    if (t !== null && j < last && !HANGUL.test(parts.slice(j + 1).join(''))) {
      const all = lookupPiece(parts.slice(i).join(''), true);
      if (all !== null) [t, j] = [all, last];
    }
    if (t === null) [t, j] = longestRun(parts, i, true);
    if (t === null) {
      [t, j] = [parts[i], i];
      if (HANGUL.test(t)) missing.add(t.trim());
    }
    if (cap) t = t.replace(/^\s*[a-z]/, (c) => c.toUpperCase()); // 영어: 문장 첫 글자는 대문자
    out += t;
    if (j < last) {
      const sep = parts[j + 1];
      out += sepOut(sep, out);
      cap = lang === 'en' && (sep === '. ' || sep === ' ');
    }
    i = j + 2;
  }
  return out;
}
/** i 칸에서 시작해 사전에 있는 가장 긴 이음: [번역, 끝 칸]. loose 는 두 조각 이상을 자리표시자 하나로 묶을 때 */
function longestRun(parts, i, loose) {
  for (let j = parts.length - 1; j >= (loose ? i + 2 : i); j -= 2) {
    const run = parts.slice(i, j + 1).join('');
    if (!HANGUL.test(run)) continue;
    const t = lookupPiece(run, loose);
    if (t !== null) return [t, j];
  }
  return [null, i];
}
const lookupPiece = (p, loose = false) => {
  const core = p.trim();
  if (!core) return p;
  const hit = lookup(core, loose);
  return hit === null ? null : p.replace(core, () => hit);
};

function lookup(core, loose = false) {
  const d = dict();
  if (!loose && Object.prototype.hasOwnProperty.call(d, core)) return d[core];
  for (const p of patterns()) {
    const re = loose ? p.loose : p.re;
    const m = re && re.exec(core);
    if (!m) continue;
    const args = [];
    p.order.forEach((n, i) => { args[n] = m[i + 1]; });
    return p.out.replace(/\{(\d)\}/g, (_, n) => arg(args[Number(n)] ?? ''));
  }
  return null;
}

/** 자리표시자에 들어온 값: 사전에 그대로 있으면 번역(모드 이름·연령대 등), 아니면 원문 유지(별명 등) */
function arg(v) {
  if (!HANGUL.test(v)) return v;
  const t = v.trim();
  const d = dict();
  if (Object.prototype.hasOwnProperty.call(d, t)) return v.replace(t, d[t]);
  const hit = lookup(t);
  if (hit !== null) return v.replace(t, hit);
  const parts = t.split(SEP_SPLIT); // 구분자를 넘어 들어온 값: 조각마다 (번역 못 한 조각은 원문 그대로)
  return parts.length > 1 ? v.replace(t, () => joinParts(parts)) : v;
}

// ---- DOM ----
const textState = new WeakMap(); // Text -> { src, out }
const attrState = new WeakMap(); // Element -> { [attr]: { src, out } }
let observer = null;

const skip = (el) => !el || el.closest?.('[data-ugc], script, style');

function applyText(node) {
  const cur = node.nodeValue;
  const st = textState.get(node);
  if (lang === 'ko') {
    if (st) { textState.delete(node); if (st.out === cur) node.nodeValue = st.src; }
    return;
  }
  if (st && st.out === cur) return;            // 우리가 바꿔 둔 그대로
  if (!HANGUL.test(cur) || skip(node.parentElement)) { if (st) textState.delete(node); return; }
  const out = tr(cur);
  if (out !== cur) { textState.set(node, { src: cur, out }); node.nodeValue = out; }
}

function applyAttrs(el) {
  let st = attrState.get(el);
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const cur = el.getAttribute(a);
    const s = st?.[a];
    if (lang === 'ko') { if (s) { delete st[a]; if (s.out === cur) el.setAttribute(a, s.src); } continue; }
    if (s && s.out === cur) continue;
    if (!HANGUL.test(cur) || skip(el)) continue;
    const out = tr(cur);
    if (out !== cur) { if (!st) { st = {}; attrState.set(el, st); } st[a] = { src: cur, out }; el.setAttribute(a, out); }
  }
}

function walk(root) {
  if (root.nodeType === 3) { applyText(root); return; }
  if (root.nodeType !== 1) return;
  applyAttrs(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = it.nextNode(); n; n = it.nextNode()) { if (n.nodeType === 3) applyText(n); else applyAttrs(n); }
}

function onMutations(list) {
  for (const m of list) {
    if (m.type === 'characterData') applyText(m.target);
    else if (m.type === 'attributes') applyAttrs(m.target);
    else for (const n of m.addedNodes) walk(n);
  }
}

/** 페이지 전체에 현재 언어를 적용하고, 이후 바뀌는 내용도 따라가며 번역한다 */
export function initI18n() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  walk(document.documentElement);
  if (!observer) {
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  paintButtons();
}

let wanted = null; // 사전을 받는 동안 다른 언어를 또 고르면 마지막 것만
export function setLang(next) {
  wanted = next;
  if (!LANGS.includes(next) || next === lang) { paintButtons(); return; }
  if (LOADERS[next] && !DICTS[next]) { loadLang(next).then(() => { if (wanted === next) setLang(next); }, () => paintButtons()); return; }
  for (const fn of beforeListeners) fn(next);
  lang = next;
  cache.clear();
  try { localStorage.setItem(KEY, lang); } catch { /* 사생활 보호 모드 */ }
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  walk(document.documentElement);
  paintButtons();
  for (const fn of listeners) fn(lang);
}

const listeners = new Set();
/** 언어가 바뀔 때 다시 그려야 하는 화면(입력값 등 DOM 텍스트가 아닌 곳)을 위한 알림 */
export function onLangChange(fn) { listeners.add(fn); }
const beforeListeners = new Set();
/** 언어를 바꾸기 직전(아직 이전 언어 글일 때) 알림: 화면 글을 손본 곳(src/linebreak.js)이 원문으로 되돌릴 수 있게 */
export function beforeLangChange(fn) { beforeListeners.add(fn); }

/** [data-lang] 버튼·링크: 누르면 pick(언어) (기본은 그 자리에서 전환), 현재 언어에 active 표시 */
export function bindLangButtons(root = document, pick = setLang) {
  root.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', (e) => { if (b.tagName === 'A') e.preventDefault(); pick(b.dataset.lang); }));
  paintButtons();
}

function paintButtons() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-lang]').forEach((b) => {
    const on = b.dataset.lang === lang;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
