/* 🗺️ theWord 성경 지도 · 성막 도해 (.map.twm) & 📚 도서 · 설교 · 문답 (.gbk.twm)
   가져온 모듈은 이 폰(IndexedDB)에만 저장되며 백업에는 들어가지 않아요. */
const twMapList=()=>LS.get('mv-maps',[]);
const twBookList=()=>LS.get('mv-books',[]);
const TW_BIG_MB=80;
const TW_CH=500;   // 도서 본문 청크 크기 (항목 500개 단위 저장)

/* 현재 읽는 성경 책과 관련된 지도 키워드 (한국어 · 영어) */
const TW_BOOK_KW={
  0:'에덴|노아|아브라함|이삭|야곱|요셉|가나안|고대 근동|메소포타미아|eden|abraham|patriarch|canaan|genesis',
  1:'출애굽|시내|광야|성막|번제단|물두멍|지성소|등대|떡상|향단|휘장|기둥|덮개|exodus|sinai|tabernacle|egypt',
  2:'성막|번제단|물두멍|지성소|등대|떡상|향단|휘장|레위|tabernacle|leviticus',
  3:'출애굽|광야|가데스|가나안|성막|wilderness|wanderings|numbers',
  4:'가나안|광야|요단|모압|deuteronomy|canaan|jordan',
  5:'여리고|여호수아|가나안|12 지파|정복|레위인|joshua|conquest|tribes|jericho',
  6:'사사|기드온|삼손|에벤에셀|가나안|judges|gideon|samson',
  7:'베들레헴|모압|유다|ruth|moab|bethlehem',
  8:'사울|다윗|언약궤|에벤에셀|블레셋|saul|david|philist',
  9:'다윗|예루살렘|왕국|david|jerusalem|kingdom',
  10:'솔로몬|성전|분열|북이스라엘|남유다|엘리야|solomon|temple|divided|elijah',
  11:'분열|북이스라엘|남유다|앗수르|바벨론|포로|엘리사|assyria|babylon|exile',
  12:'다윗|성전|왕국|david|kingdom',
  13:'솔로몬|성전|유다|바벨론|solomon|judah|babylon',
  14:'바벨론|포로|귀환|페르시아|예루살렘|exile|return|persia|jerusalem',
  15:'예루살렘|성벽|귀환|페르시아|jerusalem|nehemiah|persia',
  16:'페르시아|바사|수산|persia|esther',
  22:'유다|앗수르|바벨론|예루살렘|isaiah|assyria|babylon',
  23:'유다|바벨론|예루살렘|애굽|jeremiah|babylon',
  25:'바벨론|성전|포로|ezekiel|babylon',
  26:'바벨론|페르시아|헬라|로마|제국|daniel|babylon|empire',
  31:'니느웨|앗수르|욥바|다시스로|jonah|nineveh',
  39:'갈릴리|예수|예루살렘|유대|베들레헴|나사렛|가버나움|팔레스타인|galilee|jesus|jerusalem|palestine',
  40:'갈릴리|예수|예루살렘|데가볼리|가버나움|galilee|jesus|jerusalem',
  41:'갈릴리|예수|예루살렘|유대|사마리아|베들레헴|galilee|jesus|jerusalem|samaria',
  42:'갈릴리|예수|예루살렘|유대|사마리아|가나|베다니|galilee|jesus|jerusalem|cana',
  43:'전도|바울|예루살렘|안디옥|소아시아|그리스|마게도냐|로마|여행|paul|mission|journey|acts|roman',
  44:'로마|전도|바울|고린도|rome|paul|roman',
  45:'고린도|그리스|바울|전도|corinth|greece|paul',
  46:'고린도|그리스|바울|전도|corinth|greece|paul',
  47:'갈라디아|소아시아|바울|전도|galatia|asia|paul',
  48:'에베소|소아시아|바울|전도|ephesus|asia|paul',
  49:'빌립보|마게도냐|바울|전도|philippi|macedonia|paul',
  50:'골로새|소아시아|바울|colossae|asia',
  51:'데살로니가|마게도냐|바울|thessalonica|macedonia',
  52:'데살로니가|마게도냐|바울|thessalonica|macedonia',
  53:'에베소|바울|ephesus',
  54:'로마|바울|rome',
  55:'그레데|바울|crete',
  65:'소아시아|일곱 교회|밧모|에베소|서머나|버가모|두아디라|사데|빌라델비아|라오디게아|seven churches|patmos|revelation'
};

