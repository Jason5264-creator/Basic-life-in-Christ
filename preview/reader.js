const reviewBooks=null;
HUB.previewReader={
  standalone:!!reviewBooks,
  ready:()=>!!BIBLE,
  initial:()=>[st.b,st.c],
  title:(b,c)=>BOOKS[b].ko+' '+c+'장',
  chapters:b=>BIBLE[b]?.length||0,
  chapter:(b,c)=>(BIBLE[b]?.[c-1]||[]).map(([v,t])=>[v,plainText(t)]),
  open(k){HUB.showApp('bible');openChapter(...k.split('.').map(Number))},
  translations:()=>[...new Set(['krv',...Object.keys(BUILTIN_TR),...TRS.map(t=>t.id)])].map(id=>[id,trName(id)]),
  version:()=>TRID,
  async compare(id,k){
    const [b,c,v]=k.split('.').map(Number);
    let books=id==='krv'?BASE:await idbGet('tr:'+id);
    if(!books&&BUILTIN_TR[id]){
      const r=!reviewBooks?await fetch(BUILTIN_TR[id].file):new Response(Uint8Array.from(atob(reviewBooks[id]),c=>c.charCodeAt(0)));
      if(!r.ok)throw Error();
      books=JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
    }
    return versesIn(b,c,v,v,books).map(x=>plainText(x[1])).join(' ');
  },
  search(q){
    const text=cleanQ(q),r=refLike(text)&&parseRef(text);
    if(r)return {ref:r};
    return engine.find({q:text,scope:'all',book:0});
  },
  async memos(active){
    const result=[];
    const keys=Object.keys(MEMOS);
    for(let i=0;i<keys.length;i+=16){
      if(!active())return [];
      const batch=await Promise.all(keys.slice(i,i+16).map(async k=>{
      if(!/^\d+\.\d+\.\d+$/.test(k)||!BOOKS[+k.split('.')[0]])return;
      const m=await loadMemo(k);
      return {label:refLabel(k),text:m.text||'',audio:m.clips?.length||0,key:k};
      }));
      result.push(...batch.filter(Boolean));
    }
    return result;
  },
  stats(){
    return Array.from({length:7},(_,i)=>{
      const date=new Date();date.setDate(date.getDate()-i);
      const day=ymd(date);
      return [day,Object.keys(READ[day]||{}).length];
    });
  },
  lookup:async q=>dicFind(await dicIndex(),q)?.a||[],
  prompt:k=>refLabel(k)+' ('+trName(TRID)+')\n'+plainText(verseEntry(k)?.[1])+'\n\n'+aiAsk([k])+'\n역사적 배경은 근거와 함께 제시하고, 해석이 갈리는 부분과 불확실한 내용은 구분해 주세요.',
  launch(k,action){
    this.open(k);
    return {original:openOrPick,comment:openMhPick,card:openCard,memo:()=>openMemo(k)}[action]([k]);
  },
  fullSearch(q){HUB.showApp('bible');openPicker();findGo(q)},
  ref:refLabel
};
