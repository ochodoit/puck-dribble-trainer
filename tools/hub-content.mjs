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

export const CONSENT_VER = '2026-12-06c'; // 12-06c: 동의 문구의 가운데점과 줄표를 마침표와 쉼표로 (내용은 같음, docs/writing-style.md). 12-06b: 챌린지가 주간에서 월간으로 (문구의 '월간 챌린지' -> '월간 챌린지'). 12-06: 나라별 동의 항목을 화면 언어로 보여 줌 (내용은 같음). 12-05b: 서비스 이름을 '퍽 드리블 트레이너'로
/** 소식 받기에서 고를 수 있는 나라 (그 밖 = OTHER: 가장 엄격한 문구) */
export const NEWS_COUNTRIES = ['KR', 'JP', 'US', 'CA', 'OTHER'];

/**
 * 하키 허브 첫 화면 (2026-12-05 다시 디자인). 이야기 순서: ① 첫 문장 + 사용 장면(바닥의 퍽 = 화면의 점) ② 준비 세 걸음
 * ③ 7가지 게임 ④ 이번 달 챌린지 ⑤ 읽을거리(칼럼) ⑥ 처음 분위기로 마무리 (레코딩 곧 공개 · 소식 받기).
 * 첫 화면에는 한 가지 행동(게임 시작하기)만. 지역 소식(광고)은 광고가 있을 때만 ⑤ 다음에 나타난다.
 * h1: [앞 줄, 강조 단어, 뒤] — 강조 단어는 빨간 필기체
 */
