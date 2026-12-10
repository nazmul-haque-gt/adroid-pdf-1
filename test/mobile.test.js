'use strict';
/* Browser test of the phone behaviour (needs playwright + a built www/vendor):  node test/mobile.test.js [port]
 * Serves ./www, opens it as a touch phone (portrait, then landscape) and checks: reading mode (tap / double-tap / scroll),
 * comment box does not take focus, free resize + full screen, Lock. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.join(__dirname, '..', 'www'), PDF = path.join(__dirname, 'alpha.pdf');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } });
});
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await new Promise((r) => srv.listen(+process.argv[2] || 0, r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const br = await chromium.launch();
  for (const land of [false, true]) {
    const d = devices['Pixel 7'];
    const vp = land ? { width: d.viewport.height, height: d.viewport.width } : d.viewport;
    const ctx = await br.newContext({ ...d, viewport: vp, screen: vp });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(url); await wait(500);
    await page.setInputFiles('#fileIn', PDF);
    await page.waitForSelector('#stage:not([hidden]) .page-wrap', { timeout: 20000 }); await wait(800);
    const tag = land ? '[landscape] ' : '[portrait] ';
    const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    ok(await vis('header.bar'), tag + 'toolbar visible at start');
    const barH = await page.evaluate(() => document.querySelector('header.bar').getBoundingClientRect().height);
    ok(barH < 70, tag + 'toolbar is one compact row (' + Math.round(barH) + 'px)');
    // single tap on the PDF hides
    const pt = { x: vp.width / 2, y: vp.height * 0.55 };
    await page.touchscreen.tap(pt.x, pt.y); await wait(600);
    ok(!(await vis('header.bar')) && !(await vis('#tabbar')), tag + 'single tap hides the bars');
    await page.touchscreen.tap(pt.x, pt.y); await wait(40); await page.touchscreen.tap(pt.x, pt.y); await wait(300);
    ok(await vis('header.bar'), tag + 'double tap shows the bars');
    // scroll hides
    await page.evaluate(async () => { const v = document.getElementById('viewer'); v.scrollTop = 0; });
    const cdp = await ctx.newCDPSession(page);
    const T = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: pt.x, y }] });
    await T('touchStart', pt.y); for (let y = pt.y; y >= pt.y - 200; y -= 20) { await T('touchMove', y); await wait(16); } await T('touchEnd'); await wait(500);
    ok(!(await vis('header.bar')), tag + 'scrolling hides the bars');
    await page.touchscreen.tap(pt.x, pt.y); await wait(40); await page.touchscreen.tap(pt.x, pt.y); await wait(300);
    ok(await vis('header.bar'), tag + 'bars back (double tap)');
    // new comment: no focus, no selection, no keyboard trigger
    await page.click('#cmtBtn'); await wait(100);
    await page.touchscreen.tap(pt.x, pt.y); await wait(700);
    ok(await vis('#cmtPanel'), tag + 'comment box opens');
    const foc = await page.evaluate(() => ({ ae: document.activeElement && (document.activeElement.id || document.activeElement.tagName), sel: String(window.getSelection()), editable: document.getElementById('cmtEditor').isContentEditable }));
    ok(foc.ae !== 'cmtEditor' && foc.sel === '', tag + 'comment does not take focus or select text (active=' + foc.ae + ')');
    ok(foc.editable, tag + 'comment is editable once you tap it');
    // free resize
    const grip = await page.evaluate(() => { const r = document.getElementById('cmtResize').getBoundingClientRect(); const w = document.getElementById('work').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: { l: w.left, t: w.top, r: w.right, b: w.bottom } }; });
    const size = () => page.evaluate((land) => { const r = document.getElementById('cmtPanel').getBoundingClientRect(); return land ? r.width : r.height; }, land);
    const s0 = await size();
    await page.mouse.move(grip.x, grip.y); await page.mouse.down();
    if (land) await page.mouse.move(grip.w.l + 60, grip.y, { steps: 6 }); else await page.mouse.move(grip.x, grip.w.t + 60, { steps: 6 });
    await page.mouse.up(); await wait(300);
    const sBig = await size();
    ok(sBig > s0 * 1.4, tag + 'comment box can be made much bigger (' + Math.round(s0) + ' -> ' + Math.round(sBig) + ')');
    const g2 = await page.evaluate(() => { const r = document.getElementById('cmtResize').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(g2.x, g2.y); await page.mouse.down();
    if (land) await page.mouse.move(vp.width - 120, g2.y, { steps: 6 }); else await page.mouse.move(g2.x, vp.height - 150, { steps: 6 });
    await page.mouse.up(); await wait(300);
    const sSmall = await size();
    ok(sSmall < sBig * 0.5 && sSmall >= 80, tag + 'and much smaller (' + Math.round(sSmall) + ')');
    await page.click('#cmtFullBtn'); await wait(300);
    const full = await page.evaluate(() => { const r = document.getElementById('cmtPanel').getBoundingClientRect(), w = document.getElementById('work').getBoundingClientRect(); return Math.abs(r.width - w.width) < 2 && Math.abs(r.height - w.height) < 2; });
    ok(full, tag + 'full-screen button fills the work area');
    ok(!(await vis('header.bar')), tag + 'top bar is gone in full screen');
    await page.click('#cmtFullBtn'); await wait(200);
    // reading mode inside the comment panel
    await page.touchscreen.tap(pt.x, 40); // tap on the PDF area (top) -> hide
    await wait(100);
    await page.evaluate(() => window.__setChromeHidden(true, true)); await wait(150);
    const hid = await page.evaluate(() => ['.cmt-head', '.cmt-toolbar', '#cmtSave', '#cmtCancel', '#cmtDelete'].map((s) => { const e = document.querySelector(s); return !e || e.getBoundingClientRect().height === 0; }));
    ok(hid.every(Boolean), tag + 'comment heading, formatting row, Save/Cancel/Delete hidden: ' + hid.join(','));
    ok(!(await page.evaluate(() => document.getElementById('cmtEditor').isContentEditable)), tag + 'comment is read-only while hidden (no keyboard)');
    const cr = await page.evaluate(() => { const r = document.getElementById('cmtEditor').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.touchscreen.tap(cr.x, cr.y); await wait(40); await page.touchscreen.tap(cr.x, cr.y); await wait(300);
    ok((await vis('.cmt-head')) && (await vis('header.bar')), tag + 'double tap on the comment shows heading + bars');
    ok(await page.evaluate(() => document.getElementById('cmtEditor').isContentEditable), tag + 'and makes it editable again');
    await page.evaluate(() => { document.getElementById('cmtCancel').click(); }); await wait(200);
    // lock
    await page.click('#lockBtn'); await wait(200);
    ok(await page.evaluate(() => document.body.classList.contains('is-locked') && document.getElementById('cmtBtn').disabled && document.getElementById('hlBtn').disabled), tag + 'Lock disables editing tools');
    await page.click('#lockBtn'); await wait(100);
    ok(errs.length === 0, tag + 'no page errors ' + errs.slice(0, 2).join(' | '));
    await page.screenshot({ path: path.join(__dirname, 'shot-' + (land ? 'landscape' : 'portrait') + '.png') });
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
