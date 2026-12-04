// 하키 허브(첫 화면 /, /en/, /ja/) · 칼럼 목록 · 소식 받기(이메일 동의) · 지역 광고 자리의 글자 (언어별).
// tools/build-site.mjs 가 이 내용으로 정적 HTML 을 만들고, src/hub.js 는 폼·광고·캘린더만 움직인다 (화면 글자는 여기서).
// 글 안의 표시: **굵게**, [글자](주소)
//
// 이메일 동의 문구(NEWS.consent)는 나라별 법을 따른다 — 고칠 때는 consentVer 도 바꾼다 (동의 기록에 남는 판 번호):
//  KR 개인정보 보호법 제15·22조(수집 항목·목적·보유 기간·거부권 고지, 만 14세 미만은 법정대리인 동의),
//     정보통신망법 제50조(광고성 정보 사전 수신 동의, 수신 거부 방법, 2년마다 수신 동의 확인)
//  JP 個人情報保護法(利用目的の通知), 特定電子メール法(オプトイン・同意の記録・配信停止)
//  US CAN-SPAM(배신 정지·발신자 표시), COPPA(13세 미만 아이의 개인정보를 받지 않음 → 13세 이상만, 아이는 보호자 이메일로)
//  CA CASL(명시적 동의·발신자 표시·연락처·수신 거부)
// 러시아는 대상에서 뺀다 (2026-12-05 결정: 개인정보 현지 저장 의무법 152-FZ)

export const CONSENT_VER = '2026-12-05';
/** 소식 받기에서 고를 수 있는 나라 (그 밖 = OTHER: 가장 엄격한 문구) */
export const NEWS_COUNTRIES = ['KR', 'JP', 'US', 'CA', 'OTHER'];

/**
 * 하키 허브 첫 화면 (2026-12-05 다시 디자인). 이야기 순서: ① 첫 문장 + 사용 장면(바닥의 퍽 = 화면의 점) ② 준비 세 걸음
 * ③ 7가지 게임 ④ 이번 주 챌린지 ⑤ 읽을거리(칼럼) ⑥ 처음 분위기로 마무리 (레코딩 곧 공개 · 소식 받기).
 * 첫 화면에는 한 가지 행동(무료로 시작하기)만. 지역 소식(광고)은 광고가 있을 때만 ⑤ 다음에 나타난다.
 * h1: [앞 줄, 강조 단어, 뒤] — 강조 단어는 빨간 필기체
 */
