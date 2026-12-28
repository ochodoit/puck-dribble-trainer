// 합성 프레임 인식 테스트 + 앱 로드/흐름 검사 (Playwright, 가짜 카메라)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path); // /en/, /guide/ 처럼 폴더 주소는 그 안의 index.html
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
// 테스트는 외부 웹폰트 없이 동작해야 함 (폴백 글꼴): 폰트 요청은 빈 응답으로 대체
// 기본은 한국어 화면 (영어 화면 테스트는 locale 을 따로 준다)
// 테스트는 실제 Firebase(운영 데이터)에 절대 쓰지 않는다: firebase-config.js 를 null 로 바꿔 기기 내 저장소로 동작
const newCtx = async (opts) => {
  const c = await browser.newContext({ locale: 'ko-KR', ...opts });
  // 게임 고르기는 처음에 코스 보기지만, 예전 시험들은 게임 카드를 고르므로 '게임 따로 하기'로 시작 (코스 보기는 따로 시험)
  await c.addInitScript(() => { try { if (!localStorage.getItem('puck-trainer.pickAbility.v1')) localStorage.setItem('puck-trainer.pickAbility.v1', 'speed'); } catch { /* about:blank */ } });
  // 새 게임 화면(play/v1, 2026-12-19)은 3D 라 그래픽 카드 없는 시험 브라우저에서 불러오는 데 수십 초가 걸린다: 예전 시험들은 끄고(예전 판 화면으로 게임 규칙을 본다),
  // 새 화면은 끝의 'v1 screens' 시험이 따로 본다
  if (!opts?.newbie) await c.addInitScript(() => { window.__puckNoNewbie = true; }); // 처음 온 사람의 줄인 고르기 창은 따로 시험한다
  if (!opts?.v1) await c.addInitScript(() => { window.__puckNoV1 = true; });
  if (!opts?.back) await c.addInitScript(() => { window.__puckNoBack = true; }); // 창을 닫으면 게임 고르기로 돌아가는 것은 따로 시험한다 (끝의 '고르기 창이 메인')
  if (!opts?.lineBreaks) await c.addInitScript(() => { window.__puckNoLineBreak = true; }); // 글자를 그대로 비교하는 시험들: 줄내림(src/linebreak.js)은 끄고, 줄내림 시험에서만 켠다
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" })); // App Check 사이트 키도 (앱이 같이 읽음 — 빠지면 모듈을 못 읽어 테스트가 시작도 못 한다)
  await c.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
  return c;
};
/** 게임 고르기(능력 카드 넘기기): 그 게임이 든 능력 카드로 넘기고, 가운데 카드의 그 게임 칸 선택자를 돌려준다 */
async function deckTo(page, id) {
  await page.evaluate((m) => {
    const card = document.querySelector(`#mode-list .deck-game[data-mode="${m}"]`)?.closest('.deck-card');
    if (card && !card.classList.contains('cur')) document.querySelector(`#mode-list .deck-pager button[data-i="${[...card.parentElement.querySelectorAll('.deck-card')].indexOf(card)}"]`).click();
  }, id);
  return `#mode-list .deck-card.cur .deck-game[data-mode="${id}"]`;
}

let failed = false;
/** 아래 단추 줄의 더 보기 목록 안 단추(바닥 맞추기, 등록, 랭킹, 내 정보, 설정)를 누른다: 보이면 바로, 아니면 목록을 열고.
 *  플레이 전 설정은 목록 안의 #btn-more-settings (아래 줄의 #btn-settings 는 플레이 중에만 보인다) */
const more = async (page, sel, tap = false) => {
  const press = (s) => (tap ? page.tap(s) : page.click(s));
  if (await page.isVisible(sel)) return press(sel);
  return press(sel === '#btn-settings' ? '#btn-more-settings' : sel); // 2026-12-19: 다섯 단추가 아래 줄에 늘 보인다 (더 보기 없음)
};
/** 결과 창 닫기 (Esc 와 같다): 카메라로 한 판의 결과에는 닫기 대신 '오늘은 그만'이 보인다 (2026-12-24) */
const closeResult = (page) => page.evaluate(() => document.querySelector('[data-close="panel-result"]').click());
/** 결과 창의 '기록 남기기'(공유 카드, 기록판 올리기, 알림, 장면 보내기)를 펼친다. 사람처럼 제목을 눌러서, 이미 열려 있으면 그대로 */
const openKeep = async (page) => { if (!(await page.evaluate(() => document.querySelector('#result-keep')?.open))) await page.click('#result-keep > summary'); };
/** 카메라 시작 직후의 준비 과정(1/3 영역 -> 2/3 퍽·스틱 등록 -> 4/4 움직여 보기 -> 모드 창)을 건너뛰어 대기 화면으로 */
const skipSetup = async (page, touch = false) => {
  await page.waitForSelector('#area-step:not(.hidden)', { timeout: 15000 }); // 긴 전체 실행 끝 무렵엔 카메라 시작이 8초를 넘길 때가 있다
  if (touch) await page.tap('#area-done'); else await page.click('#area-done');
  await page.waitForSelector('#setup-bar:not(.hidden)');
  await page.keyboard.press('Escape');
  // 등록된 퍽이 있으면 스틱 등록, 등록된 스틱이 있으면 4/4 움직여 보기가 이어진다 -> Esc 로 하나씩 건너뛰기
  for (let i = 0; i < 3 && await page.evaluate(() => ['puck', 'stick', 'test'].includes(window.__puckTrainer?.app.setup)); i++) await page.keyboard.press('Escape');
  await page.waitForSelector('#panel-mode:not(.hidden)');
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
};

// 가입 서랍 손잡이 (2026-12-19): 단계 옮기기, 닫혀 있으면 첫 화면의 새 선수 등록으로 열기
const regStep = (pg, n) => pg.evaluate((k) => window.__puckTrainer.authStep(k), n);
const openReg = (pg) => pg.evaluate(() => { if (document.querySelector('#panel-login').classList.contains('hidden')) document.querySelector('#btn-splash-register').click(); else document.querySelector('.auth-tabs .tab[data-tab="register"]').click(); });
// ---- 1) 영상처리/게임 로직 ----
{
  const hctx = await newCtx({});
  const page = await hctx.newPage();
  page.on('pageerror', (e) => { console.error('PAGEERROR', e.message); failed = true; });
  await page.goto(`${base}/test/harness.html`);
  const out = await page.evaluate(() => window.runTests());
  out.logs.forEach((l) => console.log(l));
  if (!out.ok) failed = true;
  await page.evaluate(() => window.renderArcadeDemo());
  await page.locator('#arcade').screenshot({ path: join(ROOT, 'test', 'arcade-demo.png') });
  await page.close();
}

// ---- 1-2) 인식 엔진을 카메라 없이 (Node 만): 읽어 둔 영역 픽셀로 다시 돌리기, 같은 입력에 늘 같은 결과 ----
{
  const { checkVisionCore } = await import('./vision-core.mjs');
  const r = await checkVisionCore();
  r.logs.forEach((l) => console.log(l));
  if (!r.ok) failed = true;
}

// ---- 1-3) 드릴 영상에서 찾은 놓침 (합성 장면): 납작한 퍽 + 검정 블레이드, 테두리의 스케이트 앞코 ----
{
  const { checkVisionDrill } = await import('./vision-drill.mjs');
  const r = await checkVisionDrill();
  r.logs.forEach((l) => console.log(l));
  if (!r.ok) failed = true;
}

// ---- 1-4) 판정 규칙 (Node 만, 따로 돌아가는 시험): 같은 카메라 장을 두 번 세지 않기, 끊긴 자리를 잇지 않기, 한 번에 감점 한 번 ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'judge.mjs')], { encoding: 'utf8' });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-5) 두 번째 눈 (학습망으로 퍽을 한 번 더 찾아 서로 확인, Node 만) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'second-eye.mjs')], { encoding: 'utf8' });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-6) 테이프 감은 스틱 날 찾기 (Node 만) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'blade.mjs')], { encoding: 'utf8' });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7) 다시 올 이유: 터치 수, 지난주보다, 다음에 할 게임, 내 유니폼 (따로 돌아가는 시험, 자기 브라우저를 띄운다) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'comeback.mjs')], { encoding: 'utf8', timeout: 300000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-2) 한 기기에서 아이디를 번갈아: 유니폼, 방, 별, 도장이 사람마다 따로 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'who.mjs')], { encoding: 'utf8', timeout: 300000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-3) 내 방을 계정에 저장: 두 기기의 방 합치기, 보안 규칙, 온라인 저장소 (Node 만, 따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'room-save.mjs')], { encoding: 'utf8', timeout: 60000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-4) 바쁜 휴대폰: 시계 약속이 밀려도 알림이 지워지고 창을 닫으면 고르기로, 손을 뗀 자리는 고르지 않음 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'busy-phone.mjs')], { encoding: 'utf8', timeout: 180000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-5) 퍽이 없는 사람의 길: 퍽 등록에서 카메라를 끄고 손가락 체험으로, 게임 시작과 결과, 카메라로 돌아가기 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'no-puck.mjs')], { encoding: 'utf8', timeout: 240000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-6) 퍽과 스틱 등록이 흔한 집 바닥에서: 세운 휴대폰, 마루, 타일, 두 색 매트, 가까운 카메라 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'reg-floor.mjs')], { encoding: 'utf8', timeout: 400000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-7) 휴대폰으로 처음 켠 사람의 바닥 맞추기: 세우라는 말과 그림, 가려지지 않는 네 점, 손에 든 것 알아채기, 빠져나갈 길 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'stand-phone.mjs')], { encoding: 'utf8', timeout: 400000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-8) 바닥과 색이 비슷하거나 윗면이 빛나는 퍽, 큰 상표가 있는 퍽도 등록한 뒤 따라가는지 (Node 만, 따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'puck-color.mjs')], { encoding: 'utf8', timeout: 120000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-9) 보안 점검(OWASP)에서 정한 약속: 쪽마다 보안 정책, 데이터베이스 규칙, CSV, 배포 도구 (Node 만, 따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'security.mjs')], { encoding: 'utf8', timeout: 120000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-7-10) 홈의 TV 체험: 정지 그림과 단추가 게임보다 먼저, 설명 없이, 13개 게임의 체험 화면 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'home-tv.mjs')], { encoding: 'utf8', timeout: 600000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 1-8) 기기 크기: 창마다 휴대폰부터 큰 모니터까지, 세 언어로 글자 넘침, 화면 밖 단추, 겹침, 휑한 줄, 방의 빈 벽 (따로 돌아가는 시험) ----
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(ROOT, 'test', 'screens.mjs')], { encoding: 'utf8', timeout: 900000 });
  console.log((r.stdout || r.stderr || '').trim());
  if (r.status !== 0) failed = true;
}

