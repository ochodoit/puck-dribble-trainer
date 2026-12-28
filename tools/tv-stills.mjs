// 홈 TV 의 정지 그림 14장 (img/home/tv-<게임>.webp): 진짜 게임 화면을 자동 조종으로 놀게 하고 한 장면을 찍는다. 글자가 없어 세 언어가 같이 쓴다 (2026-12-28).
// 게임 화면의 모양을 바꾸면 다시 만든다:  NODE_PATH=<playwright 가 있는 node_modules> node tools/tv-stills.mjs [게임...]
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), W = 1040, H = 650;
// 게임 id: [폴더, 난수 씨앗, 몇 초째]. 단추가 가운데에 오므로 볼거리가 옆에 있는 장면으로 골랐다
const PICK = {
  arcade: ['arcade', 0, 0], collect: ['coinrun', 0, 0], quick: ['quickhands', 11, 7], shuttle: ['shuttle', 11, 5], widths: ['widths', 11, 24], n2w: ['n2w', 11, 9], wide: ['wide', 11, 5],
  reaction: ['reaction', 11, 7], signal: ['signal', 0, 0], choice: ['choice', 11, 9], figure8: ['fig8', 11, 24], figure8v: ['fig8v', 11, 12], shape: ['shape', 11, 5],
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.wav': 'audio/wav', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  if (p === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html>'); }
  try { const d = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(d); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const want = process.argv.slice(2);

const open = async (url, seed) => {
  const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await c.route(/fonts\.(googleapis|gstatic)/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await c.addInitScript((s) => { window.__seed = (n) => { s = n; }; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }, seed || 11);
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('오류', url, e.message));
  await p.goto(base + url); return p;
};
/** 화면을 반으로 줄여 webp 로 */
const save = async (p, id) => {
  const png = (await p.screenshot()).toString('base64');
  const out = await p.evaluate(async ([png, W, H]) => { const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, W, H); return c.toDataURL('image/webp', 0.86); }, [png, W, H]);
  const buf = Buffer.from(out.split(',')[1], 'base64'); await writeFile(join(ROOT, `img/home/tv-${id}.webp`), buf); console.log(`tv-${id}.webp ${Math.round(buf.length / 1024)}KB`);
};

for (const [id, [dir, seed, at]] of Object.entries(PICK)) {
  if (want.length && !want.includes(id)) continue;
  const p = await open(`/play/v1/${dir}/?hl=ko`, seed);
  await p.waitForFunction(() => window.v1?.game); await p.addStyleTag({ content: '.hud,.intro{visibility:hidden!important}' });
  const best = await p.evaluate(async ([at, seed]) => {
    const m = await import('/test/v1-pilots.js'), G = window.v1.game; m.fly(window.v1); window.v1.paused = true;
    const run = (sec) => { for (let t = 0; t < sec && G.phase !== 'end'; t += 1 / 60) { G.idle = 9; G.step(1 / 60); } };
    const begin = (s) => { window.__seed(s); G.reset(); G.phase = 'count'; G.t = 0; run(3.02); }; // 3, 2, 1 부터 (빨간 퍽은 이때 놓인다)
    if (at) { begin(seed); run(at); G.events.length = 0; return ''; }
    if ('wait' in G) { for (let s = 1; s < 60; s++) { begin(s * 97); for (let k = 0; k < 60; k++) { run(0.1); if (G.wait === 'go' && Math.abs(G.target?.x ?? 0) > 0.3) { run(0.12); G.events.length = 0; return `씨앗 ${s * 97}`; } } } return '못 찾음'; } // 신호 출발: 타겟이 막 뜬 순간
    // 떨어지거나 놓인 것이 있는 게임: 코인 셋과 빨간 퍽이 단추(가운데) 옆으로 고르게 보이는 순간
    let top = [-1e9, 0, 0];
    for (let s = 1; s <= 40; s++) { begin(s * 97); for (let k = 0; k < 220 && G.phase !== 'end'; k++) { run(0.2); if (G.phase !== 'play' || G.inv) continue;
      const on = G.items.filter((o) => !o.gone && o.z > -0.42), hid = (o) => Math.abs(o.x) < 0.2 && Math.abs(o.z) < 0.09, coins = on.filter((o) => o.kind === 'coin' && !hid(o)), reds = on.filter((o) => o.kind === 'red' && !hid(o)), near = on.filter((o) => Math.hypot(o.x - G.me.x, o.z - G.me.z) < 0.09);
      const left = on.filter((o) => o.x < 0).length, v = Math.min(3, coins.length) * 3 + Math.min(5, reds.length) - Math.abs(on.length - 2 * left) * 0.6 - near.length * 2 - on.filter(hid).length * 1.2 - (hid(G.me) ? 3 : 0);
      if (v > top[0]) top = [v, s * 97, (k + 1) * 0.2]; } }
    begin(top[1]); for (let k = 0; k < Math.round(top[2] / 0.2); k++) run(0.2); G.events.length = 0; return JSON.stringify(top.map((x) => +x.toFixed(1)));
  }, [at, seed]);
  await p.waitForTimeout(700); if (best) console.log(id, '고른 순간', best); await save(p, id); await p.context().close();
}
// 자유 연습만 예전 판 그리기 (src/hub-demo.js)
if (!want.length || want.includes('free')) {
  const p = await open('/blank', 11);
  await p.evaluate(async ([W, H]) => {
    document.documentElement.innerHTML = `<body style="margin:0;background:#fff"><div id="r" style="width:${W}px;height:${H}px"><canvas data-try-canvas style="display:block;width:100%;height:100%"></canvas><div data-try-hud hidden><span data-try-time></span><span data-try-say></span><span data-try-score></span></div><button data-try-start hidden></button><div data-try-end hidden><p data-try-final></p><p data-try-zero></p><button data-try-again></button></div><button data-mode="free" data-name="free" aria-pressed="true" hidden></button></div>`;
    (await import('/src/hub-demo.js')).initDemo(document.querySelector('#r'), { still: true });
  }, [W, H]);
  await p.waitForTimeout(1500); await save(p, 'free'); await p.context().close();
}
await browser.close(); server.close();
