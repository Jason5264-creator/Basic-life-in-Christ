/* 📥 주석 파일 가져오기: e-Sword(.cmtx) · MySword(.cmt.mybible) · MyBible(.commentaries.SQLite3) · theWord(.cmt.twm)
   가져온 주석은 이 폰에만 저장하고, 📚 주석 창 맨 위 메뉴에서 골라 봐요. */
const cmtList=()=>LS.get('mv-cmts',[]);
const myCmt=()=>LS.get('mv-mycmt',[]);
const mySave=L=>LS.set('mv-mycmt',L);
const MYB_IDX=new Map(MYB_NUM.map((n,i)=>[n,i]));
/* 주석 속 성경 구절 링크: 글 안에 \u0001책.장.절.끝절\u0002보이는 글자\u0003 표시로 남겨 두었다가 화면에서 누를 수 있는 링크로 바꿔요 (책은 0부터) */
const VRM=(b,c,v,v2,lab)=>(b>=0&&b<66&&c>0)?`\u0001${b}.${c}.${v||0}.${v2||0}\u0002${lab}\u0003`:lab;
function twRef(url,lab){ const m=String(url).match(/id=(\d+)\.(\d+)\.(\d+)(?:-(?:(\d+)\.(\d+)\.)?(\d+))?/); if(!m) return lab;
  const v2=m[6]&&(!m[4]||(+m[4]===+m[1]&&+m[5]===+m[2]))?+m[6]:0; return VRM(+m[1]-1,+m[2],+m[3],v2,lab); }