// ---- 2) 실제 앱: 로드 -> 카메라 시작(가짜 장치) -> 모드 선택 -> 시작/중지, 콘솔 오류 없음 ----
{
  const context = await newCtx({ viewport: { width: 1180, height: 820 }, permissions: ['camera'], deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  // 접속 코드 화면은 없어짐: 첫 화면에 바로 카메라 시작 버튼
  const noGate = (await page.$('#pin-form')) === null && await page.isVisible('#btn-camera');
  console.log(`${noGate ? 'PASS' : 'FAIL'} no access-code gate: camera button is on the first screen`);
  if (!noGate) failed = true;
  // 2026-12-05 부터 가입 코드는 필요 없다. 대신 만 14세 미만은 보호자 동의 칸을 체크해야 가입된다 (11살 번개손)
  // 가입은 서랍 안 3단계 (1P 계정: 나이, 아이디, 비밀번호 / 2P 선수 / 3P 확인과 보호자 동의). 단계는 시험용 손잡이로 옮긴다
  const fillReg = async (pw = 'puck2026', pw2 = pw, guardian = true) => {
    await regStep(page, 1);
    await page.fill('#auth-age', '11'); await page.fill('#auth-id', 'Bungae11'); await page.fill('#auth-pin', pw); await page.fill('#auth-pin2', pw2);
    await regStep(page, 2);
    await page.fill('#auth-nick', '번개손'); await page.selectOption('#auth-country', 'KR'); await page.fill('#auth-team', '서울 유스'); await page.fill('#auth-number', '87');
    await page.click('#auth-stick [data-stick="L"]');
    await regStep(page, 3);
    if (guardian) await page.check('#auth-guardian'); else await page.uncheck('#auth-guardian');
  };
  // 첫 화면: 가입 칸은 없고 로그인, 새 선수 등록 단추. 새 선수 등록은 서랍을 1P 계정부터 연다. 다음 단계는 그 단계 칸만 검사한다
  const doors = await page.evaluate(() => ({ form: !!document.querySelector('#auth-form').offsetParent, login: !!document.querySelector('#btn-splash-login').offsetParent, reg: !!document.querySelector('#btn-splash-register').offsetParent }));
  await page.click('#btn-splash-register');
  await page.waitForSelector('#panel-login:not(.hidden)');
  const step1 = await page.evaluate(() => ({ step: document.querySelector('#auth-form').dataset.step, vis: ['#auth-age', '#auth-id', '#auth-pin', '#auth-pin2', '#auth-nick', '#auth-guardian', '#auth-submit', '#auth-next'].filter((q) => document.querySelector(q).offsetParent).join(',') }));
  await page.click('#auth-next');
  const emptyErr = (await page.textContent('#auth-error')).trim();
  await page.fill('#auth-age', '11'); await page.fill('#auth-id', 'stepkid01'); await page.fill('#auth-pin', 'step2026'); await page.fill('#auth-pin2', 'step2026');
  await page.click('#auth-next');
  const step2 = await page.evaluate(() => document.querySelector('#auth-form').dataset.step);
  await page.click('#auth-prev');
  const back = await page.evaluate(() => document.querySelector('#auth-form').dataset.step);
  const stepsOk = !doors.form && doors.login && doors.reg && step1.step === '1' && step1.vis === '#auth-age,#auth-id,#auth-pin,#auth-pin2,#auth-next' && emptyErr === '나이는 3~99 사이 숫자' && step2 === '2' && back === '1';
  console.log(`${stepsOk ? 'PASS' : 'FAIL'} first screen has log in and new player buttons; sign-up opens in a drawer in 3 steps, next checks only that step (${JSON.stringify({ doors, step1, emptyErr, step2, back })})`);
  if (!stepsOk) failed = true;
  await fillReg('puck2026', 'puck2026', false);
  const guardianShown = await page.isVisible('#auth-guardian');
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#auth-error:not(.hidden)');
  const noGuardianErr = (await page.textContent('#auth-error')).trim();
  const guardianOk = guardianShown && noGuardianErr.includes('보호자') && await page.isHidden('#auth-logged');
  console.log(`${guardianOk ? 'PASS' : 'FAIL'} an under-14 sign-up without guardian consent is refused (no sign-up code needed) (${noGuardianErr})`);
  if (!guardianOk) failed = true;
  // 초대 링크(?c=코드): 마감된 코드는 안내만, 베타 링크는 회원가입 칸을 열고 코드를 채움. 주소의 ?c= 는 지움
  await page.evaluate(() => { const a = window.__puckTrainer.account; a._putCode('OLDCODE1', { type: 'one', expiresAt: Date.now() - 1000 }); a._putCode('BETA2026', { type: 'beta', maxUses: 0, expiresAt: Date.now() + 7 * 864e5 }); });
  const inviteState = () => page.evaluate(() => ({ bad: document.querySelector('#invite-card').classList.contains('bad'), title: document.querySelector('#invite-title').textContent, sub: document.querySelector('#invite-sub').textContent,
    code: document.querySelector('#auth-code').value, codeShown: !!document.querySelector('#auth-code').offsetParent, search: location.search, reg: document.querySelector('.auth-tabs .tab[data-tab="register"]').classList.contains('active') }));
  await page.goto(`${base}/play/index.html?c=oldc-ode1`);
  await page.waitForSelector('#invite-card:not(.hidden)');
  const expired = await inviteState();
  console.log(`${expired.bad && expired.title === '마감된 링크예요' && !expired.reg && expired.search === '' ? 'PASS' : 'FAIL'} expired invite link shows a notice, no sign-up (${JSON.stringify(expired)})`);
  if (!(expired.bad && expired.title === '마감된 링크예요')) failed = true;
  await page.goto(`${base}/play/index.html?c=beta-2026`);
  await page.waitForSelector('#invite-card:not(.hidden)');
  const inv = await inviteState();
  const invOk = !inv.bad && inv.title === '오픈베타 초대 링크예요' && /까지 가입하면 바로 정회원$/.test(inv.sub) && inv.code === 'BETA-2026' && inv.codeShown && inv.reg && inv.search === '';
  console.log(`${invOk ? 'PASS' : 'FAIL'} open beta invite link opens sign-up with the code filled in (${JSON.stringify(inv)})`);
  if (!invOk) failed = true;
  // 회원가입 (아이디 + 비밀번호 + 확인 + 별명 + 국가/팀/나이 + 가입 코드). 숫자만 쓴 비밀번호, 확인이 다른 비밀번호는 막힘
  const regErr = async () => { await page.evaluate(() => document.querySelector('#auth-form').requestSubmit()); await page.waitForTimeout(150); return { err: (await page.textContent('#auth-error')).trim(), out: await page.isHidden('#auth-logged') }; };
  await fillReg('12345678');
  const weak = await regErr();
  await fillReg('puck2026', 'puck2027');
  const differ = await regErr();
  await fillReg('bungae11x9');
  const hasId = await regErr();
  const shownLogin = await page.evaluate(() => ({ step: document.querySelector('#auth-form').dataset.step, pin2: !!document.querySelector('#auth-pin2').offsetParent }));
  const pinErr = weak.out && weak.err === '비밀번호에 영문과 숫자를 함께 넣으세요' && differ.out && differ.err === '비밀번호가 서로 다릅니다'
    && hasId.out && hasId.err === '비밀번호에 아이디나 별명을 넣지 마세요' && shownLogin.step === '1' && shownLogin.pin2; // 막힌 칸이 있는 1P 로 돌아감
  console.log(`${pinErr ? 'PASS' : 'FAIL'} sign-up refuses a digits-only password, a mismatched confirmation and a password containing the ID (${JSON.stringify({ weak, differ, hasId, shownLogin })})`);
  if (!pinErr) failed = true;
  await fillReg();
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#auth-logged:not(.hidden)');
  const who = await page.textContent('#auth-who');
  const afterJoin = await page.evaluate(() => ({ card: document.querySelector('#invite-card').classList.contains('hidden'), kept: localStorage.getItem('puck-trainer.invite.v1') }));
  const joinOk = pinErr && who.includes('번개손') && who.includes('U12') && who.includes('#87') && who.includes('베타 멤버 No.0001') && afterJoin.card && afterJoin.kept === null;
  console.log(`${joinOk ? 'PASS' : 'FAIL'} register with ID + password + nickname + jersey number + beta code -> beta member No.0001 (${who.trim()})`);
  if (!joinOk) failed = true;
  await page.click('#btn-camera');
  await page.waitForFunction(() => document.querySelector('#splash').classList.contains('hidden'), null, { timeout: 10000 });
  // 시작 준비: 1/3 영역(완료) -> 2/3 퍽 등록(등록된 퍽이 없으면 Esc로 건너뛰면 바로 모드 창) -> 모드 창이 열림(닫기)
  // 준비 중에는 HUD·아래 버튼·인식 칩을 숨기고, 영역 막대에는 초기화·완료만
  await page.waitForSelector('#area-step:not(.hidden)', { timeout: 5000 });
  const setupUi = await page.evaluate(() => ({ cls: document.querySelector('#app').classList.contains('setting-up'), hud: getComputedStyle(document.querySelector('#hud')).display,
    ctl: getComputedStyle(document.querySelector('#controls')).display, btns: [...document.querySelectorAll('#area-bar button')].filter((b) => b.offsetParent !== null).map((b) => b.id).join(','),
    quad: JSON.stringify(window.__puckTrainer.settings.manualQuad), mode: window.__puckTrainer.settings.floorMode }));
  await page.click('#area-done');
  await page.waitForSelector('#setup-bar:not(.hidden)');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#panel-mode:not(.hidden)');
  const setupOk = await page.evaluate(() => window.__puckTrainer.app.setup === null && document.querySelector('#setup-bar').classList.contains('hidden') && !document.querySelector('#app').classList.contains('setting-up'))
    && setupUi.cls && setupUi.hud === 'none' && setupUi.ctl === 'none' && setupUi.btns === 'area-remote,area-nocam,area-done' && setupUi.mode === 'manual' && setupUi.quad === JSON.stringify([[0.25, 0.3], [0.75, 0.3], [0.85, 0.8], [0.15, 0.8]]);
  console.log(`${setupOk ? 'PASS' : 'FAIL'} start setup: area (phone camera, try without a camera, done; starting frame, HUD hidden) -> puck registration -> mode window (${JSON.stringify(setupUi)})`);
  if (!setupOk) failed = true;
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  await page.waitForTimeout(2300);
  // 대기 중에는 항상 가운데 원이 켜져 있고(물체 학습 + 핸즈프리 시작), 탭해도 꺼지지 않음
  const idleOn = await page.evaluate(() => { const c = window.__puckTrainer.app.calib; return c.active && !c.manual && c.target === 'puck'; });
  await page.mouse.click(300, 300);
  await page.waitForTimeout(100);
  const stillOn = await page.evaluate(() => window.__puckTrainer.app.calib.active);
  console.log(`${idleOn && stillOn ? 'PASS' : 'FAIL'} idle circle active while waiting (learn object / hands-free start)`);
  if (!(idleOn && stillOn)) failed = true;
  // 보정 패널의 '원 안에 3초(자동)' 버튼은 수동 모드로 전환되고 탭으로 취소됨
  await more(page, '#btn-calib'); await page.click('[data-autocalib="stick"]');
  const manualOn = await page.evaluate(() => { const c = window.__puckTrainer.app.calib; return c.active && c.manual && c.target === 'stick'; });
  await page.mouse.click(300, 300); await page.waitForTimeout(100);
  const manualOff = await page.evaluate(() => !window.__puckTrainer.app.calib.manual);
  console.log(`${manualOn && manualOff ? 'PASS' : 'FAIL'} manual auto-calibration for stick, tap cancels`);
  if (!(manualOn && manualOff)) failed = true;
  const fps = await page.textContent('#chip-fps');
  const fpsNum = parseInt(fps, 10);
  console.log(`${fpsNum > 0 ? 'PASS' : 'FAIL'} app processing frames (${fps.trim()})`);
  if (!(fpsNum > 0)) failed = true;
  // 화면 칩: 초당 인식 프레임 + 프레임당 인식 시간. 카메라에는 60fps 를 바란다 (가짜 카메라는 되는 만큼)
  const cam = await page.evaluate(() => { const t = document.querySelector('#video').srcObject?.getVideoTracks()[0]; const c = t?.getConstraints().frameRate; return { want: typeof c === 'number' ? c : c?.ideal, got: t?.getSettings().frameRate }; });
  const chipOk = /^\d+ fps, \d+(\.\d)?ms$/.test(fps.trim()) && cam.want === 60 && cam.got > 0;
  console.log(`${chipOk ? 'PASS' : 'FAIL'} fps chip shows processing time, camera asked for 60fps (${fps.trim()}, ${JSON.stringify(cam)})`);
  if (!chipOk) failed = true;
  await page.click('#btn-mode');
  // 게임 시간 3분 선택 -> 타이머 3:00, 다시 1분
  // 시간, 난이도, 투명 모드, 2인 대결은 접어 두고 지금 값만 한 줄로 (2026-12-23 운영자 결정). 누르면 펴지고, 완료와 Esc 와 바깥 누르기로 접힌다
  const vis = () => page.evaluate(() => ['#time-seg', '#level-seg', '#invisible-toggle', '#versus-toggle'].map((s) => !!document.querySelector(s).offsetParent));
  const fold0 = await vis(), now0 = (await page.innerText('#opt-now')).replace(/\s+/g, ' ').trim();
  await page.click('#btn-opt'); const fold1 = await vis();
  await page.click('#opt-done'); const fold2 = await vis();
  await page.click('#btn-opt'); await page.keyboard.press('Escape'); const fold3 = await vis(), still = await page.isVisible('#panel-mode');
  await page.click('#btn-opt'); await page.click('#panel-mode h2'); const fold4 = await vis();
  const foldOk = [fold0, fold2, fold3, fold4].every((f) => !f.some(Boolean)) && fold1.every(Boolean) && still && /^시간 1분 난이도 (쉬움|보통|어려움)$/.test(now0);
  console.log(`${foldOk ? 'PASS' : 'FAIL'} game picker: time, level, invisible mode and 2-player fold into one line that shows the current choice, open with one tap, and fold with Done, Esc or a tap outside (${JSON.stringify({ now0, fold0, fold1, fold2, fold3, fold4 })})`);
  if (!foldOk) failed = true;
  await page.click('#btn-opt');
  await page.click('#time-seg button[data-min="3"]');
  const t3 = (await page.textContent('#hud-timer')).trim();
  await page.click('#time-seg button[data-min="1"]');
  const t1 = (await page.textContent('#hud-timer')).trim();
  console.log(`${t3 === '3:00' && t1 === '1:00' ? 'PASS' : 'FAIL'} play time selector 1/3/5 min (${t3} -> ${t1})`);
  if (!(t3 === '3:00' && t1 === '1:00')) failed = true;
  await page.click('#opt-done');
  await page.click(await deckTo(page, 'figure8'));
  await page.waitForFunction(() => document.querySelector('#panel-mode').classList.contains('hidden'));
  const modeText = await page.textContent('#hud-mode');
  console.log(`${modeText.includes('8자 드리블') ? 'PASS' : 'FAIL'} mode switch (${modeText.trim()})`);
  if (!modeText.includes('8자 드리블')) failed = true;
  // 게임 영역은 네 모서리로 맞춘 바닥 하나뿐: 가짜 카메라에서도 바로 시작 가능해야 함
  await page.waitForTimeout(300);
  await page.click('#btn-start');
  await page.waitForTimeout(600);
  const running = await page.textContent('#btn-start');
  console.log(`${running.trim() === '일시 정지' ? 'PASS' : 'FAIL'} game starts in manual floor mode`);
  if (running.trim() !== '일시 정지') failed = true;
  await page.evaluate(() => window.__puckTrainer.game.stop('manual')); // 그만두기 (중지 단추는 2026-12-19 부터 일시 정지 창을 연다)
  await page.waitForSelector('#panel-result:not(.hidden)');
  console.log('PASS result panel shown after stop');
  // 보정 흐름: 퍽 터치 지정
  await page.click('#btn-result-again'); // 다시 시작
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__puckTrainer.game.stop('manual')); // 그만두기 (중지 단추는 2026-12-19 부터 일시 정지 창을 연다) // 중지
  await closeResult(page);
  // 8자 드리블처럼 배경이 흰 화면(투명도 0 고정)인 게임이어도, 지정하는 동안은 흰 칠 없이 카메라 영상이 보여야 퍽을 누를 수 있다
  const overlayAlpha = () => page.evaluate(() => { const c = document.querySelector('#overlay'); return c.getContext('2d').getImageData(Math.round(c.width * 0.31), Math.round(c.height * 0.57), 1, 1).data[3]; });
  await page.evaluate(() => { window.__puckTrainer.settings.autoStart = false; }); // 대기 원 없이 게임 화면 그대로
  await page.waitForTimeout(150);
  const whiteBefore = await overlayAlpha();
  await more(page, '#btn-calib');
  await page.click('[data-calib="puck"]');
  const hintVisible = await page.isVisible('#tap-hint');
  await page.waitForTimeout(150);
  const whileAlpha = await overlayAlpha();
  await page.mouse.click(600, 400);
  await page.waitForTimeout(200);
  const hintHidden = !(await page.isVisible('#tap-hint'));
  await page.evaluate(() => { window.__puckTrainer.settings.autoStart = true; });
  console.log(`${hintVisible && hintHidden ? 'PASS' : 'FAIL'} calibration tap flow`);
  if (!(hintVisible && hintHidden)) failed = true;
  const pickClear = whiteBefore > 200 && whileAlpha < 40;
  console.log(`${pickClear ? 'PASS' : 'FAIL'} tap-to-pick shows the camera, not the white game screen (overlay alpha ${whiteBefore} -> ${whileAlpha})`);
  if (!pickClear) failed = true;
  // 능력 카드 넘기기 (2026-12-14 운영자가 예시안 B로 정함, 2026-12-19 시야를 빼서 5장): 능력 5장, 가운데 카드에 그 능력 게임(훈련 그림)과 코스 시작.
  // 화살표로 양쪽 끝에서 돌아 넘어가고, 보기 전환 단추, 커뮤니티 칸, 자유 연습은 없다
  await page.click('#btn-mode');
  await page.click('#mode-list .deck-pager button[data-i="0"]');
  const deckInfo = () => page.evaluate(() => { const L = document.querySelector('#mode-list'), cur = L.querySelector('.deck-card.cur'); return { cards: L.querySelectorAll('.deck-card').length, cur: cur?.dataset.ability, games: [...cur.querySelectorAll('.deck-game')].map((g) => g.dataset.mode).join(','), art: cur.querySelectorAll('.deck-game svg.drill').length, go: !!cur.querySelector('.course-go'), all: [...L.querySelectorAll('.deck-game')].map((g) => g.dataset.mode).join(','), toggle: !!document.querySelector('#pick-view'), extra: L.querySelectorAll('.mode-community').length + [...L.querySelectorAll('.deck-game')].filter((k) => /자유 연습/.test(k.textContent)).length, center: !!L.querySelector('.mode-wait.mode-center'), onePage: (() => { const mc = document.querySelector('#panel-mode .modal-card'); return mc.scrollHeight <= mc.clientHeight + 1; })() }; });
  const d0 = await deckInfo();
  await page.click('#mode-list .deck-arrow.next'); const d1 = await deckInfo();
  await page.click('#mode-list .deck-arrow.prev'); await page.click('#mode-list .deck-arrow.prev'); const d5 = await deckInfo();
  const deckOk = d0.cards === 5 && d0.cur === 'speed' && d0.games === 'quick,shuttle' && d0.art === 2 && d0.go && d0.all === 'quick,shuttle,reaction,signal,choice,figure8,figure8v,shape,widths,n2w,wide,arcade,collect' && !d0.toggle && d0.extra === 0 && !d0.center && d0.onePage && d1.cur === 'react' && d5.cur === 'sense' && d5.games === 'arcade,collect';
  console.log(`${deckOk ? 'PASS' : 'FAIL'} ability deck: five ability cards, the middle card shows its 2 to 3 games with drill pictures and Start course, arrows wrap both ways, no view toggle, community or free practice, fits without scrolling (${JSON.stringify({ d0, d1: d1.cur, d5: d5.cur })})`);
  if (!deckOk) failed = true;
  // 코스 시작: 그 능력 코스의 첫 게임이 골라진다 (센스 = 아케이드부터)
  const prevMode = await page.evaluate(() => window.__puckTrainer.game.mode.id);
  await page.click('#mode-list .deck-card.cur .course-go');
  const crs = await page.evaluate(() => ({ closed: document.querySelector('#panel-mode').classList.contains('hidden'), course: window.__puckTrainer.app.course?.def.id, mode: window.__puckTrainer.game.mode.id }));
  const crsOk = crs.closed && crs.course === 'sense' && crs.mode === 'arcade';
  console.log(`${crsOk ? 'PASS' : 'FAIL'} ability deck: Start course closes the picker and selects the first game of that course (${JSON.stringify(crs)})`);
  if (!crsOk) failed = true;
  await page.evaluate(() => { window.__puckTrainer.app.course = null; });
  // 코스 길이를 고른 시간으로 되돌리고 원래 고른 게임으로 (뒤 시험이 그 게임을 쓴다)
  await page.click('#btn-mode');
  if (await page.$('#mode-list .deck-game[data-mode="' + prevMode + '"]')) { await page.click(await deckTo(page, prevMode)); await page.click('#btn-mode'); }
  await page.click('#mode-list .deck-pager button[data-i="0"]');
  // 게임 고르기 창: 제목 줄에는 커뮤니티와 '게임 화면으로', 시간과 난이도는 카드 아래 줄. 아래 단추 줄 (2026-12-19): 게임 고르기, 시작, 그리고 다섯 단추가 그림과 이름으로 늘 보인다 (더 보기 없음)
  const modeHead = await page.evaluate(() => ({ head: [...document.querySelectorAll('#panel-mode header .btn')].filter((b) => getComputedStyle(b).display !== 'none').map((b) => b.textContent.trim()).join(','), foot: !!document.querySelector('#mode-list + .mode-foot #btn-opt') && !!document.querySelector('.mode-foot #time-seg') && !!document.querySelector('.mode-foot #level-seg') }));
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  const menu0 = await page.evaluate(() => ({ ctl: [...document.querySelectorAll('#controls .btn')].filter((b) => b.offsetParent).map((b) => b.id).join(','),
    items: [...document.querySelectorAll('#more-menu .btn')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()).join(','),
    icons: [...document.querySelectorAll('#more-menu .btn .ic')].filter((x) => x.closest('.btn').offsetParent).length })); // '카메라로 하기'는 체험 중에만
  await page.click('#btn-more-settings');
  const menu2 = { settings: await page.isVisible('#panel-settings') };
  await page.click('[data-close="panel-settings"]');
  const modeSetOk = /^커뮤니티,설정,내 방 \d+\/15/.test(modeHead.head) && modeHead.foot && menu0.ctl === 'btn-mode,btn-start,btn-floor-lock,btn-calib,btn-rank,btn-me,btn-more-settings,btn-fullscreen'
    && menu0.items === '바닥 맞추기,퍽과 스틱 등록,랭킹,내 정보,설정,전체 화면' && menu0.icons === 6 && menu2.settings;
  console.log(`${modeSetOk ? 'PASS' : 'FAIL'} game list has Community, Settings and My room in its title row, time and level under the cards; the bottom bar shows Pick a game, Start and five labelled icon buttons, no More menu (${JSON.stringify({ modeHead, menu0, menu2 })})`);
  if (!modeSetOk) failed = true;
  await page.click('#btn-mode');
  // 자유 연습 (게임 고르기에는 상자가 없다, 2026-12-14. 커뮤니티 코스 도전 등에서 들어온다) -> 코스 편집: 번호 3, 1을 끌어다 놓기 -> 저장, 번호 순서 정렬
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden')); await page.evaluate(() => window.__puckTrainer.game.setMode('free'));
  await page.waitForSelector('#course:not(.hidden)');
  const fieldBox = await (await page.$('#course-field')).boundingBox();
  const dragPt = async (n, fx, fy) => { const b = await (await page.$(`.course-pt[data-n="${n}"]`)).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(fieldBox.x + fieldBox.width * fx, fieldBox.y + fieldBox.height * fy, { steps: 6 }); await page.mouse.up(); };
  await dragPt(3, 0.75, 0.6); await dragPt(1, 0.25, 0.6);
  const course = await page.evaluate(() => ({ saved: JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).course, game: window.__puckTrainer.game.course.points.map((p) => p.n), inField: document.querySelectorAll('#course-field > .course-pt').length, inTray: document.querySelectorAll('#course-slots > .course-pt').length }));
  const courseOk = course.saved.length === 2 && course.game.join(',') === '1,3' && course.inField === 2 && course.inTray === 8 && Math.abs(course.saved.find((p) => p.n === 3).x - 0.75) < 0.03;
  console.log(`${courseOk ? 'PASS' : 'FAIL'} course builder: drag numbers onto the field (${JSON.stringify(course.game)}, field ${course.inField}, tray ${course.inTray})`);
  if (!courseOk) failed = true;
  // 자유 연습은 퍽 피하기처럼 흰 평면 판: 배경 투명도는 0 고정(잠김), 퍽 투명도만 조절
  const freeVis = await page.evaluate(() => { document.querySelector('#btn-settings').click(); const r = { bgLocked: document.querySelector('#set-bgTransparency').disabled, puckLocked: document.querySelector('#set-puckTransparency').disabled, wash: window.__puckTrainer.game.arcade.wash }; document.querySelector('[data-close="panel-settings"]').click(); return r; });
  const freeVisOk = freeVis.bgLocked && !freeVis.puckLocked && freeVis.wash === 1;
  console.log(`${freeVisOk ? 'PASS' : 'FAIL'} free practice is a white flat board: background locked at 0, puck transparency adjustable ${JSON.stringify(freeVis)}`);
  if (!freeVisOk) failed = true;
  // 트레이로 되돌리면 삭제
  await dragPt(3, 0.5, 0.02);
  const afterRemove = await page.evaluate(() => window.__puckTrainer.game.course.points.map((p) => p.n).join(','));
  await dragPt(3, 0.75, 0.6);
  console.log(`${afterRemove === '1' ? 'PASS' : 'FAIL'} course builder: dropping on the tray removes the point`);
  if (afterRemove !== '1') failed = true;
  // 목표 사이클 수: − / + 로 10~100 (10 단위), 범위를 넘지 않고 저장됨
  const cyc = async () => page.evaluate(() => ({ out: document.querySelector('#cycles-out').value, game: window.__puckTrainer.game.course.cycles, saved: JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).courseCycles, decOff: document.querySelector('#cycles-dec').disabled, incOff: document.querySelector('#cycles-inc').disabled }));
  const c0 = await cyc();
  await page.click('#cycles-inc'); await page.click('#cycles-inc');
  const c1 = await cyc();
  for (let i = 0; i < 12; i++) await page.evaluate(() => document.querySelector('#cycles-inc').click());
  const c2 = await cyc();
  for (let i = 0; i < 12; i++) await page.evaluate(() => document.querySelector('#cycles-dec').click());
  const c3 = await cyc();
  const hudIdle = (await page.textContent('#hud-score')).trim();
  const cycOk = c0.out === '10' && c0.decOff && c1.out === '30' && c1.game === 30 && c1.saved === 30 && c2.out === '100' && c2.incOff && c3.out === '10' && c3.game === 10 && hudIdle === '0/10';
  console.log(`${cycOk ? 'PASS' : 'FAIL'} course cycles stepper 10..100 (${c0.out} -> ${c1.out} -> ${c2.out} -> ${c3.out}, hud ${hudIdle})`);
  if (!cycOk) failed = true;
  // 플레이: 1번 -> 3번 순서로 퍽을 옮기면 포인트 통과 + 한 바퀴
  const toUV = (p) => page.evaluate(([x, y]) => { const g = window.__puckTrainer.game; const t = window.__puckTrainer.tracker; const v = g.plane.flip ? 1 - y : y; const orig = Object.getPrototypeOf(t).update; t.update = function (m, now) { return orig.call(this, { u: x, v }, now); }; }, p);
  await page.evaluate(() => { window.__puckTrainer.settings.autoStart = false; });
  await toUV([0.5, 0.9]);
  await page.click('#btn-start'); await page.waitForTimeout(300);
  const saved2 = await page.evaluate(() => JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).course);
  const p1 = saved2.find((p) => p.n === 1), p3 = saved2.find((p) => p.n === 3);
  // 닿을 때까지 기다린다: 0.5초만 기다리면 컴퓨터가 바빠 가짜 카메라 화면이 늦게 올 때 떨어졌다 (2026-12-28)
  const reach = (n) => page.waitForFunction((n) => window.__puckTrainer.game.stats.reached >= n, n, { timeout: 8000 }).catch(() => {});
  await toUV([p1.x, p1.y]); await reach(1); await page.waitForTimeout(200);
  const nextIs3 = await page.evaluate(() => document.querySelector('.course-pt.next')?.dataset.n);
  await toUV([p3.x, p3.y]); await reach(2); await page.waitForTimeout(200);
  const lap = await page.evaluate(() => ({ reached: window.__puckTrainer.game.stats.reached, laps: window.__puckTrainer.game.stats.laps }));
  console.log(`${nextIs3 === '3' && lap.reached === 2 && lap.laps === 1 ? 'PASS' : 'FAIL'} course play: points in order and lap (next=${nextIs3}, ${JSON.stringify(lap)})`);
  if (!(nextIs3 === '3' && lap.reached === 2 && lap.laps === 1)) failed = true;
  await page.waitForTimeout(250);
  const hudPlay = { score: (await page.textContent('#hud-score')).trim(), info: (await page.textContent('#hud-lives')).trim(), label: (await page.textContent('.hud-right .hud-label')).trim() };
  const hudOk = hudPlay.score === '1/10' && /평균 \d+\.\ds, 최고 \d+\.\ds/.test(hudPlay.info) && hudPlay.label === '사이클';
  console.log(`${hudOk ? 'PASS' : 'FAIL'} course HUD shows cycle progress, average and fastest (${JSON.stringify(hudPlay)})`);
  if (!hudOk) failed = true;
  await page.screenshot({ path: join(ROOT, 'test', 'screenshot-course.png') });
  await page.evaluate(() => window.__puckTrainer.game.stop('manual')); // 그만두기 (중지 단추는 2026-12-19 부터 일시 정지 창을 연다)
  await page.waitForSelector('#panel-result:not(.hidden)');
  const resCourse = await page.textContent('#result-body');
  const resOk = resCourse.includes('완료 사이클') && resCourse.includes('1 / 10') && resCourse.includes('평균 사이클') && resCourse.includes('가장 빠른 사이클');
  console.log(`${resOk ? 'PASS' : 'FAIL'} course result shows cycles done, average and fastest cycle`);
  if (!resOk) failed = true;
  await page.evaluate(() => { delete window.__puckTrainer.tracker.update; window.__puckTrainer.settings.autoStart = true; });
  await closeResult(page);
  // 다시 아케이드로
  await page.click('#btn-mode'); await page.click(await deckTo(page, 'arcade'));

  // 영역 편집: 버튼 -> 사다리꼴 핸들 4개 + 맨 위 한 줄 막대(초기화·완료만), HUD·아래 버튼은 숨김. 완료 -> 저장
  // 화면 끝에 붙은 틀(예전 '화면 전체')도 그대로 두고, 손잡이만 화면 안에 보이게 한다
  await page.evaluate(() => { window.__puckTrainer.settings.manualQuad = [[0, 0], [1, 0], [1, 1], [0, 1]]; });
  await more(page, '#btn-floor-lock');
  await page.waitForSelector('#area-bar:not(.hidden)');
  const startQuad = await page.evaluate(() => JSON.stringify(window.__puckTrainer.settings.manualQuad));
  const inView = await page.$$eval('#floor-handles .handle', (hs) => { const v = document.querySelector('#view').getBoundingClientRect(); return hs.every((h) => { const r = h.getBoundingClientRect(); return r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom; }); });
  const areaUi = await page.evaluate(() => ({ btns: [...document.querySelectorAll('#area-bar button')].filter((b) => b.offsetParent !== null).map((b) => b.id).join(','), hud: getComputedStyle(document.querySelector('#hud')).display, ctl: getComputedStyle(document.querySelector('#controls')).display }));
  const edgeKept = startQuad === JSON.stringify([[0, 0], [1, 0], [1, 1], [0, 1]]) && areaUi.btns === 'area-reset,area-done' && areaUi.hud === 'none' && areaUi.ctl === 'none';
  console.log(`${edgeKept && inView ? 'PASS' : 'FAIL'} area edit keeps a frame at the screen edge, handles fully on screen, only reset + done, HUD hidden (${startQuad} ${JSON.stringify(areaUi)})`);
  if (!(edgeKept && inView)) failed = true;
  const handlesVisible = await page.$$eval('#floor-handles .handle', (hs) => hs.filter((h) => h.offsetParent !== null).length);
  const h0 = await page.$('#floor-handles .handle[data-i="0"]');
  const hb = await h0.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + 60, hb.y + 40, { steps: 5 }); await page.mouse.up();
  await page.click('#area-done');
  const savedQuad = await page.evaluate(() => JSON.parse(localStorage.getItem('puck-trainer.settings.v1')));
  const areaOk = handlesVisible === 4 && savedQuad.floorMode === 'manual' && Array.isArray(savedQuad.manualQuad) && savedQuad.manualQuad[0][0] > 0.05;
  console.log(`${areaOk ? 'PASS' : 'FAIL'} area edit mode (4 handles, drag, saved as manual trapezoid ${JSON.stringify(savedQuad.manualQuad?.[0])})`);
  if (!areaOk) failed = true;
  const handlesHidden = await page.$$eval('#floor-handles .handle', (hs) => hs.every((h) => h.offsetParent === null));
  console.log(`${handlesHidden ? 'PASS' : 'FAIL'} handles hidden after done`);
  if (!handlesHidden) failed = true;
  // 다시 열면 맞춰 둔 틀을 그대로 쓰고, '초기화'는 처음 틀(가운데 아래 사다리꼴)로 되돌린다
  await more(page, '#btn-floor-lock');
  await page.waitForSelector('#area-bar:not(.hidden)');
  const kept = await page.evaluate(() => window.__puckTrainer.settings.manualQuad[0][0]);
  await page.click('#area-reset');
  const reset = await page.evaluate(() => JSON.stringify(window.__puckTrainer.settings.manualQuad));
  await page.click('#area-done');
  const keptOk = Math.abs(kept - savedQuad.manualQuad[0][0]) < 1e-6 && reset === JSON.stringify([[0.25, 0.3], [0.75, 0.3], [0.85, 0.8], [0.15, 0.8]]);
  console.log(`${keptOk ? 'PASS' : 'FAIL'} area edit keeps the fitted frame; reset returns to the starting frame (${kept.toFixed(3)})`);
  if (!keptOk) failed = true;

  // 배경 투명도 슬라이더: 아케이드는 배경 0 고정(흰 화면) — 슬라이더가 잠기고 이유가 보이며, 설정값이 있어도 배경은 불투명 그대로.
  // 배경을 조절하는 게임(퀵 핸즈: 배경만 조절)에서는 불투명도에 바로 반영되고 저장됨
  const setTp = (id, v) => page.evaluate(([id, v]) => { const el = document.querySelector('#set-' + id); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
  const bgState = () => page.evaluate(() => { const el = document.querySelector('#set-bgTransparency'), n = document.querySelector('#visual-note'); return { mode: window.__puckTrainer.game.mode.id, disabled: el.disabled, locked: el.closest('label').classList.contains('locked'), note: n.classList.contains('hidden') ? '' : n.textContent }; });
  const modeBeforeBg = await page.evaluate(() => window.__puckTrainer.game.mode.id);
  await more(page, '#btn-settings');
  const bgArc = await bgState();
  await page.click('[data-close="panel-settings"]');
  await page.evaluate(() => window.__puckTrainer.game.setMode('quick'));
  await more(page, '#btn-settings');
  const bgRx = await bgState();
  await setTp('bgTransparency', 60);
  const wash = await page.evaluate(() => ({ a: window.__puckTrainer.game.arcade.wash, saved: JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).bgTransparency, out: document.querySelector('#out-bgTransparency').value }));
  await setTp('bgTransparency', 10);
  await page.click('[data-close="panel-settings"]');
  await page.evaluate((m) => window.__puckTrainer.game.setMode(m), modeBeforeBg);
  await page.waitForTimeout(200); // 매 프레임 applyWash: 아케이드로 돌아오면 배경 투명도 10 이 저장돼 있어도 흰 화면
  const washArc = await page.evaluate(() => window.__puckTrainer.game.arcade.wash);
  const washOk = bgArc.mode === 'arcade' && bgArc.disabled && bgArc.locked && bgArc.note !== '' && !bgRx.disabled && !bgRx.locked && bgRx.note.includes('배경 투명도만 조절')
    && Math.abs(wash.a - 0.4) < 1e-9 && wash.saved === 60 && wash.out === '60' && washArc === 1;
  console.log(`${washOk ? 'PASS' : 'FAIL'} background transparency slider (quick hands 60% -> wash ${wash.a}; arcade locked at 0 -> wash ${washArc}) ${JSON.stringify({ bgArc, bgRx })}`);
  if (!washOk) failed = true;

  // 내 퍽 투명도 슬라이더 (1 단위, 0~100, 0 = 또렷이) -> 아케이드·평면 렌더러에 반영되고 저장됨
  await more(page, '#btn-settings');
  const sliderAttr = await page.evaluate(() => { const el = document.querySelector('#set-puckTransparency'); return { min: el.min, max: el.max, step: el.step, value: el.value }; });
  await page.evaluate(() => { const el = document.querySelector('#set-puckTransparency'); el.value = '73'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const po = await page.evaluate(() => ({ a: window.__puckTrainer.game.arcade.puckAlpha, saved: JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).puckTransparency, out: document.querySelector('#out-puckTransparency').value }));
  await page.evaluate(() => { const el = document.querySelector('#set-puckTransparency'); el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  // 투명도 미리보기: 설정 창이 열려 게임이 멈춘 동안에도 카메라 영상이 흐르고, 배경 투명도 슬라이더대로 바로 바뀐다
  // (아케이드는 배경 0 고정이라, 배경을 조절하는 퀵 핸즈에서 본다)
  await page.click('[data-close="panel-settings"]');
  await page.evaluate(() => window.__puckTrainer.game.setMode('quick'));
  await more(page, '#btn-settings');
  const tpSample = () => page.evaluate(() => { const c = document.querySelector('#set-preview'); const d = c.getContext('2d').getImageData(Math.round(c.width * 0.08), Math.round(c.height * 0.1), 1, 1).data; return { w: c.width, h: c.height, rgb: [d[0], d[1], d[2]], t: window.__puckTrainer.app.lastVideoTime, paused: window.__puckTrainer.app.paused }; });
  const bgWas = await page.evaluate(() => document.querySelector('#set-bgTransparency').value);
  await setTp('bgTransparency', 0); await page.waitForTimeout(150); const tp0 = await tpSample();
  await setTp('bgTransparency', 100); await page.waitForTimeout(500); const tp100 = await tpSample();
  await setTp('bgTransparency', bgWas);
  const paper = [0xff, 0xff, 0xff];
  const tpOk = tp0.w > 100 && tp0.h > 50 && tp0.rgb.every((c, i) => Math.abs(c - paper[i]) <= 3) && tp100.rgb.some((c, i) => Math.abs(c - paper[i]) > 30) && tp100.t > tp0.t && tp100.paused;
  console.log(`${tpOk ? 'PASS' : 'FAIL'} settings preview shows the live camera under the background wash while the game is paused ${JSON.stringify({ tp0, tp100 })}`);
  if (!tpOk) failed = true;
  await page.click('[data-close="panel-settings"]');
  await page.evaluate((m) => window.__puckTrainer.game.setMode(m), modeBeforeBg);
  // 휴대폰: 투명도 슬라이더를 끄는 동안만 설정 창 대신 실제 게임 화면 (끄는 슬라이더 한 줄만 남고, 배경 투명도가 바로 보인다)
  const modeWas = await page.evaluate(() => window.__puckTrainer.game.mode.id);
  await page.evaluate(() => window.__puckTrainer.game.setMode('quick'));
  await page.evaluate(() => document.querySelectorAll('.panel.modal:not(.hidden) .btn-close').forEach((x) => x.click()));
  await more(page, '#btn-settings');
  const peekSt = () => page.evaluate(() => {
    const P = document.querySelector('#panel-settings'), c = document.querySelector('#overlay'), x = c.getContext('2d');
    const a = [[0.35, 0.35], [0.4, 0.65], [0.6, 0.35], [0.65, 0.65]].map(([u, v]) => x.getImageData(Math.round(c.width * u), Math.round(c.height * v), 1, 1).data[3]);
    return { peek: P.classList.contains('tp-peek'), card: getComputedStyle(P.querySelector('.modal-card')).visibility, label: getComputedStyle(document.querySelector('#set-bgTransparency').closest('label')).visibility, other: getComputedStyle(document.querySelector('#set-puckTransparency').closest('label')).visibility, a, paused: window.__puckTrainer.app.paused };
  });
  const bgWas2 = await page.evaluate(() => document.querySelector('#set-bgTransparency').value);
  await page.evaluate(() => document.querySelector('#set-bgTransparency').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await setTp('bgTransparency', 0); await page.waitForTimeout(250); const pk0 = await peekSt();
  await setTp('bgTransparency', 100); await page.waitForTimeout(250); const pk100 = await peekSt();
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup')));
  await page.waitForTimeout(100); const pkUp = await peekSt();
  await setTp('bgTransparency', bgWas2);
  await page.click('[data-close="panel-settings"]');
  await page.evaluate((m) => window.__puckTrainer.game.setMode(m), modeWas);
  await page.evaluate(() => document.querySelectorAll('.panel.modal:not(.hidden) .btn-close').forEach((x) => x.click()));
  const pkOk = pk0.peek && pk0.card === 'hidden' && pk0.label === 'visible' && pk0.other === 'hidden' && pk0.paused
    && pk0.a.every((v) => v >= 250) && pk100.a.filter((v) => v <= 10).length >= 2
    && !pkUp.peek && pkUp.card === 'visible' && pkUp.other === 'visible';
  console.log(`${pkOk ? 'PASS' : 'FAIL'} dragging a transparency slider hides the settings card and shows the real game screen behind it ${JSON.stringify({ pk0, pk100, pkUp })}`);
  if (!pkOk) failed = true;
  const poOk = sliderAttr.min === '0' && sliderAttr.max === '100' && sliderAttr.step === '1' && sliderAttr.value === '0' && Math.abs(po.a - 0.27) < 1e-9 && po.saved === 73 && po.out === '73';
  console.log(`${poOk ? 'PASS' : 'FAIL'} puck transparency slider 0..100 step 1 (73% -> alpha ${po.a})`);
  if (!poOk) failed = true;

  // 노트북 웹캠 흐름: 조작 대상 스틱(미지정이면 시작 거부) + 해상도 변경 (영역은 화면 끝까지 맞춘 틀)
  await more(page, '#btn-settings');
  await page.evaluate(() => { document.querySelector('.settings-adv').open = true; }); // 인식 세부 조정은 접혀 있음
  await page.waitForTimeout(300);
  // 인식 미리보기: 설정 창 안에서 인식 해상도 그대로 그려지고, 쓰이지 않는 바닥 밝기·채도 칸과 화면 마스크 스위치는 없다
  const adv = await page.evaluate(() => { const c = document.querySelector('#mask-preview'), d = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data; return { w: c.width, pw: window.__puckTrainer.vision.PW, drawn: d[3] === 255, gone: !document.querySelector('#set-whiteV') && !document.querySelector('#set-whiteC') && !document.querySelector('#set-debug'), hints: document.querySelectorAll('.settings-adv .hint').length }; });
  const advOk = adv.w === adv.pw && adv.drawn && adv.gone && adv.hints === 7; // 7 = 칸별 안내 6 + 자동 맞춤 상태 줄(#tune-status, 2026-11-27)
  console.log(`${advOk ? 'PASS' : 'FAIL'} detection fine-tuning: live preview inside settings, hint per control, unused floor sliders removed (${JSON.stringify(adv)})`);
  if (!advOk) failed = true;
  // 인식 세부 조정에 지금 인식 상태(fps·ms·영역을 읽는 해상도)가 바로 보인다
  const live = (await page.textContent('#proc-live')).trim();
  const liveOk = /^인식 \d+ fps, 프레임당 [\d.]+ms(\. 카메라 \d+ fps)?\. 게임 판 \d+×\d+px로 읽음 \(×\d\.\d\d\)$/.test(live);
  console.log(`${liveOk ? 'PASS' : 'FAIL'} settings show live detection speed and area read size (${live})`);
  if (!liveOk) failed = true;
  await page.selectOption('#set-procWidth', '320');
  const rateDefault = await page.inputValue('#set-camRate');
  await page.selectOption('#set-camRate', '30');
  const fps30 = await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 200)); const c = document.querySelector('#video').srcObject?.getVideoTracks()[0].getConstraints().frameRate; return typeof c === 'number' ? c : c?.ideal; });
  await page.selectOption('#set-controller', 'stick');
  await page.click('[data-close="panel-settings"]');
  await page.waitForTimeout(400);
  await page.click('#btn-start');
  await page.waitForTimeout(300);
  const refused = (await page.textContent('#btn-start')).trim() === '시작' && (await page.textContent('#toast')).includes('스틱');
  console.log(`${refused ? 'PASS' : 'FAIL'} stick controller requires calibration before start`);
  if (!refused) failed = true;
  await more(page, '#btn-settings');
  await page.selectOption('#set-controller', 'puck');
  await page.click('[data-close="panel-settings"]');
  await page.click('#btn-start');
  await page.waitForTimeout(500);
  const fullRun = (await page.textContent('#btn-start')).trim() === '일시 정지';
  console.log(`${fullRun ? 'PASS' : 'FAIL'} game runs at 320px`);
  if (!fullRun) failed = true;
  await page.evaluate(() => window.__puckTrainer.game.stop('manual')); // 그만두기 (중지 단추는 2026-12-19 부터 일시 정지 창을 연다)
  await closeResult(page);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('puck-trainer.settings.v1')));
  const camOk = rateDefault === 'auto' && saved.camRate === '30' && fps30 === 30;
  console.log(`${saved.floorMode === 'manual' && saved.procWidth === 320 && camOk ? 'PASS' : 'FAIL'} webcam settings persisted (camera frame ${rateDefault} -> ${saved.camRate}, camera fps ${fps30})`);
  if (!(saved.floorMode === 'manual' && saved.procWidth === 320 && camOk)) failed = true;
  // 기록 등록 + 랭킹 패널: 게임이 끝까지 진행된 결과를 흉내내어 onEnd 호출
  await page.evaluate(() => { const g = window.__puckTrainer.game; g.setMode('wide'); g.onEnd({ mode: g.mode, score: 17, reason: 'time', elapsed: 180, limit: 180, seconds: 60, rankKey: 'v2_wide@60', items: [['점수', 17]] }); });
  await page.waitForSelector('#result-rank:not(.hidden)');
  const rankTxt = await page.textContent('#result-rank');
  console.log(`${rankTxt.includes('1위/1명') && rankTxt.includes('U12') ? 'PASS' : 'FAIL'} score submitted and rank shown (${rankTxt.trim().slice(0, 60)})`);
  if (!rankTxt.includes('1위/1명')) failed = true;
  await page.click('#btn-result-rank');
  await page.waitForSelector('#panel-rank:not(.hidden)');
  await page.waitForFunction(() => document.querySelector('#rank-body').textContent.includes('번개손'));
  await page.evaluate(() => { document.querySelector('.rank-more').open = true; });
  await page.selectOption('#rank-age', 'U16');
  await page.waitForFunction(() => document.querySelector('#rank-body').textContent.includes('아직 기록이 없어요'));
  await page.selectOption('#rank-age', 'U12');
  await page.waitForFunction(() => document.querySelector('#rank-body').textContent.includes('번개손'));
  console.log('PASS leaderboard panel filters by age group');
  await page.click('[data-close="panel-rank"]'); // 결과 패널은 '랭킹 보기'를 누를 때 이미 닫힘
  // 로그아웃 후 로그인
  await more(page, '#btn-settings'); await page.click('#btn-settings-logout'); await page.click('[data-close="panel-settings"]');
  const loggedOut = await page.evaluate(() => !window.__puckTrainer.account.current());
  // 게스트 결과 (2026-12-05 부터 코드 없이 누구나 무료): 정회원이었다면 몇 위 + '가입 코드는 필요 없어요' + [무료로 가입하기]
  //  -> 결과 창이 닫히고 회원가입 칸이 열린다. 인스타 DM 으로 코드를 받는 단계·SNS 영상 조건은 없다
  await page.evaluate(() => localStorage.setItem('puck-trainer.site.v1', JSON.stringify({ hashtag: '퍽챌린지', snsAccount: 'puck.official' })));
  const guestEnd = (score) => page.evaluate((s) => { const g = window.__puckTrainer.game; g.setMode('wide'); g.onEnd({ mode: g.mode, score: s, reason: 'time', elapsed: 180, limit: 180, seconds: 60, rankKey: 'v2_wide@60', items: [['점수', s]] }); }, score);
  const guestBox = () => page.evaluate(() => ({ text: document.querySelector('#result-guest').textContent, dm: document.querySelector('#guest-dm')?.getAttribute('href') || '', join: !!document.querySelector('#guest-join'), rank: !document.querySelector('#result-rank').classList.contains('hidden') }));
  await guestEnd(9); await page.waitForSelector('#guest-join'); const noStar = (await guestBox()).text; // 별이 없는 점수에는 순위를 내세우지 않는다 (2026-12-22)
  await closeResult(page); await guestEnd(60); await page.waitForFunction(() => /전체 \d+위/.test(document.querySelector('#result-guest').textContent));
  await page.waitForSelector('#result-guest:not(.hidden)'); // 손님 안내는 '기록 남기기' 밖 (접히지 않음)
  await page.waitForSelector('#guest-join');
  const guest = await guestBox();
  await page.click('#guest-join');
  await page.waitForSelector('#panel-login:not(.hidden)');
  const joinForm = await page.evaluate(() => ({ result: !document.querySelector('#panel-result').classList.contains('hidden'), tab: document.querySelector('.auth-tabs .tab.active')?.dataset.tab }));
  await page.click('[data-close="panel-login"]');
  const guestOk = loggedOut && /이 점수면 지금 전체 \d+위예요/.test(guest.text) && !/전체 \d+위/.test(noStar) && guest.text.includes('가입 코드는 필요 없어요') && guest.text.includes('보호자와 함께')
    && !/SNS|영상|#퍽챌린지|DM/.test(guest.text) && !guest.dm && guest.join && !guest.rank && !joinForm.result && joinForm.tab === 'register';
  console.log(`${guestOk ? 'PASS' : 'FAIL'} guest result: would-be rank + free sign-up with no code ([Join for free] opens sign-up), no DM code request or social video (${JSON.stringify({ text: guest.text.slice(0, 60), joinForm })})`);
  if (!guestOk) failed = true;
  // 손님 결과에서 가입하면 방금 점수가 바로 랭킹에 올라간다. 팀 이름은 비워도 된다 (2026-12-17)
  const before = await page.evaluate(() => JSON.stringify(localStorage)); // 뒤 시험의 회원 수가 바뀌지 않게 끝나면 되돌린다
  await guestEnd(23);
  await page.waitForSelector('#guest-join');
  await page.click('#guest-join');
  const carry = await page.isVisible('#auth-carry'); // 방금 낸 기록이 함께 저장된다는 안내
  await page.fill('#auth-age', '30'); await page.fill('#auth-id', 'teamless01'); await page.fill('#auth-pin', 'hockey123'); await page.fill('#auth-pin2', 'hockey123');
  await page.click('#auth-next');
  await page.fill('#auth-nick', '얼음발'); await page.fill('#auth-team', ''); await page.click('#auth-stick [data-stick="R"]');
  await page.click('#auth-next');
  await page.click('#auth-submit');
  await page.waitForSelector('#result-rank:not(.hidden)', { timeout: 5000 }).catch(() => {});
  const claimed = await page.evaluate(() => { const a = window.__puckTrainer.account, u = a.current(); return a.myRank('v2_wide@60', {}).then((r) => ({ nick: u?.nick, team: u?.team, score: r?.score, rank: r?.rank, shown: document.querySelector('#result-rank').textContent.slice(0, 30), facts: document.querySelector('#settings-account').textContent })); });
  const claimOk = carry && claimed.nick === '얼음발' && claimed.team === '' && claimed.score === 23 && claimed.rank === 1 && claimed.shown.includes('1위') && !claimed.facts.includes('(,');
  console.log(`${claimOk ? 'PASS' : 'FAIL'} guest signs up from the result: that score is ranked right away, team is optional (${JSON.stringify(claimed)})`);
  if (!claimOk) failed = true;
  await closeResult(page);
  await page.evaluate((b) => { window.__puckTrainer.account.logout(); const s = JSON.parse(b); for (const k of Object.keys(localStorage)) if (!(k in s)) localStorage.removeItem(k); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, before);
  // 운영자 화면 (관리자 별명, 2026-12-06 정리): 한눈에·의견·인식 기록·운영자 설정·예전 가입 코드 다섯 칸.
  // 코드 만들기·베타 종료일·이용권·의견 추첨은 없고, 예전 코드는 칸을 열 때만 읽어 끄기·지우기만
  await page.evaluate(async () => { const a = window.__puckTrainer.account; await a.register({ loginId: 'opsadmin', password: 'ops12345', nick: 'test123', country: 'KR', team: 'Ops', age: 30, code: 'BETA2026' , stick: 'L' }); });
  // 운영 설정에 예전 베타 종료일이 남아 있어도(운영 데이터가 그렇다) 회원에게 '정회원 ○월 ○일까지 · 이용권 추첨' 칩이 보이면 안 된다
  await page.evaluate(() => { const k = 'puck-trainer.site.v1', c = JSON.parse(localStorage.getItem(k) || '{}'); c.betaEndsAt = Date.now() + 25 * 864e5; localStorage.setItem(k, JSON.stringify(c)); });
  await more(page, '#btn-settings');
  const adminBtn = await page.isVisible('#btn-settings-admin');
  await page.click('#btn-settings-admin');
  await page.waitForSelector('#panel-admin:not(.hidden)');
  await page.waitForFunction(() => /\d\d:\d\d/.test(document.querySelector('#adm-updated').textContent));
  const ops = await page.evaluate(() => ({
    secs: [...document.querySelectorAll('#adm-tab-ops > .adm-sec')].map((s) => s.querySelector('h3').firstChild.textContent.trim()),
    gone: ['#adm-one', '#adm-beta', '#adm-beta-end', '#adm-betas', '#adm-lot-draw', '#adm-join-code'].filter((s) => document.querySelector(s)),
    status: document.querySelector('#adm-members').textContent, tile: document.querySelector('#adm-stats .me-stat').textContent,
    codesBefore: document.querySelectorAll('#adm-codes tr').length, legacyOpen: document.querySelector('#adm-legacy').open,
  }));
  await page.click('#adm-legacy > summary');
  await page.waitForFunction(() => document.querySelectorAll('#adm-codes tr[data-code]').length > 0);
  const code1 = await page.evaluate(() => document.querySelector('#adm-codes tr[data-code]').dataset.code);
  await page.click(`#adm-codes tr[data-code="${code1}"] button[data-act="off"]`);
  await page.waitForFunction((c) => document.querySelector(`#adm-codes tr[data-code="${c}"]`)?.textContent.includes('꺼짐'), code1);
  const adminOk = adminBtn && ops.secs.join() === '한눈에,개발자에게 온 의견,인식 기록과 녹화,운영자 설정,예전 가입 코드' && !ops.gone.length
    && ops.status.includes('코드 없이 누구나') && ops.tile.includes('전체 회원') && ops.codesBefore === 0 && !ops.legacyOpen;
  console.log(`${adminOk ? 'PASS' : 'FAIL'} operator panel: five sections, no code/beta/pass/lottery controls, old codes load only when opened and can be turned off (${JSON.stringify({ ...ops, code1 })})`);
  if (!adminOk) failed = true;
  // 의견: 회원이 [개발자에게] 보냄 -> 운영자 화면 '개발자에게 온 의견'에 보임 (새로 고침). 회원 쪽에는 추첨·이용권 안내가 없다
  await page.click('[data-close="panel-admin"]');
  const chip1 = await page.evaluate(() => document.querySelector('#auth-who .beta-chip')?.textContent || '');
  await page.evaluate(() => document.querySelector('#comm-feedback').click());
  await page.waitForSelector('#fb-form:not(.hidden)');
  const intro = await page.textContent('#fb-intro');
  await page.fill('#fb-good', '8자 방향을 고를 수 있어서 좋아요');
  await page.fill('#fb-fix', '어두우면 퍽을 놓쳐요');
  await page.click('#fb-submit');
  await page.waitForSelector('#fb-form.hidden', { state: 'attached' });
  const toastFb = await page.textContent('#toast');
  await page.click('[data-close="panel-community"]');
  await more(page, '#btn-settings'); await page.click('#btn-settings-admin');
  await page.click('#adm-stats-refresh');
  await page.waitForFunction(() => document.querySelector('#adm-feedback').textContent.includes('어두우면 퍽을 놓쳐요'));
  const fbCount = await page.textContent('#adm-fb-count');
  await page.click('[data-close="panel-admin"]');
  const fbOk = chip1 === '' && !intro.includes('추첨') && !toastFb.includes('추첨') && toastFb.includes('고마워요') && /^\d+개$/.test(fbCount);
  console.log(`${fbOk ? 'PASS' : 'FAIL'} member sends [To the developer] feedback (no pass draw promised, no 'member until' chip even with an old beta end date) -> operator reads it (${JSON.stringify({ chip1, intro: intro.slice(0, 40), toastFb, fbCount })})`);
  if (!fbOk) failed = true;
  // 운영자 > 회원 현황: 팀·상태로 거르기 -> 회원을 누르면 회원 기록 창(출석률·달력·훈련 시간·게임별 판 수·게임별 기록) -> '‹ 회원 현황'으로 돌아감
  const seedTeam = await page.evaluate(() => {
    const users = JSON.parse(localStorage.getItem('puck-trainer.users.v1') || '{}'), bolt = users['번개손'];
    const day = (ago) => { const d = new Date(Date.now() - ago * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const acts = JSON.parse(localStorage.getItem('puck-trainer.activity.v1') || '{}');
    acts['번개손'] = { uid: '번개손', days: { [day(0)]: { n: 2, s: 300 }, [day(3)]: { n: 1, s: 120 }, [day(5)]: { n: 0, s: 0 } },
      totals: { games: 3, sec: 420, dist: 35, touches: 40, modes: { arcade: 2, wide: 1 } }, recent: { 'arcade@60': [{ s: 10, at: Date.now() - 3 * 864e5 }, { s: 14, at: Date.now() }] }, updatedAt: Date.now() };
    localStorage.setItem('puck-trainer.activity.v1', JSON.stringify(acts));
    return bolt.team.toLowerCase();
  });
  await more(page, '#btn-settings'); await page.click('#btn-settings-admin');
  await page.waitForSelector('#panel-admin:not(.hidden)');
  await page.click('#adm-open-members');
  await page.waitForFunction(() => document.querySelectorAll('#mem-rows tr[data-uid]').length === 2);
  const memRows = () => page.evaluate(() => [...document.querySelectorAll('#mem-rows tr[data-uid]')].map((r) => r.dataset.nick));
  const allNicks = await memRows();
  await page.selectOption('#mem-team', seedTeam);
  const byTeam = await memRows();
  await page.selectOption('#mem-team', '');
  await page.selectOption('#mem-state', 'noid');
  const byState = await memRows();
  await page.selectOption('#mem-state', '');
  await page.selectOption('#mem-act', 'today');
  const byAct = await memRows();
  const memSum = await page.textContent('#mem-sum');
  await page.click('#mem-reset');
  await page.click('#mem-rows tr[data-nick="번개손"]');
  await page.waitForSelector('#panel-member:not(.hidden)');
  await page.waitForFunction(() => !document.querySelector('#mm-scores').textContent.includes('불러오는 중'));
  const mm = await page.evaluate(() => ({
    card: document.querySelector('#mm-card').textContent, att: document.querySelector('#mm-att').textContent, totals: document.querySelector('#mm-totals').textContent,
    calOn: document.querySelectorAll('#mm-cal td.on').length, bars: document.querySelectorAll('#mm-chart rect').length, modes: document.querySelector('#mm-modes').textContent,
    scores: document.querySelectorAll('#mm-scores tr').length, spark: !!document.querySelector('#mm-scores svg.spark'),
  }));
  await page.waitForSelector('#mm-ability .ab-card');
  const mmAb = await page.evaluate(() => { const b = document.querySelector('#mm-ability'); return { hex: !!b.querySelector('svg.ab-hex'), cur: !!b.querySelector('polygon.ab-cur'), top: !!b.querySelector('polygon.ab-ring.goal'), rows: b.querySelectorAll('.ab-table tbody tr').length, text: b.textContent }; });
  await page.click('#mm-back');
  const backToList = await page.evaluate(() => document.querySelector('#panel-member').classList.contains('hidden') && !document.querySelector('#panel-members').classList.contains('hidden'));
  await page.click('[data-close="panel-members"]'); await page.click('[data-close="panel-admin"]');
  const memOk = allNicks.length === 2 && byTeam.join() === '번개손' && byState.join() === '' && byAct.includes('번개손') && memSum.includes('오늘 출석')
    && mm.card.includes('번개손') && mm.att.includes('최근 30일 출석률') && /\d+%/.test(mm.att) && mm.totals.includes('3판') && mm.totals.includes('7분') && mm.totals.includes('훈련한 날')
    && mm.calOn >= 1 && mm.bars === 28 && mm.modes.includes('게임별 판 수') && mm.scores >= 1 && mm.spark && backToList
    && mmAb.hex && mmAb.cur && mmAb.top && mmAb.rows === 5 && mmAb.text.includes('센스') && mmAb.text.includes('종합');
  console.log(`${memOk ? 'PASS' : 'FAIL'} operator members: filter by team/status (no login id)/activity, click a member -> record window (stats pentagon, attendance rate, calendar, training time, 28-day chart, game records), back to list (${JSON.stringify({ allNicks, byTeam, byState, byAct, mm, mmAb: { ...mmAb, text: mmAb.text.slice(0, 80) }, backToList })})`);
  if (!memOk) failed = true;
  // 남은 일수 계산 (stats.js): 유지 = 무기한, 베타 종료일 미정 = 미정, 베타 종료일·이용권 기한 중 늦은 날까지, 연장은 줄이지 않음, '남은 일수' 정렬
  const acc = await page.evaluate(async () => {
    const S = await import('/src/stats.js');
    const now = new Date(2026, 10, 19, 12).getTime(), d = (y, m, dd) => new Date(y, m - 1, dd).getTime();
    const beta = d(2026, 11, 26); // 11/26 0시에 끝남 = 11/25까지
    const A = (u, b = beta) => S.accessInfo(u, b, now);
    const rows = [{ u: { id: 'a', kept: true } }, { u: { id: 'b' } }, { u: { id: 'c', until: d(2027, 2, 1) } }];
    const plan = S.extendPlan(rows, '2026-12-31', beta, now);
    const sorted = S.sortMembers([{ u: { memberNo: 1 }, access: A({ kept: true }) }, { u: { memberNo: 2 }, access: A({}) }, { u: { memberNo: 3 }, access: A({}, d(2026, 11, 1)) }, { u: { memberNo: 4 }, access: A({}, null) }], 'left').map((r) => r.u.memberNo).join();
    return { kept: A({ kept: true }).kind, open: A({}, null).kind, beta: A({}), coupon: A({ until: d(2027, 1, 10) }), ended: A({}, d(2026, 11, 19)).kind, today: A({}, d(2026, 11, 20)).left,
      until: S.untilOfDay('2026-12-31') === new Date(2026, 11, 31, 23, 59, 59, 999).getTime(), plan: { apply: plan.apply.map((r) => r.u.id).join(), later: plan.later.map((r) => r.u.id).join(), kept: plan.kept.map((r) => r.u.id).join(), until: plan.until === new Date(2026, 11, 31, 23, 59, 59, 999).getTime() }, sorted };
  });
  const accOk = acc.kept === 'forever' && acc.open === 'open' && acc.beta.kind === 'until' && acc.beta.lastDay === '2026-11-25' && acc.beta.left === 6
    && acc.coupon.lastDay === '2027-01-09' && acc.coupon.left === 51 && acc.ended === 'ended' && acc.today === 0 && acc.until
    && acc.plan.apply === 'b' && acc.plan.later === 'c' && acc.plan.kept === 'a' && acc.plan.until && acc.sorted === '3,2,4,1';
  console.log(`${accOk ? 'PASS' : 'FAIL'} days left: kept = no end, no beta end = not set, later of beta end and pass, extend never shortens, sort by days left (${JSON.stringify(acc)})`);
  if (!accOk) failed = true;
  // 회원 현황 (2026-12-06 정리): '남은 일수'·고르기·연장 없이 열 칸, 마지막 칸 '총 훈련 시간'(숫자 칸 제목 오른쪽 정렬),
  // 가입 칸(날짜 + 경로), 정렬 '최근 가입', 회원 기록 창에 '회원 지우기'(운영자 자신에게는 없음). 운영자 화면을 방금 열었으면 다시 읽지 않는다
  await more(page, '#btn-settings'); await page.click('#btn-settings-admin');
  await page.waitForSelector('#panel-admin:not(.hidden)');
  await page.waitForFunction(() => /\d\d:\d\d/.test(document.querySelector('#adm-updated').textContent));
  const reads = await page.evaluate(() => { const a = window.__puckTrainer.account, n = { m: 0 }, o = a.memberList.bind(a); a.memberList = (...x) => { n.m++; return o(...x); }; window.__memReads = n; return true; });
  await page.click('#adm-open-members');
  await page.waitForFunction(() => document.querySelectorAll('#mem-rows tr[data-uid]').length === 2);
  const memTable = await page.evaluate(() => {
    const ths = [...document.querySelectorAll('.mem-table thead th')];
    return { head: ths.map((t) => t.textContent.trim()), align: ths.map((t) => getComputedStyle(t).textAlign).join(), reread: window.__memReads.m,
      ext: !!document.querySelector('#mem-ext, #mem-all, .mem-pick'), sorts: [...document.querySelectorAll('#mem-sort option')].map((o) => o.value).join(),
      states: [...document.querySelectorAll('#mem-state option')].map((o) => o.value).join(), join: document.querySelector('#mem-rows tr[data-nick="번개손"] td.mem-join')?.textContent || '' };
  });
  await page.selectOption('#mem-sort', 'joined');
  const byJoined = await page.evaluate(() => [...document.querySelectorAll('#mem-rows tr[data-uid]')].map((r) => r.dataset.nick).join());
  await page.selectOption('#mem-sort', 'no');
  await page.click('#mem-rows tr[data-nick="번개손"] td:nth-child(2)');
  await page.waitForSelector('#panel-member:not(.hidden)');
  const card = await page.evaluate(() => ({ del: !!document.querySelector('#mm-delete'), text: document.querySelector('#mm-card').textContent }));
  await page.click('#mm-back');
  await page.click('#mem-rows tr[data-nick="test123"] td:nth-child(2)');
  await page.waitForSelector('#panel-member:not(.hidden)');
  const adminCardDel = await page.evaluate(() => !!document.querySelector('#mm-delete'));
  await page.click('#mm-back');
  await page.click('[data-close="panel-members"]'); await page.click('[data-close="panel-admin"]');
  const extOk = memTable.head.length === 10 && memTable.head[4] === '가입' && !memTable.head.includes('남은 일수') && memTable.head[9] === '총 훈련 시간'
    && memTable.align === 'left,left,left,left,left,left,left,right,right,right' && !memTable.ext && memTable.reread === 0
    && memTable.sorts.split(',').includes('joined') && !memTable.sorts.split(',').includes('left') && memTable.states === ',temp,noid' && /\d\d\.\d\d\.\d\d/.test(memTable.join)
    && byJoined === 'test123,번개손' && card.del && !card.text.includes('이용 기간') && !adminCardDel;
  console.log(`${extOk ? 'PASS' : 'FAIL'} operator members: ten columns (join date + route, no days left / ticks / extend), reuses the operator data, newest sign-ups sort, delete from the member card (not on the operator) (${JSON.stringify({ memTable, byJoined, card: { del: card.del, text: card.text.slice(0, 60) }, adminCardDel })})`);
  if (!extOk) failed = true;
  // 능력치 (ability.js, 2026-12-20 12/16 규칙): 월별 최고 기록 저장(13달), 시작 목표선 R = 100, 최대 없음, 떨어지지 않음,
  // 코스 판(다른 길이)은 1분으로 맞춰 계산, 능력 = 그 능력 게임들 중 가장 높은 값, 예전 규칙 기록·투명·쉬움은 빼고, 900 넘는 기록은 뺀다
  const ab = await page.evaluate(async () => {
    const A = await import('/src/ability.js'), V = await import('/src/activity.js');
    const now = new Date(2026, 10, 19, 12).getTime(), oct = new Date(2026, 9, 5, 12).getTime(), sep = new Date(2026, 8, 5, 12).getTime();
    let act = V.addActivity({ uid: 'x' }, { key: 'v2_quick@60', score: 40, sec: 20, mode: 'quick' }, oct);
    act = V.addActivity(act, { key: 'v2_quick@60', score: 30, sec: 20, mode: 'quick' }, oct);
    // 이번 달: 퀵 핸즈는 지난달보다 낮게(그래도 안 떨어짐), 좁은 왕복 코스 판(90초), 아케이드, 예전 규칙·투명·쉬움·이상한 기록
    for (const [key, score] of [['v2_quick@60', 20], ['v2_shuttle@90', 99], ['v2_arcade@60', 50], ['arcade@60', 999], ['v2_figure8@60-inv', 50], ['v2_figure8@60-easy', 50], ['v2_shape@60', 999]]) act = V.addActivity(act, { key, score, sec: 60, mode: V.keyInfo(key).modeId }, now);
    const stored = V.cleanActivity(act, 'x').totals.months;
    const mk = (i) => { const d = new Date(2025, i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
    const trimmed = Object.keys(V.cleanActivity({ totals: { months: Object.fromEntries(Array.from({ length: 15 }, (_, i) => [mk(i), { quick: i }])) } }, 'y').totals.months).sort();
    const months = A.monthBests(act, [{ mode: 'v2_reaction@60', score: 200, at: sep }]);
    const res = A.computeAbilities(months, now), by = Object.fromEntries(res.list.map((x) => [x.id, x]));
    const pick = (x) => ({ key: x.key, value: x.value, prev: x.prev, delta: x.delta, goal: x.goal });
    return { stored: Object.keys(stored['2026-11'] || {}).length, trimmed: [trimmed.length, trimmed[0]], keys: A.abilityKeys(months, now).sort(), speed: pick(by.speed), sense: pick(by.sense), react: pick(by.react), control: pick(by.control),
      ovr: res.ovr, count: res.count, delta: res.delta, weakest: res.weakest?.id, goals: [A.nextGoal(62), A.nextGoal(100), A.nextGoal(103), A.nextGoal(0)], order: res.list.map((x) => x.mode).join(), g: A.gameStat('v2_quick@30', 20) };
  });
  // 보이는 100점 = 능력치 100 (V1_SCALE: 퀵 핸즈와 좁은 왕복 2배). 퀵 핸즈 지난달 40 -> 80, 좁은 왕복 99점(90초) = 1분 66 -> 132 가 스피드. 반응 200 = 200 (지난 기록 이어서)
  const abOk = ab.stored === 7 && ab.trimmed[0] === 13 && ab.trimmed[1] === '2025-03' && ab.keys.join() === 'v2_arcade@60,v2_quick@60,v2_reaction@60'
    && ab.speed.value === 132 && ab.speed.key === 'v2_shuttle@90' && ab.speed.prev === 80 && ab.speed.delta === 52 && ab.speed.goal === 135
    && ab.sense.key === 'v2_arcade@60' && ab.sense.value === 50 && ab.sense.prev === null && ab.sense.delta === null && ab.sense.goal === 60
    && ab.react.value === 200 && ab.react.prev === 200 && ab.react.delta === 0
    && ab.control.value === null && ab.ovr === 127 && ab.count === 3 && ab.delta === 26 && ab.weakest === 'control'
    && ab.goals.join() === '70,105,105,10' && ab.g === 80 && ab.order === 'quick,reaction,figure8,wide,arcade';
  console.log(`${abOk ? 'PASS' : 'FAIL'} stats pentagon math (12/16 rules): start goal line = 100, no max, never drops, course games scaled to 1 minute, best game of the ability, old/inv/easy/insane records left out, next goal +10/+5 (${JSON.stringify(ab)})`);
  if (!abOk) failed = true;
  // 내 정보 > 친구 초대: 내 초대 링크(3명) -> 다른 탭에서 그 링크로 들어오면 '○○님의 초대 링크예요' + 가입하면 바로 정회원
  await more(page, '#btn-me');
  // 친구 초대 칸은 없앴다 (2026-12-20). 이미 나간 초대 링크(?c=)로 가입하는 길은 그대로
  const myInv = await page.evaluate(async () => ({ ui: !!document.querySelector('#me-invite'), link: `${location.origin}/play/index.html?c=${(await window.__puckTrainer.account.myInvite()).code.replace(/^(.{4})/, '$1-')}` }));
  await page.waitForSelector('#me-ability .ab-card');
  const meAb = await page.evaluate(() => ({ hex: !!document.querySelector('#me-ability svg.ab-hex'), labels: document.querySelectorAll('#me-ability svg text').length, text: document.querySelector('#me-ability').textContent.slice(0, 60) }));
  const meAbOk = meAb.hex && meAb.labels === 5;
  console.log(`${meAbOk ? 'PASS' : 'FAIL'} My info shows the stats pentagon card (${JSON.stringify(meAb)})`);
  if (!meAbOk) failed = true;
  await page.click('[data-close="panel-me"]');
  const p2 = await context.newPage();
  await p2.goto(`${base}/play/index.html`);
  await p2.waitForFunction(() => window.__puckTrainer?.account); // 계정 저장소가 준비된 뒤에 (바로 부르면 아직 없음)
  await p2.evaluate(() => window.__puckTrainer.account.logout()); // 같은 브라우저: 로그인 기록을 지우고 초대 링크로
  await p2.goto(myInv.link);
  await p2.waitForSelector('#invite-card:not(.hidden)');
  const card2 = await p2.evaluate(() => ({ title: document.querySelector('#invite-title').textContent, sub: document.querySelector('#invite-sub').textContent, code: document.querySelector('#auth-code').value }));
  await regStep(p2, 1);
  await p2.fill('#auth-age', '12'); await p2.fill('#auth-id', 'friend01'); await p2.fill('#auth-pin', 'friend123'); await p2.fill('#auth-pin2', 'friend123');
  await regStep(p2, 2);
  await p2.fill('#auth-nick', '친구1'); await p2.selectOption('#auth-country', 'KR'); await p2.fill('#auth-team', '서울 유스');
  await p2.click('#auth-stick [data-stick="R"]');
  await regStep(p2, 3);
  await p2.check('#auth-guardian'); // 만 14세 미만: 보호자 동의
  await p2.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await p2.waitForSelector('#auth-logged:not(.hidden)');
  const who2 = await p2.textContent('#auth-who');
  const used = await p2.evaluate(async (c) => (await window.__puckTrainer.account.checkCode(c)).uses, card2.code);
  await p2.close();
  const invLinkOk = /\?c=[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(myInv.link) && !myInv.ui && card2.title === 'test123님의 초대 링크예요'
    && card2.sub.includes('가입하면 바로 정회원') && card2.sub.includes('남은 자리 3명') && myInv.link.endsWith(card2.code) && who2.includes('친구1') && who2.includes('정회원 No.') && used === 1;
  console.log(`${invLinkOk ? 'PASS' : 'FAIL'} an invite link already sent still works (no invite box in My info): a friend opens it, sees who invited them and joins as a member (${JSON.stringify({ myInv, card2, who2: who2.trim().slice(0, 40), used })})`);
  if (!invLinkOk) failed = true;
  const relogin = await page.evaluate(async () => {
    const a = window.__puckTrainer.account; a.logout();
    let byNick = '';
    try { await a.login('번개손', 'puck2026'); } catch (e) { byNick = e.message; }
    try { await a.login('BUNGAE11', 'puck2026'); return { ok: !!a.current(), byNick }; } catch (e) { return { ok: false, byNick, err: e.message }; }
  });
  const reloginOk = loggedOut && relogin.ok && relogin.byNick === '아이디 또는 비밀번호가 맞지 않습니다';
  console.log(`${reloginOk ? 'PASS' : 'FAIL'} logout and login again with the ID (case-insensitive); the public nickname does not log in (${JSON.stringify(relogin)})`);
  if (!reloginOk) failed = true;
  // 예전 계정(별명 + 숫자 6자리): 로그인하면 아이디 만들기 화면 (그 전에는 로그인 전) -> 만들면 아이디로만 로그인
  await page.evaluate(async () => {
    const { hashPin } = await import('/src/account.js');
    const k = 'puck-trainer.users.v1', users = JSON.parse(localStorage.getItem(k));
    users['옛친구'] = { id: '옛친구', nick: '옛친구', number: null, pinHash: await hashPin('옛친구', '135790'), country: 'KR', team: '옛팀', age: 20, ageGroup: '성인', stick: 'L', createdAt: 1, code: 'BETA2026', via: 'beta', beta: true, memberNo: 9, joinedAt: 1 };
    localStorage.setItem(k, JSON.stringify(users));
  });
  await page.evaluate(() => window.__puckTrainer.account.logout());
  await more(page, '#btn-settings'); await page.click('#btn-settings-login'); // 게임 중 로그인 창
  await page.waitForSelector('#panel-login:not(.hidden)');
  await page.fill('#auth-id', '옛친구'); await page.fill('#auth-pin', '135790');
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#auth-cancel:not(.hidden)');
  const upForm = await page.evaluate(() => ({ tabs: document.querySelector('#auth-tabs').classList.contains('hidden'),
    nick: document.querySelector('#auth-upgrade-nick').textContent, pin2: !!document.querySelector('#auth-pin2').offsetParent, btn: document.querySelector('#auth-submit').textContent,
    cur: window.__puckTrainer.account.current(), logged: !document.querySelector('#auth-logged').classList.contains('hidden') }));
  await page.fill('#auth-id', 'oldfriend'); await page.fill('#auth-pin', 'newpass12'); await page.fill('#auth-pin2', 'newpass12');
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#panel-login.hidden', { state: 'attached' });
  const upWho = await page.textContent('#auth-who');
  const upAfter = await page.evaluate(async () => {
    const a = window.__puckTrainer.account; a.logout();
    let byNick = '', oldPin = '';
    try { await a.login('옛친구', 'newpass12'); } catch (e) { byNick = e.message; }
    try { await a.login('oldfriend', '135790'); } catch (e) { oldPin = e.message; }
    await a.login('oldfriend', 'newpass12');
    const who = a.current()?.nick; a.logout();
    await a.login('bungae11', 'puck2026');
    return { byNick, oldPin, who };
  });
  const upOk = upForm.tabs && upForm.nick === '옛친구' && upForm.pin2 && upForm.btn === '아이디 만들기' && upForm.cur === null && !upForm.logged
    && upWho.includes('옛친구') && upAfter.byNick === '이제 아이디로 로그인하세요 (아이디를 잊었으면 운영자에게 문의하세요)' && upAfter.oldPin === '아이디 또는 비밀번호가 맞지 않습니다' && upAfter.who === '옛친구';
  console.log(`${upOk ? 'PASS' : 'FAIL'} old nickname + 6-digit account: login opens "create ID", then only the ID + new password works (${JSON.stringify({ upForm, upWho: upWho.trim().slice(0, 30), upAfter })})`);
  if (!upOk) failed = true;
  // 내 정보 > 비밀번호 바꾸기: 확인이 다르면 안내, 맞으면 바뀌고 새 비밀번호로만 로그인
  await more(page, '#btn-me');
  await page.waitForSelector('#me-body:not(.hidden)');
  await page.click('#me-pw-toggle');
  const pwOpen = await page.evaluate(() => ({ form: !document.querySelector('#me-pw').classList.contains('hidden'), user: document.querySelector('#me-pw-user').value, ph: document.querySelector('#me-pw-new').placeholder }));
  await page.fill('#me-pw-cur', 'puck2026'); await page.fill('#me-pw-new', 'puck2027'); await page.fill('#me-pw-new2', 'puck2028');
  await page.click('#me-pw-save');
  const pwMismatch = await page.textContent('#me-pw-msg');
  await page.fill('#me-pw-cur', 'wrong999'); await page.fill('#me-pw-new2', 'puck2027');
  await page.click('#me-pw-save');
  await page.waitForFunction(() => document.querySelector('#me-pw-msg').textContent.includes('지금 비밀번호'));
  await page.fill('#me-pw-cur', 'puck2026');
  await page.click('#me-pw-save');
  await page.waitForSelector('#me-pw.hidden', { state: 'attached' });
  const pwToast = await page.textContent('#toast');
  const pwCleared = await page.evaluate(() => document.querySelector('#me-pw-cur').value === '' && document.querySelector('#me-pw-new').value === '');
  await page.click('[data-close="panel-me"]');
  const pwAfter = await page.evaluate(async () => {
    const a = window.__puckTrainer.account; a.logout();
    let oldPw = ''; try { await a.login('bungae11', 'puck2026'); } catch (e) { oldPw = e.message; }
    await a.login('bungae11', 'puck2027'); const ok = a.current()?.nick === '번개손';
    await a.changePassword('puck2027', 'puck2026'); // 다음 검사를 위해 되돌림
    return { oldPw, ok };
  });
  const pwOk = pwOpen.form && pwOpen.user === 'bungae11' && pwOpen.ph === '8자 이상, 영문+숫자' && pwMismatch === '새 비밀번호가 서로 다릅니다' && pwToast.includes('비밀번호를 바꿨습니다') && pwCleared
    && pwAfter.oldPw === '아이디 또는 비밀번호가 맞지 않습니다' && pwAfter.ok;
  console.log(`${pwOk ? 'PASS' : 'FAIL'} My info > change password: mismatch and wrong current are shown, then only the new password logs in (${JSON.stringify({ pwOpen, pwMismatch, pwToast, pwCleared, pwAfter })})`);
  if (!pwOk) failed = true;
  // 비밀번호를 잊었어요 -> 인스타 DM 안내. 운영자가 임시 비밀번호를 주면: 로그인 -> 새 비밀번호만 정하는 화면(아이디 칸 없음) -> 임시 비밀번호는 못 씀 -> 정하면 로그인
  await page.evaluate(async () => { const a = window.__puckTrainer.account; await a._setTempPassword('bungae11', 'abcd-efgh-2345'); a.logout(); });
  await more(page, '#btn-settings'); await page.click('#btn-settings-login');
  await page.waitForSelector('#panel-login:not(.hidden)');
  const fgHidden = await page.evaluate(() => document.querySelector('#auth-forgot-box').classList.contains('hidden'));
  await page.click('#auth-forgot');
  await page.waitForSelector('#auth-forgot-dm a'); // 열 때 공식 인스타 주소를 새로 읽어 그린다
  const forgot = await page.evaluate(() => ({ open: !document.querySelector('#auth-forgot-box').classList.contains('hidden'), exp: document.querySelector('#auth-forgot').getAttribute('aria-expanded'),
    text: document.querySelector('#auth-forgot-box').textContent, dm: document.querySelector('#auth-forgot-dm a')?.getAttribute('href') || '' }));
  await page.fill('#auth-id', 'bungae11'); await page.fill('#auth-pin', 'abcd-efgh-2345');
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#auth-cancel:not(.hidden)');
  const tForm = await page.evaluate(() => ({ idHidden: document.querySelector('#auth-id-label').classList.contains('hidden'), hint: !document.querySelector('.upgrade-pw-only').classList.contains('hidden'),
    idHint: !document.querySelector('.upgrade-id-only').classList.contains('hidden'), tempId: document.querySelector('#auth-temp-id').textContent, btn: document.querySelector('#auth-submit').textContent,
    pin2: !!document.querySelector('#auth-pin2').offsetParent, forgot: !!document.querySelector('#auth-forgot').offsetParent, cur: window.__puckTrainer.account.current(), focus: document.activeElement?.id }));
  await page.fill('#auth-pin', 'abcd-efgh-2345'); await page.fill('#auth-pin2', 'abcd-efgh-2345');
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#auth-error:not(.hidden)');
  const tSame = await page.textContent('#auth-error');
  await page.fill('#auth-pin', 'puck2026'); await page.fill('#auth-pin2', 'puck2026');
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#panel-login.hidden', { state: 'attached' });
  const tDone = await page.evaluate(() => ({ who: document.querySelector('#auth-who').textContent.trim().slice(0, 20), toast: document.querySelector('#toast').textContent,
    flag: !!JSON.parse(localStorage.getItem('puck-trainer.users.v1'))['번개손'].tempPw, cur: window.__puckTrainer.account.current()?.loginId }));
  const tOk = fgHidden && forgot.open && forgot.exp === 'true' && forgot.text.includes('메일') && forgot.dm === 'https://ig.me/m/puck.official'
    && tForm.idHidden && tForm.hint && !tForm.idHint && tForm.tempId === 'bungae11' && tForm.btn === '새 비밀번호 정하기' && tForm.pin2 && !tForm.forgot && tForm.cur === null && tForm.focus === 'auth-pin'
    && tSame === '지금(임시) 비밀번호와 다른 비밀번호를 정하세요' && tDone.who.includes('번개손') && tDone.toast.includes('새 비밀번호로 바꿨습니다') && !tDone.flag && tDone.cur === 'bungae11';
  console.log(`${tOk ? 'PASS' : 'FAIL'} forgot password -> Instagram DM guide; temp password login asks only for a new password (not the temp one), then logs in (${JSON.stringify({ fgHidden, forgot: { ...forgot, text: forgot.text.slice(0, 30) }, tForm, tSame, tDone })})`);
  if (!tOk) failed = true;
  // 2026-12-05 부터 계속 무료: 예전 베타 종료일(betaEndsAt)이 지나도 정회원(번개손) 기록은 그대로 랭킹에 오르고, '베타 종료' 표시·DM 안내가 없다
  await page.evaluate(() => { const k = 'puck-trainer.site.v1'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), betaEndsAt: Date.now() - 1000 })); });
  await page.evaluate(() => { const g = window.__puckTrainer.game; g.setMode('wide'); g.onEnd({ mode: g.mode, score: 99, reason: 'time', elapsed: 180, limit: 180, seconds: 60, rankKey: 'v2_wide@60', items: [['점수', 99]] }); });
  await page.waitForSelector('#result-rank:not(.hidden)');
  const freeRes = await page.evaluate(() => ({ guest: !document.querySelector('#result-guest').classList.contains('hidden'), rank: document.querySelector('#result-rank').textContent.trim().slice(0, 40),
    best: JSON.parse(localStorage.getItem('puck-trainer.scores-ranked.v1')).filter((x) => x.mode === 'v2_wide@60' && x.nick === '번개손').map((x) => x.score) }));
  await closeResult(page);
  await more(page, '#btn-settings'); await page.click('[data-close="panel-settings"]');
  const chip3 = await page.evaluate(() => document.querySelector('#auth-who .beta-chip')?.textContent || '');
  const freeOk = !freeRes.guest && freeRes.rank.includes('위') && Math.max(...freeRes.best) >= 99 && !chip3;
  console.log(`${freeOk ? 'PASS' : 'FAIL'} free forever: an old beta end date in the past does not end membership (score ranked, no 'beta ended' chip or DM notice) (${JSON.stringify({ ...freeRes, chip3 })})`);
  if (!freeOk) failed = true;
  await page.evaluate(() => { const k = 'puck-trainer.site.v1'; const c = JSON.parse(localStorage.getItem(k)); delete c.betaEndsAt; localStorage.setItem(k, JSON.stringify(c)); });
  // 8자 드리블 방향: 게임 화면에서 고르면(오른쪽 먼저 · 반시계 = 오른쪽 콘을 아래로) 저장되고, 고른 방향의 코스가 미리 보인다
  await page.click('#btn-mode');
  await page.click(await deckTo(page, 'figure8')); // 8자 드리블
  // 방향 단추는 없앴다 (2026-12-19 운영자: 고를 것이 너무 많다. 새 화면은 3바퀴마다 저절로 방향이 바뀐다). 방향 계산은 그대로라 직접 정해 본다
  const f8Gone = await page.evaluate(() => !document.querySelector('#f8-dir'));
  await page.evaluate(() => window.__puckTrainer.game.setFigure8Dir('R-down'));
  const f8 = await page.evaluate(() => { const g = window.__puckTrainer.game; return { saved: g.figure8Dir, mode: g.mode.id, first: g.waypoints[1], dir: g.figure8Dir, A: g.plane.A }; });
  // 게이트는 평면 경기장 좌표 (세로 = 경기장 비율 A배): 오른쪽 콘(0.7)의 아래쪽(경기장 높이의 78%)
  const f8Ok = f8Gone && f8.saved === 'R-down' && f8.dir === 'R-down' && f8.mode === 'figure8' && f8.first?.x === 0.7 && Math.abs(f8.first?.y / f8.A - 0.78) < 1e-9;
  console.log(`${f8Ok ? 'PASS' : 'FAIL'} figure 8 direction buttons are gone from the game screen; a direction set in code (right first, counterclockwise) is previewed (${JSON.stringify(f8)})`);
  if (!f8Ok) failed = true;

  // 아케이드 모드: 시작 -> 카운트다운 화면
  await page.click('#btn-mode');
  await page.click(await deckTo(page, 'arcade'));
  await page.waitForFunction(() => document.querySelector('#panel-mode').classList.contains('hidden'));
  await page.click('#btn-start');
  await page.waitForTimeout(700);
  const btnTxt = (await page.textContent('#btn-start')).trim(), instrTxt = (await page.textContent('#hud-instruction')).trim();
  const arcadeRunning = btnTxt === '일시 정지' && (instrTxt.includes('원') || instrTxt.includes('시선'));
  console.log(`${arcadeRunning ? 'PASS' : 'FAIL'} arcade mode starts with head-up countdown (${btnTxt} / ${instrTxt})`);
  if (!arcadeRunning) failed = true;
  await page.screenshot({ path: join(ROOT, 'test', 'screenshot.png') });
  // 드롭다운 대비: select/option 의 글자색과 배경색 밝기 차이가 충분해야 함 (흰 바탕 흰 글씨 회귀 방지)
  const contrast = await page.evaluate(() => {
    const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g); if (!m) return null; const [r, g, b, a] = m.map(Number); if (a === 0) return null; return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
    const bad = [];
    document.querySelectorAll('select').forEach((sel) => {
      const cs = getComputedStyle(sel); const l1 = lum(cs.color), l2 = lum(cs.backgroundColor);
      if (l1 !== null && l2 !== null && Math.abs(l1 - l2) < 0.4) bad.push(`${sel.id}: ${cs.color} on ${cs.backgroundColor}`);
      sel.querySelectorAll('option').forEach((o) => { const oc = getComputedStyle(o); const a = lum(oc.color), b = lum(oc.backgroundColor); if (a !== null && b !== null && Math.abs(a - b) < 0.4) bad.push(`${sel.id} option: ${oc.color} on ${oc.backgroundColor}`); });
    });
    return { bad, scheme: getComputedStyle(document.documentElement).colorScheme, n: document.querySelectorAll('select').length };
  });
  console.log(`${contrast.bad.length === 0 ? 'PASS' : 'FAIL'} dropdown text/background contrast (${contrast.n} selects, scheme=${contrast.scheme}) ${contrast.bad.join('; ')}`);
  if (contrast.bad.length) failed = true;
  await page.evaluate(() => window.__puckTrainer.game.stop('manual')); // 그만두기 (중지 단추는 2026-12-19 부터 일시 정지 창을 연다)
  await page.waitForSelector('#panel-result:not(.hidden)');
  const resultText = await page.textContent('#result-body');
  const reportOk = resultText.includes('터치') && resultText.includes('코인') && resultText.includes('충돌') && !resultText.includes('Quick hands');
  console.log(`${reportOk ? 'PASS' : 'FAIL'} arcade result report (touches, coins, hits; no bonus rows)`);
  if (!reportOk) failed = true;
  // 게임 종료 후 선택. 중지 버튼으로 끝낸 결과는 퍽으로 고르지 않는다 (버튼만 — 멈추자마자 다시 시작되는 일 방지)
  const forceU = (u, v = 0.5) => page.evaluate(([uu, vv]) => { const t = window.__puckTrainer.tracker; const orig = Object.getPrototypeOf(t).update; t.update = function (meas, now) { return orig.call(this, { u: uu, v: vv }, now); }; }, [u, v]);
  const btnText = async () => (await page.textContent('#btn-start')).trim();
  await forceU(0.15);
  await page.waitForTimeout(3600);
  const manualNoop = (await page.isVisible('#panel-result')) && (await page.isHidden('#choice-track')) && (await btnText()) === '시작';
  console.log(`${manualNoop ? 'PASS' : 'FAIL'} result after the stop button: no puck choice (puck on the left does nothing)`);
  if (!manualNoop) failed = true;
  // 시간이 끝난 결과: 열릴 때 퍽이 있던 쪽(오른쪽)은 한 번 벗어나야 센다
  await closeResult(page);
  await forceU(0.85);
  await page.click('#btn-start'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__puckTrainer.game.stop('time'));
  await page.waitForSelector('#panel-result:not(.hidden)');
  await page.waitForTimeout(3800);
  const blockedStay = (await page.isVisible('#panel-result')) && (await page.isHidden('#panel-mode'));
  // 가운데는 아무 일 없음 -> 왼쪽 2초: 결과를 닫고 가운데 원으로 -> 원에 3초 두면 바로 시작 (카운트다운 한 번)
  await forceU(0.5);
  await page.waitForTimeout(3200);
  const centerNoop = (await page.isVisible('#panel-result')) && (await btnText()) === '시작';
  await forceU(0.15);
  await page.waitForTimeout(900);
  const fillPct = await page.evaluate(() => parseFloat(document.querySelector('#btn-result-again .choice-fill').style.width) || 0);
  const dotLeft = await page.evaluate(() => parseFloat(document.querySelector('#choice-dot').style.left));
  await page.waitForTimeout(4900);
  const toIdle = (await page.isHidden('#panel-result')) && (await btnText()) === '시작';
  await forceU(0.5);
  await page.waitForTimeout(3700);
  const again = (await btnText()) === '일시 정지';
  const choiceOk = blockedStay && centerNoop && fillPct > 5 && fillPct < 100 && Math.abs(dotLeft - 15) < 2 && toIdle && again;
  console.log(`${choiceOk ? 'PASS' : 'FAIL'} result choice: side under the puck at open is ignored; puck left 5s -> back to the circle, 3s in the circle -> play again (${JSON.stringify({ blockedStay, centerNoop, fill: Math.round(fillPct), dotLeft, toIdle, again })})`);
  if (!choiceOk) failed = true;
  // 중지한 뒤 퍽이 원 안에 그대로 있으면 다시 시작하지 않고, 원 밖으로 뺐다가 넣으면 시작
  await page.evaluate(() => window.__puckTrainer.game.stop('manual')); // 그만두기 (중지 단추는 2026-12-19 부터 일시 정지 창을 연다) // 중지 (퍽은 원 안)
  await page.waitForSelector('#panel-result:not(.hidden)');
  await closeResult(page);
  await page.waitForTimeout(3600);
  const held = await page.evaluate(() => ({ status: window.__puckTrainer.app.calib.status, running: window.__puckTrainer.game.running }));
  await forceU(0.85); await page.waitForTimeout(400);
  await forceU(0.5); await page.waitForTimeout(3700);
  const rearm = (await btnText()) === '일시 정지';
  console.log(`${held.status === 'blocked' && !held.running && rearm ? 'PASS' : 'FAIL'} after the stop button the puck left in the circle does not restart until taken out and put back (${JSON.stringify({ ...held, rearm })})`);
  if (!(held.status === 'blocked' && !held.running && rearm)) failed = true;
  // 시간이 끝난 결과에서 오른쪽에 2초 -> 모드 선택
  await page.evaluate(() => window.__puckTrainer.game.stop('time'));
  await page.waitForSelector('#panel-result:not(.hidden)');
  await forceU(0.85);
  await page.waitForTimeout(7200);
  const toMode = (await page.isVisible('#panel-mode')) && (await page.isHidden('#panel-result')) && (await btnText()) === '시작';
  console.log(`${toMode ? 'PASS' : 'FAIL'} result choice: puck right 5s -> mode selection`);
  if (!toMode) failed = true;
  // 모드 선택 화면도 퍽으로: 열릴 때 커서가 올라가 있던 카드는 선택되지 않고(위에서 3.2초 대기 후에도 창이 열려 있음),
  // 다른 카드로 옮겨 2초 머물면 그 모드가 선택됨. (기본 방향: 카메라 쪽으로 밀면 위 -> v 0.9 = 맨 윗줄)
  const forceUV = (u, v) => page.evaluate(([uu, vv]) => { const t = window.__puckTrainer.tracker; const orig = Object.getPrototypeOf(t).update; t.update = function (meas, now) { return orig.call(this, { u: uu, v: vv }, now); }; }, [u, v]);
  const cursorShown = await page.isVisible('#mode-cursor');
  // 가운데 카드의 두 게임 칸 사이에 머물면 아무것도 골라지지 않음 (능력 카드 넘기기, 처음은 스피드)
  await page.evaluate(() => document.querySelector('#mode-list .deck-pager button[data-i="0"]').click());
  const relUV = (sel) => page.evaluate((q) => { const e = document.querySelector(q).getBoundingClientRect(), whole = matchMedia('(max-width: 600px), (max-height: 520px)').matches, m = (whole ? document.querySelector('#panel-mode .modal-card') : document.querySelector('#mode-list')).getBoundingClientRect(); return [(e.left + e.width / 2 - m.left) / m.width, 1 - (e.top + e.height / 2 - m.top) / m.height]; }, sel);
  const gapUV = await page.evaluate(() => { const g = [...document.querySelectorAll('#mode-list .deck-card.cur .deck-game')].map((e) => e.getBoundingClientRect()), m = document.querySelector('#mode-list').getBoundingClientRect(); return [(g[0].left + g[0].width / 2 - m.left) / m.width, 1 - ((g[0].bottom + g[1].top) / 2 - m.top) / m.height]; }); // 2026-12-22 부터 게임 칸이 위아래로
  await forceUV(gapUV[0], gapUV[1]);
  await page.waitForTimeout(2500);
  const edge = await page.evaluate(() => ({ open: !document.querySelector('#panel-mode').classList.contains('hidden'), hover: document.querySelectorAll('#mode-list .hover').length, cur: document.querySelector('#mode-list .deck-card.cur').dataset.ability }));
  const edgeOk = edge.open && edge.hover === 0 && edge.cur === 'speed';
  console.log(`${edgeOk ? 'PASS' : 'FAIL'} mode panel: puck on the gap between two game boxes picks nothing (${JSON.stringify(edge)})`);
  if (!edgeOk) failed = true;
  const nextUV = await relUV('#mode-list .deck-arrow.next');
  await forceUV(nextUV[0], nextUV[1]);
  await page.waitForTimeout(3000);
  const notYet = await page.evaluate(() => document.querySelector('#mode-list .deck-card.cur').dataset.ability);
  await page.waitForTimeout(2600);
  const turned = await page.evaluate(() => document.querySelector('#mode-list .deck-card.cur').dataset.ability);
  const rUV = await relUV('#mode-list .deck-card.cur .deck-game[data-mode="reaction"]');
  await forceUV(rUV[0], rUV[1]);
  await page.waitForTimeout(900);
  const dwell = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#mode-list .deck-card.cur .deck-game[data-mode="reaction"]')).getPropertyValue('--dwell')) || 0);
  await page.waitForTimeout(1800);
  const picked = (await page.isHidden('#panel-mode')) && (await page.textContent('#hud-mode')).includes('반응 타겟');
  console.log(`${cursorShown && notYet === 'speed' && turned === 'react' && dwell > 5 && picked ? 'PASS' : 'FAIL'} mode panel by puck: 3 s on the next arrow does not turn yet, 5 s turns to the React card, 2 s on Reaction Target picks it (cursor=${cursorShown}, card ${turned}, dwell ${dwell.toFixed(0)}%, mode=${(await page.textContent('#hud-mode')).trim()})`);
  if (!(cursorShown && notYet === 'speed' && turned === 'react' && picked)) failed = true;
  // 휴대폰 크기 (2026-12-14): 퍽 커서가 카드 칸이 아니라 게임 고르기 창 전체를 오가고, 난이도 같은 단추도 2초 머물면 눌린다
  {
    if (await page.isVisible('#panel-mode')) await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
    const cdp = await page.context().newCDPSession(page); // 이 창은 viewport 가 없어 CDP 로 크기를 흉내 낸다
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }); await page.waitForTimeout(300);
    await forceUV(0.5, 0.5); await page.click('#btn-mode'); await page.waitForSelector('#panel-mode:not(.hidden)'); await page.waitForTimeout(900);
    const at = (v) => page.evaluate(() => { const c = document.querySelector('#mode-cursor').getBoundingClientRect(), L = document.querySelector('#mode-list').getBoundingClientRect(); return { cy: c.top + c.height / 2, lTop: L.top, lBot: L.bottom }; });
    await forceUV(0.5, 0.995); await page.waitForTimeout(500); const top = await at();
    await forceUV(0.5, 0.005); await page.waitForTimeout(500); const bot = await at();
    // 접힌 줄도 퍽으로 편다 (2초), 그다음 쉬움 (2초)
    const optAt = await page.evaluate(() => { const b = document.querySelector('#btn-opt').getBoundingClientRect(), m = document.querySelector('#panel-mode .modal-card').getBoundingClientRect(); return { u: (b.left + b.width / 2 - m.left) / m.width, f: (b.top + b.height / 2 - m.top) / m.height }; });
    await forceUV(0.5, 0.995); await page.waitForTimeout(400); await forceUV(optAt.u, 1 - optAt.f); await page.waitForTimeout(2900);
    const opened = await page.isVisible('#level-seg');
    const target = await page.evaluate(() => { const b = document.querySelector('#level-seg [data-level="easy"]').getBoundingClientRect(), m = document.querySelector('#panel-mode .modal-card').getBoundingClientRect(); return { u: (b.left + b.width / 2 - m.left) / m.width, f: (b.top + b.height / 2 - m.top) / m.height }; });
    await forceUV(target.u, 1 - target.f); await page.waitForTimeout(3700);
    const lvl = await page.evaluate(() => window.__puckTrainer.settings.difficulty);
    console.log(`${top.cy < top.lTop && bot.cy > bot.lBot && lvl === 'easy' ? 'PASS' : 'FAIL'} phone size: the puck cursor ranges over the whole picker (above and below the cards) and a 2 s dwell presses a button such as Easy (${JSON.stringify({ top, bot, optAt, opened, target, lvl })})`);
    if (!(opened && top.cy < top.lTop && bot.cy > bot.lBot && lvl === 'easy')) failed = true;
    await page.evaluate(() => { const t = window.__puckTrainer.tracker; delete t.update; });
    if (await page.isVisible('#panel-mode')) { if (!(await page.isVisible('#level-seg'))) await page.click('#btn-opt'); await page.click('#level-seg [data-level="normal"]'); await page.click('#opt-done'); await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden')); }
    await cdp.send('Emulation.clearDeviceMetricsOverride'); await cdp.detach(); await page.waitForTimeout(300);
  }
  await page.evaluate(() => { const t = window.__puckTrainer.tracker; delete t.update; });
  if (await page.isVisible('#panel-mode')) await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  // 전면/후면 전환 버튼: 스트림 재시작, 오류 없음, 설정 저장
  await page.click('#btn-flip');
  await page.waitForTimeout(1200);
  const flipped = await page.evaluate(() => JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).facing);
  const fpsAfterFlip = parseInt(await page.textContent('#chip-fps'), 10);
  console.log(`${flipped === 'environment' && fpsAfterFlip >= 0 ? 'PASS' : 'FAIL'} camera flip restarts stream (facing=${flipped})`);
  if (flipped !== 'environment') failed = true;
  if (errors.length) { console.error('FAIL console errors:', errors); failed = true; } else console.log('PASS no console errors');
  await context.close();
}

