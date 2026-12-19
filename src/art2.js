// 그림 자산 2부 (2026-12-14, ChatGPT 디자인 회의에서 받아 합침): 배지 8개, 레벨 엠블럼 6개, 카드 패치, 선수 카드 퍽, 링크 지도 배경, 라커 미리보기.
// 인라인 SVG, 의존성 없음. 이름은 progress.js 와 같게 맞췄다 (번역 사전 하나로). 게임 화면의 퍽은 늘 검정이고 여기 그림은 카드에만 쓴다

const C = {
  paper: 'var(--paper, #FFFFFF)',
  paper2: 'var(--paper-2, #EAE5D9)',
  ink: 'var(--ink, #0B1B33)',
  soft: 'var(--ink-soft, #3A4A63)',
  mute: 'var(--mute, #6E6A61)',
  red: 'var(--red, #C8352B)',
  blue: 'var(--blue, #2563EB)',
  gold: 'var(--gold, #E6B84D)',
  shade: 'var(--gold-shade, #B88727)',
  goldInk: 'var(--gold-ink, #805D19)',
  light: 'var(--gold-light, #FFE5A0)'
};

const svg = (
  body,
  cls = '',
  viewBox = '0 0 96 96',
  width = 96,
  height = width,
  extra = ''
) => `
<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${viewBox}"
  width="${width}"
  height="${height}"
  class="pdt-art pdt-art2 ${cls}"
  fill="none"
  stroke-linecap="round"
  stroke-linejoin="round"
  focusable="false"
  aria-hidden="true"
  ${extra}
>
  ${body}
</svg>`;

// ==================================================
// Shared drawing primitives
// ==================================================

const star = (
  x,
  y,
  size,
  fill = C.gold,
  stroke = C.goldInk,
  detail = true
) => `
<g transform="translate(${x} ${y}) scale(${size / 48})">
  <path
    d="
      M0 -22
      L6.8 -8
      L22 -5.8
      L11 5
      L13.6 20
      L0 12.9
      L-13.6 20
      L-11 5
      L-22 -5.8
      L-6.8 -8 Z
    "
    fill="${fill}"
    stroke="${stroke}"
    stroke-width="3"
  />

  ${detail ? `
    <path
      d="M0 0 L11 5 L13.6 20 L0 12.9 Z"
      fill="${C.shade}"
    />

    <path
      d="M0 -19 L0 0 L-6.8 -8 Z"
      fill="${C.light}"
      opacity=".85"
    />

    <path
      d="M-18 -5 L-7 -6.7"
      stroke="${C.light}"
      stroke-width="2"
    />
  ` : ''}
</g>`;

const number = (
  value,
  x = 48,
  y = 63,
  size = 42,
  fill = C.ink
) => `
<text
  x="${x}"
  y="${y}"
  text-anchor="middle"
  font-family="'Sansita', 'Noto Sans KR', sans-serif"
  font-size="${size}"
  font-weight="900"
  letter-spacing="-1.5"
  fill="${fill}"
>${value}</text>`;

const puck = (
  x = 48,
  y = 52,
  scale = 1,
  fill = '#2B3950'
) => `
<g transform="translate(${x} ${y}) scale(${scale})">
  <path
    d="
      M-17 -3
      V5
      C-17 14 17 14 17 5
      V-3
      Z
    "
    fill="${fill}"
    stroke="${C.ink}"
    stroke-width="2.6"
  />

  <path
    d="
      M-17 -3
      V5
      C-17 9 -8 11 0 11
      V3
      Z
    "
    fill="${C.ink}"
    opacity=".12"
  />

  <ellipse
    cx="0"
    cy="-3"
    rx="17"
    ry="7"
    fill="${fill}"
    stroke="${C.ink}"
    stroke-width="2.6"
  />

  <path
    d="M-10 -4 Q-5 -7 2 -6"
    stroke="${C.paper}"
    stroke-width="1.7"
    opacity=".75"
  />
</g>`;

const crossedSticks = (
  x = 48,
  y = 48,
  scale = 1,
  stroke = C.ink
) => `
<g
  transform="translate(${x} ${y}) scale(${scale})"
  stroke="${stroke}"
  stroke-width="4.5"
>
  <path d="M-19 -25 L10 17 Q12 20 16 20 H27"/>
  <path d="M19 -25 L-10 17 Q-12 20 -16 20 H-27"/>

  <path
    d="M-19 -25 L-15 -19 M19 -25 L15 -19"
    stroke-width="7"
  />

  <path
    d="M15 20 H27 M-15 20 H-27"
    stroke-width="7"
  />
</g>`;