export const HUB = {
  ko: {
    nav: '하키 홈',
    title: '아이스하키 집 훈련 칼럼과 무료 스틱핸들링 게임 | 퍽 트레이너',
    description: '집에서 하는 아이스하키 훈련법, 스틱핸들링 연습, 유소년 하키 정보를 칼럼으로 정리하고, 카메라로 퍽을 읽는 무료 게임으로 바로 연습합니다.',
    eyebrow: '아이스하키 스틱핸들링 · 집에서',
    h1: ['거실이', '링크', '가 된다.'],
    lead: '휴대폰 카메라가 진짜 퍽을 따라가는 무료 하키 게임. 설치도, 특별한 장비도 필요 없어요.',
    cta: '무료로 시작하기',
    ctaHow: '어떻게 하나요?',
    demoLabel: '7가지 게임 미리 해 보기: 마우스나 손가락으로 퍽을 움직여요',
    // 첫 화면의 미리 해 보기 (src/hub-demo.js): [마우스일 때, 터치일 때] 시작 단추 · 게임 고르기 · 끝난 화면
    tryStart: ['마우스로 해 보기', '손가락으로 해 보기'],
    tryModes: '게임 고르기',
    tryNote: '여기서는 마우스나 손가락이 퍽이에요. 진짜 게임에서는 카메라가 바닥의 퍽을 따라가요.',
    tryDone: '미리 해 보기 끝!',
    tryPts: '점',
    tryLaps: '바퀴',
    tryAgain: '다시 하기',
    tryReal: '카메라로 진짜 하기',
    howTitle: '준비는 세 걸음',
    steps: [
      ['camera', '세워요', '휴대폰이나 노트북을 1~1.5m 높이에, 바닥이 보이게.'],
      ['circle', '3초', '퍽을 화면 가운데 원에 3초. 공이나 병뚜껑도 돼요.'],
      ['play', '시작', '7가지 게임 중 하나를 골라요. 기록은 카드로 자랑하고요.'],
    ],
    gamesTitle: '7가지 게임, 6가지 능력',
    gamesText: '게임마다 키워 주는 능력이 달라요. 한 판 할 때마다 같은 나이대 1등을 100으로 능력치가 쌓이고, 내 기록에서 같은 나이대 상위 10%와 나란히 비교해 볼 수 있어요.',
    // 능력치 육각형 (src/ability.js 의 ABILITIES 순서: 스피드·반응·컨트롤·와이드·시야·센스). 그림의 내 능력치는 예시
    hexNames: { speed: '스피드', react: '반응', control: '컨트롤', wide: '와이드', vision: '시야', sense: '센스' },
    hexLabel: '능력치 육각형 예시: 게임 6개가 능력 6개를 키운다',
    hexMe: '나 (예시)',
    hexTop: '같은 나이대 상위 10%',
    hexFree: '번호를 놓아 나만의 코스로 연습해요. 능력치와는 따로예요.',
    hexTry: '게임을 누르면 위 화면에서 바로 해 볼 수 있어요.',
    hexMine: '내 능력치는 무료로 가입하면 게임 화면의 내 기록에서 볼 수 있어요.',
    gamesMore: '게임 모두 보기',
    weekTitle: '이번 주 챌린지',
    weekText: '1분 동안 최고 기록에 도전하세요. 매주 월요일에 게임이 바뀌어요.',
    weekCta: '도전하기',
    // 이번 주 게임의 나이대별 1위 (src/week-top.js, 실시간). 공개 랭킹의 별명·등번호·팀·점수만
    topTitle: '나이대별 1위',
    topLive: '실시간',
    topNote: '누가 1위를 깨면 바로 바뀌어요.',
    topEmpty: '아직 없어요 · 첫 1위가 되어 보세요',
    topAges: { U8: '7세 이하', U10: '8~9세', U12: '10~11세', U14: '12~13세', U16: '14~15세' },
    readsTitle: '읽을거리',
    readsText: '집에서 하는 연습, 스틱 고르기, 지상훈련. 한국 선수와 부모를 위해 직접 조사해 썼어요.',
    readsMore: '칼럼 모두 보기',
    closeTitle: ['오늘 ', '15분', '이면 충분해요.'],
    closeText: '퍽 하나와 카메라 하나. 다음 연습 땐 손이 조금 더 빨라져 있을 거예요.',
    recording: ['하키플레이 레코딩', '곧 공개', '경기·연습 영상을 기록하고 다시 보는 서비스를 준비하고 있어요.', '공개되면 알림 받기'],
    news: ['소식 받기', '이번 주 챌린지와 새 칼럼을 이메일로'],
    follow: '인스타그램',
    guideLink: '사용 가이드',
    localTitle: '내 주변 하키 소식',
    localText: '링크장 특강·오픈클래스·대회 소식을 지역에 맞춰 보여 드려요. 위치는 이 기기 안에서만 쓰고 저장하거나 보내지 않습니다.',
    localNear: '내 주변 소식 보기',
    localPick: '지역 고르기',
    localNone: '지금 이 지역에 올라온 소식이 없어요.',
    localAd: '광고',
    localAskTitle: '링크장·아카데미 소식을 알리고 싶다면',
    localAskText: '특강·오픈클래스·캠프를 원하는 지역(나라·도시·반경)의 방문자에게만 보여 드립니다. 공식 인스타그램 DM으로 문의해 주세요.',
    localAskCta: '광고 문의 (인스타 DM)',
  },
  en: {
    nav: 'Hockey home',
    title: 'Off-Ice Hockey Training at Home: Guides & Free Stick Handling Game',
    description: 'Practical guides for off-ice hockey training at home, stick handling drills and youth hockey, plus a free browser game that tracks your real puck with a camera.',
    eyebrow: 'Hockey stick handling · at home',
    h1: ['Your floor', 'is the rink', '.'],
    lead: 'A free hockey game where your phone camera follows a real puck. Nothing to install, no special gear.',
    cta: 'Start free',
    ctaHow: 'How does it work?',
    demoLabel: 'Try all 7 games: move the puck with your mouse or finger',
    tryStart: ['Try it with your mouse', 'Try it with your finger'],
    tryModes: 'Pick a game',
    tryNote: 'Here your mouse or finger is the puck. In the real game, your camera follows a real puck on the floor.',
    tryDone: 'Preview over!',
    tryPts: 'pts',
    tryLaps: 'laps',
    tryAgain: 'Play again',
    tryReal: 'Play for real with your camera',
    howTitle: 'Three steps to play',
    steps: [
      ['camera', 'Set it up', 'Phone or laptop 3–5 ft high, looking down at the floor.'],
      ['circle', '3 seconds', 'Hold the puck in the center circle for 3 seconds. A ball or bottle cap works too.'],
      ['play', 'Play', 'Pick one of 7 games, then brag about your score with a card.'],
    ],
    gamesTitle: '7 games, 6 skills',
    gamesText: 'Each game builds a different skill. Every round scores you against the best player your age (= 100), and My record lines you up next to the top 10% of your age group.',
    hexNames: { speed: 'Speed', react: 'Reaction', control: 'Control', wide: 'Wide', vision: 'Vision', sense: 'Sense' },
    hexLabel: 'Example skill hexagon: 6 games build 6 skills',
    hexMe: 'You (example)',
    hexTop: 'Top 10% of your age group',
    hexFree: 'Place numbered points and practice your own course. Not part of the stats.',
    hexTry: 'Tap a game to try it in the screen above.',
    hexMine: 'Sign up free to see your own stats in My record on the game screen.',
    gamesMore: 'See all games',
    weekTitle: 'This week’s challenge',
    weekText: 'One minute, your best score. A new game every Monday.',
    weekCta: 'Take the challenge',
    topTitle: 'No. 1 in each age group',
    topLive: 'Live',
    topNote: 'Changes the moment someone takes the top spot.',
    topEmpty: 'Nobody yet · be the first No. 1',
    topAges: { U8: '7 & under', U10: 'Ages 8–9', U12: 'Ages 10–11', U14: 'Ages 12–13', U16: 'Ages 14–15' },
    readsTitle: 'Read',
    readsText: 'Drills at home, stick sizing, off-ice training. Researched for players and parents in the USA and Canada.',
    readsMore: 'All guides',
    closeTitle: ['Fifteen', 'minutes', ' is enough.'],
    closeText: 'One puck, one camera. Your hands will be a little quicker next time.',
    recording: ['Hockey play recording', 'Coming soon', 'Record your games and practices and watch them back.', 'Tell me when it’s ready'],
    news: ['Get updates', 'Weekly challenges and new guides by email'],
    follow: 'Instagram',
    guideLink: 'Setup guide',
    localTitle: 'Hockey near you',
    localText: 'Rink clinics, open classes and tournaments shown for your area. Your location is used only on this device and is never saved or sent.',
    localNear: 'Show what’s near me',
    localPick: 'Choose an area',
    localNone: 'Nothing posted for this area yet.',
    localAd: 'Ad',
    localAskTitle: 'Run a rink, clinic or camp?',
    localAskText: 'Show your clinic, open class or camp only to visitors in the country, city and radius you choose. Message us on Instagram.',
    localAskCta: 'Advertise (Instagram DM)',
  },
  ja: {
    nav: 'ホッケーホーム',
    title: 'アイスホッケー自宅練習コラムと無料ハンドリングゲーム | パックトレーナー',
    description: '自宅でできるアイスホッケーの陸上練習、スティックハンドリングのコツ、子どものホッケーの始め方をコラムで紹介。カメラでパックを追いかける無料ゲームですぐ練習できます。',
    eyebrow: 'アイスホッケー · 自宅でハンドリング練習',
    h1: ['リビングが、', 'リンク', 'になる。'],
    lead: 'スマホのカメラが本物のパックを追いかける、無料のホッケーゲーム。インストールも特別な道具もいりません。',
    cta: '無料ではじめる',
    ctaHow: 'どうやって遊ぶの？',
    demoLabel: '7つのゲームをお試し：マウスや指でパックを動かせます',
    tryStart: ['マウスで遊んでみる', '指で遊んでみる'],
    tryModes: 'ゲームを選ぶ',
    tryNote: 'ここではマウスや指がパックの代わり。本番ではカメラが床の本物のパックを追いかけます。',
    tryDone: 'お試し終了！',
    tryPts: '点',
    tryLaps: '周',
    tryAgain: 'もう一回',
    tryReal: 'カメラで本番に挑戦',
    howTitle: '準備は3ステップ',
    steps: [
      ['camera', '置く', 'スマホやノートパソコンを1〜1.5mの高さに、床が映るように。'],
      ['circle', '3秒', 'パックを画面中央の円に3秒。ボールやペットボトルのキャップでもOK。'],
      ['play', 'スタート', '7つのゲームから選んで、記録はカードで自慢しよう。'],
    ],
    gamesTitle: '7つのゲーム、6つの能力',
    gamesText: 'ゲームごとに伸ばせる能力が違います。1回プレイするたびに同じ年代の1位を100として能力値がたまり、「自分の記録」で同じ年代の上位10%と並べて比べられます。',
    hexNames: { speed: 'スピード', react: '反応', control: 'コントロール', wide: 'ワイド', vision: '視野', sense: 'センス' },
    hexLabel: '能力値の六角形の例：6つのゲームが6つの能力を伸ばす',
    hexMe: '自分（例）',
    hexTop: '同じ年代の上位10%',
    hexFree: '番号を置いて自分だけのコースで練習。能力値とは別です。',
    hexTry: 'ゲームを押すと、上の画面ですぐ試せます。',
    hexMine: '自分の能力値は、無料登録するとゲーム画面の「自分の記録」で見られます。',
    gamesMore: 'ゲーム一覧',
    weekTitle: '今週のチャレンジ',
    weekText: '1分間で自己ベストに挑戦。毎週月曜日にゲームが変わります。',
    weekCta: 'チャレンジする',
    topTitle: '年代別1位',
    topLive: 'ライブ',
    topNote: '誰かが1位を塗り替えると、すぐに変わります。',
    topEmpty: 'まだいません・最初の1位になろう',
    topAges: { U8: '7歳以下', U10: '8〜9歳', U12: '10〜11歳', U14: '12〜13歳', U16: '14〜15歳' },
    readsTitle: '読みもの',
    readsText: '自宅でのハンドリング練習、スティックの長さ、陸トレ。日本のプレーヤーと保護者のために調べて書きました。',
    readsMore: 'コラム一覧',
    closeTitle: ['今日は', '15分', 'で十分。'],
    closeText: 'パックひとつとカメラひとつ。次の練習では、手が少し速くなっているはず。',
    recording: ['ホッケープレー・レコーディング', '近日公開', '試合や練習の動画を記録して見返せるサービスを準備しています。', '公開されたら知らせる'],
    news: ['お知らせを受け取る', '今週のチャレンジと新着コラムをメールで'],
    follow: 'Instagram',
    guideLink: '使い方ガイド',
    localTitle: '近くのホッケー情報',
    localText: 'リンクの講習会・オープンクラス・大会の情報を地域に合わせて表示します。位置情報はこの端末の中だけで使い、保存や送信はしません。',
    localNear: '近くの情報を見る',
    localPick: '地域を選ぶ',
    localNone: 'この地域の情報はまだありません。',
    localAd: '広告',
    localAskTitle: 'リンク・スクールの告知をしたい方へ',
    localAskText: '講習会・オープンクラス・キャンプを、指定した国・都市・半径の訪問者だけに表示できます。公式InstagramのDMでお問い合わせください。',
    localAskCta: '広告のお問い合わせ（Instagram DM）',
  },
};

