// 내 유니폼 만들기 화면 (2026-12-24): 게임 화면의 창(#panel-jersey)과 안내 페이지(/jersey/)가 같이 쓴다. 모양은 jersey.css
// 바꿀 때마다 이 기기에 바로 저장한다. 회원은 창을 닫을 때 계정에도 (main.js syncMyRoom). 이름과 번호는 통계로 보내지 않는다.
// 안내 페이지는 makerHtml() 을 빌드할 때(tools/build-site.mjs) 그 언어로 넣어 두고, 여기서는 손잡이만 단다
import { COLORS, PATTERNS, PARTS, NAME_MAX, SIZE_MAX, FIRST, cleanJersey, withStyle, loadJersey, saveJersey, markMade, mixJersey, drawJersey, jerseyPicture } from './jersey.js';
import { badNick } from './nick-guard.js';
import { track } from './analytics.js';
import { whoAmI } from './mine.js';

const COLOR_NAME = { white: '흰색', cream: '크림', yellow: '노랑', orange: '주황', red: '빨강', maroon: '자주', purple: '보라', navy: '남색', blue: '파랑', teal: '청록', green: '초록', black: '검정' };
const STYLE_NAME = { classic: '클래식', retro: '레트로', school: '올드스쿨', peak: '산봉우리', block: '블록', twin: '두 줄', chest: '가슴 띠', sash: '사선', plain: '민무늬' };
const PART_NAME = { body: '옷', trim: '줄 1', trim2: '줄 2' };

/** go: 마지막 노란 단추 (게임 창은 단추, 안내 페이지는 게임으로 가는 링크) */
export function makerHtml(go = '<button type="button" class="btn btn-primary jm-go">완성</button>') {
  // 크기 막대: 작은 글자에서 큰 글자로
  const bar = (key, label) => `<div class="jm-size"><i aria-hidden="true">A</i><input type="range" min="0" max="${SIZE_MAX}" step="1" data-size="${key}" aria-label="${label}" /><i aria-hidden="true">A</i></div>`;
  return `<div class="jm-view"><canvas class="jm-cv" role="img" aria-label="내 유니폼"></canvas><button type="button" class="jm-pill jm-mix"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4"/><circle cx="8.500" cy="8.500" r="1.500"/><circle cx="15.500" cy="8.500" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="8.500" cy="15.500" r="1.500"/><circle cx="15.500" cy="15.500" r="1.500"/></svg><span>랜덤 꾸미기</span></button><button type="button" class="jm-pill jm-flip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 0 1 14-4.500L20 9M20 13a8 8 0 0 1-14 4.500L4 15"/><path d="M20 4v5h-5M4 20v-5h5"/></svg><span>뒤집기</span></button></div>
  <div class="jm-form">
    <fieldset><legend>스타일</legend><div class="jm-pt" data-key="pattern">${PATTERNS.map((p) => `<button type="button" data-v="${p}" aria-pressed="false"><canvas width="184" height="188" aria-hidden="true"></canvas><span>${STYLE_NAME[p]}</span></button>`).join('')}</div></fieldset>
    <fieldset><legend>색</legend><div class="jm-part">${PARTS.map((k, i) => `<button type="button" data-part="${k}" aria-pressed="${!i}"><i></i><span>${PART_NAME[k]}</span></button>`).join('')}</div>
    <div class="jm-sw">${Object.keys(COLORS).map((c) => `<button type="button" data-v="${c}" aria-label="${COLOR_NAME[c]}" aria-pressed="false"></button>`).join('')}</div></fieldset>
    <div class="jm-text"><label>별명<input class="jm-name" type="text" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="characters" spellcheck="false" /></label><label>등번호<input class="jm-num" type="text" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="7" /></label>${bar('nameSize', '별명 크기')}${bar('numSize', '등번호 크기')}</div>
    <p class="jm-note" data-for="guest">실명은 적지 마세요. 가입하기 전에는 지금 쓰는 기기에만 저장돼요.</p>
    <p class="jm-note" data-for="member" hidden>실명은 적지 마세요. 내 계정에 저장돼서 다른 기기에서도 보여요.</p>
    <p class="jm-bad" role="status" hidden>다른 이름으로 해 봐요</p>
    <div class="jm-acts"><button type="button" class="btn btn-ghost jm-save">그림으로 저장</button>${go}</div>
  </div>`;
}

