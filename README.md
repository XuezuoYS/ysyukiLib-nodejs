# ysyuki-lib-on-nodejs

跨项目通用的 Node.js 基础库：配置、日志、出站 HTTP 客户端、入站 HTTP 服务框架与 YAML 读写。

零第三方运行时依赖（只用 Node 内置模块）· 纯 JavaScript + JSDoc（无运行时构建链，类型声明由 JSDoc 生成）· ESM ·
目标是"在不同项目里的库体验一致"：同一套类、行为约定与命名风格。

## 特性

- **Config** — 宿主项目根解析，`.env` 与配置文件读取（`Config.choiceFormat('yaml'|'json')`，默认 yaml）
- **Logger** — 结构化日志，stdout + 按日滚动文件双通道；记录日志自身永不抛错
- **HttpClient** — 出站 HTTP/HTTPS：重定向（协议白名单）、超时、自定义 CA、响应体上限、并发请求头隔离
- **Yaml** — 自研 YAML 1.2 解析与序列化：块/流集合、块标量、锚点/别名/合并键、指令与标签、多文档
- **FuncResult** — 不可变业务结果值对象
- **httpServer** — FastAPI 风格模板路由 + 洋葱中间件 + 一行式请求/响应门面 + 优雅关闭

要求：Node.js `>= 24`（LTS）、`pnpm`、ESM 宿主项目。

## 安装

正式项目按 tag 从 git 仓库安装：

```bash
pnpm add github:XuezuoYS/ysyukiLib-nodejs#v0.1.0

# 等价的另外两种写法
pnpm add git+https://github.com/XuezuoYS/ysyukiLib-nodejs.git#v0.1.0
pnpm add github:XuezuoYS/ysyukiLib-nodejs#semver:^0.1.0
```

本库零运行时依赖、纯 JS 无运行时构建链，装 git 依赖不需要 `prepare` 编译；锁文件记下 tag 对应的
具体 commit，重装复现同一份源码。TypeScript 类型声明（`types/*.d.ts`）由 JSDoc 生成后**随仓库提交**，
所以按 tag 装完即有类型，宿主不需要装 `@types/ysyuki-lib-on-nodejs`，也不需要为了类型去跑构建。

同机联调用本地引用（改库立即生效，无需重装）：

```json
{ "dependencies": { "ysyuki-lib-on-nodejs": "link:../ysyukiLib-nodejs" } }
```

若宿主与库同属一个 pnpm workspace，改写成 `"workspace:*"` 即可。两条路径的引用写法完全一致。

## 使用

*推荐* 宿主 `package.json` 加 `imports` 映射，以简短写法，例如：

```json
{
    "imports": {
        "#YukiLibG/*": "ysyuki-lib-on-nodejs/*"
    }
}
```

调用例：

```js
// 没有简短写法的
import { Config } from 'ysyuki-lib-on-nodejs/config';
// 简短后
import { Logger } from '#YukiLibG/logger';
```

### 起一个服务

```js
import { HttpServer, Router, HttpReq, AppError } from '#YukiLib/httpServer';
import { Logger } from '#YukiLib/logger';

const router = new Router({ basePath: '/api' });

// 路径参数按类型转换后作为首参注入；返回值自动序列化为 JSON 200
router.get('/v1/users/{uid:int}', ({ uid }) => ({ uid, type: typeof uid }));

// 一行式取值：缺失/类型不符 → 400 { status: '参数错误' }，显式默认值则不报错
router.post('/v1/login', async () => {
    const username = HttpReq.getPostData('username', 'string');
    const remember = HttpReq.getPostData('remember', 'bool', false);
    if (username === 'bad') throw new AppError('密钥错误', 401);
    return { username, remember };            // 等价于 HttpRes.jsonRes({...})
});

// 中间件洋葱：全局 router.use / 分组 group 内 use / 路由级 options.middleware
router.use(async (ctx, next) => {
    const startedAt = Date.now();
    await next();
    Logger.info('access', { path: ctx.path, ms: Date.now() - startedAt });
});

HttpServer.create({ router, serviceName: 'example-service' })
    .listen(8000, '127.0.0.1', () => Logger.info('服务已启动'));
```

响应与错误契约、执行顺序、模板语法与内置类型、取值类型保证、内置中间件、优雅关闭选项等
完整约定见 **[docs/httpServer.md](./docs/httpServer.md)**。

