// 두 음성 입력 경로의 인식 후보 선택, 종료, 오류 처리. 마이크 권한 및 입력 언어 정책은 기존과 같다.
function createVoiceSearch(deps){
  const {HUB,BOOKS,WS,$,SR,DESK,toast,refModeUpd,findGo,runSearch,pickRef,
    stopDictation,stopPlayback,recStop,TT,esc,unitOf,closeModals,openChapter,openPicker,wordSearch}=deps;
  const {cleanQ}=BLSearchText;
  const micErrHTML=HUB.micErrHTML;
  let wsRec=null;
  function wsMicStop(){ if(wsRec){ try{wsRec.abort();}catch(e){} wsRec=null; } $('#refMic').classList.remove('on'); const i=$('#refInput'); if(i&&i.dataset.ph){ i.placeholder=i.dataset.ph; } }
  const micBox=k=>{ const h=micErrHTML(k); if(h) $('#pickBody').innerHTML=`<p class="srnone micerr">${h}</p>`; return !!h; };
  async function wsMic(auto){
    if(wsRec){ wsMicStop(); return; }
    if(!SR){ if(auto) return; toast(HUB.en?'This browser does not support voice input — type it instead':'이 브라우저는 음성 인식을 지원하지 않아요. 글로 적어 주세요'); return; }
    HUB.mic.off(); stopListen();
    if(DESK){ try{ const ms=await navigator.mediaDevices.getUserMedia({audio:true}); ms.getTracks().forEach(t=>t.stop()); }
      catch(err){ micBox(err.name==='NotAllowedError'||err.name==='SecurityError'?'not-allowed':err.name==='NotFoundError'||err.name==='OverconstrainedError'?'no-mic':'audio-capture'); return; } }
    if(auto && $('#picker').classList.contains('hidden')) return;
    const inp=$('#refInput'); if(!inp.dataset.ph) inp.dataset.ph=inp.placeholder; const ph=inp.dataset.ph; inp.value=''; inp.placeholder=HUB.en?'Listening… speak now':'듣는 중… 말해 주세요';
    wsRec=new SR(); wsRec.lang=HUB.en?'en-US':'ko-KR'; wsRec.interimResults=true; wsRec.maxAlternatives=5;
    let last=null;   // 컴퓨터 크롬 등에서 ‘다 들었다(isFinal)’ 신호 없이 끝나도, 마지막으로 들은 말로 찾아요
    const fin=alts=>{ const t=bestAlt(alts); wsMicStop(); inp.placeholder=ph; inp.value=t; findGo(t); };
    wsRec.onresult=e=>{ const r=e.results[e.results.length-1]; if(!r||!r[0]) return; inp.value=r[0].transcript; refModeUpd(); last=[...r].map(x=>x.transcript); if(r.isFinal) fin(last); };
    wsRec.onerror=e=>{ wsMicStop(); inp.placeholder=ph; const k=e.error==='service-not-allowed'?'not-allowed':e.error;
      if(k==='aborted') return; if((k==='no-speech'&&DESK)||['not-allowed','network','audio-capture'].includes(k)){ micBox(k); return; }
      if(k==='no-speech'&&auto) return;     // 저절로 켠 마이크: 말이 없으면 조용히 꺼져요 (글로 적어도 돼요)
      toast(k==='no-speech'?(HUB.en?'I didn’t hear anything — tap 🎤 and try again':'아무 말도 들리지 않았어요. 🎤를 다시 눌러 주세요'):(HUB.en?'Voice input error':'음성 인식 오류')); };
    wsRec.onend=()=>{ if(!wsRec) return; if(last&&last[0]&&last[0].trim()) fin(last); else { wsMicStop(); inp.placeholder=ph; } };
    try{ wsRec.start(); $('#refMic').classList.add('on'); }catch(err){ wsMicStop(); inp.placeholder=ph; }
  }
  function bestAlt(alts){           // 들은 후보 중: 구절 주소 → 본문에 실제로 있는 낱말 → 첫 후보
    const r=pickRef(alts); if(r&&r.ok) return r.t;
    if(deps.currentBible()){ let best=null, bn=0; for(const t of alts){ const q=cleanQ(t); if(!q) continue; const n=runSearch(q.toLowerCase().split(/\s+/).filter(Boolean),[0,65]).total; if(n>bn){ bn=n; best=t; } } if(best) return best; }
    return r?r.t:alts[0];
  }
  let srec=null;
  function stopListen(){ if(srec){try{srec.abort();}catch(e){} srec=null;} $('#pulse').classList.remove('on'); }
  async function listen(){
    if(deps.recording()) await recStop();
    stopDictation(); stopPlayback();
    $('#voice').classList.remove('hidden');
    const vt=$('#vText');
    if(!SR){ vt.innerHTML='이 브라우저는 음성 인식을 지원하지 않아요<small>제목을 눌러 직접 입력해 주세요</small>'; return; }
    if(!deps.currentBible()){ vt.innerHTML='성경 본문을 여는 중이에요<small>잠시 후 다시 눌러 주세요</small>'; return; }
    stopListen();
    vt.innerHTML='찾을 구절을 말해 주세요<small>예: "요한복음 3장 16절", "시편 23편"</small>';
    HUB.mic.off();
    if(DESK){   // 컴퓨터: 마이크를 먼저 확인해서, 안 될 때 이유를 바로 알려 줘요
      try{ const ms=await navigator.mediaDevices.getUserMedia({audio:true}); ms.getTracks().forEach(t=>t.stop()); }
      catch(err){ vt.innerHTML=micErrHTML(err.name==='NotAllowedError'||err.name==='SecurityError'?'not-allowed':err.name==='NotFoundError'||err.name==='OverconstrainedError'?'no-mic':'audio-capture'); return; }
      if(!$('#voice').classList.contains('hidden')) vt.innerHTML=TT('찾을 구절을 말해 주세요<small>예: "요한복음 3장 16절", "시편 23편"</small>','Say the passage to find<small>e.g. "John 3:16", "Psalm 23"</small>'); else return;
    }
    srec=new SR(); srec.lang=HUB.en?'en-US':'ko-KR'; srec.interimResults=true; srec.maxAlternatives=5;
    let done=false, last=null; const t0=Date.now();
    const fin=alts=>{
        done=true;
        const r=pickRef(alts);
        { if(r){ vt.innerHTML=`${esc(BOOKS[r.b].ko)} ${r.c}${unitOf(r.b)}${r.v?' '+r.v+'절':''}<small>여는 중…</small>`; setTimeout(()=>{closeModals();openChapter(r.b,r.c,r.v);},350); return; } }
        const said=cleanQ(bestAlt(alts)); if(said){ $('#voice').classList.add('hidden'); stopListen(); openPicker(); $('#refInput').value=said; refModeUpd(); WS.q=said; WS.scope='all'; wordSearch(); return; }
        vt.innerHTML=`"${esc(alts[0])}"<small>성경 구절로 알아듣지 못했어요. 다시 말해 주세요.</small>`;
    };
    srec.onresult=e=>{
      const res=e.results[e.results.length-1]; if(!res||!res[0]) return;
      vt.innerHTML=esc(res[0].transcript)+'<small>듣는 중…</small>'; last=[...res].map(x=>x.transcript);
      if(res.isFinal) fin(last);   // 컴퓨터 크롬 등에서 ‘다 들었다(isFinal)’ 신호 없이 끝나면 아래 onend에서 마지막으로 들은 말로 찾아요
    };
    srec.onerror=e=>{ done=true; $('#pulse').classList.remove('on');
      vt.innerHTML = e.error==='not-allowed'||e.error==='service-not-allowed'||e.error==='audio-capture'||e.error==='network' ? micErrHTML(e.error)
        : e.error==='no-speech' ? (DESK ? micErrHTML('no-speech') : '아무 말도 들리지 않았어요<small>"다시 말하기"를 눌러 주세요</small>')
        : '음성 인식 오류<small>'+esc(e.error)+'</small>'; };
    srec.onend=()=>{ $('#pulse').classList.remove('on'); if(!done&&last&&last[0]&&last[0].trim()){ fin(last); return; } if(!done) vt.innerHTML = DESK&&Date.now()-t0<1500 ? micErrHTML('audio-capture') : '잘 듣지 못했어요<small>"다시 말하기"를 눌러 주세요</small>'; };
    try{ srec.start(); $('#pulse').classList.add('on'); }catch(err){ vt.innerHTML='음성 인식을 시작하지 못했어요<small>'+esc(err.message)+'</small>'; }
  }
  return {wsMic,wsMicStop,stopListen,listen,bestAlt,active:()=>!!wsRec};
}
