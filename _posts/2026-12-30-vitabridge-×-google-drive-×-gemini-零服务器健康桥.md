---
title: VitaBridge × Google Drive × Gemini 零服务器健康桥
date: 2026-12-30 22:29:00 +08:00
---

零 VPS、不改 VitaBridge 源码，利用 **VitaBridge 内置 Webhook → Google Apps Script (GAS)** 将手机健康数据自动写入你自己的 Google Drive 三件套，再配合 **Gemini Scheduled Actions（定时操作）** 实现每日定时巡检与随时追问。

## 生成的 Google Drive 三件套

脚本首次运行 `setup()` 后，会在你的 Google Drive 根目录自动创建 `VitaBridge/` 文件夹，包含：

1. **`raw/YYYY-MM-DD.jsonl`**：按天全量原始 Webhook 存档（原样保留 GPS 轨迹与逐点心率采样；单文件超过 8 MB 自动滚动为 `.part2.jsonl`）。
2. **`VitaBridge Health Ledger`（Google Sheet）**：长期结构化台账，按 `(record_type, hc_id)` 自动去重并支持 `deletions`：
    - `Daily_Summary`：按天汇总（最新日期在最上方），重点聚焦**睡眠节律**与**运动/恢复状态**，同时兼容体重/体脂与设备电量。
    - `Sleep_Sessions`：每次睡眠记录（跨夜归属日规则与 VitaBridge App 一致）。
    - `Workouts`：每次训练明细（含标题、备注、分段数、GPS 点数）。
    - `Events_Log`：即时事件日志（`morning_wakeup`、`scale_weighed`、`test_ping` 等）。
    - `Records_Index` / `Deliveries`：去重与幂等索引表（系统维护，无需手动编辑）。
3. **`VitaBridge 近14天健康简报`（Google Doc）**：每次同步自动刷新，含预计算好的 **7 日基线均值**、**最新日 / 昨日与 7 日基线对比**、**熬夜/恢复异常预警信号**、**近 14 天逐日明细**、**训练备注**，以及通过 Google Calendar 自动同步的 **昨日日程回顾 + 今日课表与可用空档 + 未来 7 天考试/DDL 倒计时**，专为 Gemini 原生 `@Google Drive` 连接器优化。

***

## 第一步：部署 Google Apps Script（约 3 分钟）

