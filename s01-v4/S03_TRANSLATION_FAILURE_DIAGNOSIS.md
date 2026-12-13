# S03 第七轮子任务B：真实翻译失败专项诊断

- 时间：2026-12-13T18:32–18:35Z（2026-12-14 02:32–02:35 CST）
- 对象：测试站 `/tmp/s03-test-site`（页面徽标 `v83 · dab7d34`）；工作树 `/tmp/s03final2`
- 约束遵守：未改 gh-pages、未部署、未改正式配置、未改任何源码；产物仅在 `/tmp/s03-round7-b/`
- 测试文本：`hello world`（en→zh-CN，自动检测）；日志中 q 参数已脱敏为 `<test-text len=11>`

## 结论（先说清）

**本环境真实翻译 = BLOCKED（双引擎额度/限流），不是页面没发请求，也不是解析逻辑先坏。**

1. 到达服务商的真实请求每引擎恰好 1 次（Node fetch 经环境出口代理，无重试）：
   - MyMemory：**HTTP 429**，1186ms，`Retry-After: 86400`，body 明示当日免费额度用完、24 小时后可用；
   - Google gtx：**HTTP 429**，1487ms，HTML "Sorry..." 页（非 JSON）。
2. 沙箱 Chromium 页面请求**根本没到达服务商**：两次尝试（未配代理 / 按环境变量配代理）均为
   `net::ERR_TUNNEL_CONNECTION_FAILED`（MyMemory 184–193ms、Google 166–189ms）。
   这是沙箱浏览器出口隧道问题，**不能**据此判定用户真机网络或 CORS。
3. 页面回退链本身可工作（本地 mock 证）：首引擎失败→次引擎成功时正常显示译文+引擎徽标；
   双失败时保留原文、译文区占位、显示失败文案+重试按钮，并落盘 failedTask。
4. 但失败处理有放大问题：额度/429 也会被无条件重试；网络类错误会被 UI 整链自动重试，
   一次输入最多发出 **20 次**引擎请求（实测计数），进一步烧额度/加重限流；
   且最终文案把额度问题说成"检查网络"，误导用户。

## 一、真实请求证据（到达服务商：每引擎 1 次，无重试）

脚本 `real-node-once.cjs`，日志 `logs/real-node-once.json` / `.log`。
注意：此腿为 Node fetch，**不测浏览器 CORS**（未发 Origin 头，见下方推断标注）。

| 引擎 | URL（脱敏） | HTTP | 耗时 | 关键响应头 | 响应摘要 | 分类 |
|---|---|---|---|---|---|---|
| MyMemory | `https://api.mymemory.translated.net/get?q=<test-text len=11>&langpair=en%7Czh-CN` | **429 Too Many Requests** | 1186ms | `content-type: application/json; charset=utf-8`；`access-control-allow-origin: *`；`retry-after: 86400`；`cache-control: no-cache...` | 576B JSON；`responseStatus:429`；`translatedText/responseDetails = "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY. NEXT AVAILABLE IN 24 HOURS 00 MINUTES 00 SECONDS ..."`；`quotaFinished:null`；`matches:""` | 429 额度耗尽（当日免费额度，Retry-After 24h） |
| Google | `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=<test-text len=11>` | **429 Too Many Requests** | 1487ms | `content-type: text/html; charset=UTF-8`；响应头中**无** `access-control-allow-origin`（Node 未发 Origin，见推断） | 1103B HTML，`<title>Sorry...</title>`，非 JSON（JSON 解析必失败） | 429 限流（gtx 公开端点按出口 IP 限流） |

与第六轮证据一致（`s01-v4/S03_REAL_API_RESULTS.md`：Google 429 + MyMemory 当日额度耗尽），
本轮补齐了 HTTP 状态/响应头/耗时/响应体字段。**429 后已停止，未再请求两服务商。**

## 二、页面真实请求证据（沙箱浏览器：隧道失败，未达服务商）

脚本 `probe.cjs real`（Chromium 390×844，本地静态站，SW 被 harness 阻断以保证请求上限可控；
SW 跨域放行见源码核对）。日志 `logs/real-results.json`、`logs/real-attempt1-tunnel-failed.json`。

- 第 1 次尝试（浏览器未配代理）：MyMemory `ERR_TUNNEL_CONNECTION_FAILED` 193ms →
  Google 同错 166ms；其后页面重试均被 harness 本地重放/中止，未再外发。
- 第 2 次尝试（按环境变量给浏览器配代理，凭据未落日志）：仍
  MyMemory `ERR_TUNNEL_CONNECTION_FAILED` 184ms → Google 189ms。
- 两次均未到达服务商、未耗额度；故随后才用 Node 腿做每引擎 1 次到达服务商的请求。
- 页面最终显示（截图 `shots/real-one-per-engine.png`，与第六轮截图一致）：
  原文 `hello world` 保留；译文区仍为占位"译文会显示在这里"；右上"翻译失败"；
  底部"**自动重试多次仍未成功，请检查网络后点重试。**"+「重试」按钮；无译文、无引擎徽标；
  localStorage 落盘 `batch1.failedTask.v1={text,from:en,to:zh,doneSegs:0,totalSegs:1,failedAt}`。
