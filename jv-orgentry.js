/* ═══════════════════════════════════════════════════════════════
   단체 전용 입구 (jarvia.co.kr/{단체코드}) — jv-orgentry.js  [2026-12-14 신설 · A단계 2번]
   · index.html 의 <head> 에서 한 줄로 부름. 주소가 단체 입구일 때 아래 일을 하고,
     일반 주소에서는 「회원 정보에 단체 표시가 있는 사람」만 서버로 확인해 단체 구성원이면 전용 입구로 보냄(그 밖의 회원은 아무 일도 없음)
   · 로그인 화면: 회사 로고·서비스명만 보이게(자비아 소개·상단 머리 숨김)
   · 회원가입: 소속사 고정 + 「이름+사번」 확인 → 소속·직급·직함 자동 채움(틀리면 목록에서 고침) + 「단체에 이용 현황 제공 동의」(필수)
     → index.html doRegister 의 두 곳에서 window.jvOrgReg.pre() / .join(uid) 를 부름(가입 순서·결제 흐름은 자비아와 같음)
   · 이 입구로 로그인한 계정이 그 단체 구성원이 아니면 로그아웃하고 안내
   · 가입 연결이 네트워크 등으로 실패하면 가입은 그대로 두고, 다음에 이 입구로 로그인할 때 한 번 더 연결을 시도함
   · 로그인한 구성원: 상단 머리를 회사 로고·서비스명으로(휴대폰은 로고만), 동의 기록이 없으면 처음 1회 동의 팝업(닫기 없음),
     로그아웃하면 전용 입구 로그인 화면에 머묾  [2026-12-14 A-3]
   · 서버: orgBrand(로그인 전 로고·서비스명), orgMember(check·join·entry·me·consent) — functions/org/member.js
   · 2번째 단체를 열 때: 아래 ORGS 에 단체 코드를 넣고 _redirects 에 「/코드  /index.html  200」 두 줄을 더함
   ═══════════════════════════════════════════════════════════════ */
const ORGS = ["excel"];
const FB = "https://www.gstatic.com/firebasejs/10.12.0/";
const seg = (location.pathname.split("/")[1] || "").toLowerCase();
const ORG = ORGS.includes(seg) ? seg : "";

const $ = (id) => document.getElementById(id);
const S = { brand: null, checked: null, empNo: "", nameKey: "", unitId: "", position: "", pend: null, hadUser: false, A: null };
const nameKey = (v) => String(v || "").normalize("NFC").replace(/[^가-힣A-Za-z]/g, "").toLowerCase();
const PEND = "jv_org_pend";
function toast(m, t) { try { if (typeof window.toast === "function") return window.toast(m, t || ""); } catch (_) { /* 없음 */ } alert(m); }

/* 서버 부르기 — index.html 이 이미 띄운 Firebase 앱을 같이 씀(같은 주소의 모듈이라 한 번만 읽힘) */
/* index.html 본문 모듈이 Firebase 앱을 띄울 때까지 기다림 — 이 파일이 먼저 실행되므로 바로 getApp() 을 부르면 「앱 없음」 오류가 남 */
let _appP = null;
function appReady() {
  if (!_appP) _appP = import(FB + "firebase-app.js").then((m) => new Promise((ok, no) => {
    let n = 0; const t = () => { if (m.getApps().length) return ok(m.getApp()); if (++n > 300) return no(new Error("app")); setTimeout(t, 50); }; t();   // 최대 15초
  }));
  return _appP;
}
let _fx = null;
async function call(name, data) {
  if (window.__jvOrgCallStub) return window.__jvOrgCallStub(name, data);   // 화면 시험용
  if (!_fx) {
    const [app, { getFunctions, httpsCallable }] = await Promise.all([appReady(), import(FB + "firebase-functions.js")]);
    _fx = { f: getFunctions(app, "asia-northeast3"), h: httpsCallable };
  }
  const r = await _fx.h(_fx.f, name)(data);
  return r.data;
}

