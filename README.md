# 修身记 · xiushenji

> 给高压知识工作者的四资源账本：金钱、时间、情感、精力记在同一本账里，填得少，看得清。

[English](README.en.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Support](SUPPORT.md) · [架构](docs/ARCHITECTURE.md)

[![CI](https://github.com/smallanorak/xiushenji-app/actions/workflows/ci.yml/badge.svg)](https://github.com/smallanorak/xiushenji-app/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/demo-online-5B8C85)](http://www.nohub.site/xiushenji/)
[![Release](https://img.shields.io/github/v/release/smallanorak/xiushenji-app?display_name=tag&sort=semver)](https://github.com/smallanorak/xiushenji-app/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-5B8C85)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-5B8C85)](CONTRIBUTING.md)

![修身记首页、统计页、我的页](docs/assets/hero.png)

**不是又一个记账 App。** 它不追求把每一笔消费都记全，也不做社交、排行榜和游戏化打卡；它想解决的是：钱、时间、情绪、精力同时被消耗时，人很难看清自己到底透支在哪。

> 本仓库只包含 H5 前端。云同步后端单独私有维护，不随本仓库发布；下面的 Demo 和本地运行都不需要后端。

## 维护状态

- **当前版本**：`v0.2.0`（2026-12-18），新增今日修身签、生辰排盘、九套主题与微信小程序 MVP；可日常使用，仍在快速迭代。
- **分支模型**：`main` 稳定可发布，`develop` 集成下一版本；详见 [`docs/BRANCHING.md`](docs/BRANCHING.md)。
- **发布节奏**：按需发布，不承诺固定周期；版本和兼容性见 [`CHANGELOG.md`](CHANGELOG.md)。
- **反馈入口**：使用问题去 Discussions，可复现 bug 去 Issues；安全问题和商业支持边界见 [`SUPPORT.md`](SUPPORT.md)。
- **维护方式**：单人维护、公开路线图、release + tag；欢迎小步 PR，不接受大重写。

## 30 秒开始

1. 双击 `xiushenji-demo.html`，不需要安装、不需要登录。
2. 第一次进入只选一个最想看清的资源，60 秒记下第一笔。
3. 周末回到「统计」看四资源净消耗，或生成一份修身报告。

在线 Demo：`http://www.nohub.site/xiushenji/`。

## 它现在能做什么

- **四资源统一账本**：金钱、时间、情感、精力共用一套流水、额度、成就和等级模型。
- **低门槛记录**：默认分类、情绪/精力默认数量、语音填金额、补记时间与地点。
- **今日修身签**：按日期和近 7 日账本状态生成，同一天结果稳定；四资源各给一句「宜 / 忌」，取《周易》《论语》等经典意象，只作自省提示，不做预测。
- **生辰排盘**：录入出生年月日时与出生地，按节气、真太阳时排四柱，展示五行明字、藏干与日主强弱参考；只讲传统历法，不输出吉凶、财运、健康或投资结论。
- **额度预警**：按周/月统计消耗，60% 预警、80% 危险，只提醒不拦截。
- **修身报告**：数据汇总 + 古典语录 + 自省卡，适合写给自己，不适合炫耀。
- **本地优先**：记录先写 IndexedDB，刷新不丢；没有后端也能完整使用。
- **可带走的数据**：CSV 导入/导出，JSON 全量备份与恢复。
- **克制的外观**：九套主题（青灰、暖秋、翠竹、水蓝、樱花粉、奶油黄、藕荷紫、暗夜、跟随系统）、移动端安全区与 44px 触控热区。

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
core-*.js                纯逻辑：定点计算、成就、导入导出、迁移、同步映射、今日修身签、八字排盘
store-db.js              IndexedDB 封装（DB v2，含升级分支）
test-*.mjs               零依赖 Node 测试
scripts/build-pages.mjs  只打包前端 Demo 到 dist/，供 GitHub Pages 发布
```

发布形态仍是单文件，但模块层的纯逻辑会被 Node 测试直接调用；两者的一致性由 `test-html-inline.mjs` 守住一部分。

## 本地测试

```bash
node run-tests.mjs
```

再打开 `xiushenji-demo.html`，在 320 / 375 / 430 宽度各走一遍「选资源 → 记一笔 → 看统计」。

## 当前边界

- 本仓库没有后端；云同步入口保留，但未配置服务器时只使用本机数据。
- 提醒设置目前只保存本机偏好，**没有接入系统通知**，不会真的发送提醒。
- 报告和「智能分析」是规则引擎，不是大模型；接入 LLM 前不会对外称 AI 洞察。
- 没有社区、排行榜、家庭账本、支付和银行直连。
- 生辰排盘只展示四柱、五行明字与日主强弱参考，不输出吉凶、财运、健康、投资结论；生辰信息只存本机，不进入 CSV、云同步和 JSON 全量备份。
- JSON 备份是明文文件，恢复采用合并 + `clientId` 去重，不删除本机已有记录。

## 路线图

- **P0 可信可用**：真机验证、首笔引导、JSON 备份、移动端键盘与安全区。
- **P1 低负担记录**：资源特有采集方式、微信/支付宝账单导入、周复盘、PWA 与真实提醒。
- **P2 可选托管**：加密同步、托管 beta、隐私说明与账号注销。

## 贡献

欢迎 issue、设计建议和真实使用反馈。开始前请读 [`CONTRIBUTING.md`](CONTRIBUTING.md)。第一次贡献可以从 [`good first issue`](https://github.com/smallanorak/xiushenji-app/labels/good%20first%20issue) 开始。

## 文档

- 产品口径：[`PRODUCT.md`](PRODUCT.md)
- 变更记录：[`CHANGELOG.md`](CHANGELOG.md)
- 路线图：[`ROADMAP.md`](ROADMAP.md)
- 架构说明：[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- 分支模型：[`docs/BRANCHING.md`](docs/BRANCHING.md)
- 发布流程：[`docs/RELEASING.md`](docs/RELEASING.md)
- 回归清单：[`REGRESSION.md`](REGRESSION.md)
- 支持范围：[`SUPPORT.md`](SUPPORT.md)

## License

MIT License，见 [`LICENSE`](LICENSE)。Copyright 2026 smallanorak。
