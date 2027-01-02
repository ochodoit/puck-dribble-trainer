// 사이트 배포: 모아 둔 폴더(_site) -> Firebase Hosting (headsuppuck). .github/workflows/pages.yml 이 부른다 (2027-01-02, GitHub Pages 에서 옮김).
// 바깥 묶음 없이 Node 기본 기능만 쓴다: 키가 있는 자리에서 남의 코드를 돌리지 않는다 (tools/deploy-rules.mjs 와 같은 까닭, 2026-12-27 OWASP 점검).
// 하는 일 (Firebase Hosting API): 새 판 만들기 -> 파일마다 지문을 알리고 없는 것만 올리기 -> 판 닫기 -> 그 판을 내보내기 -> 정말 바뀌었는지 보기.
// 다 올라가기 전에는 손님에게 안 보이므로 중간에 멈춰도 사이트는 예전 그대로다.
// 사용: FIREBASE_SA='{서비스 계정 JSON}' node tools/deploy-hosting.mjs _site   (키의 역할: 'Firebase 호스팅 관리자')
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { connect } from './deploy-rules.mjs';

const SITE = 'headsuppuck', API = 'https://firebasehosting.googleapis.com/v1beta1';
// 저장 시간 10분: GitHub Pages 와 같게 (Firebase 기본은 1시간이라 고친 것이 늦게 보인다)
export const CONFIG = { headers: [{ glob: '**', headers: { 'Cache-Control': 'max-age=600' } }] };
const PACK = 1000, LANES = 16; // 한 번에 알릴 수 있는 파일 수(API 한도), 함께 올리는 수

/** 폴더의 파일을 모두 { 주소: {지문, 묶은 내용} } 으로. 점으로 시작하는 것은 뺀다 */
export async function pack(root) {
  const out = new Map();
  const walk = async (dir) => { for (const e of await readdir(join(root, dir), { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = `${dir}/${e.name}`; if (e.isDirectory()) await walk(p); else { const gz = gzipSync(await readFile(join(root, p)), { level: 9 }); out.set(p, { hash: createHash('sha256').update(gz).digest('hex'), gz }); } } };
  await walk(''); return out;
}

/** 폴더를 올려 내보낸다. 반환: { files, sent, version }. 실패하면 오류 (키와 토큰은 오류 글에 넣지 않는다) */
export async function deployHosting(sa, root, { api = API, tokenUrl, log = console.log, pause = 3000, site = SITE } = {}) {
  const files = await pack(root);
  if (!files.has('/index.html') || !files.has('/404.html')) throw new Error(`${root} 에 index.html 과 404.html 이 없습니다. 빈 사이트를 올리지 않게 멈춥니다`);
  const { ask, call, token, rest } = await connect(sa, { api, tokenUrl, pause });
  const { name } = await call('POST', `sites/${site}/versions`, { config: CONFIG });
  if (!name) throw new Error('새 판을 만들지 못했습니다');
  const byHash = new Map([...files.values()].map((f) => [f.hash, f.gz])), list = [...files].map(([p, f]) => [p, f.hash]), want = new Map();
  for (let i = 0; i < list.length; i += PACK) { const r = await call('POST', `${name}:populateFiles`, { files: Object.fromEntries(list.slice(i, i + PACK)) }); for (const h of r.uploadRequiredHashes || []) want.set(h, r.uploadUrl); }
  const todo = [...want];
  await Promise.all(Array.from({ length: LANES }, async () => { while (todo.length) { const [h, url] = todo.pop(); const r = await ask(`${url}/${h}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, body: byHash.get(h) }); if (!r.ok) { todo.length = 0; throw new Error(`파일을 올리지 못했습니다 (${r.status})`); } } }));
  await call('PATCH', `${name}?updateMask=status`, { status: 'FINALIZED' });
  await call('POST', `sites/${site}/releases?versionName=${encodeURIComponent(name)}`, { message: (process.env.GITHUB_SHA || '').slice(0, 7) });
  const live = async () => (await call('GET', `sites/${site}/releases?pageSize=1`)).releases?.[0]?.version?.name;
  for (let i = 1; await live() !== name; i++) { if (i > 3) throw new Error('내보낸 판이 아직 바뀌지 않았습니다'); await rest(); }
  log(`Firebase Hosting 에 올렸습니다: 파일 ${files.size}개 가운데 새로 올린 것 ${want.size}개`);
  return { files: files.size, sent: want.size, version: name };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const raw = process.env.FIREBASE_SA || ''; if (!raw.trim()) throw new Error('FIREBASE_SERVICE_ACCOUNT 시크릿이 없습니다');
    let sa; try { sa = JSON.parse(raw); } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT 시크릿이 올바른 JSON 이 아닙니다'); }
    await deployHosting(sa, process.argv[2] || '_site');
  } catch (e) { console.error(`::error title=Firebase Hosting 배포 실패::${e.message}`); process.exitCode = 1; }
}
