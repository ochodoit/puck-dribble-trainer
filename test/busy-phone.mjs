// 바쁜 휴대폰 (2026-12-26 운영자 아이폰): 화면을 그리느라 바쁘면 0초 뒤, 4초 뒤에 하기로 한 일(setTimeout)이 밀린다.
// 그때 체험 안내 문구가 안 없어지고, 커뮤니티를 닫으면 고르기 창 대신 뒤의 아케이드 판이 나왔다. 밀리게 만들어 놓고 본다.
// 손가락으로 체험할 때: 손을 뗀 자리가 '머무는 퍽'으로 세어져 카드가 저절로 넘어가고 게임이 골라지던 것도 함께.
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/busy-phone.mjs   (run.mjs 에서도 부른다)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]), file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(data); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

const browser = await chromium.launch();
/** 한 번 해 본 사람의 휴대폰으로 체험을 시작한다. stall: 그 뒤의 시계 약속을 모두 60초 늦춘다 */
async function phone({ stall = false } = {}) {
  const c = await browser.newContext({ viewport: { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await c.addInitScript(() => { try { localStorage.setItem('puck-trainer.first-done', '1'); } catch { /* 없음 */ } });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${base}/play/`);
  await p.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 20000 });
  if (stall) await p.evaluate(() => { const real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) + 60000, ...a); });
  await p.evaluate(() => { document.documentElement.requestFullscreen = undefined; document.querySelector('#btn-mouse').click(); });
  await p.waitForSelector('#panel-mode:not(.hidden)');
  await p.waitForFunction(() => { try { return !!document.querySelector('.v1-frame').contentWindow.v1.game; } catch { return false; } }, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  return { c, p, errs };
}
const opened = (p) => p.evaluate(() => [...document.querySelectorAll('.modal')].filter((m) => !m.classList.contains('hidden')).map((m) => m.id).join());
const toastOn = (p) => p.evaluate(() => !document.querySelector('#toast').classList.contains('hidden'));
/** 단추를 누른 그 순간과 두 장 뒤에 열려 있는 창 */
const press = (p, q) => p.evaluate(async (s) => { const o = () => [...document.querySelectorAll('.modal')].filter((m) => !m.classList.contains('hidden')).map((m) => m.id).join(); document.querySelector(s).click(); const now = o(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return [now, o()]; }, q);

{
  const { c, p, errs } = await phone({ stall: true });
  const tag = await p.evaluate(() => { const h = document.querySelector('#panel-mode .mode-head > h2'); return [h.dataset.trial, getComputedStyle(h, '::after').content]; });
  check('BP1 trial: a small tag beside the picker title instead of a message over the buttons', !(await toastOn(p)) && tag[0] === '체험 중' && /체험 중/.test(tag[1]), { tag, toast: await toastOn(p) });
  const comm = await press(p, '#btn-mode-community'), shut = await press(p, '[data-close="panel-community"]');
  check('BP2 community opens over the picker, and closing it leaves the picker in the same instant even when timers are late', /panel-community/.test(comm[0]) && /panel-mode/.test(comm[0]) && shut.every((x) => x === 'panel-mode'), { comm, shut });
  await p.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden')); // 판 화면에서 연 창
  const back = {};
  for (const [name, open, id] of [['settings', '#btn-settings', 'panel-settings'], ['rank', '#btn-rank', 'panel-rank']]) { await press(p, open); back[name] = (await press(p, `[data-close="${id}"]`))[1]; await p.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden')); }
  check('BP3 a window opened from the rink also closes back to the picker by the next frame', Object.values(back).every((x) => x === 'panel-mode'), back);
  await press(p, '#btn-mode');
  await p.evaluate(() => { const t = document.querySelector('#versus-toggle'), i = document.querySelector('#set-invisible, #invisible-toggle'); (i || t).click(); });
  const shown = await toastOn(p); await p.waitForFunction(() => document.querySelector('#toast').classList.contains('hidden'), null, { timeout: 6000 }).catch(() => {});
  const gone = !(await toastOn(p));
  await p.evaluate(() => { const i = document.querySelector('#set-invisible, #invisible-toggle'); i.click(); }); await p.waitForTimeout(600); const again = await toastOn(p); await p.touchscreen.tap(200, 120); await p.waitForTimeout(80);
  check('BP4 a message goes away on time even when timers are late, and at once when the screen is tapped', shown && gone && again && !(await toastOn(p)), { shown, gone, again, tapped: await toastOn(p) });
  check('BP5 no errors', !errs.length, errs); await c.close();
}
{
  const { c, p, errs } = await phone();
  const deck = () => p.evaluate(() => document.querySelector('#mode-list .deck-card.cur').dataset.ability);
  // 화살표를 한 번 누르고 손을 뗀 채 두면: 한 장만 넘어간다 (예전에는 5초마다 또 넘어갔다)
  const a = await p.evaluate(() => { const b = document.querySelector('#mode-list .deck-arrow.next').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await p.touchscreen.tap(...a); await p.waitForTimeout(200); const one = await deck(); await p.waitForTimeout(6500); const later = await deck();
  // 게임 칸을 밀기만 하고 손을 떼면: 그 게임으로 들어가지 않는다 (예전에는 2초 뒤 들어갔다)
  const cdp = await c.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const slide = async (n) => { const r = await p.evaluate((i) => { const b = document.querySelectorAll('#mode-list .deck-card.cur .deck-game')[i].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, n); await touch('touchStart', r[0], r[1]); for (let i = 1; i <= 3; i++) { await touch('touchMove', r[0] - i * 9, r[1]); await p.waitForTimeout(16); } await touch('touchEnd'); };
  await slide(1); await p.waitForTimeout(200); await slide(0); await p.waitForTimeout(3200);
  check('BP6 touch trial: after the finger lifts, no card turns and no game starts by itself', one !== 'speed' && later === one && (await opened(p)) === 'panel-mode' && !(await p.isVisible('#mode-cursor')), { one, later, open: await opened(p) });
  // 고르기 창이 덮고 있는 동안 뒤의 판은 그리지 않고, 게임을 고르면 다시 그린다
  const draws = () => p.evaluate(() => new Promise((ok) => { const w = document.querySelector('.v1-frame').contentWindow, f = w.v1.view.frame; let n = 0; w.v1.view.frame = function (...x) { n++; return f.apply(this, x); }; setTimeout(() => { delete w.v1.view.frame; ok(n); }, 900); }));
  const hidden = await draws();
  await p.evaluate(() => { window.__puckTrainer.settings.autoStart = false; document.querySelector('#mode-list .deck-pager button[data-i="4"]')?.click(); document.querySelector('.deck-card.cur .deck-game[data-mode="arcade"]').click(); });
  await p.waitForFunction(() => { try { const w = document.querySelector('.v1-frame').contentWindow; return !w.v1.covered; } catch { return false; } }, null, { timeout: 8000 }).catch(() => {});
  const seen = await draws();
  check('BP7 the rink behind the picker is not drawn, and is drawn again once a game is picked', hidden <= 4 && seen > 2 && (await opened(p)) === '', { hidden, seen, open: await opened(p) });
  check('BP8 no errors', !errs.length, errs); await c.close();
}
{
  // 뺀 게임(퍽 피하기)의 예전 기록 자랑: 영어 글자(obstacle) 대신 이름, 눌러도 아무 일 없는 단추 대신 한 줄
  const { c, p, errs } = await phone();
  const got = await p.evaluate(async () => {
    const T = window.__puckTrainer, store = await T.app.communityStore, L = store.list.bind(store);
    store.list = async (o) => [{ id: 'old1', type: 'record', title: '예전 글', body: '', at: Date.now() - 864e5, uid: 'u', nick: 'old', country: 'KR', ageGroup: 'U12', modeId: 'obstacle', seconds: 60, score: 300, level: 'normal', records: [], cheers: [] }, ...(await L(o))];
    document.querySelector('#btn-mode-community').click(); await new Promise((r) => setTimeout(r, 400));
    const x = document.querySelector('#comm-list .post[data-id="old1"]'); const t = (q) => x?.querySelector(q)?.textContent.replace(/\u00a0/g, ' '); // 줄이 안 갈리는 빈칸은 보통 빈칸으로
    return { name: t('.post-score span'), act: !!x?.querySelector('[data-act="mode"]'), gone: t('.post-gone') };
  });
  check('BP9 community: an old record of a removed game shows its name and says it is gone', /퍽 피하기/.test(got.name || '') && !got.act && got.gone === '지금은 없는 게임이에요', got);
  check('BP10 no errors', !errs.length, errs); await c.close();
}
await browser.close(); server.close();
process.exit(bad ? 1 : 0);
