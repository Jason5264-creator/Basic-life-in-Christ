// 별도 검토본만 생성한다. 기존 앱과 서비스 워커는 수정하지 않는다.
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
function build(){
  let html=read('index.html');
  function before(marker,source){
    if(html.split(marker).length!==2)throw Error(marker);
    html=html.replace(marker,()=>source+'\n'+marker);
  }
  before('HUB.note = {',read('preview/notes.js'));
  const books=Object.fromEntries(['web','kjv'].map(id=>[id,fs.readFileSync(path.resolve(__dirname,'../bible/'+id+'.json.gz')).toString('base64')]));
  before('HUB.bible={', 'const reviewBooks='+JSON.stringify(books)+';\\n'.replace('\\n','\n')+read('preview/reader.js'));
  before('</body>','<script>\n'+read('preview/workspace.js').replace('/* THEME */',()=>JSON.stringify(read('preview/theme.css')))+'\n</script>');
  return html.replace("if('serviceWorker' in navigator && (location.protocol", "if(false && (location.protocol");
}
module.exports=build;
if(require.main===module)fs.writeFileSync('preview.html',build(),{flag:'wx'});
