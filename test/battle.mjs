// 나라 대항 시험: node test/battle.mjs [그림 폴더]   셈, 두 문서 묶음, 화면 (서버는 firestore.rules battleOk 를 옮긴 가짜)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Battle, TEAMS, roundOf, monthOf, standings } from '../src/battle.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2];
let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

/** 가짜 서버. 규칙: 그달 판만, 나라는 못 바꾸고, 더 좋을 때만, 10초에 한 번, 합계는 바뀐 만큼만 */
export function fakeServer(seed = {}, now = () => Date.now()) {
  const sums = { ...seed }, people = {}; let id = 0, reads = 0; const dead = new Set();
  const reply = (status, j = {}) => ({ ok: status < 400, status, json: async () => j });
  const f = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }]));
  const ask = async (url, opt = {}) => {
    const body = opt.body ? JSON.parse(opt.body) : null, uid = /Bearer id-(\w+)/.exec(opt.headers?.Authorization || '')?.[1];
    if (/accounts:signUp/.test(url)) { const u = `u${++id}`; return reply(200, { localId: u, idToken: `id-${u}`, refreshToken: `r-${u}`, expiresIn: '3600' }); }
    if (/securetoken/.test(url)) { const u = body.refresh_token.slice(2); return dead.has(u) ? reply(400) : reply(200, { user_id: u, id_token: `id-${u}`, refresh_token: body.refresh_token, expires_in: '3600' }); }
    if (/:commit/.test(url)) {
      const [me, tot] = body.writes, [, round, who] = /battle\/([^/]+)\/players\/(.+)$/.exec(me.update.name), was = people[`${round}/${who}`], c = me.update.fields.c.stringValue, s = Number(me.update.fields.s.integerValue);
      const d = Object.fromEntries(tot.transform.fieldTransforms.map((x) => [x.fieldPath, Number(x.increment.integerValue)]));
      const ok = uid === who && round === roundOf(round.split('-')[0], now()) && TEAMS.includes(c) && s >= 120 && s <= 999 && me.currentDocument.exists === Boolean(was)
        && (!was || (was.c === c && s < was.s && now() > was.t + 10000)) && Object.keys(d).every((k) => [`${c}n`, `${c}s`].includes(k)) && (d[`${c}n`] || 0) === (was ? 0 : 1) && d[`${c}s`] === s - (was ? was.s : 0);
      if (!ok) return reply(403);
      people[`${round}/${who}`] = { c, s, t: now() }; sums[round] ||= {}; for (const k in d) sums[round][k] = (sums[round][k] || 0) + d[k];
      return reply(200, { writeResults: [{}, { transformResults: tot.transform.fieldTransforms.map((x) => ({ integerValue: String(sums[round][x.fieldPath]) })) }] });
    }
    const p = /battle\/([^/?]+)\/players\/([^?]+)/.exec(url); if (p) { if (uid !== p[2]) return reply(403); const x = people[`${p[1]}/${p[2]}`]; return x ? reply(200, { fields: f({ c: x.c, s: x.s }) }) : reply(404); }
    const r = /battle\/([^/?]+)\?/.exec(url); reads++; return sums[r[1]] ? reply(200, { fields: f(sums[r[1]]) }) : reply(404);
  };
  return { ask, sums, people, dead, get reads() { return reads; } };
}
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

