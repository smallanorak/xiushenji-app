# Architecture

> Frontend-only view. The optional sync backend is maintained separately and is not part of this repository.

## 1. Design goal

修身记首先是一个**能直接打开的单文件 H5**，其次才是一个可测试、可扩展的代码库。这个顺序决定了架构：

1. 用户双击 `xiushenji-demo.html` 就能用，不需要安装、构建或后端。
2. 纯逻辑必须能在 Node 里直接测试，不依赖 DOM。
3. 后端、账号、云同步都是可选增强，不能反向绑架前端。

## 2. Layers

```text
constants-*.js      静态配置：资源、分类、成就、语录
core-*.js           纯逻辑：定点金额、成就、导入导出、迁移、同步映射
store-db.js         IndexedDB 持久化，不含业务计算
dom-safe.js         渲染安全：转义、安全插入
xiushenji-demo.html 运行时：页面结构 + 样式 + 状态 + 事件
test-*.mjs          Node 原生 assert 测试
```

`index.js` 是模块层统一出口，页面和测试只从入口引用，避免散落依赖内部文件。

## 3. Runtime and module mirror

`xiushenji-demo.html` 目前内联了运行时逻辑，`core-*.js` 等模块主要供 Node 测试调用。`test-html-inline.mjs` 会检查两边关键行为一致，降低“双份逻辑”漂移的风险。

这是一个有意的过渡方案：

- 优点：单文件零依赖，移动端直接打开，测试仍可覆盖纯逻辑。
- 代价：HTML 与模块层存在重复，修改时需要同步。
- 下一步：把运行时收敛为“源码模块 + 构建生成单文件”，让单一源码成为唯一事实来源。

## 4. Data model

一条记录的核心字段：

```js
{
  id, clientId, resourceType, type, category, icon, color,
  amount, unit, location, note, time, createdAt, updatedAt,
  deletedAt, dirty, remoteId
}
```

- `resourceType`：`money` / `time` / `emotion` / `energy`。
- `type`：`expense`（耗）或 `income`（蓄）。
- `amount`：定点到两位小数，避免浮点累计误差。
- `time`：内存中是 `Date`，IndexedDB 中存毫秒时间戳。
- `clientId`：客户端幂等键，用于导入去重和未来同步。
- `deletedAt`：回收站标记；删除不立即物理清除。

额度、成就、主题和提醒偏好是独立状态，不写进单条记录。

## 5. Persistence

- **IndexedDB**：数据库 `xiushenji_db`，版本 `2`，store `records`，索引 `time`、`resourceType`、`type`。
- **升级路径**：`onupgradeneeded` 按 `oldVersion` 逐级迁移；v1 → v2 会规范化金额和毫秒时间戳。
- **localStorage**：主题、额度、成就进度、提醒设置、引导标记等轻量偏好。
- **失败降级**：IndexedDB 不可用时提示“仅本次会话”，不静默丢数据。

## 6. Data flow

```text
用户输入
  → 校验 / 定点化
  → 写入 state.records
  → 计算额度、净额、成就
  → 渲染页面
  → 异步写 IndexedDB
```

导入、备份恢复和未来同步都走同一套 `normalize → merge → recompute → render` 流程，避免各入口各算一套。

## 7. Export / backup

- CSV：适合看和迁移，做公式注入防护，非法行逐条提示。
- JSON：完整备份，包含记录、额度、成就、主题、提醒；恢复按 `clientId` 去重，采用合并而不是覆盖。
- 备份不包含 token、远端绑定和同步临时态。

## 8. Testing

```bash
node run-tests.mjs
```

覆盖：

- 定点金额与格式化
- 成就进度与除零兜底
- CSV 导出 / 导入防护
- 快捷记账
- 数据迁移
- 同步映射
- HTML 内联与模块一致性
- 主题对比度

浏览器端还维护了 onboarding、备份恢复、无障碍、响应式、滚动和触控的专项检查，记录在 `REGRESSION.md`。

## 9. Boundaries

- 没有后端代码、账号体系和服务端鉴权。
- 提醒设置尚未接入系统通知。
- 报告与智能分析是规则引擎。
- 单文件运行时和模块层仍存在重复，收敛构建是后续工作。

## 10. Contributing to architecture

改数据模型前先看 `PRODUCT.md` 和 `docs/BRANCHING.md`；涉及存储结构变更时，必须同时更新迁移分支、测试和 `REGRESSION.md`。