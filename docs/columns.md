# 칼럼 쓰는 법 (형식과 품질 규칙): tools/columns/{ko,en,ja}.mjs

**문장부호와 말투는 [docs/writing-style.md](writing-style.md) 를 먼저 따른다** (가운데점 `·` 과 문장 속 `—` 금지, 언어별 대신 쓸 것). `node test/style-check.mjs` 가 검사한다.

Site: https://puck-trainer.com — becoming an ice-hockey info hub. Columns are written SEPARATELY per market
(NOT translations): Korean columns for Korea (/columns/<slug>/), English for USA+Canada (/en/columns/<slug>/),
Japanese for Japan (/ja/columns/<slug>/). Each language targets its own search keywords and its own reader.

Write a JS module exporting COLUMNS (array). One object per column:

```js
export const COLUMNS = [
  {
    slug: 'stickhandling-at-home',   // lowercase ascii, hyphens, unique in this language. URL: /columns/<slug>/ (ko) · /en/columns/<slug>/ · /ja/columns/<slug>/
    lang: 'ko',                      // 'ko' | 'en' | 'ja'
    market: 'KR',                    // 'KR' | 'US' | 'CA' | 'US,CA' | 'JP'
    published: '2026-12-05', updated: '2026-12-05',
    keywords: ['main keyword', 'secondary', '...'],   // what this page targets (from your research)
    title: '…',        // <title>: main keyword near the start; ko/ja 25-45 chars, en 45-65 chars. No site name (added automatically).
    description: '…',  // meta description: ko/ja 70-120 chars, en 120-160 chars
    h1: '…',
    lead: '…',         // first paragraph: answer the search intent immediately (2-3 sentences)
    answer: '…',       // ONE self-contained sentence that an AI answer engine could quote (the core answer)
    sections: [        // 4-7 sections. Each: [h2, ...blocks]
      ['h2 text', 'paragraph', ['h3', 'sub heading'], ['ul', ['item', 'item']], ['ol', ['step', 'step']],
        ['table', { caption: '…', head: ['col', 'col'], rows: [['row head', 'cell'], ...] }], ['tip', 'a highlighted tip']],
    ],
    faq: [['question?', 'answer'], ...],      // 3-5 real questions people search (People Also Ask / autocomplete)
    sources: [['Source name', 'https://…'], ...],  // 2-6 reputable sources you actually read; every number/fact must be backed
    game: 'quick',     // related game id for the CTA box: arcade | obstacle | wide | figure8 | quick | reaction | free | null
    ctaAt: 2,          // optional: put the CTA box right after section 2 (default: after the last section)
    ctaBtn: "...",     // optional: CTA button text (default: Play <game>)
    taste: 'reaction',  // home-practice articles only: 15-second no-camera preview under the first answer: reaction | obstacle | figure8 (omit otherwise)
    cta: '…',          // CTA button text in this language, e.g. '퀵 핸즈로 손목 속도 재 보기'
  },
];
```
Cover image (표지 사진) — every column has its own photo, plus a share image made from it:
- `img/columns/<lang>/<slug>.webp`: the photo alone, 1200×630, shown at the top of the article under the date line, with its alt
  text (no caption under it).
- `img/columns/<lang>/<slug>.png`: share preview (og:image, twitter:image, Article JSON-LD `image`): a paper panel on the left with the
  kicker 칼럼/Article/コラム, the h1 and the Puck Dribble Trainer logo, a red bar, and the same photo on the right with the puck-trainer.com pill.
- Photo style (same for every column so the set looks like one brand): photorealistic editorial photo, soft daylight, warm cream
  (#F4F1EA) and charcoal (#161616) grade, exactly ONE signal-red (#E03C31) object (a ball, puck, cone, bag, helmet, tape or jacket),
  16:9 with the subject in the right two-thirds, no text/logos/numbers, people only from behind/the side (no faces, no real person).
  The full prompt sentence is `PHOTO_STYLE` in tools/columns/covers.mjs; the 2026-12 set was made with ChatGPT images
  ("Create one image now … Scene: <scene> Style: <PHOTO_STYLE>"), one scene per article.
- Adding a column: make the photo, save it as `<folder>/<lang>/<slug>.png`, add `'<lang>/<slug>': { alt: '…' }` to PHOTOS in
  tools/columns/covers.mjs (alt = what the photo shows, in the column's language; optional `focus` = where the share image crops the
  photo, 0–100 %, default 62), then `node tools/make-column-images.mjs --photos <folder> <slug>` and `node tools/build-site.mjs`.
- After changing an `h1`: `node tools/make-column-images.mjs <slug>` (re-makes only the share png from the existing webp photo).
  It needs Playwright (like make-og.mjs). The script records the title each share image was made for in `img/columns/covers.json`;
  `node test/site-check.mjs` (SEO2) fails when a column has no photo, no alt in covers.mjs, or a share image with an old title.
  Keep `h1` short enough for the share image: up to ~45 characters (ko/ja) or ~80 characters (en).

Inline markup inside strings: **bold**, [link text](url). Internal links you may use (language-appropriate prefix):
- game: /play/ (ko) · /en/play/ · /ja/play/
- guide: /guide/ · /en/guide/ · /ja/guide/   games: /games/ …   faq: /faq/ …   compare: /compare/ …
- other columns in the SAME language: /columns/<slug>/ (ko) · /en/columns/<slug>/ · /ja/columns/<slug>/

Quality rules (Google helpful-content + AI answer engines):
- Original, specific, practical. Write natively for that market (their hockey terms, units, seasons, governing bodies:
  KR 대한아이스하키협회/유소년 리그, US USA Hockey/ADM, CA Hockey Canada/spring hockey, JP 日本アイスホッケー連盟/陸トレ culture).
- Never invent statistics, studies, quotes, prices or personal experiences. If you state a number, it must come from a listed source.
  No fake "our coaches", no fake testimonials. The author is the site (a small team that builds a camera stickhandling game).
- Mention the game only where it genuinely helps (1-2 times + the CTA box). No hype.
- Safety: for kids' training advice keep it general and safe (warm-up, safe floor, supervision); no medical claims.
- Length: ko 3,500-6,000 characters, ja 4,000-7,000 characters, en 1,200-2,000 words per column.
- Use headings that mirror real search questions. Put the most direct answer first.

Product facts you may state (nothing else about the product):
- Puck Dribble Trainer: free web game; phone/iPad/laptop camera tracks a real puck (or a ball / bottle cap that contrasts with the floor) and turns stickhandling into games. No app install, runs in the browser. Video stays on the device.
- 7 games: Arcade (dodge falling pucks, collect coins; side-to-side handling, head-up), Dodge (pucks from 4 sides; 360° control), Wide Dribble (wide reach drills), Figure 8 (around two cones; forehand-backhand), Quick Hands (fastest touches in a box; wrist speed), Reaction Target (targets pop up; reaction), Free Practice (build your own course, lap times).
- Leaderboards by age group (U8-U18, adult, senior), country, team. Free membership, no code needed. Languages: Korean, English, Japanese.
- Best setup: camera 1-1.5 m high looking down at the floor at an angle; puck color clearly different from the floor.
