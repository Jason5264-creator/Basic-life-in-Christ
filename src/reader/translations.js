/* ───────── 번역본 ───────── */
/* 방글라어: 폰에 벵골 글꼴이 없어도 바르게 보이도록 웹 글꼴을 불러와요 */
function bnFont(){ const on=isBn(TRID); document.documentElement.classList.toggle('tr-bn',on);
  if(on && !document.getElementById('gf-bn')){ const l=document.createElement('link'); l.id='gf-bn'; l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;700&display=swap'; document.head.appendChild(l); } }
let HOME_EN=null, homeEnLoading=false;
/* 📖 개역개정은 앱에 넣지 않아요(저작권) — 내가 가져온(설치한) 성경 가운데 이름이 개역개정인 것을 찾아
   첫 화면 말씀 · 암송 본문(한국어)에 써요. 없으면 앱에 들어 있는 개역한글 */
const nkId=()=>{ const t=TRS.find(t=>/개역\s*개정|NKRV|New\s*Korean\s*Revised/i.test(t.name||'')); return t?t.id:null; };
let HOME_KO=null, HOME_KO_ID=null, homeKoLoading=false;
async function loadHomeKo(){ const id=nkId(); if(!id){ HOME_KO=null; HOME_KO_ID=null; return; } if(homeKoLoading||(HOME_KO&&HOME_KO_ID===id)) return; homeKoLoading=true;
  try{ const B=await idbGet('tr:'+id); if(B){ fixTags(B); HOME_KO=B; HOME_KO_ID=id; if(HUB.note) HUB.note.refresh(); if(HUB.memoRefresh) HUB.memoRefresh(); } }catch(e){} homeKoLoading=false; }
async function loadHomeEn(){
  if(HOME_EN||homeEnLoading) return; homeEnLoading=true;
  try{ HOME_EN=await idbGet('tr:web') || await fetchBuiltin('web'); if(HUB.note) HUB.note.refresh(); }catch(e){} homeEnLoading=false;
}
function fixTags(books){          // 예전에 가져온 성경에 남은 <br> · "br" 소제목 걷어내기
  const bad=/^\/?\s*(br|p|div|font|span|i|b|u|em|strong|sup|sub|small|big|[a-z]{1,2}\d?)\s*\/?$/i; let n=0;
  const fx=t=>String(t).replace(/\u2029\u0001([^\u0002]*)\u0002/g,(m,x)=>{ const k=x.split(' · ').filter(y=>!bad.test(y.trim())); return k.length?'\u2029\u0001'+k.join(' · ')+'\u0002':' '; }).replace(/&lt;\s*\/?\s*br\s*\/?\s*&gt;/gi,' ').replace(HTML_TAG,' ').replace(/ {2,}/g,' ').replace(/ \u2029/g,'\u2029').trim();
  for(const bk of books||[]) for(const ch of bk||[]) for(const x of ch||[]){ if(!x) continue;
    if(/[<&\u0001]/.test(x[1])){ const t=fx(x[1]); if(t!==x[1]){ x[1]=t; n++; } }
    if(/[가-힣]\d{1,2}\)/.test(x[1])){ x[1]=x[1].replace(/([가-힣])\d{1,2}\)/g,'$1'); n++; }   // 각주 번호 3) 걷어내기
    if(x[2]){ const k=String(x[2]).split(' · ').filter(y=>!bad.test(y.trim())).join(' · '); if(k!==x[2]){ if(k) x[2]=k; else x.length=2; n++; } } }
  return n; }
