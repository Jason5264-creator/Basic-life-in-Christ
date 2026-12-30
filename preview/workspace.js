(()=>{
  const host=document.createElement('div');
  document.body.append(host);
  const root=host.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=/* THEME */;
  root.append(style);
  function add(parent,tag,text=''){
    const el=document.createElement(tag);
    el.textContent=text;
    parent.append(el);
    return el;
  }
  function btn(parent,label,click){
    const el=add(parent,'button',label);
    el.onclick=click;
    return el;
  }
  const d=add(root,'dialog');
  d.setAttribute('aria-label','Basic Life');
  d.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches);
  const header=add(d,'header');
  add(header,'b','Basic Life');
  const tools=add(header,'div');tools.className='row';
  btn(tools,'명암',()=>d.classList.toggle('dark'));
  const standalone=!!window.HUB?.previewReader?.standalone;
  const back=btn(host,'새 화면',()=>{if(!d.open&&rows){show(tab);d.showModal()}});
  back.hidden=true;
  back.style.cssText='position:fixed;right:8px;bottom:76px;z-index:99999;background:#205e50;color:white;padding:12px;border-radius:16px';
  add(root,'slot');
  btn(tools,'기존 앱',()=>d.close());
  const main=add(d,'main'),nav=add(main,'nav'),article=add(main,'article'),aside=add(main,'aside');
  const tabs=['말씀','묵상','연구','훈련','나의 공간'];
  let tab=0,b,c,v,api,rows;
  const key=()=>[b,c,v].join('.');
  const verse=()=>rows.find(x=>x[0]===v)?.[1]||'';
  const go=action=>{d.close();action()};
  function searchBox(parent,hint,submit){
    const form=add(parent,'form'),input=add(form,'input');
    input.placeholder=hint;input.setAttribute('aria-label',hint);
    add(form,'button','검색');
    const result=add(parent,'div');
    let token=0;
    form.onsubmit=async e=>{
      e.preventDefault();
      const box=document.createElement('section'),id=++token;
      if(parent===aside)release();
      result.textContent='찾는 중…';
      try{await submit(input.value.trim(),box,()=>token===id&&form.isConnected&&d.open)}
      catch{box.textContent='자료를 열 수 없습니다. 저장 상태를 확인해 주세요.'}
      if(token===id&&form.isConnected&&d.open)result.replaceChildren(box);
    };
  }
  function searchBible(q,box){
    if(!q){box.textContent='장절이나 낱말을 입력하세요.';return}
    const {ref,out,total,replaced}=api.search(q);
    if(ref){
      if(ref.ok)btn(box,api.title(ref.b,ref.c)+(ref.v?' '+ref.v+'절':''),()=>read(ref.b,ref.c,ref.v));
      else box.textContent='장절을 확인해 주세요.';
      return;
    }
    add(box,'b',(replaced?'어미 조정 · ':'')+total+'절 중 '+out.length+'절');
    for(const [i,j,n,t] of out)btn(box,api.ref([i,j,n].join('.'))+' · '+t,()=>read(i,j,n));
    btn(box,'기존 검색 열기',()=>go(()=>api.fullSearch(q)));
  }
  function notes(){
    for(const [cat,label] of [['word','새 묵상'],['prayer','새 기도']]){
      btn(aside,label,()=>go(()=>HUB.note.newFrom({cat,sub:cat==='word'?'med':'',ref:api.ref(key()),verse:verse()})));
    }
    btn(aside,'구절 메모와 녹음',()=>go(()=>api.launch(key(),'memo')));
    add(aside,'p','빈칸으로 검색하면 모든 말씀·기도 기록과 구절 메모가 보입니다.');
    searchBox(aside,'날짜·내용·구절',async(q,box,active)=>{
      const words=q.toLowerCase().split(/\s+/);
      const found=[...HUB.previewNotes(),...await api.memos(active)].filter(r=>words.every(w=>(r.label+' '+r.text).toLowerCase().includes(w)));
      add(box,'b',found.length+'건');
      let offset=0;
      function nextPage(){
        for(const r of found.slice(offset,offset+40))renderRecord(r);
        offset+=40;
        if(offset<found.length)btn(box,'더 보기',e=>{
          e.currentTarget.remove();
          nextPage();
        });
      }
      nextPage();
      function renderRecord(r){
        const card=add(box,'section');
        add(card,'small',r.label+(r.audio?' · 녹음 '+r.audio+'개':''));
        add(card,'p',r.text);
        if(r.key)btn(card,'메모 열기',()=>go(()=>api.launch(r.key,'memo')));
        for(const [i,id] of (r.ids||[]).entries()){
          btn(card,'녹음 '+(i+1)+' 듣기',async e=>{
            const button=e.currentTarget;
            button.disabled=true;
            try{
              const blob=await HUB.previewAudio(id);
              if(!card.isConnected||!d.open)return;
              const audio=add(card,'audio');audio.controls=true;
              audio.src=URL.createObjectURL(blob);
              button.remove();
            }catch{button.textContent='녹음 파일 없음'}
          });
        }
      }
    });
  }
  function study(){
    const sel=add(aside,'select');
    sel.setAttribute('aria-label','대조 번역본');
    for(const [id,name] of api.translations())if(id!==api.version())add(sel,'option',name).value=id;
    const compare=btn(aside,'번역본 비교',async()=>{
      compare.disabled=sel.disabled=true;
      try{target.textContent=await api.compare(sel.value,key())||'이 절이 없습니다.'}
      catch{target.textContent='번역본을 열지 못했습니다.'}
      compare.disabled=sel.disabled=false;
    });
    const target=add(aside,'p');
    sel.onchange=()=>{target.textContent=''};
    add(aside,'small','원어·주석은 처음 열 때 인터넷이 필요할 수 있습니다.');
    const row=add(aside,'div');row.className='row';
    for(const [id,label] of [['original','원어'],['comment','주석'],['card','말씀 카드']])
      btn(row,label,()=>go(()=>api.launch(key(),id)));
    searchBox(aside,'설치한 사전에서 찾기',async(q,box)=>{
      const items=q?await api.lookup(q):[];
      if(!items.length)box.textContent='설치한 사전에서 찾지 못했습니다.';
      for(const item of items)add(box,'p',item.d+' · '+item.h+' '+item.t);
    });
    const details=add(aside,'details');
    add(details,'summary','AI 해설 질문 미리보기');
    const text=add(details,'pre',api.prompt(key()));
    btn(details,'질문 복사',async e=>{
      const el=e.currentTarget;
      try{await navigator.clipboard.writeText(text.textContent);el.textContent='복사 완료'}
      catch{el.textContent='위 내용을 직접 선택해 복사하세요'}
    });
  }
  function train(){
    const quote=aside.querySelector('blockquote');
    quote.textContent='본문을 떠올려 보세요.';
    btn(aside,'첫 글자 힌트',()=>quote.textContent=verse().split(/\s+/).map(w=>w[0]+'·'.repeat(w.length-1)).join(' '));
    btn(aside,'정답 보기',()=>quote.textContent=verse());
    btn(aside,'암송 복습',()=>go(()=>HUB.showApp('memo')));
    add(aside,'h3','최근 7일 · 읽음 표시');
    for(const [day,count] of api.stats())add(aside,'div',day+'　'+count+'절');
  }
  function prefs(){
    for(const [label,prop,values] of [['글자 크기','--size',['20px','18px','24px','28px']],['줄 간격','--leading',['1.9','1.5','2.2']],['글꼴','--face',['serif','sans-serif']]]){
      const line=add(aside,'p',label+'　'),sel=add(line,'select');
      sel.setAttribute('aria-label',label);
      for(const value of values)add(sel,'option',({'serif':'명조','sans-serif':'고딕'})[value]||value).value=value;
      sel.value=article.style.getPropertyValue(prop)||values[0];
      sel.onchange=()=>article.style.setProperty(prop,sel.value);
    }
    add(aside,'p','보기 설정은 화면을 새로고침하면 초기화됩니다.');
  }
  function release(){for(const a of aside.querySelectorAll('audio')){a.pause();URL.revokeObjectURL(a.src)}}
  d.addEventListener('close',()=>{if(!d.open){release();aside.replaceChildren()}});
  function show(i){
    release();
    tab=i;
    main.classList.toggle('reading',i===0);
    [...nav.children].forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
    aside.replaceChildren();
    add(aside,'small',api.ref(key()));
    add(aside,'blockquote',verse());
    add(aside,'h2',tabs[i]);
    if(!i){
      btn(aside,'본문에서 열기',()=>go(()=>api.open(key())));
      for(let j=1;j<tabs.length;j++)btn(aside,tabs[j],()=>show(j));
    }
    if(i===1)notes();
    if(i===2)study();
    if(i===3)train();
    if(i===4)prefs();
    if(i===4)btn(aside,'설정과 백업',()=>go(()=>{HUB.showApp('note');HUB.note.openSettings()}));
    aside.scrollTop=0;
  }
  function read(book,chapter,verseNo){
    const next=api.chapter(book,chapter);
    if(!next.length)return;
    b=book;c=chapter;rows=next;
    v=rows.some(x=>x[0]===verseNo)?verseNo:rows[0][0];
    article.replaceChildren();
    const bar=add(article,'div');bar.className='row';
    btn(bar,'이전',()=>c>1?read(b,c-1):read(b-1,api.chapters(b-1))).disabled=!b&&c===1;
    add(bar,'h2',api.title(b,c));
    btn(bar,'다음',()=>c<api.chapters(b)?read(b,c+1):read(b+1,1)).disabled=b===65&&c===api.chapters(b);
    btn(bar,'기존 본문',()=>go(()=>api.open(key())));
    searchBox(article,'요 3:16 또는 낱말',searchBible);
    const list=add(article,'div');
    for(const [n,t] of rows){
      const line=btn(list,n+'  '+t,()=>{
        v=n;
        for(const child of list.children)child.setAttribute('aria-pressed',child===line);
        show(tab||2);
      });
      line.setAttribute('aria-pressed',n===v);
    }
    article.scrollTop=0;
    show(tab);
    if(verseNo)list.querySelector('[aria-pressed=true]').scrollIntoView({block:'center'});
  }
  tabs.forEach((name,i)=>btn(nav,name,()=>show(i)));
  function start(){
    api=window.HUB?.previewReader;
    if(!api?.ready()||!HUB.bible||!HUB.memo||document.body.inert)return false;
    read(...api.initial());
    if(!rows)read(0,1);
    back.hidden=!standalone;
    if(!d.open)d.showModal();
    return true;
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-workspace]')||d.open)return;
    tab=0;
    if(!start())alert('성경을 준비하고 있습니다. 잠시 후 다시 열어 주세요.');
  });
  if(!standalone)return;
  let tries=0;
  const timer=setInterval(()=>{if(start()||++tries>=200)clearInterval(timer)},100);
})();
