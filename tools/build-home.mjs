// 홈의 맨 위부터 마무리까지 (2026-12-16 영어 시안을 세 언어로). 글: tools/home-content.mjs, 모양: home.css, 움직임: src/home.js, src/home-flip.js
//  방에서 링크장으로 바뀌는 첫 화면 → 게임 카드와 실제 게임 화면 → 코스 → TV 보며 하기 → 카메라 높이 → 능력치 → 부모님 질문 → (챌린지, 칼럼은 build-hub.mjs) → 마무리
// 게임과 코스의 목록, 순서, 수는 src/course.js 와 site-content.mjs 에서 그대로 가져온다 (따로 적지 않는다)
import { HOME_TEXT } from './home-content.mjs';
import { HUB } from './hub-content.mjs';
import { GAMES, COURSE_GAMES } from './site-content.mjs';
import { COURSES } from '../src/course.js';
import { quickBand } from './battle-content.mjs';

const ALL = [...GAMES, ...COURSE_GAMES];
/** 카드 순서: 코스 순서대로, 자유 연습은 맨 끝. [게임 id, 코스 id] */
export const HOME_ORDER = [...COURSES.flatMap((c) => c.steps.map((s) => [s.mode, c.id])), ['free', 'free']];
export const GAME_COUNT = ALL.length, COURSE_COUNT = COURSES.length;
if (HOME_ORDER.length !== GAME_COUNT || new Set(HOME_ORDER.map(([id]) => id)).size !== GAME_COUNT) throw new Error(`홈 게임 카드 수(${HOME_ORDER.length})와 게임 수(${GAME_COUNT})가 다름`);

const IMG = '/img/home';
const wide = (n) => `src="${IMG}/${n}-1800.webp" srcset="${IMG}/${n}-1100.webp 1100w, ${IMG}/${n}-1800.webp 1800w, ${IMG}/${n}-2730.webp 2730w" sizes="(max-aspect-ratio:1/1) 120vw, max(93vw, 165svh)" width="2730" height="1536"`;
export const HOME_PRELOAD = `<link rel="preload" as="image" href="${IMG}/room-1800.webp" imagesrcset="${IMG}/room-1100.webp 1100w, ${IMG}/room-1800.webp 1800w, ${IMG}/room-2730.webp 2730w" imagesizes="(max-aspect-ratio:1/1) 130vw, max(100vw, 178svh)" />`;

// 예시 능력치 (스피드, 반응, 컨트롤, 와이드, 센스. 2026-12-19 시야를 빼서 오각형). 반지름 83.2 = 100점
const IDS = ['speed', 'react', 'control', 'wide', 'sense'];
const NOW = [104, 74, 61, 43, 78], PREV = [92, 62, 52, 30, 64], GOAL = [109, 84, 71, 53, 88];
const at = (i, v) => { const a = ((i * (360 / IDS.length) - 90) * Math.PI) / 180, r = v * 0.832; return [170 + r * Math.cos(a), 150 + r * Math.sin(a)].map((n) => n.toFixed(1)); };
const poly = (cls, vals) => `<polygon class="${cls}" points="${vals.map((v, i) => at(i, v).join(',')).join(' ')}" />`;
const six = (v) => IDS.map(() => v);
const NAME_AT = [[170, 42, 'middle'], [272, 112, 'start'], [238, 254, 'start'], [102, 254, 'end'], [63, 112, 'end']];
const GOAL_AT = [[234, 42, 'start'], [272, 129, 'start'], [238, 271, 'start'], [102, 271, 'end'], [63, 129, 'end']];

const CHALLENGE = new Set(GAMES.map((g) => g.id)); // 게임 하나로 바로 가는 주소가 있는 게임. 코스 전용 게임은 그 코스로 간다

