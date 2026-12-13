# S01 最终设计版本（决策已确认，等待编码批准）

状态：**最终设计，暂不编码。** 未修改源码、未推送、未部署、未修改线上、未进入 S02。用户确认本设计后，才批准 S01 本地编码与测试；完成后提交完整源码、diff、测试材料与 SHA256，等待独立验收，不自行宣布 S01 通过。

依据：`S01_AUDIT_AND_REMEDIATION_PLAN.md`（调用图、P-01～P-13、状态表、测试矩阵、边界、根因）。本文是其决策落地版，不替代审计证据。

## 0. 已确认决策（硬性）

| # | 决策 | 落地含义 |
|---|---|---|
| D1 | 迁移失败保留旧明文 Key + 持续风险警告，不为隐藏风险删除唯一有效副本 | 迁移任何一步失败，明文仍是权威副本；警告由持久数据推导，刷新/重启后仍显示，直至迁移成功或用户明确清除 |
| D2 | 导入采用持久化 journal，中断后可识别并恢复 | 导入开始先写 journal（经 key-store 原语），完成并验证后才删；下次加载发现未完成 journal 必须提示并提供恢复/继续，不静默当作成功 |
| D3 | 存储不可用时清除明确失败，不得误报成功 | clearKey/clearAll 任一位置不可用/无法回读确认 → 返回失败并指出未确认项；UI 不得显示已清除 |
| D4 | 所有 Key 状态写入、删除、迁移、恢复统一经 `key-store.js` 验证原语；禁止 batch1.js 或其他模块绕过直接改 Key 状态 | 见第 5 节禁止绕过清单与静态检查；违例即验收失败 |

## 1. 调用关系图（目标数据流）

存储位置（唯一权威规则）：`proai.settings.v1`（localStorage，非敏感设置+mode，永不含 apiKey）、`proai.sessionKey.v1`（sessionStorage，会话 Key）、`proai.key.enc.v1`（localStorage，PBKDF2-SHA256 21万次+AES-GCM-256 密文）、内存（当前 Key 与本页证明，不作持久事实）、`proai.import.journal.v1`（新增，导入 journal，不含 Key 明文/密文）。

```
输入 pro-ai 设置页 keyInput/passphrase
└─ pro-ai.saveSettings ──await──▶ key-store 操作队列（串行）
└─ 验证原语事务：严格快照 → 写新权威副本+回读验证(加密再解密验证)
→ 写设置/mode+验证→ 清理旧副本+验证 → 返回结果 → UI 才报成功
读取（只读消费方）：pro-ai / pro.js:46 / p0-ai.js:13 / batch5.js:8 / batch2.js:26
└─ 全部经 __keyStore.getSettings()，currentKey 按 mode 取权威源，异值残留显式警告
加载 index.html 首脚本 key-store.js
└─ 状态推导（读 LS设/SS/ENC/journal）→ 迁移续办/警告生成 → 之后才允许消费方读取
迁移：读旧明文 → 写 SS → 回读逐字一致 → 删 LS 明文 → 回读确认消失
任一步失败：保留明文权威 + 常驻警告（D1），下次加载重试，幂等
解锁：读 ENC → 解密验证 → 内存置 Key → 清 SS 残留并验证（失败警告，不回退旧 Key）
清除三入口（pro-ai 两处、batch1 数据面板）──▶ key-store.clearKey/clearAll
全部位置回读确认空才成功；不可用/未确认 = 明确失败（D3）
导出 batch1：白名单+字段过滤，不含 Key/ENC/SS/journal；迁移明文残留时同样不导出 Key
导入 batch1（async）：写 journal → 快照 → 非敏感设置经 key-store 专用接口落盘
（不动 Key 权威副本）→ 全部键验证 → 删 journal → UI 才报完成
中断/失败：journal 保留，下次加载识别并恢复到导入前或提示用户选择（D2）
刷新/重启：内存标记全失，状态仅由 LS设/SS/ENC/journal 推导；警告不依赖内存
```

