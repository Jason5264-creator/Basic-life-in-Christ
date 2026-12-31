/* 🔤 원어: 히브리어(구약) · 헬라어(신약) 단어마다 음역 · 뜻 · 스트롱 번호 · 문법 분석 (STEPBible TAHOT · TAGNT, CC BY 4.0) */
const OR={books:{},lex:{},morph:null};
const ORKO={Function:{Adjective:'형용사',Adverb:'부사','Adverb or adverb and particle combined':'부사',Conjunction:'접속사','Correlative or Interrogative pronoun':'상관 · 의문 대명사','Correlative pronoun':'상관 대명사','Definite article':'정관사','Demonstrative pronoun':'지시 대명사','Indefinite pronoun':'부정 대명사',Interjection:'감탄사','Interrogative Particle':'의문 불변사','Interrogative pronoun':'의문 대명사','Negative Particle':'부정 불변사',Noun:'명사',Particle:'불변사','Particle or Disjunctive':'불변사','Personal pronoun':'인칭 대명사','Possessive pronoun':'소유 대명사',Preposition:'전치사',Pronoun:'대명사','Reciprocal pronoun':'상호 대명사','Reflexive pronoun':'재귀 대명사','Relative pronoun':'관계 대명사',Suffix:'접미사',Verb:'동사'},
  Case:{Accusative:'대격(목적격)',Dative:'여격',Genitive:'속격',Nominative:'주격',Vocative:'호격'},
  Number:{Dual:'쌍수',Plural:'복수',Singular:'단수'},
  Gender:{'Either gender':'남 · 여성',Feminine:'여성',Masculine:'남성',Neuter:'중성',Location:'지명',Title:'칭호'},
  Extra:{'Attic Greek form':'앗티카 형태',Comparative:'비교급','Contracted form':'축약형','Indeclinable Letter':'불변 문자',Interrogative:'의문',Negative:'부정',Superlative:'최상급'},
  'Name type':{Gentilic:'민족 이름',Individual:'사람 이름','Individual Gentilic':'사람 · 민족 이름',Location:'땅 이름','Location Gentilic':'땅 · 민족 이름','Person Gentilic':'민족 이름',Title:'칭호'},
  'Adj.Numb.':{'Indeclinable Numeral':'불변 수사'},
  Person:{'1st':'1인칭','1st Person':'1인칭',First:'1인칭','2nd':'2인칭','2nd Person':'2인칭',Second:'2인칭','2nd Singular':'2인칭 단수','3rd':'3인칭',Third:'3인칭'},
  'Original language':{'Title Transcribed from Aramaic':'아람어 칭호 음역','Transcribed from Aramaic':'아람어 음역','Transcribed from Hebrew':'히브리어 음역'},
  Tense:{'2nd Aorist':'제2부정과거','2nd Future':'제2미래','2nd Perfect':'제2완료','2nd Pluperfect':'제2과거완료',Aorist:'부정과거',Future:'미래',Imperfect:'미완료',Perfect:'완료',Pluperfect:'과거완료',Present:'현재'},
  Voice:{Active:'능동태',Middle:'중간태','Middle Deponent':'중간태 디포넌트(뜻은 능동)','Middle or Passive':'중간 · 수동태','Middle or Passive Deponent':'중간 · 수동 디포넌트(뜻은 능동)',Passive:'수동태','Passive Deponent':'수동 디포넌트(뜻은 능동)'},
  Mood:{Imperative:'명령법',Indicative:'직설법',Optative:'희구법',Subjunctive:'가정법'},
  Form:{Common:'보통',Conditional:'조건',Consecutive:'연속','Conjunction+Imperfect':'접속사 + 미완료','Consecutive Imperfect':'와우 연속 미완료','Consecutive Perfect':'와우 연속 완료',Definite:'한정','Definite article (Aramaic)':'정관사(아람어)','Definite article (Hebrew)':'정관사',Demonstrative:'지시',Directional:'방향의 헤',Gentilic:'민족 이름',Imperative:'명령형',Imperfect:'미완료',Infinitive:'부정사',Interjection:'감탄',Interrogative:'의문',Negative:'부정',Numerical:'수사','Numerical position':'서수','Object indicator':'목적어 표지','Paragogic Hé':'덧붙인 헤','Paragogic Nun':'덧붙인 눈',Participle:'분사','Participle passive':'수동 분사',Perfect:'완료',Personal:'인칭',Proper:'고유',Relative:'관계',Title:'칭호'},
  State:{Absolute:'절대형',Construct:'연계형',Definite:'한정형'},
  Stem:{Aphel:'아펠',Haphel:'하펠',Hiphil:'히필(사역)',Hishtaphel:'히스타펠',Hithpael:'히트파엘(재귀 · 강조)',Hitpaal:'히트파알',Hitpael:'히트파엘(재귀 · 강조)',Hitpeel:'히트페엘',Hophal:'호팔(사역 수동)',Hothpaal:'호트파알',Ishtaphel:'이스타펠',Niphal:'니팔(수동 · 재귀)',Nithpael:'니트파엘',Pael:'파엘',Peal:'페알',Peil:'페일',Piel:'피엘(강조)',Pual:'푸알(강조 수동)',Qal:'칼(기본)',Shaphel:'샤펠',Tiphil:'티필'}};
