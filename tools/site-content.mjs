// 검색엔진·AI 검색용 사이트 내용 (한국어 / English / 日本語). tools/build-site.mjs 가 이 내용으로
// 첫 화면의 <head> 검색 정보, 영어·일본어 첫 화면(/en/, /ja/), 안내 페이지(가이드·게임·FAQ…), sitemap.xml, rss.xml, robots.txt, llms.txt, 404.html 을 만든다.
// 일본어 내용은 tools/site-content-ja.mjs 에 따로 두고 이 파일 끝에서 각 항목의 ja 로 붙인다 (영어와 같은 모양).
// 글 안의 표시: **굵게**, [글자](주소)
import { HOWTO } from './howto-content.mjs';
import { JERSEY } from './jersey-content.mjs';
import { REACTION } from './reaction-content.mjs';
import { JA } from './site-content-ja.mjs';
import { appCheckSiteKey } from '../src/firebase-config.js';

// App Check 사이트 키를 넣으면 (src/firebase-config.js) 개인정보 처리방침 수탁자 목록에 reCAPTCHA 가 저절로 들어간다
export const RECAPTCHA_NOTE = appCheckSiteKey
  ? { ko: ', reCAPTCHA v3와 App Check(자동 가입과 스팸 막기: 기기와 브라우저 정보, 화면 사용 신호)', en: ', reCAPTCHA v3 and App Check (blocking automated sign-ups and spam: device and browser details and page interaction signals)', ja: '、reCAPTCHA v3・App Check（自動登録・スパム対策：端末・ブラウザの情報と画面操作の信号）' }
  : { ko: '', en: '', ja: '' };

export const SITE = 'https://puck-trainer.com';

/**
 * 페이지마다 내용을 마지막으로 크게 바꾼 날 (YYYY-MM-DD). sitemap.xml 의 <lastmod>, rss.xml 의 <pubDate> 로 나간다.
 * 네이버·구글·Bing 이 바뀐 페이지를 먼저 다시 가져가게 하는 값이라, 페이지 내용을 바꾸면 이 날짜도 고친다. '' = 첫 화면
 */
export const UPDATED = { '': '2026-12-29', play: '2026-12-29', columns: '2026-12-16', news: '2026-12-06', howto: '2026-12-23', jersey: '2026-12-25', reaction: '2027-01-02', guide: '2026-12-24', games: '2026-12-26', faq: '2027-01-03', compare: '2026-12-26', privacy: '2027-01-03' };

/** 검색엔진 소유 확인 (공개되는 값). 구글 서치 콘솔·Bing 웹마스터 도구·Daum 웹마스터도구·네이버 서치어드바이저에서 받은 값 */
export const VERIFY = {
  google: 'YQj_GaA3rFU0ha0gGZaFWCM3gz7MWWwLLTVLIjkQLMc',
  googleFile: 'google3d8a4c89a20c8fb9.html',
  bing: '5A21EE30137A77A9FB261F99EBCD09D8',
  daum: '2a90e4900ea9850f536e1fbee212b3a96ca117ff59274184d3770aa761f940f3:1A5u7eMXIdHic+ydal5Maw==', // robots.txt 맨 아래 #DaumWebMasterTool 줄
  naver: '0de5cc3fe08b89ef1da144a4243a24b07efd574f', // 네이버 서치어드바이저 (첫 화면 meta 태그)
  // IndexNow 키 (공개되는 값, 우리가 만든 임의의 32자). 사이트 루트의 <키>.txt 로 소유를 증명하고,
  // 배포 뒤 tools/indexnow.mjs 가 이 키로 바뀐 페이지를 네이버·Bing 에 알린다. 바꾸면 이전 키 파일은 더 이상 배포되지 않는다
  indexnow: 'adc596214f1816d3cd9de83acad9a56b',
};

/** 공식 프로필: 인스타그램(운영자 화면의 게스트 안내에 설정된 계정)과 소스 저장소. Organization sameAs 로 나간다 */
export const SAME_AS = ['https://www.instagram.com/puck_trainer/'];

/** 한 줄 정의 — 첫 화면·안내 페이지 아래(바닥글)·구조화 데이터·llms.txt 에 똑같이 쓴다 (AI 검색이 인용하기 쉽게).
 *  안내 페이지 맨 위에는 쓰지 않는다: 페이지마다 같은 소개로 시작하면 찍어 낸 글처럼 보이므로, 도입(lead)은 그 페이지에 온 이유에 바로 답한다 */
export const DEF = {
  ko: '퍽 드리블 트레이너는 휴대폰, 아이패드, 노트북 카메라로 퍽과 스틱을 인식해, 집에서 아이스하키 스틱핸들링을 훈련하는 무료 웹 게임입니다. 앱 설치 없이 브라우저에서 바로 시작합니다.',
  en: 'Puck Dribble Trainer is a free web game that uses the camera on your phone, iPad or laptop to track your puck and stick, so you can train ice hockey stickhandling at home. There is no app to install: it runs in the browser.',
};

export const NAME = { ko: '퍽 드리블 트레이너', en: 'Puck Dribble Trainer' };

/** 첫 화면 (게임) */
export const HOME = {
  ko: {
    title: '퍽 드리블 트레이너: 카메라로 하는 하키 스틱핸들링 훈련 게임',
    description: '카메라가 퍽을 따라가는 무료 하키 스틱핸들링 게임. 앱 설치 없이 휴대폰, 아이패드, 노트북에서 14가지 게임으로 집에서 연습하세요.',
    ogTitle: '퍽 드리블 트레이너: 집에서 하는 하키 스틱핸들링 게임',
  },
  // 미국·캐나다 검색어는 'stick handling'(띄어 씀)이 많다 (서치 콘솔: stick handling trainer game, stick handling game …) — 두 표기를 함께
  en: {
    title: 'Puck Dribble Trainer: Free Hockey Stick Handling Game at Home',
    description: 'Free hockey stickhandling training app in your browser: your phone, iPad or laptop camera tracks a real puck or ball. 14 stick handling games, no download.',
    ogTitle: 'Puck Dribble Trainer: free stickhandling games at home',
  },
};

/** 게임 목록 1 (카메라 없이 체험하기에도 나오는 게임). 글에서는 나누어 세지 않는다: 전체 수와 코스 수만 (2026-12-16 사용자 결정). 나머지는 아래 COURSE_GAMES */
export const GAMES = [
  { id: 'arcade',
    ko: { name: '아케이드', what: '내려오는 빨간 퍽을 좌우로 피하며 코인을 모읍니다. 방향을 바꿀 때마다(터치) 점수가 올라요. 1분, 3분, 5분.', skills: '좌우 스틱핸들링, 퍽을 다루면서 주변 보기, 순간 판단' },
    en: { name: 'Arcade', what: 'Move your puck left and right to dodge the red pucks and collect coins. Every change of direction (a touch) scores. 1, 3 or 5 minutes.', skills: 'Side-to-side stickhandling, seeing the play while handling the puck, quick decisions' } },
  { id: 'wide',
    ko: { name: '와이드 드리블', what: '좌우 끝까지 넓게 움직이는 훈련 3가지를 이어서 합니다. 바닥에 그려진 파란 구역에 퍽이 들어가면 인정돼요.', skills: '넓은 스틱핸들링(와이드 핸들링), 팔 뻗기, 리듬' },
    en: { name: 'Wide Dribble', what: 'Three drills in a row that take the puck all the way to each side. A touch counts when the puck enters a blue zone drawn on your floor.', skills: 'Wide stickhandling, reach, rhythm' } },
  { id: 'figure8',
    ko: { name: '8자 드리블', what: '두 콘 사이를 8자로 돌며 게이트를 통과합니다. 먼저 돌 콘과 방향은 직접 골라요.', skills: '포핸드와 백핸드 전환, 퍽 보호, 돌면서 퍽 유지' },
    en: { name: 'Figure 8', what: 'Take the puck through the gates in a figure 8 around two cones. You pick the first cone and the direction.', skills: 'Forehand–backhand transitions, protecting the puck, keeping control through turns' } },
  { id: 'quick',
    ko: { name: '퀵 핸즈', what: '오른쪽 → 앞쪽 → 왼쪽. 세 구역에서 차례로 퍽을 최대한 빠르게 좌우로 움직여요. 고른 시간(1분, 3분, 5분)을 세 구역이 똑같이 나눠 써요.', skills: '손목 속도, 부드러운 손(소프트 핸즈), 짧은 터치' },
    en: { name: 'Quick Hands', what: 'Right, far front, then left. In each of three boxes, move the puck side to side as fast as you can. The time you pick (1, 3 or 5 minutes) is split evenly between the three boxes.', skills: 'Wrist speed, soft hands, short touches' } },
  { id: 'reaction',
    ko: { name: '반응 타겟', what: '아무 데나 나타나는 타겟으로 최대한 빨리 퍽을 가져갑니다. 점수는 반응 속도에 비례해요. 타겟이 나온 뒤 0.1초 안에 출발하면 가장 높고, 0.1초 늦을 때마다 줄어듭니다. 반응 시간과 이동 시간을 따로 잽니다.', skills: '반응 속도, 첫 터치, 방향 전환' },
    en: { name: 'Reaction Target', what: 'Get the puck to targets that pop up anywhere, as fast as you can. Points follow your reaction speed: starting within 0.1s of a target appearing scores the most, and each 0.1s later scores less. Reaction time and travel time are timed separately.', skills: 'Reaction speed, first touch, changing direction' } },
  { id: 'free',
    ko: { name: '자유 연습', what: '번호 포인트로 나만의 코스를 만들고 한 바퀴마다 시간을 잽니다. 코스를 커뮤니티에 공유해 기록을 겨뤄요.', skills: '코치가 원하는 드릴 그대로, 반복 기록' },
    en: { name: 'Free Practice', what: 'Build your own course with numbered points and time every lap. Share it in the community and race other players.', skills: 'Any drill a coach wants, timed repetitions' } },
];

/** 게임 목록 2 (src/game.js COURSE_MODES 와 같은 이름과 설명. 능력별 코스로 이어서 하거나 하나씩. 랭킹에는 넣지 않는다) */
export const COURSE_GAMES = [
  { id: 'shuttle', ability: 'speed', ko: { name: '좁은 왕복', what: '가운데 가까운 두 구역을 최대한 빠르게 오가요.' }, en: { name: 'Quick Shuttle', what: 'Go back and forth between two zones near the center as fast as you can.' }, ja: { name: '狭い往復', what: '真ん中に近い2つのゾーンをできるだけ速く往復します。' } },
  { id: 'signal', ability: 'react', ko: { name: '신호 출발', what: '가운데 원에서 기다리다 파란 신호가 뜨면 바로 출발.' }, en: { name: 'Go Signal', what: 'Wait in the center circle and go as soon as the blue signal appears.' }, ja: { name: 'シグナルスタート', what: '真ん中の円で待ち、青い合図が出たらすぐ出発。' } },
  { id: 'choice', ability: 'react', ko: { name: '진짜 타겟', what: '가운데 흰 점이 있는 파란 타겟만 찍어요. 닮은 가짜는 건드리지 마세요.' }, en: { name: 'Pick the Target', what: 'Hit only the blue targets with a white center dot. Leave the look-alikes alone.' }, ja: { name: '本物だけタッチ', what: '中心に白い点がある青いターゲットだけタッチ。似たニセモノには触れないで。' } },
  { id: 'figure8v', ability: 'control', ko: { name: '세로 8자', what: '앞뒤로 놓인 두 콘을 8자로 돌아요.' }, en: { name: 'Vertical 8', what: 'Take the puck in a figure 8 around two cones set front and back.' }, ja: { name: '縦の8の字', what: '前後に置いた2つのコーンを8の字に回ります。' } },
  { id: 'shape', ability: 'control', ko: { name: '모양 따라가기', what: '삼각형, V자, L자, 네모 순서로 점을 이어요.' }, en: { name: 'Shape Trace', what: 'Connect the dots: triangle, V, L, then square.' }, ja: { name: '形なぞり', what: '三角、V字、L字、四角の順に点をつなぎます。' } },
  { id: 'widths', ability: 'wide', ko: { name: '네 가지 폭', what: '좌우 폭을 네 단계로 넓혀 가요.' }, en: { name: 'Four Widths', what: 'Widen your side-to-side reach in four steps.' }, ja: { name: '4つの幅', what: '左右の幅を4段階で広げます。' } },
  { id: 'n2w', ability: 'wide', ko: { name: '좁게 넓게', what: '똑딱 박자에 맞춰 가운데에서 좁게 세 번, 끝까지 넓게 한 번.' }, en: { name: 'Narrow to Wide', what: 'On the tick: three narrow touches in the center, then one all the way wide.' }, ja: { name: '小さく大きく', what: 'カチカチのテンポに合わせて、真ん中で狭く3回、端まで広く1回。' } },
  { id: 'collect', ability: 'sense', ko: { name: '코인 모으기', what: '천천히 오는 빨간 퍽을 피하며 노란 코인을 모아요.' }, en: { name: 'Coin Run', what: 'Collect yellow coins while dodging slow red pucks.' }, ja: { name: 'コイン集め', what: 'ゆっくり来る赤いパックをよけながら黄色いコインを集めます。' } },
];

