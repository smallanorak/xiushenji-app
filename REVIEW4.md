# 修身记 · 四轮自检与评审（REVIEW4）

> **已过期（2026-12-04 晚）：本报告基于 `05a748c`，其后 `677cb2d` 与本轮修复已改变多项结论（后端用例数、地点上限、启动守卫、同步绑定等）。现状与修复清单以 `REVIEW5.md` 为准，本文件仅作历史记录。**

> 评审时间：2026-12-04
>
> 评审对象：`D:\workspaces\xiushenji`（前端单文件 4,739 行 / 161,759 字节；后端 Spring Boot 3.3.5；前端 9 个测试文件、后端 20 个用例）
>
> 评审方法：全量测试复跑、静态代码走读、HTTP 探针、默认 profile 实启、无头 Edge 双账号实验、文档与产物比对
>
> 前序报告：`REVIEW.md`、`REVIEW2.md`、`REVIEW3.md`。本报告只复述仍然成立或本轮新发现的问题，已闭环项标状态。
>
> **敏感性说明：本文包含默认配置、限流绕过、账号越界等可利用细节。修复前不建议直接推送到公开仓库；本轮只落本地文件，未提交、未推送。**

---

## 0. 结论

**一句话：Next 批次把“能不能用”补上了，但这次自检发现三个“不能放心交给别人用”的硬问题——默认配置能以 dev/H2 直接启动、账号切换只隔离了同步没隔离界面与进度、时间语义完全依赖宿主机时区。功能不缺，缺的是边界和口径。**

必须先处理的 P0：

1. **默认 profile 是 `dev`，生产守卫被整段绕过**：不带任何环境变量 `java -jar`，实际起的是 H2 内存库、默认 JWT 密钥、通配 CORS、开着的 H2 控制台，`/health` 还返回 UP。
2. **账号隔离只做到“不上传、不删除”**：同一浏览器登录 B 后，A 的记录仍然显示在列表里，A 的 50 积分、1 枚成就、额度设置原样继承（额度继承为代码路径，未单独改值实测）。实测 B 页面可见 1 条 A 的记录。
3. **时间语义没有固定**：`LocalDateTime.now()` 跟 JVM 时区走，MySQL 用 `TIMESTAMP` 和 `serverTimezone=Asia/Shanghai`，Jackson 的 `time-zone` 对 `LocalDateTime` 不生效，`/health` 又硬编码东八区，问题被掩盖。

评分（10 分制，仍按“个人项目”而非商业产品校准）：

| 维度 | 分数 | 一句话依据 |
| --- | --- | --- |
| 工程实现 | 7.5 | 定点金额、转义、错误分级、CI、真实联调都在；测试可执行 |
| 架构一致性 | 5.0 | 模块层仍是测试夹具；后端一半 API 前端没接 |
| 数据正确性 | 5.5 | 单资源统计算对；报告跨单位相加，结论失真 |
| 账号与隐私 | 3.5 | 记录/积分/额度在展示层未按账号隔离，实测可复现 |
| 安全 | 4.5 | 口令哈希、JWT 校验本身正确；默认配置与限流边界不合格 |
| 交互易用 | 7.0 | 主流程顺，检索/导入/回收站已补；弹窗键盘体验仍缺 |
| 可访问性 | 7.0 | 对比度、焦点环、reduced-motion 已补；焦点陷阱/Escape/iOS 缩放未补 |
| 可运维 | 5.0 | 有 CI 和 `/health`；不探 DB、不跑 MySQL、无备份、无指标 |
| 产品完整度 | 6.5 | 四资源定位清晰；跨设备成长体系与“洞察→行动”仍未闭环 |

**综合 6.2 / 10：单机自用约 7.5，直接对外约 4.5。**

---

## 1. 本轮自测结果

### 1.1 通过的

| 项目 | 命令 / 方法 | 结果 |
| --- | --- | --- |
| 前端测试 | `node run-tests.mjs` | 9 个测试文件全绿 |
| 后端测试 | `mvn -B -q test` | 20 个用例全绿（14 集成 + 6 启动守卫） |
| 响应式 | 320 / 375 / 640 宽截图与六档宽度检查 | 无横向溢出，四类额度标题单行 |
| 对比度 | `test-theme-contrast.mjs` | 五套主题正文/按钮文字 ≥4.5:1 |
| 首屏 | 375×667、430×932 量测 | “记一笔”在首屏内，不再被折叠线挡住 |

