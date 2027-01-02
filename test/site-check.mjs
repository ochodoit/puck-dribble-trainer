// 검색엔진·AI 검색용 파일 검사: tools/build-site.mjs 로 만든 파일이 최신인지, 페이지마다 검색 정보가 빠짐없는지.
// 사용: node test/site-check.mjs  (run.mjs 에서도 호출)
import { readFile, access } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const HANGUL = /[ㄱ-ㆎ가-힣]/;

export async function checkSite() {
  const { staleFiles, translateHtml, pathOf, LANGS, SHARED_SLUGS } = await import('../tools/build-site.mjs');
  const { COLUMNS, COVER, coverPath, COVER_LIST } = await import('../tools/columns/index.mjs');
  let covers = {}; try { covers = JSON.parse(await readFile(join(ROOT, COVER_LIST), 'utf8')); } catch { /* 없음: 아래에서 칼럼마다 실패 */ }
  const { PHOTOS } = await import('../tools/columns/covers.mjs');
  const { SITE, PAGES, DEF, VERIFY, UPDATED } = await import('../tools/site-content.mjs');
  const logs = [];
  let ok = true;
  const check = (name, cond, detail) => { logs.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); if (!cond) ok = false; };

  const stale = await staleFiles();
  // 홈 읽을거리의 작은 그림(-240.webp)이 실제로 있는지 (2026-12-20: 9개가 빠져 그림이 깨져 보였다)
  const noThumb = [];
  for (const f of ['index.html', 'en/index.html', 'ja/index.html']) {
    for (const m of (await readFile(join(ROOT, f), 'utf8')).matchAll(/<img[^>]* src="(\/img\/[^"]+)"/g)) { try { await access(join(ROOT, m[1].slice(1))); } catch { noThumb.push(`${f} ${m[1]}`); } }
  }
  check('IMG1 every picture on the three home pages exists', noThumb.length === 0, noThumb);
  check('SEO1 generated site files are up to date (node tools/build-site.mjs)', stale.length === 0, stale);

  const pages = [];
  for (const lang of LANGS) for (const slug of SHARED_SLUGS) pages.push({ lang, slug, file: `${pathOf(lang, slug).slice(1)}index.html`, url: SITE + pathOf(lang, slug) });
  // 칼럼 글: 그 언어에만 있는 글이라 hreflang 묶음이 없다 (single)
  for (const c of COLUMNS) { const slug = `columns/${c.slug}`; pages.push({ lang: c.lang, slug, single: true, col: c, file: `${pathOf(c.lang, slug).slice(1)}index.html`, url: SITE + pathOf(c.lang, slug) }); }
  const bad = [];
  for (const p of pages) {
    const h = await readFile(join(ROOT, p.file), 'utf8');
    const get = (re) => (re.exec(h) || [])[1];
    const title = get(/<title>([^<]+)<\/title>/), desc = get(/<meta name="description" content="([^"]+)"/);
    const canon = get(/<link rel="canonical" href="([^"]+)"/), og = get(/<meta property="og:image" content="([^"]+)"/);
    const alts = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]}=${m[2]}`);
    let ld = null; try { ld = JSON.parse(get(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)); } catch { /* 아래에서 실패 */ }
    let ogFile = false; try { await access(join(ROOT, og.replace(SITE + '/', ''))); ogFile = true; } catch { /* 없음 */ }
    const problems = [];
    if (!h.startsWith('<!doctype html>\n') || !new RegExp(`<html lang="${p.lang}">`).test(h)) problems.push('doctype/lang');
    if (!title || title.length < 10 || title.length > 70) problems.push(`title(${title?.length})`);
    if (!desc || desc.length < 50 || desc.length > 200) problems.push(`description(${desc?.length})`);
    if (canon !== p.url) problems.push(`canonical ${canon}`);
    if (alts.join() !== (p.single ? '' : [...LANGS.map((l) => `${l}=${SITE}${pathOf(l, p.slug)}`), `x-default=${SITE}${pathOf('ko', p.slug)}`].join())) problems.push(`hreflang ${alts.join()}`);
    if (!ogFile) problems.push(`og:image ${og}`);
    if (!ld || !Array.isArray(ld['@graph'])) problems.push('json-ld');
    if (p.lang !== 'ko') { const left = []; translateHtml(h.replace(/<title>[^<]*<\/title>/, ''), (s) => { left.push(s); return s; }); if (left.length) problems.push(`korean text: ${left.slice(0, 3).join(' | ')}`); }
    if (!h.includes(DEF[p.lang])) problems.push('one-line definition');
    // 칼럼: 글마다 자기 표지 그림 (공유 미리보기 png + 본문 위 webp, tools/make-column-images.mjs), 지금 제목으로 만든 것
    if (p.col) {
      const c = p.col, art = ld?.['@graph']?.find((x) => x['@type'] === 'Article');
      const img = new RegExp(`<img src="${coverPath(c, 'webp')}" alt="([^"]+)" width="${COVER.width}" height="${COVER.height}"`).exec(h);
      let webp = false; try { await access(join(ROOT, coverPath(c, 'webp').slice(1))); webp = true; } catch { /* 없음 */ }
      if (og !== SITE + coverPath(c) || get(/<meta name="twitter:image" content="([^"]+)"/) !== og || art?.image?.url !== og) problems.push(`cover not this column's own (og ${og})`);
      if (!img || !webp) problems.push(`cover <img> (webp file, width/height, alt) ${coverPath(c, 'webp')}`);
      if (covers[`${c.lang}/${c.slug}`] !== c.h1) problems.push('cover made for another title: node tools/make-column-images.mjs ' + c.slug);
      // 표지 사진 설명: tools/columns/covers.mjs 에 그 글의 사진 alt 가 있고, 본문 위 그림의 alt 가 그것
      const ph = PHOTOS[`${c.lang}/${c.slug}`];
      if (!ph?.alt || img?.[1] !== ph.alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')) problems.push('cover photo alt missing in tools/columns/covers.mjs');
    }
    if (problems.length) bad.push(`${p.file}: ${problems.join(', ')}`);
  }
  check(`SEO2 ${pages.length} pages: title, description, canonical, hreflang pairs, share image, JSON-LD, definition; English and Japanese pages have no Korean text; each column has its own cover photo (with alt) and a share image made for its title`, bad.length === 0, bad);

  const home = await readFile(join(ROOT, 'index.html'), 'utf8');
  const faq = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(await readFile(join(ROOT, 'faq/index.html'), 'utf8'))[1]);
  const faqPage = faq['@graph'].find((x) => x['@type'] === 'FAQPage');
  const app = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(home)[1])['@graph'].find((x) => [].concat(x['@type']).includes('WebApplication'));
  check('SEO3 structured data: free web app (price 0) with 14 games, FAQ page answers every question', app?.offers?.price === '0' && app?.featureList?.length === 14 && app?.isAccessibleForFree === true
    && faqPage?.mainEntity?.length === PAGES.find((p) => p.slug === 'faq').ko.faq.length && faqPage.mainEntity.every((q) => q.acceptedAnswer.text.length > 20), { app: app?.name, faq: faqPage?.mainEntity?.length });
  check('SEO4 search engine ownership tags on the home page and the Google file', home.includes(`name="google-site-verification" content="${VERIFY.google}"`) && home.includes(`name="msvalidate.01" content="${VERIFY.bing}"`) && home.includes(`name="naver-site-verification" content="${VERIFY.naver}"`)
    && (await readFile(join(ROOT, VERIFY.googleFile), 'utf8')).trim() === `google-site-verification: ${VERIFY.googleFile}`);

  const sm = await readFile(join(ROOT, 'sitemap.xml'), 'utf8'), robots = await readFile(join(ROOT, 'robots.txt'), 'utf8'), llms = await readFile(join(ROOT, 'llms.txt'), 'utf8');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  check('SEO5 sitemap lists every page once with hreflang; robots allows all crawlers and points to the sitemap; llms.txt summarizes the site', locs.length === pages.length && pages.every((p) => locs.includes(p.url))
    && /User-agent: \*\nAllow: \/\n/.test(robots) && !/Disallow/.test(robots) && robots.includes(`Sitemap: ${SITE}/sitemap.xml`) && robots.trimEnd().endsWith(`#DaumWebMasterTool:${VERIFY.daum}`) && llms.startsWith('# Puck Dribble Trainer') && llms.includes(DEF.en) && llms.includes(DEF.ko), { locs: locs.length });

  // 네이버 서치어드바이저용: 사이트맵 날짜(lastmod) + RSS 피드. 페이지마다 날짜가 있고, RSS 에 모든 페이지가 한 번씩, 모든 페이지 head 가 RSS 를 알린다
  const lastmods = [...sm.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map((m) => m[1]);
  // 피드는 언어마다 하나 (rss.xml 한국어, en/rss.xml, ja/rss.xml). 페이지는 자기 언어 피드에만 한 번씩, 자기 언어 피드를 알린다
  const { feedPath } = await import('../tools/build-site.mjs');
  const dates = Object.values(UPDATED);
  const feedBad = [], noRssLink = [];
  let itemCount = 0;
  for (const lang of LANGS) {
    const feed = await readFile(join(ROOT, feedPath(lang).slice(1)), 'utf8');
    const items = [...feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<pubDate>([^<]+)<\/pubDate>[\s\S]*?<\/item>/g)];
    const mine = pages.filter((p) => p.lang === lang);
    itemCount += items.length;
    if (!feed.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"') || !feed.includes(`<language>${lang}</language>`) || !feed.includes(`<link>${SITE}${pathOf(lang, '')}</link>`)
      || items.length !== mine.length || !mine.every((p) => items.some((m) => m[1] === p.url)) || !items.every((m) => !Number.isNaN(Date.parse(m[2])))) feedBad.push(lang);
    const rssLink = `<link rel="alternate" type="application/rss+xml" href="${SITE}${feedPath(lang)}" />`;
    for (const p of mine) if (!(await readFile(join(ROOT, p.file), 'utf8')).includes(rssLink)) noRssLink.push(p.file);
  }
  check('SEO6 sitemap has a lastmod for every page; one RSS 2.0 feed per language (rss.xml = Korean only, for Naver) lists that language\'s pages once with a valid date; every page links its own feed', lastmods.length === pages.length
    && dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)))
    && feedBad.length === 0 && itemCount === pages.length && noRssLink.length === 0, { lastmods: lastmods.length, items: itemCount, feedBad, noRssLink });

  const yml = await readFile(join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  const need = ['en', 'ja', 'howto', 'jersey', 'jersey.css', 'reaction', 'reaction.css', 'battle.css', 'guide', 'games', 'faq', 'compare', 'privacy', 'pages.css', 'robots.txt', 'sitemap.xml', 'sitemap-ja.xml', 'rss.xml', 'llms.txt', '404.html', VERIFY.googleFile, `${VERIFY.indexnow}.txt`];
  check('SEO7 deploy copies the generated files', need.every((f) => new RegExp(`cp -r [^\\n]*\\b${f.replace('.', '\\.')}\\b`).test(yml)), need.filter((f) => !yml.includes(f)));

  // IndexNow: 키 파일 = 키, 바뀐 파일 → 알릴 주소 고르기, 하루 한 번 알림 작업
  const { urlsForFiles, payload, pageFiles, urlsSince } = await import('../tools/indexnow.mjs');
  const smOld = '<url><loc>https://a/x/</loc><lastmod>2026-12-01</lastmod></url><url><loc>https://a/y/</loc><lastmod>2026-12-01</lastmod></url>';
  const smNew = smOld.replace('x/</loc><lastmod>2026-12-01', 'x/</loc><lastmod>2026-12-14') + '<url><loc>https://a/z/</loc><lastmod>2026-12-14</lastmod></url>';
  let keyFile = null; try { keyFile = await readFile(join(ROOT, `${VERIFY.indexnow}.txt`), 'utf8'); } catch { /* 없음 */ }
  // 알림은 배포 작업(pages.yml)이 아니라 하루 한 번 도는 작업(indexnow.yml)이 한다 (줄바꿈은 LF 로 맞춰 읽는다)
  const nowYml = (await readFile(join(ROOT, '.github/workflows/indexnow.yml'), 'utf8')).replace(/\r\n/g, '\n');
  const picked = urlsForFiles(['guide/index.html', 'en/faq/index.html', 'src/app.js', 'sitemap.xml', 'index.html']);
  const body = payload(picked);
  check('SEO8 IndexNow: key file holds the key; changed page files map to their URLs (others ignored); every page has a URL; a daily job (not every deploy) notifies the pages changed in the last day',
    /^[0-9a-f]{32}$/.test(VERIFY.indexnow) && keyFile === VERIFY.indexnow
    && picked.join() === [`${SITE}/`, `${SITE}/guide/`, `${SITE}/en/faq/`].join() && urlsForFiles(['src/app.js', 'README.md']).length === 0
    && pageFiles().size === pages.length && pages.every((p) => pageFiles().get(p.file) === p.url)
    && body.host === new URL(SITE).host && body.key === VERIFY.indexnow && body.keyLocation === `${SITE}/${VERIFY.indexnow}.txt`
    && !/node tools\/indexnow\.mjs/.test(yml) && /\n {2}schedule:\n {4}- cron: '\d+ \d+ \* \* \*'/.test(nowYml) && !/\n {2}push:/.test(nowYml)
    && /node tools\/indexnow\.mjs --all/.test(nowYml) && /node tools\/indexnow\.mjs --since "\$BASE"/.test(nowYml)
    && urlsSince(smOld, smNew).join() === 'https://a/x/,https://a/z/' && urlsSince(smNew, smNew).length === 0,
    { picked, keyFile });

  // 글쓰기 기준 (docs/writing-style.md): 화면 글에 가운데점(·)과 문장 속 긴 줄표(—)가 없는지
  const { styleViolations } = await import('./style-check.mjs');
  const sty = await styleViolations();
  check('STY1 writing style: no middle dots or dashes in visible text (node test/style-check.mjs --all)', sty.length === 0, sty.length ? `${sty.length}: ${sty.slice(0, 5).map((x) => `${x.where} ${x.hit}`).join(' | ')}` : '');
  // 용어집 (docs/glossary.md): 은퇴한 이름(보정, 모드 선택, 사다리꼴 등)이 화면 글에 없고, 게임 화면을 여는 링크 이름은 하나
  const { glossaryViolations } = await import('./style-check.mjs');
  const gl = await glossaryViolations();
  check('STY2 glossary: no retired names in visible text, one name for links that open the game (node test/style-check.mjs --all)', gl.length === 0, gl.length ? `${gl.length}: ${gl.slice(0, 5).map((x) => `${x.where} ${x.hit}`).join(' | ')}` : '');
  return { ok, logs };
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const { ok, logs } = await checkSite();
  logs.forEach((l) => console.log(l));
  process.exit(ok ? 0 : 1);
}