const orMorph = code => { const p=OR.morph&&OR.morph[code]; if(!p) return code||'';
  return p.map(([k,v])=>HUB.en?v:((ORKO[k]||{})[v]||v)).filter(Boolean).join(' · '); };
async function orGet(key,file){
  let v=await idbGet('orig:'+key).catch(()=>null); if(v) return v;
  const r=await fetch('bible/orig/'+file); if(!r.ok) throw new Error('HTTP '+r.status);
  v=JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
  idbSet('orig:'+key,v).catch(()=>{}); return v; }
function orFont(){ if(document.getElementById('gf-he')) return; const l=document.createElement('link'); l.id='gf-he'; l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family=Noto+Serif+Hebrew:wght@400;700&display=swap'; document.head.appendChild(l); }
/* 🔤 원전 분해 파일 (베들레헴 성경 .sdb 등): 단어마다 원어 · 기본형 · 스트롱 번호 · 음역 · 한국어 문법 · 한국어 뜻 */
const WD={meta:LS.get('mv-wd',null), books:{}, msg:null};
async function wdBook(b){ if(!WD.meta) return null; if(WD.books[b]!==undefined) return WD.books[b]; const v=await idbGet('wd:b'+b).catch(()=>null); WD.books[b]=v||null; return WD.books[b]; }
async function wdLoad(keys){ if(!WD.meta) return false; for(const b of new Set(keys.map(k=>+k.split('.')[0]))) await wdBook(b); return keys.some(k=>wdWords(k).length); }
function wdWords(k){ const [b,c,v]=k.split('.').map(Number), B=WD.books[b]; return B&&B[c-1]&&B[c-1][v-1]||[]; }
function wdLine(l){                    // [원어] (기본 <WH430> [기본형] 음역)@문법 # 한국어 뜻*
  l=l.trim(); if(!l) return null;
  const sm=l.match(/<W+H?([HG])H?(\d+)[A-Za-z]?\)?>/); if(!sm) return null;
  const surf=(l.match(/^\[([^\]]*)\]/)||l.match(/^(\S+)\s*\(/)||[])[1]||'';
  const after=l.slice(l.indexOf(sm[0])+sm[0].length), lem=(after.match(/^\s*\[([^\]]*)\]/)||[])[1]||'';
  const tr=(after.replace(/^\s*\[[^\]]*\]/,'').match(/^\s*([^)@]*)\)/)||[])[1]||'';
  let gram='', gloss='', at=l.indexOf('@'), hs=l.lastIndexOf(' # ');
  if(at>=0){ gram=(hs>at?l.slice(at+1,hs):l.slice(at+1)); } else { const p=l.indexOf(')',l.indexOf(sm[0])); gram=p>=0?l.slice(p+1,hs>p?hs:undefined):''; }
  if(hs>=0) gloss=l.slice(hs+3);
  const cl=s=>s.replace(/\*+\s*$/,'').replace(/\s+/g,' ').trim();
  gloss=cl(gloss); if(gloss==='_') gloss='';
  return [surf.trim(), sm[1]+(+sm[2]), lem.trim(), tr.trim(), cl(gram).replace(/^[,\s]+/,''), gloss]; }