function cover(on) {
  let c = $("oe-cover");
  if (!on) { if (c) c.remove(); return; }
  if (c) return;
  c = document.createElement("div"); c.id = "oe-cover"; c.className = "oe-cover";
  if (S.brand && S.brand.logoUrl) { const i = new Image(); i.src = S.brand.logoUrl; i.alt = ""; c.appendChild(i); }
  const t = document.createElement("div"); t.textContent = "소속을 확인하고 있습니다…"; c.appendChild(t);
  document.body.appendChild(c);
}

async function init() {
  // ① 회사 로고·서비스명
  try { const b = await call("orgBrand", { org: ORG }); if (b && b.success) S.brand = b; } catch (_) { /* 아래에서 안내 */ }
  const svc = (S.brand && (S.brand.svcName || S.brand.name)) || "";
  const lg = $("login-logo"), ls = $("login-sub");
  if (!S.brand) { if (ls) ls.textContent = "이용할 수 없는 주소입니다. 주소를 다시 확인해 주세요."; return; }
  document.title = svc;
  if (lg) { lg.textContent = ""; if (S.brand.logoUrl) { const i = new Image(); i.src = S.brand.logoUrl; i.alt = svc; i.className = "oe-logo"; lg.appendChild(i); } else lg.textContent = svc; }
  if (ls) ls.textContent = svc + " 구성원 전용 로그인";
  const card = lg && lg.closest(".auth-card");
  if (card && !card.querySelector(".oe-note")) { const n = document.createElement("p"); n.className = "oe-note"; n.textContent = "처음이시면 「회원가입」에서 회사 사번으로 가입해 주세요."; card.appendChild(n); }
  // ② 회원가입 화면
  buildRegister(svc);
  // ③ 로그인한 계정이 이 단체 구성원인지
  watchAuth(svc);
}

/* ═════ 회원가입 — 사번 확인 칸·단체 제공 동의 ═════ */
function buildRegister(svc) {
  const pg = $("pg-register"); if (!pg || $("oe-emp")) return;
  const hd = pg.querySelector(".auth-logo"); if (hd) hd.textContent = svc + " 회원가입";
  const co = $("rg-company"); if (co) { co.value = S.brand.name || svc; co.readOnly = true; }
  const form = pg.querySelector("form"); const firstRow = form && form.querySelector(".fr");
  if (!form || !firstRow) return;
  const box = document.createElement("div"); box.id = "oe-emp"; box.className = "oe-box";
  box.innerHTML = `<label>회사 사번 <i>*</i></label>
    <div class="oe-row"><input id="oe-empno" maxlength="20" autocomplete="off" placeholder="사번" autocapitalize="none"><button type="button" class="btn btn-sm" id="oe-chk">확인</button></div>
    <p class="oe-hint" id="oe-st">위에 이름을 먼저 넣고 사번을 확인해 주세요. 회사 명단의 이름·사번과 맞으면 소속·직급이 자동으로 채워집니다.</p>
    <div id="oe-res" hidden></div>`;
  firstRow.after(box);
  $("oe-chk").onclick = check;
  $("oe-empno").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); check(); } });
  $("oe-empno").addEventListener("input", () => { if (S.checked) reset("사번이 바뀌었습니다. 다시 확인해 주세요."); });
  const nm = $("rg-name"); if (nm) nm.addEventListener("input", () => { if (S.checked && nameKey(nm.value) !== S.nameKey) reset("이름이 바뀌었습니다. 사번을 다시 확인해 주세요."); });
  const tb = form.querySelector(".terms-box");
  if (tb) {
    const l = document.createElement("label"); l.className = "ck";
    l.innerHTML = `<input type="checkbox" id="oe-agree"> <a id="oe-agree-v" href="javascript:void 0">단체(<span id="oe-agree-org"></span>)에 이용 현황 제공</a>에 동의합니다. <i>*</i>`;
    tb.appendChild(l); $("oe-agree-org").textContent = S.brand.name || svc;
    const t = document.createElement("div"); t.id = "oe-agree-t"; t.className = "oe-ctext"; t.hidden = true; tb.appendChild(t);
    $("oe-agree-v").onclick = (e) => { e.preventDefault(); if (!S.checked) return toast("사번을 확인하면 동의 내용을 볼 수 있습니다.", "warning"); t.hidden = !t.hidden; };
  }
  window.jvOrgReg = { pre, join };
}