### 读 / 写 YAML

```js
import { Yaml } from '#YukiLib/yaml';

const config = Yaml.parse(`
service: demo
port: 8080
tags:
  - a
  - b
`);

// 文件版本：绝对路径原样使用，相对路径基于宿主项目根（与 .env / 配置文件同一规则）
const appConfig = await Yaml.parseFile('config/app.yaml');

// 写出：输出可被 parse 回等价值（Map/Set/Date/Buffer 用显式标签，环状结构用锚点/别名）
Yaml.stringify({ service: 'demo', port: 8080 });
Yaml.stringifyAll([{ a: 1 }, { b: 2 }]);
```

支持完整 YAML 1.2 语法（块/流集合、`|` 与 `>` 块标量、锚点/别名、`<<` 合并键、
`%YAML` / `%TAG` 指令、显式标签、`?` 复杂键、多文档）。
选项表、四张隐式类型表、安全限额（别名 / 合并展开、嵌套深度）、错误定位与 round-trip 例外清单
见 **[docs/yaml.md](./docs/yaml.md)**。

## TypeScript

类型声明随包发布（`types/`，与 `src/` 同构），与运行时实现同源，无额外配置即可使用：

```ts
import { Router } from 'ysyuki-lib-on-nodejs';
import type { RouteOptions } from 'ysyuki-lib-on-nodejs/httpServer/router';

const router = new Router({ basePath: '/api' });
const options: RouteOptions = { name: 'users' };
router.get('/users/{id:int}', () => 'ok', options);
```

宿主 `tsconfig.json` 建议（与包内 `exports` 的 `types` 条件一一对应）：

```json
{
    "compilerOptions": {
        "module": "nodenext",
        "moduleResolution": "nodenext",
        "strict": true,
        "types": ["node"]
    }
}
```

| 约定 | 说明 |
| --- | --- |
| 解析范围 | `node16` / `nodenext` / `bundler`（都读 `exports` 的 `types` 条件）。老式 `moduleResolution: "node"`（node10）不认子路径导出；本库 ESM-only、CJS 运行期本就不支持，故不承诺 |
| `@types/node` | 声明中出现 `Buffer`、`node:http` 等 Node 类型，宿主需装 `@types/node`（Node + TS 项目的常规配置） |
| 自引用别名 | 宿主 `imports` 里的 `#YukiLibG/*` 映射与运行期走同一份 `exports`，TypeScript 同样能解析 |
| 类型精度 | 类型来自 JSDoc 且与注释同步；少数刻意宽松的入口（如路由处理器形参）是 `any`，补 JSDoc 即可收紧，不动运行时 |
| `@typedef` 位置 | `HttpServerOptions` / `MiddlewareFn` / `RouteMiddleware` / `RouteEntry` 等定义在子域明细模块，从明细子路径导入（如 `.../httpServer/server`）；barrel 只重导出运行时值 |

## 模块

| 子路径 | 导出 |
| --- | --- |
| `ysyuki-lib-on-nodejs/config` | `Config` — 宿主根、`.env`、`config.yaml` / `config.json`（`choiceFormat`）与开发配置；小写包装 `getenv` / `getcfg` / `isdev` |
| `ysyuki-lib-on-nodejs/logger` | `Logger` / `SubLogger` — 结构化日志；`Logger.create({ level })` 得到等级独立的子 logger |
| `ysyuki-lib-on-nodejs/httpClient` | `HttpClient` — 出站 HTTP/HTTPS 客户端 |
| `ysyuki-lib-on-nodejs/yaml` | `Yaml` / `YamlError` — YAML 1.2 读取 / 写出 |
| `ysyuki-lib-on-nodejs/funcResult` | `FuncResult` — 不可变业务结果对象 |
| `ysyuki-lib-on-nodejs/httpServer` | `HttpServer` / `Router` / `HttpReq` / `HttpRes` / `AppError` / `Middleware` / `ServerLogger` / `encodeUrlParam` / `HTTP_METHODS` |
| `ysyuki-lib-on-nodejs/httpServer/<name>` | 子域明细：`server` / `context` / `httpReq` / `httpRes` / `appError` / `serverLogger` / `router` / `onion` / `middleware` |
| `ysyuki-lib-on-nodejs/yaml/<name>` | 子域明细：`yaml`（入口类）/ `yamlError` / `reader` / `scanner` / `parser` / `composer` / `schema` / `constructor` / `stringify` / `options`（内部层不承诺兼容） |

