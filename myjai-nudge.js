/* ═══ ★ [2026-12-08] MyJai 안내 줄 (myjai-nudge.js)
   자비아 화면 아래에 얇은 줄로 「MyJai 추천 질문」을 띄우고, 누르면 그 질문이 들어간 채로 Claude 를 연다.
   - 화면마다 질문은 아래 ADAPTERS 에서 정한다(그날 화면 내용을 읽어 질문을 만든다).
   - 정규회원(MyJai 이용 가능)에게만: index.html 이 localStorage jv_mjn_ok=1 (+ 호칭 jv_mjn_nm) 을 남긴다.
     고객 브라우저에는 이 값이 없으므로 고객에게는 보이지 않는다. 고객용 링크(주소에 fc·k·c·r)로 열린 컨센서스도 건너뛴다.
   - ✕ = 지금만 닫기(화면에 다시 들어오면 다시 보임), 창 아래 「오늘 이 화면 안 보기」 = 오늘 그 화면에서만 숨김(jv_mjn_t_화면=날짜).
   - 화면에 넣는 방법: </body> 앞에 <script src="myjai-nudge.js" defer></script> 한 줄.
   - ★ [2026-12-16] 질문 창은 저절로 펼치지 않는다. 오른쪽 아래 작은 MJ 버튼을 누르면 열리고, ✕ 는 다시 MJ 버튼으로 접는다.
     화면마다 처음 한 번만 말풍선으로 알려 준다(jv_mjn_s_화면=1). 이용 가이드 안의 [data-mjn-open] 링크도 같은 창을 연다(MJN.open). ═══ */