/** 소식 받기 (이메일). 문구는 나라별 법에 맞춘다 (위 주석) */
export const NEWS = {
  ko: {
    title: '소식 받기',
    pageTitle: '퍽 트레이너 소식 받기: 주간 챌린지·새 칼럼 이메일',
    pageDesc: '이번 주 챌린지, 새 아이스하키 칼럼, 내 지역 하키 특강 소식을 이메일로 받아 보세요. 동의한 내용만 보내고 언제든 끊을 수 있어요.',
    text: '이번 주 챌린지, 새 칼럼, 내 지역 하키 특강 소식을 이메일로 보내 드려요. 2주에 한 번 정도, 언제든 끊을 수 있어요.',
    email: '이메일',
    country: '사는 나라',
    countries: { KR: '대한민국', JP: '일본', US: '미국', CA: '캐나다', OTHER: '그 밖의 나라' },
    submit: '동의하고 소식 받기',
    done: '신청했어요. 소식을 보내 드릴게요. 받고 싶지 않으면 메일 아래 링크로 언제든 끊을 수 있어요.',
    error: '신청하지 못했어요. 이메일 주소와 체크 칸을 확인하고 다시 해 보세요.',
    calendar: '연습 알림을 내 캘린더에 넣기',
    calendarText: '매주 화·목 저녁 15분 연습을 캘린더 알림으로 (이메일 없이, 이 기기에만)',
    calTitle: '하키 스틱핸들링 15분 연습',
    follow: '인스타그램 팔로우',
    consent: {
      KR: [
        ['privacy', '[필수] 개인정보 수집·이용 동의 — 항목: 이메일, 나라, 언어 · 목적: 퍽 트레이너 소식(주간 챌린지·새 칼럼·새 서비스·지역 하키 소식) 안내 · 보유 기간: 수신을 끊을 때까지(2년마다 다시 확인). 동의하지 않을 수 있으며, 그러면 소식을 받을 수 없어요.'],
        ['marketing', '[필수] 광고성 정보(이벤트·지역 특강 안내 포함) 이메일 수신에 동의합니다. 메일마다 수신 거부 링크가 있어요.'],
        ['age', '[필수] 만 14세 이상입니다. 만 14세 미만 어린이는 보호자가 보호자 이메일로 신청해 주세요.'],
      ],
      JP: [
        ['privacy', '[必須] 個人情報の取扱いに同意します — 項目：メールアドレス・国・言語／利用目的：パックトレーナーのお知らせ（今週のチャレンジ・新着コラム・新サービス・地域のホッケー情報）の送信／保存期間：配信停止まで'],
        ['marketing', '[必須] 広告・宣伝を含むメール（イベント・地域の講習会の案内など）の受信に同意します。各メールの配信停止リンクからいつでも停止できます。'],
        ['age', '[必須] 16歳以上です。16歳未満の方は、保護者の方が保護者のメールアドレスで登録してください。'],
      ],
      US: [
        ['privacy', '[Required] I agree that Puck Trainer stores my email, country and language to send these updates (see the privacy policy).'],
        ['marketing', '[Required] Yes, email me news, weekly challenges and local hockey offers. I can unsubscribe at any time from any email.'],
        ['age', '[Required] I am 13 or older. Kids under 13: please ask a parent to sign up with the parent’s email.'],
      ],
      CA: [
        ['privacy', '[Required] I agree that Puck Dribble Trainer (ochodoit) stores my email, country and language to send these updates. Contact details are in the privacy policy.'],
        ['marketing', '[Required] Yes, I consent to receive emails from Puck Dribble Trainer (ochodoit) with news, weekly challenges and local hockey offers. I can withdraw consent at any time using the unsubscribe link in every email.'],
        ['age', '[Required] I am 13 or older. Kids under 13: please ask a parent to sign up with the parent’s email.'],
      ],
      OTHER: [
        ['privacy', '[Required] I agree that Puck Trainer stores my email, country and language to send these updates (see the privacy policy).'],
        ['marketing', '[Required] Yes, I consent to receive emails with news, weekly challenges and local hockey offers. I can unsubscribe at any time.'],
        ['age', '[Required] I am 16 or older, or I am a parent signing up with my own email.'],
      ],
    },
  },
  en: {
    title: 'Get updates',
    pageTitle: 'Puck Trainer Updates: Weekly Challenges and New Hockey Guides',
    pageDesc: 'Get weekly stickhandling challenges, new hockey guides and clinics near you by email. Only what you agree to, and you can unsubscribe any time.',
    text: 'Weekly challenges, new guides and hockey clinics near you, by email. About twice a month, and you can stop any time.',
    email: 'Email',
    country: 'Country',
    countries: { KR: 'South Korea', JP: 'Japan', US: 'United States', CA: 'Canada', OTHER: 'Other country' },
    submit: 'Agree and sign up',
    done: 'You’re signed up. You can unsubscribe any time with the link at the bottom of every email.',
    error: 'Couldn’t sign you up. Check the email address and the boxes, then try again.',
    calendar: 'Add a practice reminder to my calendar',
    calendarText: 'A 15-minute practice every Tuesday and Thursday evening, as a calendar reminder (no email, stays on this device)',
    calTitle: '15-minute stickhandling practice',
    follow: 'Follow on Instagram',
    consent: null, // 영어 화면도 나라별 문구는 ko.consent 의 US·CA·OTHER (영어)와 KR·JP 를 그대로 쓴다
  },
  ja: {
    title: 'お知らせを受け取る',
    pageTitle: 'パックトレーナーのお知らせ：今週のチャレンジと新着コラム',
    pageDesc: '今週のチャレンジ、新着のアイスホッケーコラム、近くの講習会の情報をメールでお届けします。同意した内容だけを送り、いつでも停止できます。',
    text: '今週のチャレンジ、新着コラム、近くのホッケー講習会の情報をメールでお届けします。月2回ほど、いつでも停止できます。',
    email: 'メールアドレス',
    country: 'お住まいの国',
    countries: { KR: '韓国', JP: '日本', US: 'アメリカ', CA: 'カナダ', OTHER: 'その他の国' },
    submit: '同意して受け取る',
    done: '登録しました。各メールの下にあるリンクから、いつでも配信を停止できます。',
    error: '登録できませんでした。メールアドレスとチェック欄を確認して、もう一度お試しください。',
    calendar: '練習のリマインダーをカレンダーに追加',
    calendarText: '毎週火・木の夕方に15分の練習をカレンダーで通知（メール不要、この端末だけ）',
    calTitle: 'スティックハンドリング15分練習',
    follow: 'Instagramをフォロー',
    consent: null,
  },
};
/** 나라별 동의 문구: 나라의 말로 (KR=한국어, JP=일본어, 그 밖=영어). 화면 언어와 상관없이 그 나라 법에 맞는 문구 */
export const consentFor = (country) => NEWS.ko.consent[country] || NEWS.ko.consent.OTHER;

