// 현재 번역본에서 유사 문장과 낱말 후보를 계산한다. 정렬과 후보 수는 이전 규칙을 따른다.
function createSimilaritySearch(currentBible){
  const {flat,stemW,jamo,jFin,jdist}=BLSearchText;
  let FLAT=null, FLATB=null, VOCAB=null;
  function flatBible(){ const BIBLE=currentBible(); if(FLATB===BIBLE) return FLAT; FLAT=[]; VOCAB=null; FLATB=BIBLE;
    BIBLE.forEach((bk,b)=>(bk||[]).forEach((ch,ci)=>(ch||[]).forEach(([v,t])=>FLAT.push([b,ci+1,v,t,flat(t)])))); return FLAT; }
  function guessVerses(q,R){         // 말한 문장과 가장 비슷한 구절 (두 글자 조각이 얼마나 겹치는지)
    const f=flat(q); if(f.length<4) return [];
    const G=[...new Set(Array.from({length:f.length-1},(_,i)=>f.slice(i,i+2)))];
    const res=[];
    for(const [b,c,v,t,ft] of flatBible()){ if(b<R[0]||b>R[1]) continue; let hit=0; for(const g of G) if(ft.includes(g)) hit++;
      const sc=hit/G.length; if(sc>=0.6&&hit>=3) res.push([b,c,v,t,sc]); }
    return res.sort((a,b)=>b[4]-a[4]).slice(0,30);
  }
  function similarWords(words){      // 소리 · 글자가 비슷한 낱말 (예: 사량 → 사랑)
    if(!VOCAB){ flatBible(); const m=new Map(); for(const x of FLAT) for(const w of String(x[3]).toLowerCase().split(/[\s.,;:!?'"“”‘’()\[\]·]+/)) if(w.length>=2) m.set(w,(m.get(w)||0)+1);
      VOCAB=[...m].map(([w,n])=>[w,n,/[가-힣]/.test(w)?jamo(w):w]); }
    const out=[];
    for(const q of words){ const sq=stemW(q), qj=/[가-힣]/.test(sq)?jamo(sq):sq; if(qj.length<2) continue; const c=[];
      for(const [w,n,wj] of VOCAB){ const pj=wj.slice(0,qj.length+1);
        if(Math.abs(pj.length-qj.length)>2||w===q) continue; const d=jdist(qj,pj.length>qj.length&&!jFin(pj.charCodeAt(pj.length-1))?pj.slice(0,qj.length):pj);
        if(d>0&&d<=Math.max(1,qj.length*0.34)) c.push([stemW(w),d,n]); }
      const seen=new Set(); c.sort((a,b)=>a[1]-b[1]||b[2]-a[2]).forEach(([w])=>{ if(!seen.has(w)&&w!==sq&&seen.size<6){ seen.add(w); out.push(w); } }); }
    return [...new Set(out)].slice(0,8);
  }
  return {guessVerses,similarWords};
}
