# 修身记（xiushenji）

把**金钱、时间、情感、精力**四种个人资源统一记账的修身自律工具。记的是数字，修的是自身。

不是只记钱的记账 App，也不是单点番茄钟或情绪日记，而是「四资源统一账本 + 修身成长体系」：同一套流水、额度、成就、等级、报告，四种资源同构。

---

## 仓库结构

```
xiushenji/
├── xiushenji-demo.html      # 单文件 H5 原型（双击即用，IndexedDB 本地存储）
├── constants-*.js           # 模块层：四资源 / 成就 / 语录常量
├── core-*.js                # 模块层：纯逻辑（定点计算、成就、导出、快捷记账、迁移）
├── store-db.js              # 模块层：IndexedDB 封装（DB v2，含升级分支）
├── dom-safe.js / index.js   # 渲染安全与统一出口
├── test-*.mjs / run-tests.mjs # 零依赖测试（Node 内置 assert）
├── check-env.html           # 真机能力自检页（IndexedDB / 语音 / 通知 / CSS）
├── xiushenji-server/        # 后端（Spring Boot 3.3.5 + JDK 17 + MySQL/H2）
├── REVIEW2.md               # 二轮多视角审核报告（问题、修复状态、验收）
├── REGRESSION.md            # 真机矩阵回归清单
├── DEPLOY.md                # 原型静态部署与数据归属说明
└── PRODUCT.md               # 产品基线（四资源、分类、成就、等级口径）
```

## 快速开始

**先看原型**：直接双击 `xiushenji-demo.html`，无需安装任何东西。

**跑测试**：

```bash
node run-tests.mjs          # 6 个测试文件：定点/成就/导出/快捷记账/迁移/HTML 一致性
```

**起后端**：

```bash
cd xiushenji-server
mvn spring-boot:run         # dev 档：内存 H2，自动建表
mvn test                    # 10 个集成用例（H2 + MockMvc）
```

详细接口、表结构与取舍见 [`xiushenji-server/README.md`](xiushenji-server/README.md)。

## 当前进度

| 阶段 | 状态 |
| --- | --- |
| P0 原型加固 | ✅ 刷新不丢、记一笔同步、删除回算、空态、成就不回退；XSS 转义、金额定点、限额校验 |
| P1 工程化 | ✅ 纯逻辑抽模块 + 零依赖测试、首屏差异化、月视图/导出、自省卡片与部署说明、真机自检页 |
| P2 后端与账号 | 🚧 已完成：流水/额度/成就/统计/报告 API（服务端重算）、DB v2 迁移、一键快捷记账；待做：前端接 API 的云同步、真实推送 |
| P3 智能增强 | ⬜ LLM 个性化报告（接入前对外只称「规则汇总」） |

## 三条设计底线

1. **四资源同构**：不为某个资源配置写特例分支，新增资源走配置。
2. **记录即修身**：克制文言语境，不做浮夸游戏化、不做社交攀比。
3. **轻量先行**：原型零依赖可双击运行；后端是可选增强，不反向绑架前端。

## 非目标

不做社区、排行榜、社交分享、家庭共同账本、支付与理财交易、打卡任务广场。

## 文档

- 产品口径：[`PRODUCT.md`](PRODUCT.md)
- 审核与修复记录：[`REVIEW2.md`](REVIEW2.md)
- 回归清单：[`REGRESSION.md`](REGRESSION.md)
- 原型部署：[`DEPLOY.md`](DEPLOY.md)
- 后端说明：[`xiushenji-server/README.md`](xiushenji-server/README.md)