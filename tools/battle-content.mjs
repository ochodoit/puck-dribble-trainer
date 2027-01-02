// 나라 대항 칸 (src/battle.js, src/battle-ui.js): 카메라 없는 미니게임 쪽에 똑같이 넣는다. 글과 국기
// {t} 나라 팀, {n} 사람 수나 순번, {m} 달, {d} 날, {s} 기록
export const BATTLE = {
  ko: {
    title: '{m}월 나라 대항', until: '{m}월 {d}일까지', people: '{n}명', more: ', 순위까지 {n}명 더', none: '첫 선수를 기다려요', mine: '내 팀',
    teams: { KR: '한국', JP: '일본', US: '미국', CA: '캐나다', XX: '그 밖의 나라' },
    idle: '한 판 하고 우리 팀에 기록을 더하세요', join: '{t} 팀에 기록 더하기', pick: '다른 나라 고르기', ask: '어느 팀으로 뛸까요?', note: '나라와 기록만 올라가요. 이름은 없어요.',
    first: '{t} 팀 {n}번째 선수예요!', better: '더 좋은 기록으로 바꿨어요!', kept: '이번 달 내 기록은 {s}예요', busy: '올리는 중', fail: '올리지 못했어요. 다시 눌러 주세요.', soft: '컴퓨터가 누른 것처럼 빨라서 더하지 않았어요',
    share: '{t} 팀으로 뛰는 중! ', rule: '나라마다 평균을 겨뤄요. 한 사람은 그달 가장 좋은 기록 하나만 세요.',
  },
  en: {
    title: 'Nations Battle: {m}', until: 'Ends {m} {d}', people: '{n} players', one: '1 player', more: ', {n} more to rank', none: 'Be the first', mine: 'My team',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    teams: { KR: 'South Korea', JP: 'Japan', US: 'USA', CA: 'Canada', XX: 'Other countries' },
    idle: 'Play a round and add your time to your team', join: 'Add my time for {t}', pick: 'Pick another country', ask: 'Which team do you play for?', note: 'We only send your country and your time. No names.',
    first: 'You are player {n} for {t}!', better: 'Updated with your better time!', kept: 'Your time this month is {s}', busy: 'Sending', fail: 'That didn’t go through. Tap to try again.', soft: 'That was faster than a human can react, so it was not added',
    share: 'Playing for {t}! ', rule: 'Teams are ranked by average time. Only your best time of the month counts.',
  },
  ja: {
    title: '{m}月の国対抗', until: '{m}月{d}日まで', people: '{n}人', more: '、あと{n}人で順位', none: '最初の選手になろう', mine: 'マイチーム',
    teams: { KR: '韓国', JP: '日本', US: 'アメリカ', CA: 'カナダ', XX: 'その他の国' },
    idle: '1回遊んで、チームに記録を加えよう', join: '{t}チームに加える', pick: 'ほかの国を選ぶ', ask: 'どのチームで出ますか？', note: '送るのは国と記録だけ。名前は送りません。',
    first: '{t}チームの{n}人目の選手です！', better: 'もっと良い記録に更新しました！', kept: '今月の記録は{s}です', busy: '送信中', fail: '送れませんでした。もう一度押してください。', soft: '人の反応より速すぎるため、加えませんでした',
    share: '{t}チームで参加中！', rule: '国ごとの平均で競います。数えるのは、1人につきその月の自己ベスト1つだけです。',
  },
};