{ // 셈
  check('BT1 the month follows Korean time', roundOf('reaction', Date.parse('2027-01-31T14:59:59Z')) === 'reaction-202701' && roundOf('reaction', Date.parse('2027-01-31T15:00:00Z')) === 'reaction-202702' && monthOf(Date.parse('2027-02-10T00:00:00Z')).last === 28);
  const s = standings({ KRn: 4, KRs: 1000, JPn: 3, JPs: 690, USn: 2, USs: 300, CAn: 5, CAs: 1250 });
  check('BT2 fastest average first, ties share a rank, two players are not enough', s.map((r) => r.c + r.rank).join() === 'JP1,KR2,CA2,US0,XX0', s);
  check('BT3 nobody yet: five teams, no rank', standings({}).every((r) => !r.rank && r.avg === null) && standings({}).length === 5);
}
{ // 올리기
  let t = Date.parse('2027-01-10T03:00:00Z'); const now = () => t, sv = fakeServer({}, now), store = mem(), b = new Battle('reaction', { fetchFn: sv.ask, store, now });
  const a = await b.join('KR', 250); check('BT4 the first time counts one player', a.first && a.n === 1 && sv.sums['reaction-202701'].KRn === 1 && sv.sums['reaction-202701'].KRs === 250, sv.sums);
  t += 20000; const w = await b.join('JP', 300); check('BT5 a slower time changes nothing, and the team stays', !w.sent && w.c === 'KR' && sv.sums['reaction-202701'].KRs === 250, sv.sums);
  t += 20000; const g = await b.join('JP', 210); check('BT6 a better time replaces the old one in the same team', g.sent && !g.first && sv.sums['reaction-202701'].KRn === 1 && sv.sums['reaction-202701'].KRs === 210 && !sv.sums['reaction-202701'].JPn, sv.sums);
  const again = new Battle('reaction', { fetchFn: sv.ask, store, now }); t += 20000; await again.join('KR', 205); check('BT7 coming back keeps the same player', sv.sums['reaction-202701'].KRn === 1 && sv.sums['reaction-202701'].KRs === 205, sv.sums);
  store.setItem('puck.battle.v1', JSON.stringify({ ...JSON.parse(store.getItem('puck.battle.v1')), rounds: {} })); const lost = new Battle('reaction', { fetchFn: sv.ask, store, now }); t += 20000; const l = await lost.join('CA', 400);
  check('BT8 if the browser forgets, the server still counts one player', !l.first && l.c === 'KR' && sv.sums['reaction-202701'].KRn === 1 && lost.mine().s === 205, sv.sums);
  sv.dead.add('u1'); const fresh = new Battle('reaction', { fetchFn: sv.ask, store, now }); t = Date.parse('2027-02-10T03:00:00Z'); const f = await fresh.join('KR', 230); check('BT9 a new month starts over, even when the old number is gone', f.first && f.n === 1 && sv.sums['reaction-202702'].KRs === 230 && sv.sums['reaction-202701'].KRn === 1, sv.sums);
  const no = async (fn) => { try { await fn(); return false; } catch { return true; } };
  check('BT10 impossible times and teams are refused before sending', await no(() => fresh.join('KR', 90)) && await no(() => fresh.join('FR', 250)) && await no(() => fresh.join('KR', 250.5)));
}
{ // 규칙 파일과 코드의 약속이 같은지
  const r = await readFile(join(ROOT, 'firestore.rules'), 'utf8');
  check('BT11 rules and code agree on games, teams and limits', r.includes("round.matches('(reaction|lab)-[0-9]{6}')") && r.includes(`now.c in [${TEAMS.map((c) => `'${c}'`).join(', ')}]`) && r.includes('now.s >= 120 && now.s <= 999'));
}

