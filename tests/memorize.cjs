// 이전 커밋과 현재 앱을 동일한 가상 데이터로 실행한다. 운영 URL은 사용하지 않는다.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const revision='dbc172d5efd5ae2a8c200847038bcb8b45572c8b';
const files=['index.html','memo/index.html'];
const source=(file,old)=>old?execFileSync('git',['-c','safe.directory='+root.split(path.sep).join('/'),
  'show',revision+':'+file],{cwd:root,maxBuffer:8000000,encoding:'utf8'}):fs.readFileSync(path.join(root,file),'utf8');
const pages=files.map(file=>[source(file,true),source(file,false)]);
const server=http.createServer((req,res)=>{res.writeHead(404);res.end()});
const errors=[];
let browser,url;
async function evaluate(ctx,index,version){
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-31T09:00:00Z'));
  const address=url+files[index];
  await p.route('**/*',r=>r.request().url()===address?
    r.fulfill({body:pages[index][version],contentType:'text/html; charset=utf-8'}):r.abort());
  await p.goto(address);
  await p.waitForFunction(()=>!document.body.inert&&typeof deck==='function'&&V.length>=240);
  const result=await p.evaluate(main=>{
    const results={};
    results.all=[B0,B1];
    const ids=cards=>cards.map(v=>v.i);
    const schedule=main?MRV:RV;
    U.length=0;
    ad1('M','제목','QA 1:1','테스트','test');
    ad1('uZ','다른 제목','QA 1:2','둘째','second');
    H[1000]={r:'QA 수정',t:'수정 제목'};
    rb2();
    results.user=V.slice(-2);
    for(const v of V)if(v.i%3===0)M[v.i]=1;
    M[1000]=1;
    schedule[2]={n:1,due:'2026-12-31'};
    schedule[0]={n:6,due:'2026-12-29',d:'2026-12-31'};
    schedule[3]={n:0,due:'2026-12-31'};
    syncR();
    results.synced=structuredClone(schedule);
    results.decks=[];
    for(const sr of ['60','180','U'])for(const cat of ['*',sr==='60'?'A':sr==='180'?'1':'uM','none'])
      for(const only of [true,false])for(const shuf of [true,false]){
        Object.assign(S,{sr,cat,only,shuf,due:false,pl:false,seed:27});
        results.decks.push(ids(deck()));
      }
    Object.assign(S,{sr:'60',cat:'*',only:false,shuf:false,pl:true});
    results.plan=ids(deck());
    S.due=true;
    results.queue=[ids(deck()),nextDue(),doneToday()];
    S.pl=false;
    const grade=main?dgr:gr;
    results.grades=[];
    for(const ok of [1,0]){
      S.pos=0;
      const id=deck()[0].i;
      grade(ok);
      results.grades.push([id,schedule[id]]);
    }
    S.due=false;
    results.daily=[];
    for(const mode of ['seq','rand'])for(const count of [1,3,20]){
      localStorage.setItem('mv-rvm',mode);
      localStorage.setItem('mv-rvn',String(count));
      results.daily.push(ids(rvList()));
    }
    Object.assign(S,{show:true,pct:100,pos:0,mode:'card'});
    results.hints=[];
    for(let n=0;n<6;n++){
      hide();
      results.hints.push([S.pct,bw('하나  둘 셋 넷 다섯 여섯',V[1],7)]);
    }
    go(-1);results.previous=S.pos;go(1);results.forward=S.pos;
    Object.assign(S,{sr:'U',cat:'*',nt:true,pos:0});
    R();
    const field=document.getElementById('nt');
    field.value='  테스트 묵상  ';an(1000);
    results.notes=[structuredClone(N),nv()];
    window.confirm=()=>false;dn(1000,0);
    results.cancel=!!N[1000];
    if(main){window.confirm=()=>true;dn(1000,0)}
    results.empty=!N[1000];
    if(main)results.stats=HUB.memo.stats();
    su();save();
    return results;
  },index===0);
  await p.close();
  return result;
}
async function run(){
  execFileSync(process.execPath,['scripts/sync-common.cjs','--check'],{cwd:root});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  url='http://127.0.0.1:'+server.address().port+'/';
  browser=await chromium.launch({channel:process.env.BL_CHANNEL||'msedge'});
  for(const i of [0,1]){
    const values=[];
    for(const v of [0,1]){
      const ctx=await browser.newContext({serviceWorkers:'block',locale:'ko-KR',timezoneId:'Asia/Seoul'});
      values.push(await evaluate(ctx,i,v));
      await ctx.close();
    }
    const [old,current]=values;
    assert.deepEqual(current.all.map(x=>x.length),[60,180]);
    assert.deepEqual(current.user.map(v=>v.i),[1000,1001]);
    assert.equal(current.cancel,i===0);
    assert.ok(current.empty);
    assert.deepEqual(current.hints.map(x=>x[0]),[100,80,60,40,20,100]);
    for(const key of Object.keys(old))assert.deepEqual(current[key],old[key],files[i]+' '+key);
    console.log('PASS',files[i],'기본 240구절, 카드 36조합, 계획, 일정, 채점, 일일 복습 6조합, 힌트, 이동, 묵상');
  }
  // 두 앱은 경로만 다르고 같은 브라우저 저장소를 사용한다.
  const shared=await browser.newContext({serviceWorkers:'block',locale:'ko-KR',timezoneId:'Asia/Seoul'});
  const p=await shared.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{
    const i=files.findIndex(f=>url+f===r.request().url());
    return i<0?r.abort():r.fulfill({body:pages[i][1],contentType:'text/html; charset=utf-8'});
  });
  let sharedCount=0;
  for(const i of [0,1,0]){
    await p.goto(url+files[i]);
    await p.waitForFunction(()=>!document.body.inert&&typeof deck==='function'&&V.length>=240);
    const saved=await p.evaluate(()=>{
      const snapshot={ids:U.map(x=>x.i),marked:U.map(x=>M[x.i]),notes:U.map(x=>N[x.i]?.[0]?.s),
        scheduled:U.map(x=>!!(typeof MRV==='undefined'?RV:MRV)[x.i])};
      if(U.length<2){
        const n=U.length;
        ad1('uM','QA','QA '+n,'sample '+n,'sample');
        const id=U[n].i;
        M[id]=1;N[id]=[{d:'2026-12-31',s:'note '+n}];su();save();sn();rb2();syncR();
      }
      return snapshot;
    });
    const n=sharedCount++;
    assert.deepEqual(saved.ids,[1000,1001].slice(0,n));
    assert.deepEqual(saved.marked,Array(n).fill(1));
    assert.deepEqual(saved.notes,['note 0','note 1'].slice(0,n));
    assert.deepEqual(saved.scheduled,Array(n).fill(true));
  }
  await shared.close();
  console.log('PASS 메인 → 독립 → 메인 사용자 구절·진도·노트·일정 공유');
  assert.deepEqual(errors,[]);
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
