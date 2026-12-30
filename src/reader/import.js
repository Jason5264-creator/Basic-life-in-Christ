/* ───────── txt 파일 해석 ───────── */
function decodeBuffer(buf){
  const u8 = new Uint8Array(buf);
  if(u8[0]===0xFF&&u8[1]===0xFE) return new TextDecoder('utf-16le').decode(buf);
  if(u8[0]===0xFE&&u8[1]===0xFF) return new TextDecoder('utf-16be').decode(buf);
  try{ return new TextDecoder('utf-8',{fatal:true}).decode(buf); }
  catch(e){ return new TextDecoder('euc-kr').decode(buf); }
}
function parseBible(text){
  text = text.replace(/^﻿/,'');
  const books = BOOKS.map(()=>[]);
  const alias = new Map(BASE_ALIAS);
  const seen = new Set();
  const lineRe = /^\s*((?:[1-3]\s?)?[A-Za-z가-힣]*)\.?\s*(\d{1,3})\s*[:：장]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?\s*절?\s*(.*)$/;
  const contRe = /^\s*[A-Za-z가-힣]+\s*(\d{1,3})\s*[:：]\s*(?!\d)(.*)$/;        // 예: 창35:야곱의 … (절 번호 없는 이어지는 줄)
  const chHeadRe = /^\s*(?:제\s*)?(\d{1,3})\s*(?:장|편)\s*$/;
  const bookChHeadRe = /^\s*([^\d]+?)\s*(?:제\s*)?(\d{1,3})\s*(?:장|편)\s*$/;
  const verseOnlyRe = /^\s*(\d{1,3})[.)]?\s+(.+)$/;
  const abAlt = BOOKS.map(b=>b.ab).sort((a,b)=>b.length-a.length).join('|');
  const glueRe = new RegExp('([가-힣.!?)\\]])((?:'+abAlt+')1:1\\s)');                // 예: …다윗을 낳았더라삼상1:1 …
  let cur=-1, lastTok=null, last=null, lastCh=0, curCh=0, count=0, pendH='';
  const takeHead = t => { let h=''; t=t.replace(/\s*[<〈《]([^>〉》]*)[>〉》]\s*/g,(m,x)=>{h=h?h+' · '+x.trim():x.trim();return ' ';}).replace(/\s{2,}/g,' ').trim(); return [h,t]; };
  const put=(b,c,v,ve,t)=>{
    const key=b+'.'+c+'.'+v;
    curCh=c;
    if(seen.has(key)){ last=null; return; }            // 같은 본문이 두 번 들어 있는 파일은 앞의 것만 사용
    seen.add(key);
    let [h,tt]=takeHead(t.replace(HTML_TAG,' '));
    if(pendH){ h=h?pendH+' · '+h:pendH; pendH=''; }
    const ch = books[b][c-1] || (books[b][c-1]=[]);
    last=[v,tt,h]; if(ve&&ve>v) last[3]=ve;
    ch.push(last); count++; lastCh=c;
  };
  const lines = text.split(/\r?\n/);
  for(let li=0; li<lines.length; li++){
    let line = lines[li].replace(/\t/g,' ');
    if(!line.trim()) continue;
    const m = line.match(lineRe);
    if(m){
      let [,tok,c,v,ve,t]=m; c=+c; v=+v; ve=ve?+ve:0;
      const g = t.match(glueRe);
      if(g){ lines.splice(li+1,0,t.slice(g.index+1)); t=t.slice(0,g.index+1); }
      const nt=norm(tok);
      if(nt){
        if(nt!==lastTok){
          let bi=alias.get(nt);
          if(bi===undefined){ bi=Math.min(65,cur+1); alias.set(nt,bi); }
          cur=bi; lastTok=nt;
        }
      }else{
        if(cur<0) cur=0;
        else if(c===1&&v===1&&lastCh>1) cur=Math.min(65,cur+1);
      }
      put(cur,c,v,ve,t); continue;
    }
    const trimmed=line.trim();
    const mc = trimmed.match(contRe);
    if(mc){
      const body = mc[2].trim();
      if(/^제\s*[일이삼사오0-9]\s*권$/.test(body)){ pendH = body.replace(/\s/g,'').replace('제일','제1').replace('제이','제2').replace('제삼','제3').replace('제사','제4').replace('제오','제5'); continue; }
      if(last){ const [h,tt]=takeHead(body); last[1] += ' ' + (h?'\u0001'+h+'\u0002':'') + tt; }
      continue;
    }
    const hb = alias.get(norm(trimmed.replace(/^제?\s*\d+\s*권\s*/,'')));
    if(hb!==undefined && trimmed.length<20){ cur=hb; lastTok=null; lastCh=0; curCh=0; last=null; continue; }
    let mh = trimmed.match(chHeadRe);
    if(mh){ if(cur<0)cur=0; curCh=+mh[1]; continue; }
    mh = trimmed.match(bookChHeadRe);
    if(mh && trimmed.length<24){ const bi=alias.get(norm(mh[1])); if(bi!==undefined){cur=bi;lastTok=null;curCh=+mh[2];continue;} }
    const mv = trimmed.match(verseOnlyRe);
    if(mv && curCh>0 && cur>=0){ put(cur,curCh,+mv[1],0,mv[2]); continue; }
    if(last) last[1] = (last[1]+' '+trimmed).trim();
  }
  books.forEach(bk=>{ for(let i=0;i<bk.length;i++) if(!bk[i]) bk[i]=[]; });
  const missing = BOOKS.filter((b,i)=>!books[i].length).map(b=>b.ko);
  return {books,count,missing};
}