const medalRing = (
  fill = C.paper,
  stroke = C.ink
) => `
<circle
  cx="48"
  cy="48"
  r="42"
  fill="${fill}"
  stroke="${stroke}"
  stroke-width="3.2"
/>

<circle
  cx="48"
  cy="48"
  r="36.5"
  stroke="${stroke}"
  stroke-width="1.5"
/>`;

const shieldPath = `
  M48 6
  L83 17
  V45
  C83 66 69 81 48 90
  C27 81 13 66 13 45
  V17
  Z
`;

const shield = (
  fill = C.paper,
  stroke = C.ink
) => `
<path
  d="${shieldPath}"
  fill="${fill}"
  stroke="${stroke}"
  stroke-width="3.2"
/>

<path
  d="
    M48 12
    L77 21
    V45
    C77 62 66 75 48 83
    C30 75 19 62 19 45
    V21 Z
  "
  stroke="${stroke}"
  stroke-width="1.4"
/>`;

const hexPath = `
  M48 4
  L86 26
  V70
  L48 92
  L10 70
  V26
  Z
`;

const hexBadge = (
  fill = C.paper,
  stroke = C.ink
) => `
<path
  d="${hexPath}"
  fill="${fill}"
  stroke="${stroke}"
  stroke-width="3.2"
/>

<path
  d="M48 11 L80 29 V67 L48 85 L16 67 V29 Z"
  stroke="${stroke}"
  stroke-width="1.4"
/>`;

// ==================================================
// Badges
// ==================================================

