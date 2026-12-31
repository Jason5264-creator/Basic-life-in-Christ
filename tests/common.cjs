const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const baseline = '2bca5c84dfbf8bdef8407d5c0db86fc2e0f5d397';
const read = file => fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const old = file => execFileSync('git', ['-c','safe.directory='+root.split(path.sep).join('/'),
  'show',baseline+':'+file],{cwd:root,encoding:'utf8',maxBuffer:8000000}).replace(/\r\n/g,'\n');
execFileSync(process.execPath,['scripts/sync-common.cjs','--check'],{cwd:root});
const main=old('index.html'), memo=old('memo/index.html');
let now;
class Clock extends Date {
  constructor(...args) { super(...(args.length?args:[now])); }
}
const load = (src, expr) => vm.runInNewContext(src+'\n;('+expr+')',{Date:Clock});
const core = load(read('src/shared/common.js'),'BLCommon');
const lines=(s,...indices)=>indices.map(i=>s.split('\n')[i-1]).join('\n');
const note=load(lines(main,2704,2706,2707,2708),'{esc,pad,ymd,today}');
const bible=load(lines(main,6339,6340,6341,6466),'{esc,pad,ymd,today}');
const embedded=load(lines(main,10541,10605,10624,10625),'{he,ptd,mtd,mdd}');
const standalone=load(lines(memo,680,767,768),'{he,td,dd}');
const score=s=>load(s.slice(s.indexOf('const VNUM='),s.indexOf('function vcLive')),'vcCmp');
const original=[score(main),score(memo)];
for(const file of ['index.html','memo/index.html']){
  const html=read(file);
  assert.equal(html.includes('BLCommon.compareSpeech(target,heard)'),true);
  const code=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).join('\n;');
  new vm.Script(code);
  const recovery=s=>s.split('// BL recovery start')[1].split('// BL recovery end')[0];
  // DB로 옮긴 함수 본문까지 합쳐 기존 복구 코드 전체를 대조한다.
  const database=read('src/storage/database.js');
  const primitives=database.slice(database.indexOf('  const request='),database.indexOf('  return Object.freeze'));
  assert.ok(html.includes(database.trimEnd()));
  const combined=recovery(html).replace('  const {request,open,batch}=BLDatabase;\n',()=>primitives);
  assert.equal(combined,recovery(file==='index.html'?main:memo));
}
for(const value of [null,undefined,0,false,'','a & b <c> "d" '+String.fromCharCode(39),'본문\n<img src=x>','&amp;']){
  assert.equal(core.noteText(value),note.esc(value));
  assert.equal(core.bibleText(value),bible.esc(value));
  assert.equal(core.text(value),embedded.he(value));
  assert.equal(core.quoted(value),standalone.he(value));
}
for(const zone of ['Asia/Seoul','America/New_York','UTC']){
  process.env.TZ=zone;
  for(const instant of ['2024-02-29T00:01','2026-03-08T02:00','2026-11-01T01:20','2026-12-31T23:59']){
    now=new Date(instant).getTime();
    assert.equal(core.today(),note.today());
    assert.equal(core.today(),bible.today());
    assert.equal(core.today(),embedded.ptd());
    for(const n of [-365,-1,0,1,7,31,366]){
      const date=core.reviewDate(n);
      assert.equal(date,embedded.mtd(n));
      assert.equal(date,standalone.td(n));
      assert.equal(core.daysFromToday(date),embedded.mdd(date));
      assert.equal(core.daysFromToday(date),standalone.dd(date));
    }
  }
}
const cases=[['',''],['안녕 세상','안녕'],['same same','same'],['abcde abcde','abcd ab'],
  ['One, two! twelve','1 2 12'],["Don't we?","dont we"],['가'.repeat(801),'가'.repeat(800)+'나']];
let seed=37;
const pick=n=>(seed=seed*16807%2147483647)%n;
const tokens=['가','나다','123','one','?','two','ab','cd','ㄱ','’','다라','좋아'];
const sentence=()=>Array.from({length:pick(18)},()=>tokens[pick(tokens.length)]).join(' ');
for(let i=0;i<300;i++)cases.push([sentence(),sentence()]);
for(const pair of cases){
  const actual=JSON.stringify(core.compareSpeech(...pair));
  for(const fn of original)assert.equal(actual,JSON.stringify(fn(...pair)));
}
console.log('PASS 공통 코드 동기화, 복구 코드 보존, 표시 32건, 날짜 84조합, 음성 비교 307쌍 × 2개 앱');
