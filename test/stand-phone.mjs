// 휴대폰으로 처음 켠 사람의 바닥 맞추기 (2026-12-27): 카메라를 켠 15명 중 6명이 여기서 떠났고 모두 휴대폰이었다.
//  - 앞 카메라라 자기 얼굴 위에 네모가 떴는데 휴대폰을 세우라는 말이 어디에도 없었고, 켠 직후 0.7초는 '너무 커요. 카메라에서 더 멀리'였다
//  - 영어와 일본어에서는 안내 상자가 화면 절반을 덮어 끌어야 할 뒤쪽 두 점이 가려졌다 (누를 수 있는 넓이 0~25%)
//  - 휴대폰에는 빠져나갈 길이 없었고, 손에 든 채 완료를 누르면 다음 단계에서 까닭 없이 막혔다
// 사용: NODE_PATH=<playwright 가 있는 node_modules> node test/stand-phone.mjs   (run.mjs 에서도 부른다)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

// ---- 손에 들었는지 재는 규칙만 (화면 없이) ----
{
  const { shift, cameraMoved, changed, apart, HandWatch } = await import(pathToFileURL(join(ROOT, 'src', 'steady.js')).href);
  const w = 54, h = 96, seed = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return (s - Math.floor(s)) - 0.5; };
  const floor = (x, y) => 128 + 34 * Math.sin(x * 0.62) + 30 * Math.sin(y * 0.55 + x * 0.21);
  const shot = (dx, dy, o = {}) => { const a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const on = o.person !== undefined && x > 16 && x < 38 && y > 20; const v = on || (o.crowd && (x + y) % 40 < 30) ? 90 + 40 * Math.sin((x - (o.person || 0)) * 0.7) + 30 * Math.sin(y * 0.5) : o.flat ? 170 : floor(x + dx, y + dy);
    a[y * w + x] = v * (o.gain || 1) + (o.light || 0) + seed(x + (o.n || 0) * 7, y) * 1.2; } return a; };
  const m = (a, b) => cameraMoved(shift(a, b, w, h));
  const got = { hand: m(shot(0, 0), shot(0.3, 0.2, { n: 1 })), slow: m(shot(0, 0), shot(0.12, 0, { n: 1 })), still: m(shot(0, 0), shot(0, 0, { n: 1 })), lamp: m(shot(0, 0), shot(0, 0, { n: 1, light: 9 })), dim: m(shot(0, 0), shot(0, 0, { n: 1, gain: 0.985 })), person: m(shot(0, 0, { person: 0 }), shot(0, 0, { n: 1, person: 1.4 })), flat: m(shot(0, 0, { flat: true }), shot(0.3, 0.2, { n: 1, flat: true })) };
  check('SP1 a held camera moves every patterned patch; noise, a lamp, and a person moving in front do not count; a plain floor is "unknown"', got.hand === true && got.slow === true && got.still === false && got.lamp === false && got.dim === false && got.person === false && got.flat === null, got);
  const far = (b) => apart(changed(shot(0, 0), b, w, h)), gone = { bump: far(shot(4, 2, { n: 1 })), small: far(shot(1.8, 0.8, { n: 1 })), same: far(shot(0, 0, { n: 1 })), evening: far(shot(0, 0, { n: 1, gain: 0.85, light: 6 })), leg: far(shot(0, 0, { n: 1, person: 0 })), flat: apart(changed(shot(0, 0, { flat: true }), shot(4, 2, { n: 1, flat: true }), w, h)), plainCrowd: apart(changed(shot(0, 0, { flat: true }), shot(0, 0, { n: 1, flat: true, crowd: true }), w, h)) };
  check('SP11 two far-apart pictures: a bumped camera is noticed; evening light, a leg in the picture, a plain floor, and legs and a stick all over a plain floor are not', gone.bump && gone.small && !gone.same && !gone.evening && !gone.leg && !gone.flat && !gone.plainCrowd, gone);
  // 움직임 센서 (도/초): 손떨림, 거치대, 거치대를 손가락으로 누름, 치우친 센서, 막 켜짐, 끊김
  const turns = (list, late = 0) => { const o = new HandWatch(); let t = 0; for (const [amp, sec, bias = 0] of list) for (let i = 0; i < sec * 60; i++) { t += 1000 / 60; o.turn(bias + amp * (Math.sin(t * 0.05) + seed(i, 1)), amp * Math.sin(t * 0.031 + 1), amp * seed(i, 2), t); } return o.held(t + late); };
  const tap = (n) => Array.from({ length: n }, () => [[0.08, 0.45], [6, 0.2]]).flat();
  const got2 = { hand: turns([[1.2, 2.5]]), calmHand: turns([[0.6, 2.5]]), stand: turns([[0.08, 2.5]]), touched: turns([[0.08, 1], ...tap(4)]), bias: turns([[0.08, 2.5, 0.9]]), putDown: turns([[2, 3], [0.08, 0.6]]), early: turns([[1.2, 0.5]]), gone: turns([[1.2, 2.5]], 900), none: new HandWatch().held(100) };
  check('SP2 the motion sensor tells a hand from a stand, also when the stand is tapped or the sensor is off by a constant; without a sensor it does not know', got2.hand === true && got2.calmHand === true && got2.stand === false && got2.touched === false && got2.bias === false && got2.putDown === false && got2.early === null && got2.gone === null && got2.none === null, got2);
}