const BADGES = {

  // 첫 훈련
  // 교차하는 스틱과 빨간 퍽
  first: svg(`
    ${shield()}

    ${crossedSticks(48, 44, .85)}

    ${puck(48, 60, .82)}

    <path
      d="M39 20 H57"
      stroke="${C.blue}"
      stroke-width="3"
    />
  `, 'pdt-badge-art badge-first'),

  // 별 10개
  // 기본 원형 메달
  stars10: svg(`
    ${medalRing()}

    ${star(48, 26, 25)}

    ${number(10, 48, 69, 39)}

    <path
      d="M21 47 H27 M69 47 H75"
      stroke="${C.goldInk}"
      stroke-width="2.5"
    />
  `, 'pdt-badge-art badge-stars10'),

  // 별 30개
  // 금색 메달과 세 개의 별
  stars30: svg(`
    <path
      d="
        M48 3
        L59 9
        L72 9
        L79 20
        L89 27
        L88 40
        L94 48
        L88 59
        L87 71
        L76 78
        L69 88
        L57 87
        L48 93
        L37 87
        L25 87
        L18 76
        L8 69
        L9 57
        L3 48
        L9 37
        L9 25
        L20 18
        L27 8
        L39 9
        Z
      "
      fill="${C.gold}"
      stroke="${C.goldInk}"
      stroke-width="2.8"
    />

    <path
      d="
        M48 48
        L87 71
        L76 78
        L69 88
        L57 87
        L48 93 Z
      "
      fill="${C.shade}"
    />

    <circle
      cx="48"
      cy="48"
      r="34.5"
      fill="${C.paper}"
      stroke="${C.goldInk}"
      stroke-width="2"
    />

    ${star(30, 33, 15)}
    ${star(48, 25, 22)}
    ${star(66, 33, 15)}

    ${number(30, 48, 67, 38)}
  `, 'pdt-badge-art badge-stars30'),

  // 첫 별 3개
  // 검정 방패 위의 금색 별
  perfect: svg(`
    ${shield(C.ink, C.ink)}

    <path
      d="
        M48 12
        L77 21
        V45
        C77 62 66 75 48 83
        C30 75 19 62 19 45
        V21 Z
      "
      stroke="${C.gold}"
      stroke-width="1.8"
    />

    ${star(48, 34, 38)}
    ${star(30, 55, 25)}
    ${star(66, 55, 25)}

    <path
      d="M42 71 H54"
      stroke="${C.gold}"
      stroke-width="2.5"
    />
  `, 'pdt-badge-art badge-perfect'),

  // 20콤보
  // 속도선과 등번호
  combo20: svg(`
    ${hexBadge()}

    <path
      d="
        M53 14
        L34 44
        H46
        L40 74
        L64 40
        H51
        L59 14 Z
      "
      fill="${C.blue}"
      opacity=".18"
    />

    <g
      stroke="${C.blue}"
      stroke-width="3"
    >
      <path d="M22 28 H44"/>
      <path d="M19 34 H34"/>
      <path d="M51 66 H74"/>
      <path d="M61 72 H76"/>
    </g>

    ${number(20, 48, 61, 43)}
  `, 'pdt-badge-art badge-combo20'),

  // 다섯 코스 완주 (2026-12-19 시야 코스를 빼서 오각형과 다섯 지점, id 는 저장된 배지 때문에 course6 그대로)
  course6: svg(`
    ${hexBadge(C.paper, C.ink)}

    <path
      d="M48 21 L72.7 39 L63.3 68 L32.7 68 L23.3 39 Z"
      stroke="${C.blue}"
      stroke-width="2.1"
      fill="${C.paper2}"
    />

    <g
      fill="${C.paper}"
      stroke="${C.blue}"
      stroke-width="2.5"
    >
      <circle cx="48" cy="21" r="4.4"/>
      <circle cx="72.7" cy="39" r="4.4"/>
      <circle cx="63.3" cy="68" r="4.4"/>
      <circle cx="32.7" cy="68" r="4.4"/>
      <circle cx="23.3" cy="39" r="4.4"/>
    </g>

    ${number(5, 48, 52, 34)}
  `, 'pdt-badge-art badge-course6'),

  // 이번 주 3일 훈련
  // 종이 달력
  week3: svg(`
    <rect
      x="10"
      y="15"
      width="76"
      height="70"
      rx="11"
      fill="${C.paper}"
      stroke="${C.ink}"
      stroke-width="3"
    />

    <path
      d="
        M10 26
        Q10 15 21 15
        H75
        Q86 15 86 26
        V34
        H10 Z
      "
      fill="${C.blue}"
      stroke="${C.ink}"
      stroke-width="2.7"
    />

    <g
      stroke="${C.ink}"
      stroke-width="4"
    >
      <path d="M28 8 V23"/>
      <path d="M48 8 V23"/>
      <path d="M68 8 V23"/>
    </g>

    ${number(3, 48, 70, 42)}

    <g
      stroke="${C.blue}"
      stroke-width="2.4"
    >
      <path d="M22 56 L25 59 L30 53"/>
      <path d="M66 56 L69 59 L74 53"/>
    </g>
  `, 'pdt-badge-art badge-week3'),

  // 모든 기본 게임 경험
  // 겹쳐진 스포츠 카드
  all7: svg(`
    <g transform="rotate(-12 48 48)">
      <rect
        x="12"
        y="14"
        width="59"
        height="73"
        rx="7"
        fill="${C.paper2}"
        stroke="${C.ink}"
        stroke-width="2.5"
      />
    </g>

    <g transform="rotate(8 48 48)">
      <rect
        x="27"
        y="10"
        width="58"
        height="73"
        rx="7"
        fill="${C.blue}"
        stroke="${C.ink}"
        stroke-width="2.5"
      />
    </g>

    <rect
      x="20"
      y="9"
      width="56"
      height="76"
      rx="7"
      fill="${C.paper}"
      stroke="${C.ink}"
      stroke-width="3"
    />

    <path
      d="M28 20 H68 M28 74 H68"
      stroke="${C.ink}"
      stroke-width="1.5"
    />

    ${number(7, 48, 64, 51)}

    <path
      d="M33 69 H63"
      stroke="${C.blue}"
      stroke-width="2.4"
    />
  `, 'pdt-badge-art badge-all7')
};

// ==================================================
// Level emblems
// ==================================================

const LEVEL_SHIELD = `
  M48 12
  L76 21
  V45
  C76 63 65 76 48 84
  C31 76 20 63 20 45
  V21 Z
`;

const levelShield = (
  fill = C.paper,
  stroke = C.ink
) => `
<path
  d="${LEVEL_SHIELD}"
  fill="${fill}"
  stroke="${stroke}"
  stroke-width="3"
/>`;

const wings = (fill = C.paper) => `
<g
  fill="${fill}"
  stroke="${C.ink}"
  stroke-width="2.5"
>
  <path
    d="
      M25 30
      L4 24
      L8 37
      L15 40
      L10 41
      L15 51
      L24 55 Z
    "
  />

  <path
    d="
      M71 30
      L92 24
      L88 37
      L81 40
      L86 41
      L81 51
      L72 55 Z
    "
  />

  <path d="M10 34 L23 38"/>
  <path d="M86 34 L73 38"/>
</g>`;