## 2. 问题清单（审计 P-01～P-13，含 R03/R04/R05）

严重度 S=可致 Key 丢失/误报成功，A=状态矛盾/失败不可见，B=一致性/标注。证据位置见审计文件第 2 节，此处列整改归属：

| 编号 | 问题摘要 | 严重度 | 本设计修复机制 |
|---|---|---|---|
| P-01 (R03残留) | 迁移写 session 空 catch 不回读，失败仍删唯一旧 Key | S | D1 + 先验 SS 再删明文，失败保留明文 |
| P-02 | 迁移失败只在内存/console，UI 无提示，刷新消失 | S | 状态由数据推导 + 设置页/数据面板常驻警告 |
| P-03 | 导入异步保存未等待，提前报成功，失败被吞 | S | D2 journal + import async 全程 await |
| P-04 | 回滚空 catch 无验证却报已回滚 | S | 回滚走验证原语，失败明示不确定状态与残留位置 |
| P-05 | 快照/清除同步抛错越过 bool 契约，UI 无提示 | A | 原语统一结果类型，永不向 UI 抛未处理异常 |
| P-06 | 保存/解锁/导入/清除无队列可并发覆盖 | S | key-store 操作队列串行 + UI 按钮禁用 |
| P-07 | 先覆盖密文/先删密文后写设置的关页中断窗口 | S | 统一事务顺序与提交点（第 4 节） |
| P-08 | 导入 jset 旁路落盘、回滚不完整、keyKept 不计锁定加密 | A | D4 禁止绕过 + journal 事务含新增键回滚 |
| P-09 | 解锁删 session 空 catch，刷新回退旧 Key | A | 清理验证 + currentKey 按 mode 取源 |
| P-10 | 存储不可用/损坏伪装成未配置，损坏 JSON 可被覆盖 | A | readStrict 区分 ok/unavailable/corrupt/absent |
| P-11 | encrypted 空 Key 保留密文不校验内存对应 | A | 保留密文须证明对应，否则拒绝或要求解锁 |
| P-12 | UI 时机：保存完成前刷徽标、按钮未禁用、清除无二次确认 | B | UI 只在 await 成功后更新，操作期禁用 |
| P-13 | 导出文本内粘贴 Key 不识别、static 清除不清 Key 的标注 | B | S01 只登记，归 S05/I，不扩围 |
| R04 | 数据面板清除误报成功 | 已修待核验 | D3 统一到原语层防复发 |
| R05 | writeRaw 不可用误报成功 | 部分关闭 | 原语层统一，覆盖 P-01/P-04/P-09 同类空 catch |

## 3. 状态转换表（预期，编码后必须满足）

记号 M=内存，SS=sessionStorage，LS设=设置，ENC=密文，J=journal。权威副本=刷新恢复依据。

| 流程 | 成功 | 失败（任一步） | 刷新后 | 中断（关页） |
|---|---|---|---|---|
| session 保存 | SS=Key 回读一致，mode=session，M=Key | 旧权威不变，UI 明确失败 | SS 恢复 | 提交点前旧状态，后新状态；不得 mode=session 但 SS 无 Key 且无提示 |
| memory 保存 | M=Key，SS/ENC 无 Key，mode=memory | 旧权威不变 | Key 失效（明示） | 不得残留 SS/ENC 被误认 |
| 加密保存/换Key | ENC 新密文回读+解密验证，M=新Key，SS 无，mode=encrypted | 旧 ENC/M/设置不变 | 锁定，解锁得新 Key | 模式与密文同属一次操作，任一时刻一份权威可恢复 |
| 解锁 | M=明文，SS 无异值残留 | 仍锁定，区分口令错/密文损坏/存储不可用 | 重新锁定，不回退旧 Key | 不改变持久状态 |
| 切模式 | 新位置验证后才清旧位置，mode 指向真实位置 | 旧模式权威保留 | 按 mode 从对应位置恢复 | 至少一份权威副本且 mode 能指出 |
| 旧明文迁移 | SS 回读逐字一致后删明文并确认消失 | **保留明文权威+常驻警告（D1）**；双副本警告并下次续清理 | 成功 SS 恢复；失败明文在→重试+警告持续 | 写 SS 后关页双副本自动续办；删明文后 SS 权威；永不零副本 |
| 清除 | M/SS/ENC 全空回读确认 | 不可用/未确认→明确失败指出未确认项（D3） | 无 Key（成功时） | 残留如实显示仍有 Key，不假装已清 |
| 导出 | 不含 Key/ENC/SS/J，UI 明示恢复需重填 | 生成失败 UI 报错 | 状态不变 | — |
| 导入 | journal→全部验证落盘→删 journal 后才报完成；Key 权威全程不动 | 回滚含删新增键并验证；回滚失败明示部分恢复 | 导入值+原 Key 模式恢复 | journal 保留，下次识别未完成并恢复/提示（D2） |
| 异常环境 | — | 保存/迁移/清除明确失败，旧权威保留，读取区分未配置/不可用/损坏 | 警告可重新推导 | — |

