// 검색 결과를 이전 커밋과 비교한다. 운영 URL, 실제 마이크, 사용자 프로필을 사용하지 않는다.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const old='9db073fa501cd18aa237dd3978dfeda39311d398';
const previous=execFileSync('git',['-c','safe.directory='+root.split(path.sep).join('/'),'show',old+':index.html'],
  {cwd:root,encoding:'utf8',maxBuffer:8000000});
const current=fs.readFileSync(path.join(root,'index.html'),'utf8');
const url='http://127.0.0.1:36983/Basic-life-in-Christ/';
const errors=[];
async function snapshot(browser,source,lang){
  const ctx=await browser.newContext({locale:lang==='ko'?'ko-KR':'en-US',serviceWorkers:'block'});
  try{
    const p=await ctx.newPage();
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await p.addInitScript(lang=>{
      localStorage.setItem('hub-lang',lang);
      window.SpeechRecognition=class {
        start(){window.testMic=this}
        abort(){}
      };
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[]})}});
    },lang);
    const hook='window.qaSearch={parseRef,refLike,cleanQ,runSearch,guessVerses,similarWords,wordSearch,get bestAlt(){return bestAlt},WS,get wsMic(){return wsMic},openPicker,st,books:BOOKS,base:()=>BASE,swap:data=>{BIBLE=data},ready:()=>!!BIBLE&&!!BASE};';
    const html=source.replace('function openSearch(){',hook+'function openSearch(){');
    assert.ok(html.includes(hook));
    await p.route('**/*',r=>{
      const u=r.request().url();
      if(u===url)return r.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if(u.startsWith(url+'bible/')){
        const f=new URL(u).pathname.split('/').pop();
        if(['web.json.gz','kjv.json.gz'].includes(f))return r.fulfill({path:path.join(root,'bible',f)});
      }
      return r.abort();
    });
    await p.goto(url);
    await p.waitForFunction(()=>window.qaSearch?.ready()&&window.HUB.bible&&!document.body.inert);
    return await p.evaluate(async()=>{
      const a=qaSearch;
      const data={refs:[],searches:[],voice:[],ui:[]},times={};
      const alternatives=[['요한복음 삼 장 십육 절','사랑'],['blah','John three sixteen'],['zzzz','사랑'],['nothing1234','xyz'],['','']];
      const q=['요3:16','요316','고전13:4','창세기 일장 일절','시편 이십삼편','시편 119편 105절',
        '요한복음 삼장 십육절 찾아줘','마태복음 99장','요한복음 3:999','요한보금 3장 16절',
        'John three sixteen','first John 1:9','Psalm one hundred nineteen verse 105','1 Cor 13:4',
        'search for love','하나님을 찾아 주세요','믿음 소망 사랑','없는책 999','', ...a.books.flatMap(b=>[b.ab+'1:1',b.eng+' 1:1'])];
      const show=(query,scope='all',book=0)=>{
        Object.assign(a.WS,{q:query,scope,book});
        a.wordSearch();
        return document.querySelector('#pickBody').innerHTML;
      };
      const get=async id=>{
        const res=await fetch('bible/'+id+'.json.gz');
        return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
      };
      const versions={krv:a.base(),kjv:await get('kjv'),web:await get('web')};
      for(const [id,body] of Object.entries(versions)){
        a.swap(body);
        const ko=id==='krv', word=ko?'하나님':'the',multi=ko?'사랑 하나님':'love god';
        const near=ko?'태초에 하나님이 천지를 창조하셨다':'in the beginning god created the heavns';
        const typo=ko?'사랑함다':'believethh';
        for(const raw of q){
          const cleaned=a.cleanQ(raw);
          data.refs.push([cleaned,a.refLike(cleaned),a.parseRef(cleaned)]);
        }
        for(const [query,scope,book] of [[word,'all',0],[multi,'all',0],[word,'ot',0],[word,'nt',0],
          [word,'book',42],[near,'all',0],[typo,'all',0],['[.*?]','book',0],[ko?'하나님께서':'believing','all',0],
          [ko?'사랑':'LOVE','book',45],['xyz없는표현','all',0]]){
          const range={all:[0,65],ot:[0,38],nt:[39,65],book:[book,book]}[scope];
          const result=a.runSearch(query.toLowerCase().split(/\s+/),range);
          if(result.out.length!==Math.min(300,result.total))throw Error('표시 개수');
          if(Object.values(result.per).reduce((s,n)=>s+n,0)!==result.total)throw Error('책별 합계');
          data.searches.push([id,query,result,show(query,scope,book)]);
        }
        const guesses=a.guessVerses(near,[0,65]);
        if(!guesses.length||guesses.length>30)throw Error('유사 구절 '+id);
        data.searches.push([guesses,a.guessVerses(near,[39,65]),a.similarWords([typo])]);
        for(const list of alternatives)data.voice.push(a.bestAlt(list));
        const ms=[];
        for(let n=0;n<9;n++){
          const start=performance.now();
          a.runSearch(multi.split(' '),[0,65]);
          if(n>=2)ms.push(performance.now()-start);
        }
        times[id]=ms.sort((x,y)=>x-y)[3];
      }
      a.swap(versions.krv);
      const input=document.querySelector('#refInput'),box=document.querySelector('#pickBody');
      a.openPicker();
      Object.assign(a.WS,{scope:'all',book:0});
      input.value='사랑';input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
      data.ui.push(box.innerHTML);
      box.querySelector('[data-scope="nt"]').click();
      data.ui.push(box.innerHTML);
      box.querySelector('[data-sbook]').click();
      data.ui.push(box.innerHTML);
      await a.wsMic(false);
      const candidates=Object.assign([{transcript:'zzzz'},{transcript:'믿음'}],{isFinal:true});
      window.testMic.onresult({results:[candidates]});
      data.ui.push([input.value,box.innerHTML]);
      if(input.value!=='믿음')throw Error('음성 후보 선택');
      const row=box.querySelector('[data-sr]');
      const ref=row.dataset.sr;
      row.click();
      data.ui.push([ref,a.st.b,a.st.c]);
      return {data,times};
    });
  }finally{await ctx.close()}
}
async function run(){
  const channel=process.env.BL_CHANNEL||'msedge';
  const browser=await chromium.launch({channel});
  try{
    for(const lang of ['ko','en']){
      const before=await snapshot(browser,previous,lang),after=await snapshot(browser,current,lang);
      for(const [key,list] of Object.entries(before.data)){
        assert.equal(after.data[key].length,list.length);
        list.forEach((value,i)=>assert.ok(require('node:util').isDeepStrictEqual(after.data[key][i],value),key+' '+i));
      }
      console.log(channel,lang,'PASS',Object.fromEntries(Object.entries(before.data).map(([k,v])=>[k,v.length])),
        'median ms',JSON.stringify(before.times),'->',JSON.stringify(after.times));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
