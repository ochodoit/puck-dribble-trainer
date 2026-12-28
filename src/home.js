// 홈의 움직임: 게임 카드, 코스, 능력치 비교, 카메라 높이.
// 게임 카드: 가운데가 가장 크고 양쪽으로 갈수록 작아진다. 스크롤과 무관하게 끌기, 화살표, 카드 누르기로만 움직인다
import './home-flip.js';
import { initTv, showGame, tvPlaying } from './home-tv.js';
// 화면 높이 단위(--sv)를 처음 높이로 굳힌다 (2026-12-23): 아이폰 크롬은 주소 막대가 접히고 펴질 때 화면 높이 자체가 바뀌어,
// 구역 높이가 모두 다시 계산되며 보던 자리가 툭툭 밀렸다 (쪽 길이 779px 차이). 돌리거나 창 폭이 바뀔 때만 다시 잰다
let lastW=0;const lockH=()=>{if(innerWidth===lastW||!(innerWidth<=600||matchMedia('(hover:none)').matches))return;lastW=innerWidth;const p=document.createElement('div');p.style.cssText='position:absolute;visibility:hidden;height:100svh';document.body.append(p);const h=p.offsetHeight||innerHeight;p.remove();document.documentElement.style.setProperty('--sv',h/100+'px');document.documentElement.classList.toggle('low',h<=720)};
lockH();addEventListener('resize',lockH);
const $=s=>document.querySelector(s),ring=$('#ring'),cards=[...ring.children],N=cards.length,count=$('#real .lbl');
const calm=matchMedia('(prefers-reduced-motion:reduce)'),touch=matchMedia('(hover:none)');
// 그림은 가까워졌을 때만 받는다 (data-src). 처음 받는 양을 줄여 첫 화면이 빨리 뜨게
const load=e=>{if(!e.dataset.src)return;if(e.dataset.srcset)e.srcset=e.dataset.srcset;e.src=e.dataset.src;delete e.dataset.src};
const nearBy=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){load(e.target);nearBy.unobserve(e.target)}}),{rootMargin:'75% 0px'});
let ringOn=false;new IntersectionObserver(([e],o)=>{if(e.isIntersecting){ringOn=true;o.disconnect();kick()}},{rootMargin:'0px 0px -12% 0px'}).observe(ring);
const wideRing=innerWidth>900,K=wideRing?.12:.25,SHOW=wideRing?3.4:innerWidth<700?3.5:6.5,grow=cards.map(()=>0);
const first=cards.findIndex(c=>c.dataset.m==='arcade'); // 처음 보이는 게임: 보자마자 무엇을 하는지 아는 아케이드
let to=first,pos=first,cur=-1,w=0,W=0,raf=0,down=null,moved=false,hot=-1,hotT=0,keys=false;
const mod=(a,n)=>((a%n)+n)%n,near=(i,p)=>mod(i-p+N/2,N)-N/2;
// 다른 코스 카드를 어둡게: filter 대신 검은 막(.dim, home.css). 사파리는 3D 로 기운 카드에 filter 가 있으면 다시 그릴 때까지 안 그려 처음엔 가운데 카드만 보였다 (2026-12-22 아이폰)
// 고른 카드나 마우스를 올린 카드의 게임 화면과 설명을 위 화면에 보여 준다
const real=$('#real'),shots=[...real.querySelectorAll('img')],go=$('#real .play1');
// TV 의 정지 그림은 한 화면 앞에서부터 받는다: 지금 것, 그다음 양옆 것. 새 그림이 다 온 뒤에 바꿔서 넘길 때 빈 화면이 없다
let seen=-1,onTv='',stillsOn=false;
const still=()=>{const c=seen,e=shots[c];if(!stillsOn||!e)return;load(e);const on=()=>{if(seen!==c)return;shots.forEach((x,i)=>x.classList.toggle('now',i===c));for(const d of[1,-1])load(shots[mod(c+d,N)])};e.complete&&e.naturalWidth?on():e.addEventListener('load',on,{once:true})};
new IntersectionObserver(([e],o)=>{if(e.isIntersecting){o.disconnect();stillsOn=true;still()}},{rootMargin:'100% 0px'}).observe(real);
function show(c){if(c===seen)return;seen=c;count.textContent=cards[c].dataset.in;still();for(const q of ['h3','p'])real.querySelector('.say '+q).textContent=cards[c].querySelector(q).textContent;go.textContent=cards[c].dataset.go;go.href=$('#real .play2').href=cards[c].dataset.href}
function place(){const c=mod(Math.round(pos),N);
 if(c!==cur){cur=c}
 show(hot>=0?hot:cur);const m=cards[seen].dataset.m;if(m!==onTv){onTv=m;showGame(m)}
 const open=touch.matches?-1:hot>=0?hot:keys&&!moved&&Math.abs(to-pos)<.3?cur:-1;let busy=false;
 cards.forEach((e,i)=>{const d=near(i,pos),a=Math.abs(d);e.classList.toggle('open',i===open);
  const g=i===hot?1:0;grow[i]+=(g-grow[i])*(calm.matches?1:.2);if(Math.abs(g-grow[i])<.004)grow[i]=g;else busy=true;
  if(a>SHOW&&!grow[i]){e.style.visibility='hidden';return}
  const s0=1/(1+K*a),s=s0+(Math.max(s0,.96)-s0)*grow[i],lim=W/2-w*s/2-14;let x=Math.sign(d)*w*1.07*Math.log(1+K*a)/K;if(grow[i]&&Math.abs(x)>lim)x+=(Math.sign(x)*lim-x)*grow[i];
  if(ringOn)load(e.firstElementChild);e.style.visibility='visible';e.style.zIndex=Math.round(100-a*10+(grow[i]>.05?200*grow[i]:0));
  e.style.transform=`translate3d(${x.toFixed(2)}px,0,0) rotateY(${(-Math.max(-4,Math.min(4,d))*6*(1-grow[i])).toFixed(2)}deg) scale(${s.toFixed(4)})`;
  e.classList.toggle('far',a>(wideRing?3.4:innerWidth<700?1.5:2.5));e.classList.toggle('dim',!(grow[i]>.5||e.dataset.c===cards[cur].dataset.c))});return busy}