const chevron = (y, color = C.ink) => `
<path
  d="M33 ${y} L48 ${y + 9} L63 ${y}"
  fill="none"
  stroke="${color}"
  stroke-width="4"
/>`;

const levelRays = `
<g
  class="pdt-level-rays"
  stroke="${C.goldShade || C.shade}"
  stroke-width="3"
>
  <path d="M8 16 L14 21" style="--note:0"/>
  <path d="M26 4 L29 11" style="--note:1"/>
  <path d="M48 1 V7" style="--note:2"/>
  <path d="M70 4 L67 11" style="--note:3"/>
  <path d="M88 16 L82 21" style="--note:4"/>
</g>`;

const levelSVG = (body, id) => svg(
  `${body}${levelRays}`,
  `pdt-level-art level-${id}`
);

const LEVELS = {

  // Rookie
  // 기본 방패와 하나의 계급선
  rookie: levelSVG(`
    ${levelShield()}

    <circle
      cx="48"
      cy="40"
      r="10"
      fill="${C.paper2}"
      stroke="${C.ink}"
      stroke-width="2.5"
    />

    ${puck(48, 40, .47)}
    ${chevron(56)}
  `, 'rookie'),

  // Prospect
  // 이중 계급선과 스틱
  prospect: levelSVG(`
    ${levelShield()}

    ${crossedSticks(48, 36, .48)}

    ${chevron(49)}
    ${chevron(58, C.blue)}
  `, 'prospect'),

  // Playmaker
  // 중앙 패스 경로와 붉은 띠
  playmaker: levelSVG(`
    ${levelShield()}

    <path
      d="M22 25 H74 V34 H22 Z"
      fill="${C.blue}"
    />

    <path
      d="M33 55 L48 42 L63 55 L48 67 Z"
      stroke="${C.ink}"
      stroke-width="2.2"
      stroke-dasharray="4 3"
    />

    <g
      fill="${C.paper}"
      stroke="${C.ink}"
      stroke-width="2.4"
    >
      <circle cx="33" cy="55" r="4.5"/>
      <circle cx="63" cy="55" r="4.5"/>
      <circle cx="48" cy="67" r="4.5"/>
    </g>

    <circle
      cx="48"
      cy="42"
      r="5"
      fill="${C.blue}"
      stroke="${C.ink}"
      stroke-width="2"
    />
  `, 'playmaker'),

  // All-Star
  // 검정 방패와 금색 별
  allstar: levelSVG(`
    ${levelShield(C.ink)}

    <path
      d="
        M48 18
        L70 25
        V45
        C70 59 62 70 48 77
        C34 70 26 59 26 45
        V25 Z
      "
      stroke="${C.gold}"
      stroke-width="1.7"
    />

    ${star(48, 42, 40)}

    <path
      d="M38 63 L48 69 L58 63"
      stroke="${C.gold}"
      stroke-width="2.5"
    />
  `, 'allstar'),

  // Elite
  // 양쪽 날개와 두 개의 금색 계급선
  elite: levelSVG(`
    ${wings(C.paper)}

    ${levelShield(C.ink)}

    <path
      d="
        M48 18
        L70 25
        V45
        C70 59 62 70 48 77
        C34 70 26 59 26 45
        V25 Z
      "
      stroke="${C.gold}"
      stroke-width="1.7"
    />

    ${star(48, 37, 32)}

    ${chevron(49, C.gold)}
    ${chevron(57, C.gold)}
  `, 'elite'),

  // Legend
  // 금색 날개와 왕관
  legend: levelSVG(`
    ${wings(C.gold)}

    ${levelShield(C.gold, C.ink)}

    <path
      d="
        M48 15
        L73 23
        V45
        C73 60 63 73 48 80 Z
      "
      fill="${C.shade}"
      opacity=".72"
    />

    <path
      d="
        M48 20
        L68 27
        V44
        C68 57 61 67 48 74
        C35 67 28 57 28 44
        V27 Z
      "
      fill="${C.ink}"
      stroke="${C.ink}"
      stroke-width="2"
    />

    ${star(48, 47, 35)}

    <path
      d="
        M29 22
        L26 7
        L39 15
        L48 4
        L57 15
        L70 7
        L67 22 Z
      "
      fill="${C.gold}"
      stroke="${C.ink}"
      stroke-width="2.5"
    />

    <path
      d="M34 19 H62"
      stroke="${C.light}"
      stroke-width="1.8"
    />
  `, 'legend')
};