/** 안내 페이지. sections: [h2, 블록...] 블록 = 'p 글' | ['ul', [...]] | ['ol', [...]] */
export const PAGES = [
  // 처음 준비하기: 가진 기기마다 영상과 그림 순서 (tools/build-site.mjs howtoPage)
  { slug: 'howto', ko: HOWTO.ko, en: HOWTO.en, ja: HOWTO.ja },
  // 내 유니폼 만들기: 카메라 없이 휴대폰에서도 (tools/build-site.mjs jerseyPage)
  { slug: 'jersey', ko: JERSEY.ko, en: JERSEY.en, ja: JERSEY.ja },
  // 하키 반응속도 테스트: 카메라 없이 20초 (tools/build-site.mjs reactionPage)
  { slug: 'reaction', ko: REACTION.ko, en: REACTION.en, ja: REACTION.ja },
  {
    slug: 'guide',
    // 사용 가이드는 디자인된 한 장짜리 안내로 그린다 (tools/build-site.mjs guidePage). 글은 짧게, 자세한 내용은 펼쳐 보기
    ko: {
      nav: '사용 가이드',
      title: '집에서 하는 하키 스틱핸들링 훈련 가이드 | 퍽 드리블 트레이너',
      description: '휴대폰 카메라와 퍽 하나로 집에서 스틱핸들링 훈련하기. 카메라 높이, 퍽 색, 큰 화면 연결, 하루 15분 루틴까지 안내합니다.',
      h1: '집에서 하는 하키 스틱핸들링 훈련 가이드',
      lead: '카메라가 바닥을 비추도록 세우고, 화면의 네 모서리를 연습할 바닥에 맞춰요. 퍽, 그다음 스틱 날을 가운데 원에 3초씩 두면 등록이 끝나요. [그림과 영상으로 따라 하기](/howto/)',
      // 맨 위 두 갈래: [제목, 한 줄, 가는 곳(섹션 id)]
      paths: [['처음 준비', '5분이면 끝나요', 'setup'], ['퍽이 잘 안 잡혀요', '대부분 카메라 높이나 퍽 색 문제예요', 'camera']],
      howto: { name: '퍽 드리블 트레이너 처음 준비', steps: ['기기 세우기', '카메라 켜기', '바닥 맞추기', '퍽과 스틱 등록', '움직여 보기', '게임 시작'] },
      guide: {
        toc: '목차',
        glance: { id: 'glance', toc: '한눈에 보기', title: '한눈에 보기',
          steps: [['camera', '세우기', '1~1.5m, 비스듬히~바로 위에서'], ['area', '바닥 맞추기', '네 모서리를 바닥에'], ['circle', '퍽과 스틱 등록', '원에 3초씩 두기'], ['play', '시작', '게임을 고르고 원에 3초']],
          rulesTitle: '꼭 지킬 3가지',
          rules: [['1~1.5m', '카메라 높이 (최소 80cm)'], ['퍽 ≠ 바닥', '바닥과 확실히 다른 색 퍽'], ['네 모서리', '바닥 맞추기 (카메라를 옮기면 다시)']] },
        camera: { id: 'camera', toc: '카메라 위치', title: '카메라 위치',
          lead: '바닥을 위에서 내려다볼수록 퍽 위치가 정확합니다. 비스듬히 내려다봐도 되고, 거치대로 바로 위에서 바닥만 보이게 둬도 됩니다.',
          art: { height: '1~1.5m', min: '최소 80cm', tilt: '아래로 비스듬히', area: '게임 판', you: '선수' },
          artLabel: '카메라를 1~1.5m 높이의 삼각대에 두고 아래로 비스듬히 게임 판을 내려다보게 한 그림',
          chart: { title: '카메라 높이별 위치 오차', note: '실제 방이 아니라 컴퓨터로 만든 3D 장면에서 잰 평균 오차 (2m×1.5m 바닥, 실제 크기 퍽, 2026년 11월)', unit: 'cm', best: '추천',
            rows: [['2.2m', 1.2], ['1.6m', 2.1, null, true], ['1.2m', 3.4, null, true], ['80cm', 5.6], ['50cm', null, '먼 쪽에서 놓침'], ['25cm', null, '추적 실패']] },
          points: [
            '**1~1.5m**, 최소 80cm. 게임 판이 화면 세로의 **1/3 이상** 보이게 아래로 기울이세요.',
            '**비스듬히부터 바로 위까지 모두 됩니다.** 삼각대나 선반에 세워 비스듬히 내려다보거나, 오버헤드 거치대(가로 팔이 달린 삼각대 등)로 바로 위에서 바닥만 보이게 두세요. 바로 위에서 보면 먼 쪽이 납작해지지 않아 퍽을 덜 놓칩니다.',
            '**너무 낮으면 인식이 어렵습니다.** 바닥에 내려놓으면 먼 쪽 바닥이 납작해져 퍽을 놓칩니다.',
            '노트북은 의자나 상자 위에 올려 카메라를 **80cm 이상**에 두세요.',
            '카메라를 옮기면 **‘바닥 맞추기’ 버튼으로 다시 맞추기.** 역광은 피하고 바닥을 고르게 밝게.',
          ],
          tv: { title: 'TV를 보며 할 때 (화면을 가리지 않게)', items: [
            '**TV 위 가운데가 가장 좋아요.** 높고 정면이라 정확합니다(컴퓨터로 만든 장면에서 1.6m일 때 오차 약 2cm).',
            '**TV 옆도 괜찮아요.** 네 모서리만 맞추면 정면과 거의 같습니다. 옆으로 45°는 넘기지 마세요.',
            '옆에 둘 때는 게임 판의 **‘앞’ 두 모서리를 TV 쪽 바닥 끝**에 맞추세요.',
            '**4/4 움직여 보기**가 끝나면 카메라 높이가 괜찮은지 알려 줍니다.',
          ] } },
        puck: { id: 'puck', toc: '퍽 고르기', title: '퍽 고르기',
          lead: '바닥과 색이 확실히 다를수록 정확하게 인식합니다.',
          cards: [
            [{ floor: 'light', puck: 'black', ok: true }, '흰 바닥 + 검정'],
            [{ floor: 'light', puck: 'orange', ok: true }, '흰 바닥 + 주황이나 빨강'],
            [{ floor: 'dark', puck: 'white', ok: true }, '어두운 매트 + 흰색이나 형광'],
            [{ floor: 'light', puck: 'twotone', ok: true }, '두 가지 색 퍽'],
            [{ floor: 'light', puck: 'white', ok: false }, '흰 바닥 + 흰 퍽'],
            [{ floor: 'light', puck: 'rainbow', ok: false }, '여러 색 공 (아직)'],
          ],
          note: '스케이트나 신발과도 다른 색이면 더 좋습니다. 스틱 블레이드에는 퍽과도 바닥과도 다른 색(주황이나 파랑) 테이프를 감으세요.',
          floors: { title: '바닥별 추천 (흰 바닥이 아니어도 됩니다)', note: '실제 바닥이 아니라 컴퓨터로 그린 바닥 화면에서 24곳으로 옮기며 시험한 결과 (2026년 11월, 검정 퍽 / 주황 공)', items: [
            ['장판이나 마루', '검정과 색 공 모두 OK', '24/24, 24/24', true],
            ['차고지 콘크리트', '주황이나 형광 공 추천. 검정은 기름 얼룩이나 줄눈과 헷갈림', '9/24, 24/24', false],
            ['옥상이나 야외 햇빛', '주황이나 형광 공 추천. 검정은 몸 그림자와 헷갈림', '0/24, 24/24', false],
            ['거친 바닥 전체', '스트리트 하키 공이나 롤러용 퍽이 잘 굴러가고 스틱도 덜 닳아요', '', true],
          ] } },
        screens: { id: 'screens', toc: '큰 화면 연결', title: '기기와 큰 화면 연결 (추천순)',
          lead: '카메라와 화면을 따로 두고, 선으로 연결할수록 좋습니다.',
          howLabel: '연결 방법',
          options: [
            [['laptop', 'webcam', 'tv'], '노트북 + USB 웹캠 + HDMI', '가장 추천', '인식이 가장 정확하고 지연이 거의 없음',
              '웹캠을 USB로 꽂고(필요하면 USB 연장선) 삼각대나 선반에 1~1.5m로 세웁니다. 노트북과 TV를 HDMI 케이블로 연결합니다(맥은 USB-C→HDMI 어댑터). 윈도우는 Win+P로 ‘복제’, 맥은 디스플레이 설정에서 ‘미러링’. 앱의 설정 > 카메라에서 USB 웹캠을 고르고, F 키로 전체 화면.'],
            [['phone', 'cable', 'tv'], '휴대폰이나 아이패드 + HDMI 유선', '추천', '화질이 좋고 지연이 적음',
              '아이폰과 아이패드: 라이트닝 디지털 AV 어댑터(라이트닝 모델) 또는 USB-C→HDMI 어댑터(USB-C 모델, 아이폰 15 이후). 안드로이드: USB-C→HDMI 어댑터. 영상 출력을 지원하는 기종만 됩니다(삼성 갤럭시 S, 노트, 탭 S 시리즈 등, 설명서에서 ‘영상 출력’이나 ‘DeX’ 확인). 3~5m HDMI 케이블과 충전 포트가 있는 어댑터를 쓰면 휴대폰을 1~1.5m 높이에 둘 수 있습니다.'],
            [['phone', 'wifi', 'tv'], '휴대폰이나 아이패드 + 무선 미러링', '간편', '선이 없지만 0.1~0.3초 늦게 보일 수 있음',
              '아이폰과 아이패드: 제어 센터 > ‘화면 미러링’ > Apple TV 또는 AirPlay 지원 TV(최근 삼성, LG 등), 맥(macOS Monterey 이후)도 됩니다. 안드로이드: 빠른 설정의 ‘Smart View’(삼성) 또는 ‘화면 전송’(크롬캐스트, 구글 TV, 미라캐스트 TV). 윈도우 노트북은 ‘이 PC로 프로젝션’(무선 디스플레이)으로 받습니다. 같은 Wi-Fi(가능하면 5GHz)에 연결하세요.'],
            [['laptop', 'cable', 'tv'], '노트북 내장 카메라 + HDMI로 TV', '', '큰 화면은 편하지만 인식은 가장 불리',
              '내장 카메라는 아래로 기울이기 어렵고 화질이 낮습니다. 노트북을 의자나 상자 위에 올려 카메라를 80cm 이상에 두고 화면을 젖혀 바닥이 크게 보이게 하세요. TV에 연결하면 고개를 들고 보기 편합니다. 가능하면 1번처럼 USB 웹캠을 따로 세우세요.'],
            [['tablet'], '아이패드나 태블릿 단독', '', '연결 없이 바로 되지만 화면 보기는 불편',
              '카메라가 바닥을 보게 아래로 기울이면 화면도 함께 아래를 향해, 서서 플레이하면 화면이 비스듬하고 작게 보입니다. 처음 준비와 가벼운 연습에 좋고, 제대로 할 때는 2번이나 3번처럼 TV에 연결하세요. 단독으로 할 때는 1m 이상 높이에서, 게임 판이 화면 세로의 1/3쯤 보일 만큼만 기울이세요.'],
            [['phone'], '휴대폰 단독', '', '처음 준비와 짧은 연습용, 플레이 중 보기 어려움',
              '화면이 작고 바닥 쪽으로 기울어 플레이하면서 보기는 어렵습니다. 처음 준비(바닥 맞추기와 퍽 등록)와 짧은 연습에 쓰고, 플레이는 TV에 연결해서 하세요. 가로로 두세요.'],
          ],
          tips: ['TV를 보며 할 때는 화질 좋은 **후면 카메라**도 OK (좌우가 반대면 설정의 거울 모드)', '**충전기**를 꽂고 하세요', 'TV는 **게임 모드**로', '카메라나 화면을 옮기면 **바닥 다시**'] },
        setup: { id: 'setup', toc: '처음 준비', title: '처음 준비 (5분)',
          steps: [
            '**기기 세우기**: 1~1.5m 높이에서 바닥을 비스듬히 내려다보게 세우거나, 거치대로 바로 위에서 바닥만 보이게 둡니다.',
            '**카메라 켜기**: [게임 화면](/play/)의 ‘이 기기 카메라로 시작’을 누르고 카메라를 허용합니다.',
            '**1/4 바닥 맞추기**: 네 점을 끌어 바닥 모서리에 맞추고 ‘완료’를 누릅니다. 조금 달라도 괜찮고 매트가 없어도 됩니다.',
            '**2/4 퍽 등록, 3/4 스틱 등록**: 누를 것이 없습니다. 퍽을 가운데 원에 3초 두면 색과 크기를 익혀요. 퍽을 원 밖으로 빼고, 이번엔 스틱 날(테이프 감은 곳)을 원에 3초 두면 그 테이프만 스틱으로 읽습니다. 원을 비울 때까지 기다리니 천천히 하세요. 다른 물건이 등록됐으면 ‘다시 등록하기’를 누르세요.',
            '**4/4 움직여 보기**: 노란 원 네 곳에 퍽을 가져가 봅니다. 끝나면 카메라 높이가 괜찮은지, 퍽, 스틱, 바닥이 잘 구분되는지 알려 주고, 고칠 것(조명, 퍽 색, 스틱 테이프)이 있으면 짚어 줍니다.',
            '**게임 시작**: 게임, 시간, 난이도를 고르고 퍽을 원에 3초 두면 손대지 않고 시작합니다.',
          ] },
        routine: { id: 'routine', toc: '15분 루틴', title: '15분 훈련 루틴', lead: '주 3~4회, 짧게 자주 하는 것이 좋습니다.', unit: '분',
          items: [['와이드 드리블', 3, '좌우 끝까지 넓게 몸 풀기'], ['8자 드리블', 3, '방향을 바꿔 가며'], ['퀵 핸즈', 2, '박스 안에서 짧고 빠르게'], ['반응 타겟', 2, '보이는 순간 출발'], ['아케이드', 5, '퍽을 다루며 화면 전체 보기']] },
        headsup: { id: 'headsup', toc: '헤드업', title: '고개 들고 하기 (헤드업)',
          text: '설정의 **‘내 퍽 투명도’**를 조금씩 올리면 화면 속 내 퍽이 흐려지고, 100%에서는 손의 감각만으로 목표에 들어가야 합니다. 모드 화면의 **‘투명 모드’**는 기록이 따로 집계되는 도전입니다.' },
        cautions: { id: 'cautions', toc: '주의사항', title: '주의사항',
          items: [
            ['color', '퍽 색 ≠ 바닥 색', '비슷한 색이면 인식이 흔들립니다.'],
            ['skate', '같은 색 스케이트', '잠깐 닿는 건 괜찮지만, 1.5초 넘게 붙어 있거나 밑에 깔리면 놓칠 수 있어요.'],
            ['objects', '게임 판 안 물건', '퍽과 같은 색 물건(신발, 물병, 테이프)은 치우세요.'],
            ['stick', '스틱이 퍽을 덮으면', '최대 1.5초 흐리게 남고 그동안 판정은 하지 않습니다. 스틱 색을 등록하면 블레이드로 이어 줍니다.'],
            ['lift', '퍽을 들어 올리면', '잠시 뒤 사라지고, 다시 게임 판에 놓으면 바로 잡힙니다.'],
            ['safety', '안전', '가구나 유리에서 떨어져, 미끄럽지 않은 바닥에서 하세요.'],
          ] },
        help: { id: 'help', toc: '등록과 설정 도움말', title: '등록과 설정 도움말',
          items: [
            ['퍽 다시 등록', '퍽을 바꿨거나 조명이 크게 바뀌었으면 ‘퍽과 스틱 등록’에서 ‘원 안에 3초’로 다시 등록하세요. ‘퍽으로 볼 색 범위’도 자동으로 다시 맞춰집니다.'],
            ['터치로 지정', '‘퍽과 스틱 등록’의 ‘터치로 지정’을 누르면 어느 게임에서든 카메라 영상이 보이고 게임은 멈춥니다. 퍽 근처를 눌러도 가장 가까운 물체에 붙습니다. 취소는 Esc.'],
            ['작은 퍽', '퍽이 화면에서 아주 작게 보이면 등록할 때 인식 해상도가 자동으로 ‘최고(400)’가 됩니다.'],
            ['인식 세부 조정', '퍽을 등록하고 4/4 움직여 보기를 마치면 이 집의 바닥, 조명, 카메라에 맞춰 자동으로 정해져 보통은 손댈 필요가 없어요. 조명을 바꿨으면 설정의 ‘지금 영상으로 자동 맞추기’를 누르세요. 설정에서 펼치면 실시간 미리보기가 나옵니다. 빨강이 퍽, 초록이 스틱입니다. 퍽만 빨가면 그대로 두세요. 퍽이 덜 칠해지면 ‘퍽으로 볼 색 범위’를 올리고, 신발이나 그림자까지 빨개지면 내립니다. 미리보기는 설정 창 안에만 보입니다.'],
            ['게임 고르기 창에서 설정', '게임 고르기 창 오른쪽 위 ‘설정’으로 바로 열고, 닫으면 게임 고르기 창으로 돌아옵니다.'],
            ['카메라가 막혀 있으면', '주소창 왼쪽의 자물쇠(카메라) 아이콘에서 ‘허용’으로 바꾼 뒤 새로 고침합니다.'],
            ['흰 바닥이나 선이 없다면', '장판이나 콘크리트도 됩니다(퍽 고르기의 바닥별 추천 참고). 선이 없으면 모서리 네 곳에 테이프나 동전을 놓고 바닥을 맞추세요. 한 번 맞추면 선 없이도 플레이됩니다. 노트북 웹캠 앞이라면 네 모서리를 화면 끝까지 끌어 두어도 됩니다.'],
          ] },
      },
    },
    en: {
      nav: 'Setup guide',
      title: 'How to Train Hockey Stickhandling at Home | Puck Dribble Trainer',
      description: 'Practice hockey stickhandling at home with a phone camera and a puck: camera height, puck color, big screens, first setup and a 15-minute routine.',
      h1: 'How to train hockey stickhandling at home',
      lead: 'Position your camera so it looks down at the floor, then mark your practice area by dragging the four corners on screen. Place the puck, then the stick blade, in the center circle, hold for 3 seconds each, and you are registered. [Follow along in pictures and video](/en/howto/)',
      paths: [['First setup', 'Done in about 5 minutes', 'setup'], ['The puck isn’t tracked well', 'Usually the camera height or the puck color', 'camera']],
      howto: { name: 'Set up Puck Dribble Trainer', steps: ['Stand the device up', 'Turn on the camera', 'Fit the floor', 'Register puck and stick', 'Test move', 'Start a game'] },
      guide: {
        toc: 'Contents',
        glance: { id: 'glance', toc: 'At a glance', title: 'At a glance',
          steps: [['camera', 'Stand it up', '1–1.5 m high, angled or straight down'], ['area', 'Fit the floor', 'Drag the four corners onto the floor'], ['circle', 'Register puck and stick', 'Hold in the circle, 3 s each'], ['play', 'Start', 'Pick a game, 3 s in the circle']],
          rulesTitle: 'The 3 rules',
          rules: [['1–1.5 m', 'Camera height (at least 80 cm)'], ['Puck ≠ floor', 'A puck that clearly differs from the floor'], ['4 corners', 'Fit the floor area (again if the camera moves)']] },
        camera: { id: 'camera', toc: 'Camera position', title: 'Camera position',
          lead: 'The more the camera looks down on the floor, the more accurate the puck position. An angled view works, and so does a stand that looks straight down so the camera sees only the floor.',
          art: { height: '1–1.5 m', min: 'at least 80 cm', tilt: 'tilted down', area: 'Play area', you: 'Player' },
          artLabel: 'A camera on a tripod 1–1.5 m high, tilted down at the play area',
          chart: { title: 'Position error by camera height', note: 'Average error in a computer-made 3D scene, not a real room (2 m × 1.5 m floor, real-size puck, November 2026)', unit: 'cm', best: 'best',
            rows: [['2.2 m', 1.2], ['1.6 m', 2.1, null, true], ['1.2 m', 3.4, null, true], ['80 cm', 5.6], ['50 cm', null, 'lost on far side'], ['25 cm', null, 'tracking fails']] },
          points: [
            '**1–1.5 m**, at least 80 cm. Tilt it down so the floor area fills **a third of the screen height** or more.',
            '**Anything from an angle to straight down works.** Stand it on a tripod or shelf looking down at an angle, or use an overhead stand (such as a tripod with a horizontal arm) so it sees only the floor from straight above. From above the far side is not squashed, so the puck is lost less often.',
            '**Too low makes tracking hard.** On the floor, the far side looks squashed flat and the puck gets lost.',
            'Put a laptop on a chair or a box so its camera is **at least 80 cm** high.',
            'If you move the camera, **fit the floor again** with the Fit the floor button. Avoid backlight and light the floor evenly.',
          ],
          tv: { title: 'Playing in front of a TV (without blocking it)', items: [
            '**On top of the TV, centered, is best**: high and straight on (about 2 cm off at 1.6 m in a computer-made scene).',
            '**Beside the TV works too.** Once the four corners are fitted, it is almost as accurate. Stay within 45° to the side.',
            'Beside the TV, put the play area’s **two “front” corners on the floor edge nearest the TV**.',
            'After the **4/4 test move**, the app tells you if the camera height is right.',
          ] } },
        puck: { id: 'puck', toc: 'Picking a puck', title: 'Picking a puck',
          lead: 'The more the puck color differs from the floor, the more accurately it is tracked.',
          cards: [
            [{ floor: 'light', puck: 'black', ok: true }, 'White floor + black'],
            [{ floor: 'light', puck: 'orange', ok: true }, 'White floor + orange or red'],
            [{ floor: 'dark', puck: 'white', ok: true }, 'Dark mat + white or neon'],
            [{ floor: 'light', puck: 'twotone', ok: true }, 'Two-tone puck'],
            [{ floor: 'light', puck: 'white', ok: false }, 'White floor + white puck'],
            [{ floor: 'light', puck: 'rainbow', ok: false }, 'Multi-colored ball (not yet)'],
          ],
          note: 'A color that also differs from your skates and shoes is even better. Wrap the stick blade in tape that differs from the puck and the floor (orange, blue).',
          floors: { title: 'By floor type (no white floor needed)', note: 'Tested on computer-drawn floors, not real ones, over 24 positions (November 2026, black puck / orange ball)', items: [
            ['Vinyl or wood', 'Black or colored balls both work', '24/24, 24/24', true],
            ['Garage concrete', 'Use an orange or neon ball. Black gets mixed up with oil stains and joints', '9/24, 24/24', false],
            ['Rooftop or outdoors in sun', 'Use an orange or neon ball. Black gets mixed up with your shadow', '0/24, 24/24', false],
            ['Any rough floor', 'A street hockey ball or a roller puck rolls better and wears the stick less', '', true],
          ] } },
        screens: { id: 'screens', toc: 'Big screens', title: 'Devices and big screens (best first)',
          lead: 'Keep the camera and the screen apart, and use a cable when you can.',
          howLabel: 'How to connect',
          options: [
            [['laptop', 'webcam', 'tv'], 'Laptop + USB webcam + HDMI', 'Best', 'Most accurate tracking, almost no delay',
              'Plug the webcam into USB (with an extension if needed) and stand it on a tripod or shelf at 1–1.5 m. Connect the laptop to the TV with HDMI (a USB-C to HDMI adapter on a Mac). Press Win+P and choose Duplicate on Windows, or Mirror in display settings on a Mac. Pick the USB webcam in Settings > Camera and press F for full screen.'],
            [['phone', 'cable', 'tv'], 'Phone or iPad + HDMI cable', 'Great', 'Sharp camera, low delay',
              'iPhone and iPad: the Lightning Digital AV Adapter (Lightning models) or a USB-C to HDMI adapter (USB-C models, iPhone 15 and later). Android: a USB-C to HDMI adapter, only on phones with video output (some Samsung Galaxy S, Note and Tab S models, for example; look for “video output” or “DeX” in the manual). A 3–5 m HDMI cable and an adapter with a charging port let the phone sit 1–1.5 m high.'],
            [['phone', 'wifi', 'tv'], 'Phone or iPad + wireless mirroring', 'Easy', 'No cables, but may lag 0.1–0.3 s',
              'iPhone and iPad: Control Center > Screen Mirroring > an Apple TV or an AirPlay TV (recent Samsung, LG and others); a Mac with macOS Monterey or later works too. Android: Smart View (Samsung) or Cast screen (Chromecast, Google TV, Miracast TVs) in Quick Settings. A Windows laptop receives it with Projecting to this PC (Wireless Display). Keep both on the same Wi-Fi, 5 GHz if possible.'],
            [['laptop', 'cable', 'tv'], 'Laptop built-in camera + HDMI to a TV', '', 'Big screen is comfortable, but hardest for tracking',
              'Built-in cameras can barely tilt down and have lower quality. Put the laptop on a chair or a box so the camera is at least 80 cm high and tilt the screen back so the floor looks large. Connecting a TV lets you watch with your head up. A separate USB webcam, as in option 1, is better if you can.'],
            [['tablet'], 'iPad or tablet on its own', '', 'No connecting, but the screen is awkward to watch',
              'Tilting it so the camera sees the floor tilts the screen down too, so standing players see it small and at an angle. Good for setting up and light practice; for real play connect a TV as in options 2 and 3. On its own, put it at least 1 m high and tilt it only enough for the play area to fill about a third of the screen height.'],
            [['phone'], 'Phone on its own', '', 'For setup and short practice, hard to watch while playing',
              'The screen is small and tilted toward the floor, so it is hard to watch while playing. Use it for setting up (area and puck) and short practice, and connect a TV to play. Turn it sideways.'],
          ],
          tips: ['Watching a TV? The sharper **rear camera** works too (mirror mode in Settings if left and right feel swapped)', 'Keep it **charging**', 'Turn on **game mode** on the TV', 'Moved the camera or screen? **Fit the floor again**'] },
        setup: { id: 'setup', toc: 'First setup', title: 'First setup (5 minutes)',
          steps: [
            '**Stand the device up**: 1–1.5 m high, looking down at the floor at an angle, or on a stand looking straight down so it sees only the floor.',
            '**Turn on the camera**: press “Start with this device’s camera” on the [game screen](/en/play/) and allow camera access.',
            '**1/4 Fit the floor**: drag the four dots to the corners of your floor and press “Done”. Close is fine, and you don’t need a mat.',
            '**2/4 Register puck, 3/4 Register stick**: there is nothing to press. Hold the puck in the center circle for 3 seconds and it learns the color and size. Move the puck out, then hold the stick blade (the taped part) in the circle for 3 seconds: only that tape is read as the stick. It waits until the circle is empty, so take your time. If it picked up the wrong thing, press “Register again”.',
            '**4/4 Test move**: take the puck to the four yellow circles. When you finish, it tells you whether the camera height is right and whether puck, stick and floor are told apart, and points out what to change (lighting, puck color, stick tape) if needed.',
            '**Start a game**: pick a game, time and difficulty, then hold the puck in the circle for 3 seconds to start hands-free.',
          ] },
        routine: { id: 'routine', toc: '15-min routine', title: 'A 15-minute routine', lead: '3–4 short sessions a week work better than one long one.', unit: 'min',
          items: [['Wide Dribble', 3, 'Warm up by reaching edge to edge'], ['Figure 8', 3, 'Switch directions'], ['Quick Hands', 2, 'Short, fast touches in the box'], ['Reaction Target', 2, 'Go the moment it appears'], ['Arcade', 5, 'Handle the puck, watch the whole screen']] },
        headsup: { id: 'headsup', toc: 'Heads up', title: 'Keep your head up',
          text: 'Raise **“My puck transparency”** in Settings step by step: your puck fades on screen, and at 100% you reach the targets by feel alone. **Invisible mode** on the mode screen is a separate challenge with its own leaderboard.' },
        cautions: { id: 'cautions', toc: 'Things to know', title: 'Things to know',
          items: [
            ['color', 'Puck ≠ floor color', 'A puck close to the floor color is tracked unreliably.'],
            ['skate', 'Same-color skates', 'A quick touch is fine, but the puck can be lost after 1.5 s of contact or when it is under the skate.'],
            ['objects', 'Things in the play area', 'Remove objects of the puck’s color (shoes, bottles, tape).'],
            ['stick', 'Stick covering the puck', 'The puck stays faded for up to 1.5 s and nothing is scored meanwhile. Register the stick color and it follows the blade.'],
            ['lift', 'Lifting the puck', 'It disappears after a moment and is picked up again as soon as you put it back.'],
            ['safety', 'Safety', 'Play away from furniture and glass, on a floor that is not slippery.'],
          ] },
        help: { id: 'help', toc: 'Registration help', title: 'Registration and settings help',
          items: [
            ['Register the puck again', 'If you changed pucks or the light changed a lot, register it again with “3 s in circle” in Register puck & stick. “Puck color range” is set again automatically.'],
            ['Set by tap', '“Set by tap” in Register puck & stick shows the camera view in every game and pauses the game. Tapping near the puck snaps to the nearest object. Esc cancels.'],
            ['Small puck', 'If the puck looks very small, the detection resolution switches to “Highest (400)” automatically when you register it.'],
            ['Detection fine-tuning', 'After you register the puck and finish the 4/4 test move, it is set automatically for your floor, lighting and camera, so you usually never touch it. If the lighting changes, press “Auto-tune from the current view” in Settings. Open it in Settings for a live preview: red is the puck, green the stick. If only the puck is red, leave it. Raise “Puck color range” if the puck is only partly red; lower it if shoes or shadows turn red. The preview stays inside Settings.'],
            ['Settings from the Pick a game window', 'The Settings button at the top right of the Pick a game window opens Settings; closing it brings you back.'],
            ['Camera blocked', 'Allow it from the lock (camera) icon left of the address bar, then reload.'],
            ['No white floor or no lines', 'Vinyl and concrete work too (see “By floor type” under Picking a puck). With no lines, put tape or coins on the four corners and fit the floor to them; once fitted, you can play without any lines. In front of a laptop webcam you can also drag the corners to the screen edges.'],
          ] },
      },
    },
  },
  {
    slug: 'games',
    ko: {
      nav: '게임 소개',
      title: '14가지 하키 스틱핸들링 게임, 무엇을 훈련하나 | 퍽 드리블 트레이너',
      description: '아케이드, 와이드 드리블, 8자 드리블, 퀵 핸즈, 반응 타겟까지. 게임 14가지와 코스 5개가 키우는 스틱핸들링 기술을 소개합니다.',
      h1: '스틱핸들링 게임 14가지, 코스 5개',
      lead: '무엇부터 할지 모르겠다면 아래 ‘목표별로 고르기’를 보세요. 게임마다 키우는 기술이 달라요.',
      pickTitle: '목표별로 고르기',
      pickGo: '게임 시작하기', // 줄 끝 네 번째 값(도전 링크 ?ch=)이 있으면 그 게임으로 바로
      pick: [
        ['처음이라면', ['arcade'], '쉬움, 1분부터', 'arcade.60.easy'],
        ['손을 더 빠르게', ['quick', 'wide']],
        ['방향 전환과 퍽 보호', ['figure8', 'reaction']],
        ['고개 들고 주변 보기', ['arcade'], '투명 모드를 켜고 (내 퍽이 안 보여요)'],
        ['코치가 준 드릴 그대로', ['free']],
      ],
      gamesTitle: '게임별 훈련 효과',
      skillsLabel: '키우는 기술',
      sections: [
        ['기록과 랭킹', '한 판은 1분, 3분, 5분 중에 골라요(8자 드리블과 반응 타겟은 1분). 난이도는 쉬움, 보통, 어려움이 있어요. 랭킹은 아케이드, 와이드 드리블, 8자 드리블, 퀵 핸즈, 반응 타겟 다섯 게임에 있고, 정회원이 끝까지 한 판의 최고 기록이 전체, 국가, 팀, 연령대 랭킹에 올라요.'],
      ],
    },
    en: {
      nav: 'Games',
      title: 'Stick Handling Game: 14 Free Hockey Games with a Real Puck',
      description: 'A free hockey stick handling game you play online with a real stick and puck. Your camera tracks the puck. 14 games for kids and adults, no app, no sensor board.',
      h1: 'Stick handling game: 14 free ways to practice with a real puck',
      lead: 'Puck Dribble Trainer is a free hockey stick handling game that runs in your browser. You move a real puck or ball on the floor with your own stick, your phone, iPad or laptop camera follows it, and the puck moves on screen. The games are grouped into 5 courses, and each one trains a different skill. New here? Start with Arcade.',
      pickTitle: 'Pick by goal',
      pickGo: 'Start playing',
      pick: [
        ['New to it', ['arcade'], 'Easy, start with 1 minute', 'arcade.60.easy'],
        ['Faster hands', ['quick', 'wide']],
        ['Turns and protecting the puck', ['figure8', 'reaction']],
        ['Head up, seeing the play', ['arcade'], 'with Invisible mode on (your puck is hidden)'],
        ['A coach’s drill, exactly', ['free']],
      ],
      gamesTitle: 'What each game trains',
      skillsLabel: 'Skills',
      sections: [
        ['Scores and leaderboards', 'Rounds run 1, 3 or 5 minutes, your pick (Figure 8 and Reaction Target always run 1 minute), on Easy, Normal or Hard. Five games have leaderboards: Arcade, Wide Dribble, Figure 8, Quick Hands and Reaction Target. A member’s best finished score goes on the world, country, team and age-group boards.'],
        ['How does a stick handling game with a camera work?',
          ['ol', [
            '**Stand the camera up.** Put a phone, iPad or laptop 1–1.5 m (3–5 ft) high, looking down at the floor.',
            '**Fit the floor.** Drag the four corners on screen onto your practice area.',
            '**Show it the puck.** Hold a puck or ball in the center circle for 3 seconds. There is nothing to press. Move it out, then do the same with your stick blade. The game learns what to follow.',
            '**Play.** Handle the real puck on the floor. The puck on screen moves with it, and the game keeps score.',
          ]],
          'There is nothing to download, and the video stays on your device by default. The [setup guide](/en/guide/) has pictures of each step.'],
        ['Is it a good stick handling game for kids?',
          'Yes, with a grown-up nearby for younger players. Start with one minute of Arcade on Easy: move the puck left and right, dodge the red pucks and collect coins. There are no lives to lose, so every round runs to the end. Besides the world, country and team boards, there are age-group boards from U8 to U18, but beating your own last score is the best goal. Leaderboards need a free account, and players under 14 need a parent’s consent to sign up.',
          'Play on a dry floor that isn’t slippery, clear furniture out of the way and keep the blade low. For practice without a screen, see [stick handling drills at home](/en/columns/stick-handling-drills-at-home/).'],
        ['Browser game, app, sensor board or VR?',
          'Stick handling games come in four kinds. What you already own usually decides it. We make Puck Dribble Trainer, the first one in the table, so weigh that when you compare.',
          ['table', {
            head: ['Type', 'What you need', 'Cost', 'Choose it if'],
            rows: [
              ['**Browser game** (Puck Dribble Trainer)', 'A phone, iPad or laptop with a camera', 'Free, every game', 'You want to try it now without installing or buying anything'],
              ['**App** (for example Dangleverse)', 'Two Apple devices for Dangleverse; one phone for some others', 'Dangleverse is free to download, games cost $19.99 to $49.99', 'You want a video-game feel and have the devices'],
              ['**Sensor board** (for example SuperDeker Pro)', 'The board, plus its app on a phone', 'Check the store', 'You want a slick surface and a score in one'],
              ['**Mixed reality** (Sense Arena DanglePro)', 'Meta Quest 3 or 3S, at least 9 by 9 ft of clear floor, a subscription', '$59 a month or $299 a year in the US', 'You already own the headset. Sense Arena recommends ages 10 and up'],
            ],
          }],
          'Prices are in US dollars (Dangleverse checked on November 26, 2026, Sense Arena on December 14, 2026). For a longer list, see [camera stickhandling apps compared](/en/compare/) and the [stick handling trainer guide](/en/columns/stick-handling-trainer/).'],
      ],
      faq: [
        ['Is there a free stick handling game online?', 'Yes. Puck Dribble Trainer is free and runs in the browser at puck-trainer.com. Every game works without an account.'],
        ['Do I need a special puck?', 'No. Any puck, ball or bottle cap works if its color clearly stands out from the floor. Keep bottle caps and small balls away from toddlers, who could swallow them. Black or orange suits a light floor, and white or neon suits a dark one.'],
        ['Can I try it without a camera?', 'Yes. The preview on the [home page](/en/) uses your mouse or finger as the puck. Those scores aren’t saved.'],
        ['Can I play on a TV?', 'Yes. The best way is a laptop with a USB webcam, connected to the TV by HDMI. You look up at the screen while you handle the puck, which is good head-up practice.'],
        ['How often should you practice stick handling at home?', 'Short and often. In an article for 14U and 16U players, USA Hockey’s American Development Model says as little as 15 to 20 minutes a day of focused practice can bring big gains. Younger kids can do less: a few one-minute rounds is fine.'],
      ],
    },
  },
  {
    slug: 'faq',
    ko: {
      nav: '자주 묻는 질문',
      title: '자주 묻는 질문 | 퍽 드리블 트레이너',
      description: '무료인가요? 앱 설치가 필요한가요? 카메라 영상은 저장되나요? 기기, 바닥, 랭킹, 회원가입(초대 코드 없음)에 대한 답을 모았습니다.',
      h1: '자주 묻는 질문',
      lead: '시작하기 전에 많이 묻는 질문이에요. 준비 방법은 [사용 가이드](/guide/)에서 그림과 함께 보세요.',
      quick: [['무료인가요?', '네. 모든 게임이 무료예요.', 2], ['가입해야 하나요?', '게임은 가입 없이 바로 할 수 있어요. 랭킹 등록과 커뮤니티 글쓰기는 무료 회원 기능이에요.', 3], ['카메라 영상이 저장되나요?', '아니요. 기본적으로 이 기기 안에서만 처리하고 저장하거나 보내지 않아요.', 5]],
      faq: [
        ['퍽 드리블 트레이너는 무엇인가요?', '@DEF'],
        ['무료인가요?', '네. 14가지 게임 모두 누구나 무료로 플레이하고, 회원가입도 무료예요.'],
        ['가입해야 하나요?', '아니요. 가입 없이 바로 모든 게임을 할 수 있어요. 기록을 랭킹에 올리거나 커뮤니티에 글을 쓸 때만 무료로 가입하면 됩니다. 가입 코드도, 이메일 주소도 필요 없어요.'],
        ['앱을 설치해야 하나요?', '아니요. Safari나 Chrome에서 puck-trainer.com을 열면 바로 됩니다. 브라우저 메뉴에서 **홈 화면에 추가**나 **설치**를 고르면 아이콘이 생겨 앱처럼 열리고, 한 번 연 뒤에는 인터넷이 끊겨도 게임이 열려요(로그인과 랭킹은 인터넷이 필요해요).'],
        ['카메라 영상이 저장되거나 어딘가로 보내지나요?', '아니요. 게임 중 영상은 기기 안에서 퍽 위치를 찾는 데만 쓰고, 저장하거나 서버로 보내지 않습니다. 남는 건 점수, 기록, 설정뿐이에요. 예외는 하나: 회원이 **인식 오류 장면 보내기**를 켜고 결과 화면에서 직접 보낼 때만, 문제가 생긴 순간 앞뒤 몇 초를 게임 판 부분만 낮은 화질로 개발자에게 보냅니다. 인식을 고치는 데만 쓰고 확인한 뒤 지우며, 끄면 보낸 장면도 지워져요.'],
        ['휴대폰 카메라 연결(QR)은 안전한가요?', '영상은 휴대폰에서 노트북이나 태블릿으로 직접 가고, 연결은 항상 암호화돼요. 영상을 중간에서 전달하는 서버는 없어요. 연결 코드는 6자리로 매번 새로 만들어요. 창을 닫으면 연결 정보를 지우고, 남은 것도 2시간이 지나면 쓸 수 없게 한 뒤 지워요. 두 기기를 같은 Wi-Fi에 연결하면 가장 잘 연결돼요.'],
        ['어떤 기기에서 할 수 있나요?', '카메라가 있는 휴대폰(아이폰이나 안드로이드), 아이패드나 태블릿, 노트북이면 됩니다. 바닥이 보이게 거치대에 세워 두세요.'],
        ['카메라 없이 해 볼 수 있나요?', '네. [홈](/)의 **카메라 없이 체험하기**를 누르면 마우스나 손가락이 퍽이 됩니다. 체험 기록은 저장되지 않고 랭킹에도 오르지 않아요. 마음에 들면 카메라와 진짜 퍽으로 해 보세요.'],
        ['퍽이 없어도 되나요?', '네. 공이나 병뚜껑처럼 바닥과 색이 다른 물건을 가운데 원에 3초 두면 퍽으로 익힙니다.'],
        ['어떤 바닥에서 하면 좋나요?', '흰 연습판이나 밝은 단색 매트가 가장 잘 됩니다. 다른 바닥도 되지만, 퍽 색이 바닥과 확실히 달라야 해요.'],
        ['카메라는 어디에, 얼마나 높이 두나요?', '**1~1.5m 높이**(최소 80cm)에서 바닥을 내려다보게 두세요. 비스듬히 내려다봐도 되고, 거치대로 바로 위에서 바닥만 보이게 둬도 됩니다. 바닥에 내려놓으면 너무 낮아 먼 쪽에서 퍽을 놓칩니다. 카메라를 옮기면 바닥을 다시 맞추세요.'],
        ['TV나 노트북처럼 큰 화면으로 볼 수 있나요?', '네. 가장 좋은 건 **노트북 + USB 웹캠 + HDMI로 TV**입니다. 휴대폰과 아이패드는 HDMI 어댑터(지연 적음)나 무선 미러링(0.1~0.3초 늦을 수 있음)으로 연결해요. 방법은 [큰 화면 연결](/guide/#screens)에 추천순으로 있습니다.'],
        ['장판, 차고지, 옥상 콘크리트처럼 흰 바닥이 아니어도 되나요?', '네, 흰 바닥이 아니어도 됩니다. 다만 퍽 색이 바닥의 얼룩, 줄눈, 그림자와도 달라야 해요. 실제 바닥이 아니라 컴퓨터로 그린 바닥 화면에서 24곳으로 옮기며 시험했더니, 주황 공은 세 바닥 모두 24/24, 검정 퍽은 장판 24/24, 차고지 9/24, 옥상 0/24였습니다. 콘크리트나 야외에서는 **주황이나 형광 공**을 쓰세요.'],
        ['바닥에 선이 없어도 되나요?', '네. 선은 처음 바닥을 맞출 때만 기준으로 쓰고, 맞춘 게임 판은 다음에도 그대로 씁니다. 모서리 네 곳에 테이프나 동전을 놓으면 맞추기 쉬워요.'],
        ['휴대폰이나 태블릿만으로도 할 수 있나요?', '네, 되지만 플레이 중 화면 보기가 불편합니다. 카메라를 바닥 쪽으로 기울이면 화면도 같이 기울기 때문이에요. 처음 준비나 가벼운 연습에 쓰고, 제대로 할 땐 TV에 연결하세요.'],
        ['TV를 가리지 않게 카메라를 TV 옆에 두어도 되나요?', '네. 네 모서리만 바닥에 맞추면 옆에서 찍어도 정면과 정확도가 거의 같습니다(컴퓨터로 만든 장면에서 시험했을 때 옆 30°, 높이 1.2m에서 오차 약 3.6cm). 옆으로 45°는 넘기지 말고, 게임 판의 ‘앞’ 두 모서리를 TV 쪽 바닥 끝에 맞추세요.'],
        ['어떤 퍽이나 공을 써야 잘 인식되나요?', '바닥과 확실히 다른 **단색** 퍽이나 공이 가장 좋습니다. 흰 바닥엔 검정, 주황, 빨강이 좋고, 어두운 매트엔 흰색이나 형광이 좋아요. 무지개 공처럼 여러 색이 섞인 공은 아직 잘 안 잡힙니다.'],
        ['스틱이나 스케이트가 퍽을 가리면 어떻게 되나요?', '잠깐 가려지면 화면의 퍽이 최대 1.5초 그 자리에 흐리게 남고, 그동안은 판정하지 않습니다. ‘퍽과 스틱 등록’에서 스틱을 등록하면 블레이드 옆에 가려진 퍽도 이어서 따라가요.'],
        ['몇 살부터 할 수 있나요?', '나이 제한은 없습니다. 랭킹은 U8~U18, 성인, 시니어 연령대별로 나뉘고, 어린 선수는 보호자와 함께 시작하세요. 만 14세 미만은 가입할 때 보호자가 함께 읽고 동의해야 해요.'],
        ['인라인하키나 롤러하키 연습에도 쓸 수 있나요?', '네. 퍽이나 공을 스틱으로 다루는 연습이라 인라인하키와 롤러하키에도 좋습니다.'],
        ['랭킹에는 어떻게 오르나요?', '정회원으로 로그인하고 아케이드, 와이드 드리블, 8자 드리블, 퀵 핸즈, 반응 타겟 중 하나를 끝까지 하면 최고 기록이 전체, 국가, 팀, 연령대 랭킹에 오릅니다. 게스트 기록은 오르지 않아요.'],
        ['가입 코드가 있어야 하나요?', '아니요. [게임 화면](/play/)의 회원가입에서 누구나 무료로 가입할 수 있어요. 친구의 초대 링크로 오면 초대한 사람이 함께 기록될 뿐이고, SNS에 영상을 올릴 필요도 없습니다.'],
        ['다른 카메라 스틱핸들링 앱과 무엇이 다른가요?', '앱 설치 없이 브라우저에서 바로 하고, 한국어, 영어, 일본어를 지원하며, 모든 게임을 무료로 합니다. Stick Control, Hockey Home, Hotdangle 등과의 비교는 [다른 앱과 비교](/compare/)에 정리했어요.'],
        ['영어나 일본어로도 되나요?', '네. 첫 화면의 English 또는 日本語 버튼을 누르거나 puck-trainer.com/en/ (영어), puck-trainer.com/ja/ (일본어)로 들어오세요.'],
        ['개인정보는 어떻게 다루나요?', '가입할 때 아이디, 비밀번호, 별명, 국가, 팀, 나이, 스틱 방향만 받고, 메일 주소는 받지 않습니다. 방문 통계(Google 애널리틱스)에도 별명이나 나이 같은 개인정보는 보내지 않아요. 받는 정보, 보관 기간, 지우는 방법은 [개인정보 처리방침](/privacy/)에 정리했습니다.'],
        ['앱스토어나 구글 플레이에 있나요?', '아니요. 설치하는 앱이 아니라 브라우저에서 여는 무료 스틱핸들링 훈련 게임입니다. 아이폰, 아이패드, 안드로이드, 노트북에서 [게임 화면](/play/)을 열면 카메라가 진짜 퍽을 따라가요.'],
        ['오픈 소스인가요?', '아니요. 게임은 무료지만 오픈 소스는 아닙니다. 허락 없이 복사하거나 고치거나 다른 사이트에 올릴 수 없어요.'],
        ['퍽 드리블 트레이너는 훈련 용품인가요, 게임인가요?', '게임이에요. puck-trainer.com에서 열리는 무료 하키 게임이고, 스틱핸들링 판이나 게이트처럼 사서 쓰는 훈련 용품이 아니에요. 집에 있는 퍽이나 공, 스틱, 카메라가 있는 기기로 바로 할 수 있어요.'],
      ],
    },
    en: {
      nav: 'FAQ',
      title: 'FAQ | Puck Dribble Trainer',
      description: 'Is Puck Dribble Trainer free? Do I need to install an app? Is the camera video saved? Answers about devices, floors, ages, leaderboards and signing up.',
      h1: 'Frequently asked questions',
      lead: 'Short answers to what people ask before they start. For setup, see the [guide](/en/guide/) with pictures.',
      quick: [['Is it free?', 'Yes. Every game is free.', 2], ['Do I have to sign up?', 'You can play right away without an account. Leaderboards and community posts are free member features.', 3], ['Is the camera video saved?', 'No. By default it is processed only on this device, never saved or sent.', 5]],
      faq: [
        ['What is Puck Dribble Trainer?', '@DEF'],
        ['Is it free?', 'Yes. Anyone can play all 14 games for free, and signing up is free too.'],
        ['Do I have to sign up?', 'No. You can play every game right away without an account. Sign up (free) only to put your scores on the leaderboards or post in the community. No invite code or email address is needed.'],
        ['Do I need to install an app?', 'No. Open puck-trainer.com in Safari or Chrome and play. Choose **Add to Home Screen** or **Install** in your browser menu to get an icon that opens it like an app, and once opened it works offline too (logging in and leaderboards need the internet).'],
        ['Is the camera video saved or sent anywhere?', 'No. During play, the video is only used on your device to find the puck. It is never saved or uploaded; only scores, records and settings are kept. The one exception is opt-in: a member who turns on **Send recognition error clips** can send a few seconds around a problem, cropped to the play area at low quality, by pressing send on the result screen. Clips are used only to improve recognition, deleted after review, and deleted when the member turns the option off.'],
        ['Is the phone camera connection (QR code) safe?', "The video goes directly from your phone to your laptop or tablet, and the connection is always encrypted. No server relays the video. A new six-character connection code is made each time. The connection details are deleted when you close the window; anything left over stops working after 2 hours and is then deleted. It connects best when both devices are on the same Wi-Fi."],
        ['Which devices does it work on?', 'Any phone (iPhone or Android), iPad, tablet or laptop with a camera. Put it on a stand so it can see the floor.'],
        ['Can I try it without a camera?', 'Yes. Press **Try it without a camera** on the home page and your mouse or finger becomes the puck. Trial scores are not saved or ranked. If you like it, play with your camera and a real puck.'],
        ['Do I need a real puck?', 'No. Hold a ball, a bottle cap or anything that stands out from the floor in the center circle for 3 seconds, and it becomes your puck.'],
        ['What floor works best?', 'A white shooting pad or a plain, light mat works best. Other floors work too, as long as the puck color clearly differs from the floor.'],
        ['Where and how high should the camera be?', 'Put it **1–1.5 m high** (at least 80 cm), looking down at the floor. An angled view works, and so does a stand that looks straight down so the camera sees only the floor. Lying on the floor it is too low, and the puck gets lost on the far side. If you move the camera, fit the floor again.'],
        ['Can I play on a big screen like a TV or a laptop?', 'Yes. The best setup is a **laptop + USB webcam + HDMI to a TV**. A phone or iPad can use an HDMI adapter (low delay) or wireless mirroring (may lag 0.1–0.3 s). See [Big screens](/en/guide/#screens) for every option, best first.'],
        ['Does it work on vinyl, garage or rooftop concrete instead of a white floor?', 'Yes, no white floor is needed. But the puck color must also differ from stains, joints and shadows. We tested this on computer-drawn floors, not real ones, over 24 positions: an orange ball scored 24/24 on every floor, and a black puck scored 24/24 on vinyl, 9/24 on garage concrete and 0/24 on a sunny rooftop. On concrete or outdoors, use an **orange or neon ball**.'],
        ['Do I need lines on the floor?', 'No. Lines only help you fit the floor the first time, and the play area is kept for next time. Tape or coins on the four corners make fitting easy.'],
        ['Can I play with just a phone or a tablet?', 'Yes, but the screen is hard to watch while playing, because tilting the camera toward the floor tilts the screen too. Use it for setup and light practice, and connect a TV to really play.'],
        ['Can I put the camera beside the TV so it does not block the screen?', 'Yes. Once the four corners are fitted, a side view is almost as accurate as straight on (in a computer-made test scene, 30° to the side at 1.2 m: about 3.6 cm off). Stay within 45°, and put the play area’s two “front” corners on the floor edge nearest the TV.'],
        ['Which puck or ball is tracked best?', 'A **single-color** puck or ball that clearly differs from the floor: black, orange or red on a white floor, white or neon on a dark mat. Multi-colored balls such as rainbow balls are not tracked well yet.'],
        ['What happens when the stick or a skate covers the puck?', 'For a moment the puck stays on screen, faded, for up to 1.5 seconds, and nothing is scored. Register the stick in Register puck & stick and a puck hidden next to the blade is followed too.'],
        ['What age is it for?', 'There is no age limit. Leaderboards are split by age group from U8 to U18, adult and senior; young players should start with a parent. Children under 14 need a parent or guardian to read and agree when they join.'],
        ['Can I use it for inline or roller hockey?', 'Yes. It trains stickhandling with a puck or a ball, so it works for inline and roller hockey too.'],
        ['How do I get on the leaderboard?', 'Finish Arcade, Wide Dribble, Figure 8, Quick Hands or Reaction Target while logged in as a member, and your best score goes on the world, country, team and age-group leaderboards. Guest scores are not ranked.'],
        ['Do I need an invite code?', 'No. Every game works without an account, and anyone can sign up for free on the [game screen](/en/play/) to join the leaderboards. Sign-up has been open to everyone since December 2026. A friend’s invite link only records who invited you.'],
        ['How is it different from other camera stickhandling apps?', 'It runs in the browser with nothing to install, it is available in English, Japanese and Korean, and every game is free. See [Compare apps](/en/compare/) for how it stacks up against Stick Control, Hockey Home, Hotdangle and others.'],
        ['Is it available in English?', 'Yes. Press English on the home page, or open puck-trainer.com/en/.'],
        ['How is my personal data handled?', 'We only ask for a login ID, password, nickname, country, team, age and stick side, and never an email address. Visit counts (Google Analytics) never include personal details such as nicknames or ages. What we collect, how long we keep it and how to delete it is in the [privacy policy](/en/privacy/).'],
        ['Is it in the App Store or on Google Play?', 'No. It is a free hockey stickhandling training app that runs in the browser, so there is nothing to download. Open the [game screen](/en/play/) on an iPhone, iPad, Android phone or laptop, and the camera tracks your real puck at home.'],
        ['Is it open source?', 'No. It is free to play, but it is not open source. You may not copy, change or host it without permission.'],
        ['Is Puck Dribble Trainer a training aid or a game?', 'It is a game. Puck Dribble Trainer is a free hockey game at puck-trainer.com, not a stickhandling board, gate or other training aid you buy. You play it with a puck or ball and a stick you already have, plus a phone, tablet or laptop with a camera.'],
      ],
    },
  },
  {
    // 비교 페이지: AI 검색이 '추천해줘' 질문에 답할 때 인용하기 좋게, 사실만 날짜와 함께. 값은 각 공식 페이지, 미국 앱스토어, Steam (2026-11-26 확인, Hockey Beats 는 2026-12-07, PuckFlux 는 2026-12-26 확인).
    // 가격·기능이 바뀌면 고치고 UPDATED.compare 날짜도 바꾼다
    slug: 'compare',
    ko: {
      nav: '다른 앱과 비교',
      title: '카메라 하키 스틱핸들링 앱과 게임 비교 (2026) | 퍽 드리블 트레이너',
      description: '카메라로 진짜 퍽을 따라가는 스틱핸들링 앱과 게임 11가지를 설치 여부, 기기, 가격, 한국어 지원으로 비교했습니다. Stick Control, Hockey Home, Quick Hands Hockey, Hotdangle 등.',
      h1: '카메라 스틱핸들링 앱과 게임 비교',
      lead: '카메라로 진짜 하키 퍽을 따라가는 무료 웹 게임이 있을까요? 네, 퍽 드리블 트레이너는 휴대폰, 아이패드, 노트북 카메라가 진짜 퍽을 따라가는 무료 브라우저 게임이고, 설치할 것이 없습니다(저희가 만든 게임이라, 다른 앱이 더 맞는 경우도 함께 적었습니다). 다른 앱까지 놓고 고른다면, 가진 기기와 설치할 수 있는지부터 보면 금방 좁혀집니다. 결론을 먼저 적고, 아래에 11가지 앱과 게임의 세부 비교를 붙였습니다.',
      sections: [
        ['결론부터',
          ['ul', [
            '**설치 없이 휴대폰, 아이패드, 노트북 브라우저에서**: 퍽 드리블 트레이너. 브라우저에서 되는 다른 것은 PuckFlux(휴대폰 브라우저), Hockey Beats(컴퓨터나 태블릿 + 휴대폰 카메라), Puckcam Arena(개발 중), SuperSticks PRO(컴퓨터 + TV)입니다.',
            '**한국어 화면이 필요하면**: 한국어를 지원한다고 밝힌 것은 퍽 드리블 트레이너뿐입니다(세 곳은 언어 표기 없음). 영어와 일본어 화면도 있어요.',
            '**휴대폰 앱으로 쓰고 싶다면**: Stick Control과 Quick Hands Hockey(아이폰과 안드로이드), Hockey Home과 PuckPro(아이폰). 모두 한국어는 지원하지 않습니다.',
            '**Windows PC + USB 웹캠으로 Steam 게임처럼**: Hotdangle.',
            '**음악 박자에 맞춰 리듬 게임처럼**: Hockey Beats.',
            '**애플 기기 2대로 비디오 게임처럼**: Dangleverse.',
          ]]],
        ['한눈에 비교',
          '2026년 11월 26일, 각 서비스 공식 페이지, 미국 앱스토어, Steam에서 확인한 내용입니다. Hockey Beats는 12월 7일, PuckFlux는 12월 26일에 확인했습니다.',
          ['table', {
            head: ['서비스', '어디서 실행', '카메라와 추적', '가격 (무료 범위)', '한국어'],
            rows: [
              ['**퍽 드리블 트레이너**', '웹 브라우저 (휴대폰, 아이패드, 노트북), 설치 없음', '기기 카메라. 바닥과 색이 다른 퍽, 공, 병뚜껑', '무료 (14가지 게임 모두). 랭킹과 커뮤니티는 정회원', '예 (한국어, 영어, 일본어)'],
              ['[Stick Control](https://stickcontrol.app)', 'iPhone과 Android 앱 설치', '휴대폰 카메라. 퍽이나 공에 단색 테이프나 칠 필요', 'Zone Game 하루 5회 무료, 전체 잠금 해제 $19.99 (1회)', '아니요'],
              ['[Hockey Home](https://apps.apple.com/us/app/hockey-home/id6754666482)', 'iPhone과 iPad 앱 설치', 'iPhone 카메라 + AI 추적, 퍽 또는 공', '무료 다운로드, 앱스토어에 구독 표시 (월 $8.99부터)', '아니요'],
              ['[Quick Hands Hockey](https://athnexa.com/quickhandshockey)', 'iPhone, iPad, Android 앱 설치', '휴대폰 카메라 색 추적, 거치대 필요', '무료 (터치 플레이와 카메라 체험), Pro $9.99~$99.99', '아니요 (영어)'],
              ['[Hotdangle](https://hotdangle.com)', 'Windows PC (Steam) 설치', 'USB 웹캠 필수, 바닥과 색이 다른 퍽이나 공', '$17.99 (한국 Steam ₩19,500), 무료 데모', '아니요'],
              ['[Puckcam Arena](https://alberta-interactive-games.itch.io/puckcam-arena)', '웹 브라우저 (itch.io)', '휴대폰이나 태블릿 카메라로 퍽 추적', '기본판 무료 (광고 없음), 개발 중', '표기 없음'],
              ['[PuckFlux](https://www.puckflux.com)', '휴대폰 웹 브라우저 (웹앱), 설치 없음. 화면 미러링으로 TV에서도', '휴대폰 카메라. 밝은 초록 퍽, 또는 초록이나 빨간 공 (흰 공은 안 됨)', 'Catcher 게임은 가입 없이 무료, 무료 가입하면 Dangles와 Icebreaker 추가. 10가지 게임 전체는 Pro (월 99 CZK, 연 799 CZK)', '아니요 (영어, 체코어, 핀란드어)'],
              ['[Hockey Beats](https://www.hockeybeats.app)', '컴퓨터(Windows, Mac, Linux)나 태블릿 웹 브라우저, 설치 없음. 휴대폰 앱은 준비 중. 13세 이상 대상', '휴대폰 카메라를 QR로 연결해 바닥을 비춤. 바닥과 색이 다른 공 (하키공, 골프공 등)', 'Slalom 게임 무료, 프리미엄(게임 12가지 이상)은 7일 무료 체험 뒤 유료, 1년 이용권 €79.99', '표기 없음'],
              ['[Dangleverse](https://apps.apple.com/us/app/dangleverse/id6744417537)', '애플 기기 앱 설치, 기기 2대 필요', '두 번째 기기의 후면 카메라 (90~120cm 높이)', '무료 다운로드, 게임은 구매 ($19.99~$49.99), 30분 체험', '아니요 (영어)'],
              ['[PuckPro](https://apps.apple.com/us/app/puckpro/id6776488581)', 'iPhone 앱 설치', 'iPhone 카메라, 퍽 색 지정', '무료, Pro 구독 있음 (가격 표기 없음)', '아니요 (영어)'],
              ['[SuperSticks PRO](https://supersticks.pro)', '컴퓨터 웹 브라우저 + TV', '노트북이나 외장 카메라, 단색 공', '무료 (1명, 드릴 2개), 월 $9.99 또는 연 $99.99', '표기 없음'],
            ],
            caption: '가격은 미국 앱스토어와 Steam 기준(달러)이고, PuckFlux는 체코 코루나(CZK), Hockey Beats는 유로로 적힌 공식 가격입니다. 나라와 시기에 따라 다르니 정확한 내용은 각 공식 페이지에서 확인하세요.',
          }]],
        ['퍽 드리블 트레이너가 다른 점',
          ['ul', [
            '**설치가 없습니다.** Safari나 Chrome에서 puck-trainer.com을 열면 휴대폰, 아이패드, 노트북 어디서나 바로 시작합니다.',
            '**한국어로 쓸 수 있습니다.** 화면, 안내, 도움말이 모두 한국어, 영어, 일본어로 되어 있어요.',
            '**모든 게임이 무료입니다.** 아케이드, 와이드 드리블, 8자 드리블, 퀵 핸즈, 반응 타겟, 자유 연습 등이 있습니다. 랭킹 등록과 커뮤니티 글쓰기만 정회원이 합니다.',
            '**진짜 퍽이 아니어도 됩니다.** 바닥과 색이 다른 공이나 병뚜껑을 가운데 원에 3초 두면 퍽으로 익힙니다. 테이프를 붙일 필요도 없어요.',
            '**영상은 기기 안에서만 처리합니다.** 카메라 영상은 퍽 위치를 찾는 데만 쓰고 저장하거나 보내지 않습니다. 회원이 직접 켜고 결과 화면에서 보낸 인식 오류 장면(판 부분 몇 초)만 예외예요.',
            '**큰 화면으로 볼 수 있습니다.** 휴대폰을 카메라로 쓰고(QR 연결) 노트북이나 TV로 보거나, 노트북 + 웹캠을 TV에 연결해 고개를 들고 연습합니다.',
          ]]],
        ['고르는 법',
          ['ol', [
            '**가진 기기**: 휴대폰만 있는지, 노트북, 아이패드, Windows PC가 있는지.',
            '**설치 여부**: 앱스토어 설치가 어려운 기기(학교나 공용 노트북 등)라면 브라우저에서 되는 것으로.',
            '**무료 범위**: 무료로 매일 계속 쓸 수 있는지, 체험판만 무료인지.',
            '**언어**: 아이가 혼자 쓴다면 한국어 화면이 편합니다.',
            '**바닥과 퍽 색**: 모든 카메라 추적은 퍽이 바닥과 확실히 달라야 잘 됩니다. 흰 바닥엔 검정이나 주황, 어두운 바닥엔 흰색이나 형광.',
          ]]],
      ],
      faq: [
        ['카메라로 퍽을 따라가는 무료 스틱핸들링 앱이 있나요?', '네. 퍽 드리블 트레이너는 브라우저에서 바로 열리고 모든 게임이 무료입니다. 설치와 가입이 필요 없습니다. Stick Control, Quick Hands Hockey, PuckPro는 일부가 무료인 휴대폰 앱입니다.'],
        ['안드로이드 휴대폰에서도 되나요?', '네. 퍽 드리블 트레이너는 안드로이드 크롬에서 앱 설치 없이 됩니다. 안드로이드 앱이 있는 것은 Stick Control과 Quick Hands Hockey입니다.'],
        ['집에서 아이가 쓰기 좋은 것은 무엇인가요?', '이미 가진 기기로 되고 쉬운 단계가 있는 것을 고르세요. 퍽 드리블 트레이너는 1분짜리 아케이드를 쉬움으로 시작할 수 있고 화면이 한국어입니다. Hockey Beats는 13세 이상이라고 안내합니다.'],
        ['전용 퍽이 있어야 하나요?', '앱마다 다릅니다. 퍽 드리블 트레이너는 바닥과 색이 확실히 다른 퍽이나 공이면 됩니다. Stick Control은 퍽이나 공에 단색 점이나 칠이 필요하고, PuckFlux는 밝은 초록 퍽이나 초록 또는 빨간 공이 필요합니다.'],
      ],
    },
    en: {
      nav: 'Compare apps',
      title: 'Hockey Stickhandling Apps with Camera Tracking (2026)',
      description: 'Eleven camera-tracking stickhandling apps and browser games for hockey practice at home: what is free, iPhone, Android or PC, and what you have to install.',
      h1: 'Hockey stickhandling apps with camera tracking, compared',
      lead: 'Is there a free web game that tracks a real hockey puck with a camera? Yes: Puck Dribble Trainer is a free browser game where your phone, iPad or laptop camera tracks a real puck while you stickhandle at home, with nothing to install. We make this game, so the list also says when another app suits you better. Choosing between apps? Start with the devices you have and whether you can install apps: that narrows it down fast. The short answer comes first, then a detailed look at eleven apps and games.',
      sections: [
        ['The short answer',
          ['ul', [
            '**Nothing to install, in the browser on a phone, iPad or laptop**: Puck Dribble Trainer. Others that run in a browser are PuckFlux (phone browser), Hockey Beats (computer or tablet + phone camera), Puckcam Arena (in development) and SuperSticks PRO (computer + TV).',
            '**Need Japanese or Korean on screen?** Puck Dribble Trainer is the only one that states Japanese and Korean support (three do not list languages).',
            '**Want a phone app?** Stick Control and Quick Hands Hockey (iPhone and Android), Hockey Home and PuckPro (iPhone).',
            '**Windows PC + USB webcam, like a Steam game**: Hotdangle.',
            '**Rhythm games played to music**: Hockey Beats.',
            '**A video-game feel with two Apple devices**: Dangleverse.',
          ]]],
        ['At a glance',
          'Checked on 26 November 2026 against each official page and the US App Store and Steam. Hockey Beats was checked on 7 December and PuckFlux on 26 December 2026.',
          ['table', {
            head: ['Product', 'Runs on', 'Camera and tracking', 'Price (what is free)', 'Japanese / Korean'],
            rows: [
              ['**Puck Dribble Trainer**', 'Web browser (phone, iPad, laptop), nothing to install', 'Device camera; any puck, ball or bottle cap that stands out from the floor', 'Free (all 14 games). Leaderboards and community for members', 'Yes (English, Japanese, Korean)'],
              ['[Stick Control](https://stickcontrol.app)', 'iPhone and Android app', 'Phone camera; puck or ball needs a solid color dot or paint', 'Zone Game free 5 times a day; Full Unlock $19.99 one-time', 'No'],
              ['[Hockey Home](https://apps.apple.com/us/app/hockey-home/id6754666482)', 'iPhone and iPad app', 'iPhone camera with AI tracking; puck or ball', 'Free download; App Store lists subscriptions from $8.99 a month', 'No'],
              ['[Quick Hands Hockey](https://athnexa.com/quickhandshockey)', 'iPhone, iPad and Android app', 'Phone camera color tracking; needs a phone stand', 'Free (touch play and camera demo); Pro $9.99 to $99.99', 'No (English)'],
              ['[Hotdangle](https://hotdangle.com)', 'Windows PC (Steam)', 'USB webcam required; puck or ball that contrasts with the floor', '$17.99 (₩19,500 on Korean Steam); free demo', 'No'],
              ['[Puckcam Arena](https://alberta-interactive-games.itch.io/puckcam-arena)', 'Web browser (itch.io)', 'Phone or tablet camera tracks a real puck', 'Standard edition free, no ads; in development', 'Not stated'],
              ['[PuckFlux](https://www.puckflux.com)', 'Phone web browser (web app), nothing to install; on a TV by screen mirroring', 'Phone camera; a bright green puck or a green or red ball (not white)', 'Catcher game free with no account; a free sign-up adds Dangles and Icebreaker; all 10 games with Pro (99 CZK a month or 799 CZK a year)', 'No (English, Czech, Finnish)'],
              ['[Hockey Beats](https://www.hockeybeats.app)', 'Computer (Windows, Mac, Linux) or tablet web browser, nothing to install; phone apps coming soon; ages 13+', 'Phone camera linked by QR code, pointed at the floor; any ball that contrasts with the floor (hockey ball, golf ball)', 'Slalom game free; Premium (12+ games) after a 7-day free trial; one-year pass €79.99', 'Not stated'],
              ['[Dangleverse](https://apps.apple.com/us/app/dangleverse/id6744417537)', 'Apple devices app; needs two devices', 'Rear camera on a second device, 36–48 in. high', 'Free download; games are paid ($19.99 to $49.99); 30-minute demo', 'No (English)'],
              ['[PuckPro](https://apps.apple.com/us/app/puckpro/id6776488581)', 'iPhone app', 'iPhone camera; puck color picker', 'Free; optional Pro subscription (price not stated)', 'No (English)'],
              ['[SuperSticks PRO](https://supersticks.pro)', 'Computer web browser + TV', 'Laptop or external camera; solid-colored ball', 'Free (1 player, 2 drills); $9.99 a month or $99.99 a year', 'Not stated'],
            ],
            caption: 'Prices are from the US App Store and Steam in US dollars; PuckFlux (Czech koruna, CZK) and Hockey Beats (euros) are their official prices. Prices vary by country and over time, so check each official page for current details.',
          }]],
        ['What makes Puck Dribble Trainer different',
          ['ul', [
            '**Nothing to install.** Open puck-trainer.com in Safari or Chrome and start on a phone, iPad or laptop.',
            '**English, Japanese and Korean.** Screens, guides and help are in all three languages.',
            '**Every game is free.** Arcade, Wide Dribble, Figure 8, Quick Hands, Reaction Target, Free Practice and more. Only leaderboards and community posts are for members.',
            '**No real puck needed.** Hold a ball or bottle cap that stands out from the floor in the center circle for 3 seconds and it becomes your puck. No tape needed.',
            '**Video is processed on your device.** The camera is only used to find the puck; nothing is saved or uploaded, except error clips (a few seconds of the play area) that a member turns on and sends from the result screen.',
            '**Big screens.** Use a phone as the camera (QR connect) and watch on a laptop or TV, or plug a laptop + webcam into a TV and keep your head up.',
          ]]],
        ['How to choose',
          ['ol', [
            '**Your devices**: just a phone, or a laptop, iPad or Windows PC too.',
            '**Install or not**: on devices where you cannot install apps (school or shared laptops), pick one that runs in the browser.',
            '**What is free**: free to use every day, or only a trial.',
            '**Language**: if a child plays alone, a screen in their language helps.',
            '**Floor and puck color**: all camera tracking needs a puck that clearly differs from the floor. Black or orange on a white floor, white or neon on a dark one.',
          ]]],
      ],
      faq: [
        ['Is there a free stickhandling app that tracks the puck with a camera?', 'Yes. Puck Dribble Trainer is completely free and runs in the browser, so there is no app to install and no account needed. Stick Control, Quick Hands Hockey and PuckPro are phone apps with a free part.'],
        ['Which stickhandling apps work on Android?', 'Stick Control and Quick Hands Hockey have Android apps. Puck Dribble Trainer works in Chrome on an Android phone without an app store download.'],
        ['What is a good stickhandling training app for kids at home?', 'Pick one that needs only the device you own and has an easy level. Puck Dribble Trainer has one-minute Arcade rounds on Easy and age-group boards from U8. Hockey Beats states ages 13 and up.'],
        ['Do I need a special puck or tape?', 'It depends on the app. Puck Dribble Trainer follows any puck or ball that stands out from the floor. Stick Control needs a solid color dot or paint, and PuckFlux needs a bright green puck or a green or red ball.'],
      ],
    },
  },
  {
    // 개인정보 처리방침 (개인정보 보호법 제30조의 항목을 이 서비스에 맞게). 받는 정보·보관·맡기는 곳이 바뀌면(새 기능)
    // 여기와 UPDATED.privacy·시행일을 함께 고친다. footer: 머리 메뉴에는 넣지 않고 바닥글·첫 화면 링크·가입 화면에서 연다
    slug: 'privacy',
    footer: true,
    ko: {
      nav: '개인정보 처리방침',
      title: '개인정보 처리방침 | 퍽 드리블 트레이너',
      description: '퍽 드리블 트레이너가 받는 정보(아이디, 별명, 나이 등), 쓰는 곳과 보관 기간, 카메라 영상 처리, 맡기는 곳, 정보를 보고 지우는 방법과 문의처를 정리했습니다.',
      h1: '개인정보 처리방침',
      lead: '퍽 드리블 트레이너(puck-trainer.com, 아래 ‘서비스’)가 어떤 정보를 왜 받고, 어디에 얼마나 두고, 어떻게 지우는지 정리했습니다. 시행일: 2027년 1월 3일.',
      sections: [
        ['한눈에 보기',
          ['ul', [
            '**게스트로 플레이하면** 서비스가 받는 개인정보가 없습니다. 설정과 최고 기록은 이 기기(브라우저)에만 남아요.',
            '**가입할 때는** 아이디, 비밀번호, 별명, 국가, 팀, 나이, 스틱 방향(등번호는 선택)만 받습니다. 메일 주소, 전화번호, 실명은 받지 않습니다. 보호자 메일은 가입한 뒤 내 정보에서 직접 연결한 경우에만 둡니다 (비밀번호 찾기용, 선택).',
            '**카메라 영상은** 기기 안에서 퍽 위치를 찾는 데만 쓰고, 저장하거나 서버로 보내지 않습니다. 예외는 하나, 회원이 **인식 오류 장면 보내기**를 켜고 결과 화면에서 직접 보낸 장면입니다.',
            '광고를 하지 않고, 개인정보를 팔거나 다른 곳에 넘기지 않습니다.',
          ]]],
        ['받는 정보와 쓰는 곳',
          ['table', {
            head: ['구분', '받는 정보', '쓰는 곳', '보관 기간'],
            rows: [
              ['회원 가입과 로그인', '로그인 아이디, 비밀번호, 별명, 국가, 팀 이름, 나이(연령대는 자동 계산), 스틱 방향, 등번호(선택), 가입 코드, 가입 경로, 회원 번호, 가입 시각, 만 14세 미만의 보호자 동의 여부', '회원 확인, 랭킹과 커뮤니티, 연령대별 랭킹, 비밀번호를 잊었을 때 본인 확인', '탈퇴할 때까지'], ['비밀번호 찾기 메일 (선택, 연결한 회원만)', '보호자가 적은 메일 주소 (로그인 주소로 씀)', '연결 확인 메일과 비밀번호 다시 정하기 메일 보내기, 그 메일로 로그인. 랭킹과 글에는 나오지 않음', '탈퇴할 때까지 (다른 메일로 바꾸면 그 메일로 바뀜)'], ['소식 받기 (선택, 동의한 사람만)', '이메일, 사는 나라, 화면 언어, 받을 소식 종류, 동의한 문구의 판과 동의 시각', '월간 챌린지, 새 칼럼, 새 서비스, 지역 하키 소식(광고성 정보 포함) 이메일 보내기', '수신을 끊을 때까지 (메일의 해지 링크 또는 /unsubscribe/). 2년마다 수신 동의를 다시 확인'], ['내 주변 하키 소식 (선택)', '고른 지역. 브라우저 위치를 쓰면 가장 가까운 도시 이름만 (정확한 위치는 쓰고 바로 버림)', '지역에 맞는 링크장과 특강 소식(광고) 보여 주기', '이 기기에만 저장 (서버로 보내지 않음)'],
              ['랭킹과 커뮤니티 (모두에게 보임)', '별명, 국가, 연령대, 팀(만 14세 미만은 보호자가 켰을 때만), 모드별 최고 기록과 플레이 수, 쓴 글, 도전 기록, 응원. 등번호는 내 카드에만 보이고 공개하지 않아요', '랭킹과 커뮤니티 보여 주기', '탈퇴할 때까지 (글은 직접 지울 때까지)'],
              ['내 정보', '출석한 날, 최근 기록, 누적 훈련', '내 정보 화면 (출석 달력과 기록)', '탈퇴할 때까지'],
              ['내 방과 유니폼', '유니폼(색, 무늬, 적은 이름과 번호), 자석(붙인 글자 포함)과 트로피를 놓은 자리, 깃발에 적은 글, 받은 물건과 날짜, 별, 배지, 코스 완주, 최고 콤보, 카드 꾸미기, 가입 전 터치 수', '어느 기기에서 로그인해도 같은 방 보여 주기. 다른 회원에게는 보이지 않음', '탈퇴할 때까지'],
              ['이번 주 연습', '날마다 연습한 시간, 판 수, 게임마다의 점수 합, 마친 코스와 오늘의 연습, 별, 훈련 포인트, 터치 수 (가입하기 전에 한 것도), 1주일 목표 횟수, 기기끼리 겹쳐 세지 않게 붙이는 무작위 번호', '어느 기기에서 로그인해도 같은 이번 주 연습 보여 주기. 다른 회원에게는 보이지 않음', '탈퇴할 때까지 (날마다의 기록은 연습한 날 70일치까지만)'],
              ['개발자에게 (의견)', '적어 보낸 의견, 별명, 회원 번호, 보낸 시각', '서비스 개선, 이용권 추첨', '탈퇴할 때까지 (운영자가 먼저 지울 수 있음)'],
              ['인식 오류 장면 (선택, 동의한 회원만)', '게임 판 부분만 자른 낮은 화질 장면 몇 초와 프레임마다의 인식 결과, 별명, 회원 번호, 보낸 시각', '퍽 인식 고치기', '확인한 뒤 지움 (30일이 지난 장면은 지움). 동의를 끄면 바로 지움'],
              ['나라 대항 (기록을 더할 때만)', '고른 나라, 기록(초), 더한 시각, 임시 번호 (이름과 계정에 잇지 않음)', '나라별 평균 내기, 한 사람이 여러 번 세어지는 것 막기', '한 사람의 기록은 그달이 끝난 뒤 한 달 안에 지움. 나라별 사람 수와 합계는 남김'],
              ['휴대폰 카메라 연결 (쓸 때만)', '연결 코드, 두 기기를 잇는 연결 정보 (네트워크 주소가 들어 있을 수 있음)', '휴대폰을 카메라로 연결', '연결을 끝내면 지움 (늦어도 2시간 뒤에는 쓸 수 없고, 남은 것은 다음 방문이나 운영자 정리 때 지움)'],
              ['방문 통계 (Google 애널리틱스)', '본 페이지, 플레이한 게임, 시간, 점수, 인식 품질 숫자, 기기와 브라우저 종류, 대략적인 지역(나라와 도시), 쿠키 식별자', '방문과 플레이 통계, 서비스 개선', '14개월 (다시 방문하면 그때부터 다시 셈)'],
            ],
          }],
          '비밀번호는 Google Firebase Authentication이 암호화해 보관하며, 운영자도 볼 수 없습니다. 로그인에는 아이디로 만든 가상 주소를 쓰고, 실제 메일 주소는 받지 않습니다. 비밀번호 찾기 메일을 연결한 회원만 그 메일이 로그인 주소가 되며, Firebase Authentication에만 두고 회원 정보 데이터베이스에는 쓰지 않습니다.',
          '휴대폰 카메라 영상은 두 기기 사이에 직접 전달되고 서버에 저장되지 않습니다. 연결할 때 Google의 STUN 서버로 네트워크 주소를 확인합니다.',
          '설정(퍽과 스틱 색, 게임 판), 최고 기록과 터치 수, 내 유니폼과 내 방, 인식 품질 기록, 로그인 상태는 이 기기의 브라우저 저장소에 남고, 위 표에 적은 경우 말고는 서버로 보내지 않습니다. 가입하지 않으면 유니폼, 방, 이번 주 연습은 이 기기에만 있습니다. 한 기기를 여럿이 쓰면 최고 기록, 유니폼, 방은 아이디마다 따로 남고, 로그아웃해도 이 기기에 남아 있습니다. 브라우저에서 사이트 데이터를 지우면 사라집니다.'],
        ['만 14세 미만 아동',
          '만 14세 미만 아동은 보호자가 함께 읽고 동의해야 가입할 수 있습니다 (가입 화면의 보호자 동의 칸). 나이를 만 14세 미만으로 고칠 때도 같습니다. 이 절차가 생기기 전에 가입한 어린이 회원은 **내 정보 › 프로필 수정**에서 보호자와 함께 동의를 남겨 주세요.',
          '보호자는 아이의 정보를 보거나, 고치거나, 지우도록(탈퇴) 요청할 수 있습니다. 인식 오류 장면 보내기는 따로, 만 14세 미만이면 보호자가 함께 읽고 동의해야 켜집니다.'],
        ['다른 곳에 주거나 맡기는 경우',
          '서비스는 개인정보를 다른 사람이나 회사에 제공하지 않습니다. 법령에 따라 수사기관 등이 요구하는 경우만 예외입니다. 서비스를 운영하려고 아래 회사의 서비스를 씁니다 (개인정보 처리 위탁).',
          ['table', {
            head: ['맡기는 곳', '맡기는 일'],
            rows: [
              ['[Google LLC](https://policies.google.com/privacy)', 'Firebase Hosting(웹사이트 파일 전달), Firebase Authentication(로그인), Cloud Firestore(회원 정보, 랭킹, 나라 대항, 커뮤니티, 내 방, 의견, 인식 오류 장면 저장, 서버는 한국 서울), Google 애널리틱스(방문 통계), Google Fonts(글꼴), STUN 서버(휴대폰 카메라 연결)' + RECAPTCHA_NOTE.ko],
            ],
          }]],
        ['나라 밖으로 옮겨지는 정보',
          '회원 정보, 랭킹, 커뮤니티, 내 방, 의견, 인식 오류 장면을 담는 데이터베이스(Cloud Firestore)는 한국(서울)에 있습니다. 다만 로그인, 방문 통계, 글꼴, 연결 확인과 사이트 파일 전달에 쓰는 Google 서버는 나라 밖(미국 등)에도 있어, 아래 정보가 네트워크로 옮겨집니다.',
          ['table', {
            head: ['받는 곳', '나라', '옮기는 정보', '때와 방법', '보관 기간'],
            rows: [
              ['Google LLC', '미국 등 (Google 데이터센터가 있는 나라)', '로그인 정보(로그인 아이디로 만든 가상 주소, 암호화된 비밀번호), 방문 통계, 사이트를 열거나 글꼴을 받거나 휴대폰 카메라를 연결할 때의 IP 주소', '로그인하거나 사이트를 쓸 때 네트워크로 (HTTPS)', '로그인 정보는 탈퇴할 때까지, 방문 통계는 14개월, 사이트를 열 때의 IP 주소는 몇 달 (Google 정책에 따름)'],
            ],
          }],
          '원하지 않으면: 가입하지 않고 게스트로 플레이하면 로그인 정보는 옮겨지지 않고(게스트도 게임은 모두 할 수 있어요), [Google 애널리틱스 차단 부가기능](https://tools.google.com/dlpage/gaoptout)을 쓰면 방문 통계를 보내지 않습니다. 사이트 파일과 글꼴 전달은 사이트를 여는 데 꼭 필요해 막을 수 없습니다.'],
        ['지우는 때와 방법',
          '탈퇴하거나 보관 기간이 끝나면 지체 없이 지웁니다. 서버의 정보는 되살릴 수 없게 지우고, 이 기기에 남은 정보는 브라우저의 사이트 데이터 지우기로 지울 수 있습니다.'],
        ['내 정보를 보고 고치고 지우는 방법',
          ['ul', [
            '**내 정보** 화면에서 등번호, 국가, 팀, 나이, 스틱 방향을 고치고, 인식 오류 장면 보내기를 켜거나 끌 수 있습니다 (끄면 보낸 장면도 지워져요). 별명과 아이디는 바꿀 수 없습니다. 유니폼에 적은 이름과 번호는 **내 방**에서 언제든지 바꾸거나 비울 수 있고, 계정에 저장한 것도 함께 바뀝니다.',
            '열람, 정정, 삭제, 처리정지, 탈퇴는 아래 문의처로 요청해 주세요. 본인인지 확인한 뒤 10일 안에 처리하고 결과를 알려 드립니다.',
            '탈퇴하면 프로필, 아이디와 별명 등록, 내 정보 기록, 내 방과 유니폼, 의견, 보낸 장면, 로그인 계정을 지웁니다. 랭킹 기록과 커뮤니티 글도 지우길 원하면 함께 알려 주세요.',
            '보호자는 만 14세 미만 아이의 정보에 대해 같은 요청을 할 수 있습니다.',
          ]]],
        ['자동으로 모이는 정보 (쿠키)',
          ['ul', [
            '공식 주소(puck-trainer.com)에서만 Google 애널리틱스가 쿠키를 써서 방문을 셉니다. 광고 신호(Google 신호)와 광고 맞춤설정은 꺼 두었고, 별명이나 나이 같은 개인정보는 보내지 않습니다.',
            '원하지 않으면 브라우저 설정에서 쿠키를 막거나 [Google 애널리틱스 차단 부가기능](https://tools.google.com/dlpage/gaoptout)을 쓰세요. 막아도 게임은 그대로 됩니다.',
            '로그인 상태, 설정, 기록을 이 기기에 남기려고 브라우저 저장소(localStorage와 IndexedDB)를 씁니다.',
          ]]],
        ['안전하게 지키는 방법',
          ['ul', [
            '모든 통신은 HTTPS로 암호화합니다.',
            '비밀번호는 Firebase Authentication이 암호화해 보관하며, 운영자도 볼 수 없습니다.',
            '데이터베이스 보안 규칙으로 나이와 가입 코드가 든 프로필은 본인과 운영자만 읽고, 내 방과 유니폼은 다른 회원이 읽을 수 없으며, 다른 사람에게 보이는 랭킹과 글에는 별명, 국가, 연령대와 (공개를 켠 경우) 팀만 남깁니다. 등번호와 정확한 나이는 공개 문서에 쓰지 않습니다.',
            '운영자 화면은 운영자 계정만 열 수 있습니다.',
          ]]],
        ['개인정보 보호책임자와 문의',
          ['ul', [
            '개인정보 보호책임자: 퍽 드리블 트레이너 운영자 (ochodoit)',
            '메일: ochodoit(at)gmail.com. [게임 화면](/play/)의 **문의** 버튼으로도 보낼 수 있어요.',
            '공식 인스타그램: [@puck_trainer](https://www.instagram.com/puck_trainer/) (DM)',
          ]]],
        ['도움을 받을 수 있는 곳',
          '개인정보 침해에 대한 상담이나 신고는 아래 기관에도 할 수 있습니다.',
          ['ul', [
            '개인정보분쟁조정위원회: 1833-6972, [www.kopico.go.kr](https://www.kopico.go.kr)',
            '개인정보침해신고센터: 국번 없이 118, [privacy.kisa.or.kr](https://privacy.kisa.or.kr)',
            '대검찰청: 국번 없이 1301, [www.spo.go.kr](https://www.spo.go.kr)',
            '경찰청: 국번 없이 182, [ecrm.police.go.kr](https://ecrm.police.go.kr)',
          ]]],
        ['바뀔 때',
          '이 방침이 바뀌면 시행일과 함께 이 페이지에 알립니다. 지금 방침은 2027년 1월 3일부터 시행합니다.'],
      ],
    },
    en: {
      nav: 'Privacy policy',
      title: 'Privacy Policy | Puck Dribble Trainer',
      description: 'What Puck Dribble Trainer collects (login ID, nickname, age and so on), why and for how long, how camera video is handled, who processes data, and how to see or delete it.',
      h1: 'Privacy policy',
      lead: 'This page explains what Puck Dribble Trainer (puck-trainer.com, “the service”) collects and why, where it is kept and for how long, and how it is deleted. Effective date: 3 January 2027. The Korean version is the official one; this English version is for reference.',
      sections: [
        ['At a glance',
          ['ul', [
            '**If you play as a guest**, the service collects no personal data. Settings and best scores stay on your device (in the browser).',
            '**When you join**, we only ask for a login ID, password, nickname, country, team, age and stick side (jersey number is optional). We never ask for an email address, phone number or real name. A parent’s email is only kept if you link it yourself later in My info (optional, for password recovery).',
            '**The camera video** is only used on your device to find the puck. It is never saved or uploaded, with one exception: clips a member sends from the result screen after turning on **Send recognition error clips**.',
            'There are no ads, and we never sell or hand over personal data.',
          ]]],
        ['What we collect and why',
          ['table', {
            head: ['Area', 'What we collect', 'Why', 'How long we keep it'],
            rows: [
              ['Joining and logging in', 'Login ID, password, nickname, country, team name, age (age group is worked out from it), stick side, jersey number (optional), invite code, how you joined, member number, join time, and for under-14s whether a guardian agreed', 'Recognizing members, leaderboards and community, age-group leaderboards, checking it is you when you forget your password', 'Until you leave'], ['Password recovery email (optional, only if linked)', 'The email address a parent enters (used as the login address)', 'Sending the link confirmation and password reset emails, and logging in with that email. Never shown on leaderboards or posts', 'Until you delete your account (changing it replaces the old one)'], ['Email updates (optional, only if you agree)', 'Email, country, screen language, topics, consent wording version and time', 'Emailing monthly challenges, new guides, new services and local hockey news (including offers)', 'Until you unsubscribe (link in every email or /unsubscribe/); we re-confirm every 2 years'], ['Hockey near you (optional)', 'The area you pick. If you use browser location, only the nearest city name (the exact position is used once and discarded)', 'Showing rink clinics and offers (ads) for your area', 'Stored only on this device (never sent to our server)'],
              ['Leaderboards and community (public)', 'Nickname, country, age group, team (for under-14s only if a parent turns it on), best score and play count per mode, posts, challenge records and cheers. Jersey numbers only show on your own card and are never public', 'Showing leaderboards and the community', 'Until you leave (posts until you delete them)'],
              ['My info', 'Days you trained, recent scores, total training', 'The My info screen (training calendar and records)', 'Until you leave'],
              ['Your room and jersey', 'Your jersey (colors, pattern, and the name and number you typed), where you put the magnets (including letters) and trophies, what you wrote on the flags, the items you earned with their dates, stars, badges, finished courses, best combo, card style, and touches made before signing up', 'Showing the same room on every device you log in on. Other members cannot see it', 'Until you leave'],
              ['This week\'s practice', 'For each day: practice time, games, score totals for each game, courses and daily practices finished, stars, training points and touches (including practice before signing up), your weekly goal, and a random number for each device so nothing is counted twice', 'Showing the same weekly practice on every device you log in on. Other members cannot see it', 'Until you leave (at most 70 practice days are kept)'],
              ['To the developer (feedback)', 'The feedback you write, nickname, member number, time sent', 'Improving the service, the pass draw', 'Until you leave (the operator may delete it sooner)'],
              ['Recognition error clips (optional, members who opt in)', 'A few seconds of low-quality video cropped to the play area, the recognition result for each frame, nickname, member number, time sent', 'Improving puck recognition', 'Deleted after review (clips older than 30 days are deleted). Deleted at once when you turn the option off'],
              ['Nations Battle (only when you add a time)', 'The country you picked, your time in seconds, when it was added, a temporary number (not linked to a name or an account)', 'Averaging times by country, counting each player only once', 'Individual entries are deleted within a month after that month ends. Player counts and totals by country are kept'],
              ['Phone camera connection (only when used)', 'Connection code and the connection details that link the two devices (these may include network addresses)', 'Using a phone as the camera', 'Deleted when the connection ends (unusable after 2 hours at the latest; anything left over is deleted on the next visit or during operator cleanup)'],
              ['Visit statistics (Google Analytics)', 'Pages viewed, games played with time and score, recognition quality numbers, device and browser type, approximate location (country and city), a cookie ID', 'Visit and play statistics, improving the service', '14 months (counted again from your latest visit)'],
            ],
          }],
          'Passwords are stored encrypted by Google Firebase Authentication; even the operator cannot see them. Logging in uses a made-up address built from your login ID, so we never receive a real email address. Only members who link a password recovery email use that email as their login address; it is kept in Firebase Authentication only, not in our member database.',
          'Phone camera video goes directly between the two devices and is never stored on a server. While connecting, the devices look up their network addresses with Google STUN servers.',
          'Settings (puck and stick colors, area), best scores and touch counts, your jersey and room, recognition quality logs and your login state are kept in the browser storage on your device and are not sent to a server except as listed above. If you do not sign up, your jersey, room and weekly practice view stay on this device only. If several people share a device, best scores, jerseys and rooms are kept separately for each ID, and they stay on the device after logging out. Clearing the site data in your browser removes them.'],
        ['Children under 14',
          'Children under 14 can join only after a parent or guardian reads this with them and agrees (the guardian box on the sign-up screen). The same applies when an age is changed to under 14. Child members who joined before this step existed should record consent with a parent or guardian in **My info › Edit profile**.',
          'A parent or guardian can ask to see, correct or delete (close) the child’s account. Sending recognition error clips is a separate choice: for a child under 14 it can only be turned on when a parent or guardian has read and agreed to it with them.'],
        ['Sharing and processors',
          'The service does not give personal data to anyone else, except when the law requires it (for example, a request from investigators). To run the service we use the following companies (processors).',
          ['table', {
            head: ['Processor', 'What they do'],
            rows: [
              ['[Google LLC](https://policies.google.com/privacy)', 'Firebase Hosting (serving the website files), Firebase Authentication (login), Cloud Firestore (member data, leaderboards, Nations Battle, community, your room, feedback, recognition error clips; servers in Seoul, Korea), Google Analytics (visit statistics), Google Fonts (fonts), STUN servers (phone camera connection)' + RECAPTCHA_NOTE.en],
            ],
          }]],
        ['Transfers outside Korea',
          'The database that holds member data, leaderboards, community posts, your room, feedback and recognition error clips (Cloud Firestore) is in Korea (Seoul). The Google servers used for login, visit statistics, fonts, connection checks and serving the site files are also outside Korea (such as in the United States), so the data below travels over the network.',
          ['table', {
            head: ['Recipient', 'Country', 'Data', 'When and how', 'How long'],
            rows: [
              ['Google LLC', 'United States and other countries with Google data centers', 'Login data (a made-up address built from your login ID, encrypted password), visit statistics, your IP address when you open the site, fonts load or a phone camera connects', 'When you log in or use the site, over the network (HTTPS)', 'Login data until you leave; visit statistics 14 months; your IP address from opening the site for a few months (per Google’s policy)'],
            ],
          }],
          'If you do not want this: playing as a guest without joining means no login data is transferred (guests can play every game), and the [Google Analytics opt-out add-on](https://tools.google.com/dlpage/gaoptout) stops visit statistics. Serving the site files and fonts is needed to open the site, so it cannot be turned off.'],
        ['When and how we delete data',
          'When you leave or a retention period ends, we delete the data without delay. Data on the server is deleted so it cannot be recovered; data on your device can be removed by clearing the site data in your browser.'],
        ['Seeing, correcting and deleting your data',
          ['ul', [
            'On the **My info** screen you can change your jersey number, country, team, age and stick side, and turn recognition error clips on or off (turning it off also deletes the clips you sent). Nicknames and login IDs cannot be changed. You can change or clear the name and number on your jersey in **My room** at any time, and the copy in your account changes with it.',
            'To see, correct, delete or stop the processing of your data, or to close your account, contact us below. We check that it is you and handle the request within 10 days.',
            'When you leave, we delete your profile, your login ID and nickname registration, My info records, your room and jersey, feedback, clips you sent and your login account. Tell us if you also want your leaderboard records and community posts deleted.',
            'A parent or guardian can make the same requests for a child under 14.',
          ]]],
        ['Data collected automatically (cookies)',
          ['ul', [
            'Only on the official address (puck-trainer.com), Google Analytics uses cookies to count visits. Google signals and ad personalization are turned off, and no personal details such as nicknames or ages are sent.',
            'If you prefer, block cookies in your browser settings or use the [Google Analytics opt-out add-on](https://tools.google.com/dlpage/gaoptout). The game works the same either way.',
            'We use browser storage (localStorage and IndexedDB) to keep your login state, settings and records on your device.',
          ]]],
        ['How we keep data safe',
          ['ul', [
            'All traffic is encrypted with HTTPS.',
            'Passwords are stored encrypted by Firebase Authentication; even the operator cannot see them.',
            'Database security rules let only you and the operator read your profile (which holds your age and invite code), and keep other members from reading your room and jersey. Public leaderboards and posts only show nickname, country, age group and, if turned on, team. Jersey numbers and exact ages are never written to public records.',
            'Only operator accounts can open the operator screen.',
          ]]],
        ['Privacy officer and contact',
          ['ul', [
            'Privacy officer: the operator of Puck Dribble Trainer (ochodoit)',
            'Email: ochodoit(at)gmail.com. You can also use the **Contact the developer** button on the [game screen](/en/play/).',
            'Official Instagram: [@puck_trainer](https://www.instagram.com/puck_trainer/) (DM)',
          ]]],
        ['Where else to get help (Korea)',
          'You can also ask the following Korean public bodies for advice about, or to report, a privacy problem.',
          ['ul', [
            'Personal Information Dispute Mediation Committee: +82 1833-6972, [www.kopico.go.kr](https://www.kopico.go.kr)',
            'Personal Information Infringement Report Center (KISA): 118 in Korea, [privacy.kisa.or.kr](https://privacy.kisa.or.kr)',
            'Supreme Prosecutors’ Office: 1301 in Korea, [www.spo.go.kr](https://www.spo.go.kr)',
            'Korean National Police Agency: 182 in Korea, [ecrm.police.go.kr](https://ecrm.police.go.kr)',
          ]]],
        ['Changes',
          'If this policy changes, we will post it on this page with the new effective date. This version takes effect on 3 January 2027.'],
      ],
    },
  },
];