/** TV 위의 '체험하기' (src/home-tv.js): 누르기 전에는 정지 그림과 이 단추뿐이다. 움직이는 법은 단추 이름(화면을 읽어 주는 기기)과 3, 2, 1 의 손 그림으로. .try 는 자유 연습(예전 판)만 쓴다 */
const tvTry = (lang, t, esc, play) => { const u = HUB[lang]; return `<button type="button" class="try-go" data-tv-go aria-label="${esc(t.tvTry.join('. '))}"><span class="pill"><i aria-hidden="true"></i>${esc(t.tvTry[0])}</span></button><div class="try"><canvas data-try-canvas tabindex="0" aria-label="${esc(u.demoLabel)}"></canvas><div class="try-hud" data-try-hud hidden><span data-try-time></span><span data-try-say></span><span data-try-score></span></div><button type="button" data-try-start tabindex="-1"></button><div class="try-end" data-try-end hidden><p data-try-final></p><p class="try-zero" data-try-zero hidden>${esc(t.tvZero)}</p><p class="try-ask">${esc(t.tvAsk)}</p><a class="play2 go" data-cta="demo" href="${play}">${esc(t.play)}</a><button type="button" data-try-again>${esc(u.tryAgain)}</button></div><div data-try-modes hidden></div></div>`; };

/** 무료 플레이 O, 앱 설치 X (2026-12-23 운영자: 문장보다 짧게) */
const freeLine = (t, esc) => `<p class="ox">${t.free.map(([w, m]) => `<span>${esc(w)} <b>${esc(m)}</b></span>`).join('')}</p>`;

