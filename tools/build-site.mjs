// 검색엔진·AI 검색용 정적 파일 만들기 (내용은 tools/site-content.mjs, 허브·칼럼은 tools/hub-content.mjs·tools/columns/, 만드는 코드는 tools/build-hub.mjs).
//   - 첫 화면(/, /en/, /ja/) = 하키 허브: 칼럼·이번 달 챌린지·도구(게임, 레코딩)·지역 소식(광고)·소식 받기 (2026-12-05 부터)
//   - 게임 = /play/ (play/index.html 이 원본). <!-- seo:start --> ~ <!-- seo:end --> 에 제목·설명·canonical·hreflang·공유 미리보기·구조화 데이터
//   - en/play/index.html, ja/play/index.html : 영어·일본어 게임 화면. play/index.html 을 그 언어 사전(src/i18n-en.js, src/i18n-ja.js)으로 미리 번역해 둔 것
//   - 칼럼: /columns/<slug>/ (한국어), /en/columns/…, /ja/columns/… — 언어마다 따로 쓴 글이라 서로 hreflang 으로 묶지 않는다
//     (자바스크립트를 돌리지 않는 검색·AI 크롤러도 영어 내용을 본다. 앱은 주소로 언어를 정한다)
//   - guide/ games/ faq/ (+ en/…) 안내 페이지, sitemap.xml, rss.xml, robots.txt, llms.txt, 404.html, 구글 소유 확인 파일
//     (rss.xml 은 네이버 서치어드바이저 '요청 > RSS 제출'용. 네이버는 사이트맵과 RSS 를 따로 받는다), IndexNow 키 파일
// 사용: node tools/build-site.mjs          파일 쓰기
//       node tools/build-site.mjs --check  저장소의 파일이 최신인지 확인 (다르면 실패 — 테스트에서 씀)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { battleBox } from './battle-content.mjs';
import { SITE, UPDATED, VERIFY, SAME_AS, DEF, NAME, HOME, GAMES, COURSE_GAMES, PAGES, UI } from './site-content.mjs';
import { SETUPS, pictureOf } from './howto-content.mjs';
import { icon, cameraDiagram, heightChart, puckSwatch, gameArt } from './guide-art.mjs';
import { buildHub } from './build-hub.mjs';
import { HUB } from './hub-content.mjs';
import { HOME_TEXT } from './home-content.mjs';
import { tryBox } from './try-box.mjs';
import { COURSES } from '../src/course.js';
import { V1_GAMES, playPreload, v1Page } from './preload.mjs';

export const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
export const LANGS = ['ko', 'en', 'ja'];
const HANGUL = /[ㄱ-ㆎ가-힣]/;
const OG = { ko: '/icons/og-image.png', en: '/icons/og-image-en.png', ja: '/icons/og-image-ja.png' };
const LOCALE = { ko: 'ko_KR', en: 'en_US', ja: 'ja_JP' };
/** 머리 메뉴의 칼럼·게임 이름 */
const COLUMNS_NAV = { ko: '칼럼', en: 'Articles', ja: 'コラム' }; // 영어: 사용 가이드(Setup guide)와 헷갈리지 않게
/** 게임 소개 페이지: 코스마다 게임을 묶고 자유 연습은 맨 끝에. 코스 이름과 키우는 것은 홈과 같은 글 (home-content.mjs) */
const COURSE_TEXT = {
  ko: { lead: '코스는 게임 두세 개를 약 3분 동안 이어서 해요. 게임 하나만 골라도 돼요. ‘랭킹’이 붙은 게임은 점수가 랭킹에 올라요.', course: '{0} 코스', free: '내 마음대로', freeLine: '코치가 준 드릴도 그대로', rank: '랭킹', builds: '키우는 것' },
  en: { lead: 'A course plays two or three games in a row and takes about three minutes. You can also pick a single game. Games marked “Leaderboard” count toward the rankings.', course: '{0} Course', free: 'Your own drill', freeLine: 'Any drill your coach wants', rank: 'Leaderboard', builds: 'Builds' },
  ja: { lead: 'コースは2〜3つのゲームを約3分続けて遊びます。1つだけ選んでも大丈夫です。「ランキング」の付いたゲームは、スコアがランキングに載ります。', course: '{0}コース', free: '自分だけのドリル', freeLine: 'コーチの考えたドリルもそのまま', rank: 'ランキング', builds: '身につくこと' },
};
const PLAY_NAV = { ko: '게임 시작하기', en: 'Start playing', ja: 'ゲームをはじめる' }; // 용어집(docs/glossary.md): 게임을 여는 링크는 모두 이 이름. 옆 '게임 소개' 페이지과도 구별된다
/** 언어 링크에 쓰는 그 언어 자신의 이름 (번역하지 않음) */
const LANG_NAME = { ko: '한국어', en: 'English', ja: '日本語' };
/** 가격 표시 통화 (무료라 0 이지만 검색엔진이 지역에 맞게 읽도록) */
const CURRENCY = { ko: 'KRW', en: 'USD', ja: 'JPY' };
const SUBCATEGORY = { ko: '아이스하키 스틱핸들링 훈련 게임', en: 'Ice hockey stickhandling training game', ja: 'アイスホッケーのスティックハンドリング練習ゲーム' };
const BROWSER_REQ = { ko: '카메라와 최신 웹 브라우저', en: 'A camera and a modern web browser', ja: 'カメラと最新のウェブブラウザ' };
/** 일본어 화면은 한국어 글꼴 대신 일본어 글꼴(같은 굵기)을 불러온다 */
const jaFonts = (u) => u.replace('family=Noto+Sans+KR:', 'family=Noto+Sans+JP:');
const SEO_START = '<!-- seo:start -->', SEO_END = '<!-- seo:end -->';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&');
/** 글 안의 **굵게**, [글자](주소) */
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
const plain = (s) => String(s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
/** 표의 짧은 금액 칸인가: 숫자와 통화 표시가 있고 20자 이하 (긴 설명 속 금액은 보통 줄바꿈) */
const isMoney = (s) => { const t = plain(s); return t.length <= 20 && /\d/.test(t) && /[$€£¥]|원|円|USD|CAD/.test(t); };

/** 언어별 경로: ko '/', '/guide/' · en '/en/', '/en/guide/' · ja '/ja/', '/ja/guide/' */
export const pathOf = (lang, slug = '') => (lang === 'ko' ? '/' : `/${lang}/`) + (slug ? `${slug}/` : '');
const url = (p) => SITE + p;
const answer = (lang, a) => (a === '@DEF' ? DEF[lang] : a);

// ---------- <head> 검색 정보 ----------
/**
 * alternates: false = 다른 언어판이 없는 페이지(언어마다 따로 쓴 칼럼) — hreflang 을 내지 않는다. ogType: 'article' 등
 * image: 공유 미리보기 그림(1200×630) 주소, imageAlt: 그 그림 설명 (주면 twitter:image:alt 도 낸다. 칼럼은 글마다 표지 그림)
 */
/** 그 언어의 RSS 피드 주소: 한국어 /rss.xml (네이버 제출용), 영어 /en/rss.xml, 일본어 /ja/rss.xml */
export const feedPath = (lang) => (lang === 'ko' ? '/rss.xml' : `/${lang}/rss.xml`);
function seoHead({ lang, slug = '', title, description, ogTitle, ld, extra = [], alternates = true, ogType = 'website', image = OG[lang], imageAlt }) {
  const t = ogTitle || title;
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${url(pathOf(lang, slug))}" />`,
    ...(alternates ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(pathOf(l, slug))}" />`) : []),
    ...(alternates ? [`<link rel="alternate" hreflang="x-default" href="${url(pathOf('ko', slug))}" />`] : []),
    `<link rel="alternate" type="application/rss+xml" href="${url(feedPath(lang))}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    // 사이트 이름은 모든 언어에서 하나 (구글 사이트 이름: 첫 화면의 WebSite 이름, og:site_name, title 이 같아야 함)
    `<meta property="og:site_name" content="${esc(NAME.en)}" />`,
    `<meta property="og:title" content="${esc(t)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${url(pathOf(lang, slug))}" />`,
    `<meta property="og:image" content="${url(image)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(imageAlt || NAME[lang])}" />`,
    `<meta property="og:locale" content="${LOCALE[lang]}" />`,
    ...LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${LOCALE[l]}" />`),
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(t)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${url(image)}" />`,
    ...(imageAlt ? [`<meta name="twitter:image:alt" content="${esc(imageAlt)}" />`] : []),
    ...extra,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  ].join('\n  ');
}

