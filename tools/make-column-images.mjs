// 칼럼 표지 만들기 — 칼럼마다 1200×630 두 장 (Playwright Chromium 사용)
//   img/columns/<lang>/<slug>.webp = 본문 위 사진 (글자 없음, 날짜 줄 아래)
//   img/columns/<lang>/<slug>.png  = 공유 미리보기 (og:image·twitter:image·Article image): 왼쪽 흰 칸에 머리말·제목·로고, 오른쪽에 같은 사진
// 사용: node tools/make-column-images.mjs --photos <폴더> [slug …]   새 사진 넣기: <폴더>/<lang>/<slug>.png|jpg|webp 를 1200×630 으로 잘라 webp 로 쓰고 공유 그림도 만든다
//       node tools/make-column-images.mjs [slug …]                    지금 webp 사진으로 공유 그림만 다시 (제목을 바꿨을 때). slug 없으면 모든 칼럼
// 그 다음 node tools/build-site.mjs. 사진 설명(alt)·자르는 위치는 tools/columns/covers.mjs, 사진 스타일과 규칙은 docs/columns.md
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { COLUMNS, COVER, coverPath, COVER_LIST } from './columns/index.mjs';
import { PHOTOS } from './columns/covers.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
/** 맨 위 작은 머리말 */
const KICKER = { ko: '칼럼', en: 'Article', ja: 'コラム' };
/** 제목 글꼴: 페이지의 h1 과 같게 (라틴 글자 Sansita, 한글과 일본어는 Noto Sans 굵게) */
const HEAD = { ko: '"Noto Sans KR"', en: '"Noto Sans KR"', ja: '"Noto Sans JP"' };
const SANS = { ko: '"Noto Sans KR"', en: '"Noto Sans KR"', ja: '"Noto Sans JP"' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** 제목 글: 일본어는 가타카나 낱말(アイスホッケースティック 등)이 줄 중간에서 끊기지 않게 묶는다 (안 들어가면 fit 이 글자를 줄임) */
//   한국어 가운뎃점(·)은 앞 낱말에 붙여 줄 맨 앞에 오지 않게 하고, 점 뒤에서는 줄을 바꿀 수 있게 한다 (월회비·장비·레슨)
//   가타카나 묶음에 ・ 은 넣지 않고(앞 낱말에만 붙임), 8글자가 넘는 묶음(アイスホッケースティック)은 장음(ー) 뒤에서 나눠 그 사이에서는 줄을 바꿀 수 있게 한다
const kana = (run) => (run.length > 8 ? run.replace(/ー(?=[ァ-ヺ])/g, 'ー\u0000') : run).split('\u0000').map((p) => `<span class="nw">${p}</span>`).join('');
const titleHtml = (c) => (c.lang === 'ja' ? esc(c.h1).replace(/[ァ-ヺー]+[、。？・]?/g, kana) : esc(c.h1).replace(/·/g, '⁠·​'));
/** 공유 그림: 왼쪽 흰 칸 너비 (나머지가 사진) */
const PANEL = 540;
const dataUrl = (buf, type) => `data:${type};base64,${Buffer.from(buf).toString('base64')}`;
const typeOf = (f) => (/\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg');

/** 본문 위 사진: 원본을 1200×630 에 꽉 차게 (세로는 y% 기준으로 잘림: 50 = 위아래 똑같이, 100 = 위쪽만) */
const photoHtml = (src, y = 50) => `<!doctype html><html><head><meta charset="utf-8"><style>
  html, body { margin: 0; width: ${COVER.width}px; height: ${COVER.height}px; overflow: hidden; background: #FFFFFF; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% ${y}%; }
</style></head><body><img src="${src}" alt=""></body></html>`;

/** 공유 그림: 흰 칸(머리말·제목·로고) + 사진 칸 + 그 사이 파란 띠 + 주소 알약 */
const shareHtml = (c, src, focus) => `<!doctype html><html lang="${c.lang}"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Fraunces:opsz,wght@9..144,900&family=Sansita:wght@900&family=Noto+Sans+KR:wght@700;900&family=Noto+Sans+JP:wght@700;900&family=Poppins:wght@600&display=block" rel="stylesheet">
<style>
  html, body { margin: 0; width: ${COVER.width}px; height: ${COVER.height}px; overflow: hidden; background: #FFFFFF; }
  .photo { position: absolute; left: ${PANEL}px; top: 0; width: ${COVER.width - PANEL}px; height: ${COVER.height}px; object-fit: cover; object-position: ${focus}% 50%; }
  .bar { position: absolute; left: ${PANEL - 4}px; top: 0; width: 8px; height: ${COVER.height}px; background: #1666C5; }
  .kick { position: absolute; left: 56px; top: 56px; display: flex; align-items: center; gap: 14px; font-family: Poppins, ${SANS[c.lang]}, sans-serif; font-weight: 700; font-size: 24px; letter-spacing: 0.06em; text-transform: uppercase; color: #1666C5; }
  .kick::before { content: ""; width: 40px; height: 5px; border-radius: 3px; background: #1666C5; }
  /* 제목: 상자(가로 ${PANEL - 112}, 세로 330)에 들어갈 때까지 글자를 줄이고, 머리말과 로고 사이 가운데에 둔다 (아래 fit) */
  .t { position: absolute; left: 56px; top: 112px; width: ${PANEL - 112}px; margin: 0; font-family: Sansita, ${HEAD[c.lang]}, sans-serif; font-weight: 900; font-size: 60px; line-height: 1.14; letter-spacing: -0.02em; color: #0B1B33;
       text-wrap: balance; word-break: ${c.lang === 'ko' ? 'keep-all' : c.lang === 'ja' ? 'auto-phrase' : 'normal'}; line-break: strict; }
  .nw { white-space: nowrap; }
  .logo { position: absolute; left: 56px; bottom: 42px; font-family: Fraunces, serif; font-weight: 900; font-size: 34px; letter-spacing: -0.03em; color: #0B1B33; white-space: nowrap; }
  .logo span { font-family: Caveat, cursive; font-weight: 700; color: #D4262E; font-size: 1.15em; letter-spacing: 0; margin-left: 4px; }
  .url { position: absolute; right: 32px; top: 32px; font-family: Poppins, sans-serif; font-weight: 600; font-size: 20px; color: #0B1B33; border: 2px solid #0B1B33; border-radius: 999px; padding: 3px 14px; background: #FFFFFF; }
</style></head><body>
<img class="photo" src="${src}" alt="">
<div class="bar"></div>
<div class="kick">${esc(KICKER[c.lang])}</div>
<h1 class="t">${titleHtml(c)}</h1>
<div class="url">puck-trainer.com</div>
<div class="logo">Puck Dribble<span>Trainer</span></div>
</body></html>`;

/** 제목이 상자(세로 330px)에 들어갈 때까지 글자 크기를 2px 씩 줄이고(5줄까지), 머리말(위)과 로고(아래) 사이 가운데에 둔다 */
const fit = () => {
  const t = document.querySelector('.t');
  let size = 60;
  const h = () => t.getBoundingClientRect().height;
  const lines = () => Math.round(h() / (size * 1.14));
  while (size > 30 && (h() > 330 || lines() > (size >= 44 ? 4 : 5) || t.scrollWidth > t.clientWidth)) { size -= 2; t.style.fontSize = `${size}px`; }
  t.style.top = `${Math.round(108 + (400 - h()) / 2)}px`;
  return { size, lines: lines() };
};

// ---- 인자 ----
const args = process.argv.slice(2);
const pi = args.indexOf('--photos');
const photoDir = pi >= 0 ? resolve(args[pi + 1] || '') : null;
if (pi >= 0 && (!args[pi + 1] || !existsSync(photoDir))) throw new Error('--photos 다음에 사진 폴더를 주세요 (<폴더>/<lang>/<slug>.png)');
const only = pi >= 0 ? args.filter((a, i) => i !== pi && i !== pi + 1) : args;
const list = only.length ? COLUMNS.filter((c) => only.includes(c.slug)) : COLUMNS;
const unknown = only.filter((s) => !COLUMNS.some((c) => c.slug === s));
if (unknown.length) throw new Error(`없는 칼럼: ${unknown.join(', ')}`);
const rawOf = (c) => photoDir && ['png', 'jpg', 'jpeg', 'webp'].map((e) => join(photoDir, c.lang, `${c.slug}.${e}`)).find((f) => existsSync(f));

const listFile = new URL(COVER_LIST, root);
const made = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : {};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: COVER, deviceScaleFactor: 1 });
/** 지금 화면을 WebP 로 (Playwright 화면 찍기는 png·jpeg 만이라 브라우저 캔버스로 다시 저장) */
const toWebp = (png, q, width = 0) => page.evaluate(async ([b64, quality, w]) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = w || img.naturalWidth; cv.height = Math.round((cv.width * img.naturalHeight) / img.naturalWidth);
  const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/webp', quality).split(',')[1];
}, [png.toString('base64'), q, width]);

