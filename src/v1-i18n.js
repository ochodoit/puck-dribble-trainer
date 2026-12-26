// 새 게임 화면(play/v1/, 13개) 글자를 영어, 일본어로 (2026-12-22 운영자 요청: 체험 화면 게임 글자도 영어, 일본어로)
// 주소의 ?hl=en|ja 를 보고, 화면에 뜨는 한국어 글자(점수판, 안내 카드, 떠오르는 글자, 결과 카드)를 바꿔 보여 준다.
// 게임 코드는 한국어 그대로 두고 화면 글자만 바꾼다: 게임이 다시 읽는 글자(안내 카드의 시간, 결과 줄)는 ko() 로 원래 한국어를 읽는다.
// 실제 게임 결과 창(src/main.js)은 결과 줄 이름('점수' 등)을 한국어로 알아보고 자기 사전(i18n-en.js, i18n-ja.js)으로 바꾼다.
// 키: 한국어 원문. 숫자는 {0}, {1} 로 바뀐 뒤 찾는다 (단위 초, 분, 점, 번, 개, 배, 시 는 숫자와 함께 {n} 하나).
// 값의 {0} 은 그 언어로 쓴 숫자와 단위, {0#} 은 숫자만. 빠진 문구는 node test/v1-i18n.mjs 가 알려 준다.

const UNIT = {
  en: { 초: (n) => (String(n).includes('.') ? `${n}s` : `${n} sec`), 분: (n) => `${n} min`, 점: (n) => (+n === 1 ? '1 pt' : `${n} pts`), 번: (n) => (+n === 1 ? '1 time' : `${n} times`), 개: (n) => `${n}`, 배: (n) => `x${n}`, 시: (n) => `${n} o'clock`, '': (n) => `${n}` },
  ja: { 초: (n) => `${n}秒`, 분: (n) => `${n}分`, 점: (n) => `${n}点`, 번: (n) => `${n}回`, 개: (n) => `${n}個`, 배: (n) => `${n}倍`, 시: (n) => `${n}時`, '': (n) => `${n}` },
};