// ---------- 구조화 데이터 (schema.org) ----------
/** 이름이 흔한 낱말이라 구글 AI 가 훈련 용품으로 착각한 적이 있다(2026-12-17). 물건이 아니라 게임이라는 구분을 데이터로도 남긴다 */
const NOT_A_PRODUCT = {
  ko: '퍽 드리블 트레이너(puck-trainer.com)는 브라우저에서 하는 하키 게임입니다. 스틱핸들링 판이나 게이트 같은 훈련 용품이 아닙니다.',
  en: 'Puck Dribble Trainer (puck-trainer.com) is a hockey game you play in the browser, not a physical stickhandling training aid.',
  ja: 'パックドリブルトレーナー（puck-trainer.com）はブラウザで遊ぶホッケーゲームです。スティックハンドリング用の練習器具ではありません。',
};
const ORG = { '@type': 'Organization', '@id': `${SITE}/#org`, name: NAME.en, alternateName: [NAME.ko, NAME.ja], url: `${SITE}/`, logo: `${SITE}/icons/icon-512.png`, sameAs: SAME_AS };
const appLd = (lang) => ({
  '@type': ['VideoGame', 'WebApplication'], '@id': `${url(pathOf(lang, 'play'))}#app`, name: NAME[lang], alternateName: [...LANGS.filter((l) => l !== lang).map((l) => NAME[l]), 'Puck Trainer'],
  url: url(pathOf(lang, 'play')), description: DEF[lang], disambiguatingDescription: NOT_A_PRODUCT[lang], inLanguage: lang, availableLanguage: LANGS,
  applicationCategory: 'SportsApplication', applicationSubCategory: SUBCATEGORY[lang],
  operatingSystem: 'Web browser (iPadOS, iOS, Android, Windows, macOS)', browserRequirements: BROWSER_REQ[lang],
  isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: CURRENCY[lang] },
  image: url(OG[lang]), screenshot: url(OG[lang]), featureList: [...GAMES, ...COURSE_GAMES].map((g) => g[lang].name),
  publisher: { '@id': `${SITE}/#org` }, copyrightHolder: { '@type': 'Organization', name: 'ochodoit' },
});
/** 게임 화면(/play/) 구조화 데이터 */
const gameLd = (lang) => ({ '@context': 'https://schema.org', '@graph': [ORG, appLd(lang)] });
/** 사이트 전체(WebSite): 허브 첫 화면에 */
const websiteLd = (lang) => ({ '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: NAME.en, alternateName: [NAME.ko, NAME.ja, 'Puck Trainer', 'puck-trainer.com'], inLanguage: LANGS, publisher: { '@id': `${SITE}/#org` } });
const crumbLd = (lang, page) => ({ '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: UI[lang].home, item: url(pathOf(lang)) },
  { '@type': 'ListItem', position: 2, name: page[lang].nav, item: url(pathOf(lang, page.slug)) },
] });
function pageLd(lang, page) {
  const p = page[lang];
  const graph = [{ '@type': 'WebPage', '@id': `${url(pathOf(lang, page.slug))}#page`, url: url(pathOf(lang, page.slug)), name: p.h1, description: p.description, inLanguage: lang,
    isPartOf: { '@id': `${SITE}/#website` }, about: { '@id': `${url(pathOf(lang, 'play'))}#app` }, publisher: { '@id': `${SITE}/#org` } }, crumbLd(lang, page)];
  if (p.faq) graph.push({ '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(answer(lang, a)) } })) });
  if (p.howto) {
    const ol = p.guide?.setup?.steps || p.sections?.find(([, b]) => Array.isArray(b) && b[0] === 'ol')?.[1][1] || [];
    graph.push({ '@type': 'HowTo', name: p.howto.name, step: p.howto.steps.map((name, i) => ({ '@type': 'HowToStep', position: i + 1, name, text: plain(String(ol[i] || name).replace(/^\*\*[^*]+\*\*\s*[—:：]?\s*/, '')) })) });
  }
  if (page.slug === 'games') graph.push({ '@type': 'ItemList', name: p.gamesTitle, itemListElement: [...GAMES, ...COURSE_GAMES].map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g[lang].name, description: g[lang].what })) });
  return { '@context': 'https://schema.org', '@graph': [ORG, ...graph] };
}

// ---------- 첫 화면: index.html 검색 정보 + 영어판 ----------
const verifyTags = [
  `<meta name="google-site-verification" content="${VERIFY.google}" />`,
  `<meta name="msvalidate.01" content="${VERIFY.bing}" />`,
  `<meta name="naver-site-verification" content="${VERIFY.naver}" />`,
];

/** 게임 화면(/play/)의 검색 정보 (HOME = 게임). 검색엔진 소유 확인 태그는 사이트 첫 화면(허브)에 */
function gameSeo(lang) {
  const h = HOME[lang];
  return seoHead({ lang, slug: 'play', title: h.title, description: h.description, ogTitle: h.ogTitle, ld: gameLd(lang) });
}

function replaceSeo(html, block) {
  const a = html.indexOf(SEO_START), b = html.indexOf(SEO_END);
  if (a < 0 || b < a) throw new Error('index.html: <!-- seo:start --> / <!-- seo:end --> 표시가 없습니다');
  return html.slice(0, a + SEO_START.length) + '\n  ' + block + '\n  ' + html.slice(b);
}

/**
 * 정적 HTML의 글자·속성(placeholder·title·aria-label·data-label·alt)을 번역한다 — 화면의 i18n.js 가 하는 일과 같다.
 * script·style·주석과 data-ugc 아래(사용자 글·언어 버튼)는 그대로 둔다
 */
