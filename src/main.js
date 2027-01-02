// 앱 오케스트레이션: 카메라 -> 영상처리 -> 추적 -> 게임 -> 렌더/HUD
import { isDevHost } from './guard.js'; // 맨 먼저: 공식 주소·내 컴퓨터가 아니면 여기서 멈춤 (복제 사이트·iframe 막기)
import { Camera, CameraRateAuto, describeCameraError } from './camera.js';
import { Vision, AutoCalibrator, colorsTooClose, looksLike, stickSizeUnknown } from './vision.js';
import { RegFlow, regVerdict } from './reg-shape.js';
import { HandWatch } from './steady.js';
import { Tracker } from './tracker.js';
import { SecondEye } from './second-eye.js';
import { tapeReadable } from './blade.js';
import { StickBridge } from './occlusion.js';
import { placementCheck } from './placement.js';
import { tuneColor, readShare, needFromTest, chooseProcWidth, preferLowRate, needOrGuess, SEEN } from './autotune.js';
import { sepCheck, SHAFT_CUT_MIN, SEP_ALL_GOOD, liveSep, liveWindow, liveFlags } from './sep-check.js';
import { regSizeWindow, regSizePush, REG_SIZE_NOTE, REG_SIZE_HINT } from './reg-size.js';
import { Game, MODES, PLAY_MINUTES, V1_MODES, rankKey, levelLabel, PUCK_R, F8_HOLD_R, shownScore, findMode, modeKind, modeLevel, scoreScale, FEVER_S, COLLECT_COIN, COLLECT_HIT, DECOY_PENALTY } from './game.js';
import { COIN_POINTS as ARCADE_COIN, HIT_PENALTY as ARCADE_HIT, TOUCH_POINTS as ARCADE_TOUCH, SCORE_MULT as ARCADE_MULT } from './arcade.js';
import { courseSteps } from './course.js';
import { playBadge, playLevelUp, mountPlayerArt, setLevelProgress, playTrainGain } from './art2.js';
import { COURSES, findCourse, courseSeconds, courseStepSec, courseSummary, hexMini } from './course.js';
import { loadAbilities, computeAbilities, monthBests } from './ability.js';
import { prepareResultStars, revealResultStar, renderCardStars, renderCourseStars, renderStamp, renderCombo, updateFeverTime, renderGhost } from './art.js';
import { levelOf, xpOf, BADGES, LOCKER, lockerOpen, unlockText, lockTitle, loadProgress, applyProgress, loadLocker, saveLocker, ovrIfEnough } from './progress.js';
import { ABILITIES } from './ability.js';
import { loadDaily, recordPlay as recordDaily, weekDays, MISSIONS, ghostKey, getGhost, saveGhost, ghostAt, ghostRef, setGhostRef } from './daily.js';
import { needText, nextFromText, nextStar, resultStars, saveStars, starTargets, starText, STAR_WORDS, STARS_60, bestStars, loadStars, totalStars } from './stars.js';
import { C, rgba } from './theme.js';
import { Renderer, dodgeField, FLOOR_MODES, FLOOR_FLIP_MODES } from './render.js';
import { Sfx } from './audio.js';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, loadScores, saveBest, clearScores } from './storage.js';
import { validateLoginId, validatePassword, validateProfile, createAccountStore, COUNTRIES, AGE_GROUPS, countryLabel, jerseyLabel, isAdmin, normCode, codeLabel, codeError, codeStatus, memberBadge, memberNoLabel, instaId, instaDmLink, isActiveMember, FEEDBACK_MAX, LAPSED, stickLabel, passName, EXT_PASS, FREE_FOREVER } from './account.js';
import { MouseInput, MOUSE_SRC, pointerToUV, mouseVisionResult } from './mouse-input.js';
import { badNick, shownNick } from './nick-guard.js';
import { PAL_TEAM, findTeam } from './team-rank.js';
import { makeFloorMapping } from './geometry.js';
import { clock, clockNow } from './clock.js';
import { initMe, gameKeyTools } from './me-ui.js';
import { dayKey } from './activity.js';
import { decideIdle, stepChoice, stepDwell, inCardCore, choiceSide, CHOICE_HOLD_S, RESULT_HOLD_S } from './idle-logic.js';
import { initI18n, bindLangButtons, onLangChange, beforeLangChange, tr, setLang, getLang, missing as i18nMissing, redirecting, langUrl, savedLang, rememberLang, navLang } from './i18n.js';
import { createCommunityStore, courseSig, betterRecord, boardOf, bragKey, postAge, postLevel, canRecordOn, TITLE_MAX } from './community.js';
import { initCommunity } from './community-ui.js';
import { initAnalytics, track, skipMyStats } from './analytics.js';
import { sendLink } from './later.js';
import { makeCard, shareCard, shareLink, CARD_SIZES } from './share-card.js';
import { initInstall } from './install.js';
import { VisionLog, qualitySummary, saveLog, loadLog, markReported, LOG_MIN_SEC } from './vision-log.js';
import { VisionRecorder, clipToJson, clipFileName, frameSummary, REC_MAX_W, REC_KEY, REC_REASONS, REC_LIST_MAX, PLAYER_REC, keepPlayerClips, recMode, playerRecFrame, newPlayerRecState, growQuad } from './vision-rec.js';
import { ClipSaver, canPickFolder, idbStore } from './clip-save.js';
import { packClip, clipQ, clipOffer, previewFrame, playerClipFileName, needsGuardian } from './clip-report.js';
import { ITCH, itchPage, siteUrl } from './edition.js';
import { initLineBreaks, undoLineBreaks } from './linebreak.js';
import { drillSvg, abilityEmblem } from './drill-art.js';
import { PLAN_COURSES, PLAN_LENGTHS, GOAL_CHOICES, setGoal, REST_SEC, planFor, planCourses, courseEstSec, findDrill, defaultMinutes, newClock, needRest, touchClock, restDone, logActivity, loadLog as loadWeekLog, weekStamps, weekSummary } from './practice.js';
import { weekData, weekHtml, drawWeekCard, dowLetter } from './week-ui.js';
import { addTouches, loadTouches, memberTouches, nextMark, lastMark, markPart, growKey, logScore, growth as grewSince, growText, growList, lastPlayed, loadNext, saveNext, daysSince, suggestNext } from './comeback.js';
import { FIRST as FIRST_JERSEY, loadJersey, saveJersey, jerseyAt, drawJersey, playedAfter } from './jersey.js';
import { ITEMS as ROOM_ITEMS, syncRoom, unseen as unseenItems, itemName, joinAsk, joinLater } from './room-items.js';
import { setWho, whoAmI } from './mine.js';
import { fillFromAccount } from './from-account.js';
import { bareRoom, cleanRoom, mixRooms, putRoom, roomHere, sameRoom } from './room-save.js';
import { V1_NAME } from './v1-names.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const els = {
  view: $('#view'), video: $('#video'), overlay: $('#overlay'), debug: $('#debug'),
  handles: $('#floor-handles'), tapHint: $('#tap-hint'),
  hudMode: $('#hud-mode'), hudInstruction: $('#hud-instruction'), hudTimer: $('#hud-timer'), hudScore: $('#hud-score'), hudLives: $('#hud-lives'), hudCombo: $('#hud-combo'),
  chipFloor: $('#chip-floor'), chipPuck: $('#chip-puck'), chipStick: $('#chip-stick'), chipFps: $('#chip-fps'),
  btnMode: $('#btn-mode'), btnFloorLock: $('#btn-floor-lock'), btnFlip: $('#btn-flip'), btnRank: $('#btn-rank'),
  authCard: $('#auth-card'), authForm: $('#auth-form'), authLogged: $('#auth-logged'), authWho: $('#auth-who'), authError: $('#auth-error'), authSubmit: $('#auth-submit'), authNote: $('#auth-store-note'),
  panelRank: $('#panel-rank'), rankMode: $('#rank-mode'), rankAge: $('#rank-age'), rankScope: $('#rank-scope'), rankBody: $('#rank-body'), rankMe: $('#rank-me'), resultRank: $('#result-rank'), btnCalib: $('#btn-calib'), btnSettings: $('#btn-settings'), btnStart: $('#btn-start'),
  splash: $('#splash'), btnCamera: $('#btn-camera'), splashError: $('#splash-error'),
  panelMode: $('#panel-mode'), modeList: $('#mode-list'), versusToggle: $('#versus-toggle'), invisibleToggle: $('#invisible-toggle'), versusNames: $('#versus-names'), p1: $('#p1-name'), p2: $('#p2-name'),
  panelSettings: $('#panel-settings'), selCamera: $('#sel-camera'), tpPreview: $('#set-preview'),
  panelCalib: $('#panel-calib'), swatchPuck: $('#swatch-puck'), swatchStick: $('#swatch-stick'), calibPuckDesc: $('#calib-puck-desc'), calibStickDesc: $('#calib-stick-desc'),
  panelCommunity: $('#panel-community'),
  panelResult: $('#panel-result'), resultTitle: $('#result-title'), resultBody: $('#result-body'), btnAgain: $('#btn-result-again'), btnNext: $('#btn-result-next'),
  panelBreak: $('#panel-break'), panelWeek: $('#panel-week'), panelFinish: $('#panel-finish'),
  toast: $('#toast'),
};

const settings = loadSettings();
const camera = new Camera(els.video);
const camRateAuto = new CameraRateAuto(); // '카메라 프레임: 자동' — 이 기기가 60을 다 인식하지 못하면 30으로
const vision = new Vision(settings.procWidth);
const tracker = new Tracker();
const secondEye = new SecondEye(); // 학습망으로 퍽을 한 번 더 찾아 tracker 를 확인한다 (퍽으로 조작할 때만)
let puckView = tracker;            // 게임 판정과 화면에 주는 퍽: tracker 에 두 번째 눈의 확인을 입힌 것 (못 쓰면 tracker 그대로)
/** 추적을 처음부터 (퍽을 다시 등록함, 화면이 돌아감). at: 퍽이 있는 자리를 알면 {x, y} (처리 px) */
function resetTracking(at = null) { tracker.reset(); puckView = tracker; if (at) secondEye.seed(at.x, at.y); else secondEye.reset(); }
const stickBridge = new StickBridge(); // 스틱이 퍽을 가린 동안 블레이드로 퍽 자리를 잇는다 (스틱 지정 시)
const hand = new HandWatch(); // 준비하는 동안 카메라(휴대폰)를 손에 들고 있는지 (src/steady.js)
const visionLog = new VisionLog();     // 인식 품질 기록 (한 판마다 숫자만 — vision-log.js)
const rec = new VisionRecorder();      // 운영자용 인식 녹화 (이상한 순간의 앞뒤 장면 — vision-rec.js)
// 플레이어 녹화: 장면 보내기에 동의한 회원만, 운영자 녹화가 꺼져 있을 때 (메모리에만 — 결과 화면에서 직접 보낼 때만 보냄, clip-report.js)
const pRec = new VisionRecorder({ preMs: PLAYER_REC.preMs, postMs: PLAYER_REC.postMs, maxClips: PLAYER_REC.maxClips, keep: keepPlayerClips });
const clipSaver = new ClipSaver(canPickFolder() ? idbStore() : null); // 녹화 장면을 고른 폴더에 바로 저장 (clip-save.js)
const recCanvas = document.createElement('canvas'), recCtx = recCanvas.getContext('2d'); // 녹화: 판 부분을 잘라 담는 캔버스
const sfx = new Sfx();
const game = new Game(sfx);
game.onModeChange = () => applyDepthDirection(); // 앞뒤 방향은 게임마다 다르다 (depthFlip) — 모드를 바꾸는 즉시
const renderer = new Renderer(els.overlay);
const mouse = new MouseInput(); // 카메라 없이 체험: 마우스 포인터나 손가락이 퍽 (누구나)

const app = {
  started: false,
  lastResult: null,
  calibTarget: null,      // 'puck' | 'stick' | null
  versus: null,           // { names:[a,b], scores:[], current:0 }
  fps: 0, frames: 0, fpsAt: 0, procMs: 0, // 초당 인식 프레임, 프레임당 인식 시간(ms)
  lastVideoTime: -1,
  hudAt: 0,
  account: null,      // 계정 저장소 (local | firebase)
  authTab: 'login',
  authStick: null,   // 회원가입 스틱 선택: 'L' | 'R'
  cornerDrag: false, // 영역 편집: 모서리를 끄는 중
  paused: false,     // 옵션 창이 떠서 멈춘 상태
  cover: null,       // 퍽 투명도: 카메라 속 진짜 퍽을 덮는 자리 {x, y, r, rgb, alpha, at} (처리 픽셀 좌표)
  calib: { active: false, manual: false, target: 'puck', hold: 0, status: 'none', sample: null, circle: null }, // 가운데 원: 물체 학습 + 핸즈프리 시작
  calibFromMode: false, // 모드 창에서 시작한 보정이면 끝난 뒤 모드 창으로 돌아간다
  areaReturnMode: false, // 화면 방향이 바뀌어 영역 편집을 열 때 모드 창이 열려 있었으면, 저장 뒤 모드 창으로
  choice: { side: null, hold: 0, tick: -1, armAt: 0 }, // 게임 종료 후 선택 (왼쪽 = 한 번 더, 오른쪽 = 모드 선택)
  challenge: null,    // 커뮤니티 코스 도전 중: { id, title, sig, holder: {uid, nick, avg, best}|null }
  scoreChallenge: null, // 기록 자랑 글의 '나도 연습하기' 중: { id, title, key, score, nick, author, limit }
  communityStore: null, // Promise<커뮤니티 저장소>
  invite: null,         // 초대 링크(?c=코드)로 받은 가입 코드
  teamLink: '',         // 팀 링크(?team=이름)로 받은 팀 이름
  guestResult: null,    // 가입을 권한 손님 결과: 가입하면 이 점수부터 랭킹에 올린다
  pclip: newPlayerRecState(), // 플레이어 녹화의 이번 판 상태 (이상한 순간 수 등 — vision-rec.js)
  pclipSent: new Set(), // 이번 판에 보낸 플레이어 장면
  pclipHinted: false,   // 장면 보내기 안내 한 줄을 이번 방문에 보였는가 (한 번만)
  pclipHintFor: null,   // 그 안내를 보인 결과 (같은 결과 화면을 다시 그릴 때는 그대로 둔다)
  pclipBusy: false,     // 보내는 중
  pclipUrl: null,       // 미리 보기 사진 (blob 주소)
  pclipRows: [],        // 운영자 화면: 플레이어가 보낸 장면 목록
};
let community = null;   // 커뮤니티 화면 (initCommunity 반환값)
const autoCal = new AutoCalibrator(3);
// init() 안에서 바로 쓰므로 init() 호출보다 위에 둔다 (const는 선언 전에 못 씀)
const INVITE_KEY = 'puck-trainer.invite.v1';
const TEAM_KEY = 'puck-trainer.team-link.v1';
const ROOM_NICK = 'puck-trainer.who-nick.v1'; // 지난번 사람의 별명: 계정을 불러오기 전의 방 제목 (paintRoomTop)
// 게임 고르기 안내 (renderModeList -> paintPickHint 가 init() 안에서 쓴다)
const PICK_HINT = '퍽으로 고를 때는 게임 칸 가운데에 2초, 옆 카드에 두면 넘어가요';
// 설정 창의 슬라이더 (바닥 밝기·채도는 뺐다: 영역을 네 모서리로 정한 뒤로는 인식에 쓰이지 않는다)
const SLIDER_KEYS = ['puckTol', 'stickTol', 'floorWidthM', 'bgTransparency', 'puckTransparency'];

// 디버그/테스트용 훅 (브라우저 콘솔에서 상태 확인: __puckTrainer.tracker 등).
// 내 컴퓨터(localhost)에서 열었을 때만 만든다. 공개 사이트에서는 콘솔로 게임 상태를 바꿔 기록을 조작하는 데 쓰일 수 있어서
if (isDevHost(location)) window.__puckTrainer = { authStep: (n) => authStep(n), settings, vision, tracker, secondEye, hand, get puckView() { return puckView; }, game, app, mouse, courseResult: (c) => showCourseResult(c), visionLog, rec, pRec, clipSaver, i18n: { tr, setLang, getLang, missing: i18nMissing } };

// =============== 초기화 ===============
if (!redirecting) init(); // 예전에 고른 다른 언어 주소로 옮겨 가는 중이면 시작하지 않음

function init() {
  if (ITCH) setupItch(); // itch.io 판: 가입, 로그인, 랭킹, 커뮤니티를 숨기고 공식 사이트로 안내 (edition.js)
  initAnalytics(); // 방문·플레이 통계 (공식 주소에서만, 개인정보 없이)
  initInstall(); // 바로가기 만들기 버튼 + 오프라인 실행 (서비스 워커, 공식 주소에서만)
  initI18n();
  // 한국어 화면: 안내문장이 애매한 자리에서 줄을 바꾸지 않게. 다른 언어로 바꾸기 직전에는 원문으로 되돌린다 (번역 사전이 원문으로 찾음)
  initLineBreaks();
  beforeLangChange((next) => { if (next !== 'ko') undoLineBreaks(); });
  bindLangButtons(document, pickLang);
  if (getLang() === 'en') $('#art-stand text').textContent = '1–1.5 m'; // 세우는 그림의 높이 (한글이 없는 글자는 번역기를 지나지 않는다)
  showLangHint();
  onLangChange(() => { renderModeList(); updateHud(true); refreshCalibUI(); if (!els.panelCommunity.classList.contains('hidden')) community?.refresh(); });
  applySettingsToUI();
  bindUI();
  watchBarHeights();
  app.invite = readInvite();
  app.teamLink = readTeamLink();
  const accountReady = setupAuth();
  const rankLink = readRankLink(); // ?rank=teams (팀 순위), ?rank=players (선수 순위, itch.io 판의 랭킹 단추)
  if (rankLink) accountReady.then(() => openRank(null, rankLink)).catch(() => {});
  app.opsLink = readOpsLink(); // ?ops=seo (운영자 > 노출 정보), ?ops=ads, ?ops=ops: 운영자로 로그인돼 있으면 카메라 없이 그 탭을 바로 연다
  if (app.opsLink) accountReady.then(tryOpsLink).catch(() => {});
  app.communityStore = accountReady.then(() => createCommunityStore(app.account));
  setupCommunity();
  setupFeedback();
  game.difficulty = settings.difficulty;
  game.playSeconds = settings.playMinutes * 60;
  game.invisible = settings.invisible;
  game.figure8Dir = settings.figure8Dir;
  game.resetState();
  renderModeList();
  initCourse();
  applyLinkChallenge(readLinkChallenge());
  applyLinkCourse();
  updateHud(true);
  if (!Camera.isSupported()) {
    showSplashError('이 브라우저는 카메라(getUserMedia)를 지원하지 않습니다. Safari 또는 Chrome을 사용하세요.');
    els.btnCamera.disabled = true;
  } else if (!window.isSecureContext) {
    showSplashError('카메라는 HTTPS 주소에서만 동작합니다. https:// 로 열어주세요.');
  }
}

// =============== 계정 / 랭킹 ===============
/** 가입 칸의 나라: 브라우저 언어의 지역(en-CA 면 캐나다), 없으면 화면 언어로 짐작한다. 사람이 바꿀 수 있다 */
function guessCountry() {
  const has = (c) => COUNTRIES.some(([code]) => code === c);
  for (const l of navigator.languages || [navigator.language]) {
    const c = /-([A-Z]{2})\b/.exec(l || '')?.[1];
    if (c && has(c)) return c;
  }
  return { ko: 'KR', ja: 'JP' }[getLang()] || 'US';
}

async function setupAuth() {
  const sel = $('#auth-country');
  COUNTRIES.forEach(([code, label]) => { const o = document.createElement('option'); o.value = code; o.textContent = label; sel.appendChild(o); });
  sel.value = guessCountry();
  els.authCard.classList.remove('hidden');
  els.authNote.textContent = '계정 불러오는 중…';
  $$('.auth-tabs .tab').forEach((t) => t.addEventListener('click', () => setAuthTab(t.dataset.tab)));
  // 가입 3단계: 다음(이 단계 칸만 검사), 이전, 지난 단계 누르기. 첫 화면의 로그인과 새 선수 등록은 서랍을 연다
  $('#auth-next').addEventListener('click', () => { const n = Number(els.authForm.dataset.step || 1), err = authStepError(n); if (err) authFail(err); else authStep(n + 1); });
  $('#auth-prev').addEventListener('click', () => authStep(Number(els.authForm.dataset.step || 1) - 1));
  $('#auth-steps').addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (b && Number(b.dataset.goto) < Number(els.authForm.dataset.step || 1)) authStep(Number(b.dataset.goto)); });
  $('#auth-summary').addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (b) authStep(Number(b.dataset.goto)); });
  $('#btn-splash-login').addEventListener('click', () => openLogin('login'));
  $('#btn-splash-register').addEventListener('click', () => { openLogin('register'); track('join_click', { from: 'splash' }); });
  $$('#auth-stick button').forEach((b) => b.addEventListener('click', () => {
    app.authStick = b.dataset.stick;
    $$('#auth-stick button').forEach((x) => { const on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-checked', String(on)); });
  }));
  // 회원가입의 '인식 오류 장면 보내기'(선택): 켜고 나이가 만 14세 미만(또는 아직 안 적음)이면 보호자 동의 칸을 보인다
  const clipGuardianRow = () => $('#auth-clip-guardian-row')?.classList.toggle('hidden', !($('#auth-clip')?.checked && needsGuardian($('#auth-age').value)));
  $('#auth-clip')?.addEventListener('change', clipGuardianRow);
  $('#auth-age').addEventListener('input', clipGuardianRow);
  // 만 14세 미만 가입: 나이를 13 이하로 적으면 보호자 동의 칸을 보인다 (체크해야 가입됨 — account.js validateProfile)
  const guardianRow = () => { const a = String($('#auth-age').value).trim(); $('#auth-guardian-row')?.classList.toggle('hidden', !(a && needsGuardian(a))); };
  $('#auth-age').addEventListener('input', guardianRow);
  els.authForm.addEventListener('submit', onAuthSubmit);
  $('#auth-forgot').addEventListener('click', () => showForgot($('#auth-forgot-box').classList.contains('hidden')));
  // 보호자 메일로 비밀번호 다시 정하기 (온라인 계정만). 로그인 칸 안이라 Enter 가 로그인을 보내지 않게 막는다
  const sendReset = async () => {
    const msg = $('#auth-reset-msg'), btn = $('#auth-reset-send');
    btn.disabled = true; msg.classList.remove('error');
    try {
      await app.account.sendReset($('#auth-reset-mail').value);
      msg.textContent = '보냈어요. 연결된 메일이면 몇 분 안에 도착해요. 스팸함도 봐 주세요';
      track('password_reset_mail');
    } catch (err) { msg.textContent = err.message || String(err); msg.classList.add('error'); }
    finally { btn.disabled = false; }
  };
  $('#auth-reset-send').addEventListener('click', sendReset);
  $('#auth-reset-mail').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendReset(); } });
  $('#btn-logout').addEventListener('click', doLogout);
  $('#auth-cancel').addEventListener('click', doLogout); // 예전 계정: 아이디를 만들지 않고 나가기
  $('#btn-settings-logout').addEventListener('click', doLogout);
  // 랭킹 기록: 최고 기록을 못 넘은 판의 판수는 모아 두었다가, 화면을 떠날 때(탭 전환·앱 닫기) 한 번에 쓴다
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') app.account?.flushPlays?.().catch(() => {}); else if (roomOpen() || !els.panelWeek.classList.contains('hidden')) freshen(); syncMyRoom(); }); // 방은 떠날 때 보내고, 못 보냈으면 돌아왔을 때 다시
  window.addEventListener('online', () => syncMyRoom());
  $('#team-call').addEventListener('submit', sendTeamLink);
  $('#btn-settings-login').addEventListener('click', () => openLogin('login'));
  $('#btn-me').addEventListener('click', openMe);
  $('#btn-me-splash').addEventListener('click', openMe);
  els.btnRank.addEventListener('click', () => (ITCH ? openSite('play/?rank=players') : openRank()));
  $$('#rank-view button').forEach((b) => b.addEventListener('click', () => { setRankView(b.dataset.rankView === 'teams' ? 'teams' : 'home'); (app.rankView === 'teams' ? renderTeamRank : renderRankHome)(); }));
  $('#rank-back').addEventListener('click', () => { setRankView('home'); renderRankHome(); });
  $('#rank-cards').addEventListener('click', (e) => { const b = e.target.closest('[data-rank-game]'); if (b) openRank(b.dataset.rankGame, 'players', true); });
  $('#rank-last').addEventListener('click', (e) => { if (e.target.closest('button') && app.lastResult) openRank(app.lastResult.mode.id); });
  $('#rank-play').addEventListener('click', () => { const m = findMode(els.rankMode.value); if (!m) return; close(els.panelRank); if (m.timed) { settings.playMinutes = Number($('#rank-time').value) / 60 || 1; } if (m.levels) { settings.difficulty = $('#rank-level').value; game.difficulty = settings.difficulty; } persist(); pickSingleGame(m); });
  [els.rankMode, els.rankAge, els.rankScope, $('#rank-time'), $('#rank-variant'), $('#rank-level')].forEach((e) => e.addEventListener('change', () => renderRank()));
  // 운영자: 랭킹 기록 지우기 (욕설 같은 별명·이상한 기록을 첫 화면 1위판·랭킹에서 내림)
  els.rankBody.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del-score]');
    if (!b || !isAdmin(app.account?.current())) return;
    if (!confirmDelete(`${b.dataset.nick}: ${tr('이 랭킹 기록을 지웁니다 (다시 하면 새로 올라와요)')}`)) return;
    b.disabled = true;
    try { await app.account.deleteScore(els.rankBody.dataset.mode, b.dataset.delScore); toast('랭킹 기록을 지웠어요'); } catch (err) { toast(`지우지 못했어요: ${err?.message || err}`, 4000); }
    renderRank();
  });
  MODES.filter((m) => m.id !== 'free').forEach((m) => { const o = document.createElement('option'); o.value = m.id; o.textContent = m.name; els.rankMode.appendChild(o); });
  PLAY_MINUTES.forEach((min) => { const o = document.createElement('option'); o.value = String(min * 60); o.textContent = `${min}분`; $('#rank-time').appendChild(o); });
  AGE_GROUPS.forEach((g) => { const o = document.createElement('option'); o.value = g; o.textContent = g; els.rankAge.appendChild(o); });

  app.accountReady = createAccountStore(); // 로그인 도구가 준비될 때까지 기다려야 하는 곳에서 쓴다 (openRemote)
  app.account = await app.accountReady;
  if (window.__puckTrainer) window.__puckTrainer.account = app.account;
  app.site = await app.account.getSiteConfig().catch(() => ({})); // 게스트 안내 · 베타 종료일
  els.authNote.textContent = app.account.kind === 'firebase'
    ? '온라인 랭킹: 모든 기기의 기록이 함께 집계됩니다.'
    : '기록은 이 기기에 저장됩니다. 여러 선수가 같은 기기로 겨룰 수 있어요.';
  refreshAuthUI();
  setupAdmin();
  setupMe();
  setupMembers();
  showInvite();
  sweepLeftRemote();
}

// =============== 초대 링크 · 가입 코드 ===============
/** 주소의 ?c=코드 를 읽어 기억하고 주소에서는 지운다 (새로고침해도 가입 칸에 남게) */
function readInvite() {
  let code = null;
  try {
    const url = new URL(location.href);
    const c = url.searchParams.get('c');
    if (c) {
      code = normCode(c);
      localStorage.setItem(INVITE_KEY, code);
      url.searchParams.delete('c');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } else code = localStorage.getItem(INVITE_KEY);
  } catch { /* 저장 불가 */ }
  return code || null;
}

/** 팀 링크 ?team=이름 을 읽어 기억하고 주소에서는 지운다 (방문 통계에 팀 이름이 가지 않게). 욕설 같은 이름은 버린다 */
function readTeamLink() {
  const clean = (v) => { const t = String(v || '').normalize('NFC').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20); return t && !badNick(t) ? t : ''; };
  let team = '';
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('team')) {
      team = clean(u.searchParams.get('team'));
      u.searchParams.delete('team');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
      if (team) { localStorage.setItem(TEAM_KEY, team); track('team_open'); }
    } else team = clean(localStorage.getItem(TEAM_KEY));
  } catch { /* 저장 불가 */ }
  return ITCH ? '' : team;
}

/** 팀 링크로 왔으면 첫 화면에 알리고 가입 칸의 팀 이름을 채운다 */
function showTeamLink() {
  const on = !!app.teamLink && !app.account?.current() && !app.account?.needsUpgrade?.();
  $('#team-card').classList.toggle('hidden', !on);
  if (!on) return;
  $('#team-card-title').textContent = tr(`팀 링크: ${app.teamLink}`);
  if (!$('#auth-team').value) $('#auth-team').value = app.teamLink;
  setAuthTab('register');
}

/** 랭킹 > 이번 달 팀 순위의 [팀 링크 보내기] */
async function sendTeamLink(e) {
  e.preventDefault();
  const team = $('#team-call-name').value.trim(), note = $('#team-call-note');
  if (!team) return;
  if (badNick(team)) { note.textContent = '쓸 수 없는 팀 이름이에요'; return; }
  const url = `${siteUrl(getLang(), 'play/')}?team=${encodeURIComponent(team)}&utm_source=team&utm_medium=share&utm_campaign=team2612`;
  const how = await sendLink(url, tr('퍽 드리블, 우리 팀 같이 해요'));
  if (how === 'closed') return;
  if (how !== 'fail') track('team_share', { method: how });
  note.textContent = how === 'share' ? '보냈어요. 같은 팀 이름으로 2명이 챌린지 게임을 하면 순위에 올라가요.' : how === 'copy' ? '링크를 복사했어요. 팀 단톡방에 붙여 넣으세요.' : url;
}

/**
 * 언어 버튼: 첫 화면에서는 그 언어의 주소(/ 또는 /en/)로 옮겨 간다 (검색엔진이 언어마다 따로 본다).
 * 게임을 시작한 뒤(설정 창)에는 그 자리에서 바꾼다 — 카메라·진행 중인 판이 끊기지 않게
 */
function pickLang(l) {
  if (app.started) { setLang(l); return; }
  if (l === getLang()) return;
  rememberLang(l);
  location.assign(ITCH ? itchPage(l) : langUrl(l)); // itch.io 판은 묶음 안의 그 언어 파일로
}

/** 처음 온 사람의 브라우저 언어가 이 페이지와 다르면 다른 언어 주소를 한 줄로 알려 준다 (직접 고른 적이 있으면 숨김) */
function showLangHint() {
  const hint = $('#lang-hint');
  if (!hint) return;
  const nav = navLang(navigator.language);
  const off = !!savedLang() || nav === getLang();
  hint.classList.toggle('hidden', off);
  if (off) return;
  // 링크는 그 언어로 적는다 (data-ugc 라 번역하지 않음). 누르면 bindLangButtons 가 data-lang 을 읽어 옮겨 간다
  const a = hint.querySelector('a');
  a.href = ITCH ? itchPage(nav) : langUrl(nav);
  a.dataset.lang = nav;
  a.lang = nav;
  a.textContent = { ko: '한국어로 보기 →', en: 'English version →', ja: '日本語版はこちら →' }[nav];
}

/**
 * 첫 화면 '문의: 개발자에게 연락하기': 메일 앱을 연다 (받는 사람 = 사이트 주인이 공개하기로 한 주소, 제목은 화면 언어로).
 * 주소는 누를 때 이어 붙인다 — 페이지와 코드에 주소가 한 덩어리로 없어 긁어 가기 어렵게
 */
function openContact() {
  const to = ['ochodoit', 'gmail.com'].join('@');
  location.href = `mailto:${to}?subject=${encodeURIComponent(tr('[퍽 드리블 트레이너] 문의'))}`;
}

/**
 * 도전 링크: ?ch=모드.초.난이도.점수 (공유 카드의 QR·링크, 허브의 이번 달 챌린지, 칼럼의 게임 버튼).
 * 읽고 나서 주소에서는 지운다 (새로 고침·다시 공유에 남지 않게). 모르는 모드면 무시
 */
function readLinkChallenge() {
  let raw = null;
  try {
    const u = new URL(location.href);
    raw = u.searchParams.get('ch');
    if (raw) { u.searchParams.delete('ch'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
  } catch { return null; }
  if (!raw) return null;
  const [id, sec, level, score] = String(raw).split('.');
  if (!MODES.some((x) => x.id === id && x.id !== 'free')) return null;
  return { id, sec: Number(sec) || 60, level: ['easy', 'normal', 'hard'].includes(level) ? level : 'normal', score: Math.max(0, Math.min(999999, Math.round(Number(score)) || 0)) };
}

/** 도전 링크의 게임·시간·난이도로 맞춰 두고, 첫 화면에 도전 카드를 보인다. 점수가 있으면 결과 화면에서 목표와 비교 */
function applyLinkChallenge(ch) {
  if (!ch) return;
  const m = MODES.find((x) => x.id === ch.id);
  if (m.timed && PLAY_MINUTES.includes(ch.sec / 60)) { settings.playMinutes = ch.sec / 60; game.playSeconds = ch.sec; }
  if (m.levels) { settings.difficulty = ch.level; game.difficulty = ch.level; }
  persist();
  game.setMode(m.id);
  game.resetState();
  renderModeList();
  app.linkChallenge = ch.score > 0 ? { ...ch, name: m.name } : null;
  const label = `${m.name}${m.timed ? `, ${timeLabel(m, game.playSeconds)}` : ''}${m.levels && ch.level !== 'normal' ? `, ${levelLabel(ch.level)}` : ''}`;
  $('#challenge-title').textContent = ch.score > 0 ? `도전장이 왔어요! ${ch.score}점을 넘겨 보세요` : '이 게임으로 맞춰 두었어요';
  $('#challenge-sub').textContent = `${label}. 카메라를 켜고 퍽을 가운데 원에 3초`;
  $('#challenge-card').classList.remove('hidden');
  track('challenge_open', { mode: m.id, has_score: ch.score > 0 ? 'yes' : 'no' });
}

/** 코스 링크: ?course=control (홈의 게임 카드 중 코스 전용 게임). 그 코스의 첫 게임으로 맞춰 둔다. 읽고 나면 주소에서 지운다 */
function applyLinkCourse() {
  let def = null;
  try {
    const u = new URL(location.href);
    def = findCourse(u.searchParams.get('course'));
    if (u.searchParams.has('course')) { u.searchParams.delete('course'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
  } catch { return; }
  if (!def) return;
  startCourse(def, false, true);
  $('#challenge-title').textContent = '이 게임으로 맞춰 두었어요';
  $('#challenge-sub').textContent = `${def.name}. 카메라를 켜고 퍽을 가운데 원에 3초`;
  $('#challenge-card').classList.remove('hidden');
}

function forgetInvite() {
  app.invite = null;
  try { localStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
  $('#invite-card').classList.add('hidden');
}

const shortDate = (ms) => { const d = new Date(ms); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

/** 초대 카드: 코드 종류·상태에 따라 '오픈베타 초대 링크예요', '○○님의 초대 링크예요' 등. 쓸 수 있으면 회원가입 칸을 열고 코드를 채운다 */
async function showInvite() {
  const card = $('#invite-card');
  card.classList.add('hidden');
  if (!app.invite || !app.account || app.account.current() || app.account.needsUpgrade?.()) return;
  const info = await app.account.checkCode(app.invite);
  const ok = info.status === 'ok', end = app.site?.betaEndsAt;
  const left = info.maxUses > 0 ? `남은 자리 ${Math.max(0, info.maxUses - info.uses)}명` : '';
  const until = end ? `정회원 기간 ${shortDate(end)}까지` : '';
  const line = (...parts) => parts.filter(Boolean).join(', ');
  let title, sub;
  if (ok && info.type === 'beta') { title = '오픈베타 초대 링크예요'; sub = line(info.expiresAt ? `${shortDate(info.expiresAt)}까지 가입하면 바로 정회원` : '지금 가입하면 바로 정회원', left); }
  else if (ok && info.type === 'invite') { title = info.nick ? `${info.nick}님의 초대 링크예요` : '친구 초대 링크예요'; sub = line('가입하면 바로 정회원', until, left); }
  else if (ok) { title = '정회원 초대 코드예요'; sub = line('가입하면 바로 정회원이 됩니다', until); }
  else {
    title = info.status === 'expired' ? '마감된 링크예요' : info.status === 'error' ? codeError('error') : info.status === 'full' ? (info.type === 'beta' ? '오픈베타 인원이 다 찼어요' : codeError('full', info)) : '쓸 수 없는 코드예요';
    sub = '초대 링크가 없어도 누구나 무료로 가입할 수 있어요';
  }
  $('#invite-title').textContent = title;
  $('#invite-sub').textContent = sub;
  card.classList.toggle('bad', !ok);
  card.classList.remove('hidden');
  if (ok) { $('#auth-code').value = codeLabel(info.code); openLogin('register'); }
}

/**
 * 로그인 칸 모드: login(아이디 + 비밀번호), register(아이디·비밀번호·확인·별명·프로필),
 * upgrade(로그인했지만 아직 못 들어온 계정: 탭·게스트 버튼을 숨기고 로그아웃 버튼만)
 *   - 예전 별명 계정(kind 'id'): 아이디·새 비밀번호 만들기
 *   - 임시 비밀번호 계정(kind 'password', 운영자가 재설정): 새 비밀번호만 정하기 (아이디 칸 숨김)
 */
function setAuthTab(tab) {
  app.authTab = tab;
  const reg = tab === 'register', up = tab === 'upgrade';
  const pend = up ? app.account?.needsUpgrade?.() : null, temp = pend?.kind === 'password';
  $$('.auth-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  $('#panel-login h2').textContent = reg ? '회원가입' : '로그인';
  $$('.reg-only').forEach((e) => e.classList.toggle('hidden', !reg));
  $$('.login-only').forEach((e) => e.classList.toggle('hidden', tab !== 'login'));
  $$('.mail-login-hint').forEach((e) => e.classList.toggle('hidden', tab !== 'login' || typeof app.account?.linkEmail !== 'function'));
  $('#auth-id').maxLength = tab === 'login' ? 120 : 20; // 로그인은 보호자 메일도 받는다
  $$('.upgrade-only').forEach((e) => e.classList.toggle('hidden', !up));
  $$('.upgrade-id-only').forEach((e) => e.classList.toggle('hidden', !up || temp));
  $$('.upgrade-pw-only').forEach((e) => e.classList.toggle('hidden', !temp));
  $('#auth-id-label').classList.toggle('hidden', temp);
  $('#auth-id').required = !temp;
  if (tab !== 'login') showForgot(false);
  $$('.new-pw').forEach((e) => e.classList.toggle('hidden', !reg && !up));
  $('#auth-tabs').classList.toggle('hidden', up);
  if (up) $('#auth-upgrade-nick').textContent = pend?.nick || '';
  if (temp) $('#auth-temp-id').textContent = pend.loginId || '';
  els.authSubmit.textContent = reg ? '가입하고 시작' : temp ? '새 비밀번호 정하기' : up ? '아이디 만들기' : '로그인';
  $('#auth-id').placeholder = up || reg ? '4~20자, 영문 소문자로 시작' : '예: puckking07';
  $('#auth-pin').setAttribute('autocomplete', reg || up ? 'new-password' : 'current-password');
  $('#auth-pin').placeholder = up ? (pend?.admin ? '새 비밀번호 (12자 이상, 영문+숫자)' : '새 비밀번호 (8자 이상, 영문+숫자)') : reg ? '8자 이상, 영문+숫자' : '영문+숫자 비밀번호';
  els.authError.classList.add('hidden');
  // 초대 코드 칸은 초대 링크로 와서 코드가 채워졌을 때만 (가입은 코드 없이 누구나 무료)
  const invited = !!$('#auth-code').value.trim();
  $('#auth-code-label').textContent = invited ? '친구 초대 코드' : '';
  $('#auth-code-row').classList.toggle('hidden', !reg || !invited);
  $('#auth-carry').classList.toggle('hidden', !(reg && app.guestResult && app.lastResult === app.guestResult));
  if (reg) authStep(1); else els.authForm.removeAttribute('data-step');
}

/** 가입 단계 바꾸기 (1 계정, 2 선수, 3 확인). 단계마다 그 칸만 보이고, 마지막에만 '가입하고 시작' */
function authStep(n) {
  if (app.authTab !== 'register') return;
  n = Math.max(1, Math.min(3, n));
  els.authForm.dataset.step = String(n);
  $$('#auth-steps li').forEach((li, i) => { li.classList.toggle('done', i + 1 < n); li.classList.toggle('now', i + 1 === n); li.querySelector('button').setAttribute('aria-current', i + 1 === n ? 'step' : 'false'); });
  els.authError.classList.add('hidden');
  if (n === 3) renderAuthSummary();
  const first = [...els.authForm.querySelectorAll(`[data-step="${n}"] input:not([type=checkbox]), [data-step="${n}"] select`)].find((i) => i.offsetParent);
  if (first && !$('#panel-login').classList.contains('hidden')) first.focus({ preventScroll: true });
}
function authFail(msg) { els.authError.textContent = msg; els.authError.classList.remove('hidden'); }
/** 이 단계의 칸만 검사 (가입 때 쓰는 검사와 같은 글). 1단계: 나이, 아이디, 비밀번호, 2단계: 별명, 나라, 팀, 등번호, 스틱 */
function authStepError(n) {
  const id = $('#auth-id').value, pw = $('#auth-pin').value, a = Number($('#auth-age').value);
  if (n === 1) {
    if (!Number.isInteger(a) || a < 3 || a > 99) return '나이는 3~99 사이 숫자';
    return validateLoginId(id) || validatePassword(pw, { id }) || (pw !== $('#auth-pin2').value ? '비밀번호가 서로 다릅니다' : null);
  }
  if (n === 2) return validateProfile({ loginId: id, password: pw, nick: $('#auth-nick').value, country: $('#auth-country').value, team: $('#auth-team').value, age: a, number: $('#auth-number').value, stick: app.authStick, guardian: true });
  return null;
}
/** 가입이 막힌 까닭이 어느 단계 칸인지 (그 단계로 돌아가 고치게) */
function authErrorStep(msg) {
  if (/아이디|비밀번호|나이/.test(msg)) return 1;
  if (/별명|국가|팀|등번호|스틱/.test(msg)) return 2;
  return 3;
}
/** 3P 확인: 적은 내용 요약. 고치기를 누르면 그 단계로 */
function renderAuthSummary() {
  const v = (s) => esc(String($(s).value || '').trim());
  const fix = (n) => `<button type="button" class="link-btn" data-goto="${n}">${tr('고치기')}</button>`;
  const row = (k, val, n) => `<div><dt>${tr(k)}</dt><dd data-ugc>${val || '-'}</dd>${n ? fix(n) : ''}</div>`;
  $('#auth-summary').innerHTML = [
    row('나이', v('#auth-age'), 1),
    row('아이디', v('#auth-id'), 0),
    row('별명', v('#auth-nick'), 2),
    row('스틱', app.authStick ? esc(stickLabel(app.authStick)) : '', 0),
    row('팀', [v('#auth-team'), $('#auth-number').value !== '' ? esc(jerseyLabel(Number($('#auth-number').value))) : ''].filter(Boolean).join(' '), 0),
    row('국가', esc(countryLabel($('#auth-country').value)), 0),
  ].join('');
}

/** 로그인 칸의 '비밀번호를 잊었어요': 메일로 찾을 수 없으니 공식 인스타 DM으로 운영자에게 (임시 비밀번호를 받음).
 *  열 때마다 공식 인스타 주소를 새로 읽는다 (앱을 열 때 못 읽었거나 운영자가 바꿨을 수 있음) */
async function showForgot(on) {
  const box = $('#auth-forgot-box');
  box.classList.toggle('hidden', !on);
  $('#auth-forgot').setAttribute('aria-expanded', String(on));
  const canMail = typeof app.account?.sendReset === 'function'; // 온라인 계정만 (이 기기 계정은 메일이 없다)
  $('#auth-reset').classList.toggle('hidden', !canMail);
  box.querySelector('.forgot-or')?.classList.toggle('hidden', !canMail);
  if (!on) return;
  track('forgot_password');
  const paint = (final) => {
    const sns = instaId(app.site?.snsAccount);
    $('#auth-forgot-dm').innerHTML = sns
      ? `<a class="btn btn-primary" href="${esc(instaDmLink(sns))}" target="_blank" rel="noopener">인스타 DM 보내기</a> <span data-ugc>@${esc(sns)}</span>`
      : final ? '<span class="muted">공식 인스타 주소를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.</span>' : '';
  };
  paint(false);
  const cfg = await app.account?.getSiteConfig().catch(() => null);
  if (cfg) app.site = { ...app.site, ...cfg };
  if (!box.classList.contains('hidden')) paint(true);
}

async function onAuthSubmit(e) {
  e.preventDefault();
  if (!app.account) return;
  const loginId = $('#auth-id').value, password = $('#auth-pin').value, tab = app.authTab;
  const fail = (msg) => { els.authError.textContent = msg; els.authError.classList.remove('hidden'); };
  if ((tab === 'register' || tab === 'upgrade') && password !== $('#auth-pin2').value) { if (tab === 'register') authStep(1); fail('비밀번호가 서로 다릅니다'); return; }
  els.authSubmit.disabled = true;
  try {
    if (tab === 'register') {
      const clipWant = !!$('#auth-clip')?.checked; // 인식 오류 장면 보내기 (선택). 만 14세 미만은 보호자 동의 칸까지 있어야 켜짐
      await app.account.register({ loginId, password, nick: $('#auth-nick').value, country: $('#auth-country').value, team: $('#auth-team').value, age: $('#auth-age').value, number: $('#auth-number').value, code: $('#auth-code').value, stick: app.authStick,
        guardian: !!$('#auth-guardian')?.checked, clipOk: clipWant, clipGuardian: !!$('#auth-clip-guardian')?.checked, teamShow: !!$('#auth-teamshow')?.checked });
      forgetInvite();
      app.teamLink = '';
      try { localStorage.removeItem(TEAM_KEY); } catch { /* ignore */ }
      $('#auth-code').value = '';
      const clipDropped = clipWant && !app.account.current().clipOk;
      ['#auth-clip', '#auth-clip-guardian', '#auth-guardian', '#auth-teamshow'].forEach((s) => { if ($(s)) $(s).checked = false; });
      ['#auth-clip-guardian-row', '#auth-guardian-row'].forEach((s) => $(s)?.classList.add('hidden'));
      toast(`환영합니다, ${app.account.current().nick}! ${memberBadge(app.account.current())}${clipDropped ? '. 보호자 동의가 없어 장면 보내기는 꺼 두었어요' : ''}`, clipDropped ? 6000 : 4000);
      track('sign_up', { method: ['beta', 'invite', 'open'].includes(app.account.current()?.via) ? app.account.current().via : 'one' });
    } else if (tab === 'upgrade' && app.account.needsUpgrade?.()?.kind === 'password') {
      await app.account.resetTempPassword(password);
      toast('새 비밀번호로 바꿨습니다. 다음부터 새 비밀번호로 로그인하세요', 4000);
      track('login', { method: 'temp' });
    } else if (tab === 'upgrade') {
      await app.account.upgradeLogin(loginId, password);
      toast('아이디를 만들었습니다. 다음부터 아이디로 로그인하세요', 4000);
      track('login', { method: 'upgrade' });
    } else {
      await app.account.login(loginId, password);
      if (app.account.needsUpgrade?.()) { // 예전 별명 계정(아이디·새 비밀번호) 또는 임시 비밀번호(새 비밀번호)를 정해야 로그인 완료
        $('#auth-id').value = '';
        setAuthTab('upgrade');
      } else track('login', { method: 'id' });
    }
    $('#auth-pin').value = ''; $('#auth-pin2').value = '';
    els.authError.classList.add('hidden');
    refreshAuthUI(tab === 'register');
    claimGuestResult();
    if (app.authTab === 'upgrade') (app.account.needsUpgrade?.()?.kind === 'password' ? $('#auth-pin') : $('#auth-id')).focus();
  } catch (err) {
    // 로그인이 오래돼 내보내졌으면(다시 로그인해야 함) 로그인 칸으로 돌아가 안내한다
    if (tab === 'upgrade' && !app.account.needsUpgrade?.()) refreshAuthUI();
    if (tab === 'register') authStep(authErrorStep(err.message || ''));
    fail(err.message || String(err));
  } finally { els.authSubmit.disabled = false; }
}

/** 손님으로 낸 방금 점수를, 가입하거나 로그인한 바로 뒤에 그 사람의 기록으로 올린다 (결과 화면의 약속: '이 기록부터 랭킹에 올라가요') */
function claimGuestResult() {
  const r = app.guestResult;
  if (!r || !app.account?.current()) return;
  app.guestResult = null;
  if (app.lastResult !== r || game.running) return; // 그새 다음 게임
  if (!roomOpen()) open(els.panelResult); // 방에서 가입했으면 점수만 올리고 방에 둔다
  submitResult(r);
}

function doLogout() {
  app.account?.logout(syncMyRoom()); // 방금 꾸민 것까지 보내고 나간다
  refreshAuthUI();
  toast('로그아웃했습니다');
}

/** 게임 중(게스트) 로그인: 첫 화면의 로그인 카드를 로그인 창으로 잠시 옮겨 쓴다 (닫으면 제자리로) */
function openLogin(tab = 'login') {
  const card = $('#auth-card');
  if (!app.authHome) app.authHome = { parent: card.parentNode, next: card.nextSibling };
  $('#login-slot').appendChild(card);
  card.classList.remove('hidden');
  close(els.panelSettings);
  open($('#panel-login'));
  setAuthTab(tab);
  if (tab === 'login') $('#auth-id').focus();
}
function restoreAuthCard() {
  const h = app.authHome;
  if (!h) return;
  h.parent.insertBefore($('#auth-card'), h.next);
  app.authHome = null;
}

/** 지금 누구의 칸인가 (mine.js): 계정 id, 손님은 ''. 인터넷이 끊겨 계정을 못 불러왔으면 null = 지난번 사람의 것을 그대로 보여 준다 */
function whoNow() { const a = app.account; return a?.current()?.id ?? a?.lostId ?? (!a || a.offline ? null : ''); }
/** 사람이 바뀌었으면 앞사람 것을 치우고 true. joined: 방금 새로 가입했다 */
function switchWho(joined) {
  const was = whoAmI(), who = whoNow(); if (who === null || !setWho(who, joined)) return false;
  app.acct = app.roomJob = app.abilityRes = app.abilityUid = app.weekView = app.nextList = app.backMin = app.freshLevel = null; app.freshBadges = [];
  if (was) app.lastResult = app.lastMode = app.planMin = null; // 앞사람이 방금 한 게임 (손님이 한 게임은 로그인한 사람의 기록으로 올린다: claimGuestResult)
  if (joined) memberTouches(0, true); // 손님으로 한 터치는 가입한 뒤에도 이어서 센다
  return true;
}
/** 열려 있는 고르기 창, 방, 이번 주 창을 지금 사람 것으로. all: 사람이 바뀌었거나 이제 왔을 때는 랭킹과 내 기록 창도 */
function paintWho(all = false) {
  if (!els.panelMode.classList.contains('hidden')) renderModeList();
  if (roomOpen()) { paintRoomTop(); $('#room-view').room?.paint(); }
  if (!els.panelWeek.classList.contains('hidden')) paintWeek();
  if (all && !els.panelRank.classList.contains('hidden')) paintRank();
  if (all && !$('#panel-card').classList.contains('hidden')) openPlayerCard();
}

// ---------- 내 방을 계정에 (src/room-save.js, 2026-12-25): 어느 기기에서 로그인해도 같은 방 ----------
/**
 * 이 기기의 방과 계정의 방을 맞춘다. 지난번에 맞춘 그대로면 아무것도 보내지 않는다. fresh: 그래도 계정을 다시 읽는다 (다른 기기에서 바꿨을 수 있어서).
 * 인터넷이 끊겨 못 맞췄으면 다음에 부를 때 다시 한다 (이 기기의 방은 그대로). 늘 끝까지 가는 약속을 돌려준다
 */
function syncMyRoom(fresh = false) {
  const acc = app.account, uid = acc?.current?.()?.id;
  if (!uid || uid !== whoAmI() || !acc.syncRoom) return Promise.resolve(); // 로그인하는 사이에 앞사람 것을 보내지 않게
  const job = app.roomJob?.uid === uid ? app.roomJob : (app.roomJob = { uid, sent: null, at: 0, turn: Promise.resolve() }), here = roomHere(), sig = JSON.stringify(here);
  if (sig === job.sent && !(fresh && job.at)) return job.turn;
  job.sent = sig; clearTimeout(app.roomTimer);
  return (job.turn = job.turn.then(async () => {
    let all = here;
    const sync = acc.syncRoom(uid, (saved) => { const there = cleanRoom(saved); if (!job.at) job.bare = bareRoom(there); all = mixRooms(there, here); return sameRoom(all, there) ? null : all; });
    await Promise.race([sync, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20000))]); // 답이 안 오면 놓아 준다: 다음 것이 뒤에서 기다리지 않게
    const first = !job.at; job.at = Date.now();
    if (app.roomJob !== job || uid !== whoAmI()) return; // 그사이 사람이 바뀌었다
    const still = JSON.stringify(roomHere()) === sig, came = putRoom(all);
    if (still) job.sent = JSON.stringify(roomHere()); else keepRoom(); // 맞추는 사이에 이 기기에서 또 바꿨으면 한 번 더
    const took = first && app.acct?.uid === uid && takeGuest(app.acct.act); // 답이 늦어 noteAccount 가 먼저 지나갔을 때
    if (came || took) roomCame(first && came); else if (roomOpen()) paintRoomTop();
  }).catch((e) => { job.sent = null; console.warn('room', e?.code || e); }));
}
/** 그사이 다른 기기에서 연습하거나 꾸몄을 수 있다: 방이나 이번 주 창을 열 때와 열어 둔 채 돌아왔을 때, 읽은 지 1분이 지났으면 계정을 다시 읽어 고친다 */
async function freshen() {
  const acc = app.account, uid = acc?.current?.()?.id; if (!uid) return;
  const [act] = await Promise.all([acc.getActivity(60000).catch(() => null), Date.now() - (app.roomJob?.at || 0) > 60000 && syncMyRoom(true)]);
  if (act && act.updatedAt !== app.acct?.act.updatedAt && noteAccount(uid, act)) paintWho();
}
/** 방이 맞춰질 때까지 기다린다. 느리거나 끊긴 인터넷이면 3초만 (늦게 오면 roomCame 이 그때 고친다) */
const roomSoon = () => Promise.race([syncMyRoom(), new Promise((ok) => setTimeout(ok, 3000))]);
/** 방에 바뀐 것이 있으면 조금 뒤에 저장한다 (꾸미는 동안 자꾸 보내지 않게) */
function keepRoom(ms = 2500) { clearTimeout(app.roomTimer); app.roomTimer = setTimeout(() => syncMyRoom(), ms); }
/** 다른 기기에서 꾸미고 모은 것이 왔다: 터치 수를 다시 세고 화면을 고친다. 전에 받은 물건이라 새로 왔다고 하지 않는다 */
function roomCame(carried) {
  if (app.acct?.uid === whoAmI()) noteAccount(app.acct.uid, app.acct.act);
  syncRoom(roomFacts(), undefined, undefined, true);
  if (!$('#panel-jersey').classList.contains('hidden')) $('#jersey-maker').jersey?.renew(); // 막 연 유니폼 창도 온 것으로
  paintStartJersey(); paintWho();
  if (carried) track('room_from_account'); // 두 번째 기기에서 로그인하는 사람이 있는지
}

function refreshAuthUI(joined = false) {
  const u = app.account?.current(), moved = switchWho(joined);
  if (moved || app.hereId !== (u?.id || '')) { app.hereId = u?.id || ''; paintWho(true); } // 느린 인터넷에서는 계정이 오기 전에 창을 열 수 있다: 이제 온 사람의 것으로 (2026-12-25 운영자가 휴대폰에서 찾음: 내 방이 안 보이다가 옆으로 넘겨야 나왔다)
  if (u) { syncMyRoom(); try { localStorage.setItem(ROOM_NICK, u.nick); } catch { /* 제목만 '내 방'으로 */ } }
  if (u && (moved || roomOpen())) loadMyHex(); // 새로 들어온 사람의 별과 능력치 (주소로 방을 바로 열었으면 계정이 이제야 왔다)
  if (isAdmin(u)) skipMyStats(); // 운영자가 해 본 판이 방문 통계에 섞이지 않게 (이 브라우저에서만)
  if (!app.started) paintSplashStart(); // 다시 온 화면의 이름과 미션은 사람마다
  els.authLogged.classList.toggle('hidden', !u);
  els.authForm.classList.toggle('hidden', !!u);
  if (u) els.authWho.innerHTML = `<b>${esc(u.nick)}</b>${u.number != null ? ` <span class="jersey">${jerseyLabel(u.number)}</span>` : ''} <span class="member-badge">${esc(memberBadge(u))}</span><span class="who-more">${u.stick ? ', ' + stickLabel(u.stick) : ''}, ${u.team ? `${esc(u.team)}, ` : ''}${esc(countryLabel(u.country))}, ${esc(u.ageGroup)} (${u.age}세)</span>` + betaChipHtml();
  $('#settings-account').textContent = u ? `로그인: ${[u.nick, jerseyLabel(u.number)].filter(Boolean).join(' ')} (${[u.team, u.ageGroup].filter(Boolean).join(', ')})${u.stick ? ', ' + stickLabel(u.stick) : ''}` : '로그인하지 않음 (랭킹 미등록)';
  $('#btn-settings-logout').classList.toggle('hidden', !u);
  $('#btn-settings-login').classList.toggle('hidden', !!u || !app.account); // 게스트로 플레이 중에도 설정에서 로그인
  if (u && !$('#panel-login').classList.contains('hidden')) close($('#panel-login'));
  noteAttendance(); // 게임 중에 로그인한 날도 출석
  $('#btn-admin').classList.toggle('hidden', !isAdmin(u));
  $('#btn-settings-admin').classList.toggle('hidden', !isAdmin(u));
  tryOpsLink();
  refreshMouseButton();
  $('#auth-doors').classList.toggle('hidden', !!u || !app.account);
  if (!u) {
    const up = !!app.account?.needsUpgrade?.();
    setAuthTab(up ? 'upgrade' : app.authTab === 'upgrade' ? 'login' : app.authTab);
    els.authForm.classList.remove('hidden');
    if (up && $('#panel-login').classList.contains('hidden')) openLogin('upgrade');
  }
  else $('#invite-card').classList.add('hidden');
  showTeamLink();
}

/**
 * 정회원 기간 칩: 베타 기간 중 '정회원 ○월 ○일까지 · 의견 보내고 3개월 이용권 추첨', 보냈으면 '추첨 응모 완료',
 * 이용권 당첨 '3개월 이용권 · ○월 ○일까지', 운영자 유지 '정회원 유지', 베타가 끝났으면 '베타 종료'
 */
function betaChipHtml() {
  // 2026-12-05 부터 계속 무료: 끝나는 날·이용권 추첨 칩을 보이지 않는다 (운영 설정에 예전 베타 종료일이 남아 있어도 '정회원 ○월 ○일까지'로 보이던 것)
  if (FREE_FOREVER) return '';
  const u = app.account?.current();
  const st = app.account?.memberState?.() || 'guest';
  const end = app.site?.betaEndsAt;
  if (u?.until && (st === 'beta' || st === 'coupon')) return ` <span class="beta-chip ok">${passName(u)}, ${shortDate(u.until)}까지</span>`;
  if (st === 'beta' && end && u?.feedbackAt) return ` <span class="beta-chip ok">정회원 ${shortDate(end)}까지, 이용권 추첨 응모 완료</span>`;
  if (st === 'beta' && end) return ` <button type="button" class="beta-chip" data-feedback>정회원 ${shortDate(end)}까지, 의견 보내고 3개월 이용권 추첨</button>`;
  if (st === 'kept' && end) return ' <span class="beta-chip ok">정회원 유지</span>';
  if (st === 'lapsed') return ' <span class="beta-chip bad">베타 종료, 정회원 기간 끝남</span>';
  return '';
}
/** 로그인했지만 베타가 끝나 정회원이 유지되지 않은 계정인가 (랭킹·글쓰기 막힘) */
const lapsedNow = () => !!app.account?.current() && !isActiveMember(app.account.memberState());

function rankFilters() {
  const u = app.account?.current();
  const f = {};
  if (els.rankAge.value) f.ageGroup = els.rankAge.value;
  if (els.rankScope.value === 'country' && u) f.country = u.country;
  if (els.rankScope.value === 'team' && u?.team) f.team = u.team;
  return f;
}

/** 랭킹 창: modeId 게임으로 맞춰 연다. view 'teams' 면 이번 달 팀 순위부터 */
async function openRank(modeId, view = 'players', base = false) {
  if (modeId) els.rankMode.value = modeId;
  // base: 내 등수의 줄을 눌러 왔을 때는 그 줄과 같은 조건(1분, 보통, 퍽 보임)으로. 결과 창에서 오면 방금 한 조건으로
  $('#rank-time').value = base ? '60' : String([60, 180, 300].includes(game.playSeconds) ? game.playSeconds : 60);
  $('#rank-variant').value = !base && settings.invisible ? 'inv' : '';
  $('#rank-level').value = base ? 'normal' : settings.difficulty;
  els.rankAge.value = ''; els.rankScope.value = 'all';
  $('.rank-more').open = false;
  setRankView(view === 'teams' ? 'teams' : modeId ? 'players' : 'home');
  open(els.panelRank);
  await paintRank();
}
const paintRank = () => (app.rankView === 'teams' ? renderTeamRank() : app.rankView === 'home' ? renderRankHome() : renderRank());

/**
 * 내 등수 (2026-12-22 운영자: 아이는 게임마다 자기 점수가 몇 등인지, 방금 한 게임이 몇 등인지 궁금하다. ChatGPT, 제미나이와 같은 결론):
 * 고르는 상자 여섯 개 대신 게임 5개의 내 점수와 등수를 바로. 등수보다 점수와 별을 크게. 한 번 읽은 등수는 1분 동안 다시 읽지 않는다
 */
var rankCache = new Map(); // 계정 + 랭킹 키 -> { at, me }
async function renderRankHome() {
  const u = app.account?.current(), local = loadScores(), list = MODES.filter((m) => m.id !== 'free' && m.id !== 'obstacle');
  const cell = (m, me, state) => {
    const key = rankKey(m.id, 60, false, 'normal'), raw = me ? me.score : local[key], pts = raw === undefined ? null : shownScore(key, raw);
    const rank = me ? `<b>${num(me.rank)}등</b><small>${num(me.total)}명 중</small>` : state === 'load' ? '<small>찾는 중</small>' : pts === null ? '<b class="first">첫 도전</b>' : `<small>${u ? '아직 순위 없음' : '로그인하면 등수'}</small>`;
    return `<li><button type="button" data-rank-game="${m.id}">${drillSvg(m.id)}<span class="rc-name"><b>${esc(m.name)}</b><span class="card-stars" data-n="${bestStars(m.id, 'normal')}"></span></span><span class="rc-pts">${pts === null ? '' : `<b>${pts}</b><small>점</small>`}</span><span class="rc-rank">${rank}</span></button></li>`;
  };
  const paint = (got) => { $('#rank-cards').innerHTML = list.map((m) => cell(m, got?.[m.id], got ? '' : u ? 'load' : '')).join(''); $$('#rank-cards .card-stars').forEach((el) => renderCardStars(el, Number(el.dataset.n))); };
  const r = app.lastResult, lastBox = $('#rank-last'), fresh = r && r.mode?.id !== 'free' && !r.mode?.course && r.reason !== 'manual' && !r.trial;
  lastBox.classList.toggle('hidden', !fresh);
  if (fresh) lastBox.innerHTML = `<span><small>방금 한 게임</small><b>${esc(r.mode.name)}</b></span><span class="rl-pts"><b>${num(r.shown ?? r.score)}</b><small>점</small></span><button type="button" class="btn btn-ghost">순위표 보기</button>`;
  paint(null);
  if (!u) return;
  const tok = app.rankTok = (app.rankTok || 0) + 1, got = {};
  await Promise.all(list.map(async (m) => {
    const key = rankKey(m.id, 60, false, 'normal'), ck = `${u.id}|${key}`, hit = rankCache.get(ck); // 형제가 계정을 바꿔 들어와도 남의 등수가 보이지 않게
    if (hit && Date.now() - hit.at < 60000) { got[m.id] = hit.me; return; }
    try { const me = await app.account.myRank(key, {}); rankCache.set(ck, { at: Date.now(), me }); got[m.id] = me; } catch { /* 못 읽은 줄은 기기의 기록만 */ }
  }));
  if (tok === app.rankTok) paint(got);
}

/** 랭킹 창 보기: 'home' (내 등수) · 'players' (한 게임의 순위표) · 'teams' (이번 달 팀 순위) */
function setRankView(view) {
  app.rankView = ['teams', 'home'].includes(view) ? view : 'players';
  $('#rank-home').classList.toggle('hidden', app.rankView !== 'home');
  $$('#rank-view button').forEach((b) => { const on = (b.dataset.rankView === 'teams') === (app.rankView === 'teams'); b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
  $('#rank-players').classList.toggle('hidden', app.rankView !== 'players');
  $('#rank-teams').classList.toggle('hidden', app.rankView !== 'teams');
}

/** 랭킹 링크 ?rank=teams (첫 화면 '팀 순위 모두 보기', 코치가 팀에 보내는 링크) 또는 ?rank=players (itch.io 판). 읽고 나서 주소에서는 지운다 */
/**
 * 아래 단추 줄(#controls)과 상태 칩(#status)의 실제 높이를 CSS 변수로 (--controls-h, --status-h).
 * 단추 이름 길이가 언어마다 달라 세로 휴대폰에서 줄 수가 1~3줄로 바뀌므로, 칩과 '가로로 돌리면' 띠를 그 위에 둔다 (style.css).
 */
function watchBarHeights() {
  const ctl = $('#controls');
  const st = $('#status');
  if (!ctl || !st || typeof ResizeObserver === 'undefined') return;
  const root = document.documentElement.style;
  const put = () => { root.setProperty('--controls-h', `${ctl.offsetHeight}px`); root.setProperty('--status-h', `${st.offsetHeight}px`); };
  const ro = new ResizeObserver(put);
  ro.observe(ctl);
  ro.observe(st);
  put();
}

function readOpsLink() {
  try {
    const u = new URL(location.href);
    const v = u.searchParams.get('ops');
    if (!v) return null;
    u.searchParams.delete('ops');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    return ['ops', 'seo', 'ads'].includes(v) ? v : null;
  } catch { return null; }
}
/** ?ops= 로 왔고 운영자로 로그인돼 있으면 운영자 화면을 그 탭으로 연다 (로그인이 늦게 풀려도: refreshAuthUI 에서 다시 본다) */
function tryOpsLink() {
  if (!app.opsLink || !app.openAdminTab || !isAdmin(app.account?.current())) return;
  const tab = app.opsLink;
  app.opsLink = null;
  app.openAdminTab(tab);
}

function readRankLink() {
  try {
    const u = new URL(location.href);
    const v = u.searchParams.get('rank');
    if (!v) return null;
    u.searchParams.delete('rank');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    return v === 'teams' ? 'teams' : 'players';
  } catch { return null; }
}

/**
 * 이번 달 팀 순위 (src/team-rank.js): 챌린지 5개 게임 · 팀원마다 가장 좋은 점수 · 잘한 5명 합 · 2명 이상 뛴 팀만.
 * 보이는 건 팀 이름·뛴 인원·점수뿐 (별명 없음). 팀 이름은 사용자가 쓴 글이라 번역하지 않는다 (data-ugc).
 * 내 팀 줄은 강조하고 위에 한 줄로 '우리 팀 ○위'
 */
async function renderTeamRank() {
  if (!app.account) return;
  const body = $('#rank-team-body'), meLine = $('#rank-team-me');
  body.innerHTML = '<tr><td colspan="4" class="muted">불러오는 중…</td></tr>';
  meLine.textContent = '';
  const u = app.account.current();
  if (!$('#team-call-name').value) $('#team-call-name').value = u?.team || app.teamLink || '';
  try {
    const rows = await app.account.teamBoard();
    const mine = u?.team ? findTeam(rows, u.team) : null;
    body.innerHTML = rows.length ? rows.slice(0, 100).map((r) => `<tr class="${r === mine ? 'me' : ''} ${r.rank <= 3 ? 'top' + num(r.rank) : ''}">
      <td>${num(r.rank)}</td><td data-ugc>${esc(r.name)}</td><td>${num(r.players)}명</td><td>${num(r.score)}</td></tr>`).join('')
      : `<tr class="is-pal"><td><img src="/img/rank/${PAL_TEAM.face}.svg" alt="" width="34" height="34"></td><td data-ugc>${PAL_TEAM.name}</td><td>눈사람 팀</td><td>${PAL_TEAM.score}</td></tr><tr><td colspan="4" class="muted rank-empty">빈자리는 눈사람 팀이 지키고 있어요. 같은 팀 이름으로 2명이 뛰면 첫 팀이 돼요.</td></tr>`; // 홈의 팀 순위와 같은 눈사람 팀 (week-top.js)
    meLine.textContent = !u ? '로그인하면 우리 팀 순위가 보여요'
      : mine ? `우리 팀 ${mine.rank}위 / ${rows.length}팀. 이번 달 ${mine.players}명 뛰었어요`
        : '우리 팀은 아직 순위에 없어요. 이번 달에 팀원 2명 이상이 챌린지 게임을 하면 올라가요';
  } catch (err) {
    body.innerHTML = `<tr><td colspan="4" class="error">팀 순위를 불러오지 못했습니다: ${esc(err.message || err)}</td></tr>`;
  }
}

async function renderRank() {
  if (!app.account) return;
  const rm = MODES.find((m) => m.id === els.rankMode.value);
  $('#rank-game-name').textContent = rm?.name || '';
  $('#rank-time').classList.toggle('hidden', !rm?.timed);
  $('#rank-level').classList.toggle('hidden', !rm?.levels);
  // 시간제 모드는 시간별, 투명 모드는 따로, 난이도가 있는 모드(아케이드·퍽 피하기)는 난이도별로 따로
  const mode = rankKey(els.rankMode.value, Number($('#rank-time').value) || 60, $('#rank-variant').value === 'inv', $('#rank-level').value);
  const u = app.account.current();
  els.rankBody.innerHTML = '<tr><td colspan="6" class="muted">불러오는 중…</td></tr>';
  els.rankBody.dataset.mode = mode;
  const turn = app.rankTurn = (app.rankTurn || 0) + 1; // 게임을 빨리 바꾸면 늦게 온 앞 순위표가 덮지 않게
  // 욕설 같은 별명·팀은 가린다 (nick-guard.js). 운영자는 실제 별명을 보고 기록을 지울 수 있다
  const adm = isAdmin(u);
  try {
    const rows = await app.account.leaderboard(mode, rankFilters(), 100);
    if (turn !== app.rankTurn) return;
    els.rankBody.innerHTML = rows.length ? rows.map((r) => `<tr class="${u && r.uid === u.id ? 'me' : ''} ${r.rank <= 3 ? 'top' + r.rank : ''}">
      <td>${r.rank}</td><td>${esc(adm ? r.nick : shownNick(r.nick, tr('선수')))}${r.number != null ? ` <span class="jersey">${jerseyLabel(r.number)}</span>` : ''}</td><td>${esc(adm ? r.team : shownNick(r.team, ''))}</td><td>${esc(countryLabel(r.country))}</td><td>${esc(r.ageGroup)}</td><td>${shownScore(mode, num(r.score))}${adm ? ` <button type="button" class="btn btn-ghost btn-del" data-del-score="${esc(r.uid)}" data-nick="${esc(r.nick)}">삭제</button>` : ''}</td></tr>`).join('')
      : '<tr><td colspan="6" class="muted rank-empty">아직 기록이 없어요. 첫 1등에 도전해 보세요!</td></tr>';
    const me = u ? await app.account.myRank(mode, rankFilters()) : null;
    if (turn !== app.rankTurn) return;
    els.rankMe.textContent = u ? (me ? `내 등수: ${me.total}명 중 ${me.rank}등 (최고 ${shownScore(mode, me.score)}점)` : '아직 내 기록이 없어요. 한 판 하면 여기에 올라가요') : '로그인하면 내 등수가 보여요';
  } catch (err) {
    if (turn !== app.rankTurn) return;
    els.rankBody.innerHTML = `<tr><td colspan="6" class="error">랭킹을 불러오지 못했습니다: ${esc(err.message || err)}</td></tr>`;
  }
}

/** 게임 종료 시 기록 등록 + 결과 패널에 순위 표시 */
async function submitResult(result) {
  els.resultRank.classList.add('hidden');
  if (els.resultRank.previousElementSibling !== els.resultBody) els.resultBody.after(els.resultRank); // 체험 때 위로 옮긴 것을 제자리로
  $('#result-guest').classList.add('hidden');
  const u = app.account?.current();
  if (result.mode.id === 'free' || result.reason === 'manual' || app.versus) return;
  if (app.mouseMode) { renderTrialNotice(); return; } // 체험: 어느 게임이든 카메라로 넘어가는 다리 (코스 전용 게임도)
  if (result.unreliable) return; // 카메라가 퍽을 자주 놓친 판 (결과 화면에 이유 한 줄)
  if (result.mode.course) return; // 코스 전용 게임은 따로 해도 랭킹 없음 (시안, 내 최고 기록만)
  if (!u) { (ITCH ? renderItchNotice : renderGuestNotice)(result); return; }
  if (lapsedNow()) { renderGuestNotice(result, true); return; }
  try {
    const key = result.rankKey || result.mode.id;
    const { best, improved } = await app.account.submitScore(key, result.score);
    rankCache.delete(`${u.id}|${key}`);
    const all = await app.account.myRank(key, {});
    const age = await app.account.myRank(key, { ageGroup: u.ageGroup });
    const parts = [];
    if (all) parts.push(`전체 ${all.rank}위/${all.total}명`);
    if (age) parts.push(`${u.ageGroup} ${age.rank}위/${age.total}명`);
    els.resultRank.innerHTML = `<span class="script">${improved && Number(result.score) > 0 ? '최고 기록!' : `최고 ${shownScore(key, best)}`}</span> ${parts.join(', ')} <button type="button" class="btn btn-ghost" id="btn-result-rank">랭킹 보기</button>`;
    els.resultRank.classList.remove('hidden');
    $('#btn-result-rank').addEventListener('click', () => { close(els.panelResult); openRank(result.mode.id); });
  } catch (err) {
    els.resultRank.textContent = `기록 등록 실패: ${err.message || err}`;
    els.resultRank.classList.remove('hidden');
  }
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
/** 저장된 숫자 칸을 HTML에 넣을 때: 숫자가 아니면 0 (조작된 문서로 HTML이 끼어들지 못하게) */
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }

/**
 * 게스트 결과 화면: 정회원이었다면 몇 위였을지 + 정회원이 되는 방법 (SNS에 영상을 올리라는 조건은 없음).
 *   - 운영자가 공개 가입 코드(오픈베타 코드)를 걸어 두었고 아직 쓸 수 있으면 [정회원 가입하기] (가입 칸을 열고 코드를 채움).
 *     마감일이 지나거나 인원이 차면 저절로 아래 안내로 돌아간다
 *   - 그 밖에는 정회원 친구의 초대 링크, 또는 보호자가 공식 인스타 DM으로 가입 코드 요청
 * lapsed: 베타가 끝나 정회원이 유지되지 않은 계정 (기록이 랭킹에 안 올라감 + DM 문의)
 */
async function renderGuestNotice(result, lapsed = false) {
  const box = $('#result-guest');
  if (!app.account) return;
  const key = result.rankKey || result.mode.id;
  const [r, cfg] = await Promise.all([
    app.account.wouldRank(key, result.score).catch(() => null),
    app.account.getSiteConfig().catch(() => ({})),
  ]);
  if (app.lastResult !== result || (!lapsed && app.account.current())) return; // 그새 다음 게임이 끝났거나 로그인함
  const html = [];
  if (lapsed) {
    html.push(`<p class="guest-rank"><b>${LAPSED}</b></p>`);
    html.push('<p>이번 기록은 랭킹에 올라가지 않아요.</p>');
  } else {
    // 2026-12-05: 가입 코드 없이 누구나 무료 — 결과 화면에서 바로 가입 (인스타 DM 으로 코드를 받는 단계 없음)
    app.guestResult = result;
    if (r && result.starInfo?.stars > 0) html.push(`<p class="guest-rank"><b>이 점수면 지금 전체 ${r.rank}위예요</b></p>`); // 0점에는 순위를 말하지 않는다
    html.push('<p>무료로 가입하면 이 기록부터 랭킹에 올라가요. 가입 코드는 필요 없어요.</p>');
    html.push('<div class="guest-dm"><button type="button" class="btn btn-primary" id="guest-join">기록 남기고 랭킹에 올리기</button></div>');
    html.push('<p class="muted">어린이는 보호자와 함께 가입해 주세요</p>');
  }
  box.innerHTML = html.join('');
  if (!lapsed) $('#guest-join').addEventListener('click', () => openJoin());
  box.classList.remove('hidden');
}

/** 게스트 결과 화면의 [무료로 가입하기]: 결과 창을 닫고 회원가입 칸을 연다 (초대 링크로 왔으면 그 코드가 이미 채워져 있음) */
function openJoin() {
  close(els.panelResult);
  openLogin('register');
  track('join_click', { from: 'result' });
}

// =============== itch.io 판 (손님 판, edition.js) ===============
/**
 * itch.io 판 준비: <html class="itch"> 로 가입, 로그인, 랭킹, 커뮤니티, 휴대폰 카메라 연결, 바로가기 칸을 숨기고 (style.css),
 * 첫 화면의 '로그인 없이 = 게스트' 줄을 공식 사이트 안내로 바꾼다. 기록은 기기 내 저장소(firebase-config.js 가 null)에만
 */
function setupItch() {
  document.documentElement.classList.add('itch');
  const note = $('.start-note');
  if (note) note.replaceChildren(document.createTextNode('랭킹과 무료 가입은 공식 사이트에서: '), siteLink('puck-trainer.com', ''));
}

/** 공식 사이트에서 지금 화면 언어의 주소 + itch.io 에서 왔다는 표시 (사이트 방문 통계에서 나눠 보려고) */
function itchSiteUrl(section) {
  const u = new URL(siteUrl(getLang(), section));
  u.searchParams.set('utm_source', 'itch.io');
  u.searchParams.set('utm_medium', 'game');
  return u.href;
}

/** 공식 사이트(지금 화면 언어)로 가는 새 탭 링크 */
function siteLink(text, section) {
  const a = document.createElement('a');
  a.href = itchSiteUrl(section); a.target = '_blank'; a.rel = 'noopener';
  a.dataset.ugc = ''; // 주소 글자는 번역하지 않음
  a.textContent = text;
  return a;
}

/** 공식 사이트를 새 탭으로 (랭킹 단추 등) */
function openSite(section) {
  window.open(itchSiteUrl(section), '_blank', 'noopener');
}

/** 게임 고르기의 아홉째 칸: 커뮤니티 대신 공식 사이트 안내 (퍽으로 고르는 카드가 아니라 링크) */

/** itch.io 판 결과 화면: 기록은 이 기기에만. 나라, 팀, 나이별 랭킹은 공식 사이트에서 무료 가입하면 */
function renderItchNotice(result) {
  const box = $('#result-guest');
  if (app.lastResult !== result) return;
  const p = document.createElement('p');
  p.textContent = '최고 기록은 이 기기에만 저장돼요. 공식 사이트에서 무료로 가입하면 나라, 팀, 나이별 랭킹에 올라가요.';
  const a = document.createElement('a');
  a.className = 'btn btn-primary';
  a.href = itchSiteUrl('play/?rank=players'); a.target = '_blank'; a.rel = 'noopener';
  a.textContent = '공식 사이트에서 랭킹 보기';
  const row = document.createElement('div');
  row.className = 'guest-dm';
  row.append(a);
  box.replaceChildren(p, row);
  box.classList.remove('hidden');
}

// =============== 내 정보 ===============
let meUI = null;
// =============== 운영자: 회원 현황 ===============
let membersUI = null;
function setupMembers() {
  const load = async () => membersUI ||= (await import('./members-ui.js')).initMembers({
    $, $$, esc, tr, open, close, toast, app, MODES, PLAY_MINUTES, rankKey, timeLabel, levelLabel,
    AGE_GROUPS, countryLabel, jerseyLabel, memberBadge, stickLabel, memberNoLabel, joinLabel, shortDate,
    loadData: adminData, deleteMember: deleteMemberAsAdmin,
  });
  $('#adm-open-members').addEventListener('click', () => { if (isAdmin(app.account?.current())) load().then((m) => m.open()); });
}

function setupMe() {
  meUI = initMe({
    $, $$, esc, tr, open, close, toast, app, MODES, PLAY_MINUTES, rankKey, timeLabel, levelLabel,
    COUNTRIES, countryLabel, jerseyLabel, memberBadge, stickLabel, boardOf, shortDate, refreshAuthUI, openLogin,
    codeLabel, inviteLink, copyText,
  });
}
function openMe() { if (meUI) meUI.open(); }

/** 다음 연습 알림을 보호자 달력에 (달력 파일, 이메일 없이) */
function addPracticeCalendar() { import('./hub.js').then((h) => h.downloadIcs(tr('하키 스틱핸들링 15분 연습'), `https://puck-trainer.com${langUrl(getLang(), { search: '', hash: '' }, 'play')}`)); }

/** 출석: 로그인한 채로 플레이 화면을 연 날 (하루 한 번만 기록. 카메라 없이 체험은 제외) */
function noteAttendance() {
  const u = app.account?.current();
  if (!u || !app.started || app.mouseMode || app.attendedDay === `${u.id}:${dayKey()}`) return;
  app.attendedDay = `${u.id}:${dayKey()}`;
  app.account.recordActivity(null).catch(() => { app.attendedDay = null; });
}

/** 한 판 끝: 출석·훈련 시간·이동 거리·터치를 더하고, 끝까지 한 판이면 그 게임의 최근 기록에 점수를 남긴다 */
function recordPlay(result, inCourse = false) {
  const u = app.account?.current();
  if (!u || app.mouseMode || app.versus || result.unreliable || !(result.elapsed >= 3)) return;
  // 2026-12-20: 코스 판과 코스 전용 게임도 점수를 남긴다 (능력치에 들어감, ability.js). 랭킹에는 그대로 안 올라간다
  const done = result.reason !== 'manual' && result.mode.id !== 'free';
  let key = result.rankKey || result.mode.id;
  // 코스 안 판은 길이가 랭킹 판(1분)과 다를 수 있어 실제 길이를 키에 적는다 (능력치가 1분으로 맞춰 계산)
  if (inCourse && /@\d+/.test(key)) key = key.replace(/@\d+/, `@${Math.max(5, Math.round((result.v1?.dur || result.elapsed) / 5) * 5)}`);
  app.account.recordActivity({
    key: done ? key : null, score: done ? result.score : null,
    sec: result.elapsed, dist: (tracker.distance || 0) * settings.floorWidthM, touches: playTouches(result), mode: result.mode.id,
  }).then(() => { app.attendedDay = `${u.id}:${dayKey()}`; }).catch(() => {});
}

/**
 * 방문·플레이 통계(GA4)에 한 판: 게임 이름·회원/게스트·끝까지 했는지·플레이 초·점수 (3초 미만은 빼고).
 * 카메라 없이 체험한 판은 진짜 판 수에 섞이지 않게 trial_game 으로 따로 센다 (운영자 테스트는 안 셈)
 */
function trackPlay(result) {
  if (!(result.elapsed >= 3)) return;
  if (app.mouseMode) {
    if (!isAdmin(app.account?.current())) track('trial_game', { mode: result.mode.name, completed: result.reason === 'manual' ? 'no' : 'yes', play_seconds: Math.round(result.elapsed) });
    return;
  }
  track('game_end', {
    mode: result.mode.name, member: app.account?.current() ? 'member' : 'guest',
    completed: result.reason === 'manual' ? 'no' : 'yes', play_seconds: Math.round(result.elapsed), score: result.shown ?? Math.round(Number(result.score) || 0), // 보이는 점수 기준
  });
}

// =============== 인식 기록 (1단계: 숫자) · 운영자 인식 녹화 (2단계: 장면) ===============
/** 지금 게임의 감점 수와 '확실하지 않아 넘긴 충돌' 수 (반응 타겟의 hits 는 타겟 성공이라 빼고) */
function penaltyCount() { if (game.v1) { const g = v1Api()?.game; return (g?.hits || 0) + (g?.wrong || 0); } return game.mode.id === 'arcade' ? game.arcade.hits || 0 : game.mode.id === 'reaction' ? 0 : game.stats?.hits || 0; }
function unsureCount() { return game.mode.id === 'arcade' ? game.arcade.unsure || 0 : game.stats?.unsure || 0; }
/** 녹화는 운영자 화면에서 켠 운영자 계정에서만 */
function recOn() { return rec.enabled && isAdmin(app.account?.current()); }

/**
 * 판(영역) 부분만 낮은 해상도로 잘라 JPEG 로 (인식이 읽는 방향 그대로 — 거울 모드면 좌우를 바꿔서). 네 모서리를 감싼 사각형 + 4px 만 자른다.
 * maxW·quality: 운영자 녹화 360px·0.6, 플레이어 녹화 240px·0.5. mask (플레이어 녹화): 그 사각형 안에서도 영역(+4px) 밖
 * 귀퉁이는 회색으로 지운다 — 원근으로 사다리꼴인 영역의 위쪽 귀퉁이에 방·배경이 보이지 않게
 * 반환: { img: Promise<Blob>, c: [x0, y0, x1, y1] (처리 좌표의 자른 자리) } — 영역이 없으면 둘 다 null
 */
function captureBoard(video, result, maxW = REC_MAX_W, quality = 0.6, mask = false) {
  const q = result?.floor?.quad, vw = video.videoWidth, vh = video.videoHeight;
  if (!q || !vw || !vh) return { img: null, c: null };
  const PW = vision.PW, PH = vision.PH, m = 4, xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - m)), x1 = Math.min(PW, Math.ceil(Math.max(...xs) + m));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - m)), y1 = Math.min(PH, Math.ceil(Math.max(...ys) + m));
  const kx = vw / PW, ky = vh / PH, sw = (x1 - x0) * kx, sh = (y1 - y0) * ky;
  if (!(sw > 4 && sh > 4)) return { img: null, c: null };
  const W = Math.min(maxW, Math.round(sw)), H = Math.max(2, Math.round((W * sh) / sw));
  if (recCanvas.width !== W || recCanvas.height !== H) { recCanvas.width = W; recCanvas.height = H; }
  recCtx.setTransform(vision.mirror ? -1 : 1, 0, 0, 1, vision.mirror ? W : 0, 0);
  recCtx.drawImage(video, (vision.mirror ? PW - x1 : x0) * kx, y0 * ky, sw, sh, 0, 0, W, H);
  recCtx.setTransform(1, 0, 0, 1, 0, 0);
  if (mask) {
    // 영역을 4px 넓힌 다각형 안만 남기고(destination-in), 지워진 바깥은 뒤에 회색을 깐다(destination-over)
    const sx = W / (x1 - x0), sy = H / (y1 - y0);
    recCtx.globalCompositeOperation = 'destination-in';
    recCtx.beginPath();
    growQuad(q, m).forEach(([x, y], i) => (i ? recCtx.lineTo((x - x0) * sx, (y - y0) * sy) : recCtx.moveTo((x - x0) * sx, (y - y0) * sy)));
    recCtx.closePath();
    recCtx.fill();
    recCtx.globalCompositeOperation = 'destination-over';
    recCtx.fillStyle = '#808080';
    recCtx.fillRect(0, 0, W, H);
    recCtx.globalCompositeOperation = 'source-over';
  }
  const img = new Promise((res) => { try { recCanvas.toBlob((b) => res(b), 'image/jpeg', quality); } catch { res(null); } });
  return { img, c: [x0, y0, x1, y1] };
}

/**
 * 게임 중 카메라 프레임마다: 인식 상태를 세고(1단계), 운영자 녹화가 켜져 있으면 판 부분을 담고 이상한 순간을 잡는다(2단계).
 * 운영자 녹화가 꺼져 있으면 플레이어 녹화 (3단계: 장면 보내기에 동의한 회원만 담고, 동의하지 않은 회원은 이상한 순간 수만)
 */
function recordFrame(now, video, result, meas) {
  visionLog.frame(tracker, meas, vision);
  if (!recOn()) { recordPlayerFrame(now, video, result, meas); return; }
  if (!app.recFull) { app.recFull = true; rec.startFull(now); } // 운영자 녹화는 판 처음부터 끝까지 장면 하나로 (이상한 순간은 그 안에 표시)
  const hits = penaltyCount(), unsure = unsureCount();
  rec.push({ t: now, ...captureBoard(video, result), r: frameSummary(result, meas, tracker, { score: game.score, hits, unsure }) });
  const w = app.recWatch;
  if (w) {
    if (tracker.jumps > w.jumps) rec.trigger('jump', now);
    if (w.state !== 'lost' && tracker.state === 'lost') rec.trigger('lost', now);
    if (hits > w.hits) rec.trigger('hit', now);
    if (unsure > w.unsure) rec.trigger('unsure', now);
  }
  app.recWatch = { jumps: tracker.jumps, state: tracker.state, hits, unsure };
}

/** 플레이어 녹화 한 프레임 (vision-rec.js playerRecFrame): 동의한 회원은 판 부분을 2프레임에 1장 담고, 퍽 튐·놓침이면 장면으로 */
function recordPlayerFrame(now, video, result, meas) {
  const mode = recMode(app.account?.current(), false);
  if (!mode) return; // 게스트: 아무것도 안 함
  playerRecFrame(pRec, app.pclip, {
    t: now, on: mode === 'player', tracker,
    capture: () => captureBoard(video, result, PLAYER_REC.maxW, PLAYER_REC.quality, PLAYER_REC.mask),
    summary: () => frameSummary(result, meas, tracker, { score: game.score, hits: penaltyCount(), unsure: unsureCount() }),
  });
}

/** 새 게임: 인식 기록·녹화를 비우고, 녹화 장면 파일에 담을 인식 설정을 적어 둔다 */
function startVisionLog() {
  visionLog.reset(); rec.reset(); app.recWatch = null; app.lastQuality = null; app.recFull = false;
  rec.meta = {
    app: 'puck-trainer', mode: game.mode.id, rankKey: rankKey(game.mode.id, game.playSeconds, settings.invisible, settings.difficulty),
    src: { PW: vision.PW, PH: vision.PH },
    settings: { procWidth: vision.PW, floorMode: settings.floorMode, manualQuad: settings.manualQuad, puckModel: settings.puckModel, stickModel: settings.stickModel,
      puckTol: settings.puckTol, stickTol: settings.stickTol, controller: settings.controller, whiteV: settings.whiteV, whiteC: settings.whiteC },
  };
  // 플레이어 녹화: 새 게임마다 장면을 비운다 (보내지 않은 장면도). 장면 파일의 meta 는 운영자 장면과 같다 (별명·uid 없음)
  pRec.reset(); pRec.clear(); pRec.meta = rec.meta;
  app.pclip = newPlayerRecState(clockNow());
  app.pclipSent = new Set();
  clearClipPreview();
}

/** 게임이 끝남 (카메라 판, LOG_MIN_SEC 초 이상): 인식 품질 요약을 GA4 vision_quality 로 보내고 이 기기에 남긴다. 녹화 중인 장면은 마무리 */
function trackVisionQuality(result) {
  app.lastQuality = null;
  rec.flush();
  pRec.flush(); // 플레이어 녹화: 담는 중인 장면을 지금까지로 (결과 화면의 '개발자에게 보내기'에)
  // 녹화 장면: 마지막 장면까지 폴더에 다 쓴 뒤 이번 판에 저장한 장면 수를 한 번에 알린다
  app.clipNoteLater = true;
  Promise.resolve(clipSaver.flush()).finally(() => { app.clipNoteLater = false; noteClipsSaved(); });
  if (app.mouseMode || !(result.elapsed >= LOG_MIN_SEC) || !visionLog.frames) return;
  const sum = qualitySummary(visionLog, {
    mode: result.mode.id, seconds: result.seconds, level: result.level, elapsed: result.elapsed, fps: app.fps, procWidth: vision.PW,
    hits: penaltyCount(), unsure: unsureCount(), shadowCut: vision.shadow?.puck, floorLuma: vision.shadow?.floor,
    puckTol: settings.puckTol, stickTol: settings.stickTol, stick: !!settings.stickModel, puckModel: settings.puckModel,
    quad: settings.floorMode === 'manual' ? settings.manualQuad : null, member: !!app.account?.current(),
  });
  app.lastQuality = saveLog(sum);
  track('vision_quality', sum);
}

/**
 * 결과 화면 '인식이 이상했어요': 같은 숫자를 vision_report 로 보내고, 운영자 녹화가 켜져 있으면 마지막 10초를 장면으로.
 * 운영자 녹화가 꺼져 있으면 플레이어 녹화: 장면 보내기에 동의한 회원은 마지막 6초를 보낼 장면에 더한다 (보내기는 직접 눌러야)
 */
function reportVision() {
  const q = app.lastQuality;
  if (!q) return;
  $('#btn-result-report').disabled = true;
  markReported(q.at);
  const { at, ...sum } = q;
  track('vision_report', sum);
  const clip = recOn() ? rec.report() : null;
  const pclip = recOn() ? null : playerReport();
  // 폴더에 바로 저장하는 중이면, 저장을 마치고 '폴더에 저장했어요'를 따로 알린다
  toast(clip ? (clip.save === 'wait' ? '알려 주셔서 고마워요. 마지막 10초를 장면으로 저장해요' : '알려 주셔서 고마워요. 마지막 10초를 장면으로 남겼어요 (운영자 화면)')
    : pclip ? '알려 주셔서 고마워요. 마지막 몇 초도 보낼 장면에 넣었어요' : '알려 주셔서 고마워요. 인식을 고치는 데 쓸게요', 3500);
}

/** 플레이어 녹화의 '인식이 이상했어요': 이상한 순간으로 세고(안내 한 줄용), 동의한 회원이면 마지막 6초를 장면으로. 반환: 장면 | null */
function playerReport() {
  const mode = recMode(app.account?.current(), false);
  if (!mode) return null;
  app.pclip.problems++;
  const c = mode === 'player' ? pRec.report() : null;
  renderClipOffer();
  return c;
}

// =============== 결과 화면: 개발자에게 장면 보내기 (opt-in, clip-report.js) ===============
/** 미리 보기 사진을 비운다 (새 게임·숨길 때) */
function clearClipPreview() {
  app.pclipTok = (app.pclipTok || 0) + 1;
  app.pclipShown = null;
  if (app.pclipUrl) { URL.revokeObjectURL(app.pclipUrl); app.pclipUrl = null; }
  const img = $('#result-clip-img');
  if (img) { img.removeAttribute('src'); img.classList.add('hidden'); }
}

/** 보낼 장면의 한 프레임(처음 이상한 순간)을 미리 보기로 (보내는 것과 같은 판 부분 사진, blob 주소) */
async function showClipPreview(clip) {
  const f = previewFrame(clip), img = $('#result-clip-img');
  if (!img || (f && app.pclipShown === f)) return;
  clearClipPreview();
  if (!f) return;
  const tok = app.pclipTok;
  const blob = await f.img;
  if (tok !== app.pclipTok || !blob) return;
  app.pclipUrl = URL.createObjectURL(blob);
  app.pclipShown = f;
  img.src = app.pclipUrl;
  img.classList.remove('hidden');
}

/**
 * 결과 화면의 장면 보내기 줄 (clip-report.js clipOffer): 동의한 회원 = [개발자에게 보내기 (장면 N개)] + 미리 보기 + 한 줄 설명,
 * 동의하지 않은 회원 = 이상한 순간이 있었던 판에 안내 한 줄 (이번 방문에 한 번), 게스트 = 아무것도 없음
 */
function renderClipOffer() {
  const box = $('#result-clip'), hint = $('#result-clip-hint');
  if (!box || !hint) return; // 예전 HTML(캐시)
  const offer = clipOffer({
    user: app.account?.current(), clips: pRec.clips, sent: app.pclipSent, problems: app.pclip.problems,
    hinted: app.pclipHinted && app.pclipHintFor !== app.lastResult,
  });
  const send = offer?.kind === 'send' || offer?.kind === 'sent';
  box.classList.toggle('hidden', !send);
  hint.classList.toggle('hidden', offer?.kind !== 'hint');
  if (offer?.kind === 'hint') { app.pclipHinted = true; app.pclipHintFor = app.lastResult; }
  if (!send) { clearClipPreview(); return; }
  const btn = $('#btn-result-clip');
  btn.textContent = offer.kind === 'sent' ? '보냈어요. 고마워요' : app.pclipBusy ? '장면 보내는 중…' : `개발자에게 보내기 (장면 ${offer.n}개)`;
  btn.disabled = offer.kind === 'sent' || app.pclipBusy;
  showClipPreview(pRec.clips.find((c) => !app.pclipSent.has(c)) || pRec.clips[0]);
}

/** [개발자에게 보내기]: 아직 안 보낸 장면을 하나씩 조각으로 만들어 보낸다 (회원이 누를 때만 — 저절로 보내지 않음) */
async function sendPlayerClips() {
  const u = app.account?.current();
  const todo = pRec.clips.filter((c) => !app.pclipSent.has(c));
  if (!u?.clipOk || !todo.length || app.pclipBusy) return;
  app.pclipBusy = true;
  renderClipOffer();
  const q = clipQ(app.lastQuality);
  let done = 0;
  try {
    for (const clip of todo) {
      toast(todo.length > 1 ? `장면 보내는 중… ${done + 1}/${todo.length}` : '장면 보내는 중…', 60000);
      const pack = await packClip(clip);
      await app.account.sendClipReport({ ...pack, mode: clip.meta?.mode || game.mode.id, reason: clip.reasons.join(','), q });
      app.pclipSent.add(clip);
      done++;
    }
    toast(done > 1 ? `장면 ${done}개를 보냈어요. 고마워요! 인식을 고치는 데 쓸게요` : '장면을 보냈어요. 고마워요! 인식을 고치는 데 쓸게요', 4000);
  } catch (e) {
    toast(`장면을 보내지 못했어요: ${e?.message || e}`, 5000);
  } finally {
    app.pclipBusy = false;
    renderClipOffer();
  }
}

/** 안내 한 줄 '내 정보에서 켤 수 있어요': 결과 창을 닫고 내 정보의 장면 보내기로 */
function openClipSetting() {
  close(els.panelResult);
  meUI?.open({ focus: 'clip' });
}

/**
 * 저장한 장면을 알린다. 게임 중에 저장한 것은 게임이 끝난 뒤 한 번에 (게임 화면을 가리지 않게).
 * 저장하지 못하고 쓰기 허용을 기다리는 장면이 있으면, 다음에 화면을 누를 때 다시 묻게 하고 알린다
 */
function noteClipsSaved() {
  const n = app.clipsSaved || 0, wait = clipSaver.queue.length;
  app.clipsSaved = 0;
  if (n) toast(n === 1 ? `장면을 '${clipSaver.folder}' 폴더에 저장했어요` : `장면 ${n}개를 '${clipSaver.folder}' 폴더에 저장했어요`, 3500);
  else if (wait && clipSaver.state !== 'ready' && rec.enabled) {
    // 쓰기 허용을 기다리는 장면은 내려받기 폴더로 바로 (2026-12-20: 퍽으로만 고르는 판은 화면을 누르지 않아 허용을 묻지 못하고 쌓이기만 했다)
    const held = clipSaver.queue.filter((c) => c.save === 'wait');
    clipSaver.queue = clipSaver.queue.filter((c) => c.save !== 'wait');
    held.forEach((c) => { c.save = 'downloaded'; downloadClip(c); });
    app.saveAsked = false; armSaveAsk();
    toast(`장면 ${held.length}개를 내려받기 폴더에 저장했어요. 화면을 한 번 누르면 고른 폴더에 바로 쓰게 허용을 물어요`, 5000);
  }
}

/**
 * 기억해 둔 저장 폴더에 쓰기 허용이 필요하면, 운영자가 화면을 처음 누를 때 브라우저가 묻게 한다
 * (브라우저는 사용자가 누른 순간에만 물을 수 있다). 이 기기에서 녹화가 켜져 있으면 한 번 (허용을 기다리는 장면이 생기면 다시 한 번).
 * 운영자 계정이 다 불러와지기를 기다리지 않는다: 저장 폴더는 운영자가 이 기기에서 고른 것이라 처음 누를 때(카메라 켜기 등) 바로 묻는다 —
 * 기다리면 손대지 않고 시작하는 게임을 몇 판 하는 동안 장면이 쌓이기만 했다 (2026-11-30: 6개만 저장됨)
 */
function armSaveAsk() {
  if (app.saveAskOff || app.saveAsked || clipSaver.state !== 'ask') return;
  const onClick = (e) => {
    if (clipSaver.state !== 'ask') { off(); return; }
    if (!rec.enabled || e.target?.closest?.('#adm-save')) return; // 녹화를 안 하면 묻지 않음 · 폴더 버튼은 그 버튼이 직접 묻는다
    off();
    app.saveAsked = true;
    clipSaver.ask().then((s) => { if (s === 'ready') toast(`장면을 '${clipSaver.folder}' 폴더에 바로 저장해요`); });
  };
  const off = () => { document.removeEventListener('click', onClick, true); app.saveAskOff = null; };
  document.addEventListener('click', onClick, true);
  app.saveAskOff = off;
}

/** 장면 하나를 내려받기 폴더로 (고른 폴더에 쓸 수 없을 때) */
async function downloadClip(clip) {
  try {
    const url = URL.createObjectURL(new Blob([await clipToJson(clip)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = clipFileName(clip); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { console.warn('clip download', e); }
}

/** 장면을 바로 저장할 폴더 고르기 (예: 바탕 화면의 '퍽드리블 오류모음'). 누른 순간에만 폴더 창을 열 수 있다 */
async function pickClipFolder() {
  try {
    const before = clipSaver.dir, s = await clipSaver.pick();
    if (s === 'ready') toast(`장면이 생기면 '${clipSaver.folder}' 폴더에 바로 저장해요`, 3500);
    else if (clipSaver.dir === before) toast(clipSaver.dir ? '폴더를 그대로 둬요' : '폴더를 고르지 않았어요. 장면은 이 기기 메모리에만 담아요');
    else toast(`'${clipSaver.folder}' 폴더에 쓰기를 허용해야 저장돼요`, 3500);
  } catch (err) {
    toast(`폴더를 열지 못했어요: ${err?.message || err}`, 4000);
  }
}

/** 운영자 화면 '인식 기록 · 녹화': 녹화 켜기, 장면을 바로 저장할 폴더, 남긴 장면 내려받기, 이 기기의 최근 인식 기록 */
function setupVisionAdmin() {
  try { rec.enabled = localStorage.getItem(REC_KEY) === '1'; } catch { rec.enabled = false; }
  const refresh = () => { if (!$('#panel-admin').classList.contains('hidden')) renderVisionAdmin(); };
  rec.onClip = (clip) => { if (!clipSaver.add(clip)) downloadClip(clip); refresh(); }; // 고른 폴더가 없으면 내려받기 폴더로 바로 (2026-12-20)
  clipSaver.onChange = () => { refresh(); armSaveAsk(); };
  clipSaver.onSaved = () => { app.clipsSaved = (app.clipsSaved || 0) + 1; if (!game.running && !app.clipNoteLater) noteClipsSaved(); };
  // 녹화 파일을 쓰는 중에 창을 닫으면 빈 파일이 남는다: 그동안만 브라우저가 한 번 묻게
  window.addEventListener('beforeunload', (e) => { if (clipSaver.busy) { e.preventDefault(); e.returnValue = ''; } });
  if (canPickFolder()) clipSaver.restore();
  $('#btn-result-report').addEventListener('click', reportVision);
  $('#btn-result-card').addEventListener('click', onShareCard);
  setupCardSize();
  // 다시 오게: 매주 화·목 저녁 연습 알림 (.ics, 이메일·개인정보 없이) · 소식 받기는 그 언어 허브의 동의 폼으로
  $('#btn-result-cal').addEventListener('click', addPracticeCalendar);
  $('#result-news').addEventListener('click', (e) => { e.currentTarget.href = `${langUrl(getLang(), { search: '', hash: '' }, '')}#news`; track('news_link', { from: 'result' }); });
  // 결과 화면: 플레이어 장면 보내기 · 안내 한 줄(내 정보로). 운영자 화면: 플레이어가 보낸 장면 받기·지우기 (예전 HTML(캐시)이면 없음)
  $('#btn-result-clip')?.addEventListener('click', sendPlayerClips);
  $('#btn-result-clip-hint')?.addEventListener('click', openClipSetting);
  $('#adm-pclips')?.addEventListener('click', onPlayerClipAction);
  $('#adm-pclips-refresh')?.addEventListener('click', loadPlayerClips);
  $('#adm-rec').addEventListener('change', (e) => {
    rec.enabled = e.target.checked;
    try { localStorage.setItem(REC_KEY, rec.enabled ? '1' : '0'); } catch { /* 무시 */ }
    // 녹화를 켤 때 저장 폴더가 없으면 바로 고르게 한다 (누른 순간이라 폴더 창을 열 수 있다)
    if (rec.enabled && canPickFolder() && clipSaver.state === 'none') { pickClipFolder(); return; }
    toast(!rec.enabled ? '인식 녹화를 껐어요'
      : clipSaver.state === 'ready' ? `인식 녹화를 켰어요. 장면은 '${clipSaver.folder}' 폴더에 바로 저장해요`
        : '인식 녹화를 켰어요. 이 기기 메모리에만 담아요');
  });
  $('#adm-save-pick').addEventListener('click', pickClipFolder);
  $('#adm-save-ask').addEventListener('click', async () => {
    const s = await clipSaver.ask();
    toast(s === 'ready' ? `장면을 '${clipSaver.folder}' 폴더에 바로 저장해요` : '허용하지 않아 저장하지 못해요. 폴더를 다시 골라도 돼요', 3500);
  });
  $('#adm-save-off').addEventListener('click', async () => { await clipSaver.forget(); toast('자동 저장을 껐어요. 장면은 아래에서 내려받아 주세요'); });
  $('#adm-rec-clear').addEventListener('click', () => { rec.clear(); renderVisionAdmin(); });
  $('#adm-rec-clips').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-clip]');
    const clip = b && rec.clips.find((c) => c.id === b.dataset.clip);
    if (!clip) return;
    b.disabled = true;
    try {
      const url = URL.createObjectURL(new Blob([await clipToJson(clip)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = clipFileName(clip); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally { b.disabled = false; }
  });
}

/** 운영자 화면의 저장 폴더 줄: 지금 상태(바로 저장 · 허용 필요 · 폴더 없음 · 이 브라우저는 못 함)와 버튼 */
function renderSaveUI() {
  const s = clipSaver.state, f = clipSaver.folder, can = canPickFolder();
  const msg = !can ? '이 브라우저는 폴더에 바로 저장하지 못해요 (컴퓨터의 Chrome이나 Edge에서 돼요). 장면은 아래에서 내려받아 주세요'
    : s === 'ready' ? `장면이 생기면 '${f}' 폴더에 바로 저장해요`
      : s === 'ask' ? `'${f}' 폴더에 저장하려면 쓰기 허용이 필요해요. 허용하기를 누르세요`
        : s === 'denied' ? `'${f}' 폴더에 쓰기가 막혀 있어요. 허용하기를 누르거나 폴더를 다시 고르세요`
          : '저장 폴더를 고르면 장면이 생길 때마다 그 폴더에 바로 저장해요';
  const el = $('#adm-save-msg');
  el.textContent = msg;
  el.classList.toggle('ok', can && s === 'ready');
  el.classList.toggle('warn', can && (s === 'ask' || s === 'denied'));
  $('#adm-save-pick').classList.toggle('hidden', !can);
  $('#adm-save-pick').textContent = s === 'none' ? '저장 폴더 고르기' : '폴더 바꾸기';
  $('#adm-save-ask').classList.toggle('hidden', !(can && (s === 'ask' || s === 'denied')));
  $('#adm-save-off').classList.toggle('hidden', !can || s === 'none');
}

function renderVisionAdmin() {
  $('#adm-rec').checked = rec.enabled;
  renderSaveUI();
  const gameName = (id) => findMode(id)?.name || id || '';
  const hm = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  // 장면마다 폴더 저장 상태 (자동 저장을 켰을 때만)
  const SAVE_LABEL = { wait: '저장 대기', saved: '폴더에 저장됨', error: '저장 실패', skip: '저장 못 함' };
  const saveTag = (c) => (SAVE_LABEL[c.save] ? `, <b class="adm-save-st ${esc(c.save)}" title="${esc(c.savedAs || c.saveError || '')}">${SAVE_LABEL[c.save]}</b>` : '');
  // 최근 REC_LIST_MAX 개만 보인다. 폴더에 저장한 장면은 사진을 비워 두어(파일은 폴더에) 내려받기 단추가 없다
  const shown = rec.clips.slice(-REC_LIST_MAX).reverse(), more = rec.clips.length - shown.length;
  $('#adm-rec-clips').innerHTML = rec.clips.length ? shown.map((c) => `<div class="adm-rec-clip"><span>${esc(hm(c.at))}, ${esc(gameName(c.meta?.mode))}, ${esc(c.reasons.map((r) => REC_REASONS[r] || r).join(', '))}, ${c.nFrames ?? c.frames.length}프레임${saveTag(c)}</span>${c.released ? '' : `<button type="button" class="btn" data-clip="${esc(c.id)}">내려받기</button>`}</div>`).join('')
    + (more > 0 ? `<p class="muted">그 전 장면 ${more}개</p>` : '')
    : '<p class="muted">아직 남긴 장면이 없습니다</p>';
  const rows = loadLog();
  $('#adm-vlog').innerHTML = rows.length ? rows.map((x) => `<tr><td>${esc(hm(x.at))}</td><td>${esc(gameName(x.mode))}</td><td>${num(x.track_pct)}%</td><td>${num(x.sure_pct)}%</td><td>${num(x.bridged_pct)}%</td><td>${num(x.lost_count)}</td><td>${num(x.jump_count)}</td><td>${num(x.hits)} / ${num(x.unsure_touch)}</td><td>${x.reported ? '이상했어요' : ''}</td></tr>`).join('')
    : '<tr><td colspan="9" class="muted">아직 기록이 없습니다 (카메라로 10초 넘게 한 판부터)</td></tr>';
}

// =============== 운영자: 플레이어가 보낸 장면 (opt-in, clip-report.js) ===============
/** 목록을 연다: 30일 지난 장면을 먼저 지우고, 새것부터 50개 */
async function loadPlayerClips() {
  const box = $('#adm-pclips');
  if (!box || !isAdmin(app.account?.current()) || !app.account.listClipReports) return;
  box.innerHTML = '<p class="muted">불러오는 중…</p>';
  try {
    const purged = await app.account.purgeClipReports().catch(() => 0);
    app.pclipRows = await app.account.listClipReports();
    renderPlayerClips();
    if (purged) toast(`30일 지난 장면 ${purged}개를 지웠어요`);
  } catch (e) {
    app.pclipRows = [];
    box.innerHTML = `<p class="error">장면 목록을 불러오지 못했어요: ${esc(e?.message || e)}</p>`;
  }
}

/** 받은 장면 목록 한 줄: 보낸 때 · 별명 회원 번호 · 게임 · 이유 · 프레임 · 크기 + [폴더에 저장 | 내려받기] [지우기] */
function renderPlayerClips() {
  const box = $('#adm-pclips');
  if (!box) return;
  const rows = app.pclipRows || [];
  const hm = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const size = (n) => (num(n) >= 1e6 ? `${(num(n) / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(num(n) / 1e3))}KB`);
  const saveLabel = clipSaver.dir ? '폴더에 저장' : '내려받기';
  box.innerHTML = rows.length ? rows.map((r) => `<div class="adm-rec-clip" data-pclip="${esc(r.id)}"><span>${esc(r.at ? hm(r.at) : '-')}, <b data-ugc>${esc(r.nick)}</b>${Number.isInteger(r.memberNo) ? ` ${esc(memberNoLabel(r.memberNo))}` : ''}`
    + `, ${esc(findMode(r.mode)?.name || r.mode || '')}, ${esc(String(r.reason || '').split(',').map((x) => REC_REASONS[x] || x).join(', '))}, ${num(r.frames)}프레임, ${size(r.size)}</span>`
    + `<span class="adm-acts"><button type="button" class="btn" data-act="save">${saveLabel}</button><button type="button" class="btn btn-ghost btn-del" data-act="del">지우기</button></span></div>`).join('')
    : '<p class="muted">아직 받은 장면이 없습니다</p>';
}

/** 받은 장면 [폴더에 저장 | 내려받기]: 조각을 받아 장면 파일(JSON)로 (고른 폴더가 있으면 그 폴더에, 없으면 내려받기) · [지우기] */
async function onPlayerClipAction(e) {
  const b = e.target.closest('button[data-act]');
  const id = b?.closest('[data-pclip]')?.dataset.pclip;
  const row = id && app.pclipRows.find((r) => r.id === id);
  if (!row) return;
  if (b.dataset.act === 'del') {
    if (!confirmDelete(`${row.nick}: ${tr('플레이어가 보낸 장면을 지웁니다')}`)) return;
    b.disabled = true;
    try {
      await app.account.deleteClipReport(id);
      app.pclipRows = app.pclipRows.filter((r) => r.id !== id);
      renderPlayerClips();
      toast('장면을 지웠어요');
    } catch (err) { b.disabled = false; toast(`지우지 못했어요: ${err?.message || err}`, 4000); }
    return;
  }
  b.disabled = true;
  try {
    // 고른 폴더가 있는데 쓰기 허용이 필요하면 누른 지금 묻는다 (브라우저는 누른 순간에만 물을 수 있다)
    if (clipSaver.dir && clipSaver.state !== 'ready') await clipSaver.ask();
    const { head, text } = await app.account.readClipReport(id);
    const name = playerClipFileName(head, text);
    const saved = clipSaver.state === 'ready' ? await clipSaver.saveText(name, text) : null;
    if (saved) toast(`장면을 '${clipSaver.folder}' 폴더에 저장했어요`, 3500);
    else downloadText(name, text);
  } catch (err) {
    toast(`장면을 받지 못했어요: ${err?.message || err}`, 5000);
  } finally { b.disabled = false; }
}

/** 글을 파일로 내려받기 */
function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// =============== 운영자 화면 ===============
// 2026-12-06 정리: 가입 코드 없이 누구나 가입·계속 무료라, 코드 만들기·베타 종료일·정회원 유지·이용권·의견 추첨 화면은 뺐다.
// (account.js 의 함수와 Firestore 규칙·저장된 값은 그대로 둔다 — 예전 코드는 '예전 가입 코드' 칸에서 끄기·지우기만)

/** 운영자 데이터를 다시 쓰는 시간: 회원 목록·의견·활동 기록은 회원 수만큼 읽으므로 1분 안에는 다시 읽지 않는다 ('새로 고침'은 바로) */
const ADMIN_TTL = 60 * 1000;
/**
 * 운영자 화면과 회원 현황이 같이 쓰는 데이터 { at, members, feedback, acts }.
 * 셋을 나란히 읽고, 의견은 한 번만 읽어 회원 목록에도 넘긴다 (예전엔 의견을 두 번 읽었다). 읽는 중에 또 부르면 같은 결과를 기다린다
 */
async function adminData(force = false) {
  const a = app.account, c = app.adminData;
  if (!force && c && Date.now() - c.at < ADMIN_TTL) return c;
  if (app.adminLoading) return app.adminLoading;
  const p = (async () => {
    stats ||= await import('./stats.js');
    const fbP = a.listFeedback();
    const [members, feedback, acts] = await Promise.all([a.memberList(fbP), fbP, a.activityList()]);
    app.adminData = { at: Date.now(), members, feedback, acts };
    return app.adminData;
  })();
  app.adminLoading = p;
  try { return await p; } finally { if (app.adminLoading === p) app.adminLoading = null; }
}
/** 회원·의견이 바뀌었으면 다음에 다시 읽게 */
const dropAdminData = () => { app.adminData = null; };

function setupAdmin() {
  // 탭: 운영 · 노출 정보(검색·AI 노출 점검 기록, visibility.js) · 광고·소식(ops-ui.js) — 다른 탭은 그 탭을 열 때만 읽는다
  // 운영자만 쓰는 코드(약 76KB)는 그 탭을 처음 열 때 불러온다: 모든 아이의 기기로 내려가던 것 (2026-12-23)
  let vis = null, ops = null;
  const seo = async () => { vis ||= (await import('./visibility.js')).createVisibility($('#adm-tab-seo'), () => (isAdmin(app.account?.current()) ? app.account : null)); vis.refresh(); };
  const ads = async () => { if (ITCH) return; ops ||= (await import('./ops-ui.js')).initOps({ $, esc, toast, app, isAdmin }); ops.refresh(); }; // itch.io 판에는 운영자가 없다
  let admTab = 'ops';
  const tabBtns = [...document.querySelectorAll('#adm-tabs [data-adm-tab]')];
  const showAdmTab = (tab) => {
    admTab = tab;
    tabBtns.forEach((b) => { const on = b.dataset.admTab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
    $('#adm-tab-ops').classList.toggle('hidden', tab !== 'ops');
    $('#adm-tab-seo').classList.toggle('hidden', tab !== 'seo');
    $('#adm-tab-ads').classList.toggle('hidden', tab !== 'ads');
    if (tab === 'seo') seo();
    if (tab === 'ads') ads();
  };
  tabBtns.forEach((b) => b.addEventListener('click', () => showAdmTab(b.dataset.admTab)));
  // 창을 열 때는 늘 새로 읽는다 (지금 상태를 보려고 여는 것 — 예전에도 열 때마다 읽었다). 바로 이어서 여는 회원 현황은 이 데이터를 다시 쓴다
  const openAdmin = () => { open($('#panel-admin')); renderAdmin(true); renderVisionAdmin(); loadPlayerClips(); app.account?.purgeOldRtc?.().catch(() => 0); app.account?.purgeOldBattle?.().catch(() => 0); if (admTab === 'seo') seo(); };
  app.openAdminTab = (tab) => { showAdmTab(tab); openAdmin(); };
  setupVisionAdmin();
  $('#adm-stats-refresh').addEventListener('click', () => renderAdmin(true));
  $('#btn-admin').addEventListener('click', openAdmin);
  $('#btn-settings-admin').addEventListener('click', () => { close(els.panelSettings); openAdmin(); });
  $('#adm-init').addEventListener('click', () => adminDo(async () => {
    const r = await app.account.initMembers();
    app.adminReady = null;
    dropAdminData();
    toast(`가입 준비 완료. 기존 가입자 ${r.assigned}명에게 번호를 매겼습니다`, 4000);
    refreshAuthUI();
  }));
  $('#adm-pw-save').addEventListener('click', () => adminDo(async () => {
    const ids = ['#adm-pw-now', '#adm-pw-new', '#adm-pw-new2'];
    const msg = $('#adm-pw-msg'), btn = $('#adm-pw-save');
    const say = (text, bad) => { msg.textContent = text; msg.classList.toggle('bad', !!bad); msg.classList.remove('hidden'); };
    msg.classList.add('hidden');
    btn.disabled = true;
    try {
      if (!$('#adm-pw-now').value || !$('#adm-pw-new').value) throw new Error('지금 비밀번호와 새 비밀번호를 입력하세요');
      if ($('#adm-pw-new').value !== $('#adm-pw-new2').value) throw new Error('새 비밀번호가 서로 다릅니다');
      await app.account.changePassword($('#adm-pw-now').value, $('#adm-pw-new').value);
      ids.forEach((s) => { $(s).value = ''; });
      say('운영자 비밀번호를 바꿨습니다. 다음 로그인부터 새 비밀번호를 쓰세요');
      toast('운영자 비밀번호를 바꿨습니다. 다음 로그인부터 새 비밀번호를 쓰세요', 4000);
    } catch (e) {
      say(e.message || String(e), true); // 실패도 버튼 옆에 (창 맨 위 오류 칸은 스크롤 밖일 수 있음)
    } finally { btn.disabled = false; }
  }, { data: false }));
  // 공식 인스타 계정: '비밀번호를 잊었어요'의 DM 안내에 쓴다 (예전 '공개 가입 코드'는 이제 필요 없어 칸을 뺐다)
  $('#adm-save-config').addEventListener('click', () => adminDo(async () => {
    const raw = $('#adm-sns').value.trim(), sns = instaId(raw);
    if (raw && !sns) throw new Error('인스타 계정 아이디를 확인하세요 (영문, 숫자, 밑줄, 점)');
    app.site = await app.account.setSiteConfig({ snsAccount: sns });
    toast('공식 인스타 계정을 저장했습니다');
  }, { data: false }));
  $('#adm-feedback').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act="delete-fb"]');
    if (!b) return;
    const art = b.closest('article');
    if (confirmDelete(`${art.dataset.nick}: ${tr('이 의견을 지웁니다 (이 멤버가 의견을 보낸 기록도 사라집니다)')}`)) {
      adminDo(async () => { await app.account.deleteFeedback(art.dataset.uid); dropAdminData(); toast('의견을 지웠습니다'); });
    }
  });
  // 예전 가입 코드: 칸을 열 때만 읽는다
  $('#adm-legacy').addEventListener('toggle', () => { if ($('#adm-legacy').open) renderAdminCodes(); });
  $('#adm-codes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const code = b.closest('tr').dataset.code;
    if (b.dataset.act === 'delete') {
      if (confirmDelete(`${codeLabel(code)}: ${tr('이 코드를 지웁니다 (이미 가입한 사람은 그대로)')}`)) adminDo(async () => { await app.account.deleteCode(code); toast('코드를 지웠습니다'); }, { data: false, codes: true });
    } else adminDo(() => app.account.updateCode(code, { off: b.dataset.act === 'off' }), { data: false, codes: true });
  });
}

/** 회원 지우기 (회원 현황의 회원 기록 창): 확인 -> 지움 -> 운영자 데이터 다시 읽게. 지웠으면 true */
async function deleteMemberAsAdmin(uid, nick) {
  const note = app.account.kind === 'firebase' ? `\n${tr('로그인 계정은 Firebase 콘솔(Authentication)에서 따로 지워야 같은 별명으로 다시 가입할 수 있습니다')}` : '';
  if (!confirmDelete(`${nick}: ${tr('회원의 가입 정보와 의견을 지웁니다')}${note}`)) return false;
  await app.account.deleteMember(uid);
  dropAdminData();
  toast('회원을 지웠습니다');
  if ($('#panel-admin') && !$('#panel-admin').classList.contains('hidden')) renderAdmin();
  return true;
}

/** 지우기 전 확인 (되돌릴 수 없음) */
function confirmDelete(what) { return window.confirm(`${what}\n\n${tr('지우면 되돌릴 수 없습니다. 지울까요?')}`); }

/**
 * 운영자 작업 실행 -> 오류는 화면 위에. 끝나면 바뀐 것만 다시 그린다
 * (data: 회원·의견·통계를 다시 읽음, codes: 예전 가입 코드 목록만) — 비밀번호를 바꿨다고 회원 목록을 다시 읽지 않게
 */
async function adminDo(fn, { data = true, codes = false } = {}) {
  const err = $('#adm-error');
  err.classList.add('hidden');
  try { await fn(); } catch (e) { err.textContent = e.message || String(e); err.classList.remove('hidden'); }
  if (codes) await renderAdminCodes();
  if (data) await renderAdmin(true);
}

const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const inviteLink = (code) => `${location.origin}${location.pathname}?c=${codeLabel(code)}`;

function copyText(text, msg = '링크를 복사했습니다') {
  const done = () => toast(msg);
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => toast(text, 6000));
  else toast(text, 6000);
}

const STATUS_LABEL = { ok: '사용 가능', off: '꺼짐', expired: '마감', full: '다 씀', missing: '-' };
/** 어떻게 가입했나 (stats.js joinVia): 자유 가입(코드 없이, 2026-12-05 부터 기본) · 친구 초대 · 예전 오픈베타 링크·1회용 코드 · 코드가 생기기 전 예전 가입 */
const VIA_LABEL = { open: '자유 가입', invite: '친구 초대', beta: '오픈베타 링크', one: '1회용 코드', old: '예전 가입' };
let stats = null; // stats.js: 운영자 창을 열 때 불러온다
const joinLabel = (u) => VIA_LABEL[stats.joinVia(u)];

/** 운영자: 개발자에게 온 의견 (새것부터, 지우기) */
function renderAdminFeedback(fbs) {
  $('#adm-fb-count').textContent = fbs.length ? `${fbs.length}개` : '';
  $('#adm-feedback').innerHTML = fbs.length ? fbs.map((f) => `<article class="fb-item" data-uid="${esc(f.uid)}" data-nick="${esc(f.nick)}">
    <header><b data-ugc>${esc(f.nick)}</b> <span>${memberNoLabel(f.memberNo)}</span> <time>${f.updatedAt ? ymd(f.updatedAt) : ''}</time><button type="button" class="btn btn-ghost btn-del" data-act="delete-fb">삭제</button></header>
    ${f.good ? `<p><em>좋았던 점</em><span data-ugc>${esc(f.good)}</span></p>` : ''}${f.fix ? `<p><em>고쳤으면 하는 점</em><span data-ugc>${esc(f.fix)}</span></p>` : ''}</article>`).join('')
    : '<p class="muted">아직 온 의견이 없습니다</p>';
}

/** 운영자: 예전 가입 코드 (칸을 열었을 때만 읽음) — 끄기·켜기·지우기만 */
async function renderAdminCodes() {
  const body = $('#adm-codes');
  if (!isAdmin(app.account?.current())) return;
  body.innerHTML = `<tr><td colspan="7" class="muted">${esc(tr('불러오는 중…'))}</td></tr>`;
  try {
    const rows = await app.account.listCodes();
    body.innerHTML = rows.length ? rows.map((c) => {
      const st = codeStatus(c);
      return `<tr data-code="${esc(c.code)}" class="${st === 'ok' ? '' : 'dim'}"><td><b>${esc(codeLabel(c.code))}</b></td><td>${c.type === 'beta' ? '오픈베타' : '1회용'}</td>
        <td>${c.uses || 0}/${c.maxUses ? c.maxUses : '∞'}</td><td>${c.expiresAt ? ymd(c.expiresAt) : '-'}</td><td data-ugc>${esc(c.note || '')}</td><td>${STATUS_LABEL[st]}</td>
        <td class="adm-acts"><button type="button" class="btn btn-ghost" data-act="${c.off ? 'on' : 'off'}">${c.off ? '켜기' : '끄기'}</button><button type="button" class="btn btn-ghost btn-del" data-act="delete">삭제</button></td></tr>`;
    }).join('') : `<tr><td colspan="7" class="muted">${esc(tr('예전 코드가 없습니다'))}</td></tr>`;
  } catch (e) {
    body.innerHTML = `<tr><td colspan="7" class="error">${esc(tr('코드를 불러오지 못했습니다'))}: ${esc(e.message || String(e))}</td></tr>`;
  }
}

/**
 * 운영자 통계 (회원 기준): 전체·새 가입(가입 경로별), 출석한 회원, 회원 판 수·훈련 시간, 최근 14일 그래프, 게임별·연령대·국가.
 * d: adminData() 결과 (다시 읽지 않음)
 */
function renderAdminStats(d) {
  const s = stats.memberStats(d.members, d.acts);
  const hm = (sec) => { const m = Math.round(sec / 60), h = Math.floor(m / 60), mm = m % 60; return h ? `${h}시간 ${mm}분` : `${mm}분`; };
  const tile = (v, label, sub) => '<div class="me-stat"><b>' + v + '</b><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  const older = s.members.total - s.members.open - s.members.invite; // 예전 오픈베타 링크·1회용 코드·코드 이전 가입 (joinVia 다섯 갈래 중 나머지)
  const routes = [`자유 가입 ${s.members.open}`, `친구 초대 ${s.members.invite}`];
  if (older) routes.push(`예전 코드 ${older}`);
  $('#adm-stats').innerHTML = [
    tile(s.members.total, '전체 회원', routes.join(', ')),
    tile(s.members.d7, '최근 7일 가입', `오늘 ${s.members.today}, 30일 ${s.members.d30}`),
    tile(s.attended.today, '오늘 출석한 회원', `7일 ${s.attended.d7}, 30일 ${s.attended.d30}`),
    tile(s.games.today, '오늘 회원 판 수', `7일 ${s.games.d7}, 누적 ${s.games.total}`),
    tile(hm(s.games.sec), '회원 누적 훈련 시간', ''),
  ].join('');
  $('#adm-chart').innerHTML = statsChart(s.daily);
  const chips = (rows, label) => rows.map(([k, n]) => '<span class="adm-chip"><span>' + esc(label(k)) + '</span> <b>' + n + '</b></span>').join(' ');
  const modeName = (id) => findMode(id)?.name || id;
  $('#adm-stats-more').innerHTML = [
    ['게임별 판 수', s.modes.length ? chips(s.modes, modeName) : '<span class="muted">아직 판이 없습니다</span>'],
    ['연령대', chips(s.ages, (g) => g)],
    ['국가', chips(s.countries, countryLabel)],
  ].map(([h, body]) => '<p class="adm-line"><b class="adm-line-h">' + h + '</b> ' + body + '</p>').join('');
}

/** 최근 14일 막대 그래프 (SVG): 막대 = 회원 판 수, 파란 점 = 그날 가입 (숫자) */
function statsChart(daily) {
  const W = 300, H = 104, top = 14, base = 74, step = W / daily.length, bw = Math.min(14, step * 0.62);
  const max = Math.max(1, ...daily.map((d) => d.games));
  const bars = daily.map((d, i) => {
    const x = i * step + (step - bw) / 2, h = d.games ? Math.max(2, ((base - top) * d.games) / max) : 0, cx = i * step + step / 2;
    const label = i % 2 === daily.length % 2 ? '' : '<text class="ax" x="' + cx + '" y="' + (H - 3) + '">' + Number(d.day.slice(5, 7)) + '/' + Number(d.day.slice(8)) + '</text>';
    const val = d.games ? '<text class="v" x="' + cx + '" y="' + (base - h - 3) + '">' + d.games + '</text>' : '';
    const join = d.joins ? '<circle cx="' + cx + '" cy="' + (base + 9) + '" r="4.5"/><text class="j" x="' + cx + '" y="' + (base + 11.4) + '">' + d.joins + '</text>' : '';
    return '<rect x="' + x.toFixed(1) + '" y="' + (base - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2"/>' + val + join + label;
  }).join('');
  const cap = tr('최근 14일: 막대 = 회원 판 수, 파란 점 = 가입');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(cap) + '"><line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '"/>' + bars + '</svg>'
    + '<p class="adm-legend muted">' + esc(cap) + '</p>';
}

/**
 * 운영자 화면 '운영' 탭 그리기. 처음 연 때와 1분이 지난 뒤에만 다시 읽는다 (force: '새로 고침'·회원/의견이 바뀐 뒤).
 * 가입 준비 여부·운영자 설정은 한 번만 읽는다. 예전 가입 코드는 그 칸이 열려 있을 때만
 */
async function renderAdmin(force = false) {
  if (!isAdmin(app.account?.current())) { close($('#panel-admin')); return; }
  const a = app.account;
  if (force || !app.adminData) $('#adm-updated').textContent = tr('불러오는 중…');
  try {
    const [ready, cfg, d] = await Promise.all([
      app.adminReady ?? a.membersInfo().then((m) => m.ready),
      app.adminConfigLoaded ? null : a.getSiteConfig(),
      adminData(force),
    ]);
    if (ready) app.adminReady = true;
    $('#adm-members').textContent = ready ? '가입을 받고 있어요. 코드 없이 누구나 가입하고 계속 무료' : '아직 가입을 받을 수 없습니다. 아래 버튼을 한 번 눌러 기존 가입자에게 번호를 매기고 가입을 여세요.';
    $('#adm-init').classList.toggle('hidden', !!ready);
    if (cfg) { $('#adm-sns').value = cfg.snsAccount || ''; app.adminConfigLoaded = true; }
    renderAdminStats(d);
    renderAdminFeedback(d.feedback);
    const t = new Date(d.at);
    $('#adm-updated').textContent = `${tr('불러온 때')} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    if ($('#adm-legacy').open) renderAdminCodes();
  } catch (e) {
    $('#adm-updated').textContent = '';
    $('#adm-error').textContent = `운영자 정보를 불러오지 못했습니다: ${e.message || e}`;
    $('#adm-error').classList.remove('hidden');
  }
}

function bindUI() {
  els.btnCamera.addEventListener('click', () => { app.pendingPractice = null; startCamera(hasSavedSetup()); });
  $('#btn-camera-redo')?.addEventListener('click', () => { app.pendingPractice = null; startCamera(false); });
  bindSplashBack();
  $('#quick-redo').addEventListener('click', () => { app.quick = null; beginAreaSetup(); });
  $('#quick-go').addEventListener('click', () => endQuickCheck(false));
  paintSplashStart();
  // 2026-12-19: 게임에 집중하게 체험 시작과 시작 단추에서 전체 화면으로 (주소창, 탭, 즐겨찾기 줄이 사라진다. Esc 나 전체 화면 단추로 나옴)
  $('#btn-mouse').addEventListener('click', () => { enterFullscreen(); startMouse(); });
  $('#btn-remote').addEventListener('click', openRemote);
  $('#btn-contact')?.addEventListener('click', openContact); // 첫 화면 '문의: 개발자에게 연락하기'
  $('[data-close="panel-remote"]').addEventListener('click', cancelRemote);
  els.btnStart.addEventListener('click', () => { if (!game.running) enterFullscreen(); toggleRun(); });
  $('#btn-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => $('#btn-fullscreen')?.classList.toggle('active', !!document.fullscreenElement));
  els.btnMode.addEventListener('click', () => { renderModeList(); open(els.panelMode); });
  setupPause();
  els.btnSettings.addEventListener('click', () => { refreshAuthUI(); refreshVisualLocks(); open(els.panelSettings); requestAnimationFrame(() => drawTransparencyPreview(app.lastVision)); }); // 계정 줄·운영자 버튼은 열 때 새로. 카메라 전에도 미리보기
  // 더 보기: 아래 단추 줄의 나머지(바닥 맞추기, 등록, 랭킹, 내 정보, 설정). 하나를 고르면 닫히고, 바깥을 누르거나 Esc 로도 닫힌다
  const btnMore = $('#btn-more');
  btnMore.addEventListener('click', () => setMoreOpen(btnMore.getAttribute('aria-expanded') !== 'true'));
  $('#more-menu').addEventListener('click', (e) => { if (e.target.closest('button')) setMoreOpen(false); });
  $('#btn-more-settings').addEventListener('click', () => els.btnSettings.click());
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.more-wrap')) setMoreOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && btnMore.getAttribute('aria-expanded') === 'true') { setMoreOpen(false); btnMore.focus(); } });
  els.btnCalib.addEventListener('click', () => { refreshCalibUI(); open(els.panelCalib); });
  els.btnFloorLock.addEventListener('click', toggleAreaEdit);
  $('#btn-to-camera').addEventListener('click', trialToCamera);
  $('#area-done').addEventListener('click', areaDone);
  $('#area-remote').addEventListener('click', openRemote);
  $('#area-nocam').addEventListener('click', noFloor);
  $('#area-reset').addEventListener('click', () => { settings.manualQuad = defaultQuad(); positionHandles(); persist(); });
  // 시작 준비 2/3·3/3 막대의 버튼
  $('#setup-back').addEventListener('click', () => beginAreaSetup());
  // 퍽 등록하기, 스틱 등록하기: 누르기 전에는 원만 보이고 세지 않는다. 누르면 원 안의 물체를 3초 센다 (하나씩 천천히)
  $('#setup-go').addEventListener('click', () => startSetupCount());
  $('#setup-repuck').addEventListener('click', () => beginPuckSetup());
  // 퍽이나 스틱 날을 원에 두어도 안 잡힐 때: 화면에서 그 물체를 눌러 지정 (원 자동 지정은 잠시 멈췄다가, 지정을 못 하면 다시)
  $('#setup-touch').addEventListener('click', () => { quietCalibReset(); $('#setup-help').textContent = ''; beginCalibration(app.setup === 'stick' ? 'stick' : 'puck'); });
  // 스틱의 '나중에 하기': Esc 와 같다 (스틱 없이 준비를 마친다. 무엇이 달라지는지는 토스트로 알린다)
  $('#setup-later').addEventListener('click', () => cancelAutoCalibration());
  $('#setup-nopuck').addEventListener('click', noPuck);
  // 저절로 이어서 등록 <-> 하나씩 단추로 (2026-12-23). 고른 방식은 이 기기에 남는다
  $('#setup-mode').addEventListener('click', () => { settings.setupByButton = !settings.setupByButton; persist(); if (app.setup === 'stick') beginStickSetup(); else beginPuckSetup(); });
  $('#setup-ways').addEventListener('click', () => openWays(!$('#setup-bar').classList.contains('ways')));
  $('#test-repuck').addEventListener('click', () => beginPuckSetup());
  $('#test-restick').addEventListener('click', () => beginStickSetup());
  $('#test-area').addEventListener('click', () => beginAreaSetup());
  // 자동 맞추기: 지금 영상으로 허용 오차를 다시 (설정 창의 '지금 영상으로 자동 맞추기'와 같다). 바뀐 값으로 색 구분을 처음부터 다시 본다
  $('#test-tune').addEventListener('click', () => { tuneNow(); if (app.test) { app.test.live.reset(); app.test.sep = null; app.test.ready = false; paintTest(); } });
  $('#test-go').addEventListener('click', () => goFromTest());
  $('#test-more').addEventListener('click', (e) => { const on = $('#test-bar').classList.toggle('redo-open'); e.currentTarget.setAttribute('aria-expanded', String(on)); });
  $('#test-skip').addEventListener('click', () => {
    // 움직여 보기를 건너뛰어도, 영역 모양만으로 카메라가 너무 낮아 보이면 알려 준다
    const pc = checkPlacement();
    finishSetup();
    if (pc?.verdict === 'raise') toast('카메라가 낮아 보여요. 먼 쪽에서 퍽을 놓칠 수 있으니 더 높이(1~1.5m) 두세요', 6000);
  });
  els.btnFlip.addEventListener('click', flipCamera);
  $$('#time-seg button').forEach((b) => b.addEventListener('click', () => {
    if (game.running) game.stop('manual');
    settings.playMinutes = Number(b.dataset.min); persist();
    game.playSeconds = settings.playMinutes * 60; game.resetState();
    renderModeList(); updateHud(); syncScoreChallenge();
  }));
  // 난이도 (와이드·퀵 핸즈 빼고): 모드 창에서 시간과 함께 고른다. 랭킹은 난이도별로 따로.
  // 아케이드·퍽 피하기는 퍽 수·속도, 8자·반응 타겟·자유 연습은 목표 크기(쉬움 2배 · 보통 1.5배 · 어려움 1배)
  $$('#level-seg button').forEach((b) => b.addEventListener('click', () => {
    if (game.running) game.stop('manual');
    settings.difficulty = b.dataset.level; game.difficulty = settings.difficulty; persist();
    renderModeList(); updateHud(); syncScoreChallenge();
    if (game.mode.id === 'free' && app.challenge && settings.difficulty !== 'normal') toast('코스 기록은 보통 난이도로 완주한 기록만 남아요', 3500);
  }));
  $('#btn-mode-community').hidden = !!ITCH; // itch.io 판에는 커뮤니티가 없다
  $('#btn-mode-community').addEventListener('click', () => community?.open()); // 고르기 창은 밑에 그대로 둔다 (2026-12-26: 먼저 닫아서, 돌아오기가 늦으면 아케이드 판이 보였다)
  $('#btn-mode-settings').addEventListener('click', () => els.btnSettings.click());
  els.invisibleToggle.addEventListener('change', () => {
    if (game.running) game.stop('manual');
    settings.invisible = els.invisibleToggle.checked; persist();
    game.invisible = settings.invisible; applyWash();
    renderModeList(); updateHud(); syncScoreChallenge();
    toast(settings.invisible ? '투명 모드: 플레이 중 내 퍽이 보이지 않습니다. 손의 감각으로만 피하세요' : '투명 모드 끔');
  });
  $('#set-autoStart').addEventListener('change', (e) => { settings.autoStart = e.target.checked; app.idleHold = 0; persist(); });
  $('#set-reverseDepth').addEventListener('change', (e) => { settings.reverseDepth = e.target.checked; applyDepthDirection(); persist(); });
  $$('.btn-close').forEach((b) => b.addEventListener('click', () => { close($('#' + b.dataset.close)); soonPicker(); }));

  // 고르기 창 아래 한 줄: 지금 시간과 난이도. 누르면 펼친다 (2026-12-23)
  $('#btn-opt').addEventListener('click', () => setOptOpen(!optOpen()));
  $('#opt-done').addEventListener('click', () => { setOptOpen(false); $('#btn-opt').focus({ preventScroll: true }); });
  els.panelMode.addEventListener('pointerdown', (e) => { if (optOpen() && !e.target.closest('.opt-foot')) setOptOpen(false); }); // 바깥을 누르면 접는다
  // 모드/대결
  els.versusToggle.addEventListener('change', () => {
    els.versusNames.classList.toggle('hidden', !els.versusToggle.checked);
    paintOptNow();
  });
  els.p1.addEventListener('change', () => { settings.p1 = els.p1.value.trim() || '플레이어 1'; saveSettings(settings); });
  els.p2.addEventListener('change', () => { settings.p2 = els.p2.value.trim() || '플레이어 2'; saveSettings(settings); });

  // 설정
  $('#set-mirror').addEventListener('change', (e) => { settings.mirror = e.target.checked; applyMirror(); persist(); });
  $('#set-sound').addEventListener('change', (e) => { settings.sound = e.target.checked; sfx.enabled = settings.sound; persist(); });
  // 인식 세부 조정을 펼치면 미리보기를 바로 그린다 (그 뒤로는 설정 창이 열려 있는 동안 매 영상마다)
  $('.settings-adv').addEventListener('toggle', () => drawMaskPreview(app.lastVision));
  for (const key of SLIDER_KEYS) {
    const input = $('#set-' + key), out = $('#out-' + key);
    input.addEventListener('input', () => { settings[key] = Number(input.value); out.value = input.value; persist(); game.arcade.floorWidthM = settings.floorWidthM; applyWash(); refreshVisualLocks(); drawTransparencyPreview(app.lastVision); if (key === 'puckTol' || key === 'stickTol') paintTuneStatus(); });
    if (key === 'bgTransparency' || key === 'puckTransparency') {
      // 끄는 동안만 설정 창 대신 실제 화면 (손을 떼면 다시 설정 창)
      const label = input.closest('label'), on = () => setTpPeek(true, label), off = () => setTpPeek(false);
      input.addEventListener('pointerdown', on);
      input.addEventListener('touchstart', on, { passive: true });
      for (const ev of ['pointerup', 'touchend', 'touchcancel', 'change']) input.addEventListener(ev, off);
      for (const ev of ['pointerup', 'touchend']) window.addEventListener(ev, off); // 슬라이더 밖에서 손을 떼도
    }
  }
  // 아래 단추 줄의 퍽 투명도 (설정 창 슬라이더와 같은 값)
  $('#quick-puckTransparency')?.addEventListener('input', (e) => {
    settings.puckTransparency = Number(e.target.value); persist(); applyWash(); refreshVisualLocks(); paintQuickTp();
  });
  paintQuickTp();
  $('#set-procWidth').addEventListener('change', (e) => { applyProcWidth(Number(e.target.value)); persist(); }); // 등록한 퍽과 스틱 크기도 함께 바꾼다
  $('#set-camRate').addEventListener('change', (e) => { settings.camRate = e.target.value; applyCamRate(); persist(); });
  $('#btn-tune-now').addEventListener('click', tuneNow);
  // 인식 점검 카드: 설정 창에서 다시 보기 · [이대로 시작] · [바꾸고 다시 점검] (조명·퍽·테이프를 바꾼 뒤 2/3 퍽 등록부터)
  $('#btn-sepcheck').addEventListener('click', () => {
    if (app.sepCheck) showSepCheck(app.sepCheck, { verdict: app.sepCheck.verdict });
    else toast('시작 준비(4/4 움직여 보기)를 마치면 볼 수 있어요', 3500);
  });
  $('#sc-go').addEventListener('click', () => {
    close($('#panel-sepcheck'));
    if (app.sepAfter) { app.sepAfter = false; openModeAfterStart(); } else els.btnSettings.click();
  });
  $('#sc-redo').addEventListener('click', () => {
    app.sepAfter = false;
    closeAllPanels();
    if (app.started && !app.mouseMode) beginPuckSetup();
  });
  $('#set-controller').addEventListener('change', (e) => {
    settings.controller = e.target.value; persist(); resetTracking();
    if (settings.controller === 'stick' && !settings.stickModel) toast('퍽과 스틱 등록에서 스틱을 먼저 등록하세요', 4000);
  });
  els.selCamera.addEventListener('change', async () => {
    if (app.remoteMode) { toast('휴대폰 카메라를 쓰는 중입니다'); return; }
    settings.cameraId = els.selCamera.value; persist();
    try { await startStream(); } catch (err) { toast(describeCameraError(err)); }
  });
  $('#btn-reset-settings').addEventListener('click', () => {
    if (!confirm(tr('설정을 처음 값으로 되돌릴까요? (맞춰 둔 게임 판과 등록한 퍽도 처음으로)'))) return;
    const keep = { cameraId: settings.cameraId, p1: settings.p1, p2: settings.p2 };
    Object.assign(settings, structuredClone(DEFAULT_SETTINGS), keep);
    vision.setProcWidth(settings.procWidth); layout(); sfx.enabled = settings.sound; restorePlayTime(); applyCamRate();
    game.figure8Dir = settings.figure8Dir; game.difficulty = settings.difficulty; renderModeList();
    persist(); applySettingsToUI(); applyMirror(); applyFloorMode(); refreshCalibUI(); toast('설정을 초기화했습니다');
  });
  $('#btn-reset-scores').addEventListener('click', () => {
    if (!confirm(tr('이 기기에 저장된 최고 기록을 모두 지울까요? (온라인 랭킹 기록은 그대로)'))) return;
    clearScores(); renderModeList(); toast('기록을 초기화했습니다');
  });

  // 보정
  $$('[data-calib]').forEach((b) => b.addEventListener('click', () => beginCalibration(b.dataset.calib)));
  $$('[data-autocalib]').forEach((b) => b.addEventListener('click', () => beginAutoCalibration(b.dataset.autocalib)));
  $('#btn-replace-puck').addEventListener('click', () => { beginAutoCalibration('puck'); toast('새 물체를 원 안에 3초'); });
  $('#setup-skip').addEventListener('click', () => cancelAutoCalibration());
  $$('[data-calib-reset]').forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.calibReset;
    if (t === 'puck') settings.puckModel = structuredClone(DEFAULT_SETTINGS.puckModel);
    else settings.stickModel = null;
    persist(); refreshCalibUI(); toast(t === 'puck' ? '퍽: 기본(검정)으로 되돌림' : '스틱 추적 해제');
  }));
  els.view.addEventListener('pointerdown', onViewTap);

  // 결과
  els.btnAgain.addEventListener('click', () => { close(els.panelResult); if (app.courseAgain) { const d = app.courseAgain; app.courseAgain = null; startCourse(d, true); return; } if (els.btnAgain.dataset.rematch !== '1') app.versus = null; startRun(); });
  els.btnNext.addEventListener('click', () => {
    close(els.panelResult);
    if (app.courseNext) { const n = app.courseNext; app.courseNext = null; app.courseAgain = null; if (n === 'practice') practiceNext(); else startCourse(findCourse(n), true); return; }
    startRun();
  });
  $('#btn-course-again').addEventListener('click', () => { close(els.panelResult); const d = app.courseAgain; app.courseAgain = null; app.courseNext = null; if (d) startCourse(d, true, false, !!app.practice); });
  initPractice();
  $('#btn-result-mode').addEventListener('click', () => { close(els.panelResult); renderModeList(); open(els.panelMode); });

  // 바닥 수동 핸들
  bindFloorHandles();

  window.addEventListener('resize', () => { if (app.mouseMode) applyMouseSource(); layout(); });
  if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', () => setTimeout(layout, 200));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (game.running) game.stop('manual'); app.wasHidden = true; }
    else if (app.wasHidden) { app.wasHidden = false; app.lastLoop = 0; if (!app.started || app.mouseMode) return; requestWakeLock(); toast('화면이 가려져 있는 동안 추적이 멈췄습니다. 앱을 항상 전면에 두세요.'); }
  });
  // 키보드(외장 키보드/TV·PC에서 사용): Space·Enter 시작/중지, R 초기화, F 전체화면, M 모드, D 디버그
  // Esc: 맨 위에 뜬 창을 그 창의 닫기 단추로 닫는다 (2026-12-22 사이트 시험: 랭킹, QR 창 등이 Esc 로 안 닫혔다).
  // 닫기 단추를 누르는 것과 같아서 창마다 하는 정리(QR 연결 취소 등)도 그대로 된다. 일시 정지와 등록 창은 자기 단추로만
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat) return; // 길게 눌러도 한 번만 (겹친 창이 줄줄이 닫히지 않게)
    const top = $$('.modal:not(.hidden)').filter((p) => p.getClientRects().length && !['panel-pause', 'panel-calib', 'panel-sepcheck'].includes(p.id)).pop();
    const btn = top && (top.querySelector(`[data-close="${top.id}"]`) || top.querySelector('[data-close]'));
    if (btn) { e.preventDefault(); e.stopImmediatePropagation(); btn.click(); }
  });
  document.addEventListener('keydown', (e) => {
    if (!app.started || e.target.matches('input, select, textarea')) return;
    if ((e.key === ' ' || e.key === 'Enter') && (app.setup || !els.panelBreak.classList.contains('hidden') || !els.panelFinish.classList.contains('hidden') || e.target.closest?.('button, a, summary, [role=button]'))) return; // 고른 단추를 누르는 것 (2026-12-23: 어느 단추에서 눌러도 창이 닫히고 게임이 시작됐다)
    if (optionPanelOpen()) return; // 옵션 창이 떠 있는 동안은 게임 단축키를 받지 않음
    switch (e.key) {
      case ' ': case 'Enter': e.preventDefault(); closeAllPanels(); toggleRun(); break;
      case 'r': case 'R': if (game.running) game.stop('manual'); game.resetState(); closeAllPanels(); updateHud(); toast('초기화'); break;
      case 'f': case 'F': toggleFullscreen(); break;
      case 'm': case 'M': renderModeList(); open(els.panelMode); break;
      case 'a': case 'A': if (app.setup && app.setup !== 'area') beginAreaSetup(); else toggleAreaEdit(); break;
      case 'd': case 'D': settings.debug = !settings.debug; els.debug.classList.toggle('hidden', !settings.debug); persist(); break; // 개발용 (게임 중에는 숨김)
      case 'Escape': if (app.dailyPop) { closeDailyPop(); break; } if (optOpen()) { setOptOpen(false); break; } if (!els.panelMode.classList.contains('hidden')) break; closeAllPanels(); if (app.calibTarget) endPick(); else if (app.calib.manual) cancelAutoCalibration('자동 지정 취소'); else if (app.setup === 'test') { if (app.test?.done) goFromTest(); else finishSetup(); } break;
    }
  });
}

/**
 * 8자 방향 'L-up' 등 <-> 화면에서 고르는 (먼저 갈 콘, 시계·반시계).
 * 첫 콘을 도는 방향 기준: 왼쪽 콘을 위로 돌면 반시계, 아래로 돌면 시계 / 오른쪽 콘은 위로 돌면 시계.
 */

// 이 창들이 떠 있으면 뒤의 모든 것(게임 시계·퍽 추적·핸즈프리 시작)이 멈춘다
const OPTION_PANELS = ['panel-pause', 'panel-settings', 'panel-admin', 'panel-calib', 'panel-rank', 'panel-login', 'panel-community', 'panel-me', 'panel-sepcheck', 'panel-card', 'panel-jersey', 'panel-room', 'panel-wins', 'panel-brag']; // 내 방, 선수 카드, 유니폼을 보는 동안 뒤의 고르기 창에서 퍽이 게임을 고르지 않게 (2026-12-24)
function optionPanelOpen() { return OPTION_PANELS.some((id) => !document.getElementById(id).classList.contains('hidden')); }

function closeAllPanels() { $$('.modal').forEach(close); }
/**
 * 창을 닫으면 게임 고르기로 (2026-12-22 운영자: 고르기 창이 메인이다. '이번 주'를 닫았더니 아케이드 판이 나왔다).
 * 게임 중, 시작 준비와 등록 중, 코스와 오늘의 연습을 이어 하는 중에는 하던 화면 그대로. 다른 창이 떠 있어도 그대로
 */
function backToPicker() {
  if (window.__puckNoBack || !app.started || game.running || app.setup || app.areaEditing || app.calibTarget || app.calib.manual || app.course || app.practice || app.versus) return;
  if ($$('.modal').some((p) => !p.classList.contains('hidden'))) return;
  renderModeList(); open(els.panelMode);
}
/**
 * 이번 누름의 다른 처리(다른 창 열기)가 끝난 뒤 고르기로. 0초 뒤(setTimeout)만 믿으면 화면을 그리느라 바쁜 아이폰에서 밀려
 * 뒤의 아케이드 판이 보였다. 그래서 다음 그림을 그리기 전(loop)에도 한다. 먼저 온 쪽이 한 번만 (2026-12-26 운영자)
 */
function soonPicker() { app.toPicker = true; setTimeout(flushPicker, 0); }
function flushPicker() { if (app.toPicker) { app.toPicker = false; backToPicker(); } }

/** 전체 화면으로 (이미 전체 화면이거나 설치한 앱이면 그대로). 누른 순간에만 되므로 단추 눌림에서 부른다 */
function enterFullscreen() {
  const d = document.documentElement;
  if (document.fullscreenElement || !d.requestFullscreen || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
function toggleFullscreen() {
  const doc = document;
  if (!doc.fullscreenElement && doc.documentElement.requestFullscreen) doc.documentElement.requestFullscreen().catch(() => {});
  else if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
}

// =============== 카메라 없이 체험 (마우스·터치, 누구나) ===============
// 처음 온 사람이 카메라·퍽 없이 먼저 해 보게: 마우스 포인터나 손가락이 곧 퍽 (src/mouse-input.js).
// 기록·랭킹·출석에는 안 들어가고, 결과 화면에서 카메라로 해 보라고 권한다. 운영자 테스트도 같은 모드를 쓴다.
// 첫 화면 보조 버튼: 체험과 휴대폰 카메라(QR 연결)는 모두에게 보인다(QR 은 누르면 로그인 확인)
function refreshMouseButton() {
  const onSplash = !els.btnCamera.classList.contains('hidden') && !app.started;
  $('#trial-start').classList.toggle('hidden', !onSplash); // 첫 화면 글자 링크로 늘 (2026-12-21)
  $('#trial-start .trial-start-note').classList.toggle('hidden', !(ITCH || app.cameraFailed)); // 설명 한 줄은 카메라를 켜지 못했을 때와 itch.io 판만
  $('#remote-start').classList.toggle('hidden', !onSplash);
}

/** 체험 화면 비율: 세로로 든 휴대폰이면 세로(9:16), 아니면 가로(16:9). 카메라 영상처럼 화면을 채우고, 돌리면 따라 바뀐다 */
function applyMouseSource() {
  const portrait = innerHeight > innerWidth;
  const w = portrait ? MOUSE_SRC.height : MOUSE_SRC.width, h = portrait ? MOUSE_SRC.width : MOUSE_SRC.height;
  if (vision.srcW === w && vision.srcH === h) return;
  vision.setSourceSize(w, h);
  els.view.style.aspectRatio = `${w} / ${h}`;
}

function startMouse() {
  const live = app.started; // 카메라로 준비하다 왔다 (noPuck): 화면 고리는 이미 돌고 있다
  sfx.unlock();
  sfx.enabled = settings.sound;
  app.mouseMode = true;
  mouse.enabled = true;
  vision.mirror = false;
  els.view.classList.remove('mirror');
  els.view.classList.add('mouse-mode');
  for (const b of [els.btnFloorLock, els.btnCalib]) b.classList.add('hidden'); // 카메라가 있어야 쓰는 단추 대신 돌아가는 길 (2026-12-26: '퍽과 스틱 등록'이 막다른 창이었다)
  $('#btn-to-camera').classList.remove('hidden');
  applyMouseSource();
  layout();
  els.splash.classList.add('hidden');
  $('#splash-diag').classList.add('hidden');
  app.started = true;
  app.startedAt = clockNow();
  app.lastFrameAt = clockNow();
  if (!live) requestAnimationFrame(loop);
  openModeAfterStart();
  if (!isAdmin(app.account?.current())) track('trial_start', { input: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse' });
  // 체험이라는 것은 고르기 창 제목 옆 '체험 중' 꼬리표로 (paintPickHint). 알림으로 띄우면 넘기기 단추를 덮었다 (2026-12-26 운영자). 기록이 남지 않는다는 말은 결과 창에 있다
}

/**
 * 카메라 준비를 그만두고 손가락이나 마우스 체험의 게임 고르기로. 카메라(이어 둔 휴대폰 카메라도)를 끈다.
 * 맞춰 둔 바닥은 남아 있어 다음에 카메라를 켜면 그대로 쓴다
 *  - 퍽 등록의 '지금 퍽이 없어요' (2026-12-26): 바닥까지 맞춘 9명 중 2명만 퍽을 등록했다. '나중에 하기'로 나가도 고른 게임이 다시 퍽을 찾아 막혔다
 *  - 바닥 맞추기의 '카메라 없이 체험하기' (2026-12-27): 카메라를 켠 15명 중 6명이 여기서 떠났다. 휴대폰을 세울 곳이 지금 없는 사람도 해 볼 수 있게
 */
function noPuck() { if (app.setup === 'puck' && !app.mouseMode) leaveCamera('no_puck'); }
function noFloor() { if (app.setup === 'area' && !app.mouseMode) leaveCamera('no_floor'); }
function leaveCamera(from) {
  track(from);
  if (app.calibTarget) endPick(); // 터치로 지정하던 중
  if (app.areaEditing) closeAreaEdit();
  quietCalibReset(); setSetup(null);
  camera.off(); app.remoteMode = false; cancelRemote(); $('#remote-badge').classList.add('hidden');
  app.wakeLock?.release?.().catch(() => {}); app.wakeLock = null;
  resetTracking(); stickBridge.reset();
  startMouse();
}

/** 체험 결과 화면: 기록은 저장 안 됨 + 카메라로 해 보기 (첫 화면으로 = 새로고침, 로그인은 그대로) */
function renderTrialNotice() {
  els.resultRank.innerHTML = '체험 기록은 저장되지 않아요. 카메라로 진짜 퍽이나 공을 움직여 보세요! <button type="button" class="btn btn-primary" id="btn-trial-camera">카메라로 하기</button>';
  els.resultRank.classList.remove('hidden');
  els.resultBody.before(els.resultRank); // 결과 숫자보다 위에: 휴대폰에서 아래 '한 번 더' 줄에 가려 카메라 단추를 못 누르던 것 (2026-12-20 점검)
  $('#btn-trial-camera').addEventListener('click', trialToCamera);
}
/** 체험을 끝내고 카메라로: 첫 화면부터 다시 */
function trialToCamera() { track('trial_to_camera'); location.reload(); }

// =============== 휴대폰 카메라 (QR 연결, 로그인 없이도: 손님은 익명 로그인) ===============
// 휴대폰은 촬영만 하고 영상을 WebRTC 로 이 기기에 보낸다. 받은 영상을 내 카메라 자리(els.video)에 넣으므로
// 영역·퍽 등록·인식·게임은 카메라 모드와 똑같다. 연결 중개는 Firestore rtc/{코드} (src/remote-cam.js).
// 연결 문서를 쓰려면 로그인해야 한다 (규칙: 프로필이 있는 계정만 만든다 — 아무나 쓰게 열면 무료 쓰기 한도를 다른 사람이 써 버릴 수 있음).
// 중계(TURN) 서버가 없으므로 휴대폰과 이 기기가 같은 Wi-Fi 여야 잘 이어진다 (화면에 안내)
let remote = null; // { host, code, mod }
let remoteTry = 0; // 몇 번째 준비인가: 준비하는 사이에 창을 닫거나 다시 열면 앞의 준비는 그만둔다

function setRemoteStatus(text, tone = '') {
  const el = $('#remote-status');
  el.textContent = text;
  el.className = `remote-status ${tone}`;
}

async function openRemote() {
  if (!window.RTCPeerConnection) { toast('이 브라우저는 휴대폰 카메라 연결을 지원하지 않습니다'); return; }
  sfx.unlock();
  sfx.enabled = settings.sound;
  open($('#panel-remote'));
  if (remote) return; // 이미 열어 둔 연결 (창만 다시 보여 준다)
  const mine = ++remoteTry, left = () => mine !== remoteTry;
  blankRemote();
  setRemoteStatus('연결 준비 중…');
  // 로그인 도구가 준비될 때까지 기다린다 (2026-12-28): 단추가 눌리기 시작하고도 1~2초(느린 인터넷은 5초)는 app.account 가 비어 있다.
  // 그때 누르면 이 기기 안에서만 통하는 연결(localSignal)로 QR 을 그려서 휴대폰이 끝내 이어지지 않았다
  const acc = await app.accountReady, fb = acc?.kind === 'firebase';
  if (left()) return;
  if (!acc || acc.offline) { setRemoteStatus('인터넷이 불안정해서 연결을 준비하지 못했어요. 화면을 새로 고치고 다시 해 보세요', 'bad'); return; } // 로그인 도구를 못 받음
  // 손님도 쓴다 (2026-12-21): Firebase 를 쓰면 연결 문서를 쓰려고 익명 로그인만 한다. 기록과 랭킹은 여전히 가입한 회원만
  if (fb && !acc.current()) { // 방금 로그아웃했으면 다 나간 뒤에 (guestAuth)
    try { await acc.guestAuth(); }
    catch (err) { console.warn(err); if (!left()) setRemoteStatus('휴대폰 카메라 연결을 준비하지 못했어요. 잠시 뒤 다시 해 보세요', 'bad'); return; }
  }
  try {
    const [mod, { default: qrcode }] = await Promise.all([import('./remote-cam.js'), import('./vendor/qrcode.mjs')]);
    if (left()) return;
    const code = mod.makeCode();
    const signal = fb ? mod.firestoreSignal(acc.F, acc.db, code, acc.auth.currentUser?.uid) : mod.localSignal(code);
    const host = new mod.RemoteHost(signal, {
      rtcConfig: fb ? mod.RTC_CONFIG : { iceServers: [] },
      onState: onRemoteState, onStream: onRemoteStream, onStats: onRemoteStats, onMessage: onRemoteMessage,
    });
    remote = { host, code, mod };
    if (fb) try { localStorage.setItem('puck-rtc-left', code); } catch { /* 저장 못 하면 다음 방문 정리만 빠짐 */ }
    const camUrl = new URL('../cam/', import.meta.url);
    drawQR(qrcode, `${camUrl.href}#${code}`);
    $('#remote-url').textContent = `${camUrl.host}${camUrl.pathname}`;
    $('#remote-code').textContent = code;
    $('#remote-code').parentElement.classList.remove('blank');
    await host.start();
  } catch (err) {
    console.error(err);
    if (!left()) setRemoteStatus(`연결을 준비하지 못했습니다: ${err?.message || err}`, 'bad');
  }
}

/** 새로 준비하는 동안 앞서 보여 준 QR 과 코드를 찍지 않게 비운다. 주소와 코드 줄은 나올 때까지 감추고 상태 한 줄만 보인다 (.blank) */
function blankRemote() {
  const cv = $('#remote-qr');
  cv.width = cv.height = 264; // 크기를 다시 넣으면 그림이 지워진다
  $('#remote-url').textContent = '';
  $('#remote-code').textContent = '------';
  $('#remote-code').parentElement.classList.add('blank');
}

/** QR 그리기: 흰 바탕 + 검정 칸, 둘레 여백 4칸 */
function drawQR(qrcode, text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), cv = $('#remote-qr'), quiet = 4;
  const cell = Math.max(2, Math.floor(264 / (n + quiet * 2)));
  const size = cell * (n + quiet * 2);
  cv.width = size; cv.height = size;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.fillStyle = '#0B1B33';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
}

/** 창을 닫으면: 아직 게임을 시작하지 않았으면 연결을 끝낸다 (시작한 뒤에는 연결을 그대로 둔다) */
function cancelRemote() {
  if (app.remoteMode) return; // 이미 휴대폰 영상을 쓰고 있으면 연결은 그대로
  remoteTry++; // 아직 준비 중이면 그만둔다
  if (!remote) return;
  const done = remote.host.close();
  remote = null;
  Promise.resolve(done).then(() => { try { localStorage.removeItem('puck-rtc-left'); } catch { /* 없음 */ } });
}

/**
 * 지난 방문에 남은 휴대폰 카메라 연결 문서 지우기 (2026-12-22 보안 점검): 연결 문서(rtc/{코드})에는 두 기기의 네트워크 주소가 들어 있을 수 있다.
 * 창을 닫으면 지우지만, 탭을 그냥 닫으면(pagehide) 지우기가 끝나기 전에 페이지가 끝나 남을 수 있다. 규칙상 2시간 뒤엔 못 쓰지만 저장소에는 남으므로,
 * 코드를 이 기기에 적어 두었다가 다음 방문에 내 문서면 지운다 (규칙: 만든 사람만 지울 수 있음). 자동 삭제(TTL)는 결제 계정이 있어야 해서 쓰지 않는다
 */
function sweepLeftRemote() {
  let code = null; try { code = localStorage.getItem('puck-rtc-left'); } catch { return; }
  const a = app.account;
  if (!code || remote || a?.kind !== 'firebase' || !a.auth?.currentUser) return;
  // 다른 탭이 지금 기다리는 연결일 수 있으니 만든 지 15분이 지난 문서만 지운다 (exp = 만든 시각 + 2시간, remote-cam.js ROOM_TTL)
  const ref = a.F.doc(a.db, 'rtc', code), forget = () => { try { if (!remote) localStorage.removeItem('puck-rtc-left'); } catch { /* 없음 */ } };
  a.F.getDoc(ref).then((d) => {
    if (!d.exists()) return forget();
    const exp = d.data().exp?.toMillis?.() || 0;
    if (Date.now() > exp - 2 * 3600e3 + 15 * 60e3) return a.F.deleteDoc(ref).then(forget);
  }).catch(forget); // 못 지우면(다른 계정으로 바뀜 등) 운영자 정리(purgeOldRtc)에 맡기고 잊는다
}

function onRemoteState(s, err) {
  if (err) console.error(err);
  // 연결되면 '카메라 프레임' 설정을 휴대폰에 알린다 (자동이면 휴대폰이 Wi-Fi 상태를 보고 60·30을 고른다)
  if (s === 'connected') remote?.host.send({ t: 'rate', mode: settings.camRate });
  if (!app.remoteMode) { // 아직 휴대폰 영상을 받기 전 (첫 화면, 또는 바닥 맞추기에서 '휴대폰으로' 를 누름)
    const msg = {
      preparing: ['연결 준비 중…'],
      waiting: ['휴대폰으로 QR을 찍어 연결하세요'],
      connecting: ['휴대폰과 연결하는 중…'],
      connected: ['연결됨. 영상을 받는 중…', 'ok'],
      // 휴대폰이 답했는데 영상 길이 안 열리면(다른 Wi-Fi·LTE) 끊김으로 온다
      lost: ['연결되지 않았습니다. 휴대폰과 이 기기가 같은 Wi-Fi인지 확인하세요. 다시 기다리는 중…', 'bad'],
    }[s];
    if (s === 'error') {
      // 권한 오류 = 로그인이 풀렸거나 규칙이 아직 게시되지 않음 (자세한 내용은 콘솔)
      const denied = /permission/i.test(String(err?.code || err?.message));
      setRemoteStatus(denied ? '연결을 준비할 권한이 없습니다. 로그인을 확인하고 창을 닫았다가 다시 여세요' : `연결 오류: ${err?.message || err}`, 'bad');
    } else if (msg) setRemoteStatus(msg[0], msg[1]);
    return;
  }
  if (s === 'lost') {
    app.cameraLost = true; // 영상 멈춤 경고 대신 이 안내를 쓴다
    $('#remote-badge').classList.add('hidden');
    if (game.running) game.stop('manual');
    toast('휴대폰 연결이 끊겼습니다. 휴대폰 화면을 켜 두면 자동으로 다시 연결됩니다', 6000);
  }
}

async function onRemoteStream(stream) {
  try {
    const { width, height } = await camera.attach(stream);
    app.remoteMode = true;
    app.cameraLost = false;
    app.lastFrameAt = clockNow();
    newSource(width, height);
    if (!app.started) {
      // 휴대폰이 플레이어를 바라보고 놓이므로 거울처럼 보이게 (설정에서 끌 수 있음)
      settings.mirror = true;
      $('#set-mirror').checked = true;
    }
    applyMirror();
    layout();
    // 바닥 맞추기에서 '바닥이 안 보여요'로 온 사람: 이 기기 카메라 대신 휴대폰 영상으로 네 점부터 다시 (2026-12-23)
    if (app.started && app.setup === 'area') { close($('#panel-remote')); settings.mirror = true; $('#set-mirror').checked = true; applyMirror(); settings.manualQuad = defaultQuad(); positionHandles(); persist(); paintAreaHelp(); return; }
    if (app.started) { close($('#panel-remote')); toast('휴대폰 카메라가 다시 연결되었습니다'); return; }
    close($('#panel-remote'));
    els.splash.classList.add('hidden');
    $('#splash-diag').classList.add('hidden');
    app.started = true;
    app.startedAt = clockNow();
    requestWakeLock();
    requestAnimationFrame(loop);
    setSetup('area-wait'); // 카메라 모드와 같이 1/3 영역 설정부터
  } catch (err) {
    console.error(err);
    if (!app.remoteMode) setRemoteStatus(`영상을 받지 못했습니다: ${err?.message || err}`, 'bad');
    else toast('휴대폰 영상을 받지 못했습니다');
  }
}

function onRemoteStats(s) {
  const ms = remote?.mod.estimateDelay(s);
  const badge = $('#remote-badge');
  if (ms == null || !app.started) return;
  badge.textContent = `📱 ${ms}ms${s.fps ? `, ${Math.round(s.fps)}fps` : ''}`;
  badge.title = `지연 추정: 네트워크 ${Math.round((s.rtt || 0) / 2)} + 버퍼 ${Math.round(s.buffer || 0)} + 해독 ${Math.round(s.decode || 0)} + 촬영과 압축 약 30 (ms)`;
  badge.classList.toggle('slow', ms > 150);
  badge.classList.remove('hidden');
}

/**
 * 카메라 화면이 가로 <-> 세로로 바뀜 (휴대폰·아이패드를 돌림). 영상 크기·비율은 loop 가 이미 맞췄다. 여기서는
 *  - 등록한 퍽·스틱 크기(처리 화면 픽셀 면적)를 새 방향으로 환산한다: 처리 화면 폭은 그대로(예: 240)인데 영상 폭이 짧은 변의
 *    1배(세로) <-> 16/9배(가로)로 바뀌므로, 같은 퍽이 가로에서는 약 1/3 면적으로 보인다 -> 다시 등록하지 않아도 된다
 *  - 게임 영역(네 모서리)은 화면 비율 기준이라 돌리기 전 자리에 남으므로, 게임을 멈추고 영역 편집만 바로 연다
 *    (퍽 등록·움직여 보기는 다시 하지 않음. 영역을 저장하면 하던 화면으로)
 */
/** 카메라를 바꾸거나 휴대폰이 다시 이어졌을 때의 영상 크기. 쓰던 화면과 가로세로가 다르면 돌린 것과 같다 (2026-12-23: 여기만 빠져 등록한 퍽 크기가 3배까지 어긋났다) */
function newSource(width, height) {
  const oldAr = app.started && !app.mouseMode && vision.srcW && vision.srcH ? vision.srcW / vision.srcH : null, ar = width / height;
  vision.setSourceSize(width, height);
  if (app.reg) { app.reg = new RegFlow(app.reg.target); app.regFloor = null; } // 등록하다 카메라를 바꿈: 새 화면의 빈 원부터
  els.view.style.aspectRatio = `${width} / ${height}`;
  if (oldAr && (oldAr > 1) !== (ar > 1)) setTimeout(() => onOrientationFlip(oldAr, ar), 0); // 부른 쪽이 배치를 마친 뒤에
}
function onOrientationFlip(oldAr, newAr) {
  const widthPerShort = (ar) => (ar >= 1 ? ar : 1);
  const k2 = (widthPerShort(oldAr) / widthPerShort(newAr)) ** 2;
  if (settings.puckModel.area > 0) settings.puckModel.area = Math.max(4, Math.round(settings.puckModel.area * k2));
  if (settings.stickModel?.area > 0) settings.stickModel.area = Math.max(4, Math.round(settings.stickModel.area * k2));
  vision.lastPuck = null; vision.lastStick = null; resetTracking(); stickBridge.reset();
  persist();
  if (app.mouseMode || !app.started) return;
  if (game.running) game.stop('manual');
  if (app.setup) {
    // 시작 준비 중: 영역 단계가 아니면 영역부터 다시 (퍽 등록 원은 새 크기로 알아서 맞춰진다)
    if (app.setup !== 'area' && app.setup !== 'area-wait') beginAreaSetup();
    toast('화면 방향이 바뀌었어요. 바닥을 다시 맞춰 주세요', 5000);
    return;
  }
  if (settings.floorMode !== 'manual') { toast('화면 방향이 바뀌었어요', 3000); return; }
  app.areaReturnMode = modeIsOpen();
  if (!app.areaEditing) toggleAreaEdit();
  toast('화면 방향이 바뀌었어요. 바닥을 다시 맞춰 주세요', 5000);
}

function onRemoteMessage(m) {
  // 휴대폰 카메라를 바꾸면 영상 크기가 바뀔 수 있다 (loop 가 알아서 맞춘다)
  if (m.t === 'info') {
    app.remoteFacing = m.facing;
    app.remoteLink = { fps: m.fps || 0, mode: m.mode || 'auto' }; // 휴대폰이 지금 보내는 단계 (설정 창에 보인다)
  }
}

window.addEventListener('pagehide', () => { if (remote) remote.host.close(); });

// =============== 시작 준비: 1/3 영역 → 2/3 퍽 등록 → 4/4 움직여 보기 → 모드 선택 ===============
// 준비 중에는 HUD·아래 버튼·인식 칩을 숨기고, 맨 위 한 줄 막대만 안내한다 (휴대폰에서 화면을 가리지 않게)
function setSetup(step) {
  app.setup = step;
  $('#app').classList.toggle('setting-up', !!step);
  $('#area-step').classList.toggle('hidden', step !== 'area');
  $('#setup-bar').classList.toggle('hidden', step !== 'puck' && step !== 'stick');
  $('#test-bar').classList.toggle('hidden', step !== 'test');
  $('#quick-bar').classList.toggle('hidden', step !== 'quick');
  if (step !== 'quick') app.quick = null;
  app.setupGo = false; // 2/3 퍽, 스틱: 단계마다 등록하기를 눌러야 3초를 센다 (하나씩 단추로를 고른 사람)
  app.reg = (step === 'puck' || step === 'stick') && !settings.setupByButton ? new RegFlow(step) : null; // 저절로 이어서 (기본)

  if (step === 'puck' || step === 'stick') paintSetupBar();
  if (step !== 'stick') app.regFloor = null; // 등록 원이 비었을 때의 바닥 (updateRegFlow)
  armSetupHelp(); paintEg();
  removeEventListener('devicemotion', feelTurn); if (step && step !== 'test' && step !== 'quick' && standFirst()) addEventListener('devicemotion', feelTurn); // 손에 들고 있는지 (준비하는 동안만)
  if (step !== 'stick') app.regFirst = false;
  if (step !== 'test') app.test = null;
  els.toast.classList.add('hidden'); // 안내는 위 막대가 맡는다 (토스트와 겹치지 않게)
}

/** 아래쪽 작은 그림: 지금 할 일을 움직임으로 (바닥 네 점, 퍽 놓기, 퍽 빼기, 스틱 날 놓기). 움직여 보기는 노란 원이 알려 주니 없다 */
const EG = { stand: '이렇게 세워요', floor: '이렇게 맞춰요', puck: '퍽을 원 안에', out: '퍽을 원 밖으로', stick: '스틱 날을 원 안에' };
function paintEg() {
  const k = app.setup === 'area' ? (standFirst() ? 'stand' : 'floor') : app.calib.shaky ? 'stand' : app.setup === 'puck' ? 'puck' : app.setup === 'stick' ? (app.reg?.phase === 'clear' ? 'out' : 'stick') : '';
  const el = $('#area-eg');
  if (el.dataset.eg === k) return;
  el.dataset.eg = k; $('#area-eg-t').textContent = EG[k] || '';
}

/** 보정(가운데 원) 상태만 조용히 끈다 (준비 단계를 오갈 때) */
function quietCalibReset() {
  app.calib = { active: false, manual: false, target: 'puck', hold: 0, status: 'none', sample: null, circle: null };
  autoCal.reset();
}

/** 게임 판을 투명한 파랑으로 보여 주는 시작 준비 단계 (영역을 잡은 뒤부터 움직여 보기까지) */
const SETUP_STEPS = new Set(['area', 'puck', 'stick', 'test']);

function beginAreaSetup() {
  if (app.calib.manual) quietCalibReset();
  app.testDone = null; // 바닥을 다시 잡으면 카메라 위치 점검(네 모서리)도 다시
  app.shaky = false; app.shakyTold = false;
  setSetup('area');
  paintAreaHelp();
  if (!app.areaEditing) toggleAreaEdit();
}

function beginPuckSetup() {
  setSetup('puck');
  beginAutoCalibration('puck');
}

/**
 * 2/3 의 두 번째: 스틱 날(테이프) 등록. 꼭 거친다 (건너뛰기 단추 없음) — 스틱을 등록해야 등록한 테이프만 스틱으로 읽고,
 * 퍽과 같은 색 자루·그림자 토막을 퍽으로 보지 않는 장치(블레이드 옆 자루 끝 거르기·블레이드로 잇기 StickBridge)가 켜진다.
 * 이미 등록한 스틱이 있으면 '등록된 스틱 쓰기'로 넘어갈 수 있다
 */
function beginStickSetup() {
  setSetup('stick');
  beginAutoCalibration('stick');
}

/** 2/3 막대: 퍽 단계와 스틱 단계의 제목·안내·단추. 등록하기를 누르기 전에는 놓고 누르라는 안내, 누른 뒤에는 3초 */
function openWays(on) { $('#setup-bar').classList.toggle('ways', on); $('#setup-ways').setAttribute('aria-expanded', String(on)); }
/** 저절로 이어서 등록할 때의 한 줄: 지금 할 일 하나만. 물건을 놓기 전에는 숫자를 세지 않는다 */
function regHint() {
  const r = app.reg, stick = app.setup === 'stick';
  if (r.phase === 'ready') return '퍽을 준비해요';
  if (app.calib.shaky) return app.calib.shaky; // 손에 들고 있다: 원 이야기보다 이것부터
  if (r.phase === 'empty') return '원 안을 비워 주세요';
  if (r.phase === 'clear') return app.regFirst ? '퍽 등록 끝! 퍽을 원 밖으로 빼세요' : '원 안을 비워 주세요';
  if (r.phase === 'turn') return '이번엔 스틱이에요';
  if (app.calib.hold > 0.2) return '좋아요, 그대로 있어요';
  return REG_WHY[r.why] || (stick ? '스틱 날(테이프)을 원 안에 놓아요' : r.still >= 5 ? '퍽을 들었다가 원 안에 놓아요' : '퍽을 원 안에 놓아요'); // still: 처음부터 원 안에 있던 것
}
const REG_WHY = { big: '퍽보다 커요. 퍽이나 공만 놓아 주세요', shape: '퍽이나 공만 놓아 주세요', held: '손과 스틱을 떼면 등록돼요', puck: '먼저 퍽을 원 밖으로 빼세요', short: '스틱 날을 원 안에 눕혀 주세요' };
const stickHint = () => (app.reg ? regHint() : app.setupGo ? '스틱 날(테이프)을 원 안에 그대로 3초' : '스틱 등록하기를 누르고 스틱 날(테이프)을 원에 놓으세요');
function paintSetupBar() {
  openWays(false);
  const stick = app.setup === 'stick', go = app.setupGo || !!app.reg;
  $('#setup-mode').textContent = settings.setupByButton ? '저절로 이어서' : '하나씩 단추로';
  $('#setup-title').textContent = stick ? '3 / 4 스틱 등록' : '2 / 4 퍽 등록';
  $('#setup-hint').textContent = stick
    ? stickHint()
    : app.reg ? regHint() : (go ? '퍽을 원 안에 그대로 3초' : '퍽 등록하기를 누르고 퍽을 원에 놓으세요');
  $('#setup-go').textContent = stick ? '스틱 등록하기' : '퍽 등록하기';
  $('#setup-go').classList.toggle('hidden', go);
  $('#setup-back').classList.toggle('hidden', stick);
  $('#setup-repuck').classList.toggle('hidden', !stick);
  $('#setup-skip').textContent = stick ? '등록된 스틱 쓰기' : '등록된 퍽 쓰기';
  $('#setup-skip').classList.toggle('hidden', !(stick ? !!settings.stickModel : settings.puckModel.area > 0));
  paintWayOut();
}
/**
 * 빠져나갈 길은 처음부터. 등록된 퍽(스틱)이 있으면 '등록된 퍽 쓰기'가 그 길이다. 없으면 스틱은 '나중에 하기', 퍽은 '지금 퍽이 없어요':
 * 퍽이 없는 사람이 찾지 않아도 되게 접지 않는다. 등록된 퍽이 있거나 '하나씩 단추로'를 고른(노란 단추가 따로 있는) 기기에서는 '다른 방법' 안에 (style.css .fold)
 */
function paintWayOut(urge = false) {
  const stick = app.setup === 'stick', known = !$('#setup-skip').classList.contains('hidden'), no = $('#setup-nopuck');
  $('#setup-later').classList.toggle('hidden', !stick || known);
  no.classList.toggle('hidden', stick); no.classList.toggle('fold', known || settings.setupByButton); no.classList.toggle('urge', urge && !known);
}

/**
 * 2/3 에서 원에 두어도 한참 못 잡으면(조명, 바닥과 비슷한 색) 막대 아래에 도움말 줄을 띄운다.
 * 빠져나갈 단추는 처음부터 보인다 (paintWayOut): 예전에는 늦게 나와 Esc 가 없는 아이패드와 휴대폰에서 2/3 에 갇혔다.
 * 화면 터치로 지정하는 중이면 끝날 때까지, 원 안에서 1초 넘게 세는 중이면(곧 등록될 듯) 두 번까지만 3초씩 더 기다린다.
 * 잡혔다 놓쳤다를 되풀이하는 퍽(조명, 바닥 색)이 바로 도움이 필요한 경우라, 짧게 잡힌 것으로는 미루지 않는다
 */
const SETUP_HELP_MS = 12000;
let setupHelpTimer = 0;
function armSetupHelp() {
  clearTimeout(setupHelpTimer);
  app.setupHelp = false; app.regSeen = 0; // regSeen: 놓을 차례가 된 뒤 원 안에 무언가 보인 시간(초)
  $('#setup-help').textContent = '';
  const step = app.setup;
  if ((step !== 'puck' && step !== 'stick') || !(app.setupGo || app.reg?.open || app.reg?.phase === 'empty')) return; // 등록하기를 누른 뒤부터 (저절로일 때는 원이 비기를 기다릴 때와 놓을 차례) 잰다. 퍽을 빼기를 기다릴 때는 재촉하지 않는다
  let extra = 0;
  const check = () => {
    if (app.setup !== step) return;
    if (app.calibTarget || (app.calib.hold >= 1 && extra++ < 2)) { setupHelpTimer = setTimeout(check, 3000); return; }
    showSetupHelp();
    track(step === 'stick' ? 'stick_stuck' : app.reg?.phase === 'empty' ? 'puck_stuck_ring' : app.regSeen < REG_EMPTY ? 'puck_stuck_empty' : 'puck_stuck_seen'); // 빈 원을 못 알아보나, 아무것도 안 놓았나(퍽이 없나), 놓았는데 못 잡았나
  };
  setupHelpTimer = setTimeout(check, app.setupHelpMs || SETUP_HELP_MS); // app.setupHelpMs: 테스트가 기다림을 줄일 때만
}
const REG_EMPTY = 0.5; // 원 안에 보인 시간이 이보다 짧으면 아무것도 놓지 않은 것으로 본다
/** 2/3 등록하기: 이제부터 원 안의 물체를 3초 센다 */
function startSetupCount() {
  if (app.setup !== 'puck' && app.setup !== 'stick') return;
  app.setupGo = true;
  if (app.calib.manual) { app.calib.wait = false; app.calib.hold = 0; autoCal.reset(); }
  sfx.tick();
  paintSetupBar();
  armSetupHelp();
}

function showSetupHelp() {
  const stick = app.setup === 'stick', ring = app.reg?.phase === 'empty', empty = !stick && !ring && app.regSeen < REG_EMPTY;
  app.setupHelp = true; openWays(true); // 막혔을 때는 다른 길을 모두 펼친다
  $('#setup-help').textContent = hand.moving && (standFirst() || app.remoteMode) // 화면이 통째로 움직인다: 손에 들었는지 물어본다 (사람이 바로 앞에 서 있어도 그렇게 보여 잘라 말하지 않는다)
    ? (phoneCam() ? '휴대폰을 손에 들고 있나요? 세워 두면 등록돼요.' : '태블릿을 손에 들고 있나요? 세워 두면 등록돼요.')
    : stick
    ? '스틱 날이 잘 안 잡히나요? 테이프 감은 날을 원 한가운데에 눕혀 두세요. 그래도 안 되면 터치로 지정을 누른 뒤 화면 속 테이프를 손가락으로 누르세요.'
    : ring ? '원 안의 물건을 빼 주세요. 비어 있는데도 그대로면 바닥 다시를 눌러 네모를 조금 옮겨 보세요.'
    : empty ? '퍽이 없으면 공이나 병뚜껑도 돼요. 놓았는데 그대로면 불을 더 밝게 켜 보세요.'
    : '퍽이 잘 안 잡히나요? 불을 더 밝게 켜고 퍽을 원 한가운데에 두세요. 그래도 안 되면 터치로 지정을 누른 뒤 화면 속 퍽을 손가락으로 누르세요.';
  paintWayOut(empty); // 한참 비어 있으면 '지금 퍽이 없어요'를 노랗게
}

// 4/4 움직여 보기: 바닥 네 모서리 근처의 표적에 퍽을 가져가 끝까지 잘 잡히는지 확인
const TEST_NEXT = '노란 원으로 퍽을 옮겨 보세요';
const TEST_TARGETS = [[0.15, 0.15], [0.85, 0.15], [0.85, 0.85], [0.15, 0.85]];
const TEST_R = 0.13; // 표적 반지름 (바닥 좌표)
function beginTestSetup() {
  quietCalibReset();
  setSetup('test');
  // meas: 카메라 위치 점검용 — 표적에 닿았을 때 퍽 크기(먼 쪽·가까운 쪽), 먼 쪽 절반에 있는 동안 놓친 영상 수
  // hist·noise: 자동 맞춤 재료 — 네 모서리를 도는 동안 퍽 한가운데 색 거리, 영상 잡음 (autoTuneAfterTest)
  // live: 실시간 색 구분 판정 창 (src/sep-check.js liveSep). done: 네 모서리를 다 돌았음, ready: 색이 잘 나뉨, hold: 가운데 원에 퍽을 둔 시간
  app.test = { targets: TEST_TARGETS.map(([x, y]) => ({ x, y, hit: false })), r: TEST_R, lostFor: 0, lastV: null, frameAt: -1, noiseState: {},
    meas: { far: [], near: [], farFrames: 0, farMissed: 0, hist: new Uint32Array(257), noise: [], stickFrames: 0, shaftFrames: 0 },
    live: liveWindow(), sep: null, done: false, ready: false, hold: 0,
    size: regSizeWindow(), sizeBad: null }; // 등록 크기 검사 (src/reg-size.js): 움직이는 퍽 3초의 크기가 등록과 2배 넘게 다르면 퍽 다시 등록 안내
  // 한 번 다 돌았으면(스틱 다시, 퍽 다시 등록 뒤) 네 모서리를 또 돌지 않고 바로 색 확인으로
  if (app.testDone) { for (const g of app.test.targets) g.hit = true; app.test.done = true; app.test.note = app.testDone.note || ''; }
  $('#test-hint').textContent = app.test.done ? TEST_HINT.ok : TEST_NEXT;
  paintTest();
}

/** 3/3 막대의 할 일 한 줄 */
const TEST_HINT = { go: '잘 보여요! 퍽을 가운데 원에 3초 두면 게임 고르기가 열려요', ok: '잘했어요! 이제 게임을 고를 수 있어요', fix: '거의 다 됐어요. 하나만 고치면 더 잘 보여요' };
/** 3/3 을 다 돈 뒤의 한 줄: 고칠 까닭이 분명할 때만(색이 비슷함, 바닥이나 물건을 퍽으로 봄) 고치라고 하고, 나머지는 성공이다 (2026-12-22) */
const testDoneHint = (t) => (t.ready ? TEST_HINT.go : t.sep?.grade === 'bad' ? TEST_HINT.fix : TEST_HINT.ok);

/**
 * 카메라 위치 점검 결과 -> 안내 글 (모드 창 위 안내).
 * 높이세요 / 지금이 최소(더 낮추지 말 것) / 좋아요 / 여유 있음(화면을 가리면 조금 낮춰도 됨)
 */
const PLACEMENT_ADVICE = {
  raise: '준비 완료. 먼 쪽 바닥에서 퍽이 작게 보여요. 카메라를 더 높이(1~1.5m) 두고 바닥을 다시 맞추면 더 정확해요',
  minimum: '준비 완료. 전체가 잡혀요. 지금 높이가 최소라 더 낮추지 마세요 (높일수록 더 정확해요)',
  good: '준비 완료. 카메라 위치 좋아요. 게임을 고르세요',
  room: '준비 완료. 아주 잘 보여요. 카메라가 화면(TV)을 가리면 조금 낮춰도 돼요',
};

/** 지금 영역·등록된 퍽으로 카메라 위치 점검 (measured: 3/3 에서 잰 값, 없으면 어림만). 마우스 모드·미등록이면 null */
function checkPlacement(measured = null) {
  const m = app.lastVision?.floor?.mapping;
  if (app.mouseMode || !m || !(settings.puckModel.area > 0)) return null;
  const r = placementCheck({ mapping: m, puckArea: settings.puckModel.area, PW: vision.PW, measured });
  app.placement = r; // 테스트·문제 확인용
  return r;
}

function paintTest() {
  const t = app.test; if (!t) return;
  $('#test-count').textContent = `${t.targets.filter((g) => g.hit).length} / ${t.targets.length}`;
  // 다 돌면 '건너뛰기' 대신 시작 단추: 색이 잘 나뉘면 [시작하기](빨강), 아니면 [그래도 시작](갇히지 않게)
  const go = $('#test-go');
  go.classList.toggle('hidden', !t.done);
  $('#test-skip').classList.toggle('hidden', t.done);
  const bad = t.sep?.grade === 'bad' || !!t.sizeBad; // 고칠 까닭이 분명할 때만 '그래도 시작' (테두리 단추). 아니면 노란 시작하기
  go.textContent = bad ? '그래도 시작' : '게임 고르기';
  go.classList.toggle('btn-primary', !bad);
  go.classList.toggle('btn-ghost', bad);
  $('#test-bar').classList.toggle('done', !!t.done);
  // 실시간 색 구분 한 줄과, 원인에 맞는 해결 단추 강조
  const sep = t.sep, line = $('#sep-live');
  const text = sep ? (t.done && sep.grade === 'good' && t.note ? `${sep.text}. ${t.note}` : sep.text) : '';
  if (line.dataset.text !== text) { line.dataset.text = text; line.textContent = text; } // 번역(i18n)이 글을 바꿔도 같은 판정이면 다시 쓰지 않는다
  line.dataset.grade = sep?.grade || 'wait';
  $('#test-restick').classList.toggle('fix', sep?.fix === 'restick');
  $('#test-tune').classList.toggle('fix', sep?.fix === 'tune');
  $('#test-repuck').classList.toggle('fix', !!t.sizeBad);
}

/** 3/3 실시간 색 구분: 새 영상마다 창에 넣고 판정이 바뀌면 막대를 다시 그린다 */
function updateLiveSep(t, res, seen) {
  t.live.push(liveFlags(res, seen));
  const sm = settings.stickModel;
  const sep = liveSep(t.live.counts(), { stickModel: !!sm, clash: !!sm && colorsTooClose(settings.puckModel, sm) });
  const ready = sep.grade === 'good';
  if (sep.key === t.sep?.key && ready === t.ready) return;
  t.sep = sep; t.ready = ready;
  if (t.done) $('#test-hint').textContent = testDoneHint(t);
  paintTest();
}

/** 3/3 끝: 시작하기(단추, 또는 퍽을 가운데 원에 3초), 그래도 시작, Esc. 게임 고르기 창을 열고 카메라 위치와 자동 맞춤 결과를 알린다 */
function goFromTest() {
  const d = app.testDone;
  app.testDone = null;
  quietCalibReset(); setSetup(null);
  if (!d) { openModeAfterStart(); return; }
  const msg = d.advice || '';
  showHandoff(`${msg}${msg && d.check?.allGood ? `. ${SEP_ALL_GOOD}` : ''}${d.tuneNote ? `${msg ? '. ' : ''}${d.tuneNote}` : ''}`);
  paintSplashStart();
}

function updateSetupTest(dt, now) {
  const t = app.test; if (!t) return;
  app.calib.active = false; app.idleHold = 0;
  const seen = tracker.state === 'tracked' && !!tracker.pos;
  t.lostFor = seen ? 0 : t.lostFor + dt;
  if (seen) t.lastV = tracker.pos.y;
  // 카메라 위치 점검: 새 영상마다 한 번, 퍽이 먼 쪽 절반(화면 위쪽)에 있는 동안 놓친 비율
  const res = app.lastVision;
  if (res && app.lastFrameAt !== t.frameAt) {
    t.frameAt = app.lastFrameAt;
    const v = seen ? tracker.pos.y : t.lastV;
    if (v != null && v < 0.35) { t.meas.farFrames++; if (!res.puck) t.meas.farMissed++; }
    // 자동 맞춤 재료: 온전히 보이는 퍽의 한가운데 색(가려진 조각·떼어 낸 조각은 빼고), 영상 잡음
    if (seen && res.puck && !res.puck.doubtful) vision.sampleCore(settings.puckModel, res.puck.x, res.puck.y, 0.6 * Math.sqrt(res.puck.area / Math.PI), t.meas.hist);
    const nz = vision.noiseProbe(t.noiseState);
    if (nz != null) t.meas.noise.push(nz);
    // 인식 점검 재료: 스틱이 보인 영상 중 블레이드 둘레에서 퍽 색 줄(자루·그림자)을 지운 영상 (sep-check '자루가 퍽과 비슷한 색')
    if (res.stick) { t.meas.stickFrames++; if ((res.shaftCut || 0) >= SHAFT_CUT_MIN) t.meas.shaftFrames++; }
    updateLiveSep(t, res, seen);
    // 등록 크기 검사: 온전히 보인 퍽(가려진 조각, 떼어 낸 조각 빼고)만 모은다
    const sv = regSizePush(t.size, { at: app.lastFrameAt, pos: seen ? tracker.pos : null, area: res.puck && !res.puck.doubtful && !res.puck.split ? res.puck.area : 0, regArea: settings.puckModel.area });
    if (sv) onRegSize(t, sv);
  }
  if (t.done) { updateTestDone(t, dt, seen); return; }
  if (seen) {
    for (const g of t.targets) {
      if (!g.hit && Math.hypot(tracker.pos.x - g.x, tracker.pos.y - g.y) < t.r) {
        g.hit = true; sfx.tick(); paintTest();
        if (res?.puck) (g.y < 0.5 ? t.meas.far : t.meas.near).push(res.puck.area); // 그 자리에서 퍽이 보인 크기
      }
    }
  }
  if (t.targets.every((g) => g.hit)) {
    // 네 모서리 모두 잡힘 -> 이 집에 맞춰 인식 자동 맞춤 (허용 오차, 해상도, 카메라 프레임), 카메라 위치와 인식 점검.
    // 바로 게임 고르기로 가지 않고 3/3 에 남아 판정 한 줄로 확인한다: 잘 나뉘면 [시작하기], 아니면 원인과 해결 단추 + [그래도 시작]
    const pc = checkPlacement(t.meas);
    const advice = pc ? PLACEMENT_ADVICE[pc.verdict] : null;
    const tuneNote = autoTuneAfterTest(t.meas);
    sfx.target();
    // 인식 점검 (설정 창 '인식 점검 다시 보기'에서도 본다): 밝기와 물건처럼 판정 한 줄에 없는 것은 그 한 줄을 판정 뒤에 붙인다
    const check = runSepCheck(t.meas);
    const first = check.items.find((i) => i.key === check.first);
    t.note = first && first.grade === 'bad' && (first.key === 'light' || first.key === 'clutter') ? first.note : '';
    app.testDone = { advice, tuneNote, check, note: t.note };
    t.done = true; t.hold = 0; t.live.reset(); t.sep = null; t.ready = false; // 자동 맞춤으로 바뀐 허용 오차로 다시 본다
    $('#test-hint').textContent = TEST_HINT.ok;
    updateLiveSep(t, res, seen);
    paintTest();
    return;
  }
  const farLost = t.meas.farFrames > 40 && t.meas.farMissed / t.meas.farFrames > 0.35 && t.lastV != null && t.lastV < 0.35;
  const hint = t.lostFor > 1.2 ? (farLost ? '먼 쪽에서 자꾸 놓쳐요. 카메라를 더 높이' : '퍽이 안 보여요. 퍽 다시 등록') : t.sizeBad ? REG_SIZE_HINT : TEST_NEXT;
  if ($('#test-hint').textContent !== hint) $('#test-hint').textContent = hint;
}

/** 등록 크기 판정이 나면(3/3 에서 한 번): 어긋났으면 [퍽 다시]를 강조하고 까닭을 알린다. 막지는 않는다 ([시작하기]·[그래도 시작]은 그대로) */
function onRegSize(t, v) {
  app.regSize = v; // 테스트·문제 확인용
  track('reg_size', { result: v.status });
  if (v.status === 'ok') return;
  t.sizeBad = v.status;
  toast(REG_SIZE_NOTE[v.status], 6000);
  $('#test-hint').textContent = REG_SIZE_HINT;
  paintTest();
}

function finishSetup() {
  app.testDone = null;
  quietCalibReset();
  setSetup(null);
  openModeAfterStart();
}

/** 3/3 을 다 돈 뒤: 퍽이 안 보이면 알리고, 색이 잘 나뉘는 동안 퍽을 가운데 원에 3초 두면 시작하기 (손에 스틱을 쥔 채로) */
function updateTestDone(t, dt, seen) {
  const inCenter = seen && t.ready && Math.hypot(tracker.pos.x - 0.5, tracker.pos.y - 0.5) < t.r * 0.8;
  t.hold = inCenter ? t.hold + dt : Math.max(0, t.hold - dt * 2);
  if (t.hold >= 3) { sfx.target(); goFromTest(); return; } // 이미 퍽을 잡고 있으니 게임 화면에서 또 기다리지 않는다
  const hint = t.lostFor > 1.2 ? '퍽이 안 보여요. 퍽 다시 등록' : t.sizeBad ? REG_SIZE_HINT : testDoneHint(t);
  if ($('#test-hint').textContent !== hint) $('#test-hint').textContent = hint;
}

/** 3/3 에서 잰 값과 자동 맞춤 결과로 인식 점검 (src/sep-check.js). 결과는 설정 창에서 다시 볼 수 있게 남긴다 */
function runSepCheck(meas) {
  const a = app.autoTune || {};
  const check = sepCheck({
    puckStatus: a.puck?.status || 'ok', stickStatus: a.stick?.status || 'ok',
    stick: !!settings.stickModel, clash: colorsTooClose(settings.puckModel, settings.stickModel),
    luma: a.luma || 0, noise: a.noise || 0, stickFrames: meas.stickFrames || 0, shaftFrames: meas.shaftFrames || 0,
  });
  app.sepCheck = { ...check, verdict: checkPlacement(meas)?.verdict || null };
  track('sep_check', { result: check.allGood ? 'good' : check.first });
  return check;
}

/** 카메라 위치 한 줄 (점검 카드): 낮을 때만 */
const SEP_PLACE = {
  raise: '카메라가 낮아요. 더 높이(1~1.5m) 두면 먼 쪽에서도 덜 놓쳐요',
  minimum: '카메라 높이는 지금이 최소예요. 더 낮추지 마세요',
};

/**
 * 인식 점검 카드. after: 시작 준비 끝에 연 것 ([이대로 시작] -> 모드 창, [바꾸고 다시 점검] -> 2/3 퍽 등록부터).
 * 설정 창에서 다시 볼 때는 [닫기] -> 설정 창으로
 */
function showSepCheck(check, { after = false, verdict = null } = {}) {
  app.sepAfter = after;
  const first = check.items.find((i) => i.key === check.first);
  $('#sc-head').textContent = check.allGood ? SEP_ALL_GOOD : `먼저 고쳐 볼 것: ${first.label}`;
  $('#sc-head').classList.toggle('good', check.allGood);
  $('#sc-list').innerHTML = check.items.map((i) => `<li class="sc-item sc-${i.grade}${i.key === check.first ? ' sc-first' : ''}">`
    + `<span class="sc-label">${esc(i.label)}</span><b class="sc-grade">${esc(i.gradeLabel)}</b><span class="sc-note">${esc(i.note)}</span></li>`).join('');
  const place = SEP_PLACE[verdict] || '';
  $('#sc-place').textContent = place;
  $('#sc-place').classList.toggle('hidden', !place);
  $('#sc-go').textContent = after ? '이대로 시작' : '닫기';
  $('#sc-redo').classList.toggle('hidden', app.mouseMode || !app.started);
  closeAllPanels();
  open($('#panel-sepcheck'));
}

/**
 * 시작 준비가 끝나면: 바로 게임으로 가지 않고 모드 창을 연다 (게임 종류·시간 선택). 고른 뒤 원 안 안내가 이어진다.
 * 이때 퍽은 마지막 표적(바닥 모서리) 자리에 있어 커서가 모서리 카드(아케이드 등) 위에 놓이므로,
 * 창이 열릴 때 퍽이 올라가 있던 칸은 한 번 벗어난 뒤에야 고른다 (updateModeChoice blocked). 가운데 원은 2026-12-22 에 뺐다 (화면 가운데를 가려서)
 */
function openModeAfterStart() {
  app.afterStart = true;
  if (isNewbie()) deckToLast(); // 처음 온 사람은 아케이드가 있는 카드부터 (가장 쉽다)
  const nx = loadNext(), at = nx ? ABILITIES.findIndex((a) => nx.id in a.games) : -1;
  if (at >= 0) app.deckIdx = at; // 골라 둔 게임이 있는 카드부터
  renderModeList();
  open(els.panelMode);
  // 다시 온 화면의 '오늘의 연습 시작'으로 카메라를 켰으면 게임 고르기 대신 바로 연습 (몸풀기부터)
  const min = app.pendingPractice, one = findMode(app.pendingGame); app.pendingPractice = app.pendingGame = null;
  if (min) startPractice(min);
  else if (one) pickSingleGame(one); // '내가 고른 게임'으로 카메라를 켰으면 고르기 창 없이 그 게임으로
}

// =============== 카메라 ===============
/**
 * 이 기기에 지난 준비(바닥, 퍽, 스틱 등록)가 저장돼 있나 (2026-12-20 부모 준비 모드):
 * 있으면 시작 화면의 주 단추가 '지난 준비로 시작'이 되고, 카메라를 켜면 퍽을 몇 초 움직여 보는 확인만 한다
 */
function hasSavedSetup() {
  return settings.puckModel?.area > 0 && !!settings.stickModel && (settings.floorMode !== 'manual' || !!settings.manualQuad);
}
/**
 * 시작 화면 (2026-12-21): 처음 온 기기는 두 갈래 카드(이 기기 카메라, 다른 기기 카메라),
 * 카메라 준비가 저장되고 한 판이라도 마친 기기는 다시 온 화면(#sp-back: 환영 띠, 오늘의 연습, 미션, 이번 주)
 */
function splashIsBack() {
  if (ITCH) return false;
  try { return hasSavedSetup() && (!!localStorage.getItem('puck-trainer.first-done') || loadDaily().days.length > 0); } catch { return false; } // 카메라 준비는 기기의 것: 이 사람은 처음이어도 형제가 해 둔 준비로
}
function paintSplashStart() {
  setCameraText('이 기기 카메라로 시작');
  paintStartJersey();
  const back = splashIsBack();
  $('#splash').classList.toggle('is-back', back);
  $('.ready').classList.toggle('hidden', back);
  $('#sp-back').classList.toggle('hidden', !back);
  if (back) paintSplashBack();
}
/** 다시 온 화면 채우기: 이름(회원), 연습 길이 넷, 미션 3개, 이번 주 도장 */
function paintSplashBack() {
  const me = app.account?.current?.();
  const hello = $('#back-hello');
  // 별명은 번역하지 않게 data-ugc 로 두고, 문장은 지금 언어로 직접 바꿔 넣는다
  hello.toggleAttribute('data-ugc', !!me?.nick);
  hello.textContent = me?.nick ? tr('{0} 선수, 어서 와요').replace('{0}', me.nick) : '다시 와서 반가워요';
  if (!app.backMin || !PLAN_LENGTHS.includes(app.backMin)) app.backMin = defaultMinutes(myAgeGroup());
  const mins = $('#back-mins');
  mins.innerHTML = PLAN_LENGTHS.map((m) => `<button type="button" role="radio" aria-checked="${m === app.backMin}" data-min="${m}">${m}분</button>`).join('');
  const weak = planWeakest();
  $('#back-plan-note').textContent = `코스 ${planCourses(planFor(app.backMin, weak, courseEst))}개`;
  const d = loadDaily(), n = d.done.filter(Boolean).length;
  $('#back-mis-n').textContent = `${n} / 3`;
  $('#back-missions').innerHTML = d.list.map((id, i) => `<li class="${d.done[i] ? 'done' : ''}"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span>${esc(MISSIONS[id]?.text || '')}</span></li>`).join('');
  const s = weekSummary(loadWeekLog()), got = Math.min(s.stamps, s.goal), left = s.goal - s.stamps;
  $('#back-goal').textContent = `주 ${s.goal}번`;
  $('#back-stamps').innerHTML = Array.from({ length: s.goal }, (_, i) => `<li class="${i < got ? 'on' : ''}"></li>`).join('');
  $('#back-week-msg').textContent = left > 0 ? `${left}번 더 하면 이번 주 목표 달성!` : '이번 주 목표 달성!';
  // 지난번 끝낼 때 아이가 고른 게임: 있으면 맨 위에 (2026-12-24)
  const nx = findMode(loadNext()?.id);
  $('#sp-back').classList.toggle('has-next', !!nx); // 노란 주 단추는 화면에 하나: 고른 게임이 있으면 그것
  $('#back-pick').classList.toggle('hidden', !nx);
  if (nx) $('#btn-back-next').innerHTML = `${drillSvg(nx.id)}<span><small>내가 고른 게임</small>${esc(nx.name)}</span><svg class="sp-ic" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24"/><path class="fill" d="M19 15l14 9-14 9z"/></svg>`;
  const t = touchTotal();
  $('#back-touch').innerHTML = t ? touchWay(t) : '';
  if (me && app.acct?.uid !== me.id) Promise.all([app.account.getActivity?.(), roomSoon()]).then(([act]) => { if (noteAccount(me.id, act) && !app.started) { paintStartJersey(); paintSplashBack(); } }).catch(() => {}); // 회원은 계정에 쌓인 수로
}
function bindSplashBack() {
  $('#back-mins').addEventListener('click', (e) => {
    const b = e.target.closest('[data-min]'); if (!b) return;
    app.backMin = Number(b.dataset.min); paintSplashBack();
    $(`#back-mins [data-min="${app.backMin}"]`)?.focus({ preventScroll: true });
  });
  // 앞서 눌렀지만 카메라가 안 켜져 남은 예약은 지우고 이번에 누른 것만
  const want = (min = null, game = null) => { app.pendingPractice = min; app.pendingGame = game; };
  $('#btn-back-practice').addEventListener('click', () => { want(app.backMin || defaultMinutes(myAgeGroup())); startCamera(true); });
  for (const id of ['#btn-back-game', '#btn-back-other']) $(id).addEventListener('click', () => { want(); startCamera(true); });
  $('#btn-back-next').addEventListener('click', () => { const nx = loadNext(); want(null, nx?.id); if (nx) track('next_start', { mode: nx.id, days: daysSince(nx.day) }); startCamera(true); });
  $('#btn-back-remote').addEventListener('click', () => { want(); openRemote(); });
  $('#btn-back-trial').addEventListener('click', () => { want(); enterFullscreen(); startMouse(); });
}
/** 카메라 단추의 글만 바꾼다 (그림은 그대로) */
function setCameraText(t) { els.btnCamera.querySelector('.t').textContent = t; }
/** 지난 준비 확인: 퍽이 잘 보이며 바닥 폭의 0.6배쯤 움직이면 끝. 12초 안에 안 되면 처음부터 준비로 */
const QUICK_MOVE = 0.6, QUICK_MAX_S = 12;
function updateQuickCheck(dt) {
  const q = app.quick; if (!q) return;
  app.calib.active = false; app.idleHold = 0;
  q.t += dt;
  const seen = tracker.state === 'tracked' && !!tracker.pos;
  if (seen) { q.seen += dt; if (q.last) q.dist += Math.min(0.2, Math.hypot(tracker.pos.x - q.last.x, tracker.pos.y - q.last.y)); q.last = { x: tracker.pos.x, y: tracker.pos.y }; }
  else q.last = null;
  const pct = Math.min(100, Math.round((q.dist / QUICK_MOVE) * 100));
  const el = $('#quick-pct'); if (el.textContent !== `${pct}%`) el.textContent = `${pct}%`;
  const hint = !seen && q.t > 2 ? '퍽이 안 보여요. 퍽을 바닥 가운데에 놓아 보세요' : '퍽을 좌우로 움직여 보세요';
  if ($('#quick-hint').textContent !== hint) $('#quick-hint').textContent = hint;
  if (q.dist >= QUICK_MOVE && q.seen / q.t >= 0.6) { sfx.target(); endQuickCheck(true); return; }
  if (q.t >= QUICK_MAX_S) {
    app.quick = null;
    track('quick_check', { ok: 0 });
    beginAreaSetup();
    toast('지난번과 달라진 것 같아요. 바닥부터 다시 맞춰요', 6000);
  }
}
function endQuickCheck(ok) {
  if (!app.quick) return;
  app.quick = null;
  track('quick_check', { ok: ok ? 1 : 0 });
  quietCalibReset(); setSetup(null);
  openModeAfterStart();
  if (ok && modeIsOpen()) toast('준비 확인 끝. 게임을 고르세요', 4000);
}
/**
 * 준비를 막 마쳤다: 처음이든 다시 온 날이든 게임 고르기 창으로 (2026-12-23 운영자 결정: 바로 아케이드로 들어가지 말고,
 * 원하는 게임이나 코스를 고르는 곳임을 알려 준다). msg: 카메라 위치와 자동 맞춤 결과
 */
function showHandoff(msg) {
  openModeAfterStart();
  toast('준비 끝! 하고 싶은 게임이나 코스를 골라요', 5000);
  if (msg) setTimeout(() => { if (!game.running) toast(msg, 6000); }, 5200);
}
async function startCamera(quick = false) {
  if (app.starting || app.started) return; // 두 번 눌러도 한 번만
  app.starting = true;
  sfx.unlock();
  sfx.enabled = settings.sound;
  els.btnCamera.disabled = true;
  setCameraText('카메라 연결 중…');
  try {
    await startStream();
    if (app.started) { camera.stop(); return; } // 허용을 기다리는 동안 '카메라 없이'로 이미 시작했다
    await populateCameras();
    track('camera_start');
    els.splash.classList.add('hidden');
    $('#splash-diag').classList.add('hidden');
    app.started = true;
    app.startedAt = clockNow();
    noteAttendance();
    requestWakeLock();
    requestAnimationFrame(loop);
    if (quick === true) { app.quick = { t: 0, seen: 0, dist: 0, last: null }; setSetup('quick'); } // 다시 온 날: 저장된 준비로 몇 초 확인만
    else setSetup('area-wait'); // 첫 영상이 들어오면 1/3 영역 설정부터 (loop 에서 시작)
    if (document.documentElement.requestFullscreen && !navigator.standalone) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  } catch (err) {
    console.error(err);
    track('camera_error', { error: String(err?.name || 'Error').slice(0, 40) });
    showSplashError(describeCameraError(err));
    els.btnCamera.disabled = false;
    setCameraText('다시 시도');
    app.cameraFailed = true; refreshMouseButton(); // 카메라가 안 되면 카메라 없이 해 보는 길
    await showCameraDiagnostics(err);
  } finally { app.starting = false; }
}

/** 카메라 실패 진단: 감지된 장치 목록 + 선택 재시도. 환경 정보는 화면에 안 보이고 '진단 정보 복사'로만 (카메라가 하나도 없으면 상자째 숨김) */
async function showCameraDiagnostics(err) {
  const box = $('#splash-diag'), sel = $('#diag-camera'), info = $('#diag-info');
  let devices = [];
  try { devices = await camera.listDevices(); } catch { /* ignore */ }
  box.classList.toggle('hidden', !devices.length);
  info.classList.add('hidden');
  sel.innerHTML = '<option value="">자동 선택</option>';
  devices.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || `카메라 ${i + 1} (권한 허용 후 이름 표시)`; sel.appendChild(o); });
  if (settings.cameraId && devices.some((d) => d.deviceId === settings.cameraId)) sel.value = settings.cameraId;
  let permission = '알 수 없음';
  try { if (navigator.permissions?.query) permission = (await navigator.permissions.query({ name: 'camera' })).state; } catch { /* 미지원 */ }
  const lines = [
    `오류: ${err?.name || 'Error'} ${err?.message || ''}`,
    `시도 기록: ${(camera.attemptLog || []).join(' | ') || '-'}`,
    `카메라 권한 상태: ${permission}`,
    `감지된 카메라: ${devices.length}개${devices.length ? ' - ' + devices.map((d) => d.label || '(이름 숨김)').join(', ') : ''}`,
    `보안 컨텍스트(HTTPS): ${window.isSecureContext}`,
    `브라우저: ${navigator.userAgent}`,
  ];
  info.textContent = lines.join('\n');
  if (!sel.dataset.bound) {
    sel.dataset.bound = '1';
    $('#btn-retry-camera').addEventListener('click', () => { settings.cameraId = sel.value; persist(); els.splashError.classList.add('hidden'); startCamera(); });
    $('#btn-copy-diag').addEventListener('click', async () => { try { await navigator.clipboard.writeText(info.textContent); toast('진단 정보를 복사했습니다'); } catch { info.classList.remove('hidden'); toast('복사 실패: 아래 내용을 직접 선택해 복사하세요'); } });
  }
}

async function flipCamera() {
  if (app.mouseMode) { toast('체험 모드에서는 카메라를 쓰지 않아요'); return; }
  if (app.remoteMode) { remote?.host.send({ t: 'flip' }); toast('휴대폰 카메라를 전환합니다'); return; }
  if (game.running) game.stop('manual');
  settings.facing = settings.facing === 'user' ? 'environment' : 'user';
  settings.cameraId = '';
  settings.mirror = settings.facing === 'user'; // 전면은 거울, 후면은 그대로
  $('#set-mirror').checked = settings.mirror;
  persist();
  try {
    await startStream();
    await populateCameras();
    toast(settings.facing === 'user' ? '전면 카메라 (거울 모드)' : '후면 카메라');
  } catch (err) { toast(describeCameraError(err)); }
}

async function requestWakeLock() {
  // 휴대폰 화면 꺼짐 방지 (지원 브라우저만)
  try {
    if (!('wakeLock' in navigator)) return;
    if (app.wakeLock && !app.wakeLock.released) return;
    app.wakeLock = await navigator.wakeLock.request('screen');
  } catch { /* 저전력 모드 등에서 거부될 수 있음 */ }
}

async function startStream() {
  const got = await camera.start(settings.cameraId, settings.facing, startRate());
  if (!got) return; // 그사이 다른 카메라를 골랐다
  const { width, height, facing } = got;
  camRateAuto.reset(); markDarkRate();
  if (facing === 'user' || facing === 'environment') settings.facing = facing;
  const track = camera.stream.getVideoTracks()[0];
  track.addEventListener('ended', () => { app.cameraLost = true; toast('카메라 연결이 끊겼습니다. 설정에서 카메라를 다시 선택하세요.', 6000); if (game.running) game.stop('manual'); });
  app.cameraLost = false;
  app.lastFrameAt = clockNow();
  newSource(width, height);
  vision.floorAuto = null;
  applyMirror();
  layout();
}

async function populateCameras() {
  const devices = await camera.listDevices();
  els.selCamera.innerHTML = '';
  const def = document.createElement('option');
  def.value = ''; def.textContent = matchMedia('(pointer: coarse)').matches ? '기본(후면)' : '기본 카메라';
  els.selCamera.appendChild(def);
  devices.forEach((d, i) => {
    const o = document.createElement('option');
    o.value = d.deviceId; o.textContent = d.label || `카메라 ${i + 1}`;
    els.selCamera.appendChild(o);
  });
  els.selCamera.value = settings.cameraId && devices.some((d) => d.deviceId === settings.cameraId) ? settings.cameraId : '';
}

function layout() {
  const rect = els.view.getBoundingClientRect();
  renderer.resize(rect.width, rect.height);
  if (rect.width > 0) {
    game.arcade.aspect = rect.height / rect.width;
    // 퍽 피하기 평면: 상단 HUD가 가리는 만큼 경기장을 내리고, 그 비율을 게임 판정에 전달
    const hud = $('#hud').getBoundingClientRect();
    renderer.topInset = clamp((hud.bottom - rect.top) / rect.height, 0, 0.4);
    const f = dodgeField(renderer.canvas.width, renderer.canvas.height, renderer.topInset);
    game.plane = { A: f.h / f.w, flip: depthFlip() };
    // 자유 연습 코스 편집 영역(DOM)을 캔버스의 평면 경기장에 맞춤
    const cw = renderer.canvas.width, chh = renderer.canvas.height, cf = $('#course-field');
    cf.style.left = `${(f.x / cw) * 100}%`; cf.style.top = `${(f.y / chh) * 100}%`;
    cf.style.width = `${(f.w / cw) * 100}%`; cf.style.height = `${(f.h / chh) * 100}%`;
    game.course.reach = Math.max(0.04, 22 / Math.max(1, f.w / renderer.dpr)); // 화면상 최소 22px
  }
  els.debug.width = vision.PW; els.debug.height = vision.PH;
  positionHandles();
}

function applyMirror() {
  vision.mirror = settings.mirror;
  els.view.classList.toggle('mirror', settings.mirror);
}

/** 들어온 카메라 프레임 하나 인식: 걸린 시간(ms, 부드럽게 평균)과 초당 처리 프레임(fps)을 화면 칩에 보이려고 잰다 */
function processFrame(video) {
  const t0 = performance.now();
  const r = vision.process(video, settings);
  const ms = performance.now() - t0;
  app.procMs = app.procMs ? app.procMs + (ms - app.procMs) * 0.1 : ms;
  countFrame();
  return r;
}

/** 초당 처리 프레임 수: 1초마다 그동안 처리한 프레임 수 (게임 시계가 아닌 실제 시간으로 — 설정 창이 열려 멈춘 동안에도) */
function countFrame() {
  const t = performance.now();
  app.frames++;
  if (t - app.fpsAt >= 1000) {
    // 1.5초 안쪽 구간만 '이 기기가 따라가는 속도'로 믿는다 (창이 열려 멈췄던 구간 제외)
    app.fpsFresh = t - app.fpsAt < 1500;
    app.fps = t - app.fpsAt < 2000 ? Math.round((app.frames * 1000) / (t - app.fpsAt)) : app.frames;
    app.frames = 0; app.fpsAt = t;
  }
}

/** '카메라 프레임' 설정 적용: 직접 연결 카메라는 바로 바꾸고, 휴대폰 카메라 연결이면 휴대폰에 알린다 (휴대폰이 Wi-Fi 상태를 보고 정함) */
function applyCamRate() {
  camRateAuto.reset(); markDarkRate();
  app.fpsFresh = false;
  if (app.remoteMode) remote?.host.send({ t: 'rate', mode: settings.camRate });
  else if (!app.mouseMode) camera.setFrameRate(startRate());
}

/** 카메라를 켤 때 fps: '30' 고정이거나, 자동인데 지난 3/3 에서 어둡고 자글거렸으면(camDark) 30, 아니면 60 */
const startRate = () => (settings.camRate === '30' || (settings.camRate === 'auto' && settings.camDark) ? 30 : 60);
/** 자동인데 어두워서 30 으로 시작했으면 자동 낮춤 상태로 (60 으로 다시 올리지 않고, 안내도 '어두워서') */
function markDarkRate() {
  if (settings.camRate === 'auto' && settings.camDark) { camRateAuto.target = 30; camRateAuto.lowered = true; camRateAuto.dark = true; }
}

/** 자동: 1초마다 이 기기가 카메라 프레임을 따라가는지 보고, 60을 다 인식하지 못하면 카메라를 30으로 (게임 중 화면만 볼 때 — 설정 창 미리보기는 빼고) */
function autoCameraRate(now) {
  if (!app.fpsFresh) return;
  app.fpsFresh = false;
  if (settings.camRate !== 'auto' || app.remoteMode || app.mouseMode) return;
  const next = camRateAuto.update(now, camera.frameRate(), app.fps);
  if (next) camera.setFrameRate(next);
}

/** 화면 칩: '58 fps · 3.1ms' + 마우스를 올리면 카메라가 보내는 fps, 영역을 읽는 해상도 */
function fpsChipText() {
  if (app.frozenWarned || app.cameraLost) return '영상 없음';
  if (app.mouseMode || !(app.procMs > 0)) return `${app.fps} fps`;
  return `${app.fps} fps, ${app.procMs < 10 ? app.procMs.toFixed(1) : Math.round(app.procMs)}ms`;
}

function fpsChipTitle() {
  const r = vision.roi, cam = camera.frameRate();
  const parts = [`인식 ${app.fps} fps, 프레임당 ${app.procMs ? app.procMs.toFixed(1) : '-'}ms`];
  if (app.remoteMode && app.remoteLink?.fps) parts.push(app.remoteLink.mode === 'auto' ? `휴대폰 연결 ${app.remoteLink.fps}fps (Wi-Fi 상태에 맞춰 자동)` : `휴대폰 연결 ${app.remoteLink.fps}fps (고정)`);
  else if (cam) parts.push(camRateAuto.lowered && settings.camRate === 'auto' ? (camRateAuto.dark ? `카메라 ${Math.round(cam)} fps (어둡고 자글거려 자동으로 낮춤)` : `카메라 ${Math.round(cam)} fps (이 기기에 맞춰 자동으로 낮춤)`) : `카메라 ${Math.round(cam)} fps`);
  if (r) parts.push(`게임 판 ${r.W}×${r.H}px로 읽음 (×${r.sx.toFixed(2)})`);
  return parts.join('. ');
}

// =============== 메인 루프 ===============
function loop(raw) {
  if (!app.started) return;
  requestAnimationFrame(loop);
  if (toastEnd && performance.now() > toastEnd) hideToast(); // 시계가 밀려도 제때 지운다
  // 설정·운영자·보정·랭킹·로그인·커뮤니티 창이 떠 있으면 뒤의 모든 것을 멈춘다 (게임 시간·날아오는 퍽·대기 원 모두)
  if (optionPanelOpen()) {
    if (clock.pausedAt == null) { clock.pausedAt = raw; app.paused = true; pauseIdle(); updateHud(); }
    previewWhilePaused(raw - clock.offset);
    const w = v1Api(); if (w) { w.paused = true; w.covered = true; } // 새 화면 게임도 같이 멈추고, 가려져 있으니 그리기도 쉰다
    return;
  }
  flushPicker(); // 방금 닫은 창이 있으면, 뒤의 판을 그리거나 시작하기 전에 고르기 창부터
  if (clock.pausedAt != null) { clock.offset += raw - clock.pausedAt; clock.pausedAt = null; app.paused = false; }
  const now = raw - clock.offset; // 멈춘 시간을 뺀 게임 시계 (clockNow() 와 같은 기준)
  const video = els.video;
  if (app.mouseMode) stepMouse(now);
  else if (video.readyState < 2) return;

  if (video.videoWidth && (video.videoWidth !== vision.srcW || video.videoHeight !== vision.srcH)) {
    // 휴대폰 회전 등으로 영상 크기가 바뀜 (휴대폰 카메라는 연결 속도에 따라 해상도만 바뀌기도 한다 — 그때는 비율이 그대로)
    const oldAr = vision.srcW && vision.srcH ? vision.srcW / vision.srcH : null;
    vision.setSourceSize(video.videoWidth, video.videoHeight);
    els.view.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    layout();
    const ar = video.videoWidth / video.videoHeight;
    if (oldAr && (oldAr > 1) !== (ar > 1)) onOrientationFlip(oldAr, ar);
  }

  let result = app.lastVision;
  if (!app.mouseMode && video.currentTime !== app.lastVideoTime) {
    app.lastVideoTime = video.currentTime;
    app.lastFrameAt = now;
    // 연결이 끊긴 뒤 늦게 들어온 마지막 프레임으로 '끊겼습니다' 안내를 덮지 않게 (다시 이어지면 따로 알림)
    if (app.frozenWarned) { app.frozenWarned = false; if (!app.cameraLost) toast('카메라 영상이 다시 들어옵니다'); }
    result = processFrame(video);
    app.lastVision = result;
    if (app.setup) watchHand(video);
    autoCameraRate(performance.now());

    // 조작 대상(퍽 또는 스틱 블레이드) 측정값 -> 정규화 바닥 좌표
    result.blade = secondEye.look(vision, result, settings, now); // 새로 읽은 스틱 날 (blade.js). 못 쓰는 테이프 색이면 null 이고 result.stick 을 쓴다
    const m = result.floor.mapping;
    const toUV = (obj) => {
      if (!m || !obj) return null;
      const [u, v] = m.toUV(obj.x, obj.y);
      return u > -0.05 && u < 1.05 && v > -0.05 && v < 1.05 ? { u: clamp(u, 0, 1), v: clamp(v, 0, 1) } : null;
    };
    let meas;
    if (settings.controller === 'stick') meas = toUV(result.blade || result.stick);
    else if (settings.stickModel) {
      // 스틱이 지정돼 있으면: 블레이드 바로 옆에서 퍽이 사라졌을 때(스틱에 가림) 잠시 블레이드 자리로 퍽을 잇는다.
      // 애매한 조각(가늘고 긴 샤프트 토막 등)이 블레이드 + 간격 자리에서 멀면 퍽으로 보지 않는다 (occlusion.js BRIDGE_TRUST)
      const pu = toUV(result.puck);
      if (pu && result.puck.doubtful) pu.doubtful = true;
      meas = stickBridge.step(pu, toUV(result.stick), now);
      if (meas?.bridged && m) { const [bx, by] = m.toPx(meas.u, meas.v); vision.holdPuckAt(bx, by); }
    } else {
      meas = toUV(result.puck);
      if (meas && result.puck.doubtful) meas.doubtful = true; // 애매한 조각: 자리로는 쓰되 '확실한 자리'(감점 판정)로는 세지 않는다
    }
    if (meas && !meas.bridged && result.puck?.switched) meas.switched = true; // 갈아탄 프레임: 확실한 자리는 잠깐 미룬다 (tracker.js)
    tracker.update(meas, now);
    const te = performance.now();
    puckView = settings.controller === 'stick' ? tracker : secondEye.step(vision, result, settings, tracker, now);
    app.procMs += (performance.now() - te + (secondEye.shot?.ms || 0)) * 0.1; // 화면 칩의 '프레임당 ms' 에 함께 (processFrame 과 같은 평균)
    // 인식 기록(숫자)·운영자 녹화 — 카메라 프레임마다, 게임 중에만. 기록이 실패해도 게임은 그대로 (한 번만 알림)
    if (game.running) { try { recordFrame(now, video, result, meas); } catch (e) { if (!app.recErr) { app.recErr = true; console.warn('vision log', e); } } }

  }
  if (!result) return;
  // 시작 준비: 첫 영상이 들어오면 바로 바닥 맞추기. 0.7초 기다리는 동안 얼굴 위에 '너무 커요. 카메라에서 더 멀리'가 떴다 (2026-12-27)
  if (app.setup === 'area-wait') beginAreaSetup();
  // 영상이 2초 넘게 멈추면 경고 (카메라 점유·절전 등)
  if (!app.mouseMode && !app.frozenWarned && !app.cameraLost && now - app.lastFrameAt > 2000) {
    app.frozenWarned = true;
    toast('카메라 영상이 멈췄습니다. 다른 앱이 카메라를 쓰고 있거나 화면이 가려졌을 수 있습니다.', 5000);
    if (game.running) game.stop('manual');
  }

  const dt = app.lastLoop ? Math.min(0.1, (now - app.lastLoop) / 1000) : 1 / 60;
  app.lastLoop = now;
  game.update(dt, puckView, now);
  updateCourseUI();
  const modeOpen = !els.panelMode.classList.contains('hidden');
  if (!modeOpen && app.modePick) { app.modePick = null; $('#mode-cursor').classList.add('hidden'); }
  if (app.calib.manual) updateAutoCalibration(dt);
  else if (app.setup === 'test') updateSetupTest(dt, now);
  else if (app.setup === 'quick') updateQuickCheck(dt);
  else if (!els.panelCommunity.classList.contains('hidden')) pauseIdle(); // 글을 읽고 쓰는 동안은 핸즈프리 시작을 멈춘다
  else if ([els.panelBreak, els.panelWeek, els.panelFinish].some((x) => !x.classList.contains('hidden'))) pauseIdle(); // 쉬는 화면, 주간 한 장, 넘기기 한 장: 퍽으로 시작하지 않는다
  else if (!els.panelResult.classList.contains('hidden')) updateResultChoice(dt);
  else if (modeOpen) updateModeChoice(dt);
  else if (game.mode.id === 'free' && !game.running && app.started && !app.areaEditing && !app.calibTarget) updateCourseIdle(dt);
  else if (!v1Shown()) updateIdleCircle(dt); // 새 화면 게임은 시작 원도 그 화면 안에
  else if (!v1Owns()) pauseIdle(); // 그 화면을 불러오는 동안 예전 시작 원이 보이지 않게 돌지 않도록 (2026-12-23)
  v1Frame();

  game.arcade.idleAutoStart = settings.autoStart;
  game.arcade.idleHold = app.idleHold;
  applyWash(); // 게임마다 다른 배경·퍽 투명도 규칙 (모드가 바뀌어도 바로)
  updatePuckCover(result, now);
  if (!v1Owns()) renderer.draw({ vision: result, puck: puckView, game, procSize: { PW: vision.PW, PH: vision.PH }, now, showCandidates: settings.debug && !game.running, idleHold: app.idleHold, calib: app.calib, areaEditing: app.areaEditing, areaDragging: app.cornerDrag, cover: app.cover, setupTest: app.setup === 'test' ? app.test : null, pick: app.calibTarget, areaTint: !app.mouseMode && SETUP_STEPS.has(app.setup) });
  drawTransparencyPreview(result);
  if (settings.debug && vision.debugImage) els.debug.getContext('2d').putImageData(vision.debugImage, 0, 0);

  if (now - app.hudAt > 100) { app.hudAt = now; updateHud(); updateChips(result); }
}

// =============== 새 게임 화면 (1차 완성 13개, play/v1/, 2026-12-19) ===============
// 게임 화면은 iframe 안의 시안 그대로 (three.js, 시안 규칙). 이쪽은 퍽 자리를 넘겨주고, 시작과 끝, 결과 창, 별, 랭킹을 잇는다.
// 시작: 화면 안의 파란 원에 퍽을 2초 -> 3, 2, 1 이 시작되면 startRun. 버튼으로 시작하면 바로 3, 2, 1.
const v1 = { el: null, name: '', sig: '', ptr: null };
/**
 * 세로 화면 (2026-12-20 기반): 아이패드를 세로로 세우면 화면 전체를 쓰는 게임. 지금은 아케이드 하나 (2026-12-23: 레일은 가로와 같은 길이, 위 빈 곳에는 큰 점수와 다음 별까지 막대).
 * 바닥 영역은 카메라 영상에서 정한 것이라 화면을 돌려도 다시 등록하지 않는다 (퍽 자리 u, v 는 화면 모양과 상관없음).
 * 게임 화면이 세로를 받으면 run.js 의 orient('portrait') 로 알려 주고, 판 맞춤은 각 화면의 resize (look.js place) 가 한다.
 * 새 게임을 세로로 열려면: 그 화면이 좁은 판에서도 점수판과 판이 보이는지 보고 여기에 이름을 더한다
 */
const V1_PORTRAIT = new Set(['arcade']);
const screenTall = () => innerHeight > innerWidth * 1.05;
for (const t of ['pointermove', 'pointerdown']) addEventListener(t, (e) => { v1.ptr = { x: e.clientX, y: e.clientY }; }, { passive: true }); // 눌렀을 때도: 손가락은 끌기 전까지 pointermove 가 없다
window.__v1 = v1; // 시험용
function v1Api() { try { const w = v1.el?.contentWindow?.v1; return w?.game && w.name === v1.name ? w : null; } catch { return null; } } // 게임을 바꾼 직후 예전 화면이 대답하지 않게
/** 이 판의 길이(초): 코스면 그 단계 길이, 시간이 정해진 게임이면 고른 시간, 아니면 0 (시안 길이) */
// 고른 시간 = 게임 전체 길이 (2026-12-19). 세트나 훈련을 잇는 화면(퀵 핸즈 3세트, 와이드 3훈련, 네 가지 폭 4폭)은 한 칸 길이로 나눠 넘긴다
const V1_STAGES = { quickhands: 3, wide: 3, widths: 4 };
const v1Seconds = () => (app.course || game.mode.timed ? game.playSeconds / (V1_STAGES[V1_NAME[game.mode.id]] || 1) : 0);
/** 새 화면이 지금 게임 화면을 맡는지 (퍽 등록 전, 바닥 맞추기, 등록 중에는 예전 화면) */
function v1Shown() {
  return !window.__puckNoV1 && !!V1_NAME[game.mode.id] && app.started && !app.areaEditing && !app.calibTarget && !app.calib.manual && !app.setup
    && (app.mouseMode || settings.controller === 'stick' || settings.puckModel.area > 0);
}
const v1Owns = () => v1Shown() && !!v1Api();
/** 지금 게임, 난이도, 언어의 화면 주소. hl: 게임 화면 글자 언어 (2026-12-22, src/v1-i18n.js) */
function v1Src() {
  const lv = modeLevel(game.mode.id, settings.difficulty), hl = getLang();
  const q = [lv === 'normal' ? '' : `lv=${lv}`, hl === 'en' || hl === 'ja' ? `hl=${hl}` : ''].filter(Boolean).join('&');
  return new URL(`../play/v1/${V1_NAME[game.mode.id]}/${ITCH ? 'index.html' : ''}${q ? '?' + q : ''}`, import.meta.url).href.slice(location.origin.length); // itch.io 판은 묶음 안의 주소
}
/** 새 화면이 지금 게임으로 다 준비됐는지. 아니면 시작을 미룬다: 준비 전에 시작하면 예전 엔진이 덮개 밑에서 돌아 화면이 얼거나 점수가 어긋났다 (2026-12-23) */
const v1Ready = () => v1.src === v1Src() && !!v1Api() && game.v1 && v1.sig === `${v1.name}:${v1Seconds()}`;
function v1Frame() {
  const show = v1Shown();
  if (!show) {
    paintV1Lost(false); paintV1Cover(false); setV1Tall(false);
    if (v1.el) { v1.el.hidden = true; const w = v1Api(); if (w) w.paused = true; }
    if (v1.old) { v1.old.remove(); v1.old = null; }
    v1.start = null;
    if (els.view.parentElement.classList.contains('v1-on')) els.view.parentElement.classList.remove('v1-on');
    if (!game.running) game.v1 = false;
    return;
  }
  const name = V1_NAME[game.mode.id], src = v1Src();
  if (v1.src !== src && !game.running) { // 시안 화면 불러오기 (게임이나 난이도가 바뀔 때만)
    // 2026-12-19: 게임을 바꿀 때 화면이 잠깐 꺼졌다 켜지던 것. 새 화면은 안 보이게 불러오고, 그릴 준비가 되면 앞 화면과 바꾼다
    if (v1.fresh) { v1.old?.remove(); v1.old = null; v1.el?.remove(); v1.el = null; } // 게임을 막 골랐을 때: 앞 게임을 보이지 않고 이름 덮개만 (paintV1Cover)
    else if (v1.old) { v1.el?.remove(); } // 불러오던 중에 또 바꿈: 불러오던 것을 버리고 보이던 화면은 그대로
    else if (v1.el) { v1.old = v1.el; try { const ow = v1.old.contentWindow?.v1; if (ow) ow.paused = true; } catch { /* 무시 */ } }
    v1.el = document.createElement('iframe');
    v1.el.className = 'v1-frame loading'; v1.el.title = tr('게임 화면'); v1.el.setAttribute('aria-hidden', 'true'); v1.el.tabIndex = -1;
    v1.el.addEventListener('load', () => { v1.sig = ''; }); // 새로 불러온 화면에는 시간을 다시 알려 준다
    els.view.appendChild(v1.el);
    v1.src = src; v1.name = name; v1.sig = ''; v1.el.src = src; game.v1 = false; v1.seen = 0; v1.loadAt = performance.now();
  }
  v1.fresh = false;
  v1.el.hidden = false; if (v1.old) v1.old.hidden = false;
  paintV1Cover(!v1.old && v1.el.classList.contains('loading'));
  setV1Tall(V1_PORTRAIT.has(name) && screenTall()); // 세로로 돌리면 바로 (판 맞춤은 화면 안에서)
  if (!els.view.parentElement.classList.contains('v1-on')) els.view.parentElement.classList.add('v1-on'); // 장면마다 헛쓰기를 하지 않게
  // 게임판은 아래 단추 줄 위에 (2026-12-19: 단추 줄이 판 아래쪽을 가렸다). 게임 중에도 같은 높이라 판 크기가 바뀌지 않는다. 낮은 가로 화면(휴대폰)은 판을 키우려고 전처럼 겹친다
  const bar = innerWidth > innerHeight && innerHeight < 600 ? 0 : game.running ? v1.bar || 0 : (v1.ctl ||= $('#controls')).offsetHeight;
  if (bar !== v1.bar) { v1.bar = bar; els.view.style.setProperty('--v1-bar', `${bar}px`); }
  const w = v1Api();
  if (!w) return;
  const panelsOpen = ![els.panelMode, els.panelResult, els.panelBreak, els.panelWeek, els.panelFinish, els.panelCommunity].every((x) => x.classList.contains('hidden'));
  w.covered = panelsOpen && !game.running; // 창이 덮고 있으면 두어 장만 그리고 쉰다 (play/v1/common/boot.js)
  if (v1.el.classList.contains('loading') && ++v1.seen > 3) { v1.el.classList.remove('loading'); if (v1.old) { v1.old.remove(); v1.old = null; } } // 몇 장 그린 뒤에 보이기
  if (!game.running) game.v1 = true; // 판 도중에는 바꾸지 않는다
  if (v1.orientSent !== `${name}:${v1.tall}:${v1.src}`) { v1.orientSent = `${name}:${v1.tall}:${v1.src}`; w.orient?.(v1.tall ? 'portrait' : 'landscape'); }
  if (!v1.soundSet || v1.soundSet !== `${name}:${settings.sound}`) { v1.soundSet = `${name}:${settings.sound}`; w.sound(!!settings.sound); }
  const sec = v1Seconds(), sig = `${name}:${sec}`;
  const ph = w.game.phase;
  const resultOpen = !els.panelResult.classList.contains('hidden');
  // 새 판 준비: 모드나 길이가 바뀌었거나, 판이 끝났거나 그만둔 뒤
  if (!game.running && (sig !== v1.sig || (ph !== 'ready' && ph !== 'count' && !(ph === 'end' && resultOpen)))) { w.ready(sec); v1.sig = sig; } // count = 시작 원에서 다 기다림 (아래에서 시작)
  w.paused = !!(game.running && game.lostPaused);
  w.hand?.(!app.mouseMode ? '' : mouse.touch ? 'touch' : 'mouse'); // 체험: 안내 카드의 시작 글을 손가락, 마우스에 맞게
  w.alpha?.(renderer.puckAlpha); // 내 퍽 투명도: 막대를 움직이면 바로. 100%면 기다리는 동안에도 하나도 안 보인다 (2026-12-22 운영자: 감으로. 시작 원은 퍽이 들어오면 차오른다)
  paintV1Lost(game.running && game.lostPaused);
  // 퍽 자리: 실제 게임과 같은 앞뒤 방향 (v: 먼 쪽 0, 내 쪽 1)
  const p = puckView.pos; // 두 번째 눈까지 확인한 최종 자리 (2026-12-22: 12/19 새 화면을 넣을 때 1차 추적기의 tracker.pos 를 이어, 바로잡은 자리가 게임에 안 갔다)
  if (app.mouseMode && v1.ptr) { const r = v1.el.getBoundingClientRect(); w.point(v1.ptr.x - r.left, v1.ptr.y - r.top); } // 체험: 마우스가 가리키는 판 자리
  else if (p) {
    // 새 화면은 모두 먼 쪽이 위: 카메라 쪽으로 밀면 위로 (설정 '위아래 반대로'면 반대). 2026-12-20: 좁은 왕복, 네 가지 폭, 좁게 넓게는
    // 예전 엔진('wide' 종류, 밀면 아래로)의 방향을 그대로 받아 위아래가 거꾸로 움직였다
    const flip = game.mode.id === 'arcade' ? game.arcade.flipY : !settings.reverseDepth;
    w.aim(p.x, flip ? 1 - p.y : p.y);
  } else w.game.idle = 0;
  if (!game.running) {
    const late = v1.start; v1.start = null; // 화면을 기다리던 시작 (그사이 다른 게임을 골랐거나 창을 열었으면 버린다)
    if (late && late.mode === game.mode.id && !panelsOpen) { startRun(late.opts); if (game.running) return; }
    if (w.game.phase === 'count' && !panelsOpen) { // 화면 안 시작 원에서 2초: 실제 게임도 시작 (3, 2, 1 은 화면이 센다)
      startRun({ handsFree: true });
      if (!game.running) w.ready(sec);
    } else if (w.game.phase === 'count') w.ready(sec);
    return;
  }
  if (w.game.phase === 'ready') { w.game.phase = 'count'; w.game.t = 0; } // 시작 단추로 시작
  if (w.game.phase === 'end') { game.v1Result = w.result(); game.stop('time'); }
}
/** 고른 게임을 불러오는 동안의 덮개: 앞 게임이 잠깐 보이지 않게 고른 게임 이름만 (2026-12-20) */
function paintV1Cover(on) {
  let el = v1.cover;
  if (!on) { if (el && !el.hidden) el.hidden = true; return; }
  if (!el) { el = v1.cover = document.createElement('div'); el.className = 'v1-cover'; el.innerHTML = '<b></b>'; }
  if (el.parentElement !== els.view) els.view.appendChild(el);
  const name = game.mode.name, b = el.firstElementChild;
  // 12초가 지나도 안 뜨면 (인터넷이 끊겼거나 그래픽을 못 켬) 이름만 남겨 두지 않고 다시 불러오게
  const stuck = performance.now() - (v1.loadAt || 0) > 12000, k = `${name}:${stuck}`;
  if (el.dataset.name !== k) {
    el.dataset.name = k; b.textContent = name; el.querySelector('button')?.remove();
    if (stuck) { const r = document.createElement('button'); r.type = 'button'; r.className = 'btn btn-primary'; r.textContent = tr('다시 불러오기'); r.addEventListener('click', () => { v1.fresh = true; v1.src = ''; }); el.appendChild(r); }
  }
  el.hidden = false;
}
/** 고르기에서 게임을 고른 바로 그때: 다음 장을 그리기 전에 화면부터 바꾼다 */
function showPicked() { v1.fresh = true; v1Frame(); v1.fresh = false; }
/**
 * 퍽을 놓쳐 멈춘 동안 새 게임 화면 위에 알림 (2026-12-20: 예전 화면의 안내 글은 새 화면에 가려 게임만 멈춘 것처럼 보였다).
 * 놓친 동안: 퍽이 안 보여요, 다시 보이면: 찾았어요 (game.js _lostPauseStep 이 잠깐 기다린 뒤 이어서)
 */
function paintV1Lost(on) {
  let el = v1.lost;
  if (!on) { if (el && !el.hidden) el.hidden = true; return; }
  if (!el) {
    el = v1.lost = document.createElement('div');
    el.className = 'v1-lost'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'assertive');
    el.innerHTML = '<b></b><span></span>';
  }
  if (el.parentElement !== els.view) els.view.appendChild(el);
  const found = !!game.lostPause && game.lostPause.ready > 0;
  const head = found ? tr('찾았어요! 다시 시작해요') : tr('퍽이 안 보여요');
  const sub = found ? '' : tr('퍽을 판 안으로 가져오면 바로 이어서 해요');
  if (el.dataset.k !== head) { el.dataset.k = head; el.querySelector('b').textContent = head; el.querySelector('span').textContent = sub; el.classList.toggle('found', found); }
  el.hidden = false;
}
/** 세로 판 켜고 끄기: 무대에 v1-tall 을 달면 .view 가 4:3 대신 화면 전체를 쓴다 (style.css). 바뀔 때만 배치를 다시 잰다 */
function setV1Tall(on) {
  on = !!on;
  if (v1.tall === on) return;
  v1.tall = on;
  els.view.parentElement.classList.toggle('v1-tall', on);
  requestAnimationFrame(() => layout());
}
/** 그만둘 때 (중지 단추): 지금까지의 점수 */
function v1StopResult() { const w = v1Api(); if (game.v1 && w) game.v1Result = w.result(); }

/**
 * 게임 종료 후 선택 (결과 화면이 떠 있는 동안): 퍽을 왼쪽 영역에 2초 두면 한 번 더, 오른쪽 영역에 두면 모드 선택.
 * 결과 창이 카메라를 가리므로 창 안의 트랙에 퍽의 좌우 위치를 점으로 보여준다.
 */
/** 체험(마우스·터치) 한 프레임: 포인터 -> 추적 좌표 -> Tracker (커서가 화면 밖이거나 손가락을 떼도 마지막 자리를 유지) */
function stepMouse(now) {
  let meas = null;
  // 마우스 모드도 카메라와 같이 네 모서리로 정한 바닥을 쓴다 (게임은 모두 평면 경기장이라 맵이 비틀리지 않음).
  // 바닥은 대기 화면의 퍽 등록·시작 원 자리(영역 가운데)와 영역 편집 격자에 쓰인다
  const q = settings.floorMode === 'manual' && settings.manualQuad ? settings.manualQuad : null;
  const floorMap = q ? makeFloorMapping(q.map(([u, v]) => [u * vision.PW, v * vision.PH])) : null;
  if (mouse.has) {
    meas = pointerToUV(mouse.x, mouse.y, {
      floorMap, PW: vision.PW, PH: vision.PH,
      view: els.view, canvas: renderer.canvas, game, topInset: renderer.topInset, cursorFlip: !settings.reverseDepth,
      // 퀵 핸즈 화면: 내 퍽을 영상 속 퍽과 위아래 반대 자리에 그리므로 커서도 그 자리로 (대기 중 가운데 원은 진짜 자리)
      puckFlip: renderer.view === 'floor' && FLOOR_FLIP_MODES.has(game.mode.id) && game.plane.flip,
      modeList: pickArea(), modeOpen: !els.panelMode.classList.contains('hidden'),
      choiceTrack: $('#choice-track'), resultOpen: !els.panelResult.classList.contains('hidden'),
    });
  }
  app.lastVision = mouseVisionResult(vision.PW, vision.PH, meas, floorMap);
  vision.useArea(app.lastVision.floor.mapping, { area: 0, widthM: settings.floorWidthM }); // 마우스: 등록된 퍽 크기 대신 영역 폭으로
  app.lastFrameAt = now;
  countFrame();
  // 마우스는 튀지 않으므로 이상치 게이트를 거치지 않게 매 프레임 새로 획득한 것처럼 넣는다
  if (meas && tracker.pos) {
    const dt = tracker.lastTime ? Math.max(1e-3, Math.min(0.1, (now - tracker.lastTime) / 1000)) : 1 / 60;
    const dx = meas.u - tracker.pos.x, dy = meas.v - tracker.pos.y;
    tracker.vel = { x: dx / dt, y: dy / dt };
    tracker.pos = { x: meas.u - tracker.vel.x * dt, y: meas.v - tracker.vel.y * dt };
  }
  tracker.update(meas, now); puckView = tracker;
}

/**
 * 퍽 투명도: 플레이 중 카메라 영상에 비치는 진짜 퍽을 둘레 바닥색으로 덮는다 (투명도 100% = 완전히 가림).
 * 검출이 잠깐 끊겨도(스틱에 가림·흔들림) 예측 위치로 0.6초 동안 계속 덮는다.
 */
function updatePuckCover(result, now, force = false) {
  const pa = renderer.puckAlpha;
  if ((!game.running && !force) || app.mouseMode || pa >= 0.999 || settings.controller !== 'puck') { app.cover = null; return; }
  let x = null, y = null;
  if (result.puck) { x = result.puck.x; y = result.puck.y; }
  // 멈춘 동안(설정 미리보기)은 추적기가 멈춰 있으니 그 자리로 덮지 않는다 — 검출만, 끊기면 아래 0.6초 유지
  else if (!force && tracker.pos && tracker.state !== 'lost' && result.floor?.mapping) [x, y] = result.floor.mapping.toPx(tracker.pos.x, tracker.pos.y);
  const prev = app.cover;
  if (x == null) { if (!(prev && now - prev.at < 600)) app.cover = null; else prev.alpha = 1 - pa; return; }
  const area = result.puck?.area || settings.puckModel.area || 40;
  const r = Math.max(3, Math.sqrt(area / Math.PI));
  const ring = vision.ringColor(x, y, r * 2.2, r * 3.4);
  const rgb = !ring ? prev?.rgb || { r: 236, g: 233, b: 226 }
    : prev ? { r: prev.rgb.r + (ring.r - prev.rgb.r) * 0.3, g: prev.rgb.g + (ring.g - prev.rgb.g) * 0.3, b: prev.rgb.b + (ring.b - prev.rgb.b) * 0.3 } : ring;
  app.cover = { x, y, r: prev ? Math.max(r, prev.r * 0.92) : r, rgb, alpha: 1 - pa, at: now };
}

function pauseIdle() {
  const c = app.calib; c.active = false; c.hold = 0; app.idleHold = 0; autoCal.reset();
  $('#btn-replace-puck').classList.add('hidden');
  app.courseDwell = null;
}

function updateResultChoice(dt) {
  const c = app.calib; c.active = false; c.hold = 0; app.idleHold = 0; autoCal.reset();
  $('#btn-replace-puck').classList.add('hidden');
  const ch = app.choice;
  // 중지 버튼으로 멈춘 결과는 퍽으로 고르지 않는다 (멈추자마자 다시 시작되는 일 방지) — 버튼만
  const enabled = settings.autoStart && !ch.manual && !(app.mouseMode && mouse.touch); // 손가락 체험은 단추로만 (손을 뗀 자리가 저절로 고르지 않게)
  $('#choice-track').classList.toggle('hidden', !enabled);
  $('#result-choice').classList.toggle('no-puck', !enabled);
  const tracked = enabled && tracker.state === 'tracked' && !!tracker.pos;
  const u = tracker.pos ? tracker.pos.x : null;
  // 결과가 뜰 때 퍽이 있던 쪽은 한 번 벗어났다가 와야 센다 (게임이 끝난 자리에 퍽이 있어 저절로 고르는 일 방지)
  const armed = performance.now() >= ch.armAt;
  const raw = tracked && u !== null ? choiceSide(u) : null;
  if (ch.blocked === undefined) ch.blocked = raw; // 결과가 뜬 첫 프레임의 자리 (1.5초 안에 옮긴 쪽은 막지 않음)
  if (ch.blocked && tracked && raw !== ch.blocked) ch.blocked = null;
  const hint = ch.blocked ? '가운데로 옮겼다가 다시' : '퍽을 왼쪽이나 오른쪽에 5초';
  if ($('#choice-hint').textContent !== hint) $('#choice-hint').textContent = hint;
  const fire = enabled ? stepChoice(ch, { u, tracked, dt, armed: armed && !ch.blocked }) : null;
  if (!enabled) { ch.side = null; ch.hold = 0; }
  // 1초마다 틱
  if (ch.side && ch.hold > 0) { const remain = Math.ceil(RESULT_HOLD_S - ch.hold); if (remain !== ch.tick) { ch.tick = remain; sfx.tick(); } } else ch.tick = -1;
  paintChoice(tracked ? u : null);
  if (!fire) return;
  ch.side = null; ch.hold = 0; paintChoice(null); sfx.uiConfirm?.();
  if (fire === 'R') { $('#btn-result-mode').click(); return; }
  if (!els.btnNext.classList.contains('hidden')) { els.btnNext.click(); return; }
  // 퍽으로 '한 번 더': 결과를 닫고 가운데 원으로 (원에 3초 = 바로 시작, 카운트다운 한 번만)
  close(els.panelResult);
  toast('퍽을 가운데 원에 3초 두면 시작', 3000);
}

/**
 * 모드 선택 화면을 퍽으로 고르기: 퍽의 (좌우, 앞뒤) 위치를 카드 목록 위의 빨간 커서로 옮기고,
 * 카드 안쪽에 2초 머물면 그 모드를 선택한다(테두리 근처는 어느 카드도 아님). 창이 열릴 때 커서가 올라가 있던 카드는 한 번 벗어났다가 다시 와야 한다
 * (결과 화면에서 퍽을 오른쪽에 둔 채 넘어왔을 때 엉뚱한 카드가 바로 선택되는 것을 방지).
 */
/**
 * 모드 창 제목 옆 '퍽으로 고를 때는…' 안내: 카메라로 퍽을 보고 있을 때만. 카메라 없이 체험(마우스·손가락)·카메라 켜기 전에는
 * '해 보고 싶은 게임을 누르세요' 한 줄만 (첫 체험에서 퍽을 꺼내야 하나 헷갈리지 않게, 2026-12-06 리뷰). 창을 열 때도 바로 맞춘다
 */
function paintPickHint() {
  const hintEl = $('#mode-pick-hint');
  hintEl.classList.toggle('hidden', !settings.autoStart || !!app.mouseMode || !app.started);
  els.modeList.classList.toggle('puck-pick', !hintEl.classList.contains('hidden')); // 옆 카드 이름표의 '퍽을 두면 넘어가요'도 퍽으로 고를 때만
  if (!hintEl.dataset.k) { hintEl.dataset.k = 'card'; hintEl.textContent = PICK_HINT; }
  const h = $('#panel-mode .mode-head > h2'), tag = app.mouseMode ? tr('체험 중') : ''; // 제목 옆 꼬리표 (style.css ::after)
  if ((h.dataset.trial || '') !== tag) h.dataset.trial = tag;
}
/**
 * 퍽으로 넘기는 중 표시 (2026-12-20 운영자 요청: 화살표에 갖다 대면 옆 칸으로 간다는 것을 한눈에).
 * 화살표나 옆 카드에 올라가 있으면 그쪽 옆 카드 이름표가 파랗게 차오르고 5, 4, 3, 2, 1. 화살표 안에도 같은 숫자
 */
function paintNavGo(nav, mp, on) {
  const el = on && mp.key !== null && mp.key !== undefined && mp.key < nav.length ? nav[mp.key] : null;
  const side = !el ? 0 : el.classList.contains('prev') ? -1 : el.classList.contains('next') ? 1
    : el.classList.contains('dk-peek') ? Math.sign(Number(el.closest('.deck-card')?.style.getPropertyValue('--off')) || 0) : 0;
  const left = side ? String(Math.max(1, Math.ceil(NAV_HOLD_S - mp.hold))) : '';
  const pct = side ? `${Math.min(100, (mp.hold / NAV_HOLD_S) * 100)}%` : '0%';
  for (const tag of $$('#mode-list .dk-go')) {
    const mine = side !== 0 && tag.classList.contains(side < 0 ? 'prev' : 'next');
    tag.classList.toggle('going', mine);
    tag.style.setProperty('--go', mine ? pct : '0%');
    const c = tag.querySelector('.dk-count'), t = mine ? left : '';
    if (c.textContent !== t) c.textContent = t;
  }
  const target = side ? (app.deckIdx + side + ABILITIES.length) % ABILITIES.length : -1;
  for (const b of $$('#mode-list .deck-pager button')) {
    const mine = Number(b.dataset.i) === target;
    b.classList.toggle('going', mine);
    const t = mine ? left : '';
    if ((b.dataset.count || '') !== t) b.dataset.count = t;
  }
  for (const a of $$('#mode-list .deck-arrow')) {
    const mine = side !== 0 && a.classList.contains(side < 0 ? 'prev' : 'next');
    const sp = a.firstElementChild, t = mine ? left : a.classList.contains('prev') ? '‹' : '›';
    a.classList.toggle('going', mine);
    if (sp && sp.textContent !== t) sp.textContent = t;
  }
}
/** 퍽으로 능력 카드를 넘길 때 머무는 시간(초) */
const NAV_HOLD_S = 5; // 2026-12-15 운영자 요청: 좌우 넘기기도 결과 화면처럼 5초 (실수로 넘어가지 않게)
/** 퍽 커서가 오가는 칸. 휴대폰(좁거나 낮은 화면)은 창 전체, 큰 화면은 카드 칸. 체험(손가락)도 같은 칸으로 거꾸로 계산해야 커서가 손가락 자리에 온다 (2026-12-22: 휴대폰에서 가운데서 멀수록 어긋났다) */
const pickWhole = () => matchMedia('(max-width: 600px), (max-height: 520px)').matches;
const pickArea = () => (pickWhole() ? $('#panel-mode .modal-card') : els.modeList);
function updateModeChoice(dt) {
  const c = app.calib; c.active = false; c.hold = 0; app.idleHold = 0; autoCal.reset();
  hideIf($('#btn-replace-puck'));
  const cursor = $('#mode-cursor'), resting = app.mouseMode && mouse.resting; // 체험에서 손가락을 뗐다: 누르는 것만 받는다
  const whole = pickWhole(), opts = optOpen(); // 시간과 난이도 상자가 펴져 있으면 그 안의 단추만 (큰 화면은 마우스로)
  const enabled = settings.autoStart && !app.dailyPop && (whole || !opts); // 연습, 미션, 이번 주 상자가 떠 있는 동안은 뒤의 게임을 퍽으로 고르지 않는다
  paintPickHint();
  if (!app.modePick) app.modePick = { key: null, hold: 0, tick: -1, armAt: performance.now() + 800, blocked: undefined };
  const mp = app.modePick;
  // 휴대폰(좁거나 낮은 화면): 퍽 커서가 게임 고르기 창 전체를 오가고, 보기 전환과 시간, 난이도, 커뮤니티 단추도 퍽으로 고른다 (2026-12-14 운영자 요청).
  // 큰 화면은 예전처럼 카드 칸 안에서만 (카드를 크게 고르기 쉽게)
  const extra = whole ? $$(opts ? '#time-seg button:not(.active), #level-seg button:not(.active), #opt-done' : '#btn-mode-community, #btn-mode-settings, #btn-mode-room, #btn-mode-card, #btn-opt, #time-seg button:not(.active), #level-seg button:not(.active)').filter((b) => b.offsetParent) : [];
  // 넘기기 칸(화살표, 옆 카드, 아래 능력 줄)이 앞쪽: 넘긴 뒤에도 같은 번호라 퍽을 화살표에 두고 있으면 계속 넘어간다
  const nav = opts ? [] : $$('#mode-list .deck-arrow, #mode-list .deck-card.side .dk-peek, #mode-list .deck-pager button:not(.sel)');
  const cards = opts ? extra : [...nav, ...$$('#mode-list .deck-card.cur .deck-game, #mode-list .deck-card.cur .course-go'), ...extra];
  const tracked = enabled && !resting && tracker.state === 'tracked' && !!tracker.pos;
  let idx = null;
  if (tracked) {
    const r = pickArea().getBoundingClientRect();
    const u = clamp(tracker.pos.x, 0, 1), v = clamp(!settings.reverseDepth ? 1 - tracker.pos.y : tracker.pos.y, 0, 1); // 기본: 카메라 쪽으로 밀면 커서가 위로
    const cx = r.left + u * r.width, cy = r.top + v * r.height;
    if (mp.cx !== cx || mp.cy !== cy) { mp.cx = cx; mp.cy = cy; cursor.style.left = `${cx}px`; cursor.style.top = `${cy}px`; }
    if (cursor.classList.contains('hidden')) cursor.classList.remove('hidden');
    const hit = cards.findIndex((card) => inCardCore(card.getBoundingClientRect(), cx, cy)); // 테두리 근처는 고르지 않음
    idx = hit >= 0 ? hit : null;
    if (mp.blocked === undefined) mp.blocked = idx;               // 열릴 때 올라가 있던 카드
    else if (mp.blocked !== null && idx !== mp.blocked) mp.blocked = null; // 한 번 벗어나면 해제
  } else hideIf(cursor);
  const armed = performance.now() >= mp.armAt;
  const key = tracked && armed && idx !== null && (idx !== mp.blocked || idx < nav.length) ? idx : null; // 넘기기는 열릴 때 올라가 있던 칸이어도 바로 (넘어가는 것은 실수여도 해가 없고 숫자로 보인다)
  const holdS = mp.key !== null && mp.key !== undefined && mp.key < nav.length ? NAV_HOLD_S : CHOICE_HOLD_S;
  const fire = stepDwell(mp, key, dt, holdS, enabled && !tracked && !resting); // 잠깐 놓치면 진행 유지
  if (mp.key !== mp.soundKey) { if (mp.key !== null && mp.key !== undefined) sfx.uiMove?.(); mp.soundKey = mp.key; } // 다른 카드에 올라감
  const pct = Math.min(100, (mp.hold / holdS) * 100);
  cards.forEach((card, i) => { // 바뀐 칸만: 스무 칸에 장면마다 다시 쓰면 휴대폰이 화면 계산에 묶인다
    const d = i === mp.key ? `${pct}%` : '0%';
    if (card.dwellNow !== d) { card.dwellNow = d; card.style.setProperty('--dwell', d); }
    card.classList.toggle('hover', i === idx);
  });
  if (mp.key !== null && mp.key !== undefined && mp.hold > 0 && holdS === NAV_HOLD_S) { const remain = Math.ceil(NAV_HOLD_S - mp.hold); if (remain !== mp.navTick) { mp.navTick = remain; sfx.tick(); } }
  if (mp.key !== null && mp.hold > 0 && holdS === CHOICE_HOLD_S) { const remain = Math.ceil(CHOICE_HOLD_S - mp.hold); if (remain !== mp.tick) { mp.tick = remain; sfx.tick(); if (idx !== null) cards[idx].scrollIntoView({ block: 'nearest' }); } } else mp.tick = -1;
  paintNavGo(nav, mp, enabled && tracked);
  if (fire === null || fire === undefined) return;
  if (fire < nav.length) { // 넘기기: 창은 그대로, 퍽이 그 자리에 있으면 조금 뒤 또 넘어간다
    sfx.uiMove?.();
    nav[fire].click();
    app.modePick = { key: null, hold: 0, tick: -1, armAt: performance.now() + 250, blocked: null };
    return;
  }
  app.modePick = null;
  cursor.classList.add('hidden');
  sfx.uiConfirm?.();
  cards[fire].click();
}

// =============== 자유 연습: 코스 만들기 (번호 1~10을 끌어다 놓기) ===============
function initCourse() {
  const slots = $('#course-slots');
  for (let n = 1; n <= 10; n++) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'course-pt'; el.dataset.n = String(n); el.textContent = String(n);
    el.setAttribute('aria-label', `포인트 ${n}`);
    slots.appendChild(el);
    bindCoursePoint(el);
  }
  $('#course-clear').addEventListener('click', () => { settings.course = []; syncCourse(); toast('코스를 비웠습니다'); });
  $('#cycles-dec').addEventListener('click', () => setCycles(settings.courseCycles - 10));
  $('#cycles-inc').addEventListener('click', () => setCycles(settings.courseCycles + 10));
  setCycles(settings.courseCycles);
  syncCourse();
}

/** 목표 사이클 수: 10 단위로 10~100 */
function setCycles(n) {
  settings.courseCycles = clamp(Math.round(n / 10) * 10, 10, 100);
  game.course.cycles = settings.courseCycles;
  $('#cycles-out').value = String(settings.courseCycles);
  $('#cycles-dec').disabled = settings.courseCycles <= 10;
  $('#cycles-inc').disabled = settings.courseCycles >= 100;
  checkChallenge();
  persist(); updateHud();
}

/** 도전 중인 코스를 고치면(포인트 이동·사이클 수 변경) 기록을 비교할 수 없으므로 도전을 해제한다 */
function checkChallenge() {
  if (app.challenge && courseSig(settings.course, settings.courseCycles) !== app.challenge.sig) {
    app.challenge = null;
    toast('코스를 바꿔서 도전이 해제되었습니다');
  }
}

/** settings.course -> DOM 배치 + 게임 로직에 전달 (번호 순서) */
function syncCourse() {
  const field = $('#course-field'), slots = $('#course-slots');
  const els10 = $$('.course-pt').sort((a, b) => Number(a.dataset.n) - Number(b.dataset.n));
  for (const el of els10) {
    const p = settings.course.find((q) => q.n === Number(el.dataset.n));
    if (p) { field.appendChild(el); el.style.left = `${p.x * 100}%`; el.style.top = `${p.y * 100}%`; }
    else { el.style.left = ''; el.style.top = ''; slots.appendChild(el); }
  }
  game.course.points = [...settings.course].sort((a, b) => a.n - b.n);
  if (game.mode.id === 'free' && !game.running) game.resetState();
  checkChallenge();
  persist();
}

function bindCoursePoint(el) {
  el.addEventListener('pointerdown', (e) => {
    if (game.running) return;
    e.preventDefault();
    const layer = $('#course');
    const lr = layer.getBoundingClientRect();
    const move = (ev) => { el.style.left = `${ev.clientX - lr.left}px`; el.style.top = `${ev.clientY - lr.top}px`; };
    layer.appendChild(el); el.classList.add('dragging');
    try { el.setPointerCapture(e.pointerId); } catch { /* 일부 브라우저 */ }
    move(e);
    const up = (ev) => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      const fr = $('#course-field').getBoundingClientRect(), tr = $('#course-tray').getBoundingClientRect();
      const n = Number(el.dataset.n);
      const inField = ev.type === 'pointerup' && ev.clientX >= fr.left && ev.clientX <= fr.right && ev.clientY > tr.bottom && ev.clientY <= fr.bottom;
      settings.course = settings.course.filter((p) => p.n !== n);
      // 경기장 안에 놓으면 포인트 생성, 위쪽 띠(트레이)나 밖에 놓으면 되돌림
      if (inField) settings.course.push({ n, x: clamp((ev.clientX - fr.left) / fr.width, 0.03, 0.97), y: clamp((ev.clientY - fr.top) / fr.height, 0.03, 0.97) });
      syncCourse();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
}

/** 코스 표시 상태: 자유 연습일 때만 보이고, 플레이 중에는 다음/완료 표시 */
function updateCourseUI() {
  const show = app.started && game.mode.id === 'free' && !app.calib.manual && !app.areaEditing && !app.calibTarget;
  const layer = $('#course');
  layer.classList.toggle('hidden', !show);
  if (!show) return;
  layer.classList.toggle('running', game.running);
  const pts = game.course.points;
  const nextN = game.running && pts.length ? pts[game.courseIdx % pts.length].n : null;
  for (const el of $$('#course-field > .course-pt')) {
    const n = Number(el.dataset.n), order = pts.findIndex((p) => p.n === n);
    el.classList.toggle('next', n === nextN);
    el.classList.toggle('done', game.running && nextN !== null && order >= 0 && order < game.courseIdx);
    if (game.running || n !== (pts[0] && pts[0].n)) el.style.setProperty('--dwell', '0');
  }
}

/** 자유 연습 대기 중: 첫 포인트에 퍽을 2초 두면 시작 (핸즈프리). 가운데 원 대신 코스 편집 화면을 보여준다 */
function updateCourseIdle(dt) {
  const c = app.calib; c.active = false; c.hold = 0; app.idleHold = 0; autoCal.reset();
  $('#btn-replace-puck').classList.add('hidden');
  if (!app.courseDwell) app.courseDwell = { key: null, hold: 0, tick: -1 };
  const cd = app.courseDwell, pts = game.course.points;
  let key = null;
  if (settings.autoStart && pts.length && tracker.state === 'tracked' && tracker.pos && !$('.course-pt.dragging')) {
    const me = game.toPlane(tracker.pos.x, tracker.pos.y);
    if (Math.hypot(me.x - pts[0].x, me.y - pts[0].y * game.plane.A) < game.courseReach * 1.2) key = pts[0].n; // 도착 원과 같은 난이도 크기
  }
  const fire = stepDwell(cd, key, dt, CHOICE_HOLD_S, settings.autoStart && tracker.state !== 'tracked'); // 잠깐 놓치면 진행 유지
  const first = pts.length ? $(`#course-field > .course-pt[data-n="${pts[0].n}"]`) : null;
  if (first) first.style.setProperty('--dwell', String(Math.min(1, cd.hold / CHOICE_HOLD_S)));
  if (cd.key !== null && cd.hold > 0) { const remain = Math.ceil(CHOICE_HOLD_S - cd.hold); if (remain !== cd.tick) { cd.tick = remain; sfx.tick(); } } else cd.tick = -1;
  if (fire === null || fire === undefined) return;
  app.courseDwell = null;
  startRun();
}

function paintChoice(u) {
  const ch = app.choice, pct = Math.min(100, (ch.hold / RESULT_HOLD_S) * 100);
  const dot = $('#choice-dot');
  dot.classList.toggle('hidden', u === null);
  if (u !== null) dot.style.left = `${clamp(u, 0, 1) * 100}%`;
  for (const [btn, side] of [[els.btnAgain, 'L'], [els.btnNext, 'L'], [$('#btn-result-mode'), 'R']]) {
    const on = ch.side === side;
    btn.querySelector('.choice-fill').style.width = on ? `${pct}%` : '0';
    btn.classList.toggle('filling', on && pct > 45);
  }
}

/**
 * 대기 중 가운데 원 (핸즈프리):
 *  - 인식 중인 퍽이 원 안에 있으면 3초 뒤 시작/재시작
 *  - 모르는 물체가 원 안에 있으면 3초 뒤 그 물체를 새 퍽으로 학습 (아무 바닥·아무 물체)
 */
function updateIdleCircle(dt) {
  const c = app.calib;
  const panelsOpen = ![els.panelSettings, els.panelCalib, els.panelMode, els.panelRank, els.panelBreak, els.panelWeek].every((p) => p.classList.contains('hidden'));
  const idle = app.started && !game.running && settings.autoStart && !panelsOpen && !app.calibTarget && !app.areaEditing;
  if (!idle) { c.active = false; c.hold = 0; app.idleHold = 0; autoCal.reset(); $('#btn-replace-puck').classList.add('hidden'); return; }
  c.active = true; c.manual = false; c.target = 'puck';
  c.circle = vision.calibCircle();
  c.registered = app.mouseMode ? { r: 224, g: 60, b: 49, area: 1 } : settings.puckModel.area > 0 ? settings.puckModel : null; // 마우스 모드: 커서가 곧 등록된 퍽
  // 8자 드리블: 등록된 퍽이 있으면 시작 원과 퍽 인식을 흰 훈련 화면(평면 경기장)의 가운데 원에서 한다
  c.plane = game.kind === 'figure8' && !!c.registered;
  const circle = c.circle;
  const mapping = app.lastVision?.floor?.mapping;
  let puckInCircle = false;
  if (tracker.state === 'tracked' && tracker.pos && mapping) {
    if (c.plane) {
      const me = game.toPlane(tracker.pos.x, tracker.pos.y);
      puckInCircle = Math.hypot(me.x - game.center.x, me.y - game.center.y) < F8_HOLD_R * 1.25;
    } else {
      const [px, py] = mapping.toPx(tracker.pos.x, tracker.pos.y);
      puckInCircle = Math.hypot(px - circle.x, py - circle.y) < circle.r * 1.3;
    }
  }
  if (tracker.state === 'tracked' && tracker.pos && !puckInCircle) app.idleBlocked = false;
  if (puckInCircle && app.idleBlocked) {
    // 중지 버튼으로 멈춘 직후: 퍽이 원 안에 그대로 있어도 바로 다시 시작하지 않는다
    autoCal.reset(); c.status = 'blocked'; c.sample = null; c.hold = 0; app.idleHold = 0; app.idleTick = -1;
    return;
  }
  if (puckInCircle) {
    // 알고 있는 퍽이 원 안에 있음 -> 시작 카운트다운
    autoCal.reset(); c.status = 'puck'; c.sample = null; c.hold = 0;
    app.idleHold += dt;
    const remain = Math.ceil(3 - app.idleHold);
    if (remain !== app.idleTick && remain > 0) { app.idleTick = remain; sfx.countdown ? sfx.countdown(remain) : sfx.tick(); } // 3, 2, 1 음이 올라감
    if (app.idleHold >= 3) {
      app.idleHold = 0; app.idleTick = -1;
      close(els.panelResult);
      startRun({ handsFree: true });
    }
    return;
  }
  app.idleHold = 0; app.idleTick = -1;
  // 8자 흰 화면 시작 원: 카메라 원 안의 물체 학습은 하지 않는다 (퍽 교체는 다른 게임 화면이나 보정에서)
  if (c.plane) { autoCal.reset(); c.hold = 0; c.status = 'none'; c.sample = null; $('#btn-replace-puck').classList.add('hidden'); return; }
  if (app.mouseMode) { autoCal.reset(); c.hold = 0; c.status = 'none'; c.sample = null; return; } // 마우스 모드: 물체 학습 없음
  const sample = wholePuck(vision.autoCalibSample(), null, 'puck', autoCal.sample);
  const registered = settings.puckModel.area > 0;
  let decision = decideIdle({ registered, puckInCircle: false, sample, model: settings.puckModel, tol: settings.puckTol });
  if (decision === 'learn' && vision.tall && puckVerdict(sample) !== 'ok') decision = 'too_big'; // 세운 영상의 넉넉한 원에는 발도 다 들어온다: 퍽처럼 생긴 것만 배운다
  c.sample = sample;
  if (decision === 'learn' || decision === 'refresh') {
    // 등록된 퍽이 없으면 첫 물체 학습, 같은 색의 퍽이 추적만 안 되면 크기·색 갱신
    const done = autoCal.update(sample, dt);
    c.hold = autoCal.hold; c.status = decision === 'learn' ? autoCal.status : 'refresh';
    if (done) commitLearnedModel('puck', done, decision === 'refresh');
  } else {
    // mismatch / too_big / wait: 학습하지 않음
    autoCal.reset(); c.hold = 0; c.status = decision;
    if (decision === 'mismatch') c.mismatchFor = (c.mismatchFor || 0) + dt; else c.mismatchFor = 0;
  }
  // 다른 물체가 0.7초 이상 안정적으로 보이면 '이 물체로 교체' 버튼 표시
  $('#btn-replace-puck').classList.toggle('hidden', !(decision === 'mismatch' && c.mismatchFor > 0.7));
}

/**
 * 등록한 퍽·스틱 색이 거의 같으면(검정 퍽 + 검정 테이프, 아주 진한 녹색 + 검정 등) 인식이 둘을 나눌 수 없다.
 * 등록을 마칠 때 알려 준다. 반환: 알렸는지
 */
// =============== 인식 자동 맞춤 (src/autotune.js) ===============
// 집마다 카메라·각도·조명·퍽·바닥 색이 달라, 등록한 뒤 '인식 세부 조정'을 손으로 다시 만지지 않아도 되게
//  - 퍽·스틱 등록 때: 물체 자신의 색 퍼짐(need)과 지금 영상의 바닥·그림자·얼룩을 보고 색 허용 오차
//  - 4/4 움직여 보기 끝: 네 모서리에서 잰 퍽 색으로 허용 오차를 다시, 먼 쪽 퍽 크기·기기 속도로 인식 해상도, 영상 잡음으로 카메라 프레임

/** 등록한 물체 자리와 그 둘레(그림자·바닥과 섞인 테두리): 영역 확인에서 뺀다 (처리 px) */
const objectZone = (x, y, area) => ({ x, y, r: Math.max(6, 2.6 * Math.sqrt(Math.max(1, area) / Math.PI)) });

function syncTolUI() {
  for (const key of ['puckTol', 'stickTol']) { $(`#set-${key}`).value = settings[key]; $(`#out-${key}`).value = settings[key]; }
}

/**
 * 색 허용 오차 자동 맞춤. zones: 지금 영상에서 빼고 볼 자리 (등록한 물체·지금 퍽이 있는 자리), which: 맞출 대상 (먼저 쓴 것부터).
 * 대상 물체가 영상에 없는 상태(자리를 모름)로 맞추면 그 물체 자신이 '같은 색 물체'로 잡히므로, 부르는 쪽이 자리를 아는 것만 넣는다.
 * at, bg: 방금 등록한 퍽의 자리와 바닥색. 주면 견주는 방법까지 고른다 (autotune.tuneColor). hist: 움직여 보기에서 잰 퍽 색 거리
 * 반환: { puck?: {tol, need, status}, stick?: {...}, luma } (status: 'ok' | 'narrow' 바닥과 겹쳐 조금 좁힘 | 'same' 같은 색 물체가 보임)
 */
function tuneTolerances({ zones = [], which = ['puck'], at = null, bg = null, hist = null } = {}) {
  const out = {};
  if (app.mouseMode) return out;
  for (const target of which) {
    const self = target === 'puck' ? settings.puckModel : settings.stickModel;
    if (!(self?.area > 0)) continue;
    const otherModel = target === 'puck' ? settings.stickModel : settings.puckModel;
    const other = otherModel?.area > 0 ? { model: otherModel, tol: target === 'puck' ? settings.stickTol : settings.puckTol } : null;
    const key = target === 'puck' ? 'puckTol' : 'stickTol';
    // 물체가 다 잡히는 값(need)을 모르면 처음 값으로 어림 (지금 값으로 어림하면 맞출 때마다 커져 180까지 올라갔다 — autotune.needOrGuess)
    const r = tuneColor(vision, self, { need: needOrGuess(self.need, DEFAULT_SETTINGS[key]), zones, other, kind: target, at, bg, read: target === 'puck' && hist ? (t) => readShare(hist, t) : null });
    if (r.model) Object.assign(self, r.model);
    if (r.room >= 1) self.need = r.need; // 구멍이나 반사로 크게 나온 값 대신 다시 잰 값
    settings[key] = r.tol;
    out[target] = r;
    if (r.luma) out.luma = r.luma;
  }
  syncTolUI();
  app.autoTune = { ...(app.autoTune || {}), ...out, at: Date.now() };
  paintTuneStatus();
  return out;
}

/** 자동 맞춤이 '같은 색 물체가 영역에 보인다'고 하면 알린다 (허용 오차로는 못 고치는 경우). 알렸으면 true */
function warnTune(r, target) {
  if (r?.status !== 'same') return false;
  toast(target === 'puck' && r.flood ? '퍽과 바닥 색이 비슷해요. 색이 다른 퍽이나 공이면 더 잘 따라가요' : target === 'puck'
    ? '게임 판 안에 퍽과 거의 같은 색과 크기의 물체가 보여요 (다른 퍽, 병뚜껑, 얼룩). 치우면 더 정확해요'
    : '게임 판 안에 스틱 테이프와 같은 색이 보여요. 치우거나 퍽이나 바닥과 다른 색 테이프를 감아 보세요', 6000);
  return true;
}

/** 인식 해상도 바꾸기: 등록한 퍽·스틱 크기(처리 px)도 새 해상도로 환산 */
function applyProcWidth(pw) {
  const before = vision.PW;
  if (pw === before) return false;
  settings.procWidth = pw; vision.setProcWidth(pw); layout();
  $('#set-procWidth').value = String(pw);
  const k = vision.PW / before;
  for (const m of [settings.puckModel, settings.stickModel]) if (m?.area > 0) m.area = Math.max(3, Math.round(m.area * k * k));
  stickBridge.reset(); secondEye.reset();
  return true;
}

/**
 * 4/4 움직여 보기를 마치면: 네 모서리에서 잰 퍽 색으로 허용 오차를 다시, 먼 쪽 퍽 크기로 인식 해상도, 영상 잡음으로 카메라 프레임.
 * meas: app.test.meas. 반환: 안내 글 조각 (바꾼 것이 없으면 '')
 */
function autoTuneAfterTest(meas) {
  if (app.mouseMode || !(settings.puckModel.area > 0)) return '';
  const res = app.lastVision;
  const notes = [];
  // 1) 허용 오차: 네 모서리의 퍽 색까지 다 잡히게 (지금 퍽·스틱이 있는 자리는 빼고 영역 확인)
  settings.puckModel.need = needFromTest(meas.hist, settings.puckModel.need);
  // 퍽 자리: 이번 영상에서 보인 자리, 아니면 추적기가 짐작한 자리. 둘 다 모르면 퍽 자신이 '같은 색 물체'로 잡히므로 허용 오차는 그대로
  const map0 = res?.floor?.mapping;
  const ppos = res?.puck ? [res.puck.x, res.puck.y] : tracker.pos && map0 ? map0.toPx(tracker.pos.x, tracker.pos.y) : null;
  const zones = [];
  if (ppos) zones.push(objectZone(ppos[0], ppos[1], settings.puckModel.area));
  const stickSeen = !!(res?.stick && settings.stickModel);
  if (stickSeen) { const [x0, y0, x1, y1] = res.stick.bbox; zones.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2 + 3 }); }
  const tuned = ppos ? tuneTolerances({ zones, which: stickSeen ? ['puck', 'stick'] : ['puck'], hist: meas.hist }) : { luma: vision.distanceMap(settings.puckModel)?.luma || 0 };
  // 2) 인식 해상도: 먼 쪽 퍽이 충분한 픽셀로 읽히는 가장 가벼운 값 (기기가 버거우면 올리지 않음)
  if (meas.far.length && settings.procWidth === vision.PW) {
    const pw = chooseProcWidth({ far: Math.min(...meas.far), pw: vision.PW, budget: vision.roi?.budget || 1, srcW: vision.srcW || 0, fps: app.fps || 0 });
    if (applyProcWidth(pw)) notes.push(`인식 해상도 ${pw}`);
  }
  // 3) 카메라 프레임(자동일 때만): 어둡고 자글거리면 30fps (노출이 길어져 영상 잡음이 준다)
  meas.noise.sort((a, b) => a - b);
  const noise = meas.noise.length >= 10 ? meas.noise[meas.noise.length >> 1] : 0;
  const luma = tuned.luma || 0;
  if (settings.camRate === 'auto' && !app.remoteMode && meas.noise.length >= 10) {
    const dark = preferLowRate({ noise, luma });
    if (dark && !settings.camDark) {
      settings.camDark = true; markDarkRate();
      if (camera.frameRate() >= 45) { camera.setFrameRate(30); notes.push('어두워서 카메라 30fps'); }
    } else if (!dark && settings.camDark) {
      // 지난번엔 어두웠는데 이제 밝다 -> 다시 60 부터 (기기가 못 따라가면 자동이 다시 낮춘다)
      settings.camDark = false; camRateAuto.reset(); camera.setFrameRate(60);
    }
  }
  app.autoTune = { ...(app.autoTune || {}), noise: +noise.toFixed(2), luma: Math.round(luma), procWidth: vision.PW, at: Date.now() };
  persist(); paintTuneStatus();
  if (tuned.puck?.status === 'same') notes.push(tuned.puck.flood ? '퍽과 바닥 색이 비슷해요' : '게임 판 안에 퍽과 비슷한 물체가 보여요');
  return notes.join('. ');
}

/** 설정 창 '지금 영상으로 자동 맞추기': 지금 보이는 퍽·스틱 자리를 빼고 허용 오차만 다시 맞춘다 (해상도·프레임은 3/3 에서) */
function tuneNow() {
  if (app.mouseMode || !app.lastVision || !(settings.puckModel.area > 0)) { toast('퍽을 먼저 등록하세요 (퍽과 스틱 등록 > 원 안에 3초)'); return; }
  const res = app.lastVision, zones = [], which = ['puck'];
  if (!res.puck) { toast('퍽이 보이게 게임 판 안에 두고 다시 누르세요'); return; }
  zones.push(objectZone(res.puck.x, res.puck.y, settings.puckModel.area));
  if (res.stick && settings.stickModel) { const [x0, y0, x1, y1] = res.stick.bbox; zones.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2 + 3 }); which.push('stick'); }
  const t = tuneTolerances({ zones, which });
  persist();
  if (!warnTune(t.puck, 'puck') && !warnTune(t.stick, 'stick')) toast(`자동으로 맞췄어요. 퍽 ${settings.puckTol}${t.stick ? `, 스틱 ${settings.stickTol}` : ''}`, 3000);
}

/** 설정 창 인식 세부 조정의 '자동 맞춤' 한 줄 */
function paintTuneStatus() {
  const el = $('#tune-status'), a = app.autoTune;
  if (!el) return;
  if (!a?.puck) { el.textContent = ''; return; }
  const status = a.puck.status === 'same' ? (a.puck.flood ? '. 퍽과 바닥 색이 비슷해요' : '. 게임 판 안에 퍽과 비슷한 물체가 있어요') : a.puck.status === 'narrow' ? '. 바닥과 겹쳐 조금 좁게' : '';
  // 자동이 고른 값을 보이고, 슬라이더로 바꿨으면 지금 쓰는 값을 따로 (예전엔 늘 지금 값만 보여 슬라이더와 어긋나 보였다)
  const stick = settings.stickModel ? (a.stick?.tol ?? settings.stickTol) : null;
  const hand = a.puck.tol !== settings.puckTol || (stick != null && stick !== settings.stickTol);
  el.textContent = `자동 맞춤: 퍽 ${a.puck.tol}${stick != null ? `, 스틱 ${stick}` : ''}, 해상도 ${settings.procWidth}${status}`
    + (hand ? `. 손으로 바꾼 값 쓰는 중: 퍽 ${settings.puckTol}${stick != null ? `, 스틱 ${settings.stickTol}` : ''}` : '');
}

function warnColorClash(target = '') {
  const pm = settings.puckModel;
  if (!(pm?.area > 0)) return false;
  if (!colorsTooClose(pm, settings.stickModel)) {
    // 검정, 흰색, 회색 테이프: 퍽은 그대로 따라가지만 날은 자주 놓친다 (blade.js). 방금 스틱을 등록했을 때만 알린다
    if (target !== 'stick' || !settings.stickModel || tapeReadable(settings.stickModel, secondEye.map.mid)) return false;
    toast('검정이나 흰색 테이프는 빨리 움직이면 날을 자주 놓쳐요. 파랑이나 주황 테이프를 감으면 훨씬 잘 읽어요', 7000);
    return true;
  }
  toast('퍽과 스틱 색이 거의 같아 서로 헷갈릴 수 있어요. 스틱 날에 주황이나 노랑처럼 퍽이나 바닥과 다른 색 테이프를 감아 보세요', 7000);
  return true;
}

function commitLearnedModel(target, done, refresh = false) {
  // need·bgDist: 자동 맞춤(autotune)의 기준 — 물체가 다 잡히는 허용 오차, 바닥과의 색 차이
  const model = { r: done.r, g: done.g, b: done.b, area: done.area, need: done.need || 0, bgDist: Math.round(done.dist || 0) };
  $('#btn-replace-puck').classList.add('hidden');
  let boosted = false, zone; const pw0 = vision.PW;
  if (target === 'puck') {
    if (!app.mouseMode) track('puck_registered');
    // 아주 작게 보이는 퍽은 인식 해상도를 올려 따라간다 (면적·자리는 새 해상도로 환산)
    const k = boostForSmallPuck(model.area);
    if (k !== 1) { boosted = true; model.area = Math.round(model.area * k * k); }
    settings.puckModel = model; settings.puckTol = done.tol;
    vision.seedPuck(done.cx * k, done.cy * k, model.area); resetTracking({ x: done.cx * k, y: done.cy * k }); stickBridge.reset();
    zone = objectZone(done.cx * k, done.cy * k, model.area);
  } else {
    if (!app.mouseMode && app.setup === 'stick') track('stick_registered');
    settings.stickModel = model; settings.stickTol = done.tol;
    zone = objectZone(done.cx, done.cy, model.area);
  }
  // 이 집 영상(바닥·그림자·얼룩·신발)에 맞춰 허용 오차를 정한다 (등록한 물체 자리는 빼고 본다)
  let tuned = tuneTolerances({ zones: [zone], which: [target], at: zone, bg: done.bg })[target];
  // 상표에 색이 여럿인 퍽을 통째로 쟀는데 그대로는 안 읽히면 한가운데 색 조각으로 (2026-12-27 전에는 늘 조각이었다)
  if (target === 'puck' && done.piece && !(tuned?.status !== 'same' && (vision.readBack(settings.puckModel, settings.puckTol, zone) ?? 1) >= SEEN)) {
    const p = done.piece, k = vision.PW / pw0, area = Math.round(p.area * k * k), x = p.cx * k, y = p.cy * k;
    settings.puckModel = { r: done.r, g: done.g, b: done.b, area, need: done.need || 0, bgDist: Math.round(p.dist || 0) }; // 색과 need 는 3초 동안 모은 조각의 값 (wholePuck)
    vision.seedPuck(x, y, area); resetTracking({ x, y }); zone = objectZone(x, y, area);
    tuned = tuneTolerances({ zones: [zone], which: ['puck'], at: zone, bg: p.bg }).puck;
  }
  if (target === 'puck' && !app.mouseMode && (tuned?.flood || tuned?.room)) track(tuned.flood ? 'puck_like_floor' : 'puck_tuned');
  autoCal.reset();
  persist(); refreshCalibUI();
  sfx.target();
  if (app.setup === 'puck' && target === 'puck') { beginStickSetup(); warnTune(tuned, target); return; } // 2/3 퍽 -> 스틱
  if (app.setup === 'stick' && target === 'stick') { beginTestSetup(); warnColorClash(target) || warnTune(tuned, target); return; } // 2/3 스틱 -> 3/3
  if (app.calibFromMode) { backToModeAfterCalib(); if (!warnColorClash(target) && !warnTune(tuned, target)) toast(target === 'puck' ? '퍽 등록 완료' : '스틱 등록 완료', 3000); return; }
  if (warnColorClash(target) || warnTune(tuned, target)) return;
  if (refresh) toast('등록된 퍽을 다시 인식했어요. 원에 3초 더 두면 시작', 3500);
  else if (boosted) toast('퍽 등록 완료. 퍽이 작게 보여 인식 해상도를 400으로 올렸어요', 4000);
  else toast(target === 'puck' ? '퍽 등록 완료. 원에 3초 더 두면 시작' : '스틱 등록 완료', 3500);
}

// =============== HUD ===============
/** 시작 전 점수 안내 띠 (2026-12-14): 아케이드와 코인 모으기만. 지금 난이도의 값으로 (아케이드는 보통 1.5배, 어려움 2배) */
function ruleItems(id) {
  if (id === 'arcade') {
    const m = ARCADE_MULT[settings.difficulty] || 1, k = game.scoreK || 1, p = (n) => Math.max(1, Math.round(Math.round(n * m) * k)); // arcade.js _shown 과 같은 계산 (게임 안의 숫자와 같게)
    return [['coin', `코인 +${p(ARCADE_COIN)}`], ['red', `빨간 퍽 −${p(ARCADE_HIT)}`], ['side', `좌우 한 번 +${+(ARCADE_TOUCH * m * k).toFixed(1)}`]];
  }
  if (game.kind === 'quick') return [['side', '박스 안에서 좌우 한 번마다 점수'], ['slow', '빠르게 칠수록 점수가 쌓여요'], ['slow', '박스 밖 터치는 점수 없음']];
  if (id === 'collect') return [['coin', `코인 +${COLLECT_COIN}`], ['red', `빨간 퍽 −${COLLECT_HIT}`]];
  if (game.kind === 'reaction') { // 빠를수록 점수 (game.js reactPoints): 화면 점수 기준
    const k = game.scoreK || 1, p = (n) => Math.max(1, Math.round(n * k));
    if (id === 'choice') return [['real', '흰 점이 진짜'], ['fake', `닮은 가짜 −${p(DECOY_PENALTY)}`], ['fast', `0.1초 안에 출발 +${p(10)}`]];
    return [['fast', `0.1초 안에 출발 +${p(10)}`], ['slow', `0.1초 늦을 때마다 −${p(1)}`], ['slow', `1초 넘으면 +${p(1)}`]];
  }
  return null;
}
function paintRules() {
  const el = $('#hud-rules'); if (!el) return;
  const items = !game.running && app.started && !app.setup && !app.areaEditing ? ruleItems(game.mode.id) : null;
  el.classList.toggle('timing', !!items && game.kind === 'reaction');
  el.classList.toggle('hidden', !items);
  const html = items ? items.map(([k, t]) => `<span class="rule rule-${k}"><i aria-hidden="true">${k === 'side' ? '↔' : ''}</i>${t}</span>`).join('') : '';
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
}
function updateHud(force) {
  const who = app.account?.current();
  els.hudMode.textContent = game.mode.name + (game.mode.levels && settings.difficulty !== 'normal' ? `, ${levelLabel(settings.difficulty)}` : '') + (settings.invisible ? ', 투명' : '') + (app.versus ? `, ${app.versus.names[app.versus.current]}` : who ? `, ${who.nick}` : '');
  const ch = game.mode.id === 'free' ? app.challenge : null;
  const sc = game.mode.id !== 'free' ? app.scoreChallenge : null;
  els.hudInstruction.textContent = game.running ? (app.paused ? '일시정지: 창을 닫으면 이어서 합니다' : game.instruction)
    : !app.started ? '' : ch ? `도전: ${ch.title}${ch.holder ? `, 1위 평균 ${ch.holder.avg.toFixed(1)}s` : ''}`
      : sc ? `도전: ${sc.nick}, ${shownScore(sc.key, sc.score)}점` : settings.autoStart && !app.mouseMode ? '퍽을 원에 3초 또는 시작' : '시작을 누르세요';
  paintRules();
  $('#app').classList.toggle('playing', game.running);
  $('#app').classList.toggle('hide-cursor', !!app.mouseMode && game.running && renderer.puckAlpha < 1);
  if (game.limit > 0) {
    // 여러 훈련을 잇는 모드(와이드)는 지금 훈련의 남은 시간
    const t = Math.ceil(game.mode.stages ? (game.running ? game.stageLeft : game.playSeconds) : game.running ? game.timeLeft : game.limit);
    els.hudTimer.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    els.hudTimer.classList.toggle('urgent', game.running && t <= 5);
  } else {
    els.hudTimer.classList.remove('urgent');
    const e = game.running ? game.elapsed : 0;
    els.hudTimer.textContent = `${Math.floor(e / 60)}:${String(Math.floor(e % 60)).padStart(2, '0')}`;
  }
  els.hudScore.textContent = String(game.shownScore); // 보이는 점수 (원점수 × 게임별 배율 — game.js scoreScale)
  els.hudLives.textContent = game.running && game.mode.timed && game.hits > 0 ? `충돌 ${game.hits}` : '';
  // 와이드: 훈련 n/3. 퀵 핸즈는 세트 번호를 보이지 않는다 (2026-11-29: 지금 세트는 박스 자리로 보인다)
  const stageEl = $('#hud-stage');
  if (stageEl) { const st = game.mode.stages > 1 && game.mode.id !== 'quick' ? `훈련 ${game.stage + 1}/${game.mode.stages}` : ''; if (stageEl.textContent !== st) stageEl.textContent = st; }
  // 자유 연습 코스: 사이클 진행(완료/목표)과 평균·가장 빠른 사이클 시간
  const courseOn = game.mode.id === 'free' && game.course.points.length > 0;
  $('.hud-right .hud-label').textContent = courseOn ? '사이클' : '점수';
  els.hudLives.classList.toggle('info', courseOn || !!game.mode.stages || !!app.course);
  if (app.course) { const c = app.course, main = c.steps.length; els.hudLives.textContent = `${c.def.name} ${c.i + 1}/${main}`; } // 훈련 n/m 은 게임 이름 밑(hud-stage)
  if (courseOn) {
    const lt = (game.running && game.stats.lapTimes) || [];
    els.hudScore.textContent = `${game.running ? game.stats.laps || 0 : 0}/${game.course.cycles}`;
    els.hudLives.textContent = lt.length ? `평균 ${(lt.reduce((a, b) => a + b, 0) / lt.length).toFixed(1)}s, 최고 ${Math.min(...lt).toFixed(1)}s` : '';
  }
  if (game.mode.id === 'arcade' && game.running) {
    const a = game.arcade;
    if (a.streak >= 2) renderCombo(els.hudCombo, a.streak, false); else if (els.hudCombo.innerHTML) els.hudCombo.innerHTML = '';
  } else if (game.running && game.combo >= 3) renderCombo(els.hudCombo, game.combo, game.shield); // 그림 자산: 등번호 배지와 보호막
  else if (els.hudCombo.innerHTML) els.hudCombo.innerHTML = '';
  const fever = !!(game.running && game.fever);
  $('#hud').classList.toggle('fever', fever);
  if (fever) updateFeverTime($('#hud'), game.fever.until - game.elapsed, FEVER_S); // HUD 아래 빨간 줄이 남은 피버 시간만큼
  // 별 목표: "★★☆ 3번만 더!" (별이 있는 게임만, 대결과 자유 연습 빼고)
  const tg = game.running && !app.versus ? starTargets(game.mode.id, game.limit, game.difficulty) : null;
  paintStarGoal(tg);
  stepGhost();
  els.btnStart.textContent = game.running ? '일시 정지' : '시작';
  els.btnStart.classList.toggle('stop', game.running);
  if (force) els.btnFloorLock.classList.toggle('active', vision.floorLocked);
}

function updateChips(result) {
  setChip(els.chipFloor, result.floor.mapping ? (result.floor.detected || result.floor.fallback || result.floor.mode === 'full' ? 'ok' : 'warn') : 'bad',
    result.floor.mode === 'manual' ? '바닥 맞춤 됨' : result.floor.mode === 'full' || result.floor.fallback ? '화면 전체 사용' : vision.floorLocked ? '바닥(고정)' : '바닥(흰색)');
  const stickCtl = settings.controller === 'stick';
  if (app.mouseMode) {
    setChip(els.chipPuck, mouse.has ? 'ok' : 'warn', '퍽(마우스/터치)');
    setChip(els.chipStick, '', '스틱(체험 모드)');
    els.chipFps.textContent = fpsChipText();
    return;
  }
  setChip(els.chipPuck, result.puck ? 'ok' : (!stickCtl && (tracker.state === 'predicted' || stickBridge.active)) ? 'warn' : 'bad', stickCtl ? '퍽' : '퍽으로 해요');
  if (settings.stickModel) setChip(els.chipStick, result.blade || result.stick ? 'ok' : 'bad', stickCtl ? '스틱으로 해요' : '스틱');
  else setChip(els.chipStick, '', '스틱 등록 안 함');
  els.chipFps.textContent = fpsChipText();
  els.chipFps.title = fpsChipTitle();
}

function setChip(el, state, label) {
  el.classList.remove('ok', 'warn', 'bad');
  if (state) el.classList.add(state);
  el.lastChild.textContent = label;
}

// =============== 게임 제어 ===============
function toggleRun() {
  setMoreOpen(false);
  sfx.unlock();
  if (game.running) { openPause(); return; } // 2026-12-19: 누르면 바로 끝나지 않고 멈춘다 (계속하기, 다시 시작, 게임 고르기)
  startRun();
}

// 일시 정지 창: 떠 있는 동안 게임 시계와 판이 모두 멈춘다 (OPTION_PANELS). 계속하기는 카메라로 할 때 3, 2, 1 을 세고 이어 간다 (단추를 누르고 자리로 돌아갈 시간)
const pause = { timer: 0 };
function openPause() {
  const p = $('#panel-pause');
  clearInterval(pause.timer); pause.timer = 0;
  $('#btn-pause-resume').textContent = tr('계속하기');
  $('#btn-pause-restart').classList.toggle('hidden', !!(app.course || app.practice || app.versus)); // 코스, 오늘의 연습, 대결은 한 판만 다시 할 수 없다
  open(p);
}
function resumePause() {
  const p = $('#panel-pause'), b = $('#btn-pause-resume');
  if (pause.timer) return;
  if (app.mouseMode || !game.running) { close(p); return; }
  let n = 3; b.textContent = String(n);
  pause.timer = setInterval(() => {
    if (p.classList.contains('hidden')) { clearInterval(pause.timer); pause.timer = 0; return; }
    if (--n > 0) { b.textContent = String(n); return; }
    clearInterval(pause.timer); pause.timer = 0; close(p);
  }, 1000);
}
/** 일시 정지 창에서 그만두기: 결과 창 없이 조용히 끝낸다 */
function quitFromPause() {
  clearInterval(pause.timer); pause.timer = 0;
  close($('#panel-pause'));
  if (!game.running) return;
  app.quietStop = true;
  try { game.stop('manual'); } finally { app.quietStop = false; }
}
function setupPause() {
  $('#btn-pause-resume').addEventListener('click', resumePause);
  $('#btn-pause-restart').addEventListener('click', () => {
    quitFromPause();
    app.idleBlocked = false;
    const w = v1Api(); if (w && v1Shown()) { w.ready(v1Seconds()); v1.sig = `${v1.name}:${v1Seconds()}`; } // 새 화면 게임: 판을 처음으로 돌려 놓고 바로 3, 2, 1
    startRun();
  });
  $('#btn-pause-modes').addEventListener('click', () => { quitFromPause(); renderModeList(); open(els.panelMode); });
}

function startRun(opts = {}) {
  if (v1Shown() && !v1Ready()) { v1.start = { mode: game.mode.id, opts }; return; } // 화면이 준비되면 v1Frame 이 이어서 시작
  // 15분 넘게 이어서 했으면 먼저 쉬는 화면 (2026-12-19). 쉬고 나면 퍽을 가운데 원에 두어 다시 시작
  app.restClock = touchClock(app.restClock);
  if (!app.versus?.current && needRest(app.restClock)) { showBreak({ kind: 'rest' }); return; }
  if (app.calib.manual) cancelAutoCalibration();
  app.calib.active = false;
  if (!app.lastVision?.floor?.mapping) { toast('게임 판이 없어요. 바닥 맞추기 버튼으로 네 모서리를 맞추세요'); return; }
  if (settings.controller === 'stick' && !settings.stickModel) { toast('조작 대상이 스틱입니다. 퍽과 스틱 등록에서 스틱을 먼저 등록하세요.'); return; }
  if (game.mode.id !== 'free' && tracker.state === 'lost') { toast(settings.controller === 'stick' ? '스틱 블레이드가 인식(마름모 표시)된 뒤 시작하세요.' : '퍽이 인식(파란 점 표시)된 뒤 시작하세요.'); }
  tracker.resetStats();
  game.start(puckView, opts);
  startGhost();
  startVisionLog();
  if (!app.mouseMode) {
    track('game_start', { mode: game.mode.name, member: app.account?.current() ? 'member' : 'guest' });
    const made = playedAfter(); if (made) track('jersey_play', made); // 유니폼을 만든 아이가 7일 안에 연습했다
  }
  if (settings.invisible) toast('투명 모드: 화면에 내 퍽이 보이지 않습니다. 손의 감각으로!', 2600);
  else if (visualRules().puck > 0) { const pt = visualRules().puck; toast(pt === 100 ? '내 퍽 투명도 100%: 화면에 퍽이 보이지 않습니다. 감각으로 영역에 들어가세요!' : `내 퍽 투명도 ${pt}%`, 2600); }
  updateHud();
}

game.beforeStop = () => { if (!game.v1Result) v1StopResult(); };
game.onEnd = (result) => {
  // 별 (체험 모드와 대결은 보여 주기만 하고 보관하지 않음)
  result.starInfo = resultStars(result);
  deckToLast(); // 어느 길로 결과 창을 나가든 방금 한 게임의 카드로
  if (result.reason !== 'manual') app.lastMode = result.mode.id;
  if (result.reason !== 'manual') app.playedOnce = true; // 체험도 한 판이면 고르기 창을 모두 보인다
  if (result.starInfo && result.reason !== 'manual' && !app.mouseMode && !isUnreliable(result)) { try { result.starInfo.firstEver = !localStorage.getItem('puck-trainer.first-done'); localStorage.setItem('puck-trainer.first-done', '1'); } catch {} } // 이 기기에서 처음 끝낸 한 판
  if (result.starInfo) result.starInfo.save = app.mouseMode || app.versus ? { best: result.starInfo.stars, before: 0, gained: 0, demo: true } : saveStars(result.mode.id, result.level, result.starInfo.stars);
  endGhost(result);
  result.back = noteComeback(result);
  if (!app.mouseMode && !app.versus) noteActivity({ sec: result.elapsed, play: result.reason !== 'manual', stars: result.starInfo?.save?.gained || 0, touches: result.back?.touches || 0, score: result.back?.score }, app.course ? 7000 : 5200);
  app.restClock = touchClock(app.restClock);
  result.missions = app.mouseMode || app.versus ? [] : playMissions({ modeId: result.mode.id, stars: result.starInfo?.stars, comboBest: result.comboBest, reason: result.reason });
  result.growth = app.mouseMode || app.versus ? null : growth({ modeId: result.mode.id, comboBest: result.comboBest, stars: result.starInfo?.stars, reason: result.reason });
  if (app.course && !isUnreliable(result)) recordPlay(result, true); // 코스 판도 훈련 시간과 능력치에 (골드 러시 보너스는 빼고)
  // 녹화 마무리와 저장은 코스 판, 일시 정지 창의 다시 시작에서도 (2026-12-20: 코스로 한 판은 자동 저장 폴더에 안 들어갔다)
  try { trackVisionQuality(result); } catch (e) { app.lastQuality = null; console.warn('vision log', e); } // 결과 화면의 '인식이 이상했어요'가 쓸 요약을 먼저 (실패해도 결과는 그대로)
  if (app.course && courseStepEnd(result)) { announceMissions(result.missions, 6600); announceGrowth(result.growth, result.missions?.length ? 8300 : 6600); return; } // 코스 중간: 다음 게임 안내(6초)가 끝난 뒤에
  if (app.quietStop) { app.idleBlocked = true; updateHud(); return; } // 일시 정지 창에서 다시 시작, 게임 고르기: 결과 창 없이
  result.versus = !!app.versus;
  // 카메라가 퍽을 절반도 못 본 판은 최고 기록, 랭킹, 능력치에 넣지 않는다 (점수가 실력이 아니라 카메라 탓일 수 있어서, 2026-12-20)
  result.unreliable = isUnreliable(result);
  app.lastResult = result;
  // 0점은 최고 기록으로 치지 않는다 (처음 한 판을 바로 멈췄을 때 '최고 기록! 0' 방지)
  // 체험(마우스) 판은 최고 기록에 넣지 않는다 (2026-12-20 점검: 쉬운 마우스 점수가 '최고 기록!'으로 남아 진짜 퍽 기록을 가렸다)
  const isBest = !app.mouseMode && !result.unreliable && result.mode.id !== 'free' && result.reason !== 'manual' && Number(result.score) > 0 ? saveBest(result.rankKey || result.mode.id, result.score) : false;
  app.idleBlocked = result.reason === 'manual';
  showResult(result, isBest);
  submitResult(result);
  recordPlay(result);
  trackPlay(result);
  renderShare(result);
  updateHud();
};

/**
 * 결과 화면에 늘 보이는 숫자: 게임마다 핵심 둘 (2026-12-20 첨삭: 칸 4~9개가 한꺼번에 보여 아이가 읽지 못했다).
 * 정한 이름이 있으면 그것, 없으면 게임이 넘겨준 순서의 앞 둘. 나머지와 퍽 추적률, 최고 콤보는 '자세한 기록' 안에
 */
const KEY_STATS = {
  reaction: ['찍은 타겟', '평균 반응'], choice: ['찍은 타겟', '평균 반응'], signal: ['찍은 타겟', '평균 반응'],
  figure8: ['완주 바퀴', '가장 빠른 바퀴'], figure8v: ['완주 바퀴', '가장 빠른 바퀴'], shape: ['완성한 모양', '지난 점'],
};
function splitStats(result, heroShown) {
  const all = result.items.filter(([k]) => !(heroShown && k === '점수'));
  const pool = all.filter(([k]) => k !== '퍽 추적률' && k !== '점수');
  const want = KEY_STATS[result.mode.id] || [];
  let shown = want.map((w) => pool.find(([k]) => k === w)).filter(Boolean);
  if (shown.length < 2) shown = [...shown, ...pool.filter((it) => !shown.includes(it))].slice(0, 2);
  if (!heroShown) { const sc = all.find(([k]) => k === '점수'); if (sc) shown.unshift(sc); }
  const more = all.filter((it) => !shown.includes(it));
  if (result.comboBest >= 3 && !result.v1) more.push(['최고 콤보', result.comboBest]);
  return { shown, more };
}
/** 카메라가 퍽을 절반도 못 본 판 (체험과 대결은 빼고) */
function isUnreliable(result) {
  return !app.mouseMode && !app.versus && result.trackRate != null && result.trackRate < 0.5 && result.reason !== 'manual';
}
/**
 * 0점이거나 카메라가 퍽을 자주 놓친 판: 이유 한 줄과 고치는 단추 하나 (2026-12-20 ChatGPT 협업 판정 순서).
 * 위에서부터 처음 맞는 하나만. 체험(마우스) 판에는 카메라 이유를 말하지 않는다. 판 위가 아니라 결과 창 안에만
 */
function resultWhy(result) {
  if (app.versus || result.mode.id === 'free') return null;
  const cam = !app.mouseMode && result.trackRate != null, tr = result.trackRate ?? 1, zero = !(Number(result.score) > 0);
  if (zero && result.reason === 'manual') return { title: '중간에 멈췄어요', text: '다음엔 끝까지 해 봐요' };
  if (cam && tr < 0.5) return { title: '퍽이 잘 안 보였어요', text: zero ? '부모님과 카메라를 다시 맞춰 봐요' : '그래서 이 판은 기록에 넣지 않았어요. 부모님과 카메라를 다시 맞춰 봐요', act: 'area', bad: true };
  if (!zero) return null;
  if (cam && tr < 0.8) return { title: '퍽이 가끔 안 보였어요', text: '퍽을 다시 등록하면 더 잘 봐요', act: 'puck' };
  if (result.moved != null && result.moved < 0.5) return { title: '퍽을 움직여 봐요!', text: !app.mouseMode ? '스틱으로 퍽을 좌우로 밀어 봐요' : mouse.touch ? '손가락을 대고 좌우로 움직여 봐요' : '마우스를 좌우로 움직여 봐요' };
  return { title: '이번엔 점수가 없어요', text: '목표 쪽으로 퍽을 옮겨 봐요. 시작 전 그림을 한 번 더 봐요' };
}
/** 결과 창의 '카메라 다시 맞추기'(바닥 네 모서리부터), '퍽 다시 등록하기' */
function fixCamera(kind) {
  close(els.panelResult);
  if (kind === 'area') beginAreaSetup(); else beginPuckSetup();
}
/** 지난 판 결과에 붙었던 미션, 배지 줄 치우기 (2026-12-23: 판마다 계속 쌓였다) */
const clearNews = () => $$('#panel-result p.result-news').forEach((p) => p.remove());
function showResult(result, isBest) {
  clearNews();
  $('#result-keep').classList.remove('hidden'); // 코스 결과에서 숨긴 것 되돌리기
  $('#course-again-row').classList.add('hidden'); app.courseNext = null; app.courseAgain = null;
  els.btnNext.querySelector('.choice-label').textContent = '다음 플레이어';
  // 결과 제목은 게임 이름만 (2026-12-14 운영자 요청: 난이도, '시간 종료' 같은 말은 빼기). 공유 카드에는 시간과 난이도를 그대로 넣는다
  let cardTitle = result.mode.timed ? `${result.mode.name}, ${timeLabel(result.mode, result.seconds || result.limit)}` : result.mode.name;
  if (result.level && result.level !== 'normal') cardTitle += `, ${levelLabel(result.level)}`;
  if (result.invisible) cardTitle += ', 투명';
  let title = result.mode.name;
  const body = [];
  // 맨 위 한 덩어리: 별과 칭찬 한 줄, 그 옆(좁으면 아래)에 점수. 최고 기록이면 '최고 기록!'과 노란 밑줄 점수
  const scoreItem = result.items.find(([k]) => k === '점수');
  const heroScore = isBest ? (result.shown ?? result.score) : scoreItem?.[1];
  const heroHtml = heroScore !== undefined && heroScore !== null ? `<div class="hero-score${isBest ? ' winner' : ''}"><small>${isBest ? '최고 기록!' : '점수'}</small><b>${heroScore}</b>${growHtml(result.back?.grow)}</div>` : '';
  const lc = app.linkChallenge;
  if (lc && lc.id === result.mode.id && result.reason !== 'manual') { // 도전 링크의 목표 점수와 비교
    const mine = num(result.shown ?? result.score);
    body.push(mine > lc.score ? `<div class="stat full winner"><small>도전 성공! 목표</small><b>${num(lc.score)}</b></div>` : `<div class="stat full"><small>도전 목표까지</small><b>${num(lc.score - mine + 1)}</b></div>`);
    if (mine > lc.score) track('challenge_win', { mode: lc.id });
  }
  const starHtml = result.starInfo && !app.versus ? starRowHtml(result.starInfo, result.mode.id, scoreScale(result.rankKey || result.mode.id)) : '';
  if (starHtml || heroHtml) body.unshift(`<div class="result-hero${starHtml && heroHtml ? ' two' : ''}">${starHtml}${heroHtml}</div>`);
  const why = resultWhy(result);
  if (why) body.push(`<div class="res-why${why.bad ? ' bad' : ''}"><b>${why.title}</b><span>${why.text}</span>${why.act === 'area' || why.act === 'puck' ? `<button type="button" class="btn btn-ghost res-why-go" data-why="${why.act}">${why.act === 'area' ? '카메라 다시 맞추기' : '퍽 다시 등록하기'}</button>` : ''}</div>`);
  const { shown: keyItems, more } = splitStats(result, !!heroHtml);
  for (const [k, v] of keyItems) body.push(`<div class="stat"><small>${k}</small><b>${v}</b></div>`);
  body.push(touchHtml(result.back));
  // 다음 판 비교 대상(최고 기록, 지난번)은 자세한 기록 안에 (2026-12-24: 터치 한 줄이 늘어난 만큼 덜 보이게)
  const ghost = !app.versus && !app.mouseMode && app.ghostRun ? ghostRefHtml() : '', g = result.back?.grow;
  if (g) more.push([g.back ? (g.back === 1 ? '지난주 평균' : `${g.back}주 전 평균`) : '지난번 평균', g.from], [g.back ? '이번 주 평균' : '오늘 평균', g.to]);
  if (more.length || ghost) body.push(`<details class="res-more"><summary>자세한 기록</summary><div class="res-more-grid">${more.map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('')}</div>${ghost}</details>`);

  if (app.versus) {
    const vs = app.versus;
    vs.scores[vs.current] = result.shown ?? result.score; // 대결은 같은 조건이라 보이는 점수로 비교·표시
    if (vs.current === 0) {
      title = `${vs.names[0]} 완료. 다음: ${vs.names[1]}`;
      els.btnNext.classList.remove('hidden');
      els.btnAgain.classList.add('hidden');
      vs.current = 1;
    } else {
      const [a, b] = vs.scores;
      const winner = a === b ? '무승부' : (a > b ? vs.names[0] : vs.names[1]) + ' 승리!';
      title = `대결 결과: ${winner}`;
      body.unshift(`<div class="stat full winner"><small>${vs.names[0]} vs ${vs.names[1]}</small><b>${a} : ${b}</b></div>`);
      els.btnNext.classList.add('hidden');
      els.btnAgain.classList.remove('hidden');
      els.btnAgain.querySelector('.choice-label').textContent = '다시 대결';
      els.btnAgain.dataset.rematch = '1';
      app.versus = { names: vs.names, scores: [], current: 0 };
    }
  } else {
    els.btnNext.classList.add('hidden');
    els.btnAgain.classList.remove('hidden');
    els.btnAgain.querySelector('.choice-label').textContent = '한 번 더';
    els.btnAgain.dataset.rematch = '';
  }
  els.resultTitle.textContent = title;
  els.resultBody.innerHTML = body.join('');
  els.resultBody.classList.remove('course-res');
  els.resultBody.querySelector('.res-why-go')?.addEventListener('click', (e) => fixCamera(e.currentTarget.dataset.why));
  // 카메라로 10초 넘게 한 판: '인식이 이상했어요' (그 판의 인식 숫자를 보내고, 운영자 녹화가 켜져 있으면 마지막 10초를 장면으로)
  const rp = $('#btn-result-report');
  rp.classList.toggle('hidden', !app.lastQuality); rp.disabled = false;
  renderClipOffer(); // 장면 보내기에 동의한 회원: [개발자에게 보내기 (장면 N개)] · 동의하지 않은 회원: 안내 한 줄 (방문마다 한 번)
  prepareCard(result, isBest, cardTitle);
  // 결과가 뜬 직후 1.5초는 세지 않음. blocked: 그때 퍽이 있던 쪽 (한 번 벗어나야 셈). manual: 중지로 끝남 (퍽 선택 없음)
  app.choice = { side: null, hold: 0, tick: -1, armAt: performance.now() + 1500, blocked: undefined, manual: result.reason === 'manual' };
  paintChoice(null);
  open(els.panelResult);
  if (result.starInfo && !app.versus) playStarSounds(result.starInfo.stars);
  if (isBest && !app.versus) setTimeout(() => sfx.record?.(), 450 + (result.starInfo?.stars || 0) * 300 + 500); // 최고 기록: 별 다음에 골 혼과 함성
  else if (result.back?.mark) setTimeout(() => sfx.badge?.(), 450 + (result.starInfo?.stars || 0) * 300 + 500); // 터치 이정표를 넘은 판
  showFinishButton(!ITCH && !app.mouseMode && !app.versus);
  announceMissions(result.missions, 450 + (result.starInfo?.stars || 0) * 300 + (isBest ? 1400 : 500));
  announceGrowth(result.growth, 450 + (result.starInfo?.stars || 0) * 300 + (isBest ? 1400 : 500) + (result.missions?.length ? 1500 : 0));
}

// =============== 오늘의 미션과 기록 유령 (src/daily.js) ===============
/** 한 판 결과로 미션 확인. 반환: 이번에 새로 해낸 미션 글들 */
function playMissions(r) {
  try { const { daily, newly } = recordDaily(r); return newly.map((i) => MISSIONS[daily.list[i]]?.text).filter(Boolean); } catch { return []; }
}
/** 새로 해낸 미션: 별과 기록 소리 다음에 알림과 소리 */
function announceMissions(list, delay = 500) {
  if (!list || !list.length) return;
  setTimeout(() => softToast(`오늘의 미션 ${list.length}개 완료: ${list.join(', ')}`, 3600, () => sfx.missionDone?.()), delay);
}
/**
 * 게임 고르기 위 상태 상자 셋 (2026-12-20 다시 짬): 오늘의 연습, 오늘의 미션, 이번 주. 제목 줄 오른쪽은 내 방 (2026-12-24, itch.io 판은 내 기록).
 * 앞의 셋은 누르면 화면 위에 큰 상자(#daily-pop)가 뜬다: 연습 길이 15, 30, 45, 60분 / 내 미션 3개 / 도장 7칸과 1주일 목표
 */
function renderDailyStrip() {
  const el = $('#daily-strip'); if (!el) return;
  const d = loadDaily(), n = d.done.filter(Boolean).length, s = weekSummary(loadWeekLog());
  const pips = (on, of) => `<span class="dc-dots" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="dc-dot${i < on ? ' on' : ''}"></i>`).join('')}</span>`; // 요일 7칸이 아니라 목표 횟수만큼 (2026-12-23)
  const chip = (cls, pop, name, val, more = '') => `<button type="button" class="dc-chip${cls}" data-pop="${pop}" aria-haspopup="dialog">${name} <b>${val}</b>${more}</button>`;
  $('#btn-mode-room b').textContent = `${Object.keys(syncRoom(roomFacts()).got).length}/${ROOM_ITEMS.length}`;
  el.className = 'daily-strip dc';
  el.innerHTML = chip(' go', 'plan', '오늘의 연습', `${planMin()}분`)
    + chip('', 'mission', '오늘의 미션', `${n}/3`, pips(n, 3))
    + chip('', 'week', '이번 주', `${s.stamps}/${s.goal}번`, pips(s.stamps, s.goal))
    + `<button type="button" class="dc-chip" data-chip-rank>랭킹 <b>내 등수</b></button>`;
  el.querySelector('[data-chip-rank]').addEventListener('click', () => els.btnRank.click());
  el.querySelectorAll('[data-pop]').forEach((b) => b.addEventListener('click', () => openDailyPop(b.dataset.pop)));
  if (app.dailyPop) paintDailyPop();
}
function openDailyPop(kind) {
  app.dailyPop = kind;
  paintDailyPop();
  $('#daily-pop').classList.remove('hidden');
  $('#daily-pop .dp-card').focus({ preventScroll: true });
}
function closeDailyPop() {
  const kind = app.dailyPop; app.dailyPop = null; app.modePick = null;
  $('#daily-pop').classList.add('hidden');
  $(`#daily-strip [data-pop="${kind}"]`)?.focus({ preventScroll: true });
}
function paintDailyPop() {
  const card = $('#daily-pop .dp-card');
  const html = { plan: planPopHtml, mission: missionPopHtml, week: weekPopHtml }[app.dailyPop]();
  card.innerHTML = `<header><h3 id="dp-title">${html.title}</h3><button type="button" class="dp-x" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>${html.body}`;
  card.querySelector('.dp-x').addEventListener('click', closeDailyPop);
  card.querySelectorAll('[data-min]').forEach((b) => b.addEventListener('click', () => { app.planMin = Number(b.dataset.min); paintDailyPop(); renderDailyStrip(); card.querySelector('.dp-go')?.focus({ preventScroll: true }); }));
  card.querySelector('.dp-go')?.addEventListener('click', () => { const m = planMin(); closeDailyPop(); startPractice(m); });
  card.querySelectorAll('[data-goal]').forEach((b) => b.addEventListener('click', () => { setGoal(Number(b.dataset.goal)); keepRoom(); renderDailyStrip(); card.querySelector('[data-goal][aria-pressed="true"]')?.focus({ preventScroll: true }); }));
  card.querySelector('.dp-parent')?.addEventListener('click', () => { closeDailyPop(); close(els.panelMode); openWeek(false); });
}
/** 고른 연습 길이 (고르기 전에는 나이에 맞춘 추천) */
function planMin() { return app.planMin || defaultMinutes(myAgeGroup()); }
/** 오늘은 몇 분 할까요: 시간을 고르고 [시작하기]를 눌러야 시작 (2026-12-22 운영자: 시간만 눌렀는데 바로 시작돼 당황했다) */
function planPopHtml() {
  const rec = defaultMinutes(myAgeGroup()), weak = planWeakest();
  const opts = PLAN_LENGTHS.map((m) => `<button type="button" class="dp-opt${m === planMin() ? ' rec' : ''}" data-min="${m}" aria-pressed="${m === planMin()}"><b>${m}분</b><small>코스 ${planCourses(planFor(m, weak, courseEst))}개</small>${m === rec ? '<i>추천</i>' : ''}</button>`).join('');
  return { title: '오늘은 몇 분 할까요?', body: `<div class="dp-opts">${opts}</div><button type="button" class="dp-go">시작하기</button><p class="dp-note">몸풀기부터 시작해요. 15분마다 1분 쉬어요.</p>` };
}
/** 오늘의 미션 3개: 사람(계정, 손님은 기기)마다 다르다 (daily.js) */
function missionPopHtml() {
  const d = loadDaily(), all = d.done.every(Boolean);
  const rows = d.list.map((id, i) => `<li class="${d.done[i] ? 'done' : ''}"><i class="dp-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><b>${esc(MISSIONS[id]?.text || '')}</b><small>${d.done[i] ? '해냈어요!' : '아직'}</small></li>`).join('');
  return { title: '오늘의 미션 3개', body: `<ul class="dp-missions">${rows}</ul><p class="dp-note">${all ? '오늘 미션 끝! 내일 새 미션이 나와요' : '게임을 하면 저절로 체크돼요'}</p>` };
}
/** 이번 주 도장 7칸과 1주일 목표 횟수 */
function weekPopHtml() {
  const log = loadWeekLog(), s = weekSummary(log), left = s.goal - s.stamps;
  const days = weekStamps(log).map((x) => `<li class="${x.stamp ? 'on' : ''}${x.today ? ' today' : ''}"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><b>${esc(dowLetter(x.day, getLang()))}</b></li>`).join('');
  const goals = GOAL_CHOICES.map((g) => `<button type="button" data-goal="${g}" aria-pressed="${g === s.goal}">${g}</button>`).join('');
  const msg = left > 0 ? `${left}번만 더 하면 이번 주 목표 달성` : '이번 주 목표 달성!';
  return { title: `이번 주 ${s.goal}번 중 ${s.stamps}번 했어요`, body: `<ol class="dp-days" aria-label="이번 주 도장">${days}</ol><p class="dp-msg">${msg}</p>`
    + `<p class="dp-q" id="dp-q">1주일에 몇 번 연습할까요?</p><div class="dp-goals" role="group" aria-labelledby="dp-q">${goals}</div>`
    + '<p class="dp-note">10분 넘게 한 날에 도장 하나</p><button type="button" class="dp-parent link-btn">보호자 주간 보기</button>' };
}
// =============== 오늘의 연습, 도장판, 쉬는 화면, 보호자 주간 한 장 (src/practice.js, src/week-ui.js, 2026-12-19) ===============
/** 코스 하나 어림 시간(초): 게임 시간(훈련 수만큼) + 게임마다 시작과 안내 */
function courseEst(id) {
  const c = findCourse(id); if (!c) return 270;
  const st = courseSteps(c);
  return courseEstSec(st.reduce((a, x) => { const m = findMode(x.mode); return a + x.sec * (m?.timed ? m.stages || 1 : 1); }, 0), st.length);
}
/** 코스 결과의 '다음 코스' (시야 코스는 연습 순서에 없어서 스피드로) */
function nextCourseId(id) { const i = PLAN_COURSES.indexOf(id); return PLAN_COURSES[(i + 1) % PLAN_COURSES.length]; }
function myAgeGroup() { return app.account?.current?.()?.ageGroup || null; }
/** 연습을 시작할 코스: 가장 약한 능력 (기록이 없으면 스피드부터) */
function planWeakest() { const w = app.abilityRes?.weakest?.id; return w && PLAN_COURSES.includes(w) ? w : null; }
/** 오늘의 연습 시작: 몸풀기 드릴부터 계획대로 */
function startPractice(min) {
  if (game.running) game.stop('manual');
  const steps = planFor(min, planWeakest(), courseEst);
  app.practice = { min, steps, i: -1, at: Date.now() };
  close(els.panelMode);
  if (!app.mouseMode) track('practice_start', { minutes: min });
  practiceNext();
}
/** 계획의 다음 단계: 드릴이면 화면 없는 1분, 코스면 그 코스를 고른 상태로 (퍽을 가운데 원에 3초) */
function practiceNext() {
  const p = app.practice; if (!p) return;
  p.i++;
  const st = p.steps[p.i];
  if (!st) { finishPractice(); return; }
  if (st.type === 'drill') { showBreak({ kind: 'drill', drill: findDrill(st.id) }); return; }
  const def = findCourse(st.id);
  startCourse(def, false, true, true); showPicked();
  const k = p.steps.slice(0, p.i + 1).filter((x) => x.type === 'course').length;
  if (k > 1) toast(`오늘의 연습 ${k}/${planCourses(p.steps)}: ${tr(def.name)}`, 3000); // 시작하는 법은 판 위 안내가 (퍽, 마우스 따라 다름)
}
function finishPractice() {
  const p = app.practice; app.practice = null;
  if (!p) return;
  if (!app.mouseMode) { noteActivity({ plan: true }); track('practice_end', { minutes: p.min, used: Math.round((Date.now() - p.at) / 60000) }); }
  if (ITCH || app.mouseMode) openWeek(true); else openFinish(true);
}
/** 쉬는 화면(rest, 15분마다 1분) 또는 화면 없는 드릴(drill). 시간이 다 되면 저절로 닫힌다 */
function showBreak({ kind, drill = null }) {
  if (app.breakState) clearInterval(app.breakState.timer);
  const b = app.breakState = { kind, drill, left: kind === 'drill' ? drill.sec : REST_SEC, timer: null };
  const p = app.practice;
  const nextC = p ? p.steps.slice(p.i + 1).find((x) => x.type === 'course') : null;
  $('#break-title').textContent = kind === 'drill' ? drill.title : '잠깐 쉬어요';
  $('#break-text').textContent = kind === 'drill' ? drill.text : '물 한 모금 마시고, 창밖 먼 곳을 20초 보세요';
  $('#break-plan').textContent = kind === 'rest' ? '15분마다 1분 쉬어요. 손목과 눈을 쉬게 해요' : nextC ? `다음: ${tr(findCourse(nextC.id).name)}` : '이것으로 오늘의 연습 끝';
  const skip = $('#btn-break-skip');
  skip.textContent = kind === 'drill' ? '건너뛰기' : '이번만 건너뛰기';
  skip.classList.toggle('hidden', kind === 'rest' && !((app.restClock?.skips ?? 1) > 0));
  $('#btn-break-done').classList.toggle('hidden', kind === 'rest');
  $('#btn-break-stop').classList.toggle('hidden', !p);
  $('#break-sec').textContent = String(b.left);
  open(els.panelBreak);
  sfx.uiConfirm?.();
  b.timer = setInterval(() => {
    b.left--;
    $('#break-sec').textContent = String(Math.max(0, b.left));
    if (b.left > 0 && b.left <= 3) sfx.tick?.();
    if (b.left <= 0) endBreak(false);
  }, 1000);
}
function endBreak(skipped) {
  const b = app.breakState; if (!b) return;
  clearInterval(b.timer); app.breakState = null;
  close(els.panelBreak);
  if (b.kind === 'rest') {
    app.restClock = restDone(app.restClock || newClock(), Date.now(), skipped);
    toast(skipped ? '이번만 건너뛰었어요' : '잘 쉬었어요! 다시 시작해요', 3000);
    return;
  }
  if (!skipped && !app.mouseMode) noteActivity({ sec: b.drill.sec - Math.max(0, b.left) }, 300);
  practiceNext();
}
function stopPractice() {
  const b = app.breakState; if (b) clearInterval(b.timer);
  app.breakState = null; close(els.panelBreak);
  app.practice = null; app.course = null; restorePlayTime(); updateHud();
  backToPicker(); toast('오늘의 연습을 멈췄어요');
}
/** 연습 기록 한 줄 (이 기기에, 회원은 조금 뒤 계정에도). 오늘 처음 도장을 받으면 앞의 알림이 끝난 뒤 알려 준다 */
function noteActivity(a, delay = 0) {
  try {
    const r = logActivity(a); keepRoom();
    if (r.stamped) { const s = weekSummary(loadWeekLog()); track('week_stamp', { count: s.stamps }); if (s.stamps === s.goal) track('week_goal', { goal: s.goal }); }
    if (r.stamped) setTimeout(() => { const s = weekSummary(loadWeekLog()); softToast(`오늘 도장 받았어요! 이번 주 ${Math.min(s.stamps, s.goal)}/${s.goal}번`, 3600, () => sfx.stamp?.()); }, delay);
  } catch (e) { console.warn('week log', e); }
}
/** 보호자 주간 한 장의 숫자를 지금 것으로 */
function paintWeek() {
  const w = planWeakest();
  const weakName = w ? ABILITIES.find((a) => a.id === w)?.name : null;
  app.weekView = weekData(loadWeekLog(), { ageGroup: myAgeGroup(), abilities: ABILITIES.map((a) => ({ id: a.id, name: a.name })), weakName, total: touchTotal(), grown: growList(true).slice(0, 2).map((g) => ({ name: findMode(g.modeId)?.name || '', text: growText(g) })) });
  $('#week-here').classList.toggle('hidden', !!app.account?.current?.()); // 회원은 다른 기기에서 한 것도 센다 (practice.js)
  $('#week-body').innerHTML = weekHtml(app.weekView, { esc, lang: getLang() });
}
/** 보호자 주간 한 장. done: 오늘의 연습을 막 마쳤을 때 (도장) */
function openWeek(done) {
  $('#week-done').classList.toggle('hidden', !done);
  paintWeek(); open(els.panelWeek); freshen();
  if (done) setTimeout(() => { renderStamp($('#week-done .stamp')); sfx.stamp?.(); }, 300);
}
function saveWeekImage() {
  const w = app.weekView; if (!w) return;
  const cv = drawWeekCard(w, { tr, lang: getLang() });
  cv.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'puck-trainer-week.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('그림을 저장했어요');
  }, 'image/png');
}
function initPractice() {
  $('#daily-pop').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeDailyPop(); });
  $('#btn-break-done').addEventListener('click', () => endBreak(false));
  $('#btn-break-skip').addEventListener('click', () => endBreak(true));
  $('#btn-break-stop').addEventListener('click', stopPractice);
  $('#btn-week-save').addEventListener('click', saveWeekImage);
  initComeback();
}
// =============== 다시 올 이유: 지금까지 터치, 지난주보다, 다음에 할 게임, 내 유니폼 (src/comeback.js, src/jersey.js, 2026-12-24) ===============
/** 이 판에서 게임이 인정한 터치 수 (자유 연습은 퍽 방향이 바뀐 수) */
function playTouches(r) { return (r.v1 ? r.v1.touches : tracker.touches) || 0; }
/** 지금까지 터치: 로그인했으면 계정의 수, 아니면 이 기기의 수 */
function touchTotal() { const u = app.account?.current?.(); return u && app.acct?.uid === u.id ? app.acct.touches : loadTouches(); }
/** 계정에도 이 기기에도 아무것도 없는 새 아이디 (부모가 만들어 둔 것): 가입한 것처럼 손님으로 모은 것을 이어받는다 */
function takeGuest(act) {
  if (act.totals.games || !app.roomJob?.bare || loadJersey() || loadProgress().plays) return false;
  setWho(whoAmI(), true); keepRoom(); return true;
}
/** 계정의 기록을 읽었을 때: 이 기기에 없던 별, 연습한 날, 배지를 채우고 (from-account.js) 그 사람의 터치 수를 적어 둔다 (방금 한 판이 서버에 닿기 전이면 큰 쪽) */
function noteAccount(uid, act, best) {
  if (!act || uid !== whoAmI()) return false; // 읽는 사이에 사람이 바뀌었으면 버린다
  const first = app.acct?.uid !== uid, fresh = !act.totals.games;
  if (first) takeGuest(act);
  const more = fillFromAccount(act, best);
  app.acct = { uid, act, touches: memberTouches(act.totals.touches, fresh, first ? 0 : app.acct.touches) };
  if ((first || more) && !ITCH) syncRoom(roomFacts(), undefined, undefined, true); // 전부터 있던 것으로 받은 물건에 오늘 날짜를 적지 않게
  return true;
}
/** 한 판 뒤: 터치를 더하고, 점수를 그날 칸에 적고, 지난번에 골라 둔 게임을 했으면 지운다. 결과 창이 쓸 것 { touches, total, mark, grow, score } */
function noteComeback(result) {
  if (app.mouseMode || app.versus || isUnreliable(result) || !(result.elapsed >= 3)) return null;
  const id = result.mode.id, touches = playTouches(result), before = touchTotal();
  addTouches(touches); if (app.acct?.uid === app.account?.current?.()?.id && app.acct) app.acct.touches += touches;
  const total = touchTotal(), mark = lastMark(total) > lastMark(before) ? lastMark(total) : 0;
  if (mark) track('touch_mark', { count: mark });
  let grow = null, score = null;
  if (result.reason !== 'manual' && id !== 'free' && Number(result.score) > 0) {
    const key = growKey(id, result.level, result.v1?.dur || result.limit, result.invisible), shown = result.shown ?? result.score;
    logScore(key, shown); score = { key, shown: Number(shown) };
    const g = grewSince(key); if (g && shown >= g.from) grow = g; // 이번 판이 앞 평균보다 낮으면 말하지 않는다
    const nx = loadNext(); if (nx?.id === id && !app.pickedNow) { saveNext(null); track('next_done', { mode: id, days: daysSince(nx.day) }); }
  }
  return { touches, total, mark, grow, score };
}
function growHtml(g) { return g ? `<span class="grow">${growText(g)}</span>` : ''; }
/** 지금까지 터치와 다음 이정표까지 막대 (결과, 끝내기, 다시 온 화면, 선수 카드가 같이 쓴다). add: 이번에 더한 수, mark: 방금 넘은 이정표 */
function touchWay(total, add = 0, mark = 0) {
  const n = (v) => v.toLocaleString(getLang());
  return `<span class="tw-sum"><small>지금까지 터치</small><b>${n(total)}</b>${add ? `<em>+${n(add)}</em>` : ''}</span><i class="tw-bar" style="--p:${mark ? 100 : Math.round(markPart(total) * 100)}%" aria-hidden="true"></i><small class="tw-goal">${mark ? `${n(mark)}번 넘었어요!` : `다음 ${n(nextMark(total))}번`}</small>`;
}
function touchHtml(b) { return b?.touches ? `<div class="stat full tw${b.mark ? ' on' : ''}">${touchWay(b.total, b.touches, b.mark)}</div>` : ''; }

/** 가장 약한 능력: 회원은 계정 기록으로, 손님은 이 기기의 최고 기록으로 (기록이 없으면 null) */
function weakAbility() { const r = abilityNow(); return r.count ? r.weakest?.id : null; }
function abilityNow() { return app.abilityRes || computeAbilities(monthBests(null, Object.entries(loadScores()).map(([mode, score]) => ({ mode, score, at: Date.now() })))); }
/** 고를 수 있는 게임 13개와 능력 (코스 차례대로) */
const NEXT_GAMES = COURSES.flatMap((c) => c.steps.map((s) => ({ id: s.mode, ability: c.id })));
/** 카드 아래 한 줄: 왜 이 게임인지 */
function nextWhy({ id, why }) {
  if (why === 'new') return '처음 해 봐요';
  if (why === 'weak') return `${ABILITIES.find((a) => id in a.games)?.name} 키우기`;
  if (why === 'old') return '오랜만이에요';
  const key = rankKey(id, 60, false, settings.difficulty), raw = loadScores()[key], s = raw === undefined ? null : nextStar(id, raw, STARS_60.map((x) => Math.ceil(x / scoreScale(key))), scoreScale(key));
  return !s ? '한 번 더!' : s.stars < 3 ? `별 ${s.stars + 1}개까지 ${s.need}점` : `내 최고 ${shownScore(key, raw)}점 넘기`;
}
/** 오늘은 여기까지 (결과 창의 '오늘은 그만'). done: 오늘의 연습을 마쳤을 때. 오늘 한 것, 지금까지 터치, 늘었으면 한 줄, 다음에 할 게임 하나 */
function openFinish(done = false) {
  const log = loadWeekLog(), d = log.days[dayKey()] || {}, w = weekSummary(log), scores = Object.keys(loadScores()).map((k) => /^v2_([a-z0-9]+)@/.exec(k)?.[1]).filter(Boolean), days = lastPlayed();
  $('#finish-title').textContent = done ? '오늘의 연습 끝!' : '오늘은 여기까지!';
  // 아이가 볼 것만: 시간과 자세한 숫자는 보호자 주간에. 이번 주는 숫자 대신 도장 (1/2 는 못 한 숙제처럼 보인다)
  const got = Math.min(w.stamps, w.goal), said = `${w.goal}번 중 ${got}번`;
  const stamps = `<i class="fn-stamps" role="img" aria-label="${said}">${Array.from({ length: w.goal }, (_, i) => `<i class="${i < got ? 'on' : ''}"></i>`).join('')}</i>`;
  const cells = [['오늘 게임', getLang() === 'ko' ? `${d.plays || 0}판` : d.plays || 0], ['오늘 터치', (d.touches || 0).toLocaleString(getLang())], ['이번 주', stamps]];
  const total = touchTotal();
  $('#finish-body').innerHTML = `${done ? '<div class="fn-stamp course-stamp"><div class="stamp" aria-label="완주"></div></div>' : ''}<div class="fn-day">${cells.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</div>`
    + (total ? `<div class="tw">${touchWay(total)}</div>` : '')
    + growList().slice(0, 2).map((g) => `<p class="fn-grow"><b>${esc(findMode(g.modeId)?.name || '')}</b> <span class="grow">${growText(g)}</span></p>`).join('');
  const news = ITCH ? [] : unseenItems();
  if (news.length) $('#finish-body').insertAdjacentHTML('beforeend', `<button type="button" class="fn-room" data-open-room="finish"><span class="fn-got">${news.slice(0, 4).map((id) => `<img src="/img/room/${id}.webp" alt="">`).join('')}</span><b>내 방에 새로 왔어요</b><em>보러 가기</em></button>`);
  app.nextList = suggestNext({ last: app.lastMode, played: new Set([...scores, ...Object.keys(days)]), weak: weakAbility(), days }, NEXT_GAMES);
  const cur = loadNext()?.id;
  $('#finish-next').innerHTML = app.nextList.map((x) => `<button type="button" role="radio" aria-checked="${x.id === cur}" data-next="${x.id}">${drillSvg(x.id)}<b>${esc(findMode(x.id).name)}</b><small>${nextWhy(x)}</small></button>`).join('');
  paintFinishMsg();
  close(els.panelResult); open(els.panelFinish);
  if (done) setTimeout(() => { renderStamp($('#finish-body .stamp')); sfx.stamp?.(); }, 300);
  track('finish_open', { from: done ? 'practice' : 'result' });
}
/** 결과 창 오른쪽 위: '오늘은 그만' 하나만. 그때는 닫기를 감춘다 (닫기는 아래 '게임 고르기'와 같은 일이라 둘이 나란하면 헷갈린다. Esc 는 그대로) */
function showFinishButton(on) { $('#btn-result-finish').classList.toggle('hidden', !on); $('[data-close="panel-result"]').classList.toggle('hidden', on); }
function paintFinishMsg() {
  const m = findMode($('#finish-next [aria-checked="true"]')?.dataset.next);
  $('#finish-msg').textContent = m ? `다음에 오면 ${m.name}부터 시작해요` : '골라 두면 다음에 와서 바로 시작해요';
}
/** 유니폼 그림 칸(캔버스)에 내 유니폼을. 아직 안 만들었으면 처음 유니폼 */
function paintJersey(cv) { drawJersey(cv, loadJersey() || FIRST_JERSEY).then(() => { cv.classList.add('on'); }, () => {}); }
/** 다시 온 화면의 환영 띠 오른쪽: 액자에 내 유니폼이 걸린 작은 방 */
function paintStartJersey() {
  if (ITCH || !splashIsBack()) return;
  const cv = $('#back-jersey'), one = document.createElement('canvas'), turn = app.backTurn = (app.backTurn || 0) + 1; one.width = 216; one.height = 220;
  drawJersey(one, loadJersey() || FIRST_JERSEY, { wall: false }).then(() => {
    if (turn !== app.backTurn) return; // 그리는 사이에 사람이 바뀌었다
    const g = cv.getContext('2d'); g.clearRect(0, 0, 400, 320); g.shadowColor = 'rgba(20,34,58,.45)'; g.shadowBlur = 7; g.shadowOffsetX = 5; g.shadowOffsetY = 6; g.drawImage(one, 92, 30); cv.classList.add('on');
  }, () => {});
}
/** 유니폼 만들기 창 (src/jersey-maker.js 는 열 때 받는다) */
async function openJersey(from) {
  const u = app.account?.current?.();
  try {
    const { mountMaker } = await import('./jersey-maker.js');
    await mountMaker($('#jersey-maker'), { from, first: u ? { name: u.nick, num: u.number ?? '' } : null, onDone: () => $('[data-close="panel-jersey"]').click() });
    open($('#panel-jersey'));
  } catch { toast('유니폼을 불러오지 못했어요. 인터넷 연결을 확인해 주세요', 4000); }
}
// =============== 내 방 (src/room.js 화면, src/room-items.js 물건과 받는 조건) ===============
const roomOpen = () => !$('#panel-room').classList.contains('hidden');
/** 방이 보여 줄 지금 기록 */
function roomFacts() {
  const p = loadProgress(), c = growthCtx();
  return { badges: p.badges, courses: p.courses, touches: touchTotal(), stars: c.totalStars, combo: p.comboBest, weekDays: c.week, games: p.games.length, plays: p.plays, courseRuns: p.courseRuns, train: p.train, starMap: loadStars(), days: c.days, res: abilityNow() };
}
const roomHooks = {
  moved: () => keepRoom(), facts: roomFacts, lang: getLang, track, say: (s) => toast(s, 2600), sound: (n) => (n === 'got' ? sfx.badge?.() : sfx.tick?.()),
  day: (key) => { const [y, m, d] = key.split('-').map(Number); return new Intl.DateTimeFormat(getLang(), { month: 'long', day: 'numeric' }).format(new Date(y, m - 1, d)); },
  week: () => weekStamps(loadWeekLog()).map((x) => ({ letter: dowLetter(x.day, getLang()), stamp: x.stamp })),
  open: { shirt: () => openJersey('room'), chart: () => openPlayerCard(), week: () => openWeek(false), cup: () => openWins(), item: (id) => openWins(id), play: playFromRoom },
};
/** 방의 제목 줄: 누구의 방인지. 그 아래에는 '계정에 저장돼요'라고 알리기 전에 만든 유니폼이 있을 때만, 계정에도 저장할지 한 번 묻는다. 손님에게는 유니폼이 걸린 뒤에 가입을 권한다 (room-items.js joinAsk) */
function paintRoomTop() {
  const u = app.account?.current?.(), h = $('#panel-room h2'); let nick = u?.nick || '';
  if (!u && whoAmI()) try { nick = localStorage.getItem(ROOM_NICK) || ''; } catch { /* 내 방 */ } // 계정을 불러오기 전이나 인터넷이 끊긴 날: 지난번 사람의 방이 보인다 (whoNow)
  h.toggleAttribute('data-ugc', !!nick); h.textContent = nick ? tr('{0}의 방').replace('{0}', nick) : '내 방'; // 별명은 번역하지 않는다
  h.classList.toggle('long', [...h.textContent].reduce((n, c) => n + (c > '\u2e80' ? 1 : 0.6), 0) > 8.5); // 휴대폰에서 긴 별명은 작은 글자로 (room.css)
  $('#room-ask').hidden = !(u && app.roomJob?.at && loadJersey() && jerseyAt() === null);
  const join = $('#room-join'), guest = !u && !whoAmI() && !!app.account && !app.account.offline && !ITCH;
  join.hidden = !(guest && loadJersey() && joinAsk()); if (!join.hidden && !app.joinSaid) { app.joinSaid = true; track('join_ask', { from: 'room' }); }
}
/** from: home(첫 페이지에서) | start | back | pick | finish */
async function openRoom(from) {
  try {
    const { mountRoom } = await import('./room.js');
    if (from === 'finish') { close(els.panelFinish); app.finishAfterRoom = true; }
    await mountRoom($('#room-view'), roomHooks); paintRoomTop();
    open($('#panel-room')); track('room_open', { from });
    freshen();
    if (!app.abilityRes) loadMyHex(); // 읽고 나면 방을 다시 칠한다 (paintWho)
  } catch { toast('방을 불러오지 못했어요. 인터넷 연결을 확인해 주세요', 4000); }
}
async function openWins(id = null) {
  const { openWins: show } = await import('./room-case.js');
  await show($('#wins-body'), roomHooks, id); open($('#panel-wins')); track('room_wins', { item: id || 'all' });
}
/** 자랑하기: 방과 진열장을 한 장에 (src/room-card.js). 그림은 창이 열린 뒤에 그린다 */
async function openBrag(from) {
  try {
    const { openCard } = await import('./room-card.js'), nick = app.account?.current?.()?.nick || '';
    open($('#panel-brag')); track('room_brag', { from });
    await openCard($('#brag-body'), { facts: roomFacts, week: roomHooks.week, lang: getLang, title: () => (nick ? `${nick}의 방` : '내 방'), nick: !!nick, track, say: (s) => toast(s, 2600) });
  } catch { close($('#panel-brag')); toast('방을 불러오지 못했어요. 인터넷 연결을 확인해 주세요', 4000); }
}
/** 방의 노란 단추: 카메라가 켜져 있으면 고르기 창으로, 준비를 마친 기기면 카메라를 켜고 바로, 처음이면 시작 화면으로 */
function playFromRoom() {
  app.finishAfterRoom = false; $('[data-close="panel-room"]').click();
  if (!app.started && splashIsBack()) $(loadNext() ? '#btn-back-next' : '#btn-back-game').click();
}
function initRoom() {
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-open-room], [data-brag]'); if (b) b.dataset.brag ? openBrag(b.dataset.brag) : openRoom(b.dataset.openRoom); });
  $('#room-ask').addEventListener('click', (e) => { const b = e.target.closest('[data-keep]'); if (!b) return; saveJersey(loadJersey(), undefined, b.dataset.keep === 'yes' ? undefined : 0); paintRoomTop(); syncMyRoom(); sfx.uiConfirm?.(); });
  $('#room-join').addEventListener('click', (e) => {
    const b = e.target.closest('[data-join]'); if (!b) return;
    if (b.dataset.join === 'later') { joinLater(); paintRoomTop(); track('join_later', { from: 'room' }); return; }
    if (jerseyAt() === null) saveJersey(loadJersey()); // '이 방이 계정에 저장돼요'를 보고 눌렀다: 예전에 만든 유니폼도 따로 묻지 않는다
    openLogin('register'); track('join_click', { from: 'room' });
  });
  $('[data-close="panel-room"]').addEventListener('click', () => { syncMyRoom(); paintStartJersey(); if (app.finishAfterRoom) { app.finishAfterRoom = false; openFinish(); } });
  $('[data-close="panel-wins"]').addEventListener('click', () => { const w = $('#wins-body'); w.wins?.(); w.wins = null; });
  if (location.hash === '#room' && !ITCH) { history.replaceState(null, '', location.pathname + location.search); openRoom('home'); } // 첫 페이지의 '내 방 꾸미기'
}
function initComeback() {
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-open-jersey]'); if (b) openJersey(b.dataset.openJersey); });
  $('[data-close="panel-jersey"]').addEventListener('click', () => { syncMyRoom(); paintStartJersey(); if (!$('#panel-card').classList.contains('hidden')) openPlayerCard(); if (roomOpen()) { paintRoomTop(); $('#room-view').room?.paint(); } });
  initRoom();
  $('#btn-result-finish').addEventListener('click', () => { app.practice = null; app.courseNext = app.courseAgain = null; openFinish(); });
  $('#finish-next').addEventListener('click', (e) => {
    const b = e.target.closest('[data-next]'); if (!b) return;
    const off = b.getAttribute('aria-checked') === 'true'; // 다시 누르면 고르지 않은 것으로
    $$('#finish-next [data-next]').forEach((x) => x.setAttribute('aria-checked', String(x === b && !off)));
    saveNext(off ? null : b.dataset.next); app.pickedNow = !off; sfx.uiConfirm?.(); paintFinishMsg();
    if (!off) $('#btn-finish').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); // 낮은 화면(눕힌 휴대폰)에서는 '다 했어요'가 아래에 숨어 있다. 이미 보이면 움직이지 않는다
    if (!off) track('next_pick', { mode: b.dataset.next, why: app.nextList?.find((x) => x.id === b.dataset.next)?.why });
  });
  $('#btn-finish').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    track('finish_done', { picked: loadNext() ? 'yes' : 'no' });
    await Promise.all([app.account?.settled?.(), roomSoon()]); // 회원: 방금 한 판과 방이 서버에 닿은 뒤에 (먼저 새로 열면 기록이 사라진다)
    location.reload(); // 카메라가 꺼지고 첫 화면으로
  });
  $('#btn-finish-week').addEventListener('click', () => { close(els.panelFinish); openWeek(false); app.weekFromFinish = true; });
  $('[data-close="panel-week"]').addEventListener('click', () => { if (app.weekFromFinish) { app.weekFromFinish = false; open(els.panelFinish); } }); // 보고 닫으면 끝내기 창으로 돌아온다
  $('#btn-finish-cal').addEventListener('click', addPracticeCalendar);
}
// =============== 선수 성장: 레벨, 배지, 훈련 포인트, 라커 (src/progress.js) ===============
function growthCtx() {
  const d = loadDaily();
  return { totalStars: totalStars(loadStars()), days: d.days.length, week: weekDays(d.days), today: d.day };
}
function curXp() { const c = growthCtx(); return xpOf({ stars: c.totalStars, days: c.days, courseRuns: loadProgress().courseRuns }); }
function growth(ev) { try { return applyProgress(ev, growthCtx()); } catch (e) { console.warn('progress', e); return null; } }
/** 새 배지와 레벨 업: 앞의 알림이 끝난 뒤 하나씩 */
function announceGrowth(g, delay = 500, skipTrain = false) {
  if (!g) return;
  keepRoom();
  const q = [];
  for (const b of g.newBadges || []) { app.freshBadges = [...(app.freshBadges || []), b.id]; if (ITCH) q.push(() => softToast(`새 배지! ${b.name}: ${b.desc}`, 3400, () => sfx.badge?.())); }
  if (!ITCH) for (const id of syncRoom(roomFacts()).fresh.slice(0, 2)) q.push(() => softToast(`내 방에 새로 왔어요: ${itemName(id)}`, 3600, () => sfx.badge?.(), `/img/room/${id}.webp`));
  if (g.levelUp) app.freshLevel = g.levelUp.to.id;
  if (g.levelUp) q.push(() => softToast(`레벨 업! ${g.levelUp.to.name} (${g.levelUp.to.ko})`, 3600, () => sfx.levelUp?.()));
  q.forEach((f, i) => setTimeout(f, delay + i * 1700));
}
/** 선수 카드 열기 */
/** "Prospect까지 5" */
function xpLeftText(name, n) { return `${name}까지 ${n}`; }
function openPlayerCard() {
  const p = loadProgress(), c = growthCtx();
  const xp = xpOf({ stars: c.totalStars, days: c.days, courseRuns: p.courseRuns }), L = levelOf(xp);
  const lk = loadLocker(L.i, p.badges);
  const u = app.account?.current?.();
  const nick = u?.nick ? esc(u.nick) : '나';
  const ovr = ovrIfEnough(app.abilityRes);
  const train = ABILITIES.map((a) => `<span class="pc-train-item"><small>${esc(a.name)}</small><b>${p.train[a.id] || 0}</b></span>`).join('');
  $('#player-card').className = `player-card ${lk.frame} ${lk.tape} ${lk.rim}`;
  $('#player-card').innerHTML = `
    <div class="pc-top"><span class="pc-level" data-level="${L.lv.id}">${esc(L.lv.name)}</span>${ovr != null ? `<span class="pc-ovr"><small>OVR</small><b>${ovr}</b></span>` : ''}</div>
    <div class="pc-nick">${nick}</div>
    <div class="pc-duo">${ITCH ? '' : `<button type="button" class="pc-jersey${loadJersey() ? ' mine' : ''}" data-open-jersey="card"><canvas width="400" height="340" aria-hidden="true"></canvas><span>${loadJersey() ? '유니폼 바꾸기' : '내 유니폼 만들기'}</span><i class="pen" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/></svg></i></button>`}<div class="pc-hex">${hexMini(app.abilityRes)}</div></div>
    ${ovr == null ? '<p class="pc-note">다섯 능력을 모두 기록하면 종합 점수(OVR)가 나와요</p>' : ''}
    <div class="pc-xp"><span>${esc(L.lv.ko)}</span><span class="pc-xp-bar"><i style="--p:${Math.round(L.pct * 100)}%"></i></span><span>${esc(L.next ? xpLeftText(L.next.name, L.next.xp - xp) : '최고 레벨')}</span></div>
    <div class="pc-stats"><span><small>모은 별</small><b>★ ${c.totalStars}</b></span><span><small>훈련한 날</small><b>${c.days}일</b></span><span><small>최고 콤보</small><b>${p.comboBest}</b></span><span><small>코스 완주</small><b>${p.courseRuns}</b></span></div>
    ${touchTotal() ? `<div class="tw">${touchWay(touchTotal())}</div>` : ''}
    <small class="pc-train-label">코스 훈련 포인트</small><div class="pc-train">${train}</div>
    ${lk.patch ? `<span class="pc-patch ${lk.patch}">${esc(LOCKER.find((x) => x.id === lk.patch)?.name || '')}</span>` : ''}`;
  $('#pc-badges').innerHTML = BADGES.map((b) => `<div class="pc-badge${p.badges[b.id] ? ' got' : ''}" data-badge="${b.id}"><i aria-hidden="true"></i><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join('');
  const kinds = { frame: '카드 틀', tape: '테이프', rim: '퍽 테두리', patch: '패치' };
  $('#pc-locker').innerHTML = Object.entries(kinds).map(([k, label]) => {
    const list = LOCKER.filter((x) => x.kind === k); // data-n: 한 줄에 몇 칸인지 (style.css)
    return `<div class="pc-lk-row" data-n="${list.length}"><small>${label}</small>${list.map((it) => {
      const on = lockerOpen(it, L.i, p.badges), cur = lk[k] === it.id;
      return `<button type="button" class="pc-lk${cur ? ' active' : ''}" data-lk="${it.id}" data-kind="${k}" ${on ? '' : 'disabled'} title="${on ? '' : esc(lockTitle(it))}">${esc(it.name)}${on ? '' : `<em>${esc(unlockText(it))}</em>`}</button>`;
    }).join('')}</div>`;
  }).join('');
  mountPlayerArt($('#panel-card')); // 레벨 엠블럼, 패치, 카드 퍽, 배지 그림, 라커 미리보기
  setLevelProgress($('#player-card .pc-xp'), Math.round(L.pct * 100));
  const jc = $('#player-card .pc-jersey canvas'); if (jc) paintJersey(jc);
  open($('#panel-card'));
  for (const id of app.freshBadges || []) { const el = $(`#pc-badges [data-badge="${id}"]`); if (el) playBadge(el, id, null); }
  if (app.freshLevel) { const el = $('#player-card .pc-level'); if (el) playLevelUp(el, app.freshLevel, null); }
  app.freshBadges = []; app.freshLevel = null;
  if (!app.abilityRes) loadMyHex().then(() => { if (!$('#panel-card').classList.contains('hidden') && app.abilityRes) openPlayerCard(); });
}
document.addEventListener('click', (e) => {
  if (e.target.closest?.('[data-open-card]')) { openPlayerCard(); return; }
  const b = e.target.closest?.('#pc-locker [data-lk]'); if (!b || b.disabled) return;
  const p = loadProgress(), c = growthCtx(), L = levelOf(xpOf({ stars: c.totalStars, days: c.days, courseRuns: p.courseRuns }));
  const cur = loadLocker(L.i, p.badges);
  cur[b.dataset.kind] = b.dataset.kind === 'patch' && cur.patch === b.dataset.lk ? null : b.dataset.lk; // 패치는 다시 누르면 뗀다
  saveLocker(cur); keepRoom(); sfx.uiConfirm?.(); openPlayerCard();
});

/** 시작할 때: 같은 조건(게임, 난이도, 판 길이)의 유령 기록을 불러오고, 1초마다 점수를 적을 준비 */
function startGhost() {
  app.ghostRun = null;
  if (!(game.limit > 0) || game.mode.id === 'free' || app.versus || app.course) return; // 코스는 게임마다 길이가 달라 유령 없음 (시안)
  const key = ghostKey(game.mode.id, modeLevel(game.mode.id, game.difficulty), game.limit), ref = ghostRef();
  app.ghostRun = { key, ref, pts: [], ghost: getGhost(key, ref) };
}
/** HUD: 1초마다 점수를 적고, 같은 시각 유령 점수와 비교한 한 줄 */
function stepGhost() {
  const g = app.ghostRun, el = $('#hud-ghost');
  if (!g || !g.ghost || !game.running) { if (el && !el.hidden) { el.hidden = true; el.innerHTML = ''; } return; }
  const s = Math.floor(game.elapsed);
  while (g.pts.length <= s) g.pts.push(game.score);
  g.pts[s] = game.score;
  const gs = ghostAt(g.ghost, game.elapsed);
  renderGhost(el, Math.round(game.shownScore - Math.round(gs * game.scoreK)), g.ref === 'last' ? '지난번' : '최고 기록'); // 보이는 점수로 비교 (유령 그림, 앞서면 파랑)
}
/** 끝날 때: 끝까지 한 판만 유령으로 보관 (체험 모드, 중지한 판은 빼고) */
function endGhost(result) {
  const g = app.ghostRun;
  if (!g || app.mouseMode || result.reason === 'manual') return;
  g.pts.push(result.score);
  saveGhost(g.key, g.pts, result.score);
}
/** 결과 화면: 다음 판에 비교할 유령 (최고 기록 / 지난번) */
function ghostRefHtml() {
  const r = ghostRef();
  return `<div class="stat full ghost-ref"><small>다음 판 비교 대상</small><span class="seg"><button type="button" data-ghost="best" class="${r === 'best' ? 'active' : ''}">최고 기록</button><button type="button" data-ghost="last" class="${r === 'last' ? 'active' : ''}">지난번</button></span></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.ghost-ref [data-ghost]'); if (!b) return;
  setGhostRef(b.dataset.ghost);
  b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
});

/** HUD 다음 별 목표: 작은 별 3칸(그림)과 "3점만 더!" (같은 내용이면 다시 그리지 않음) */
function paintStarGoal(tg) {
  const el = $('#hud-star');
  if (!tg) { if (el.innerHTML) { el.innerHTML = ''; el.dataset.goalKey = ''; } return; }
  const s = nextStar(game.mode.id, game.score, tg, game.scoreK);
  const key = `${s.stars}:${s.need}`;
  if (el.dataset.goalKey === key) return;
  el.dataset.goalKey = key;
  el.innerHTML = '<span class="card-stars"></span><span class="pdt-goal-text"></span>';
  renderCardStars(el.querySelector('.card-stars'), s.stars);
  el.querySelector('.pdt-goal-text').textContent = s.stars >= 3 ? '완벽해요!' : needText(s.need, s.unit);
  el.classList.toggle('is-complete', s.stars >= 3);
}

/** 결과의 별 칸: 별이 하나씩 도장처럼 찍히고(CSS 애니메이션), 한마디와 다음 별까지 남은 목표 */
function starRowHtml(si, modeId, k = 1) {
  const n = si.stars, t = si.targets, sv = si.save || {};
  const stars = ''; // 그림 별은 결과가 열린 뒤 prepareResultStars 로 채우고, 별 소리와 같은 순간에 하나씩 켠다 (playStarSounds)
  // 별 3개 뒤에도 다음 목표 하나 (2026-12-20 점검: '완벽한 도전!'에서 목표가 사라져 다음 판을 할 이유가 없었다)
  const top = settings.difficulty === 'hard' ? '다음 목표: 내 최고 기록 넘기' : '다음 목표: 어려움에서 별 3개';
  const next = `<span class="star-next">${n < 3 ? nextFromText(starText(n + 1), Math.ceil(t[n] * k), k === 1 ? modeUnit(modeId) : '점') : tr(top)}</span>`;
  const gain = sv.gained > 0 ? `<em class="star-gain">새 별 +${sv.gained}</em>` : '';
  return `<div class="stat full star-result" data-stars="${n}" ><div class="stars">${stars}</div><small>${n === 0 && si.firstEver ? '첫 게임 성공!' : STAR_WORDS[n]}</small>${gain}${next}</div>`;
}
const modeUnit = (id) => ({ wide: '번', quick: '번', shuttle: '번', widths: '번', n2w: '번', tempo: '박자' })[id] || '점';
/** 별 소리: 화면의 도장 시간에 맞춰 하나씩 (0개면 부드러운 소리 하나) */
function playStarSounds(n) {
  const el = $('#result-body .star-result .stars');
  if (el) prepareResultStars(el);
  if (n <= 0) { setTimeout(() => sfx.softMiss?.(), 450); return; }
  for (let i = 0; i < n; i++) setTimeout(() => { revealResultStar($('#result-body .star-result .stars'), i + 1); sfx.star ? sfx.star(i + 1) : sfx.target(); }, 450 + i * 300); // 별이 찍히는 순간과 소리를 같은 타이머로 (450, 750, 1050ms)
}

// =============== 결과 공유 카드 (src/share-card.js) ===============
/** 카드에 넣지 않는 결과 숫자: 감점·추적률·시간처럼 자랑이 아닌 것 */
const CARD_SKIP = new Set(['점수', '충돌', '콘 충돌', '퍽 추적률', '게임 시간', '레벨']);

/** 카드 크기 고르기 (card 4:5 = 피드·카톡, story 9:16 = 스토리·쇼츠·틱톡): 이 기기에서 마지막에 고른 크기를 기억한다 */
const CARD_SIZE_KEY = 'puck-trainer.cardSize.v1';
/** 통계(share_card 의 size)에 보내는 값: 비율만 */
const CARD_RATIO = { card: '4:5', story: '9:16' };

function setupCardSize() {
  try { const s = localStorage.getItem(CARD_SIZE_KEY); app.cardSize = CARD_SIZES.includes(s) ? s : CARD_SIZES[0]; } catch { app.cardSize = CARD_SIZES[0]; }
  $$('#card-size button').forEach((b) => b.addEventListener('click', () => {
    app.cardSize = b.dataset.size;
    try { localStorage.setItem(CARD_SIZE_KEY, app.cardSize); } catch { /* 사생활 보호 모드: 이번 방문만 */ }
    paintCardSize();
  }));
  paintCardSize();
}

/** 지금 공유할 크기: 고른 크기 (그 그림을 못 만들었으면 만든 쪽) */
const cardPick = () => (app.card?.[app.cardSize] ? app.cardSize : CARD_SIZES.find((s) => app.card?.[s]) || app.cardSize || CARD_SIZES[0]);

/** 크기 단추 (못 만든 크기는 누를 수 없게) · 그 크기가 맞는 곳 한 줄 */
function paintCardSize() {
  const pick = cardPick();
  $$('#card-size button').forEach((b) => {
    const on = b.dataset.size === pick;
    b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on));
    b.disabled = !!app.card && !app.card[b.dataset.size];
  });
  $$('#result-card [data-size-hint]').forEach((el) => el.classList.toggle('hidden', el.dataset.sizeHint !== pick));
}

/**
 * 카메라로 끝까지 한 판(체험·대결·중지·자유 연습·0점 빼고)이면 결과 화면이 열릴 때 두 크기(4:5 카드·9:16 스토리)의 그림을 미리 만들어 두고
 * [크기 고르기] + [결과 카드 공유] 를 보인다. 아이폰 사파리는 버튼을 누른 그 순간에만 공유 시트를 열어 주므로, 누른 뒤에 그리면 늦다
 */
function prepareCard(result, isBest, title) {
  const row = $('#result-card');
  row.classList.add('hidden');
  app.card = null;
  const score = result.shown ?? Math.round(Number(result.score) || 0);
  if (app.mouseMode || app.versus || result.reason === 'manual' || result.mode.id === 'free' || !(score > 0)) return;
  const plain = (v) => String(v).replace(/<[^>]*>/g, '');
  const stats = result.items.filter(([k]) => !CARD_SKIP.has(k)).slice(0, 3).map(([k, v]) => [tr(k), plain(v)]);
  const m = result.mode, level = m.levels ? result.level || 'normal' : 'normal', seconds = m.timed ? result.seconds || result.limit || 60 : 60;
  const sub = [m.timed ? timeLabel(m, seconds) : '', m.levels ? levelLabel(level) : '', result.invisible ? '투명' : ''].filter(Boolean).map((x) => tr(x)).join(getLang() === 'ja' ? '、' : ', ');
  const data = {
    title: tr(title), modeName: tr(m.name), sub, score, isBest, stats, modeId: m.id, level,
    tier: { easy: 'Rookie', normal: 'Pro', hard: 'All-Star' }[level], code: m.id.slice(0, 3),
  };
  // 크기마다 같은 기록 + 같은 도전 링크(세로 카드만 utm_content=story)
  Promise.all(CARD_SIZES.map((size) => {
    const d = { ...data, size, link: shareLink({ modeId: m.id, seconds, level, score, size }) };
    return makeCard(d, size).then((blob) => (blob ? { ...d, blob } : null), () => null);
  })).then((made) => {
    if (app.lastResult !== result) return; // 그새 다음 판이 끝남
    const cards = Object.fromEntries(made.filter(Boolean).map((c) => [c.size, c]));
    if (!Object.keys(cards).length) return;
    app.card = cards;
    paintCardSize();
    row.classList.remove('hidden');
  });
}

async function onShareCard() {
  const c = app.card?.[cardPick()];
  if (!c) return;
  const how = await shareCard(c);
  if (how === 'download') toast('이미지를 저장했어요. 공유 글과 링크도 복사했어요', 4000);
  if (how !== 'cancel') track('share_card', { mode: c.modeId, method: how, size: CARD_RATIO[c.size] });
}

// =============== 커뮤니티 ===============
// =============== 개발자에게 (커뮤니티) ===============
// 한 사람당 하나, 다시 보내면 고쳐짐. 베타 종료일 전에 보내면 3개월 이용권 추첨 대상 (30명, 운영자 화면에서 추첨)
function setupFeedback() {
  const form = $('#fb-form');
  ['fb-good', 'fb-fix'].forEach((id) => $(`#${id}`).addEventListener('input', () => countFeedback(id)));
  $('#comm-feedback').addEventListener('click', () => openFeedback());
  $('#comm-write').addEventListener('click', () => form.classList.add('hidden'));
  $('#fb-cancel').addEventListener('click', () => form.classList.add('hidden'));
  els.authWho.addEventListener('click', (e) => { if (e.target.closest('[data-feedback]')) openFeedback(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!app.account?.current()) return;
    const err = $('#fb-error');
    err.classList.add('hidden');
    const u = app.account.current();
    const entered = !FREE_FOREVER && !u.feedbackAt && !u.until && app.account.memberState() === 'beta'; // 처음 보냄 = 추첨 응모 (계속 무료가 된 뒤로는 추첨 없음)
    $('#fb-submit').disabled = true;
    try {
      await app.account.sendFeedback({ good: $('#fb-good').value, fix: $('#fb-fix').value });
      form.classList.add('hidden');
      toast(entered ? '보내 주셔서 고마워요! 3개월 이용권 추첨에 응모되었어요' : '보내 주셔서 고마워요!', 4000);
      refreshAuthUI();
    } catch (ex) {
      err.textContent = ex.message || String(ex);
      err.classList.remove('hidden');
    } finally { $('#fb-submit').disabled = false; }
  });
}

function countFeedback(id) { $(`#${id}-count`).textContent = `${$(`#${id}`).value.length}/${FEEDBACK_MAX}`; }

async function openFeedback() {
  if (!app.account?.current()) { toast('개발자에게 보내려면 로그인하세요 (시작 화면에서 로그인)'); return; }
  close(els.panelSettings);
  await community.open();
  const st = FREE_FOREVER ? 'kept' : app.account.memberState(), end = app.site?.betaEndsAt; // 계속 무료: 추첨·이용권 안내 없이
  $('#fb-intro').textContent = {
    beta: end ? `베타 기간(${shortDate(end)}까지)에 개선할 점이나 오류를 보내 주신 분 중 30명을 추첨해 3개월 이용권을 드려요. 좋았던 점, 고쳤으면 하는 점을 자유롭게 적어 주세요.`
      : '개선할 점이나 오류를 보내 주신 분 중 30명을 추첨해 3개월 이용권을 드려요. 좋았던 점, 고쳤으면 하는 점을 자유롭게 적어 주세요.',
    kept: '좋았던 점, 고쳤으면 하는 점을 자유롭게 적어 주세요. 언제든 고쳐서 다시 보낼 수 있어요.',
    coupon: app.account.current()?.coupon === EXT_PASS ? '이용 기간이 연장된 정회원이에요. 의견은 언제든 고쳐서 다시 보낼 수 있어요.'
      : '3개월 이용권으로 정회원이에요. 의견은 언제든 고쳐서 다시 보낼 수 있어요.',
    lapsed: '베타 기간이 끝나 정회원 기간이 끝났어요. 의견은 계속 보낼 수 있고, 등급은 공식 인스타 DM으로 문의해 주세요.',
  }[st] || '좋았던 점, 고쳤으면 하는 점을 자유롭게 적어 주세요.';
  $('#fb-error').classList.add('hidden');
  let prev = null;
  try { prev = await app.account.getMyFeedback(); } catch { prev = null; }
  $('#fb-good').value = prev?.good || '';
  $('#fb-fix').value = prev?.fix || '';
  ['fb-good', 'fb-fix'].forEach(countFeedback);
  $('#fb-submit').textContent = prev ? '고쳐서 보내기' : '보내기';
  const form = $('#fb-form');
  form.classList.remove('hidden');
  form.scrollIntoView({ block: 'nearest' });
  $('#fb-good').focus();
}

function setupCommunity() {
  community = initCommunity({
    getUser: () => app.account?.current() || null,
    blocked: () => (lapsedNow() ? LAPSED : null), // 베타가 끝나 정회원이 유지되지 않은 계정: 글쓰기·응원 막음
    getStore: () => app.communityStore,
    toast,
    modeName: (id) => findMode(id)?.name || id, // 뺀 게임(퍽 피하기)의 예전 글도 이름으로
    playable: (id) => MODES.some((m) => m.id === id),
    modes: MODES.map(({ id, name, stages }) => ({ id, name, stages })),
    countryLabel,
    shareDraft,
    onPractice: practicePost,
    onChallengeMode: challengeMode,
    onOpen: () => close(els.panelResult),
  });
}

/** 지금 공유할 수 있는 것: 자유 연습의 현재 코스(+이 코스로 세운 내 기록), 방금 끝낸 게임의 점수 */
function shareDraft() {
  const sig = courseSig(settings.course, settings.courseCycles);
  const cr = settings.courseRecord && settings.courseRecord.sig === sig ? { avg: settings.courseRecord.avg, best: settings.courseRecord.best } : null;
  const r = app.lastResult;
  // 기록 자랑은 모든 난이도: 글의 비교 키(bragKey)에 난이도가 들어가 랭킹 키(rankKey)와 같다 — 모드·시간·투명·난이도마다 한 글
  const ranked = r && r.mode.id !== 'free' && (r.reason === 'time' || r.reason === 'done') && !r.versus;
  return {
    course: settings.course.length >= 2 ? { points: settings.course.map((p) => ({ n: p.n, x: p.x, y: p.y })), cycles: settings.courseCycles, record: cr } : null,
    result: ranked ? { modeId: r.mode.id, seconds: r.mode.timed ? r.seconds || r.limit : 0, score: r.score, invisible: !!r.invisible, level: r.level || 'normal', ...(V1_MODES.has(r.mode.id) ? { ver: 2 } : {}) } : null, // ver 2 = 새 랭킹 (랭킹 키와 같은 규칙: 게임으로 정함)
  };
}

/** 공유된 코스를 불러와 자유 연습으로 도전 (완주하면 그 글의 기록 게시판에 오른다) */
/** 하던 코스와 오늘의 연습을 그만두고 고른 시간으로 */
function leaveCourse() { app.course = null; app.practice = null; restorePlayTime(); }
function practicePost(post) {
  if (game.running) game.stop('manual');
  leaveCourse();
  app.challenge = null;
  app.scoreChallenge = null;
  app.versus = null;
  settings.course = post.course.map((p) => ({ n: p.n, x: p.x, y: p.y }));
  // 코스 기록은 보통 난이도끼리 겨룬다 (난이도에 따라 도착 원 크기가 달라서)
  settings.difficulty = 'normal'; game.difficulty = 'normal'; persist();
  game.setMode('free');
  setCycles(post.cycles);
  syncCourse();
  const top = boardOf(post)[0] || null;
  app.challenge = { id: post.id, title: post.title, sig: courseSig(settings.course, settings.courseCycles), holder: top ? { uid: top.uid, nick: top.nick, avg: top.avg, best: top.best } : null };
  closeAllPanels();
  updateHud();
  toast(`'${post.title}' 도전. ${game.course.points[0].n}번에 퍽을 2초 두면 시작`, 4000);
}

/**
 * 기록 자랑 글의 '나도 연습하기': 같은 모드·같은 시간·같은 투명 여부·같은 난이도로 맞춘다.
 * 끝까지 플레이하면 글쓴이와 나이가 같거나 어린 선수의 점수만 그 글의 도전 기록에 오른다 (나이가 많아도 플레이는 가능)
 */
function challengeMode(post) {
  const m = MODES.find((x) => x.id === post.modeId);
  if (!m) return;
  if (game.running) game.stop('manual');
  leaveCourse();
  if (m.timed && PLAY_MINUTES.includes(post.seconds / 60)) { settings.playMinutes = post.seconds / 60; game.playSeconds = post.seconds; }
  settings.invisible = post.invisible === true; game.invisible = settings.invisible; applyWash();
  const lv = postLevel(post); // 글의 난이도 (난이도 칸이 없는 예전 글 = 보통). 난이도가 없는 모드(와이드·퀵 핸즈)는 설정을 그대로 둔다
  if (m.levels) { settings.difficulty = lv; game.difficulty = lv; }
  persist();
  app.versus = null;
  app.challenge = null;
  game.setMode(m.id);
  game.resetState();
  const u = app.account?.current();
  app.scoreChallenge = { id: post.id, title: post.title, key: bragKey(post), score: post.score, nick: post.nick, author: post.uid, limit: postAge(post) };
  closeAllPanels();
  renderModeList();
  updateHud();
  const label = `${m.name}${m.timed ? `, ${timeLabel(m, game.playSeconds)}` : ''}${lv !== 'normal' ? `, ${levelLabel(lv)}` : ''}${settings.invisible ? ', 투명' : ''}`;
  const rule = u && u.id === post.uid ? '내 글이라 도전 기록에는 오르지 않습니다'
    : u && !canRecordOn(u, post) ? `기록 등록은 ${postAge(post)}세 이하만 (연습만 가능)`
      : !u ? '로그인하면 도전 기록에 오릅니다' : '';
  const head = `${label}. ${shownScore(bragKey(post), post.score)}점에 도전!`;
  toast(rule ? `${head} ${rule}` : head, 4500);
}

/** 모드·시간·투명 여부·난이도를 바꿔서 도전 중인 기록 자랑 글과 달라지면 도전을 해제한다 (bragKey = rankKey) */
function syncScoreChallenge() {
  const sc = app.scoreChallenge;
  if (!sc) return;
  if (rankKey(game.mode.id, game.playSeconds, settings.invisible, settings.difficulty) !== sc.key) {
    app.scoreChallenge = null;
    toast('모드를 바꿔서 기록 자랑 도전이 해제되었습니다');
    updateHud();
  }
}

/** 결과 화면 아래: 커뮤니티에 공유하기 / 코스 도전 결과(기록 게시판 등록) */
async function renderShare(result) {
  const box = $('#result-share');
  box.classList.add('hidden'); box.innerHTML = '';
  if (result.versus || app.mouseMode || (result.reason !== 'time' && result.reason !== 'done')) return; // 체험 기록은 자랑·도전 기록에도 안 올림
  if (ITCH) return; // itch.io 판에는 커뮤니티가 없다 (결과 화면의 공식 사이트 안내로)
  if (result.mode.course) return; // 코스 전용 게임은 자랑, 도전 기록 없음 (시안)
  // 버튼 하나 또는 둘 (둘째: [라벨, 동작])
  const show = (html, btnLabel, onClick, second) => {
    box.innerHTML = `<div class="share-msg">${html}</div><div class="share-btns">${second ? `<button type="button" class="btn btn-ghost" id="btn-share-2">${second[0]}</button>` : ''}${btnLabel ? `<button type="button" class="btn" id="btn-share">${btnLabel}</button>` : ''}</div>`;
    if (btnLabel) $('#btn-share').addEventListener('click', onClick);
    if (second) $('#btn-share-2').addEventListener('click', second[1]);
    box.classList.remove('hidden');
  };
  if (result.mode.id !== 'free') {
    const sc = app.scoreChallenge && app.scoreChallenge.key === result.rankKey ? app.scoreChallenge : null;
    if (sc) { await renderScoreChallenge(result, sc, show); return; }
    show('<span>이 기록을 커뮤니티에 자랑해 보세요</span>', '기록 자랑하기', () => community.compose({ type: 'record' }));
    return;
  }
  const c = result.cycles;
  if (result.reason !== 'done' || !c || c.avg == null || game.course.points.length < 2) return;
  // 코스 기록(내 최고·도전 기록 게시판)은 보통 난이도만: 쉬움·어려움은 도착 원 크기가 달라 같은 코스라도 비교할 수 없다
  if ((result.level || 'normal') !== 'normal') { show('<span>코스 기록은 보통 난이도로 완주한 기록만 남아요</span>', '코스 공유하기', () => community.compose({ type: 'course' })); return; }
  const rec = { avg: c.avg, best: c.best };
  const sig = courseSig(game.course.points, c.target);
  const prev = settings.courseRecord && settings.courseRecord.sig === sig ? settings.courseRecord : null;
  if (betterRecord(rec, prev)) { settings.courseRecord = { sig, avg: rec.avg, best: rec.best, at: Date.now() }; persist(); } // 이 코스의 내 최고 기록
  const ch = app.challenge && app.challenge.sig === sig ? app.challenge : null;
  if (!ch) {
    show('<span>이 코스와 기록을 커뮤니티에 공유해 보세요</span>', '코스 공유하기', () => community.compose({ type: 'course' }));
    return;
  }
  // ---- 코스 도전 결과 ----
  const s1 = (v) => `${v.toFixed(1)}s`;
  const u = app.account?.current();
  const openBoard = () => community.open({ filter: 'course', select: ch.id });
  if (!u || lapsedNow()) {
    const h = ch.holder ? ` <span>1위</span> <b data-ugc>${esc(ch.holder.nick)}</b> <strong>평균 ${s1(ch.holder.avg)}</strong>` : '';
    show(`<span>이번 기록 평균 ${s1(rec.avg)}</span>${h} <span>${u ? LAPSED : '로그인하면 기록 게시판에 올라갑니다'}</span>`, '기록 게시판 보기', openBoard);
    return;
  }
  try {
    const store = await app.communityStore;
    const r = await store.submitRecord(u, ch.id, rec);
    const ph = r.prevHolder;
    if (r.isHolder && r.improved && ph && ph.uid !== u.id) {
      sfx.target?.();
      const beatTitle = tr(`${tr(ch.title)} 기록 갱신!`);
      show(`<span class="script">신기록!</span> <span>갈아치운 기록</span> <b data-ugc>${esc(ph.nick)}</b> <strong>평균 ${s1(ph.avg)} → ${s1(rec.avg)}</strong>`,
        '기록 갱신 자랑하기', () => community.compose({
          type: 'beat', title: beatTitle.length <= TITLE_MAX ? beatTitle : tr('기록 갱신!'),
          ref: { id: ch.id, title: ch.title, nick: ph.nick, avg: ph.avg },
          course: { points: game.course.points.map((p) => ({ n: p.n, x: p.x, y: p.y })), cycles: c.target, record: rec },
        }));
    } else if (r.isHolder && r.improved && !ph) {
      show(`<span class="script">첫 기록!</span> <span>이 코스의 첫 기록 보유자가 되었습니다</span> <strong>평균 ${s1(rec.avg)}</strong>`, '기록 게시판 보기', openBoard);
    } else if (r.isHolder && r.improved) {
      show(`<span class="script">최고 기록!</span> <span>내 기록을 고쳐 썼습니다. 여전히 1위</span> <strong>평균 ${s1(rec.avg)}</strong>`, '기록 게시판 보기', openBoard);
    } else if (r.isHolder) {
      show(`<span>기록 보유자 유지 (이번 평균 ${s1(rec.avg)})</span>`, '기록 게시판 보기', openBoard);
    } else {
      const top = ph || ch.holder;
      const gap = top ? ` <span>1위</span> <b data-ugc>${esc(top.nick)}</b> <strong>평균 ${s1(top.avg)}</strong> <span>까지 ${s1(Math.max(0, rec.avg - top.avg))}</span>` : '';
      show(`<span>${r.rank}위 / ${r.total}명</span>${r.improved ? ' <span>내 최고 기록 갱신</span>' : ''}${gap}`, '기록 게시판 보기', openBoard);
    }
    // 다음 도전을 위해 1위 정보를 새로 고침
    const fresh = await store.get(ch.id);
    const top = fresh ? boardOf(fresh)[0] : null;
    if (app.challenge === ch) ch.holder = top ? { uid: top.uid, nick: top.nick, avg: top.avg, best: top.best } : null;
  } catch (err) {
    show(`<span>기록 등록 실패: ${esc(err.message || err)}</span>`, null);
  }
}

/**
 * 기록 자랑 글 도전 결과: 글쓴이와 나이가 같거나 어린 선수면 그 글의 도전 기록에 등록하고 순위를 보여준다.
 * 나이가 많거나 글쓴이 본인이면 플레이만 하고 등록하지 않는다.
 */
async function renderScoreChallenge(result, sc, show) {
  const u = app.account?.current();
  const brag = () => community.compose({ type: 'record' });
  const openBoard = () => community.open({ filter: 'record', select: sc.id });
  const target = `<span>도전</span> <b data-ugc>${esc(sc.nick)}</b> <strong>${shownScore(sc.key, num(sc.score))}점</strong>`;
  if (!u || lapsedNow()) {
    show(`${target} <span>${u ? LAPSED : '로그인하면 도전 기록에 올라갑니다'}</span>`, '도전 기록 보기', openBoard);
    return;
  }
  try {
    const store = await app.communityStore;
    const r = await store.submitScore(u, sc.id, result.score);
    if (!r.eligible) {
      const why = r.reason === 'author'
        ? '<span>내 자랑 글이라 도전 기록에는 오르지 않습니다. 더 높은 점수는 기록 자랑하기로 글을 바꾸세요</span>'
        : `<span>이 글의 도전 기록은 ${r.limit}세 이하만 올라갑니다 (나: ${u.age}세). 연습으로만 남습니다</span>`;
      show(`${target} ${why}`, '기록 자랑하기', brag, ['도전 기록 보기', openBoard]);
      return;
    }
    const ph = r.prevHolder;
    let html;
    if (r.isHolder && r.improved && ph && ph.uid !== u.id) {
      sfx.target?.();
      html = `<span class="script">신기록!</span> <span>1위를 넘었습니다</span> <b data-ugc>${esc(ph.nick)}</b> <strong>${shownScore(sc.key, num(ph.score))}점 → ${shownScore(sc.key, num(result.score))}점</strong>`;
    } else {
      html = `${target} <span>도전 기록 ${r.rank}위 / ${r.total}명</span>${r.improved ? ' <span>내 최고 기록 갱신</span>' : ''}`;
    }
    show(html, '기록 자랑하기', brag, ['도전 기록 보기', openBoard]);
  } catch (err) {
    show(`<span>도전 기록 등록 실패: ${esc(err.message || err)}</span>`, '기록 자랑하기', brag);
  }
}

/** 시간제 모드의 시간 표시: '1분', 여러 훈련을 잇는 모드는 '1분 × 3' */
function timeLabel(m, seconds) {
  const min = `${Math.round(seconds / 60)}분`;
  return m?.stages > 1 && !V1_MODES.has(m.id) ? `${min} × ${m.stages}` : min; // 훈련이 하나뿐이면 × 1 을 붙이지 않는다. 새 게임 화면은 고른 시간이 전체 길이
}

// =============== 코스 (시안, src/course.js) ===============
// 게임 고르기 = 능력 카드 넘기기 (2026-12-14 운영자가 예시안 B로 정함, 레퍼런스: 마리오 카트 컵 고르기 + 컷 더 로프 한 장씩 넘기기).
// 능력 하나가 카드 한 장: 그 능력 코스의 게임 2~3개(누르면 그 게임만 연습)와 '코스 시작'. 좌우 화살표, 옆 카드, 아래 능력 줄로 넘긴다.
// 예전의 [능력별 훈련 | 게임 따로 하기] 두 화면을 하나로 합쳤다
const DECK_KEY = 'puck-trainer.pickAbility.v1';
app.deckIdx = (() => { try { const i = ABILITIES.findIndex((a) => a.id === localStorage.getItem(DECK_KEY)); return i >= 0 ? i : null; } catch { return null; } })(); // 처음엔 가장 약한 능력 (renderModeList)
/** 방금 한 게임이 든 능력 카드로 연다 (코스는 그 코스의 카드) */
function deckToLast() { const i = ABILITIES.findIndex((a) => game.mode.id in a.games); if (i >= 0) app.deckIdx = i; }
/** 아직 한 판도 끝내지 않은 손님: 고르기 창에 지금 필요한 것만 (오늘의 연습, 랭킹, 설정, 내 방). 로그인해 둔 기기면 계정이 오기 전에도 손님이 아니다 (whoAmI) */
function isNewbie() { try { return !window.__puckNoNewbie && !app.playedOnce && !app.account?.current() && !whoAmI() && !localStorage.getItem('puck-trainer.first-done') && !Object.keys(loadScores() || {}).length; } catch { return false; } }
/** i 번째 능력 카드로 (끝에서 넘기면 처음으로 돈다) */
function setDeck(i) {
  const n = ABILITIES.length;
  app.deckIdx = ((i % n) + n) % n;
  try { localStorage.setItem(DECK_KEY, ABILITIES[app.deckIdx].id); } catch { /* 이번 방문만 */ }
  renderModeList();
}
/** 카드의 별 칸을 그림 별로 (aria-label '별 N개' 또는 '별 N/M') */
function paintCardStars() {
  $$('#mode-list .card-stars').forEach((el) => {
    const n = Number(el.dataset.n); if (!Number.isFinite(n)) return;
    if (el.dataset.max) renderCourseStars(el, n, Number(el.dataset.max)); else renderCardStars(el, n);
  });
}
/** 예전에 쓴 내 랭킹 문서에서 등번호와 (비공개면) 팀을 지운다: 계정마다 한 번 (2026-12-20, account-firebase.js tidyPublic) */
function tidyMyPublic(acc, keys) {
  const u = acc.current?.(); if (!u || !acc.tidyPublic) return;
  const flag = `puck-trainer.tidy-public.v1.${u.id}.${u.teamShow ? 1 : 0}`;
  try { if (localStorage.getItem(flag)) return; } catch { return; }
  acc.tidyPublic(keys).then(() => { try { localStorage.setItem(flag, '1'); } catch { /* ignore */ } }).catch(() => {});
}
/** 내 능력치 (가운데 육각형): 로그인했으면 한 번 읽어 둔다 (게임이 끝나면 다시). 읽는 중이면 그것을 기다린다 */
async function loadMyHex() {
  const acc = app.account, uid = acc?.current?.()?.id;
  if (!uid || !acc.abilityRef || (app.abilityRes && app.abilityUid === uid)) return;
  if (app.hexJob?.uid !== uid) { // 앞사람 것을 읽는 중이어도 이 사람 것은 따로
    const job = app.hexJob = { uid };
    job.done = readMyHex(acc, uid).finally(() => { if (app.hexJob === job) app.hexJob = null; });
  }
  await app.hexJob.done;
}
async function readMyHex(acc, uid) {
  const same = () => acc.current()?.id === uid;
  try {
    const { KEYS } = gameKeyTools({ MODES, PLAY_MINUTES, rankKey, timeLabel, levelLabel });
    const [act, best] = await Promise.all([acc.getActivity().catch(() => null), acc.myScores(KEYS).catch(() => null), roomSoon()]);
    if (!same()) return; // 읽는 사이에 사람이 바뀌었다
    tidyMyPublic(acc, KEYS);
    noteAccount(uid, act, best);
    const res = await loadAbilities(acc, { act, best: best || [], ageGroup: acc.current()?.ageGroup });
    if (!same()) return;
    app.abilityUid = uid; app.abilityRes = res;
    paintWho(); // 가장 약한 능력, 별, 방의 물건
  } catch { /* 빈 육각형 */ }
}
/** 코스를 고르면: 첫 게임을 고른 상태로 (시작은 다른 게임처럼 퍽을 가운데 원에 3초, 또는 시작 단추). now: 바로 시작 */
function startCourse(def, now, quiet, fromPractice = false) {
  if (game.running) game.stop('manual');
  app.versus = null; app.courseAgain = null; app.courseNext = null;
  if (!fromPractice) app.practice = null; // 다른 코스를 고르면 오늘의 연습은 끝
  app.course = { def, i: 0, results: [], steps: courseSteps(def) };
  applyCourseStep();
  if (now) startRun();
  else if (!quiet) showPicked(); // 시작하는 법은 게임 화면 안내가 (2026-12-20: 아래에 뜨던 도움말은 뺐다)
}
function applyCourseStep() {
  const c = app.course, st = c.steps[c.i], m = findMode(st.mode);
  game.setMode(st.mode);
  const sec = courseStepSec(st, app.practice ? 0 : settings.playMinutes, m.stages || 1); // 게임마다 고른 시간 (오늘의 연습은 계획한 길이 그대로)
  game.playSeconds = sec; game.overrideSec = m.timed ? 0 : sec; game.resetState();
  app.idleBlocked = false;
  updateHud();
}
/** 코스를 마치거나 그만두면 고른 시간(1, 3, 5분)으로 되돌린다 */
function restorePlayTime() { game.overrideSec = 0; game.playSeconds = settings.playMinutes * 60; }
/**
 * 코스 안 게임 하나가 끝났을 때. 기록은 랭킹, 최고 기록, 능력치에 넣지 않는다 (시안).
 * 중지로 끝나면 코스를 그만둔다. 마지막 게임이 아니면 다음 게임을 고른 상태로 (퍽을 가운데 원에 3초 두면 시작), 마지막이면 코스 결과
 */
function courseStepEnd(result) {
  const c = app.course;
  if (result.reason === 'manual') { app.course = null; restorePlayTime(); updateHud(); toast(app.practice ? '오늘의 연습을 멈췄어요' : '코스를 그만뒀어요'); app.practice = null; app.idleBlocked = true; soonPicker(); return true; }
  c.touches = (c.touches || 0) + (result.back?.touches || 0); c.mark = Math.max(c.mark || 0, result.back?.mark || 0);
  c.results.push({ mode: result.mode, score: result.score, shown: result.shown ?? result.score, items: result.items, trackRate: result.trackRate, stars: result.starInfo?.stars ?? null });
  if (c.i + 1 < c.steps.length) {
    c.i++;
    applyCourseStep();
    const st = result.starInfo ? `${starText(result.starInfo.stars)} ` : '';
    toast(`${st}${c.i}/${c.steps.length} 끝, ${result.shown ?? result.score}점. 다음: ${game.mode.name}. 퍽을 가운데 원에 3초`, 6000);
    if (result.starInfo) playStarSounds(result.starInfo.stars);
    return true;
  }
  app.course = null; restorePlayTime();
  showCourseResult(c);
  app.abilityRes = null;
  updateHud();
  return true;
}
function showCourseResult(c) {
  clearNews();
  const sum = courseSummary(c.results);
  const mainRes = c.results;
  const got = mainRes.reduce((s, r) => s + (r.stars || 0), 0), max = mainRes.length * 3;
  const cg = app.mouseMode ? { train: { id: c.def.id, plus: Math.max(1, got) }, demo: true } : growth({ courseDone: c.def.id, courseStars: got, ability: c.def.id });
  const ab = ABILITIES.find((a) => a.id === cg?.train?.id);
  // 완주 화면 (2026-12-20 다시 짬): 도장과 별 한 줄, 그 아래 훈련 포인트와 코스 합계 두 칸, 맨 아래 게임마다 한 칸
  const tg = ab ? `<div class="cr-cell train-gain"><b class="tg-name">${ab.id.toUpperCase()}</b><b class="tg-plus">+${cg.train.plus}</b><span class="tg-text"><small>${esc(ab.name)} 훈련 포인트${cg.demo ? ' (체험은 저장 안 됨)' : ''}</small>${!cg.demo && app.account?.current() ? `<small class="tg-ab">${esc(ab.name)} 능력치에도 들어가요</small>` : ''}</span></div>` : '';
  const tr0 = c.results.map((r) => r.trackRate).filter((x) => x != null);
  const cells = mainRes.map((r) => `<div class="cr-game"><small>${esc(tr(r.mode.name))}</small><b>${r.stars != null ? `<span class="mini-stars" aria-label="별 ${r.stars}개">${starText(r.stars)}</span>` : ''}<span class="cr-num">${r.shown}</span></b></div>`);
  if (tr0.length) cells.push(`<div class="cr-game cr-track"><small>퍽 추적률</small><b><span class="cr-num">${Math.round(tr0.reduce((a, b) => a + b, 0) / tr0.length * 100)}%</span></b></div>`);
  const body = [`<div class="stat full star-result course-stamp" data-stars="${got}"><div class="stamp" aria-label="완주"></div><div class="cr-stars"><small>모은 별</small><b class="star-sum" data-got="${got}" data-max="${max}" aria-label="별 ${max}개 중 ${got}개"><span class="cr-star" aria-hidden="true">★</span> ${got} / ${max}</b></div></div>`,
    `<div class="stat full cr-sum${tg ? '' : ' one'}">${tg}<div class="cr-cell cr-total"><small>${esc(tr(c.def.name))} 합계</small><b class="cr-num">${sum.total}</b></div></div>`];
  body.push(`<div class="stat full cr-games" style="--n:${cells.length}">${cells.join('')}</div>`, touchHtml(c.touches ? { touches: c.touches, total: touchTotal(), mark: c.mark } : null));
  els.resultTitle.textContent = `${c.def.name} 완주`;
  els.resultBody.innerHTML = body.join('');
  els.resultBody.classList.add('course-res');
  // 다음 코스를 퍽 왼쪽(주 단추)으로, 코스 다시는 작은 단추로 (2026-12-19). 오늘의 연습 중이면 계획의 다음 단계
  const p = app.practice, nextStep = p ? p.steps.slice(p.i + 1).find((st) => st.type === 'course') : null;
  const nextId = p ? null : nextCourseId(c.def.id);
  els.btnNext.querySelector('.choice-label').textContent = p ? (nextStep ? `계속: ${tr(findCourse(nextStep.id).name)}` : '오늘의 연습 마치기') : `다음 코스: ${tr(findCourse(nextId).name)}`;
  els.btnNext.classList.remove('hidden'); els.btnAgain.classList.add('hidden'); els.btnAgain.dataset.rematch = '';
  app.courseNext = p ? 'practice' : nextId;
  $('#course-again-row').classList.remove('hidden');
  app.courseAgain = c.def;
  if (!app.mouseMode) noteActivity({ course: true, train: cg?.train }, 4200);
  $('#btn-result-report').classList.add('hidden'); $('#result-card').classList.add('hidden');
  showFinishButton(!ITCH && !app.mouseMode);
  $('#result-keep').classList.add('hidden'); $('#result-guest').classList.add('hidden'); // 코스 기록은 시안이라 공유와 랭킹 안내 없음
  app.choice = { side: null, hold: 0, tick: -1, armAt: performance.now() + 1500, blocked: undefined, manual: false };
  paintChoice(null);
  open(els.panelResult);
  setTimeout(() => { renderStamp($('#result-body .course-stamp .stamp')); sfx.stamp?.(); }, 350); // 도장 그림과 소리를 같은 순간에
  const tgEl = $('#result-body .train-gain'); if (tgEl) { tgEl.classList.add('tg-wait'); setTimeout(() => { tgEl.classList.remove('tg-wait'); playTrainGain(tgEl, tgEl.querySelector('.tg-name').textContent, cg.train.plus); }, 900); } // 훈련 포인트는 도장 다음에
  if (!app.mouseMode) { const ms = playMissions({ courseDone: true, reason: 'done' }); announceMissions(ms, 1300); announceGrowth(cg, ms.length ? 2900 : 1300, true); }
}

/** 게임 하나만 연습: 그 게임을 고르고 창을 닫는다 (시간은 고른 1, 3, 5분) */
function pickSingleGame(m) {
  if (game.running) game.stop('manual');
  if (app.course) app.course = null;
  app.practice = null; // 게임 하나를 고르면 오늘의 연습은 끝
  restorePlayTime(); // 코스에서 정한 길이 대신 고른 시간(1, 3, 5분)
  game.setMode(m.id);
  if (els.versusToggle.checked) app.versus = { names: [els.p1.value.trim() || '플레이어 1', els.p2.value.trim() || '플레이어 2'], scores: [], current: 0 };
  else app.versus = null;
  close(els.panelMode);
  updateHud();
  syncScoreChallenge();
  app.afterStart = false;
  showPicked();
}
/** 고르기 창의 게임 한 줄 설명: 이름만으로는 무엇을 하는지 몰랐다 (2026-12-22) */
var GAME_WHAT; function gameWhat(id) { GAME_WHAT ||= { quick: '구석 박스 안에서 빠르게', shuttle: '좁게 왔다 갔다', reaction: '켜진 원으로 빨리', signal: '신호가 켜지면 출발', choice: '진짜 표적만 골라요', figure8: '콘 두 개를 8자로', figure8v: '위아래로 길게 8자', shape: '점을 따라 모양 그리기', widths: '네 가지 폭을 차례로', n2w: '좁게, 넓게 번갈아', wide: '끝에서 끝까지 넓게', arcade: '코인은 줍고 빨간 퍽은 피해요', collect: '튕기는 코인을 모아요' }; return GAME_WHAT[id] || ''; }
function optOpen() { return !$('#opt-pop').classList.contains('hidden'); }
/** 고르기 창의 시간, 난이도, 투명 모드, 2인 대결 상자를 펴고 접기 */
function setOptOpen(on) {
  if (optOpen() === on) return;
  $('#opt-pop').classList.toggle('hidden', !on);
  $('#btn-opt').setAttribute('aria-expanded', String(on));
  app.modePick = null; // 퍽으로 고르던 칸 번호가 바뀐다
}
/** 접힌 줄에 지금 고른 값: 켜 둔 투명 모드와 2인 대결도 보인다 */
function paintOptNow() {
  const lv = { easy: '쉬움', normal: '보통', hard: '어려움' }[settings.difficulty] || '보통';
  $('#opt-now').innerHTML = `<span><i>시간</i> <b>${settings.playMinutes}분</b></span><span><i>난이도</i> <b>${lv}</b></span>${settings.invisible ? '<span><b>투명 모드</b></span>' : ''}${els.versusToggle.checked ? '<span><b>2인 대결</b></span>' : ''}`;
}
function renderModeList() {
  const scores = loadScores();
  paintPickHint();
  els.panelMode.classList.toggle('newbie', isNewbie());
  loadMyHex();
  els.modeList.innerHTML = '';
  els.modeList.classList.remove('course-grid', 'game-grid');
  els.modeList.classList.add('deck-view');
  const starAll = loadStars(), picked = loadNext()?.id; // 별 칸, 지난번에 골라 둔 게임
  renderDailyStrip();
  $$('#time-seg button').forEach((b) => b.classList.toggle('active', Number(b.dataset.min) === settings.playMinutes));
  $$('#level-seg button').forEach((b) => b.classList.toggle('active', b.dataset.level === settings.difficulty));
  els.invisibleToggle.checked = settings.invisible;
  paintOptNow();
  const res = app.abilityRes, played = !!res?.list?.some((x) => x.value != null);
  const weak = played ? res.weakest?.id : null; // 기록이 하나도 없으면 약한 능력을 표시하지 않는다
  const weakLabel = played && res.weakest?.value == null ? '아직 안 해 본 능력' : '가장 약한 능력';
  const n = ABILITIES.length, half = Math.floor(n / 2);
  if (app.deckIdx == null) app.deckIdx = Math.max(0, ABILITIES.findIndex((a) => a.id === weak));
  const cur = app.deckIdx;
  const stagesOf = (id) => findMode(id)?.stages || 1;
  const deck = document.createElement('div'); deck.className = 'deck';
  ABILITIES.forEach((ab, i) => {
    const off = ((i - cur + n + half) % n) - half; // 지금 카드 = 0, 왼쪽 -1, 오른쪽 +1 (둥글게)
    const c = findCourse(ab.id);
    const games = c.steps.map((st) => findMode(st.mode)).filter(Boolean);
    const got = games.reduce((sum, m) => sum + bestStars(m.id, settings.difficulty, starAll), 0), max = games.length * 3; // 코스 게임들의 별 합
    const min = Math.max(1, Math.round(courseSeconds(c, stagesOf, settings.playMinutes) / 60)); // 게임마다 고른 시간: 5분이면 2게임 10분
    const tab = off ? ' tabindex="-1"' : '';
    const minis = games.map((m) => {
      const bs = bestStars(m.id, settings.difficulty, starAll); // 이 난이도에서 모은 별
      const key = rankKey(m.id, game.playSeconds, settings.invisible, settings.difficulty);
      const time = m.timed ? timeLabel(m, settings.playMinutes * 60) : V1_MODES.has(m.id) ? '1분' : m.duration ? `${m.duration}초` : '자유'; // 새 화면의 반응 타겟, 8자는 늘 1분 판 (카드가 30초, 45초라 적혀 어긋났다)
      const best = scores[key] !== undefined ? `<span class="best">최고 ${shownScore(key, scores[key])}</span>` : '<span class="best">첫 도전</span>'; // 기록이 없어도 한 줄을 차지해 그림과 글이 옆 게임과 나란하다 (2026-12-22)
      return `<button type="button" class="mode-card deck-game" data-mode="${m.id}"${tab}>${drillSvg(m.id)}<b>${m.name}${m.id === picked ? '<em class="dk-next">내가 고른 게임</em>' : ''}<small class="dk-what">${gameWhat(m.id)}</small></b><span class="dk-meta"><span class="card-stars" data-n="${bs}">${starText(bs)}</span><span class="time">${time}</span></span>${best}</button>`;
    }).join('');
    const card = document.createElement('article');
    card.className = `deck-card ${off === 0 ? 'cur' : Math.abs(off) === 1 ? 'side' : 'far'}${ab.id === weak ? ' weak' : ''}`;
    card.style.setProperty('--off', String(off));
    card.dataset.ability = ab.id;
    if (off) card.setAttribute('aria-hidden', 'true');
    card.innerHTML = `<header class="dk-head">${abilityEmblem(ab.id)}<div class="dk-title"><b>${ab.name}</b><small>${c.sub}</small></div><span class="dk-n">${i + 1} / ${n}</span>${ab.id === weak ? `<span class="dk-weak">${weakLabel}</span>` : ''}</header>`
      + `<div class="dk-games">${minis}</div>`
      + `<div class="dk-foot"><div class="dk-sum"><span class="dk-stars">★ ${got}/${max}</span><i class="dk-bar"><i style="width:${Math.round((got / max) * 100)}%"></i></i></div>`
      + `<button type="button" class="course-go"${tab}>코스 시작 <small>${games.length}게임 ${min}분</small></button><p class="dk-tip">게임 하나만 하려면 그림을 누르세요</p></div>`
      + (off ? `<button type="button" class="dk-peek" tabindex="-1" aria-label="${ab.name}"></button>` : '');
    card.querySelectorAll('.deck-game').forEach((b) => b.addEventListener('click', () => pickSingleGame(findMode(b.dataset.mode))));
    card.querySelector('.course-go').addEventListener('click', () => { close(els.panelMode); startCourse(c, false); });
    card.querySelector('.dk-peek')?.addEventListener('click', () => setDeck(i));
    deck.appendChild(card);
  });
  deck.insertAdjacentHTML('beforeend', '<button type="button" class="deck-arrow prev" aria-label="이전 능력"><span aria-hidden="true">‹</span></button><button type="button" class="deck-arrow next" aria-label="다음 능력"><span aria-hidden="true">›</span></button>');
  // 옆 카드 이름표 (2026-12-20): 카드 밖에 두어 흐린 옆 카드와 달리 또렷이. 옆 카드 위에 있어 퍽을 두면 그 카드(넘기기)가 잡힌다
  const goTag = (dir) => { const ab = ABILITIES[(cur + dir + n) % n]; return `<span class="dk-go ${dir < 0 ? 'prev' : 'next'}" aria-hidden="true"><span class="dk-go-row">${dir < 0 ? '<i>◀</i>' : ''}<b>${ab.name}</b>${dir > 0 ? '<i>▶</i>' : ''}<em class="dk-count"></em></span><small>퍽을 두면 넘어가요</small><span class="dk-go-bar"><i></i></span></span>`; };
  deck.insertAdjacentHTML('beforeend', goTag(-1) + goTag(1));
  deck.querySelector('.deck-arrow.prev').addEventListener('click', () => setDeck(cur - 1));
  deck.querySelector('.deck-arrow.next').addEventListener('click', () => setDeck(cur + 1));
  const pager = document.createElement('nav'); pager.className = 'deck-pager'; pager.setAttribute('aria-label', '능력 고르기');
  pager.innerHTML = ABILITIES.map((ab, i) => `<button type="button" class="${i === cur ? 'sel' : ''}" data-i="${i}" aria-pressed="${i === cur}">${abilityEmblem(ab.id)}<span>${ab.name}</span></button>`).join('');
  pager.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setDeck(Number(b.dataset.i))));
  els.modeList.append(deck, pager);
  paintCardStars();
  els.p1.value = tr(settings.p1); els.p2.value = tr(settings.p2);
}

// =============== 영역 (원근 사다리꼴) ===============
// 처음 틀(초기화): 화면 가운데 아래쪽의 사다리꼴 (뒤쪽 좁게, 앞쪽 넓게). 여기서 네 모서리를 끌어 실제 바닥에 맞춘다
// 세운 휴대폰은 위쪽을 안내 막대가 덮어 뒤쪽 손잡이를 못 잡았다: 조금 아래에서 시작 (2026-12-22)
function firstQuad(tall) { return tall ? [[0.2, 0.42], [0.8, 0.42], [0.9, 0.78], [0.1, 0.78]] : [[0.25, 0.3], [0.75, 0.3], [0.85, 0.8], [0.15, 0.8]]; }
function defaultQuad() { return firstQuad(matchMedia('(orientation: portrait) and (max-width: 700px)').matches); }
/** 아직 아무도 손대지 않은 네모인가 (세운 화면과 눕힌 화면의 처음 자리 둘) */
function untouchedQuad() { const q = JSON.stringify(settings.manualQuad); return q === JSON.stringify(firstQuad(true)) || q === JSON.stringify(firstQuad(false)); }

/** 손에 들고 쓰는 기기(휴대폰, 태블릿)의 자기 카메라: 세워 두어야 시작할 수 있다 */
function standFirst() { return !app.remoteMode && matchMedia('(pointer: coarse)').matches; }
/** 카메라가 휴대폰인가 (QR 로 이은 것도). 글에서 '휴대폰'이라 부른다 */
function phoneCam() { return !!app.remoteMode || (standFirst() && Math.min(screen.width, screen.height) < 600); }
/**
 * 바닥 맞추기의 안내 (2026-12-27): 카메라를 켠 15명 중 6명이 여기서 떠났고 모두 휴대폰이었다. 앞 카메라라 자기 얼굴 위에 네모가 떴는데
 * 휴대폰을 세우라는 말은 어디에도 없었다. 손에 들고 쓰는 기기는 세워서 바닥을 담으라는 말과 그림부터 (.put).
 * 컴퓨터는 예전 글 그대로, 이 기기 카메라로 바닥이 안 보일 때(노트북이 얼굴만 비춤) 휴대폰 카메라로 바꾸는 길 '바닥이 안 보여요'
 */
function paintAreaHelp() {
  const setup = app.setup === 'area', put = setup && (standFirst() || !!app.shaky), say = $('#area-put');
  const text = !put ? '' : app.shaky ? (phoneCam() ? '휴대폰이 움직여요. 세워 두고 다시 눌러요' : '태블릿이 움직여요. 세워 두고 다시 눌러요')
    : phoneCam() ? '휴대폰을 높이 세워 파란 네모에 바닥을 담아요' : '태블릿을 높이 세워 파란 네모에 바닥을 담아요';
  if (say.dataset.ko !== text) { say.dataset.ko = text; say.textContent = text; }
  $('#area-bar').classList.toggle('put', put); $('#area-bar').classList.toggle('shaky', put && !!app.shaky);
  $('#area-remote').classList.toggle('hidden', !setup || !!app.remoteMode || !!ITCH || !matchMedia('(pointer: fine)').matches);
  $('#area-nocam').classList.toggle('hidden', !setup);
}
/** 준비하는 동안 카메라를 손에 들고 있는지 본다 (src/steady.js) */
function watchHand(video) {
  hand.look(video, performance.now());
  if (app.shaky && !hand.held()) { app.shaky = false; paintAreaHelp(); } // 세워 두었다: 하던 안내로
}
/** 휴대폰의 움직임 센서. 아이폰은 허락을 따로 물어야 값이 온다: 묻지 않는다 (창이 하나 더 뜬다) */
function feelTurn(e) { const r = e.rotationRate; if (r && r.alpha != null) hand.turn(r.alpha, r.beta, r.gamma, performance.now()); }
/** 바닥 맞추기의 완료. 손에 든 채 누르면 다음 단계(퍽 등록)가 될 수 없으니 까닭을 한 번 알려 준다. 다시 누르면 그대로 간다 (잘못 보았어도 막히지 않게) */
function areaDone() {
  if (app.setup === 'area' && !app.shakyTold && hand.held()) { app.shakyTold = app.shaky = true; track('area_shaky'); paintAreaHelp(); sfx.tick(); return; }
  endAreaEdit();
}
/** 영역 편집 시작: 저장된 틀이 있으면 그대로 (화면 끝에 붙어 있어도), 없으면 처음 틀 */
function toggleAreaEdit() {
  paintAreaHelp();
  if (app.areaEditing) { endAreaEdit(); return; }
  if (game.running) game.stop('manual');
  closeAllPanels();
  if (!settings.manualQuad) settings.manualQuad = defaultQuad();
  settings.floorMode = 'manual';
  persist();
  app.areaEditing = true;
  $('#app').classList.add('area-editing');
  app.calib.active = false; app.idleHold = 0;
  applyFloorMode();
  $('#area-bar').classList.remove('hidden');
  els.btnFloorLock.classList.add('active');
}

/** 네 점과 막대를 치우고 바닥을 저장한다 */
function closeAreaEdit() {
  app.areaEditing = false;
  $('#app').classList.remove('area-editing');
  $('#area-bar').classList.add('hidden');
  els.handles.classList.add('hidden');
  els.btnFloorLock.classList.remove('active');
  persist();
}
function endAreaEdit(announce = true) {
  closeAreaEdit();
  if (app.setup === 'area') { if (!app.mouseMode) track('area_fit'); beginPuckSetup(); return; } // 시작 준비 중: 다음 단계 (퍽 등록)
  // 화면 방향이 바뀌어 연 영역 편집: 그때 모드 창이 열려 있었으면 다시 연다
  if (app.areaReturnMode) { app.areaReturnMode = false; if (!game.running) { renderModeList(); open(els.panelMode); } }
  if (announce) toast('게임 판 저장됨');
}

function applyFloorMode() {
  const manual = settings.floorMode === 'manual';
  if (manual && !settings.manualQuad) { settings.manualQuad = defaultQuad(); persist(); }
  // 핸들은 편집 중에만 표시 (플레이 중 터치 방해 방지)
  els.handles.classList.toggle('hidden', !(manual && app.areaEditing));
  positionHandles();
}

function positionHandles() {
  if (settings.floorMode !== 'manual' || !settings.manualQuad) return;
  if (app.areaEditing && untouchedQuad()) settings.manualQuad = defaultQuad(); // 맞추는 중에 휴대폰을 돌렸다: 손대지 않은 네모는 새 방향의 처음 자리로
  $$('#floor-handles .handle').forEach((h) => {
    const [u, v] = settings.manualQuad[Number(h.dataset.i)];
    h.style.left = `clamp(24px, ${u * 100}%, calc(100% - 24px))`; h.style.top = `clamp(24px, ${v * 100}%, calc(100% - 24px))`;
  });
  $('#area-reset').classList.toggle('hidden', untouchedQuad()); // 처음 자리 그대로면 되돌릴 것이 없다
}

function bindFloorHandles() {
  $$('#floor-handles .handle').forEach((h) => {
    const i = Number(h.dataset.i);
    h.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      h.setPointerCapture(e.pointerId);
      app.cornerDrag = true;
      const move = (ev) => {
        const r = els.view.getBoundingClientRect();
        const u = clamp((ev.clientX - r.left) / r.width, 0, 1), v = clamp((ev.clientY - r.top) / r.height, 0, 1);
        settings.manualQuad[i] = [u, v];
        positionHandles();
      };
      const up = () => { app.cornerDrag = false; h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); persist(); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  });
}

// =============== 보정 (가운데 원에 3초: 자동 물체 지정) ===============
/** 보정 패널의 '원 안에 3초(자동)' 버튼: 지정 대상을 정해 명시적으로 학습 (스틱 포함). 시작 준비 2/3 에서는 등록하기를 누르기 전까지 원만 보이고 세지 않는다 (wait) */
function beginAutoCalibration(target) {
  if (game.running) game.stop('manual');
  app.calibFromMode = modeIsOpen();
  closeAllPanels();
  autoCal.reset();
  const wait = (app.setup === 'puck' || app.setup === 'stick') && !app.setupGo && !app.reg;
  app.calib = { active: true, manual: true, wait, target, hold: 0, status: 'none', sample: null, circle: vision.calibCircle(1, target) };
  app.calibTarget = null;
  $('#btn-replace-puck').classList.add('hidden');
  els.tapHint.classList.add('hidden');
  app.idleHold = 0;
}

function cancelAutoCalibration(msg) {
  app.calib = { active: false, manual: false, target: 'puck', hold: 0, status: 'none', sample: null, circle: null };
  autoCal.reset();
  if (app.setup === 'puck') {
    if (settings.puckModel.area > 0) { beginStickSetup(); return; } // 등록된 퍽을 그대로 쓰고 스틱 등록으로
    finishSetup(); toast('퍽은 나중에 등록해도 돼요. 게임을 고른 뒤 원에 퍽을 3초', 4000); return;
  }
  if (app.setup === 'stick') {
    if (settings.stickModel) { beginTestSetup(); return; } // 등록된 스틱을 그대로 쓰고 4/4 움직여 보기
    // 화면에는 건너뛰기 단추가 없다 (Esc 로만): 스틱 없이 준비를 마치면 자루를 퍽으로 헷갈릴 수 있다고 알린다
    finishSetup(); toast('스틱은 나중에 등록해도 돼요. 퍽 색 자루를 퍽으로 헷갈릴 수 있어요 (게임 고르기 › 퍽과 스틱 등록)', 5000); return;
  }
  backToModeAfterCalib();
  if (msg) toast(msg);
}

const modeIsOpen = () => !els.panelMode.classList.contains('hidden');
/** 모드 창에서 시작한 보정(원 안에 3초·터치로 지정)이 끝나면 — 등록했든 취소했든 — 모드 창을 다시 연다.
 *  (예전: 모드 창을 닫고 보정한 뒤 모드 창을 또 열어야 했다). 안내(토스트)는 이 뒤에 띄운다: 창을 열면 떠 있던 안내가 치워진다 */
function backToModeAfterCalib() {
  if (!app.calibFromMode) return;
  app.calibFromMode = false;
  if (app.setup || game.running || app.calibTarget || app.calib.manual) return;
  renderModeList(); open(els.panelMode);
}

/** 스틱 등록 원 안의 물체가 방금 등록한 퍽인가: 색이 퍽과 거의 같고 크기도 퍽만 할 때 (퍽과 같은 색 테이프를 감은 날은 퍽보다 훨씬 커서 걸리지 않는다) */
function isPuckNotStick(s, puck) { return !!(s && s.status === 'ok' && puck?.area > 0 && looksLike(s, puck) && s.area > puck.area * 0.5 && s.area < puck.area * 1.5); }
/** 저절로 이어서 등록 (2026-12-23 회의): 원이 비어야 시작하고, 퍽이나 날처럼 생긴 것이 가만히 있을 때만 센다. 시간 제한은 없다 */
function updateRegFlow(c, sample, dt) {
  const r = app.reg, say = () => { const t = regHint(), el = $('#setup-hint'); if (el.dataset.ko !== t) { el.dataset.ko = t; el.textContent = t; paintEg(); } };
  c.wait = false; c.reg = r.phase; c.puckIn = false;
  const held = hand.held();
  c.shaky = held && !(c.hold > 0.2) ? (phoneCam() ? '휴대폰이 움직여요. 먼저 세워 두세요' : '태블릿이 움직여요. 먼저 세워 두세요') : '';
  c.hold = 0;
  // 손에 들고 있다가 세웠다: 움직이는 동안 적은 바닥은 이제 맞지 않는다
  if (held) app.regHeld = true;
  else if (held === false && app.regHeld) { app.regHeld = false; if (r.open) { restartReg(c.target); return; } app.regFloor = null; }
  const stick = c.target === 'stick';
  if (!r.open) {
    autoCal.reset(); c.sample = null; c.status = 'none';
    // 비었는지: 바닥 무늬는 물건으로 치지 않는다. 다 비면 그때의 바닥을 적어 두고, 그 뒤로 나타난 것만 본다
    // 처음부터 있던 것 가운데 퍽 지름의 1/3 이 안 되는 것(얼룩, 옹이)은 퍽으로 보지 않는다
    const odd = sample.status === 'ok' && (stick ? isPuckNotStick(sample, settings.puckModel) : sample.area > 0.35 * vision.expectedPuckR() ** 2 && puckVerdict(sample) === 'ok');
    if (r.step(r.clear(sample, odd, dt), dt)) {
      if (r.phase === 'turn' || r.open) sfx.uiConfirm?.();
      // 스틱 차례는 퍽 차례에 적은 바닥을 이어 쓴다. 그것이 없으면(스틱만 다시, 해상도가 바뀜) 날처럼 생긴 것이 벌써 놓여 있지 않을 때 새로 적는다
      if (stick ? r.phase === 'turn' && !vision.fitsFloor(app.regFloor) && !(sample.status === 'ok' && !regWhy(c, sample)) : r.open) takeRegFloor();
      if (r.open || r.phase === 'empty') armSetupHelp();
    }
    c.reg = r.phase; say(); paintEg(); return;
  }
  // 놓기를 기다리며 비어 있는 동안은 바닥을 새로 적는다: 처음부터 있던 퍽이나 스틱을 치운 자리, 서서히 바뀌는 밝기
  // 화면이 통째로 달라졌으면 사람 몸이 가렸거나(곧 물러난다: 그 몸을 바닥으로 적지 않는다) 카메라가 옮겨졌다(계속 그렇다)
  const far = hand.strayed(app.regView); r.off = far ? (r.off || 0) + (hand.quiet ? dt : 0) : 0;
  const off = r.off > (app.regView?.sure ? REG_OFF : 1);
  r.blank = sample.status === 'none' ? (r.blank || 0) + dt : 0;
  if (far ? off && r.blank > 0.1 : r.blank > 0.6) { r.blank = 0; takeRegFloor(); if (r.still >= 5 && r.left(vision.autoCalibSample('puck'))) r.still = 0; }
  const why = regWhy(c, sample), use = why ? { status: 'none' } : sample;
  r.reason(why, dt);
  if (off && why && r.why) { restartReg(c.target); return; }
  const done = autoCal.update(use, dt);
  c.hold = autoCal.hold; c.status = why || sample.status !== 'ok' ? 'none' : autoCal.status; c.sample = why ? null : autoCal.sample; c.why = r.why;
  say();
  if (!done) return;
  const target = c.target;
  app.calib = { active: false, manual: false, target: 'puck', hold: 0, status: 'none', sample: null, circle: null };
  app.regFirst = target === 'puck'; // 스틱 차례의 첫 글은 방금 퍽을 등록했을 때만 다르다
  commitLearnedModel(target, done);
}
const REG_OFF = 4; // 적어 둔 바닥과 화면이 이만큼(초) 계속 어긋나면 카메라가 옮겨진 것. 바닥을 적을 때 화면이 흔들렸으면(손에 듦, 사람이 앞에 섬) 1초
/** 원이 비었을 때의 바닥과 그때의 카메라 자리를 적는다 */
function takeRegFloor() { app.regFloor = vision.floorPhoto(); app.regView = hand.view(); }
/**
 * 적어 둔 바닥과 카메라가 어긋났다 (손에 들고 있다가 세움, 준비하다 휴대폰을 건드림, 2026-12-27): 줄눈과 나무결이 물건으로 보여
 * '손과 스틱을 떼면 등록돼요'에 까닭 없이 머물렀다. 원이 비었는지부터 다시 본다
 */
function restartReg(target) {
  app.reg = new RegFlow(target); app.regFloor = null; app.regView = null;
  if (target === 'puck') app.reg.phase = 'empty'; // 퍽은 이미 준비했다
  autoCal.reset(); app.calib.hold = 0; app.calib.sample = null; armSetupHelp();
}
/** 저절로 등록에서 견줄 빈 바닥: 퍽은 놓을 차례부터, 스틱은 처음부터 (퍽 차례에 적어 두었다) */
const regFloor = (c) => (app.reg && (app.reg.open || c.target === 'stick') ? app.regFloor : null);
/** 저절로 등록: 원 안의 것을 받지 않는 까닭 (받으면 ''). 빈 바닥에 없던 것만 본다 */
function regWhy(c, s) {
  if (s.status !== 'ok') return s.status === 'too_big' ? 'big' : '';
  if (c.target === 'puck') { const v = puckVerdict(s, regFloor(c)); return v === 'ok' ? '' : v; }
  const m = vision.regShape(s, regFloor(c)), v = regVerdict('stick', s, m?.shape, m?.areaW, settings.puckModel, looksLike(s, settings.puckModel));
  return v === 'ok' ? '' : v;
}
/** 원 안의 것이 퍽이나 공처럼 생겼나 (src/reg-shape.js): 'ok' 또는 까닭 */
function puckVerdict(s, floor = null) {
  if (s.verdict && s.verdictFloor === floor) return s.verdict; // 같은 영상 한 장
  const see = (trim) => { const m = vision.regShape(s, floor, trim); return trim && !(m?.shape?.n >= s.area * 0.6) ? '' : regVerdict('puck', s, m?.shape, m?.areaW, null, false, m?.near); }, v = see(false);
  s.verdictFloor = floor;
  return (s.verdict = v !== 'ok' && see(true) === 'ok' ? 'ok' : v); // 판자 이음새나 줄눈이 이어져 보이면 가는 선을 떼고 한 번 더. 거의 다 떼어져 조각만 남으면 무늬다
}
/**
 * 원보다 큰 물체: 넓은 원으로 다시 재서 퍽처럼 생겼으면 받는다 (2026-12-26: 카메라가 가까우면 진짜 퍽이 '너무 큼'이었다).
 * 저절로 등록할 때는 까닭까지 말해 주도록 그대로 넘긴다 (모양은 updateRegFlow 의 문지기가 본다)
 */
function bigPuck(floor) {
  const s = vision.autoCalibSample('puck', { wide: true, floor });
  if (s.status !== 'ok') return null;
  s.wide = true; // 문지기가 더 둥근지 본다
  return app.reg || puckVerdict(s) === 'ok' ? s : null;
}
/**
 * 상표에 색이 여럿인 퍽 (2026-12-27): 한가운데 글자 조각만 등록하면 그 조각만 따라간다. 다른 색이 붙었는데(날이 닿은 것으로 보임) 전체가 퍽처럼 둥글면 크기와 자리는 통째로 다시 잰다.
 * 색은 조각의 것 그대로: 통째의 색은 흰색과 검정을 섞은 값이라 영상마다 흔들려 3초를 못 채운다. 그 색으로 퍽이 덜 읽히면 등록할 때 알맞은 색을 고른다 (autotune.tuneColor).
 * 스틱 차례에는 원 안의 그것이 방금 통째로 등록한 퍽일 때만. last: 바로 앞 영상에서 잰 것 (통째와 조각이 번갈아 나와 3초를 못 채우지 않게, 앞의 것과 같은 쪽으로)
 */
function wholePuck(s, floor, target, last) {
  if (!s || s.status !== 'ok' || !s.separated) return s;
  const puck = target === 'puck', near = s.wide ? { wide: true } : {}, more = last?.status !== 'ok' ? 1.6 : last.separated ? Infinity : 1.15;
  if (puck && !(vision.regShape(s, floor)?.shape?.n > s.area * more && puckVerdict(s, floor) === 'ok')) return s;
  const t = vision.autoCalibSample(target, { ...near, floor, whole: true });
  Object.assign(t, near, { r: s.r, g: s.g, b: s.b, dist: s.dist, need: s.need, piece: s }); // piece: 통째로는 잘 안 읽히면 이것으로 (commitLearnedModel)
  return t.status === 'ok' && (puck ? puckVerdict(t, floor) === 'ok' : isPuckNotStick(t, settings.puckModel)) ? t : s;
}
/** 등록 원 안을 잰다. 같은 영상 한 장은 한 번만 (화면은 초당 60번, 영상은 30번) */
function regSample(c, floor) {
  if (c.seen && c.seenAt === app.lastFrameAt && c.seenFloor === floor) return c.seen;
  let s = vision.autoCalibSample(c.target, { floor });
  if (s.status === 'too_big' && c.target === 'puck') s = bigPuck(floor) || s;
  s = wholePuck(s, floor, c.target, autoCal.sample);
  c.seenAt = app.lastFrameAt; c.seenFloor = floor;
  return (c.seen = s);
}
function updateAutoCalibration(dt) {
  const c = app.calib;
  c.circle = vision.calibCircle(1, c.target);
  const sample = c.wait && c.target !== 'stick' ? null : regSample(c, regFloor(c));
  if (sample && sample.status !== 'none') app.regSeen = (app.regSeen || 0) + dt;
  if (app.reg && c.manual && (app.setup === 'puck' || app.setup === 'stick')) { updateRegFlow(c, sample, dt); return; }
  const wasIn = !!c.puckIn; c.puckIn = c.target === 'stick' && isPuckNotStick(sample, settings.puckModel);
  if (wasIn !== c.puckIn && app.setup === 'stick') { $('#setup-hint').textContent = c.puckIn ? '먼저 퍽을 원 밖으로 빼세요' : stickHint(); } // 위 글과 원 위 글이 다른 말을 하지 않게
  if (c.wait) { c.hold = 0; c.status = 'none'; c.sample = null; return; } // 등록하기를 누르기 전
  if (c.puckIn) { autoCal.reset(); c.hold = 0; c.status = 'puck_in'; c.sample = null; return; } // 퍽을 빼면 이어서 센다
  const done = autoCal.update(sample, dt);
  c.hold = autoCal.hold; c.status = autoCal.status; c.sample = autoCal.sample;
  if (!done) return;
  const target = c.target;
  app.calib = { active: false, manual: false, target: 'puck', hold: 0, status: 'none', sample: null, circle: null };
  commitLearnedModel(target, done);
}

// =============== 보정 (터치로 색 지정) ===============
function beginCalibration(target) {
  if (app.calib.manual) cancelAutoCalibration();
  // 게임 중이면 멈춘다: 지정하는 동안은 게임 화면(흰 배경) 대신 카메라 영상을 보여 주고, 날아오는 퍽·시간도 멈춰야 한다
  if (game.running) game.stop('manual');
  app.calibFromMode = modeIsOpen();
  app.calibTarget = target;
  close(els.panelCalib);
  if (app.calibFromMode) close(els.panelMode); // 화면(영상)을 터치해야 하므로 모드 창도 잠시 치운다 (끝나면 다시 엶)
  $('#btn-replace-puck').classList.add('hidden');
  els.tapHint.textContent = target === 'puck' ? '화면에서 퍽을 터치하세요' : '화면에서 스틱 블레이드(테이프)를 터치하세요';
  els.tapHint.classList.remove('hidden');
  els.view.classList.add('calibrating');
}

/** 터치로 지정 끝 (지정했거나 Esc 로 취소) */
function endPick() {
  app.calibTarget = null;
  els.tapHint.classList.add('hidden');
  els.view.classList.remove('calibrating');
  // 시작 준비 2/3 에서 '터치로 지정'을 마치면(지정했든 못 했든) 원 자동 지정으로 돌아간다. 지정했으면 부르는 쪽이 다음 단계로 넘긴다.
  // 도움말을 이미 봤으면 다시 띄운다 (터치하는 동안만 치워 두었다)
  if (app.setup === 'puck' || app.setup === 'stick') { beginAutoCalibration(app.setup); if (app.setupHelp) showSetupHelp(); return; }
  backToModeAfterCalib(); // 결과 안내(토스트)는 부르는 쪽이 이 뒤에 띄운다
}

/** 퍽이 처리 해상도에서 이 면적(px)보다 작게 보이면 인식 해상도를 올린다 (멀리 둔 노트북 웹캠·작은 공) */
const SMALL_PUCK_AREA = 20;
/** 아주 작게 보이는 퍽: 인식 해상도를 400 으로 올려 더 많은 픽셀로 따라가게. 반환: 좌표 배율 (그대로면 1) */
function boostForSmallPuck(area) {
  if (app.mouseMode || !(area > 0) || area >= SMALL_PUCK_AREA || settings.procWidth >= 400) return 1;
  const before = vision.PW;
  settings.procWidth = 400; vision.setProcWidth(400); layout();
  $('#set-procWidth').value = '400';
  return vision.PW / before;
}

function onViewTap(e) {
  if (app.calib.manual) { if (!app.setup && !e.target.classList.contains('handle')) cancelAutoCalibration('자동 지정 취소'); return; }
  if (!app.calibTarget || !app.lastVision) return;
  if (e.target.classList.contains('handle')) return;
  const r = els.view.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
  const [px, py] = vision.toProc(nx, ny);
  const tol = app.calibTarget === 'puck' ? settings.puckTol : settings.stickTol;
  // 누른 자리 근처에서 바닥과 색이 다른 물체로 붙어(손가락이 조금 빗나가도) 그 물체 한가운데 색을 잰다
  const sample = vision.sampleObject(px, py, tol);
  const target = app.calibTarget;
  endPick();
  if (!sample) return;
  if (!sample.snapped && vision.isFloorLike(sample, settings)) {
    toast('바닥(흰색)과 구분되지 않는 색입니다. 다른 색의 물체/테이프를 사용하세요.');
    return;
  }
  const model = { r: sample.r, g: sample.g, b: sample.b, area: Math.max(4, Math.min(3000, sample.area)), need: sample.need || 0, bgDist: Math.round(sample.dist || 0) };
  let sx = sample.snapped ? sample.cx : px, sy = sample.snapped ? sample.cy : py, boosted = false;
  if (target === 'puck') {
    const k = boostForSmallPuck(model.area);
    if (k !== 1) { boosted = true; model.area = Math.round(model.area * k * k); sx *= k; sy *= k; }
    settings.puckModel = model; vision.seedPuck(sx, sy, model.area); resetTracking({ x: sx, y: sy }); stickBridge.reset();
  } else settings.stickModel = model;
  // 허용 오차: 물체 자신의 색 퍼짐(need)과 이 집 영상의 바닥·그림자·얼룩을 보고 자동으로 (원 안에 3초 자동 지정과 같은 기준).
  // 물체에 붙지 못하고 누른 자리 색만 잰 경우(snapped 아님)는 need 를 모르므로 지금 값을 기준으로
  if (!sample.snapped) model.need = Math.round((target === 'puck' ? settings.puckTol : settings.stickTol) / 1.2);
  const tuned = tuneTolerances({ zones: [objectZone(sx, sy, model.area)], which: [target], at: sample.snapped ? { x: sx, y: sy } : null, bg: sample.bg })[target];
  persist(); refreshCalibUI();
  if (app.setup === 'puck' && target === 'puck') { if (!app.mouseMode) track('puck_registered'); beginStickSetup(); warnTune(tuned, target); return; } // 시작 준비: 2/3 스틱 등록으로
  if (app.setup === 'stick' && target === 'stick') { if (!app.mouseMode) track('stick_registered'); beginTestSetup(); warnColorClash(target) || warnTune(tuned, target); return; } // 시작 준비: 4/4 움직여 보기로
  if (warnColorClash(target) || warnTune(tuned, target)) return;
  toast(boosted ? '퍽 색 지정 완료. 퍽이 작게 보여 인식 해상도를 400으로 올렸어요' : `${target === 'puck' ? '퍽' : '스틱'} 색 지정 완료`, boosted ? 3500 : undefined);
}

function refreshCalibUI() {
  const pm = settings.puckModel;
  els.swatchPuck.style.background = `rgb(${pm.r},${pm.g},${pm.b})`;
  els.swatchPuck.classList.remove('none');
  els.calibPuckDesc.textContent = pm.area > 0 ? '등록됨' : '기본: 검정';
  const sm = settings.stickModel;
  if (sm) {
    els.swatchStick.style.background = `rgb(${sm.r},${sm.g},${sm.b})`;
    els.swatchStick.classList.remove('none');
    // 물체에 붙지 못하고 누른 자리 색만 잰 등록(넓이 4): 인식은 블레이드 크기를 어림해 쓰지만, 다시 지정하면 더 정확하다
    els.calibStickDesc.textContent = stickSizeUnknown(sm, pm) ? '등록됨. 크기를 못 재어 다시 지정하면 더 정확해요' : '등록됨';
  } else {
    els.swatchStick.style.background = '';
    els.swatchStick.classList.add('none');
    els.calibStickDesc.textContent = '등록 안 함 (퍽만 봐요)';
  }
}

// =============== 설정 UI ===============
function applySettingsToUI() {
  $('#set-mirror').checked = settings.mirror;
  $('#set-sound').checked = settings.sound;
  $('#set-autoStart').checked = settings.autoStart;
  $('#set-reverseDepth').checked = settings.reverseDepth;
  applyDepthDirection();
  els.invisibleToggle.checked = settings.invisible;
  game.invisible = settings.invisible;
  els.debug.classList.toggle('hidden', !settings.debug);
  for (const key of SLIDER_KEYS) {
    $('#set-' + key).value = settings[key]; $('#out-' + key).value = settings[key];
  }
  applyWash();
  game.arcade.floorWidthM = settings.floorWidthM;
  $('#set-procWidth').value = String(settings.procWidth);
  $('#set-camRate').value = settings.camRate;
  $('#set-controller').value = settings.controller;
  els.p1.value = settings.p1; els.p2.value = settings.p2;
  refreshCalibUI();
  applyMirror();
  applyFloorMode();
}

/**
 * 설정 창의 투명도 미리보기: 실시간 카메라 영상 위에 게임과 같은 순서로 그린다 —
 * 영상 속 진짜 퍽 가리기(내 퍽 투명도만큼) → 종이 배경(배경 투명도) → 빨간 목표 → 내 퍽(내 퍽 투명도).
 * 슬라이더를 움직이면 applyWash() 가 값을 바꾸고, 다음 프레임에 바로 보인다 (설정 창이 열려 있을 때만 그림)
 */
function drawTransparencyPreview(result) {
  const cv = els.tpPreview;
  if (!cv || els.panelSettings.classList.contains('hidden')) return;
  const v = els.video, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (v.videoWidth && v.videoHeight) {
    const ar = `${v.videoWidth} / ${v.videoHeight}`;
    if (cv.dataset.ar !== ar) { cv.dataset.ar = ar; cv.style.aspectRatio = ar; }
  }
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');
  const live = !app.mouseMode && v.readyState >= 2;
  if (live) { ctx.save(); if (settings.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); } ctx.drawImage(v, 0, 0, w, h); ctx.restore(); }
  else { ctx.fillStyle = '#8b9099'; ctx.fillRect(0, 0, w, h); }
  const pa = renderer.puckAlpha;
  // 영상 속 진짜 퍽을 둘레 바닥색으로 덮기 (게임 중 퍽 투명도와 같은 방식)
  const p = result?.puck;
  if (live && p && pa < 0.999 && settings.controller === 'puck') {
    const r = Math.max(3, Math.sqrt((p.area || settings.puckModel.area || 40) / Math.PI));
    const ring = vision.ringColor(p.x, p.y, r * 2.2, r * 3.4) || { r: 236, g: 233, b: 226 };
    const col = `${Math.round(ring.r)},${Math.round(ring.g)},${Math.round(ring.b)}`;
    const cx = p.x * (w / vision.PW), cy = p.y * (h / vision.PH), rr = r * (w / vision.PW) * 2.4;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    g.addColorStop(0, `rgba(${col},${1 - pa})`); g.addColorStop(0.62, `rgba(${col},${1 - pa})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = rgba(C.paper, renderer.wash); ctx.fillRect(0, 0, w, h); // 평면 판의 종이 배경
  ctx.beginPath(); ctx.arc(w * 0.72, h * 0.4, w * 0.045, 0, Math.PI * 2); ctx.fillStyle = C.blue; ctx.fill(); // 목표 하나
  // 내 퍽: 지금 보이는 자리 — 평면 판 게임은 판에서와 같은 자리, 바닥 위 게임은 영역 안 자리
  // (와이드는 영상 속 진짜 퍽 자리, 퀵 핸즈는 위아래 반대). 못 찾으면 왼쪽 아래
  const obj = settings.controller === 'stick' ? result?.blade || result?.stick : p, m = result?.floor?.mapping;
  let uv = null, pos = { x: 0.3, y: 0.62 };
  if (obj && m) { const [u, v] = m.toUV(obj.x, obj.y); if (u > -0.05 && u < 1.05 && v > -0.05 && v < 1.05) uv = { x: u, y: v }; }
  else if (tracker.pos && tracker.state !== 'lost') uv = tracker.pos;
  if (uv && m && FLOOR_MODES.has(game.mode.id)) {
    const [px, py] = m.toPx(uv.x, FLOOR_FLIP_MODES.has(game.mode.id) && game.plane.flip ? 1 - uv.y : uv.y);
    pos = { x: px / vision.PW, y: py / vision.PH };
  } else if (uv) pos = { x: uv.x, y: game.plane.flip ? 1 - uv.y : uv.y };
  ctx.globalAlpha = pa;
  ctx.beginPath(); ctx.arc(pos.x * w, pos.y * h, Math.max(4 * dpr, PUCK_R * w), 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill();
  ctx.globalAlpha = 1;
}

/** 설정 창이 열려 모든 것이 멈춘 동안에도 투명도·인식 미리보기는 실시간으로: 영상에서 퍽만 찾고, 게임·추적·대기 원은 그대로 멈춰 둔다 */
function previewWhilePaused(now) {
  if (els.panelSettings.classList.contains('hidden')) return;
  const video = els.video;
  if (!app.mouseMode && video.readyState >= 2 && video.currentTime !== app.lastVideoTime) {
    app.lastVideoTime = video.currentTime;
    app.lastVision = processFrame(video);
    app.fpsFresh = false; // 설정 창 미리보기(더 무거움) 동안의 속도로는 카메라를 바꾸지 않는다
  }
  drawTransparencyPreview(app.lastVision);
  drawMaskPreview(app.lastVision);
  if ($('.settings-adv')?.open) $('#proc-live').textContent = app.mouseMode ? '' : fpsChipTitle();
  if (app.tpPeek) drawPeek(now);
}

/**
 * 설정 창 '인식 세부 조정'의 인식 미리보기: 인식에 쓰는 영상(처리 해상도 그대로) 위에 퍽(빨강)·스틱(초록)으로 잡힌 픽셀을 칠하고,
 * 퍽으로 고른 덩어리에 동그라미. 허용 오차 슬라이더를 움직이면 칠해지는 곳이 바로 바뀐다.
 * 설정 창 안에서만 그리므로 게임 화면은 가리지 않는다
 */
let maskImg = null;
function drawMaskPreview(result) {
  const cv = $('#mask-preview'), adv = $('.settings-adv');
  if (!cv || !adv?.open || els.panelSettings.classList.contains('hidden')) return;
  const { PW, PH } = vision;
  if (cv.width !== PW || cv.height !== PH) { cv.width = PW; cv.height = PH; }
  const ctx = cv.getContext('2d');
  if (!maskImg || maskImg.width !== PW || maskImg.height !== PH) maskImg = new ImageData(PW, PH);
  if (app.mouseMode || !vision.paintMaskPreview(maskImg, !!settings.stickModel)) { ctx.fillStyle = '#8b9099'; ctx.fillRect(0, 0, PW, PH); return; }
  ctx.putImageData(maskImg, 0, 0);
  const q = result?.floor?.quad;
  if (q) { ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(11,27,51,0.7)'; ctx.stroke(); }
  const p = result?.puck;
  if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.sqrt(p.area / Math.PI) + 3, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = '#0B1B33'; ctx.stroke(); }
}

/**
 * 투명도 슬라이더를 끄는 동안 (휴대폰에서 손가락으로 드래그할 때): 설정 창은 비우고 끄는 슬라이더 한 줄만 남긴 채,
 * 뒤의 실제 게임 화면을 바뀐 투명도로 그린다. 게임 시계·추적은 멈춘 그대로 두고, 내 퍽 자리는 영상에서 바로 찾는다
 */
function setTpPeek(on, label = null) {
  if (!!app.tpPeek === on) return;
  app.tpPeek = on;
  els.panelSettings.classList.toggle('tp-peek', on);
  $$('#panel-settings .tp-sliders label').forEach((l) => l.classList.toggle('peeking', on && l === label));
  game.arcade.peek = on;
  if (on) requestAnimationFrame(() => { if (app.tpPeek) drawPeek(performance.now() - clock.offset); }); // 카메라 전에도 한 번
}

function drawPeek(now) {
  const result = app.lastVision;
  if (!result) return;
  const m = result.floor?.mapping, obj = settings.controller === 'stick' ? result.blade || result.stick : result.puck;
  let pos = null;
  if (m && obj) { const [u, v] = m.toUV(obj.x, obj.y); if (u > -0.05 && u < 1.05 && v > -0.05 && v < 1.05) pos = { x: clamp(u, 0, 1), y: clamp(v, 0, 1) }; }
  // 검출이 잠깐 끊겨도(스틱에 가림·흔들림) 0.6초 동안은 마지막 자리 (게임 중 퍽 가리기와 같은 기준)
  if (pos) app.peekPos = { pos, at: now };
  const held = !pos && app.peekPos && now - app.peekPos.at < 600 ? app.peekPos.pos : null;
  const puck = { pos: pos || held || tracker.pos, state: pos ? 'tracked' : 'predicted', trail: [], speed: 0, touches: 0 };
  if (game.mode.id === 'arcade' && puck.pos) game.arcade.avatar = game.arcade.toZone(puck.pos.x, puck.pos.y);
  updatePuckCover(result, now, true);
  renderer.draw({ vision: result, puck, game, procSize: { PW: vision.PW, PH: vision.PH }, now, cover: app.cover, peek: true });
}

/**
 * 게임마다 배경·퍽 투명도 규칙 (bg·puck: 실제로 쓰는 투명도 %, bgLock·puckLock: 이 게임에서 설정을 못 바꾸는지)
 *  - 아케이드·퍽 피하기·8자 드리블·자유 연습·반응 타겟: 배경 0 고정 (흰 화면), 퍽만 조절
 *    (반응 타겟은 배경이 비치면 타겟과 헷갈려서 흰 판으로)
 *  - 와이드 드리블: 배경 0~100 그대로 (슬라이더대로 카메라가 비침 — 끄는 동안 실제 화면에서 바로 보임).
 *    배경 0 이면 퍽 0~100, 배경을 1 이상 주면 퍽 투명도 0 고정 (영상 속 진짜 퍽이 보이므로)
 *  - 퀵 핸즈: 배경만 조절, 퍽 투명도 0 고정
 */
function visualRules(modeId = game.mode.id) {
  const bgSet = settings.bgTransparency, puckSet = settings.puckTransparency;
  if (V1_NAME?.[modeId] && !window.__puckNoV1) return { bg: 0, puck: puckSet, bgLock: true, puckLock: false }; // 새 게임 화면 (2026-12-20: 퍽 투명도가 이 화면에 전해지지 않아 조절이 안 됐다)
  switch (modeKind(modeId)) {
    case 'arcade': case 'obstacle': case 'figure8': case 'free': case 'reaction':
      return { bg: 0, puck: puckSet, bgLock: true, puckLock: false };
    case 'wide':
      return bgSet > 0 ? { bg: bgSet, puck: 0, bgLock: false, puckLock: true } : { bg: 0, puck: puckSet, bgLock: false, puckLock: false };
    case 'quick':
      return { bg: bgSet, puck: 0, bgLock: false, puckLock: true };
    default:
      return { bg: bgSet, puck: puckSet, bgLock: false, puckLock: false };
  }
}

/** 배경·퍽 투명도 -> 종이 배경 불투명도와 내 퍽 표시 농도 (게임마다 규칙은 visualRules). 매 프레임 불러 모드가 바뀌어도 바로 맞춘다 */
function applyWash() {
  const v = visualRules();
  const alpha = clamp(1 - v.bg / 100, 0, 1);
  game.arcade.wash = alpha;
  renderer.wash = alpha;
  // 내 퍽 표시 농도: 플레이 중 화면의 내 퍽을 흐리게/안 보이게 (감각으로 플레이하는 헤드업 훈련). 투명 모드는 항상 0
  const pa = settings.invisible ? 0 : clamp(1 - v.puck / 100, 0, 1);
  game.arcade.puckAlpha = pa;
  renderer.puckAlpha = pa;
  paintQuickTp(); // 게임이 바뀌어 잠김이 달라지면 아래 줄도
}

/** 아래 단추 줄과 설정 창의 퍽 투명도를 같은 값으로. 지금 게임에서 못 바꾸면(퍽 고정, 투명 모드) 잠근다 */
function paintQuickTp() {
  const q = $('#quick-puckTransparency'); if (!q) return;
  const v = visualRules(), val = settings.invisible ? 100 : v.puckLock ? v.puck : settings.puckTransparency;
  const key = `${val}:${v.puckLock}:${settings.invisible}:${settings.puckTransparency}`;
  if (paintQuickTp.key === key) return; // 매 프레임 불려도 바뀔 때만 고친다
  paintQuickTp.key = key;
  q.value = String(val); q.disabled = !!(v.puckLock || settings.invisible);
  $('#quick-out-puckTransparency').value = `${val}%`;
  q.closest('label').classList.toggle('locked', q.disabled);
  const s = $('#set-puckTransparency'), o = $('#out-puckTransparency');
  if (s && document.activeElement !== s) { s.value = String(settings.puckTransparency); if (o) o.value = s.value; }
}
/** 설정 창: 지금 게임에서 못 바꾸는 투명도 슬라이더는 잠그고 이유를 적는다 */
function refreshVisualLocks() {
  const v = visualRules(), name = game.mode.name;
  const bgIn = $('#set-bgTransparency'), puckIn = $('#set-puckTransparency');
  bgIn.disabled = v.bgLock; puckIn.disabled = v.puckLock;
  bgIn.closest('label').classList.toggle('locked', v.bgLock);
  puckIn.closest('label').classList.toggle('locked', v.puckLock);
  const note = $('#visual-note');
  const msg = v.bgLock ? `${name}: 배경 투명도 0 고정 (얼음 화면). 퍽 투명도만 조절`
    : game.mode.id === 'quick' ? `${name}: 배경 투명도만 조절. 퍽 투명도 0 고정`
      : game.mode.id === 'wide' ? (v.puckLock ? `${name}: 배경 투명도를 주면 퍽 투명도 0 고정` : `${name}: 배경 투명도 0 일 때만 퍽 투명도 조절`)
        : '';
  note.textContent = msg; note.classList.toggle('hidden', !msg);
  paintQuickTp();
}

/**
 * 게임마다 앞뒤(위아래) 방향: true = 판정 평면의 위아래를 카메라 영상과 반대로 (퍽을 카메라 쪽으로 밀면 화면 위로).
 *  - 아케이드 (아래쪽 플레이 존): 카메라 쪽으로 밀면 위로 (퍽들이 내려오는 쪽)
 *  - 퍽 피하기·8자 드리블 (흰 화면): 카메라 쪽으로 밀면 위로 (판 위쪽 = 카메라쪽, 아래쪽 = 몸쪽)
 *  - 자유 연습·반응 타겟 (흰 화면): 퍽 피하기와 같음 — 카메라 쪽으로 밀면 위로
 *  - 퀵 핸즈 (영역 안, 배경이 보임): 화면(영상)은 그대로 두고 내 퍽만 위아래 반대로 — 카메라 쪽으로 밀면 위로
 *  - 와이드 드리블: 영상 속 진짜 퍽 자리 그대로 (렌더러가 평면의 뒤집기를 되돌려 그리므로 이 값과 상관없음)
 * 설정 '위아래 반대로'(reverseDepth)를 켜면 와이드 드리블을 뺀 모든 게임이 반대로 바뀐다
 */
function depthFlip(modeId = game.mode.id) {
  // init() 중에도 불리므로 모듈 상수(const) 대신 여기서 바로 정한다 (선언 전에 쓰면 앱이 시작하지 않음)
  const base = modeKind(modeId) !== 'wide'; // 와이드 드리블(과 같은 엔진의 코스 게임)을 뺀 모든 게임: 카메라 쪽으로 밀면 위로
  return settings.reverseDepth ? !base : base;
}

/** 지금 모드의 앞뒤 방향을 게임에 적용 (모드를 바꿀 때·설정을 바꿀 때·화면 크기가 바뀔 때) */
function applyDepthDirection() {
  game.arcade.flipY = depthFlip('arcade');
  game.plane.flip = depthFlip();
}

function persist() { saveSettings(settings); }

// =============== 유틸 ===============
function open(panel) { if (panel === els.panelMode) setOptOpen(false); if (panel === els.panelMode && app.dailyPop) closeDailyPop(); panel.classList.remove('hidden'); els.toast.classList.add('hidden'); setMoreOpen(false); } // 창을 열면 떠 있던 안내(토스트)와 더 보기 목록은 치운다
/** 아래 단추 줄의 더 보기 목록 열고 닫기 (#controls.more-open, 단추의 aria-expanded) */
function setMoreOpen(on) {
  const b = document.getElementById('btn-more');
  if (!b || (b.getAttribute('aria-expanded') === 'true') === on) return;
  b.closest('.controls').classList.toggle('more-open', on);
  b.setAttribute('aria-expanded', String(on));
}
function close(panel) { panel.classList.add('hidden'); if (panel.id === 'panel-login') restoreAuthCard(); }
function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
function showSplashError(msg) { els.splashError.textContent = msg; els.splashError.classList.remove('hidden'); }

let toastTimer = 0, toastEnd = 0, toastAt = 0;
/** 켜져 있을 때만 감춘다: 장면마다 부르는 곳에서 헛쓰기를 줄인다 */
function hideIf(el) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); }
/** 알림 지우기. 시계(setTimeout)가 밀리는 기기가 있어 화면을 그릴 때(loop)와 화면을 눌렀을 때도 지운다 (2026-12-26 운영자: 아이폰에서 안 없어짐) */
function hideToast() { toastEnd = 0; clearTimeout(toastTimer); els.toast.classList.add('hidden'); }
addEventListener('pointerdown', () => { if (toastEnd && performance.now() - toastAt > 400) hideToast(); }, { capture: true, passive: true });
/**
 * 늦게 뜨는 축하 알림(미션, 배지, 레벨 업): 방금(2.5초 안) 다른 알림이 떴으면 덮지 않고 건너뛴다
 * (결과 화면을 닫고 다른 것을 누른 뒤 배지 알림이 그 안내를 가리지 않게). 배지와 레벨은 선수 카드에서 다시 보여 준다
 */
function softToast(msg, ms, sound, pic = '') {
  if (performance.now() - (app.hardToastAt || -1e9) < 2500) return;
  if (['#panel-rank', '#panel-settings', '#panel-card', '#panel-finish', '#panel-jersey', '#panel-room', '#panel-wins', '#panel-brag'].some((q) => $(q) && !$(q).classList.contains('hidden'))) return; // 랭킹, 설정, 선수 카드를 보는 동안에는 글과 막대를 가리지 않는다 (배지는 선수 카드에 남는다)
  sound?.();
  // 결과 창이 떠 있으면 말풍선 대신 창 안 한 줄로: 점수, 닫기, 아래 단추를 가리지 않는다 (2026-12-22)
  if (!els.panelResult.classList.contains('hidden')) { const p = document.createElement('p'); p.className = 'result-news'; p.setAttribute('role', 'status'); p.textContent = msg; if (pic) { const i = new Image(); i.src = pic; i.alt = ''; p.prepend(i); p.classList.add('got'); } els.resultBody.before(p); return; }
  toast(msg, ms, true);
}
function toast(msg, ms = 2600, soft = false) {
  if (!soft) app.hardToastAt = performance.now();
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastAt = performance.now(); toastEnd = toastAt + ms;
  toastTimer = setTimeout(hideToast, ms);
}