function wdProg(msg,kind){ if(msg) toast(msg,kind==='err'?9000:6000); WD.msg=[msg,kind]; const el=$('#wdStat'); if(el){ el.textContent=msg||''; el.className='note cmtstat'+(kind?' '+kind:''); el.hidden=!msg; } }
async function wdImport(file){
  if(await fbRestore(file).catch(()=>false)) return;
  wdProg(TT(`원전 분해 파일을 읽는 중… (${file.name}, ${(file.size/1048576).toFixed(1)}MB) 잠시만 기다려 주세요`,`Reading the word-analysis file… (${file.name}, ${(file.size/1048576).toFixed(1)} MB) Please wait`));
  try{
    let name=file.name, buf;
    try{ buf=await file.arrayBuffer(); }catch(e){ throw new Error(TT('폰에서 파일을 열지 못했어요. 파일을 "내 파일 · 다운로드" 폴더에 내려받은 뒤 거기서 골라 주세요.','Couldn’t open the file on this phone. Download it to your Downloads folder first and pick it from there.')); }
    let u=new Uint8Array(buf.slice(0,4));
    if(u[0]===0x50&&u[1]===0x4B){ const z=await unzipFirst(buf); name=z.name; buf=z.buf; }
    else if(u[0]===0x1F&&u[1]===0x8B){ buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
    if(new TextDecoder().decode(new Uint8Array(buf.slice(0,15)))!=='SQLite format 3') throw new Error(TT('원전 분해 파일이 아니거나 잠긴 파일이에요. 베들레헴 성경의 원전 분해 파일(.sdb)이나 그 .zip을 골라 주세요.','Not a word-analysis file, or it is locked. Please pick a Bethlehem Bible word-analysis file (.sdb) or its .zip.'));
    const SQL=await loadSql(); const db=new SQL.Database(new Uint8Array(buf)); buf=null;
    let books=BOOKS.map(()=>[]), nv=0, nw=0;
    try{
      const q=sql=>{ try{ const r=db.exec(sql); return r[0]?r[0].values:[]; }catch(e){ return []; } };
      const tabs=q("SELECT name FROM sqlite_master WHERE type='table'").map(r=>String(r[0]));
      const vt=findVerseTable(db,tabs); if(!vt) throw new Error(TT('파일에서 성경 구절 표를 찾지 못했어요.','No verse table found in the file.'));
      const one=q(`SELECT "${vt.x}" FROM "${vt.t}" LIMIT 50`).map(r=>String(r[0]||'')).join('\n');
      if(!/<W+H?[HG]H?\d+/.test(one)) throw new Error(TT('스트롱 번호(<WH…> · <WG…>)가 붙은 원전 분해 파일이 아니에요. 성경 본문 파일이면 설정 › 번역본에서 넣어 주세요.','This isn’t a word-analysis file with Strong’s tags (<WH…> · <WG…>). If it is a Bible text, add it under Settings › Translations.'));
      const maxB=q(`SELECT MAX("${vt.b}") FROM "${vt.t}"`)[0][0], myb=+maxB>66, idx=new Map(MYB_NUM.map((n,i)=>[n,i]));
      for(let b0=1;b0<=(myb?+maxB:66);b0++){
        const rows=q(`SELECT "${vt.c}","${vt.v}","${vt.x}" FROM "${vt.t}" WHERE "${vt.b}"=${b0}`); if(!rows.length) continue;
        const b=myb?(idx.has(b0)?idx.get(b0):-1):b0-1; if(!(b>=0&&b<66)) continue;
        for(const [c,v,t] of rows){ const ws=String(t||'').split(/\r?\n/).map(wdLine).filter(Boolean); if(!ws.length||!(c>0&&v>0)) continue;
          const ch=books[b][c-1]||(books[b][c-1]=[]); ch[v-1]=ws; nv++; nw+=ws.length; }
        if(b0%6===0) wdProg(TT(`원전 분해 파일을 읽는 중… ${BOOKS[b]&&BOOKS[b][0]||''} (${b0}/66)`,`Reading the word-analysis file… (${b0}/66)`));
        await new Promise(r=>setTimeout(r,0));
      }
    } finally { db.close(); }
    if(!nv) throw new Error(TT('원전 분해 내용을 찾지 못했어요.','No word analysis was found.'));
    for(let b=0;b<66;b++){ for(const ch of books[b]) if(ch) for(let i=0;i<ch.length;i++) if(!ch[i]) ch[i]=[]; for(let i=0;i<books[b].length;i++) if(!books[b][i]) books[b][i]=[];
      if(books[b].length) await idbSet('wd:b'+b,books[b]); else await idbDel('wd:b'+b).catch(()=>{}); }
    WD.meta={name:name.replace(/\.(sdb|zip|db|sqlite3?)$/i,''),nv,nw}; LS.set('mv-wd',WD.meta); WD.books={}; books=null;
    wdProg(TT(`✅ 원전 분해를 넣었어요: ${WD.meta.name} (${nv.toLocaleString()}절 · ${nw.toLocaleString()}단어)`,`✅ Word analysis added: ${WD.meta.name} (${nv.toLocaleString()} verses · ${nw.toLocaleString()} words)`),'ok'); wdCard();
  }catch(e){ wdProg('⚠️ '+TT('넣지 못했어요: ','Import failed: ')+(e&&e.message||e),'err'); }
}
function wdCard(){ const el=$('#wdCard'); if(!el) return; const m=WD.msg||['',''], M=WD.meta;
  el.innerHTML=`<h3>🔤 ${TT('원전 분해','Word analysis')}</h3>
    ${M?`<div class="cmtrow"><span>${esc(M.name)}<small>${TT(`${M.nv.toLocaleString()}절 · ${M.nw.toLocaleString()}단어`,`${M.nv.toLocaleString()} verses · ${M.nw.toLocaleString()} words`)}</small></span><button data-wddel aria-label="${TT('지우기','Delete')}">✕</button></div>`:''}
    <label class="big ghost" style="cursor:pointer;margin-top:10px;display:block;text-align:center">📥 ${M?TT('다른 원전 분해 파일로 바꾸기','Replace with another file'):TT('원전 분해 파일 넣기 (.sdb)','Add a word-analysis file (.sdb)')}<input type="file" id="wdFile" hidden></label>
    ${M?fbBtn('wd'):''}
    <p id="wdStat" class="note cmtstat ${m[1]||''}" ${m[0]?'':'hidden'}>${esc(m[0]||'')}</p>
    <p class="note">${TT('베들레헴 성경의 원전 분해 파일(.sdb, 또는 그 .zip)을 넣으면 단어마다 원어 · 기본형 · 스트롱 번호 · 한글 음역 · 문법 · 한국어 뜻이 나와요. <b>📖 사전</b>을 켜고 한국어 성경의 단어를 누르면 그 단어와 짝인 원어를 찾아 표시해 주고, 구절을 고른 뒤 <b>🔤 원어</b>에서도 볼 수 있어요. 이 폰에만 저장되고 백업에는 들어가지 않아요.','Add a Bethlehem Bible word-analysis file (.sdb, or its .zip) to see each word’s original form, lemma, Strong’s number, Korean transliteration, grammar and Korean meaning. With <b>📖 Lookup</b> on, tapping a word in a Korean Bible marks its matching original word; it also shows in <b>🔤 Original</b> after selecting verses. Stored on this phone only, not in backups.')}</p>`;
  $('#wdFile').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) wdImport(f); }; }
