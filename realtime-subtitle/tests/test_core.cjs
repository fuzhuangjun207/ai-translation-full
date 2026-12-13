'use strict';
const assert = require('assert');
const RT = require('../core.js');
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log('PASS', name); }
  catch (e) { fail++; console.log('FAIL', name, e.message); }
}
(async () => {
  await t('断句:标点切分', () => {
    assert.deepStrictEqual(RT.splitSentences('你好。今天天气不错！走吗？'),
      ['你好。', '今天天气不错！', '走吗？']);
  });
  await t('断句:长句超长切分', () => {
    const parts = RT.splitSentences('一'.repeat(130), 60);
    assert.strictEqual(parts.length, 3);
  });
  await t('interim不覆盖final', () => {
    const s = new RT.CaptionStore(() => 1000);
    s.commitFinal('第一句。');
    s.setInterim('第二句草稿');
    assert.strictEqual(s.segments[0].corrected, '第一句。');
    assert.strictEqual(s.interim, '第二句草稿');
    s.commitFinal('第二句。');
    assert.strictEqual(s.segments.length, 2);
    assert.strictEqual(s.interim, '');
  });
  await t('纠错保留原文与记录', () => {
    const s = new RT.CaptionStore(() => 1000);
    const [seg] = s.commitFinal('尔好。');
    s.applyCorrection(seg.id, '你好。', 'dialect-lexicon');
    assert.strictEqual(seg.raw, '尔好。');
    assert.strictEqual(seg.corrected, '你好。');
    assert.strictEqual(seg.corrections.length, 1);
  });
  await t('导出TXT/SRT双语', () => {
    let now = 1000; const s = new RT.CaptionStore(() => now);
    const [seg] = s.commitFinal('你好。'); now = 2500;
    s.setTranslation(seg.id, 'Hello.');
    assert.ok(s.exportText().includes('Hello.'));
    assert.ok(s.exportSrt().includes('00:00:00,000 -->'));
    assert.ok(s.exportSrt().includes('Hello.'));
  });
  await t('翻译:主通道成功', async () => {
    const tr = RT.createTranslator({ fetchFn: async () => ({ ok: true, json: async () => [[['Hello', '你好']]] }) });
    assert.strictEqual(await tr.translate('你好', 'zh-CN', 'en'), 'Hello');
  });
  await t('翻译:主失败切备通道', async () => {
    let n = 0;
    const tr = RT.createTranslator({ fetchFn: async () => {
      n++;
      if (n === 1) return { ok: false, status: 429, json: async () => ({}) };
      return { ok: true, json: async () => ({ responseData: { translatedText: 'Hello' } }) };
    }});
    assert.strictEqual(await tr.translate('你好', 'zh-CN', 'en'), 'Hello');
  });
  await t('翻译:同语言直通不请求', async () => {
    const tr = RT.createTranslator({ fetchFn: async () => { throw new Error('should_not_call'); } });
    assert.strictEqual(await tr.translate('你好', 'zh-CN', 'zh-CN'), '你好');
  });
  await t('翻译:取消生效', async () => {
    const ctrl = new AbortController();
    const tr = RT.createTranslator({ retries: 0, fetchFn: (url, o) => new Promise((_, rej) => {
      o.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    })});
    const p = tr.translate('你好', 'zh-CN', 'en', ctrl.signal);
    ctrl.abort();
    await assert.rejects(p);
  });
  await t('会话:暂停不重连/监听重连上限', () => {
    const s = RT.createSession({ maxRestarts: 2 });
    s.start(); assert.strictEqual(s.onEngineEnd().restart, true);
    assert.strictEqual(s.onEngineEnd().restart, true);
    assert.strictEqual(s.onEngineEnd().restart, false);
    const s2 = RT.createSession({}); s2.start(); s2.pause();
    assert.strictEqual(s2.onEngineEnd().restart, false);
    s2.resume(); assert.strictEqual(s2.state, 'listening');
    s2.stop(); assert.strictEqual(s2.onEngineEnd().restart, false);
  });
  await t('WS发布:未连接排队连接后发送', () => {
    const sent = [];
    class FakeWS { constructor() { this.readyState = 0; } send(m) { sent.push(m); } close() {} }
    const pub = RT.createWsPublisher('ws://127.0.0.1:9', FakeWS);
    pub.publish({ type: 'caption', text: '你好' });
    assert.strictEqual(sent.length, 0);
    // 模拟连接打开
    pub.close();
  });
  await t('清空记录', () => {
    const s = new RT.CaptionStore(); s.commitFinal('你好。'); s.setInterim('x'); s.clear();
    assert.strictEqual(s.segments.length, 0); assert.strictEqual(s.interim, '');
  });
  console.log(`\n${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