- 页面共尝试 20 次引擎请求（2 引擎 × static-api 内 2 轮 × UI 整链 5 次，见第四节），
  其中真实外发仅首轮 2 次（隧道失败），其余 18 次被 harness 本地中止/重放。

## 三、源码翻译链（static-api.js）

测试站与工作树 `static-api.js:455-522` 逐字节一致（sha256 `ceb83b46...`，见 `logs/source-scan.log`）；
两文件整体差异仅在 toast 样式/OCR 视觉分支/历史去重，与翻译链无关。

- `viaMyMemory`（455-461）：`GET api.mymemory.translated.net/get?q=...&langpair=from|to`；
  **不查 `r.ok`**，直接 `r.json()`；`translatedText` 命中
  `/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/` 才抛 `mymemory unavailable`。
  本轮真实 429 body 恰含 `MYMEMORY WARNING`，故能被识别为失败（不会把警告当译文显示）；
  但状态码/Retry-After 被完全丢弃。
- `viaGoogle`（463-471）：`GET translate.googleapis.com/translate_a/single?client=gtx&sl=&tl=&dt=t&q=`；
  查 `r.ok`，非 2xx 抛 `google unavailable`（同样丢弃状态码/body）；成功后拼 `j[0][*][0]`。
- `translateText`（473-521）：默认（auto/mymemory 偏好）**MyMemory→Google**；
  偏好 `p0up-enginePref="google"` 时反序。长文本按段落+450 字分块；专业词库/本机段缓存命中不发请求。
  每段：两引擎各试 1 次，全失败等 600ms 再整轮重试 1 次（496 行 `attempt<2`），
  **不区分 429/403/5xx/网络/解析**，无退避、无 Retry-After、无熔断；
  仍失败则落盘 failedTask 并抛 `lastErr`（最后一个引擎的错误，前一个被覆盖）。
- 两引擎 fetch 均**无超时/AbortController**（static-api 全文 0 处）：慢响应可无限挂起，
  只能等 UI 层 20s 竞速超时（见下），且超时不中止底层请求。
- `/api/actions` 拦截（1207-1225）：action 抛错统一包装为 HTTP 500 `{error: message}`，
  状态码语义在此进一步丢失；UI bundle 只拿到 message 字符串分类。

其他直连调用方（绕过 static-api 主链，各自为政，见 source-scan.log）：
`pro.js:17-42`（Google→MyMemory 多引擎对比，错误含 HTTP 状态，相对较好）、
`batch3/4/5/6/7/16.js`、`call.js`、`dialect.js`、`p0-ai.js`、`pro-ai.js`、`pro-vision.js`、
`pro-learn.js` 均直连 gtx/MyMemory，多数无回退或回退不一致；
`p0-upgrade.js:81`「检测接口状态」用 `Promise.allSettled` 发真实请求且只看 fulfilled/rejected——
**429/额度耗尽也显示"可达"**，且白烧一次额度。
SW（`sw.js` fetch 处理）：跨域请求直接放行不拦截，不会把离线壳回退给翻译接口（源码证）。

## 四、回退链与最终显示（本地 mock，零外发；`probe.cjs mock/mockE`）

| 场景 | 注入 | 请求序列（计数） | 页面最终显示 |
|---|---|---|---|
| A 双失败（MM 额度文案 200 + Google 429 带 ACAO） | 本地 fulfill | MM→G→MM→G（4） | "翻译失败，服务暂时不可用，请稍后重试。"+重试；原文保留、译文占位；failedTask 落盘 |
| B 回退成功（MM 额度失败 + Google 200 你好，世界） | 本地 fulfill | MM→G（2） | 显示"你好，世界"、"翻译完成"、徽标"引擎：Google · 源语言：en → zh"；段缓存落盘 |
| C 双网络中止（ERR_FAILED） | 本地 abort | MM/G 交替 ×20 | "自动重试多次仍未成功，请检查网络后点重试。"+重试 |
| D 双 200 非 JSON（解析失败） | 本地 fulfill HTML | MM→G→MM→G（4） | 同 A 通用失败文案 |
| E 真实 429 形态（MM 429 JSON+ACAO:*+Retry-After / G 429 HTML） | 本地 fulfill | MM→G→MM→G（4） | 同 A 通用失败文案（注：Playwright fulfill 自动注入 ACAO，此场景不能证明浏览器 CORS 分支） |

UI bundle 分类逻辑（`assets/index-ByxmakCm.js` 源码证）：`Ll()` 20s（长文本/逐句 45s）竞速超时；
`di()` 以 `/failed to fetch|load failed|network|offline|timeout|abort|connection/i` 或超时/offline
判"网络类"→整链自动重试，`qx=4` 即初次+4 次共 5 轮；
其余错误（额度/429/解析的通用 message）不自动重试，显通用文案。
故单次输入请求量：可读失败 = 4 次（2 引擎×2 轮）；网络类失败 = **20 次**（4×5 轮），
且每轮间隔仅 600ms 量级——对已 429 的服务商是持续施压，额度恢复更慢。

