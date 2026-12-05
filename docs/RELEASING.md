# Releasing

## 版本策略

修身记在 `0.x` 阶段按 SemVer 发版：

- **patch**：文案、样式、bug 修复，不改变数据格式。
- **minor**：新功能、交互调整，可能包含向后兼容的数据迁移。
- **major**：备份格式、存储结构或公开行为发生不兼容变化。

## 发布前

- [ ] `node run-tests.mjs` 全绿
- [ ] 关键页面在 320 / 375 / 430 宽度复测
- [ ] `REGRESSION.md` 追加本轮记录
- [ ] `CHANGELOG.md` 写入版本、日期和变更
- [ ] 确认公开仓没有后端、部署配置、真实密钥或个人记录
- [ ] 确认 Demo 构建产物只有 `index.html`、`check-env.html`、`.nojekyll`

## 发布

```bash
git switch main
git pull --ff-only
# 确认 CHANGELOG 已更新
git tag -a v0.1.0 -m "v0.1.0"
git push origin v0.1.0
```

然后在 GitHub Releases：

1. 选择刚推的 tag。
2. 标题用 `v0.1.0`。
3. 说明分 `Added / Changed / Fixed / Known limits`。
4. 附线上 Demo 和 `CHANGELOG.md` 链接。
5. 发布后把 `main` 回合到 `develop`。

## 发布后

- 确认 GitHub Pages 部署成功，Demo 可打开。
- 确认 README 的 Demo 链接、版本 badge 和 release 链接正确。
- 观察 1–2 周 issue / discussion，再决定下一个 minor 的范围。
- 安全修复不等待常规节奏，直接 patch release。

## 备份格式变更

如果修改 JSON 备份格式：

1. 提升 `version`。
2. 保留旧版本导入路径。
3. 在 `CHANGELOG` 写清兼容性。
4. 增加迁移测试，不能只测新格式。