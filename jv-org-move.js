/* ═══ ★ [2026-12-26] 기존 회원 고객 자료 옮기기 (jv-org-move.js)
   이미 쓰던 회원이 단체(회사 드라이브) 구성원으로 전환되면, 본인 구글 드라이브에 있던 고객 자료를 회사 드라이브의 내 폴더로 한 번 옮긴다.
   · 옮기는 것: 고객 목록(내고객) · 고객 첨부 · 고객 자료실 파일(jvRole=file) — 그 밖의 개인 자료(비밀번호 금고·문서함 등)는 읽지도 않는다
   · 신분증·건강 관련 말이 이름·설명에 든 파일, 옮기지 못한 파일은 본인 드라이브에 그대로 두고 원본도 지우지 않는다(첨부는 고객 기록에서 본인 드라이브의 원본을 그대로 연다)
   · 본인 구글 → 이 화면(암호 풀기) → 회사 드라이브. 자비아 서버는 동의·잠금·옮겨졌는지 확인·장부만 맡는다(orgDrive move_*)
   · 파일마다 원본 번호(jvMv)와 내용 지문(jvSha)을 붙여, 끊겼다가 다시 해도 같은 파일을 두 번 올리지 않는다
   · 옮기기 전에는 고객입력·고객 자료실이 열리지 않는다(fc.html mpcDriveGate · myjai-drive.js mjdOpen) — 목록이 두 벌로 나뉘지 않게
   · 이 파일은 원본을 지우지 않는다(1개월 뒤 삭제는 서버 장부 org_drive_move_items 를 보고 따로 한다) ═══ */
