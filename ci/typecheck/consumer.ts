/**
 * TypeScript 消费者冒烟夹具
 *
 * 扮演"宿主项目"：只按包对外承诺的解析规则导入，验证 `types/` 产物真的可用。
 * - 入口形态：包根 / 子路径 barrel（`httpServer`、`yaml`）/ 子域明细（`yaml/yaml`、`httpServer/router`）
 *   / `imports` 自引用别名（`#YukiLib/*`），全部走 `exports` 的 `types` 条件；
 * - 正向断言：关键契约的类型形状（字面量联合、`string | false`、只读方法表等）写死在消费侧；
 * - 反向断言：`@ts-expect-error` 保证类型真的收窄——哪天退化成 `any`，这里会因为"多余指令"而报红。
 *
 * 本文件不执行、不进包、不参与 `pnpm check`；只由 `pnpm types:check` 编译（ci/typecheck/tsconfig.json）。
 */
import {
    AppError,
    Config,
    FuncResult,
    HttpClient,
    HttpReq,
    HttpRes,
    HttpServer,
    Logger,
    Middleware,
    Router,
    ServerLogger,
    Yaml,
    YamlError,
} from 'ysyuki-lib-on-nodejs';
import { encodeUrlParam, HTTP_METHODS, Router as RouterFromBarrel } from 'ysyuki-lib-on-nodejs/httpServer';
import type { HttpServerOptions } from 'ysyuki-lib-on-nodejs/httpServer/server';
import type { MiddlewareFn } from 'ysyuki-lib-on-nodejs/httpServer/middleware';
import type { RouteEntry, RouteMatch, RouteMiddleware, RouteOptions } from 'ysyuki-lib-on-nodejs/httpServer/router';
import { Yaml as YamlFromDetail } from 'ysyuki-lib-on-nodejs/yaml/yaml';
import { YamlError as YamlErrorFromBarrel } from 'ysyuki-lib-on-nodejs/yaml';
import { Config as ConfigByAlias } from '#YukiLib/config';
import { Router as RouterByAlias } from '#YukiLib/httpServer';
import { Yaml as YamlByAlias } from '#YukiLib/yaml';

/* ────────────── 入口一致性：三种写法指向同一实现，类型也必须同一 ────────────── */

const router: Router = new Router({ basePath: '/api' });
const routerByAlias: RouterByAlias = router;
const routerAgain: Router = new RouterFromBarrel({ basePath: '/api' });
const yamlSame: typeof Yaml = YamlFromDetail;
const yamlAliasSame: typeof Yaml = YamlByAlias;
const yamlErrorSame: typeof YamlError = YamlErrorFromBarrel;
const configSame: typeof Config = ConfigByAlias;

/* ────────────── 正向断言：公共契约的类型形状 ────────────── */

// Config：格式是两个字面量，取值失败是 false 而不是 string
const initialized: Promise<boolean> = Config.init();
const reloaded: Promise<boolean> = Config.reload();
const flushed: Promise<void> = Logger.flush();
const yamlFiles: Promise<any[]> = Yaml.parseFileAll('example.yaml');
const format: 'yaml' | 'json' = Config.configFormat;
const envValue: string | false = Config.getEnv('ANY_KEY');
const devMode: boolean = Config.isDev();
const rootDir: string = Config.getRootDir();

// Router：模板注册、匹配结果、路由表条目
const handler = (): string => 'ok';
router.get('/users/{id:int}', handler, { name: 'users' } satisfies RouteOptions);
const routeMiddleware: RouteMiddleware = (ctx, next) => next();
router.use(routeMiddleware);
const match: RouteMatch = router.match('/api/users/1', 'GET');
const matchStatus: 'hit' | 'methodNotAllowed' | 'badParam' | 'notFound' = match.status;
const entry: RouteEntry = router.getRoutes()[0]!;
const methodsOfRoute: string[] = entry.methods;
const allowedMethods: readonly string[] = HTTP_METHODS;
const encoded: string = encodeUrlParam('a b/c', { keepSlash: true });
const generated: string = router.generate('users', { id: 1 });

// httpServer：选项类型与实例生命周期
const serverOptions: HttpServerOptions = { router, serviceName: 'smoke', port: 0 };
const server: HttpServer = HttpServer.create(serverOptions);
const closing: Promise<void> = server.close();
const middlewareFn: MiddlewareFn = Middleware.cors({});
const serverLogger: ServerLogger = new ServerLogger({ serviceName: 'smoke' });

// HttpReq / HttpRes：静态门面
const reqPath: string = HttpReq.getPath();
const resHeaders: void = HttpRes.status(200);
const postData: Record<string, any> = HttpReq.getBody();

// Logger：根 Logger 静态、子 logger 实例
const subLogger = Logger.create({ level: 'info' });
const logged: void = subLogger.info('smoke', { a: 1 });

// Yaml：纯静态入口，解析返回 any、写出返回 string
const document: any = Yaml.parse('a: 1');
const documents: Array<any> = Yaml.parseAll('--- 1\n--- 2\n');
const serialized: string = Yaml.stringify({ a: 1 });

// HttpClient：返回结构含 status / headers / body
const client = new HttpClient();
const safe: string = client.safeUrl('www.example.com');
const post = client.post('https://example.com/', { a: 1 });
const responseStatus: Promise<number> = post.then((res) => res.status);

// 值对象与错误类型
const result: FuncResult = FuncResult.ok({ a: 1 });
const resultCode: number = result.getCode();
const appError: AppError = new AppError('bad', 400);
const yamlError: YamlError = new YamlError('parse', 'bad');

/* ────────────── 反向断言：类型收窄有效（退化成 any 会报"多余指令"） ────────────── */

// @ts-expect-error 路由表是 RouteEntry[]，不是 number[]
const notNumbers: number[] = router.routes;
// @ts-expect-error 配置格式只有 yaml / json
Config.choiceFormat('toml');
// @ts-expect-error 环境变量缺失返回 false，不能当 string 用
const envStrict: string = Config.getEnv('ANY_KEY');
// @ts-expect-error Yaml 是纯静态类，实例上没有 parse
new Yaml().parse('a: 1');
// @ts-expect-error YamlError 至少需要 kind 与 reason 两个参数
new YamlError('bad');
// @ts-expect-error 匹配状态是四个字面量的联合
const badStatus: 'ok' = match.status;
// @ts-expect-error 路由条目字段是必填的
const badEntry: RouteEntry = { methods: [] };

console.log({
    format,
    envValue,
    devMode,
    rootDir,
    matchStatus,
    methodsOfRoute,
    allowedMethods,
    encoded,
    generated,
    closing,
    middlewareFn,
    serverLogger,
    reqPath,
    resHeaders,
    postData,
    logged,
    document,
    documents,
    serialized,
    safe,
    responseStatus,
    resultCode,
    appError,
    yamlError,
    routerByAlias,
    routerAgain,
    yamlSame,
    yamlAliasSame,
    yamlErrorSame,
    configSame,
    notNumbers,
    envStrict,
    badStatus,
    badEntry,
});
