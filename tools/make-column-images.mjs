// 칼럼 표지 그림 만들기 — 칼럼마다 1200×630 한 장: 공유 미리보기(og:image·twitter:image, PNG)와 본문 위 대표 그림(WebP)
// make-og.mjs 와 같은 종이·잉크·레드 디자인: 글 제목(h1) + 사이트 이름(로고·주소) + 스틱·퍽 그림. (Playwright Chromium 사용)
// 사용: node tools/make-column-images.mjs            모든 칼럼 → img/columns/<lang>/<slug>.png, .webp + img/columns/covers.json
//       node tools/make-column-images.mjs <slug> …   그 칼럼만 (새 칼럼을 넣었거나 제목을 바꿨을 때)
// 그 다음 node tools/build-site.mjs (페이지가 이 그림을 가리킨다: tools/build-hub.mjs). 형식 규칙은 docs/columns.md
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { COLUMNS, COVER, coverPath, COVER_LIST } from './columns/index.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const art = `data:image/png;base64,${readFileSync(new URL('icons/hero-art.png', root)).toString('base64')}`;
/** 맨 위 작은 머리말 */
const KICKER = { ko: '칼럼', en: 'Article', ja: 'コラム' };
/** 제목 글꼴: 페이지의 h1 과 같게 (라틴 글자 Fraunces, 한글·일본어는 명조 굵게) */
const SERIF = { ko: '"Noto Serif KR"', en: '"Noto Serif KR"', ja: '"Noto Serif JP"' };
const SANS = { ko: '"Noto Sans KR"', en: '"Noto Sans KR"', ja: '"Noto Sans JP"' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** 제목 글: 일본어는 가타카나 낱말(アイスホッケースティック 등)이 줄 중간에서 끊기지 않게 묶는다 (안 들어가면 fit 이 글자를 줄임) */
const titleHtml = (c) => (c.lang === 'ja' ? esc(c.h1).replace(/[゠-ヿ]+[、。]?/g, '<span class="nw">$&</span>') : esc(c.h1));

const html = (c) => `<!doctype html><html lang="${c.lang}"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Fraunces:opsz,wght@9..144,900&family=Noto+Serif+KR:wght@900&family=Noto+Serif+JP:wght@900&family=Noto+Sans+KR:wght@700&family=Noto+Sans+JP:wght@700&family=Poppins:wght@600&display=block" rel="stylesheet">
<style>
  html, body { margin: 0; width: ${COVER.width}px; height: ${COVER.height}px; overflow: hidden; background: #F4F1EA; }
  .art { position: absolute; right: -24px; bottom: -4px; width: 640px; mix-blend-mode: multiply; }
  .kick { position: absolute; left: 64px; top: 56px; display: flex; align-items: center; gap: 14px; font-family: Poppins, ${SANS[c.lang]}, sans-serif; font-weight: 700; font-size: 26px; letter-spacing: 0.06em; text-transform: uppercase; color: #E03C31; }
  .kick::before { content: ""; width: 44px; height: 5px; border-radius: 3px; background: #E03C31; }
  /* 제목: 상자(가로 1010, 세로 340)에 들어갈 때까지 글자를 줄이고, 머리말과 로고 사이 가운데에 둔다 (아래 fit) */
  .t { position: absolute; left: 64px; top: 116px; width: 1010px; margin: 0; font-family: Fraunces, ${SERIF[c.lang]}, serif; font-weight: 900; font-size: 84px; line-height: 1.12; letter-spacing: -0.02em; color: #161616;
       text-wrap: balance; word-break: ${c.lang === 'ko' ? 'keep-all' : c.lang === 'ja' ? 'auto-phrase' : 'normal'}; line-break: strict; }
  .nw { white-space: nowrap; }
  .logo { position: absolute; left: 64px; bottom: 40px; font-family: Fraunces, serif; font-weight: 900; font-size: 40px; letter-spacing: -0.03em; color: #161616; white-space: nowrap; }
  .logo span { font-family: Caveat, cursive; font-weight: 700; color: #E03C31; font-size: 1.15em; letter-spacing: 0; margin-left: 4px; }
  .url { position: absolute; right: 64px; top: 50px; font-family: Poppins, sans-serif; font-weight: 600; font-size: 22px; color: #161616; border: 2px solid #161616; border-radius: 999px; padding: 3px 16px; background: #F4F1EA; }
</style></head><body>
<img class="art" src="${art}" alt="">
<div class="kick">${esc(KICKER[c.lang])}</div>
<h1 class="t">${titleHtml(c)}</h1>
<div class="url">puck-trainer.com</div>
<div class="logo">Puck Dribble<span>Trainer</span></div>
</body></html>`;

/**
 * 제목이 상자(세로 340px)에 들어갈 때까지 글자 크기를 2px 씩 줄이고, 머리말(위)과 로고(아래) 사이 가운데에 둔다.
 * 3줄까지가 보기 좋아서, 4줄은 글자가 60px 아래로 작아져야 할 때만. 한 낱말이 한 줄보다 길어 옆으로 넘쳐도 줄인다
 */
const fit = () => {
  const t = document.querySelector('.t');
  let size = 84;
  const h = () => t.getBoundingClientRect().height;
  const lines = () => Math.round(h() / (size * 1.12));
  while (size > 44 && (h() > 340 || lines() > (size >= 60 ? 3 : 4) || t.scrollWidth > t.clientWidth)) { size -= 2; t.style.fontSize = `${size}px`; }
  t.style.top = `${Math.round(112 + (410 - h()) / 2)}px`;
  return { size, lines: lines() };
};

const only = process.argv.slice(2);
const list = only.length ? COLUMNS.filter((c) => only.includes(c.slug)) : COLUMNS;
const unknown = only.filter((s) => !COLUMNS.some((c) => c.slug === s));
if (unknown.length) throw new Error(`없는 칼럼: ${unknown.join(', ')}`);

const listFile = new URL(COVER_LIST, root);
const made = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : {};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: COVER, deviceScaleFactor: 1 });
for (const c of list) {
  await page.setContent(html(c), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const { size, lines } = await page.evaluate(fit);
  await page.waitForTimeout(200);
  const png = await page.screenshot({ type: 'png' });
  // WebP: 같은 화면을 브라우저 캔버스로 다시 저장 (Playwright 화면 찍기는 png·jpeg 만)
  const webp = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    cv.getContext('2d').drawImage(img, 0, 0);
    return cv.toDataURL('image/webp', 0.9).split(',')[1];
  }, png.toString('base64'));
  mkdirSync(new URL(`img/columns/${c.lang}/`, root), { recursive: true });
  writeFileSync(new URL(coverPath(c, 'png').slice(1), root), png);
  writeFileSync(new URL(coverPath(c, 'webp').slice(1), root), Buffer.from(webp, 'base64'));
  made[`${c.lang}/${c.slug}`] = c.h1;
  console.log('wrote %s (+ .webp) — title %dpx, %d lines', coverPath(c, 'png').slice(1), size, lines);
}
await browser.close();
// 지금 있는 칼럼만, 정해진 순서로 (다시 만들어도 내용이 같으면 파일이 바뀌지 않게)
const keep = Object.fromEntries(COLUMNS.map((c) => `${c.lang}/${c.slug}`).filter((k) => k in made).map((k) => [k, made[k]]));
writeFileSync(listFile, `${JSON.stringify(keep, null, 2)}\n`);
console.log('wrote %s', COVER_LIST);