const missing = [];
for (const c of list) {
  const key = `${c.lang}/${c.slug}`;
  const webpFile = new URL(coverPath(c, 'webp').slice(1), root);
  mkdirSync(new URL(`img/columns/${c.lang}/`, root), { recursive: true });
  const raw = rawOf(c);
  if (raw) {
    // 1) 새 사진 → 본문 위 사진(webp)
    await page.setContent(photoHtml(dataUrl(readFileSync(raw), typeOf(raw)), PHOTOS[key]?.cropY ?? 50), { waitUntil: 'load' });
    await page.evaluate(() => document.querySelector('img').decode());
    const png = await page.screenshot({ type: 'png' });
    writeFileSync(webpFile, Buffer.from(await toWebp(png, 0.86), 'base64'));
    // 홈 읽을거리의 작은 그림 240×126 (빠지면 홈에서 깨진다: site-check IMG1)
    writeFileSync(new URL(coverPath(c, 'webp').slice(1).replace('.webp', '-240.webp'), root), Buffer.from(await toWebp(png, 0.8, 240), 'base64'));
  } else if (!existsSync(webpFile) || !PHOTOS[key]) { missing.push(key); continue; }
  // 2) 공유 그림(png): 흰 칸 제목 + 사진
  const focus = PHOTOS[key]?.focus ?? 62;
  await page.setContent(shareHtml(c, dataUrl(readFileSync(webpFile), 'image/webp'), focus), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const { size, lines } = await page.evaluate(fit);
  await page.waitForTimeout(200);
  writeFileSync(new URL(coverPath(c, 'png').slice(1), root), await page.screenshot({ type: 'png' }));
  made[key] = c.h1;
  console.log('wrote %s%s — title %dpx, %d lines', coverPath(c, 'png').slice(1), raw ? ' + .webp (new photo)' : '', size, lines);
}
await browser.close();
// 지금 있는 칼럼만, 정해진 순서로 (다시 만들어도 내용이 같으면 파일이 바뀌지 않게)
const keep = Object.fromEntries(COLUMNS.map((c) => `${c.lang}/${c.slug}`).filter((k) => k in made).map((k) => [k, made[k]]));
writeFileSync(listFile, `${JSON.stringify(keep, null, 2)}\n`);
console.log('wrote %s', COVER_LIST);
if (missing.length) {
  console.error(`사진 없음 (--photos 폴더에 <lang>/<slug>.png 를 넣고, tools/columns/covers.mjs 에 alt 를 적으세요): ${missing.join(', ')}`);
  process.exitCode = 1;
}