/* 바이트 배열 안의 부분 패턴 검색 */
function twFindSeq(u, seq, from){
  const n=seq.length, lim=u.length-n;
  outer: for(let i=from||0;i<=lim;i++){
    if(u[i]!==seq[0]) continue;
    for(let j=1;j<n;j++) if(u[i+j]!==seq[j]) continue outer;
    return i;
  }
  return -1;
}
function twFindLastSeq(u, seq, from){
  const n=seq.length;
  outer: for(let i=u.length-n;i>=(from||0);i--){
    if(u[i]!==seq[0]) continue;
    for(let j=1;j<n;j++) if(u[i+j]!==seq[j]) continue outer;
    return i;
  }
  return -1;
}
function twHexBytes(hex){
  const clean=hex.replace(/[^0-9a-fA-F]/g,''), len=clean.length>>1, out=new Uint8Array(len);
  for(let i=0;i<len;i++) out[i]=parseInt(clean.slice(i*2,i*2+2),16);
  return out;
}
/* theWord content BLOB에서 이미지(JPEG · PNG · GIF · BMP · RTF blip) + 부가 텍스트 추출 */
function twExtractContent(raw){
  if(raw==null) return {blob:null,mime:'',text:''};
  let u=raw instanceof Uint8Array?raw:typeof raw==='string'?new TextEncoder().encode(raw):new Uint8Array(raw);
  if(!u.length) return {blob:null,mime:'',text:''};
  const unz=(b,f)=>{ if(!FF) return null; try{ const o=FF[f](b); return o&&o.length?o:null; }catch(e){ return null; } };
  if(u[0]===0x78&&(u[0]*256+u[1])%31===0){ const o=unz(u,'unzlibSync'); if(o) u=o; }
  else if(u[0]===0x1F&&u[1]===0x8B){ const o=unz(u,'gunzipSync'); if(o) u=o; }
  else if(u.length>=8&&u[0]!==0x2D&&u[0]!==0x7B&&u[0]!==0x3C&&u[0]!==0xFF&&u[0]!==0x89){
    const o=unz(u,'inflateSync'); if(o&&o.length>=u.length*0.8) u=o;
  }
  let imgBytes=null, mime='';
  // 1) Raw binary JPEG inside RVF or standalone
  const j0=twFindSeq(u,[0xFF,0xD8,0xFF],0);
  if(j0>=0){
    const j1=twFindLastSeq(u,[0xFF,0xD9],j0+3);
    if(j1>j0+20){ imgBytes=u.slice(j0,j1+2); mime='image/jpeg'; }
  }
  // 2) Raw binary PNG
  if(!imgBytes){
    const p0=twFindSeq(u,[0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A],0);
    if(p0>=0){
      const p1=twFindSeq(u,[0x49,0x45,0x4E,0x44,0xAE,0x42,0x60,0x82],p0+8);
      if(p1>p0){ imgBytes=u.slice(p0,p1+8); mime='image/png'; }
    }
  }
  // 3) Raw binary GIF
  if(!imgBytes){
    const g0=twFindSeq(u,[0x47,0x49,0x46,0x38],0);
    if(g0>=0 && u.length-g0>30){ imgBytes=u.slice(g0); mime='image/gif'; }
  }
  // 4) RVF TBitmap -> BM header
  if(!imgBytes){
    const tb=twFindSeq(u,[0x54,0x42,0x69,0x74,0x6D,0x61,0x70],0);
    if(tb>=0){
      const bm=twFindSeq(u,[0x42,0x4D],tb+7);
      if(bm>=0 && bm+6<u.length){
        const sz=u[bm+2]|(u[bm+3]<<8)|(u[bm+4]<<16)|(u[bm+5]<<24);
        if(sz>50 && bm+sz<=u.length+4){ imgBytes=u.slice(bm,Math.min(u.length,bm+sz)); mime='image/bmp'; }
      }
    }
  }
  // 5) RTF hex \jpegblip / \pngblip
  const head=new TextDecoder('latin1').decode(u.subarray(0,96));
  if(!imgBytes && /\\rtf|\\pict/i.test(head)){
    const s=new TextDecoder('latin1').decode(u);
    const m=s.match(/\\(jpegblip|pngblip)[^{}]*?([0-9a-fA-F\r\n]{64,})\}/);
    if(m){ imgBytes=twHexBytes(m[2]); mime=m[1].toLowerCase()==='pngblip'?'image/png':'image/jpeg'; }
  }
  // 텍스트(설명) 추출
  let text='';
  try{
    if(/^-8 \d+ \d+\r\n|rvsDyna|RVStyle/.test(head)) text=rvfToText(u);
    else if(/^\s*\{\\rtf/i.test(head)) text=rtfToText(new TextDecoder('latin1').decode(u));
    else if(!imgBytes){ const bt=blobText(u,1); text=bt&&typeof bt==='object'?(bt.rvf||''):rtfToText(bt); }
  }catch(e){}
  const blob=imgBytes&&imgBytes.length?new Blob([imgBytes],{type:mime}):null;
  return {blob, mime, text:String(text||'').trim()};
}

function twProg(sel, msg, kind){
  if(msg) toast(msg, kind==='err'?9000:6000);
  const el=$(sel); if(el){ el.textContent=msg||''; el.className='note cmtstat'+(kind?' '+kind:''); el.hidden=!msg; }
}

/* ===== 🗺️ 성경 지도 · 성막 도해 (.map.twm) ===== */
async function twMapImport(file){
  const mb=file.size/1048576;
  if(mb>TW_BIG_MB && !confirm(TT(`파일 크기가 ${mb.toFixed(0)}MB로 커서 모바일 브라우저에서 메모리가 부족할 수 있어요. 계속 가져올까요?`,`This file is ${mb.toFixed(0)} MB and may run low on memory in a mobile browser. Continue importing?`))) return;
  twProg('#mapStat', TT(`지도 파일을 읽는 중… (${file.name}, ${mb.toFixed(1)}MB)`,`Reading map module… (${file.name}, ${mb.toFixed(1)} MB)`));
  try{
    let name=file.name, buf;
    try{ buf=await file.arrayBuffer(); }catch(e){ throw new Error(TT('폰에서 파일을 열지 못했어요. 다운로드 폴더에 저장한 뒤 다시 골라 주세요.','Couldn’t open the file. Save it to Downloads first and try again.')); }
    let u=new Uint8Array(buf.slice(0,4));
    if(u[0]===0x50&&u[1]===0x4B){ const z=await unzipFirst(buf); name=z.name; buf=z.buf; u=new Uint8Array(buf.slice(0,4)); }
    if(u[0]===0x1F&&u[1]===0x8B){ buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); name=name.replace(/\.gz$/i,''); }
    if(new TextDecoder().decode(new Uint8Array(buf.slice(0,15)))!=='SQLite format 3') throw new Error(TT('theWord 지도 파일(.map.twm)이 아니거나 잠긴 파일이에요.','Not a theWord map module (.map.twm), or it is locked.'));
    const SQL=await loadSql(); await loadFflate();
    let db;
    try{ db=new SQL.Database(new Uint8Array(buf)); db.exec('SELECT 1 FROM sqlite_master LIMIT 1'); }
    catch(e){ throw new Error(TT('잠긴(암호화된) 모듈이라 읽을 수 없어요.','This module is locked (encrypted) and can’t be read.')); }
    let toc=[], items=[], title='', imgN=0;
    try{
      const q=sql=>{ try{ const r=db.exec(sql); return r[0]?r[0].values:[]; }catch(e){ return []; } };
      const tabs=q("SELECT name FROM sqlite_master WHERE type='table'").map(r=>String(r[0]));
      const has=n=>tabs.find(t=>t.toLowerCase()===n);
      if(!has('topics')||!has('content')) throw new Error(TT('theWord 지도·도해(.map.twm) 구조를 찾지 못했어요.','No topics/content tables found. Please choose a .map.twm file.'));
      if(has('config')){ const cf=Object.fromEntries(q('SELECT name,value FROM config').map(r=>[String(r[0]).toLowerCase(),r[1]])); title=cf['title']||cf['short.title']||''; }
      const tc=sqlCols(db,has('topics')).map(x=>x.toLowerCase()), cc=sqlCols(db,has('content')).map(x=>x.toLowerCase());
      const subj=tc.includes('subject')?'subject':tc.includes('title')?'title':tc[1];
      const pidC=tc.includes('pid')?'pid':'0', ordC=tc.includes('rel_order')?'rel_order':'id';
      const hasImg=new Set();
      let k=0;
      for(const [tid,d,d2] of q(`SELECT topic_id,${cc.includes('data')?'CAST(data AS BLOB)':'NULL'},${cc.includes('data2')?'CAST(data2 AS BLOB)':'NULL'} FROM content`)){
        if(++k%25===0){ twProg('#mapStat', TT(`지도를 꺼내는 중… ${k}개`,`Extracting maps… ${k}`)); await new Promise(r=>setTimeout(r)); }
        const ex=twExtractContent(d&&d.length?d:d2);
        if(ex.blob||ex.text){ items.push([+tid,ex]); if(ex.blob){ hasImg.add(+tid); imgN++; } }
      }
      for(const [tid,pid,s] of q(`SELECT id,${pidC},"${subj}" FROM topics ORDER BY ${pidC},${ordC},id`)){
        const label=String(s||'').trim(); if(!label) continue;
        toc.push({id:+tid, pid:+pid||0, s:label, img:hasImg.has(+tid)?1:0});
      }
    } finally { db.close(); }
    if(!imgN && !items.length) throw new Error(TT('이 파일에서 지도 이미지나 내용을 찾지 못했어요. 잠긴 모듈인지 확인해 주세요.','No map images or content found. Check if the module is locked.'));
    const id='m'+Date.now().toString(36);
    const nm=tidy(String(title||'')).slice(0,60)||name.replace(/\.(map\.twm|twm|zip|gz)$/i,'');
    await idbSet('twmap:toc:'+id, toc);
    for(let i=0;i<items.length;i++){
      const [tid,ex]=items[i];
      await idbSet(`twmap:item:${id}:${tid}`, ex);
    }
    const L=twMapList(); L.push({id, name:nm, n:toc.length, imgs:imgN, tids:items.map(x=>x[0])});
    LS.set('mv-maps', L);
    twMapCard();
    twProg('#mapStat', TT(`✅ 지도를 넣었어요: ${nm} (그림 ${imgN.toLocaleString()}장)`,`✅ Map module added: ${nm} (${imgN.toLocaleString()} images)`),'ok');
  }catch(e){ twProg('#mapStat', '⚠️ '+TT('넣지 못했어요: ','Import failed: ')+(e&&e.message||e),'err'); }
}