function tick(){const d=to-pos;pos=calm.matches||Math.abs(d)<.0012?to:pos+d*(down?.5:.15);const busy=place();raf=pos!==to||busy||down?requestAnimationFrame(tick):0}
const kick=()=>{raf||(raf=requestAnimationFrame(tick))};
const size=()=>{w=cards[0].offsetWidth;W=ring.offsetWidth;if(wideRing)for(const[q,k]of[['#prev','left'],['#next','right']])$(q).style[k]=Math.max(20,W/2-w*3.95)+'px';place();kick()};
const heat=i=>{clearTimeout(hotT);hotT=setTimeout(()=>{if(down)return;hot=i;kick()},i<0?60:90)};
const cool=()=>{hot=want=-1;clearTimeout(hotT)};
const turn=n=>{cool();to=Math.round(to)+n;kick()};
$('#prev').onclick=()=>turn(-1);$('#next').onclick=()=>turn(1);
ring.addEventListener('keydown',e=>{const n={ArrowRight:1,ArrowLeft:-1}[e.key];if(n){keys=true;turn(n);e.preventDefault()}});
ring.addEventListener('blur',()=>{keys=false;kick()});
// 카드가 멈춰 있고 마우스를 실제로 움직였을 때만 커진다 (돌아가는 중에 옆 카드가 커져 가운데를 가리지 않게)
// 정지 그림은 바로 바뀌고 게임은 카드가 멈춘 뒤에 켜진다 (home-tv.js prepare). TV 로 하는 중에는 스친 카드로 바꾸지 않는다
let want=-1;ring.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||touch.matches||down||Math.abs(to-pos)>.05||tvPlaying())return;const c=e.target.closest('li'),i=c?cards.indexOf(c):-1;if(i!==want){want=i;keys=false;heat(i)}});
ring.addEventListener('pointerleave',()=>{want=-1;keys=false;heat(-1)});
ring.addEventListener('pointerdown',e=>{if(e.button)return;down={x:e.clientX,to:pos,v:0,t:e.timeStamp,lx:e.clientX,c:e.target.closest('li')};moved=false});
addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.x;
 if(!moved&&Math.abs(dx)>6){moved=true;keys=false;cool();ring.classList.add('drag');try{ring.setPointerCapture(e.pointerId)}catch(_){}}
 if(!moved)return;const dt=Math.max(1,e.timeStamp-down.t);down.v=.7*down.v+.3*(e.clientX-down.lx)/dt;down.t=e.timeStamp;down.lx=e.clientX;to=down.to-dx/(w*.85);kick()});
const up=e=>{if(!down)return;const d=down;down=null;ring.classList.remove('drag');
 if(moved)to=Math.round(to-Math.max(-2.4,Math.min(2.4,d.v*200/w)));
 else if(e.type==='pointerup'&&d.c){keys=true;turn(Math.round(near(cards.indexOf(d.c),Math.round(to))))}
 moved=false;kick()};
