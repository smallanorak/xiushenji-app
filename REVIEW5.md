# 修身记 · 第五轮自检与审核（REVIEW5）

> **修复状态（2026-12-04 晚）**：下文 P0-4、P1-A、P1-B 与全部 P2 已按建议落地，代码提交 `f44d3d8` 并推送到 `origin/main`；验证结果见第 7 节。审核报告本身仍未提交/推送。
>
> 审核时间：2026-12-04
>
> 代码基线：`main` / `origin/main` = `677cb2d`（`fix: 前移启动守卫并修正 MySQL 时区连接参数`）
>
> 审核范围：P0/P1 修复复核、真实 MySQL/运维、双端同步、文档一致性、残余风险
>
> 审核方式：全量测试复核、静态走读、HTTP 边界探测、无头浏览器检查、配置与文档比对
>
> 审核阶段未修改业务代码；用户确认“按建议执行”后进入修复，修复清单与复测见第 7 节。修复代码已提交 `f44d3d8` 并推送到 `origin/main`；`REVIEW4.md` 与本文件仍未提交、未推送。

---

## 0. 结论

**没有发现新的“无条件 P0”，但发现 1 个条件 P0、2 个 P1，以及一组会在真实使用中暴露的 P2。当前状态适合自用和受控内网，不建议直接把服务暴露到公网。**

- **条件 P0（公网直连时成立）**：`server.forward-headers-strategy=framework` 无条件信任 `X-Forwarded-For`。直接暴露 8080 时，攻击者每次请求换一个伪造 IP，就能绕过登录/注册限流。实测同一伪造 IP 第 6 次失败返回 429；换成 6 个伪造 IP 后，第 6 次仍是 401，随后用正确密码直接登录成功。
- **P1**：CSV 导入允许地点 64 字、`clientId` 不限长，后端服务层却只接受地点 30 字、`clientId` 64 字。实测地点 30 字返回 200，31 字返回 400 `RECORD002`，导入后的记录会进入 `syncError`。
- **P1**：单笔金额允许 10 位整数，但成就 `current_value` 是 `DECIMAL(12,2)`。累计金额超过上限时，合法请求返回 500，而不是 400。实测 9,999,999,999.99 在一笔已有 40.99 的账号上触发 `Value too long for column "current_value DECIMAL(12, 2)": "10000000040.99 (13)"`。
- **P2 中最需要处理的是 CI 时区**：`.github/workflows/ci.yml:65` 仍是 `connectionTimeZone=Asia/Shanghai`，与已经验证过的 `%2B08:00` 方案不一致。官方 MySQL Docker 镜像默认会加载时区表，所以它可能“碰巧能过”；但这意味着 CI 没有测试真正要上线的连接参数。

评分不再重复上一轮的维度打分。放行判断如下：

| 场景 | 判断 |
| --- | --- |
| 本地双击 / 个人自用 | 可用 |
| 家庭内网、可信设备 | 可用，建议先修 P1 |
| 公网直接暴露 8080 | **不建议**，先修条件 P0 与 P1 |
| 反向代理后公网 | 先确认代理会清洗 `X-Forwarded-For`，再按 P0 验收 |

---

## 1. 本轮实际跑过的验证

| 项目 | 命令 / 方法 | 结果 |
| --- | --- | --- |
| 前端测试 | `node run-tests.mjs` | 9 个测试文件全绿（本轮复核） |
| 后端测试 | `mvn -B -q test` | 审核时 37 个用例全绿（修复后 48 个，见第 7 节） |
| 打包 | `mvn -B -q -DskipTests package` | 成功 |
| 无参数启动 | `java -jar target/xiushenji-server-0.1.0.jar` | 退出码 1；栈顶 `StartupGuardEnvironmentPostProcessor.postProcessEnvironment`；错误含 `XIUSHENJI_JWT_SECRET`，未进入 Hikari/Flyway |
| dev 启动 | `--spring.profiles.active=dev --server.port=18080` | `/ready` 200，返回 `+08:00` |
| 同步冒烟 | `node sync-smoke.mjs http://localhost:18080` | 注册、上传、分页、合并、编辑、删除、传播判定全过 |
| 可访问性 | `node a11y-check.mjs` | 15 项全过（焦点陷阱、Escape、16px、离线报告） |
| 窄屏 | `node responsive-check.mjs 320,375,640` | 12 个页面检查无横向溢出，额度标签单行 |
| 地点边界 | `POST /api/v1/records`，地点 30 / 31 字 | 30 字 200；31 字 400 `RECORD002` |
| 金额边界 | `POST /api/v1/records`，金额 9,999,999,999.99 | 500，成就累计列溢出 |
| 限流绕过 | 同一 `X-Forwarded-For` 连续失败 vs 轮换 `X-Forwarded-For` | 同一 IP 第 6 次 429；轮换 IP 第 6 次仍 401，正确密码 200 |

