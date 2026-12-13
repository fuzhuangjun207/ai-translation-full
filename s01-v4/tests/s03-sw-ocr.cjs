/* S03 第三轮 bug1+bug3 专项 (Playwright/Chromium, 本地静态服务)
 * bug1: 首页/刷新不预加载 Tesseract(0 个 CDN 请求);用户触发 OCR 且多源失败时
 *       给出逐源原因+重试/备用提示、无 SyntaxError、失败不缓存可重试;
 *       CDN 返回 HTML 时被 MIME 校验拦截换源,不当 JS 执行。
 * bug3: SW 只拦截同源;同源 script 被 SPA 回退成 HTML 时不执行/不缓存毒化;
 *       离线壳预缓存,断网刷新仍可打开;未知路径 navigate 回退壳。
 * 运行: PLAYWRIGHT_PATH=<playwright> node tests/s03-sw-ocr.cjs
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { loadPlaywright } = require('./playwright-loader.cjs');
const ROOT = process.env.ROOT || path.join(__dirname, '..', 'source');
const OUT = process.env.S03_OUT || path.join(__dirname, '..');
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg' };
let pass = 0, fail = 0; const results = [];
function ok(cond, name, detail) {
  if (cond) { pass++; console.log('PASS', name, detail ? ':: ' + detail : ''); }
  else { fail++; console.log('FAIL', name, detail ? ':: ' + detail : ''); }
  results.push({ name, status: cond ? 'PASS' : 'FAIL', detail: detail || '' });
}
(async () => {
  // 静态断言:预加载已去掉
  const batch4 = fs.readFileSync(path.join(ROOT, 'batch4.js'), 'utf8');
  ok(!/requestIdleCallback\(function\(\)\{worker\(\)/.test(batch4), 'static: batch4 首页无 idle 预加载 OCR');
  ok(/workerP=null;throw e/.test(batch4), 'static: batch4 worker 失败不缓存(可重试)');
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  ok(/url\.origin!==self\.location\.origin/.test(swSrc), 'static: SW 跨域放行不拦截');

  const srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/spa-missing.js') { // 模拟 SPA/错误页把 HTML 当脚本返回
      r.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      return r.end('<!doctype html><html><body>fallback</body></html>');
    }
    let f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(path.resolve(ROOT))) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404, { 'Content-Type': 'text/html' }); r.end('<!doctype html>not found'); }
      else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d); }
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + srv.address().port + '/';
  console.log('serving', ROOT, 'at', origin);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const pageErrs = [], tessReqs = [], extFail = [];
  pg.on('pageerror', e => pageErrs.push(String(e)));
  pg.on('request', r => { if (/tesseract|npmmirror|staticfile|bootcdn|jsdelivr/.test(r.url())) tessReqs.push(r.url()); });
  pg.on('requestfailed', r => { if (!r.url().startsWith(origin)) extFail.push(r.url()); });

  await pg.goto(origin, { waitUntil: 'load', timeout: 30000 });
  await pg.waitForTimeout(4000); // 给足旧版 idle 预加载触发的时间
  ok((await pg.title()).includes('智能翻译'), 'home: title', await pg.title());
  ok(tessReqs.length === 0, 'bug1: 首页不请求 Tesseract CDN', tessReqs.join(' | '));
  ok(pageErrs.length === 0, 'home: 无 pageerror', pageErrs.join(' | '));
  const badge = await pg.evaluate(() => document.body.innerText.match(/v\d+ · \S+/)?.[0] || '');
  ok(/^v83 /.test(badge), 'home: 版本 v83', badge);
  const swState = await pg.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const ks = await caches.keys();
    let urls = [];
    for (const k of ks) { const c = await caches.open(k); urls = urls.concat((await c.keys()).map(r => r.url)); }
    return { controller: !!navigator.serviceWorker.controller, ks, n: urls.length,
      hasShell: urls.some(u => /index\.html/.test(u)), hasMain: urls.some(u => /index-ByxmakCm\.js/.test(u)),
      hasOcr: urls.some(u => /ocr-cdn\.js/.test(u)) };
  });
  console.log('INFO swState', JSON.stringify(swState));
  ok(swState.controller, 'bug3: SW 已接管');
  ok(swState.ks.length === 1 && /v83/.test(swState.ks[0]), 'bug3: 仅 v83 缓存(旧版已清)', swState.ks.join(','));
  ok(swState.hasShell && swState.hasMain && swState.hasOcr, 'bug3: 离线壳预缓存(index+主包+ocr-cdn)', 'entries=' + swState.n);

  // SW 接管后刷新:旧版在此出现 7 个 SyntaxError
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(4000);
  ok(pageErrs.length === 0, 'bug3: SW 接管后刷新无 pageerror(无 Unexpected token)', pageErrs.join(' | '));
  ok(tessReqs.length === 0, 'bug1: 刷新后仍不请求 Tesseract CDN', tessReqs.join(' | '));
  ok(await pg.locator('textarea').first().isVisible(), 'reload: 输入框可见');

  // 同源 script 被回退成 HTML:SW 必须拦截,不执行不缓存
  const spa = await pg.evaluate(async () => {
    const r = await fetch('./spa-missing.js');
    const body = await r.text();
    const ks = await caches.keys(); let cached = false;
    for (const k of ks) { const c = await caches.open(k); if (await c.match('./spa-missing.js')) cached = true; }
    const scriptErr = await new Promise(res => {
      const s = document.createElement('script'); s.src = './spa-missing.js';
      s.onload = () => res('onload'); s.onerror = () => res('onerror'); document.head.appendChild(s);
    });
    return { status: r.status, ct: r.headers.get('content-type'), bodyHead: body.slice(0, 20), cached, scriptErr };
  });
  console.log('INFO spa', JSON.stringify(spa));
  ok(spa.status === 502 && !/text\/html/.test(spa.ct || '') && !spa.bodyHead.startsWith('<'), 'bug3: 同源 script 的 HTML 回退被 SW 拦为 502 纯文本', JSON.stringify(spa));
  ok(spa.cached === false, 'bug3: HTML 未毒化脚本 URL 缓存');
  ok(spa.scriptErr === 'onerror', 'bug3: script 加载走 onerror(可换源),非 SyntaxError');
  await pg.waitForTimeout(500);
  ok(pageErrs.length === 0, 'bug3: HTML 脚本场景无 pageerror', pageErrs.join(' | '));

  // 用户触发 OCR 且多源失败:首源返回 HTML,其余断网 -> 逐源原因+重试/备用,无 SyntaxError,可重试
  let cdnHits = 0;
  await pg.route(/npmmirror|staticfile|bootcdn|jsdelivr/, async route => {
    cdnHits++;
    if (/npmmirror/.test(route.request().url()))
      await route.fulfill({ status: 200, contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' }, body: '<!doctype html><html>login</html>' });
    else await route.abort('failed');
  });
  const ocr1 = await pg.evaluate(async () => {
    try { await window.__ocrCdn.load(); return { ok: true }; }
    catch (e) { return { ok: false, code: e.code, msg: e.message, attempts: e.attempts }; }
  });
  console.log('INFO ocr1', JSON.stringify(ocr1));
  ok(!ocr1.ok && ocr1.code === 'OCR_CDN_ALL_FAILED', 'bug1: 多源全失败如实报错(不假装成功)');
  ok(ocr1.attempts && ocr1.attempts.length === 6, 'bug1: 尝试 6 个唯一脚本来源(ghproxy 与 fastly 同 URL 去重)', JSON.stringify(ocr1.attempts));
  ok(ocr1.attempts && /HTML/.test(ocr1.attempts[0].error), 'bug1: 首源 HTML 被 MIME 校验拦截并记因', ocr1.attempts && ocr1.attempts[0].error);
  ok(/重试/.test(ocr1.msg) && /备用/.test(ocr1.msg) && /视觉 OCR|拍照识物/.test(ocr1.msg), 'bug1: 提示含重试+备用路径', ocr1.msg);
  const hits1 = cdnHits;
  const ocr2 = await pg.evaluate(async () => {
    try { await window.__ocrCdn.load(); return { ok: true }; } catch (e) { return { ok: false, msg: e.message }; }
  });
  ok(!ocr2.ok && cdnHits > hits1, 'bug1: 失败不缓存,再次调用真的重试', 'hits ' + hits1 + '->' + cdnHits);
  await pg.unroute(/npmmirror|staticfile|bootcdn|jsdelivr/);
  await pg.waitForTimeout(500);
  ok(pageErrs.length === 0, 'bug1: OCR 多源失败无 SyntaxError/pageerror', pageErrs.join(' | '));

  // 未知路径 navigate 回退离线壳
  await pg.goto(origin + 'some/unknown/route', { waitUntil: 'load' }).catch(() => {});
  await pg.waitForTimeout(1500);
  ok((await pg.title()).includes('智能翻译'), 'bug3: 未知路径 navigate 回退离线壳', await pg.title());

  // 离线壳:断网刷新仍可打开
  await pg.goto(origin, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
  await ctx.setOffline(true);
  await pg.reload({ waitUntil: 'load', timeout: 30000 }).catch(e => console.log('INFO offline reload err', String(e).slice(0, 120)));
  await pg.waitForTimeout(2500);
  ok((await pg.title()).includes('智能翻译'), 'bug3: 离线刷新标题正常', await pg.title());
  ok(await pg.locator('textarea').first().isVisible().catch(() => false), 'bug3: 离线刷新输入框可见(离线壳可用)');
  ok(pageErrs.length === 0, 'bug3: 离线刷新无 pageerror', pageErrs.join(' | '));
  await ctx.setOffline(false);

  // OCR 成功路径:首源返回合法 JS(fetch 校验后 blob 注入),应 resolve 且选源正确
  {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pg2 = await ctx2.newPage(); const pe2 = [];
    pg2.on('pageerror', e => pe2.push(String(e)));
    await pg2.route(/npmmirror/, route => route.fulfill({ status: 200, contentType: 'application/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' }, body: 'window.Tesseract={createWorker:function(){},recognize:function(){}};' }));
    await pg2.goto(origin, { waitUntil: 'load' }); await pg2.waitForTimeout(1000);
    const okLoad = await pg2.evaluate(async () => {
      const T = await window.__ocrCdn.load();
      return { has: !!T && typeof T.createWorker === 'function', chosen: window.__ocrCdn.chosenName() };
    });
    ok(okLoad.has && okLoad.chosen === 'npmmirror', 'bug1: 合法 JS 源 fetch 校验+blob 注入成功', JSON.stringify(okLoad));
    ok(pe2.length === 0, 'bug1: OCR 成功路径无 pageerror', pe2.join(' | '));
    await ctx2.close();
  }

  await ctx.close(); await browser.close(); srv.close();
  const out = { pass, fail, results, origin, root: ROOT, at: new Date().toISOString() };
  fs.writeFileSync(path.join(OUT, 's03-sw-ocr-result.json'), JSON.stringify(out, null, 2));
  console.log(`\nS03 SW/OCR ${pass}/${pass + fail} PASS`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('S03 SW/OCR ERROR', e && e.stack || e); process.exit(1); });