核心不变量：①新副本验证成功前至少一份权威副本存在；②mode 永远指向真实权威位置；③UI 成功只在回读验证后；④失败警告可由持久数据推导；⑤M/SS/ENC 任两处有 Key 必须同值或明确标注权威；⑥所有 Key 状态变更只经 key-store 原语（D4）。

## 4. 整改机制设计

**验证原语（key-store 内部，唯一入口）**：`readStrict`（ok/absent/unavailable/corrupt）、`writeVerified`（写后回读逐字比对，加密再解密验证）、`removeVerified`（删后回读确认 absent）、`snapshotStrict`。统一结果对象 `{ok, code, detail}`，Key 路径禁用空 catch；失败必须带可显示原因。

**事务顺序（保存/换Key/切模式/迁移/清除/导入设置）**：入队串行 → 严格快照 → 写新权威副本+验证 → 写设置/mode+验证（提交点）→ 清理旧副本+验证（清理失败=已提交但常驻警告+下次重试，不回滚已提交状态）→ 返回 → UI 更新。提交点前失败：回滚且回滚本身验证；回滚失败 UI 明示状态不确定及各位置残留。

**迁移（D1）**：SS 写+回读逐字一致才删明文；SS 不可用/写失败/回读不一致 → 明文保留、警告常驻（设置页+数据面板）、提供重试与手动清除指引；删明文失败 → 双副本警告，下次加载自动续清理；全程幂等，状态由“明文是否仍在/SS 是否一致”推导，不靠内存标记。

**导入 journal（D2）**：journal 内容仅含导入 id、开始时间、目标键清单、导入前快照（非敏感键原值）、阶段标记，**不含 Key/密文**；写入与删除均经原语验证。流程：写 journal 验证 → 逐键写+验证（proai 非敏感设置走 key-store 专用接口 `applyImportedNonSensitiveSettings`，不借 saveSettings 重写 Key）→ 全部验证 → 删 journal 验证 → 报完成。失败：按 journal 回滚（含删新增键）+验证，成功后删 journal；回滚失败保留 journal 并明示。加载时发现 journal：先提示未完成导入并执行恢复（默认回滚到导入前），恢复完成前禁止新的 Key 操作入队执行。keyKept 计入锁定中的加密 Key。

**清除（D3）**：clearKey 清 M/SS/ENC 并逐项回读确认，clearAll 另清设置；任一存储不可用、删除抛错或回读仍在 → 失败并列未确认项；内存仅在持久清除确认后或明确标注“本页已清、持久未确认”时处理，不得报已清除。

**串行与 UI**：save/unlock/clear/import/migrate 续办全部进同一队列；pro-ai 保存/测试/解锁/清除按钮操作期禁用，徽标与成功文案只在 await 成功后更新；clearKey 二次确认；迁移/存储/journal 警告常驻可见。