这些不是客套，是这次还能给 6 分以上的原因：

- XSS 主路径仍然收得住：记录分类/地点、报告数字、Toast 分别走 `escapeHtml` 或 `textContent`。
- SQL 全部 `PreparedStatement` 且按 `user_id` 过滤；本轮未发现 IDOR。
- 金额服务端 `DECIMAL(12,2)` + `BigDecimal`，前端定点加法，没有浮点累加。
- 删除有回收站、有远端骤减保险丝；不再“点错即永久消失”。
- CI 双 job 结构正确，前端零依赖、后端 H2 + MockMvc，推送即跑。
- 单文件 161KB / 4,739 行，无外部 CDN/字体依赖，双击可跑的产品形态仍然成立。

### 1.2 本轮发现的不通过项

| 探针 / 实验 | 实际结果 | 性质 |
| --- | --- | --- |
| 无参数启动 jar（端口 18081） | 日志 `The following 1 profile is active: "dev"`；Hikari 连 `jdbc:h2:mem:xiushenji`；H2 console 开启；`/health` 返回 UP | P0 |
| 同浏览器 A 记账后退出，注册 B | A：1 条记录 / 50 积分 / 1 成就；B：**可见 1 条** / **50 积分** / **1 成就**；状态栏写“另有 1 条属于其他账号，不会上传” | P0 |
| `POST /auth/register` 发 `{bad json` | HTTP 500 / `COMMON500` | P1 |
| `PUT /budgets` 发 `limit:null` 与 `limit:-5` | 两次都 HTTP 500 / `COMMON500` | P1 |
| `GET /records?resourceType=abc` | HTTP 400 / `RECORD002`，这一项是对的 | 通过 |
| `GET /records?size=9999` | 返回 `size:100`，上限生效 | 通过 |

---

## 2. P0：对外之前必须处理

### P0-1 默认 `dev` 自动生效，生产守卫被绕过

**证据链**

- `xiushenji-server/src/main/resources/application.yml:8`：`spring.profiles.active: dev`
- `application-dev.yml`：H2 内存库 `jdbc:h2:mem:xiushenji`，H2 console 开启
- `StartupGuard.java:32-34`：`if (profiles.contains("dev") || profiles.contains("test")) return;`
- 实启日志（2026-12-04 14:37，端口 18081）：

```
The following 1 profile is active: "dev"
HikariPool-1 - Added connection conn0: url=jdbc:h2:mem:xiushenji user=SA
H2 console available at '/h2-console'
Tomcat started on port 18081
```

**影响**

这不是“文档建议”，是默认行为：任何人拿到 jar，不带环境变量启动，就得到一套内存库 + 默认 JWT 密钥 + `CORS *` + H2 控制台。重启即全丢；默认密钥可伪造任意用户令牌；H2 控制台暴露数据库。`StartupGuard` 写得没错，但它被默认 profile 整段跳过。

**修复（最小改动）**

1. 从 `application.yml` 删除 `spring.profiles.active: dev`；把 H2、H2 console、默认密钥、`CORS *` 全部移入 `application-dev.yml`。
2. 基线配置改为“生产安全默认”：不配 `DB_URL` 就启动失败，不配 `XIUSHENJI_JWT_SECRET` 就启动失败，CORS 默认空。
3. 本地开发显式 `--spring.profiles.active=dev`；`StartupGuard` 改为识别“是否显式 dev”，而不是“profile 名里有没有 dev”。
4. 启动日志打印生效 profile、数据库类型（不打印连接串/口令）。

**验收**

- `java -jar target/xiushenji-server-0.1.0.jar` 无环境变量时**非零退出**，并列出缺哪几项。
- `java -jar ... --spring.profiles.active=dev` 正常起 H2。
- 生产档配好环境变量后正常起 MySQL，`/health` UP。

**投入**：0.5 天。

---

### P0-2 账号隔离只到“同步层”：B 能看到并继承 A 的记录、积分、额度

**实测（无头 Edge，同浏览器）**

```
A：{"records":1,"points":50,"unlocked":1}
B：{"records":1,"visible":1,"points":50,"unlocked":1,
    "status":"上次同步：...；另有 1 条属于其他账号，不会上传"}
```

B 的页面确实渲染了 A 的那条记录（`visible:1`），等级/积分/成就也直接继承。状态栏只是提示“不会上传”，没有隐藏。

**代码根因**

