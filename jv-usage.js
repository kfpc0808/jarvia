/* ═══════════════════════════════════════════════════════════════
   jv-usage.js — 마이페이지 「내 이용현황」 (자비아 일반회원)  [2026-12-29 신설]
   · 단체 구성원의 「우리 회사 › 내 이용현황」(jv-orgentry.js)과 같은 화면 — 비교 대상만 전체 회원
   · 자료는 서버 myUsage(functions/org/usage.js) — 로그인한 본인 것만
   · 처음 탭을 누를 때 index.html 이 불러옴: jvUsage.open(그릴 곳, 서버 부르는 함수)
   ═══════════════════════════════════════════════════════════════ */
(function () {
"use strict";
const $ = (id) => document.getElementById(id);
const hx = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hdt = (s) => { if (!s) return ""; const d = new Date(new Date(s).getTime() + 9 * 3600e3); return d.toISOString().slice(0, 16).replace("T", " "); };
const call = (name, data) => _call(name, data);
const US = { run: 0, days: 30, r: null, tab: "sum", learn: null, logs: null, avg: null, useDays: 30, useCat: "", useQ: "", patDays: 30 };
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
let _call = null, _seq = 0;
async function usOpen(days) {
  if (days) US.days = days;
  const w = $("jvu"); if (!w) return; const my = ++_seq;
  w.innerHTML = `<div class="jvu-in">${usHead()}<p class="jvu-none">불러오는 중…</p></div>`; usBind();
  const n = Date.now() + 9 * 3600e3; const to = new Date(n).toISOString().slice(0, 10), from = new Date(n - (US.days - 1) * 864e5).toISOString().slice(0, 10);
  const [r, lr] = await Promise.all([call("myUsage", { from, to }).catch(() => null), US.learn ? Promise.resolve(null) : call("myUsage", { part: "learn" }).catch(() => null)]);
  if (my !== _seq || $("jvu") !== w) return;   // 그 사이 다른 기간을 눌렀거나 화면이 바뀜
  if (lr && lr.success) US.learn = lr;
  if (!r || !r.success) { w.querySelector(".jvu-in").innerHTML = usHead() + `<p class="jvu-none">${hx((r && r.error) || "불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")}</p>`; usBind(); return; }
  US.r = r; usDraw();
}
function usHead() {
  return `<div class="jvu-hd"><b>내 이용현황</b>${US.tab === "sum" ? `<div class="jvu-pd">${[7, 30, 90].map((d) => `<button type="button" data-ud="${d}" class="${US.days === d ? "on" : ""}">${d}일</button>`).join("")}</div>` : '<span style="margin-left:auto"></span>'}</div>
   <div class="jvu-tb">${US_TABS.map(([k, t]) => `<button type="button" data-ut="${k}" class="${US.tab === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
}
function usBind() {
  
  document.querySelectorAll("#jvu [data-ud]").forEach((b) => (b.onclick = () => usOpen(Number(b.dataset.ud))));
  document.querySelectorAll("#jvu [data-ut]").forEach((b) => (b.onclick = () => { US.tab = b.dataset.ut; if (US.r) usDraw(); else usOpen(); }));
}
function usReset() { _seq++; Object.assign(US, { days: 30, r: null, tab: "sum", learn: null, logs: null, avg: null, _ll: false, useDays: 30, useCat: "", useQ: "", patDays: 30 }); }
async function usNeedLogs() {
  if (US.logs || US._ll) return; US._ll = true; const my = US.run;
  const [r, a] = await Promise.all([call("myUsage", { part: "logs", days: 365 }).catch(() => null), call("myUsage", { part: "avg" }).catch(() => null)]);
  if (my !== US.run) return; US._ll = false; US.logs = r && r.success ? r : { rows: [], err: (r && r.error) || "이용 기록을 불러오지 못했습니다." }; US.avg = a && a.success ? a : null; usDraw();
}
function usDraw() {
  const w = $("jvu"); if (!w || !US.r) return; const t = US.tab; let body = "";
  if (t === "sum") body = usSum();
  else if (t === "learn") body = usLearn();
  else if (!US.logs) { usNeedLogs(); body = '<p class="jvu-none">이용 기록(최근 1년)을 불러오는 중…</p>'; }
  else if (US.logs.err) body = `<p class="jvu-none">${hx(US.logs.err)}</p>`;
  else body = t === "use" ? usUse() : t === "pat" ? usPat() : usMon();
  w.querySelector(".jvu-in").innerHTML = usHead() + body; usBind();
  w.querySelectorAll("[data-uu]").forEach((b) => (b.onclick = () => { US.useDays = Number(b.dataset.uu); usDraw(); }));
  w.querySelectorAll("[data-uc]").forEach((b) => (b.onclick = () => { US.useCat = b.dataset.uc; usDraw(); }));
  w.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => { US.patDays = Number(b.dataset.up); usDraw(); }));
  const q = $("jvu-q"); if (q) q.oninput = () => { clearTimeout(usDraw.t); usDraw.t = setTimeout(() => { US.useQ = q.value.trim(); usDraw(); const q2 = $("jvu-q"); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } }, 300); };
}
/* ── 요약 ── */
function usSum() {
  const r = US.r; const L2 = US.learn;
  const S2 = r.sum, D = r.daily, max = Math.max(1, ...D.map((d) => d.fn));
  const mjN = (S2.mj && (S2.mj.n != null ? S2.mj.n : S2.mj)) || 0;
  const card = (t, v, u, sub, cls) => `<div class="jvu-c ${cls || ""}"><small>${t}</small><b>${v}<i>${u}</i></b>${sub ? `<em>${sub}</em>` : ""}</div>`;
  const bar = (a, b) => { const m = Math.max(a, b, 0.0001); return [Math.round(a / m * 100), Math.round(b / m * 100)]; };
  const c = r.cmp; let cmpH = "";
  if (c) { const [d1, d2] = bar(c.myDays, c.avgDays), [f1, f2] = bar(c.myFn, c.avgFn);
    cmpH = `<div class="jvu-box"><h4>자비아 전체 회원 평균과 비교 <small>최근 30일 · 상대적인 양만 표시</small></h4>
      <div class="jvu-cm"><span>접속한 날</span><div><i class="me" style="width:${d1}%"></i><em>나</em></div><div><i style="width:${d2}%"></i><em>전체 평균</em></div></div>
      <div class="jvu-cm"><span>기능 사용</span><div><i class="me" style="width:${f1}%"></i><em>나</em></div><div><i style="width:${f2}%"></i><em>전체 평균</em></div></div>
      <p class="jvu-note">가입 30일이 지난 회원의 평균과 견준 것입니다. 순위나 다른 회원의 숫자는 보여 드리지 않습니다.</p></div>`; }
  const fmax = Math.max(1, ...r.features.map((f) => f.count));
  const days7 = ["일", "월", "화", "수", "목", "금", "토"]; const H = r.heat || []; const hmax = Math.max(1, ...H.flat());
  const step = D.length > 31 ? 7 : D.length > 7 ? 5 : 1;
  return `<p class="jvu-me">${hx(r.me.name)}${r.me.unit ? " · " + hx(r.me.unit) : ""}${r.me.position ? " · " + hx(r.me.position) : ""} <small>${hx(r.period.from)} ~ ${hx(r.period.to)}</small></p>
    ${r.tips.length ? `<div class="jvu-tips">${r.tips.map((t) => `<div class="jvu-tip ${t.tone}"><b>${t.tone === "good" ? "👍" : "💡"} ${hx(t.title)}</b><span>${hx(t.text)}</span></div>`).join("")}</div>` : ""}
    <div class="jvu-cards">${card("접속한 날", S2.accDays, "일", `${r.period.days}일 중`)}${card("기능을 쓴 날", S2.actDays, "일")}${card("기능 사용", S2.fn, "회")}${card("자비아 AI 이용", mjN, "회")}${card("이번 달 학습", L2 ? usHm(L2.month) : "…", "", L2 ? "누적 " + usHm(L2.total) : "", "lrn")}${card("이수 강좌", L2 ? L2.done : "…", "개", L2 ? "수강 중 " + L2.ing + "개" : "", "lrn")}</div>
    ${cmpH}
    <div class="jvu-box"><h4>날짜별 기능 사용</h4><div class="jvu-ch">${D.map((d, i) => `<div class="jvu-col${d.wd ? "" : " we"}" title="${hx(d.date)} · ${d.fn}회"><i style="height:${Math.round(d.fn / max * 100)}%"></i><small>${i % step === 0 ? hx(d.date.slice(5).replace("-", "/")) : ""}</small></div>`).join("")}</div><p class="jvu-note">회색 칸은 주말입니다.</p></div>
    <div class="jvu-box"><h4>많이 쓴 기능 <small>주황 = 고객에게 닿는 기능</small></h4>${r.features.length ? r.features.slice(0, 12).map((f) => `<div class="jvu-f"><span>${hx(f.label)}</span><div><i class="${f.touch ? "t" : ""}" style="width:${Math.max(3, Math.round(f.count / fmax * 100))}%"></i></div><b>${f.count}</b></div>`).join("") : '<p class="jvu-none">이 기간에 쓴 기능이 없습니다.</p>'}</div>
    ${r.popular.length ? `<div class="jvu-box"><h4>다른 회원들이 많이 쓰는데 아직 안 써 본 기능</h4><div class="jvu-pp">${r.popular.map((p) => `<span class="${p.touch ? "t" : ""}">${hx(p.label)}</span>`).join("")}</div></div>` : ""}
    <div class="jvu-box"><h4>요일·시간대 <small>진할수록 많이 씀</small></h4><div class="jvu-hw"><div class="jvu-ht"><span></span>${Array.from({ length: 18 }, (_, h) => `<small>${(h + 6) % 3 === 0 ? h + 6 : ""}</small>`).join("")}</div>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="jvu-ht"><span>${days7[d]}</span>${Array.from({ length: 18 }, (_, h) => { const v = (H[d] || [])[h + 6] || 0; return `<i style="background:rgba(15,36,64,${v ? (0.15 + 0.85 * v / hmax).toFixed(2) : 0.05})" title="${days7[d]} ${h + 6}시 · ${v}회"></i>`; }).join("")}</div>`).join("")}</div></div>
    <div class="jvu-box"><h4>최근 이용 <small>전체 기록은 「이용 기록」 탭</small></h4>${r.recent.length ? `<div class="jvu-rc">${r.recent.slice(0, 10).map((x) => `<div><span>${hx(hdt(x.at).slice(5))}</span>${hx(x.label)}</div>`).join("")}</div>` : '<p class="jvu-none">최근 이용 기록이 없습니다.</p>'}</div>
    <div class="jvu-box"><h4>🔒 이 화면은 본인만 봅니다</h4><p class="jvu-note" style="margin:0;font-size:13px;color:#475569">다른 회원은 내 이용현황을 볼 수 없습니다. 자비아 본사는 회원 지원과 서비스 운영을 위해 이용 기록을 확인할 수 있습니다.</p></div>`;
}
/* ── 학습 ── */
function usLearn() {
  const v = US.learn; if (!v) return '<div class="jvu-box"><p class="jvu-none">학습 기록을 불러오지 못했습니다.</p></div>';
  if (!v.total && !v.list.length) return '<div class="jvu-box"><p class="jvu-none">학습 기록이 없습니다.<br>데일리리포트 음성 듣기나 줌 교육부터 시작해 보세요.</p></div>';
  const keys = Object.keys(v.months).sort().slice(-12); const mx = Math.max(1, ...keys.map((k) => v.months[k]));
  return `<div class="jvu-cards c4">${[["이번 달 학습", usHm(v.month), ""], ["누적 학습", usHm(v.total), ""], ["이수 강좌", v.done + "개", "진도 80% 이상"], ["수강 중", v.ing + "개", "진도 2.5~80%"]].map(([a, b, c]) => `<div class="jvu-c lrn"><small>${a}</small><b>${b}</b>${c ? `<em>${c}</em>` : ""}</div>`).join("")}</div>
   ${keys.length ? `<div class="jvu-box"><h4>월별 학습 시간</h4><div class="jvu-mb">${keys.map((k) => `<div title="${k} · ${usHm(v.months[k])}"><em>${Math.round(v.months[k] / 60)}분</em><i style="height:${Math.max(2, Math.round(v.months[k] / mx * 100))}%"></i><small>${Number(k.slice(5, 7))}월</small></div>`).join("")}</div></div>` : ""}
   <div class="jvu-box"><h4>강좌별 학습 <small>최근 순</small></h4>${v.list.length ? `<div class="jvu-lt">${v.list.map((x) => `<div><span class="t">${hx(x.title)}</span><span class="h">${usHm(x.playedSec)}</span><span class="s">${hx(US_LTYPE[x.type] || x.type || "")} · ${x.media}</span><span class="p"><i><b style="width:${Math.round(x.ratio * 100)}%"></b></i>${Math.round(x.ratio * 100)}%${x.completed || x.ratio >= 0.8 ? " ✅" : ""}</span></div>`).join("")}</div>` : '<p class="jvu-none">강좌별 기록이 없습니다.</p>'}
   <p class="jvu-note">실제 재생한 시간만 셉니다(같은 10분을 10번 들어도 10분) · 진도 80% 이상이면 이수 · 수료증은 「학습 현황」 탭에서 받습니다.</p></div>`;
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
  return `<div class="jvu-box"><div class="jvu-fb"><div class="jvu-sg">${[[1, "오늘"], [7, "7일"], [30, "30일"], [90, "90일"], [365, "1년"]].map(([d, t]) => `<button type="button" data-uu="${d}" class="${US.useDays === d ? "on" : ""}">${t}</button>`).join("")}</div><input type="search" id="jvu-q" placeholder="내용 검색" value="${hx(US.useQ)}"></div>
   <div class="jvu-cc"><button type="button" data-uc="" class="${US.useCat ? "" : "on"}">전체 ${Object.values(cnt).reduce((a, b) => a + b, 0)}</button>${Object.keys(US_CAT).filter((k) => cnt[k]).map((k) => `<button type="button" data-uc="${k}" class="${US.useCat === k ? "on" : ""}">${k === "MyJai" ? "자비아 AI" : k} ${cnt[k]}</button>`).join("")}</div>
   ${rows.length ? Object.keys(g).map((k) => `<div class="jvu-dy">${usDl(k)}${k === today ? " · 오늘" : ""}<small>${g[k].length}건</small></div>` + g[k].map((r) => { const c = US_CAT[r.c] || ["#F1F3F5", "#5c6b78"]; const d = new Date(r.t);
      return `<div class="jvu-ur"><span class="tm">${usPad(d.getHours())}:${usPad(d.getMinutes())}</span><span class="ct" style="background:${c[0]};color:${c[1]}">${hx(r.c === "MyJai" ? "자비아 AI" : r.c)}</span><span class="tx">${hx(r.x && String(r.x).replace(/^MyJai(?= ·|$)/, "자비아 AI"))}${r.s ? ` <b>${hx(r.s)}</b>` : ""}</span>${r.dev ? `<span class="dv">${hx(r.dev)}</span>` : ""}</div>`; }).join("")).join("") : '<p class="jvu-none">이 기간에는 이용 기록이 없습니다.</p>'}
   <p class="jvu-note">30분 안에 메인 화면에 여러 번 들어온 것은 한 줄로 묶었습니다 · 이용 기록은 최근 1년 보관${US.logs.cut ? " · 기록이 많아 최근 것부터 일부만 보입니다" : ""} · 결제·포인트 내역은 본인에게만 보입니다.</p></div>`;
}
/* ── 이용 패턴 (본인용 말투 · 순위 없음) ── */
function usPat() {
  const days = US.patDays; const now = Date.now(); const all = US.logs.rows.filter((r) => r.c !== "결제·포인트");
  const L3 = all.filter((r) => r.t >= now - days * 864e5), P = all.filter((r) => r.t < now - days * 864e5 && r.t >= now - 2 * days * 864e5);
  const seg = `<div class="jvu-sg" style="margin-bottom:10px">${[30, 90].map((x) => `<button type="button" data-up="${x}" class="${days === x ? "on" : ""}">최근 ${x}일</button>`).join("")}</div>`;
  if (!L3.length) return seg + `<div class="jvu-box"><p class="jvu-none">최근 ${days}일 이용 기록이 없어 패턴을 만들 수 없습니다. 「월별 요약」에서 예전 흐름을 확인해 보세요.</p></div>`;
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
  if (unT.length) tips.push(["🎯", "아직 쓰지 않은 기능: " + unT.join(" · "), "고객에게 바로 보낼 수 있는 기능입니다. 고객 한 분에게 먼저 보내 보세요."]);
  const pD = new Set(P.map((r) => usYmd(new Date(r.t)))).size; if (pD >= 4 && dayset.size <= pD / 2) tips.push(["📉", `접속일이 직전 ${days}일보다 줄었습니다 (${pD}일 → ${dayset.size}일)`, "하루 한 번, 데일리리포트부터 열어 보는 습관을 다시 시작해 보세요."]);
  if (!lm) tips.push(["📚", "이번 달 학습 기록이 없습니다", "데일리리포트 음성 듣기나 줌 교육으로 시작해 보세요."]);
  Object.entries(fc).forEach(([k, v]) => { const p = pc[k] || 0; if (p >= 5 && v <= p / 2) tips.push(["🔻", `${k} 이용이 직전 기간보다 줄었습니다 (${p}회 → ${v}회)`, "새로 올라온 자료가 있는지 확인해 보세요."]); });
  const sec = (t) => `<div class="jvu-box"><h4>${t}</h4>`; const bar = (v, mx) => `<span class="jvu-pb"><i style="width:${Math.max(2, Math.round(v / Math.max(1, mx) * 100))}%"></i></span>`;
  const wkPct = Math.round(wk / Math.max(1, tot) * 100);
  const A = US.avg; let cmpH = "";
  if (A && A.my) { const rows2 = [["접속일", A.my.d, A.all.d, A.role && A.role.d], ["기능 이용", A.my.f, A.all.f, A.role && A.role.f]];
    cmpH = sec("⚖️ 전체 회원과 비교 <small>최근 30일 · 상대적인 양만 표시</small>") + rows2.map(([t, me, al, rl]) => { const m = Math.max(me, al, rl || 0, 0.0001);
      return `<div class="jvu-cm"><span>${t}</span><div><i class="me" style="width:${Math.round(me / m * 100)}%"></i><em>나</em></div><div><i style="width:${Math.round(al / m * 100)}%"></i><em>전체 평균</em></div>${rl != null ? `<div><i style="width:${Math.round(rl / m * 100)}%;background:#A5B4CC"></i><em>같은 회원유형</em></div>` : ""}</div>`; }).join("") + `<p class="jvu-note">가입 30일이 지난 회원 기준 · 순위나 다른 사람의 숫자는 보여 드리지 않습니다.</p></div>`; }
  return seg + `<div class="jvu-box jvu-ty"><div><b>🧭 이용 유형</b> ${tags.map((t) => `<span class="tag">${t}</span>`).join("") || '<span class="sub">특징이 아직 뚜렷하지 않습니다</span>'}</div>
     <p>최근 ${days}일 동안 <b>${dayset.size}일</b> 접속했고, 주로 <b>${wkPct >= 70 ? "평일" : "요일 구분 없이"} ${order[0][0] ? SL[order[0][1]] + "시" : ""}</b>${order[1] && order[1][0] ? "와 <b>" + SL[order[1][1]] + "시</b>" : ""}에 이용합니다.</p></div>
   <div class="jvu-g2">
   ${sec("📅 요일·시간대별 이용 <small>건수</small>")}<div class="jvu-hw"><div class="jvu-h2"><div></div>${SL.map((x) => `<div class="h">${Number(x.slice(0, 2))}시</div>`).join("")}${"월화수목금토일".split("").map((d, i) => `<div class="h">${d}</div>` + H[i].map((v) => `<div style="background:${col(v)};color:${v / hmx > 0.55 ? "#fff" : "#34495E"}">${v || ""}</div>`).join("")).join("")}</div></div>
    <p class="jvu-note">평일 ${wkPct}% · 주말 ${100 - wkPct}%${order[0][0] ? " · 가장 많은 시간대 <b>" + SL[order[0][1]] + "시</b>" : ""}</p></div>
   ${sec("🔁 접속 규칙성")}<div class="jvu-kv"><div><span>접속일</span><b>${dayset.size}일 / ${days}일</b></div><div><span>평균 접속 간격</span><b>${dayset.size ? (days / dayset.size).toFixed(1) + "일" : "-"}</b></div><div><span>최장 연속 접속</span><b>${best}일</b></div>
    <div><span>평균 첫 이용 시각</span><b>${avgFirst == null ? "-" : (avgFirst < 720 ? "오전 " : "오후 ") + ((Math.floor(avgFirst / 60) % 12) || 12) + ":" + usPad(avgFirst % 60)}</b></div><div><span>접속한 날 평균 기능 이용</span><b>${dayset.size ? (fn / dayset.size).toFixed(1) + "회" : "-"}</b></div></div></div>
   ${MJ.n ? sec("🤖 자비아 AI 이용") + `<div class="jvu-kv"><div><span>이용 횟수</span><b>${MJ.n}회</b></div><div><span>도구 실행</span><b>${MJ.calls}건</b></div><div><span>추정 이용 시간</span><b>약 ${MJ.min}분</b></div><div><span>마지막 이용</span><b>${hx(usDl(usYmd(new Date(MJ.last))))}</b></div></div>
     <div class="jvu-pp" style="margin-top:8px">${Object.entries(MJ.g).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${hx(k)} ${v}</span>`).join("")}</div><p class="jvu-note">30분 안에 이어진 사용은 1회로 셉니다 · 시간은 추정입니다.</p></div>` : ""}
   ${devTot ? sec("💻 이용 기기") + `<div class="jvu-dv">${Object.entries(dev).map(([k, v], i) => `<i style="width:${Math.round(v / devTot * 100)}%;background:${["#0F2440", "#3B5B8C", "#A5B4CC"][i % 3]}"></i>`).join("")}</div><div class="jvu-kv">${Object.entries(dev).map(([k, v]) => `<div><span>${hx(k)}</span><b>${Math.round(v / devTot * 100)}%</b></div>`).join("")}</div></div>` : ""}
   ${sec("🧩 자주 이어지는 이용 흐름")}${FL.length ? FL.map((f) => `<div class="jvu-fl">${f[0].split(" → ").map((x) => `<span>${hx(x)}</span>`).join("<i>→</i>")}<b>${f[1]}회</b></div>`).join("") : '<p class="jvu-none">이어진 이용이 아직 적습니다</p>'}<p class="jvu-note">같은 날 40분 안에 이어서 쓴 기능입니다.</p></div>
   </div>
   ${sec("🎯 고객 접점 5가지 활용도")}<div class="jvu-tp">${TP.map((t) => `<div class="${t[1] ? "on" : ""}"><b>${t[1] ? "✅" : "⬜"}</b><span>${t[0]}</span><small>${t[2] ? "기록 준비 중" : t[1] ? t[1] + "회" : "안 씀"}</small></div>`).join("")}</div><p class="jvu-note">5개 중 <b>${TP.filter((t) => t[1]).length}개</b> 활용 · 고객에게 닿는 기능을 많이 쓸수록 상담 기회가 늘어납니다.</p></div>
   ${sec(`📊 기능별 이용 <small>많이 쓴 순 · 직전 ${days}일과 비교</small>`)}${F.length ? `<div class="jvu-ft"><div class="fh"><span>기능</span><span></span><span>횟수</span><span>직전</span></div>${F.slice(0, 15).map(([k, v]) => { const p = pc[k] || 0; const ch = p ? Math.round((v - p) / p * 100) : null;
      return `<div><span>${hx(k)}</span>${bar(v, fmx)}<b>${usFmt(v)}</b><span class="${ch == null ? "" : ch >= 0 ? "up" : "dn"}">${p ? usFmt(p) + " (" + (ch >= 0 ? "+" : "") + ch + "%)" : "새로 씀"}</span></div>`; }).join("")}</div>` : '<p class="jvu-none">기능 이용이 없습니다</p>'}
    ${unusedAll.length ? `<p class="jvu-note">이 기간에 안 쓴 주요 기능: ${unusedAll.join(" · ")}</p>` : ""}</div>
   ${cmpH}
   ${sec("💡 나에게 도움이 될 점 <small>자동 제안</small>")}${tips.length ? tips.slice(0, 6).map((t) => `<div class="jvu-tp2"><b>${t[0]}</b><div><strong>${hx(t[1])}</strong><p>${hx(t[2])}</p></div></div>`).join("") : '<p class="jvu-none">지금처럼 꾸준히 이용해 주세요 👍</p>'}</div>`;
}
/* ── 월별 요약 ── */
function usMon() {
  const R = {}; const add = (k, f) => { const o = R[k] || (R[k] = { days: new Set(), fn: 0, view: 0, lm: 0 }); f(o); };
  US.logs.rows.forEach((r) => { if (r.c === "결제·포인트") return; const x = new Date(r.t); const k = x.getFullYear() + "-" + usPad(x.getMonth() + 1); add(k, (o) => { o.days.add(usYmd(x)); if (r.c === "콘텐츠") o.view++; else if (r.c !== "접속") o.fn++; }); });
  if (US.learn) Object.entries(US.learn.months).forEach(([k, v]) => add(k, (o) => (o.lm += v)));
  const keys = Object.keys(R).sort().reverse().slice(0, 24);
  return `<div class="jvu-box"><div class="jvu-tw"><table class="jvu-mt"><thead><tr><th>월</th><th>접속일</th><th>기능 이용<br><small>콘텐츠 포함</small></th><th>그중<br>콘텐츠</th><th>학습</th></tr></thead><tbody>
   ${keys.map((k) => { const o = R[k]; return `<tr><td>${k.slice(2, 4)}년 ${Number(k.slice(5, 7))}월</td><td>${o.days.size}일</td><td>${usFmt(o.fn + o.view)}회</td><td>${usFmt(o.view)}회</td><td>${usHm(o.lm)}</td></tr>`; }).join("") || '<tr><td colspan="5" class="jvu-none">기록이 없습니다</td></tr>'}</tbody></table></div>
   <p class="jvu-note">이용 기록은 최근 1년, 학습 시간은 전체 기간 기준입니다.</p></div>`;
}
const CSS = `.jvu{position:fixed;inset:0;z-index:2147483200;background:#F4F6FA;overflow-y:auto;-webkit-overflow-scrolling:touch}.jvu-in{max-width:880px;margin:0 auto;padding:0 14px 40px;box-sizing:border-box}
.jvu-hd{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;background:#F4F6FA;padding:14px 0 10px}.jvu-hd>b{font-size:18px;color:#0F2440;white-space:nowrap}
.jvu-pd{display:flex;gap:4px;margin-left:auto}.jvu-pd button{border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:5px 11px;font-size:12.5px;cursor:pointer;font-family:inherit;color:#334155}.jvu-pd button.on{background:#0F2440;color:#fff;border-color:#0F2440}
.jvu-me{margin:2px 0 12px;font-size:14px;color:#334155;word-break:keep-all}.jvu-me small{color:#8592A3;margin-left:4px}
.jvu-tips{display:grid;gap:8px;margin-bottom:12px}.jvu-tip{background:#fff;border:1px solid #E2E8F0;border-left:4px solid #3B82F6;border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.55;color:#475569;word-break:keep-all}.jvu-tip.good{border-left-color:#10B981}.jvu-tip b{display:block;color:#0F2440;font-size:14px;margin-bottom:2px}
.jvu-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:12px}.jvu-c{background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:12px}.jvu-c small{display:block;font-size:12px;color:#64748B}.jvu-c b{font-size:24px;color:#0F2440}.jvu-c b i{font-style:normal;font-size:13px;margin-left:2px;color:#64748B;font-weight:600}.jvu-c em{display:block;font-style:normal;font-size:11.5px;color:#94A3B8}
.jvu-box{background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:14px;margin-bottom:12px;min-width:0}.jvu-box h4{margin:0 0 10px;font-size:15px;color:#0F2440}.jvu-box h4 small{font-weight:400;font-size:12px;color:#94A3B8;margin-left:4px}.jvu-note{margin:8px 0 0;font-size:12px;color:#94A3B8;word-break:keep-all}
.jvu-cm{display:grid;grid-template-columns:72px 1fr;gap:4px 10px;align-items:center;margin-bottom:8px;font-size:13px;color:#475569}.jvu-cm>div{grid-column:2;display:flex;align-items:center;gap:8px;height:16px}.jvu-cm>span{grid-row:span 2}.jvu-cm i{display:block;height:12px;border-radius:6px;background:#CBD5E1;min-width:4px}.jvu-cm i.me{background:#0F2440}.jvu-cm em{font-style:normal;font-size:11.5px;color:#64748B;white-space:nowrap}
.jvu-ch{display:flex;align-items:flex-end;gap:2px;height:140px;padding-bottom:18px;overflow:hidden}.jvu-col{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;position:relative}.jvu-col i{display:block;background:#0F2440;border-radius:3px 3px 0 0;min-height:1px}.jvu-col.we{background:#F1F5F9}.jvu-col small{position:absolute;bottom:-17px;left:0;font-size:10px;color:#94A3B8;white-space:nowrap}
.jvu-f{display:grid;grid-template-columns:minmax(0,9em) 1fr 3em;gap:8px;align-items:center;font-size:13px;color:#334155;margin-bottom:6px}.jvu-f span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jvu-f i{display:block;height:10px;border-radius:5px;background:#3B5B8C}.jvu-f i.t{background:#F97316}.jvu-f b{text-align:right;color:#0F2440}
.jvu-pp{display:flex;flex-wrap:wrap;gap:6px}.jvu-pp span{border:1px solid #CBD5E1;border-radius:999px;padding:4px 10px;font-size:12.5px;color:#334155;background:#F8FAFC}.jvu-pp span.t{border-color:#FDBA74;color:#9A3412;background:#FFF7ED}
.jvu-hw{overflow-x:auto}.jvu-ht{display:grid;grid-template-columns:20px repeat(18,minmax(10px,1fr));gap:2px;margin-bottom:2px;font-size:11px;color:#64748B}.jvu-ht i{display:block;height:16px;border-radius:3px}.jvu-ht small{font-size:10px;color:#94A3B8}
.jvu-rc div{display:flex;gap:10px;font-size:13px;color:#334155;padding:6px 0;border-bottom:1px solid #F1F5F9;word-break:keep-all}.jvu-rc span{color:#94A3B8;flex:none;font-size:12px;width:76px}
.jvu-tb{position:sticky;top:52px;z-index:2;display:flex;gap:2px;background:#F4F6FA;border-bottom:1px solid #E2E8F0;margin:0 0 12px;overflow-x:auto;scrollbar-width:none}.jvu-tb::-webkit-scrollbar{display:none}.jvu-tb button{flex:none;border:0;background:none;padding:9px 12px;font-size:14px;color:#64748B;cursor:pointer;font-family:inherit;border-bottom:2.5px solid transparent;white-space:nowrap}.jvu-tb button.on{color:#0F2440;font-weight:700;border-bottom-color:#0F2440}
.jvu-c.lrn{background:#FFFBEB;border-color:#FDE68A}.jvu-cards.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
.jvu-mb{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:16px}.jvu-mb>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font-size:10.5px;color:#64748B}.jvu-mb i{display:block;width:100%;max-width:34px;background:#D97706;border-radius:4px 4px 0 0}.jvu-mb em{font-style:normal;font-size:10px;color:#94A3B8}
.jvu-lt>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:8px 0;border-bottom:1px solid #F1F5F9;font-size:13px}.jvu-lt .t{color:#0F2440;font-weight:600;word-break:keep-all}.jvu-lt .s{color:#94A3B8;font-size:12px}.jvu-lt .h{color:#334155;text-align:right}.jvu-lt .p{display:flex;align-items:center;justify-content:flex-end;gap:6px;font-size:12px;color:#475569;white-space:nowrap}.jvu-lt .p i{display:inline-block;width:70px;height:7px;background:#F1F5F9;border-radius:4px;overflow:hidden}.jvu-lt .p b{display:block;height:100%;background:#10B981}
.jvu-fb{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}.jvu-fb input{flex:1;min-width:140px;border:1px solid #CBD5E1;border-radius:8px;padding:7px 10px;font-size:13.5px;font-family:inherit;box-sizing:border-box}
.jvu-sg{display:inline-flex;border:1px solid #CBD5E1;border-radius:8px;overflow:hidden;flex:none}.jvu-sg button{border:0;background:#fff;padding:6px 11px;font-size:12.5px;cursor:pointer;font-family:inherit;color:#334155}.jvu-sg button+button{border-left:1px solid #E2E8F0}.jvu-sg button.on{background:#0F2440;color:#fff}
.jvu-cc{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.jvu-cc button{border:1px solid #E2E8F0;background:#fff;border-radius:999px;padding:4px 10px;font-size:12.5px;cursor:pointer;font-family:inherit;color:#475569}.jvu-cc button.on{background:#0F2440;color:#fff;border-color:#0F2440}
.jvu-dy{margin:12px 0 4px;font-size:13px;font-weight:700;color:#0F2440}.jvu-dy small{font-weight:400;color:#94A3B8;margin-left:6px}
.jvu-ur{display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-bottom:1px solid #F1F5F9;font-size:13px;color:#334155}.jvu-ur .tm{flex:none;width:40px;color:#94A3B8;font-size:12px;padding-top:1px}.jvu-ur .ct{flex:none;border-radius:5px;padding:1px 6px;font-size:11.5px;font-weight:600}.jvu-ur .tx{flex:1;min-width:0;word-break:break-all}.jvu-ur .dv{flex:none;font-size:11px;color:#94A3B8}
.jvu-ty p{margin:8px 0 0;font-size:13.5px;color:#334155;word-break:keep-all}.jvu-ty .tag{display:inline-block;background:#EEF2FF;color:#3730A3;border-radius:999px;padding:3px 9px;font-size:12px;margin:3px 4px 0 0}.jvu-ty .sub{color:#94A3B8;font-size:13px}
.jvu-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}
.jvu-h2{display:grid;grid-template-columns:24px repeat(9,minmax(26px,1fr));gap:2px;font-size:11px;min-width:280px}.jvu-h2>div{height:24px;display:flex;align-items:center;justify-content:center;border-radius:3px}.jvu-h2 .h{color:#64748B;font-size:10.5px}
.jvu-kv{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.jvu-kv>div{background:#F8FAFC;border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:2px}.jvu-kv span{font-size:12px;color:#64748B}.jvu-kv b{font-size:15px;color:#0F2440}
.jvu-dv{display:flex;height:12px;border-radius:6px;overflow:hidden;margin-bottom:8px}.jvu-dv i{display:block;height:100%}
.jvu-fl{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px 0;border-bottom:1px solid #F1F5F9;font-size:13px}.jvu-fl span{background:#EEF2FF;color:#1E3A8A;border-radius:6px;padding:2px 8px}.jvu-fl i{font-style:normal;color:#94A3B8}.jvu-fl b{margin-left:auto;color:#0F2440}
.jvu-tp{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.jvu-tp>div{border:1px solid #E2E8F0;border-radius:10px;padding:8px;text-align:center;font-size:12.5px;color:#64748B;display:flex;flex-direction:column;gap:2px;word-break:keep-all}.jvu-tp>div.on{background:#ECFDF5;border-color:#A7F3D0;color:#065F46}.jvu-tp small{font-size:11.5px}
.jvu-ft>div{display:grid;grid-template-columns:minmax(0,9em) 1fr 3.2em minmax(4.5em,auto);gap:8px;align-items:center;font-size:13px;color:#334155;padding:4px 0}.jvu-ft .fh{font-size:11.5px;color:#94A3B8}.jvu-ft>div>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jvu-ft b{text-align:right;color:#0F2440}.jvu-ft .up{color:#059669;font-size:12px}.jvu-ft .dn{color:#DC2626;font-size:12px}
.jvu-pb{display:block;height:9px;background:#F1F5F9;border-radius:5px;overflow:hidden}.jvu-pb i{display:block;height:100%;background:#3B5B8C}
.jvu-tp2{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #F1F5F9}.jvu-tp2>b{font-size:18px}.jvu-tp2 strong{font-size:13.5px;color:#0F2440;word-break:keep-all}.jvu-tp2 p{margin:2px 0 0;font-size:12.5px;color:#64748B;word-break:keep-all}
.jvu-tw{overflow-x:auto}.jvu-mt{width:100%;border-collapse:collapse;font-size:13px}.jvu-mt th{background:#F8FAFC;color:#475569;font-weight:600;padding:8px;border-bottom:1px solid #E2E8F0;text-align:right}.jvu-mt th:first-child,.jvu-mt td:first-child{text-align:left}.jvu-mt td{padding:8px;border-bottom:1px solid #F1F5F9;text-align:right;color:#334155}.jvu-mt th small{font-weight:400;color:#94A3B8}
@media(max-width:640px){.jvu-mt{font-size:12px}.jvu-mt th,.jvu-mt td{padding:7px 4px}.jvu-g2{grid-template-columns:1fr}.jvu-tp{grid-template-columns:repeat(2,minmax(0,1fr))}.jvu-cards.c4{grid-template-columns:repeat(2,minmax(0,1fr))}.jvu-ft>div{grid-template-columns:minmax(0,7em) 1fr 2.6em minmax(4em,auto);gap:6px}}
.jvu-pv2{display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;color:#475569}.jvu-pv2 ul{margin:4px 0 0;padding-left:18px;line-height:1.6}.jvu-pv2 b{color:#0F2440}
@media(max-width:900px){.jvu-cards{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:640px){.jvu-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.jvu-pv2 {grid-template-columns:1fr}.jvu-hd>b{font-size:16px}.jvu-c b{font-size:21px}}
.jvu-none{color:#8592A3;font-size:13.5px;text-align:center;margin:24px 0}
.jvu{position:static;inset:auto;z-index:auto;overflow:visible;background:none}.jvu-in{max-width:none;padding:0}.jvu-hd,.jvu-tb{position:static;background:none}.jvu-hd{padding-top:4px}
.jvu-tb button,.jvu-pd button,.jvu-sg button{min-height:40px}
@media(max-width:640px){.jvu-tb{gap:0}.jvu-tb button{flex:1 1 auto;padding:9px 4px;font-size:13.5px}}`;
window.jvUsage = {
  open(box, callFn) {
    if (!box) return;
    if (!$("jvu-css")) { const st = document.createElement("style"); st.id = "jvu-css"; st.textContent = CSS; document.head.appendChild(st); }
    _call = callFn; usReset(); US.run++; box.innerHTML = '<div id="jvu" class="jvu"></div>'; usOpen(30);
  },
  close(box) { usReset(); US.run++; if (box) box.innerHTML = ""; }
};
})();