export const HUB = {
  ko: {
    nav: '하키 홈',
    title: '아이스하키 스틱핸들링 게임 | Puck Dribble Trainer', // 40자 이내 (네이버 서치어드바이저 권장, 2026-12-11 에 49자에서 줄임)
    // 한국어 설명은 80자 안 (네이버 URL 검사: '80자 이내로 설명문을 작성해주세요'. 빙은 150자 넘게를 권하지만 한국어는 네이버를 따른다, 12/14)
    description: '아이스하키 집 연습, 스틱핸들링, 장비와 비용 칼럼. 카메라가 진짜 퍽을 따라가는 무료 게임으로 앱 설치 없이 바로 연습하세요.',
    eyebrow: '집에서 하는 아이스하키 스틱핸들링',
    h1: ['바닥만 있으면', '링크', '가 된다.'],
    lead: '스틱으로 퍽을 움직이면 휴대폰 카메라가 따라가요. 가입 없이 7가지 게임을 무료로 즐겨요.',
    cta: '게임 시작하기',
    ctaHow: '준비 방법 보기',
    // 시작 단추 아래 안심 한 줄: [설치, 카메라 영상, 자세히(FAQ 링크)] ('가입 없이'는 위 소개 글에). 예외(회원이 직접 보내는 인식 오류 장면)는 FAQ 에 있어 '기본적으로'
    safe: ['설치 없이 브라우저에서 바로 시작해요.', '카메라 영상은 기본적으로 이 기기 안에서만 처리돼요.', '자세히'],
    demoLabel: '카메라 없이 게임 체험하기: 마우스나 손가락으로 퍽을 움직여요',
    // 첫 화면의 미리 해 보기 (src/hub-demo.js): [마우스일 때, 터치일 때] 시작 단추 · 게임 고르기 · 끝난 화면
    tryStart: ['카메라 없이 체험하기', '카메라 없이 체험하기'],
    tryModes: '게임 고르기',
    // 체험 상자 아래 '1위 탈환' 줄과 끝난 화면 (src/hub-demo.js). 기록은 src/week-top.js readGameTop: 이 게임 1분 판에서 나이와 난이도에 상관없이 가장 높은 기록.
    // rank 의 {0} = 게임 이름. levels = 쉬움·어려움 판의 기록일 때 붙는 꼬리표 (보통은 안 붙임). next = 끝난 화면의 '다음 게임: 퍽 피하기'
    tryTop: { rank: '{0} 1위', go: '1위 탈환하러 가기', first: '첫 1위 차지하러 가기', none: '아직 1위 기록이 없어요', loading: '1위 기록을 불러오는 중이에요', next: '다음 게임', levels: { easy: '쉬움', hard: '어려움' } },
    // 육각형 카드로 위 화면에 올라왔을 때 되돌아가는 단추
    tryBack: '능력치 육각형으로 돌아가기',
    // 미리 해 보기에서 고른 게임의 한 줄 (짧게, 미리 해 보기 기준: 시간 선택·공유 같은 본 게임 이야기는 빼고). 키 = 게임 id
    demoWhat: { arcade: '내려오는 빨간 퍽을 좌우로 피하며 코인을 모아요.', obstacle: '네 변에서 날아오는 빨간 퍽을 피해요.', wide: '좌우 끝의 빨간 구역에 퍽을 차례로 넣어요.', figure8: '두 콘 사이를 8자로 돌며 게이트를 지나요.', quick: '박스 안에서 최대한 빠르게 좌우로 터치해요.', reaction: '나타나는 타겟으로 최대한 빨리 퍽을 가져가요.', free: '번호 순서대로 코스를 세 바퀴 돌아요.' },
    // 0점으로 끝났을 때 큰 0 대신: [마우스일 때, 터치일 때]
    tryZero: ['마우스를 움직이면 퍽이 따라가요. 한 번 더 해 볼까요?', '손가락을 댄 채 움직이면 퍽이 따라가요. 한 번 더 해 볼까요?'],
    tryNote: '실제 연습은 스틱과 퍽으로 해요.',
    tryDone: '체험 끝!',
    tryPts: '점',
    tryLaps: '바퀴',
    tryAgain: '한 번 더',
    // 칼럼 안 맛보기(15초)와 나중에 할 링크 (tools/build-hub.mjs tasteBox, laterBtn)
    taste: { title: '15초만 해 보기: {0}', sub: '카메라 없이 마우스나 손가락으로 퍽을 움직여요.', go: '진짜 퍽으로 하기', need: '휴대폰이나 노트북, 스틱, 퍽만 있으면 돼요. 가입 없이 무료예요.' },
    later: { copy: '나중에 할 링크 복사하기', send: '나중에 할 링크 보내기', title: '집에서 퍽 드리블 연습하기: 퍽 드리블 트레이너', done: '링크를 복사했어요. 휴대폰 메신저나 메모에 붙여 넣어 두세요.' },
    tryReal: '게임 시작하기',
    // 첫 화면 영상이 있을 때(HERO_VIDEO.src): 영상 아래 한 줄, 그리고 미리 해 보기 띠의 제목·설명
    filmCap: '실제 거실에서: 카메라가 바닥의 퍽을 따라가요',
    tryTitle: '카메라 없이 먼저 체험하기',
    tryText: '마우스나 손가락이 퍽이 돼요. 7가지 게임을 짧게 맛보고, 마음에 들면 진짜 퍽으로 하세요.',
    // 준비 세 걸음: 게임 화면의 시작 준비(1/3 영역 → 2/3 퍽 등록)와 사용 가이드의 순서와 같게 (src/main.js, site-content.mjs guide)
    howTitle: '준비는 세 걸음',
    howMore: '자세한 준비 방법',
    steps: [
      ['camera', '카메라 세우기', '카메라가 바닥을 비추도록 휴대폰이나 노트북을 1~1.5m 높이에 세워요. 비스듬히도, 거치대로 바로 위에서도 돼요.'],
      ['area', '바닥 맞추기', '화면에서 플레이할 바닥의 네 모서리를 맞춰요.'],
      ['circle', '퍽과 스틱을 원에 3초', '퍽, 그다음 스틱 날을 원에 3초씩 두면 끝. 퍽 대신 공도 돼요.'],
    ],
    gamesTitle: '7가지 게임, 6가지 능력',
    gamesText: '게임마다 키워 주는 능력이 달라요. 게임을 마치면 또래와 내 기록을 비교할 수 있어요.',
    // 능력치 육각형 (src/ability.js 의 ABILITIES 순서: 스피드·반응·컨트롤·와이드·시야·센스). 그림의 내 능력치는 예시
    hexNames: { speed: '스피드', react: '반응', control: '컨트롤', wide: '와이드', vision: '시야', sense: '센스' },
    // 능력 이름의 한 줄 뜻 (육각형 옆 목록). 그 능력을 키우는 게임의 skills 에서 골랐다 (site-content.mjs GAMES)
    hexGloss: { speed: '손목을 빠르게, 짧은 터치', react: '보이면 바로 움직이기', control: '돌면서도 퍽 지키기', wide: '퍽을 몸 밖까지 넓게', vision: '오는 퍽을 먼저 보고 피하기', sense: '순간 판단으로 빈자리 찾기' },
    hexLabel: '능력치 육각형 예시: 게임 6개가 능력 6개를 키운다',
    hexMe: '나 (예시)',
    hexTop: '같은 나이대 상위 10%',
    hexFree: '번호를 놓아 나만의 코스로 연습해요. 능력치와는 따로예요.',
    hexTry: '게임을 누르면 위 화면에서 카메라 없이 체험할 수 있어요.',
    hexMine: '내 능력치는 무료로 가입하면 게임 화면의 ‘내 정보’에서 볼 수 있어요.',
    // 점수 계산법 (육각형 옆)
    hexHow: '능력치는 같은 나이대 1등을 100으로 놓고 매겨요.',
    gamesMore: '게임 모두 보기',
    weekTitle: '이번 달 챌린지',
    weekText: '한 판 최고 기록에 도전하세요. 매달 1일에 게임이 바뀌어요.',
    // 이번 달 게임의 한 판 시간 (src/game.js MODES: 시간제 1분 · 와이드·퀵 핸즈는 1분씩 3번 · 8자 45초 · 반응 타겟 30초). 키 = MONTHLY_MODES
    weekTime: { arcade: '1분', quick: '3분 (구역마다 1분)', obstacle: '1분', wide: '3분 (훈련마다 1분)', reaction: '30초', figure8: '45초' },
    weekCta: '챌린지 하기',
    // 이번 달 게임의 나이대별 1위 (src/week-top.js, 실시간). 공개 랭킹의 별명·등번호·팀·점수만
    topTitle: '나이대별 1위',
    topLive: '실시간',
    topNote: '1위가 바뀌면 바로 보여요. 별명, 등번호, 팀만 나와요.',
    topEmpty: '아직 등록된 기록이 없어요',
    topLoading: '불러오는 중…', // 읽기 전 (못 읽으면 '—' + topFail)
    // 다섯 나이대가 다 비면 한 줄(topAll), 못 읽으면 topFail, 1위가 바뀌면 화면 읽기 프로그램에 '새 1위', 거른 별명은 topAnon (src/nick-guard.js)
    topAll: '이 게임 1위는 아직 없어요. 가입하고 한 판이면 첫 기록이에요.',
    topFail: '지금은 1위를 불러오지 못했어요. 챌린지는 그대로 할 수 있어요.',
    topNew: '새 1위',
    topAnon: '선수',
    topAges: { U8: '7세 이하', U10: '8~9세', U12: '10~11세', U14: '12~13세', U16: '14~15세' },
    // 이번 달 팀 순위 (src/team-rank.js · week-top.js showMonthTeams): 챌린지 6개 게임, 잘한 5명 합, 2명 이상. 팀 이름·인원·점수만.
    // teamPlayers 의 {n} = 이번 달에 뛴 팀원 수. teamMore 는 /play/?rank=teams (랭킹 창의 팀 순위)
    teamTitle: '이번 달 팀 순위',
    teamNote: '챌린지 6게임에서 팀마다 잘한 5명 점수를 더해요. 이번 달 2명 이상 뛴 팀만 올라요.',
    teamEmpty: '아직 비어 있어요. 같은 팀 이름으로 2명이 뛰면 첫 팀이 돼요.',
    teamFail: '지금은 팀 순위를 불러오지 못했어요. 챌린지는 그대로 할 수 있어요.',
    teamPlayers: '{n}명 뛰었어요',
    teamHow: '가입할 때 같은 팀 이름을 쓰면 한 팀이 돼요. 팀 이름, 인원, 점수만 보여요.',
    teamMore: '팀 순위 모두 보기',
    readsTitle: '읽을거리',
    readsText: '집에서 하는 연습, 스틱 고르기, 지상훈련. 한국 선수와 부모를 위해 직접 조사해 썼어요.',
    readsMore: '칼럼 모두 보기',
    closeTitle: ['오늘 ', '15분', '이면 충분해요.'],
    closeText: '퍽 하나와 카메라 하나. 다음 연습 땐 손이 조금 더 빨라져 있을 거예요.',
    recording: ['하키플레이 레코딩', '곧 공개', '경기와 연습 영상을 기록하고 다시 보는 서비스를 준비하고 있어요.', '공개되면 알림 받기'],
    news: ['소식 받기', '이번 달 챌린지와 새 칼럼을 이메일로'],
    follow: '인스타그램',
    guideLink: '사용 가이드',
    localTitle: '내 주변 하키 소식',
    localText: '내 지역 특강, 오픈클래스, 대회 소식이에요. 위치는 이 기기에서만 쓰고 저장하거나 보내지 않아요.',
    localNear: '내 주변 소식 보기',
    localPick: '지역 고르기',
    localNone: '지금 이 지역에 올라온 소식이 없어요.',
    localAd: '광고',
    localAskTitle: '링크장이나 아카데미 소식을 알리고 싶다면',
    localAskText: '특강, 오픈클래스, 캠프를 원하는 지역(나라, 도시, 반경)의 방문자에게만 보여 드립니다. 공식 인스타그램 DM으로 문의해 주세요.',
    localAskCta: '광고 문의 (인스타 DM)',
  },
  en: {
    nav: 'Hockey home',
    // 12/14: 'Off-Ice Hockey Training at Home…' 제목이 off-ice 칼럼과 같은 말을 노려 /en/ 순위가 5위 안팎에서 13~26위로 내려감. 게임과 이름 중심으로
    title: 'Free Stickhandling Game with Your Camera | Puck Dribble Trainer',
    description: 'A free browser game: your phone or laptop camera tracks a real hockey puck as you stickhandle. 7 games, no app or sign-up, plus off-ice training guides.',
    eyebrow: 'Hockey stickhandling at home',
    h1: ['Your floor', 'is the rink', '.'],
    lead: 'Puck Dribble Trainer is a free browser game that tracks a real hockey puck with your phone, iPad or laptop camera as you stickhandle at home. 7 games, no app, no sign-up.',
    cta: 'Start playing',
    ctaHow: 'See how to set up',
    safe: ['Nothing to install.', 'Camera video stays on this device by default.', 'Details'],
    demoLabel: 'Try the games without a camera: move the puck with your mouse or finger',
    tryStart: ['Try it without a camera', 'Try it without a camera'],
    tryModes: 'Pick a game',
    tryTop: { rank: '#1 in {0}', go: 'Take the #1 spot', first: 'Be the first #1', none: 'No #1 record yet', loading: 'Loading the #1 record', next: 'Next game', levels: { easy: 'Easy', hard: 'Hard' } },
    tryBack: 'Back to the skills hexagon',
    demoWhat: { arcade: 'Move your puck left and right to dodge the red pucks and collect coins.', obstacle: 'Avoid red pucks flying in from all four sides.', wide: 'Take the puck into the red zones out on each side.', figure8: 'Weave a figure 8 around two cones through the gates.', quick: 'Touch side to side as fast as you can inside the box.', reaction: 'Get the puck to targets that pop up anywhere, fast.', free: 'Go around the numbered points in order, three laps.' },
    tryZero: ['Move your mouse and the puck follows. Give it another go?', 'Drag your finger and the puck follows. Give it another go?'],
    tryNote: 'Real practice is with a stick and puck.',
    tryDone: 'Preview over!',
    tryPts: 'pts',
    tryLaps: 'laps',
    tryAgain: 'Play again',
    taste: { title: 'Try 15 seconds: {0}', sub: 'No camera needed. Move the puck with your mouse or finger.', go: 'Play with a real puck', need: 'All you need is a phone or laptop, a stick and a puck. Free, no sign-up.' },
    later: { copy: 'Copy the link for later', send: 'Send the link for later', title: 'Stickhandling practice at home: Puck Dribble Trainer', done: 'Link copied. Paste it into a message or a note on your phone.' },
    tryReal: 'Start playing',
    filmCap: 'A real living room: the camera follows the puck on the floor',
    tryTitle: 'Try it without a camera first',
    tryText: 'Your mouse or finger becomes the puck. Get a quick taste of all 7 games, then play with a real puck.',
    howTitle: 'Set up in three steps',
    howMore: 'Full setup guide',
    steps: [
      ['camera', 'Position your camera', 'Set a phone or laptop 3–5 ft high, looking down at the floor. Angled or straight down from a stand both work.'],
      ['area', 'Fit the floor', 'Drag the four corners on screen to match the floor you play on.'],
      ['circle', 'Puck and stick in the circle', 'Hold the puck, then the stick blade, in the circle for 3 seconds each. A ball works too.'],
    ],
    gamesTitle: '7 games, 6 skills',
    gamesText: 'Each game builds a different skill. Finish a game and compare your score with players your age.',
    hexNames: { speed: 'Speed', react: 'Reaction', control: 'Control', wide: 'Wide', vision: 'Vision', sense: 'Sense' },
    hexGloss: { speed: 'Fast wrists, short touches', react: 'Move the moment you see it', control: 'Keep the puck through turns', wide: 'Take the puck out wide', vision: 'See pucks coming and slip past', sense: 'Quick reads to find open space' },
    hexLabel: 'Example skill hexagon: 6 games build 6 skills',
    hexMe: 'You (example)',
    hexTop: 'Top 10% of your age group',
    hexFree: 'Place numbered points and practice your own course. Not part of the stats.',
    hexTry: 'Tap a game to try it in the screen above.',
    hexMine: 'Sign up free to see your own stats under My info on the game screen.',
    hexHow: 'Skill points use the best player your age as 100.',
    gamesMore: 'See all games',
    weekTitle: 'This month’s challenge',
    weekText: 'One round, your best score. A new game on the 1st of every month.',
    weekTime: { arcade: '1 min', quick: '3 min (1 min per zone)', obstacle: '1 min', wide: '3 min (1 min per drill)', reaction: '30 sec', figure8: '45 sec' },
    weekCta: 'Play the challenge',
    topTitle: 'No. 1 in each age group',
    topLive: 'Live',
    topNote: 'Updates the moment someone takes the top spot. Only nickname, number and team are shown.',
    topEmpty: 'No record yet',
    topLoading: 'Loading…',
    topAll: 'No record in this game yet. Sign up and one round makes you first.',
    topFail: 'Couldn’t load the leaders right now. You can still take the challenge.',
    topNew: 'New No. 1',
    topAnon: 'Player',
    topAges: { U8: '7 & under', U10: 'Ages 8–9', U12: 'Ages 10–11', U14: 'Ages 12–13', U16: 'Ages 14–15' },
    teamTitle: 'Team standings this month',
    teamNote: 'Each team’s top five scores in the six challenge games add up. Teams need 2+ players this month.',
    teamEmpty: 'No teams yet this month. Two players with the same team name start one.',
    teamFail: 'Couldn’t load the team standings right now. You can still take the challenge.',
    teamPlayers: '{n} played',
    teamHow: 'Use the same team name at sign-up to join a team. Only team names, player counts and scores are shown.',
    teamMore: 'See all team standings',
    readsTitle: 'Read',
    readsText: 'Home drills, stick sizing, off-ice training, researched for US and Canadian families.',
    readsMore: 'All articles',
    closeTitle: ['Fifteen', 'minutes', ' is enough.'],
    closeText: 'One puck, one camera. Your hands will be a little quicker next time.',
    recording: ['Hockey play recording', 'Coming soon', 'Record your games and practices and watch them back.', 'Tell me when it’s ready'],
    news: ['Get updates', 'Monthly challenges and new guides by email'],
    follow: 'Instagram',
    guideLink: 'Setup guide',
    localTitle: 'Hockey near you',
    localText: 'Clinics, open classes and tournaments near you. Your location stays on this device and is never saved or sent.',
    localNear: 'Show what’s near me',
    localPick: 'Choose an area',
    localNone: 'Nothing posted for this area yet.',
    localAd: 'Ad',
    localAskTitle: 'Run a rink, clinic or camp?',
    localAskText: 'Show your clinic or camp only to visitors in the area you choose. Message us on Instagram.',
    localAskCta: 'Advertise (Instagram DM)',
  },
  ja: {
    nav: 'ホッケーホーム',
    title: 'アイスホッケー自宅練習コラムと無料ハンドリングゲーム | パックドリブルトレーナー',
    description: '自宅でできるアイスホッケーの陸上練習、スティックハンドリングのコツ、子どものホッケーの始め方をコラムで紹介。カメラでパックを追いかける無料ゲームですぐ練習できます。',
    eyebrow: 'アイスホッケーのパックハンドリングを自宅で',
    h1: ['床があれば、', 'リンク', 'になる。'],
    lead: 'パックドリブルトレーナーは、スマホやノートPCのカメラが本物のパックを追いかける無料のブラウザゲームです。登録不要で、7つのゲームがすべて無料で遊べます。',
    cta: 'ゲームをはじめる',
    ctaHow: '準備のしかたを見る',
    safe: ['インストール不要、ブラウザですぐ遊べます。', 'カメラ映像は基本的に端末内だけで処理します。', '詳しく'],
    demoLabel: 'カメラなしでゲームをお試し：マウスや指でパックを動かせます',
    tryStart: ['カメラなしで体験する', 'カメラなしで体験する'],
    tryModes: 'ゲームを選ぶ',
    tryTop: { rank: '{0}の1位', go: '1位を奪いに行く', first: '最初の1位になる', none: 'まだ1位の記録がありません', loading: '1位の記録を読み込み中', next: '次のゲーム', levels: { easy: 'かんたん', hard: 'むずかしい' } },
    tryBack: '能力値の六角形に戻る',
    demoWhat: { arcade: '落ちてくる赤いパックを左右によけて、コインを集めます。', obstacle: '四方から飛んでくる赤いパックをよけます。', wide: '左右の端の赤いゾーンへ、順番にパックを運びます。', figure8: '2つのコーンの間を8の字に回って、ゲートを通ります。', quick: 'ボックスの中で、できるだけ速く左右にタッチします。', reaction: '現れたターゲットへ、できるだけ速くパックを運びます。', free: '番号の順にコースを3周します。' },
    tryZero: ['マウスを動かすと、パックがついてきます。もう一度やってみる？', '指をつけたまま動かすと、パックがついてきます。もう一度やってみる？'],
    tryNote: '本番の練習はスティックとパックで。',
    tryDone: 'お試し終了！',
    tryPts: '点',
    tryLaps: '周',
    tryAgain: 'もう一回',
    taste: { title: '15秒だけお試し：{0}', sub: 'カメラなしで、マウスや指でパックを動かせます。', go: '本物のパックでやる', need: 'スマホかノートPC、スティック、パックがあればOK。登録なしで無料です。' },
    later: { copy: 'あとで遊ぶリンクをコピー', send: 'あとで遊ぶリンクを送る', title: 'おうちでパックドリブル練習：パックドリブルトレーナー', done: 'リンクをコピーしました。スマホのメッセージやメモに貼り付けておいてください。' },
    tryReal: 'ゲームをはじめる',
    filmCap: '実際のリビングで：カメラが床のパックを追いかけます',
    tryTitle: 'カメラなしで先に体験する',
    tryText: 'マウスや指がパックになります。7つのゲームを少しずつ試して、気に入ったら本物のパックで。',
    howTitle: '準備は3ステップ',
    howMore: '詳しい準備のしかた',
    steps: [
      ['camera', 'カメラを設置する', 'スマホやノートパソコンを1〜1.5mの高さに置いて床を映します。斜めでも、スタンドで真上からでもOK。'],
      ['area', '床に合わせる', '画面上の4つの目印を、練習スペースの四隅に合わせます。'],
      ['circle', 'パックとスティックを円に3秒', 'パック、次にブレードを円に3秒ずつ置けば完了。ボールでもOK。'],
    ],
    gamesTitle: '7つのゲーム、6つの能力',
    gamesText: 'ゲームごとに伸ばせる能力が違います。ゲームを終えると、同じ年代の人と自分の記録を比べられます。',
    hexNames: { speed: 'スピード', react: '反応', control: 'コントロール', wide: 'ワイド', vision: '視野', sense: 'センス' },
    hexGloss: { speed: '手首を速く、短いタッチ', react: '見えたらすぐ動く', control: 'ターンしてもパックを守る', wide: 'パックを体の外まで大きく', vision: '来るパックを先に見てよける', sense: '一瞬の判断で空いた場所へ' },
    hexLabel: '能力値の六角形の例：6つのゲームが6つの能力を伸ばす',
    hexMe: '自分（例）',
    hexTop: '同じ年代の上位10%',
    hexFree: '番号を置いて自分だけのコースで練習。能力値とは別です。',
    hexTry: 'ゲームを押すと、上の画面ですぐ試せます。',
    hexMine: '自分の能力値は、無料登録するとゲーム画面の「マイページ」で見られます。',
    hexHow: '能力値は、同じ年代の1位を100として計算します。',
    gamesMore: 'ゲーム一覧',
    weekTitle: '今月のチャレンジ',
    weekText: '1回のプレーで自己ベストに挑戦。毎月1日にゲームが変わります。',
    weekTime: { arcade: '1分', quick: '3分（ゾーンごとに1分）', obstacle: '1分', wide: '3分（ドリルごとに1分）', reaction: '30秒', figure8: '45秒' },
    weekCta: 'チャレンジする',
    topTitle: '年代別1位',
    topLive: 'ライブ',
    topNote: '1位が変わるとすぐ反映。表示はニックネーム、背番号、チームだけです。',
    topEmpty: 'まだ記録がありません',
    topLoading: '読み込み中…',
    topAll: 'このゲームの1位はまだいません。登録して1回遊べば最初の記録に。',
    topFail: '今は1位を読み込めませんでした。チャレンジはそのままできます。',
    topNew: '新しい1位',
    topAnon: '選手',
    topAges: { U8: '7歳以下', U10: '8〜9歳', U12: '10〜11歳', U14: '12〜13歳', U16: '14〜15歳' },
    teamTitle: '今月のチーム順位',
    teamNote: 'チャレンジ6ゲームで、チームの上位5人のスコアを合計。今月2人以上プレーしたチームが載ります。',
    teamEmpty: 'まだありません。同じチーム名で2人がプレーすると最初のチームに。',
    teamFail: '今はチーム順位を読み込めませんでした。チャレンジはそのままできます。',
    teamPlayers: '{n}人がプレー',
    teamHow: '登録時に同じチーム名を入れると同じチームに。表示はチーム名、人数、スコアだけです。',
    teamMore: 'チーム順位をすべて見る',
    readsTitle: '読みもの',
    readsText: '自宅練習、スティックの長さ、陸トレ。日本の選手と保護者のために調べて書きました。',
    readsMore: 'コラム一覧',
    closeTitle: ['今日は', '15分', 'で十分。'],
    closeText: 'パックひとつとカメラひとつ。次の練習では、手が少し速くなっているはず。',
    recording: ['ホッケープレー・レコーディング', '近日公開', '試合や練習の動画を記録して見返せるサービスを準備しています。', '公開されたら知らせる'],
    news: ['お知らせを受け取る', '今月のチャレンジと新着コラムをメールで'],
    follow: 'Instagram',
    guideLink: '使い方ガイド',
    localTitle: '近くのホッケー情報',
    localText: '近くの講習会、オープンクラス、大会の情報です。位置情報は端末の中だけで使い、保存も送信もしません。',
    localNear: '近くの情報を見る',
    localPick: '地域を選ぶ',
    localNone: 'この地域の情報はまだありません。',
    localAd: '広告',
    localAskTitle: 'リンク・スクールの方へ',
    localAskText: '講習会やキャンプを、指定した地域の訪問者だけに表示できます。InstagramのDMでどうぞ。',
    localAskCta: 'Instagramで問い合わせ',
  },
};