- `xiushenji-demo.html:3824-3826`：`realRecords()` 只过滤 `!demo && !deletedAt`，没有按 `owner` 过滤；列表、统计、报告、导出都用它。
- `xiushenji-demo.html:4392`：只有 `syncPushAll` 过滤了“别的账号的记录”，所以“不上传”成立，但“不显示”不成立。
- `xiushenji-demo.html:2409 / 2418`：`xiushenji_progress` 是全局 key；`2455 / 3927`：`xiushenji_budgets` 也是全局 key；`syncLogout`（4298-4305）不清、不切命名空间。
- 登录只拿 `token` 和 `nickname`（4277-4279），没有拉 `/profile`、`/achievements`、`/budgets`；前端也没有这些请求。
- `REVIEW3.md` §10 写“A 的记录不出现在 B 的列表”，但 §12 的 E2E 只断言“本地仍 1 条、B 服务端 0 条”，没有断言 DOM 不可见。两条口径互相矛盾，本轮以实测为准：**第一条未满足**。

**影响**

- 共用浏览器/共用电脑时，B 能看到 A 的记账、地点、金额；还能编辑/删除 A 的本地记录。
- B 修改 A 的本地记录后，A 再登录同步，可能把 B 的修改推回 A 的账号（owner 仍是 A，`dirty` 仍是 true）。
- B 直接继承 A 的等级、积分、成就、额度；B 改额度会改掉 A 的本地设置（额度部分为代码路径，未单独 E2E）。
- 换设备后，服务端有积分/成就，前端又只读本地，导致同一账号两台设备等级不一致。

**修复**

1. 本地 key 命名空间化：`xiushenji_progress:<owner>`、`xiushenji_budgets:<owner>`；旧 key 首次迁移给当前 owner。
2. `realRecords()` 在登录态按 `owner` 过滤；未登录态要么只显示“本机记录”，要么明确标注“本机（未归属账号）”。不能把“其他账号”混进当前账号的列表/统计/导出。
3. 登录后拉 `/profile`、`/achievements`、`/budgets` 做一次对账；离线时用 owner 命名空间的本地缓存。
4. 增加 E2E 断言：B 登录后 `#recordList .record-item` 为 0、`state.totalPoints` 为 0、额度为默认值；A 重新登录后数据完整。

**验收**

- 同一浏览器 A→B：B 列表 0 条、积分 0、成就 0、额度默认；A 回来仍是 1 条/50 分。
- 两台设备同一账号：等级、积分、成就、额度一致。
- 未登录时页面明确写“本机记录”，不冒充某个账号。

**投入**：1–2 天。可以和 P1-4（服务端双源）合并做。

---

### P0-3 时间语义未固定：JVM、MySQL、Jackson 三套时区各说各话

**证据链**

- `RecordService.java:57`：`LocalDateTime now = LocalDateTime.now()`，跟 JVM 默认时区走。
- `ReportService.java` / `AchievementService.java`：`LocalDate.now()`、`YearMonth.now()` 同样跟 JVM 走。
- `application.yml:11`：`spring.jackson.time-zone: Asia/Shanghai`。它主要影响 `java.util.Date`，对 `LocalDateTime` 不生效；看起来设了，实际没兜住。
- `application-mysql.yml:4`：`serverTimezone=Asia/Shanghai`；`V1__init.sql:39`：`record_time TIMESTAMP`。`TIMESTAMP` 在 MySQL 内是 UTC 存储、按会话时区转换；驱动声明的服务器时区与实际不一致时会出现偏移。
- `HealthController.java:32`：`OffsetDateTime.now(ZoneId.of("Asia/Shanghai"))` 硬编码东八区。即使 JVM 是 UTC，`/health` 仍显示 +08:00，反而掩盖问题。

**影响**

- 容器默认 UTC 时，临近午夜的记录会被归到前一天；连续天数、月统计、报告日期、`createdAt/updatedAt` 全部可能错。
- MySQL 与会话时区不一致时，`TIMESTAMP` 可能再偏移一次；同一份数据在本机与服务器显示不同日期。
- 现有测试只在 Asia/Shanghai 下跑，CI 也是 UTC runner，但没有断言日期边界，所以测不出来。

**修复（二选一，别混）**

