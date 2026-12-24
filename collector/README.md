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