function htmlToText(t){ t=String(t||'');
  t=t.replace(/<(script|style)[\s\S]*?<\/\1>/gi,'');
  // MyBible <a href="B:500 3:16">, MySword <a href="#b43.3.16">
  t=t.replace(/<a\s[^>]*href\s*=\s*["']?(?:B:(\d+)\s+(\d+):(\d+)(?:-(\d+))?|#b(\d+)\.(\d+)\.(\d+)(?:-(\d+))?)[^>]*>([\s\S]*?)<\/a>/gi,(m,mb,mc,mv,mz,sb,sc,sv,sz,lab)=>{
    const L=lab.replace(/<[^>]*>/g,''); if(mb!=null){ const b=MYB_IDX.get(+mb); return b===undefined?L:VRM(b,+mc,+mv,+mz||0,L); } return VRM(+sb-1,+sc,+sv,+sz||0,L); });
  t=t.replace(/<\s*(br|\/p|\/div|\/li|\/h\d|\/tr)\s*\/?>/gi,'\n').replace(/<\s*li[^>]*>/gi,'• ').replace(/<[^>]*>/g,'');
  return deEnt(t).replace(/\r\n?/g,'\n').replace(/[ \t\u00a0]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim(); }
function rtfGroupEnd(t,i){ let d=0; for(;i<t.length;i++){ const ch=t[i]; if(ch==='\\'){ i++; continue; } if(ch==='{') d++; else if(ch==='}'){ d--; if(!d) return i; } } return t.length-1; }
/* 옛 방식(ANSI) 글자: 한국어(CP949) 바이트이면 한국어로, 아니면 원래 코드페이지로 */
function ansiText(b,dec,kor,latin){ if(!b.length) return '';
  if(b.some(x=>x>=0x80)){ try{ const k=new TextDecoder('euc-kr',{fatal:true}).decode(b), na=k.replace(/[\x00-\x7f]/g,''), h=(na.match(/[가-힣]/g)||[]).length;
    if(h&&(kor||(!latin||h>=2)&&h>=na.length*0.6)) return k; }catch(e){} }
  if(/euc-kr/i.test(dec.encoding)){ try{ return new TextDecoder('euc-kr',{fatal:true}).decode(b); }catch(e){ return new TextDecoder('windows-1252').decode(b); } }   // 한국어로 안 읽히면 � 대신 서양 글자로
  return dec.decode(b); }
/* 옛 영한사전 발음 기호: 비슷한 모양 글자(∂ ∫ ğ ö …)로 적힌 것을 국제 발음 기호로 — [ ] 안, ∂ · ǽ · ∫ · ö: 처럼 이 방식의 표시가 있고 진짜 그리스어 글자는 없는 곳만 */
const IPA_FIX=[[/:á/g,'(ː)'],[/:/g,'ː'],[/á/g,':'],[/∂/g,'ə'],[/∫/g,'ʃ'],[/ğ/g,'ʒ'],[/δ/g,'ð'],[/Λ/g,'ʌ'],[/έ/g,'ɛ́'],[/ε/g,'ɛ'],[/ö/g,'ɔ'],[/¡/g,'ɔ̀'],[/ά/g,'á'],[/¯/g,'ì']];
function ipaFix(s){ return s.replace(/\[[^\[\]\n]{1,200}\]/g,m=>!/[\u0370-\u039a\u039c-\u03ab\u03ae-\u03b3\u03b6\u03b7\u03b9-\u03ff\u1f00-\u1fff]/.test(m)&&/[∂ǽ∫άέğ¡]|öŋ|ŋö|ö.*[:|àèìòùáéíóú]|[:|àèìòùáéíóú].*ö|öi|^\[F\. .*ö|[a-zːáéíóúàèìòù]Λ|Λ[a-zŋ]|[a-zː]δ|δ[a-zəː]/.test(m)?IPA_FIX.reduce((x,[a,b])=>x.replace(a,b),m):m); }
function rtfToText(t){ t=String(t||''); if(!/^\s*\{?\\rtf|\\[a-z]+\d*[ \\{}]/.test(t)) return htmlToText(t);
  const cp=(t.match(/\\ansicpg(\d+)/)||[])[1], enc=cp==='949'?'euc-kr':cp==='936'?'gbk':cp==='932'?'shift_jis':cp==='1251'?'windows-1251':'windows-1252';
  let dec; try{ dec=new TextDecoder(enc); }catch(e){ dec=new TextDecoder('windows-1252'); }
  const FCS={}; for(const m of t.matchAll(/\{\\f(\d+)[^{};]*?\\fcharset(\d+)/g)) FCS[m[1]]=+m[2];   // 글꼴 번호 → 문자 집합(0 서양 · 129 한국어)
  const deff=(t.match(/\\deff(\d+)/)||[])[1];
  // 하이퍼링크 {\field{\*\fldinst HYPERLINK "tw://bible.*?id=43.3.16"}{\fldrslt 요 3:16}} → 구절 표시
  for(let k=0,i;(i=t.indexOf('{\\field',k))>=0;){ const e=rtfGroupEnd(t,i), g=t.slice(i,e+1), u=(g.match(/HYPERLINK\s+"([^"]*)"/)||[])[1]||'';
    const r=g.indexOf('{\\fldrslt'), lab=r>=0?g.slice(r+9,rtfGroupEnd(g,r)):'';
    const rep=/tw:\/\/bible|id=\d+\.\d+\.\d+/.test(u)?twRef(u,'{'+lab+'}'):'{'+lab+'}'; t=t.slice(0,i)+rep+t.slice(e+1); k=i+rep.length; }
  t=t.replace(/\{\\\*[^{}]*\}/g,'').replace(/\{\\colortbl[^{}]*\}/g,'').replace(/\{\\(fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\s*\}/g,'');
  // \uN 유니코드 글자 뒤에는 대체 글자가 \ucN 개(기본 1) 붙어요 — 한국어는 보통 \uc2라 2바이트를 건너뛰어야 해요
  { let o='', uc=1, i=0; const re=/\\uc(\d+) ?|\\u(-?\d+) ?/g; let m;
    while((m=re.exec(t))){ o+=t.slice(i,m.index); i=re.lastIndex;
      if(m[1]!=null){ uc=+m[1]; continue; }
      const n=+m[2]; o+=String.fromCharCode(n<0?n+65536:n);
      for(let k=0;k<uc&&i<t.length;k++){ if(t.startsWith("\\'",i)) i+=4; else if(t[i]==='\\'||t[i]==='{'||t[i]==='}') break; else i++; }
      re.lastIndex=i; }
    t=o+t.slice(i); }
  const kor=/\\fcharset129|\\lang1042/.test(t);
  { const W=new TextDecoder('windows-1252'), K=new TextDecoder('euc-kr'), st=[]; let f=deff;   // 지금 글꼴을 따라가며 \'xx 글자를 그 글꼴의 문자 집합으로
    t=t.replace(/\\[\\{}]|[{}]|\\plain\b|\\f(\d+)(?![a-z])|((?:\\'[0-9a-f]{2})+)/gi,(m,fn,hx)=>{
      if(m==='{') st.push(f); else if(m==='}') f=st.length?st.pop():f; else if(fn!=null) f=fn; else if(/^\\plain/i.test(m)) f=deff;
      else if(hx){ const cs=FCS[f], b=new Uint8Array(hx.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)));
        return cs===0?ansiText(b,W,false,true):cs===129?ansiText(b,K,true):ansiText(b,dec,kor); }
      return m; }); }
  t=t.replace(/\\(par|line)\b ?/g,'\n').replace(/\\tab\b ?/g,' ').replace(/\\[a-zA-Z]+-?\d* ?/g,'').replace(/\\([{}\\])/g,'$1').replace(/[{}]/g,'');
  return ipaFix(htmlToText(t.replace(/</g,'&lt;').replace(/>/g,'&gt;'))); }
/* theWord 편집기(TRichView) 형식: 항목 머리줄 "글꼴 줄수 문단 옵션 방식 꼬리표" 다음에 글자(옵션 8이면 UTF-16, 줄 끝 U+2029) */
function rvfToText(u){
  const s=new TextDecoder('latin1').decode(u), H=/(?:\r\n|\) |^)(-?\d+) (\d+) (-?\d+) (\d+) (\d+) (\d+|"[^"\r\n]*")\r\n/g, d16=new TextDecoder('utf-16le'), d8=new TextDecoder('windows-1252');
  let out='', m;
  while((m=H.exec(s))){ const st=+m[1], n=+m[2], opt=+m[4], tag=m[6]; let p=m.index+m[0].length;
    if(st<0||!n){ H.lastIndex=p-2; continue; }
    const lines=[];
    for(let k=0;k<n;k++){
      if(opt&8){ let q=p; while(q+1<u.length&&!(u[q]===0x29&&u[q+1]===0x20)) q+=2; lines.push(d16.decode(u.subarray(p,q))); p=q+2; }
      else { let q=s.indexOf('\r\n',p); if(q<0) q=s.length; const b=u.subarray(p,q); let x; try{ x=new TextDecoder('utf-8',{fatal:true}).decode(b); }catch(e){ x=ansiText(b,d8,false); } lines.push(x); p=q+2; } }
    let txt=lines.join('\n'); if(tag[0]==='"'&&/tw:\/\/bible/.test(tag)) txt=twRef(tag,txt);
    out+=((opt&1)?'':'\n')+txt; H.lastIndex=p-2; }
  return out.replace(/[ \t\u00a0]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim(); }
/* 압축 풀기 도구(fflate, MIT) — 주석을 가져올 때만 불러요. 한 항목씩 바로(동기) 풀어서 수만 개도 빨라요 */
let FFP=null, FF=null;
function loadFflate(){ if(FFP) return FFP; FFP=new Promise(ok=>{ const s=document.createElement('script'); s.src='lib/fflate.js'; s.onload=()=>{ FF=window.fflate||null; ok(FF); }; s.onerror=()=>{ FFP=null; ok(null); }; document.head.appendChild(s); }); return FFP; }
function blobText(x,depth){                        // theWord: 압축 · 편집기 형식이면 풀어서 글자로
  if(x==null) return ''; if(typeof x==='string') return x;
  const u=x instanceof Uint8Array?x:new Uint8Array(x); if(!u.length) return '';
  const unz=(b,f)=>{ if(!FF) return null; try{ const o=FF[f](b); return o&&o.length?o:null; }catch(e){ return null; } };
  if(!depth&&u[0]===0x78&&(u[0]*256+u[1])%31===0){ const o=unz(u,'unzlibSync'); if(o) return blobText(o,1); }
  if(!depth&&u[0]===0x1F&&u[1]===0x8B){ const o=unz(u,'gunzipSync'); if(o) return blobText(o,1); }
  const head=new TextDecoder('latin1').decode(u.subarray(0,64));
  if(/^-8 \d+ \d+\r\n|rvsDyna/.test(head)) return {rvf:rvfToText(u)};
  // 머리 없는 deflate 압축이면 풀어요(보통 글자는 첫 바이트에서 풀기에 실패해요). 풀린 것이 글자이고 원래보다 길 때만 써요. 그래도 이진이면 잠긴(암호) 내용
  const raw=b=>{ const o=unz(b,'inflateSync'); return o&&o.length>=b.length*0.8&&!isBinary(o)?o:null; };
  if(!depth&&u.length>=8&&!/^\s*[{<]/.test(head)){ const o=raw(u); if(o) return blobText(o,1); }
  if(isBinary(u)){
    if(!depth&&u.length>2){ const o=raw(u.subarray(2)); if(o) return blobText(o,1); }
    return {bad:1}; }
  return decodeBuffer(u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength)); }
/* 글자가 아닌 이진 자료인지: UTF-16(0 바이트가 짝/홀 한쪽에 몰림)이 아니면서 제어 문자가 많으면 */
function isBinary(u){ const n=Math.min(u.length,4096); if(n<16) return false; let c=0,z0=0,z1=0;
  for(let i=0;i<n;i++){ const b=u[i]; if(b===0) (i&1?z1++:z0++); else if(b<9||(b>13&&b<32)) c++; }
  if((z0>n/8||z1>n/8)&&Math.abs(z0-z1)>n/8) return false;
  return (c+z0+z1)/n>0.04; }
async function parseCommentary(buf){
  const SQL=await loadSql(); let db;
  try{ db=new SQL.Database(new Uint8Array(buf)); db.exec('SELECT 1 FROM sqlite_master LIMIT 1'); }
  catch(e){ throw new Error(TT('잠긴(암호가 걸린) 모듈이거나 주석 모듈이 아니에요. 무료로 공개된 잠기지 않은 모듈만 읽을 수 있어요.','This module is locked (encrypted) or not a commentary module. Only free, unlocked modules can be read.')); }
  try{
    const q=sql=>{ try{ const r=db.exec(sql); return r[0]?r[0].values:[]; }catch(e){ return []; } };
    const tabs=q("SELECT name FROM sqlite_master WHERE type='table'").map(r=>String(r[0]));
    const has=n=>tabs.find(t=>t.toLowerCase()===n);
    const books=BOOKS.map(()=>[]), intro=BOOKS.map(()=>'');
    let n=0, fmt='', title='';
    const add=(b,c1,v1,c2,v2,t)=>{ if(!(b>=0&&b<66)||!t) return; c1=+c1||0; v1=+v1||0; c2=+c2||c1; v2=+v2||(c2===c1?v1:999); if(c1<1) return; books[b].push([c1,v1,c2,v2,t]); n++; };
    const meta=(tab)=>{ const r=db.exec(`SELECT * FROM "${tab}" LIMIT 1`)[0]; if(!r) return {}; return Object.fromEntries(r.columns.map((c,i)=>[c.toLowerCase(),r.values[0][i]])); };
    if(has('commentaries')){                                   // MyBible
      fmt='MyBible';
      for(const [bn,c1,v1,c2,v2,t] of q('SELECT book_number,chapter_number_from,verse_number_from,chapter_number_to,verse_number_to,text FROM commentaries')){ const b=MYB_IDX.get(+bn); add(b===undefined?-1:b,c1,v1,c2,v2,htmlToText(t)); }
      if(has('info')){ const info=Object.fromEntries(q('SELECT name,value FROM info').map(r=>[String(r[0]).toLowerCase(),r[1]])); title=info.description||''; }
    } else if(has('commentary')){                              // MySword
      fmt='MySword'; const cols=sqlCols(db,has('commentary')).map(x=>x.toLowerCase());
      const c2=cols.includes('tochapter')?'tochapter':'chapter';
      for(const [b,c,fv,tc,tv,t] of q(`SELECT book,chapter,fromverse,${c2},toverse,data FROM commentary`)) add(+b-1,c,fv,tc,tv,htmlToText(t));
      if(has('details')){ const o=meta(has('details')); title=o.title||o.abbreviation||o.description||''; }
    } else if(has('verses')&&sqlCols(db,has('verses')).some(c=>/chapterbegin/i.test(c))){   // e-Sword
      fmt='e-Sword';
      for(const [b,c1,v1,c2,v2,t] of q('SELECT Book,ChapterBegin,VerseBegin,ChapterEnd,VerseEnd,Comments FROM Verses')) add(+b-1,c1,v1,c2,v2,rtfToText(t));
      if(has('chapters')) for(const [b,c,t] of q('SELECT Book,Chapter,Comments FROM Chapters')) add(+b-1,c,0,c,0,rtfToText(t));
      if(has('books')) for(const [b,t] of q('SELECT Book,Comments FROM Books')){ const x=rtfToText(t); if(+b>=1&&+b<=66&&x) intro[+b-1]=x; }
      if(has('details')){ const o=meta(has('details')); title=o.title||o.abbreviation||o.description||''; }
    } else if(has('bible_refs')&&has('content')){              // theWord
      fmt='theWord';
      const ccols=sqlCols(db,has('content')).map(x=>x.toLowerCase()), rcols=sqlCols(db,has('bible_refs')).map(x=>x.toLowerCase());
      // 글자 칸에 다른 형식이 든 경우가 있어 바이트 그대로 꺼내요
      let bad=0, good=0;
      const txt=t=>t&&t.bad?(bad++,''):typeof t==='object'?t.rvf:rtfToText(t), body=new Map();
      await loadFflate(); let k=0;
      for(const r of q(`SELECT topic_id,${ccols.includes('data')?'CAST(data AS BLOB)':'NULL'},${ccols.includes('data2')?'CAST(data2 AS BLOB)':'NULL'} FROM content`)){ if(++k%3000===0){ cmtProg(TT(`주석을 읽는 중… ${k.toLocaleString()}개`,`Reading the commentary… ${k.toLocaleString()}`)); await new Promise(r=>setTimeout(r)); } let t=txt(blobText(r[1])); if(!String(t).trim()) t=txt(blobText(r[2])); if(String(t).trim()) good++; body.set(+r[0],t); }
      if(!good&&bad) throw new Error(TT('이 theWord 주석은 잠긴(암호가 걸린 유료) 모듈이라 글자를 읽을 수 없어요. 무료로 공개된 잠기지 않은 모듈만 읽을 수 있어요.','This theWord commentary is a locked (encrypted, paid) module, so its text can’t be read. Only free, unlocked modules can be read.'));
      const fv=rcols.includes('fvi')?'fvi':rcols.includes('vi')?'vi':'NULL', tv=rcols.includes('tvi')?'tvi':fv;
      for(const [tid,bi,ci,a,z] of q(`SELECT topic_id,bi,ci,${fv},${tv} FROM bible_refs`)) add(+bi-1,ci,a,ci,z,body.get(+tid)||'');
      if(has('config')){ const cf=Object.fromEntries(q('SELECT name,value FROM config').map(r=>[String(r[0]).toLowerCase(),r[1]])); title=cf['title']||cf['short.title']||cf['abbrev']||''; }
    } else if(findVerseTable(db,tabs)){                                     // 베들레헴 성경 주석(.cdb): Bible(book, chapter, verse, btext) — HTML
      fmt=TT('베들레헴','Bethlehem'); const vt=findVerseTable(db,tabs); let k=0;
      for(const [b,c,v,t] of q(`SELECT "${vt.b}","${vt.c}","${vt.v}","${vt.x}" FROM "${vt.t}" ORDER BY "${vt.b}","${vt.c}","${vt.v}"`)){
        if(!title&&+b===1&&+c===1){ const m=String(t||'').match(/^\s*<b>([^<]{2,40})<\/b>\s*<br>/i); if(m) title=m[1]; }
        add(+b-1,c,v,c,v,htmlToText(t));
        if(++k%4000===0){ cmtProg(TT(`주석을 읽는 중… ${k.toLocaleString()}개`,`Reading the commentary… ${k.toLocaleString()}`)); await new Promise(r=>setTimeout(r,0)); } }
    } else throw new Error(TT('이 파일에서 주석을 찾지 못했어요. e-Sword(.cmtx) · MySword(.cmt.mybible) · MyBible(.commentaries.SQLite3) · theWord(.cmt.twm) · 베들레헴(.cdb) 주석 파일인지 확인해 주세요.','No commentary found in this file. Please use an e-Sword (.cmtx), MySword (.cmt.mybible), MyBible (.commentaries.SQLite3), theWord (.cmt.twm) or Bethlehem (.cdb) commentary.'));
    books.forEach(L=>L.sort((x,y)=>x[0]-y[0]||x[1]-y[1]));
    return {books,intro,count:n,fmt,title:tidy(String(title||'')).slice(0,60)};
  } finally { db.close(); }
}
/* 가져오는 동안 · 실패했을 때 주석 카드 안에 계속 보여 줘요 (알림은 몇 초 뒤 사라지니까) */
function cmtProg(msg,kind){ toast(msg,kind==='err'?9000:8000); const el=$('#cmtStat'); if(el){ el.textContent=msg; el.className='note cmtstat'+(kind?' '+kind:''); el.hidden=!msg; } }
async function importCommentary(file){
  if(await fbRestore(file).catch(()=>false)) return;
  const en=HUB.en; cmtProg(TT(`주석 파일을 읽는 중… (${file.name}, ${(file.size/1048576).toFixed(1)}MB)`,`Reading the commentary… (${file.name}, ${(file.size/1048576).toFixed(1)} MB)`));
  try{
    let name=file.name, buf, u;
    try{ buf=await file.arrayBuffer(); }catch(e){ throw new Error(TT('폰에서 파일을 열지 못했어요. 파일을 "내 파일 · 다운로드" 폴더에 내려받은 뒤 거기서 골라 주세요.','Couldn’t open the file on this phone. Download it to your Downloads folder first and pick it from there.')); }
    u=new Uint8Array(buf.slice(0,4));
    if(u[0]===0x50&&u[1]===0x4B){ const z=await unzipFirst(buf); name=z.name; buf=z.buf; u=new Uint8Array(buf.slice(0,4)); }
    if(u[0]===0x1F&&u[1]===0x8B){ buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); name=name.replace(/\.gz$/i,''); }
    if(new TextDecoder().decode(new Uint8Array(buf.slice(0,15)))!=='SQLite format 3') throw new Error(TT('주석 모듈 파일이 아니거나 잠긴 파일이에요. e-Sword(.cmtx) · MySword(.cmt.mybible) · MyBible(.commentaries.SQLite3) · theWord(.cmt.twm) · 베들레헴(.cdb) 파일을 골라 주세요.','Not a commentary module, or it is locked. Please choose an e-Sword (.cmtx), MySword (.cmt.mybible), MyBible (.commentaries.SQLite3), theWord (.cmt.twm) or Bethlehem (.cdb) file.'));
    const r=await parseCommentary(buf);
    if(!r.count) throw new Error(TT('주석 내용을 찾지 못했어요.','No commentary entries were found.'));
    const id='c'+Date.now().toString(36), nm=r.title||name.replace(/\.(cdb|cmtx|cmt\.mybible|mybible|commentaries\.sqlite3|sqlite3|cmt\.twm|twm|zip|gz)$/i,'');
    for(let b=0;b<66;b++) if(r.books[b].length||r.intro[b]) await idbSet(`cmt:${id}:${b}`,{e:r.books[b],i:r.intro[b]});
    const L=cmtList(); L.push({id,name:nm,fmt:r.fmt,count:r.count,books:r.books.map((x,i)=>x.length||r.intro[i]?1:0).join('')}); LS.set('mv-cmts',L); LS.set('mv-cmtsel',id);
    cmtCard(); cmtProg(TT(`✅ 주석을 가져왔어요: ${nm} (${r.count.toLocaleString()}개 해설)`,`✅ Commentary added: ${nm} (${r.count.toLocaleString()} notes)`),'ok');
  }catch(e){ cmtProg('⚠️ '+TT('가져오지 못했어요: ','Import failed: ')+(e&&e.message||e),'err'); }
}
function cmtCard(){
  const el=$('#cmtCard'); if(!el) return; const L=cmtList();
  el.innerHTML=`<h3>${TT('📚 주석','📚 Commentaries')}</h3>
    ${cmtAll().map(x=>{ if(x.id==='my'){ const n=myCmt().length; return `<div class="cmtrow"><span>${TT('✍️ 내 주석','✍️ My notes')}<small>${TT(`내가 쓴 해설 ${n}개 · 백업에 들어감`,`${n} notes I wrote · in backups`)}</small></span>${n?`<button data-myexp>${TT('📤 내보내기','📤 Export')}</button>`:''}</div>`; } if(x.id==='mh') return `<div class="cmtrow"><span>${TT('매튜 헨리 주석 (간추린 주석)','Matthew Henry (Concise)')}<small>${TT('앱에 들어 있음 · 영어','built in · English')}</small></span></div>`; const c=L.find(y=>y.id===x.id); return `<div class="cmtrow"><span>${esc(c.name)}<small>${esc(c.fmt)} · ${TT(`해설 ${c.count.toLocaleString()}개`,`${c.count.toLocaleString()} notes`)}</small></span><button data-cmtdel="${c.id}">${TT('삭제','Delete')}</button></div>`; }).join('')}
    <label class="big ghost" style="cursor:pointer;margin-top:10px">${TT('📥 주석 파일 가져오기 (e-Sword · MySword · MyBible · theWord · 베들레헴)','📥 Import a commentary (e-Sword · MySword · MyBible · theWord · Bethlehem)')}<input type="file" id="cmtFile" hidden></label>
    ${L.length?fbBtn('cmt'):''}
    <p id="cmtStat" class="note cmtstat" hidden></p>
    <p class="note">${TT('e-Sword(.cmtx), MySword(.cmt.mybible), MyBible(.commentaries.SQLite3), theWord(.cmt.twm), 베들레헴 성경(.cdb) 주석 파일과 그 .zip을 고를 수 있어요. 가져온 주석은 이 폰에만 저장되고, 구절을 고른 뒤 <b>📚 주석</b>을 누르면 창 맨 위 메뉴에서 골라 볼 수 있어요. 잠긴(유료) 모듈은 읽을 수 없고, 저작권이 있는 주석은 개인 공부용으로만 써 주세요. 백업 파일에는 들어가지 않으니 원래 파일을 잘 보관해 주세요.','Choose e-Sword (.cmtx), MySword (.cmt.mybible), MyBible (.commentaries.SQLite3), theWord (.cmt.twm) or Bethlehem Bible (.cdb) commentary files, or a .zip of one. Imported commentaries stay on this phone and can be picked from the menu at the top of the window when you select a verse and tap <b>📚 Notes</b>. Locked (paid) modules can’t be read; use copyrighted commentaries for personal study only. They are not included in backups, so keep the original file.')}</p>`;
  $('#cmtFile').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) importCommentary(f); };
}
$('#vSet').addEventListener('click',async e=>{
  if(e.target.closest('[data-myexp]')){ myExport(); return; }
  const d=e.target.closest('[data-cmtdel]'); if(!d) return;
  const L=cmtList(), c=L.find(x=>x.id===d.dataset.cmtdel); if(!c) return;
  if(!confirm(TT(`"${c.name}" 주석을 지울까요?`,`Delete the commentary "${c.name}"?`))) return;
  for(let b=0;b<66;b++) await idbDel(`cmt:${c.id}:${b}`).catch(()=>{});
  LS.set('mv-cmts',L.filter(x=>x.id!==c.id)); cmtCard(); toast(TT('주석을 지웠어요','Commentary deleted'));
});
cmtCard();

/* 📚 매튜 헨리 주석 (간추린 주석 · Concise, 공개 자료 CC0) — 고른 구절이 든 해설로 바로 가요 */
const MH={};
let MHS=null;
async function mhGet(b){
  if(MH[b]) return MH[b];
  let v=await idbGet('mhc:'+b).catch(()=>null);
  if(!v){ const r=await fetch('bible/mhc/'+b+'.json.gz'); if(!r.ok) throw new Error('HTTP '+r.status);
    v=JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); idbSet('mhc:'+b,v).catch(()=>{}); }
  return MH[b]=v; }