// ---- 앱 ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]), file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(data); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const LANG = { ko: ['ko-KR', '/play/'], en: ['en-US', '/en/play/'], ja: ['ja-JP', '/ja/play/'] };

/** 무늬 있는 바닥을 카메라로. __cam.shake: 손떨림 크기, __cam.person: 카메라 앞에서 움직이는 다리, __cam.near: 바로 앞에 선 사람의 몸 (완료를 누를 때). __cam.gyro: 움직임 센서의 떨림(도/초), null 이면 센서 없음(아이폰) */
async function open({ w = 393, h = 659, lang = 'ko', touch = true, start = true } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, locale: LANG[lang][0] });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  await c.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());
  await c.addInitScript(({ tall }) => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = tall ? 720 : 1280; cv.height = tall ? 1280 : 720;
    const S = window.__cam = { cv, shake: 0, person: false, near: false, gyro: null }, t0 = performance.now(); let k = 0;
    setInterval(() => { if (S.gyro === null) return; k++; const r = (a) => S.gyro * (Math.sin(k * a) + Math.random() - 0.5); dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: r(0.8), beta: r(0.53), gamma: r(1.1) }, interval: 16 })); }, 16);
    setInterval(() => { const W = cv.width, H = cv.height, t = (performance.now() - t0) / 1000, L = Math.max(W, H) * S.shake; g.setTransform(1, 0, 0, 1, L * (0.006 * Math.sin(t * 5.1) + 0.004 * Math.sin(t * 9.7) + 0.02 * Math.sin(t * 0.7)), L * (0.005 * Math.sin(t * 4.3) + 0.004 * Math.sin(t * 11.3) + 0.02 * Math.sin(t * 0.53)));
      g.fillStyle = '#DAD5CB'; g.fillRect(-200, -200, W + 400, H + 400); g.strokeStyle = '#7C776E'; g.lineWidth = 9; for (let x = -160; x < W + 200; x += 170) { g.beginPath(); g.moveTo(x, -200); g.lineTo(x + 30, H + 200); g.stroke(); } for (let y = -170; y < H + 200; y += 150) { g.beginPath(); g.moveTo(-200, y); g.lineTo(W + 200, y - 16); g.stroke(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (S.person) { const X = W * (0.5 + 0.12 * Math.sin(t * 3)); g.fillStyle = '#22355A'; for (const s of [-1, 1]) g.fillRect(X + s * W * 0.09 - W * 0.05, 0, W * 0.1, H * 0.62); g.fillStyle = '#C24A2A'; g.fillRect(X - W * 0.1, H * (0.6 + 0.03 * Math.sin(t * 5)), W * 0.3, H * 0.04); }
      if (S.near) { const dx = W * (0.03 * Math.sin(t * 1.9) + 0.012 * Math.sin(t * 3.7)), dy = H * (0.008 * Math.sin(t * 1.5) + 0.004 * Math.sin(t * 4.1)); g.fillStyle = '#35507E'; g.fillRect(-60 + dx, dy - 60, W + 120, H * 0.9); g.strokeStyle = '#E9EDF5'; g.lineWidth = 16; for (let y = -30; y < H * 0.84; y += 96) { g.beginPath(); g.moveTo(-60, y + dy); g.quadraticCurveTo(W / 2 + dx, y + 26 + dy, W + 60, y + dy); g.stroke(); } g.strokeStyle = '#223250'; g.lineWidth = 10; for (const x of [0.12, 0.3, 0.52, 0.75, 0.92]) { g.beginPath(); g.moveTo(W * x + dx, 0); g.lineTo(W * x + dx + 12, H * 0.84); g.stroke(); } }
      g.fillStyle = `rgba(0,0,0,${0.01 + (Math.floor(t * 30) % 3) * 0.004})`; g.fillRect(0, 0, 3, 3); }, 33);
    const md = navigator.mediaDevices || {}; md.getUserMedia = async () => (window.__stream = cv.captureStream(30)); md.enumerateDevices = async () => []; try { Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true }); } catch { /* 이미 있음 */ }
    // 켠 직후: 바닥 맞추기보다 먼저 가운데 원(시작 원, 등록 원)이 보이는지 그림 한 장마다 본다
    window.__early = 0; const watch = () => { const a = window.__puckTrainer?.app; if (a?.started && a.setup && !a.areaEditing && a.setup !== 'puck' && a.calib?.active) window.__early++; requestAnimationFrame(watch); }; requestAnimationFrame(watch);
  }, { tall: h > w });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${base}${LANG[lang][1]}`); await p.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 20000 });
  await p.evaluate(() => { document.documentElement.requestFullscreen = undefined; });
  const hit = (s) => (touch ? p.tap(s) : p.click(s));
  if (start) { await hit('#btn-camera'); await p.waitForSelector('#area-step:not(.hidden)', { timeout: 20000 }); await p.waitForTimeout(350); }
  return { c, p, errs, hit };
}
const plain = (s) => String(s || '').replace(/[\u2060\u00a0]/g, (x) => (x === '\u00a0' ? ' ' : '')).replace(/\s+/g, ' ').trim();
const seen = (p) => p.evaluate(() => { const on = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }; const T = window.__puckTrainer;
  return { setup: T.app.setup, put: on('#area-put') ? document.querySelector('#area-put').textContent : '', fit: on('.area-hint.fit') ? document.querySelector('.area-hint.fit').textContent : '', art: on('#area-bar .stand-art'), eg: on('#area-eg') ? document.querySelector('#area-eg').dataset.eg : '', btns: [...document.querySelectorAll('#area-bar button')].filter((b) => b.offsetParent).map((b) => b.id).join() }; });

// 3) 휴대폰: 세우라는 말과 그림부터. 네 점은 안내, 단추, 화면 끝에 가려지지 않고 글은 잘리지 않는다
{
  const out = [], WORD = { ko: /휴대폰을 높이 세워/, en: /Prop your phone up/, ja: /スマホを高く立てて/ }; let early = 0;
  for (const lang of ['ko', 'en', 'ja']) for (const [w, h] of [[375, 553], [360, 560], [360, 648], [393, 659], [412, 860], [734, 343], [780, 360]]) {
    const { c, p, errs } = await open({ w, h, lang }), s = await seen(p);
    const look = () => p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), hs = [...document.querySelectorAll('#floor-handles .handle')], over = ['.area-say', '#area-nocam', '#area-done', '#btn-flip', '#rotate-hint'].map((x) => [x, R(document.querySelector(x))]).filter(([, q]) => q.width), hidden = [];
      for (const [i, e] of hs.entries()) { const r = R(e), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) hidden.push(`${i} 화면 밖`); for (const [n, q] of over) if (x + 22 > q.left && x - 22 < q.right && y + 22 > q.top && y - 22 < q.bottom) hidden.push(`${i} ${n}`); if (document.elementFromPoint(x, y) !== e) hidden.push(`${i} 못 누름`); }
      const cut = [...document.querySelectorAll('.area-say > *, #area-bar button')].filter((e) => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) && getComputedStyle(e).display !== 'inline').map((e) => e.id || e.className); const say = R(document.querySelector('.area-say'));
      const small = [...document.querySelectorAll('#area-bar button')].filter((e) => e.offsetParent && R(e).height < 43.5).map((e) => e.id), clash = over.slice(1).some(([, a], i) => over.slice(1).some(([, b], j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
      return { hidden, cut, small, clash, out: say.left < 0 || say.right > innerWidth || [...over].some(([, q]) => q.bottom > innerHeight + 0.5 || q.right > innerWidth + 0.5), early: window.__early }; });
    const g = await look(); early += g.early;
    // 손에 든 채 눌렀을 때의 글(더 길다)로도
    await p.evaluate(() => { document.querySelector('#area-put').textContent = '휴대폰이 움직여요. 세워 두고 다시 눌러요'; document.querySelector('#area-bar').classList.add('shaky'); }); await p.waitForTimeout(80); const g2 = await look();
    if (!WORD[lang].test(plain(s.put)) || s.fit || !s.art || s.btns !== 'area-nocam,area-done' || [g, g2].some((x) => x.hidden.length || x.cut.length || x.small.length || x.clash || x.out) || errs.length) out.push({ lang, w, h, s, g, g2, errs });
    await c.close();
  }
  check('SP3 on phones, 7 sizes in 3 languages: "stand it up" with a picture, and none of the four dots is under the box, the buttons or the edge; nothing is cut', !out.length, out.slice(0, 3));
  check('SP4 the first thing after the camera opens is this step (no "too big, move it farther" circle flashing over a face)', early === 0, early);
}

// 5) 컴퓨터는 예전 글과 길 그대로, 태블릿은 태블릿이라 부르고 아래 가운데에 그림
{
  const d = await open({ w: 1366, h: 768, touch: false }), a = await seen(d.p); await d.c.close();
  const t = await open({ w: 820, h: 1106 }), b = await seen(t.p); await t.c.close();
  check('SP5 a computer keeps the four-dot text and "I can\'t see the floor"; a tablet is told to stand the tablet up, with the picture below', /네 점을 끌어/.test(plain(a.fit)) && !a.put && !a.art && a.eg === 'floor' && a.btns === 'area-remote,area-nocam,area-done' && /태블릿을 높이 세워/.test(plain(b.put)) && !b.fit && b.eg === 'stand' && b.btns === 'area-nocam,area-done' && !d.errs.length && !t.errs.length, { a, b, errs: [d.errs, t.errs] });
}

// 6) 손에 든 채 완료: 한 번은 까닭을 말하고 머문다. 세우면 하던 안내로. 그래도 누르면 넘어가고, 퍽 등록에서도 까닭부터
{
  const { c, p, errs, hit } = await open({}), hold = (on) => p.evaluate((on) => { window.__cam.shake = on ? 1 : 0; window.__cam.gyro = on ? 1.2 : 0.06; }, on); await hold(true); await p.waitForTimeout(2300);
  await hit('#area-done'); await p.waitForTimeout(150); const told = await seen(p);
  await hold(false); await p.waitForTimeout(1200); const calm = await seen(p);
  await hold(true); await p.waitForTimeout(2400); await hit('#area-done'); await p.waitForTimeout(150); const again = await seen(p);
  await p.waitForTimeout(3200); const puck = await p.evaluate(() => ({ hint: document.querySelector('#setup-hint').textContent, eg: document.querySelector('#area-eg').dataset.eg }));
  await hold(false); await p.waitForTimeout(4600); const then = await p.evaluate(() => ({ hint: document.querySelector('#setup-hint').textContent, eg: document.querySelector('#area-eg').dataset.eg }));
  check('SP6 pressing done while holding the phone says why once and stays; standing it up brings the text back; a second press goes on, and the puck step starts with the same reason', told.setup === 'area' && /움직여요/.test(plain(told.put)) && /높이 세워/.test(plain(calm.put)) && again.setup === 'puck' && /휴대폰이 움직여요/.test(plain(puck.hint)) && puck.eg === 'stand' && /퍽을 원 안에/.test(plain(then.hint)) && then.eg === 'puck' && !errs.length, { told, calm, again, puck, then, errs });
  await c.close();
}
// 7) 세워 둔 휴대폰: 앞에서 사람이 움직여도 한 번에 넘어간다
{
  // near: 완료를 누르러 바로 앞에 선 사람. 몸이 화면을 채우고 흔들려 영상으로는 손에 든 것과 구별되지 않는다. gyro null: 센서가 없는 아이폰
  const out = []; for (const [near, gyro] of [[false, 0.06], [true, 0.06], [true, null]]) { const { c, p, errs, hit } = await open({}); await p.evaluate(({ near, gyro }) => { Object.assign(window.__cam, { person: !near, near, gyro }); }, { near, gyro }); await p.waitForTimeout(2600); const img = await p.evaluate(() => window.__puckTrainer.hand.moving); await hit('#area-done'); await p.waitForTimeout(150); const s = await seen(p); if (s.setup !== 'puck' || errs.length || img !== near) out.push({ near, gyro, img, s, errs }); await c.close(); }
  check('SP7 a phone on a stand passes at the first press, also with someone standing right in front of it, with or without a motion sensor', !out.length, out);
}
// 12) 센서가 없는 아이폰을 손에 듦: 막지 않고, 등록이 한참 안 되면 도움말이 물어본다
{
  const { c, p, errs, hit } = await open({}); await p.evaluate(() => { window.__cam.shake = 1; window.__puckTrainer.app.setupHelpMs = 2500; }); await p.waitForTimeout(1500); await hit('#area-done'); await p.waitForFunction(() => document.querySelector('#setup-help').textContent, null, { timeout: 15000 }).catch(() => {});
  const s = await p.evaluate(() => ({ setup: window.__puckTrainer.app.setup, help: document.querySelector('#setup-help').textContent, hint: document.querySelector('#setup-hint').textContent })); await c.close();
  check('SP12 a held phone without a motion sensor (iPhone) is not stopped; if nothing registers, the help asks whether it is being held', s.setup === 'puck' && /손에 들고 있나요/.test(plain(s.help)) && !/움직여요/.test(plain(s.hint)) && !errs.length, { s, errs });
}
// 8) 빠져나갈 길: 카메라가 꺼지고 손가락 체험의 게임 고르기로
{
  const { c, p, errs, hit } = await open({}); await p.evaluate(() => { window.__tr = window.__stream.getTracks(); }); await hit('#area-nocam'); await p.waitForSelector('#panel-mode:not(.hidden)', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
  const s = await p.evaluate(() => { const T = window.__puckTrainer, off = (x) => document.querySelector(x).classList.contains('hidden'); return { trial: T.app.mouseMode, setup: T.app.setup, edit: T.app.areaEditing, cam: window.__tr.map((x) => x.readyState).join(), bar: off('#area-bar'), dots: off('#floor-handles'), open: !off('#panel-mode') }; }); await c.close();
  check('SP8 "try it without a camera" turns the camera off and opens the game list as a trial', s.trial && s.setup === null && !s.edit && s.cam === 'ended' && s.bar && s.dots && s.open && !errs.length, { s, errs });
}
// 9) 맞추는 중에 휴대폰을 돌림: 손대지 않은 네모는 새 방향의 처음 자리로. 옮긴 뒤에는 초기화가 나오고, 빠져나갈 길은 늘 있다
{
  const { c, p, errs, hit } = await open({}); const quad = () => p.evaluate(() => JSON.stringify(window.__puckTrainer.settings.manualQuad)), a = await quad();
  await p.evaluate(() => { const v = window.__cam.cv; [v.width, v.height] = [v.height, v.width]; }); await p.setViewportSize({ width: 734, height: 343 }); await p.waitForTimeout(700); const b = await quad(), turned = await seen(p);
  const r = await p.evaluate(() => { const q = document.querySelector('.handle[data-i="2"]').getBoundingClientRect(); return [q.left + 22, q.top + 22]; }); await p.mouse.move(...r); await p.mouse.down(); await p.mouse.move(r[0] + 25, r[1] - 40, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(150); const moved = await seen(p), d = await quad();
  await hit('#area-reset'); await p.waitForTimeout(120); const e = await quad(), done = await seen(p); await c.close();
  check('SP9 turning the phone moves an untouched frame to the new starting place; after a dot is dragged "reset" appears next to the way out and works', a !== b && b === e && d !== b && turned.btns === 'area-nocam,area-done' && moved.btns === 'area-nocam,area-reset,area-done' && done.btns === 'area-nocam,area-done' && !errs.length, { a, b, d, e, turned, moved, done, errs });
}
// 10) 첫 화면: 휴대폰은 휴대폰을 세우는 그림과 글, 컴퓨터는 예전 그림 (TV 위나 삼각대)
{
  const read = (p) => p.evaluate(() => { const on = (e) => e.getClientRects().length > 0; return { text: [...document.querySelectorAll('.sp-cam figcaption span')].filter(on).map((e) => e.textContent).join('|'), art: [...document.querySelectorAll('.sp-cam svg')].filter(on).map((e) => e.getAttribute('class')).join(), icon: [...document.querySelectorAll('#btn-camera g')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.getAttribute('class')).join() }; });
  const a = await open({ start: false }), m = await read(a.p); await a.c.close(); const b = await open({ w: 1366, h: 768, touch: false, start: false }), d = await read(b.p); await b.c.close();
  check('SP10 the start screen on a phone shows a phone being stood up, on a computer the camera on a TV', /^휴대폰을/.test(plain(m.text)) && !/\|/.test(m.text) && m.art === 'cam-phone' && m.icon === 'ic-phone' && /^TV 위나/.test(plain(d.text)) && !/\|/.test(d.text) && d.art === 'cam-any' && d.icon === 'ic-laptop', { m, d });
}

await browser.close(); server.close();
console.log(bad ? `\nSTAND PHONE: ${bad} FAILED` : '\nSTAND PHONE: ALL PASSED');
process.exit(bad ? 1 : 0);
