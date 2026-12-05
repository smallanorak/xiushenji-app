# 修身记 · xiushenji

> 给高压知识工作者的四资源账本：把金钱、时间、情感、精力放在同一本账里，少记一点，看清一点。

[中文](README.md) · [English](README.en.md) · [产品口径](PRODUCT.md) · [回归清单](REGRESSION.md)

![修身记首页、统计页、我的页](docs/assets/hero.png)

**不是又一个记账 App。** 它不追求把每一笔消费都记全，也不做社交、排行榜和游戏化打卡；它想解决的是：钱、时间、情绪、精力同时被消耗时，人很难看清自己到底透支在哪。

## 30 秒开始

1. 双击 `xiushenji-demo.html`，不需要安装、不需要登录。
2. 第一次进入只选一个最想看清的资源，60 秒记下第一笔。
3. 周末回到「统计」看四资源净消耗，或生成一份修身报告。

> 在线 Demo：仓库公开并在 Settings → Pages 选择 GitHub Actions 后，访问 `https://smallanorak.github.io/xiushenji/`。当前仓库仍是 private，所以这个地址尚未对外生效。

## 它现在能做什么

- **四资源统一账本**：金钱、时间、情感、精力共用一套流水、额度、成就和等级模型。
- **低门槛记录**：默认分类、情绪/精力默认数量、语音填金额、补记时间与地点。
- **额度预警**：按周/月统计消耗，60% 预警、80% 危险，只提醒不拦截。
- **修身报告**：数据汇总 + 古典语录 + 自省卡，适合写给自己，不适合炫耀。
- **本地优先**：记录先写 IndexedDB，刷新不丢；登录云同步是可选增强。
- **可带走的数据**：CSV 导入/导出，JSON 全量备份与恢复。
- **克制的外观**：六套主题、暗色模式、移动端安全区与 44px 触控热区。

## 界面

| 首页 | 统计 | 我的 |
| --- | --- | --- |
| ![首页](docs/assets/home.png) | ![统计](docs/assets/stats.png) | ![我的](docs/assets/profile.png) |

首次进入会先让用户选一个资源，而不是一次丢出四个表单：

<img src="docs/assets/onboarding.png" alt="首次使用引导" width="280">

## 为什么是四资源

单点工具通常只回答一个问题：钱花在哪、时间去哪了、情绪好不好、精力够不够。修身记把四个问题放在同一时间轴上，让“最近为什么这么累”不再只归因于某一个指标。

三条设计底线：

1. **四资源同构**：数据层共用流水、额度、成就和等级，不为某个资源写特例。
2. **记录即修身**：文言语境、低打扰、不攀比；不做排行榜和社交炫耀。
3. **轻量先行**：单文件 H5 可直接打开；后端、账号、AI 都是可选增强，不反向绑架前端。

## 架构

```text
xiushenji-demo.html      单文件 H5 原型：界面 + 状态 + IndexedDB
constants-*.js           资源 / 分类 / 成就 / 语录常量
core-*.js                纯逻辑：定点计算、成就、导入导出、迁移、同步映射
store-db.js              IndexedDB 封装（DB v2，含升级分支）
test-*.mjs               零依赖 Node 测试
xiushenji-server/        Spring Boot 3 + MySQL/H2 可选后端
scripts/build-pages.mjs  只打包前端 Demo 到 dist/，供 GitHub Pages 发布
```

发布形态仍是单文件，但模块层的纯逻辑会被 Node 测试直接调用；两者的一致性由 `test-html-inline.mjs` 守住一部分。后续会把运行时也收敛到“源码模块 + 构建生成单文件”，避免长期双份逻辑。

## 本地开发与测试

```bash
# 前端：零依赖测试
node run-tests.mjs

# 后端：dev 档使用内存 H2，自动建表
cd xiushenji-server
mvn spring-boot:run -Dspring-boot.run.profiles=dev
mvn test
```

云同步是可选的，默认关闭：

1. 启动后端（默认 `http://localhost:8080`）。
2. 「我的」→「云同步（可选）」→ 填服务器、账号、密码 → 注册或登录。
3. 登录后单条记录自动补推；换设备点「立即同步」拉回远端记录。

更完整的接口、部署与安全边界见 [`DEPLOY.md`](DEPLOY.md)、[`SECURITY.md`](SECURITY.md) 和 [`xiushenji-server/README.md`](xiushenji-server/README.md)。

## 当前边界

- 云同步默认关闭；令牌在 localStorage，只适合自建/个人部署，公网托管前需要升级鉴权。
- 提醒设置目前只保存本机偏好，**没有接入系统通知**，不会真的发送提醒。
- 报告和「智能分析」是规则引擎，不是大模型；接入 LLM 前不会对外称 AI 洞察。
- 没有社区、排行榜、家庭账本、支付和银行直连。
- 记录编辑/删除、回收站、CSV 导入导出、JSON 备份已可用；自动定时同步和跨设备删除墓碑仍在路线图。

## 路线图

- **P0 可信可用**：真机验证、首笔引导、JSON 备份、移动端键盘与安全区。
- **P1 低负担记录**：资源特有采集方式、微信/支付宝账单导入、周复盘、PWA 与真实提醒。
- **P2 可选托管**：加密同步、托管 beta、隐私说明与账号注销。

## 贡献

欢迎 issue、设计建议和真实使用反馈。开始前请读 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 文档

- 产品口径：[`PRODUCT.md`](PRODUCT.md)
- 变更记录：[`CHANGELOG.md`](CHANGELOG.md)
- 安全边界：[`SECURITY.md`](SECURITY.md)
- 部署与运维：[`DEPLOY.md`](DEPLOY.md)
- 回归清单：[`REGRESSION.md`](REGRESSION.md)
- 后端说明：[`xiushenji-server/README.md`](xiushenji-server/README.md)

## License

MIT License，见 [`LICENSE`](LICENSE)。Copyright 2026 smallanorak。