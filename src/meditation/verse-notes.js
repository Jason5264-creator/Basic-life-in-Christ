/* ───────── 묵상 메모 ───────── */
async function loadMemo(k){ return (await idbGet('memo:'+k))||{text:'',clips:[],t:Date.now()}; }
async function saveMemo(k,m){
  m.t=Date.now(); try{await idbSet('memo:'+k,m)}catch(e){toast(TT('묵상을 저장하지 못했어요. 저장 공간을 확인해 주세요.','Memo save failed. Check storage.'),5000);throw e}
  const has=m.text.trim()||m.clips.length;
  if(has) MEMOS[k]={p:m.text.trim().replace(/\s+/g,' ').slice(0,80),n:m.clips.length}; else delete MEMOS[k];
  LS.set('mv-memos',MEMOS);
}
const OPEN_MEMOS={}; // k -> memo 객체
function clipsHTML(k,m){
  return m.clips.map((c,i)=>`<div class="clip"><button data-clipplay="clip:${c.id}" data-ck="${k}">${PLAYING&&PLAYING.id==='clip:'+c.id?'■ 정지':'▶ 듣기'}</button><span>음성 메모 ${i+1} · ${fmtSec(c.dur)} · ${new Date(c.t).toLocaleDateString(HUB.en?'en-US':'ko-KR',{month:'numeric',day:'numeric'})}</span><button data-clipdel="${c.id}" data-ck="${k}">삭제</button></div>`).join('');
}
async function openMemo(k){
  const el=document.querySelector(`.v[data-k="${k}"]`); if(!el) return;
  let panel=document.querySelector(`.memo[data-mk="${k}"]`);
  if(panel){ panel.querySelector('textarea').focus(); return; }
  const m=await loadMemo(k); OPEN_MEMOS[k]=m;
  const next=el.nextElementSibling; if(next&&next.classList.contains('mprev')) next.remove();
  el.insertAdjacentHTML('afterend',`<div class="memo" data-mk="${k}">
    <div class="mh"><span>📝 ${esc(refLabel(k))} 묵상</span><button data-mclose="${k}">닫기</button></div>
    <textarea placeholder="이 말씀에 대한 묵상이나 메모를 적어 보세요" data-mtext="${k}">${esc(m.text)}</textarea>
    <div class="mbtns"><button data-mrec="${k}">🎙 음성 메모</button><button data-mdict="${k}">🗣 말로 받아쓰기</button><button data-mdel="${k}">메모 삭제</button><button data-mnote="${k}">🧭 노트에 저장</button></div>
    <div class="clips" data-clips="${k}">${clipsHTML(k,m)}</div>
    <div class="mstat" data-mstat="${k}">${m.text||m.clips.length?'저장됨':'적으면 자동으로 저장돼요'}</div>
  </div>`);
  document.querySelector(`.memo[data-mk="${k}"]`).scrollIntoView({block:'nearest',behavior:'smooth'});
}
async function closeMemo(k){
  stopDictation();
  if(REC&&REC.kind==='memo'&&REC.k===k) await recStop();
  const m=OPEN_MEMOS[k]; if(m){ clearTimeout(m._t); await saveMemo(k,m); delete OPEN_MEMOS[k]; }
  document.querySelector(`.memo[data-mk="${k}"]`)?.remove();
  refreshVerse(k);
}
function memoTyped(k,val){
  const m=OPEN_MEMOS[k]; if(!m) return; m.text=val;
  const s=document.querySelector(`[data-mstat="${k}"]`); if(s) s.textContent='저장 중…';
  clearTimeout(m._t); m._t=setTimeout(async()=>{ await saveMemo(k,m); if(s) s.textContent='저장됨'; const el=document.querySelector(`.v[data-k="${k}"] .ic`); if(el) el.outerHTML=iconsHTML(k); },500);
}
async function memoVoice(k,btn){
  if(REC&&REC.kind==='memo'&&REC.k===k){ await recStop(); return; }
  stopDictation();
  const ok=await recStart({kind:'memo',k,label:`${refLabel(k)} 음성 메모 녹음 중`,onDone:async(blob,dur)=>{
    const m=OPEN_MEMOS[k]||await loadMemo(k);
    const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    await idbSet('clip:'+id,{blob,dur,t:Date.now()});
    m.clips.push({id,dur,t:Date.now()}); await saveMemo(k,m);
    const box=document.querySelector(`[data-clips="${k}"]`); if(box) box.innerHTML=clipsHTML(k,m);
    const s=document.querySelector(`[data-mstat="${k}"]`); if(s) s.textContent='음성 메모 저장됨';
    const ic=document.querySelector(`.v[data-k="${k}"] .ic`); if(ic) ic.outerHTML=iconsHTML(k);
  }});
  if(ok) btn.textContent='■ 녹음 정지';
}
let DICT=null;
function stopDictation(){ if(DICT){ try{DICT.r.stop();}catch(e){} DICT.btn.classList.remove('on'); DICT.btn.textContent='🗣 말로 받아쓰기'; DICT=null; } }
function memoDictErr(k,e){   // 받아쓰기가 안 될 때: 메모 칸 아래에 이유와 고치는 법
  const ta=document.querySelector(`[data-mtext="${k}"]`); if(!ta){ toast(e); return; }
  let el=ta.parentElement.querySelector('.dicterr'); if(!el){ el=document.createElement('div'); el.className='dicterr'; el.setAttribute('data-noi18n',''); ta.after(el); }
  el.innerHTML=HUB.micErrHTML(e) || TT('받아쓰기가 멈췄어요<small>오류: ','Dictation stopped<small>Error: ')+esc(e)+'</small>';
}
async function memoDictate(k,btn){
  if(DICT&&DICT.k===k){ stopDictation(); return; }
  stopDictation();
  if(!SR){ toast('이 브라우저는 받아쓰기를 지원하지 않아요'); return; }
  if(REC) await recStop();
  const ta=document.querySelector(`[data-mtext="${k}"]`);
  HUB.mic.off();
  ta&&ta.parentElement.querySelector('.dicterr')?.remove();
  const pre=await HUB.micCheck(); if(pre){ memoDictErr(k,pre); return; }
  const r=new SR(); r.lang=HUB.en?'en-US':'ko-KR'; r.continuous=true; r.interimResults=true;
  const base=()=>ta.value&&!/\s$/.test(ta.value)?ta.value+' ':ta.value;
  let start=base();
  r.onresult=e=>{ let fin='',tmp=''; for(let i=e.resultIndex;i<e.results.length;i++){ const t=e.results[i][0].transcript; if(e.results[i].isFinal) fin+=t; else tmp+=t; }
    if(fin){ start=start+fin.trim()+' '; } ta.value=start+tmp; memoTyped(k,ta.value); };
  let heard=false, quiet=0, t0=Date.now(), err='';
  const r0=r.onresult; r.onresult=e=>{ heard=true; quiet=0; r0(e); };
  r.onerror=e=>{ if(e.error==='no-speech'){ quiet++; return; } if(e.error!=='aborted') err=e.error; };
  r.onend=()=>{ if(!(DICT&&DICT.r===r)) return;
    if(err){ stopDictation(); memoDictErr(k,err); return; }
    if(HUB.DESK && !heard && (Date.now()-t0<1500 || quiet>=1)){ stopDictation(); memoDictErr(k, Date.now()-t0<1500?'audio-capture':'no-speech'); return; }
    if(quiet>=3){ stopDictation(); return; }
    start=base(); t0=Date.now(); try{r.start();}catch(e){stopDictation();} };   // ‘다 들었다’ 신호 없이 끊겨도 들은 글은 남겨요
  DICT={k,r,btn}; btn.classList.add('on'); btn.textContent='■ 받아쓰기 멈춤';
  try{ r.start(); }catch(e){ stopDictation(); }
}
async function deleteMemo(k){
  if(!confirm(`${refLabel(k)}의 메모와 음성 메모를 모두 지울까요?`)) return;
  stopDictation(); if(REC&&REC.kind==='memo'&&REC.k===k) await recStop(); stopPlayback();
  const m=OPEN_MEMOS[k]||await loadMemo(k);
  for(const c of m.clips) await idbDel('clip:'+c.id);
  await idbDel('memo:'+k); delete MEMOS[k]; LS.set('mv-memos',MEMOS); delete OPEN_MEMOS[k];
  document.querySelector(`.memo[data-mk="${k}"]`)?.remove(); refreshVerse(k); toast('메모를 지웠어요');
}