**读取**：getSettings 增加 `storageState`、`migrationState`、权威位置；currentKey 按 mode 取源，异值残留返回警告而非内存优先掩盖；损坏 JSON 不得被 writeRaw 静默覆盖，先警告并保留原数据待用户处理。

## 5. 禁止绕过清单与静态检查（D4）

**允许写 Key 状态的唯一文件**：`key-store.js`（含设置、SS、ENC、journal、迁移、恢复）。其他文件只能调用 `__keyStore` 公开接口（getSettings/hasKey/saveSettings/unlock/clearKey/clearAll/applyImportedNonSensitiveSettings 等），且必须 await/检查结果后才更新 UI。

**全仓禁止项**（key-store.js 之外出现即违例）：
1. 直接读写键名 `proai.settings.v1`、`proai.sessionKey.v1`、`proai.key.enc.v1`、`proai.import.journal.v1`（含字符串拼接、常量别名、BACKUP_KEYS 中对 proai 的直接 jset/jget 落盘；导出白名单读取须改走 key-store 提供的非敏感设置导出接口）。
2. 对上述键的 `localStorage/sessionStorage.setItem/removeItem/clear` 及任何封装（jset 等）调用。
3. 构造含 apiKey 的对象写入任何持久存储；把 Key 写入备份、日志、URL、journal。
4. 调用 saveSettings/unlock/clearKey/clearAll 后不 await、不查返回值、catch 后静默、或在完成前显示成功。
5. Key 路径空 catch（`catch(e){}`、catch 仅注释）——key-store 内同样禁止。
6. 新增任何 Key 存储位置、共享/内置 Key、外部传输。

**现状待整改点（编码时消除）**：`batch1.js:35` BACKUP_KEYS 含 proai.settings.v1、`:101-102` jget 后 saveSettings 不等待且空 catch、导入 jset 旁路（P-08）；`pro-ai.js:26` LS_KEY 常量残留（删除或仅作注释不得使用）。只读消费方 pro.js/p0-ai.js/batch5.js/batch2.js 经 getSettings，合规不改。

**静态检查方法（纳入测试套件，失败即 FAIL）**：
- grep 扫描全部 `*.js/*.html`（排除 key-store.js 与测试文件）：四个键名字面量、`__keyStore` 调用点逐一人工清单核对 await/返回值。
- grep 空 catch 模式并逐条分类，Key 路径零容忍；grep `apiKey` 赋值/持久化上下文，确认仅内存/UI/请求头。
- 运行时断言：测试中 monkeypatch Storage 记录所有写入键，断言 Key 相关键的写入调用栈只来自 key-store（或以写入键集合断言 batch1 导入不直接写 proai 键）。
- 每轮交付附扫描命令、输出与调用点清单，不以口头声明代替。

## 6. 测试矩阵（从不变量反推，不追求 PASS 数）

每流程四类：A 正常 / B 故障注入 / C 状态一致 / D 中断恢复。统一断言：操作前后 M、SS 原始值、LS设 原始值、ENC 原始值、journal、UI 文案、刷新后状态；每项失败测试后 reload 再断言。

