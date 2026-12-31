// v2.3.256 개선 항목(다크모드 · 홈 맞춤 · 나눔 공유 · 용량 최적화 · UX/i18n/접근성 수정) 자동 검증
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const url = 'http://127.0.0.1:36988/Basic-life-in-Christ/';

async function run() {
  const browser = await chromium.launch({channel: process.env.BL_CHANNEL || 'chrome'});
  const errors = [];
  try {
    // 1. Korean mode + Splash click-through + Home customization + Dark mode + Sharing + Storage + Bible UX
    const ctx = await browser.newContext({locale: 'ko-KR', serviceWorkers: 'block', viewport: {width: 390, height: 844}});
    const p = await ctx.newPage();
    p.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
    await p.addInitScript(() => {
      window.__micStarted = 0;
      window.__copied = '';
      window.SpeechRecognition = class {
        start() { window.__micStarted++; }
        abort() {}
      };
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {getUserMedia: async () => ({getTracks: () => []})}
      });
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async t => { window.__copied = String(t); }}
      });
    });
    await p.route('**/*', r => {
      const u = r.request().url();
      if (u === url) return r.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
      if (u.startsWith(url + 'bible/')) {
        const rel = new URL(u).pathname.replace(/^\/Basic-life-in-Christ\//, '');
        const fp = path.join(root, rel);
        if (fs.existsSync(fp)) return r.fulfill({path: fp});
      }
      if (u.includes('daily-bible-plan.json')) {
        return r.fulfill({json: {days: {'2026-12-31': {book: '이사야', range: '66:1 - 66:24'}}}});
      }
      return r.abort();
    });

    await p.goto(url);
    // Tap splash immediately — must NOT click through to Spurgeon library
    const sp = p.locator('#splash');
    if (await sp.isVisible()) {
      await sp.click({position: {x: 195, y: 350}});
      await p.waitForTimeout(200);
      assert.equal(await p.locator('#sheet .lib').count(), 0, 'Splash click leaked into Devotional library');
    }
    await p.waitForFunction(() => window.HUB?.bible?.ready() && window.HUB?.note && !document.body.inert);

    // Beginner onboarding banner appears on empty records -> pick Simple preset
    assert.equal(await p.locator('.homeob').count(), 1, 'Beginner onboarding card should appear');
    await p.locator('.homeob [data-a="hmpreset"][data-v="simple"]').click();
    assert.equal(await p.locator('.homeob').count(), 0, 'Onboarding dismissed after choosing preset');
    assert.equal(await p.locator('.libbar').count(), 0, 'Simple preset hides Spurgeon bar');
    assert.equal(await p.locator('.qtbar').count(), 1, 'Simple preset keeps QT bar');
    assert.equal(await p.locator('.weekcard').count(), 1, 'Simple preset keeps 7-day card');

    // Today screen has no extra quick bar, and header is left-aligned with dark mode icon next to calendar
    assert.equal(await p.locator('#appNote .hmtop, #appNote .hmfoot').count(), 0, 'Today screen should not render extra quick bar');
    const hdrGeo = await p.evaluate(() => {
      const hdr = document.querySelector('#appNote header').getBoundingClientRect();
      const lg = document.querySelector('#hlogo').getBoundingClientRect();
      const dk = document.querySelector('#hDark').getBoundingClientRect();
      const cal = document.querySelector('#appNote header .hcal').getBoundingClientRect();
      return {hdrLeft: hdr.left, lgLeft: lg.left, dkRight: dk.right, calLeft: cal.left, hdrRight: hdr.right, calRight: cal.right};
    });
    assert.ok(hdrGeo.lgLeft - hdrGeo.hdrLeft <= 20, 'Logo must be left-aligned: ' + JSON.stringify(hdrGeo));
    assert.ok(hdrGeo.dkRight <= hdrGeo.calLeft + 2, 'Dark mode icon must sit beside calendar icon: ' + JSON.stringify(hdrGeo));
    assert.equal(await p.locator('#appNote header #hDark[data-a="darktog"]').count(), 1, 'Header must contain dark mode toggle button');

    // Open Home customization sheet via Settings, toggle card, move card, reload & verify persistence
    await p.locator('header [data-a="settings"]').click();
    await p.locator('#sheet [data-a="hmcfg"]').click();
    await p.locator('#sheet .hmcfg').waitFor();
    await p.locator('#sheet [data-a="hmtog"][data-v="memo"]').click();
    await p.locator('#sheet [data-a="hmmv"][data-v="prayer|-1"]').click();
    await p.locator('#sheet [data-a="close"]').first().click();
    await p.reload();
    await p.waitForFunction(() => window.HUB?.bible?.ready() && window.HUB?.note);
    const savedHome = await p.evaluate(() => JSON.parse(localStorage.getItem('bn-home')));
    assert.ok(!savedHome.hide.includes('memo'), 'Toggled memo card persisted');
    assert.ok(savedHome.hide.includes('lib'), 'Hidden lib card persisted');

    // Header Dark mode toggle & persistence across all 3 sub-apps
    await p.locator('#appNote header #hDark').click();
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true, 'Dark mode enabled');
    assert.equal(await p.locator('#hDark').getAttribute('aria-pressed'), 'true', 'Header dark button reflects pressed state');
    await p.evaluate(() => HUB.showApp('bible'));
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true, 'Dark mode active in Bible');
    await p.evaluate(() => HUB.showApp('memo'));
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), true, 'Dark mode active in Memo');
    await p.evaluate(() => HUB.showApp('note'));

    // New record editor: NO delete trash button, YES share button
    await p.locator('[data-a="new"][data-v="prayer|"]').click();
    await p.locator('#sheet .ehead').waitFor();
    assert.equal(await p.locator('#sheet [data-a="delrec"]').count(), 0, 'New unsaved editor must hide delete button');
    assert.equal(await p.locator('#sheet [data-a="edshare"]').count(), 1, 'Editor must show 1-tap share button');
    await p.locator('#sheet textarea[data-k="text"]').fill('감사 기도 테스트');
    await p.locator('#sheet [data-a="edshare"]').click();
    await p.locator('#recPop:not(.hidden)').waitFor();
    assert.match(await p.locator('#rpText').inputValue(), /감사 기도 테스트/);
    await p.keyboard.press('Escape');
    await p.locator('#sheet [data-a="close"]').first().click();

    // Word record editor: Meditation AI button right of 'Open in Bible', 5-part QT prompt, editable question persistence, draft include, Escape close
    await p.evaluate(() => HUB.note.newFrom({cat: 'word', sub: 'med', ref: '요한복음 3:16', verse: ''}));
    await p.locator('#sheet .brow [data-a="bmedai"]').waitFor();
    const browBtns = await p.locator('#sheet .brow button').evaluateAll(els => els.map(e => e.dataset.a));
    assert.equal(browBtns.indexOf('bmedai'), browBtns.indexOf('bopen') + 1, 'Meditation AI button must sit directly to the right of Open in Bible');
    await p.locator('#sheet textarea[data-k="text"]').fill('하나님의 사랑을 묵상합니다');
    await p.locator('#sheet .brow [data-a="bmedai"]').click();
    await p.locator('#medAiPop:not(.hidden)').waitFor();
    await p.locator('#medAiPop [data-a="medaigo"][data-v="copy"]').click();
    const qtPrompt = await p.evaluate(() => window.__copied);
    assert.match(qtPrompt, /요한복음 3:16/, 'Prompt includes Bible reference');
    assert.match(qtPrompt, /하나님이 세상을 이처럼 사랑하사/, 'Prompt auto-fills passage text even when verse field is empty');
    assert.match(qtPrompt, /역사적·문학적 배경/, 'Default QT prompt includes historical/literary background');
    assert.match(qtPrompt, /당시 청중/, 'Default QT prompt asks what God said to original audience');
    assert.match(qtPrompt, /오늘 이 말씀을 읽고 있는 독자인 우리/, 'Default QT prompt asks what God says to us today');
    assert.match(qtPrompt, /하나님은 누구시며, 나는 누구인가/, 'Default QT prompt asks who God is and who I am');
    assert.match(qtPrompt, /오늘 나의 시간과 자리에서 무슨 이야기/, 'Default QT prompt asks what story God wants to write through me today');
    assert.ok(!qtPrompt.includes('하나님의 사랑을 묵상합니다'), 'Draft notes excluded unless checked');

    // Include draft + customize question + verify persistence + reset
    await p.locator('#medAiInc').check();
    await p.locator('#medAiQ [data-a="medaiq"][data-v="toggle"]').click();
    await p.locator('#medAiQt').fill('내 맞춤 묵상 질문 테스트');
    assert.equal(await p.evaluate(() => localStorage.getItem('bn-med-aiq')), '내 맞춤 묵상 질문 테스트', 'Custom meditation question saved');
    assert.equal(await p.locator('#medAiQ .maiqst').textContent(), '내 질문 쓰는 중');
    await p.locator('#medAiPop [data-a="medaigo"][data-v="copy"]').click();
    const customPrompt = await p.evaluate(() => window.__copied);
    assert.match(customPrompt, /하나님의 사랑을 묵상합니다/, 'Checked draft notes included in prompt');
    assert.match(customPrompt, /내 맞춤 묵상 질문 테스트/, 'Custom question used in prompt');
    await p.locator('#medAiQ [data-a="medaiq"][data-v="reset"]').click();
    assert.equal(await p.evaluate(() => localStorage.getItem('bn-med-aiq')), null, 'Reset clears saved custom question');
    assert.equal(await p.locator('#medAiQ .maiqst').textContent(), 'QT 기본 질문');
    await p.keyboard.press('Escape');
    await p.locator('#medAiPop.hidden').waitFor({state: 'attached'});
    assert.equal(await p.locator('#sheet:not(.hidden)').count(), 1, 'Escape closes Meditation AI without closing editor');
    await p.locator('#sheet [data-a="close"]').first().click();

    // Wheel keyboard accessibility + OAT/TO share button
    await p.locator('#nav [data-a="tab"][data-v="wheel"]').click();
    await p.locator('#wheelPop').waitFor();
    assert.equal(await p.locator('#wheelPop .wps[tabindex="0"]').count(), 5, 'All 5 wheel sectors focusable');
    await p.locator('#wheelPop [data-wgp]').click();
    await p.locator('#sheet [data-a="gpshare"]').waitFor();
    await p.locator('#sheet [data-a="gpshare"]').click();
    await p.locator('#recPop:not(.hidden)').waitFor();
    assert.match(await p.locator('#rpText').inputValue(), /OAT · TO/);
    await p.keyboard.press('Escape');
    await p.locator('#sheet [data-a="close"]').first().click();

    // Calendar: daily share summary + handwriting color aria-labels + Escape close
    await p.locator('header [data-a="cal"]').click();
    await p.locator('#sheet [data-a="dayshare"]').click();
    await p.locator('#recPop:not(.hidden)').waitFor();
    assert.match(await p.locator('#rpText').inputValue(), /베이식 Life 나눔/);
    await p.keyboard.press('Escape');
    await p.locator('#recPop.hidden').waitFor({state: 'attached'});
    await p.locator('#sheet [data-a="caldraw"]').click();
    await p.locator('#calDraw').waitFor();
    const inkLabels = await p.locator('#calDraw .pc').evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
    assert.ok(inkLabels.every(Boolean) && inkLabels.length === 4, 'Handwriting ink buttons have aria-labels');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#calDraw').count(), 0, 'Escape closes handwriting dialog');
    await p.locator('#sheet [data-a="close"]').first().click();

    // Settings: Dark mode chips + Storage breakdown & optimize
    await p.locator('header [data-a="settings"]').click();
    await p.locator('#darkChips').waitFor();
    assert.equal(await p.locator('#sheet .stbox').count(), 1, 'Storage breakdown box rendered');
    await p.locator('#sheet [data-a="stopt"]').click();
    await p.waitForTimeout(250);
    await p.locator('#darkChips [data-v="light"]').click();
    assert.equal(await p.evaluate(() => document.documentElement.classList.contains('dark')), false, 'Light mode restored');
    await p.locator('#sheet [data-a="close"]').first().click();

    // Bible reader: openSearch must NOT auto-start mic, Escape closes trPick, AI modal has icons, Original cleans <obj.>
    await p.evaluate(() => HUB.showApp('bible'));
    await p.locator('#srchBtn').click();
    await p.locator('#picker:not(.hidden)').waitFor();
    await p.waitForTimeout(150);
    assert.equal(await p.evaluate(() => window.__micStarted), 0, 'openSearch must not auto-start mic');
    await p.keyboard.press('Escape');
    await p.locator('#picker.hidden').waitFor({state: 'attached'});

    await p.locator('#trBtn').click();
    await p.locator('#trPick:not(.hidden)').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('#trPick.hidden').waitFor({state: 'attached'});

    // Open Ask AI & Original on Gen 1:1 via verse long-selection
    await p.locator('#vReader .v[data-k="0.1.1"]').click({button: 'right'});
    await p.locator('#selbar:not(.hidden)').waitFor();
    await p.locator('#selbar [data-sel="ai"]').click();
    await p.locator('#aiPick:not(.hidden)').waitFor();
    const aiIcons = await p.locator('#aiPick .ck.aiic').evaluateAll(els => els.map(e => e.textContent.trim()));
    assert.ok(aiIcons.length >= 5 && aiIcons.every(x => x.length > 0), 'AI modal rows have icons: ' + JSON.stringify(aiIcons));
    await p.keyboard.press('Escape');
    await p.locator('#aiPick.hidden').waitFor({state: 'attached'});

    await p.locator('#selbar [data-sel="or"]').click();
    await p.locator('#orPick:not(.hidden)').waitFor();
    await p.locator('#orPick .orw').first().waitFor({timeout: 5000});
    const glossText = await p.locator('#orPickBody').innerText();
    assert.ok(!glossText.includes('<obj.>'), 'Original gloss must not show raw <obj.>');
    await p.keyboard.press('Escape');
    await p.locator('#orPick.hidden').waitFor({state: 'attached'});
    await ctx.close();

    // 2. English mode i18n verification (without touching memory verse card!)
    const enCtx = await browser.newContext({locale: 'en-US', serviceWorkers: 'block', viewport: {width: 390, height: 844}});
    const ep = await enCtx.newPage();
    ep.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
    await ep.addInitScript(() => {
      localStorage.setItem('hub-lang', 'en');
      localStorage.setItem('hub-splash', '0');
    });
    await ep.route('**/*', r => {
      const u = r.request().url();
      if (u === url) return r.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
      if (u.startsWith(url + 'bible/')) {
        const rel = new URL(u).pathname.replace(/^\/Basic-life-in-Christ\//, '');
        const fp = path.join(root, rel);
        if (fs.existsSync(fp)) return r.fulfill({path: fp});
      }
      return r.abort();
    });
    await ep.goto(url);
    await ep.waitForFunction(() => window.HUB?.bible?.ready() && window.HUB?.note);
    assert.equal(await ep.locator('.weekcard .wknav').first().getAttribute('aria-label'), 'Previous week');
    await ep.locator('.libbar').click();
    await ep.locator('#sheet .lib').waitFor();
    const libHead = await ep.locator('#sheet .lib details summary').first().innerText();
    assert.match(libHead, /Spurgeon · Morning and Evening/);
    await ep.locator('#sheet [data-a="close"]').first().click();

    await ep.locator('header [data-a="settings"]').click();
    await ep.locator('#nameIn').waitFor();
    assert.equal(await ep.locator('#nameIn').getAttribute('placeholder'), 'e.g. John');
    await ep.locator('#sheet [data-a="close"]').first().click();

    // Verify Bible header English aria-labels
    await ep.evaluate(() => HUB.showApp('bible'));
    assert.equal(await ep.locator('#navBack').getAttribute('aria-label'), 'Back to where you were');
    assert.equal(await ep.locator('#srchBtn').getAttribute('aria-label'), 'Find passage or verse');
    await enCtx.close();

    assert.deepEqual(errors, []);
    console.log('PASS all v2.3.256 improvements & regression checks');
  } finally {
    await browser.close();
  }
}

run().catch(e => { console.error(e); process.exitCode = 1; });
