const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
require('node:child_process').execFileSync(process.execPath,['scripts/sync-common.cjs','--check'],{cwd:root});
const read=n=>fs.readFileSync(path.join(root,n));
const prefix='/Basic-life-in-Christ/';
const findings=[],errors=[];
function check(label,ok){
  console.log(ok?'PASS':'RISK',label);
  if(!ok)findings.push(label);
}
// Only the loopback response exposes the closed-over functions. No production file is edited.
const html=read('index.html').toString().replace('const FB_KINDS=', 'window.qaZip={fbRestore,fbSave,loadFflate,idbGet,idbDel};const FB_KINDS=').replace('HUB.note = {',
 'window.qa={buildBackup,importJSON,ready:()=>!!DB && Array.isArray(RECS)}; HUB.note = {');
const served=html.replace('Object.assign(window,{vcBtn,','Object.assign(window,{vcCmp,vcBtn,').replace("function downloadBlob(b,name){","function downloadBlob(b,name){window.savedQA=b;return;");
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(prefix.length);
 const file=name===''?'index.html':name==='memo/'?'memo/index.html':name;
 if(!req.url.startsWith(prefix)||! /^(memo\/)?(index\.html|sw\.js|manifest\.webmanifest)$|^version\.json$|^data\/daily-bible-plan\.json$|^icons\/[\w-]+\.png$|^bible\/[\w/-]+\.json\.gz$|^lib\/[\w-]+\.(js|wasm)$/.test(file)||!fs.existsSync(path.join(root,file))){
   res.writeHead(404);res.end();return;
 }
 res.setHeader('Content-Type',({html:'text/html; charset=utf-8',js:'text/javascript',png:'image/png',wasm:'application/wasm',gz:'application/octet-stream'})[file.split('.').pop()]||'application/json');
 res.end(file==='index.html'?served:read(file));
});
let browser,url;
async function start(){
 const ctx=await browser.newContext();
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);
 await ready(p);
 return p;
}
async function ready(p){
 await p.waitForFunction(()=>window.qa?.ready()&&HUB.bible&&HUB.memo,null,{timeout:12000});
 await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:10000});
}
const restore=(p,d)=>p.evaluate(data=>qa.importJSON(new File([JSON.stringify(data)],'test.json')),d);
const backup=p=>p.evaluate(async()=>JSON.parse(await qa.buildBackup()));
const sample={
 app:'basic-note',version:3,deleted:{removed:10},
 records:[{id:'test',cat:'prayer',sub:'',date:'2026-12-01',created:1,updated:3,f:{text:'가상 기도'},audios:['a'],photos:['p']}],
 audios:[{id:'a',data:'data:audio/webm;base64,AQID'}],
 photos:[{id:'p',data:'data:image/png;base64,BAUG'}],
 cal:{'2026-12-01':{u:1,t:'달력',a:[],h:[]}},
 gp:{list:[{id:'g',u:2,to:{goal:'연습'}}],cur:'g',del:{}},
 money:{tx:[{id:'t',u:1,amt:100}],del:{}},
 profile:{name:'QA'},
 bible:{app:'malsseum-viewer',ls:{'mv-bms':'[{"b":0,"c":1,"v":1}]','mv-read':'{"0":{"1":1}}'},
 kv:[['memo:0:1:1',{text:'묵상',clips:[],t:2}],['ink:0:1',{t:3,strokes:[[1,2]]}],['rec:krv:0:1',{_blob:1,blob:'data:audio/webm;base64,BwgJ'}]]},
 memo:{app:'memorize60',ls:{u61:'[{"i":1001,"c":"uM","code":"uM★","t":"QA","e":"test","u":1,"r":"테스트 1:1","x":"가상 본문"}]',m61:'{"1001":1}',rv61:'{"1001":{"d":"2027-01-01"}}'}}
};
async function verifyFailures(){
 const p=await start();
 const base=structuredClone(sample);
 base.bible.ls['mv-mdhint']='off';
 assert.equal(await restore(p,base),true);
 await p.reload();await ready(p);
 const snapshot=async()=>{
   const data=await backup(p);delete data.exported;
   return data;
 };
 const original=await snapshot();
 assert.equal(original.bible.ls['mv-mdhint'],'off');
 for(const invalid of [{photos:[]},{version:99},{bible:{kv:[['rec:bad',{_blob:1,blob:'bad'}]]}},{memo:{ls:{u61:'{}'}}}]){
   assert.equal(await restore(p,{...base,...invalid,deleted:{test:10}}),false);
   assert.deepEqual(await snapshot(),original);
 }
 console.log('PASS 사전 검증 4건 및 기존 힌트 설정');
 const incoming=structuredClone(base);
 incoming.deleted.test=10;
 incoming.profile.name='교체';
 incoming.bible.kv[0][1]={t:99,text:'교체',clips:[]};
 incoming.bible.kv.push(['ink:extra',{t:1,items:[]}]);
 incoming.memo.ls.u61=incoming.memo.ls.u61.replace('가상 본문','다른 본문');
 for(const step of ['quota','abort']){
   await p.evaluate(step=>{
     window.injected=false;
     if(step==='quota'){
       const set=Storage.prototype.setItem;
       Storage.prototype.setItem=function(k,v){
         if(k==='hub-name'){Storage.prototype.setItem=set;window.injected=true;throw new DOMException('test','QuotaExceededError')}
         return set.call(this,k,v);
       };
     }else{
       const del=IDBObjectStore.prototype.delete;
       IDBObjectStore.prototype.delete=function(k){
         const r=del.call(this,k);
         if(this.name==='records'){
           IDBObjectStore.prototype.delete=del;
           window.injected=true;
           this.transaction.abort();
         }
         return r;
       };
     }
   },step);
   assert.equal(await restore(p,incoming),false);
   assert.equal(await p.evaluate(()=>window.injected),true);
   assert.deepEqual(await snapshot(),original);
   await p.reload();await ready(p);
   assert.deepEqual(await snapshot(),original);
   console.log('PASS 복원 실패 직후 및 재시작 후 전체 표본 일치',step);
 }
 assert.equal(await restore(p,incoming),true);
 await p.reload();await ready(p);
 const after=await snapshot();
 for(const k of ['records','audios','photos'])assert.deepEqual(after[k],[]);
 assert.equal(after.deleted.test,10);
 console.log('PASS 정상 삭제 병합과 첨부 정리');
 await p.context().close();
}
async function verifyLegacy(){
 const p=await start();
 await p.evaluate(async()=>{
   const d=await new Promise(resolve=>{const r=indexedDB.open('malsseum-viewer');r.onsuccess=()=>resolve(r.result)});
   const tx=d.transaction('kv','readwrite'),s=tx.objectStore('kv');
   s.put({blob:new Blob(['abc'])},'rec:0.1.1');
   s.put({blob:new Blob(['old'])},'rec:0.1.2');
   s.put({blob:new Blob(['new'])},'rec:krv:0.1.2');
   localStorage.setItem('mv-recs','{"0.1.1":1,"0.1.2":1}');
   localStorage.setItem('mv-recs2','{}');
   await new Promise(r=>tx.oncomplete=r);d.close();
 });
 await p.reload();await ready(p);
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mv-recs2'))?.krv?.['0.1.2']);
 const map=new Map((await backup(p)).bible.kv);
 assert.ok(map.get('rec:krv:0.1.1').blob.endsWith('YWJj'));
 assert.ok(map.get('rec:krv:0.1.2').blob.endsWith('bmV3'));
 assert.ok(map.get('rec:0.1.2').blob.endsWith('b2xk'));
 console.log('PASS 구버전 녹음 재시도 및 충돌 원본 보존');
 await p.context().close();
}
async function run(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 url='http://localhost:'+server.address().port+prefix;
 browser=await chromium.launch({channel:process.env.BL_CHANNEL||'msedge',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost']});
 console.log(browser.version());
 if(process.env.BL_EXTRA==='1'){
   await require('./phase2b1.cjs')({chromium,url,start,ready,sample,restore,backup,check});
   assert.deepEqual(errors,[]);
   if(findings.length)process.exitCode=2;
   return;
 }
 const a=await start();
 assert.equal(await a.evaluate(()=>HUB.version),JSON.parse(read('version.json')).version);
 await restore(a,sample);
 await a.reload(); await ready(a);
 await a.evaluate(()=>localStorage.setItem('mv-cmp','true'));
 const first=await backup(a);
 assert.equal(first.bible.ls['mv-cmp'],'true');
 const b=await start();
 await restore(b,first);
 await b.reload(); await ready(b);
 const second=await backup(b);
 for(const field of ['records','audios','photos','deleted','cal']){
   assert.deepEqual(first[field],sample[field]);assert.deepEqual(second[field],first[field]);console.log('PASS',field);
 }
 for(const pick of [x=>x.gp.list,x=>x.money.tx,x=>x.profile.name,x=>x.bible.ls['mv-bms'],x=>x.bible.ls['mv-read'],x=>x.memo.ls.u61,x=>x.memo.ls.m61,x=>x.memo.ls.rv61]){
   assert.deepEqual(pick(first),pick(sample));assert.deepEqual(pick(second),pick(first));console.log('PASS',pick.toString());
 }
 for(const [k,v] of sample.bible.kv){
   for(const d of [first,second])assert.deepEqual(new Map(d.bible.kv).get(k),v);
   console.log('PASS',k);
 }
 check('대조 모드 설정 복원',second.bible.ls['mv-cmp']==='true');
 await restore(b,{app:'wrong',records:[]});
 assert.deepEqual((await backup(b)).records,sample.records);
 const old=structuredClone(sample.records[0]);old.updated=1;old.f.text='old';
 await restore(b,{app:'basic-note',records:[old]});
 assert.deepEqual((await backup(b)).records,sample.records);
 console.log('PASS 잘못된 형식 거부 및 최신 기록 유지');
 // A deliberate late failure after applying a tombstone, in the disposable destination only.
 await b.evaluate(()=>{HUB.bible.importData=async()=>{throw Error('QA failure')}});
 await restore(b,{app:'basic-note',version:3,deleted:{test:10},records:[],bible:{}});
 check('후반 복원 오류 시 원래 기록 유지',(await backup(b)).records.length===1);
 const conflict=await start();
 const other=structuredClone(sample.memo);
 const linked=structuredClone(sample.memo);
 Object.assign(linked.ls,{
   n61:'{"1001":[{"d":"2026-12-01","s":"QA"}]}',
   w61:'{"custom":{"1001":"alternate"}}',x61:'{"1001":"edited"}',
   h61:'{"1001":{"r":"QA"}}',e61:'{"1001":"en"}'
 });
 other.ls.u61=other.ls.u61.replace('가상 본문','다른 본문');
 delete other.ls.m61; delete other.ls.rv61;
 await restore(conflict,{app:'basic-note',records:[],memo:other});
 await restore(conflict,{app:'basic-note',records:[],memo:linked});
 const merged=(await backup(conflict)).memo.ls;
 const added=JSON.parse(merged.u61).find(x=>x.x==='가상 본문');
 assert.ok(added && added.i!==1001);
 check('암송 ID 충돌 시 상태와 일정 재연결',!!JSON.parse(merged.m61)[added.i] && !!JSON.parse(merged.rv61)[added.i]);
 for(const key of ['n61','w61','x61','h61','e61','m61','rv61']){
   const data=JSON.parse(merged[key]),expected=JSON.parse(linked.ls[key]);
   const actual=key==='w61'?data.custom:data;
   assert.deepEqual(actual[added.i],(key==='w61'?expected.custom:expected)[1001]);
   assert.equal(actual[1001],undefined);
 }
 console.log('PASS 암송 연결 7종 보존 및 기존 구절 분리');
 const c=await start(),ctx=c.context(),m=await ctx.newPage();
 await m.goto(url+'memo/');
 await m.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/memo/sw.js') && navigator.serviceWorker.controller.state==='activated',null,{timeout:10000});
 const memoCached=()=>m.evaluate(async()=>!!await caches.match('./'));
 await m.waitForFunction(async()=>!!await caches.match('./'));
 await c.evaluate(async()=>{await caches.open('other-app')});
 await ctx.setOffline(true);
 await c.reload();await ready(c);await m.reload();
 for(const app of [c,m]){
   const result=await app.evaluate(()=>({
     score:vcCmp('하나 one','하나 1').sc,
     due:typeof mtd==='function'?mdd(mtd(7)):dd(td(7)),
     text:he('<QA> &')
   }));
   assert.deepEqual(result,{score:100,due:7,text:'&lt;QA&gt; &amp;'});
 }
 console.log('PASS 오프라인 공통 함수 연결');
 assert.ok(await m.locator('script').count()>0);
 console.log('PASS 메인 및 암송 앱 오프라인 재시작');
 await ctx.setOffline(false);
 assert.ok(await memoCached());
 await Promise.all([c.waitForEvent('load'),c.evaluate(()=>HUB.applyUpdate())]);
 await ready(c);
 check('수동 업데이트 후 암송 앱 캐시 유지',await memoCached());
 assert.ok(await c.evaluate(()=>caches.has('other-app')));
 await ctx.setOffline(true);
 const reopened=await m.reload({timeout:8000}).then(r=>r.ok()).catch(()=>false);
 check('업데이트 직후 암송 앱 오프라인 재시작',reopened);
 await verifyFailures();
 await verifyLegacy();
 assert.deepEqual(errors,[]);
 console.log('위험 재현',findings.length);
 if(findings.length)process.exitCode=2;
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