(function(){
  'use strict';
  if(window.JVMove)return;
  var API='https://www.googleapis.com',OT='JV_ORG_DRIVE',FOLDER='application/vnd.google-apps.folder',NAT='application/vnd.google-apps.';
  var EXP={};
  EXP[NAT+'document']='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  EXP[NAT+'spreadsheet']='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  EXP[NAT+'presentation']='application/vnd.openxmlformats-officedocument.presentationml.presentation';
  /* 옮기지 않는 서류 — 「재무진단·건강보험 증권」처럼 신분·건강 서류가 아닌 말은 먼저 빼고 본다 */
  var NOTPRIV=/(재무|기업|경영|보장|보험|리스크|법인|세무|노무|상속|은퇴|연금)\s*(종합)?\s*(진단|검진)|건강\s*(종합|생활)?\s*보험|실손\s*의료비?|의료\s*실비|의료비\s*(보장|보험|특약)|병원\s*(경영|개원|세무|재무|컨설팅)|의료\s*(법인|재단)|신분\s*보장/g;
  var PRIV=/신분|주민\s*(등록|번호|증)|여권|면허|건강|진단|병원|처방|의료|검진|병력/;
  function isPriv(s){return PRIV.test(String(s||'').normalize('NFC').replace(NOTPRIV,' '));}

  var dev=(function(){var k='jv_mv_dev',v='';try{v=sessionStorage.getItem(k)||'';}catch(e){}if(!v){v='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);try{sessionStorage.setItem(k,v);}catch(e){}}return v;})();
  function slug(){try{return String(window.ccVaultId?window.ccVaultId():'');}catch(e){return '';}}
  function org(){try{var o=window.ccStorage&&window.ccStorage.orgNow&&window.ccStorage.orgNow();return o&&o.member?o:null;}catch(e){return null;}}
  function pend(){var o=org();return !!(o&&o.on&&o.mv==='need');}
  function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function qv(v){return String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'");}
  function arr(a){return Array.isArray(a)?a:[];}
  function E(code,msg){var e=new Error(code);e.code=code;e.userMsg=msg||'';return e;}
  async function srv(d){
    d.dev=dev;
    for(var a=0;;a++){
      try{return await window.__jvMvCall(d);}
      catch(e){if(a>=3)throw E('net','인터넷 연결을 확인한 뒤 다시 눌러 주세요.');await sleep(1000*Math.pow(2,a));}
    }
  }

  /* ───────── 드라이브 요청 — my: 본인 구글 / 아니면 회사 드라이브(서버 경유) ───────── */
  async function dreq(my,path,opt){
    opt=opt||{};
    for(var a=0;;a++){
      var r=null,neterr=null;
      try{
        var t=my?await window.ccMyStore.token():OT;
        r=await fetch(path.indexOf('http')===0?path:API+path,Object.assign({},opt,{headers:Object.assign({Authorization:'Bearer '+t},opt.headers||{})}));
      }catch(e){if(my&&/token|not-found|not-connected|revoked|failed-precondition/i.test(String((e&&(e.code||''))+' '+(e&&e.message))))throw E('noconn');neterr=e;}
      if(r&&r.ok)return r;
      var st=r?r.status:0;
      if(my&&st===401&&a===0){window.ccMyStore.dropToken();continue;}
      if(my&&st===401)throw E('noconn');
      var why='';if(st===403||st===503){try{why=await r.clone().text();}catch(e){}}
      if(/storageQuota|quotaExceeded/i.test(why))throw E('quota','회사 드라이브의 저장 공간이 부족합니다. 회사 관리자에게 알려 주세요.');
      var again=!r||st===429||st>=500||(st===403&&/rate|limit/i.test(why));
      if(again&&a<4){await sleep(700*Math.pow(2,a)+Math.random()*300);continue;}
      if(!r)throw E('net','인터넷 연결을 확인한 뒤 다시 눌러 주세요.');
      var er=E('drive-'+st);er.status=st;throw er;
    }
  }
  async function dlist(my,q,fields,order){
    var out=[],pt='';
    do{
      var r=await dreq(my,'/drive/v3/files?q='+encodeURIComponent(q+' and trashed=false')+'&spaces=drive&pageSize=1000&fields='+encodeURIComponent('nextPageToken,files('+fields+')')+(order?'&orderBy='+encodeURIComponent(order):'')+(pt?'&pageToken='+encodeURIComponent(pt):''));
      var j=await r.json();out=out.concat(j.files||[]);pt=j.nextPageToken||'';
    }while(pt);
    return out;
  }
  async function bytes(my,id){return new Uint8Array(await(await dreq(my,'/drive/v3/files/'+id+'?alt=media')).arrayBuffer());}
  async function sha(u8){var h=new Uint8Array(await crypto.subtle.digest('SHA-256',u8));return Array.prototype.map.call(h,function(b){return ('0'+b.toString(16)).slice(-2);}).join('');}
  /* 회사 드라이브로 올리기(크기와 관계없이 업로드 주소 방식) — id 를 주면 그 파일의 내용만 바꾼다 */
  async function up(meta,u8,mime,id){
    for(var a=0;;a++){
      try{
        var it=await dreq(false,'/upload/drive/v3/files'+(id?'/'+id:'')+'?uploadType=resumable&fields=id,name',{method:id?'PATCH':'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(u8.length)},body:JSON.stringify(meta)});
        var loc=it.headers.get('Location');if(!loc)throw E('drive-loc');
        var r=await fetch(loc,{method:'PUT',headers:{'Content-Type':mime},body:new Blob([u8],{type:mime})});
        if(!r.ok){var w='';try{w=await r.clone().text();}catch(e){}if(/storageQuota|quotaExceeded/i.test(w))throw E('quota','회사 드라이브의 저장 공간이 부족합니다. 회사 관리자에게 알려 주세요.');var er=E('drive-'+r.status);er.status=r.status;throw er;}
        var j=await r.json();if(!j.id)throw E('drive-noid');return j.id;
      }catch(e){if(e&&(e.code==='quota'||e.code==='drive-404'||a>=2))throw e;await sleep(900*Math.pow(2,a));}
    }
  }
  async function mk(name,parent,props){
    var r=await dreq(false,'/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify({name:name,mimeType:FOLDER,parents:[parent],appProperties:props||{}})});
    return (await r.json()).id;
  }
  async function pool(items,n,fn){var i=0,stop=null;async function w(){while(i<items.length&&!stop){var it=items[i++];try{await fn(it);}catch(e){stop=stop||e;}}}var a=[];for(var k=0;k<Math.min(n,items.length);k++)a.push(w());await Promise.all(a);if(stop)throw stop;}

  /* ───────── ① 본인 드라이브에 무엇이 있는지 ───────── */
  async function readList(){   /* 고객 목록 — 암호화 파일(.safe) → 없으면 예전 평문 파일 → 없으면 이 기기 사본 */
    var one=function(l){return l.length?l[0]:null;};
    var root=one(await dlist(true,"name='내 홈페이지 금고' and mimeType='"+FOLDER+"' and 'root' in parents",'id','createdTime'));
    var fol=root&&one(await dlist(true,"name='고객관리' and mimeType='"+FOLDER+"' and '"+root.id+"' in parents",'id','createdTime'));
    var f=fol&&one(await dlist(true,"name='내고객.safe' and '"+fol.id+"' in parents",'id,size','createdTime'));
    if(f){
      var b=await bytes(true,f.id),d=null;
      try{d=JSON.parse(new TextDecoder().decode(await window.ccMyStore.dec(b)));}
      catch(e){throw E('dec','고객 목록의 잠금을 풀지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요. 계속되면 고객센터에 알려 주세요.');}
      return {src:f.id,list:arr(d&&d.customers),at:(d&&d.updatedAt)||0};
    }
    var p=one(await dlist(true,"name='내고객.json'",'id','modifiedTime desc'));
    if(p){var d2=null;try{d2=JSON.parse(new TextDecoder().decode(await bytes(true,p.id)));}catch(e){if(e&&e.code)throw e;}if(d2&&arr(d2.customers).length)return {src:p.id,list:arr(d2.customers),at:d2.updatedAt||0};}
    var own='';try{own=localStorage.getItem('jv_mc_owner')||'';}catch(e){}
    if(own&&own!==slug().toLowerCase())return {src:'',list:[],at:0};   /* 이 기기에 남은 다른 계정의 고객은 옮기지 않는다 */
    var l=await new Promise(function(res){try{window.__mpcEnsureCustomers?window.__mpcEnsureCustomers(function(x){res(arr(x));}):res([]);}catch(e){res([]);}});
    return {src:'',list:JSON.parse(JSON.stringify(l)),at:0,device:true};
  }
  async function scan(){
    var ab=await(await dreq(true,'/drive/v3/about?fields=user(emailAddress)')).json();
    var L=await readList(),ids={};L.list.forEach(function(c){if(c&&c.id)ids[c.id]=c;});
    var att=[],jar=[],skip=[],orphan=0,seen={};
    L.list.forEach(function(c){arr(c&&c.files).forEach(function(f){
      if(!f||!f.driveId||f.mv||seen[f.driveId])return;seen[f.driveId]=1;
      var it={k:'att',src:f.driveId,name:String(f.name||'첨부'),cid:c.id,f:f,size:Number(f.size)||0};
      (isPriv(f.name+' '+(f.desc||''))?skip:att).push(it);});});
    (await dlist(true,"appProperties has { key='jvRole' and value='file' }",'id,name,mimeType,size,createdTime,appProperties','createdTime')).forEach(function(f){
      var a=f.appProperties||{},it={k:'jar',src:f.id,name:f.name||'자료',cid:a.jvCid||'',m:f,size:Number(f.size)||0};
      if(!ids[a.jvCid]){orphan++;return;}   /* 고객 목록에 없는(지운) 고객의 자료 — 원본 그대로 둔다 */
      (isPriv(f.name)?skip:jar).push(it);});
    return {email:(ab.user&&ab.user.emailAddress)||'',L:L,ids:ids,att:att,jar:jar,skip:skip,orphan:orphan};
  }

  /* ───────── ② 옮기기 ───────── */
  var run={on:false};
  async function move(S,onProg){
    var fails=[],done={},wait=[],bad=0,total=S.att.length+S.jar.length,n=0,i;
    var tick=function(t){onProg&&onProg(t,n,total);};
    tick('준비하고 있습니다');
    var fm=null;for(i=0;!fm;i++){try{fm=await window.ccStorage.ensureFolders(true);}catch(e){if(i>=3)throw e&&e.org?E('off',e.userMsg):E('folder','회사 드라이브 폴더를 준비하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');await sleep(1200*Math.pow(2,i));}}
    var O=org(),root=O&&O.fid,A=fm['고객관리/첨부'],G=fm['고객관리'];
    if(!root||!A||!G)throw E('folder','회사 드라이브 폴더를 준비하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
    /* 지난번에 올려 둔 것 — 원본 번호로 찾는다 */
    var had={},cust={},sub={};
    (await dlist(false,"mimeType!='"+FOLDER+"'",'id,appProperties','createdTime')).forEach(function(f){var a=f.appProperties||{};if(a.jvMv&&a.jvSha&&!had[a.jvMv])had[a.jvMv]={id:f.id,sha:a.jvSha};});
    (await dlist(false,"mimeType='"+FOLDER+"' and '"+root+"' in parents",'id,appProperties','createdTime')).forEach(function(f){var a=f.appProperties||{};if(a.jvRole==='cust'&&a.jvCid&&!cust[a.jvCid])cust[a.jvCid]=f.id;});
    var mj=window.MJD&&window.MJD.mv;if(S.jar.length&&!mj)throw E('mjd','화면을 새로 고친 뒤 다시 눌러 주세요.');
    var cf={},sf={};
    function custFolder(cid){return cust[cid]?Promise.resolve(cust[cid]):cf[cid]||(cf[cid]=mk(mj.folderName(S.ids[cid]),root,{jvRole:'cust',jvCid:cid,jvH:''}).then(function(id){cust[cid]=id;return id;},function(e){delete cf[cid];throw e;}));}
    function subFolder(cid,kind){var k=cid+'|'+kind;return sub[k]?Promise.resolve(sub[k]):sf[k]||(sf[k]=(async function(){
      var p=await custFolder(cid),l=await dlist(false,"'"+p+"' in parents and appProperties has { key='jvSub' and value='"+qv(kind)+"' }",'id','createdTime');
      return sub[k]=l.length?l[0].id:await mk(mj.kindName(kind),p,{jvRole:'sub',jvCid:cid,jvSub:kind});})().catch(function(e){delete sf[k];throw e;}));}
    /* 올린 것을 서버가 확인 — 지문이 다르면 그 파일은 지우고 실패로 센다 */
    async function flush(all){
      while(wait.length>=(all?1:8)){
        var part=wait.splice(0,8),r=await srv({action:'move_items',items:part.map(function(x){return {src:x.it.src,dst:x.id,sha:x.sha,size:x.len,kind:x.it.k};})});
        if(!r.success)throw E(r.busy?'busy':'srv',r.error);
        var okm={};arr(r.res).forEach(function(x){okm[x.src]=x.ok;});
        for(var p=0;p<part.length;p++){var x=part[p];
          if(okm[x.it.src])done[x.it.src]=x.id;
          else{fails.push(x.it);delete had[x.it.src];try{await dreq(false,'/drive/v3/files/'+x.id,{method:'DELETE'});}catch(e){}}}
      }
    }
    var fl=null;function flushQ(all){return fl=(fl||Promise.resolve()).then(function(){return flush(all);});}
    async function one(it){
      if(run.stop)throw E('stop');
      try{
        var h=had[it.src],u8,mime,nat='';
        if(h){wait.push({it:it,id:h.id,sha:h.sha,len:0});}
        else{
          var meta;
          if(it.k==='att'){
            u8=await window.ccMyStore.dec(await bytes(true,it.src));mime=it.f.mime||'application/octet-stream';
            meta={name:it.cid+'_'+(it.f.ts||Date.now())+'_'+it.name,parents:[A],appProperties:{}};
          }else{
            var m=it.m;nat=EXP[m.mimeType]||'';
            if(!nat&&String(m.mimeType||'').indexOf(NAT)===0)throw E('native');
            u8=nat?new Uint8Array(await(await dreq(true,'/drive/v3/files/'+it.src+'/export?mimeType='+encodeURIComponent(nat))).arrayBuffer()):await bytes(true,it.src);
            if(!u8.length&&nat)throw E('empty');
            mime=nat||m.mimeType||'application/octet-stream';
            var ap={};['jvRole','jvCid','jvKind','jvSrc','jvConsent'].forEach(function(k){if((m.appProperties||{})[k])ap[k]=m.appProperties[k];});
            if(ap.jvSrc&&done[ap.jvSrc])ap.jvSrc=done[ap.jvSrc];   /* 첨부에서 복사해 둔 자료 — 새 첨부 번호로 */
            meta={name:it.name,parents:[await subFolder(it.cid,ap.jvKind||'info')],appProperties:ap};
            if(nat)meta.mimeType=m.mimeType;
            if(m.createdTime)meta.createdTime=m.createdTime;
          }
          if(u8.length>100*1024*1024)throw E('big');
          var s=await sha(u8);meta.appProperties.jvMv=it.src;meta.appProperties.jvSha=s;
          var id=await up(meta,u8,mime);had[it.src]={id:id,sha:s};
          wait.push({it:it,id:id,sha:s,len:u8.length});
        }
        bad=0;
      }catch(e){
        if(e&&/^(noconn|quota|net|stop|busy|srv)$/.test(e.code||''))throw e;
        try{console.warn('[자료 옮기기]',it.k,e&&e.message);}catch(_e){}
        fails.push(it);if(++bad>=6)throw E('many','파일을 연속으로 옮기지 못했습니다. 잠시 뒤 다시 눌러 주세요. 옮긴 파일은 그대로 있고 남은 것부터 이어집니다.');
      }
      n++;tick(it.k==='att'?'고객 첨부를 옮기고 있습니다':'고객 자료실 파일을 옮기고 있습니다');
      if(wait.length>=8)await flushQ(false);
    }
    await pool(S.att,2,one);await flushQ(true);
    await pool(S.jar,2,one);await flushQ(true);
    return {fails:fails,done:done,G:G};
  }
  /* ③ 고객 목록 — 첨부 번호를 회사 드라이브 번호로 바꿔 올린다. 옮기지 않은 첨부는 priv 표시(본인 드라이브의 원본을 연다) */
  function remap(S,done){
    var sk={};S.skip.forEach(function(x){sk[x.src]=1;});
    return S.L.list.map(function(c){
      if(!c||!arr(c.files).length)return c;
      var o=Object.assign({},c);
      o.files=c.files.map(function(f){
        if(!f||!f.driveId||f.mv)return f;
        if(done[f.driveId])return Object.assign({},f,{driveId:done[f.driveId],mv:1});
        var g=Object.assign({},f,{mv:1,priv:1});
        if(sk[f.driveId]){var x=(String(f.name||'').match(/\.[A-Za-z0-9]{1,5}$/)||[''])[0];g.name='본인 드라이브에 보관한 서류'+x;g.desc='';}   /* 회사 드라이브의 목록에 서류 이름이 남지 않게 */
        return g;});
      return o;});
  }
  async function finish(S,R){
    var list=remap(S,R.done),listId='',i;
    var ex=await dlist(false,"name='내고객.json' and '"+R.G+"' in parents",'id','createdTime');
    if(ex.length){   /* 회사 쪽에 먼저 저장된 고객이 있으면 합친다 — 같은 고객은 나중에 고친 쪽 */
      var d=null;try{d=JSON.parse(new TextDecoder().decode(await bytes(false,ex[0].id)));}catch(e){if(e&&e.code)throw e;}
      var by={};list.forEach(function(c,k){if(c&&c.id)by[c.id]=k;});
      arr(d&&d.customers).forEach(function(c){if(!c||!c.id)return;if(by[c.id]==null)list.push(c);
        else{var m=list[by[c.id]];if((c.updatedAt||0)>(m.updatedAt||0)){var fx={};arr(m.files).forEach(function(f){if(f&&f.id)fx[f.id]=f;});c=Object.assign({},c);c.files=arr(c.files).map(function(f){return f&&fx[f.id]||f;});list[by[c.id]]=c;}}});
    }
    if(list.length){
      var u8=new TextEncoder().encode(JSON.stringify({app:'mycustomers',version:2,updatedAt:S.L.at||Date.now(),customers:list})),s=await sha(u8);
      listId=await up(ex.length?{name:'내고객.json'}:{name:'내고객.json',parents:[R.G]},u8,'application/json',ex.length?ex[0].id:'');
      if(await sha(await bytes(false,listId))!==s)throw E('list','고객 목록이 제대로 옮겨졌는지 확인하지 못했습니다. 다시 눌러 주세요.');   /* 다시 받아 내용까지 대조 */
      if(S.L.src){var r0=await srv({action:'move_items',items:[{src:S.L.src,dst:listId,sha:s,size:u8.length,kind:'list'}]});
        if(!r0.success)throw E(r0.busy?'busy':'srv',r0.error);
        if(!arr(r0.res)[0]||!r0.res[0].ok)throw E('list','고객 목록이 제대로 옮겨졌는지 확인하지 못했습니다. 다시 눌러 주세요.');}
    }
    var r=await srv({action:'move_done',cust:list.length,listId:listId,fail:R.fails.length,skip:S.skip.length});
    if(!r.success)throw E(r.busy?'busy':'srv',r.error);
    window.ccStorage.orgMoved();
    return {cust:list.length,files:r.files||0,delDue:r.delDue||0};
  }

  /* ───────── 화면 ───────── */
  var CSS='#jvMvOv{position:fixed;inset:0;z-index:9850;background:rgba(15,27,51,.62);display:flex;align-items:center;justify-content:center;padding:14px;font-family:inherit}'
    +'#jvMvOv *{box-sizing:border-box}'
    +'#jvMvOv .c{background:#fff;border-radius:18px;width:100%;max-width:480px;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:22px 20px;color:#1F2937;font-size:15px;line-height:1.65;word-break:keep-all;overflow-wrap:anywhere}'
    +'#jvMvOv h3{margin:0 0 6px;font-size:19px;line-height:1.4;color:#15294A;font-weight:800}'
    +'#jvMvOv p{margin:0 0 10px}#jvMvOv .s{font-size:13.5px;color:#5C6678}'
    +'#jvMvOv .r{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #E9EDF3}#jvMvOv .r b{white-space:nowrap;color:#15294A}'
    +'#jvMvOv .w{background:#FFF6E0;border:1px solid #EFD48F;color:#6B4A00;border-radius:12px;padding:12px 14px;margin:14px 0;font-weight:700}'
    +'#jvMvOv ul{margin:0 0 12px;padding-left:18px}#jvMvOv li{margin:0 0 6px;font-size:14px;color:#3E4A5E}'
    +'#jvMvOv label{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid #D5DCE7;border-radius:12px;cursor:pointer;font-weight:700}#jvMvOv input[type=checkbox]{width:20px;height:20px;flex:none;margin:2px 0 0}'
    +'#jvMvOv button{width:100%;min-height:48px;border:0;border-radius:12px;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer;margin-top:10px}'
    +'#jvMvOv .p{background:#15294A;color:#fff}#jvMvOv .p:disabled{background:#C3CAD6;cursor:default}#jvMvOv .q{background:#fff;color:#15294A;border:1px solid #C9D2E0}#jvMvOv .l{background:none;color:#5C6678;font-size:14.5px;min-height:42px;margin-top:4px}'
    +'#jvMvOv .bar{height:10px;background:#E5E9F0;border-radius:6px;overflow:hidden;margin:14px 0 8px}#jvMvOv .bar i{display:block;height:10px;background:#C99A2E;width:0}'
    +'#jvMvOv .e{color:#C0262D;font-size:14px;font-weight:700;margin:10px 0 0}#jvMvOv details{margin:8px 0 0;font-size:13.5px;color:#5C6678}#jvMvOv summary{cursor:pointer;padding:4px 0}';
  var onOk=null;
  function box(h){
    var o=document.getElementById('jvMvOv');
    if(!o){var st=document.getElementById('jvMvCss');if(!st){st=document.createElement('style');st.id='jvMvCss';st.textContent=CSS;document.head.appendChild(st);}
      o=document.createElement('div');o.id='jvMvOv';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','고객 자료 옮기기');document.body.appendChild(o);}
    o.innerHTML='<div class="c">'+h+'</div>';return o;
  }
  function $(id){return document.getElementById(id);}
  function close(){var o=$('jvMvOv');if(o)o.remove();}
  function num(n){return Number(n||0).toLocaleString('ko-KR');}
  function names(l){return l.length?'<details><summary>파일 이름 보기</summary><ul>'+l.slice(0,100).map(function(x){return '<li>'+esc(x.name)+'</li>';}).join('')+(l.length>100?'<li>그 밖에 '+num(l.length-100)+'개</li>':'')+'</ul></details>':'';}
  function day(ms){var d=new Date(ms+9*36e5);return d.getUTCFullYear()+'년 '+(d.getUTCMonth()+1)+'월 '+d.getUTCDate()+'일';}
  function errBox(e,again){
    var c=(e&&e.code)||'';
    if(c==='noconn'){connectBox(again);return;}
    box('<h3>잠시 멈췄습니다</h3><p>'+esc((e&&e.userMsg)||'자료를 확인하지 못했습니다. 잠시 뒤 다시 눌러 주세요.')+'</p><p class="s">본인 구글 드라이브의 원본은 그대로 있습니다. 다시 누르면 남은 것부터 이어집니다.</p><button type="button" class="p" id="mvA">다시 시도</button><button type="button" class="l" id="mvX">닫기</button>');
    $('mvA').onclick=again;$('mvX').onclick=close;
  }
  function connectBox(next){
    box('<h3>본인 구글 드라이브를 연결해 주세요</h3><p>그동안 고객 자료를 저장하던 <b>본인 구글 계정</b>을 연결하면, 옮길 자료를 확인합니다.</p><p class="s">다른 계정을 고르면 예전 자료를 찾을 수 없습니다.</p><button type="button" class="p" id="mvC">본인 구글 드라이브 연결하기</button><button type="button" class="q" id="mvN">구글 드라이브를 쓴 적이 없습니다</button><button type="button" class="l" id="mvX">나중에 하기</button><div class="e" id="mvE"></div>');
    $('mvX').onclick=close;
    $('mvC').onclick=function(){var b=this;b.disabled=true;   /* 구글 창은 누른 직후에만 열린다 — 다른 일을 먼저 하지 않는다 */
      window.ccMyStore.connect().then(next,function(e){b.disabled=false;var m=String((e&&e.message)||'');$('mvE').textContent=(window.ccInAppMsg&&window.ccInAppMsg(m))||'구글 연결이 끝나지 않았습니다. 다시 눌러 주세요.';});};
    $('mvN').onclick=function(){start({none:true});};
  }
  async function start(opt){
    opt=opt||{};
    box('<h3>옮길 자료를 확인하고 있습니다</h3><p class="s">자료가 많으면 1분쯤 걸릴 수 있습니다.</p>');
    try{
      var g=await srv({action:'move_get'});
      if(!g.success)throw E('srv',g.error);
      if(g.mv==='done'||g.mv==='none'){window.ccStorage.orgMoved();close();var f=onOk;onOk=null;f&&f();return;}
      if(g.busy)throw E('busy','다른 기기나 다른 창에서 옮기고 있습니다. 그쪽을 닫았다면 2분 뒤에 다시 눌러 주세요.');
      var S;
      if(opt.none){var l0=await deviceOnly();S={email:'',L:l0,ids:{},att:[],jar:[],skip:[],orphan:0,none:true};}
      else S=await scan();
      agree(S,g);
    }catch(e){errBox(e,function(){start(opt);});}
  }
  async function deviceOnly(){   /* 구글을 쓴 적이 없는 회원 — 이 기기 사본만 */
    var own='';try{own=localStorage.getItem('jv_mc_owner')||'';}catch(e){}
    if(own&&own!==slug().toLowerCase())return {src:'',list:[],at:0};
    var l=await new Promise(function(res){try{window.__mpcEnsureCustomers?window.__mpcEnsureCustomers(function(x){res(arr(x));}):res([]);}catch(e){res([]);}});
    return {src:'',list:JSON.parse(JSON.stringify(l)),at:0};
  }
  function agree(S,g){
    var zero=!S.L.list.length&&!S.att.length&&!S.jar.length,T=arr(g.text);
    box('<h3>'+(zero?'옮길 고객 자료가 없습니다':'고객 자료를 회사 드라이브로 옮깁니다')+'</h3>'
      +'<p class="s">'+(zero?'아래 내용을 확인하면 회사 드라이브로 바로 시작합니다.':'소속이 회사로 바뀌어, 한 번만 옮기면 됩니다. 옮긴 뒤 고객입력과 고객 자료실이 열립니다.')+'</p>'
      +(S.email?'<p class="s">확인한 본인 구글 계정: <b>'+esc(S.email)+'</b></p>':'')
      +'<div class="r"><span>고객 목록·상담 기록</span><b>'+num(S.L.list.length)+'명</b></div><div class="r"><span>고객 첨부</span><b>'+num(S.att.length)+'개</b></div><div class="r"><span>고객 자료실 파일</span><b>'+num(S.jar.length)+'개</b></div>'
      +(S.skip.length?'<div class="r"><span>옮기지 않는 신분증·건강 관련 파일</span><b>'+num(S.skip.length)+'개</b></div>'+names(S.skip):'')
      +(S.orphan?'<div class="r"><span>목록에 없는 고객의 자료(원본 그대로 둠)</span><b>'+num(S.orphan)+'개</b></div>':'')
      +'<div class="w">⚠️ '+esc(T[1]||'')+'</div><ul>'+T.filter(function(x,i){return i!==1;}).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>'
      +'<label><input type="checkbox" id="mvK"><span>위 내용을 확인했고 고객 자료 이동에 동의합니다</span></label>'
      +'<button type="button" class="p" id="mvG" disabled>'+(zero?'동의하고 시작하기':'동의하고 옮기기')+'</button>'
      +(S.none?'':'<button type="button" class="q" id="mvO">다른 구글 계정으로 연결하기</button>')+'<button type="button" class="l" id="mvX">나중에 하기</button><div class="e" id="mvE"></div>');
    $('mvK').onchange=function(){$('mvG').disabled=!this.checked;};
    $('mvX').onclick=close;
    if($('mvO'))$('mvO').onclick=function(){connectBox(function(){start();});};
    $('mvG').onclick=function(){this.disabled=true;go(S,g);};
  }
  function warn(e){e.preventDefault();e.returnValue='';return '';}
  function prog(t,n,total){
    if(!$('mvB')){box('<h3>고객 자료를 옮기고 있습니다</h3><p id="mvT" aria-live="polite"></p><div class="bar"><i id="mvB"></i></div><p class="s" id="mvC2"></p><p class="s">이 창을 닫지 말고 기다려 주세요. 끊기더라도 다음에 남은 것부터 이어서 옮깁니다.</p><button type="button" class="l" id="mvS">멈추기</button>');
      $('mvS').onclick=function(){run.stop=true;this.disabled=true;this.textContent='지금 옮기는 파일까지 마치고 멈춥니다';};}
    $('mvT').textContent=t;$('mvB').style.width=(total?Math.round(n/total*100):50)+'%';$('mvC2').textContent=total?num(total)+'개 중 '+num(n)+'개':'';
  }
  async function go(S,g){
    if(run.on)return;run={on:true,stop:false};var wl=null,bt=null;
    window.addEventListener('beforeunload',warn);
    try{
      var r=await srv({action:'move_start',agree:true,ver:g.ver});
      if(!r.success)throw E(r.busy?'busy':'srv',r.error);
      if(r.mv==='done'){window.ccStorage.orgMoved();end();start();return;}
      try{if(navigator.wakeLock)wl=await navigator.wakeLock.request('screen');}catch(e){}
      bt=setInterval(function(){window.__jvMvCall({action:'move_beat',dev:dev}).catch(function(){});},40000);
      var R=await move(S,prog);
      if(R.fails.length){end();failBox(S,g,R);return;}
      prog('고객 목록을 옮기고 있습니다',S.att.length+S.jar.length,S.att.length+S.jar.length);
      var D=await finish(S,R);end();doneBox(S,R,D);
    }catch(e){
      end();if(e&&e.code!=='busy')window.__jvMvCall({action:'move_stop',dev:dev}).catch(function(){});
      if(e&&e.code==='stop')e.userMsg='자료 옮기기를 멈췄습니다.';
      errBox(e,function(){start(S.none?{none:true}:{});});
    }
    function end(){run.on=false;window.removeEventListener('beforeunload',warn);clearInterval(bt);try{wl&&wl.release();}catch(e){}}
  }
  function failBox(S,g,R){
    box('<h3>파일 '+num(R.fails.length)+'개를 옮기지 못했습니다</h3><p>나머지는 모두 옮겼습니다. 옮기지 못한 파일은 본인 구글 드라이브에 그대로 있고, 원본도 지우지 않습니다.</p>'+names(R.fails)
      +'<button type="button" class="p" id="mvA">옮기지 못한 파일만 다시 시도</button><button type="button" class="q" id="mvF">이대로 마치기</button><div class="e" id="mvE"></div>');
    $('mvA').onclick=function(){this.disabled=true;go(S,g);};   /* 이미 올린 파일은 번호로 찾아 건너뛴다 */
    $('mvF').onclick=async function(){
      if(!confirm('이대로 마칠까요?\n\n옮기지 못한 파일 '+R.fails.length+'개는 회사 드라이브로 다시 옮길 수 없습니다.\n본인 구글 드라이브의 원본은 그대로 남습니다.'))return;
      var b=this;b.disabled=true;$('mvA').disabled=true;b.textContent='마치는 중…';
      try{var r=await srv({action:'move_start',agree:true,ver:g.ver});if(!r.success)throw E('srv',r.error);var D=await finish(S,R);doneBox(S,R,D);}
      catch(e){errBox(e,function(){start(S.none?{none:true}:{});});}};
  }
  function doneBox(S,R,D){
    box('<h3>✅ 모두 마쳤습니다</h3><div class="r"><span>고객 목록·상담 기록</span><b>'+num(D.cust)+'명</b></div><div class="r"><span>첨부·자료실 파일</span><b>'+num(D.files)+'개</b></div>'
      +(R.fails.length?'<div class="r"><span>옮기지 못한 파일</span><b>'+num(R.fails.length)+'개</b></div>':'')+(S.skip.length?'<div class="r"><span>옮기지 않은 신분증·건강 관련 파일</span><b>'+num(S.skip.length)+'개</b></div>':'')
      +(D.delDue&&(D.files||S.L.src)?'<div class="w">본인 구글 드라이브의 원본은 '+day(D.delDue)+' 뒤에 삭제됩니다. 옮긴 파일의 원본만 삭제됩니다.</div>':'')
      +'<button type="button" class="p" id="mvZ">계속하기</button>');
    $('mvZ').onclick=function(){close();var f=onOk;onOk=null;if(f)f();};
  }
  window.JVMove={pending:pend,open:function(cb){if(run.on)return;onOk=typeof cb==='function'?cb:null;start();},_t:{isPriv:isPriv,remap:remap,scan:scan,move:move,finish:finish}};
})();
