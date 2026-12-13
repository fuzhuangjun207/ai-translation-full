/* 直播实时翻译核心（独立新增，不改 core.js）
   输入能力如实区分：麦克风可经 Web Speech 识别；系统/标签页音频与音频文件
   浏览器无法喂给 Web Speech，只能采集电平/播放，转写标记 BLOCKED 不冒充。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LiveSubtitle = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // env: {speechRecognition, getUserMedia, getDisplayMedia, isIOS}
  function inputCapabilities(env) {
    env = env || {};
    return {
      microphone: { capture: !!env.getUserMedia, transcribe: !!env.speechRecognition,
        note: env.speechRecognition ? '麦克风声音可实时识别（直播外放声音也能被麦克风收到）'
          : '此浏览器无语音识别，不能转写' },
      systemAudio: { capture: !!env.getDisplayMedia, transcribe: false,
        note: env.getDisplayMedia
          ? '可采集标签页/系统声音看电平，但浏览器不能把该音频流喂给语音识别，转写 BLOCKED；请改用麦克风收直播外放声'
          : (env.isIOS ? 'iPhone Safari 不支持系统/标签页音频采集，只能用麦克风' : '此浏览器不支持系统音频采集') },
      audioFile: { capture: true, transcribe: false,
        note: '可播放用户选择的文件并看电平；浏览器语音识别不能直接转写文件，转写 BLOCKED' }
    };
  }
  function clampStyle(s) {
    s = s || {};
    var num = function (v, d, lo, hi) { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    return {
      fontSize: num(s.fontSize, 24, 14, 56),
      opacity: num(s.opacity, 0.75, 0, 1),
      position: ['top', 'middle', 'bottom'].indexOf(s.position) >= 0 ? s.position : 'bottom',
      bg: /^#[0-9a-fA-F]{6}$/.test(s.bg || '') ? s.bg : '#000000',
      color: /^#[0-9a-fA-F]{6}$/.test(s.color || '') ? s.color : '#ffffff'
    };
  }
  function LatencyStats() { this.samples = []; }
  LatencyStats.prototype.add = function (ms) { if (isFinite(ms) && ms >= 0) this.samples.push(ms); };
  LatencyStats.prototype.summary = function () {
    if (!this.samples.length) return { count: 0, avgMs: null, maxMs: null };
    var sum = this.samples.reduce(function (a, b) { return a + b; }, 0);
    return { count: this.samples.length, avgMs: Math.round(sum / this.samples.length),
      maxMs: Math.max.apply(null, this.samples) };
  };
  // 电平计算（时域样本 -1..1），用于系统音频/文件采集的真实电平显示
  function rmsLevel(samples) {
    if (!samples || !samples.length) return 0;
    var sum = 0;
    for (var i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / samples.length);
  }
  // 直播会话：idle/listening/paused/stopped + 音频中断恢复计数（上限内）
  function createLiveSession(opts) {
    opts = opts || {};
    var state = 'idle', interrupts = 0, max = opts.maxRecoveries == null ? 5 : opts.maxRecoveries;
    return {
      get state() { return state; },
      start: function () { if (state === 'idle' || state === 'stopped') { state = 'listening'; interrupts = 0; } return state; },
      pause: function () { if (state === 'listening') state = 'paused'; return state; },
      resume: function () { if (state === 'paused') state = 'listening'; return state; },
      stop: function () { state = 'stopped'; return state; },
      onInterrupt: function () {
        if (state !== 'listening') return { recover: false, reason: state };
        if (interrupts >= max) { state = 'stopped'; return { recover: false, reason: 'max_recoveries' }; }
        interrupts++;
        return { recover: true, attempt: interrupts, delayMs: Math.min(500 * interrupts, 3000) };
      }
    };
  }
  return { inputCapabilities: inputCapabilities, clampStyle: clampStyle,
    LatencyStats: LatencyStats, rmsLevel: rmsLevel, createLiveSession: createLiveSession };
});
