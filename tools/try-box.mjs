// 카메라 없이 체험하기 상자 (게임 소개 페이지 /games/, 2026-12-16 에 홈에서 옮김). 진짜 게임 코드(src/game.js, render.js)를 마우스나 손가락으로 (src/hub-demo.js).
// 아래 단추로 게임을 고른다. 화면 아래 줄 = 고른 게임의 1위 기록과 '1위 탈환하러 가기' (자유 연습은 기록이 없다). 글은 hub-content.mjs 의 try*, 모양은 try.css
import { HUB } from './hub-content.mjs';

export function tryBox(lang, { esc, GAMES, play }) {
  const u = HUB[lang], t = u.tryTop;
  for (const k of ['rank', 'go', 'first', 'none', 'loading', 'next']) if (!t?.[k]) throw new Error(`hub-content ${lang}.tryTop.${k} 없음`);
  if (!t.rank.includes('{0}') || !t.levels?.easy || !t.levels?.hard) throw new Error(`hub-content ${lang}.tryTop.rank 에 {0} 없음, 또는 levels 없음`);
  // plain: 처음 온 사람에게 1위 도전 대신 '진짜 퍽으로 하기' 와 준비물(need)을 보인다. 링크도 도전이 아니라 보통 난이도 (영어, 2026-12-22 회의)
  const goText = t.plain || t.go;
  const demoWhat = (id) => { const w = u.demoWhat[id]; if (!w) throw new Error(`hub-content ${lang}.demoWhat.${id} 없음`); return w; };
  return `<figure class="h-try" id="try" data-try data-play="${play}" data-pts="${esc(u.tryPts)}" data-laps="${esc(u.tryLaps)}">
    <div class="h-screen">
      <div class="h-stage">
        <canvas data-try-canvas width="640" height="440" tabindex="0" aria-label="${esc(u.demoLabel)}"></canvas>
        <div class="h-try-hud" data-try-hud hidden><span data-try-time></span><span data-try-say></span><span data-try-score></span></div>
        <button type="button" class="h-try-start" data-try-start><span class="m">${esc(u.tryStart[0])}</span><span class="t">${esc(u.tryStart[1])}</span></button>
        <div class="h-try-end" data-try-end hidden>
          <p class="h-try-done">${esc(u.tryDone)}</p>
          <p class="h-try-final" data-try-final></p>
          <p class="h-try-zero" data-try-zero hidden><span class="m">${esc(u.tryZero[0])}</span><span class="t">${esc(u.tryZero[1])}</span></p>
          <p class="h-try-vs" data-try-vs hidden></p>
          <p class="h-try-acts"><button type="button" class="h-btn h-try-next" data-try-next>${esc(t.next)}</button><button type="button" class="h-link" data-try-again>${esc(u.tryAgain)}</button></p>
        </div>
      </div>
      <div class="h-try-top" data-try-top data-state="loading" data-anon="${esc(u.topAnon)}" data-rank="${esc(t.rank)}" ${t.plain ? 'data-plain ' : ''}data-go="${esc(goText)}" data-first="${esc(t.plain || t.first)}" data-none="${esc(t.none)}" data-loading="${esc(t.loading)}" data-real="${esc(t.plain || u.tryReal)}" data-note="${esc(u.tryNote)}" data-next="${esc(t.next)}" data-levels="${esc(JSON.stringify(t.levels))}">
        <p class="h-try-rec" aria-live="polite"><span class="h-try-rank" data-top-rank>${esc(t.rank.replace('{0}', GAMES[0][lang].name))}</span><span class="h-try-lv" data-top-lv hidden></span><span class="h-try-who"><b data-top-score></b><small data-top-unit hidden>${esc(u.tryPts)}</small><span data-top-name>${esc(t.loading)}</span></span></p>
        <a class="h-btn h-try-go" data-try-go data-cta="trytop" href="${play}?ch=${GAMES[0].id}.60.normal"><span data-go-text>${esc(goText)}</span> →</a>${t.need ? `
        <p class="h-try-need">${esc(t.need)}</p>` : ''}
      </div>
    </div>
    <div class="h-try-modes" role="group" aria-label="${esc(u.tryModes)}">${GAMES.map((g, i) => `<button type="button" data-mode="${g.id}" data-name="${esc(g[lang].name)}" data-what="${esc(demoWhat(g.id))}" aria-pressed="${i ? 'false' : 'true'}">${esc(g[lang].name)}</button>`).join('')}</div>
    <figcaption class="h-try-what"><b data-try-what>${esc(demoWhat(GAMES[0].id))}</b><small>${esc(u.tryNote)}</small></figcaption>
  </figure>`;
}
