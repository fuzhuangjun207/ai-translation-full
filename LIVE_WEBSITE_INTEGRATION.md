# 直播实时翻译集成进 AI 翻译网站（独立分支，未部署正式站）
基线 live-subtitle-mode 5c076eda（含 realtime 18c73e7、正式 v76 853ef74）
入口：主页「☰ 更多 → 📺 直播实时翻译」→ 站内全屏面板 iframe realtime-subtitle/live.html，可返回。
功能：麦克风实时识别、interim/final、自动断句、双语字幕、目标语言8种、字号/位置/背景/透明度、
暂停/继续/停止/清空、历史 localStorage 持久化、TXT/SRT 导出、翻译 Google主/MyMemory备超时重试取消。
Gemini：主站自带Key在 pro-ai/batch5（v76无key-store），直播页未静默复用Key耗额度，翻译走免费通道如实标注。
iPhone限制：Safari不能采集其他App系统音频；麦克风收外放=麦克风模式；原生辅助=ReplayKit广播扩展
（IPA探针已生成未签名），抖音/快手/B站真机PENDING，用户需手动开广播，未验证不保证。
测试：core12/12 live10/10 integration7/7 本地HTTP index/live 200。真机麦克风/系统音频PENDING。
正式 gh-pages/Workers 未改未部署；A方言保留候选36真实0；C现有功能脚本未删。