addEventListener('pointerup',up);addEventListener('pointercancel',up);let ringW=innerWidth;addEventListener('resize',()=>{if(innerWidth!==ringW||!touch.matches){ringW=innerWidth;size()}});
size();addEventListener('load',size); // 아이폰은 이 코드가 CSS 보다 먼저 돌 때가 있어, 다 받은 뒤 한 번 더 잰다
document.querySelectorAll('.hm img[data-src]').forEach(e=>{if(!e.closest('#ring,#real'))nearBy.observe(e)});
if(matchMedia('(max-width:900px)').matches)document.querySelectorAll('.h-ages').forEach(d=>{d.open=false});
initTv($('#real .tv'));

// 위 메뉴, 카메라 높이 비교
const hero=$('#hero'),root=document.documentElement;
// nav-solid: 조금이라도 내리면 (세로 화면에서는 투명한 위 메뉴 밑으로 첫 화면 글과 단추가 지나가며 겹쳤다, 2026-12-22 사이트 시험)
const nav=()=>{root.classList.toggle('past',scrollY>hero.offsetHeight-90);root.classList.toggle('nav-solid',scrollY>4)};addEventListener('scroll',nav,{passive:true});nav();
const view=$('#view'),seg=[...view.querySelectorAll('.seg button')];seg.forEach(b=>b.onclick=()=>{view.querySelectorAll('img').forEach(load);view.dataset.v=b.dataset.v;seg.forEach(o=>o.setAttribute('aria-pressed',o===b))});
// 실제 녹화와 게임 나란히 (2026-12-23 운영자: 단추 없이 움직이는 그림처럼). 가까워지면 받아 두고, 보이면 저절로 되풀이한다. 누르면 멈추고 다시 누르면 움직인다.
// 전에는 스크롤로 재생과 멈춤이 겹칠 때 나는 오류(AbortError)까지 '막혔다'로 보고 꺼 버렸다. 정말 막힌 때(저전력 모드)만 다음에 화면을 만지는 순간 다시 튼다
{const pf=$('.pf');if(pf){const vs=[...pf.querySelectorAll('video')],bt=pf.querySelector('.pf-btn');let want=!calm.matches,seen=false,t0=0;
// 정지 그림(.pf-still)은 영상의 시간이 정말 흐를 때만 걷고, 다시 틀었는데 흐르지 않으면(끊긴 인터넷, 장면을 버린 아이폰) 도로 덮는다
for(const v of vs){v.addEventListener('timeupdate',()=>{if(!v.paused&&v.currentTime>0)pf.classList.add('on')});for(const k of['error','emptied'])v.addEventListener(k,()=>{if(v===now())pf.classList.remove('on')})}
const still=v=>{const a=v.currentTime;clearTimeout(t0);t0=setTimeout(()=>{if(!v.paused&&v.currentTime===a)pf.classList.remove('on')},900)};
const now=()=>vs.find(v=>getComputedStyle(v).display!=='none'),paint=()=>{bt.textContent=want?bt.dataset.stop:bt.dataset.play;pf.classList.toggle('need',!want)};
const get=v=>{if(v&&!v.src){v.preload='auto';v.src=v.dataset.src}};
const run=()=>{const on=now();for(const v of vs)if(v!==on||!seen||!want)v.pause();if(on&&seen&&want){get(on);if(on.error)on.load();still(on);on.play().catch(e=>{if(e.name==='NotAllowedError')addEventListener('touchend',run,{once:true})})}paint()};
addEventListener('scroll',()=>{if(want)get(now())},{passive:true,once:true}); // 조금이라도 내리면 받기 시작한다 (첫 화면이 뜨는 것은 늦추지 않게)
new IntersectionObserver(([e])=>{seen=e.isIntersecting;run()},{threshold:.15}).observe(pf);pf.addEventListener('click',()=>{want=!want;run()});matchMedia('(orientation:portrait)').addEventListener('change',()=>{pf.classList.remove('on');run()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)run()});paint()}}
// 퍽 투명도: 막대를 밀면 퍽이 흐려진다. 퍽은 손가락이나 마우스로 끌어 볼 수 있다
{const box=$('#fade'),r=$('#tp-r'),ice=$('.tp-ice'),out=box.querySelector('output');const set=()=>{box.style.setProperty('--o',r.value/100);out.textContent=r.value+'%'};r.addEventListener('input',set);set();
const mv=e=>{const b=ice.getBoundingClientRect(),c=(v,m)=>Math.max(m,Math.min(1-m,v));ice.style.setProperty('--x',c((e.clientX-b.left)/b.width,.09)*100+'%');ice.style.setProperty('--y',c((e.clientY-b.top)/b.height,.17)*100+'%')};
ice.addEventListener('pointerdown',e=>{ice.setPointerCapture(e.pointerId);mv(e)});ice.addEventListener('pointermove',e=>{if(ice.hasPointerCapture(e.pointerId))mv(e)})}