- **方案 A（推荐个人账本）**：明确“只支持东八区墙钟”。启动脚本固定 `TZ=Asia/Shanghai` 与 `-Duser.timezone=Asia/Shanghai`；MySQL 连接改 `connectionTimeZone=Asia/Shanghai&forceConnectionTimeZoneToSession=true`；`record_time` 用 `DATETIME` 存墙钟；启动日志打印 `TimeZone.getDefault()`。
- **方案 B（多时区）**：存 UTC 的 `Instant`/`OffsetDateTime`，接口带 offset，客户端按本地时区展示；报告按用户时区聚合；迁移脚本改列类型。

**验收**

- 同一组测试数据，在 `TZ=UTC` 与 `TZ=Asia/Shanghai` 下启动，创建 `23:30` 的记录，报告日期、连续天数、月统计一致。
- `V3` 迁移在 MySQL 8 上跑通；`/health` 不再硬编码时区，或明确返回 `zone` 字段。

**投入**：1 天。

---

## 3. P1：下一到两周

### P1-1 报告跨单位比较，核心结论不可信

**前端**（`xiushenji-demo.html:3525-3536`）

```js
expenseByType[r.resourceType] += r.amount;        // 元、小时、次、点直接相加
const topType = Object.entries(expenseByType).sort((a,b) => b[1]-a[1])[0];
```

一句 1000 元的支出，永远压过 8 小时时间、10 次情绪、80 点精力。“你最为关注的领域”实际上变成“金额最大的资源”。`expenseTotal` / `incomeTotal`（3488-3489）算了但没用在报告里，是死变量。

**后端**（`ReportService.java:78-107`）同样：

- `expenseByResource` 用原始金额取最大；
- `topCategory` 从全局分类取最大，可能和 top 资源不是同一个资源；
- `totalExpense` 把四资源金额相加，再和四资源收入相加比大小，得出“消耗多于积蓄”；
- 文案写“出现最多”，实际取的是金额最大。

**修复**

- 报告按资源分段，每段只在本单位内比较；跨资源不比大小。
- “最常”改用笔数/频次；“最多消耗”才用金额，并注明单位。
- “收支相照”只对金钱做；时间/情绪/精力用各自语义（如时间支出占比、情绪正负次数）。
- 服务端和前端共用一份 `reportSemantics` 纯函数与固定 fixture，禁止再出现跨单位 `reduce(add)`。

**验收 fixture**：金钱 1000 元 1 笔、时间 8 小时 1 笔、情绪 10 次、精力 80 点。报告不得仅因金额大就称金钱“最受关注”；top 分类必须属于 top 资源；“收支相照”不得把小时和元相加。

**投入**：1 天。

---

### P1-2 非法 JSON 与预算嵌套校验都落 500

**实测**

```
POST /api/v1/auth/register  {"bad json"  -> 500 COMMON500
PUT  /api/v1/budgets  [{"resourceType":"money","period":"month","limit":null}] -> 500
PUT  /api/v1/budgets  [{"resourceType":"money","period":"month","limit":-5}]   -> 500
```

**根因**

- `GlobalExceptionHandler.java:35-40` 只有 `Exception` 兜底，没有 `HttpMessageNotReadableException`，非法 JSON 直接进 500。
- `BudgetController.java:31` 是 `@Valid @RequestBody List<BudgetUpdateRequest>`。`@Valid` 校验的是 `List` 本身，不会级联到元素；`limit` 上的 `@NotNull/@DecimalMin` 没执行，服务层拿到 null 后 NPE。

**修复**

- 增加 `HttpMessageNotReadableException`、`MethodArgumentTypeMismatchException`、`ConstraintViolationException` 的 400 处理，带字段级 message。
- 改成 `List<@Valid BudgetUpdateRequest>`，或包一层 `BudgetSaveRequest`；服务层仍做 null/范围兜底。
- 补两条集成测试：非法 JSON 400、`limit:null/-5` 400。

**验收**：上述三个探针全部 400，日志不再出现“未处理异常”堆栈；客户端不会把 400 当 5xx 无限重试。

**投入**：0.5 天。

---

### P1-3 限流在反向代理后会锁死全站，注册还完全没限流

**证据**

- `AuthController.java:28`：`http.getRemoteAddr()`；配置里没有 `server.forward-headers-strategy`。
- `LoginRateLimiter.java:28`：`ConcurrentHashMap` 只增不删；每个唯一用户名/IP 都留一条 `Attempt`。
- `LoginRateLimiter.java:31-35`：IP 与用户名双维度锁定；攻击者连错 5 次即可把某个用户名锁 5 分钟，反复续锁就是定向 DoS。
- `AuthController` 的 `/register` 没有限流，刷号只受数据库性能限制。

