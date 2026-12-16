// 칼럼 표지 사진: 글마다 하나 (lang/slug). 사진 자체는 img/columns/<lang>/<slug>.webp (본문 위 그림, 1200×630)
// - alt: 사진에 보이는 것 그대로 (그 글의 언어로). 본문 위 그림의 alt 이고, 공유 그림(png) 설명에도 들어간다
// - cropY: 본문 위 사진(webp)을 만들 때 세로로 자르는 기준 % (50 = 위아래 똑같이, 100 = 위쪽만 잘라냄). 없으면 50
// - focus: 공유 그림(png)에서 사진을 오른쪽 칸(660px)에 자를 때 가로 위치 % (0 = 왼쪽 끝, 100 = 오른쪽 끝). 없으면 62
// 사진 만드는 법·스타일 문장은 docs/columns.md (Cover image)
export const PHOTOS = {
  'ko/stickhandling-practice-at-home': { alt: '거실 바닥 타일 위에서 아이가 하키 스틱으로 빨간 공을 다루는 모습' },
  'ko/off-ice-training-youth-hockey': { alt: '체육관 바닥에 놓인 사다리 위에서 유소년 선수가 발놀림 훈련을 하는 모습, 옆에 빨간 콘과 하키 스틱' },
  'ko/youth-hockey-stick-size': { cropY: 100, alt: '아이 앞에 세운 하키 스틱의 길이를 어른이 줄자로 재는 모습, 스틱 날은 빨간색' },
  'ko/where-to-learn-ice-hockey-kids': { alt: '동네 아이스링크에서 빨간 재킷을 입은 코치가 어린이 체험 수업을 하는 모습' },
  'ko/ice-hockey-starting-age': { cropY: 100, alt: '빨간 헬멧을 쓴 어린아이가 부모 손을 잡고 링크로 들어서는 뒷모습' },
  'ko/youth-ice-hockey-cost': { alt: '빨간 하키 가방에 스케이트, 헬멧, 장갑, 정강이 보호대가 담겨 있고 옆에 스틱이 놓인 모습' },
  'ko/ice-hockey-equipment-guide': { alt: '거실 바닥에 펼쳐 놓은 아이 하키 장비 한 벌: 빨간 헬멧, 어깨 보호대, 하키 바지, 팔꿈치와 정강이 보호대, 장갑, 넥가드, 하키 양말, 스케이트, 스틱' },
  'ko/hockey-stick-buying-guide': { alt: '크림색 벽에 짧은 스틱부터 긴 스틱까지 다섯 자루가 기대어 있고, 바닥에 줄자와 빨간 하키 테이프가 놓인 모습' },
  'ko/ice-hockey-puck': { focus: 100, alt: '매끄러운 바닥 위 빨간 연습용 퍽 옆에 하키 스틱 블레이드가 놓여 있고, 뒤쪽에 하키 골대가 보이는 모습' },
  'ko/hockey-games': { alt: '삼각대에 세운 휴대폰과 거치대의 태블릿이 바닥의 빨간 퍽을 비추고, 퍽 옆에 하키 스틱 블레이드, 뒤쪽 벤치에 VR 헤드셋이 놓인 모습' },
  'en/stick-handling-drills-at-home': { alt: 'A kid stickhandling a red puck on a dryland tile in a garage' },
  'en/off-ice-hockey-training-for-kids-at-home': { alt: 'A child in a red t-shirt, seen from behind, balancing on one leg on a bare living room floor' },
  'en/how-to-stickhandle-with-your-head-up': { alt: 'Over-the-shoulder view of a young player looking ahead while the stick blade controls a red puck' },
  'en/off-season-hockey-training-at-home-canada': { alt: 'A kid stickhandling a red ball on a summer driveway, with a bike, a soccer ball and a baseball glove nearby' },
  'en/youth-hockey-cost': { alt: 'A parent loading a red hockey bag into a car trunk with hockey sticks in a rink parking lot at dawn' },
  'en/my-kid-didnt-make-the-hockey-team': { alt: 'A parent with an arm around their child on a rink lobby bench, a red hockey bag at their feet' },
  'en/youth-hockey-skills-by-age': { alt: 'Three hockey sticks and three pairs of skates lined up from small to large against a cream wall' },
  'en/stick-handling-trainer': { alt: 'Stickhandling training aids on a garage floor: low obstacle frames, a rebounder, balls, a stick, a phone on a tripod and a red training puck' },
  'en/stickhandling-drills': { alt: 'A young player weaving a puck through white cones on the ice with a red-taped stick blade' },
  'en/dryland-hockey-training': { alt: 'A teen player doing a lateral skater jump over a low hurdle in a gym, with a stick, a jump rope, a slide board and a red medicine ball by the wall', focus: 82 },
  'en/hockey-stick-size-chart': { alt: 'Five hockey sticks from a short youth stick to a tall senior stick leaning against a cream wall, with a tape measure and a roll of red hockey tape' },
  'en/how-to-tape-a-hockey-stick': { alt: 'Hands wrapping red cloth tape around a hockey stick blade on a wooden bench' },
  'en/how-long-is-a-hockey-game': { alt: 'A parent and a child in a red jacket, seen from behind, watching a youth hockey game through the rink glass' },
  'en/dangleverse-sensearena-alternatives': { alt: 'A phone on a small tripod and a tablet on a stand aimed at a red puck on a basement floor, with a hockey stick blade beside the puck and a VR headset on a bench behind' },
  'en/how-to-prepare-for-hockey-tryouts': { alt: 'A teen player seen from behind taping a stick blade on a locker room bench, next to a folded red practice pinnie, a hockey bag and a water bottle' },
  'ja/rikujo-handling-menu': { alt: '床のマットの上で、スティックで赤いボールを8の字に動かす子どもの足元' },
  'ja/stick-nagasa-kodomo': { focus: 12, alt: '子ども用スティックのシャフトに鉛筆で切る位置の印を付ける大人の手と、メジャーとのこぎり' },
  'ja/rikutore-renshu-keikaku': { alt: '体育館で縄跳びをするジュニア選手と、そばに置いたスティック・スライドボード・赤いコーン' },
  'ja/chugaku-zenchu-chiiki-ikou': { alt: '夕方、ホッケーバッグとスティックを担いで地域のリンクへ向かう中学生2人の後ろ姿' },
  'ja/hiyou-kodomo': { alt: 'リンクの売店でスケートの刃を研磨する手元と、棚で順番を待つ子ども用スケート' },
  'ja/bougu-oya-mikeiken': { focus: 100, alt: 'ロッカールームのベンチに着る順に並べた子ども用防具一式と、赤いフルフェイスヘルメット' },
  'ja/nansai-kara-hajimeru': { focus: 100, alt: 'リンク脇のベンチで、赤い手袋をした小さな子どもの足に大人が子ども用スケートのひもを結ぶ手元と、奥で補助具を押して滑る子どもたち' },
  'ko/ice-hockey-rules': { alt: '빨간 목도리를 두른 부모가 링크 유리 너머로 아이들 경기를 보는 뒷모습, 얼음 위에서 심판이 한 팔을 들고 있다' },
  'ko/ice-hockey-game-time': { alt: '링크 벤치에서 부모가 아이 스케이트의 빨간 끈을 묶어 주는 손, 옆에 보온병과 담요' },
  'ko/ice-hockey-positions': { alt: '링크 벤치에 나란히 놓인 어린이 하키 헬멧 여섯 개, 그중 하나만 빨간색' },
  'en/icing-and-offside-in-youth-hockey': { alt: 'A red puck sliding over the blue line beside the skates of a hockey official' },
  'en/hockey-positions-explained': { alt: 'Six small wooden figures in a hockey line-up on a toy rink, one painted red' },
  'en/u9-u11-hockey-drills-at-home': { alt: 'A child in a hockey helmet and a parent playing keep-away with a red ball on a driveway' },
  'ja/rule-shiai-jikan': { alt: 'リンクを区切って行う低学年の試合を、赤いひざ掛けにくるまった保護者が客席から見ている後ろ姿' },
  'ja/position-itsu-kimeru': { alt: '大きなゴーリー用レガースをつけた子どもがゴール前に立つ後ろ姿、氷の上に赤いパックが1つ' },
  'ja/puck-omosa-size': { alt: '小さい黒、青、黒の順に並んだ3つのアイスホッケーのパックと、赤いホッケーテープ' },
};

/** 사진 스타일 (그림 요청 끝에 붙이는 문장, 모든 표지에 같게: 브랜드 종이 #F4F1EA · 먹 #161616 · 빨강 #E03C31 하나) */
export const PHOTO_STYLE = [
  'Photorealistic editorial photograph, as if shot on a 35mm full-frame camera with a 50mm lens.',
  'Soft natural daylight. Color grade: warm cream and off-white tones (like #F4F1EA paper) with deep charcoal shadows (#161616),',
  'muted and clean, with exactly one bold signal-red accent (#E03C31) as described. Shallow depth of field, subtle film grain.',
  'Wide landscape composition (16:9). Keep the main subject in the right two-thirds of the frame and leave calm, uncluttered space on the left third.',
  'Absolutely no text, letters, numbers, logos, brand marks, jersey numbers or watermarks anywhere in the image.',
  'If people appear, show them from behind, from the side or cropped so faces are not visible or are out of focus; no real or famous person.',
].join(' ');
