# Changelog

## Unreleased

### Added

- 新增「今日修身签」：按日期与近 7 日四资源状态确定性生成，提供金钱 / 时间 / 情感 / 精力四组「宜 / 忌」，只读账本，不参与额度、成就与等级计算；固定标注文化娱乐与自我提醒属性。
- 新增「樱花粉」「奶油黄」「藕荷紫」三套主题，主题选择扩展为九项。
- 后端档案主题白名单同步支持新增主题。

### Changed

- 补齐公开仓维护状态、分支模型、路线图、支持范围与发布流程。
- Dependabot 改为按 GitHub Actions 分组更新，减少 PR 噪音。
- README 增加在线 Demo、Release 与 good first issue 入口。

## 0.1.0 — 2026-12-05

首个可公开的前端版本。

### Added

- 首次使用引导：只选一个资源，选完直接聚焦首笔金额。
- JSON 全量备份与恢复：记录、额度、成就、主题、提醒设置。
- 完整 README：hero、截图、30 秒开始、边界说明和英文版。
- GitHub Pages 静态 Demo 构建与部署 workflow。
- GitHub Issue 模板、PR 模板、贡献指南与安全说明。
- 公开维护文档：`ROADMAP.md`、`SUPPORT.md`、架构 / 分支 / 发布说明。
- Dependabot（GitHub Actions）与 CODEOWNERS。

### Changed

- README 从「仓库结构优先」改为「产品与使用优先」。
- 四资源同构、额度预警、修身报告和本地优先存储的表述统一。
- 数据导出区补齐 JSON 备份入口。

### Security

- JSON 备份明确为明文文件；恢复采用合并 + `clientId` 去重。
- 公开仓不包含后端、部署配置、真实密钥或内部评审记录。

### Known limits

- 云同步后端不随公开仓发布；未配置服务器时只使用本机数据。
- 提醒设置尚未接入系统通知。
- 报告与智能分析为规则引擎，不是 LLM。
- iOS Safari、Android Chrome 和微信内置浏览器尚未完成真机矩阵。