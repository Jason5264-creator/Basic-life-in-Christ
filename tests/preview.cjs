const {chromium}=require('playwright'),assert=require('node:assert/strict'),build=require('../scripts/preview.cjs');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BL_CHANNEL||'chrome'});
 try{
 const p=await browser.newPage({serviceWorkers:'block',locale:'ko-KR'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const url='http://127.0.0.1:36481/';
 await p.route('**/*',route=>route.request().url()===url?route.fulfill({contentType:'text/html; charset=utf-8',body:build()}):route.abort());
 await p.goto(url);
 const d=p.locator('dialog[open]').last(),click=t=>d.getByRole('button',{name:t,exact:true}).first().click({timeout:4000});
 await d.waitFor({timeout:20000});
 for(const width of [360,768,1280]){
   await p.setViewportSize({width,height:780});
   for(const name of ['말씀','묵상','연구','훈련','나의 공간','말씀']){
     await click(name);
     assert(await d.evaluate(el=>[el,...el.querySelectorAll('article,aside,nav')].every(e=>e.scrollWidth<=e.clientWidth+1)));
   }
   await click('명암');
   await click('다음');await click('이전');
   console.log('PASS',width);
 }
 await d.locator('article [aria-pressed]').nth(1).click();
 assert.match(await d.locator('aside small').first().textContent(),/:2$/);
 await click('기존 앱');
 assert.equal(await d.count(),0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
