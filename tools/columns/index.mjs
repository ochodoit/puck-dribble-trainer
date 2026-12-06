// 칼럼 모음: 언어(시장)마다 따로 쓴 글 (번역이 아님). 형식은 docs/columns.md, 새 칼럼은 그 언어 파일에 넣고 node tools/build-site.mjs
import { COLUMNS as KO } from './ko.mjs';
import { COLUMNS as EN } from './en.mjs';
import { COLUMNS as JA } from './ja.mjs';
import { PHOTOS } from './covers.mjs';

export const COLUMNS = [...KO, ...EN, ...JA];

// ---- 표지 그림 (칼럼마다 하나: 사진 webp 는 본문 위, 공유 png 는 tools/make-column-images.mjs 가 제목+사진으로 만든다) ----
/** 표지 크기: 공유 미리보기 권장 크기 (og:image 1.91:1) */
export const COVER = { width: 1200, height: 630 };
/** 표지 파일 주소: png = 공유 미리보기(og:image·twitter:image·구조화 데이터, 제목+사진), webp = 본문 위 사진 */
export const coverPath = (c, ext = 'png') => `/img/columns/${c.lang}/${c.slug}.${ext}`;
/** 그림이 어떤 제목으로 만들어졌는지 적어 두는 파일 (제목을 바꾸고 그림을 다시 안 만들면 test/site-check.mjs 가 알려 줌) */
export const COVER_LIST = 'img/columns/covers.json';
/** 본문 위 사진 설명(alt): 사진에 보이는 것 그대로 (tools/columns/covers.mjs). 없으면 site-check SEO2 가 알려 줌 */
export const coverAlt = (c) => PHOTOS[`${c.lang}/${c.slug}`]?.alt || ({ ko: `칼럼 ‘${c.h1}’ 표지 사진`, en: `Cover photo for “${c.h1}”`, ja: `コラム「${c.h1}」の表紙写真` })[c.lang];
/** 공유 그림(png: 왼쪽에 제목, 오른쪽에 사진) 설명: og:image:alt·twitter:image:alt·구조화 데이터 caption */
export const shareAlt = (c) => ({
  ko: `칼럼 표지: ‘${c.h1}’ 제목과 사진(${coverAlt(c)})`,
  en: `Article cover: “${c.h1}” with a photo (${coverAlt(c)})`,
  ja: `コラムの表紙：「${c.h1}」のタイトルと写真（${coverAlt(c)}）`,
})[c.lang];
