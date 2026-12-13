'use strict';
const assert = require('assert');
const Live = require('../live-core.js');
const RT = require('../core.js');
let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('PASS', name); }
  catch (e) { fail++; console.log('FAIL', name, e.message); }
}
t('能力:麦克风可转写/系统音频不可冒充', () => {
  const c = Live.inputCapabilities({ speechRecognition: true, getUserMedia: true, getDisplayMedia: true });
  assert.strictEqual(c.microphone.transcribe, true);
  assert.strictEqual(c.systemAudio.capture, true);
  assert.strictEqual(c.systemAudio.transcribe, false);
  assert.ok(c.systemAudio.note.includes('BLOCKED'));
  assert.strictEqual(c.audioFile.transcribe, false);
});
t('能力:iPhone无系统音频如实标注', () => {
  const c = Live.inputCapabilities({ speechRecognition: true, getUserMedia: true, getDisplayMedia: false, isIOS: true });
  assert.strictEqual(c.systemAudio.capture, false);
  assert.ok(c.systemAudio.note.includes('iPhone'));
});
t('能力:无识别API不模拟', () => {
  const c = Live.inputCapabilities({});
  assert.strictEqual(c.microphone.transcribe, false);
});
t('样式:字号透明度位置背景钳制', () => {
  assert.deepStrictEqual(Live.clampStyle({ fontSize: 999, opacity: 2, position: 'x', bg: 'red' }),
    { fontSize: 56, opacity: 1, position: 'bottom', bg: '#000000', color: '#ffffff' });
  assert.strictEqual(Live.clampStyle({ fontSize: 20, position: 'top' }).position, 'top');
});
t('延迟统计', () => {
  const s = new Live.LatencyStats(); s.add(100); s.add(300); s.add(-1);
  assert.deepStrictEqual(s.summary(), { count: 2, avgMs: 200, maxMs: 300 });
});
t('电平RMS:静音0/满幅1', () => {
  assert.strictEqual(Live.rmsLevel([0, 0, 0]), 0);
  assert.strictEqual(Live.rmsLevel([1, -1]), 1);
});
t('会话:暂停继续停止', () => {
  const s = Live.createLiveSession({});
  assert.strictEqual(s.start(), 'listening');
  assert.strictEqual(s.pause(), 'paused');
  assert.strictEqual(s.resume(), 'listening');
  assert.strictEqual(s.stop(), 'stopped');
});
t('中断恢复:上限后停止/暂停不恢复', () => {
  const s = Live.createLiveSession({ maxRecoveries: 2 }); s.start();
  assert.strictEqual(s.onInterrupt().recover, true);
  assert.strictEqual(s.onInterrupt().recover, true);
  assert.strictEqual(s.onInterrupt().recover, false);
  const s2 = Live.createLiveSession({}); s2.start(); s2.pause();
  assert.strictEqual(s2.onInterrupt().recover, false);
});
t('字幕同步:interim不覆盖final+时间戳导出', () => {
  let now = 1000; const store = new RT.CaptionStore(() => now);
  const [seg] = store.commitFinal('大家好。');
  store.setInterim('下一句草稿');
  assert.strictEqual(store.segments[0].corrected, '大家好。');
  now = 2500; store.setTranslation(seg.id, 'Hello everyone.');
  assert.ok(store.exportSrt().includes('00:00:00,000 --> 00:00:01,500'));
  assert.ok(store.exportText().includes('Hello everyone.'));
});
t('连续多人长句断句', () => {
  assert.deepStrictEqual(RT.splitSentences('甲说你好。乙说谢谢！丙说再见？'),
    ['甲说你好。', '乙说谢谢！', '丙说再见？']);
});
console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
