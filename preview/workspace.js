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
  d.setAttribute('aria-label','Basic Life 검토 화면');
  d.classList.toggle('dark',matchMedia('(prefers-color-scheme: dark)').matches);
  const header=add(d,'header');
  add(header,'b','Basic Life · 검토본');
  const tools=add(header,'div');tools.className='row';
  btn(tools,'명암',()=>d.classList.toggle('dark'));
  const back=btn(host,'새 화면',()=>{if(!d.open)d.showModal()});
  back.style.cssText='position:fixed;right:8px;bottom:76px;z-index:99999;background:#205e50;color:white;padding:12px;border-radius:16px';
  const slot=add(root,'slot');
  btn(tools,'기존 앱',()=>d.close());
  const main=add(d,'main'),nav=add(main,'nav'),article=add(main,'article'),aside=add(main,'aside');
  const tabs=['말씀','묵상','연구','훈련','나의 공간'];
  let tab=0,b,c,v,api,rows;
  const key=()=>[b,c,v].join('.');
  const verse=()=>rows.find(x=>x[0]===v)?.[1]||'';
  const go=action=>{d.close();action()};
  function show(i){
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
    if(i===1) add(aside,'p','말씀·기도 기록 '+HUB.previewNotes().length+'건');
    if(i===2)btn(aside,'본문 보기',()=>go(()=>api.open(key())));
    if(i===3)btn(aside,'암송 복습',()=>go(()=>HUB.showApp('memo')));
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
    d.showModal();
    return true;
  }
  let tries=0;
  const timer=setInterval(()=>{if(start()||++tries>=200)clearInterval(timer)},100);
})();
