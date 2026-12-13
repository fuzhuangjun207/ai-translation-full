/* S03 浏览器端到端冒烟 (Playwright/Chromium, 本地静态服务)
 * 覆盖: 首页加载+console错误 / 输入翻译+空输入 / 语言切换 / 更多菜单 /
 *       主题切换 / 设置中心+AI智能中心面板 / 历史+收藏入口 / 拍照入口 /
 *       刷新持久 / 移动视口(390x844)。
 * S03 修复回归: bug4/5/6/7/9 已修, 改为硬断言(FAIL exit 1);
 * 第三轮 bug1(首页预加载 Tesseract)/bug3(SW 回退 HTML)已修, 同转硬断言
 * (专项见 s03-sw-ocr.cjs);bug2(__BUILD_SHA__占位)/8(body横向溢出)
 * 仍只记录不修, 进 BUG 列表不判失败(见 S03_FIX_REPORT.md)。
 * 翻译接口用 route mock(google/mymemory 返回"你好"), 不依赖外网;
 * 首页 console 阶段不 mock, 真实记录外网 CDN 失败。
 * 运行: PLAYWRIGHT_PATH=<playwright路径> node tests/s03-e2e.cjs
 *       或 cd tests && npm install && npx playwright install chromium 后 node s03-e2e.cjs
 * 环境: ROOT=<source目录> 默认 ../source; S03_OUT=<产物目录> 默认包根目录
 */
const http = require('http'), fs = require('fs'), path = require('path');

function loadPW() {
  const cands = [];
  if (process.env.PLAYWRIGHT_PATH) cands.push(process.env.PLAYWRIGHT_PATH);
  cands.push('playwright', '@playwright/test');
  for (const dir of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean))
    cands.push(path.join(dir, 'playwright'), path.join(dir, '@playwright/test'));
  for (const c of cands) {
    try { const m = require(c); if (m && m.chromium) { console.log('playwright resolved via: ' + c); return m; } }
    catch (e) { if (e.code !== 'MODULE_NOT_FOUND' && !/Cannot find module/.test(e.message)) throw e; }
  }
  console.error('ERROR: Playwright not found. cd tests && npm install && npx playwright install chromium, 或设 PLAYWRIGHT_PATH');
  process.exit(2);
}

const ROOT = process.env.ROOT || path.join(__dirname, '..', 'source');
const OUT = process.env.S03_OUT || path.join(__dirname, '..');
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

let pass = 0, fail = 0; const bugs = [], results = [];
function ok(cond, name, detail) {
  if (cond) { pass++; console.log('PASS', name, detail ? ':: ' + detail : ''); }
  else { fail++; console.log('FAIL', name, detail ? ':: ' + detail : ''); }
  results.push({ name, status: cond ? 'PASS' : 'FAIL', detail: detail || '' });
}
function bug(name, detail) { bugs.push({ name, detail }); console.log('BUG ', name, '::', detail); }

// 点击最小的、文本以 prefix 开头的可见按钮(页面有同名隐藏副本, 必须过滤可见)
async function clickBtn(pg, prefix) {
  return pg.evaluate((p) => {
    const c = [...document.querySelectorAll('button,a,[role=button]')]
      .filter(x => x.offsetParent && x.getBoundingClientRect().width > 0 && (x.innerText || '').trim().startsWith(p));
    c.sort((a, b) => a.innerText.length - b.innerText.length);
    if (!c[0]) return null;
    c[0].scrollIntoView({ block: 'center' }); c[0].click();
    return c[0].innerText.trim().slice(0, 60);
  }, prefix);
}
const bodyText = pg => pg.evaluate(() => document.body.innerText);
const hasText = async (pg, s) => (await bodyText(pg)).includes(s);
// 回到「我的」主页: 子页(设置/历史/收藏)点底部 tab 不重置, 须点顶部「我的」返回
async function goMineMain(pg) {
  await pg.getByLabel('我的', { exact: true }).click().catch(() => {}); await pg.waitForTimeout(700);
  if (await hasText(pg, '翻译历史')) return;
  await pg.evaluate(() => { const e = [...document.querySelectorAll('button')].filter(x => x.offsetParent && x.innerText.trim() === '我的').sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y)[0]; e && e.click(); });
  await pg.waitForTimeout(700);
}