function twMapCard(){
  const el=$('#mapCard'); if(!el) return;
  const L=twMapList();
  el.innerHTML=`<h3>🗺️ ${TT('내 성경 지도 · 도해','My Bible maps · atlases')}</h3>
    ${L.map(x=>`<div class="cmtrow"><span>${esc(x.name)}<small>theWord · ${TT(`그림 ${x.imgs.toLocaleString()}장`,`${x.imgs.toLocaleString()} images`)}</small></span><button data-twmapopen="${x.id}">${TT('열기','Open')}</button><button data-twmapdel="${x.id}" aria-label="${TT('지우기','Delete')}">✕</button></div>`).join('')}
    ${L.length?`<button class="big" style="margin-top:8px" data-twmapopen="">🗺️ ${TT('지도 · 도해 보기','Open maps & atlases')}</button>`:''}
    <label class="big ghost" style="cursor:pointer;margin-top:8px;display:block;text-align:center">📥 ${TT('지도 · 성막 파일 넣기 (.map.twm)','Add a map / atlas file (.map.twm)')}<input type="file" id="mapFile" multiple hidden></label>
    <p id="mapStat" class="note cmtstat" hidden></p>
    <p class="note">${TT('theWord 지도 · 성막 도해 모듈(<b>.map.twm</b> · .zip)을 넣으면 오프라인에서 확대해 보고, 지금 읽는 성경 책과 관련된 지도를 바로 찾아 볼 수 있어요. 이 폰에만 저장되고 백업에는 들어가지 않아요.','Add unlocked theWord map/atlas modules (<b>.map.twm</b> or .zip) to browse and zoom offline, with automatic suggestions for the book you are reading. Stored on this phone only, not in backups.')}</p>`;
  $('#mapFile').onchange=async e=>{ const fs=[...e.target.files]; e.target.value=''; for(const f of fs) await twMapImport(f); };
}

