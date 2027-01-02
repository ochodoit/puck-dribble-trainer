// 하키 반응속도 테스트 페이지 (/reaction/, 2027-01-02): 카메라와 퍽 없이 휴대폰에서 20초. 화면과 놀이는 src/reaction.js, 모양은 reaction.css
// ui 는 놀이 칸의 글. {t} 기록, {d} 차이, {m} 슛이 날아간 거리. 거리 계산: ko, ja 시속 100km, en 시속 60마일 (src/reaction.js shotDistance)
// 근거: 가운데 값 273ms 와 컴퓨터가 더하는 10~50ms 는 Human Benchmark 가 밝힌 값 (2026-12-24 확인, 칼럼 reaction-speed-test-kids 와 같은 출처)
const HB = 'https://humanbenchmark.com/tests/reactiontime';
export const REACTION = {
  ko: {
    nav: '반응속도 테스트',
    title: '반응속도 테스트: 20초 하키 페이스오프 | 퍽 드리블 트레이너',
    description: '퍽이 떨어지는 순간 누르면 반응속도를 초로 알려 주는 무료 테스트예요. 20초면 끝나고, 한국, 일본, 미국, 캐나다가 겨루는 나라 대항에 기록을 더할 수 있어요.',
    h1: '하키 반응속도 테스트',
    lead: '퍽이 떨어지면 바로 누르세요. 다섯 번이면 끝나요.',
    alt: '하키 반응속도 테스트: 파란 페이스오프 원 안에 떨어진 퍽',
    ui: {
      start: '시작하기', ready: '퍽을 기다려요', go: '지금!', early: '너무 빨랐어요', earlySub: '퍽이 떨어진 뒤에 누르세요', miss: '놓쳤어요', missSub: '다시 떨어뜨릴게요',
      friend: '친구의 기록', friendSub: '이길 수 있어요?', time: '{t}초', label: '내 반응속도', tries: '다섯 번의 기록',
      shot: '시속 100km 슛이 {m}m 날아가는 동안 반응했어요', win: '친구를 이겼어요! {d}초 빨라요', lose: '친구가 {d}초 빨라요', tie: '친구와 똑같아요!',
      best: '내 최고 기록이에요!', bestWas: '내 최고 기록 {t}초',
      send: '친구에게 도전장 보내기', again: '한 번 더', save: '결과 그림 저장', copied: '도전장을 복사했어요. 친구에게 붙여 넣으세요.', failed: '이 주소를 길게 눌러 복사하세요', share: '내 하키 반응속도는 {t}초. 이길 수 있어요?', card: '이길 수 있어요?', saved: '그림을 저장했어요',
    },
    play: ['진짜 퍽으로도 해 보세요', '카메라가 퍽을 따라가요. 불이 켜진 곳으로 퍽을 옮기는 반응 타겟이 있어요.', '게임 시작하기'],
    more: '궁금한 것',
    faq: [
      ['몇 초면 빠른 건가요?', `비슷한 화면 테스트인 [Human Benchmark](${HB})가 밝힌 가운데 값은 0.273초예요. 나이와 기기가 달라서 정확한 등수는 아니에요. 같은 기기로 잰 내 기록과 비교하는 게 가장 좋아요.`],
      ['초등학생 평균은 얼마인가요?', '떨어지는 자를 잡는 방법으로 6~12세 204명을 잰 연구에서는 평균 0.23초였어요. 화면으로 재면 기기가 늦는 만큼 숫자가 커져요. 나이별 표와 자로 재는 법은 [초등학생 반응속도 글](/columns/reaction-speed-test-kids/)에 있어요.'],
      ['기기마다 기록이 왜 다른가요?', '화면이 바뀌고 손가락을 알아채는 데 걸리는 시간이 기기마다 달라요. 친구와 겨룰 때 같은 기기를 돌아가며 쓰면 가장 공평해요.'],
      ['이걸 하면 하키를 잘하게 되나요?', '이 테스트는 가볍게 겨루는 놀이예요. 퍽 다루기는 진짜 퍽으로 연습해야 늘어요.'],
      ['기록은 어디에 저장되나요?', '최고 기록은 지금 쓰는 기기에 저장돼요. 나라 대항에 기록을 더하면 고른 나라와 기록 숫자만 서버로 가고, 이름과 나이는 받지 않아요. 도전장 주소에도 숫자만 들어가요.'],
      ['나라 대항 순위는 어떻게 정하나요?', '나라마다 평균을 내서 빠른 나라가 위로 가요. 한 사람은 그달 가장 좋은 기록 하나만 세고, 3명이 모인 나라부터 순위가 나와요. 달이 바뀌면 새로 시작해요. 기기마다 조금씩 차이가 나니 재미로 겨뤄 주세요.'],
    ],
  },
  en: {
    nav: 'Reaction test',
    title: 'Reaction Time Test: The 20-Second Face-Off | Puck Dribble Trainer',
    description: 'Tap the moment the puck drops and see your reaction time in seconds. Takes 20 seconds, then add your time to the USA, Canada, Japan or South Korea team. Free, no sign-up.',
    h1: 'Hockey reaction time test',
    lead: 'Tap as soon as the puck drops. Five drops and you’re done.',
    alt: 'Hockey reaction time test: a puck dropped in a blue face-off circle',
    ui: {
      start: 'Start', ready: 'Wait for the puck', go: 'Now!', early: 'Too early', earlySub: 'Tap after the puck drops', miss: 'Missed it', missSub: 'Here comes another one',
      friend: 'Your friend’s time', friendSub: 'Can you beat it?', time: '{t} s', label: 'Your reaction time', tries: 'Your five drops',
      shot: 'A 60 mph shot travels {m} feet in that time', win: 'You beat your friend by {d} s!', lose: 'Your friend is {d} s faster', tie: 'A perfect tie!',
      best: 'Your best time yet!', bestWas: 'Your best: {t} s',
      send: 'Challenge a friend', again: 'Play again', save: 'Save picture', copied: 'Challenge copied. Paste it to a friend.', failed: 'Press and hold this link to copy it', share: 'My hockey reaction time is {t} s. Can you beat it?', card: 'Can you beat it?', saved: 'Picture saved',
    },
    play: ['Now try it with a real puck', 'Your camera follows the puck. In Reaction Targets, you move it to whichever spot lights up.', 'Start playing'],
    more: 'Good to know',
    faq: [
      ['What is a good reaction time?', `[Human Benchmark](${HB}), a similar on-screen test, lists a median of 0.273 seconds. Ages and devices differ, so don’t read it as a ranking. Your own past times on the same device are the best comparison.`],
      ['Why do I get different times on different devices?', 'Every screen takes a moment to change, and every device takes a moment to notice your finger. For a fair match, pass one device around.'],
      ['Will this make me better at hockey?', 'This test is a quick game to play with friends. Puck skills come from practice with a real puck.'],
      ['Where is my time saved?', 'Your best time is saved on this device. If you add it to the Nations Battle, we send only the country you picked and the number. We never ask for a name or an age. A challenge link carries only the number too.'],
      ['How does the Nations Battle ranking work?', 'We average the times for each country, and the fastest country goes on top. Each player counts once a month, with their best time. A country is ranked once 3 players have joined, and everything starts over each month. Devices differ a little, so take it as fun.'],
    ],
  },
  ja: {
    nav: '反応速度テスト',
    title: '反応速度テスト：20秒のフェイスオフ | パックドリブルトレーナー',
    description: 'パックが落ちた瞬間にタップすると、反応速度が秒でわかる無料テストです。約20秒で終わり、日本、韓国、アメリカ、カナダの国対抗に記録を加えられます。登録は必要ありません。',
    h1: 'ホッケー反応速度テスト',
    lead: 'パックが落ちたら、すぐにタップ。5回で終わります。',
    alt: 'ホッケー反応速度テスト：青いフェイスオフサークルに落ちたパック',
    ui: {
      start: 'はじめる', ready: 'パックを待って', go: '今だ！', early: '早すぎました', earlySub: 'パックが落ちてからタップ', miss: '見逃しました', missSub: 'もう一度落とします',
      friend: '友だちの記録', friendSub: '勝てるかな？', time: '{t}秒', label: 'あなたの反応速度', tries: '5回の記録',
      shot: '時速100kmのシュートが{m}m進む間に反応しました', win: '友だちに勝ちました！{d}秒速いです', lose: '友だちのほうが{d}秒速いです', tie: '友だちと同じ記録です！',
      best: '自己ベストです！', bestWas: '自己ベスト {t}秒',
      send: '友だちに挑戦状を送る', again: 'もう一回', save: '画像を保存', copied: '挑戦状をコピーしました。友だちに貼り付けて送ってください。', failed: 'このリンクを長押ししてコピーしてください', share: '私のホッケー反応速度は{t}秒。勝てるかな？', card: '勝てるかな？', saved: '画像を保存しました',
    },
    play: ['本物のパックでも遊べます', 'カメラがパックを追いかけます。光った場所へパックを運ぶ「リアクションターゲット」があります。', 'ゲームをはじめる'],
    more: 'よくある質問',
    faq: [
      ['何秒なら速いですか？', `同じような画面テストの[Human Benchmark](${HB})が公開している中央値は0.273秒です。年齢も端末も違うので、正確な順位ではありません。同じ端末で測った自分の記録と比べるのがいちばんです。`],
      ['端末によって記録が違うのはなぜですか？', '画面が変わるまでの時間と、指を感知するまでの時間が端末ごとに違うからです。友だちと勝負するときは、1台を順番に使うと公平です。'],
      ['ホッケーが上手になりますか？', 'このテストは気軽に勝負する遊びです。パックの扱いは、本物のパックで練習して身につきます。'],
      ['記録はどこに保存されますか？', '自己ベストは今使っている端末に保存されます。国対抗に記録を加えると、選んだ国と記録の数字だけをサーバーに送ります。名前や年齢は聞きません。挑戦状のリンクに入るのも数字だけです。'],
      ['国対抗の順位はどう決まりますか？', '国ごとに平均を出し、速い国が上になります。数えるのは1人につきその月の自己ベスト1つだけで、3人集まった国から順位がつきます。月が変わると新しく始まります。端末によって少し差が出るので、気軽に楽しんでください。'],
    ],
  },
};