// ==================================================
// Card patches
// ==================================================

const PATCHES = {

  first: svg(`
    ${medalRing(C.paper)}

    ${crossedSticks(48, 42, .9)}

    ${puck(48, 61, .72)}
  `, 'pdt-patch-art patch-art-first'),

  star: svg(`
    ${shield(C.ink)}

    ${star(48, 43, 48)}

    <path
      d="M36 66 L48 73 L60 66"
      stroke="${C.gold}"
      stroke-width="3"
    />
  `, 'pdt-patch-art patch-art-star'),

  map: svg(`
    ${hexBadge(C.paper)}

    <path
      d="M26 59 L38 30 L58 64 L72 35"
      stroke="${C.blue}"
      stroke-width="3.3"
      stroke-dasharray="5 5"
    />

    <g
      stroke="${C.ink}"
      stroke-width="2.6"
      fill="${C.paper}"
    >
      <circle cx="26" cy="59" r="5"/>
      <circle cx="38" cy="30" r="5"/>
      <circle cx="58" cy="64" r="5"/>
    </g>

    <circle
      cx="72"
      cy="35"
      r="6"
      fill="${C.blue}"
      stroke="${C.ink}"
      stroke-width="2.6"
    />
  `, 'pdt-patch-art patch-art-map'),

  all: svg(`
    ${medalRing(C.gold, C.goldInk)}

    <circle
      cx="48"
      cy="48"
      r="31"
      fill="${C.ink}"
    />

    ${number(7, 48, 63, 43, C.paper)}

    ${star(48, 25, 17)}

    <path
      d="M34 70 H62"
      stroke="${C.gold}"
      stroke-width="2.5"
    />
  `, 'pdt-patch-art patch-art-all')
};

// ==================================================
// Red puck on player card
// ==================================================

const PLAYER_PUCK = svg(`
  <g
    stroke="${C.ink}"
    stroke-width="2.4"
  >
    <path d="M5 22 H37"/>
    <path d="M14 31 H32"/>
    <path d="M3 40 H36"/>
  </g>

  <g class="pdt-rim-dash">
    <circle
      cx="63"
      cy="31"
      r="27"
      stroke="${C.ink}"
      stroke-width="2.2"
      stroke-dasharray="5 4"
    />
  </g>

  <g class="pdt-rim-gold">
    <circle
      cx="63"
      cy="31"
      r="27"
      stroke="${C.goldInk}"
      stroke-width="2"
    />

    <circle
      cx="63"
      cy="31"
      r="24"
      stroke="${C.gold}"
      stroke-width="3"
    />

    <path
      d="M77 5 V15 M72 10 H82"
      stroke="${C.goldInk}"
      stroke-width="2.3"
    />
  </g>

  ${puck(63, 31, 1.08, '#2B3950')}
`, 'pdt-player-puck', '0 0 96 62', 96, 62);

// ==================================================
// Rink background
// ==================================================

const faceoffCircle = (x, y, r = 46) => `
<g transform="translate(${x} ${y})">
  <circle
    cx="0"
    cy="0"
    r="${r}"
    stroke="${C.red}"
    stroke-width="2.1"
  />

  <circle
    cx="0"
    cy="0"
    r="4.3"
    fill="${C.red}"
  />

  <g
    stroke="${C.red}"
    stroke-width="1.8"
  >
    <path d="M-12 -9 H-5 V-16"/>
    <path d="M12 -9 H5 V-16"/>
    <path d="M-12 9 H-5 V16"/>
    <path d="M12 9 H5 V16"/>

    <path d="M-9 -46 V-52"/>
    <path d="M9 -46 V-52"/>
    <path d="M-9 46 V52"/>
    <path d="M9 46 V52"/>
  </g>
</g>`;

