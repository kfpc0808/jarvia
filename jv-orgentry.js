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
   · 로그인한 구성원: 상단 「우리 회사」(공지·질문·메시지·내 소속·소속 해제 신청) + 접속 팝업(안 읽은 공지·새 메시지) — 2026-12-14 묶음1 D-19
   · 2번째 단체를 열 때: 아래 ORGS 에 단체 코드를 넣고 _redirects 에 「/코드  /index.html  200」 두 줄을 더함
   ═══════════════════════════════════════════════════════════════ */
const ORGS = ["excel", "jvtest"];   /* ★ [2026-12-24] jvtest = 자비아 시험단체(회사 드라이브 시험용) */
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

/* ★ [2026-12-26] 로그인 확인이 끝날 때까지 빈 화면으로 보이던 것 — 첫 화면이 나올 때까지 가운데 안내 한 줄(누르는 데 방해되지 않음) */
function bootNote() {
  const shown = () => [...document.querySelectorAll("section.page")].some((x) => !x.classList.contains("hidden"));
  const t0 = Date.now(); let el = null;
  const off = () => { if (el) { el.remove(); el = null; } };
  (function tick() {
    const ms = Date.now() - t0;
    if (shown() || $("oe-cover") || ms > 20000) return off();
    if (!el && ms > 300) { el = document.createElement("div"); el.className = "oe-boot"; el.setAttribute("role", "status"); el.innerHTML = "<i></i><span>화면을 여는 중입니다…</span>"; document.body.appendChild(el); }
    setTimeout(tick, 100);
  })();
}

/* 회사 관리 계정(exceladmin 등)으로 이 입구에서 로그인하면 → 전체관리자 화면으로 (2026-12-15)
   · index.html 의 doLogin 을 이 입구에서만 감쌈: 먼저 단체 관리 계정으로 확인하고, 아니면 원래 회원 로그인 그대로
   · 리더 화면(leaders.html)과 같은 「leaders」 앱·같은 저장 방식으로 로그인해 두므로 비밀번호를 다시 넣지 않음
   · 관리 계정으로는 자비아 회원 화면이 열리지 않음(약관 제29조의5 ⑫) — 둘러보기는 관리 화면의 「자비아 둘러보기」 */
const ADM_ID = /^[a-z][a-z0-9_]{3,19}$/i;
/* 자비아 회원·본사 관리자 아이디면 원래 로그인으로 — 회원 로그인마다 관리 계정 로그인 시도를 하지 않게(index.html 로그인과 같은 조회) */
async function isMemberId(lid) {
  try {
    const app = await appReady(); const F = await import(FB + "firebase-firestore.js"); const db = F.getFirestore(app, "javia-db");
    const q = (c, f, v) => F.getDocs(F.query(F.collection(db, c), F.where(f, "==", v), F.limit(1)));
    if (!(await q("admins", "loginId", lid)).empty) return true;
    if (!(await q("users", "loginIdLower", lid.toLowerCase())).empty) return true;
    return !(await q("users", "loginId", lid)).empty;
  } catch (_) { return true; }   // 확인이 안 되면 원래 로그인 그대로
}
async function admTry(lid, pw) {
  try {
    const app = await appReady();
    const [M, A] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js")]);
    const la = M.getApps().find((a) => a.name === "leaders") || M.initializeApp(app.options, "leaders");
    const au = A.getAuth(la); await A.setPersistence(au, A.browserLocalPersistence).catch(() => {});
    await A.signInWithEmailAndPassword(au, lid.toLowerCase() + "@javia-org.internal", pw);
    return true;
  } catch (_) { return false; }
}
function admWrap() {
  let n = 0;
  const t = () => {
    const orig = window.doLogin;
    if (typeof orig !== "function") { if (++n < 300) setTimeout(t, 50); return; }
    if (orig.__oeAdm) return;
    const w = async function (e) {
      if (e && e.preventDefault) e.preventDefault();
      const lid = (($("li-id") || {}).value || "").trim(), pw = ($("li-pw") || {}).value || "";
      if (lid && pw && ADM_ID.test(lid) && !(await isMemberId(lid)) && await admTry(lid, pw)) { toast("회사 관리자 화면으로 이동합니다.", "success"); location.href = "/" + ORG + "/leaders"; return; }
      return orig.call(this, e);
    };
    w.__oeAdm = true; window.doLogin = w;
    const ol = window.doLandLogin;   // 첫 화면(랜딩) 로그인 칸도 같은 길로
    if (typeof ol === "function" && !ol.__oeAdm) { const w2 = async function (e) { if (e && e.preventDefault) e.preventDefault(); const a = $("land-li-id"), b = $("land-li-pw"); if (a && $("li-id")) $("li-id").value = a.value; if (b && $("li-pw")) $("li-pw").value = b.value; return window.doLogin(e); }; w2.__oeAdm = true; window.doLandLogin = w2; }
  };
  t();
}

/* ★ [2026-12-29] 로그인 전 화면의 빈 상단에 회사 로고 — 로그인하면 원래 상단(paintHeader)이 같은 자리에 같은 로고를 보여 줌. 로고가 없는 단체는 예전대로 비움 */
const whiteLogo = (u) => u.replace(/_logo\.png(?=$|\?)/, "_logo_w.png");
function topLogo(svc) {
  const h = $("app-header"), u = S.brand && S.brand.logoUrl; if (!h || !u || $("oe-top")) return;
  const d = document.createElement("div"); d.id = "oe-top"; const i = new Image(); i.alt = svc;
  i.onerror = () => { i.onerror = null; i.src = u; }; i.src = whiteLogo(u); d.appendChild(i); h.insertAdjacentElement("afterend", d);
}
async function init() {
  if (ORG) admWrap();
  // ① 회사 로고·서비스명
  try { const b = await call("orgBrand", { org: ORG }); if (b && b.success) S.brand = b; } catch (_) { /* 아래에서 안내 */ }
  const svc = (S.brand && (S.brand.svcName || S.brand.name)) || "";
  const lg = $("login-logo"), ls = $("login-sub");
  if (!S.brand) { if (ls) ls.textContent = "이용할 수 없는 주소입니다. 주소를 다시 확인해 주세요."; return; }
  document.title = svc;
  if (lg) { lg.textContent = ""; if (S.brand.logoUrl) { const i = new Image(); i.src = S.brand.logoUrl; i.alt = svc; i.className = "oe-logo"; lg.appendChild(i); } else lg.textContent = svc; }
  if (ls) ls.textContent = svc + " 구성원 전용 로그인";
  topLogo(svc);   // ★ [2026-12-29] 로그인·가입 화면 맨 위 왼쪽 회사 로고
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

/* ★ [2026-12-26] 단체 소속이 해제된 회원 — 해제 뒤 처음 로그인할 때 안내 창 1회(알림톡 대신). 문안·기록은 서버(orgMember left_get·left_ok).
   로그인한 뒤에만 뜨고, 확인을 누르면 때가 남아 다시 뜨지 않음. 되돌린 회원에게는 뜨지 않음 */
async function leftNotice(uid, atMs) {
  const K = "jv_leftok:" + uid; try { if (atMs && localStorage.getItem(K) === String(atMs)) return false; } catch (_) { /* 무시 */ }
  const done = () => { try { if (atMs) localStorage.setItem(K, String(atMs)); } catch (_) { /* 무시 */ } };
  let r = null; try { r = await call("orgMember", { action: "left_get" }); } catch (_) { r = null; }
  if (!r || !r.success) return false;
  if (!r.show) { if (r.seen) done(); return false; }
  if ($("jv-left")) return false;
  return new Promise((ok) => {
    const w = document.createElement("div"); w.id = "jv-left"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", r.title);
    w.innerHTML = `<style>#jv-left{position:fixed;inset:0;z-index:2147483300;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:inherit}
#jv-left *{box-sizing:border-box}#jv-left .b{background:#fff;border-radius:18px;width:100%;max-width:460px;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow-y:auto;padding:26px 22px 22px;color:#1F2937;font-size:16px;line-height:1.7;word-break:keep-all;overflow-wrap:anywhere;text-align:left}
#jv-left h3{margin:0 0 14px;font-size:20px;line-height:1.4;font-weight:800;color:#15294A}#jv-left p{margin:0 0 12px}#jv-left p:first-of-type{font-weight:700}
#jv-left button{display:block;width:100%;min-height:50px;margin-top:18px;border:0;border-radius:12px;background:#15294A;color:#fff;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer}#jv-left button:disabled{opacity:.6}</style><div class="b"><h3></h3><div class="t"></div><button type="button">확인했습니다</button></div>`;
    w.querySelector("h3").textContent = r.title;
    (r.lines || []).forEach((t) => { const p = document.createElement("p"); p.textContent = t; w.querySelector(".t").appendChild(p); });
    const b = w.querySelector("button");
    b.onclick = async () => {
      b.disabled = true; let x = null; try { x = await call("orgMember", { action: "left_ok", ver: r.ver }); } catch (_) { x = null; }
      if (x && x.success) done();   // 기록하지 못했으면 창만 닫고 다음 로그인 때 다시 보임
      w.remove(); ok(true);
    };
    document.body.appendChild(w); b.focus();
  });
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
      cover(false); ["oe-cs", "oe-nt", "oe-pn", "oe-pm", "oe-hubw", "oe-hub", "oe-hub2"].forEach((id) => { const x = $(id); if (x) x.remove(); }); H.d = null; H.th = null; H.me = null; try { sessionStorage.removeItem(CS_LATER); } catch (_) { /* 무시 */ }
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
    if (r.left && await leftNotice(u.uid, 0)) { location.href = "/"; return; }   // ★ [2026-12-26] 안내를 확인하면 로그인한 채로 개인 회원 첫 화면으로
    try { await A.out(); } catch (_) { /* 무시 */ }
    cover(false);
    toast(r.left ? "회사 소속이 해제된 계정입니다. 개인 회원 화면(첫 화면)에서 로그인해 주세요. 자비아 계정은 그대로 쓸 수 있고, 회사 드라이브에 저장된 고객 자료는 회사에 남습니다." : r.member ? "다른 회사 구성원 계정입니다. 소속 회사의 전용 화면에서 로그인해 주세요." : svc + " 구성원 계정이 아닙니다. 회사 사번으로 가입한 계정으로 로그인해 주세요.", "error");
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
    const wl = whiteLogo(b.logoUrl);   // ★ [2026-12-29] 상단은 남색이라 흰 로고(이름_logo_w.png)를 씀 — 없으면 원래 로고
    if (img.dataset.oeLogo !== wl) { img.dataset.oeLogo = wl; img.onerror = () => { img.onerror = null; img.src = b.logoUrl; }; img.src = wl; }
    img.alt = svc; img.style.display = "inline-block"; img.style.opacity = "1"; img.classList.add("oe-hdr-img");
    document.documentElement.classList.add("oe-haslogo");
  }
}
async function afterEntry() {
  paintHeader(); setTimeout(paintHeader, 1500); setTimeout(paintHeader, 4000);   // 자비아 본문이 상단을 늦게 다시 그리는 경우까지
  let me = null; try { me = await call("orgMember", { action: "me" }); } catch (_) { me = null; }
  if (!(me && me.success && me.member)) return;
  H.me = me; hubBtn(hubCount(me)); setTimeout(() => hubBtn(hubCount(me)), 1500); setTimeout(() => hubBtn(hubCount(me)), 4000);   // 자비아 본문이 상단을 늦게 다시 그리는 경우까지
  if (me.needConsent && me.consent) { if (!csLater()) consentModal(me); csAsk = false; }
  else popChain(me);
}
/* 회사가 남긴 화면 안내(소속 정정 반려 등 — 2026-12-14 C-16) — 확인을 누르면 다시 안 뜸 */
function noticeModal(me, next) {
  if ($("oe-cs") || $("oe-nt")) return;
  const svc = me.svcName || me.orgName || "";
  const w = document.createElement("div"); w.id = "oe-nt"; w.className = "oe-cs"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.innerHTML = `<div class="oe-cs-box"><div class="oe-cs-hd" id="oe-nt-hd"></div><h3 id="oe-nt-t"></h3><div class="oe-cs-txt" id="oe-nt-x"></div>
    <button type="button" class="btn btn-full" id="oe-nt-ok">확인</button></div>`;
  document.body.appendChild(w);
  if (me.logoUrl) { const i = new Image(); i.src = me.logoUrl; i.alt = svc; $("oe-nt-hd").appendChild(i); } else $("oe-nt-hd").textContent = svc;
  $("oe-nt-t").textContent = (me.svcName || me.orgName || "회사") + " 안내";
  $("oe-nt-x").textContent = me.notices.map((x) => x.text).join("\n\n");
  $("oe-nt-ok").onclick = async () => { w.remove(); try { await call("orgMember", { action: "seen", ids: me.notices.map((x) => x.id) }); } catch (_) { /* 다음 로그인 때 다시 보임 */ } if (next) next(); };
}
/* ★ [2026-12-28] 동의 항목마다 원문 위에 제목·요약 — 게시된 약관 제29조의4·5와 대조해 쓴 것(약관이 바뀌면 함께 고칠 것) */
const csSum = (t, sub, rows) => `<div class="oe-cs-sum"><h4>${t}</h4>${sub ? `<p>${sub}</p>` : ""}<dl>${rows.map((r) => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join("")}</dl></div>`;
/* ★ [2026-12-28] 「닫기(나중에 하기)」 — 닫으면 이번 접속 동안은 다시 띄우지 않고 다음 접속 때 다시 묻는다. 동의 전에는 서버가 회사 드라이브·우리 회사를 막고 리더 화면·집계에서도 빠짐.
   고객입력·자료실의 「동의하러 가기」는 주소에 ?consent=1 을 붙여 오므로 닫았던 것과 상관없이 띄움 */
