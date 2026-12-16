import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.woff2':'font/woff2','.ico':'image/x-icon','.xml':'application/xml','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
import { fileURLToPath } from 'node:url';
// 이 PC에서만 여는 미리보기: node tools/preview-local.mjs [포트]. 온라인 저장소 설정을 비워 주므로 실제 랭킹과 회원 정보에 아무것도 쓰지 않는다
const W=fileURLToPath(new URL('../',import.meta.url));
const serve=(port,root=W)=>http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';const f=path.join(root,u);if(!f.startsWith(path.normalize(root))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 if(u==='/src/firebase-config.js'){r.writeHead(200,{'content-type':'text/javascript'});return r.end('export const firebaseConfig=null;export const appCheckSiteKey="";')}
 r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(port,'127.0.0.1');
serve(Number(process.argv[2])||8088);console.log('http://localhost:'+(process.argv[2]||8088)+'/');