function reset(msg) {
  S.checked = null; S.unitId = ""; S.position = "";
  const r = $("oe-res"); if (r) { r.hidden = true; r.innerHTML = ""; }
  const t = $("rg-title"); if (t) { t.readOnly = false; }
  const a = $("oe-agree"); if (a) a.checked = false;
  const ct = $("oe-agree-t"); if (ct) { ct.hidden = true; ct.textContent = ""; }
  hint(msg || "", msg ? "err" : "");
}
function hint(m, cls) { const h = $("oe-st"); if (!h) return; h.textContent = m; h.className = "oe-hint" + (cls ? " " + cls : ""); }

async function check() {
  const name = ($("rg-name") || {}).value || ""; const empNo = ($("oe-empno").value || "").trim();
  if (!nameKey(name)) { hint("이름을 먼저 넣어 주세요.", "err"); try { $("rg-name").focus(); } catch (_) { /* 무시 */ } return; }
  if (!empNo) { hint("사번을 넣어 주세요.", "err"); return; }
  const b = $("oe-chk"); b.disabled = true; hint("확인 중…");
  let r; try { r = await call("orgMember", { action: "check", orgId: ORG, empNo, name }); } catch (e) { r = { success: false, error: "연결이 원활하지 않습니다. 잠시 후 다시 시도해 주세요." }; }
  b.disabled = false;
  if (!r || !r.success) { reset(); hint((r && r.error) || "확인하지 못했습니다.", "err"); return; }
  S.checked = r; S.empNo = empNo; S.nameKey = nameKey(name); S.unitId = r.unitId; S.position = r.position;
  hint("회사 명단과 확인되었습니다.", "ok");
  const ct = $("oe-agree-t"); if (ct) ct.textContent = r.consent.text;
  paintRes();
}

function unitPath(id) { const U = {}; S.checked.units.forEach((u) => { U[u.id] = u; }); const out = []; let c = U[id]; let g = 0; while (c && g++ < 10) { out.unshift(c); c = U[c.parentId]; } return out; }

function paintRes() {
  const r = S.checked; const box = $("oe-res"); box.hidden = false;
  const path = unitPath(S.unitId).map((u) => u.name).join(" › ") || "(소속 없음)";
  const fixed = S.unitId !== r.unitId || S.position !== r.position;
  box.innerHTML = `<div class="oe-card"><div>소속 <b id="oe-p"></b></div><div>직급 <b id="oe-rk"></b> · 직함 <b id="oe-ps"></b></div>
    ${fixed ? `<div class="oe-fixmark">명단과 다르게 고쳤습니다 — 회사가 확인하면 명단도 함께 고쳐집니다. 리더 직함은 회사 승인 후 리더 화면이 열립니다.</div>` : ""}
    <button type="button" class="btn btn-sm oe-fixbtn" id="oe-fixb">${fixed ? "다시 고치기" : "틀렸으면 고치기"}</button><div id="oe-fx"></div></div>`;
  $("oe-p").textContent = path; $("oe-rk").textContent = r.rank || "-"; $("oe-ps").textContent = S.position || "-";
  const t = $("rg-title"); if (t) { t.value = S.position || r.rank || ""; t.readOnly = true; }
  $("oe-fixb").onclick = openFix;
}

