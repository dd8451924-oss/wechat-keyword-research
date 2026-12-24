# B 机单词试跑

已验证的环境为 Windows、MuMu Android 15、PowerShell 7、Node 24、飞书 CLI 用户身份。Appium Settings 9.2.32 仅用于在模拟器搜索框内输入中文，结束后恢复原输入法。真实文件和凭据均保存在仓库外。

## 本地步骤

1. 在当前进程配置 MUMU_MANAGER、ADB 两个程序路径，BASE_TOKEN、BASE_TABLE、PILOT_WORD 和 PILOT_DIR（仓库外私有目录）。运行 node collector/mumu.mjs 0 及 node collector/base.mjs。仅处理指定唯一记录，空队列不自动搜索。
2. 获准入队后，用原表单行 record-get 的完整 JSON 保存为 before-pilot.json。用 collector/status.ps1 -RecordId 对应记录 -To 待执行 入队，核验后切到执行中。
3. 打开微信发现、搜一搜，聚焦空搜索框。运行 collector/dropdown.ps1 -Word 指定词 -OutputFile 仓库外文件。检查真实可见的绿色按钮位置。同名无障碍控件可能不可见。提交前在私有目录写 submit.json，含 id 和 stage=submitting。确认结果页后改为 submitted。状态不明时禁止重复点击。
4. 本次由 Codex 经模拟器 ADB 滑动，在页面截图中按行从左至右读取相关搜索。选择文章最热首篇相关原文，在模拟器浏览器地址栏读取链接。仅保留 __biz、mid、idx、sn，核对标题。微信指数分别切换趋势的两个时间窗，来源独立选近 30 天。趋势为人工可复核的图形判读，区间内出现显著下探及反向回升时记波动，不能确定时省略。指数对应页面标注日，查询日期按操作日。
5. 私有 observed.json 包含 id、word、dropdown 和 related 两个数组、first 和 second 两个首次发现时间、targetCount（原计数加一）、metrics（已核实的指数、查询日期、趋势、来源占比及原文链接）。单选用数组，时间按本地 yyyy-MM-dd HH:mm。运行 node collector/sync.mjs 仅预览。此版按完整首测设计，缺少链接或占比会停止，不能用占位值继续。
6. 确认预览与候选相关性后，将 EXPECTED_NEW 和 EXPECTED_FIELDS 设为核准数量。仅对该任务运行 node collector/sync.mjs --apply。禁止多进程并行。中断后先检查断点及原表，写入结果不明时不得重复提交。已核实创建的行按词键跳过。⑧只验可见性，隐藏字段按 ID 回原表核对。完成后重新预览应无新增和修改。
7. node --test collector/*.test.mjs 运行合成测试。界面识别和滑动仍需 Codex 逐屏判断，尚未验证无人值守、隔离测试表和多词运行。

## v3 断点与复核

- index-queue.mjs 生成独立待测列表。优先本轮实际命中词，按同日、同 ID、同原文及已回读状态跳过，归一化碰撞另审。不要因⑦为空而把指数队列当作已完成。批量运行须符合本轮用户授权。
- index-panel.ps1 针对 900×1600 的 MuMu 微信指数对比面板。私有目录中的 reference.png 是当前界面已验证的暂无数据样本。只在这个尺寸及版式使用。每次离开面板立即停止，截图存在仅表示有待核验证据。逐项比对输入框原词，尤其检查英数混输丢字。异常不能当作暂无数据。比较页分别点击两个周期柱图读精确提示，再点目标行进入单词页看曲线和来源图例，零值还要核对脚注。
- index-sync.mjs 默认预览，--apply 仅回填已核对的 index-reviewed.json。values 按本地断点候选序号或 seed 索引，每项含 word 及 data（单日、7 天均值、30 天均值、7 天趋势、30 天趋势、搜一搜百分数、公众号百分数），明确无数据才用 confirmedEmpty。记录 date 操作日和 day 指数日。不同原值冲突即停，成功才写本机 index-checkpoint.json。classify.mjs 仅按核定 classification.json 补新词分类空白。
- sync.mjs --reconcile 用于已完成的搜一搜断点按新规则补建漏项。须先预览设置 EXPECTED_NEW，禁止再次发起原词搜索。该步骤不可代替指数回读。
- 仍需 Codex 复核截图、数字与原词后制作本地数据，不能直接无人值守运行。含日期数字的词应在普通输入法下输入数字段。测试阶段勿把截图与本地断点提交到 GitHub。

### 合成选题路径示例

原词「实验报告」→ 新词「实验报告格式」→ 学生需要格式示范。先核实该词同周期均值及来源，再看文章有没有完整范例。若缺少示范，可拟「用一份样例看懂实验报告格式」。同批命中的已有词「实验报告模板」只测指数，不更改既有来源。假设素材标题含「实验报告怎么写」，这是标题原句；「实验误差怎么解释」属于推演，未经正文和搜索核实不得填为实测。以上均为合成路径，无真实热度或评分。
独立测词使用 stage 为 index-only 的私有清单，expected 元素包含 id 和搜索关键词。round.ps1 针对已标定的 900×1600 页面和本机参考图，在对比面板读取两个周期均值，再进入单词页取趋势和来源。需保持参考词与布局一致，停止时先核实当前屏幕。ready 仅代表截图完成，必须逐张核验原文、周期和数值后才能进入 index-reviewed.json。写入仍用 index-sync.mjs，逐行复核 ID，不覆盖旧数据。在本地证据目录创建 paused 可在下一词前暂停。
audit.mjs 只读检查私有目录中的初始表 current.json、最终表 checked.json、两批本地核验记录与断点，全部一致后生成离线 HTML。表格模板不含业务数据。请使用批次独立目录，避免跨日复用截图。趋势为曲线形态判读，非接口返回。
