/* ═══════════════════════════════════════════════════════════════
   jv-sales7.js — 메인화면 「판매프로세스 7단계」 (시험 공개)  [2027-01-02 신설]
   · 보이는 계정: PILOT 에 적은 로그인 아이디만. 그 밖의 계정(관리자 포함)에는 아무것도 그리지 않음
   · 자리: index.html 의 <div id="jvS7"> — 자비아 AI 버튼 줄과 퀵메뉴 사이
   · 기능은 메인화면의 기존 카드·버튼을 그대로 눌러서 엶(회원 등급 확인·안내 창도 기존 그대로)
   · 준비가 안 된 경우(고객 없음·생년월일 없음·읽은 기록 없음·자비아 AI 연결 전)에만 쉬운 안내를 보여 줌
   · 시험용 주소: /?s7=nocust(고객 없음) · nobirth(생년월일 없음) · noread(읽은 기록 없음) · nolink(연결 전) — PILOT 계정만
   ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';
var PILOT = ['gildong', 'shinje7377'];
var MCP_URL = 'https://mcp-connector-388025068900.asia-northeast3.run.app/mcp';
var PC_LINK = 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=' + encodeURIComponent('자비아') + '&connectorUrl=' + encodeURIComponent(MCP_URL);
var PERM_LINK = 'https://claude.ai/customize/connectors';
var K_OPEN = 'jv_s7_open', K_CONN = 'jv_s7_conn';
var TEST = ''; try { TEST = new URLSearchParams(location.search).get('s7') || ''; } catch (_e) {}

/* ── 내용 ── [할 일, 기능 이름, 이유, 여는 방법, 먼저 확인할 것, 표시] */
var L = '법인', I = '이너서클';
var STEPS = [
  { name: '고객발굴', sub: '', pain: '만날 사람이 떠오르지 않나요?', ai: '지난주에 내 자료를 여러 번 본 고객 알려줘',
    tasks: [['새 고객 등록하기', '고객 입력', '등록해야 챙길 수 있습니다', 'sheet:reg'], ['내 자료를 본 사람 찾기', '고객 반응', '관심 있는 분부터 만납니다', 'q:reaction', 'react'], ['내 이름 알리기', '나의 플랫폼', '만나지 않을 때도 나를 알립니다', 'p:myplatform']],
    more: [['소개 메모', 'u:referral-memo.html'], ['고객 현황(지도)', 'p:custmap'], ['월간 영업전략', 'q:strategy'], ['정부지원사업 조회', 'p:bizsupport', L], ['병원/신규개원 찾기', 'p:hospital', L]] },
  { name: '약속잡기', sub: 'TA', pain: '연락할 명분이 없나요?', ai: '오늘 전화할 고객 3명 골라줘',
    tasks: [['오늘 연락할 고객 보기', '고객 생일·상령일', '연락할 이유가 분명합니다', 'q:fcc', 'birth'], ['전화할 말 고르기', '오늘의 영업주제', '첫마디를 바로 씁니다', 'p:salestalk'], ['고객별로 자료 보내기', '고객 데일리 리포트', '부담 없이 자주 만납니다', 'f:daily', 'cust']],
    more: [['고객 레터', 'f:letter'], ['아침독서', 'p:morningread'], ['모닝 컨센서스', 'q:consensus'], ['실시간 자료실', 'q:signals'], ['세무예규·판례 영업주제', 'p:taxtopic']] },
  { name: '첫만남', sub: 'AP', pain: '무엇을 준비할지 막막한가요?', ai: '52세 고객 암보험·연금 상담 준비해줘',
    tasks: [['지난 이야기 확인하기', '업무일지', '지난 상담을 이어서 시작합니다', 'q:worklog'], ['숫자로 대화 열기', '상담용 통계', '주장 대신 숫자로 대화합니다', 'q:stats'], ['회사 미리 알아보기', '회사 한 장 보고서', '회사를 알고 대표님을 만납니다', 'p:companybrief', '', L]],
    more: [['마이PB 초대', 'u:mypb-pb.html'], ['오늘의 영업주제', 'p:salestalk'], ['클로징', 'c:case_report'], ['금융경제통계', 'p:finstat'], ['소개카드', 'f:card'], ['e북 브로슈어', 'f:ebook', I]] },
  { name: '고객파악', sub: 'FF', pain: '고객이 필요성을 못 느끼나요?', ai: '○○○ 고객과 방금 상담한 내용 정리해줘',
    tasks: [['고객 재무정보 적기', 'FF 시트(재무현황)', '한 장으로 정리해 드립니다', 'u:ff-sheet.html'], ['가입한 보험 살펴보기', '약관분석', '지금 보장부터 확인합니다', 'p:policy'], ['상담 내용 기록하기', '업무일지', '다음 만남이 쉬워집니다', 'q:worklog']],
    more: [['마이PB 재무검진', 'p:mypb'], ['간편계산기', 'p:quickcalc'], ['상담용 통계', 'q:stats'], ['고객 요청', 'f:requests'], ['오늘의 질문·답변', 'f:views'], ['고객 자료실', 'f:files'], ['이지메모', 'f:memo']] },
  { name: '제안', sub: 'PT', pain: '설명이 잘 전달되지 않나요?', ai: '○○○ 고객에게 드릴 연금 제안서 만들어줘',
    tasks: [['제안서 만들기', '제안서생성(대화형)', '상담 내용이 자료가 됩니다', 'p:proposal'], ['숫자로 보여 주기', '간편계산기·전문가용 계산기', '고객 본인의 숫자로 보여 줍니다', 'sheet:calc'], ['근거 찾기', '업무용 상담Q&A', '법령과 당국 자료로 설명합니다', 'q:bizqa']],
    more: [['상담용 통계', 'q:stats'], ['택스컨설팅 위클리', 'c:tax_weekly'], ['마스터가이드', 'c:master_guide'], ['메디컬 위클리', 'c:medical_weekly', L], ['전문가 상담', 'f:expert', I]] },
  { name: '계약', sub: '클로징', pain: '고객이 결정을 미루나요?', ai: '보험료가 부담된다는 고객과 상담 연습하자',
    tasks: [['반론에 답하기', '업무용 상담Q&A', '고객의 걱정에 맞춰 답합니다', 'q:bizqa'], ['비슷한 사례 보기', '클로징(개인·법인)', '상담 흐름을 미리 그려 봅니다', 'c:case_report'], ['제안서 고치기', '제안서생성(대화형)', '바뀐 조건을 바로 반영합니다', 'p:proposal']],
    more: [['계산기', 'sheet:calc'], ['약관분석', 'p:policy'], ['오늘의 영업주제', 'p:salestalk'], ['전문가 상담', 'f:expert', I]] },
  { name: '관리·소개', sub: '', pain: '계약 후 연락이 뜸해졌나요?', ai: '계약한 ○○○ 고객에게 보낼 감사 문구 써줘',
    tasks: [['고객 보장현황 드리기', '고객 보장현황', '가입한 보험을 한 장으로 드립니다', 'u:ff-sheet.html?view=cov'], ['꾸준히 자료 보내기', '리포트 예약 발송', '잊지 않고 챙깁니다', 'f:schedule', 'cust'], ['상령일·만기 챙기기', '상령일·만기 안내 알림톡', '먼저 알려 주는 담당자가 됩니다', 'f:autosend', 'birth'], ['소개받은 분 챙기기', '소개 메모', '소개가 다음 고객으로 이어집니다', 'u:referral-memo.html']],
    more: [['고객 반응', 'q:reaction', '', 'react'], ['아침독서', 'p:morningread'], ['마이PB 재무검진', 'p:mypb'], ['정부지원사업 알림', 'p:bizsupport', L], ['KMI 건강검진', 'f:kmi']] }
];
var REG_Q = '고객 등록해줘. 이름 ○○○, 1974년 3월 5일생, 직장인';
var SHEETS = {
  calc: { t: '어떤 계산기를 쓸까요?', o: [['간편계산기', '고객 앞에서 1분, 숫자 3~4개만', 'p:quickcalc'], ['전문가용 계산기', '상속·증여·법인까지 자세히', 'p:calc']] },
  reg: { t: '어떻게 등록할까요?', o: [['자비아 AI로 말해서', '말 한마디면 됩니다', 'sheet:regai'], ['직접 입력하기', '이름과 생년월일을 씁니다', 'p:custinput'], ['엑셀로 한 번에', '가지고 계신 명단을 올립니다', 'f:excel']] },
  regai: { t: '말로 등록해 보세요', d: '이름, 생년월일, 직업만 말하면 됩니다. 소개받은 분이면 “소개해 준 분은 ○○○”도 함께 말해 주세요.', b: '자비아 AI로 등록하기', q: REG_Q, n: '업무함에서 「고객 등록」을 눌러야 끝납니다. 전화번호는 그때 직접 넣어 주세요.', s: ['직접 입력하기', 'p:custinput'] },
  nocust: { t: '아직 등록된 고객이 없습니다', d: '고객을 등록하면 생일과 상령일을 알려 드립니다. 한 분만 먼저 해 보세요.', b: '자비아 AI로 말해서 등록하기', q: REG_Q, n: '업무함에서 「고객 등록」을 눌러야 끝납니다. 전화번호는 그때 직접 넣어 주세요.', s: ['직접 입력하기', 'p:custinput'] },
  nocustsend: { t: '아직 등록된 고객이 없습니다', d: '고객을 등록하면 한 분씩 자료를 보내고, 읽으셨는지도 볼 수 있습니다. 한 분만 먼저 해 보세요.', b: '자비아 AI로 말해서 등록하기', q: REG_Q, n: '업무함에서 「고객 등록」을 눌러야 끝납니다. 전화번호는 그때 직접 넣어 주세요.', s: ['직접 입력하기', 'p:custinput'] },
  nobirth: { t: '고객의 생년월일이 비어 있습니다', d: '생년월일을 넣으면 생일과 상령일을 알려 드립니다. 태어난 해까지 넣어 주세요.', b: '자비아 AI로 생년월일 넣기', q: '○○○ 고객 생년월일 1974년 3월 5일로 넣어줘', n: '업무함에서 「고객 정보에 반영」을 눌러야 끝납니다.', s: ['직접 입력하기', 'f:excel'] },
  noread: { t: '아직 읽은 고객이 없습니다', d: '고객별로 보내면 여기에 표시됩니다. 한 분께 먼저 보내 보세요.', b: '자비아 AI로 리포트 보내기', q: '○○○ 고객에게 오늘 리포트 카톡으로 보내줘', n: '단체방에 올리면 누가 읽었는지 알 수 없습니다. 한 분씩 보내 주세요.', s: ['직접 보내기', 'f:daily'] },
  letter: { t: '어떤 내용의 레터를 보낼까요?', d: '고른 뒤 자료를 열면 「고객에게 레터 보내기」가 있습니다.', o: [['클로징', '보험·노후 상담 사례', 'c:case_report'], ['택스컨설팅', '세금 이야기', 'c:tax_weekly'], ['마스터가이드', '자산과 은퇴 이야기', 'c:master_guide'], ['메디컬', '병원 원장님께', 'c:medical_weekly']] }
};

