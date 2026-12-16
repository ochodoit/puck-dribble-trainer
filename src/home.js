// 홈의 움직임: 게임 카드, 코스, 능력치 비교, 카메라 높이, 구역 맞추기.
// 게임 카드: 가운데가 가장 크고 양쪽으로 갈수록 작아진다. 스크롤과 무관하게 끌기, 화살표, 카드 누르기로만 움직인다
import './home-flip.js';
const $=s=>document.querySelector(s),ring=$('#ring'),cards=[...ring.children],N=cards.length,count=$('#real .lbl'),tabs=[...document.querySelectorAll('#courses button')];
const calm=matchMedia('(prefers-reduced-motion:reduce)'),touch=matchMedia('(hover:none)');
const K=.25,SHOW=6.5,grow=cards.map(()=>0);
let to=6,pos=6,cur=-1,w=0,W=0,raf=0,down=null,moved=false,hot=-1,hotT=0,keys=false;
const mod=(a,n)=>((a%n)+n)%n,near=(i,p)=>mod(i-p+N/2,N)-N/2;
// 고른 카드나 마우스를 올린 카드의 게임 화면과 설명을 위 화면에 보여 준다
const real=$('#real'),shots=[...real.querySelectorAll('img')];
let seen=-1;function show(c){if(c===seen)return;seen=c;count.textContent=cards[c].dataset.in;shots.forEach((e,i)=>e.classList.toggle('now',i===c));for(const q of ['h3','p','small'])real.querySelector(q).textContent=cards[c].querySelector(q).textContent}
function place(){const c=mod(Math.round(pos),N);
 if(c!==cur){cur=c;tabs.forEach(b=>b.setAttribute('aria-current',b.dataset.c===cards[c].dataset.c));}
 show(hot>=0?hot:cur);
 const open=touch.matches?-1:hot>=0?hot:keys&&!moved&&Math.abs(to-pos)<.3?cur:-1;let busy=false;
 cards.forEach((e,i)=>{const d=near(i,pos),a=Math.abs(d);e.classList.toggle('open',i===open);
  const g=i===hot?1:0;grow[i]+=(g-grow[i])*(calm.matches?1:.2);if(Math.abs(g-grow[i])<.004)grow[i]=g;else busy=true;
  if(a>SHOW&&!grow[i]){e.style.visibility='hidden';return}
  const s0=1/(1+K*a),s=s0+(Math.max(s0,.96)-s0)*grow[i],lim=W/2-w*s/2-14;let x=Math.sign(d)*w*1.07*Math.log(1+K*a)/K;if(grow[i]&&Math.abs(x)>lim)x+=(Math.sign(x)*lim-x)*grow[i];
  e.style.visibility='visible';e.style.zIndex=Math.round(100-a*10+(grow[i]>.05?200*grow[i]:0));
  e.style.transform=`translate3d(${x.toFixed(2)}px,0,0) rotateY(${(-Math.max(-4,Math.min(4,d))*6*(1-grow[i])).toFixed(2)}deg) scale(${s.toFixed(4)})`;
  e.style.filter=grow[i]>.5||e.dataset.c===cards[cur].dataset.c?'none':'brightness(.72)'});return busy}
