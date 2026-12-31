const assert=require('node:assert/strict'), fs=require('node:fs'),os=require('node:os'),path=require('node:path');
module.exports=async function({chromium,url,start,ready,sample,restore,backup,check}){
 const getBoot=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8').split('// BL recovery start')[1].split('// BL recovery end')[0];
 assert.equal(getBoot('index.html'),getBoot('memo/index.html'));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bl-synthetic-'));
 let ctx;
 async function open(){
   ctx=await chromium.launchPersistentContext(dir,{channel:process.env.BL_CHANNEL||'msedge',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost']});
   await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const p=await ctx.newPage();await p.goto(url);await ready(p);return p;
 }
 try{
   let p=await open();
   assert.ok(await restore(p,sample));
   await p.reload();await ready(p);
   const original=await backup(p);delete original.exported;
   const next=structuredClone(sample);
   next.deleted.test=50;next.profile.name='interrupted';
   next.bible.kv[0][1]={t:100,text:'interrupted',clips:[]};
   next.bible.kv[2][1].blob='data:audio/webm;base64,CgsM';
   await p.evaluate(d=>{
     const write=HUB.writeBatch;
     HUB.writeBatch=function(db,stores,rows){
       if(stores.includes('records')){window.paused=true;return new Promise(()=>{});}
       return write.call(this,db,stores,rows);
     };
     void qa.importJSON(new File([JSON.stringify(d)],'test.json'));
   },next);
   await p.waitForFunction(()=>window.paused);
   assert.equal(await p.evaluate(()=>localStorage.getItem('hub-name')),'interrupted');
   // Terminate only this disposable test page's renderer, without unload handlers.
   const client=await ctx.newCDPSession(p);
   const crashed=p.waitForEvent('crash',{timeout:10000});
   void client.send('Page.crash').catch(()=>{});
   await crashed;
   await ctx.close();
   p=await open();
   const after=await backup(p);delete after.exported;
   check('브라우저 종료 후 전체 복구',require('node:util').isDeepStrictEqual(after,original));
 }finally{await ctx?.close()}
 const p=await start();
 // Old apps run on fresh, isolated contexts. Never use the operator's profile.
 const base=path.resolve(__dirname,'..');
 for(const [id,version] of [['d809bc5d27a34fe7c28f6f29034bc2d2276f6af1','2.3.244'],['27c9658036a31edeee9c54cb2499627b981446ff','2.3.247'],['9d9abb0df699c2d461c5560eb441239d114a8992','2.3.249']]){
   const oldHtml=require('node:child_process').execFileSync('git',['-c','safe.directory='+base.split(path.sep).join('/'),'show',id+':index.html'],{cwd:base,maxBuffer:8000000,encoding:'utf8'}).replace('HUB.note = {','window.oldQA={buildBackup,ready:()=>!!DB}; HUB.note = {');
   const source=await p.context().browser().newContext({serviceWorkers:'block'});
   await source.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=utf-8',body:oldHtml}):r.abort());
   const old=await source.newPage();
   await old.goto(url);
   await old.waitForFunction(()=>window.oldQA?.ready()&&HUB.bible&&HUB.memo);
   const file=await old.evaluate(async version=>{
     if(HUB.version!==version)throw Error(HUB.version);
     await HUB.note.saveMeditation({bk:'0.1.1',ref:'QA',verse:'test',text:'가상 묵상 '+version});
     return JSON.parse(await oldQA.buildBackup());
   },version);
   await source.close();
   const target=await start();
   assert.equal(await restore(target,file),true);
   const got=await backup(target);
   assert.equal(file.records.length,1);
   assert.deepEqual(got.records,file.records);
   await target.context().close();
   console.log('PASS 이전 앱 생성 백업',version,file.version);
 }
 for(const version of [1,2]){
   const legacy={app:'basic-note',version,records:[{...sample.records[0],id:'v'+version,audios:[],photos:[]}]};
   assert.ok(await restore(p,legacy));
   assert.ok((await backup(p)).records.some(x=>x.id==='v'+version));
 }
 console.log('PASS v1/v2 합성 표본');
 const big=await p.evaluate(async d=>{
   const payload=(n,byte)=>btoa(String.fromCharCode(byte).repeat(n*1024*1024));
   d.audios[0].data='data:audio/webm;base64,'+payload(12,11);
   d.photos[0].data='data:image/png;base64,'+payload(5,22);
   const ok=await qa.importJSON(new File([JSON.stringify(d)],'large.json'));
   const b=JSON.parse(await qa.buildBackup());
   return ok&&d.audios[0].data===b.audios[0].data&&d.photos[0].data===b.photos[0].data;
 },{app:sample.app,version:3,records:sample.records,audios:sample.audios,photos:sample.photos});
 check('12 MiB 녹음 및 5 MiB 사진 데이터 일치',big);
 const zip=await p.evaluate(async()=>{
   const {fbRestore,fbSave,loadFflate,idbGet,idbDel}=qaZip,F=await loadFflate();
   const pack=(kind,items,ls={})=>{
     const files={},meta=[];
     for(const [k,v] of items){
       const j='f'+meta.length+'.json';meta.push({k,j});
       if(v!==undefined)files[j]=F.strToU8(JSON.stringify(v));
     }
     files['basic-life-files.json']=F.strToU8(JSON.stringify({app:'basic-life-files',v:1,kind,items:meta,ls}));
     return new File([F.zipSync(files)],'backup.zip');
   };
   const status=[];
   for(const [kind,key,list,value] of [['tr','tr:test','mv-trs',[[[[1,'QA']]]]],['dic','dic:test','mv-dics',[['qa','뜻']]],['cmt','cmt:test:0','mv-cmts',{e:[],i:'QA'}]]){
     await fbRestore(pack(kind,[[key,value]],{[list]:'[{"id":"test","name":"QA","n":1,"count":1,"books":"1"}]'}));
     status.push(JSON.stringify(await idbGet(key))===JSON.stringify(value)&&JSON.parse(localStorage[list]).some(x=>x.id==='test'));
   }
   await fbRestore(pack('dic',[['dic:incomplete',[1]],['dic:missing',undefined]],{'mv-dics':'[{"id":"incomplete","n":1},{"id":"missing","n":1}]'}));
   status.push((await idbGet('dic:incomplete'))===undefined);
   for(const [kind,key,list] of [['tr','tr:test','mv-trs'],['dic','dic:test','mv-dics'],['cmt','cmt:test:0','mv-cmts']]){
     const original=await idbGet(key);
     window.savedQA=null;
     await fbSave(kind,document.createElement('button'));
     if(!window.savedQA)throw Error('No ZIP '+kind);
     await idbDel(key);
     localStorage.removeItem(list);
     await fbRestore(window.savedQA);
     status.push(JSON.stringify(await idbGet(key))===JSON.stringify(original)&&JSON.parse(localStorage[list]).some(x=>x.id==='test'));
   }
   const bad=new Uint8Array(await window.savedQA.arrayBuffer());
   const cd=bad.findIndex((b,i)=>b===80&&bad[i+1]===75&&bad[i+2]===1&&bad[i+3]===2);
   if(cd<0)throw Error('No ZIP directory');
   bad[cd+16]^=1;
   await idbDel('cmt:test:0');
   await fbRestore(new File([bad],'damaged.zip'));
   status.push((await idbGet('cmt:test:0'))===undefined);
   return status;
 });
 for(const [i,label] of ['번역본 ZIP','사전 ZIP','주석 ZIP','누락 ZIP 부분 저장 방지','앱 생성 역본 ZIP 왕복','앱 생성 사전 ZIP 왕복','앱 생성 주석 ZIP 왕복','손상 ZIP 거부'].entries())check(label,zip[i]);
 await p.goto(url+'memo/');
 await p.waitForFunction(()=>typeof rk==='function'&&!document.body.inert);
 const memo=await p.evaluate(async()=>{
   const field=document.createElement('textarea');field.id='kb';document.body.prepend(field);
   const value={M:{1001:1},X:{},H:{},E:{},CN:{},U:[{i:1001,c:'uM',r:'QA',x:'memo',u:1}],N:{},RV:{1001:{due:'2027-01-01'}},W:{}};
   field.value=JSON.stringify(value);await rk();
   const valid=JSON.parse(localStorage.u61)[0]?.x==='memo'&&!!JSON.parse(localStorage.m61)[1001];
   const orig=localStorage.u61;
   field.value='{}';await rk();
   const bad=localStorage.u61===orig;
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k==='u61'){Storage.prototype.setItem=set;throw new DOMException('test','QuotaExceededError')}return set.call(this,k,v)};
   field.value=JSON.stringify({...value,M:{},U:[]});await rk();Storage.prototype.setItem=set;
   return [valid,bad,localStorage.u61===orig&&!!JSON.parse(localStorage.m61)[1001]];
 });
 for(const [i,label] of ['독립 암송 정상 복원','빈 객체 거부','독립 암송 저장 실패 복구'].entries())check(label,memo[i]);
 await p.context().close();
};
