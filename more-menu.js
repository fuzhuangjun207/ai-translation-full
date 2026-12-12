// Unified "更多" entry: collect floating buttons into one menu, keep bottom nav clear.
(function(){
  var LABELS=["天气","Pro 功能","学习","词典","通话翻译","Pro 视觉","登录","注册","AI 助手","启用朗读"];
  function collect(){
    var btns=[];
    document.querySelectorAll("button").forEach(function(b){
      var t=(b.textContent||"").trim();
      var st=getComputedStyle(b);
      if(st.position==="fixed" && LABELS.some(function(l){return t.indexOf(l)>=0;}) && b.id!=="moreBtn") btns.push(b);
    });
    return btns;
  }
  function init(){
    if(document.getElementById("moreBtn"))return;
    var btn=document.createElement("button");btn.id="moreBtn";btn.textContent="☰ 更多";
    btn.style.cssText="position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:9998;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:999px;padding:9px 16px;font-weight:600;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.35)";
    var menu=document.createElement("div");menu.id="moreMenu";
    menu.style.cssText="position:fixed;right:14px;bottom:calc(132px + env(safe-area-inset-bottom));z-index:9999;background:#111c30;border:1px solid #263650;border-radius:16px;padding:8px;display:none;min-width:180px;box-shadow:0 12px 32px rgba(0,0,0,.45)";
    document.body.appendChild(btn);document.body.appendChild(menu);
    function refresh(){
      var btns=collect();menu.innerHTML="";
      btns.forEach(function(b){
        b.style.display="none";
        var item=document.createElement("button");
        item.textContent=(b.textContent||"").trim();
        item.style.cssText="display:block;width:100%;text-align:left;background:none;border:0;color:#e2e8f0;padding:12px 14px;font-size:15px;border-radius:10px";
        item.onclick=function(){menu.style.display="none";b.style.display="";b.click();setTimeout(refresh,300);};
        menu.appendChild(item);
      });
      if(!btns.length)menu.innerHTML='<div style="color:#94a3b8;padding:12px">暂无更多功能</div>';
    }
    btn.onclick=function(){refresh();menu.style.display=menu.style.display==="none"?"block":"none";};
    document.addEventListener("click",function(e){if(!menu.contains(e.target)&&e.target!==btn)menu.style.display="none";});
    setInterval(refresh,2000);refresh();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(init,500);});
  else setTimeout(init,500);
})();
