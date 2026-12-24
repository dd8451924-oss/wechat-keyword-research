# Automate WeChat keyword research and sync results to Feishu Base

[07D 操作手册 · Keyword research guide](操作手册.md)

**Emulator PC (B)** — Read [AGENTS.md](AGENTS.md), [TASKS.md](TASKS.md) and the [data contract](接口规范.md). Resume the pilot checkpoint and follow B3a–B5a in the v3 handoff. PC B owns collection and Feishu writes. PC A reviews results. Keep all live data outside this public repository.

Two Codex sessions operated by the same owner will validate WeChat Search (微信搜一搜) and WeChat Index (微信指数) collection on a dedicated Windows desktop running an Android emulator. Editors need to compare search demand, identify underserved topics and select target keywords for WeChat Official Account articles.

## Scope and deployment

- Run on a separate Windows machine. Leave the owner's current workstation untouched. The owner will provide a dedicated WeChat account and handle sign-in. Emulator choice is open pending compatibility tests.
- Use emulator-local controls without taking over the Windows mouse, keyboard, focus or clipboard. Verify operation with the emulator in the background.
- Use permitted interfaces and visible results only. Pause for human intervention on verification prompts, access restrictions or unexpected screens. Keep credentials, sessions, screenshots, production identifiers and live datasets out of GitHub.

## Collection workflow

1. Read all pages of the Feishu Base keyword table. Use view ⑦ for user-selected WeChat Search tasks. Independently check WeChat Index for every existing keyword (initially 166) and every newly saved keyword, even when view ⑦ is empty. Track missing fields per record.
2. Enter each keyword and capture 下拉联想词 in display order before submitting. After submission, record 微信相关搜索 separately. Preserve the original Chinese text.
3. Look up each exact term in 微信指数, including the seed and matches to existing records. Verify writes against each record ID. Never copy a parent score to its children. Capture 微信指数, 7天平均指数, 30天平均指数, 查询日期, 7天趋势, 30天趋势, 搜一搜占比（%） and 公众号占比（%）. Use the 30-day source breakdown. Store percentages as numbers from 0 to 100. Distinguish index values from search counts. Document how chart trends are classified and flag uncertain readings.
4. Where available, open 文章 → 最热 and collect the leading relevant 对标文章链接. Record unavailable fields explicitly in the run report. Never substitute zeros for missing values.
5. Deduplicate suggestions against existing records and queued terms, retaining parent, root, group, source and discovery depth. For example, a synthetic chain could be 教学论文 → 教学论文选题 → 小学数学教学论文选题. Save relevant discoveries in view ⑧ for manual selection before the next round (maximum two rounds), prevent cycles and persist progress across restarts. Support configurable run limits and resuming later.
6. Preview changes before sync. Match existing records by ID and keyword, fill blanks only, preserve formulas and manual edits, and recheck duplicates before creating new rows. Read back writes and report conflicts. Track partial completion separately from confirmed no-data results.
7. For editorial review, compare terms within the same topic and time window. Suggest search intent, content gaps with supporting article evidence, and 1–5 scores for relative popularity, user intent and content gap. Preserve existing weighted formulas. Keep recommendations distinguishable from observed metrics.

## First milestone and acceptance tests

- [ ] Demonstrate a 10-keyword pilot on the target machine. Compare each captured field against a manual check and report errors, unavailable data and resource usage.
- [ ] Demonstrate pause and resume after an interruption, a repeated term and a circular suggestion chain. A second sync must create no duplicates or overwrite populated cells.
- [ ] Verify writes in a test Base before production rollout. Provide setup instructions, a sample configuration with placeholders and reproducible tests using synthetic data.
- [ ] After the pilot, verify index coverage for all original and newly saved terms. Group topic ideas by the actual user search and preserve discovery paths. Only expand user-selected terms. Report completed, partial, unavailable and blocked records separately, alongside newly discovered and duplicate terms.

## Current status and handoff

Local prototypes have read the original queue, tested multi-level deduplication on synthetic inputs and previewed selected updates. The emulator pilot has verified dropdown extraction and task status changes. Full index collection and unattended operation still require validation. The first deliverable from the emulator PC is a single-keyword pilot and a feasibility report showing which fields are accessible on the target emulator, which require visual recognition and which still require manual review.
