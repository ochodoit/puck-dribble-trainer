// 휴대폰 카메라 연결 E2E: 같은 브라우저 안의 두 탭(노트북 = 로그인한 회원 화면, 휴대폰 = /cam/)을 localSignal 로 잇는다.
// 사용: node test/remote-cam.mjs   (Firebase 없이 localSignal 로 돌므로 실제 데이터에 쓰지 않는다)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const SHOT = process.argv[2]; // 화면 사진 파일 앞부분 (선택)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// 두 탭을 같은 기기 안에서 잇는다: 숨긴 주소(.local)는 기기에 따라 못 풀고, 내 Wi-Fi 주소로 가는 UDP 는 방화벽이 막을 수 있어
// 진짜 주소를 드러내고(카메라 권한 + mDNS 끔) 127.0.0.1 로 잇게 한다 (Windows 에서 이것 없이는 연결 실패)
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection'] });
const ctx = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1280, height: 800 }, permissions: ['camera', 'microphone'] });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await ctx.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
await ctx.route(/gstatic\.com\/firebasejs|googletagmanager|google-analytics/, (r) => r.abort());

let failed = false;
const check = (ok, name, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' ' + detail : ''}`); if (!ok) failed = true; };
const errors = [];

// ---------- 로그인 도구가 준비되기 전에 누르면 (2026-12-28) ----------
// 단추가 눌리기 시작하고도 1~2초(느린 인터넷은 5초)는 로그인 도구가 아직 없다. 그때 누르면 이 기기 안에서만 통하는 QR 이 나와서 휴대폰이 끝내 이어지지 않았다.
// 온라인 저장소는 가짜로 바꿔 끼운다: 늦게 준비되고, 손님 로그인과 연결 문서 쓰기를 적어 둔다
const FAKE_STORE = (guest) => `import { LocalAccountStore } from './account.js';
export class FirebaseAccountStore extends LocalAccountStore {
  constructor() { super(); this.kind = 'firebase'; this.auth = { currentUser: null }; this.db = {}; window.__sets = []; window.__guest = 0;
    this.F = { doc: (db, ...p) => p.join('/'), setDoc: async (ref, d) => { window.__sets.push({ ref, host: d.host }); }, updateDoc: async () => {}, deleteDoc: async () => {}, getDoc: async () => ({ exists: () => false }),
      onSnapshot: (ref, cb) => { setTimeout(() => cb({ exists: () => false }), 0); return () => {}; }, Timestamp: { fromMillis: (ms) => ms } }; }
  async ready() { await new Promise((r) => setTimeout(r, 1500)); window.__ready = true; return this; }
  async guestAuth() { window.__guest++; await new Promise((r) => setTimeout(r, 200)); ${guest} }
}`;
const ONLINE = "export const firebaseConfig = { apiKey: 'test', projectId: 'test', authDomain: 'test.invalid' };\nexport const appCheckSiteKey = '';\n";
const early = async (store) => { // 첫 화면이 준비되자마자 누른 화면
  const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1280, height: 800 } });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/gstatic\.com\/firebasejs|googletagmanager|google-analytics/, (r) => r.abort());
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: ONLINE }));
  if (store) await c.route(/\/src\/account-firebase\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: store }));
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push('early: ' + e.message));
  await p.goto(`${base}/play/index.html`, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__puckTrainer, null, { timeout: 15000 }); // 단추에 일이 붙은 바로 뒤 (로그인 도구는 아직)
  await p.click('#btn-remote');
  const look = () => p.evaluate(() => { const cv = document.querySelector('#remote-qr'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] < 50) dark++; const st = document.querySelector('#remote-status');
    return { open: !document.querySelector('#panel-remote').classList.contains('hidden'), rows: [...document.querySelectorAll('.remote-side > *')].filter((e) => e.getClientRects().length).length, code: document.querySelector('#remote-code').textContent, qr: dark > 500, status: st.textContent, bad: st.classList.contains('bad'), ready: !!window.__ready, guest: window.__guest || 0, sets: window.__sets || [], local: Object.keys(localStorage).filter((k) => k.startsWith('rtc:')).length }; });
  return { c, p, look };
};
const CODE = /^[A-HJ-NP-Z2-9]{6}$/, codeShown = (p) => p.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.querySelector('#remote-code').textContent), null, { timeout: 12000 }).then(() => true, () => false);
const GUEST_OK = "this.auth.currentUser = { uid: 'guest-1' }; return 'guest-1';";
{
  const { c, p, look } = await early(FAKE_STORE(GUEST_OK));
  await p.waitForTimeout(500); const wait = await look();
  if (SHOT) await p.screenshot({ path: `${SHOT}-early-wait.png` });
  check(!wait.ready && wait.open && wait.rows === 1 && wait.code === '------' && !wait.qr && wait.status === '연결 준비 중…' && !wait.local, 'QR pressed before the login tools are ready: the window opens at once and says it is getting ready, with no QR yet', JSON.stringify(wait));
  const shown = await codeShown(p); await p.waitForFunction(() => window.__sets.length > 0, null, { timeout: 12000 }).catch(() => {}); const done = await look();
  check(shown && done.rows === 4 && done.qr && done.guest === 1 && !done.local && done.sets[0]?.host === 'guest-1' && done.sets[0].ref === `rtc/${done.code}`, '... then the guest signs in first, and the QR is for a link the phone can reach', JSON.stringify(done));
  await c.close();
}
{
  const { c, p, look } = await early(FAKE_STORE(GUEST_OK));
  await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForFunction(() => window.__ready, null, { timeout: 12000 }); await p.waitForTimeout(1200); const shut = await look();
  await p.click('#btn-remote'); const shown = await codeShown(p); await p.waitForFunction(() => window.__sets.length > 0, null, { timeout: 12000 }).catch(() => {}); const again = await look();
  check(!shut.open && shut.code === '------' && !shut.sets.length && shown && again.open && CODE.test(again.code) && again.sets.every((x) => x.ref === `rtc/${again.code}`), 'closing the window while it gets ready really stops it, and opening it again works', JSON.stringify({ shut, again: { open: again.open, sets: again.sets.length, guest: again.guest } }));
  await c.close();
}
{
  const { c, p, look } = await early(null); // 로그인 도구를 못 받음 (막힌 곳, 끊긴 인터넷)
  await p.waitForFunction(() => document.querySelector('#remote-status').classList.contains('bad'), null, { timeout: 12000 }).catch(() => {}); const off = await look();
  if (SHOT) await p.screenshot({ path: `${SHOT}-early-offline.png` });
  check(off.open && off.rows === 1 && off.bad && off.status.includes('인터넷이 불안정해서') && off.code === '------' && !off.qr && !off.local, 'when the login tools never arrive, it says so instead of showing a QR no phone can use', JSON.stringify(off));
  await c.close();
}
{
  const { c, p, look } = await early(FAKE_STORE("throw new Error('network');"));
  await p.waitForFunction(() => document.querySelector('#remote-status').classList.contains('bad'), null, { timeout: 12000 }).catch(() => {}); const no = await look();
  check(no.open && no.bad && no.status.includes('준비하지 못했어요') && no.code === '------' && !no.qr && !no.sets.length, 'when the guest sign-in fails, the window says so and shows no QR', JSON.stringify(no));
  await c.close();
}

const host = await ctx.newPage();
host.on('pageerror', (e) => errors.push('host: ' + e.message));
host.on('console', (m) => { if (m.type() === 'error') errors.push('host console: ' + m.text()); });
await host.goto(`${base}/play/index.html`);
await host.waitForFunction(() => window.__puckTrainer?.account);

// 손님도 (2026-12-21): 누르면 로그인 없이 연결 창과 코드가 뜬다 (실제 사이트는 익명 로그인). 카메라 없이 체험도 누구나
await host.waitForSelector('#remote-start:not(.hidden)', { timeout: 8000 });
const guest = await host.evaluate(() => ({ cam: !!document.querySelector('#btn-camera').offsetParent, trial: !!document.querySelector('#trial-start').offsetParent }));
await host.click('#btn-remote');
await host.waitForTimeout(300);
const guestPanel = await host.isVisible('#panel-remote') && await host.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.querySelector('#remote-code').textContent), null, { timeout: 8000 }).then(() => true, () => false);
await host.click('[data-close="panel-remote"]'); // 손님 연결은 닫고, 아래에서 회원으로 다시
check(guest.cam && guest.trial && guestPanel, 'guests see the two start cards and the camera-free link; the phone camera link opens for guests too (no login)', JSON.stringify({ ...guest, guestPanel }));

// 일반 회원 가입 (운영자 아님) 후 새로고침 -> 바로 연결 창
await host.evaluate(async () => { const a = window.__puckTrainer.account; a._putCode('BETA2026', { type: 'beta', maxUses: 0, expiresAt: Date.now() + 7 * 864e5 }); await a.register({ loginId: 'camplayer', password: 'cam12345', nick: 'CamStar', country: 'KR', team: 'Cam', age: 12, guardian: true, code: 'BETA2026', stick: 'L' }); });
await host.reload();
await host.waitForFunction(() => window.__puckTrainer?.account?.current());
await host.waitForSelector('#btn-remote:not(.hidden)', { timeout: 8000 });
check(await host.isVisible('#btn-camera'), 'a regular member gets the same two start buttons');

await host.click('#btn-remote');
await host.waitForSelector('#panel-remote:not(.hidden)');
await host.waitForFunction(() => /^[A-HJ-NP-Z2-9]{6}$/.test(document.querySelector('#remote-code').textContent), null, { timeout: 8000 });
await host.waitForFunction(() => document.querySelector('#remote-status').textContent.includes('QR'), null, { timeout: 8000 });
const code = await host.textContent('#remote-code');
console.log('INFO offer size (bytes):', await host.evaluate((c) => JSON.parse(localStorage.getItem('rtc:' + c)).offer.length, code));
const panel = await host.evaluate(() => {
  const cv = document.querySelector('#remote-qr');
  const g = cv.getContext('2d'); const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 50) dark++;
  return { url: document.querySelector('#remote-url').textContent, status: document.querySelector('#remote-status').textContent, w: cv.width, darkShare: dark / (d.length / 4) };
});
check(panel.url.endsWith('/cam/') && panel.darkShare > 0.2 && panel.darkShare < 0.6, 'QR panel: code, address, QR drawn', JSON.stringify({ code, ...panel }));
if (SHOT) await host.screenshot({ path: `${SHOT}-host-qr.png` });

// 휴대폰 탭: QR 주소(#코드)로 열고 '카메라 켜고 연결'
const phone = await ctx.newPage();
await phone.setViewportSize({ width: 390, height: 844 });
phone.on('pageerror', (e) => errors.push('phone: ' + e.message));
phone.on('console', (m) => { if (m.type() === 'error') errors.push('phone console: ' + m.text()); });
await phone.goto(`${base}/cam/#${code}`);
const prefilled = await phone.inputValue('#code');
check(prefilled === code, 'phone page prefilled code from QR link', prefilled);
if (SHOT) await phone.screenshot({ path: `${SHOT}-phone-start.png` });
const t0 = Date.now();
await phone.click('#btn-go');

