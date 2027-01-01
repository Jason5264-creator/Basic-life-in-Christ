// v2.3.260 theWord 지도(.map.twm) · 도서(.gbk.twm) 모듈 가져오기 · 뷰어 · 백업 제외 자동 검증
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const url = 'http://127.0.0.1:36988/Basic-life-in-Christ/';

// Minimal valid 1x1 JPEG wrapped in a synthetic theWord RVF payload
const MINI_JPEG = Buffer.from(
  'ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffc0000b080001000101011100ffc40014000100000000000000000000000000000009ffc40014100100000000000000000000000000000000ffda0008010100003f007f00ffd9',
  'hex'
);

async function makeFixtures() {
  const initSqlJs = require(path.join(root, 'lib', 'sql-wasm.js'));
  const SQL = await initSqlJs({locateFile: f => path.join(root, 'lib', f)});

  // 1) Synthetic .map.twm (2 folders + 2 JPEG maps, including an Exodus/Tabernacle map)
  const mdb = new SQL.Database();
  mdb.run('CREATE TABLE config (name TEXT, value TEXT)');
  mdb.run('CREATE TABLE topics (id INTEGER, pid INTEGER, subject TEXT, rel_order INTEGER)');
  mdb.run('CREATE TABLE content (topic_id INTEGER, data BLOB)');
  mdb.run("INSERT INTO config VALUES ('title','테스트 성경 지도')");
  mdb.run("INSERT INTO topics VALUES (1,0,'구약',1),(2,1,'출애굽 경로',1),(3,1,'에덴동산',2)");
  const rvfImg = Buffer.concat([Buffer.from('-8 1 3\r\nrvsDyna\r\nTJPEGImage\r\n'), MINI_JPEG]);
  mdb.run('INSERT INTO content VALUES (?,?)', [2, rvfImg]);
  mdb.run('INSERT INTO content VALUES (?,?)', [3, rvfImg]);
  const mapBuf = Buffer.from(mdb.export());
  mdb.close();

  // 2) Synthetic .gbk.twm (compressed RTF with tw://bible hyperlink)
  const gdb = new SQL.Database();
  gdb.run('CREATE TABLE config (name TEXT, value TEXT)');
  gdb.run('CREATE TABLE topics (id INTEGER, pid INTEGER, subject TEXT, rel_order INTEGER)');
  gdb.run('CREATE TABLE content (topic_id INTEGER, data BLOB)');
  gdb.run("INSERT INTO config VALUES ('title','테스트 묵상 문답')");
  gdb.run("INSERT INTO topics VALUES (1,0,'1부 성경 개관',1),(2,1,'하나님의 사랑이란?',1),(3,1,'기도의 원리',2)");
  const rtf1 = '{\\rtf1\\ansi{\\field{\\*\\fldinst HYPERLINK "tw://bible.*?id=43.3.16"}{\\fldrslt John 3:16}} speaks of God\'s love.\\par Second paragraph.}';
  const rtf2 = '{\\rtf1\\ansi Pray continually (1 Thess 5:17).}';
  gdb.run('INSERT INTO content VALUES (?,?)', [2, zlib.deflateSync(Buffer.from(rtf1))]);
  gdb.run('INSERT INTO content VALUES (?,?)', [3, zlib.deflateSync(Buffer.from(rtf2))]);
  const gbkBuf = Buffer.from(gdb.export());
  gdb.close();

  // 3) Synthetic English commentary .cmt.twm (Genesis 1:1)
  const cdb = new SQL.Database();
  cdb.run('CREATE TABLE config (name TEXT, value TEXT)');
  cdb.run('CREATE TABLE topics (id INTEGER, subject TEXT)');
  cdb.run('CREATE TABLE content (topic_id INTEGER, data TEXT)');
  cdb.run('CREATE TABLE bible_refs (topic_id INTEGER, bi INTEGER, ci INTEGER, fvi INTEGER, tvi INTEGER)');
  cdb.run("INSERT INTO config VALUES ('title','Test English Commentary')");
  cdb.run("INSERT INTO topics VALUES (1,'Gen 1:1')");
  cdb.run("INSERT INTO content VALUES (1,'In the beginning God created heaven and earth with sovereign grace and wisdom.')");
  cdb.run('INSERT INTO bible_refs VALUES (1,1,1,1,1)');
  const cmtBuf = Buffer.from(cdb.export());
  cdb.close();

  return {mapBuf, gbkBuf, cmtBuf};
}