async function useTranslation(id){
  try{
    BIBLE = id==='krv' ? BASE : await idbGet('tr:'+id);
    if(BIBLE && TRS.some(t=>t.id===id) && fixTags(BIBLE)) idbSet('tr:'+id,BIBLE).catch(()=>{});
    if(!BIBLE && BUILTIN_TR[id]){ toast(HUB.en?'Downloading '+trName(id)+'…':trName(id)+' 받는 중…',8000); BIBLE=await fetchBuiltin(id); toast(HUB.en?'Ready ✓':'다 받았어요 ✓'); }
    if(!BIBLE) throw new Error('저장된 번역본을 찾지 못했어요');
    TRID=id; LS.set('mv-tr',id);
    await loadPar();
  }catch(e){ toast(e.message); BIBLE=BASE; TRID='krv'; LS.set('mv-tr','krv'); }
  bnFont();
}
function rerender(){ if(st.mode==='plan') openPlanDay(st.date); else openChapter(st.b,st.c); }
/* 대조를 켜고 끄거나 역본을 바꿔 다시 그릴 때: 화면 맨 위에서 읽던 절을 기억했다가 그 절로 돌아가요
   (대조 줄이 붙고 빠지면 높이가 달라져서, 스크롤 위치만으로는 다른 곳이 나와요) */
function vAnchor(){ if(st.tab!=='vReader') return null; const hb=document.querySelector('#appBible header'), top=(hb?hb.getBoundingClientRect().bottom:0)+4;
  for(const v of document.querySelectorAll('#vReader .v')){ const r=v.getBoundingClientRect(); if(r.bottom>top+12) return {k:v.dataset.k,off:Math.max(0,r.top-top)}; } return null; }
function vRestore(a){ if(!a) return; const v=document.querySelector(`#vReader .v[data-k="${a.k}"]`); if(!v) return;
  const hb=document.querySelector('#appBible header'), top=(hb?hb.getBoundingClientRect().bottom:0)+4; window.scrollBy(0,v.getBoundingClientRect().top-top-a.off); }
function rerenderKeep(a){ a=a||vAnchor(); rerender(); vRestore(a); if(a){ const y=()=>window.scrollY, y0=y(); requestAnimationFrame(()=>{ if(y()===y0) vRestore(a); }); setTimeout(()=>{ if(Math.abs(y()-y0)<4) vRestore(a); },300); } }   // 글꼴 · 대조 본문이 늦게 자리 잡아도 다시 맞춰요
function renderSettings(){
  fillTrLangs(); hymCard(); inkSetCard(); twMapCard(); twBookCard();
  const rows0=[{id:'krv',name:'개역한글',note:HUB.en?'built in · © Korean Bible Society':'앱에 들어 있음 · © 대한성서공회'},...Object.entries(BUILTIN_TR).map(([id,t])=>({id,name:t.name,note:HUB.en?`${t.en} · downloads once (${t.mb}MB)`:`${t.ko} · 처음 한 번 받아요 (${t.mb}MB)`})),...TRS.map(t=>({id:t.id,name:t.name,note:`${t.count.toLocaleString()}절${t.missing?` · ${t.missing}권 없음`:''}`,del:true}))];
  const rows=sortTr(rows0);
  $('#trList').innerHTML=rows.map(r=>`<label class="trrow"><input type="radio" name="tr" value="${r.id}" ${TRID===r.id?'checked':''}><span>${esc(r.name)} <small>${esc(r.note)}</small></span><button class="trsv" data-trsave="${r.id}" title="${HUB.en?'Save as a file':'파일로 저장'}">💾</button>${r.del?`<button data-trdel="${r.id}">삭제</button>`:''}</label>`).join('');
  renderTrSave();
  $('#fsRange').value=LS.get('mv-fs',19);
  $('#lhRange').value=LS.get('mv-lh',RD_DEF.lh); $('#vgRange').value=LS.get('mv-vg',RD_DEF.vg);
  const fid=LS.get('mv-font',RD_DEF.font);
  chNavChips(); immChips(); bmdCard();
  $('#fontChips').innerHTML=BFONTS.map(f=>`<button data-font="${f.id}" class="${f.id===fid?'on':''}" style='font-family:${f.css}'>${f.name}</button>`).join('');
  BFONTS.forEach(loadBFont); rdLabels();
  $('#storeStat').textContent=`${esc(trName(TRID))} 녹음 ${Object.keys((RECS_ALL&&RECS_ALL[TRID])||{}).length}절 · 묵상 메모 ${Object.keys(MEMOS).length}개 (이 폰에 저장)`;
}
