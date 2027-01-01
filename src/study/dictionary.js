/* 📖 사전 모드: 켜 두면 단어를 누를 때(컴퓨터는 마우스를 올려 둘 때) 내 사전 · 원어 · 인터넷 사전에서 뜻을 보여 줘요 */
const DIC={on:!!LS.get('mv-dic',false), idx:null, idxP:null, cur:null, hist:false, ht:null, ws:null, sel:-1};
const dicList=()=>LS.get('mv-dics',[]);
function dicNorm(s){ s=String(s||'').normalize('NFC').toLowerCase().replace(/[\s\u00a0·.,;:!?"“”‘’'()\[\]{}<>«»*_~`]/g,'');
  const m=s.match(/^([hg])0*(\d+)([a-z]?)$/); return m?m[1]+m[2]+m[3]:s; }
function dicKeys(h){ const k=new Set([dicNorm(h)]); const a=String(h).split(/[(\[（,;/]/)[0]; if(a.trim()) k.add(dicNorm(a)); k.delete(''); return [...k]; }
const EN_IRR=(()=>{ const o={}; 'man:men woman:women child:children foot:feet tooth:teeth mouse:mice goose:geese ox:oxen person:people be:is,are,was,were,been,am,art,wast,wert have:has,had,hath,hast,hadst do:did,done,doth,dost,does,didst go:went,gone,goeth say:said,saith,saidst see:saw,seen come:came take:took,taken give:gave,given make:made know:knew,known speak:spake,spoke,spoken bring:brought think:thought seek:sought teach:taught buy:bought fight:fought catch:caught find:found begin:began,begun eat:ate,eaten fall:fell,fallen stand:stood understand:understood sit:sat run:ran write:wrote,written bear:bore,born,borne slay:slew,slain rise:rose,risen arise:arose,arisen choose:chose,chosen draw:drew,drawn drink:drank,drunk sing:sang,sung swear:sware,swore,sworn tell:told sell:sold hear:heard keep:kept sleep:slept weep:wept leave:left feel:felt meet:met lead:led feed:fed flee:fled send:sent spend:spent build:built lose:lost hold:held behold:beheld get:got,gotten forget:forgot,forgotten forgive:forgave,forgiven lie:lay,lain lay:laid pay:paid smite:smote,smitten break:broke,brake,broken shake:shook,shaken forsake:forsook,forsaken wake:woke,awoke,awake ride:rode,ridden hide:hid,hidden fly:flew,flown grow:grew,grown throw:threw,thrown blow:blew,blown win:won shine:shone strike:struck stick:stuck hang:hung dig:dug wear:wore,worn tear:tore,torn steal:stole,stolen freeze:froze,frozen drive:drove,driven give:gave shall:shalt will:wilt,wouldst can:canst,couldst thou:thee,thy,thine,ye,you this:these that:those burn:burnt dwell:dwelt become:became beseech:besought beat:beaten show:shown,shewn sow:sown melt:molten overlay:overlaid deal:dealt cherub:cherubim,cherubims staff:staves give:gavest,givest good:better,best bad:worse,worst much:more,most little:less,least far:further,furthest,farther,farthest'.split(' ').forEach(x=>{ const [b,f]=x.split(':'); f.split(',').forEach(y=>{ (o[y]=o[y]||[]).push(b); }); }); return o; })();
/* 영국식 철자 → 미국식: colour → color, centre → center, realise → realize, defence → defense, grey → gray …
   (원래 철자로 먼저 찾고, 없을 때만 미국식으로 찾아요. honoured · travelled처럼 끝말이 붙어도 돼요) */
const EN_UK={odour:'odor',odours:'odors',grey:'gray',greys:'grays',plough:'plow',ploughs:'plows',ploughman:'plowman',ploughshare:'plowshare',judgement:'judgment',judgements:'judgments',acknowledgement:'acknowledgment',cheque:'check',tyre:'tire',gaol:'jail',gaoler:'jailer',programme:'program',mould:'mold',moult:'molt',smoulder:'smolder',aeroplane:'airplane',draught:'draft',pyjamas:'pajamas',aluminium:'aluminum',kerb:'curb',storey:'story',sulphur:'sulfur',jewellery:'jewelry',behove:'behoove',connexion:'connection',waggon:'wagon',mum:'mom',arse:'ass',whilst:'while',amongst:'among',learnt:'learned',spelt:'spelled',dreamt:'dreamed',burnt:'burned',spoilt:'spoiled',towards:'toward',afterwards:'afterward',practise:'practice',licence:'license',enquire:'inquire',enquiry:'inquiry',axe:'ax',sceptic:'skeptic',sceptical:'skeptical',moustache:'mustache',manoeuvre:'maneuver',fulfil:'fulfill',fulfilment:'fulfillment',instil:'instill',enrol:'enroll',skilful:'skillful',wilful:'willful',cosy:'cozy',sabre:'saber',ageing:'aging',analogue:'analog',catalogue:'catalog',dialogue:'dialog',neighbourhood:'neighborhood'};
function enUS(x){ const r=[]; if(EN_UK[x]) r.push(EN_UK[x]);
  for(const [a,c] of [[/^(.{3,})our(ite|ful|less|able|ably|er)?$/,'$1or$2'],[/^(.{3,})ourites$/,'$1orites'],[/^(.{2,}[^aeiou])re$/,'$1er'],[/is(e|ation|er)$/,'iz$1'],[/yse$/,'yze'],[/llor$/,'lor'],[/ence$/,'ense'],[/ogue$/,'og'],[/ae/g,'e'],[/oe/g,'e']]){ const y=x.replace(a,c); if(y!==x) r.push(y); }
  return r; }
function dicCands(w){ const n=dicNorm(w), out=[n];
  if(/[가-힣]/.test(n)){ const min=n.length<=2?1:2; for(let i=n.length-1;i>=min;i--) out.push(n.slice(0,i)); }
  else if(/^[a-z]/.test(n)){ const b=n.replace(/['’]s$/,'');
    out.push(b, b.replace(/ies$/,'y'), b.replace(/es$/,''), b.replace(/s$/,''), b.replace(/(eth|est)$/,''), b.replace(/(eth|est)$/,'e'), b.replace(/ied$/,'y'), b.replace(/ed$/,''), b.replace(/ed$/,'e'), b.replace(/d$/,''), b.replace(/ing$/,''), b.replace(/ing$/,'e'), b.replace(/(.)\1(ed|ing|eth|est)$/,'$1'), b.replace(/ly$/,''), b.replace(/ness$/,''), ...(EN_IRR[b]||[]), b.replace(/ier$/,'y'), b.replace(/iest$/,'y'), b.replace(/ily$/,'y'), b.replace(/(.)\1(er|est)$/,'$1'), b.replace(/(er|est)$/,''), b.replace(/(er|est)$/,'e'), b.replace(/ves$/,'f'), b.replace(/ves$/,'fe'), b.replace(/ying$/,'ie')); out.push(...[...new Set(out)].flatMap(enUS)); }
  else if(/[\u0980-\u09FF]/.test(n)){ for(const sf of ['গুলোকে','গুলিকে','গুলোর','গুলির','গুলো','গুলি','দেরকে','দের','কেই','তেই','েরই','টিকে','টির','টাকে','টার','টি','টা','রাই','রা','কে','তে','ের','য়ের','য়','র','ে','ই','ও']) if(n.endsWith(sf)&&n.length>sf.length+1) out.push(n.slice(0,-sf.length)); }
  return [...new Set(out)].filter(x=>x&&x.length>0); }
const dicTx=t=>String(t||'').replace(/\u0001[^\u0002]*\u0002([^\u0003]*)\u0003/g,'$1').trim();
/* 사전 파일 읽기 */
async function dicParseSql(buf){
  const SQL=await loadSql(); let db;
  try{ db=new SQL.Database(new Uint8Array(buf)); db.exec('SELECT 1 FROM sqlite_master LIMIT 1'); }
  catch(e){ throw new Error(TT('잠긴(암호가 걸린) 파일이거나 사전 파일이 아니에요. 무료로 공개된 잠기지 않은 사전만 읽을 수 있어요.','This file is locked (encrypted) or not a dictionary. Only free, unlocked dictionaries can be read.')); }
  try{
    const q=sql=>{ try{ const r=db.exec(sql); return r[0]?r[0].values:[]; }catch(e){ return []; } };
    const tabs=q("SELECT name FROM sqlite_master WHERE type='table'").map(r=>String(r[0]));
    const has=n=>tabs.find(t=>t.toLowerCase()===n);
    const meta=tab=>{ const r=q(`SELECT * FROM "${tab}" LIMIT 1`), c=sqlCols(db,tab); return r[0]?Object.fromEntries(c.map((x,i)=>[x.toLowerCase(),r[0][i]])):{}; };
    const E=[]; let fmt='', title='';
    const conv=t=>{ const s=typeof t==='string'?t:(t==null?'':String(t)); return dicTx(/\\[a-z]+\d*[ \\{}]/.test(s)?rtfToText(s):htmlToText(s)).slice(0,30000); };
    if(has('topics')&&has('content')){                       // theWord (.dct.twm)
      fmt='theWord'; await loadFflate();
      const cc=sqlCols(db,has('content')).map(x=>x.toLowerCase()), tc=sqlCols(db,has('topics')).map(x=>x.toLowerCase());
      const subj=tc.includes('subject')?'subject':tc.includes('title')?'title':tc[1];
      const body=new Map(); let bad=0;
      for(const [id,d,d2] of q(`SELECT topic_id,${cc.includes('data')?'CAST(data AS BLOB)':'NULL'},${cc.includes('data2')?'CAST(data2 AS BLOB)':'NULL'} FROM content`)){
        let t=blobText(d&&d.length?d:d2); if(t&&t.bad){ bad++; continue; } if(t&&typeof t==='object') t=t.rvf; body.set(+id,conv(t)); }
      for(const [id,s] of q(`SELECT id,"${subj}" FROM topics`)){ const t=body.get(+id); if(s&&t) E.push([String(s),t]); }
      if(!E.length&&bad) throw new Error(TT('잠긴(암호가 걸린 유료) theWord 사전이라 읽을 수 없어요.','This theWord dictionary is locked (encrypted, paid) and can’t be read.'));
      if(has('config')){ const cf=Object.fromEntries(q('SELECT name,value FROM config').map(r=>[String(r[0]).toLowerCase(),r[1]])); title=cf['title']||cf['short.title']||''; }
    } else {
      const HEAD=['word','topic','term','headword','subject','title','key','entry','name','표제어','단어','낱말'], DEF=['definition','data','content','meaning','text','explanation','description','body','value','뜻','풀이','설명','내용'];
      let pick=null;
      for(const t of [has('dictionary'),...tabs].filter(Boolean)){ if(/^(details|info|config|sqlite_)/i.test(t)) continue;
        const c=sqlCols(db,t), lc=c.map(x=>x.toLowerCase()); const h=HEAD.map(x=>lc.indexOf(x)).find(i=>i>=0), d=DEF.map(x=>lc.indexOf(x)).find(i=>i>=0);
        if(h!=null&&d!=null&&h!==d){ pick={t,h:c[h],d:c[d]}; break; } }
      if(!pick) for(const t of tabs){ if(/^(details|info|config|sqlite_)/i.test(t)) continue; const r=q(`SELECT * FROM "${t}" LIMIT 20`), c=sqlCols(db,t);
        const tx=c.map((x,i)=>r.length&&r.every(v=>v[i]==null||typeof v[i]==='string')&&r.some(v=>v[i])?i:-1).filter(i=>i>=0); if(tx.length>=2){ pick={t,h:c[tx[0]],d:c[tx[1]]}; break; } }
      if(!pick) throw new Error(TT('이 파일에서 사전 내용을 찾지 못했어요. e-Sword(.dcti) · MySword(.dct.mybible) · MyBible(.dictionary.SQLite3) · theWord(.dct.twm) 사전인지 확인해 주세요.','No dictionary entries found. Please use an e-Sword (.dcti), MySword (.dct.mybible), MyBible (.dictionary.SQLite3) or theWord (.dct.twm) dictionary.'));
      for(const [h,d] of q(`SELECT "${pick.h}","${pick.d}" FROM "${pick.t}"`)){ if(h==null) continue; const t=conv(d); if(t) E.push([String(h).trim(),t]); }
      fmt=has('info')?'MyBible':has('details')?(sqlCols(db,has('details')).some(c=>/^title$/i.test(c))&&pick.h.toLowerCase()==='word'?'MySword':'e-Sword'):'SQLite';
      if(has('info')){ const o=Object.fromEntries(q('SELECT name,value FROM info').map(r=>[String(r[0]).toLowerCase(),r[1]])); title=o.description||''; }
      else if(has('details')){ const o=meta(has('details')); title=o.title||o.abbreviation||o.description||''; }
    }
    return {E,fmt,title:tidy(dicTx(String(title||''))).slice(0,60)};
  } finally { db.close(); }
}
function dicParseText(text){                    // 단어 [탭] 뜻 · 단어,뜻(CSV) · 단어: 뜻 · 단어 = 뜻
  text=text.replace(/^\uFEFF/,''); const lines=text.split(/\r?\n/), E=[];
  const tabN=lines.filter(l=>l.includes('\t')).length, comN=lines.filter(l=>l.includes(',')).length;
  if(tabN>=lines.filter(l=>l.trim()).length*0.5){ for(const l of lines){ const p=l.split('\t').map(x=>x.trim()); if(p[0]&&p.slice(1).some(Boolean)) E.push([p[0],p.slice(1).filter(Boolean).join(' · ')]); } }
  else if(comN>=lines.filter(l=>l.trim()).length*0.5){   // CSV (따옴표 안의 쉼표 · 줄바꿈 처리)
    let row=[], f='', qt=false; const rows=[];
    for(let i=0;i<text.length;i++){ const ch=text[i];
      if(qt){ if(ch==='"'){ if(text[i+1]==='"'){ f+='"'; i++; } else qt=false; } else f+=ch; }
      else if(ch==='"'&&!f) qt=true; else if(ch===','){ row.push(f); f=''; } else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n') i++; row.push(f); rows.push(row); row=[]; f=''; } else f+=ch; }
    if(f||row.length){ row.push(f); rows.push(row); }
    for(const r of rows){ const p=r.map(x=>x.trim()); if(p[0]&&p.slice(1).some(Boolean)) E.push([p[0],p.slice(1).filter(Boolean).join(' · ')]); } }
  else for(const l of lines){ const m=l.match(/^\s*([^:=：]{1,60}?)\s*[:=：]\s*(.+)$/)||l.match(/^\s*(\S.{0,40}?)\s+[-–—]\s+(.+)$/); if(m) E.push([m[1].trim(),m[2].trim()]); }
  if(E.length&&/^(단어|낱말|표제어|word|term|headword|entry|key)$/i.test(E[0][0])) E.shift();
  return E; }
async function dicParseXlsx(u){
  const F=await loadFflate(); if(!F) throw new Error('fflate');
  const z=F.unzipSync(u,{filter:f=>/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml|workbook\.xml)$/.test(f.name)});
  const dec=x=>new TextDecoder().decode(x), P=s=>new DOMParser().parseFromString(s,'application/xml');
  const ss=z['xl/sharedStrings.xml']?[...P(dec(z['xl/sharedStrings.xml'])).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];
  const sheets=Object.keys(z).filter(n=>/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/(\d+)\.xml/)[1]-+b.match(/(\d+)\.xml/)[1]);
  if(!sheets.length) throw new Error(TT('엑셀 파일 안에서 표를 찾지 못했어요.','No sheet found in the Excel file.'));
  const E=[];
  for(const sn of sheets){ for(const row of P(dec(z[sn])).getElementsByTagName('row')){ const cells=[];
      for(const c of row.getElementsByTagName('c')){ const ref=c.getAttribute('r')||'', col=(ref.match(/^[A-Z]+/)||['A'])[0].split('').reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0)-1, t=c.getAttribute('t'), v=c.getElementsByTagName('v')[0];
        cells[col]=t==='s'?(ss[+(v&&v.textContent)]||''):t==='inlineStr'?[...c.getElementsByTagName('t')].map(x=>x.textContent).join(''):(v?v.textContent:''); }
      const p=[...cells].map(x=>String(x||'').trim()); if(p[0]&&p.slice(1).some(Boolean)) E.push([p[0],p.slice(1).filter(Boolean).join(' · ')]); } }
  if(E.length&&/^(단어|낱말|표제어|word|term|headword|entry|key)$/i.test(E[0][0])) E.shift();
  return E; }
function dicProg(msg,kind){ if(msg) toast(msg,kind==='err'?9000:6000); const el=$('#dicStat'); if(el){ el.textContent=msg||''; el.className='note cmtstat'+(kind?' '+kind:''); el.hidden=!msg; } DIC.msg=[msg,kind]; }
async function dicImport(file){
  if(await fbRestore(file).catch(()=>false)) return;
  dicProg(TT(`사전 파일을 읽는 중… (${file.name}, ${(file.size/1048576).toFixed(1)}MB)`,`Reading the dictionary… (${file.name}, ${(file.size/1048576).toFixed(1)} MB)`));
  try{
    let name=file.name, buf;
    try{ buf=await file.arrayBuffer(); }catch(e){ throw new Error(TT('폰에서 파일을 열지 못했어요. 파일을 "내 파일 · 다운로드" 폴더에 내려받은 뒤 거기서 골라 주세요.','Couldn’t open the file on this phone. Download it to your Downloads folder first and pick it from there.')); }
    let u=new Uint8Array(buf), r;
    if(u[0]===0x50&&u[1]===0x4B){
      const F=await loadFflate(); let names=[]; try{ F.unzipSync(u,{filter:f=>{ names.push(f.name); return false; }}); }catch(e){}
      if(names.includes('xl/workbook.xml')) r={E:await dicParseXlsx(u),fmt:TT('엑셀','Excel')};
      else { const z=await unzipFirst(buf); name=z.name; buf=z.buf; u=new Uint8Array(buf); }
    }
    if(!r && u[0]===0x1F&&u[1]===0x8B){ buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); name=name.replace(/\.gz$/i,''); u=new Uint8Array(buf); }
    if(!r){
      if(new TextDecoder().decode(u.subarray(0,15))==='SQLite format 3') r=await dicParseSql(buf);
      else if(/\.(xls)$/i.test(name)) throw new Error(TT('옛 엑셀(.xls) 파일은 읽을 수 없어요. 엑셀에서 .xlsx 또는 CSV로 저장해 주세요.','Old Excel (.xls) files can’t be read. Save it as .xlsx or CSV in Excel.'));
      else if(/\.(dcti|dct|mybible|sqlite3|twm|db)$/i.test(name)||isBinary(u)) throw new Error(TT('잠긴(암호가 걸린) 파일이거나 손상된 파일이에요. 무료로 공개된 잠기지 않은 사전만 읽을 수 있어요.','This file is locked (encrypted) or damaged. Only free, unlocked dictionaries can be read.'));
      else r={E:dicParseText(decodeBuffer(buf)),fmt:TT('단어장','Word list')};
    }
    if(!r.E.length) throw new Error(TT('사전 낱말을 찾지 못했어요. 텍스트 · CSV · 엑셀은 한 줄(한 행)에 "단어, 뜻"처럼 적어 주세요.','No entries found. For text · CSV · Excel, put one "word, meaning" per line (row).'));
    const id='d'+Date.now().toString(36), nm=r.title||name.replace(/\.(dcti|dct\.mybible|mybible|dictionary\.sqlite3|sqlite3|dct\.twm|twm|xlsx|csv|tsv|txt|zip|gz|db)$/i,'');
    await idbSet('dic:'+id,r.E);
    const L=dicList(); L.push({id,name:nm,fmt:r.fmt,n:r.E.length}); LS.set('mv-dics',L); DIC.idx=null; DIC.idxP=null;
    dicProg(TT(`✅ 사전을 넣었어요: ${nm} (${r.E.length.toLocaleString()}개 낱말)`,`✅ Dictionary added: ${nm} (${r.E.length.toLocaleString()} entries)`),'ok'); dicCard();
  }catch(e){ dicProg('⚠️ '+TT('넣지 못했어요: ','Import failed: ')+(e&&e.message||e),'err'); }
}
function dicCard(){
  const el=$('#dicCard'); if(!el) return; const L=dicList(), m=DIC.msg||['',''];
  el.innerHTML=`<h3>📖 ${TT('내 사전','My dictionaries')}</h3>
    ${L.map(x=>`<div class="cmtrow"><span>${esc(x.name)}<small>${esc(x.fmt||'')} · ${TT(`${x.n.toLocaleString()}개 낱말`,`${x.n.toLocaleString()} entries`)}</small></span><button data-dicdel="${x.id}" aria-label="${TT('지우기','Delete')}">✕</button></div>`).join('')}
    <label class="big ghost" style="cursor:pointer;margin-top:10px;display:block;text-align:center">📥 ${TT('사전 파일 넣기','Add a dictionary file')}<input type="file" id="dicFile" multiple hidden></label>
    ${L.length?fbBtn('dic'):''}
    <p id="dicStat" class="note cmtstat ${m[1]||''}" ${m[0]?'':'hidden'}>${esc(m[0]||'')}</p>
    <p class="note">${TT('성경 프로그램 사전(e-Sword .dcti · MySword .dct.mybible · MyBible .dictionary.SQLite3 · theWord .dct.twm)이나 직접 만든 단어장(엑셀 .xlsx · CSV · 텍스트: 한 줄에 <b>단어, 뜻</b>)을 넣을 수 있어요. 성경 화면 아래 <b>📖 사전</b>을 켜고 단어를 누르면 여기 넣은 사전에서 뜻을 찾아 줘요. 이 폰에만 저장되고 백업에는 들어가지 않아요.','Add Bible-software dictionaries (e-Sword .dcti · MySword .dct.mybible · MyBible .dictionary.SQLite3 · theWord .dct.twm) or your own word list (Excel .xlsx · CSV · text: one <b>word, meaning</b> per line). Turn on <b>📖 Lookup</b> under the Bible text and tap a word to look it up. Stored on this phone only, not in backups.')}</p>`;
  $('#dicFile').onchange=async e=>{ const fs=[...e.target.files]; e.target.value=''; for(const f of fs) await dicImport(f); };
}
document.addEventListener('click',async e=>{ const d=e.target.closest('#dicCard [data-dicdel]'); if(!d) return; const L=dicList(), x=L.find(y=>y.id===d.dataset.dicdel); if(!x) return;
  if(!confirm(TT(`'${x.name}' 사전을 이 폰에서 지울까요?`,`Remove '${x.name}' from this phone?`))) return;
  await idbDel('dic:'+x.id).catch(()=>{}); LS.set('mv-dics',L.filter(y=>y.id!==x.id)); DIC.idx=null; DIC.idxP=null; DIC.msg=null; dicCard(); toast(TT('지웠어요','Removed')); });
dicCard();
function dicIndex(){ if(DIC.idx) return Promise.resolve(DIC.idx); if(DIC.idxP) return DIC.idxP;
  DIC.idxP=(async()=>{ const M=new Map();
    for(const d of dicList()){ const E=await idbGet('dic:'+d.id).catch(()=>null)||[];
      for(const [h,t] of E) for(const k of dicKeys(h)){ let a=M.get(k); if(!a) M.set(k,a=[]); if(a.length<12) a.push({d:d.name,h,t}); } }
    DIC.idx=M; return M; })(); return DIC.idxP; }
/* ‘＝honor’처럼 다른 낱말을 가리키기만 하는 풀이는 그 낱말의 풀이를 바로 뒤에 붙여 보여 줘요 (영국식 철자 honour → honor 등) */
function dicFollow(M,a){ const key=x=>x.d+'|'+x.h, seen=new Set(a.map(key)), out=[];
  for(const x of a){ out.push(x); const t=String(x.t); if(t.length>200) continue; const m=t.match(/[＝=]\s*([A-Za-z][A-Za-z'’-]+)/); if(!m) continue;
    for(const y of M.get(dicNorm(m[1]))||[]) if(!seen.has(key(y))){ seen.add(key(y)); out.push(y); } }
  return out; }
function dicFind(M,w){ for(const c of dicCands(w)){ const a=M.get(c); if(a&&a.length) return {k:c,a}; } return null; }
/* 누른 곳의 단어 */
function dicWordAt(x,y){
  let node,off;
  if(document.caretPositionFromPoint){ const p=document.caretPositionFromPoint(x,y); if(!p) return null; node=p.offsetNode; off=p.offset; }
  else if(document.caretRangeFromPoint){ const r=document.caretRangeFromPoint(x,y); if(!r) return null; node=r.startContainer; off=r.startOffset; }
  else return null;
  if(!node||node.nodeType!==3) return null;
  const el=node.parentElement; if(!el||el.closest('.n,.hd,button,.v2>b,.vnotes,.mprev')) return null;
  const v=el.closest('#vReader .v'); if(!v) return null;
  const t=node.data, W=/[\p{L}\p{M}\p{N}'’-]/u; let a=Math.min(off,t.length), z=a;
  while(a>0&&W.test(t[a-1])) a--; while(z<t.length&&W.test(t[z])) z++;
  while(a<z&&/['’-]/.test(t[a])) a++; while(z>a&&/['’-]/.test(t[z-1])) z--;
  if(z<=a) return null; const w=t.slice(a,z); if(/^\d+$/.test(w)) return null;
  const r=document.createRange(); r.setStart(node,a); r.setEnd(node,z);
  if(![...r.getClientRects()].some(q=>x>=q.left-3&&x<=q.right+3&&y>=q.top-3&&y<=q.bottom+3)) return null;
  return {w,k:v.dataset.k,r,en:/^[A-Za-z]/.test(w),bn:/[\u0980-\u09FF]/.test(w)};
}
function dicHi(r){ try{ if(window.Highlight&&CSS.highlights){ if(r) CSS.highlights.set('dicw',new Highlight(r)); else CSS.highlights.delete('dicw'); } }catch(e){} }
function dicPlace(rect){
  const p=$('#dicPop'), W=innerWidth, H=innerHeight, w=Math.min(400,W-16), hb=document.querySelector('#appBible header'), top0=(hb?hb.getBoundingClientRect().bottom:60)+6;
  p.style.width=w+'px'; p.style.left=Math.round(Math.max(8,Math.min(W-w-8,rect.left+rect.width/2-w/2)))+'px';
  const nav=document.querySelector('#appBible nav.tabs'), bot0=nav?nav.getBoundingClientRect().top-6:H-70;
  if(rect.top+rect.bottom<H){ const t=Math.max(top0,rect.bottom+8); p.style.top=t+'px'; p.style.bottom=''; p.style.maxHeight=Math.max(180,bot0-t)+'px'; }
  else { const b=Math.max(H-bot0,H-rect.top+8); p.style.bottom=b+'px'; p.style.top=''; p.style.maxHeight=Math.max(180,H-b-top0)+'px'; }
}
/* 방글라어 → 영어: 시카고대 DSAL의 Samsad(Biswas) 방글라어-영어 사전에 그 자리에서 물어봐요.
   성경 본문은 끝말 · 동사 활용이 붙어 있어서(ঈশ্বরের, বললেন) 어근 후보(ঈশ্বর, বলা)를 만들어 함께 찾고, 찾은 말의 뜻을 팝업에 보여 줘요. */
function bnFix(s){ return String(s||'').normalize('NFC').replace(/য়/g,'য়').replace(/ড়/g,'ড়').replace(/ঢ়/g,'ঢ়').replace(/[‌‍।॥৷]/g,''); }
const BN_IRR={'গেল':'যাওয়া','গেলেন':'যাওয়া','গেলাম':'যাওয়া','গিয়ে':'যাওয়া','গিয়েছিল':'যাওয়া','গিয়েছেন':'যাওয়া','যাবে':'যাওয়া','যাবেন':'যাওয়া','যাব':'যাওয়া','যাও':'যাওয়া','যায়':'যাওয়া','যান':'যাওয়া','যেতে':'যাওয়া','যাচ্ছে':'যাওয়া','যাচ্ছেন':'যাওয়া',
 'দিল':'দেওয়া','দিলেন':'দেওয়া','দিয়ে':'দেওয়া','দেবে':'দেওয়া','দেবেন':'দেওয়া','দেব':'দেওয়া','দাও':'দেওয়া','দেয়':'দেওয়া','দেন':'দেওয়া','দিতে':'দেওয়া','দিয়েছেন':'দেওয়া','দিয়েছে':'দেওয়া','দিন':'দেওয়া',
 'নিল':'নেওয়া','নিলেন':'নেওয়া','নিয়ে':'নেওয়া','নেবে':'নেওয়া','নেবেন':'নেওয়া','নাও':'নেওয়া','নেয়':'নেওয়া','নিতে':'নেওয়া',
 'হল':'হওয়া','হলো':'হওয়া','হলেন':'হওয়া','হয়':'হওয়া','হবে':'হওয়া','হবেন':'হওয়া','হয়ে':'হওয়া','হয়েছে':'হওয়া','হয়েছিল':'হওয়া','হতে':'হওয়া','হও':'হওয়া','হোক':'হওয়া','হন':'হওয়া',
 'এল':'আসা','এলেন':'আসা','এসে':'আসা','আসবে':'আসা','আসবেন':'আসা','এসেছে':'আসা','এসেছেন':'আসা','এস':'আসা','এসো':'আসা','আসতে':'আসা','আসেন':'আসা',
 'খেল':'খাওয়া','খেলেন':'খাওয়া','খেয়ে':'খাওয়া','খাবে':'খাওয়া','খেতে':'খাওয়া','পেল':'পাওয়া','পেলেন':'পাওয়া','পেয়ে':'পাওয়া','পাবে':'পাওয়া','পেতে':'পাওয়া','পায়':'পাওয়া',
 'ছিল':'থাকা','ছিলেন':'থাকা','ছিলাম':'থাকা','আছে':'থাকা','আছেন':'থাকা','আছি':'থাকা',
 'তাঁর':'তিনি','তাঁকে':'তিনি','তাঁরা':'তিনি','তাঁদের':'তিনি','তাঁহার':'তিনি','তাঁদেরকে':'তিনি'};
for(const k of Object.keys(BN_IRR)){ const v=bnFix(BN_IRR[k]); delete BN_IRR[k]; BN_IRR[bnFix(k)]=v; }
const BN_N=['গুলোকে','গুলিকে','গুলোতে','গুলিতে','গুলোর','গুলির','গুলো','গুলি','দেরকে','দেরও','দের','েরাও','েরা','রাও','রা','টিকে','টির','টাকে','টার','টি','টা','খানা','খানি','কেও','কে','েতে','তেও','তে','য়ে','য়','েরও','ের','র','েই','ই','ও','ে'];
BN_N.forEach((x,i)=>BN_N[i]=bnFix(x));
const BN_V=['িয়াছিলেন','িয়াছিল','িয়াছেন','িয়াছে','িতেছেন','িতেছে','েছিলেন','েছিলাম','েছিল','েছেন','েছিস','েছে','েছি','িলেন','িলাম','িবেন','িতেন','িয়া','িয়ে','িল','িবে','িব','িতে','ছিলেন','ছিলাম','ছিল','চ্ছিলেন','চ্ছিল','চ্ছেন','চ্ছে','চ্ছি','লেন','লাম','লো','ল','বেন','বো','বে','ব','তেন','তাম','তো','তে','ছেন','ছে','ছি','ত','ুন','ুক','েন','িস','ে','ো','ি'];
BN_V.forEach((x,i)=>BN_V[i]=bnFix(x));
function bnRoots(w){
  const b=bnFix(w), out=[b], add=x=>{ if(x&&x.length>=2&&!/[়-্ৗ]$/.test(x.slice(0,1))) out.push(x); };
  if(BN_IRR[b]) out.push(BN_IRR[b]);
  const vowelAlt=s=>[s, s.replace(/ি(?=[^া-ৌ]*$)/,'ে'), s.replace(/ু(?=[^া-ৌ]*$)/,'ো'), s.replace(/ে(?=[^\u09BE-\u09CC]*$)/,'\u09BE'), s.replace(/ে(?=[^\u09BE-\u09CC]*$)/,'')];
  // 명사 끝말(두 번까지)
  let cur=[b]; for(let r=0;r<2;r++){ const nx=[]; for(const s of cur) for(const sf of BN_N) if(s.endsWith(sf)&&s.length-sf.length>=2){ const t=s.slice(0,-sf.length); nx.push(t); } nx.forEach(add); cur=nx; }
  // 동사 끝말 → 동명사(…া)
  for(const sf of BN_V) if(b.endsWith(sf)&&b.length-sf.length>=2){ const s=b.slice(0,-sf.length); if(/[ক-হড়-য়ৎ]$/.test(s)) for(const v of vowelAlt(s)) add(v+'া'); else if(/া$/.test(s)){ add(s); add(s+'ওয়া'); add(s+'নো'); } }
  for(const x of [...out]) if(/ভাল(?!ো)/.test(x)) out.push(x.replace(/ভাল(?!ো)/,'ভালো'));   // 사전은 ভালো로 실려 있어요
  return [...new Set(out.map(bnFix))].slice(0,12);
}
// 붙여 쓴 말(합성어): 두 부분으로 나눠요
function bnSplits(w){ let b=bnFix(w); const out=[]; for(const sf of BN_N) if(b.endsWith(sf)&&b.length-sf.length>=4){ b=b.slice(0,-sf.length); break; }
  for(let i=2;i<=b.length-2;i++){ const c=b[i], p=b[i-1]; if(/[\u0985-\u09B9\u09DC-\u09DF]/.test(c)&&p!=='\u09CD') out.push([b.slice(0,i),b.slice(i)]); }
  return out.filter(([a,z])=>a.length>=3&&z.length>=3).slice(0,6); }
const BN_U=(x,m)=>'https://dsal.uchicago.edu/cgi-bin/app/biswas-bengali_query.py?qs='+encodeURIComponent(x)+'&searchhws=yes&matchtype='+(m||'exact');
const BNQ=new Map();
function bnQ(w){ if(BNQ.has(w)) return BNQ.get(w);
  const pr=(async()=>{ const ac=new AbortController(), to=setTimeout(()=>ac.abort(),10000);
    try{ const r=await fetch(BN_U(w),{signal:ac.signal}); if(!r.ok) throw new Error('http '+r.status);
      const d=new DOMParser().parseFromString(await r.text(),'text/html');
      return [...d.querySelectorAll('.container.mb-3.rounded.border')].map(e=>{ const a=e.querySelector('a'), b=e.querySelector('.px-4'), h=(a?a.textContent:w).trim();
        let t=(b?b.textContent:'').replace(/\s+/g,' ').trim(); if(t.startsWith(h)) t=t.slice(h.length).trim(); return {h,t}; }).filter(x=>x.t);
    } finally{ clearTimeout(to); } })();
  BNQ.set(w,pr); pr.catch(()=>BNQ.delete(w)); return pr; }
function dicBnRender(){ const box=$('#dpBn'), B=DIC.bn; if(!box||!B) return; const w=DIC.cur.w;
  const lk=(x,n)=>`<a class="dplk" href="${BN_U(x,'default')}" target="_blank" rel="noopener">${n||TT('Biswas 사전에서 보기','Open in Biswas dictionary')} ↗</a>`;
  const ents=a=>a.slice(0,4).map(x=>`<div class="dpe"><div class="dpd"><b class="bn">${esc(x.h)}</b></div><div class="dpt">${esc(x.t)}</div></div>`).join('');
  let h='';
  if(B.err) h=`<p class="note">${TT('사전에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.','Couldn’t reach the dictionary. Check the internet.')}</p><div class="dplks">${lk(bnFix(w))}</div>`;
  else if(B.f.length){ const [c,a]=B.f[B.sel];
    if(B.f.length>1) h+=`<div class="dplks bnc">${B.f.map(([x],i)=>`<button class="dplk bn${i===B.sel?' on':''}" data-bnc="${i}">${esc(x)}</button>`).join('')}</div>`;
    if(c!==bnFix(w)) h+=`<p class="note dpn">${TT('어근으로 찾았어요','Found by its root')}: <span class="bn">${esc(w)} → <b>${esc(c)}</b></span></p>`;
    h+=ents(a)+`<div class="dplks">${lk(c)}</div>`; }
  else if(B.sp&&B.sp.length){ h+=`<p class="note dpn">${TT('붙여 쓴 말로 나눠서 찾았어요','Found as a compound')}: <span class="bn">${B.sp.map(([x])=>esc(x)).join(' + ')}</span></p>`+B.sp.map(([x,a])=>ents(a.slice(0,2))).join('')+`<div class="dplks">${B.sp.map(([x])=>lk(x,x)).join('')}</div>`; }
  else if(B.busy) h=`<p class="note">${TT('붙여 쓴 말인지 더 찾아보는 중…','Checking if it’s a compound…')}</p>`;
  else h=`<p class="note">${TT('Biswas 사전에서 이 말이나 어근을 찾지 못했어요. 사람 · 땅 이름은 사전에 없을 수 있어요.','This word or its root isn’t in the Biswas dictionary. Names of people and places may be missing.')}</p><div class="dplks">${lk(bnFix(w))}</div>`;
  box.innerHTML=h; dicMore(); }
async function dicBnLook(hit){ const w=hit.w, C=bnRoots(w);
  const R=await Promise.allSettled(C.map(bnQ)); if(DIC.cur!==hit) return;
  if(R.every(r=>r.status==='rejected')){ DIC.bn={err:1}; return dicBnRender(); }
  DIC.bn={f:C.map((c,i)=>[c,R[i].status==='fulfilled'?R[i].value:[]]).filter(x=>x[1].length),sel:0};
  if(!DIC.bn.f.length){ DIC.bn.busy=1; dicBnRender(); const S=bnSplits(w), P=[...new Set(S.flat())], Q=await Promise.allSettled(P.map(bnQ)); if(DIC.cur!==hit) return;
    const ok=x=>{ const r=Q[P.indexOf(x)]; return r.status==='fulfilled'&&r.value.length?r.value:null; };
    const g=S.find(([x,y])=>ok(x)&&ok(y)); DIC.bn.busy=0; if(g) DIC.bn.sp=g.map(x=>[x,ok(x)]); }
  dicBnRender(); }
function dicLinks(w,en){
  const q=encodeURIComponent(w), L=en?[['네이버 영어사전','https://en.dict.naver.com/#/search?query='+q],['Merriam-Webster','https://www.merriam-webster.com/dictionary/'+q],['Wiktionary','https://en.wiktionary.org/wiki/'+encodeURIComponent(w.toLowerCase())]]
    :[[TT('표준국어대사전','Standard Korean Dict.'),'https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+q],[TT('네이버 국어사전','Naver Korean Dict.'),'https://ko.dict.naver.com/#/search?query='+q],[TT('다음 사전','Daum Dict.'),'https://dic.daum.net/search.do?q='+q]];
  return L.map(([n,u])=>`<a class="dplk" href="${u}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join(''); }
function dicEntHTML(a,lim){ return a.slice(0,lim||6).map(x=>`<div class="dpe"><div class="dpd"><b>${esc(x.h)}</b> <small>${esc(x.d)}</small></div><div class="dpt">${esc(x.t)}</div></div>`).join(''); }
/* 사전에서 못 찾는 말은 ✏️로 고쳐서 다시 찾아요. 고친 말은 기억했다가 다음에도 그 말로 찾아요. */
const dfxKey=s=>bnFix(s).trim().toLowerCase();
function dfxGet(){ try{ return JSON.parse(localStorage.getItem('dic-fix')||'{}'); }catch(e){ return {}; } }
function dfxSet(o){ try{ localStorage.setItem('dic-fix',JSON.stringify(o)); }catch(e){} }
function dfxEdit(){ const h=DIC.cur, hd=$('#dicPop .dph'); if(!h||!hd||hd.querySelector('.dped')) return;
  const w0=h.w0||h.w; hd.querySelector('.dpw').outerHTML=`<form class="dped"><input value="${esc(h.w)}" aria-label="${TT('찾을 말','Word to look up')}" autocomplete="off" autocapitalize="off" spellcheck="false"><button>${TT('찾기','Search')}</button></form>`;
  const k=hd.querySelector('.dpk'); if(k) k.style.display='none'; const ed=hd.querySelector('[data-dped]'); if(ed) ed.remove();
  const f=hd.querySelector('.dped'), i=f.querySelector('input'); i.focus(); i.select();
  f.addEventListener('submit',e=>{ e.preventDefault(); const q=i.value.trim().replace(/\s+/g,' '); if(!q) return; const m=dfxGet(), key=dfxKey(w0);
    if(dfxKey(q)===key){ delete m[key]; dfxSet(m); dicOpen({...h,w:w0,w0:null,nofx:1},null,false); return; }
    m[key]=q; dfxSet(m); dicOpen({...h,w:q,w0},null,false); }); }
function dfxUndo(){ const h=DIC.cur; if(!h||!h.w0) return; const m=dfxGet(); delete m[dfxKey(h.w0)]; dfxSet(m); dicOpen({...h,w:h.w0,w0:null,nofx:1},null,false); }
async function dicOpen(hit,rect,hover){
  if(!hit.w0&&!hit.nofx){ const fx=dfxGet()[dfxKey(hit.w)]; if(fx) hit={...hit,w:fx,w0:hit.w}; }
  const p=$('#dicPop'), en=HUB.en, w=hit.w; DIC.cur=hit; DIC.bn=null; DIC.ws=null; DIC.sel=-1; DIC.wd=false; dicHi(hit.r);
  const b=+hit.k.split('.')[0], he=b<39, L=dicList();
  p.innerHTML=`<div class="dph"><b class="dpw${hit.bn?' bn':''}">${esc(w)}</b><span class="dpk"></span><button data-dped title="${TT('말을 고쳐서 찾기','Edit the word and search')}" aria-label="${TT('말을 고쳐서 찾기','Edit the word and search')}">✏️</button><button data-dpx aria-label="${TT('닫기','Close')}">✕</button></div><div class="dpb">${hit.w0?`<p class="dpfx">✏️ ${TT('고친 말로 찾았어요','Searched with your edit')}: <span${hit.bn?' class="bn"':''}>${esc(hit.w0)} → <b>${esc(w)}</b></span><button data-dpundo>↺ ${TT('원래대로','Undo')}</button></p>`:''}${hit.bn?`<h5>🔎 ${TT('방글라어 → 영어 · Biswas 사전','Bengali → English · Biswas dictionary')}</h5><div id="dpBn"><p class="note">${TT('어근까지 찾는 중…','Looking up the word and its root…')}</p></div>`:''}
    ${hit.bn&&!L.length?'':`<h5>📚 ${TT('내 사전','My dictionaries')}</h5>`}<div id="dpMy"${hit.bn&&!L.length?' hidden':''}>${L.length?`<p class="note">${TT('찾는 중…','Looking up…')}</p>`:`<p class="note">${TT('아직 넣은 사전이 없어요. <b>⚙️ 설정 › 📖 내 사전</b>에서 사전 파일이나 단어장을 넣을 수 있어요.','No dictionaries yet. Add a dictionary file or word list in <b>⚙️ Settings › 📖 My dictionaries</b>.')}</p>`}</div>
    <h5 id="dpOrH">🔤 ${TT('원어','Original')} · ${he?TT('히브리어','Hebrew'):TT('헬라어','Greek')} <small>${esc(selRef([hit.k]))}</small></h5><div id="dpOr"><p class="note">${TT('원어 자료를 받는 중…','Loading the original text…')}</p></div>
    ${hit.bn?'':`<h5>🌐 ${TT('인터넷 사전','Online dictionaries')}</h5><div class="dplks">${dicLinks(w,hit.en)}</div>`}</div><div class="dpmore hidden"><button data-dpmore>▼ ${TT('아래로 밀면 더 있어요','Scroll down for more')}</button></div>`;
  p.querySelector('.dpb').addEventListener('scroll',dicMore,{passive:true});
  if(!hover){ const hb=document.querySelector('#appBible header'), want=(hb?hb.getBoundingClientRect().bottom:60)+8, rr=hit.r.getBoundingClientRect(); if(rr.top-want>40){ window.scrollBy(0,rr.top-want); } rect=null; }
  p.classList.remove('hidden'); dicPlace(rect||hit.r.getBoundingClientRect()); p.querySelector('.dpb').scrollTop=0; dicMore();
  if(!hover&&!DIC.hist){ history.pushState({vdic:1},''); DIC.hist=true; }
  if(hit.bn) dicBnLook(hit);
  if(L.length){ const M=await dicIndex(); if(DIC.cur!==hit) return; const f=dicFind(M,w);
    $('#dpMy').innerHTML=f?dicEntHTML(dicFollow(M,f.a),8):`<p class="note">${TT(`내 사전에 ‘${esc(w)}’이(가) 없어요.`,`‘${esc(w)}’ isn’t in your dictionaries.`)}</p>`;
    if(f&&f.k!==dicNorm(w)) p.querySelector('.dpk').textContent='→ '+f.a[0].h; dicMore(); }
  if(hit.en&&!hit.bn){ const has=L.length&&DIC.idx&&dicFollow(DIC.idx,(dicFind(DIC.idx,w)||{a:[]}).a).some(x=>/[가-힣]/.test(x.t));
    if(!has) ekBaseHit(w).catch(()=>false).then(x=>{ if(DIC.cur!==hit) return; const my=$('#dpMy'); if(!my) return;
      const html=ekBaseHTML(x,w); if(!L.length){ my.innerHTML=html+`<p class="note">${TT('사전 파일이나 단어장은 <b>⚙️ 설정 › 📖 내 사전</b>에서 넣을 수 있어요.','Add dictionary files or word lists in <b>⚙️ Settings › 📖 My dictionaries</b>.')}</p>`; }
      else my.insertAdjacentHTML('beforeend',html);
      if(x&&x.k!==dicNorm(w)&&!p.querySelector('.dpk').textContent) p.querySelector('.dpk').textContent='→ '+x.w; dicMore(); }); }
  if(hit.bn){ DIC.ws=[]; DIC.hits=[]; $('#dpOr').innerHTML=`<button class="dpall" data-dpall>🔤 ${TT('이 절의 원어 모두 보기','All original words of this verse')} ›</button>`; dicMore(); return; }
  if(!hit.en&&WD.meta&&await wdLoad([hit.k]).catch(()=>false)){       // 원전 분해: 한국어 단어와 짝인 원어
    if(DIC.cur!==hit) return; DIC.wd=true; DIC.ws=wdWords(hit.k); DIC.hits=wdHits(DIC.ws,w); DIC.sel=DIC.hits.length?DIC.hits[0]:-1;
    $('#dpOrH').innerHTML=`🔤 ${TT('원전 분해','Word analysis')} · ${he?TT('히브리어','Hebrew'):TT('헬라어','Greek')} <small>${esc(selRef([hit.k]))}</small>`;
    if(he) orFont(); dicOrRender(true);
    const l=he?'h':'g'; Promise.all([OR.lex[l]||orGet('lex-'+l,'lex-'+l+'.json.gz').then(x=>OR.lex[l]=x),OR.books[b]||orGet('b'+b,b+'.json.gz').then(x=>OR.books[b]=x)]).then(()=>{ if(DIC.cur===hit&&DIC.sel>=0){ const sc=$('#dicPop .dpb'), t=sc.scrollTop; dicOrRender(true); sc.scrollTop=t; } }).catch(()=>{});
    return; }
  if(!hit.en){ DIC.ws=[]; DIC.hits=[]; dicOrRender(true); return; }
  try{ if(he) orFont(); const l=he?'h':'g';
    [OR.morph]=await Promise.all([OR.morph||orGet('morph','morph.json.gz'),(async()=>{ OR.books[b]=OR.books[b]||await orGet('b'+b,b+'.json.gz'); })(),(async()=>{ OR.lex[l]=OR.lex[l]||await orGet('lex-'+l,'lex-'+l+'.json.gz'); })()]);
  }catch(e){ if(DIC.cur===hit) $('#dpOr').innerHTML=`<p class="note">${TT('원어 자료를 받지 못했어요. 인터넷 연결을 확인해 주세요.','Couldn’t load the original text. Check the internet.')}</p>`; return; }
  if(DIC.cur!==hit) return;
  DIC.ws=orWords(hit.k);
  if(hit.en){ const C=new Set(dicCands(w)), stop=/^(the|a|an|of|and|to|in|for|is|was|be|that|it|he|his|they|them|with|on|at|by|as|unto|i|me|my|you|thou|thee|not|but|or|from)$/;
    DIC.hits=stop.test(w.toLowerCase())?[]:DIC.ws.map((x,i)=>orClean(x[2]).toLowerCase().split(/[^a-z']+/).some(t=>t&&dicCands(t).some(c=>C.has(c)))?i:-1).filter(i=>i>=0);
    if(DIC.hits.length) DIC.sel=DIC.hits[0]; } else DIC.hits=[];
  dicOrRender(true);
}
function dicOrRender(first){
  const box=$('#dpOr'); if(!box||!DIC.cur) return; const ws=DIC.ws||[], he=+DIC.cur.k.split('.')[0]<39, k=DIC.cur.k;
  const all=`<button class="dpall" data-dpall>🔤 ${TT('이 절의 원어 모두 보기','All original words of this verse')} ›</button>`, fin=x=>{ box.innerHTML=x; dicMore(); };
  if(!DIC.wd&&!DIC.cur.en) return fin(`<p class="note dpn">${TT('<b>⚙︎ 설정 › 🔤 원전 분해</b> 파일을 넣으면 누른 한국어 단어와 짝인 원어를 여기서 바로 보여 드려요.','Add a word-analysis file in <b>⚙︎ Settings › 🔤 Word analysis</b> to see the original word matching a Korean word here.')}</p>`+all);
  if(!ws.length) return fin(`<p class="note dpn">${TT('이 구절은 원어 자료가 없어요.','No original-language data for this verse.')}</p>`);
  if(!DIC.hits.length) return fin(`<p class="note dpn">${TT('누른 단어와 짝인 원어를 찾지 못했어요.','No matching original word was found.')}</p>`+all);
  if(!DIC.hits.includes(DIC.sel)) DIC.sel=DIC.hits[0];
  const W=i=>{ const x=ws[i]; return DIC.wd?[x[0],x[3],x[5]||'—']:[orClean(x[0]),orClean(x[1]),orClean(x[2])]; };
  let h='';
  if(DIC.hits.length>1) h+=`<p class="note dpn">${TT('짝인 원어가 여럿이에요. 눌러서 바꿔 보세요.','More than one match — tap to switch.')}</p><div class="orws${he?' he':''}">${DIC.hits.map(i=>{ const [o,t,g]=W(i); return `<button class="orw hit${i===DIC.sel?' on':''}" data-dow="${i}"><span class="o">${esc(o)}</span><span class="t">${esc(t)}</span><span class="g">${esc(g)}</span></button>`; }).join('')}</div>`;
  if(DIC.wd) h+=wdDetail(ws[DIC.sel],he,k);
  else { h+=orDetail(ws[DIC.sel],he); const M=DIC.idx;
    if(M){ const sids=[...new Set((String(ws[DIC.sel][3]).match(/[HG]\d+[A-Za-z]?/g)||[]))]; const a=[].concat(...sids.map(s=>M.get(dicNorm(s))||M.get(dicNorm(s.replace(/[A-Za-z]$/,'')))||[]));
      if(a.length) h+=`<div class="dpsub">📚 ${TT('내 사전','My dictionaries')}</div>`+dicEntHTML(a,4); } }
  fin(h+all);
}
function dicMore(){ const p=$('#dicPop'), sc=p&&p.querySelector('.dpb'), m=p&&p.querySelector('.dpmore'); if(!sc||!m) return;
  m.classList.toggle('hidden', sc.scrollHeight-sc.scrollTop-sc.clientHeight<14); }
function dicCloseNow(){ ekClose(); const p=$('#dicPop'); if(!p||p.classList.contains('hidden')) return; p.classList.add('hidden'); DIC.cur=null; dicHi(null); }
function dicClose(){ if(DIC.hist&&history.state&&history.state.vdic){ DIC.hist=false; history.back(); } else { DIC.hist=false; dicCloseNow(); } }
window.addEventListener('popstate',()=>{ if(DIC.hist||!$('#dicPop').classList.contains('hidden')){ DIC.hist=false; dicCloseNow(); } });
function dicSetOn(on){ DIC.on=on; LS.set('mv-dic',on); dicBtn(); vr.classList.toggle('dicon',on); paintHint(); if(!on) dicClose(); }
function dicBtn(){ const b=$('#dockDic'); if(!b) return; b.classList.toggle('on',DIC.on); b.innerHTML=`<span class="dic">📖</span><span class="dlbl">${TT('사전','Dict')}</span>`; b.setAttribute('aria-pressed',DIC.on); }
/* 📚 주석 (맨 아래 탭 줄): 고른 구절이 있으면 그 구절, 없으면 화면 맨 위에 보이는 구절의 주석을 열어요 */
function cmtTop(){ if(SEL&&SEL.size){ openMhPick([...SEL]); return; }
    const L=[...document.querySelectorAll('#vReader .v[data-k]')]; if(!L.length){ toast(TT('먼저 성경 본문을 열어 주세요','Open a Bible passage first')); return; }
    let v=null, y=10; const x=Math.round(innerWidth/2);
    for(;y<innerHeight*0.6;y+=8){ const e=document.elementFromPoint(x,y); v=e&&e.closest&&e.closest('#vReader .v[data-k]'); if(v) break; }
    if(v){ const r=v.getBoundingClientRect(), n=v.nextElementSibling; if(y-r.top>r.height/2&&n&&n.matches('.v[data-k]')) v=n; }   // 머리줄에 반 넘게 가려진 구절이면 다음 구절
    if(!v) v=L.find(e=>e.getBoundingClientRect().bottom>60)||L[0];
    openMhPick([v.dataset.k]); }
$('#dockDic').onclick=()=>{ dicSetOn(!DIC.on); toast(DIC.on?TT('📖 사전 켬: 단어를 누르면 뜻이 나와요','📖 Lookup on: tap a word to see its meaning'):TT('📖 사전을 껐어요','📖 Lookup off'),2600); };
