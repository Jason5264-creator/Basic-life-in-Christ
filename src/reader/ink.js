/* ✏️ 펜 · 형광펜: 성경 위에 줄 긋고 칠하기.
   📌 남기기를 끄면 연습장(다음 화면으로 넘기면 지워져요), 켜면 저장해요:
   형광펜은 칠한 '글자'를, 펜은 그린 '절'과 그 안의 위치(글자 크기 단위)를 기억해서 글자 크기 · 화면이 바뀌어도 따라가요.
   저장: idb 'ink:번역:책.장' = {t, items:[{i,k,t:'h'|'p',c, s,e (글자) | w,pts (절 기준 em)}]} */
/* 펜 종류: 볼펜(가늘고 진하게) · 싸인펜(둥글고 살짝 번짐) · 색연필(종이결 거친 질감) · 형광펜(넓고 비침, 글자에 붙음).
   펜마다 색 · 굵기(배율 m) · 진하기(o)를 따로 기억해요: LS 'mv-inkb' = {bp:{c,m,o},…} */
const INK_B={
  bp:{ko:'볼펜',   en:'Ballpoint',     sk:'볼펜',  se:'Ball',   c:'#1e3a8a', w:.11, o:1},
  sg:{ko:'싸인펜', en:'Felt-tip pen',  sk:'싸인펜',se:'Felt',   c:'#d32f2f', w:.2,  o:.92},
  cp:{ko:'색연필', en:'Colored pencil',sk:'색연필',se:'Pencil', c:'#2e7d32', w:.28, o:.85},
  hl:{ko:'형광펜', en:'Highlighter',   sk:'형광펜',se:'Hilite', c:'#ffe14d', w:1.15,o:.45}};
const INK_PAL=['#222222','#757575','#795548','#d32f2f','#f57c00','#ffe14d','#c6ff00','#8fe388','#2e7d32','#4fc3f7','#1e56c8','#1e3a8a','#7b1fa2','#ff9fd0','#ffffff'];
const inkOldT=String(LS.get('mv-ink','hl'));
const INK={on:false, strokes:[], cur:null, anchor:0, tool:INK_B[inkOldT]||inkOldT==='e'?inkOldT:(inkOldT.startsWith('h')?'hl':'sg'), cfg:LS.get('mv-inkb',{}), save:LS.get('mv-inksave',false), ptr:new Map(), pan:null, fade:0, undo:[], erasing:false, panel:false};
if(INK.tool==='e') INK.tool='hl';
const INKS=new Map();   // 장 키 → 저장된 항목들
const inkCfg=t=>{ const d=INK_B[t]||INK_B.sg, c=INK.cfg[t]||{}; return {c:c.c||d.c, m:c.m||1, o:c.o!=null?c.o:d.o, ln:c.ln||(t==='hl'?'line':'free')}; };   // ln: 자유선 free · 일직선 line
const inkNorm=it=>{ if(it.t==='h'){ it.t='hl'; if(it.o==null) it.o=.45; } else if(it.t==='p'){ it.t='sg'; if(it.o==null) it.o=1; } return it; };   // 예전 기록(h · p)도 그대로 보여요
const inkLay=$('#inkLay'), inkH=$('#inkH'), inkP=$('#inkP'), inkL=$('#inkL'), inkS=document.createElement('canvas');
let inkLx; try{ inkLx=inkL.getContext('2d',{desynchronized:true}); }catch(e){} if(!inkLx) inkLx=inkL.getContext('2d');   // 긋는 중인 줄만 따로, 바로 화면에 (지연 줄이기)   // inkS: 한 줄씩 그려 합치는 밑그림
const inkGrain=(()=>{ const c=document.createElement('canvas'); c.width=c.height=40; const g=c.getContext('2d'); let z=11; const r=()=>(z=(z*16807)%2147483647)/2147483647;
  for(let i=0;i<520;i++){ g.fillStyle=`rgba(0,0,0,${(.3+r()*.7).toFixed(2)})`; g.fillRect(Math.floor(r()*40),Math.floor(r()*40),r()<.35?2:1,1); } return c; })();