| 流程 | A | B | C | D |
|---|---|---|---|---|
| session/memory 保存 | 保存刷新恢复/失效 | SS/LS setItem 抛、getItem 异值、不可用、配额满 | 失败旧权威不变，成功无异值残留 | 各故障点后 reload 合规 |
| 加密保存/换Key/解锁 | 首次/换Key/非敏感保留/口令错 | crypto reject、ENC 写抛/回读异值、解密不一致、密文损坏、删 SS 失败 | 失败旧 ENC 字节不变，解锁不回退 | 密文写后设置写前 reload 可识别恢复 |
| 切模式 | 三模式两两切换 | 每步写/删/回读故障 | 权威唯一且 mode 指向它 | 每步后 reload |
| 迁移 | 成功 SS 一致明文消失 | SS setItem 抛、回读异值、不可用、删明文失败、JSON 损坏 | 失败明文保留+警告可见，双副本同值 | 写 SS 后/删明文后 reload，连续加载幂等，永不零副本 |
| 清除 | 三入口成功 | removeItem 抛/不生效、SS/LS 不可用 | 失败不报成功且 Key 仍在，成功四处全空 | 清除中 reload 如实显示残留 |
| 导出/导入 | 不含 Key、含 Key 备份不恢复、锁定加密保留 | journal 写失败、逐键写失败、回滚失败、save 拒绝 | 完成前 UI 不报成功，失败回导入前含删新增键 | 导入中 reload：journal 识别并恢复，恢复前禁新 Key 操作 |
| 并发 | — | 保存+保存/导入、解锁+清除、测试+保存（延迟 crypto） | 最终等于最后成功操作，无半状态 | — |
| 异常环境 | — | getter 抛、getItem SecurityError、配额满、无痕 | 区分未配置/不可用/损坏 | 恢复可用后重试成功 |
| 静态合规 | 调用点清单 | — | 第 5 节扫描零违例、Key 路径零空 catch | — |

防盲区：故障注入带触发计数断言（mock 命中目标键次数≥1，否则 FAIL）；覆盖 setItem/getItem/removeItem/getter 四类；回读异值单独模拟；导入测试断言完成前 UI 未报成功；禁用 waitForTimeout 猜完成，用状态轮询/完成信号；旧 41 项保留回归并按 A/B/C/D 重分类；新测试以不变量命名。真机待验单列：iPhone Safari session 失效、加密解锁、迁移警告可见性、清除失败提示——自动化通过不等于真机通过。

## 7. 整改边界

| 文件 | 改什么 | 为什么 | 影响 |
|---|---|---|---|
| `key-store.js` | 原语、事务、队列、迁移、journal、状态推导、导入专用接口 | P-01～P-11 根源层 | 消费方接口兼容扩展，保存串行 |
| `pro-ai.js` | 透传状态、常驻警告、按钮禁用/二次确认、删 LS_KEY 残留 | P-02/P-12、D4 | 仅设置面板 |
| `batch1.js` | 导入 async+journal、去旁路 jset、keyKept 含锁定加密、数据面板警告 | P-03/P-08、D2/D4 | 导入调用方改 await，导出不变 |
| `index.html` | 预计不改（key-store 已首脚本）；仅确需时版本串 | 迁移先于消费方已满足 | 无 |
| 测试脚本 | 新增故障/一致/中断/并发/静态扫描套件 | 第 6 节 | 仅本地 |
| 不改 | batch2/batch5/pro/p0-ai 只读消费；static-api（P-13 归 S05）；S02 不在本轮；无后端/付费/外传/新存储位置（journal 除外且不含 Key） | 边界纪律 | — |

## 8. 现有代码为何出现这些问题（根因）

①状态建模成内存标记而非可推导事实：迁移/验证状态刷新即失、UI 无消费，四处存储无权威规则，于是矛盾逐个被核验发现。②空 catch 是基线习惯，S01 只修被点名函数未上升到原语层，回滚被假设必然成功。③同步导入与异步保存契约不一致且无串行化，并发维度未进入设计。④测试从实现反推断言、与实现共享盲区：注入已处理的故障、不断言刷新后 Key 与 UI 警告、导入测试结构上测不到未等待、mock 无触发计数。PASS 增长是已修场景覆盖，不是故障空间覆盖。本设计先立不变量与原语（D4 封死旁路），再统一事务，最后从不变量反推测试，避免第四轮打补丁。

## 9. 实施门槛（确认后）

顺序：原语+状态推导 → 迁移（D1）→ 保存/解锁/清除事务+队列（D3）→ 导入 journal async（D2）→ UI 警告/禁用 → 静态扫描（D4）→ 测试矩阵 → 全量回归。交付：完整源码 ZIP、完整 diff、测试脚本与完整日志、SHA256 清单、静态扫描输出、剩余问题与真机待验清单；追踪表状态如实更新。仍不推送、不部署、不改线上、不进入 S02；等待独立验收，不自行宣布通过。
