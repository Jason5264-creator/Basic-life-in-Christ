// 결과 HTML만 구성한다. 화면 열기·닫기와 클릭 처리는 앱이 담당한다.
function createSearchResults({BOOKS,WS,HUB,esc,reference}){
  const {parseRef,refLike,VOICE_ALIASES}=reference;
  const {norm}=BLSearchText;
  function scopeHTML(){
    const en=HUB.en, chip=(k,n)=>`<button data-scope="${k}" class="${WS.scope===k?'on':''}">${n}</button>`;
    const opt=(b,i)=>`<option value="${i}" ${WS.scope==='book'&&WS.book===i?'selected':''}>${esc(b.ko)}</option>`;
    return `<div class="srchips">${chip('all',en?'All':'전체')}${chip('ot',en?'Old Testament':'구약')}${chip('nt',en?'New Testament':'신약')}
    <select id="srBook" class="${WS.scope==='book'?'on':''}"><option value="-1">${en?'📚 By book ▾':'📚 책별 ▾'}</option><optgroup label="${en?'Old Testament':'구약'}">${BOOKS.slice(0,39).map(opt).join('')}</optgroup><optgroup label="${en?'New Testament':'신약'}">${BOOKS.slice(39).map((b,i)=>opt(b,i+39)).join('')}</optgroup></select></div>`;
  }
  function render({out,per,total,words,replaced,guesses,sims}){
    const en=HUB.en;
    const guessNote=replaced?(en?`🤖 Showing results for “${words.join(' ')}”`:`🤖 “${words.join(' ')}”(으)로 찾았어요`):'';
    const re=new RegExp('('+words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi');
    const hl=t=>esc(String(t)).replace(re,'<mark>$1</mark>');
    const ref=refLike(WS.q)?null:parseRef(WS.q);
    const where={all:en?'whole Bible':'성경 전체',ot:en?'Old Testament':'구약',nt:en?'New Testament':'신약',book:BOOKS[WS.book].ko}[WS.scope];
    let h=scopeHTML();
    if(ref && norm(WS.q).length>1 && VOICE_ALIASES.some(([a,i])=>i===ref.b&&norm(WS.q).includes(a)&&a.length>1)) h+=`<button class="srref" data-sref>📖 ${esc(BOOKS[ref.b].ko)} ${en?'open':'열기'} ›</button>`;
    h+=`<h4>“${esc(WS.q)}” · ${esc(where)} · ${en?`${total.toLocaleString()} verse${total===1?'':'s'}`:`${total.toLocaleString()}절`}${total>300?(en?' (showing first 300)':' (처음 300절만 보여요)'):''}</h4>`;
    const bk=Object.keys(per).map(Number);
    if(WS.scope!=='book' && bk.length>1) h+=`<div class="srper">${bk.map(b=>`<button data-sbook="${b}">${esc(BOOKS[b].ko)} <i>${per[b]}</i></button>`).join('')}</div>`;
    if(guessNote) h+=`<p class="srguess">${esc(guessNote)}</p>`;
    if(!total && guesses.length){
      h+=`<h4>🤖 ${en?'Closest verses (best guess)':'비슷한 구절 (추측)'} · ${guesses.length}</h4><div class="srlist" data-noi18n>${guesses.map(([b,c,v,t])=>`<div class="sres" data-sr="${b},${c},${v}"><b>${esc(BOOKS[b].ko)} ${c}:${v}</b>${esc(String(t))}</div>`).join('')}</div>`; }
    if(!total && sims.length) h+=`<p class="srguess">🤖 ${en?'Did you mean':'혹시 이 낱말인가요?'} ${sims.map(w=>`<button class="srsim" data-sq="${esc(w)}">${esc(w)}</button>`).join(' ')}</p>`;
    if(!total && !guesses.length && !sims.length) h+=`<p class="srnone">${en?'No verses found. Try another word, fewer words, or a wider range.':'찾은 구절이 없어요. 다른 낱말이나 더 짧게, 또는 범위를 넓혀 보세요.'}</p>`;
    h+=`<div class="srlist" data-noi18n>${out.map(([b,c,v,t])=>`<div class="sres" data-sr="${b},${c},${v}"><b>${esc(BOOKS[b].ko)} ${c}:${v}</b>${hl(t)}</div>`).join('')}</div>`;
    return h;
  }
  return {scopeHTML,render};
}
