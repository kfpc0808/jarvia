/* ═══ ★ [2026-12-09] MyJai 고객 자료실 (myjai-drive.js)
   회원 본인 구글 드라이브에 「자비아 고객자료」 폴더를 두고, 고객명단(구글 시트)·고객별 폴더·고객카드(구글 문서)를
   자비아 고객 명부와 똑같이 맞춰 둔다. Claude 의 구글 드라이브 연결로 MyJai 가 이 자료를 읽는다.
   - 구글 연결은 fc.html 의 기존 연결(ccStorage)을 그대로 쓴다. 파일은 브라우저 → 드라이브 직행(자비아 서버 미경유).
   - 이 폴더는 MyJai 가 읽어야 하므로 암호화하지 않는다(기존 금고 .safe 파일은 건드리지 않음).
   - 고객 저장은 fc.html 의 기존 저장 경로(__vmCreateCustomer·엑셀 업로드)를 그대로 쓴다 → 지도·알림·브리핑에도 그대로 반영.
   - fc.html 이 고객 명부를 드라이브에 저장한 직후 window.mjdOnSave(customers) 를 부르면 바뀐 고객만 반영한다.
   - 폴더·파일 찾기는 드라이브 appProperties(jvRole·jvCid) — 자비아 서버에 폴더 목록을 두지 않는다.
   - 동의 기록만 서버(users/{uid}/private/mj_drive)에 남긴다(fc.html module 브리지 window.__mjdConsent).
   - 시범: PILOT 아이디만 보인다. ═══ */
