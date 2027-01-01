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

  return {mapBuf, gbkBuf};
}

async function run() {
  const {mapBuf, gbkBuf} = await makeFixtures();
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
    await p.locator('#appBible nav [data-tab="vSet"]').click();

    // 1. Import synthetic .map.twm
    await p.locator('#mapFile').setInputFiles({name: 'sample.map.twm', mimeType: 'application/octet-stream', buffer: mapBuf});
    await p.waitForFunction(() => /지도를 넣었어요/.test(document.querySelector('#mapStat')?.textContent || ''));
    assert.match(await p.locator('#mapStat').textContent(), /그림 2장/);

    // Open map viewer -> Genesis book suggestion ('에덴동산') -> search ('출애굽') -> open image & zoom
    await p.locator('#mapCard [data-twmapopen]').first().click();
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

    // 2. Import synthetic .gbk.twm
    await p.locator('#gbkFile').setInputFiles({name: 'sample.gbk.twm', mimeType: 'application/octet-stream', buffer: gbkBuf});
    await p.waitForFunction(() => /도서를 넣었어요/.test(document.querySelector('#gbkStat')?.textContent || ''));
    assert.match(await p.locator('#gbkStat').textContent(), /2개 항목/);

    // Open book viewer -> open topic -> tap Scripture link -> #vrPop opens -> Escape closes #vrPop then #gbkView
    await p.locator('#gbkCard [data-twgbkopen]').first().click();
    await p.locator('#gbkView:not(.hidden)').waitFor();
    await p.locator('#gbkView [data-twgtid="2"]').click();
    await p.locator('#twGbkTxt .vref').first().waitFor();
    await p.locator('#twGbkTxt .vref').first().click();
    await p.locator('#vrPop:not(.hidden)').waitFor();
    assert.match(await p.locator('#vrTitle').textContent(), /요한복음 3:16/);
    await p.locator('#vrPop [data-vrx]').click();
    await p.locator('#vrPop.hidden').waitFor({state: 'attached'});
    await p.keyboard.press('Escape');
    await p.locator('#gbkView.hidden').waitFor({state: 'attached'});

    // 3. Verify backup export excludes twmap:* and twgbk:* keys
    const exp = await p.evaluate(() => HUB.bible.exportData());
    assert.ok(!exp.kv.some(([k]) => /^(twmap|twgbk):/.test(String(k))), 'Backup must exclude twmap/twgbk blobs');
    assert.ok(!('mv-maps' in exp.ls) && !('mv-books' in exp.ls), 'Backup ls must exclude mv-maps/mv-books');

    // 4. Verify Note Library sheet shows imported counts & delete cleans up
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
    console.log('PASS v2.3.260 theWord maps & books tests');
  } finally {
    await browser.close();
  }
}

run().catch(e => { console.error(e); process.exitCode = 1; });