// 노트북: 영상을 받으면 QR 창이 닫히고 1/3 영역 설정이 시작된다
await host.waitForSelector('#area-step:not(.hidden)', { timeout: 20000 });
const connectMs = Date.now() - t0;
const hostState = await host.evaluate(() => { const t = window.__puckTrainer; const v = document.querySelector('video'); return { started: t.app.started, remote: t.app.remoteMode, vw: v.videoWidth, vh: v.videoHeight, panelHidden: document.querySelector('#panel-remote').classList.contains('hidden'), mirror: t.vision.mirror, src: t.vision.srcW + 'x' + t.vision.srcH }; });
check(hostState.started && hostState.remote && hostState.vw > 0 && hostState.panelHidden && hostState.mirror, 'host receives phone video and starts setup', JSON.stringify({ connectMs, ...hostState }));
await phone.waitForFunction(() => document.querySelector('#dot').classList.contains('on'), null, { timeout: 8000 });
const phoneStatus = await phone.textContent('#status');
check(phoneStatus.includes('연결됨'), 'phone shows connected', phoneStatus);
if (SHOT) await phone.screenshot({ path: `${SHOT}-phone-live.png` });

// 영상 프레임이 실제로 흐르는가 (인식 루프가 처리한 프레임 수)
const f1 = await host.evaluate(() => document.querySelector('video').currentTime);
await host.waitForTimeout(1500);
const f2 = await host.evaluate(() => document.querySelector('video').currentTime);
check(f2 > f1, 'video frames keep flowing', `${f1.toFixed(2)} -> ${f2.toFixed(2)}`);

