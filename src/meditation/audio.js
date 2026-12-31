/* ========= 녹음 ========= */
let REC = null;
function pickMime(){ for(const m of ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg']) if(MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m; return ''; }
async function startRec(){
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder){ toast('여기서는 녹음할 수 없어요. https 주소로 열어 주세요.'); return; }
  if(SRnow) SRnow.stop();
  let stream;
  try { stream = await HUB.mic.get(); } catch(e){ toast('마이크 권한을 허용해 주세요'); return; }
  const mime=pickMime(), mr=new MediaRecorder(stream, mime?{mimeType:mime}:{}), chunks=[], t0=Date.now(), r=ED.r;
  REC = {mr, t0};
  REC.done = new Promise(res => {
    mr.onstop = async () => {
      HUB.mic.done();
      const blob = new Blob(chunks, {type: mr.mimeType || mime || 'audio/webm'});
      if(blob.size){
        const a = {id:uid(), rid:r.id, blob, mime:blob.type, dur:Math.round((Date.now()-t0)/1000), created:Date.now(), label:''};
        await put('audios', a); (r.audios = r.audios||[]).push(a.id); await saveRec(r);
      }
      res();
    };
  });
  mr.ondataavailable = e => { if(e.data && e.data.size) chunks.push(e.data); };
  mr.start(1000);
  REC.timer = setInterval(updRecBtn, 500); updRecBtn();
}
function updRecBtn(){
  const b=$('#recBtn'); if(!b) return;
  if(REC){ const s=Math.floor((Date.now()-REC.t0)/1000); b.textContent=`■ 정지 ${fmtDur(s)}`; b.classList.add('on'); }
  else { b.textContent='● 녹음'; b.classList.remove('on'); }
}
async function stopRec(){ if(!REC) return; const R=REC; clearInterval(R.timer); R.mr.stop(); await R.done; REC=null; updRecBtn(); }