const CS_LATER = "jv_consent_later";
let csAsk = /[?&]consent=1(&|$)/.test(location.search);
const csLater = () => { try { return !csAsk && sessionStorage.getItem(CS_LATER) === "1"; } catch (_) { return false; } };
function consentModal(me) {
  if ($("oe-cs")) return;
  const T = me.consent.terms || null;   // ★ [2026-12-26] 전환된 기존 회원 — 이용약관 재동의(부칙 5). 동의 전에는 고객 자료를 저장할 수 없음
  const svc = me.svcName || me.orgName || "";
  const w = document.createElement("div"); w.id = "oe-cs"; w.className = "oe-cs"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.innerHTML = `<div class="oe-cs-box"><div class="oe-cs-xw"><button type="button" class="oe-cs-x" id="oe-cs-close" aria-label="닫기">✕</button></div><div class="oe-cs-hd" id="oe-cs-hd"></div><h3 id="oe-cs-t"></h3>
    <p class="oe-cs-lead" id="oe-cs-l" style="text-align:center"></p>
    ${csSum((T ? "1. " : "") + "회사 관리자와 리더의 화면에는 고객명·연락처·AI 대화가 보이지 않습니다", "업무에 필요한 이용 현황, 업무일지, 실적, 목표 등은 회사와 공유합니다.", [
      ["공유하는 것", "접속일·이용 횟수, 학습·업무일지 현황, 실적·목표"], ["안 보이는 것", "고객 이름·연락처·메모, AI 대화 내용, 결제·포인트"], ["보는 사람", "회사 전체관리자, 내 조직의 리더와 상위 리더"]])}
    <div class="oe-cs-org">원문</div><div class="oe-cs-txt" id="oe-cs-x" tabindex="0" style="max-height:22vh;overflow:auto;-webkit-overflow-scrolling:touch;margin-bottom:8px"></div>
    <label class="oe-cs-ck"><input type="checkbox" id="oe-cs-ck"> 이용 현황 제공에 동의합니다</label>
    ${T ? `${csSum("2. 고객 자료는 회사의 드라이브에 안전하게 저장됩니다", "", [
      ["저장 위치", "내 구글이 아니라 회사가 관리하는 구글 드라이브"], ["예전 자료", "옮기지 않습니다. 내 구글 드라이브에 그대로 있습니다"], ["AI 이용", "AI가 답할 때 자료 내용이 AI 회사(국외 포함)에 전달되어 처리될 수 있습니다"],
      ["소속 해제 후", "회사 드라이브의 자료는 회사에 남아 볼 수 없습니다. 자비아 계정은 유지되고 이용료 등은 달라질 수 있습니다"]])}
    <div class="oe-cs-org">원문 (이용약관)</div><div class="oe-cs-txt" id="oe-cs-t2" tabindex="0" style="max-height:22vh;overflow:auto;-webkit-overflow-scrolling:touch;margin-bottom:6px"></div>
    <button type="button" id="oe-cs-all" style="border:0;background:none;color:#1D4ED8;font:inherit;font-size:14px;font-weight:600;text-decoration:underline;padding:6px 0 10px;cursor:pointer">이용약관 전체 보기</button>
    <label class="oe-cs-ck" style="align-items:flex-start"><input type="checkbox" id="oe-cs-ck2" style="margin-top:4px;flex:none"> <span>자비아 이용약관에 동의합니다 (제29조의4 고객 자료 저장, 제29조의5 단체 서비스 이용 포함)</span></label>` : ""}
    <p class="oe-cs-note">요약은 이해를 돕기 위한 것이며, 정확한 내용은 원문을 따릅니다.</p>
    <button type="button" class="btn btn-full" id="oe-cs-ok" disabled>동의하고 시작</button>
    <button type="button" class="oe-cs-later" id="oe-cs-later">닫기 (나중에 하기)</button>
    <p class="oe-cs-note" style="text-align:center;margin:8px 0 0">닫아도 자비아의 다른 기능은 쓸 수 있습니다. 고객입력·고객 자료실·「우리 회사」는 동의한 뒤에 쓸 수 있고, 다음에 접속하면 이 창이 다시 나옵니다.</p>
    <button type="button" class="oe-cs-out" id="oe-cs-out">동의하지 않고 로그아웃</button>
    ${T ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.65;color:#4B5563;text-align:center;word-break:keep-all">단체로 이용하지 않으시려면 고객센터(<a href="tel:02-567-9295" style="color:#1D4ED8;white-space:nowrap">02-567-9295</a>)에 전환 취소를 요청해 주세요. 취소되면 개인 회원으로 계속 이용하실 수 있습니다.</p>` : ""}</div>`;
  document.body.appendChild(w);
  if (me.logoUrl) { const i = new Image(); i.src = me.logoUrl; i.alt = svc; $("oe-cs-hd").appendChild(i); } else $("oe-cs-hd").textContent = svc;
  $("oe-cs-t").textContent = svc + " 이용 안내";
  $("oe-cs-l").textContent = "동의할 내용은 " + (T ? 2 : 1) + "가지입니다. 한 번 동의하면 다시 묻지 않습니다.";
  $("oe-cs-x").textContent = me.consent.text;
  const chk = () => { $("oe-cs-ok").disabled = !($("oe-cs-ck").checked && (!T || $("oe-cs-ck2").checked)); };
  $("oe-cs-ck").onchange = chk;
  if (T) {
    let all = false; const t2 = $("oe-cs-t2"); t2.textContent = T.part; $("oe-cs-ck2").onchange = chk;
    $("oe-cs-all").onclick = () => { all = !all; t2.textContent = all ? T.full : T.part; t2.scrollTop = 0; $("oe-cs-all").textContent = all ? "단체회원 조항만 보기" : "이용약관 전체 보기"; };
  }
  $("oe-cs-ok").onclick = async () => {
    const b = $("oe-cs-ok"); b.disabled = true; b.textContent = "기록 중…";
    let r = null; try { r = await call("orgMember", Object.assign({ action: "consent", ver: me.consent.ver }, T ? { terms: true, termsVer: T.ver } : {})); } catch (_) { r = null; }
    if (r && r.success) { w.remove(); toast("동의를 기록했습니다.", "success"); afterEntry(); return; }   // 동의 뒤 연결 완료 안내·공지 팝업(2026-12-14 묶음1)
    b.disabled = false; b.textContent = "동의하고 시작";
    toast((r && r.error) || "기록하지 못했습니다. 잠시 후 다시 시도해 주세요.", "error");
    if (r && r.stale) setTimeout(() => location.reload(), 1500);
  };
  const later = () => { try { sessionStorage.setItem(CS_LATER, "1"); } catch (_) { /* 무시 */ } w.remove(); };
  $("oe-cs-close").onclick = later; $("oe-cs-later").onclick = later;
  $("oe-cs-out").onclick = async () => { try { if (S.A) await S.A.out(); } catch (_) { /* 무시 */ } w.remove(); };
}

/* ═════ 우리 회사 (2026-12-14 묶음1 D-19) — 공지·질문·메시지·내 소속·소속 해제 신청 · 접속 팝업 ═════
   · 상단 머리에 「우리 회사」 버튼(새 공지·새 메시지 수 표시) → 화면 위 창
   · 접속 때 팝업 순서: 동의(처음 1회) → 회사 화면 안내(가입 완료·리더 지정·반려 등) → 안 읽은 공지 → 새 메시지
   · 서버: orgMember hub·n_read·notice·thread·send·exit_req·exit_cancel (functions/org/talk.js) · 알림톡은 보내지 않음 */
const H = { me: null, d: null, tab: "notice", th: null };
const hx = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hdt = (s) => { if (!s) return ""; const d = new Date(new Date(s).getTime() + 9 * 3600e3); return d.toISOString().slice(0, 16).replace("T", " "); };
function hubBtn(n) {
  const hi = document.querySelector("#app-header .header-inner"); if (!hi) return;
  // PC는 상단 메뉴 줄(이름 앞), 휴대폰·태블릿은 메뉴 단추(☰) 앞 — 둘 다 같은 창을 엶
  [["oe-hub", ""], ["oe-hub2", " m"]].forEach(([id, cls]) => {
    if ($(id)) return;
    const b = document.createElement("button"); b.type = "button"; b.id = id; b.className = "oe-hub" + cls; b.innerHTML = '우리 회사<i class="oe-hub-n" style="display:none"></i>';
    b.onclick = () => hubOpen();
    if (!cls) { const nav = $("header-nav"), nm = $("hdr-name"); if (!nav) return; if (nm && nm.parentNode === nav) nav.insertBefore(b, nm); else nav.appendChild(b); }
    else { const mb = hi.querySelector(".mob-menu-btn"); if (mb) hi.insertBefore(b, mb); else hi.appendChild(b); }
  });
  document.querySelectorAll(".oe-hub .oe-hub-n").forEach((i) => { i.textContent = n > 99 ? "99+" : String(n || ""); i.style.display = n ? "" : "none"; });
}
function hubCount(me) { const p = me && me.pop; return p ? (p.unreadNotices || 0) + (p.msgs || 0) : 0; }
/* 팝업 차례 — 회사 화면 안내 → 안 읽은 공지 → 새 메시지 */
function popChain(me) {
  if (me.notices && me.notices.length) return noticeModal(me, () => popChain(Object.assign({}, me, { notices: [] })));
  const p = me.pop; if (!p) return;
  if (p.notices && p.notices.length) return popNotices(me);
  if (p.msgs) return popMsgs(me);
}
function popBox(id, inner) {
  const w = document.createElement("div"); w.id = id; w.className = "oe-cs"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.innerHTML = `<div class="oe-cs-box">${inner}</div>`; document.body.appendChild(w); return w;
}
function popNotices(me) {
  if ($("oe-pn")) return;
  const p = me.pop; const org = me.svcName || me.orgName || "회사";
  const w = popBox("oe-pn", `<div class="oe-cs-hd">${me.logoUrl ? `<img src="${hx(me.logoUrl)}" alt="${hx(org)}">` : hx(org)}</div><h3>새 공지 ${p.unreadNotices}건</h3>
    ${p.notices.map((n) => `<div class="oe-pn"><div class="oe-pn-t"><span class="oe-tag">${hx(n.kind)}</span> <b>${hx(n.title)}</b></div><div class="oe-pn-m">${hx(n.byLabel)} · ${hx(hdt(n.at))}</div><div class="oe-cs-txt">${hx(n.body)}</div></div>`).join("")}
    ${p.more ? `<p class="oe-cs-lead">그 밖에 안 읽은 공지 ${p.more}건은 「우리 회사 › 공지」에서 볼 수 있습니다.</p>` : ""}
    <button type="button" class="btn btn-full" id="oe-pn-ok">확인했습니다</button>${p.more || p.msgs ? `<button type="button" class="oe-cs-out" id="oe-pn-hub">우리 회사 열기</button>` : ""}`);
  const done = async (open) => { w.remove(); try { await call("orgMember", { action: "n_read", ids: p.notices.map((n) => n.id) }); } catch (_) { /* 다음 접속 때 다시 */ }
    p.unreadNotices = Math.max(0, p.unreadNotices - p.notices.length); hubBtn(hubCount(me));
    if (open) hubOpen(); else if (p.msgs) popMsgs(me); };
  $("oe-pn-ok").onclick = () => done(false); if ($("oe-pn-hub")) $("oe-pn-hub").onclick = () => done(true);
}
function popMsgs(me) {
  if ($("oe-pm")) return;
  const w = popBox("oe-pm", `<h3>새 메시지 ${me.pop.msgs}건</h3><p class="oe-cs-lead">회사 담당자나 리더가 보낸 메시지가 있습니다.</p>
    <button type="button" class="btn btn-full" id="oe-pm-go">메시지 보기</button><button type="button" class="oe-cs-out" id="oe-pm-x">나중에</button>`);
  $("oe-pm-go").onclick = () => { w.remove(); H.tab = "talk"; hubOpen(); };
  $("oe-pm-x").onclick = () => w.remove();
}
/* 우리 회사 창 */
async function hubOpen() {
  if (H.me && H.me.needConsent && H.me.consent) { consentModal(H.me); return; }   // ★ [2026-12-28] 동의 전 — 「우리 회사」를 누르면 동의 창
  let w = $("oe-hubw");
  if (!w) {
    w = document.createElement("div"); w.id = "oe-hubw"; w.className = "oe-cs"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
    w.innerHTML = `<div class="oe-cs-box oe-hb"><div class="oe-hb-top"><b id="oe-hb-org"></b><button type="button" class="oe-hb-x" id="oe-hb-x" aria-label="닫기">✕</button></div>
      <a id="oe-hb-ld" class="oe-hb-ld" href="#" target="_blank" rel="noopener" style="display:none"><span class="oe-hb-ld-i">📊</span><span class="oe-hb-ld-t"><b>리더 화면 열기</b><small>내 조직 이용 현황·구성원·공지 관리</small></span><span class="oe-hb-ld-a">›</span></a>
      <button type="button" id="oe-hb-us" class="oe-hb-us"><span class="oe-hb-ld-i">📈</span><span class="oe-hb-ld-t"><b>내 이용현황</b><small>회사·리더가 보는 내 이용 정보를 그대로 확인</small></span><span class="oe-hb-ld-a">›</span></button>
      <div class="oe-hb-tabs"><button type="button" data-ht="notice">공지</button><button type="button" data-ht="talk">질문·메시지</button><button type="button" data-ht="me">내 소속</button></div><div id="oe-hb-b" class="oe-hb-b"></div></div>`;
    document.body.appendChild(w);
    $("oe-hb-x").onclick = () => w.remove(); let dn = null; w.addEventListener("mousedown", (e) => { dn = e.target; }, true); w.addEventListener("click", (e) => { if (e.target === w && dn === w) w.remove(); });   /* ★ [2026-12-28] 창 안에서 끌어 바깥에서 놓아도 닫히지 않게 */
    $("oe-hb-us").onclick = () => usOpen();
    w.querySelectorAll("[data-ht]").forEach((b) => (b.onclick = () => { H.tab = b.dataset.ht; H.th = null; hubDraw(); }));
  }
  $("oe-hb-b").innerHTML = '<p class="oe-hb-none">불러오는 중…</p>';
  let r = null; try { r = await call("orgMember", { action: "hub" }); } catch (_) { r = null; }
  if (!r || !r.success) { $("oe-hb-b").innerHTML = `<p class="oe-hb-none">${hx((r && r.error) || "불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")}</p>`; return; }
  H.d = r; $("oe-hb-org").textContent = (r.org.svcName || r.org.name || "우리 회사");
  const ld = $("oe-hb-ld"); if (ld) { ld.style.display = r.leaderUrl ? "" : "none"; if (r.leaderUrl) ld.href = r.leaderUrl; }   // 승인된 리더만 — 리더 화면은 처음 한 번 같은 아이디로 로그인(2026-12-15)
  hubDraw();
}
/* ═════ 내 이용현황 — 회사·리더가 「구성원 › 상세」에서 보는 내 정보를 본인이 그대로 봄 (개인정보처리방침 17항 ④ · 2026-12-15)
   · 서버 myUsage(org/usage.js)가 관리 화면과 같은 계산으로 돌려줌 · 순위·인원수 없음, 조직 평균은 막대로만 ═════ */
const US = { days: 30, r: null, tab: "sum", learn: null, logs: null, avg: null, useDays: 30, useCat: "", useQ: "", patDays: 30 };
const usFmt = (n) => Number(n || 0).toLocaleString("ko-KR");
const usHm = (sec) => { sec = Math.round(Number(sec) || 0); if (!sec) return "0분"; const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? h + "시간" + (m ? " " + m + "분" : "") : Math.max(1, m) + "분"; };
const usPad = (n) => String(n).padStart(2, "0");
const usYmd = (d) => d.getFullYear() + "-" + usPad(d.getMonth() + 1) + "-" + usPad(d.getDate());
const usAddD = (k, n) => { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() + n); return usYmd(d); };
const usDl = (k) => { const d = new Date(k + "T12:00:00"); return (d.getMonth() + 1) + "월 " + d.getDate() + "일 (" + "일월화수목금토"[d.getDay()] + ")"; };
const US_TABS = [["sum", "요약"], ["learn", "학습"], ["use", "이용 기록"], ["pat", "이용 패턴"], ["mon", "월별 요약"]];
const US_CAT = { "접속": ["#E2F1F7", "#155E7A"], "기능": ["#EEF0FF", "#3B3FA8"], "콘텐츠": ["#E8F5E9", "#2E7D32"], "계산기": ["#E0F2F1", "#00695C"], "MyJai": ["#F3E8FF", "#6B21A8"], "결제·포인트": ["#FFF8E1", "#8D6E00"] };
const US_TOUCH = [["client_report", "고객 리포트"], ["morning_consensus", "모닝 컨센서스"], ["sales_talk", "오늘의 영업주제"], ["customer_letter", "고객 레터"], ["mypb_check", "마이PB 재무검진"]];
const US_KEYF = { client_report: "고객 리포트", morning_consensus: "모닝 컨센서스", sales_talk: "영업주제", mypb_check: "마이PB 재무검진", morning_reading: "아침독서", worklog: "업무일지", easy_memo: "이지M²", stat_corner: "상담용통계", quick_calc: "상담용 간편계산기", bizinfo: "기업마당", monthly_report: "월간전략" };
const US_LTYPE = { daily: "데일리리포트", client_daily: "고객데일리", consensus: "모닝 컨센서스", monthly: "월간리포트", master: "마스터가이드", medical: "메디컬위클리", tax: "택스컨설팅위클리", closing: "클로징" };
async function usOpen(days) {
  if (days) US.days = days;
  let w = $("oe-us");
  if (!w) { w = document.createElement("div"); w.id = "oe-us"; w.className = "oe-us"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); document.body.appendChild(w); document.documentElement.style.overflow = "hidden"; US.tab = "sum"; }
  w.innerHTML = `<div class="oe-us-in">${usHead()}<p class="oe-hb-none">불러오는 중…</p></div>`; usBind();
  const to = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); const f = new Date(Date.now() + 9 * 3600e3 - (US.days - 1) * 864e5).toISOString().slice(0, 10);
  const [r, lr] = await Promise.all([call("myUsage", { from: f, to }).catch(() => null), US.learn ? Promise.resolve(null) : call("myUsage", { part: "learn" }).catch(() => null)]);
  if (lr && lr.success) US.learn = lr;
  if (!$("oe-us")) return;
  if (!r || !r.success) { w.querySelector(".oe-us-in").innerHTML = usHead() + `<p class="oe-hb-none">${hx((r && r.error) || "불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")}</p>`; usBind(); return; }
  US.r = r; usDraw();
}
function usHead() {
  return `<div class="oe-us-hd"><b>📈 내 이용현황</b>${US.tab === "sum" ? `<div class="oe-us-pd">${[7, 30, 90].map((d) => `<button type="button" data-ud="${d}" class="${US.days === d ? "on" : ""}">${d}일</button>`).join("")}</div>` : '<span style="margin-left:auto"></span>'}<button type="button" class="oe-hb-x" id="oe-us-x" aria-label="닫기">✕</button></div>
   <div class="oe-us-tb">${US_TABS.map(([k, t]) => `<button type="button" data-ut="${k}" class="${US.tab === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
}
function usBind() {
  const x = $("oe-us-x"); if (x) x.onclick = usClose;
  document.querySelectorAll("#oe-us [data-ud]").forEach((b) => (b.onclick = () => usOpen(Number(b.dataset.ud))));
  document.querySelectorAll("#oe-us [data-ut]").forEach((b) => (b.onclick = () => { US.tab = b.dataset.ut; usDraw(); const w = $("oe-us"); if (w) w.scrollTop = 0; }));
}
function usClose() { const w = $("oe-us"); if (w) w.remove(); document.documentElement.style.overflow = ""; US.learn = US.logs = US.avg = null; US.useQ = ""; US.useCat = ""; }
async function usNeedLogs() {
  if (US.logs || US._ll) return; US._ll = true;
  const [r, a] = await Promise.all([call("myUsage", { part: "logs", days: 365 }).catch(() => null), call("myUsage", { part: "avg" }).catch(() => null)]);
  US._ll = false; US.logs = r && r.success ? r : { rows: [], err: (r && r.error) || "이용 기록을 불러오지 못했습니다." }; US.avg = a && a.success ? a : null; usDraw();
}
function usDraw() {
  const w = $("oe-us"); if (!w || !US.r) return; const t = US.tab; let body = "";
  if (t === "sum") body = usSum();
  else if (t === "learn") body = usLearn();
  else if (!US.logs) { usNeedLogs(); body = '<p class="oe-hb-none">이용 기록(최근 1년)을 불러오는 중…</p>'; }
  else if (US.logs.err) body = `<p class="oe-hb-none">${hx(US.logs.err)}</p>`;
  else body = t === "use" ? usUse() : t === "pat" ? usPat() : usMon();
  w.querySelector(".oe-us-in").innerHTML = usHead() + body; usBind();
  w.querySelectorAll("[data-uu]").forEach((b) => (b.onclick = () => { US.useDays = Number(b.dataset.uu); usDraw(); }));
  w.querySelectorAll("[data-uc]").forEach((b) => (b.onclick = () => { US.useCat = b.dataset.uc; usDraw(); }));
  w.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => { US.patDays = Number(b.dataset.up); usDraw(); }));
  const q = $("oe-us-q"); if (q) q.oninput = () => { clearTimeout(usDraw.t); usDraw.t = setTimeout(() => { US.useQ = q.value.trim(); usDraw(); const q2 = $("oe-us-q"); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } }, 300); };
}
/* ── 요약 ── */
function usSum() {
  const r = US.r; const L2 = US.learn;
  const S2 = r.sum, D = r.daily, max = Math.max(1, ...D.map((d) => d.fn));
  const mjN = (S2.mj && (S2.mj.n != null ? S2.mj.n : S2.mj)) || 0;
  const card = (t, v, u, sub, cls) => `<div class="oe-us-c ${cls || ""}"><small>${t}</small><b>${v}<i>${u}</i></b>${sub ? `<em>${sub}</em>` : ""}</div>`;
  const bar = (a, b) => { const m = Math.max(a, b, 0.0001); return [Math.round(a / m * 100), Math.round(b / m * 100)]; };
  const c = r.cmp; let cmpH = "";
  if (c) { const [d1, d2] = bar(c.myDays, c.avgDays), [f1, f2] = bar(c.myFn, c.avgFn);
    cmpH = `<div class="oe-us-box"><h4>우리 조직(${hx(c.unit)}) 평균과 비교 <small>상대적인 양만 표시</small></h4>
      <div class="oe-us-cm"><span>사용한 날</span><div><i class="me" style="width:${d1}%"></i><em>나</em></div><div><i style="width:${d2}%"></i><em>조직 평균</em></div></div>
      <div class="oe-us-cm"><span>기능 사용</span><div><i class="me" style="width:${f1}%"></i><em>나</em></div><div><i style="width:${f2}%"></i><em>조직 평균</em></div></div>
      <p class="oe-us-note">순위나 다른 사람의 숫자는 보여 드리지 않습니다. 어제까지의 집계 기준입니다. 전체 회원과의 비교는 「이용 패턴」 탭에 있습니다.</p></div>`; }
  const fmax = Math.max(1, ...r.features.map((f) => f.count));
  const days7 = ["일", "월", "화", "수", "목", "금", "토"]; const H = r.heat || []; const hmax = Math.max(1, ...H.flat());
  const step = D.length > 31 ? 7 : D.length > 7 ? 5 : 1;
  return `<p class="oe-us-me">${hx(r.me.name)}${r.me.unit ? " · " + hx(r.me.unit) : ""}${r.me.position ? " · " + hx(r.me.position) : ""} <small>${hx(r.period.from)} ~ ${hx(r.period.to)}</small></p>
    ${r.tips.length ? `<div class="oe-us-tips">${r.tips.map((t) => `<div class="oe-us-tip ${t.tone}"><b>${t.tone === "good" ? "👍" : "💡"} ${hx(t.title)}</b><span>${hx(t.text)}</span></div>`).join("")}</div>` : ""}
    <div class="oe-us-cards">${card("접속한 날", S2.accDays, "일", `${r.period.days}일 중`)}${card("기능을 쓴 날", S2.actDays, "일")}${card("기능 사용", S2.fn, "회")}${card("자비아 AI 이용", mjN, "회")}${card("이번 달 학습", L2 ? usHm(L2.month) : "…", "", L2 ? "누적 " + usHm(L2.total) : "", "lrn")}${card("이수 강좌", L2 ? L2.done : "…", "개", L2 ? "수강 중 " + L2.ing + "개" : "", "lrn")}</div>
    ${cmpH}
    <div class="oe-us-box"><h4>날짜별 기능 사용</h4><div class="oe-us-ch">${D.map((d, i) => `<div class="oe-us-col${d.wd ? "" : " we"}" title="${hx(d.date)} · ${d.fn}회"><i style="height:${Math.round(d.fn / max * 100)}%"></i><small>${i % step === 0 ? hx(d.date.slice(5).replace("-", "/")) : ""}</small></div>`).join("")}</div><p class="oe-us-note">회색 칸은 주말입니다.</p></div>
    <div class="oe-us-box"><h4>많이 쓴 기능 <small>주황 = 고객에게 닿는 기능</small></h4>${r.features.length ? r.features.slice(0, 12).map((f) => `<div class="oe-us-f"><span>${hx(f.label)}</span><div><i class="${f.touch ? "t" : ""}" style="width:${Math.max(3, Math.round(f.count / fmax * 100))}%"></i></div><b>${f.count}</b></div>`).join("") : '<p class="oe-hb-none">이 기간에 쓴 기능이 없습니다.</p>'}</div>
    ${r.popular.length ? `<div class="oe-us-box"><h4>동료들이 많이 쓰는데 아직 안 써 본 기능</h4><div class="oe-us-pp">${r.popular.map((p) => `<span class="${p.touch ? "t" : ""}">${hx(p.label)}</span>`).join("")}</div></div>` : ""}
    <div class="oe-us-box"><h4>요일·시간대 <small>진할수록 많이 씀</small></h4><div class="oe-us-hw"><div class="oe-us-ht"><span></span>${Array.from({ length: 18 }, (_, h) => `<small>${(h + 6) % 3 === 0 ? h + 6 : ""}</small>`).join("")}</div>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="oe-us-ht"><span>${days7[d]}</span>${Array.from({ length: 18 }, (_, h) => { const v = (H[d] || [])[h + 6] || 0; return `<i style="background:rgba(15,36,64,${v ? (0.15 + 0.85 * v / hmax).toFixed(2) : 0.05})" title="${days7[d]} ${h + 6}시 · ${v}회"></i>`; }).join("")}</div>`).join("")}</div></div>
    <div class="oe-us-box"><h4>최근 이용 <small>전체 기록은 「이용 기록」 탭</small></h4>${r.recent.length ? `<div class="oe-us-rc">${r.recent.slice(0, 10).map((x) => `<div><span>${hx(hdt(x.at).slice(5))}</span>${hx(x.label)}</div>`).join("")}</div>` : '<p class="oe-hb-none">최근 이용 기록이 없습니다.</p>'}</div>
    <div class="oe-us-box oe-us-pv"><h4>🔒 회사에 보이는 정보</h4><div class="oe-us-pv2"><div><b>보이는 것</b><ul><li>이름·아이디·소속·직급·연락처</li><li>접속한 날, 기능·콘텐츠 이용 횟수, 자비아 AI 이용 횟수</li><li>「요약」 탭의 날짜별·기능별·시간대별 이용(이 화면과 같은 내용)</li></ul></div><div><b>보이지 않는 것</b><ul><li>고객 이름·연락처·메모</li><li>자비아 AI 대화 내용</li><li>개인 메모, 결제·포인트 내역</li></ul></div></div><p class="oe-us-note">회사 전체관리자와 내 조직의 리더(본부장·사업단장 등)가 봅니다. 서비스 운영을 위해 자비아 본사도 열람할 수 있으며, 누가 언제 열람했는지 모두 기록됩니다.</p></div>`;
}
/* ── 학습 ── */
function usLearn() {
  const v = US.learn; if (!v) return '<div class="oe-us-box"><p class="oe-hb-none">학습 기록을 불러오지 못했습니다.</p></div>';
  if (!v.total && !v.list.length) return '<div class="oe-us-box"><p class="oe-hb-none">학습 기록이 없습니다.<br>데일리리포트 음성 듣기나 줌 교육부터 시작해 보세요.</p></div>';
  const keys = Object.keys(v.months).sort().slice(-12); const mx = Math.max(1, ...keys.map((k) => v.months[k]));
  return `<div class="oe-us-cards c4">${[["이번 달 학습", usHm(v.month), ""], ["누적 학습", usHm(v.total), ""], ["이수 강좌", v.done + "개", "진도 80% 이상"], ["수강 중", v.ing + "개", "진도 2.5~80%"]].map(([a, b, c]) => `<div class="oe-us-c lrn"><small>${a}</small><b>${b}</b>${c ? `<em>${c}</em>` : ""}</div>`).join("")}</div>
   ${keys.length ? `<div class="oe-us-box"><h4>월별 학습 시간</h4><div class="oe-us-mb">${keys.map((k) => `<div title="${k} · ${usHm(v.months[k])}"><em>${Math.round(v.months[k] / 60)}분</em><i style="height:${Math.max(2, Math.round(v.months[k] / mx * 100))}%"></i><small>${Number(k.slice(5, 7))}월</small></div>`).join("")}</div></div>` : ""}
   <div class="oe-us-box"><h4>강좌별 학습 <small>최근 순</small></h4>${v.list.length ? `<div class="oe-us-lt">${v.list.map((x) => `<div><span class="t">${hx(x.title)}</span><span class="h">${usHm(x.playedSec)}</span><span class="s">${hx(US_LTYPE[x.type] || x.type || "")} · ${x.media}</span><span class="p"><i><b style="width:${Math.round(x.ratio * 100)}%"></b></i>${Math.round(x.ratio * 100)}%${x.completed || x.ratio >= 0.8 ? " ✅" : ""}</span></div>`).join("")}</div>` : '<p class="oe-hb-none">강좌별 기록이 없습니다.</p>'}
   <p class="oe-us-note">실제 재생한 시간만 셉니다(같은 10분을 10번 들어도 10분) · 진도 80% 이상이면 이수 · 본사 학습 통계와 같은 값입니다.</p></div>`;
}
/* ── 이용 기록 ── */
function usRows(days) {
  const from = Date.now() - days * 864e5; const rows = US.logs.rows.filter((r) => r.t >= from).map((r) => Object.assign({}, r));
  rows.sort((a, b) => a.t - b.t); let g = null; const keep = [];
  rows.forEach((r) => { const main = r.k === "main_access"; if (main && g && r.t - g.last <= 30 * 60e3) { g.n++; g.last = r.t; g.x = "메인 화면 진입 (" + g.n + "회)"; return; } if (main) { g = r; g.n = 1; g.last = r.t; } keep.push(r); });
  return keep.sort((a, b) => b.t - a.t);
}
function usUse() {
  let rows = usRows(US.useDays); const cnt = {}; rows.forEach((r) => (cnt[r.c] = (cnt[r.c] || 0) + 1));
  if (US.useCat) rows = rows.filter((r) => r.c === US.useCat); if (US.useQ) rows = rows.filter((r) => (r.x + " " + (r.s || "")).includes(US.useQ));
  const g = {}; rows.slice(0, 800).forEach((r) => { const k = usYmd(new Date(r.t)); (g[k] = g[k] || []).push(r); }); const today = usYmd(new Date());
  return `<div class="oe-us-box"><div class="oe-us-fb"><div class="oe-us-sg">${[[1, "오늘"], [7, "7일"], [30, "30일"], [90, "90일"], [365, "1년"]].map(([d, t]) => `<button type="button" data-uu="${d}" class="${US.useDays === d ? "on" : ""}">${t}</button>`).join("")}</div><input type="search" id="oe-us-q" placeholder="내용 검색" value="${hx(US.useQ)}"></div>
   <div class="oe-us-cc"><button type="button" data-uc="" class="${US.useCat ? "" : "on"}">전체 ${Object.values(cnt).reduce((a, b) => a + b, 0)}</button>${Object.keys(US_CAT).filter((k) => cnt[k]).map((k) => `<button type="button" data-uc="${k}" class="${US.useCat === k ? "on" : ""}">${k === "MyJai" ? "자비아 AI" : k} ${cnt[k]}</button>`).join("")}</div>
   ${rows.length ? Object.keys(g).map((k) => `<div class="oe-us-dy">${usDl(k)}${k === today ? " · 오늘" : ""}<small>${g[k].length}건</small></div>` + g[k].map((r) => { const c = US_CAT[r.c] || ["#F1F3F5", "#5c6b78"]; const d = new Date(r.t);
      return `<div class="oe-us-ur"><span class="tm">${usPad(d.getHours())}:${usPad(d.getMinutes())}</span><span class="ct" style="background:${c[0]};color:${c[1]}">${hx(r.c === "MyJai" ? "자비아 AI" : r.c)}</span><span class="tx">${hx(r.x && String(r.x).replace(/^MyJai(?= ·|$)/, "자비아 AI"))}${r.s ? ` <b>${hx(r.s)}</b>` : ""}</span>${r.dev ? `<span class="dv">${hx(r.dev)}</span>` : ""}</div>`; }).join("")).join("") : '<p class="oe-hb-none">이 기간에는 이용 기록이 없습니다.</p>'}
   <p class="oe-us-note">30분 안에 메인 화면에 여러 번 들어온 것은 한 줄로 묶었습니다 · 이용 기록은 최근 1년 보관${US.logs.cut ? " · 기록이 많아 최근 것부터 일부만 보입니다" : ""} · 결제·포인트 내역은 본인에게만 보입니다.</p></div>`;
}
/* ── 이용 패턴 (본사 회원별 관리와 같은 계산 · 본인용 말투 · 순위 없음) ── */
function usPat() {
  const days = US.patDays; const now = Date.now(); const all = US.logs.rows.filter((r) => r.c !== "결제·포인트");
  const L3 = all.filter((r) => r.t >= now - days * 864e5), P = all.filter((r) => r.t < now - days * 864e5 && r.t >= now - 2 * days * 864e5);
  const seg = `<div class="oe-us-sg" style="margin-bottom:10px">${[30, 90].map((x) => `<button type="button" data-up="${x}" class="${days === x ? "on" : ""}">최근 ${x}일</button>`).join("")}</div>`;
  if (!L3.length) return seg + `<div class="oe-us-box"><p class="oe-hb-none">최근 ${days}일 이용 기록이 없어 패턴을 만들 수 없습니다. 「월별 요약」에서 예전 흐름을 확인해 보세요.</p></div>`;
  const SL = ["06~08", "08~10", "10~12", "12~14", "14~16", "16~18", "18~20", "20~22", "22~24"]; const H = Array.from({ length: 7 }, () => Array(9).fill(0));
  const dayset = new Set(), first = {}; let fn = 0;
  L3.forEach((r) => { const x = new Date(r.t); const wd = (x.getDay() + 6) % 7; const h = x.getHours(); const si = h < 6 ? -1 : Math.min(8, Math.floor((h - 6) / 2)); if (si >= 0) H[wd][si]++; const k = usYmd(x); dayset.add(k); const mins = h * 60 + x.getMinutes(); if (first[k] == null || mins < first[k]) first[k] = mins; if (r.c !== "접속") fn++; });
  const hmx = Math.max(1, ...H.flat()), tot = H.flat().reduce((a, b) => a + b, 0), wk = H.slice(0, 5).flat().reduce((a, b) => a + b, 0);
  const slotSum = SL.map((_, j) => H.reduce((a, rw) => a + rw[j], 0)); const order = slotSum.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]);
  const col = (v) => (v ? `rgba(15,36,64,${(0.12 + 0.88 * v / hmx).toFixed(2)})` : "#F1F4F7");
  const ds = [...dayset].sort(); let best = 0, run = 0, prev = null; ds.forEach((k) => { run = prev && usAddD(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; });
  const fv = Object.values(first); const avgFirst = fv.length ? Math.round(fv.reduce((a, b) => a + b, 0) / fv.length) : null;
  const dev = {}; L3.forEach((r) => { if (r.dev) dev[r.dev] = (dev[r.dev] || 0) + 1; }); const devTot = Object.values(dev).reduce((a, b) => a + b, 0);
  const MJ = { n: 0, calls: 0, min: 0, last: 0, g: {} }; let mjs = null;
  L3.filter((r) => r.c === "MyJai").sort((a, b) => a.t - b.t).forEach((r) => { MJ.calls++; MJ.last = r.t; const gk = String(r.x).split(" · ")[1] || "기타"; MJ.g[gk] = (MJ.g[gk] || 0) + 1; if (mjs && r.t - mjs.e <= 30 * 60e3) mjs.e = r.t; else { if (mjs) MJ.min += Math.round((mjs.e - mjs.s) / 60e3); mjs = { s: r.t, e: r.t }; MJ.n++; } });
  if (mjs) MJ.min += Math.round((mjs.e - mjs.s) / 60e3);
  const fnName = (r) => (r.c === "콘텐츠" ? "콘텐츠 열람" : r.c === "계산기" ? (r.k === "quick_use" ? "간편계산기" : "계산기") : r.c === "MyJai" ? "자비아 AI" : r.x);
  const fc = {}, pc = {}; L3.forEach((r) => { if (r.c === "접속") return; const k = fnName(r); fc[k] = (fc[k] || 0) + 1; }); P.forEach((r) => { if (r.c === "접속") return; const k = fnName(r); pc[k] = (pc[k] || 0) + 1; });
  const F = Object.entries(fc).sort((a, b) => b[1] - a[1]); const fmx = F.length ? F[0][1] : 1;
  const keyCnt = {}; L3.forEach((r) => { if (r.k) keyCnt[r.k] = (keyCnt[r.k] || 0) + 1; });
  const TP = US_TOUCH.map((t) => [t[1], keyCnt[t[0]] || 0, t[0] === "customer_letter"]);
  const unusedAll = Object.keys(US_KEYF).filter((k) => !keyCnt[k]).map((k) => US_KEYF[k]);
  const flows = {}; const byDay = {}; L3.slice().sort((a, b) => a.t - b.t).forEach((r) => { if (r.c === "접속") return; const k = usYmd(new Date(r.t)); (byDay[k] = byDay[k] || []).push(r); });
  Object.values(byDay).forEach((arr) => { for (let i = 0; i + 1 < arr.length; i++) { const a = arr[i], b = arr[i + 1]; if (b.t - a.t > 40 * 60e3) continue; const na = fnName(a), nb = fnName(b); if (na === nb) continue; const key = na + " → " + nb; flows[key] = (flows[key] || 0) + 1; } });
  const FL = Object.entries(flows).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const tags = []; const am = H.reduce((a, rw) => a + rw[0] + rw[1], 0), lu = H.reduce((a, rw) => a + rw[3], 0), ev = H.reduce((a, rw) => a + rw[6] + rw[7] + rw[8], 0);
  if (am >= tot * 0.35) tags.push("☀️ 아침형"); if (ev >= tot * 0.35) tags.push("🌙 저녁형"); if (lu >= tot * 0.25) tags.push("🍱 점심 활용");
  if ((keyCnt.client_report || 0) + (keyCnt.morning_consensus || 0) >= 8) tags.push("📤 고객 접점 활발"); if (wk / Math.max(1, tot) >= 0.9) tags.push("📅 평일 집중");
  if (dayset.size >= days * 0.6) tags.push("🔁 매일 이용"); else if (dayset.size <= days * 0.15) tags.push("💤 가끔 이용");
  const lm = US.learn ? US.learn.month : 0; if (lm >= 3600) tags.push("📚 학습 활발"); else if (!lm) tags.push("📚 학습 없음");
  const tips = []; const unT = TP.filter((t) => !t[1] && !t[2]).map((t) => t[0]);
  if (unT.length) tips.push(["🎯", unT.join(" · ") + "를 아직 쓰지 않았습니다", "고객에게 바로 보낼 수 있는 기능입니다. 고객 한 분에게 먼저 보내 보세요."]);
  const pD = new Set(P.map((r) => usYmd(new Date(r.t)))).size; if (pD >= 4 && dayset.size <= pD / 2) tips.push(["📉", `접속일이 직전 ${days}일보다 줄었습니다 (${pD}일 → ${dayset.size}일)`, "하루 한 번, 데일리리포트부터 열어 보는 습관을 다시 시작해 보세요."]);
  if (!lm) tips.push(["📚", "이번 달 학습 기록이 없습니다", "데일리리포트 음성 듣기나 줌 교육으로 시작해 보세요."]);
  Object.entries(fc).forEach(([k, v]) => { const p = pc[k] || 0; if (p >= 5 && v <= p / 2) tips.push(["🔻", `${k} 이용이 직전 기간보다 줄었습니다 (${p}회 → ${v}회)`, "새로 올라온 자료가 있는지 확인해 보세요."]); });
  const sec = (t) => `<div class="oe-us-box"><h4>${t}</h4>`; const bar = (v, mx) => `<span class="oe-us-pb"><i style="width:${Math.max(2, Math.round(v / Math.max(1, mx) * 100))}%"></i></span>`;
  const wkPct = Math.round(wk / Math.max(1, tot) * 100);
  const A = US.avg; let cmpH = "";
  if (A && A.my) { const rows2 = [["30일 접속일", A.my.d, A.all.d, A.role && A.role.d], ["30일 기능 이용", A.my.f, A.all.f, A.role && A.role.f]];
    cmpH = sec("⚖️ 전체 회원과 비교 <small>최근 30일 · 상대적인 양만 표시</small>") + rows2.map(([t, me, al, rl]) => { const m = Math.max(me, al, rl || 0, 0.0001);
      return `<div class="oe-us-cm"><span>${t}</span><div><i class="me" style="width:${Math.round(me / m * 100)}%"></i><em>나</em></div><div><i style="width:${Math.round(al / m * 100)}%"></i><em>전체 회원 평균</em></div>${rl != null ? `<div><i style="width:${Math.round(rl / m * 100)}%;background:#A5B4CC"></i><em>같은 회원유형 평균</em></div>` : ""}</div>`; }).join("") + `<p class="oe-us-note">가입 30일이 지난 회원 기준 · 순위나 다른 사람의 숫자는 보여 드리지 않습니다.</p></div>`; }
  return seg + `<div class="oe-us-box oe-us-ty"><div><b>🧭 이용 유형</b> ${tags.map((t) => `<span class="tag">${t}</span>`).join("") || '<span class="sub">특징이 아직 뚜렷하지 않습니다</span>'}</div>
     <p>최근 ${days}일 동안 <b>${dayset.size}일</b> 접속했고, 주로 <b>${wkPct >= 70 ? "평일" : "요일 구분 없이"} ${order[0][0] ? SL[order[0][1]] + "시" : ""}</b>${order[1] && order[1][0] ? "와 <b>" + SL[order[1][1]] + "시</b>" : ""}에 이용합니다.</p></div>
   <div class="oe-us-g2">
   ${sec("📅 요일·시간대별 이용 <small>건수</small>")}<div class="oe-us-hw"><div class="oe-us-h2"><div></div>${SL.map((x) => `<div class="h">${x}</div>`).join("")}${"월화수목금토일".split("").map((d, i) => `<div class="h">${d}</div>` + H[i].map((v) => `<div style="background:${col(v)};color:${v / hmx > 0.55 ? "#fff" : "#34495E"}">${v || ""}</div>`).join("")).join("")}</div></div>
    <p class="oe-us-note">평일 ${wkPct}% · 주말 ${100 - wkPct}%${order[0][0] ? " · 가장 많은 시간대 <b>" + SL[order[0][1]] + "시</b>" : ""}</p></div>
   ${sec("🔁 접속 규칙성")}<div class="oe-us-kv"><div><span>접속일</span><b>${dayset.size}일 / ${days}일</b></div><div><span>평균 접속 간격</span><b>${dayset.size ? (days / dayset.size).toFixed(1) + "일" : "-"}</b></div><div><span>최장 연속 접속</span><b>${best}일</b></div>
    <div><span>평균 첫 이용 시각</span><b>${avgFirst == null ? "-" : (avgFirst < 720 ? "오전 " : "오후 ") + ((Math.floor(avgFirst / 60) % 12) || 12) + ":" + usPad(avgFirst % 60)}</b></div><div><span>접속한 날 평균 기능 이용</span><b>${dayset.size ? (fn / dayset.size).toFixed(1) + "회" : "-"}</b></div></div></div>
   ${MJ.n ? sec("🤖 자비아 AI 이용") + `<div class="oe-us-kv"><div><span>이용 횟수</span><b>${MJ.n}회</b></div><div><span>도구 실행</span><b>${MJ.calls}건</b></div><div><span>추정 이용 시간</span><b>약 ${MJ.min}분</b></div><div><span>마지막 이용</span><b>${hx(usDl(usYmd(new Date(MJ.last))))}</b></div></div>
     <div class="oe-us-pp" style="margin-top:8px">${Object.entries(MJ.g).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${hx(k)} ${v}</span>`).join("")}</div><p class="oe-us-note">30분 안에 이어진 사용은 1회로 셉니다 · 시간은 추정입니다.</p></div>` : ""}
   ${devTot ? sec("💻 이용 기기") + `<div class="oe-us-dv">${Object.entries(dev).map(([k, v], i) => `<i style="width:${Math.round(v / devTot * 100)}%;background:${["#0F2440", "#3B5B8C", "#A5B4CC"][i % 3]}"></i>`).join("")}</div><div class="oe-us-kv">${Object.entries(dev).map(([k, v]) => `<div><span>${hx(k)}</span><b>${Math.round(v / devTot * 100)}%</b></div>`).join("")}</div></div>` : ""}
   ${sec("🧩 자주 이어지는 이용 흐름")}${FL.length ? FL.map((f) => `<div class="oe-us-fl">${f[0].split(" → ").map((x) => `<span>${hx(x)}</span>`).join("<i>→</i>")}<b>${f[1]}회</b></div>`).join("") : '<p class="oe-hb-none">이어진 이용이 아직 적습니다</p>'}<p class="oe-us-note">같은 날 40분 안에 이어서 쓴 기능입니다.</p></div>
   </div>
   ${sec("🎯 고객 접점 5가지 활용도")}<div class="oe-us-tp">${TP.map((t) => `<div class="${t[1] ? "on" : ""}"><b>${t[1] ? "✅" : "⬜"}</b><span>${t[0]}</span><small>${t[2] ? "기록 준비 중" : t[1] ? t[1] + "회" : "안 씀"}</small></div>`).join("")}</div><p class="oe-us-note">5개 중 <b>${TP.filter((t) => t[1]).length}개</b> 활용 · 고객에게 닿는 기능을 많이 쓸수록 상담 기회가 늘어납니다.</p></div>
   ${sec(`📊 기능별 이용 <small>많이 쓴 순 · 직전 ${days}일과 비교</small>`)}${F.length ? `<div class="oe-us-ft"><div class="fh"><span>기능</span><span></span><span>횟수</span><span>직전</span></div>${F.slice(0, 15).map(([k, v]) => { const p = pc[k] || 0; const ch = p ? Math.round((v - p) / p * 100) : null;
      return `<div><span>${hx(k)}</span>${bar(v, fmx)}<b>${usFmt(v)}</b><span class="${ch == null ? "" : ch >= 0 ? "up" : "dn"}">${p ? usFmt(p) + " (" + (ch >= 0 ? "+" : "") + ch + "%)" : "새로 씀"}</span></div>`; }).join("")}</div>` : '<p class="oe-hb-none">기능 이용이 없습니다</p>'}
    ${unusedAll.length ? `<p class="oe-us-note">이 기간에 안 쓴 주요 기능: ${unusedAll.join(" · ")}</p>` : ""}</div>
   ${cmpH}
   ${sec("💡 나에게 도움이 될 점 <small>자동 제안</small>")}${tips.length ? tips.slice(0, 6).map((t) => `<div class="oe-us-tp2"><b>${t[0]}</b><div><strong>${hx(t[1])}</strong><p>${hx(t[2])}</p></div></div>`).join("") : '<p class="oe-hb-none">지금처럼 꾸준히 이용해 주세요 👍</p>'}</div>`;
}
/* ── 월별 요약 ── */
function usMon() {
  const R = {}; const add = (k, f) => { const o = R[k] || (R[k] = { days: new Set(), fn: 0, view: 0, lm: 0 }); f(o); };
  US.logs.rows.forEach((r) => { if (r.c === "결제·포인트") return; const x = new Date(r.t); const k = x.getFullYear() + "-" + usPad(x.getMonth() + 1); add(k, (o) => { o.days.add(usYmd(x)); if (r.c === "콘텐츠") o.view++; else if (r.c !== "접속") o.fn++; }); });
  if (US.learn) Object.entries(US.learn.months).forEach(([k, v]) => add(k, (o) => (o.lm += v)));
  const keys = Object.keys(R).sort().reverse().slice(0, 24);
  return `<div class="oe-us-box"><div class="oe-us-tw"><table class="oe-us-mt"><thead><tr><th>월</th><th>접속일</th><th>기능 이용<br><small>콘텐츠 포함</small></th><th>그중<br>콘텐츠</th><th>학습</th></tr></thead><tbody>
   ${keys.map((k) => { const o = R[k]; return `<tr><td>${k.slice(2, 4)}년 ${Number(k.slice(5, 7))}월</td><td>${o.days.size}일</td><td>${usFmt(o.fn + o.view)}회</td><td>${usFmt(o.view)}회</td><td>${usHm(o.lm)}</td></tr>`; }).join("") || '<tr><td colspan="5" class="oe-hb-none">기록이 없습니다</td></tr>'}</tbody></table></div>
   <p class="oe-us-note">이용 기록은 최근 1년, 학습 시간은 전체 기간 기준입니다.</p></div>`;
}
function hubDraw() {
  const r = H.d; const B = $("oe-hb-b"); if (!r || !B) return;
  const un = r.notices.filter((n) => !n.read).length, um = r.threads.reduce((s, t) => s + (t.unread || 0), 0);
  hubBtn(un + um);
  document.querySelectorAll("#oe-hubw [data-ht]").forEach((b) => { b.classList.toggle("on", b.dataset.ht === H.tab); const n = b.dataset.ht === "notice" ? un : b.dataset.ht === "talk" ? um : 0; b.innerHTML = { notice: "공지", talk: "질문·메시지", me: "내 소속" }[b.dataset.ht] + (n ? ` <i class="oe-hub-n">${n}</i>` : ""); });
  if (H.tab === "notice") {
    B.innerHTML = r.notices.length ? r.notices.map((n) => `<div class="oe-hn${n.read ? "" : " un"}" data-hn="${hx(n.id)}"><div class="oe-pn-t"><span class="oe-tag">${hx(n.kind)}</span> <b>${hx(n.title)}</b>${n.read ? "" : ' <i class="oe-dot">새 공지</i>'}</div><div class="oe-pn-m">${hx(n.byLabel)} · ${hx(hdt(n.at))}</div><div class="oe-cs-txt oe-hn-b" style="display:none">${hx(n.body)}</div></div>`).join("")
      : '<p class="oe-hb-none">최근 90일 동안 온 공지가 없습니다.</p>';
    B.querySelectorAll("[data-hn]").forEach((el) => (el.onclick = async () => { const b = el.querySelector(".oe-hn-b"); const open = b.style.display === "none"; b.style.display = open ? "" : "none";
      const n = r.notices.find((x) => x.id === el.dataset.hn); if (open && n && !n.read) { n.read = true; el.classList.remove("un"); const d = el.querySelector(".oe-dot"); if (d) d.remove(); hubBtn(r.notices.filter((x) => !x.read).length + um); try { await call("orgMember", { action: "n_read", ids: [n.id] }); } catch (_) { /* 무시 */ } } }));
    return;
  }
  if (H.tab === "talk") {
    if (H.th) return chatDraw();
    const L = r.leaders;
    B.innerHTML = `<p class="oe-hb-lead">질문과 메시지는 나와 상대(회사 담당자 또는 리더)만 봅니다. 답이 오면 접속할 때 알려 드립니다.</p>
      <div class="oe-hb-new"><button type="button" class="btn" data-to="company">회사에 질문하기</button>${L.map((l) => `<button type="button" class="btn btn-outline" data-to="${hx(l.uid)}">${hx(l.name)} ${hx(l.title)}에게</button>`).join("")}</div>
      ${r.threads.length ? r.threads.map((t) => `<div class="oe-ht" data-th="${hx(t.id)}"><div class="oe-ht-w"><b>${hx(t.label)}</b> <small>${hx(t.sub)}</small><div class="oe-ht-l">${t.lastSide === "me" ? "나: " : ""}${hx(t.last)}</div></div><span class="oe-ht-t">${hx(hdt(t.lastAt).slice(5))}</span>${t.unread ? `<i class="oe-hub-n">${t.unread}</i>` : ""}</div>`).join("") : '<p class="oe-hb-none">아직 주고받은 질문·메시지가 없습니다.</p>'}`;
    B.querySelectorAll("[data-to]").forEach((b) => (b.onclick = () => { const ex = r.threads.find((t) => t.to === b.dataset.to); H.th = ex ? { id: ex.id } : { to: b.dataset.to }; chatLoad(); }));
    B.querySelectorAll("[data-th]").forEach((b) => (b.onclick = () => { H.th = { id: b.dataset.th }; chatLoad(); }));
    return;
  }
  const m = r.me; const x = r.exitReq;
  B.innerHTML = `<div class="oe-card"><b>${hx(m.name)}</b><br>소속: ${hx(m.path)}<br>${m.rank ? "직급: " + hx(m.rank) + " · " : ""}직함: ${hx(m.position || "-")}<br>사번: ${hx(m.empNo)}${m.joinedAt ? "<br>소속 연결: " + hx(hdt(m.joinedAt).slice(0, 10)) : ""}</div>
    ${r.leaders.length ? `<p class="oe-hb-lead" style="margin-top:12px">내 리더: ${r.leaders.map((l) => hx(l.name + " " + l.title + (l.unit ? " (" + l.unit + ")" : ""))).join(", ")}</p>` : ""}
    <p class="oe-hb-lead">소속·직함이 다르면 「질문·메시지」로 회사에 알려 주세요.</p>
    <div class="oe-xr"><b>소속 해제 신청</b>
    ${x && x.at ? `<p>${hx(hdt(x.at).slice(0, 10))}에 신청했습니다${x.wantDate ? " · 희망일 " + hx(x.wantDate) : ""}. 회사가 확인하면 소속이 해제되고, 다음에 로그인할 때 안내 창이 뜹니다.</p><button type="button" class="oe-cs-out" id="oe-xr-c" style="margin:6px 0 0">신청 취소</button>`
      : `${x && x.rejected ? `<p style="color:#B42318">최근 신청이 반려되었습니다${x.note ? ": " + hx(x.note) : "."}</p>` : ""}<p>회사를 떠나게 되어 단체 소속을 풀고 싶을 때 신청합니다. 회사가 확인하면 소속이 해제됩니다.<br>· 자비아 계정은 그대로이며 개인 회원으로 계속 쓸 수 있습니다(이용료는 개인 회원 기준).<br>· <b>회사 드라이브에 저장된 고객 자료는 회사에 남고, 해제되면 볼 수 없습니다.</b><br>· 해제되면 이 회사 전용 화면이 아닌 첫 화면에서 로그인합니다.</p>
      <button type="button" class="oe-cs-out" id="oe-xr-o" style="margin:6px 0 0">소속 해제 신청하기</button>
      <div id="oe-xr-f" style="display:none"><label>사유 <small>(선택)</small><input id="oe-xr-r" maxlength="200" placeholder="예) 이직 예정"></label><label>희망일 <small>(선택)</small><input type="date" id="oe-xr-d"></label>
      <label class="oe-cs-ck" style="margin-top:8px"><input type="checkbox" id="oe-xr-a"> 위 내용을 확인했습니다</label><button type="button" class="btn btn-full" id="oe-xr-go" disabled>신청하기</button></div>`}</div>`;
  if ($("oe-xr-o")) { $("oe-xr-o").onclick = () => { $("oe-xr-f").style.display = ""; $("oe-xr-o").style.display = "none"; }; $("oe-xr-a").onchange = (e) => { $("oe-xr-go").disabled = !e.target.checked; };
    $("oe-xr-go").onclick = async () => { const b = $("oe-xr-go"); b.disabled = true; let q = null; try { q = await call("orgMember", { action: "exit_req", reason: $("oe-xr-r").value, wantDate: $("oe-xr-d").value, agree: true }); } catch (_) { q = null; }
      if (q && q.success) { toast("소속 해제를 신청했습니다. 회사가 확인합니다.", "success"); hubOpen(); } else { b.disabled = false; toast((q && q.error) || "신청하지 못했습니다.", "error"); } }; }
  if ($("oe-xr-c")) $("oe-xr-c").onclick = async () => { if (!confirm("소속 해제 신청을 취소할까요?")) return; let q = null; try { q = await call("orgMember", { action: "exit_cancel" }); } catch (_) { q = null; } if (q && q.success) { toast("신청을 취소했습니다.", "success"); hubOpen(); } else toast((q && q.error) || "취소하지 못했습니다.", "error"); };
}
async function chatLoad() {
  const B = $("oe-hb-b"); B.innerHTML = '<p class="oe-hb-none">불러오는 중…</p>';
  let r = null; try { r = await call("orgMember", Object.assign({ action: "thread" }, H.th)); } catch (_) { r = null; }
  if (!r || !r.success) { B.innerHTML = `<p class="oe-hb-none">${hx((r && r.error) || "불러오지 못했습니다.")}</p>`; return; }
  H.th = { id: r.id, to: r.to, r }; const t = H.d.threads.find((x) => x.id === r.id); if (t) t.unread = 0;
  chatDraw();
}
function chatDraw() {
  const B = $("oe-hb-b"); const r = H.th.r;
  const name = r.to === "company" ? "회사 담당자" : r.label;
  B.innerHTML = `<button type="button" class="oe-cs-out" id="oe-ch-back" style="margin:0 0 8px">‹ 목록</button><div class="oe-pn-t"><b>${hx(name)}</b>${r.to === "company" ? ' <span class="oe-tag">질문</span>' : ""}</div>
    <div class="oe-chat" id="oe-chat">${r.msgs.length ? r.msgs.map((m) => `<div class="oe-bub${m.mine ? " me" : ""}">${hx(m.text)}<small>${m.mine ? "" : hx(m.byName) + " · "}${hx(hdt(m.at))}</small></div>`).join("") : '<p class="oe-hb-none" style="margin:auto">궁금한 점을 남겨 주세요. 답이 오면 접속할 때 알려 드립니다.</p>'}</div>
    ${r.canSend ? `<div class="oe-chin"><textarea id="oe-ch-t" maxlength="1000" placeholder="${r.to === "company" ? "회사에 물어볼 내용을 적어 주세요" : "메시지를 적어 주세요"}"></textarea><button type="button" class="btn" id="oe-ch-go">보내기</button></div>` : '<p class="oe-hb-lead">지금은 이 리더와 메시지를 주고받을 수 없습니다(조직이나 리더 자리가 바뀌었습니다).</p>'}`;
  const c = $("oe-chat"); c.scrollTop = c.scrollHeight;
  $("oe-ch-back").onclick = () => { H.th = null; hubOpen(); };
  if ($("oe-ch-go")) $("oe-ch-go").onclick = async () => { const tx = $("oe-ch-t").value.trim(); if (!tx) return; const b = $("oe-ch-go"); b.disabled = true;
    let q = null; try { q = await call("orgMember", { action: "send", id: H.th.id && H.th.r.msgs.length ? H.th.id : "", to: H.th.to, text: tx }); } catch (_) { q = null; }
    b.disabled = false; if (!q || !q.success) return toast((q && q.error) || "보내지 못했습니다.", "error");
    H.th.id = q.id; H.th.r.msgs = q.msgs; chatDraw(); };
}

