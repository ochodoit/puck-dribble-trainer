// 그림 자산 1부 (2026-12-14 ChatGPT GPT-6.3 Astra 디자인, Claude 통합): 별, 완주 도장, 콤보, 보호막, 피버, 기록 유령, 미션 체크
// 인라인 SVG 문자열과 그리는 함수. 색은 CSS 변수(style.css 끝의 그림 자산 부분)
// Puck Dribble Trainer
// Visual assets 01
// Vanilla JS / Inline SVG / No dependencies

const svg = (
  viewBox,
  body,
  className = '',
  width = 24,
  height = width
) => `
<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="${viewBox}"
  width="${width}"
  height="${height}"
  class="pdt-art ${className}"
  fill="none"
  stroke-linecap="round"
  stroke-linejoin="round"
  focusable="false"
  aria-hidden="true"
>
  ${body}
</svg>`;

// --------------------------------------------------
// 01. Stars
// --------------------------------------------------

const STAR_PATH = `
  M24 3.4
  Q24.8 3.4 25.3 4.6
  L31.1 16.1
  L43.8 18
  Q45.5 18.3 44.3 19.7
  L35.1 28.6
  L37.3 41.2
  Q37.6 43 36 42.2
  L24 36
  L12 42.2
  Q10.4 43 10.7 41.2
  L12.9 28.6
  L3.7 19.7
  Q2.5 18.3 4.2 18
  L16.9 16.1
  L22.7 4.6
  Q23.2 3.4 24 3.4
  Z
`;

const SMALL_STAR_PATH = `
  M8 1.2
  L10.1 5.5
  L14.9 6.2
  L11.45 9.55
  L12.25 14.3
  L8 12.05
  L3.75 14.3
  L4.55 9.55
  L1.1 6.2
  L5.9 5.5
  Z
`;