/** 안내 페이지 공통 글자 */
export const UI = {
  ko: { home: '홈', start: '게임 시작하기', other: 'English', otherLang: 'en', navLabel: '안내 페이지', crumbLabel: '현재 위치', copyright: '© 2026 ochodoit, Puck Dribble Trainer. 무단 복제와 배포 금지', analytics: '방문과 플레이 통계를 위해 Google 애널리틱스를 씁니다. 별명이나 나이 같은 개인정보는 보내지 않습니다.' },
  en: { home: 'Home', start: 'Start playing', other: '한국어', otherLang: 'ko', navLabel: 'Guide pages', crumbLabel: 'You are here', copyright: '© 2026 ochodoit, Puck Dribble Trainer. All rights reserved.', analytics: 'We use Google Analytics to count visits and plays. No personal details such as nicknames or ages are sent.' },
};

// ---------- 일본어(ja): tools/site-content-ja.mjs 의 내용을 각 항목에 붙인다 (영어와 같은 모양, test/site-check.mjs 가 확인) ----------
DEF.ja = JA.DEF;
NAME.ja = JA.NAME;
HOME.ja = JA.HOME;
for (const g of GAMES) g.ja = JA.GAMES[g.id];
for (const p of PAGES) p.ja = p.ja || JA.PAGES[p.slug];
UI.ja = JA.UI;
