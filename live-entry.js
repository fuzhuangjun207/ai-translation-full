// 直播实时翻译入口：收进「☰ 更多」，点击打开站内全屏面板（同站 realtime-subtitle/live.html）
// 网站是主入口；原生 IPA 只是 iOS 系统音频采集辅助组件，未真机验证前不冒充可用。
(function(){
  function init(){
    if(document.getElementById('liveTranslateBtn'))return;
    var btn=document.createElement('button');
    btn.id='liveTranslateBtn';btn.textContent='📺 直播实时翻译';
    // fixed 定位供 more-menu.js 收集进「更多」；more-menu 会隐藏它，不挡屏
    btn.style.cssText='position:fixed;right:14px;bottom:90px;z-index:9997;background:#1677ff;color:#fff;border:0;border-radius:999px;padding:10px 16px;font-weight:600';
    var panel=document.createElement('div');
    panel.id='liveTranslatePanel';
    panel.style.cssText='position:fixed;inset:0;z-index:10001;background:#eef4fb;display:none;flex-direction:column';
    panel.innerHTML='<div style="display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 14px 10px;background:#fff">'
      +'<button id="liveBack" style="border:0;background:#e6eef7;border-radius:999px;padding:8px 16px;font-size:15px">← 返回翻译</button>'
      +'<b style="font-size:17px">直播实时翻译</b></div>'
      +'<div style="padding:8px 14px;font-size:13px;color:#b45309;background:#fff8ec">麦克风模式：收直播外放声音实时识别翻译（网页可做）。'
      +'iPhone 系统音频模式：Safari 不能直接采集其他 App 声音，需原生辅助组件（ReplayKit 广播）采集后传回本页，'
      +'抖音/快手/B站真机验证 PENDING，未验证前不保证可用。</div>'
      +'<iframe id="liveFrame" title="直播实时翻译" allow="microphone" '
      +'style="flex:1;width:100%;border:0"></iframe>';
    document.body.appendChild(btn);document.body.appendChild(panel);
    btn.onclick=function(){
      var f=document.getElementById('liveFrame');
      if(!f.src)f.src='./realtime-subtitle/live.html';
      panel.style.display='flex';
    };
    panel.querySelector('#liveBack').onclick=function(){panel.style.display='none';};
    window.__liveTranslate={open:function(){btn.click();},close:function(){panel.style.display='none';}};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(init,400);});
  else setTimeout(init,400);
})();
