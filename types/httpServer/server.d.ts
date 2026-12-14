import { ServerLogger } from './serverLogger.js';
export type HttpServerOptions = {
    /**
     * 路由器（必填）
     */
    router: import('./router.js').Router;
    /**
     * 服务名（404/405 响应体 name 字段与日志字段）
     */
    serviceName?: string;
    /**
     * 默认监听地址
     */
    host?: string;
    /**
     * 默认监听端口
     */
    port?: number;
    /**
     * 请求体大小上限（字节）
     */
    bodyLimit?: number;
    /**
     * 请求头接收超时（毫秒）
     */
    headersTimeout?: number;
    /**
     * 请求整体超时（毫秒）
     */
    requestTimeout?: number;
    /**
     * 长连接空闲超时（毫秒）
     */
    keepAliveTimeout?: number;
    /**
     * 处理器无输出时补空 200
     */
    emptyResponse?: boolean;
    /**
     * 注册到进程级信号注册表，收到 SIGINT/SIGTERM 时优雅关闭
     */
    gracefulShutdown?: boolean;
    /**
     * 优雅关闭完成后是否结束进程；仅当所有已注册实例均为 true 才 process.exit
     */
    exitOnShutdown?: boolean;
    /**
     * 关闭超时（毫秒）：到点强制断开剩余连接
     */
    shutdownTimeout?: number;
    /**
     * 服务器日志等级（省略时跟随 Logger 默认：开发 info / 生产 warn）
     */
    logLevel?: 'info' | 'warn' | 'error';
    /**
     * 异常钩子（含 AppError）
     */
    onError?: (err: any, ctx: import('./context.js').HttpContext) => void;
};
/**
 * 路径标准化
 *
 * 请求路径归一化：补齐首斜杠、折叠连续斜杠（两个及以上）、剥离尾部斜杠；
 * 解码由 URL/decodeURI 原生处理。
 *
 * 折叠用 `\/{2,}` 而非逐个替换 `//`：`//a///b/` 这类路径只替换一次会残留 `//`，
 * 与 `/a/b` 归一化结果不一致，导致同一路由对"多写斜杠的请求"时而命中时而 404。
 *
 * @param {string} rawPath 原始请求路径（URL pathname）
 * @returns {string} 标准化后的匹配路径（根路径为 ''）
 */
export declare function normalizePath(rawPath: string): string;
/**
 * 解析请求目标（origin-form / absolute-form）为路径与查询串
 *
 * 注意：不能用 `new URL(req.url, base)` 一步解析——当路径以 `//` 开头时会被
 * 按协议相对 URL 解析（`//health` → host=health），语义错误；仅对代理
 * absolute-form（`http(s)://...` 开头）使用 URL 原生解析。
 *
 * @param {string} rawUrl 原始请求目标（req.url）
 * @returns {{pathname: string, searchParams: URLSearchParams}} 路径与查询参数
 */
export declare function parseRequestTarget(rawUrl: string): {
    pathname: string;
    searchParams: URLSearchParams;
};
/**
 * 解析 JSON 请求体
 *
 * 空体/纯空白：空对象；解析失败：400 `参数错误`（不再静默当空对象）；
 * 合法但非对象/数组的标量：空对象（字段读取时按缺失处理）。
 *
 * @param {string} rawBody 请求体原文
 * @returns {Record<string, any>} 已解析请求体
 * @throws {AppError} 请求体非法 JSON
 */
export declare function parseJsonBody(rawBody: string): Record<string, any>;
/**
 * 解析 `application/x-www-form-urlencoded` 请求体
 *
 * 与 `URLSearchParams` 同语义（`+` 视作空格、百分号解码、非法编码原样保留，不抛错）：
 * 同名键取**首个**值（与 `HttpReq.getQuery` 的取值语义一致，避免同一键在两种来源下行为分叉）；
 * 空体/纯空白：空对象；无 `=` 的片段（如 `flag`）按空串值收录。
 *
 * 值一律保持字符串：类型转换交给 `HttpReq.getPostData` 按调用方声明的类型完成，
 * 这样 `getPostData('page', 'int')` 在 form 与 JSON 两种来源下写法一致。
 *
 * @param {string} rawBody 请求体原文
 * @returns {Record<string, string>} 已解析请求体（值均为字符串）
 */
export declare function parseFormBody(rawBody: string): Record<string, string>;
/**
 * 入站 HTTP 服务（装配层：上下文 → 请求体 → 中间件洋葱 → 路由 → 唯一兜底出口）
 *
 * 契约摘要：全局中间件**先于**路由决策执行（404 / 405 也经过它）；处理器返回非 undefined
 * 即自动经 `HttpRes.jsonRes` 序列化为 JSON 200；异常一律走唯一兜底出口
 * （AppError 按 `statusCode` 输出，未捕获异常记日志后输出 500，响应已开始时只记日志并 destroy）；
 * 优雅关闭由进程级共享信号注册表处理，`exitOnShutdown` 默认 false（交回宿主）。
 *
 * 完整约定（请求体解析、五条兜底分支、超时与优雅关闭）见本文件顶部 `@fileoverview` 与 docs/httpServer.md。
 *
 * 常用入口：create / listen / close / port / logger
 */
export declare class HttpServer {
    #private;
    /**
     * @param {HttpServerOptions} options 选项
     */
    constructor(options: HttpServerOptions);
    /**
     * 创建服务实例
     *
     * @param {HttpServerOptions} options 选项
     * @returns {HttpServer} 实例
     */
    static create(options: HttpServerOptions): HttpServer;
    /**
     * 当前实际监听端口（listen(0) 后为系统分配端口）
     * @returns {number} 端口
     */
    get port(): number;
    /**
     * 本实例的服务器日志（可在此调整等级：`server.logger.level = 'info'`）
     * @returns {ServerLogger} 服务器日志
     */
    get logger(): ServerLogger;
    /**
     * 启动监听
     *
     * @default port = this.#options.port, host = this.#options.host, callback = undefined
     * @param {number} [port] 端口（省略用构造选项；0 表示系统分配）
     * @param {string} [host] 监听地址
     * @param {() => void} [callback] 监听成功回调
     * @returns {HttpServer} 自身（可链式调用）
     */
    listen(port?: number, host?: string, callback?: () => void): HttpServer;
    /**
     * 关闭服务（等待进行中的请求结束）
     *
     * @returns {Promise<void>} 关闭完成
     */
    close(): Promise<void>;
}
