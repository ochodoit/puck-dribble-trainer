// 칼럼 모음: 언어(시장)마다 따로 쓴 글 (번역이 아님). 형식은 docs/columns.md, 새 칼럼은 그 언어 파일에 넣고 node tools/build-site.mjs
import { COLUMNS as KO } from './ko.mjs';
import { COLUMNS as EN } from './en.mjs';
import { COLUMNS as JA } from './ja.mjs';

export const COLUMNS = [...KO, ...EN, ...JA];

// ---- 표지 그림 (칼럼마다 하나, tools/make-column-images.mjs 가 만든다) ----
/** 표지 크기: 공유 미리보기 권장 크기 (og:image 1.91:1) */
export const COVER = { width: 1200, height: 630 };
/** 표지 파일 주소: png = 공유 미리보기(og:image·twitter:image·구조화 데이터), webp = 본문 위 대표 그림 */
export const coverPath = (c, ext = 'png') => `/img/columns/${c.lang}/${c.slug}.${ext}`;
/** 그림이 어떤 제목으로 만들어졌는지 적어 두는 파일 (제목을 바꾸고 그림을 다시 안 만들면 test/site-check.mjs 가 알려 줌) */
export const COVER_LIST = 'img/columns/covers.json';
/** 표지 그림 설명(alt, og:image:alt): 그림에 있는 것 그대로 — 글 제목과 하키 스틱·퍽 그림 */
export const coverAlt = (c) => ({
  ko: `칼럼 표지: ‘${c.h1}’ 제목과 하키 스틱으로 퍽을 미는 그림`,
  en: `Article cover: “${c.h1}” with a drawing of a hockey stick pushing a puck`,
  ja: `コラムの表紙：「${c.h1}」のタイトルと、ホッケースティックでパックを運ぶイラスト`,
})[c.lang];