**影响**

- Nginx/Cloudflare 后所有请求 `getRemoteAddr()` 都是 127.0.0.1；任意一个人错 5 次，全站登录被锁。
- 攻击者用随机用户名刷失败，Map 无限增长，内存可被打满。
- 注册接口可被脚本批量建号。

**修复**

- 可信代理后开 `server.forward-headers-strategy=framework`，只信任来自代理的 `X-Forwarded-For`；不要在公网直连时无条件信任该头。
- 锁定键改成 `ip + username` 组合，IP 维度只做宽松上限；用户名维度加指数退避而非硬锁。
- 注册按 IP 限流（如 3 次/分钟、20 次/小时），并与登录共享底层计数器。
- 定时清理过期 `Attempt`，或换 Caffeine `expireAfterWrite`；多实例部署改 Redis。

**验收**

- 代理模拟两个不同 `X-Forwarded-For`，失败互不影响。
- 10,000 个随机用户名失败后，Map 大小有上限或能回收。
- 同一 IP 1 分钟注册第 4 次返回 429。

**投入**：0.5–1 天。

---

### P1-4 服务端是“第二套账”，前端从未消费

**证据**

- 前端只调 `/auth/register`、`/auth/login`、`/records`（增删改查）；没有 `/achievements`、`/stats`、`/budgets`、`/profile`、`/report` 的请求。
- 服务端 `AchievementService.recompute`（63-73）在每次写记录后重算成就、加积分；`StatsService`、`ReportService`、`BudgetService` 都有完整实现和测试。
- 前端等级/积分仍从 `localStorage` 的 `xiushenji_progress` 读（2405-2437），登录返回的 `data.user.totalPoints` 没被使用。

**影响**

- 服务端算得再对，用户看不到；同一账号换设备，等级/成就不跟随。
- “服务端是唯一裁判”目前不成立，实际是“本地 localStorage 裁判 + 服务端另一本账”。
- 后端大量 API 只有测试消费者，维护成本真实，产品收益为零。

**修复**

- 先接三个：登录后拉 `/profile`（等级/积分）、`/achievements`（解锁态）、`/budgets`（额度）；本地只做离线缓存。
- 报告按钮在联网时调 `/report`，离线回退本地规则版，并标注“离线口径”。
- 若短期不接，就在 README 把后端标为“实验性 API”，不要写“服务端重算已成主口径”。

**验收**：新设备登录后等级/积分/成就/额度与服务端一致；断网后仍能看本地缓存；恢复网络后对账。

**投入**：2 天（与 P0-2 同批最划算）。

---

### P1-5 CSV 导入只校验了“能解析”，没校验“能上行”

**证据**（`xiushenji-demo.html:3702-3713`）

- `unit: pick('单位') || 默认单位`：允许 CSV 写“美元/小时/点”任意组合，本地先按这个单位显示；服务端同步时会用资源标准单位覆盖，出现“导入后单位变了”。
- `location` 不限长；服务端 `RecordDtos.java:27/39` 限 64 字，超过后 4xx，前端把记录标 `syncError` 暂停重试。
- `amount` 只校验 `>0`；服务端 `@Digits(integer=10, fraction=2)`，超大值会 4xx。
- 去重按内容指纹（3746-3752），同一秒、同分类、同金额、同地点的两条合法记录会被当成重复吞掉。
- 内联 `buildImportRecords` 与 `core-import.js` 是两份实现，`test-html-inline` 没有比对导入/导出/报告。

**修复**

- 单位强制取 `RESOURCE_META[resourceType].unit`，CSV 的单位列只做校验/提示，不采用。
- location 与金额按服务端约束前置校验；错误行给行号与原因。
- 去重改为“仅跳过与现有记录 `clientId` 相同”，或提供“保留重复”开关；不要用内容指纹默认吞。
- 导入前给预览：将导入 N 条、跳过 M 条、错误 K 行；用户确认后再落库。
- 把 `core-import.js` 作为唯一实现，HTML 由构建脚本内联，避免两份。

**验收**：500 行含错单位/超长地点/重复行的 fixture，导入后 0 条 `syncError`；合法重复记录可保留；预览数字与最终落库一致。

**投入**：0.5–1 天。

---

### P1-6 健康检查不探 DB，CI 不跑 MySQL，也没有备份

**证据**

