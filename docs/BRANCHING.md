# Branching

公开仓采用轻量的 trunk + integration 模型，不引入复杂的 GitFlow。

## 分支

| 分支 | 用途 | 规则 |
| --- | --- | --- |
| `main` | 稳定、可发布 | 受保护；只接受通过 CI 的 PR 或维护者发布提交 |
| `develop` | 下一版本集成 | 日常功能合并到这里；通过 CI 后可发 release PR |
| `feat/*` | 新功能 | 从 `develop` 切出，合并回 `develop` |
| `fix/*` | 修复 | 从 `develop` 切出；紧急修复可从 `main` 切出并同时回合并 |
| `docs/*` | 文档 | 可直接对 `develop` 提 PR |

## 日常流程

```bash
git switch develop
git pull --ff-only
git switch -c feat/weekly-review
# 修改、测试、提交
git push -u origin feat/weekly-review
```

然后在 GitHub 向 `develop` 开 PR。PR 需要：

- `node run-tests.mjs` 通过
- 320 / 375 / 430 宽度至少走一遍核心流程
- 不包含后端、部署配置、真实密钥或个人记录

## 发布流程

1. 从 `develop` 向 `main` 开 release PR。
2. 更新 `CHANGELOG.md` 的版本号和日期。
3. 合并后打 annotated tag：`v0.x.y`。
4. 在 GitHub Releases 写发布说明，附 Demo 链接和已知边界。
5. `main` 的 push 会触发 Pages 部署；确认线上 Demo 可用。
6. 把 `main` 回合到 `develop`，避免分支漂移。

## 版本号

- `0.x`：快速迭代，允许 minor 版本调整数据结构。
- `1.0`：数据模型、备份格式和公开 API 稳定后再考虑。
- 修复用 patch，新增能力用 minor，破坏性变更用 major。

## 保护建议

`main` 至少开启：

- 禁止 force push 和删除
- 要求 CI 通过
- 要求对话解决
- 维护者可以自我合并，但发布前必须本地跑完整回归

`develop` 不强制 PR 审查，但要求 CI 通过，保持集成分支随时可发布。