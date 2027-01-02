// 보안 점검 (OWASP Top 10:2025, 2026-12-27) 에서 정한 약속이 지켜지는지. 브라우저 없이. 사용: node test/security.mjs   (run.mjs 에서도 부른다)
//  - 모든 쪽에 보안 정책(CSP)이 있고, 스크립트를 받아도 되는 주소가 폴더까지 좁혀져 있다
//  - 데이터베이스 규칙: 공개 문서에 정확한 나이를 못 쓰고, 소식 신청의 주제와 가입 시각은 정해진 꼴만
//  - 운영자가 복사하는 CSV 가 수식으로 실행되지 않는다
//  - 배포할 때 키가 있는 자리에서 바깥 묶음을 받지 않는다 (tools/deploy-rules.mjs)
import http from 'node:http';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const text = async (p) => (await readFile(join(ROOT, p), 'utf8')).replace(/\r\n/g, '\n');
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

// ---------- 쪽마다 보안 정책 ----------
{
  const pages = []; const walk = async (dir) => { for (const e of await readdir(join(ROOT, dir), { withFileTypes: true })) { const p = `${dir}${e.name}`; if (e.isDirectory()) await walk(`${p}/`); else if (/\.html$/.test(e.name)) pages.push(p); } };
  for (const d of ['play', 'cam', 'clip', 'en', 'ja', 'columns', 'news', 'howto', 'jersey', 'guide', 'games', 'faq', 'compare', 'privacy', 'unsubscribe']) await walk(`${d}/`); // .github/workflows/pages.yml 이 올리는 폴더
  pages.push('index.html', '404.html');
  const none = [], loose = [], games = [];
  for (const p of pages) {
    const csp = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(await text(p))?.[1]; if (!csp) { none.push(p); continue; }
    const d = Object.fromEntries(csp.split(';').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([k, ...v]) => [k, v])), js = d['script-src'] || d['default-src'] || [];
    const open = js.filter((s) => s === '*' || s === "'unsafe-inline'" || s === "'unsafe-eval'" || s === 'https:' || s === 'data:' || (/^https:/.test(s) && !/^https:\/\/[^/*]+\/.+/.test(s))); // 주소는 폴더까지
    const plugin = d['object-src'] || d['default-src'], base = d['base-uri'], form = d['form-action'];
    if (open.length || !plugin?.includes("'none'") || !base || !form) loose.push([p, open]);
    if (/^play\/v1\//.test(p)) games.push(js.join(' ') === "'self'" && d['default-src']?.[0] === "'none'");
  }
  check('SEC1 every page has a content security policy, scripts are allowed only from named folders, and never inline', pages.length > 90 && !none.length && !loose.length, { n: pages.length, none, loose });
  check('SEC2 the thirteen game screens run only our own scripts', games.length === 13 && games.every(Boolean), games);
  // 앱이 실제로 받는 스크립트 주소가 정책에 들어 있나 (정책만 좁히고 주소를 바꾸면 로그인이 안 된다)
  const play = /script-src ([^;]*)/.exec(await text('play/index.html'))[1].split(' '), cam = /script-src ([^;]*)/.exec(await text('cam/index.html'))[1].split(' '), hub = /script-src ([^;]*)/.exec(await text('index.html'))[1].split(' ');
  const sdk = async (f) => [...(await text(f)).matchAll(/https:\/\/www\.(?:gstatic|googletagmanager)\.com\/[^'"`$]*/g)].map((m) => m[0]), may = (list, u) => list.some((s) => s.endsWith('/') && u.startsWith(s));
  const need = { play: [...await sdk('src/account-firebase.js'), ...await sdk('src/app-check.js'), ...await sdk('src/analytics.js'), ...await sdk('src/week-top.js')], cam: await sdk('cam/phone.js'), hub: [...await sdk('src/app-check.js'), ...await sdk('src/analytics.js')] };
  const bot = ['https://www.google.com/recaptcha/api.js', 'https://www.google.com/recaptcha/enterprise.js', 'https://www.gstatic.com/recaptcha/releases/x/recaptcha__ko.js']; // App Check 를 켜면 쓰는 것 (docs/app-check.md)
  check('SEC3 the scripts the app really loads are inside the policy, and so are the ones App Check will need', [play, cam, hub].every((l) => bot.every((u) => may(l, u))) && need.play.length >= 4 && need.cam.length >= 1 && need.play.every((u) => may(play, u)) && need.cam.every((u) => may(cam, u)) && need.hub.every((u) => may(hub, u)), { play, cam, hub, need });
}

{ // 공개 열쇠를 '우리 주소에서만'으로 좁히면(콘솔 설정) 어디서 왔는지 안 알리는 쪽은 로그인과 QR 연결이 막힌다. 주소 이름만 알리면 되고, 방 코드는 # 뒤라 원래 안 전해진다
  const cam = /name="referrer" content="([^"]*)"/.exec(await text('cam/index.html'))?.[1], play = /name="referrer" content="([^"]*)"/.exec(await text('play/index.html'))?.[1], ok = ['strict-origin', 'strict-origin-when-cross-origin'];
  check('SEC10 the phone camera page and the game tell Google which site they come from, and nothing more', ok.includes(cam) && ok.includes(play) && /location\.hash\.slice\(1\)/.test(await text('cam/phone.js')) && !/searchParams|location\.search/.test(await text('cam/phone.js')), { cam, play });
}

// ---------- 데이터베이스 규칙 (규칙 글을 그대로 읽어 문서를 넣어 본다. room-save.mjs 와 같은 방법) ----------
{
  const rules = await text('firestore.rules');
  const wrap = (v) => (Array.isArray(v) ? { IS: 'list', size: () => v.length, hasOnly: (l) => v.every((x) => l.includes(x)) } : typeof v === 'string' ? Object.assign(new String(v), { IS: 'string', size: () => v.length, matches: (r) => new RegExp(`^(?:${r})$`, 'u').test(v) }) : v && typeof v === 'object'
    ? new Proxy(v, { has: (o, k) => k in o, get: (o, k) => { if (k === 'IS') return 'map'; if (k === 'keys') return () => ({ hasOnly: (l) => Object.keys(o).every((x) => l.includes(x)) }); if (!(k in o)) throw new Error(`no ${String(k)}`); return wrap(o[k]); } }) : v);
  const is = (v, t) => (t === 'number' ? typeof v === 'number' : v?.IS === t), eq = (a, b) => String(a) === String(b) && typeof a !== 'undefined';
  const js = (s) => s.replace(/([\w.]+) is (\w+)/g, "is($1, '$2')").replace(/([\w.]+) in (\[[^\]]*\])/g, '$2.includes(String($1))').replace(/([\w.]+) == ([\w.']+)/g, 'eq($1, $2)');
  const block = (path) => { const at = rules.indexOf(`match ${path} {`); return rules.slice(at, rules.indexOf('\n    }\n', at)); }, allow = (b, what) => new RegExp(`allow ${what}: if ([\\s\\S]*?);`).exec(b)[1];
  const create = new Function('id', 'request', 'is', 'eq', `return ${js(allow(block('/subscribers/{id}'), 'create'))};`);
  const good = { email: 'mom@example.com', lang: 'ko', country: 'KR', topics: ['news'], consentPrivacy: true, consentMarketing: true, ageOk: true, consentVer: '2026-12-06c', source: 'hub', at: 'now' };
  const may = (d) => { try { return !!create(wrap('A'.repeat(20)), { time: 'now', resource: { data: wrap(d) } }, is, eq); } catch { return false; } };
  const got = { plain: may(good), recording: may({ ...good, topics: ['recording'], source: 'recording' }), html: may({ ...good, topics: ['<img src=x>'] }), map: may({ ...good, topics: [{ a: 1 }] }), empty: may({ ...good, topics: [] }), extra: may({ ...good, admin: true }), noConsent: may({ ...good, consentMarketing: false }), noMail: may({ ...good, email: 'mom' }) };
  check('SEC4 the news sign-up takes only the two topics the site has', got.plain && got.recording && !got.html && !got.map && !got.empty && !got.extra && !got.noConsent && !got.noMail, got);
  const age = new Function('d', 'u', /function ageOk\(d, u\) \{\s*return ([^;]*);/.exec(rules)[1].replace(/^/, 'return ')), users = allow(block('/users/{uid}'), 'create');
  check('SEC5 the exact age can no longer be written into public documents, and join times must be numbers', age({ nick: 'a' }, { age: 9 }) === true && age({ nick: 'a', age: 9 }, { age: 9 }) === false && (rules.match(/ageOk\(d, u\)/g) || []).length >= 4 && /createdAt is number/.test(users) && /joinedAt is number/.test(users), users);
}

// ---------- CSV ----------
{
  const q = new Function(`return ${/const q = (\(v\) => .*);\n/.exec(await text('src/ops-ui.js'))[1]}`)();
  const out = ['mom@example.com', '=HYPERLINK("http://x")@a.b', '+82@a.b', '-1@a.b', '@SUM(1)@a.b', 'say "hi"', null].map(q);
  check('SEC6 an address that starts like a formula is copied as plain text', out[0] === '"mom@example.com"' && out.slice(1, 5).every((x) => x.startsWith('"\'')) && out[5] === '"say ""hi"""' && out[6] === '""', out);
}

// ---------- 배포 ----------
{
  const all = (await Promise.all((await readdir(join(ROOT, '.github/workflows'))).map((f) => text(`.github/workflows/${f}`)))).join('\n');
  const uses = [...all.matchAll(/uses: (\S+)/g)].map((m) => m[1]), outs = (all.match(/uses: actions\/checkout@/g) || []).length;
  check('SEC7 deploying downloads no outside packages where the key is, pins every action to an exact commit, and keeps no repository token', !/npx |npm (i|install|ci)\b/.test(all) && uses.length >= 3 && uses.every((u) => /@[0-9a-f]{40}$/.test(u)) && (all.match(/persist-credentials: false/g) || []).length === outs, { uses, outs });

  const { deployRules } = await import('../tools/deploy-rules.mjs'), { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  const sa = { client_email: 'rules@headsuppuck.iam.gserviceaccount.com', private_key: privateKey }, log = [], store = { 'projects/headsuppuck/rulesets/old': 'old rules' }; let live = 'projects/headsuppuck/rulesets/old', claims = null, broken = '', made = 0, busy = 0;
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c; const send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/token') { const [h, p, s] = new URLSearchParams(body).get('assertion').split('.'), ok = createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(s, 'base64url')); claims = JSON.parse(Buffer.from(p, 'base64url')); return ok ? send(200, { access_token: 'T' }) : send(401, {}); }
    if (req.headers.authorization !== 'Bearer T') return send(403, { error: { message: 'no token' } });
    const path = req.url.replace('/v1/', ''); if (busy > 0) { busy--; return send(503, { error: { message: 'busy' } }); } log.push(`${req.method} ${path}`);
    if (req.method === 'GET' && path === 'projects/headsuppuck/releases/cloud.firestore') return send(200, { rulesetName: live });
    if (req.method === 'GET' && store[path]) return send(200, { name: path, source: { files: [{ name: 'firestore.rules', content: store[path] }] } });
    if (req.method === 'POST' && path === 'projects/headsuppuck/rulesets') { const c = JSON.parse(body).source.files[0]; if (/syntax!/.test(c.content)) return send(400, { error: { message: 'Line 1: syntax' } }); const name = `projects/headsuppuck/rulesets/new${++made}`; store[name] = c.content; return send(200, { name }); }
    if (req.method === 'PATCH' && path === 'projects/headsuppuck/releases/cloud.firestore') { if (broken !== 'patch') live = JSON.parse(body).release.rulesetName; return send(200, { rulesetName: live }); }
    return send(404, { error: { message: 'no such path' } });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${server.address().port}`, opt = { api: `${at}/v1`, tokenUrl: `${at}/token`, log: () => {}, pause: 5 }, fails = (p) => p.then(() => '', (e) => e.message);
  const done = await deployRules(sa, 'new rules\r\nline 2', opt), wrote = store['projects/headsuppuck/rulesets/new1'], first = log.splice(0).join(), same = await deployRules(sa, 'new rules\nline 2', opt), second = log.splice(0).join();
  const syntax = await fails(deployRules(sa, 'syntax!', opt)), kept = live; busy = 2; const again = await deployRules(sa, 'after a busy moment', opt), late = live; busy = 9; const down = await fails(deployRules(sa, 'x', opt)); busy = 0; broken = 'patch'; const stuck = await fails(deployRules(sa, 'third', opt)), wrongKey = await fails(deployRules({ ...sa, private_key: generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }).privateKey }, 'x', opt)); server.close();
  check('SEC8 the rules are published only when they changed, and checked afterwards', done === 'done' && wrote === 'new rules\nline 2' && /POST projects\/headsuppuck\/rulesets,PATCH/.test(first) && same === 'same' && !/POST|PATCH/.test(second) && claims.iss === sa.client_email && claims.exp - claims.iat === 3600, { done, same, first, second, claims });
  check('SEC9 a mistake in the rules, a release that did not change, or a wrong key stops the deploy and changes nothing; a short outage is waited out', /400: Line 1/.test(syntax) && kept === 'projects/headsuppuck/rulesets/new1' && again === 'done' && late === 'projects/headsuppuck/rulesets/new2' && live === late && /503/.test(down) && /다릅니다/.test(stuck) && /토큰/.test(wrongKey) && ![syntax, stuck, wrongKey].some((m) => /PRIVATE KEY|Bearer/.test(m)), { syntax, again, late, down, stuck, wrongKey, kept, live });
}

{ // 사이트를 Firebase Hosting 에 올리기 (tools/deploy-hosting.mjs, 2027-01-02): 가짜 서버에 올려 본다
  const { deployHosting, CONFIG } = await import('../tools/deploy-hosting.mjs'), { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { gunzipSync } = await import('node:zlib'), { createHash } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } }), sa = { client_email: 'rules@headsuppuck.iam.gserviceaccount.com', private_key: privateKey };
  const dir = await mkdtemp(join(tmpdir(), 'host-')), put = async (p, t) => { await mkdir(dirname(join(dir, p)), { recursive: true }); await writeFile(join(dir, p), t); };
  await put('index.html', 'home'); await put('404.html', 'none'); await put('play/index.html', '한글'); await put('.secret', 'no'); await put('copy.html', 'home'); // copy.html 은 index.html 과 같은 내용
  const kept = {}, versions = {}; let live = 'sites/headsuppuck/versions/old', n = 0, busy = 0, broken = '', log = [];
  const server = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c); const raw = Buffer.concat(parts), send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/token') return send(200, { access_token: 'T' }); if (req.headers.authorization !== 'Bearer T') return send(403, { error: { message: 'no token' } });
    if (busy > 0) { busy--; return send(503, {}); } const u = new URL(req.url, 'http://x'), path = u.pathname.replace('/v1/', ''), me = `http://127.0.0.1:${server.address().port}`; log.push(`${req.method} ${path}`);
    if (u.pathname.startsWith('/up/')) { const h = u.pathname.slice(4); if (broken === 'upload') return send(403, {}); if (createHash('sha256').update(raw).digest('hex') !== h) return send(400, {}); kept[h] = gunzipSync(raw).toString(); return send(200, {}); }
    const body = raw.length ? JSON.parse(raw) : {};
    if (path === 'sites/headsuppuck/versions') { if (broken === 'role') return send(403, { error: { message: 'The caller does not have permission' } }); const name = `${path}/v${++n}`; versions[name] = { config: body.config, files: {} }; return send(200, { name }); }
    if (path.endsWith(':populateFiles')) { Object.assign(versions[path.split(':')[0]].files, body.files); return send(200, { uploadRequiredHashes: [...new Set(Object.values(body.files))].filter((h) => !(h in kept)), uploadUrl: `${me}/up` }); }
    if (req.method === 'PATCH') { versions[path].status = body.status; return send(200, {}); }
    if (path === 'sites/headsuppuck/releases') { if (req.method === 'POST') { const v = u.searchParams.get('versionName'); if (versions[v]?.status !== 'FINALIZED') return send(400, { error: { message: 'not finalized' } }); if (broken !== 'release') live = v; return send(200, {}); } return send(200, { releases: [{ version: { name: live } }] }); }
    return send(404, { error: { message: 'no such path' } });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${server.address().port}`, opt = { api: `${at}/v1`, tokenUrl: `${at}/token`, log: () => {}, pause: 5 }, go = () => deployHosting(sa, dir, opt), fails = (p) => p.then(() => '', (e) => e.message);
  const one = await go(), v1 = versions[one.version], seen = Object.fromEntries(Object.entries(v1.files).map(([p, h]) => [p, kept[h]])), wentLive = live === one.version; await put('play/index.html', '고침'); busy = 2; const two = await go(), now = live;
  check('SEC11 the whole folder goes to Firebase Hosting, only changed files are sent again, hidden files stay home, and pages are kept for ten minutes only', one.files === 4 && one.sent === 3 && wentLive && seen['/index.html'] === 'home' && seen['/play/index.html'] === '한글' && seen['/copy.html'] === 'home' && !('/.secret' in seen) && v1.config.headers[0].headers['Cache-Control'] === 'max-age=600' && CONFIG.headers.length === 1 && two.sent === 1 && now === two.version, { one, seen, two, now });
  const why = {}; for (broken of ['role', 'upload', 'release']) { await put('play/index.html', `새 글 ${broken}`); why[broken] = await fails(go()); } broken = ''; await rm(join(dir, 'index.html')); const before = log.length; why.empty = await fails(go()); server.close(); await rm(dir, { recursive: true });
  check('SEC12 no permission, a failed upload or an empty folder stops before visitors see anything, and the key is never printed', /403: The caller/.test(why.role) && /올리지 못했습니다 \(403\)/.test(why.upload) && /바뀌지 않았습니다/.test(why.release) && /index\.html/.test(why.empty) && log.length === before && live === now && !Object.values(why).some((m) => /PRIVATE KEY|Bearer/.test(m)), { why, live, now });
  const yml = await text('.github/workflows/pages.yml'); const step = /- name: Deploy to Firebase Hosting\n([\s\S]*?)\n\n/.exec(yml)?.[1] || ''; check('SEC13 every deploy goes to Firebase Hosting after the comments are taken out, a failure there fails the whole run, and nothing is sent to GitHub Pages any more', /run: node tools\/deploy-hosting\.mjs _site$/.test(step) && !/continue-on-error/.test(step) && yml.indexOf('minify-site.mjs _site') < yml.indexOf('deploy-hosting.mjs _site') && !/deploy-pages|configure-pages|upload-pages|pages: write|id-token/.test(yml), { step });
}

console.log(bad ? `\nSECURITY: ${bad} FAILED` : '\nSECURITY: ALL PASSED');
process.exit(bad ? 1 : 0);