/** 모양(jersey.css)을 다 받은 뒤에 보여 준다 */
const styled = () => (styled.p ||= new Promise((ok) => {
  const href = new URL('../jersey.css', import.meta.url).href;
  if ([...document.styleSheets].some((s) => s.href === href)) { ok(); return; }
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = () => ok(); document.head.append(l);
}));

/** root: 만들기 칸. first: 아직 안 만들었을 때 채워 둘 이름과 번호, onDone: 완성을 눌렀을 때, from: 어디서 열었는지 (통계) */
export async function mountMaker(root, { from = 'page', first = null, onDone = null } = {}) {
  await styled();
  if (!root.querySelector('.jm-view')) root.innerHTML = makerHtml();
  const $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)];
  let d = loadJersey() || cleanJersey({ ...FIRST, ...(first?.name && !badNick(first.name) ? first : null) }), touched = false, turn = 0, side = 'front', part = 'body';
  const cv = $('.jm-cv'), name = $('.jm-name'), num = $('.jm-num');
  const shown = () => ({ ...d, name: badNick(d.name) ? '' : d.name });

  /** 단추와 막대에 지금 고른 것을 */
  function mark() {
    for (const b of $$('.jm-pt button')) b.setAttribute('aria-pressed', String(d.pattern === b.dataset.v));
    for (const b of $$('.jm-part button')) { b.setAttribute('aria-pressed', String(b.dataset.part === part)); b.style.setProperty('--c', COLORS[d[b.dataset.part]]); }
    for (const b of $$('.jm-sw button')) b.setAttribute('aria-pressed', String(d[part] === b.dataset.v));
    for (const b of $$('[data-size]')) { b.value = d[b.dataset.size]; b.style.setProperty('--p', `${(d[b.dataset.size] / SIZE_MAX) * 100}%`); }
    $('.jm-bad').hidden = !badNick(d.name); root.dataset.side = side;
  }
  async function paint() {
    const me = ++turn, k = Math.min(2, devicePixelRatio || 1);
    mark();
    if (cv.offsetWidth) { const w = Math.round(cv.offsetWidth * k), h = Math.round(cv.offsetHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
    await drawJersey(cv, shown(), { side, close: root.classList.contains('typing') && cv.offsetWidth > cv.offsetHeight * 1.7 });
    // 작은 그림은 누르면 되는 그대로: 색을 직접 고르기 전에는 스타일마다 어울리는 색, 고른 뒤에는 내 색
    for (const c of $$('.jm-pt canvas')) { if (me !== turn) return; await drawJersey(c, withStyle(d, c.parentElement.dataset.v), { wall: false, side: 'front' }); }
  }
  function change(next) {
    d = cleanJersey({ ...d, ...next });
    if (!badNick(d.name)) saveJersey(d);
    if (!touched) { touched = true; markMade(from); track('jersey_make', { from }); }
    paint().catch(() => {});
  }
  /** 앞과 뒤를 뒤집는다 */
  async function flip(to = side === 'front' ? 'back' : 'front') {
    if (to === side) return;
    side = to; root.dataset.side = side;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { await paint(); return; }
    const spin = (a, b, easing) => cv.animate([{ transform: `perspective(1100px) rotateY(${a}deg)` }, { transform: `perspective(1100px) rotateY(${b}deg)` }], { duration: 170, easing, fill: 'forwards' });
    const half = spin(0, 90, 'ease-in'); await half.finished.catch(() => {});
    await paint(); half.cancel(); spin(-90, 0, 'ease-out').finished.then((x) => x.cancel()).catch(() => {});
  }
  if (!root.dataset.on) {
    root.dataset.on = '1';
    for (const b of $$('.jm-sw button')) b.style.setProperty('--c', COLORS[b.dataset.v]);
    root.addEventListener('click', (e) => {
      const p = e.target.closest('[data-part]'), b = e.target.closest('[data-v]');
      if (p) root.jersey.pick(p.dataset.part); else if (b && b.parentElement.dataset.key === 'pattern') root.jersey.style(b.dataset.v); else if (b) root.jersey.color(b.dataset.v);
    });
    name.addEventListener('input', () => root.jersey.change({ name: name.value }));
    for (const b of $$('[data-size]')) b.addEventListener('input', () => { if (b.dataset.size === 'nameSize') root.jersey.flip('back'); root.jersey.change({ [b.dataset.size]: b.value }); });
    num.addEventListener('input', () => { num.value = num.value.replace(/\D/g, ''); root.jersey.change({ num: num.value }); });
    for (const i of [name, num]) {
      // 누르면 바로 새로 쓸 수 있게. 휴대폰에서는 자판이 올라와도 유니폼과 적는 칸이 같이 보이게 칸을 유니폼 바로 아래로 옮긴다
      i.addEventListener('focus', () => {
        i.select(); root.classList.add('typing'); if (i === name) root.jersey.flip('back'); // 별명은 등에 있다
        const box = root.closest('.modal-card') || document.scrollingElement;
        if (matchMedia('(max-width: 760px)').matches) box.scrollBy(0, i.parentElement.getBoundingClientRect().top - $('.jm-view').getBoundingClientRect().bottom - 14);
      });
      i.addEventListener('blur', () => setTimeout(() => { if (![name, num].includes(document.activeElement)) root.classList.remove('typing'); }, 300)); // 바로 되돌리면 누르던 단추가 손가락 밑에서 움직인다
    }
    $('.jm-mix').addEventListener('click', () => root.jersey.mix());
    $('.jm-flip').addEventListener('click', () => root.jersey.flip());
    $('.jm-save').addEventListener('click', () => root.jersey.save());
    $('.jm-go').addEventListener('click', () => root.jersey.done()); // 처음 모양이 마음에 들어 아무것도 안 바꿔도 내 유니폼이 된다
    new ResizeObserver(() => root.jersey.paint().catch(() => {})).observe($('.jm-view'));
  }
  root.jersey = {
    change, paint, flip,
    pick: (p) => { part = p; mark(); }, style: (p) => change(withStyle(d, p)), color: (c) => change({ [part]: c, own: true }),
    done: () => { if (!loadJersey()) { change({}); saveJersey(d, undefined, 1); } onDone?.(); }, // 처음 모양 그대로는 가장 오래된 것으로(1): 다른 기기에서 진짜로 만든 것이 계정에 있으면 그것이 걸린다
    renew: () => { const v = loadJersey(); if (touched || !v) return; d = v; name.value = d.name; num.value = d.num; paint().catch(() => {}); }, // 다른 기기에서 만든 것이 계정에서 왔다 (아직 아무것도 안 바꿨을 때만)
    mix: () => { change(mixJersey(d)); track('jersey_mix', { from }); }, save: () => savePicture(shown(), from),
  };
  name.value = d.name; num.value = d.num;
  for (const p of $$('.jm-note')) p.hidden = (p.dataset.for === 'member') !== !!whoAmI();
  track('jersey_open', { from });
  await paint();
}

/** 휴대폰은 공유 창(사진에 저장, 가족에게 보내기), 컴퓨터는 파일로 */
async function savePicture(d, from) {
  const blob = await jerseyPicture(d), file = new File([blob], 'my-hockey-jersey.png', { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); track('jersey_share', { method: 'share', from }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  track('jersey_share', { method: 'download', from });
}