async function openMhPick(keys){
  const SK=sortKeys(keys), [b,c,v]=SK[0].split('.').map(Number), en=HUB.en;
  const v2=SK.map(k=>k.split('.').map(Number)).filter(x=>x[0]===b&&x[1]===c).reduce((m,x)=>Math.max(m,x[2]),v);
  const sel=LS.get('mv-cmtsel','mh');
  MHS={b,c,v,v2,src:sel==='mh'||sel==='my'||cmtList().some(x=>x.id===sel)?sel:'mh'};
  mhTitle();
  $('#mhPickBody').innerHTML=`<p class="note">${en?'Loading the commentary… (first time only, internet needed)':'주석을 받는 중이에요… (처음 한 번만, 인터넷 필요)'}</p>`;
  $('#mhPick').classList.remove('hidden'); history.pushState({vmh:1},'');
  if(MHS.src==='my'){ myRender(true); return; }
  if(MHS.src!=='mh'){ await cmtRender(true); return; }
  try{ await mhGet(b); }catch(e){ $('#mhPickBody').innerHTML=`<p class="note">${en?'Couldn’t load the commentary. Check the internet and try again.':'주석을 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'}<br><small>${esc(e.message)}</small></p>`; return; }
  mhRender(true);
}
function mhRender(jump){
  const {b,c,v}=MHS, en=HUB.en, d=MH[b], ch=d.c[c-1], name=en?BOOKS[b].eng:BOOKS[b].ko, unit=en?'':(b===18?'편':'장');
  const p=t=>`<p>${vrAuto(t)}</p>`;
  let h=cmtTabs()+`<div class="mhnav"><button data-mhc="${c-1}" ${c>1?'':'disabled'}>‹</button><b>${esc(name)} ${c}${unit}</b><button data-mhc="${c+1}" ${c<d.c.length?'':'disabled'}>›</button></div>${myWrBtn()}
    <p class="note" style="margin:0 2px 8px">${en?'Matthew Henry’s Concise Commentary (1706). Verses with your selection are highlighted.':'매튜 헨리(1662–1714)의 간추린 주석이에요. <b>영어 원문</b>이에요. 고른 구절이 든 해설은 테두리로 보여 줘요.'}</p>`;
  if(d.i&&d.i.length) h+=`<details class="mhin"><summary>${en?'About this book':'이 책 소개'}</summary>${d.i.map(p).join('')}</details>`;
  if(!ch){ h+=`<p class="note">${en?'No commentary for this chapter.':'이 장은 주석이 없어요.'}</p>`; }
  else{
    if(ch[0].length) h+=`<ol class="mhol">${ch[0].map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`;
    let hit=ch[1].findIndex(([a,z])=>v>=a&&v<=z); if(v&&hit<0) ch[1].forEach(([a],i)=>{ if(a<=v) hit=i; });   // 묶음 사이 구절이면 바로 앞 해설
    ch[1].forEach(([a,z,ps],i)=>{ const on=v&&i===hit;
      h+=`<div class="mhs${on?' on':''}" data-mhi="${i}"><h5>${en?(a===z?'Verse '+a:'Verses '+a+'–'+z):(a===z?a+'절':a+'–'+z+'절')}</h5>${ps.map(p).join('')}</div>`; });
  }
  h+=`<p class="note" style="margin-top:14px;font-size:12px">${en?'Text: Matthew Henry’s Concise Commentary, public domain (Markdown edition by lyteword, CC0).':'자료: Matthew Henry’s Concise Commentary — 저작권이 끝난 공개 자료 (lyteword 마크다운판, CC0).'}</p>`;
  const body=$('#mhPickBody'); body.innerHTML=h; body.scrollTop=0;
  if(jump){ const on=body.querySelector('.mhs.on'); if(on) setTimeout(()=>{ body.scrollTop=on.offsetTop-body.offsetTop-8; },30); }
}
/* 주석 글 → 화면: 구절 표시와 글 속 "요 3:16" · "John 3:16" 같은 주소를 누를 수 있는 링크로 */
const EN_AB='Gen Ge Gn|Exod Ex Exo|Lev Le Lv|Num Nu Nm Nb|Deut Dt De|Josh Jos Jsh|Judg Jdg Jg|Ruth Ru Rth|1Sam 1Sa 1Sm|2Sam 2Sa 2Sm|1Kgs 1Ki 1Kin 1Kings|2Kgs 2Ki 2Kin 2Kings|1Chr 1Ch 1Chron|2Chr 2Ch 2Chron|Ezra Ezr|Neh Ne|Esth Est Es|Job Jb|Ps Psa Psalm Psalms Pss|Prov Pr Prv|Eccl Ecc Ec Qoh|Song Sng SS Cant|Isa Is|Jer Je Jr|Lam La|Ezek Eze Ezk|Dan Da Dn|Hos Ho|Joel Jl|Amos Am|Obad Ob|Jonah Jon Jnh|Mic Mc|Nah Na|Hab Hb|Zeph Zep Zp|Hag Hg|Zech Zec Zc|Mal Ml|Matt Mt Mat|Mark Mk Mr Mar|Luke Lk Lu Luk|John Jn Jhn Joh|Acts Ac Act|Rom Ro Rm|1Cor 1Co|2Cor 2Co|Gal Ga|Eph Ep|Phil Php Pp|Col Co|1Thess 1Th 1Thes|2Thess 2Th 2Thes|1Tim 1Ti|2Tim 2Ti|Titus Tit Ti|Phlm Phm Philem|Heb He|Jas Jm Jam|1Pet 1Pe 1Pt|2Pet 2Pe 2Pt|1John 1Jn 1Jo|2John 2Jn 2Jo|3John 3Jn 3Jo|Jude Jud Jd|Rev Re Rv'.split('|');
let VRN=null, VRRE=null;
function vrRe(){ if(VRRE) return VRRE; VRN={};
  const put=(n,b)=>{ n=String(n||'').trim(); if(!n) return; VRN[n]=b; const m=n.match(/^([1-3])\s?(\D.*)$/); if(m){ VRN[m[1]+' '+m[2]]=b; VRN[m[1]+m[2]]=b; } };
  BOOKS.forEach((B,b)=>{ [B.ko,B.kr,B.ab,...B.al,B.en,B.eng,...EN_AB[b].split(' ')].forEach(n=>put(n,b)); });
  put('Song of Solomon',21); put('Song of Songs',21); put('Revelation',65); put('Psalms',18);
  const names=Object.keys(VRN).sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s?'));
  return VRRE=new RegExp(`(?<![\\p{L}\\d])(${names.join('|')})\\.?\\s?(\\d{1,3})\\s?:\\s?(\\d{1,3})(?:\\s?[-–~]\\s?(\\d{1,3})(?!\\s?:))?`,'gu'); }
