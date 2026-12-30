const {chromium}=require('playwright'),assert=require('node:assert/strict'),build=require('../scripts/preview.cjs');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BL_CHANNEL||'chrome'});
 try{
 const p=await browser.newPage({serviceWorkers:'block',locale:'ko-KR'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const url='http://127.0.0.1:36481/';
 await p.route('**/*',route=>route.request().url()===url?route.fulfill({contentType:'text/html; charset=utf-8',body:build().replace('HUB.previewNotes=()=>RECS.filter',`HUB.previewNotes=()=>[{cat:'prayer',date:'2026-12-30',f:{text:'모의기록 <img>'}}].filter`)}):route.abort());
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
 const area=d.locator('aside'),article=d.locator('article');
 await click('번역본 비교');
 await area.locator('p').filter({hasText:/[a-z]{3}/i}).first().waitFor({timeout:5000});
 await area.locator('summary').click();
 assert.match(await area.locator('pre').textContent(),/음역/);
 await click('훈련');await click('첫 글자 힌트');await click('정답 보기');
 assert.equal(await area.locator('div').count(),7);
 await click('나의 공간');
 await area.locator('select').first().selectOption('24px');
 await click('말씀');
 assert.equal(await article.locator('[aria-pressed]').first().evaluate(el=>getComputedStyle(el).fontSize),'24px');
 const query=async(el,text)=>{
   await el.locator('input').fill(text);
   await el.locator('input').press('Enter');
 };
 await query(article,'사랑');
 assert(await article.locator('section button').count()>10);
 await query(article,'요 3:16');
 await article.locator('section button').first().click({timeout:3000});
 assert.match(await area.locator('small').first().textContent(),/3:16/);
 await click('묵상');
 await query(area,'모의기록');
 await area.getByText('1건',{exact:true}).waitFor({timeout:4000});
 assert.equal(await area.locator('img').count(),0);
 console.log('PASS Phase 4');
 await click('기존 앱');
 assert.equal(await d.count(),0);
 await p.getByRole('button',{name:'새 화면',exact:true}).click({timeout:4000});
 await click('연구');
 await click('말씀 카드');
 await p.locator('#cardView').waitFor({timeout:4000});
 await p.reload();
 await d.waitFor({timeout:15000});
 await click('묵상');
 await click('구절 메모와 녹음');
 await p.locator('.memo[data-mk] textarea').first().waitFor({timeout:4000});
 console.log('PASS card and memo');
 assert.deepEqual(errors,[]);
 if(process.env.BL_FILE){
   const file=await browser.newPage();
   await file.route(/^https?:/,route=>route.abort());
   await file.goto(require('url').pathToFileURL(process.env.BL_FILE).href);
   const modal=file.locator('dialog[open]').last();
   await modal.waitFor({timeout:15000});
   await modal.locator('nav button').nth(2).click();
   await modal.getByText('번역본 비교',{exact:true}).click();
   await modal.locator('aside p').filter({hasText:/[a-z]{3}/i}).first().waitFor({timeout:5000});
   console.log('PASS offline file');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