const inkCk=k=>{ const [b,c]=k.split('.'); return `${TRID}:${b}.${c}`; };
function inkSize(){ const d=devicePixelRatio||1, W=innerWidth, H=innerHeight;
  for(const c of [inkH,inkP,inkS,inkL]){ c.width=Math.round(W*d); c.height=Math.round(H*d); c.style.width=W+'px'; c.style.height=H+'px'; c.getContext('2d').setTransform(d,0,0,d,0,0); } }
function inkLineW(t){ const fs=+LS.get('mv-fs',19)||19, b=INK_B[t]||INK_B.sg; return Math.max(1,Math.round(b.w*fs*inkCfg(t).m*10)/10); }
function inkLine(ctx,c,w,t,pts){
  ctx.strokeStyle=ctx.fillStyle=c; ctx.lineWidth=w; ctx.lineCap=t==='hl'?'butt':'round'; ctx.lineJoin='round';
  if(pts.length===1){ ctx.beginPath(); ctx.arc(pts[0][0],pts[0][1],w/2,0,7); ctx.fill(); return; }
  ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length-1;i++){ const mx=(pts[i][0]+pts[i+1][0])/2, my=(pts[i][1]+pts[i+1][1])/2; ctx.quadraticCurveTo(pts[i][0],pts[i][1],mx,my); }   // 부드럽게
  const l=pts[pts.length-1]; ctx.lineTo(l[0],l[1]); ctx.stroke(); }
function inkPath(ctx,c,w,t,pts,o){   // pts: 화면 좌표 · t: 펜 종류 · o: 진하기
  if(!pts||!pts.length) return; if(o==null) o=t==='hl'?.45:1;
  if(t==='bp'&&o>=1){ inkLine(ctx,c,w,t,pts); return; }   // 볼펜: 바로 그려요
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const p of pts){ if(p[0]<x0)x0=p[0]; if(p[0]>x1)x1=p[0]; if(p[1]<y0)y0=p[1]; if(p[1]>y1)y1=p[1]; }
  const pad=w+4, W=innerWidth, H=innerHeight; x0=Math.max(0,Math.floor(x0-pad)); y0=Math.max(0,Math.floor(y0-pad)); x1=Math.min(W,Math.ceil(x1+pad)); y1=Math.min(H,Math.ceil(y1+pad));
  if(x1<=x0||y1<=y0) return;
  const g=inkS.getContext('2d'), d=inkS.width/W; g.save(); g.clearRect(x0,y0,x1-x0,y1-y0);
  if(t==='sg'){ g.shadowColor=c; g.shadowBlur=Math.max(1,w*.35); }   // 싸인펜: 가장자리가 살짝 번져요
  inkLine(g,c,w,t,pts); g.shadowBlur=0;
  if(t==='cp'){   // 색연필: 종이결처럼 군데군데 비게
    const pat=g.createPattern(inkGrain,'repeat'); if(pat.setTransform) pat.setTransform(new DOMMatrix().translate(pts[0][0],pts[0][1]).scale(Math.max(.6,w/7)));
    g.globalCompositeOperation='destination-out'; g.globalAlpha=.75; g.fillStyle=pat; g.fillRect(x0,y0,x1-x0,y1-y0); }
  g.restore();
  ctx.save(); ctx.globalAlpha=o; ctx.drawImage(inkS,x0*d,y0*d,(x1-x0)*d,(y1-y0)*d,x0,y0,x1-x0,y1-y0); ctx.restore(); }
const inkScr=s=>s.pts.map(p=>[p[0],p[1]-scrollY]);
/* 구절 안의 글자 위치 ↔ 화면 */
const inkSkip=el=>el.closest('.n,.ic,.v2,.mprev,button,.vnotes,.hd');
function inkNodes(v){ const out=[], tw=document.createTreeWalker(v,NodeFilter.SHOW_TEXT); let n; while((n=tw.nextNode())) if(n.parentElement&&!inkSkip(n.parentElement)) out.push(n); return out; }
function inkRange(v,s,e){ const ns=inkNodes(v), r=document.createRange(); let pos=0, a=null, b=null;
  for(const n of ns){ const L=n.data.length; if(!a&&s<=pos+L){ a=[n,s-pos]; } if(!b&&e<=pos+L){ b=[n,e-pos]; break; } pos+=L; }
  if(!a) return null; if(!b){ const l=ns[ns.length-1]; b=[l,l.data.length]; }
  r.setStart(a[0],Math.max(0,a[1])); r.setEnd(b[0],Math.max(0,b[1])); return r; }