/* 주석 속 성경 주소를 누를 수 있게: "롬 5:8" 같은 책 이름이 있는 주소, 그리고 숫자만 있는 "3:2"는 바로 앞에 이름으로 쓴 책(예: "롬 5:8, 9:3"), 아니면 지금 보는 주석의 책 */
const VRBARE=/(?<![\p{L}\d:.,])(\d{1,3})\s?:\s?(\d{1,3})(?:\s?[-–~]\s?(\d{1,3})(?!\s?:))?(?![\d:])/gu;
function vrAuto(x){ x=String(x||''); const R=vrRe(), cur=typeof MHS!=='undefined'&&MHS&&MHS.b>=0?MHS.b:null; let h='', k=0, lastB=null, lastEnd=-1;
  const link=(b,c,v,z,txt)=>`<a class="vref" data-vr="${b}.${c}.${v}.${z>v?z:0}">${esc(txt)}</a>`;
  const ok=(b,c,v)=>b!=null&&c>=1&&c<=BOOKS[b].n&&v>=1&&v<=176;
  const bare=(seg,off)=>{ let o='', q=0;                      // 책 이름 없는 숫자 주소
    for(const m of seg.matchAll(VRBARE)){ const st=off+m.index;
      const b=lastB!=null&&/^[\s,;&]*(?:(?:and|cf\.?|see|also|ver\.?|vv?\.?|및|과|와|참조|참고)[\s,;]*)*$/i.test(x.slice(lastEnd,st))?lastB:cur;
      const c=+m[1], v=+m[2], z=+m[3]||0; if(!ok(b,c,v)) continue;
      o+=esc(seg.slice(q,m.index))+link(b,c,v,z,m[0]); q=m.index+m[0].length; if(b===lastB) lastEnd=st+m[0].length; }
    return o+esc(seg.slice(q)); };
  for(const m of x.matchAll(R)){ const b=VRN[m[1].replace(/\s+/g,' ')]??VRN[m[1].replace(/\s+/g,'')]; const c=+m[2], v=+m[3], z=+m[4]||0;
    if(b==null||c<1||c>BOOKS[b].n||v<1) continue;
    h+=bare(x.slice(k,m.index),k)+link(b,c,v,z,m[0]); k=m.index+m[0].length; lastB=b; lastEnd=k; }
  return h+bare(x.slice(k),k); }