> 说明：真实 MySQL 8.0.46 的 V1+V2+V3、`/ready` 停库 503、备份恢复，是 `677cb2d` 上一轮已经跑过的实机证据；本轮没有重新下载 MySQL 实例，只做了配置与代码复核。

---

## 2. 新发现

### P0-4（条件触发）`X-Forwarded-For` 被无条件信任，登录/注册限流可绕过

**位置**

- `xiushenji-server/src/main/resources/application.yml:5`：`forward-headers-strategy: framework`
- `xiushenji-server/src/main/java/com/xiushenji/auth/AuthController.java:23,29`：注册/登录把 `http.getRemoteAddr()` 作为限流 IP
- `xiushenji-server/src/main/java/com/xiushenji/auth/LoginRateLimiter.java:41,48`：组合键与 IP 键都基于这个 IP

**证据**

同一伪造 IP `198.51.100.7` 连续 5 次错误密码，第 6 次返回 429：

```
same_xff_try=5 status=401
same_xff_try=6 status=429  AUTH005
```

换成 6 个不同伪造 IP，全部返回 401；随后用正确密码、再换一个伪造 IP，直接 200：

```
xff=203.0.113.1 status=401
...
xff=203.0.113.6 status=401
correct_after_6 status=200
```

这说明 `ForwardedHeaderFilter` 把 `X-Forwarded-For` 当成了真实客户端地址。请求只要不经过会清洗该头的反向代理，攻击者就能无限换 IP，绕过：

- 登录「IP + 用户名」5 次 / 10 分钟锁 5 分钟；
- 登录 IP 维度 50 次 / 10 分钟；
- 注册 IP 3 次 / 分钟、20 次 / 小时。

**影响**

- 公网直连时，6 位最小密码的账号可以被持续撞库；注册接口也可以被刷。
- 即使放在反向代理后，如果代理只是“透传”客户端自带的 `X-Forwarded-For`，而不是覆盖/追加并清洗，同样可绕过。
- `DEPLOY.md:67` 只写了“只信任自有代理”，但代码没有执行这个约束。

**建议修复（最小改动）**

1. 默认不要无条件信任转发头：把 `forward-headers-strategy` 改为 `none`，只有明确配置了可信代理时才启用。
2. 如果必须启用，增加“可信代理 CIDR”校验：只有 `request.getRemoteAddr()` 落在可信代理网段时，才读取 `X-Forwarded-For`；并从右向左取第一个非可信地址，不要直接取最左边。
3. 代理层必须覆盖而不是追加客户端传入的 `X-Forwarded-For`。
4. 增加集成测试：同一 XFF 第 6 次必须 429；轮换 XFF 不得绕过；可信代理场景下仍能拿到真实客户端 IP。

**验收**

- 直接暴露 8080、伪造 6 个 `X-Forwarded-For`，第 6 次仍应是 429 或锁定。
- 反向代理后，代理传入的真实客户端 IP 能正确计数。
- 注册限流同样不可被轮换 XFF 绕过。

---

### P1-A CSV 导入与后端地点/`clientId` 契约不一致，导入成功但同步失败

**位置**

