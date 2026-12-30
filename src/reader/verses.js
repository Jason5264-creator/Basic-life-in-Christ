/* ───────── 구절 ───────── */
function segVerses(s){
  const out=[]; if(!BIBLE) return out;
  for(let c=s.c1;c<=s.c2;c++){
    for(const [v,t,h,ve] of (BIBLE[s.b][c-1]||[])){
      if(s.v1 && ((ve||v)<s.v1||v>s.v2)) continue;
      out.push({c,v,ve,t,h,k:`${s.b}.${c}.${v}`});
    }
  }
  return out;
}
function segProgress(s,ctx){const vs=segVerses(s);let r=0;for(const x of vs) if(isRead(ctx,x.k)) r++;return {r,n:vs.length};}
function dayProgress(date){let r=0,n=0;for(const s of planFor(date)){const p=segProgress(s,date);r+=p.r;n+=p.n;}return {r,n};}
function refLabel(k){const [b,c,v]=k.split('.').map(Number);return `${BOOKS[b].ko} ${c}:${v}`;}
/* 앱과 함께 올려 둔 영어 성경 (처음 고를 때 한 번 받아 이 폰에 저장) */
const BUILTIN_TR={web:{name:'World English Bible (WEB)',file:'bible/web.json.gz',ko:'영어',en:'English',mb:'1.3'},
  kjv:{name:'King James Version (KJV)',file:'bible/kjv.json.gz',ko:'영어',en:'English',mb:'1.3'}};
/* 번역본 순서: 한글 성경(가나다) → 영어 성경(ABC) → 그 밖의 언어 */
const BUILTIN_LANG={krv:'ko',web:'en',kjv:'en'};
function textLang(books){            // 본문으로 언어 알아내기
  let t=''; for(const b of [0,42,18,39]){ const ch=books&&books[b]&&books[b][0]; if(ch&&ch.length){ t=ch.slice(0,5).map(x=>x[1]).join(' '); break; } }
  if(/[가-힣]/.test(t)) return 'ko';
  if(/[\u0980-\u09FF]/.test(t)) return 'bn';
  if(/\b(the|and|of|God|LORD)\b/.test(t)) return 'en';
  return t?'xx':'';
}
const nameLang=n=>/[\u0980-\u09FF]|bengali|bangla|방글라|벵골/i.test(n)?'bn':/[가-힣]/.test(n)?'ko':/^[\x00-\x7f]+$/.test(n)?'en':'xx';
const trLang=id=>BUILTIN_LANG[id]||(t=>t&&t.lang&&t.lang!=='xx'?t.lang:'')(TRS.find(t=>t.id===id))||nameLang(trName(id));
const isBn=id=>trLang(id)==='bn';   // 방글라어 성경 (내가 가져온 것): 벵골 글꼴로 보여요
/* 꾹 눌러 끌어서 순서 바꾸기 (손가락 · 마우스): box 안의 sel 줄을 옮기고, 놓으면 done(새 순서 id 목록) */
function dragSort(box,sel,idOf,done){
  let it=null, tm=null, x0=0, y0=0, on=false, sc=null, ly=0, raf=0;
  const scroller=()=>{ let n=box; while(n&&n!==document.body){ if(n.scrollHeight>n.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n; n=n.parentElement; } return null; };
  const stop=()=>{ clearTimeout(tm); cancelAnimationFrame(raf); if(!on){ it=null; return; } on=false; box.classList.remove('dsort'); if(it){ it.classList.remove('dragging'); }
    const eat=ev=>{ ev.stopPropagation(); ev.preventDefault(); }; box.addEventListener('click',eat,{capture:true,once:true}); setTimeout(()=>box.removeEventListener('click',eat,{capture:true}),350);
    const ids=[...box.querySelectorAll(sel)].map(idOf); it=null; done(ids); };
  const tick=()=>{ if(!on||!sc) return; const r=sc.getBoundingClientRect(), z=48; if(ly<r.top+z) sc.scrollTop-=10; else if(ly>r.bottom-z) sc.scrollTop+=10; raf=requestAnimationFrame(tick); };
  box.addEventListener('contextmenu',e=>{ if(e.target.closest(sel)) e.preventDefault(); });
  box.addEventListener('pointerdown',e=>{ const t=e.target.closest(sel); if(!t||e.button>0||e.target.closest('input,textarea')) return; it=t; x0=e.clientX; y0=e.clientY; ly=y0; clearTimeout(tm);
    tm=setTimeout(()=>{ if(!it) return; on=true; sc=scroller(); box.classList.add('dsort'); it.classList.add('dragging'); try{ box.setPointerCapture(e.pointerId); }catch(_){} if(navigator.vibrate) navigator.vibrate(15); raf=requestAnimationFrame(tick); },380); });
  box.addEventListener('pointermove',e=>{ if(!it) return; ly=e.clientY;
    if(!on){ if(Math.abs(e.clientX-x0)>8||Math.abs(e.clientY-y0)>8){ clearTimeout(tm); it=null; } return; }
    e.preventDefault();
    for(const o of box.querySelectorAll(sel)){ if(o===it) continue; const r=o.getBoundingClientRect(); if(e.clientY>r.top&&e.clientY<r.bottom){ const before=e.clientY<r.top+r.height/2; if(before&&o.previousElementSibling!==it) o.before(it); else if(!before&&o.nextElementSibling!==it) o.after(it); break; } } });
  box.addEventListener('touchmove',e=>{ if(on) e.preventDefault(); },{passive:false});
  box.addEventListener('pointerup',stop); box.addEventListener('pointercancel',stop);
}
function sortTr(rows){
  const R={ko:0,en:1}, O=LS.get('mv-trord',null);
  if(Array.isArray(O)&&O.length){ const ix=id=>{ const i=O.indexOf(id); return i<0?1e6:i; }; const base=sortTr0(rows); return base.slice().sort((a,b)=>ix(a.id)-ix(b.id)||base.indexOf(a)-base.indexOf(b)); }
  return sortTr0(rows); }
function sortTr0(rows){
  const R={ko:0,en:1};
  return rows.slice().sort((a,b)=>{ const la=trLang(a.id), lb=trLang(b.id), ra=R[la]??2, rb=R[lb]??2;
    return ra-rb || (ra===2&&la!==lb ? la.localeCompare(lb) : 0) || a.name.localeCompare(b.name, ra===0?'ko':'en', {numeric:true, sensitivity:'base'}); });
}
let TRLANG_BUSY=false;
async function fillTrLangs(){        // 예전에 가져온 성경: 본문을 한 번 보고 언어를 적어 둬요
  if(TRLANG_BUSY) return; const todo=TRS.filter(t=>!t.lang); if(!todo.length) return; TRLANG_BUSY=true;
  try{ for(const t of todo){ try{ t.lang=textLang(await idbGet('tr:'+t.id))||nameLang(t.name); }catch(e){ t.lang=nameLang(t.name); } }
    LS.set('mv-trs',TRS); if(!$('#trPick').classList.contains('hidden')) openTrPickBody(); if(st.tab==='vSet') renderSettings(); }
  finally{ TRLANG_BUSY=false; }
}
const trName=id=>id==='krv'?'개역한글':BUILTIN_TR[id]?BUILTIN_TR[id].name:((TRS.find(t=>t.id===id)||{}).name||'번역본');
async function fetchBuiltin(id){
  const r=await fetch(BUILTIN_TR[id].file); if(!r.ok) throw new Error('HTTP '+r.status);
  const books=JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
  await idbSet('tr:'+id,books); return books;
}