function vrLabel(id,en){ const [b,c,v,z]=String(id).split('.').map(Number); return `${en?BOOKS[b].eng.replace(/^(\d)(?=\D)/,'$1 '):BOOKS[b].ko} ${c}${v?':'+v+(z>v?'-'+z:''):''}`; }
function cmtHTML(t){ t=String(t||''); const pl=t.replace(/\u0001[\d.]+\u0002|\u0003/g,''); if(pl.length>40&&(pl.match(/[\uFFFD\u0000-\u0008\u000E-\u001F]/g)||[]).length/pl.length>0.03) return `<p class="note">${TT('⚠️ 이 해설은 글자를 읽을 수 없어요. 잠긴(유료) 모듈이거나, 예전 버전으로 가져온 주석이에요. ⚙︎ 설정 › 📚 주석에서 지우고 다시 가져와 보세요.','⚠️ This note can’t be read. The module is locked (paid), or it was imported with an older version. Delete it in ⚙︎ Settings › 📚 Commentaries and import it again.')}</p>`;
  return t.split(/(\u0001[\d.]+\u0002[^\u0003]*\u0003)/).map(x=>{ const m=x.match(/^\u0001([\d.]+)\u0002([^\u0003]*)\u0003$/);
  return m?`<a class="vref" data-vr="${m[1]}">${esc(m[2].trim()||vrLabel(m[1],HUB.en))}</a>`:vrAuto(x); }).join(''); }
