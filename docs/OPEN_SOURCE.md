# 开源发布边界与拆分说明

当前仓库是**私有开发仓**，同时包含 H5 前端和 `xiushenji-server` 后端。后端暂不公开，因此不能直接把当前仓库改成 public。

## 目标结构

```text
私有仓（当前）  D:\workspaces\xiushenji
  ├─ 前端源码、测试、文档
  ├─ xiushenji-server/        Spring Boot 后端
  ├─ DEPLOY.md / .env.example
  └─ REVIEW*.md               内部评审记录

公开仓（已创建）https://github.com/smallanorak/xiushenji-app
  ├─ H5 前端、纯逻辑模块、前端测试
  ├─ README / CONTRIBUTING / SECURITY / LICENSE
  ├─ docs/assets/
  └─ GitHub Pages 静态 Demo
```

公开仓**不包含**：

- `xiushenji-server/`
- `DEPLOY.md`、`.env.example`、`docker-compose.yml`
- `sync-smoke.mjs` 及后端相关测试
- `REVIEW*.md`、`archive/`
- 任何真实密钥、数据库连接串、运营数据

## 导出公开仓

```bash
node scripts/export-public.mjs --out ../xiushenji-public
```

脚本只按白名单复制文件，并从 `docs/public/` 取公开版 README、CONTRIBUTING、SECURITY 和前端 CI。`dist-public/` 与 `../xiushenji-public` 都不应提交回私有仓。

## 创建公开仓

公开仓已创建：`https://github.com/smallanorak/xiushenji-app`。首次发布使用干净提交，不复制私有仓历史。

后续导出与更新（首次初始化才需要 `git init`；日常更新应在公开仓克隆中覆盖文件后提交，不要重复初始化）：

```bash
node scripts/export-public.mjs --out dist-public
# 将 dist-public 的内容同步到公开仓克隆，保留公开仓的 .git
cd ../xiushenji-app
git add -A
git commit -m "chore: sync public frontend"
git push
```

分支模型：`main` 稳定可发布，`develop` 集成下一版本。发布流程见 `docs/RELEASING.md`。

3. Pages 使用 **GitHub Actions**，由 `Deploy demo to GitHub Pages` 部署。
4. Demo URL：`https://smallanorak.github.io/xiushenji-app/`；About、Topics 已设置，Social preview 用 `docs/assets/hero.png` 手动上传。

## 公开前检查

- [ ] 公开仓文件列表里没有 `xiushenji-server`、`DEPLOY.md`、`.env.example`、`REVIEW*.md`
- [ ] `node run-tests.mjs` 在公开仓通过
- [ ] `node scripts/build-pages.mjs` 产物只有 `index.html`、`check-env.html`、`.nojekyll`
- [ ] README 中的 Demo 链接真实可访问
- [ ] 公开仓没有个人邮箱、本机路径、真实密钥
- [ ] 后端仓库保持 private，且不把公开仓作为 submodule 引入

## 发布节奏

先公开发前端仓和 H5 Demo，收集 20–50 个真实用户；等有留存信号，再考虑小程序客户端或托管服务。后端继续私有迭代，不阻塞前端发布。