export function translateHtml(html, tr) {
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  // 주석 · <!doctype> · script/style · 태그 · 글자 · (그 밖의 '<' 한 글자) — 모든 글자가 어느 하나에 걸려 빠지지 않게
  const re = /<!--[\s\S]*?-->|<![^>]*>|<(script|style)\b[\s\S]*?<\/\1>|<\/?[a-zA-Z][^>]*>|[^<]+|</g;
  const stack = [];
  let skip = -1, out = '';
  for (const m of html.matchAll(re)) {
    let t = m[0];
    if (t.startsWith('<!') || t === '<' || /^<(script|style)\b/i.test(t)) { out += t; continue; }
    if (t[0] === '<') {
      const name = (/^<\/?([a-zA-Z0-9-]+)/.exec(t) || [])[1]?.toLowerCase();
      if (t[1] === '/') {
        const i = stack.lastIndexOf(name);
        if (i >= 0) stack.length = i;
        if (skip >= 0 && stack.length < skip) skip = -1;
        out += t; continue;
      }
      const ugc = /\sdata-ugc(?=[\s=>/])/.test(t);
      if (skip < 0 && !ugc) {
        t = t.replace(/(\s(?:placeholder|title|aria-label|data-label|alt)=")([^"]*)"/g, (all, pre, v) => (HANGUL.test(v) ? `${pre}${esc(tr(unesc(v)))}"` : all));
      }
      if (!VOID.has(name) && !t.endsWith('/>')) { stack.push(name); if (ugc && skip < 0) skip = stack.length; }
      out += t; continue;
    }
    if (skip < 0 && HANGUL.test(t)) {
      const lead = /^\s*/.exec(t)[0], trail = /\s*$/.exec(t.slice(lead.length))[0];
      const core = unesc(t.slice(lead.length, t.length - trail.length)).replace(/\s+/g, ' ');
      out += lead + esc(tr(core)).replace(/&quot;/g, '"') + trail;
    } else out += t;
  }
  return out;
}

/** 영어(/en/play/)·일본어(/ja/play/) 게임 화면: play/index.html 을 그 언어 사전(src/i18n-en.js, src/i18n-ja.js)으로 미리 번역해 둔 것 (상대 주소는 원본의 <base href="/">) */
async function localGame(koHtml, lang) {
  const { tr, setLang, loadLang } = await import('../src/i18n.js');
  await loadLang(lang); // 사전은 쓸 때 받는다 (i18n.js)
  setLang(lang);
  let h = replaceSeo(koHtml, gameSeo(lang));
  h = h.replace('<html lang="ko">', `<html lang="${lang}">`);
  // 홈 화면에 추가했을 때의 앱 이름
  h = h.replace('<meta name="apple-mobile-web-app-title" content="퍽 드리블" />', `<meta name="apple-mobile-web-app-title" content="${lang === 'ja' ? 'パックドリブル' : 'Puck Dribble'}" />`);
  // 제목(h1) 안의 한국어 이름은 넣지 않는다 (제목은 로고의 Puck Dribble Trainer)
  h = h.replace(/<span class="lockup-ko" data-ugc>[^<]*<\/span> ?/, '');
  if (lang === 'ja') h = h.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]*/, jaFonts);
  h = translateHtml(h, tr);
  // 안내 페이지 링크는 그 언어판으로, 언어 안내는 한국어 쪽으로 (화면에서는 main.js 가 브라우저 언어에 맞춰 바꿈)
  for (const slug of [...PAGES.map((p) => p.slug), 'columns']) h = h.split(`href="${pathOf('ko', slug)}"`).join(`href="${pathOf(lang, slug)}"`);
  h = h.replace(/(<nav class="site-links"[^>]*><a href=")\/(")/, `$1${pathOf(lang)}$2`); // 안내 링크 맨 앞의 '하키 홈'
  h = h.replace('<a href="/en/" data-lang="en" lang="en">English version →</a>', '<a href="/" data-lang="ko" lang="ko">한국어로 보기 →</a>');
  setLang('ko');
  return h;
}

// ---------- 안내 페이지 ----------
// connect-src firestore.googleapis.com: 허브의 지역 소식(광고) 읽기와 소식 받기(이메일 동의) 저장 (src/hub.js, Firestore REST)
const PAGE_CSP = "default-src 'self'; script-src 'self' https://www.googletagmanager.com/gtag/ https://www.gstatic.com/firebasejs/ https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; media-src 'self'; connect-src 'self' https://firestore.googleapis.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://content-firebaseappcheck.googleapis.com https://www.google.com/recaptcha/; frame-src 'self' https://www.google.com/recaptcha/; object-src 'none'; base-uri 'self'; form-action 'self'";
const FONTS = 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Fraunces:opsz,wght@9..144,900&family=Noto+Sans+KR:wght@400;500;700;900&family=Poppins:wght@400;500;600;700&family=Sansita:ital,wght@0,800;0,900;1,800&display=swap';

/** 다른 페이지에서 바로 가는 표의 줄: 개인정보 처리방침의 '소식 받기' 줄 = #email (구독 양식의 개인정보 링크가 여기로) */
const ROW_IDS = [[/^(소식 받기|Email updates|お知らせメール)/, 'email']];
const rowId = (label) => { const hit = ROW_IDS.find(([re]) => re.test(String(label))); return hit ? ` id="${hit[1]}"` : ''; };

/** 표 칸 글: 굵은 글씨나 링크가 보통 글과 섞이면 한 덩어리로 묶는다. 좁은 화면의 칸은 grid 라서, 안 묶으면 조각마다 다른 줄과 칸으로 흩어진다 */
const cellHtml = (html) => (/<(b|a)\b/.test(html) && html.replace(/<(b|a)\b[^>]*>.*?<\/\1>/g, '').trim() ? `<span>${html}</span>` : html);

function block(b) {
  if (typeof b === 'string') return `<p>${md(b)}</p>`;
  const [tag, items] = b;
  // 표: ['table', { caption, head: [...], rows: [[...], ...] }] — 행의 첫 칸은 행 제목(th)
  if (tag === 'table') {
    const { caption, head, rows } = items;
    // 칸마다 data-label(머리글): 좁은 화면에서는 줄마다 카드로 쌓고 칸 앞에 머리글을 붙여 읽는다 (pages.css)
    // 짧은 금액 칸(예: '$2,583 USD', '1인 15만 원')은 class="money": 넓은 표에서 금액이 두 줄로 갈라져 잘못 읽히지 않게 한 줄로
    return `<div class="table-wrap"><table>${caption ? `<caption>${md(caption)}</caption>` : ''}<thead><tr>${head.map((x) => `<th scope="col">${md(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr${rowId(r[0])}>${r.map((x, i) => (i === 0 ? `<th scope="row">${md(x)}</th>` : `<td${isMoney(x) ? ' class="money"' : ''} data-label="${esc(plain(head[i]))}">${cellHtml(md(x))}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  if (tag === 'h3') return `<h3>${md(items)}</h3>`;
  if (tag === 'tip') return `<p class="tip">${md(items)}</p>`;
  return `<${tag}>${items.map((x) => `<li>${md(x)}</li>`).join('')}</${tag}>`;
}

/**
 * 모든 안내·허브·칼럼 페이지의 틀. langPath: 다른 언어 링크가 갈 곳 (기본은 같은 slug — 언어마다 따로 쓴 칼럼은 그 언어의 칼럼 목록으로)
 * mainClass: 'hub'(허브 첫 화면) 등. fonts: 공통 글꼴 대신 받을 글꼴 주소들 (허브는 그 언어에 쓰는 것만)
 */
function shell(lang, { head, body, slug = '', wide = false, mainClass = '', bodyClass = '', langPath = (l) => pathOf(l, slug), fonts = null, csp = PAGE_CSP }) {
  const u = UI[lang];
  const link = (q) => `<a href="${pathOf(lang, q.slug)}"${q.slug === slug ? ' aria-current="page"' : ''}>${esc(q[lang].nav)}</a>`;
  const colLink = `<a href="${pathOf(lang, 'columns')}"${slug.startsWith('columns') ? ' aria-current="page"' : ''}>${esc(COLUMNS_NAV[lang])}</a>`;
  // 머리 메뉴는 짧게: 칼럼 · 사용 가이드 · 게임 소개 + 게임 버튼. 자주 묻는 질문·비교·개인정보는 바닥글에 (바닥글은 모두)
  const nav = colLink + PAGES.filter((q) => ['guide', 'games'].includes(q.slug)).map(link).join(''), footNav = colLink + PAGES.map(link).join('');
  const play = `<a class="play" href="${pathOf(lang, 'play')}">${esc(PLAY_NAV[lang])}</a>`;
  // 다른 언어로 가는 링크 (그 언어 이름 그대로)
  const langs = LANGS.filter((l) => l !== lang).map((l) => `<a class="lang" href="${langPath(l)}" hreflang="${l}" lang="${l}" data-ugc>${esc(LANG_NAME[l])}</a>`).join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#0B1B33" />
  ${head}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
  <link rel="icon" href="/icons/icon-192.png" sizes="192x192" type="image/png" />
  <link rel="apple-touch-icon" href="/icons/icon-180.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
${(fonts || [lang === 'ja' ? jaFonts(FONTS) : FONTS]).map((f) => `  <link href="${f}" rel="stylesheet" />\n`).join('')}  <link href="/pages.css" rel="stylesheet" />
${/data-tv-go|data-try-start/.test(body) ? '  <script async src="/src/early.js"></script>\n' : ''}  <script type="module" src="/src/page.js"></script>
</head>
<body${wide || bodyClass ? ` class="${[wide ? 'wide' : '', bodyClass].filter(Boolean).join(' ')}"` : ''}>
  <header class="top">
    <a class="brand" href="${pathOf(lang)}">Puck Dribble <span>Trainer</span></a>
    <nav class="links" aria-label="${esc(u.navLabel)}">${nav}${play}${langs}</nav>
  </header>
  <main class="doc${wide ? ' guide-doc' : ''}${mainClass ? ` ${mainClass}` : ''}">
${body}
  </main>
  <footer class="foot">
    <nav aria-label="${esc(u.navLabel)}"><a href="${pathOf(lang)}">${esc(u.home)}</a>${footNav}</nav>
    <p class="about">${esc(DEF[lang])}</p>
    <p>${esc(u.analytics)}</p>
    <p>${esc(u.copyright)}</p>
  </footer>
</body>
</html>
`;
}

/**
 * 사용 가이드: 디자인된 한 장짜리 안내. 왼쪽(휴대폰·태블릿은 위쪽)에 스크롤을 따라다니는 목차,
 * 핵심은 그림·카드로 짧게, 자세한 내용은 펼쳐 보기(details). 그림은 tools/guide-art.mjs, 모양은 pages.css
 */
function guidePage(lang, page) {
  const p = page[lang], g = p.guide, u = UI[lang];
  const secs = [g.glance, g.camera, g.puck, g.screens, g.setup, g.routine, g.headsup, g.cautions, g.help];
  const no = (i) => String(i + 1).padStart(2, '0');
  const head = (s, i) => `<h2><span class="g-no">${no(i)}</span>${esc(s.title)}</h2>`;
  const lead = (s) => (s.lead ? `<p class="g-lead">${md(s.lead)}</p>` : '');
  const html = {
    glance: (s) => `<ol class="g-steps">${s.steps.map(([ic, t, d], i) => `<li><span class="g-step-no">${i + 1}</span>${icon(ic)}<b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol>
      <div class="g-rules"><p class="g-rules-h">${esc(s.rulesTitle)}</p><ul>${s.rules.map(([big, small]) => `<li><b>${esc(big)}</b><span>${esc(small)}</span></li>`).join('')}</ul></div>`,
    camera: (s) => `<div class="g-two"><figure class="g-fig">${cameraDiagram(s.art, s.artLabel)}</figure>
      <figure class="g-fig"><figcaption><b>${esc(s.chart.title)}</b><span>${esc(s.chart.note)}</span></figcaption>${heightChart(s.chart.rows, s.chart)}</figure></div>
      <ul class="g-points">${s.points.map((x) => `<li>${md(x)}</li>`).join('')}</ul>${s.tv ? `
      <div class="g-tv">${icon('tv')}<div><h3>${esc(s.tv.title)}</h3><ul class="g-points">${s.tv.items.map((x) => `<li>${md(x)}</li>`).join('')}</ul></div></div>` : ''}`,
    puck: (s) => `<ul class="g-swatches">${s.cards.map(([sw, label]) => `<li class="${sw.ok ? 'ok' : 'no'}">${puckSwatch(sw)}<span>${esc(label)}</span></li>`).join('')}</ul>
      <p class="g-note">${md(s.note)}</p>${s.floors ? `
      <div class="g-floors"><h3>${esc(s.floors.title)}</h3><p class="g-floors-note">${esc(s.floors.note)}</p><ul>${s.floors.items.map(([f, tip, score, ok]) => `<li class="${ok ? 'ok' : 'warn'}"><b>${esc(f)}</b><span>${esc(tip)}</span>${score ? `<em>${esc(score)}</em>` : ''}</li>`).join('')}</ul></div>` : ''}`,
    screens: (s) => `<ol class="g-screens">${s.options.map(([icons, title, tag, pros, how], i) => `<li class="g-screen${i === 0 ? ' g-first' : ''}">
        <div class="g-screen-head"><span class="g-rank">${i + 1}</span><span class="g-icons">${icons.map((n) => icon(n)).join('<i aria-hidden="true">+</i>')}</span>${tag ? `<em class="g-tag">${esc(tag)}</em>` : ''}</div>
        <h3>${esc(title)}</h3><p class="g-pros">${esc(pros)}</p>
        <details><summary>${esc(s.howLabel)}</summary><p>${md(how)}</p></details></li>`).join('')}</ol>
      <ul class="g-chips">${s.tips.map((x) => `<li>${md(x)}</li>`).join('')}</ul>`,
    setup: (s) => `<ol class="g-setup">${s.steps.map((x) => `<li>${md(x)}</li>`).join('')}</ol>`,
    routine: (s) => `<div class="g-bar" aria-hidden="true">${s.items.map(([, m], i) => `<span class="m${m} c${i + 1}">${m}</span>`).join('')}</div>
      <ol class="g-routine">${s.items.map(([n, m, d], i) => `<li class="c${i + 1}"><b>${esc(n)}</b><span class="g-min">${m}${esc(s.unit)}</span><span>${esc(d)}</span></li>`).join('')}</ol>`,
    headsup: (s) => `<div class="g-headsup">${icon('eye')}<p>${md(s.text)}</p></div>`,
    cautions: (s) => `<ul class="g-cautions">${s.items.map(([ic, t, d]) => `<li>${icon(ic)}<b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ul>`,
    help: (s) => `<div class="g-help">${s.items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${md(a)}</p></details>`).join('')}</div>`,
  };
  const keys = ['glance', 'camera', 'puck', 'screens', 'setup', 'routine', 'headsup', 'cautions', 'help'];
  const body = [
    '    <div class="guide">',
    `      <div class="g-hero"><nav class="crumb" aria-label="${esc(u.crumbLabel)}"><a href="${pathOf(lang)}">${esc(u.home)}</a> › <span>${esc(p.nav)}</span></nav>`,
    `      <h1>${esc(p.h1)}</h1>`,
    `      <p class="lead">${md(p.lead)}</p>${p.paths ? `<ul class="g-paths">${p.paths.map(([t, d, id]) => `<li><a href="#${id}"><b>${esc(t)}</b><span>${esc(d)}</span></a></li>`).join('')}</ul>` : ''}</div>`,
    `      <nav class="toc" aria-label="${esc(g.toc)}"><p class="toc-h">${esc(g.toc)}</p><ol>${secs.map((s, i) => `<li><a href="#${s.id}"><span class="toc-no">${no(i)}</span>${esc(s.toc)}</a></li>`).join('')}</ol></nav>`,
    '      <div class="g-body">',
    ...keys.map((k, i) => `      <section class="g-sec gs-${k}" id="${secs[i].id}">${head(secs[i], i)}${lead(secs[i])}\n      ${html[k](secs[i])}</section>`),
    `      <p class="cta"><a class="btn" href="${pathOf(lang, 'play')}">${esc(u.start)}</a></p>`,
    '      </div>',
    '    </div>',
  ].join('\n');
  const headTags = seoHead({ lang, slug: page.slug, title: p.title, description: p.description, ld: pageLd(lang, page) });
  return shell(lang, { head: headTags, body, slug: page.slug, wide: true });
}

/** 처음 준비하기: 기기 카드 넷 -> 고른 기기의 영상과 그림 순서 -> 막힐 때. 스크립트가 없으면 넷이 차례로 다 보인다 (고르기: src/howto.js) */
const howtoMedia = (lang, f) => `/img/howto/${lang}/${f}`;
function howtoPage(lang, page) {
  const p = page[lang], u = UI[lang];
  const card = (s, i) => `<a class="hw-card" href="#${s.id}" data-setup="${s.id}">${i === 0 ? `<em>${esc(p.best)}</em>` : ''}<span class="hw-icons">${s.icons.map((n) => icon(n)).join('<i aria-hidden="true">+</i>')}</span><b>${esc(p.setups[s.id][0])}</b><span>${esc(p.setups[s.id][1])}</span></a>`;
  const step = (s) => (k, i) => { const [t, d] = p.cap[k]; return `<li><img src="${howtoMedia(lang, `${pictureOf(s.id, k)}.webp`)}" alt="" width="960" height="435" loading="lazy" decoding="async"><p><b><span class="hw-no">${i + 1}</span>${esc(t)}</b>${d ? `<span>${esc(d)}</span>` : ''}</p></li>`; };
  const sec = (s) => `    <section class="hw-set" id="${s.id}" aria-labelledby="${s.id}-h">
      <h2 id="${s.id}-h">${esc(p.setups[s.id][0])}</h2><p class="g-lead">${esc(p.setups[s.id][2])}</p>
      <h3>${esc(p.video)} <small>${s.sec}${esc(p.sec)}, ${esc(p.silent)}</small></h3>
      <video controls muted playsinline preload="none" width="1280" height="720" poster="${howtoMedia(lang, `${s.id}.webp`)}" aria-label="${esc(p.setups[s.id][0])}: ${esc(p.video)}"><source src="${howtoMedia(lang, `${s.id}.mp4`)}" type="video/mp4"></video>
      <h3>${esc(p.steps)}</h3>
      <ol class="hw-steps">${s.steps.map(step(s)).join('')}</ol>
    </section>`;
  const body = [
    `    <nav class="crumb" aria-label="${esc(u.crumbLabel)}"><a href="${pathOf(lang)}">${esc(u.home)}</a> › <span>${esc(p.nav)}</span></nav>`,
    `    <h1>${esc(p.h1)}</h1>`, `    <p class="lead">${esc(p.lead)}</p>`,
    `    <nav class="hw-cards" aria-label="${esc(p.h1)}">${SETUPS.map(card).join('')}</nav>`,
    ...SETUPS.map(sec),
    `    <section class="hw-end"><div><h2>${esc(p.done)}</h2><p>${esc(p.once)}</p></div><a class="btn" href="${pathOf(lang, 'play')}" data-cta="howto">${esc(p.start)}</a></section>`,
    `    <h2>${esc(p.fixH)}</h2>`,
    `    <div class="g-help">${p.fix.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`,
    `    <p>${md(p.more)}</p>`,
  ].join('\n');
  const ld = pageLd(lang, page);
  for (const s of SETUPS) ld['@graph'].push({ '@type': 'VideoObject', name: `${p.setups[s.id][0]}: ${p.nav}`, description: p.setups[s.id][1], thumbnailUrl: url(howtoMedia(lang, `${s.id}.webp`)), contentUrl: url(howtoMedia(lang, `${s.id}.mp4`)), uploadDate: '2026-12-23T00:00:00+09:00', duration: `PT${s.sec}S`, inLanguage: lang });
  return shell(lang, { head: seoHead({ lang, slug: page.slug, title: p.title, description: p.description, ld }), body, slug: page.slug, wide: true, mainClass: 'howto-doc' });
}

/** 내 유니폼 만들기: 만들기 칸은 게임 화면의 창과 같은 것(src/jersey-maker.js makerHtml)을 그 언어로 미리 넣어 둔다. 손잡이는 src/page.js 가 단다 */
const jerseyBox = {};
async function loadJerseyBox() {
  const { makerHtml } = await import('../src/jersey-maker.js'), { tr, setLang, loadLang } = await import('../src/i18n.js');
  for (const lang of LANGS) {
    const html = makerHtml(`<a class="btn jm-go" href="${pathOf(lang, 'play')}#room" data-cta="jersey" data-ugc>${esc(PAGES.find((p) => p.slug === 'jersey')[lang].go)}</a>`);
    if (lang !== 'ko') { await loadLang(lang); setLang(lang); }
    jerseyBox[lang] = lang === 'ko' ? html : translateHtml(html, tr);
    setLang('ko');
  }
}
function jerseyPage(lang, page) {
  const p = page[lang], u = UI[lang];
  const body = [
    `    <nav class="crumb" aria-label="${esc(u.crumbLabel)}"><a href="${pathOf(lang)}">${esc(u.home)}</a> › <span>${esc(p.nav)}</span></nav>`,
    `    <h1>${esc(p.h1)}</h1>`, `    <p class="lead">${esc(p.lead)}</p>`,
    `    <div class="jm" data-jersey>${jerseyBox[lang]}</div>`,
    `    <h2>${esc(p.more)}</h2>`,
    `    <div class="g-help">${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`,
  ].join('\n');
  const head = seoHead({ lang, slug: page.slug, title: p.title, description: p.description, ld: pageLd(lang, page), image: '/icons/og-jersey.png', imageAlt: p.alt }) + '\n  <link href="/jersey.css" rel="stylesheet" />';
  return shell(lang, { head, body, slug: page.slug, wide: true, mainClass: 'jersey-doc' });
}

/** 하키 반응속도 테스트: 놀이 칸의 글은 data-ui 로 넘기고, 손잡이는 src/page.js 가 단다 (src/reaction.js) */
function reactionPage(lang, page) {
  const p = page[lang], u = UI[lang], t = p.ui, [ph, pt, pb] = p.play;
  const body = [
    `    <nav class="crumb" aria-label="${esc(u.crumbLabel)}"><a href="${pathOf(lang)}">${esc(u.home)}</a> › <span>${esc(p.nav)}</span></nav>`,
    `    <h1>${esc(p.h1)}</h1>`, `    <p class="lead">${esc(p.lead)}</p>`,
    `    <div class="rx" data-reaction data-title="${esc(p.h1)}" data-ui="${esc(JSON.stringify(t))}">
      <button class="rx-pad" type="button" data-rx="pad" data-phase="idle" disabled>
        <span class="rx-text" aria-live="assertive"><span class="rx-who" data-rx="who"></span><span class="rx-big" data-rx="big"></span><span class="rx-sub" data-rx="sub"></span></span>
        <span class="rx-ring" aria-hidden="true"><span class="rx-puck"></span></span>
        <span class="rx-start">${esc(t.start)}</span>
      </button>
      <ol class="rx-slots" aria-hidden="true">${'<li></li>'.repeat(5)}</ol>
      <section class="rx-result" data-rx="result" hidden>
        <p class="rx-label">${esc(t.label)}</p>
        <p class="rx-score" data-rx="score" tabindex="-1"></p>
        <p class="rx-versus" data-rx="versus" hidden></p>
        <p class="rx-shot" data-rx="shot"></p>
        <p class="rx-best" data-rx="best" hidden></p>
        <div class="rx-btns" data-rx="btns"><button class="btn rx-send" type="button" data-rx="send">${esc(t.send)}</button><button class="rx-b2" type="button" data-rx="again">${esc(t.again)}</button><button class="rx-b2" type="button" data-rx="save">${esc(t.save)}</button></div>
        <p class="rx-sent" data-rx="sent" role="status" hidden></p>
        <div class="rx-tries"><span>${esc(t.tries)}</span><ol data-rx="tries"></ol></div>
      </section>
    </div>`,
    battleBox(lang, 'reaction', esc),
    `    <section class="rx-play"><div><h2>${esc(ph)}</h2><p>${esc(pt)}</p></div><a class="rx-b2" href="${pathOf(lang, 'play')}?ch=reaction.60.normal" data-cta="reaction">${esc(pb)}</a></section>`,
    `    <h2>${esc(p.more)}</h2>`,
    `    <div class="g-help">${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${md(a)}</p></details>`).join('')}</div>`,
  ].join('\n');
  const head = seoHead({ lang, slug: page.slug, title: p.title, description: p.description, ld: pageLd(lang, page), image: `/icons/og-reaction-${lang}.png`, imageAlt: p.alt }) + '\n  <link href="/reaction.css" rel="stylesheet" />\n  <link href="/battle.css" rel="stylesheet" />';
  return shell(lang, { head, body, slug: page.slug, wide: true, mainClass: 'reaction-doc', bodyClass: 'reaction-page', csp: PAGE_CSP.replace('https://firestore.googleapis.com', 'https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com') }); // 나라 대항의 임시 번호 (src/battle.js)
}

function contentPage(lang, page) {
  if (page.slug === 'reaction') return reactionPage(lang, page);
  if (page.slug === 'howto') return howtoPage(lang, page);
  if (page.slug === 'jersey') return jerseyPage(lang, page);
  if (page[lang].guide) return guidePage(lang, page);
  const p = page[lang], u = UI[lang];
  const parts = [
    `    <nav class="crumb" aria-label="${esc(u.crumbLabel)}"><a href="${pathOf(lang)}">${esc(u.home)}</a> › <span>${esc(p.nav)}</span></nav>`,
    `    <h1>${esc(p.h1)}</h1>`,
    `    <p class="lead">${md(p.lead)}</p>`,
  ];
  if (page.slug === 'games') {
    // 목표별로 고르기: 무엇부터 할지 한눈에 (게임 이름은 아래 카드로 가는 링크)
    const gname = (id) => GAMES.find((g) => g.id === id)[lang].name;
    parts.push(`    <h2>${esc(p.pickTitle)}</h2>`);
    parts.push('    <ul class="pick">' + p.pick.map(([goal, ids, note, go]) => `<li><b>${esc(goal)}</b><span>${ids.map((id) => `<a href="#${id}">${esc(gname(id))}</a>`).join(', ')}${note ? ` <small>${esc(note)}</small>` : ''}${go ? ` <a class="pick-go" href="${pathOf(lang, 'play')}?ch=${go}">${esc(p.pickGo)} →</a>` : ''}</span></li>`).join('') + '</ul>');
    parts.push(`    <h2>${esc(p.gamesTitle)}</h2>`);
    // 코스별로 (src/course.js), 자유 연습은 맨 끝. 번호는 홈 카드와 같은 순서
    const ct = COURSE_TEXT[lang], ht = HOME_TEXT[lang], all = [...GAMES, ...COURSE_GAMES], ranked = new Set(GAMES.filter((g) => g.id !== 'free').map((g) => g.id));
    parts.push(`    <p class="games-lead">${esc(ct.lead)}</p>`);
    let no = 0;
    const card = (id) => {
      const g = all.find((x) => x.id === id), full = GAMES.includes(g);
      return `<article class="game" id="${id}">${gameArt(id)}<span class="no">${String(++no).padStart(2, '0')}</span>${ranked.has(id) ? `<span class="g-rank">${esc(ct.rank)}</span>` : ''}<h4>${esc(g[lang].name)}</h4><p>${full ? md(g[lang].what) : esc(g[lang].what)}</p><p class="skills"><b>${esc(ct.builds)}</b> ${esc(full ? g[lang].skills : ht.what[id][1])}</p>${full ? `<p class="g-try"><a href="#try" data-try-mode="${id}">${esc(HUB[lang].tryStart[0])}</a></p>` : ''}</article>`;
    };
    for (const c of COURSES) parts.push(`    <h3 class="course-h" id="course-${c.id}">${esc(ct.course.replace('{0}', ht.course[c.id][0]))} <small>${esc(ht.course[c.id][1])}</small></h3>`, `    <div class="games n${c.steps.length}">${c.steps.map((s) => card(s.mode)).join('')}</div>`);
    parts.push(`    <h3 class="course-h">${esc(ct.free)} <small>${esc(ct.freeLine)}</small></h3>`, `    <div class="games n1">${card('free')}</div>`);
    // 카메라 없이 체험하기: 소개 글 바로 다음
    parts.splice(3, 0, `    <section class="try-band" aria-labelledby="try-h"><h2 id="try-h">${esc(HUB[lang].tryTitle)}</h2><p>${esc(HUB[lang].tryText)}</p>\n  ${tryBox(lang, { esc, GAMES, play: pathOf(lang, 'play') })}</section>`);
  }
  for (const [h, ...blocks] of p.sections || []) parts.push(`    <h2${page.slug === 'privacy' && /문의|contact|問い合わせ/.test(h) ? ' id="contact"' : ''}>${esc(h)}</h2>`, ...blocks.map((b) => `    ${block(b)}`));
  // 자주 묻는 질문 맨 위: 가장 많이 묻는 질문의 짧은 답 (quick: [질문, 짧은 답, faq 번호]) — 소개 글보다 먼저
  if (p.quick) {
    for (const [q, , n] of p.quick) if (!p.faq?.[n - 1]) throw new Error(`${page.slug} ${lang}: quick '${q}' 의 faq ${n}번 질문이 없음`);
    parts.splice(2, 0, `    <ul class="faq-quick">${p.quick.map(([q, a, n]) => `<li><a href="#q${n}"><b>${esc(q)}</b><span>${esc(a)}</span></a></li>`).join('')}</ul>`);
  }
  // 허브 첫 화면의 카메라 안내 '자세히'는 FAQ 5번(카메라 영상 질문, #q5)으로 바로 간다 (src: build-hub.mjs h-safe) — 순서가 바뀌면 알린다
  if (page.slug === 'faq' && !/카메라 영상|camera video|カメラ映像/.test(p.faq?.[4]?.[0] || '')) throw new Error(`faq ${lang}: 5번 질문이 카메라 영상 질문이 아님 (허브 '자세히' 링크 #q5)`);
  if (p.faq) parts.push('    <div class="faq">' + p.faq.map(([q, a], i) => `<section class="qa" id="q${i + 1}"><h2>${esc(q)}</h2><p>${md(answer(lang, a))}</p></section>`).join('') + '</div>');
  parts.push(`    <p class="cta"><a class="btn" href="${pathOf(lang, 'play')}">${esc(u.start)}</a></p>`);
  const head = seoHead({ lang, slug: page.slug, title: p.title, description: p.description, ld: pageLd(lang, page) }) + (page.slug === 'games' ? '\n  <link href="/try.css" rel="stylesheet" />' : '');
  return shell(lang, { head, body: parts.join('\n'), slug: page.slug });
}

function notFound() {
  const head = '<meta name="robots" content="noindex" />\n  <title>페이지를 찾을 수 없습니다 | Page not found | 퍽 드리블 트레이너</title>';
  const body = `    <h1>페이지를 찾을 수 없습니다</h1>
    <p>주소가 바뀌었거나 없는 페이지입니다.</p>
    <p class="cta"><a class="btn" href="/">${esc(NAME.ko)} 첫 화면으로</a></p>
    <h2 lang="en">Page not found</h2>
    <p lang="en">This address has moved or does not exist.</p>
    <p class="cta" lang="en"><a class="btn" href="/en/">Go to ${esc(NAME.en)}</a></p>
    <h2 lang="ja">ページが見つかりません</h2>
    <p lang="ja">このページは移動したか、存在しません。</p>
    <p class="cta" lang="ja"><a class="btn" href="/ja/">${esc(NAME.ja)}へ</a></p>`;
  return shell('ko', { head, body });
}

// ---------- sitemap·rss·robots·llms ----------
/** 언어판이 모두 있는 페이지 (허브·게임·칼럼 목록·안내 페이지) */
export const SHARED_SLUGS = ['', 'play', 'columns', 'news', ...PAGES.map((p) => p.slug)];
/**
 * sitemap.xml 은 모든 페이지. lang 을 주면 그 언어 페이지만 (sitemap-ja.xml: 빙 웹마스터도구에서 일본어 페이지의 제출, 색인 수를 따로 보려고, 12/14.
 * 일본 검색의 약 3분의 1이 빙인데 일본어 페이지는 빙 색인 0쪽이었다)
 */
function sitemap(hub, lang = null) {
  const slugs = SHARED_SLUGS;
  const langs = lang ? [lang] : LANGS;
  const rows = [];
  for (const a of hub.articles.filter((x) => !lang || x.lang === lang)) rows.push(`  <url>
    <loc>${url(a.path)}</loc>
    <lastmod>${a.updated}</lastmod>
  </url>`);
  for (const slug of slugs) for (const l of langs) {
    rows.push(`  <url>
    <loc>${url(pathOf(l, slug))}</loc>
    <lastmod>${UPDATED[slug]}</lastmod>
${LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${url(pathOf(l, slug))}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${url(pathOf('ko', slug))}" />
  </url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${rows.join('\n')}
</urlset>
`;
}

/**
 * RSS 2.0: 언어마다 피드 하나. rss.xml (한국어) 은 네이버 서치어드바이저 '요청 > RSS 제출'에 내는 피드라
 * 한국어 페이지만 담는다 (12/14 진단: language=ko 인데 영어, 일본어 35쪽이 섞여 있었음). en/rss.xml, ja/rss.xml 은 그 언어 페이지.
 * 페이지 하나가 글 하나. 날짜는 UPDATED (한국 시간 오전 9시): 빌드할 때마다 바뀌지 않게 고정값만 쓴다
 */
function rss(hub, lang) {
  const slugs = SHARED_SLUGS;
  const info = (l, slug) => hub.info(l, slug) || (slug === 'play' ? HOME[l] : PAGES.find((p) => p.slug === slug)[l]);
  const date = (d) => new Date(`${d}T09:00:00+09:00`).toUTCString();
  const mine = hub.articles.filter((a) => a.lang === lang);
  const items = mine.map((a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>${url(a.path)}</link>
      <guid isPermaLink="true">${url(a.path)}</guid>
      <description>${esc(a.description)}</description>
      <pubDate>${date(a.published)}</pubDate>
    </item>`);
  for (const slug of slugs) {
    const i = info(lang, slug), link = url(pathOf(lang, slug));
    items.push(`    <item>
      <title>${esc(i.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${esc(i.description)}</description>
      <pubDate>${date(UPDATED[slug])}</pubDate>
    </item>`);
  }
  const latest = [...Object.values(UPDATED), ...mine.map((a) => a.updated)].sort().at(-1);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(NAME[lang])}</title>
    <link>${url(pathOf(lang, ''))}</link>
    <atom:link href="${url(feedPath(lang))}" rel="self" type="application/rss+xml" />
    <description>${esc(DEF[lang])}</description>
    <language>${lang}</language>
    <lastBuildDate>${date(latest)}</lastBuildDate>
${items.join('\n')}
  </channel>
</rss>
`;
}

const robots = () => `# Puck Dribble Trainer (puck-trainer.com)
# All search engines and AI search / answer crawlers (Googlebot, Bingbot, Yeti, GPTBot, OAI-SearchBot,
# ChatGPT-User, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, ...) may crawl everything.
User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
Sitemap: ${SITE}/sitemap-ja.xml
${VERIFY.daum ? `
#DaumWebMasterTool:${VERIFY.daum}
` : ''}`;

function llms(hub) {
  const link = (lang, slug, label) => `[${label}](${url(pathOf(lang, slug))})`;
  return `# ${NAME.en} (${NAME.ko}, ${NAME.ja})

> ${DEF.en}

${DEF.ko}

${DEF.ja}

## Key facts
- Price: free to play. A free sign-up (no invite code needed) adds leaderboards and community posting.
- Devices: iPad and tablets, iPhone and Android phones, laptops with a webcam. Runs in a modern browser; can be added to the home screen.
- Privacy: the camera video is processed on the device only. It is not saved or uploaded, with one opt-in exception: a member who turns on error-clip sending can send a few seconds of the play area (low resolution) from the result screen, used only to improve recognition and deleted after review. Visits and plays are counted with Google Analytics without personal details.
- Any object can be the puck: a puck, a ball or a bottle cap that stands out from the floor. A white pad or a plain mat works best.
- Languages: Korean (${SITE}/), English (${SITE}/en/) and Japanese (${SITE}/ja/).
- Type: a free hockey stickhandling training app that runs in the browser, with camera puck tracking at home. It is not in the App Store or on Google Play, and nothing needs to be downloaded.
- License: free to play, but not open source. All rights are reserved.
- Which page to link: for Korean readers ${SITE}/play/ (game) and ${SITE}/guide/ (guide), for Japanese readers ${SITE}/ja/play/ and ${SITE}/ja/guide/, for English readers ${SITE}/en/play/ and ${SITE}/en/guide/.
- Leaderboards: world, country, team and age group (U8–U18, adult, senior).

## The ${GAMES.length + COURSE_GAMES.length} games, ${COURSES.length} courses
${GAMES.map((g) => `- **${g.en.name}** (${g.ko.name}): ${g.en.what} Trains: ${g.en.skills}.`).join('\n')}
${COURSE_GAMES.map((g) => `- **${g.en.name}** (${g.ko.name}): ${g.en.what} Trains: ${HOME_TEXT.en.what[g.id][1]}.`).join('\n')}

## Pages
- Hockey home: ${link('en', '', 'English')}, ${link('ko', '', '한국어')}, ${link('ja', '', '日本語')}
- ${link('en', 'play', 'Play (English)')}, ${link('ko', 'play', '플레이 (한국어)')}, ${link('ja', 'play', 'プレイ（日本語）')}
${PAGES.map((p) => `- ${link('en', p.slug, p.en.h1)}, ${link('ko', p.slug, p.ko.h1)}, ${link('ja', p.slug, p.ja.h1)}`).join('\n')}

## Columns (written separately for each market, not translations)
${hub.articles.length ? hub.articles.map((a) => `- [${a.title}](${url(a.path)}) (${a.lang}, ${a.market})`).join('\n') : '- Coming soon'}
`;
}

// ---------- 모으기 ----------
/** 만들 파일 전부: { 저장소 기준 경로: 내용 } */
export async function buildSite(root = ROOT) {
  const files = {};
  // 게임: play/index.html 이 원본 (검색 정보만 고쳐 쓴다) + 영어·일본어판
  const koHtml = playPreload(replaceSeo((await readFile(join(root, 'play/index.html'), 'utf8')).replace(/\r\n/g, '\n'), gameSeo('ko')), 'ko');
  files['play/index.html'] = koHtml;
  for (const lang of LANGS.filter((l) => l !== 'ko')) files[`${lang}/play/index.html`] = playPreload(await localGame(koHtml, lang), lang);
  for (const name of V1_GAMES) files[`play/v1/${name}/index.html`] = v1Page(name); // 새 게임 화면 13쪽: 미리 받기 목록만
  // 하키 허브(첫 화면)·칼럼·소식 받기 해지 페이지·지역 목록 (tools/build-hub.mjs)
  const hub = buildHub({ esc, md, plain, pathOf, url, seoHead, shell, block, ORG, appLd, websiteLd, verifyTags, LANGS, OG, UI, DEF, GAMES, PAGES, NAME, SITE, UPDATED });
  Object.assign(files, hub.files);
  await loadJerseyBox();
  for (const page of PAGES) for (const lang of LANGS) files[`${pathOf(lang, page.slug).slice(1)}index.html`] = contentPage(lang, page);
  files['sitemap.xml'] = sitemap(hub);
  files['sitemap-ja.xml'] = sitemap(hub, 'ja');
  for (const lang of LANGS) files[feedPath(lang).slice(1)] = rss(hub, lang);
  files['robots.txt'] = robots();
  files['llms.txt'] = llms(hub);
  files['404.html'] = notFound();
  files[VERIFY.googleFile] = `google-site-verification: ${VERIFY.googleFile}`;
  files[`${VERIFY.indexnow}.txt`] = VERIFY.indexnow; // IndexNow 키 파일 (tools/indexnow.mjs)
  return files;
}

/** 저장소의 파일과 다른 것 목록 (없으면 최신) */
export async function staleFiles(root = ROOT) {
  const files = await buildSite(root);
  const out = [];
  for (const [p, content] of Object.entries(files)) {
    let cur = null;
    try { cur = (await readFile(join(root, p), 'utf8')).replace(/\r\n/g, '\n'); } catch { /* 없음 */ }
    if (cur !== content) out.push(p);
  }
  return out;
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  if (process.argv.includes('--check')) {
    const stale = await staleFiles();
    for (const p of stale) console.log(`STALE ${p}`);
    console.log(stale.length ? 'FAIL site files are out of date: run node tools/build-site.mjs' : 'PASS site files are up to date');
    process.exit(stale.length ? 1 : 0);
  }
  const files = await buildSite();
  for (const [p, content] of Object.entries(files)) {
    await mkdir(dirname(join(ROOT, p)), { recursive: true });
    await writeFile(join(ROOT, p), content, 'utf8');
  }
  console.log(`wrote ${Object.keys(files).length} files: ${Object.keys(files).join(', ')}`);
}