/** 소식 받기 (이메일). 문구는 나라별 법에 맞춘다 (위 주석) */
export const NEWS = {
  ko: {
    title: '소식 받기',
    pageTitle: '퍽 드리블 트레이너 소식 받기: 월간 챌린지와 새 칼럼 이메일',
    pageDesc: '이번 달 챌린지, 새 아이스하키 칼럼, 내 지역 하키 특강 소식을 이메일로 받아 보세요. 동의한 내용만 보내고 언제든 끊을 수 있어요.',
    text: '이번 달 챌린지, 새 칼럼, 내 지역 특강 소식을 2주에 한 번쯤 보내 드려요. 언제든 해지할 수 있어요.',
    email: '이메일',
    country: '사는 나라',
    countries: { KR: '대한민국', JP: '일본', US: '미국', CA: '캐나다', OTHER: '그 밖의 나라' },
    submit: '동의하고 소식 받기',
    done: '신청했어요. 소식을 보내 드릴게요. 받고 싶지 않으면 메일 아래 링크로 언제든 끊을 수 있어요.',
    error: '신청하지 못했어요. 이메일 주소와 체크 칸을 확인하고 다시 해 보세요.',
    calendar: '연습 알림을 내 캘린더에 넣기',
    calBtn: '화/목 연습 알림 추가', // 단추는 결과를 (제목과 같은 글자를 되풀이하지 않게)
    calendarText: '매주 화요일과 목요일 저녁 15분 연습을 캘린더 알림으로 (이메일 없이, 이 기기에만)',
    calTitle: '하키 스틱핸들링 15분 연습',
    follow: '인스타그램 팔로우',
    consent: {
      KR: [
        ['privacy', '[필수] 개인정보 수집·이용 동의. 항목: 이메일, 나라, 언어. 목적: 퍽 드리블 트레이너 소식(월간 챌린지, 새 칼럼, 새 서비스, 지역 하키 소식) 안내. 보유 기간: 수신을 끊을 때까지(2년마다 다시 확인). 동의하지 않을 수 있으며, 그러면 소식을 받을 수 없어요.'],
        ['marketing', '[필수] 광고성 정보(이벤트와 지역 특강 안내 포함) 이메일 수신에 동의합니다. 메일마다 수신 거부 링크가 있어요.'],
        ['age', '[필수] 만 14세 이상입니다. 만 14세 미만 어린이는 보호자가 보호자 이메일로 신청해 주세요.'],
      ],
      JP: [
        ['privacy', '[必須] 個人情報の取扱いに同意します。項目：メールアドレス、国、言語。利用目的：パックドリブルトレーナーのお知らせ（今月のチャレンジ、新着コラム、新サービス、地域のホッケー情報）の送信。保存期間：配信停止まで'],
        ['marketing', '[必須] 広告・宣伝を含むメール（イベント・地域の講習会の案内など）の受信に同意します。各メールの配信停止リンクからいつでも停止できます。'],
        ['age', '[必須] 16歳以上です。16歳未満の方は、保護者の方が保護者のメールアドレスで登録してください。'],
      ],
      US: [
        ['privacy', '[Required] I agree that Puck Dribble Trainer stores my email, country and language to send these updates (see the privacy policy).'],
        ['marketing', '[Required] Yes, email me news, monthly challenges and local hockey offers. I can unsubscribe at any time from any email.'],
        ['age', '[Required] I am 13 or older. Kids under 13: please ask a parent to sign up with the parent’s email.'],
      ],
      CA: [
        ['privacy', '[Required] I agree that Puck Dribble Trainer (ochodoit) stores my email, country and language to send these updates. Contact details are in the privacy policy.'],
        ['marketing', '[Required] Yes, I consent to receive emails from Puck Dribble Trainer (ochodoit) with news, monthly challenges and local hockey offers. I can withdraw consent at any time using the unsubscribe link in every email.'],
        ['age', '[Required] I am 13 or older. Kids under 13: please ask a parent to sign up with the parent’s email.'],
      ],
      OTHER: [
        ['privacy', '[Required] I agree that Puck Dribble Trainer stores my email, country and language to send these updates (see the privacy policy).'],
        ['marketing', '[Required] Yes, I consent to receive emails with news, monthly challenges and local hockey offers. I can unsubscribe at any time.'],
        ['age', '[Required] I am 16 or older, or I am a parent signing up with my own email.'],
      ],
    },
  },
  en: {
    title: 'Get updates',
    pageTitle: 'Puck Dribble Trainer Updates: Monthly Challenges and New Hockey Guides',
    pageDesc: 'Get a monthly stickhandling challenge, new hockey guides and clinics near you by email. Only what you agree to, and you can unsubscribe any time.',
    text: 'The monthly challenge, new articles and clinics near you, about twice a month. Unsubscribe any time.',
    email: 'Email',
    country: 'Country',
    countries: { KR: 'South Korea', JP: 'Japan', US: 'United States', CA: 'Canada', OTHER: 'Other country' },
    submit: 'Agree and sign up',
    done: 'You’re signed up. You can unsubscribe any time with the link at the bottom of every email.',
    error: 'Couldn’t sign you up. Check the email address and the boxes, then try again.',
    calendar: 'Add a practice reminder to my calendar',
    calBtn: 'Add Tue & Thu reminders',
    calendarText: 'A 15-minute practice every Tuesday and Thursday evening, as a calendar reminder (no email, stays on this device)',
    calTitle: '15-minute stickhandling practice',
    follow: 'Follow on Instagram',
    consent: null, // 나라별 동의 항목은 ko.consent (그 나라 말 원문)와 CONSENT_TR (화면 언어로 옮긴 것) — consentFor
  },
  ja: {
    title: 'お知らせを受け取る',
    pageTitle: 'パックドリブルトレーナーのお知らせ：今月のチャレンジと新着コラム',
    pageDesc: '今月のチャレンジ、新着のアイスホッケーコラム、近くの講習会の情報をメールでお届けします。同意した内容だけを送り、いつでも停止できます。',
    text: '今月のチャレンジ、新着コラム、近くの講習会の情報を月2回ほどお届けします。配信はいつでも停止できます。',
    email: 'メールアドレス',
    country: 'お住まいの国',
    countries: { KR: '韓国', JP: '日本', US: 'アメリカ', CA: 'カナダ', OTHER: 'その他の国' },
    submit: '同意して受け取る',
    done: '登録しました。各メールの下にあるリンクから、いつでも配信を停止できます。',
    error: '登録できませんでした。メールアドレスとチェック欄を確認して、もう一度お試しください。',
    calendar: '練習のリマインダーをカレンダーに追加',
    calBtn: '火・木のリマインダーを追加',
    calendarText: '毎週火・木の夕方に15分の練習をカレンダーで通知（メール不要、この端末だけ）',
    calTitle: 'スティックハンドリング15分練習',
    follow: 'Instagramをフォロー',
    consent: null,
  },
};
/** 나라별 동의 문구 원문의 언어 (ko.consent): KR=한국어, JP=일본어, 그 밖=영어 */
const CONSENT_LANG = { KR: 'ko', JP: 'ja', US: 'en', CA: 'en', OTHER: 'en' };
/**
 * 나라별 동의 항목을 다른 화면 언어로 옮긴 것. 항목(무엇에 동의하는지)은 사는 나라의 법을 따르고, 글은 화면 언어로
 * (한국에 사는 영어·일본어 사용자도 읽을 수 있게, 2026-12-06 리뷰). 원문(ko.consent)을 고치면 여기도 같이 고치고 CONSENT_VER 를 올린다
 */
