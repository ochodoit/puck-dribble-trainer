// Firestore 보안 규칙 게시: firestore.rules -> headsuppuck 프로젝트 (.github/workflows/pages.yml 의 rules 작업이 부른다).
// 바깥 묶음 없이 Node 기본 기능만 쓴다 (2026-12-27 OWASP 점검). 예전에는 배포할 때마다 firebase-tools 와 딸린 묶음 수백 개를 새로 받아
// 서비스 계정 키가 있는 자리에서 돌렸다: 그중 하나만 오염돼도 규칙을 열어 회원 자료가 새어 나갈 수 있었다.
// 하는 일 (Firebase Rules API): 키로 접근 토큰 받기 -> 지금 게시된 규칙과 같으면 끝 -> 규칙 묶음 만들기(문법 오류면 여기서 거절) -> 그 묶음을 쓰게 바꾸기 -> 바뀌었는지 확인.
// 사용: FIREBASE_SA='{서비스 계정 JSON}' node tools/deploy-rules.mjs   (키의 역할은 'Firebase Rules 관리자' 하나면 된다)
import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const PROJECT = 'headsuppuck', RELEASE = `projects/${PROJECT}/releases/cloud.firestore`, FILE = 'firestore.rules';
const API = 'https://firebaserules.googleapis.com/v1', TOKEN = 'https://oauth2.googleapis.com/token', SCOPE = 'https://www.googleapis.com/auth/firebase';
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const lines = (s) => String(s).replace(/\r\n/g, '\n');

/** 서비스 계정으로 서명한 쪽지 (1시간짜리) */
export function assertion(sa, tokenUrl = TOKEN, now = Math.floor(Date.now() / 1000)) {
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: SCOPE, aud: tokenUrl, iat: now, exp: now + 3600 })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(sa.private_key).toString('base64url')}`;
}

/** 서비스 계정으로 구글 API 에 접속한다 (규칙 게시와 tools/deploy-hosting.mjs 가 함께 쓴다). 반환: ask(끊기면 네 번까지 다시), call(JSON 으로 묻기), token */
export async function connect(sa, { api = API, tokenUrl = TOKEN, pause = 3000 } = {}) {
  const rest = () => new Promise((r) => setTimeout(r, pause));
  // 끊긴 통신과 구글 쪽의 잠깐 오류(429, 5xx)는 네 번까지 다시 해 본다
  const ask = async (url, opt) => { for (let i = 1; ; i++) { let r = null; try { r = await fetch(url, opt); } catch (e) { if (i > 3) throw new Error(`연결하지 못했습니다 (${e.cause?.code || e.message})`); } if (r && (i > 3 || (r.status !== 429 && r.status < 500))) return r; await rest(); } };
  const t = await ask(tokenUrl, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: assertion(sa, tokenUrl) }) });
  const token = t.ok ? (await t.json()).access_token : '';
  if (!token) throw new Error(`접근 토큰을 받지 못했습니다 (${t.status}). 키가 지워졌거나 꺼져 있는지 보세요`);
  const call = async (method, path, body) => {
    const r = await ask(`${api}/${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch { /* 빈 응답 */ }
    if (!r.ok) throw new Error(`${method} ${path} ${r.status}: ${j.error?.message || text.slice(0, 300)}`);
    return j;
  };
  return { ask, call, token, rest };
}

/** 규칙 글을 게시한다. 반환: 'same' (이미 같음) | 'done'. 실패하면 오류 (키와 토큰은 오류 글에 넣지 않는다). pause: 다시 해 보기 전에 쉬는 시간(ms) */
export async function deployRules(sa, rules, { api = API, tokenUrl = TOKEN, log = console.log, pause = 3000 } = {}) {
  const { call, rest } = await connect(sa, { api, tokenUrl, pause });
  const live = async () => { const { rulesetName } = await call('GET', RELEASE); return { rulesetName, text: (await call('GET', rulesetName)).source?.files?.map((f) => f.content).join('\n') ?? '' }; };
  const before = await live();
  if (lines(before.text) === lines(rules)) { log('규칙이 이미 같습니다. 올리지 않고 넘어갑니다'); return 'same'; }
  const made = await call('POST', `projects/${PROJECT}/rulesets`, { source: { files: [{ name: FILE, content: lines(rules) }] } });
  if (!made.name) throw new Error('규칙 묶음을 만들지 못했습니다');
  await call('PATCH', RELEASE, { release: { name: RELEASE, rulesetName: made.name } });
  const ok = async () => { const now = await live(); return now.rulesetName === made.name && lines(now.text) === lines(rules); };
  for (let i = 1; !await ok(); i++) { if (i > 3) throw new Error('게시한 규칙이 저장소와 다릅니다'); await rest(); } // 바뀐 것이 조금 늦게 보일 수 있다
  log(`규칙을 게시했습니다 (${lines(rules).split('\n').length}줄)`);
  return 'done';
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const raw = process.env.FIREBASE_SA || '';
  if (!raw.trim()) {
    console.log('::warning title=Firestore 규칙 게시 안 함::FIREBASE_SERVICE_ACCOUNT 시크릿이 없어 규칙을 게시하지 않았습니다. firestore.rules 가 바뀌었으면 콘솔에서 직접 게시하세요 (docs/firebase-setup.md 4번)');
  } else {
    try {
      let sa; try { sa = JSON.parse(raw); } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT 시크릿이 올바른 JSON 이 아닙니다'); }
      await deployRules(sa, await readFile(new URL(`../${FILE}`, import.meta.url), 'utf8'));
    } catch (e) { console.error(`::error title=Firestore 규칙 게시 실패::${e.message}`); process.exitCode = 1; }
  }
}
