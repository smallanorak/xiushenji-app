# 修身记（xiushenji）

把**金钱、时间、情感、精力**四种个人资源统一记账的修身自律工具。记的是数字，修的是自身。

不是只记钱的记账 App，也不是单点番茄钟或情绪日记，而是「四资源统一账本 + 修身成长体系」：同一套流水、额度、成就、等级、报告，四种资源同构。

---

## 仓库结构

```
xiushenji/
├── xiushenji-demo.html      # 单文件 H5 原型（双击即用，IndexedDB 本地存储）
├── constants-*.js           # 模块层：四资源 / 成就 / 语录常量
├── core-*.js                # 模块层：纯逻辑（定点计算、成就、导出、快捷记账、迁移、云同步映射）
├── store-db.js              # 模块层：IndexedDB 封装（DB v2，含升级分支）
├── dom-safe.js / index.js   # 渲染安全与统一出口
├── test-*.mjs / run-tests.mjs # 零依赖测试（Node 内置 assert）
├── sync-smoke.mjs           # 对着真实后端跑一遍同步链路（注册/上传/分页/编辑/删除）
├── check-env.html           # 真机能力自检页（IndexedDB / 语音 / 通知 / CSS）
├── xiushenji-server/        # 后端（Spring Boot 3.3.5 + JDK 17 + MySQL/H2）
├── SECURITY.md              # 安全边界、漏洞报告与部署基线
├── LICENSE                  # Apache License 2.0
├── .env.example             # 服务端环境变量示例（真实 .env 已被忽略）
├── REVIEW.md ~ REVIEW5.md   # 五轮审核记录；REVIEW4/5 含安全细节，目前仅本地保留
├── REGRESSION.md            # 真机矩阵回归清单
├── DEPLOY.md                # 原型静态部署、云同步与运维说明
└── PRODUCT.md               # 产品基线（四资源、分类、成就、等级口径）
```

## 快速开始

**先看原型**：直接双击 `xiushenji-demo.html`，无需安装任何东西。

**跑测试**：

```bash
node run-tests.mjs          # 9 个测试文件：定点/成就/导出/导入/快捷/迁移/同步/HTML 一致性（含报告口径与账号隔离）/对比度
```

**起后端**：

```bash
cd xiushenji-server
mvn spring-boot:run -Dspring-boot.run.profiles=dev   # dev 档：内存 H2，自动建表
mvn test                                             # 48 个用例（21 API + 5 可信代理 + 4 限流 + 13 启动守卫 + 3 报告口径 + 2 就绪探针）
```

详细接口、表结构与取舍见 [`xiushenji-server/README.md`](xiushenji-server/README.md)。

**验证云同步**（后端已启动）：

```bash
node sync-smoke.mjs http://localhost:8080
```

它会用与浏览器完全相同的映射函数，跑注册 → 上传 → 分页拉取 → 合并 → 编辑 → 删除。

## 云同步怎么用

云同步是**可选增强**，默认关闭，不登录照常记账。

1. 启动后端（默认 `http://localhost:8080`）。
2. 双击打开原型 → 「我的」→「云同步（可选）」→ 填服务器地址、账号、密码 → 注册或登录。
3. 登录后每条记账会自动后台补推；换设备/清缓存后点「立即同步」会把远端记录拉回本地。

边界说清楚：

- **本地优先**：记账、编辑、删除永远先写 IndexedDB，网络失败只标 `dirty`，下一轮同步补。
- **拉取补齐 + 按更新时间传播**：拉取只补齐本地没有的记录；已绑定记录按 `updatedAt` 传播远端修改，不整库覆盖。本地有未推送改动时本地优先，由下一轮 PUT 覆盖远端。
- **clientId 优先绑定**：同一条记录优先用 `clientId` 做幂等绑定；只有远端和本地都没有 `clientId` 的旧数据才退回内容指纹，避免合法重复记录被误合并。
- **两端会传播**：远端改过的记录（`updatedAt` 变了）会覆盖到本地；远端删掉的记录在本地进回收站（7 天内可恢复），不物理删除。
- **错误分级**：网络/5xx 标 `dirty` 下轮重试；4xx 内容不合法则记 `syncError` 并暂停重试，改过之后自动恢复；PUT 遇 404 说明远端已删，自动转为重新新增。
- **不上 demo**：内置示例数据带 `demo` 标记，不参与同步。
- **令牌在 localStorage**：仅适合自建/个人部署；公网部署请上 HTTPS、用 `XIUSHENJI_CORS_ORIGINS` 收紧来源，并按 `XIUSHENJI_TRUSTED_PROXIES` 显式登记入口代理。
- **限流 IP 默认可信直连来源**：`forward-headers-strategy=none`，不信任 `X-Forwarded-For`；只有请求直接来自可信代理 CIDR 时才解析该头。
- **仍缺**：自动定时同步、真实推送、跨设备删除墓碑（当前靠「完整拉取 + remoteId 不存在」判定，删除量大时全量拉取的代价偏高）。

## 当前进度

| 阶段 | 状态 |
| --- | --- |
| P0 原型加固 | ✅ 刷新不丢、记一笔同步、删除回算、空态、成就不回退；XSS 转义、金额定点、限额校验 |
| P1 工程化 | ✅ 纯逻辑抽模块 + 零依赖测试、首屏差异化、月视图/导出、自省卡片与部署说明、真机自检页 |
| P2 后端与账号 | 🚧 已完成：流水/额度/成就/统计/报告 API（服务端重算）、DB v2 迁移、一键快捷记账、原型云同步（登录/自动补推/拉取补齐/两端编辑与删除传播/错误分级）；待做：自动定时同步、真实推送 |
| P3 智能增强 | ⬜ LLM 个性化报告（接入前对外只称「规则汇总」） |

## 三条设计底线

1. **四资源同构**：不为某个资源配置写特例分支，新增资源走配置。
2. **记录即修身**：克制文言语境，不做浮夸游戏化、不做社交攀比。
3. **轻量先行**：原型零依赖可双击运行；后端是可选增强，不反向绑架前端。

## 非目标

不做社区、排行榜、社交分享、家庭共同账本、支付与理财交易、打卡任务广场。

## 文档

- 产品口径：[`PRODUCT.md`](PRODUCT.md)
- 安全边界与漏洞报告：[`SECURITY.md`](SECURITY.md)
- 最新审核与修复复测：`REVIEW5.md`（本地未跟踪，含安全细节；公开历史见 [`REVIEW.md`](REVIEW.md) ~ [`REVIEW3.md`](REVIEW3.md)）
- 回归清单：[`REGRESSION.md`](REGRESSION.md)
- 原型部署与运维：[`DEPLOY.md`](DEPLOY.md)，环境变量模板：[`.env.example`](.env.example)
- 后端说明：[`xiushenji-server/README.md`](xiushenji-server/README.md)

## 许可证

Apache License 2.0，见 [`LICENSE`](LICENSE)。Copyright 2026 smallanorak。