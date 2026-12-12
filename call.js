/* 软件内语音通话实时翻译：WebRTC + PeerJS 免费云信令
   普通电话声音系统不允许截取，此为软件内通话：双方打开同一链接即可。
   本地 Web Speech 识别 -> PeerJS data channel -> 对方端翻译成其语言显示双语字幕并可选朗读。 */
(function () {
  "use strict";
  var LANGS = [
    ["zh-CN", "中文"], ["en-US", "English"], ["ja-JP", "日本語"], ["ko-KR", "한국어"],
    ["fr-FR", "Français"], ["de-DE", "Deutsch"], ["es-ES", "Español"], ["ru-RU", "Русский"],
    ["pt-BR", "Português"], ["it-IT", "Italiano"], ["ar-SA", "العربية"], ["hi-IN", "हिन्दी"],
    ["th-TH", "ไทย"], ["vi-VN", "Tiếng Việt"], ["id-ID", "Bahasa Indonesia"]
  ];
  var peer = null, dataConn = null, mediaCall = null, localStream = null, recog = null;
  var myLang = localStorage.getItem("callMyLang") || "zh-CN";
  var speakOn = localStorage.getItem("callSpeak") !== "0";
  var inCall = false, muted = false, lastInterim = 0;

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function shortLang(l) { return l.split("-")[0]; }

  var btn = el("button",
    "display:none!important;position:fixed;right:14px;bottom:150px;z-index:9998;background:#0ea5e9;color:#fff;border:0;" +
    "border-radius:999px;padding:10px 14px;font-size:14px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.35)",
    "📞 通话翻译");
  btn.id = "callTranslateBtn";

  var panel = el("div",
    "position:fixed;inset:0;z-index:9999;background:#040812;color:#eef2ff;display:none;" +
    "flex-direction:column;padding:18px;box-sizing:border-box;font-family:-apple-system,sans-serif;overflow:auto");
  panel.id = "callTranslatePanel";

  var title = el("div", "font-size:22px;font-weight:800;margin-bottom:6px", "📞 通话实时翻译");
  var notice = el("div", "font-size:13px;color:#fbbf24;line-height:1.6;margin-bottom:12px",
    "说明：普通电话的声音系统不允许截取，没法直接翻译。这是软件内通话——你创建房间把链接发给对方，对方打开链接加入，双方就能边通话边看双语字幕。语音识别需 Chrome / Safari，并允许麦克风。");
  var status = el("div", "font-size:14px;color:#7dd3fc;margin:8px 0", "未连接");
  status.id = "callStatus";

  var row1 = el("div", "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0");
  var langSel = el("select", "font-size:16px;padding:10px;border-radius:10px;border:0");
  langSel.id = "callMyLang";
  LANGS.forEach(function (l) {
    var o = el("option", "", l[1]); o.value = l[0];
    if (l[0] === myLang) o.selected = true;
    langSel.appendChild(o);
  });
  langSel.onchange = function () {
    myLang = langSel.value;
    localStorage.setItem("callMyLang", myLang);
    if (inCall) startRecog();
  };
  var speakLabel = el("label", "font-size:14px;display:flex;gap:6px;align-items:center");
  var speakChk = el("input"); speakChk.type = "checkbox"; speakChk.checked = speakOn; speakChk.id = "callSpeakChk";
  speakChk.onchange = function () { speakOn = speakChk.checked; localStorage.setItem("callSpeak", speakOn ? "1" : "0"); };
  speakLabel.appendChild(speakChk);
  speakLabel.appendChild(document.createTextNode("译文朗读"));
  row1.appendChild(el("span", "font-size:14px", "我说："));
  row1.appendChild(langSel);
  row1.appendChild(speakLabel);

  function bigBtn(text, bg) {
    return el("button",
      "background:" + bg + ";color:#fff;border:0;border-radius:12px;padding:12px 16px;font-size:16px;font-weight:700", text);
  }
  var createBtn = bigBtn("创建房间", "#0284c7"); createBtn.id = "callCreateBtn";
  var copyBtn = bigBtn("复制邀请链接", "#334155"); copyBtn.id = "callCopyBtn"; copyBtn.style.display = "none";
  var roomInput = el("input", "font-size:16px;padding:12px;border-radius:12px;border:0;flex:1;min-width:140px");
  roomInput.placeholder = "输入房间号加入"; roomInput.id = "callRoomInput";
  var joinBtn = bigBtn("加入", "#059669"); joinBtn.id = "callJoinBtn";
  var muteBtn = bigBtn("静音", "#475569"); muteBtn.id = "callMuteBtn"; muteBtn.style.display = "none";
  var hangBtn = bigBtn("挂断", "#dc2626"); hangBtn.id = "callHangBtn"; hangBtn.style.display = "none";
  var closeBtn = bigBtn("关闭", "#1e293b"); closeBtn.id = "callCloseBtn";

  var row2 = el("div", "display:flex;gap:8px;flex-wrap:wrap;margin:8px 0");
  row2.appendChild(createBtn); row2.appendChild(copyBtn); row2.appendChild(muteBtn); row2.appendChild(hangBtn); row2.appendChild(closeBtn);
  var row3 = el("div", "display:flex;gap:8px;flex-wrap:wrap;margin:8px 0");
  row3.appendChild(roomInput); row3.appendChild(joinBtn);

  var roomInfo = el("div", "font-size:14px;color:#a5b4fc;word-break:break-all;margin:6px 0");
  roomInfo.id = "callRoomInfo";
  var subs = el("div", "flex:1;overflow:auto;margin-top:10px;display:flex;flex-direction:column;gap:10px");
  subs.id = "callSubtitles";
  var remoteAudio = el("audio"); remoteAudio.autoplay = true; remoteAudio.playsInline = true; remoteAudio.id = "callRemoteAudio";

  [title, notice, row1, row2, row3, status, roomInfo, subs, remoteAudio].forEach(function (n) { panel.appendChild(n); });

  function setStatus(s) { status.textContent = s; }
  function addSub(who, original, translated) {
    var card = el("div", "background:#151f33;border-radius:14px;padding:12px");
    card.appendChild(el("div", "font-size:12px;color:#94a3b8", who));
    if (translated) card.appendChild(el("div", "font-size:20px;font-weight:700;line-height:1.5", translated));
    card.appendChild(el("div", "font-size:15px;color:#cbd5e1;line-height:1.5", original));
    subs.appendChild(card);
    subs.scrollTop = subs.scrollHeight;
    return card;
  }

  function translate(text, from, to) {
    if (shortLang(from) === shortLang(to)) return Promise.resolve(text);
    var g = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + shortLang(from) +
      "&tl=" + shortLang(to) + "&dt=t&q=" + encodeURIComponent(text);
    return fetch(g).then(function (r) { return r.json(); }).then(function (j) {
      return (j[0] || []).map(function (s) { return s[0]; }).join("");
    }).catch(function () {
      var m = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) +
        "&langpair=" + shortLang(from) + "|" + shortLang(to);
      return fetch(m).then(function (r) { return r.json(); })
        .then(function (j) { return j.responseData.translatedText; });
    });
  }

  function speak(text, lang) {
    if (!speakOn || !text) return;
    try {
      if (window.TTSManager && window.TTSManager.speak) { window.TTSManager.speak(text, shortLang(lang)); return; }
    } catch (e) { /* fall through */ }
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      speechSynthesis.speak(u);
    } catch (e) { /* no TTS available */ }
  }

  function onRemoteText(msg) {
    if (!msg || msg.type !== "subtitle" || !msg.text) return;
    translate(msg.text, msg.lang || "en-US", myLang).then(function (tr) {
      addSub("对方", msg.text, tr);
      if (msg.final) speak(tr, myLang);
    }).catch(function () { addSub("对方（翻译失败）", msg.text, ""); });
  }

  function startRecog() {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) { setStatus("此浏览器不支持语音识别，请用 Chrome / Safari 打开；通话语音仍可用。"); return; }
    stopRecog();
    recog = new R();
    recog.lang = myLang;
    recog.continuous = true;
    recog.interimResults = true;
    recog.onresult = function (ev) {
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var res = ev.results[i];
        var text = res[0].transcript.trim();
        if (!text) continue;
        if (res.isFinal) {
          addSub("我", text, "");
          if (dataConn && dataConn.open) dataConn.send({ type: "subtitle", text: text, lang: myLang, final: true });
        } else if (Date.now() - lastInterim > 1200) {
          lastInterim = Date.now();
          if (dataConn && dataConn.open) dataConn.send({ type: "subtitle", text: text, lang: myLang, final: false });
        }
      }
    };
    recog.onend = function () { if (inCall && !muted) { try { recog.start(); } catch (e) {} } };
    recog.onerror = function (e) {
      if (e.error === "not-allowed") setStatus("麦克风/识别权限被拒绝，请在浏览器设置里允许。");
    };
    try { recog.start(); } catch (e) { /* already started */ }
  }
  function stopRecog() {
    if (recog) { var r = recog; recog = null; r.onend = null; try { r.stop(); } catch (e) {} }
  }

  function loadPeerJS() {
    if (window.Peer) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js";
      s.onload = resolve;
      s.onerror = function () {
        var s2 = document.createElement("script");
        s2.src = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
        s2.onload = resolve;
        s2.onerror = reject;
        document.head.appendChild(s2);
      };
      document.head.appendChild(s);
    });
  }

  function getMic() {
    return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  }

  function wireData(conn) {
    dataConn = conn;
    conn.on("data", onRemoteText);
    conn.on("open", function () { setStatus("已连接，开始说话吧"); });
    conn.on("close", function () { setStatus("对方已断开"); });
  }
  function wireCall(call) {
    mediaCall = call;
    call.on("stream", function (stream) {
      remoteAudio.srcObject = stream;
      remoteAudio.play().catch(function () {});
      setStatus("通话中 · 实时字幕翻译开启");
    });
    call.on("close", function () { setStatus("通话结束"); });
  }
  function setInCallUI(on) {
    inCall = on;
    muteBtn.style.display = on ? "" : "none";
    hangBtn.style.display = on ? "" : "none";
    createBtn.style.display = on ? "none" : "";
    joinBtn.style.display = on ? "none" : "";
  }

  function makePeer(id) {
    return loadPeerJS().then(function () {
      return new Promise(function (resolve, reject) {
        peer = id ? new Peer(id) : new Peer();
        peer.on("open", function (pid) { resolve(pid); });
        peer.on("error", function (err) { setStatus("连接出错：" + err.type); reject(err); });
        peer.on("connection", wireData);
        peer.on("call", function (call) {
          getMic().then(function (stream) {
            localStream = stream;
            call.answer(stream);
            wireCall(call);
            setInCallUI(true);
            startRecog();
          }).catch(function () { setStatus("需要允许麦克风才能通话"); });
        });
      });
    });
  }

  var inviteLink = "";
  createBtn.onclick = function () {
    setStatus("正在创建房间…");
    var room = "aitrans-" + Math.random().toString(36).slice(2, 8);
    makePeer(room).then(function (pid) {
      inviteLink = location.origin + location.pathname + "?call=" + encodeURIComponent(pid);
      roomInfo.textContent = "房间号：" + pid;
      copyBtn.style.display = "";
      setStatus("房间已创建，把邀请链接发给对方，等对方加入…");
      return getMic().then(function (stream) { localStream = stream; }).catch(function () {});
    }).catch(function () { setStatus("创建失败，检查网络后重试"); });
  };
  copyBtn.onclick = function () {
    var done = function () { setStatus("邀请链接已复制，发给对方打开即可"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inviteLink).then(done).catch(function () { prompt("复制邀请链接", inviteLink); });
    } else { prompt("复制邀请链接", inviteLink); }
  };
  joinBtn.onclick = function () {
    var room = roomInput.value.trim();
    if (!room) { setStatus("先输入房间号"); return; }
    setStatus("正在加入…");
    makePeer(null).then(function () {
      wireData(peer.connect(room, { reliable: true }));
      return getMic();
    }).then(function (stream) {
      localStream = stream;
      wireCall(peer.call(room, stream));
      setInCallUI(true);
      startRecog();
    }).catch(function () { setStatus("加入失败：检查房间号、网络，并允许麦克风"); });
  };
  muteBtn.onclick = function () {
    muted = !muted;
    if (localStream) localStream.getAudioTracks().forEach(function (t) { t.enabled = !muted; });
    muteBtn.textContent = muted ? "取消静音" : "静音";
    if (muted) stopRecog(); else if (inCall) startRecog();
  };
  hangBtn.onclick = function () {
    stopRecog();
    if (mediaCall) mediaCall.close();
    if (dataConn) dataConn.close();
    if (localStream) localStream.getTracks().forEach(function (t) { t.stop(); });
    if (peer) peer.destroy();
    peer = dataConn = mediaCall = localStream = null;
    setInCallUI(false);
    setStatus("已挂断");
  };
  closeBtn.onclick = function () { panel.style.display = "none"; };
  btn.onclick = function () { panel.style.display = "flex"; };

  function mount() {
    document.body.appendChild(btn);
    document.body.appendChild(panel);
    var q = new URLSearchParams(location.search).get("call");
    if (q) {
      panel.style.display = "flex";
      roomInput.value = q;
      setStatus("已填好房间号，选好你的语言，点「加入」开始通话");
    }
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);

  window.CallTranslate = { open: function () { panel.style.display = "flex"; }, _translate: translate };
})();