const CONSENT_TR = {
  KR: {
    en: [
      ['privacy', '[Required] Consent to the collection and use of personal information. Items: email, country, language. Purpose: sending Puck Dribble Trainer updates (monthly challenges, new articles, new services, local hockey news). Kept until: you unsubscribe (re-confirmed every 2 years). You may refuse, but then you cannot receive updates.'],
      ['marketing', '[Required] I agree to receive advertising emails (including events and local clinic offers). Every email has an unsubscribe link.'],
      ['age', '[Required] I am 14 or older. Children under 14: please have a parent or guardian sign up with their own email.'],
    ],
    ja: [
      ['privacy', '[必須] 個人情報の収集・利用に同意します。項目：メールアドレス、国、言語。目的：パックドリブルトレーナーのお知らせ（今月のチャレンジ、新着コラム、新サービス、地域のホッケー情報）の送信。保有期間：配信停止まで（2年ごとに再確認）。同意しないこともできますが、その場合はお知らせを受け取れません。'],
      ['marketing', '[必須] 広告を含むメール（イベント・地域の講習会の案内を含む）の受信に同意します。各メールに配信停止リンクがあります。'],
      ['age', '[必須] 14歳以上です。14歳未満のお子さまは、保護者の方が保護者のメールアドレスで登録してください。'],
    ],
  },
  JP: {
    ko: [
      ['privacy', '[필수] 개인정보 취급에 동의합니다. 항목: 이메일, 나라, 언어. 이용 목적: 퍽 드리블 트레이너 소식(월간 챌린지, 새 칼럼, 새 서비스, 지역 하키 소식) 발송. 보관 기간: 수신을 끊을 때까지'],
      ['marketing', '[필수] 광고나 홍보가 담긴 이메일(이벤트, 지역 특강 안내 등) 수신에 동의합니다. 메일마다 있는 수신 거부 링크로 언제든 끊을 수 있어요.'],
      ['age', '[필수] 16세 이상입니다. 16세 미만은 보호자가 보호자 이메일로 신청해 주세요.'],
    ],
    en: [
      ['privacy', '[Required] I agree to the handling of my personal information. Items: email, country, language. Purpose: sending Puck Dribble Trainer updates (monthly challenges, new articles, new services, local hockey news). Kept until: you unsubscribe.'],
      ['marketing', '[Required] I agree to receive emails that include advertising (such as events and local clinic offers). I can stop them at any time from the unsubscribe link in each email.'],
      ['age', '[Required] I am 16 or older. Under 16: please have a parent or guardian sign up with their own email.'],
    ],
  },
  US: {
    ko: [
      ['privacy', '[필수] 이 소식을 보내기 위해 퍽 드리블 트레이너가 내 이메일, 나라, 언어를 저장하는 데 동의합니다 (개인정보 처리방침 참고).'],
      ['marketing', '[필수] 네, 소식과 월간 챌린지, 지역 하키 혜택을 이메일로 받겠습니다. 어느 메일에서든 언제든 구독을 해지할 수 있어요.'],
      ['age', '[필수] 13세 이상입니다. 13세 미만 어린이는 보호자가 보호자 이메일로 신청해 주세요.'],
    ],
    ja: [
      ['privacy', '[必須] これらのお知らせを送るために、パックドリブルトレーナーがメールアドレス、国、言語を保存することに同意します（プライバシーポリシー参照）。'],
      ['marketing', '[必須] はい、お知らせ、今月のチャレンジ、地域のホッケー特典をメールで受け取ります。どのメールからでも、いつでも配信を停止できます。'],
      ['age', '[必須] 13歳以上です。13歳未満のお子さまは、保護者の方が保護者のメールアドレスで登録してください。'],
    ],
  },
  CA: {
    ko: [
      ['privacy', '[필수] 이 소식을 보내기 위해 퍽 드리블 트레이너(ochodoit)가 내 이메일, 나라, 언어를 저장하는 데 동의합니다. 연락처는 개인정보 처리방침에 있어요.'],
      ['marketing', '[필수] 네, 퍽 드리블 트레이너(ochodoit)가 보내는 소식과 월간 챌린지, 지역 하키 혜택 이메일 수신에 동의합니다. 메일마다 있는 수신 거부 링크로 언제든 동의를 철회할 수 있어요.'],
      ['age', '[필수] 13세 이상입니다. 13세 미만 어린이는 보호자가 보호자 이메일로 신청해 주세요.'],
    ],
    ja: [
      ['privacy', '[必須] これらのお知らせを送るために、パックドリブルトレーナー（ochodoit）がメールアドレス、国、言語を保存することに同意します。連絡先はプライバシーポリシーに記載しています。'],
      ['marketing', '[必須] はい、パックドリブルトレーナー（ochodoit）からのお知らせ、今月のチャレンジ、地域のホッケー特典のメール受信に同意します。各メールの配信停止リンクから、いつでも同意を取り消せます。'],
      ['age', '[必須] 13歳以上です。13歳未満のお子さまは、保護者の方が保護者のメールアドレスで登録してください。'],
    ],
  },
  OTHER: {
    ko: [
      ['privacy', '[필수] 이 소식을 보내기 위해 퍽 드리블 트레이너가 내 이메일, 나라, 언어를 저장하는 데 동의합니다 (개인정보 처리방침 참고).'],
      ['marketing', '[필수] 네, 소식과 월간 챌린지, 지역 하키 혜택 이메일 수신에 동의합니다. 언제든 구독을 해지할 수 있어요.'],
      ['age', '[필수] 16세 이상이거나, 내 이메일로 신청하는 보호자입니다.'],
    ],
    ja: [
      ['privacy', '[必須] これらのお知らせを送るために、パックドリブルトレーナーがメールアドレス、国、言語を保存することに同意します（プライバシーポリシー参照）。'],
      ['marketing', '[必須] はい、お知らせ、今月のチャレンジ、地域のホッケー特典のメール受信に同意します。いつでも配信を停止できます。'],
      ['age', '[必須] 16歳以上、または自分のメールアドレスで登録する保護者です。'],
    ],
  },
};
/** 나라별 동의 문구 (항목은 그 나라 법, 글은 화면 언어 lang). 화면 언어가 원문 언어면 원문 그대로 */
export const consentFor = (country, lang) => {
  const cc = NEWS.ko.consent[country] ? country : 'OTHER';
  return lang === CONSENT_LANG[cc] ? NEWS.ko.consent[cc] : CONSENT_TR[cc][lang];
};

