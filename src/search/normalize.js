// 검색 전처리. 장절·본문·유사 검색은 각각 기존의 다른 정규화 규칙을 사용한다.
const BLSearchText = (() => {
  const norm = s => String(s).replace(/[\s.·_\-]/g,'').toLowerCase();
  const cleanQ=t=>String(t||'').replace(/(을|를)?\s*(찾아\s*줘|찾아\s*주세요|찾아|검색\s*해\s*줘|검색|찾기)\s*$/,'').replace(/^(search( for)?|find)\s+/i,'').trim();
  const PARTICLE=/(으로써|으로서|에게서|에서|에게|께서|으로|부터|까지|처럼|보다|이라|하셨으니|하셨다|하시니|합니다|했습니다|하시고|하시는|하신|하사|하는|하여|하고|하다|해요|이시니|이니|이요|을|를|이|가|은|는|에|의|도|과|와|로|만|요)$/;
  const stemW=w=>{ if(!/[가-힣]$/.test(w)) return w.replace(/(ing|ed|es|s)$/i,m=>w.length-m.length>=3?'':m); const x=w.replace(PARTICLE,''); return x.length>=2?x:w; };
  const flat=t=>String(t).toLowerCase().replace(/[\s.,;:!?'"“”‘’()\[\]·\-]/g,'');
  const SINO = /[영공일이삼사오육륙칠팔구십백]+/g;
  function sino(s){
    const d={영:0,공:0,일:1,이:2,삼:3,사:4,오:5,육:6,륙:6,칠:7,팔:8,구:9};
    let tot=0,cur=0;
    for(const ch of s){ if(ch in d) cur=d[ch]; else if(ch==='십'){tot+=(cur||1)*10;cur=0;} else if(ch==='백'){tot+=(cur||1)*100;cur=0;} }
    return tot+cur;
  }
  /* 소리가 비슷한 말도 알아듣기: 한글을 자모로 나눠 비교해요 (ㅂ/ㅍ, ㅐ/ㅔ, 받침 흐림은 조금만 다르게 봐요) */
  function jamo(t){ let o=''; for(const ch of t){ const c=ch.charCodeAt(0)-0xAC00;
    if(c>=0&&c<11172){ o+=String.fromCharCode(0x1100+Math.floor(c/588),0x1161+Math.floor(c%588/28)); const j=c%28; if(j) o+=String.fromCharCode(0x11A7+j); } else o+=ch; } return o; }
  const JG=(()=>{ const g={}; let n=1;
    [[0,1,15],[3,4,16],[7,8,17],[9,10],[12,13,14],[11,18],[2,5]].forEach(x=>{x.forEach(k=>g[0x1100+k]=n);n++;});
    [[1,3,5,7,10,11,15],[4,8],[6,12],[13,18],[19,20],[0,2]].forEach(x=>{x.forEach(k=>g[0x1161+k]=n);n++;});
    return g; })();
  const jFin=c=>c>=0x11A8&&c<=0x11C2, jSoft=c=>jFin(c)||c===0x110B;
  function jdist(a,b){            // 자모 편집 거리 (비슷한 소리는 싸게)
    const A=[...a].map(x=>x.charCodeAt(0)), B=[...b].map(x=>x.charCodeAt(0)), m=A.length, n=B.length;
    let prev=new Array(n+1), cur=new Array(n+1); prev[0]=0;
    for(let j=1;j<=n;j++) prev[j]=prev[j-1]+(jSoft(B[j-1])?0.5:1);
    for(let i=1;i<=m;i++){ const x=A[i-1], dx=jSoft(x)?0.5:1; cur[0]=prev[0]+dx;
      for(let j=1;j<=n;j++){ const y=B[j-1];
        const sub= x===y?0 : (JG[x]&&JG[x]===JG[y])?0.4 : (jFin(x)&&jFin(y))||(jSoft(x)&&jSoft(y))?0.5 : 1;
        cur[j]=Math.min(prev[j-1]+sub, prev[j]+dx, cur[j-1]+(jSoft(y)?0.5:1)); }
      [prev,cur]=[cur,prev]; }
    return prev[n]; }
  // 영어 숫자 말: "three sixteen" → 3 16, "one hundred nineteen" → 119, "first John" → 1 John
  const EN_NUM=(()=>{ const m={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,first:1,second:2,third:3};
    ['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'].forEach((w,i)=>m[w]=(i+2)*10); return m; })();
  function enNums(t){
    if(!/[a-z]/i.test(t)) return t;
    t=String(t).replace(/\bverses?\b/gi,':').replace(/\b(chapter|psalms? number)\b/gi,' ');
    const out=[]; let cur=null; const flush=()=>{ if(cur!==null){ out.push(String(cur)); cur=null; } };
    for(const w of t.split(/\s+/)){ const k=w.toLowerCase().replace(/[^a-z]/g,'');
      if(k==='hundred'){ cur=(cur||1)*100; continue; }
      if(k==='and'&&cur!==null&&cur>=100&&cur%100===0) continue;
      if(k in EN_NUM && w.length){ const v=EN_NUM[k];
        if(cur!==null && ((cur>=20&&cur%10===0&&cur%100!==0&&v<10) || (cur>=100&&cur%100===0&&v<100))) cur+=v; else { flush(); cur=v; } continue; }
      flush(); out.push(w); }
    flush(); return out.join(' ');
  }
  function prepRef(raw){
    let t=enNums(String(raw)).replace(/(\d)\s*[,.]?\s+(\d)/g,'$1:$2');      // "3 16" → 3:16
    return norm(t).replace(/구절|성경|말씀|열어줘|보여줘|찾아줘|읽어줘|열어|보여|찾아|부터|까지|이요$|요$/g,'')
      .replace(/^(그|저|음|어)+(?=[가-힣])/,'').replace(/([123])서/g,(m,d)=>['','일','이','삼'][d]+'서');
  }
  return Object.freeze({norm,cleanQ,stemW,flat,jamo,jFin,jdist,enNums,prepRef,sino,SINO});
})();
