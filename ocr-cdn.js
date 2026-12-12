/* v65: OCR引擎多源备用 — 国内可达镜像优先,逐源超时自动切换。
   覆盖四件套:tesseract.min.js / worker.min.js / tesseract-core / 语言包。
   语言包用 tessdata_fast 单目录(chi_sim 2.5MB),gzip:false。 */
(function () {
  "use strict";
  if (window.__ocrCdn) return;
  // 每组是一套完整来源;按顺序尝试,国内镜像在前
  var SETS = [
    { name: "npmmirror",
      script: "https://cdn.npmmirror.com/packages/tesseract.js/5.1.1/files/dist/tesseract.min.js",
      workerPath: "https://cdn.npmmirror.com/packages/tesseract.js/5.1.1/files/dist/worker.min.js",
      corePath: "https://cdn.npmmirror.com/packages/tesseract.js-core/5.1.0/files",
      langPath: "https://fastly.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false },
    { name: "staticfile",
      script: "https://cdn.staticfile.org/tesseract.js/5.0.5/tesseract.min.js",
      workerPath: "https://cdn.staticfile.org/tesseract.js/5.0.5/worker.min.js",
      corePath: "https://cdn.npmmirror.com/packages/tesseract.js-core/5.1.0/files",
      langPath: "https://fastly.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false },
    { name: "bootcdn",
      script: "https://cdn.bootcdn.net/ajax/libs/tesseract.js/5.0.5/tesseract.min.js",
      workerPath: "https://cdn.bootcdn.net/ajax/libs/tesseract.js/5.0.5/worker.min.js",
      corePath: "https://cdn.npmmirror.com/packages/tesseract.js-core/5.1.0/files",
      langPath: "https://gcore.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false },
    { name: "fastly",
      script: "https://fastly.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
      workerPath: "https://fastly.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js",
      corePath: "https://fastly.jsdelivr.net/npm/tesseract.js-core@v5",
      langPath: "https://fastly.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false },
    { name: "gcore",
      script: "https://gcore.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
      workerPath: "https://gcore.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js",
      corePath: "https://gcore.jsdelivr.net/npm/tesseract.js-core@v5",
      langPath: "https://gcore.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false },
    { name: "jsdelivr",
      script: "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
      workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js",
      corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@v5",
      langPath: "https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main", gzip: false }
  ];
  var loadPromise = null, chosen = null;
  function loadScript(src, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; s.remove(); reject(new Error("timeout")); } }, timeoutMs || 8000);
      s.src = src;
      s.onload = function () { if (!done) { done = true; clearTimeout(timer); window.Tesseract ? resolve() : reject(new Error("no global")); } };
      s.onerror = function () { if (!done) { done = true; clearTimeout(timer); s.remove(); reject(new Error("load fail")); } };
      document.head.appendChild(s);
    });
  }
  function load() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (loadPromise) return loadPromise;
    var chain = Promise.reject(new Error("start"));
    SETS.forEach(function (set) {
      chain = chain.catch(function () {
        return loadScript(set.script, 8000).then(function () { chosen = set; return window.Tesseract; });
      });
    });
    loadPromise = chain.catch(function (e) { loadPromise = null; throw new Error("OCR 组件加载失败（已尝试 " + SETS.length + " 个来源），请检查网络后重试。"); });
    return loadPromise;
  }
  function options(extra) {
    var set = chosen || SETS[0];
    var o = { workerPath: set.workerPath, corePath: set.corePath, langPath: set.langPath, gzip: set.gzip };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  // 识别失败(worker/core/语言包任一源挂)时换下一套来源重试
  function recognize(image, langs, extra) {
    return load().then(function (T) {
      var start = Math.max(0, SETS.indexOf(chosen));
      var order = SETS.slice(start).concat(SETS.slice(0, start));
      var chain = Promise.reject(new Error("start")), lastErr = null;
      order.forEach(function (set) {
        chain = chain.catch(function () {
          var o = { workerPath: set.workerPath, corePath: set.corePath, langPath: set.langPath, gzip: set.gzip };
          if (extra) for (var k in extra) o[k] = extra[k];
          return T.recognize(image, langs, o).then(function (r) { chosen = set; return r; },
            function (e) { lastErr = e; throw e; });
        });
      });
      return chain.catch(function () { throw lastErr || new Error("OCR 识别失败"); });
    });
  }
  function createWorker(langs, logger) {
    return load().then(function (T) {
      var start = Math.max(0, SETS.indexOf(chosen));
      var order = SETS.slice(start).concat(SETS.slice(0, start));
      var chain = Promise.reject(new Error("start")), lastErr = null;
      order.forEach(function (set) {
        chain = chain.catch(function () {
          var o = { workerPath: set.workerPath, corePath: set.corePath, langPath: set.langPath, gzip: set.gzip };
          if (logger) o.logger = logger;
          return Promise.resolve(T.createWorker(langs, 1, o)).then(function (w) { chosen = set; return w; },
            function (e) { lastErr = e; throw e; });
        });
      });
      return chain.catch(function () { throw lastErr || new Error("OCR 引擎启动失败"); });
    });
  }
  window.__ocrCdn = { load: load, options: options, recognize: recognize, createWorker: createWorker, sets: SETS,
    chosenName: function () { return chosen ? chosen.name : null; } };
})();
