# 修身记 · 部署与分发说明

> 定位：单文件 H5 原型（零依赖、零构建）+ 可选的自建同步服务。不登录也能用，数据存本机；登录后在同一账号的多台设备间同步。公网部署前先读 [`SECURITY.md`](SECURITY.md)。

## 一、本地直接使用
双击 `xiushenji-demo.html` 即可在浏览器打开，数据存于本机 IndexedDB，刷新不丢。删除的记录会进「我的 → 回收站」，7 天内可恢复。

## 二、静态托管（让手机也能打开）
任选一个静态托管，把整个 HTML 单文件传上去即可，前端不需要后端：

| 平台 | 做法 | 是否需要账号 |
| --- | --- | --- |
| GitHub Pages | 新建仓库，上传 HTML，Settings → Pages 选分支 | 需要 |
| Vercel / Netlify | 拖拽文件到面板，自动分配 https 域名 | 需要 |
| 内网 / 本地局域网 | 用任意静态服务器（如 `npx serve .`），手机连同一局域网访问 | 不需要 |

> 推荐：GitHub Pages 或 Netlify，拿到 https 链接后可生成二维码贴在桌面/备忘录，扫码即开。

## 三、生成二维码
拿到 https 链接后，用任意二维码生成器（草料二维码等）把链接转成二维码，保存到相册，手机扫码直接打开。二维码仅为入口，不含任何个人数据。

## 四、自省卡片（自留截图，非社交分享）
报告弹窗内点「🖼 自省卡片」，切换到竖版卡片排版，直接整屏截图自留。它是写给自己的复盘，不做排行榜、不做炫耀海报、不做社交转发。

## 五、云同步服务（可选）
不启动服务也能正常记账，只是数据不跨设备。需要同步时：

1. 打包并启动后端（默认 8080，示例用 18080 避免占用）：

   ```bash
   cd xiushenji-server
   mvn -B -q -DskipTests package
   java -jar target/xiushenji-server-0.1.0.jar --spring.profiles.active=dev --server.port=18080
   ```
   本地 dev 档才会启用 H2 内存库与 H2 控制台；不带 `--spring.profiles.active=dev` 时会按生产安全默认启动，需要 MySQL 与环境变量。

2. 打开页面 →「我的」→ 云同步，填服务器地址、账号、密码，注册或登录，点「立即同步」。
3. 换设备时登录同一账号即可拉回记录；未登录时记录只在本机。

### 数据归属与切换账号
- 每条本地记录都带账号归属。**换账号不会删除、也不会上传上一个账号的记录**；记录列表、回收站、额度与成就都只展示当前账号作用域内的数据。
- 远端删除会传播到其他设备，但本地只是移入回收站，不物理删除。

### 生产环境必须覆盖的配置
默认值只服务于本地 `dev` 档；`dev` 档跳过守卫，`test` 档仍校验默认密钥/通配 CORS/H2 控制台（只放宽 H2 数据源），其余档若仍是默认值会**直接拒绝启动**：

| 环境变量 | 说明 |
| --- | --- |
| `XIUSHENJI_JWT_SECRET` | 令牌签名密钥，至少 32 字符；不设置会启动失败，不再有仓库默认值可用 |
| `XIUSHENJI_CORS_ORIGINS` | 允许的前端来源，逗号分隔；生产不允许 `*` |
| `SPRING_PROFILES_ACTIVE=mysql` | 使用 MySQL 档（`DB_URL` / `DB_USER` / `DB_PASSWORD` 走环境变量，Flyway 建表） |
| `DB_URL` | 默认已带 `connectionTimeZone=%2B08:00`；官方 MySQL 镜像默认不加载时区表，不要改成 `Asia/Shanghai`，否则 Flyway 会报 `Unknown or incorrect time zone` |

示例（可复制仓库根目录的 `.env.example` 为 `.env`，该文件已被 Git 忽略；也可直接导出下面的变量）：