export const ART = {

  // 결과 화면 획득 별
  starOn: svg(
    '0 0 48 48',
    `
    <path
      d="${STAR_PATH}"
      fill="var(--gold, #E6B84D)"
    />

    <path
      d="
        M24 24
        L35.1 28.6
        L37.3 41.2
        Q37.6 43 36 42.2
        L24 36
        Z
      "
      fill="var(--gold-shade, #B88727)"
    />

    <path
      d="
        M24 24
        L12.9 28.6
        L3.7 19.7
        L16.9 16.1
        Z
      "
      fill="var(--gold-light, #FFE5A0)"
      opacity=".68"
    />

    <path
      d="
        M24 5.4
        L24 24
        L16.9 16.1
        Z
      "
      fill="var(--gold-light, #FFE5A0)"
      opacity=".72"
    />

    <path
      d="M24 24 L24 35.8"
      stroke="var(--gold-ink, #805D19)"
      stroke-width=".7"
      opacity=".38"
    />

    <path
      d="${STAR_PATH}"
      stroke="var(--gold-ink, #805D19)"
      stroke-width="1.6"
    />

    <path
      d="M9 20.2 L16.5 19.1"
      stroke="var(--gold-light, #FFE5A0)"
      stroke-width="1.7"
    />
    `,
    'pdt-star pdt-star-on',
    48
  ),

  // 결과 화면 미획득 별
  starOff: svg(
    '0 0 48 48',
    `
    <path
      d="${STAR_PATH}"
      fill="var(--paper-2, #EAE5D9)"
      stroke="var(--star-empty-line, #AAA396)"
      stroke-width="1.5"
    />

    <path
      d="M24 8 L24 23.8 L13.3 28.5"
      stroke="var(--star-empty-line, #AAA396)"
      stroke-width=".85"
      opacity=".38"
    />

    <path
      d="M24 23.8 L34.7 28.5"
      stroke="var(--star-empty-line, #AAA396)"
      stroke-width=".85"
      opacity=".38"
    />
    `,
    'pdt-star pdt-star-off',
    48
  ),

  // 게임 카드 및 HUD용 작은 별
  starSmallOn: svg(
    '0 0 16 16',
    `
    <path
      d="${SMALL_STAR_PATH}"
      fill="var(--gold, #E6B84D)"
    />

    <path
      d="M8 8 L11.45 9.55 L12.25 14.3 L8 12.05 Z"
      fill="var(--gold-shade, #B88727)"
    />

    <path
      d="${SMALL_STAR_PATH}"
      stroke="var(--gold-ink, #805D19)"
      stroke-width="1.05"
    />
    `,
    'pdt-star-small pdt-star-small-on',
    16
  ),

  starSmallOff: svg(
    '0 0 16 16',
    `
    <path
      d="${SMALL_STAR_PATH}"
      fill="none"
      stroke="currentColor"
      stroke-width="1.1"
    />
    `,
    'pdt-star-small pdt-star-small-off',
    16
  ),

  // 별 획득 순간의 작은 방사형 잉크선
  starBurst: svg(
    '0 0 64 64',
    `
    <g
      stroke="var(--gold-shade, #B88727)"
      stroke-width="1.8"
    >
      <path d="M32 2 V7"/>
      <path d="M55 12 L51.5 15.5"/>
      <path d="M62 31 H57"/>
      <path d="M54 53 L50.5 49.5"/>
      <path d="M10 53 L13.5 49.5"/>
      <path d="M2 31 H7"/>
      <path d="M9 12 L12.5 15.5"/>
    </g>
    `,
    'pdt-star-burst',
    64
  ),

  // --------------------------------------------------
  // 02. Course completion stamp
  // --------------------------------------------------

  stamp: svg(
    '0 0 120 68',
    `
    <g
      stroke="currentColor"
      fill="none"
    >
      <rect
        x="3"
        y="3"
        width="114"
        height="62"
        rx="7"
        stroke-width="2.6"
      />

      <rect
        x="7.5"
        y="7.5"
        width="105"
        height="53"
        rx="4"
        stroke-width="1"
      />

      <path
        d="M14 16 H38 M82 16 H106"
        stroke-width="1.1"
      />

      <path
        d="M14 52 H38 M82 52 H106"
        stroke-width="1.1"
      />

      <path
        d="M45 16 H75"
        stroke-width="2.2"
      />

      <path
        d="M45 52 H75"
        stroke-width="2.2"
      />

      <path
        d="M13 29 L18 34 L13 39"
        stroke-width="1.5"
      />

      <path
        d="M107 29 L102 34 L107 39"
        stroke-width="1.5"
      />
    </g>

    <text
      x="60"
      y="44"
      text-anchor="middle"
      fill="currentColor"
      font-family="'Noto Serif KR', serif"
      font-size="29"
      font-weight="900"
      letter-spacing="3"
    >완주</text>

    <g
      fill="currentColor"
      opacity=".55"
    >
      <circle cx="18" cy="11.8" r=".65"/>
      <circle cx="102" cy="56.5" r=".75"/>
      <circle cx="27" cy="56.5" r=".55"/>
      <circle cx="94" cy="11.8" r=".55"/>
    </g>
    `,
    'pdt-stamp-art',
    120,
    68
  ),

  // --------------------------------------------------
  // 03. Combo
  // --------------------------------------------------

  // 등번호를 넣는 가로형 스포츠 배지
  comboBadge: svg(
    '0 0 68 42',
    `
    <path
      d="
        M15 2
        H58
        Q65 2 65 9
        V33
        Q65 40 58 40
        H15
        L5 33
        V9
        Z
      "
      fill="var(--ink, #161616)"
      stroke="var(--ink, #161616)"
      stroke-width="1.4"
    />

    <path
      d="M17 5 H57 Q61.5 5 61.5 9"
      stroke="var(--paper, #F4F1EA)"
      stroke-width=".8"
      opacity=".36"
    />

    <path
      d="M17 37 H57 Q61.5 37 61.5 33"
      stroke="var(--paper, #F4F1EA)"
      stroke-width=".8"
      opacity=".36"
    />

    <g
      stroke="var(--paper, #F4F1EA)"
      stroke-width="1.5"
      opacity=".9"
    >
      <path d="M8.5 17 L12.5 13"/>
      <path d="M8.5 22 L12.5 18"/>
      <path d="M8.5 27 L12.5 23"/>
    </g>

    <path
      d="M58 13 V29"
      stroke="var(--red, #C8352B)"
      stroke-width="2.4"
    />
    `,
    'pdt-combo-badge',
    68,
    42
  ),

  // 콤보 보호막
  shield: svg(
    '0 0 24 24',
    `
    <path
      d="
        M12 2.4
        L20.1 5.5
        V11.2
        C20.1 16.2 16.8 19.7 12 21.6
        C7.2 19.7 3.9 16.2 3.9 11.2
        V5.5
        Z
      "
      fill="var(--paper, #F4F1EA)"
      stroke="currentColor"
      stroke-width="1.6"
    />

    <path
      d="
        M12 5.7
        L17.2 7.6
        V11.3
        C17.2 14.5 15.2 16.9 12 18.4
        Z
      "
      fill="currentColor"
      opacity=".13"
    />

    <path
      d="M8.1 11.8 L10.8 14.4 L16.1 9.1"
      stroke="currentColor"
      stroke-width="1.9"
    />
    `,
    'pdt-shield',
    24
  ),

  // 보호막 소진 상태
  shieldOff: svg(
    '0 0 24 24',
    `
    <path
      d="
        M12 2.4
        L20.1 5.5
        V11.2
        C20.1 16.2 16.8 19.7 12 21.6
        C7.2 19.7 3.9 16.2 3.9 11.2
        V5.5
        Z
      "
      stroke="currentColor"
      stroke-width="1.4"
      stroke-dasharray="3 3"
    />

    <path
      d="M8.5 12 H15.5"
      stroke="currentColor"
      stroke-width="1.5"
    />
    `,
    'pdt-shield pdt-shield-off',
    24
  ),

  // 피버
  // 두 개의 스피드 라인과 번개
  fever: svg(
    '0 0 32 24',
    `
    <path
      d="
        M20 1.8
        L10.8 13.2
        H17.3
        L14.7 22.2
        L27 9.5
        H20.1
        L24.1 1.8
        Z
      "
      fill="currentColor"
      stroke="currentColor"
      stroke-width="1"
    />

    <path
      d="M3 8 H11"
      stroke="currentColor"
      stroke-width="1.7"
    />

    <path
      d="M1.5 12 H7.5"
      stroke="currentColor"
      stroke-width="1.7"
    />

    <path
      d="M5.5 16 H12"
      stroke="currentColor"
      stroke-width="1.7"
    />
    `,
    'pdt-fever-icon',
    32,
    24
  ),

  // --------------------------------------------------
  // 04. Personal record ghost
  // --------------------------------------------------

  // 과거 기록의 움직임을 표현하는 유령 퍽
  ghost: svg(
    '0 0 32 24',
    `
    <g
      stroke="currentColor"
      stroke-width="1.5"
    >
      <path d="M2 7.5 H9"/>
      <path d="M5 11.5 H10"/>
      <path d="M1 15.5 H8"/>

      <path
        d="
          M12 11
          C12 5.9 15.6 2.8 20.4 2.8
          C25.2 2.8 28.5 6.3 28.5 11
          V20.6
          L24.4 18.1
          L20.4 20.8
          L16.3 18.1
          L12 20.6
          Z
        "
        fill="var(--paper, #F4F1EA)"
      />
    </g>

    <g fill="currentColor">
      <ellipse cx="17.8" cy="10.5" rx="1.1" ry="1.65"/>
      <ellipse cx="23.2" cy="10.5" rx="1.1" ry="1.65"/>
    </g>
    `,
    'pdt-ghost-icon',
    32,
    24
  ),

  // --------------------------------------------------
  // 05. Daily missions
  // --------------------------------------------------

  check: svg(
    '0 0 24 24',
    `
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      stroke-width="1.5"
      class="pdt-check-ring"
    />

    <path
      d="M7.7 12.2 L10.6 15.1 L16.6 8.9"
      stroke="currentColor"
      stroke-width="2"
      pathLength="1"
      class="pdt-check-line"
    />
    `,
    'pdt-check',
    24
  ),

  // 주간 훈련 횟수
  calendar: svg(
    '0 0 24 24',
    `
    <g
      stroke="currentColor"
      stroke-width="1.5"
    >
      <rect
        x="3"
        y="5"
        width="18"
        height="16"
        rx="3"
      />

      <path d="M3 9.5 H21"/>
      <path d="M7.5 3 V7"/>
      <path d="M16.5 3 V7"/>
      <path d="M8 14.5 L10.7 17.1 L16 12.3"/>
    </g>
    `,
    'pdt-calendar',
    24
  )

};

