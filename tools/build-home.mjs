// 홈의 맨 위부터 마무리까지 (2026-12-16 영어 시안을 세 언어로). 글: tools/home-content.mjs, 모양: home.css, 움직임: src/home.js, src/home-flip.js
//  방에서 링크장으로 바뀌는 첫 화면 → 게임 카드와 실제 게임 화면 → 코스 → TV 보며 하기 → 카메라 높이 → 능력치 → 부모님 질문 → (챌린지, 칼럼은 build-hub.mjs) → 마무리
// 게임과 코스의 목록, 순서, 수는 src/course.js 와 site-content.mjs 에서 그대로 가져온다 (따로 적지 않는다)
import { HOME_TEXT } from './home-content.mjs';
import { GAMES, COURSE_GAMES } from './site-content.mjs';
import { COURSES } from '../src/course.js';

const ALL = [...GAMES, ...COURSE_GAMES];
/** 카드 순서: 코스 순서대로, 자유 연습은 맨 끝. [게임 id, 코스 id] */
export const HOME_ORDER = [...COURSES.flatMap((c) => c.steps.map((s) => [s.mode, c.id])), ['free', 'free']];
export const GAME_COUNT = ALL.length, COURSE_COUNT = COURSES.length;
if (HOME_ORDER.length !== GAME_COUNT || new Set(HOME_ORDER.map(([id]) => id)).size !== GAME_COUNT) throw new Error(`홈 게임 카드 수(${HOME_ORDER.length})와 게임 수(${GAME_COUNT})가 다름`);

const IMG = '/img/home';
const wide = (n) => `src="${IMG}/${n}-1800.webp" srcset="${IMG}/${n}-1100.webp 1100w, ${IMG}/${n}-1800.webp 1800w, ${IMG}/${n}-2730.webp 2730w" sizes="(max-aspect-ratio:1/1) 130vw, max(100vw, 178svh)" width="2730" height="1536"`;
export const HOME_PRELOAD = `<link rel="preload" as="image" href="${IMG}/room-1800.webp" imagesrcset="${IMG}/room-1100.webp 1100w, ${IMG}/room-1800.webp 1800w, ${IMG}/room-2730.webp 2730w" imagesizes="(max-aspect-ratio:1/1) 130vw, max(100vw, 178svh)" />`;

// 예시 능력치 (스피드, 반응, 컨트롤, 와이드, 시야, 센스). 반지름 83.2 = 100점
const IDS = ['speed', 'react', 'control', 'wide', 'vision', 'sense'];
const NOW = [104, 74, 61, 43, 70, 78], PREV = [92, 62, 52, 30, 58, 64], GOAL = [109, 84, 71, 53, 80, 88];
const at = (i, v) => { const a = ((i * 60 - 90) * Math.PI) / 180, r = v * 0.832; return [170 + r * Math.cos(a), 150 + r * Math.sin(a)].map((n) => n.toFixed(1)); };
const poly = (cls, vals) => `<polygon class="${cls}" points="${vals.map((v, i) => at(i, v).join(',')).join(' ')}" />`;
const six = (v) => IDS.map(() => v);
const NAME_AT = [[170, 42, 'middle'], [267, 102, 'start'], [267, 206, 'start'], [170, 266, 'middle'], [73, 206, 'end'], [73, 102, 'end']];
const GOAL_AT = [[234, 42, 'start'], [267, 119, 'start'], [267, 223, 'start'], [220, 266, 'start'], [73, 223, 'end'], [73, 119, 'end']];