/** 칼럼 목록 페이지 */
export const COLUMNS_PAGE = {
  ko: { empty: '첫 칼럼을 준비하고 있어요.', nav: '칼럼', title: '아이스하키 칼럼: 스틱핸들링·집 훈련·유소년 하키 | 퍽 트레이너', description: '한국 하키 선수와 부모를 위해 쓴 아이스하키 칼럼. 집에서 하는 스틱핸들링 연습, 훈련 공간 만들기, 유소년 하키 시작하기.', h1: '아이스하키 칼럼', lead: '한국에서 하키를 하는 선수와 부모를 위해 직접 조사해 쓴 글입니다. 다른 언어 칼럼은 그 나라 독자를 위해 따로 씁니다.', updated: '업데이트', read: '분', cta: '게임으로 바로 연습하기', answer: '핵심 답', toc: '목차', faq: '자주 묻는 질문', sources: '참고한 자료', related: '다른 칼럼', crumb: '칼럼' },
  en: { empty: 'Our first guides are on the way.', nav: 'Guides', title: 'Hockey Guides: Stick Handling, Off-Ice Training & Youth Hockey', description: 'Hockey guides written for players and parents in the USA and Canada: stick handling drills at home, off-ice training setups and practice plans.', h1: 'Hockey guides', lead: 'Researched guides for hockey players and parents in the USA and Canada. Our Korean and Japanese columns are written separately for readers there.', updated: 'Updated', read: 'min read', cta: 'Practice it as a game', answer: 'Quick answer', toc: 'Contents', faq: 'FAQ', sources: 'Sources', related: 'More guides', crumb: 'Guides' },
  ja: { empty: '最初のコラムを準備しています。', nav: 'コラム', title: 'アイスホッケーコラム：陸上ハンドリング・自宅練習・子どものホッケー', description: '日本のプレーヤーと保護者のためのアイスホッケーコラム。自宅でできる陸上ハンドリング練習、練習スペースづくり、子どものホッケーの始め方。', h1: 'アイスホッケーコラム', lead: '日本でホッケーをするプレーヤーと保護者のために、調べて書いたコラムです。ほかの言語のコラムは、その国の読者向けに別に書いています。', updated: '更新', read: '分で読めます', cta: 'ゲームですぐ練習する', answer: 'ポイント', toc: '目次', faq: 'よくある質問', sources: '参考資料', related: 'ほかのコラム', crumb: 'コラム' },
};

