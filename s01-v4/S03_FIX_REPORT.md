# S03 修复报告 — bug9/4/5/6/7 修复，bug1/3/8 记录不修

> 分支：`s02-fix`（基线 `a550eb0`，v81）；修复后版本 bump 至 **v82**。
> 约束执行：**未改 gh-pages、未部署**；仅 `s01-v4/source` 源码 + `tests/s03-e2e.cjs` 回归 + 本报告/结果 JSON。
> bug 编号为 S03 审计 `s03-e2e-result.json` 的 9 项顺序（1 首页外网错误、2 构建徽标占位符、
> 3 SW 刷新 pageerror、4 纯空格旧译文残留、5 交换无提示、6 版本号不一致、
> 7 目标语言不持久、8 body 横向溢出、9 主题选择器消失）。

## 已修复（5 项，均已转 e2e 硬断言）

### bug9 主题选择器消失 — `source/themes.js`
- 根因：`inject()` 用「包含『外观模式』」宽松匹配，误中功能指南
  （`#featureGuideCard` 折叠 DETAILS 里的「外观模式 / 语速 / 发音人」行），
  选择器被注入隐藏处；且因 `#themePicker` 已存在永不重注入。
- 修复：只认设置页中**可见、文本恰为「外观模式」**的标签，排除
  `#featureGuideCard/details/.fg-item` 内部元素；已误注入隐藏处的旧选择器
  会被移除并在正确卡片重注入（自愈）；说明文案防重复注入。
- 回归：先开设置中心再进「我的→设置」，断言选择器可见且不在功能指南内（两处场景）。

### bug4 纯空格旧译文残留 — `source/assets/index-ByxmakCm.js` + 回归口径修正
- 复核根因：译文卡本身在纯空格时已清空并回到「译文会显示在这里」占位；
  e2e 全页搜索到的「你好」实际来自首页「最近使用」历史项（hello→你好，
  `review-opt.js`），属正常历史展示，不是译文残留。
- 仍存在的真实残留已修：纯空格时字数显示「3 字」→ 计为 **0 字**；
  纯空格时不再显示原文「复制」按钮。
- 回归：断言范围收紧到译文卡 `section[aria-label="译文"]`（占位存在、无旧译文）
  + 纯空格 0 字，避免再把历史项误报为残留。

### bug5 交换语言无提示 — `source/assets/index-ByxmakCm.js`
- 原逻辑：无译文且任一侧为「自动检测」时点交换静默无反应。
- 修复：有译文照旧反向填入；两侧均为具体语言照旧互换；
  源=自动检测、目标为具体语言时，交换为「该语言 → 我的语言」
  （如自动检测/日语 → 日语/中文）；目标=自动检测、源为具体语言时交换为
  「自动检测 → 该语言」；两边都是自动检测（或目标与我的语言相同）时
  给出明确文字提示，不再静默。
- 回归：断言自动检测/日语交换为日语/中文；全新上下文断言两边自动检测时提示出现。

### bug6 版本号文案不一致 — `source/p0-upgrade.js`、`source/batch14.js`、`source/batch12.js`
- 设置中心「关于软件」写死「版本 v76」→ 改读 `window.__BUILD__.version`
  （与首页徽标同源）；关于页 `VERSION="76"` 写死 → 改从自身脚本
  `?v=` 参数读取（与 `index.html` 缓存版本号同源），以后 bump 不再漂移。
- 附带同类文案：功能指南「外观主题 8 套配色」与实测 7 套不符 → 改为 7 套。
- 回归：断言设置中心版本文案与首页徽标一致（本轮均为 v82）、指南为 7 套。

### bug7 目标语言刷新不持久 — `source/assets/index-ByxmakCm.js`
- 目标语言状态原为每次加载重置「自动检测」。修复：初始化时从
  `localStorage["translate-to-lang"]` 读取（校验为 auto 或语言表内代码，
  非法值回退 auto），变更时写入（含交换产生的目标语言）。