/* 소속(본부 → 사업단 → 지점 차례로 좁혀짐)·직함을 목록에서만 고름 — 직접 입력 없음 */
function openFix() {
  const r = S.checked; const fx = $("oe-fx"); if (fx.childElementCount) { fx.innerHTML = ""; return; }
  const levels = r.levels; const chosen = unitPath(S.unitId).map((u) => u.id);
  const wrap = document.createElement("div"); wrap.className = "oe-fix"; fx.appendChild(wrap);
  const sels = [];
  levels.forEach((lvName, k) => {
    const lab = document.createElement("label"); const cap = document.createElement("span"); cap.textContent = lvName; lab.appendChild(cap);
    const s = document.createElement("select"); lab.appendChild(s); wrap.appendChild(lab); sels.push(s);
    s.onchange = () => { for (let j = k + 1; j < sels.length; j++) fill(j, j === k + 1 ? s.value : ""); apply(); };
  });
  const tl = document.createElement("label"); const tc = document.createElement("span"); tc.textContent = "직함"; tl.appendChild(tc);
  const ts = document.createElement("select"); tl.appendChild(ts); wrap.appendChild(tl);
  const titles = r.titles.map((t) => t.name); if (r.position && !titles.includes(r.position)) titles.unshift(r.position);
  titles.forEach((n) => { const o = document.createElement("option"); o.value = n; o.textContent = n; ts.appendChild(o); });
  ts.value = S.position || titles[0] || ""; ts.onchange = apply;
  function fill(k, parentId) {
    const s = sels[k]; s.innerHTML = "";
    const list = r.units.filter((u) => u.level === k + 1 && (k === 0 || u.parentId === parentId));
    const o0 = document.createElement("option"); o0.value = ""; o0.textContent = list.length ? "선택" : "(없음)"; s.appendChild(o0);
    list.forEach((u) => { const o = document.createElement("option"); o.value = u.id; o.textContent = u.name; s.appendChild(o); });
    s.disabled = !list.length;
  }
  fill(0, ""); sels[0].value = chosen[0] || "";
  for (let k = 1; k < sels.length; k++) { fill(k, sels[k - 1].value); sels[k].value = chosen[k] || ""; }
  function apply() {
    let deepest = ""; sels.forEach((s) => { if (s.value) deepest = s.value; });
    S.unitId = deepest || r.unitId; S.position = ts.value;
    paintRes(); $("oe-fx").replaceWith(fx);   // 고르던 목록은 그대로 둔 채 위 요약만 새로 그림
  }
}

/* doRegister 가 계정을 만들기 전에 부름 — false 면 가입을 멈춤 */
async function pre() {
  if (!S.checked) { hint("회사 사번을 확인해 주세요.", "err"); try { $("oe-emp").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) { /* 무시 */ } toast("회사 사번을 확인해 주세요.", "error"); return false; }
  if (nameKey(($("rg-name") || {}).value) !== S.nameKey) { reset("이름이 바뀌었습니다. 사번을 다시 확인해 주세요."); toast("이름이 바뀌었습니다. 사번을 다시 확인해 주세요.", "error"); return false; }
  if (!($("oe-agree") || {}).checked) { toast("「단체에 이용 현황 제공」에 동의해 주세요.", "error"); return false; }
  try { localStorage.removeItem("jarvia_ref"); localStorage.removeItem("jarvia_subdomain"); } catch (_) { /* 무시 */ }   // 예전 단체(추천·서브도메인) 연결이 끼어들지 않게
  S.pend = { orgId: ORG, empNo: S.empNo, unitId: S.unitId, position: S.position, agree: true };   // 가입이 끝까지 가지 않을 수도 있으므로 아직 기기에 남기지 않음
  return true;
}

