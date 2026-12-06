# 글쓰기 기준 (한국어, 영어, 일본어)

사이트에 보이는 모든 글(첫 화면, 안내 페이지, 칼럼, 게임 화면, 메일 동의 문구, 검색 설명)에 적용한다.
2026-12-06 사용자 요청: 낱말 사이 가운데점(·)과 긴 줄표(—)가 너무 많아 AI가 쓴 글처럼 읽히고 거부감이 든다.
짧고 사람 말처럼 쓴다. 글이 많으면 이탈한다.

`node test/style-check.mjs` 가 만든 페이지와 게임 화면 글(번역 사전)을 검사한다 (`test/site-check.mjs` 에서도 돈다).
화면에 안 보이는 곳(코드 주석, `keywords` 칸, 주소)은 검사하지 않는다.

## 모든 언어 공통

1. **가운데점 `·` (U+00B7) 을 쓰지 않는다.** 낱말을 잇는 데도, 문장이나 정보를 가르는 데도.
2. **긴 줄표 `—` 를 문장 안에 쓰지 않는다.** 표의 빈칸 표시처럼 `—` 하나만 있는 칸은 괜찮다.
3. 범위는 그대로: 한국어 `~` (1~1.5m), 영어 `–` (8U–14U, 1–1.5 m), 일본어 `〜`.
4. 슬래시 `/` 는 짧은 이름표에만 (지역 고르기 이름, 표 머리, `전면/후면` 같은 단추). 문장에는 쓰지 않는다.
5. 한 문장에 한 가지. 둘을 이어야 하면 문장을 나눈다. 화면(특히 휴대폰)에서 3줄을 넘기면 줄일 곳부터 찾는다.

## 한국어

| 이런 곳 | 이렇게 | 예 |
|---|---|---|
| 낱말 둘 | `와/과`, `(이)나`, `또는` | 퍽·스틱을 → 퍽과 스틱을 / 저장·전송하지 않아요 → 저장하거나 보내지 않아요 |
| 낱말 셋 이상 | 쉼표 | 휴대폰·아이패드·노트북 → 휴대폰, 아이패드, 노트북 |
| 띄운 점으로 문장 둘을 이음 | 마침표로 나눔 | 해 봐요 · 기록은 안 남아요 → 해 봐요. 기록은 안 남아요. |
| 짧은 정보 묶음 (시간, 날짜, 조건) | 괄호나 쉼표 | 3분 · 구역마다 1분 → 3분 (구역마다 1분) |
| 굵은 머리말 + 설명 | 콜론 또는 마침표 | **기기 세우기** — 1~1.5m… → **기기 세우기**: 1~1.5m… |
| 출처 | 콜론 | 대한체육회 — 팀등록 → 대한체육회: 팀등록 |
| 숫자 고르기 | 쉼표 | 1·3·5분 → 1분, 3분, 5분 |

- 조사는 받침에 맞춘다 (퍽**과**, 스틱**과**, 공**이나**, 퍽**이나**, 아이패드**나**).
- **그대로 두는 것**: 법령 용어 `개인정보 수집·이용` (동의 문구), 굳은 줄임말 `초·중·고`, `시·도`. 그 밖에는 바꾼다.

## 영어

| Where | Use | Example |
|---|---|---|
| Two items | `and` / `or` | forehand · backhand → forehand and backhand |
| Three or more | commas | Wrist speed · soft hands · short touches → Wrist speed, soft hands, short touches |
| Two thoughts joined by ` · ` | two sentences | Use your mouse · scores aren’t saved → Use your mouse. Scores aren’t saved. |
| Short facts (time, date) | parentheses or a comma | 3 min · 1 min per zone → 3 min (1 min per zone) |
| Em dash in a sentence | comma, colon, parentheses or a new sentence | the first job isn’t fixing anything — it’s … → The first job isn’t fixing anything. It’s … |
| Bold lead-in + text | colon or period | **Stand it up** — 1–1.5 m → **Stand it up:** 1–1.5 m |
| Source lines | colon | USA Hockey — Development League → USA Hockey: Development League |

- Keep the en dash for ranges and pairs that are one idea (8U–14U, forehand–backhand transitions).
- Plain, short sentences. No stacked fragments.

## 일본어 (日本語)

| 場面 | 書き方 | 例 |
|---|---|---|
| `·`（中黒ではない点） | 使わない | 手首のスピード · やわらかい手 → 手首のスピード、やわらかい手 |
| `—`（ダッシュ） | 使わない。「：」「（）」「。」で | **機器を立てる** — 1〜1.5m → **機器を立てる**：1〜1.5m |
| 名詞2つ | 「・」可。文中なら「と」「や」が自然ならそちら | パックとスティックを登録 |
| 名詞3つ以上（文中） | 「、」 | 月謝・リンク代・遠征費・防具 → 月謝、リンク代、遠征費、防具 |
| 出典 | 全角コロン | 文部科学省 — 〜 → 文部科学省：〜 |

- 中黒「・」は日本語の普通の記号なので禁止しない。そのままでよいもの: 2語の対（フォアハンド・バックハンド）、定型句と法令用語（無断複製・転載、個人情報の収集・利用）、カタカナの区切り（ケベック・シティー）。
- 3つ以上を「・」でつなぐ長い列挙は「、」に直す。

## 바꿀 때 주의

- 숫자, 이름, 출처, 링크, 사실은 바꾸지 않는다. 문장부호와 잇는 말만.
- 게임 화면 글은 한국어 문장이 번역 사전(`src/i18n-en.js`, `src/i18n-ja.js`)의 키다. 한국어를 고치면 두 사전의 키도 똑같이 고치고 영어와 일본어 값도 이 기준에 맞춘다 (`node test/i18n-coverage.mjs`).
- 게임 코드에서 글 조각을 이어 붙일 때는 `, ` (짧은 정보) 나 `. ` (문장 둘) 로 잇는다. `src/i18n.js` 가 이 구분자로 조각을 나눠 번역하고, 일본어에서는 `、` `。` 로 바꾼다. 예전 ` · ` 와 ` — ` 는 이미 저장된 글 때문에 나누기만 한다.
- 동의 문구를 고치면 `tools/hub-content.mjs` 의 `CONSENT_VER` 를 올린다.
- 칼럼 제목(h1, title)을 고치면 `node tools/make-column-images.mjs <slug>` 로 공유 그림을 다시 만든다 (site-check SEO2).
