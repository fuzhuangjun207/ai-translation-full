/* 实时语音双语字幕核心（独立模块，不依赖主站构建）
   设计参考 NowSub 的公开产品机制（本机/流式识别、原文+译文浮窗、OBS 网页源思路），
   未复制其代码。浏览器端识别由 Web Speech API 提供；无该 API 时明确报错，不模拟字幕。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RealtimeSubtitle = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 自动断句：句末标点或超长无标点时切分，保留标点
  function splitSentences(text, maxLen) {
    maxLen = maxLen || 60;
    var out = [], buf = '';
    var s = String(text || '');
    for (var i = 0; i < s.length; i++) {
      buf += s[i];
      if ('。！？!?；;…\n'.indexOf(s[i]) >= 0 || buf.length >= maxLen) {
        if (buf.trim()) out.push(buf.trim());
        buf = '';
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  // 字幕存储：interim 草稿单独保存，永不覆盖已 final 的句子；纠错单独记录
  function CaptionStore(nowFn) {
    this.now = nowFn || function () { return Date.now(); };
    this.segments = []; // {id, raw, corrected, translation, status, t0, t1, corrections[]}
    this.interim = '';
    this.seq = 0;
  }
  CaptionStore.prototype.setInterim = function (text) { this.interim = String(text || ''); return this.interim; };
  CaptionStore.prototype.commitFinal = function (raw, opts) {
    opts = opts || {};
    var parts = splitSentences(raw, opts.maxLen);
    var made = [];
    for (var i = 0; i < parts.length; i++) {
      var seg = {
        id: ++this.seq, raw: parts[i], corrected: parts[i], translation: '',
        status: 'final', t0: this.now(), t1: this.now(), corrections: [],
        dialect: opts.dialect || null, targetLang: opts.targetLang || null
      };
      this.segments.push(seg); made.push(seg);
    }
    this.interim = '';
    return made;
  };
  CaptionStore.prototype.applyCorrection = function (id, corrected, source) {
    var seg = this.segments.find(function (s) { return s.id === id; });
    if (!seg) throw new Error('segment_not_found');
    if (corrected && corrected !== seg.corrected) {
      seg.corrections.push({ from: seg.corrected, to: corrected, source: source || 'unknown', at: this.now() });
      seg.corrected = corrected; // raw 原样保留
    }
    return seg;
  };
  CaptionStore.prototype.setTranslation = function (id, translation) {
    var seg = this.segments.find(function (s) { return s.id === id; });
    if (!seg) throw new Error('segment_not_found');
    seg.translation = String(translation || ''); seg.t1 = this.now();
    return seg;
  };
  CaptionStore.prototype.clear = function () { this.segments = []; this.interim = ''; };
  CaptionStore.prototype.exportText = function () {
    return this.segments.map(function (s) {
      return s.corrected + (s.translation ? '\n' + s.translation : '');
    }).join('\n\n');
  };
  function srtTime(ms) {
    var d = new Date(ms), p = function (n, l) { return String(n).padStart(l || 2, '0'); };
    return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()) + ',' + p(d.getUTCMilliseconds(), 3);
  }
  CaptionStore.prototype.exportSrt = function () {
    if (!this.segments.length) return '';
    var base = this.segments[0].t0;
    return this.segments.map(function (s, i) {
      var start = Math.max(0, s.t0 - base), end = Math.max(start + 800, s.t1 - base);
      return (i + 1) + '\n' + srtTime(start) + ' --> ' + srtTime(end) + '\n' +
        s.corrected + (s.translation ? '\n' + s.translation : '');
    }).join('\n\n') + '\n';
  };

  // 翻译客户端：复用主站免费通道（Google gtx 主、MyMemory 备），超时/重试/取消
  function createTranslator(opts) {
    opts = opts || {};
    var fetchFn = opts.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    var timeoutMs = opts.timeoutMs || 8000, retries = opts.retries == null ? 1 : opts.retries;
    if (!fetchFn) throw new Error('fetch_unavailable');
    function once(url, signal) {
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
      var onAbort = function () { if (ctrl) ctrl.abort(); };
      if (signal && ctrl) {
        if (signal.aborted) ctrl.abort();
        else signal.addEventListener('abort', onAbort, { once: true });
      }
      return fetchFn(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
        if (!r.ok) throw new Error('http_' + r.status);
        return r.json();
      }).finally(function () {
        if (timer) clearTimeout(timer);
        if (signal && ctrl) signal.removeEventListener('abort', onAbort);
      });
    }
    function google(text, sl, tl, signal) {
      var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
        encodeURIComponent(sl) + '&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text);
      return once(url, signal).then(function (j) {
        var out = (j && j[0] || []).map(function (x) { return x && x[0] || ''; }).join('');
        if (!out) throw new Error('empty_translation');
        return out;
      });
    }
    function mymemory(text, sl, tl, signal) {
      var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
        '&langpair=' + encodeURIComponent(sl + '|' + tl);
      return once(url, signal).then(function (j) {
        var out = j && j.responseData && j.responseData.translatedText;
        if (!out) throw new Error('empty_translation');
        return out;
      });
    }
    return {
      translate: function (text, sl, tl, signal) {
        if (!text || sl === tl) return Promise.resolve(text || '');
        var attempt = function (n) {
          return google(text, sl, tl, signal).catch(function (e) {
            if (signal && signal.aborted) throw e;
            return mymemory(text, sl, tl, signal).catch(function (e2) {
              if (n < retries && !(signal && signal.aborted)) return attempt(n + 1);
              throw e2;
            });
          });
        };
        return attempt(0);
      }
    };
  }

  // WebSocket 字幕输出（后续 OBS 接入的基础）：只发文本事件，不发音频
  function createWsPublisher(url, WSImpl) {
    var WS = WSImpl || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    if (!WS) throw new Error('websocket_unavailable');
    var ws = new WS(url), queue = [];
    ws.onopen = function () { queue.splice(0).forEach(function (m) { ws.send(m); }); };
    return {
      publish: function (event) {
        var m = JSON.stringify(event);
        if (ws.readyState === 1) ws.send(m); else queue.push(m);
      },
      close: function () { try { ws.close(); } catch (e) {} }
    };
  }

  // 识别会话状态机：idle/listening/paused/stopped，断线自动重连（上限内）
  function createSession(opts) {
    opts = opts || {};
    var state = 'idle', restarts = 0, maxRestarts = opts.maxRestarts == null ? 5 : opts.maxRestarts;
    return {
      get state() { return state; },
      start: function () { if (state === 'idle' || state === 'stopped') { state = 'listening'; restarts = 0; } return state; },
      pause: function () { if (state === 'listening') state = 'paused'; return state; },
      resume: function () { if (state === 'paused') state = 'listening'; return state; },
      stop: function () { state = 'stopped'; return state; },
      // 识别引擎意外结束时调用：listening 状态下允许重连，paused/stopped 不重连
      onEngineEnd: function () {
        if (state !== 'listening') return { restart: false, reason: state };
        if (restarts >= maxRestarts) { state = 'stopped'; return { restart: false, reason: 'max_restarts' }; }
        restarts++;
        return { restart: true, attempt: restarts, delayMs: Math.min(500 * restarts, 3000) };
      }
    };
  }

  return {
    splitSentences: splitSentences, CaptionStore: CaptionStore,
    createTranslator: createTranslator, createWsPublisher: createWsPublisher,
    createSession: createSession
  };
});
