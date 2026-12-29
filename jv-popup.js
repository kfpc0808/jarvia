/* jv-popup.js ★ [2026-12-29] 폰 팝업 공통 — 높이는 보이는 화면의 70% 이하, 내용은 팝업 안에서 스크롤,
     맨 아래에 「닫기」(+「오늘 하루 보지 않기」) 줄을 늘 고정해 손이 닿기 쉽게 한다.
     · 폰(가로 768px 이하)에서만 동작 · PC 화면은 그대로
     · 팝업 HTML·기존 닫기 동작은 바꾸지 않는다 — 하단 「닫기」는 그 팝업의 원래 닫기(×·배경 등)를 그대로 누른다
     · 화면 전체를 덮는 페이지형 창(이용안내·사진 편집 등)은 자동으로 빠진다
     · 작업창(JVP_WORK)은 입력 공간을 위해 80% 까지 · 보고서·콘텐츠 보기(JVP_KEEP)는 크기 그대로, 하단 닫기 줄만 
   · 여러 화면이 함께 쓰는 공통 파일 — 화면에는 <script src="jv-popup.js" defer></script> 한 줄만 넣는다
   · 메인 화면(index.html)에는 같은 내용이 화면 안에 들어 있으므로 이 파일을 넣지 않는다(두 번 실행 방지 장치 있음) */
