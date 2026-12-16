/* ═══ ★ [2026-12-16] Claude 연결 안내 버튼 (myjai-connect-btn.js)
   자비아 여러 화면에 같은 모양의 작은 「🔗 Claude 연결 안내」 버튼을 넣고, 누르면 MyJai 연결 도우미를 처음 단계부터 연다.
   - 넣는 곳: 버튼을 둘 자리에 <span data-mjc="inline-flex" style="display:none"></span> (값 = 보일 때의 display)
     data-mjc-always 가 붙은 자리는 회원 표시(jv_mjn_ok) 없이도 보인다(myjai.html 처럼 회원만 들어오는 화면).
   - 보이는 대상: 정규회원(index.html 이 localStorage jv_mjn_ok=1 을 남김). 고객·비로그인·체험 계정에는 보이지 않는다.
   - 모양: 연결 전 = 금색 · 연결됨(myjai_conn_ok 30일 이내 또는 jv_mjn_conn=1) = 연한 색 + 초록 체크
   - 누르면: myjai.html 안이면 window.mjOpenGuide() / 다른 화면이면 새 창 /myjai.html#wiz
   - 넣는 방법: </body> 앞에 <script src="myjai-connect-btn.js?v=20261216" defer></script> ═══ */
(function(){
  if(window.MJC)return;
  var LS=function(k){try{return localStorage.getItem(k);}catch(e){return null;}};
  function member(){return LS('jv_mjn_ok')==='1';}
  function conn(){if(LS('jv_mjn_conn')==='1')return true;var v=+(LS('myjai_conn_ok')||0);return v>0&&Date.now()-v<30*86400000;}
  function open(){
    if(typeof window.mjOpenGuide==='function'){try{window.mjOpenGuide();return;}catch(e){}}
    var w=null;try{w=window.open('/myjai.html#wiz','_blank');}catch(e){}
    if(w){try{w.opener=null;}catch(e){}}else location.href='/myjai.html#wiz';
  }
  function html(c){
    return '<span aria-hidden="true" style="font-size:13px;line-height:1">🔗</span>Claude 연결 안내'
      +(c?'<span aria-hidden="true" style="margin-left:2px;width:16px;height:16px;border-radius:50%;background:#1FA463;color:#fff;font-size:10px;line-height:1;display:inline-flex;align-items:center;justify-content:center">✓</span>':'');
  }
  function style(c){
    return 'display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 12px 0 10px;border-radius:999px;font-family:inherit;font-size:13px;font-weight:800;line-height:1;white-space:nowrap;flex:none;letter-spacing:-.02em;cursor:pointer;box-sizing:border-box;margin:0;color:#14233F;'
      +(c?'border:1.5px solid #E8C47C;background:#FFFBF1;':'border:1.5px solid #D2A85A;background:linear-gradient(135deg,#F6DE9E,#E8C47C 55%,#D2A85A);');
  }
  var last='';
  function sync(){
    var m=member(),c=conn(),slots=document.querySelectorAll('[data-mjc]');
    var filled=0;for(var j=0;j<slots.length;j++)if(slots[j].querySelector('.mjc-btn'))filled++;
    var key=(m?1:0)+'|'+(c?1:0)+'|'+slots.length+'|'+filled;if(key===last)return;   /* 바뀐 것이 없으면 그대로(화면이 자리를 다시 그려 버튼이 사라졌으면 다시 넣는다) */
    var any=false;
    for(var i=0;i<slots.length;i++){
      var s=slots[i],on=m||s.hasAttribute('data-mjc-always');
      if(!on){s.style.display='none';s.innerHTML='';continue;}
      any=true;
      s.innerHTML='<button type="button" class="mjc-btn" aria-label="Claude 연결 안내 — 연결 도우미 열기'+(c?' (연결됨)':'')+'" style="'+style(c)+'">'+html(c)+'</button>';
      s.style.display=s.getAttribute('data-mjc')||'inline-flex';
    }
    try{document.documentElement.classList.toggle('mjc-on',any);}catch(e){}
    filled=0;for(var k=0;k<slots.length;k++)if(slots[k].querySelector('.mjc-btn'))filled++;last=(m?1:0)+'|'+(c?1:0)+'|'+slots.length+'|'+filled;
  }
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.mjc-btn');if(!b)return;e.preventDefault();
    try{if(typeof window.closeMobMenu==='function'&&b.closest('#mob-menu'))window.closeMobMenu();}catch(_e){}open();});
  function start(){sync();setInterval(sync,3000);document.addEventListener('visibilitychange',function(){last='';sync();});window.addEventListener('storage',function(){last='';sync();});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
  window.MJC={sync:function(){last='';sync();},open:open};
})();