function tick(){const d=to-pos;pos=calm.matches||Math.abs(d)<.0012?to:pos+d*(down?.5:.15);const busy=place();raf=pos!==to||busy||down?requestAnimationFrame(tick):0}
const kick=()=>{raf||(raf=requestAnimationFrame(tick))};
const size=()=>{w=cards[0].offsetWidth;W=ring.offsetWidth;place();kick()};
const heat=i=>{clearTimeout(hotT);hotT=setTimeout(()=>{if(down)return;hot=i;kick()},i<0?60:90)};
const cool=()=>{hot=want=-1;clearTimeout(hotT)};
const turn=n=>{cool();to=Math.round(to)+n;kick()};
$('#prev').onclick=()=>turn(-1);$('#next').onclick=()=>turn(1);
tabs.forEach(b=>b.onclick=()=>{turn(Math.round(near(cards.findIndex(c=>c.dataset.c===b.dataset.c),Math.round(to))));$('#games').scrollIntoView({behavior:calm.matches?'auto':'smooth'})});
ring.addEventListener('keydown',e=>{const n={ArrowRight:1,ArrowLeft:-1}[e.key];if(n){keys=true;turn(n);e.preventDefault()}});
ring.addEventListener('blur',()=>{keys=false;kick()});
// 카드가 멈춰 있고 마우스를 실제로 움직였을 때만 커진다 (돌아가는 중에 옆 카드가 커져 가운데를 가리지 않게)
let want=-1;ring.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||touch.matches||down||Math.abs(to-pos)>.05)return;const c=e.target.closest('li'),i=c?cards.indexOf(c):-1;if(i!==want){want=i;keys=false;heat(i)}});
ring.addEventListener('pointerleave',()=>{want=-1;keys=false;heat(-1)});
ring.addEventListener('pointerdown',e=>{if(e.button)return;down={x:e.clientX,to:pos,v:0,t:e.timeStamp,lx:e.clientX,c:e.target.closest('li')};moved=false});
addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.x;
 if(!moved&&Math.abs(dx)>6){moved=true;keys=false;cool();ring.classList.add('drag');try{ring.setPointerCapture(e.pointerId)}catch(_){}}
 if(!moved)return;const dt=Math.max(1,e.timeStamp-down.t);down.v=.7*down.v+.3*(e.clientX-down.lx)/dt;down.t=e.timeStamp;down.lx=e.clientX;to=down.to-dx/(w*.85);kick()});
const up=e=>{if(!down)return;const d=down;down=null;ring.classList.remove('drag');
 if(moved)to=Math.round(to-Math.max(-2.4,Math.min(2.4,d.v*200/w)));
 else if(e.type==='pointerup'&&d.c){keys=true;turn(Math.round(near(cards.indexOf(d.c),Math.round(to))))}
 moved=false;kick()};
addEventListener('pointerup',up);addEventListener('pointercancel',up);addEventListener('resize',size);
size();

// 위 메뉴, 카메라 높이 비교
const hero=$('#hero'),root=document.documentElement;
const nav=()=>root.classList.toggle('past',scrollY>hero.offsetHeight-90);addEventListener('scroll',nav,{passive:true});nav();
// 스크롤이 멈추면 움직이던 방향의 구역에 맞춰 선다. 되돌아가지 않고, 구역이 화면보다 길면 맞추지 않는다
const pages=[...document.querySelectorAll('[data-pg]')],navEl=$('.top');let base=scrollY,dir=0,rest=0;
const settle=()=>{const H=navEl.offsetHeight,A=innerHeight-H,y=scrollY,end=root.scrollHeight-innerHeight;
 if(calm.matches||pages.some(e=>e!==hero&&e.offsetHeight>A+8)||y>=end-2){base=y;return}
 if(pages.every(e=>{const b=e.getBoundingClientRect();return b.bottom<H+A*.5||b.top>H+A*.5})){base=y;dir=0;return}
 const at=pages.map(e=>e===hero?0:Math.min(end,Math.round(e.getBoundingClientRect().top+y-H))),go=dir||y-base;dir=0;
 let t=at.reduce((a,b)=>Math.abs(b-y)<Math.abs(a-y)?b:a);
 if((Math.abs(y-base)>30)&&(Math.abs(t-y)>A*.12||Math.abs(t-base)<4))t=go>0?at.find(v=>v>y+2)??end:[...at].reverse().find(v=>v<y-2)??0;
 if(Math.abs(t-y)>A*1.05){base=y;return} // 사이에 긴 구역(챌린지, 칼럼)이 있으면 건너뛰지 않는다
 if(Math.abs(t-y)>2)scrollTo({top:t,behavior:'smooth'});else base=t};
const later=()=>{clearTimeout(rest);rest=setTimeout(settle,170)};
if('onscrollend' in window){addEventListener('scrollend',later);addEventListener('scroll',()=>clearTimeout(rest),{passive:true});addEventListener('touchstart',()=>{dir=0;clearTimeout(rest)},{passive:true});
 addEventListener('wheel',e=>{if(e.ctrlKey||!e.deltaY)return;dir=Math.sign(e.deltaY);clearTimeout(rest)},{passive:true})}
const view=$('#view'),seg=[...view.querySelectorAll('.seg button')];seg.forEach(b=>b.onclick=()=>{view.dataset.v=b.dataset.v;seg.forEach(o=>o.setAttribute('aria-pressed',o===b))});