- `HealthController.java:27-34` 只拼 `status/version/time`，不碰数据库。
- `.github/workflows/ci.yml:22-49` 后端只用默认 H2 跑 `mvn test`，没有 MySQL service，也没有 Flyway 迁移验证。
- 仓库无 Dockerfile；`DEPLOY.md` 只把 CSV 当离线备份，没有服务端 `mysqldump`/恢复演练。
- `/health` 硬编码时区（P0-3），也不返回数据库状态。

**影响**

- MySQL 挂了、迁移失败、连接池耗尽，`/health` 仍 UP，负载均衡继续打流量。
- `V1/V2` 在 H2 能过，在 MySQL 8 可能因字符集、`TIMESTAMP`、索引长度失败；上线才知道。
- 服务端数据无备份，磁盘/误删即不可恢复。

**修复**

- 拆 `/live`（进程）与 `/ready`（`SELECT 1` + Flyway 状态，1 秒超时）；DB 不通时 ready 503。
- CI 加 MySQL 8 service，跑 `mvn test` + Flyway + 一条真实读写；或 Testcontainers。
- 加最小 Dockerfile 与 `docker-compose`（app + mysql），固定 `TZ`。
- 备份：每日 `mysqldump --single-transaction`，保留 7 天，至少做一次恢复演练并写进 DEPLOY。

**验收**：停 MySQL 后 `/ready` 503、`/live` 200；CI 在 MySQL 8 上迁移通过；备份文件可恢复出同样记录数。

**投入**：1–2 天。

---

### P1-7 文档与产物漂移，验收口径不实

**证据**

| 位置 | 现在写的 | 实际 |
| --- | --- | --- |
| `README.md:35` | 7 个测试文件 | 9 个 |
| `README.md:43` | 11 个集成用例 | 14 集成 + 6 守卫 = 20 |
| `README.md:68` | 远端删除“在本地也清掉” | 现在进回收站，可恢复 |
| `xiushenji-server/README.md:19` | 11 个用例 | 20 |
| `xiushenji-server/README.md:50` | 只提 `V1__init.sql` | 已有 `V2__idempotency.sql` |
| `xiushenji-server/README.md:156` | “没有限流” | 已实现登录限流 |
| `PRODUCT.md:142-143` | 6 个测试 / 11 个集成 | 9 / 20 |

**过期产物**

- `xiushenji-demo/xiushenji-demo.html`：75,411 字节，旧版；根目录已是 161,759 字节。
- `xiushenji-demo.zip`：17,859 字节，内含 2026-06-26 的 75,411 字节旧 HTML。
- 两者都被 `.gitignore` 忽略，不会进仓库，但留在本地容易被误发。

**修复**

- 文档计数改为“由测试入口生成/校验”，不要手写；至少 CI 里 grep 断言。
- 服务端 README 补 `V2`、`/health`、`clientId`、`AUTH005`、限流现状、删除进回收站。
- 旧目录与 zip 移到 `archive/` 并写明“历史版本”，或删除；不要与当前入口并列。

**投入**：0.5 天。

---

### P1-8 弹窗没有焦点管理，iOS 输入框会放大

**证据**

- `openEditModal`（3192-3205）只 `classList.add('show')`，没有 `.focus()`；`closeEditModal`（3224-3227）没有焦点归还。
- `openThemeModal`（3960-3962）同样。
- 全局没有 `Escape` 监听；弹窗打开后 Tab 仍会走到背后页面。
- `.record-extra-input` 13px（566-577）、小屏 12px（1724）；iOS Safari 聚焦 <16px 输入框会自动放大页面。
- 资源 Tab 有 `role=tablist/tab` 和 Enter/Space，但没有左右方向键切换（1786-1790、3079）。

**修复**

- 用原生 `<dialog>`，或加焦点陷阱：打开时 focus 第一个可交互元素，Tab 循环，Escape 关闭，关闭后焦点回到触发按钮。
- 弹窗打开时给背景 `inert`/`aria-hidden`。
- 输入框移动端字号 ≥16px；不要用 `maximum-scale=1` 禁缩放。
- Tab 加 ArrowLeft/ArrowRight/Home/End，roving tabindex。

**验收**：键盘-only 能完成“打开编辑→改金额→保存→焦点回原按钮”；Escape 关闭；iOS 真机聚焦不放大；axe 无 dialog 相关严重项。

**投入**：1 天。

---

## 4. P2：可以排后，但别忘