(function(){
  if (window.__jvp70) return; window.__jvp70 = 1;
  if (document.getElementById("jvp70-css")) return;
  var st = document.createElement("style"); st.id = "jvp70-css";
  st.textContent = "@media (max-width:768px){\n  .jvp70{max-height:70vh!important;max-height:70dvh!important;overflow-y:auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}\n  .jvp70w{max-height:80vh!important;max-height:80dvh!important;overflow-y:auto!important;overscroll-behavior:contain}\n  .jvp70-ov>.jvp70,.jvp70-ov>.jvp70w{margin-top:auto!important;margin-bottom:auto!important;border-radius:16px!important}\n  .jvp70-bar{position:sticky;bottom:0;z-index:5;display:flex;align-items:center;gap:10px;background:#fff;border-top:1px solid #E3E7EF;\n    box-shadow:0 -6px 14px rgba(15,23,42,.08);padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));box-sizing:border-box;\n    font-family:var(--font,\"Noto Sans KR\",sans-serif)}\n  .jvp70-bar .jvp70-close{flex:1 1 auto;min-height:48px;border:0;border-radius:12px;background:#1F2A44;color:#fff;font-size:16px;font-weight:800;\n    letter-spacing:.02em;cursor:pointer;font-family:inherit;-webkit-tap-highlight-color:transparent}\n  .jvp70-bar .jvp70-close:active{background:#0F1729}\n  .jvp70-bar .jvp70-today{flex:0 0 auto;display:flex;align-items:center;gap:7px;min-height:48px;padding:0 4px;font-size:14px;font-weight:600;\n    color:#3B4560;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}\n  .jvp70-bar .jvp70-today input{width:20px;height:20px;margin:0;cursor:pointer;accent-color:#1F2A44}\n  .jvp70-bar .jvp70-todaybtn{flex:0 0 auto;min-height:48px;padding:0 12px;border:1px solid #CDD3DF;border-radius:12px;background:#fff;color:#3B4560;\n    font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap}\n  .jvp70-hide{display:none!important}\n}\n";
  (document.head || document.documentElement).appendChild(st);
})();
(function(){
  "use strict";
  if (window.__jvp70run) return; window.__jvp70run = 1;
  var MQ = window.matchMedia ? window.matchMedia("(max-width:768px)") : null;
  function mobile(){ return MQ ? MQ.matches : window.innerWidth <= 768; }
  /* 손대지 않는 창(페이지형·전체 화면·사진 보기 등) */
  var JVP_SKIP = { "lq-acct-modal":1, "photoEditModal":1, "actGate":1, "lq-qr-modal":1, "lq-benefit-modal":1, "ncIv":1, "mob-menu":1, "mob-menu-backdrop":1 };
  /* 작업창 — 입력·작성 공간이 필요해 높이는 80% 까지 */
  var JVP_WORK = { "mdl-rpt":1, "mdl-detail":1, "mdl-viewer":1, "mdl-proposal":1, "mdl-signup-card":1, "mdl-needs":1, "mdl-review-write":1,
    "mdl-group-notice":1, "mdl-curation-msg":1, "mdl-curation-ext":1, "mdl-fcc-csv":1, "mdl-jv-bizqa":1, "fg-ov":1 };
  /* 보고서·콘텐츠 보기 창 — 원래 화면 크기 그대로(하단 닫기 줄만) */
  var JVP_KEEP = { "mdl-rpt":1, "mdl-detail":1, "mdl-viewer":1, "fg-ov":1 };
  var TODAY_RE = /오늘[\s\S]{0,6}(보지|안\s*보기|그만)|하루\s*(동안\s*)?(보지|안\s*보기)/;
  var DONE_RE = /^\s*(닫기|확인|취소|다음에[\s\S]{0,6}|나중에[\s\S]{0,6}|괜찮아요|알겠습니다)\s*$/;

  function vis(el){
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    var cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    return el.offsetWidth > 0 || el.offsetHeight > 0;
  }
  function isOverlay(el){
    if (!el || el.nodeType !== 1 || JVP_SKIP[el.id]) return false;
    if (el._jvpNF && Date.now() - el._jvpNF < 10000) return false;   // 최근에 「팝업 아님」으로 확인된 요소(평상시 화면 움직임은 초당 100회 이상)
    if (el.closest && el.closest(".jvp70-bar")) return false;
    var cs = getComputedStyle(el);
    if (cs.position !== "fixed"){ el._jvpNF = Date.now(); return false; }
    if (cs.pointerEvents === "none") return false;   // 닫힌 채로 화면에 깔려 있는 칸(아래에서 올라오는 시트 등)
    /* 페이지형 창(배경이 불투명 — 도움말 패널·이용안내·사진 편집 등)과 스스로 스크롤하는 보기 창(카드뉴스 보기 등)은 팝업이 아니다 */
    if (cs.overflowY === "auto" || cs.overflowY === "scroll") return false;
    var bm = (cs.backgroundColor || "").match(/rgba?\(([^)]+)\)/);
    if (bm){ var bp = bm[1].split(","); if (bp.length < 4 || parseFloat(bp[3]) >= 0.97) return false; }
    if (cs.backgroundImage && cs.backgroundImage !== "none") return false;
    var r = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    if (Math.abs(r.left) > vw * 0.05 || Math.abs(r.top) > vh * 0.05) return false;   // 화면 밖에 숨겨 둔 패널
    return r.width >= vw * 0.95 && r.height >= vh * 0.9 && vis(el);
  }
  function opaque(cs){
    var bg = cs.backgroundColor || "";
    if (cs.backgroundImage && cs.backgroundImage !== "none") return true;
    var m = bg.match(/rgba?\(([^)]+)\)/); if (!m) return false;
    var p = m[1].split(","); return p.length < 4 || parseFloat(p[3]) > 0.5;
  }
  /* 겉 배경(오버레이) 안에서 실제 카드(흰 상자)를 찾는다 — 화면 전체를 덮는 것은 카드가 아니다 */
  function findCard(ov){
    var vw = window.innerWidth, vh = window.innerHeight, level = [ov], depth = 0;
    while (level.length && depth < 5){
      var next = [], best = null, bestA = 0;
      for (var i = 0; i < level.length; i++){
        var ch = level[i].children;
        for (var j = 0; j < ch.length; j++){
          var c = ch[j];
          if (c.classList.contains("mdl-bg") || c.classList.contains("jvp70-bar") || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(c.tagName)) continue;
          if (!vis(c)) continue;
          var r = c.getBoundingClientRect(), cs = getComputedStyle(c);
          var full = r.width >= vw * 0.98 && r.height >= vh * 0.98;
          var onScr = r.top < vh * 0.95 && r.bottom > vh * 0.05;   // 화면 밖에 숨겨 둔 카드는 아직 열린 것이 아니다
          if (!full && onScr && r.width >= 160 && r.height >= 80 && opaque(cs) && cs.position !== "fixed"){
            var a = r.width * r.height; if (a > bestA){ bestA = a; best = c; }
          } else next.push(c);
        }
      }
      if (best) return best;
      level = next; depth++;
    }
    return null;
  }
  function inBar(el){ return !!(el.closest && el.closest(".jvp70-bar")); }
  /* 그 팝업의 원래 닫기 동작 — 찾지 못하면 하단 닫기를 붙이지 않는다(강제 확인 창 보호) */
  function findCloser(ov, card){
    /* ① 원래 있던 글자 「닫기」 버튼(× 와 하는 일이 다를 수 있어 이것을 먼저) */
    var tx = card.querySelectorAll("button,a,span");
    for (var t0 = 0; t0 < tx.length; t0++){
      var te = tx[t0];
      if (!inBar(te) && te.children.length === 0 && /^\s*닫기\s*$/.test(te.textContent || "") && vis(te) && (te.tagName !== "SPAN" || te.onclick || te.getAttribute("onclick")))
        return { el: te, run: function(el){ return function(){ el.click(); }; }(te) };
    }
    var q = card.querySelectorAll('.mdl-x,.semp-x,[aria-label="닫기"],[aria-label="close"],[aria-label="Close"],[title="닫기"]');
    for (var i = 0; i < q.length; i++) if (!inBar(q[i]) && vis(q[i])) return { el: q[i], run: function(el){ return function(){ el.click(); }; }(q[i]) };
    var all = card.querySelectorAll("button,span,a,div,i");
    for (var k = 0; k < all.length; k++){
      var e = all[k];
      if (inBar(e) || e.children.length > 1 || !vis(e) || e.offsetWidth > 260) continue;
      var t = (e.textContent || "").trim();
      if (/^\s*(×|✕|✖|╳)\s*$/.test(t) && (e.onclick || e.getAttribute("onclick") || e.tagName === "BUTTON" || e.tagName === "A"))
        return { el: e, run: function(el){ return function(){ el.click(); }; }(e) };
    }
    /* ③ 닫는 함수를 부르는 버튼(예: 「확인」 → closeFreeNotice()) — 다른 일을 하는 버튼은 쓰지 않는다 */
    var cb = card.querySelectorAll("button[onclick],a[onclick]");
    for (var m = 0; m < cb.length; m++){
      var ce = cb[m], oc = ce.getAttribute("onclick") || "";
      if (!inBar(ce) && vis(ce) && /^\s*(close[A-Za-z0-9_]*|[A-Za-z0-9_]*Close[A-Za-z0-9_]*|closeM)\s*\([^)]*\)\s*;?\s*$/.test(oc))
        return { el: ce, run: function(el){ return function(){ el.click(); }; }(ce) };
    }
    /* 배경(.mdl-bg)은 쓰지 않는다 — 이 화면은 「× · 닫기 버튼으로만 닫는다」는 원칙이고,
       ×·닫기를 숨긴 강제 단계 팝업(카드 등록 필수 등)을 하단 닫기로 우회하면 안 된다 */
    if (ov.getAttribute("onclick") || ov.onclick) return { el: ov, run: function(){ ov.click(); } };
    return null;
  }
  function closerOk(c, ov){
    if (!c || !c.el || !c.el.isConnected) return false;
    if (c.el === ov) return true;
    if (c.el.classList.contains("jvp70-hide")){
      if (c.el.style.display === "none" || !/^\s*닫기\s*$/.test(c.el.textContent || "")) return false;
      return vis(c.el.parentElement);
    }
    return vis(c.el);
  }
  function findToday(card){
    var boxes = card.querySelectorAll('input[type="checkbox"]');
    for (var i = 0; i < boxes.length; i++){
      var b = boxes[i]; if (inBar(b)) continue;
      var lab = b.closest("label") || b.parentElement;
      if (lab && TODAY_RE.test(lab.textContent || "")){
        var safe = lab.tagName === "LABEL" || lab.querySelectorAll("button,a,input,select,textarea").length === 1;
        return { box: b, wrap: safe ? lab : null, text: (lab.textContent || "").trim().replace(/\s+/g, " ") };
      }
    }
    var btns = card.querySelectorAll("button,a");
    for (var j = 0; j < btns.length; j++){
      var bt = btns[j]; if (inBar(bt)) continue;
      var tx = (bt.textContent || "").trim();
      if (tx.length <= 20 && TODAY_RE.test(tx)) return { btn: bt, text: tx };
    }
    return null;
  }
  /* 팝업이 닫혔으면 붙였던 높이·가운데 맞춤을 걷어 낸다(닫힌 시트가 화면에 비쳐 보이지 않게) */
  function cleanup(ov){
    ov._jvpOn = 0; ov.classList.remove("jvp70-ov");
    var cs = ov.querySelectorAll(".jvp70,.jvp70w");
    for (var i = 0; i < cs.length; i++) cs[i].classList.remove("jvp70", "jvp70w");
  }
  function apply(ov){
    if (!mobile()) return false;
    if (!isOverlay(ov)){
      /* 닫히는 움직임(서서히 사라짐)이 끝난 뒤에 걷어 낸다 — 사라지는 도중에 모양이 튀지 않게 */
      if (ov._jvpOn && !ov._jvpCl){ ov._jvpCl = setTimeout(function(){ ov._jvpCl = 0; if (!isOverlay(ov)) cleanup(ov); }, 320); }
      return false;
    }
    var card = findCard(ov); if (!card) return false;
    ov._jvpOn = 1;
    var work = !!(JVP_WORK[ov.id] || JVP_WORK[card.id]);
    if (!work){
      card.classList.add("jvp70");
      if (getComputedStyle(ov).display.indexOf("flex") >= 0) ov.classList.add("jvp70-ov");
    } else if (!(JVP_KEEP[ov.id] || JVP_KEEP[card.id])){
      card.classList.add("jvp70w");
      if (getComputedStyle(ov).display.indexOf("flex") >= 0) ov.classList.add("jvp70-ov");
    } else if (getComputedStyle(card).overflowY === "visible"){
      card.style.overflowY = "auto";
    }
    var bar = card.querySelector(":scope > .jvp70-bar");
    var td = findToday(card);
    if (bar){
      /* 우리가 숨긴 「닫기」가 다른 글자(예: 돌아가기)로 바뀌었으면 다시 보이게 한다 */
      var hs = card.querySelectorAll('[data-jvp-h="1"]');
      for (var h = 0; h < hs.length; h++) if (!/^\s*닫기\s*$/.test(hs[h].textContent || "")){ hs[h].classList.remove("jvp70-hide"); hs[h].removeAttribute("data-jvp-h"); }
      var stale = (bar._jvpCloser && !closerOk(bar._jvpCloser, ov)) || (bar._jvpBox && !bar._jvpBox.isConnected) || (td && td.box && td.box !== bar._jvpBox);
      if (!stale){   // 다시 열릴 때 — 상태만 맞춘다
        var px = bar.querySelector(".jvp70-today input");
        if (px && bar._jvpBox) px.checked = !!bar._jvpBox.checked;
        if (card.lastElementChild !== bar) card.appendChild(bar);   // 내용이 새로 그려져도 늘 맨 아래
        return true;
      }
      bar.remove(); bar = null;   // 내용이 새로 그려져 원래 닫기·체크칸이 바뀜 → 다시 만든다
    }
    /* 가로로 늘어놓는 카드(가로 flex·여러 칸 grid)는 줄을 붙이면 모양이 깨지므로 높이만 맞춘다 */
    var lcs = getComputedStyle(card);
    if ((lcs.display.indexOf("flex") >= 0 && lcs.flexDirection.indexOf("column") < 0) || (lcs.display.indexOf("grid") >= 0 && (lcs.gridTemplateColumns || "").trim().split(/\s+/).length > 1)) return true;
    /* 팝업 스스로 바닥 버튼 줄을 갖춘 경우(카드가 넘치지 않고, 아래쪽에 닫기·확인·다음에 같은 버튼이 이미 보임)는
       높이만 맞추고 줄을 덧붙이지 않는다 — 같은 버튼이 두 번 보이지 않게 */
    if (card.scrollHeight <= card.clientHeight + 4){
      var cr = card.getBoundingClientRect(), bs = card.querySelectorAll("button,a,[onclick]");
      for (var q = 0; q < bs.length; q++){
        var be = bs[q]; if (inBar(be) || !vis(be)) continue;
        var br = be.getBoundingClientRect();
        if (br.bottom <= cr.bottom + 1 && br.bottom >= cr.bottom - 130 && br.height >= 28 && DONE_RE.test(be.textContent || "")) return true;
      }
    }
    var closer = findCloser(ov, card);
    if (!closer && !td) return false;
    bar = document.createElement("div"); bar.className = "jvp70-bar";
    if (td && td.box){
      var lb = document.createElement("label"); lb.className = "jvp70-today";
      var cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!td.box.checked;
      cb.addEventListener("change", function(){
        if (td.box.checked !== cb.checked){ td.box.click(); if (td.box.checked !== cb.checked) td.box.checked = cb.checked; }
      });
      lb.appendChild(cb); lb.appendChild(document.createTextNode(/안\s*보기/.test(td.text) ? "오늘 하루 안 보기" : "오늘 하루 보지 않기"));
      bar.appendChild(lb); bar._jvpBox = td.box;
      if (td.wrap && td.wrap !== card) td.wrap.classList.add("jvp70-hide");
    } else if (td && td.btn){
      var tb = document.createElement("button"); tb.type = "button"; tb.className = "jvp70-todaybtn"; tb.textContent = td.text;
      tb.addEventListener("click", function(){ td.btn.click(); });
      bar.appendChild(tb);
    }
    if (closer){
      bar._jvpCloser = closer;
      /* 원래 있던 글자 「닫기」 버튼은 숨긴다(× 아이콘은 그대로) — 아래 큰 닫기가 그 버튼을 그대로 누른다 */
      var olds = card.querySelectorAll("button,a,span");
      for (var z = 0; z < olds.length; z++){ var oe = olds[z]; if (!inBar(oe) && oe.children.length === 0 && /^\s*닫기\s*$/.test(oe.textContent || "") && vis(oe)){ oe.classList.add("jvp70-hide"); oe.setAttribute("data-jvp-h", "1"); } }
      var b = document.createElement("button"); b.type = "button"; b.className = "jvp70-close"; b.textContent = "닫기";
      /* 누르는 순간에도 원래 닫기가 살아 있는지 확인(그사이 강제 단계로 바뀐 경우 막음) */
      b.addEventListener("click", function(e){ e.stopPropagation(); if (closerOk(closer, ov)) closer.run(); else { b.style.display = "none"; queue(ov); } });
      bar.appendChild(b);
    }
    /* 카드의 안쪽 여백만큼 끌어내 카드 폭·바닥에 딱 붙인다 */
    var cs = getComputedStyle(card);
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pb = parseFloat(cs.paddingBottom) || 0;
    bar.style.margin = "14px " + (-pr) + "px " + (-pb) + "px " + (-pl) + "px";
    bar.style.bottom = (-pb) + "px";
    card.appendChild(bar);
    return true;
  }

  var pend = new Set(), raf = 0;
  function flush(){
    raf = 0;
    var list = Array.from(pend); pend.clear();
    list.forEach(function(el){
      var ok = false; try { ok = apply(el); } catch (e) {}
      /* 서서히 나타나는 팝업(투명 → 보임)·내용이 늦게 채워지는 팝업은 잠시 뒤 두 번 더 확인 */
      if (ok) el._jvpTry = 0;
      else if ((el._jvpTry || 0) < 2 && el.isConnected && getComputedStyle(el).position === "fixed"){ el._jvpTry = (el._jvpTry || 0) + 1; setTimeout(function(){ queue(el); }, 350); }
    });
  }
  function queue(el){ if (el && el.nodeType === 1){ pend.add(el); if (!raf) raf = requestAnimationFrame(function(){ setTimeout(flush, 30); }); } }
  function scanAll(){
    if (!mobile()) return;
    var c = document.querySelectorAll('body > *, .modal, [role="dialog"], [aria-modal="true"]');
    for (var i = 0; i < c.length; i++) if (vis(c[i])) queue(c[i]);
  }
  function start(){
    new MutationObserver(function(ms){
      if (!mobile()) return;
      for (var i = 0; i < ms.length; i++){
        var m = ms[i];
        if (m.type === "attributes"){
          var t = m.target;
          if (t.nodeType === 1) t._jvpTry = 0;   // 새로 열리는 신호 — 다시 확인 횟수를 처음부터
          if (t.nodeType === 1 && t._jvpOn){ queue(t); continue; }
          if (t.nodeType === 1 && !(t._jvpNF && Date.now() - t._jvpNF < 10000) && (t.id || t.classList.contains("modal") || t.parentElement === document.body) && !inBar(t)) queue(t);
        } else {
          for (var j = 0; j < m.addedNodes.length; j++){
            var n = m.addedNodes[j]; if (n.nodeType !== 1 || n.classList.contains("jvp70-bar")) continue;
            /* 새 팝업은 body 바로 아래에 붙는다 — 화면 안쪽에 새로 그려지는 일반 내용은 하나하나 보지 않는다(속도) */
            if (n.parentElement === document.body || n.matches('.modal,[role="dialog"],[aria-modal="true"]')) queue(n);
            /* 열린 팝업 안에 내용이 나중에 채워지는 경우 — 그 팝업(가장 바깥 칸)을 다시 맞춘다 */
            var o = n.closest('.modal,[role="dialog"],[aria-modal="true"]');
            if (!o){ o = n; while (o.parentElement && o.parentElement !== document.body) o = o.parentElement; }
            if (o && o !== n) queue(o);
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });
    scanAll();
    if (MQ && MQ.addEventListener) MQ.addEventListener("change", scanAll);
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  window.jvp70Scan = scanAll;
})();
