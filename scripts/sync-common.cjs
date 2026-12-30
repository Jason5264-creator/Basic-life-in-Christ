// node scripts/sync-common.cjs [--check]
// 새 네트워크 요청 없이 독립 실행하도록 원본을 정해진 위치에 삽입한다.
const fs = require('node:fs');
const path = require('node:path');
const {Script} = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const shared = ['shared/common','storage/database','storage/recovery'];
const mainOnly = ['storage/storage','storage/backup','storage/validation','storage/restore'];
const memory=["catalog","verses","deck","review","progress","hints","notes"].map(name=>'memorize/'+name);
const search = ["search/normalize","search/reference","search/similarity","search/search","search/search-results","search/voice-search"];
const apps = {'index.html':[...shared,...mainOnly,...search,...memory],'memo/index.html':[...shared,...memory]};

function render(file, modules) {
  const html=read(file);
  let next=html, previous=-1;
  for(const module of modules){
    const name='src/'+module+'.js';
    const start='// BEGIN generated '+name;
    const end='// END generated '+name;
    const i=next.indexOf(start), j=next.indexOf(end);
    if(i<=previous || j<=i || i!==next.lastIndexOf(start) || j!==next.lastIndexOf(end))
      throw Error(file+' 생성 구역 순서 또는 경계 오류 '+name);
    const source=read(name).trimEnd();
    if(!source || /<\/script|\/\/ (BEGIN|END) generated/i.test(source))
      throw Error('삽입할 수 없는 원본 '+name);
    new Script(source,{filename:name});
    next=next.slice(0,i+start.length)+'\n'+source+'\n'+next.slice(j);
    previous=next.indexOf(end);
  }
  const scripts=[...next.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  new Script(scripts.map(s=>s[1]).join('\n;'),{filename:file});
  return {file,html,next};
}

const edits=Object.entries(apps).map(([file,modules])=>render(file,modules));
for(const {file,html,next} of edits){
  if(html===next)continue;
  if(process.argv.includes('--check')){
    console.error(file+' 공통 코드 불일치');
    process.exitCode=1;
  }else fs.writeFileSync(path.join(root,file),next);
}