| # | 问题 | 证据 | 建议 |
| --- | --- | --- | --- |
| P2-1 | 幂等命中不校验请求体 | `RecordService.java:47-55` 命中 `clientId` 直接返回旧记录 | 比较规范化 payload hash；不一致返回 409 或走更新，避免“重试把编辑吞掉” |
| P2-2 | 并发写可能重复加成就积分 | `AchievementService.java:63-73` 先读 `unlocked` 再 `addPoints`，无用户级锁 | `SELECT ... FOR UPDATE` 进度行/用户行，或积分改为“已解锁成就 points 求和”，不要增量累加 |
| P2-3 | 每次记账全量重算 + 同步逐条 POST | `recomputeAndRender`（2487-2490）每次 `checkAchievements + updateAllUI`；`syncPushAll` 串行 | 5,000 条以上做增量渲染；加 `POST /records/batch`（≤100），导入一次批量 |
| P2-4 | 账号安全能力缺 | 口令最小 6 位；JWT 7 天、无刷新/撤销；无找回密码/注销 | 最小 8 位；加改密/注销；JWT 短 TTL + 刷新或服务端会话 |
| P2-5 | 开源/合规/依赖扫描缺 | 根目录无 `LICENSE`；无隐私政策/用户协议；无 Dependabot/renovate | 加 MIT/Apache-2.0；公网部署前补隐私与数据删除说明；开 Dependabot 盯 Spring Boot/MySQL 驱动 |
| P2-6 | 连续天数口径偏硬 | 今天没记录就显示 0（前端 3781-3794，服务端 103-113） | 显示“截至昨日连续 N 天，今日待续”，避免 00:01 归零的挫败感 |
| P2-7 | 无度量 | 零埋点 | 最小记 `first_record`、`sync_login`、`report_open`、`day7_return`；落在服务端表即可 |

---

## 5. 已确认不是问题，别过度修

- **XSS 主路径**：分类、地点、金额、报告数字、Toast 均转义或用 `textContent`；昵称/服务器地址也是 `textContent`。目前没有发现可利用的存储型 XSS。
- **SQL 注入 / IDOR**：全部 PreparedStatement，查询按 `user_id` 过滤；跨用户读改删没有发现通路。
- **金额精度**：`DECIMAL(12,2)` + `BigDecimal` + 前端定点，方向正确。
- **删除**：回收站 + 保险丝 + 待删队列，已经比上一轮安全得多；不要再退回物理删除。
- **首屏**：161KB 单文件、无外部依赖，375/430 首屏能看到“记一笔”，不需要为性能上框架。
- **对比度/响应式**：五套主题 ≥4.5:1；320–640 六档无横向溢出。这两块可以暂时冻结。
- **模块层**：它是测试夹具，不是运行时架构。不要为了“模块化”引入 React/Vite；真要减重复，一个 30 行 Node 内联构建脚本就够。

---

## 6. 路线图

### Now（1–2 天，先堵 P0）

| 顺序 | 事项 | 产出 | 验收 |
| --- | --- | --- | --- |
| 1 | 默认 profile 改为安全默认 | 删除 `active: dev`；dev 配置下沉；守卫识别显式 dev | 无 env 启动失败；显式 dev 起 H2 |
| 2 | 账号隔离补到展示层 | owner 命名空间 + `realRecords` 过滤 + 登录拉 profile/achievements/budgets | B 列表 0/积分 0/额度默认；A 回来完整 |
| 3 | 固定时间语义 | 选 A 或 B；`TZ` + `connectionTimeZone` + 列类型/迁移 | UTC/CST 两种环境日期一致 |
| 4 | 文档说真话 | 计数、删除行为、限流、V2、`/health` | `rg` 对照实际，无“7/11/没有限流” |

### Next（1–2 周，修 P1）

1. 报告按资源分段，禁止跨单位相加；补 fixture 测试（P1-1）。
2. 非法 JSON/预算嵌套校验 → 400；补集成测试（P1-2）。
3. 限流代理 IP、注册限流、Map 清理（P1-3）。
4. 前端接 `/profile`、`/achievements`、`/budgets`，消除双源（P1-4）。
5. CSV 单位/地点/金额前置校验 + 预览 + 去重策略（P1-5）。
6. `/ready` 探 DB、CI 加 MySQL、Dockerfile、备份脚本（P1-6）。
7. 弹窗焦点陷阱/Escape/焦点归还、iOS 16px、Tab 方向键（P1-8）。

### Later（1–2 月，产品化）