## 五、失败分类对照（429/403/5xx/CORS/超时/解析）

| 类型 | 本轮证据 | 代码实际处理 | 用户看到 |
|---|---|---|---|
| 429 限流/额度 | **实测**：MM 429+Retry-After 86400；Google 429 HTML | 状态码被丢弃；MM 靠警告文案正则、Google 靠 `!r.ok` 抛通用错；照样 600ms 后重试整轮 | 通用"服务暂时不可用"（可读时）或"检查网络"（网络类时），均不提额度/等待时长 |
| 403 | 本轮未出现（MM `responseStatus` 字段为 429 非 403） | 同上，无专门分支 | 同上 |
| 5xx | 本轮未出现 | Google `!r.ok` 通用错；MM 若 5xx 非 JSON 则 `r.json()` 解析抛错；均重试 | 同上 |
| CORS | **未实测**：沙箱浏览器隧道先失败；Node 腿未发 Origin，Google 429 无 ACAO 不能证明浏览器分支（MM 429 带 `ACAO:*`，浏览器可读） | 若 Google 429 在浏览器无 ACAO，fetch 以 TypeError 拒绝、状态不可见，被 UI 判网络类→整链重试 5 轮（推断，分支后果由 mock C 证） | "自动重试多次…检查网络"（误导） |
| 超时 | 本轮未出现（真实耗时 1.2–1.5s；隧道失败 <0.2s） | 引擎层无超时；UI 20s 竞速超时判网络类并整链重试，底层请求不中止、可能与重试并发重复提交（源码推断） | "请求超时…恢复联网后会自动重试"类文案 |
| 解析 | Google 429 HTML 若被当 JSON 解析必失败（实测 body）；mock D 双非 JSON 已复现 | `r.json()` 抛 SyntaxError，message 经 500 包装后 UI 判通用失败；不重试整链（仅 static-api 内 2 轮） | 通用"服务暂时不可用" |

## 六、根因与影响

1. **直接根因（本环境）**：沙箱出口 IP 的 MyMemory 当日免费额度耗尽（24h）+
   Google gtx 对该出口限流 429；双引擎同时不可用，无第三引擎。真机用户网络额度独立，
   本结论**不**证明真机必然失败——真机成功仍待用户网络验证（PENDING）。
2. **沙箱浏览器额外一层**：Chromium 隧道失败使页面请求未达服务商，页面显示的是网络类失败；
   第六轮 auto12 的"自动重试多次"截图与此一致，并非额度文案直达页面。
3. **代码放大因素**：①错误不带状态码/Retry-After，用户与日志都无法区分额度/限流/网络；
   ②429 后无退避重试 + 网络类整链 5 轮，单输入最高 20 请求；
   ③引擎无超时；④多处直连 gtx/MyMemory 绕过主链；⑤接口状态检测把 429 报"可达"并烧额度；
   ⑥逐句对照开启时主译后再逐句重译（`static-api.js:853-857`），请求量翻倍（源码证，本轮未开启）。

## 七、建议修复（仅建议，本轮未改代码）

1. 引擎错误对象保留 `{engine,status,retryAfter,kind}` 并透传 UI；429/额度文案明示
   "免费额度已用完/限流，约 X 后恢复"，不再说检查网络。
2. 429/403 额度类：不重试、不整链自动重试；尊重 Retry-After 做本地熔断冷却。
3. 每引擎加 AbortController 超时（如 8s），UI 超时真正中止底层请求。
4. 网络类整链重试降至 ≤2 轮并指数退避；单输入请求总量设硬上限。
5. 接口状态检测改看 HTTP 状态+额度文案，且不发真实翻译文本烧额度（或明确标注消耗）。
6. 其余直连 gtx/MyMemory 的模块统一走主链或共享错误分类；考虑第三合法引擎/自带 Key 引导。
7. 真机验证：在用户网络（非沙箱出口）做 1 次短文本翻译，记录引擎徽标与结果，关闭 PENDING。

## 八、产物清单

- `DIAGNOSIS.md`（本文件）
- `logs/real-node-once.json` / `.log`：到达服务商的每引擎 1 次真实请求全记录
- `logs/real-results.json` / `real-run.log`：页面真实尝试（配代理，隧道失败）+ 20 次尝试计数
- `logs/real-attempt1-tunnel-failed.json` / `.log`：页面真实尝试（未配代理，隧道失败）
- `logs/mock-results.json` / `mock-run.log`：mock A–D；`logs/mockE-results.json` / `.log`：mock E
- `logs/source-scan.log`：翻译链源码、直连调用方、一致性哈希
- `shots/*.png`：各场景最终页面截图（real / mock-A–E）
- `probe.cjs`、`real-node-once.cjs`：可复现脚本（real 模式每引擎至多 1 次外发、重试本地重放）

判定汇总：真实翻译 **BLOCKED（双 429 额度/限流）**；回退链逻辑 **PASS（mock）**；
页面最终显示 **如实保留原文+失败文案（PASS）但文案误导（缺陷）**；
浏览器 CORS 分支 **未实测（隧道先失败）**；真机网络成功 **PENDING**。