const dims = [];
for (let i = 0; i < 8; i++) { dims.push(await host.evaluate(() => { const v = document.querySelector('video'); return v.videoWidth + 'x' + v.videoHeight; })); await host.waitForTimeout(1000); }
console.log('INFO resolution over 8s:', dims.join(' '));
// 영역 설정 끝내고 지연 표시 확인
await host.click('#area-done').catch(() => {});
await host.waitForFunction(() => { const b = document.querySelector('#remote-badge'); return !b.classList.contains('hidden') && /ms/.test(b.textContent); }, null, { timeout: 10000 });
const badge = await host.evaluate(() => ({ text: document.querySelector('#remote-badge').textContent, title: document.querySelector('#remote-badge').title }));
check(/^📱 \d+ms/.test(badge.text), 'latency badge shows estimate', JSON.stringify(badge));
if (SHOT) await host.screenshot({ path: `${SHOT}-host-live.png` });

// 카메라 프레임 자동: 휴대폰은 60 단계로 시작하지만, 가짜 카메라는 60을 못 찍으므로(약 20fps) 곧 30 단계로 내린다
await host.waitForFunction(() => window.__puckTrainer.app.remoteLink?.fps === 30, null, { timeout: 10000 });
const link1 = await host.evaluate(() => window.__puckTrainer.app.remoteLink);
check(link1.fps === 30 && link1.mode === 'auto', "phone link (auto): a phone camera that cannot film 60 sends the 30fps step", JSON.stringify(link1));
// 노트북 설정 '항상 60fps' -> 휴대폰이 60 단계로 고정, 다시 '자동'
await host.evaluate(() => { const s = document.querySelector('#set-camRate'); s.value = '60'; s.dispatchEvent(new Event('change')); });
await host.waitForFunction(() => { const l = window.__puckTrainer.app.remoteLink; return l?.mode === '60' && l.fps === 60; }, null, { timeout: 8000 });
await host.waitForTimeout(4500);
const link2 = await host.evaluate(() => window.__puckTrainer.app.remoteLink);
await host.evaluate(() => { const s = document.querySelector('#set-camRate'); s.value = 'auto'; s.dispatchEvent(new Event('change')); });
await host.waitForFunction(() => window.__puckTrainer.app.remoteLink?.mode === 'auto', null, { timeout: 8000 });
check(link2.fps === 60 && link2.mode === '60', "host setting 'always 60fps' reaches the phone and holds; back to auto", JSON.stringify(link2));