export function homeTop(lang, { esc, pathOf }) {
  const t = HOME_TEXT[lang], play = pathOf(lang, 'play');
  const fill = (s) => s.replace('{games}', GAME_COUNT).replace('{courses}', COURSE_COUNT);
  const name = (id) => ALL.find((g) => g.id === id)[lang].name;
  const what = (id) => { const w = t.what[id]; if (!w) throw new Error(`home-content ${lang}.what.${id} 없음`); return w; };
  const art = (id, extra = '') => `<img src="${IMG}/g-${id}.webp" alt="" width="700" height="1050" loading="lazy"${extra}>`;
  const hex = `<svg class="ab-hex" viewBox="-36 14 443 270" aria-hidden="true">${poly('ab-ring', six(50))}${poly('ab-ring line', six(100))}${poly('ab-ring', six(125))}`
    + IDS.map((_, i) => { const [x, y] = at(i, 125); return `<line class="ab-axis" x1="170" y1="150" x2="${x}" y2="${y}" />`; }).join('')
    + poly('ab-top', six(100)) + poly('ab-goal', GOAL) + poly('ab-cur', NOW) + poly('ab-prev', PREV)
    + NOW.map((v, i) => { const [x, y] = at(i, v); return `<circle class="ab-dot" cx="${x}" cy="${y}" r="3.6" />`; }).join('')
    + IDS.map((id, i) => `<text x="${NAME_AT[i][0]}" y="${NAME_AT[i][1]}" text-anchor="${NAME_AT[i][2]}"><tspan class="ab-n">${esc(t.course[id][0])}</tspan> <tspan class="ab-v">${NOW[i]}</tspan></text>`).join('')
    + `<g class="vb">${GOAL.map((v, i) => `<text class="ab-g" x="${GOAL_AT[i][0]}" y="${GOAL_AT[i][1]}" text-anchor="${GOAL_AT[i][2]}">${esc(t.repGoal.replace('{0}', v))}</text>`).join('')}</g></svg>`;

  return `    <div class="hm">
    <section id="hero" data-pg aria-labelledby="hero-h">
      <div id="txt">
        <div class="st a"><h1 id="hero-h">${esc(t.roomH)}</h1><p>${t.roomP.map(esc).join('<br />')}</p><button class="go" id="ready" type="button">${esc(t.ready)}</button></div>
        <div class="st b"><h2>${esc(t.rinkH)}</h2><p>${esc(t.rinkP)}</p><div class="row"><a class="go" id="start" data-cta="hero" href="${play}"><i></i>${esc(t.play)}</a><span class="note">${esc(t.free)}</span></div><button id="back" type="button">${esc(t.back)}</button></div>
      </div>
      <div id="art"><img id="room" ${wide('room')} alt="${esc(t.roomAlt)}" fetchpriority="high"><img id="rink" ${wide('rink')} alt=""><canvas id="gl"></canvas><div class="scrim s1"></div><div class="scrim s2"></div></div>
    </section>

    <section id="games" data-pg aria-labelledby="games-h">
      <img id="arena" src="${IMG}/arena.webp" alt="" width="1800" height="1013" loading="lazy">
      <div class="gh"><h2 id="games-h">${esc(fill(t.gamesH))}</h2><p>${esc(t.gamesP)}</p></div>
      <div id="real"><div class="tv" role="img" aria-label="${esc(t.realAlt)}">${HOME_ORDER.map(([id]) => `<img src="${IMG}/${lang}/s-${id}.webp" alt="" width="1040" height="650" loading="lazy">`).join('')}</div><div><span class="lbl">${esc(t.realAlt)}</span><h3></h3><p></p><small></small></div></div>
      <div id="dock"><button id="prev" type="button" aria-label="${esc(t.prev)}"></button><button id="next" type="button" aria-label="${esc(t.next)}"></button>
      <ul id="ring" tabindex="0" aria-label="${esc(t.ring)}">
${HOME_ORDER.map(([id, c]) => `        <li data-c="${c}" data-in="${esc(c === 'free' ? t.noCourse : t.inCourse.replace('{0}', t.course[c][0]))}">${art(id, ' draggable="false"')}<div class="info"><h3>${esc(name(id))}</h3><div class="more-in"><p>${esc(what(id)[0])}</p><small>${esc(t.builds.replace('{0}', what(id)[1]))}</small></div></div></li>`).join('\n')}
      </ul></div>
    </section>

    <section id="plan" data-pg aria-labelledby="plan-h">
      <div class="ch"><h2 id="plan-h">${esc(t.coursesH)}</h2><p>${esc(t.coursesP)}</p></div>
      <ul id="courses">
${COURSES.map((c) => `        <li><button type="button" data-c="${c.id}"><span class="th">${c.steps.map((s) => art(s.mode)).join('')}</span><b>${esc(t.course[c.id][0])}</b><span class="ln">${esc(t.course[c.id][1])}</span><span class="gs">${c.steps.map((s) => esc(name(s.mode))).join(', ')}</span></button></li>`).join('\n')}
      </ul>
    </section>

    <section id="setup">
      <div id="tvwall" data-pg>
        <figure id="stand"><img src="${IMG}/${lang}/tv.webp" srcset="${IMG}/${lang}/tv-900.webp 1100w, ${IMG}/${lang}/tv.webp 2200w" sizes="100vw" width="2200" height="1238" alt="${esc(t.tvAlt)}" loading="lazy"><figcaption>${esc(t.tvCap)}</figcaption></figure>
        <div class="in say1"><h2>${esc(t.tvH)}</h2><p>${esc(t.tvP)}</p></div>
      </div>
      <div class="in two" data-pg>
        <div><h2>${esc(t.camH)}</h2><p>${esc(t.camP)}</p><a class="more" href="${pathOf(lang, 'guide')}">${esc(t.camMore)}</a></div>
        <div id="view" data-v="high">
          <div class="cam"><img class="high" src="${IMG}/view1m.webp" alt="${esc(t.camHighAlt)}" width="1600" height="1000" loading="lazy"><img class="low" src="${IMG}/viewfloor.webp" alt="${esc(t.camLowAlt)}" width="1600" height="1000" loading="lazy"><svg class="high" viewBox="0 0 1600 1000" aria-hidden="true"><g fill="none" stroke-width="7"><path d="M330 440H1270L1500 930H100Z" stroke="#fff" stroke-dasharray="26 18"/><circle cx="709" cy="651" r="66" stroke="#FF3B3B" stroke-width="10"/><path d="M822 596L910 632L1012 656L1004 758L926 748L832 714L798 664Z" stroke="#35E07B" stroke-width="10" stroke-linejoin="round"/></g><g fill="#fff"><circle cx="330" cy="440" r="15"/><circle cx="1270" cy="440" r="15"/><circle cx="1500" cy="930" r="15"/><circle cx="100" cy="930" r="15"/></g></svg><span class="tag">${esc(t.camTag)}</span></div>
          <div class="seg" role="group" aria-label="${esc(t.camLabel)}"><button type="button" aria-pressed="true" data-v="high">${esc(t.camSeg[0])}</button><button type="button" aria-pressed="false" data-v="low">${esc(t.camSeg[1])}</button></div>
          <p class="high">${esc(t.camHigh)}</p><p class="low">${esc(t.camLow)}</p>
        </div>
      </div>
    </section>

    <section id="report" data-pg aria-labelledby="report-h">
      <div class="pic"><div class="plane"><img src="${IMG}/top.webp" alt="${esc(t.repAlt)}" width="1672" height="941" loading="lazy">
        <div class="scr" aria-hidden="true">${hex}<p class="ovr"><b>72</b> ${esc(t.repAll)}</p><p class="nx va">${esc(t.repLine)}</p></div></div></div>
      <div class="w"><h2 id="report-h">${esc(t.repH)}</h2>
        <p>${esc(t.repP)}</p>
        <fieldset><legend>${esc(t.repAsk)}</legend>
          <label><input type="radio" name="cmp" id="cmp-a" checked><span>${esc(t.repSeg[0])}</span></label><label><input type="radio" name="cmp" id="cmp-b"><span>${esc(t.repSeg[1])}</span></label></fieldset>
        <div class="say"><div class="va"><p class="key"><span><i class="me"></i>${esc(t.repKey[0])}</span><span><i class="t10"></i>${esc(t.repKey[1])}</span></p><p>${esc(t.repTop)}</p></div>
          <div class="vb"><div class="steps">${[60, 72, 81].map((v, i) => `<span class="s${i + 1}x"><b>${v}</b>${esc(t.repSteps[i])}</span>`).join('')}</div><p>${esc(t.repOwn)}</p></div></div>
        <small>${esc(t.repNote)}</small></div>
    </section>

    <section id="parents" data-pg aria-labelledby="parents-h"><div class="in">
      <h2 id="parents-h">${esc(t.askH)}</h2>
      <dl>${t.ask.map(([q, a, more]) => `<div><dt>${esc(q)}</dt><dd>${esc(a)}${more ? ` <a href="${pathOf(lang, 'faq')}#q5">${esc(more)}</a>` : ''}</dd></div>`).join('')}</dl>
    </div></section>
    </div>`;
}

export function homeEnd(lang, { esc, pathOf }) {
  const t = HOME_TEXT[lang];
  return `    <div class="hm">
    <section id="end" data-pg aria-labelledby="end-h"><img src="${IMG}/half.webp" alt="" width="1800" height="1013" loading="lazy"><div><h2 id="end-h">${esc(t.endH)}</h2><p>${esc(t.endP)}</p><a class="go" data-cta="close" href="${pathOf(lang, 'play')}">${esc(UI_START[lang])}</a></div></section>
    </div>`;
}
const UI_START = { ko: '게임 시작하기', en: 'Start playing', ja: 'ゲームをはじめる' }; // docs/glossary.md: 게임을 여는 말은 하나