- `core-import.js:109`：地点 `> 64` 才报错
- `xiushenji-demo.html:3976`：内联导入同样是 `> 64`
- `xiushenji-demo.html:1811,2085`：手动输入地点 `maxlength="30"`
- `xiushenji-server/src/main/java/com/xiushenji/record/RecordDtos.java:27,39`：DTO 允许 `@Size(max = 64)`
- `xiushenji-server/src/main/java/com/xiushenji/record/RecordService.java:162`：服务层拒绝 `> 30`
- `xiushenji` 技能 `references/domain.md:50`：地点基线是 `≤30 字`

**证据**

用真实后端测试：

```
30chars_status=200
31chars_status=400
body={"code":"RECORD002","message":"地点最多 30 字"}
```

CSV 导入 31–64 字的地点会：

1. 前端校验通过，记录写入 IndexedDB；
2. 同步时 `POST /api/v1/records` 返回 400；
3. `syncAfterWrite` 把记录标记为 `syncError`，暂停重试；
4. 用户在同步卡片看到“被服务端拒绝，改后重试”，但编辑框 `maxlength=30` 只能截短，属于可恢复但很别扭的失败。

同一类问题还有 `clientId`：CSV 的 `clientId` 没有长度校验，后端 DTO 和数据库都是 64；超过 64 的 CSV 同样会在同步时 400。

**建议修复（最小改动）**

- 统一以 `domain.md` 的“地点 ≤30 字”为准：
  - `core-import.js:109` 改为 `> 30`；
  - `xiushenji-demo.html:3976` 同步改为 `> 30`；
  - `RecordDtos.java:27,39` 改为 `@Size(max = 30)`，让 DTO 与服务层一致；
  - CSV 的 `clientId` 增加 `<=64` 校验，超过则带行号报错。
- 增加契约测试：31 字地点导入必须在前端被拒绝；直接调 API 31 字必须 400；`clientId` 65 字必须 400。
- 如果产品决定放宽到 64，则必须同时改手动输入、`domain.md` 和服务层，不能只改一层。

---

### P1-B 成就累计列 `DECIMAL(12,2)` 溢出，合法金额请求返回 500

**位置**

- `xiushenji-server/src/main/java/com/xiushenji/record/RecordDtos.java:26`：单笔金额允许 10 位整数、2 位小数
- `xiushenji-server/src/main/resources/db/migration/V1__init.sql:66`：`achievement_progress.current_value DECIMAL(12,2)`
- `xiushenji-server/src/main/java/com/xiushenji/achievement/AchievementService.java:59,73`：把资源累计值原样写入 `current_value`
- `xiushenji-server/src/main/java/com/xiushenji/achievement/AchievementRepository.java:41`：更新该列

**证据**

在已有 40.99 累计金额的账号上，再提交一笔 9,999,999,999.99：

```
HTTP 500 COMMON500
Value too long for column "current_value DECIMAL(12, 2)": "10000000040.99 (13)"
UPDATE achievement_progress SET current_value = ? ...
```

单笔 9,999,999,999.99 本身符合 DTO 的 10 位整数限制，数据库 `record.amount DECIMAL(12,2)` 也放得下；失败点是“累计值”列只有 12 位总精度。两笔 9,999,999,999.99 即使没有历史数据也会溢出。

**影响**

- 合法输入返回 500，客户端看到“服务内部错误”，不是可理解的 400。
- 事务回滚后记录不会写入，但用户无法知道是金额上限问题。
- 理论上可被已登录用户反复触发 500，造成日志噪声和数据库异常。

**建议修复（二选一，推荐第一种）**

1. **按成就目标截断**：`AchievementService` 写入前把 `current` 限制在 `def.target()` 以内。成就进度只需要“是否达到目标”，页面百分比也会自然封顶 100；这是最小改动，不动表结构。
2. **扩列**：新增 `V4__achievement_precision.sql`，把 `achievement_progress.current_value` 改为 `DECIMAL(18,2)`，同时补迁移测试。这样能保留真实累计值的展示，但会多一次迁移。

无论哪种，都建议补一个边界测试：单笔 9,999,999,999.99 + 再一笔 0.01，必须成功或返回明确 400，不能 500。

---

## 3. 残余风险与 P2

### P2-1 CI 仍使用命名时区，和已验证方案不一致

`.github/workflows/ci.yml:65`：