async function clickWordIn(page, selector, word) {
  const pt = await page.evaluate(({sel, w}) => {
    const root = document.querySelector(sel);
    if (!root) return null;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = tw.nextNode())) {
      const idx = node.data.indexOf(w);
      if (idx >= 0) {
        const r = document.createRange();
        r.setStart(node, idx);
        r.setEnd(node, idx + w.length);
        const rc = r.getBoundingClientRect();
        return {x: rc.left + rc.width / 2, y: rc.top + rc.height / 2};
      }
    }
    return null;
  }, {sel: selector, w: word});
  assert.ok(pt, `Word "${word}" found in ${selector}`);
  await page.mouse.click(pt.x, pt.y);
}

async function run() {
  const {mapBuf, gbkBuf, cmtBuf} = await makeFixtures();
  const browser = await chromium.launch({channel: process.env.BL_CHANNEL || 'chrome'});
  const errors = [];
  try {
    const ctx = await browser.newContext({locale: 'ko-KR', serviceWorkers: 'block', viewport: {width: 390, height: 844}});
    const p = await ctx.newPage();
    p.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
    p.on('dialog', d => d.accept());
    await p.addInitScript(() => localStorage.setItem('hub-splash', '0'));
    await p.route('**/*', r => {
      const u = r.request().url();
      if (u === url) return r.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
      if (u.startsWith(url)) {
        const rel = new URL(u).pathname.replace(/^\/Basic-life-in-Christ\//, '');
        const fp = path.join(root, rel);
        if (fs.existsSync(fp)) return r.fulfill({path: fp});
      }
      return r.abort();
    });

    await p.goto(url);
    await p.waitForFunction(() => window.HUB?.bible?.ready() && window.HUB?.note);
    await p.evaluate(() => HUB.showApp('bible'));

    // 0. Verify Bible bottom nav has grouped wheel button (6 tabs total, no separate vPlan/vHym)
    assert.equal(await p.locator('#appBible nav.tabs button').count(), 6, 'Bible bottom nav has 6 buttons');
    assert.equal(await p.locator('#appBible nav.tabs [data-tab="vPlan"]').count(), 0, 'No separate vPlan nav button');
    assert.equal(await p.locator('#appBible nav.tabs [data-tab="vHym"]').count(), 0, 'No separate vHym nav button');
    assert.equal(await p.locator('#appBible nav.tabs [data-tab="bwheel"]').count(), 1, 'Grouped bwheel button exists');

    // Open #bWheelPop -> check 4 focusable sectors -> ESC closes
    await p.locator('#appBible nav.tabs [data-tab="bwheel"]').click();
    await p.locator('#bWheelPop.on').waitFor();
    assert.equal(await p.locator('#bWheelPop .wps[tabindex="0"]').count(), 4, 'All 4 Bible wheel sectors focusable');
    await p.keyboard.press('Escape');
    await p.locator('#bWheelPop').waitFor({state: 'detached'});

    // Switch to vPlan & vHym via #bWheelPop and verify active highlight + badge
    await p.locator('#appBible nav.tabs [data-tab="bwheel"]').click();
    await p.locator('#bWheelPop [data-bw="vPlan"]').click();
    await p.locator('#vPlan:not(.hidden)').waitFor();
    assert.ok(await p.locator('#appBible nav.tabs [data-tab="bwheel"]').evaluate(b => b.classList.contains('on') && b.querySelector('.wcur')?.textContent === '📅'));

    await p.locator('#appBible nav.tabs [data-tab="bwheel"]').click();
    await p.locator('#bWheelPop [data-bw="vHym"]').click();
    await p.locator('#vHym:not(.hidden)').waitFor();
    assert.ok(await p.locator('#appBible nav.tabs [data-tab="bwheel"]').evaluate(b => b.classList.contains('on') && b.querySelector('.wcur')?.textContent === '🎵'));

    // Back to vSet for imports
    await p.locator('#appBible nav [data-tab="vSet"]').click();

    // 1. Import synthetic .map.twm
    await p.locator('#mapFile').setInputFiles({name: 'sample.map.twm', mimeType: 'application/octet-stream', buffer: mapBuf});
    await p.waitForFunction(() => /지도를 넣었어요/.test(document.querySelector('#mapStat')?.textContent || ''));
    assert.match(await p.locator('#mapStat').textContent(), /그림 2장/);

    // 2. Import synthetic .gbk.twm
    await p.locator('#gbkFile').setInputFiles({name: 'sample.gbk.twm', mimeType: 'application/octet-stream', buffer: gbkBuf});
    await p.waitForFunction(() => /도서를 넣었어요/.test(document.querySelector('#gbkStat')?.textContent || ''));
    assert.match(await p.locator('#gbkStat').textContent(), /2개 항목/);

    // 3. Import synthetic English commentary (.cmt.twm)
    await p.locator('#cmtFile').setInputFiles({name: 'sample-en.cmt.twm', mimeType: 'application/octet-stream', buffer: cmtBuf});
    await p.waitForFunction(() => /Test English Commentary/.test(document.querySelector('#cmtCard')?.textContent || ''));

    // 4. Open Maps directly from #bWheelPop -> verify Genesis suggestion, search, image & zoom
    await p.locator('#appBible nav.tabs [data-tab="bwheel"]').click();
    await p.locator('#bWheelPop.on').waitFor();
    assert.match(await p.locator('#bWheelPop [data-bw="maps"]').textContent(), /1권/);
    await p.locator('#bWheelPop [data-bw="maps"]').click();
    await p.locator('#mapView:not(.hidden)').waitFor();
    assert.match(await p.locator('#mapView .twsug').innerText(), /에덴동산/, 'Current book (Genesis) suggests Eden map');
    await p.locator('#twMapQ').fill('출애굽');
    await p.locator('#twMapList [data-twmtid]').first().click();
    await p.locator('#twMapImg').waitFor();
    assert.ok(await p.locator('#twMapImg').evaluate(im => im.complete && im.naturalWidth === 1), 'Map JPEG rendered cleanly');
    await p.locator('#mapView [data-twmz="0.4"]').click();
    assert.equal(await p.locator('#twZoomVal').textContent(), '140%', 'Zoom button increases map scale');
    await p.keyboard.press('Escape');
    await p.locator('#mapView.hidden').waitFor({state: 'attached'});

    // 5. Open Books directly from #bWheelPop -> verify Scripture link AND English dictionary popup (even with reader DIC.on=false!)
    assert.equal(await p.evaluate(() => localStorage.getItem('mv-dic')), null, 'Reader DIC.on is off by default');
    await p.locator('#appBible nav.tabs [data-tab="bwheel"]').click();
    await p.locator('#bWheelPop [data-bw="books"]').click();
    await p.locator('#gbkView:not(.hidden)').waitFor();
    await p.locator('#gbkView [data-twgtid="2"]').click();
    await p.locator('#twGbkTxt .vref').first().waitFor();

    // Tap Scripture link -> opens #vrPop (not #ekPop)
    await p.locator('#twGbkTxt .vref').first().click();
    await p.locator('#vrPop:not(.hidden)').waitFor();
    assert.match(await p.locator('#vrTitle').textContent(), /요한복음 3:16/);
    assert.ok(await p.locator('#ekPop').evaluate(el => el.classList.contains('hidden')), '#ekPop stays hidden when tapping verse link');
    await p.locator('#vrPop [data-vrx]').click();
    await p.locator('#vrPop.hidden').waitFor({state: 'attached'});

    // Tap English word "speaks" in #twGbkTxt -> #ekPop opens with Korean definition!
    await clickWordIn(p, '#twGbkTxt', 'speaks');
    await p.locator('#ekPop:not(.hidden)').waitFor();
    await p.waitForFunction(() => !/찾는 중|받는 중/.test(document.querySelector('#ekPop .ekb')?.textContent || ''));
    assert.match(await p.locator('#ekPop .ekh b').textContent(), /speaks/i);
    assert.match(await p.locator('#ekPop .ekb').textContent(), /[가-힣]/, 'Korean definition loaded in #ekPop');

    // Close #ekPop via Escape (leaves #gbkView open!) -> then toggle 📖 사전 off
    await p.keyboard.press('Escape');
    await p.locator('#ekPop.hidden').waitFor({state: 'attached'});
    assert.ok(await p.locator('#gbkView').evaluate(el => !el.classList.contains('hidden')), 'Escape closes #ekPop without closing #gbkView');

    await p.locator('#gbkView [data-moddic]').click();
    assert.equal(await p.locator('#gbkView [data-moddic]').getAttribute('aria-pressed'), 'false');
    await clickWordIn(p, '#twGbkTxt', 'paragraph');
    await p.waitForTimeout(150);
    assert.ok(await p.locator('#ekPop').evaluate(el => el.classList.contains('hidden')), 'Dictionary stays closed when modal toggle is off');

    // Toggle 📖 사전 back ON -> closes book cleanly
    await p.locator('#gbkView [data-moddic]').click();
    assert.equal(await p.locator('#gbkView [data-moddic]').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press('Escape');
    await p.locator('#gbkView.hidden').waitFor({state: 'attached'});

    // 6. Open Commentary (#mhPick) -> switch to Test English Commentary -> tap English word "sovereign" -> #ekPop opens!
    await p.locator('#appBible nav.tabs [data-tab="vReader"]').click();
    await p.locator('#appBible nav.tabs [data-tab="cmt"]').click();
    await p.locator('#mhPick:not(.hidden)').waitFor();
    await p.locator('#mhSrcBtn').click();
    await p.locator('#mhmList button', {hasText: 'Test English Commentary'}).click();
    await p.waitForFunction(() => /sovereign/.test(document.querySelector('#mhPickBody')?.textContent || ''));
    await clickWordIn(p, '#mhPickBody .ct', 'sovereign');
    await p.locator('#ekPop:not(.hidden)').waitFor();
    await p.waitForFunction(() => !/찾는 중|받는 중/.test(document.querySelector('#ekPop .ekb')?.textContent || ''));
    assert.match(await p.locator('#ekPop .ekh b').textContent(), /sovereign/i);
    assert.match(await p.locator('#ekPop .ekb').textContent(), /[가-힣]/, 'Commentary English lookup shows Korean meaning');
    await p.locator('#ekPop [data-ekx]').click();
    await p.locator('#ekPop.hidden').waitFor({state: 'attached'});
    await p.locator('#mhPick [data-mhx]').click();
    await p.locator('#mhPick.hidden').waitFor({state: 'attached'});

    // 7. Verify backup export excludes twmap:* and twgbk:* keys
    const exp = await p.evaluate(() => HUB.bible.exportData());
    assert.ok(!exp.kv.some(([k]) => /^(twmap|twgbk):/.test(String(k))), 'Backup must exclude twmap/twgbk blobs');
    assert.ok(!('mv-maps' in exp.ls) && !('mv-books' in exp.ls), 'Backup ls must exclude mv-maps/mv-books');

    // 8. Verify Note Library sheet shows imported counts & delete cleans up
    await p.evaluate(() => HUB.showApp('note'));
    await p.locator('.libbar').click();
    await p.locator('#sheet .lib').waitFor();
    assert.match(await p.locator('#sheet .lib').innerText(), /지도 1개 · 도서 1개/);
    await p.locator('#sheet [data-a="close"]').first().click();

    await p.evaluate(() => HUB.showApp('bible'));
    await p.locator('#appBible nav [data-tab="vSet"]').click();
    await p.locator('#mapCard [data-twmapdel]').click();
    await p.locator('#mapCard [data-twmapdel]').waitFor({state: 'detached'});
    await p.locator('#gbkCard [data-twgbkdel]').click();
    await p.locator('#gbkCard [data-twgbkdel]').waitFor({state: 'detached'});
    const afterStats = await p.evaluate(() => HUB.bible.twStats());
    assert.equal(afterStats.maps.length, 0);
    assert.equal(afterStats.books.length, 0);

    assert.deepEqual(errors, []);
    console.log('PASS v2.3.260~261 theWord maps/books, Bible wheel menu & English dictionary tests');
  } finally {
    await browser.close();
  }
}

run().catch(e => { console.error(e); process.exitCode = 1; });