- 批量/增量同步（`updatedAt` 游标 + 墓碑），替代全量拉取与逐条 POST。
- 单一实现构建：`core-*.js` 内联进 HTML，CI 校验“源码 = 产物”，彻底消除双实现。
- 账号体系：改密、找回、注销、JWT 刷新/撤销。
- 可观测性：错误率、P95、同步失败率、慢查询。
- 产品闭环：报告给一条“明日可做”的行动建议；周报/月报；PWA 安装。

---

## 7. 发布闸门（可直接当 Issue checklist）

- [ ] 无环境变量 `java -jar` 启动失败，并列出缺失项；显式 `dev` 才能起 H2。
- [ ] 同浏览器 A→B：B 列表 0 条、积分 0、成就 0、额度默认；A 回来数据完整。
- [ ] 同一账号两台设备：等级/积分/成就/额度一致。
- [ ] `TZ=UTC` 与 `TZ=Asia/Shanghai` 下，23:30 记录的日期、连续天数、月统计一致。
- [ ] 报告 fixture 不出现跨单位相加/top 分类错位。
- [ ] 非法 JSON、`limit:null`、`limit:-5` 全部 400，不是 500。
- [ ] 代理后两个 `X-Forwarded-For` 的失败计数互不影响；注册第 4 次/分钟 429。
- [ ] MySQL 8 上 Flyway `V1+V2` 跑通；`/ready` 在 DB 停时 503。
- [ ] CSV 500 行导入 0 条 `syncError`；合法重复可保留；错误行有行号。
- [ ] 键盘可完成编辑弹窗全流程，Escape 关闭，焦点归还；iOS 聚焦不放大。
- [ ] README/服务端 README/PRODUCT 的测试数、限流、删除行为与代码一致。
- [ ] 至少一次 `mysqldump` 恢复演练，记录恢复后的条数。

---

## 8. 附录：复现命令与边界

### 8.1 测试

```powershell
cd D:\workspaces\xiushenji
node run-tests.mjs

cd D:\workspaces\xiushenji\xiushenji-server
$env:JAVA_HOME='D:\Java\jdk-17'
& 'D:\apache-maven-3.8.1\bin\mvn.cmd' -B -q test
```

### 8.2 默认 profile 实启

```powershell
& 'D:\Java\jdk-17\bin\java.exe' -jar `
  'D:\workspaces\xiushenji\xiushenji-server\target\xiushenji-server-0.1.0.jar' `
  --server.port=18081
# 日志出现：The following 1 profile is active: "dev"
#          HikariPool-1 - Added connection ... jdbc:h2:mem:xiushenji
#          H2 console available at '/h2-console'
```

### 8.3 API 探针

```powershell
# 非法 JSON
Invoke-WebRequest -Method Post -Uri http://localhost:18080/api/v1/auth/register `
  -ContentType 'application/json' -Body '{bad json' -SkipHttpErrorCheck

# 预算嵌套校验（先注册拿 token）
Invoke-WebRequest -Method Put -Uri http://localhost:18080/api/v1/budgets `
  -Headers @{ Authorization = "Bearer $token" } -ContentType 'application/json' `
  -Body '[{"resourceType":"money","period":"month","limit":null}]' -SkipHttpErrorCheck
```

### 8.4 双账号可见性实验

临时脚本（workspace，未入库）`account-visibility-check.mjs`，结果：

```
A：{"records":1,"points":50,"unlocked":1}
B：{"records":1,"visible":1,"points":50,"unlocked":1,
    "status":"上次同步：...；另有 1 条属于其他账号，不会上传"}
```

### 8.5 本轮验证边界

- **未验证 MySQL 实库**：本机没有起 MySQL 8，P1-6 的迁移结论来自 CI 配置与代码走读，未做真实迁移。
- **未做真机 iOS**：输入框缩放来自 CSS 字号与 Safari 已知行为，未在 iPhone 上实测。
- **未做读屏**：a11y 结论来自静态检查与键盘走查，未用 VoiceOver/TalkBack。
- **未做压测**：P2-3 的 O(n) 判断来自代码路径，未构造 5,000/10,000 条记录量测。
- **并发积分**：P2-2 是静态推导，未构造双请求并发用例。
- **本轮未修改任何代码**，只新增本报告；临时脚本在 Agent workspace，不在仓库内。

---

*评审立场：不拿商业产品的尺子量个人项目，也不替“已经修过”的结论背书。上面每条都给了代码位置或复现路径；先修 P0，再谈新功能。*