/* 🤖 AI에게 묻기: 고른 구절의 뜻 · 원어를 Claude · ChatGPT · Gemini에서 풀어 보기 */
let AIK=null;
function aiAsk(keys){   // 기본 질문 (본문 아래에 붙는 부분)
  const ot=keys.some(k=>+k.split('.')[0]<39), nt=keys.some(k=>+k.split('.')[0]>=39);
  const orig=HUB.en ? (ot&&nt?'Hebrew/Greek':ot?'Hebrew (or Aramaic)':'Greek') : (ot&&nt?'히브리어 · 헬라어':ot?'히브리어(또는 아람어)':'헬라어');
  return HUB.en
    ? `1. Context and background\n2. Key words in the original ${orig}: the original word, transliteration and meaning\n3. What the passage means, explained simply\n4. How I can apply it today`
    : `1. 문맥과 배경\n2. 핵심 단어의 ${orig} 원어 (원어 · 음역 · 뜻)\n3. 본문의 뜻을 쉽게 풀이\n4. 오늘 내 삶에 적용할 점\n\n한국어로 답해 주세요.`;
}
const aiMine=()=>String(LS.get('mv-aiq','')||'').trim();   // ✏️ 내가 쓴 질문 (비어 있으면 기본 질문)
function aiPrompt(keys){
  const xs=selTexts(keys), body=xs.map(x=>`${xs.length>1?x.v+(x.ve?'-'+x.ve:'')+' ':''}${x.t}`).join('\n').slice(0,5000);
  const mine=aiMine(), ask=mine||aiAsk(keys);
  return (mine ? '' : HUB.en ? 'Please help me understand this Bible passage.\n\n' : '다음 성경 본문을 이해하도록 도와주세요.\n\n')
    + `${selRef(keys)} (${trName(TRID)})\n${body}\n\n${ask}`;
}
function aiQPaint(){
  const en=HUB.en, mine=aiMine(), box=$('#aiQ'); if(!box) return;
  box.querySelector('.aiqst').textContent = mine ? (en?'my question in use':'내 질문 쓰는 중') : (en?'Default question':'기본 질문');
  box.querySelector('[data-aiq="reset"]').hidden = !mine;
}
function openAiPick(keys){
  AIK=keys; const en=HUB.en;
  $('#aiPickTitle').textContent=`🤖 ${en?'Ask AI':'AI에게 묻기'} · ${selRef(keys)}`;
  const row=(id,ic,name,note)=>`<button class="trp" data-ai="${id}"><span class="ck aiic" aria-hidden="true">${ic}</span><span>${name}<small>${note}</small></span></button>`;
  // 피클 AI: 폰에서 질문 .txt 파일을 보내기 화면으로 보낼 수 있는지 (피클은 웹페이지가 없어요)
  const pkShare=(()=>{ try{ return !HUB.DESK && !!navigator.share && !!(navigator.canShare && navigator.canShare({files:[new File([''],'q.txt',{type:'text/plain'})]})); }catch(e){ return false; } })();
  $('#aiPickBody').innerHTML=`<p class="note" style="margin:4px 2px 8px">${en?'Opens the AI with a question about the meaning and the original-language words of this passage. The question is also copied, so you can paste it if needed. Pickle AI has no website — it copies the question, or on a phone shares it as a .txt file.':'이 본문의 뜻과 원어(히브리어 · 헬라어)를 묻는 질문이 담긴 채로 AI가 열려요. 질문은 복사도 되어 있어서, 비어 있으면 붙여 넣으면 돼요. 피클 AI는 웹페이지가 없어서 질문을 복사하거나, 폰에서는 .txt 파일로 보내기 화면에 띄워요.'}</p>`
    +`<div id="aiQ" class="aiq" style="margin:0 0 10px"><button class="aiqh" data-aiq="toggle">✏️ ${en?'Write my own question':'질문 직접 쓰기'} · <span class="aiqst"></span> <i>▼</i></button>
      <div class="aiqb" hidden><p class="note" style="margin:6px 2px">${en?'Write what you want to ask. The passage you picked always goes in front of it. Your question is saved and used for every passage until you go back to the default.':'AI에게 묻고 싶은 것을 적으세요. 고른 본문은 늘 질문 앞에 함께 들어가요. 적은 질문은 저장되어, 기본 질문으로 되돌릴 때까지 모든 구절에 쓰여요.'}</p>
      <textarea id="aiQt" rows="6" placeholder="${en?'e.g. Explain this passage to a 10-year-old.':'예) 이 본문을 초등학생도 알아듣게 설명해 주세요.'}"></textarea>
      <div class="aiqrow"><button class="aiqrs" data-aiq="reset">↺ ${en?'Back to the default question':'기본 질문으로 되돌리기'}</button></div></div></div>`
    +row('claude','✨','Claude',en?'claude.ai':'claude.ai에서 열기')
    +row('chatgpt','💬','ChatGPT',en?'chatgpt.com':'chatgpt.com에서 열기')
    +row('gemini','✦','Gemini',en?'gemini.google.com — paste the copied question':'gemini.google.com — 복사된 질문을 붙여 넣어요')
    +row('pickle','🥒',en?'Pickle AI':'피클 AI',pkShare?(en?'copies the question + shares a .txt file — pick Pickle':'질문을 복사하고 .txt 파일을 보내기 화면에 띄워요 — 피클을 골라요'):HUB.DESK?(en?'copies the question — paste it into the Pickle app (Mac · Windows)':'질문을 복사해요 — 피클 앱(맥 · 윈도우)에 붙여 넣어요'):(en?'copies the question — paste it into the Pickle app':'질문을 복사해요 — 피클 앱에 붙여 넣어요'))
    +(navigator.share?row('share','📤',en?'Share to another app':'다른 앱으로 보내기',en?'e.g. the ChatGPT or Gemini app on your phone':'예: 폰의 ChatGPT · Gemini 앱'):'')
    +row('copy','📋',en?'Copy the question only':'질문만 복사하기',en?'paste it into any AI':'어느 AI에든 붙여 넣어요')
    ;
  $('#aiQt').value=aiMine()||aiAsk(keys); aiQPaint();
  $('#aiPick').classList.remove('hidden'); history.pushState({vai:1},'');
}
function closeAiNow(){ $('#aiPick').classList.add('hidden'); }
function closeAi(){ if(history.state&&history.state.vai) history.back(); else closeAiNow(); }
window.addEventListener('popstate',()=>{ if(!$('#aiPick').classList.contains('hidden')) closeAiNow(); });
$('#aiPick').addEventListener('input',e=>{ if(e.target.id!=='aiQt'||!AIK) return;
  const v=e.target.value.trim(); LS.set('mv-aiq', v && v!==aiAsk(AIK).trim() ? e.target.value : ''); aiQPaint(); });