/* 🗺️ 지도 뷰어 모달 */
const TWM={open:false, mid:null, toc:[], q:'', tid:null, url:null, zoom:1, seq:[]};
function twMapRevoke(){ if(TWM.url){ URL.revokeObjectURL(TWM.url); TWM.url=null; } }
function twMapCloseNow(){ twMapRevoke(); TWM.open=false; const m=$('#mapView'); if(m) m.classList.add('hidden'); if(typeof ekClose==='function') ekClose(); }
function twMapClose(){ if(history.state&&history.state.vmap) history.back(); else twMapCloseNow(); }
async function twOpenMaps(mid){
  const L=twMapList();
  if(!L.length){ toast(TT('먼저 ⚙︎ 설정 › 🗺️ 내 성경 지도에서 .map.twm 파일을 넣어 주세요','Add a .map.twm file in ⚙︎ Settings › 🗺️ My Bible maps first')); return; }
  TWM.open=true; TWM.q=''; TWM.tid=null; TWM.zoom=1;
  TWM.mid=mid&&L.some(x=>x.id===mid)?mid:L[0].id;
  $('#mapView').classList.remove('hidden');
  history.pushState({vmap:1},'');
  await twMapLoadMod(TWM.mid);
}
async function twMapLoadMod(mid){
  TWM.mid=mid; TWM.tid=null; TWM.zoom=1; twMapRevoke();
  TWM.toc=await idbGet('twmap:toc:'+mid).catch(()=>null)||[];
  TWM.seq=TWM.toc.filter(x=>x.img).map(x=>x.id);
  twMapRender();
}
function twMapMatchesBook(toc){
  const kw=typeof st!=='undefined'&&st&&st.b!=null?TW_BOOK_KW[st.b]:'';
  if(!kw) return [];
  const re=new RegExp(kw,'i');
  return toc.filter(x=>x.img && re.test(x.s)).slice(0,8);
}
function twMapRender(){
  const L=twMapList(), en=HUB.en, cur=L.find(x=>x.id===TWM.mid)||L[0];
  $('#mapViewTitle').textContent=`🗺️ ${cur?cur.name:(en?'Bible Maps':'성경 지도')}`;
  const body=$('#mapViewBody');
  const pills=L.length>1?`<div class="twpills">${L.map(x=>`<button class="${x.id===TWM.mid?'on':''}" data-twmmod="${x.id}">${esc(x.name)}</button>`).join('')}</div>`:'';
  if(TWM.tid!=null){
    const item=TWM.toc.find(x=>x.id===TWM.tid);
    const ix=TWM.seq.indexOf(TWM.tid);
    body.innerHTML=`<div class="twbar"><button class="twback" data-twmback>‹ ${en?'List':'목록'}</button><b>${esc(item?item.s:'')}</b>
      <span class="twnav"><button data-twmstep="-1" ${ix>0?'':'disabled'}>‹</button><button data-twmstep="1" ${ix>=0&&ix<TWM.seq.length-1?'':'disabled'}>›</button></span></div>
      <div class="twzrow"><button data-twmz="-0.4">−</button><span id="twZoomVal">${Math.round(TWM.zoom*100)}%</span><button data-twmz="0.4">+</button><button data-twmz="0">${en?'Fit':'맞춤'}</button></div>
      <div id="twImgWrap" class="twimgwrap"><p class="note">${en?'Loading map…':'지도를 불러오는 중…'}</p></div>
      <div id="twImgTxt" class="twcap"></div>`;
    twMapShowItem(TWM.mid, TWM.tid);
    return;
  }
  const q=TWM.q.trim().toLowerCase();
  const sug=!q?twMapMatchesBook(TWM.toc):[];
  const bName=(typeof st!=='undefined'&&st&&BOOKS[st.b])?(en?BOOKS[st.b].eng:BOOKS[st.b].ko):'';
  let listHtml='';
  if(q){
    const hits=TWM.toc.filter(x=>x.img && x.s.toLowerCase().includes(q));
    listHtml=hits.length?`<div class="twlist">${hits.map(x=>`<button data-twmtid="${x.id}">🗺️ <span>${esc(x.s)}</span><i>›</i></button>`).join('')}</div>`
      :`<p class="note">${en?'No matching maps found.':'찾는 지도가 없어요.'}</p>`;
  } else {
    const kids=new Map();
    for(const t of TWM.toc){ const a=kids.get(t.pid)||[]; a.push(t); kids.set(t.pid,a); }
    const roots=kids.get(0)||TWM.toc.filter(x=>!TWM.toc.some(y=>y.id===x.pid));
    const renderNode=t=>{
      const ch=kids.get(t.id)||[];
      if(ch.length){
        return `<details class="twfol" open><summary>${esc(t.s)} <small>(${ch.length})</small></summary><div class="twlist">${t.img?`<button data-twmtid="${t.id}">🗺️ <span>${esc(t.s)}</span><i>›</i></button>`:''}${ch.map(renderNode).join('')}</div></details>`;
      }
      return t.img?`<button data-twmtid="${t.id}">🗺️ <span>${esc(t.s)}</span><i>›</i></button>`:'';
    };
    const hasFolders=roots.some(r=>(kids.get(r.id)||[]).length>0);
    listHtml=hasFolders?roots.map(renderNode).join(''):`<div class="twlist">${roots.map(renderNode).join('')}</div>`;
  }
  body.innerHTML=`${pills}
    <input id="twMapQ" class="twq" type="search" value="${esc(TWM.q)}" placeholder="${en?'Search maps (e.g. Exodus, Paul, Temple)':'지명 · 주제 찾기 (예: 출애굽, 바울, 번제단)'}">
    ${sug.length?`<div class="twsug"><div class="twsugt">📍 ${en?`Related to ${bName}`:`지금 읽는 ${bName} 관련 지도`}</div><div class="twchips">${sug.map(x=>`<button data-twmtid="${x.id}">${esc(x.s)}</button>`).join('')}</div></div>`:''}
    <div id="twMapList">${listHtml}</div>`;
}
async function twMapShowItem(mid, tid){
  twMapRevoke();
  const rec=await idbGet(`twmap:item:${mid}:${tid}`).catch(()=>null);
  const wrap=$('#twImgWrap'), cap=$('#twImgTxt');
  if(!wrap||TWM.tid!==tid||TWM.mid!==mid) return;
  if(!rec||(!rec.blob&&!rec.text)){ wrap.innerHTML=`<p class="note">${TT('지도를 불러오지 못했어요.','Couldn’t load this map.')}</p>`; return; }
  if(rec.blob){
    TWM.url=URL.createObjectURL(rec.blob);
    wrap.innerHTML=`<img id="twMapImg" src="${TWM.url}" alt="" style="width:${Math.round(TWM.zoom*100)}%">`;
  } else wrap.innerHTML='';
  if(cap) cap.innerHTML=rec.text?`<div class="mhs">${cmtHTML(rec.text).replace(/\n/g,'<br>')}</div>`:'';
}
function twMapApplyZoom(){
  const img=$('#twMapImg'), lbl=$('#twZoomVal');
  if(img) img.style.width=Math.round(TWM.zoom*100)+'%';
  if(lbl) lbl.textContent=Math.round(TWM.zoom*100)+'%';
}

