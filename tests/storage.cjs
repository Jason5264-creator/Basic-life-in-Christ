// 실행 앱의 저장소를 열지 않고 이전 버전과 백업·검증 동작을 비교한다.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const source=name=>read('src/storage/'+name+'.js');
const old=execFileSync('git',['-c','safe.directory='+root.split(path.sep).join('/'),
  'show','22f0ae6f153a19d9b37b1b5d89b2b66c4f661b58:index.html'],
  {cwd:root,encoding:'utf8',maxBuffer:8000000}).replace(/\r\n/g,'\n');
function section(start,end){
  const a=old.indexOf(start), b=old.indexOf(end,a);
  assert.ok(a>=0&&b>a);
  return old.slice(a,b);
}
class FixedClock extends Date { constructor(){super('2026-12-30T03:00:00Z')} }
class Reader {
  readAsDataURL(value){this.result=value;queueMicrotask(()=>this.onload());}
}
const record={id:'r',date:'2026-12-30',cat:'prayer',f:{text:'기도'},updated:3,audios:['a'],photos:['p']};
const data={
  photos:[{id:['basic-life','restore-v1'],settings:['internal']},{id:'p',blob:'data:image/png;base64,BAUG'}],
  audios:[{id:'a',blob:'data:audio/webm;base64,AQID'}]
};
const deps={
  HUB:{name:()=> '가상 사용자',logo:()=>'',bible:{exportData:async()=>({ls:{'mv-mdhint':'off'},kv:[]})},
    memo:{exportData:()=>({ls:{u61:'[]'}})}},
  all:async key=>data[key],getTombs:()=>({deleted:10}),calExport:async()=>({}),
  gpAll:()=>({list:[]}),mnAll:()=>({tx:[]}),RECS:[record],Date:FixedClock,FileReader:Reader
};
const before=vm.runInNewContext(section('const blobToDataURL =','\n')+'\n'+
  section('async function buildBackup()','async function exportJSON()')+
  section('function validateRestore(d)','// 일반 백업 복원 전용')+
  '\n({buildBackup,validateRestore})',deps);
const after=vm.runInNewContext(source('backup')+source('validation')+
  '\n({buildBackup:BLBackup.create(deps),validateRestore:BLValidation.validateRestore,read:BLValidation.read})',
  {Date:FixedClock,FileReader:Reader,deps:{...deps,records:()=>deps.RECS}});
function accepts(fn,v){try{fn(v);return true}catch(_){return false}}
async function run(){
  const text=await after.buildBackup();
  assert.equal(text,await before.buildBackup());
  assert.ok(!text.includes('internal'));
  const valid=JSON.parse(text);
  const file=s=>({text:async()=>s});
  assert.equal(JSON.stringify(await after.read(file(text))),text);
  for(const version of [undefined,1,2,3,4]){
    const d={...valid,version};
    assert.equal(accepts(after.validateRestore,d),accepts(before.validateRestore,d));
    assert.equal(accepts(after.validateRestore,d),version!==4);
  }
  for(const invalid of [{app:'other'},{records:[record,record]},{audios:[]},{photos:[]},
    {deleted:{x:-1}},{memo:{ls:{u61:'{}'}}},{bible:{kv:[['clip:a',{_blob:1,blob:'broken'}]]}}]){
    const d={...valid,...invalid};
    assert.equal(accepts(before.validateRestore,d),false);
    await assert.rejects(after.read(file(JSON.stringify(d))));
  }
  await assert.rejects(after.read(file('{')));
  deps.RECS=[{...record,updated:4,f:{text:'수정'}}];
  const next=await after.buildBackup();
  assert.notEqual(text,next);
  assert.equal(next,await before.buildBackup());
  console.log('PASS 백업 문자열 2건, 내부 복구 기록 제외, 버전 5조건, 잘못된 입력 8건');
}
run().catch(e=>{console.error(e);process.exitCode=1});
