/* ═══════════════════════════════════════════════════════════════
   단체가입회사 (B2B · 자비아 리더스) — 본사 관리자 화면  [2026-12-11 신설 · 1단계]
   · admin.html 「🏢 단체가입회사」 메뉴에서 불러 씀 (mountOrg)
   · 데이터는 모두 서버 함수 orgAdmin 으로만 읽고 쓴다(장부는 브라우저 접근 금지)
   · 명단 파일의 이름 칸은 가입 본인 확인용으로만 서버에 보냄 — 서버는 이름을 저장하지 않고 지문만 남김(2026-12-14)
   ═══════════════════════════════════════════════════════════════ */
const O = { ready: false, view: "list", orgId: "", tab: "admins", d: null, pv: null, rows: null };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString("ko-KR");
const fd = (s) => { if (!s) return "-"; const t = String(s), ms = /T.*Z$/.test(t) ? Date.parse(t) : NaN; return (ms ? new Date(ms + 9 * 3600e3).toISOString() : t).slice(0, 16).replace("T", " "); };   /* ★ [2026-12-24] 서버 시각(UTC)을 한국 시각으로 */
const RK = { company: "회사 전체관리자" };
const ACT = { inq_send: "본사에 보낸 글", inq_reply: "본사 답변", inq_status: "문의 상태 변경", demo_until: "체험 기간 변경", demo_end: "체험 끝내기", demo_account: "체험 계정 변경", drive_connect: "회사 드라이브 연결", drive_disconnect: "회사 드라이브 연결 끊기", org_create: "단체 생성", org_update: "정보 수정", titles_save: "직함 목록 저장", roster_commit: "명단 확정", admin_create: "계정 발급", admin_reset: "비밀번호 재발급", admin_status: "계정 상태 변경", admin_rename: "발급 이름 수정", leader_set: "리더 자리 지정", stats_run: "이용 집계 실행", pw_change: "비밀번호 변경(회사)", admin_profile: "관리자 정보 등록·휴대폰 인증", consent_company_terms: "운영 규정 동의", consent_privacy_ack: "열람 책임 확인" };
const ACC = { view_member: "구성원 상세", report_member: "활용 리포트", hq_open: "본사 단체 열기", hq_open_leaders: "본사 리더스 열람" };
/* ★ [2026-12-23] 체험용 단체 — 엑셀용과 영업용(다른 회사에 보여 주는 것) */
const DEMOS = [
  { id: "hklife-demo", name: "본사 시연용 체험 단체 · 한국생명 (hklife-demo)", leader: "서울본부장", desc: "우리가 직접 보여 줄 때 쓰는 것(기간 제한 없음) · 업체에 줄 때는 위 「업체에 체험판 보내기」를 씁니다 · 회사·조직·이름·이용·실적 모두 가상 · 실제 회원 장부와 섞이지 않음" },
  { id: "excel-demo", name: "엑셀용 체험 단체 (excel-demo)", leader: "Win본부장", desc: "엑셀 관리자에게만 보여 주는 것(조직·인원 구조가 실제 — 다른 회사에 보여 주지 않음) · 런칭 직전에 지움" },
];
const $o = (id) => document.getElementById(id);

async function api(data) {
  const r = (await O.call(data)).data || {};
  if (!r.success) throw new Error(r.error || "처리하지 못했습니다.");
  return r;
}
function busy(btn, on, txt) { if (!btn) return; if (on) { btn.dataset.t = btn.textContent; btn.textContent = txt || "처리 중…"; btn.disabled = true; } else { btn.textContent = btn.dataset.t || btn.textContent; btn.disabled = false; } }

export async function mountOrg(o) {
  O.root = o.root; O.toast = o.toast || ((m) => alert(m));
  O.call = (data) => o.httpsCallable(o.functions, "orgAdmin", { timeout: 300000 })(data);
  O.drive = (data) => o.httpsCallable(o.functions, "orgDrive", { timeout: 60000 })(data);   /* ★ [2026-12-23] 회사 드라이브 상태 */
  O.inq = (data) => o.httpsCallable(o.functions, "orgInquiry", { timeout: 120000 })(data);   /* ★ [2026-12-28] 단체 문의함 */
  if (!O.ready) { O.ready = true; injectCss(); }
  O.view = "list"; await renderList();
}

