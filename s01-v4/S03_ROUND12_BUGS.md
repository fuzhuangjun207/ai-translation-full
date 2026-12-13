# S03 第十二轮问题清单
- P3已修:Pro视觉换图竞态-识别中换图busy未清新图无法立即识别、旧图失败状态覆盖新图、旧finally误清新任务状态。修复pro-vision.js gen守卫,OCR切换测试PASS。
- P2 BLOCKED:真实Google/MyMemory沙箱429/Failed to fetch,用户网络待验。
- 环境:WebKit系统库libgstreamer缺失致首跑启动失败,补库后通过,非产品bug。
- 观察:Chromium真超时错误出现102s(WebKit21s),疑额外翻译触发叠加双源两轮重试,用户体验慢,P3待查未改逻辑。
- 无P0/P1新发现(本轮范围)。
