/* ═══ ★ [2026-12-26] 회사 이용을 시작하기 전 고객 (jv-org-prev.js) — 고객입력(fc.html)·메인(index.html) 함께 씀
   이미 쓰던 회원이 단체(회사 드라이브) 구성원으로 전환되면, 그 뒤에 등록한 고객만 회사 드라이브에 저장한다. 예전 고객은 본인 구글에 그대로 둔다.
   ① jvOrgEnter  — 이 기기에 남은 예전 고객 사본이 회사 드라이브로 올라가지 않게, 회사 드라이브를 처음 쓰기 전에 다른 칸으로 옮겨 두고 비운다
   ② JVPrev.open — 「예전 고객 보기」: 본인 구글의 고객 목록을 읽어 보여 주기만 한다. 회사 드라이브·자비아 서버에는 아무것도 저장하지 않는다 ═══ */
(function(){
  'use strict';
  if(window.JVPrev)return;
  var DB='mycustomers_db',PDB='mycustomers_prev_db',ST='customers';
  function openDb(name){return new Promise(function(ok,no){var q;try{q=indexedDB.open(name,1);}catch(e){no(e);return;}
    var t=setTimeout(function(){no(new Error('idb-timeout'));},8000);
    q.onupgradeneeded=function(e){var d=e.target.result;if(!d.objectStoreNames.contains(ST))d.createObjectStore(ST,{keyPath:'id'});};
    q.onerror=function(){clearTimeout(t);no(q.error||new Error('idb'));};q.onsuccess=function(){clearTimeout(t);ok(q.result);};});}
  function rows(name){return openDb(name).then(function(d){return new Promise(function(ok,no){try{var r=d.transaction(ST,'readonly').objectStore(ST).getAll();
    r.onsuccess=function(){d.close();ok(r.result||[]);};r.onerror=function(){d.close();no(r.error);};}catch(e){try{d.close();}catch(e2){}no(e);}});});}
  function write(name,list,clear){return openDb(name).then(function(d){return new Promise(function(ok,no){try{var tx=d.transaction(ST,'readwrite'),s=tx.objectStore(ST);
    if(clear)s.clear();(list||[]).forEach(function(c){if(c&&c.id)s.put(c);});
    tx.oncomplete=function(){d.close();ok();};tx.onerror=tx.onabort=function(){try{d.close();}catch(e){}no(tx.error||new Error('idb'));};}catch(e){try{d.close();}catch(e2){}no(e);}});});}

  /* ───────── ① 기기 사본 따로 두기 — 이 기기에서 한 번. 비웠으면 true. 실패하면 오류를 던져 저장을 멈추게 한다(예전 고객이 회사로 올라가지 않게) ───────── */
  var _ep={};
  window.jvOrgEnter=function(slug,since){
    var sl=String(slug||'').toLowerCase(),K='jv_mc_orgnew:'+sl;since=Number(since)||0;
    if(!since||!sl)return Promise.resolve(false);
    try{if(localStorage.getItem(K)===String(since))return Promise.resolve(false);}catch(e){}
    return _ep[sl]||(_ep[sl]=(async function(){
      try{
        var old=await rows(DB);
        if(old.length){await write(PDB,old,false);await write(DB,[],true);}
        var rm=[],i,k;for(i=0;i<localStorage.length;i++){k=localStorage.key(i);if((/^mpc_/.test(k)&&k!=='mpc_custom_rels')||String(k).toLowerCase().indexOf('cc_v_org_'+sl+'_')===0)rm.push(k);}
        rm.push('jv_mc_mt:'+sl.replace(/^fc:/,''));rm.forEach(function(x){localStorage.removeItem(x);});
        try{if(window.SmsCore&&typeof SmsCore.clearAll==='function')SmsCore.clearAll();}catch(e){}
        localStorage.setItem(K,String(since));
        return true;
      }catch(e){throw new Error('org-enter');}
      finally{delete _ep[sl];}
    })());
  };

  /* ───────── ② 예전 고객 보기 ───────── */
  var API='https://www.googleapis.com',FOLDER='application/vnd.google-apps.folder';
  function E(code,msg){var e=new Error(code);e.code=code;e.userMsg=msg||'';return e;}
  function arr(a){return Array.isArray(a)?a:[];}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function num(n){return Number(n||0).toLocaleString('ko-KR');}
  function $(id){return document.getElementById(id);}
  function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
  async function get(path){   /* 본인 구글 — 읽기만 */
    for(var a=0;;a++){
      var r=null;
      try{var t=await window.ccMyStore.token();r=await fetch(API+path,{headers:{Authorization:'Bearer '+t}});}
      catch(e){if(/token|not-found|not-connected|revoked|failed-precondition/i.test(String((e&&(e.code||''))+' '+(e&&e.message))))throw E('noconn');}
      if(r&&r.ok)return r;
      var st=r?r.status:0;
      if(st===401&&a===0){window.ccMyStore.dropToken();continue;}
      if(st===401)throw E('noconn');
      if((!r||st===429||st>=500||st===403)&&a<3){await sleep(700*Math.pow(2,a));continue;}
      throw E(r?'drive-'+st:'net',r?'':'인터넷 연결을 확인한 뒤 다시 눌러 주세요.');
    }
  }
  async function find(q,fields,order){var out=[],pt='';
    do{var j=await(await get('/drive/v3/files?q='+encodeURIComponent(q+' and trashed=false')+'&spaces=drive&pageSize=1000&fields='+encodeURIComponent('nextPageToken,files('+fields+')')+'&orderBy='+encodeURIComponent(order||'createdTime')+(pt?'&pageToken='+encodeURIComponent(pt):''))).json();
      out=out.concat(j.files||[]);pt=j.nextPageToken||'';}while(pt);
    return out;}
  async function bytes(id){return new Uint8Array(await(await get('/drive/v3/files/'+id+'?alt=media')).arrayBuffer());}
  async function load(){
    var list=[],who='',f=null;
    try{who=((await(await get('/drive/v3/about?fields=user(emailAddress)')).json()).user||{}).emailAddress||'';}catch(e){if(e&&e.code==='noconn')throw e;}
    var root=(await find("name='내 홈페이지 금고' and mimeType='"+FOLDER+"' and 'root' in parents",'id'))[0];
    var fol=root&&(await find("name='고객관리' and mimeType='"+FOLDER+"' and '"+root.id+"' in parents",'id'))[0];
    f=fol&&(await find("name='내고객.safe' and '"+fol.id+"' in parents",'id'))[0];
    if(f){
      try{list=arr(JSON.parse(new TextDecoder().decode(await window.ccMyStore.dec(await bytes(f.id)))).customers);}
      catch(e){if(e&&e.code)throw e;throw E('dec','고객 목록의 잠금을 풀지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요. 계속되면 고객센터에 알려 주세요.');}
    }else{
      f=(await find("name='내고객.json'",'id','modifiedTime desc'))[0];
      if(f)try{list=arr(JSON.parse(new TextDecoder().decode(await bytes(f.id))).customers);}catch(e){if(e&&e.code)throw e;}
    }
    var by={};list=list.filter(function(c){return c&&c.id;});list.forEach(function(c,i){by[c.id]=i;});
    /* 전환 직전에 본인 구글로 미처 올라가지 못한 것 — 이 기기에 따로 둔 사본으로 채운다 */
    (await rows(PDB).catch(function(){return [];})).forEach(function(c){if(!c||!c.id)return;var i=by[c.id];
      if(i==null){by[c.id]=list.length;list.push(c);}else if((c.updatedAt||0)>(list[i].updatedAt||0)){var g=list[i],m=Object.assign({},g);Object.keys(c).forEach(function(k){var v=c[k];if(v!=null&&v!==''&&!(Array.isArray(v)&&!v.length))m[k]=v;});list[i]=m;}});
    var jar={};
    try{(await find("appProperties has { key='jvRole' and value='file' }",'id,name,webViewLink,appProperties')).forEach(function(x){var c=(x.appProperties||{}).jvCid;if(c)(jar[c]=jar[c]||[]).push(x);});}catch(e){if(e&&e.code==='noconn')throw e;}
    list.sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''),'ko');});
    return {list:list,jar:jar,who:who};
  }

  var CSS='#jvPrev{position:fixed;inset:0;z-index:9700;background:#F4F6FA;overflow-y:auto;-webkit-overflow-scrolling:touch;font-family:inherit;color:#1F2937;font-size:15px;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}'
    +'#jvPrev *{box-sizing:border-box}#jvPrev .in{max-width:760px;margin:0 auto;padding:0 14px 40px}'
    +'#jvPrev .top{position:sticky;top:0;background:#F4F6FA;padding:14px 0 10px;z-index:2}#jvPrev .hd{display:flex;align-items:center;justify-content:space-between;gap:10px}#jvPrev h3{margin:0;font-size:19px;font-weight:800;color:#15294A}'
    +'#jvPrev .x{border:1px solid #C9D2E0;background:#fff;color:#15294A;border-radius:10px;min-height:40px;padding:0 16px;font-size:15px;font-weight:700;font-family:inherit;cursor:pointer;flex:none}'
    +'#jvPrev .s{font-size:13.5px;color:#5C6678;margin:6px 0 10px}#jvPrev input{width:100%;height:46px;border:1px solid #C9D2E0;border-radius:11px;padding:0 14px;font-size:16px;font-family:inherit;background:#fff}'
    +'#jvPrev details{background:#fff;border:1px solid #E1E6EE;border-radius:12px;margin:0 0 8px}#jvPrev summary{cursor:pointer;padding:13px 14px;list-style:none;display:flex;justify-content:space-between;gap:10px;align-items:center}#jvPrev summary::-webkit-details-marker{display:none}'
    +'#jvPrev summary b{font-size:16px;color:#15294A}#jvPrev summary span{font-size:13.5px;color:#5C6678;text-align:right}#jvPrev .bd{padding:0 14px 14px;border-top:1px solid #EEF1F6}'
    +'#jvPrev .r{display:flex;gap:12px;padding:8px 0;border-bottom:1px solid #F0F2F6}#jvPrev .r i{font-style:normal;flex:none;width:72px;color:#5C6678;font-size:13.5px}#jvPrev .r div{flex:1;min-width:0;white-space:pre-wrap}#jvPrev a{color:#1D4ED8}'
    +'#jvPrev .f{display:block;width:100%;text-align:left;border:1px solid #D5DCE7;background:#F8FAFD;border-radius:9px;padding:9px 12px;margin:0 0 6px;font-size:14px;font-family:inherit;color:#15294A;cursor:pointer;text-decoration:none}'
    +'#jvPrev .c{background:#fff;border-radius:16px;padding:22px 20px;margin-top:8px}#jvPrev .c p{margin:0 0 12px}#jvPrev .p{display:block;width:100%;min-height:48px;border:0;border-radius:12px;background:#15294A;color:#fff;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer}#jvPrev .p:disabled{opacity:.6}#jvPrev .e{color:#C0262D;font-weight:700;margin-top:10px}';
  function shell(h){
    var o=$('jvPrev');
    if(!o){if(!$('jvPrevCss')){var st=document.createElement('style');st.id='jvPrevCss';st.textContent=CSS;document.head.appendChild(st);}
      o=document.createElement('div');o.id='jvPrev';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','예전 고객 보기');document.body.appendChild(o);}
    o.innerHTML='<div class="in"><div class="top"><div class="hd"><h3>예전 고객 보기</h3><button type="button" class="x" id="jpX">닫기</button></div><div id="jpT"></div></div><div id="jpB">'+(h||'')+'</div></div>';
    $('jpX').onclick=close;return o;
  }
  function close(){var o=$('jvPrev');if(o)o.remove();D=null;}
  var D=null,N=50;
  function row(k,v){return v?'<div class="r"><i>'+k+'</i><div>'+v+'</div></div>':'';}
  function detail(c){
    var t=function(v){return esc(Array.isArray(v)?v.filter(function(x){return typeof x==='string';}).join(', '):v||'');};
    var tel=String(c.phone||'').replace(/[^0-9+]/g,'');
    var bd=c.birthDate||(/^\d{4}$/.test(c.birthMmdd||'')?c.birthMmdd.slice(0,2)+'월 '+c.birthMmdd.slice(2)+'일':'');
    var ct=arr(c.contracts).map(function(x){return esc([x.insurer,x.product,x.expiry?'만기 '+x.expiry:'',x.premium?'보험료 '+x.premium:''].filter(Boolean).join(' · '));}).filter(Boolean).join('\n');
    var fm=arr(c.family).map(function(x){return esc([x.rel,x.name,x.birth].filter(Boolean).join(' '));}).filter(Boolean).join('\n');
    var mt=arr(c.meetings).slice().sort(function(a,b){return String(b.date||'').localeCompare(String(a.date||''));}).map(function(x){return esc([x.date,x.place].filter(Boolean).join(' · ')+(x.memo||x.note||x.text?'\n'+(x.memo||x.note||x.text):''));}).filter(Boolean).join('\n\n');
    var fl=arr(c.files).map(function(f,i){return f&&f.driveId?'<button type="button" class="f" data-f="'+i+'">📎 '+esc(f.name||'첨부')+'</button>':'';}).join('')
      +arr(D.jar[c.id]).map(function(f){return /^https:\/\/(docs|drive)\.google\.com\//.test(f.webViewLink||'')?'<a class="f" target="_blank" rel="noopener" href="'+esc(f.webViewLink)+'">📄 '+esc(f.name||'자료')+' (구글 드라이브에서 열기)</a>':'';}).join('');
    return row('연락처',tel?'<a href="tel:'+esc(tel)+'">'+esc(c.phone)+'</a>':'')+row('생년월일',esc(bd))+row('회사·직함',esc([c.company,c.title].filter(Boolean).join(' ')))+row('이메일',t(c.email))
      +row('주소',esc([c.addr,c.addrDetail].filter(Boolean).join(' ')))+row('주소 2',esc([c.addr2,c.addrDetail2].filter(Boolean).join(' ')))+row('관계',t(c.rels))+row('상태',t(c.status))+row('관심',t(c.needs))+row('소개',t(c.referrer))
      +row('다음 연락',t(c.nextContact))+row('메모',t(c.memo))+row('계약',ct)+row('가족',fm)+row('상담 기록',mt)+row('파일',fl)||'<div class="r"><div>저장된 내용이 없습니다.</div></div>';
  }
  function draw(){
    var q=($('jpQ').value||'').replace(/\s/g,'').toLowerCase();
    var l=D.list.filter(function(c){return !q||[c.name,c.phone,c.company,c.title,c.memo,c.addr].join(' ').replace(/[\s-]/g,'').toLowerCase().indexOf(q.replace(/-/g,''))>=0;});
    $('jpB').innerHTML=(l.slice(0,N).map(function(c){return '<details data-c="'+esc(c.id)+'"><summary><b>'+esc(c.name||'이름 없음')+'</b><span>'+esc([c.company,c.title].filter(Boolean).join(' ')||c.phone||'')+'</span></summary><div class="bd"></div></details>';}).join('')
      ||'<div class="c">'+(D.list.length?'찾는 고객이 없습니다.':'이 구글 계정에는 예전 고객이 없습니다. 그동안 쓰던 구글 계정이 맞는지 확인해 주세요.<button type="button" class="p" id="jpO" style="margin-top:14px">다른 구글 계정으로 연결하기</button><p class="s">연결한 계정은 「나만의 보관함」에도 함께 쓰입니다.</p><div class="e" id="jpE"></div>')+'</div>')
      +(l.length>N?'<button type="button" class="p" id="jpM">'+num(l.length-N)+'명 더 보기</button>':'');
    if($('jpO'))$('jpO').onclick=function(){connect(this);};
    if($('jpM'))$('jpM').onclick=function(){N+=100;draw();};
    Array.prototype.forEach.call($('jpB').querySelectorAll('details'),function(d){d.ontoggle=function(){
      if(!d.open||d._ok)return;d._ok=1;var c=D.list.filter(function(x){return String(x.id)===d.getAttribute('data-c');})[0];if(!c)return;
      var b=d.querySelector('.bd');b.innerHTML=detail(c);
      Array.prototype.forEach.call(b.querySelectorAll('[data-f]'),function(x){x.onclick=function(){if(window.__mpcPrevFile)window.__mpcPrevFile(c.files[+x.getAttribute('data-f')]);};});};});
  }
  function connect(b){b.disabled=true;   /* 구글 창은 누른 직후에만 열린다 — 다른 일을 먼저 하지 않는다 */
    window.ccMyStore.connect().then(start,function(x){b.disabled=false;var m=String((x&&x.message)||'');if($('jpE'))$('jpE').textContent=(window.ccInAppMsg&&window.ccInAppMsg(m))||'구글 연결이 끝나지 않았습니다. 다시 눌러 주세요.';});}
  async function start(){
    shell('<div class="c">본인 구글 드라이브에서 예전 고객을 불러오고 있습니다…</div>');
    var me=$('jvPrev');
    try{var d=await load();if($('jvPrev')!==me)return;D=d;N=50;
      $('jpT').innerHTML='<div class="s">회사 이용을 시작하기 전에 등록한 고객 '+num(D.list.length)+'명입니다. 본인 구글 드라이브'+(D.who?'('+esc(D.who)+')':'')+'에 있는 내용을 보기만 하며, 회사에는 저장되지 않습니다.</div><input type="search" id="jpQ" placeholder="이름·연락처·회사로 찾기" aria-label="예전 고객 찾기">';
      $('jpQ').oninput=function(){N=50;draw();};draw();
    }catch(e){if($('jvPrev')!==me)return;
      if(e&&e.code==='noconn'){
        $('jpB').innerHTML='<div class="c"><p><b>본인 구글 드라이브를 연결해 주세요</b></p><p>그동안 고객을 저장하던 본인 구글 계정을 연결하면 예전 고객을 볼 수 있습니다. 다른 계정을 고르면 예전 고객이 나오지 않습니다.</p><button type="button" class="p" id="jpC">본인 구글 드라이브 연결하기</button><div class="e" id="jpE"></div></div>';
        $('jpC').onclick=function(){connect(this);};
        return;}
      try{console.warn('[예전 고객]',e&&e.message);}catch(x){}
      $('jpB').innerHTML='<div class="c"><p>'+esc((e&&e.userMsg)||'예전 고객을 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.')+'</p><button type="button" class="p" id="jpR">다시 시도</button></div>';$('jpR').onclick=start;
    }
  }
  window.JVPrev={open:start,close:close};
})();
