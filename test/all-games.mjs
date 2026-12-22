// 13개 게임 끝까지 자동으로 해 보기 (2026-12-22): 카메라 없이 체험(마우스가 퍽)으로 게임마다
//  고르기 -> 시작 -> 새 게임 화면(play/v1) 불러오기 -> 마우스로 판 위를 돌며 시간이 끝날 때까지 -> 결과 창.
//  게임 시간만 짧게(판마다 4초) 줄이고 나머지는 사람이 하는 그대로다. 실제 게임 화면을 그리므로 v1 을 켠다.
//  실행: NODE_PATH=<playwright 가 있는 node_modules> node test/all-games.mjs   (test/run.mjs 와 같은 방식)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSES } from '../src/course.js';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const GAMES = COURSES.flatMap((c) => c.steps.map((s) => s.mode)); // 코스 순서대로 13개
const STAGE_SEC = 4; // 판 하나의 길이 (여러 판짜리는 판 수만큼)
const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 1280, height: 760 } });
await context.addInitScript(() => { try { localStorage.setItem('puck-trainer.pickAbility.v1', 'speed'); } catch { /* 없음 */ } });
await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await context.route(/\/src\/firebase-config\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: "export const firebaseConfig = null;\nexport const appCheckSiteKey = '';\n" }));
await context.route(/gstatic\.com\/firebasejs|google-analytics|googletagmanager/, (r) => r.abort());

let failed = false;
const rows = [];
for (const id of GAMES) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  const row = { id };
  try {
    await page.goto(`${base}/play/`);
    await page.waitForFunction(() => window.__puckTrainer?.account, null, { timeout: 15000 });
    await page.evaluate(() => document.querySelector('#btn-mouse').click());
    await page.waitForSelector('#panel-mode:not(.hidden)');
    // 그 게임이 든 능력 카드로 넘기고 게임 칸 누르기 (test/run.mjs deckTo 와 같음)
    await page.evaluate((m) => {
      const card = document.querySelector(`#mode-list .deck-game[data-mode="${m}"]`)?.closest('.deck-card');
      if (card && !card.classList.contains('cur')) document.querySelector(`#mode-list .deck-pager button[data-i="${[...card.parentElement.querySelectorAll('.deck-card')].indexOf(card)}"]`).click();
    }, id);
    await page.click(`#mode-list .deck-card.cur .deck-game[data-mode="${id}"]`);
    const setShort = (sec) => page.evaluate((s2) => {
      const g = window.__puckTrainer.game;
      g.playSeconds = s2; if (!g.mode.timed) g.overrideSec = s2;
    }, sec);
    await page.evaluate(() => { window.__puckTrainer.settings.autoStart = false; });
    await setShort(STAGE_SEC);
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__puckTrainer.game.running, null, { timeout: 10000 });
    await setShort(STAGE_SEC);
    await page.evaluate(() => {
      const g = window.__puckTrainer.game;
      const end = g.onEnd; g.onEnd = (r) => { window.__end = { reason: r?.reason ?? null, score: r?.score ?? null, mode: g.mode.id }; return end(r); };
    });
    // 마우스가 퍽: 판 가운데를 지나며 큰 원과 좌우 왕복을 번갈아 (대기 원, 가운데 출발이 있는 게임도 끝나도록)
    const vb = await page.locator('#view').boundingBox();
    const t0 = Date.now(); let k = 0, moved = 0;
    while (Date.now() - t0 < 150000) { // 헤드리스 화면은 그림이 느려 아케이드 시계(한 장 최대 0.05초)가 천천히 간다
      const done = await page.evaluate(() => !window.__puckTrainer.game.running && !!window.__end);
      if (done) break;
      const holding = await page.evaluate(() => { const g = window.__puckTrainer.game; return g.f8Hold ? g.f8Hold.t : g.wide && g.wide.hold != null ? g.wide.hold : null; });
      if (holding != null) {
        // 판 위를 5x5 칸으로 0.35초씩 가리켜 보고, 세기가 올라가는 칸에서 멈춘다
        let found = false;
        for (let gy = 0; gy < 5 && !found; gy++) for (let gx = 0; gx < 5 && !found; gx++) {
          const px = vb.x + vb.width * (0.1 + gx * 0.2), py = vb.y + vb.height * (0.1 + gy * 0.2);
          await page.mouse.move(px, py); await page.mouse.move(px + 2, py + 1); await page.waitForTimeout(350);
          const t = await page.evaluate(() => { const g = window.__puckTrainer.game; return g.f8Hold ? g.f8Hold.t : g.wide?.hold ?? null; });
          if (t === null || t > 0) { found = true; for (let i = 0; i < 40 && await page.evaluate(() => { const g = window.__puckTrainer.game; return !!g.f8Hold || g.wide?.hold != null; }); i++) { await page.mouse.move(px + (i % 2), py); await page.waitForTimeout(100); } }
        }
        row.held = (row.held || 0) + 1;
        continue;
      }
      const a = k * 0.35, ph = Math.floor(k / 40) % 3;
      const [u, v] = ph === 0 ? [0.5, 0.55] : ph === 1 ? [0.5 + 0.3 * Math.cos(a), 0.55 + 0.25 * Math.sin(a)] : [0.5 + 0.35 * Math.sin(a), 0.6];
      await page.mouse.move(vb.x + vb.width * u, vb.y + vb.height * v); moved++;
      await page.waitForTimeout(60); k++;
    }
    row.ms = Date.now() - t0; row.moves = moved;
    row.end = await page.evaluate(() => window.__end || null);
    row.v1 = await page.evaluate(() => { const f = [...document.querySelectorAll('iframe')].find((x) => /\/play\/v1\//.test(x.getAttribute('src') || '')); return f ? new URL(f.src).pathname : null; });
    row.result = await page.waitForSelector('#panel-result:not(.hidden)', { timeout: 8000 }).then(() => true, () => false);
    row.body = row.result ? (await page.textContent('#result-body')).replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  } catch (e) { row.err = e.message.split('\n')[0]; }
  row.errors = errors;
  const ok = !row.err && row.end?.reason === 'time' && row.result && row.body.length > 0 && !!row.v1 && !errors.length;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: 끝까지 (${row.end?.reason ?? '-'}, ${row.ms ?? '-'}ms) 화면 ${row.v1 ?? '없음'}, 결과 "${row.body}"${row.err ? ` 오류 ${row.err}` : ''}${errors.length ? ` 콘솔 ${errors.slice(0, 2).join(' | ')}` : ''}`);
  if (!ok) failed = true;
  rows.push(row);
  await page.close();
}
console.log(`${failed ? 'FAIL' : 'PASS'} all-games: ${rows.filter((r) => r.end?.reason === 'time' && r.result).length}/${GAMES.length} 게임을 끝까지 하고 결과 창을 봄`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
