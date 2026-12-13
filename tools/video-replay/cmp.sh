#!/bin/bash
# 고치기 전 엔진(BASE)과 지금 엔진을 같은 영상 구간으로 견주기
# 사용: DRILL_DIR=<작업 폴더> BASE=<고치기 전 저장소 사본 폴더> tools/video-replay/cmp.sh <구간 이름...>
#   BASE 는 src/ 를 가진 폴더 (예: git archive <커밋> | tar -x -C <폴더>)
T="$(cd "$(dirname "$0")" && pwd)"; : "${DRILL_DIR:?DRILL_DIR 을 정해 주세요}"; : "${BASE:?BASE 를 정해 주세요}"
for c in "$@"; do
  [ -f "$DRILL_DIR/clips/$c.pack" ] || continue
  [ -f "$DRILL_DIR/out/$c.ref.json" ] || node "$T/ref.mjs" $c > /dev/null
  [ -f "$DRILL_DIR/out/$c.base.sum.json" ] || node "$T/run.mjs" run $c --src "$BASE" --tag base > /dev/null
  node "$T/run.mjs" run $c > /dev/null
done
cd "$DRILL_DIR" && node -e "
const fs=require('fs');const T={n:0,ok:0,wrong:0,miss:0,wc:0},B={n:0,ok:0,wrong:0,miss:0,wc:0};
console.log('clip   | base: ok wrong miss wConf jumps conf% | new: ok wrong miss wConf jumps conf% | clear/frames tol');
for(const c of process.argv.slice(1)){ if(!fs.existsSync('out/'+c+'.sum.json'))continue; const b=JSON.parse(fs.readFileSync('out/'+c+'.base.sum.json')),n=JSON.parse(fs.readFileSync('out/'+c+'.sum.json'));
 const f=(s)=>s.ev?[s.ev.ok,s.ev.wrong,s.ev.miss,s.ev.wrongConf,s.jumps,s.confident].map(x=>String(x).padStart(5)).join(' '):'  (no ref)';
 for(const [s,t] of [[b,B],[n,T]]) if(s.ev){t.n+=s.ev.refClear;t.ok+=s.ev.ok*s.ev.refClear;t.wrong+=s.ev.wrong*s.ev.refClear;t.miss+=s.ev.miss*s.ev.refClear;t.wc+=s.ev.wrongConf}
 console.log(c.padEnd(6),'|',f(b),'|',f(n),'|',(n.ev?n.ev.refClear:0)+'/'+n.n,b.tol+'/'+n.tol)}
const g=(t)=>t.n?['ok',(t.ok/t.n).toFixed(1),'wrong',(t.wrong/t.n).toFixed(1),'miss',(t.miss/t.n).toFixed(1),'wrongConf',t.wc].join(' '):'';
console.log('TOTAL base',g(B),'\nTOTAL new ',g(T),' clear frames',T.n)" "$@"