(async () => {
  const srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    let f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(path.resolve(ROOT))) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404); r.end('not found'); }
      else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d); }
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + srv.address().port + '/';
  console.log('serving', ROOT, 'at', origin);
  const { chromium } = loadPW();
  const browser = await chromium.launch();

  // ---------- 阶段1: 首页加载 + console 错误(不 mock, 真实外网) ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pg = await ctx.newPage();
    const consoleErrs = [], pageErrs = [], localBad = [], extFail = [];
    pg.on('console', m => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    pg.on('pageerror', e => pageErrs.push(String(e)));
    pg.on('requestfailed', r => (r.url().startsWith(origin) ? localBad : extFail).push(r.url()));
    pg.on('response', r => { if (r.status() >= 400) (r.url().startsWith(origin) ? localBad : extFail).push('HTTP' + r.status() + ' ' + r.url()); });
    const resp = await pg.goto(origin, { waitUntil: 'load', timeout: 30000 });
    await pg.waitForTimeout(3000);
    ok(resp && resp.status() === 200, 'home: HTTP 200', resp && String(resp.status()));
    ok((await pg.title()).includes('智能翻译'), 'home: title', await pg.title());
    ok(await pg.locator('textarea').first().isVisible(), 'home: 输入框可见');
    for (const tab of ['翻译', '对话', '拍照', '我的'])
      ok(await pg.getByLabel(tab, { exact: true }).isVisible().catch(() => false), 'home: 底部 tab「' + tab + '」可见');
    ok(await pg.locator('#moreBtn').isVisible(), 'home: ☰更多按钮可见');
    ok(pageErrs.length === 0, 'home: 无 pageerror', pageErrs.join(' | '));
    ok(localBad.length === 0, 'home: 本地资源无 404/失败', localBad.join(' | '));
    console.log('INFO home console errors(' + consoleErrs.length + '):', JSON.stringify(consoleErrs.slice(0, 10)));
    console.log('INFO home external failures(' + extFail.length + '):', JSON.stringify(extFail.slice(0, 10)));
    ok(extFail.length === 0 && consoleErrs.length === 0, 'home: 无 console/外网请求错误(bug1 首页不预加载OCR)',
      consoleErrs.length + ' console error, ' + extFail.length + ' 外网失败; 例: ' + (extFail[0] || consoleErrs[0] || ''));
    const badge = await pg.evaluate(() => document.body.innerText.match(/v\d+ · \S+/)?.[0] || '');
    console.log('INFO build badge:', badge);
    if (/__BUILD_SHA__|__\w+__/.test(badge)) bug('构建徽标占位符未替换', badge);
    // SW 接管后刷新: bug3 已修,硬断言无 pageerror(SW 不再把 index.html 回退给 script)
    const swState = await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration().catch(() => null); return { controller: !!navigator.serviceWorker.controller, state: r && r.active && r.active.state }; }).catch(() => ({}));
    console.log('INFO serviceWorker:', JSON.stringify(swState));
    const peBefore = pageErrs.length;
    await pg.reload({ waitUntil: 'load' }).catch(() => {}); await pg.waitForTimeout(3000);
    const peReload = pageErrs.slice(peBefore);
    console.log('INFO reload pageerrors(' + peReload.length + '):', JSON.stringify(peReload.slice(0, 5)));
    ok(peReload.length === 0, 'home: SW接管后刷新无 pageerror(bug3)', peReload.join(' | '));
    await ctx.close();
  }

  // ---------- 阶段2: 功能冒烟(翻译接口 mock) ----------
  // serviceWorkers:'block' 必须: SW 的 fetch 绕过 Playwright route, mock 不生效(已实测)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  const pageErrs2 = [];
  pg.on('pageerror', e => pageErrs2.push(String(e)));
  pg.on('dialog', async d => { console.log('INFO dialog:', d.message()); await d.dismiss(); });
  let translateReqs = 0;
  await pg.route(/translate\.googleapis\.com/, r => { translateReqs++; r.fulfill({ contentType: 'application/json', body: JSON.stringify([[['你好', 'hello', null, null, 10]], null, 'en']) }); });
  await pg.route(/api\.mymemory\.translated\.net/, r => { translateReqs++; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ responseData: { translatedText: '你好' }, responseStatus: 200 }) }); });
  await pg.goto(origin, { waitUntil: 'load' });
  await pg.waitForTimeout(2500);
  const ta = pg.locator('textarea').first();

  // 空输入(初始)
  ok((await ta.inputValue()) === '', 'empty: 初始输入为空');
  ok(await hasText(pg, '0 字') && await hasText(pg, '译文会显示在这里'), 'empty: 0字+译文占位提示');
  const req0 = translateReqs; await pg.waitForTimeout(1500);
  ok(translateReqs === req0, 'empty: 空输入不发翻译请求', 'reqs=' + translateReqs);

  // 输入翻译
  await ta.fill('hello');
  await pg.waitForFunction(() => document.body.innerText.includes('你好'), null, { timeout: 10000 }).catch(() => {});
  ok(await hasText(pg, '你好'), 'translate: 输入 hello 译文显示「你好」(mock)');
  ok(translateReqs > req0, 'translate: 发出了翻译请求', 'reqs=' + translateReqs);
  ok(await hasText(pg, '5 字'), 'translate: 字数统计 5 字');
  const histSaved = await pg.waitForFunction(() => Object.entries(localStorage).some(([k, v]) => /history/.test(k) && String(v).includes('hello')), null, { timeout: 8000 }).then(() => true).catch(() => false);
  ok(histSaved, 'translate: 译文延迟落库到历史(localStorage)');

  // 纯空格 + 清空
  await ta.fill('   '); await pg.waitForTimeout(1500);
  const reqWs = translateReqs; await pg.waitForTimeout(1000);
  ok(translateReqs === reqWs, 'empty: 纯空格不持续发请求', 'reqs=' + translateReqs);
  // bug4 回归: 译文卡须回到占位且不含旧译文; 全页「你好」可能来自「最近使用」历史项, 不算残留
  const wsResult = await pg.evaluate(() => { const sec = document.querySelector('section[aria-label="译文"]'); return sec ? sec.innerText : ''; });
  ok(wsResult.includes('译文会显示在这里') && !wsResult.includes('你好'), 'empty: 纯空格后译文卡无旧译文残留(bug4)', wsResult.replace(/\s+/g, ' ').slice(0, 60));
  ok(await hasText(pg, '0 字'), 'empty: 纯空格字数计为 0 字(bug4)');
  await ta.fill(''); await pg.waitForTimeout(1200);
  ok(await hasText(pg, '0 字') && await hasText(pg, '译文会显示在这里'), 'empty: 清空后回到占位提示');
  const reqClr = translateReqs; await pg.waitForTimeout(1000);
  ok(translateReqs === reqClr, 'empty: 清空后无残留重试请求', 'reqs=' + translateReqs);

  // 语言切换
  const langBtns = () => pg.evaluate(() => [...document.querySelectorAll('button[aria-label="源语言"],button[aria-label="目标语言"]')].map(e => e.innerText.trim()));
  await pg.getByLabel('目标语言').click(); await pg.waitForTimeout(700);
  ok(await hasText(pg, '目标语言') && await hasText(pg, '英语'), 'lang: 目标语言选择器打开');
  ok(!!(await clickBtn(pg, '日语')), 'lang: 点选日语');
  await pg.waitForTimeout(700);
  let langs = await langBtns();
  ok(langs[1] && langs[1].includes('日语'), 'lang: 目标语言切为日语', langs.join(' -> '));
  await pg.getByLabel('交换语言').click(); await pg.waitForTimeout(700);
  const langsSwap = await langBtns();
  console.log('INFO swap:', langs.join('/'), '=>', langsSwap.join('/'));
  ok(langsSwap.join() !== langs.join() && langsSwap[0].includes('日语') && langsSwap[1].includes('中文'),
    'lang: 源=自动检测时交换生效(日语↔中文)(bug5)', langs.join('/') + ' => ' + langsSwap.join('/'));

  // 更多菜单
  await pg.click('#moreBtn'); await pg.waitForTimeout(700);
  const menuVis = () => pg.evaluate(() => { const m = document.getElementById('moreMenu'); return !!(m && m.offsetParent && getComputedStyle(m).display !== 'none'); });
  ok(await menuVis(), 'more: 更多菜单打开');
  for (const item of ['设置中心', 'AI智能中心', '拍照识物'])
    ok(await hasText(pg, item), 'more: 菜单含「' + item + '」');
  await pg.click('#moreBtn'); await pg.waitForTimeout(600);
  ok(!(await menuVis()), 'more: 再点☰菜单关闭');

  // 主题切换(我的→设置→外观主题) —— 须在打开设置中心之前测(见下方 BUG 复查)
  await pg.getByLabel('我的', { exact: true }).click(); await pg.waitForTimeout(800);
  console.log('INFO theme click:', await clickBtn(pg, '设置'));
  await pg.waitForFunction(() => document.body.innerText.includes('外观主题'), null, { timeout: 6000 }).catch(() => {});
  console.log('INFO themePicker:', JSON.stringify(await pg.evaluate(() => { const e = document.getElementById('themePicker'); return e ? { vis: !!e.offsetParent, rect: e.getBoundingClientRect().toJSON(), anc: (() => { let a = e, o = []; while (a && o.length < 5) { o.push(a.tagName + '#' + (a.id || '') + '.' + String(a.className).slice(0, 30)); a = a.parentElement; } return o; })() } : null; })));
  if (!(await hasText(pg, '外观主题'))) console.log('INFO theme page text head:', (await bodyText(pg)).slice(0, 600));
  ok(await hasText(pg, '外观主题'), 'theme: 设置页含外观主题');
  const themeBefore = await pg.evaluate(() => ({ a: document.documentElement.dataset.appearance, ls: localStorage.getItem('appearance-theme') }));
  ok(!!(await clickBtn(pg, '深空黑')), 'theme: 点选深空黑');
  await pg.waitForTimeout(700);
  const themeAfter = await pg.evaluate(() => ({ a: document.documentElement.dataset.appearance, mode: document.documentElement.dataset.themeMode, ls: localStorage.getItem('appearance-theme') }));
  console.log('INFO theme:', JSON.stringify(themeBefore), '=>', JSON.stringify(themeAfter));
  ok(themeAfter.a !== themeBefore.a && themeAfter.ls === themeAfter.a, 'theme: 主题已切换并写入 localStorage', themeAfter.a);
  ok(themeAfter.mode === 'dark', 'theme: 深空黑为 dark 模式', themeAfter.mode);

  // 设置中心面板
  await pg.click('#moreBtn'); await pg.waitForTimeout(600);
  ok(!!(await clickBtn(pg, '⚙️ 设置中心')), 'settings: 更多→设置中心可点');
  await pg.waitForTimeout(1000);
  ok(await hasText(pg, '设置中心') && await hasText(pg, '基础设置'), 'settings: 设置中心面板打开');
  const verTxt = await pg.evaluate(() => (document.body.innerText.match(/版本 v\d+/) || [])[0] || '');
  console.log('INFO 设置中心版本文案:', verTxt);
  const badgeVer = await pg.evaluate(() => (document.body.innerText.match(/v\d+ ·/) || [''])[0]);
  ok(!!verTxt && !!badgeVer && verTxt.includes(badgeVer.replace(' ·', '')),
    'settings: 设置中心版本文案与首页徽标一致(bug6)', '徽标 ' + badgeVer + ' 文案「' + verTxt + '」');
  const guideTxt = await pg.evaluate(() => document.body.textContent || '');
  ok(guideTxt.includes('7 套配色') && !guideTxt.includes('8 套配色'), 'settings: 功能指南主题数量文案为 7 套(bug6)');
  await clickBtn(pg, '关闭'); await pg.waitForTimeout(600);

  // AI 智能中心面板
  if (!(await menuVis())) { await pg.click('#moreBtn'); await pg.waitForTimeout(600); }
  ok(!!(await clickBtn(pg, '🧠 AI智能中心')), 'ai: 更多→AI智能中心可点');
  await pg.waitForTimeout(1000);
  ok(await hasText(pg, 'AI 智能中心') && await hasText(pg, '上下文记忆翻译'), 'ai: AI智能中心面板打开');
  ok(!!(await clickBtn(pg, '✕ 关闭')), 'ai: 面板关闭按钮可点');
  await pg.waitForTimeout(600);
  ok(!(await hasText(pg, '上下文记忆翻译')), 'ai: 面板已关闭');

  // 历史 / 收藏入口
  await goMineMain(pg);
  ok(await hasText(pg, '翻译历史') && await hasText(pg, '我的收藏'), 'mine: 历史/收藏入口存在');
  ok(!!(await clickBtn(pg, '翻译历史')), 'history: 入口可点');
  await pg.waitForTimeout(900);
  ok(await hasText(pg, '翻译历史') && /共 \d+ 条/.test(await bodyText(pg)), 'history: 历史页打开', (await bodyText(pg)).match(/共 \d+ 条/)?.[0]);
  if (!(await hasText(pg, 'hello'))) bug('刚翻译的 hello 未出现在翻译历史', 'mock 翻译成功后历史页无 hello 记录(或未落库)');
  await pg.evaluate(() => { const e = [...document.querySelectorAll('button')].filter(x => x.offsetParent && x.innerText.trim() === '我的').sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y)[0]; e && e.click(); });
  await pg.waitForTimeout(700);
  ok(!!(await clickBtn(pg, '我的收藏')), 'fav: 入口可点');
  await pg.waitForTimeout(900);
  ok(await hasText(pg, '我的收藏') && /共 \d+ 条/.test(await bodyText(pg)), 'fav: 收藏页打开', (await bodyText(pg)).match(/共 \d+ 条/)?.[0]);
  await pg.evaluate(() => { const e = [...document.querySelectorAll('button')].filter(x => x.offsetParent && x.innerText.trim() === '我的').sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y)[0]; e && e.click(); });
  await pg.waitForTimeout(700);

  // BUG 复查: 打开过设置中心(功能使用指南含"外观模式"文案)后, 主题选择器是否被误注入隐藏指南
  await clickBtn(pg, '设置'); await pg.waitForTimeout(1500);
  const pickerState = await pg.evaluate(() => { const e = document.getElementById('themePicker'); return e ? { vis: !!e.offsetParent, inGuide: !!e.closest('#featureGuideCard') } : null; });
  console.log('INFO themePicker after settings-center:', JSON.stringify(pickerState));
  ok(!!pickerState && pickerState.vis && !pickerState.inGuide,
    'theme: 打开设置中心后主题选择器仍可见且不在功能指南内(bug9)', JSON.stringify(pickerState));

  // 拍照入口存在(只验入口, 不开相机)
  await pg.getByLabel('拍照', { exact: true }).click(); await pg.waitForTimeout(1000);
  ok(await hasText(pg, '拍照翻译') && await hasText(pg, '打开相机') && await hasText(pg, '从相册导入'), 'photo: 拍照页+相机/相册入口存在');
  ok(await hasText(pg, '文字翻译') && await hasText(pg, '识物翻译'), 'photo: 文字翻译/识物翻译切换存在');
  const fileInputs = await pg.evaluate(() => [...document.querySelectorAll('input[type=file]')].map(e => ({ accept: e.accept, capture: e.getAttribute('capture') })));
  ok(fileInputs.some(f => /image/.test(f.accept) && f.capture === 'environment'), 'photo: 相机 file input(accept=image,capture=environment)存在', JSON.stringify(fileInputs));
  await pg.screenshot({ path: path.join(OUT, 's03-photo-mobile.png') }).catch(() => {});

  // 刷新持久(主题应持久; 语言记录)
  const langBeforeReload = await langBtns().catch(() => []);
  await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(2500);
  const themeReload = await pg.evaluate(() => ({ a: document.documentElement.dataset.appearance, ls: localStorage.getItem('appearance-theme') }));
  ok(themeReload.a === themeAfter.a, 'persist: 刷新后主题持久', JSON.stringify(themeReload));
  await pg.getByLabel('翻译', { exact: true }).click().catch(() => {}); await pg.waitForTimeout(600);
  const langAfterReload = await langBtns();
  console.log('INFO lang persist:', langBeforeReload.join('/'), '=> reload =>', langAfterReload.join('/'));
  ok(!!langBeforeReload[1] && langAfterReload[1] === langBeforeReload[1] && !langAfterReload[1].includes('自动检测'),
    'persist: 刷新后目标语言持久(bug7)', langBeforeReload.join('/') + ' => ' + langAfterReload.join('/'));

  // 移动视口
  const vp = await pg.evaluate(() => ({
    iw: innerWidth, docSW: document.documentElement.scrollWidth, docCW: document.documentElement.clientWidth,
    bodySW: document.body.scrollWidth,
    taVis: (() => { const e = document.querySelector('textarea'); const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1; })(),
  }));
  console.log('INFO viewport:', JSON.stringify(vp));
  ok(vp.iw === 390, 'mobile: 视口宽 390', String(vp.iw));
  ok(vp.docSW <= vp.docCW + 1, 'mobile: 页面无横向滚动溢出', `docSW=${vp.docSW} docCW=${vp.docCW}`);
  if (vp.bodySW > vp.iw + 1) bug('body scrollWidth 超出移动视口', `bodySW=${vp.bodySW} innerWidth=${vp.iw}(可能有元素横向溢出,靠 zoom/overflow 掩盖)`);
  ok(vp.taVis, 'mobile: 输入框完整落在视口内');
  ok(pageErrs2.length === 0, 'e2e: 全流程无 pageerror', pageErrs2.join(' | '));
  await pg.screenshot({ path: path.join(OUT, 's03-home-mobile.png') }).catch(() => {});

  // ---------- 阶段3: 主题选择器误注入复现(全新上下文: 先开设置中心, 再进我的→设置) ----------
  {
    const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p3 = await ctx3.newPage();
    await p3.goto(origin, { waitUntil: 'load' }); await p3.waitForTimeout(2500);
    // bug5: 两边自动检测时点交换须有明确提示, 不得静默无反应
    await p3.getByLabel('交换语言').click(); await p3.waitForTimeout(700);
    ok(await hasText(p3, '两边都是自动检测'), 'lang: 两边自动检测交换给出提示(bug5)');
    // bug7: 选日语后刷新仍为日语
    await p3.getByLabel('目标语言').click(); await p3.waitForTimeout(700);
    await clickBtn(p3, '日语'); await p3.waitForTimeout(700);
    await p3.reload({ waitUntil: 'load' }); await p3.waitForTimeout(2500);
    const p3Langs = await p3.evaluate(() => [...document.querySelectorAll('button[aria-label="源语言"],button[aria-label="目标语言"]')].map(e => e.innerText.trim()));
    ok(!!p3Langs[1] && p3Langs[1].includes('日语'), 'persist: 目标语言日语刷新后持久(bug7)', p3Langs.join('/'));
    await p3.click('#moreBtn'); await p3.waitForTimeout(600);
    await clickBtn(p3, '⚙️ 设置中心'); await p3.waitForTimeout(1000);
    await clickBtn(p3, '关闭'); await p3.waitForTimeout(600);
    await goMineMain(p3);
    await clickBtn(p3, '设置'); await p3.waitForTimeout(1800);
    const st = await p3.evaluate(() => { const e = document.getElementById('themePicker'); return e ? { vis: !!e.offsetParent, inGuide: !!e.closest('#featureGuideCard') } : null; });
    console.log('INFO phase3 themePicker:', JSON.stringify(st));
    ok(!!st && st.vis && !st.inGuide,
      'theme: 先开设置中心后主题选择器仍可见且不在功能指南内(bug9)', JSON.stringify(st));
    await ctx3.close();
  }

  await browser.close(); srv.close();
  const summary = { pass, fail, bugs, results, origin, root: ROOT, at: new Date().toISOString() };
  fs.writeFileSync(path.join(OUT, 's03-e2e-result.json'), JSON.stringify(summary, null, 2));
  console.log(`\nS03 E2E ${pass}/${pass + fail} PASS, ${bugs.length} BUG recorded`);
  bugs.forEach((b, i) => console.log(`  BUG${i + 1} ${b.name} :: ${b.detail}`));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('S03 E2E ERROR', e && e.stack || e); process.exit(1); });
