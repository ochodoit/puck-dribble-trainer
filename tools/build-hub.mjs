// 하키 허브(첫 화면)·칼럼·소식 받기 해지 페이지·지역 목록(areas.json) 만들기. tools/build-site.mjs 가 부른다 (h = 그쪽의 도구 모음).
//  - 허브 /, /en/, /ja/ : 한 편의 이야기처럼 — ① 첫 문장 + 사용 장면(바닥의 진짜 퍽이 화면의 퍽을 움직임, src/hub-demo.js) ② 준비 세 걸음
//    ③ 7가지 게임 ④ 이번 달 챌린지 ⑤ 읽을거리(칼럼) ⑥ 처음의 밤 링크 분위기로 마무리(레코딩 곧 공개·소식 받기·인스타).
//    지역 소식(광고)은 광고가 있을 때만 ⑤ 다음에 보인다. 모양은 hub.css
//  - /news/ : 소식 받기 (나라별 동의), ?topic=recording 이면 레코딩 공개 알림
//  - 칼럼 /columns/<slug>/ (한국어), /en/columns/…, /ja/columns/… : 언어(시장)마다 따로 쓴 글. 번역이 아니라서 hreflang 으로 묶지 않는다.
//    목록 /columns/, /en/columns/, /ja/columns/ 은 세 언어가 같은 역할이라 hreflang 으로 묶는다
//    글마다 표지 그림(img/columns/<lang>/<slug>.png·.webp, tools/make-column-images.mjs): 공유 미리보기·구조화 데이터는 png, 본문 위 대표 그림은 webp
//  - /unsubscribe/ : 소식 받기 해지 (주소의 ?id=…, 검색엔진에 내지 않음)
//  - /areas.json : 지역 광고에 쓰는 도시 목록 (운영자 화면의 광고 만들기에서 위치를 고를 때도 씀)
// 화면에서 움직이는 부분(폼 보내기·광고 고르기·캘린더 파일·이번 달 게임)은 src/hub.js. 글자는 모두 여기서 정적으로 넣는다 (검색엔진이 읽게)
import { HUB, NEWS, NEWS_COUNTRIES, consentFor, CONSENT_VER, COLUMNS_PAGE, MONTHLY_MODES, HERO_VIDEO } from './hub-content.mjs';
import { AREAS } from './areas.mjs';
import { COLUMNS, COVER, coverPath, coverAlt, shareAlt } from './columns/index.mjs';
import { icon, gameArt } from './guide-art.mjs';
import { ABILITIES } from '../src/ability.js';

/**
 * 허브 첫 화면 글꼴 (안내 페이지 공통 글꼴 대신, 그 언어에 쓰는 것만): 제목 Bricolage Grotesque, 본문·단추 Poppins,
 * 한국어·일본어는 그 언어의 Noto Sans 한 벌 (본문 400·500·700, 제목 800·900). 영어 페이지는 한글·일본어 글꼴을 받지 않는다
 * (다른 언어로 가는 링크 '한국어'·'日本語'는 hub.css 에서 기기 글꼴)
 */
const HUB_BASE = 'family=Bricolage+Grotesque:opsz,wght@12..96,600..800&family=Poppins:wght@400;500;600';
const HUB_FONTS = {
  ko: `https://fonts.googleapis.com/css2?${HUB_BASE}&family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap`,
  en: `https://fonts.googleapis.com/css2?${HUB_BASE}&display=swap`,
  ja: `https://fonts.googleapis.com/css2?${HUB_BASE}&family=Noto+Sans+JP:wght@400;500;700;800;900&display=swap`,
};
/** 머리줄 로고 'Puck Dribble Trainer' 글자만 (Fraunces·Caveat 를 통째로 받지 않게 text= 로 그 글자만) */
const BRAND_FONTS = `https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Fraunces:opsz,wght@9..144,900&text=${encodeURIComponent('Puck DribleTan')}&display=swap`;

