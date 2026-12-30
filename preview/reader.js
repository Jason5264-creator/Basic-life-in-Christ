HUB.previewReader={
  ready:()=>!!BIBLE,
  initial:()=>[st.b,st.c],
  title:(b,c)=>BOOKS[b].ko+' '+c+'장',
  chapters:b=>BIBLE[b]?.length||0,
  chapter:(b,c)=>(BIBLE[b]?.[c-1]||[]).map(([v,t])=>[v,plainText(t)]),
  open(k){HUB.showApp('bible');openChapter(...k.split('.').map(Number))},
  ref:refLabel
};