(function(){
  if(window.MJN)return;
  var CLAUDE='https://claude.ai/new?q=';
  var LS={get:function(k){try{return localStorage.getItem(k);}catch(e){return null;}},set:function(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
  var today=function(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10);};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var $=function(s,r){return(r||document).querySelector(s);};
  var vis=function(n){if(!n)return false;if(n.classList&&n.classList.contains('hidden'))return false;var r=n.getBoundingClientRect();return r.width>0&&r.height>0;};
  var txt=function(n){return n?String(n.textContent||'').replace(/\s+/g,' ').trim():'';};
  var cut=function(s,n){s=String(s||'');return s.length>n?s.slice(0,n)+'…':s;};
  var Q=function(ic,t,s,d){return{ic:ic,t:t,s:s||t,d:d||''};};
  var qp=function(k){try{return new URLSearchParams(location.search).get(k);}catch(e){return null;}};

  /* ── 화면별 질문 (key: 하루 한 번 판정 단위 · delay: 내용이 나온 뒤 기다리는 시간) ── */
  /* 계산기 화면 질문 자료는 따로 불러 온다(다른 화면을 무겁게 하지 않게) */
  var calcLoading=false;function calcData(){if(window.MJN_CALC_BY_FILE)return true;if(!calcLoading){calcLoading=true;var sc=document.createElement('script');sc.src='/myjai-nudge-calc.js?v=20261208';sc.onload=function(){refresh();};document.head.appendChild(sc);}return false;}
  /* 여러 화면이 같이 쓰는 질문(제안서·월간 영업전략·아침독서) */
  function PROPOSAL_QS(){return[
    Q('📄','내 고객 중 지금 제안서 만들면 좋을 분 골라서 만들어 줘','내 고객 중 지금 제안서를 만들면 좋을 고객을 골라 이유를 말해 주고, 내가 고르면 그 고객 상황에 맞는 제안서를 만들어 줘','제안서가 필요한 고객을 고르고 상황에 맞는 제안서를 만들어 드려요'),
    Q('🏢','법인 대표님 제안서, 가지급금·퇴직금·승계 중 뭐로 가지?','법인 대표님 제안서를 만들고 싶어. 가지급금·임원퇴직금·가업승계 중 어느 주제로 갈지 대표님 상황을 하나씩 물어보고 정해서 만들어 줘','대표님 상황을 물어 주제를 정하고 제안서를 만들어 드려요'),
    Q('❓','제안서 만들기 전에 고객한테 꼭 물어볼 것만','제안서를 만들기 전에 고객에게 꼭 확인할 정보와 자연스럽게 묻는 순서를 정리해 줘','꼭 확인할 정보와 자연스럽게 묻는 순서를 정리해 드려요')];}
  function MONTHLY_QS(){return[
    Q('📅','이번 달 전략에서 이번 주에 할 일 딱 3개만','이번 달 월간 영업전략에서 이번 주에 바로 할 일 딱 3개만 뽑아 줘. 할 일마다 누구에게 무엇을 할지까지 써 줘','이번 주에 바로 할 일 3개를 누구에게 무엇을 할지까지 뽑아 드려요'),
    Q('👥','이번 달 이슈에 맞는 고객, 이번 주 연락 명단으로','이번 달 월간 영업전략 핵심 이슈에 맞는 고객을 내 고객 목록에서 골라 이번 주 연락 명단과 고객별 첫마디를 만들어 줘','이번 주 연락 명단과 고객별 첫마디를 만들어 드려요'),
    Q('🧮','이번 달 이슈로 고객한테 보여 줄 숫자 계산해 줘','이번 달 월간 영업전략 이슈와 이어지는 자비아 계산기로 고객에게 보여 줄 숫자를 계산해 줘. 필요한 숫자는 하나씩 물어봐 줘','이번 달 이슈를 자비아 계산기 숫자로 보여 드려요')];}
  function MORNING_QS(){return[
    Q('📚','이번 주 책에서 고객이랑 나눌 한 문장씩','이번 주 아침독서 6권을 한 줄씩 요약하고, 고객과 대화할 때 꺼낼 한 문장을 책마다 하나씩 뽑아 줘','6권 한 줄 요약과 고객과 나눌 한 문장을 뽑아 드려요'),
    Q('✉️','책 한 권으로 부담 없는 안부 카톡','이번 주 아침독서 책 한 권을 골라 고객에게 보낼 부담 없는 안부 카톡을 써 줘','책 한 권으로 따뜻한 안부 카톡을 써 드려요'),
    Q('🏢','대표님 상담 때 꺼낼 만한 책과 첫마디','이번 주 아침독서 중 법인 대표님 상담에서 꺼낼 만한 책을 골라 첫마디까지 써 줘','대표님께 꺼낼 책과 첫마디를 골라 드려요')];}
  var ADAPTERS={
    /* 오늘의 영업주제 — 카드 2장(직업·연령). 지금 펼친 카드를 따라 질문이 바뀌고, 펼친 창에서 두 카드를 고를 수 있다 */
    salestalk:function(){
      var pk=[].slice.call(document.querySelectorAll('#pick .pk'));if(!pk.length||!vis($('#dayPane')))return null;
      return{key:'salestalk',tabs:pk.map(function(b){
        var k=b.getAttribute('data-s')==='age'?'age':'job',kn=k==='age'?'연령':'직업';
        var seg=txt($('.k',b)).split('·').slice(1).join('·').trim(),title=txt($('.t',b)),who=seg+' 고객';
        var dd=(($('#strip .day.on')||{}).getAttribute||function(){return'';}).call($('#strip .day.on')||{},'data-d')||'',dl=dd&&dd!==today()?(+dd.slice(5,7))+'월 '+(+dd.slice(8,10))+'일':'오늘';   /* 다른 날 카드를 보면 그 날짜로 */
        var base=dl+' '+kn+' 영업주제(「'+title+'」)로 ';
        return{label:kn+' · '+seg,title:title,d:dl,on:b.classList.contains('on'),qs:[
          Q('📞','이 주제, 내 고객 중 누구한테 먼저 전화하지?',dl+' '+kn+' 영업주제(「'+title+'」)에 딱 맞는 '+who+' 3명을 내 고객 목록에서 골라 줘. 관심사·나이·고객이 직접 답한 상담 신호·최근 열람을 보고 고른 이유와, 한 분씩 다른 전화 첫마디까지 써 줘','관심사·나이·고객이 직접 답한 상담 신호로 딱 맞는 '+who+' 3명과 한 분씩 다른 첫마디를 뽑아 드려요'),
          Q('💬','전화해서 뭐라고 꺼내지? 「관심 없어요」 하면?',base+who+'에게 전화할 때 쓸 첫마디 2가지와, 「관심 없어요」「바빠요」「이미 있어요」라고 할 때 받는 말, 미팅으로 잇는 마무리 한마디를 만들어 줘','첫마디 2가지, 거절할 때 받는 말 3가지, 미팅 잡는 마무리까지 준비해 드려요'),
          Q('🎯','전화 전에 '+seg+' 고객 역할로 한 번만 연습해 볼래',base+who+' 상담 연습해 보자. 네가 '+who+' 역할을 맡아 현실적으로 반응해 주고, 끝나면 잘한 점과 고칠 점을 알려 줘','자비아 AI가 '+who+'이 되어 실전처럼 받아 주고, 끝나면 잘한 점·고칠 점을 알려 드려요')]};
      })};
    },
    /* 세무예규·판례 영업주제 — 연 주제 제목을 읽는다(목록 화면이면 최신 주제로 묻는다) */
    taxtopic:function(){
      var v=$('#vTitle'),title=vis(v)?txt(v).replace(/^(No\.\d+|시범)\s+/,''):'';   /* 「No.22」 번호를 빼야 MyJai 가 제목으로 찾는다 */
      var base=title?'세무예규 영업주제(「'+title+'」)':'최신 세무예규·판례 영업주제';
      return{key:'taxtopic',tabs:[{label:'세무예규',title:title,qs:[
        Q('👥','우리 고객 중 이거 해당되는 대표님 있나?',base+'가 해당될 만한 고객을 내 고객 목록에서 골라 줘. 법인 대표·자산가·임대인 등 관심사와 상황을 보고 고른 이유와 먼저 연락할 순서를 정해 줘','이 예규가 해당될 법한 고객을 골라 이유와 연락 순서까지 정해 드려요'),
        Q('💬','대표님이 「그래서 우리 회사는?」 하면 뭐라고 하지?',base+'를 법인 대표님께 1분 안에 설명하는 말을 세무 용어 없이 써 주고, 「우리 회사도 해당돼요?」「그럼 어떻게 해야 돼요?」 같은 예상 질문 3개와 답, 세무사와 함께 확인할 점까지 정리해 줘','1분 설명, 예상 질문 3개와 답, 세무사와 확인할 점까지 정리해 드려요'),
        Q('✉️','이걸로 대표님 미팅 잡는 카톡 한 통',base+'로 대표님께 보낼 카톡을 써 줘. 어려운 용어 없이 「한번 점검해 보시죠」로 미팅을 잡는 문구로 쓰고, 보낼 대표님을 고르면 카톡으로 보내기 카드로 만들어 줘','미팅으로 이어지는 짧은 카톡을 쓰고, 대표님을 고르면 카톡 카드로 드려요')]}]};
    },
    /* 데일리 리포트(컨설턴트용) — 조금 읽은 뒤 */
    'dr-viewer':function(){
      var title=cut(txt($('h1')||$('h2')),60);   /* 리포트 본문은 다른 주소의 틀(iframe) 안이라 제목을 못 읽으면 「오늘 데일리 리포트」로 묻는다 */
      var id=qp('id')||'',day=/^\d{8}$/.test(id)&&id!==today().replace(/-/g,'')?(+id.slice(4,6))+'월 '+(+id.slice(6,8))+'일':'오늘';   /* 지난 리포트를 열었으면 그 날짜로 묻는다 */
      var base=title?day+' 데일리 리포트(「'+title+'」)':day+' 데일리 리포트';
      return{key:'dr-viewer',delay:3000,tabs:[{label:'데일리 리포트',title:title,qs:[
        Q('🎯','오늘 리포트에서 고객한테 써먹을 거 딱 하나만',base+'에서 고객 상담에 가장 써먹기 좋은 이슈 하나만 골라 줘. 어떤 고객층에게 통하는지와 꺼낼 첫마디 한 문장까지 써 줘','오늘 가장 써먹기 좋은 이슈 하나와 대상 고객층, 첫마디를 뽑아 드려요'),
        Q('👥','이 얘기 꺼낼 만한 내 고객 3명 골라 줘',base+' 내용과 관련 있는 고객 3명을 내 고객 목록에서 골라 이유와 한 분씩 다른 첫마디를 써 줘','관련 있는 고객 3명과 이유, 한 분씩 다른 첫마디를 드려요'),
        Q('💬','고객이 이 뉴스 물어보면 30초 안에 답하게',base+' 내용으로 고객이 물어볼 만한 질문 3개와 30초 안에 할 수 있는 쉬운 답을 만들어 줘','고객이 물을 질문 3개와 30초짜리 쉬운 답을 준비해 드려요')]}]};
    },
    /* 모닝 컨센서스 — 회원 화면에서만(고객 링크 fc·k·c·r 로 열리면 건너뜀) */
    consensus:function(){
      if(qp('fc')||qp('k')||qp('c')||qp('r'))return null;
      return{key:'consensus',delay:2000,tabs:[{label:'모닝 컨센서스',qs:[
        Q('📝','시장 얘기, 고객한테 30초로 쉽게 하려면?','오늘 모닝 컨센서스를 전문 용어 없이 고객에게 30초 안에 말할 수 있게 3줄로 정리해 줘. 투자 판단이나 매수·매도 권유는 빼 줘','오늘 시장 흐름을 고객 눈높이 3줄로 정리해 드려요'),
        Q('💬','고객이 「지금 팔아요, 사요?」 물으면 뭐라고 하지?','오늘 모닝 컨센서스를 본 고객이 「지금 팔아야 해요, 사야 해요?」라고 물을 때, 판단을 대신하지 않으면서 상담으로 자연스럽게 잇는 답을 2가지 만들어 줘','판단을 대신하지 않고 상담으로 잇는 답을 준비해 드려요'),
        Q('✉️','오늘 이거 보낼 만한 고객 골라서 카톡 카드로','오늘 모닝 컨센서스를 보낼 만한 투자·자산 관심 고객을 골라, 덧붙일 한 줄과 함께 카톡으로 보내기 카드로 만들어 줘','보낼 고객을 골라 덧붙일 한 줄과 카톡 카드로 드려요')]}]};
    },
    /* 상담용 통계 */
    stats:function(){
      return{key:'stats',tabs:[{label:'상담용 통계',qs:[
        Q('🛡️','통계 숫자 하나로 보장 점검 얘기 꺼내고 싶어','상담용 통계 중 보장 점검 얘기를 자연스럽게 꺼낼 수 있는 숫자 하나를 골라, 그 숫자로 시작하는 첫마디와 이어 갈 질문을 써 줘','숫자 하나로 시작하는 첫마디와 이어 갈 질문을 만들어 드려요'),
        Q('👥','법인 대표·직장인·은퇴자별로 먹히는 통계 하나씩','상담용 통계 중 법인 대표·직장인·은퇴자에게 각각 가장 와닿을 통계를 하나씩 골라 꺼내는 말까지 짝지어 줘','고객 유형별로 와닿는 통계와 꺼내는 말을 짝지어 드려요'),
        Q('✉️','통계 하나 넣어서 안부 겸 카톡','상담용 통계 하나를 넣어 부담 없는 안부 카톡을 써 줘. 판매 권유 없이 「한번 확인해 보시죠」 정도로 써 줘','숫자 하나로 관심을 끄는 안부 카톡을 써 드려요')]}]};
    },
    /* 금융경제통계 */
    snapshot:function(){
      return{key:'snapshot',tabs:[{label:'금융경제통계',qs:[
        Q('💬','예금만 하는 고객, 요즘 금리로 어떻게 말을 꺼내지?','요즘 기준금리·예금금리 흐름을 실제 숫자로 보고, 예금만 하는 고객에게 노후 준비 이야기를 자연스럽게 꺼내는 첫마디와 예상 질문·답을 만들어 줘','실제 금리 숫자로 노후 이야기를 꺼내는 첫마디를 만들어 드려요'),
        Q('🧮','물가 반영하면 노후자금 얼마나 더 드는지 숫자로','요즘 소비자물가 상승률을 반영하면 50대 고객이 은퇴 후 월 300만 원을 쓰는 데 필요한 자금이 얼마나 늘어나는지 자비아 계산기로 계산해 줘','물가를 반영한 노후자금 차이를 자비아 계산기로 보여 드려요'),
        Q('✉️','요즘 금리·환율 3줄, 고객 안부 카톡까지','요즘 금리·물가·환율 흐름을 실제 숫자로 3줄 정리하고, 그걸 담은 부담 없는 고객 안부 카톡도 써 줘','최신 숫자 3줄과 안부 카톡을 함께 드려요')]}]};
    },
    /* 이너서클 브리핑 */
    'inner-brief':function(){
      return{key:'inner-brief',tabs:[{label:'이너서클',qs:[
        Q('📝','이번 주 리포트, 대표님 만나면 써먹을 포인트만','이번 주 이너서클 리포트(위클리 컨센서스·Tax Master·법인Master)에서 법인 대표님 상담에 바로 써먹을 포인트 3개와 첫마디를 뽑아 줘','대표님 상담에 바로 쓸 포인트 3개와 첫마디를 뽑아 드려요'),
        Q('👥','이번 주 주제에 해당될 대표님 골라 줘','이번 주 이너서클 리포트 주제에 해당될 법인 대표님 고객을 골라 이유와 연락 순서를 정해 줘','해당될 대표님과 이유, 연락 순서를 정해 드려요'),
        Q('🤝','진행 중인 전문가 상담, 내가 지금 할 일 뭐야?','진행 중인 이너서클 전문가 상담을 보여 주고, 건마다 내가 지금 해야 할 일을 정리해 줘','상담별 진행 단계와 지금 할 일을 정리해 드려요')]}]};
    },
    /* 업무일지 */
    worklog:function(){
      return{key:'worklog',tabs:[{label:'업무일지',qs:[
        Q('🗣️','방금 상담한 거 말로 할게, 업무일지로 정리해 줘','방금 상담한 내용을 말할 테니 업무일지로 정리해 줘. 고객·내용·다음 할 일·다음 연락일 순서로 하나씩 물어봐 줘','말로 하면 고객·내용·다음 할 일로 정리해 남겨 드려요'),
        Q('✅','이번 주 내가 약속해 놓고 안 한 일 있어?','업무일지에서 이번 주 다음 할 일과 날짜가 지난 할 일을 찾아, 놓친 약속부터 순서대로 보여 줘','놓친 약속과 이번 주 할 일을 날짜순으로 모아 드려요'),
        Q('📊','이번 달 내 영업 돌아보고 다음 달 목표 잡아 줘','업무일지로 이번 달 내 영업 활동(상담 건수·주요 고객·진행 상황)을 정리하고 다음 달 목표를 제안해 줘','이번 달 활동을 정리하고 다음 달 목표를 제안해 드려요')]}]};
    },
    /* 문자 발송 */
    message:function(){
      return{key:'message',tabs:[{label:'문자 발송',qs:[
        Q('⏰','이번 달 보험나이 오르는 고객, 마감 전에 뭐라고 연락하지?','이번 달 상령일 고객을 찾아 청약 마감일 순서로 정리하고, 보장 점검을 권하는 안내 문구를 써 줘','상령일·청약 마감일 순서와 보장 점검 안내 문구를 드려요'),
        Q('🎂','이번 주 생일 고객, 한 분씩 다른 축하 문구','이번 주 생일 고객을 찾아 한 분 한 분 상황에 맞춘 축하 문구를 써 줘','한 분 한 분 다르게 쓴 축하 문구를 드려요'),
        Q('👋','연락 끊긴 고객한테 어색하지 않게 안부 보내고 싶어','연락 예정일이 지난 고객을 찾아, 오래 못 연락드린 게 어색하지 않은 안부 문구를 고객별로 써 줘','연락이 밀린 고객을 찾아 어색하지 않은 안부를 써 드려요')]}]};
    },
    /* 정부지원사업 조회 */
    'biz-support':function(){
      return{key:'biz-support',tabs:[{label:'정부지원사업',qs:[
        Q('🔎','내 고객사가 지금 신청할 수 있는 지원사업 있어?','내 고객사 중 한 곳의 조건(지역·업종·규모·인증)으로 지금 신청할 수 있는 정부 지원사업을 찾아 줘. 저장한 고객사가 없으면 조건을 하나씩 물어봐 줘','고객사 조건에 맞는 지원사업을 찾아 드려요'),
        Q('📅','마감 얼마 안 남은 것 중 대표님께 알려 드릴 만한 거','내 고객사 조건에 맞는 정부 지원사업을 마감 가까운 순으로 찾아, 대표님께 먼저 알려 드릴 만한 것을 골라 줘','마감 가까운 순으로 대표님께 알릴 만한 사업을 골라 드려요'),
        Q('✉️','지원사업 소식으로 대표님 미팅 잡는 카톡','고객사 대표님께 맞는 정부 지원사업 소식(지원 금액·마감·조건)으로 미팅을 잡는 카톡을 써 줘','지원사업 소식으로 미팅을 잡는 카톡을 써 드려요')]}]};
    },
    /* AI 제안서(문서형) */
    jebanseo_doc:function(){return{key:'jebanseo_doc',tabs:[{label:'AI 제안서',qs:PROPOSAL_QS()}]};},
    /* AI 제안서(슬라이드형) */
    jebanseo_program:function(){return{key:'jebanseo_program',tabs:[{label:'AI 제안서',qs:PROPOSAL_QS()}]};},
    /* 약관분석 */
    'policy-analysis':function(){
      return{key:'policy-analysis',tabs:[{label:'약관분석',qs:[
        Q('📂','보험사 약관 어디서 받아? 공시실 바로 알려 줘','보험사 약관을 내려받는 공시실 주소를 알려 줘. 어느 보험사인지 먼저 물어보고, 판매 중인 상품과 판매 중지 상품을 나눠서 알려 줘','보험사 공시실 주소를 판매 중·판매 중지로 나눠 알려 드려요'),
        Q('🔎','약관 PDF 올릴게, 면책·감액이랑 지급 조건만 뽑아 줘','약관 PDF를 올릴 테니 면책 기간·감액 기간·지급 조건·보장하지 않는 경우만 쉽게 뽑아 줘','올린 약관에서 면책·감액·지급 조건만 쉽게 뽑아 드려요'),
        Q('💬','고객이 「이거 보험금 나와요?」 물으면 약관 근거로 쉽게','고객이 「이거 보험금 나와요?」라고 물을 때 약관 근거로 쉽게 답하고 싶어. 고객 이름 없이 상황만 말할 테니, 확인할 약관 조항과 고객에게 할 말을 정리해 줘','고객 이름 없이 상황만 말하면 확인할 조항과 할 말을 정리해 드려요')]}]};
    },
    /* 월간 영업전략 */
    'monthly-report':function(){return{key:'monthly-report',tabs:[{label:'월간 영업전략',qs:MONTHLY_QS()}]};},
    /* 아침독서(자비아 안의 화면) */
    'morning-reading':function(){return{key:'morning-reading',tabs:[{label:'아침독서',qs:MORNING_QS()}]};},
    /* 고객 데일리 리포트 — 회원 브라우저(jarvia.co.kr)에서만. 고객은 mypb.kr 로 열어서 표시가 없으므로 뜨지 않는다 */
    'client-daily':function(){
      return{key:'client-daily',delay:3000,tabs:[{label:'고객 데일리 리포트',qs:[
        Q('✉️','오늘 이 리포트, 누구한테 보내야 답장이 올까?','오늘 고객 데일리 리포트 내용에 관심 있을 고객 3명을 관심사·최근 열람·고객이 답한 상담 신호로 골라, 덧붙일 한 줄과 함께 카톡으로 보내기 카드로 만들어 줘','관심 있을 고객 3명, 덧붙일 한 줄, 카톡 카드까지 드려요'),
        Q('💬','고객이 「이거 나도 해당돼요?」 물으면?','오늘 고객 데일리 리포트를 본 고객이 「이거 나도 해당돼요?」라고 물을 때 쉽게 답하는 말과 상담으로 잇는 질문을 만들어 줘','쉽게 답하는 말과 상담으로 잇는 질문을 준비해 드려요'),
        Q('👀','요즘 리포트 계속 열어 보는 고객 누구야? 전화 첫마디까지','최근 리포트를 여러 번 열어 본 고객을 보여 주고, 무엇을 봤는지에 맞춰 고객별 전화 첫마디를 써 줘','자주 열어 본 고객과 고객별 전화 첫마디를 드려요')]}]};
    },
    /* 고객 입력 · AI 비서 · 고객 현황 (fc.html?open=voice|ai|map 으로 열릴 때만) */
    fc:function(){
      var cd=$('#mpCustDetail'),cn=cd&&cd.classList.contains('show')&&vis(cd)?txt($('#mpcdName')):'';   /* 고객 상세를 보고 있으면 그 고객 전용 질문 */
      if(cn&&cn!=='고객'){var w='「'+cn+'」 고객';
        return{key:'fc-cust',cust:true,noAuto:true,tabs:[{label:'고객',title:cn+' 님',qs:[
          Q('🗓️',cn+' 님 다음 상담 준비',w+' 다음 상담을 준비해 줘 — 고객 정보·지난 상담 기억·최근 반응을 보고 꺼낼 이야기와 준비할 자료를 정리해 줘','고객 정보·자비아 AI 기억·최근 열람 반응을 모아 다음 상담에서 꺼낼 이야기와 준비할 자료를 정리합니다'),
          Q('📚',cn+' 님에게 맞는 자료 고르기',w+'에게 맞는 자비아 자료를 골라 보낼 순서를 정해 줘','관심사·가족·나이에 맞는 자비아 자료(리포트·콘텐츠·계산기)를 골라 보낼 순서를 정합니다'),
          Q('🧠',cn+' 님 지난 상담 이어서 정리',w+' 지난 상담 이야기를 이어서 정리하고 지켜야 할 약속을 알려 줘','지난 상담 요약·가족·관심사·약속을 이어서 정리하고 놓친 약속을 짚어 줍니다'),
          Q('✉️',cn+' 님에게 보낼 안부 카톡',w+'에게 보낼 안부 카톡을 최근 상담 내용과 관심사를 반영해서 써 줘','최근 상담과 관심사를 반영한 안부 문구를 만들고 「카톡으로 보내기」 카드로 드립니다')]}]};}
      var o=qp('open');
      if(o==='voice')return{key:'fc-voice',over:'#vmSheet',tabs:[{label:'고객 입력',qs:[
        Q('🗣️','방금 만난 고객, 말로 등록할게','방금 만난 고객을 등록해 줘. 이름, 나이, 직업, 관심사 순서로 하나씩 물어봐 줘','하나씩 물어보며 고객을 등록해 드려요'),
        Q('👥','명함 받은 이름들 한 번에 등록','고객 이름만 여러 명 한 번에 등록하고 싶어','이름만 여러 명을 한꺼번에 등록해 드려요'),
        Q('📞','통화 끝났어, 내용 남기고 다음 연락일 잡아 줘','방금 통화한 고객 상담 내용을 말할 테니 정리해서 남기고 다음 연락일도 잡아 줘','통화 내용을 정리해 남기고 다음 연락일을 잡아 드려요')]}]};
      if(o==='ai')return{key:'fc-ai',over:'#aiSheet',tabs:[{label:'AI 비서 → 자비아 AI',qs:[
        Q('🌅','오늘 뭐부터 하지?','자비아 시작','오늘 할 일·연락할 고객·새 자료를 한 번에 정리해 드려요'),
        Q('📞','오늘 전화할 고객 3명이랑 첫마디','오늘 전화할 고객 3명을 골라 고른 이유와 고객별 첫마디를 써 줘','오늘 전화할 3명과 이유, 고객별 첫마디를 드려요'),
        Q('❓','내 일 중에 자비아 AI한테 뭘 맡길 수 있어?','자비아로 할 수 있는 일을 내 업무 흐름에 맞춰 알려 줘','내 업무 흐름에 맞춰 맡길 수 있는 일을 알려 드려요')]}]};
      if(o==='map')return{key:'fc-map',tabs:[{label:'고객 현황',qs:[
        Q('🙋','상담하고 싶다고 손 든 고객 누구야?','고객이 「오늘의 질문」이나 「나도 해당될까요?」에 답하면서 상담이 필요하다고 한 고객을 보여 주고, 고객별로 무엇을 답했는지와 전화 첫마디를 써 줘','고객이 직접 답한 상담 신호로 손 든 고객과 첫마디를 드려요'),
        Q('⏰','연락 미뤄 둔 고객, 누구부터 어떻게 다시 연락하지?','연락 예정일이 지난 고객을 찾아 먼저 연락할 순서와 어색하지 않은 첫마디를 고객별로 써 줘','밀린 고객의 우선순위와 고객별 첫마디를 정리해 드려요'),
        Q('📅','다음 달 보험나이 오르는 고객 미리 챙기기','다음 달 상령일 고객을 청약 마감일 순으로 보여 주고, 보장 점검을 권하는 연락 순서를 정해 줘','다음 달 상령일 고객과 마감일, 연락 순서를 정리해 드려요')]}]};
      if(/^\/@/.test(location.pathname))return{key:'fc-platform',tabs:[{label:'나의 플랫폼',qs:[   /* 나의 플랫폼(내 채널) — 회원 브라우저에서만 */
        Q('✉️','내 채널 소개 카톡','내 고객 채널 링크를 주고 고객에게 소개하는 카톡 문구를 써 줘','내 고객 채널 링크와 함께 고객에게 보낼 소개 문구를 만듭니다'),
        Q('👀','내 채널을 본 고객','최근 내 채널이나 리포트를 본 고객을 보여 주고 연락 순서를 정해 줘','최근 내 채널·리포트를 본 고객과 연락 순서를 보여 줍니다'),
        Q('🪪','명함·프로필 문구','내 채널 링크를 명함과 카톡 프로필에 넣을 짧은 소개 문구를 써 줘','명함과 카톡 프로필에 넣을 짧은 소개 문구를 만듭니다'),
        Q('📥','고객 요청 확인','내 채널로 들어온 고객 요청을 정리하고 답장 문구를 만들어 줘','채널로 들어온 상담 요청·문의를 정리하고 답장 문구를 만듭니다')]}]};
      return null;
    },
    /* 상담용 간편계산기(calculators/quick.html) */
    'calc-quick':function(){
      return{key:'calc-quick',tabs:[{label:'간편계산기',qs:[
        Q('🧮','자녀 둘에게 10억 물려주면 세금 얼마? 줄일 방법까지','자녀 둘에게 10억을 상속하면 상속세가 얼마인지 자비아 계산기로 계산하고 고객 설명과 줄일 방법까지 정리해 줘','상속세를 계산하고 고객에게 설명할 말과 줄일 방법까지 정리해 드려요'),
        Q('🧮','55세 고객, 월 300만 원 쓰려면 얼마 모자라?','55세 고객이 월 300만 원 노후 생활비를 쓰려면 얼마가 필요한지 계산하고 부족분 채우는 방법을 알려 줘','필요한 노후자금과 부족분, 채우는 방법을 계산해 드려요'),
        Q('🧮','연봉 6천 직장인, 연금저축·IRP 900만 원 넣으면 얼마 돌려받아?','연봉 6천만 원 직장인이 연금저축·IRP에 900만 원 넣으면 세금을 얼마 돌려받는지 계산해 줘','돌려받는 세금을 계산해 드려요')]}]};
    },
    /* 계산기(전문가용) 첫 화면(calculators/) */
    'calc-pro':function(){   /* ★ 계산기 목록 화면은 질문 대신 「계산기마다 MyJai 질문이 있다」는 안내만 */
      return{key:'calc-pro',info:{t:'계산기마다 자비아 AI 추천 질문이 있어요',h:'계산기를 열면 자비아 AI 질문이 나와요',
        body:'계산기를 하나 열면, 그 계산기로 상담 때 가장 많이 하는 사례 4가지(계산·비교·고객 카톡·제안서)가 바로 펼쳐집니다. 고르고 「자비아 AI로 묻기」를 누르면 필요한 숫자는 자비아 AI가 하나씩 물어보고 계산 과정·놓치기 쉬운 점까지 정리해 드려요.',
        ex:[['🧮','상속세 계산기를 열면','「재산 20억·배우자와 자녀 둘 상속세」, 「배우자공제 최대로 받을 때 비교」 같은 질문이 나와요'],
            ['🏢','가지급금 계산기를 열면','「가지급금 3억 인정이자」, 「급여·배당·퇴직금 정리 방법 비교」, 「대표님 설득 첫마디」가 나와요'],
            ['🌅','연금 계산기를 열면','「고객 연금설계」, 「납입액별 연금 비교」, 「5년 늦게 시작할 때 차이」가 나와요']]},
        tabs:[{label:'계산기',qs:[Q('🧮','계산기마다 자비아 AI 추천 질문이 있어요','')]}]};
    },
    /* 계산기 각 화면 — 화면 제목(예: 증여세계산기)의 분야를 가려, 그 분야에서 상담 때 가장 많이 계산하는 사례 3개를 띄운다(분야를 못 찾으면 공통 질문) */
    'calc-each':function(){
      var nm=String(document.title||'').split(/\s+[|\-–]\s+/)[0].replace(/^(KFPC|JARVIA|JARVA)\s+/i,'').replace(/\s*\([^)]*\)\s*/g,' ').replace(/\s+(Pro\s*)?v\d+(\.\d+)*$/i,'').replace(/\s+Pro$/i,'').trim()||txt($('h1'));if(!nm)return null;   /* 「KFPC 복리 계산기」「(독립 실행형 · KRW)」「Pro v3」 같은 꾸밈은 뺀다 */
      var fn=location.pathname.split('/').pop();try{fn=decodeURIComponent(fn);}catch(e){}if(fn&&!/\.html$/.test(fn))fn+='.html';   /* 확장자 없는 주소(/calculators/xxx)도 같은 파일로 본다 */
      if(!calcData())return null;var CALC_CATS=window.MJN_CALC_CATS||[];
      var key='calc-'+location.pathname.split('/').pop(),cat=null,byf=window.MJN_CALC_BY_FILE[fn];
      if(byf)return{key:key,detail:true,autoAlways:true,tabs:[{label:nm,title:nm,qs:byf.map(function(x){
        var s=x[0]==='c'?'자비아 「'+nm+'」로 '+x[4]+'. 필요한 숫자는 고객 이름부터 하나씩 물어봐 주고, 계산 과정과 공제·세율 근거, 고객에게 설명할 말, 놓치기 쉬운 점까지 정리해 줘'
          :x[0]==='t'?x[4]+'. 자비아 「'+nm+'」 주제로, 고객 상황(이름·나이·가족)부터 물어봐 주고 고객에게 실제로 쓸 수 있는 말투로 써 줘'
          :x[4]+'. 자비아 「'+nm+'」 결과에서 이어서, 필요한 정보는 하나씩 물어봐 줘';
        return Q(x[1],x[2],s,x[3]);})}]};
      for(var i=0;i<CALC_CATS.length;i++){if(CALC_CATS[i][0].test(nm)){cat=CALC_CATS[i];break;}}
      var ask=function(c){return'자비아 「'+nm+'」로 '+c+' 도와줘. 필요한 정보는 고객 이름부터 하나씩 물어보고, 계산 결과와 고객에게 설명할 말, 놓치기 쉬운 점까지 정리해 줘';};
      if(cat)return{key:key,detail:true,autoAlways:true,tabs:[{label:nm,title:nm,qs:cat[1].map(function(x){return Q(x[0],x[1],ask(x[2]||x[1]));})}]};
      return{key:key,autoAlways:true,tabs:[{label:nm,title:nm,qs:[
        Q('🧮',nm+' 자비아 AI로 계산·설명','자비아 「'+nm+'」로 계산해 줘. 필요한 숫자는 하나씩 물어보고, 결과를 고객에게 설명할 말과 놓치기 쉬운 점·줄일 방법까지 정리해 줘'),
        Q('✉️','결과로 고객 카톡 쓰기','「'+nm+'」 계산 결과를 고객에게 설명하는 카톡 문구 써 줘. 결과 숫자는 내가 알려 줄게'),
        Q('🧭','함께 볼 계산기 추천','「'+nm+'」와 함께 고객 상담에 쓰면 좋은 자비아 계산기와 보는 순서를 추천해 줘')]}]};
    },
    /* 이너 Platform — 지금 연 메뉴(이너 홈·전문가 찾기·내 상담·본사 문의·브로슈어 리포트)에 맞춰 */
    inner:function(){
      var v=(document.querySelector('button[data-v].on')||{}).getAttribute;v=v?document.querySelector('button[data-v].on').getAttribute('data-v'):'brief';
      var M={
        brief:['이너 홈',[Q('📝','이번 주 리포트, 대표님 만나면 써먹을 포인트만','이번 주 이너서클 리포트(위클리 컨센서스·Tax Master·법인Master)에서 법인 대표님 상담에 바로 써먹을 포인트 3개와 첫마디를 뽑아 줘','대표님 상담에 바로 쓸 포인트 3개와 첫마디를 뽑아 드려요'),
          Q('👥','이번 주 주제에 해당될 대표님 골라 줘','이번 주 이너서클 리포트 주제에 해당될 법인 대표님 고객을 골라 이유와 연락 순서를 정해 줘','해당될 대표님과 이유, 연락 순서를 정해 드려요'),
          Q('🤝','진행 중인 전문가 상담, 내가 지금 할 일 뭐야?','진행 중인 이너서클 전문가 상담을 보여 주고, 건마다 내가 지금 해야 할 일을 정리해 줘','상담별 진행 단계와 지금 할 일을 정리해 드려요')]],
        find:['전문가 찾기',[Q('🧭','대표님 고민, 어느 전문가한테 맡기지?','법인 대표님 고민을 말할 테니 이너서클 전문가 중 세무·노무·M&A 등 어느 분야에 맡기면 좋을지 골라 주고 이유를 알려 줘','대표님 고민에 맞는 전문가 분야와 이유를 골라 드려요'),
          Q('✍️','상담 신청 글, 전문가가 바로 알아보게 써 줘','대표님 상황을 말할 테니 이너서클 전문가가 바로 이해하는 상담 신청 글로 정리해 줘','전문가가 바로 이해하는 상담 신청 글로 정리해 드려요'),
          Q('💬','대표님께 전문가 상담 권하는 첫마디','법인 대표님이 부담 없이 이너서클 전문가 상담을 받아들이도록 권하는 첫마디를 써 줘','대표님이 부담 없이 받아들이는 첫마디를 써 드려요')]],
        my:['내 상담',[Q('🤝','내 상담 어디까지 왔어? 내가 할 일은?','내 이너서클 전문가 상담 진행 현황을 보여 주고 건마다 내가 지금 할 일을 정리해 줘','상담별 진행 단계와 지금 할 일을 정리해 드려요'),
          Q('📝','전문가 답변을 대표님 말로 풀어 줘','최근 전문가 상담 결과를 대표님이 이해하기 쉬운 말로 풀어서 정리해 줘','전문가 답변을 대표님 눈높이로 풀어 드려요'),
          Q('✉️','대표님께 진행 상황 알리는 카톡','진행 중인 전문가 상담이 어디까지 왔는지 대표님께 알리는 카톡 문구를 써 줘','상담 진행 상황을 알리는 카톡을 써 드려요')]],
        hq:['본사 문의',[Q('✍️','본사에 물어볼 것 정리해서 문의 글로','본사에 문의할 내용을 말할 테니 빠짐없이 정리해서 문의 글로 만들어 줘','본사 문의 글로 빠짐없이 정리해 드려요'),
          Q('❓','이너서클 서비스 어떻게 써?','이너서클 서비스 이용 방법과 자주 묻는 질문을 알려 줘','이용 방법과 자주 묻는 질문을 알려 드려요')]],
        report:['브로슈어 리포트',[Q('👀','브로슈어 열어 본 대표님 누구야? 전화 첫마디까지','내 e북 브로슈어를 열어 본 고객을 보여 주고 연락 순서와 전화 첫마디를 정해 줘','열어 본 대표님과 연락 순서, 전화 첫마디를 드려요'),
          Q('📘','대표님별 브로슈어 링크 만들어 줘','법인 대표님 고객별로 e북 브로슈어 링크를 만들어 줘','대표님별 e북 브로슈어 링크를 만들어 드려요'),
          Q('✉️','대표님이 열어 보고 싶게 보내는 카톡','e북 브로슈어를 법인 대표님이 열어 보고 싶게 만드는 카톡 문구를 써 줘','대표님이 열어 보고 싶은 카톡을 써 드려요')]]};
      var x=M[v]||M.brief;
      return{key:'inner-'+(M[v]?v:'brief'),tabs:[{label:x[0],qs:x[1]}]};
    },
    /* CEO 브리핑 — 회원이 미리 보는 화면(?sample)에서만. 대표님이 받은 링크(?k)에서는 뜨지 않는다 */
    'inner-ceo':function(){
      if(!qp('sample')||qp('k'))return null;
      return{key:'inner-ceo',delay:2000,tabs:[{label:'CEO 브리핑',qs:[
        Q('💬','이번 주 브리핑, 대표님께 1분으로 설명하면?','이번 주 CEO 브리핑 핵심을 법인 대표님께 1분 안에 설명하는 말로 정리하고, 예상 질문 2개와 답도 써 줘','1분 설명과 예상 질문·답을 정리해 드려요'),
        Q('👥','이번 주 브리핑 보낼 대표님 골라 줘','이번 주 CEO 브리핑 주제가 맞는 법인 대표님 고객을 골라 이유와 보낼 순서를 정해 줘','주제가 맞는 대표님과 보낼 순서를 정해 드려요'),
        Q('✉️','대표님이 열어 보고 싶게 보내는 카톡','이번 주 CEO 브리핑을 법인 대표님이 열어 보고 싶게 만드는 짧은 카톡을 써 줘','대표님이 열어 보고 싶은 카톡을 써 드려요')]}]};
    },
    /* 이너서클 상담(전문가 상담 요청 작성) */
    'ic-case':function(){
      return{key:'ic-case',tabs:[{label:'이너서클 상담',qs:[
        Q('✍️','대표님 상황 말할게, 상담 요청 글로 정리해 줘','법인 대표님 상황을 말할 테니 이너서클 전문가가 바로 이해하는 상담 요청 글로 정리해 줘','전문가가 바로 이해하는 상담 요청 글로 정리해 드려요'),
        Q('🏢','감사보고서에서 상담에 필요한 숫자만 뽑아 줘','대표님 회사 감사보고서를 DART에서 찾아 전문가 상담에 필요한 핵심 숫자(매출·이익·부채·가지급금·이익잉여금)만 뽑아 줘. 회사 이름부터 물어봐 줘','DART 감사보고서에서 상담에 필요한 숫자만 뽑아 드려요'),
        Q('📂','상담 전에 대표님께 받아 둘 자료','전문가 상담 전에 대표님께 받아 둘 자료 목록을 상담 주제별로 정리해 줘','상담 주제별로 미리 받아 둘 자료를 정리해 드려요')]}]};
    },
    /* 이지M²(이지메모) */
    memo:function(){
      return{key:'memo',tabs:[{label:'이지메모',qs:[
        Q('🗂️','「고객미팅」 메모, 고객별로 묶고 할 일 뽑아 줘','이지메모 「고객미팅」 아래 메모를 고객별로 묶고 다음 할 일을 뽑아 줘','「고객미팅」 메모를 고객별로 묶고 할 일을 뽑아 드려요'),
        Q('✅','오늘 할 일이랑 밀린 일 정리','이지메모에서 오늘 할 일과 날짜가 지난 할 일을 모아 우선순위대로 보여 줘','오늘 할 일과 밀린 일을 우선순위대로 정리해 드려요'),
        Q('📝','방금 미팅 내용 「고객미팅」에 넣어 줘','방금 미팅한 내용을 말할 테니 정리해서 이지메모 「고객미팅」 아래에 넣어 줘','미팅 내용을 정리해 「고객미팅」 아래에 넣어 드려요')]}]};
    },
    /* 마이PB 재무검진 — 자비아 메인에서 연 회원 화면(?from=jv)에서만. 고객이 받은 링크에서는 뜨지 않는다 */
    'mypb-check':function(){
      if(qp('from')!=='jv')return null;
      return{key:'mypb-check',tabs:[{label:'재무검진',qs:[
        Q('✉️','재무검진 해 보시라고 부담 없이 권하는 카톡','마이PB 재무검진을 고객이 부담 없이 해 보도록 권하는 카톡 문구를 써 줘','고객이 부담 없이 검진해 보도록 권하는 카톡을 써 드려요'),
        Q('📥','검진 신청하거나 반응 보인 고객 누구야?','재무검진을 신청하거나 최근 마이PB에서 반응을 보인 고객을 보여 주고 먼저 연락할 순서를 정해 줘','검진 신청·반응 고객과 연락 순서를 정해 드려요'),
        Q('💬','검진 결과 받은 고객, 상담 잡는 첫마디','재무검진 결과를 받은 고객에게 상담을 제안하는 첫마디와 예상 질문·답을 만들어 줘','검진 결과로 상담을 잡는 첫마디와 예상 질문을 드려요')]}]};
    },
    /* 메인 화면 — 창(모달)으로 열리는 것만: 고객 반응 · 고객 생일·상령일 · 콘텐츠 상세. 창을 닫으면 줄도 사라진다 */
    index:function(){
      if(vis($('#jvtf')))return{key:'index-today',tabs:[{label:'오늘의 자비아',qs:[
        Q('🎯','오늘 자료 중에 내가 꼭 써야 할 것 하나만','오늘 자비아에 나온 자료 중 내 고객에게 가장 써먹기 좋은 것 하나를 골라, 이유와 보낼 고객, 첫마디까지 알려 줘','오늘 꼭 쓸 자료 하나와 보낼 고객, 첫마디를 골라 드려요'),
        Q('✉️','오늘 보낼 자료랑 받을 고객 짝지어 줘','오늘 자비아 자료와 내 고객을 짝지어 누구에게 무엇을 보낼지 정하고 카톡으로 보내기 카드로 만들어 줘','자료와 고객을 짝지어 카톡 카드로 드려요'),
        Q('📞','오늘 연락할 고객 순서','오늘 자비아 자료와 고객 반응을 보고 오늘 연락할 고객과 순서, 고객별 첫마디를 정해 줘','오늘 연락할 고객 순서와 첫마디를 정해 드려요')]}]};
      if(vis($('#mdl-monthly-guide')))return{key:'index-monthly',tabs:[{label:'월간 영업전략',qs:MONTHLY_QS()}]};   /* 월간 영업전략 들어가기 전 안내 창 */
      var ax=$('#aipx');if(ax&&ax.style.display==='flex')return{key:'index-proposal',tabs:[{label:'AI 제안서',qs:PROPOSAL_QS()}]};
      if(vis($('#mdl-jv-signal')))return{key:'index-signal',tabs:[{label:'고객 반응',qs:[
        Q('📞','요즘 자료 열어 본 고객 누구야? 전화 순서','최근 리포트·자료를 열어 본 고객을 보여 주고, 무엇을 봤는지에 맞춰 오늘 전화할 순서와 첫마디를 정해 줘','열어 본 고객과 전화 순서, 첫마디를 정해 드려요'),
        Q('🙋','상담하고 싶다고 손 든 고객 누구야?','고객이 「오늘의 질문」이나 「나도 해당될까요?」에 답하면서 상담이 필요하다고 한 고객을 보여 주고, 고객별로 무엇을 답했는지와 전화 첫마디를 써 줘','고객이 직접 답한 상담 신호로 손 든 고객과 첫마디를 드려요'),
        Q('📥','들어온 고객 요청, 답장까지','최근 들어온 고객 요청(상담·검진·미팅)을 정리하고 고객별 답장 문구를 만들어 줘','요청을 정리하고 고객별 답장을 만들어 드려요')]}]};
      if(vis($('#mdl-fcc-quick')))return{key:'index-fcc',tabs:[{label:'생일·상령일',qs:[
        Q('⏰','이번 달 보험나이 오르는 고객, 마감 전 연락 순서','이번 달 상령일 고객을 청약 마감일 순으로 정리하고, 보장 점검을 권하는 연락 순서와 첫마디를 정해 줘','상령일 고객의 마감일 순 연락 순서와 첫마디를 드려요'),
        Q('🎂','이번 주 생일 고객, 한 분씩 다른 축하 문구','이번 주 생일 고객을 찾아 한 분 한 분 상황에 맞춘 축하 문구를 써 줘','한 분 한 분 다르게 쓴 축하 문구를 드려요'),
        Q('📋','만기 다가오는 고객 상담 준비','만기가 다가오는 고객을 정리하고 고객별 만기 자금 상담 준비와 첫마디를 정리해 줘','만기 고객별 상담 준비와 첫마디를 정리해 드려요')]}]};
      if(vis($('#mdl-detail'))){
        var title=cut(txt($('#detail-inner h2')),60);if(!title)return null;
        var kind=txt($('#detail-inner .jvd-badge'))||'자료',base=kind+' 「'+title+'」';
        return{key:'index-detail',delay:3000,tabs:[{label:kind,title:title,qs:[
          Q('✉️','이 자료 누구한테 보내면 좋을까? 카톡 카드까지',base+'을 보내면 좋을 고객 3명을 관심사·최근 열람으로 골라, 덧붙일 한 줄과 함께 카톡으로 보내기 카드로 만들어 줘','보낼 고객 3명과 덧붙일 한 줄, 카톡 카드까지 드려요'),
          Q('💬','이걸로 전화하면 첫마디랑 예상 질문',base+' 내용으로 전화할 때 쓸 첫마디와 고객이 물을 질문 3개·답을 만들어 줘','첫마디와 예상 질문 3개·답을 준비해 드려요'),
          Q('🧮','이 주제로 고객 숫자 계산해 줘',base+' 주제와 이어지는 자비아 계산기로 고객 사례를 계산해 줘. 필요한 숫자는 하나씩 물어봐 줘','이어지는 자비아 계산기로 고객 숫자를 보여 드려요')]}]};
      }
      var mr=0;try{mr=+(sessionStorage.getItem('jv_mjn_mr')||0);}catch(_e){}   /* 아침독서는 바깥 사이트(북집)로 열리므로, 누르고 돌아온 메인 화면에서 15분 동안 띄운다 */
      if(mr&&Date.now()-mr<15*60000&&!document.hidden)return{key:'index-morning',tabs:[{label:'아침독서',qs:MORNING_QS()}]};
      /* ★ 오늘 챙길 고객 신호(메인 화면에 이미 나오는 숫자) — 열람 고객·고객 요청·생일/상령일 */
      var num=function(id){var e=$('#'+id);if(!e||e.style.display==='none'||getComputedStyle(e).display==='none')return 0;   /* 배지는 0이면 display:none — 메뉴 안에 있어 화면에 안 보여도 숫자는 읽는다 */var m=/\d+/.exec(txt(e));return m?+m[0]:0;};
      var nv=num('jvSigBadge'),nr=Math.max(num('header-fc-req-badge'),num('header-fc-req-badge-mobile'),num('header-fc-req-badge-burger')),pv=txt($('#fcc-bd-preview')),nt=/^오늘/.test(pv)?pv:'';
      if(!nv&&!nr&&!nt)return null;
      var qs=[],sig=[];
      if(nv){sig.push('열람 '+nv+'명');qs.push(Q('📞','오늘 자료를 연 고객 '+nv+'명 연락 순서','오늘 리포트나 자료를 열어 본 고객을 보여 주고 연락 순서와 고객별 첫마디를 정해 줘','지금 관심이 있는 고객입니다. 누가 무엇을 열어 봤는지 보고 연락 순서와 고객별 전화 첫마디를 정합니다'));}
      if(nr){sig.push('요청 '+nr+'건');qs.push(Q('📥','새 고객 요청 '+nr+'건 답장','들어온 고객 요청을 정리하고 고객별 답장 문구를 만들어 줘','상담·검진·미팅 요청을 정리하고 고객별 답장 문구를 만들어 바로 연락할 수 있게 합니다'));}
      if(nt){sig.push('생일·상령일');qs.push(Q('🎂','오늘 생일·상령일 고객 챙기기','오늘 생일이나 상령일인 고객을 정리하고 보낼 문구와 안내할 내용을 만들어 줘',pv+' — 축하 문구와 상령일 안내(보험료 오르기 전 점검)를 고객별로 만듭니다'));}
      qs.push(Q('🌅','오늘 브리핑으로 하루 시작','자비아 시작','오늘 할 일·연락할 고객·새 자료를 한 번에 정리해 하루를 시작합니다'));
      if(qs.length<4)qs.push(Q('📞','오늘 전화할 고객 3명','오늘 전화할 고객 3명을 골라 줘','열람·요청·연락일·상령일 신호로 오늘 전화할 고객 3명과 이유를 골라 줍니다'));
      return{key:'index-main',noAuto:true,delay:2500,tabs:[{label:'오늘 챙길 고객',title:'오늘 챙길 고객 — '+sig.join(' · '),qs:qs.slice(0,4)}]};
    }
  };

  var page=/\/calculators\/quick(\.html)?$/.test(location.pathname)?'calc-quick':/\/calculators\/(index\.html)?$/.test(location.pathname)?'calc-pro':/\/calculators\/(guide|admin)(\.html)?$/.test(location.pathname)?'':/\/calculators\/[^\/]+$/.test(location.pathname)?'calc-each':/^\/@/.test(location.pathname)?'fc':((location.pathname.split('/').pop()||'').replace(/\.html$/,'')||'index');   /* /@아이디 주소는 고객 채널(fc.html) */
  var ad=ADAPTERS[page];if(!ad)return;
  if(LS.get('jv_mjn_ok')!=='1')return;   /* 예전 「이 안내 끄기」(jv_mjn_off)는 다시 켤 길이 없어 없앴다 — 「오늘 안 보기」로 바꿈 */

  var css='.mjn{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translate(-50%,150%);width:min(560px,calc(100% - 16px));z-index:10050;transition:transform .45s cubic-bezier(.2,.9,.25,1.15);font-family:inherit;word-break:keep-all;-webkit-tap-highlight-color:transparent;line-height:normal;text-align:left}'
   +'.mjn.top{bottom:auto;top:calc(10px + env(safe-area-inset-top));transform:translate(-50%,-150%)}.mjn.top.on.away,.mjn.top.away{transform:translate(-50%,-150%)}'
   +'.mjn.on{transform:translate(-50%,0)}.mjn.on.away{transform:translate(-50%,150%);pointer-events:none}'
   +'.mjn *{box-sizing:border-box;margin:0}'
   +'.mjn .mjn-b{display:none!important}'   /* ★ [2026-12-12] 얇은 줄은 어떤 경우에도 보이지 않게 */
   +'.mjn-b{position:relative;display:flex;align-items:center;gap:10px;background:linear-gradient(120deg,#16294A 0%,#1F3A66 100%);border:1px solid rgba(232,196,124,.75);border-radius:16px;padding:8px 8px 8px 9px;color:#fff;box-shadow:0 10px 28px rgba(11,21,48,.30),inset 0 1px 0 rgba(255,255,255,.08);overflow:hidden}'
   +'.mjn-b:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:linear-gradient(#F3D58F,#C9963F)}'
   +'.mjn-b:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(110deg,transparent 40%,rgba(255,255,255,.16) 50%,transparent 60%);transform:translateX(-120%)}'
   +'.mjn.on .mjn-b:after{animation:mjnSh 1.6s ease-out .6s 1}@keyframes mjnSh{to{transform:translateX(120%)}}'
   +'.mjn-mk{position:relative;flex:none;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 30% 25%,#2A4778,#0F1E36);border:1.5px solid #E8C47C;color:#F3D58F;font-size:12px;font-weight:800;letter-spacing:-.02em;display:flex;align-items:center;justify-content:center}'
   +'.mjn-mk i{position:absolute;right:-3px;top:-3px;width:13px;height:13px;border-radius:50%;background:#E8C47C;color:#1B2F4E;font-style:normal;font-size:8px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #16294A}'
   +'.mjn.on .mjn-b .mjn-mk{animation:mjnRing 1.6s ease-out .5s 1}@keyframes mjnRing{0%{box-shadow:0 0 0 0 rgba(232,196,124,.7)}100%{box-shadow:0 0 0 12px rgba(232,196,124,0)}}'
   +'.mjn-t{flex:1;min-width:0;border:0;background:none;color:inherit;text-align:left;padding:0;cursor:pointer;font:inherit}'
   +'.mjn-t b{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:#E8C47C;letter-spacing:-.01em;white-space:nowrap;overflow:hidden}'
   +'.mjn-t b em{font-style:normal;font-size:10px;font-weight:800;color:#1B2F4E;background:#E8C47C;border-radius:6px;padding:0 5px;line-height:15px;overflow:hidden;text-overflow:ellipsis}'
   +'.mjn-t span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;margin-top:2px;font-size:13px;font-weight:600;line-height:1.4;overflow:hidden;color:#F4F7FC}'
   +'.mjn-go{flex:none;display:flex;align-items:center;gap:4px;border:0;border-radius:11px;background:linear-gradient(135deg,#F6DE9E,#E8C47C 55%,#D2A85A);color:#1B2F4E;font:inherit;font-size:12.5px;font-weight:800;padding:9px 11px;cursor:pointer;white-space:nowrap;box-shadow:0 2px 8px rgba(201,150,63,.35)}'
   +'.mjn-x{flex:none;width:26px;height:26px;border:0;border-radius:50%;background:rgba(255,255,255,.07);color:#AFC0D8;font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}'
   +'.mjn-p{display:none;max-height:calc(100dvh - 24px - var(--mjn-lift,0px));overflow:auto;background:linear-gradient(170deg,#16294A 0%,#1B3157 100%);border:1px solid rgba(232,196,124,.75);border-radius:20px;padding:8px 14px 12px;color:#fff;box-shadow:0 16px 40px rgba(11,21,48,.38)}'
   +'.mjn.open .mjn-b{display:none}.mjn.open .mjn-p{display:block;animation:mjnUp .28s ease-out}@keyframes mjnUp{from{transform:translateY(14px);opacity:.4}to{transform:none;opacity:1}}'
   +'.mjn-gr{width:38px;height:4px;border-radius:2px;background:rgba(232,196,124,.55);margin:0 auto 10px;cursor:pointer}'
   +'.mjn-ph{display:flex;align-items:center;gap:10px;margin-bottom:12px}.mjn-ph div.h{flex:1;min-width:0}.mjn-ph small{display:block;font-size:11px;color:#9FB0C8}.mjn-ph strong{display:block;font-size:15px;font-weight:800;color:#fff;letter-spacing:-.02em}'
   +'.mjn-tabs{display:flex;gap:4px;background:rgba(0,0,0,.22);border-radius:12px;padding:4px;margin-bottom:10px}'
   +'.mjn-tab{flex:1;min-width:0;border:0;background:transparent;color:#AFC0D8;border-radius:9px;padding:8px 6px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
   +'.mjn-tab.on{background:#E8C47C;color:#1B2F4E;box-shadow:0 2px 6px rgba(0,0,0,.2)}'
   +'.mjn-tt{display:flex;gap:8px;align-items:flex-start;background:rgba(255,255,255,.05);border-radius:10px;padding:8px 10px;margin-bottom:10px;font-size:12px;color:#C9D3E3;line-height:1.5}.mjn-tt i{font-style:normal;color:#E8C47C;font-weight:800;flex:none}'
   +'.mjn-qs{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}'
   +'.mjn-q{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#D5DDEA;border-radius:12px;padding:9px 10px;font:inherit;font-size:13px;font-weight:600;line-height:1.4;cursor:pointer;transition:border-color .15s,background .15s}'
   +'.mjn-q .qi{flex:none;width:28px;height:28px;border-radius:9px;background:rgba(232,196,124,.12);display:flex;align-items:center;justify-content:center;font-size:14px}'
   +'.mjn-q .qt{flex:1;min-width:0}.mjn-q .qd{display:none;margin-top:4px;font-size:12px;font-weight:500;line-height:1.5;color:#9FB0C8}.mjn-q.on .qd{display:block}.mjn-q{padding:8px 10px}'
   +'.mjn-q .ck{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid rgba(255,255,255,.3)}'
   +'.mjn-q.on{border-color:#E8C47C;background:rgba(232,196,124,.12);color:#fff}.mjn-q.on .ck{border-color:#E8C47C;background:#E8C47C;box-shadow:inset 0 0 0 3px #1B3157}'
   +'.mjn-nm{margin:2px 0 10px}.mjn-nm input{display:block;width:100%;box-sizing:border-box;border:1px solid rgba(232,196,124,.35);background:rgba(255,255,255,.06);color:#F4F7FC;border-radius:11px;padding:10px 12px;font:inherit;font-size:16px;outline:none}.mjn-nm input::placeholder{color:#8FA0BA;font-size:13px}.mjn-nm input:focus{border-color:#E8C47C}.mjn-nh{margin-top:5px;font-size:11.5px;line-height:1.5;color:#9FB0C8}'
   +'.mjn-pgo{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;border:0;border-radius:13px;background:linear-gradient(135deg,#F6DE9E,#E8C47C 55%,#D2A85A);color:#1B2F4E;font:inherit;font-size:15px;font-weight:800;padding:12px;cursor:pointer;box-shadow:0 4px 14px rgba(201,150,63,.4)}'
   +'.mjn-pf{display:flex;justify-content:space-between;gap:8px;margin-top:10px;font-size:11.5px}.mjn-pf a{color:#9FB0C8;text-decoration:none;cursor:pointer;white-space:nowrap}'
   +'.mjn-cv{position:fixed;inset:0;z-index:10060;background:rgba(10,18,32,.6);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;font-family:inherit;word-break:keep-all;line-height:normal;text-align:left}.mjn-cv *{box-sizing:border-box;margin:0}'
   +'.mjn-cb{width:100%;max-width:400px;max-height:calc(100dvh - 28px);overflow:auto;background:linear-gradient(170deg,#16294A 0%,#1B3157 100%);border:1px solid rgba(232,196,124,.75);border-radius:20px;padding:14px 16px 12px;color:#fff;box-shadow:0 16px 40px rgba(11,21,48,.4)}'
   +'.mjn-cb .mjn-ph{margin-bottom:12px}.mjn-cb .mjn-tt{margin-bottom:12px}.mjn-cb .mjn-pf{margin-top:12px}'
   +'.mjn-cb .mjn-pgo{text-decoration:none;margin-top:4px}.mjn-cp{font-size:13px;line-height:1.6;color:#D5DDEA;margin-bottom:10px}'
   +'.mjn-cs{margin:0 0 12px 18px!important;padding:0;font-size:12.5px;line-height:1.7;color:#C9D3E3}.mjn-cn{margin-top:10px;font-size:11.5px;color:#9FE6C6;text-align:center}'
   +'@media(max-width:360px){.mjn-b{gap:8px}.mjn-b .mjn-mk{width:30px;height:30px;font-size:11px}.mjn-go .gl{display:none}.mjn-go{padding:9px 10px}.mjn-t span{font-size:12.5px}.mjn-tab{font-size:11.5px;padding:8px 3px}.mjn-t b .lb{display:none}}'
   +'.mjn:not(.open){left:auto;right:calc(12px + env(safe-area-inset-right));width:auto;transform:translate(0,calc(100% + var(--mjn-lift,0px) + 24px))}.mjn.on:not(.open){transform:none}.mjn.on.away:not(.open){transform:translate(0,calc(100% + var(--mjn-lift,0px) + 24px))}'   /* ★ [2026-12-16] 접혀 있을 때는 오른쪽 아래 MJ 버튼만 */
   +'.mjn.top:not(.open){transform:translate(0,calc(-100% - 24px))}.mjn.top.on:not(.open){transform:none}.mjn.top.on.away:not(.open),.mjn.top.away:not(.open){transform:translate(0,calc(-100% - 24px))}'
   +'.mjn-fw{display:none;align-items:center;justify-content:flex-end;gap:8px}.mjn:not(.open) .mjn-fw{display:flex}'
   +'.mjn-fab{position:relative;flex:none;width:46px;height:46px;border-radius:50%;border:1.5px solid #E8C47C;background:radial-gradient(circle at 30% 25%,#2A4778,#0F1E36);color:#F3D58F;font:inherit;font-size:14px;font-weight:800;letter-spacing:-.02em;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 6px 18px rgba(11,21,48,.35)}'
   +'.mjn-fab i{position:absolute;right:-2px;top:-2px;width:15px;height:15px;border-radius:50%;background:#E8C47C;color:#1B2F4E;font-style:normal;font-size:9px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #0F1E36}'
   +'.mjn-tip{display:none;max-width:min(240px,calc(100vw - 90px));background:linear-gradient(120deg,#16294A,#1F3A66);color:#F4F7FC;border:1px solid rgba(232,196,124,.75);border-radius:12px;padding:8px 11px;font-size:12.5px;font-weight:600;line-height:1.4;box-shadow:0 6px 18px rgba(11,21,48,.3);cursor:pointer;white-space:normal}'
   +'.mjn.tip .mjn-tip{display:block;animation:mjnUp .28s ease-out}'
   +'.jv-i{background:none!important;border:0!important;border-radius:24%!important;padding:0!important;color:transparent!important}.jv-i img{display:block;width:100%;height:100%}.mjn-fab.jv-i{box-shadow:0 6px 16px rgba(15,36,64,.35)}'   /* ★ [2026-12-19] MyJai → 자비아 AI: MJ 자리에 JAI 아이콘 */
   +'.jv-badge{display:inline-flex;align-items:center;gap:3px;background:linear-gradient(135deg,#F3E3B8,#C9A96E);color:#0F2440;font-weight:800;font-size:.92em;line-height:1.45;padding:0 .62em 0 .5em;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.3);vertical-align:.06em;white-space:nowrap}.jv-badge i{font-style:normal;font-size:.78em}'   /* ★ [2026-12-19] 「✦자비아 AI」 강조(어두운 바탕용 골드) */
   +'@media(prefers-reduced-motion:reduce){.mjn{transition:none}.mjn-p{animation:none!important}.mjn.on .mjn-b:after,.mjn.on .mjn-b .mjn-mk{animation:none}}';

  var el=null,data=null,tab=0,qi=0,curKey='',showT=null,pageOn=-1;
  /* ★ [2026-12-08] MyJai 커넥터를 연결한 회원만 Claude 로 보낸다(index.html 이 jv_mjn_conn=1 을 남김 — 서버 users.mjConn 기준).
     연결 전이면 일반 Claude 로 넘기지 않고 연결 안내 창을 띄운다 */
  var OC='https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName='+encodeURIComponent('자비아')+'&connectorUrl='+encodeURIComponent('https://mcp-connector-388025068900.asia-northeast3.run.app/mcp');
  function conn(){if(LS.get('jv_mjn_conn')==='1')return true;var v=+(LS.get('myjai_conn_ok')||0);return v>0&&Date.now()-v<30*86400000;}   /* ★ [2026-12-12] 연결 도우미·conn-guard 기록(myjai_conn_ok)도 연결로 본다 */
  function copyQ(t){try{if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(t).catch(function(){});return;}var a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();}catch(e){}}
  function connSheet(q){
    var old=document.getElementById('mjnConn');if(old)old.remove();
    var ov=document.createElement('div');ov.id='mjnConn';ov.className='mjn-cv';
    ov.innerHTML='<div class="mjn-cb" role="dialog" aria-modal="true" aria-label="자비아 AI 연결 안내"><div class="mjn-ph"><div class="mjn-mk jv-i" aria-hidden="true"><img src="/jarvia-ai-icon.svg" alt=""></div><div class="h"><small>이 질문은 자비아 AI가 답합니다</small><strong><span class="jv-badge"><i>✦</i>자비아 AI</span>를 먼저 연결해 주세요</strong></div><button type="button" class="mjn-x" data-cx aria-label="닫기">✕</button></div>'
      +'<div class="mjn-tt"><i>“</i><span>'+esc(q.t)+'</span></div>'
      +'<p class="mjn-cp">연결하면 회원님 고객·자비아 자료·계산기로 바로 답해 드립니다. 연결하지 않고 물으면 일반 AI가 답해서 회원님 고객과 자료를 모릅니다.</p>'
      +'<a class="mjn-pgo" href="/myjai.html#conn" target="_blank" rel="noopener">연결 도우미 열기 ›</a>'   /* ★ [2026-12-12] 연결 안내는 연결 도우미 한 곳으로 */
      +'<div class="mjn-pf"><a data-cx>닫기</a></div>'
      +'<div class="mjn-cn">질문은 복사해 두었어요 — 연결 후 Claude 입력창에 붙여 넣어도 됩니다.</div></div>';
    ov.addEventListener('click',function(e){if(e.target===ov||e.target.closest('[data-cx]'))ov.remove();});
    copyQ('자비아, '+q.s);
    document.body.appendChild(ov);
  }
  /* 고객 이름 칸 — 늘 빈칸에서 시작. 적은 이름은 지금 화면에서만 쓰고, 화면이 바뀌거나 묻고 나면 비운다(다른 고객 이름이 실수로 들어가지 않게) */
  var curName='';try{sessionStorage.removeItem('jv_mjn_cn');}catch(e){}
  function cname(){return curName;}
  function nameHint(n){n=String(n||'').replace(/[「」<>]/g,'').trim();return n?'✔ 「'+esc(n)+'」 고객으로 묻습니다 — 자비아 AI가 이 고객 정보·지난 상담을 찾아 바로 답해요':'💡 고객 이름을 적으면 자비아 AI가 그 고객 정보·지난 상담을 찾아 바로 답해요. 비워 두면 자비아 AI가 먼저 물어봐요. 목록에 없는 이름이면 먼저 알려 드려요';}
  function withName(q){var n=data&&data.cust?'':String(cname()).replace(/[「」<>]/g,'').trim();if(!n)return q;
    var s=q.s.replace('필요한 숫자는 고객 이름부터 하나씩 물어봐 주고','필요한 숫자는 하나씩 물어봐 주고').replace('고객 상황(이름·나이·가족)부터','고객 상황(나이·가족)부터').replace('필요한 정보는 고객 이름부터 하나씩 물어보고','필요한 정보는 하나씩 물어보고');
    return{ic:q.ic,t:q.t,d:q.d,s:'「'+n+'」 고객 건이야. '+s};}
  function ask(q){if(!conn()){connSheet(q);return;}var u=CLAUDE+encodeURIComponent('자비아, '+q.s);copyQ('자비아, '+q.s);
    if(LS.get('jv_mjn_direct')==='1'){var w=null;try{w=window.open(u,'_blank');}catch(e){}if(w){try{w.opener=null;}catch(e){}}else location.href=u;return;}
    goSheet(q,u);}
  /* ★ [2026-12-14] Claude 웹(claude.ai)은 앱과 로그인이 따로라 로그인 화면이 먼저 나올 수 있다 — 질문을 복사해 두고 안내한 뒤 회원이 직접 눌러 연다(「다음부터 바로 열기」 체크 시 jv_mjn_direct=1) */
  function goSheet(q,u){
    var old=document.getElementById('mjnGo');if(old)old.remove();
    var ov=document.createElement('div');ov.id='mjnGo';ov.className='mjn-cv';
    ov.innerHTML='<div class="mjn-cb" role="dialog" aria-modal="true" aria-label="Claude로 묻기 안내"><div class="mjn-ph"><div class="mjn-mk jv-i" aria-hidden="true"><img src="/jarvia-ai-icon.svg" alt=""></div><div class="h"><small>질문을 복사해 두었어요</small><strong>Claude를 열어 <span class="jv-badge"><i>✦</i>자비아 AI</span>에게 물어볼게요</strong></div><button type="button" class="mjn-x" data-cx aria-label="닫기">✕</button></div>'
      +'<div class="mjn-tt"><i>“</i><span>'+esc(q.t)+'</span></div>'
      +'<p class="mjn-cp">아래 버튼을 누르면 Claude가 열리고 질문이 들어가 있어요.</p>'
      +'<ul class="mjn-cs"><li><b>로그인 화면이 나오면</b> Claude 앱에서 쓰는 것과 <b>같은 계정</b>(구글·이메일)으로 한 번만 로그인하세요. 다음부터는 바로 열려요.</li>'
      +'<li>로그인 뒤 질문이 안 보이면 입력창을 길게 눌러 <b>붙여넣기</b> 하세요.</li>'
      +'<li>Claude <b>앱</b>을 쓰신다면 앱을 열고 입력창에 붙여 넣어도 됩니다.</li></ul>'
      +'<a class="mjn-pgo" data-go href="'+esc(u)+'" target="_blank" rel="noopener">Claude 열기 ›</a>'
      +'<label style="display:flex;align-items:center;gap:7px;margin-top:10px;font-size:12.5px;color:#C9D3E3;cursor:pointer"><input type="checkbox" data-dr style="width:17px;height:17px;margin:0;accent-color:#E8C47C"> 다음부터 이 안내 없이 바로 열기</label>'
      +'<div class="mjn-pf"><a data-cx>닫기</a></div></div>';
    ov.addEventListener('click',function(e){
      if(e.target.closest('[data-go]')){var c=ov.querySelector('[data-dr]');if(c&&c.checked)LS.set('jv_mjn_direct','1');setTimeout(function(){ov.remove();},0);return;}
      if(e.target===ov||e.target.closest('[data-cx]'))ov.remove();});
    document.body.appendChild(ov);
  }
  function build(){
    if(el)return;
    var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
    el=document.createElement('div');el.className='mjn';el.setAttribute('role','region');el.setAttribute('aria-label','자비아 AI 추천 질문');
    document.body.appendChild(el);
    el.addEventListener('input',function(e){if(e.target&&e.target.hasAttribute&&e.target.hasAttribute('data-nm')){curName=e.target.value;var h=el.querySelector('[data-nh]');if(h)h.innerHTML=nameHint(curName);}});
    el.addEventListener('click',function(e){
      var b=e.target.closest('[data-ask],[data-open],[data-close],[data-x],[data-tab],[data-q],[data-today]');if(!b||!data)return;
      var t=data.tabs[tab]||data.tabs[0];
      if(b.hasAttribute('data-ask')){var aq=withName(t.qs[qi]||t.qs[0]);curName='';var ni=el.querySelector('[data-nm]');if(ni)ni.value='';var nh=el.querySelector('[data-nh]');if(nh)nh.innerHTML=nameHint('');ask(aq);return;}   /* 묻고 나면 이름 칸을 비운다 */
      if(b.hasAttribute('data-open')){clearTimeout(tipT);el.classList.remove('tip');el.classList.add('open');place();return;}
      if(b.hasAttribute('data-close')||b.hasAttribute('data-x')){el.classList.remove('open');place();return;}   /* ★ [2026-12-16] 닫으면 MJ 버튼으로 접는다 */
      if(b.hasAttribute('data-today')){LS.set('jv_mjn_t_'+curKey,today());hide();return;}   /* 오늘 이 화면에서만 숨김 */
      if(b.hasAttribute('data-tab')){tab=+b.getAttribute('data-tab');qi=0;render();el.classList.add('open');return;}
      if(b.hasAttribute('data-q')){qi=+b.getAttribute('data-q');render();el.classList.add('open');return;}
    });
  }
  function render(){
    var t=data.tabs[tab]||data.tabs[0],q=t.qs[qi]||t.qs[0],multi=data.tabs.length>1,nm=LS.get('jv_mjn_nm')||'';
    if(data.info){var I=data.info;   /* 안내만 하는 바(묻기 없음) */
      el.innerHTML='<div class="mjn-b"><div class="mjn-mk jv-i" aria-hidden="true"><img src="/jarvia-ai-icon.svg" alt=""></div>'
        +'<button type="button" class="mjn-t" data-open aria-label="안내 보기"><b><span class="lb">자비아 AI 안내</span> ▾</b><span>'+esc(I.t)+'</span></button>'
        +'<button type="button" class="mjn-go" data-open>알아보기 ›</button><button type="button" class="mjn-x" data-x aria-label="닫기">✕</button></div>'
        +'<div class="mjn-p"><div class="mjn-gr" data-close aria-hidden="true"></div>'
        +'<div class="mjn-ph"><div class="mjn-mk jv-i" aria-hidden="true"><img src="/jarvia-ai-icon.svg" alt=""></div><div class="h"><small>'+(nm?esc(nm)+', ':'')+'알아 두세요</small><strong>'+esc(I.h)+'</strong></div><button type="button" class="mjn-x" data-close aria-label="접기">✕</button></div>'
        +'<div class="mjn-cp" style="margin:0 0 12px">'+esc(I.body)+'</div>'
        +'<div class="mjn-qs">'+I.ex.map(function(x){return'<div class="mjn-q" style="cursor:default"><span class="qi" aria-hidden="true">'+esc(x[0])+'</span><span class="qt">'+esc(x[1])+'<span class="qd">'+esc(x[2])+'</span></span></div>';}).join('')+'</div>'
        +'<button type="button" class="mjn-pgo" data-close>계산기 고르러 가기 ›</button>'
        +'<div class="mjn-pf"><a href="/myjai.html#conn" target="_blank" rel="noopener">처음이라면 연결하기 ›</a><a data-today>오늘 이 화면 안 보기</a></div></div>';
      return;}
    el.innerHTML='<div class="mjn-fw"><span class="mjn-tip" data-open>이 화면 질문은 자비아 AI가 도와드려요</span><button type="button" class="mjn-fab jv-i" data-open aria-label="자비아 AI 추천 질문 열기"><img src="/jarvia-ai-icon.svg" alt=""></button></div>'   /* ★ [2026-12-16] 접혀 있을 때 보이는 MJ 버튼 */
      +'<div class="mjn-b"><div class="mjn-mk jv-i" aria-hidden="true"><img src="/jarvia-ai-icon.svg" alt=""></div>'
      +'<button type="button" class="mjn-t" data-open aria-label="질문 더 보기"><b><span class="lb">자비아 AI 추천 질문</span>'+(multi?' <em>'+esc(t.label.split(' · ')[0])+' 카드</em>':'')+' ▾</b><span>「'+esc(q.t)+'」</span></button>'
      +(data.detail?'<button type="button" class="mjn-go" data-open>질문 보기 ›</button>'   /* 상세 화면: 바로 묻지 않고 질문 창부터 */
        :'<button type="button" class="mjn-go" data-ask><span class="gl">'+(conn()?'자비아 AI로 ':'연결하고 ')+'</span>묻기 ›</button>')+'<button type="button" class="mjn-x" data-x aria-label="닫기">✕</button></div>'
      +'<div class="mjn-p"><div class="mjn-gr" data-close aria-hidden="true"></div>'
      +'<div class="mjn-ph"><div class="mjn-mk jv-i" aria-hidden="true"><img src="/jarvia-ai-icon.svg" alt=""></div><div class="h"><small>'+(nm?esc(nm)+', ':'')+'눌러서 바로 물어보세요</small><strong>누르면 <span class="jv-badge"><i>✦</i>자비아 AI</span>가 바로 답을 만들어 드려요</strong></div><button type="button" class="mjn-x" data-close aria-label="접기">✕</button></div>'
      +(multi?'<div class="mjn-tabs" role="tablist">'+data.tabs.map(function(x,i){return'<button type="button" role="tab" aria-selected="'+(i===tab)+'" class="mjn-tab'+(i===tab?' on':'')+'" data-tab="'+i+'">'+esc(x.label)+'</button>';}).join('')+'</div>':'')
      +(t.title?'<div class="mjn-tt"><i>“</i><span>'+esc(t.title)+'</span></div>':'')
      +'<div class="mjn-qs">'+t.qs.map(function(x,i){return'<button type="button" class="mjn-q'+(i===qi?' on':'')+'" data-q="'+i+'" aria-pressed="'+(i===qi)+'"><span class="qi" aria-hidden="true">'+esc(x.ic||'💬')+'</span><span class="qt">'+esc(x.t)+(x.d?'<span class="qd">'+esc(x.d)+'</span>':'')+'</span><span class="ck" aria-hidden="true"></span></button>';}).join('')+'</div>'
      +(data.cust?'':'<div class="mjn-nm"><input type="text" data-nm maxlength="20" autocomplete="off" placeholder="고객 이름 (선택)" value="'+esc(cname())+'"><div class="mjn-nh" data-nh>'+nameHint(cname())+'</div></div>')
      +'<button type="button" class="mjn-pgo" data-ask>'+(conn()?'자비아 AI로 묻기 ›':'자비아 AI 연결하고 묻기 ›')+'</button>'
      +'<div class="mjn-pf"><a href="/myjai.html#conn" target="_blank" rel="noopener">처음이라면 연결하기 ›</a><a data-today>오늘 이 화면 안 보기</a></div></div>';
  }
  /* 화면 아래에 고정된 막대(탭바·하단 버튼·오디오 바 등)가 있으면 그 위로 올리고,
     아래에서 올라온 시트(보내기 창 등)가 열려 있으면 잠시 숨긴다. 전체를 덮는 창(모달 배경·상세 보기)은 그대로 둔다 */
  /* 화면 전체를 어둡게 덮은 팝업 배경(반투명)이 맨 위에 있는가 — 불투명한 본문 틀·투명한 틀은 팝업이 아니다 */
  function dimmed(W,H){
    var big=function(x){var r=x.getBoundingClientRect();return r.width>=W*0.9&&r.height>=H*0.9;};
    var dim=function(x){var c=getComputedStyle(x);if(+c.opacity<0.3||c.visibility==='hidden'||c.display==='none')return false;var m=/rgba?\(([^)]+)\)/.exec(c.backgroundColor||''),a=m?m[1].split(',').map(parseFloat):[];a=a.length>3?a[3]:(a.length?1:0);return a>=0.08&&a<=0.97;};
    var pts=[[W/2,H/2],[W/2,H*0.25]],i,j,k,n,f,ps;
    for(i=0;i<pts.length;i++){
      var st=[];try{st=document.elementsFromPoint(pts[i][0],pts[i][1])||[];}catch(e){}
      for(j=0;j<st.length;j++){
        n=st[j];if(el.contains(n))continue;
        for(f=n;f&&f!==document.body&&f!==document.documentElement;f=f.parentElement){
          ps=getComputedStyle(f).position;if(ps!=='fixed'&&ps!=='absolute')continue;
          if(!big(f))continue;
          if(dim(f))return f;
          for(k=0;k<f.children.length;k++){var ch=f.children[k],cp=getComputedStyle(ch).position;if((cp==='absolute'||cp==='fixed')&&big(ch)&&dim(ch))return f;}   /* 투명한 틀 안에 따로 깔린 어두운 배경(아래에서 올라오는 창) */
        }
        break;   /* 그 점에서 맨 위에 보이는 것만 본다 */
      }
    }
    return null;
  }
  function corner(W,H,lift){   /* ★ [2026-12-16] MJ 버튼이 놓일 자리를 짚어 보고, 화면에 고정된 다른 버튼이 있으면 그 위로 올린다(최대 4번 · 화면 60%까지) */
    for(var g=0;g<4;g++){
      var bt=lift?lift+8:10,top=0,xs=[W-20,W-35,W-52],ys=[H-bt-4,H-bt-23,H-bt-42],i,j,k,st,n,f,c,r;
      for(i=0;i<xs.length;i++)for(j=0;j<ys.length;j++){
        st=[];try{st=document.elementsFromPoint(xs[i],ys[j])||[];}catch(e){}
        for(k=0;k<st.length;k++){n=st[k];if(el.contains(n))continue;
          for(f=n;f&&f!==document.body&&f!==document.documentElement;f=f.parentElement){if(getComputedStyle(f).position==='fixed')break;}
          if(f&&f!==document.body&&f!==document.documentElement){
            r=f.getBoundingClientRect();
            if(r.height<=H*0.3&&r.width<=W*0.6){if(!top||r.top<top)top=r.top;}
            else{c=n.closest&&n.closest('button,a,input,select,textarea,label,[onclick],[role="button"]');if(c&&f.contains(c)){r=c.getBoundingClientRect();if(r.height<=120&&(!top||r.top<top))top=r.top;}}
          }
          break;}   /* 그 점에서 맨 위에 보이는 것만 */
      }
      if(!top)break;var nl=Math.round(H-top);if(nl<=lift||nl>H*0.6)break;lift=nl;
    }
    return lift;
  }
  function place(){
    if(!el)return;
    if(el.classList.contains('top')){el.style.bottom='';el.style.removeProperty('--mjn-lift');el.classList.remove('away');return;}   /* 위쪽에 둔 화면은 아래 막대를 볼 필요 없음 */
    var H=window.innerHeight,W=window.innerWidth,lift=0,away=false,seen=[],st=[];
    var ov=data&&data.over?$(data.over):null,dm=null;   /* over: 이 질문이 속한 창(고객입력·AI 비서처럼 아래에서 올라오는 창) — 그 창 위에서는 숨기지 않는다 */
    if(page!=='index'||curKey==='index-morning'||curKey==='index-main'){dm=dimmed(W,H);away=!!dm&&!(ov&&(dm===ov||dm.contains(ov)||ov.contains(dm)));}   /* 고객 상세 같은 팝업이 떠 있으면 숨긴다(팝업의 ✕·버튼을 가리지 않게). 메인의 창별 질문은 그 창 위에 띄우는 것이라 제외 */
    if(!away&&ov&&dm){   /* 자기 창 위: 창 맨 아래 버튼줄(예: 「새 고객으로 등록」) 위로 올린다 */
      var bs=[];try{bs=document.elementsFromPoint(W/2,H-3)||[];}catch(e){}
      for(var bi=0;bi<bs.length;bi++){var bn=bs[bi];if(el.contains(bn))continue;var bf=bn;while(bf.parentElement&&bf.parentElement!==ov){var pr=bf.parentElement.getBoundingClientRect();if(pr.bottom<H-2||pr.height>H*0.3)break;bf=bf.parentElement;}
        var br=bf.getBoundingClientRect();if(br.height<=H*0.3)lift=Math.round(H-br.top);break;}
      el.style.setProperty('--mjn-lift',lift+'px');el.style.bottom=lift?'calc('+(lift+8)+'px + env(safe-area-inset-bottom))':'';el.classList.remove('away');return;
    }
    try{st=away?[]:(document.elementsFromPoint(W/2,H-3)||[]);}catch(e){}
    for(var i=0;i<st.length;i++){
      var n=st[i];if(el.contains(n))continue;
      var f=n,fx=null;while(f&&f!==document.body&&f!==document.documentElement){var ps=getComputedStyle(f).position;if(ps==='fixed'){fx=f;break;}if(ps==='sticky'||ps==='absolute'){var ra=f.getBoundingClientRect();if(ra.bottom>=H-2&&ra.height>=8&&ra.height<=H*0.45&&ra.top>=H*0.15)break;}f=f.parentElement;}   /* 고정 막대뿐 아니라 창 안에 붙은 하단 버튼줄(sticky·absolute)도 피한다 */
      if(!f||f===document.body||f===document.documentElement||seen.indexOf(f)>=0)continue;seen.push(f);
      var r=f.getBoundingClientRect();
      if(r.bottom<H-2||r.height<8||r.top<H*0.15)continue;   /* 화면 대부분을 차지하는 고정 영역(본문 틀·전체 창)은 건너뜀 */
      if(r.height>H*0.45){if(fx){away=true;break;}continue;}
      lift=Math.max(lift,Math.round(H-r.top));
    }
    if(!away&&!el.classList.contains('open'))lift=corner(W,H,lift);   /* ★ [2026-12-16] MJ 버튼 자리(오른쪽 아래)에 다른 고정 버튼이 있으면 그 위로 */
    el.style.setProperty('--mjn-lift',lift+'px');
    el.style.bottom=lift?'calc('+(lift+8)+'px + env(safe-area-inset-bottom))':'';
    el.classList.toggle('away',away);
  }
  function hide(){clearTimeout(showT);clearTimeout(tipT);if(el)el.classList.remove('on','open','tip');data=null;curKey='';pageOn=-1;}
  var sig=function(x){return x.key+'|'+x.tabs.map(function(y){return y.label+'/'+(y.title||'')+'/'+(y.d||'');}).join('|');};
  var skipKey='',tipT=null;
  function reveal(){[].forEach.call(document.querySelectorAll('[data-mjn-open]'),function(n){if(n.style.display==='none')n.style.display='';});}   /* ★ [2026-12-16] 이용 가이드 안의 「MyJai에게 물어보기」는 회원 화면에서만 보인다 */
  function refresh(){
    var d=null;try{d=ad();}catch(e){d=null;}
    if(!d||!d.tabs||!d.tabs.length){skipKey='';if(data)hide();return;}   /* 그 창·화면을 벗어나면 「지금만 닫기」를 풀어 다음에 열 때 다시 보이게 */
    if(d.noAuto||d.info){if(data)hide();return;}   /* ★ [2026-12-12] 얇은 줄만 뜨던 화면(메인 첫 화면·고객 상세·계산기 목록 안내)은 띄우지 않는다 */
    reveal();
    if(skipKey&&d.key!==skipKey)skipKey='';   /* 다른 화면·창으로 바뀌면 「지금만 닫기」를 푼다 */
    if(d.key===skipKey||LS.get('jv_mjn_t_'+d.key)===today()){if(data)hide();return;}
    var on=-1;d.tabs.forEach(function(x,i){if(x.on)on=i;});
    var same=!!data&&sig(data)===sig(d);
    if(same&&on===pageOn){place();return;}             /* 바뀐 것 없음(창 안에서 고른 탭은 그대로 둔다) */
    build();
    var fresh=d.key!==curKey,wasOpen=el.classList.contains('open');if(fresh)curName='';   /* 화면·창이 바뀌면 이름 칸을 비운다 */
    data=d;curKey=d.key;el.classList.toggle('top',d.pos==='top');
    qi=0;tab=on<0?0:on;pageOn=on;                      /* 화면에서 카드를 바꾸면 질문도 그 카드로 */
    if(!d.info)d.detail=true;   /* 모든 화면: 바를 누르면 질문 창부터(고른 질문만 펼쳐 설명) */
    render();if(wasOpen&&!fresh)el.classList.add('open');if(fresh)el.classList.remove('open');place();   /* 다른 화면·창으로 바뀌면 일단 접는다(자동 펼침은 아래에서) */
    if(fresh&&!el.classList.contains('on')){clearTimeout(showT);showT=setTimeout(function(){if(data&&data.key===d.key)el.classList.add('on');},d.delay||1000);}   /* 처음 나타날 때만 잠깐 기다린다 — 이미 떠 있으면(메인 바 → 창 질문) 내렸다 올리지 않고 그 자리에서 바로 바꾼다 */
    if(fresh){clearTimeout(tipT);el.classList.remove('tip');if(LS.get('jv_mjn_s_'+d.key)!=='1')tipT=setTimeout(function(){if(!data||data.key!==d.key||el.classList.contains('open'))return;LS.set('jv_mjn_s_'+d.key,'1');el.classList.add('tip');tipT=setTimeout(function(){el.classList.remove('tip');},4000);},(d.delay||1000)+600);}   /* ★ [2026-12-16] 화면마다 처음 한 번만 말풍선 */
  }
  function open(){   /* ★ [2026-12-16] 바깥(이용 가이드 링크 등)에서 질문 창 열기 — 「오늘 안 보기」로 숨긴 화면도 연다 */
    var d=null;try{d=ad();}catch(e){d=null;}
    if(!d||!d.tabs||!d.tabs.length||d.noAuto||d.info)return false;
    skipKey='';try{localStorage.removeItem('jv_mjn_t_'+d.key);}catch(e){}
    refresh();if(!el||!data)return false;
    clearTimeout(showT);clearTimeout(tipT);el.classList.remove('tip');el.classList.add('on','open');place();return true;
  }
  var tm=null;function soon(){if(tm)return;tm=setTimeout(function(){tm=null;refresh();},200);}   /* 계속 바뀌는 화면에서도 0.2초마다 한 번은 확인 */
  function start(){
    if(page==='index')document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-pkey="morningread"],[onclick*="goMorningRead"]');if(t){try{sessionStorage.setItem('jv_mjn_mr',String(Date.now()));}catch(_e){}soon();}},true);
    document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-mjn-open]');if(!t)return;e.preventDefault();var c=t.getAttribute('data-mjn-open');if(c&&typeof window[c]==='function'){try{window[c]();}catch(_e){}}setTimeout(open,60);});   /* 가이드 창을 닫고 질문 창을 연다 */
    document.addEventListener('visibilitychange',soon);
    if(window.MutationObserver)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){if(el&&el.contains(ms[i].target))continue;soon();return;}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','style']});
    window.addEventListener('resize',soon);
    document.addEventListener('transitionend',function(e){if(!el||!el.contains(e.target))soon();},true);document.addEventListener('animationend',soon,true);   /* 서서히 나타나는 팝업은 다 나타난 뒤 한 번 더 확인 */
    refresh();
  }
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
  window.MJN={refresh:refresh,open:open};
})();