/* ===== 📚 theWord 일반 도서 · 설교 · 문답 (.gbk.twm) ===== */
async function twBookImport(file){
  const mb=file.size/1048576;
  if(mb>TW_BIG_MB && !confirm(TT(`파일 크기가 ${mb.toFixed(0)}MB로 매우 커서 모바일 브라우저에서 메모리가 부족할 수 있어요. 계속 가져올까요?`,`This file is ${mb.toFixed(0)} MB and may exceed mobile browser memory limits. Continue importing?`))) return;
  twProg('#gbkStat', TT(`도서 파일을 읽는 중… (${file.name}, ${mb.toFixed(1)}MB)`,`Reading book module… (${file.name}, ${mb.toFixed(1)} MB)`));
  try{
    let name=file.name, buf;
    try{ buf=await file.arrayBuffer(); }catch(e){ throw new Error(TT('폰에서 파일을 열지 못했어요. 다운로드 폴더에 저장한 뒤 다시 골라 주세요.','Couldn’t open the file. Save it to Downloads first and try again.')); }
    let u=new Uint8Array(buf.slice(0,4));
    if(u[0]===0x50&&u[1]===0x4B){ const z=await unzipFirst(buf); name=z.name; buf=z.buf; u=new Uint8Array(buf.slice(0,4)); }
    if(u[0]===0x1F&&u[1]===0x8B){ buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); name=name.replace(/\.gz$/i,''); }
    if(new TextDecoder().decode(new Uint8Array(buf.slice(0,15)))!=='SQLite format 3') throw new Error(TT('theWord 도서 파일(.gbk.twm)이 아니거나 잠긴 파일이에요.','Not a theWord book module (.gbk.twm), or it is locked.'));
    const SQL=await loadSql(); await loadFflate();
    let db;
    try{ db=new SQL.Database(new Uint8Array(buf)); db.exec('SELECT 1 FROM sqlite_master LIMIT 1'); }
    catch(e){ throw new Error(TT('잠긴(암호화된) 모듈이라 읽을 수 없어요.','This module is locked (encrypted) and can’t be read.')); }
    let toc=[], bodies=new Map(), title='', bad=0;
    try{
      const q=sql=>{ try{ const r=db.exec(sql); return r[0]?r[0].values:[]; }catch(e){ return []; } };
      const tabs=q("SELECT name FROM sqlite_master WHERE type='table'").map(r=>String(r[0]));
      const has=n=>tabs.find(t=>t.toLowerCase()===n);
      if(!has('topics')||!has('content')) throw new Error(TT('theWord 도서(.gbk.twm) 구조를 찾지 못했어요.','No topics/content tables found. Please choose a .gbk.twm file.'));
      if(has('config')){ const cf=Object.fromEntries(q('SELECT name,value FROM config').map(r=>[String(r[0]).toLowerCase(),r[1]])); title=cf['title']||cf['short.title']||''; }
      const tc=sqlCols(db,has('topics')).map(x=>x.toLowerCase()), cc=sqlCols(db,has('content')).map(x=>x.toLowerCase());
      const subj=tc.includes('subject')?'subject':tc.includes('title')?'title':tc[1];
      const pidC=tc.includes('pid')?'pid':'0', ordC=tc.includes('rel_order')?'rel_order':'id';
      const txt=t=>t&&t.bad?(bad++,''):typeof t==='object'?t.rvf:rtfToText(t);
      let k=0;
      for(const [tid,d,d2] of q(`SELECT topic_id,${cc.includes('data')?'CAST(data AS BLOB)':'NULL'},${cc.includes('data2')?'CAST(data2 AS BLOB)':'NULL'} FROM content`)){
        if(++k%400===0){ twProg('#gbkStat', TT(`도서를 읽는 중… ${k.toLocaleString()}개 항목`,`Reading book… ${k.toLocaleString()} entries`)); await new Promise(r=>setTimeout(r)); }
        let s=txt(blobText(d&&d.length?d:d2));
        if(!String(s).trim()&&d2&&d2.length) s=txt(blobText(d2));
        s=String(s||'').trim();
        if(s) bodies.set(+tid, s);
      }
      if(!bodies.size&&bad) throw new Error(TT('잠긴(유료) theWord 도서라 읽을 수 없어요.','This theWord book is locked (encrypted, paid) and can’t be read.'));
      for(const [tid,pid,s] of q(`SELECT id,${pidC},"${subj}" FROM topics ORDER BY ${pidC},${ordC},id`)){
        const label=String(s||'').trim(); if(!label) continue;
        toc.push({id:+tid, pid:+pid||0, s:label, has:bodies.has(+tid)?1:0});
      }
    } finally { db.close(); }
    if(!toc.length||!bodies.size) throw new Error(TT('도서 내용을 찾지 못했어요.','No book entries found.'));
    const id='g'+Date.now().toString(36);
    const nm=tidy(String(title||'')).slice(0,60)||name.replace(/\.(gbk\.twm|twm|zip|gz)$/i,'');
    // 청크 단위로 저장 + 각 항목의 청크 번호 기록
    const chunks=[], idxMap={};
    let curObj={}, cnt=0;
    for(const [tid,s] of bodies){
      const ci=chunks.length;
      curObj[tid]=s; idxMap[tid]=ci; cnt++;
      if(cnt>=TW_CH){ chunks.push(curObj); curObj={}; cnt=0; }
    }
    if(cnt) chunks.push(curObj);
    for(const t of toc) if(idxMap[t.id]!=null) t.ch=idxMap[t.id];
    await idbSet('twgbk:toc:'+id, toc);
    for(let i=0;i<chunks.length;i++) await idbSet(`twgbk:ch:${id}:${i}`, chunks[i]);
    const L=twBookList(); L.push({id, name:nm, n:bodies.size, chs:chunks.length});
    LS.set('mv-books', L);
    twBookCard();
    twProg('#gbkStat', TT(`✅ 도서를 넣었어요: ${nm} (${bodies.size.toLocaleString()}개 항목)`,`✅ Book added: ${nm} (${bodies.size.toLocaleString()} entries)`),'ok');
  }catch(e){ twProg('#gbkStat', '⚠️ '+TT('넣지 못했어요: ','Import failed: ')+(e&&e.message||e),'err'); }
}