const cmtPlain=t=>String(t||'').replace(/\u0001[\d.]+\u0002|\u0003/g,'');
let VR=null;
function openVr(id){ const [b,c,v,z]=String(id).split('.').map(Number), en=HUB.en; if(!(b>=0&&b<66)) return; VR={b,c,v};
  const vs=BIBLE?versesIn(b,c,v||1,z>v?z:(v||(v===0?999:1)),BIBLE):[];
  $('#vrTitle').textContent='📖 '+vrLabel(id,en);
  $('#vrBody').innerHTML=(vs.length?vs.map(([n,t])=>`<p class="vv"><sup>${n}</sup>${esc(cleanT(t))}</p>`).join(''):`<p class="note">${en?'This translation has no text for this passage.':'이 번역본에는 이 구절 본문이 없어요.'}</p>`)
    +`<p class="note" style="font-size:12px;margin:8px 0 12px">${esc(trName(TRID))}</p><button class="big" data-vrgo>📖 ${en?'Open in Bible':'성경에서 열기'}</button>`;
  $('#vrPop').classList.remove('hidden'); $('#vrBody').scrollTop=0; history.pushState({vrp:1},''); }
function closeVrNow(){ $('#vrPop').classList.add('hidden'); }
window.addEventListener('popstate',()=>{ if(!$('#vrPop').classList.contains('hidden')&&!(history.state&&history.state.vrp)) closeVrNow(); });
$('#vrPop').addEventListener('click',e=>{
  if(e.target===$('#vrPop')||e.target.closest('[data-vrx]')){ if(history.state&&history.state.vrp) history.back(); else closeVrNow(); return; }
  if(e.target.closest('[data-vrgo]')&&VR){ const {b,c,v}=VR, mh=!$('#mhPick').classList.contains('hidden'), tw=(!$('#mapView')?.classList.contains('hidden'))||(!$('#gbkView')?.classList.contains('hidden')); let n=0;
    if(history.state&&history.state.vrp) n++; if(mh) n++; if(tw) n++; if(SEL) n++;
    closeVrNow(); closeMhNow(); if(typeof twCloseAll==='function') twCloseAll(); if(n) history.go(-n); setTimeout(()=>{ if(SEL) selEnd(); openChapter(b,c,v||undefined); },n?200:0); }
});
/* 팝업 맨 위(고정 줄)에서 주석 책을 바로 골라요 */
function cmtTabs(){ return ''; }
function cmtAll(){ const en=HUB.en, A=[{id:'mh',name:en?'Matthew Henry':'매튜 헨리'},{id:'my',name:en?'✍️ My notes':'✍️ 내 주석'},...cmtList()], O=LS.get('mv-cmtord',null);
  if(!Array.isArray(O)) return A; const ix=id=>{ const k=O.indexOf(id); return k<0?1e6:k; }; return A.slice().sort((a,b)=>ix(a.id)-ix(b.id)||A.indexOf(a)-A.indexOf(b)); }