export function homeTop(lang, { esc, pathOf }) {
  const t = HOME_TEXT[lang], play = pathOf(lang, 'play');
  const fill = (s) => s.replace('{games}', GAME_COUNT).replace('{courses}', COURSE_COUNT);
  const name = (id) => ALL.find((g) => g.id === id)[lang].name;
  const what = (id) => { const w = t.what[id]; if (!w) throw new Error(`home-content ${lang}.what.${id} 없음`); return w; };
  const art = (id, extra = '', sizes = '(max-width:600px) 84px, 140px') => `<img data-src="${IMG}/g-${id}-500.webp" data-srcset="${IMG}/g-${id}-350.webp 350w, ${IMG}/g-${id}-500.webp 500w, ${IMG}/g-${id}.webp 700w" sizes="${sizes}" alt="" width="700" height="1050"${extra}>`;
  const hex = `<svg class="ab-hex" viewBox="-24 14 443 270" aria-hidden="true">${poly('ab-ring', six(50))}${poly('ab-ring line', six(100))}${poly('ab-ring', six(125))}`
    + IDS.map((_, i) => { const [x, y] = at(i, 125); return `<line class="ab-axis" x1="170" y1="150" x2="${x}" y2="${y}" />`; }).join('')
    + poly('ab-top', six(100)) + poly('ab-goal', GOAL) + poly('ab-cur', NOW) + poly('ab-prev', PREV)
    + NOW.map((v, i) => { const [x, y] = at(i, v); return `<circle class="ab-dot" cx="${x}" cy="${y}" r="3.6" />`; }).join('')
    + IDS.map((id, i) => `<text x="${NAME_AT[i][0]}" y="${NAME_AT[i][1]}" text-anchor="${NAME_AT[i][2]}"><tspan class="ab-n">${esc(t.course[id][0])}</tspan> <tspan class="ab-v">${NOW[i]}</tspan></text>`).join('')
    + `<g class="vb">${GOAL.map((v, i) => `<text class="ab-g" x="${GOAL_AT[i][0]}" y="${GOAL_AT[i][1]}" text-anchor="${GOAL_AT[i][2]}">${esc(t.repGoal.replace('{0}', v))}</text>`).join('')}</g></svg>`;

  return `    <div class="hm">
    <section id="hero" data-see="01_hero" aria-labelledby="hero-h">
      <div id="txt">
        <div class="st"><h1 id="hero-h">${t.roomH.split('|').map((x) => (t.roomH.includes('|') ? `<span>${esc(x)}</span>` : esc(x))).join('')}</h1><p>${t.roomP.map((x) => `<span>${esc(x)}</span>`).join(' ')}</p></div>
        <div class="act"><a class="go" id="start" data-cta="hero" data-on="${esc(START_ON[lang])}" href="${play}"><i></i><span class="lb">${esc(t.play)}</span></a><a id="cue" href="#games">${esc(t.tryIt)}</a>${freeLine(t, esc)}</div>
      </div>
      <div id="art"><img id="room" ${wide('room')} alt="${esc(t.roomAlt)}" fetchpriority="high"><img id="rink" ${wide('rink')} alt=""><canvas id="gl"></canvas><div class="scrim s1"></div><div class="scrim s2"></div><button id="flip" type="button" data-go="${esc(t.ready)}" data-back="${esc(t.back)}"><i aria-hidden="true"></i><b>${esc(t.ready)}</b></button></div>
    </section>

    <section id="proof" data-see="01b_real" aria-labelledby="proof-h"><div class="in">
      <h2 id="proof-h">${esc(t.proofH)}</h2>
      <figure class="pf" role="group" aria-label="${esc(t.proofAlt)}">${['wide', 'tall'].map((k) => `<video class="pf-${k}" muted loop playsinline preload="none" tabindex="-1" aria-hidden="true" width="${k === 'wide' ? 1600 : 800}" height="${k === 'wide' ? 544 : 1104}" poster="/img/home/${lang}/pair-${k}.webp" data-src="/img/home/${lang}/pair-${k}.mp4"></video>`).join('')}<picture class="pf-still"><source media="(max-aspect-ratio:1/1) and (max-width:900px)" srcset="${IMG}/${lang}/pair-tall.webp"><img src="${IMG}/${lang}/pair-wide.webp" alt="" decoding="async"></picture><span class="pf-a">${esc(t.proofL[0])}</span><span class="pf-b">${esc(t.proofL[1])}</span><button type="button" class="pf-btn" data-play="${esc(t.proofBtn[0])}" data-stop="${esc(t.proofBtn[1])}">${esc(t.proofBtn[1])}</button></figure>
    </div></section>

    <section id="quick" data-see="01c_quick"><div class="in">${quickBand(lang, 'home', esc)}</div></section>

    <section id="tvsec">
      <div id="tvwall" data-see="02_tv">
        <figure id="stand"><img data-src="${IMG}/${lang}/tv.webp" data-srcset="${IMG}/${lang}/tv-900.webp 1100w, ${IMG}/${lang}/tv.webp 2200w" sizes="100vw" width="2200" height="1238" alt="${esc(t.tvAlt)}"></figure>
        <div class="in say1"><h2>${esc(t.tvH)}</h2></div>
        <div id="fade" role="group" aria-labelledby="fade-h"><h3 id="fade-h">${esc(t.tpH)}</h3><div class="tp-ice"><i class="tp-ring"></i><i class="tp-puck"></i></div><div class="tp-row"><input id="tp-r" aria-label="${esc(t.tpH)}" type="range" min="0" max="100" step="1" value="0"><output for="tp-r">0%</output></div></div>
      </div>
    </section>

    <section id="setup">
      <div class="in two" data-see="03_camera">
        <div><h2>${t.camH.split('|').map((x) => `<span>${esc(x)}</span>`).join('')}</h2><p>${esc(t.camP)}</p><p class="cam-safe">${esc(t.camSafe)}</p><a class="more" href="${pathOf(lang, 'howto')}">${esc(t.camMore)}</a></div>
        <div id="view" data-v="high">
          <div class="cam"><img class="high" data-src="${IMG}/view1m.webp" data-srcset="${IMG}/view1m-900.webp 900w, ${IMG}/view1m.webp 1600w" sizes="(max-aspect-ratio:1/1) 94vw, 54vw" alt="${esc(t.camHighAlt)}" width="1600" height="1000"><img class="low" data-src="${IMG}/viewfloor.webp" data-srcset="${IMG}/viewfloor-900.webp 900w, ${IMG}/viewfloor.webp 1600w" sizes="(max-aspect-ratio:1/1) 94vw, 54vw" alt="${esc(t.camLowAlt)}" width="1600" height="1000"><svg class="high" viewBox="0 0 1600 1000" aria-hidden="true"><g fill="none" stroke-width="7"><path d="M330 440H1270L1500 930H100Z" stroke="#fff" stroke-dasharray="26 18"/><circle cx="709" cy="651" r="66" stroke="#FF3B3B" stroke-width="10"/><path d="M822 596L910 632L1012 656L1004 758L926 748L832 714L798 664Z" stroke="#35E07B" stroke-width="10" stroke-linejoin="round"/></g><g fill="#fff"><circle cx="330" cy="440" r="15"/><circle cx="1270" cy="440" r="15"/><circle cx="1500" cy="930" r="15"/><circle cx="100" cy="930" r="15"/></g></svg><span class="tag">${esc(t.camTag)}</span></div>
          <div class="seg" role="group" aria-label="${esc(t.camLabel)}"><button type="button" aria-pressed="true" data-v="high">${esc(t.camSeg[0])}</button><button type="button" aria-pressed="false" data-v="low">${esc(t.camSeg[1])}</button></div>
          
        </div>
      </div>
    </section>

    <section id="games" data-see="04_games" aria-labelledby="games-h">
      <picture><source media="(max-aspect-ratio:1/1)" srcset="${IMG}/arena-tall.webp"><img id="arena" src="${IMG}/arena.webp" srcset="${IMG}/arena-1000.webp 1000w, ${IMG}/arena-1400.webp 1400w, ${IMG}/arena.webp 1672w" sizes="100vw" alt="" width="1672" height="941" loading="lazy"></picture>
      <div class="gh"><h2 id="games-h">${esc(fill(t.gamesH))}</h2></div>
      <div id="real"><div class="tv" data-pts="${esc(HUB[lang].tryPts)}" data-laps="${esc(HUB[lang].tryLaps)}">${HOME_ORDER.map(([id]) => `<img data-src="${IMG}/tv-${id}.webp" alt="" width="1040" height="650">`).join('')}${tvTry(lang, t, esc, play)}</div><div class="say"><span class="lbl">${esc(t.realAlt)}</span><h3></h3><p></p><a class="play1" data-cta="card" href="${play}">${esc(t.play)}</a></div></div>
      <div id="dock"><button id="prev" type="button" aria-label="${esc(t.prev)}"></button><button id="next" type="button" aria-label="${esc(t.next)}"></button>
      <ul id="ring" tabindex="0" aria-label="${esc(t.ring)}">
${HOME_ORDER.map(([id, c]) => `        <li data-c="${c}" data-m="${id}" data-href="${play}${c === 'free' ? '' : CHALLENGE.has(id) ? `?ch=${id}.60.normal` : `?course=${c}`}" data-go="${esc(c === 'free' || CHALLENGE.has(id) ? t.playGame.replace('{0}', name(id)) : t.playCourse.replace('{0}', t.course[c][0]))}" data-in="${esc(c === 'free' ? t.noCourse : t.inCourse.replace('{0}', t.course[c][0]))}">${art(id, ' draggable="false"', '(max-width:600px) 160px, 232px')}<div class="info"><h3>${esc(name(id))}</h3><div class="more-in"><p>${esc(what(id)[0])}</p></div></div></li>`).join('\n')}
      </ul></div>
    </section>

    <section id="plan" data-see="05_courses" aria-labelledby="plan-h">
      <div class="ch"><h2 id="plan-h">${esc(t.coursesH)}</h2></div>
      <ul id="courses">
${COURSES.map((c) => `        <li><a data-cta="course" href="${play}?course=${c.id}"><span class="th">${c.steps.map((s) => art(s.mode)).join('')}</span><b>${esc(t.course[c.id][0])}</b><span class="ln">${esc(t.course[c.id][1])}</span></a></li>`).join('\n')}
      </ul>
    </section>

    <section id="report" data-see="06_stats" aria-labelledby="report-h">
      <div class="pic"><div class="plane"><img data-src="${IMG}/top.webp" data-srcset="${IMG}/top-1100.webp 1100w, ${IMG}/top.webp 1672w" sizes="(max-aspect-ratio:1/1) 112svh, 100vw" alt="${esc(t.repAlt)}" width="1672" height="941">
        <div class="scr" aria-hidden="true">${hex}<p class="ovr"><b>72</b> ${esc(t.repAll)}</p></div></div></div>
      <div class="w"><h2 id="report-h">${esc(t.repH)}</h2>
        <fieldset><legend>${esc(t.repAsk)}</legend>
          <label><input type="radio" name="cmp" id="cmp-a" checked><span>${esc(t.repSeg[0])}</span></label><label><input type="radio" name="cmp" id="cmp-b"><span>${esc(t.repSeg[1])}</span></label></fieldset>
        <div class="say"><div class="va"><p class="key"><span><i class="me"></i>${esc(t.repKey[0])}</span><span><i class="t10"></i>${esc(t.repKey[1])}</span></p></div>
          <div class="vb"><div class="steps">${[60, 72, 81].map((v, i) => `<span class="s${i + 1}x"><b>${v}</b>${esc(t.repSteps[i])}</span>`).join('')}</div></div></div>
        <small>${esc(t.repNote)}</small></div>
    </section>

    <section id="myroom" data-see="06b_room" aria-labelledby="myroom-h">
      <h2 id="myroom-h">${esc(t.roomH)}</h2>
      <div class="mr"><img data-src="${IMG}/${lang}/room-mine.webp" data-srcset="${IMG}/${lang}/room-mine-1100.webp 1100w, ${IMG}/${lang}/room-mine.webp 1672w" sizes="(max-aspect-ratio:1/1) 220vw, 100vw" alt="${esc(t.roomAlt)}" width="1672" height="941"><a class="go" data-cta="room" href="${pathOf(lang, 'play')}#room"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 11.500L12 4l8.500 7.500M6 9.800V20h12V9.800M10 20v-5.500h4V20"/></svg>${esc(t.roomGo)}</a></div>
    </section>

    <section id="parents" data-see="07_parents" aria-labelledby="parents-h"><div class="in">
      <h2 id="parents-h">${esc(t.askH)}</h2>
      <div class="asks">${[1, 0, 2, 3].map((i) => t.ask[i]).map(([q, a, more]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}${more ? ` <a href="${pathOf(lang, 'faq')}#q5">${esc(more)}</a>` : ''}</p></details>`).join('')}</div>
      <p class="maker">${esc(t.maker[0])} <a href="${pathOf(lang, 'privacy')}#contact">${esc(t.maker[1])}</a></p>
    </div></section>
    </div>`;
}

export function homeEnd(lang, { esc, pathOf }) {
  const t = HOME_TEXT[lang];
  return `    <div class="hm">
    <section id="end" data-see="10_end" aria-labelledby="end-h"><img src="${IMG}/half.webp" alt="" width="1800" height="1013" loading="lazy"><div><h2 id="end-h">${esc(t.endH)}</h2><a class="go" data-cta="close" href="${pathOf(lang, 'play')}">${esc(UI_START[lang])}</a>${freeLine(t, esc)}</div></section>
    </div>`;
}
const START_ON = { ko: 'TV에 연결해서', en: 'on a TV', ja: 'テレビで' }; // 휴대폰 첫 화면에서만 보인다 (휴대폰은 큰 화면에 이어야 하므로)
const UI_START = { ko: '게임 시작하기', en: 'Start playing', ja: 'ゲームをはじめる' }; // docs/glossary.md: 게임을 여는 말은 하나
