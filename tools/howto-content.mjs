// 처음부터 게임까지 따라 하기 (/howto/): 가진 기기마다 영상 하나와 그림 순서 (2026-12-23)
// 그림 파일: img/howto/<언어>/<그림>.webp, 영상: img/howto/<언어>/<기기>.mp4 (만든 방법: docs/howto-video-2026-12-23)

/** 바닥 맞추기부터 게임까지는 어느 기기든 같다 */
const COMMON = ['area', 'puck', 'out', 'stick', 'targets', 'center', 'pick', 'game'];
/** 기기 조합: 순서대로 [글 이름, 그림 이름]. sec: 영상 길이(초) */
export const SETUPS = [
  { id: 'laptopphone', sec: 109, icons: ['laptop', 'phone'], steps: ['items', 'wifi', 'open', 'remote', 'qr', 'go', 'hdmiL', 'place', ...COMMON] },
  { id: 'phonetv', sec: 97, icons: ['phone', 'tv'], steps: ['items', 'hdmiP', 'openT', 'cam', 'allow', 'placeTV', ...COMMON] },
  { id: 'laptop', sec: 99, icons: ['laptop'], steps: ['items', 'hdmi', 'open', 'cam', 'allow', 'lift', 'tilt', ...COMMON] },
  { id: 'tablet', sec: 89, icons: ['tablet'], steps: ['items', 'openP', 'cam', 'allow', 'placeTab', ...COMMON] },
];
/** 기기마다 화면이 다른 그림은 기기 이름을 붙인다. 나머지는 함께 쓴다 */
export const pictureOf = (setup, step) => (['items', 'openT', 'openP', 'placeTV', 'placeTab', 'hdmiP'].includes(step) || (setup === 'phonetv' && ['cam', 'allow'].includes(step)) ? `${setup}-${step}` : { hdmiL: 'hdmi' }[step] || step);