/* ═════ ★ [2026-12-28] 단체 문의함 — 단체 전체관리자가 보낸 오류·개선 제안·사용 문의 (서버 org/inq.js · orgInquiry) ═════ */
const Q = { list: [], f: "", id: "", files: [], up: 0 };
const QS = { new: ["접수", "red"], doing: ["확인 중", "org"], done: ["완료", "grn"] };
const qKb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + "MB" : Math.max(1, Math.round(n / 1024)) + "KB");
async function inq(action, d) { const r = (await O.inq(Object.assign({ action }, d || {}))).data || {}; if (!r.success) throw new Error(r.error || "처리하지 못했습니다."); return r; }
async function qCount() { try { const n = (await inq("hq_count")).n, b = $o("og-iqn"); if (b) { b.textContent = n; b.hidden = !n; } if (window.badgeSet) window.badgeSet("p-org", n); } catch (e) { console.warn("[단체 문의함]", e.message); } }
async function renderInq() {
  O.view = "inq"; Q.id = "";
  O.root.innerHTML = `<div id="org-app"><div class="og-h"><button class="og-btn sec" id="og-back">← 단체 목록</button><h2>✉ 단체 문의함</h2></div>
   <p class="og-lead">단체의 회사 전체관리자가 보낸 오류·개선 제안·사용 문의입니다. 답변은 그 회사 관리자 화면에 바로 보입니다(이름은 「자비아 본사」로 표시). 첨부파일은 완료 90일 뒤 자동으로 지워집니다.</p>
   <div class="og-row" id="iq-fs" style="margin-bottom:10px"></div><div id="iq-l" class="og-empty">불러오는 중…</div></div>`;
  $o("og-back").onclick = () => { O.view = "list"; renderList(); };
  try { Q.list = (await inq("hq_list")).list; } catch (e) { const l = $o("iq-l"); if (l) l.textContent = "불러오지 못했습니다: " + e.message; return; }
  qPaint(); qCount();
}
function qPaint() {
  const l = $o("iq-l"); if (!l) return; const cnt = (k) => Q.list.filter((x) => !k || x.status === k).length;
  $o("iq-fs").innerHTML = [["", "전체"], ["new", "접수"], ["doing", "확인 중"], ["done", "완료"]].map(([k, t]) => `<button class="og-btn sm ${Q.f === k ? "" : "sec"}" data-qf="${k}">${t} ${cnt(k)}</button>`).join("");
  $o("iq-fs").querySelectorAll("[data-qf]").forEach((b) => (b.onclick = () => { Q.f = b.dataset.qf; qPaint(); }));
  const v = Q.list.filter((x) => !Q.f || x.status === Q.f); l.className = v.length ? "og-box" : "og-empty";
  l.innerHTML = v.length ? v.map((x) => `<button class="iq-r" data-q="${esc(x.id)}"><span class="og-tag ${QS[x.status][1]}">${QS[x.status][0]}</span><b>${esc(x.title)}${x.unread ? ' <i>● 새 글</i>' : ""}</b><span>${esc(x.orgName)} · ${esc(x.kindKo)}${x.files ? " · 첨부 " + x.files : ""} · ${fd(x.updatedAt)}</span></button>`).join("") : "글이 없습니다.";
  l.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => qOpen(b.dataset.q)));
}
async function qOpen(id, item) {
  if (!item) { try { item = (await inq("hq_get", { id })).item; } catch (e) { return O.toast(e.message, "error"); } qCount(); }
  if (Q.id !== id) { Q.id = id; Q.files = []; }
  O.root.innerHTML = `<div id="org-app"><div class="og-h"><button class="og-btn sec" id="og-back">← 문의함</button><h2>${esc(item.title)}</h2></div>
   <div class="og-meta" style="margin:0 0 10px"><span class="og-tag ${QS[item.status][1]}">${QS[item.status][0]}</span> ${esc(item.orgName)} · ${esc(item.kindKo)} · ${esc(item.byName)} · ${fd(item.at)}</div>
   ${item.msgs.map((m) => `<div class="og-box iq-m ${m.from === "hq" ? "hq" : ""}"><div class="og-meta" style="margin:0 0 4px"><b>${m.from === "hq" ? "자비아 본사 · " : ""}${esc(m.name)}</b> · ${fd(m.at)}</div><div class="iq-t">${esc(m.text)}</div>
     ${m.files.length ? `<div class="og-chips" style="margin-top:8px">${m.files.map((f) => (f.gone ? `<span class="og-chip">📎 ${esc(f.name)} (보관 기간 지남)</span>` : `<button class="og-chip" style="cursor:pointer" data-fg="${esc(f.id)}">📎 ${esc(f.name)} · ${qKb(f.size)}</button>`)).join("")}</div>` : ""}</div>`).join("")}
   <div class="og-box" id="iq-d"><b>답변</b><textarea id="iq-x" rows="5" maxlength="3000" style="margin-top:8px" placeholder="회사 관리자 화면에 그대로 보입니다."></textarea>
    <div class="og-row" style="margin-top:8px"><button class="og-btn sec sm" id="iq-pick">📎 파일 고르기</button><span class="og-meta" style="margin:0">사진·PDF·엑셀 5개, 하나에 10MB · 화면 캡처는 Ctrl+V</span></div><input type="file" id="iq-f" multiple accept="image/*,.pdf,.xlsx,.xls" hidden><div class="og-chips" id="iq-fl" style="margin-top:8px"></div>
    <div class="og-act">${item.status === "done" ? "" : `<button class="og-btn sec" data-qs="${item.status === "new" ? "doing" : "done"}">${item.status === "new" ? "확인 중으로" : "답변 없이 완료"}</button>`}<button class="og-btn sec" data-qr="doing">답변하고 확인 중</button><button class="og-btn" data-qr="done">답변하고 완료</button></div></div></div>`;
  $o("og-back").onclick = renderInq; qFiles();
  $o("iq-pick").onclick = () => $o("iq-f").click(); $o("iq-f").onchange = (e) => { qAdd(e.target.files); e.target.value = ""; };
  $o("iq-d").onpaste = (e) => { const f = [...((e.clipboardData && e.clipboardData.files) || [])]; if (f.length) { e.preventDefault(); qAdd(f); } };
  $o("iq-d").ondragover = (e) => e.preventDefault(); $o("iq-d").ondrop = (e) => { e.preventDefault(); qAdd(e.dataTransfer.files); };
  O.root.querySelectorAll("[data-fg]").forEach((b) => (b.onclick = () => qGet(b)));
  O.root.querySelectorAll("[data-qs]").forEach((b) => (b.onclick = async () => { busy(b, true); try { const r = await inq("hq_status", { id, status: b.dataset.qs }); O.toast("바꿨습니다.", "success"); qOpen(id, r.item); qCount(); } catch (e) { O.toast(e.message, "error"); busy(b, false); } }));
  O.root.querySelectorAll("[data-qr]").forEach((b) => (b.onclick = async () => {
    const text = $o("iq-x").value.trim(); if (Q.up) return O.toast("첨부를 올리는 중입니다.", "error"); if (!text && !Q.files.length) return O.toast("답변을 넣어 주세요.", "error");
    busy(b, true); try { const r = await inq("hq_reply", { id, text, status: b.dataset.qr, files: Q.files.map((f) => f.id) }); Q.files = []; O.toast("답변을 보냈습니다.", "success"); qOpen(id, r.item); qCount(); } catch (e) { O.toast(e.message, "error"); busy(b, false); }
  }));
}
function qFiles() { const el = $o("iq-fl"); if (!el) return; el.innerHTML = Q.files.map((f, i) => `<span class="og-chip">📎 ${esc(f.name)} <small>${qKb(f.size)}</small> <button data-fx="${i}" aria-label="첨부 빼기" style="border:0;background:none;color:#B42318;cursor:pointer">✕</button></span>`).join("") + (Q.up ? '<span class="og-chip">올리는 중…</span>' : ""); el.querySelectorAll("[data-fx]").forEach((b) => (b.onclick = () => { Q.files.splice(+b.dataset.fx, 1); qFiles(); })); }
async function qAdd(fs) {
  const id = Q.id;
  for (const f of [...fs]) {
    if (Q.files.length + Q.up >= 5) { O.toast("첨부는 한 번에 5개까지입니다.", "error"); break; }
    if (f.size > 10 * 1048576) { O.toast("파일은 하나에 10MB까지 올릴 수 있습니다.", "error"); continue; }
    Q.up++; qFiles();
    try { const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = no; r.readAsDataURL(f); }); const r = await inq("file_put", { id, name: f.name, b64 }); if (Q.id === id) Q.files.push(r.file); }
    catch (e) { O.toast(e.message || "올리지 못했습니다.", "error"); } finally { Q.up--; qFiles(); }
  }
}
async function qGet(b) {
  if (b.dataset.on) return; b.dataset.on = "1"; const t = b.textContent; b.textContent = "여는 중…";
  try {
    const r = await inq("file_get", { fileId: b.dataset.fg }), bin = atob(r.b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    const u = URL.createObjectURL(new Blob([a], { type: r.type }));
    if (/^image\//.test(r.type)) { const im = document.createElement("img"); im.src = u; im.alt = r.name; im.className = "iq-i"; b.closest(".iq-m").appendChild(im); }
    else { delete b.dataset.on; const x = document.createElement("a"); x.href = u; x.download = r.name; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  } catch (e) { delete b.dataset.on; O.toast(e.message, "error"); } finally { b.textContent = t; }
}

/* ═════ 목록 ═════ */
async function renderList() {
  O.root.innerHTML = `<div id="org-app"><div class="og-h"><h2>🏢 단체가입회사</h2><button class="og-btn sec" id="og-iq">✉ 단체 문의함 <span class="og-tag red" id="og-iqn" hidden></span></button><button class="og-btn" id="og-new">+ 새 단체 등록</button></div>
  <p class="og-lead">회사 단위로 자비아를 쓰는 단체(B2B)를 등록하고 조직표·명단·단체 관리자 계정을 관리합니다. 명단은 <b>사번·소속·직급·직책만</b> 저장합니다. 이름은 가입 때 본인 확인용 지문으로만 바꿔 두고 이름 자체는 저장하지 않습니다.</p>
  <div id="og-list" class="og-empty">불러오는 중…</div>
  <div class="og-box" style="margin-top:16px" id="og-dc"><b>업체에 체험판 보내기 · 한국생명</b> <span class="og-meta">업체마다 따로 만들어 서로의 내용이 보이지 않습니다 · 기간이 지나면 저절로 닫힙니다</span>
    <div class="og-grid" style="margin-top:10px"><label>업체 이름 *<input id="dc-co" maxlength="40" placeholder="예) ○○금융서비스"><small>본사만 봅니다. 체험 화면에는 나오지 않습니다.</small></label><label>받는 분<input id="dc-ps" maxlength="30" placeholder="예) 영업지원팀 김부장"></label>
     <label>끝나는 날 *<input id="dc-un" type="date"><span class="og-row" style="gap:6px">${[7, 14, 30].map((n) => `<button type="button" class="og-btn sec sm" data-dq="${n}">${n}일</button>`).join("")}</span></label></div>
    <div class="og-grid" style="margin-top:12px">${accForm("dc", "비우면 자동으로 만듭니다")}</div>
    <div class="og-meta">여기서 정한 비밀번호는 다시 안내할 수 있게 본사 화면에 그대로 보입니다. 평소 쓰는 비밀번호는 넣지 마세요.</div>
    <div class="og-act"><button class="og-btn" id="dc-go">체험판 만들기</button></div><div id="dc-r"></div><div id="dc-l" class="og-meta">불러오는 중…</div></div>
  ${DEMOS.map((d) => `<div class="og-box" style="margin-top:16px"><b>${d.name}</b> <span class="og-meta">${d.desc}</span>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="og-btn" data-db="${d.id}">체험 자료 만들기 · 다시 만들기</button><button class="og-btn sec" data-dw="${d.id}">체험 자료 전부 지우기</button></div>
    <div id="og-dr-${d.id}" class="og-meta" style="margin-top:10px;line-height:1.8"></div></div>`).join("")}</div>`;
  $o("og-new").onclick = () => openNew();
  $o("og-iq").onclick = renderInq; qCount();   /* ★ [2026-12-28] */
  O.root.querySelectorAll("[data-db]").forEach((x) => (x.onclick = async (e) => {
    const id = x.dataset.db, D = DEMOS.find((d) => d.id === id), out = $o("og-dr-" + id);
    if (!confirm(`${D.name}를 새로 만듭니다. 이미 있으면 가상 자료를 오늘 기준으로 다시 만들며, 체험 계정 비밀번호는 그대로 유지됩니다. 진행할까요?`)) return;
    busy(e.target, true, "만드는 중… (1~2분)");
    try { const r = await api({ action: "demo_build", demoId: id }); const url = location.origin + r.url;
      out.innerHTML = `✓ 가상 구성원 ${fmt(r.people)}명(가입 ${fmt(r.joined)}명) · 조직 ${fmt(r.units)}개 · 이용 ${fmt(r.days)}일 · 실적 ${r.months[0]} ~ ${r.months[r.months.length - 1]}<br>
        주소: <a href="${esc(url)}" target="_blank">${esc(url)}</a><br>${r.accounts.map((a) => `<b>${a.role === "company" ? "회사 전체관리자" : `리더(${D.leader})`}</b> 아이디 <b>${esc(a.loginId)}</b> · 비밀번호 <b>${esc(a.password)}</b>`).join("<br>")}${r.unitCount ? `<br><b>사업단별 아이디 ${r.unitCount}개</b> — 단체 상세 「기본 정보」에서 목록을 보고 복사합니다.` : ""}
        <br><span class="og-meta">※ 이 주소·계정은 단체 상세 「기본 정보」의 「체험 접속 정보」에서 언제든 다시 볼 수 있습니다.</span>`;
      O.toast("체험 단체를 만들었습니다."); await refreshListOnly(); }
    catch (err) { out.textContent = "만들지 못했습니다: " + err.message; } finally { busy(e.target, false); }
  }));
  O.root.querySelectorAll("[data-dw]").forEach((x) => (x.onclick = async (e) => {
    const id = x.dataset.dw, D = DEMOS.find((d) => d.id === id), out = $o("og-dr-" + id);
    if (!confirm(`${D.name}의 가상 자료와 체험 계정을 모두 지웁니다. 되돌릴 수 없습니다. 진행할까요?`)) return;
    busy(e.target, true, "지우는 중…");
    try { const r = await api({ action: "demo_wipe", demoId: id }); out.textContent = `✓ 체험 자료를 지웠습니다 (${fmt(r.deleted)}건).`; O.toast("체험 자료를 지웠습니다."); await refreshListOnly(); }
    catch (err) { out.textContent = "지우지 못했습니다: " + err.message; } finally { busy(e.target, false); }
  }));
  demoCopies();
  const refreshListOnly = async () => { try { await loadList(); } catch (_) { /* 무시 */ } };
  await loadList();
}
/* 체험 계정 아이디·비밀번호 칸 — 새로 만들기(dc)·바꾸기(da) 공용 */
const accForm = (p, hint) => [["c", "관리자 화면"], ["l", "리더 화면"]].map(([k, t]) => `<label>${t} 아이디<input id="${p}-${k}i" maxlength="20" autocomplete="off" placeholder="${hint}"><small>영문 소문자로 시작, 4~20자</small></label><label>${t} 비밀번호<input id="${p}-${k}p" maxlength="60" autocomplete="off" placeholder="${hint}"><small>8자 이상, 영문과 숫자 모두</small></label>`).join("");
const accVals = (p) => ({ companyId: $o(p + "-ci").value.trim(), companyPw: $o(p + "-cp").value.trim(), leaderId: $o(p + "-li").value.trim(), leaderPw: $o(p + "-lp").value.trim() });
/* ═════ ★ [2026-12-23] 업체별 체험판 — 만들기·접속 정보·기간 바꾸기·끝내기·삭제 ═════ */
async function demoCopies() {
  const plus = (n) => new Date(Date.now() + 9 * 3600e3 + (n - 1) * 864e5).toISOString().slice(0, 10);   // 오늘을 하루로 셈
  const un = $o("dc-un"); if (!un) return; un.min = plus(1); un.max = plus(91); un.value = plus(14);
  O.root.querySelectorAll("[data-dq]").forEach((b) => (b.onclick = () => { un.value = plus(+b.dataset.dq); }));
  const card = (r, co, until) => {
    const url = location.origin + r.url; const nm = (a) => (a.role === "company" ? "회사 관리자 화면" : "본부장(리더) 화면");
    const txt = [`주소: ${url}`].concat(r.accounts.map((a) => `${nm(a)}: 아이디 ${a.loginId} / 비밀번호 ${a.password}`), [`이용 기간: ${until}까지`, "※ 화면의 회사·이름·숫자는 모두 가상입니다."]).join("\n");
    $o("dc-r").innerHTML = `<div class="og-pw"><b>${esc(co)} 체험판 접속 정보</b><div style="white-space:pre-wrap;margin:6px 0">${esc(txt)}</div><button class="og-btn sec sm" id="dc-cp">안내문 복사</button></div>`;
    $o("dc-cp").onclick = async () => { try { await navigator.clipboard.writeText(txt); O.toast("복사했습니다."); } catch (_) { O.toast("복사하지 못했습니다 — 직접 선택해 복사해 주세요."); } };
    $o("dc-r").scrollIntoView({ block: "nearest" });
  };
  $o("dc-go").onclick = async (ev) => {
    const co = $o("dc-co").value.trim(); if (!co) return O.toast("업체 이름을 넣어 주세요.", "error");
    busy(ev.target, true, "만드는 중… (1~2분)");
    try { const r = await api({ action: "demo_issue", company: co, person: $o("dc-ps").value.trim(), until: un.value, ...accVals("dc") }); card(r, co, r.until); ["dc-co", "dc-ps", "dc-ci", "dc-cp", "dc-li", "dc-lp"].forEach((i) => ($o(i).value = "")); O.toast("체험판을 만들었습니다.", "success"); await list(); }
    catch (e) { O.toast(e.message, "error"); } finally { busy(ev.target, false); }
  };
  async function list() {
    const el = $o("dc-l"); if (!el) return; let r; try { r = await api({ action: "demo_copies" }); } catch (e) { el.textContent = "목록을 불러오지 못했습니다: " + e.message; return; }
    if (!r.list.length) { el.textContent = "아직 보낸 체험판이 없습니다."; return; }
    const left = (u) => Math.round((Date.parse(u) - Date.parse(r.today)) / 864e5);
    el.innerHTML = r.list.map((x) => `<div style="border-top:1px solid #EEF1F5;padding:12px 0;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center">
      <div style="flex:1 1 260px;min-width:0"><b style="font-size:14px;color:#1F2A37">${esc(x.company)}</b>${x.person ? ` <span>${esc(x.person)}</span>` : ""} ${x.expired ? '<span class="og-tag red">끝남</span>' : `<span class="og-tag ${left(x.until) <= 3 ? "org" : "grn"}">${left(x.until) ? left(x.until) + "일 남음" : "오늘까지"}</span>`}
       <div>${esc(x.from)} ~ ${esc(x.until < x.from ? x.from : x.until)} · 최근 로그인 ${x.lastLoginAt ? esc(wKst(x.lastLoginAt)) : "없음"}</div><div style="overflow-wrap:anywhere">아이디 ${esc(x.ids)}</div></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">${[["info", "접속 정보"], ["acc", "계정 바꾸기"], ["until", x.expired ? "다시 열기" : "기간 바꾸기"], ["see", "화면 보기"]].concat(x.expired ? [] : [["end", "바로 끝내기"]], [["del", "삭제"]]).map(([k, t]) => `<button class="og-btn sec sm" data-dk="${k}" data-id="${x.orgId}">${t}</button>`).join("")}</div></div>`).join("");
    el.querySelectorAll("[data-dk]").forEach((b) => (b.onclick = async () => {
      const x = r.list.find((y) => y.orgId === b.dataset.id), k = b.dataset.dk;
      if (k === "see") return void window.open(x.url + "?hq=1", "_blank");
      if (k === "acc") {
        $o("dc-r").innerHTML = `<div class="og-pw"><b>${esc(x.company)} 계정 바꾸기</b> <span class="og-meta">지금 아이디 ${esc(x.ids)} · 바꿀 칸만 넣으세요. 바꾸면 그 계정은 바로 로그아웃됩니다.</span><div class="og-grid" style="margin-top:8px">${accForm("da", "그대로 두려면 비움")}</div><div class="og-act"><button class="og-btn sec" id="da-x">취소</button><button class="og-btn" id="da-go">바꾸기</button></div></div>`;
        $o("da-x").onclick = () => ($o("dc-r").innerHTML = ""); $o("dc-r").scrollIntoView({ block: "nearest" });
        $o("da-go").onclick = async (ev) => { busy(ev.target, true); try { const y = await api(Object.assign({ action: "demo_account", demoId: x.orgId }, accVals("da"))); O.toast("바꿨습니다.", "success"); await list(); card(y, x.company, x.until); } catch (e) { O.toast(e.message, "error"); busy(ev.target, false); } };
        return;
      }
      let q;
      if (k === "until") { const v = prompt(`${x.company} 체험판이 끝나는 날을 넣어 주세요. (오늘부터 ${r.maxDays}일까지)\n예) 2027-01-31`, x.expired ? plus(7) : x.until); if (!v) return; q = { action: "demo_until", until: v.trim() }; }
      if (k === "end") { if (!confirm(`${x.company} 체험판을 지금 끝낼까요?\n바로 로그아웃되고 들어올 수 없습니다. 나중에 「다시 열기」로 열 수 있습니다.`)) return; q = { action: "demo_until", end: true }; }
      if (k === "del") { if (!confirm(`${x.company} 체험판과 그 안의 내용을 모두 지웁니다. 되돌릴 수 없습니다. 지울까요?`)) return; q = { action: "demo_wipe" }; }
      busy(b, true, "…");
      try { if (k === "info") { card(await api({ action: "demo_info", demoId: x.orgId }), x.company, x.until); busy(b, false); return; }
        await api(Object.assign(q, { demoId: x.orgId })); O.toast(k === "del" ? "지웠습니다." : k === "end" ? "끝냈습니다." : "기간을 바꿨습니다.", "success"); $o("dc-r").innerHTML = ""; await list(); }
      catch (e) { O.toast(e.message, "error"); busy(b, false); }
    }));
  }
  await list();
}
async function loadList() {
  try {
    const r = await api({ action: "list" });
    const el = $o("og-list"); el.className = ""; el.innerHTML = "";
    if (!r.orgs.length) { el.className = "og-empty"; el.textContent = "아직 등록된 단체가 없습니다. 「새 단체 등록」으로 시작하세요."; return; }
    el.innerHTML = `<div class="og-cards">${r.orgs.map((g) => `<button class="og-card" data-id="${esc(g.orgId)}">
      <div class="og-ct">${g.color ? `<i style="background:${esc(g.color)}"></i>` : ""}${esc(g.name)} <small>${esc(g.orgId)}</small>${g.demo ? '<span class="og-tag">체험용</span>' : ""}${g.status !== "active" ? '<span class="og-tag red">이용 중지</span>' : ""}</div>
      <div class="og-cs">${esc(g.svcName || "서비스명 미정")}</div>
      <div class="og-cm"><span>명단 <b>${fmt(g.rosterCount)}</b></span><span>가입 <b>${fmt(g.memberCount)}</b></span><span>조직 <b>${fmt(g.unitsCount)}</b></span><span>리더스 권한 <b>${g.adminCount}</b></span><span>알림톡 <b class="${g.walletBalance < 0 ? "og-neg" : g.walletBalance < g.walletLow ? "og-low" : ""}">${fmt(g.walletBalance)}P</b></span></div>
      <div class="og-cd">계약 ${esc(g.contractFrom || "-")} ~ ${esc(g.contractTo || "")} · 석수 ${fmt(g.seats)} · ${g.termsAgreedAt ? "회사 약관 동의 " + esc(fd(g.termsAgreedAt).slice(0, 10)) : "회사 약관 미동의"}</div><div class="og-cd" data-drv="${esc(g.orgId)}">회사 드라이브 확인 중…</div></button>`).join("")}</div>`;
    el.querySelectorAll(".og-card").forEach((b) => (b.onclick = () => openOrg(b.dataset.id)));
    /* ★ [2026-12-23] 회사 드라이브 상태를 글로 한 줄 — 목록을 먼저 보이고 뒤에서 채움 */
    el.querySelectorAll("[data-drv]").forEach(async (d) => {
      let r = null; try { r = (await O.drive({ action: "status", orgId: d.dataset.drv })).data; } catch (_) { /* 아래에서 안내 */ }
      if (!r || !r.success) { d.textContent = "회사 드라이브 상태를 확인하지 못했습니다"; return; }
      const gb = (n) => (n / 1073741824).toFixed(1) + "GB"; const full = r.on && r.limit && r.usage / r.limit >= 0.85;
      d.textContent = r.on ? `회사 드라이브 연결됨 · ${r.email}${r.limit ? ` · ${gb(r.usage)} / ${gb(r.limit)} 사용` : ""}${full ? " · 용량 부족" : ""}${r.demo ? " (가상)" : ""}` : r.broken ? "회사 드라이브 연결 끊김 · 다시 연결 필요" : "회사 드라이브 연결 안 됨";
      d.style.color = r.on && !full ? "#067647" : r.broken ? "#B42318" : "#B54708"; d.style.overflowWrap = "anywhere";
    });
  } catch (e) { $o("og-list").textContent = "불러오지 못했습니다: " + e.message; }
}

function openNew() {
  O.root.innerHTML = `<div id="org-app"><div class="og-h"><button class="og-btn sec" id="og-back">‹ 목록</button><h2>새 단체 등록</h2></div>
  <div class="og-box"><div class="og-grid">
   <label>단체 코드 *<input id="on-id" maxlength="30" placeholder="예) excel"><small>영문 소문자·숫자·하이픈. 나중에 바꿀 수 없습니다.</small></label>
   <label>단체 이름 *<input id="on-name" maxlength="60" placeholder="예) 엑셀금융서비스"></label>
   <label>서비스명<input id="on-svc" maxlength="60" placeholder="예) 엑셀세일즈파트너"></label>
   <label>시작 포인트(알림톡)<input id="on-pt" type="number" min="0" step="1000" value="10000"><small>등록할 때 한 번 무상 지급 · 회사 관리자가 처음 로그인하면 환영 창이 뜹니다 · 0이면 지급하지 않음</small></label>
  </div><div class="og-act"><button class="og-btn" id="on-save">등록</button></div></div></div>`;
  $o("og-back").onclick = renderList;
  $o("on-save").onclick = async (ev) => {
    const id = $o("on-id").value.trim().toLowerCase(), name = $o("on-name").value.trim();
    busy(ev.target, true);
    try { await api({ action: "save", isNew: true, openPoint: $o("on-pt").value.trim(), orgId: id, org: { name, svcName: $o("on-svc").value.trim() } }); O.toast("단체를 등록했습니다.", "success"); openOrg(id, "info"); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
}

/* ═════ 단체 상세 ═════ */
async function openOrg(id, tab) {
  O.orgId = id; O.tab = tab || O.tab || "admins"; O.pp = null; O.pv = null; O.rows = null;
  O.root.innerHTML = `<div id="org-app"><div class="og-h"><button class="og-btn sec" id="og-back">‹ 목록</button><h2 id="og-title">…</h2><button class="og-btn sec" id="og-lead" title="회사 전체관리자가 보는 리더스 화면을 본사 관리자 아이디로 엽니다. 열람 기록이 남습니다.">리더스 화면 열기(본사 열람)</button></div>
  <div class="og-tabs">${[["admins", "회사 계정"], ["people", "구성원 명단"], ["info", "기본 정보"], ["titles", "직함 목록"], ["roster", "명단 올리기"], ["units", "조직표"], ["leaders", "리더 자리"], ["legacy", "기존 회원 전환"], ["wallet", "알림톡 지갑"], ["drive", "회사 드라이브"], ["log", "기록·집계"]].map(([k, t]) => `<button data-t="${k}">${t}</button>`).join("")}</div>
  <div id="og-body" class="og-empty">불러오는 중…</div></div>`;
  $o("og-back").onclick = renderList;
  $o("og-lead").onclick = () => window.open("/" + encodeURIComponent(O.orgId) + "/leaders?hq=1", "_blank");
  O.root.querySelectorAll(".og-tabs button").forEach((b) => (b.onclick = () => { O.tab = b.dataset.t; tabs(); }));
  await reload(true); tabs();
}
async function reload(open) {
  try { O.d = await api({ action: "get", orgId: O.orgId, open: open === true }); $o("og-title").textContent = O.d.org.name + " (" + O.d.org.orgId + ")"; }
  catch (e) { $o("og-body").textContent = "불러오지 못했습니다: " + e.message; O.d = null; }
}
function tabs() {
  O.root.querySelectorAll(".og-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === O.tab));
  if (!O.d) return;
  const b = $o("og-body"); b.className = "";
  ({ info: tInfo, titles: tTitles, roster: tRoster, units: tUnits, admins: tAdmins, people: (e) => { if (O.pp) O.pp.rows = null; return tPeople(e); }, leaders: tLeaders, legacy: tLegacy, wallet: tWallet, drive: tDrive, log: tLog })[O.tab](b);
}

/* 체험 접속 정보 (체험 단체만) */
/* ★ [2026-12-29] 사업단별 체험 아이디 — 목록 보기·한 번에 복사(엑셀에 붙이면 칸이 나뉨) */
function demoUnits(r) {
  const b = $o("oi-demo-u"), L = r.unitAccounts || []; if (!b || !L.length) return;
  b.innerHTML = `<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700;color:#1D4ED8">사업단별 체험 아이디 ${L.length}개 보기</summary>
    <div class="og-meta" style="margin:6px 0">각 아이디는 그 사업단만 보입니다. 다시 만들어도 아이디·비밀번호는 그대로입니다.</div>
    <div style="max-height:320px;overflow:auto;border:1px solid #D5DEEF;border-radius:8px;background:#fff"><table style="width:100%;border-collapse:collapse;font-size:13px">
    <tr>${["본부", "사업단", "아이디", "비밀번호"].map((x) => `<th style="position:sticky;top:0;background:#EEF3FC;text-align:left;padding:7px 8px">${x}</th>`).join("")}</tr>
    ${L.map((x) => `<tr>${[x.group, x.unit, x.loginId, x.password].map((v) => `<td style="padding:6px 8px;border-top:1px solid #EEF1F6;word-break:break-all">${esc(v)}</td>`).join("")}</tr>`).join("")}</table></div></details>
    <button class="og-btn sec" id="oi-demo-ucp" style="margin-top:8px">사업단별 아이디 목록 복사</button>`;
  $o("oi-demo-ucp").onclick = async () => { const url = location.origin + r.url;
    try { await navigator.clipboard.writeText([["본부", "사업단", "접속 주소", "아이디", "비밀번호"]].concat(L.map((x) => [x.group, x.unit, url, x.loginId, x.password])).map((a) => a.join("\t")).join("\n")); O.toast(`사업단 ${L.length}곳의 아이디를 복사했습니다. 엑셀에 붙여 넣으세요.`); }
    catch (_) { O.toast("복사하지 못했습니다 — 목록을 열어 직접 선택해 복사해 주세요."); } };
}
async function demoInfo() {
  const v = $o("oi-demo-v"); if (!v) return; let txt = "";
  const show = (r) => { const url = location.origin + r.url; const nm = (a) => (a.role === "company" ? "회사 전체관리자" : `리더(${(DEMOS.find((d) => d.id === O.orgId) || {}).leader || "리더"})`);
    v.innerHTML = r.accounts.length ? `주소 <a href="${esc(url)}" target="_blank">${esc(url)}</a><br>${r.accounts.map((a) => `<b>${nm(a)}</b> · 아이디 <b>${esc(a.loginId)}</b> · 비밀번호 <b style="font-size:15px;letter-spacing:.02em">${esc(a.password)}</b>`).join("<br>")}`
      : `주소 <a href="${esc(url)}" target="_blank">${esc(url)}</a><br><span style="color:#B45309">저장된 비밀번호가 없습니다 — 「비밀번호 새로 만들기」를 누르면 새 비밀번호가 여기에 계속 표시됩니다.</span>`;
    txt = [url].concat(r.accounts.map((a) => `${nm(a)}: ${a.loginId} / ${a.password}`)).join("\n"); };
  try { const r = await api({ action: "demo_info", demoId: O.orgId }); show(r); demoUnits(r); } catch (e) { v.textContent = "불러오지 못했습니다: " + e.message; }
  $o("oi-demo-cp").onclick = async () => { if (!txt) return; try { await navigator.clipboard.writeText(txt); O.toast("주소와 계정을 복사했습니다."); } catch (_) { O.toast("복사하지 못했습니다 — 직접 선택해 복사해 주세요."); } };
  $o("oi-demo-pw").onclick = async (e) => {
    if (!confirm("체험 계정 2개의 비밀번호를 새로 만듭니다. 가상 자료는 그대로이며, 이전 비밀번호로는 더 이상 들어갈 수 없습니다. 진행할까요?")) return;
    busy(e.target, true, "만드는 중…");
    try { show(await api({ action: "demo_pw", demoId: O.orgId })); O.toast("비밀번호를 새로 만들었습니다."); } catch (err) { O.toast("만들지 못했습니다: " + err.message); } finally { busy(e.target, false); }
  };
}

/* ① 기본 정보 */
function tInfo(b) {
  const g = O.d.org;
  b.innerHTML = `${g.demo ? `<div class="og-box" id="oi-demo" style="border:1.5px solid #1D4ED8;background:#F5F8FF"><b style="color:#1D4ED8">체험 접속 정보</b> <span class="og-meta">보여 줄 때 쓰는 주소·계정 — 체험 단체에만 보입니다</span><div id="oi-demo-v" class="og-meta" style="margin-top:8px;line-height:2">불러오는 중…</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="og-btn sec" id="oi-demo-cp">주소·계정 복사</button><button class="og-btn sec" id="oi-demo-pw">비밀번호 새로 만들기</button></div><div id="oi-demo-u"></div></div>` : ""}<div class="og-box"><div class="og-grid">
   <label>단체 이름 *<input id="oi-name" maxlength="60" value="${esc(g.name)}"></label>
   <label>서비스명 (고객 화면 머리글)<input id="oi-svc" maxlength="60" value="${esc(g.svcName)}"></label>
   <label>로고 주소 (https)<input id="oi-logo" maxlength="500" value="${esc(g.logoUrl)}" placeholder="https://…"></label>
   <label>대표 색<span class="og-row"><input id="oi-colorp" type="color" value="${esc(g.color || "#1E3A8A")}"><input id="oi-color" maxlength="7" value="${esc(g.color)}" placeholder="#1E3A8A"></span></label>
   <label>조직 단계 이름 (위에서 아래로, 쉼표로 구분)<input id="oi-lv" value="${esc(g.levels.map((x) => x.name).join(", "))}"><small>예) 본부, 사업단 — 회사마다 「지점」 「지사」 등으로 바꿀 수 있습니다. 최대 6단계.</small></label>
   <label>석수<input id="oi-seats" type="number" min="0" value="${g.seats || 0}"></label>
   <label>계약 시작<input id="oi-from" type="date" value="${esc(g.contractFrom)}"></label>
   <label>계약 종료<input id="oi-to" type="date" value="${esc(g.contractTo)}"></label>
   <label>회사 전체관리자 수<input id="oi-al" type="number" min="1" max="5" value="${g.adminLimit}"></label>
   <label>상태<select id="oi-st"><option value="active" ${g.status === "active" ? "selected" : ""}>이용 중</option><option value="paused" ${g.status !== "active" ? "selected" : ""}>이용 중지</option></select></label>
   <label>기존 단체 마스터 회원 UID<input id="oi-gm" maxlength="128" value="${esc(g.legacyGroupMasterUid)}"><small>예전 방식 단체가입(단체 마스터) 회원의 UID — 「기존 단체 회원」 탭에서 전환 대상을 확인할 때 씁니다.</small></label>
   <label class="og-chk"><input id="oi-att" type="checkbox" ${g.features.attendance ? "checked" : ""}> 출근 기능 사용 <span class="og-i" title="회원 화면에 떠 있는 출근 버튼과 현장 출근 기록을 켭니다. 기본은 사용 안 함입니다.">ⓘ</span></label>
   <label class="og-wide">메모 (본사만 봄)<textarea id="oi-memo" maxlength="500" rows="2">${esc(g.memo)}</textarea></label>
   <label class="og-wide">운영 규정 문안 <small>비워 두면 기본 문안을 씁니다. 회사 전체관리자가 각자 첫 로그인 때 동의하며, 문안을 바꾸면 다시 동의를 받습니다(버전 ${esc(O.d.termsVer || "")}). 현재: ${g.termsAgreedAt ? "동의 완료 " + esc(fd(g.termsAgreedAt)) + " · " + esc(g.termsAgreedByName) : "<b style=\"color:#B42318\">미동의</b>"}</small><textarea id="oi-terms" maxlength="8000" rows="5" placeholder="(기본 초안 사용)">${esc(g.adminTerms)}</textarea></label>
  </div>
  <div class="og-meta">명단 ${fmt(g.rosterCount)}명 · 조직 ${fmt(g.unitsCount)}개 · 명단 확정 ${fd(g.rosterAt)} · 등록 ${fd(g.createdAt)}</div>
  <div class="og-act"><button class="og-btn" id="oi-save">저장</button></div></div>`;
  if (g.demo) demoInfo();
  $o("oi-colorp").oninput = (e) => ($o("oi-color").value = e.target.value.toUpperCase());
  $o("oi-save").onclick = async (ev) => {
    const org = { name: $o("oi-name").value, svcName: $o("oi-svc").value, logoUrl: $o("oi-logo").value.trim(), color: $o("oi-color").value.trim(),
      levels: $o("oi-lv").value.split(",").map((s) => s.trim()).filter(Boolean), seats: $o("oi-seats").value, contractFrom: $o("oi-from").value, contractTo: $o("oi-to").value,
      adminLimit: $o("oi-al").value, status: $o("oi-st").value, legacyGroupMasterUid: $o("oi-gm").value.trim(), features: { attendance: $o("oi-att").checked }, memo: $o("oi-memo").value, adminTerms: $o("oi-terms").value };
    if (org.levels.length !== g.levels.length && g.rosterCount && !confirm("조직 단계 수가 바뀌면 명단을 다시 올려야 조직표가 맞춰집니다. 저장할까요?")) return;
    busy(ev.target, true);
    try { await api({ action: "save", orgId: O.orgId, org }); O.toast("저장했습니다.", "success"); await reload(); tabs(); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
}

/* ② 직함 목록 — 표시·리더 신청용. 열람 권한과 무관(권한은 「리더 자리」) */
function tTitles(b, extra) {
  const T = (O.d.titles || []).slice();
  (extra || []).forEach((n) => { if (!T.some((t) => t.name === n)) T.push({ name: n, order: T.length + 1, leader: false, level: 0 }); });
  const lv = O.d.org.levels.map((x) => x.name);
  const lvOpt = (v) => `<option value="0">-</option>` + lv.map((n, i) => `<option value="${i + 1}" ${v === i + 1 ? "selected" : ""}>${i + 1}단계 · ${esc(n)}</option>`).join("");
  const row = (t) => `<tr><td><input class="ot-n" value="${esc(t.name)}" maxlength="30" placeholder="직함"></td><td><input class="ot-o" type="number" value="${t.order}" style="width:70px;min-width:70px"></td><td class="og-nw"><label class="og-chk"><input type="checkbox" class="ot-l" ${t.leader ? "checked" : ""}> 리더 직함</label></td><td><select class="ot-v">${lvOpt(t.level)}</select></td><td><button class="og-btn sec sm ot-del">삭제</button></td></tr>`;
  b.innerHTML = `<div class="og-box"><p class="og-desc">회사가 쓰는 직함(본부장·사업단장·지점장·팀장·실장 등)을 순서대로 적습니다. 이름 옆 표시와 리더 신청(3단계)에 쓰이며, <b>직함만으로는 열람 권한이 생기지 않습니다</b> — 권한은 「리더 자리」에서 지정·승인한 사람에게만 생깁니다.</p>
   <div class="og-tw"><table class="og-tbl"><thead><tr><th>직함</th><th>순서</th><th>구분</th><th>연결 단계</th><th></th></tr></thead><tbody id="ot-body">${T.map(row).join("")}</tbody></table></div>
   <div class="og-act"><button class="og-btn sec" id="ot-add">+ 직함 추가</button><button class="og-btn" id="ot-save">저장</button></div></div>`;
  const bindDel = () => b.querySelectorAll(".ot-del").forEach((x) => (x.onclick = () => x.closest("tr").remove()));
  bindDel();
  $o("ot-add").onclick = () => { $o("ot-body").insertAdjacentHTML("beforeend", row({ name: "", order: $o("ot-body").children.length + 1, leader: false, level: 0 })); bindDel(); };
  $o("ot-save").onclick = async (ev) => {
    const titles = [...b.querySelectorAll("#ot-body tr")].map((tr) => ({ name: tr.querySelector(".ot-n").value.trim(), order: +tr.querySelector(".ot-o").value, leader: tr.querySelector(".ot-l").checked, level: +tr.querySelector(".ot-v").value })).filter((t) => t.name);
    busy(ev.target, true);
    try { await api({ action: "titles_save", orgId: O.orgId, titles }); O.toast("저장했습니다.", "success"); await reload(); tabs(); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
}

/* ③ 명단 올리기 */
const GUESS = { empNo: /^(사번|사원번호|empno|코드)$/i, name: /^(이름|성명|사원명|사원이름)$/, rank: /^직급$/, position: /^(직책|직위)$/ };
function tRoster(b) {
  const lv = O.d.org.levels.map((x) => x.name);
  b.innerHTML = `<div class="og-box"><p class="og-desc">인사 명단 파일(.xlsx·.csv)을 고르면 칸을 맞춘 뒤 <b>미리보기 → 확정</b> 순서로 올립니다.
   <b>이름 칸</b>은 구성원이 전용 입구에서 가입할 때 「이름+사번」 본인 확인에만 씁니다 — 서버는 이름을 저장하지 않고 되돌릴 수 없는 지문만 남깁니다(이름이 없는 사람은 전용 입구에서 가입할 수 없습니다). 명단에서 빠진 사람은 삭제하지 않고 「퇴사」로 표시합니다. 직책은 표시용이며 <b>리더 권한은 생기지 않습니다</b>(「리더 자리」에서 지정).
   현재 명단 대기 <b>${fmt(O.d.roster.wait)}</b> · 가입 <b>${fmt(O.d.roster.joined)}</b> · 퇴사 <b>${fmt(O.d.roster.left)}</b>명.</p>
   <input type="file" id="or-file" accept=".xlsx,.xls,.csv"><div id="or-map"></div><div id="or-pv"></div></div>`;
  $o("or-file").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const XLSX = await import("https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
      let hi = aoa.findIndex((r) => r.some((c) => GUESS.empNo.test(String(c).trim())));
      if (hi < 0) hi = 0;
      const head = (aoa[hi] || []).map((c) => String(c).trim());
      O.body = aoa.slice(hi + 1).filter((r) => r.some((c) => String(c).trim()));
      O.head = head;
      const sel = (key, re, idx) => `<select data-k="${key}"><option value="-1">(없음)</option>${head.map((h, i) => `<option value="${i}" ${(re ? re.test(h) : i === idx) ? "selected" : ""}>${esc(h || "열" + (i + 1))}</option>`).join("")}</select>`;
      const pathIdx = head.map((h, i) => (/조직|본부|사업단|지점|지사|소속|부서/.test(h) && !GUESS.empNo.test(h) ? i : -1)).filter((i) => i >= 0);
      $o("or-map").innerHTML = `<div class="og-map"><div class="og-meta">${esc(f.name)} · ${fmt(O.body.length)}줄</div>
        <div class="og-grid"><label>사번 *${sel("empNo", GUESS.empNo)}</label><label>이름(지문만 저장)${sel("name", GUESS.name)}</label><label>직급${sel("rank", GUESS.rank)}</label><label>직책${sel("position", GUESS.position)}</label>
        ${lv.map((n, k) => `<label>${k + 1}단계 · ${esc(n)}${sel("p" + k, null, pathIdx[pathIdx.length - lv.length + k] ?? -2)}</label>`).join("")}</div>
        <div class="og-act"><button class="og-btn" id="or-pvb">미리보기</button></div></div>`;
      $o("or-pv").innerHTML = "";
      $o("or-pvb").onclick = (ev) => preview(ev.target, lv.length);
    } catch (err) { O.toast("파일을 읽지 못했습니다: " + err.message, "error"); }
  };
}
function buildRows(n) {
  const m = {}; document.querySelectorAll("#or-map select").forEach((s) => (m[s.dataset.k] = +s.value));
  if (m.empNo < 0) throw new Error("사번 칸을 골라 주세요.");
  const used = [m.empNo, m.rank, m.position].concat([...Array(n)].map((_, k) => m["p" + k]));
  if (m.name >= 0 && used.includes(m.name)) throw new Error("이름 칸을 다른 항목과 겹치지 않게 골라 주세요.");
  const g = (r, i) => (i >= 0 ? String(r[i] == null ? "" : r[i]).trim() : "");
  return O.body.map((r) => Object.assign({ empNo: g(r, m.empNo), rank: g(r, m.rank), position: g(r, m.position), path: [...Array(n)].map((_, k) => g(r, m["p" + k])) }, m.name >= 0 && g(r, m.name) ? { name: g(r, m.name) } : {}));
}
async function preview(btn, n) {
  let rows; try { rows = buildRows(n); } catch (e) { O.toast(e.message, "error"); return; }
  busy(btn, true, "확인 중…");
  try {
    const p = await api({ action: "roster_preview", orgId: O.orgId, rows });
    O.rows = rows; O.pv = p;
    const lvTxt = p.levels.map((x, i) => `${esc(x)} ${fmt(p.byLevel[i + 1] || 0)}개`).join(" · ");
    $o("or-pv").innerHTML = `<div class="og-pv"><h4>미리보기</h4>
     <div class="og-kpi"><span>전체 줄<b>${fmt(p.total)}</b></span><span>정상<b>${fmt(p.valid)}</b></span><span class="${p.invalidCount ? "red" : ""}">오류<b>${fmt(p.invalidCount)}</b></span>
      <span class="grn">새로 추가<b>${fmt(p.add)}</b></span><span class="org">변경<b>${fmt(p.change)}</b></span><span>그대로<b>${fmt(p.same)}</b></span><span class="${p.remove ? "red" : ""}">퇴사 표시<b>${fmt(p.remove)}</b></span></div>${p.removeJoined ? `<div class="og-warn">퇴사 표시 중 <b>${fmt(p.removeJoined)}명</b>은 이미 자비아에 가입한 구성원입니다. 계정 해제는 따로 진행합니다(구성원 목록에 「명단 없음」으로 표시).</div>` : ""}
     <div class="og-meta">조직표: ${lvTxt}${p.noUnit ? ` · <b style="color:#B54708">소속 칸이 빈 사람 ${fmt(p.noUnit)}명</b>(소속 없음으로 올라감)` : ""}</div>
     <div class="og-meta">이름이 있는 줄 <b>${fmt(p.named || 0)}</b>명 — 가입 본인 확인용 지문만 저장${p.valid > (p.named || 0) ? ` · <b style="color:#B54708">이름이 없는 ${fmt(p.valid - (p.named || 0))}명은 전용 입구에서 가입할 수 없습니다</b>(이미 올린 지문이 있으면 그대로 유지)` : ""}</div>
     <div class="og-meta">직책별: ${Object.entries(p.positions).map(([k, v]) => `${esc(k)} ${fmt(v)}`).join(" · ")}</div>
     ${p.untitledPositions.length ? `<div class="og-warn">직함 목록에 없는 직책: <b>${p.untitledPositions.map(esc).join(", ")}</b> — 명단은 그대로 올라갑니다. <button class="og-btn sec sm" id="or-rules">직함 목록에 추가</button></div>` : ""}
     ${p.invalidCount ? `<div class="og-tw"><table class="og-tbl"><thead><tr><th>줄</th><th>사번</th><th>오류</th></tr></thead><tbody>${p.invalid.map((x) => `<tr><td>${x.line}</td><td>${esc(x.empNo || "")}</td><td>${esc(x.reason)}</td></tr>`).join("")}</tbody></table></div>` : ""}
     ${p.change ? `<details><summary>변경 ${fmt(p.change)}명 보기 (앞 30명)</summary><div class="og-tw"><table class="og-tbl"><thead><tr><th>사번</th><th>바뀐 것</th><th>소속</th><th>직책</th></tr></thead><tbody>${p.changeSample.map((x) => `<tr><td>${esc(x.empNo)}</td><td>${esc(x.diff.join(", "))}</td><td>${esc(x.path)}</td><td>${esc(x.position)}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
     ${p.remove ? `<details><summary>퇴사 표시 ${fmt(p.remove)}명 사번 (앞 30명)</summary><div class="og-meta">${p.removeSample.map(esc).join(", ")}</div></details>` : ""}
     <div class="og-act">${p.invalidCount ? '<span class="og-meta">오류를 고친 파일로 다시 올려 주세요.</span>' : `<button class="og-btn" id="or-commit">이대로 확정</button>`}</div></div>`;
    const rb = $o("or-rules"); if (rb) rb.onclick = () => { O.tab = "titles"; O.root.querySelectorAll(".og-tabs button").forEach((x) => x.classList.toggle("on", x.dataset.t === "titles")); const bd = $o("og-body"); tTitles(bd, p.untitledPositions); };
    const cb = $o("or-commit"); if (cb) cb.onclick = commit;
  } catch (e) { O.toast(e.message, "error"); }
  busy(btn, false);
}
async function commit(ev) {
  const p = O.pv; if (!p) return;
  if (!confirm(`명단을 확정할까요?\n새로 추가 ${p.add} · 변경 ${p.change} · 퇴사 표시 ${p.remove}`)) return;
  busy(ev.target, true, "저장 중…");
  try { const r = await api({ action: "roster_commit", orgId: O.orgId, rows: O.rows, token: p.token }); O.toast(`확정했습니다 — 추가 ${r.add} · 변경 ${r.change} · 퇴사 ${r.remove} · 이름은 가입 후 표시됩니다`, "success"); await reload(); O.tab = "units"; tabs(); }
  catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
}

/* ④ 조직표 */
function tUnits(b) {
  const U = O.d.units; const lv = O.d.org.levels.map((x) => x.name); const C = O.d.unitCnt || {};
  if (!U.length) { b.innerHTML = `<div class="og-box og-empty">조직표가 없습니다. 「명단 올리기」에서 명단을 확정하면 자동으로 만들어집니다.</div>`; return; }
  const kids = {}; U.forEach((u) => (kids[u.parentId] = kids[u.parentId] || []).push(u));
  Object.values(kids).forEach((a) => a.sort((x, y) => x.name.localeCompare(y.name, "ko")));
  /* 조직별 인원 — 자기 소속 + 아래 조직 전부 (2026-12-15 카드형) */
  const tot = {}; const sum = (u) => { if (tot[u.unitId]) return tot[u.unitId]; const own = C[u.unitId] || { n: 0, j: 0 }; const t = { n: own.n, j: own.j }; (kids[u.unitId] || []).forEach((k) => { const x = sum(k); t.n += x.n; t.j += x.j; }); return (tot[u.unitId] = t); };
  U.forEach(sum);
  const all = U.filter((u) => !u.parentId).reduce((a, u) => ({ n: a.n + tot[u.unitId].n, j: a.j + tot[u.unitId].j }), { n: 0, j: 0 });
  const noUnit = C[""] || { n: 0, j: 0 };
  const pct = (t) => (t.n ? Math.round((t.j / t.n) * 100) : 0);
  const chips = (pid) => (kids[pid] || []).map((u) => `<span class="og-chip" title="${esc(u.pathNames ? u.pathNames.join(" › ") : u.name)} · 명단 ${fmt(tot[u.unitId].n)}명 · 가입 ${fmt(tot[u.unitId].j)}명">${esc(u.name)} <small>${fmt(tot[u.unitId].n)}${tot[u.unitId].j ? "·가입 " + fmt(tot[u.unitId].j) : ""}</small></span>${kids[u.unitId] ? `<div class="og-sub">${chips(u.unitId)}</div>` : ""}`).join("");
  const card = (u) => { const t = tot[u.unitId]; const k = (kids[u.unitId] || []).length; return `<div class="og-uc"><div class="og-uh"><b>${esc(u.name)}</b><span>${k ? `${esc(lv[1] || "하위")} ${k} · ` : ""}${fmt(t.n)}명 · 가입 ${fmt(t.j)}</span></div>
    <div class="og-bar"><i style="width:${pct(t)}%"></i></div>${k ? `<div class="og-chips">${chips(u.unitId)}</div>` : ""}</div>`; };
  const top = (kids[""] || []).slice().sort((x, y) => tot[y.unitId].n - tot[x.unitId].n || x.name.localeCompare(y.name, "ko"));   /* 인원 많은 순 */ const big = top.filter((u) => kids[u.unitId]); const small = top.filter((u) => !kids[u.unitId]);
  b.innerHTML = `<div class="og-box"><div class="og-meta">${lv.map((n, i) => `${esc(n)} ${fmt(U.filter((u) => u.level === i + 1).length)}개`).join(" · ")} · 명단 ${fmt(all.n + noUnit.n)}명 · 가입 ${fmt(all.j + noUnit.j)}명 — 명단을 다시 올리면 자동으로 맞춰집니다.</div>
   <div class="og-note">이름은 직원이 자비아에 가입한 뒤에 표시됩니다. 명단의 이름은 가입할 때 본인 확인용으로만 쓰고 저장하지 않습니다. 가입 전에는 사번·소속·직책만 보입니다.</div>
   <div class="og-ucs">${big.map(card).join("")}</div>
   ${small.length ? `<div class="og-meta" style="margin-top:12px">하위 조직이 없는 ${esc(lv[0] || "조직")}</div><div class="og-chips">${small.map((u) => `<span class="og-chip">${esc(u.name)} <small>${fmt(tot[u.unitId].n)}${tot[u.unitId].j ? "·가입 " + fmt(tot[u.unitId].j) : ""}</small></span>`).join("")}</div>` : ""}
   ${noUnit.n ? `<div class="og-meta" style="margin-top:8px">소속 없음 ${fmt(noUnit.n)}명</div>` : ""}</div>`;
}

/* 비밀번호 재발급 창 — 같은 담당자(비밀번호만) / 담당자가 바뀜(새 이름 + 본인 정보·동의 다시 받기) (2026-12-15) */
function resetDlg(uid, go) {
  const a = (O.d.admins || []).find((v) => v.uid === uid) || {}; const cur = (a.profile && a.profile.name) || a.name || "";
  const w = document.createElement("div");
  w.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px";
  w.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:460px;width:100%;max-height:92vh;overflow:auto;padding:20px 20px 16px;box-sizing:border-box;font-size:14px;line-height:1.6;color:#1E293B">
    <h3 style="margin:0 0 4px;font-size:17px">비밀번호 재발급 — ${esc(a.loginId || "")}</h3>
    <p style="margin:0 0 12px;color:#64748B;font-size:13px">지금 담당자: <b>${esc(cur)}</b> · 재발급하면 지금 로그인된 화면은 모두 로그아웃됩니다.</p>
    <label style="display:flex;gap:8px;align-items:flex-start;border:1.5px solid #CBD5E1;border-radius:10px;padding:10px 12px;margin-bottom:8px;cursor:pointer"><input type="radio" name="rs-k" value="same" checked style="margin-top:4px"><span><b>같은 담당자</b> — 비밀번호만 새로<br><small style="color:#64748B">본인 정보·동의는 그대로 둡니다(비밀번호를 잊었을 때)</small></span></label>
    <label style="display:flex;gap:8px;align-items:flex-start;border:1.5px solid #CBD5E1;border-radius:10px;padding:10px 12px;cursor:pointer"><input type="radio" name="rs-k" value="new" style="margin-top:4px"><span><b>담당자가 바뀜</b><br><small style="color:#64748B">새 담당자는 첫 로그인 때 본인 정보(성명·부서·휴대폰 인증)·운영 규정 동의·열람 책임 확인을 다시 합니다. 이전 담당자의 등록 정보·동의는 이력으로 보관되고, 이전 담당자의 「자비아 둘러보기」는 중지됩니다.</small></span></label>
    <div id="rs-nmw" style="display:none;margin-top:10px"><label style="font-weight:700;font-size:13px">새 담당자 이름<input id="rs-nm" maxlength="30" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:9px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:14px"></label></div>
    <label style="display:block;margin-top:12px;font-weight:700;font-size:13px">임시 비밀번호 <small style="font-weight:400;color:#64748B">8자 이상·영문과 숫자·아이디 넣지 말 것 · 비우면 자동</small><input id="rs-pw" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:9px 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:14px"></label>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="og-btn sec" id="rs-x">취소</button><button class="og-btn" id="rs-go">재발급</button></div></div>`;
  document.body.appendChild(w);
  const q = (id) => w.querySelector("#" + id); const close = () => w.remove();
  const kind = () => (w.querySelector("input[name=rs-k]:checked") || {}).value;
  w.querySelectorAll("input[name=rs-k]").forEach((r) => (r.onchange = () => { const nw = kind() === "new"; q("rs-nmw").style.display = nw ? "" : "none"; q("rs-go").textContent = nw ? "담당자 변경·재발급" : "재발급"; if (nw) q("rs-nm").focus(); }));
  q("rs-x").onclick = close; let dn = null; w.onmousedown = (e) => { dn = e.target; }; w.onclick = (e) => { if (e.target === w && dn === w) close(); };   /* ★ [2026-12-28] 끌어서 바깥에 놓아도 닫히지 않게 */
  q("rs-go").onclick = async () => {
    const nw = kind() === "new"; const nm = q("rs-nm").value.trim();
    if (nw && nm.length < 2) { O.toast("새 담당자 이름을 넣어 주세요.", "error"); q("rs-nm").focus(); return; }
    if (nw && !confirm(`담당자를 「${cur}」에서 「${nm}」(으)로 바꾸고 비밀번호를 재발급할까요?\n이전 담당자의 등록 정보·동의는 이력으로 옮겨지고, 새 담당자가 첫 로그인 때 다시 등록합니다.`)) return;
    q("rs-go").disabled = true;
    try { await go(nw ? { pw: q("rs-pw").value.trim(), handover: true, name: nm } : { pw: q("rs-pw").value.trim() }); close(); }
    catch (e) { O.toast(e.message, "error"); q("rs-go").disabled = false; }
  };
}

/* ⑤ 회사 계정 — 회사 전체관리자(최대 N명). 회사 전용 아이디(자비아 회원 아이디와 별개) */
function tAdmins(b) {
  const A = O.d.admins; const lim = O.d.org.adminLimit; const actC = A.filter((a) => a.status === "active").length;
  b.innerHTML = `<div class="og-box"><p class="og-desc">회사 전체관리자 계정입니다(최대 ${lim}명, 사용 중 ${actC}명). 임시 비밀번호는 <b>본사가 정해서 넣고</b>(비우면 자동 생성), <b>발급할 때 한 번만</b> 보이며 저장되지 않습니다. 받은 사람은 첫 로그인 때 <b>비밀번호 변경(임시 비밀번호와 다르게) → 본인 정보 등록(성명·소속 부서·휴대폰 인증)과 수집 동의 → 운영 규정 동의 → 열람 책임 확인</b>을 각자 마쳐야 쓸 수 있습니다. 로그인 주소: <b>jarvia.co.kr/${esc(O.orgId)}/leaders</b></p>
   <div class="og-tw"><table class="og-tbl"><thead><tr><th>아이디</th><th>등록 성명·부서</th><th>연락처</th><th>상태</th><th>휴대폰 인증</th><th>운영 규정 동의</th><th>최근 로그인</th><th></th></tr></thead><tbody>
   ${A.length ? A.map((a) => { const p = a.profile; return `<tr><td>${esc(a.loginId)}<div style="font-size:11.5px;color:#8592A3">발급 이름 ${esc(a.name)} · ${fd(a.createdAt).slice(0, 10)}</div></td><td>${p ? esc(p.name) + " · " + esc(p.dept) : '<span class="og-tag">미등록</span>'}</td><td>${p ? esc(p.phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3")) : ""}</td>
     <td>${a.status === "active" ? (a.mustChangePw ? '<span class="og-tag org">비밀번호 변경 전</span>' : '<span class="og-tag grn">사용 중</span>') : '<span class="og-tag red">중지</span>'}</td><td>${p ? fd(p.verifiedAt) : "-"}</td><td>${fd(a.termsAt)}</td><td>${fd(a.lastLoginAt)}</td>
     <td class="og-nw">${a.status === "active" ? `<button class="og-btn sec sm" data-n="${a.uid}" data-nm="${esc(a.name)}">이름 수정</button> <button class="og-btn sec sm" data-r="${a.uid}">비밀번호 재발급</button> <button class="og-btn sec sm" data-s="${a.uid}" data-v="stopped">중지</button>` : `<button class="og-btn sec sm" data-n="${a.uid}" data-nm="${esc(a.name)}">이름 수정</button> <button class="og-btn sec sm" data-s="${a.uid}" data-v="active">다시 사용</button>`}</td></tr>`; }).join("") : '<tr><td colspan="8" class="og-empty">발급된 계정이 없습니다.</td></tr>'}
   </tbody></table></div>
   ${actC < lim ? `<div class="og-grid" style="margin-top:14px"><label>아이디<input id="oa-id" maxlength="20" placeholder="예) excel_admin1"><small>영문 소문자로 시작, 4~20자 · 자비아 회원 아이디와 겹치면 안 됨</small></label><label>받는 사람 이름(발급 기록용)<input id="oa-name" maxlength="30"><small>실제 성명·부서·연락처는 받는 사람이 첫 로그인 때 직접 등록·인증합니다</small></label><label>임시 비밀번호<input id="oa-tpw" maxlength="64" autocomplete="new-password" placeholder="예) Excel2027start"><small>8자 이상, 영문과 숫자 · 아이디는 넣지 말 것 · 비우면 자동 생성 · 첫 로그인 때 반드시 바꿔야 씀</small></label></div><div class="og-act"><button class="og-btn" id="oa-new">계정 발급</button></div>` : `<div class="og-meta">정원이 찼습니다. 새로 발급하려면 기존 계정을 중지해 주세요.</div>`}
   <div id="oa-pw"></div></div>`;
  const showPw = (r, what) => { $o("oa-pw").innerHTML = `<div class="og-pw"><b>${what}</b> — 아이디 <code>${esc(r.loginId)}</code> · 임시 비밀번호 <code>${esc(r.tempPassword)}</code> <button class="og-btn sec sm" id="oa-cp">복사</button><div class="og-meta">이 창을 닫으면 다시 볼 수 없습니다. 회사 담당자에게 안전한 방법으로 전달해 주세요.</div></div>`; $o("oa-cp").onclick = () => navigator.clipboard.writeText(r.tempPassword).then(() => O.toast("복사했습니다.", "success")); };
  const nb = $o("oa-new"); if (nb) nb.onclick = async (ev) => {
    busy(ev.target, true);
    try { const r = await api({ action: "admin_create", orgId: O.orgId, loginId: $o("oa-id").value.trim().toLowerCase(), name: $o("oa-name").value.trim(), pw: $o("oa-tpw").value.trim() }); await reload(); tAdmins(b); showPw(r, "발급 완료"); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
  b.querySelectorAll("[data-r]").forEach((x) => (x.onclick = () => resetDlg(x.dataset.r, async (q) => {   // 같은 담당자 / 담당자가 바뀜 (2026-12-15)
    const r = await api(Object.assign({ action: "admin_reset", orgId: O.orgId, uid: x.dataset.r }, q)); await reload(); tAdmins(b); showPw(r, r.handover ? "담당자 변경·재발급 완료" : "재발급 완료");
  })));
  b.querySelectorAll("[data-n]").forEach((x) => (x.onclick = async () => {
    const nm = prompt("발급 이름(기록용)을 고쳐 주세요. 아이디와 본인이 등록한 성명은 바뀌지 않습니다.", x.dataset.nm || "");
    if (nm === null || !nm.trim()) return;
    try { await api({ action: "admin_rename", orgId: O.orgId, uid: x.dataset.n, name: nm.trim() }); O.toast("이름을 바꿨습니다.", "success"); await reload(); tAdmins(b); } catch (e) { O.toast(e.message, "error"); }
  }));
  b.querySelectorAll("[data-s]").forEach((x) => (x.onclick = async () => {
    if (x.dataset.v === "stopped" && !confirm("이 계정을 중지할까요? 바로 로그아웃되고 로그인할 수 없게 됩니다.")) return;
    try { await api({ action: "admin_status", orgId: O.orgId, uid: x.dataset.s, status: x.dataset.v }); O.toast("바꿨습니다.", "success"); await reload(); tAdmins(b); } catch (e) { O.toast(e.message, "error"); }
  }));
}

/* ⑤-1 구성원 명단 (2026-12-26) — 명단+가입자를 한 표로 · 여기서 바로 리더 지정·회수 */
const PST = { wait: ["가입 대기", "org"], joined: ["가입", "grn"], left: ["퇴사", "red"] };
async function tPeople(b, again) {
  const id = O.orgId; if (!O.pp) O.pp = { q: "", st: "act", page: 1, rows: null };
  const S = O.pp;
  if (!S.rows || again) {
    if (!S.rows) b.innerHTML = `<div class="og-box og-empty">명단을 불러오는 중…</div>`;
    try { const r = await api({ action: "roster_list", orgId: id }); S.rows = r.rows; }
    catch (e) { if (O.tab === "people" && O.orgId === id) b.innerHTML = `<div class="og-box">불러오지 못했습니다: ${esc(e.message)}</div>`; return; }
    if (O.tab !== "people" || O.orgId !== id) return;
  }
  const R = S.rows; const n = (f) => fmt(R.filter(f).length);
  b.innerHTML = `<div class="og-box"><div class="og-kpi"><span>명단<b>${n((x) => x.st !== "left" && !x.noRoster)}명</b></span><span class="grn">가입<b>${n((x) => x.st === "joined")}명</b></span><span class="org">가입 대기<b>${n((x) => x.st === "wait")}명</b></span><span>리더<b>${n((x) => x.seats && x.seats.length)}명</b></span><span>퇴사<b>${n((x) => x.st === "left")}명</b></span></div>
   <div class="og-row" style="margin-top:14px"><input id="pp-q" placeholder="이름·아이디·사번·소속·직책 찾기" value="${esc(S.q)}" style="flex:3 1 200px"><select id="pp-st" style="flex:1 1 130px;width:auto">${[["act", "재직 전체"], ["joined", "가입"], ["wait", "가입 대기"], ["leader", "리더"], ["left", "퇴사"], ["all", "모두"]].map(([k, t]) => `<option value="${k}"${S.st === k ? " selected" : ""}>${t}</option>`).join("")}</select><button class="og-btn sec" id="pp-x">엑셀로 받기</button></div>
   <div id="pp-l"></div>
   <div class="og-meta">가입 전인 사람은 이름을 저장하지 않아 사번·소속·직책만 보입니다. 가입하면 이름이 나타납니다. 추가는 「명단 올리기」, 퇴사 처리는 회사 전체관리자 화면에서 합니다.</div></div>`;
  const find = () => { const q = S.q.trim().toLowerCase(); return R.filter((x) => (S.st === "all" || (S.st === "act" ? x.st !== "left" : S.st === "leader" ? x.seats && x.seats.length : x.st === S.st)) && (!q || [x.name, x.loginId, x.empNo, x.path, x.position, x.rank].concat((x.seats || []).map((s) => s.path + " " + s.title)).join(" ").toLowerCase().includes(q))); };
  const draw = () => {
    const L = find(); const PER = 50; const pages = Math.max(1, Math.ceil(L.length / PER)); if (S.page > pages) S.page = pages; const P = L.slice((S.page - 1) * PER, S.page * PER);
    $o("pp-l").innerHTML = `<div class="og-tw"><table class="og-tbl"><thead><tr><th>이름</th><th>사번</th><th>소속</th><th>직책</th><th>상태</th><th>리더 자리</th><th>최근 로그인</th><th></th></tr></thead><tbody>${P.length ? P.map((x) => { const st = x.consentWait ? ["동의 대기", "org"] : PST[x.st] || PST.wait; const can = x.uid && x.st === "joined" && !x.consentWait; return `<tr>
      <td class="og-nw">${x.uid ? `<b>${esc(x.name || "(이름 없음)")}</b><div style="font-size:11.5px;color:#8592A3">${esc(x.loginId)}</div>` : '<span style="color:#8592A3">가입 후 표시</span>'}</td><td class="og-nw">${esc(x.empNo)}</td><td>${esc(x.path || "소속 없음")}</td><td class="og-nw">${esc(x.position || x.rank || "-")}</td>
      <td class="og-nw"><span class="og-tag ${st[1]}">${st[0]}</span>${x.noRoster ? ' <span class="og-tag red">명단 없음</span>' : ""}</td><td>${x.seats && x.seats.length ? x.seats.map((s) => `<div><b>${esc(s.path)}</b>${s.title ? " · " + esc(s.title) : ""}</div>`).join("") : "-"}</td><td class="og-nw">${x.uid ? fd(x.lastLogin) : "-"}</td>
      <td class="og-nw">${can && x.empNo && !x.noRoster ? `<button class="og-btn sm${x.seats.length ? " sec" : ""}" data-pl="${x.uid}">${x.seats.length ? "리더·직함 변경" : "리더로 지정"}</button> ` : ""}${x.uid && !O.d.org.demo && typeof window.crmOpenMember === "function" ? `<button class="og-btn sec sm" data-pm="${x.uid}">회원 정보</button>` : ""}</td></tr>`; }).join("") : '<tr><td colspan="8" class="og-empty">해당하는 사람이 없습니다.</td></tr>'}</tbody></table></div>
      <div class="og-act" style="justify-content:space-between"><span class="og-meta" style="margin:0">${fmt(L.length)}명</span>${pages > 1 ? `<span><button class="og-btn sec sm" id="pp-a"${S.page <= 1 ? " disabled" : ""}>‹</button> ${S.page} / ${pages} <button class="og-btn sec sm" id="pp-b"${S.page >= pages ? " disabled" : ""}>›</button></span>` : ""}</div>`;
    const by = (u) => R.find((x) => x.uid === u);
    b.querySelectorAll("[data-pl]").forEach((e) => (e.onclick = () => leaderDlg(by(e.dataset.pl), async () => { await reload(); await tPeople(b, true); })));
    b.querySelectorAll("[data-pm]").forEach((e) => (e.onclick = () => window.crmOpenMember(e.dataset.pm)));
    const pa = $o("pp-a"), pb = $o("pp-b"); if (pa) pa.onclick = () => { S.page--; draw(); }; if (pb) pb.onclick = () => { S.page++; draw(); };
  };
  $o("pp-q").oninput = (e) => { S.q = e.target.value; S.page = 1; draw(); };
  $o("pp-st").onchange = (e) => { S.st = e.target.value; S.page = 1; draw(); };
  $o("pp-x").onclick = async (ev) => {
    busy(ev.target, true, "만드는 중…");
    try {
      const XLSX = await import("https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs");
      const ws = XLSX.utils.aoa_to_sheet([["이름", "아이디", "사번", "소속", "직급", "직책", "상태", "리더 자리", "최근 로그인"]].concat(find().map((x) => [x.name || "", x.loginId || "", x.empNo, x.path, x.rank, x.position, x.consentWait ? "동의 대기" : (PST[x.st] || PST.wait)[0], (x.seats || []).map((s) => s.path + (s.title ? " " + s.title : "")).join(", "), x.lastLogin ? fd(x.lastLogin) : ""])));
      ws["!cols"] = [12, 14, 14, 28, 10, 12, 10, 28, 17].map((w) => ({ wch: w }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "구성원 명단");
      XLSX.writeFile(wb, `${O.orgId}_구성원명단_${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)}.xlsx`);
    } catch (e) { O.toast("엑셀을 만들지 못했습니다: " + e.message, "error"); } finally { busy(ev.target, false); }
  };
  draw();
}
/* 리더 지정 창 — 조직은 본인 소속, 직함은 그 단계의 리더 직함, 요청일은 오늘로 미리 채움. 요청 근거는 약관 제29조의5 ⑥ 때문에 꼭 남김 */
function leaderDlg(x, done) {
  const U = O.d.units.slice().sort((p, q) => p.pathNames.join(" ").localeCompare(q.pathNames.join(" "), "ko")); const T = (O.d.titles || []).filter((t) => t.leader);
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); const had = x.seats.length > 0; const last = O.lastReq && O.lastReq.org === O.orgId ? O.lastReq : {};
  const guess = (uid) => { const u = U.find((v) => v.unitId === uid); const own = T.find((t) => t.name === x.position); const lv = u && T.find((t) => t.level === u.level); return own && (!u || !own.level || own.level === u.level) ? own.name : lv ? lv.name : ""; };
  const has = (id) => U.some((u) => u.unitId === id);
  let L = x.seats.map((s) => ({ unitId: has(s.unitId) ? s.unitId : "", title: s.title })), cur = 0;
  if (!L.length) { const id = has(x.unitId) ? x.unitId : ""; L = [{ unitId: id, title: guess(id) }]; }
  const who = (O.d.admins || []).filter((a) => a.status === "active").map((a) => (a.profile ? a.profile.name + (a.profile.dept ? " · " + a.profile.dept : "") : a.name)).filter(Boolean);
  const chip = (k, v) => `<button type="button" class="og-btn sec sm" data-${k}="${esc(v)}" style="margin:5px 5px 0 0">${esc(v)}</button>`;
  const w = document.createElement("div"); w.id = "org-app"; w.style.cssText = "max-width:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px";
  w.innerHTML = `<div role="dialog" aria-modal="true" style="background:#fff;border-radius:14px;max-width:500px;width:100%;max-height:92vh;overflow:auto;padding:20px">
    <h3 style="margin:0 0 4px;font-size:18px">${esc(x.name || x.empNo)} 님 ${had ? "리더·직함 변경" : "리더로 지정"}</h3><p class="og-desc" style="margin-bottom:12px">사번 ${esc(x.empNo)}${x.path ? " · " + esc(x.path) : ""}${x.position ? " · " + esc(x.position) : ""}</p>
    <div style="font-size:12.5px;font-weight:600;color:#3D4B5C;margin-bottom:5px">맡을 조직 · 직함</div>
    <div data-list></div><div style="margin-bottom:8px">${(T.length ? T.map((t) => t.name) : ["본부장", "사업단장", "지점장", "팀장"]).slice(0, 12).map((v) => chip("tt", v)).join("")}</div>
    <button type="button" class="og-btn sec sm" data-add>+ 자리 더하기</button><div class="og-meta" style="margin-top:6px">볼 수 있는 범위는 직함이 아니라 「맡을 조직」과 그 아래로 정해집니다.</div>
    <div class="og-warn"><b>누가 요청했나요?</b> 본사 지정·변경·회수는 회사 요청이 있을 때만 하며 기록에 남습니다.
     <div class="og-grid" style="grid-template-columns:1fr;margin-top:8px"><label>요청한 사람(회사)<input data-f="rb" maxlength="40" value="${esc(last.by || "")}"><span>${who.map((v) => chip("rb", v)).join("")}</span></label><label>요청 방법<input data-f="rh" maxlength="60" value="${esc(last.how || "")}"><span>${["전화", "메일", "카카오톡", "공문"].map((v) => chip("rh", v)).join("")}</span></label><label>요청일<input data-f="ra" type="date" value="${today}"></label></div></div>
    <div class="og-act">${had ? '<button class="og-btn sec" data-rv style="margin-right:auto;color:#B42318">리더 회수</button>' : ""}<button class="og-btn sec" data-x>취소</button><button class="og-btn" data-ok>${had ? "저장" : "리더로 지정"}</button></div></div>`;
  document.body.appendChild(w);
  const f = (k) => w.querySelector(`[data-f="${k}"]`); const close = () => { w.remove(); document.removeEventListener("keydown", key); }; const key = (e) => { if (e.key === "Escape") close(); }; document.addEventListener("keydown", key);
  const box = w.querySelector("[data-list]");
  const draw = () => {
    if (cur >= L.length) cur = L.length - 1;
    box.innerHTML = L.map((s, i) => `<div data-i="${i}" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px"><select aria-label="맡을 조직" style="flex:1 1 100%;min-width:0;width:auto"><option value="">조직 고르기</option>${U.map((u) => `<option value="${u.unitId}"${u.unitId === s.unitId ? " selected" : ""}>${esc(u.pathNames.join(" › "))}</option>`).join("")}</select><input aria-label="직함" maxlength="30" placeholder="직함 직접 입력" value="${esc(s.title)}" style="flex:1;min-width:0;width:auto"><button type="button" class="og-btn sec sm" data-del aria-label="이 자리 빼기" style="width:28px;padding:0">×</button></div>`).join("");
    box.querySelectorAll("[data-i]").forEach((d) => { const i = +d.dataset.i; const t = d.querySelector("input"); d.addEventListener("focusin", () => { cur = i; });
      d.querySelector("select").onchange = (e) => { L[i].unitId = e.target.value; if (!t.value.trim()) t.value = L[i].title = guess(e.target.value); }; t.oninput = () => { L[i].title = t.value; };
      d.querySelector("[data-del]").onclick = () => { L.splice(i, 1); if (!L.length) L.push({ unitId: "", title: "" }); draw(); }; });
  };
  draw();
  w.querySelectorAll("button[data-tt]").forEach((c) => (c.onclick = () => { L[cur].title = c.dataset.tt; draw(); }));
  w.querySelector("[data-add]").onclick = () => { if (L.length >= 10) { O.toast("최대 10자리까지입니다.", "error"); return; } L.push({ unitId: "", title: "" }); cur = L.length - 1; draw(); };
  w.querySelectorAll("button[data-rb]").forEach((c) => (c.onclick = (e) => { e.preventDefault(); f("rb").value = c.dataset.rb; })); w.querySelectorAll("button[data-rh]").forEach((c) => (c.onclick = (e) => { e.preventDefault(); f("rh").value = c.dataset.rh; }));
  w.querySelector("[data-x]").onclick = close; let dn = null; w.onmousedown = (e) => { dn = e.target; }; w.onclick = (e) => { if (e.target === w && dn === w) close(); };   /* ★ [2026-12-28] 끌어서 바깥에 놓아도 닫히지 않게 */
  const send = async (list, btn, msg) => {
    const q = { reqBy: f("rb").value.trim(), reqAt: f("ra").value, reqHow: f("rh").value.trim() };
    if (!q.reqBy || !q.reqHow || !q.reqAt) { O.toast("요청한 사람·요청 방법·요청일을 넣어 주세요.", "error"); (q.reqBy ? (q.reqHow ? f("ra") : f("rh")) : f("rb")).focus(); return; }
    if (!list.length && !confirm("이 사람의 리더 자리를 모두 회수할까요? 리더 화면을 바로 쓸 수 없게 됩니다.")) return;
    busy(btn, true);
    try { await api(Object.assign({ action: "leader_set", orgId: O.orgId, empNo: x.empNo, seats: list }, q)); O.lastReq = { org: O.orgId, by: q.reqBy, how: q.reqHow }; close(); O.toast(msg, "success"); await done(); }
    catch (e) { O.toast(e.message, "error"); busy(btn, false); }
  };
  w.querySelector("[data-ok]").onclick = (e) => {
    const S2 = L.filter((s) => s.unitId).map((s) => ({ unitId: s.unitId, title: s.title.trim() }));
    if (!S2.length) { O.toast("맡을 조직을 골라 주세요.", "error"); return; } if (L.some((s) => !s.unitId && s.title.trim())) { O.toast("조직을 고르지 않은 줄이 있습니다.", "error"); return; }
    if (new Set(S2.map((s) => s.unitId)).size < S2.length) { O.toast("같은 조직이 두 번 들어 있습니다.", "error"); return; }
    send(S2, e.target, had ? "저장했습니다." : "리더로 지정했습니다.");
  };
  if (had) w.querySelector("[data-rv]").onclick = (e) => send([], e.target, "회수했습니다.");
}

/* ⑤-2 리더 자리 — 본사 초기 지정(회사 관리자 승인 화면은 3단계). 자리마다 그 조직과 아래 전부를 봄, 겸직은 합산 */
function tLeaders(b) {
  const U = O.d.units.slice().sort((x, y) => x.pathNames.join(" ").localeCompare(y.pathNames.join(" "), "ko"));
  const uOpt = U.map((u) => `<option value="${u.unitId}">${esc(u.pathNames.join(" › "))}</option>`).join("");
  const tOpt = (O.d.titles || []).filter((t) => t.leader).map((t) => `<option>${esc(t.name)}</option>`).join("");
  const Ld = O.d.leaders || [];
  b.innerHTML = `<div class="og-box"><p class="og-desc">리더(본부장·사업단장·지점장 등)는 <b>자리를 지정받아야만</b> 그 조직과 아래 전 단계를 볼 수 있습니다. 직함과 권한은 따로이며, 한 사람이 여러 자리를 맡으면 범위를 합칩니다. 자비아에 가입해 단체와 연결된 사번만 지정할 수 있습니다(가입 연결은 3단계). 이후 지정·승인은 회사 관리자가 조직·권한 탭에서 하게 됩니다(3단계).</p>
   <div class="og-tw"><table class="og-tbl"><thead><tr><th>이름</th><th>사번</th><th>맡은 자리</th><th></th></tr></thead><tbody>
   ${Ld.length ? Ld.map((l) => `<tr><td>${esc(l.name)} <small>${esc(l.loginId)}</small></td><td>${esc(l.empNo)}</td><td>${l.seats.map((s) => `<div>${esc(s.path)}${s.title ? " · " + esc(s.title) : ""} ${s.approvedBy.startsWith("hq:") ? `<span class="og-tag org" title="회사 요청: ${esc(s.orgRequest ? s.orgRequest.by + " · " + s.orgRequest.at + " · " + s.orgRequest.how : "")}">본사 지정${s.companyConfirmed ? "·회사 확인" : ""}</span>` : '<span class="og-tag grn">회사 승인</span>'}</div>`).join("")}</td><td class="og-nw"><button class="og-btn sm" data-le="${esc(l.empNo)}">리더·직함 변경</button> <button class="og-btn sec sm" data-e="${esc(l.empNo)}">자리 회수</button></td></tr>`).join("") : '<tr><td colspan="4" class="og-empty">지정된 리더가 없습니다.</td></tr>'}
   </tbody></table></div>
   <div class="og-grid" style="margin-top:14px"><label>사번<input id="ol-emp" maxlength="20"></label><label>맡을 조직<select id="ol-unit">${uOpt}</select></label><label>직함<input id="ol-title" maxlength="30" list="ol-tl" placeholder="직접 입력"><datalist id="ol-tl">${tOpt}</datalist></label></div>
   <div class="og-warn" style="margin-top:12px">본사 지정·회수는 <b>회사 요청이 있을 때만</b> 합니다(이용약관 제29조의5 ⑥). 요청 근거를 남겨 주세요.</div>
   <div class="og-grid" style="margin-top:10px"><label>요청한 사람(회사)<input id="ol-rb" maxlength="40" placeholder="예) 엑셀 영업지원팀 홍길동"></label><label>요청일<input id="ol-ra" type="date"></label><label>요청 방법<input id="ol-rh" maxlength="60" placeholder="예) 메일(12/20)·공문"></label></div>
   <div class="og-act"><span class="og-meta">이미 자리가 있는 사람이면 자리가 하나 더해집니다(겸직).</span><button class="og-btn" id="ol-add">자리 지정</button></div></div>`;
  $o("ol-add").onclick = async (ev) => {
    const empNo = $o("ol-emp").value.trim(); const cur = Ld.find((l) => l.empNo === empNo);
    const seats = (cur ? cur.seats.map((s) => ({ unitId: s.unitId, title: s.title })) : []).concat([{ unitId: $o("ol-unit").value, title: $o("ol-title").value.trim() }]);
    busy(ev.target, true);
    try { await api({ action: "leader_set", orgId: O.orgId, empNo, seats, reqBy: $o("ol-rb").value.trim(), reqAt: $o("ol-ra").value, reqHow: $o("ol-rh").value.trim() }); O.toast("지정했습니다.", "success"); await reload(); tLeaders(b); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
  b.querySelectorAll("[data-le]").forEach((x) => (x.onclick = () => leaderDlg(Ld.find((l) => l.empNo === x.dataset.le), async () => { await reload(); tLeaders(b); })));
  b.querySelectorAll("[data-e]").forEach((x) => (x.onclick = async () => {
    const rb = $o("ol-rb").value.trim(), ra = $o("ol-ra").value, rh = $o("ol-rh").value.trim();
    if (!rb || !ra || !rh) { O.toast("아래 「요청한 사람·요청일·요청 방법」을 먼저 넣어 주세요.", "error"); return; }
    if (!confirm("이 사람의 리더 자리를 모두 회수할까요? 즉시 리더 화면을 쓸 수 없게 됩니다.")) return;
    try { await api({ action: "leader_set", orgId: O.orgId, empNo: x.dataset.e, seats: [], reqBy: rb, reqAt: ra, reqHow: rh }); O.toast("회수했습니다.", "success"); await reload(); tLeaders(b); } catch (e) { O.toast(e.message, "error"); }
  }));
}

/* ⑥ 기존 회원 전환 (2026-12-14 A-4) — 이미 자비아에 가입한 그 회사 회원을 단체 구성원으로
   후보 찾기(소속사 칸 검색어) → 이름 지문으로 짝 맞추기 → 본사가 사번 확인·지정 → 엑셀 확인용 목록 → 전환 실행 → 필요하면 되돌리기 */
const CVS = { one: ["맞음", "grn"], many: ["명단에 동명이인", "org"], dup: ["같은 이름 회원 여럿", "org"], none: ["못 찾음", "red"], manual: ["본사 지정", "grn"] };
async function tLegacy(b) {
  b.innerHTML = `<div class="og-box og-empty">불러오는 중…</div>`;
  let r; try { r = await api({ action: "convert_plan", orgId: O.orgId }); } catch (e) { b.innerHTML = `<div class="og-box">불러오지 못했습니다: ${esc(e.message)}</div>`; return; }
  O.cv = r; O.cvf = O.cvf || "all"; cvPaint(b);
}
function cvState(x) { return x.converted ? "conv" : x.skip ? "skip" : x.state; }
function cvPaint(b) {
  const r = O.cv; const L = r.items || [];
  const cnt = (f) => L.filter(f).length;
  const F = { all: ["전체", () => true], one: ["맞음", (x) => cvState(x) === "one" || cvState(x) === "manual"], pick: ["고를 것", (x) => ["many", "dup"].includes(cvState(x)) && !x.pick], none: ["못 찾음", (x) => cvState(x) === "none" && !x.pick], skip: ["건너뜀", (x) => cvState(x) === "skip"], conv: ["전환됨", (x) => x.converted] };
  const rows = L.filter(F[O.cvf][1]);
  const ready = L.filter((x) => x.pick && !x.skip && !x.converted).length;
  b.innerHTML = `<div class="og-box"><p class="og-desc">이미 자비아에 가입한 이 회사 회원을 단체 구성원으로 전환합니다.
     ① 소속사 칸에 검색어가 들어간 회원을 찾아 <b>이름을 명단의 이름 지문과 대조</b>합니다(이름 원문은 명단에 저장하지 않음).
     ② 동명이인·못 찾은 회원은 엑셀 확인용 목록을 내려받아 회사에 확인한 뒤 사번을 고르거나 직접 넣습니다.
     ③ 「전환」을 누르면 구성원으로 연결되고, 그 회원은 다음 로그인 때 동의 화면을 봅니다. 잘못 전환했으면 한 명씩 되돌릴 수 있습니다.
     <br><b style="color:#B42318">전환 실행은 회사 드라이브 점검(B단계)을 통과한 뒤, 정한 전환일에 눌러 주세요.</b></p>
   <div class="og-row"><label style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">소속사 검색어 <input id="cv-kw" maxlength="20" value="${esc(r.keyword || "엑셀")}" style="width:120px"></label><button class="og-btn" id="cv-match">후보 찾기·짝 맞추기</button>
    <span class="og-meta">${r.at ? `마지막 짝 맞추기 ${esc(fd(r.at))} · ${esc(r.byName || "")}` : "아직 짝 맞추기를 하지 않았습니다"}</span></div></div>
   ${L.length ? `<div class="og-box"><div class="og-row" style="flex-wrap:wrap;gap:6px">${Object.keys(F).map((k) => `<button class="og-btn ${O.cvf === k ? "" : "sec"}" data-cvf="${k}">${F[k][0]} ${fmt(cnt(F[k][1]))}</button>`).join("")}</div>
     <div class="og-tw" style="margin-top:10px"><table class="og-tbl"><thead><tr><th><input type="checkbox" id="cv-all" title="보이는 회원 모두 선택"></th><th>이름</th><th>입력한 소속사</th><th>결과</th><th>사번 · 소속</th><th>전환</th></tr></thead><tbody>
     ${rows.map((x) => { const st = cvState(x); const tag = x.converted ? '<span class="og-tag grn">전환됨</span>' : x.skip ? '<span class="og-tag">건너뜀</span>' : `<span class="og-tag ${CVS[x.state] ? CVS[x.state][1] : ""}">${esc(CVS[x.state] ? CVS[x.state][0] : x.state)}</span>`;
       const pi = x.pickInfo; const cur = pi ? `${esc(pi.empNo)} · ${esc(pi.path || "-")} · ${esc(pi.rank || "")}` : "";
       const sel = x.converted ? cur : `<select data-cvp="${esc(x.uid)}" style="max-width:280px"><option value="">${x.cands.length ? "사번 고르기" : "(후보 없음)"}</option>${x.cands.map((c) => `<option value="${esc(c.empNo)}" ${x.pick === c.empNo ? "selected" : ""}>${esc(c.empNo)} · ${esc(c.path || "-")} · ${esc(c.rank || "")}</option>`).join("")}${x.pick && !x.cands.some((c) => c.empNo === x.pick) ? `<option value="${esc(x.pick)}" selected>${cur}</option>` : ""}<option value="__m">사번 직접 넣기…</option><option value="__s" ${x.skip ? "selected" : ""}>건너뛰기(전환 안 함)</option></select>`;
       const act = x.converted ? (x.via === "convert" ? `<button class="og-btn sec" data-cvu="${esc(x.uid)}">되돌리기</button>` : "") : `<input type="checkbox" data-cvc="${esc(x.uid)}" ${x.pick && !x.skip ? "" : "disabled"}>`;
       return `<tr data-st="${st}"><td>${x.converted ? "" : act}</td><td style="white-space:nowrap">${esc(x.name)} <small>${esc(x.loginId)}</small></td><td style="white-space:nowrap">${esc(x.company)}</td><td>${tag}</td><td>${sel}</td><td>${x.converted ? act : ""}</td></tr>`; }).join("") || `<tr><td colspan="6" class="og-empty">해당하는 회원이 없습니다.</td></tr>`}
     </tbody></table></div>
     <div class="og-act" style="flex-wrap:wrap"><button class="og-btn sec" id="cv-xls">엑셀 확인용 목록 내려받기</button><button class="og-btn" id="cv-run-sel">선택한 회원 전환</button><button class="og-btn" id="cv-run-all">사번이 정해진 회원 모두 전환 (${fmt(ready)}명)</button></div><div id="cv-res" class="og-meta"></div></div>` : ""}`;
  $o("cv-match").onclick = async (ev) => {
    busy(ev.target, true, "찾는 중…");
    try { O.cv = await api({ action: "convert_match", orgId: O.orgId, keyword: $o("cv-kw").value.trim() }); O.toast("짝 맞추기를 마쳤습니다.", "success"); cvPaint(b); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
  if (!L.length) return;
  b.querySelectorAll("[data-cvf]").forEach((x) => (x.onclick = () => { O.cvf = x.dataset.cvf; cvPaint(b); }));
  b.querySelectorAll("[data-cvp]").forEach((sl) => (sl.onchange = async () => {
    const uid = sl.dataset.cvp; let v = sl.value; const d = { action: "convert_pick", orgId: O.orgId, uid };
    if (v === "__m") { v = (prompt("회사에 확인한 사번을 넣어 주세요.") || "").trim(); if (!v) { await tLegacy(b); return; } d.empNo = v; }
    else if (v === "__s") d.skip = true; else d.empNo = v;
    try { await api(d); O.cv = await api({ action: "convert_plan", orgId: O.orgId }); cvPaint(b); } catch (e) { O.toast(e.message, "error"); await tLegacy(b); }
  }));
  const all = $o("cv-all"); if (all) all.onchange = () => b.querySelectorAll("[data-cvc]:not(:disabled)").forEach((c) => (c.checked = all.checked));
  b.querySelectorAll("[data-cvu]").forEach((x) => (x.onclick = async () => {
    if (!confirm("이 회원의 전환을 되돌릴까요? 단체 소속이 풀리고 명단의 사번은 다시 「대기」가 됩니다.")) return;
    try { await api({ action: "convert_undo", orgId: O.orgId, uid: x.dataset.cvu }); O.toast("되돌렸습니다.", "success"); O.cv = await api({ action: "convert_plan", orgId: O.orgId }); cvPaint(b); } catch (e) { O.toast(e.message, "error"); }
  }));
  const go = async (btn, uids) => {
    const n = uids ? uids.length : ready; if (!n) return O.toast("전환할 회원을 골라 주세요.", "error");
    if (!confirm(`${n}명을 단체 구성원으로 전환합니다.\n전환된 회원은 다음 로그인 때 동의 화면을 보고, 일반 입구 대신 회사 전용 화면으로 로그인하게 됩니다.\n회사 드라이브 점검(B단계)을 통과한 뒤 정한 전환일인가요?`)) return;
    busy(btn, true, "전환 중…");
    try { const res = await api(Object.assign({ action: "convert_run", orgId: O.orgId }, uids ? { uids } : {})); O.cv = await api({ action: "convert_plan", orgId: O.orgId }); cvPaint(b);
      const nm = {}; (O.cv.items || []).forEach((x) => { nm[x.uid] = x.name; });
      $o("cv-res").innerHTML = `✓ ${fmt(res.ok)}명 전환${res.skipped.length ? ` · 건너뜀 ${fmt(res.skipped.length)}명: ${res.skipped.map((s2) => esc((nm[s2.uid] || s2.uid) + "(" + s2.reason + ")")).join(", ")}` : ""}`; O.toast(`${fmt(res.ok)}명을 전환했습니다.`, "success"); }
    catch (e) { O.toast(e.message, "error"); busy(btn, false); }
  };
  $o("cv-run-sel").onclick = (ev) => go(ev.target, [...b.querySelectorAll("[data-cvc]:checked")].map((c) => c.dataset.cvc));
  $o("cv-run-all").onclick = (ev) => go(ev.target, null);
  $o("cv-xls").onclick = async () => {
    try {
      const XLSX = await import("https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs");
      const head = ["이름", "아이디", "입력한 소속사", "결과", "정한 사번", "정한 소속", "직급", "후보 사번(소속)", "전환"];
      const body = L.map((x) => [x.name, x.loginId, x.company, x.converted ? "전환됨" : x.skip ? "건너뜀" : (CVS[x.state] || [x.state])[0], x.pick || "", x.pickInfo ? x.pickInfo.path : "", x.pickInfo ? x.pickInfo.rank : "", x.cands.map((c) => `${c.empNo}(${c.path})`).join(" / "), x.converted ? "O" : ""]);
      const ws = XLSX.utils.aoa_to_sheet([head].concat(body)); ws["!cols"] = [10, 14, 18, 14, 12, 26, 8, 40, 6].map((w) => ({ wch: w }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "전환 확인");
      XLSX.writeFile(wb, `${O.orgId}_기존회원_전환확인_${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)}.xlsx`);
    } catch (e) { O.toast("목록을 만들지 못했습니다: " + e.message, "error"); }
  };
}

/* ⑦ 기록·집계 */
/* ⑨ 알림톡 지갑 (2026-12-14) — 회사(단체) 잔액 1개 · 리더스에서 회사·리더가 보내는 알림톡(공지 안내) 건당 20P 단체 부담 */
const WF = [["all", "전체"], ["in", "충전"], ["grant", "무상"], ["adjust", "조정"], ["spend", "사용"]];
const wIn = (x, f) => f === "all" || (f === "in" && (x.type === "charge" || x.type === "manual")) || x.type === f;
const wKst = (iso) => (iso ? new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "-");
const wDet = (x) => (x.card ? `결제 ${fmt(x.card.paid)}원${x.card.name ? " · " + x.card.name : ""}${x.card.last4 ? " ****" + x.card.last4 : ""}${x.card.auth ? " · 승인 " + x.card.auth : ""}`
  : x.notice ? `「${x.notice.title || ""}」 보냄 ${fmt(x.notice.sent)}건${x.notice.refunded ? ` · 못 보낸 ${fmt(x.notice.refunded)}건 되돌림` : ""}`
  : x.memo || "");
async function tWallet(b, ym, f) {
  f = f || "all";
  b.innerHTML = `<div class="og-empty">불러오는 중…</div>`;
  let r; try { r = await api({ action: "wallet_view", orgId: O.orgId, ym: ym || "" }); } catch (e) { b.textContent = "불러오지 못했습니다: " + e.message; return; }
  const cls = r.balance < 0 ? "og-neg" : r.balance < r.low ? "og-low" : "";
  const sg = (n) => (n > 0 ? "+" : "") + fmt(n); const m = r.month;
  const rows = r.list.filter((x) => wIn(x, f));
  b.innerHTML = `<div class="og-box"><div class="og-wbal">회사 잔액 <b class="${cls}">${fmt(r.balance)}P</b></div>
    <div class="og-meta">회사(단체) 전체가 쓰는 잔액입니다. 리더스에서 회사·리더가 보내는 알림톡 1건에 ${r.price}P(=${r.price}원)가 빠집니다. 회사 관리자는 리더스 화면 상단 잔액을 눌러 법인카드로 충전합니다(결제 즉시 반영).
    ${fmt(r.low)}P 미만이면 회사 관리자에게 충전 안내 팝업이 뜹니다. 회사 화면 내역에는 본사 담당자 아이디 대신 「본사」로 보입니다.</div></div>
   <div class="og-box"><b>본사 충전·지급·조정</b> <span class="og-meta">입금 충전: 입금을 확인했을 때 · 무상 지급: 회사에 포인트를 그냥 줄 때(사유 필수) · 조정: 잘못 들어간 것을 바로잡을 때(± · 사유 필수) · <b>사유·메모는 회사 화면 내역에도 그대로 보입니다</b>(담당자 아이디는 「본사」로 표시)</span>
    <div class="og-row" style="margin-top:8px;flex-wrap:wrap;gap:8px"><select id="ow-k"><option value="manual">입금 충전</option><option value="grant">무상 지급</option><option value="adjust">조정</option></select>
     <input id="ow-a" type="number" step="1000" placeholder="금액(P) 예) 20000" style="width:160px"><input id="ow-m" maxlength="100" placeholder="사유·메모 예) 오픈 기본 제공" style="flex:1;min-width:160px">
     <button class="og-btn" id="ow-go">반영</button></div></div>
   <div class="og-box"><div class="og-row" style="flex-wrap:wrap;gap:8px"><b>내역</b><select id="ow-ym">${r.months.map((x) => `<option ${x === r.ym ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
     <button class="og-btn sec" id="ow-csv">엑셀 내려받기</button></div>
    <div class="og-meta" style="margin:6px 0">카드 충전 ${sg(m.charge)} · 입금 충전 ${sg(m.manual)} · 무상 지급 ${sg(m.grant)} · 조정 ${sg(m.adjust)} · 사용 ${fmt(m.count)}건 -${fmt(m.used)}P</div>
    <div class="og-row" style="flex-wrap:wrap;gap:6px;margin-bottom:6px">${WF.map(([k, t]) => `<button class="og-btn ${k === f ? "" : "sec"}" data-wf="${k}" style="padding:4px 10px">${t}</button>`).join("")}</div>
    ${rows.length ? `<div style="overflow-x:auto"><table class="og-tbl"><thead><tr><th>일시</th><th>구분</th><th style="text-align:right">포인트</th><th style="text-align:right">잔액</th><th>상세</th><th>처리</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(wKst(x.at))}</td><td>${esc(x.typeKo)}</td><td style="text-align:right;color:${x.amount < 0 ? "#B42318" : "#067647"}">${sg(x.amount)}</td><td style="text-align:right">${fmt(x.balanceAfter)}</td><td>${esc(wDet(x))}</td><td>${esc(x.by || "")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="og-empty">내역이 없습니다.</div>`}</div>`;
  $o("ow-ym").onchange = () => tWallet(b, $o("ow-ym").value, f);
  b.querySelectorAll("[data-wf]").forEach((x) => (x.onclick = () => tWallet(b, r.ym, x.dataset.wf)));
  $o("ow-csv").onclick = () => {
    const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const lines = [["일시", "구분", "포인트", "처리 후 잔액", "상세", "처리한 사람"].map(q).join(",")].concat(rows.map((x) => [wKst(x.at), x.typeKo, x.amount, x.balanceAfter, wDet(x), x.by].map(q).join(",")));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `알림톡내역_${O.orgId}_${r.ym}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  $o("ow-go").onclick = async (ev) => {
    const kind = $o("ow-k").value, amount = Math.round(Number($o("ow-a").value) || 0), memo = $o("ow-m").value.trim();
    if (!amount) return O.toast("금액을 넣어 주세요.", "error");
    const ko = { manual: "입금 충전", grant: "무상 지급", adjust: "조정" }[kind];
    if (!confirm(`${O.d.org.name}에 ${ko} ${sg(amount)}P를 반영할까요?`)) return;
    busy(ev.target, true);
    try { const x = await api({ action: "wallet_add", orgId: O.orgId, kind, amount, memo }); O.toast(`반영했습니다 · 잔액 ${fmt(x.balance)}P`, "success"); tWallet(b, r.ym, f); }
    catch (e) { O.toast(e.message, "error"); busy(ev.target, false); }
  };
}

/* ═════ ★ [2026-12-23] 회사 드라이브 — 상태만 봄(연결·끊기는 회사 전체관리자가 리더스 화면에서) · 본사도 구성원 자료는 볼 수 없음 ═════ */
async function tDrive(b) {
  b.innerHTML = `<div class="og-empty">불러오는 중…</div>`;
  const id = O.orgId; let r;
  try { r = (await O.drive({ action: "status", orgId: id })).data || {}; if (!r.success) throw new Error(r.error || "처리하지 못했습니다."); }
  catch (e) { if (O.tab === "drive" && O.orgId === id) b.innerHTML = `<div class="og-box">불러오지 못했습니다: ${esc(e.message)}</div>`; return; }
  if (O.tab !== "drive" || O.orgId !== id) return;
  const day = (ms) => (ms ? new Date(Number(ms) + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "-");
  const gb = (n) => (n / 1073741824).toFixed(1) + "GB";
  const pc = r.limit ? Math.min(100, Math.round((r.usage / r.limit) * 100)) : 0;
  const st = r.on ? ["grn", r.demo ? "연결됨 (가상)" : "연결됨"] : r.broken ? ["red", "연결 끊김"] : ["org", "연결 안 됨"];
  const row = (k, v) => `<tr><th style="width:130px">${k}</th><td style="overflow-wrap:anywhere">${v}</td></tr>`;
  const tip = r.on ? (pc >= 85 ? "용량이 얼마 남지 않았습니다. 회사에 구글 계정 저장 공간을 늘리도록 안내해 주세요." : "정상입니다.")
    : r.broken ? "회사 구글 계정에서 연결을 해제했거나 비밀번호가 바뀌었습니다. 회사 전체관리자에게 리더스 화면 「조직·권한」 › 「☁ 회사 드라이브」에서 <b>같은 계정으로 「다시 연결」</b>을 누르도록 안내해 주세요. 그동안 구성원은 고객 자료를 저장·열람할 수 없습니다."
    : "회사 전체관리자에게 리더스 화면 「조직·권한」 › 「☁ 회사 드라이브」에서 <b>「회사 구글 계정 연결」</b>을 누르도록 안내해 주세요. 연결 전에는 구성원이 고객 자료를 저장할 수 없습니다.";
  b.innerHTML = `<div class="og-box"><div class="og-row"><b>회사 드라이브</b> <span class="og-tag ${st[0]}">${st[1]}</span><button class="og-btn sec sm" id="odv-re" style="margin-left:auto">새로 확인</button></div>
    <div class="og-tw"><table class="og-tbl"><tbody>
     ${row("구글 계정", r.email ? esc(r.email) : "-")}
     ${row("연결한 때", r.connectedAt ? esc(day(r.connectedAt)) + (r.connectedBy ? " · " + esc(r.connectedBy) : "") : "-")}
     ${r.broken && r.lastErrAt ? row("끊긴 것을 안 때", esc(day(r.lastErrAt))) : ""}${!r.on && !r.broken && r.offAt ? row("연결을 끊은 때", esc(day(r.offAt))) : ""}
     ${r.on ? row("자료 폴더", `구성원 ${fmt(r.members)}명`) : ""}
     ${r.on ? row("사용량", r.limit ? `${gb(r.usage)} / ${gb(r.limit)} (${pc}%)<div class="og-bar" style="max-width:320px;margin:6px 0 0"><i style="width:${pc}%${pc >= 85 ? ";background:#B42318" : ""}"></i></div>` : "확인하지 못했습니다") : ""}
    </tbody></table></div>
    <div class="${r.on && pc < 85 ? "og-note" : "og-warn"}">${tip}</div>
    <div class="og-meta">본사는 상태만 볼 수 있습니다. 연결·끊기는 회사 전체관리자만 하고, 구성원의 고객 자료는 본사·회사 관리자·리더 화면에서 열리지 않습니다. 연결·끊기 이력은 「기록·집계」에 남습니다.</div></div>`;
  $o("odv-re").onclick = () => tDrive(b);
}

async function tLog(b) {
  b.innerHTML = `<div class="og-box"><div class="og-row"><b>이용 집계</b> <span class="og-meta">매일 새벽 3시 40분에 전날 것을 자동으로 만듭니다.</span></div>
   <div class="og-row" style="margin-top:8px"><input type="date" id="ol-d"><button class="og-btn sec" id="ol-run">이 날짜 다시 집계</button><span id="ol-res" class="og-meta"></span></div></div>
   <div class="og-box"><b>열람 기록 (최근 100건)</b> <span class="og-meta">구성원 상세·활용 리포트를 누가 열었는지, 본사 열람</span><div id="ol-acc" class="og-empty">불러오는 중…</div></div>
   <div class="og-box"><b>작업 기록 (최근 100건)</b><div id="ol-list" class="og-empty">불러오는 중…</div></div>`;
  const y = new Date(Date.now() + 9 * 3600e3 - 864e5).toISOString().slice(0, 10); $o("ol-d").value = y;
  $o("ol-run").onclick = async (ev) => {
    busy(ev.target, true, "집계 중…");
    try { const r = await api({ action: "stats_run", orgId: O.orgId, date: $o("ol-d").value }); const t = (r.totals || {})[O.orgId] || {}; $o("ol-res").textContent = `${r.date}: 가입 ${fmt(t.members)}명 중 접속 ${fmt(t.acc)}명 · 기능 사용 ${fmt(t.act)}명 · 기능 ${fmt(t.fn)}회 · 자비아 AI ${fmt(t.mj)}회`; }
    catch (e) { O.toast(e.message, "error"); }
    busy(ev.target, false);
  };
  const tbl = (head, rows) => rows.length ? `<div class="og-tw"><table class="og-tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>` : '<div class="og-empty">기록이 없습니다.</div>';
  try {
    const [a, r] = await Promise.all([api({ action: "access_log", orgId: O.orgId }), api({ action: "audit", orgId: O.orgId })]);
    const ea = $o("ol-acc"); ea.className = ""; ea.innerHTML = tbl(["일시", "열람", "열람한 사람", "구분"], a.list.map((x) => `<tr><td class="og-nw">${fd(x.at)}</td><td>${esc(ACC[x.action] || x.action)}</td><td>${esc(x.viewer)}${x.loginId ? ` <span class="og-meta">(${esc(x.loginId)})</span>` : ""}</td><td>${esc(x.role === "hq" ? "본사" : RK[x.role] || (x.role === "leader" ? "조직 리더" : x.role))}</td></tr>`));
    const el = $o("ol-list"); el.className = ""; el.innerHTML = tbl(["일시", "작업", "내용", "작업자"], r.list.map((x) => `<tr><td class="og-nw">${fd(x.at)}</td><td>${esc(ACT[x.action] || x.action)}</td><td class="og-det">${esc(Object.entries(x.detail || {}).map(([k, v]) => k + ": " + (Array.isArray(v) ? v.join(", ") : v)).join(" · "))}</td><td>${esc(x.by)}${x.byType === "org" ? " (회사)" : ""}</td></tr>`));
  } catch (e) { $o("ol-list").textContent = "불러오지 못했습니다: " + e.message; }
}

function injectCss() {
  const s = document.createElement("style");
  s.textContent = `
#org-app{max-width:1200px;font-size:14px;color:#1F2A37}
#org-app *{box-sizing:border-box}
#org-app .og-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}
#org-app .og-h h2{margin:0;font-size:20px;flex:1;min-width:0;word-break:keep-all}
#org-app .og-lead,#org-app .og-desc{color:#5B6878;font-size:13px;line-height:1.7;margin:4px 0 14px;word-break:keep-all}
#org-app .og-btn{height:36px;padding:0 14px;border-radius:6px;border:1px solid #1E3A8A;background:#1E3A8A;color:#fff;font-weight:600;font-size:13px;cursor:pointer;font-family:inherit;white-space:nowrap}
#org-app .og-btn.sec{background:#fff;color:#1E3A8A;border-color:#C9D3E3}
#org-app .og-btn.sm{height:28px;padding:0 9px;font-size:12px}
#org-app .og-btn:disabled{opacity:.55;cursor:default}
#org-app .og-empty{padding:22px;color:#8592A3;text-align:center}
#org-app .og-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
#org-app .og-card{text-align:left;background:#fff;border:1px solid #E3E8EF;border-radius:10px;padding:14px 16px;cursor:pointer;font-family:inherit;min-width:0}
#org-app .og-card:hover{border-color:#1E3A8A;box-shadow:0 2px 10px rgba(30,58,138,.08)}
#org-app .og-ct{font-weight:700;font-size:16px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#org-app .og-ct i{width:12px;height:12px;border-radius:3px;display:inline-block}
#org-app .og-ct small{color:#8592A3;font-weight:500;font-size:12px}
#org-app .og-cs{color:#5B6878;font-size:13px;margin:3px 0 10px}
#org-app .og-cm{display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px;color:#5B6878}
#org-app .og-cm b{color:#1F2A37;margin-left:3px}#org-app .og-cm b.og-low{color:#B54708}#org-app .og-cm b.og-neg{color:#B42318}
#org-app .og-cd{font-size:12px;color:#8592A3;margin-top:8px}
#org-app .og-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid #E3E8EF;margin:10px 0 14px}
#org-app .og-tag[hidden]{display:none}#org-app .iq-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;width:100%;border:0;border-bottom:1px solid #EEF1F5;background:none;padding:12px 2px;font:inherit;font-size:13.5px;text-align:left;cursor:pointer}#org-app .iq-r:hover{background:#F6F8FB}#org-app .iq-r b{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}#org-app .iq-r i{font-style:normal;color:#B42318;font-size:12px}#org-app .iq-r span:last-child{font-size:12.5px;color:#5B6878}
#org-app .iq-m.hq{background:#F4F8FF;border-color:#C7D7FE}#org-app .iq-t{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.7}#org-app .iq-i{display:block;max-width:100%;border:1px solid #E3E8EF;border-radius:8px;margin-top:10px}
#org-app .og-tabs button{border:0;background:none;padding:9px 12px;font-size:13.5px;font-weight:600;color:#5B6878;cursor:pointer;border-bottom:2px solid transparent;font-family:inherit}
#org-app .og-tabs button.on{color:#1E3A8A;border-bottom-color:#1E3A8A}
#org-app .og-box{background:#fff;border:1px solid #E3E8EF;border-radius:10px;padding:16px;margin-bottom:12px;min-width:0}
#org-app .og-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px 14px}
#org-app .og-grid label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:600;color:#3D4B5C;min-width:0}
#org-app .og-grid small{font-weight:400;color:#8592A3;line-height:1.5}
#org-app .og-wide{grid-column:1/-1}
#org-app input:not([type=checkbox]):not([type=color]):not([type=file]),#org-app select,#org-app textarea{height:36px;padding:0 10px;border:1px solid #D5DCE6;border-radius:6px;font-size:13px;font-family:inherit;font-weight:400;width:100%;max-width:100%}
#org-app textarea{height:auto;padding:8px 10px}
#org-app input[type=color]{width:42px;height:36px;padding:2px;border:1px solid #D5DCE6;border-radius:6px;flex:none}
#org-app input[type=file]{max-width:100%;font-size:13px}
#org-app .og-chk{flex-direction:row!important;align-items:center;gap:8px!important;font-size:13.5px!important}
#org-app .og-tbl .og-chk{display:inline-flex}
#org-app .og-i{color:#1E3A8A;cursor:help}
#org-app .og-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#org-app .og-row input{flex:1 1 140px;width:auto}
#org-app .og-act{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px;align-items:center}
#org-app .og-meta{font-size:12.5px;color:#5B6878;margin-top:8px;line-height:1.7;word-break:keep-all;overflow-wrap:anywhere}
#org-app .og-tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin-top:8px;max-width:100%}
#org-app .og-tbl{width:100%;border-collapse:collapse;font-size:13px}
#org-app .og-tbl th,#org-app .og-tbl td{padding:8px 10px;border-bottom:1px solid #EEF1F5;text-align:left;vertical-align:middle}
#org-app .og-tbl td:not(.og-det){word-break:keep-all}
#org-app .og-tbl th{background:#F6F8FB;font-weight:600;color:#3D4B5C;white-space:nowrap}
#org-app .og-tbl input,#org-app .og-tbl select{min-width:140px}
#org-app .og-nw{white-space:nowrap}
#org-app .og-det{min-width:200px;word-break:break-all;font-size:12px;color:#5B6878}
#org-app .og-tag{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11.5px;font-weight:700;background:#EEF1F5;color:#5B6878;white-space:nowrap}
#org-app .og-neg{color:#B42318}#org-app .og-low{color:#B54708}#org-app .og-wbal{font-size:14px;color:#5B6878;margin-bottom:6px}#org-app .og-wbal b{font-size:24px;margin-left:6px;color:#1F2A37}#org-app .og-wbal b.og-neg{color:#B42318}#org-app .og-wbal b.og-low{color:#B54708}
#org-app .og-tag.grn{background:#E7F6EC;color:#067647}#org-app .og-tag.red{background:#FEECEB;color:#B42318}#org-app .og-tag.org{background:#FEF3E2;color:#B54708}
#org-app .og-map,#org-app .og-pv{margin-top:14px;padding-top:12px;border-top:1px dashed #D5DCE6}
#org-app .og-pv h4{margin:0 0 8px;font-size:15px}
#org-app .og-kpi{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
#org-app .og-kpi span{background:#F6F8FB;border-radius:8px;padding:8px 10px;font-size:12px;color:#5B6878;display:flex;flex-direction:column}
#org-app .og-kpi b{font-size:18px;color:#1F2A37}
#org-app .og-kpi .red b{color:#B42318}#org-app .og-kpi .grn b{color:#067647}#org-app .og-kpi .org b{color:#B54708}
#org-app .og-warn{margin-top:10px;padding:10px 12px;background:#FFF8EB;border:1px solid #F5D9A8;border-radius:8px;font-size:13px;line-height:1.7}
#org-app details{margin-top:10px;font-size:13px}#org-app summary{cursor:pointer;color:#1E3A8A;font-weight:600}
#org-app .og-pw{margin-top:14px;padding:12px 14px;background:#EEF4FF;border:1px solid #C7D7FE;border-radius:8px;font-size:13.5px;line-height:1.9;overflow-wrap:anywhere}
#org-app .og-pw code{background:#fff;border:1px solid #C7D7FE;border-radius:4px;padding:2px 6px;font-size:14px;font-weight:700}
#org-app .og-tree,#org-app .og-tree ul{list-style:none;padding-left:18px;margin:6px 0}
#org-app .og-tree{padding-left:0}
#org-app .og-tree li{padding:3px 0;font-size:13.5px}
#org-app .og-tree small{color:#8592A3}
#org-app .og-lv{display:inline-block;font-size:11px;background:#EEF1F5;color:#5B6878;border-radius:4px;padding:1px 6px;margin-right:4px}
#org-app .og-note{background:#F4F7FB;border:1px solid #E3E8EF;border-radius:8px;padding:9px 12px;font-size:12.5px;color:#5B6878;line-height:1.6;margin:8px 0 12px;word-break:keep-all}
#org-app .og-ucs{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
#org-app .og-uc{border:1px solid #E3E8EF;border-radius:10px;padding:12px 14px;background:#fff;min-width:0}
#org-app .og-uh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
#org-app .og-uh b{font-size:15px;color:#1F2937}
#org-app .og-uh span{font-size:12px;color:#8592A3}
#org-app .og-bar{height:4px;background:#EEF1F5;border-radius:2px;margin:8px 0 10px;overflow:hidden}
#org-app .og-bar i{display:block;height:100%;background:#1E3A8A}
#org-app .og-chips{display:flex;flex-wrap:wrap;gap:6px}
#org-app .og-chip{display:inline-block;font-size:12.5px;background:#F4F7FB;border:1px solid #E3E8EF;border-radius:999px;padding:3px 10px;color:#334155;max-width:100%;overflow-wrap:anywhere}
#org-app .og-chip small{color:#8592A3;font-size:11px}
#org-app .og-sub{display:flex;flex-wrap:wrap;gap:4px;width:100%;padding-left:10px}
@media(max-width:640px){#org-app .og-h h2{font-size:17px}#org-app .og-tabs button{padding:8px 9px;font-size:12.5px}#org-app .og-box{padding:12px}}
`;
  document.head.appendChild(s);
}
