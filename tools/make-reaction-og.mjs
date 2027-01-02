// 반응속도 테스트의 공유 미리보기 그림 (1200×630): node tools/make-reaction-og.mjs -> icons/og-reaction-{ko,en,ja}.png
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { REACTION } from './reaction-content.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const SANS = { ko: 'Noto Sans KR', en: 'Poppins', ja: 'Noto Sans JP' };
const LINE = { ko: '퍽이 떨어지면 누르세요', en: 'Tap when the puck drops', ja: 'パックが落ちたらタップ' };
const TAG = { ko: '다섯 번, 20초. 친구에게 도전장을 보내세요', en: 'Five drops, 20 seconds. Then challenge a friend', ja: '5回、20秒。友だちに挑戦状を送ろう' };
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ['ko', 'en', 'ja']) {
  await p.setContent(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700;900&family=Noto+Sans+JP:wght@700;900&family=Poppins:wght@700&family=Sansita:wght@900&display=block">
<style>body{margin:0;width:1200px;height:630px;overflow:hidden;background:#E8F1F8;color:#0B1B33;font-family:"${SANS[lang]}",sans-serif;font-weight:700;word-break:keep-all}
.t{position:absolute;left:64px;top:96px;width:620px}h1{margin:0;font:900 ${lang === 'ja' ? 54 : 78}px/1.16 Sansita,"${SANS[lang]}",sans-serif}h2{margin:26px 0 0;font-size:36px}p{margin:10px 0 0;font-size:25px;color:#3A4A63}
.u{position:absolute;left:64px;bottom:44px;font-size:25px}.r{position:absolute;right:56px;top:95px;width:440px;height:440px;box-sizing:border-box;border:16px solid #1666C5;border-radius:50%;background:#fff}svg{position:absolute;left:82px;top:130px}</style>
<div class="t"><h1>${REACTION[lang].h1}</h1><h2>${LINE[lang]}</h2><p>${TAG[lang]}</p></div><div class="u">puck-trainer.com</div>
<div class="r"><svg width="244" height="150"><path d="M0 46V100C0 130 244 130 244 100V46Z" fill="#0B1B33"/><ellipse cx="122" cy="46" rx="122" ry="42" fill="#3A4A63"/></svg></div>`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: fileURLToPath(new URL(`../icons/og-reaction-${lang}.png`, import.meta.url)) });
}
await b.close();