export const HOWTO = {
  ko: {
    nav: '처음 준비하기',
    title: '처음 준비하기: 그림과 영상으로 따라 하기 | 퍽 드리블 트레이너',
    description: '노트북, 휴대폰, 태블릿, TV 중 가진 것을 고르면 카메라 놓기부터 게임 시작까지 그림과 영상으로 보여 드립니다. 2분이면 봅니다.',
    h1: '무엇을 가지고 있나요?',
    lead: '가진 기기를 고르세요. 카메라 놓기부터 게임 시작까지 순서대로 보여 드려요.',
    best: '추천', video: '영상으로 한 번에 보기', steps: '그림으로 하나씩', silent: '소리 없이 볼 수 있어요', sec: '초', done: '준비됐으면 시작해요', start: '게임 시작하기', once: '바닥, 퍽, 스틱 맞추기는 처음 한 번만 해요. 다음부터는 바로 게임이나 코스를 골라요.',
    setups: {
      laptopphone: ['노트북 + 휴대폰', '휴대폰은 카메라, 노트북은 화면', '가장 쉬워요. 휴대폰 대신 태블릿을 카메라로 써도 되고, 노트북 대신 태블릿을 화면으로 써도 돼요.'],
      phonetv: ['휴대폰 + TV', '휴대폰이 카메라, TV가 화면', '휴대폰 화면이 TV에 그대로 나와요. 영상 출력이 안 되는 휴대폰도 있으니, 선으로 안 되면 화면 미러링을 써 보세요.'],
      laptop: ['노트북만', '있으면 TV도 연결', '노트북 카메라가 바닥을 보게 숙여야 해요. TV를 연결하면 노트북은 바닥을 보고, 게임은 TV로 봐요.'],
      tablet: ['태블릿만', '태블릿 하나로 카메라와 화면', '높이 세우고 아래로 기울이면 돼요. 휴대폰도 있으면 휴대폰을 카메라로 쓰는 것이 더 편해요.'],
    },
    cap: {
      items: ['준비물을 꺼내요', '퍽은 바닥과 색이 확실히 다른 것으로 골라요.'], wifi: ['두 기기를 같은 Wi-Fi에 연결해요', '휴대폰의 LTE나 5G로는 연결이 안 될 수 있어요.'],
      open: ['노트북에서 게임 시작하기를 눌러요', '설치도 가입도 필요 없어요.'], openT: ['휴대폰에서 게임 시작하기를 눌러요', 'TV에도 똑같이 보여요.'], openP: ['태블릿에서 게임 시작하기를 눌러요', '설치도 가입도 필요 없어요.'],
      remote: ['카메라는 다른 기기로 사용하기를 눌러요', '그러면 QR이 나와요.'], qr: ['휴대폰 카메라로 QR을 찍어요', '사진 찍듯이 비추고, 나오는 주소를 눌러요.'], go: ['카메라 켜고 연결을 눌러요', '카메라 사용을 물으면 허용을 눌러요.'],
      hdmiL: ['TV가 있으면 노트북에 HDMI를 꽂아요', '없으면 노트북 화면으로 바로 해도 돼요.'], hdmi: ['TV가 있으면 HDMI로 연결해요', '없으면 이 단계는 넘어가요.'], hdmiP: ['휴대폰을 TV에 연결해요', 'HDMI 어댑터로 잇거나, 선이 없으면 화면 미러링을 켜요.'],
      place: ['휴대폰을 높이 세워 바닥을 비춰요', '높이 1~1.5m. 연습할 바닥이 다 보이게 아래로 기울여요.'], placeTV: ['휴대폰을 TV 옆에 높이 세워요', '높이 1~1.5m. 뒤쪽 카메라가 바닥을 보게 해요.'], placeTab: ['태블릿을 높이 세우고 아래로 기울여요', '높이 1m 이상. 바닥이 다 보이면 돼요.'],
      lift: ['노트북을 높은 곳에 올려요', '바닥에서 80cm보다 높게. 떨어지지 않게 안쪽으로 놓아요.'], tilt: ['화면을 숙여 카메라가 바닥을 보게 해요', '얼굴이 아니라 바닥이 보이면 맞아요.'],
      cam: ['이 기기 카메라로 시작을 눌러요', ''], allow: ['카메라를 허용해요', '창 모양은 브라우저마다 조금 달라요.'],
      area: ['네 점을 바닥 모서리에 맞추고 완료', '조금 달라도 괜찮아요. 매트가 없어도 돼요.'], puck: ['퍽을 원 안에 놓고 3초', '여기부터는 누를 것이 없어요.'], out: ['퍽을 원 밖으로 빼요', '천천히 해도 돼요. 치울 때까지 기다려요.'], stick: ['스틱 날을 원 안에 놓고 3초', '날에 감은 테이프를 알아봐요.'],
      targets: ['노란 원으로 퍽을 옮겨요', '네 군데를 돌면 돼요.'], center: ['가운데 원에 퍽을 3초', '게임 고르기 창이 열려요.'], pick: ['원하는 게임이나 코스를 골라요', '그림을 누르면 그 게임 하나, 코스 시작을 누르면 이어서 해요.'], game: ['파란 원에 퍽을 두면 게임 시작!', '다음부터는 준비 없이 바로 골라요.'],
    },
    fixH: '이럴 때는 이렇게',
    fix: [['화면에 얼굴이 보여요', '카메라가 앞을 보고 있어요. 화면을 숙이거나 휴대폰을 카메라로 써서 바닥이 보이게 하세요.'], ['QR을 찍었는데 연결이 안 돼요', '두 기기가 같은 Wi-Fi인지 보세요. 휴대폰이 LTE나 5G면 Wi-Fi로 바꾼 뒤 QR을 다시 찍으세요.'], ['카메라 허용 창이 안 나와요', '주소창 옆의 자물쇠나 설정 그림을 눌러 카메라를 허용으로 바꾸고 새로 고침하세요.'], ['다른 물건이 퍽이나 스틱으로 등록됐어요', '화면의 다시 등록하기를 누르고, 원 안에 퍽이나 스틱 날만 놓으세요.'], ['카메라를 옮겼어요', '바닥이 어긋나니 바닥 맞추기를 다시 하세요. 준비를 마친 뒤에는 카메라를 건드리지 않는 것이 좋아요.']],
    more: '카메라 높이와 퍽 색을 더 자세히 보려면 [사용 가이드](/guide/)를 보세요.',
  },
  en: {
    nav: 'Get started',
    title: 'Get started in pictures and video | Puck Dribble Trainer',
    description: 'Pick what you have: a laptop, phone, tablet or TV. Pictures and a short video show every step, from placing the camera to your first game.',
    h1: 'What do you have at home?',
    lead: 'Pick your devices. We’ll show you every step, from placing the camera to starting the game.',
    best: 'Easiest', video: 'Watch it all in one video', steps: 'Step by step in pictures', silent: 'No sound needed', sec: ' sec', done: 'All set? Let’s play', start: 'Start playing', once: 'You only fit the floor, puck and stick once. Next time you go straight to picking a game or course.',
    setups: {
      laptopphone: ['Laptop + phone', 'Phone is the camera, laptop is the screen', 'The easiest way. A tablet works as the camera too, or as the screen instead of the laptop.'],
      phonetv: ['Phone + TV', 'Phone is the camera, TV is the screen', 'The TV shows whatever is on the phone. Not every phone supports video out, so try screen mirroring if the cable doesn’t work.'],
      laptop: ['Laptop only', 'Add a TV if you have one', 'The laptop has to tilt until its camera sees the floor. With a TV connected, the laptop watches the floor while you watch the TV.'],
      tablet: ['Tablet only', 'One tablet as camera and screen', 'Set it up high and tilt it down. If you also have a phone, using the phone as the camera is more comfortable.'],
    },
    cap: {
      items: ['Get these ready', 'Pick a puck that stands out from your floor.'], wifi: ['Put both devices on the same Wi-Fi', 'It may not connect over mobile data (LTE or 5G).'],
      open: ['On the laptop, press Start playing', 'No install, no sign-up.'], openT: ['On the phone, press Start playing', 'The TV shows the same screen.'], openP: ['On the tablet, press Start playing', 'No install, no sign-up.'],
      remote: ['Choose Use another device as the camera', 'A QR code appears.'], qr: ['Scan the QR code with the phone camera', 'Point the camera at it, then tap the link.'], go: ['Press Turn on camera and connect', 'If asked about the camera, press Allow.'],
      hdmiL: ['Have a TV? Plug HDMI into the laptop', 'If not, just play on the laptop screen.'], hdmi: ['Have a TV? Connect it with HDMI', 'If not, skip this step.'], hdmiP: ['Connect the phone to the TV', 'Use an HDMI adapter, or turn on screen mirroring.'],
      place: ['Set the phone up high, facing the floor', '3 to 5 ft up. Tilt it down until the whole floor shows.'], placeTV: ['Set the phone up high next to the TV', '3 to 5 ft up, with the back camera on the floor.'], placeTab: ['Set the tablet up high and tilt it down', '3 ft or higher, with the whole floor in view.'],
      lift: ['Put the laptop somewhere high', 'Above 2.5 ft, well back from the edge.'], tilt: ['Tilt the screen until the camera sees the floor', 'You should see the floor, not your face.'],
      cam: ['Choose Start with this device’s camera', ''], allow: ['Allow the camera', 'The pop-up looks a little different in each browser.'],
      area: ['Fit the four dots to the floor, then Done', 'Close is fine. You don’t need a mat.'], puck: ['Put the puck in the circle for 3 seconds', 'No more buttons from here.'], out: ['Move the puck out of the circle', 'Take your time. It waits for you.'], stick: ['Put the blade in the circle for 3 seconds', 'It learns the tape on your blade.'],
      targets: ['Move the puck to the yellow circle', 'Four spots and you’re done.'], center: ['Hold the puck in the middle for 3 seconds', 'The game menu opens.'], pick: ['Pick any game or course', 'Tap a picture for one game, or start a course to play several in a row.'], game: ['Puck in the blue circle, and game on!', 'Next time you go straight to picking a game.'],
    },
    fixH: 'If something goes wrong',
    fix: [['I see my face on the screen', 'The camera is facing forward. Tilt the screen, or use a phone as the camera, until you see the floor.'], ['I scanned the QR code but it won’t connect', 'Check that both devices are on the same Wi-Fi. If the phone is on LTE or 5G, switch to Wi-Fi and scan again.'], ['The camera pop-up never showed', 'Tap the lock or settings icon next to the address, set the camera to Allow, then reload the page.'], ['It registered the wrong thing', 'Press Register again on the screen, and put only the puck or the stick blade in the circle.'], ['I moved the camera', 'The floor no longer lines up, so fit the floor again. Once you’re set up, it’s best to leave the camera alone.']],
    more: 'For camera height and puck colors in detail, see the [setup guide](/en/guide/).',
  },
  ja: {
    nav: 'はじめての準備',
    title: 'はじめての準備を絵と動画で | パックドリブルトレーナー',
    description: 'ノートPC、スマホ、タブレット、テレビの中から持っているものを選ぶと、カメラの置き方からゲーム開始までを絵と動画で案内します。',
    h1: 'どの端末を使いますか？',
    lead: '持っている端末を選んでください。カメラの置き方からゲーム開始まで、順番にお見せします。',
    best: 'おすすめ', video: '動画でまとめて見る', steps: '絵でひとつずつ', silent: '音なしで見られます', sec: '秒', done: '準備ができたら始めましょう', start: 'ゲームをはじめる', once: '床、パック、スティックを合わせるのは最初の一度だけ。次からはすぐにゲームやコースを選べます。',
    setups: {
      laptopphone: ['ノートPC + スマホ', 'スマホがカメラ、ノートPCが画面', 'いちばん簡単です。スマホの代わりにタブレットをカメラにしても、ノートPCの代わりにタブレットを画面にしても使えます。'],
      phonetv: ['スマホ + テレビ', 'スマホがカメラ、テレビが画面', 'スマホの画面がそのままテレビに映ります。映像出力に対応していないスマホもあるので、ケーブルで映らないときは画面ミラーリングを試してください。'],
      laptop: ['ノートPCだけ', 'テレビがあれば接続', 'ノートPCのカメラが床を向くように傾けます。テレビをつなぐと、ノートPCは床を映し、ゲームはテレビで見られます。'],
      tablet: ['タブレットだけ', '1台でカメラと画面', '高く置いて下に傾ければOKです。スマホもあれば、スマホをカメラにするほうが楽です。'],
    },
    cap: {
      items: ['準備するもの', 'パックは床とはっきり違う色のものを選びます。'], wifi: ['2台を同じWi-Fiにつなぎます', 'LTEや5Gではつながらないことがあります。'],
      open: ['ノートPCで「ゲームをはじめる」', 'インストールも登録もいりません。'], openT: ['スマホで「ゲームをはじめる」', 'テレビにも同じ画面が出ます。'], openP: ['タブレットで「ゲームをはじめる」', 'インストールも登録もいりません。'],
      remote: ['カメラを別の端末にするカードを押します', 'QRコードが出ます。'], qr: ['スマホのカメラでQRコードを読み取ります', '写真を撮るように向けて、出たリンクを押します。'], go: ['「カメラをオンにして接続」を押します', 'カメラの使用を聞かれたら「許可」を押します。'],
      hdmiL: ['テレビがあればノートPCにHDMIを接続', 'なければノートPCの画面のままでOKです。'], hdmi: ['テレビがあればHDMIでつなぎます', 'なければこの手順は飛ばします。'], hdmiP: ['スマホをテレビにつなぎます', 'HDMIアダプターでつなぐか、画面ミラーリングを使います。'],
      place: ['スマホを高く置いて床を映します', '高さ1〜1.5m。床全体が見えるように下へ傾けます。'], placeTV: ['スマホをテレビの横に高く置きます', '高さ1〜1.5m。背面カメラを床に向けます。'], placeTab: ['タブレットを高く置き、下に傾けます', '高さ1m以上。床全体が見えればOKです。'],
      lift: ['ノートPCを高い所に置きます', '床から80cmより高く。落ちないように奥へ置きます。'], tilt: ['画面を傾けてカメラを床に向けます', '顔ではなく床が見えればOKです。'],
      cam: ['「この端末のカメラ」で始めます', ''], allow: ['カメラを許可します', '表示はブラウザによって少し違います。'],
      area: ['4つの点を床の角に合わせて「完了」', '少しずれてもOK。マットもいりません。'], puck: ['パックを円の中に置いて3秒', 'ここからはボタンを押しません。'], out: ['パックを円の外へ出します', 'ゆっくりで大丈夫。待っています。'], stick: ['ブレードを円の中に置いて3秒', 'ブレードのテープを覚えます。'],
      targets: ['黄色い円へパックを動かします', '4か所まわれば完了です。'], center: ['真ん中の円にパックを3秒', 'ゲームを選ぶ画面が開きます。'], pick: ['好きなゲームかコースを選びます', '絵を押すとそのゲームだけ、「コーススタート」を押すと続けて遊べます。'], game: ['青い円にパックを置くとスタート！', '次からは準備なしですぐ選べます。'],
    },
    fixH: 'こんなときは',
    fix: [['画面に顔が映る', 'カメラが前を向いています。画面を傾けるか、スマホをカメラにして、床が見えるようにしてください。'], ['QRコードを読み取ったのにつながらない', '2台が同じWi-Fiか確認してください。スマホがLTEや5GならWi-Fiに切り替えて、もう一度読み取ります。'], ['カメラの許可が出ない', 'アドレスの横の鍵か設定のマークを押し、カメラを「許可」にして再読み込みしてください。'], ['違う物が登録された', '画面の「登録し直す」を押し、円の中にパックかブレードだけを置いてください。'], ['カメラを動かした', '床がずれるので、床をもう一度合わせてください。準備のあとはカメラに触らないのがおすすめです。']],
    more: 'カメラの高さやパックの色を詳しく知りたい方は[使い方ガイド](/ja/guide/)へ。',
  },
};