包根 `ysyuki-lib-on-nodejs` 聚合以上全部 13 个类，等价于逐个从子路径导入。

## 宿主项目可选文件

全部基于**宿主项目根**解析，优先级（首次解析后缓存）：
`Config.setRootDir(dir)` → 环境变量 `YUKI_PROJECT_ROOT` → 入口脚本向上最近的含 `package.json` 的目录 →
`process.cwd()`。`setRootDir(null)` 恢复自动解析并重置缓存；测试里建议显式指定临时根目录。

配置文件格式由 `Config.choiceFormat('yaml' | 'json')` 决定，**默认 `'yaml'`**（当前值读 `Config.configFormat`）：

```js
import { Config } from '#YukiLib/config';

// Config.choiceFormat('json');  // 使用 config.json 时在初始化之前设置
const loaded = await Config.init();
const port = Config.getConfig('port');
```

**迁移提示**　启动时先等待 `Config.init()`。主配置不可用时返回 `false`，
不会因请求取值反复访问文件。并发初始化共享读取，`getConfig`、`getEnv`、`isDev`
只查内存。初始化前只能读取已有环境变量，配置键和开发状态默认返回 `false`。
修改根目录、格式或开发文件路径后重新初始化。同路径更新用 `await Config.reload()`，
读取期间可访问原配置，失败后主配置不可用。已有的 `process.env` 键始终优先，包括先前加载的值。
单独调用 `configRead()`、`envRead()`、`devConfigRead()` 也要等待 Promise。

入口目录在 ESM 模块加载时异步探测，使用静态 import 或 await import()。
`Yaml.parseFile()` 和 `Yaml.parseFileAll()` 返回 Promise，文件错误通过拒绝传递。
字符串 YAML 解析、JSON 编解码和日志格式化仍消耗调用线程 CPU。

三个全小写便捷包装与驼峰方法**完全等价**（转发调用，替换驼峰方法后包装同样跟着变）：
`Config.getenv(key)` = `Config.getEnv(key)`、`Config.getcfg(key)` = `Config.getConfig(key)`、
`Config.isdev()` = `Config.isDev()`。

两种格式**只换扩展名、互不回退**：yaml 只读 `config.yaml` / `dev.config.yaml`，
json 只读 `config.json` / `dev.config.json`。切换格式会重置配置缓存与 dev 判定缓存；
`setRootDir()` 与 `choiceFormat()` 互不重置对方设置。

| 路径 | 必需 | 说明 |
| --- | --- | --- |
| `config.yaml`（默认）/ `config.json` | 视项目 | `Config.getConfig(key)` 的取值来源；缺失、解析失败或内容整体不是对象时一律返回 `false` 并记一次 WARN（只带路径与脱敏后的失败类别，不带文件内容） |
| `.env` | 否 | `Config.getEnv(key)` 的补充来源；系统环境变量优先，文件缺失静默忽略；兼容 UTF-8 BOM，不支持 UTF-16 |
| `dev.config.yaml`（默认）/ `dev.config.json` | 否 | **存在即开发环境**：日志默认全级别，取值走 `dev[name] > config[name.dev] > config[name]` |
| `CA/cacert.pem` | 否 | 只有私有 / 自签名 CA 才需要（公共站点走 Node 内置根 CA）；`ca` 为**替换**语义，只放需额外信任的私有 CA，想追加用 `NODE_EXTRA_CA_CERTS` |
| `log/` | 否 | 自动创建；`app-YYYY-MM-DD.log`，保留最近 3 天 |

### 日志等级

```js
import { Logger } from '#YukiLib/logger';

Logger.defaultLevel;                            // 宿主根有当前格式的 dev 配置文件 → info，否则 warn
const access = Logger.create({ level: 'info' }); // 子 logger 各自独立，不影响根 Logger
access.info('访问明细');                          // 生产环境同样记录
Logger.info('一般信息');                          // 生产默认 warn 阈值 → 丢弃

// HttpServer 实例同理：new ServerLogger({ serviceName, level }) / server.logger.level = 'warn'
```

