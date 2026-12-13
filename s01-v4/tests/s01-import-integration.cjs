/* batch1 真实导入流程集成测试(Playwright 真浏览器+真页面+真文件选择)
 * 覆盖: 文件导入成功/设置恢复/Key保留/用户提示; 写入失败回滚; journal中断恢复UI提示。
 * ROOT 指向源码目录。Playwright 可移植解析见 playwright-loader.cjs:
 * 先 cd tests && npm install && npx playwright install chromium，再 node tests/s01-import-integration.cjs。 */
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = process.env.ROOT || path.join(__dirname, '..', 'source');
const { chromium } = require('./playwright-loader.cjs').loadPlaywright();
let pass = 0, fail = 0; const lines = [];
async function t(name, fn) { try { await fn(); pass++; lines.push('PASS ' + name); } catch (e) { fail++; lines.push('FAIL ' + name + ' :: ' + (e && e.stack || e)); } }
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
async function main() {
  const srv = http.createServer((q, r) => {
    let f = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
  });
  await new Promise(r => srv.listen(0, r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  async function freshPage() {
    const ctx = await browser.newContext();
    const pg = await ctx.newPage();
    pg.on('dialog', d => d.accept());
    await pg.goto(url,{waitUntil:'domcontentloaded'});
    await pg.waitForFunction(() => window.__keyStore && window.__batch1Panel, null, { timeout: 15000 });
    return { ctx, pg };
  }
  async function seedKeyAndOpen(pg) {
    await pg.evaluate(async () => {
      window.AppearanceTheme.apply('deepblue');
      await window.__keyStore.saveSettings({ provider: 'custom', baseURL: 'https://x', model: 'old-model', apiKey: 'KEEPME', keyStorageMode: 'session', freeEnabled: true });
      window.__batch1Panel.open();
    });
    await pg.waitForSelector('#b1imp', { state: 'attached' });
  }
  function backupFile(data) {
    return { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'ai-translation', version: 3, exportedAt: new Date().toISOString(), data })) };
  }

  async function themeTriple(pg) {
    await pg.reload({waitUntil:'domcontentloaded'});
    await pg.waitForFunction(() => window.AppearanceTheme, null, { timeout: 15000 });
    return pg.evaluate(() => ({
      raw: localStorage.getItem('appearance-theme'),
      current: window.AppearanceTheme.current(),
      display: document.documentElement.getAttribute('data-appearance'),
      mode: document.documentElement.getAttribute('data-theme-mode')
    }));
  }
  function assertThemeTriple(tri, expected) {
    assert.strictEqual(tri.raw, expected, 'localStorage原始值');
    assert.strictEqual(tri.current, expected, '主题系统当前值');
    assert.strictEqual(tri.display, expected, '页面最终显示data-appearance');
  }
  const settingsData = { provider: 'custom', baseURL: 'https://y', model: 'imported-model', freeEnabled: true, keyStorageMode: 'session', apiKey: 'EVILKEY' };

  await t('真实文件导入成功:设置恢复+Key保留+提示', async () => {
    const { ctx, pg } = await freshPage();
    await seedKeyAndOpen(pg);
    await pg.setInputFiles('#b1imp', backupFile({ 'appearance-theme': 'sakura', 'proai.settings.v1': settingsData }));
    await pg.waitForFunction(() => document.querySelector('#b1msg').textContent.includes('恢复完成'), null, { timeout: 15000 });
    const out = await pg.evaluate(() => ({
      msg: document.querySelector('#b1msg').textContent,
      theme: localStorage.getItem('appearance-theme'),
      model: window.__keyStore.getSettings().model,
      apiKey: window.__keyStore.getSettings().apiKey,
      settingsRaw: localStorage.getItem('proai.settings.v1'),
      journal: localStorage.getItem('proai.import.journal.v1')
    }));
    assert(out.msg.includes('本机 Key 已保留'), out.msg);
    assert.strictEqual(out.theme, 'sakura');
    assert.strictEqual(out.model, 'imported-model');
    assert.strictEqual(out.apiKey, 'KEEPME');
    assert(!out.settingsRaw.includes('EVILKEY') && !out.settingsRaw.includes('apiKey'), out.settingsRaw);
    assert.strictEqual(out.journal, null);
    assertThemeTriple(await themeTriple(pg), 'sakura');
    await ctx.close();
  });

  await t('导入写入失败:回滚旧值+Key保留+失败提示', async () => {
    const { ctx, pg } = await freshPage();
    await seedKeyAndOpen(pg);
    await pg.evaluate(() => {
      window.__faultCount = 0;
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'appearance-theme' && v === 'sakura' && window.__faultCount === 0) {
          window.__faultCount++;
          throw new Error('QuotaExceededError injected');
        }
        return orig.call(this, k, v);
      };
    });
    await pg.setInputFiles('#b1imp', backupFile({ 'appearance-theme': 'sakura', 'proai.settings.v1': settingsData }));
    await pg.waitForFunction(() => document.querySelector('#b1msg').textContent.includes('导入失败'), null, { timeout: 15000 });
    const out = await pg.evaluate(() => ({
      msg: document.querySelector('#b1msg').textContent,
      theme: localStorage.getItem('appearance-theme'),
      model: window.__keyStore.getSettings().model,
      apiKey: window.__keyStore.getSettings().apiKey,
      journal: localStorage.getItem('proai.import.journal.v1'),
      faultCount: window.__faultCount
    }));
    assert(out.faultCount >= 1, '故障注入未触发');
    assert.strictEqual(out.theme, 'deepblue', '应回滚到导入前');
    assert.strictEqual(out.model, 'old-model', '设置不应被部分恢复');
    assert.strictEqual(out.apiKey, 'KEEPME');
    assert.strictEqual(out.journal, null);
    assertThemeTriple(await themeTriple(pg), 'deepblue');
    await ctx.close();
  });

  await t('journal中断恢复:刷新后数据回滚+界面明确提示已回滚', async () => {
    const { ctx, pg } = await freshPage();
    await pg.evaluate(async () => {
      window.AppearanceTheme.apply('sakura'); // 中断时已写入的新值
      localStorage.setItem('proai.import.journal.v1', JSON.stringify({
        id: 'imp-test', startedAt: new Date().toISOString(), phase: 'started',
        targetKeys: ['appearance-theme'], snapshot: { 'appearance-theme': 'deepblue' },
        settingsSnapshot: { provider: 'custom', baseURL: 'https://x', model: 'old-model', freeEnabled: true, keyStorageMode: 'session' }
      }));
    });
    await pg.reload({waitUntil:'domcontentloaded'});
    await pg.waitForFunction(() => window.__keyStore && window.__batch1Panel, null, { timeout: 15000 });
    const out = await pg.evaluate(() => {
      window.__batch1Panel.open();
      return {
        theme: localStorage.getItem('appearance-theme'),
        journal: localStorage.getItem('proai.import.journal.v1'),
        state: window.__keyStore.getSettings().importRecoveryState,
        notice: window.__keyStore.getSettings().importRecoveryNotice,
        msg: document.querySelector('#b1msg').textContent
      };
    });
    assert.strictEqual(out.theme, 'deepblue');
    assert.strictEqual(out.journal, null);
    assert.strictEqual(out.state, 'recovered');
    assert(out.notice.includes('已自动回滚'), out.notice);
    assert(out.msg.includes('已自动回滚'), '界面未展示回滚提示: ' + out.msg);
    assertThemeTriple(await themeTriple(pg), 'deepblue');
    await ctx.close();
  });

  await t('pro-ai设置面板显示journal恢复回滚提示', async () => {
    const { ctx, pg } = await freshPage();
    await pg.evaluate(async () => {
      window.AppearanceTheme.apply('sakura');
      localStorage.setItem('proai.import.journal.v1', JSON.stringify({
        id: 'imp-proai', startedAt: new Date().toISOString(), phase: 'started',
        targetKeys: ['appearance-theme'], snapshot: { 'appearance-theme': 'deepblue' },
        settingsSnapshot: { provider: 'custom', baseURL: 'https://x', model: 'old-model', freeEnabled: true, keyStorageMode: 'session' }
      }));
    });
    await pg.reload({waitUntil:'domcontentloaded'});
    await pg.waitForFunction(() => window.__keyStore && window.ProAI, null, { timeout: 15000 });
    const out = await pg.evaluate(() => {
      const host = document.createElement('div'); host.id = 'proai-test-host'; document.body.appendChild(host);
      window.ProAI.mount(host);
      host.querySelector('[data-tab="settings"]').click();
      const errs = [...host.querySelectorAll('.pai-err')].map(e => e.textContent);
      return { theme: localStorage.getItem('appearance-theme'),
        journal: localStorage.getItem('proai.import.journal.v1'),
        state: window.__keyStore.getSettings().importRecoveryState, errs };
    });
    assert.strictEqual(out.theme, 'deepblue');
    assert.strictEqual(out.journal, null);
    assert.strictEqual(out.state, 'recovered');
    assert(out.errs.some(x => x.includes('已自动回滚')), 'pro-ai面板未显示回滚提示: ' + JSON.stringify(out.errs));
    assertThemeTriple(await themeTriple(pg), 'deepblue');
    await ctx.close();
  });


  await t('导入前快照getItem异常:导入不开始+原数据不变+明确失败提示', async () => {
    const { ctx, pg } = await freshPage();
    await seedKeyAndOpen(pg);
    await pg.evaluate(() => {
      window.__getFault = 0;
      const orig = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) {
        if (k === 'appearance-theme' && window.__getFault === 0) {
          window.__getFault++;
          throw new Error('getItem injected failure');
        }
        return orig.call(this, k);
      };
    });
    await pg.setInputFiles('#b1imp', backupFile({ 'appearance-theme': 'sakura', 'proai.settings.v1': settingsData }));
    await pg.waitForFunction(() => document.querySelector('#b1msg').textContent.includes('导入前快照失败'), null, { timeout: 15000 });
    const out = await pg.evaluate(() => ({
      msg: document.querySelector('#b1msg').textContent,
      theme: localStorage.getItem('appearance-theme'),
      model: window.__keyStore.getSettings().model,
      apiKey: window.__keyStore.getSettings().apiKey,
      journal: localStorage.getItem('proai.import.journal.v1'),
      preRestore: localStorage.getItem('batch1.preRestoreBackup.v1'),
      fault: window.__getFault
    }));
    assert(out.fault >= 1, 'getItem故障注入未触发');
    assert(out.msg.includes('导入未开始'), out.msg);
    assert.strictEqual(out.theme, 'deepblue', '原数据不得修改');
    assert.strictEqual(out.model, 'old-model');
    assert.strictEqual(out.apiKey, 'KEEPME');
    assert.strictEqual(out.journal, null, '导入不应开始/journal不应存在');
    assert.strictEqual(out.preRestore, null, '快照失败不应写自动备份');
    assertThemeTriple(await themeTriple(pg), 'deepblue');
    await ctx.close();
  });

  await browser.close(); srv.close();
  console.log(lines.join('\n'));
  console.log(`TOTAL ${pass} PASS ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.log(lines.join('\n')); console.error('FATAL', e && e.stack || e); process.exit(1); });