```
connectionTimeZone=Asia/Shanghai&forceConnectionTimeZoneToSession=true
```

而 `application.yml`、`application-mysql.yml`、`docker-compose.yml`、服务端 README、`DEPLOY.md` 都已经改成 `%2B08:00`。官方 MySQL Docker 镜像文档说明默认会加载 timezone data（<https://gallery.ecr.aws/docker/library/mysql>），所以 CI 可能不报错；但这会让 CI 测试一条“不会上线的连接串”，也可能在镜像关闭时区加载、复用旧数据卷时失败。建议 CI 改成 `%2B08:00`，并加一条断言：

```sql
SELECT @@session.time_zone; -- 期望 +08:00
```

### P2-2 同步合并仍按内容指纹绑定，合法重复记录可能少一条

`xiushenji-demo.html:4485-4504` 与 `core-sync.js:114-141` 仍用 `资源|收支|分类|金额|秒级时间|地点` 作为未绑定记录的匹配键。两条“同一秒、同分类、同金额、同地点”的合法记录，在拉取时会被当成同一条只做绑定。CSV 导入已经改成“只按 clientId 去重”，但同步合并没有同步改。

建议：优先按 `clientId` 绑定；没有 `clientId` 的旧数据才退回内容指纹，并在迁移完成后移除指纹兜底。至少补一个“两条合法重复记录都能保留”的测试。

### P2-3 登录失败时旧令牌/服务器地址未回滚，401 也不清令牌

`xiushenji-demo.html:4607-4615` 在认证成功前就写了 `syncState.serverUrl`；如果用户在已登录状态尝试登录另一个账号但失败，旧 `token` 仍在，`serverUrl` 可能已经变成新地址。之后 `syncNow` 会拿旧令牌请求新服务器。

另外 `apiRequest` 在 401 时不会清 `syncState.token`，`syncNow` 只提示“登录已过期”，用户仍处于“已登录”UI，下一次同步继续 401。

建议：

- 登录前先保存旧状态，失败时恢复；
- 401 时清 token、保留 `lastOwner`、渲染未登录态，并提示重新登录；
- 同步开始时快照 `token + owner`，中途账号变化则中止本轮。

### P2-4 退出后仍显示最后账号的数据，共享电脑上有隐私风险

`syncLogout()` 明确保留 `lastOwner`，注释是“退出后继续显示自己本机的数据”。这在个人设备上是 UX 选择，但在共享电脑上，下一位使用者打开页面仍能看到上一位的记录、地点、金额。当前没有“锁定本机数据”或“清除本机数据”的入口。

建议二选一：

- 退出即隐藏，回到 guest 作用域；
- 保留显示，但增加“锁定本机数据”按钮和共享设备提示。

### P2-5 `test` profile 与 `dev` 一样直接跳过启动守卫

`StartupGuard.java:39-41`：

```java
boolean relaxed = profiles.contains("dev") || profiles.contains("test");
if (relaxed) return;
```

`application-test.yml` 只在 `src/test/resources`，不会打进生产 jar；所以生产误用 `test` 档时，CORS 默认仍是空、H2 控制台默认关闭、JWT 仍会被 `JwtCodec` 的 32 字符校验拦住。风险不高，但“生产误配 profile 就跳过全部守卫”不是好的默认。

建议：只在测试类路径下放宽，或单独用 `xiushenji.guard.relaxed=true` 这种显式开关，不要按 profile 名直接放行。

### P2-6 前端金额/`clientId` 校验与后端仍有多处未对齐

- 手动金额输入只校验 `>0`，没有限制 10 位整数；后端 `@Digits(integer=10, fraction=2)` 会 400。
- CSV `clientId` 没有长度上限；后端 DTO/数据库是 64。
- CSV 地点 64 与服务层 30 已列为 P1-A。

建议抽一组前后端共享的契约常量（地点 30、clientId 64、金额 10 位整数），并在前端提交前统一校验；至少补一个“前端能输入、后端会 400”的负向测试。

### P2-7 `to=YYYY-MM-DD` 只到当天 00:00