const bar = (x, cut) => (cut ? `<path d="M${x} -2.5v2.1M${x} .4v2.1"/>` : `<path d="M${x} -2.5v5"/>`);
const tri = (deg, x, cuts) => `<g transform="rotate(${deg}) translate(${x})">${cuts.map((c, i) => bar((i - 1) * 1.25, c)).join('')}</g>`;
const LEAF = 'M-90 2030l45-863a95 95 0 0 0-111-98l-859 151 116-320a65 65 0 0 0-20-73l-941-762 212-99a65 65 0 0 0 34-79l-186-572 542 115a65 65 0 0 0 73-38l105-247 423 454a65 65 0 0 0 111-57l-204-1052 327 189a65 65 0 0 0 91-27l332-652 332 652a65 65 0 0 0 91 27l327-189-204 1052a65 65 0 0 0 111 57l423-454 105 247a65 65 0 0 0 73 38l542-115-186 572a65 65 0 0 0 34 79l212 99-941 762a65 65 0 0 0-20 73l116 320-859-151a95 95 0 0 0-111 98l45 863z';
const ART = {
  KR: `<path fill="#fff" d="M0 0h30v20H0z"/><g transform="translate(15 10)"><g transform="rotate(33.7)"><circle r="5" fill="#CD2E3A"/><path fill="#0047A0" d="M-5 0a5 5 0 0 0 10 0a2.5 2.5 0 0 0-5 0a2.5 2.5 0 0 1-5 0"/></g><g stroke="#000" stroke-width=".85" fill="none">${tri(33.7, -9.1, [0, 0, 0])}${tri(33.7, 9.1, [1, 1, 1])}${tri(-33.7, 9.1, [1, 0, 1])}${tri(-33.7, -9.1, [0, 1, 0])}</g></g>`,
  JP: '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>',
  US: `<path fill="#fff" d="M0 0h30v20H0z"/><path stroke="#B22234" stroke-width="1.54" d="${[0, 2, 4, 6, 8, 10, 12].map((i) => `M0 ${(i * 1.5385 + 0.77).toFixed(2)}h30`).join('')}"/><path fill="#3C3B6E" d="M0 0h13v10.77H0z"/><path stroke="#fff" stroke-width="1.1" stroke-linecap="round" d="${[2, 5.4, 8.8].flatMap((y) => [2, 5, 8, 11].map((x) => `M${x} ${y}h.01`)).join('')}"/>`,
  CA: `<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#D52B1E" d="M0 0h7.5v20H0zM22.5 0H30v20h-7.5z"/><path fill="#D52B1E" transform="translate(15 10) scale(.00385)" d="${LEAF}"/>`,
  XX: '<path fill="#1666C5" d="M0 0h30v20H0z"/><g fill="none" stroke="#fff" stroke-width="1.2"><circle cx="15" cy="10" r="6.6"/><ellipse cx="15" cy="10" rx="2.9" ry="6.6"/><path d="M8.4 10h13.2"/></g>',
};
export const flag = (c) => `<svg class="bt-flag" viewBox="0 0 30 20" width="30" height="20" aria-hidden="true">${ART[c]}</svg>`;

/** 미니게임으로 가는 띠: 홈, 칼럼 목록, 칼럼 끝 (모양은 pages.css .quick, 누르면 quick_click { from }) */
const QUICK = {
  ko: ['반응속도 나라 대항', '20초면 끝나요. 카메라 없이'],
  en: ['Nations Battle', 'A 20-second reaction test'],
  ja: ['反応速度の国対抗', '20秒、カメラなし'],
};
export const quickBand = (lang, from, esc) => `<a class="quick" data-quick="${from}" href="${lang === 'ko' ? '' : `/${lang}`}/reaction/"><svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#fff" stroke="#1666C5" stroke-width="4"/><path fill="#0B1B33" d="M12 21v6c0 3 5.400 5.500 12 5.500s12-2.500 12-5.500v-6z"/><ellipse cx="24" cy="21" rx="12" ry="5" fill="#40506A"/></svg><span><b>${esc(QUICK[lang][0])}</b><small>${esc(QUICK[lang][1])}</small></span><i aria-hidden="true"></i></a>`;

export function battleBox(lang, game, esc) {
  const t = BATTLE[lang];
  return `    <section class="bt" data-battle="${game}" data-ui="${esc(JSON.stringify(t))}" hidden>
      <div class="bt-head"><h2 data-bt="title"></h2><span data-bt="until"></span></div>
      <p class="bt-say" data-bt="say" role="status"></p>
      <ol class="bt-rows">${Object.keys(t.teams).map((c) => `<li data-c="${c}"><span class="bt-rank"></span>${flag(c)}<span class="bt-name">${esc(t.teams[c])}</span><span class="bt-n"></span><span class="bt-avg"></span></li>`).join('')}</ol>
      <div class="bt-join" data-bt="join" hidden>
        <button class="bt-go" type="button" data-bt="go"></button>
        <button class="bt-more" type="button" data-bt="more" aria-expanded="false">${esc(t.pick)}</button>
        <div class="bt-pick" data-bt="pick" role="group" aria-label="${esc(t.ask)}" hidden>${Object.keys(t.teams).map((c) => `<button type="button" data-team="${c}">${flag(c)}<span>${esc(t.teams[c])}</span></button>`).join('')}</div>
        <p class="bt-note">${esc(t.note)}</p>
      </div>
      <p class="bt-rule">${esc(t.rule)}</p>
    </section>`;
}