const RINK = svg(`
  <rect
    x="6"
    y="6"
    width="588"
    height="348"
    rx="78"
    stroke="${C.ink}"
    stroke-width="2.3"
  />

  <rect
    x="12"
    y="12"
    width="576"
    height="336"
    rx="73"
    stroke="${C.ink}"
    stroke-width=".85"
  />

  <path
    d="M300 7 V353"
    stroke="${C.red}"
    stroke-width="3"
    stroke-dasharray="10 5"
  />

  <g
    stroke="${C.blue}"
    stroke-width="4"
  >
    <path d="M202 8 V352"/>
    <path d="M398 8 V352"/>
  </g>

  <g
    stroke="${C.red}"
    stroke-width="1.8"
  >
    <path d="M57 12 V348"/>
    <path d="M543 12 V348"/>
  </g>

  <circle
    cx="300"
    cy="180"
    r="51"
    stroke="${C.blue}"
    stroke-width="2.6"
  />

  <circle
    cx="300"
    cy="180"
    r="5"
    fill="${C.blue}"
  />

  ${faceoffCircle(119, 94)}
  ${faceoffCircle(119, 266)}
  ${faceoffCircle(481, 94)}
  ${faceoffCircle(481, 266)}

  <g fill="${C.red}">
    <circle cx="222" cy="94" r="4"/>
    <circle cx="222" cy="266" r="4"/>
    <circle cx="378" cy="94" r="4"/>
    <circle cx="378" cy="266" r="4"/>
  </g>

  <g
    stroke="${C.blue}"
    stroke-width="1.8"
    fill="${C.blue}"
    fill-opacity=".18"
  >
    <path
      d="
        M57 152
        A28 28 0 0 1 57 208
        Z
      "
    />

    <path
      d="
        M543 152
        A28 28 0 0 0 543 208
        Z
      "
    />
  </g>

  <g
    stroke="${C.red}"
    stroke-width="2"
  >
    <path d="M57 162 H45 V198 H57"/>
    <path d="M543 162 H555 V198 H543"/>
  </g>
`, 'pdt-rink-art', '0 0 600 360', 600, 360,
'preserveAspectRatio="none"');

// ==================================================
// Public assets
// ==================================================

export const ART2 = {
  badges: BADGES,
  levels: LEVELS,
  patches: PATCHES,
  puck: PLAYER_PUCK,
  rink: RINK
};

export const BADGE_NAMES = {
  first: '첫 훈련',
  stars10: '별 10개',
  stars30: '별 30개',
  perfect: '첫 별 3개',
  combo20: '20콤보',
  course6: '코스 정복',
  week3: '이번 주 3일',
  all7: '올라운더'
};

export const LEVEL_NAMES = {
  rookie: 'Rookie',
  prospect: 'Prospect',
  playmaker: 'Playmaker',
  allstar: 'All-Star',
  elite: 'Elite',
  legend: 'Legend'
};

export const PATCH_NAMES = {
  first: '첫 훈련 패치',
  star: '별 패치',
  map: '코스 정복 패치',
  all: '올라운더 패치'
};

// ==================================================
// Helpers
// ==================================================

function hasAsset(collection, id) {
  return Object.prototype.hasOwnProperty.call(
    collection,
    id
  );
}

function normalizeId(value, prefix = '') {
  const id = String(value || '')
    .trim()
    .toLowerCase();

  return prefix && id.startsWith(prefix)
    ? id.slice(prefix.length)
    : id;
}

function restartAnimation(el, className) {
  if (!el) return;

  el.classList.remove(className);

  void el.offsetWidth;

  el.classList.add(className);
}

function getClassId(el, prefix) {
  if (!el) return '';

  const cls = Array.from(el.classList)
    .find(name => name.startsWith(prefix));

  return cls ? cls.slice(prefix.length) : '';
}

// ==================================================
// Badge rendering
// ==================================================

// .pc-badge 또는 내부 i를 전달할 수 있음
//
// renderBadge(el, 'first', true);

export function renderBadge(el, id, got = false) {
  if (!el) return;

  const key = normalizeId(id);

  if (!hasAsset(BADGES, key)) return;

  const root = el.matches('.pc-badge')
    ? el
    : el.closest('.pc-badge') || el;

  let slot = root.matches('i')
    ? root
    : root.querySelector(':scope > i');

  if (!slot) {
    slot = document.createElement('i');
    root.prepend(slot);
  }

  const earned = !!got;

  if (
    slot.dataset.artId !== key ||
    !slot.querySelector('svg')
  ) {
    slot.innerHTML = BADGES[key];
    slot.dataset.artId = key;
  }

  root.dataset.badge = key;
  root.classList.toggle('got', earned);

  slot.setAttribute('role', 'img');
  slot.setAttribute(
    'aria-label',
    `${BADGE_NAMES[key]}, ${earned ? '획득' : '잠김'}`
  );

  if (!earned) {
    root.classList.remove('pdt-earned');
  }
}

// 새 배지를 실제로 획득한 순간에만 호출
//
// playBadge(el, 'perfect', sfx);