`RecordService.java:133-134` 把日期字符串交给 `parseTime`，`parseTime` 对纯日期使用 `atStartOfDay()`。因此 `GET /records?to=2026-12-04` 不会包含 12 月 4 日白天的记录。当前前端同步不传日期，所以没有立刻暴露；但 API 文档把 `from`/`to` 写成日期范围时，这是反直觉的。

建议：日期型 `to` 按当天 23:59:59.999 处理，或明确要求传完整时间，并在 README 写清。

### P2-8 报告“最常分类”平票规则前后端不一致

- 后端 `ReportSemantics.java:95-98`：平票时先比金额，再按插入顺序。
- 前端 `core-report.js:21-22`：平票时按分类名 `localeCompare`。

同一份数据在“两种分类各 2 笔、金额不同”时，服务端报告和离线报告可能给出不同的“最常”。建议固定一个规则（例如平票按分类名，或输出并列），并补一个平票 fixture；否则“前后端同 fixture”只覆盖了无平票场景。

### P2-9 dev/test 仍用 V1+V2 的 `TIMESTAMP`，生产用 V3 的 `DATETIME(3)`

`application-dev.yml:14` 与 `application-test.yml:12` 只执行 V1、V2；V3 是 MySQL 方言，H2 不执行。这保证了本地零依赖，但也意味着：

- 本地测试无法发现 V3 的迁移问题；
- 本地与生产的时间列类型不同，时间边界只在真实 MySQL 验证过。

建议至少在 CI 的 MySQL job 里保留 V1→V2→V3 全链路，并断言关键列类型；如果未来要减少双源差异，再考虑 H2 兼容的 V3 或 Testcontainers。

### P2-10 备份脚本失败会留下半截 gz

`scripts/backup-mysql.sh:18-21` 直接 `mysqldump | gzip > "$file"`。`set -o pipefail` 会让脚本失败，但半截 `.sql.gz` 仍在输出目录，容易被误当成可用备份。

建议先写 `${file}.tmp`，成功后 `mv` 为最终文件名；失败时 `trap` 删除临时文件。

### P2-11 注册与成就 upsert 的并发竞态仍是 500

- `AuthService.register` 先查重再插入；并发同名注册时，唯一索引冲突会落到 `GlobalExceptionHandler` 的 500，而不是 `AUTH003`。
- `AchievementRepository.upsert` 先 UPDATE，0 行再 INSERT；并发 recompute 时可能撞唯一键，返回 500。

建议捕获 `DuplicateKeyException`：注册返回 `AUTH003`；成就 upsert 捕获后重试 UPDATE。

### P2-12 `REVIEW4.md` 是旧快照，不能当当前状态

`REVIEW4.md` 仍写“后端 20 个用例”“地点 64 字”等旧信息；审核时是 37 个用例、服务层 30 字，修复后为 48 个用例。它未跟踪、未提交，作为历史记录可以保留，但建议在文件头标注“历史快照，当前状态看 REVIEW5”，避免后续误用。

---

## 4. 已确认闭环的部分

这些项本轮复核仍然成立，不再重复展开：

- **启动守卫前移**：无参数启动在 DataSource/Flyway 之前失败，退出码 1，错误直接指出缺 `XIUSHENJI_JWT_SECRET`；`StartupGuardTest` 覆盖环境阶段拒绝与 test 档放行。
- **默认安全配置**：非 dev/test 档拒绝仓库默认 JWT、通配 CORS、H2 控制台、H2 URL；`JwtCodec` 仍有 32 字符兜底。
- **真实 MySQL 8**：V1+V2+V3 在 MySQL 8.0.46 成功；时间列为 `DATETIME(3)`；会话时区 `+08:00`；`/ready` 停库 503、恢复 200；备份恢复 1 用户 / 3 条迁移记录。
- **双端离线对账**：两个隔离浏览器上下文完成 A 离线写入、B 不可见、A 恢复后绑定 `remoteId`、B 再同步看到 1 条 / 50 积分 / 1 成就，A 二次同步无重复。
- **可访问性**：15 项无头 Edge 检查全过；弹窗焦点陷阱、Escape 归还、移动端 16px、离线报告标注均通过。
- **窄屏**：320/375/640 三档四页面无横向溢出，额度标签单行。
- **文档主口径（审核时）**：README、PRODUCT、REGRESSION、服务端 README 的 37 用例口径一致；修复后已统一为 48（见第 7 节及本次文档同步），`%2B08:00` 已在部署文档中说明。
- **同步冒烟**：注册、上传、分页、合并、编辑、删除、远端传播判定全过。