/** 이번 주 챌린지: ISO 주 번호로 돌아가며 (src/hub.js 와 같은 순서). 이름은 게임 이름(site-content GAMES) */
export const WEEKLY_MODES = ['arcade', 'quick', 'obstacle', 'wide', 'reaction', 'figure8'];

/**
 * 첫 화면 플레이 영상 (docs/video-seo-plan.md). 파일을 media/ 에 넣고 아래 값을 채우면 허브 맨 위에 영상과 VideoObject 구조화 데이터가 나간다.
 * 비워 두면 그림(hero-art)만 보인다
 */
export const HERO_VIDEO = {
  src: '',            // 예: '/media/hero-loop.mp4' (H.264, 10~15초, 소리 없음, 1~3MB)
  webm: '',           // 예: '/media/hero-loop.webm' (선택)
  poster: '',         // 예: '/media/hero-poster.jpg' (1280×720, 첫 화면 LCP 이미지)
  captions: '',       // 예: '/media/hero.ko.vtt' (말이 없으면 비워 둠)
  uploadDate: '',     // 예: '2026-12-10'
  duration: '',       // ISO 8601, 예: 'PT14S'
  youtube: '',        // 같은 영상을 올린 유튜브 주소(선택): 구조화 데이터 embedUrl·sameAs
};