function twBookCard(){
  const el=$('#gbkCard'); if(!el) return;
  const L=twBookList();
  el.innerHTML=`<h3>📚 ${TT('내 theWord 도서 · 설교 · 문답','My theWord books · devotionals')}</h3>
    ${L.map(x=>`<div class="cmtrow"><span>${esc(x.name)}<small>theWord · ${TT(`${x.n.toLocaleString()}개 항목`,`${x.n.toLocaleString()} entries`)}</small></span><button data-twgbkopen="${x.id}">${TT('열기','Open')}</button><button data-twgbkdel="${x.id}" aria-label="${TT('지우기','Delete')}">✕</button></div>`).join('')}
    ${L.length?`<button class="big" style="margin-top:8px" data-twgbkopen="">📚 ${TT('내 도서 읽기','Open my books')}</button>`:''}
    <label class="big ghost" style="cursor:pointer;margin-top:8px;display:block;text-align:center">📥 ${TT('theWord 도서 파일 넣기 (.gbk.twm)','Add a theWord book (.gbk.twm)')}<input type="file" id="gbkFile" multiple hidden></label>
    <p id="gbkStat" class="note cmtstat" hidden></p>
    <p class="note">${TT('theWord 일반 도서 · Q&A · 설교집(<b>.gbk.twm</b> · .zip)을 넣으면 목차와 검색으로 읽고, 본문 속 성경 구절을 눌러 바로 말씀을 확인할 수 있어요. 이 폰에만 저장되고 백업에는 들어가지 않아요.','Add unlocked theWord book/devotional modules (<b>.gbk.twm</b> or .zip) to browse by outline, search, and tap Bible references inside the text. Stored on this phone only, not in backups.')}</p>`;
  $('#gbkFile').onchange=async e=>{ const fs=[...e.target.files]; e.target.value=''; for(const f of fs) await twBookImport(f); };
}

/* 📚 도서 리더 모달 */
const TWG={open:false, bid:null, toc:[], q:'', tid:null, seq:[], cache:{}};
function twBookCloseNow(){ TWG.open=false; const m=$('#gbkView'); if(m) m.classList.add('hidden'); if(typeof ekClose==='function') ekClose(); }
function twBookClose(){ if(history.state&&history.state.vgbk) history.back(); else twBookCloseNow(); }
async function twOpenBooks(bid){
  const L=twBookList();
  if(!L.length){ toast(TT('먼저 ⚙︎ 설정 › 📚 내 theWord 도서에서 .gbk.twm 파일을 넣어 주세요','Add a .gbk.twm file in ⚙︎ Settings › 📚 My theWord books first')); return; }
  TWG.open=true; TWG.q=''; TWG.tid=null; TWG.cache={};
  TWG.bid=bid&&L.some(x=>x.id===bid)?bid:L[0].id;
  $('#gbkView').classList.remove('hidden');
  history.pushState({vgbk:1},'');
  await twBookLoadMod(TWG.bid);
}
async function twBookLoadMod(bid){
  TWG.bid=bid; TWG.tid=null; TWG.cache={};
  TWG.toc=await idbGet('twgbk:toc:'+bid).catch(()=>null)||[];
  TWG.seq=TWG.toc.filter(x=>x.has).map(x=>x.id);
  twBookRender();
}
async function twBookText(bid, item){
  if(!item||item.ch==null) return '';
  const ck=bid+':'+item.ch;
  if(!TWG.cache[ck]) TWG.cache[ck]=await idbGet(`twgbk:ch:${bid}:${item.ch}`).catch(()=>null)||{};
  return TWG.cache[ck][item.id]||'';
}
function twBookRender(){
  const L=twBookList(), en=HUB.en, cur=L.find(x=>x.id===TWG.bid)||L[0];
  $('#gbkViewTitle').textContent=`📚 ${cur?cur.name:(en?'theWord Books':'theWord 도서')}`;
  if(typeof modDicSync==='function') modDicSync();
  const body=$('#gbkViewBody');
  const pills=L.length>1?`<div class="twpills">${L.map(x=>`<button class="${x.id===TWG.bid?'on':''}" data-twgmod="${x.id}">${esc(x.name)}</button>`).join('')}</div>`:'';
  if(TWG.tid!=null){
    const item=TWG.toc.find(x=>x.id===TWG.tid);
    const ix=TWG.seq.indexOf(TWG.tid);
    body.innerHTML=`<div class="twbar"><button class="twback" data-twgback>‹ ${en?'Outline':'목차'}</button><b>${esc(item?item.s:'')}</b>
      <span class="twnav"><button data-twgstep="-1" ${ix>0?'':'disabled'}>‹</button><button data-twgstep="1" ${ix>=0&&ix<TWG.seq.length-1?'':'disabled'}>›</button></span></div>
      <div id="twGbkTxt" class="twart"><p class="note">${en?'Loading…':'불러오는 중…'}</p></div>`;
    twBookShowItem(TWG.bid, item);
    return;
  }
  const q=TWG.q.trim().toLowerCase();
  let listHtml='';
  if(q){
    const hits=TWG.toc.filter(x=>x.has && x.s.toLowerCase().includes(q)).slice(0,120);
    listHtml=hits.length?`<div class="twlist">${hits.map(x=>`<button data-twgtid="${x.id}">📄 <span>${esc(x.s)}</span><i>›</i></button>`).join('')}</div>`
      :`<p class="note">${en?'No matching headings found.':'제목에서 찾은 항목이 없어요.'}</p>`;
  } else {
    const kids=new Map();
    for(const t of TWG.toc){ const a=kids.get(t.pid)||[]; a.push(t); kids.set(t.pid,a); }
    const roots=kids.get(0)||TWG.toc.filter(x=>!TWG.toc.some(y=>y.id===x.pid));
    const renderNode=(t,depth)=>{
      const ch=kids.get(t.id)||[];
      if(ch.length){
        return `<details class="twfol"${depth===0&&roots.length<=3?' open':''}><summary>${esc(t.s)} <small>(${ch.length})</small></summary><div class="twlist">${t.has?`<button data-twgtid="${t.id}">📄 <span>${esc(t.s)}</span><i>›</i></button>`:''}${ch.map(c=>renderNode(c,depth+1)).join('')}</div></details>`;
      }
      return t.has?`<button data-twgtid="${t.id}">📄 <span>${esc(t.s)}</span><i>›</i></button>`:'';
    };
    const hasFolders=roots.some(r=>(kids.get(r.id)||[]).length>0);
    listHtml=hasFolders?roots.map(r=>renderNode(r,0)).join(''):`<div class="twlist">${roots.slice(0,300).map(r=>renderNode(r,0)).join('')}</div>`;
  }
  body.innerHTML=`${pills}
    <input id="twGbkQ" class="twq" type="search" value="${esc(TWG.q)}" placeholder="${en?'Search headings…':'제목 · 주제 검색…'}">
    <div id="twGbkList">${listHtml}</div>`;
}
async function twBookShowItem(bid, item){
  const box=$('#twGbkTxt'); if(!box||!item) return;
  const txt=await twBookText(bid, item);
  if(TWG.tid!==item.id||TWG.bid!==bid) return;
  const ps=txt.split(/\n{2,}/).filter(x=>x.trim());
  box.innerHTML=ps.length?ps.map(p=>`<p>${cmtHTML(p).replace(/\n/g,'<br>')}</p>`).join(''):`<p class="note">${TT('내용이 비어 있어요.','This entry is empty.')}</p>`;
  $('#gbkViewBody').scrollTop=0;
}