function mhTitle(){ const L=cmtList(), en=HUB.en, el=$('#mhPickTitle'); if(!el) return; mhMenuClose();
  if(typeof modDicSync==='function') modDicSync();
  const cur=cmtAll().find(x=>MHS&&x.id===MHS.src)||cmtAll()[0];
  el.innerHTML=`📚 <button id="mhSrcBtn" data-mhmenu aria-haspopup="listbox"><span>${esc(cur.name)}</span><i>▾</i></button>`; }
function mhMenuEl(){ let m=$('#mhMenu'); if(!m){ m=document.createElement('div'); m.id='mhMenu'; m.className='mhmenu'; m.hidden=true; $('#mhPick .sheet').appendChild(m);
    dragSort(m,'#mhmList > button',x=>x.dataset.mhsrc,ids=>{ LS.set('mv-cmtord',ids); toast(HUB.en?'Order saved':'순서를 바꿨어요'); if(typeof cmtCard==='function') cmtCard(); }); } return m; }
function mhMenuOpen(){ const m=mhMenuEl(), en=HUB.en;
  m.innerHTML=`<p class="dshint">↕ ${en?'Tap to choose · press and hold, then drag to change the order':'눌러서 고르기 · 꾹 눌러 끌면 순서를 바꿔요'}</p><div id="mhmList">${cmtAll().map(x=>`<button class="${MHS&&MHS.src===x.id?'on':''}" data-mhsrc="${esc(x.id)}"><span class="ck">${MHS&&MHS.src===x.id?'✓':''}</span><span>${esc(x.name)}</span><b>≡</b></button>`).join('')}</div>`;
  m.hidden=false; }
function mhMenuClose(){ const m=$('#mhMenu'); if(m) m.hidden=true; }
const CMT={};
async function cmtRender(jump){
  const {b,c,v,src}=MHS, en=HUB.en, info=cmtList().find(x=>x.id===src), body=$('#mhPickBody');
  const key=src+':'+b; if(!(key in CMT)) CMT[key]=await idbGet(`cmt:${src}:${b}`).catch(()=>null)||{e:[],i:''};
  const d=CMT[key], name=en?BOOKS[b].eng:BOOKS[b].ko, unit=en?'':(b===18?'편':'장'), N=BOOKS[b].n;
  const E=d.e.filter(x=>x[0]<=c&&c<=x[2]);
  const inR=x=>(c>x[0]||v>=x[1])&&(c<x[2]||v<=x[3]);
  let hit=-1, best=1e9; if(v) E.forEach((x,i)=>{ if(x[1]===0) return; const w=(x[2]-x[0])*1000+(x[3]-x[1]); if(inR(x)&&w<best){ best=w; hit=i; } });
  let h=cmtTabs()+`<div class="mhnav"><button data-mhc="${c-1}" ${c>1?'':'disabled'}>‹</button><b>${esc(name)} ${c}${unit}</b><button data-mhc="${c+1}" ${c<N?'':'disabled'}>›</button></div>${myWrBtn()}`;
  if(d.i) h+=`<details class="mhin"><summary>${en?'About this book':'이 책 소개'}</summary><div class="ct">${cmtHTML(d.i)}</div></details>`;
  if(!E.length) h+=`<p class="note">${en?'This commentary has no notes for this chapter.':'이 주석에는 이 장의 해설이 없어요.'}</p>`;
  E.forEach((x,i)=>{ const [c1,v1,c2,v2,t]=x;
    const lab = v1===0 ? (en?'Chapter notes':'이 장 해설') : c1!==c2 ? (en?`${c1}:${v1}–${c2}:${v2}`:`${c1}:${v1}–${c2}:${v2}`) : (v1===v2?(en?'Verse '+v1:v1+'절'):(en?`Verses ${v1}–${v2}`:`${v1}–${v2}절`));
    h+=`<div class="mhs${i===hit?' on':''}"><h5>${lab}</h5><div class="ct">${cmtHTML(t)}</div></div>`; });
  h+=`<p class="note" style="margin-top:14px;font-size:12px">${esc(info?info.name:'')} · ${esc(info?info.fmt:'')} — ${en?'imported file, kept on this phone only':'가져온 파일 · 이 폰에만 저장'}</p>`;
  MHS.E=E; body.innerHTML=h; body.scrollTop=0;
  if(jump){ const on=body.querySelector('.mhs.on'); if(on) setTimeout(()=>{ body.scrollTop=on.offsetTop-body.offsetTop-8; },30); }
}
/* ✍️ 내 주석: 구절(또는 장)마다 내가 쓴 해설 — 이 폰에 저장하고 백업 파일에도 들어가요. ⚙︎ 설정 › 📚 주석에서 글 파일로 내보내요. */
const myLab=(x,en)=>!x.v1?(en?'Chapter notes':'이 장 해설'):x.v2>x.v1?(en?`Verses ${x.v1}–${x.v2}`:`${x.v1}–${x.v2}절`):(en?'Verse '+x.v1:x.v1+'절');
function myWrBtn(){ return `<div class="mywr"><button data-mywr>✍️ ${HUB.en?'Write my note':'내 주석 쓰기'}</button></div>`; }
function myRender(jump){
  const {b,c,v}=MHS, en=HUB.en, name=en?BOOKS[b].eng:BOOKS[b].ko, unit=en?'':(b===18?'편':'장'), N=BOOKS[b].n, body=$('#mhPickBody');
  const E=myCmt().filter(x=>x.b===b&&x.c===c).sort((x,y)=>x.v1-y.v1||x.v2-y.v2||x.u-y.u);
  let hit=-1; if(v) E.forEach((x,i)=>{ if(hit<0&&x.v1&&v>=x.v1&&v<=(x.v2||x.v1)) hit=i; });
  let h=`<div class="mhnav"><button data-mhc="${c-1}" ${c>1?'':'disabled'}>‹</button><b>${esc(name)} ${c}${unit}</b><button data-mhc="${c+1}" ${c<N?'':'disabled'}>›</button></div>
    <div class="mywr"><button data-mywr>✍️ ${en?'Write a new note':'새 주석 쓰기'}</button></div>`;
  if(!E.length) h+=`<p class="note">${en?'You have no notes for this chapter yet. Tap ✍️ to write one.':'이 장에는 아직 내 주석이 없어요. ✍️ 새 주석 쓰기를 눌러 써 보세요.'}</p>`;
  E.forEach((x,i)=>{ h+=`<div class="mhs${i===hit?' on':''}"><h5>${myLab(x,en)}</h5><div class="ct">${cmtHTML(x.t)}</div>
    <div class="myact"><small>${new Date(x.u).toLocaleDateString(en?'en':'ko')}</small><button data-myed="${x.id}">✏️ ${en?'Edit':'고치기'}</button><button data-mydel="${x.id}">🗑 ${en?'Delete':'지우기'}</button></div></div>`; });
  h+=`<p class="note" style="margin-top:14px;font-size:12px">${en?'My notes are kept on this phone and included in backup files. Export them as a text file in ⚙︎ Settings › 📚 Commentaries.':'내 주석은 이 폰에 저장되고 백업 파일에도 함께 들어가요. ⚙︎ 설정 › 📚 주석에서 글 파일로 내보낼 수 있어요.'}</p>`;
  body.innerHTML=h; body.scrollTop=0;
  if(jump){ const on=body.querySelector('.mhs.on'); if(on) setTimeout(()=>{ body.scrollTop=on.offsetTop-body.offsetTop-8; },30); }
}
let MYED=null;
function myEdit(id){
  const {b,c,v,v2}=MHS, en=HUB.en, x=id?myCmt().find(y=>y.id===id):null, N=BOOKS[b].n, body=$('#mhPickBody');
  MYED={id:x?x.id:null};
  const a=x?x.v1:(v||''), z=x?(x.v2>x.v1?x.v2:''):(v&&v2>v?v2:'');
  body.innerHTML=`<div class="mhnav"><b>${esc(en?BOOKS[b].eng:BOOKS[b].ko)} ${c}${en?'':(b===18?'편':'장')}</b></div>
    <div class="myform"><label>${en?'Verse':'절'} <input id="myV1" type="number" inputmode="numeric" min="1" max="176" value="${a}" placeholder="${en?'all':'장 전체'}"></label>
      <span>–</span><label><input id="myV2" type="number" inputmode="numeric" min="1" max="176" value="${z}" placeholder="${en?'(to)':'(까지)'}"></label></div>
    <p class="myvs" hidden></p>
    <textarea id="myT" rows="9" placeholder="${en?'Write your commentary… (verse references like John 3:16 become links)':'내 주석을 써 보세요… (요 3:16 같은 구절 주소는 누를 수 있는 링크가 돼요)'}">${esc(x?x.t:'')}</textarea>
    <div class="myact"><button data-mycancel>${en?'Cancel':'취소'}</button><button class="pri" data-mysave>💾 ${en?'Save':'저장'}</button></div>`;
  const pv=()=>{ const a=parseInt($('#myV1').value)||0, z=Math.max(a,parseInt($('#myV2').value)||0), el=body.querySelector('.myvs');
    const h=a?versesIn(b,c,a,Math.min(z,a+29)).map(([n,t])=>`<sup>${n}</sup>${esc(cleanT(t))}`).join(' '):''; el.innerHTML=h; el.hidden=!h; };
  $('#myV1').oninput=$('#myV2').oninput=pv; pv();
  body.scrollTop=0; setTimeout(()=>{ const t=$('#myT'); if(t){ t.focus(); t.setSelectionRange(t.value.length,t.value.length); } },50);
}
function myDone(){
  const t=($('#myT').value||'').replace(/\s+$/,''), en=HUB.en;
  let v1=Math.max(0,parseInt($('#myV1').value)||0), v2=parseInt($('#myV2').value)||0;
  if(!v1) v2=0; else if(v2<=v1) v2=0;
  const L=myCmt(), x=MYED&&MYED.id?L.find(y=>y.id===MYED.id):null;
  if(!t.trim()){ if(x&&confirm(TT('글이 비어 있어요. 이 주석을 지울까요?','The note is empty. Delete it?'))){ mySave(L.filter(y=>y!==x)); myRender(false); } else if(!x) toast(TT('먼저 주석을 써 주세요','Write something first')); return; }
  if(x) Object.assign(x,{v1,v2,t,u:Date.now()}); else L.push({id:'m'+Date.now().toString(36),b:MHS.b,c:MHS.c,v1,v2,t,u:Date.now()});
  mySave(L); MYED=null; if(v1) MHS.v=v1; myRender(true); if(typeof cmtCard==='function') cmtCard();
  toast(en?'Note saved':'내 주석을 저장했어요');
}
function myExport(){
  const en=HUB.en, L=myCmt().slice().sort((x,y)=>x.b-y.b||x.c-y.c||x.v1-y.v1||x.v2-y.v2);
  if(!L.length){ toast(TT('아직 내 주석이 없어요','No notes yet')); return; }
  const d=new Date(), ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const ref=x=>`${en?BOOKS[x.b].eng.replace(/^(\d)(?=\D)/,'$1 '):BOOKS[x.b].ko} ${x.c}${x.v1?':'+x.v1+(x.v2>x.v1?'-'+x.v2:''):''}`;
  const txt=`${en?'✍️ My commentary':'✍️ 내 주석'} — ${ds}\n\n`+L.map(x=>`■ ${ref(x)}\n${x.t}\n`).join('\n');
  downloadBlob(new Blob(['\ufeff'+txt],{type:'text/plain;charset=utf-8'}),`my-commentary-${ds}.txt`);
}
async function mhShow(jump){
  mhTitle();
  if(MHS.src==='my'){ myRender(jump); return; }
  if(MHS.src==='mh'){ try{ await mhGet(MHS.b); }catch(e){ $('#mhPickBody').innerHTML=cmtTabs()+`<p class="note">${HUB.en?'Couldn’t load the commentary. Check the internet and try again.':'주석을 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'}</p>`; return; } mhRender(jump); }
  else await cmtRender(jump); }