document.addEventListener('click',async e=>{ if(!e.target.closest('#wdCard [data-wddel]')) return; if(!confirm(TT('원전 분해 자료를 이 폰에서 지울까요?','Remove the word analysis from this phone?'))) return;
  for(let b=0;b<66;b++) await idbDel('wd:b'+b).catch(()=>{}); WD.meta=null; WD.books={}; WD.msg=null; LS.set('mv-wd',null); wdCard(); toast(TT('지웠어요','Removed')); });
wdCard();
/* 한국어 단어 ↔ 원전 분해의 한국어 뜻 짝 찾기 */
function wdHits(ws,word){ const t=String(word).normalize('NFC').toLowerCase().replace(/[^가-힣a-z0-9]/g,''); if(!t) return [];
  const ex=[], near=[];
  ws.forEach((x,i)=>{ const g=String(x[5]||''); if(!g) return; const hj=/\([㐀-鿿]+\)/.test(g); let base=g.replace(/\([^)]*\)/g,''); if(!base.replace(/[^가-힣a-z0-9]/gi,'')) base=g.replace(/[()]/g,'');
    const ps=base.split(/[,\/]/).map(p=>p.replace(/[^가-힣a-z0-9]/gi,'').toLowerCase()).filter(Boolean);
    if(ps.some(p=>p===t)) ex.push(i);
    else if(ps.some(p=>(p.length>=2&&(t.includes(p)||(t.length>=2&&p.includes(t))))||(hj&&p.length===1&&t.includes(p))||(p.length===1&&t.length>=2&&t.startsWith(p)&&!/[을를이가은는에의도과와로께서]/.test(p)))) near.push(i); });
  return ex.length?ex:near; }
