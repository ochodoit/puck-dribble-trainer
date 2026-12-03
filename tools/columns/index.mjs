// 칼럼 모음: 언어(시장)마다 따로 쓴 글 (번역이 아님). 형식은 docs/columns.md, 새 칼럼은 그 언어 파일에 넣고 node tools/build-site.mjs
import { COLUMNS as KO } from './ko.mjs';
import { COLUMNS as EN } from './en.mjs';
import { COLUMNS as JA } from './ja.mjs';

export const COLUMNS = [...KO, ...EN, ...JA];
