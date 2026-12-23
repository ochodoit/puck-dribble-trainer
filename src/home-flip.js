// 첫 화면: 방이 링크장으로 바뀌는 전환. 배경은 조각이 뒤집히고, 아이는 제자리에서 아래부터 유니폼으로 바뀐다 (WebGL 이 없거나 움직임 줄이기면 그림만 바꾼다)
// 아이와 스틱의 윤곽 (그림 좌표 1344x756)
const STICK=[[566,388],[574,384],[606,420],[652,468],[690,519],[723,547],[759,588],[793,623],[818,645],[836,651],[932,639],[948,652],[948,672],[936,688],[860,690],[826,686],[762,618],[690,537],[639,480]];
const oval=(x,y,a,b)=>Array.from({length:28},(_,i)=>[x+a*Math.cos(i*Math.PI/14),y+b*Math.sin(i*Math.PI/14)]);
const ROOM=[oval(675,678.5,30,31),
[[589,173],[594,158],[597,150],[591,141],[602,136],[611,125],[619,118],[613,111],[625,111],[640,105],[652,100],[668,101],[661,95],[672,98],[690,99],[698,98],[708,104],[714,113],[716,118],[728,116],[741,119],[733,121],[745,133],[755,150],[755,165],[757,184],[751,188],[749,204],[755,207],[757,216],[752,233],[742,243],[734,243],[725,256],[713,267],[725,272],[738,286],[745,295],[749,315],[750,365],[751,380],[738,381],[737,406],[743,412],[771,474],[776,484],[780,524],[788,541],[790,565],[791,579],[800,600],[819,620],[829,626],[828,632],[819,637],[804,638],[780,624],[761,582],[750,555],[747,548],[731,513],[726,507],[708,513],[702,511],[701,504],[696,515],[685,522],[674,529],[662,531],[649,525],[650,519],[637,513],[628,500],[628,491],[626,488],[619,510],[608,512],[597,509],[598,506],[587,538],[581,550],[580,563],[572,575],[569,588],[563,602],[563,618],[542,636],[524,640],[506,638],[497,632],[498,624],[512,607],[528,593],[534,577],[534,563],[537,547],[540,520],[547,498],[553,486],[546,483],[556,456],[571,422],[558,416],[542,406],[524,397],[519,381],[516,355],[514,344],[517,326],[525,323],[522,298],[526,283],[536,273],[546,266],[571,256],[600,245],[615,248],[611,239],[604,237],[593,228],[589,212],[590,203],[598,198],[596,187],[595,165]],
STICK];
const RINK=[oval(671.6,690.5,37.5,21.5),
[[650,81],[633,89],[620,103],[605,120],[593,133],[589,143],[590,160],[592,168],[593,185],[596,198],[590,201],[589,211],[595,228],[601,234],[590,236],[572,243],[560,252],[535,264],[524,275],[516,293],[514,303],[516,320],[515,330],[514,343],[516,355],[519,381],[526,395],[539,406],[562,418],[569,421],[558,436],[544,467],[544,474],[547,477],[541,494],[533,526],[530,551],[524,556],[528,572],[514,594],[501,604],[499,619],[506,629],[507,640],[505,651],[514,654],[539,645],[555,636],[556,622],[565,611],[572,585],[574,572],[582,558],[581,552],[592,533],[601,513],[608,504],[619,501],[628,479],[630,488],[628,497],[637,510],[649,520],[649,526],[660,529],[678,527],[692,520],[703,501],[712,504],[719,508],[730,534],[742,558],[759,579],[762,593],[800,634],[824,645],[821,629],[828,622],[830,613],[823,601],[809,600],[800,579],[800,558],[795,540],[790,512],[784,500],[779,486],[781,478],[771,444],[758,420],[756,390],[762,355],[762,331],[761,302],[755,282],[743,268],[729,261],[734,254],[737,243],[743,241],[752,232],[756,220],[756,206],[759,177],[762,163],[761,140],[752,134],[748,116],[732,95],[716,86],[711,82],[680,82]],
STICK];
const HOLE=[[559,314],[577,312],[596,309],[600,330],[602,365],[595,380],[588,378],[584,365],[580,353],[581,346],[579,333],[572,327],[572,320],[568,317]];
const W=1344,H=756,$=s=>document.querySelector(s),root=document.documentElement,cv=$('#gl');
let MS=2100;const still=matchMedia('(prefers-reduced-motion:reduce)');
let TW=W,TH=H,K=1; // 실제 그림 크기와 배율
let gl,U={},ready=false,t=0,dir=0,last=0,touched=false;