/* 스트롱 번호 → STEP 사전 항목 (같은 절의 STEP 단어 번호를 먼저) */
function wdLex(sid,k){ const l=sid[0]==='H'?'h':'g', lex=OR.lex[l]; if(!lex) return null; const pad=sid[0]+String(sid.slice(1)).padStart(4,'0');
  const sw=k?orWords(k).map(w=>(String(w[3]).match(/[HG]\d+[A-Za-z]?/g)||[])).flat():[]; const s=sw.find(x=>x.replace(/[A-Za-z]$/,'')===pad&&lex[x]);
  if(s) return lex[s]; if(lex[pad]) return lex[pad]; const any=Object.keys(lex).find(x=>x.startsWith(pad)&&/^[HG]\d{4}[A-Za-z]$/.test(x)); return any?lex[any]:null; }
function wdBtns(ws,he,sel,hits,attr){ return `<div class="orws${he?' he':''}">${ws.map((x,i)=>`<button class="orw${i===sel?' on':''}${hits.includes(i)?' hit':''}" ${attr}="${i}"><span class="o">${esc(x[0])}</span><span class="t">${esc(x[3])}</span><span class="g">${esc(x[5]||'—')}</span></button>`).join('')}</div>`; }
function wdDetail(x,he,k){ const L=wdLex(x[1],k), M=(typeof DIC!=='undefined'&&DIC.idx)||null;
  const my=M?(M.get(dicNorm(x[1]))||[]):[];
  return `<div class="ordet"><div class="seg">${x[0]&&x[0]!==x[2]?`<span class="he" style="font-size:20px">${esc(x[0])}</span> → `:''}<b class="lm${he?' he':''}">${esc(x[2]||x[0])}</b> <i>${esc(x[3])}</i>
    <div><b>${esc(x[1])}</b>${x[5]?` · ${TT('뜻','meaning')}: <b>${esc(x[5])}</b>`:''}</div>
    ${x[4]?`<div class="mp">${esc(x[4])}</div>`:''}
    ${L?`<div class="df">${esc(L[0]||'')} ${esc(L[1]||'')} — ${esc(L[2]||'')}${L[3]?'\n'+esc(String(L[3]).replace(/_{2,}/g,'')):''}</div>`:''}</div></div>${my.length?`<div class="dpsub">📚 ${TT('내 사전','My dictionaries')}</div>`+dicEntHTML(my,4):''}`; }