---

## 5. 建议修复顺序

1. **先修条件 P0**：限制 `X-Forwarded-For` 信任范围，补轮换 XFF 不可绕过的测试。公网部署前必须完成。
2. **再修 P1-A**：统一地点 30 字、`clientId` 64 字的前后端契约，补导入/API 负向测试。
3. **再修 P1-B**：成就累计值按目标截断或扩列，补金额边界测试。
4. **P2-1**：CI 改成 `%2B08:00`，让 CI 测试真正上线的连接参数。
5. **P2-2/P2-3**：同步绑定改 `clientId` 优先；登录失败回滚状态、401 清 token。
6. **其余 P2**：按是否公网部署排期；共享设备场景优先 P2-4，备份/容器场景优先 P2-10。

---

## 6. 本轮未验证 / 限制

- **Dockerfile 构建与 `docker compose up` 启动**：本机仍无 Docker/Podman/WSL，未执行；只做了 `docker-compose config` 级别的静态/变量校验（上一轮）。
- **iOS Safari 真机聚焦缩放**：本机无 Apple 设备、无 `idevice`/`safaridriver`；本轮仍以无头 Edge 的 16px/焦点检查作为替代证据。
- **真实 MySQL 本轮未重建实例**：V3、`/ready`、备份恢复沿用 `677cb2d` 上一轮实机证据；本轮只复核了配置与代码。
- **Git 推送**：仓库 `.git/config` 仍有失效代理 `http://127.0.0.1:7890`；普通 `git push` 会失败，需要 `-c http.proxy= -c https.proxy=` 绕过。`REVIEW4.md` 与本文件均未跟踪，未推送。

---

## 7. 修复落地与复测（2026-12-04 晚）

### 7.1 条件 P0：转发头只信显式代理

- `application.yml` 改为 `server.forward-headers-strategy: none`，新增 `xiushenji.security.trusted-proxies`（环境变量 `XIUSHENJI_TRUSTED_PROXIES`，默认空）。
- 新增 `ClientIpResolver`：直接来源不在可信 CIDR 内时，完全不看 `X-Forwarded-For`；命中可信代理时从右向左取第一个非可信地址。
- `AuthController` 登录/注册改用它；`docker-compose.yml` 增加同名环境变量；`DEPLOY.md` 更新代理配置说明。
- 复测：同一账号轮换 5 个伪造 XFF 连续错误，仍为 `401,401,401,401,401`；第 6 次 `429`；换新伪造 IP 用正确密码仍 `429`。`ClientIpResolverTest` 5 例、`ApiIntegrationTest` 轮换 XFF 回归 1 例均通过。

### 7.2 P1-A：地点 / clientId 契约

- `RecordDtos` 的 Create/Update 地点统一 `@Size(max=30)`；`core-import.js` 与 HTML 内联导入统一地点 30、`clientId` 64。
- 复测：地点 30 字 `200`，31 字 `400`（`location 最多 30 字`）；`test-core-import` 增加 30/31 与 65 字 `clientId` 边界，全过。

### 7.3 P1-B：成就累计值溢出

- `AchievementService` 在写 `achievement_progress` 前，把 `storedCurrent` 按 `def.target()` 封顶；解锁判定仍用未截断的 `current`。
- 复测：先记 40.99，再记 9,999,999,999.99，创建接口 `200`，`GET /achievements` `200`；`ApiIntegrationTest` 大额流水用例通过。

### 7.4 P2 清单

