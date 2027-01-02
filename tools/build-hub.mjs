// 하키 허브(첫 화면)·칼럼·소식 받기 해지 페이지·지역 목록(areas.json) 만들기. tools/build-site.mjs 가 부른다 (h = 그쪽의 도구 모음).
//  - 홈 /, /en/, /ja/ : 방이 링크장으로 바뀌는 첫 화면 → 게임과 실제 화면 → 코스 → TV 보며 하기, 카메라 높이 → 능력치 → 부모님 질문 (여기까지 build-home.mjs, home.css)
//    → 이번 달 챌린지(나이대별 1위, 팀 순위) → 읽을거리(칼럼) → 지역 소식(광고가 있을 때만) → 소식 줄 (여기, hub.css) → 마무리 (build-home.mjs)
//  - /news/ : 소식 받기 (나라별 동의), ?topic=recording 이면 레코딩 공개 알림
//  - 칼럼 /columns/<slug>/ (한국어), /en/columns/…, /ja/columns/… : 언어(시장)마다 따로 쓴 글. 번역이 아니라서 hreflang 으로 묶지 않는다.
//    목록 /columns/, /en/columns/, /ja/columns/ 은 세 언어가 같은 역할이라 hreflang 으로 묶는다
//    글마다 표지 그림(img/columns/<lang>/<slug>.png·.webp, tools/make-column-images.mjs): 공유 미리보기·구조화 데이터는 png, 본문 위 대표 그림은 webp
//  - /unsubscribe/ : 소식 받기 해지 (주소의 ?id=…, 검색엔진에 내지 않음)
//  - /areas.json : 지역 광고에 쓰는 도시 목록 (운영자 화면의 광고 만들기에서 위치를 고를 때도 씀)
// 화면에서 움직이는 부분(폼 보내기·광고 고르기·캘린더 파일·이번 달 게임)은 src/hub.js. 글자는 모두 여기서 정적으로 넣는다 (검색엔진이 읽게)
import { HUB, NEWS, NEWS_COUNTRIES, consentFor, CONSENT_VER, COLUMNS_PAGE, MONTHLY_MODES } from './hub-content.mjs';
import { AREAS } from './areas.mjs';
import { COLUMNS, COVER, coverPath, coverAlt, shareAlt } from './columns/index.mjs';
import { HOME_TEXT } from './home-content.mjs';
import { homeTop, homeEnd, HOME_PRELOAD } from './build-home.mjs';
import { quickBand } from './battle-content.mjs';
/** 글 가운데 상자를 시험하는 중인 대회 글(1월 말까지)에는 미니게임 띠를 넣지 않는다: 숫자가 섞이지 않게 */
const NO_QUICK = new Set(['chugaku-zenchu-chiiki-ikou', 'kokusupo-2027', 'interhigh-2027']);

/**
 * 허브 첫 화면 글꼴 (안내 페이지 공통 글꼴 대신, 그 언어에 쓰는 것만): 제목 Sansita, 본문·단추 Poppins,
 * 한국어·일본어는 그 언어의 Noto Sans 한 벌 (본문 400·500·700, 제목 800·900). 영어 페이지는 한글·일본어 글꼴을 받지 않는다
 * (다른 언어로 가는 링크 '한국어'·'日本語'는 hub.css 에서 기기 글꼴)
 */