/* ───────── 성경책 가져오기: txt · theWord · e-Sword · MySword · MyBible ───────── */
const KJV_VC='31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26;22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38;17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34;54,34,51,49,31,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,18,65,23,31,40,16,54,42,56,29,34,13;46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12;18,24,17,24,15,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,45,34,16,33;36,23,31,24,31,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,25;22,23,18,22;28,36,21,22,12,21,17,22,27,27,15,25,23,52,35,23,58,30,24,42,15,23,29,22,44,25,12,25,11,31,13;27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25;53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,53;18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30;54,55,24,43,26,81,40,40,44,14,47,40,14,17,29,43,27,17,19,8,30,19,32,31,31,32,34,21,30;17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33,27,23;11,70,13,24,17,22,28,36,15,44;11,20,32,23,19,19,73,18,38,39,36,47,31;22,23,15,17,14,14,10,17,32,3;22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,22,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,30,24,34,17;6,12,8,8,12,10,17,9,20,18,7,8,6,7,5,11,15,50,14,9,13,31,6,10,22,12,14,9,11,12,24,11,22,22,28,12,40,22,13,17,13,11,5,26,17,11,9,14,20,23,19,9,6,7,23,13,11,11,17,12,8,12,11,10,13,20,7,35,36,5,24,20,28,23,10,12,20,72,13,19,16,8,18,12,13,17,7,18,52,17,16,15,5,23,11,13,12,9,9,5,8,28,22,35,45,48,43,13,31,7,10,10,9,8,18,19,2,29,176,7,8,9,4,8,5,6,5,6,8,8,3,18,3,3,21,26,9,8,24,13,10,7,12,15,21,10,20,14,9,6;33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31;18,26,22,16,20,12,29,17,18,20,10,14;17,17,11,16,16,13,13,14;31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24;19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,21,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34;22,22,66,22,22;28,10,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,49,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35;21,49,30,37,31,28,28,27,27,21,45,13;11,23,5,19,15,11,16,14,17,15,12,14,16,9;20,32,21;15,16,15,13,27,14,17,14,15;21;17,10,10,11;16,13,12,13,15,16,20;15,13,19;17,20,19;18,15,20;15,23;21,13,10,14,11,15,14,23,17,12,17,14,9,21;14,17,18,6;25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20;45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20;80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53;51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25;26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,41,38,40,30,35,27,27,32,44,31;32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27;31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24;24,17,18,18,21,18,16,24,15,18,33,21,14;24,21,29,31,26,18;23,22,21,32,33,24;30,30,21,23;29,23,25,18;10,20,13,18,28;12,17,18;20,15,16,16,25,21;18,26,17,22;16,15,15;25;14,18,19,16,14,20,28,13,28,39,40,29,25;27,26,18,17,20;25,25,22,19,14;21,22,18;10,29,24,21,21;13;14;25;20,29,22,11,14,17,17,13,21,11,19,17,18,20,8,21,18,24,21,15,27,21'.split(';').map(x=>x.split(',').map(Number));
const MYB_NUM=[10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,190,220,230,240,250,260,290,300,310,330,340,350,360,370,380,390,400,410,420,430,440,450,460,470,480,490,500,510,520,530,540,550,560,570,580,590,600,610,620,630,640,650,660,670,680,690,700,710,720,730];
const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
const deEnt=t=>t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(m,x)=>x[0]==='#'?String.fromCodePoint(x[1]==='x'||x[1]==='X'?parseInt(x.slice(2),16):+x.slice(1)):(ENT[x.toLowerCase()]??m));
const HTML_TAG=/<\s*\/?\s*(?:br|p|div|font|span)(?:\s+[a-z-]+\s*=[^<>]*)?\s*\/?\s*>|<\s*\/?\s*(?:i|b|u|em|strong|sup|sub|small|big)\s*>|<\s*\/?\s*[A-Za-z]{1,2}\d?\s*\/?\s*>/gi;   // <br> 같은 HTML 꼬리표, <J> 같은 한두 글자 꼬리표(예수님 말씀 표시 등)
const tidy=t=>deEnt(t).replace(HTML_TAG,' ').replace(/\s+/g,' ').replace(/\s+([,.;:!?])/g,'$1').trim();
function cleanBDB(t){           // 베들레헴: [제1권] <소제목> 본문 … <소제목> 본문
  let h=''; t=deEnt(String(t||'')).replace(HTML_TAG,' ').trim(); const add=x=>{ x=tidy(x); if(x) h=h?h+' · '+x:x; };
  for(let m;(m=t.match(/^\s*(?:\[([^\]]{1,24})\]|<([^<>]{1,160})>)/));){ add(m[1]||m[2]); t=t.slice(m[0].length); }
  const parts=t.split(/<([^<>]{1,160})>/); let out=tidy(parts[0]);
  for(let i=1;i<parts.length;i+=2){ const hh=tidy(parts[i]), rest=tidy(parts[i+1]||''); if(!rest){ continue; } out+= out ? '\u2029'+(hh?'\u0001'+hh+'\u0002':'')+rest : rest; }
  return [h,out];
}
function sqlCols(db,tab){ try{ const r=db.exec(`PRAGMA table_info("${tab}")`); return r[0]?r[0].values.map(v=>String(v[1])):[]; }catch(e){ return []; } }
function findVerseTable(db,tabs){            // 이름이 달라도 책 · 장 · 절 · 본문 칸이 있는 표 찾기
  const pick=(cols,names)=>cols.find(c=>names.includes(c.toLowerCase()));
  for(const t of tabs){ const cols=sqlCols(db,t);
    const b=pick(cols,['book','book_number','booknum','bnumber','b']), c=pick(cols,['chapter','chapternum','cnumber','c']), v=pick(cols,['verse','versenum','vnumber','v']), x=pick(cols,['scripture','btext','text','content','vtext','verse_text','t']);
    if(b&&c&&v&&x) return {t,b,c,v,x}; }
  return null;
}
function cleanTW(t){            // theWord · MySword 꼬리표
  let h=''; t=String(t||'');
  t=t.replace(/<TS\d?>([\s\S]*?)<Ts>/gi,(m,x)=>{ x=tidy(x.replace(/<[^>]*>/g,'')); if(x) h=h?h+' · '+x:x; return ' '; });
  t=t.replace(/<RF[^>]*>[\s\S]*?<Rf>/gi,' ').replace(/<RX[^>]*>/gi,'').replace(/<W[GHT][^>]*>/gi,'').replace(/<sup>[\s\S]*?<\/sup>/gi,'');
  t=t.replace(/<(CM|CL|CI|PF\d?|PI\d?|br\s*\/?)>/gi,' ').replace(/<[^>]*>/g,'');
  return [h,tidy(t)];
}
function cleanRTF(t){           // e-Sword (RTF)
  t=String(t||'').replace(/\\u(-?\d+)\??/g,(m,n)=>String.fromCharCode(n<0?+n+65536:+n));
  t=t.replace(/\\super\b[\s\S]*?\\nosupersub/g,'').replace(/\{\\\*[^{}]*\}/g,'');
  t=t.replace(/\\(par|line)\b ?/g,' ').replace(/\\'([0-9a-f]{2})/gi,(m,x)=>String.fromCharCode(parseInt(x,16))).replace(/\\[a-zA-Z]+-?\d* ?/g,'').replace(/[{}]/g,'');
  return ['',tidy(t.replace(/<[^>]*>/g,''))];
}
function cleanMyB(t){           // MyBible
  t=String(t||'').replace(/<S>[\s\S]*?<\/S>/g,'').replace(/<f>[\s\S]*?<\/f>/g,'').replace(/<n>[\s\S]*?<\/n>/g,'').replace(/<(br|pb)\s*\/?>/gi,' ').replace(/<[^>]*>/g,'');
  return ['',tidy(t)];
}
function newBooks(){ const books=BOOKS.map(()=>[]); let count=0; const seen=new Set();
  const sq=x=>String(x==null?'':x).replace(/[\u200b-\u200f\u2060\ufeff\u00ad\u115f\u1160\u3164\uffa0]/g,'').replace(/[\s\u2028\u3000]+/g,' ').trim();
  const put=(b,c,v,t,h,ve)=>{ t=typeof t==='string'?t.split('\u2029').map(sq).filter((x,i)=>i===0||x.replace(/^\u0001[^\u0002]*\u0002/,'').trim()).join('\u2029').replace(/\u0001\s*\u0002/g,''):t; h=sq(h); if(b<0||b>65||!c||!v||!t) return; const k=b+'.'+c+'.'+v; if(seen.has(k)) return; seen.add(k); const ch=books[b][c-1]||(books[b][c-1]=[]); ch.push(ve>v?[v,t,h||'',ve]:h?[v,t,h]:[v,t]); count++; };   // ve: 두 절을 한 절로 묶은 끝 절 (신6:18-19)
  const done=(fmt,title)=>{ books.forEach(bk=>{ for(let i=0;i<bk.length;i++){ if(!bk[i]) bk[i]=[]; else bk[i].sort((a,b)=>a[0]-b[0]); } }); return {books,count,missing:BOOKS.filter((b,i)=>!books[i].length).map(b=>b.ko),fmt,title}; };
  return {put,done}; }
function parseTheWord(text,part){
  const lines=text.replace(/^﻿/,'').split(/\r?\n/);
  const [b0,b1]=part==='ot'?[0,38]:part==='nt'?[39,65]:[0,65];
  const N=KJV_VC.slice(b0,b1+1).flat().reduce((a,x)=>a+x,0);
  const B=newBooks(); let li=0;
  for(let b=b0;b<=b1;b++) KJV_VC[b].forEach((n,ci)=>{ for(let v=1;v<=n;v++){ const raw=lines[li++]||''; const [h,t]=cleanTW(raw); B.put(b,ci+1,v,t,h); } });
  const meta={}; for(const l of lines.slice(N)){ const m=l.match(/^\s*([\w.]+)\s*=\s*(.+)$/); if(m) meta[m[1].toLowerCase()]=m[2].trim(); }
  return B.done('theWord',meta['short.title']||meta['title']||meta['abbrev']||'');
}
let SQLP=null;
function loadSql(){ if(SQLP) return SQLP; SQLP=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='lib/sql-wasm.js'; s.onload=()=>initSqlJs({locateFile:f=>'lib/'+f}).then(ok,no); s.onerror=()=>{SQLP=null;no(new Error(HUB.en?'Could not load the reader (internet needed the first time)':'모듈 읽기 도구를 불러오지 못했어요 (처음 한 번은 인터넷이 필요해요)'));}; document.head.appendChild(s); }); return SQLP; }
async function parseSqlite(buf){
  const SQL=await loadSql(); let db;
  try{ db=new SQL.Database(new Uint8Array(buf)); db.exec('SELECT 1 FROM sqlite_master LIMIT 1'); }
  catch(e){ throw new Error(HUB.en?'This module is locked (encrypted) or not a Bible module. Only free, unlocked modules can be read.':'잠긴(암호가 걸린) 모듈이거나 성경 모듈이 아니에요. 무료로 공개된 잠기지 않은 모듈만 읽을 수 있어요.'); }
  try{
    const q=(sql)=>{ try{ const r=db.exec(sql); return r[0]?r[0].values:[]; }catch(e){ return []; } };
    const tabs=q("SELECT name FROM sqlite_master WHERE type='table'").map(r=>String(r[0]));
    const has=n=>tabs.find(t=>t.toLowerCase()===n);
    const B=newBooks();
    if(has('verses')){                       // MyBible
      const idx=new Map(MYB_NUM.map((n,i)=>[n,i])), H=new Map();
      if(has('stories')) for(const [bn,c,v,tt] of q('SELECT book_number,chapter,verse,title FROM stories')){ const k=idx.get(+bn)+'.'+c+'.'+v; const x=cleanMyB(tt)[1]; if(x) H.set(k,H.has(k)?H.get(k)+' · '+x:x); }
      for(const [bn,c,v,t] of q('SELECT book_number,chapter,verse,text FROM verses')){ const b=idx.get(+bn); if(b===undefined) continue; B.put(b,+c,+v,cleanMyB(t)[1],H.get(b+'.'+c+'.'+v)); }
      const info=Object.fromEntries(q('SELECT name,value FROM info').map(r=>[String(r[0]).toLowerCase(),r[1]]));
      return B.done('MyBible',info.description||'');
    }
    const vt=findVerseTable(db,[has('bible'),...tabs].filter(Boolean));
    if(vt){                                  // e-Sword (.bblx) · MySword (.mybible) · 베들레헴 (.bdb) · 그 밖의 SQLite 성경
      const rows=q(`SELECT "${vt.b}","${vt.c}","${vt.v}","${vt.x}" FROM "${vt.t}"`);
      const rtf=rows.slice(0,200).some(r=>/\\[a-z]+/.test(String(r[3]||'')));
      const bdb=!rtf && vt.x.toLowerCase()==='btext';
      const maxB=rows.reduce((m,r)=>Math.max(m,+r[0]||0),0), myb=maxB>66, idx=new Map(MYB_NUM.map((n,i)=>[n,i]));
      for(const [b,c,v,t] of rows){ const [h,tt]=(rtf?cleanRTF:bdb?cleanBDB:cleanTW)(t); B.put(myb?(idx.has(+b)?idx.get(+b):-1):+b-1,+c,+v,tt,h); }
      if(bdb) return B.done(HUB.en?'Bethlehem Bible':'베들레헴 성경','');
      const d=has('details'); let title='';
      if(d){ const r=db.exec(`SELECT * FROM ${d} LIMIT 1`)[0]; if(r){ const o=Object.fromEntries(r.columns.map((c,i)=>[c.toLowerCase(),r.values[0][i]])); title=o.abbreviation||o.title||o.description||''; } }
      return B.done(rtf?'e-Sword':'MySword',String(title||''));
    }
    throw new Error(HUB.en?'No Bible text found in this file (it may be a commentary or dictionary module).':'이 파일에서 성경 본문을 찾지 못했어요 (주석 · 사전 모듈일 수 있어요).');
  } finally { db.close(); }
}
async function unzipFirst(buf){              // zip 안의 첫 성경 파일 꺼내기
  const u=new Uint8Array(buf), dv=new DataView(buf); let e=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--) if(dv.getUint32(i,true)===0x06054b50){e=i;break;}
  if(e<0) throw new Error('zip');
  let p=dv.getUint32(e+16,true); const n=dv.getUint16(e+10,true), files=[];
  for(let k=0;k<n;k++){ const meth=dv.getUint16(p+10,true), csz=dv.getUint32(p+20,true), nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), off=dv.getUint32(p+42,true);
    const fl=dv.getUint16(p+8,true), nb=u.subarray(p+46,p+46+nl); let name;     // 한국어(CP949) 이름도 바르게
    if(fl&0x800) name=new TextDecoder().decode(nb); else { try{ name=new TextDecoder('utf-8',{fatal:true}).decode(nb); }catch(_){ try{ name=new TextDecoder('euc-kr').decode(nb); }catch(__){ name=new TextDecoder().decode(nb); } } }
    files.push({name,meth,csz,off}); p+=46+nl+xl+cl; }
  const f=files.find(f=>/\.(ont|ot|nt|bblx|mybible|sqlite3|db|bdb|cdb|sdb|txt|cmtx|twm)$/i.test(f.name))||files.find(f=>!f.name.endsWith('/'));
  if(!f) throw new Error('zip');
  const lo=f.off, start=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true), data=u.slice(start,start+f.csz);
  const out = f.meth===0 ? data.buffer : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  return {name:f.name.split('/').pop(), buf:out};
}
async function readModule(file){
  let name=file.name, buf=await file.arrayBuffer(), u=new Uint8Array(buf.slice(0,16));
  if(u[0]===0x50&&u[1]===0x4B){ const z=await unzipFirst(buf); name=z.name; buf=z.buf; u=new Uint8Array(buf.slice(0,16)); }
  else if(u[0]===0x1F&&u[1]===0x8B){ buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); name=name.replace(/\.gz$/i,''); u=new Uint8Array(buf.slice(0,16)); }
  const ext=(name.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase()||'';
  let base=name.replace(/\.(bbl\.mybible|mybible|sqlite3|bblx|bdb|sdb|ont|ot|nt|txt|db)$/i,'');
  if(!/[\p{L}\p{N}]/u.test(base)) base='';
  if(/^(ontx|otx|ntx)$/.test(ext)) throw new Error(HUB.en?'.ontx / .otx / .ntx modules are locked. Please use the free .ont / .ot / .nt version.':'.ontx · .otx · .ntx 모듈은 잠겨 있어서 읽을 수 없어요. 무료 .ont · .ot · .nt 판을 받아 주세요.');
  if(/^bbl$/.test(ext) && new TextDecoder().decode(u.slice(0,15))!=='SQLite format 3') throw new Error(HUB.en?'Old e-Sword (.bbl) modules can\'t be read. Please use the .bblx version (e-Sword 9 or later).':'예전 e-Sword(.bbl) 모듈은 읽을 수 없어요. e-Sword 9 이후의 .bblx 판을 받아 주세요.');
  let r; const isSql=new TextDecoder().decode(u.slice(0,15))==='SQLite format 3';
  if(!isSql && /^(bblx|mybible|sqlite3|db|bdb|sdb|cdb)$/.test(ext)) throw new Error(HUB.en?'This module is locked (encrypted) or damaged. Only free, unlocked modules can be read.':'잠긴(암호가 걸린) 모듈이거나 손상된 파일이에요. 무료로 공개된 잠기지 않은 모듈만 읽을 수 있어요.');
  if(isSql) r=await parseSqlite(buf);
  else {
    const text=decodeBuffer(buf);
    if(/^(ont|ot|nt)$/.test(ext)) r=parseTheWord(text,ext);
    else {
      r=parseBible(text); r.fmt='txt';
      const lc=text.split(/\r?\n/).length;
      if(r.count<1000 || /^[^\n]*\t[^\n]*\t[^\n]*\t/.test(text)){ const tb=parseTabbed(text); if(tb && tb.count>r.count) r=tb; }
      const tm=text.match(/^#title\t+(.+)$/m); if(tm) r.title=tm[1].trim();   // 베이식 Life에서 보낸 번역본 파일
      if(r.count<1000 && lc>=31102 && lc<31102+400){ r=parseTheWord(text,'ont'); }
      else if(r.count<1000 && lc>=23145 && lc<23145+400){ r=parseTheWord(text,'ot'); }
      else if(r.count<1000 && lc>=7957 && lc<7957+400){ r=parseTheWord(text,'nt'); }
    }
  }
  r.base=base; return r;
}
function parseTabbed(text){                 // 책 [탭] 장 [탭] 절 [탭] 본문 (또는 쉼표)
  const B=newBooks(), alias=new Map(BASE_ALIAS); let ok=0;
  for(const line of text.split(/\r?\n/)){ const c=line.split(/\t|\|/); if(c.length<4) continue;
    let b=/^\d+$/.test(c[0].trim())?+c[0]-1:alias.get(norm(c[0])); if(b===undefined) continue;
    const parts=c.slice(3).join(' ').split(/<MH>([\s\S]*?)<Mh>/); let [h,t]=cleanTW(parts[0]);   // <MH>: 절 중간 소제목 (베이식 Life에서 보낸 파일)
    for(let i=1;i<parts.length;i+=2){ const hh=tidy(parts[i]), rest=cleanTW(parts[i+1]||'')[1]; if(rest) t+= t ? '\u2029'+(hh?'\u0001'+hh+'\u0002':'')+rest : rest; }
    const vm=String(c[2]).trim().match(/^(\d+)(?:-(\d+))?$/); if(!vm) continue;
    B.put(b,+c[1],+vm[1],t,h,vm[2]?+vm[2]:0); ok++; }
  return ok>1000?B.done('txt',''):null;
}