/* doRegister 가 회원 정보를 저장한 직후 부름 — 실패해도 예외를 던지지 않음(가입은 그대로) */
async function join(uid) {
  const p = S.pend; S.pend = null;
  if (!p) return false;
  let r; try { r = await call("orgMember", Object.assign({ action: "join" }, p)); } catch (e) { r = { success: false, error: "" }; }
  if (r && r.success) { try { localStorage.removeItem(PEND); } catch (_) { /* 무시 */ } return true; }
  try { localStorage.setItem(PEND, JSON.stringify(Object.assign({}, p, { uid }))); } catch (_) { /* 무시 */ }   // 이 계정으로 다음에 이 입구에서 로그인하면 한 번 더 연결
  toast(((r && r.error) ? r.error + " " : "") + "가입은 완료되었습니다. 이 화면에서 다시 로그인하면 회사 연결을 한 번 더 진행합니다.", "warning");
  return false;
}

/* ═════ 이 입구로 로그인한 계정 확인 ═════ */
async function watchAuth(svc) {
  let A;
  if (window.__jvOrgAuthStub) A = window.__jvOrgAuthStub;   // 화면 시험용
  else {
    let app, au; try { [app, au] = await Promise.all([appReady(), import(FB + "firebase-auth.js")]); } catch (_) { return; }
    const auth = au.getAuth(app);
    A = { on: (fn) => au.onAuthStateChanged(auth, fn), out: () => au.signOut(auth) };
  }
  S.A = A;
  A.on(async (u) => {
    if (!u) {   // 로그아웃 — 일반 첫 화면이 아니라 이 입구의 로그인 화면에 머묾
      cover(false); const cs = $("oe-cs"); if (cs) cs.remove(); const nt = $("oe-nt"); if (nt) nt.remove();
      if (S.hadUser) { S.hadUser = false; setTimeout(() => { try { if (typeof window.nav === "function") window.nav("login"); } catch (_) { /* 무시 */ } }, 60); }
      return;
    }
    if (u.email && /@javia-(admin|org)\.internal$/.test(u.email)) return;   // 본사·단체 관리자 계정은 그대로(관리자 화면으로 감)
    if (window.__signupCardFlow) return;   // 가입 진행 중(카드 등록 흐름) — 연결은 doRegister 가 직접 함
    cover(true);
    let r = null; try { r = await call("orgMember", { action: "entry", orgId: ORG }); } catch (_) { r = null; }
    if (r && r.success && r.allowed) { cover(false); S.hadUser = true; afterEntry(); return; }
    if (r && r.success && !r.member) {   // 가입 때 회사 연결이 끝나지 않았던 계정 — 한 번 더
      let p = null; try { p = JSON.parse(localStorage.getItem(PEND) || "null"); } catch (_) { p = null; }
      if (p && p.orgId === ORG && p.uid === u.uid) {   // 그 계정으로 가입하다 연결만 못 한 경우에만
        let j = null; try { j = await call("orgMember", Object.assign({ action: "join" }, p)); } catch (_) { j = null; }
        if (j && j.success) { try { localStorage.removeItem(PEND); } catch (_) { /* 무시 */ } try { await call("orgMember", { action: "entry", orgId: ORG }); } catch (_) { /* 무시 */ } cover(false); S.hadUser = true; afterEntry(); toast("회사 연결을 마쳤습니다.", "success"); return; }
      }
    }
    if (!r) { cover(false); return; }   // 연결 오류로 확인을 못 하면 로그아웃시키지 않음(정상 구성원이 잠깐의 오류로 쫓겨나지 않게)
    try { await A.out(); } catch (_) { /* 무시 */ }
    cover(false);
    toast(r.left ? "회사 소속이 해제된 계정입니다. 개인 회원 화면(첫 화면)에서 로그인해 주세요. 계정과 고객 정보는 그대로입니다." : r.member ? "다른 회사 구성원 계정입니다. 소속 회사의 전용 화면에서 로그인해 주세요." : svc + " 구성원 계정이 아닙니다. 회사 사번으로 가입한 계정으로 로그인해 주세요.", "error");
    try { if (typeof window.nav === "function") window.nav("login"); } catch (_) { /* 무시 */ }
  });
}

