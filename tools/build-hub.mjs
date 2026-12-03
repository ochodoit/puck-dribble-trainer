// 하키 허브(첫 화면)·칼럼·소식 받기 해지 페이지·지역 목록(areas.json) 만들기. tools/build-site.mjs 가 부른다 (h = 그쪽의 도구 모음).
//  - 허브 /, /en/, /ja/ : 첫 화면 영상(있으면)·이번 주 챌린지·새 칼럼·도구(게임, 레코딩 곧 공개)·내 주변 하키 소식(지역 광고)·소식 받기·처음이라면
//  - 칼럼 /columns/<slug>/ (한국어), /en/columns/…, /ja/columns/… : 언어(시장)마다 따로 쓴 글. 번역이 아니라서 hreflang 으로 묶지 않는다.
//    목록 /columns/, /en/columns/, /ja/columns/ 은 세 언어가 같은 역할이라 hreflang 으로 묶는다
//  - /unsubscribe/ : 소식 받기 해지 (주소의 ?id=…, 검색엔진에 내지 않음)
//  - /areas.json : 지역 광고에 쓰는 도시 목록 (운영자 화면의 광고 만들기에서 위치를 고를 때도 씀)
// 화면에서 움직이는 부분(폼 보내기·광고 고르기·캘린더 파일·이번 주 게임)은 src/hub.js. 글자는 모두 여기서 정적으로 넣는다 (검색엔진이 읽게)
import { HUB, NEWS, NEWS_COUNTRIES, consentFor, CONSENT_VER, COLUMNS_PAGE, WEEKLY_MODES, HERO_VIDEO } from './hub-content.mjs';
import { AREAS } from './areas.mjs';
import { COLUMNS } from './columns/index.mjs';

const SITE_NAME = { ko: '퍽 트레이너', en: 'Puck Trainer', ja: 'パックトレーナー' };
const IG = 'puck_trainer';

