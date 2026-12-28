// 퍽과 스틱 등록이 흔한 집 바닥에서 되는지 (2026-12-26): 바닥까지 맞춘 9명 중 2명만 퍽을 등록했다. 바닥 사진 40장으로 재 보니
//  - 세운 휴대폰은 바닥이 좁게 보여 원이 퍽보다 작았고, 진짜 퍽이 '퍽보다 커요'로 거절됐다 (1m 앞에서 0/51)
//  - 나무결, 타일 줄눈, 전등 반사, 매트 이음새가 있으면 빈 원을 비었다고 보지 못해 시작도, '퍽을 빼세요' 다음도 가지 못했다 (빈 자리 넷 중 하나)
// 바닥과 퍽, 색 테이프 날을 그린 화면을 카메라로 주고 앱을 끝까지 돌린다. 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/reg-floor.mjs   (run.mjs 에서도 부른다)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

// ---- 규칙만 (화면 없이) ----
{
  const R = await import(pathToFileURL(join(ROOT, 'src', 'reg-shape.js')).href);
  const w = (long, ratio = 1.1, solid = 0.97, o = {}) => ({ n: Math.round(long * long * 0.7), long, ratio, solid, edge: 0, angle: 0.5, ...o }), s = (o = {}) => ({ status: 'ok', area: 300, cx: 60, cy: 40, ...o });
  const near = 240 * R.TALL_PUCK_MAX;
  const got = {
    tall: R.regVerdict('puck', s(), w(26), 164, null, false, near), tallGlove: R.regVerdict('puck', s(), w(62, 1.36), 164, null, false, near), tallOdd: R.regVerdict('puck', s(), w(30, 1.36), 164, null, false, near),
    wide: R.regVerdict('puck', s(), w(12), 144), glove: R.regVerdict('puck', s(), w(20, 1.36, 0.98), 112), farGlove: R.regVerdict('puck', s({ wide: true }), w(17, 1.36, 0.98), 144), nearPuck: R.regVerdict('puck', s({ wide: true }), w(17, 1.12), 144),
    shaded: R.regVerdict('puck', s({ separated: true, area: 66 }), w(13, 1.17, 0.99, { n: 118 }), 144), touched: R.regVerdict('puck', s({ separated: true, area: 66 }), w(18, 1.9, 0.8, { n: 160 }), 144),
  };
  check('RF1 the size gate: a puck close to an upright phone passes, a glove does not, near or far; a puck with a dark side and shadow is not "touched"',
    got.tall === 'ok' && got.tallGlove !== 'ok' && got.tallOdd !== 'ok' && got.wide === 'ok' && got.glove !== 'ok' && got.farGlove !== 'ok' && got.nearPuck === 'ok' && got.shaded === 'ok' && got.touched === 'held', got);
  const run = (f, target, frames) => { let t = 0; for (const [sample, odd, sec] of frames) for (let i = 0; i < sec * 30; i++) { f.step(f.clear(typeof sample === 'function' ? sample(t) : sample, odd, 1 / 30), 1 / 30); t += 1 / 30; } return f.phase; };
  const glare = (t) => s({ cx: 55, cy: 41, area: Math.round(180 + 90 * Math.sin(t)) }); // 밝기에 따라 서서히 커지고 줄어드는 전등 반사
  const none = { status: 'none' }, seam = s({ cx: 50, cy: 38, area: 120 }), hand = (t) => s({ cx: 40 + (t * 37) % 40, cy: 30 + (t * 23) % 20, area: 100 + (t * 991) % 300 });
  const flow = {
    seam: run(new R.RegFlow('puck'), 'puck', [[seam, false, 3.4]]), blank: run(new R.RegFlow('puck'), 'puck', [[none, false, 3.2]]), hand: run(new R.RegFlow('puck'), 'puck', [[hand, false, 8]]),
    puckThere: run(new R.RegFlow('puck'), 'puck', [[seam, true, 6]]), puckLong: run(new R.RegFlow('puck'), 'puck', [[seam, true, 9]]), stickWaits: run(new R.RegFlow('stick'), 'stick', [[seam, true, 60]]), stickSeam: run(new R.RegFlow('stick'), 'stick', [[seam, false, 2.4]]),
    glare: run(new R.RegFlow('puck'), 'puck', [[glare, true, 9]]), glareOdd: run(new R.RegFlow('puck'), 'puck', [[glare, false, 3.6]]),
  };
  check('RF2 an empty circle: still floor marks count as empty, a moving hand does not, a puck left there is waited for (without a limit before the stick)',
    flow.seam === 'place' && flow.blank === 'place' && flow.hand === 'empty' && flow.puckThere === 'empty' && flow.puckLong === 'place' && flow.stickWaits === 'clear' && flow.stickSeam === 'turn' && flow.glare === 'place' && flow.glareOdd === 'place', flow);
}