function closeMhNow(){ $('#mhPick').classList.add('hidden'); if(typeof ekClose==='function') ekClose(); }
function closeMh(){ if(history.state&&history.state.vmh) history.back(); else closeMhNow(); }
window.addEventListener('popstate',()=>{ if(!$('#mhPick').classList.contains('hidden')&&!(history.state&&(history.state.vmh||history.state.vrp))) closeMhNow(); });
$('#mhPick').addEventListener('click',async e=>{
  if(e.target===$('#mhPick')||e.target.closest('[data-mhx]')){ closeMh(); return; }
  const vr=e.target.closest('[data-vr]'); if(vr){ e.preventDefault(); openVr(vr.dataset.vr); return; }
  if(e.target.closest('[data-mhmenu]')){ const m=$('#mhMenu'); if(m&&!m.hidden) mhMenuClose(); else mhMenuOpen(); return; }
  if(!e.target.closest('#mhMenu')) mhMenuClose();
  if(e.target.closest('[data-mywr]')){ MHS.src='my'; LS.set('mv-cmtsel','my'); mhTitle(); myEdit(null); return; }
  const me=e.target.closest('[data-myed]'); if(me){ myEdit(me.dataset.myed); return; }
  const md=e.target.closest('[data-mydel]'); if(md){ const L=myCmt(), x=L.find(y=>y.id===md.dataset.mydel); if(!x) return;
    if(!confirm(TT('이 주석을 지울까요?','Delete this note?'))) return; mySave(L.filter(y=>y!==x)); myRender(false); toast(TT('내 주석을 지웠어요','Note deleted')); return; }
  if(e.target.closest('[data-mycancel]')){ myRender(true); return; }
  if(e.target.closest('[data-mysave]')){ myDone(); return; }
  const sb=e.target.closest('[data-mhsrc]'); if(sb){ mhMenuClose(); MHS.src=sb.dataset.mhsrc; LS.set('mv-cmtsel',MHS.src); await mhShow(true); return; }
  const n=e.target.closest('[data-mhc]'); if(n&&!n.disabled){ MHS.c=+n.dataset.mhc; MHS.v=0; await mhShow(false); return; }
});