// --------------------------------------------------
// Rendering helpers
// --------------------------------------------------

function clampCount(value, max = 3) {
  const n = Math.trunc(Number(value));

  return Number.isFinite(n)
    ? Math.max(0, Math.min(max, n))
    : 0;
}

// 결과 화면 별 3개
//
// 사용 예시
// renderResultStars(
//   document.querySelector('.star-result .stars'),
//   earnedStars
// );
//
// 기존 사운드 타이머는 그대로 유지
// CSS가 450 / 750 / 1050ms에 맞춰 표시

export function renderResultStars(el, count) {
  if (!el) return;

  const n = clampCount(count);

  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `별 3개 중 ${n}개 획득`);

  el.innerHTML = Array.from(
    { length: 3 },
    (_, i) => `
      <i class="${i < n ? 'on' : ''}" aria-hidden="true">
        ${ART.starOff}
        ${ART.starOn}
        ${ART.starBurst}
      </i>
    `
  ).join('');
}

// CSS 지연 없이 기존 JS 타이머에서
// 직접 .on을 붙이는 경우 사용
//
// 먼저 prepareResultStars(el) 호출
// 이후 450 / 750 / 1050ms에 revealResultStar(el, i)
//
// renderResultStars와 동시에 사용하지 않음

export function prepareResultStars(el) {
  if (!el) return;

  renderResultStars(el, 0);
  el.dataset.live = 'true';
}