function inkHit(x,y){   // 그 자리의 구절과 글자 위치
  const pe=inkLay.style.pointerEvents; inkLay.style.pointerEvents='none';
  let node=null, off=0, el=null;
  try{ el=document.elementFromPoint(x,y);
    if(document.caretPositionFromPoint){ const p=document.caretPositionFromPoint(x,y); if(p){ node=p.offsetNode; off=p.offset; } }
    else if(document.caretRangeFromPoint){ const r=document.caretRangeFromPoint(x,y); if(r){ node=r.startContainer; off=r.startOffset; } } }
  finally{ inkLay.style.pointerEvents=pe; }
  const v=el&&el.closest&&el.closest('#vReader .v'); if(!v) return {v:null};
  if(!node||node.nodeType!==3||!v.contains(node)||inkSkip(node.parentElement)) return {v};
  let pos=0; for(const n of inkNodes(v)){ if(n===node) return {v,o:pos+off}; pos+=n.data.length; }
  return {v};
}
function inkVerseNear(y){ let best=null, bd=1e9; for(const v of vr.querySelectorAll('.v[data-k]')){ const r=v.getBoundingClientRect(); const d=y<r.top?r.top-y:y>r.bottom?y-r.bottom:0; if(d<bd){ bd=d; best=v; } if(r.top>y+400) break; } return best; }
const inkFs=v=>parseFloat(getComputedStyle(v).fontSize)||19;
/* 저장된 항목 그리기 */
function inkItemRects(it){ const v=vr.querySelector(`.v[data-k="${it.k}"]`); if(!v) return null;
  if(it.s!=null){ const r=inkRange(v,it.s,it.e); return r?{rects:[...r.getClientRects()].filter(q=>q.width>1)}:null; }
  const R=v.getBoundingClientRect(), fs=inkFs(v); return {pts:it.pts.map(p=>[R.left+p[0]*fs,R.top+p[1]*fs]), w:Math.max(1,it.w*fs), R}; }
function inkRedraw(){ const h=inkH.getContext('2d'), q=inkP.getContext('2d'), W=innerWidth, H=innerHeight; h.clearRect(0,0,W,H); q.clearRect(0,0,W,H);
  if(inkLay.classList.contains('off')) return;
  for(const items of INKS.values()) for(const it of items){ const g=inkItemRects(it); if(!g) continue;
    if(g.rects){ h.save(); h.globalAlpha=it.o!=null?it.o:.45; h.fillStyle=it.c; const f=Math.min(1.1,.84*(it.m||1));   // 굵기: 줄 아래쪽부터 채워요
      for(const r of g.rects){ if(r.bottom<0||r.top>H) continue; const pad=r.height*.08, hh=Math.min(r.height,(r.height)*f); h.fillRect(r.left,Math.max(r.top,r.bottom-pad-hh),r.width,hh); } h.restore(); }
    else if(g.R.bottom>-200&&g.R.top<H+200) inkPath(it.t==='hl'?h:q,it.c,g.w,it.t,g.pts,it.o); }
  for(const s of INK.strokes) inkPath(s.t==='hl'?h:q,s.c,s.w,s.t,inkScr(s),s.o);
  inkLive(); }
function inkLive(pred){   // 긋는 중인 줄: 이것만 다시 그려서 펜을 바로 따라와요 (일직선은 고무줄처럼)
  const W=innerWidth, H=innerHeight; inkLx.clearRect(0,0,W,H); const C=INK.cur; if(!C||C.t==='e') return;
  inkL.classList.toggle('hl',C.t==='hl');
  let pts=inkScr(C.ln==='line'&&C.pts.length>1?{pts:inkSnap(C)}:C); if(pred&&pred.length&&C.ln!=='line') pts=pts.concat(pred);   // 펜이 갈 곳을 조금 앞서 그려요
  inkPath(inkLx,C.c,C.w,C.t,pts,C.o); }