function twCloseAll(){ twMapCloseNow(); twBookCloseNow(); if(typeof ekClose==='function') ekClose(); }
function twStats(){ return {maps:twMapList().map(x=>({id:x.id,name:x.name,imgs:x.imgs})), books:twBookList().map(x=>({id:x.id,name:x.name,n:x.n}))}; }

/* 🧭 성경 화면 아래 '더보기' 원형 팝업: 읽기표 · 찬송가 · 지도 · 도서 (제자삶 바퀴와 같은 모양) */
const BW_PIE=(r0,r1,a0,a1)=>{ const P=(r,a)=>`${(r*Math.cos(a*Math.PI/180)).toFixed(2)} ${(r*Math.sin(a*Math.PI/180)).toFixed(2)}`; return `M${P(r0,a0)}L${P(r1,a0)}A${r1} ${r1} 0 0 1 ${P(r1,a1)}L${P(r0,a1)}A${r0} ${r0} 0 0 0 ${P(r0,a0)}Z`; };
function bWheelCloseNow(){ const o=$('#bWheelPop'); if(o) o.remove(); }
function bWheelClose(){ if($('#bWheelPop')&&history.state&&history.state.bwheel){ history.back(); return; } bWheelCloseNow(); }
function bWheelRun(fn){
  if(history.state&&history.state.bwheel){
    window.addEventListener('popstate',()=>setTimeout(fn,0),{once:true});
    history.back();
  } else { bWheelCloseNow(); fn(); }
}
function bWheelPop(){
  let o=$('#bWheelPop'); if(o){ bWheelClose(); return; }
  const en=HUB.en, mn=twMapList().length, bn=twBookList().length;
  const items=[
    {k:'vPlan', ic:'📅', name:en?'Plan':'읽기표', sub:'', color:'#2e7d5b', on:st.tab==='vPlan'},
    {k:'vHym',  ic:'🎵', name:en?'Hymns':'찬송가', sub:'', color:'#8b5a9e', on:st.tab==='vHym'},
    {k:'books', ic:'📚', name:en?'Books':'도서', sub:bn?(en?`${bn}`:`${bn}권`):(en?'Add':'추가'), color:'#c97a28', on:false},
    {k:'maps',  ic:'🗺️', name:en?'Maps':'지도', sub:mn?(en?`${mn}`:`${mn}권`):(en?'Add':'추가'), color:'#2f6db5', on:false}
  ];
  o=document.createElement('div'); o.id='bWheelPop'; o.setAttribute('data-noi18n','');
  o.innerHTML=`<div class="wpbox" role="dialog" aria-label="${en?'Bible Tools':'성경 더보기'}"><button class="wpgp" data-bw="manage" aria-label="${en?'Manage maps & books':'지도 · 도서 관리'}">📥<b>${en?'Manage':'관리'}</b></button><div class="wptit">${en?'Bible Tools':'성경 더보기'}</div><div class="wpsub">${en?'Plan · Hymns · Maps · Books':'읽기표 · 찬송가 · 지도 · 도서'}</div>
    <div class="wpwheel"><svg viewBox="-150 -150 300 300" class="wppie">${items.map((it,i)=>{
      const a0=-135+90*i, a1=a0+90, m=(a0+45)*Math.PI/180, tx=(88*Math.cos(m)).toFixed(1), ty=(88*Math.sin(m)).toFixed(1);
      const ey=(+ty-(it.sub?11:5)).toFixed(1), ny=(+ty+(it.sub?14:20)).toFixed(1), sy=(+ty+31).toFixed(1);
      return `<g class="wps${it.on?' on':''}" data-bw="${it.k}" style="--c:${it.color}" role="button" tabindex="0" aria-label="${esc(it.name)}"><path d="${BW_PIE(26,146,a0,a1)}"/><text x="${tx}" y="${ey}" class="wpe">${it.ic}</text><text x="${tx}" y="${ny}" class="wpn">${esc(it.name)}</text>${it.sub?`<text x="${tx}" y="${sy}" class="wpcnt">${esc(it.sub)}</text>`:''}</g>`;
    }).join('')}
      <circle r="20" class="wpc" data-bwclose role="button" tabindex="0" aria-label="${en?'Close':'닫기'}"/><text y="6" class="wpct" data-bwclose aria-hidden="true">✕</text></svg></div>
    <div class="wpfoot">${en?'Tap center ✕ or outside to close':'가운데 ✕ 작은 원이나 바깥을 누르면 닫혀요'}</div></div>`;
  document.body.appendChild(o); requestAnimationFrame(()=>o.classList.add('on'));
  const go=k=>{
    if(k==='vPlan'){ bWheelRun(()=>showTab('vPlan')); return; }
    if(k==='vHym'){ bWheelRun(()=>showTab('vHym')); return; }
    if(k==='maps'){
      bWheelRun(()=>{
        if(twMapList().length) twOpenMaps();
        else { showTab('vSet'); setTimeout(()=>{ const c=$('#mapCard'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); },80); toast(TT('먼저 지도 파일(.map.twm)을 넣어 주세요','Add a map file (.map.twm) first')); }
      }); return;
    }
    if(k==='books'){
      bWheelRun(()=>{
        if(twBookList().length) twOpenBooks();
        else { showTab('vSet'); setTimeout(()=>{ const c=$('#gbkCard'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); },80); toast(TT('먼저 도서 파일(.gbk.twm)을 넣어 주세요','Add a book file (.gbk.twm) first')); }
      }); return;
    }
    if(k==='manage'){
      bWheelRun(()=>{ showTab('vSet'); setTimeout(()=>{ const c=$('#mapCard'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); },80); });
    }
  };
  o.addEventListener('click',e=>{
    const hit=e.target.closest('[data-bw]'); if(hit){ go(hit.dataset.bw); return; }
    if(e.target.closest('[data-bwclose]')||!e.target.closest('.wpbox')||e.target.closest('.wpfoot')) bWheelClose();
  });
  o.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ e.preventDefault(); bWheelClose(); return; }
    if(e.key==='Enter'||e.key===' '){
      const hit=e.target.closest('[data-bw]'); if(hit){ e.preventDefault(); go(hit.dataset.bw); return; }
      if(e.target.closest('[data-bwclose]')){ e.preventDefault(); bWheelClose(); }
    }
  });
  try{ history.pushState({bwheel:1},''); }catch(e){}
}

