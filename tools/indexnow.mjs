// IndexNow: 바뀐 페이지 주소를 검색엔진에 알린다 (다음 수집을 기다리지 않게). 하루 한 번, 지난 하루에 바뀐 것만 (.github/workflows/indexnow.yml).
//   - 네이버 서치어드바이저와 IndexNow 공용 주소(api.indexnow.org → Bing 등 참여 검색엔진에 함께 전달)로 보낸다
//   - 소유 증명은 사이트 루트의 <키>.txt (키는 tools/site-content.mjs 의 VERIFY.indexnow, 파일은 build-site.mjs 가 만든다)
// 사용: node tools/indexnow.mjs --all              모든 페이지 (처음 한 번, 또는 손으로 다시 알릴 때)
//       node tools/indexnow.mjs --since <커밋>       그 커밋 뒤 사이트맵 lastmod 가 바뀌거나 새로 생긴 페이지만 (하루 한 번 알림 작업이 씀)
//       node tools/indexnow.mjs <바뀐 파일...>       알림 작업이 git diff 로 넘긴 파일 중 페이지 파일만 골라 알림
//       --dry                                       보내지 않고 보낼 주소만 보여 줌
// 알림이 실패해도 배포를 막지 않도록 항상 0 으로 끝난다 (실패는 경고로만 남긴다)
import { normalize } from 'node:path';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SITE, VERIFY, PAGES } from './site-content.mjs';
import { pathOf, LANGS, SHARED_SLUGS } from './build-site.mjs'; // LANGS: ko · en · ja
import { COLUMNS } from './columns/index.mjs';

export const ENDPOINTS = ['https://searchadvisor.naver.com/indexnow', 'https://api.indexnow.org/indexnow'];

/** 페이지 파일(저장소 기준 경로) → 주소. 예: 'guide/index.html' → 'https://puck-trainer.com/guide/' */
export function pageFiles() {
  const map = new Map();
  for (const slug of SHARED_SLUGS) for (const lang of LANGS) map.set(`${pathOf(lang, slug).slice(1)}index.html`, SITE + pathOf(lang, slug));
  // 칼럼 글: 언어마다 따로 (그 언어에만 있음)
  for (const c of COLUMNS) { const p = pathOf(c.lang, `columns/${c.slug}`); map.set(`${p.slice(1)}index.html`, SITE + p); }
  return map;
}

/** 바뀐 파일 목록에서 알릴 주소만 (페이지가 아닌 파일은 뺀다, 순서는 사이트맵 순서) */
export function urlsForFiles(files) {
  const changed = new Set(files.map((f) => f.replace(/\\/g, '/').replace(/^\.\//, '')));
  return [...pageFiles()].filter(([file]) => changed.has(file)).map(([, u]) => u);
}

/** 사이트맵 글 → Map(주소 → lastmod) */
export function lastmods(xml) {
  return new Map([...String(xml).matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
}

/**
 * 예전 사이트맵과 지금 사이트맵을 비교해 새로 생기거나 lastmod(본문 날짜)가 바뀐 주소만 고른다.
 * 바뀐 파일로 고르면 새 칼럼 하나에도 목록, 관련 글 칸, 홈이 바뀐 수십 쪽이 다 나가서(12/14) 본문 날짜를 기준으로 바꿨다
 */
export function urlsSince(oldXml, newXml) {
  const old = lastmods(oldXml);
  return [...lastmods(newXml)].filter(([u, d]) => old.get(u) !== d).map(([u]) => u);
}

/** IndexNow 요청 본문 */
export function payload(urlList) {
  const host = new URL(SITE).host;
  return { host, key: VERIFY.indexnow, keyLocation: `${SITE}/${VERIFY.indexnow}.txt`, urlList };
}

async function ping(urlList) {
  const body = JSON.stringify(payload(urlList));
  for (const endpoint of ENDPOINTS) {
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body, signal: AbortSignal.timeout(20000) });
      // 200 = 받음, 202 = 받음(키 확인은 나중에). 그 밖(400 형식, 403 키 불일치, 422 다른 도메인, 429 너무 잦음)은 경고
      const ok = res.status === 200 || res.status === 202;
      console.log(`${ok ? 'OK  ' : 'WARN'} ${endpoint} ${res.status} ${ok ? '' : (await res.text().catch(() => '')).slice(0, 200)}`);
      if (!ok) console.log(`::warning title=IndexNow::${endpoint} 응답 ${res.status}`);
    } catch (e) {
      console.log(`WARN ${endpoint} ${e.message}`);
      console.log(`::warning title=IndexNow::${endpoint} 요청 실패 (${e.message})`);
    }
  }
}

if (process.argv[1] && normalize(process.argv[1]) === normalize(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const dry = args.includes('--dry');
  const since = args.includes('--since') ? args[args.indexOf('--since') + 1] : null;
  const oldMap = () => { try { return execFileSync('git', ['show', `${since}:sitemap.xml`], { encoding: 'utf8' }); } catch { return ''; } };
  const urls = args.includes('--all') ? [...pageFiles().values()]
    : since ? urlsSince(oldMap(), readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8'))
    : urlsForFiles(args.filter((a) => !a.startsWith('--')));
  if (!urls.length) { console.log('IndexNow: 바뀐 페이지가 없어 알리지 않습니다'); process.exit(0); }
  console.log(`IndexNow: ${urls.length}개 페이지\n${urls.map((u) => '  ' + u).join('\n')}`);
  if (!dry) await ping(urls);
}
