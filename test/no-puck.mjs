// 퍽이 없는 사람의 길 (2026-12-26): 바닥까지 맞춘 9명 중 2명만 퍽을 등록했고, 나가도 고른 게임이 다시 퍽을 찾아 막혔다.
// 퍽 등록에서 '지금 퍽이 없어요'를 누르면 카메라가 꺼지고 손가락 체험의 게임 고르기로, 게임은 손가락으로 시작되고, 돌아가는 길도 있다.
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/no-puck.mjs   (run.mjs 에서도 부른다)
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

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
/** 휴대폰으로 카메라를 켜고 바닥까지 맞춰 퍽 등록에. put: 원 안에 보이는 것 (null 이면 빈 원), puck: 이 기기에 등록된 퍽이 있다 */
async function toPuck({ put = null, puck = false, helpMs = 0 } = {}) {
  const c = await browser.newContext({ viewport: { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', permissions: ['camera'] });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  // 화면 고리(loop)가 몇 개 도는지: 카메라 고리 위에 체험 고리가 하나 더 돌면 모든 것이 두 배로 빨라진다
  await c.addInitScript(() => { const real = window.requestAnimationFrame.bind(window); window.__loops = 0; window.requestAnimationFrame = (f) => { if (f.name === 'loop') window.__loops++; return real(f); }; });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${base}/play/`);
  await p.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 20000 });
  await p.evaluate(({ put, puck, helpMs }) => {
    const T = window.__puckTrainer, V = T.vision, bg = { r: 240, g: 240, b: 236 };
    document.documentElement.requestFullscreen = undefined;
    if (helpMs) T.app.setupHelpMs = helpMs;
    if (puck) T.settings.puckModel = { r: 20, g: 24, b: 39, area: 60 };
    window.__put = put;
    V.autoCalibSample = () => (window.__put ? { status: 'ok', cx: 60, cy: 40, bg, th: 42, dist: 150, need: 20, r: 22, g: 22, b: 24, area: 150 } : { status: 'none', bg, th: 42 });
    V.regShape = () => ({ shape: { long: 23, ratio: 1.5, solid: 0.94, edge: 0, angle: 0.5, n: 330 }, areaW: 110 }); // 장갑만 한 것: 퍽으로 등록되지 않는다
  }, { put, puck, helpMs });
  await p.tap('#btn-camera');
  await p.waitForSelector('#area-step:not(.hidden)', { timeout: 20000 });
  await p.tap('#area-done');
  await p.waitForSelector('#setup-bar:not(.hidden)');
  return { c, p, errs };
}
const bar = (p) => p.evaluate(() => { const seen = (s) => { const e = document.querySelector(s); return !!e.offsetParent; }, b = document.querySelector('#setup-nopuck');
  return { no: seen('#setup-nopuck'), h: Math.round(b.getBoundingClientRect().height), text: b.textContent, later: seen('#setup-later'), ways: seen('#setup-ways'), urge: b.classList.contains('urge'), help: document.querySelector('#setup-help').textContent }; });
const open = (p) => p.evaluate(() => [...document.querySelectorAll('.modal:not(.hidden)')].map((m) => m.id).join());

// 1) 단추는 '다른 방법'을 펼치지 않아도 보인다. 원이 한참 비어 있으면 노랗게, 공이나 병뚜껑도 된다고 알린다
{
  const { c, p, errs } = await toPuck({ helpMs: 1800 }); // 빈 원을 확인하는 1초보다 길게
  const a = await bar(p);
  await p.waitForFunction(() => document.querySelector('#setup-help').textContent, null, { timeout: 9000 }).catch(() => {});
  const b = await bar(p);
  check('NP1 on the puck step "I don\'t have a puck" is in sight without opening "other ways" (44px or taller), "do it later" is gone', a.no && a.ways && !a.later && a.h >= 44 && /퍽이\s없어요/.test(a.text) && !a.urge && a.help === '', a);
  check('NP2 when the circle stays empty the button turns yellow and the help says a ball or a bottle cap works too', b.no && b.urge && /공이나\s병뚜껑/.test(b.help), b);

  // 2) 누르면: 카메라가 꺼지고, 체험의 게임 고르기. 화면 고리는 하나
  await p.evaluate(() => { window.__tracks = document.querySelector('video').srcObject.getTracks(); });
  await p.tap('#setup-nopuck');
  await p.waitForSelector('#panel-mode:not(.hidden)', { timeout: 5000 });
  await p.waitForTimeout(400);
  const s = await p.evaluate(async () => { const T = window.__puckTrainer, v = document.querySelector('video'), n0 = window.__loops; let frames = 0; const t = performance.now();
    await new Promise((r) => { const f = () => { frames++; if (performance.now() - t > 700) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    return { trial: T.app.mouseMode, setup: T.app.setup, cam: window.__tracks.map((x) => x.readyState).join(), video: v.srcObject === null && v.videoWidth === 0, tag: document.querySelector('#panel-mode h2').dataset.trial, loops: (window.__loops - n0) / frames, live: T.puckView === T.tracker }; });
  check('NP3 it turns the camera off and opens the game list as a trial', s.trial && s.setup === null && s.cam === 'ended' && s.video && s.tag === '체험 중' && s.live && await open(p) === 'panel-mode', { s, open: await open(p) });
  check('NP4 only one screen loop keeps running (nothing goes twice as fast)', s.loops > 0.6 && s.loops < 1.4, s);

  // 3) 게임: 손가락으로 시작한다고 말하고, 파란 원에 손가락을 대면 단추 없이 시작한다
  await p.tap('#mode-list .deck-card.cur .deck-game');
  await p.waitForFunction(() => { try { return !!document.querySelector('.v1-frame:not(.loading)').contentWindow.v1.game; } catch { return false; } }, null, { timeout: 30000 });
  await p.waitForTimeout(500);
  const g = await p.evaluate(() => { const f = document.querySelector('.v1-frame'); return { start: f.contentDocument.querySelector('.intro .is').textContent, btns: [...document.querySelectorAll('#controls button')].filter((b) => b.offsetParent).map((b) => b.id).join() }; });
  check('NP5 the game says to use a finger, not a puck, and offers the camera where the camera-only buttons were', /손가락을\s파란/.test(g.start) && /btn-to-camera/.test(g.btns) && !/btn-calib|btn-floor-lock/.test(g.btns), g);
  const at = await p.evaluate(() => { const f = document.querySelector('.v1-frame'), r = f.getBoundingClientRect(), v = f.contentWindow.v1, z = v.game.face(); let best = null; // 시작 원이 화면 어디인지: 화면을 훑어 가장 가까운 자리
    for (let y = r.height * 0.4; y < r.height; y += 6) for (let x = r.width * 0.3; x < r.width * 0.7; x += 6) { const q = v.view.pointer(x, y); if (!q) continue; const d = Math.hypot(q.x - z.x, q.z - z.z); if (!best || d < best.d) best = { d, x: r.left + x, y: r.top + y }; } return best; });
  await p.touchscreen.tap(at.x, at.y);
  const ran = await p.waitForFunction(() => window.__puckTrainer.game.running, null, { timeout: 25000 }).then(() => true, () => false);
  check('NP6 a finger on the blue circle starts the game', ran, at);

  // 4) 결과: 진짜 퍽이나 공으로 해 보라고. 카메라로 하기는 첫 화면으로
  await p.evaluate(() => window.__puckTrainer.game.stop('time'));
  await p.waitForSelector('#btn-trial-camera', { timeout: 8000 });
  const r = await p.evaluate(() => ({ rank: document.querySelector('#result-rank').textContent, why: document.querySelector('.res-why')?.textContent || '' }));
  check('NP7 the result invites a real puck or a ball, and its advice is for a finger, not a stick', /퍽이나\s공을/.test(r.rank) && !/스틱/.test(r.why), r);
  await p.evaluate(() => document.querySelector('[data-close="panel-result"]').click());
  await p.waitForSelector('#panel-mode:not(.hidden)', { timeout: 5000 });
  await p.tap('#mode-list .deck-card.cur .deck-game');
  await p.waitForSelector('#btn-to-camera', { state: 'visible', timeout: 8000 });
  await Promise.all([p.waitForNavigation(), p.tap('#btn-to-camera')]);
  await p.waitForFunction(() => window.__puckTrainer?.account);
  const back = await p.evaluate(() => !window.__puckTrainer.app.mouseMode && !document.querySelector('#splash').classList.contains('hidden') && window.__puckTrainer.settings.floorMode === 'manual' && !!window.__puckTrainer.settings.manualQuad);
  check('NP8 "play with camera" below the game goes back to the start screen, and the fitted floor is kept', back && !errs.length, { back, errs });
  await c.close();
}

// 5) 무언가 놓았는데 못 잡는 사람에게는 예전 도움말 (공 이야기나 노란 단추가 아니다)
{
  const { c, p, errs } = await toPuck({ helpMs: 1800 });
  await p.waitForFunction(() => window.__puckTrainer.app.reg?.phase === 'place', null, { timeout: 9000 });
  await p.evaluate(() => { window.__put = 'glove'; });
  await p.waitForFunction(() => document.querySelector('#setup-help').textContent, null, { timeout: 9000 }).catch(() => {});
  const b = await bar(p);
  check('NP9 something is in the circle but not taken: the help is about light and position, the button stays quiet', b.no && !b.urge && /^퍽이\s잘\s안\s잡히나요/.test(b.help) && !errs.length, { b, errs });
  await c.close();
}

// 6) 퍽을 등록해 둔 기기: '등록된 퍽 쓰기'가 먼저 보이고, 퍽이 없다는 단추는 '다른 방법' 안에
{
  const { c, p, errs } = await toPuck({ puck: true });
  const a = await bar(p), skip = await p.isVisible('#setup-skip');
  await p.tap('#setup-ways');
  const b = await bar(p);
  check('NP10 a device with a registered puck keeps "use registered puck" first and has the button under "other ways"', skip && !a.no && b.no && !b.later && !errs.length, { a, b, skip, errs });
  await c.close();
}

await browser.close(); server.close();
console.log(bad ? `\nNO PUCK: ${bad} FAILED` : '\nNO PUCK: ALL PASSED');
process.exit(bad ? 1 : 0);
