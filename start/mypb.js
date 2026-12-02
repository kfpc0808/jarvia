/* 마이PB 대문 공통 스크립트 — 2026-12-02 서버 연결판
   ※ mypb.kr 에서는 마이PB 서버(/api·/auth)와 연결되고, 내 컴퓨터 미리보기(localhost 또는 ?demo=1)에서는 가짜 데이터로 돕니다.
     화면 코드는 MyPB.ready 가 끝난 뒤 MyPB.state() 를 읽습니다. */
(function () {
  "use strict";
  var KEY = "mypb_demo_v1";

  /* ---------------- 상태 ----------------
     실제 주소(mypb.kr)에서는 서버(/api)에서 읽고, 내 컴퓨터 미리보기(localhost·?demo=1)에서는 가짜 데이터로 돈다. */
  var DEMO = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]demo=1/.test(location.search);
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { if (DEMO) { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} } return s; }
  var state = DEMO ? load() : {};
  function set(patch) { Object.assign(state, patch); return save(state); }

  /* 초대·선물 코드 — mypb.kr/i/코드 · mypb.kr/g/코드 · ?i= · ?g= */
  function code() {
    var m = location.pathname.match(/^\/([ig])\/([A-Za-z0-9_-]{4,40})\/?$/), q = query();
    if (m) return { k: m[1], v: m[2] };
    if (q.g) return { k: "g", v: q.g };
    if (q.i) return { k: "i", v: q.i };
    return null;
  }

  /* ---------------- 서버 호출 ---------------- */
  function req(method, path, body) {
    return fetch("/api" + path, {
      method: method, credentials: "same-origin", cache: "no-store",
      headers: method === "POST" ? { "Content-Type": "application/json", "X-PB": "1" } : {},
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok) return j;
        if (j.login) { location.href = "/start/?e=login"; }
        else toast(j.error || "잠시 후 다시 시도해 주세요");
        throw new Error(j.error || r.status);
      });
    }, function (e) { toast("인터넷 연결을 확인해 주세요"); throw e; });
  }
  function fromMe(me) {
    state = { status: me.state, me: { nickname: me.nickname || "" }, invite: { pbName: me.pbName, pbInitial: me.pbInitial, pbPhoto: me.pbPhoto || "" }, gifter: me.gifter || "" };
    if (me.state === "member") {
      state.signup = { age: me.profile.ageBand, job: me.profile.job, interests: me.profile.interests, plan: me.profile.plan || "없음" };
      state.birthday = me.birthday; state.dates = me.dates; state.alim = me.alim.on; state.alimMask = me.alim.mask; state.connected = me.connected; state.reportSubscribe = me.reportSubscribe || "";
      state.sub = me.sub || { on: false, mask: "", ask: false };   /* ★ [2026-12-02] 정기 소식 신청 */
      state.savedPhone = me.savedPhone || ""; state.realName = me.realName || "";   /* ★ [2026-12-02] 상담 신청 미리 채우기 */
    }
  }
  function mapDates(j) { state.dates = j.dates; return j.dates; }

  var real = {
    getInvite: function () {
      var c = code(); if (!c) return Promise.resolve(null);
      return fetch("/api/invite?" + c.k + "=" + encodeURIComponent(c.v), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    },
    kakaoLogin: function (next) { var c = code(); location.href = "/auth/kakao" + (c ? "?" + c.k + "=" + encodeURIComponent(c.v) : next ? "?next=" + encodeURIComponent(next) : ""); return new Promise(function () {}); },
    saveSignup: function (d) {
      return req("POST", "/signup", { consent: { svc: true, pbShare: true, news: !!d.marketing }, ageBand: d.age, job: d.job, interests: d.interests, plan: d.plan && d.plan !== "없음" ? d.plan : "" })
        .then(function (j) { state.status = "member"; state.signup = d; return j; });
    },
    connectorUrl: function () { return "https://mypb.kr/mcp"; },
    saveBirthday: function (m, d) { return req("POST", "/birthday", { m: m, d: d }).then(function (j) { state.birthday = { m: m, d: d }; return j; }); },
    addDate: function (it) { return req("POST", "/dates", { action: "add", kind: it.kind, y: it.y, m: it.m, d: Math.min(it.d || 0, dim(it.y || 2024, it.m)) }).then(mapDates); },
    removeDate: function (id) { return req("POST", "/dates", { action: "remove", id: id }).then(mapDates); },
    setAlimtalk: function (on, phone, consentText) {
      return req("POST", "/alim", on ? { on: true, phone: phone, agree: true, consentText: consentText || "" } : { on: false })
        .then(function (j) { state.alim = !!j.on; state.alimMask = j.mask || ""; return j; });
    },
    saveProfile: function (p) {
      var body = {}; if (p.interests) body.interests = p.interests; if (p.plan) body.plan = p.plan === "없음" ? "" : p.plan;
      return req("POST", "/profile", body).then(function (j) { state.signup = Object.assign({}, state.signup || {}, p); return j; });
    },
    giftLink: function () { return req("POST", "/gift", {}).then(function (j) { return j.url; }); },
    consult: function (d) { return req("POST", "/consult", d); },
    calcPeek: function (token) { return fetch("/api/calc?c=" + encodeURIComponent(token), { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); },
    disconnect: function () { return req("POST", "/disconnect", {}).then(function (j) { state.connected = false; return j; }); },
    withdraw: function () { return req("POST", "/withdraw", {}); },
    /* ★ [2026-12-02] 정기 소식(카톡) 신청 — 번호는 화면에서만 받아 서버로 바로 넘긴다 */
    subInfo: function () { return fetch("/api/sub", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.json(); }); },
    subCode: function (phone) { return req("POST", "/sub/code", { phone: phone }); },
    subJoin: function (d) { return req("POST", "/sub/join", d).then(function (j) { state.sub = { on: true, mask: j.mask || "", ask: false }; return j; }); },
    subCancel: function () { return req("POST", "/sub/cancel", {}).then(function (j) { state.sub = { on: false, mask: "", ask: false }; return j; }); },
    subLater: function (never) { return req("POST", "/sub/later", { never: !!never }).then(function (j) { if (state.sub) state.sub.ask = false; return j; }); }
  };

  /* 내 컴퓨터 미리보기용 가짜 데이터 (서버 없이 화면만 볼 때) */
  var demo = {
    getInvite: function (q) {
      var r = { pbName: "이광호", pbInitial: "이", pbPhoto: "", gifter: "" };
      if (q && q.g) r.gifter = q.from || "김민수";
      return Promise.resolve(r);
    },
    kakaoLogin: function () { set({ me: { nickname: "민수" }, status: "pending" }); location.href = "join.html"; return new Promise(function () {}); },
    saveSignup: function (d) { set({ signup: d, joinedAt: Date.now(), status: "member" }); return Promise.resolve({ ok: true }); },
    connectorUrl: function () { return "https://mypb.kr/mcp"; },
    saveBirthday: function (m, d) { set({ birthday: { m: m, d: d } }); return Promise.resolve({ ok: true }); },
    addDate: function (it) { var a = (state.dates || []).concat([Object.assign({ id: "d" + Date.now() }, it)]); set({ dates: a }); return Promise.resolve(a); },
    removeDate: function (id) { var a = (state.dates || []).filter(function (x) { return x.id !== id; }); set({ dates: a }); return Promise.resolve(a); },
    setAlimtalk: function (on, phone) { set({ alim: !!on, alimMask: on && phone ? phone.replace(/\D/g, "").replace(/^(\d{3})\d{3,4}(\d{4})$/, "$1-****-$2") : "" }); return Promise.resolve({ ok: true }); },
    saveProfile: function (p) { var s = Object.assign({}, state.signup || {}, p); set({ signup: s }); return Promise.resolve({ ok: true }); },
    giftLink: function () { return Promise.resolve(location.origin + "/g/demo1234"); },
    consult: function () { return Promise.resolve({ ok: true }); },
    calcPeek: function () { return Promise.resolve({ ti: "연금소득세", m: "연간 세금 330만원", i: ["연간 연금 수령액 6,000만원"], tp: "연금·노후" }); },
    disconnect: function () { return Promise.resolve({ ok: true }); },
    withdraw: function () { sessionStorage.removeItem(KEY); state = {}; return Promise.resolve({ ok: true }); },
    subInfo: function () { var s = state.sub || {}; return Promise.resolve({ pbName: "이광호", on: !!s.on, mask: s.mask || "", alimMask: state.alim ? state.alimMask : "",
      lines: [["발신", "마이파트너 카카오톡 채널 (담당 컨설턴트 이광호)"], ["내용", "금융·경제·자산관리 정보, 리포트, 도서 요약 등 교양 콘텐츠"], ["주기", "담당 컨설턴트가 보낼 때 (비정기)"], ["수신 중단", "마이PB 「내 정보」 또는 담당 컨설턴트에게 요청 시 즉시"], ["보관", "이름·휴대폰 번호, 수신 중단 시까지"]],
      contents: ["고객 데일리 리포트", "모닝 컨센서스 및 국내·외 금융시장 동향", "세금·상속·증여·가업승계 관련 정보", "정부 정책 및 제도 변경 안내", "도서 요약(아침독서) 등 교양·생활 콘텐츠"] }); },
    subCode: function () { return Promise.resolve({ ok: true }); },
    subJoin: function (d) { var m = d.useAlim ? state.alimMask : String(d.phone || "").replace(/\D/g, "").replace(/^(\d{3})\d{3,4}(\d{4})$/, "$1-****-$2"); set({ sub: { on: true, mask: m, ask: false } }); return Promise.resolve({ ok: true, mask: m }); },
    subCancel: function () { set({ sub: { on: false, mask: "", ask: false } }); return Promise.resolve({ ok: true }); },
    subLater: function () { set({ sub: Object.assign({}, state.sub || {}, { ask: false }) }); return Promise.resolve({ ok: true }); }
  };
  var api = DEMO ? demo : real;

  /* 화면마다 필요한 상태 — 맞지 않으면 알맞은 곳으로 보낸다 */
  var NEED = { join: ["pending", "member"], connect: ["member"], done: ["member"], me: ["member"], consult: ["member"] };
  function page() { var m = location.pathname.match(/([a-z]+)\.html$/); return m ? m[1] : "index"; }
  var ready = (DEMO ? Promise.resolve() : fetch("/api/me", { credentials: "same-origin", cache: "no-store" })
    .then(function (r) { return r.json(); }).then(fromMe).catch(function () { state = { status: "guest" }; }))
    .then(function () {
      var need = NEED[page()], st = state.status || (DEMO ? "member" : "guest");
      if (DEMO || !need || need.indexOf(st) >= 0) return;
      if (page() === "join" && st === "member") { location.replace("/start/me.html"); }
      else if (page() === "consult") { real.kakaoLogin("/start/consult.html"); }
      else { location.replace("/start/?e=login"); }
      return new Promise(function () {});   // 이동하는 동안 화면 코드는 돌리지 않음
    });

  /* ---------------- 날짜 계산 ---------------- */
  function dim(y, m) { return new Date(y, m, 0).getDate(); }            // m: 1~12
  /* 상령일 = 생일에서 6개월 뒤(보험 나이가 바뀌는 날). 그 달에 없는 날이면 다음 달 1일 — 서버·고객 리포트 알림과 같은 규칙.
     오늘 이후 가장 가까운 날 */
  function nextSangryeong(m, d, today) {
    today = today || new Date(); today.setHours(0, 0, 0, 0);
    var DM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var sm = m + 6; if (sm > 12) sm -= 12;
    var sd = d; if (sd > DM[sm - 1]) { sd = 1; sm = sm === 12 ? 1 : sm + 1; }
    for (var y = today.getFullYear(); y <= today.getFullYear() + 1; y++) {
      var t = new Date(y, sm - 1, sd);
      if (t >= today) return t;
    }
    return null;
  }
  function fmtMD(dt) { return (dt.getMonth() + 1) + "월 " + dt.getDate() + "일"; }
  function dday(dt) { var t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((dt - t) / 86400000); }

  /* ---------------- 화면 도우미 ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function query() { var o = {}; new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); return o; }

  var toastTimer;
  function toast(msg) {
    var t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("on"); }, 1800);
  }

  /* 복사 — 아이폰 사파리·카카오톡 인앱 브라우저 대비 예비 방법 포함 */
  function copy(text) {
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px"; document.body.appendChild(ta);
      var r = document.createRange(); r.selectNodeContents(ta); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      ta.setSelectionRange(0, text.length); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} document.body.removeChild(ta); return ok;
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
  }

  /* 아래에서 올라오는 창 (alert/confirm 대신) */
  function sheet(html, onReady) {
    var bg = document.createElement("div"); bg.className = "sheet-bg";
    bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grip" aria-hidden="true"></div>' + html + "</div>";
    document.body.appendChild(bg); document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { bg.classList.add("open"); });
    function close() { bg.classList.remove("open"); document.body.style.overflow = ""; setTimeout(function () { bg.remove(); }, 300); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    bg.addEventListener("click", function (e) { if (e.target === bg || e.target.closest("[data-close]")) close(); });
    var first = bg.querySelector("button, a, input"); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 320);
    if (onReady) onReady(bg.querySelector(".sheet"), close);
    return close;
  }

  /* 스크롤하면 하나씩 나타남 */
  function reveal() {
    var els = $$(".reveal"); if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }); }, { threshold: .15 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* 휠 선택기: el(.wheel), items[{v,label}], value, onChange */
  function wheel(el, items, value, onChange) {
    var ul = document.createElement("ul"); ul.setAttribute("role", "listbox"); ul.tabIndex = 0;
    items.forEach(function (it, i) { var li = document.createElement("li"); li.textContent = it.label; li.dataset.i = i; li.setAttribute("role", "option"); ul.appendChild(li); });
    el.innerHTML = ""; el.appendChild(ul);
    var H = 44, cur = -1, t;
    function mark(i) {
      if (i === cur) return; cur = i;
      $$("li", ul).forEach(function (li, k) { li.classList.toggle("sel", k === i); li.setAttribute("aria-selected", k === i); });
      if (onChange) onChange(items[i].v, i);
    }
    function go(i, smooth) { i = Math.max(0, Math.min(items.length - 1, i)); ul.scrollTo({ top: i * H, behavior: smooth ? "smooth" : "auto" }); mark(i); }
    ul.addEventListener("scroll", function () { clearTimeout(t); t = setTimeout(function () { mark(Math.round(ul.scrollTop / H)); }, 80); }, { passive: true });
    ul.addEventListener("click", function (e) { var li = e.target.closest("li"); if (li) go(+li.dataset.i, true); });
    ul.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { e.preventDefault(); go(cur + 1, true); } if (e.key === "ArrowUp") { e.preventDefault(); go(cur - 1, true); } });
    var start = Math.max(0, items.findIndex(function (x) { return x.v === value; }));
    requestAnimationFrame(function () { go(start, false); });
    return { set: function (v) { var i = items.findIndex(function (x) { return x.v === v; }); if (i >= 0) go(i, true); }, get: function () { return items[cur] && items[cur].v; } };
  }
  /* ★ [2026-12-02] 달력 선택기 — 눌러서 고르는 달력 모양
     el, { mode:"ymd"(연·월·일) | "md"(월·일, 생일), value:{y,m,d}, minY, maxY, monthOnly:true(「날짜는 몰라요」 허용), onChange(v) }
     - 위 제목(「2027년 3월」)을 누르면 월 12칸(+연도 ‹ ›)으로 바로 건너뛴다
     - ymd: 오늘 이전 날짜는 고를 수 없음 / md: 요일 없이 1~말일(2월은 29일) */
  function calendar(el, o) {
    o = o || {}; var md = o.mode === "md", now = new Date(), ty = now.getFullYear(), tm = now.getMonth() + 1, td = now.getDate();
    var minY = o.minY || ty, maxY = o.maxY || ty + 10;
    var v = { y: (o.value && o.value.y) || ty, m: (o.value && o.value.m) || tm, d: o.value ? (o.value.d || 0) : 0 };
    var chosen = !!v.d, view = { y: v.y, m: v.m }, picking = false, WD = ["일", "월", "화", "수", "목", "금", "토"];
    var dimOf = function (y, m) { return md ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] : new Date(y, m, 0).getDate(); };
    var past = function (y, m, d) { return !md && (y < ty || (y === ty && (m < tm || (m === tm && d && d < td)))); };
    function fire() { if (o.onChange) o.onChange({ y: md ? 0 : v.y, m: v.m, d: v.d }); }
    function move(k) {
      if (md) { view.m = (view.m + k + 11) % 12 + 1; }
      else { var n = view.y * 12 + view.m - 1 + k; var y = Math.floor(n / 12), m = n % 12 + 1; if (y < minY || y > maxY || past(y, m, 0)) return; view.y = y; view.m = m; }
      draw();
    }
    function draw() {
      var title = (md ? "" : view.y + "년 ") + view.m + "월", h = '<div class="cal-hd">' +
        '<button type="button" class="cal-nav" data-k="-1" aria-label="이전">‹</button>' +
        '<button type="button" class="cal-tt" aria-label="' + title + ' — 눌러서 달 고르기">' + title + ' <span aria-hidden="true">▾</span></button>' +
        '<button type="button" class="cal-nav" data-k="1" aria-label="다음">›</button></div>';
      if (picking) {
        h += (md ? "" : '<div class="cal-yr"><button type="button" class="cal-nav" data-y="-1" aria-label="이전 해">‹</button><b>' + view.y + '년</b><button type="button" class="cal-nav" data-y="1" aria-label="다음 해">›</button></div>') + '<div class="cal-mo">';
        for (var m = 1; m <= 12; m++) { var off = past(view.y, m, 0); h += '<button type="button" data-m="' + m + '"' + (off ? " disabled" : "") + (m === view.m ? ' class="on"' : "") + ">" + m + "월</button>"; }
        h += "</div>";
      } else {
        h += '<div class="cal-gr' + (chosen && v.d === 0 && v.y === view.y && v.m === view.m && !md ? " mo" : "") + '">';
        if (!md) { WD.forEach(function (w, i) { h += '<span class="cal-wd' + (i === 0 ? " sun" : i === 6 ? " sat" : "") + '">' + w + "</span>"; });
          for (var b = new Date(view.y, view.m - 1, 1).getDay(); b > 0; b--) h += "<span></span>"; }
        for (var d = 1; d <= dimOf(view.y, view.m); d++) {
          var sel = v.d === d && v.m === view.m && (md || v.y === view.y), dis = past(view.y, view.m, d), tdy = !md && view.y === ty && view.m === tm && d === td;
          h += '<button type="button" data-d="' + d + '"' + (dis ? " disabled" : "") + ' class="' + (sel ? "on" : "") + (tdy ? " td" : "") + '" aria-pressed="' + sel + '">' + d + "</button>";
        }
        h += "</div>";
        if (o.monthOnly) h += '<button type="button" class="cal-mo1' + (chosen && v.d === 0 && v.y === view.y && v.m === view.m ? " on" : "") + '">날짜는 몰라요 — ' + view.y + "년 " + view.m + "월로</button>";
      }
      el.innerHTML = h;
    }
    el.classList.add("cal");
    el.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t || t.disabled) return;
      if (t.dataset.k) move(+t.dataset.k);
      else if (t.classList.contains("cal-tt")) { picking = !picking; draw(); }
      else if (t.dataset.y) { var y = view.y + (+t.dataset.y); if (y >= minY && y <= maxY) { view.y = y; draw(); } }
      else if (t.dataset.m) { view.m = +t.dataset.m; picking = false; draw(); }
      else if (t.dataset.d) { v = { y: view.y, m: view.m, d: +t.dataset.d }; chosen = true; draw(); fire(); }
      else if (t.classList.contains("cal-mo1")) { v = { y: view.y, m: view.m, d: 0 }; chosen = true; draw(); fire(); }
    });
    draw();
    return { get: function () { return { y: md ? 0 : v.y, m: v.m, d: v.d }; },
      set: function (nv) { v = { y: nv.y || v.y, m: nv.m, d: nv.d || 0 }; chosen = !!v.d; view = { y: v.y, m: v.m }; picking = false; draw(); } };
  }
  function range(a, b, suffix) { var r = []; for (var i = a; i <= b; i++) r.push({ v: i, label: i + suffix }); return r; }

  /* PC 왼쪽 안내 패널 */
  function aside(step) {
    var el = $(".aside"); if (!el) return;
    var names = ["초대", "가입", "Claude 연결", "완료"];
    el.innerHTML = '<div class="brand">마이PB</div><h2>궁금한 건 언제든,<br>결정은 내 PB와 함께</h2>' +
      '<p>Claude 위에서 쓰는 나만의 재무 비서.<br>휴대폰에서도 똑같이 이어서 쓸 수 있어요.</p>' +
      (step ? '<div class="flow"><ol>' + names.map(function (n, i) { var k = i + 1; return '<li class="' + (k === step ? "on" : k < step ? "done" : "") + '"><b>' + (k < step ? "✓" : k) + "</b>" + n + "</li>"; }).join("") + "</ol></div>" : "") +
      '<div class="foot">이용약관 · 개인정보처리방침</div>';
  }

  var I = {
    back: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A5468" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    check: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FBF8F2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    trash: '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#4A5468" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
    gift: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#191919" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M12 9v11M4 13h16M12 9c-2-4-6-4-6-1.5S10 9 12 9zM12 9c2-4 6-4 6-1.5S14 9 12 9z"/></svg>',
    shield: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A8792B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-top:3px"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/></svg>',
    info: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8A5F17" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-top:3px"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/></svg>'
  };

  /* 공통 시작 */
  document.addEventListener("DOMContentLoaded", function () {
    $$("[data-back]").forEach(function (b) { b.innerHTML = I.back; b.setAttribute("aria-label", "뒤로"); b.addEventListener("click", function (e) { if (history.length > 1) { e.preventDefault(); history.back(); } }); });
    reveal();
    /* 동의 체크 칸 — 켜면 흰 체크 표시가 보이게 */
    $$(".box").forEach(function (b) { if (!b.innerHTML.trim()) b.innerHTML = I.check; });
    /* 아이폰 사파리 뒤로가기 캐시(bfcache)로 돌아왔을 때 상태 다시 읽기 */
    window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });
  });

  /* ★ [2026-12-02] 정기 소식 신청 시트 — ① 번호(저장된 번호면 생략, 아니면 인증번호) ② 성함(비워 두고 실명 안내) ③ 동의 한 줄 */
  /* ★ [2026-12-02] mypb.kr 공지 한 줄 — 관리자 「마이PB › 약관·공지」에서 켠 것만, 화면 맨 위에 */
  if (!DEMO) document.addEventListener("DOMContentLoaded", function () {
    fetch("/api/notice", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (n) {
      var pg = document.querySelector(".page"); if (!n || !n.text || !pg) return;
      var d = document.createElement("div"); d.setAttribute("role", "status");
      d.style.cssText = "margin:8px 0 4px;padding:10px 14px;border-radius:12px;font-size:13.5px;line-height:1.55;word-break:keep-all;overflow-wrap:anywhere;" + (n.level === "warn" ? "background:#FDECEC;color:#9B1C1C;border:1px solid #F5C2C2" : "background:#FBF2DF;color:#7A5214;border:1px solid #E4CC97");
      d.textContent = "📢 " + n.text;
      var tb = pg.querySelector(".topbar"); if (tb && tb.parentNode === pg) pg.insertBefore(d, tb.nextSibling); else pg.insertBefore(d, pg.firstChild);
    }).catch(function () {});
  });
  /* ★ [2026-12-02] 카카오톡 안 브라우저 → 휴대폰 기본 브라우저(로그인 계정이 섞이지 않게) · Claude 열기 주소 */
  var IN_KAKAO = /KAKAOTALK/i.test(navigator.userAgent || "");
  function ext(url) { return IN_KAKAO ? "kakaotalk://web/openExternal?url=" + encodeURIComponent(url) : url; }
  var CLAUDE_START = "https://claude.ai/new?q=" + encodeURIComponent("마이PB 시작 — ↑ 보내기를 누르시고 귀하께 맞는 소식을 받아 보세요");   /* ★ [2026-12-02] 받자마자 보내고 싶게 — 「마이PB 시작」으로 시작해야 Claude가 바로 알아본다 */
  /* 홈 화면 추가 — 크롬은 한 번에 설치 창, 그 밖은 안내 */
  var installEv = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEv = e; document.dispatchEvent(new Event("mypb-installable")); });
  function canInstall() { return !!installEv; }
  function install() { if (!installEv) return Promise.resolve(false); var e = installEv; installEv = null; e.prompt(); return e.userChoice.then(function (r) { return r && r.outcome === "accepted"; }).catch(function () { return false; }); }
  var STANDALONE = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  /* ★ [2026-12-02] 직접 입력(하는 일·관심) — 글자만 15자, 숫자·기호는 빼요(서버도 같은 규칙) */
  function ownWord(v) { return String(v || "").replace(/[^가-힣a-zA-Z ·()]/g, "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim().slice(0, 15).trim(); }
  function askOwn(title, cur, onOk) {
    sheet('<h2 class="h2" style="font-size:20px">' + esc(title) + '</h2><input class="input mt16" id="ownIn" type="text" maxlength="15" placeholder="예: 프리랜서" value="' + esc(cur || "") + '"><p class="tiny mt8" style="margin-bottom:0">글자만 15자까지 넣을 수 있어요. 숫자는 저장되지 않아요.</p><button class="btn btn-gold mt16" id="ownOk" type="button">확인</button><button class="btn btn-line mt8" data-close type="button">닫기</button>', function (sh, close) {
      var inp = sh.querySelector("#ownIn");
      function ok() { var v = ownWord(inp.value); if (!v) { toast("글자로 넣어 주세요"); return; } close(); onOk(v); }
      sh.querySelector("#ownOk").addEventListener("click", ok);
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") ok(); });
    });
  }
  function subSheet(onDone) {
    return api.subInfo().then(function (inf) {
      var useAlim = !!inf.alimMask, verified = false, timer = null;
      var det = '<details class="mt8"><summary class="tiny" style="cursor:pointer;min-height:36px;display:flex;align-items:center">받는 내용·동의 자세히</summary><div class="tiny stack g6 mt8">' +
        (inf.lines || []).map(function (x) { return "<div><b>" + esc(x[0]) + "</b> · " + esc(x[1]) + "</div>"; }).join("") +
        "<div><b>제공 내용</b> · " + esc((inf.contents || []).join(" / ")) + "</div></div></details>";
      sheet('<h2 class="h2" style="font-size:20px">' + esc(inf.pbName || "담당 PB") + ' PB의 정기 소식 받기</h2>' +
        '<p class="small mt8" style="margin-bottom:0">매일 아침 리포트·시장 흐름·세금과 제도 소식·아침독서를 카카오톡으로 보내 드려요.</p>' +
        '<div class="stack g10 mt16" id="sbPhone"></div>' +
        '<div class="stack g6 mt16"><label class="small" for="sbName">성함</label><input class="input" id="sbName" maxlength="20" autocomplete="name" placeholder="실명으로 적어 주세요"><span class="tiny" id="sbNameHint">카카오톡에 「○○○님」으로 표시돼요</span></div>' +
        '<label class="check small mt16"><input type="checkbox" id="sbAgree"><span class="box" aria-hidden="true">' + I.check + '</span><span>[필수] 위 내용으로 정기 소식 카카오톡 수신에 동의해요</span></label>' + det +
        '<button class="btn btn-gold mt16" id="sbGo" type="button" disabled>신청하기</button><button class="btn btn-line mt8" data-close type="button">닫기</button>' +
        '<p class="tiny center" style="margin:10px 0 0">번호는 이 화면에서만 받고, AI 대화에는 전달되지 않아요.</p>', function (sh, close) {
        var q = function (s) { return sh.querySelector(s); };
        function drawPhone() {
          var box = q("#sbPhone");
          if (useAlim) { verified = true; box.innerHTML = '<div class="mini"><span class="small">받는 번호 <b class="ivory">' + esc(inf.alimMask) + '</b></span><button type="button" class="link" id="sbOther" style="min-height:40px">다른 번호</button></div>';
            q("#sbOther").addEventListener("click", function () { useAlim = false; verified = false; drawPhone(); sync(); }); return; }
          box.innerHTML = '<label class="small" for="sbTel">휴대폰 번호</label><div class="row g8"><input class="input" id="sbTel" type="tel" inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13" style="flex:1;min-width:0"><button class="btn btn-line" id="sbSend" type="button" style="width:auto;flex:none;padding:0 14px;min-height:52px">인증번호</button></div>' +
            '<div class="row g8" id="sbOtpRow" hidden><input class="input" id="sbOtp" inputmode="numeric" autocomplete="one-time-code" placeholder="인증번호 6자리" maxlength="6" style="flex:1;min-width:0"><span class="tiny" id="sbLeft" style="flex:none;min-width:40px;text-align:right"></span></div>';
          var tel = q("#sbTel");
          tel.addEventListener("input", function () { var n = tel.value.replace(/\D/g, "").slice(0, 11); tel.value = n.length < 4 ? n : n.replace(/^(\d{3})(\d{3,4})(\d{0,4}).*$/, function (_, a, b, c) { return c ? a + "-" + b + "-" + c : a + "-" + b; }); verified = false; sync(); });
          q("#sbSend").addEventListener("click", function () {
            var n = tel.value.replace(/\D/g, ""); if (!/^01[016789]\d{7,8}$/.test(n)) { toast("휴대폰 번호를 확인해 주세요"); return; }
            var bt = q("#sbSend"); bt.disabled = true;
            api.subCode(n).then(function () {
              toast("인증번호를 보냈어요"); q("#sbOtpRow").hidden = false; q("#sbOtp").focus();
              var left = 300; clearInterval(timer); timer = setInterval(function () { left--; var l = q("#sbLeft"); if (l) l.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"); if (left <= 0) clearInterval(timer); }, 1000);
              setTimeout(function () { bt.disabled = false; bt.textContent = "다시 받기"; }, 60000);
            }, function () { bt.disabled = false; });
          });
          q("#sbOtp") && q("#sbOtp").addEventListener("input", function (e) { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6); sync(); });
        }
        function sync() {
          var nm = (q("#sbName").value || "").trim(), ok = nm.length >= 2 && q("#sbAgree").checked;
          if (!useAlim) { var t = q("#sbTel"), o = q("#sbOtp"); ok = ok && t && /^01[016789]\d{7,8}$/.test(t.value.replace(/\D/g, "")) && o && o.value.length === 6; }
          q("#sbNameHint").textContent = nm ? "카카오톡에 「" + nm + "님」으로 표시돼요" : "카카오톡에 「○○○님」으로 표시돼요";
          q("#sbGo").disabled = !ok;
        }
        q("#sbName").addEventListener("input", sync); q("#sbAgree").addEventListener("change", sync);
        drawPhone();
        q("#sbGo").addEventListener("click", function () {
          var bt = q("#sbGo"); bt.disabled = true; bt.textContent = "신청 중…";
          var d = { name: q("#sbName").value.trim(), agree: true, useAlim: useAlim };
          if (!useAlim) { d.phone = q("#sbTel").value.replace(/\D/g, ""); d.otp = q("#sbOtp").value; }
          api.subJoin(d).then(function (j) { clearInterval(timer); close(); toast("신청했어요. 담당 PB가 소식을 보내 드려요"); if (onDone) onDone(j); },
            function () { bt.disabled = false; bt.textContent = "신청하기"; });
        });
      });
    });
  }

  window.MyPB = { state: function () { return state; }, set: set, api: api, ready: ready, code: code, demo: DEMO, $: $, $$: $$, esc: esc, query: query, toast: toast, copy: copy, sheet: sheet,
    wheel: wheel, calendar: calendar, range: range, aside: aside, I: I, subSheet: subSheet, askOwn: askOwn, ownWord: ownWord, inKakao: IN_KAKAO, ext: ext, claudeStart: CLAUDE_START, canInstall: canInstall, install: install, standalone: STANDALONE, nextSangryeong: nextSangryeong, fmtMD: fmtMD, dday: dday, dim: dim };
})();