/* ═════ 일반 입구(jarvia.co.kr) — 단체 구성원이 들어오면 전용 입구로 (A-3) ═════ */
/* ★ [2026-12-29] 일반 주소로 로그인한 단체 구성원 — 전용 주소를 알려 주고 「확인」을 누르면 로그인된 채로 옮겨 감(전용 화면이 소속을 다시 확인).
   · 주소 뒤에 붙은 값(알림톡 버튼의 ?page=… 등)은 그대로 가져감 · 다른 팝업보다 위에 뜸 */
function moveNotice(svc, go) {
  if ($("jv-move")) return;
  const addr = location.host + go;
  const w = document.createElement("div"); w.id = "jv-move"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-labelledby", "jv-move-t");
  w.innerHTML = `<style>#jv-move{position:fixed;inset:0;z-index:2147483400;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit}
#jv-move,#jv-move *{box-sizing:border-box}#jv-move .b{background:#fff;border-radius:18px;width:100%;max-width:420px;max-height:70vh;max-height:70dvh;overflow-y:auto;padding:24px 20px 20px;color:#1F2937;font-size:16px;line-height:1.65;word-break:keep-all;overflow-wrap:anywhere;text-align:left}
#jv-move h3{margin:0 0 10px;font-size:20px;line-height:1.4;font-weight:800;color:#15294A}#jv-move p{margin:0 0 12px}
#jv-move .a{display:flex;align-items:center;gap:8px;background:#F1F5FB;border:1px solid #C9D6F2;border-radius:12px;padding:8px 8px 8px 14px;margin:0 0 12px}#jv-move .a b{flex:1;min-width:0;font-size:17px;color:#15294A;user-select:all}
#jv-move .a button{flex:none;min-height:44px;padding:0 14px;border:1px solid #9FB3D9;border-radius:9px;background:#fff;color:#15294A;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer}
#jv-move .s{font-size:14px;color:#5B6878;margin:0}#jv-move .go{display:block;width:100%;min-height:50px;margin-top:18px;border:0;border-radius:12px;background:#15294A;color:#fff;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer}#jv-move .go:disabled{opacity:.6}</style>
<div class="b"><h3 id="jv-move-t"></h3><p>앞으로는 아래 주소에서 로그인해 주세요.</p><div class="a"><b></b><button type="button" class="c">주소 복사</button></div><p class="s">즐겨찾기에 넣어 두시면 편합니다. 확인을 누르면 다시 로그인하지 않고 바로 이동합니다.</p><button type="button" class="go">확인</button></div>`;
  w.querySelector("h3").textContent = svc + " 전용 화면으로 이동합니다";
  w.querySelector(".a b").textContent = addr;
  const c = w.querySelector(".c"), g = w.querySelector(".go");
  c.onclick = async () => { try { await navigator.clipboard.writeText("https://" + addr); c.textContent = "복사됨"; } catch (_) { c.textContent = "길게 눌러 복사"; } };
  g.onclick = () => { g.disabled = true; g.textContent = "이동하는 중…"; location.href = go + location.search + location.hash; };
  document.body.appendChild(w); g.focus();
}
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
    if (md && !md.orgId && md.orgLeftFrom) { const t = md.orgLeftAt; await leftNotice(u.uid, (t && (t.toMillis ? t.toMillis() : (t.seconds || 0) * 1000)) || 0); return; }   // ★ [2026-12-26] 소속이 해제된 회원 — 처음 1회 안내
    if (!md || !md.orgId) return;
    let r = null; try { r = await call("orgMember", { action: "entry" }); } catch (_) { r = null; }
    if (!r || !r.success || !r.member) return;
    let svc = ""; try { const b = await call("orgBrand", { org: r.orgId }); if (b && b.success) svc = b.svcName || b.name || ""; } catch (_) { /* 무시 */ }
    const go = ORGS.includes(r.orgId) ? "/" + r.orgId : "";
    if (go) return moveNotice(svc || "회사", go);   // ★ [2026-12-29] 로그아웃시키지 않고 안내 창 → 확인 → 로그인된 채로 전용 화면
    try { await A.out(); } catch (_) { /* 무시 */ }
    toast((svc || "회사") + " 구성원은 전용 화면에서 로그인해 주세요.", "warning");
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
.oe-boot{position:fixed;left:0;right:0;top:42%;z-index:5;display:flex;flex-direction:column;align-items:center;gap:14px;padding:0 16px;font-size:16px;font-weight:600;color:#3A4A63;text-align:center;word-break:keep-all;pointer-events:none}
.oe-boot i{width:34px;height:34px;border-radius:50%;border:3px solid #D5DCE6;border-top-color:#1B3A5C;animation:oeBoot .9s linear infinite}
@keyframes oeBoot{to{transform:rotate(360deg)}}
#oe-top{display:none;position:fixed;top:0;left:0;right:0;height:60px;z-index:100;background:#0F2440;align-items:center;padding:0 24px;box-sizing:border-box}#app-header.hdr-guest+#oe-top{display:flex}#oe-top img{height:38px;max-width:190px;object-fit:contain}@media(max-width:640px){#oe-top{padding:0 12px}#oe-top img{height:32px;max-width:150px}}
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
html.jv-oe #hdr-logo-img.oe-hdr-img{height:38px!important;max-width:190px;object-fit:contain;order:-1;margin-right:8px}
html.jv-oe .oe-hdr-t{font-size:17px;font-weight:800;letter-spacing:-.2px;white-space:nowrap}
@media(max-width:640px){html.jv-oe.oe-haslogo #hdr-logo-text{display:none!important}html.jv-oe #hdr-logo-img.oe-hdr-img{height:32px!important;max-width:120px;margin-right:0}}
.oe-cs{position:fixed;inset:0;z-index:2147483100;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.oe-cs-box{background:#fff;border-radius:16px;max-width:520px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:24px 22px;box-shadow:0 24px 60px rgba(0,0,0,.25)}
.oe-cs-hd{text-align:center;font-weight:800;font-size:18px;color:#0F2440;margin-bottom:8px}.oe-cs-hd img{max-width:200px;max-height:56px}
.oe-cs-box h3{text-align:center;font-size:19px;margin:6px 0 10px;color:#0F2440;word-break:keep-all}
.oe-cs-lead{font-size:14px;line-height:1.7;color:#374151;margin:0 0 12px;word-break:keep-all}
.oe-cs-txt{white-space:pre-wrap;font-size:13px;line-height:1.75;color:#374151;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;margin-bottom:14px;word-break:keep-all}
.oe-cs-xw{position:sticky;top:4px;height:44px;margin:-16px -14px -28px;z-index:2;text-align:right;pointer-events:none}.oe-cs-x{pointer-events:auto;width:44px;height:44px;margin:0;border:0;border-radius:50%;background:rgba(255,255,255,.94);color:#4B5563;font-size:18px;line-height:44px;cursor:pointer;font-family:inherit;padding:0}
.oe-cs-later{display:block;width:100%;margin-top:8px;min-height:46px;border:1px solid #CBD5E1;border-radius:10px;background:#fff;color:#374151;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit}
.oe-cs-sum{border:1px solid #BFD3EE;background:#EEF5FD;border-radius:12px;padding:14px 16px;margin:18px 0 8px;word-break:keep-all}
.oe-cs-sum h4{margin:0;font-size:17px;line-height:1.5;font-weight:800;color:#0B3D73}.oe-cs-sum p{margin:4px 0 0;font-size:14.5px;line-height:1.6;color:#1F3B5C}
.oe-cs-sum dl{margin:10px 0 0}.oe-cs-sum dl div{display:grid;grid-template-columns:88px minmax(0,1fr);gap:4px 10px;padding:4px 0;font-size:14.5px;line-height:1.6}.oe-cs-sum dt{font-weight:700;color:#0F2440}.oe-cs-sum dd{margin:0;color:#1F2937}
.oe-cs-org{font-size:13px;font-weight:700;color:#6B7280;margin:0 0 4px}.oe-cs-note{font-size:13px;line-height:1.6;color:#6B7280;margin:14px 0 10px;word-break:keep-all}
.oe-cs-ck{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600;margin-bottom:12px;cursor:pointer}
.oe-cs-out{display:block;margin:10px auto 0;background:none;border:0;color:#6B7280;font-size:13px;text-decoration:underline;cursor:pointer;font-family:inherit}
.oe-hub{position:relative;flex:none;height:32px;padding:0 12px;border-radius:16px;border:1px solid #fff;background:#fff;color:#0F2440;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit}
.oe-hub.m{display:none}@media(max-width:1024px){.oe-hub.m{display:inline-block;margin-left:auto}}
.oe-hub-n{display:inline-block;min-width:18px;height:18px;line-height:18px;padding:0 5px;margin-left:5px;border-radius:9px;background:#DC2626;color:#fff;font-size:11px;font-style:normal;font-weight:700;text-align:center;vertical-align:1px}
@media(max-width:640px){.oe-hub.m{height:30px;padding:0 10px;font-size:12.5px}}
.oe-tag{display:inline-block;padding:1px 7px;border-radius:9px;background:#FFF1E6;color:#C2410C;font-size:11px;font-weight:700;vertical-align:1px}
.oe-pn{margin-bottom:12px}.oe-pn-t{font-size:15px;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}.oe-pn-m{font-size:12px;color:#8592A3;margin:2px 0 6px}
.oe-pn .oe-cs-txt{max-height:34vh;overflow:auto;margin-bottom:0}
.oe-hb{max-width:600px;padding:16px 16px 18px;display:flex;flex-direction:column;height:min(640px,calc(100vh - 32px))}
.oe-hb-top{display:flex;align-items:center;gap:8px;margin-bottom:8px}.oe-hb-top b{font-size:17px;color:#0F2440;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.oe-hb-x{margin-left:auto;border:0;background:#F1F3F6;border-radius:999px;width:30px;height:30px;cursor:pointer;font-size:15px;flex:none}
.oe-hb-ld{display:flex;align-items:center;gap:10px;background:#0F2440;color:#fff;border-radius:12px;padding:11px 14px;margin:2px 0 10px;text-decoration:none;box-shadow:0 2px 8px rgba(15,36,64,.18)}.oe-hb-ld:hover{background:#1B3A63}
.oe-hb-ld-i{font-size:20px;flex:none}.oe-hb-ld-t{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.35}.oe-hb-ld-t b{font-size:15px}.oe-hb-ld-t small{font-size:12px;opacity:.8;word-break:keep-all}.oe-hb-ld-a{font-size:22px;flex:none;opacity:.8}
.oe-hb-us{display:flex;align-items:center;gap:10px;width:100%;background:#EEF4FF;color:#0F2440;border:1px solid #C7D7F5;border-radius:12px;padding:10px 14px;margin:0 0 10px;cursor:pointer;font-family:inherit;text-align:left}.oe-hb-us:hover{background:#E1ECFF}
.oe-us{position:fixed;inset:0;z-index:2147483200;background:#F4F6FA;overflow-y:auto;-webkit-overflow-scrolling:touch}.oe-us-in{max-width:880px;margin:0 auto;padding:0 14px 40px;box-sizing:border-box}
.oe-us-hd{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;background:#F4F6FA;padding:14px 0 10px}.oe-us-hd>b{font-size:18px;color:#0F2440;white-space:nowrap}
.oe-us-pd{display:flex;gap:4px;margin-left:auto}.oe-us-pd button{border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:5px 11px;font-size:12.5px;cursor:pointer;font-family:inherit;color:#334155}.oe-us-pd button.on{background:#0F2440;color:#fff;border-color:#0F2440}
.oe-us-me{margin:2px 0 12px;font-size:14px;color:#334155;word-break:keep-all}.oe-us-me small{color:#8592A3;margin-left:4px}
.oe-us-tips{display:grid;gap:8px;margin-bottom:12px}.oe-us-tip{background:#fff;border:1px solid #E2E8F0;border-left:4px solid #3B82F6;border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.55;color:#475569;word-break:keep-all}.oe-us-tip.good{border-left-color:#10B981}.oe-us-tip b{display:block;color:#0F2440;font-size:14px;margin-bottom:2px}
.oe-us-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:12px}.oe-us-c{background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:12px}.oe-us-c small{display:block;font-size:12px;color:#64748B}.oe-us-c b{font-size:24px;color:#0F2440}.oe-us-c b i{font-style:normal;font-size:13px;margin-left:2px;color:#64748B;font-weight:600}.oe-us-c em{display:block;font-style:normal;font-size:11.5px;color:#94A3B8}
.oe-us-box{background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:14px;margin-bottom:12px;min-width:0}.oe-us-box h4{margin:0 0 10px;font-size:15px;color:#0F2440}.oe-us-box h4 small{font-weight:400;font-size:12px;color:#94A3B8;margin-left:4px}.oe-us-note{margin:8px 0 0;font-size:12px;color:#94A3B8;word-break:keep-all}
.oe-us-cm{display:grid;grid-template-columns:72px 1fr;gap:4px 10px;align-items:center;margin-bottom:8px;font-size:13px;color:#475569}.oe-us-cm>div{grid-column:2;display:flex;align-items:center;gap:8px;height:16px}.oe-us-cm>span{grid-row:span 2}.oe-us-cm i{display:block;height:12px;border-radius:6px;background:#CBD5E1;min-width:4px}.oe-us-cm i.me{background:#0F2440}.oe-us-cm em{font-style:normal;font-size:11.5px;color:#64748B;white-space:nowrap}
.oe-us-ch{display:flex;align-items:flex-end;gap:2px;height:140px;padding-bottom:18px;overflow:hidden}.oe-us-col{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;position:relative}.oe-us-col i{display:block;background:#0F2440;border-radius:3px 3px 0 0;min-height:1px}.oe-us-col.we{background:#F1F5F9}.oe-us-col small{position:absolute;bottom:-17px;left:0;font-size:10px;color:#94A3B8;white-space:nowrap}
.oe-us-f{display:grid;grid-template-columns:minmax(0,9em) 1fr 3em;gap:8px;align-items:center;font-size:13px;color:#334155;margin-bottom:6px}.oe-us-f span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.oe-us-f i{display:block;height:10px;border-radius:5px;background:#3B5B8C}.oe-us-f i.t{background:#F97316}.oe-us-f b{text-align:right;color:#0F2440}
.oe-us-pp{display:flex;flex-wrap:wrap;gap:6px}.oe-us-pp span{border:1px solid #CBD5E1;border-radius:999px;padding:4px 10px;font-size:12.5px;color:#334155;background:#F8FAFC}.oe-us-pp span.t{border-color:#FDBA74;color:#9A3412;background:#FFF7ED}
.oe-us-hw{overflow-x:auto}.oe-us-ht{display:grid;grid-template-columns:20px repeat(18,minmax(10px,1fr));gap:2px;margin-bottom:2px;font-size:11px;color:#64748B}.oe-us-ht i{display:block;height:16px;border-radius:3px}.oe-us-ht small{font-size:10px;color:#94A3B8}
.oe-us-rc div{display:flex;gap:10px;font-size:13px;color:#334155;padding:6px 0;border-bottom:1px solid #F1F5F9;word-break:keep-all}.oe-us-rc span{color:#94A3B8;flex:none;font-size:12px;width:76px}
.oe-us-tb{position:sticky;top:52px;z-index:2;display:flex;gap:2px;background:#F4F6FA;border-bottom:1px solid #E2E8F0;margin:0 0 12px;overflow-x:auto;scrollbar-width:none}.oe-us-tb::-webkit-scrollbar{display:none}.oe-us-tb button{flex:none;border:0;background:none;padding:9px 12px;font-size:14px;color:#64748B;cursor:pointer;font-family:inherit;border-bottom:2.5px solid transparent;white-space:nowrap}.oe-us-tb button.on{color:#0F2440;font-weight:700;border-bottom-color:#0F2440}
.oe-us-c.lrn{background:#FFFBEB;border-color:#FDE68A}.oe-us-cards.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
.oe-us-mb{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:16px}.oe-us-mb>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font-size:10.5px;color:#64748B}.oe-us-mb i{display:block;width:100%;max-width:34px;background:#D97706;border-radius:4px 4px 0 0}.oe-us-mb em{font-style:normal;font-size:10px;color:#94A3B8}
.oe-us-lt>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:8px 0;border-bottom:1px solid #F1F5F9;font-size:13px}.oe-us-lt .t{color:#0F2440;font-weight:600;word-break:keep-all}.oe-us-lt .s{color:#94A3B8;font-size:12px}.oe-us-lt .h{color:#334155;text-align:right}.oe-us-lt .p{display:flex;align-items:center;justify-content:flex-end;gap:6px;font-size:12px;color:#475569;white-space:nowrap}.oe-us-lt .p i{display:inline-block;width:70px;height:7px;background:#F1F5F9;border-radius:4px;overflow:hidden}.oe-us-lt .p b{display:block;height:100%;background:#10B981}
.oe-us-fb{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}.oe-us-fb input{flex:1;min-width:140px;border:1px solid #CBD5E1;border-radius:8px;padding:7px 10px;font-size:13.5px;font-family:inherit;box-sizing:border-box}
.oe-us-sg{display:inline-flex;border:1px solid #CBD5E1;border-radius:8px;overflow:hidden;flex:none}.oe-us-sg button{border:0;background:#fff;padding:6px 11px;font-size:12.5px;cursor:pointer;font-family:inherit;color:#334155}.oe-us-sg button+button{border-left:1px solid #E2E8F0}.oe-us-sg button.on{background:#0F2440;color:#fff}
.oe-us-cc{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.oe-us-cc button{border:1px solid #E2E8F0;background:#fff;border-radius:999px;padding:4px 10px;font-size:12.5px;cursor:pointer;font-family:inherit;color:#475569}.oe-us-cc button.on{background:#0F2440;color:#fff;border-color:#0F2440}
.oe-us-dy{margin:12px 0 4px;font-size:13px;font-weight:700;color:#0F2440}.oe-us-dy small{font-weight:400;color:#94A3B8;margin-left:6px}
.oe-us-ur{display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-bottom:1px solid #F1F5F9;font-size:13px;color:#334155}.oe-us-ur .tm{flex:none;width:40px;color:#94A3B8;font-size:12px;padding-top:1px}.oe-us-ur .ct{flex:none;border-radius:5px;padding:1px 6px;font-size:11.5px;font-weight:600}.oe-us-ur .tx{flex:1;min-width:0;word-break:break-all}.oe-us-ur .dv{flex:none;font-size:11px;color:#94A3B8}
.oe-us-ty p{margin:8px 0 0;font-size:13.5px;color:#334155;word-break:keep-all}.oe-us-ty .tag{display:inline-block;background:#EEF2FF;color:#3730A3;border-radius:999px;padding:3px 9px;font-size:12px;margin:3px 4px 0 0}.oe-us-ty .sub{color:#94A3B8;font-size:13px}
.oe-us-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}
.oe-us-h2{display:grid;grid-template-columns:24px repeat(9,minmax(26px,1fr));gap:2px;font-size:11px;min-width:280px}.oe-us-h2>div{height:24px;display:flex;align-items:center;justify-content:center;border-radius:3px}.oe-us-h2 .h{color:#64748B;font-size:10.5px}
.oe-us-kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.oe-us-kv>div{background:#F8FAFC;border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:2px}.oe-us-kv span{font-size:12px;color:#64748B}.oe-us-kv b{font-size:15px;color:#0F2440}
.oe-us-dv{display:flex;height:12px;border-radius:6px;overflow:hidden;margin-bottom:8px}.oe-us-dv i{display:block;height:100%}
.oe-us-fl{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px 0;border-bottom:1px solid #F1F5F9;font-size:13px}.oe-us-fl span{background:#EEF2FF;color:#1E3A8A;border-radius:6px;padding:2px 8px}.oe-us-fl i{font-style:normal;color:#94A3B8}.oe-us-fl b{margin-left:auto;color:#0F2440}
.oe-us-tp{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.oe-us-tp>div{border:1px solid #E2E8F0;border-radius:10px;padding:8px;text-align:center;font-size:12.5px;color:#64748B;display:flex;flex-direction:column;gap:2px;word-break:keep-all}.oe-us-tp>div.on{background:#ECFDF5;border-color:#A7F3D0;color:#065F46}.oe-us-tp small{font-size:11.5px}
.oe-us-ft>div{display:grid;grid-template-columns:minmax(0,9em) 1fr 3.2em minmax(4.5em,auto);gap:8px;align-items:center;font-size:13px;color:#334155;padding:4px 0}.oe-us-ft .fh{font-size:11.5px;color:#94A3B8}.oe-us-ft>div>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.oe-us-ft b{text-align:right;color:#0F2440}.oe-us-ft .up{color:#059669;font-size:12px}.oe-us-ft .dn{color:#DC2626;font-size:12px}
.oe-us-pb{display:block;height:9px;background:#F1F5F9;border-radius:5px;overflow:hidden}.oe-us-pb i{display:block;height:100%;background:#3B5B8C}
.oe-us-tp2{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #F1F5F9}.oe-us-tp2>b{font-size:18px}.oe-us-tp2 strong{font-size:13.5px;color:#0F2440;word-break:keep-all}.oe-us-tp2 p{margin:2px 0 0;font-size:12.5px;color:#64748B;word-break:keep-all}
.oe-us-tw{overflow-x:auto}.oe-us-mt{width:100%;border-collapse:collapse;font-size:13px}.oe-us-mt th{background:#F8FAFC;color:#475569;font-weight:600;padding:8px;border-bottom:1px solid #E2E8F0;text-align:right}.oe-us-mt th:first-child,.oe-us-mt td:first-child{text-align:left}.oe-us-mt td{padding:8px;border-bottom:1px solid #F1F5F9;text-align:right;color:#334155}.oe-us-mt th small{font-weight:400;color:#94A3B8}
@media(max-width:640px){.oe-us-mt{font-size:12px}.oe-us-mt th,.oe-us-mt td{padding:7px 4px}.oe-us-g2{grid-template-columns:1fr}.oe-us-tp{grid-template-columns:repeat(2,minmax(0,1fr))}.oe-us-cards.c4{grid-template-columns:repeat(2,minmax(0,1fr))}.oe-us-ft>div{grid-template-columns:minmax(0,7em) 1fr 2.6em minmax(4em,auto);gap:6px}}
.oe-us-pv2{display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;color:#475569}.oe-us-pv2 ul{margin:4px 0 0;padding-left:18px;line-height:1.6}.oe-us-pv2 b{color:#0F2440}
@media(max-width:900px){.oe-us-cards{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:640px){.oe-us-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.oe-us-pv2 {grid-template-columns:1fr}.oe-us-hd>b{font-size:16px}.oe-us-c b{font-size:21px}}
.oe-hb-tabs{display:flex;gap:4px;border-bottom:1px solid #E5E7EB;margin-bottom:10px}.oe-hb-tabs button{flex:1;border:0;background:none;padding:9px 4px;font-size:14px;font-weight:700;color:#6B7280;border-bottom:3px solid transparent;cursor:pointer;font-family:inherit;white-space:nowrap}
.oe-hb-tabs button.on{color:#0F2440;border-bottom-color:#0F2440}
.oe-hb-b{flex:1;overflow-y:auto;min-height:0;display:flex;flex-direction:column}
.oe-hb-none{color:#8592A3;font-size:13.5px;text-align:center;margin:24px 0}.oe-hb-lead{font-size:12.5px;color:#6B7280;line-height:1.6;margin:0 0 10px;word-break:keep-all}
.oe-hn{padding:11px 4px;border-bottom:1px solid #EEF1F5;cursor:pointer}.oe-hn.un .oe-pn-t b{color:#0F2440}.oe-hn .oe-cs-txt{margin:6px 0 0}.oe-dot{font-style:normal;font-size:11px;color:#DC2626;font-weight:700}
.oe-hb-new{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.oe-hb-new .btn{height:36px;padding:0 12px;font-size:13px;flex:1 1 140px;min-width:0;white-space:normal;line-height:1.2}
.oe-ht{display:flex;gap:8px;align-items:flex-start;padding:11px 4px;border-bottom:1px solid #EEF1F5;cursor:pointer}.oe-ht-w{flex:1;min-width:0}.oe-ht-w small{color:#8592A3}.oe-ht-l{font-size:13px;color:#5B6878;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}.oe-ht-t{flex:none;font-size:11.5px;color:#8592A3}
.oe-chat{flex:1;min-height:140px;overflow-y:auto;background:#F4F6FA;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;margin-top:8px}
.oe-bub{max-width:84%;padding:8px 11px;border-radius:12px;font-size:14px;line-height:1.6;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;background:#fff;border:1px solid #E5E7EB;align-self:flex-start}
.oe-bub.me{align-self:flex-end;background:#E8EEFB;border-color:#C9D6F2}.oe-bub small{display:block;font-size:11px;color:#8592A3;margin-top:3px}
.oe-chin{display:flex;gap:8px;margin-top:8px;align-items:flex-end}.oe-chin textarea{flex:1;min-width:0;height:60px;border:1px solid #D5DBE5;border-radius:8px;padding:8px 10px;font-size:15px;font-family:inherit;resize:none}.oe-chin .btn{flex:none;height:44px;padding:0 14px}
.oe-xr{margin-top:14px;padding:12px 14px;border:1px solid #E5E7EB;border-radius:10px;font-size:13px;line-height:1.7;color:#374151;word-break:keep-all}.oe-xr p{margin:6px 0 0}
.oe-xr label{display:block;margin-top:8px;font-weight:600;font-size:13px}.oe-xr label small{font-weight:400;color:#8592A3}.oe-xr input[type=date],.oe-xr input:not([type]){display:block;width:100%;margin-top:4px;padding:8px 10px;border:1px solid #D5DBE5;border-radius:8px;font-size:15px;font-family:inherit;box-sizing:border-box}
@media(max-width:640px){#oe-hubw{padding:0;align-items:flex-end}.oe-hb{max-width:none;height:calc(100vh - 40px);border-radius:16px 16px 0 0}}`;
  document.head.appendChild(st);
  bootNote();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
} else {
  generalWatch();   // 일반 주소 — 단체 표시가 있는 회원만 확인
}