export function buildHub(h) {
  const { esc, md, plain, pathOf, url, seoHead, shell, block, ORG, appLd, websiteLd, verifyTags, LANGS, OG, UI, DEF, GAMES, PAGES, NAME, SITE, UPDATED } = h;
  const files = {};
  const articles = [];
  const byLang = Object.fromEntries(LANGS.map((l) => [l, COLUMNS.filter((c) => c.lang === l).sort((a, b) => (b.published + b.slug).localeCompare(a.published + a.slug))]));
  const gameName = (lang, id) => GAMES.find((g) => g.id === id)?.[lang].name || id;
  const colPath = (c) => pathOf(c.lang, `columns/${c.slug}`);
  const dateText = (lang, d) => { const [y, m, dd] = d.split('-').map(Number); return lang === 'en' ? new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : lang === 'ja' ? `${y}年${m}月${dd}日` : `${y}년 ${m}월 ${dd}일`; };
  const textOf = (c) => { const out = []; const walk = (v) => { if (typeof v === 'string') out.push(plain(v)); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk([c.lead, c.sections, c.faq]); return out.join(' '); };
  const readMin = (c) => { const t = textOf(c); return Math.max(2, Math.round(c.lang === 'en' ? t.split(/\s+/).length / 220 : t.replace(/\s/g, '').length / 550)); };
  for (const c of COLUMNS) articles.push({ path: colPath(c), lang: c.lang, market: c.market, title: c.h1, description: c.description, published: c.published, updated: c.updated || c.published });

  // ---- 소식 받기 폼 (나라별 동의 문구는 그 나라 법에 맞춘 것, src/hub.js 가 고른 나라의 칸만 보인다) ----
  const newsForm = (lang, source, topic = 'news') => {
    const n = NEWS[lang], def = { ko: 'KR', en: 'US', ja: 'JP' }[lang];
    // 나라별 동의 문구는 그 나라 말 그대로 (법에 맞춘 문구라 번역하지 않음: lang·data-ugc)
    const consent = NEWS_COUNTRIES.map((cc) => `<fieldset class="consent" data-country="${cc}" lang="${{ KR: 'ko', JP: 'ja' }[cc] || 'en'}" data-ugc${cc === def ? '' : ' hidden'}><legend class="sr">${esc(n.countries[cc])}</legend>${consentFor(cc).map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}" value="1" required /><span>${esc(t)}</span></label>`).join('')}</fieldset>`).join('');
    return `<form class="news-form" data-news data-source="${source}" data-topic="${topic}" data-lang="${lang}" data-ver="${CONSENT_VER}" novalidate>
        <div class="news-row"><label>${esc(n.email)}<input type="email" name="email" autocomplete="email" maxlength="120" required /></label>
        <label>${esc(n.country)}<select name="country">${NEWS_COUNTRIES.map((cc) => `<option value="${cc}"${cc === def ? ' selected' : ''}>${esc(n.countries[cc])}</option>`).join('')}</select></label></div>
        ${consent}
        <p class="privacy-link"><a href="${pathOf(lang, 'privacy')}">${esc({ ko: '개인정보 처리방침의 소식 받기 항목', en: 'Privacy policy: email updates', ja: 'プライバシーポリシー（お知らせメール）' }[lang])}</a></p>
        <button type="submit" class="btn">${esc(n.submit)}</button>
        <p class="news-done" hidden>${esc(n.done)}</p>
        <p class="news-error" hidden>${esc(n.error)}</p>
      </form>`;
  };
  const calendarBtn = (lang) => `<button type="button" class="btn ghost" data-calendar data-title="${esc(NEWS[lang].calTitle)}" data-url="${url(pathOf(lang, 'play'))}">${esc(NEWS[lang].calendar)}</button>`;
  const areaOptions = (lang) => ['KR', 'JP', 'US', 'CA'].map((cc) => `<optgroup label="${esc(NEWS[lang].countries[cc])}">${AREAS.filter((a) => a.country === cc).map((a) => `<option value="${a.id}">${esc(a.name[lang])}</option>`).join('')}</optgroup>`).join('');
  const localBlock = (lang) => {
    const u = HUB[lang];
    return `<section class="hub-local" id="local" aria-labelledby="local-h">
      <h2 id="local-h">${esc(u.localTitle)}</h2>
      <p class="muted">${esc(u.localText)}</p>
      <div class="local-tools"><button type="button" class="btn ghost" data-near>${esc(u.localNear)}</button>
        <label class="area-pick">${esc(u.localPick)}<select data-area><option value="">—</option>${areaOptions(lang)}</select></label></div>
      <div class="local-ads" data-ads data-lang="${lang}" data-ad-label="${esc(u.localAd)}" aria-live="polite"><p class="muted">${esc(u.localNone)}</p></div>
      <div class="local-ask"><h3>${esc(u.localAskTitle)}</h3><p>${esc(u.localAskText)}</p><p><a class="btn ghost" href="https://ig.me/m/${IG}" target="_blank" rel="noopener">${esc(u.localAskCta)}</a></p></div>
    </section>`;
  };
  const columnCards = (lang, list) => list.length
    ? `<ul class="col-cards">${list.map((c) => `<li><a href="${colPath(c)}"><span class="col-date">${esc(dateText(lang, c.updated || c.published))}</span><b>${esc(c.h1)}</b><span>${esc(c.description)}</span></a></li>`).join('')}</ul>`
    : `<p class="muted">${esc(HUB[lang].columnsEmpty)}</p>`;

  // ---- 허브 첫 화면 ----
  for (const lang of LANGS) {
    const u = HUB[lang], v = HERO_VIDEO;
    const media = v.src
      ? `<figure class="hub-video"><video autoplay muted loop playsinline preload="metadata"${v.poster ? ` poster="${v.poster}"` : ''} width="1280" height="720" aria-label="${esc(u.videoTitle)}">${v.webm ? `<source src="${v.webm}" type="video/webm" />` : ''}<source src="${v.src}" type="video/mp4" />${v.captions ? `<track kind="captions" src="${v.captions}" srclang="${lang}" default />` : ''}</video><figcaption>${esc(u.videoNote)}</figcaption></figure>`
      : `<figure class="hub-art"><img src="/icons/hero-art.webp" width="1200" height="618" alt="${esc(u.videoTitle)}" fetchpriority="high" /><figcaption>${esc(u.videoNote)}</figcaption></figure>`;
    const weekNames = Object.fromEntries(WEEKLY_MODES.map((id) => [id, gameName(lang, id)]));
    const body = `    <section class="hub-hero">
      <p class="eyebrow">${esc(u.eyebrow)}</p>
      <h1>${esc(u.h1)}</h1>
      <p class="lead">${md(u.lead)}</p>
      <p class="hub-cta"><a class="btn" href="${pathOf(lang, 'play')}">${esc(u.playCta)}</a> <a class="btn ghost" href="${pathOf(lang, 'columns')}">${esc(u.columnsCta)}</a></p>
      ${media}
    </section>
    <section class="hub-week" aria-labelledby="week-h" data-week data-names="${esc(JSON.stringify(weekNames))}" data-modes="${WEEKLY_MODES.join(',')}" data-play="${pathOf(lang, 'play')}">
      <h2 id="week-h">${esc(u.weekTitle)} <span data-week-name>${esc(weekNames[WEEKLY_MODES[0]])}</span></h2>
      <p>${esc(u.weekText)}</p>
      <p><a class="btn" data-week-link href="${pathOf(lang, 'play')}?ch=${WEEKLY_MODES[0]}.60.normal">${esc(u.weekCta)}</a></p>
    </section>
    <section aria-labelledby="cols-h">
      <h2 id="cols-h">${esc(u.columnsTitle)}</h2>
      ${columnCards(lang, byLang[lang].slice(0, 6))}
      <p><a href="${pathOf(lang, 'columns')}">${esc(u.columnsMore)} →</a></p>
    </section>
    <section aria-labelledby="tools-h">
      <h2 id="tools-h">${esc(u.toolsTitle)}</h2>
      <div class="tools">${u.tools.map((t) => `<article class="tool tool-${t.id}"><span class="tag">${esc(t.tag)}</span><h3>${esc(t.name)}</h3><p>${esc(t.text)}</p>${t.id === 'game'
        ? `<p><a class="btn" href="${pathOf(lang, 'play')}">${esc(t.cta)}</a></p>`
        : `<details class="tool-notify"><summary class="btn ghost">${esc(t.cta)}</summary>${newsForm(lang, 'recording', 'recording')}</details>`}</article>`).join('')}</div>
    </section>
${localBlock(lang)}
    <section class="hub-news" id="news" aria-labelledby="news-h">
      <h2 id="news-h">${esc(NEWS[lang].title)}</h2>
      <p>${esc(NEWS[lang].text)}</p>
      ${newsForm(lang, 'hub')}
      <div class="news-alt"><div><p class="muted">${esc(NEWS[lang].calendarText)}</p>${calendarBtn(lang)}</div>
        <p><a class="btn ghost" href="https://www.instagram.com/${IG}/" target="_blank" rel="noopener">${esc(NEWS[lang].follow)}</a></p></div>
    </section>
    <section aria-labelledby="start-h">
      <h2 id="start-h">${esc(u.guideTitle)}</h2>
      <ul class="start-links">${u.guideLinks.map(([slug, t]) => `<li><a href="${pathOf(lang, slug)}">${esc(t)}</a></li>`).join('')}</ul>
    </section>`;
    const graph = [ORG, websiteLd(lang), appLd(lang),
      { '@type': 'WebPage', '@id': `${url(pathOf(lang))}#page`, url: url(pathOf(lang)), name: u.h1, description: u.description, inLanguage: lang, isPartOf: { '@id': `${SITE}/#website` }, publisher: { '@id': `${SITE}/#org` } }];
    if (byLang[lang].length) graph.push({ '@type': 'ItemList', name: u.columnsTitle, itemListElement: byLang[lang].slice(0, 6).map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: url(colPath(c)), name: c.h1 })) });
    if (v.src) graph.push({ '@type': 'VideoObject', name: u.videoTitle, description: u.videoNote, thumbnailUrl: [url(v.poster || OG[lang])], uploadDate: v.uploadDate, ...(v.duration ? { duration: v.duration } : {}), contentUrl: url(v.src), ...(v.youtube ? { embedUrl: v.youtube } : {}), inLanguage: lang });
    const head = seoHead({ lang, slug: '', title: u.title, description: u.description, ld: { '@context': 'https://schema.org', '@graph': graph }, extra: lang === 'ko' ? verifyTags : [] })
      + (v.src && v.poster ? `\n  <link rel="preload" as="image" href="${v.poster}" />` : '\n  <link rel="preload" as="image" href="/icons/hero-art.webp" />');
    files[`${pathOf(lang).slice(1)}index.html`] = shell(lang, { head, body, slug: '', mainClass: 'hub' });
  }

  // ---- 칼럼 목록 ----
  for (const lang of LANGS) {
    const p = COLUMNS_PAGE[lang];
    const body = `    <nav class="crumb" aria-label="${esc(UI[lang].crumbLabel)}"><a href="${pathOf(lang)}">${esc(UI[lang].home)}</a> › <span>${esc(p.crumb)}</span></nav>
    <h1>${esc(p.h1)}</h1>
    <p class="lead">${md(p.lead)}</p>
    ${columnCards(lang, byLang[lang])}
${localBlock(lang)}`;
    const ld = { '@context': 'https://schema.org', '@graph': [ORG, { '@type': 'CollectionPage', '@id': `${url(pathOf(lang, 'columns'))}#page`, url: url(pathOf(lang, 'columns')), name: p.h1, description: p.description, inLanguage: lang, isPartOf: { '@id': `${SITE}/#website` },
      mainEntity: { '@type': 'ItemList', itemListElement: byLang[lang].map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: url(colPath(c)), name: c.h1 })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: UI[lang].home, item: url(pathOf(lang)) }, { '@type': 'ListItem', position: 2, name: p.crumb, item: url(pathOf(lang, 'columns')) }] }] };
    files[`${pathOf(lang, 'columns').slice(1)}index.html`] = shell(lang, { head: seoHead({ lang, slug: 'columns', title: p.title, description: p.description, ld }), body, slug: 'columns' });
  }

  // ---- 칼럼 글 ----
  for (const c of COLUMNS) {
    const lang = c.lang, p = COLUMNS_PAGE[lang], path = colPath(c);
    const ids = c.sections.map((s, i) => `s${i + 1}`);
    const others = byLang[lang].filter((x) => x.slug !== c.slug).slice(0, 3);
    const game = c.game ? GAMES.find((g) => g.id === c.game) : null;
    const body = `    <article class="column">
    <nav class="crumb" aria-label="${esc(UI[lang].crumbLabel)}"><a href="${pathOf(lang)}">${esc(UI[lang].home)}</a> › <a href="${pathOf(lang, 'columns')}">${esc(p.crumb)}</a> › <span>${esc(c.h1)}</span></nav>
    <h1>${esc(c.h1)}</h1>
    <p class="col-meta"><time datetime="${c.updated || c.published}">${esc(p.updated)} ${esc(dateText(lang, c.updated || c.published))}</time> · ${lang === 'en' ? `${readMin(c)} ${esc(p.read)}` : lang === 'ja' ? `${readMin(c)}${esc(p.read)}` : `${readMin(c)}${esc(p.read)}`}</p>
    <p class="lead">${md(c.lead)}</p>
    <aside class="answer"><b>${esc(p.answer)}</b><p>${md(c.answer)}</p></aside>
    <nav class="col-toc" aria-label="${esc(p.toc)}"><p>${esc(p.toc)}</p><ol>${c.sections.map((s, i) => `<li><a href="#${ids[i]}">${esc(plain(s[0]))}</a></li>`).join('')}${c.faq?.length ? `<li><a href="#faq">${esc(p.faq)}</a></li>` : ''}</ol></nav>
${c.sections.map((s, i) => `    <section id="${ids[i]}"><h2>${md(s[0])}</h2>\n${s.slice(1).map((b) => `    ${block(b)}`).join('\n')}</section>`).join('\n')}
    ${game ? `<aside class="col-cta"><p><b>${esc(game[lang].name)}</b> — ${esc(game[lang].skills)}</p><p><a class="btn" href="${pathOf(lang, 'play')}?ch=${game.id}.60.normal">${esc(c.cta || p.cta)}</a></p></aside>` : `<aside class="col-cta"><p><a class="btn" href="${pathOf(lang, 'play')}">${esc(c.cta || p.cta)}</a></p></aside>`}
    ${c.faq?.length ? `<section id="faq" class="faq"><h2>${esc(p.faq)}</h2>${c.faq.map(([q, a]) => `<section class="qa"><h3>${esc(q)}</h3><p>${md(a)}</p></section>`).join('')}</section>` : ''}
    <section class="sources"><h2>${esc(p.sources)}</h2><ol>${c.sources.map(([n, u]) => `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(n)}</a></li>`).join('')}</ol></section>
    </article>
    ${others.length ? `<section class="related"><h2>${esc(p.related)}</h2>${columnCards(lang, others)}</section>` : ''}
    <section class="hub-news" id="news"><h2>${esc(NEWS[lang].title)}</h2><p>${esc(NEWS[lang].text)}</p>${newsForm(lang, 'column')}</section>
${localBlock(lang)}`;
    const ld = { '@context': 'https://schema.org', '@graph': [ORG,
      { '@type': 'Article', '@id': `${url(path)}#article`, headline: c.h1, description: c.description, inLanguage: lang, datePublished: c.published, dateModified: c.updated || c.published,
        author: { '@id': `${SITE}/#org` }, publisher: { '@id': `${SITE}/#org` }, mainEntityOfPage: url(path), image: url(OG[lang]), keywords: (c.keywords || []).join(', '),
        isPartOf: { '@id': `${SITE}/#website` }, ...(c.sources?.length ? { citation: c.sources.map(([, u]) => u) } : {}) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: UI[lang].home, item: url(pathOf(lang)) }, { '@type': 'ListItem', position: 2, name: p.crumb, item: url(pathOf(lang, 'columns')) }, { '@type': 'ListItem', position: 3, name: c.h1, item: url(path) }] },
      ...(c.faq?.length ? [{ '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) }] : [])] };
    const full = `${c.title} | ${SITE_NAME[lang]}`;
    const title = full.length <= 68 ? full : c.title;
    const head = seoHead({ lang, slug: `columns/${c.slug}`, title, description: c.description, ld, alternates: false, ogType: 'article' })
      + `\n  <meta property="article:published_time" content="${c.published}" />\n  <meta property="article:modified_time" content="${c.updated || c.published}" />`;
    files[`${path.slice(1)}index.html`] = shell(lang, { head, body, slug: `columns/${c.slug}`, langPath: (l) => pathOf(l, 'columns') });
  }

  // ---- 소식 받기 해지 (한 페이지에 세 언어) ----
  files['unsubscribe/index.html'] = shell('ko', {
    head: '<meta name="robots" content="noindex" />\n  <title>소식 받기 해지 · Unsubscribe · 配信停止 — Puck Trainer</title>',
    body: `    <section data-unsub>
      <h1>소식 받기 해지</h1>
      <p data-unsub-state="ready">아래 버튼을 누르면 이메일 소식 받기를 끊고, 저장된 이메일 주소를 지웁니다.</p>
      <p lang="en">Press the button to stop email updates and delete your saved email address.</p>
      <p lang="ja">ボタンを押すと、お知らせメールの配信を停止し、保存されたメールアドレスを削除します。</p>
      <p><button type="button" class="btn" data-unsub-go>해지 · Unsubscribe · 配信停止</button></p>
      <p data-unsub-done hidden><b>해지했어요 · Unsubscribed · 配信を停止しました</b></p>
      <p data-unsub-error hidden>해지하지 못했어요. 메일의 링크를 다시 열거나 인스타그램 DM으로 알려 주세요 · Couldn’t unsubscribe. Open the link in the email again or message us on Instagram · 停止できませんでした。メールのリンクをもう一度開くか、InstagramのDMでお知らせください。</p>
    </section>`,
    slug: 'unsubscribe',
    langPath: (l) => pathOf(l),
  });

  // ---- 지역 목록 (운영자 화면의 광고 만들기·허브의 지역 고르기와 같은 값) ----
  files['areas.json'] = JSON.stringify(AREAS) + '\n';

  return {
    files,
    articles,
    /** RSS·sitemap 용 페이지 정보 (허브·칼럼 목록) */
    info: (lang, slug) => (slug === '' ? HUB[lang] : slug === 'columns' ? { title: COLUMNS_PAGE[lang].title, description: COLUMNS_PAGE[lang].description } : null),
  };
}
