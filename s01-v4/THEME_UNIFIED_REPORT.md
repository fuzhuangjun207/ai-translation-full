# 全站主题统一联动修复报告

状态：已修改待独立审查/真机复测，不宣布验收通过。未改 gh-pages/正式线上，未部署生产。
基线：s01-v3-fix d1ac86df1f64a6b63ab715c780a3afedd1603cbf；分支 theme-unified。

## 根因（非单面板问题）
全站曾有四套独立主题来源：
1. themes.js：localStorage `appearance-theme` → `html[data-appearance]` + `--bg/--text/--pro-*` 变量（主页）。
2. React bundle：外观模式 auto/light/dark → `html[data-theme]`，auto 时跟随系统；其变量与主题变量同名竞争。
3. pro-ui.css：默认深色 + `@media (prefers-color-scheme:light)` / `[data-theme=light]`。
4. pro-ai.js `.pai` 自有变量 + `@media (prefers-color-scheme:dark)`：手机系统深色时 AI 助手强制深色，与主页白色主题冲突（用户真机现象）。
5. 各 batch/pro/call/dialect/account 等模块大量硬编码深/浅色，batch12/14 还有自带 dark 判断。

## 统一机制
- 唯一来源：`appearance-theme`（主页主题选择器）。themes.js `apply()` 派生 `data-appearance`、`data-theme-mode`、`data-theme`（供 React bundle/pro-ui 消费）、`color-scheme`，持久化 localStorage，派发 `appearance-theme-change` 事件，监听跨标签 `storage`。
- 外部（React 外观模式）改写 `data-theme` 时 MutationObserver 回正到主题派生 mode，内部组件无法脱离全站主题。注意：React 设置页「外观模式」自此从属于主题选择（选深色主题即深色模式），不再独立决定明暗。
- index.html 首屏内联脚本同步设置 data-appearance/mode/data-theme，避免刷新闪错色。
- themes.css 定义统一语义 token `--ui-bg/surface/surface-2/card/text/muted/border/accent/on-accent/soft/overlay/ok/warn/err(+bg)`，由当前主题变量派生；7 主题（glacier/snow/warm/sakura=light，deepblue/deepblack/forest=dark）共用同一机制，后续新主题只需定义变量+mode。
- pro-ui.css 删除系统偏好独立判断，改 `html[data-theme-mode=light]`；pro-ai `.pai` 变量全部映射 `--ui-*`，删除 prefers-color-scheme 块。
- 25 个模块硬编码颜色按语义（背景/文字/边框/强调/警告/错误）迁移到 `--ui-*` token，含面板、弹窗、菜单、输入框、按钮、卡片、悬浮提示；batch12/14 自带 dark 分支删除。
- 保留不随主题的内容色：字幕叠加样式（白字黑底）、图片翻译覆盖块、画布绘制、主题色板圆点、阴影 rgba、通话挂断/接通语义色。

## 测试
tests/theme-unified-test.cjs：Playwright 移动视口 + 系统深色模拟，真实入口逐项：
主页白色、更多菜单、AI 助手设置面板/卡片/输入/按钮、已打开界面切深色立即更新、刷新持久、7 主题 mode、外部 data-theme 回正、更多菜单全部入口逐个打开检查面板浅色。日志 theme-test-log.txt，截图 tests/theme-ai-light.png / theme-ai-dark.png。
未验证：iPhone Safari 真机复测；React 设置页外观模式文案与主题从属关系待产品确认。

## 最后验收补充 (2026-12-13)
- React 外观文案同步: themes.js 在「外观模式」卡注入说明「明暗已由下方外观主题统一决定,跟随系统/浅色/深色不再独立生效」,主题选择器标题改为「外观主题(全站统一)」并说明全站跟随;batch12 功能教程文案同步。
- 逐入口样式检查: theme-unified-test.cjs 新增每入口文字/按钮/输入/边框 computed style 采样断言(无白字、无深色输入框、无白字浅底),新增 React 设置页文案真实导航断言。
- 结果: THEME TEST 49 PASS 0 FAIL (系统深色模拟,移动视口;含主页白色、AI白色、已打开切深色立即、刷新持久、18入口面板+样式、设置文案)。日志 theme-test-log.txt,截图 tests/theme-ai-light.png/theme-ai-dark.png/theme-settings-light.png。
- 独立真机入口: https://fuzhuangjun207.github.io/s01-iphone-test/ (非正式线上),同步后核对部署哈希。
- 未验证: iPhone Safari 真机(系统深色下白色、退出重开持久)待用户复测,不宣布最终通过。