```bash
SPRING_PROFILES_ACTIVE=mysql \
XIUSHENJI_JWT_SECRET='<32 位以上的随机串>' \
XIUSHENJI_CORS_ORIGINS='https://your-site.example' \
java -jar target/xiushenji-server-0.1.0.jar
```

> H2 控制台只在 `dev` 档开启；生产档请确认 `spring.h2.console.enabled=false`。

### 健康检查、限流与版本号
- `GET /health`（别名 `/live`）只探进程，返回 `{"status":"UP","version":"0.1.0","time":"..."}`；`GET /ready` 会执行 `SELECT 1`，数据库不通时返回 503。负载均衡用 `/ready`，容器存活探针用 `/live`。版本号可用 `XIUSHENJI_VERSION` 覆盖。
- 登录失败限流：同一「IP + 用户名」5 次失败 / 10 分钟锁 5 分钟，IP 维度另有 50 次/10 分钟宽松上限；注册按 IP 3 次/分钟、20 次/小时。触发后返回 HTTP 429（`AUTH005`）。默认 `server.forward-headers-strategy=none`，**不信任任何 `X-Forwarded-For`**；只有入口代理地址落在 `XIUSHENJI_TRUSTED_PROXIES`（逗号分隔 CIDR，例如 `10.0.0.0/8,172.16.0.0/12`）内，服务才会从右向左取第一个非可信地址作为限流键。代理必须覆盖而不是追加客户端传入的该头。
- 数据库结构由 Flyway 管理；`V1__init.sql` 建表、`V2__idempotency.sql` 给 `record` 补 `client_id` 与唯一索引、`V3__datetime.sql` 把时间列改为 `DATETIME(3)`，老库升级前先备份。

### 服务端备份（MySQL）
- 每日执行 `DB_PASSWORD=... ./scripts/backup-mysql.sh /var/backups/xiushenji`，脚本用 `mysqldump --single-transaction --no-tablespaces`，保留 7 天；备份账号不需要 `PROCESS` 权限。先写 `.sql.gz.tmp`，`gzip -t` 校验通过后才原子改名为正式文件，失败不会留下半截备份。
- 至少做一次恢复演练：`gunzip -c <file>.sql.gz | mysql -h <host> -u <user> -p <db>`，核对记录数与最新一条时间。
- `docker-compose.yml` 提供 app + MySQL 8 的最小本地编排；启动前必须设置 `MYSQL_ROOT_PASSWORD` 与 `XIUSHENJI_JWT_SECRET`，例如 `MYSQL_ROOT_PASSWORD='...' XIUSHENJI_JWT_SECRET='...' docker compose up -d`。未设置时 compose 或启动守卫会直接拒绝，不会用示例密钥起服务。生产请限制端口、在反向代理后上 HTTPS。

## 六、数据归属与备份
- 记录存在本机浏览器 IndexedDB，清除浏览器数据会丢失；导出 CSV 是目前唯一的离线备份方式，「我的 → 数据导出 → 从 CSV 导入记录」可把备份导回（单次上限 500 行，分类必须属于对应资源与收支）。
- 登录后服务端保存一份副本；服务端重建/清库时，客户端会因「远端总量骤降」暂停删除传播，不会反向清空本地。
- 删除先进回收站，7 天后自动清理。

## 七、自检清单（部署前）
- [ ] 双击本地打开，记一笔后刷新仍在
- [ ] 未登录时列表显示内置示例，并注明「记下第一笔后自动隐藏」
- [ ] 删除一条记录后能在「我的 → 回收站」恢复
- [ ] 导出 CSV 中文不乱码
- [ ] 报告弹窗可切换自省卡片并截图
- [ ] 链接为 https（部分浏览器能力要求）
- [ ] 服务端以生产档启动时已设置 `XIUSHENJI_JWT_SECRET` 与 `XIUSHENJI_CORS_ORIGINS`
- [ ] `curl http://<host>:18080/health` 返回 `status=UP`，`/ready` 返回 200
- [ ] 停一次 MySQL，确认 `/ready` 变 503、`/live` 仍 200
- [ ] 导出 CSV 再导入，记录数与内容一致