(function(){
  'use strict';
  if(window.MJD)return;

  var VER=1;
  var PILOT=['gildong'];
  var ROOT_NAME='자비아 고객자료', SHEET_NAME='고객명단', PEND_NAME='_정리 대기';
  var API='https://www.googleapis.com';
  var G={FOLDER:'application/vnd.google-apps.folder',DOC:'application/vnd.google-apps.document',SHEET:'application/vnd.google-apps.spreadsheet',SLIDE:'application/vnd.google-apps.presentation'};
  var KINDS=[
    /* ★ [2026-12-09] 보험·재무 상담 기준 8종 — 폴더는 jvSub(k)로 찾으므로 이미 만든 폴더 이름은 그대로 둬도 됨 */
    {k:'policy',  n:'2_보험증권',     l:'보험증권',     ic:'📄', org:'보험사',   orgPh:'예: 삼성생명', tip:'증권·보장 내역'},
    {k:'claim',   n:'6_가입·청구서류', l:'가입·청구 서류', ic:'🧾', org:'보험사',   orgPh:'예: 삼성생명', tip:'청약서·상품설명서·청구서'},
    {k:'fin',     n:'3_재무자료',     l:'재무·세무',     ic:'📊', org:'회사·기관', orgPh:'예: 한빛정밀', tip:'소득·재무제표·세무신고'},
    {k:'corp',    n:'7_법인서류',     l:'법인 서류',     ic:'🏢', org:'회사명',   orgPh:'예: 한빛정밀', tip:'등기부·정관·주주명부'},
    {k:'asset',   n:'8_자산·부동산',   l:'자산·부동산',   ic:'🏠', org:'',        orgPh:'',          tip:'부동산·자산 현황·대출'},
    {k:'consult', n:'4_상담기록',     l:'상담기록',     ic:'📝', org:'',        orgPh:'',          tip:'상담 메모·녹취 정리'},
    {k:'proposal',n:'5_제안서',       l:'제안서',       ic:'📑', org:'',        orgPh:'',          tip:'보낸 제안·분석'},
    {k:'info',    n:'1_기본정보',     l:'기타',         ic:'📁', org:'',        orgPh:'',          tip:'그 밖의 자료'}
  ];
  var KIND={};KINDS.forEach(function(x){KIND[x.k]=x;});
  var SKIP_COPY=/신분|주민|여권|면허|건강|진단|병원|처방|의료|검진|병력/;   /* 기존 첨부 복사 때 빼는 민감 서류 */
  var MAX_BYTES=100*1024*1024;
  var INS_KO={silson:'실손',protect:'보장성',saving:'저축성',pension:'연금',auto:'자동차',etc:'기타'};

  /* ───────── 기본 ───────── */
  function vault(){try{return String(window.ccVaultId?window.ccVaultId():'');}catch(e){return '';}}
  function isOwner(){return window.__ccOwnerView===true&&/^fc:/.test(vault());}
  function lid(){return vault().replace(/^fc:/,'').toLowerCase();}
  function pilotOk(){return !PILOT.length||PILOT.indexOf(lid())>=0;}   /* 전체 오픈 때 PILOT=[] 로 비우면 모든 회원 */
  /* ★ [2026-12-09] 엑셀금융서비스 소속 — 회사 드라이브 저장 방식이 준비될 때까지(1월 초) 자료실 대신 「오픈 예정」 안내.
     판단: orgPolicy==='excel' 또는 소속사2(companyStd)·소속사(company)에 「엑셀」. 회원 정보를 아직 못 읽었으면 막는다(안전 쪽) */
  function orgInfo(){try{return window.__mjdOrg?window.__mjdOrg():null;}catch(e){return null;}}
  function isExcel(){var o=orgInfo();if(!o)return true;return o.pol==='excel'||/엑셀/.test(o.std||'')||/엑셀/.test(o.co||'');}
  function allowed(){return isOwner()&&pilotOk()&&!isExcel();}
  function soon(){var o=orgInfo();return isOwner()&&pilotOk()&&!!o&&isExcel();}
  var SOON_TXT='1월 초 오픈 예정';
  function lsGet(k,d){try{var v=localStorage.getItem('mjd_'+k+'_'+vault());return v==null?d:JSON.parse(v);}catch(e){return d;}}
  function lsSet(k,v){try{localStorage.setItem('mjd_'+k+'_'+vault(),JSON.stringify(v));}catch(e){}}
  function isOn(){return allowed()&&lsGet('on',false)===true;}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function $(id){return document.getElementById(id);}
  function today(){var d=new Date(Date.now()+9*3600000);return d.toISOString().slice(0,10);}
  function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
  function toast(msg){
    try{var t=document.createElement('div');
      t.style.cssText='position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9990;background:rgba(21,41,74,.96);color:#fff;padding:11px 18px;border-radius:12px;font-size:13px;font-weight:600;max-width:calc(100% - 32px);text-align:center;line-height:1.5;box-shadow:0 6px 20px rgba(0,0,0,.25)';
      t.textContent=msg;document.body.appendChild(t);setTimeout(function(){t.remove();},2800);}catch(e){}
  }
  function waitFor(test,ms){return new Promise(function(res){var t0=Date.now();(function w(){try{if(test()){res(true);return;}}catch(e){}if(Date.now()-t0>ms){res(false);return;}setTimeout(w,200);})();});}
  function customersNow(){try{return (window.__mpcCustomersRef&&window.__mpcCustomersRef())||[];}catch(e){return [];}}
  function ensureCustomers(){return new Promise(function(res){try{if(!window.__mpcEnsureCustomers){res(customersNow());return;}window.__mpcEnsureCustomers(function(l){res(l||[]);});}catch(e){res(customersNow());}});}

  /* ───────── 구글 드라이브 ───────── */
  function tok(){return window.ccStorage.token();}
  /* 구글이 「잠시 뒤에」(429·5xx·403 속도 제한)라고 하면 조금 쉬었다가 최대 4번까지 다시 시도 */
  function retryable(st){return st===429||st===500||st===502||st===503||st===504||st===403;}
  async function dfetch(path,opt){
    opt=opt||{};
    for(var a=0;;a++){
      var t=await tok();
      var h=Object.assign({Authorization:'Bearer '+t},opt.headers||{});
      var r=await fetch(path.indexOf('http')===0?path:API+path,Object.assign({},opt,{headers:h}));
      if(r.ok)return r;
      if(a<4&&retryable(r.status)){var why='';if(r.status===403){try{why=await r.clone().text();}catch(_e){}if(!/rate|quota|limit/i.test(why)){var e0=new Error('drive-403');e0.status=403;throw e0;}}
        await sleep(800*Math.pow(2,a)+Math.random()*400);continue;}
      var e=new Error('drive-'+r.status);e.status=r.status;throw e;
    }
  }
  function enc(s){return encodeURIComponent(s);}
  function qv(v){return String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'");}
  async function dlist(q,fields,order){
    var out=[],pt='';
    do{
      var r=await dfetch('/drive/v3/files?q='+enc(q+' and trashed=false')+'&spaces=drive&pageSize=1000&fields='+enc('nextPageToken,files('+(fields||'id,name')+')')+(order?'&orderBy='+enc(order):'')+(pt?'&pageToken='+enc(pt):''));
      var j=await r.json();out=out.concat(j.files||[]);pt=j.nextPageToken||'';
    }while(pt);
    return out;
  }
  function prop(k,v){return "appProperties has { key='"+k+"' and value='"+qv(v)+"' }";}
  async function mkFolder(name,parent,props){
    var r=await dfetch('/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8'},
      body:JSON.stringify({name:name,mimeType:G.FOLDER,parents:[parent||'root'],appProperties:props||{}})});
    return (await r.json()).id;
  }
  /* 재개형 업로드 — meta.mimeType 에 구글 형식을 주면 구글 문서·시트·슬라이드로 변환 저장 */
  async function upload(meta,blob,srcMime){
    for(var a=0;;a++){
      try{return await upload1(meta,blob,srcMime);}
      catch(e){if(a<3&&(!e.status||retryable(e.status))){await sleep(1000*Math.pow(2,a)+Math.random()*500);continue;}throw e;}
    }
  }
  async function upload1(meta,blob,srcMime){
    var t=await tok();
    var init=await fetch(API+'/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink',{method:'POST',
      headers:{Authorization:'Bearer '+t,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':srcMime||'application/octet-stream'},
      body:JSON.stringify(meta)});
    if(!init.ok){var e=new Error('drive-'+init.status);e.status=init.status;throw e;}
    var loc=init.headers.get('Location');if(!loc)throw new Error('drive-loc');
    var up=await fetch(loc,{method:'PUT',headers:{'Content-Type':srcMime||'application/octet-stream'},body:blob});
    if(!up.ok){var e2=new Error('drive-'+up.status);e2.status=up.status;throw e2;}
    return up.json();
  }
  /* 기존 구글 문서·시트의 내용 바꾸기(같은 파일 ID 유지) */
  function replaceContent(id,body,mime){
    return dfetch('/upload/drive/v3/files/'+id+'?uploadType=media&fields=id',{method:'PATCH',headers:{'Content-Type':mime},body:body});
  }
  function patchMeta(id,meta,qs){
    return dfetch('/drive/v3/files/'+id+'?fields=id'+(qs||''),{method:'PATCH',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(meta||{})});
  }
  function trash(id){return patchMeta(id,{trashed:true});}

  /* ───────── 고객 → 이름·카드·명단 ───────── */
  function md(c){var m=String(c.birthDate||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[2]+m[3]:'';}
  function num(c){return String(c.fccId||c.id||'').replace(/[^A-Za-z0-9]/g,'').slice(-4)||'0000';}
  function clean(s,n){return String(s==null?'':s).replace(/[\\\/:*?"<>|\r\n\t]/g,' ').replace(/\s+/g,' ').trim().slice(0,n||40);}
  function folderName(c){return (clean(c.name,30)||'이름없음')+'_'+(md(c)||'0000')+'_'+num(c);}
  function arr(a){return Array.isArray(a)?a:[];}
  function ctLine(ct){
    if(!ct)return '';
    var t=ct.ptype||ct.insType||'';
    return [clean(ct.insurer||ct.insurerName,30),clean(ct.product||ct.productName,60),INS_KO[t]||'',ct.premium?('월 '+clean(ct.premium,15)+'원'):'',(ct.expiry||ct.maturityDate)?('만기 '+(ct.expiry||ct.maturityDate)):'',ct.yearly?'매년 갱신':''].filter(Boolean).join(' · ');
  }
  function mtLine(mt){
    if(!mt)return '';
    if(typeof mt==='string')return clean(mt,400);
    var s=[mt.date||'',clean(mt.title,60),clean(mt.note||mt.memo||mt.content,600)].filter(Boolean).join(' — ');
    if(mt.next)s+=' (다음 할 일: '+clean(mt.next,120)+')';
    return s;
  }
  function cardData(c){
    return {n:c.name||'',b:c.birthDate||'',p:c.phone||'',e:c.email||'',a:[c.addr,c.addrDetail].filter(Boolean).join(' '),a2:c.addr2?((c.addr2Label||'다른 주소')+': '+c.addr2):'',
      j:c.job||'',co:[c.company,c.title||c.mgTitle].filter(Boolean).join(' '),r:arr(c.rels).join(', '),s:c.status||'',k:!!c.keyman,ref:c.referrer||'',
      nd:arr(c.needs).join(', '),nx:c.nextContact||'',
      fa:arr(c.family).map(function(f){return f?[f.rel,f.name,f.memo].filter(Boolean).join(' '):'';}).filter(Boolean),
      ct:arr(c.contracts).map(ctLine).filter(Boolean),
      mt:arr(c.meetings).slice(-3).reverse().map(mtLine).filter(Boolean),
      m:c.memo||'',x:c.extra||''};
  }
  function hash(o){var s=JSON.stringify(o),h=5381;for(var i=0;i<s.length;i++){h=((h<<5)+h+s.charCodeAt(i))|0;}return (h>>>0).toString(36);}
  function cardHtml(c){
    var d=cardData(c);
    var row=function(k,v){return v?'<tr><td style="padding:4px 10px 4px 0;color:#555;white-space:nowrap;vertical-align:top"><b>'+esc(k)+'</b></td><td style="padding:4px 0">'+esc(v)+'</td></tr>':'';};
    var list=function(t,a){return a.length?'<h3>'+esc(t)+'</h3><ul>'+a.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'';};
    return '<html><head><meta charset="utf-8"></head><body>'
      +'<h1>'+esc(d.n||'이름 없음')+' 고객카드</h1>'
      +'<table>'
      +row('생년월일',d.b||'미입력')+row('연락처',d.p)+row('이메일',d.e)+row('주소',d.a)+row('주소 2',d.a2)
      +row('직업',d.j)+row('회사·직함',d.co)+row('고객 구분',d.r)+row('상태',d.s)+row('키맨',d.k?'예':'')+row('소개자',d.ref)
      +row('관심 분야',d.nd)+row('다음 연락일',d.nx)
      +'</table>'
      +list('가족',d.fa)+list('보유 계약',d.ct)+list('최근 상담 (최신순)',d.mt)
      +(d.m?'<h3>메모</h3><p>'+esc(d.m).replace(/\n/g,'<br>')+'</p>':'')
      +(d.x?'<h3>기타</h3><p>'+esc(d.x).replace(/\n/g,'<br>')+'</p>':'')
      +'<p style="color:#888;font-size:9pt">자비아(JARVIA)가 자동으로 작성한 고객카드입니다. 내용 수정은 자비아 고객관리에서 해 주세요. 마지막 갱신: '+today()+'</p>'
      +'</body></html>';
  }
  function csvCell(v){
    var s=String(v==null?'':v).replace(/\r?\n/g,' ').trim();
    if(/^[=+\-@]/.test(s))s="'"+s;   /* 시트 수식으로 읽히지 않게 */
    return /[",]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  }
  function rosterCsv(list){
    var head=['이름','생일(월일)','생년월일','연락처','이메일','주소','직업','회사·직함','고객 구분','상태','관심 분야','다음 연락일','보유 계약','소개자','메모(요약)','자료 폴더'];
    var rows=list.slice().sort(function(a,b){return String(a.name||'').localeCompare(String(b.name||''),'ko');}).map(function(c){
      var d=cardData(c),m=md(c);
      return [d.n,m?(m.slice(0,2)+'-'+m.slice(2)):'',d.b,d.p,d.e,[d.a,d.a2].filter(Boolean).join(' / '),d.j,d.co,d.r,d.s,d.nd,d.nx,d.ct.join(' | '),d.ref,String(d.m||'').slice(0,200),folderName(c)].map(csvCell).join(',');
    });
    return '﻿'+head.join(',')+'\r\n'+rows.join('\r\n');
  }

  /* ───────── 폴더 구조 ───────── */
  var S={root:null,sheet:null,pend:null,map:null,busy:false,again:false,prog:null,email:''};
  async function ensureRoot(){
    if(S.root)return S.root;
    var c=lsGet('root',null);
    if(c){try{var r=await dfetch('/drive/v3/files/'+c+'?fields=id,trashed');var j=await r.json();if(!j.trashed){S.root=c;return c;}}catch(e){}}
    var f=await dlist(prop('jvRole','root')+" and mimeType='"+G.FOLDER+"'",'id','createdTime');
    S.root=f.length?f[0].id:await mkFolder(ROOT_NAME,'root',{jvRole:'root'});
    lsSet('root',S.root);S.map=null;
    return S.root;
  }
  async function ensurePend(root){
    if(S.pend)return S.pend;
    var f=await dlist("'"+root+"' in parents and "+prop('jvRole','pend'),'id');
    S.pend=f.length?f[0].id:await mkFolder(PEND_NAME,root,{jvRole:'pend'});
    return S.pend;
  }
  async function loadMap(root){
    if(S.map)return S.map;
    var m=lsGet('map',null);
    if(m&&m.__root===root){S.map=m;return m;}
    m={__root:root};
    var fs=await dlist("'"+root+"' in parents and "+prop('jvRole','cust'),'id,name,appProperties');
    fs.forEach(function(f){var a=f.appProperties||{};if(a.jvCid)m[a.jvCid]={f:f.id,n:f.name,h:a.jvH||''};});
    if(fs.length){
      var cards=await dlist(prop('jvRole','card'),'id,appProperties');
      cards.forEach(function(f){var a=f.appProperties||{};if(a.jvCid&&m[a.jvCid])m[a.jvCid].card=f.id;});
    }
    S.map=m;lsSet('map',m);
    return m;
  }
  async function newCard(c,folderId){
    var r=await upload({name:'고객카드',mimeType:G.DOC,parents:[folderId],appProperties:{jvRole:'card',jvCid:c.id}},new Blob([cardHtml(c)],{type:'text/html'}),'text/html');
    return r.id;
  }
  async function syncOne(c,map,root,retry){
    var h=hash(cardData(c)),fn=folderName(c),e=map[c.id];
    if(!e||!e.f){
      /* 다른 기기에서 만들었거나 지난번에 중간에 끊겨 기록만 빠진 폴더가 있으면 그것을 쓴다(중복 폴더 방지) */
      var ex=await dlist("'"+root+"' in parents and "+prop('jvRole','cust')+' and '+prop('jvCid',c.id),'id,name,appProperties','createdTime');
      if(!ex.length){   /* 지웠다가 되살린 고객 — 「정리 대기」의 폴더를 원래 자리로 */
        var gn=await dlist(prop('jvRole','gone')+' and '+prop('jvCid',c.id),'id,name,appProperties,parents','createdTime');
        if(gn.length){await patchMeta(gn[0].id,{appProperties:{jvRole:'cust'}},'&addParents='+root+'&removeParents='+((gn[0].parents||[])[0]||''));ex=gn;}
      }
      if(ex.length){
        var cs=await dlist("'"+ex[0].id+"' in parents and "+prop('jvRole','card'),'id','createdTime');
        e=map[c.id]={f:ex[0].id,card:cs.length?cs[0].id:null,h:(ex[0].appProperties||{}).jvH||'',n:ex[0].name};
      }else{
        var fid=await mkFolder(fn,root,{jvRole:'cust',jvCid:c.id,jvH:h});
        map[c.id]={f:fid,card:null,h:h,n:fn};
        map[c.id].card=await newCard(c,fid);
        return;
      }
    }
    if(e.h===h&&e.n===fn&&e.card)return;
    try{
      if(e.h!==h||!e.card){
        if(e.card){try{await replaceContent(e.card,cardHtml(c),'text/html; charset=UTF-8');}catch(er){if(er.status===404){e.card=null;}else{try{await trash(e.card);}catch(_t){}e.card=null;}}}
        if(!e.card)e.card=await newCard(c,e.f);
      }
      await patchMeta(e.f,{name:fn,appProperties:{jvH:h}});
      e.h=h;e.n=fn;
    }catch(er2){
      if(er2.status===404&&!retry){delete map[c.id];return syncOne(c,map,root,true);}   /* 회원이 폴더를 지운 경우 다시 만든다 */
      throw er2;
    }
  }
  async function writeSheet(list,root){
    var body=new Blob([rosterCsv(list)],{type:'text/csv'});
    var id=S.sheet||lsGet('sheet',null);
    if(!id){var f=await dlist("'"+root+"' in parents and "+prop('jvRole','roster'),'id');id=f.length?f[0].id:null;}
    if(id){
      try{await replaceContent(id,body,'text/csv; charset=UTF-8');S.sheet=id;lsSet('sheet',id);return;}
      catch(e){if(e.status!==404){try{await trash(id);}catch(_t){}}}
    }
    var r=await upload({name:SHEET_NAME,mimeType:G.SHEET,parents:[root],appProperties:{jvRole:'roster'}},body,'text/csv');
    S.sheet=r.id;lsSet('sheet',r.id);
  }
  async function pool(items,n,fn){
    var i=0,errs=0;
    async function worker(){while(i<items.length){var it=items[i++];try{await fn(it);}catch(e){errs++;try{console.warn('[MyJai 자료실]',e&&e.message);}catch(_e){}}}}
    var ws=[];for(var k=0;k<Math.min(n,items.length);k++)ws.push(worker());
    await Promise.all(ws);return errs;
  }
  /* 전체 맞추기 — 바뀐 고객만 반영, 지워진 고객은 「_정리 대기」로 옮김, 고객명단 시트 다시 쓰기 */
  async function syncAll(list,onProg){
    if(S.busy){S.again=true;return {queued:true};}
    S.busy=true;var errs=0;
    try{
      var root=await ensureRoot(),map=await loadMap(root);
      var todo=(list||[]).filter(function(c){return c&&c.id&&String(c.name||'').trim();});
      var ids={};todo.forEach(function(c){ids[c.id]=1;});
      var done=0;
      errs+=await pool(todo,4,async function(c){await syncOne(c,map,root);done++;if(onProg)onProg(done,todo.length);if(done%20===0)lsSet('map',map);});
      /* 안전장치: 고객 목록이 아직 덜 불러와졌을 때 폴더를 한꺼번에 「정리 대기」로 옮기지 않는다 */
      var gone=Object.keys(map).filter(function(k){return k!=='__root'&&!ids[k];});
      var mapN=Object.keys(map).length-1;
      if(!todo.length||gone.length>Math.max(5,Math.ceil(mapN*0.3))){
        if(gone.length)try{console.warn('[MyJai 자료실] 정리 대기 이동 보류',gone.length,'/',mapN);}catch(_e){}
        gone=[];
      }
      for(var gi=0;gi<gone.length;gi++){
        var cid=gone[gi];
        try{var pend=await ensurePend(root);await patchMeta(map[cid].f,{appProperties:{jvRole:'gone'}},'&addParents='+pend+'&removeParents='+root);}catch(e){if(!(e&&e.status===404)){errs++;continue;}}
        delete map[cid];
      }
      lsSet('map',map);
      if(todo.length||mapN===0)await writeSheet(todo,root);   /* 목록이 비어 보일 때 명단 시트를 지우지 않는다 */
      lsSet('last',Date.now());
      return {ok:true,errs:errs,count:todo.length};
    }finally{
      S.busy=false;
      if(S.again){S.again=false;setTimeout(function(){syncAll(customersNow());},800);}
    }
  }

  /* ───────── 기존 첨부(암호화) → 고객 폴더로 복사 ───────── */
  function guessKind(n){
    if(/청약|청구|상품설명|가입설계|동의서|영수증/.test(n))return 'claim';
    if(/증권|보험|약관/.test(n))return 'policy';
    if(/정관|주주|법인등기|사업자등록|법인/.test(n))return 'corp';
    if(/부동산|등기부|대출|임대|자산/.test(n))return 'asset';
    if(/재무|결산|손익|대차|감사|세무|소득|원천|급여|재산|등기|사업자/.test(n))return 'fin';
    if(/상담|녹취|미팅|회의/.test(n))return 'consult';
    if(/제안/.test(n))return 'proposal';
    return 'info';
  }
  function convOf(name){var x=(String(name).split('.').pop()||'').toLowerCase();
    if(/^(xlsx|xls|csv)$/.test(x))return G.SHEET;if(/^(docx|doc|rtf|odt)$/.test(x))return G.DOC;if(/^(pptx|ppt)$/.test(x))return G.SLIDE;return null;}
  function isHwp(name){return /\.(hwp|hwpx)$/i.test(name);}
  var MIME={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xls:'application/vnd.ms-excel',csv:'text/csv',
    docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',doc:'application/msword',rtf:'application/rtf',odt:'application/vnd.oasis.opendocument.text',
    pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',ppt:'application/vnd.ms-powerpoint',
    pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',heic:'image/heic',gif:'image/gif',txt:'text/plain'};
  function mimeOf(name,given){if(given&&given!=='application/octet-stream')return given;var x=(String(name).split('.').pop()||'').toLowerCase();return MIME[x]||'application/octet-stream';}
  var _subP={};   /* 같은 고객·같은 종류 하위 폴더를 동시에 두 번 만들지 않게 */
  function ensureSub(cid,kind){
    var map=S.map||{},e=map[cid];if(!e||!e.f)return Promise.reject(new Error('nofolder'));
    e.s=e.s||{};if(e.s[kind])return Promise.resolve(e.s[kind]);
    var key=cid+'|'+kind;if(_subP[key])return _subP[key];
    _subP[key]=(async function(){
      var f=await dlist("'"+e.f+"' in parents and "+prop('jvSub',kind),'id','createdTime');
      e.s[kind]=f.length?f[0].id:await mkFolder(KIND[kind].n,e.f,{jvRole:'sub',jvCid:cid,jvSub:kind});
      lsSet('map',map);return e.s[kind];
    })();
    _subP[key].then(function(){delete _subP[key];},function(){delete _subP[key];});
    return _subP[key];
  }
  async function copyAttachments(list,onProg){
    var done=lsGet('fcopy',{}),items=[];
    (list||[]).forEach(function(c){arr(c.files).forEach(function(f){
      if(f&&f.driveId&&!done[f.driveId]&&!SKIP_COPY.test(String(f.name||'')+' '+String(f.desc||'')))items.push({c:c,f:f});});});
    var n=0;
    var errs=await pool(items,2,async function(it){
      var bytes=await window.ccStorage.download(it.f.driveId);
      var plain=await window.ccStorage.dec(bytes);
      var nm=String(it.f.name||'첨부');var kind=guessKind(nm+' '+String(it.f.desc||''));
      var sub=await ensureSub(it.c.id,kind);var conv=convOf(nm);
      var base=nm.replace(/\.[^.]+$/,''),ext=conv?'':((nm.match(/\.[^.]+$/)||[''])[0]);
      await upload({name:(it.f.ts?new Date(it.f.ts+9*3600000).toISOString().slice(0,10).replace(/-/g,''):today().replace(/-/g,''))+'_'+KIND[kind].l+'_'+clean(base,80)+ext,
        mimeType:conv||undefined,parents:[sub],appProperties:{jvRole:'file',jvCid:it.c.id,jvKind:kind,jvSrc:it.f.driveId}},
        new Blob([plain],{type:mimeOf(nm,it.f.mime)}),mimeOf(nm,it.f.mime));
      done[it.f.driveId]=1;lsSet('fcopy',done);n++;if(onProg)onProg(n,items.length);
    });
    return {count:items.length,errs:errs};
  }

  /* ───────── 저장 직후 자동 반영 (fc.html 이 부름) ───────── */
  var _saveT=null;
  window.mjdOnSave=function(){
    if(!isOn())return;
    clearTimeout(_saveT);
    _saveT=setTimeout(function(){syncAll(customersNow()).then(function(){if(ui.open)renderMain();}).catch(function(e){try{console.warn('[MyJai 자료실] 자동 반영 지연',e&&e.message);}catch(_e){}});},2500);
  };

  /* ───────── 화면 ───────── */
  var ui={open:false,cid:null,q:'',more:100,kind:'',busy:false};
  var CSS='#mjdOv{position:fixed;inset:0;z-index:9700;background:#F4F6FA;display:flex;flex-direction:column;font-family:inherit;color:#1F2937}'
    +'#mjdOv *{box-sizing:border-box}'
    +'#mjdOv .mjd-top{background:#15294A;color:#fff;display:flex;align-items:center;gap:10px;padding:12px max(16px,env(safe-area-inset-left));padding-top:calc(12px + env(safe-area-inset-top,0px))}'
    +'#mjdOv .mjd-top b{font-size:16px;flex:1;min-width:0}'
    +'#mjdOv .mjd-x{border:0;background:rgba(255,255,255,.14);color:#fff;border-radius:9px;padding:7px 12px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer}'
    +'#mjdOv .mjd-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}'
    +'#mjdOv .mjd-in{max-width:760px;margin:0 auto;padding:14px 16px 40px}'
    +'#mjdOv .mjd-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:14px}'
    +'#mjdOv .mjd-step{background:#fff;border:1px solid #DDE3EC;border-radius:10px;padding:8px 6px;text-align:center;font-size:12px;font-weight:700;color:#8A93A8;min-width:0}'
    +'#mjdOv .mjd-step.on{border-color:#C9A96E;color:#15294A;background:#FFF8E7}'
    +'#mjdOv .mjd-step.ok{border-color:#9BC9A8;color:#1F7A3E;background:#EEF8F1}'
    +'#mjdOv .mjd-card{background:#fff;border:1px solid #DDE3EC;border-radius:14px;padding:16px;margin-bottom:12px}'
    +'#mjdOv .mjd-h{font-size:16px;font-weight:800;color:#15294A;margin:0 0 6px}'
    +'#mjdOv .mjd-p{font-size:13.5px;line-height:1.7;color:#4B5563;margin:0}'
    +'#mjdOv .mjd-ul{margin:10px 0 0;padding-left:18px;font-size:13px;line-height:1.75;color:#374151}'
    +'#mjdOv .mjd-btn{display:block;width:100%;border:0;border-radius:12px;padding:14px 0;font-size:15px;font-weight:800;font-family:inherit;cursor:pointer;background:#15294A;color:#fff}'
    +'#mjdOv .mjd-btn:disabled{opacity:.5;cursor:default}'
    +'#mjdOv .mjd-btn.gold{background:#C9A96E;color:#15294A}'
    +'#mjdOv .mjd-btn.line{background:#fff;color:#15294A;border:1.5px solid #15294A}'
    +'#mjdOv .mjd-row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}'
    +'#mjdOv .mjd-ck{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;font-weight:700;color:#15294A;margin:14px 0 12px;cursor:pointer}'
    +'#mjdOv .mjd-ck input{width:18px;height:18px;margin-top:2px;flex-shrink:0}'
    +'#mjdOv .mjd-bar{height:10px;background:#E5E9F1;border-radius:6px;overflow:hidden;margin:12px 0 6px}#mjdOv .mjd-bar i{display:block;height:100%;width:0;background:#C9A96E;transition:width .3s}'
    +'#mjdOv .mjd-srch{width:100%;border:1px solid #CDD5E1;border-radius:11px;padding:11px 12px;font-size:14px;font-family:inherit;margin:12px 0 8px;background:#fff}'
    +'#mjdOv .mjd-li{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #E3E8F0;border-radius:11px;padding:11px 12px;margin-bottom:6px;cursor:pointer;width:100%;text-align:left;font-family:inherit}'
    +'#mjdOv .mjd-li .nm{font-size:14.5px;font-weight:800;color:#15294A;flex-shrink:0}'
    +'#mjdOv .mjd-li .sub{font-size:12px;color:#6B7280;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'#mjdOv .mjd-li .ok{font-size:11px;color:#1F7A3E;font-weight:700;flex-shrink:0}'
    +'#mjdOv .mjd-kinds{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:10px 0}'
    +'#mjdOv .mjd-kinds button small{display:block;font-size:10.5px;font-weight:600;color:#8A93A8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'#mjdOv .mjd-kinds button.on small{color:#C9D3E3}'
    +'#mjdOv .mjd-guide{display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#F4F7FB;border:1px solid #DDE3EC;border-radius:11px;padding:10px 12px;margin:10px 0 0;font-size:12.5px;font-weight:700;color:#475569}'
    +'#mjdOv .mjd-guide b{color:#15294A}#mjdOv .mjd-guide i{font-style:normal;color:#A0A8B8}'
    +'#mjdOv .mjd-li .go{font-size:12px;font-weight:800;color:#fff;background:#15294A;border-radius:8px;padding:5px 9px;flex-shrink:0;white-space:nowrap}'
    +'#mjdOv .mjd-who{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#15294A;color:#fff;border-radius:14px;padding:14px 16px;margin-bottom:12px}'
    +'#mjdOv .mjd-who .nm{font-size:18px;font-weight:800;min-width:0}#mjdOv .mjd-who .sb{font-size:12px;color:#C9D3E3;flex:1;min-width:0}'
    +'#mjdOv .mjd-who button{border:1px solid #C9A96E;background:transparent;color:#F3D58F;border-radius:9px;padding:7px 11px;font-size:12.5px;font-weight:800;font-family:inherit;cursor:pointer;flex-shrink:0}'
    +'#mjdOv .mjd-sth{font-size:13px;font-weight:800;color:#15294A;margin:14px 0 0}'
    +'#mjdOv .mjd-drop.lock{border-color:#DDE3EC;background:#F7F8FA;color:#9AA3B5;cursor:not-allowed}'
    +'#mjdOv .mjd-kinds button{border:1.5px solid #DDE3EC;background:#fff;border-radius:10px;padding:9px 2px;font-size:12px;font-weight:700;color:#4B5563;font-family:inherit;cursor:pointer;min-width:0}'
    +'#mjdOv .mjd-kinds button.on{border-color:#15294A;background:#15294A;color:#fff}'
    +'#mjdOv .mjd-inp{width:100%;border:1px solid #CDD5E1;border-radius:10px;padding:10px 11px;font-size:14px;font-family:inherit;background:#fff;min-width:0}'
    +'#mjdOv .mjd-lab{font-size:12px;font-weight:700;color:#6B7280;margin:8px 0 4px;display:block}'
    +'#mjdOv .mjd-drop{border:2px dashed #C9A96E;background:#FFFCF5;border-radius:14px;padding:22px 12px;text-align:center;font-size:14px;font-weight:700;color:#8A6D2F;cursor:pointer;margin-top:12px}'
    +'#mjdOv .mjd-drop.over{background:#FFF3D6}'
    +'#mjdOv .mjd-file{display:flex;gap:8px;align-items:center;font-size:13px;padding:8px 0;border-bottom:1px solid #EEF1F5;min-width:0}'
    +'#mjdOv .mjd-file a{color:#1B3A5C;font-weight:700;text-decoration:none;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'#mjdOv .mjd-q{display:flex;gap:8px;align-items:center;background:#F7F8FB;border-radius:10px;padding:9px 10px;margin-top:6px}'
    +'#mjdOv .mjd-q span{flex:1;min-width:0;font-size:13px;font-weight:700;color:#15294A;line-height:1.5}'
    +'#mjdOv .mjd-q button{border:1px solid #1B3A5C;background:#fff;color:#1B3A5C;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:700;font-family:inherit;cursor:pointer;flex-shrink:0}'
    +'#mjdOv .mjd-link{border:0;background:none;color:#8A93A8;font-size:12px;text-decoration:underline;font-family:inherit;cursor:pointer;padding:6px 0}'
    +'#mjdOv .mjd-acc{font-size:12px;color:#6B7280;margin:4px 0 0}'
    +'#mjdOv .mjd-err{font-size:12.5px;color:#B3261E;margin-top:8px;line-height:1.6}'
    +'#mjdBack{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:9690;border:0;border-radius:24px;background:#15294A;color:#fff;padding:12px 20px;font-size:14px;font-weight:800;font-family:inherit;box-shadow:0 6px 20px rgba(0,0,0,.3);cursor:pointer}'
    +'@media(max-width:420px){#mjdOv .mjd-kinds{grid-template-columns:repeat(2,minmax(0,1fr))}#mjdOv .mjd-row2{grid-template-columns:minmax(0,1fr)}}';
  function css(){if($('mjdCss'))return;var s=document.createElement('style');s.id='mjdCss';s.textContent=CSS;document.head.appendChild(s);}

  function shell(){
    css();
    var ov=$('mjdOv');
    if(!ov){
      ov=document.createElement('div');ov.id='mjdOv';
      ov.innerHTML='<div class="mjd-top"><b>📂 MyJai 고객 자료실</b><button type="button" class="mjd-x" id="mjdClose">닫기</button></div>'
        +'<div class="mjd-body"><div class="mjd-in" id="mjdIn"></div></div>';
      document.body.appendChild(ov);
      $('mjdClose').onclick=close;
    }
    ov.style.display='flex';ui.open=true;
    var bk=$('mjdBack');if(bk)bk.remove();
    return $('mjdIn');
  }
  function close(){var ov=$('mjdOv');if(ov)ov.style.display='none';ui.open=false;}
  function renderSoon(){
    var b=shell();
    b.innerHTML='<div class="mjd-card" style="text-align:center;padding:28px 18px"><p style="font-size:34px;margin:0">📁</p>'
      +'<p class="mjd-h" style="margin-top:8px">MyJai 고객 자료실은 1월 초에 열려요</p>'
      +'<p class="mjd-p">그때 고객 등록과 증권·재무자료 올리기를 여기서 하실 수 있어요.<br>지금은 고객입력 화면과 📎 파일 첨부를 그대로 이용해 주세요.</p>'
      +'<button type="button" class="mjd-btn" id="mjdSoonX" style="margin-top:14px">닫기</button></div>';
    $('mjdSoonX').onclick=close;
  }
  function steps(n){
    var t=['① 구글 연결','② 고객 자료','③ MyJai 쓰기'];
    return '<div class="mjd-steps">'+t.map(function(x,i){return '<div class="mjd-step '+(i<n?'ok':(i===n?'on':''))+'">'+(i<n?'✓ ':'')+x+'</div>';}).join('')+'</div>';
  }

  /* ① 동의 */
  function renderConsent(){
    var b=shell();
    b.innerHTML=steps(0)
      +'<div class="mjd-card"><p class="mjd-h">고객 자료 저장 안내</p>'
      +'<p class="mjd-p">올리시는 파일은 <b>갖고 계신 그대로 회원님 본인의 구글 드라이브</b>(「자비아 고객자료」 폴더)에 저장됩니다. 자비아 서버에는 보관되지 않습니다.</p>'
      +'<ul class="mjd-ul"><li>MyJai(Claude)가 이 폴더의 자료를 읽고 미팅 준비·보장 분석에 활용합니다.</li>'
      +'<li>고객의 개인정보 수집·AI 활용 동의를 받은 자료만 올려 주세요.</li>'
      +'<li>드라이브에 저장된 자료의 관리 책임은 회원님께 있습니다.</li>'
      +'<li>엑셀·워드·파워포인트는 MyJai가 잘 읽을 수 있도록 구글 문서 형식으로 함께 저장됩니다.</li></ul>'
      +'<label class="mjd-ck"><input type="checkbox" id="mjdAgree">위 내용을 확인했고 동의합니다</label>'
      +'<button type="button" class="mjd-btn gold" id="mjdStart" disabled>동의하고 시작하기</button>'
      +'<div class="mjd-err" id="mjdErr"></div></div>'
      +'<p class="mjd-acc">이용약관 제29조의3 · 개인정보처리방침 제16조</p>';
    $('mjdAgree').onchange=function(){$('mjdStart').disabled=!this.checked;};
    $('mjdStart').onclick=startConnect;
  }
  function startConnect(){
    var bt=$('mjdStart');if(bt){bt.disabled=true;bt.textContent='구글 연결 확인 중…';}
    var go=function(){agreeAndSync();};
    if(!window.mpcDriveGate){go();return;}
    window.mpcDriveGate(true).then(function(r){
      if(r==='ok'){go();return;}
      if(bt){bt.disabled=false;bt.textContent='동의하고 시작하기';}
      if(window.mpcGateOpen)window.mpcGateOpen(r,go,startConnect);
      else{var er=$('mjdErr');if(er)er.textContent='구글 드라이브 연결이 필요해요. 잠시 뒤 다시 눌러 주세요.';}
    },function(){if(bt){bt.disabled=false;bt.textContent='동의하고 시작하기';}});
  }
  async function agreeAndSync(){
    try{if(window.__mjdConsent&&window.__mjdConsent.set)await window.__mjdConsent.set({on:true,ver:VER,agree:true});}
    catch(e){var er=$('mjdErr');if(er)er.textContent='동의 기록을 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';var bt=$('mjdStart');if(bt){bt.disabled=false;bt.textContent='동의하고 시작하기';}return;}
    lsSet('on',true);
    firstSync();
  }
  /* 처음 한 번 — 기존 고객 복사 */
  /* ★ 다른 기기(휴대폰 등)에서 처음 열 때 — 드라이브에 고객 폴더가 이미 대부분 있으면 첫 준비(전체 맞추기) 화면 없이 바로 목록으로.
     빠진 고객은 목록 화면이 뒤에서 조용히 맞춘다(renderMain 의 10분 주기 동기화) */
  async function alreadyReady(){
    try{
      var b=shell();b.innerHTML='<p class="mjd-acc" style="text-align:center;padding:40px 0">구글 드라이브의 고객 폴더를 확인하고 있어요…</p>';
      var list=await ensureCustomers();if(!list.length)return false;
      var root=await ensureRoot(),m=await loadMap(root);
      var n=Object.keys(m).filter(function(k){return k!=='__root';}).length;
      if(n>=Math.floor(list.length*0.9)){lsSet('first',Date.now());renderMain();return true;}
    }catch(e){}
    return false;
  }
  async function firstSync(){
    var b=shell();
    b.innerHTML=steps(1)+'<div class="mjd-card"><p class="mjd-h" id="mjdPT">등록된 고객을 MyJai용으로 준비하고 있어요</p>'
      +'<p class="mjd-p" id="mjdPS">잠시만 기다려 주세요. 창을 닫아도 다음에 이어서 진행됩니다.</p>'
      +'<div class="mjd-bar"><i id="mjdPB"></i></div><p class="mjd-acc" id="mjdPN"></p></div>';
    var setP=function(t,a,n,sub){var e=$('mjdPT');if(e&&t)e.textContent=t;var s=$('mjdPS');if(s&&sub)s.textContent=sub;var p=$('mjdPB');if(p)p.style.width=(n?Math.round(a/n*100):0)+'%';var c=$('mjdPN');if(c)c.textContent=n?(a+' / '+n):'';};
    try{
      var list=await ensureCustomers();
      setP('고객 목록을 준비하고 있어요',0,list.length);
      var r=await syncAll(list,function(a,n){setP('구글 드라이브에 고객별 폴더를 만드는 중',a,n,'처음 한 번만 해요. 창을 닫아도 다음에 이어서 진행됩니다.');});
      var errN=(r&&r.errs)||0;
      if(r&&r.queued){await waitFor(function(){return !S.busy;},120000);}
      var c=await copyAttachments(list,function(a,n){setP('기존 첨부 파일 복사 중',a,n,'신분증·건강 서류처럼 민감한 파일은 복사하지 않아요.');});
      errN+=c.errs||0;
      var tries=lsGet('firstTry',0)+1;lsSet('firstTry',tries);
      if(!errN||tries>=3)lsSet('first',Date.now());   /* 실패가 남으면 다음에 열 때 이어서(최대 3번) */
      toast(errN?('대부분 준비됐어요 — '+errN+'건은 다음에 열 때 자동으로 다시 시도해요'):('준비 끝! 고객 '+list.length+'명'+(c.count?(', 첨부 '+c.count+'건'):'')+'이 MyJai에 연결됐어요'));
      if(errN){S.map=null;lsSet('last',0);}
      renderMain();
    }catch(e){
      var s=$('mjdPS');if(s)s.innerHTML='잠시 연결이 원활하지 않아요. <button type="button" class="mjd-link" id="mjdRetry">다시 시도</button>';
      var rt=$('mjdRetry');if(rt)rt.onclick=firstSync;
    }
  }

  /* ② 메인 */
  function exName(list){var c=(list||[]).find(function(x){return x&&x.name;});return c?c.name:'김민수';}
  function claudeCard(list){
    var n=exName(list),ex=list&&list.find(function(x){return x&&x.addr;}),dong='';
    if(ex){var m=String(ex.addr).match(/([가-힣0-9]+(동|읍|면))(\s|$)/);if(m)dong=m[1];}
    var qs=['마이자이, 오늘 미팅 준비해 줘','마이자이, '+n+' 고객 보장 분석해 줘',dong?('마이자이, 오늘 '+dong+' 가는데 그쪽 고객 알려 줘'):'마이자이, 연락한 지 오래된 고객 알려 줘'];
    return '<div class="mjd-card" style="border-color:#C9A96E;background:#FFFCF5"><p class="mjd-h">③ 이제 Claude에서 이렇게 말해 보세요</p>'
      +'<p class="mjd-p">Claude에 MyJai와 구글 드라이브를 연결해 두면, 말 한마디로 고객 정보와 자료를 찾아 드려요.</p>'
      +qs.map(function(q,i){return '<div class="mjd-q"><span>“'+esc(q)+'”</span><button type="button" data-mjdq="'+i+'">복사</button></div>';}).join('')
      +'<a href="myjai-connect.html" target="_blank" rel="noopener" class="mjd-btn line" style="text-align:center;text-decoration:none;margin-top:12px">Claude 연결 안내 보기 ›</a></div>';
  }
  function wireQs(){
    Array.prototype.forEach.call(document.querySelectorAll('#mjdOv [data-mjdq]'),function(bt){
      bt.onclick=function(){
        var q=bt.parentNode.querySelector('span').textContent.replace(/^“|”$/g,'');
        var done=function(){bt.textContent='복사됨';setTimeout(function(){bt.textContent='복사';},1500);};
        try{if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(q).then(done,function(){fb();});}else fb();}catch(e){fb();}
        function fb(){try{var t=document.createElement('textarea');t.value=q;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();done();}catch(_e){toast('길게 눌러 직접 복사해 주세요');}}
      };
    });
  }
  /* 고객 목록 부분(검색 결과) — renderMain·검색에서 같이 씀 */
  function listPart(list,map){
    var q=ui.q.trim().toLowerCase();
    var hits=list.filter(function(c){return c&&c.name&&(!q||String(c.name).toLowerCase().indexOf(q)>=0||String(c.phone||'').replace(/-/g,'').indexOf(q.replace(/-/g,''))>=0||String(c.company||'').toLowerCase().indexOf(q)>=0);})
      .sort(function(a,b){return String(a.name).localeCompare(String(b.name),'ko');});
    var shown=hits.slice(0,ui.more);
    return '<div id="mjdList">'+(shown.length?shown.map(function(c){
          var e=map[c.id];var m=md(c);
          var sub=[m?(m.slice(0,2)+'.'+m.slice(2)):'',c.job||'',c.company||''].filter(Boolean).join(' · ');
          return '<button type="button" class="mjd-li" data-mjdc="'+esc(c.id)+'"><span class="nm">'+esc(c.name)+'</span><span class="sub">'+esc(sub)+'</span>'+'<span class="go">자료 올리기 ›</span></button>';
        }).join(''):'<p class="mjd-p" style="text-align:center;padding:18px 0">'+(q?'찾는 고객이 없어요':'아직 등록된 고객이 없어요 — [+ 고객 추가] 또는 엑셀 명단을 올려 주세요')+'</p>')+'</div>'
      +(hits.length>shown.length?'<button type="button" class="mjd-btn line" id="mjdMore" style="margin-top:6px">더 보기 ('+(hits.length-shown.length)+'명)</button>':'');
  }
  function wireList(list,map){
    var mo=$('mjdMore');if(mo)mo.onclick=function(){ui.more+=200;var w=$('mjdListWrap');if(w){w.innerHTML=listPart(list,map);wireList(list,map);}};
    Array.prototype.forEach.call(document.querySelectorAll('#mjdOv [data-mjdc]'),function(bt){bt.onclick=function(){openCust(bt.getAttribute('data-mjdc'));};});
  }
  async function renderMain(){
    var b=shell();var list=customersNow();
    if(!list.length)list=await ensureCustomers();
    var map=S.map||lsGet('map',{})||{};
    b.innerHTML=steps(list.length?2:1)
      +'<div class="mjd-card"><p class="mjd-h">② 고객 자료</p>'
      +'<p class="mjd-p">자료는 <b>고객별로</b> 올려요. 아래 목록에서 <b>고객을 먼저 고르세요.</b> 새 고객은 [+ 고객 추가], 여러 명은 엑셀 명단으로 올리면 고객관리·고객 지도에도 함께 반영됩니다.</p>'
      +'<div class="mjd-guide"><b>자료 올리기</b> ① 고객 고르기 <i>›</i> ② 자료 종류 고르기 <i>›</i> ③ 파일 올리기</div>'
      +'<div class="mjd-row2" style="margin-top:12px"><button type="button" class="mjd-btn" id="mjdAdd">+ 고객 추가</button><button type="button" class="mjd-btn line" id="mjdXls">📊 엑셀 명단 올리기</button></div>'
      +'<input class="mjd-srch" id="mjdSrch" type="search" placeholder="자료를 올릴 고객 찾기 (이름·회사·전화번호)" value="'+esc(ui.q)+'">'
      +'<div id="mjdListWrap">'+listPart(list,map)+'</div>'
      +'<p class="mjd-acc" style="margin-top:10px">전체 '+list.length+'명 · '+(S.busy?'반영 중…':('마지막 반영 '+(lsGet('last',0)?new Date(lsGet('last',0)).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'-')))+'</p></div>'
      +(list.length?claudeCard(list):'')
      +'<p class="mjd-acc" id="mjdAcc">'+(S.email?('연결된 구글 계정: '+esc(S.email)+' — Claude에도 같은 계정으로 드라이브를 연결해 주세요'):'')+'</p>'
      +'<p style="text-align:center;margin:8px 0 0"><button type="button" class="mjd-link" id="mjdRoot">내 드라이브에서 「자비아 고객자료」 열기</button> · <button type="button" class="mjd-link" id="mjdOff">MyJai 연결 끄기</button></p>';
    $('mjdAdd').onclick=function(){renderAdd();};
    $('mjdXls').onclick=openExcel;
    /* ★ 검색: 입력칸은 그대로 두고 목록만 다시 그림 — 한글 조합(ㅎ+ㅗ+ㅇ→홍)이 끊기지 않게 */
    var sr=$('mjdSrch');
    var upd=function(){ui.q=sr.value;ui.more=100;var w=$('mjdListWrap');if(w){w.innerHTML=listPart(list,map);wireList(list,map);}};
    sr.oninput=function(){clearTimeout(sr._t);sr._t=setTimeout(upd,200);};   /* 입력칸을 다시 그리지 않으므로 조합 중에도 그대로 검색 */
    sr.addEventListener('compositionend',function(){clearTimeout(sr._t);sr._t=setTimeout(upd,0);});
    wireList(list,map);
    $('mjdRoot').onclick=function(){ensureRoot().then(function(id){window.open('https://drive.google.com/drive/folders/'+id,'_blank','noopener');}).catch(function(){toast('잠시 뒤 다시 눌러 주세요');});};
    $('mjdOff').onclick=renderOff;
    wireQs();
    if(!S.email){dfetch('/drive/v3/about?fields=user(emailAddress)').then(function(r){return r.json();}).then(function(j){S.email=(j.user&&j.user.emailAddress)||'';var a=$('mjdAcc');if(a&&S.email)a.textContent='연결된 구글 계정: '+S.email+' — Claude에도 같은 계정으로 드라이브를 연결해 주세요';}).catch(function(){});}
  }

  /* 고객 추가 */
  function renderAdd(dupName){
    var b=shell();
    b.innerHTML=steps(1)+'<div class="mjd-card"><p class="mjd-h">+ 고객 추가</p><p class="mjd-p">이름만 넣어도 돼요. 생일을 넣으면 상령일·생일 알림도 챙겨 드려요.</p>'
      +'<label class="mjd-lab">이름 *</label><input class="mjd-inp" id="mjdNm" maxlength="30" value="'+esc(dupName||'')+'">'
      +'<label class="mjd-lab">생년월일</label><input class="mjd-inp" id="mjdBd" inputmode="numeric" placeholder="예: 19750312">'
      +'<p class="mjd-acc" style="margin:5px 0 0">🔒 자비아 서버에는 <b>월·일만</b> 저장돼요 (생일·상령일 알림용). 출생연도는 회원님 구글 드라이브에만 저장됩니다.</p>'
      +'<div style="background:#F4F7FB;border:1px solid #DDE3EC;border-radius:10px;padding:10px 12px;margin:12px 0 2px;font-size:12.5px;line-height:1.6;color:#475569">🔒 아래 연락처·주소 등은 <b>자비아 서버에 저장되지 않습니다.</b> 회원님 개인 구글 드라이브에 저장됩니다. (단체회원은 회사 계정 구글 드라이브에 저장)</div>'
      +'<label class="mjd-lab">연락처</label><input class="mjd-inp" id="mjdPh" inputmode="tel" placeholder="010-0000-0000">'
      +'<label class="mjd-lab">주소 (동 이름까지)</label><input class="mjd-inp" id="mjdAd" placeholder="예: 서울 서초구 방배동">'
      +'<div class="mjd-row2"><div><label class="mjd-lab">직업</label><input class="mjd-inp" id="mjdJb" maxlength="40"></div>'
      +'<div><label class="mjd-lab">회사</label><input class="mjd-inp" id="mjdCo" maxlength="60"></div></div>'
      +'<div class="mjd-err" id="mjdErr"></div>'
      +'<div class="mjd-row2" style="margin-top:14px"><button type="button" class="mjd-btn line" id="mjdCancel">취소</button><button type="button" class="mjd-btn" id="mjdSave">저장</button></div></div>';
    $('mjdCancel').onclick=renderMain;
    $('mjdSave').onclick=function(){saveNew(false);};
    setTimeout(function(){var n=$('mjdNm');if(n)n.focus();},50);
  }
  function normBirth(v){
    var s=String(v||'').replace(/[^0-9]/g,'');
    if(s.length===8){var y=+s.slice(0,4),m=+s.slice(4,6),d=+s.slice(6,8);if(y>1900&&y<=new Date().getFullYear()&&m>=1&&m<=12&&d>=1&&d<=31)return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);}
    if(s.length===6){var yy=+s.slice(0,2);var full=(yy>((new Date().getFullYear()%100))?'19':'20')+s;return normBirth(full);}
    return '';
  }
  function saveNew(allowDup){
    var nm=String(($('mjdNm')||{}).value||'').trim();
    var er=$('mjdErr');if(er)er.innerHTML='';
    if(!nm){if(er)er.textContent='이름을 입력해 주세요.';return;}
    var bdRaw=String(($('mjdBd')||{}).value||'').trim(),bd=normBirth(bdRaw);
    if(bdRaw&&!bd){if(er)er.textContent='생년월일은 19750312처럼 숫자 8자리로 넣어 주세요.';return;}
    if(!window.__vmCreateCustomer){if(er)er.textContent='고객 목록을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요.';return;}
    var sv=$('mjdSave');if(sv){sv.disabled=true;sv.textContent='저장 중…';}
    window.__vmCreateCustomer({name:nm,birthDate:bd,phone:($('mjdPh')||{}).value||'',addr:($('mjdAd')||{}).value||'',job:($('mjdJb')||{}).value||'',company:($('mjdCo')||{}).value||'',allowDup:!!allowDup},function(ok,msg){
      if(ok){toast(nm+' 님을 등록했어요');renderMain();return;}
      if(sv){sv.disabled=false;sv.textContent='저장';}
      if(!allowDup&&/이미 있어요/.test(String(msg||''))){
        if(er)er.innerHTML='같은 이름의 고객이 이미 있어요. <b>다른 분</b>이면 아래 버튼을 눌러 주세요.<br><button type="button" class="mjd-btn line" id="mjdDup" style="margin-top:8px">다른 분으로 등록</button>';
        var dp=$('mjdDup');if(dp)dp.onclick=function(){saveNew(true);};
      }else if(er)er.textContent=msg||'저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    });
  }

  /* 엑셀 명단 — 기존 엑셀 업로드(열 자동 맞춤·분석 화면·동명이인 확인)를 그대로 쓴다 */
  function openExcel(){
    if(!window.__mpcExcelOpen){toast('고객 목록을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요');return;}
    close();
    var bk=document.createElement('button');bk.type='button';bk.id='mjdBack';bk.textContent='← MyJai 고객 자료실로 돌아가기';
    bk.onclick=function(){bk.remove();mjdOpen();};
    document.body.appendChild(bk);
    try{window.__mpcExcelOpen();}catch(e){toast('엑셀 올리기를 열지 못했어요');}
  }

  /* 고객 한 명 — 자료 올리기 */
  async function openCust(cid){
    ui.cid=cid;
    var c=customersNow().find(function(x){return x&&x.id===cid;});
    if(!c){renderMain();return;}
    var b=shell();
    var map=S.map||lsGet('map',{})||{};var e=map[cid];
    ui.kind='';   /* 고객마다 종류를 새로 고르게 — 미리 눌려 있으면 대부분 한 종류로 들어감 */
    var _m=md(c),_sb=[_m?(_m.slice(0,2)+'.'+_m.slice(2)):'',c.job||'',c.company||''].filter(Boolean).join(' · ');
    b.innerHTML=steps(1)
      +'<div class="mjd-who"><span>📁</span><span class="nm">'+esc(c.name)+' 고객</span><span class="sb">'+esc(_sb)+'</span><button type="button" id="mjdBackList">고객 바꾸기</button></div>'
      +'<div class="mjd-card"><p class="mjd-h">'+esc(c.name)+' 고객 자료 올리기</p>'
      +'<p class="mjd-p">파일 이름과 폴더는 자비아가 알아서 정리해요. 주민번호 뒷자리는 가리고 올려 주세요.</p>'
      +'<p class="mjd-sth">① 자료 종류를 고르세요</p>'
      +'<div class="mjd-kinds" id="mjdKinds">'+KINDS.map(function(k){return '<button type="button" data-k="'+k.k+'">'+k.ic+' '+k.l+'<small>'+esc(k.tip||'')+'</small></button>';}).join('')+'</div>'
      +'<p class="mjd-sth">② 날짜·메모를 확인하고 파일을 올리세요</p>'
      +'<div class="mjd-row2"><div><label class="mjd-lab">날짜</label><input class="mjd-inp" type="date" id="mjdDt" value="'+today()+'"></div>'
      +'<div id="mjdOrgW"><label class="mjd-lab" id="mjdOrgL">보험사</label><input class="mjd-inp" id="mjdOrg" maxlength="30"></div></div>'
      +'<label class="mjd-lab">짧은 메모 (선택)</label><input class="mjd-inp" id="mjdMemo" maxlength="40" placeholder="예: 종신보험 리모델링 전">'
      +'<div class="mjd-drop" id="mjdDrop">📎 여기를 눌러 파일 고르기<br><span style="font-size:12px;font-weight:600;color:#9A8350">또는 파일을 끌어다 놓으세요 · PDF·사진·엑셀·워드·파워포인트</span></div>'
      +'<input type="file" id="mjdFile" multiple style="display:none">'
      +'<div id="mjdUp"></div></div>'
      +'<div class="mjd-card"><p class="mjd-h" style="font-size:14px">올린 자료</p><div id="mjdFiles"><p class="mjd-acc">불러오는 중…</p></div>'
      +(e&&e.card?'<p style="margin:10px 0 0"><a class="mjd-link" style="color:#1B3A5C" target="_blank" rel="noopener" href="https://docs.google.com/document/d/'+esc(e.card)+'/edit">고객카드 열기 ›</a></p>':'')+'</div>';
    $('mjdBackList').onclick=function(){ui.cid=null;renderMain();};
    var setKind=function(k){ui.kind=k;Array.prototype.forEach.call(document.querySelectorAll('#mjdKinds button'),function(x){x.classList.toggle('on',x.getAttribute('data-k')===k);});
      var o=KIND[k]||{};var w=$('mjdOrgW');if(w)w.style.visibility=o.org?'visible':'hidden';var l=$('mjdOrgL');if(l)l.textContent=o.org||'';var i=$('mjdOrg');if(i)i.placeholder=o.orgPh||'';
      var d=$('mjdDrop');if(d){d.classList.toggle('lock',!o.k);d.innerHTML=o.k?('📎 여기를 눌러 <b>'+esc(o.l)+'</b> 파일 고르기<br><span style="font-size:12px;font-weight:600;color:#9A8350">또는 파일을 끌어다 놓으세요 · PDF·사진·엑셀·워드·파워포인트</span>'):'👆 먼저 위에서 자료 종류를 골라 주세요';}};
    Array.prototype.forEach.call(document.querySelectorAll('#mjdKinds button'),function(x){x.onclick=function(){setKind(x.getAttribute('data-k'));};});
    setKind(ui.kind);
    var fi=$('mjdFile'),dr=$('mjdDrop');
    dr.onclick=function(){if(!ui.kind){toast('먼저 자료 종류를 골라 주세요');return;}fi.click();};
    fi.onchange=function(){if(fi.files&&fi.files.length)uploadFiles(c,Array.prototype.slice.call(fi.files));fi.value='';};
    dr.ondragover=function(ev){ev.preventDefault();dr.classList.add('over');};
    dr.ondragleave=function(){dr.classList.remove('over');};
    dr.ondrop=function(ev){ev.preventDefault();dr.classList.remove('over');if(!ui.kind){toast('먼저 자료 종류를 골라 주세요');return;}var fs=ev.dataTransfer&&ev.dataTransfer.files;if(fs&&fs.length)uploadFiles(c,Array.prototype.slice.call(fs));};
    loadFiles(cid);
  }
  function mkName(kind,date,org,memo,orig,conv){
    var base=String(orig).replace(/\.[^.]+$/,''),ext=conv?'':((String(orig).match(/\.[^.]+$/)||[''])[0]);
    var y=String(date||today()).slice(0,4),ymd=String(date||today()).replace(/-/g,'');
    var m=clean(memo,40)||clean(base,60)||'자료';
    if(kind==='policy')return y+'_'+(clean(org,30)?clean(org,30)+'_':'')+m+ext;
    if(kind==='fin')return y+'_'+m+(clean(org,30)?'_'+clean(org,30):'')+ext;
    return ymd+'_'+KIND[kind].l+'_'+m+ext;
  }
  async function ensureCustFolder(c){
    var root=await ensureRoot(),map=await loadMap(root);
    if(!map[c.id]||!map[c.id].f){await syncOne(c,map,root);lsSet('map',map);}
    return map[c.id];
  }
  async function uploadFiles(c,files){
    var box=$('mjdUp');if(!box)return;
    var kind=ui.kind;if(!kind||!KIND[kind]){toast('먼저 자료 종류를 골라 주세요');return;}
    var date=($('mjdDt')||{}).value||today(),org=($('mjdOrg')||{}).value||'',memo=($('mjdMemo')||{}).value||'';
    for(var i=0;i<files.length;i++){
      var f=files[i],line=document.createElement('div');line.className='mjd-file';
      line.innerHTML='<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(f.name)+'</span><b class="st" style="flex-shrink:0;font-size:12px;color:#8A6D2F">올리는 중…</b>';
      box.appendChild(line);var st=line.querySelector('.st');
      if(isHwp(f.name)){st.textContent='한글 파일은 PDF로 저장해서 올려 주세요';st.style.color='#B3261E';continue;}
      if(f.size>MAX_BYTES){st.textContent='100MB까지 올릴 수 있어요';st.style.color='#B3261E';continue;}
      try{
        await ensureCustFolder(c);
        var sub=await ensureSub(c.id,kind),conv=convOf(f.name);
        await upload({name:mkName(kind,date,org,(files.length>1?'':memo),f.name,conv),mimeType:conv||undefined,parents:[sub],
          appProperties:{jvRole:'file',jvCid:c.id,jvKind:kind}},f,mimeOf(f.name,f.type));
        st.textContent='✓ 저장됐어요';st.style.color='#1F7A3E';
      }catch(e){st.textContent='잠시 뒤 다시 올려 주세요';st.style.color='#B3261E';}
    }
    var mm=$('mjdMemo');if(mm)mm.value='';
    loadFiles(c.id);
  }
  async function loadFiles(cid){
    var box=$('mjdFiles');if(!box)return;
    try{
      var fs=await dlist(prop('jvCid',cid)+' and '+prop('jvRole','file'),'id,name,webViewLink,createdTime,appProperties','createdTime desc');
      if(ui.cid!==cid)return;
      box.innerHTML=fs.length?fs.slice(0,30).map(function(f){var k=KIND[(f.appProperties||{}).jvKind]||null;
        return '<div class="mjd-file"><span style="flex-shrink:0">'+(k?k.ic:'📎')+'</span><a href="'+esc(f.webViewLink||'#')+'" target="_blank" rel="noopener">'+esc(f.name)+'</a></div>';}).join('')
        :'<p class="mjd-acc">아직 올린 자료가 없어요.</p>';
    }catch(e){box.innerHTML='<p class="mjd-acc">목록을 불러오지 못했어요.</p>';}
  }

  /* 연결 끄기 */
  function renderOff(){
    var b=shell();
    b.innerHTML='<div class="mjd-card"><p class="mjd-h">MyJai 연결을 끌까요?</p>'
      +'<p class="mjd-p">끄면 앞으로 등록·수정하는 고객이 「자비아 고객자료」 폴더에 반영되지 않아요. 이미 만들어진 폴더와 파일은 회원님 드라이브에 그대로 남아요.</p>'
      +'<div class="mjd-row2" style="margin-top:14px"><button type="button" class="mjd-btn line" id="mjdNo">취소</button><button type="button" class="mjd-btn" id="mjdYes">연결 끄기</button></div></div>';
    $('mjdNo').onclick=renderMain;
    $('mjdYes').onclick=async function(){
      try{if(window.__mjdConsent&&window.__mjdConsent.set)await window.__mjdConsent.set({on:false});}catch(e){}
      lsSet('on',false);toast('MyJai 연결을 껐어요');close();
    };
  }

  /* ───────── 열기 ───────── */
  async function mjdOpen(opt){
    opt=opt||{};
    if(!allowed()){
      await waitFor(function(){return window.__ccOwnerView===true&&!!orgInfo();},6000);
      if(soon()){renderSoon();return;}
      if(!allowed()){toast('MyJai 고객 자료실은 준비 중이에요');return;}
    }
    shell().innerHTML='<p class="mjd-acc" style="text-align:center;padding:40px 0">불러오는 중…</p>';
    await waitFor(function(){return window.ccStorage&&window.__mpcEnsureCustomers;},10000);
    if(!lsGet('on',false)){
      try{var c=window.__mjdConsent&&window.__mjdConsent.get?await window.__mjdConsent.get():null;if(c&&c.on===true&&(c.ver||0)>=VER)lsSet('on',true);}catch(e){}
    }
    if(!lsGet('on',false)){renderConsent();return;}
    if(!lsGet('first',0)){if(await alreadyReady())return;firstSync();return;}
    if(opt.cid){openCust(opt.cid);return;}
    renderMain();
    if(!S.busy&&Date.now()-lsGet('last',0)>10*60*1000){ensureCustomers().then(function(l){return l.length?syncAll(l):null;}).then(function(){if(ui.open&&!ui.cid)renderMain();}).catch(function(){});}
  }
  window.mjdOpen=mjdOpen;

  /* 기존 고객입력 화면의 안내 띠 */
  window.mjdBannerHtml=function(){
    if(soon())return '<div style="background:#F4F7FB;border:1px solid #DDE3EC;border-radius:11px;padding:10px 12px;margin-bottom:10px;font-size:12.5px;line-height:1.6;color:#475569">📁 <b style="color:#15294A">MyJai 고객 자료실</b> — '+SOON_TXT+'이에요. 조금만 기다려 주세요.</div>';
    if(!allowed())return '';
    if(isOn())return '<div style="background:#EEF8F1;border:1px solid #9BC9A8;border-radius:11px;padding:10px 12px;margin-bottom:10px;font-size:12.5px;line-height:1.6;color:#1F5133">✅ 여기서 등록해도 MyJai에 자동으로 연결돼요. 증권 등 자료 파일은 <button type="button" onclick="window.mjdOpen()" style="border:0;background:none;padding:0;color:#15294A;font-weight:800;text-decoration:underline;font-size:12.5px;font-family:inherit;cursor:pointer">MyJai 고객 자료실</button>에서 올려 주세요.</div>';
    return '<div style="background:#FFF8E7;border:1.5px solid #E0C36B;border-radius:12px;padding:12px 13px;margin-bottom:10px">'
      +'<b style="display:block;font-size:13.5px;color:#15294A">🤖 이제 고객 등록은 「MyJai 고객 자료실」에서 하세요</b>'
      +'<div style="font-size:12.5px;color:#5C6678;line-height:1.6;margin-top:4px">등록한 고객과 자료를 MyJai가 바로 알고, 「마이자이, 김민수 대표 증권 분석해 줘」처럼 말만 하면 찾아 드려요.</div>'
      +'<button type="button" onclick="window.mjdOpen()" style="margin-top:9px;width:100%;border:0;border-radius:10px;background:#15294A;color:#fff;padding:11px 0;font-size:13.5px;font-weight:800;font-family:inherit;cursor:pointer">MyJai 고객 자료실로 가기 ›</button></div>';
  };
  /* 고객 상세 「📎 파일 첨부」 — 연결을 켠 회원은 자료실로 */
  window.mjdAttachHook=function(cid){
    if(!isOn()||!cid)return false;
    mjdOpen({cid:cid});return true;
  };

  window.MJD={open:mjdOpen,sync:function(){return isOn()?syncAll(customersNow()):Promise.resolve(null);},isOn:isOn,allowed:allowed};
})();