const SITE_NAME = { ko: '퍽 드리블 트레이너', en: 'Puck Dribble Trainer', ja: 'パックドリブルトレーナー' };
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

  // ---- 허브 첫 화면 (이야기 순서: 첫 문장·사용 장면 → 세 걸음 → 7가지 게임 → 이번 달 챌린지 → 읽을거리 → 처음 분위기로 마무리) ----
  // 밤의 링크장 사진 (img/rink-night.webp: Gemini 로 만든 그림, 사람·글자 없음). 꾸밈 그림이라 화면 낭독기에는 숨기고(aria-hidden), alt 는 검색엔진 점검(네이버·Bing 의 'alt 없음')에 맞춰 짧게 적는다. 첫 화면은 바로, 마무리 구간은 늦게 읽는다
  const RINK_ALT = { ko: '밤의 아이스하키 링크장', en: 'An ice hockey rink at night', ja: '夜のアイスホッケーリンク' };
  const rinkPhoto = (lazy, lang) => `<picture class="h-photo" aria-hidden="true"><img src="/img/rink-night.webp" alt="${RINK_ALT[lang]}" width="1376" height="768" decoding="async"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} /></picture>`;
  // 능력치 육각형 (게임 6개 = 능력 6개, src/ability.js). 판 크기 100 × 100, 가운데 (50, 50), 반지름 27. 게임 카드는 반지름 40 자리 (hub.css 의 .hx-n0~5)
  // 그림 속 나는 예시 숫자 (진짜 능력치는 게임 화면의 내 기록에서)
  const HX = { cx: 50, cy: 50, r: 27 };
  const hxAt = (i, v) => { const a = ((i * 60 - 90) * Math.PI) / 180, r = (HX.r * v) / 100; return [HX.cx + r * Math.cos(a), HX.cy + r * Math.sin(a)]; };
  const hxPoly = (vals) => vals.map((v, i) => hxAt(i, v).map((n) => n.toFixed(2)).join(',')).join(' ');
  const HEX_ME = [72, 58, 66, 48, 55, 80], HEX_TOP = [88, 84, 86, 82, 80, 90];
  const hexSvg = (label) => `<svg class="hx-svg" viewBox="0 0 100 100" role="img" aria-label="${esc(label)}">`
    + [25, 50, 75, 100].map((v) => `<polygon class="hx-ring${v === 100 ? ' out' : ''}" points="${hxPoly(HEX_ME.map(() => v))}" />`).join('')
    + HEX_ME.map((_, i) => { const [x, y] = hxAt(i, 100); return `<line class="hx-axis" x1="${HX.cx}" y1="${HX.cy}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" />`; }).join('')
    + `<polygon class="hx-top" points="${hxPoly(HEX_TOP)}" /><g class="hx-mine"><polygon class="hx-me" points="${hxPoly(HEX_ME)}" />`
    + HEX_ME.map((v, i) => { const [x, y] = hxAt(i, v); return `<circle class="hx-dot" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="0.9" />`; }).join('') + '</g></svg>';
  const hexBlock = (lang, u) => {
    const free = GAMES.find((g) => g.id === 'free');
    const nodes = ABILITIES.map((ab, i) => `<a class="hx-node hx-n${i}" href="#try" data-try-mode="${ab.mode}"><span class="hx-card">${gameArt(ab.mode)}</span><span class="hx-label"><b>${esc(u.hexNames[ab.id])}</b><span>${esc(gameName(lang, ab.mode))}</span></span></a>`).join('');
    return `<div class="h-hex-wrap">
        <div class="h-hex" data-reveal>${hexSvg(u.hexLabel)}${nodes}</div>
        <div class="h-hex-side">
          <p class="h-hex-legend"><span><i class="hx-k-me"></i>${esc(u.hexMe)}</span><span><i class="hx-k-top"></i>${esc(u.hexTop)}</span></p>
          <p class="h-hex-note h-hex-how">${esc(u.hexHow)}</p>
          <dl class="h-hex-terms">${ABILITIES.map((ab) => `<dt>${esc(u.hexNames[ab.id])}</dt><dd>${esc(u.hexGloss[ab.id])}</dd>`).join('')}</dl>
          <a class="h-hex-free" href="#try" data-try-mode="free">${gameArt('free')}<span><span class="h-no">07</span><b>${esc(free[lang].name)}</b><span>${esc(u.hexFree)}</span></span></a>
          <p class="h-hex-note">${esc(u.hexTry)}</p>
          <p class="h-hex-note">${esc(u.hexMine)}</p>
        </div>
      </div>`;
  };
  const accent = ([a, b, c]) => `${esc(a)}${/[a-z]$/i.test(a) ? ' ' : ''}<em>${esc(b)}</em>${esc(c)}`;
  for (const lang of LANGS) {
    const u = HUB[lang], v = HERO_VIDEO, play = pathOf(lang, 'play');
    const screen = v.src
      ? `<video autoplay muted loop playsinline preload="metadata"${v.poster ? ` poster="${v.poster}"` : ''} width="1280" height="720" aria-label="${esc(u.demoLabel)}">${v.webm ? `<source src="${v.webm}" type="video/webm" />` : ''}<source src="${v.src}" type="video/mp4" />${v.captions ? `<track kind="captions" src="${v.captions}" srclang="${lang}" default />` : ''}</video>`
      : null;
    // 게임 미리 해 보기: 진짜 게임 코드(src/game.js·render.js)를 마우스·손가락으로 (src/hub-demo.js). 영상이 생기면 영상이 이 자리.
    // 아래 단추는 랭킹이 있는 6가지 게임 (자유 연습은 숨은 단추: 육각형의 자유 연습 카드로만 고른다). 화면 아래 줄 = 고른 게임의 1위 기록과 '1위 탈환하러 가기'
    const t = u.tryTop;
    for (const k of ['rank', 'go', 'first', 'none', 'loading', 'next']) if (!t?.[k]) throw new Error(`hub-content ${lang}.tryTop.${k} 없음`);
    if (!t.rank.includes('{0}') || !t.levels?.easy || !t.levels?.hard) throw new Error(`hub-content ${lang}.tryTop.rank 에 {0} 없음, 또는 levels 없음`);
    const demoWhat = (id) => { const t = u.demoWhat[id]; if (!t) throw new Error(`hub-content ${lang}.demoWhat.${id} 없음`); return t; };
    const tryBox = `<figure class="h-try" id="try" data-try data-play="${play}" data-pts="${esc(u.tryPts)}" data-laps="${esc(u.tryLaps)}">
          <button type="button" class="h-try-back" data-try-back hidden>${esc(u.tryBack)}</button>
          <div class="h-screen">
            <div class="h-stage">
              <canvas data-try-canvas width="640" height="440" tabindex="0" aria-label="${esc(u.demoLabel)}"></canvas>
              <div class="h-try-hud" data-try-hud hidden><span data-try-time></span><span data-try-say></span><span data-try-score></span></div>
              <button type="button" class="h-try-start" data-try-start><span class="m">${esc(u.tryStart[0])}</span><span class="t">${esc(u.tryStart[1])}</span></button>
              <div class="h-try-end" data-try-end hidden>
                <p class="h-try-done">${esc(u.tryDone)}</p>
                <p class="h-try-final" data-try-final></p>
                <p class="h-try-zero" data-try-zero hidden><span class="m">${esc(u.tryZero[0])}</span><span class="t">${esc(u.tryZero[1])}</span></p>
                <p class="h-try-vs" data-try-vs hidden></p>
                <p class="h-try-acts"><button type="button" class="h-btn h-try-next" data-try-next>${esc(t.next)}</button><button type="button" class="h-link" data-try-again>${esc(u.tryAgain)}</button></p>
              </div>
            </div>
            <div class="h-try-top" data-try-top data-state="loading" data-anon="${esc(u.topAnon)}" data-rank="${esc(t.rank)}" data-go="${esc(t.go)}" data-first="${esc(t.first)}" data-none="${esc(t.none)}" data-loading="${esc(t.loading)}" data-real="${esc(u.tryReal)}" data-note="${esc(u.tryNote)}" data-next="${esc(t.next)}" data-levels="${esc(JSON.stringify(t.levels))}">
              <p class="h-try-rec" aria-live="polite"><span class="h-try-rank" data-top-rank>${esc(t.rank.replace('{0}', GAMES[0][lang].name))}</span><span class="h-try-lv" data-top-lv hidden></span><span class="h-try-who"><b data-top-score></b><small data-top-unit hidden>${esc(u.tryPts)}</small><span data-top-name>${esc(t.loading)}</span></span></p>
              <a class="h-btn h-try-go" data-try-go data-cta="trytop" href="${play}?ch=${GAMES[0].id}.60.normal"><span data-go-text>${esc(t.go)}</span> →</a>
            </div>
          </div>
          <div class="h-try-modes" role="group" aria-label="${esc(u.tryModes)}">${GAMES.map((g, i) => `<button type="button" data-mode="${g.id}" data-name="${esc(g[lang].name)}" data-what="${esc(demoWhat(g.id))}" aria-pressed="${i ? 'false' : 'true'}"${g.id === 'free' ? ' hidden' : ''}>${esc(g[lang].name)}</button>`).join('')}</div>
          <figcaption class="h-try-what"><b data-try-what>${esc(demoWhat(GAMES[0].id))}</b><small>${esc(u.tryNote)}</small></figcaption>
        </figure>`;
    const weekNames = Object.fromEntries(MONTHLY_MODES.map((id) => [id, gameName(lang, id)]));
    for (const id of MONTHLY_MODES) if (!u.weekTime?.[id]) throw new Error(`hub-content ${lang}.weekTime.${id} 없음`);
    for (const k of ['teamTitle', 'teamNote', 'teamEmpty', 'teamFail', 'teamPlayers', 'teamHow', 'teamMore']) if (!u[k]) throw new Error(`hub-content ${lang}.${k} 없음`);
    if (!u.teamPlayers.includes('{n}')) throw new Error(`hub-content ${lang}.teamPlayers 에 {n} 없음`);
    const reads = byLang[lang].slice(0, 3);
    const body = `    <section class="h-hero" aria-labelledby="hero-h">
      ${rinkPhoto(false, lang)}
      <div class="h-in h-hero-in">
        <div class="h-copy">
          <p class="h-eyebrow">${esc(u.eyebrow)}</p>
          <h1 id="hero-h" class="h-title">${esc(u.h1[0])} <br />${accent(['', u.h1[1], u.h1[2]])}</h1>
          <p class="h-lead">${esc(u.lead)}</p>
          <p class="h-cta"><a class="h-btn" data-cta="hero" href="${play}">${esc(u.cta)}</a><a class="h-link" href="#how">${esc(u.ctaHow)}</a></p>
          <p class="h-safe"><b>${esc(u.safe[0])}</b> ${esc(u.safe[1])} <a href="${pathOf(lang, 'faq')}#q5">${esc(u.safe[2])}</a></p>
        </div>
        ${screen ? `<figure class="h-try h-film"><div class="h-screen">${screen}</div><figcaption class="h-film-cap">${esc(u.filmCap)}</figcaption></figure>` : tryBox}
      </div>
    </section>${screen ? `
    <section class="h-trysec" aria-labelledby="try-h">
      <div class="h-in h-trysec-in">
        <div class="h-trysec-copy"><h2 id="try-h" class="h-h2">${esc(u.tryTitle)}</h2><p>${esc(u.tryText)}</p></div>
        ${tryBox}
      </div>
    </section>` : ''}
    <section class="h-how" id="how" aria-labelledby="how-h">
      <div class="h-in h-how-in">
        <div class="h-how-head"><h2 id="how-h" class="h-h2">${esc(u.howTitle)}</h2><a class="h-more" href="${pathOf(lang, 'guide')}">${esc(u.howMore)} →</a></div>
        <ol class="h-steps">${u.steps.map(([ic, t, d], i) => `<li>${icon(ic, 'h-ico')}<span class="h-step-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join('')}</ol>
      </div>
    </section>
    <section class="h-games" aria-labelledby="games-h">
      <div class="h-in">
        <div class="h-head"><h2 id="games-h" class="h-h2">${esc(u.gamesTitle)}</h2><p>${esc(u.gamesText)}</p><a class="h-more" href="${pathOf(lang, 'games')}">${esc(u.gamesMore)} →</a></div>
        ${hexBlock(lang, u)}
      </div>
    </section>
    <section class="h-week" aria-labelledby="week-h" data-week data-names="${esc(JSON.stringify(weekNames))}" data-times="${esc(JSON.stringify(u.weekTime))}" data-modes="${MONTHLY_MODES.join(',')}" data-play="${play}">
      <div class="h-in h-week-in">
        <!-- 이번 달 게임은 방문자의 날짜로 src/hub.js 가 고른다. 그 전에는 제목만 ('이번 달 챌린지'): 첫 게임(아케이드)을 잠깐 보였다가
             다른 게임으로 바뀌지 않게, 게임 이름·시간·도전 링크는 정해진 뒤 한꺼번에 보인다 (2026-12-06 리뷰) -->
        <div class="h-week-head"><h2 class="h-week-h" id="week-h"><span class="h-week-label">${esc(u.weekTitle)}</span> <span class="h-week-name" data-week-name></span></h2>
        <p class="h-week-time" data-week-time hidden></p></div>
        <div><p class="h-week-text">${esc(u.weekText)}</p>
        <p data-week-go hidden><a class="h-btn h-btn-ink" data-week-link data-cta="week" href="${play}">${esc(u.weekCta)} →</a></p></div>
      </div>
      <div class="h-in">
        <div class="h-top" data-week-top data-empty="${esc(u.topEmpty)}" data-pts="${esc(u.tryPts)}" data-anon="${esc(u.topAnon)}" data-new="${esc(u.topNew)}">
          <div class="h-top-head"><h3>${esc(u.topTitle)}</h3><span class="h-live" data-live hidden><i aria-hidden="true"></i>${esc(u.topLive)}</span><small>${esc(u.topNote)}</small></div>
          <p class="h-top-all" data-top-all hidden>${esc(u.topAll)}</p>
          <p class="h-top-fail" data-top-fail hidden>${esc(u.topFail)}</p>
          <p class="h-sr" data-top-say aria-live="polite"></p>
          <ol class="h-top-list">${Object.entries(u.topAges).map(([g, age]) => `<li class="is-loading" data-top="${g}" data-age="${esc(`${g} ${age}`)}"><span class="h-top-age"><b>${g}</b>${esc(age)}</span><span class="h-top-who"><b data-nick>${esc(u.topLoading)}</b><span data-team></span></span><span class="h-top-score" data-score></span></li>`).join('')}</ol>
        </div>
        <div class="h-teams" id="teams" data-teams data-pts="${esc(u.tryPts)}" data-players="${esc(u.teamPlayers)}" aria-busy="true" aria-labelledby="teams-h">
          <div class="h-top-head"><h3 id="teams-h">${esc(u.teamTitle)}</h3><small>${esc(u.teamNote)}</small></div>
          <p class="h-teams-empty" data-teams-empty hidden>${esc(u.teamEmpty)}</p>
          <p class="h-top-fail" data-teams-fail hidden>${esc(u.teamFail)}</p>
          <ol class="h-teams-list" data-teams-list hidden></ol>
          <p class="h-teams-foot"><span>${esc(u.teamHow)}</span><a href="${play}?rank=teams">${esc(u.teamMore)} →</a></p>
        </div>
      </div>
    </section>
    <section class="h-reads" aria-labelledby="reads-h">
      <div class="h-in">
        <div class="h-head"><h2 id="reads-h" class="h-h2">${esc(u.readsTitle)}</h2><p>${esc(u.readsText)}</p><a class="h-more" href="${pathOf(lang, 'columns')}">${esc(u.readsMore)} →</a></div>
        <ol class="h-read-list">${reads.map((c, i) => `<li><a href="${colPath(c)}"><span class="h-no">${String(i + 1).padStart(2, '0')}</span><b>${esc(c.card || c.h1)}</b><span>${esc(c.cardText || c.description)}</span></a></li>`).join('')}</ol>
      </div>
    </section>
    <div class="h-in h-local-wrap" data-local-wrap hidden>
${localBlock(lang)}
    </div>
    <section class="h-close" aria-labelledby="close-h">
      ${rinkPhoto(true, lang)}
      <div class="h-in h-close-in">
        <h2 id="close-h" class="h-title h-title-sm">${accent(u.closeTitle)}</h2>
        <p class="h-lead">${esc(u.closeText)}</p>
        <p class="h-cta"><a class="h-btn" data-cta="close" href="${play}">${esc(u.cta)}</a><a class="h-link" href="${pathOf(lang, 'guide')}">${esc(u.guideLink)}</a></p>
        <div class="h-extras">
          <a class="h-extra" href="${pathOf(lang, 'news')}?topic=recording"><span class="h-pill">${esc(u.recording[1])}</span><b>${esc(u.recording[0])}</b><span>${esc(u.recording[2])}</span><em>${esc(u.recording[3])} →</em></a>
          <a class="h-extra" href="${pathOf(lang, 'news')}"><b>${esc(u.news[0])}</b><span>${esc(u.news[1])}</span><em>→</em></a>
          <a class="h-extra" href="https://www.instagram.com/${IG}/" target="_blank" rel="noopener"><b>${esc(u.follow)}</b><span>@${IG}</span><em>↗</em></a>
        </div>
      </div>
    </section>
    <div class="h-dock" data-dock hidden><a class="h-btn" data-cta="dock" href="${play}">${esc(u.cta)}</a></div>`;
    const graph = [ORG, websiteLd(lang), appLd(lang),
      { '@type': 'WebPage', '@id': `${url(pathOf(lang))}#page`, url: url(pathOf(lang)), name: u.title, description: u.description, inLanguage: lang, isPartOf: { '@id': `${SITE}/#website` }, publisher: { '@id': `${SITE}/#org` } }];
    if (reads.length) graph.push({ '@type': 'ItemList', name: u.readsTitle, itemListElement: reads.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: url(colPath(c)), name: c.h1 })) });
    if (v.src) graph.push({ '@type': 'VideoObject', name: u.demoLabel, description: u.lead, thumbnailUrl: [url(v.poster || OG[lang])], uploadDate: v.uploadDate, ...(v.duration ? { duration: v.duration } : {}), contentUrl: url(v.src), ...(v.youtube ? { embedUrl: v.youtube } : {}), inLanguage: lang });
    const head = seoHead({ lang, slug: '', title: u.title, description: u.description, ld: { '@context': 'https://schema.org', '@graph': graph }, extra: [...(lang === 'ko' ? verifyTags : []), ROBOTS_LARGE] })
      + '\n  <link href="/hub.css" rel="stylesheet" />'
      + (v.src && v.poster ? `\n  <link rel="preload" as="image" href="${v.poster}" />` : '');
    files[`${pathOf(lang).slice(1)}index.html`] = shell(lang, { head, body, slug: '', mainClass: 'hub', bodyClass: 'hub-page', fonts: [BRAND_FONTS, HUB_FONTS[lang]] });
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
    for (const s of c.related || []) if (!byLang[lang].some((x) => x.slug === s)) throw new Error(`칼럼 ${c.slug}: related ${s} 없음`);
    const ctaHead = c.ctaLead ? `<p>${md(c.ctaLead)}</p>` : game ? `<p><b>${esc(game[lang].name)}</b>: ${esc(game[lang].skills)}</p>` : '';
    const ctaBlock = `<aside class="col-cta">${ctaHead}<p class="col-acts"><a class="btn" data-cta="colcta" href="${pathOf(lang, 'play')}${game ? `?ch=${game.id}.60.normal` : ''}">${esc(game ? GAME_CTA[lang](game[lang].name) : p.cta)}</a>${laterBtn(lang, 'colcta', c.game)}</p></aside>`;
    const body = `    <article class="column">
    <nav class="crumb" aria-label="${esc(UI[lang].crumbLabel)}"><a href="${pathOf(lang)}">${esc(UI[lang].home)}</a> › <a href="${pathOf(lang, 'columns')}">${esc(p.crumb)}</a> › <span>${esc(c.h1)}</span></nav>
    <h1>${esc(c.h1)}</h1>
    <p class="col-meta"><time datetime="${c.updated || c.published}">${esc(metaDate(lang, dateText(lang, c.updated || c.published)))}</time>${lang === 'ja' ? '（' : ' ('}${esc(metaRead(lang, readMin(c)))}${lang === 'ja' ? '）' : ')'}</p>
    ${c.jump ? `<p class="col-jump"><a href="#s${c.jump[0]}">${esc(c.jump[1])} ↓</a></p>` : ''}
    <figure class="col-cover"><img src="${coverPath(c, 'webp')}" alt="${esc(coverAlt(c))}" width="${COVER.width}" height="${COVER.height}" decoding="async" fetchpriority="high" /></figure>
    <p class="lead">${md(c.lead)}</p>
    <aside class="answer"><b>${esc(p.answer)}</b><p>${md(c.answer)}</p></aside>
    ${c.taste ? tasteBox(lang, c.taste) : ''}
    <nav class="col-toc" aria-label="${esc(p.toc)}"><p>${esc(p.toc)}</p><ol>${c.sections.map((s, i) => `<li><a href="#${ids[i]}">${esc(plain(s[0]))}</a></li>`).join('')}${c.faq?.length ? `<li><a href="#faq">${esc(p.faq)}</a></li>` : ''}</ol></nav>
${c.sections.map((s, i) => `    <section id="${ids[i]}"><h2>${md(s[0])}</h2>\n${s.slice(1).map((b) => `    ${block(b)}`).join('\n')}</section>`).join('\n')}
    ${c.ctaAfter ? '' : ctaBlock}
    ${c.faq?.length ? `<section id="faq" class="faq"><h2>${esc(p.faq)}</h2>${c.faq.map(([q, a]) => `<section class="qa"><h3>${esc(q)}</h3><p>${md(a)}</p></section>`).join('')}</section>` : ''}
    <section class="sources"><h2>${esc(p.sources)}</h2><ol>${c.sources.map(([n, u]) => `<li><a href="${esc(u)}" rel="noopener" target="_blank">${esc(n)}</a></li>`).join('')}</ol></section>
    </article>
    ${others.length ? `<section class="related"><h2>${esc(p.related)}</h2>${columnCards(lang, others)}</section>` : ''}
    ${c.ctaAfter ? ctaBlock : ''}
    <section class="hub-news" id="news"><h2>${esc(NEWS[lang].title)}</h2><p>${esc(NEWS[lang].text)}</p>${newsForm(lang, 'column')}</section>
${localBlock(lang)}`;
    const ld = { '@context': 'https://schema.org', '@graph': [ORG,
      { '@type': 'Article', '@id': `${url(path)}#article`, headline: c.h1, description: c.description, inLanguage: lang, datePublished: c.published, dateModified: c.updated || c.published,
        author: { '@id': `${SITE}/#org` }, publisher: { '@id': `${SITE}/#org` }, mainEntityOfPage: url(path),
        image: { '@type': 'ImageObject', url: url(coverPath(c)), width: COVER.width, height: COVER.height, caption: shareAlt(c) }, keywords: (c.keywords || []).join(', '),
        isPartOf: { '@id': `${SITE}/#website` }, ...(c.sources?.length ? { citation: c.sources.map(([, u]) => u) } : {}) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: UI[lang].home, item: url(pathOf(lang)) }, { '@type': 'ListItem', position: 2, name: p.crumb, item: url(pathOf(lang, 'columns')) }, { '@type': 'ListItem', position: 3, name: c.h1, item: url(path) }] },
      ...(c.faq?.length ? [{ '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) }] : [])] };
    const full = `${c.title} | ${SITE_NAME[lang]}`;
    const title = full.length <= 68 ? full : c.title;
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