// ---- 앱을 켜서 끝까지 ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]), file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(data); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

/** 그린 바닥을 카메라로 주고 바닥 완료까지. floor: 바닥 무늬, puck: 영상 폭 대비 퍽 지름, put: 처음부터 놓인 것 */
async function open({ tall, floor, puck, put = null, byButton = false }) {
  const c = await browser.newContext({ viewport: tall ? { width: 402, height: 690 } : { width: 1180, height: 746 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  await c.addInitScript(({ tall, floor, puck, put }) => {
    const W = tall ? 720 : 1280, H = tall ? 1280 : 720, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = H;
    const S = window.__scene = { put, at: [0.5, 0.5], u: puck * W, off: null, lean: 0 }; let n = 0;
    const back = document.createElement('canvas'); back.width = W; back.height = H; const b = back.getContext('2d'); let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    if (floor === 'wood') { b.fillStyle = '#C39B6B'; b.fillRect(0, 0, W, H); for (let y = -20; y < H; y += 74) { b.fillStyle = `rgba(90,55,25,${0.1 + rnd() * 0.16})`; b.fillRect(0, y, W, 74); b.strokeStyle = 'rgba(52,32,14,.8)'; b.lineWidth = 4; b.beginPath(); b.moveTo(0, y); b.lineTo(W, y + 12); b.stroke(); for (let x = rnd() * 300; x < W; x += 330) { b.beginPath(); b.moveTo(x, y); b.lineTo(x + 4, y + 74); b.stroke(); } } }
    if (floor === 'tile') { b.fillStyle = '#DAD5CB'; b.fillRect(0, 0, W, H); b.strokeStyle = '#7C776E'; b.lineWidth = 9; for (let x = 40; x < W; x += 170) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x + 30, H); b.stroke(); } for (let y = 30; y < H; y += 150) { b.beginPath(); b.moveTo(0, y); b.lineTo(W, y - 16); b.stroke(); } }
    if (floor === 'mat') { const q = 300, ox = W / 2 - 40, oy = H * 0.5; b.fillStyle = '#8C8F94'; b.fillRect(0, 0, W, H); b.fillStyle = '#D8669A'; for (let i = -4; i < 5; i++) for (let k = -5; k < 6; k++) if ((i + k) & 1) b.fillRect(ox + i * q, oy + k * q, q, q); }
    if (floor === 'plain') { b.fillStyle = '#E4E6E8'; b.fillRect(0, 0, W, H); }
    if (floor === 'blue') { b.fillStyle = 'rgb(42,115,200)'; b.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { b.fillStyle = rnd() < 0.5 ? 'rgba(0,30,80,.12)' : 'rgba(120,180,255,.12)'; b.fillRect(rnd() * W, rnd() * H, 5, 3); } }
    setInterval(() => { n++; const jx = Math.sin(n / 7) * 0.6, jy = Math.cos(n / 9) * 0.6, u = S.u, X = S.at[0] * W, Y = S.at[1] * H; g.drawImage(back, jx, jy, W, H); if (S.off) g.drawImage(back, S.off[0] * W + jx, S.off[1] * H + jy, W, H); // off: 휴대폰을 건드려 보이는 바닥이 밀렸다
      const oval = (rx, ry, turn = 0) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(X + u * 0.09, Y + u * 0.14, rx * 1.03, ry, turn, 0, 7); g.fill(); g.fillStyle = '#17181C'; g.beginPath(); g.ellipse(X, Y, rx, ry, turn, 0, 7); g.fill(); };
      if (S.put === 'tinted') { const f = g.createLinearGradient(0, Y - u * 0.4, 0, Y + u * 0.4); f.addColorStop(0, 'rgb(50,76,104)'); f.addColorStop(1, 'rgb(16,40,74)'); oval(u / 2, u * 0.42); g.fillStyle = 'rgb(16,32,56)'; g.beginPath(); g.ellipse(X, Y + u * 0.1, u / 2, u * 0.36, 0, 0, 7); g.fill(); g.fillStyle = f; g.beginPath(); g.ellipse(X, Y - u * 0.06, u / 2, u * 0.36, 0, 0, 7); g.fill(); } // 파란 매트가 비쳐 푸른 검은 퍽
      if (S.put === 'logo') { oval(u / 2, u * 0.42); const part = (rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, rx, ry, 0, 0, 7); g.fill(); }; part(u * 0.33, u * 0.275, '#D9D8D4'); part(u * 0.17, u * 0.1, '#B02A2E'); } // 흰 상표에 빨간 글자
      if (S.put === 'puck') oval(u / 2, u * 0.42); else if (S.put === 'glove') oval(u * 1.3, u * 0.95, 0.6);
      else if (S.put === 'blade') { g.lineCap = 'round'; g.strokeStyle = '#2B2B30'; g.lineWidth = u * 0.34; g.beginPath(); g.moveTo(X + 1.5 * u, Y); g.lineTo(X + 2.4 * u, Y + 2.6 * u); g.stroke(); g.strokeStyle = '#1F5FD0'; g.lineWidth = u * 0.78; g.beginPath(); g.moveTo(X - 1.7 * u, Y + 0.28 * u); g.quadraticCurveTo(X, Y - 0.2 * u, X + 1.55 * u, Y + 0.05 * u); g.stroke(); }
      if (S.lean) { const sx = W * 0.02 * Math.sin(n / 13); g.fillStyle = '#35507E'; g.fillRect(-20, -20, W + 40, H * S.lean); g.strokeStyle = '#D9A47C'; g.lineCap = 'round'; g.lineWidth = u * 0.8; g.beginPath(); g.moveTo(W * 0.75 + sx, H * S.lean - 40); g.lineTo(X + u * 0.7 + sx * 0.4, Y - u * 0.2); g.stroke(); } // 퍽을 놓으려고 숙인 사람: 몸이 위에서부터 가리고 팔이 원까지
      g.fillStyle = `rgba(0,0,0,${0.02 + 0.015 * Math.sin(n / 40)})`; g.fillRect(0, 0, W, H); }, 33);
    const md = navigator.mediaDevices || {}; md.getUserMedia = async () => cv.captureStream(30); md.enumerateDevices = async () => []; try { Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true }); } catch { /* 이미 있음 */ }
  }, { tall, floor, puck, put });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${base}/play/`); await p.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 20000 });
  await p.evaluate((byButton) => { document.documentElement.requestFullscreen = undefined; window.__puckTrainer.settings.setupByButton = byButton; }, byButton);
  await p.tap('#btn-camera'); await p.waitForSelector('#area-step:not(.hidden)', { timeout: 20000 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const v = window.__puckTrainer.vision, r = v.calibCircle(1, 'puck'); window.__scene.at = [v.mirror ? 1 - r.x / v.PW : r.x / v.PW, r.y / v.PH]; });
  await p.waitForTimeout(200); await p.tap('#area-done'); await p.waitForSelector('#setup-bar:not(.hidden)');
  const now = () => p.evaluate(() => { const T = window.__puckTrainer, v = T.vision, a = T.app; return { setup: a.setup, phase: a.reg?.phase || '', hint: document.querySelector('#setup-hint').textContent, puck: T.settings.puckModel.area, stick: T.settings.stickModel?.b || 0, ring: +(2 * v.calibCircle(1, 'puck').r / v.PW).toFixed(3) }; });
  const to = (f, ms = 12000) => p.waitForFunction(({ f }) => { const a = window.__puckTrainer.app; return f === 'place' ? a.reg?.phase === 'place' : a.setup === f; }, { f }, { timeout: ms }).then(() => true, () => false);
  return { c, p, errs, now, to, put: (x) => p.evaluate((x) => { window.__scene.put = x; }, x) };
}

// 3~6) 바닥마다: 빈 원에서 시작, 퍽 등록, 빼면 넘어감, 스틱 등록, 움직여 보기까지
for (const [id, name, o] of [['RF3', 'an upright phone over a wood floor', { tall: true, floor: 'wood', puck: 0.088 }], ['RF4', 'an upright phone close to tiles', { tall: true, floor: 'tile', puck: 0.115 }], ['RF5', 'a tablet over a two-color mat, the circle on a seam', { tall: false, floor: 'mat', puck: 0.05 }], ['RF6', 'a tablet close to a plain floor', { tall: false, floor: 'plain', puck: 0.066 }]]) {
  const t = await open(o), step = []; const ring = (await t.now()).ring;
  if (await t.to('place')) { step.push('started'); await t.p.waitForTimeout(1200); if (!(await t.now()).puck) step.push('nothing yet'); await t.put('puck');
    if (await t.to('stick', 9000)) { step.push('puck'); await t.p.waitForTimeout(3200); if ((await t.now()).phase === 'clear') step.push('waits'); await t.put(null);
      if (await t.to('place')) { step.push('cleared'); await t.p.waitForTimeout(1200); if ((await t.now()).setup === 'stick') step.push('nothing yet'); await t.put('blade'); if (await t.to('test', 9000)) step.push('stick'); } } }
  const end = await t.now(); check(`${id} ${name}: starts, takes the puck, waits until it is moved away, takes the blade, and never takes the bare floor`, step.join() === 'started,nothing yet,puck,waits,cleared,nothing yet,stick' && end.stick > 150 && (!o.tall || ring >= o.puck) && !t.errs.length, { step, end, ring, errs: t.errs });
  await t.c.close();
}
// 7) 장갑만 한 것은 새로 놓아도 받지 않는다. 처음부터 놓여 있던 퍽은 들었다 놓아야 한다
{
  const t = await open({ tall: false, floor: 'wood', puck: 0.034 }); await t.to('place'); await t.put('glove'); await t.p.waitForTimeout(5200); const g = await t.now(); await t.c.close();
  const u = await open({ tall: true, floor: 'wood', puck: 0.088, put: 'puck' }); await u.p.waitForTimeout(4600); const first = await u.now(), later = await u.to('place', 9000), mid = await u.now(); await u.p.waitForTimeout(3600); const kept = await u.now(); await u.put(null); await u.p.waitForTimeout(1400); await u.put('puck'); const taken = await u.to('stick', 9000); await u.c.close();
  check('RF7 a glove put in the circle is not taken; a puck that was there from the start is asked to be lifted, and is taken only when it is put back', g.setup === 'puck' && !g.puck && first.phase === 'empty' && !first.puck && later && /들었다가/.test(mid.hint) && !kept.puck && taken, { g, first, later, mid, kept, taken });
}
// 8) 하나씩 단추로: 가까운 카메라의 퍽도 '너무 커요'가 아니다
{
  const t = await open({ tall: false, floor: 'plain', puck: 0.066, byButton: true }); await t.put('puck'); await t.p.waitForTimeout(300); await t.p.tap('#setup-go'); const ok = await t.to('stick', 9000), n = await t.now(); await t.c.close();
  check('RF8 one at a time with buttons: a puck close to the camera is taken too', ok && n.puck > 100 && !t.errs.length, { ok, n, errs: t.errs });
}

// 9) 준비하다 휴대폰을 건드려 바닥이 조금 밀림: 줄눈이 물건으로 보여 '손과 스틱을 떼면'에 머물지 않고, 스스로 빈 원부터 다시 보고 퍽을 받는다 (2026-12-27)
{
  const t = await open({ tall: true, floor: 'tile', puck: 0.1 }); const first = await t.to('place'); await t.p.waitForTimeout(700); await t.p.evaluate(() => { window.__scene.off = [0.07, 0.03]; });
  // 밀린 것을 알아채고(빈 원부터 다시) 스스로 돌아올 때까지. 정해진 시간만 기다리면 컴퓨터가 바쁠 때 실패했다 (2026-12-28)
  await t.p.waitForFunction(() => window.__puckTrainer.app.reg?.phase !== 'place', null, { timeout: 6600 }).catch(() => {}); await t.to('place', 25000); await t.p.waitForTimeout(300); const after = await t.now();
  await t.put('puck'); const ok = await t.to('stick', 9000), end = await t.now(); await t.c.close();
  check('RF9 the phone is bumped while waiting for the puck: it looks at the empty circle again by itself and still takes the puck', first && after.phase === 'place' && /퍽을\s원\s안에/.test(after.hint) && !after.puck && ok && end.puck > 100 && !t.errs.length, { first, after, ok, end, errs: t.errs });
}

// 10) 퍽을 놓으려고 숙인 사람의 몸이 화면을 거의 다 가려도 카메라가 옮겨진 것으로 보지 않는다: 처음으로 돌아가지 않고, 물러나면 바로 센다
{
  const t = await open({ tall: true, floor: 'tile', puck: 0.1 }); const first = await t.to('place'); await t.p.waitForTimeout(900); await t.p.evaluate(() => { window.__back = 0; setInterval(() => { if (window.__puckTrainer.app.reg?.phase === 'empty') window.__back++; }, 20); window.__scene.lean = 0.8; });
  await t.p.waitForTimeout(700); await t.put('puck'); await t.p.waitForTimeout(1800); await t.p.evaluate(() => { window.__scene.lean = 0; }); const ok = await t.to('stick', 6000), back = await t.p.evaluate(() => window.__back), end = await t.now(); await t.c.close();
  check('RF10 someone leaning over the circle to put the puck down hides most of the picture: nothing starts over, and it is taken as soon as they step back', first && ok && back === 0 && end.puck > 100 && !t.errs.length, { first, ok, back, end, errs: t.errs });
}

/** 퍽을 세 곳으로 옮기며 첫 번째 인식이 퍽 자리에서 얼마나 떨어져 읽는지 (퍽 반지름의 배수, 못 읽으면 null) */
async function walk(t, off) {
  for (const to of [[0.36, 0.6], [0.64, 0.62], [0.5, 0.5]]) {
    for (let i = 1; i <= 8; i++) { await t.p.evaluate(({ to, i }) => { const S = window.__scene, f = 1 / (9 - i); S.at = [S.at[0] + (to[0] - S.at[0]) * f, S.at[1] + (to[1] - S.at[1]) * f]; }, { to, i }); await t.p.waitForTimeout(40); }
    await t.p.waitForTimeout(500);
    off.push(await t.p.evaluate((to) => { const T = window.__puckTrainer, v = T.vision, q = T.app.lastVision.puck, r = Math.sqrt(T.settings.puckModel.area / Math.PI); return q ? +(Math.hypot(q.x - (v.mirror ? 1 - to[0] : to[0]) * v.PW, q.y - to[1] * v.PH) / r).toFixed(2) : null; }, to));
  }
}
// 11) 파란 매트 위의 푸르게 비친 검은 퍽: 등록은 됐는데 매트까지 퍽 색으로 읽어 게임에서 놓쳤다. 옮겨도 첫 번째 인식이 따라가고, 없는 물건을 치우라고 하지 않는다 (2026-12-27)
{
  const t = await open({ tall: true, floor: 'blue', puck: 0.1 }); await t.to('place'); await t.p.waitForTimeout(900); await t.put('tinted'); const ok = await t.to('stick', 9000), off = []; await t.p.waitForTimeout(300);
  const toast = await t.p.evaluate(() => { const e = document.querySelector('#toast'); return e.classList.contains('hidden') ? '' : e.textContent; });
  await walk(t, off); await t.c.close();
  check('RF11 a black puck tinted blue on a blue mat: after it is registered it is followed when it moves, and nothing asks to clear away an object that is not there', ok && !/치우면/.test(toast) && off.every((x) => x !== null && x < 0.8) && !t.errs.length, { ok, toast, off, errs: t.errs });
}

// 12) 마루 위, 흰 상표에 빨간 글자가 있는 검은 퍽: 빨간 글자만 떼어 등록하거나 검정과 흰색을 섞은 회색으로 등록해 못 따라갔다. 통째로 등록하고, 스틱 차례에는 그 퍽을 뺄 때까지 기다린다 (2026-12-27)
{
  const t = await open({ tall: true, floor: 'wood', puck: 0.1 }); await t.to('place'); await t.p.waitForTimeout(900); await t.put('logo'); const ok = await t.to('stick', 9000), off = []; await t.p.waitForTimeout(3200); const wait = await t.now();
  const whole = await t.p.evaluate(() => { const T = window.__puckTrainer, m = T.settings.puckModel, r = window.__scene.u / 720 * T.vision.PW / 2; return +(m.area / (Math.PI * r * r * 0.84)).toFixed(2); });
  await walk(t, off); await t.p.evaluate(() => { const v = window.__puckTrainer.vision, r = v.calibCircle(1, 'stick'); window.__scene.at = [v.mirror ? 1 - r.x / v.PW : r.x / v.PW, r.y / v.PH]; }); await t.p.waitForTimeout(400); await t.put(null); const next = await t.to('place'); await t.c.close();
  check('RF12 a black puck with a white logo and red letters on a wood floor: the whole puck is registered, it is followed, and the stick step still waits until it is moved away', ok && whole > 0.7 && whole < 1.5 && wait.phase === 'clear' && off.every((x) => x !== null && x < 0.8) && next && !t.errs.length, { ok, whole, wait, off, next, errs: t.errs });
}

await browser.close(); server.close();
console.log(bad ? `\nREG FLOOR: ${bad} FAILED` : '\nREG FLOOR: ALL PASSED');
process.exit(bad ? 1 : 0);