/* 저장 · 불러오기 */
const inkSaveT={};
function inkStore(ck){ clearTimeout(inkSaveT[ck]); inkSaveT[ck]=setTimeout(()=>{ const items=INKS.get(ck)||[]; (items.length?idbSet('ink:'+ck,{t:Date.now(),items}):idbDel('ink:'+ck)).catch(()=>toast(TT('필기를 저장하지 못했어요','Failed to save handwriting'),5000)); },300); }
async function inkLoadView(){
  const cks=new Set([...vr.querySelectorAll('.v[data-k]')].map(v=>inkCk(v.dataset.k)));
  for(const ck of [...INKS.keys()]) if(!cks.has(ck)) INKS.delete(ck);
  for(const ck of cks) if(!INKS.has(ck)){ INKS.set(ck,[]); try{ const d=await idbGet('ink:'+ck); if(d&&d.items) INKS.set(ck,d.items.map(inkNorm)); }catch(e){} }
  inkRedraw(); inkPaint();
}
async function inkKeys(){ const d=await db(); return new Promise(res=>{ const r=d.transaction('kv').objectStore('kv').getAllKeys(); r.onsuccess=()=>res((r.result||[]).map(String).filter(k=>k.startsWith('ink:'))); r.onerror=()=>res([]); }); }
const inkViewCount=()=>{ let n=0; for(const it of INKS.values()) n+=it.length; return n; };
/* 연습장(저장 안 함) 지우기 */
function inkClear(fade){
  if(!INK.strokes.length&&!INK.cur) return;
  const done=()=>{ INK.strokes=[]; INK.cur=null; INK.undo=INK.undo.filter(u=>u.ty!=='s'); inkLay.classList.remove('fading'); inkRedraw(); inkPaint(); };
  if(!fade){ done(); return; }
  inkLay.classList.add('fading'); clearTimeout(INK.fade); INK.fade=setTimeout(done,350);
}
function inkPaint(){ const bar=$('#inkBar'); if(!bar) return; const en=HUB.en, nv=inkViewCount();
  bar.innerHTML=`<button class="ika ikpo${inkPenOnly()?' on':''}" data-inkact="po" aria-pressed="${inkPenOnly()}" title="${en?'Stylus only: only the stylus draws, fingers scroll, palm ignored':'펜만: 펜(스타일러스)으로만 긋고 손가락은 넘기기 · 손바닥 무시'}">✍️<small>${en?'Stylus':'펜만'}</small></button>`+Object.keys(INK_B).map(t=>{ const b=INK_B[t], P=inkCfg(t), on=INK.tool===t; return `<button class="ik ikb ikx-${t}${on?' on':''}${on&&INK.panel?' open':''}" data-ink="${t}" style="${inkSw(t)}" title="${en?b.en:b.ko}${P.ln==='line'?(en?' · straight':' · 일직선'):''}${on?(en?' · tap again for color · size':' · 한 번 더 누르면 색 · 굵기'):''}"><i></i><small>${en?b.se:b.sk}</small>${P.ln==='line'&&t!=='hl'?'<b class="ikln">📏</b>':''}</button>`; }).join('')
   +`<button class="ik ike${INK.tool==='e'?' on':''}" data-ink="e" title="${en?'Eraser':'지우개'}">🧽</button>`
   +`<button class="ik ikmk${INK.tool==='mk'?' on':''}" data-ink="mk" title="${en?'Mark whole verses: color · emoji · underline':'구절 전체 표시: 색 · 이모티콘 · 줄'}">🖍<small>${en?'Verse':'구절'}</small></button>`
   +`<button class="ika ikpin${INK.save?' on':''}" data-inkact="pin" title="${en?'Keep (save) what you draw':'그린 것을 저장해서 남기기'}">📌<span> ${en?'Keep':'남기기'}</span></button>`
   +`<button class="ika" data-inkact="undo" ${INK.undo.length?'':'disabled'} title="${en?'Undo':'되돌리기'}">↶</button><button class="ika" data-inkact="clear" ${INK.strokes.length||nv?'':'disabled'} title="${en?'Erase this chapter':'이 장 지우기'}">🗑</button>`;
  inkLay.classList.toggle('mk',INK.on&&INK.tool==='mk'); if(SEL&&!(INK.on&&INK.tool==='mk')&&SEL.mk) selClose();
  inkPanelPaint(); bar.classList.remove('tight','tight2'); for(const c of ['tight','tight2']){ if(!bar.offsetParent||bar.scrollWidth<=bar.clientWidth+1) break; bar.classList.add(c); }   // 좁으면 📌만 → 단추를 조금씩 좁게
  const b=$('#dockInk'); if(b){ b.classList.toggle('on',INK.on); b.setAttribute('aria-pressed',INK.on); b.innerHTML=`✏️<span class="dl"> ${TT('펜','Pen')}</span>`; b.title=TT('펜 · 형광펜','Pen · highlighter'); inkTight(); }
}
function inkSw(t){ const P=inkCfg(t); return `--c:${P.c};--o:${Math.max(.25,P.o)};--w:${t==='hl'?Math.round(4+6*Math.min(1.3,P.m)):Math.max(1.5,Math.min(9,INK_B[t].w*19*P.m*.75)).toFixed(1)}px`; }
/* 펜 설정 창: 색 · 굵기 · 진하기 */
function inkPanelPaint(){ const el=$('#inkPanel'); if(!el) return; const t=INK.tool; el.classList.toggle('hidden',!(INK.on&&INK.panel&&INK_B[t])); if(!INK.panel||!INK_B[t]) return;
  const en=HUB.en, b=INK_B[t], P=inkCfg(t);
  el.innerHTML=`<div class="ikph"><b>${en?b.en:b.ko}</b><canvas id="inkPrev" width="10" height="10"></canvas><button class="ikpx" data-ikx aria-label="${en?'Close':'닫기'}">✕</button></div>
   <div class="ikpal">${INK_PAL.map(c=>`<button data-ikc="${c}" class="${c.toLowerCase()===P.c.toLowerCase()?'on':''}" style="--c:${c}" aria-label="${c}"></button>`).join('')}<label class="ikcus${INK_PAL.includes(P.c.toLowerCase())?'':' on'}" title="${en?'Any color':'다른 색 고르기'}" style="--c:${P.c}"><input type="color" value="${P.c}" data-ikcus>🎨</label></div>
   <div class="ikrg"><span>${en?'Line':'선 모양'}</span><div class="ikseg"><button data-ikl="free" class="${P.ln==='free'?'on':''}">〰️ ${en?'Freehand':'자유선'}</button><button data-ikl="line" class="${P.ln==='line'?'on':''}">📏 ${en?'Straight':'일직선'}</button></div></div>
   <label class="ikrg"><span>${en?'Size':'굵기'}</span><input type="range" min="0.3" max="${t==='hl'?1.3:3}" step="0.05" value="${P.m}" data-ikm><em id="inkMv"></em></label>
   <label class="ikrg"><span>${en?'Opacity':'진하기'}</span><input type="range" min="0.1" max="1" step="0.05" value="${P.o}" data-iko><em id="inkOv"></em></label>
   <button class="ikrs" data-ikr>↺ ${en?'Reset this pen':'이 펜 처음 설정으로'}</button>`;
  inkPrevPaint(); }