const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;
uniform sampler2D A,B,Ab,Bb;uniform float t;uniform vec2 res,off;uniform float sc;
const vec2 S=vec2(1344.,756.);const float HZ=300.,SEAM=470.;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 tx(sampler2D s,vec2 q){return texture2D(s,clamp(q/S,.001,.999)).rgb;}
void main(){
 vec2 q=(vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)-off)/sc;
 float X=q.x-672.,delay,s,p;vec2 c,src=q;
 bool fl=q.y>SEAM;
 if(fl){                                   // 바닥: 원근을 따라 좁아지는 널
  float d=1./(q.y-HZ);vec2 w=vec2(X*d/.15,456.*d/.42);c=floor(w);s=(fract(w.x)-.5)*2.;
  vec2 m=(c+.5)*vec2(.15,.42)-vec2(0.,1.18);delay=length(m*vec2(1.,1.15))*.125+h(c)*.035;
 }else{                                    // 벽: 바닥 널에서 이어져 올라가는 네모 조각
  vec2 w=vec2(X/51.,(SEAM-q.y)/58.);c=floor(w);s=(fract(w.x)-.5)*2.;
  delay=.24+abs(c.x+.5)*.013+c.y*.034+h(c+9.)*.035;
 }
 p=clamp((t-delay)/.17,0.,1.);p=p*p*(3.-2.*p);
 float k=abs(cos(p*3.14159265)),e=max(k,.02);vec3 bg;
 if(p<=0.)bg=tx(Ab,q);else if(p>=1.)bg=tx(Bb,q);
 else if(abs(s)<=e){
  float half_=fl?.5*.15*(q.y-HZ):25.5;src.x=q.x+(s/e-s)*half_;
  bg=p<.5?tx(Ab,src):tx(Bb,src);
  bg*=mix(.62,1.,k);bg+=vec3(.6,.8,1.)*.22*smoothstep(.5,.9,p)*(1.-smoothstep(.9,1.,p));
 }else bg=tx(Bb,q)*.5+vec3(.05,.1,.16);
 float line=mix(745.,60.,smoothstep(.26,.84,t)),sw=t<=.26?0.:smoothstep(line-5.,line+5.,q.y);
 if(t>=.84)sw=1.;
 vec4 a=texture2D(A,clamp(q/S,.001,.999)),b=texture2D(B,clamp(q/S,.001,.999));
 vec4 kd=mix(a,b,sw);vec3 o=mix(bg,kd.rgb,kd.a);
 float g=exp(-abs(q.y-line)/7.)*kd.a*step(.265,t)*step(t,.835);o+=vec3(.6,.85,1.)*g*.85;
 if(p<=0.&&sw<=0.)o=a.rgb;if(p>=1.&&sw>=1.)o=b.rgb;
 gl_FragColor=vec4(o,1.);
}`;

const mk=()=>{const c=document.createElement('canvas');c.width=TW;c.height=TH;return c};
function maskOf(polys,grow,soft){const c=mk(),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle=x.strokeStyle='#fff';x.lineJoin='round';x.scale(K,K);x.lineWidth=grow*2;
 if(soft)x.filter=`blur(${.7*K}px)`;
 for(const p of polys){x.beginPath();p.forEach(q=>x.lineTo(...q));x.closePath();x.fill();if(grow)x.stroke()}
 x.globalCompositeOperation='destination-out';x.beginPath();HOLE.forEach(q=>x.lineTo(...q));x.closePath();x.fill();
 return x.getImageData(0,0,TW,TH).data}
// 아이를 지운 배경. 가로줄마다 양옆 색으로 메운다 (전환 중 잠깐 보이는 가장자리용)
function plate(d,m){const o=new Uint8ClampedArray(d);for(let y=0;y<TH;y++)for(let x=0;x<TW;x++)if(m[(y*TW+x)*4+3]>8){let e=x;while(e<TW&&m[(y*TW+e)*4+3]>8)e++;
 const l=(y*TW+Math.max(0,x-2))*4,r=(y*TW+Math.min(TW-1,e+1))*4;for(let i=x;i<e;i++){const k=(i-x+1)/(e-x+1);for(let c=0;c<3;c++)o[(y*TW+i)*4+c]=d[l+c]*(1-k)+d[r+c]*k}x=e}return o}
// 한 번에 하면 0.5초 멈춘다. 그림마다, 일마다 잠깐씩 쉬며 나눠 한다. 여러 번 불러도 한 번만
let prepping=null;let sT=-1e3;addEventListener('scroll',()=>{sT=performance.now()},{passive:true});const rest=async()=>{do await new Promise(r=>setTimeout(r,performance.now()-sT<250?120:0));while(performance.now()-sT<250)}; // 스크롤하는 동안에는 무거운 준비를 미룬다
const prep=()=>prepping||=(async()=>{try{
 const src=$('#room').currentSrc.match(/-(\d+)\.webp/);TW=Math.min(innerWidth<700?900:innerWidth<innerHeight?1200:1800,+($('#room').dataset.w||src&&src[1])||W);TH=Math.round(TW*1536/2730);K=TW/W;
 gl=cv.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});if(!gl)return false;await rest();
 const pr=gl.createProgram();for(const [k,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(k);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(h);gl.attachShader(pr,h)}
 gl.linkProgram(pr);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,'p');const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 for(const n of ['A','B','Ab','Bb','t','res','off','sc'])U[n]=gl.getUniformLocation(pr,n);
 const up=(i,d)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,TW,TH,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(d.buffer));for(const [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b)};
 for(const [id,poly,i] of [['#room',ROOM,0],['#rink',RINK,1]]){await rest();const c=mk(),x=c.getContext('2d',{willReadFrequently:true});x.drawImage($(id),0,0,TW,TH);const d=x.getImageData(0,0,TW,TH).data,o=new Uint8ClampedArray(d);await rest();const m=maskOf(poly,1.1,true);for(let j=3;j<o.length;j+=4)o[j]=m[j];await rest();up(i,o);await rest();const m5=maskOf(poly,5);await rest();const pl=plate(d,m5);await rest();up(i+2,pl)}
 gl.uniform1i(U.A,0);gl.uniform1i(U.B,1);gl.uniform1i(U.Ab,2);gl.uniform1i(U.Bb,3);await rest();draw();return ready=true}catch(e){console.warn(e);return false}})();
function draw(){const r=cv.getBoundingClientRect(),dp=Math.min(devicePixelRatio||1,1.5),w=Math.round(r.width*dp),h=Math.round(r.height*dp);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const s=Math.max(w/W,h/H),[px,py]=getComputedStyle($('#room')).objectPosition.split(' ').map(v=>parseFloat(v)/100);
 gl.viewport(0,0,w,h);gl.uniform2f(U.res,w,h);gl.uniform1f(U.sc,s);gl.uniform2f(U.off,(w-W*s)*px,(h-H*s)*py);gl.uniform1f(U.t,t);gl.drawArrays(gl.TRIANGLES,0,3)}
function tick(n){t=Math.min(1,Math.max(0,t+dir*Math.min(n-last,50)/(dir>0?MS:MS*.6)));last=n;draw();if(dir>0?t<1:t>0)return requestAnimationFrame(tick);end()}
function end(){root.classList.toggle('done',dir>0);root.classList.remove('run');label();dir=0}
// 바뀌는 중에 다시 누르면 그 자리에서 되감는다 (2026-12-23 운영자: 신기해서 계속 눌러 보게)
async function go(d){if(dir){dir=d;if(root.classList.contains('run'))root.classList.toggle('on',d>0);return}dir=d;const ok=!still.matches&&await prep();d=dir;root.classList.toggle('on',d>0);if(!ok){t=d>0?1:0;return end()}
 draw();root.classList.add('run');root.classList.remove('done');last=performance.now();requestAnimationFrame(tick)}
const imgs=Promise.all([$('#room').decode(),$('#rink').decode()]);
// 작은 단추는 그림만 바꾼다. 게임으로 가는 것은 노란 단추 하나이고, 전환 중에도 자리가 바뀌지 않는다
// 노란 단추는 늘 '게임 시작하기' (2026-12-22 운영자: 준비하기와 시작하기로 두 번 누르는 느낌이라 하나로). 한 번에 플레이로 간다
const btn=$('#flip'),label=()=>{const on=root.classList.contains('on');btn.querySelector('b').textContent=on?btn.dataset.back:btn.dataset.go};
btn.onclick=()=>{touched=true;clearTimeout(wait);clearTimeout(back);MS=1500;const d=root.classList.contains('on')||dir>0?-1:1;imgs.then(()=>go(d),()=>go(d))};
// 누르지 않고 내리면 저절로 링크가 된다 (다음 장면이 같은 경기장이라 이어짐). 한 번만
// 휴대폰과 패드에서는 하지 않는다: 스크롤과 그림 바꾸기가 겹쳐 뚝뚝 끊겼다 (2026-12-23)
addEventListener('scroll',()=>{if(scrollY>=innerHeight*.12){if(matchMedia('(hover:none)').matches)clearTimeout(wait);else self()}},{passive:true});
// 첫 5초: 방을 3.2초 보여 준 뒤 저절로 링크가 된다 (움직임 줄이기면 그대로 둔다). 탭이 뒤에 있으면 보일 때부터 센다
let wait=0,back=0;const self=()=>{if(touched)return;touched=true;clearTimeout(wait);if(!root.classList.contains('on')&&!dir)imgs.then(()=>go(1),()=>{})};
const arm=()=>{clearTimeout(wait);if(!touched&&!document.hidden&&!still.matches)wait=setTimeout(()=>{self();
 // 그대로 머물러 있으면 집으로 한 번 돌아온다. 집에서 하는 게임이라 마지막에 남는 장면은 방이어야 한다 (2026-12-17 채점 지적)
 back=setTimeout(()=>{if(root.classList.contains('on')&&!dir&&scrollY<innerHeight*.12)go(-1)},6000)},3200)};
imgs.then(arm,()=>{});document.addEventListener('visibilitychange',arm);
imgs.then(async()=>{const f=new URLSearchParams(location.search).get('t');
 if(f!==null&&await prep()){t=+f;draw();root.classList.add('run');root.classList.toggle('on',t>.45);label();return}
 (window.requestIdleCallback||setTimeout)(()=>still.matches||prep())},()=>{});
