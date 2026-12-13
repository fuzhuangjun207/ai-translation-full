# S03 天气超时专项报告（待独立验收，不宣布 S03 通过）

```text
分支：s03-weather-timeout（独立分支，基线 s03-round13-fix 7730acabb57ef5d2f2760e98d05b5c2731cdc3c7 v87）
源码commit：496b3809adf389d2aeaf1f909238cbaee8695e3c（v88，测试站徽标盖此SHA）
正式 gh-pages 未改：853ef7499a53b64f6c7134401d36a51ae410230e
v79 候选未覆盖：7a9cf84b968229401a32782a6037f293607b25bf
测试脚本：s01-v4/tests/s03-weather-timeout.cjs
结果JSON：s01-v4/S03_WEATHER_TIMEOUT_RESULTS.json
证据目录：s01-v4/evidence/weather-timeout/（final 日志/JSON/6截图 + 首跑/二跑失败记录）
```

## 整改（仅 static-api.js 天气段 + 版本文件）

四入口共用 `weatherBroadcast`，全部纳入同一天气任务：
`actions.translate` 天气分支、`sendMessageAuto` 天气分支、天气按钮、`WeatherReport.query`。

- 单次 HTTP 上限 8 秒：`weatherFetchJson` 覆盖 geocodeCity、fetchWeather(Open-Meteo)、
  ipLocate（ipwho.is → ipapi.co 串行回退）、reverseGeocode；播报翻译步骤经
  `task.singleCapMs=8000` 封顶 `fetchJsonTimeout`（普通翻译任务无此字段，仍 15 秒，不回退）。
- 任务总截止 30 秒：`makeWeatherTask` 定时器覆盖定位(GPS 等待 min(8s,剩余))、IP 双源、
  地理编码、天气数据、非中英播报翻译（共用同一 task 传入 translateText）。
- 真取消：总超时/用户取消(`WeatherReport.cancel`)/关闭天气卡片(`weather-card-closed`)/
  新查询取代(`superseded-by-new-weather-query`) 均经 AbortController 中止在途 fetch，
  非 Promise.race；总超时后 checkWeatherTask 阻止启动后续引擎/句子/请求，晚返回不进成功状态。
- GPS：等待有界且受剩余时间封顶；任务过期/取消后 GPS 迟到回调直接返回，
  不再触发 reverseGeocode/后续请求（实测请求数 0）。
- 不冒充：删除无定位默认义乌兜底。无 GPS + IP 双源失败 + 无上次城市 →
  明确报错「未获得定位且网络定位不可用」，不查天气、不显示默认城市；
  上次城市仅在有真实历史记录时使用且播报中明示「播报上次城市」；
  `saveLastCity` 改为天气成功后才保存。反向地理编码超时降级「你所在位置」
  （坐标真实，不冒充城市名）。
- 错误区分：`WEATHER_SINGLE_TIMEOUT`（含引擎名）/ `WEATHER_TOTAL_TIMEOUT`（含阶段）/
  `WEATHER_CANCELLED`（含原因）；诊断 `window.__weatherDiag` 记 taskId/引擎/起止/取消原因。
- 版本 v87→v88：index.html 38 处 `?v=88`、V="88"、sw CACHE/VERSION=88、p0-upgrade 文案。

修改文件：`s01-v4/source/static-api.js`、`index.html`、`sw.js`、`p0-upgrade.js`；
新增测试与证据。未改普通翻译 30 秒任务/双引擎/逐句/OCR 逻辑（仅 fetchJsonTimeout 增加可选 singleCapMs）。

## 测试（Mock 端点 + 真实代码/入口，桌面双引擎 ≠ iPhone Safari，Mock ≠ 真实 API）

最终运行 **28/28 PASS exit=0**（Chromium 14 + WebKit 14，每引擎顺序执行、双引擎并行）：

| 项 | 结果要点 |
|---|---|
| 地理编码单次超时(scaled1200ms) | 1202/1203ms Abort，不查天气 |
| Open-Meteo 单次超时(scaled) | 1210/1209ms Abort，明确 fetchWeather |
| IP 第一源超时→第二源 | ipwho Abort，ipapi 成功上海 |
| IP 双源失败+无定位 | 明确失败，forecast 请求 0，无默认城市 |
| 反向地理编码超时(scaled) | Abort 后降级「你所在位置」成功 |
| 总截止(scaled3500ms) | 3502ms 取消在途，请求数不变 |
| 新查询取代旧查询 | 旧 WEATHER_CANCELLED superseded，新成功上海 |
| 关闭卡片取消 | weather-card-closed，Abort 证据 |
| 用户取消+GPS迟到 | 取消后 reverse/forecast/ip 请求均为 0 |
| 非中英播报翻译总超时(scaled4000ms) | 4001/4002ms 阶段=播报翻译，请求数不变 |
| 超时后恢复 | 新 taskId 成功 |
| 三入口+普通翻译 | actions.translate/sendMessageAuto/按钮均建天气任务，普通翻译成功 |
| 真实单次 8 秒 | 地理编码慢30s，8002/8004ms Abort |
| 真实总截止 30 秒 | GPS等待8+ipwho8+ipapi8+forecast剩余，30001/30002ms 取消，请求数不变，diag cancel atMs≈30000 |

Abort 证据：Chromium `net::ERR_ABORTED`、WebKit `Load request cancelled`，逐项在结果 JSON detail。
回归抽查：s02-fallback-consent 41/41、s01-storage-security 18/18。

失败记录保留（不删除、不降断言）：
- 重启前 Chromium 首跑 11/14：3 项 Abort 事件到达竞态（日志随环境重启丢失，此处如实记录）；
- WebKit 首跑 12/14（evidence/first-run-webkit.*）：supersede/close-card Abort 事件竞态；
- WebKit 二跑 10/14（evidence/second-run-webkit-parallel.*）：14 上下文并行 CPU 饥饿使计时器延迟数秒；
  改为每引擎顺序执行后 28/28，断言未放宽。

## 未完成 / PENDING

- 真实天气/IP/地理编码服务在用户网络下的结果：未测（Mock 标注），iPhone 真机 7 项仍 PENDING。
- 方言当地真人核验、真实 API 额度项：不变 PENDING。
- 未部署正式线上、未改 gh-pages、未覆盖 v79；仅同步隔离 iPhone 测试站供真机验收。

## 测试站同步（隔离，非正式线上）

```text
测试网址：https://fuzhuangjun207.github.io/s03-iphone-test/
测试站仓库：fuzhuangjun207/s03-iphone-test main df9473a2f0dec0800915806f3e193a23340de346
徽标：v88 · 496b380（首页200，38处?v=88，无__BUILD_SHA__残留，SW CACHE/VERSION=88）
static-api.js部署SHA256 a6d5a824…与盖章候选一致
Pages部署前两次失败（Deployment failed, try again later），第三次成功；失败记录保留于此
正式gh-pages仍853ef749，v79仍7a9cf84b
用户复测：完全关闭Safari重开测试网址确认徽标v88·496b380，再测天气/Pro视觉；iPhone 7项仍PENDING
```