- 回归：主流程刷新前后目标语言一致；全新上下文选日语后刷新仍为日语。

### 版本 bump
- `index.html` 全部 `?v=81→82`、内联 SW 版本与构建徽标 v82；`sw.js` CACHE/VERSION 82。
  （徽标 SHA 仍为 `__BUILD_SHA__` 占位，属 bug2，见下。）

## 记录不修（按任务要求）

- **bug1 首页 console/外网请求错误**：Tesseract CDN 7 源在本测试环境全部
  `ERR_FAILED`（环境外网受限因素明显）。本轮不改 OCR 引擎加载策略；
  换可达网络后须复测再定性。e2e 继续记录，不判失败。
- **bug3 SW 接管后刷新 pageerror**：刷新后 7 个 `SyntaxError: Unexpected token '<'`，
  疑似 SW fetch 对跨域 CDN script 请求失败时回退返回 HTML（`sw.js` 未限定同源）。
  本轮按要求不改 SW 逻辑；后续修复方向为 fetch 处理限定同源/脚本请求不回退 HTML，
  须单独验证离线壳行为后再动。e2e 继续记录，不判失败。
- **bug8 body scrollWidth 超出移动视口**：`bodySW=488 > innerWidth=390`，
  但文档层 `docSW=390` 无横向滚动、输入框完整落在视口内，疑内部元素溢出
  被 zoom/overflow 掩盖。本轮不做布局排查；后续需定位溢出元素后单独修。
  e2e 继续记录，不判失败。
- **bug2 构建徽标 `__BUILD_SHA__` 占位符**：不在本轮修复/记录清单内，
  维持现状（部署同步时盖章的预期行为未在本轮验证），e2e 继续记录。

## 验证

- `s03-e2e.cjs`（Playwright/Chromium，390×844，翻译接口 mock）：
  **61/61 PASS，exit=0**；剩余记录 BUG 4 项 = 原 bug1/2/3/8。
  结果文件 `s03-e2e-result.json`。
- 既有回归抽跑全 PASS：assets-scan、d4-static-scan、s01-v4-regression(19/19)、
  s02-fallback-consent(41/41)、smoke、s02-browser(9/9)。
- 未验证：真机（iPhone）主题/语言持久与交换提示、真实外网翻译与 OCR CDN 可达性；
  不得据此宣布真机验收通过。未部署，线上仍为旧版本。

---

# S03 第三轮 — bug1+bug3 修复（v83）

> 基线 `62340f1`（v82）；本轮 bump 至 **v83**。约束执行：**未改 gh-pages、未部署**；
> 仅 `s01-v4/source` + `tests/s03-e2e.cjs` 硬断言化 + 新增专项 `tests/s03-sw-ocr.cjs` + 结果 JSON。

## bug1 Tesseract CDN 7 源失败 — 根因与修复

- **URL 本身无误**：6 个唯一脚本 URL（npmmirror/staticfile/bootcdn/fastly/gcore/jsdelivr）
  及 worker/core/语言包抽查，curl（经环境代理）全部 HTTP 200、JS MIME、带 CORS 头
  （statically 语言包 301 跳转正常）。测试环境 7 源全 `ERR_FAILED` 是因为 Playwright
  Chromium 未继承环境代理、直连外网被拦，属环境因素，不是源失效；真机网络仍须复测。
- **应用侧真 bug**：`batch4.js` 首页 `requestIdleCallback` 预热 `worker()`，用户没用 OCR
  也请求 7 个 CDN 源（ghproxy 与 fastly 同脚本 URL 还重复试一次），失败刷 7 条 console
  错误且被静默吞掉；`workerP` 缓存了 rejected Promise，失败后不刷新页面永远无法重试。
- 修复：去掉首页 idle 预加载与打开面板预加载，选图/点识别时才懒加载；`workerP` 失败
  即清零可重试；文件 input 清空 value，失败后重选同一张图可重试。