// [한국어, English, 日本語]
const ROWS = [
  // 점수판
  ['점수', 'Score', 'スコア'],
  ['남은 시간', 'Time', '残り時間'],
  ['점', 'pts', '点'],
  ['다음 별까지', 'Next star:', '次の星まで'], // 세로 화면 아케이드 위쪽 (뒤에 '6점')
  ['연속', 'Combo', '連続'],
  ['리듬', 'Rhythm', 'リズム'],
  ['반응', 'Reaction', '反応'],
  ['바퀴', 'Laps', '周回'],
  ['모양', 'Shapes', '形'],
  ['세트', 'Sets', 'セット'],
  ['한 번에', 'Per tap', '1回で'],
  ['최고 왕복', 'Best shuttle', '最速往復'],
  ['난이도 UP', 'LEVEL UP', 'レベルアップ'],
  ['보너스', 'BONUS', 'ボーナス'],
  ['속도 UP', 'SPEED UP', 'スピードアップ'],
  ['X 퍽 UP', 'MORE RED PUCKS', '赤いパック追加'],
  ['퍽이 더 빨리 옵니다', 'Pucks are getting faster', 'パックが速くなります'],
  ['빨간 퍽이 더 많이 옵니다', 'More red pucks!', '赤いパックが増えます'],
  ['빨간 퍽이 더 빨라집니다', 'Red pucks get faster', '赤いパックが速くなります'],
  ['빨간 퍽 {0}가 둘로 갈라집니다', '{0#} red pucks split in two', '赤いパック{0#}個が2つに分かれます'],
  ['코인 {0}', 'COINS {0}', 'コイン{0}'],
  ['마지막 {0}', 'Final {0}', 'ラスト{0}'],
  // 게임 이름 (사이트 사전과 같은 말)
  ['아케이드', 'Arcade', 'アーケード'],
  ['코인 모으기', 'Coin Run', 'コイン集め'],
  ['퀵 핸즈', 'Quick Hands', 'クイックハンズ'],
  ['좁은 왕복', 'Quick Shuttle', '狭い往復'],
  ['네 가지 폭', 'Four Widths', '4つの幅'],
  ['좁게 넓게', 'Narrow to Wide', '小さく大きく'],
  ['와이드 드리블', 'Wide Dribble', 'ワイドドリブル'],
  ['반응 타겟', 'Reaction Target', 'リアクションターゲット'],
  ['신호 출발', 'Go Signal', 'シグナルスタート'],
  ['진짜 타겟', 'Pick the Target', '本物だけタッチ'],
  ['8자 드리블', 'Figure 8', '8の字ドリブル'],
  ['세로 8자', 'Vertical 8', '縦の8の字'],
  ['모양 따라가기', 'Shape Trace', '形なぞり'],
  ['아케이드 게임 화면', 'Arcade game screen', 'アーケードのゲーム画面'],
  ['코인 모으기 게임 화면', 'Coin Run game screen', 'コイン集めのゲーム画面'],
  ['퀵 핸즈 게임 화면', 'Quick Hands game screen', 'クイックハンズのゲーム画面'],
  ['좁은 왕복 게임 화면', 'Quick Shuttle game screen', '狭い往復のゲーム画面'],
  ['네 가지 폭 게임 화면', 'Four Widths game screen', '4つの幅のゲーム画面'],
  ['좁게 넓게 게임 화면', 'Narrow to Wide game screen', '小さく大きくのゲーム画面'],
  ['와이드 드리블 게임 화면', 'Wide Dribble game screen', 'ワイドドリブルのゲーム画面'],
  ['반응 타겟 게임 화면', 'Reaction Target game screen', 'リアクションターゲットのゲーム画面'],
  ['신호 출발 게임 화면', 'Go Signal game screen', 'シグナルスタートのゲーム画面'],
  ['진짜 타겟 게임 화면', 'Pick the Target game screen', '本物だけタッチのゲーム画面'],
  ['8자 드리블 게임 화면', 'Figure 8 game screen', '8の字ドリブルのゲーム画面'],
  ['세로 8자 게임 화면', 'Vertical 8 game screen', '縦の8の字のゲーム画面'],
  ['모양 따라가기 게임 화면', 'Shape Trace game screen', '形なぞりのゲーム画面'],
  // 안내 카드: 할 일 (끝의 {n} 은 판 길이)
  ['좌우로 드리블하며 코인은 줍고, 빨간 퍽은 피해요. {0}', 'Dribble side to side. Grab coins, dodge red pucks. {0}', '左右にドリブルしてコインを取り、赤いパックはよけよう。{0}'],
  ['코인을 줍고, 튕기며 도는 빨간 퍽은 피해요. {0}', 'Grab coins and dodge the bouncing red pucks. {0}', 'コインを取って、はね回る赤いパックはよけよう。{0}'],
  ['파란 박스 안에서 퍽을 좌우로 빠르게! {0}', 'Move the puck quickly from side to side inside the blue box! {0}', '青いボックスの中でパックをすばやく左右に動かそう！{0}'],
  ['진한 파란 구역을 왼쪽부터 번갈아 찍어요. {0}', 'Tap the dark blue zones back and forth, starting on the left. {0}', '濃い青のゾーンを左から交互にタッチ。{0}'],
  ['좌우 파란 구역을 번갈아 찍어요. {0}마다 넓어져요. {1}', 'Tap the blue zones back and forth. They move farther apart every {0}. {1}', '左右の青いゾーンを交互にタッチ。{0}ごとに間隔が広がるよ。{1}'],
  ['진한 파란 칸을 차례로 찍어요. 좁게 세 번, 넓게 한 번. {0}', 'Tap the dark blue boxes in order: 3 short moves, 1 wide move. {0}', '濃い青のマスを順番にタッチ。小さく3回、大きく1回。{0}'],
  ['{0} 훈련 {1}! 진한 파란 칸을 차례로 찍어요', '{1#} drills of {0}! Tap the dark blue boxes in order.', '{0}のドリルが{1#}つ！濃い青のマスを順番にタッチ。'],
  ['파란 타겟이 나타나면 바로 출발해 찍어요. {0}', 'Tap each blue target as soon as it appears. {0}', '青いターゲットが出たら、すぐにタッチ。{0}'],
  ['신호가 뜨면 빠르게 찍고 가운데로 돌아와요. {0}', 'Tap the signal as soon as it appears, then return to the center. {0}', 'シグナルが出たらすぐにタッチして、真ん中に戻ろう。{0}'],
  ['흰 점이 있는 진짜 타겟만 찍어요. {0}', 'Tap only the real targets with a white dot. {0}', '白い点がある本物のターゲットだけタッチ。{0}'],
  ['빨간 콘 두 개 사이를 {0}자로 돌며 파란 원을 지나요. {1}', 'Move the puck in a figure 8 around the two red cones and through the blue circles. {1}', '2つの赤いコーンの間を8の字に回って、青い円を通ろう。{1}'],
  ['위아래 빨간 콘 사이를 {0}자로 돌며 파란 원을 지나요. {1}', 'Move the puck in a figure 8 around the top and bottom red cones and through the blue circles. {1}', '上下の赤いコーンの間を8の字に回って、青い円を通ろう。{1}'],
  ['세모가 가리키는 쪽으로 점을 차례로 지나 모양을 그려요. {0}', 'Follow the arrows through the dots in order to draw the shape. {0}', '矢印の向きに沿って、点を順番に通って形を描こう。{0}'],
  ['퍽을 가운데 파란 원에 두면 시작', 'Put the puck in the center blue circle to start', 'パックを\u200b真ん中の青い円に\u200b置くとスタート'],
  ['퍽을 아래쪽 파란 원에 두면 시작', 'Put the puck in the lower blue circle to start', 'パックを\u200b下の青い円に\u200b置くとスタート'],
  ['손가락을 파란 원에 대면 시작', 'Put your finger on the blue circle to start', '指を青い円に\u200bあてるとスタート'],
  ['마우스를 파란 원에 두면 시작', 'Move your mouse to the blue circle to start', 'マウスを\u200b青い円に\u200b置くとスタート'],
  // 안내 카드: 점수 설명
  ['코인 줍기', 'Grab a coin', 'コインを取る'],
  ['빨간 퍽에 닿으면', 'Touch a red puck', '赤いパックに当たると'],
  ['좌우로 한 번 칠 때마다', 'Each side-to-side touch', '左右に1回タッチするたび'],
  ['이어서 주우면 더 커져요', 'Collect coins in a row for more points', '連続で取ると得点アップ'],
  ['마지막 {0} 코인', 'Coins in the last {0}', 'ラスト{0}のコイン'],
  ['방향 바꿀 때마다', 'Each change of direction', '向きを変えるたびに'],
  ['빠르게 치면 불꽃', 'Go fast to activate ON FIRE', '速く動かすとファイヤー'],
  ['{0}마다 박스가 옮겨 가요', 'The box moves every {0}', '{0}ごとにボックスが移動'],
  ['구역 안쪽 선 넘기', 'Cross the inner line of a zone', 'ゾーンの内側の線を越える'],
  ['빠르게 오가면 불꽃', 'Move back and forth fast for ON FIRE', '速く往復するとファイヤー'],
  ['구역 찍기', 'Tap a zone', 'ゾーンをタッチ'],
  ['칸 찍기', 'Tap a box', 'マスをタッチ'],
  ['빠르게 이어 가면 불꽃', 'Keep up the speed for ON FIRE', '速く続けるとファイヤー'],
  ['훈련 사이엔 가운데 원에 잠깐', 'Rest in the center circle between drills', 'ドリルの間は真ん中の円でひと休み'],
  ['빨리 출발할수록 큰 점수', 'React faster for more points', '反応が速いほど高得点'],
  ['찍으면 바로 다음 타겟', 'Tap to reveal the next target', 'タッチするとすぐ次のターゲット'],
  ['돌아와야 다음 신호', 'Return to the center for the next signal', '真ん中に戻ると次のシグナル'],
  ['신호 전에 나가면 다시 기다려요', "Move too soon and you'll have to wait again", 'シグナルの前に動くと待ち時間リセット'],
  ['진짜, 빨리 출발할수록 크게', 'Real target: react faster for more points', '本物：反応が速いほど高得点'],
  ['가짜에 닿으면', 'Touch a fake', 'ニセモノに当たると'],
  ['파란 원 지나기', 'Go through a blue circle', '青い円を通る'],
  ['한 바퀴 돌 때마다', 'Each full lap', '1周するたびに'],
  ['콘에 닿으면', 'Touch a cone', 'コーンに当たると'],
  ['{0}바퀴마다 반대로 돌아요', 'Switch direction every {0#} laps', '{0#}周ごとに逆回り'],
  ['점 지나기', 'Go through a dot', '点を通る'],
  ['모양 완성할 때마다', 'Each finished shape', '形を完成するたびに'],
  ['{0} 그리면 다음 모양, 반대 방향', 'After {0#} repeats, switch shapes and reverse direction', '{0#}回描いたら次の形へ、向きも逆に'],
  // 판 위에 떠오르는 글자, 알림
  ['시작', 'GO!', 'スタート'],
  ['불꽃!', 'ON FIRE!', 'ファイヤー！'],
  ['놓침', 'Miss', 'ミス'],
  ['{0}연속', '{0} in a row', '{0}連続'],
  ['연속 {0}', '{0} in a row', '{0}連続'],
  ['{0}세트', 'Set {0}', '{0}セット'],
  ['{0} 방향으로', 'Go toward {0}', '{0}の方向へ'],
  ['칸 높이 안에서!', "Stay within the boxes' height!", 'マスの高さに合わせて！'],
  ['구역 높이 안에서!', "Stay within the zones' height!", 'ゾーンの高さに合わせて！'],
  ['박스 안으로!', 'Into the box!', 'ボックスの中へ！'],
  // 모양, 훈련 이름
  ['삼각형', 'Triangle', '三角形'],
  ['V자', 'V shape', 'V字'],
  ['L자', 'L shape', 'L字'],
  ['반대 L자', 'Reverse L', '逆L字'],
  ['네모', 'Square', '四角'],
  ['좌우 끝', 'Both ends', '左右の端'],
  ['양 끝 짧은 터치', 'Short taps at both ends', '両端で小さくタッチ'],
  ['양 끝과 가운데', 'Ends and middle', '両端と真ん中'],
  // 결과 카드 (홈 체험 상자)
  ['{0} 끝', "Time's up! ({0})", '{0}終了'],
  ['한 번 더', 'Play again', 'もう一回'],
  ['목록으로', 'Back to list', '一覧へ'],
  ['첫 기록', 'First record!', '初めての記録！'],
  ['내 최고와 같아요', 'Personal best tied!', '自己ベストタイ！'],
  ['내 최고 기록 경신 +{0}', 'New best! +{0}', '自己ベスト更新 +{0}'],
  ['내 최고 {0}까지 {1}', '{1} to match your best ({0#})', '自己ベスト{0}まであと{1}'],
  ['별 {0} 달성!', '{0#} stars!', '★{0#}つ達成！'],
  ['별 {0}까지 {1} 더!', '{1} more for {0#} stars!', '★{0#}つまであと{1}！'],
  ['코인', 'Coins', 'コイン'],
  ['좌우 터치', 'Side-to-side taps', '左右タッチ'],
  ['부딪힘', 'Collisions', '衝突'],
  ['최고 연속', 'Best combo', '最大コンボ'],
  ['찍은 타겟', 'Targets hit', 'ターゲット命中数'],
  ['빠른 반응 연속', 'Fast streak', '高速反応コンボ'],
  ['평균 반응', 'Avg reaction', '平均反応時間'],
  ['가장 빠른 반응', 'Fastest reaction', '最速反応'],
  ['{0} 안', 'Under {0}', '{0}以内'],
  ['가짜 터치', 'Fake taps', 'ニセモノタッチ'],
  ['한 번 최고', 'Best single score', '1回の最高得点'],
  ['평균 이동', 'Avg move time', '平均移動時間'],
  ['찍은 신호', 'Signals hit', 'タッチ成功数'],
  ['성급한 출발', 'Early starts', 'フライング'],
  ['지난 게이트', 'Gates passed', '通過ゲート数'],
  ['완주 바퀴', 'Laps', '周回数'],
  ['가장 빠른 바퀴', 'Fastest lap', '最速ラップ'],
  ['평균 바퀴', 'Avg lap', '平均ラップ'],
  ['콘 충돌', 'Cone hits', 'コーン接触'],
  ['바퀴 보너스', 'Lap bonus', '周回ボーナス'],
  ['지난 점', 'Dots passed', '通過した点'],
  ['완성한 모양', 'Shapes', '完成した形'],
  ['가장 빠른 모양', 'Fastest shape', '最短クリア時間'],
  ['평균 모양', 'Avg shape time', '平均クリア時間'],
  ['점 하나 평균', 'Avg per dot', '1点あたりの平均時間'],
  ['모양 보너스', 'Shape bonus', '形ボーナス'],
  ['찍기', 'Taps', 'タッチ'],
  ['터치', 'Touches', 'タッチ'],
  ['찍은 칸', 'Boxes', 'タッチしたマス'],
  ['초당', 'Per sec', '1秒あたり'],
  ['왼쪽', 'Left', '左'],
  ['오른쪽', 'Right', '右'],
  ['좁게', 'Narrow', '小さく'],
  ['넓게', 'Wide', '大きく'],
  ['폭 {0}', 'Width {0}', '幅{0}'],
  ['훈련 {0}', 'Drill {0}', 'ドリル{0}'],
  ['체험하기', 'Try it', '体験する'], // 체험 단추는 run.js 가 hl 로 바로 고르지만 같은 말로 맞춰 둔다
  ['마우스나 손가락으로 움직여요.', 'Move it with your mouse or finger.', 'マウスや指で動かします。'],
  ['소리 켜기', 'Sound on', 'サウンドオン'],
  ['소리 끄기', 'Sound off', 'サウンドオフ'],
];