const HUB_BASE = 'family=Poppins:wght@400;500;600;700&family=Sansita:ital,wght@0,800;0,900;1,800';
const HUB_FONTS = {
  ko: `https://fonts.googleapis.com/css2?${HUB_BASE}&family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap`,
  en: `https://fonts.googleapis.com/css2?${HUB_BASE}&display=swap`,
  ja: `https://fonts.googleapis.com/css2?${HUB_BASE}&family=Noto+Sans+JP:wght@400;500;700;800;900&display=swap`,
};
/** 머리줄 로고 'Puck Dribble Trainer' 글자만 (Fraunces·Caveat 를 통째로 받지 않게 text= 로 그 글자만) */
/** 첫 화면은 그 페이지에 나오는 글자만 담은 글꼴을 받는다 (한글 380KB -> 57KB, 일본어 800KB -> 165KB). 나중에 채워지는 별명만 기기 글꼴로 나온다 */
const homeFonts = (lang, page) => {
  const ch = [...new Set([...page.replace(/&#x?[0-9a-f]+;/gi, '')].filter((c) => c > '\u2000' || /[\x21-\x7e]/.test(c)))].sort().join('');
  return [`https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap`, `https://fonts.googleapis.com/css2?family=Noto+Sans+${lang === 'ko' ? 'KR' : 'JP'}:wght@400;500;700;800;900&text=${encodeURIComponent(ch)}&display=swap`];
};
/** 화면이 켜진 뒤 바뀌는 글 (체험 점수, 시간, 순위) 의 글자 */
const HOME_DYNAMIC = { ko: '시간초점수기록바퀴최고위명분이번달새로운영월일코스단계쉬움보통어려움콤보', ja: '時間秒点数記録周最高位人分今月新月日コース簡単普通難しいコンボ' };
const BRAND_FONTS = `https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Fraunces:opsz,wght@9..144,900&text=${encodeURIComponent('Puck DribleTan')}&display=swap`;

const IG = 'puck_trainer';
/** 검색과 디스커버에서 큰 그림으로 보여도 된다는 표시. 칼럼 글과 첫 화면 셋(/, /en/, /ja/)에 같은 줄을 넣는다 */
const ROBOTS_LARGE = '<meta name="robots" content="max-image-preview:large" />';

export function buildHub(h) {
  const { esc, md, plain, pathOf, url, seoHead, shell, block, ORG, appLd, websiteLd, verifyTags, LANGS, OG, UI, DEF, GAMES, PAGES, NAME, SITE, UPDATED } = h;
  const files = {};
  const articles = [];
  const byLang = Object.fromEntries(LANGS.map((l) => [l, COLUMNS.filter((c) => c.lang === l).sort((a, b) => (b.published + b.slug).localeCompare(a.published + a.slug))]));
  // 칼럼 끝 단추: 특정 게임으로 가면 '<게임 이름> 시작하기' (docs/glossary.md, 게임을 여는 말은 하나)
  const GAME_CTA = { ko: (n) => `${n} 시작하기`, en: (n) => `Play ${n}`, ja: (n) => `${n}をはじめる` };
  const gameName = (lang, id) => GAMES.find((g) => g.id === id)?.[lang].name || id;
  const colPath = (c) => pathOf(c.lang, `columns/${c.slug}`);
  const dateText = (lang, d) => { const [y, m, dd] = d.split('-').map(Number); return lang === 'en' ? new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : lang === 'ja' ? `${y}年${m}月${dd}日` : `${y}년 ${m}월 ${dd}일`; };
  const textOf = (c) => { const out = []; const walk = (v) => { if (typeof v === 'string') out.push(plain(v)); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk([c.lead, c.sections, c.faq]); return out.join(' '); };
  // 칼럼 날짜 줄: 읽는 시간임을 밝힌다 (훈련 시간도 분으로 쓰는 사이트라, 2026-12-06 리뷰)
  const metaDate = (lang, d) => (lang === 'en' ? `Updated ${d}` : lang === 'ja' ? `${d}更新` : `${d} 업데이트`);
  const metaRead = (lang, n) => (lang === 'en' ? `${n} min read` : lang === 'ja' ? `${n}分で読めます` : `읽는 데 ${n}분`);
  const readMin = (c) => { const t = textOf(c); return Math.max(2, Math.round(c.lang === 'en' ? t.split(/\s+/).length / 220 : t.replace(/\s/g, '').length / 550)); };
  for (const c of COLUMNS) articles.push({ path: colPath(c), lang: c.lang, market: c.market, title: c.h1, description: c.description, published: c.published, updated: c.updated || c.published });

  // ---- 소식 받기 폼: 사는 나라가 동의 항목(그 나라 법)을, 화면 언어가 글의 언어를 정한다. src/hub.js 가 고른 나라의 칸만 보인다 ----
  const newsForm = (lang, source, topic = 'news') => {
    const n = NEWS[lang], def = { ko: 'KR', en: 'US', ja: 'JP' }[lang];
    // 한국에 사는 영어·일본어 사용자도 읽을 수 있게: 한국 동의 항목도 영어 화면에선 영어로 (2026-12-06)
    const consent = NEWS_COUNTRIES.map((cc) => `<fieldset class="consent" data-country="${cc}"${cc === def ? '' : ' hidden'}><legend class="sr">${esc(n.countries[cc])}</legend>${consentFor(cc, lang).map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}" value="1" required /><span>${esc(t)}</span></label>`).join('')}</fieldset>`).join('');
    return `<form class="news-form" data-news data-source="${source}" data-topic="${topic}" data-lang="${lang}" data-ver="${CONSENT_VER}" novalidate>
        <div class="news-row"><label>${esc(n.email)}<input type="email" name="email" autocomplete="email" maxlength="120" required /></label>
        <label>${esc(n.country)}<select name="country">${NEWS_COUNTRIES.map((cc) => `<option value="${cc}"${cc === def ? ' selected' : ''}>${esc(n.countries[cc])}</option>`).join('')}</select></label></div>
        ${consent}
        <p class="privacy-link"><a href="${pathOf(lang, 'privacy')}#email">${esc({ ko: '개인정보 처리방침의 소식 받기 항목', en: 'Privacy policy: email updates', ja: 'プライバシーポリシー（お知らせメール）' }[lang])}</a></p>
        <button type="submit" class="btn">${esc(n.submit)}</button>
        <p class="news-done" hidden>${esc(n.done)}</p>
        <p class="news-error" hidden>${esc(n.error)}</p>
      </form>`;
  };
  // ---- 나중에 할 링크 (src/later.js): 휴대폰은 공유 창, 컴퓨터는 복사. 다시 온 사람은 utm_source=later 로 센다 ----
  const laterBtn = (lang, from, mode = '', cls = 'later') => {
    const l = HUB[lang].later, link = `${url(pathOf(lang, 'play'))}?${mode ? `ch=${mode}.60.normal&` : ''}utm_source=later&utm_medium=share&utm_campaign=net2612`;
    return `<button type="button" class="${cls}" data-later="${from}" data-url="${esc(link)}" data-title="${esc(l.title)}"><span class="m">${esc(l.copy)}</span><span class="t">${esc(l.send)}</span></button><span class="later-done" data-later-done role="status" hidden><span data-ok>${esc(l.done)}</span><span data-url-text></span></span>`;
  };
  // ---- 칼럼 안 맛보기: 집 연습 글의 첫 답 바로 아래 (2026-12-17). 진짜 게임 코드를 15초만, 카메라 없이 (src/hub-demo.js data-taste) ----
  const tasteBox = (lang, mode) => {
    const u = HUB[lang], s = u.taste, play = pathOf(lang, 'play');
    if (!['obstacle', 'figure8', 'reaction'].includes(mode)) throw new Error(`맛보기에 쓸 수 없는 게임: ${mode}`); // 아케이드는 15초에 점수가 잘 안 나고, 와이드와 퀵 핸즈는 훈련 3개로 나뉘어 너무 짧다
    return `<figure class="taste" data-taste data-mode="${mode}" data-sec="15" data-calm="6" data-play="${play}" data-pts="${esc(u.tryPts)}" data-laps="${esc(u.tryLaps)}">
      <figcaption><b>${esc(s.title.replace('{0}', gameName(lang, mode)))}</b><span>${esc(u.demoWhat[mode])}${lang === 'ja' ? '' : ' '}${esc(s.sub)}</span></figcaption>
      <div class="taste-stage">
        <canvas data-try-canvas width="640" height="400" tabindex="0" aria-label="${esc(u.demoLabel)}"></canvas>
        <div class="taste-hud" data-try-hud hidden><span data-try-time></span><span data-try-say></span><span data-try-score></span></div>
        <button type="button" class="taste-start" data-try-start>${esc(u.tryStart[0])}</button>
        <div class="taste-end" data-try-end hidden>
          <p class="taste-final" data-try-final></p>
          <p class="taste-zero" data-try-zero hidden><span class="m">${esc(u.tryZero[0])}</span><span class="t">${esc(u.tryZero[1])}</span></p>
          <p class="taste-need">${esc(s.need)}</p>
          <p class="taste-acts"><a class="btn" data-try-go data-cta="taste" href="${play}?ch=${mode}.60.normal">${esc(s.go)}</a>${laterBtn(lang, 'taste', mode)}</p>
          <button type="button" class="taste-again" data-try-again>${esc(u.tryAgain)}</button>
        </div>
      </div>
    </figure>`;
  };
  const calendarBtn = (lang) => `<button type="button" class="btn ghost" data-calendar data-title="${esc(NEWS[lang].calTitle)}" data-url="${url(pathOf(lang, 'play'))}">${esc(NEWS[lang].calBtn)}</button>`;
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
    ? `<ul class="col-cards">${list.map((c) => `<li><a href="${colPath(c)}"><span class="col-date">${esc(dateText(lang, c.updated || c.published))}</span><b>${esc(c.card || c.h1)}</b><span>${esc(c.cardText || c.description)}</span></a></li>`).join('')}</ul>`
    : `<p class="muted">${esc(COLUMNS_PAGE[lang].empty)}</p>`;

  // ---- 홈: 위쪽(방과 링크장, 게임, 코스, 카메라, 능력치, 부모님 질문)과 마무리는 build-home.mjs. 여기서는 그 사이의 챌린지, 칼럼, 지역 소식, 소식 줄 ----
  for (const lang of LANGS) {
    const u = HUB[lang], play = pathOf(lang, 'play');
    const weekNames = Object.fromEntries(MONTHLY_MODES.map((id) => [id, gameName(lang, id)]));
    for (const id of MONTHLY_MODES) if (!u.weekTime?.[id]) throw new Error(`hub-content ${lang}.weekTime.${id} 없음`);
    for (const k of ['teamTitle', 'teamNote', 'teamEmpty', 'teamFail', 'teamPlayers', 'teamMore']) if (!u[k]) throw new Error(`hub-content ${lang}.${k} 없음`);
    if (!u.teamPlayers.includes('{n}')) throw new Error(`hub-content ${lang}.teamPlayers 에 {n} 없음`);
    const reads = byLang[lang].slice(0, 3);
    const body = `${homeTop(lang, { esc, pathOf })}
    <section class="h-week" data-see="08_challenge" aria-labelledby="week-h" data-week data-names="${esc(JSON.stringify(weekNames))}" data-times="${esc(JSON.stringify(u.weekTime))}" data-whats="${esc(JSON.stringify(Object.fromEntries(MONTHLY_MODES.map((m) => [m, HOME_TEXT[lang].what[m][0]]))))}" data-modes="${MONTHLY_MODES.join(',')}" data-play="${play}">
      <div class="h-in h-week-in">
        <!-- 이번 달 게임은 방문자의 날짜로 src/hub.js 가 고른다. 그 전에는 제목만 ('이번 달 챌린지'): 첫 게임(아케이드)을 잠깐 보였다가
             다른 게임으로 바뀌지 않게, 게임 이름·시간·도전 링크는 정해진 뒤 한꺼번에 보인다 (2026-12-06 리뷰) -->
        <img class="h-week-art" data-week-art hidden alt="" width="350" height="525" loading="lazy">
        <div class="h-week-head"><h2 class="h-week-h" id="week-h"><span class="h-week-label">${esc(u.weekTitle)}</span> <span class="h-week-name" data-week-name></span></h2>
        <p class="h-week-time" data-week-time hidden></p></div>
        <div><p class="h-week-what" data-week-what hidden></p>
        <p data-week-go hidden><a class="h-btn h-btn-ink" data-week-link data-cta="week" href="${play}">${esc(u.weekCta)} →</a></p></div>
      </div>
      <div class="h-in">
        <div class="h-top" data-week-top data-pal="${esc(u.topPal.who)}" data-pts="${esc(u.tryPts)}" data-anon="${esc(u.topAnon)}" data-new="${esc(u.topNew)}">
          <details class="h-ages" open><summary class="h-top-head"><h3>${esc(u.topTitle)}</h3><span class="h-live" data-live hidden><i aria-hidden="true"></i>${esc(u.topLive)}</span></summary>
          <p class="h-note" data-real-note>${esc(u.topNote)}</p><p class="h-note" data-pal-note hidden>${esc(u.topPal.note)}</p>
          <p class="h-top-fail" data-top-fail hidden>${esc(u.topFail)}</p>
          <p class="h-sr" data-top-say aria-live="polite"></p>
          <ol class="h-top-list">${Object.entries(u.topAges).map(([g, age]) => `<li class="is-loading" data-top="${g}" data-age="${esc(lang !== 'ko' ? age : `${g} ${age}`)}"><span class="h-top-age">${lang !== 'ko' ? '' : `<b>${g}</b>`}${esc(age)}</span><span class="h-face" aria-hidden="true"></span><span class="h-top-who"><b data-nick>${esc(u.topLoading)}</b><span data-team></span></span><span class="h-top-score" data-score></span></li>`).join('')}</ol></details>
        </div>
        <div class="h-teams" id="teams" data-teams data-pal="${esc(u.topPal.team)}" data-pts="${esc(u.tryPts)}" data-players="${esc(u.teamPlayers)}" aria-busy="true" aria-labelledby="teams-h">
          <details class="h-ages" open><summary class="h-top-head"><h3 id="teams-h">${esc(u.teamTitle)}</h3></summary>
          <p class="h-note">${esc(u.teamNote)}</p>
          <p class="h-teams-empty" data-teams-empty hidden>${esc(u.teamEmpty)}</p>
          <p class="h-top-fail" data-teams-fail hidden>${esc(u.teamFail)}</p>
          <ol class="h-teams-list" data-teams-list hidden></ol>
          <p class="h-teams-foot"><a href="${play}?rank=teams">${esc(u.teamMore)} →</a></p></details>
        </div>
      </div>
    </section>
    <section class="h-reads" data-see="09_articles" aria-labelledby="reads-h">
      <div class="h-in">
        <div class="h-head"><h2 id="reads-h" class="h-h2">${esc(u.readsTitle)}</h2><a class="h-more" href="${pathOf(lang, 'columns')}">${esc(u.readsMore)} →</a></div>
        <ol class="h-read-list">${reads.map((c, i) => `<li><a href="${colPath(c)}"><img src="/img/columns/${lang}/${c.slug}-240.webp" alt="" width="240" height="126" loading="lazy"><b>${esc(c.card || c.h1)}</b></a></li>`).join('')}</ol>
      </div>
    </section>
    <div class="h-in h-local-wrap" data-local-wrap hidden>
${localBlock(lang)}
    </div>
${homeEnd(lang, { esc, pathOf })}
    <div class="h-in">
        <div class="h-extras">
          <a class="h-extra" href="${pathOf(lang, 'news')}?topic=recording"><span class="h-pill">${esc(u.recording[1])}</span><b>${esc(u.recording[0])}</b><em>${esc(u.recording[3])} →</em></a>
          <a class="h-extra" href="${pathOf(lang, 'news')}"><b>${esc(u.news[0])}</b><em>${esc(u.news[2])} →</em></a>
          <a class="h-extra" href="https://www.instagram.com/${IG}/" target="_blank" rel="noopener"><b>${esc(u.follow)}</b><em>${esc(u.followGo)} ↗</em></a>
        </div>
    </div>`;
    const graph = [ORG, websiteLd(lang), appLd(lang),
      { '@type': 'WebPage', '@id': `${url(pathOf(lang))}#page`, url: url(pathOf(lang)), name: u.title, description: u.description, inLanguage: lang, isPartOf: { '@id': `${SITE}/#website` }, publisher: { '@id': `${SITE}/#org` } }];
    if (reads.length) graph.push({ '@type': 'ItemList', name: u.readsTitle, itemListElement: reads.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: url(colPath(c)), name: c.h1 })) });
    const head = seoHead({ lang, slug: '', title: u.title, description: u.description, ld: { '@context': 'https://schema.org', '@graph': graph }, extra: [...(lang === 'ko' ? verifyTags : []), ROBOTS_LARGE] })
      + `\n  ${HOME_PRELOAD}\n  <link href="/hub.css" rel="stylesheet" />\n  <link href="/home.css" rel="stylesheet" />`;
    // 한국어와 일본어는 완성된 쪽에 나온 글자를 모아 글꼴 주소를 만든다 (머리줄과 바닥글 글자도 빠지지 않게 두 번 만든다)
    const home = (fonts) => shell(lang, { head, body, slug: '', mainClass: 'hub', bodyClass: 'hub-page home-page', fonts });
    files[`${pathOf(lang).slice(1)}index.html`] = home(lang === 'en' ? [BRAND_FONTS, HUB_FONTS.en] : [BRAND_FONTS, ...homeFonts(lang, home([]) + HOME_DYNAMIC[lang])]);
  }

  // ---- 소식 받기 페이지 /news/ (허브·결과 화면·레코딩 '공개되면 알림 받기'가 여기로. ?topic=recording 이면 레코딩 알림) ----
  for (const lang of LANGS) {
    const n = NEWS[lang];
    const body = `    <nav class="crumb" aria-label="${esc(UI[lang].crumbLabel)}"><a href="${pathOf(lang)}">${esc(UI[lang].home)}</a> › <span>${esc(n.title)}</span></nav>
    <h1>${esc(n.title)}</h1>
    <p class="lead">${esc(n.text)}</p>
    ${newsForm(lang, 'hub')}
    <section class="news-alt-block"><h2>${esc(n.calendar)}</h2><p class="muted">${esc(n.calendarText)}</p><p>${calendarBtn(lang)}</p></section>
    <p><a class="btn ghost" href="https://www.instagram.com/${IG}/" target="_blank" rel="noopener">${esc(n.follow)}</a></p>`;
    const ld = { '@context': 'https://schema.org', '@graph': [ORG, { '@type': 'WebPage', '@id': `${url(pathOf(lang, 'news'))}#page`, url: url(pathOf(lang, 'news')), name: n.title, description: n.pageDesc, inLanguage: lang, isPartOf: { '@id': `${SITE}/#website` } }] };
    files[`${pathOf(lang, 'news').slice(1)}index.html`] = shell(lang, { head: seoHead({ lang, slug: 'news', title: n.pageTitle, description: n.pageDesc, ld }), body, slug: 'news' });
  }

  // ---- 칼럼 목록 ----
  for (const lang of LANGS) {
    const p = COLUMNS_PAGE[lang];
    const body = `    <nav class="crumb" aria-label="${esc(UI[lang].crumbLabel)}"><a href="${pathOf(lang)}">${esc(UI[lang].home)}</a> › <span>${esc(p.crumb)}</span></nav>
    <h1>${esc(p.h1)}</h1>
    <p class="lead">${md(p.lead)}</p>
    ${quickBand(lang, 'columns', esc)}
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
    // 관련 글: 글이 고른 것(related, 예: 위로가 먼저인 부모 글은 다른 부모 글) 먼저, 나머지는 목록 순서
    const picked = (c.related || []).map((s) => byLang[lang].find((x) => x.slug === s)).filter(Boolean);
    const others = [...picked, ...byLang[lang].filter((x) => x.slug !== c.slug && !picked.includes(x))].slice(0, 3);
    const game = c.game ? GAMES.find((g) => g.id === c.game) : null;
    if (c.jump && !(c.jump[0] >= 1 && c.jump[0] <= c.sections.length)) throw new Error(`칼럼 ${c.slug}: jump 섹션 번호가 없음`);
    if (c.ctaAt && (c.ctaAfter || !(c.ctaAt >= 1 && c.ctaAt <= c.sections.length))) throw new Error(`칼럼 ${c.slug}: ctaAt 섹션 번호가 없음`);
    for (const s of c.related || []) if (!byLang[lang].some((x) => x.slug === s)) throw new Error(`칼럼 ${c.slug}: related ${s} 없음`);
    const ctaHead = c.ctaLead ? `<p>${md(c.ctaLead)}</p>` : game ? `<p><b>${esc(game[lang].name)}</b>: ${esc(game[lang].skills)}</p>` : '';
    const ctaBlock = `<aside class="col-cta">${ctaHead}<p class="col-acts"><a class="btn" data-cta="colcta" href="${pathOf(lang, 'play')}${game ? `?ch=${game.id}.60.normal` : ''}">${esc(c.ctaBtn || (game ? GAME_CTA[lang](game[lang].name) : p.cta))}</a>${laterBtn(lang, 'colcta', c.game)}</p></aside>`;
    // 글 가운데 작은 게임 상자 (c.mid): 답을 찾자마자 떠나는 절 안에. at = [절 번호, 그 절의 몇 번째 덩어리 뒤]
    if (c.mid && !(c.sections[c.mid.at[0] - 1]?.length > c.mid.at[1] && c.mid.at[1] >= 1)) throw new Error(`칼럼 ${c.slug}: mid 자리가 없음`);
    const midBox = c.mid ? `\n    <aside class="col-mid"><p>${md(c.mid.lead)}</p><p><a class="btn" data-cta="colmid" href="${pathOf(lang, 'play')}${game ? `?ch=${game.id}.60.normal` : ''}">${esc(c.mid.btn)}</a></p></aside>` : '';
    const body = `    <article class="column">
    <nav class="crumb" aria-label="${esc(UI[lang].crumbLabel)}"><a href="${pathOf(lang)}">${esc(UI[lang].home)}</a> › <a href="${pathOf(lang, 'columns')}">${esc(p.crumb)}</a> › <span>${esc(c.h1)}</span></nav>
    <h1>${esc(c.h1)}</h1>
    <p class="col-meta"><time datetime="${c.updated || c.published}">${esc(metaDate(lang, dateText(lang, c.updated || c.published)))}</time>${lang === 'ja' ? '（' : ' ('}${esc(metaRead(lang, readMin(c)))}${lang === 'ja' ? '）' : ')'}</p>
    ${c.jump ? `<p class="col-jump"><a href="#s${c.jump[0]}">${esc(c.jump[1])} ↓</a></p>` : ''}
    <figure class="col-cover"><img src="${coverPath(c, 'webp')}" alt="${esc(coverAlt(c))}" width="${COVER.width}" height="${COVER.height}" decoding="async" fetchpriority="high" /></figure>
    <p class="lead">${md(c.lead)}</p>
    <aside class="answer"><b>${esc(p.answer)}</b><p>${md(c.answer)}</p></aside>
    ${c.taste ? tasteBox(lang, c.taste) : ''}
    <nav class="col-toc" aria-label="${esc(p.toc)}"><details><summary>${esc(p.toc)}</summary><ol>${c.sections.map((s, i) => `<li><a href="#${ids[i]}">${esc(plain(s[0]))}</a></li>`).join('')}${c.faq?.length ? `<li><a href="#faq">${esc(p.faq)}</a></li>` : ''}</ol></details></nav>
${c.sections.map((s, i) => `    <section id="${ids[i]}"><h2>${md(s[0])}</h2>\n${s.slice(1).map((b, j) => `    ${block(b)}${c.mid?.at[0] === i + 1 && c.mid.at[1] === j + 1 ? midBox : ''}`).join('\n')}</section>${c.ctaAt === i + 1 ? `\n    ${ctaBlock}` : ''}`).join('\n')}
    ${c.ctaAfter || c.ctaAt ? '' : ctaBlock}
    ${c.faq?.length ? `<section id="faq" class="faq"><h2>${esc(p.faq)}</h2>${c.faq.map(([q, a]) => `<section class="qa"><h3>${esc(q)}</h3><p>${md(a)}</p></section>`).join('')}</section>` : ''}
    <section class="sources"><h2>${esc(p.sources)}</h2><ol>${c.sources.map(([n, u]) => (u ? `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(n)}</a></li>` : `<li>${esc(n)}</li>`)).join('')}</ol></section>
    </article>
    ${NO_QUICK.has(c.slug) ? '' : `${quickBand(lang, 'column', esc)}\n    `}${others.length ? `<section class="related"><h2>${esc(p.related)}</h2>${columnCards(lang, others)}</section>` : ''}
    ${c.ctaAfter ? ctaBlock : ''}
    <section class="hub-news" id="news"><h2>${esc(NEWS[lang].title)}</h2><p>${esc(NEWS[lang].text)}</p>${newsForm(lang, 'column')}</section>
${localBlock(lang)}`;
    const ld = { '@context': 'https://schema.org', '@graph': [ORG,
      { '@type': 'Article', '@id': `${url(path)}#article`, headline: c.h1, description: c.description, inLanguage: lang, datePublished: c.published, dateModified: c.updated || c.published,
        author: { '@id': `${SITE}/#org` }, publisher: { '@id': `${SITE}/#org` }, mainEntityOfPage: url(path),
        image: { '@type': 'ImageObject', url: url(coverPath(c)), width: COVER.width, height: COVER.height, caption: shareAlt(c) }, keywords: (c.keywords || []).join(', '),
        isPartOf: { '@id': `${SITE}/#website` }, ...(c.sources?.length ? { citation: c.sources.map(([, u]) => u).filter(Boolean) } : {}) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: UI[lang].home, item: url(pathOf(lang)) }, { '@type': 'ListItem', position: 2, name: p.crumb, item: url(pathOf(lang, 'columns')) }, { '@type': 'ListItem', position: 3, name: c.h1, item: url(path) }] },
      ...(c.faq?.length ? [{ '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) }] : [])] };
    // 칼럼은 제목만 (사이트 이름은 검색 결과에 따로 나온다. 제목을 짧게: 2026-12-29 사용자 요청)
    const title = c.title;
    // 글마다 표지 그림: 공유 미리보기·구글 디스커버는 제목+사진 png, 본문 위는 사진 webp. max-image-preview:large: 디스커버·검색에서 큰 그림으로 보여도 된다는 표시
    const head = seoHead({ lang, slug: `columns/${c.slug}`, title, description: c.description, ld, alternates: false, ogType: 'article',
      image: coverPath(c), imageAlt: shareAlt(c), extra: [ROBOTS_LARGE] })
      + `\n  <meta property="article:published_time" content="${c.published}" />\n  <meta property="article:modified_time" content="${c.updated || c.published}" />`;
    files[`${path.slice(1)}index.html`] = shell(lang, { head, body, slug: `columns/${c.slug}`, langPath: (l) => pathOf(l, 'columns') });
  }

  // ---- 소식 받기 해지 (한 페이지에 세 언어) ----
  files['unsubscribe/index.html'] = shell('ko', {
    head: '<meta name="robots" content="noindex" />\n  <title>소식 받기 해지 | Unsubscribe | 配信停止 | Puck Dribble Trainer</title>',
    body: `    <section data-unsub>
      <h1>소식 받기 해지</h1>
      <p data-unsub-state="ready">아래 버튼을 누르면 이메일 소식 받기를 끊고, 저장된 이메일 주소를 지웁니다.</p>
      <p lang="en">Press the button to stop email updates and delete your saved email address.</p>
      <p lang="ja">ボタンを押すと、お知らせメールの配信を停止し、保存されたメールアドレスを削除します。</p>
      <p><button type="button" class="btn" data-unsub-go>해지 / Unsubscribe / 配信停止</button></p>
      <p data-unsub-done hidden><b>해지했어요.</b><br><b lang="en">Unsubscribed.</b><br><b lang="ja">配信を停止しました。</b></p>
      <p data-unsub-error hidden>해지하지 못했어요. 메일의 링크를 다시 열거나 인스타그램 DM으로 알려 주세요.<br><span lang="en">Couldn’t unsubscribe. Open the link in the email again or message us on Instagram.</span><br><span lang="ja">停止できませんでした。メールのリンクをもう一度開くか、InstagramのDMでお知らせください。</span></p>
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
    info: (lang, slug) => (slug === '' ? HUB[lang] : slug === 'columns' ? { title: COLUMNS_PAGE[lang].title, description: COLUMNS_PAGE[lang].description } : slug === 'news' ? { title: NEWS[lang].pageTitle, description: NEWS[lang].pageDesc } : null),
  };
}
