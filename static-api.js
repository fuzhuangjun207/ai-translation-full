/* Static GitHub Pages edition: browser-local implementation of /api/actions.
   Translation: MyMemory free API, Google gtx fallback. Data: localStorage. */
(function () {
  /* --- Real-audio TTS: Baidu gettts direct MP3 (Google fallback) ---
     App expects {ok,audioBase64} and plays a blob: URL. Google TTS has
     no CORS header so fetch() cannot read it, but an <audio> element can
     play it cross-origin. synthesizeSpeech returns a tiny silent MP3 as
     placeholder and queues the real TTS URL; createObjectURL maps the
     resulting blob: URL to the TTS URL, and the media src setter swaps
     it in at play time. Queue order matches parallel segment synthesis. */
  var ttsQueue = [], ttsMap = {};
  var origCreateObjectURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function (blob) {
    var u = origCreateObjectURL(blob);
    if (ttsQueue.length && blob && /audio/.test(blob.type || "")) ttsMap[u] = ttsQueue.shift();
    return u;
  };
  try {
    var srcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    if (srcDesc && srcDesc.set) {
      Object.defineProperty(HTMLMediaElement.prototype, "src", {
        get: srcDesc.get,
        set: function (v) { var m = ttsMap[v]; if (m) { try { this.referrerPolicy = "no-referrer"; } catch (e) {} this.__ttsMeta = m; this.__ttsGen = (this.__ttsGen || 0) + 1; srcDesc.set.call(this, m.url); return; } if (typeof v === "string" && /gettts|translate_tts|dictvoice/.test(v)) { this.__ttsMeta = metaFromUrl(v); this.__ttsGen = (this.__ttsGen || 0) + 1; try { this.referrerPolicy = "no-referrer"; } catch (e) {} } else { this.__ttsMeta = null; } srcDesc.set.call(this, v); },
        configurable: true,
      });
    }
  } catch (e) {}
  var TTS_LANG = { zh: "zh-CN", yue: "yue", tl: "fil", he: "iw", jw: "jw", "zh-TW": "zh-TW" };
  /* Baidu TTS is reachable on China networks (Google is not).
     Verified 200 audio/mpeg for lan=zh/en/jp/kor; other lan values
     return 403, so unsupported languages fall back to Google. */
  var BAIDU_LAN = { zh: "zh", "zh-TW": "zh", yue: "zh", en: "en", ja: "jp", ko: "kor" };
  function ttsUrl(text, lang, speed) {
    var lan = BAIDU_LAN[lang || "en"];
    if (lan) {
      var spd = Math.min(9, Math.max(1, Math.round(3 * (speed || 100) / 100)));
      return "https://fanyi.baidu.com/gettts?lan=" + lan +
        "&text=" + encodeURIComponent(text.slice(0, 200)) +
        "&spd=" + spd + "&source=web";
    }
    var tl = TTS_LANG[lang] || lang || "en";
    var sp = Math.min(1, Math.max(0.24, (speed || 100) / 100));
    return "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" +
      encodeURIComponent(tl) + "&ttsspeed=" + sp + "&q=" + encodeURIComponent(text.slice(0, 200));
  }

  /* --- Playback reliability guardian ---
     Intermittent silence causes: Baidu TTS throttling/timeouts, play()
     AbortError when a new segment replaces src, async autoplay rejection,
     and no retry in the App path. Wrap play(): watchdog 4s, retry the
     primary URL twice (cache-busted), then Youdao (en) / Google, finally
     speechSynthesis. Generation counter makes interruption clean. */
  function ttsUrls(text, lang, speed) {
    var primary = ttsUrl(text, lang, speed);
    var urls = [primary, primary + (primary.indexOf("?") >= 0 ? "&" : "?") + "_r=1"];
    if ((lang || "en") === "en") urls.push("https://dict.youdao.com/dictvoice?audio=" + encodeURIComponent(text.slice(0, 200)) + "&type=2");
    var g = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" + encodeURIComponent(TTS_LANG[lang] || lang || "en") + "&q=" + encodeURIComponent(text.slice(0, 200));
    if (urls.indexOf(g) < 0) urls.push(g);
    return urls;
  }
  function makeMeta(text, lang, speed) { return { text: text, lang: lang || "en", speed: speed, urls: ttsUrls(text, lang, speed), url: ttsUrl(text, lang, speed) }; }
  function metaFromUrl(v) {
    try { var u = new URL(v); var text = u.searchParams.get("text") || u.searchParams.get("q") || u.searchParams.get("audio") || "";
      var lan = u.searchParams.get("lan") || u.searchParams.get("tl") || "en";
      var lang = { zh: "zh", en: "en", jp: "ja", kor: "ko" }[lan] || lan;
      var m = makeMeta(text, lang, 100); m.url = v; m.urls = [v].concat(m.urls.slice(1)); return m;
    } catch (e) { return { text: "", lang: "en", urls: [v], url: v }; }
  }
  function ttsToast(msg) {
    try { var d = document.getElementById("tts-toast"); if (!d) { d = document.createElement("div"); d.id = "tts-toast";
      d.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:110px;z-index:9999;background:rgba(15,23,42,.92);color:#fff;border-radius:999px;padding:8px 16px;font-size:14px";
      document.body.appendChild(d); } d.textContent = msg; d.style.display = "block";
      clearTimeout(d.__t); d.__t = setTimeout(function () { d.style.display = "none"; }, 2600); } catch (e) {}
  }
  function synthFallback(el, meta, gen) {
    ttsToast("朗读重试中…");
    if (!window.speechSynthesis || !meta.text) { el.dispatchEvent(new Event("ended")); return; }
    try { speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(meta.text);
      u.lang = { zh: "zh-CN", en: "en-US", ja: "ja-JP", ko: "ko-KR" }[meta.lang] || meta.lang;
      u.rate = Math.min(2, Math.max(0.5, (meta.speed || 100) / 100));
      var done = false;
      u.onstart = function () { if (gen === el.__ttsGen) el.dispatchEvent(new Event("playing")); };
      u.onend = u.onerror = function () { if (!done && gen === el.__ttsGen) { done = true; el.dispatchEvent(new Event("ended")); } };
      speechSynthesis.speak(u);
      setTimeout(function () { if (!done && gen === el.__ttsGen && !speechSynthesis.speaking) { done = true; ttsToast("朗读失败，请点「再听一遍」"); el.dispatchEvent(new Event("ended")); } }, 6000);
    } catch (e) { el.dispatchEvent(new Event("ended")); }
  }
  var origPlay = HTMLMediaElement.prototype.play;
  function attemptPlay(el, meta, gen, n) {
    return new Promise(function (resolve) {
      var settled = false;
      function cleanup() { el.removeEventListener("playing", onPlay); el.removeEventListener("error", onErr, true); clearTimeout(wd); }
      function onPlay() { if (gen !== el.__ttsGen || settled) return; settled = true; cleanup(); resolve(); }
      function fail() { if (settled) return; settled = true; cleanup();
        if (gen !== el.__ttsGen) { resolve(); return; }
        if (n < meta.urls.length - 1) { ttsToast("朗读重试中…");
          setTimeout(function () { if (gen !== el.__ttsGen) { resolve(); return; }
            try { el.pause(); } catch (e) {}
            srcDesc.set.call(el, meta.urls[n + 1]); try { el.load(); } catch (e) {}
            attemptPlay(el, meta, gen, n + 1).then(resolve); }, 350 * (n + 1));
        } else { synthFallback(el, meta, gen); resolve(); } }
      function onErr() { fail(); }
      el.addEventListener("playing", onPlay); el.addEventListener("error", onErr, true);
      var wd = setTimeout(function () { if (el.paused) fail(); }, 4000);
      try { el.referrerPolicy = "no-referrer"; el.preload = "auto"; } catch (e) {}
      var p; try { p = origPlay.call(el); } catch (e) { fail(); return; }
      if (p && p.catch) p.catch(function (e) {
        if (e && e.name === "AbortError" && gen !== el.__ttsGen) { settled = true; cleanup(); resolve(); }
        else fail(); });
    });
  }
  HTMLMediaElement.prototype.play = function () {
    var meta = this.__ttsMeta;
    if (!meta) return origPlay.call(this);
    if (window.speechSynthesis && speechSynthesis.speaking) speechSynthesis.cancel();
    var gen = this.__ttsGen || 0;
    return attemptPlay(this, meta, gen, 0);
  };
  var SILENT_MP3_B64 = "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMgAAAAAAAAAAAAAA//OEwAAAAAAAAAAAAEluZm8AAAAPAAAABwAAA2AAVVVVVVVVVVVVVVVVVVVxcXFxcXFxcXFxcXFxcY6Ojo6Ojo6Ojo6Ojo6Oqqqqqqqqqqqqqqqqqqqqx8fHx8fHx8fHx8fHx8fj4+Pj4+Pj4+Pj4+Pj4///////////////////AAAAAExhdmM2Mi4yOAAAAAAAAAAAAAAAACQEIAAAAAAAAANgmVDIXAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NExAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExFMAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKYAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";

  var PREFIX = "ai-translation-static-v1:";
  function load(key, fallback) {
    try { var v = localStorage.getItem(PREFIX + key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, value) { try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) {} }
  function nextId(key) { var n = load("seq:" + key, 0) + 1; save("seq:" + key, n); return n; }
  function now() { return new Date().toISOString(); }

  var MM = { zh: "zh-CN", "zh-TW": "zh-TW", yue: "zh-CN", tl: "tl", haw: "haw" };
  function mmLang(l) { return MM[l] || l; }
  function detectLang(text) {
    var t = text || "";
    if (/[\u3040-\u30ff]/.test(t)) return "ja";
    if (/[\uac00-\ud7af]/.test(t)) return "ko";
    if (/[\u4e00-\u9fff]/.test(t)) return "zh";
    if (/[\u0400-\u04ff]/.test(t)) return "ru";
    if (/[\u0600-\u06ff]/.test(t)) return "ar";
    if (/[\u0590-\u05ff]/.test(t)) return "he";
    if (/[\u0900-\u097f]/.test(t)) return "hi";
    if (/[\u0e00-\u0e7f]/.test(t)) return "th";
    if (/[\u0370-\u03ff]/.test(t)) return "el";
    return "en";
  }
  function chunks(text, max) {
    if (text.length <= max) return [text];
    var out = [], cur = "";
    text.split(/(?<=[。！？.!?…；;\n])\s*/).forEach(function (p) {
      if (!p) return;
      while (p.length > max) { if (cur) { out.push(cur); cur = ""; } out.push(p.slice(0, max)); p = p.slice(max); }
      if ((cur + p).length > max) { out.push(cur); cur = p; } else cur += p;
    });
    if (cur) out.push(cur);
    return out;
  }
  async function viaMyMemory(text, from, to) {
    var url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) +
      "&langpair=" + encodeURIComponent(mmLang(from) + "|" + mmLang(to));
    var r = await fetch(url); var j = await r.json();
    var t = j && j.responseData && j.responseData.translatedText;
    if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/.test(t)) throw new Error("mymemory unavailable");
    return t;
  }
  async function viaGoogle(text, from, to) {
    var url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" +
      encodeURIComponent(mmLang(from)) + "&tl=" + encodeURIComponent(mmLang(to)) +
      "&dt=t&q=" + encodeURIComponent(text);
    var r = await fetch(url); if (!r.ok) throw new Error("google unavailable");
    var j = await r.json();
    var t = (j[0] || []).map(function (s) { return s[0] || ""; }).join("");
    if (!t) throw new Error("google empty");
    return t;
  }
  async function translateText(text, from, to) {
    if (from === to) return text;
    // Glossary fixed terms first (whole-text match)
    var g = load("glossary", []).find(function (x) { return x.sourceTerm === text.trim(); });
    if (g) return g.targetTerm;
    var parts = chunks(text, 450), out = [];
    for (var i = 0; i < parts.length; i++) {
      try { out.push(await viaMyMemory(parts[i], from, to)); }
      catch (e) { out.push(await viaGoogle(parts[i], from, to)); }
    }
    return out.join("");
  }
  function resolveLangs(text, from, to) {
    var f = !from || from === "auto" ? detectLang(text) : from;
    var t = !to || to === "auto" ? (f === "zh" ? "en" : "zh") : to;
    return [f, t];
  }

  var DAILY = [
    ["serendipity","/ˌserənˈdɪpəti/","n. 意外发现珍宝的运气；机缘巧合","Meeting her was pure serendipity.","遇见她纯属机缘巧合。"],
    ["resilient","/rɪˈzɪliənt/","adj. 有韧性的；能迅速恢复的","Children are often very resilient.","孩子们往往很有韧性。"],
    ["vivid","/ˈvɪvɪd/","adj. 生动的；鲜明的","He gave a vivid description of the trip.","他生动地描述了这次旅行。"],
    ["essential","/ɪˈsenʃl/","adj. 必不可少的；本质的","Water is essential for life.","水是生命必不可少的。"],
    ["curious","/ˈkjʊəriəs/","adj. 好奇的；求知欲强的","She is curious about everything.","她对一切都充满好奇。"],
    ["efficient","/ɪˈfɪʃnt/","adj. 高效的；效率高的","This is a more efficient way to work.","这是更高效的工作方式。"],
    ["grateful","/ˈɡreɪtfl/","adj. 感激的；感谢的","I am grateful for your help.","我很感激你的帮助。"],
    ["journey","/ˈdʒɜːni/","n. 旅程；历程","Life is a long journey.","人生是一段漫长的旅程。"],
    ["precise","/prɪˈsaɪs/","adj. 精确的；准确的","Please give a precise answer.","请给出准确的回答。"],
    ["harmony","/ˈhɑːməni/","n. 和谐；融洽","They live in harmony with nature.","他们与自然和谐共处。"],
    ["ambition","/æmˈbɪʃn/","n. 雄心；抱负","Her ambition is to become a doctor.","她的抱负是成为一名医生。"],
    ["delicate","/ˈdelɪkət/","adj. 精致的；脆弱的","Handle this delicate glass carefully.","小心拿这个易碎的玻璃杯。"],
    ["persist","/pəˈsɪst/","v. 坚持；持续","If you persist, you will succeed.","只要坚持，你就会成功。"],
    ["brilliant","/ˈbrɪliənt/","adj. 杰出的；明亮的","That was a brilliant idea.","那是个绝妙的主意。"]
  ];

  var CATEGORIES = [
    ["history","翻译历史","保存过的原文与译文，含收藏标记"],
    ["vocab","生词本","收藏的单词、释义与掌握状态"],
    ["glossary","专业词库","自定义术语与固定译法"],
    ["chat","对话记录","双人对话翻译的原文与译文"],
    ["qualityFeedback","翻译质量反馈","对译文的准确/不准确等评价与备注"],
    ["feedback","意见反馈","你提交的建议与问题"],
    ["settings","设置","昵称、语速、语言、主题与隐私开关"],
    ["dailyWords","每日单词缓存","每日单词（按天缓存）"],
    ["subtitles","双语字幕记录","实时双语字幕的原文与译文（按场次）"],
    ["practice","口语陪练记录","口语陪练的对话与文字反馈（无发音评分）"],
    ["wordAnalyses","单词解析缓存","单词深度解析缓存（含词典/AI 来源标记）"]
  ];
  function catData(key) {
    if (key === "settings") return load("settings", {});
    if (key === "dailyWords") return load("dailyWords", {});
    if (key === "wordAnalyses") return load("wordAnalyses", {});
    return load(key, []);
  }
  function catCount(key) { var d = catData(key); return Array.isArray(d) ? d.length : Object.keys(d).length; }
  function catClear(key) {
    if (key === "settings" || key === "dailyWords" || key === "wordAnalyses") save(key, {});
    else save(key, []);
  }

  /* ---- browser-local Whisper STT (no server, no key) ---- */
  var isWeChat = /MicroMessenger/i.test(navigator.userAgent || "");
  function sttErrorMsg(e) {
    return isWeChat
      ? "微信内置浏览器不支持语音识别。请点右上角「···」→「在浏览器打开」，用系统浏览器打开本页并允许麦克风后再试；或先打字对话。"
      : "语音识别失败：" + ((e && e.message) || e) + "。请允许麦克风、换 Chrome/Safari 打开重试，或先打字。";
  }
  function sttToast(msg) {
    var el = document.getElementById("stt-toast");
    if (!el) {
      el = document.createElement("div"); el.id = "stt-toast";
      el.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:9999;background:rgba(15,23,42,.95);color:#e2e8f0;padding:10px 16px;border-radius:999px;font-size:14px;max-width:88vw;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.4)";
      document.body.appendChild(el);
    }
    el.textContent = msg; el.style.display = msg ? "block" : "none";
  }
  var whisperPipe = null;
  async function getWhisper() {
    if (whisperPipe) return whisperPipe;
    sttToast("首次语音识别需下载识别模型（约40MB），请稍候…");
    var mod = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2/dist/transformers.min.js");
    mod.env.allowLocalModels = false;
    whisperPipe = await mod.pipeline("automatic-speech-recognition", "Xenova/whisper-tiny", {
      dtype: "q8",
      progress_callback: function (p) {
        if (p && p.status === "progress" && p.file && /\.onnx$/.test(p.file))
          sttToast("下载语音模型 " + Math.round(p.progress || 0) + "%…");
      },
    });
    sttToast("正在识别…");
    return whisperPipe;
  }
  var WHISPER_LANG = { zh: "chinese", "zh-TW": "chinese", en: "english", ja: "japanese", ko: "korean", fr: "french", de: "german", es: "spanish", ru: "russian", ar: "arabic", hi: "hindi", th: "thai", it: "italian", pt: "portuguese", vi: "vietnamese", id: "indonesian" };
  async function transcribeBlob(audioBase64, mimeType, hintLangs) {
    var bin = atob(audioBase64 || "");
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = new AC();
    var audio = await ctx.decodeAudioData(bytes.buffer.slice(0));
    var len = Math.ceil(audio.duration * 16000);
    var off = new OfflineAudioContext(1, len, 16000);
    var src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start();
    var rendered = await off.startRendering();
    var pcm = rendered.getChannelData(0);
    try { ctx.close(); } catch (e) {}
    var pipe = await getWhisper();
    var opts = { task: "transcribe", chunk_length_s: 30 };
    var hints = (hintLangs || []).filter(Boolean);
    if (hints.length === 1 && WHISPER_LANG[hints[0]]) opts.language = WHISPER_LANG[hints[0]];
    var out = await pipe(pcm, opts);
    sttToast("");
    var text = ((out && out.text) || "").trim();
    return { text: text, language: detectLang(text) };
  }
  /* WeChat guidance: banner + rewrite generic STT error */
  if (isWeChat) {
    var showBanner = function () {
      if (document.getElementById("wechat-tip")) return;
      var b = document.createElement("div"); b.id = "wechat-tip";
      b.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:9998;background:#b45309;color:#fff;padding:10px 14px;font-size:14px;line-height:1.5;text-align:center";
      b.textContent = "微信里语音识别可能不可用：请点右上角「···」→「在浏览器打开」，并允许麦克风。打字翻译在微信里可正常用。";
      document.body.appendChild(b);
    };
    if (document.body) showBanner(); else document.addEventListener("DOMContentLoaded", showBanner);
    var rewrite = function () {
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      var n; while ((n = walker.nextNode())) {
        if (n.nodeValue && n.nodeValue.indexOf("录音转写暂时不可用") >= 0)
          n.nodeValue = "语音识别在微信里不可用。请点右上角「···」→「在浏览器打开」，用系统浏览器打开并允许麦克风后再试；或先打字对话。";
      }
    };
    document.addEventListener("DOMContentLoaded", function () {
      new MutationObserver(rewrite).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  }

  var actions = {
    translate: async function (a) {
      var lr = resolveLangs(a.text, a.from, a.to), from = lr[0], to = lr[1];
      var translation = await translateText(a.text, from, to);
      var sentences = [];
      if (a.sentenceBySentence) {
        var parts = a.text.split(/(?<=[。！？.!?…；;])\s*/).filter(Boolean);
        for (var i = 0; i < parts.length; i++)
          sentences.push({ source: parts[i], translation: await translateText(parts[i], from, to) });
      }
      return { translation: translation, sentences: sentences, fromLang: from, toLang: to };
    },
    enhance: async function () { throw new Error("静态版暂不支持 AI 润色/纠错（需服务端 AI），翻译功能可正常使用。"); },
    lookupWord: async function (a) {
      var word = a.word.trim(), cache = load("wordAnalyses", {});
      if (!a.refresh && cache[word.toLowerCase()]) return Object.assign({}, cache[word.toLowerCase()], { cached: true });
      var dict = null, phonetic = "", pos = "", defs = [], syn = [], ant = [];
      try {
        var r = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word));
        if (r.ok) {
          var j = await r.json(), e = j[0] || {};
          phonetic = e.phonetic || ((e.phonetics || []).find(function (p) { return p.text; }) || {}).text || "";
          (e.meanings || []).forEach(function (m) {
            if (!pos) pos = m.partOfSpeech || "";
            syn = syn.concat(m.synonyms || []); ant = ant.concat(m.antonyms || []);
            (m.definitions || []).slice(0, 3).forEach(function (d) {
              defs.push({ partOfSpeech: m.partOfSpeech || "", definition: d.definition || "", example: d.example || "" });
            });
          });
          if (defs.length) dict = { definitions: defs, synonyms: syn.slice(0, 10), antonyms: ant.slice(0, 10),
            sourceLabel: "Free Dictionary API (Wiktionary, CC BY-SA)", sourceUrl: "https://dictionaryapi.dev/" };
        }
      } catch (e) {}
      var zh = "";
      try { zh = await translateText(word, detectLang(word), "zh"); } catch (e) {}
      var result = { word: word, lang: detectLang(word), phonetic: phonetic, partOfSpeech: pos,
        sourceType: dict ? "dictionary" : "ai", cached: false, dictionary: dict,
        ai: { definitionsZh: zh ? [zh] : [], context: "", usage: "", examples: [], synonyms: syn.slice(0, 10), antonyms: ant.slice(0, 10) } };
      cache[word.toLowerCase()] = result; save("wordAnalyses", cache);
      return result;
    },
    ocrTranslate: async function (a) {
      if (!window.Tesseract) {
        await new Promise(function (res, rej) {
          var s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
          s.onload = res; s.onerror = function () { rej(new Error("OCR 组件加载失败，请检查网络后重试。")); };
          document.head.appendChild(s);
        });
      }
      var dataUrl = "data:" + (a.mimeType || "image/jpeg") + ";base64," + a.dataBase64;
      var out = await window.Tesseract.recognize(dataUrl, "chi_sim+eng");
      var text = ((out && out.data && out.data.text) || "").trim();
      if (!text) return { detectedLang: "en", segments: [], fullSource: "", fullTranslation: "" };
      var from = detectLang(text), to = a.to || "zh";
      var lines = text.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
      var segments = [];
      for (var i = 0; i < lines.length; i++)
        segments.push({ source: lines[i], translation: from === to ? lines[i] : await translateText(lines[i], from, to) });
      return { detectedLang: from, segments: segments, fullSource: text,
        fullTranslation: segments.map(function (s) { return s.translation; }).join("\n") };
    },
    saveTranslation: async function (a) {
      var items = load("history", []);
      var item = { id: nextId("history"), sourceText: a.sourceText, translatedText: a.translatedText,
        fromLang: a.fromLang, toLang: a.toLang, kind: a.kind || "text", favorite: false, createdAt: now() };
      items.unshift(item); save("history", items); return { id: item.id };
    },
    listHistory: async function (a) {
      var items = load("history", []);
      if (a.favoritesOnly) items = items.filter(function (x) { return x.favorite; });
      if (a.query) items = items.filter(function (x) { return (x.sourceText + x.translatedText).indexOf(a.query) >= 0; });
      if (a.lang) items = items.filter(function (x) { return x.fromLang === a.lang || x.toLang === a.lang; });
      if (a.sinceMs) items = items.filter(function (x) { return Date.parse(x.createdAt) >= a.sinceMs; });
      return { items: items };
    },
    toggleFavorite: async function (a) {
      var items = load("history", []), it = items.find(function (x) { return x.id === a.id; });
      if (it) { it.favorite = !it.favorite; save("history", items); }
      return { favorite: it ? it.favorite : false };
    },
    deleteHistory: async function (a) { save("history", load("history", []).filter(function (x) { return x.id !== a.id; })); return { ok: true }; },
    clearHistory: async function () { save("history", []); return { ok: true }; },
    listMessages: async function () { return { messages: load("chat", []) }; },
    sendMessage: async function (a) {
      var from = a.speaker === "me" ? (a.myLang || "zh") : (a.theirLang || "en");
      var to = a.speaker === "me" ? (a.theirLang || "en") : (a.myLang || "zh");
      var msg = { id: nextId("chat"), speaker: a.speaker, sourceText: a.text,
        translatedText: await translateText(a.text, from, to), fromLang: from, toLang: to, createdAt: now() };
      var items = load("chat", []); items.push(msg); save("chat", items);
      return { message: msg };
    },
    sendMessageAuto: async function (a) {
      var my = a.myLang || "zh", their = a.theirLang || "en";
      var detected = detectLang(a.text);
      var isMe = detected === my || (detected === "zh" && (my === "zh" || my === "zh-TW"));
      var from = isMe ? my : detected, to = isMe ? their : my;
      var msg = { id: nextId("chat"), speaker: isMe ? "me" : "them", sourceText: a.text,
        translatedText: await translateText(a.text, from, to), fromLang: from, toLang: to, createdAt: now() };
      var items = load("chat", []); items.push(msg); save("chat", items);
      return { message: msg, detectedLang: from };
    },
    transcribeTranslateMessage: async function (a) {
      try {
        var t = await transcribeBlob(a.audioBase64, a.mimeType, [a.myLang, a.theirLang]);
        if (!t.text) return { ok: false, error: "empty", transcript: "", message: null, detectedLang: null };
        var r = await actions.sendMessageAuto({ text: t.text, myLang: a.myLang, theirLang: a.theirLang });
        return { ok: true, error: "", transcript: t.text, message: r.message, detectedLang: r.detectedLang };
      } catch (e) {
        return { ok: false, error: sttErrorMsg(e), transcript: "", message: null, detectedLang: null };
      }
    },
    saveMessage: async function (a) {
      var msg = { id: nextId("chat"), speaker: a.speaker, sourceText: a.sourceText, translatedText: a.translatedText,
        fromLang: a.fromLang, toLang: a.toLang, createdAt: now() };
      var items = load("chat", []); items.push(msg); save("chat", items);
      return { message: msg };
    },
    transcribeAudio: async function (a) {
      try {
        var t = await transcribeBlob(a.audioBase64, a.mimeType, a.hintLangs || []);
        return { ok: !!t.text, text: t.text, language: t.language, error: t.text ? "" : "empty" };
      } catch (e) {
        return { ok: false, text: "", language: "", error: sttErrorMsg(e) };
      }
    },
    synthesizeSpeech: async function (a) {
      var text = (a && a.text || "").trim();
      if (!text) return { ok: false, audioBase64: "", mimeType: "", error: "empty text" };
      var meta = makeMeta(text, a.lang, a.speed); ttsQueue.push(meta);
      try { var pre = new Audio(); pre.referrerPolicy = "no-referrer"; pre.preload = "auto"; pre.src = meta.url; pre.load(); } catch (e) {}
      return { ok: true, audioBase64: SILENT_MP3_B64, mimeType: "audio/mpeg", error: "" };
    },
    clearMessages: async function () { save("chat", []); return { ok: true }; },
    listVocab: async function () { return { items: load("vocab", []) }; },
    addVocab: async function (a) {
      var items = load("vocab", []);
      var ex = items.find(function (x) { return x.word.toLowerCase() === a.word.toLowerCase(); });
      if (ex) return { id: ex.id, existed: true };
      var item = { id: nextId("vocab"), word: a.word, lang: a.lang || "en", phonetic: a.phonetic || "",
        meaning: a.meaning || "", example: a.example || "", mastered: false, sourceType: a.sourceType || "",
        sourceLabel: a.sourceLabel || "", sourceUrl: a.sourceUrl || "", analysisSnapshot: a.analysisSnapshot || "", createdAt: now() };
      items.unshift(item); save("vocab", items); return { id: item.id, existed: false };
    },
    toggleMastered: async function (a) {
      var items = load("vocab", []), it = items.find(function (x) { return x.id === a.id; });
      if (it) { it.mastered = !it.mastered; save("vocab", items); }
      return { mastered: it ? it.mastered : false };
    },
    deleteVocab: async function (a) { save("vocab", load("vocab", []).filter(function (x) { return x.id !== a.id; })); return { ok: true }; },
    dailyWord: async function (a) {
      var cache = load("dailyWords", {});
      if (cache[a.dateKey]) return cache[a.dateKey];
      var seed = a.dateKey.split("-").reduce(function (s, x) { return s + Number(x); }, 0);
      var w = DAILY[seed % DAILY.length];
      var item = { word: w[0], phonetic: w[1], meaning: w[2], example: w[3], exampleTranslation: w[4] };
      cache[a.dateKey] = item; save("dailyWords", cache); return item;
    },
    listGlossary: async function () { return { items: load("glossary", []) }; },
    addGlossary: async function (a) {
      var items = load("glossary", []);
      var item = { id: nextId("glossary"), sourceTerm: a.sourceTerm, targetTerm: a.targetTerm, note: a.note || "", createdAt: now() };
      items.unshift(item); save("glossary", items); return { id: item.id };
    },
    deleteGlossary: async function (a) { save("glossary", load("glossary", []).filter(function (x) { return x.id !== a.id; })); return { ok: true }; },
    submitQualityFeedback: async function (a) {
      var items = load("qualityFeedback", []);
      var ex = items.find(function (x) { return x.sourceText === a.sourceText && x.translatedText === a.translatedText; });
      if (ex) { ex.rating = a.rating; ex.note = a.note || ""; ex.updatedAt = now(); save("qualityFeedback", items); return { feedback: ex, created: false }; }
      var item = { feedbackId: nextId("qualityFeedback"), translationId: a.translationId || null, sourceText: a.sourceText,
        translatedText: a.translatedText, fromLang: a.fromLang, toLang: a.toLang, scene: a.scene || "daily",
        style: a.style || "natural", rating: a.rating, note: a.note || "", createdAt: now(), updatedAt: now() };
      items.unshift(item); save("qualityFeedback", items); return { feedback: item, created: true };
    },
    getQualityFeedback: async function (a) {
      var ex = load("qualityFeedback", []).find(function (x) { return x.sourceText === a.sourceText && x.translatedText === a.translatedText; });
      return { feedback: ex || null };
    },
    listQualityFeedback: async function () { return { items: load("qualityFeedback", []) }; },
    deleteQualityFeedback: async function (a) {
      save("qualityFeedback", load("qualityFeedback", []).filter(function (x) { return x.feedbackId !== a.feedbackId; })); return { ok: true };
    },
    getSettings: async function () { return { settings: load("settings", {}) }; },
    setSetting: async function (a) { var s = load("settings", {}); s[a.key] = a.value; save("settings", s); return { ok: true }; },
    submitFeedback: async function (a) {
      var items = load("feedback", []);
      items.unshift({ id: nextId("feedback"), category: a.category || "建议", content: a.content, contact: a.contact || "", createdAt: now() });
      save("feedback", items); return { ok: true };
    },
    listFeedback: async function () {
      return { items: load("feedback", []).map(function (x) { return { id: x.id, category: x.category, content: x.content, createdAt: x.createdAt }; }) };
    },
    stats: async function () {
      var h = load("history", []), v = load("vocab", []);
      return { translations: h.length, favorites: h.filter(function (x) { return x.favorite; }).length,
        vocab: v.length, mastered: v.filter(function (x) { return x.mastered; }).length,
        glossary: load("glossary", []).length, messages: load("chat", []).length,
        qualityFeedback: load("qualityFeedback", []).length,
        subtitleSessions: load("subtitles", []).length, practiceSessions: load("practice", []).length };
    },
    createSubtitleSession: async function (a) {
      var items = load("subtitles", []);
      var s = { id: nextId("subtitles"), fromLang: a.fromLang, toLang: a.toLang, createdAt: now(), lines: [] };
      items.unshift(s); save("subtitles", items); return { id: s.id };
    },
    addSubtitleLine: async function (a) {
      var items = load("subtitles", []), s = items.find(function (x) { return x.id === a.sessionId; });
      var line = { id: nextId("subtitleLines"), sourceText: a.sourceText, translatedText: a.translatedText || "",
        status: a.status || "done", offsetMs: a.offsetMs || 0 };
      if (s) { s.lines.push(line); save("subtitles", items); }
      return { id: line.id };
    },
    updateSubtitleLine: async function (a) {
      var items = load("subtitles", []);
      items.forEach(function (s) { s.lines.forEach(function (l) { if (l.id === a.id) l.translatedText = a.translatedText; }); });
      save("subtitles", items); return { ok: true };
    },
    listSubtitleSessions: async function () {
      return { items: load("subtitles", []).map(function (s) {
        return { id: s.id, fromLang: s.fromLang, toLang: s.toLang, lineCount: s.lines.length, createdAt: s.createdAt }; }) };
    },
    getSubtitleSession: async function (a) {
      var s = load("subtitles", []).find(function (x) { return x.id === a.id; });
      return { session: s || null };
    },
    deleteSubtitleSession: async function (a) {
      save("subtitles", load("subtitles", []).filter(function (x) { return x.id !== a.id; })); return { ok: true };
    },
    practiceTurn: async function () { throw new Error("静态版暂不支持 AI 口语陪练（需服务端 AI）。"); },
    createPracticeSession: async function (a) {
      var items = load("practice", []);
      var s = { id: nextId("practice"), topic: a.topic, lang: a.lang || "en", level: a.level || "beginner", createdAt: now(), turns: [] };
      items.unshift(s); save("practice", items); return { id: s.id };
    },
    appendPracticeTurns: async function (a) {
      var items = load("practice", []), s = items.find(function (x) { return x.id === a.sessionId; });
      if (s) a.turns.forEach(function (t) {
        s.turns.push({ id: nextId("practiceTurns"), role: t.role, text: t.text, correction: t.correction || "", explanation: t.explanation || "" });
      });
      save("practice", items); return { ok: true };
    },
    listPracticeSessions: async function () {
      return { items: load("practice", []).map(function (s) {
        return { id: s.id, topic: s.topic, lang: s.lang, level: s.level, turnCount: s.turns.length, createdAt: s.createdAt }; }) };
    },
    getPracticeSession: async function (a) {
      var s = load("practice", []).find(function (x) { return x.id === a.id; });
      return { session: s || null };
    },
    deletePracticeSession: async function (a) {
      save("practice", load("practice", []).filter(function (x) { return x.id !== a.id; })); return { ok: true };
    },
    dataSummary: async function () {
      return { categories: CATEGORIES.map(function (c) {
        return { key: c[0], label: c[1], description: c[2], count: catCount(c[0]) }; }) };
    },
    exportData: async function () {
      var data = {}, counts = {};
      CATEGORIES.forEach(function (c) { data[c[0]] = catData(c[0]); counts[c[0]] = catCount(c[0]); });
      return { json: JSON.stringify({ exportedAt: now(), version: 2, counts: counts,
        history: data.history, vocab: data.vocab, glossary: data.glossary, settings: data.settings, data: data }, null, 2),
        counts: counts };
    },
    deleteDataCategory: async function (a) {
      var n = catCount(a.category); catClear(a.category); return { ok: true, deleted: n };
    },
    clearAllData: async function () {
      var deleted = {};
      CATEGORIES.forEach(function (c) { deleted[c[0]] = catCount(c[0]); catClear(c[0]); });
      return { ok: true, deleted: deleted };
    }
  };

  var origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (url.indexOf("/api/actions") >= 0) {
      try {
        var body = JSON.parse((init && init.body) || "{}");
        var fn = actions[body.action];
        if (!fn) throw new Error("未知操作: " + body.action);
        var result = await fn(body.args || {});
        return new Response(JSON.stringify({ result: result }), { status: 200, headers: { "Content-Type": "application/json" } });
      } catch (e) {
        return new Response(JSON.stringify({ error: (e && e.message) || "请求失败" }),
          { status: 500, headers: { "Content-Type": "application/json" } });
      }
    }
    return origFetch(input, init);
  };
  /* Unified TTS manager: compliant user-gesture initialization (no fake
     silent-play unlock claims), queue, mutex, segmented playback,
     diagnostics log without storing full private text. */
  var ttsLog = load("tts-log", []);
  function logTts(event, detail) {
    ttsLog.push({ t: Date.now(), event: event, detail: detail || {} });
    if (ttsLog.length > 100) ttsLog = ttsLog.slice(-100);
    save("tts-log", ttsLog);
  }
  var TTS = {
    unlocked: false, rate: 1, voice: "", queue: [], playing: false,
    audio: null, ctx: null, listeners: {},
    on: function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
    emit: function (ev, data) { (this.listeners[ev] || []).forEach(function (f) { try { f(data); } catch (e) {} }); logTts(ev, data); },
    initFromGesture: function () {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC && !this.ctx) this.ctx = new AC();
        if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
        if (!this.audio) { this.audio = new Audio(); this.audio.preload = "auto"; this.audio.referrerPolicy = "no-referrer"; }
        this.unlocked = true; try { localStorage.setItem(PREFIX + "tts-unlocked", "1"); } catch (e) {}
        this.emit("unlocked", { ctxState: this.ctx ? this.ctx.state : "none" });
        var b = document.getElementById("tts-enable-btn"); if (b) b.remove();
      } catch (e) { this.emit("unlock-error", { msg: String(e && e.message || e) }); }
    },
    speak: function (text, lang) {
      var segs = chunks(String(text || "").trim(), 90).filter(Boolean);
      segs.forEach(function (s) { TTS.queue.push({ text: s, lang: lang || "en" }); });
      this.emit("queued", { segments: segs.length, len: String(text || "").length, lang: lang });
      this.pump();
    },
    pump: function () {
      if (this.playing || !this.queue.length) return;
      var item = this.queue.shift(); this.playing = true;
      if (!this.audio) { this.audio = new Audio(); this.audio.referrerPolicy = "no-referrer"; }
      var self = this;
      this.audio.onplaying = function () { self.emit("playing", { lang: item.lang, len: item.text.length }); };
      this.audio.onended = function () { self.playing = false; self.emit("ended", {}); self.pump(); };
      this.audio.onerror = function () { self.emit("error-retrying", { code: self.audio.error && self.audio.error.code }); };
      this.audio.src = ttsUrl(item.text, item.lang, Math.round(this.rate * 100));
      var p = this.audio.play();
      if (p) p.catch(function (e) { self.playing = false; self.emit("play-rejected", { name: e && e.name }); });
    },
    stop: function () { this.queue = []; this.playing = false; if (this.audio) this.audio.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); this.emit("stopped", {}); },
    pause: function () { if (this.audio) this.audio.pause(); },
    resume: function () { if (this.audio) this.audio.play(); },
    setRate: function (r) { this.rate = Math.min(2, Math.max(0.5, r || 1)); if (this.audio) this.audio.playbackRate = this.rate; },
    setVoice: function (v) { this.voice = v || ""; },
    getVoices: function () { return (window.speechSynthesis ? speechSynthesis.getVoices() : []).map(function (v) { return { name: v.name, lang: v.lang }; }); },
    getStatus: function () { return { unlocked: this.unlocked, playing: this.playing, queued: this.queue.length, rate: this.rate, voice: this.voice, log: ttsLog.slice(-20) }; }
  };
  window.TTSManager = TTS;
  document.addEventListener("pointerdown", function () { TTS.initFromGesture(); }, { capture: true });
  window.addEventListener("pagehide", function () { TTS.stop(); });
  if (/iPhone|iPad/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent)) {
    document.addEventListener("DOMContentLoaded", function () {
      if (document.getElementById("tts-enable-btn")) return; try { if (localStorage.getItem(PREFIX + "tts-unlocked")) return; } catch (e) {}
      var b = document.createElement("button");
      b.id = "tts-enable-btn"; b.textContent = "🔊 启用朗读";
      b.style.cssText = "position:fixed;right:14px;bottom:96px;z-index:9999;background:#0ea5e9;color:#fff;border:0;border-radius:999px;padding:10px 16px;font-size:15px;box-shadow:0 4px 16px rgba(0,0,0,.35)";
      b.onclick = function () { TTS.initFromGesture(); TTS.speak("朗读已启用", "zh"); };
      document.body.appendChild(b);
    });
  }
})();