/* 이벤트 바인딩 (설정 카드 · 지도 뷰어 · 도서 뷰어 · ESC · 뒤로가기) */
document.addEventListener('click', async e=>{
  const mo=e.target.closest('[data-twmapopen]');
  if(mo){ twOpenMaps(mo.dataset.twmapopen||null); return; }
  const md=e.target.closest('[data-twmapdel]');
  if(md){
    const L=twMapList(), x=L.find(y=>y.id===md.dataset.twmapdel); if(!x) return;
    if(!confirm(TT(`"${x.name}" 지도를 지울까요?`,`Delete "${x.name}"?`))) return;
    await idbDel('twmap:toc:'+x.id).catch(()=>{});
    for(const tid of (x.tids||[])) await idbDel(`twmap:item:${x.id}:${tid}`).catch(()=>{});
    LS.set('mv-maps', L.filter(y=>y.id!==x.id)); twMapCard(); toast(TT('지도를 지웠어요','Map deleted')); return;
  }
  const bo=e.target.closest('[data-twgbkopen]');
  if(bo){ twOpenBooks(bo.dataset.twgbkopen||null); return; }
  const bd=e.target.closest('[data-twgbkdel]');
  if(bd){
    const L=twBookList(), x=L.find(y=>y.id===bd.dataset.twgbkdel); if(!x) return;
    if(!confirm(TT(`"${x.name}" 도서를 지울까요?`,`Delete "${x.name}"?`))) return;
    await idbDel('twgbk:toc:'+x.id).catch(()=>{});
    for(let i=0;i<(x.chs||0);i++) await idbDel(`twgbk:ch:${x.id}:${i}`).catch(()=>{});
    LS.set('mv-books', L.filter(y=>y.id!==x.id)); twBookCard(); toast(TT('도서를 지웠어요','Book deleted')); return;
  }
});
$('#mapView').addEventListener('click', e=>{
  if(e.target===$('#mapView')||e.target.closest('[data-twmx]')){ twMapClose(); return; }
  const vr=e.target.closest('[data-vr]'); if(vr){ openVr(vr.dataset.vr); return; }
  const mod=e.target.closest('[data-twmmod]'); if(mod){ twMapLoadMod(mod.dataset.twmmod); return; }
  const tid=e.target.closest('[data-twmtid]'); if(tid){ TWM.tid=+tid.dataset.twmtid; TWM.zoom=1; twMapRender(); return; }
  if(e.target.closest('[data-twmback]')){ TWM.tid=null; TWM.zoom=1; twMapRevoke(); twMapRender(); return; }
  const stp=e.target.closest('[data-twmstep]');
  if(stp){ const ix=TWM.seq.indexOf(TWM.tid)+(+stp.dataset.twmstep); if(ix>=0&&ix<TWM.seq.length){ TWM.tid=TWM.seq[ix]; TWM.zoom=1; twMapRender(); } return; }
  const zm=e.target.closest('[data-twmz]');
  if(zm){ const d=+zm.dataset.twmz; TWM.zoom=d===0?1:Math.min(4,Math.max(1,+(TWM.zoom+d).toFixed(2))); twMapApplyZoom(); return; }
  if(e.target.id==='twMapImg'){ TWM.zoom=TWM.zoom>1.1?1:2; twMapApplyZoom(); }
});
$('#mapView').addEventListener('input', e=>{
  if(e.target.id==='twMapQ'){ TWM.q=e.target.value; twMapRender(); const inp=$('#twMapQ'); if(inp){ inp.focus(); inp.setSelectionRange(inp.value.length,inp.value.length); } }
});
$('#gbkView').addEventListener('click', e=>{
  if(e.target===$('#gbkView')||e.target.closest('[data-twgx]')){ twBookClose(); return; }
  const vr=e.target.closest('[data-vr]'); if(vr){ openVr(vr.dataset.vr); return; }
  const mod=e.target.closest('[data-twgmod]'); if(mod){ twBookLoadMod(mod.dataset.twgmod); return; }
  const tid=e.target.closest('[data-twgtid]'); if(tid){ TWG.tid=+tid.dataset.twgtid; twBookRender(); return; }
  if(e.target.closest('[data-twgback]')){ TWG.tid=null; twBookRender(); return; }
  const stp=e.target.closest('[data-twgstep]');
  if(stp){ const ix=TWG.seq.indexOf(TWG.tid)+(+stp.dataset.twgstep); if(ix>=0&&ix<TWG.seq.length){ TWG.tid=TWG.seq[ix]; twBookRender(); } return; }
});
$('#gbkView').addEventListener('input', e=>{
  if(e.target.id==='twGbkQ'){ TWG.q=e.target.value; twBookRender(); const inp=$('#twGbkQ'); if(inp){ inp.focus(); inp.setSelectionRange(inp.value.length,inp.value.length); } }
});
window.addEventListener('popstate', ()=>{
  if($('#bWheelPop')&&!(history.state&&history.state.bwheel)) bWheelCloseNow();
  if(!$('#mapView').classList.contains('hidden')&&!(history.state&&(history.state.vmap||history.state.vrp))) twMapCloseNow();
  if(!$('#gbkView').classList.contains('hidden')&&!(history.state&&(history.state.vgbk||history.state.vrp))) twBookCloseNow();
});
document.addEventListener('keydown', e=>{
  if(e.key!=='Escape') return;
  if($('#bWheelPop')){ e.preventDefault(); bWheelClose(); return; }
  if(!$('#vrPop').classList.contains('hidden')) return;
  if(!$('#mapView').classList.contains('hidden')){ e.preventDefault(); twMapClose(); return; }
  if(!$('#gbkView').classList.contains('hidden')){ e.preventDefault(); twBookClose(); }
});
twMapCard();
twBookCard();