export function playBadge(el, id, sfx) {
  if (!el) return;

  const root = el.closest('.pc-badge') || el;
  const key = normalizeId(id);

  if (!hasAsset(BADGES, key)) return;

  renderBadge(root, key, true);

  restartAnimation(root, 'pdt-earned');

  sfx?.badge?.();
}

// ==================================================
// Level rendering
// ==================================================

// renderLevelEmblem(el, 'rookie');
// renderLevelEmblem(el, 'legend');

export function renderLevelEmblem(el, levelId) {
  if (!el) return;

  const key = normalizeId(levelId)
    .replace(/[\s_-]/g, '');

  if (!hasAsset(LEVELS, key)) return;

  let art = el.querySelector(':scope > .pdt-level-slot');

  if (!art) {
    art = document.createElement('span');

    art.className = 'pdt-level-slot';

    el.prepend(art);
  }

  if (
    art.dataset.level !== key ||
    !art.querySelector('svg')
  ) {
    art.innerHTML = LEVELS[key];
    art.dataset.level = key;
  }

  el.dataset.level = key;

  art.setAttribute('role', 'img');
  art.setAttribute('aria-label', LEVEL_NAMES[key]);
}

// 실제 승급 순간에만 호출
//
// playLevelUp(el, 'elite', sfx);

export function playLevelUp(el, levelId, sfx) {
  if (!el) return;

  const key = normalizeId(levelId)
    .replace(/[\s_-]/g, '');

  if (!hasAsset(LEVELS, key)) return;

  renderLevelEmblem(el, key);

  restartAnimation(el, 'pdt-level-up');

  sfx?.levelUp?.();
}

// ==================================================
// Patches
// ==================================================

// renderPatch(el, 'star');
// renderPatch(el, 'patch-map');
// renderPatch(el, 'none');

export function renderPatch(el, id) {
  if (!el) return;

  const key = normalizeId(id, 'patch-');

  for (const name of Object.keys(PATCHES)) {
    el.classList.remove(`patch-${name}`);
  }

  if (!hasAsset(PATCHES, key)) {
    el.hidden = true;
    el.innerHTML = '';
    el.removeAttribute('aria-label');
    delete el.dataset.patch;

    return;
  }

  el.hidden = false;

  el.classList.add(`patch-${key}`);

  if (
    el.dataset.patch !== key ||
    !el.querySelector('svg')
  ) {
    el.innerHTML = PATCHES[key];
    el.dataset.patch = key;
  }

  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', PATCH_NAMES[key]);
}

// ==================================================
// Player card puck
// ==================================================

// 선수 카드의 pc-top 안에 그림을 추가
// 기존 pc-puck 자리가 있으면 재사용

export function renderPlayerPuck(card) {
  if (!card) return;

  const top = card.querySelector('.pc-top');

  if (!top) return;

  let slot = card.querySelector('.pc-puck');

  if (!slot) {
    slot = document.createElement('span');

    slot.className = 'pc-puck';
    slot.setAttribute('aria-hidden', 'true');

    const ovr = top.querySelector(':scope > .pc-ovr');

    if (ovr) {
      top.insertBefore(slot, ovr);
    } else {
      top.append(slot);
    }
  }

  if (!slot.querySelector('.pdt-player-puck')) {
    slot.innerHTML = PLAYER_PUCK;
  }
}

// 기존 class와 data-level을 읽어 카드 장식 렌더링
//
// renderPlayerArt(document.querySelector('.player-card'));

export function renderPlayerArt(card) {
  if (!card) return;

  const level = card.querySelector('.pc-level');
  const patch = card.querySelector('.pc-patch');

  if (level) {
    renderLevelEmblem(
      level,
      level.dataset.level || 'rookie'
    );
  }

  if (patch) {
    const patchId =
      getClassId(patch, 'patch-') ||
      getClassId(card, 'patch-') ||
      'none';

    renderPatch(patch, patchId);
  }

  renderPlayerPuck(card);
}

// ==================================================
// Experience bar
// ==================================================

// 0~100 기준
//
// setLevelProgress(el, 65);
// setLevelProgress(el, 65, false);
//
// el에는 pc-xp 또는 내부 i 전달 가능

export function setLevelProgress(
  el,
  percent,
  animate = true
) {
  if (!el) return;

  const bar = el.matches('i')
    ? el
    : el.querySelector('i');

  if (!bar) return;

  const input = Number.parseFloat(percent);

  const value = Number.isFinite(input)
    ? Math.max(0, Math.min(100, input))
    : 0;

  bar.classList.toggle('pdt-no-transition', !animate);

  bar.style.setProperty('--p', `${value}%`);

  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(value));

  if (!bar.hasAttribute('aria-label')) {
    bar.setAttribute('aria-label', '다음 레벨 진행률');
  }

  if (animate && !bar.dataset.initialized) {
    restartAnimation(bar, 'pdt-xp-enter');
  }

  bar.dataset.initialized = 'true';
}

