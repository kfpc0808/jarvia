/* ═══ ★ [2026-12-12] MyJai 연결 확인 (myjai-conn-guard.js)
   Claude 에 MyJai 가 연결되지 않은 회원이 「Claude로 MyJai 이용하기」·질문 버튼을 누르면 질문 글만 채워진 Claude 가 열려
   MyJai 없이 Claude 가 그냥 답한다(연결된 줄 착각). 그래서 Claude 를 열기 전에 이 기기에서 연결 확인 기록을 본다.
   - 기록(localStorage myjai_conn_ok = 확인한 시각)은 myjai.html·index.html 이 서버(mjInbox conn)로 연결을 확인했을 때 남기고, 미연결이면 지운다.
   - 기록이 있으면(30일 이내) 그대로 열고, 없으면 「연결하셨나요?」 창 → [연결 안내 받기](myjai.html#conn) / [연결했어요 — Claude 열기]
   - 자동으로 막는 것: claude.ai/new 로 가는 링크, .ask-go·.mj-open·#startClaude·[data-mj-open] 버튼. 스크립트로 여는 곳은 window.mjConnGuard(열기함수)
   - 넣는 방법: </body> 앞에 <script src="myjai-conn-guard.js?v=20261212"></script> ═══ */
(function(){
  if(window.mjConnGuard)return;
  var K='myjai_conn_ok', DAYS=30, pass=false;
  function ok(){try{var v=+localStorage.getItem(K)||0;return v>0&&Date.now()-v<DAYS*86400000;}catch(e){return false;}}
  function dlg(go){
    var old=document.getElementById('mjcgOv');if(old)old.remove();
    var ov=document.createElement('div');ov.id='mjcgOv';
    ov.setAttribute('style','position:fixed;inset:0;z-index:2147483000;background:rgba(10,18,32,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box');
    ov.innerHTML='<div role="dialog" aria-modal="true" aria-label="자비아 AI 연결 확인" style="width:100%;max-width:380px;background:#fff;border-radius:18px;padding:20px 18px 14px;box-sizing:border-box;font-family:Pretendard,-apple-system,\'Apple SD Gothic Neo\',\'Malgun Gothic\',sans-serif;color:#16202C;word-break:keep-all;overflow-wrap:anywhere">'
      +'<div style="font-size:18px;font-weight:800;color:#1B2F4E;line-height:1.4">Claude에 자비아 AI를 연결하셨나요?</div>'
      +'<div style="font-size:14px;color:#475569;line-height:1.65;margin-top:8px">연결이 안 된 상태로 열면 질문 글만 채워지고, <b>자비아 AI 없이 Claude가 그냥 답해요.</b> 처음이시면 연결부터 해 주세요(PC에서 1~3분).</div>'
      +'<a href="/myjai.html#conn" data-g style="display:flex;align-items:center;justify-content:center;margin-top:16px;min-height:50px;border-radius:12px;background:#E8C47C;color:#1B2F4E;font-size:15.5px;font-weight:800;text-decoration:none">아직이에요 — 연결 안내 받기</a>'
      +'<button type="button" data-o style="display:block;width:100%;margin-top:8px;min-height:48px;border:1.5px solid #1B2F4E;border-radius:12px;background:#fff;color:#1B2F4E;font:inherit;font-size:15px;font-weight:800;cursor:pointer">연결했어요 — Claude 열기</button>'
      +'<button type="button" data-x style="display:block;width:100%;margin-top:6px;min-height:40px;border:0;background:none;color:#64748B;font:inherit;font-size:13.5px;cursor:pointer">닫기</button>'
      +'</div>';
    function close(){if(ov.parentNode)ov.remove();}
    ov.addEventListener('click',function(e){if(e.target===ov)close();});
    ov.querySelector('[data-x]').onclick=close;
    ov.querySelector('[data-g]').addEventListener('click',close);
    ov.querySelector('[data-o]').onclick=function(){close();go();};
    document.body.appendChild(ov);
  }
  window.mjConnGuard=function(go){if(ok()){go();return;}dlg(go);};
  document.addEventListener('click',function(e){
    if(pass)return;
    var el=e.target&&e.target.closest&&e.target.closest('a[href^="https://claude.ai/new"],.ask-go,.mj-open,#startClaude,[data-mj-open]');
    if(!el||ok())return;
    e.preventDefault();e.stopImmediatePropagation();
    dlg(function(){pass=true;try{el.click();}finally{pass=false;}});
  },true);
})();