/* ═════ 로그인한 구성원 — 상단 회사 표시·처음 1회 동의 (A-3) ═════ */
function paintHeader() {
  const b = S.brand; if (!b) return;
  const svc = b.svcName || b.name || "";
  const img = $("hdr-logo-img"), t = $("hdr-logo-text"), sub = $("hdr-logo-sub"), dv = $("hdr-logo-div");
  if (sub) sub.style.display = "none";
  if (dv) dv.style.display = "none";
  if (t) { t.textContent = svc; t.style.display = ""; t.classList.add("oe-hdr-t"); }
  if (img && b.logoUrl) {
    if (img.getAttribute("src") !== b.logoUrl) img.src = b.logoUrl;
    img.alt = svc; img.style.display = "inline-block"; img.style.opacity = "1"; img.classList.add("oe-hdr-img");
    document.documentElement.classList.add("oe-haslogo");
  }
}
async function afterEntry() {
  paintHeader(); setTimeout(paintHeader, 1500); setTimeout(paintHeader, 4000);   // 자비아 본문이 상단을 늦게 다시 그리는 경우까지
  let me = null; try { me = await call("orgMember", { action: "me" }); } catch (_) { me = null; }
  if (me && me.success && me.member && me.needConsent && me.consent) consentModal(me);
  else if (me && me.success && me.member && Array.isArray(me.notices) && me.notices.length) noticeModal(me);
}
/* 회사가 남긴 화면 안내(소속 정정 반려 등 — 2026-12-14 C-16) — 확인을 누르면 다시 안 뜸 */
function noticeModal(me) {
  if ($("oe-cs") || $("oe-nt")) return;
  const svc = me.svcName || me.orgName || "";
  const w = document.createElement("div"); w.id = "oe-nt"; w.className = "oe-cs"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.innerHTML = `<div class="oe-cs-box"><div class="oe-cs-hd" id="oe-nt-hd"></div><h3 id="oe-nt-t"></h3><div class="oe-cs-txt" id="oe-nt-x"></div>
    <button type="button" class="btn btn-full" id="oe-nt-ok">확인</button></div>`;
  document.body.appendChild(w);
  if (me.logoUrl) { const i = new Image(); i.src = me.logoUrl; i.alt = svc; $("oe-nt-hd").appendChild(i); } else $("oe-nt-hd").textContent = svc;
  $("oe-nt-t").textContent = (me.orgName || "회사") + " 안내";
  $("oe-nt-x").textContent = me.notices.map((x) => x.text).join("\n\n");
  $("oe-nt-ok").onclick = async () => { w.remove(); try { await call("orgMember", { action: "seen", ids: me.notices.map((x) => x.id) }); } catch (_) { /* 다음 로그인 때 다시 보임 */ } };
}
function consentModal(me) {
  if ($("oe-cs")) return;
  const svc = me.svcName || me.orgName || "";
  const w = document.createElement("div"); w.id = "oe-cs"; w.className = "oe-cs"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.innerHTML = `<div class="oe-cs-box"><div class="oe-cs-hd" id="oe-cs-hd"></div><h3 id="oe-cs-t"></h3>
    <p class="oe-cs-lead" id="oe-cs-l"></p><div class="oe-cs-txt" id="oe-cs-x"></div>
    <label class="oe-cs-ck"><input type="checkbox" id="oe-cs-ck"> 위 내용을 확인했고 동의합니다</label>
    <button type="button" class="btn btn-full" id="oe-cs-ok" disabled>동의하고 시작</button>
    <button type="button" class="oe-cs-out" id="oe-cs-out">동의하지 않고 로그아웃</button></div>`;
  document.body.appendChild(w);
  if (me.logoUrl) { const i = new Image(); i.src = me.logoUrl; i.alt = svc; $("oe-cs-hd").appendChild(i); } else $("oe-cs-hd").textContent = svc;
  $("oe-cs-t").textContent = svc + " 이용 안내";
  $("oe-cs-l").textContent = (me.orgName || "회사") + "는 소속 구성원의 서비스 활용을 돕기 위해 " + svc + "를 운영합니다. 계속 이용하려면 아래 내용을 확인하고 동의해 주세요. 한 번 동의하면 다시 묻지 않습니다.";
  $("oe-cs-x").textContent = me.consent.text;
  $("oe-cs-ck").onchange = (e) => { $("oe-cs-ok").disabled = !e.target.checked; };
  $("oe-cs-ok").onclick = async () => {
    const b = $("oe-cs-ok"); b.disabled = true; b.textContent = "기록 중…";
    let r = null; try { r = await call("orgMember", { action: "consent", ver: me.consent.ver }); } catch (_) { r = null; }
    if (r && r.success) { w.remove(); toast("동의를 기록했습니다.", "success"); return; }
    b.disabled = false; b.textContent = "동의하고 시작";
    toast((r && r.error) || "기록하지 못했습니다. 잠시 후 다시 시도해 주세요.", "error");
    if (r && r.stale) setTimeout(() => location.reload(), 1500);
  };
  $("oe-cs-out").onclick = async () => { try { if (S.A) await S.A.out(); } catch (_) { /* 무시 */ } w.remove(); };
}