function inkPrevPaint(){ const cv=$('#inkPrev'); if(!cv) return; const t=INK.tool, P=inkCfg(t), d=devicePixelRatio||1, W=cv.clientWidth||150, H=cv.clientHeight||34;
  if(cv.width!==Math.round(W*d)){ cv.width=Math.round(W*d); cv.height=Math.round(H*d); } const g=cv.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H);
  const r=cv.getBoundingClientRect(), w=Math.min(H-4,inkLineW(t)), pts=[]; for(let i=0;i<=24;i++){ const x=8+(W-16)*i/24; pts.push([r.left+x, r.top+H/2+(t==='hl'?0:Math.sin(i/24*Math.PI*2)*(H/2-w/2-3))]); }
  // 밑그림 캔버스는 화면 좌표라서, 화면 위치로 그린 뒤 미리보기로 옮겨요
  const tmp=document.createElement('canvas'); tmp.width=Math.round(innerWidth*d); tmp.height=Math.round(innerHeight*d); const tg=tmp.getContext('2d'); tg.setTransform(d,0,0,d,0,0);
  inkPath(tg,P.c,w,t,pts,P.o); g.drawImage(tmp,r.left*d,r.top*d,W*d,H*d,0,0,W,H);
  const mv=$('#inkMv'), ov=$('#inkOv'); if(mv) mv.textContent=Math.round(P.m*100)+'%'; if(ov) ov.textContent=Math.round(P.o*100)+'%'; }