export function revealResultStar(el, index) {
  if (!el) return;

  const n = clampCount(index);

  if (!n) return;

  const item = el.children[n - 1];

  if (item) item.classList.add('on');

  const count = el.querySelectorAll('i.on').length;

  el.setAttribute(
    'aria-label',
    `별 3개 중 ${count}개 획득`
  );
}

// 게임 카드 별 3개
//
// renderCardStars(el, 2);
// renderCardStars(el, 3);

export function renderCardStars(el, count) {
  if (!el) return;

  const n = clampCount(count);

  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `별 3개 중 ${n}개`);

  el.innerHTML = Array.from(
    { length: 3 },
    (_, i) => i < n
      ? ART.starSmallOn
      : ART.starSmallOff
  ).join('');
}

// 코스 카드 누적 별
//
// renderCourseStars(el, 4, 9);

export function renderCourseStars(el, count, total = 9) {
  if (!el) return;

  const max = Math.max(1, clampCount(total, 999));
  const n = clampCount(count, max);

  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `별 ${max}개 중 ${n}개`);

  el.innerHTML = `
    ${n > 0 ? ART.starSmallOn : ART.starSmallOff}
    <span class="pdt-star-count">
      <b>${n}</b><span>/${max}</span>
    </span>
  `;
}

// 완주 도장
//
// 사운드 stamp() 호출 시점에 함께 호출

export function renderStamp(el) {
  if (!el) return;

  el.innerHTML = ART.stamp;

  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', '코스 완주');
}

// 콤보 HUD
//
// renderCombo(el, 12, true);
//
// 숫자가 달라질 때에만 애니메이션을 재시작
// 매 프레임 호출해도 동일한 숫자는 다시 그리지 않음

export function renderCombo(el, count, protectedNow = false) {
  if (!el) return;

  const n = clampCount(count, 999999);
  const shield = !!protectedNow;

  if (!el.querySelector('.pdt-combo-number')) {
    el.innerHTML = `
      <span class="pdt-combo-mark">
        ${ART.comboBadge}
        <b class="pdt-combo-number"></b>
      </span>

      <span class="pdt-combo-label">콤보</span>

      <span class="pdt-combo-shield">
        ${ART.shield}
      </span>

      <span class="pdt-fever">
        ${ART.fever}
        <span>FEVER</span>
      </span>
    `;
  }

  const number = el.querySelector('.pdt-combo-number');
  const shieldEl = el.querySelector('.pdt-combo-shield');

  if (number.textContent !== String(n)) {
    const next = document.createElement('b');

    next.className = 'pdt-combo-number';
    next.textContent = String(n);

    if (n >= 100) next.classList.add('is-wide');
    if (n >= 1000) next.classList.add('is-long');

    number.replaceWith(next);

    el.dataset.combo = String(n);
  }

  shieldEl.hidden = !shield;

  el.classList.toggle('has-shield', shield);
  el.classList.toggle('is-empty', n === 0);

  const label = shield
    ? `${n} 콤보, 보호막 사용 가능`
    : `${n} 콤보`;

  if (el.getAttribute('aria-label') !== label) {
    el.setAttribute('aria-label', label);
  }
}

