// itch.io 판을 itch.io 처럼 열어 보기: ochodoit.itch.io 페이지 안의 틀(iframe)에서 html-classic.itch.zone 주소로 묶음을 띄운다.
//  1) 첫 화면에서 '카메라로 시작'과 '카메라 없이 체험하기'가 굴리지 않아도 보이는지 (틀 960×640, 휴대폰, 태블릿, 세 언어)
//  2) 고르기 창에 코스 게임 13개가 있고, 누른 게임의 새 화면이 뜨는지. 묶음에 없는 파일을 찾거나 오류가 나면 실패
// 2026-12-26: 새 첫 화면이 틀보다 길어 단추가 아래로 밀리고 그림만 보였다. 진짜 itch.io 와 진짜 사이트에는 접속하지 않는다.
// 실행: NODE_PATH=<playwright 가 있는 node_modules> node test/itch-frame.mjs
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildItch } from '../tools/build-itch.mjs';
import { COURSES } from '../src/course.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const DIST = normalize(join(fileURLToPath(import.meta.url), '..', '..', 'dist', 'itch'));
const ZONE = 'https://html-classic.itch.zone/html/1/';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const GAMES = COURSES.flatMap((c) => c.steps.map((s) => s.mode)).sort();
let fails = 0;
const ok = (cond, name, more = '') => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'} itch-frame: ${name}${cond ? '' : ` ${more}`}`); };

await buildItch();
const browser = await chromium.launch();
/** 틀 하나 열기. full: 휴대폰처럼 틀이 화면을 다 쓸 때 */
async function open({ file = 'index.html', w, h, full = false, touch = false }) {
  const context = await browser.newContext({ viewport: full ? { width: w, height: h } : { width: 1280, height: 900 }, hasTouch: touch, isMobile: touch });
  const bad = [];
  await context.route(/^https?:\/\//, async (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === 'ochodoit.itch.io') return r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><iframe ${full ? 'style="position:fixed;inset:0;width:100%;height:100%;border:0"' : `width="${w}" height="${h}" style="border:0"`} allow="autoplay; fullscreen *; camera; gamepad" allowfullscreen scrolling="no" src="${ZONE}${file}"></iframe>` });
    if (u.hostname !== 'html-classic.itch.zone') return r.fulfill({ contentType: 'text/css', body: '' }); // 글꼴 같은 바깥 것은 빈 파일로
    const rel = decodeURIComponent(u.pathname).slice('/html/1/'.length);
    try { return await r.fulfill({ contentType: MIME[extname(rel)] || 'application/octet-stream', body: await readFile(join(DIST, rel)) }); }
    catch { bad.push(`없는 파일 ${u.pathname}`); return r.fulfill({ status: 404, body: '' }); }
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/wake-lock/.test(m.text())) bad.push(m.text()); });
  await page.goto('https://ochodoit.itch.io/puck-dribble-trainer');
  const frame = page.frames().find((f) => f.url().startsWith(ZONE));
  await frame.waitForSelector('#btn-mouse', { state: 'attached' });
  await page.waitForTimeout(600);
  return { context, page, frame, bad };
}

const late = [];
for (const file of ['index.html', 'ko.html', 'ja.html']) for (const size of [{ w: 960, h: 640 }, { w: 390, h: 844, full: true, touch: true }, { w: 360, h: 740, full: true, touch: true }, { w: 844, h: 390, full: true, touch: true }, { w: 820, h: 1180, full: true, touch: true }, { w: 1366, h: 768, full: true }]) {
  const s = await open({ file, ...size });
  const low = await s.frame.evaluate(() => ['#btn-camera', '#btn-mouse'].map((q) => document.querySelector(q).getBoundingClientRect()).filter((b) => !b.height || b.bottom > innerHeight || b.right > innerWidth).length);
  if (low || s.bad.length) late.push(`${file} ${size.w}x${size.h} ${s.bad.join(', ')}`);
  await s.context.close();
}
ok(!late.length, '첫 화면에서 두 단추가 바로 보임 (세 언어, 여섯 크기)', late.join(' / '));

const s = await open({ w: 960, h: 640 });
// 앱이 준비되기 전에 누른 것은 헛누름이라 열릴 때까지 다시 누른다
for (let i = 0; i < 40 && !(await s.frame.isVisible('#panel-mode')); i++) { await s.frame.evaluate(() => document.querySelector('#btn-mouse').click()); await s.page.waitForTimeout(500); }
const games = await s.frame.evaluate(() => [...new Set([...document.querySelectorAll('#mode-list .deck-game')].map((b) => b.dataset.mode))].sort());
ok(games.join() === GAMES.join(), `고르기 창에 코스 게임 ${GAMES.length}개`, games.join());
await s.frame.evaluate(() => document.querySelector('#mode-list .deck-card.cur .deck-game').click());
const game = await (async () => { for (let i = 0; i < 100; i++) { const f = s.page.frames().find((x) => /\/play\/v1\/[a-z0-9]+\/index\.html/.test(x.url())); if (f && await f.evaluate(() => !!window.v1?.game).catch(() => false)) return f; await s.page.waitForTimeout(100); } return null; })();
ok(!!game, '누른 게임의 새 화면이 뜸');
ok(!s.bad.length, '묶음에 없는 파일이나 오류 없음', s.bad.join(', '));
await browser.close();
process.exit(fails ? 1 : 0);