1. 打开 [script.google.com](https://script.google.com/)，点击 **「新项目」**，命名为 `VitaBridge Drive Bridge`。
2. 打开单文件打包产物 [`VitaBridgeGasBridge.gs`](https://github.com/extrisha/extrisha.github.io/blob/main/assets/files/VitaBridgeGasBridge.gs)（[直接下载](/assets/files/VitaBridgeGasBridge.gs)），全选复制并覆盖粘贴到 GAS 编辑器的 `Code.gs` 中，按 `Ctrl+S` 保存。
    - _如果你使用 `clasp` 命令行工具，也可以直接推送 `src/` 下的 4 个 `.gs` 文件和 `src/appsscript.json`。_
3. 在编辑器顶部函数下拉框选择 **`setup`**，点击 **「运行」**：
    - 首次运行（或升级新增 Google Calendar 权限后）会弹出 Google 账号授权提示，点「查看权限 → 高级 → 转至 VitaBridge Drive Bridge（不安全）→ 允许」（需要 Drive / Sheets / Docs 以及只读 Calendar 权限）。
    - 运行完成后，在底部 **「执行日志」** 里可以看到：
        - `Drive 根目录` / `台账 Google Sheet` / `Gemini 14天简报 Doc` 链接
        - `Google Calendar 状态`（已纳入的主/副日历名称与近期日程数）
        - 自动生成的 64 位随机 **`Webhook 密钥 (key)`**
4. （推荐）运行一次 **`setupDailyCalendarTrigger`**：安装一个每天早上 **07:30** 自动刷新简报的云端定时任务，确保即使手机早上还没来得及同步，简报里的「今日课表与空档 + 考试倒计时」也会按时切到今天。
5. （可选）如果你已把课表/考试/活动导入 Google Calendar（如从 WakeUp 课程表或教务系统导出 `.ics` 导入为独立副日历 `课表` / `考试`），脚本会自动拉取全部可见日历并过滤默认节假日/生日日历。如需手动指定只读某几个日历，可在 GAS 左侧「项目设置 → 脚本属性」添加 `CALENDAR_INCLUDE`（英文逗号分隔，如 `主日历,课表,考试`）或 `CALENDAR_EXCLUDE`。
6. 点击右上角 **「部署 → 新建部署」**（升级更新时点 **「管理部署 → 编辑 → 新版本 → 部署」** 以保持 URL 不变）：
    - 类型选择：**网页应用（Web App）**
    - 执行身份：**我（Me）**
    - 谁可以访问：**任何人（Anyone）**（安全由 64 位随机 `?key=...` 密钥保护）
    - 点击「部署」，复制生成的 Web App URL（形如 `https://script.google.com/macros/s/AKfycb.../exec`）。
7. 把第 3 步日志里的 `?key=...` 拼到 URL 末尾，得到最终 Webhook 地址：

    ```text
    https://script.google.com/macros/s/AKfycb.../exec?key=你的64位密钥
    ```

    > ⚠️ **安全提示**：此完整 URL 等同于写入凭证，请妥善保管，不要发到公开渠道。另外由于 GAS `ContentService` 限制，即使密钥错误也会返回 HTTP 200（响应体里为 `{"ok":false,"error":"unauthorized"}`），所以首次联调请务必在 `Events_Log` 中核对是否真的写入了 `test_ping`。

***

## 第二步：配置手机端 VitaBridge（v0.2.8）

1. 打开手机上的 **VitaBridge → 设置 → 导出与推送 → Webhook 推送**。
2. 开启开关并填写：
    - **Webhook URL**：粘贴上面拼好 `?key=...` 的完整 URL
    - **Bearer Token**：留空（GAS 读不到自定义 Header）
    - **HMAC Secret**：留空
    - **同步频率**：建议 `30 分钟` 或 `1 小时`
    - **即时事件推送**：按需开启 `morning_wakeup` / `scale_weighed`
3. 点击 **「测试 Webhook」**：
    - App 显示 `HTTP 200`；
    - 打开 Google Drive 里的 `VitaBridge Health Ledger` → `Events_Log` 工作表，确认出现一条 `test_ping` 记录即表示鉴权与通路全部成功。
4. 点击 **「立即同步」**，等待几秒后打开 `VitaBridge 近14天健康简报`（Google Doc），核对今日睡眠/步数/心率是否与 VitaBridge 看板一致。

> 💡 如果你在国行手机上偶尔关闭代理，VitaBridge 的 `WorkManager` 不会推进 Health Connect 游标，会在网络恢复后自动补推，不会丢数据。

***

## 第三步：配置 Gemini Scheduled Actions（定时巡检）与日常追问

在 Gemini App / 网页端确保已开启 **Google Workspace 扩展（Google Drive）**。

### 1. 每日晨间健康巡检（Scheduled Action）

在 Gemini 中新建一条定时操作（例如：**每天 09:00**）：

```text
请从我的 Google Drive 读取文档《VitaBridge 近14天健康简报》，结合里面的健康数据与 Google Calendar 日程帮我做今日晨间巡检：
1. 先核对「最后同步时间」，如果超过 24 小时提醒我检查手机 VitaBridge 同步。
2. 结合「近 7 天基线」「最新日/昨日对比」和「自动检测异常信号」，评估昨晚睡眠节律、恢复状态（RHR/HRV/血氧），并对照「昨日日程回顾」分析昨晚熬夜或疲劳的可能诱因。
3. 结合「今日安排」「早起/早八提醒」「重要节点倒计时（考试/DDL/活动）」与「今日白天可用空档」：
   - 明确指出今天有没有精力风险或明日早八/考试压力；
   - 在今日可用空档里给出最合理的午睡或运动时间建议，以及今晚建议入睡时间。
4. 用简洁的中文要点输出，控制在 300 字以内，不要修改任何 Drive 文件。
```

### 2. 每周复盘简报（Scheduled Action）

新建第二条定时操作（例如：**每周日 21:00**）：

```text
请从我的 Google Drive 读取文档《VitaBridge 近14天健康简报》，对比最近 7 天与前 7 天的变化，帮我写一份每周健康复盘：
1. 睡眠规律性：平均入睡时间、平均时长、熬夜/不足天数的变化趋势。
2. 运动与负荷：本周训练次数、总时长、类型分布与日均步数。
3. 恢复趋势：静息心率 RHR、HRV、血氧整体是改善还是疲劳累积。
4. 给出下周最值得执行的 2 条具体改进建议（不要修改任何 Drive 文件）。
```

### 3. 随时深度追问（日常对话 / 自定义 Gem）

- 查近 14 天：直接说 `参考 Google Drive 里的《VitaBridge 近14天健康简报》，帮我看看这周练完腿后 HRV 恢复得怎么样？`
- 查更长历史（>14 天）：直接说 `参考 Google Drive 里的表格《VitaBridge Health Ledger》的 Daily_Summary 和 Workouts，分析我近两个月的睡眠与跑步趋势。`

***

## 本地开发与维护命令

```powershell
# 运行核心聚合、睡眠归属、去重删除与简报渲染单元测试
node --test tests\aggregator.test.mjs


# 重新打包单文件 dist\VitaBridgeGasBridge.gs
node scripts\bundle-for-gas.mjs
```

如需在修改聚合规则后重算历史台账，只需在 GAS 编辑器里手动运行一次 **`rebuildAllFromLedger()`** 即可从 `Records_Index` 无损重建全部 `Daily_Summary` 和 `VitaBridge 近14天健康简报`。