// 피버 상태
//
// setFever(document.querySelector('.hud'), true);

export function setFever(hud, active) {
  if (!hud) return;

  hud.classList.toggle('fever', !!active);
}

// 기존 7초 피버의 남은 비율 표시
//
// remainingSeconds에는 남은 초를 전달
// 게임 일시정지 중에는 호출하지 않으면 됨

export function updateFeverTime(
  hud,
  remainingSeconds,
  totalSeconds = 7
) {
  if (!hud) return;

  const ratio = totalSeconds > 0
    ? Math.max(
        0,
        Math.min(1, Number(remainingSeconds) / totalSeconds)
      )
    : 0;

  hud.style.setProperty(
    '--fever-left',
    String(Number.isFinite(ratio) ? ratio : 0)
  );
}

// 기록 유령
//
// renderGhost(el, 2);
// renderGhost(el, -1, '직전 기록');
// renderGhost(el, 0);

export function renderGhost(
  el,
  difference,
  label = '최고 기록'
) {
  if (!el) return;

  const value = Math.trunc(Number(difference));

  if (!Number.isFinite(value)) {
    el.hidden = true;
    return;
  }

  el.hidden = false;

  if (!el.querySelector('.pdt-ghost-value')) {
    el.innerHTML = `
      ${ART.ghost}
      <span class="pdt-ghost-label"></span>
      <b class="pdt-ghost-value"></b>
    `;
  }

  const labelEl = el.querySelector('.pdt-ghost-label');
  const valueEl = el.querySelector('.pdt-ghost-value');

  const LBL = { '최고 기록': ['최고 기록보다', '최고 기록과'], '지난번': ['지난번보다', '지난번과'] }; // 통째 문구 (번역 사전용)
  const labelText = (LBL[label] || [label, label])[value === 0 ? 1 : 0]; // 동점이면 '최고 기록과 동점'

  if (labelEl.textContent !== labelText) {
    labelEl.textContent = labelText;
  }

  const text = value === 0
    ? '동점'
    : value > 0
      ? `+${value}`
      : String(value);

  if (valueEl.textContent !== text) {
    valueEl.textContent = text;
  }

  el.classList.toggle('ahead', value > 0);
  el.classList.toggle('behind', value < 0);
  el.classList.toggle('equal', value === 0);
}

// 미션 완료 체크
//
// 기존 ds-item의 문구와 진행도는 유지
// mountMissionCheck(el);
// setMissionDone(el, true);

export function mountMissionCheck(el) {
  if (!el || el.querySelector('.pdt-check')) return;

  el.insertAdjacentHTML('afterbegin', ART.check);
}

export function setMissionDone(el, done) {
  if (!el) return;

  mountMissionCheck(el);

  el.classList.toggle('done', !!done);

  if (el.getAttribute('role') === 'checkbox') {
    el.setAttribute('aria-checked', String(!!done));
  }

  el.dataset.completed = String(!!done);
}

// HUD의 다음 별 목표
//
// renderStarGoal(el, 2, 3);
// renderStarGoal(el, 3, 0);

export function renderStarGoal(el, count, remaining) {
  if (!el) return;

  const n = clampCount(count);
  const left = clampCount(remaining, 999999);

  const key = `${n}:${left}`;

  if (el.dataset.goalKey === key) return;

  el.dataset.goalKey = key;

  el.innerHTML = `
    <span class="card-stars"></span>
    <span class="pdt-goal-text"></span>
  `;

  renderCardStars(el.querySelector('.card-stars'), n);

  const message = el.querySelector('.pdt-goal-text');

  message.textContent = n >= 3
    ? '별 3개 달성!'
    : left > 0
      ? `${left}번만 더!`
      : '다음 별에 도전!';

  el.classList.toggle('is-complete', n >= 3);
}