// ---- 화면 ----
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => server.listen(0, ok));
const base = `http://localhost:${server.address().port}`, br = await chromium.launch(), R = roundOf('reaction');
const SEED = { [R]: { KRn: 12, KRs: 12 * 251, JPn: 18, JPs: 18 * 243, USn: 7, USs: 7 * 259, CAn: 2, CAs: 520 } };
const play = async (p, ms = 230) => { await p.locator('.rx-pad').click(); for (let i = 0; i < 5; i++) { await p.waitForFunction((n) => document.querySelector('.rx-pad').dataset.phase === 'go' && document.querySelectorAll('.rx-slots .on').length === n, i, { polling: 'raf', timeout: 9000 }); await p.waitForTimeout(ms); await p.locator('.rx-pad').dispatchEvent('pointerdown', { isPrimary: true, button: 0 }); } await p.waitForSelector('.rx-result:not([hidden])'); };
const layout = (p) => p.evaluate(() => { const out = [], W = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > W) out.push('page wide'); for (const e of document.querySelectorAll('.bt *')) { if (!e.getClientRects().length || e.closest('svg')) continue; const r = e.getBoundingClientRect(); if (r.left < 0 || r.right > W + 0.5) out.push(`${e.className} out`); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${e.className} cut`); if (e.tagName === 'BUTTON' && r.height < 44) out.push(`${e.className} small`); } for (const li of document.querySelectorAll('.bt-rows li')) { const n = li.querySelector('.bt-name').getBoundingClientRect(); if (n.height > 50) out.push('name wraps'); } return out; });
await Promise.all(['ko', 'en', 'ja'].map(async (lang) => {
  const sv = fakeServer(SEED[R] ? { [R]: { ...SEED[R] } } : {}), c = await br.newContext({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5, timezoneId: { ko: 'Asia/Seoul', en: 'America/Toronto', ja: 'Asia/Tokyo' }[lang] }), p = await c.newPage(), errs = [], faults = [];
  p.on('pageerror', (e) => errs.push(e.message)); let down = false;
  await p.route(/googleapis\.com\/v1/, async (route) => { const q = route.request(); if (down) return route.fulfill({ status: 503, body: '{}', headers: { 'access-control-allow-origin': '*' } }); if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); const h = await q.allHeaders(), r = await sv.ask(q.url(), { method: q.method(), body: q.postData(), headers: { Authorization: h.authorization } }); return route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(await r.json()), headers: { 'access-control-allow-origin': '*' } }); });
  const shot = (n) => OUT && p.screenshot({ path: join(OUT, `${lang}-${n}.png`), fullPage: n.startsWith('full') });
  const sizes = async (tag) => { for (const w of [320, 360, 375, 402, 768, 1280]) { await p.setViewportSize({ width: w, height: 740 }); await p.waitForTimeout(50); for (const x of await layout(p)) faults.push(`${tag} ${w}: ${x}`); } await p.setViewportSize({ width: 375, height: 740 }); };
  await p.goto(`${base}${lang === 'ko' ? '' : `/${lang}`}/reaction/`); await p.waitForSelector('.bt:not([hidden])'); await sizes('start'); await shot('full-start');
  const order = () => p.evaluate(() => [...document.querySelectorAll('.bt-rows li')].map((x) => x.dataset.c + x.dataset.rank).join()), first = await order();
  await play(p); const st = () => p.evaluate(() => ({ inResult: Boolean(document.querySelector('.rx-result .bt')), join: !document.querySelector('[data-bt=join]').hidden, say: document.querySelector('[data-bt=say]').textContent, yellow: [...document.querySelectorAll('.rx button')].filter((b) => b.getClientRects().length && getComputedStyle(b).backgroundColor === 'rgb(255, 199, 44)').map((b) => b.className), mine: document.querySelector('.bt-rows .mine')?.dataset.c || '' }));
  const a = await st(); await p.locator('.bt').scrollIntoViewIfNeeded(); await shot('join'); await sizes('join');
  await p.locator('[data-bt=more]').click(); await sizes('pick'); await shot('pick'); await p.locator('[data-team=CA]').click();
  down = true; await p.locator('[data-bt=go]').click(); await p.waitForFunction(() => document.querySelector('[data-bt=say]').textContent); const f = await st(); down = false;
  await p.locator('[data-bt=go]').click(); await p.waitForFunction(() => document.querySelector('.bt-rows .mine')); const d = await st(), after = await order(); await sizes('done'); await shot('done'); await shot('full-done');
  check(`BT12 ${lang}: the board shows before playing, joining takes one tap, and the team appears at once`, first === 'JP1,KR2,US3,CA0,XX0' && a.inResult && a.join && !a.mine && d.mine === 'CA' && !d.join && /3/.test(d.say) && /CA[123]/.test(after) && sv.sums[R].CAn === 3, { first, a, d, after });
  check(`BT13 ${lang}: only one yellow button at a time`, a.yellow.length === 1 && a.yellow[0] === 'bt-go' && d.yellow.length === 1 && /rx-send/.test(d.yellow[0]), { a: a.yellow, d: d.yellow });
  check(`BT14 ${lang}: when sending fails it says so and can be tapped again`, f.join && f.say && !f.mine, f);
  check(`BT15 ${lang}: nothing is cut or outside at six widths, no errors`, !faults.length && !errs.length, { faults: [...new Set(faults)].slice(0, 8), errs });
  await p.waitForTimeout(600); await p.locator('[data-rx=again]').click(); const back = await p.evaluate(() => ({ out: !document.querySelector('.rx .bt'), idle: !document.querySelector('.rx-pad').hidden })); check(`BT16 ${lang}: playing again puts the board back under the game`, back.out && back.idle, back);
  await p.close(); const q = await c.newPage(); await q.route(/googleapis\.com\/v1/, (r) => r.abort()); await q.goto(`${base}${lang === 'ko' ? '' : `/${lang}`}/reaction/`); await q.waitForSelector('.rx-pad:not([disabled])'); await q.waitForTimeout(400); check(`BT17 ${lang}: when the board cannot be read it is hidden and the game still starts`, await q.evaluate(() => document.querySelector('.bt').hidden)); await c.close();
}));
await br.close(); server.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