function inkSetCfg(o){ const t=INK.tool; if(!INK_B[t]) return; INK.cfg[t]={...inkCfg(t),...o}; LS.set('mv-inkb',INK.cfg);
  const btn=$(`#inkBar [data-ink="${t}"]`); if(btn) btn.setAttribute('style',inkSw(t)); inkPrevPaint(); }
$('#inkPanel').addEventListener('click',e=>{
  if(e.target.closest('[data-ikx]')){ INK.panel=false; inkPaint(); return; }
  const c=e.target.closest('[data-ikc]'); if(c){ inkSetCfg({c:c.dataset.ikc}); inkPanelPaint(); return; }
  const im=e.target.closest('[data-ikin]'); if(im){ LS.set('mv-inkin',im.dataset.ikin); inkPaint(); paintHint(); return; }
  const l=e.target.closest('[data-ikl]'); if(l){ inkSetCfg({ln:l.dataset.ikl}); inkPaint(); return; }
  if(e.target.closest('[data-ikr]')){ delete INK.cfg[INK.tool]; LS.set('mv-inkb',INK.cfg); inkPaint(); return; }
});
$('#inkPanel').addEventListener('input',e=>{ const x=e.target;
  if(x.matches('[data-ikm]')) inkSetCfg({m:+x.value}); else if(x.matches('[data-iko]')) inkSetCfg({o:+x.value});
  else if(x.matches('[data-ikcus]')){ inkSetCfg({c:x.value}); const l=x.closest('.ikcus'); l.style.setProperty('--c',x.value); l.classList.add('on'); $('#inkPanel').querySelectorAll('[data-ikc].on').forEach(b=>b.classList.remove('on')); } });
function inkTight(){ const r=$('#dock .drow'); if(!r||!r.offsetParent) return; r.classList.remove('tight','tight2','tight3'); for(const c of ['tight','tight2','tight3']){ if(r.scrollWidth<=r.clientWidth+1) break; r.classList.add(c); } }   // 좁으면 ✏️만 → 📚만 → 글자 작게   // 좁으면 ✏️만
new ResizeObserver(inkTight).observe($('#dock .drow'));
function inkSetOn(on){
  INK.on=on; if(on) $('#appBible').classList.remove('imm'); inkLay.classList.toggle('on',on); $('#inkBar').classList.toggle('hidden',!on); $('#dock').classList.toggle('inking',on);
  if(on){ inkSize(); inkRedraw(); if(DIC.on) dicClose(); } else { INK.cur=null; INK.ptr.clear(); INK.pan=null; INK.panel=false; }
  inkPaint(); paintHint();
}
$('#dockInk').onclick=()=>{ inkSetOn(!INK.on); if(INK.on) toast(INK.save?TT('✏️ 펜 · 📌 남기기: 그린 것이 저장돼요 · 두 손가락으로 넘겨요','✏️ Pen · 📌 Keep: what you draw is saved · scroll with two fingers'):TT('✏️ 펜: 한 손가락으로 긋고 칠해요 · 두 손가락으로 넘겨요 · 다음 화면으로 넘기면 지워져요 (📌 남기기를 켜면 저장)','✏️ Pen: draw with one finger · scroll with two · clears on the next screen (turn on 📌 Keep to save)'),3800); };
