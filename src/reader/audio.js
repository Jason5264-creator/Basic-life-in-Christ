/* ───────── 녹음 (구절 낭독 · 음성 메모 공용) ───────── */
let REC=null, recTick=null;
const MIME=(()=>{ if(!window.MediaRecorder) return ''; for(const m of ['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus']) if(MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m)) return m; return ''; })();
const fmtSec=s=>`${Math.floor(s/60)}:${pad(Math.floor(s%60))}`;
async function recStart(opt){ // opt: {kind,k,label,onDone(blob,dur)}
  if(REC) await recStop();
  stopPlayback();
  if(!navigator.mediaDevices||!window.MediaRecorder){ toast('이 브라우저에서는 녹음할 수 없어요. Chrome에서 https 주소로 열어 주세요',4000); return false; }
  let stream;
  try{ stream=await HUB.mic.get(); }
  catch(e){ toast('마이크를 쓸 수 없어요. 주소창 자물쇠 → 권한 → 마이크를 허용해 주세요',4500); return false; }
  const mr=MIME?new MediaRecorder(stream,{mimeType:MIME}):new MediaRecorder(stream);
  const chunks=[]; mr.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  REC={...opt,mr,stream,chunks,t0:Date.now()};
  mr.start(1000);
  $('#recLabel').textContent=opt.label; $('#recTime').textContent='0:00'; $('#recbar').classList.remove('hidden');
  clearInterval(recTick); recTick=setInterval(()=>{ if(REC) $('#recTime').textContent=fmtSec((Date.now()-REC.t0)/1000); },250);
  if(opt.kind==='verse') document.querySelector(`.v[data-k="${opt.k}"]`)?.classList.add('rec');
  if(opt.kind==='memo') document.querySelector(`.memo[data-mk="${opt.k}"] [data-mrec]`)?.classList.add('on');
  return true;
}
function recStop(){
  return new Promise(res=>{
    const r=REC; if(!r){res();return;}
    REC=null; clearInterval(recTick); $('#recbar').classList.add('hidden');
    document.querySelectorAll('.v.rec').forEach(e=>e.classList.remove('rec'));
    document.querySelectorAll('[data-mrec].on').forEach(e=>{e.classList.remove('on');e.textContent='🎙 음성 메모';});
    r.mr.onstop=async()=>{
      HUB.mic.done();
      const dur=(Date.now()-r.t0)/1000;
      const blob=new Blob(r.chunks,{type:r.mr.mimeType||MIME||'audio/webm'});
      if(dur<0.7||!blob.size){ toast('너무 짧아서 저장하지 않았어요'); res(); return; }
      try{ await r.onDone(blob,dur); }catch(e){ toast('저장하지 못했어요: '+e.message,4000); }
      res();
    };
    try{ r.mr.stop(); }catch(e){ res(); }
  });
}
$('#recStop').onclick=()=>recStop();
function setRecMode(on){
  RECMODE=on; ROOT.classList.toggle('recmode',on);
  $('#dockRec').classList.toggle('on',on); $('#dockRecTxt').textContent=on?TT('끄기','Stop'):TT('녹음','Rec');
  const hb=document.getElementById('hintBox'); if(hb) hb.innerHTML=hintHTML(); paintHint();
  if(!on&&REC&&REC.kind==='verse') recStop();
  if(on){ stopPlayback(); toast('녹음 모드: 읽을 구절을 누르면 녹음, 다시 누르면 정지해요',3000); }
}
$('#dockRec').onclick=()=>setRecMode(!RECMODE);
$('#dockPlay').onclick=()=>{
  if(PLAYING&&PLAYING.view){ stopPlayback(); return; }
  if(REC) recStop();
  const items=st.sections.slice(st.mode==='free'&&chScroll()?chCurIdx():0).flatMap(s=>segVerses(s)).filter(v=>hasRec(v.k)).map(v=>({id:recKey(v.k),k:v.k,view:true,scroll:true}));
  if(!items.length){ toast(`${trName(TRID)}로 녹음한 구절이 여기엔 아직 없어요`); return; }
  playQueue(items);
};
async function toggleVerseRecord(el){
  const k=el.dataset.k;
  if(REC&&REC.kind==='verse'&&REC.k===k){ await recStop(); return; }
  const tr=TRID;
  await recStart({kind:'verse',k,label:`${refLabel(k)} 녹음 중 · ${trName(tr)}`,onDone:async(blob,dur)=>{
    await idbSet(recKey(k,tr),{blob,dur,t:Date.now()});
    (RECS_ALL[tr]||(RECS_ALL[tr]={}))[k]=1; LS.set('mv-recs2',RECS_ALL);
    setRead(st.ctx,k,true); refreshVerse(k);
    toast(`${refLabel(k)} 녹음 저장 (${fmtSec(dur)})`);
  }});
}

/* ───────── 재생 ───────── */
const player=new Audio(); let PLAYING=null, playQ=[], playURL=null;
function setPlayUI(){
  document.querySelectorAll('[data-play]').forEach(b=>{const on=PLAYING&&PLAYING.k===b.dataset.play;b.classList.toggle('playing',on);b.textContent=on?'■':'▶';});
  document.querySelectorAll('[data-clipplay]').forEach(b=>{const on=PLAYING&&PLAYING.id===b.dataset.clipplay;b.classList.toggle('playing',on);b.textContent=on?'■ 정지':'▶ 듣기';});
  const on=!!(PLAYING&&PLAYING.view);
  ROOT.classList.toggle('planmode',st.mode==='plan');
  $('#dockPlay').classList.toggle('on',on); const pi=$('#dockPlayIc'); if(pi) pi.textContent=on?'■':'▶'; $('#dockPlayTxt').textContent=on?TT('멈추기','Stop'):TT('듣기','Play');
}
function stopPlayback(){
  playQ=[]; player.pause(); player.onended=null;
  document.querySelectorAll('.v.playing').forEach(e=>e.classList.remove('playing'));
  if(playURL){URL.revokeObjectURL(playURL);playURL=null;}
  PLAYING=null; setPlayUI();
}
async function playQueue(items){ stopPlayback(); playQ=items.slice(); playNext(); }
async function playNext(){
  document.querySelectorAll('.v.playing').forEach(e=>e.classList.remove('playing'));
  if(playURL){URL.revokeObjectURL(playURL);playURL=null;}
  const it=playQ.shift();
  if(!it){PLAYING=null;setPlayUI();return;}
  const r=await idbGet(it.id);
  if(!r||!r.blob){playNext();return;}
  PLAYING=it; setPlayUI();
  if(it.k){const el=document.querySelector(`.v[data-k="${it.k}"]`); if(el){el.classList.add('playing'); if(it.scroll) el.scrollIntoView({block:'center',behavior:'smooth'});}}
  playURL=URL.createObjectURL(r.blob); player.src=playURL;
  player.onended=()=>playNext();
  try{ await player.play(); }catch(e){ toast('재생하지 못했어요'); stopPlayback(); }
}