/** 칼럼 목록 페이지 */
export const COLUMNS_PAGE = {
  ko: { empty: '첫 칼럼을 준비하고 있어요.', nav: '칼럼', title: '아이스하키 칼럼: 스틱핸들링, 집 훈련, 유소년 하키 | 퍽 드리블 트레이너', description: '한국 하키 선수와 부모를 위해 쓴 아이스하키 칼럼. 집에서 하는 스틱핸들링 연습, 훈련 공간 만들기, 유소년 하키 시작하기.', h1: '아이스하키 칼럼', lead: '한국 선수와 부모를 위해 직접 조사해 쓴 글이에요.', updated: '업데이트', read: '분', cta: '게임 시작하기', answer: '핵심 답', toc: '목차', faq: '자주 묻는 질문', sources: '참고한 자료', related: '다른 칼럼', crumb: '칼럼' },
  en: { empty: 'Our first articles are on the way.', nav: 'Articles', title: 'Hockey Training Articles: Stick Handling & Off-Ice Training', description: 'Hockey training articles for players and parents in the USA and Canada: stick handling drills at home, off-ice training setups and practice plans.', h1: 'Hockey training articles', lead: 'Researched articles for hockey players and parents in the USA and Canada.', updated: 'Updated', read: 'min read', cta: 'Start playing', answer: 'Quick answer', toc: 'Contents', faq: 'FAQ', sources: 'Sources', related: 'More articles', crumb: 'Articles' },
  ja: { empty: '最初のコラムを準備しています。', nav: 'コラム', title: 'アイスホッケーコラム：陸上ハンドリング、自宅練習、子どものホッケー', description: '日本のプレーヤーと保護者のためのアイスホッケーコラム。自宅でできる陸上ハンドリング練習、練習スペースづくり、子どものホッケーの始め方。', h1: 'アイスホッケーコラム', lead: '日本の選手と保護者のために、調べて書いたコラムです。', updated: '更新', read: '分で読めます', cta: 'ゲームをはじめる', answer: 'ポイント', toc: '目次', faq: 'よくある質問', sources: '参考資料', related: 'ほかのコラム', crumb: 'コラム' },
};

/**
 * 이번 달 챌린지: 매달 1일에 다음 게임으로 (src/hub.js challengeMonth, 이 순서대로). 이름은 게임 이름(site-content GAMES).
 * 이번 달 팀 순위의 게임 목록(src/team-rank.js CHALLENGE_MODES)과 같아야 한다 (test/harness.html 'TR1' 검사)
 */
export const MONTHLY_MODES = ['arcade', 'quick', 'obstacle', 'wide', 'reaction', 'figure8'];

/**
 * 첫 화면 플레이 영상 (docs/video-seo-plan.md). 파일을 media/ 에 넣고 아래 값을 채우면 허브 맨 위 오른쪽에 영상과 VideoObject 구조화 데이터가 나가고,
 * 미리 해 보기(7가지 게임)는 바로 아래 어두운 띠('카메라 없이 먼저 해 보기')로 내려간다. 비워 두면 맨 위 오른쪽이 미리 해 보기.
 * 찍을 장면: 실제 거실, 바닥의 퍽 + 받침대의 휴대폰 화면이 한 화면에 (아이가 스틱으로 퍽을 움직이면 화면 속 퍽이 따라감).
 * 얼굴이 나오지 않게(발·스틱·퍽·화면만), 10~15초 반복, 소리 없음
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