/* ═════ 일반 입구(jarvia.co.kr) — 단체 구성원이 들어오면 전용 입구로 (A-3) ═════ */
async function generalWatch() {
  let A;
  if (window.__jvOrgAuthStub) A = window.__jvOrgAuthStub;   // 화면 시험용
  else {
    let app, au; try { [app, au] = await Promise.all([appReady(), import(FB + "firebase-auth.js")]); } catch (_) { return; }
    const auth = au.getAuth(app);
    A = { on: (fn) => au.onAuthStateChanged(auth, fn), out: () => au.signOut(auth) };
  }
  A.on(async (u) => {
    if (!u || (u.email && /@javia-(admin|org)\.internal$/.test(u.email))) return;
    // 자비아 본문이 회원 정보(window.meData)를 읽을 때까지 기다림 — 단체 표시가 없는 회원은 서버를 부르지 않음
    let md = null; for (let i = 0; i < 60 && !md; i++) { const d = window.meData; if (window.me && window.me.uid === u.uid && d) md = d; else await new Promise((ok) => setTimeout(ok, 250)); }
    if (!md || !md.orgId) return;
    let r = null; try { r = await call("orgMember", { action: "entry" }); } catch (_) { r = null; }
    if (!r || !r.success || !r.member) return;
    let svc = ""; try { const b = await call("orgBrand", { org: r.orgId }); if (b && b.success) svc = b.svcName || b.name || ""; } catch (_) { /* 무시 */ }
    try { await A.out(); } catch (_) { /* 무시 */ }
    const go = ORGS.includes(r.orgId) ? "/" + r.orgId : "";
    toast((svc || "회사") + " 구성원은 전용 화면에서 로그인해 주세요." + (go ? " 잠시 후 이동합니다." : ""), "warning");
    if (go) setTimeout(() => { location.href = go; }, 1800);
  });
}

