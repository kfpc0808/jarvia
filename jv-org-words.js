/* jv-org-words.js — ★ [2026-12-24] 단체(회사 드라이브) 구성원에게만 저장 위치 문구를 사실대로 바꿔 보여 줌
   · 일반회원은 「내 구글드라이브에 암호화 저장」이 맞고, 단체 구성원은 회사 구글 드라이브에 암호 없이 저장된다.
   · 단체 구성원이 아니면 아무 일도 하지 않는다. 화면 글자만 바꾸고 저장·계산에는 관여하지 않는다. */
(function () {
  if (window.__jvOrgWords) return; window.__jvOrgWords = 1;
  var GD = "(?:회원님 본인의|본인의|회원님의|회원님 개인|회원님|내|본인) ?";
  var R = [
    ["100% 회원님의 구글 ?드라이브", "회사 구글 드라이브의 내 폴더"],
    ["이 폰과 회원님의 구글 ?드라이브에만", "이 폰과 회사 구글 드라이브의 내 폴더에"],
    [GD + "구글 ?드라이브\\(암호화\\)", "회사 구글 드라이브"],
    [GD + "구글 ?드라이브에만", "회사 구글 드라이브에"],
    [GD + "구글 ?드라이브", "회사 구글 드라이브"],
    ["(?:회원님 개인|회원님|내) 드라이브", "회사 드라이브"],
    ["드라이브에만 암호화 저장", "드라이브에 저장"],
    ["드라이브에 암호화 저장", "드라이브에 저장"],
    ["드라이브 암호화 저장", "회사 드라이브 저장"],
    ["(폴더에) 암호화 저장", "$1 저장"],
    ["^,? ?암호화되어 저장됩니다", " 저장됩니다"],
    ["내 기기와 구글 ?드라이브", "내 기기와 회사 구글 드라이브"],
    ["^ ?암호화 저장돼요", " 저장돼요"],
    ["^(을?에? ?)암호화되어 보관", "$1보관"],
    ["드라이브에 암호화$", "드라이브"],
    ["^되어 보관됩니다\\.$", "에 보관됩니다."],
    ["암호화된 고객 데이터를 해독하는 중", "고객 데이터를 불러오는 중"],
    ["직접 내려받아 해독하기 때문에", "직접 내려받기 때문에"],
    ["^ 암호화 · 정규회원 무료$", " 다른 구성원은 볼 수 없음"],
    ["^🔒 암호화$", "회사 드라이브"], ["^되어 저장 — 이 홈페이지에서만 열려요$", "에 저장 — 이 화면에서 바로 볼 수 있어요"],
    ["(🔒 )?암호화 업로드 중", "업로드 중"], ["문서·사진\\(암호화\\)", "문서·사진"],
    ["저장되지 않고, 저희도 볼 수 없습니다\\.", "저장되지 않습니다."],
    [" 폰에서 회사 드라이브로 직접 갑니다\\. 저희는 파일도, 열쇠도 갖고 있지 않습니다\\.", " 회사 드라이브의 내 폴더에 저장됩니다."],
    ["다른 사람은 볼 수 없어요", "다른 구성원과 리더는 볼 수 없고, 회사 구글 계정을 관리하는 담당자는 볼 수 있어요"],
    ["회원님 구글 계정 용량\\(기본 15GB\\)을 사용해요", "회사 구글 드라이브 용량을 함께 사용해요"],
    ["새 폰에서 구글 계정만 다시 연결하면 전부 복원됩니다", "새 폰에서 로그인만 하면 전부 그대로 보입니다"], ["구글 재연결이면 전부 그대로", "로그인만 하면 전부 그대로"]
  ].map(function (x) { return [new RegExp(x[0], "g"), x[1]]; });
  var HIT = /드라이브|암호화|저희도|다른 사람은|구글 (?:계정|재연결)|^되어 (?:보관|저장)/;
  var OWN = /^(저장됨 · 내 드라이브 동기화 완료|저장됨 · 암호화되어 내 드라이브에만 보관)|본인 구글/;   /* 개인 자료 화면의 알림 · ★ [2026-12-26] 「본인 구글」이 든 글은 정말 본인 구글 이야기이므로 바꾸지 않음(문서함 올리기 확인 창이 「회사 구글」로 잘못 나오던 것) */
  function words(t) { if (!HIT.test(t) || OWN.test(t)) return t; for (var i = 0; i < R.length; i++) t = t.replace(R[i][0], R[i][1]); return t; }
  window.jvOrgWords = words;
  function isOrg() { try { return !!(window.jvOrgMember && window.jvOrgMember()); } catch (e) { return false; } }
  /* 본인 개인 자료 화면(자산관리·캘린더·비밀번호 금고·문서함·나의 장소)은 정말로 본인 구글에 암호화 저장되므로 문구를 바꾸지 않는다 */
  var MINE = "#ccVaultZone,#ccVaultModal,#ccaView,#cclView,#cpwView,#cdcView,[id^=cca],[id^=ccl],[id^=cpw],[id^=cdc],#mpIntro,#mpHelpSheet,#mpBackupTxt,#ccSetVault"
    + ",.oe-cs,.oe-ctext,#jv-left,#terms-body";   /* ★ [2026-12-28] 동의 창·회사 안내 창·약관 원문은 적힌 그대로 — 「내 구글 드라이브에 그대로」가 「회사 구글」로, 약관 제29조의3 ①까지 바뀌어 보이던 것 */
  function mine(p) { try { return !!(p && p.closest && p.closest(MINE)); } catch (e) { return false; } }
  function skip(p) { return !p || /^(SCRIPT|STYLE|TEXTAREA|OPTION)$/.test(p.nodeName) || p.isContentEditable || mine(p); }
  function one(n) { if (skip(n.parentNode)) return; var v = n.nodeValue, w = words(v); if (w !== v) n.nodeValue = w; }
  function walk(n) {
    if (n.nodeType === 3) return one(n);
    if (n.nodeType !== 1 || skip(n)) return;
    var w = document.createTreeWalker(n, 4), a = [], x; while ((x = w.nextNode())) a.push(x); a.forEach(one);
  }
  var on = false;
  function start() {
    if (on || !isOrg() || !document.body) return; on = true; walk(document.body);
    ["confirm", "alert"].forEach(function (k) { var f = window[k]; window[k] = function (m) { return f.call(window, isOrg() ? words(String(m)) : m); }; });
    new MutationObserver(function (l) { if (!isOrg()) return; l.forEach(function (m) { if (m.type === "characterData") one(m.target); else m.addedNodes.forEach(walk); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  var k = 0, tm = setInterval(function () { start(); if (on || ++k > 600) clearInterval(tm); }, 1000); start();   /* 로그인 뒤에 단체 소속을 알게 되므로 10분까지 확인 */
})();
