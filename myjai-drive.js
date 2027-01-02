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
  var PILOT=[];   /* ★ [2026-12-10] 전체 오픈 */
  var LAB=Date.now()<Date.parse('2026-12-24T00:00:00+09:00');   /* 12/24(약관 시행) 전까지 「실험실」 안내 — 그 뒤 자동으로 사라짐 */
  var ROOT_NAME='자비아 고객자료', SHEET_NAME='고객명단', PEND_NAME='_정리 대기';
  var API='https://www.googleapis.com';
  var G={FOLDER:'application/vnd.google-apps.folder',DOC:'application/vnd.google-apps.document',SHEET:'application/vnd.google-apps.spreadsheet',SLIDE:'application/vnd.google-apps.presentation'};
  var KINDS=[
    /* ★ [2026-12-09] 보험·재무 상담 기준 9종 — 폴더는 jvSub(k)로 찾으므로 이미 만든 폴더 이름은 그대로 둬도 됨 */
    {k:'policy',  n:'2_보험증권',     l:'보험증권',     ic:'📄', org:'보험사',   orgPh:'예: 삼성생명', tip:'증권·보장 내역'},
    {k:'terms',   n:'9_보험약관',     l:'약관',         ic:'📘', org:'보험사',   orgPh:'예: 삼성생명', tip:'보험 약관·특약 약관'},
    {k:'claim',   n:'6_가입·청구서류', l:'가입·청구 서류', ic:'🧾', org:'보험사',   orgPh:'예: 삼성생명', tip:'청약서·상품설명서·청구서'},
    {k:'fin',     n:'3_재무자료',     l:'재무리포트·세무', ic:'📊', org:'회사·기관', orgPh:'예: 한빛정밀', tip:'재무제표·크레탑·나이스·세무신고',
     docs:['재무제표','크레탑','나이스 리포트','세무신고서','직접 입력']},
    {k:'corp',    n:'7_법인서류',     l:'법인 서류',     ic:'🏢', org:'회사명',   orgPh:'예: 한빛정밀', tip:'등기부·정관·주주명부'},
    {k:'asset',   n:'8_자산·부동산',   l:'자산·부동산',   ic:'🏠', org:'',        orgPh:'',          tip:'부동산·자산 현황·대출'},
    {k:'consult', n:'4_상담기록',     l:'상담기록',     ic:'📝', org:'',        orgPh:'',          tip:'상담 메모·녹취 정리'},
    {k:'proposal',n:'5_제안서',       l:'제안서',       ic:'📑', org:'',        orgPh:'',          tip:'보낸 제안·분석'},
    {k:'info',    n:'1_기본정보',     l:'기타',         ic:'📁', org:'',        orgPh:'',          tip:'그 밖의 자료'}
  ];
  var KIND={};KINDS.forEach(function(x){KIND[x.k]=x;});
  /* ★ 분야별 — MyJai 가 이 자료로 하는 일(한 줄)·올린 뒤 Claude 에 할 말 */
  var KHINT={policy:['보장이 겹치거나 빈 곳, 갱신 보험료가 오르는 시점을 짚어 드려요','{c} 고객 보장 분석해 줘'],terms:['면책·감액 기간 같은 보장 조건을 약관 조항으로 짚어 드려요','{c} 고객 약관에서 면책·감액 조건 짚어 줘'],claim:['청구 누락이나 빠진 서류를 챙겨 드려요','{c} 고객 가입·청구 서류 정리해 줘'],fin:['재무 흐름과 가지급금·이익잉여금 같은 영업 포인트, 첫마디 화법까지 뽑아 드려요','{o} 재무 분석하고 영업 포인트 뽑아 줘'],corp:['주주 구성·정관에서 승계·퇴직금 준비 포인트를 찾아 드려요','{o} 정관·주주 구성 점검 포인트 알려 줘'],asset:['부동산·대출 현황으로 상속·증여 검토 포인트를 짚어 드려요','{c} 고객 자산 현황으로 상속 검토 포인트 짚어 줘'],consult:['다음 미팅 브리핑에 지난 상담 내용을 그대로 이어 드려요','{c} 고객 다음 미팅 준비해 줘'],proposal:['지난 제안을 기억하고 바뀐 상황에 맞춰 보완안을 만들어 드려요','{c} 고객 지난 제안서 보완안 만들어 줘'],info:['고객카드와 함께 상담 준비 때 참고해 드려요','{c} 고객 자료 정리해서 상담 준비해 줘']};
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
  /* ★ [2026-12-23] 회사 드라이브 구성원(서버 판단 orgDrive) — 자료실을 회사 드라이브 본인 폴더로 연다(「1월 초 오픈」 안내 대신).
     드라이브 요청은 고객입력(fc.html)의 저장 모듈이 서버를 거쳐 회사 드라이브로 돌린다 — 이 파일의 요청 코드는 그대로 */
  function orgMem(){try{var o=window.ccStorage&&window.ccStorage.orgNow&&window.ccStorage.orgNow();return o&&o.member?o:null;}catch(e){return null;}}
  function isExcel(){if(orgMem())return false;var o=orgInfo();if(!o)return true;return o.pol==='excel'||/엑셀/.test(o.std||'')||/엑셀/.test(o.co||'');}
  function allowed(){return isOwner()&&pilotOk()&&!isExcel();}
  function soon(){var o=orgInfo();return isOwner()&&pilotOk()&&!!o&&isExcel();}
  var SOON_TXT='1월 초 오픈 예정';
  function lsKey(k){var o=orgMem();return 'mjd_'+k+'_'+(o?'org'+String(o.fid||'')+'_':'')+vault();}   /* ★ [2026-12-24] 개인 드라이브 때의 폴더 번호를 회사 드라이브에서 쓰지 않게 칸을 따로 */
  function lsGet(k,d){try{var v=localStorage.getItem(lsKey(k));return v==null?d:JSON.parse(v);}catch(e){return d;}}
  function lsSet(k,v){try{localStorage.setItem(lsKey(k),JSON.stringify(v));}catch(e){}}
  function onK(){return orgMem()?'on4':'on';}   /* ★ [2026-12-26] 회사 구성원은 회사 저장(약관 제29조의4) 동의를 따로 — 예전 문구(본인 드라이브)로 받은 동의를 쓰지 않음 */
  function isOn(){return allowed()&&lsGet(onK(),false)===true;}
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
      if(r.status===401&&a===0&&window.ccStorage.dropToken){window.ccStorage.dropToken();continue;}   /* ★ [2026-12-10] 보관 토큰이 거절되면 한 번 새로 받아 다시 시도 */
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
      catch(e){if(!e.quota&&a<3&&(!e.status||retryable(e.status))){await sleep(1000*Math.pow(2,a)+Math.random()*500);continue;}throw e;}
    }
  }
  async function upload1(meta,blob,srcMime){
    var t=await tok();
    var init=await fetch(API+'/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink',{method:'POST',
      headers:{Authorization:'Bearer '+t,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':srcMime||'application/octet-stream'},
      body:JSON.stringify(meta)});
    if(!init.ok){var e=new Error('drive-'+init.status);e.status=init.status;if(init.status===403){try{e.quota=/storageQuotaExceeded|quotaExceeded/.test(await init.text());}catch(_q){}}throw e;}
    var loc=init.headers.get('Location');if(!loc)throw new Error('drive-loc');
    var up=await fetch(loc,{method:'PUT',headers:{'Content-Type':srcMime||'application/octet-stream'},body:blob});
    if(!up.ok){var e2=new Error('drive-'+up.status);e2.status=up.status;if(up.status===403){try{e2.quota=/storageQuotaExceeded|quotaExceeded/.test(await up.text());}catch(_q){}}throw e2;}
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
  var S={root:null,sheet:null,pend:null,map:null,busy:false,again:false,prog:null,email:'',gone:{},pin:{},goneMeta:{}};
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
      /* ★ [2026-12-10] 고객 폴더는 그 고객에게 처음 자료를 올릴 때 만든다(ensureCustFolder) — 여기서는 이미 폴더가 있는 고객만 고객카드·폴더 이름을 맞춤 */
      var upd=todo.filter(function(c){var e=map[c.id];return e&&e.f;});
      errs+=await pool(upd,4,async function(c){await syncOne(c,map,root);done++;if(onProg)onProg(done,upd.length);if(done%20===0)lsSet('map',map);});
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
    if(/약관/.test(n))return 'terms';
    if(/증권|보험/.test(n))return 'policy';
    if(/정관|주주|법인등기|사업자등록|법인/.test(n))return 'corp';
    if(/부동산|등기부|대출|임대|자산/.test(n))return 'asset';
    if(/재무|결산|손익|대차|감사|세무|소득|원천|급여|재산|등기|사업자|크레탑|cretop|나이스|nice/i.test(n))return 'fin';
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
    if(orgMem()&&orgMem().moved){try{(await dlist(prop('jvRole','file'),'id,appProperties')).forEach(function(f){var s=(f.appProperties||{}).jvSrc;if(s)done[s]=1;});}catch(e){}(list||[]).forEach(function(c){arr(c.files).forEach(function(f){if(f&&f.priv&&f.driveId)done[f.driveId]=1;});});}   /* ★ [2026-12-26] 이미 옮겨 온 자료를 한 번 더 복사하지 않음 · 본인 드라이브에 남긴 첨부는 복사 안 함 */
    (list||[]).forEach(function(c){arr(c.files).forEach(function(f){
      if(f&&f.driveId&&!done[f.driveId]&&!SKIP_COPY.test(String(f.name||'')+' '+String(f.desc||'')))items.push({c:c,f:f});});});
    var n=0;
    var errs=await pool(items,2,async function(it){
      var bytes;try{bytes=await window.ccStorage.download(it.f.driveId);}catch(e){if(orgMem()&&/404/.test(String(e&&e.message))){done[it.f.driveId]=1;lsSet('fcopy',done);return;}throw e;}   /* ★ [2026-12-24] 개인 드라이브에 있던 옛 첨부 — 회사 드라이브에는 없으므로 건너뜀 */
      var plain=await window.ccStorage.dec(bytes);
      var nm=String(it.f.name||'첨부');var kind=guessKind(nm+' '+String(it.f.desc||''));
      await ensureCustFolder(it.c);var sub=await ensureSub(it.c.id,kind);var conv=convOf(nm);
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
  var ui={open:false,cid:null,q:'',more:20,page:1,per:20,sort:'name',kind:'',busy:false};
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
    +'#mjdOv .mjd-li .ed{font-size:11.5px;font-weight:800;color:#15294A;background:#F4F6FA;border:1.5px solid #C9D2E0;border-radius:7px;padding:3px 8px;flex-shrink:0;white-space:nowrap;cursor:pointer}#mjdOv .mjd-li .ed:hover{border-color:#15294A}'   /* ★ [2026-12-12] 이름 옆 수정 */
    +'#mjdOv .mjd-li .sub{font-size:12px;color:#6B7280;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'#mjdOv .mjd-lbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 8px}#mjdOv .mjd-lbar .t{flex:1;min-width:0;font-size:12.5px;color:#5C6678;font-weight:700}'
    +'#mjdOv .mjd-lbar select{border:1px solid #CDD5E1;border-radius:9px;padding:7px 8px;font-size:12.5px;font-family:inherit;background:#fff;color:#15294A;font-weight:700;max-width:100%}'
    +'#mjdOv .mjd-pg{display:flex;justify-content:center;align-items:center;gap:4px;flex-wrap:wrap;margin:10px 0 2px}'
    +'#mjdOv .mjd-pg button{min-width:34px;height:34px;border:1px solid #DDE3EC;background:#fff;border-radius:9px;font-size:13px;font-weight:700;color:#15294A;font-family:inherit;cursor:pointer;padding:0 8px}'
    +'#mjdOv .mjd-pg button.on{background:#15294A;border-color:#15294A;color:#fff}#mjdOv .mjd-pg button:disabled{opacity:.35;cursor:default}#mjdOv .mjd-pg i{font-style:normal;color:#9AA3B2;padding:0 2px}'
    +'#mjdOv .mjd-li .ok{font-size:11px;color:#1F7A3E;font-weight:700;flex-shrink:0}'
    +'#mjdOv .mjd-kinds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:10px 0}'
    +'#mjdOv .mjd-st{margin:8px 0 2px;min-width:0}'
    +'#mjdOv .mjd-stt{display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:space-between;font-size:12.5px;color:#4B5563;min-width:0}'
    +'#mjdOv .mjd-stt b{color:#15294A}#mjdOv .mjd-stt a{color:#B3261E;font-weight:700;text-decoration:none;flex-shrink:0}'
    +'#mjdOv .mjd-stb{height:6px;background:#E6EAF0;border-radius:99px;overflow:hidden;margin-top:5px}#mjdOv .mjd-stb i{display:block;height:100%;border-radius:99px}'
    +'#mjdOv .mjd-sts{margin:4px 0 0;font-size:11.5px;color:#8A93A8}'
    +'#mjdOv .mjd-allbtn{margin-top:8px;border:1.5px solid #15294A}'
    +'#mjdOv .mjd-fbtop{display:flex;justify-content:space-between;align-items:center;gap:8px}'
    +'#mjdOv .mjd-fbchips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 6px;margin-top:8px;-webkit-overflow-scrolling:touch}'
    +'#mjdOv .mjd-fbchips button{flex-shrink:0;border:1.5px solid #DDE3EC;background:#fff;border-radius:999px;padding:6px 11px;font-size:12.5px;font-weight:700;color:#4B5563;font-family:inherit;cursor:pointer;white-space:nowrap}'
    +'#mjdOv .mjd-fbchips button.on{border-color:#15294A;background:#15294A;color:#fff}'
    +'#mjdOv .mjd-fbbar{display:flex;gap:6px;align-items:center;min-width:0}#mjdOv .mjd-fbbar .mjd-srch{flex:1;min-width:0;margin:6px 0}'
    +'#mjdOv .mjd-fbsel{flex-shrink:0;border:1px solid #CDD5E1;border-radius:11px;padding:10px 6px;font-size:13px;font-family:inherit;background:#fff;color:#15294A}'
    +'#mjdOv .mjd-fball{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#4B5563;margin:4px 0 2px;cursor:pointer}'
    +'#mjdOv .mjd-fbg{margin:12px 0 2px;font-size:13px;font-weight:800;color:#15294A;display:flex;gap:6px;align-items:center;flex-wrap:wrap}#mjdOv .mjd-fbg span{color:#8A93A8;font-weight:700}'
    +'#mjdOv .mjd-frow{display:flex;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #EEF1F5;min-width:0}'
    +'#mjdOv .mjd-frow .mjd-ck{width:18px;height:18px;flex-shrink:0;margin:0;accent-color:#15294A}'
    +'#mjdOv .mjd-frow .ic{flex-shrink:0;font-size:16px}#mjdOv .mjd-frow .mt{flex:1;min-width:0}'
    +'#mjdOv .mjd-frow .mt a{display:block;font-size:13.5px;font-weight:700;color:#15294A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none}'
    +'#mjdOv .mjd-frow .mt small{display:block;font-size:11.5px;color:#8A93A8;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'#mjdOv .mjd-fbc{border:0;background:none;padding:0;font:inherit;color:#1B5FA8;font-weight:700;cursor:pointer;text-decoration:underline}'
    +'#mjdOv .mjd-fbsel-bar{position:sticky;bottom:0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#15294A;color:#fff;border-radius:12px;padding:10px 12px;margin-top:10px;font-size:13px;box-shadow:0 -4px 14px rgba(0,0,0,.12)}'
    +'#mjdOv .mjd-fbsel-bar[hidden]{display:none}'
    +'#mjdOv .mjd-fbsel-bar>span:first-child{flex:1 1 180px;min-width:0;line-height:1.5}'
    +'#mjdOv .mjd-fbsel-bar .bt{display:flex;gap:6px;flex-shrink:0}'
    +'#mjdOv .mjd-fbsel-bar button{border:0;border-radius:8px;padding:7px 12px;font-size:12.5px;font-weight:700;font-family:inherit;cursor:pointer}'
    +'#mjdOv .mjd-fbsel-bar .no{background:#fff;color:#15294A}#mjdOv .mjd-fbsel-bar .yes{background:#D93A2E;color:#fff}'
    +'#mjdOv .mjd-wmini p{margin:0;padding:6px 0;border-top:1px solid #F1E6CF;font-size:13px;line-height:1.55;color:#4B5563;word-break:keep-all}#mjdOv .mjd-wmini b{color:#15294A}'
    +'#mjdOv .mjd-og .mjd-h{font-size:19px;line-height:1.4;margin-bottom:8px}#mjdOv .mjd-og .mjd-wmini p{font-size:14.5px;line-height:1.6;padding:10px 0}#mjdOv .mjd-og .mjd-wmini b{font-size:15.5px}'   /* ★ [2026-12-26] 회사 구성원 첫 화면 */
    +'#mjdOv .mjd-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;background:#EEF1F6;border-radius:12px;padding:4px;margin:-2px 0 14px}'
    +'#mjdOv .mjd-tabs button{border:0;background:transparent;border-radius:9px;padding:10px 4px;font-size:13.5px;font-weight:800;color:#5B6475;font-family:inherit;cursor:pointer;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'#mjdOv .mjd-tabs button.on{background:#15294A;color:#fff;box-shadow:0 2px 6px rgba(21,41,74,.25)}'
    +'#mjdOv .mjd-tabn{font-weight:700;opacity:.85}'
    +'#mjdOv .mjd-sm .mjd-btn{padding:10px 0;font-size:13.5px}'
    +'#mjdOv .mjd-step.nav{font-family:inherit;cursor:pointer}'
    +'#mjdOv .mjd-res.done{background:#EAF6EF;border-color:#2E7D4F}'
    +'#mjdOv .mjd-res{flex-shrink:0;border:1px solid #9CC7AE;background:#fff;color:#1F7A3E;font-size:12px;font-weight:700;border-radius:8px;padding:4px 10px;cursor:pointer;font-family:inherit}'
    +'#mjdOv .mjd-why{border:1.5px solid #E7D3A8;background:#FFFCF5}'
    +'#mjdOv .mjd-wi{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #F1E6CF;min-width:0}'
    +'#mjdOv .mjd-wi .ic{font-size:20px;line-height:1.2;flex-shrink:0}'
    +'#mjdOv .mjd-wi>div{min-width:0}#mjdOv .mjd-wi b{font-size:14px;color:#15294A}'
    +'#mjdOv .mjd-wi p{margin:3px 0 0;font-size:13px;line-height:1.6;color:#4B5563;word-break:keep-all}'
    +'#mjdOv .mjd-wt{background:#fff;border-radius:10px;padding:10px 12px;margin-top:8px;font-size:12.5px;color:#4B5563}'
    +'#mjdOv .mjd-wt ul{margin:4px 0 0;padding-left:18px;line-height:1.7}'
    +'#mjdOv .mjd-whyline{display:block;width:100%;text-align:left;border:1.5px solid #E7D3A8;background:#FFFCF5;border-radius:12px;padding:11px 14px;font-size:13.5px;font-weight:700;color:#8A6D2F;font-family:inherit;cursor:pointer;margin-bottom:12px}'
    +'#mjdOv .mjd-hint{margin:2px 0 8px;font-size:12.5px;color:#2E7D4F;font-weight:700;line-height:1.5}'
    +'#mjdOv .mjd-docs{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 4px}'
    +'#mjdOv .mjd-docs button{border:1.5px solid #DDE3EC;background:#fff;border-radius:999px;padding:6px 12px;font-size:12.5px;font-weight:700;color:#4B5563;font-family:inherit;cursor:pointer}'
    +'#mjdOv .mjd-docs button.on{border-color:#15294A;background:#15294A;color:#fff}'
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
    +'#mjdOv .mjd-kinds button{border:1.5px solid #DDE3EC;background:#fff;border-radius:10px;padding:7px 2px;font-size:12px;font-weight:700;color:#4B5563;font-family:inherit;cursor:pointer;min-width:0}'
    +'#mjdOv .mjd-kinds button.on{border-color:#15294A;background:#15294A;color:#fff}'
    +'#mjdOv .mjd-inp{width:100%;border:1px solid #CDD5E1;border-radius:10px;padding:10px 11px;font-size:14px;font-family:inherit;background:#fff;min-width:0}'
    +'#mjdOv .mjd-lab{font-size:12px;font-weight:700;color:#6B7280;margin:8px 0 4px;display:block}'
    +'#mjdOv .mjd-drop{border:2px dashed #C9A96E;background:#FFFCF5;border-radius:14px;padding:22px 12px;text-align:center;font-size:14px;font-weight:700;color:#8A6D2F;cursor:pointer;margin-top:12px}'
    +'#mjdOv .mjd-drop.over{background:#FFF3D6}'
    +'#mjdOv .mjd-del{flex-shrink:0;border:1px solid #E3C9C6;background:#fff;color:#B3261E;font-size:12px;font-weight:700;border-radius:8px;padding:4px 10px;cursor:pointer}'
    +'#mjdOv .mjd-delq{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#FFF4F3;border:1px solid #F1D3CF;border-radius:10px;padding:10px 12px;margin:6px 0 8px;font-size:12.5px;color:#7A2E27;line-height:1.5}'
    +'#mjdOv .mjd-delq>span:first-child{flex:1 1 220px;min-width:0}'
    +'#mjdOv .mjd-delq .bt{display:flex;gap:6px;flex-shrink:0}'
    +'#mjdOv .mjd-delq button{border:0;border-radius:8px;padding:6px 12px;font-size:12.5px;font-weight:700;cursor:pointer}'
    +'#mjdOv .mjd-delq .no{background:#fff;color:#555;border:1px solid #DDD}'
    +'#mjdOv .mjd-delq .yes{background:#B3261E;color:#fff}'
    +'#mjdOv .mjd-file{display:flex;gap:8px;align-items:center;font-size:13px;padding:8px 0;border-bottom:1px solid #EEF1F5;min-width:0}'
    +'#mjdOv .mjd-file a{color:#1B3A5C;font-weight:700;text-decoration:none;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'#mjdOv .mjd-q{display:flex;gap:8px;align-items:center;background:#F7F8FB;border-radius:10px;padding:9px 10px;margin-top:6px}'
    +'#mjdOv .mjd-q span{flex:1;min-width:0;font-size:13px;font-weight:700;color:#15294A;line-height:1.5}'
    +'#mjdOv .mjd-q button{border:1px solid #1B3A5C;background:#fff;color:#1B3A5C;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:700;font-family:inherit;cursor:pointer;flex-shrink:0}'
    +'#mjdOv .mjd-link{border:0;background:none;color:#8A93A8;font-size:12px;text-decoration:underline;font-family:inherit;cursor:pointer;padding:6px 0}'
    +'#mjdOv .mjd-acc{font-size:12px;color:#6B7280;margin:4px 0 0}'
    +'#mjdOv .mjd-err{font-size:12.5px;color:#B3261E;margin-top:8px;line-height:1.6}'
    +'#mjdBack{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:9690;border:0;border-radius:24px;background:#15294A;color:#fff;padding:12px 20px;font-size:14px;font-weight:800;font-family:inherit;box-shadow:0 6px 20px rgba(0,0,0,.3);cursor:pointer}'
    /* ★ [2026-12-23] 고객 목록을 따로 구분한 상자 · 처음 열 때 드라이브에서 불러오는 중 표시 */
    +'#mjdOv .mjd-lcard{border:1.5px solid #15294A;padding:0;overflow:hidden}'
    +'#mjdOv .mjd-lhead{background:#15294A;color:#fff;display:flex;align-items:center;gap:8px;padding:12px 16px}'
    +'#mjdOv .mjd-lhead b{font-size:15.5px;font-weight:800;flex:1;min-width:0}'
    +'#mjdOv .mjd-lhead .n{background:#C9A96E;color:#15294A;border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:800;flex-shrink:0;white-space:nowrap}'
    +'#mjdOv .mjd-lbody{padding:12px 14px 14px;background:#F8FAFD}'
    +'#mjdOv .mjd-lbody .mjd-srch{margin:0 0 10px}'
    +'#mjdOv .mjd-lnote{font-size:12px;color:#6B7280;margin:10px 0 0;text-align:center;line-height:1.6;word-break:keep-all}'
    +'#mjdOv .mjd-load{text-align:center;padding:26px 10px}'
    +'#mjdOv .mjd-load .sp{width:30px;height:30px;border:3px solid #DDE3EC;border-top-color:#15294A;border-radius:50%;margin:0 auto 10px;animation:mjdSpin .9s linear infinite}'
    +'@keyframes mjdSpin{to{transform:rotate(360deg)}}'
    +'#mjdOv .mjd-load b{display:block;font-size:14px;color:#15294A}'
    +'#mjdOv .mjd-load small{display:block;font-size:12px;color:#6B7280;margin-top:4px}'
    +'@media(max-width:420px){#mjdOv .mjd-kinds{grid-template-columns:repeat(2,minmax(0,1fr))}#mjdOv .mjd-kinds button:last-child{grid-column:1/-1}#mjdOv .mjd-row2{grid-template-columns:minmax(0,1fr)}}';
  function css(){if($('mjdCss'))return;var s=document.createElement('style');s.id='mjdCss';s.textContent=CSS;document.head.appendChild(s);}

  function shell(){
    css();
    var ov=$('mjdOv');
    if(!ov){
      ov=document.createElement('div');ov.id='mjdOv';
      ov.innerHTML='<div class="mjd-top"><b>📂 자비아 AI 고객 자료실</b><button type="button" class="mjd-x" id="mjdClose">닫기</button></div>'
        +'<div class="mjd-body"><div class="mjd-in" id="mjdIn"></div></div>';
      document.body.appendChild(ov);
      $('mjdClose').onclick=close;
      ov.addEventListener('click',function(ev){var t=ev.target&&ev.target.closest?ev.target.closest('[data-mjdstep]'):null;if(!t)return;goStep(Number(t.getAttribute('data-mjdstep')));});
    }
    ov.style.display='flex';ui.open=true;
    var bk=$('mjdBack');if(bk)bk.remove();
    return $('mjdIn');
  }
  /* ② 안의 탭 — 자료 올리기 / 올린 자료 전체 */
  function tabs(on){
    var n=S.allFiles?S.allFiles.length:null;
    return '<div class="mjd-tabs"><button type="button" data-mjdtab="up" class="'+(on==='up'?'on':'')+'">📤 자료 올리기</button>'
      +'<button type="button" data-mjdtab="all" class="'+(on==='all'?'on':'')+'">📂 올린 자료 전체 <span class="mjd-tabn">'+(n==null?'':n+'건')+'</span></button></div>';
  }
  function wireTabs(){
    Array.prototype.forEach.call(document.querySelectorAll('#mjdOv [data-mjdtab]'),function(b){b.onclick=function(){
      var t=b.getAttribute('data-mjdtab');if(b.classList.contains('on'))return;if(t==='all')renderAll();else renderMain();};});
    allFiles().then(function(fs){Array.prototype.forEach.call(document.querySelectorAll('#mjdOv .mjd-tabn'),function(x){x.textContent=fs.length+'건';});}).catch(function(){});
  }

  /* 단계 표시 눌러 이동 — ① 연결 정보 · ② 고객 자료 · ③ Claude 에서 쓰기 */
  async function goStep(i){
    var id=i===0?'mjdAcc':(i===2?'mjdClaude':'');
    if(!$('mjdListWrap'))await renderMain();
    var el=id?$(id):$('mjdIn');if(!el)return;
    try{el.scrollIntoView({behavior:'smooth',block:i===1?'start':'center'});}catch(e){el.scrollIntoView();}
    if(i===0&&orgMem()){toast('회사 드라이브에 저장되고 있어요');return;}   /* ★ [2026-12-26] */
    if(i===0)toast(S.email?('구글 드라이브가 연결돼 있어요 ('+S.email+')'):'구글 드라이브가 연결돼 있어요');
  }
  function close(){var ov=$('mjdOv');if(ov)ov.style.display='none';ui.open=false;}
  function renderSoon(){
    var b=shell();
    b.innerHTML='<div class="mjd-card" style="text-align:center;padding:28px 18px"><p style="font-size:34px;margin:0">📁</p>'
      +'<p class="mjd-h" style="margin-top:8px">자비아 AI 고객 자료실은 1월 초에 열려요</p>'
      +'<p class="mjd-p">그때 고객 등록과 증권·재무자료 올리기를 여기서 하실 수 있어요.<br>지금은 고객입력 화면과 📎 파일 첨부를 그대로 이용해 주세요.</p>'
      +'<button type="button" class="mjd-btn" id="mjdSoonX" style="margin-top:14px">닫기</button></div>';
    $('mjdSoonX').onclick=close;
  }
  function renderOrgWait(om){   /* ★ [2026-12-23] 회사 드라이브 구성원 — 회사 전체관리자가 아직 연결 전 */
    var b=shell();
    if(om&&om.terms){   /* ★ [2026-12-26] 전환 뒤 이용약관 동의 전 */
      b.innerHTML='<div class="mjd-card" style="text-align:center;padding:28px 18px"><p class="mjd-h">이용약관 동의가 필요합니다</p><p class="mjd-p">회사로 전환된 뒤 이용약관에 동의하면 자료실을 쓸 수 있습니다.<br>회사 전용 화면으로 가면 동의 창이 나옵니다.</p><button type="button" class="mjd-btn" id="mjdTm" style="margin-top:14px">동의하러 가기</button> <button type="button" class="mjd-btn" id="mjdSoonX" style="margin-top:14px">닫기</button></div>';
      $('mjdSoonX').onclick=close;$('mjdTm').onclick=function(){location.href=/^[a-z0-9-]{2,30}$/.test(om.oid||'')?'/'+om.oid+'?consent=1':'/';};return;}
    b.innerHTML='<div class="mjd-card" style="text-align:center;padding:28px 18px"><p style="font-size:34px;margin:0">📁</p>'
      +'<p class="mjd-h" style="margin-top:8px">회사 드라이브 연결을 기다리고 있어요</p>'
      +'<p class="mjd-p">이 자료실은 <b>회사 구글 드라이브</b>의 본인 폴더에 저장돼요.<br>회사 전체관리자가 회사 드라이브를 연결하면 바로 쓰실 수 있어요. 개인 구글 연결은 필요 없습니다.</p>'
      +'<button type="button" class="mjd-btn" id="mjdOrgRe" style="margin-top:14px">다시 확인</button> <button type="button" class="mjd-btn" id="mjdSoonX" style="margin-top:14px">닫기</button></div>';
    $('mjdSoonX').onclick=close;
    $('mjdOrgRe').onclick=function(){try{window.ccStorage.orgCheck(true).then(function(){mjdOpen();},function(){toast('잠시 뒤 다시 확인해 주세요');});}catch(e){}};
  }
  function steps(n){
    var t=[orgMem()?'① 회사 드라이브':'① 구글 연결',   /* ★ [2026-12-23] 회사 드라이브 구성원 표시 */
      '② 고객 자료','③ 자비아 AI 쓰기'];
    var nav=!!lsGet('first',0)&&n>=1;   /* 처음 준비가 끝난 뒤에만 눌러서 이동 */
    return '<div class="mjd-steps">'+t.map(function(x,i){var c='mjd-step '+(i<n?'ok':(i===n?'on':''));
      return nav?'<button type="button" class="'+c+' nav" data-mjdstep="'+i+'">'+(i<n?'✓ ':'')+x+' ›</button>':'<div class="'+c+'">'+(i<n?'✓ ':'')+x+'</div>';}).join('')+'</div>';
  }

  /* ① 동의 */
  function renderConsent(){
    if(orgMem()){renderConsentOrg();return;}   /* ★ [2026-12-26] 회사 구성원 — 저장 위치·약관 조항이 달라 화면을 따로 */
    var b=shell();
    b.innerHTML=steps(0)
      +'<div class="mjd-card"><p class="mjd-h">고객 자료 저장 안내</p>'
      +'<p class="mjd-p">올리시는 파일은 <b>갖고 계신 그대로 회원님 본인의 구글 드라이브</b>(「자비아 고객자료」 폴더)에 저장됩니다. 자비아 서버에는 보관되지 않습니다.</p>'
      +'<ul class="mjd-ul"><li>자비아 AI(Claude)가 이 폴더의 자료를 읽고 미팅 준비·보장 분석에 활용합니다.</li>'
      +'<li>고객의 개인정보 수집·AI 활용 동의를 받은 자료만 올려 주세요.</li>'
      +'<li>드라이브에 저장된 자료의 관리 책임은 회원님께 있습니다.</li>'
      +'<li>엑셀·워드·파워포인트는 자비아 AI가 잘 읽을 수 있도록 구글 문서 형식으로 함께 저장됩니다.</li></ul>'
      +(LAB?'<p class="mjd-acc" style="margin:0 0 8px;color:#8a6a1f;font-weight:700">🧪 실험실 버전 · 12월 24일 정식 오픈 전이에요. 지금 동의하시면 정식 오픈 뒤에도 그대로 이어서 쓰실 수 있어요.</p>':'')
      +'<label class="mjd-ck"><input type="checkbox" id="mjdAgree">위 내용과 이용약관 제29조의3'+(LAB?'(12월 24일 시행)':'')+'에 동의합니다</label>'
      +'<button type="button" class="mjd-btn gold" id="mjdStart" disabled>동의하고 시작하기</button>'
      +'<div class="mjd-err" id="mjdErr"></div></div>'
      +'<p class="mjd-acc">이용약관 제29조의3 · 개인정보처리방침 제16조</p>';
    $('mjdAgree').onchange=function(){$('mjdStart').disabled=!this.checked;};
    $('mjdStart').onclick=startConnect;
  }
  /* ★ [2026-12-26] 회사 구성원 — 위에는 영업에 도움이 되는 점, 저장 위치는 한 줄, 나머지는 이용약관 제29조의4 */
  function renderConsentOrg(){
    var b=shell();
    b.innerHTML=steps(0)
      +'<div class="mjd-card mjd-why mjd-og"><p class="mjd-h">💡 고객 자료를 올려 두면<br>영업이 이렇게 달라져요</p>'
      +'<div class="mjd-wmini"><p>📅 <b>미팅 준비가 빨라져요</b><br>「내일 미팅 준비해 줘」 → 지난 상담과 고객의 관심사, 이번에 꺼낼 이야기를 정리해 드려요.</p>'
      +'<p>📄 <b>제안할 거리가 보여요</b><br>증권을 올리면 겹치거나 비어 있는 보장, 보험료가 오르는 시점을 찾아 드려요.</p>'
      +'<p>📊 <b>법인 대표와 할 이야기가 생겨요</b><br>재무자료를 올리면 가지급금·이익잉여금·퇴직금 준비 같은 상담 포인트를 뽑아 드려요.</p>'
      +'<p>📲 <b>고객에게 보낼 자료까지 이어져요</b><br>분석한 내용으로 카톡 문구와 제안서를 바로 만들어 드려요.</p></div></div>'
      +'<div class="mjd-card"><p class="mjd-p" style="margin:0;font-size:15px;color:#15294A;word-break:keep-all">🏢 올린 자료는 <b>회사 구글 드라이브의 내 폴더</b>에 저장됩니다.</p>'
      +'<label class="mjd-ck"><input type="checkbox" id="mjdAgree"><span>이용약관 제29조의4(단체회원의 고객 자료 저장)에 동의합니다</span></label>'
      +'<button type="button" class="mjd-link" id="mjdTerm" style="margin:-4px 0 12px 26px">약관 내용 보기 ›</button><div id="mjdTermX"></div>'
      +'<button type="button" class="mjd-btn gold" id="mjdStart" disabled>동의하고 시작하기</button>'
      +'<div class="mjd-err" id="mjdErr"></div></div>';
    $('mjdAgree').onchange=function(){$('mjdStart').disabled=!this.checked;};
    $('mjdStart').onclick=startConnect;
    $('mjdTerm').onclick=async function(){
      var x=$('mjdTermX');if(x.innerHTML){x.innerHTML='';this.textContent='약관 내용 보기 ›';return;}
      this.textContent='약관 접기';x.innerHTML='<p class="mjd-acc">불러오는 중…</p>';
      var t='';try{t=await window.__mjdConsent.term();}catch(e){}
      x.innerHTML=t?'<div style="max-height:240px;overflow:auto;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;background:#F7F8FB;border:1px solid #DDE3EC;border-radius:10px;padding:12px;margin:0 0 12px;font-size:12.5px;line-height:1.7;color:#475569">'+esc(t)+'</div>'
        :'<p class="mjd-acc">약관을 불러오지 못했어요. 메인 화면 맨 아래 「이용약관」에서 보실 수 있어요.</p>';
    };
  }
  function startConnect(){
    var bt=$('mjdStart');if(bt){bt.disabled=true;bt.textContent=orgMem()?'회사 드라이브 확인 중…':'구글 연결 확인 중…';}
    var go=function(){agreeAndSync();};
    if(!window.mpcDriveGate){go();return;}
    window.mpcDriveGate(true).then(function(r){
      if(r==='ok'){go();return;}
      if(bt){bt.disabled=false;bt.textContent='동의하고 시작하기';}
      if(window.mpcGateOpen)window.mpcGateOpen(r,go,startConnect);
      else{var er=$('mjdErr');if(er)er.textContent=orgMem()?'회사 드라이브에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.':'구글 드라이브 연결이 필요해요. 잠시 뒤 다시 눌러 주세요.';}
    },function(){if(bt){bt.disabled=false;bt.textContent='동의하고 시작하기';}});
  }
  async function agreeAndSync(){
    try{if(orgMem())await window.__mjdConsent.orgSet();   /* ★ [2026-12-26] 회사 저장 동의는 서버(org_consents)에 기록 */
      else if(window.__mjdConsent&&window.__mjdConsent.set)await window.__mjdConsent.set({on:true,ver:VER,agree:true});}
    catch(e){var er=$('mjdErr');if(er)er.textContent='동의 기록을 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';var bt=$('mjdStart');if(bt){bt.disabled=false;bt.textContent='동의하고 시작하기';}return;}
    lsSet(onK(),true);if(orgMem())lsSet('whyOff',true);   /* 방금 본 「좋은 점」을 바로 또 펼치지 않음 */
    firstSync();
  }
  /* 처음 한 번 — 기존 고객 복사 */
  /* ★ 다른 기기(휴대폰 등)에서 처음 열 때 — 드라이브에 고객 폴더가 이미 대부분 있으면 첫 준비(전체 맞추기) 화면 없이 바로 목록으로.
     빠진 고객은 목록 화면이 뒤에서 조용히 맞춘다(renderMain 의 10분 주기 동기화) */
  async function alreadyReady(){
    try{
      var b=shell();b.innerHTML='<p class="mjd-acc" style="text-align:center;padding:40px 0">구글 드라이브의 고객 폴더를 확인하고 있어요…</p>';
      var f=await dlist(prop('jvRole','root')+" and mimeType='"+G.FOLDER+"'",'id','createdTime');   /* ★ [2026-12-10] 고객 폴더는 올릴 때 만들므로 개수 대신 기본 폴더로 판단 */
      if(f.length){S.root=f[0].id;lsSet('root',S.root);lsSet('first',Date.now());renderMain();return true;}
    }catch(e){}
    return false;
  }
  async function firstSync(){
    var b=shell();
    b.innerHTML=steps(1)+'<div class="mjd-card"><p class="mjd-h" id="mjdPT">등록된 고객을 자비아 AI용으로 준비하고 있어요</p>'
      +'<p class="mjd-p" id="mjdPS">잠시만 기다려 주세요. 창을 닫아도 다음에 이어서 진행됩니다.</p>'
      +'<div class="mjd-bar"><i id="mjdPB"></i></div><p class="mjd-acc" id="mjdPN"></p></div>';
    var setP=function(t,a,n,sub){var e=$('mjdPT');if(e&&t)e.textContent=t;var s=$('mjdPS');if(s&&sub)s.textContent=sub;var p=$('mjdPB');if(p)p.style.width=(n?Math.round(a/n*100):0)+'%';var c=$('mjdPN');if(c)c.textContent=n?(a+' / '+n):'';};
    try{
      var list=await ensureCustomers();
      setP('구글 드라이브에 「자비아 고객자료」 폴더를 만드는 중',0,0,'몇 초면 끝나요. 고객별 폴더는 자료를 처음 올릴 때 만들어져요.');
      var r=await syncAll(list);
      var errN=(r&&r.errs)||0;
      if(r&&r.queued){await waitFor(function(){return !S.busy;},120000);}
      var c=await copyAttachments(list,function(a,n){setP('기존 첨부 파일 복사 중',a,n,'신분증·건강 서류처럼 민감한 파일은 복사하지 않아요.');});
      errN+=c.errs||0;
      var tries=lsGet('firstTry',0)+1;lsSet('firstTry',tries);
      if(!errN||tries>=3)lsSet('first',Date.now());   /* 실패가 남으면 다음에 열 때 이어서(최대 3번) */
      toast(errN?('대부분 준비됐어요 — '+errN+'건은 다음에 열 때 자동으로 다시 시도해요'):('준비 끝! 고객 '+list.length+'명'+(c.count?(', 첨부 '+c.count+'건'):'')+'이 자비아 AI에 연결됐어요'));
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
    var qs=['자비아, 오늘 미팅 준비해 줘','자비아, '+n+' 고객 보장 분석해 줘',dong?('자비아, 오늘 '+dong+' 가는데 그쪽 고객 알려 줘'):'자비아, 연락한 지 오래된 고객 알려 줘'];
    return '<div class="mjd-card" id="mjdClaude" style="border-color:#C9A96E;background:#FFFCF5"><p class="mjd-h">③ 이제 Claude에서 이렇게 말해 보세요</p>'
      +'<p class="mjd-p">Claude에 자비아 AI'+(orgMem()?'만':'와 구글 드라이브를')+' 연결해 두면, 말 한마디로 고객 정보와 자료를 찾아 드려요.</p>'
      +qs.map(function(q,i){return '<div class="mjd-q"><span>“'+esc(q)+'”</span><button type="button" data-mjdq="'+i+'">복사</button></div>';}).join('')
      +(function(){var ok=false;try{var v=+(localStorage.getItem('myjai_conn_ok')||0);ok=v>0&&Date.now()-v<2592000000;}catch(e){}   /* ★ [2026-12-14] 미연결이면 연결 도우미로 */
        return ok?'<a href="myjai-connect.html" target="_blank" rel="noopener" class="mjd-btn line" style="text-align:center;text-decoration:none;margin-top:12px">메일·일정 연결 보기 ›</a>'
                 :'<a href="myjai.html#conn" target="_blank" rel="noopener" class="mjd-btn line" style="text-align:center;text-decoration:none;margin-top:12px">⚡ Claude에 자비아 AI 연결하기 ›</a>';})()+'</div>';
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
      .sort(custSort);
    /* ★ [2026-12-10] 페이지 번호 방식 — 표시 수(10·20·50·100)와 정렬(가나다·최근 등록·생일)은 회원이 고름 */
    var pages=Math.max(1,Math.ceil(hits.length/ui.per));if(ui.page>pages)ui.page=pages;if(ui.page<1)ui.page=1;
    var shown=hits.slice((ui.page-1)*ui.per,ui.page*ui.per);
    var opt=function(v,l,cur){return '<option value="'+v+'"'+(String(cur)===String(v)?' selected':'')+'>'+l+'</option>';};
    var bar='<div class="mjd-lbar"><span class="t">'+(q?'찾은 고객 ':'전체 ')+hits.length+'명'+(pages>1?' · '+ui.page+'/'+pages+'쪽':'')+'</span>'
      +'<select id="mjdSort" aria-label="정렬">'+opt('name','가나다순',ui.sort)+opt('new','최근 등록순',ui.sort)+opt('bday','생일순(1월부터)',ui.sort)+'</select>'
      +'<select id="mjdPer" aria-label="표시 수">'+[10,20,50,100].map(function(n){return opt(n,n+'명씩',ui.per);}).join('')+'</select></div>';
    return bar+'<div id="mjdList">'+(shown.length?shown.map(function(c){
          var e=map[c.id];var m=md(c);
          var sub=[m?(m.slice(0,2)+'.'+m.slice(2)):'',c.job||'',c.company||''].filter(Boolean).join(' · ');
          return '<button type="button" class="mjd-li" data-mjdc="'+esc(c.id)+'"><span class="nm">'+esc(c.name)+'</span><span class="ed" role="button" tabindex="0" data-mjde="'+esc(c.id)+'">✏️ 수정</span><span class="sub">'+esc(sub)+'</span>'+'<span class="go">자료 올리기 ›</span></button>';
        }).join(''):'<p class="mjd-p" style="text-align:center;padding:18px 0">'+(q?'찾는 고객이 없어요':((ui.pullSt==='error'||ui.pullSt==='disconnected')?'구글 드라이브에서 고객 목록을 받지 못했어요 <button type="button" class="mjd-link" id="mjdRePull" style="color:#15294A;font-weight:700">다시 불러오기</button>':'아직 등록된 고객이 없어요 — 위 [+ 고객 추가] 또는 엑셀로 명단을 올려 주세요'))+'</p>')+'</div>'
      +pager(ui.page,pages);
  }
  function custMs(v){try{if(!v)return 0;if(typeof v==='number')return v;if(v.toMillis)return v.toMillis();if(v.seconds)return v.seconds*1000;var t=Date.parse(v);return isNaN(t)?0:t;}catch(e){return 0;}}
  function custSort(a,b){
    var byName=String(a.name).localeCompare(String(b.name),'ko');
    if(ui.sort==='new'){var d=custMs(b.createdAt)-custMs(a.createdAt);return d||byName;}
    if(ui.sort==='bday'){var x=md(a)||'9999',y=md(b)||'9999';return x<y?-1:x>y?1:byName;}
    return byName;
  }
  function pager(p,n){
    if(n<=1)return '';
    var h='<div class="mjd-pg"><button type="button" data-pg="'+(p-1)+'"'+(p<=1?' disabled':'')+' aria-label="이전 쪽">‹</button>';
    var from=Math.max(1,p-2),to=Math.min(n,p+2);
    if(from>1)h+='<button type="button" data-pg="1">1</button>'+(from>2?'<i>…</i>':'');
    for(var i=from;i<=to;i++)h+='<button type="button" data-pg="'+i+'"'+(i===p?' class="on"':'')+'>'+i+'</button>';
    if(to<n)h+=(to<n-1?'<i>…</i>':'')+'<button type="button" data-pg="'+n+'">'+n+'</button>';
    return h+'<button type="button" data-pg="'+(p+1)+'"'+(p>=n?' disabled':'')+' aria-label="다음 쪽">›</button></div>';
  }
  function wireList(list,map){
    var redraw=function(top){var w=$('mjdListWrap');if(!w)return;w.innerHTML=listPart(list,map);wireList(list,map);if(top){var sr=$('mjdSrch');if(sr&&sr.scrollIntoView)sr.scrollIntoView({block:'start',behavior:'smooth'});}};
    var rp=$('mjdRePull');if(rp)rp.onclick=function(){ui.pullTried=false;ui.pullSt='';renderMain();};
    var so=$('mjdSort');if(so)so.onchange=function(){ui.sort=so.value;ui.page=1;redraw();};
    var pe=$('mjdPer');if(pe)pe.onchange=function(){ui.per=+pe.value||20;ui.page=1;redraw();};
    Array.prototype.forEach.call(document.querySelectorAll('#mjdOv [data-pg]'),function(bt){bt.onclick=function(){if(bt.disabled)return;ui.page=+bt.getAttribute('data-pg')||1;redraw(true);};});
    Array.prototype.forEach.call(document.querySelectorAll('#mjdOv [data-mjdc]'),function(bt){bt.onclick=function(ev){var ed=ev&&ev.target&&ev.target.closest?ev.target.closest('[data-mjde]'):null;if(ed){ev.stopPropagation();editCust(ed.getAttribute('data-mjde'));return;}openCust(bt.getAttribute('data-mjdc'));};});
    Array.prototype.forEach.call(document.querySelectorAll('#mjdOv [data-mjde]'),function(x){x.onkeydown=function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();editCust(x.getAttribute('data-mjde'));}};});
  }
  async function renderMain(){
    var b=shell();var list=customersNow();
    if(!list.length)list=await ensureCustomers();
    /* ★ [2026-12-23] 이 브라우저에 고객이 없으면(다른 브라우저·휴대폰에서 처음 열 때) 드라이브 백업에서 바로 받아 온다.
       종전에는 0명으로 그리고 끝나, 다른 화면을 열어야 목록이 채워졌다. fc.html 의 「고객 목록 불러오기」(__mpcPullNow)를 그대로 쓴다. 한 번 열 때 한 번만. */
    if(!list.length&&!ui.pullTried&&window.__mpcPullNow){
      ui.pullTried=true;ui.pulling=true;
      window.__mpcPullNow(function(st){ui.pulling=false;ui.pullSt=st||'';if(ui.open&&!ui.cid&&$('mjdListWrap'))renderMain();});
    }
    var pulling=!list.length&&!!ui.pulling;   /* 받는 중에 다른 이유로 다시 그려도 「불러오는 중」을 유지 */
    var map=S.map||lsGet('map',{})||{};
    var lastTxt=S.busy?'반영 중…':('마지막 반영 '+(lsGet('last',0)?new Date(lsGet('last',0)).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'-'));
    b.innerHTML=steps(list.length?2:1)
      +'<div id="mjdWhy">'+whyHtml()+'</div>'
      +'<div class="mjd-card">'+tabs('up')+'<p class="mjd-h">② 고객 자료 올리기</p>'
      +'<div class="mjd-guide"><b>자료 올리기</b> ① 아래 목록에서 고객 고르기 <i>›</i> ② 자료 종류 고르기 <i>›</i> ③ 파일 올리기</div>'
      +'<div class="mjd-row2 mjd-sm" style="margin-top:12px"><button type="button" class="mjd-btn line" id="mjdAddT">+ 고객 추가</button><button type="button" class="mjd-btn" id="mjdXlsT">📊 엑셀로 명단 올리기</button></div>'   /* ★ [2026-12-12] 고객이 많으면 아래 버튼이 안 보여 목록 위에도 둔다 */
      +'</div>'
      /* ★ [2026-12-23] 고객 목록은 따로 구분한 상자로 — 찾기 칸도 목록 안에. 아래쪽 중복 버튼(고객 추가·엑셀) 삭제 */
      +'<div class="mjd-card mjd-lcard"><div class="mjd-lhead"><b>📋 내 고객 목록</b><span class="n">'+(pulling?'불러오는 중':(list.length+'명'))+'</span></div><div class="mjd-lbody">'
      +'<input class="mjd-srch" id="mjdSrch" type="search" placeholder="고객 찾기 (이름·회사·전화번호)" value="'+esc(ui.q)+'"'+(pulling?' disabled':'')+'>'
      +'<div id="mjdListWrap">'+(pulling?'<div class="mjd-load"><div class="sp"></div><b>구글 드라이브에서 고객 목록을 불러오는 중…</b><small>이 브라우저에서 처음 열 때 한 번만 받아요 · 보통 몇 초면 끝나요</small></div>':listPart(list,map))+'</div>'
      +'<p class="mjd-lnote">찾는 고객이 없으면 위 [+ 고객 추가] 또는 엑셀로 명단을 올려 주세요 · '+lastTxt+'</p></div></div>'
      +(list.length?claudeCard(list):'')
      +'<p class="mjd-acc" id="mjdAcc">'+(S.email?('연결된 구글 계정: '+esc(S.email)+' — Claude에도 같은 계정으로 드라이브를 연결해 주세요'):'')+'</p>'
      +'<div id="mjdQuota">'+quotaHtml(S.quota)+'</div>'
      +(orgMem()?'':'<p style="text-align:center;margin:8px 0 0"><button type="button" class="mjd-link" id="mjdRoot">내 드라이브에서 「자비아 고객자료」 열기</button> · <button type="button" class="mjd-link" id="mjdOff">드라이브 자동 정리 끄기</button></p>');
    $('mjdAddT').onclick=openAddSheet;$('mjdXlsT').onclick=openExcel;
    wireWhy();
    wireTabs();
    /* ★ 검색: 입력칸은 그대로 두고 목록만 다시 그림 — 한글 조합(ㅎ+ㅗ+ㅇ→홍)이 끊기지 않게 */
    var sr=$('mjdSrch');
    var upd=function(){ui.q=sr.value;ui.page=1;var w=$('mjdListWrap');if(w){w.innerHTML=listPart(list,map);wireList(list,map);}};
    sr.oninput=function(){clearTimeout(sr._t);sr._t=setTimeout(upd,200);};   /* 입력칸을 다시 그리지 않으므로 조합 중에도 그대로 검색 */
    sr.addEventListener('compositionend',function(){clearTimeout(sr._t);sr._t=setTimeout(upd,0);});
    wireList(list,map);
    if($('mjdRoot'))$('mjdRoot').onclick=function(){if(orgMem()){toast('회사 드라이브 자료는 이 화면에서 보실 수 있어요');return;}ensureRoot().then(function(id){window.open('https://drive.google.com/drive/folders/'+id,'_blank','noopener');}).catch(function(){toast('잠시 뒤 다시 눌러 주세요');});};
    if($('mjdOff'))$('mjdOff').onclick=renderOff;
    wireQs();
    if(!S.quota||Date.now()-(S.quotaAt||0)>60000)getQuota().then(function(q){var w=$('mjdQuota');if(w)w.innerHTML=quotaHtml(q);}).catch(function(){});
    if(!S.email){dfetch('/drive/v3/about?fields=user(emailAddress)').then(function(r){return r.json();}).then(function(j){S.email=(j.user&&j.user.emailAddress)||'';var a=$('mjdAcc');if(a&&S.email)a.textContent='연결된 구글 계정: '+S.email+' — Claude에도 같은 계정으로 드라이브를 연결해 주세요';}).catch(function(){});}
  }

  /* 자료를 올리면 좋은 점 — 처음엔 펼침, 「알겠어요」 뒤엔 한 줄로 접힘 */
  function callName(){var o=orgInfo()||{},n=String(o.nm||'').trim(),t=String(o.ti||'').trim();return n||t?((n?n+' ':'')+(t||'')).trim()+'님':'회원님';}
  function whyHtml(){
    if(lsGet('whyOff',false))return '<button type="button" class="mjd-whyline" id="mjdWhyOpen">💡 자료를 올리면 자비아 AI가 이렇게 일해요 — 좋은 점 보기 ›</button>';
    var nm=esc(callName());
    if(!ui.whyFull)return '<div class="mjd-card mjd-why"><p class="mjd-h">💡 자료를 올려 두면 자비아 AI가 이렇게 일해요</p>'
      +'<p class="mjd-p" style="margin-bottom:6px">자비아 AI가 그 고객을 <b>'+nm+'만큼 아는 비서</b>가 돼요.</p>'
      +'<div class="mjd-wmini"><p>📄 <b>증권·약관</b> → 「보장 분석해 줘」 한마디로 1분 분석</p><p>📊 <b>기업 고객</b> → 외감 기업은 DART에서 자동으로, 중소기업은 크레탑으로 재무 분석·제안 포인트</p><p>📝 <b>상담기록·제안서</b> → 다음 미팅 브리핑·보완안 자동</p></div>'
      +'<div class="mjd-row2" style="margin-top:10px"><button type="button" class="mjd-btn line" id="mjdWhyMore">자세히 보기 ›</button><button type="button" class="mjd-btn" id="mjdWhyOk">알겠어요</button></div></div>';
    var it=[['📄','증권·약관 → 보장 분석이 1분','「김민수 고객 보장 분석해 줘」 한마디면 계약별 보장, 겹치는 곳·비어 있는 곳, 갱신 보험료가 오르는 시점까지 정리해 드려요. 약관을 함께 올리면 면책·감액 조건도 조항으로 짚어 드려요.'],
      ['📊','기업 고객 → 재무 분석과 제안 포인트까지','<b>외부감사 대상 기업</b>이면 자료를 올리지 않아도 자비아 AI가 DART(전자공시)에서 감사보고서를 직접 찾아 재무·주석까지 분석하고 제안 포인트를 뽑아 드려요. 감사보고서가 없는 중소기업은 크레탑·재무제표를 올려 두면 똑같이 가지급금·이익잉여금·퇴직금 준비 같은 영업 포인트와 첫마디 화법이 나와요.'],
      ['📝','상담기록 → 다음 미팅 브리핑 자동','「내일 미팅 준비해 줘」라고 하면 지난 상담 내용, 고객이 걱정하던 점, 이번에 꺼낼 이야기를 한 장으로 정리해 드려요.'],
      ['📑','제안서 → 같은 실수 없이 이어서','지난번에 보낸 제안을 기억하고, 바뀐 제도와 고객 상황에 맞춰 보완안을 만들어 드려요.'],
      ['📲','분석에서 고객 전달까지 한 번에','분석이 끝나면 「이 내용으로 고객에게 보낼 카톡 만들어 줘」 한마디로 고객용 요약 페이지·카톡 카드·제안서까지 이어서 만들어 드려요.']];
    return '<div class="mjd-card mjd-why"><p class="mjd-h">💡 자료를 올려 두면 자비아 AI가 이렇게 일해요</p>'
      +'<p class="mjd-p">고객 자료를 올려 두면 자비아 AI가 그 고객을 <b>'+nm+'만큼 아는 비서</b>가 됩니다. 자료가 잘 정리돼 있을수록 자비아 AI의 답이 정확해져요.</p>'
      +it.map(function(x){return '<div class="mjd-wi"><span class="ic">'+x[0]+'</span><div><b>'+x[1]+'</b><p>'+x[2]+'</p></div></div>';}).join('')
      +'<div class="mjd-wt"><b>✍️ 이렇게 올리면 더 똑똑해져요</b><ul><li>회사명·자료 이름을 정확히 — 자비아 AI는 파일 이름으로 자료를 찾아요</li><li>사진보다 PDF가 좋아요. 사진이면 흔들림 없이 한 면씩</li><li>주민번호 뒷자리는 가리고 올려 주세요</li></ul></div>'
      +'<div class="mjd-row2" style="margin-top:12px"><button type="button" class="mjd-btn line" id="mjdWhyLess">간단히 보기</button><button type="button" class="mjd-btn" id="mjdWhyOk">알겠어요</button></div></div>';
  }
  function wireWhy(){
    var w=$('mjdWhy');if(!w)return;
    var ok=$('mjdWhyOk'),op=$('mjdWhyOpen'),mo=$('mjdWhyMore'),le=$('mjdWhyLess');
    var re=function(){w.innerHTML=whyHtml();wireWhy();};
    if(ok)ok.onclick=function(){lsSet('whyOff',true);ui.whyFull=false;re();};
    if(op)op.onclick=function(){lsSet('whyOff',false);ui.whyFull=true;re();};
    if(mo)mo.onclick=function(){ui.whyFull=true;re();};
    if(le)le.onclick=function(){ui.whyFull=false;re();};
  }

  /* 구글 저장공간 — 지메일·사진과 함께 쓰는 용량 */
  function getQuota(){
    return dfetch('/drive/v3/about?fields=storageQuota(limit,usage)').then(function(r){return r.json();}).then(function(j){
      var q=j.storageQuota||{};S.quota={limit:q.limit?Number(q.limit):0,usage:Number(q.usage||0)};S.quotaAt=Date.now();return S.quota;});
  }
  function gb(n){var g=n/1073741824;return g>=100?Math.round(g)+'GB':g>=1?(Math.round(g*10)/10)+'GB':n>=1048576?Math.round(n/1048576)+'MB':'1MB 미만';}
  function quotaLeft(){var q=S.quota;return (q&&q.limit)?Math.max(0,q.limit-q.usage):Infinity;}
  function quotaHtml(q){
    if(!q||orgMem())return '';   /* ★ [2026-12-26] 회사 용량은 회사 전체관리자 화면에만 */
    if(!q.limit)return '<p class="mjd-acc" style="margin-top:4px">💾 구글 저장공간 넉넉함 (용량 제한 없는 계정)</p>';
    var pc=Math.min(100,Math.round(q.usage/q.limit*100)),hi=pc>=90;
    return '<div class="mjd-st"><div class="mjd-stt"><span>💾 구글 저장공간 '+gb(q.limit)+' 중 '+gb(q.usage)+' 사용 · <b>'+gb(Math.max(0,q.limit-q.usage))+' 남음</b></span>'
      +(hi?'<a href="https://one.google.com/storage" target="_blank" rel="noopener">정리하기 ›</a>':'')+'</div>'
      +'<div class="mjd-stb"><i style="width:'+pc+'%;background:'+(hi?'#B3261E':'#2E7D4F')+'"></i></div>'
      +'<p class="mjd-sts">'+(hi?'저장공간이 거의 찼어요. ':'')+'지메일·구글 포토와 함께 쓰는 용량이에요</p></div>';
  }

  /* 고객 추가 */
  function renderAdd(dupName){
    var b=shell();
    b.innerHTML=steps(1)+'<div class="mjd-card"><p class="mjd-h">+ 고객 추가</p><p class="mjd-p">이름만 넣어도 돼요. 생일을 넣으면 상령일·생일 알림도 챙겨 드려요.</p>'
      +'<label class="mjd-lab">이름 *</label><input class="mjd-inp" id="mjdNm" maxlength="30" value="'+esc(dupName||'')+'">'
      +'<label class="mjd-lab">생년월일</label><input class="mjd-inp" id="mjdBd" inputmode="numeric" placeholder="예: 19750312">'
      +'<p class="mjd-acc" style="margin:5px 0 0">🔒 자비아 서버에는 <b>월·일만</b> 저장돼요 (생일·상령일 알림용). 출생연도는 '+(orgMem()?'회사':'회원님')+' 구글 드라이브에만 저장됩니다.</p>'
      +'<div style="background:#F4F7FB;border:1px solid #DDE3EC;border-radius:10px;padding:10px 12px;margin:12px 0 2px;font-size:12.5px;line-height:1.6;color:#475569">🔒 아래 연락처·주소 등은 <b>자비아 서버에 저장되지 않습니다.</b> '+(orgMem()?'회사 구글 드라이브에 저장됩니다.':'회원님 개인 구글 드라이브에 저장됩니다. (단체회원은 회사 계정 구글 드라이브에 저장)')+'</div>'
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

  /* ★ [2026-12-12] 고객 추가·수정 — 자비아의 기존 「고객입력」 창과 고객 편집 화면을 자료실 위에 띄워 그대로 쓴다(저장 경로 하나 유지).
     창이 열려 있는 동안만 자료실(9700)보다 위층(9720)으로 올리고, 닫히면 되돌린 뒤 자료실 목록을 새로 그린다. */
  var _ovWatch=null;
  function ovWatch(get,isOpen,onEnd){
    var seen=false,t0=Date.now();
    if(_ovWatch)clearInterval(_ovWatch);
    _ovWatch=setInterval(function(){
      var el=get();var open=!!(el&&isOpen(el));
      if(open){seen=true;if(el.style.zIndex!=='9720')el.style.zIndex='9720';return;}
      if(seen||Date.now()-t0>30000){clearInterval(_ovWatch);_ovWatch=null;try{onEnd&&onEnd(seen);}catch(e){}}
    },300);
  }
  function openAddSheet(){
    if(!window.__vmOpenMode){renderAdd();return;}
    try{window.__vmOpenMode('names');}catch(e){renderAdd();return;}
    ovWatch(function(){return document.getElementById('vmSheet');},function(el){return el.style.display!=='none';},
      function(){var el=document.getElementById('vmSheet');if(el)el.style.zIndex='';var mo=document.getElementById('mpOverlay');if(mo&&mo.classList.contains('show')){mo.style.zIndex='9720';editWatch();return;}if(ui.open&&!ui.cid)renderMain();});   /* 입력 창의 「고객수정」 탭으로 편집 화면이 열렸으면 그 화면도 자료실 위에서 마치게 */
  }
  function editWatch(){   /* 고객관리 화면(편집 창)이 닫히면 자료실로 돌아온다 */
    var oSeen=false,formSeen=false,t0=Date.now();
    if(_ovWatch)clearInterval(_ovWatch);
    _ovWatch=setInterval(function(){
      var o=document.getElementById('mpOverlay'),f=document.getElementById('mpCustForm');
      var oOpen=!!(o&&o.classList.contains('show')),fOpen=!!(f&&f.classList.contains('show'));
      if(oOpen){oSeen=true;if(o.style.zIndex!=='9720')o.style.zIndex='9720';}
      if(fOpen){formSeen=true;return;}
      var done=(formSeen&&!fOpen)||(oSeen&&!oOpen)||(!oSeen&&Date.now()-t0>30000);
      if(!done)return;
      clearInterval(_ovWatch);_ovWatch=null;
      if(oOpen){var bk=document.getElementById('mpBack');try{if(bk)bk.click();}catch(e){}}   /* 편집을 마치면 고객관리 화면도 닫고 자료실로 */
      setTimeout(function(){var o2=document.getElementById('mpOverlay');if(o2)o2.style.zIndex='';if(ui.open&&!ui.cid)renderMain();},250);
    },300);
  }
  function editCust(cid){
    if(!cid)return;
    if(!window.__mpcEditById){toast('고객 편집 화면을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요');return;}
    var mo=document.getElementById('mpOverlay');if(mo)mo.style.zIndex='9720';   /* 고객관리 화면(편집 창 포함)을 자료실 위에 */
    try{window.__mpcEditById(cid);}catch(e){if(mo)mo.style.zIndex='';toast('고객 편집 화면을 열지 못했어요');return;}
    editWatch();
  }

  /* 엑셀 명단 — 기존 엑셀 업로드(열 자동 맞춤·분석 화면·동명이인 확인)를 그대로 쓴다
     ★ [2026-12-12] 자료실을 닫지 않는다 — 안내 창 → 파일 고르기 → 진행·결과를 자료실 위에 띄우고, 끝나면 목록을 새로 그린다 */
  var _xlWatch=null;
  function xlProg(){return document.getElementById('mpcXlsxProg');}
  function xlBusy(){var p=xlProg();return !!((p&&p.classList.contains('show'))||$('mpcResOv')||$('mpcGateOv'));}
  function xlFinish(){
    if(_xlWatch){clearInterval(_xlWatch);_xlWatch=null;}
    var p=xlProg();if(p)p.style.zIndex='';
    if(ui.open&&!ui.cid)renderMain();
  }
  function xlOnPick(){
    var inp=document.getElementById('mpcXlsxFile');if(inp)inp.removeEventListener('change',xlOnPick);
    if(!inp||!inp.value)return;   /* 확인 창에서 [취소] → 안내 창에 그대로 남는다 */
    var g=$('mjdXlOv');if(g)g.remove();
    var p=xlProg();if(p)p.style.zIndex='9750';   /* 진행 창(기본 1600)이 자료실(9700) 밑에 가려지지 않게 */
    var seen=false,idle=0,t0=Date.now();
    if(_xlWatch)clearInterval(_xlWatch);
    _xlWatch=setInterval(function(){
      if(xlBusy()){seen=true;idle=0;return;}
      idle++;
      if((seen&&idle>=2)||(!seen&&Date.now()-t0>20000)||Date.now()-t0>1800000)xlFinish();
    },500);
  }
  function openExcel(){
    if(!window.__mpcExcelOpen){toast('고객 목록을 준비하고 있어요. 잠시 뒤 다시 눌러 주세요');return;}
    var old=$('mjdXlOv');if(old)old.remove();
    var o=document.createElement('div');o.id='mjdXlOv';
    o.style.cssText='position:fixed;inset:0;z-index:9740;background:rgba(15,27,51,.5);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit';
    o.innerHTML='<div style="background:#fff;border-radius:16px;max-width:400px;width:100%;max-height:88vh;overflow-y:auto;box-shadow:0 12px 40px rgba(0,0,0,.25)">'
      +'<div style="background:#15294A;color:#fff;padding:15px 17px;font-size:15.5px;font-weight:800;border-radius:16px 16px 0 0">📊 엑셀로 명단 올리기</div>'
      +'<div style="padding:16px 17px;font-size:13.5px;line-height:1.75;color:#31456B">'
        +'<p style="margin:0 0 6px">✔ <b>이름</b>만 있어도 등록돼요</p>'
        +'<p style="margin:0 0 6px">✔ <b>생년월일</b>도 있으면 생일·상령일 알림까지 챙겨 드려요</p>'
        +'<p style="margin:0 0 6px">✔ 쓰시던 엑셀 그대로 올려도 돼요 · 한 번에 5,000명까지</p>'
        +'<p style="margin:0;color:#6B7280;font-size:12.5px">이미 있는 고객은 바뀐 내용만 고치고, 새 고객만 더해져요</p>'
      +'</div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;padding:0 17px 17px">'
        +'<button type="button" id="mjdXlTpl" style="flex:1;min-width:120px;border:1.5px solid #15294A;background:#fff;color:#15294A;border-radius:11px;padding:12px 0;font-size:13.5px;font-weight:800;font-family:inherit;cursor:pointer">📥 양식 받기</button>'
        +'<button type="button" id="mjdXlGo" style="flex:1.6;min-width:160px;border:0;background:#15294A;color:#fff;border-radius:11px;padding:12px 0;font-size:13.5px;font-weight:800;font-family:inherit;cursor:pointer">📂 내 엑셀 파일 고르기</button>'
        +'<button type="button" id="mjdXlX" style="width:100%;border:0;background:none;color:#6B7280;padding:8px 0 0;font-size:13px;font-family:inherit;cursor:pointer">닫기</button>'
      +'</div></div>';
    document.body.appendChild(o);
    var x=function(){var inp=document.getElementById('mpcXlsxFile');if(inp)inp.removeEventListener('change',xlOnPick);o.remove();};
    $('mjdXlX').onclick=x;
    o.addEventListener('click',function(ev){if(ev.target===o)x();});
    $('mjdXlTpl').onclick=function(){try{if(window.__mpcTplDown)window.__mpcTplDown();else toast('양식을 불러오지 못했어요');}catch(e){toast('양식을 불러오지 못했어요');}};
    $('mjdXlGo').onclick=function(){
      var inp=document.getElementById('mpcXlsxFile');
      if(inp){inp.removeEventListener('change',xlOnPick);inp.addEventListener('change',xlOnPick);}   /* 화면 원래 처리(onchange) 뒤에 실행됨 */
      try{window.__mpcExcelOpen();}catch(e){toast('엑셀 올리기를 열지 못했어요');}
    };
  }

  /* ───────── ★ [2026-12-19] 개인정보 동의서 — 양식 받기 · 화면에서 서명 받아 고객 폴더에 저장 ─────────
     · 고객 앞에서 회원의 폰·태블릿으로 동의 항목을 체크하고 손가락으로 서명 → 그림 파일(PNG) 한 장으로 회원 본인 드라이브 「1_기본정보」에 저장
     · 자비아 서버에는 남기지 않는다. 문구의 법률 확인이 끝나면 CONSENT_PILOT=[] 로 비워 모든 회원에게 연다 */
  var CONSENT_PILOT=['gildong','shinje7377'];
  var CONSENT_VER='2026-12-19 초안';
  function consentOk(){return allowed()&&(!CONSENT_PILOT.length||CONSENT_PILOT.indexOf(lid())>=0);}
  var CONSENT_ITEMS=[
    {k:'base',need:true,t:'개인정보 수집·이용 동의 (필수)',r:[['목적','보험·재무 상담, 보장·재무 분석, 계약 관리와 만기·보험나이 변경일 안내'],['항목','성명, 생년월일, 연락처, 직업, 가족 관계, 가입한 보험·연금 내용, 자산·소득 등 상담 때 제공하신 재무 정보'],['보유 기간','동의한 날부터 상담·계약 관리가 끝난 뒤 1년까지 (법령에 따로 정한 기간이 있으면 그 기간)']],n:'동의하지 않으실 수 있으며, 이 경우 맞춤 상담이 어려울 수 있습니다.'},
    {k:'abroad',t:'AI 업무 도구 활용과 국외 이전 동의 (선택)',r:[['받는 곳','Google LLC(구글 드라이브 보관), Anthropic PBC(Claude — 상담 자료 정리·분석)'],['나라·방법','미국 등 · 상담 자료를 저장하거나 물어볼 때 인터넷으로 암호화해 전송'],['항목·목적','위 수집 항목 가운데 상담 준비와 분석에 필요한 내용'],['보유 기간','담당자가 지우거나 동의를 거두실 때까지 (각 회사의 보관 정책에 따름)']],n:'동의하지 않으셔도 상담은 받으실 수 있습니다.'},
    {k:'health',t:'건강 정보(민감정보) 수집·이용 동의 (선택)',r:[['목적','보험 가입 가능 여부 확인, 보험금 청구 도움'],['항목','병력, 치료·투약 내용, 건강검진 결과'],['보유 기간','목적을 마친 뒤 바로 지움']],n:'동의하지 않으셔도 다른 상담은 받으실 수 있습니다.'},
    {k:'mkt',t:'상품·서비스 안내 받기 동의 (선택)',r:[['내용','보험·연금·세금 자료, 새 상품과 행사 안내'],['방법','카카오톡, 문자, 전화, 이메일'],['기간','동의를 거두실 때까지']],n:'언제든지 담당자에게 말씀하시면 바로 멈춥니다.'}
  ];
  function consentMe(){var o=orgInfo()||{};return {nm:String(o.nm||'').trim(),ti:String(o.ti||'').trim(),co:String(o.co||'').trim()};}
  /* 한 장 그림으로 — sign 이 없으면 빈 양식 */
  function consentDraw(c,picks,sign,date){
    var Wd=1240,pad=80,cv=document.createElement('canvas'),x=cv.getContext('2d'),F='"Pretendard","Malgun Gothic","Apple SD Gothic Neo",sans-serif',me=consentMe();
    function run(draw){
      var y=pad;
      function txt(s,size,bold,col,ind,lh){x.font=(bold?'700 ':'400 ')+size+'px '+F;x.fillStyle=col||'#1F2937';var mx=Wd-pad*2-(ind||0),line='',words=String(s).split(/( )/);
        words.forEach(function(w){if(x.measureText(line+w).width>mx&&line){if(draw)x.fillText(line,pad+(ind||0),y+size);y+=size*(lh||1.55);line=w===' '?'':w;}else line+=w;});
        if(line){if(draw)x.fillText(line,pad+(ind||0),y+size);y+=size*(lh||1.55);}}
      txt('개인정보 수집·이용 동의서',44,true,'#15294A');y+=10;
      txt('담당자: '+([me.co,me.nm,me.ti].filter(Boolean).join(' ')||'________________')+'   |   고객: '+(c?c.name:'________________')+' 님',24,false,'#475569');y+=14;
      CONSENT_ITEMS.forEach(function(it){
        var y0=y;y+=18;txt(it.t,27,true,'#15294A',20);y+=2;
        it.r.forEach(function(r){txt('· '+r[0]+': '+r[1],22,false,'#374151',20);});
        txt(it.n,20,false,'#6B7280',20);y+=6;
        var v=picks?picks[it.k]:null;txt((v===true?'☑':'☐')+' 동의합니다      '+(v===false?'☑':'☐')+' 동의하지 않습니다',25,true,'#15294A',20);y+=10;
        if(draw){x.strokeStyle='#CBD5E1';x.lineWidth=2;x.strokeRect(pad,y0,Wd-pad*2,y-y0);}y+=16;});
      txt('주민등록번호는 받지 않습니다. 동의는 언제든지 담당자에게 말씀하시면 거두실 수 있습니다.',21,false,'#475569');y+=16;
      var d=date?date.split('-'):null;txt(d?(d[0]+'년 '+(+d[1])+'월 '+(+d[2])+'일'):'20    년     월     일',26,true);y+=6;
      txt('고객 성명: '+(sign&&c?c.name:'________________')+'          서명:',28,true);
      if(draw&&sign){var w=360,h=w*sign.height/sign.width;x.drawImage(sign,Wd-pad-w,y-h*0.75-20,w,h);}
      if(draw){x.strokeStyle='#94A3B8';x.beginPath();x.moveTo(Wd-pad-380,y+10);x.lineTo(Wd-pad,y+10);x.stroke();}
      y+=40;txt('양식 '+CONSENT_VER,17,false,'#94A3B8');return y+pad/2;
    }
    cv.width=Wd;cv.height=10;var H=Math.ceil(run(false));cv.height=H;x.fillStyle='#fff';x.fillRect(0,0,Wd,H);run(true);return cv;
  }
  function consentBlob(cv){return new Promise(function(res,rej){cv.toBlob(function(b){b?res(b):rej(new Error('blob'));},'image/png');});}
  function consentSave(b,name){var u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},60000);}
  function alertBox(t,m){var d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:9770;background:rgba(11,26,46,.55);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box';
    d.innerHTML='<div class="mjd-card" role="alertdialog" style="max-width:380px;margin:0;word-break:keep-all"><p class="mjd-h">'+esc(t)+'</p><p class="mjd-p">'+esc(m)+'</p><button type="button" class="mjd-btn">확인</button></div>';
    ($('mjdOv')||document.body).appendChild(d);d.querySelector('button').onclick=function(){d.remove();};}
  async function consentBlank(c){
    try{var b=await consentBlob(consentDraw(c,null,null,''));consentSave(b,'개인정보동의서_양식'+(c?'_'+clean(c.name,30):'')+'.png');
      toast('양식을 내려받았어요. 인쇄해서 서명받은 뒤 사진으로 올려 주세요');}catch(e){toast('양식을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요');}
  }
  function consentOpen(c){
    var o=document.createElement('div');o.id='mjdCs';o.style.cssText='position:fixed;inset:0;z-index:9760;background:#F4F6FA;overflow-y:auto;-webkit-overflow-scrolling:touch';
    var me=consentMe();
    o.innerHTML='<div style="max-width:640px;margin:0 auto;padding:18px 16px 40px;box-sizing:border-box;word-break:keep-all;color:#1F2937">'
      +'<h2 style="margin:0 0 6px;font-size:20px;color:#15294A">개인정보 수집·이용 동의서</h2><p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569">'+esc(c.name)+' 고객님, 내용을 읽고 항목마다 골라 주세요.<br>담당자: '+esc([me.co,me.nm,me.ti].filter(Boolean).join(' '))+'</p>'
      +CONSENT_ITEMS.map(function(it){return '<div class="mjd-card" style="margin-bottom:10px"><p class="mjd-h" style="font-size:15.5px">'+esc(it.t)+'</p>'
        +it.r.map(function(r){return '<p style="margin:0 0 4px;font-size:14px;line-height:1.6"><b>'+esc(r[0])+'</b> '+esc(r[1])+'</p>';}).join('')+'<p style="margin:4px 0 10px;font-size:13px;line-height:1.55;color:#6B7280">'+esc(it.n)+'</p>'
        +'<div style="display:flex;gap:8px">'+[['1','동의합니다'],['0','동의하지 않습니다']].map(function(v){return '<label style="flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;min-height:46px;border:1.5px solid #CBD5E1;border-radius:11px;background:#fff;font-size:14px;font-weight:700;cursor:pointer"><input type="radio" name="cs_'+it.k+'" value="'+v[0]+'" style="width:18px;height:18px;margin:0">'+v[1]+'</label>';}).join('')+'</div></div>';}).join('')
      +'<div class="mjd-card"><p class="mjd-h" style="font-size:15.5px">서명 <button type="button" class="mjd-link" id="csClr" style="float:right">다시 쓰기</button></p>'
      +'<canvas id="csPad" width="1000" height="360" aria-label="서명 칸" style="width:100%;height:auto;aspect-ratio:1000/360;border:1.5px dashed #94A3B8;border-radius:11px;background:#fff;touch-action:none;display:block"></canvas>'
      +'<p class="mjd-acc" style="margin-top:8px">'+esc(today())+' · 주민등록번호는 받지 않습니다 · 서명한 동의서는 국외 이전에 동의하시면 담당자의 구글 드라이브에, 아니면 이 기기에만 저장됩니다</p></div>'
      +'<div class="mjd-err" id="csErr" role="alert"></div><button type="button" class="mjd-btn gold" id="csSave">서명하고 저장하기</button><button type="button" class="mjd-btn line" id="csX" style="margin-top:8px">취소</button></div>';
    ($('mjdOv')||document.body).appendChild(o);   /* 자료실 모양(#mjdOv)을 그대로 쓰게 안에 넣음 */
    var pad=$('csPad'),g=pad.getContext('2d'),on=false,ink=0,lp=null;
    g.lineWidth=7;g.lineCap='round';g.lineJoin='round';g.strokeStyle='#0F2440';
    var pt=function(e){var r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height];};
    pad.onpointerdown=function(e){on=true;lp=pt(e);try{pad.setPointerCapture(e.pointerId);}catch(_e){}e.preventDefault();};
    pad.onpointermove=function(e){if(!on)return;var p=pt(e);g.beginPath();g.moveTo(lp[0],lp[1]);g.lineTo(p[0],p[1]);g.stroke();ink+=Math.abs(p[0]-lp[0])+Math.abs(p[1]-lp[1]);lp=p;};
    pad.onpointerup=pad.onpointercancel=function(){on=false;};
    $('csClr').onclick=function(){g.clearRect(0,0,pad.width,pad.height);ink=0;};
    $('csX').onclick=function(){o.remove();};
    $('csSave').onclick=async function(){
      var er=$('csErr'),bt=$('csSave'),picks={},miss='';er.textContent='';
      CONSENT_ITEMS.forEach(function(it){var v=o.querySelector('input[name="cs_'+it.k+'"]:checked');if(!v){miss=miss||it.t;return;}picks[it.k]=v.value==='1';});
      if(miss){er.textContent='「'+miss+'」을(를) 골라 주세요';return;}
      if(!picks.base){er.textContent='필수 항목에 동의하지 않으시면 동의서를 저장하지 않습니다. 이 고객의 자료는 올리지 말아 주세요.';return;}
      if(ink<150){er.textContent='서명을 해 주세요';return;}
      bt.disabled=true;bt.textContent='저장하는 중…';
      try{
        var b=await consentBlob(consentDraw(c,picks,pad,today()));
        if(!picks.abroad){   /* 구글 드라이브(국외) 보관에 동의하지 않은 고객 — 올리지 않고 이 기기에만 */
          consentSave(b,'개인정보동의서_'+clean(c.name,30)+'_'+today().replace(/-/g,'')+'.png');o.remove();
          alertBox('동의서를 이 기기에만 저장했어요','고객님이 AI 업무 도구 활용과 국외 이전에 동의하지 않으셔서 구글 드라이브에는 올리지 않았습니다. 이 고객의 자료는 자료실에 올리거나 Claude에 물어보지 말아 주세요.');return;
        }
        await ensureCustFolder(c);var sub=await ensureSub(c.id,'info');
        var yes=CONSENT_ITEMS.filter(function(it){return picks[it.k];}).map(function(it){return {base:'필수',abroad:'AI활용',health:'건강정보',mkt:'안내수신'}[it.k];}).join('·');
        var fn=today().replace(/-/g,'')+'_개인정보동의서_'+yes+'.png',ap={jvRole:'file',jvCid:c.id,jvKind:'info',jvConsent:today()};
        var up=await upload({name:fn,parents:[sub],appProperties:ap},b,'image/png');
        if(up&&up.id)S.pin[up.id]={id:up.id,name:up.name||fn,webViewLink:up.webViewLink,createdTime:new Date().toISOString(),size:String(b.size||0),appProperties:ap};   /* 목록에 바로 보이게 */
        o.remove();toast('동의서를 '+c.name+' 고객 폴더에 저장했어요');S.quotaAt=0;loadFiles(c.id);
      }catch(e){bt.disabled=false;bt.textContent='서명하고 저장하기';er.textContent=(e&&e.quota)?'구글 저장공간이 가득 찼어요. 정리한 뒤 다시 눌러 주세요':'저장하지 못했어요. 이 화면을 닫지 말고 잠시 뒤 다시 눌러 주세요';}
    };
  }
  function consentCard(){return consentOk()?('<div class="mjd-card"><p class="mjd-h">✍️ 개인정보 동의서 받기</p><p class="mjd-p">고객 앞에서 이 화면으로 바로 서명받으면 동의서가 이 고객 폴더에 저장돼요. 종이로 받으셨다면 사진을 「기타」로 올려 주세요.</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="mjd-btn gold" id="mjdCsGo" style="flex:1.4;min-width:150px;width:auto">화면에서 서명받기</button><button type="button" class="mjd-btn line" id="mjdCsDl" style="flex:1;min-width:120px;width:auto">빈 양식 받기</button></div></div>'):('<div class="mjd-card"><p class="mjd-h">📝 개인정보 동의서</p><p class="mjd-p">고객 자료를 올리기 전에 개인정보 수집·AI 활용 동의를 먼저 받아 주세요.</p>'
    +'<button type="button" class="mjd-btn line" id="mjdCsSoon" style="margin-top:10px">동의서 양식</button></div>');}   /* ★ [2027-01-02] 양식 공개 전에는 버튼만 두고 준비 중 안내 */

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
      +'<div class="mjd-who"><span>📁</span><span class="nm">'+esc(c.name)+' 고객</span><span class="sb">'+esc(_sb)+'</span><button type="button" id="mjdBackList">‹ 이전 화면</button></div>'
      +'<div class="mjd-card"><p class="mjd-h">'+esc(c.name)+' 고객 자료 올리기</p>'
      +'<p class="mjd-p">파일 이름과 폴더는 자비아가 알아서 정리해요. 주민번호 뒷자리는 가리고 올려 주세요.</p>'
      +'<p class="mjd-sth">① 자료 종류를 고르세요</p>'
      +'<div class="mjd-kinds" id="mjdKinds">'+KINDS.map(function(k){return '<button type="button" data-k="'+k.k+'">'+k.ic+' '+k.l+'<small>'+esc(k.tip||'')+'</small></button>';}).join('')+'</div>'
      +'<p class="mjd-hint" id="mjdHint"></p>'
      +'<p class="mjd-sth">② 날짜·메모를 확인하고 파일을 올리세요</p>'
      +'<div class="mjd-row2"><div><label class="mjd-lab">날짜</label><input class="mjd-inp" type="date" id="mjdDt" value="'+today()+'"></div>'
      +'<div id="mjdOrgW"><label class="mjd-lab" id="mjdOrgL">보험사</label><input class="mjd-inp" id="mjdOrg" maxlength="30"></div></div>'
      +'<div id="mjdDocW" hidden><label class="mjd-lab">자료 이름 (필수)</label><div class="mjd-docs" id="mjdDocs"></div></div>'
      +'<label class="mjd-lab" id="mjdMemoL">짧은 메모 (선택 · 파일 고르기 전에 적어 주세요)</label><input class="mjd-inp" id="mjdMemo" maxlength="40" placeholder="예: 종신보험 리모델링 전">'
      +'<div class="mjd-drop" id="mjdDrop">📎 여기를 눌러 파일 고르기<br><span style="font-size:12px;font-weight:600;color:#9A8350">또는 파일을 끌어다 놓으세요 · PDF·사진·엑셀·워드·파워포인트</span><br><span style="font-size:11.5px;font-weight:600;color:#A8956A">여러 개 한 번에 OK · 파일 1개당 100MB까지 · 한글(hwp)은 PDF로 저장해서</span></div>'
      +'<input type="file" id="mjdFile" multiple style="display:none">'
      +'<div id="mjdUp"></div></div>'
      +consentCard()   /* ★ [2026-12-19] 개인정보 동의서 */
      +'<div class="mjd-card"><p class="mjd-h" style="font-size:14px">올린 자료</p><div id="mjdFiles"><p class="mjd-acc">불러오는 중…</p></div>'
      +(e&&e.card?'<p style="margin:10px 0 0"><a class="mjd-link" style="color:#1B3A5C" target="_blank" rel="noopener" href="https://docs.google.com/document/d/'+esc(e.card)+'/edit">고객카드 열기 ›</a></p>':'')+'</div>';
    $('mjdBackList').onclick=function(){ui.cid=null;renderMain();};
    if($('mjdCsSoon'))$('mjdCsSoon').onclick=function(){alertBox('동의서 양식을 준비하고 있어요','양식은 준비되는 대로 이 자리에서 제공해 드릴게요. 그때까지는 소속 회사에서 쓰시는 개인정보 동의서로 먼저 동의를 받은 뒤 자료를 올려 주세요.');};   /* ★ [2027-01-02] */
    if($('mjdCsGo')){$('mjdCsGo').onclick=function(){consentOpen(c);};$('mjdCsDl').onclick=function(){consentBlank(c);};}   /* ★ [2026-12-19] */
    var setKind=function(k){ui.kind=k;Array.prototype.forEach.call(document.querySelectorAll('#mjdKinds button'),function(x){x.classList.toggle('on',x.getAttribute('data-k')===k);});
      var o=KIND[k]||{};var w=$('mjdOrgW');if(w)w.style.display=o.org?'':'none';var l=$('mjdOrgL');if(l)l.textContent=o.org?(o.org+' (필수)'):'';var i=$('mjdOrg');if(i)i.placeholder=o.orgPh||'';
      var hn=$('mjdHint');if(hn)hn.textContent=KHINT[k]?('💡 자비아 AI가 '+KHINT[k][0]):'';
      ui.doc='';var dw=$('mjdDocW'),dc=$('mjdDocs');
      if(dw){dw.hidden=!o.docs;dc.innerHTML=(o.docs||[]).map(function(n){return '<button type="button" data-d="'+esc(n)+'">'+esc(n)+'</button>';}).join('');
        Array.prototype.forEach.call(dc.querySelectorAll('button'),function(x){x.onclick=function(){ui.doc=x.getAttribute('data-d');
          Array.prototype.forEach.call(dc.querySelectorAll('button'),function(y){y.classList.toggle('on',y===x);});
          var ml=$('mjdMemoL');if(ml)ml.textContent=ui.doc==='직접 입력'?'자료 이름 (필수 · 예: 법인세 신고서)':'짧은 메모 (선택 · 파일 고르기 전에 적어 주세요)';refreshDrop();};});}
      var ml=$('mjdMemoL');if(ml)ml.textContent='짧은 메모 (선택 · 파일 고르기 전에 적어 주세요)';
      refreshDrop();};
    /* 파일 칸 잠금 — 종류를 고르고, 회사명 칸이 있는 종류는 회사명까지 적어야 열림 */
    var orgAsk=function(t){return /명$/.test(t)?t+'을':t+' 이름을';};
    var needOrg=function(){var o=KIND[ui.kind]||{};return !!o.org&&!clean(($('mjdOrg')||{}).value,30);};
    var needDoc=function(){var o=KIND[ui.kind]||{};if(!o.docs)return '';if(!ui.doc)return '자료 이름을 골라 주세요';
      if(ui.doc==='직접 입력'&&!clean(($('mjdMemo')||{}).value,40))return '아래 칸에 자료 이름을 적어 주세요';return '';};
    var refreshDrop=function(){var o=KIND[ui.kind]||{},d=$('mjdDrop');if(!d)return;
      var miss=!o.k?'👆 먼저 위에서 자료 종류를 골라 주세요':(needOrg()?('👆 '+esc(orgAsk(o.org))+' 먼저 적어 주세요'):(needDoc()?('👆 '+needDoc()):''));
      d.classList.toggle('lock',!!miss);
      d.innerHTML=miss||('📎 여기를 눌러 <b>'+esc(o.l)+'</b> 파일 고르기<br><span style="font-size:12px;font-weight:600;color:#9A8350">또는 파일을 끌어다 놓으세요 · PDF·사진·엑셀·워드·파워포인트</span><br><span style="font-size:11.5px;font-weight:600;color:#A8956A">여러 개 한 번에 OK · 파일 1개당 100MB까지 · 한글(hwp)은 PDF로 저장해서</span>');};
    var blockMsg=function(){var o=KIND[ui.kind]||{};if(!o.k){toast('먼저 자료 종류를 골라 주세요');return true;}if(needOrg()){toast(orgAsk(o.org)+' 먼저 적어 주세요');var i=$('mjdOrg');if(i)i.focus();return true;}if(needDoc()){toast(needDoc());return true;}return false;};
    $('mjdOrg').oninput=refreshDrop;$('mjdMemo').oninput=refreshDrop;
    $('mjdDt').onchange=function(){if(!this.value)this.value=today();};
    Array.prototype.forEach.call(document.querySelectorAll('#mjdKinds button'),function(x){x.onclick=function(){setKind(x.getAttribute('data-k'));
      var h=$('mjdHint');if(h){try{h.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}}};});
    setKind(ui.kind);
    var fi=$('mjdFile'),dr=$('mjdDrop');
    dr.onclick=function(){if(blockMsg())return;fi.click();};
    fi.onchange=function(){if(fi.files&&fi.files.length)uploadFiles(c,Array.prototype.slice.call(fi.files));fi.value='';};
    dr.ondragover=function(ev){ev.preventDefault();dr.classList.add('over');};
    dr.ondragleave=function(){dr.classList.remove('over');};
    dr.ondrop=function(ev){ev.preventDefault();dr.classList.remove('over');if(blockMsg())return;var fs=ev.dataTransfer&&ev.dataTransfer.files;if(fs&&fs.length)uploadFiles(c,Array.prototype.slice.call(fs));};
    loadFiles(cid);
  }
  function mkName(kind,date,org,memo,orig,conv,doc,multi){
    var base=String(orig).replace(/\.[^.]+$/,''),ext=conv?'':((String(orig).match(/\.[^.]+$/)||[''])[0]);
    var y=String(date||today()).slice(0,4),ymd=String(date||today()).replace(/-/g,'');
    var m=clean(memo,40)||clean(base,60)||'자료';
    if(kind==='policy')return y+'_'+(clean(org,30)?clean(org,30)+'_':'')+m+ext;
    if(kind==='terms')return y+'_'+(clean(org,30)?clean(org,30)+'_':'')+m+(/약관/.test(m)?'':'_약관')+ext;
    if(kind==='fin'){var cu=doc==='직접 입력',dn=cu?clean(memo,40):(doc?clean(doc,20):''),mo=cu?'':clean(memo,40);
      return [y,dn,clean(org,30),mo||((dn&&!multi)?'':clean(base,60)||'자료')].filter(Boolean).join('_')+ext;}
    return ymd+'_'+KIND[kind].l+(clean(org,30)?'_'+clean(org,30):'')+'_'+m+ext;
  }
  var _custP={};   /* ★ [2026-12-10] 같은 고객 폴더를 동시에 두 번 만들지 않게 */
  async function ensureCustFolder(c){
    var root=await ensureRoot(),map=await loadMap(root);
    if(!map[c.id]||!map[c.id].f){
      if(!_custP[c.id])_custP[c.id]=syncOne(c,map,root).then(function(){lsSet('map',map);delete _custP[c.id];},function(er){delete _custP[c.id];throw er;});
      await _custP[c.id];
    }
    return map[c.id];
  }
  async function uploadFiles(c,files){
    var box=$('mjdUp');if(!box)return;
    var kind=ui.kind;if(!kind||!KIND[kind]){toast('먼저 자료 종류를 골라 주세요');return;}
    var date=($('mjdDt')||{}).value||today(),org=($('mjdOrg')||{}).value||'',memo=($('mjdMemo')||{}).value||'';
    if(KIND[kind].org&&!clean(org,30)){toast(KIND[kind].org+(/명$/.test(KIND[kind].org)?'을':' 이름을')+' 먼저 적어 주세요');return;}
    var doc=ui.doc||'';if(KIND[kind].docs&&(!doc||(doc==='직접 입력'&&!clean(memo,40)))){toast('자료 이름을 먼저 정해 주세요');return;}
    try{if(!S.quota)await getQuota();}catch(_q){}
    var need=files.reduce(function(t,f){return t+((isHwp(f.name)||f.size>MAX_BYTES)?0:f.size);},0);
    if(need>quotaLeft()){toast('남은 구글 저장공간('+gb(quotaLeft())+')보다 커요. 저장공간을 정리하고 올려 주세요');return;}
    var full=false,okN=0;
    box.innerHTML='';   /* 올리기 결과는 이번에 올린 것만 보여 줌 */
    for(var i=0;i<files.length;i++){
      var f=files[i],line=document.createElement('div');line.className='mjd-file';
      line.innerHTML='<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(f.name)+'</span><b class="st" style="flex-shrink:0;font-size:12px;color:#8A6D2F">올리는 중…</b>';
      box.appendChild(line);var st=line.querySelector('.st');
      if(isHwp(f.name)){st.textContent='한글 파일은 PDF로 저장해서 올려 주세요';st.style.color='#B3261E';continue;}
      if(f.size>MAX_BYTES){st.textContent='100MB까지 올릴 수 있어요';st.style.color='#B3261E';continue;}
      if(full){st.textContent='구글 저장공간이 가득 찼어요';st.style.color='#B3261E';continue;}
      try{
        await ensureCustFolder(c);
        var sub=await ensureSub(c.id,kind),conv=convOf(f.name);
        var upR=await upload({name:mkName(kind,date,org,((files.length>1&&doc!=='직접 입력')?'':memo),f.name,conv,doc,files.length>1),mimeType:conv||undefined,parents:[sub],
          appProperties:{jvRole:'file',jvCid:c.id,jvKind:kind}},f,mimeOf(f.name,f.type));
        if(upR&&upR.id)line.setAttribute('data-fid',upR.id);
        if(upR&&upR.id)S.pin[upR.id]={id:upR.id,name:upR.name,webViewLink:upR.webViewLink,createdTime:new Date().toISOString(),size:String(f.size||0),appProperties:{jvRole:'file',jvCid:c.id,jvKind:kind}};
        st.textContent='✓ 저장됐어요';st.style.color='#1F7A3E';okN++;
      }catch(e){if(e&&e.quota){full=true;st.textContent='구글 저장공간이 가득 찼어요';}else st.textContent='잠시 뒤 다시 올려 주세요';st.style.color='#B3261E';}
    }
    S.quotaAt=0;if(full)toast('구글 저장공간이 가득 찼어요. 정리한 뒤 다시 올려 주세요');
    if(okN&&KHINT[kind]){var ask='자비아, '+KHINT[kind][1].replace('{c}',clean(c.name,30)).replace('{o}',clean(org,30)||clean(c.company,30)||clean(c.name,30));
      var tip=document.createElement('div');tip.className='mjd-wt';tip.style.marginTop='10px';
      tip.innerHTML='<b>✓ 올렸어요. 이제 Claude에서 이렇게 말해 보세요</b><div class="mjd-q"><span>“'+esc(ask)+'”</span><button type="button" data-mjdq="up">복사</button></div>';
      box.appendChild(tip);wireQs();}
    var mm=$('mjdMemo');if(mm){mm.value='';try{mm.dispatchEvent(new Event('input'));}catch(e){}}
    loadFiles(c.id);
  }
  function loadFiles(cid){
    var box=$('mjdFiles');if(!box)return;
    S.allFilesAt=0;   /* 전체 목록도 새로 받게 */
    fbMount(box,{mode:'cust',cid:cid});
  }

  /* ───────── 올린 자료 보기·찾기·삭제 — 고객별(cust)·전체(all) 공용 ───────── */
  var FB=null;
  var FB_FIELDS='id,name,webViewLink,createdTime,appProperties,size';
  function fbDate(t){var m=String(t||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?(m[1].slice(2)+'.'+m[2]+'.'+m[3]):'';}
  function fbSize(n){n=Number(n||0);if(!n)return '';return n>=1048576?(Math.round(n/104857.6)/10)+'MB':Math.max(1,Math.round(n/1024))+'KB';}
  function fbCustMap(){var m={};customersNow().forEach(function(c){if(c&&c.id)m[c.id]=c;});return m;}
  async function allFiles(force){
    if(!force&&S.allFiles&&Date.now()-(S.allFilesAt||0)<60000)return S.allFiles;
    var fs=await dlist(prop('jvRole','file'),FB_FIELDS,'createdTime desc');
    S.allFiles=fs;S.allFilesAt=Date.now();return fs;
  }
  function fbMount(box,opt){
    FB={box:box,mode:opt.mode,cid:opt.cid||null,files:[],kind:'',q:'',sort:'new',limit:opt.mode==='all'?50:20,sel:{},cm:fbCustMap()};
    box.innerHTML='<p class="mjd-acc">불러오는 중…</p>';
    var my=FB;
    var load=opt.mode==='all'?allFiles(opt.force):dlist(prop('jvCid',opt.cid)+' and '+prop('jvRole','file'),FB_FIELDS,'createdTime desc');
    return load.then(function(fs){
      if(FB!==my||!document.body.contains(box))return;
      if(my.mode==='cust'&&ui.cid!==my.cid)return;
      my.files=fbFix(fs,my.mode==='cust'?my.cid:null);fbHead();fbBody();
    }).catch(function(){if(FB===my)box.innerHTML='<p class="mjd-acc">목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';});
  }
  function fbCust(f){var cid=(f.appProperties||{}).jvCid;return FB.cm[cid]||null;}
  function fbMatch(f){
    if(FB.kind&&(f.appProperties||{}).jvKind!==FB.kind)return false;
    var q=String(FB.q||'').trim().toLowerCase();if(!q)return true;
    var c=fbCust(f)||{},k=KIND[(f.appProperties||{}).jvKind]||{};
    if(FB.hit&&FB.hitQ===q&&FB.hit[f.id])return true;   /* ★ [2026-12-23] 파일 속 내용에 있는 것 */
    return [f.name,c.name,c.company,k.l].join(' ').toLowerCase().indexOf(q)>=0;
  }
  /* ★ [2026-12-23] 파일 속 내용으로 찾기 — 구글 드라이브 내용 검색(fullText). 이름으로 찾은 것을 먼저 보이고 내용 결과를 뒤에 더한다 */
  async function fbDeep(){
    var my=FB,q=String(FB.q||'').trim().toLowerCase();if(q.length<2||FB.hitQ===q)return;
    FB.hitQ=q;FB.hit=null;FB.deep='load';fbBody();
    try{
      var fs=await dlist("fullText contains '"+qv(q)+"' and "+prop('jvRole','file')+(FB.mode==='cust'?' and '+prop('jvCid',FB.cid):''),'id');
      if(FB!==my||FB.hitQ!==q)return;FB.hit={};fs.forEach(function(f){FB.hit[f.id]=1;});FB.deep='';
    }catch(e){if(FB!==my||FB.hitQ!==q)return;FB.deep='fail';}
    fbBody();
  }
  function fbList(){
    var L=FB.files.filter(fbMatch);
    if(FB.sort==='old')L.reverse();
    else if(FB.sort==='cust'&&FB.mode==='all'){L.sort(function(a,b){var x=(fbCust(a)||{}).name||'힣',y=(fbCust(b)||{}).name||'힣';return x<y?-1:x>y?1:(a.createdTime<b.createdTime?1:-1);});}
    else if(FB.mode==='cust'){var ord={};KINDS.forEach(function(k,i){ord[k.k]=i;});L.sort(function(a,b){var x=ord[(a.appProperties||{}).jvKind],y=ord[(b.appProperties||{}).jvKind];x=x==null?99:x;y=y==null?99:y;return x-y||(a.createdTime<b.createdTime?1:-1);});}
    return L;
  }
  function fbHead(){
    var n=FB.files.length;
    if(!n){FB.box.innerHTML='<p class="mjd-acc">'+(FB.mode==='all'?'아직 올린 자료가 없어요. 고객을 골라 자료를 올려 보세요.':'아직 올린 자료가 없어요.')+'</p>';return;}
    var cnt={};FB.files.forEach(function(f){var k=(f.appProperties||{}).jvKind||'';cnt[k]=(cnt[k]||0)+1;});
    var chips='<button type="button" data-fbk="" class="on">전체 '+n+'</button>'+KINDS.filter(function(k){return cnt[k.k];}).map(function(k){return '<button type="button" data-fbk="'+k.k+'">'+k.ic+' '+esc(k.l)+' '+cnt[k.k]+'</button>';}).join('');
    var big=FB.mode==='all'||n>8;
    FB.box.innerHTML=(big?'<div class="mjd-fbchips">'+chips+'</div>'
        +'<div class="mjd-fbbar"><input class="mjd-srch" id="mjdFbQ" type="search" placeholder="'+(FB.mode==='all'?'고객 이름·파일 이름·파일 속 내용으로 찾기':'파일 이름·파일 속 내용으로 찾기')+'">'
        +'<select id="mjdFbS" class="mjd-fbsel"><option value="new">최신순</option><option value="old">오래된순</option>'+(FB.mode==='all'?'<option value="cust">고객별로 묶기</option>':'')+'</select></div>':'')
      +'<label class="mjd-fball"><input type="checkbox" id="mjdFbAll"> 보이는 자료 모두 선택</label>'
      +'<div id="mjdFbBody"></div><div id="mjdFbSel" class="mjd-fbsel-bar" hidden></div>';
    Array.prototype.forEach.call(FB.box.querySelectorAll('[data-fbk]'),function(b){b.onclick=function(){FB.kind=b.getAttribute('data-fbk');FB.limit=FB.mode==='all'?50:20;
      Array.prototype.forEach.call(FB.box.querySelectorAll('[data-fbk]'),function(x){x.classList.toggle('on',x===b);});fbBody();};});
    var q=$('mjdFbQ');if(q){var go=function(){FB.q=q.value;FB.limit=FB.mode==='all'?50:20;fbBody();clearTimeout(q._d);q._d=setTimeout(fbDeep,600);};
      q.oninput=function(){clearTimeout(q._t);q._t=setTimeout(go,200);};q.addEventListener('compositionend',function(){clearTimeout(q._t);q._t=setTimeout(go,0);});}
    var s=$('mjdFbS');if(s)s.onchange=function(){FB.sort=s.value;fbBody();};
    $('mjdFbAll').onchange=function(){var on=this.checked;fbList().slice(0,FB.limit).forEach(function(f){if(on)FB.sel[f.id]=1;else delete FB.sel[f.id];});fbBody();};
  }
  function fbRow(f){
    var a=f.appProperties||{},k=KIND[a.jvKind]||null,c=fbCust(f);
    var sub=[FB.mode==='all'?(c?'<button type="button" class="mjd-fbc" data-fbc="'+esc(a.jvCid)+'">'+esc(c.name)+(c.company?' · '+esc(c.company):'')+'</button>':'<span>목록에 없는 고객</span>'):'',
      k?esc(k.l):'',fbDate(f.createdTime),fbSize(f.size),FB.q&&FB.hit&&FB.hitQ===String(FB.q).trim().toLowerCase()&&FB.hit[f.id]?'<b style="color:#1F7A45">내용에 있음</b>':''].filter(Boolean).join(' · ');
    return '<div class="mjd-frow" data-id="'+esc(f.id)+'"><input type="checkbox" class="mjd-ck"'+(FB.sel[f.id]?' checked':'')+' aria-label="선택">'
      +'<span class="ic">'+(k?k.ic:'📎')+'</span><div class="mt"><a href="'+esc(f.webViewLink||'#')+'" target="_blank" rel="noopener">'+esc(f.name)+'</a><small>'+sub+'</small></div>'
      +'<button type="button" class="mjd-del">삭제</button></div>';
  }
  function fbBody(){
    var bd=$('mjdFbBody');if(!bd)return;
    var L=fbList(),show=L.slice(0,FB.limit),h='',last=null;
    show.forEach(function(f){
      var a=f.appProperties||{},g=null;
      if(FB.mode==='cust'&&FB.sort==='new'&&!FB.kind)g=(KIND[a.jvKind]||{l:'기타'}).l;
      if(FB.mode==='all'&&FB.sort==='cust'){var c=fbCust(f);g=c?c.name:'목록에 없는 고객';}
      if(g!=null&&g!==last){var n=L.filter(function(x){var b=x.appProperties||{};return FB.mode==='cust'?(KIND[b.jvKind]||{l:'기타'}).l===g:(((fbCust(x)||{}).name)||'목록에 없는 고객')===g;}).length;
        h+='<p class="mjd-fbg">'+esc(g)+' <span>'+n+'개</span>'+(FB.mode==='all'&&a.jvCid&&fbCust(f)?' <button type="button" class="mjd-fbc" data-fbc="'+esc(a.jvCid)+'">자료 올리기 ›</button>':'')+'</p>';last=g;}
      h+=fbRow(f);
    });
    if(!L.length)h=FB.q&&FB.deep==='load'?'':'<p class="mjd-acc">찾는 자료가 없어요.</p>';
    if(FB.q&&FB.deep==='load')h+='<p class="mjd-acc">파일 속 내용도 찾는 중…</p>';
    if(FB.q&&FB.deep==='fail')h+='<p class="mjd-acc">파일 속 내용은 찾지 못했어요. 이름으로 찾은 것만 보여 드려요.</p>';
    if(L.length>show.length)h+='<button type="button" class="mjd-btn line" id="mjdFbMore" style="margin-top:10px">더 보기 (남은 '+(L.length-show.length)+'개)</button>';
    h+='<p class="mjd-acc" style="margin-top:8px">'+(FB.q||FB.kind?'찾은 자료 '+L.length+'개 · ':'')+'전체 '+FB.files.length+'개</p>';
    bd.innerHTML=h;
    var mo=$('mjdFbMore');if(mo)mo.onclick=function(){FB.limit+=FB.mode==='all'?100:50;fbBody();};
    Array.prototype.forEach.call(bd.querySelectorAll('[data-fbc]'),function(b){b.onclick=function(){openCust(b.getAttribute('data-fbc'));};});
    Array.prototype.forEach.call(bd.querySelectorAll('.mjd-frow'),function(row){
      var id=row.getAttribute('data-id');
      row.querySelector('.mjd-ck').onchange=function(){if(this.checked)FB.sel[id]=1;else delete FB.sel[id];fbSelBar();};
      var del=row.querySelector('.mjd-del');
      del.onclick=function(){
        var nx=row.nextElementSibling;if(nx&&nx.classList.contains('mjd-delq'))return;
        var q=document.createElement('div');q.className='mjd-delq';
        q.innerHTML='<span>이 파일을 지울까요? 드라이브 휴지통으로 옮겨지고 30일 안에는 되살릴 수 있어요.</span><span class="bt"><button type="button" class="no">취소</button><button type="button" class="yes">삭제</button></span>';
        row.after(q);del.style.visibility='hidden';
        q.querySelector('.no').onclick=function(){q.remove();del.style.visibility='';};
        q.querySelector('.yes').onclick=async function(){var y=this;y.disabled=true;y.textContent='지우는 중…';
          try{await trash(id);fbGone([id]);toast('휴지통으로 옮겼어요');}
          catch(e){y.disabled=false;y.textContent='삭제';toast('지우지 못했어요. 잠시 뒤 다시 해 주세요');}};
      };
    });
    var all=$('mjdFbAll');if(all){var vis=show.map(function(f){return f.id;});all.checked=vis.length>0&&vis.every(function(i){return FB.sel[i];});}
    fbSelBar();
  }
  /* 방금 지우거나 되살린 파일 — 드라이브 목록 반영이 늦어도 화면엔 바로 맞게 */
  S.gone=S.gone||{};S.pin=S.pin||{};S.goneMeta=S.goneMeta||{};
  function fbFix(fs,cid){
    var seen={},out=[];
    fs.forEach(function(f){if(S.gone[f.id])return;seen[f.id]=1;out.push(f);});
    Object.keys(S.pin).forEach(function(id){var f=S.pin[id];if(seen[id]||S.gone[id])return;if(cid&&(f.appProperties||{}).jvCid!==cid)return;out.push(f);});
    out.sort(function(a,b){return a.createdTime<b.createdTime?1:a.createdTime>b.createdTime?-1:0;});
    return out;
  }
  function fbGone(ids){
    ids.forEach(function(i){S.gone[i]=1;delete S.pin[i];var f=FB.files.find(function(x){return x.id===i;});if(f)S.goneMeta[i]=Object.assign({},f,{trashedTime:new Date().toISOString()});});
    var g={};ids.forEach(function(i){g[i]=1;delete FB.sel[i];
      var ln=document.querySelector('#mjdUp [data-fid="'+i+'"] .st');if(ln){ln.textContent='🗑 지웠어요';ln.style.color='#8A93A8';}});
    var up=$('mjdUp');
    if(up&&up.querySelector('[data-fid]')&&!Array.prototype.some.call(up.querySelectorAll('[data-fid] .st'),function(x){return /저장됐어요/.test(x.textContent);})){var tp=up.querySelector('.mjd-wt');if(tp)tp.remove();}
    FB.files=FB.files.filter(function(f){return !g[f.id];});
    if(S.allFiles)S.allFiles=S.allFiles.filter(function(f){return !g[f.id];});
    if(S.allFiles)Array.prototype.forEach.call(document.querySelectorAll('#mjdOv .mjd-tabn'),function(x){x.textContent=S.allFiles.length+'건';});
    fbHead();if(FB.files.length)fbBody();
  }
  function fbSelBar(){
    var bar=$('mjdFbSel');if(!bar)return;
    var ids=Object.keys(FB.sel).filter(function(i){return FB.files.some(function(f){return f.id===i;});});
    bar.hidden=!ids.length;if(!ids.length){bar.innerHTML='';return;}
    bar.innerHTML='<span><b>'+ids.length+'개</b> 선택</span><span class="bt"><button type="button" class="no" id="mjdFbClr">선택 해제</button><button type="button" class="yes" id="mjdFbDel">선택한 '+ids.length+'개 삭제</button></span>';
    $('mjdFbClr').onclick=function(){FB.sel={};fbBody();};
    $('mjdFbDel').onclick=function(){
      bar.innerHTML='<span><b>'+ids.length+'개 파일</b>을 지울까요? 드라이브 휴지통으로 옮겨지고 30일 안에는 되살릴 수 있어요.</span><span class="bt"><button type="button" class="no" id="mjdFbNo">취소</button><button type="button" class="yes" id="mjdFbYes">'+ids.length+'개 삭제</button></span>';
      $('mjdFbNo').onclick=fbSelBar;
      $('mjdFbYes').onclick=async function(){
        var done=[],y=this;y.disabled=true;$('mjdFbNo').disabled=true;
        var errs=await pool(ids,4,async function(id){await trash(id);done.push(id);y.textContent='지우는 중… '+done.length+'/'+ids.length;});
        fbGone(done);toast(errs?(done.length+'개를 지웠어요. '+errs+'개는 지우지 못했어요'):(done.length+'개를 휴지통으로 옮겼어요'));
      };
    };
  }
  function renderAll(){
    ui.cid=null;
    var b=shell();
    b.innerHTML=steps(2)+'<div class="mjd-card">'+tabs('all')+'<div class="mjd-fbtop"><p class="mjd-h" style="margin:0">📂 올린 자료 전체</p><button type="button" class="mjd-link" id="mjdTrashGo">🗑 최근 지운 자료</button></div>'
      +'<p class="mjd-p">모든 고객의 자료를 한곳에서 찾고 지울 수 있어요. 고객 이름을 누르면 그 고객 자료 올리기로 가요.</p><div id="mjdFB"></div></div>';
    wireTabs();
    $('mjdTrashGo').onclick=renderTrash;
    fbMount($('mjdFB'),{mode:'all'});
  }
  /* 최근 지운 자료 — 자비아가 올린 파일 중 휴지통에 있는 것(30일 안), 되살리기 */
  function renderTrash(){
    ui.cid=null;
    var b=shell();
    b.innerHTML=steps(2)+'<div class="mjd-card">'+tabs('all')+'<div class="mjd-fbtop"><p class="mjd-h" style="margin:0">🗑 최근 지운 자료</p><button type="button" class="mjd-link" id="mjdTrashBack">← 올린 자료 전체</button></div>'
      +'<p class="mjd-p">지운 자료는 30일 동안 구글 드라이브 휴지통에 남아 있어요. [되살리기]를 누르면 원래 고객 폴더로 돌아가요.</p><div id="mjdTB"><p class="mjd-acc">불러오는 중…</p></div></div>';
    wireTabs();
    $('mjdTrashBack').onclick=renderAll;
    var box=$('mjdTB'),cm=fbCustMap();
    var q=prop('jvRole','file')+' and trashed=true';
    dfetch('/drive/v3/files?q='+enc(q)+'&spaces=drive&pageSize=1000&orderBy='+enc('modifiedTime desc')+'&fields='+enc('files(id,name,appProperties,trashedTime,modifiedTime)'))
      .then(function(r){return r.json();}).then(function(j){
        var fs=(j.files||[]).filter(function(f){return !S.pin[f.id];}),have={};fs.forEach(function(f){have[f.id]=1;});
        Object.keys(S.goneMeta).forEach(function(id){if(S.gone[id]&&!have[id])fs.unshift(S.goneMeta[id]);});
        if(!document.body.contains(box))return;
        if(!fs.length){box.innerHTML='<p class="mjd-acc">최근 지운 자료가 없어요.</p>';return;}
        box.innerHTML=fs.map(function(f){var a=f.appProperties||{},k=KIND[a.jvKind]||null,c=cm[a.jvCid];
          var t=Date.parse(f.trashedTime||f.modifiedTime||'')||Date.now(),left=Math.max(0,30-Math.floor((Date.now()-t)/86400000));
          return '<div class="mjd-frow" data-id="'+esc(f.id)+'"><span class="ic">'+(k?k.ic:'📎')+'</span><div class="mt"><a>'+esc(f.name)+'</a><small>'+esc(c?c.name:'목록에 없는 고객')+(k?' · '+esc(k.l):'')+' · '+left+'일 뒤 완전 삭제</small></div>'
            +'<button type="button" class="mjd-res">되살리기</button></div>';}).join('');
        Array.prototype.forEach.call(box.querySelectorAll('.mjd-res'),function(bt){bt.onclick=async function(){
          var row=bt.closest('.mjd-frow');bt.disabled=true;bt.textContent='되살리는 중…';
          try{var id=row.getAttribute('data-id');await patchMeta(id,{trashed:false});
            delete S.gone[id];delete S.goneMeta[id];
            try{var r=await dfetch('/drive/v3/files/'+id+'?fields='+enc(FB_FIELDS));var f=await r.json();if(f&&f.id){S.pin[id]=f;
              if(S.allFiles&&!S.allFiles.some(function(x){return x.id===id;})){S.allFiles.unshift(f);}}}catch(_g){}
            var n=S.allFiles?S.allFiles.length:null;if(n!=null)Array.prototype.forEach.call(document.querySelectorAll('#mjdOv .mjd-tabn'),function(x){x.textContent=n+'건';});
            bt.outerHTML='<button type="button" class="mjd-res done">✓ 되살림 · 보기 ›</button>';
            row.querySelector('.mjd-res').onclick=renderAll;
            toast('되살렸어요. 올린 자료 전체에 바로 보여요');}
          catch(e){bt.disabled=false;bt.textContent='되살리기';toast('되살리지 못했어요. 잠시 뒤 다시 해 주세요');}};});
      }).catch(function(){box.innerHTML='<p class="mjd-acc">목록을 불러오지 못했어요.</p>';});
  }

  /* 연결 끄기 */
  function renderOff(){
    var b=shell();
    b.innerHTML='<div class="mjd-card"><p class="mjd-h">드라이브 자동 정리를 끌까요?</p>'
      +'<p class="mjd-p">끄면 앞으로 등록·수정하는 고객이 「자비아 고객자료」 폴더에 반영되지 않아요. 이미 만들어진 폴더와 파일은 회원님 드라이브에 그대로 남아요.</p>'
      +'<div class="mjd-row2" style="margin-top:14px"><button type="button" class="mjd-btn line" id="mjdNo">취소</button><button type="button" class="mjd-btn" id="mjdYes">자동 정리 끄기</button></div></div>';
    $('mjdNo').onclick=renderMain;
    $('mjdYes').onclick=async function(){
      try{if(window.__mjdConsent&&window.__mjdConsent.set)await window.__mjdConsent.set({on:false});}catch(e){}
      lsSet('on',false);toast('드라이브 자동 정리를 껐어요');close();
    };
  }

  /* ───────── 열기 ───────── */
  async function mjdOpen(opt){
    opt=opt||{};ui.pullTried=false;ui.pullSt='';   /* ★ [2026-12-23] 열 때마다 드라이브 불러오기 1회 허용 */
    try{await waitFor(function(){return window.ccStorage&&window.ccStorage.orgCheck;},6000);if(window.ccStorage&&window.ccStorage.orgCheck)await window.ccStorage.orgCheck();}catch(e){}   /* ★ [2026-12-23] 회사 드라이브 구성원인지 먼저 */
    {var om=orgMem();if(om&&!om.on){renderOrgWait(om);return;}}
    if(!allowed()){
      await waitFor(function(){return window.__ccOwnerView===true&&!!orgInfo();},6000);
      if(soon()){renderSoon();return;}
      if(!allowed()){toast('자비아 AI 고객 자료실은 준비 중이에요');return;}
    }
    shell().innerHTML='<p class="mjd-acc" style="text-align:center;padding:40px 0">불러오는 중…</p>';
    await waitFor(function(){return window.ccStorage&&window.__mpcEnsureCustomers;},10000);
    if(orgMem()){   /* ★ [2026-12-26] */
      if(!lsGet('on4',false)){try{if(await window.__mjdConsent.orgGet())lsSet('on4',true);}catch(e){}}
    }else if(!lsGet('on',false)){
      try{var c=window.__mjdConsent&&window.__mjdConsent.get?await window.__mjdConsent.get():null;if(c&&c.on===true&&(c.ver||0)>=VER)lsSet('on',true);}catch(e){}
    }
    if(!lsGet(onK(),false)){renderConsent();return;}
    if(!lsGet('first',0)){if(await alreadyReady())return;firstSync();return;}
    if(opt.cid){openCust(opt.cid);return;}
    renderMain();
    if(!S.busy&&Date.now()-lsGet('last',0)>10*60*1000){ensureCustomers().then(function(l){return l.length?syncAll(l):null;}).then(function(){if(ui.open&&!ui.cid)renderMain();}).catch(function(){});}
  }
  window.mjdOpen=mjdOpen;

  /* ═══ ★ [2026-12-23] 회사 드라이브 구성원 — 자료는 구글 화면이 아니라 「화면 안 미리보기」로만 본다(내려받기·인쇄 단추 없음)
     자료 목록·고객카드의 구글 링크를 누르면 가로채서 서버(orgDrive)를 거쳐 받은 내용을 이 창 안에 그린다.
     PDF 는 pdf.js(cdnjs) 로 쪽마다 그림 — 휴대폰에서도 내려받기 없이 보임 · 구글 문서·시트·슬라이드는 PDF 로 바꿔 받음 ═══ */
  function pvIdOf(href){var m=String(href||'').match(/^https:\/\/(?:drive|docs)\.google\.com\/(?:file|document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{10,})/);return m?m[1]:'';}
  document.addEventListener('click',function(ev){
    try{if(!orgMem())return;var a=ev.target&&ev.target.closest&&ev.target.closest('a[href]');if(!a)return;
      var id=pvIdOf(a.getAttribute('href'));if(!id)return;ev.preventDefault();ev.stopPropagation();orgPreview(id);}catch(e){}
  },true);
  var _pdfjs=null;
  function pdfjs(){if(_pdfjs)return _pdfjs;_pdfjs=new Promise(function(res,rej){if(window.pdfjsLib)return res(window.pdfjsLib);
    var sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    sc.onload=function(){try{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';res(window.pdfjsLib);}catch(e){rej(e);}};
    sc.onerror=function(){_pdfjs=null;rej(new Error('pdfjs'));};document.head.appendChild(sc);});return _pdfjs;}
  async function orgPreview(id){
    var ov=document.createElement('div');ov.id='mjdPv';
    ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.82);display:flex;flex-direction:column';
    ov.innerHTML='<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;background:#0F1B33;color:#fff"><b id="mjdPvT" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px">불러오는 중…</b>'
      +'<button type="button" id="mjdPvX" style="border:none;background:#fff;color:#0F1B33;border-radius:8px;padding:7px 14px;font-weight:800;font-family:inherit;cursor:pointer">닫기</button></div>'
      +'<div id="mjdPvB" style="flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px;text-align:center" oncontextmenu="return false"></div>';
    document.body.appendChild(ov);
    var urls=[];var done=function(){urls.forEach(function(u){try{URL.revokeObjectURL(u);}catch(e){}});try{ov.remove();}catch(e){}};
    $('mjdPvX').onclick=done;
    var B=$('mjdPvB'),T=$('mjdPvT');var msg=function(t){B.innerHTML='<p style="color:#fff;font-size:14px;line-height:1.7;margin-top:40px">'+t+'</p>';};
    try{
      var m=await (await dfetch('/drive/v3/files/'+id+'?fields=id,name,mimeType,size')).json();T.textContent=m.name||'자료';
      var mt=String(m.mimeType||''),gapp=/^application\/vnd\.google-apps\./.test(mt);
      if(gapp&&/folder/.test(mt)){msg('폴더는 미리 볼 수 없어요.');return;}
      var r=await dfetch('/drive/v3/files/'+id+(gapp?'/export?mimeType='+encodeURIComponent('application/pdf'):'?alt=media'));
      var blob=await r.blob();var type=gapp?'application/pdf':(mt||blob.type||'');
      if(/^image\//.test(type)){var u=URL.createObjectURL(blob);urls.push(u);B.innerHTML='<img src="'+u+'" alt="" draggable="false" style="max-width:100%;height:auto;background:#fff;border-radius:6px">';return;}
      if(/pdf/.test(type)||/\.pdf$/i.test(m.name||'')){
        var lib=await pdfjs();var doc=await lib.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;B.innerHTML='';
        var W=Math.min(B.clientWidth-24,900);
        for(var i=1;i<=Math.min(doc.numPages,60);i++){
          var pg=await doc.getPage(i);var v1=pg.getViewport({scale:1});var sc=W/v1.width;var v=pg.getViewport({scale:sc*(window.devicePixelRatio||1)});
          var cv=document.createElement('canvas');cv.width=v.width;cv.height=v.height;cv.style.cssText='width:'+Math.round(v1.width*sc)+'px;max-width:100%;height:auto;display:block;margin:0 auto 10px;background:#fff;border-radius:4px';
          B.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;if(!document.getElementById('mjdPv'))return;
        }
        if(doc.numPages>60)B.insertAdjacentHTML('beforeend','<p style="color:#fff;font-size:13px">앞 60쪽까지 보여 드려요 (전체 '+doc.numPages+'쪽)</p>');
        return;
      }
      if(/^text\//.test(type)&&blob.size<2e6){var t=await blob.text();B.innerHTML='<pre style="text-align:left;white-space:pre-wrap;word-break:break-all;background:#fff;color:#111;padding:14px;border-radius:6px;font-size:13px;line-height:1.6">'+esc(t)+'</pre>';return;}
      msg('이 형식('+esc((m.name||'').split('.').pop()||'파일')+')은 화면에서 미리 볼 수 없어요.<br>자비아 AI에게 「이 자료 내용 알려 줘」라고 물어보시면 읽어 드려요.');
    }catch(e){msg('자료를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'+(e&&e.userMsg?'<br>'+esc(e.userMsg):''));}
  }

  /* 기존 고객입력 화면의 안내 띠 */
  window.mjdBannerHtml=function(){
    if(soon())return '<div style="background:#F4F7FB;border:1px solid #DDE3EC;border-radius:11px;padding:10px 12px;margin-bottom:10px;font-size:12.5px;line-height:1.6;color:#475569">📁 <b style="color:#15294A">자비아 AI 고객 자료실</b> — '+SOON_TXT+'이에요. 조금만 기다려 주세요.</div>';
    if(!allowed())return '';
    if(isOn())return '<div style="background:#EEF8F1;border:1px solid #9BC9A8;border-radius:11px;padding:10px 12px;margin-bottom:10px;font-size:12.5px;line-height:1.6;color:#1F5133">✅ 여기서 등록해도 자비아 AI에 자동으로 연결돼요. 증권 등 자료 파일은 <button type="button" onclick="window.mjdOpen()" style="border:0;background:none;padding:0;color:#15294A;font-weight:800;text-decoration:underline;font-size:12.5px;font-family:inherit;cursor:pointer">자비아 AI 고객 자료실</button>에서 올려 주세요.</div>';
    return '<div style="background:#FFF8E7;border:1.5px solid #E0C36B;border-radius:12px;padding:12px 13px;margin-bottom:10px">'
      +'<b style="display:block;font-size:13.5px;color:#15294A">🤖 이제 고객 등록은 「자비아 AI 고객 자료실」에서 하세요</b>'
      +'<div style="font-size:12.5px;color:#5C6678;line-height:1.6;margin-top:4px">등록한 고객과 자료를 자비아 AI가 바로 알고, 「자비아, 김민수 대표 증권 분석해 줘」처럼 말만 하면 찾아 드려요.</div>'
      +'<button type="button" onclick="window.mjdOpen()" style="margin-top:9px;width:100%;border:0;border-radius:10px;background:#15294A;color:#fff;padding:11px 0;font-size:13.5px;font-weight:800;font-family:inherit;cursor:pointer">자비아 AI 고객 자료실로 가기 ›</button></div>';
  };
  /* 고객 상세 「📎 파일 첨부」 — 연결을 켠 회원은 자료실로 */
  window.mjdAttachHook=function(cid){
    if(!isOn()||!cid)return false;
    mjdOpen({cid:cid});return true;
  };

  window.MJD={open:mjdOpen,sync:function(){return isOn()?syncAll(customersNow()):Promise.resolve(null);},isOn:isOn,allowed:allowed};
})();