// 노트북의 카메라 전환 버튼 -> 휴대폰이 카메라를 바꾼다 (가짜 카메라는 하나라 같은 장치로 다시 열림)
const before = await phone.evaluate(() => document.querySelector('#preview').srcObject?.id);
await host.evaluate(() => document.querySelector('#btn-flip').click());
await phone.waitForFunction((id) => document.querySelector('#preview').srcObject?.id !== id, before, { timeout: 8000 });
check(true, 'host flip button switches the phone camera');

// 끊김 -> 자동 재연결: 휴대폰 탭을 닫았다가 같은 주소로 다시 연다
await phone.close();
await host.waitForFunction(() => document.querySelector('#toast').textContent.includes('휴대폰 연결이 끊겼습니다'), null, { timeout: 25000 });
check(true, 'host notices the phone left');
const phone2 = await ctx.newPage();
phone2.on('pageerror', (e) => errors.push('phone2: ' + e.message));
await phone2.goto(`${base}/cam/#${code}`);
await phone2.click('#btn-go');
await host.waitForFunction(() => document.querySelector('#toast').textContent.includes('다시 연결'), null, { timeout: 20000 });
await phone2.waitForFunction(() => document.querySelector('#dot').classList.contains('on'), null, { timeout: 8000 });
check(true, 'phone reconnects with the same code');

// 다른 휴대폰이 같은 코드로 들어오면: 이미 연결됨
const phone3 = await ctx.newPage();
await phone3.goto(`${base}/cam/#${code}`);
await phone3.click('#btn-go');
await phone3.waitForFunction(() => document.querySelector('#status').textContent.includes('다른 휴대폰'), null, { timeout: 8000 });
check(true, 'second phone is told another phone is connected');
// 없는 코드
const phone4 = await ctx.newPage();
await phone4.goto(`${base}/cam/#ZZZZZZ`);
await phone4.click('#btn-go');
await phone4.waitForFunction(() => document.querySelector('#status').textContent.includes('찾지 못했습니다'), null, { timeout: 8000 });
check(true, 'unknown code is reported');

// 휴대폰 카메라로 하다가 '지금 퍽이 없어요' (2026-12-26): 연결을 끝내고 이 기기에서 체험으로. 휴대폰에는 끊겼다고 알린다
await host.evaluate(() => { document.querySelectorAll('.modal:not(.hidden) [data-close]').forEach((b) => b.click()); window.__puckTrainer.settings.puckModel.area = 0; });
await host.evaluate(() => { const T = window.__puckTrainer; if (T.app.setup !== 'puck') { if (T.app.setup === 'area') document.querySelector('#area-done').click(); else if (T.app.setup === 'stick') document.querySelector('#setup-repuck').click(); } });
await host.waitForFunction(() => window.__puckTrainer.app.setup === 'puck', null, { timeout: 8000 });
await host.click('#setup-nopuck');
await host.waitForSelector('#panel-mode:not(.hidden)', { timeout: 5000 });
await host.waitForTimeout(2500); // 늦게 오는 상태나 지연 표시가 있어도 그대로인지
const off = await host.evaluate(() => { const T = window.__puckTrainer, v = document.querySelector('video'); return { trial: T.app.mouseMode, remote: T.app.remoteMode, video: v.srcObject === null, badge: document.querySelector('#remote-badge').classList.contains('hidden'), toast: document.querySelector('#toast').classList.contains('hidden') ? '' : document.querySelector('#toast').textContent }; });
const gone = await phone2.waitForFunction(() => !document.querySelector('#dot').classList.contains('on'), null, { timeout: 25000 }).then(() => true, () => false);
check(off.trial && !off.remote && off.video && off.badge && !off.toast && gone, "'I have no puck' ends the phone link and goes on as a trial on this device", JSON.stringify({ ...off, gone }));

check(errors.length === 0, 'no page errors', errors.join(' | '));
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