// ---- 3) 휴대폰 세로 화면 (390x844): 레이아웃 깨짐 없이 로드/시작, 영상 크기 변화 대응 ----
{
  const context = await newCtx({ viewport: { width: 390, height: 844 }, permissions: ['camera'], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.tap('#btn-camera'); // 로그인 없이 카메라 켜고 시작
  await page.waitForFunction(() => document.querySelector('#splash').classList.contains('hidden'), null, { timeout: 10000 });
  await skipSetup(page, true);
  await page.waitForTimeout(500);
  const noHScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const controlsVisible = await page.evaluate(() => { const r = document.querySelector('#btn-start').getBoundingClientRect(); return r.bottom <= window.innerHeight && r.width > 0; });
  const rotateHint = await page.isVisible('#rotate-hint');
  console.log(`${noHScroll && controlsVisible && rotateHint ? 'PASS' : 'FAIL'} phone portrait layout (no overflow, controls visible, turn-sideways hint)`);
  if (!(noHScroll && controlsVisible && rotateHint)) failed = true;
  await page.tap('#btn-start');
  await page.waitForTimeout(600);
  const running = (await page.textContent('#btn-start')).trim() === '일시 정지';
  const aspect = await page.evaluate(() => { const c = document.querySelector('#overlay'); return c.height / c.width; });
  console.log(`${running && aspect > 0.5 ? 'PASS' : 'FAIL'} arcade runs on phone (canvas aspect ${aspect.toFixed(2)})`);
  if (!running) failed = true;
  await page.screenshot({ path: join(ROOT, 'test', 'screenshot-phone.png') });
  if (errors.length) { console.error('FAIL phone console errors:', errors); failed = true; } else console.log('PASS phone: no console errors');
  await context.close();
}

// ---- 4) 카메라 실패 진단: getUserMedia 가 NotReadableError 를 내면 진단 블록·카메라 목록·재시도가 보여야 함 ----
{
  const context = await newCtx({ viewport: { width: 1180, height: 820 }, permissions: ['camera'] });
  await context.addInitScript(() => {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let calls = 0;
    navigator.mediaDevices.getUserMedia = (c) => { calls++; if (calls <= 3) { const e = new Error('Could not start video source'); e.name = 'NotReadableError'; return Promise.reject(e); } return orig(c); };
  });
  const page = await context.newPage();
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.click('#btn-camera'); // 로그인 없이 카메라 시작 (실패 -> 진단)
  await page.waitForSelector('#splash-diag:not(.hidden)', { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#diag-info').textContent.length > 0); // 진단 내용은 비동기로 채워짐
  const errText = await page.textContent('#splash-error');
  const diag = await page.textContent('#diag-info');
  const options = await page.$$eval('#diag-camera option', (o) => o.length);
  const diagHidden = await page.$eval('#diag-info', (e) => e.classList.contains('hidden')); // 기술 정보는 화면에 안 보이고 복사로만
  const ok = errText.includes('다른 프로그램') && !errText.includes('NotReadableError') && diagHidden && diag.includes('NotReadableError') && diag.includes('시도 기록') && options >= 2;
  console.log(`${ok ? 'PASS' : 'FAIL'} camera failure shows a plain message, camera list and retry; technical details only in the copy (${options - 1} device(s), ${errText.trim().slice(0, 40)}…)`);
  if (!ok) failed = true;
  // 재시도(4번째 호출부터 성공) -> 앱 시작
  await page.click('#btn-retry-camera');
  await page.waitForFunction(() => document.querySelector('#splash').classList.contains('hidden'), null, { timeout: 10000 });
  console.log('PASS retry after failure starts the camera');
  await context.close();
}

// ---- 4-1) 카메라가 아예 없을 때: '연결된 카메라를 찾지 못했습니다.' 한 줄만, 진단 상자는 숨김 ----
{
  const context = await newCtx({ viewport: { width: 1180, height: 820 }, permissions: ['camera'] });
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { const e = new Error('Requested device not found'); e.name = 'NotFoundError'; return Promise.reject(e); };
    navigator.mediaDevices.enumerateDevices = async () => [];
  });
  const page = await context.newPage();
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.click('#btn-camera');
  await page.waitForSelector('#splash-error:not(.hidden)', { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#diag-info').textContent.length > 0); // 진단(복사용)까지 끝난 뒤
  const errText = (await page.textContent('#splash-error')).trim();
  const boxHidden = await page.$eval('#splash-diag', (e) => e.classList.contains('hidden'));
  const ok = errText === '연결된 카메라를 찾지 못했습니다.' && boxHidden;
  console.log(`${ok ? 'PASS' : 'FAIL'} no camera: one plain line, no diagnostics box (${errText}, box hidden ${boxHidden})`);
  if (!ok) failed = true;
  await context.close();
}

// ---- 4-1b) 시작 화면 두 상태 (2026-12-21): 처음 온 기기는 두 갈래 카드, 준비와 한 판을 마친 기기는 다시 온 화면 ----
{
  const context = await newCtx({ viewport: { width: 1180, height: 820 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  const fresh = await page.evaluate(() => ({ back: document.querySelector('#splash').classList.contains('is-back'), cards: [...document.querySelectorAll('.sp-btns .sp-card')].filter((b) => b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().height)), backHidden: document.querySelector('#sp-back').classList.contains('hidden'), fits: document.querySelector('#splash .sp-btns').getBoundingClientRect().bottom <= innerHeight + 1 }));
  await page.evaluate(() => {
    const t = new Date(), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    localStorage.setItem('puck-trainer.settings.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('puck-trainer.settings.v1') || '{}'), puckModel: { r: 20, g: 20, b: 20, area: 400 }, stickModel: { r: 240, g: 240, b: 240, area: 0 }, floorMode: 'auto' }));
    const d = JSON.parse(localStorage.getItem('puck-trainer.daily.v1') || '{}'); d.days = [k]; localStorage.setItem('puck-trainer.daily.v1', JSON.stringify(d));
    localStorage.setItem('puck-trainer.week.v1', JSON.stringify({ days: { [k]: { sec: 900, plays: 2, courses: 0, stars: 0, plans: 0, train: {} } }, goal: 3 }));
  });
  await page.reload();
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.click('#back-mins [data-min="30"]');
  const again = await page.evaluate(() => ({ back: document.querySelector('#splash').classList.contains('is-back'), ready: !!document.querySelector('.ready').offsetParent, mins: document.querySelectorAll('#back-mins [data-min]').length, on: document.querySelector('#back-mins [aria-checked="true"]')?.dataset.min, missions: document.querySelectorAll('#back-missions li').length, stamps: document.querySelectorAll('#back-stamps li').length, stamped: document.querySelectorAll('#back-stamps li.on').length, msg: document.querySelector('#back-week-msg').textContent, two: [...document.querySelectorAll('.sp-today .sp-wide')].map((b) => Math.round(b.getBoundingClientRect().height)), fits: document.querySelector('#sp-back .sp-main').getBoundingClientRect().bottom <= innerHeight + 1 }));
  await page.click('#btn-back-practice');
  await page.waitForFunction(() => document.querySelector('#splash').classList.contains('hidden'), null, { timeout: 10000 });
  const pending = await page.evaluate(() => window.__puckTrainer.app.pendingPractice);
  const ok = !fresh.back && fresh.backHidden && fresh.cards.length === 2 && fresh.cards[0] === fresh.cards[1] && fresh.fits
    && again.back && !again.ready && again.mins === 4 && again.on === '30' && again.missions === 3 && again.stamps === 3 && again.stamped === 1 && again.msg.includes('2번 더') && again.two[0] === again.two[1] && again.fits
    && pending === 30 && errors.length === 0;
  console.log(`${ok ? 'PASS' : 'FAIL'} start screen: a new device sees two equal camera cards; a device that set up and played sees today's practice, missions and this week, and 'start today's practice' keeps the chosen minutes through the camera start (${JSON.stringify({ fresh, again, pending, errors })})`);
  if (!ok) failed = true;
  await context.close();
}
// ---- 4-2) 카메라 없이 체험 (누구나): 손가락이 퍽, 세로 휴대폰은 세로 판, 기록·자랑 없이 '카메라로 하기' 안내 ----
{
  const context = await newCtx({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  const twoOnly = await page.evaluate(() => [...document.querySelectorAll('.ready button')].filter((b) => b.offsetParent).map((b) => b.id).join()); // 두 갈래 카드와 '카메라 없이 체험하기' 글자 링크 (2026-12-21)
  const note = await page.textContent('#trial-start');
  await page.evaluate(() => document.querySelector('#btn-mouse').click());
  await page.waitForSelector('#panel-mode:not(.hidden)');
  const started = await page.evaluate(() => ({ trial: window.__puckTrainer.app.mouseMode, splash: document.querySelector('#splash').classList.contains('hidden') }));
  await page.tap(await deckTo(page, 'arcade'));
  await page.tap('#btn-start');
  await page.waitForFunction(() => window.__puckTrainer.game.running);
  const vb = await page.locator('#view').boundingBox();
  for (const [x, y] of [[0.3, 0.7], [0.6, 0.8], [0.5, 0.75]]) { await page.touchscreen.tap(vb.x + vb.width * x, vb.y + vb.height * y); await page.waitForTimeout(80); }
  const play = await page.evaluate(() => ({ has: window.__puckTrainer.mouse.has, state: window.__puckTrainer.tracker.state, portrait: document.querySelector('#view').getBoundingClientRect().height > document.querySelector('#view').getBoundingClientRect().width }));
  await page.evaluate(() => window.__puckTrainer.game.stop('time'));
  await page.waitForSelector('#panel-result:not(.hidden)');
  await page.waitForSelector('#btn-trial-camera');
  const res = await page.evaluate(() => ({ rank: document.querySelector('#result-rank').textContent, share: document.querySelector('#result-share').classList.contains('hidden'), guest: document.querySelector('#result-guest').classList.contains('hidden') }));
  const ok = twoOnly === 'btn-camera,btn-remote,btn-mouse,btn-start-room' && note.includes('기록은 안 남아요') && started.trial && started.splash && play.has && play.state !== 'lost' && play.portrait
    && res.rank.includes('체험 기록은 저장되지 않아요') && res.share && res.guest && errors.length === 0;
  console.log(`${ok ? 'PASS' : 'FAIL'} camera-free trial: anyone can start it, a finger moves the puck on a portrait board, the result offers the camera instead of saving or sharing (${JSON.stringify({ ...started, ...play, ...res, errors })})`);
  if (!ok) failed = true;
  // 카메라로 하기 -> 첫 화면으로 돌아옴 (체험 끝)
  await Promise.all([page.waitForNavigation(), page.tap('#btn-trial-camera')]);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  const back = await page.evaluate(() => !window.__puckTrainer.app.mouseMode && !document.querySelector('#splash').classList.contains('hidden'));
  console.log(`${back ? 'PASS' : 'FAIL'} 'play with camera' after a trial goes back to the start screen`);
  if (!back) failed = true;
  await context.close();
}

// ---- 5) 영어 화면 + 커뮤니티: 언어 전환, 코스 도전 -> 기록 게시판 -> 기록 갱신 공유, 코스·기록 글쓰기 ----
{
  const context = await newCtx({ locale: 'en-US', viewport: { width: 1180, height: 820 }, permissions: ['camera'], deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ok = (cond, name, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); if (!cond) failed = true; };
  const tick = (ms = 80) => page.waitForTimeout(ms);
  // 화면에 남아 있는 한국어 (사용자가 쓴 글 data-ugc 제외)
  const leftover = () => page.evaluate(() => {
    const H = /[ㄱ-ㆎ가-힣]/, out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.nodeType === 3 ? n.parentElement : n;
      if (el.closest('[data-ugc], script, style')) continue;
      if (n.nodeType === 3) { if (H.test(n.nodeValue)) out.push(n.nodeValue.trim().slice(0, 60)); }
      else for (const a of ['placeholder', 'title', 'aria-label', 'data-label']) if (H.test(n.getAttribute(a) || '')) out.push(`@${a}=${n.getAttribute(a)}`);
    }
    return out;
  });
  // 언어별 주소: 첫 주소(/)는 영어 브라우저에서도 한국어 (검색엔진이 한국어 페이지를 보도록) + 'English version' 안내
  await page.goto(`${base}/play/index.html`);
  await tick();
  const root = await page.evaluate(() => ({ lang: document.documentElement.lang, cam: document.querySelector('#btn-camera .t').textContent, hint: !document.querySelector('#lang-hint').classList.contains('hidden'), href: document.querySelector('#lang-hint a').getAttribute('href') }));
  ok(root.lang === 'ko' && root.cam === '이 기기 카메라로 시작' && root.hint && root.href === '/en/play/', 'the first address stays Korean for an English browser and shows an English version link', JSON.stringify(root));
  await page.goto(`${base}/en/play/`);
  await tick();
  const first = await page.evaluate(() => ({ lang: document.documentElement.lang, lead: document.querySelector('.ready-h').textContent, cam: document.querySelector('#btn-camera .t').textContent, ph: document.querySelector('#auth-id').placeholder, on: document.querySelector('.lang-row [data-lang].active')?.dataset.lang, visible: !!document.querySelector('.lang-row [data-lang="ko"]').offsetParent, title: document.title, hint: !document.querySelector('#lang-hint').classList.contains('hidden') }));
  ok(first.lang === 'en' && /right at home/.test(first.lead) && first.cam === "Start with this device's camera" && first.ph === 'e.g. puckking07' && first.on === 'en' && first.visible && /^Puck Dribble Trainer/.test(first.title) && !first.hint, 'the English address /en/ opens in English with language buttons on the first screen', JSON.stringify(first));
  await Promise.all([page.waitForURL((u) => new URL(u).pathname === '/play/'), page.click('.lang-row [data-lang="ko"]')]); await tick();
  const ko = await page.evaluate(() => ({ path: location.pathname, lang: document.documentElement.lang, lead: document.querySelector('.ready-h').textContent, cam: document.querySelector('#btn-camera .t').textContent, tab: document.querySelector('.auth-tabs .tab[data-tab="register"]').textContent, hint: !document.querySelector('#lang-hint').classList.contains('hidden') }));
  ok(ko.lang === 'ko' && ko.lead.includes('하키 연습') && ko.cam === '이 기기 카메라로 시작' && ko.tab === '회원가입' && !ko.hint, '한국어 button goes to the Korean address (no hint once chosen)', JSON.stringify(ko));
  await Promise.all([page.waitForURL((u) => new URL(u).pathname === '/en/play/'), page.click('.lang-row [data-lang="en"]')]); await tick();
  await page.reload(); await tick();
  ok(await page.evaluate(() => location.pathname === '/en/play/' && document.documentElement.lang === 'en' && document.querySelector('#btn-camera .t').textContent === "Start with this device's camera"), 'English address stays English after reload');
  await page.goto(`${base}/play/index.html?c=ace1-2345`);
  await page.waitForURL((u) => new URL(u).pathname === '/en/play/'); await tick();
  ok(await page.evaluate(() => document.documentElement.lang === 'en' && window.__puckTrainer.app.invite === 'ACE12345'), 'a remembered English choice opens the English address (invite code kept)');
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.evaluate(() => { const a = window.__puckTrainer.account; a._putCode('ACE12345', { type: 'one' }); a._putCode('TEAMBETA', { type: 'beta', maxUses: 0 }); });
  await openReg(page);
  await regStep(page, 1);
  await page.fill('#auth-age', '25'); await page.fill('#auth-id', 'aceplayer'); await page.fill('#auth-pin', 'ace12345'); await page.fill('#auth-pin2', 'ace12345'); // 가입 코드 없이 (2026-12-05 부터 누구나 무료 가입)
  await regStep(page, 2);
  await page.fill('#auth-nick', 'Ace'); await page.selectOption('#auth-country', 'US'); await page.fill('#auth-team', 'Blades');
  await page.click('#auth-stick [data-stick="R"]');
  await regStep(page, 3);
  await page.evaluate(() => document.querySelector('#auth-form').requestSubmit());
  await page.waitForSelector('#auth-logged:not(.hidden)'); await tick();
  const who = await page.textContent('#auth-who');
  ok(/Ace/.test(who) && /USA/.test(who) && /Adult \(age 25\)/.test(who) && /Member No\.0001/.test(who) && /Right/.test(who), 'profile line is shown in English (incl. stick)', who.trim());
  ok((await leftover()).length === 0, 'no Korean left on the English first screen', JSON.stringify(await leftover()));
  await page.click('#btn-camera');
  await page.waitForFunction(() => window.__puckTrainer.app.started && window.__puckTrainer.app.lastVision, null, { timeout: 15000 });
  // 시작 준비(플레이 공간 -> 퍽 등록 -> 스틱 등록) 화면도 영어. 스틱 없이 Esc 로 끝내면 뜨는 안내도
  await page.waitForSelector('#area-step:not(.hidden)', { timeout: 8000 }); await tick(150);
  const setupLeft = await leftover();
  await page.evaluate(() => { window.__puckTrainer.settings.puckModel = { r: 20, g: 24, b: 39, area: 60 }; });
  await page.click('#area-done'); await page.waitForSelector('#setup-bar:not(.hidden)'); await tick(150);
  setupLeft.push(...(await leftover()));
  await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick'); await tick(150);
  setupLeft.push(...(await leftover()));
  await page.keyboard.press('Escape'); await page.waitForSelector('#panel-mode:not(.hidden)'); await tick(150);
  setupLeft.push(...(await leftover()));
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  ok(setupLeft.length === 0, 'start setup screens are in English', JSON.stringify(setupLeft));
  await page.evaluate(() => { window.__puckTrainer.settings.autoStart = false; });
  await tick(300);
  // 모든 패널을 열어 남은 한국어가 없는지 확인
  const left = [];
  for (const [btn, panel] of [['#btn-mode', 'panel-mode'], ['#btn-settings', 'panel-settings'], ['#btn-calib', 'panel-calib'], ['#btn-rank', 'panel-rank'], ['#btn-me', 'panel-me']]) {
    await more(page, btn); await page.waitForSelector(`#${panel}:not(.hidden)`); await tick(panel === 'panel-me' ? 600 : 150); // 내 정보는 기록·순위를 불러온 뒤
    left.push(...(await leftover()));
    if (panel === 'panel-mode') await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden')); else await page.click(`[data-close="${panel}"]`);
  }
  const hud = await page.evaluate(() => ({ mode: document.querySelector('#hud-mode').textContent, start: document.querySelector('#btn-start').textContent, ctl: [...document.querySelectorAll('#controls .btn')].map((b) => b.textContent).join('|') }));
  ok(left.length === 0 && /^Arcade/.test(hud.mode) && hud.start === 'Start' && hud.ctl === 'Pick a game|Settings|Start|More|Fit the floor|Register puck & stick|Play with camera|Ranking|My info|Settings|Full screen', 'stage, HUD and every panel are in English', JSON.stringify({ left, hud }));

  // ---- 커뮤니티: 9번 칸 ----
  await page.click('#btn-mode'); await page.waitForSelector('#panel-mode:not(.hidden)');
  await page.click('#btn-mode-community');
  await page.waitForSelector('#panel-community:not(.hidden)'); await page.waitForSelector('#comm-list .post');
  const feed = await page.evaluate(() => ({ over: !document.querySelector('#panel-mode').classList.contains('hidden') && document.querySelector('#panel-community').contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)), n: document.querySelectorAll('#comm-list .post').length, titles: [...document.querySelectorAll('#comm-list .post h3')].map((h) => h.textContent), svg: document.querySelectorAll('#comm-list .course-svg').length, note: document.querySelector('#comm-note').textContent }));
  ok(feed.over && feed.n === 3 && feed.titles.includes('Side-to-side wide') && feed.svg === 3 && /this device only/.test(feed.note), 'community opens over the picker with starter courses', JSON.stringify(feed.titles));
  ok((await leftover()).length === 0, 'community panel is in English', JSON.stringify(await leftover()));
  // 코스 도전: 불러오기 -> 자유 연습
  await page.click('#comm-list .post[data-id="starter-wide"] [data-act="practice"]');
  await tick(200);
  const ch = await page.evaluate(() => { const t = window.__puckTrainer; return { closed: document.querySelector('#panel-community').classList.contains('hidden'), mode: t.game.mode.id, pts: t.game.course.points.length, cycles: t.game.course.cycles, id: t.app.challenge?.id, hud: document.querySelector('#hud-instruction').textContent, toast: document.querySelector('#toast').textContent }; });
  ok(ch.closed && ch.mode === 'free' && ch.pts === 2 && ch.cycles === 10 && ch.id === 'starter-wide' && /^Challenge: Side-to-side wide/.test(ch.hud) && /Challenge: 'Side-to-side wide'/.test(ch.toast), 'practice loads the shared course as a challenge', JSON.stringify(ch));
  // 완주: 마지막 한 사이클만 실제로 돌고 나머지는 기록을 채워 둔다
  const toUV = (p) => page.evaluate(([x, y]) => { const g = window.__puckTrainer.game; const t = window.__puckTrainer.tracker; const v = g.plane.flip ? 1 - y : y; const orig = Object.getPrototypeOf(t).update; t.update = function (m, now) { return orig.call(this, { u: x, v }, now); }; }, p);
  const finish = async (lapTimes) => {
    const pts = await page.evaluate(() => window.__puckTrainer.game.course.points);
    await toUV([0.5, 0.95]);
    await page.click('#btn-start'); await tick(300);
    await page.evaluate((lt) => { const g = window.__puckTrainer.game; g.stats.laps = lt.length; g.stats.lapTimes = lt; }, lapTimes);
    // 느린 기계에서는 점 하나를 놓칠 수 있다: 결과가 안 뜨면 한 바퀴 더 (최대 3번)
    for (let k = 0; k < 3; k++) {
      for (const p of pts) { await toUV([p.x, p.y]); await tick(k ? 700 : 450); }
      if (await page.isVisible('#panel-result:not(.hidden)')) break;
    }
    await page.waitForSelector('#panel-result:not(.hidden)');
    await page.waitForSelector('#result-share:not(.hidden)', { state: 'attached' }); // 기록 남기기 안 (접혀 있음)
    await page.evaluate(() => { delete window.__puckTrainer.tracker.update; });
    return page.evaluate(() => ({ msg: document.querySelector('#result-share .share-msg').textContent.replace(/\s+/g, ' ').trim(), btn: document.querySelector('#btn-share')?.textContent }));
  };
  const run1 = await finish(Array(9).fill(4));
  ok(/First record!/.test(run1.msg) && /first record holder/.test(run1.msg) && run1.btn === 'View record board', 'finishing a challenge puts the first record on the board', JSON.stringify(run1));
  await openKeep(page); await page.click('#btn-share');
  await page.waitForSelector('#panel-community:not(.hidden)'); await tick(200);
  const board1 = await page.evaluate(() => ({ resultHidden: document.querySelector('#panel-result').classList.contains('hidden'), selected: document.querySelector('#comm-list .post.selected')?.dataset.id, count: document.querySelector('#comm-detail .detail-count')?.textContent.replace(/\s+/g, ' ').trim(), rows: [...document.querySelectorAll('#comm-detail .detail-board li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim()) }));
  ok(board1.resultHidden && board1.selected === 'starter-wide' && /^1\s*challenged$/.test(board1.count) && board1.rows.length === 1 && /^1\s*Ace\s*avg \d\.\ds\s*best \d\.\ds$/.test(board1.rows[0]), 'record board opens on the right with the holder', JSON.stringify(board1));
  // 글을 다시 누르면 선택 해제, 또 누르면 다시 상위 5위
  await page.click('#comm-list .post[data-id="starter-wide"] h3'); await tick(100);
  const unsel = await page.evaluate(() => ({ sel: document.querySelectorAll('#comm-list .post.selected').length, empty: document.querySelector('#comm-detail .detail-empty')?.textContent }));
  await page.click('#comm-list .post[data-id="starter-wide"] h3'); await tick(100);
  const resel = await page.evaluate(() => document.querySelectorAll('#comm-detail .detail-board li').length);
  ok(unsel.sel === 0 && /Tap a post to see/.test(unsel.empty || '') && resel === 1, 'tapping a post toggles its top 5 panel', JSON.stringify({ unsel, resel }));
  // 다른 선수가 같은 코스로 기록을 갈아치움
  await page.evaluate(async () => { const a = window.__puckTrainer.account; a.logout(); await a.register({ loginId: 'beeplayer', password: 'bee12345', nick: 'Bee', country: 'CA', team: 'Hive', age: 12, guardian: true, code: 'TEAMBETA' , stick: 'L' }); });
  await page.click('#comm-list .post[data-id="starter-wide"] [data-act="practice"]'); await tick(200);
  const holder = await page.evaluate(() => window.__puckTrainer.app.challenge.holder);
  const run2 = await finish(Array(9).fill(1));
  ok(holder.nick === 'Ace' && /New record!/.test(run2.msg) && /Record beaten: Ace avg \d\.\ds → \d\.\ds/.test(run2.msg) && run2.btn === 'Share new record', 'a faster player beats the record and can share it', JSON.stringify(run2));
  await openKeep(page); await page.click('#btn-share');
  await page.waitForSelector('#comm-form:not(.hidden)');
  const draft = await page.evaluate(() => ({ title: document.querySelector('#comm-title').value, typeHidden: document.querySelector('#comm-type').classList.contains('hidden'), pv: document.querySelector('#comm-preview').textContent.replace(/\s+/g, ' ').trim(), off: document.querySelector('#comm-submit').disabled }));
  await page.fill('#comm-body', 'Who is next?');
  await page.click('#comm-submit'); await tick(250);
  const beat = await page.evaluate(() => { const p = document.querySelector('#comm-list .post'); return { cls: p.className, tag: p.querySelector('.post-tag').textContent, head: p.querySelector('.post-head').textContent.replace(/\s+/g, ' '), beat: p.querySelector('.beat-line').textContent.replace(/\s+/g, ' ').trim(), formHidden: document.querySelector('#comm-form').classList.contains('hidden'), n: document.querySelectorAll('#comm-list .post').length, board: [...document.querySelectorAll('#comm-detail .detail-board li b')].map((b) => b.textContent).join('>') }; });
  ok(draft.title === 'Side-to-side wide: new record!' && draft.typeHidden && !draft.off && /Record beaten:\s*Ace/.test(draft.pv) && /post-beat/.test(beat.cls) && beat.tag === 'New record' && /Bee/.test(beat.head) && /Record beaten:\s*Ace\s*avg \d\.\ds → \d\.\ds/.test(beat.beat) && beat.formHidden && beat.n === 4 && beat.board === 'Bee>Ace',
    'record-beating post is published and the board order changes', JSON.stringify({ draft, beat }));
  // 내 코스 공유 (현재 코스 + 내 기록)
  await page.click('#comm-write'); await page.waitForSelector('#comm-form:not(.hidden)');
  const pv = await page.evaluate(() => ({ active: document.querySelector('#comm-type .active')?.dataset.type, pv: document.querySelector('#comm-preview').textContent.replace(/\s+/g, ' ').trim() }));
  await page.fill('#comm-title', 'My wide course'); await page.click('#comm-submit'); await tick(150);
  const needBody = await page.evaluate(() => ({ err: document.querySelector('#comm-error').textContent, hidden: document.querySelector('#comm-error').classList.contains('hidden') }));
  await page.fill('#comm-body', 'Builds reach on the backhand side.'); await page.click('#comm-submit'); await tick(250);
  const mine = await page.evaluate(() => { const p = document.querySelector('#comm-list .post'); return { title: p.querySelector('h3').textContent, body: p.querySelector('.post-body').textContent, row: document.querySelector('#comm-detail .detail-board li')?.textContent.replace(/\s+/g, ' ').trim(), del: !!p.querySelector('[data-act="delete"]'), stored: JSON.parse(localStorage.getItem('puck-trainer.community.v1')).length }; });
  ok(pv.active === 'course' && /2 points, 10 cycles/.test(pv.pv) && /My record, avg \d\.\ds, best/.test(pv.pv) && !needBody.hidden && /Describe what practicing/.test(needBody.err) && mine.title === 'My wide course' && /backhand/.test(mine.body) && /^1\s*Bee\s*Author\s*avg/.test(mine.row) && mine.del && mine.stored === 5,
    'sharing my course posts the note and my cycle record', JSON.stringify({ pv, needBody, mine }));
  // 응원 + 삭제(두 번 눌러야 삭제)
  await page.click('#comm-list .post [data-act="cheer"]'); await tick(150);
  const cheers = await page.textContent('#comm-list .post [data-act="cheer"] span');
  await page.click('#comm-list .post [data-act="delete"]'); await tick(50);
  const sure = await page.textContent('#comm-list .post [data-act="delete"]');
  await page.click('#comm-list .post [data-act="delete"]'); await tick(200);
  const afterDel = await page.evaluate(() => [...document.querySelectorAll('#comm-list .post h3')].map((h) => h.textContent));
  ok(cheers === '1' && sure === 'Really delete?' && afterDel.length === 4 && !afterDel.includes('My wide course'), 'cheer and two-step delete', JSON.stringify({ cheers, sure, afterDel }));
  // 코스를 고치면 도전 해제
  await page.click('[data-close="panel-community"]');
  await page.click('#cycles-inc'); await tick(100);
  const cancelled = await page.evaluate(() => ({ ch: window.__puckTrainer.app.challenge, toast: document.querySelector('#toast').textContent }));
  ok(cancelled.ch === null && /challenge was cancelled/.test(cancelled.toast), 'changing the course cancels the challenge', cancelled.toast);
  // 기록 자랑: 아케이드를 끝까지 -> 결과 화면에서 공유 -> '나도 연습하기'
  // 점수 기준 통일(364f47e) 뒤로 글·도전 기록에는 원점수(1230·1500·900)가 저장되고, 화면에는 환산 점수(660·805·483, 2026-12-19 새 랭킹부터 아케이드는 배율 1이라 1230·1500·900 그대로)가 보인다
  const playArcade = async (score) => {
    await page.click('#btn-start'); await tick(300);
    await page.evaluate((s) => { const g = window.__puckTrainer.game; g.score = s; if (g.arcade) g.arcade.score = s; g.stop('time'); }, score);
    await page.waitForSelector('#result-share:not(.hidden)', { state: 'attached' }); // 기록 남기기 안 (접혀 있음)
    await tick(200); // 도전 기록 등록(비동기) 결과까지
    return page.evaluate(() => ({ msg: document.querySelector('#result-share .share-msg').textContent.replace(/\s+/g, ' ').trim(), btn: document.querySelector('#btn-share')?.textContent, btn2: document.querySelector('#btn-share-2')?.textContent }));
  };
  const bragPosts = () => page.evaluate(() => JSON.parse(localStorage.getItem('puck-trainer.community.v1')).filter((p) => p.type === 'record').map((p) => ({ id: p.id, uid: p.uid, score: p.score, age: p.age, cheers: (p.cheers || []).length, records: (p.records || []).map((r) => `${r.nick}:${r.score}`) })));
  await page.click('#btn-mode'); await page.waitForSelector('#panel-mode:not(.hidden)');
  await page.click(await deckTo(page, 'arcade')); await tick(100);
  const shareBtn = (await playArcade(1230)).btn;
  await openKeep(page); await page.click('#btn-share'); await page.waitForSelector('#comm-form:not(.hidden)'); await tick(150);
  const recPv = await page.evaluate(() => ({ active: document.querySelector('#comm-type .active')?.dataset.type, pv: document.querySelector('#comm-preview').textContent.replace(/\s+/g, ' ').trim(), replace: !!document.querySelector('#comm-preview .replace-note'), submit: document.querySelector('#comm-submit').textContent }));
  await page.fill('#comm-title', 'Finally!'); await page.click('#comm-submit'); await tick(250);
  const rec = await page.evaluate(() => { const p = document.querySelector('#comm-list .post'); return { cls: p.className, score: p.querySelector('.post-score b').textContent, sub: p.querySelector('.post-score span').textContent, act: p.querySelector('.post-foot [data-act="mode"]').textContent, sum: p.querySelector('.post-sum').textContent.replace(/\s+/g, ' ').trim(), detail: document.querySelector('#comm-detail .detail-rule')?.textContent.replace(/\s+/g, ' ').trim() }; });
  ok(shareBtn === 'Share record' && recPv.active === 'record' && /Arcade, 1 min/.test(recPv.pv) && !recPv.replace && recPv.submit === 'Post' && /post-record/.test(rec.cls) && rec.score === '1230' && rec.sub === 'Arcade, 1 min' && rec.act === 'Try it too'
    && /^0 challenged\s*#1\s*Bee\s*1230 pts\s*Age 12 & under\s*Top 5 ›$/.test(rec.sum) && /^Only age 12 and under get on the board/.test(rec.detail || ''),
  'record brag from the result screen shows challengers, leader and age limit', JSON.stringify({ shareBtn, recPv, rec }));
  // 종류 거르기
  await page.click('#comm-filter [data-filter="course"]'); await tick(200);
  const onlyCourses = await page.evaluate(() => [...document.querySelectorAll('#comm-list .post')].every((p) => p.classList.contains('post-course')) && document.querySelectorAll('#comm-list .post').length === 3);
  await page.click('#comm-filter [data-filter="record"]'); await tick(200);
  const onlyRecords = await page.evaluate(() => document.querySelectorAll('#comm-list .post').length === 2 && !document.querySelector('#comm-list .post.post-course'));
  await page.click('#comm-filter [data-filter="all"]'); await tick(200);
  // 모드 거르기: 아케이드만 / 자유 연습(코스) / 다시 모든 모드
  const modeOpts = await page.evaluate(() => [...document.querySelectorAll('#comm-mode option')].map((o) => o.textContent));
  await page.selectOption('#comm-mode', 'arcade'); await tick(200);
  const arcadeOnly = await page.evaluate(() => [...document.querySelectorAll('#comm-list .post h3')].map((h) => h.textContent));
  await page.selectOption('#comm-mode', 'figure8'); await tick(200);
  const dodgeEmpty = await page.evaluate(() => document.querySelectorAll('#comm-list .post').length === 0 && !!document.querySelector('#comm-list .comm-empty'));
  await page.selectOption('#comm-mode', 'free'); await tick(200);
  const freeN = await page.evaluate(() => [...document.querySelectorAll('#comm-list .post')].filter((p) => !p.classList.contains('post-record')).length + document.querySelectorAll('#comm-list .post-record').length * 100);
  await page.selectOption('#comm-mode', ''); await tick(200);
  ok(onlyCourses && onlyRecords && modeOpts[0] === 'All modes' && modeOpts.includes('Arcade') && arcadeOnly.join() === 'Finally!' && dodgeEmpty && freeN === 4,
    'community filters by kind and by game mode', JSON.stringify({ onlyCourses, onlyRecords, modeOpts, arcadeOnly, dodgeEmpty, freeN }));
  // 응원 많은 순
  await page.click('#comm-list .post[data-id="starter-wide"] [data-act="cheer"]'); await tick(200);
  await page.click('#comm-sort [data-sort="cheers"]'); await tick(200);
  const byCheers = await page.evaluate(() => ({ first: document.querySelector('#comm-list .post')?.dataset.id, active: document.querySelector('#comm-sort .active')?.dataset.sort }));
  await page.click('#comm-sort [data-sort="recent"]'); await tick(200);
  const byRecent = await page.evaluate(() => document.querySelector('#comm-list .post h3')?.textContent);
  ok(byCheers.first === 'starter-wide' && byCheers.active === 'cheers' && byRecent === 'Finally!', 'community sorts by most cheers and back to newest', JSON.stringify({ byCheers, byRecent }));
  // 내 자랑 글로 '나도 연습하기' -> 같은 모드로 바뀌고, 내 글이라 도전 기록에는 오르지 않음
  await page.evaluate(() => { window.__puckTrainer.game.setMode('wide'); });
  const bragId = (await bragPosts())[0].id;
  await page.click(`#comm-list .post[data-id="${bragId}"] .post-foot [data-act="mode"]`); await tick(150);
  const took = await page.evaluate(() => ({ mode: window.__puckTrainer.game.mode.id, closed: document.querySelector('#panel-community').classList.contains('hidden'), toast: document.querySelector('#toast').textContent, hud: document.querySelector('#hud-instruction').textContent }));
  ok(took.mode === 'arcade' && took.closed && /^Arcade, 1 min\. Beat 1230 points! Your own post/.test(took.toast) && /Challenge: Bee, 1230 pts/.test(took.hud), '"Try it too" switches to the same mode and time', JSON.stringify(took));
  // 기록 자랑은 모드마다 하나: 더 높은 점수로 다시 자랑하면 그 글이 바뀐다 (응원은 그대로)
  const own = await playArcade(1500);
  await openKeep(page); await page.click('#btn-share'); await page.waitForSelector('#comm-form:not(.hidden)'); await tick(300);
  const replPv = await page.evaluate(() => ({ note: document.querySelector('#comm-preview .replace-note')?.textContent.replace(/\s+/g, ' ').trim(), submit: document.querySelector('#comm-submit').textContent }));
  await page.fill('#comm-title', 'Even better'); await page.click('#comm-submit'); await tick(300);
  const replaced = { toast: await page.textContent('#toast'), posts: await bragPosts(), first: await page.evaluate(() => document.querySelector('#comm-list .post h3').textContent) };
  ok(/your own brag/.test(own.msg) && own.btn === 'Share record' && /^You already have a brag for this mode Finally! 1230 pts/.test(replPv.note || '') && replPv.submit === 'Replace my brag'
    && /Brag updated with the new record/.test(replaced.toast) && replaced.posts.length === 1 && replaced.posts[0].id === bragId && replaced.posts[0].score === 1500 && replaced.posts[0].cheers === 0 && replaced.first === 'Even better',
  'only one brag per mode: posting again replaces it', JSON.stringify({ own, replPv, replaced }));
  // 나이 규칙: 글쓴이(12세)보다 많은 선수는 플레이만, 같거나 어린 선수만 도전 기록에 오른다
  await page.evaluate(async () => { const a = window.__puckTrainer.account; a.logout(); await a.register({ loginId: 'oldplayer', password: 'old12345', nick: 'Old', country: 'US', team: 'Elders', age: 30, code: 'TEAMBETA' , stick: 'L' }); });
  await page.click(`#comm-list .post[data-id="${bragId}"] .post-foot [data-act="mode"]`); await tick(150);
  const oldToast = await page.textContent('#toast');
  const oldRun = await playArcade(2000);
  await page.evaluate(async () => { const a = window.__puckTrainer.account; a.logout(); await a.register({ loginId: 'kidplayer', password: 'kid12345', nick: 'Kid', country: 'KR', team: 'Cubs', age: 10, guardian: true, code: 'TEAMBETA' , stick: 'L' }); });
  await openKeep(page); await page.click('#btn-share-2'); await page.waitForSelector('#panel-community:not(.hidden)'); await tick(200);
  await page.click(`#comm-list .post[data-id="${bragId}"] .post-foot [data-act="mode"]`); await tick(150);
  const kidRun = await playArcade(900);
  await openKeep(page); await page.click('#btn-share-2'); await page.waitForSelector('#panel-community:not(.hidden)'); await tick(250);
  const board = await page.evaluate((id) => ({
    selected: document.querySelector('#comm-list .post.selected')?.dataset.id,
    count: document.querySelector('#comm-detail .detail-count')?.textContent.replace(/\s+/g, ' ').trim(),
    rows: [...document.querySelectorAll('#comm-detail .detail-board li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim()),
    me: document.querySelector('#comm-detail .detail-board li.me b')?.textContent,
    sum: document.querySelector(`#comm-list .post[data-id="${id}"] .post-sum .cnt`)?.textContent,
  }), bragId);
  const stored = (await bragPosts())[0];
  ok(/Records only for age 12 and under/.test(oldToast) && /only players aged 12 and under get on this board \(you: 30\)/.test(oldRun.msg) && oldRun.btn2 === 'View challenge board'
    && /Challenge board #2 of 2/.test(kidRun.msg) && board.selected === bragId && /^1\s*challenged$/.test(board.count) && board.rows.length === 2
    && /^1\s*Bee\s*Author\s*1500 pts$/.test(board.rows[0]) && /^2\s*Kid\s*900 pts$/.test(board.rows[1]) && board.me === 'Kid' && board.sum === '1 challenged' && stored.records.join() === 'Kid:900',
  'age rule: older players only practice, younger players get on the top 5', JSON.stringify({ oldToast, oldRun, kidRun, board, stored }));
  await page.click('[data-close="panel-community"]');
  // 글쓰기는 로그인 필요
  await page.evaluate(() => window.__puckTrainer.account.logout());
  await page.click('#btn-mode'); await page.click('#btn-mode-community'); await page.waitForSelector('#panel-community:not(.hidden)'); await tick(150);
  await page.click('#comm-write'); await tick(100);
  const guest = await page.evaluate(() => ({ form: document.querySelector('#comm-form').classList.contains('hidden'), toast: document.querySelector('#toast').textContent, note: document.querySelector('#comm-note').textContent }));
  ok(guest.form && /Log in to post/.test(guest.toast) && /Log in to post or submit records/.test(guest.note), 'guests can read but must log in to post', guest.toast);
  await page.screenshot({ path: join(ROOT, 'test', 'screenshot-community.png') });
  const miss = await page.evaluate(() => [...window.__puckTrainer.i18n.missing]);
  ok(miss.length === 0, 'no untranslated text was shown during the English session', JSON.stringify(miss));
  if (errors.length) { console.error('FAIL console errors:', errors); failed = true; } else console.log('PASS no console errors (English + community)');
  await context.close();
}

// ---- 6) 검색엔진·AI 검색용 파일: 최신인지, 페이지마다 검색 정보, 안내 페이지가 오류 없이 열리는지 ----
{
  const { checkSite } = await import('./site-check.mjs');
  const r = await checkSite();
  r.logs.forEach((l) => console.log(l));
  if (!r.ok) failed = true;
  const ctx = await newCtx({ viewport: { width: 1100, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const seen = [], broken = [];
  for (const p of ['/guide/', '/games/', '/faq/', '/en/guide/', '/en/games/', '/en/faq/', '/404.html']) {
    const res = await page.goto(`${base}${p}`);
    const info = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')), font: getComputedStyle(document.body).fontFamily }));
    seen.push(`${p}:${res.status()}:${info.h1.slice(0, 18)}`);
    for (const l of new Set(info.links)) { const r2 = await page.request.get(`${base}${l}`); if (r2.status() !== 200) broken.push(`${p} -> ${l} ${r2.status()}`); }
    if (res.status() !== 200 || !info.h1 || !/Poppins|Noto Sans KR/.test(info.font)) broken.push(`${p} ${res.status()} ${info.h1}`);
  }
  console.log(`${broken.length || errors.length ? 'FAIL' : 'PASS'} guide pages open without errors and every internal link works (${seen.join(' · ')})${broken.length ? ' ' + JSON.stringify(broken) : ''}${errors.length ? ' errors: ' + JSON.stringify(errors) : ''}`);
  if (broken.length || errors.length) failed = true;
  await ctx.close();
}

// ---- 6-1) 게임 소개 페이지의 체험 상자 (src/hub-demo.js): 게임 고르기 단추, 고른 게임의 진짜 1위 줄과 '1위 탈환하러 가기' 도전 링크 (src/week-top.js readGameTop) ----
{
  const errors = [];
  const watch = (pg) => { pg.on('pageerror', (e) => errors.push(e.message)); };
  const bar = (pg) => pg.evaluate(() => { const t = document.querySelector('[data-try-top]'), go = document.querySelector('[data-try-go]');
    return { state: t.dataset.state, rec: document.querySelector('.h-try-rec').textContent, lv: document.querySelector('[data-top-lv]').hidden ? '' : document.querySelector('[data-top-lv]').textContent,
      go: go.getAttribute('href'), text: go.textContent, pressed: document.querySelector('.h-try-modes [aria-pressed="true"]')?.dataset.mode,
      tabs: [...document.querySelectorAll('.h-try-modes button')].filter((b) => b.offsetParent).map((b) => b.dataset.mode).join(','), free: document.querySelector('.h-try-modes [data-mode="free"]').hidden }; });
  const settled = (pg, st) => pg.waitForFunction((x) => { const s = document.querySelector('[data-try-top]')?.dataset.state; return x ? s === x : s && s !== 'loading'; }, st, { timeout: 8000 }).catch(() => {});
  // Firebase 설정이 없으면(이 시험): 1위를 모르니 기록 없이 '게임 시작하기'와 그 게임의 도전 링크
  const ctx1 = await newCtx({ viewport: { width: 1366, height: 800 } });
  const p1 = await ctx1.newPage(); watch(p1);
  await p1.goto(`${base}/games/`);
  await settled(p1);
  const noFb = await bar(p1);
  // 판마다 1위 하나씩 -> 보이는 점수(난이도 배율)가 가장 큰 기록
  const pick = await p1.evaluate(async () => {
    const m = await import('/src/week-top.js'), g = await import('/src/game.js');
    const docs = [{ nick: 'easyone', number: 3, team: 'A', score: 300 }, { nick: 'midone', score: 260 }, { nick: 'hardone', number: 9, team: 'B', score: 250 }];
    const lv = m.topLevels('arcade'), shown = lv.map((l, i) => g.shownScore(g.rankKey('arcade', 60, false, l), docs[i].score));
    const best = shown.indexOf(Math.max(...shown));
    return { arc: m.pickGameTop('arcade', docs, '선수'), want: { level: lv[best], score: shown[best] }, wide: m.pickGameTop('wide', [{ nick: 'w', score: 300 }], '선수'),
      none: m.pickGameTop('figure8', [null, null, null], '선수'), lv: [lv.join(','), m.topLevels('quick').join(',')] };
  });
  await ctx1.close();
  // 1위 기록이 있을 때 (readGameTop 만 가짜로): 아케이드 = 어려움 판 187점, 8자 드리블 = 기록 없음, 퀵 핸즈 = 못 읽음, 반응 타겟 = 보통 판 42점
  const STUB = `export * from '/src/week-top.js?real';
const FIX = { arcade: { who: '테스트선수 #7', team: '테스트 팀', score: 187, level: 'hard' }, figure8: null, reaction: { who: '예시 #1', team: '', score: 42, level: 'normal' } };
export async function readGameTop(id) { if (id === 'quick') throw new Error('offline'); return id in FIX ? FIX[id] : { who: '예시 #2', team: '', score: 99, level: 'normal' }; }`;
  const ctx2 = await newCtx({ viewport: { width: 1366, height: 800 } });
  await ctx2.route(/\/src\/week-top\.js$/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: STUB }));
  const p2 = await ctx2.newPage(); watch(p2);
  await p2.goto(`${base}/games/`);
  await settled(p2, 'top');
  const top = await bar(p2);
  await p2.click('.h-try-modes [data-mode="figure8"]'); await settled(p2, 'none');
  const none = await bar(p2);
  await p2.click('.h-try-modes [data-mode="quick"]'); await settled(p2, 'fail');
  const fail = await bar(p2);
  await p2.click('[data-try-mode="free"]'); await settled(p2, 'free');
  const free = await bar(p2);
  // 한 판 끝: 반응 타겟(20초)을 내 마우스로 -> 끝난 화면에 이 게임 1위 한 줄, '다음 게임: 자유 연습', 아래 단추가 빛남(.is-ended). 다음 게임을 누르면 자유 연습으로 바로 한 판
  await p2.click('.h-try-modes [data-mode="reaction"]'); await settled(p2, 'top');
  await p2.evaluate(() => document.querySelector('#try').scrollIntoView({ block: 'center' }));
  await p2.click('[data-try-start]');
  await p2.waitForFunction(() => !document.querySelector('[data-try-end]').hidden, null, { timeout: 30000 }).catch(() => {});
  const end = await p2.evaluate(() => ({ shown: !document.querySelector('[data-try-end]').hidden, vs: document.querySelector('[data-try-vs]').hidden ? '' : document.querySelector('[data-try-vs]').textContent,
    next: document.querySelector('[data-try-next]').textContent, ended: document.querySelector('#try').classList.contains('is-ended'), go: document.querySelector('[data-try-go]').getAttribute('href') }));
  await p2.click('[data-try-next]'); await p2.waitForTimeout(400);
  const after = await p2.evaluate(() => ({ playing: document.querySelector('#try').classList.contains('is-playing'), ended: document.querySelector('#try').classList.contains('is-ended'), pressed: document.querySelector('.h-try-modes [aria-pressed="true"]').dataset.mode }));
  await p2.goto(`${base}/en/games/`);
  await settled(p2, 'top');
  const en = await bar(p2);
  await ctx2.close();
  const ok = noFb.state === 'fail' && noFb.tabs === 'arcade,wide,figure8,quick,reaction,free' && !noFb.free && noFb.go === '/play/?ch=arcade.60.normal' && noFb.text === '게임 시작하기 →' && /실제 연습은/.test(noFb.rec)
    && pick.arc?.level === pick.want.level && pick.arc?.score === pick.want.score && pick.lv[0] === 'easy,normal,hard' && pick.lv[1] === 'easy,normal,hard' && pick.wide?.level === 'easy' && pick.none === null
    && top.state === 'top' && /아케이드 1위/.test(top.rec) && /187/.test(top.rec) && /테스트선수 #7, 테스트 팀/.test(top.rec) && top.lv === '어려움' && top.go === '/play/?ch=arcade.60.hard.187' && top.text === '1위 탈환하러 가기 →'
    && none.state === 'none' && /8자 드리블 1위/.test(none.rec) && /아직 1위 기록이 없어요/.test(none.rec) && none.go === '/play/?ch=figure8.60.normal' && none.text === '첫 1위 차지하러 가기 →'
    && fail.state === 'fail' && fail.go === '/play/?ch=quick.60.normal' && fail.text === '게임 시작하기 →'
    && free.state === 'free' && free.pressed === 'free' && free.go === '/play/'
    && end.shown && /반응 타겟 1위 42점/.test(end.vs) && end.next === '다음 게임: 자유 연습 →' && end.ended && end.go === '/play/?ch=reaction.60.normal.42'
    && after.playing && !after.ended && after.pressed === 'free'
    && en.go === '/en/play/?ch=arcade.60.normal' && en.text === 'Play with a real puck →' && /#1 in Arcade/.test(en.rec) && en.lv === 'Hard'
    && !errors.length;
  console.log(`${ok ? 'PASS' : 'FAIL'} games page trial box: 6 game buttons, also from the game cards, the chosen game's real #1 (any age or level, highest shown score) with a 'take the #1 spot' challenge link, 'be the first' when empty, plain start link when unknown, end screen shows the #1 line and 'next game' (${JSON.stringify({ noFb, pick, top, none, fail, free, end, after, en, errors })})`);
  if (!ok) failed = true;
}

// ---- 6-2) 홈: 방 -> 링크장 전환, 게임 카드와 실제 화면, 능력치 비교, 카메라 높이 (src/home.js, src/home-flip.js), 세 언어 ----
{
  const bad = [], seen = [];
  for (const [path, play, n, c] of [['/', '/play/', '14가지 게임', '5개 코스'], ['/en/', '/en/play/', '14 games', '5 courses'], ['/ja/', '/ja/play/', '14のゲーム', '5つのコース']]) {
    const ctx = await newCtx({ viewport: { width: 1366, height: 800 } });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(`${base}${path}`); await pg.waitForTimeout(600);
    // 누르지 않아도 3.2초 뒤 저절로 링크장이 되고, 그대로 두면 집으로 돌아온다. 되돌리는 단추는 같은 자리의 #flip 하나
    await pg.waitForFunction(() => document.documentElement.classList.contains('on'), null, { timeout: 12000 }).catch(() => {});
    await pg.waitForTimeout(1800);
    const r = await pg.evaluate(async () => {
      const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((f) => setTimeout(f, ms));
      const out = { on: document.documentElement.classList.contains('on'), play: $('#start').getAttribute('href'), cards: document.querySelectorAll('#ring li').length, shots: document.querySelectorAll('#real .tv img').length, courses: document.querySelectorAll('#courses li').length, h2: $('#games-h').textContent, main: document.querySelector('main').innerText };
      const a = $('#real h3').textContent; $('#next').click(); await wait(900); out.moved = a !== $('#real h3').textContent;
      $('#cmp-b').click(); await wait(100); out.steps = getComputedStyle($('#report .vb')).display !== 'none' && $('.steps b').offsetHeight > 10;
      $('#view .seg [data-v="low"]').click(); out.low = $('#view').dataset.v === 'low';
      out.inline = document.querySelectorAll('main [style]').length && [...document.querySelectorAll('main [style]')].filter((e) => !e.closest('#ring, #real')).length;
      $('#flip').click(); await wait(3000); out.back = !document.documentElement.classList.contains('on');
      return out;
    });
    const times = (w) => r.main.split(w).length - 1;
    const ok = r.on && r.back && r.play === play && r.cards === 14 && r.shots === 14 && r.courses === 5 && r.h2.includes(n) && r.h2.includes(c) && times(n) === 1 && times(c) === 1 && r.moved && r.steps && r.low && !errs.length;
    seen.push(`${path} 카드 ${r.cards}, 코스 ${r.courses}`); if (!ok) bad.push(`${path} ${JSON.stringify({ ...r, main: undefined })} ${errs.join('; ')}`);
    await ctx.close();
  }
  console.log(`${bad.length ? 'FAIL' : 'PASS'} 홈 세 언어: 방에서 링크장으로, 게임 카드, 능력치 비교, 카메라 높이, 게임 수와 코스 수는 한 번만 (${bad.length ? bad.join(' / ') : seen.join(', ')})`);
  if (bad.length) failed = true;
}

// ---- 6-3) 홈: 어디까지 보고 어디서 떠났는지 (src/seen.js), TV 체험 (src/home-tv.js), 코스 주소 ?course= ----
{
  const ctx = await newCtx({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(`${base}/`);
  const r = await pg.evaluate(async () => {
    const { initSeen } = await import('/src/seen.js'); const wait = (ms) => new Promise((f) => setTimeout(f, ms)), log = [];
    initSeen((n, p) => log.push([n, p && p.seconds]));
    const names = [...document.querySelectorAll('[data-see]')].map((e) => e.dataset.see);
    await wait(5600);
    document.querySelector('[data-see="04_games"]').scrollIntoView(); await wait(1700);
    window.dispatchEvent(new Event('pagehide')); window.dispatchEvent(new Event('pagehide'));
    const first = log.map((x) => x[0]); document.querySelector('[data-see="05_courses"]').scrollIntoView(); await wait(1700);
    const a = document.querySelector('#start'); a.addEventListener('click', (e) => e.preventDefault(), { once: true }); a.click(); window.dispatchEvent(new Event('pagehide'));
    return { names, first, all: log.map((x) => x[0]), sorted: names.join() === [...names].sort().join() };
  });
  await pg.evaluate(() => document.querySelector('#real .tv').scrollIntoView({ block: 'center' }));
  const live = await pg.waitForFunction(() => document.querySelector('#real .tv img.now')?.naturalWidth && document.querySelector('[data-tv-go]').getClientRects().length && document.querySelector('#real .tv iframe'), null, { timeout: 15000 }).then(() => true, () => false);
  const course = await pg.evaluate(() => document.querySelector('#ring li[data-href*="course="]')?.dataset.href || '');
  const pg2 = await ctx.newPage(); pg2.on('pageerror', (e) => errs.push(e.message)); await pg2.goto(`${base}${course}`); await pg2.waitForTimeout(1500);
  const card = await pg2.evaluate(() => document.body.innerText.includes('코스'));
  const ok = r.names.length === 12 && r.sorted && r.first.includes('see_01_hero') && r.first.includes('stay_5s') && r.first.includes('see_04_games') && r.first.filter((n) => n === 'leave_04_games').length === 1
    && r.all.includes('see_05_courses') && !r.all.includes('leave_05_courses') && live && /\/play\/\?course=/.test(course) && card && !errs.length;
  console.log(`${ok ? 'PASS' : 'FAIL'} 홈 이탈 측정: 구역 12곳 순서대로, 본 구역과 떠난 구역 한 번씩, 게임으로 가면 이탈로 안 셈, TV 의 그림과 단추, 뒤에서 켜지는 게임, 코스 주소 (${JSON.stringify({ ...r, live, course, card, errs })})`);
  if (!ok) failed = true;
  await ctx.close();
}

// ---- 6-4) 칼럼 안 15초 맛보기와 나중에 할 링크 (src/hub-demo.js data-taste, src/later.js), 운영자 브라우저는 통계에서 빼기 (src/analytics.js) ----
{
  const ctx = await newCtx({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(), errors = [], reqs = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (q) => reqs.push(q.url()));
  await page.addInitScript(() => { navigator.share = async (d) => { window.__shared = d; }; });
  await page.goto(`${base}/ja/columns/rikutore-renshu-keikaku/`); await page.waitForTimeout(500);
  const lazy = !reqs.some((u) => u.includes('hub-demo.js'));
  await page.locator('[data-taste]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-taste] canvas').width !== 640, null, { timeout: 8000 });
  await page.tap('[data-taste] [data-try-start]');
  await page.waitForFunction(() => !document.querySelector('[data-taste] [data-try-end]').hidden, null, { timeout: 25000 }).catch(() => errors.push('no end'));
  const light = (c) => c.match(/\d+/g).slice(0, 3).every((v) => +v > 200);
  const end = await page.evaluate(() => { const e = document.querySelector('.taste-end'); return { go: e.querySelector('[data-try-go]').getAttribute('href'), colors: [...e.querySelectorAll('p:not([hidden]), .later, .taste-again')].map((x) => getComputedStyle(x).color), fit: e.scrollHeight <= e.clientHeight + 1 }; });
  await page.tap('.taste-end [data-later]');
  const shared = await page.evaluate(() => window.__shared?.url);
  // 대회, 비용 같은 글에는 맛보기가 없고 안내 상자의 링크만 있다
  await page.goto(`${base}/ja/columns/chugaku-zenchu-chiiki-ikou/`);
  const far = await page.evaluate(() => ({ taste: !!document.querySelector('[data-taste]'), later: document.querySelectorAll('.col-cta [data-later]').length }));
  await page.goto(`${base}/en/play/`); await page.waitForFunction(() => window.__puckTrainer?.account);
  const game = await page.evaluate(() => !document.querySelector('#btn-later') && !document.querySelector('#install-card')); // 게임 화면에서는 나중에 할 링크와 바로가기 만들기를 뺐다 (2026-12-20)
  const skip = await page.evaluate(async () => {
    const loc = { protocol: 'https:', hostname: 'puck-trainer.com' }, doc = { defaultView: {}, createElement: () => ({}), head: { appendChild() {} } };
    const a = await import('/src/analytics.js?t=1'), on = a.initAnalytics(loc, doc); a.track('x'); const n = doc.defaultView.dataLayer.length;
    a.skipMyStats(); a.track('y'); const same = doc.defaultView.dataLayer.length === n;
    const b = await import('/src/analytics.js?t=2'); const off = b.initAnalytics(loc, doc) === false;
    // 주소 스위치 ?stats=tester | off | on (src/analytics.js applyStatsSwitch): 시험 사용자는 tester=yes 를 붙여 보내고, off 기기는 안 보낸다
    const m = new Map(), S = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    const sw = ['?stats=tester', '', '?stats=off', '?stats=on'].map((q) => b.applyStatsSwitch({ search: q }, S));
    const c = await import('/src/analytics.js?t=3'), tdoc = { defaultView: { localStorage: S }, createElement: () => ({}), head: { appendChild() {} } };
    const tOn = c.initAnalytics({ ...loc, search: '?stats=tester' }, tdoc);
    const tagged = [...tdoc.defaultView.dataLayer].some((x) => x[0] === 'set' && x[1] === 'user_properties' && x[2]?.tester === 'yes');
    const d = await import('/src/analytics.js?t=4'), odoc = { defaultView: { localStorage: S }, createElement: () => ({}), head: { appendChild() {} } };
    const oOff = d.initAnalytics({ ...loc, search: '?stats=off' }, odoc) === false && !odoc.defaultView.dataLayer;
    const switchOk = JSON.stringify(sw) === JSON.stringify([{ skip: false, tester: true }, { skip: false, tester: true }, { skip: true, tester: true }, { skip: false, tester: false }]) && tOn && tagged && oOff;
    return { on, same, off, switchOk, sw };
  });
  await ctx.close();
  const tag = 'utm_source=later&utm_medium=share&utm_campaign=net2612';
  const ok = lazy && end.go === '/ja/play/?ch=figure8.60.normal' && end.fit && end.colors.length >= 3 && end.colors.every(light) && shared === `https://puck-trainer.com/ja/play/?ch=figure8.60.normal&${tag}`
    && !far.taste && far.later === 1 && game === true && skip.on && skip.same && skip.off && skip.switchOk && !errors.length;
  console.log(`${ok ? 'PASS' : 'FAIL'} column taste box: game code loads only near the box, 15 s round ends with readable text, 'real puck' and 'link for later' buttons with a counted link; other columns only get the link; the operator's browser sends no statistics, ?stats=off|on|tester switch works (${JSON.stringify({ lazy, end, shared, far, game, skip, errors })})`);
  if (!ok) failed = true;
}

// ---- 7) 번역 누락 검사: 소스의 모든 한국어 문구가 영어 사전에 있어야 함 ----
{
  const { checkCoverage } = await import('./i18n-coverage.mjs');
  for (const lang of ['en', 'ja']) {
    const { total, missing } = await checkCoverage(lang);
    for (const m of missing) console.log(`  MISSING ${lang} [${m.src}] ${JSON.stringify(m.s)}`);
    console.log(`${missing.length ? 'FAIL' : 'PASS'} i18n coverage (${lang}): ${total - missing.length}/${total} source strings have a translation`);
    if (missing.length) failed = true;
  }
}

// ---- 7a) 새 게임 화면(play/v1) 규칙: 같은 난수로 자동 조종해 저장해 둔 점수와 같은지 (2026-12-23) ----
{
  const { checkV1Rules } = await import('./v1-rules.mjs');
  const { ok: same, log } = await checkV1Rules();
  console.log(log); if (!same) failed = true;
}

// ---- 7b) 새 게임 화면(play/v1) 글자 번역: 영어, 일본어 사전(src/v1-i18n.js)에 모두 있어야 함 (2026-12-22) ----
{
  const { checkV1I18n } = await import('./v1-i18n.mjs');
  const { bad, logs } = checkV1I18n();
  for (const l of logs) console.log(l);
  if (bad) failed = true;
}

// ---- 8) 온라인 랭킹 순위 계산 (가짜 Firestore): count 쿼리·순위 색인 칸·읽기 수·복합 색인 없는 쿼리 ----
{
  const { checkRanks } = await import('./rank-firebase.mjs');
  const { ok, logs } = await checkRanks().catch((e) => ({ ok: false, logs: [`FAIL online ranking check threw: ${e.stack || e}`] }));
  for (const l of logs) console.log(l);
  if (!ok) failed = true;
}

// ---- 8b) 운영자 임시 비밀번호 도구 (가짜 Auth·Firestore): 회원 찾기·임시 비밀번호·재설정 순서·DM 문구 ----
{
  const { checkAdminReset } = await import('./admin-reset.mjs');
  const { ok, logs } = await checkAdminReset().catch((e) => ({ ok: false, logs: [`FAIL admin reset check threw: ${e.stack || e}`] }));
  for (const l of logs) console.log(l);
  if (!ok) failed = true;
}
// ---- 8c) 운영자 정리 도구 (가짜 Firestore·Auth): 공개 문서의 나이 칸 지우기·예전 6자리 계정 목록 ----
{
  const { checkAdminCleanup } = await import('./admin-cleanup.mjs');
  const { ok, logs } = await checkAdminCleanup().catch((e) => ({ ok: false, logs: [`FAIL admin cleanup check threw: ${e.stack || e}`] }));
  for (const l of logs) console.log(l);
  if (!ok) failed = true;
}

// ---- 9) 시작 준비 3단계(영역 -> 퍽 등록 -> 네 모서리 움직여 보기)와 난이도별 랭킹 (휴대폰 가로 = TV 미러링 화면) ----
{
  const context = await newCtx({ viewport: { width: 844, height: 390 }, permissions: ['camera'], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ok = (cond, name, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); if (!cond) failed = true; };
  const tick = (ms = 80) => page.waitForTimeout(ms);
  // 예전 설정 옮기기: '화면 전체' -> 화면 전체 틀(네 모서리), 투명도는 1 단위 그대로
  await page.goto(`${base}/play/index.html`);
  await page.evaluate(() => localStorage.setItem('puck-trainer.settings.v1', JSON.stringify({ floorMode: 'full', puckTransparency: 33 })));
  await page.reload();
  await page.waitForFunction(() => window.__puckTrainer?.account);
  const mig = await page.evaluate(() => { const s = window.__puckTrainer.settings; return { mode: s.floorMode, quad: JSON.stringify(s.manualQuad), pt: s.puckTransparency }; });
  ok(mig.mode === 'manual' && mig.quad === JSON.stringify([[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98]]) && mig.pt === 33, 'old full-view setting becomes a full-frame four-corner area; transparency keeps 1% steps', JSON.stringify(mig));
  // 첫 화면: 카메라 시작이 로그인 칸보다 위, 게스트로 시작 = 바로 카메라
  const order = await page.evaluate(() => !!document.querySelector('.sp-bar #auth-card') && !!document.querySelector('.ready #btn-camera').offsetParent);
  ok(order, 'the account sits in the top bar; the start camera button is in the page itself');
  await page.tap('#btn-camera');
  await page.waitForFunction(() => document.querySelector('#splash').classList.contains('hidden'), null, { timeout: 10000 });
  await page.waitForSelector('#area-step:not(.hidden)', { timeout: 8000 });
  // 등록된 퍽이 있으면 2/3 에서 '등록된 퍽 쓰기'가 보이고, 화면을 터치해도 준비가 취소되지 않는다
  await page.evaluate(() => { const s = window.__puckTrainer.settings; s.puckModel = { r: 20, g: 24, b: 39, area: 60 }; s.stickModel = { r: 249, g: 115, b: 22, area: 120 }; });
  await page.tap('#area-done');
  await page.waitForSelector('#setup-bar:not(.hidden)');
  const skipShown = await page.isVisible('#setup-skip');
  const vb = await (await page.$('#view')).boundingBox();
  await page.mouse.click(vb.x + vb.width * 0.3, vb.y + vb.height * 0.6); await tick(150);
  const stillPuck = await page.evaluate(() => window.__puckTrainer.app.setup === 'puck' && window.__puckTrainer.app.calib.manual);
  ok(skipShown && stillPuck, 'puck step: "use registered puck" shown, tapping the screen does not cancel setup');
  // 2/3 '영역 다시' -> 1/3, 다시 완료 -> 2/3 퍽, '등록된 퍽 쓰기' -> 2/3 스틱 (필수: 화면에 건너뛰기 없음), '등록된 스틱 쓰기' -> 4/4 움직여 보기
  await page.evaluate(() => { window.__puckTrainer.settings.setupByButton = true; }); // 하나씩 단추로
  await page.tap('#setup-ways'); await page.tap('#setup-back'); await page.waitForSelector('#area-step:not(.hidden)');
  const backArea = await page.evaluate(() => window.__puckTrainer.app.setup === 'area' && window.__puckTrainer.app.areaEditing && !window.__puckTrainer.app.calib.manual);
  await page.tap('#area-done'); await page.waitForSelector('#setup-bar:not(.hidden)');
  const goPuck = await page.evaluate(() => ({ go: document.querySelector('#setup-go').textContent, shown: document.querySelector('#setup-go').offsetParent !== null, legend: !!document.querySelector('#sep-legend') }));
  await page.tap('#setup-skip'); await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick');
  const stickUi = await page.evaluate(() => ({ title: document.querySelector('#setup-title').textContent, hint: document.querySelector('#setup-hint').textContent, calib: window.__puckTrainer.app.calib.manual && window.__puckTrainer.app.calib.target,
    btns: [...document.querySelectorAll('#setup-bar button')].filter((b) => b.offsetParent !== null).map((b) => b.id).join(','), skip: document.querySelector('#setup-skip').textContent, go: document.querySelector('#setup-go').textContent }));
  ok(goPuck.go === '퍽 등록하기' && goPuck.shown && !goPuck.legend && stickUi.title === '3 / 4 스틱 등록' && /스틱 날/.test(stickUi.hint) && stickUi.calib === 'stick' && stickUi.btns === 'setup-go,setup-skip,setup-ways' && stickUi.go === '스틱 등록하기' && stickUi.skip === '등록된 스틱 쓰기',
    'after the puck comes stick tape registration (center circle, Register stick button, tap to set, no skip button unless a stick is registered); no on-screen color legend', JSON.stringify({ goPuck, stickUi }));
  await page.tap('#setup-skip'); await page.waitForSelector('#test-bar:not(.hidden)');
  const t0 = await page.evaluate(() => ({ count: document.querySelector('#test-count').textContent, cls: document.querySelector('#app').classList.contains('setting-up'), hud: getComputedStyle(document.querySelector('#hud')).display, mode: !document.querySelector('#panel-mode').classList.contains('hidden') }));
  ok(backArea && t0.count === '0 / 4' && t0.cls && t0.hud === 'none' && !t0.mode, 'setup steps go back and forth; registered puck leads to the 3/3 test step (0 / 4, HUD hidden, no mode window yet)', JSON.stringify(t0));
  // 등록 크기 검사 (src/reg-size.js): 3/3 에서 움직이는 퍽이 등록보다 2배 넘게 크게 3초 넘게 보이면 [퍽 다시] 진하게 + 안내 한 줄 (아래 '퍽 다시'로 새 3/3 이 되면 사라짐)
  await page.evaluate(() => { const T = window.__puckTrainer, v = T.vision, t = T.tracker; let i = 0;
    v.__proc = v.process; v.process = function (...a) { const r = v.__proc.apply(v, a); r.puck = { x: 100, y: 80, area: 4 * T.settings.puckModel.area, doubtful: false, split: false }; return r; };
    t.__upd = Object.getPrototypeOf(t).update; t.update = function (meas, now) { i++; return t.__upd.call(t, { u: 0.3 + (i % 30) * 0.01, v: 0.5 }, now); }; });
  await page.waitForFunction(() => window.__puckTrainer.app.regSize, null, { timeout: 15000 }).catch(() => {});
  const rsUi = await page.evaluate(() => { const T = window.__puckTrainer; T.vision.process = T.vision.__proc; delete T.tracker.update;
    return { v: T.app.regSize, fix: document.querySelector('#test-repuck').classList.contains('fix'), hint: document.querySelector('#test-hint').textContent }; });
  ok(rsUi.v?.status === 'big' && rsUi.v.ratio === 4 && rsUi.fix && rsUi.hint === '퍽 크기가 등록과 달라요. 퍽 다시', 'test step: a moving puck over twice the registered size for 3 s highlights "redo puck" with a one-line reason', JSON.stringify(rsUi));
  // '퍽 다시' -> 2/3 퍽 등록, Esc -> 스틱 등록, Esc -> 3/3 다시. '스틱 다시' -> 스틱 등록만, Esc -> 3/3
  await page.tap('#test-repuck'); await page.waitForSelector('#setup-bar:not(.hidden)');
  const repuck = await page.evaluate(() => window.__puckTrainer.app.setup === 'puck' && window.__puckTrainer.app.calib.manual);
  await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick');
  await page.keyboard.press('Escape'); await page.waitForSelector('#test-bar:not(.hidden)');
  await page.tap('#test-more'); await page.tap('#test-restick'); await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick');
  const restick = await page.evaluate(() => window.__puckTrainer.app.calib.manual && window.__puckTrainer.app.calib.target === 'stick' && !document.querySelector('#setup-bar').classList.contains('hidden'));
  await page.keyboard.press('Escape'); await page.waitForSelector('#test-bar:not(.hidden)');
  ok(repuck && restick, '"redo puck" in the test step goes back to puck then stick registration; "redo stick" goes back to stick registration only');
  // 퍽 추적 끊김 -> 안내, 네 모서리 표적을 차례로 -> 4 / 4 -> 모드 창
  await tick(1600);
  const lostHint = await page.textContent('#test-hint');
  const forceUV = (u, v) => page.evaluate(([uu, vv]) => { const t = window.__puckTrainer.tracker; const orig = Object.getPrototypeOf(t).update; t.update = function (meas, now) { return orig.call(this, { u: uu, v: vv }, now); }; }, [u, v]);
  const counts = [];
  // 스틱 테이프를 퍽과 거의 같은 색으로 바꿔 두면 끝에 인식 점검 카드가 뜬다 ('퍽 ↔ 스틱' 고쳐 주세요)
  await page.evaluate(() => { window.__puckTrainer.settings.stickModel = { r: 22, g: 26, b: 40, area: 120 }; });
  for (const [u, v] of [[0.5, 0.5], [0.14, 0.16], [0.86, 0.14], [0.85, 0.86], [0.16, 0.85]]) { await forceUV(u, v); await tick(350); counts.push(await page.textContent('#test-count')); }
  // 4 / 4 를 다 돌아도 바로 게임 고르기로 가지 않는다: 3/3 에 남아 색 칠하기로 확인. 테이프가 퍽과 같은 색이면 원인 한 줄 + '스틱 다시' 진하게 + [그래도 시작]
  await tick(400);
  const liveUi = () => page.evaluate(() => ({ live: document.querySelector('#sep-live').textContent, grade: document.querySelector('#sep-live').dataset.grade, hint: document.querySelector('#test-hint').textContent,
    go: document.querySelector('#test-go').offsetParent ? document.querySelector('#test-go').textContent : null, primary: document.querySelector('#test-go').classList.contains('btn-primary'),
    fix: [...document.querySelectorAll('#test-bar .btn.fix')].map((b) => b.id).join(','), skip: !!document.querySelector('#test-skip').offsetParent, card: !document.querySelector('#panel-sepcheck').classList.contains('hidden'),
    mode: !document.querySelector('#panel-mode').classList.contains('hidden'), setup: window.__puckTrainer.app.setup, ready: !!window.__puckTrainer.app.test?.ready }));
  const bad = await liveUi();
  // 고쳤다고 치기 (주황 테이프로 다시 감음 + 화면에 날이 보이고 겹침이 없음): 1.5초 안에 '잘 나뉘어요', [시작하기] 빨강
  await page.evaluate(() => {
    const T = window.__puckTrainer; T.settings.stickModel = { r: 249, g: 115, b: 22, area: 120 };
    const v = T.vision; window.__origProcess = v.process;
    v.process = function (...a) { const r = window.__origProcess.apply(this, a); if (r) { r.stick = r.stick || { x: 20, y: 20, area: 40, bbox: [16, 16, 24, 24], bottomX: 20, bottomY: 24 }; r.mix = { both: 0, floor: 0.01, decoys: 0 }; } return r; };
  });
  await page.waitForFunction(() => window.__puckTrainer.app.test?.ready, null, { timeout: 5000 });
  const good = await liveUi();
  // 손이 바쁘면 퍽을 가운데 원에: 두는 동안 채워지고, 빼면 줄어든다 (끝까지 채우면 시작하기와 같다)
  await forceUV(0.5, 0.5); await tick(1500);
  const held = await page.evaluate(() => window.__puckTrainer.app.test.hold);
  await forceUV(0.16, 0.85); await tick(900);
  const dropped = await page.evaluate(() => window.__puckTrainer.app.test.hold);
  // 처음 준비를 다 돌면 '준비 끝, 아이에게 넘겨 주세요' 한 장 (2026-12-20 부모 준비 모드). [게임 고르기]로 게임 고르기 창
  // 2026-12-23 운영자 결정: 첫 게임으로 바로 들어가지 않고 게임 고르기 창이 열린다 (게임이나 코스를 고르게)
  await page.tap('#test-go'); await tick(500);
  const firstWait = await page.evaluate(() => ({ mode: window.__puckTrainer.game.mode.id, run: window.__puckTrainer.game.running, panels: [...document.querySelectorAll('.modal:not(.hidden)')].map((x) => x.id).join(), toast: document.querySelector('#toast').textContent }));
  ok(firstWait.mode !== 'free' && !firstWait.run && firstWait.panels === 'panel-mode' && /^준비 끝!/.test(firstWait.toast), 'after setup the game picker opens (only that window) with a ready message', JSON.stringify(firstWait));
  await page.evaluate(() => { window.__puckTrainer.vision.process = window.__origProcess; });
  const done = await page.evaluate(() => ({ setup: window.__puckTrainer.app.setup, cls: document.querySelector('#app').classList.contains('setting-up'), bar: document.querySelector('#test-bar').classList.contains('hidden'), check: window.__puckTrainer.app.sepCheck?.first }));
  ok(/퍽이 안 보여요/.test(lostHint) && counts.join(',') === '0 / 4,1 / 4,2 / 4,3 / 4,4 / 4' && done.setup === null && !done.cls && done.bar, 'test step: lost-puck hint, four corner targets count up, then Start opens the mode window', JSON.stringify({ lostHint, counts, done }));
  ok(bad.setup === 'test' && !bad.card && !bad.mode && bad.grade === 'bad' && /퍽과 스틱 테이프 색이 비슷해요/.test(bad.live) && bad.fix === 'test-restick' && bad.go === '그래도 시작' && !bad.primary && !bad.skip && !bad.ready
    && good.grade === 'good' && /^잘 나뉘어요/.test(good.live) && good.go === '게임 고르기' && good.primary && good.fix === '' && good.hint === '잘 보여요! 퍽을 가운데 원에 3초 두면 게임 고르기가 열려요' && bad.hint === '거의 다 됐어요. 하나만 고치면 더 잘 보여요' && held > 1 && dropped < held && done.check === 'stick',
    'after 4 / 4 the setup stays on 3/3: tape like the puck = cause line + Redo stick highlighted + Start anyway; once colors separate = Nicely separated + red Start; the center circle fills while the puck sits in it', JSON.stringify({ bad, good, held, dropped }));
  // 시작 준비 직후 고르기 창: 창이 열릴 때 퍽이 올라가 있던 칸은 2초 넘게 있어도 고르지 않는다 (한 번 벗어난 뒤에야). 가운데 파란 원은 없다 (2026-12-22)
  await tick(2900);
  const stay = await page.evaluate(() => ({ open: !document.querySelector('#panel-mode').classList.contains('hidden'), running: window.__puckTrainer.game.running, ring: !!document.querySelector('#mode-list .mode-wait') }));
  ok(stay.open && !stay.running && !stay.ring, 'after setup the picker opens without a ring in the middle, and the puck resting where it was picks nothing', JSON.stringify(stay));
  // 난이도: 모드 창 제목 줄에서 고르면 HUD·결과·랭킹 키가 난이도별로 나뉜다 (와이드·퀵 핸즈 빼고)
  
  await page.tap('#btn-opt'); await page.tap('#level-seg [data-level="hard"]');
  const lv = await page.evaluate(() => ({ set: window.__puckTrainer.settings.difficulty, game: window.__puckTrainer.game.difficulty, active: document.querySelector('#level-seg .active')?.dataset.level, saved: JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).difficulty }));
  await page.tap('#opt-done');
  await page.tap(await deckTo(page, 'arcade')); await page.waitForSelector('#panel-mode', { state: 'hidden' });
  const hudMode = await page.textContent('#hud-mode');
  await page.evaluate(() => { window.__puckTrainer.settings.autoStart = false; });
  await page.tap('#btn-start'); await tick(300);
  await page.evaluate(() => window.__puckTrainer.game.stop('time'));
  await page.waitForSelector('#panel-result:not(.hidden)');
  const res = await page.evaluate(() => ({ key: window.__puckTrainer.app.lastResult.rankKey, level: window.__puckTrainer.app.lastResult.level, title: document.querySelector('#result-title').textContent, best: /최고 기록!/.test(document.querySelector('#result-body').textContent) }));
  ok(lv.set === 'hard' && lv.game === 'hard' && lv.active === 'hard' && lv.saved === 'hard' && /어려움/.test(hudMode) && res.key === 'v2_arcade@60-hard' && res.level === 'hard' && res.title === '아케이드' && !res.best,
    'difficulty picked in the mode window: saved and shown in HUD; ranked separately on the new screen (v2_arcade@60-hard); the result title is just the game name; a 0 score is not a new best', JSON.stringify({ lv, hudMode, res }));
  await closeResult(page);
  await more(page, '#btn-rank', true); await page.waitForSelector('#panel-rank:not(.hidden)');
  const home5 = await page.evaluate(() => [...document.querySelectorAll('#rank-cards [data-rank-game]')].map((x) => x.dataset.rankGame).join());
  ok(home5 === 'arcade,wide,figure8,quick,reaction' && await page.isVisible('#rank-home') && !(await page.isVisible('#rank-players')), 'ranking opens on my rank in the five ranked games, no filters first', home5);
  await page.tap('#rank-cards [data-rank-game="arcade"]'); await page.evaluate(() => { document.querySelector('.rank-more').open = true; const l = document.querySelector('#rank-level'); l.value = 'hard'; l.dispatchEvent(new Event('change')); });
  const rk1 = await page.evaluate(() => ({ shown: !document.querySelector('#rank-level').classList.contains('hidden'), value: document.querySelector('#rank-level').value }));
  await page.selectOption('#rank-mode', 'figure8'); await tick(150);
  const rk3 = await page.evaluate(() => !document.querySelector('#rank-level').classList.contains('hidden'));
  await page.selectOption('#rank-mode', 'wide'); await tick(150);
  const rk2 = await page.evaluate(() => !document.querySelector('#rank-level').classList.contains('hidden'));
  ok(rk1.shown && rk1.value === 'hard' && rk3 && rk2, 'ranking filter has a difficulty choice for every game (wide dribble and quick hands too, 2026-12-19)', JSON.stringify({ rk1, rk3, rk2 }));
  await page.tap('[data-close="panel-rank"]');
  // 설정: 게임 영역·난이도 칸은 없고, 인식 세부 조정은 접혀 있다. 기록 초기화는 확인을 묻는다 (취소하면 그대로)
  await more(page, '#btn-settings', true); await page.waitForSelector('#panel-settings:not(.hidden)');
  const st = await page.evaluate(() => ({ floor: !!document.querySelector('#set-floorMode'), diff: !!document.querySelector('#set-difficulty'), adv: document.querySelector('.settings-adv') && !document.querySelector('.settings-adv').open }));
  let asked = '';
  page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
  await page.evaluate(() => localStorage.setItem('puck-trainer.scores.v1', JSON.stringify({ 'arcade@60': 5 })));
  await page.evaluate(() => document.querySelector('#btn-reset-scores').click()); await tick(150);
  const kept = await page.evaluate(() => localStorage.getItem('puck-trainer.scores.v1'));
  ok(!st.floor && !st.diff && st.adv && /최고 기록/.test(asked) && /arcade@60/.test(kept || ''), 'settings: no area/difficulty fields, detection tuning folded, clearing scores asks first', JSON.stringify({ st, asked, kept }));
  // 인식 세부 조정: '자동 맞춤' 줄은 자동이 고른 값, 슬라이더로 바꾸면 '손으로 바꾼 값' 을 따로. '인식 점검 다시 보기' -> 카드 (닫으면 설정 창)
  await page.evaluate(() => { document.querySelector('.settings-adv').open = true; });
  const tuneLine = await page.evaluate(() => {
    const a = window.__puckTrainer.app.autoTune, el = document.querySelector('#set-puckTol'), before = document.querySelector('#tune-status').textContent;
    el.value = String(a.puck.tol === 60 ? 70 : 60); el.dispatchEvent(new Event('input'));
    const after = document.querySelector('#tune-status').textContent;
    el.value = String(a.puck.tol); el.dispatchEvent(new Event('input'));
    return { before, after, back: document.querySelector('#tune-status').textContent, tol: a.puck.tol };
  });
  await page.tap('#btn-sepcheck'); await page.waitForSelector('#panel-sepcheck:not(.hidden)');
  const again = await page.evaluate(() => ({ rows: document.querySelectorAll('#sc-list .sc-item').length, go: document.querySelector('#sc-go').textContent, settings: !document.querySelector('#panel-settings').classList.contains('hidden') }));
  await page.tap('#sc-go'); await page.waitForSelector('#panel-settings:not(.hidden)');
  ok(tuneLine.before.includes(`퍽 ${tuneLine.tol}`) && !/손으로/.test(tuneLine.before) && /손으로 바꾼 값 쓰는 중: 퍽 (60|70)/.test(tuneLine.after) && !/손으로/.test(tuneLine.back) && again.rows === 4 && again.go === '닫기' && !again.settings,
    'settings: the auto-tune line shows the tuned value and a separate hand-set value when a slider moves; "view detection check" reopens the card, closing it returns to settings', JSON.stringify({ tuneLine, again }));
  await page.tap('[data-close="panel-settings"]');
  // 휴대폰 가로(TV 미러링) 보정 창: 버튼이 창 밖으로 나가지 않는다
  await more(page, '#btn-calib', true); await page.waitForSelector('#panel-calib:not(.hidden)');
  const calibFit = await page.evaluate(() => { const c = document.querySelector('#panel-calib .modal-card').getBoundingClientRect(); return [...document.querySelectorAll('#panel-calib .calib-item .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1 && r.width > 40; }); });
  ok(calibFit, 'calibration panel buttons stay inside the card on a phone in landscape');
  await page.tap('[data-close="panel-calib"]');
  ok(errors.length === 0, 'setup/difficulty: no console errors', errors.join(' | '));
  await context.close();
}

// ---- 9-1) 키보드 없는 아이패드: 2/3 에서 퍽이 안 잡혀도 화면 단추로 빠져나간다 (터치로 지정, 도움말, 퍽은 '지금 퍽이 없어요', 스틱은 '나중에 하기') ----
{
  const context = await newCtx({ viewport: { width: 1024, height: 768 }, permissions: ['camera'], deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ok = (cond, name, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); if (!cond) failed = true; };
  const shown = () => page.evaluate(() => ({ btns: [...document.querySelectorAll('#setup-bar button')].filter((b) => b.offsetParent !== null).map((b) => b.id).join(','),
    help: document.querySelector('#setup-help').textContent, setup: window.__puckTrainer.app.setup, pick: window.__puckTrainer.app.calibTarget,
    tap: document.querySelector('#tap-hint, .tap-hint')?.classList.contains('hidden') === false ? document.querySelector('#tap-hint, .tap-hint').textContent : '' }));
  const tapView = async () => { const vb = await (await page.$('#view')).boundingBox(); await page.mouse.click(vb.x + vb.width * 0.5, vb.y + vb.height * 0.6); await page.waitForTimeout(150); };
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.tap('#btn-camera');
  await page.waitForSelector('#area-step:not(.hidden)', { timeout: 15000 });
  await page.evaluate(() => { window.__puckTrainer.app.setupHelpMs = 400; window.__puckTrainer.settings.setupByButton = true; }); // 하나씩 단추로 (저절로는 아래 9-3)
  await page.tap('#area-done'); await page.waitForSelector('#setup-bar:not(.hidden)');
  const p0 = await shown();
  await page.waitForTimeout(900); // 퍽 등록하기를 누르기 전에는 도움말 시간도 재지 않는다
  const p0b = await shown();
  await page.tap('#setup-go');
  await page.waitForFunction(() => document.querySelector('#setup-help').textContent.length > 0, null, { timeout: 8000 });
  const p1 = await shown();
  const later = await page.evaluate(() => { const b = document.querySelector('#setup-nopuck'), h = document.querySelector('#setup-help'); return { h: Math.round(b.getBoundingClientRect().height), role: h.getAttribute('role'), font: getComputedStyle(h).fontSize }; });
  ok(p0.btns === 'setup-go,setup-ways' && p0.help === '' && p0b.help === '' && /^퍽이 (잘 안 잡히나요\?|없으면 공이나)/.test(p1.help) && p1.btns === 'setup-back,setup-touch,setup-nopuck,setup-mode' && later.h >= 44 && later.role === 'status' && later.font === '15px',
    'puck step without a registered puck: "Register puck", then "tap to set" and "I have no puck" under other ways; a while after pressing Register a help line appears (no keyboard needed)', JSON.stringify({ p0, p0b, p1, later }));
  // 터치로 지정: 퍽을 누르게 하고, 못 잡으면 원으로 돌아와 도움말을 다시 보인다. 잡으면 스틱 등록으로
  await page.tap('#setup-touch');
  const p2 = await shown();
  await page.evaluate(() => { window.__puckTrainer.vision.sampleObject = () => null; });
  await tapView();
  const p3 = await page.evaluate(() => ({ setup: window.__puckTrainer.app.setup, manual: window.__puckTrainer.app.calib.manual, target: window.__puckTrainer.app.calib.target, help: document.querySelector('#setup-help').textContent }));
  await page.tap('#setup-touch');
  await page.evaluate(() => { window.__puckTrainer.vision.sampleObject = () => ({ r: 20, g: 24, b: 39, area: 60, snapped: true, cx: 60, cy: 40, need: 20, dist: 140 }); });
  await tapView();
  await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick');
  const p4 = await page.evaluate(() => ({ puck: window.__puckTrainer.settings.puckModel, ...{ help: document.querySelector('#setup-help').textContent, title: document.querySelector('#setup-title').textContent } }));
  ok(p2.pick === 'puck' && p2.help === '' && /퍽을 터치/.test(p2.tap) && p3.setup === 'puck' && p3.manual && p3.target === 'puck' && /^퍽이 (잘|없으면)/.test(p3.help)
    && p4.puck.r === 20 && p4.puck.area > 0 && p4.title === '3 / 4 스틱 등록' && p4.help === '',
    'puck step "tap to set": a missed tap goes back to the circle with the help line; a hit registers the puck and moves on to the stick', JSON.stringify({ p2, p3, p4 }));
  // 스틱도 스틱 등록하기를 누른 뒤 못 잡으면 같은 도움말과 '나중에 하기' -> 준비를 마치고 게임 고르기 창, 무엇이 달라지는지 알림
  await page.tap('#setup-go');
  await page.waitForFunction(() => document.querySelector('#setup-help').textContent.length > 0, null, { timeout: 8000 });
  const s1 = await shown();
  await page.tap('#setup-later');
  await page.waitForSelector('#panel-mode:not(.hidden)', { timeout: 3000 });
  const s2 = await page.evaluate(() => ({ setup: window.__puckTrainer.app.setup, toast: document.querySelector('#toast').textContent, help: document.querySelector('#setup-help').textContent }));
  ok(/^스틱 날이 잘 안 잡히나요\?/.test(s1.help) && s1.btns === 'setup-repuck,setup-touch,setup-later,setup-mode' && s2.setup === null && /스틱은 나중에 등록해도 돼요/.test(s2.toast) && s2.help === '',
    'stick step: the same help appears; "do it later" ends setup, opens the game list and says what skipping means', JSON.stringify({ s1, s2 }));
  ok(errors.length === 0, 'setup escape on a tablet: no console errors', errors.join(' | '));
  await context.close();
}

// ---- 9-2) 2/3 은 등록하기를 눌러야 3초를 센다: 퍽을 마치자마자 스틱을 세지 않는다 (하나씩 천천히, 2026-12-09) ----
{
  const context = await newCtx({ viewport: { width: 1280, height: 800 }, permissions: ['camera'], deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ok = (cond, name, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); if (!cond) failed = true; };
  const state = () => page.evaluate(() => { const a = window.__puckTrainer.app, go = document.querySelector('#setup-go');
    return { setup: a.setup, wait: !!a.calib.wait, hold: a.calib.hold, go: go.offsetParent !== null ? go.textContent : '', hint: document.querySelector('#setup-hint').textContent,
      puck: window.__puckTrainer.settings.puckModel.area > 0, stick: !!window.__puckTrainer.settings.stickModel }; });
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.click('#btn-camera');
  await page.waitForSelector('#area-step:not(.hidden)', { timeout: 15000 });
  await page.evaluate(() => { window.__puckTrainer.settings.setupByButton = true; }); // 하나씩 단추로를 고른 사람
  // 원 안에 늘 물체가 있다고 친다 (퍽은 검정, 스틱 테이프는 주황): 예전에는 퍽을 마치자마자 같은 자리의 물체로 스틱을 셌다
  await page.evaluate(() => {
    const v = window.__puckTrainer.vision;
    v.autoCalibSample = (target = 'puck') => (target === 'stick'
      ? { status: 'ok', r: 249, g: 115, b: 22, area: 120, cx: 60, cy: 40, bg: { r: 240, g: 240, b: 236 }, dist: 150, need: 30 }
      : { status: 'ok', r: 20, g: 24, b: 39, area: 60, cx: 60, cy: 40, bg: { r: 240, g: 240, b: 236 }, dist: 140, need: 20 });
  });
  await page.click('#area-done'); await page.waitForSelector('#setup-bar:not(.hidden)');
  await page.waitForTimeout(1500);
  const w1 = await state();
  await page.click('#setup-go');
  await page.waitForTimeout(400);
  const c1 = await state();
  await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick', null, { timeout: 6000 });
  await page.waitForTimeout(1500);
  const w2 = await state();
  ok(w1.setup === 'puck' && w1.wait && w1.hold === 0 && w1.go === '퍽 등록하기' && /^퍽 등록하기를 누르고/.test(w1.hint) && !w1.puck
    && c1.setup === 'puck' && !c1.wait && c1.go === '' && /그대로 3초/.test(c1.hint)
    && w2.puck && w2.setup === 'stick' && w2.wait && w2.hold === 0 && w2.go === '스틱 등록하기' && /^스틱 등록하기를 누르고/.test(w2.hint) && !w2.stick,
    'setup 2/3: the 3 s count starts only after Register puck; after the puck the stick waits for Register stick even with something in the circle', JSON.stringify({ w1, c1, w2 }));
  await page.click('#setup-go');
  await page.waitForSelector('#test-bar:not(.hidden)', { timeout: 6000 });
  const s3 = await page.evaluate(() => ({ stick: window.__puckTrainer.settings.stickModel?.r, legend: !!document.querySelector('#sep-legend') }));
  ok(s3.stick === 249 && !s3.legend, 'pressing Register stick counts 3 s, registers the tape and moves on to 3/3 (no color legend on screen)', JSON.stringify(s3));
  ok(errors.length === 0, 'setup 2/3 step by step: no console errors', errors.join(' | '));
  await context.close();
}

// ---- 9-3) 저절로 이어서 등록 (2026-12-23): 원이 비어야 시작, 퍽을 뺄 때까지 기다림, 퍽을 스틱으로 받지 않음, 장갑 거절. 단추 없이 끝까지 ----
{
  const R = await import('../src/reg-shape.js');
  const W = 240, H = 135, bg = { r: 235, g: 236, b: 234 };
  const paint = (f, col = [20, 22, 24]) => { const data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, c = f(x - 120, y - 67) || [bg.r, bg.g, bg.b]; const q = c === true ? col : c; data[o] = q[0]; data[o + 1] = q[1]; data[o + 2] = q[2]; data[o + 3] = 255; } return { data, width: W, height: H }; };
  const PUCK = { area: 44 };
  const v = (t, f, area = 44, like = false) => R.regVerdict(t, { area }, R.wholeShape(paint(f), { x: 120, y: 67, area }, bg, 120, 47), 110, PUCK, like);
  const disc = (r, k = 1) => (x, y) => x * x + (y / k) ** 2 <= r * r;
  const glove = (x, y) => { const a = x * 0.88 + y * 0.48, b = -x * 0.48 + y * 0.88; return (a / 10) ** 2 + (b / 7) ** 2 <= 1 || ((a - 10) / 6) ** 2 + (b / 5) ** 2 <= 1; };
  const blade = (x, y) => (Math.abs(y + x * 0.1) <= 3 && x > -20 && x < 14) || (Math.abs(x - 12 + y * 0.25) <= 1.5 && y < 0 && y > -60);
  const got = { puck: v('puck', disc(3.8)), logo: v('puck', (x, y) => { const q = x * x + y * y; return q <= 16 && !(q <= 1.3) }), low: v('puck', disc(4.2, 0.62)), glove: v('puck', glove, 150), foot: v('puck', (x, y) => Math.abs(x) <= 6 && y < 8, 150), touch: v('puck', (x, y) => disc(3.8)(x, y) || (Math.abs(x - 3 + y * 0.2) <= 1.2 && y < 0 && y > -60)),
    sBlade: v('stick', blade, 220), sPuck: v('stick', disc(3.8)), sGlove: v('stick', glove, 150), sBoth: v('stick', blade, 95, true), sBlack: v('stick', blade, 220, true) };
  const want = { puck: 'ok', logo: 'ok', low: 'ok', glove: 'big', foot: 'held', touch: 'held', sBlade: 'ok', sPuck: 'puck', sGlove: 'short', sBoth: 'puck', sBlack: 'ok' };
  const okV = Object.keys(want).every((k) => got[k] === want[k]);
  console.log(`${okV ? 'PASS' : 'FAIL'} hands-free registration gate: pucks (with a white logo, or flat from a low camera) and blades pass; glove, foot, a held puck and a puck in place of the stick do not (${JSON.stringify(got)})`); if (!okV) failed = true;

  const context = await browser.newContext({ locale: 'ko-KR', permissions: ['camera'], viewport: { width: 1180, height: 820 } }), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/play/index.html`); await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.click('#btn-camera'); await page.waitForSelector('#area-step:not(.hidden)', { timeout: 15000 });
  await page.evaluate(() => { const V = window.__puckTrainer.vision, none = { status: 'none', bg: { r: 240, g: 240, b: 236 }, th: 42 };
    const O = { puck: [{ r: 20, g: 24, b: 39, area: 60 }, { long: 9, ratio: 1.1, solid: 0.97, edge: 0, angle: 0, n: 60 }], glove: [{ r: 22, g: 22, b: 24, area: 150 }, { long: 23, ratio: 1.5, solid: 0.94, edge: 0, angle: 0.5, n: 330 }], blade: [{ r: 249, g: 115, b: 22, area: 220 }, { long: 60, ratio: 3, solid: 0.4, edge: 0, angle: 0.3, n: 400 }] };
    window.__put = 'puck'; V.autoCalibSample = () => (O[window.__put] ? { status: 'ok', cx: 60, cy: 40, bg: none.bg, th: 42, dist: 150, need: 20, ...O[window.__put][0] } : none);
    V.regShape = () => (O[window.__put] ? { shape: O[window.__put][1], areaW: 110 } : null); });
  const st = () => page.evaluate(() => { const T = window.__puckTrainer; return { setup: T.app.setup, phase: T.app.reg?.phase || '', hint: document.querySelector('#setup-hint').textContent, hold: T.app.calib.hold || 0, puck: T.settings.puckModel.area > 0, stick: T.settings.stickModel?.r || 0, go: !!document.querySelector('#setup-go').offsetParent }; });
  const put = (o) => page.evaluate((o) => { window.__put = o; }, o);
  await page.click('#area-done'); await page.waitForSelector('#setup-bar:not(.hidden)');
  await page.waitForTimeout(4200); const s1 = await st(); // 처음부터 놓여 있던 퍽은 세지 않는다
  await put(null); await page.waitForFunction(() => window.__puckTrainer.app.reg?.phase === 'place'); await put('glove'); await page.waitForTimeout(3800); const s2 = await st();
  await put('puck'); await page.waitForFunction(() => window.__puckTrainer.app.setup === 'stick', null, { timeout: 8000 }); await page.waitForTimeout(4200); const s3 = await st(); // 퍽을 안 치우면 끝없이 기다린다
  await put(null); await page.waitForFunction(() => window.__puckTrainer.app.reg?.phase === 'place', null, { timeout: 8000 }); await put('puck'); await page.waitForTimeout(3800); const s4 = await st();
  await put('glove'); await page.waitForTimeout(3800); const s5 = await st();
  await put('blade'); await page.waitForSelector('#test-bar:not(.hidden)', { timeout: 8000 }); const s6 = await st();
  const okF = s1.phase === 'empty' && !s1.puck && !s1.go && s2.setup === 'puck' && !s2.puck && /^퍽보다 커요/.test(s2.hint) && s3.phase === 'clear' && !s3.stick && /^퍽\s등록\s끝/.test(s3.hint) && s4.setup === 'stick' && !s4.stick && /^먼저 퍽을/.test(s4.hint) && s5.setup === 'stick' && !s5.stick && s6.setup === 'test' && s6.stick === 249;
  console.log(`${okF ? 'PASS' : 'FAIL'} hands-free registration: waits for an empty circle, refuses a glove, waits without a limit for the puck to be cleared, never takes the puck as the stick, needs no button (${JSON.stringify({ s1, s2, s3, s4, s5, s6 })})`); if (!okF) failed = true;
  // 하나씩 단추로 바꾸면 예전처럼 단추가 나온다
  await page.evaluate(() => document.querySelector('#test-repuck').click()); await page.click('#setup-ways'); await page.click('#setup-mode'); await page.waitForTimeout(300);
  const b1 = await page.evaluate(() => ({ go: document.querySelector('#setup-go').offsetParent ? document.querySelector('#setup-go').textContent : '', saved: JSON.parse(localStorage.getItem('puck-trainer.settings.v1')).setupByButton, wait: window.__puckTrainer.app.calib.wait }));
  const okB = /^퍽\s등록하기$/.test(b1.go) && b1.saved === true && b1.wait && !errors.length;
  console.log(`${okB ? 'PASS' : 'FAIL'} one at a time with buttons is still there and is remembered (${JSON.stringify({ b1, errors })})`); if (!okB) failed = true;
  await context.close();
}

// ---- 8) 바로가기 만들기 + 오프라인 실행 (src/install.js, sw.js) ----
{
  const { installKind, swAllowed, isMobileUa } = await import('../src/install.js');
  const UA = {
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
    androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
    kakaoAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36;KAKAOTALK 2610420',
    kakaoIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.5',
    samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  };
  const kinds = {
    iphone: installKind(UA.iphone, 5, true), ipadDesktop: installKind(UA.macSafari, 5, false), macSafari: installKind(UA.macSafari, 0, false),
    macChrome: installKind(UA.macChrome, 0, true), winFirefox: installKind(UA.winFirefox, 0, false), androidFirefox: installKind(UA.androidFirefox, 5, false),
    kakaoAndroid: installKind(UA.kakaoAndroid, 5, false), kakaoIos: installKind(UA.kakaoIos, 5, false), samsung: installKind(UA.samsung, 5, true),
  };
  const want = { iphone: 'ios', ipadDesktop: 'ios', macSafari: 'mac', macChrome: 'prompt', winFirefox: 'drag', androidFirefox: 'android', kakaoAndroid: 'inapp', kakaoIos: 'inapp', samsung: 'prompt' };
  const sw = [swAllowed(new URL('https://puck-trainer.com/')), swAllowed(new URL('https://www.puck-trainer.com/en/')), swAllowed(new URL('http://127.0.0.1:8000/')), swAllowed(new URL('http://127.0.0.1:8000/?sw=1')),
    swAllowed(new URL('https://192.168.0.5:8443/')), swAllowed(new URL('https://copy.example.com/')), swAllowed(new URL('http://puck-trainer.com/'))];
  const mob = [isMobileUa(UA.iphone), isMobileUa(UA.macSafari, 5), isMobileUa(UA.macSafari, 0), isMobileUa(UA.winFirefox), isMobileUa(UA.samsung)];
  const ok0 = JSON.stringify(kinds) === JSON.stringify(want) && sw.join() === 'true,true,false,true,false,false,false' && mob.join() === 'true,true,false,false,true';
  console.log(`${ok0 ? 'PASS' : 'FAIL'} install: how to add a shortcut on each browser (install prompt / iPhone share / Mac Dock / drag / app-in-app), service worker only on the official https address or ?sw=1 ${JSON.stringify({ kinds, sw, mob })}`);
  if (!ok0) failed = true;
}
{
  // 오프라인: 공식 주소처럼 서비스 워커를 켜고(?sw=1) 한 번 연 뒤, 서버를 꺼도 첫 화면이 열리고 체험 게임이 시작된다.
  // 저장 안 된 페이지는 '인터넷 연결이 필요해요' 안내. 이 검사만 자기 서버를 쓴다 (꺼야 하니까. Firebase 설정은 null 로)
  const srv = http.createServer(async (req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (path === '/src/firebase-config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end("export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n"); }
    const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(data); } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b2 = `http://127.0.0.1:${srv.address().port}`;
  const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1180, height: 820 } });
  await context.addInitScript(() => { window.__puckNoLineBreak = true; });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await context.route(/gstatic\.com\/firebasejs/, (r) => r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${b2}/play/?sw=1`); // 게임은 /play/ (첫 주소 / 는 하키 허브, 2026-12-05)
  await page.waitForFunction(() => window.__puckTrainer?.account);
  // 서비스 워커가 페이지를 맡고 첫 화면 파일을 다 저장할 때까지 기다린다 (최대 15초)
  let saved = 0;
  for (let i = 0; i < 60 && !saved; i++) {
    saved = await page.evaluate(async () => {
      if (!navigator.serviceWorker.controller) return 0;
      const c = await caches.open('puck-trainer-v2');
      const need = ['/play/', '/style.css', '/src/main.js', '/src/install.js', '/src/game.js', '/src/i18n-en.js', '/manifest.webmanifest'];
      const got = await Promise.all(need.map((p) => c.match(location.origin + p)));
      return got.every(Boolean) ? (await c.keys()).length : 0;
    }).catch(() => 0);
    if (!saved) await page.waitForTimeout(250);
  }
  srv.close(); srv.closeAllConnections();
  const down = await page.request.get(`${b2}/`).then(() => 'up', () => 'down');
  await page.goto(`${b2}/play/?sw=1&c=TEST-CODE`);
  await page.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 10000 }).catch(() => {});
  const off = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', app: !!window.__puckTrainer, ctrl: !!navigator.serviceWorker.controller }));
  let trial = false;
  if (off.app) {
    await page.evaluate(() => document.querySelector('#btn-mouse').click());
    trial = await page.waitForSelector('#panel-mode:not(.hidden)', { timeout: 5000 }).then(() => true, () => false);
  }
  const res404 = await page.goto(`${b2}/compare/`);
  const offlinePage = { status: res404?.status(), text: await page.textContent('h1').catch(() => '') };
  const ok3 = saved > 10 && down === 'down' && off.app && off.ctrl && /퍽 드리블 트레이너/.test(off.h1) && trial && offlinePage.status === 503 && /인터넷 연결이 필요해요/.test(offlinePage.text) && !errors.length;
  console.log(`${ok3 ? 'PASS' : 'FAIL'} offline: after one visit the service worker keeps the app, so with the server off the first screen (even with ?c=…) opens and a camera-free game starts; an unsaved page says it needs the internet ${JSON.stringify({ saved, down, ...off, trial, offlinePage, errors })}`);
  if (!ok3) failed = true;
  await context.close();
}

// ---- 9) 운영자 화면 탭: 운영 · 노출 정보 (src/visibility.js) ----
{
  const context = await newCtx({ viewport: { width: 1180, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/play/`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.evaluate(async () => {
    const a = window.__puckTrainer.account;
    a._putCode('VISCODE1', { type: 'beta', maxUses: 0, expiresAt: Date.now() + 7 * 864e5 });
    await a.register({ loginId: 'visadmin', password: 'vis12345', nick: 'test123', country: 'KR', team: 'Ops', age: 30, code: 'VISCODE1', stick: 'L' });
  });
  await page.click('#btn-camera');
  await skipSetup(page);
  await more(page, '#btn-settings');
  await page.click('#btn-settings-admin');
  await page.waitForSelector('#panel-admin:not(.hidden)');
  const vis = (sel) => page.evaluate((s) => !document.querySelector(s).classList.contains('hidden'), sel);
  const start = { ops: await vis('#adm-tab-ops'), seo: await vis('#adm-tab-seo') };
  await page.click('#adm-tabbtn-seo');
  await page.waitForFunction(() => /아직 점검 기록이 없습니다/.test(document.querySelector('#vis-body').textContent));
  const switched = { ops: await vis('#adm-tab-ops'), seo: await vis('#adm-tab-seo'), sel: await page.getAttribute('#adm-tabbtn-seo', 'aria-selected') };
  const snaps = [
    { v: 1, date: '2026-11-26', at: '25:99', consoles: { google: { indexed: 6, clicks: 3 }, naver: { indexed: 0 } },
      searches: [{ q: '퍽 드리블 트레이너', google: 3, naver: null }], ai: [{ ai: 'gemini', q: '한국어 추천', result: 'absent' }] },
    { v: 1, date: '2026-11-30', at: '09:12', auto: true, summary: '구글 색인이 늘었다', consoles: { google: { indexed: 8, sitemapPages: 10, clicks: 11, impressions: 104, ctr: 10.6, position: 9.2,
      queries: [{ name: 'stick handling game', clicks: 0, impressions: 5 }], pages: [{ name: 'https://puck-trainer.com/en/games/', clicks: 2, impressions: 9 }],
      indexedAsOf: '2026-11-25', fresh: { clicks: 3, impressions: 291, position: 15.3, period: '11/29 07시~11/30 06시', queries: [{ name: '하키 퍽', clicks: 0, impressions: 5 }] },
      ai: { clicks: 18, impressions: 282, ctr: 6.4, asOf: '2026-11-28', pages: [{ name: 'https://puck-trainer.com/en/', clicks: 8, impressions: 34 }], countries: [{ name: '미국', clicks: 4, impressions: 45 }] },
      daily: [{ date: '2026-11-29', clicks: 2, impressions: 30 }, { date: 'bad', clicks: 9 }, { date: '2026-11-28', clicks: 1, impressions: 12 }] }, naver: { indexed: 0, note: '콘솔 로그인 필요' } },
      traffic: { users7d: 38, realtime30m: 0, asOf: '2026-11-29' },
      searches: [{ q: '퍽 드리블 트레이너', google: 1, naver: null, daum: 7 }, { q: 'stick handling game (미국)', google: 12, bing: null }],
      ai: [{ ai: 'gemini', q: '한국어 추천', result: 'recommended', rank: 1 }, { ai: 'chatgpt', q: '한국어 추천', result: 'weird', rank: 3 }],
      mentions: [{ where: 'Threads', title: '<img src=x onerror="window.__xss=1">들어가 봤습니다', url: 'https://www.threads.com/@a/post/1' },
        { where: 'X', title: '나쁜 주소', url: 'javascript:alert(1)' }],
      todo: ['네이버 블로그 글 발행'] },
  ];
  await page.fill('#vis-json', JSON.stringify(snaps));
  await page.click('#vis-save');
  await page.waitForFunction(() => document.querySelectorAll('#vis-date option').length === 2 && document.querySelector('#vis-body .me-stat'));
  const shown = await page.evaluate(() => {
    const body = document.querySelector('#vis-body');
    const tiles = [...body.querySelectorAll('.me-stat')].map((t) => t.textContent.replace(/\s+/g, ' ').trim());
    const rankRow = [...body.querySelectorAll('.vis-table tbody tr')][0]?.textContent.replace(/\s+/g, ' ').trim();
    const ai = [...body.querySelectorAll('.vis-ai')].map((x) => x.textContent.replace(/\s+/g, ' ').trim());
    const links = [...body.querySelectorAll('.vis-list a')].map((a) => [a.getAttribute('href'), a.rel]);
    // 대시보드: 추이 그래프(날짜별 숫자, 옛것부터), 나라별 묶음 줄, 순위 진하기, 검색엔진별 칸, 내 사이트 주소는 경로만
    const dash = { charts: body.querySelectorAll('.vis-chart svg').length, tips: [...body.querySelectorAll('.vis-chart')].map((c) => [...c.querySelectorAll('.vis-pt')].map((p) => p.dataset.tip).join(' | ')),
      grp: [...body.querySelectorAll('.vis-table tr.vis-grp')].map((r) => r.textContent.trim()), grouped: body.querySelector('.vis-table tr.vis-grp + tr')?.textContent.replace(/\s+/g, ' ').trim(),
      shades: [...body.querySelectorAll('.vis-table .vis-rank')].map((c) => c.className.replace('vis-rank ', '')).join(), engs: [...body.querySelectorAll('.vis-eng')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
      page: [...body.querySelectorAll('.vis-minis')].at(-1)?.textContent.includes('/en/games/') && ![...body.querySelectorAll('.vis-minis')].some((m) => m.textContent.includes('https://puck-trainer.com')),
      tags: [...body.querySelectorAll('.vis-kpi')].map((k) => k.querySelector('.vis-asof')?.textContent || '-').join(), fresh: body.querySelector('.vis-fresh')?.textContent.replace(/\s+/g, ' ').trim(), gai: body.querySelector('.vis-gai')?.textContent.replace(/\s+/g, ' ').trim(), freshAt: [...body.querySelectorAll('.vis-asof[data-ugc]')].map((x) => x.textContent).join(),
      meters: body.querySelectorAll('.vis-kpi .vis-meter').length, sparks: body.querySelectorAll('.vis-kpi .vis-spark').length };
    return { dash, first: document.querySelector('#vis-date').value, dates: [...document.querySelectorAll('#vis-date option')].map((o) => o.textContent), tiles, rankRow, ai, links,
      xss: !!window.__xss, img: !!body.querySelector('img'), msg: document.querySelector('#vis-msg').textContent, text: body.textContent,
      auto: { head: document.querySelector('#vis-auto b')?.textContent, state: document.querySelector('#vis-auto')?.dataset.state } };
  });
  // 매일 자동 점검 상태 (src/visibility.js autoStatus): 오늘 것이 있으면 done(시각 포함), 점검 시각 전이면 wait, 지났는데 없으면 late
  const autoCases = await page.evaluate(async () => {
    const { autoStatus, VIS_AUTO_HOUR: H } = await import('/src/visibility.js');
    const at = (h) => new Date(2026, 11, 9, h, 30);
    const list = [{ date: '2026-12-08' }];
    return { H, done: autoStatus([...list, { date: '2026-12-09', at: '09:12' }], at(H + 1)), doneNoAt: autoStatus([{ date: '2026-12-09' }], at(H)).text,
      wait: autoStatus(list, at(H - 1)).state, late: autoStatus(list, at(H + 2)).state, empty: autoStatus([], at(H + 2)).state };
  });
  await page.selectOption('#vis-date', '1');
  const older = await page.evaluate(() => document.querySelector('#vis-body').textContent);
  await page.fill('#vis-json', '{ 이건 JSON 이 아님');
  await page.click('#vis-save');
  const bad = await page.evaluate(() => ({ t: document.querySelector('#vis-msg').textContent, err: document.querySelector('#vis-msg').classList.contains('error') }));
  await page.click('#vis-del');
  await page.waitForFunction(() => document.querySelectorAll('#vis-date option').length === 1);
  const left = await page.evaluate(() => [...document.querySelectorAll('#vis-date option')].map((o) => o.textContent));
  await page.click('#adm-tabbtn-ops');
  const back = { ops: await vis('#adm-tab-ops'), seo: await vis('#adm-tab-seo') };
  const t = shown.tiles.join(' | ');
  const ok = start.ops && !start.seo && !switched.ops && switched.seo && switched.sel === 'true'
    && shown.first === '0' && shown.dates.join() === '2026-11-30,2026-11-26'
    && /8쪽\s*\+2/.test(t) && t.includes('사이트맵 10쪽 중') && /1\/1 \+1/.test(t) && t.includes('지금(30분) 0명')
    && /1위\s*▲2/.test(shown.rankRow) && shown.rankRow.includes('7위') && shown.ai.some((x) => /추천에 나옴 \(1번째\)\s*전: 안 나옴/.test(x)) && shown.ai.includes('확인 못 함')
    && shown.links.length === 1 && shown.links[0][0] === 'https://www.threads.com/@a/post/1' && /noopener/.test(shown.links[0][1])
    && !shown.xss && !shown.img && shown.text.includes('<img src=x') && shown.text.includes('콘솔 로그인 필요') && /점검 2건을 저장했습니다/.test(shown.msg)
    && older.includes('처음 점검이라 비교할 기록이 없습니다') && /JSON을 읽지 못했습니다/.test(bad.t) && bad.err
    && shown.text.includes('자동 점검') && shown.text.includes('점검 시각 09:12') && !older.includes('점검 시각') && !older.includes('자동 점검')
    && shown.auto.head === `매일 오전 ${autoCases.H}시 자동 점검` && ['wait', 'late'].includes(shown.auto.state)
    && autoCases.done.state === 'done' && autoCases.done.text === '오늘 09:12 점검이 들어와 있어요' && autoCases.doneNoAt === '오늘 점검이 들어와 있어요'
    && autoCases.wait === 'wait' && autoCases.late === 'late' && autoCases.empty === 'late'
    && left.join() === '2026-11-30' && back.ops && !back.seo && !errors.length
    && shown.dash.charts === 2 && shown.dash.tips[0] === '11/28: 1 | 11/29: 2' && shown.dash.tips[1] === '11/28: 12 | 11/29: 30'
    && shown.dash.grp.join() === '미국' && /^stick handling game\s*12위/.test(shown.dash.grouped || '') && shown.dash.shades === 't3,t10,t20'
    && shown.dash.engs.length === 4 && /^구글\s*8쪽 \+2\s*색인/.test(shown.dash.engs[0]) && shown.dash.engs[2].includes('콘솔 로그인 필요') && shown.dash.page
    && shown.dash.tags === '11/29까지,11/29까지,11/25 기준,11/30 확인,11/30 확인,11/29까지' && /^클릭3노출291평균 순위15\.3위.*하키 퍽/.test(shown.dash.fresh || '') && shown.dash.freshAt === '11/29 07시~11/30 06시' && /^클릭18노출282클릭률6\.4%.*\/en\/.*미국/.test(shown.dash.gai || '') && !older.includes('구글 검색의 생성형 AI 기능') && !older.includes('구글 최근 24시간')
    && shown.dash.meters === 3 && shown.dash.sparks >= 1 && /1\/2/.test(t) && !shown.ai.some((x) => /3번째/.test(x));
  console.log(`${ok ? 'PASS' : 'FAIL'} operator tabs: Operations / Visibility dashboard (KPI tiles, daily trend charts, rank grid by country, engine cards), pasted check results saved by date, compared with the previous check, unsafe text and links neutralised, bad JSON reported, a date deleted; daily automatic check time and today's status shown, check time kept only when valid ${JSON.stringify({ start, switched, autoCases, shown: { ...shown, text: undefined }, older: older.slice(0, 60), bad, left, back, errors })}`);
  if (!ok) failed = true;
  // ?ops=seo 주소: 운영자로 로그인돼 있으면 카메라 없이 운영자 화면의 노출 정보 탭이 바로 열리고, 주소에서 ?ops 는 지운다 (예약 점검, 휴대폰 즐겨찾기)
  await page.goto(`${base}/play/?ops=seo`);
  await page.waitForSelector('#panel-admin:not(.hidden)', { timeout: 8000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('#vis-auto b'), null, { timeout: 8000 }).catch(() => {});
  const link = await page.evaluate(() => ({ admin: !document.querySelector('#panel-admin').classList.contains('hidden'), seo: !document.querySelector('#adm-tab-seo').classList.contains('hidden'),
    search: location.search, auto: document.querySelector('#vis-auto b')?.textContent, cam: !!window.__puckTrainer.app.started }));
  // 운영자가 아니면 ?ops 는 아무것도 열지 않는다
  await page.evaluate(() => window.__puckTrainer.account.logout?.());
  await page.goto(`${base}/play/?ops=seo`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.waitForTimeout(600);
  const guestLink = await page.evaluate(() => ({ admin: !document.querySelector('#panel-admin').classList.contains('hidden'), search: location.search }));
  const linkOk = link.admin && link.seo && link.search === '' && /자동 점검/.test(link.auto || '') && !link.cam && !guestLink.admin && guestLink.search === '' && !errors.length;
  console.log(`${linkOk ? 'PASS' : 'FAIL'} ?ops=seo opens the operator screen on the visibility tab without the camera (operators only), and the link is cleaned from the address (${JSON.stringify({ link, guestLink, errors })})`);
  if (!linkOk) failed = true;
  await context.close();
}

// ---- 줄내림 (src/linebreak.js): 글자는 그대로 두고 줄이 갈리는 자리만 정한다 (한국어 화면만) ----
{
  const ok = (cond, name, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); if (!cond) failed = true; };
  const { glue } = await import('../src/linebreak.js');
  const plain = (t) => t.replace(/\u00a0/g, ' ');
  const samples = ['게임을 누르면 위 화면에서 카메라 없이 체험할 수 있어요.', '월회비 말고 드는 비용과 입단 전에 클럽에 물어볼 것을 정리했어요.', '가입 없이 바로 해요. 랭킹에 올리려면 무료 가입 (만 14세 미만은 보호자 동의)', '퍽을 네 모서리 표적에', '1분 × 3'];
  const glued = samples.map(glue);
  ok(glued.every((g, i) => plain(g) === samples[i]) && glued[0].includes('수\u00a0있어요') && glued[0].includes('카메라\u00a0없이') && glued[1].includes('물어볼\u00a0것을') && glued[2].includes('(만\u00a014세') && glued[4] === '1분\u00a0×\u00a03',
    'line breaks: only spaces between words that belong together become non-breaking, the words stay the same', JSON.stringify(glued.map((g) => g.replace(/\u00a0/g, '_'))));
  const context = await newCtx({ lineBreaks: true, viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // 사용 가이드의 머리글(두 문장 이상)은 문장마다 줄을 잡는다
  await page.goto(`${base}/guide/`);
  await page.waitForFunction(() => document.querySelector('.lead')?.textContent.trim().length > 0);
  await page.waitForTimeout(400);
  const hub = await page.evaluate(() => { const p = document.querySelector('.lead'); return { snt: p.querySelectorAll(':scope > .snt').length, text: p.textContent.trim() }; });
  ok(hub.snt >= 2 && /\.\s/.test(hub.text), 'line breaks: the guide lead keeps each of its sentences together', JSON.stringify(hub));
  // 게임 화면: 뒤에 긴 괄호가 붙은 안내는 괄호를 통째로 다음 줄로. 게임 중 영어로 바꾸면 원문으로 되돌린 뒤 번역되고(한국어가 남지 않음), 한국어로 돌아오면 다시
  await page.goto(`${base}/play/index.html`);
  await page.waitForFunction(() => window.__puckTrainer?.account);
  await page.click('#btn-camera');
  await skipSetup(page);
  const note = () => page.evaluate(() => { const n = document.querySelector('.rank-note'); return { snt: n.querySelectorAll('.snt').length, text: n.textContent.trim(), nb: document.querySelector('#app').textContent.includes('\u00a0') }; });
  const ko1 = await note();
  await more(page, '#btn-settings');
  await page.click('#panel-settings [data-lang="en"]'); await page.waitForTimeout(400);
  const en = await note();
  await page.click('#panel-settings [data-lang="ko"]'); await page.waitForTimeout(400);
  const ko2 = await note();
  ok(ko1.snt === 2 && ko1.nb && en.snt === 0 && !en.nb && /^Separate rankings/.test(en.text) && !/[가-힣]/.test(en.text) && ko2.snt === 2 && ko2.text === ko1.text && !errors.length,
    'line breaks in the game: a long trailing note in brackets moves to its own line; switching to English mid-game translates cleanly and switching back re-applies', JSON.stringify({ ko1, en, ko2, errors }));
  await context.close();
}

// ---- 새 게임 화면 (play/v1, 2026-12-19): 체험(마우스)으로 아케이드 한 판 -> 실제 결과 창, 새 랭킹 키. 게임을 바꾸면 그 화면과 길이로 ----
{
  const ok = (cond, name, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); if (!cond) failed = true; };
  const gl = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await gl.newContext({ locale: 'ko-KR', viewport: { width: 1280, height: 800 } });
  await c.addInitScript(() => { window.__puckNoLineBreak = true; });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  const page = await c.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/play/index.html`);
  await page.evaluate(() => document.querySelector('#btn-mouse').click());
  await page.waitForSelector('#panel-mode:not(.hidden)');
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  await page.waitForFunction(() => window.__v1?.el?.contentWindow?.v1?.name === 'arcade', null, { timeout: 60000 });
  const before = await page.evaluate(() => ({ on: document.querySelector('#stage').classList.contains('v1-on'), src: window.__v1.el.getAttribute('src'), ph: window.__v1.el.contentWindow.v1.game.phase,
    dur: window.__v1.el.contentWindow.v1.game.dur, ctl: [...document.querySelectorAll('#controls .btn')].filter((b) => b.offsetParent).length }));
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__puckTrainer.game.running && window.__v1.el.contentWindow.v1.game.phase === 'play', null, { timeout: 60000 });
  // 일시 정지 (2026-12-19): 게임 중 단추는 '일시 정지'. 누르면 끝나지 않고 멈춘 창 (계속하기, 다시 시작, 게임 고르기). 계속하기는 하던 판을 이어서, 다시 시작은 결과 창 없이 처음부터
  const pz = await page.evaluate(async () => {
    const w = (t) => new Promise((r) => setTimeout(r, t)), g = window.__puckTrainer.game, vg = () => window.__v1.el.contentWindow.v1.game, vis = (q) => !document.querySelector(q).classList.contains('hidden');
    const label = document.querySelector('#btn-start').textContent.trim();
    vg().score = 7; document.querySelector('#btn-start').click(); await w(200);
    const t1 = vg().t, e1 = g.elapsed; await w(700);
    const paused = { open: vis('#panel-pause'), running: g.running, frozen: vg().t === t1 && g.elapsed === e1, btns: [...document.querySelectorAll('.pause-btns .btn')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()).join(',') };
    document.querySelector('#btn-pause-resume').click(); await w(1000);
    const resumed = { closed: !vis('#panel-pause'), running: g.running, moved: vg().t > t1, score: vg().score, result: vis('#panel-result') };
    document.querySelector('#btn-start').click(); await w(200); document.querySelector('#btn-pause-restart').click(); await w(1200);
    const restarted = { running: g.running, phase: vg().phase, score: vg().score, result: vis('#panel-result'), pause: vis('#panel-pause') };
    document.querySelector('#btn-start').click(); await w(200); document.querySelector('#btn-pause-modes').click(); await w(400);
    const quit = { running: g.running, modes: vis('#panel-mode'), result: vis('#panel-result'), pause: vis('#panel-pause') };
    document.querySelector('#panel-mode').classList.add('hidden'); await w(300);
    return { label, paused, resumed, restarted, quit };
  });
  ok(pz.label === '일시 정지' && pz.paused.open && pz.paused.running && pz.paused.frozen && pz.paused.btns === '계속하기,다시 시작,게임 고르기'
    && pz.resumed.closed && pz.resumed.running && pz.resumed.moved && pz.resumed.score === 7 && !pz.resumed.result
    && pz.restarted.running && pz.restarted.phase === 'count' && pz.restarted.score === 0 && !pz.restarted.result && !pz.restarted.pause
    && !pz.quit.running && pz.quit.modes && !pz.quit.result && !pz.quit.pause,
    'pause: the button pauses instead of ending (game and clock frozen); resume continues the same game, restart starts over without a result panel, pick a game opens the chooser', JSON.stringify(pz));
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__puckTrainer.game.running && window.__v1.el.contentWindow.v1.game.phase === 'play', null, { timeout: 60000 });
  await page.evaluate(() => { const g = window.__v1.el.contentWindow.v1.game; g.t = g.dur - 0.2; });
  await page.waitForSelector('#panel-result:not(.hidden)', { timeout: 60000 });
  const res = await page.evaluate(() => ({ body: document.querySelector('#result-body').innerText, key: window.__puckTrainer.app.lastResult?.rankKey, v1: !!window.__puckTrainer.app.lastResult?.v1 }));
  await closeResult(page); await page.waitForTimeout(150);
  if (!(await page.isVisible('#panel-mode'))) await page.click('#btn-mode'); // 결과를 닫으면 게임 고르기로 (2026-12-22)
  await page.click(await deckTo(page, 'quick'));
  await page.waitForFunction(() => window.__v1?.el?.contentWindow?.v1?.name === 'quickhands' && window.__v1.el.contentWindow.v1.game.dur === 60, null, { timeout: 60000 });
  const quick = await page.evaluate(() => ({ src: window.__v1.el.getAttribute('src'), dur: window.__v1.el.contentWindow.v1.game.dur }));
  ok(before.on && before.src === '/play/v1/arcade/' && before.ph === 'ready' && before.dur === 60 && before.ctl === 7 /* 체험: 바닥 맞추기와 등록 대신 '카메라로 하기' */
    && /점수/.test(res.body) && res.key === 'v2_arcade@60' && res.v1 && quick.src === '/play/v1/quickhands/' && quick.dur === 60 && !errors.length,
    'v1 screens: the new arcade screen fills the stage, Start plays it, the end shows the real result panel on the new ranking (v2_arcade@60); picking quick hands loads its screen, 1 min in all (3 sets of 20 s)',
    JSON.stringify({ before, res: { ...res, body: res.body.slice(0, 80) }, quick, errors: errors.slice(0, 3) }));
  // 코스: 게임마다 고른 시간 (2026-12-19). 1분이면 코스 카드가 'N게임 N분', 첫 게임(퀵 핸즈)도 1분
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  if (!(await page.isVisible('#panel-mode'))) await page.click('#btn-mode');
  await page.click(await deckTo(page, 'quick'));
  await page.click('#btn-mode');
  const deckMin = await page.evaluate(() => document.querySelector('#mode-list .deck-card.cur .course-go')?.textContent.replace(/\s+/g, ' ').trim());
  ok(/2게임 2분/.test(deckMin || ''), 'course card shows games x chosen minutes (speed course at 1 min = 2 games, 2 min)', deckMin);
  await page.evaluate(() => document.querySelector('#panel-mode').classList.add('hidden'));
  // 준비되기 전의 시작 (2026-12-23): 화면을 불러오는 동안 시작을 눌러도 예전 엔진이 덮개 밑에서 돌지 않고, 화면이 뜨면 그 화면에서 3, 2, 1
  await c.route(/play\/v1\/signal\/look\.js/, async (r) => { await new Promise((s) => setTimeout(s, 1500)); await r.continue(); });
  await page.evaluate(() => { window.__puckTrainer.game.setMode('signal'); });
  await page.waitForFunction(() => window.__v1.name === 'signal');
  await page.evaluate(() => document.querySelector('#btn-start').click());
  const early = await page.evaluate(() => ({ running: window.__puckTrainer.game.running, waits: window.__v1.start?.mode }));
  await page.waitForFunction(() => window.__puckTrainer.game.running && window.__v1.el.contentWindow.v1.game.phase !== 'ready', null, { timeout: 60000 });
  const late = await page.evaluate(() => ({ v1: window.__puckTrainer.game.v1, name: window.__v1.el.contentWindow.v1.name, ph: window.__v1.el.contentWindow.v1.game.phase }));
  // 게임 중에 언어나 난이도가 바뀌어도 하던 화면을 버리지 않는다
  const kept = await page.evaluate(async () => { const el = window.__v1.el, s = window.__puckTrainer.settings, d = s.difficulty; s.difficulty = d === 'hard' ? 'easy' : 'hard'; await new Promise((r) => setTimeout(r, 400)); const same = window.__v1.el === el && window.__puckTrainer.game.running; s.difficulty = d; window.__puckTrainer.game.stop('manual'); document.querySelector('#panel-result').classList.add('hidden'); return same; });
  ok(!early.running && early.waits === 'signal' && late.v1 && late.name === 'signal' && late.ph === 'count' && kept, 'v1 start: pressing Start while the game screen is still loading waits for it (the old engine never runs underneath), and a settings change mid-game keeps the running screen', JSON.stringify({ early, late, kept }));
  // 다음 코스 (2026-12-23): 와이드로 넘어가면 화면이 얼었다. 결과 창 -> 다음 코스 -> 그 코스 첫 게임이 새 화면에서 시작
  const next = [];
  for (const from of ['control', 'sense']) {
    await page.evaluate(async (id) => {
      const { findCourse } = await import('/src/course.js'), { findMode } = await import('/src/game.js'), d = findCourse(id);
      document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); // 앞에서 그만둔 판이 연 고르기 창
      window.__puckTrainer.courseResult({ def: d, results: d.steps.map((s) => ({ mode: findMode(s.mode), score: 10, shown: 10, items: [], stars: 1 })) });
      document.querySelector('#btn-result-next').click();
    }, from);
    await page.waitForFunction(() => window.__puckTrainer.game.running && window.__v1.el.contentWindow.v1.game.phase !== 'ready', null, { timeout: 60000 });
    next.push(await page.evaluate(() => { const g = window.__puckTrainer.game, w = window.__v1.el.contentWindow.v1, r = { mode: g.mode.id, v1: g.v1, ph: w.game.phase }; g.stop('manual'); document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); return r; }));
    await page.waitForTimeout(300);
  }
  ok(next.every((x) => x.v1 && x.ph === 'count') && !errors.length, 'next course starts its first game on the new screen, without errors', JSON.stringify({ next, errors: errors.slice(0, 2) }));
  // 홈의 카메라 없이 체험하기도 같은 새 화면 (?demo=1). 자세한 것은 test/home-tv.mjs
  const home = await c.newPage();
  await home.goto(`${base}/index.html`);
  await home.evaluate(() => document.getElementById('games')?.scrollIntoView({ block: 'start' })); // 체험 상자는 이 구역이 보일 때 켜진다
  await home.waitForFunction(() => document.querySelector('.try-v1')?.contentWindow?.v1?.name, null, { timeout: 60000 });
  const tryBox = await home.evaluate(() => { const f = document.querySelector('.try-v1'); return { src: f.getAttribute('src'), demo: f.contentDocument.documentElement.classList.contains('demo'), card: !!f.contentDocument.querySelector('.intro') }; });
  ok(/^\/play\/v1\/[a-z0-9]+\/\?demo=1(&hl=(ko|en|ja))?$/.test(tryBox.src) && tryBox.demo && !tryBox.card, 'home try box shows the same new game screen in demo mode', JSON.stringify(tryBox));
  await gl.close();
}

// ---- 홈: 실제 녹화와 게임 나란히 (2026-12-23). 보이기 전에는 받지 않고, 화면 모양에 맞는 하나만 받아 틀고, 누르면 멈춘다 ----
{
  const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 402, height: 690 } });
  const p = await c.newPage(), got = []; p.on('request', (r) => { if (/pair-\w+\.mp4/.test(r.url())) got.push(r.url().split('/').pop()); });
  await p.goto(`${base}/`); await p.waitForTimeout(800); const early = got.length;
  await p.evaluate(() => document.querySelector('.pf').scrollIntoView({ block: 'center' }));
  await p.waitForFunction(() => { const v = document.querySelector('.pf-tall'); return !v.paused && v.currentTime > 0.2; }, null, { timeout: 15000 }).catch(() => {});
  const on = await p.evaluate(() => { const v = document.querySelector('.pf-tall'); return { playing: !v.paused, t: v.currentTime, muted: v.muted }; });
  await p.click('.pf'); await p.waitForTimeout(200);
  const off = await p.evaluate(() => document.querySelector('.pf-tall').paused);
  const okPf = early === 0 && on.playing && on.muted && off && new Set(got).size === 1 && got[0] === 'pair-tall.mp4';
  console.log(`${okPf ? 'PASS' : 'FAIL'} home: the real floor video next to the game loads only when seen, one shape per screen, and a tap stops it (${JSON.stringify({ early, on, off, got: [...new Set(got)] })})`); if (!okPf) failed = true;
  await c.close();
  // 영상이 늦거나 아예 안 와도 빈칸이 아니라 정지 그림 (2026-12-28 운영자 아이폰: 남색 빈칸)
  const bare = [];
  for (const [w, h, kind] of [[402, 690, 'tall'], [1366, 800, 'wide']]) {
    const c2 = await browser.newContext({ locale: 'ko-KR', viewport: { width: w, height: h } }), q = await c2.newPage(); let free, gone = false; const hold = new Promise((r) => { free = r; });
    await c2.route(/pair-\w+\.mp4/, async (r) => { await hold; return gone ? r.abort() : r.continue(); });
    const see = () => q.evaluate(() => { const i = document.querySelector('.pf-still img'), b = i.getBoundingClientRect(), f = document.querySelector('.pf').getBoundingClientRect(); return { shown: i.naturalWidth > 0 && +getComputedStyle(i).opacity > 0.99, src: i.currentSrc.split('/').pop(), full: Math.abs(b.width - f.width) < 2 && Math.abs(b.height - f.height) < 2, played: !document.querySelector('.pf-' + (innerWidth < 900 ? 'tall' : 'wide')).paused }; });
    await q.goto(`${base}/`); await q.waitForTimeout(600); await q.evaluate(() => { scrollBy(0, 2); document.querySelector('.pf').scrollIntoView({ block: 'center' }); }); await q.waitForTimeout(1800); const wait = await see();
    free(); const came = await q.waitForFunction(() => +getComputedStyle(document.querySelector('.pf-still img')).opacity < 0.01, null, { timeout: 15000 }).then(() => true, () => false);
    gone = true; await q.reload(); await q.waitForTimeout(400); await q.evaluate(() => document.querySelector('.pf').scrollIntoView({ block: 'center' })); await q.waitForTimeout(1800); const lost = await see();
    if (!(wait.shown && wait.full && wait.played && wait.src === `pair-${kind}.webp` && came && lost.shown)) bare.push({ kind, wait, came, lost }); await c2.close();
  }
  console.log(`${bare.length ? 'FAIL' : 'PASS'} home: the still picture stays over the real floor video until it really moves, and stays when the video never comes ${bare.length ? JSON.stringify(bare) : ''}`); if (bare.length) failed = true;
}

// ---- 처음 온 사람의 고르기 창 (2026-12-23): 오늘의 연습, 랭킹, 설정, 내 방만 (내 방은 2026-12-25 부터: 가입 없이 먼저 꾸며 보게). 한 판 뒤에는 모두, 방금 한 게임의 카드로 ----
{
  const c = await newCtx({ viewport: { width: 1180, height: 820 }, newbie: true, back: true }), p = await c.newPage();
  await p.goto(`${base}/play/`); await p.waitForFunction(() => window.__puckTrainer?.account);
  await p.evaluate(() => { window.__puckTrainer.settings.autoStart = false; document.querySelector('#btn-mouse').click(); }); await p.waitForSelector('#panel-mode:not(.hidden)');
  const seen = () => p.evaluate(() => ({ list: ['#btn-mode-settings', '[data-pop="plan"]', '[data-chip-rank]', '#btn-mode-community', '#btn-mode-room', '[data-pop="mission"]', '[data-pop="week"]'].map((q) => !!document.querySelector(q)?.offsetParent), dots: document.querySelectorAll('[data-pop="week"] .dc-dot').length, card: document.querySelector('.deck-card.cur .dk-title b').textContent }));
  const first = await seen();
  await p.evaluate(async () => { document.querySelector('#mode-list .deck-pager button[data-i="4"]').click(); document.querySelector('.deck-card.cur .deck-game[data-mode="arcade"]').click(); document.querySelector('#mode-list .deck-pager button[data-i="0"]').click(); document.querySelector('#btn-start').click(); const g = window.__puckTrainer.game; for (let q = 0; q < 80 && !g.running; q++) await new Promise((z) => setTimeout(z, 25)); g.stop('time'); });
  await p.waitForSelector('#panel-result:not(.hidden)'); await p.evaluate(() => document.querySelector('[data-close="panel-result"]').click()); await p.waitForSelector('#panel-mode:not(.hidden)');
  const then = await seen();
  const okNew = first.list.join() === 'true,true,true,false,true,false,false' && then.list.every(Boolean) && then.dots === 2 && then.card === '센스';
  console.log(`${okNew ? 'PASS' : 'FAIL'} a newcomer's picker shows only practice, ranking, settings and my room; after one game everything shows, on the card of the game just played, with one dot per weekly goal (${JSON.stringify({ first, then })})`); if (!okNew) failed = true;
  await c.close();
}

// ---- 고르기 창이 메인 (2026-12-22): 창을 닫으면 게임 고르기로, 코스에는 카드에 적힌 게임만, 오늘의 연습은 시작하기를 눌러야, 퍽 투명도 100 ----
{
  const c = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1180, height: 820 } });
  await c.addInitScript(() => { window.__puckNoNewbie = true; });
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${base}/play/`);
  await p.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 15000 });
  await p.evaluate(() => document.querySelector('#btn-mouse').click());
  await p.waitForSelector('#panel-mode:not(.hidden)');
  const back = {};
  for (const [name, open, shut] of [['settings', '#btn-mode-settings', 'panel-settings'], ['room', '#btn-mode-room', 'panel-room'], ['community', '#btn-mode-community', 'panel-community'], ['rank', '[data-chip-rank]', 'panel-rank']]) {
    await p.click(open); await p.waitForSelector(`#${shut}:not(.hidden)`); await p.click(`[data-close="${shut}"]`); await p.waitForTimeout(120);
    back[name] = await p.evaluate(() => [...document.querySelectorAll('.modal')].filter((m) => !m.classList.contains('hidden')).map((m) => m.id).join());
  }
  await p.click('[data-pop="week"]'); await p.click('.dp-parent'); await p.waitForSelector('#panel-week:not(.hidden)'); await p.click('[data-close="panel-week"]'); await p.waitForTimeout(120);
  back.week = await p.evaluate(() => [...document.querySelectorAll('.modal')].filter((m) => !m.classList.contains('hidden')).map((m) => m.id).join());
  const okBack = Object.values(back).every((v) => v === 'panel-mode');
  console.log(`${okBack ? 'PASS' : 'FAIL'} the picker is home: closing settings, my room, community, ranking and the parent week view goes back to it (${JSON.stringify(back)})`); if (!okBack) failed = true;
  await p.click('[data-pop="plan"]'); await p.click('[data-min="30"]'); await p.waitForTimeout(200);
  const chosen = await p.evaluate(() => ({ pop: !document.querySelector('#daily-pop').classList.contains('hidden'), practice: !!window.__puckTrainer.app.practice, sel: document.querySelector('.dp-opt[aria-pressed="true"]').dataset.min }));
  await p.click('.dp-go'); await p.waitForSelector('#panel-break:not(.hidden)');
  const started = await p.evaluate(() => window.__puckTrainer.app.practice?.min);
  await p.click('#btn-break-stop'); await p.waitForTimeout(150);
  const after = await p.isVisible('#panel-mode');
  const okPlan = chosen.pop && !chosen.practice && chosen.sel === '30' && started === 30 && after;
  console.log(`${okPlan ? 'PASS' : 'FAIL'} today's practice: picking a length only selects it, Start begins it, stopping goes back to the picker (${JSON.stringify({ chosen, started, after })})`); if (!okPlan) failed = true;
  // 세로 아케이드 (2026-12-23 예시 3): 레일은 가로와 같은 길이, 위에 큰 점수와 다음 별까지 막대. 가로로 돌리면 막대는 없다
  const pt = await c.newPage(); pt.on('pageerror', (e) => errs.push(e.message)); // 앞 화면은 전체 화면이라 크기를 못 바꾼다
  await pt.setViewportSize({ width: 820, height: 1180 }); await pt.goto(`${base}/play/`);
  await pt.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 15000 }); await pt.evaluate(() => document.querySelector('#btn-mouse').click()); await pt.waitForSelector('#panel-mode:not(.hidden)');
  await pt.evaluate(() => { window.__puckTrainer.settings.autoStart = false; document.querySelector('#mode-list .deck-pager button[data-i="4"]').click(); document.querySelector('.deck-card.cur .deck-game[data-mode="arcade"]').click(); });
  await pt.waitForFunction(() => { try { return document.querySelector('.v1-frame').contentDocument.documentElement.dataset.orient === 'portrait'; } catch { return false; } }, null, { timeout: 15000 }); await pt.waitForTimeout(600);
  const goal = () => pt.evaluate(async () => { const w = document.querySelector('.v1-frame').contentWindow, d = w.document, g = w.v1.game, out = [], keep = [g.score, g.dur];
    const at = async (score, dur) => { g.score = score; g.dur = dur; await new Promise((z) => w.requestAnimationFrame(() => w.requestAnimationFrame(z))); out.push([d.querySelector('.goal p').textContent.trim(), d.querySelectorAll('.goal svg.on').length, g.stars()]); };
    await at(0, 60); await at(64, 60); await at(64, 180); await at(100, 60); [g.score, g.dur] = keep;
    const rail = parseFloat(w.getComputedStyle(d.querySelector('#stage')).getPropertyValue('--rt')), q = d.querySelector('.goal').getBoundingClientRect();
    return { out, far: g.far, shown: q.height > 0, above: q.bottom <= rail + 6 }; });
  const tallGoal = await goal();
  await pt.evaluate(() => document.fullscreenElement && document.exitFullscreen().catch(() => {})); await pt.waitForTimeout(400); // 게임을 고르면 전체 화면이 된다
  await pt.setViewportSize({ width: 1280, height: 800 }); await pt.waitForTimeout(500);
  const wideGoal = await goal();
  await pt.close(); await p.bringToFront();
  const okGoal = tallGoal.shown && tallGoal.above && !wideGoal.shown && tallGoal.far === wideGoal.far && tallGoal.out.every(([, on, stars]) => on === stars)
    && tallGoal.out.map((x) => x[0]).join('|') === '다음 별까지 40점|다음 별까지 6점|다음 별까지 56점|별 3개 달성!';
  console.log(`${okGoal ? 'PASS' : 'FAIL'} portrait arcade: same rail length as landscape, and the space above shows the score and how far the next star is (${JSON.stringify({ tallGoal, wide: wideGoal.shown })})`); if (!okGoal) failed = true;
  const runs = [];
  for (let i = 0; i < 5; i++) {
    await p.evaluate((n) => document.querySelector(`#mode-list .deck-pager button[data-i="${n}"]`).click(), i);
    runs.push(await p.evaluate(async () => { const T = window.__puckTrainer, g = T.game, shown = [...document.querySelectorAll('.deck-card.cur .deck-game')].map((x) => x.dataset.mode).join(), seen = []; T.settings.autoStart = false; document.querySelector('.deck-card.cur .course-go').click();
      for (let n = 0; n < 6 && T.app.course; n++) { seen.push(g.mode.id); document.querySelector('#btn-start').click(); for (let q = 0; q < 80 && !g.running; q++) await new Promise((z) => setTimeout(z, 25)); g.v1Result = { score: 10, stars: 1, items: [], targets: null }; g.stop('time'); await new Promise((z) => setTimeout(z, 60)); }
      document.querySelector('#btn-result-mode').click(); await new Promise((z) => setTimeout(z, 60)); return shown + '=' + seen.join(); }));
  }
  const okCourse = runs.every((r) => { const [x, y] = r.split('='); return x && x === y; });
  console.log(`${okCourse ? 'PASS' : 'FAIL'} every course plays exactly the games on its card, in order, nothing added (${runs.join(' ')})`); if (!okCourse) failed = true;
  const scale = await p.evaluate(async () => { const G = await import('/src/game.js'); return Object.keys(G.V1_SCALE).map((id) => { const k = `v2_${id}@60`; return [id, G.shownScore(k, 100 / G.V1_SCALE[id])]; }).filter(([, v]) => v !== 100).join(); });
  const okScale = scale === '' && !errs.length;
  console.log(`${okScale ? 'PASS' : 'FAIL'} every game shows points on one scale: 100 points in a minute is three stars (${scale || 'ok'} ${errs.join(' / ')})`); if (!okScale) failed = true;
  await c.close();
}

// ---- 휴대폰 게임 고르기 (2026-12-22): 게임이 3개인 카드도 그림, 이름, 별이 칸 안에 / 체험에서 커서가 손가락 자리에 ----
for (const [w, h] of [[402, 690], [375, 553]]) {
  const c = await browser.newContext({ locale: "ko-KR", viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  await c.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
  const p = await c.newPage();
  await p.goto(`${base}/play/`);
  await p.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 15000 });
  await p.evaluate(() => document.querySelector("#btn-mouse").click());
  await p.waitForSelector("#panel-mode:not(.hidden)");
  const cut = [];
  for (let i = 0; i < 5; i++) {
    await p.evaluate((n) => document.querySelector(`#mode-list .deck-pager button[data-i="${n}"]`).click(), i);
    await p.waitForTimeout(450);
    cut.push(...await p.evaluate(() => [...document.querySelectorAll(".deck-card.cur .deck-game")].flatMap((g) => { const G = g.getBoundingClientRect(); return [...g.querySelectorAll(".drill, b, .card-stars, .time")].filter((e) => { const R = e.getBoundingClientRect(); return R.top < G.top - 1 || R.bottom > G.bottom + 1 || R.right > G.right + 1; }).map((e) => `${g.dataset.mode}:${e.getAttribute("class") || e.tagName}`); })));
  }
  const far = [];
  for (const [fx, fy] of [[0.1, 0.12], [0.9, 0.12], [0.5, 0.5], [0.1, 0.9], [0.9, 0.9]]) {
    await p.mouse.move(w * fx, h * fy);
    await p.waitForFunction(([x, y]) => { const r = document.querySelector("#mode-cursor").getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) <= 3; }, [w * fx, h * fy], { timeout: 3000 }).catch(() => {}); // 느린 컴퓨터에서 한 장이 늦게 그려져도
    far.push(await p.evaluate(([x, y]) => { const r = document.querySelector("#mode-cursor").getBoundingClientRect(); return Math.round(Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y)); }, [w * fx, h * fy]));
  }
  const ok = !cut.length && Math.max(...far) <= 3;
  console.log(`${ok ? "PASS" : "FAIL"} phone picker ${w}x${h}: pictures, names and stars stay inside each game row, and in trial mode the cursor sits under the finger (${JSON.stringify({ cut, far })})`);
  if (!ok) failed = true;
  await c.close();
}

await browser.close();
server.close();
console.log(failed ? '\nSOME TESTS FAILED' : '\nALL TESTS PASSED');
process.exit(failed ? 1 : 0);
