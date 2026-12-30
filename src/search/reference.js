// 책 별칭의 등록 순서와 길이 우선 정렬은 같은 길이 후보의 우선순위에 영향을 준다.
function createReferenceSearch(BOOKS,englishNames,currentBible){
  const {norm,jamo,jdist,enNums,prepRef,sino,SINO}=BLSearchText;
  const VOICE_ALIASES = [];
  BOOKS.forEach((b,i)=>[b.kr||b.ko,b.ab,...b.al].forEach(a=>{ if(/[가-힣]/.test(a)) VOICE_ALIASES.push([norm(a),i]); }));
  // 영어로 적은 주소도 알아듣기 (John 3:16, 1 Cor 13, Psalm 23 …)
  BOOKS.forEach((b,i)=>[b.en,b.eng,englishNames&&englishNames[i]].forEach(a=>{ if(a && norm(a).length>1) VOICE_ALIASES.push([norm(a),i]); }));
  [['psalm',18],['songofsongs',21],['song',21],['jn',42],['jhn',42],['mt',39],['matt',39],['mk',40],['lk',41],['rom',44],['rev',65],['phil',49]].forEach(x=>VOICE_ALIASES.push(x));
  VOICE_ALIASES.sort((a,b)=>b[0].length-a[0].length);
  const FUZZ_AL=VOICE_ALIASES.filter(([a])=>a.length>=2&&(/[가-힣]/.test(a)?true:a.length>=4)).map(([a,i])=>[a,i,/[가-힣]/.test(a)?jamo(a):a]);
  const NUMAT=/^(\d|[영공일이삼사오육륙칠팔구십백]+(장|편|절|:|$))/;
  function fuzzyBook(s){            // 책 이름이 조금 틀려도 가장 가까운 책으로
    let best=null;
    for(let p=s.length;p>=1;p--){
      if(p<s.length && !NUMAT.test(s.slice(p))) continue;
      for(let st=0;st<=Math.min(2,p-2);st++){
        const seg=s.slice(st,p), sj=/[가-힣]/.test(seg)?jamo(seg):seg;
        for(const [a,i,aj] of FUZZ_AL){
          if(Math.abs(aj.length-sj.length)>3) continue;
          const d=jdist(sj,aj), sc=d/aj.length+st*0.05;
          if(d<=(aj.length<=6?(a===aj?1:0.5):Math.max(1.6,aj.length*0.3)) && sc<=0.3 && (!best||sc<best.sc||(sc===best.sc&&a.length>best.a.length))) best={i,sc,p,a};
        } }
    }
    return best;
  }
  function vCount(b,c){
    const BIBLE=currentBible();
    const ch=BIBLE&&BIBLE[b]&&BIBLE[b][c-1];
    return ch&&ch.length?ch[ch.length-1][0]:0;
  }
  function fixCV(b,c,v){          // 장 · 절이 없는 번호면 "316" → 3:16 처럼 나눠 보기
    const n=BOOKS[b].n;
    if(c>n && v==null){ const d=String(c);
      for(let k=1;k<d.length;k++){ const c2=+d.slice(0,k), v2=+d.slice(k); if(c2>=1&&c2<=n&&v2>=1&&(!currentBible()||v2<=vCount(b,c2))&&d[k]!=='0') return {c:c2,v:v2,ok:true}; } }
    const ok=c>=1&&c<=n&&(!v||!currentBible()||v<=vCount(b,c));
    return {c,v,ok};
  }
  function parseRef(raw){
    let s = prepRef(raw);
    let found=null, at=-1, fz=false;
    for(const [a,i] of VOICE_ALIASES){
      if(s.startsWith(a)){
        if(a.length===1 && !/^[\d]/.test(s.slice(1)) && !/^[일이삼사오육칠팔구십백]+(장|편|:)/.test(s.slice(1))) continue;
        found=[a,i]; at=0; break;
      }
    }
    if(!found){
      for(const [a,i] of VOICE_ALIASES){
        if(a.length<2) continue;
        const p=s.indexOf(a);
        if(p>=0 && (at<0||p<at)){ found=[a,i]; at=p; }
      }
    }
    let rest;
    if(found) rest=s.slice(at+found[0].length);
    else { const g=fuzzyBook(s); if(!g) return null; found=[g.a,g.i]; rest=s.slice(g.p); fz=true; }
    rest=rest.replace(SINO,m=>String(sino(m)));
    let c=null,v=null,m;
    if((m=rest.match(/^(\d+)(?:장|편)(?:(\d+)(?:절|$))?/))){ c=+m[1]; v=m[2]?+m[2]:null; }
    else if((m=rest.match(/^(\d+)[:.,](\d+)/))){ c=+m[1]; v=+m[2]; }
    else if((m=rest.match(/\d+/g))){ c=+m[0]; v=m[1]?+m[1]:null; }
    const f=fixCV(found[1], c||1, v);
    if(fz && !f.ok) return null;          // 추측한 책에 그 장이 없으면 책이 아니에요
    return {b:found[1], c:f.c, v:f.v, ok:f.ok, fz};
  }
  /* 음성 인식이 준 여러 후보 중 가장 그럴듯한 구절 주소 */
  function pickRef(alts){
    let best=null, br=9;
    for(const t of alts){ if(!t||!refLike(t)) continue; const r=parseRef(t); if(!r) continue;
      const rk=(r.ok?0:2)+(r.fz?1:0); if(rk<br){ br=rk; best=Object.assign(r,{t}); } }
    return best;
  }
  function refLike(q){ q=enNums(q); const n=norm(q); return /\d|[일이삼사오육칠팔구십백]\s*(장|편|절)|\d\s*(장|편|절)/.test(q) || VOICE_ALIASES.some(([a])=>a===n); }
  return {parseRef,refLike,pickRef,VOICE_ALIASES};
}
