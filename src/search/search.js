// 구절 주소는 [책(0부터), 장, 절, 본문] 순서다. 전체 건수와 책별 건수는 표시 한도와 무관하다.
function createBibleSearch(currentBible){
  const {stemW}=BLSearchText;
  const {guessVerses,similarWords}=createSimilaritySearch(currentBible);
  function runSearch(words,R){
    const BIBLE=currentBible(),out=[],per={};
    let total=0;
    for(let b=R[0];b<=R[1];b++){
      (BIBLE[b]||[]).forEach((chapter,index)=>{
        for(const [verse,text] of chapter||[]){
          const lower=String(text).toLowerCase();
          if(!words.every(word=>lower.includes(word)))continue;
          total++;
          per[b]=(per[b]||0)+1;
          if(out.length<300)out.push([b,index+1,verse,text]);
        }
      });
    }
    return {out,per,total};
  }
  function find(WS){
    let words=WS.q.toLowerCase().split(/\s+/).filter(Boolean);
    const R={all:[0,65],ot:[0,38],nt:[39,65],book:[WS.book,WS.book]}[WS.scope]||[0,65];
    let result=runSearch(words,R),replaced=false,guesses=[],sims=[];
    if(!result.total){
      const stems=words.map(stemW);
      if(stems.join(' ')!==words.join(' ')){
        const retry=runSearch(stems,R);
        if(retry.total){result=retry;words=stems;replaced=true;}
      }
      if(!result.total){
        guesses=guessVerses(WS.q,R);
        if(!guesses.length||words.length<=2){
          sims=similarWords(words.filter(w=>!runSearch([stemW(w)],[0,65]).total));
        }
      }
    }
    return {...result,words,replaced,guesses,sims};
  }
  return {runSearch,guessVerses,similarWords,find};
}