const HANGUL = /[\uAC00-\uD7A3]/;
const NUM = /(\d+(?:\.\d+)?)(초|분|점|번|개|배|시)?/g;
export const V1_ROWS = ROWS;
const DICT = { en: new Map(ROWS.map((r) => [r[0], r[1]])), ja: new Map(ROWS.map((r) => [r[0], r[2]])) };

/** 한국어 한 줄 -> 그 언어. 사전에 없으면 null */
export function trV1(s, hl) {
  const d = DICT[hl];
  if (!d) return null;
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], body = s.trim();
  if (d.has(body)) return lead + d.get(body) + tail;
  const toks = [];
  const key = body.replace(NUM, (_, n, u = '') => `{${toks.push([n, u]) - 1}}`);
  let out = key === '{0}' && toks.length === 1 ? '{0}' : d.get(key);
  if (out == null) return null;
  out = out.replace(/\{(\d)(#?)\}/g, (_, i, raw) => { const t = toks[+i]; return !t ? '' : raw ? t[0] : UNIT[hl][t[1]](t[0]); });
  return lead + out + tail;
}

/** 화면 글자 바꾸기를 켠다. 바꾼 글자 마디의 원래 한국어는 ko(마디나 요소) 로 읽는다 */
export function startV1I18n(hl) {
  const orig = new WeakMap();
  const ko = (n) => (!n ? '' : n.nodeType === 3 ? (orig.get(n) ?? n.data) : [...n.childNodes].map(ko).join(''));
  window.__ko = ko;
  if (hl !== 'en' && hl !== 'ja') return;
  document.documentElement.lang = hl;
  const miss = new Set();
  const text = (n) => {
    const s = n.data;
    if (!HANGUL.test(s)) return;
    const t = trV1(s, hl);
    if (t == null) { if (!miss.has(s)) { miss.add(s); console.warn('[v1-i18n] 번역 없음:', s); } return; }
    orig.set(n, s); n.data = t;
  };
  const attr = (el) => { for (const a of ['aria-label', 'title']) { const v = el.getAttribute?.(a); if (v && HANGUL.test(v)) { const t = trV1(v, hl); if (t != null) el.setAttribute(a, t); } } };
  const walk = (root) => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    attr(root);
    for (const c of root.childNodes) walk(c);
  };
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attr(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title'] });
}