let ORK=null, ORW=null, ORWD=false;
async function openOrPick(keys,o){
  ORK=sortKeys(keys).slice(0,6); ORW=null; const en=HUB.en;
  $('#orPickTitle').textContent=`🔤 ${en?'Original':'원어'} · ${selRef(keys)}`;
  $('#orPickBody').innerHTML=`<p class="note">${en?'Loading the original text… (first time only, internet needed)':'원어 자료를 받는 중이에요… (처음 한 번만, 인터넷 필요)'}</p>`;
  $('#orPick').classList.remove('hidden'); if(o&&o.replace&&history.state&&history.state.vdic) history.replaceState({vor:1},''); else history.pushState({vor:1},'');
  const bs=[...new Set(ORK.map(k=>+k.split('.')[0]))];
  ORWD=await wdLoad(ORK).catch(()=>false);
  try{
    if(bs.some(b=>b<39)) orFont();
    const L=[...new Set(bs.map(b=>b<39?'h':'g'))];
    [OR.morph]=await Promise.all([OR.morph||orGet('morph','morph.json.gz'), ...bs.map(async b=>{ OR.books[b]=OR.books[b]||await orGet('b'+b,b+'.json.gz'); }), ...L.map(async l=>{ OR.lex[l]=OR.lex[l]||await orGet('lex-'+l,'lex-'+l+'.json.gz'); })]);
  }catch(e){ if(!ORWD){ $('#orPickBody').innerHTML=`<p class="note">${en?'Couldn’t load the original text. Check the internet and try again.':'원어 자료를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'}<br><small>${esc(e.message)}</small></p>`; return; } }
  if(o&&o.sel>=0&&o.src===(ORWD&&LS.get('mv-orsrc','wd')!=='step'?'wd':'step')) ORW={k:ORK[0],i:o.sel};
  orRender();
  if(ORW){ const d=$('#orPickBody .ordet'); if(d) setTimeout(()=>d.scrollIntoView({block:'nearest'}),50); }
}
function orWords(k){ const [b,c,v]=k.split('.').map(Number); return ((OR.books[b]||[])[c-1]||[])[v-1]||[]; }
const orClean = t => String(t||'').replace(/\//g,'');
const orGloss = t => orClean(t).replace(/<obj\.>/gi, HUB.en?'(obj.)':'(목적어)').replace(/<([^<>]+)>/g,'($1)');
function orRender(){
  const en=HUB.en;
  if(ORWD){ const src=LS.get('mv-orsrc','wd'), tg=`<div class="hyseg sm orsrc"><button data-orsrc="wd"${src!=='step'?' class="on"':''}>🔤 ${TT('원전 분해','Word analysis')}</button><button data-orsrc="step"${src==='step'?' class="on"':''}>STEP ${TT('원어 자료','data')}</button></div>`;
    if(src!=='step'){ let h=tg+`<p class="note" style="margin:2px 2px 6px">${TT('<b>원어 단어를 누르면</b> 기본형 · 스트롱 번호 · 문법 · 한국어 뜻이 나와요.','<b>Tap a word</b> for its lemma, Strong’s number, grammar and Korean meaning.')}</p>`;
      for(const k of ORK){ const b=+k.split('.')[0], ws=wdWords(k), he=b<39;
        h+=`<div class="orv"><h5>${esc(selRef([k]))} · ${he?TT('히브리어','Hebrew'):TT('헬라어','Greek')}</h5>`;
        if(!ws.length){ h+=`<p class="note">${TT('이 구절은 원전 분해 자료가 없어요.','No word analysis for this verse.')}</p></div>`; continue; }
        h+=wdBtns(ws,he,ORW&&ORW.k===k?ORW.i:-1,[],'data-wdw').replace(/data-wdw="(\d+)"/g,`data-wdw="${k}|$1"`);
        if(ORW&&ORW.k===k) h+=wdDetail(ws[ORW.i],he,k);
        h+=`</div>`; }
      h+=`<p class="note" style="margin-top:14px;font-size:12px">${TT('원전 분해: ','Word analysis: ')}${esc(WD.meta.name)} (${TT('내가 넣은 파일','your file')})</p>`;
      $('#orPickBody').innerHTML=h; return; }
  }
  let h=`<p class="note" style="margin:2px 2px 6px">${en?'<b>Tap a word</b> for its dictionary form, meaning and grammar.':'<b>단어를 누르면</b> 사전형 · 뜻 · 문법 분석이 나와요.'}</p>`;
  for(const k of ORK){
    const [b,c,v]=k.split('.').map(Number), ws=orWords(k), he=b<39;
    h+=`<div class="orv"><h5>${esc(selRef([k]))} · ${he?(en?'Hebrew':'히브리어'):(en?'Greek':'헬라어')}</h5>`;
    if(!ws.length){ h+=`<p class="note">${en?'No original-language data for this verse.':'이 구절은 원어 자료가 없어요.'}</p></div>`; continue; }
    h+=`<div class="orws${he?' he':''}">${ws.map((w,i)=>`<button class="orw${ORW&&ORW.k===k&&ORW.i===i?' on':''}" data-orw="${k}|${i}"><span class="o">${esc(orClean(w[0]))}</span><span class="t">${esc(orClean(w[1]))}</span><span class="g">${esc(orGloss(w[2]))}</span></button>`).join('')}</div>`;
    if(ORW&&ORW.k===k) h+=orDetail(ws[ORW.i], he);
    h+=`</div>`;
  }
  h+=`<p class="note" style="margin-top:14px;font-size:12px">${en?'Original text: STEPBible.org TAHOT · TAGNT (Tyndale House, Cambridge), CC BY 4.0. New Testament follows the Textus Receptus.':'원어 자료: STEPBible.org TAHOT · TAGNT (영국 케임브리지 틴데일 하우스), CC BY 4.0. 신약은 공인본문(TR) 기준이에요.'}</p>`;
  $('#orPickBody').innerHTML=(ORWD?`<div class="hyseg sm orsrc"><button data-orsrc="wd">🔤 ${TT('원전 분해','Word analysis')}</button><button data-orsrc="step" class="on">STEP ${TT('원어 자료','data')}</button></div>`:'')+h;
}
function orDetail(w, he){
  const en=HUB.en, lex=OR.lex[he?'h':'g']||{};
  const words=String(w[0]).split('/'), sts=String(w[3]).split('/'), ms=String(w[4]).split('/'), lang=he&&ms[0]?ms[0][0]:'';
  let segs='';
  sts.forEach((sraw,i)=>{
    const sid=(sraw.match(/[HG]\d+[A-Za-z]?/)||[''])[0], L=lex[sid]||[], main=/\{/.test(sraw)||sts.length===1;
    const mc=ms[i]? (i===0||!he?ms[i]:lang+ms[i]) : '';
    segs+=`<div class="seg">${he&&words.length>1?`<span class="he" style="font-size:20px">${esc(words[i]||'')}</span> `:''}<b class="lm${he?' he':''}">${esc(L[0]||'')}</b> <i>${esc(L[1]||'')}</i>
      <div>${sid?`<b>${esc(sid)}</b> · `:''}${esc(L[2]||'')}${main&&sts.length>1?` <small>(${en?'main word':'중심 단어'})</small>`:''}</div>
      ${mc?`<div class="mp">${esc(orMorph(mc))}</div>`:''}
      ${main&&L[3]?`<div class="df">${esc(String(L[3]).replace(/_{2,}/g,''))}</div>`:''}</div>`;
  });
  return `<div class="ordet">${segs}</div>`;
}
function closeOrNow(){ $('#orPick').classList.add('hidden'); }
function closeOr(){ if(history.state&&history.state.vor) history.back(); else closeOrNow(); }
window.addEventListener('popstate',()=>{ if(!$('#orPick').classList.contains('hidden')) closeOrNow(); });
$('#orPick').addEventListener('click',e=>{
  if(e.target===$('#orPick')||e.target.closest('[data-orx]')){ closeOr(); return; }
  const sw=e.target.closest('[data-orsrc]'); if(sw){ LS.set('mv-orsrc',sw.dataset.orsrc); ORW=null; orRender(); return; }
  const b=e.target.closest('[data-orw],[data-wdw]'); if(!b) return;
  const [k,i]=(b.dataset.orw||b.dataset.wdw).split('|'); ORW = ORW&&ORW.k===k&&ORW.i===+i ? null : {k,i:+i};
  const top=$('#orPickBody').scrollTop; orRender(); $('#orPickBody').scrollTop=top;
  const d=$('#orPickBody .ordet'); if(d) d.scrollIntoView({block:'nearest'});
});