/* ═════ 시작 — 위의 도우미가 모두 정의된 뒤에 실행 ═════ */
if (ORG) {
  window.__jvOrgEntry = { orgId: ORG };   // index.html 의 예전 단체(서브도메인) 감지가 이 입구를 건드리지 않게 하는 표시
  document.documentElement.classList.add("jv-oe");
  const q = new URLSearchParams(location.search);
  if (!q.get("page")) { q.set("page", "login"); history.replaceState({}, "", location.pathname + "?" + q.toString()); }   // 비로그인일 때 첫 화면 = 로그인
  const st = document.createElement("style");
  st.textContent = `
html.jv-oe #app-header.hdr-guest,html.jv-oe #site-footer,html.jv-oe #rg-ref-ban,html.jv-oe #rg-title-sel{display:none!important}
.oe-cover{position:fixed;inset:0;z-index:2147483000;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-size:14px;color:#5E6B80}
.oe-cover img{max-width:220px;max-height:64px}
.oe-logo{display:block;max-width:240px;max-height:64px;margin:0 auto}
.oe-box{background:#F5F8FC;border:1px solid #D7E3F2;border-radius:10px;padding:12px 14px;margin:4px 0 14px}
.oe-box>label{display:block;font-weight:600;margin-bottom:6px}.oe-box>label i{color:var(--danger,#C0392B);font-style:normal}
.oe-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.oe-row input{flex:1 1 140px;min-width:0;padding:10px 14px;border:1px solid var(--border,#D5DBE5);border-radius:8px;font-size:16px;font-family:inherit;background:#fff}
.oe-fix select{padding:8px 10px;border:1px solid var(--border,#D5DBE5);border-radius:8px;font-size:14px;font-family:inherit;background:#fff}
.oe-hint{margin:6px 0 0;font-size:12px;color:#6B7280;line-height:1.6;word-break:keep-all}.oe-hint.err{color:#B42318}.oe-hint.ok{color:#067647}
.oe-card{margin-top:10px;background:#fff;border:1px solid #D7E3F2;border-radius:8px;padding:10px 12px;font-size:13.5px;line-height:1.7;word-break:keep-all}
.oe-card b{color:#0F2440}.oe-card .oe-fixmark{color:#B54708;font-size:12px}
.oe-card .oe-fixbtn{margin-top:6px}
.oe-fix{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-top:8px}.oe-fix select{width:100%;min-width:0}
.oe-fix label{font-size:12px;color:#5E6B80;display:flex;flex-direction:column;gap:4px;min-width:0}
.oe-ctext{white-space:pre-wrap;font-size:12px;line-height:1.7;color:#374151;background:#F9FAFB;border:1px solid #E5E7EB;border-radius:8px;padding:10px 12px;margin:-4px 0 10px 26px;word-break:keep-all}
@media(max-width:480px){.oe-ctext{margin-left:0}}
.oe-note{margin-top:10px;font-size:12px;color:#6B7280;text-align:center;line-height:1.6;word-break:keep-all}
html.jv-oe #hdr-logo-img.oe-hdr-img{height:38px!important;max-width:150px;order:-1;margin-right:8px}
html.jv-oe .oe-hdr-t{font-size:17px;font-weight:800;letter-spacing:-.2px;white-space:nowrap}
@media(max-width:640px){html.jv-oe.oe-haslogo #hdr-logo-text{display:none!important}html.jv-oe #hdr-logo-img.oe-hdr-img{height:32px!important;max-width:120px;margin-right:0}}
.oe-cs{position:fixed;inset:0;z-index:2147483100;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.oe-cs-box{background:#fff;border-radius:16px;max-width:520px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:24px 22px;box-shadow:0 24px 60px rgba(0,0,0,.25)}
.oe-cs-hd{text-align:center;font-weight:800;font-size:18px;color:#0F2440;margin-bottom:8px}.oe-cs-hd img{max-width:200px;max-height:56px}
.oe-cs-box h3{text-align:center;font-size:19px;margin:6px 0 10px;color:#0F2440;word-break:keep-all}
.oe-cs-lead{font-size:14px;line-height:1.7;color:#374151;margin:0 0 12px;word-break:keep-all}
.oe-cs-txt{white-space:pre-wrap;font-size:13px;line-height:1.75;color:#374151;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;margin-bottom:14px;word-break:keep-all}
.oe-cs-ck{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600;margin-bottom:12px;cursor:pointer}
.oe-cs-out{display:block;margin:10px auto 0;background:none;border:0;color:#6B7280;font-size:13px;text-decoration:underline;cursor:pointer;font-family:inherit}`;
  document.head.appendChild(st);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
} else {
  generalWatch();   // 일반 주소 — 단체 표시가 있는 회원만 확인
}
