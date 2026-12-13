# S03第四轮 分支统一+BUG2/8
- 新分支 s03-final-fix: 基线6a8c317(s03-fix二轮) merge 5d8201f(s02-fix v83),共同祖先a550eb0
- 冲突7文件(index/sw/themes/batch14/p0-upgrade/bundle/s03-e2e)取v83版;二轮独有保留:static-api历史去重、S03_COVERAGE.json、空格断言、方言统计
- BUG2: 未盖章显示 v83·dev未盖章; scripts/stamp-build.cjs 部署注入短SHA; tests/s03-build-layout 4/4
- BUG8: 探针 wide=[] 无元素>390, doc380<=390, body475-488=zoom0.8量测口径(390/0.8=487.5),非真实溢出,不用overflow掩盖
- 回归: 既有13/13 exit0; s03-e2e 63/63; s03-sw-ocr 29/29; s03-round2 14/15(ja直接写localStorage法FAIL,e2e UI路径持久PASS,如实保留)
- 覆盖口径不变308/50/113/53未自动tested; iPhone12项PENDING; gh-pages未改853ef74; 候选v79未覆盖; 未部署