- `ocr-cdn.js`：脚本先 `fetch` 校验状态/MIME/首字符再 blob 注入——CDN/代理返回 HTML
  错误页时记为该源失败并换源，不再把 HTML 当 JS 执行；同 URL 去重（7 源→6 次尝试）；
  全失败抛 `OCR_CDN_ALL_FAILED`，消息含逐源原因（网络失败/超时/HTTP/HTML）+
  「检查网络或换网络后重试；备用：配置自带 Key 走视觉 OCR，或改用拍照识物」，
  且不缓存失败 Promise，再次调用真重试。`batch3` 不再吞掉该消息。
  createWorker 全源失败同样给出重试/备用提示。

## bug3 SW 刷新 `SyntaxError: Unexpected token '<'` — 根因与修复

- **根因定位（复现确认）**：旧 `sw.js` fetch 未限同源，跨域 CDN `.js` 命中 code 分支；
  网络失败时 `.catch(() => caches.match(req) || caches.match("./"))` 把离线壳
  `index.html` 以 200 返回给 script 请求，浏览器当 JS 执行 → 每源一个
  `SyntaxError: Unexpected token '<'`（复现：首载 7 个 ERR_FAILED，SW 接管后刷新
  7 个 SyntaxError、0 个 requestfailed）。另：同源脚本被 SPA 回退成 HTML 200 时旧版
  还会把 HTML 缓存进脚本 URL（缓存毒化）；`index.html` 的 `refreshOnce` 删全部缓存，
  把新版离线壳也删掉；旧版无预缓存，离线壳靠偶然访问。
- 修复（`sw.js` v83）：fetch **只拦截同源 GET**，跨域一律放行（CDN 失败如实
  onerror，多源换源逻辑才成立）；navigate 网络优先、失败/非 HTML 才回退离线壳；
  同源 js/css 网络优先 + MIME 校验，返回 HTML/非 2xx 时用缓存精确副本、没有就
  502 纯文本（走 onerror 非 SyntaxError）且**不缓存 HTML**；其他同源资源缓存优先，
  HTML 冒充图片等同样拦为 502。install 预缓存离线壳 43 项（index/主包/全部 batch
  脚本/css/manifest/图标，`allSettled` 单文件失败不拖垮安装，code 类校验 MIME）；
  activate 只清旧版缓存并通知页面（去掉与页面刷新重复的 `client.navigate`）。
- `index.html`：`refreshOnce` 不再删全部缓存（activate 已清旧版），保留 v83 离线壳；
  全部 `?v=82→83`、徽标/内联 SW 版本 v83（batch14/p0-upgrade 兜底值同步）。

## 验证

- 新增专项 `tests/s03-sw-ocr.cjs`：**29/29 PASS**（`s03-sw-ocr-result.json`）——
  首页/刷新 0 个 Tesseract 请求、0 pageerror；SW 仅 v83 缓存、离线壳 43 项；
  同源 script HTML 回退被拦 502、不毒化缓存、走 onerror；OCR 多源失败（首源 HTML
  + 其余断网）逐源记因、提示含重试/备用、第二次调用真重试（CDN 命中 6→12）、
  无 SyntaxError；合法 JS 源注入成功；未知路径回退壳；**断网刷新输入框可见**。
- `s03-e2e.cjs`：bug1/3 转硬断言后 **63/63 PASS**，剩余记录 BUG 2 项 = 原 bug2
  （`__BUILD_SHA__` 占位）/bug8（body 横向溢出），本轮未动。
- 既有回归抽跑全 PASS：assets-scan、d4-static-scan、s01-v4-regression(19/19)、
  s02-fallback-consent(41/41)、smoke、s02-browser(9/9)。
- 未验证：真机（iPhone）CDN 可达性与真实 OCR 识别、SW 更新到 v83 的真机刷新行为；
  不得据此宣布真机验收通过。未部署，线上仍为旧版本。