/* ── 도구 ── */
var $ = function (id) { return document.getElementById(id); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var log = function (k) { try { if (window.logSvc) window.logSvc('s7_' + k); } catch (_e) {} };
var say = function (t) { if (typeof window.toast === 'function') window.toast(t, 'warning'); };
var get = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_e) { return null; } };
var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_e) {} };
var day = function () { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
var isPhone = function () { return window.matchMedia('(max-width:767px)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); };
function allowed() { var d = window.meData; return !!(window.me && d && PILOT.indexOf(String(d.loginId || '').toLowerCase()) >= 0); }
function newTab(u) { var w = null; try { w = window.open(u, '_blank'); } catch (_e) {} if (w) { try { w.opener = null; } catch (_e) {} } else location.href = u; }
function linked() {
  if (TEST === 'nolink') return false;
  try { if (localStorage.getItem('jv_mjn_conn') === '1') return true; var v = +localStorage.getItem('myjai_conn_ok') || 0; return v > 0 && Date.now() - v < 30 * 86400000; } catch (_e) { return false; }
}
var card = function (how) { var k = how.slice(2); return document.querySelector(how.charAt(0) === 'p' ? '.jm-prog[data-pkey="' + k + '"]' : '.jm-quick .jm-qbtn[data-qkey="' + k + '"]'); };
/* 메인화면에서 숨겨 둔 기능(예: 작업 중인 아침독서)은 목록에서도 빼고, 다시 켜지면 저절로 나온다 */
var exists = function (how) { return !/^[pq]:/.test(how) || !!card(how); };

/* ── 기능 열기 ── */
function myTab(id, after) {
  if (typeof window.nav !== 'function') return;
  window.nav('mypage'); var n = 0;
  (function tick() {
    var t = $(id);
    if (t && t.style.display !== 'none') { try { window.mpTab(t); } catch (_e) {} if (after) setTimeout(after, 800); return; }
    if (++n > 60) { say('이 기능은 회원 등급에 따라 보이지 않을 수 있습니다.'); return; }
    setTimeout(tick, 50);
  })();
}
var lid = function () { return encodeURIComponent((window.meData && window.meData.loginId) || ''); };
var FN = {
  daily: function () { if (window.meData && window.meData.role === 'admin') { myTab('tab-client-profile'); return; } location.href = './client-daily.html?fc=' + lid() + '&share=1'; },
  letter: function () { sheet('letter'); },
  card: function () { myTab('tab-channel', function () { var e = $('jvcbCardSec'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); },
  requests: function () { if (window.goFcRequests) window.goFcRequests(); },
  views: function () { myTab('tab-fc-views'); },
  files: function () { if (window.mjdGo) window.mjdGo(); },
  memo: function () { if (window.goEasyMemo) window.goEasyMemo(); },
  kmi: function () { if (window.jvPerkOpen) window.jvPerkOpen('kmi'); },
  excel: function () { location.href = './fc.html?fc=' + lid() + '&open=voice&tab=list'; },
  autosend: function () { location.href = './?action=autosend'; },
  expert: function () { inner('./inner.html'); },
  ebook: function () { inner('./inner.html?bro=1'); },
  /* 리포트 알림톡 창 → 「예약」 칸. 안내 창이 먼저 뜨면 회원이 넘긴 뒤에 이어서 연다 */
  schedule: function () {
    if (!window.rptFabClick) return; window.rptFabClick(); var n = 0;
    var t = setInterval(function () {
      var m = $('mdl-rpt'), r = window._rpt;
      if (m && !m.classList.contains('hidden') && r) { clearInterval(t); if (!r.guideOnly && window.rptView) window.rptView('schedule'); return; }
      if (++n > 200) clearInterval(t);
    }, 200);
  }
};
function inner(u) {
  var r = window.meData && window.meData.role;
  if (r !== 'inner_circle' && r !== 'admin') { say('이너서클 회원 전용 서비스입니다.'); return; }
  location.href = u;
}
function run(how) {
  var k = how.slice(2);
  if (how.indexOf('sheet:') === 0) { sheet(how.slice(6)); return; }
  shut();
  if (how.charAt(0) === 'u') { location.href = k; return; }
  if (how.charAt(0) === 'c') { if (window.jmRailAll) window.jmRailAll(k); return; }
  if (how.charAt(0) === 'f') { if (FN[k]) FN[k](); return; }
  var c = card(how); if (c) c.click(); else say('지금은 준비 중인 기능입니다.');
}

/* ── 준비 확인 (고객 수·생년월일·읽은 기록) — 3분 동안 기억, 확인이 안 되면 막지 않고 그대로 연다 ── */
var _st = null, _stAt = 0, _stUid = '', _stP = null, _fb = null;
function fb() {
  if (!_fb) _fb = Promise.all([import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js'), import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js')]).then(function (m) { return { f: m[1], db: m[1].getFirestore(m[0].getApp(), 'javia-db') }; }).catch(function (e) { _fb = null; throw e; });
  return _fb;
}
function state() {
  if (TEST === 'nocust') return Promise.resolve({ n: 0, birth: false, read: false });
  if (TEST === 'nobirth') return Promise.resolve({ n: 3, birth: false, read: true });
  if (TEST === 'noread') return Promise.resolve({ n: 3, birth: true, read: false });
  var uid = window.me.uid, changed = 0; try { changed = +(localStorage.getItem('fcc_changed_at') || 0); } catch (_e) {}
  if (_st && _stUid === uid && Date.now() - _stAt < 180000 && changed < _stAt && _st.n && _st.birth && _st.read) return Promise.resolve(_st);
  if (_stP) return _stP;
  _stP = fb().then(function (x) {
    var F = x.f, mine = F.where('fcAuthUid', '==', uid), from = new Date(Date.now() + 9 * 3600e3 - 90 * 86400e3).toISOString().slice(0, 10);
    var col = function (c) { return F.collection(x.db, c); };
    var has = function (c) { return F.getDocs(F.query(col(c), mine, F.where('date', '>=', from), F.limit(1))).then(function (s) { return !s.empty; }); };
    var born = function (s) { return s.docs.some(function (d) { var v = d.data(); return String(v.birthMmdd || '').length === 4 || String(v.birthDate || '').length === 10; }); };
    return Promise.all([
      F.getDocs(F.query(col('fc_clients'), mine, F.limit(30))).then(function (s) {
        if (s.empty || born(s) || s.size < 30) return { n: s.size, birth: born(s) };
        return F.getDocs(F.query(col('fc_clients'), mine)).then(function (a) { return { n: a.size, birth: born(a) }; });
      }),
      Promise.all([has('fc_client_views'), has('fc_ref_views').catch(function () { return false; })]).then(function (r) { return r[0] || r[1]; })
    ]).then(function (r) { _st = { n: r[0].n, birth: r[0].birth, read: r[1] }; _stAt = Date.now(); _stUid = uid; return _st; });
  });
  var end = function () { _stP = null; }; _stP.then(end, end);
  return _stP;
}
var _busy = false;
function start(how, need) {
  if (!need) { run(how); return; }
  if (_busy) return; _busy = true;
  var late = new Promise(function (r) { setTimeout(function () { r(null); }, 3000); });
  Promise.race([state(), late]).catch(function () { return null; }).then(function (s) {
    _busy = false; if (!s || !allowed()) { run(how); return; }
    var k = need === 'react' ? (s.read ? '' : (s.n ? 'noread' : 'nocustsend')) : !s.n ? (need === 'birth' ? 'nocust' : 'nocustsend') : (need === 'birth' && !s.birth ? 'nobirth' : '');
    if (k) { log('guide_' + k); sheet(k, how); } else run(how);
  });
}

/* ── 아래에서 올라오는 안내 창 ── */
var _back = null;
function shut() { var o = $('s7ov'); if (o) o.remove(); document.removeEventListener('keydown', escKey); if (_back) { try { _back.focus({ preventScroll: true }); } catch (_e) {} _back = null; } }
function escKey(e) { if (e.key === 'Escape') shut(); }
function sheet(key, anyway) {
  var S = SHEETS[key]; if (!S) return; var from = document.activeElement; shut(); _back = from;
  var ok = linked(), h = '<b class="s7-sht">' + esc(S.t) + '</b>' + (S.d ? '<p class="s7-shd">' + esc(S.d) + '</p>' : '');
  (S.o || []).forEach(function (o) { h += '<button type="button" class="s7-opt" data-run="' + o[2] + '"><b>' + esc(o[0]) + '</b><span>' + esc(o[1]) + '</span></button>'; });
  if (S.q) {
    if (ok) h += '<div class="s7-say"><span>이 말이 채워진 채 열립니다. 이름과 내용만 바꾸세요</span><b>“' + esc(S.q) + '”</b></div><button type="button" class="s7-pri" data-ask="' + esc(S.q) + '">' + esc(S.b) + '</button><p class="s7-note">' + esc(S.n) + '</p>';
    else h += '<button type="button" class="s7-pri" data-run="' + S.s[1] + '">' + esc(S.s[0]) + '</button><div class="s7-say"><span>자비아 AI를 연결하면 말 한마디로 됩니다</span><b>“' + esc(S.q) + '”</b><button type="button" class="s7-gold" data-conn="1">쉽게 연결하기</button></div>';
    var two = (ok ? '<button type="button" data-run="' + S.s[1] + '">' + esc(S.s[0]) + '</button>' : '') + (anyway ? '<button type="button" data-run="' + anyway + '">그냥 열어 보기</button>' : '');
    if (two) h += '<div class="s7-two">' + two + '</div>';
  }
  var o = document.createElement('div'); o.id = 's7ov'; o.className = 's7-ov';
  o.innerHTML = '<div class="s7-sh" tabindex="-1" role="dialog" aria-modal="true" aria-label="' + esc(S.t) + '"><div class="s7-shb">' + h + '</div><button type="button" class="s7-x" data-x="1">닫기</button></div>';
  o.addEventListener('click', function (e) {
    if (e.target === o) { shut(); return; }
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x) shut(); else if (b.dataset.conn) { shut(); conn(); } else if (b.dataset.ask) { shut(); ask(b.dataset.ask); } else if (b.dataset.run) { log('pick_' + b.dataset.run.replace(/^\w+:/, '')); run(b.dataset.run); }
  });
  document.body.appendChild(o); document.addEventListener('keydown', escKey);
  o.firstChild.focus({ preventScroll: true });
}
function ask(q) { log('ai'); if (window.jvBizQaGo) window.jvBizQaGo(q); else newTab('https://claude.ai/new?q=' + encodeURIComponent('자비아, ' + q)); }

/* ── 7단계 본문 ── */
var ARW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8A93A3" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
var tag = function (t) { return t ? '<i class="s7-tag">' + esc(t) + '</i>' : ''; };
var cur = -1, last = 0, more = false, io = null;
function draw() {
  var box = $('jvS7'); if (!box) return;
  var h = '<section class="s7-box" aria-label="세일즈 프로세스 7단계"><div class="s7-hd"><h2>세일즈 프로세스 7단계</h2><button type="button" class="s7-fd" data-fold="1" aria-expanded="' + (cur >= 0) + '">' + (cur >= 0 ? '접기' : '펼치기') + '<i' + (cur >= 0 ? ' class="up"' : '') + '></i></button><p>단계를 누르면 할 일이 나옵니다. 순서는 상관없습니다</p></div><div class="s7-steps">';
  STEPS.forEach(function (s, k) { h += '<button type="button" class="s7-st' + (k === cur ? ' on' : '') + '" data-step="' + k + '" aria-expanded="' + (k === cur) + '"><i>' + (k + 1) + '</i><span><b>' + s.name + '</b>' + (s.sub ? '<small>' + s.sub + '</small>' : '') + '</span></button>'; });
  h += '</div>';
  if (cur >= 0) {
    var c = STEPS[cur], ms = c.more.filter(function (m) { return exists(m[1]); });
    h += '<div class="s7-pn" id="s7pn"><div class="s7-ph"><b>' + esc(c.pain) + '</b></div><div class="s7-ts">';
    c.tasks.forEach(function (t, k) { if (exists(t[3])) h += '<button type="button" class="s7-t" data-task="' + k + '"><span class="s7-tx"><span class="s7-do"><b>' + esc(t[0]) + '</b>' + tag(t[5]) + '</span><span class="s7-fn">' + esc(t[1]) + '</span><span class="s7-why">' + esc(t[2]) + '</span></span>' + ARW + '</button>'; });
    h += '</div>';
    h += linked() ? '<button type="button" class="s7-ai" data-ai="1"><span>자비아 AI에게 맡기기</span><b>“' + esc(c.ai) + '”</b></button>'
      : '<div class="s7-cn"><div><b>자비아 AI를 연결하면 말 한마디로 됩니다</b><p>고객 등록, 자료 보내기, 상담 준비를 도와드립니다. 처음 한 번, 3분이면 됩니다.</p></div><button type="button" class="s7-gold" data-conn="1">쉽게 연결하기</button></div>';
    h += '<div class="s7-mr"><button type="button" class="s7-mb" data-more="1" aria-expanded="' + more + '">' + (more ? '접기' : '다른 기능 ' + ms.length + '개 더 보기') + '</button>';
    if (more) ms.forEach(function (m) { h += '<button type="button" class="s7-m" data-m="' + c.more.indexOf(m) + '">' + esc(m[0]) + tag(m[2]) + '</button>'; });
    h += '</div></div>';
  }
  box.innerHTML = h + '</section>';
  watch();
}
function onClick(e) {
  var b = e.target.closest('button'); if (!b) return; var d = b.dataset, c = STEPS[cur];
  if (d.step != null) {
    var k = +d.step; last = k; cur = k === cur ? -1 : k; more = false; put(K_OPEN, { i: cur, d: day() });
    if (cur >= 0) { log('step' + (cur + 1)); if (cur < 2 || cur === 6) state().catch(function () {}); }
    draw(); var n = $('jvS7').querySelector('[data-step="' + k + '"]'); if (n) n.focus({ preventScroll: true }); return;
  }
  if (d.fold) {   /* 제목 오른쪽 접기·펼치기 — 펼치면 마지막에 보던 단계 */
    if (cur >= 0) { last = cur; cur = -1; } else { cur = last; log('step' + (cur + 1)); if (cur < 2 || cur === 6) state().catch(function () {}); }
    more = false; put(K_OPEN, { i: cur, d: day() }); draw(); var fb = $('jvS7').querySelector('.s7-fd'); if (fb) fb.focus({ preventScroll: true }); return;
  }
  if (d.more) { more = !more; draw(); var mb = $('jvS7').querySelector('.s7-mb'); if (mb) mb.focus({ preventScroll: true }); return; }
  if (d.conn) { conn(); return; }
  if (d.ai) { ask(c.ai); return; }
  if (d.task != null) { var t = c.tasks[+d.task]; log('s' + (cur + 1) + '_' + t[3].replace(/^\w+:/, '')); start(t[3], t[4]); return; }
  if (d.m != null) { var m = c.more[+d.m]; log('s' + (cur + 1) + '_' + m[1].replace(/^\w+:/, '')); start(m[1], m[3]); }
}
/* 폰에서 펼친 단계가 화면에 보이는 동안만 떠 있는 버튼(알림Talk·고객센터·메모·자비아 AI)을 숨긴다 — 글자를 가려서 */
function watch() {
  if (io) { io.disconnect(); io = null; } document.body.classList.remove('s7-see');
  var p = $('s7pn'); if (!p || !('IntersectionObserver' in window)) return;
  io = new IntersectionObserver(function (es) { document.body.classList.toggle('s7-see', es[es.length - 1].isIntersecting); }, { rootMargin: '0px 0px -10% 0px' }); io.observe(p);
}

/* ── 자비아 AI 연결 안내 (폰 5단계 · PC 2단계) ── */
var cn = null;
var bd = function (n) { return '<i class="s7-no">' + n + '</i>'; };
var big = function (t, a, g) { return '<button type="button" class="' + (g ? 's7-gold' : 's7-pri') + ' s7-big" data-a="' + a + '">' + t + '</button>'; };
var sub = function (t, a) { return '<button type="button" class="s7-sub" data-a="' + a + '">' + t + '</button>'; };
var fld = function (l, v, hot, n) { return '<div class="s7-fl' + (hot ? ' hot' : '') + '"><span><small>' + l + '</small><b>' + v + '</b></span>' + (n ? bd(n) : '') + '</div>'; };
var frame = function (t, x) { return '<div class="s7-fr"><em>' + t + '</em>' + x + '</div>'; };
var mini = function (n, p, t, d) { return '<div class="s7-mi">' + bd(n) + '<span class="pic">' + p + '</span><span class="tx"><b>' + t + '</b><small>' + d + '</small></span></div>'; };
var perm = function (n, t) { return '<div class="s7-pm"><b>' + t + '</b><span>항상 허용</span>' + bd(n) + '</div>'; };
var svg = function (p, w) { return '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#2B2B2B" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; };
var SAFE = '<p class="s7-note">안심하세요. 고객에게 보내거나 저장하는 일은 늘 먼저 보여 드리고, OK 하셔야 실행됩니다.</p>';
var ALLOW = '<h1>「항상 허용」 세 번</h1><p>이걸 안 하면 쓸 때마다 「허용할까요?」를 물어봅니다. 한 번만 바꿔 두세요.</p>';
var NAME2 = '<p class="s7-sm">이름이 「자비아」로 보일 수도 있습니다. 같은 것입니다.</p>';
/* PC — 「권한」 탭이 있고 목록을 접을 수 있음 */
var PERMS_PC = function () { return ALLOW + '<b class="cap">설정 → 플러그인 → 「MyJai」 → 「권한」</b>' + NAME2 + frame('MyJai · 권한', perm(1, '대화형 도구') + perm(2, '읽기 전용 도구') + perm(3, '쓰기/삭제 도구')) + '<p class="s7-sm"><b>큰 제목 옆의 세 개만</b> 바꾸면 됩니다. 목록이 길어 아래 제목이 안 보이면, 「대화형 도구」 글자를 눌러 접으세요.</p>' + SAFE; };
/* 폰 — 탭이 없고, 긴 목록을 내리면서 회색 제목 세 개를 찾음 (2027-01-02 안드로이드 앱 화면 기준) */
var pw = function (n, t, x) { return '<div class="s7-pw"><b>' + t + '</b><span>항상 허용 ›</span>' + bd(n) + '</div><div class="s7-pl">' + x + '</div>'; };
var PERMS_PH = function () { return ALLOW + '<b class="cap">Claude에서 동그라미 → 커넥터 → 「MyJai」</b>' + NAME2 + '<p>아래로 내리면서 <b>회색 제목 세 개</b>를 찾아, 오른쪽을 「항상 허용」으로 바꾸세요.</p>' + frame('MyJai', pw(1, '대화형 도구', '자비아 고객 등록 요청 등 · 길어요, 계속 내리세요 ↓') + pw(2, '읽기 전용 도구', '자비아 고객 찾기 등 · 길어요, 계속 내리세요 ↓') + pw(3, '쓰기/삭제 도구', '자비아 이지메모 등 · 거의 맨 아래에 있어요')) + '<p class="s7-sm">흰 칸은 하나씩 누르지 않아도 됩니다. 제목만 바꾸면 그 아래가 모두 바뀝니다.</p><p class="s7-note">맨 아래 빨간 글자 <b>「연결 해제」와 「제거」는 누르지 마세요.</b> 누르면 처음부터 다시 연결해야 합니다.</p>' + SAFE; };
var DONE = function () { return '<h1>' + (cn.sure ? '연결됐습니다' : '거의 다 됐습니다') + '</h1><p>' + (cn.sure ? '이제 말로 시키시면 됩니다. 하시려던 일을 이어서 해 보세요.' : '자비아에서 아직 연결이 확인되지 않았습니다. 자비아 로그인까지 마치셨다면 잠시 뒤 다시 확인해 주세요.') + '</p>'
  + (cn.sure ? '<div class="s7-say"><span>이렇게 말해 보세요</span><b>“' + esc(REG_Q) + '”</b></div>' + big('고객 등록부터 해 보기', 'first') + sub('메인화면으로', 'close') : big('다시 확인하기', 'check') + sub('주소 넣기로 돌아가기', 'redo') + sub('메인화면으로', 'close')); };
function phoneStep(n) {
  if (n === 1) return '<h1>Claude 앱 깔기</h1><p><b>자비아 AI는 Claude라는 앱 안에서 일합니다.</b> 그래서 Claude 앱이 먼저 있어야 합니다. 카카오톡처럼 깔아서 쓰고, 무료로 시작할 수 있습니다.</p><div class="s7-todo"><b>앞으로 할 일</b><span>1. 앱 깔기</span><span>2. 자비아 주소 복사하기</span><span>3. Claude에서 넣을 곳 찾기</span><span>4. 주소 붙여 넣기</span><span>5. 「항상 허용」 세 번 누르기</span></div><p>깔고 나서 <b>「Google로 계속하기」</b>를 누르면 가장 쉽습니다.</p>' + big('앱 설치하러 가기', 'app') + sub('이미 있어요 · 다 했어요', 'next');
  if (n === 2) return '<h1>자비아 주소 복사하기</h1><p>Claude가 자비아를 찾아오려면 <b>자비아의 주소</b>가 필요합니다. 길어서 외울 수 없으니 복사해 두세요.</p><div class="s7-ad"><span>복사할 주소</span><b>' + MCP_URL + '</b></div>'
    + (cn.copied ? '<div class="s7-okc" role="status">복사됐습니다. 휴대폰이 기억하고 있어요</div>' : big('이 주소 복사하기', 'copy', 1))
    + '<b class="cap">조금 뒤 Claude의 이 칸에 붙여 넣습니다</b>' + frame('맞춤 커넥터 추가', fld('서버 URL', '← 여기에 복사한 주소를 붙여 넣어요', 1)) + (cn.copied ? big('다음 · 넣을 곳 찾으러 가기', 'next') : '');
  if (n === 3) return '<h1>Claude에서 넣을 곳 찾기</h1><p>주소 넣는 칸을 열러 갑니다. Claude에서 <b>네 번만</b> 누르세요.</p>'
    + mini(1, '<u>이</u>', '동그라미', '내 이름 첫 글자가 적혀 있어요') + mini(2, svg('M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4', 1.9), '커넥터', '메뉴에서 이 글자를 찾으세요') + mini(3, svg('M12 5v14M5 12h14', 2.4), '＋', '오른쪽 위에 있어요') + mini(4, svg('M4 13h7v7H4zM11 13h7v7h-7zM4 6h7v7H4zM15 3h6v6h-6z', 1.9), '맞춤 커넥터 추가', '＋를 누르면 나오는 두 번째 줄')
    + '<b class="cap">「서버 URL」 칸이 보이면 맞게 오신 겁니다</b>' + big('Claude 열기', 'claude') + sub('그 화면이 나왔어요', 'next');
  if (n === 4) return '<h1>주소 붙여 넣기</h1><p>Claude 앱으로 돌아가서, 그림의 <b>빨간 번호 순서대로</b> 하세요.</p>' + frame('맞춤 커넥터 추가', fld('서버 URL', MCP_URL, 1, 1) + '<small>칸을 <b>길게 누르면</b> 「붙여넣기」가 나옵니다</small><div class="s7-go">계속 ' + bd(2) + '</div>')
    + '<p>자비아 로그인이 나오면 <b>평소 쓰는 아이디와 비밀번호</b>를 넣으세요.</p><p class="s7-note">노란 칸의 「검증하지 않았으며…」는 Claude가 만들지 않은 연결이면 누구에게나 나오는 안내입니다. 주소가 위와 똑같은지만 확인하세요.</p>' + big('로그인했어요', 'next');
  return n === 5 ? PERMS_PH() + big('Claude 열기', 'claude', 1) + sub('세 개 다 바꿨어요', 'check') : DONE();
}
function pcStep(n) {
  if (n === 1) return '<h1>자비아 AI 연결하기</h1><p>자비아 AI는 Claude 안에서 일합니다. 아래 버튼을 누르면 <b>이름과 주소가 채워진 채로</b> 연결 창이 열립니다.</p>' + frame('커스텀 커넥터 추가', fld('서버 URL', MCP_URL) + '<div class="s7-go">계속 ' + bd(1) + '</div>')
    + '<p>「계속」을 누르고, 자비아 로그인이 나오면 <b>평소 쓰는 아이디와 비밀번호</b>를 넣으세요. Claude가 처음이면 「Google로 계속하기」가 가장 쉽습니다.</p><p class="s7-note">「외부 링크를 통해 입력되었습니다」라는 글은 누구에게나 나오는 안내입니다.</p>' + big('연결 창 열기', 'pc', 1) + sub('로그인했어요', 'next');
  return n === 2 ? PERMS_PC() + big('권한 화면 열기', 'perm', 1) + sub('세 개 다 바꿨어요', 'check') : DONE();
}
var HELP = ['설치가 안 되면 휴대폰의 저장 공간과 인터넷을 확인해 주세요.', '버튼을 다시 한번 눌러 주세요. 그래도 안 되면 주소를 길게 눌러 직접 복사하세요.', '＋가 안 보이면 Claude 앱을 업데이트해 주세요. 그래도 없으면 아래 「PC에서 연결하기」를 봐 주세요.', '붙여넣기가 안 나오면 아래 「복사」를 누르고 다시 해 주세요. 더 추가할 수 없다고 나오면 무료는 1개까지라, 쓰지 않는 연결을 지우면 됩니다.', 'MyJai(자비아)가 안 보이면 로그인이 덜 된 것입니다. 4번으로 돌아가 「계속」부터 다시 해 주세요.'];
var HELP_PC = ['창이 안 열리면 Claude에 먼저 로그인한 뒤 다시 눌러 주세요. 더 추가할 수 없다고 나오면 무료는 1개까지라, 쓰지 않는 연결을 지우면 됩니다.', '자비아가 안 보이면 로그인이 덜 된 것입니다. 앞 단계의 「연결 창 열기」부터 다시 해 주세요.'];
function saveConn(open) { put(K_CONN, { n: cn.n, copied: cn.copied, open: open, t: Date.now() }); }
function conn(resume) {
  shut(); var s = get(K_CONN), ph = isPhone(), last = ph ? 5 : 2;
  cn = { ph: ph, last: last, n: 1, copied: false, help: false, sure: false };
  if (s && ph && Date.now() - s.t < 86400000) { cn.n = Math.min(last, Math.max(1, s.n || 1)); cn.copied = !!s.copied; }
  if (!resume) log('conn_open');
  var o = $('s7cn'); if (!o) { o = document.createElement('div'); o.id = 's7cn'; o.className = 's7-cov'; o.addEventListener('click', connClick); document.body.appendChild(o); }
  document.documentElement.classList.add('s7-lock'); document.addEventListener('keydown', connEsc); drawConn();
}
function connEsc(e) { if (e.key === 'Escape') connClose(); }
function connClose() { if (cn) saveConn(false); var o = $('s7cn'); if (o) o.remove(); cn = null; document.documentElement.classList.remove('s7-lock'); document.removeEventListener('keydown', connEsc); draw(); }
function drawConn() {
  var o = $('s7cn'); if (!o || !cn) return; saveConn(true);
  var n = cn.n, go = n <= cn.last, bars = ''; for (var k = 1; k <= cn.last; k++) bars += '<i class="' + (k <= n ? 'on' : '') + '"></i>';
  var addr = cn.ph && (n === 3 || n === 4), hp = (cn.ph ? HELP : HELP_PC)[n - 1];
  o.innerHTML = '<div class="s7-cw" role="dialog" aria-modal="true" aria-label="자비아 AI 연결 안내"><div class="s7-ch"><b>자비아 AI 연결하기</b><button type="button" data-a="close" aria-label="닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4D5868" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div class="s7-cb">'
    + (go ? '<div class="s7-pg"><span>' + bars + '</span><b>' + n + ' / ' + cn.last + '</b></div>' : '') + (cn.ph ? phoneStep(n) : pcStep(n)) + (go && cn.help ? '<p class="s7-hp" role="status">' + hp + '</p>' : '') + '</div>'
    + (go ? '<div class="s7-cf">' + (addr ? '<div class="s7-fa"><span><small>붙여 넣을 주소</small><b>' + MCP_URL + '</b></span><button type="button" data-a="copy">' + (cn.again ? '복사됨' : '복사') + '</button></div>' : '') + '<div class="s7-fb">' + (n > 1 ? '<button type="button" data-a="prev">이전</button>' : '<span></span>') + (cn.ph && n === 3 ? '<button type="button" data-a="wiz">PC에서 연결하기</button>' : '') + '<button type="button" data-a="help" aria-expanded="' + cn.help + '">막혔어요</button></div></div>' : '') + '</div>';
}
function copyUrl() {
  var old = function () { var t = document.createElement('textarea'); t.value = MCP_URL; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(t); t.select(); t.setSelectionRange(0, 999); var ok = false; try { ok = document.execCommand('copy'); } catch (_e) {} t.remove(); return ok; };
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(MCP_URL).then(function () { return true; }, old);
  return Promise.resolve(old());
}
function check() {
  if (TEST === 'nolink') { cn.sure = true; cn.n = cn.last + 1; drawConn(); return; }
  var b = document.querySelector('#s7cn [data-a="check"]'); if (b) { b.disabled = true; b.textContent = '확인하는 중…'; }
  import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js').then(function (A) {
    return import('https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js').then(function (F) { return F.httpsCallable(F.getFunctions(A.getApp(), 'asia-northeast3'), 'mjInbox')({ action: 'conn' }); });
  }).then(function (r) { return !!(r && r.data && r.data.connected === true); }, function () { return false; }).then(function (ok) {
    if (!cn) return; cn.sure = ok; cn.n = cn.last + 1;
    if (ok) { try { localStorage.setItem('myjai_conn_ok', String(Date.now())); } catch (_e) {} log('conn_done'); }
    drawConn();
  });
}
function connClick(e) {
  if (e.target.id === 's7cn') return;
  var b = e.target.closest('button'); if (!b || !cn) return; var a = b.dataset.a;
  if (a === 'close') { connClose(); return; }
  if (a === 'copy') { copyUrl().then(function (ok) { if (!cn) return; if (!ok) { cn.help = true; if (cn.n === 2) cn.copied = false; say('복사가 안 됐습니다. 주소를 길게 눌러 복사해 주세요.'); } else { cn.copied = true; cn.again = true; } drawConn(); }); return; }
  if (a === 'help') { cn.help = !cn.help; drawConn(); var hp = document.querySelector('#s7cn .s7-hp'); if (hp) hp.scrollIntoView({ block: 'center' }); return; }
  if (a === 'app') { newTab(/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'https://apps.apple.com/app/claude-by-anthropic/id6473753684' : 'https://play.google.com/store/apps/details?id=com.anthropic.claude'); return; }
  if (a === 'claude') { newTab('https://claude.ai/new'); return; }
  if (a === 'pc') { newTab(PC_LINK); return; }
  if (a === 'perm') { newTab(PERM_LINK); return; }
  if (a === 'wiz') { newTab('/myjai.html#wiz'); return; }
  if (a === 'check') { check(); return; }
  if (a === 'first') { connClose(); ask(REG_Q); return; }
  if (a === 'next') cn.n++; else if (a === 'prev') cn.n--; else if (a === 'redo') cn.n = cn.ph ? 4 : 1;
  cn.help = false; cn.again = false; log('conn' + cn.n); drawConn(); var c = document.querySelector('#s7cn .s7-cb'); if (c) c.scrollTop = 0;
}

/* ── 모양 ── */
var CSS = `
#jvS7[hidden]{display:none}
#jvS7{margin:10px 0 12px;font-family:var(--font)}
#jvS7 button,.s7-ov button,.s7-cov button{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
#jvS7 button:focus-visible,.s7-ov button:focus-visible,.s7-cov button:focus-visible{outline:3px solid #7FA8DC;outline-offset:2px}
#jvS7 i,.s7-cov i{font-style:normal}
#jvS7,.s7-ov,.s7-cov{word-break:keep-all;color:#141B2A}
.s7-box{background:#fff;border:1px solid #DDE2EA;border-radius:16px;padding:18px 20px 20px;display:flex;flex-direction:column;gap:14px}
.s7-hd{display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap}
.s7-hd h2{margin:0;font-size:19px;line-height:1.35;font-weight:900;letter-spacing:-.025em;color:#13253F}
.s7-hd h2{flex:0 1 auto}.s7-fd{order:2;margin-left:auto;display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 4px 0 10px;border:0;background:none;font:inherit;font-size:13.5px;font-weight:700;color:#3D5A85;white-space:nowrap;cursor:pointer}.s7-fd i{width:7px;height:7px;margin-top:-4px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg)}.s7-fd i.up{margin-top:3px;transform:rotate(225deg)}
.s7-hd p{margin:0;font-size:13px;line-height:1.4;font-weight:600;color:#5F6877}
.s7-steps{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.s7-st{display:flex;align-items:center;justify-content:center;gap:9px;min-width:0;min-height:60px;padding:8px 4px;border-radius:12px;border:1.5px solid #B9C3D1;background:#fff;color:#141B2A}
.s7-st:hover{border-color:#1A3154}
.s7-st i{flex:none;width:26px;height:26px;border-radius:50%;background:#EEF1F6;color:#1B3A5C;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center}
.s7-st span{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0}
.s7-st b{font-size:15px;line-height:1.3;font-weight:800;letter-spacing:-.03em;white-space:nowrap}
.s7-st small{font-size:11.5px;line-height:1.3;font-weight:600;color:#7A5A17;white-space:nowrap}
.s7-st.on{background:#1A3154;border-color:#1A3154;color:#fff}
.s7-st.on i{background:#E8C47C;color:#13253F}.s7-st.on small{color:#E8C77E}
.s7-pn{background:#F5F7FA;border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:12px}
.s7-ph{display:flex;align-items:center;justify-content:space-between;gap:12px}
.s7-ph b{font-size:18px;line-height:1.35;font-weight:900;letter-spacing:-.03em;color:#13253F}
.s7-ts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.s7-ts:has(>:nth-child(4)){grid-template-columns:repeat(4,minmax(0,1fr))}
@media(max-width:1060px){.s7-ts:has(>:nth-child(4)){grid-template-columns:repeat(2,minmax(0,1fr))}}
.s7-t{display:flex;align-items:center;gap:12px;min-width:0;min-height:92px;padding:12px 14px;border:1px solid #DDE2EA;border-radius:12px;background:#fff;text-align:left;color:#141B2A}
.s7-t:hover{border-color:#1A3154}.s7-t svg{flex:none}
.s7-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.s7-do{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.s7-do b{font-size:16px;line-height:1.35;font-weight:800;letter-spacing:-.02em}
.s7-fn{font-size:13px;line-height:1.4;font-weight:700;color:#7A5A17}.s7-why{font-size:12.5px;line-height:1.4;color:#5F6877}
.s7-tag{flex:none;padding:2px 7px;border-radius:7px;background:#E8F0FB;color:#1F4E8C;font-size:11px;line-height:1.4;font-weight:800;letter-spacing:0;white-space:nowrap}
.s7-ai{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border:0;border-radius:12px;background:#1A3154;color:#fff;text-align:left}
.s7-ai span{flex:none;font-size:13px;font-weight:800;color:#E8C77E}.s7-ai b{min-width:0;font-size:14.5px;line-height:1.4;font-weight:700;letter-spacing:-.02em}
.s7-cn{display:flex;align-items:center;gap:16px;padding:13px 14px;border:1.5px solid #E8C77E;border-radius:12px;background:#FFFAEC}
.s7-cn div{flex:1;min-width:0}.s7-cn b{font-size:15px;line-height:1.4;font-weight:900;letter-spacing:-.03em;color:#13253F}.s7-cn p{margin:3px 0 0;font-size:13px;line-height:1.5;color:#4D4426}
.s7-gold{min-height:48px;padding:8px 20px;border:0;border-radius:12px;background:#E8C47C;color:#13253F;font-size:15.5px;font-weight:800}
.s7-pri{min-height:54px;padding:8px 14px;border:0;border-radius:14px;background:#1A3154;color:#fff;font-size:16.5px;font-weight:800}
.s7-mr{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.s7-mb{border:0;background:none;min-height:40px;padding:4px 2px;font-size:13.5px;font-weight:800;color:#1B3A5C}
.s7-m{min-height:40px;padding:6px 13px;border:1px solid #CFD6E0;border-radius:20px;background:#fff;font-size:13px;font-weight:700;letter-spacing:-.02em;color:#1B3A5C;display:flex;align-items:center;gap:5px}
.s7-m:hover{border-color:#1A3154}
.s7-ov{position:fixed;inset:0;z-index:10040;background:rgba(10,18,32,.55);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;font-family:var(--font)}
.s7-sh{width:100%;max-width:460px;max-height:86vh;max-height:86dvh;box-sizing:border-box;background:#fff;border-radius:20px;padding:22px 18px 10px;display:flex;flex-direction:column;gap:8px}
.s7-shb{min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px}
.s7-sh:focus{outline:0}.s7-shb>*{flex:none}
.s7-sht{font-size:20px;line-height:1.35;font-weight:900;letter-spacing:-.03em;color:#13253F}
.s7-shd{margin:0;font-size:15px;line-height:1.55;color:#3D4858}
.s7-opt{min-height:66px;padding:10px 16px;border:1.5px solid #CFD6E0;border-radius:14px;background:#fff;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:3px;color:#141B2A}
.s7-opt:hover{border-color:#1A3154}.s7-opt b{font-size:16.5px;font-weight:800}.s7-opt span{font-size:13px;color:#5F6877}
.s7-say{padding:12px 14px;border-radius:12px;background:#F5F7FA;display:flex;flex-direction:column;gap:5px}
.s7-say span{font-size:12.5px;line-height:1.45;font-weight:700;color:#5F6877}.s7-say b{font-size:15px;line-height:1.45;font-weight:700;color:#13253F}.s7-say .s7-gold{margin-top:5px}
.s7-note{margin:0;padding:9px 12px;border-radius:10px;background:#FFF6E3;font-size:13px;line-height:1.5;color:#6B4508}
.s7-two{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}
.s7-two button{min-height:46px;border:1px solid #CFD6E0;border-radius:12px;background:#fff;font-size:14px;font-weight:700;color:#1B3A5C}
.s7-x{flex:none;min-height:44px;border:0;background:none;font-size:14px;font-weight:700;color:#5F6877}
html.s7-lock,html.s7-lock body{overflow:hidden}
.s7-cov{position:fixed;inset:0;z-index:10045;background:rgba(10,18,32,.55);display:flex;align-items:center;justify-content:center;font-family:var(--font)}
.s7-cw{width:100%;max-width:520px;height:auto;max-height:92vh;max-height:92dvh;background:#fff;border-radius:20px;display:flex;flex-direction:column;overflow:hidden}
.s7-ch{flex:none;height:56px;padding:0 8px 0 20px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #E1E5EB}.s7-ch b{font-size:16px;font-weight:800}.s7-ch button{width:44px;height:44px;border:0;background:none;display:flex;align-items:center;justify-content:center}
.s7-cb{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 20px 20px;display:flex;flex-direction:column;gap:14px}
.s7-cb>*{flex:none}
.s7-cb h1{margin:0;font-size:25px;line-height:1.3;font-weight:900;letter-spacing:-.035em;color:#13253F}
.s7-cb p{margin:0;font-size:16.5px;line-height:1.6;color:#2D3747}.s7-cb p.s7-note{font-size:14.5px;line-height:1.55;color:#6B4508;padding:11px 14px}
.s7-cb p.s7-sm{font-size:14.5px;line-height:1.55;color:#4D5868;margin-top:-6px}
.s7-cb .cap{font-size:15.5px;line-height:1.45;font-weight:800;color:#13253F}
.s7-pg{display:flex;align-items:center;gap:10px}.s7-pg span{flex:1;display:flex;gap:6px}.s7-pg i{flex:1;height:6px;border-radius:3px;background:#DDE2EA}.s7-pg i.on{background:#1A3154}.s7-pg b{font-size:14px;color:#1A3154}
.s7-big{min-height:58px;border-radius:16px;font-size:18px}.s7-pri:disabled{opacity:.7}
.s7-sub{min-height:52px;border:1.5px solid #B9C3D1;border-radius:16px;background:#fff;color:#1B3A5C;font-size:16px;font-weight:800}
.s7-todo{padding:14px 16px;border-radius:14px;background:#F0F3F7;display:flex;flex-direction:column;gap:6px;font-size:16px;line-height:1.5}.s7-todo b{font-weight:800;color:#13253F}
.s7-ad{padding:13px 15px;border:2px solid #E8C47C;border-radius:14px;background:#FFFAEC;display:flex;flex-direction:column;gap:4px}.s7-ad span{font-size:13px;font-weight:800;color:#7A5A17}.s7-ad b{font-size:15px;line-height:1.5;overflow-wrap:anywhere;word-break:break-all;-webkit-user-select:all;user-select:all}
.s7-okc{padding:12px 15px;border-radius:14px;background:#E6F4EC;font-size:17px;line-height:1.45;font-weight:800;color:#0F5A3E}
.s7-fr{border:1px solid #CFD6E0;border-radius:18px;background:#FAFAF8;padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px}.s7-fr em{font-style:normal;text-align:center;font-size:15px;font-weight:800;color:#2B2B2B}.s7-fr>small{font-size:13.5px;line-height:1.4;color:#4D5868}
.s7-fl{box-sizing:border-box;min-height:52px;padding:7px 12px;border-radius:12px;background:#ECECEA;border:2.5px solid #ECECEA;display:flex;align-items:center;gap:8px}.s7-fl.hot{border-color:#C9203B}.s7-fl span{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}.s7-fl small{font-size:12px;color:#5A5A58}.s7-fl b{font-size:14px;line-height:1.35;font-weight:700;color:#1F1F1E;overflow-wrap:anywhere}
.s7-no{flex:none;width:24px;height:24px;border-radius:50%;background:#C9203B;color:#fff;font-size:13px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}
.s7-go{box-sizing:border-box;min-height:50px;border-radius:12px;border:2.5px solid #C9203B;background:#fff;display:flex;align-items:center;justify-content:center;gap:8px;font-size:16px;font-weight:800}
.s7-mi{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid #CFD6E0;border-radius:14px;background:#FAFAF8}.s7-mi .pic{flex:none;width:58px;height:52px;border-radius:10px;background:#ECECEA;display:flex;align-items:center;justify-content:center}.s7-mi u{text-decoration:none;width:34px;height:34px;border-radius:50%;background:#2B2B2B;color:#fff;font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center}.s7-mi .tx{display:flex;flex-direction:column;gap:1px}.s7-mi .tx b{font-size:17px;font-weight:800}.s7-mi .tx small{font-size:13.5px;line-height:1.4;color:#4D5868}
.s7-pm{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 10px;border-radius:12px;background:#ECECEA}.s7-pm b{flex:1;font-size:15px;font-weight:700}.s7-pm span{padding:6px 10px;border-radius:9px;border:2.5px solid #C9203B;background:#fff;font-size:14px;font-weight:800;white-space:nowrap}
.s7-pw{display:flex;align-items:center;gap:8px;min-height:44px;padding:2px 10px}.s7-pw b{flex:1;font-size:15px;font-weight:700;color:#3A3A38}.s7-pw span{padding:6px 10px;border-radius:9px;border:2.5px solid #C9203B;background:#fff;font-size:14px;font-weight:800;white-space:nowrap}.s7-pl{padding:11px 14px;border-radius:12px;background:#fff;border:1px solid #E1E5EB;font-size:13px;line-height:1.45;color:#4D5868}
.s7-cb p.s7-hp{padding:12px 14px;border-radius:12px;background:#EAF1FB;font-size:15px;line-height:1.55;color:#1B3A5C}
.s7-cf{flex:none;border-top:1px solid #E1E5EB;padding:8px 16px calc(8px + env(safe-area-inset-bottom,0px));background:#fff}
.s7-fa{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 12px;margin-bottom:4px;border:1.5px solid #E8C47C;border-radius:12px;background:#FFFAEC}.s7-fa span{flex:1;min-width:0;display:flex;flex-direction:column}.s7-fa small{font-size:12px;font-weight:800;color:#7A5A17}.s7-fa b{font-size:12.5px;line-height:1.4;font-weight:700;word-break:break-all}.s7-fa button{flex:none;min-width:64px;min-height:44px;border:0;border-radius:10px;background:#E8C47C;color:#13253F;font-size:15px;font-weight:800}
.s7-fb{display:flex;align-items:center;justify-content:space-between}.s7-fb button{min-height:44px;padding:4px 10px;border:0;background:none;font-size:14.5px;font-weight:700;color:#4D5868}
@media(min-width:641px) and (max-width:1023px){.s7-st{flex-direction:column;gap:4px;min-height:84px}.s7-st span{align-items:center}.s7-st b{font-size:14px}}
@media(max-width:767px){
.s7-ov{align-items:flex-end;padding:0 10px calc(12px + env(safe-area-inset-bottom,0px))}.s7-sh{max-height:70vh;max-height:70dvh}
.s7-cov{align-items:stretch}.s7-cw{max-width:none;height:100%;max-height:none;border-radius:0}
body.s7-on.s7-see #rptFab,body.s7-on.s7-see #kkFab,body.s7-on.s7-see #emFab,body.s7-on.s7-see #myjaiFab{display:none!important}
}
@media(max-width:640px){
.s7-box{padding:12px 7px 10px;gap:9px}.s7-hd{padding:0 6px}.s7-hd h2{font-size:16px}.s7-hd p{order:3;flex:1 1 100%;font-size:12.5px;font-weight:400}.s7-fd{order:2;min-height:30px;font-size:12.5px}
.s7-steps{position:relative;gap:0}.s7-steps::before{content:"";position:absolute;left:24px;right:24px;top:20px;height:2px;background:#DDE2EA}
.s7-st,.s7-st.on{position:relative;flex-direction:column;gap:3px;min-height:72px;padding:6px 0 4px;border:0;border-radius:10px;background:none;color:#141B2A;justify-content:flex-start}
.s7-st i{box-sizing:border-box;width:30px;height:30px;border:2px solid #B9C3D1;background:#fff;font-size:14px}.s7-st.on i{background:#1A3154;border-color:#1A3154;color:#E8C47C}
.s7-st span{align-items:center;gap:0}.s7-st b{font-size:12px;letter-spacing:-.07em}.s7-st small,.s7-st.on small{font-size:10.5px;color:#7A5A17}
.s7-pn{padding:13px 10px 6px;gap:8px;border-radius:12px}.s7-ph{padding:0 3px}.s7-ph b{font-size:16px}
.s7-ts{grid-template-columns:minmax(0,1fr);gap:8px}.s7-ts:has(>:nth-child(4)){grid-template-columns:minmax(0,1fr)}.s7-t{gap:10px;min-height:60px;padding:9px 12px}.s7-do b{font-size:15.5px}.s7-fn{font-size:12.5px;font-weight:600}.s7-why{display:none}
.s7-ai{flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;min-height:58px;padding:9px 12px}.s7-ai span{font-size:12px}.s7-ai b{font-size:14px}
.s7-cn{flex-direction:column;align-items:stretch;gap:8px;padding:13px 12px 12px}
.s7-mr{gap:6px;padding-bottom:4px}.s7-mb{width:100%;min-height:44px}
/* 폰 퀵메뉴 두 줄 + 좌우로 밀기 (시험 계정만) */
body.s7-on .jm-quick{grid-template-columns:none;grid-template-rows:repeat(2,40px);grid-auto-flow:column;grid-auto-columns:max-content;gap:7px 8px;overflow-x:auto;margin:2px -16px 8px 0;padding:0 16px 4px 0;scrollbar-width:none;overscroll-behavior-x:contain}
body.s7-on .jm-quick::-webkit-scrollbar{display:none}
body.s7-on .jm-quick .jm-qbtn{height:40px;padding:0 13px;border:1px solid #CFD6E0;border-radius:20px;background:#fff}
body.s7-on .jm-quick .jm-qbtn b{font-size:13.5px}body.s7-on .jm-quick .jm-qbtn::after{display:none}
}
@media(max-width:359px){.s7-st b{font-size:11px}}
`;

/* ── 켜고 끄기 — 시험 계정으로 로그인했을 때만 ── */
var on = '';
function mount() {
  var box = $('jvS7'); if (!box) return;
  if (!$('s7css')) { var s = document.createElement('style'); s.id = 's7css'; s.textContent = CSS; document.head.appendChild(s); }
  on = window.me.uid; document.body.classList.add('s7-on'); box.hidden = false; box.onclick = onClick;
  var o = get(K_OPEN); cur = o && o.d === day() && STEPS[o.i] ? o.i : -1; more = false; draw();
  var c = get(K_CONN); if (c && c.open && isPhone() && !linked() && Date.now() - c.t < 3600000) conn(true);   /* Claude 에 다녀오는 사이 화면이 새로 열렸으면 하던 단계부터 */
}
function unmount() {
  on = ''; var box = $('jvS7'); if (box) { box.innerHTML = ''; box.hidden = true; box.onclick = null; }
  shut(); if (cn) { cn = null; var o = $('s7cn'); if (o) o.remove(); document.documentElement.classList.remove('s7-lock'); }
  if (io) { io.disconnect(); io = null; } document.body.classList.remove('s7-on', 's7-see'); _st = null;
}
var wasLinked = null;
setInterval(function () {
  var ok = allowed();
  if (ok && on !== window.me.uid) { if (on) unmount(); mount(); wasLinked = linked(); }
  else if (!ok && on) unmount();
  else if (ok) { var l = linked(); if (l !== wasLinked) { wasLinked = l; if (!cn) draw(); } }   /* 로그인 직후 연결 확인이 늦게 끝나도 맞는 화면으로 */
}, 700);
})();