$('#aiPick').addEventListener('click',async e=>{
  if(e.target===$('#aiPick')||e.target.closest('[data-aix]')){ closeAi(); return; }
  const qa=e.target.closest('[data-aiq]');
  if(qa){ const bx=$('#aiQ .aiqb');
    if(qa.dataset.aiq==='toggle'){ bx.hidden=!bx.hidden; $('#aiQ').classList.toggle('open',!bx.hidden); if(!bx.hidden) $('#aiQt').focus(); }
    else { LS.set('mv-aiq',''); $('#aiQt').value=aiAsk(AIK); aiQPaint(); toast(TT('기본 질문으로 되돌렸어요','Back to the default question')); }
    return; }
  const b=e.target.closest('[data-ai]'); if(!b||!AIK) return;
  const id=b.dataset.ai, q=aiPrompt(AIK), en=HUB.en;
  if(id==='pickle'){   // 🥒 피클 AI: 웹페이지가 없어요 — 폰은 질문을 .txt 파일로 보내기 화면에 올리고, 컴퓨터는 질문만 복사해요
    const copied=copyText(q);   // 보내기 화면을 못 쓰거나 컴퓨터일 때 붙여 넣도록 먼저 복사해 둬요 (await 전에 불러야 보내기 권한이 유지돼요)
    if(!HUB.DESK && navigator.share){
      try{
        const file=new File([q],'basic-life-bible-question.txt',{type:'text/plain'});   // 피클 앱은 글자 대신 파일을 받아요
        if(navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file], title:en?'Basic Life · Bible question':'베이식 Life · 성경 질문'}); return; }
      }catch(err){ if(err && err.name==='AbortError') return; }   // 사용자가 보내기 화면을 닫았어요
    }
    const ok=await copied;
    toast(ok ? (HUB.DESK ? TT('질문을 복사했어요. 피클 데스크톱 앱(맥 · 윈도우)이나 폰 앱에 붙여 넣어 보내 주세요','Question copied. Paste it into the Pickle desktop app (Mac · Windows) or the phone app and send') : TT('질문을 복사했어요. 피클 앱에 붙여 넣어 보내 주세요','Question copied. Paste it into the Pickle app and send')) : TT('복사하지 못했어요','Couldn’t copy'), 5000);
    return;
  }
  if(id==='share'){ try{ await navigator.share({text:q}); }catch(err){ if(err.name!=='AbortError') toast((en?'Could not share: ':'보내지 못했어요: ')+err.message); } return; }
  const URLS={claude:'https://claude.ai/new?q='+encodeURIComponent(q), chatgpt:'https://chatgpt.com/?q='+encodeURIComponent(q), gemini:'https://gemini.google.com/app'};
  if(URLS[id]) window.open(URLS[id],'_blank','noopener');
  const ok=await copyText(q);
  toast(id==='copy' ? (ok?TT('질문을 복사했어요. AI 입력창에 붙여 넣어 주세요','Question copied. Paste it into any AI'):TT('복사하지 못했어요','Couldn’t copy'))
    : id==='gemini' ? TT('Gemini가 열려요. 입력창에 붙여 넣어(Ctrl+V · 길게 눌러 붙여넣기) 보내 주세요','Gemini opens — paste the question (Ctrl+V or long-press › Paste) and send')
    : TT('AI가 열려요. 질문이 비어 있으면 붙여 넣어 주세요 (복사해 두었어요)','The AI opens. If the question is empty, paste it (it’s copied)'),5000);
});