// ==================================================
// Course training gain
// ==================================================

// playTrainGain(el, 'WIDE', 3, '와이드 훈련 포인트');

export function playTrainGain(
  el,
  name,
  amount,
  description = ''
) {
  if (!el) return;

  const n = Math.trunc(Number(amount));

  const value = Number.isFinite(n)
    ? Math.max(0, n)
    : 0;

  const nameEl = el.querySelector('.tg-name');
  const plusEl = el.querySelector('.tg-plus');
  const noteEl = el.querySelector('small');

  if (nameEl) nameEl.textContent = String(name);
  if (plusEl) plusEl.textContent = `+${value}`;

  if (noteEl && description) {
    noteEl.textContent = description;
  }

  el.hidden = false;

  restartAnimation(el, 'pdt-gain-in');
}

// ==================================================
// Locker previews
// ==================================================

const LOCKER_IDS = new Set([
  'frame-paper',
  'frame-ink',
  'frame-red',
  'frame-gold',

  'tape-plain',
  'tape-stripe',
  'tape-check',
  'tape-gold',

  'rim-none',
  'rim-dash',
  'rim-gold',

  'patch-first',
  'patch-star',
  'patch-map',
  'patch-all'
]);

export function renderLockerItem(el, itemId) {
  if (!el) return;

  const id = normalizeId(itemId);

  if (!LOCKER_IDS.has(id)) return;

  let preview = el.querySelector(
    ':scope > .pdt-lk-preview'
  );

  if (!preview) {
    preview = document.createElement('span');

    preview.className = 'pdt-lk-preview';
    preview.setAttribute('aria-hidden', 'true');

    el.prepend(preview);
  }

  if (preview.dataset.item === id) return;

  preview.dataset.item = id;
  preview.className = `pdt-lk-preview ${id}`;

  if (id.startsWith('frame-')) {
    preview.innerHTML = `
      <span class="pdt-mini-card">
        <span class="pdt-mini-head"></span>
        <span class="pdt-mini-hex"></span>
        <span class="pdt-mini-rule"></span>
      </span>
    `;

    return;
  }

  if (id.startsWith('tape-')) {
    preview.innerHTML = `
      <span class="pdt-mini-tape"></span>
    `;

    return;
  }

  if (id.startsWith('rim-')) {
    preview.innerHTML = PLAYER_PUCK;

    return;
  }

  if (id.startsWith('patch-')) {
    const key = id.slice(6);

    preview.innerHTML = PATCHES[key];
  }
}

export function renderLocker(root) {
  if (!root) return;

  root.querySelectorAll(
    '.pc-lk-row .pc-lk[data-lk]'
  ).forEach(el => {
    renderLockerItem(el, el.dataset.lk);
  });
}

// ==================================================
// Rink map background
// ==================================================

// 3x3 그리드 요소를 직접 전달
//
// renderRink(courseGrid);

export function renderRink(grid) {
  if (!grid) return;

  grid.classList.add('pdt-rink-grid');

  if (getComputedStyle(grid).position === 'static') {
    grid.classList.add('pdt-rink-position');
  }

  let layer = grid.querySelector(
    ':scope > .pdt-rink-layer'
  );

  if (!layer) {
    layer = document.createElement('div');

    layer.className = 'pdt-rink-layer';
    layer.setAttribute('aria-hidden', 'true');

    grid.append(layer);
  }

  if (!layer.querySelector('svg')) {
    layer.innerHTML = RINK;
  }
}

// ==================================================
// Initial mounting
// ==================================================

// 기존에 만들어진 HTML의 상태를 읽어 초기화
// 최초 렌더링에서는 효과음을 재생하지 않음
//
// mountPlayerArt(document.querySelector('#panel-card'));

export function mountPlayerArt(root) {
  if (!root) return;

  const cards = root.querySelectorAll('.player-card');

  cards.forEach(renderPlayerArt);

  root.querySelectorAll(
    '.pc-badge[data-badge]'
  ).forEach(el => {
    renderBadge(
      el,
      el.dataset.badge,
      el.classList.contains('got')
    );
  });

  renderLocker(root);
}
