/* S01+S02 真实组合集成测试:同一 vm 上下文依次加载真实 key-store.js + pro-ai.js + batch5.js。
   网络层用记录型 fetch 替身(不发真实请求、不产生费用):记录每一次请求的 URL/鉴权头/是否带图,
   以此证明迁移失败时旧明文 Key 零网络使用、照片零外发,而非仅断言 apiKey 为空。
   覆盖 GPT 要求 A-G:
   A 旧 settings.apiKey 迁移失败  B 旧 persistentKey 迁移失败  C getSettings().apiKey 为空
   D 识图/OCR/文本对话均不用旧明文请求 Gemini(总网络请求=0)
   E 不绕过授权向免费第三方发图(免费请求=0 且不弹授权窗冒充已授权)
   F 迁移成功后恢复识图(恰1次 Gemini 请求,鉴权头=迁移后会话 Key,免费=0)
   G 已有有效会话 Key 不被旧明文覆盖(请求用会话 Key,两份数据均保留) */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const SRC = n => fs.readFileSync(path.join(__dirname, '..', 'source', n), 'utf8');
const KEYSTORE = SRC('key-store.js'), PROAI = SRC('pro-ai.js'), BATCH5 = SRC('batch5.js');
let pass = 0, fail = 0;
async function t(n, fn) { try { await fn(); pass++; console.log('PASS ' + n); } catch (e) { fail++; console.log('FAIL ' + n + ' :: ' + (e.stack || e)); } }
function storage() { const m = new Map(); return { _m: m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
const SET = 'proai.settings.v1', SSK = 'proai.sessionKey.v1', PER = 'proai.persistentKey.v1';
const GEM = { provider: 'gemini', baseURL: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-3.5-flash-lite', freeEnabled: true };
const IMG = 'data:image/jpeg;base64,/9j/FAKEPHOTOBYTES';

function makeEnv(ls, ss) {
  const net = []; let dialogs = 0;
  const fetchMock = (url, init) => {
    const headers = (init && init.headers) || {};
    const body = String((init && init.body) || '');
    net.push({ url: String(url), googKey: headers['x-goog-api-key'] || null,
      auth: headers['Authorization'] || null, hasImage: body.includes('inline_data') || body.includes('image_url') || body.includes('FAKEPHOTOBYTES'), body });
    let text;
    if (body.includes('拍照文字翻译OCR')) text = JSON.stringify({ detectedLang: 'en', segments: [{ source: 'Good Morning', translation: '早上好' }] });
    else if (body.includes('inline_data')) text = JSON.stringify({ desc: '柜门把手', zh: '柜子', en: 'cabinet', alt: [] });
    else text = '你好';
    const payload = { candidates: [{ content: { parts: [{ text }] } }] };
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null },
      text: () => Promise.resolve(JSON.stringify(payload)), json: () => Promise.resolve(payload) });
  };
  function el() { const e = { style: {}, dataset: {}, children: [], parentNode: null, _q: {}, id: '', textContent: '', innerHTML: '', value: '',
    setAttribute() {}, addEventListener() {}, click() {},
    appendChild(c) { c.parentNode = e; e.children.push(c); return c; },
    removeChild(c) { e.children = e.children.filter(x => x !== c); },
    querySelector(sel) { if (!e._q[sel]) e._q[sel] = el(); return e._q[sel]; },
    querySelectorAll() { return []; } }; return e; }
  const body = el(), head = el();
  const origAppend = body.appendChild.bind(body);
  body.appendChild = c => { origAppend(c);
    if (c.innerHTML && String(c.innerHTML).includes('s02once')) dialogs++; return c; };
  const document = { readyState: 'complete', body, head, createElement: () => el(),
    addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
  const g = { console, document, fetch: fetchMock, localStorage: ls, sessionStorage: ss,
    TextEncoder, TextDecoder, crypto: require('crypto').webcrypto,
    btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'),
    setTimeout, clearTimeout, AbortController,
    Image: class { set src(v) { setTimeout(() => this.onerror && this.onerror(), 0); } },
    createImageBitmap: () => Promise.reject(new Error('x')) };
  g.window = g; g.globalThis = g; g.__s02WaitMs = 10;
  vm.createContext(g);
  vm.runInContext(KEYSTORE, g);   // 真实 key-store.js(启动即执行旧明文迁移)
  vm.runInContext(PROAI, g);      // 真实 pro-ai.js
  vm.runInContext(BATCH5, g);     // 真实 batch5.js
  return { g, net, dialogs: () => dialogs,
    freeCalls: () => net.filter(r => /ovh\.net|pollinations/.test(r.url)).length,
    geminiCalls: () => net.filter(r => r.url.includes('generativelanguage.googleapis.com')).length,
    dump: label => console.log('  [net:' + label + '] total=' + net.length + ' gemini=' +
      net.filter(r => r.url.includes('generativelanguage')).length + ' free=' +
      net.filter(r => /ovh\.net|pollinations/.test(r.url)).length + ' dialogs=' + dialogs +
      (net.length ? ' urls=' + net.map(r => r.url.replace(/\?.*/, '')).join(',') : '')) };
}
function breakSessionWrite(ss) { const orig = ss.setItem; ss.setItem = () => { throw new Error('QuotaExceededError injected'); }; return () => { ss.setItem = orig; }; }

(async () => {
  // A+C+D+E:旧 settings.apiKey 迁移失败
  let envA, restoreA;
  await t('A/C 旧settings.apiKey迁移失败:getSettings().apiKey为空,旧明文保留,明确警告', async () => {
    const ls = storage(), ss = storage();
    ls.setItem(SET, JSON.stringify({ ...GEM, apiKey: 'LEGACY-A-SECRET' }));
    restoreA = breakSessionWrite(ss);
    envA = makeEnv(ls, ss); envA._ls = ls; envA._ss = ss;
    const s = envA.g.__keyStore.getSettings();
    assert.strictEqual(s.apiKey, '');
    assert.strictEqual(JSON.parse(ls.getItem(SET)).apiKey, 'LEGACY-A-SECRET', '旧明文保留未删');
    assert(s.legacyMigrationFailed && s.warnings.join(' ').includes('不会使用'));
    assert.strictEqual(envA.g.ProAI.loadSettings().apiKey, '', 'pro-ai 读到的也是空 Key');
    assert.strictEqual(envA.g.ProAI.activeChannel().kind, 'none');
  });
  await t('D/E A迁移失败:识图+OCR+文本对话总网络请求=0,不用旧Key请求Gemini,不绕过授权发免费第三方', async () => {
    let e1 = null; try { await envA.g.__batch5.visionLLM(IMG); } catch (e) { e1 = e; }
    assert(e1 && /未配置完成/.test(e1.message) && /未发送给免费第三方/.test(e1.message), '识图明确报错停止: ' + (e1 && e1.message));
    const ocr = await envA.g.__batch5.ocrVision(IMG, 'zh');
    assert.strictEqual(ocr, null, 'OCR 无可用Key时不外发(本地兜底)');
    let e2 = null; try { await envA.g.ProAI.chat([{ role: 'user', content: 'hi' }]); } catch (e) { e2 = e; }
    assert(e2 && /补全|未填写/.test(e2.message), '文本对话明确报错: ' + (e2 && e2.message));
    envA.dump('A迁移失败后');
    assert.strictEqual(envA.net.length, 0, '总网络请求必须为0,实际=' + envA.net.length);
    assert.strictEqual(envA.geminiCalls(), 0); assert.strictEqual(envA.freeCalls(), 0);
    assert.strictEqual(envA.dialogs(), 0, '未弹授权窗(不存在绕过/冒充授权)');
    assert(!envA.net.some(r => r.googKey === 'LEGACY-A-SECRET' || String(r.auth).includes('LEGACY-A-SECRET') || r.body.includes('LEGACY-A-SECRET')));
  });
  // F:A 重试迁移成功后恢复识图
  await t('F A重试迁移成功:恢复识图,恰1次Gemini请求且鉴权头=迁移后会话Key,免费=0', async () => {
    restoreA();
    await envA.g.__keyStore.retryMigration();
    assert.strictEqual(envA._ss.getItem(SSK), 'LEGACY-A-SECRET');
    assert(![...envA._ls._m.values()].some(v => String(v).includes('LEGACY-A-SECRET')), 'localStorage 旧明文已清除');
    assert.strictEqual(envA.g.__keyStore.getSettings().apiKey, 'LEGACY-A-SECRET');
    const r = await envA.g.__batch5.visionLLM(IMG);
    assert.strictEqual(r.zh, '柜子');
    envA.dump('A迁移成功识图后');
    assert.strictEqual(envA.net.length, 1); assert.strictEqual(envA.geminiCalls(), 1); assert.strictEqual(envA.freeCalls(), 0);
    assert.strictEqual(envA.net[0].googKey, 'LEGACY-A-SECRET', 'x-goog-api-key 为迁移后的会话 Key(值不打印)');
    assert(envA.net[0].hasImage && envA.net[0].url.includes(':generateContent'));
    assert.strictEqual(envA.dialogs(), 0);
    const ocr = await envA.g.__batch5.ocrVision(IMG, 'zh');
    assert(ocr && ocr.segments[0].translation === '早上好', 'OCR 恢复');
    const chat = await envA.g.ProAI.chat([{ role: 'user', content: 'hi' }]);
    assert.strictEqual(chat.text, '你好', '文本对话恢复');
    envA.dump('A迁移成功OCR+对话后');
    assert.strictEqual(envA.freeCalls(), 0);
  });

  // B+C+D+E:旧 persistentKey 迁移失败
  let envB, restoreB;
  await t('B/C 旧persistentKey迁移失败:getSettings().apiKey为空,旧明文保留', async () => {
    const ls = storage(), ss = storage();
    ls.setItem(SET, JSON.stringify({ ...GEM, keyStorageMode: 'persistent' }));
    ls.setItem(PER, 'LEGACY-B-SECRET');
    restoreB = breakSessionWrite(ss);
    envB = makeEnv(ls, ss); envB._ls = ls; envB._ss = ss;
    const s = envB.g.__keyStore.getSettings();
    assert.strictEqual(s.apiKey, '');
    assert.strictEqual(ls.getItem(PER), 'LEGACY-B-SECRET', '旧明文保留未删');
    assert(s.legacyMigrationFailed);
    assert.strictEqual(envB.g.ProAI.loadSettings().apiKey, '');
  });
  await t('D/E B迁移失败:识图+OCR+文本对话总网络请求=0,免费第三方=0', async () => {
    let e1 = null; try { await envB.g.__batch5.visionLLM(IMG); } catch (e) { e1 = e; }
    assert(e1 && /未发送给免费第三方/.test(e1.message));
    assert.strictEqual(await envB.g.__batch5.ocrVision(IMG, 'zh'), null);
    let e2 = null; try { await envB.g.ProAI.chat([{ role: 'user', content: 'hi' }]); } catch (e) { e2 = e; }
    assert(e2);
    envB.dump('B迁移失败后');
    assert.strictEqual(envB.net.length, 0, '总网络请求必须为0,实际=' + envB.net.length);
    assert.strictEqual(envB.freeCalls(), 0); assert.strictEqual(envB.dialogs(), 0);
  });
  await t('F B重试迁移成功:恢复识图,恰1次Gemini请求,旧明文已删,免费=0', async () => {
    restoreB();
    await envB.g.__keyStore.retryMigration();
    assert.strictEqual(envB._ls.getItem(PER), null);
    assert.strictEqual(envB._ss.getItem(SSK), 'LEGACY-B-SECRET');
    const r = await envB.g.__batch5.visionLLM(IMG);
    assert.strictEqual(r.zh, '柜子');
    envB.dump('B迁移成功识图后');
    assert.strictEqual(envB.net.length, 1); assert.strictEqual(envB.net[0].googKey, 'LEGACY-B-SECRET');
    assert.strictEqual(envB.freeCalls(), 0); assert.strictEqual(envB.dialogs(), 0);
  });

  // G:已有有效会话 Key + 旧明文冲突,不覆盖,请求只用会话 Key
  await t('G 冲突:有效会话Key不被旧明文覆盖,识图请求只用会话Key,两份均保留', async () => {
    const ls = storage(), ss = storage();
    ls.setItem(SET, JSON.stringify({ ...GEM, apiKey: 'LEGACY-G-SECRET' }));
    ss.setItem(SSK, 'SESSION-G-SECRET');
    const env = makeEnv(ls, ss);
    assert.strictEqual(env.g.__keyStore.getSettings().apiKey, 'SESSION-G-SECRET');
    assert.strictEqual(env.g.__keyStore.getSettings().migrationState, 'conflict');
    const r = await env.g.__batch5.visionLLM(IMG);
    assert.strictEqual(r.zh, '柜子');
    env.dump('G冲突识图后');
    assert.strictEqual(env.net.length, 1);
    assert.strictEqual(env.net[0].googKey, 'SESSION-G-SECRET', '只用会话 Key');
    assert(!env.net.some(x => x.googKey === 'LEGACY-G-SECRET' || x.body.includes('LEGACY-G-SECRET')), '旧明文从未上网');
    assert.strictEqual(ss.getItem(SSK), 'SESSION-G-SECRET', '会话 Key 未被覆盖');
    assert.strictEqual(JSON.parse(ls.getItem(SET)).apiKey, 'LEGACY-G-SECRET', '旧明文保留待用户处理');
    assert.strictEqual(env.freeCalls(), 0);
  });

  console.log(`INTEGRATION TOTAL ${pass} PASS ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
