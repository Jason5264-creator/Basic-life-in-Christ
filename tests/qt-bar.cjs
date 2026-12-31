const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BL_CHANNEL||'chrome'});
 try{
 const p=await browser.newPage({locale:'ko-KR',serviceWorkers:'block',viewport:{width:360,height:760}});
 p.setDefaultTimeout(6000);
 const url='http://127.0.0.1:34675/',errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const scroll=process.env.BL_SCROLL==='1';
 if(scroll)await p.addInitScript(()=>localStorage.setItem('mv-chnav',JSON.stringify('scroll')));
 const range=scroll?'3:1-18':'3:16-18';
 const date=await p.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
 await p.route('**/*',r=>{
   const u=r.request().url();
   if(u===url)return r.fulfill({body:require('fs').readFileSync('index.html','utf8').replace('HUB.bible={','HUB.testRedraw=rerenderKeep; HUB.bible={').replace('HUB.note = {',`HUB.seedQT=()=>saveRec({...newRec('word','med',today()),f:{qt:1,ref:'기존 구절',verse:'기존 본문'}});HUB.note = {`),contentType:'text/html; charset=utf-8'});
   if(u.includes('daily-bible-plan.json'))return r.fulfill({json:{days:{[date]:{book:'요한복음',range}}}});
   return r.abort();
 });
 await p.goto(url);
 await p.waitForFunction(()=>window.HUB?.bible?.ready()&&HUB.memo&&!document.body.inert);
 const open=async()=>{
   await p.evaluate(()=>{HUB.showApp('note');HUB.note.home()});
   await p.locator('[data-a=qtopen]').first().click();
   await p.locator('#vReader .v[data-k="42.3.16"]').waitFor();
 };
 await open();console.log('PASS QT passage');
 async function checkStart(){
   await p.waitForTimeout(950);
   const state=await p.evaluate(()=>{
     const bar=document.querySelector('#qtReadingBar'),first=document.querySelector('.v[data-k="42.3.1"]');
     return {chapter:document.querySelector('#chapBtn').innerText,bottom:bar?.getBoundingClientRect().bottom,y:first?.getBoundingClientRect().top};
   });
   console.log(state);
   assert.match(state.chapter,/3장/);
   assert(state.bottom>0&&state.y>=state.bottom-1&&state.y<600);
 }
 if(scroll)await checkStart();
 const bar=p.locator('#qtReadingBar');
 await bar.waitFor();
 assert((await bar.innerText()).includes(range));
 async function reloadReader(){
   await p.reload();
   await p.locator('#vReader .v[data-k="42.3.16"]').waitFor();
 }
 await reloadReader();
 await bar.waitFor({timeout:3000});
 if(scroll){
   await checkStart();
   await p.mouse.wheel(0,300);
   await p.waitForTimeout(350);
   assert.equal(await bar.count(),1);
   await p.mouse.wheel(0,-650);
   await p.waitForFunction(()=>document.querySelector('#chapBtn').innerText.includes('2장'));
   assert.equal(await bar.count(),0);
   await open();
   await checkStart();
 }
 assert((await bar.innerText()).includes(range));
 await p.evaluate(()=>HUB.testRedraw());
 assert.equal(await bar.count(),1,'QT bar after same-chapter redraw');
 for(const width of [360,768,1280]){
   await p.setViewportSize({width,height:760});
   assert(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }
 await bar.getByRole('button',{name:'QT 안내 닫기'}).click();
 assert.equal(await bar.count(),0);
 await reloadReader();
 await p.evaluate(()=>HUB.testRedraw());
 assert.equal(await bar.count(),0);
 await open();
 await open();
 assert.equal(await bar.count(),1);
 await p.evaluate(()=>HUB.bible.open('요한복음 4:1'));
 assert.equal(await bar.count(),0);
 await open();
 await bar.getByText('묵상 기록').click();
 const fields=p.locator('#sheet input,#sheet textarea');
 await fields.first().waitFor();
 const values=await fields.evaluateAll(els=>els.map(el=>el.value));
 assert(values.some(x=>x.includes(range)));
 assert(values.some(x=>x.includes('하나님')&&x.includes('세상')));
 await p.reload();
 await p.waitForFunction(()=>window.HUB?.bible?.ready()&&HUB.memo&&!document.body.inert);
 await p.evaluate(()=>HUB.seedQT());
 await open();
 await bar.getByText('묵상 기록').click();
 await fields.first().waitFor();
 const previous=await fields.evaluateAll(els=>els.map(el=>el.value));
 assert(previous.includes('기존 본문')&&previous.includes('기존 구절'));
 assert.deepEqual(errors,[]);
 console.log('PASS QT bar, dismiss, chapter, editor');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