| 项 | 落地 | 复测 |
| --- | --- | --- |
| CI 时区 | `ci.yml` 的 MySQL `DB_URL` 改 `connectionTimeZone=%2B08:00` | 静态核对；CI 未在本机执行 |
| 同步绑定 | `core-sync.js` / 内联 `syncPlan` 改为 `clientId` 优先，只有两边都没有 `clientId` 才退回指纹 | `test-core-sync`、`sync-smoke` 通过 |
| 登录失败回滚 / 401 | 登录失败恢复 server/token/username/nickname；非认证接口 401 清 token 并刷新同步卡片 | 代码走读；账号脚本覆盖退出 |
| 退出隐私 | `syncLogout` 清空 `lastOwner`，回到 guest 作用域，上一位账号数据不再展示；重新登录同账号可恢复 | `account-visibility-check` 新增退出断言，通过 |
| test 档守卫 | `dev` 仍全跳过；`test` 改为只放宽 H2 数据源，仍校验默认密钥/通配 CORS/H2 控制台 | `StartupGuardTest` 13 例通过 |
| 前端金额 | 手动新增/编辑金额 `>= 1e10` 直接拒绝，提示“数量最多 10 位整数” | 静态走读；未做浏览器输入回归 |
| `to` 日期 | `RecordService` 对纯日期 `to` 取当天 `23:59:59.999`，`from` 仍取 `00:00` | `ApiIntegrationTest` 新增用例通过 |
| 报告平票 | 前后端统一：笔数/金额降序后按分类名 UTF-16 码元升序取第一个 | `ReportSemanticsTest`、`test-html-inline` 平票用例通过 |
| dev/test V3 | 保持生产 `V3__datetime.sql` 原文不动（避免 Flyway 校验和变化）；新增 `db/h2/V3__datetime.sql` 镜像，dev/test 的 `schema-locations` 执行 V1+V2+H2 V3 | 后端 48 例在 H2 上全过 |
| 备份半截 gz | 先写 `.sql.gz.tmp`，`gzip -t` 校验后原子 `mv`；失败由 trap 清理 | 本机无 bash/gzip，未做失败注入实跑 |
| 并发竞态 | 注册捕获 `DuplicateKeyException` 返回 `AUTH003`；成就 `recompute` 先 `SELECT ... FOR UPDATE` 锁用户行 | 后端单测通过；未做多线程压测 |
| REVIEW4 过期 | 文件头加“已过期，以 REVIEW5 为准” | 文档核对 |

### 7.5 本轮复测结果

- `mvn -B test`：48 个用例全过（21 API + 5 ClientIpResolver + 4 LoginRateLimiter + 2 Ready + 13 StartupGuard + 3 ReportSemantics）。
- `node run-tests.mjs`：9 个前端测试文件全过。
- `node sync-smoke.mjs http://localhost:18080`：注册、上传、分页、合并、编辑、删除、传播判定全过。
- `node account-visibility-check.mjs`：A 记账 1 条/50 分/1 成就；退出后 `realRecords=0`、`lastOwner=''`、无上一位账号记录；B 登录后不继承 A 数据。
- `node a11y-check.mjs`：15 项全过。
- `node responsive-check.mjs`：320/360/375/430/640/720 六档四页面无横向溢出，额度标签单行。
- `node dual-device-sync-check.mjs`：A 离线 1 条 → 上行 → B 拉到 1 条，A 再同步不重复。
- 无参数启动：退出码 1，栈顶仍为 `StartupGuardEnvironmentPostProcessor`，未进入 Hikari/Flyway。
- 提交：`f44d3d8 fix: 收紧转发头信任与同步边界，修复 REVIEW5 列出的 P0/P1/P2`，已推送 `origin/main`；`REVIEW4.md`/`REVIEW5.md` 保持未跟踪。

### 7.6 仍未验证

- Dockerfile 构建与 `docker compose up`：本机无 Docker/Podman/WSL。
- iOS Safari 真机：无 Apple 设备/`safaridriver`。
- 真实 MySQL 的 V1→V2→V3 升级与新 `V3` 校验和：V3 文件保持原样；本轮只在 H2 上跑通镜像脚本，未重建 MySQL 实例。
- 备份失败注入：本机无 bash/gzip，只做了代码走读。
- 注册/成就并发压测：加了行锁与唯一冲突兜底，未做多线程实测。