等级为**阈值**语义（`warn` 记 warn+error，`info` 记全部，`error` 只记 error）。
行格式 `ISO时间\tLEVEL\t消息\t附加字段JSON`；不可序列化的字段降级为 `[Circular]` /
`[BigInt 10]` / `[Getter threw]` 等标记，两个写通道各自独立失败——Logger 常是 `catch` / `onError`
的兜底路径，不能反过来炸宿主。开发状态随配置快照更新。

文件日志按入队顺序异步批量追加。手动清理用 `await Logger.cleanup()`。
读取日志前用 `await Logger.flush()`，宿主退出前停止生产日志并 `await Logger.close()`。
两者等待此前文件任务完成，允许后续继续写入，不保证物理刷盘或写入成功。
`HttpServer.close()` 和信号关闭流程会等待文件队列。强制退出可能丢失待写日志。

队列按 UTF-8 字节计，8 MiB 以上的新行丢弃，单批目标 64 KiB。
通过 `Logger.stats` 查看在途字节 `pendingBytes`、累计丢弃行 `droppedLines` 和失败行 `failedLines`。
持续批量生产时可分段等待 `flush()`。stdout 出现背压时跳过该通道；
宿主标准输出可能同步阻塞，延迟敏感服务可设置 `Logger.stdout = false` 仅写异步文件。

## 仓库结构

```
src/             基础设施与出站模块：config / logger / httpClient / funcResult / index
src/httpServer/  入站 HTTP 服务端框架：server / context / httpReq / httpRes / appError /
                 serverLogger / router / onion / middleware（含子域 barrel）
src/yaml/        YAML 1.2 读取 / 写出：yaml（入口类）/ yamlError / reader / scanner /
                 parser / composer / schema / constructor / stringify / options（含子域 barrel）
types/           JSDoc 生成的类型声明，与 src/ 同构；入库、随包发布，不要手改（pnpm types:build 重建）
test/            与 src/ 同构镜像；每个模块的实现与测试同仓库同提交
ci/ .github/     CI 夹具与工作流（不进包，files 只含 src 与 types）；ci/typecheck/ 是类型侧的宿主视角夹具
```

## 开发与发布

```bash
pnpm check        # tsc 静态类型检查（jsconfig.json + JSDoc），exit 0
pnpm types:build  # 从 JSDoc 重建 types/（改了 JSDoc / 新增模块必跑，并把产物一起提交）
pnpm types:check  # 重建 types/ + 用 ci/typecheck/ 的宿主视角夹具编译校验（strict + nodenext）
pnpm test         # node:test 全量
```

`pnpm check` 与 `pnpm types:check` 就是 CI typecheck 作业逐字执行的命令（后者顺带重建 `types/`），
随后 CI 再用 `git status --porcelain -- types` 确认产物与源码同步——漂移即红，防止发布出去的类型是旧的。
测试脚本里 `test/*.test.js` 与 `test/**/*.test.js` 两个模式
**必须都保留**：bash 默认（`globstar off`）下 `**` 等同 `*`，只写后者会静默漏掉 `test/` 顶层的测试文件。

**发新版**：改 `package.json` 的 `version` 并在 [CHANGELOG.md](./CHANGELOG.md) 补一条对应版本
（条目日期取发版当天）→ 推 `release` 分支。CI 依次做四件事：
三系统（ubuntu / windows / macos）× Node 24 验收（外加一格 ubuntu + Node 26 探 `engines` 上界）；
`pnpm pack` 装进临时宿主校验包边界与 `exports`；**版本门禁**——`version` 严格大于最新 `v*` tag 时
自动打并推送 `v<version>`（相等跳过、低于报错，不允许版本回退）；最后按刚推上去的 tag 真实安装一次并冒烟。
所以一个 tag 的含义就是"三系统验证过、装得上、用得了"。**不要手工打 tag**（不在流水线校验范围内）。

## 文档

- [CHANGELOG.md](./CHANGELOG.md) — 更新日志（Keep a Changelog + SemVer，与 `v*` tag 对应）
- [docs/httpServer.md](./docs/httpServer.md) — httpServer 框架的完整行为约定
- [docs/yaml.md](./docs/yaml.md) — YAML 读取 / 写出的完整行为约定（语法覆盖、选项、安全限额、round-trip 例外）
- [docs/migrateFrom.md](./docs/migrateFrom.md) — 旧 API 迁移对照，以及历次行为/安全差异（含破坏性变更清单）

## 许可证

[MIT](./LICENSE)
