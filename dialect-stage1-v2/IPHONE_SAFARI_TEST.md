# iPhone Safari真机测试(待用户执行,未标记通过)
入口: https://fuzhuangjun207.github.io/dialect-selector-test/
对应: ai-translation-full dialect-stage1 基线 ad92265126a1b8def2e0c65f3f1d2380c55b9b60 选择器与数据;非正式线上
步骤:
1 iPhone Safari打开入口,等乡镇加载完成(不再显示加载中)
2 选河北省→石家庄市→长安区,核对乡镇16个
3 切桥西区,核对乡镇17个(下级刷新)
4 切北京市→东城区,核对乡镇17个
5 切浙江省→温州市→龙港市,确认乡镇显示missing
6 确认行政村显示missing
7 记录机型/iOS版本/截图,反馈加载错误或页面异常
状态: 待真机执行
8 搜索「石家装」应模糊找到河北省/石家庄市;搜索「长区」应找到长安区,点击联动
9 搜索「张家村」应明确显示 missing 且无结果(行政村未收录)
状态补充: 以上搜索真机项待执行;Chromium 20/20 不冒充 iPhone 真机
