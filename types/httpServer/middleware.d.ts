export type MiddlewareFn = (ctx: any, next: () => Promise<void>) => any;
export type CorsOptions = {
    /**
     * 允许的来源，默认 '*'（无凭证时的开放策略）
     */
    origin?: string;
    /**
     * 允许的方法
     */
    methods?: string;
    /**
     * 允许的请求头
     */
    headers?: string;
    /**
     * 是否允许携带凭证；为 true 时必须显式指定非 '*' 的 origin，否则构造时抛错
     */
    credentials?: boolean;
    /**
     * 预检结果缓存秒数
     */
    maxAge?: number;
    /**
     * 是否短路 OPTIONS 预检
     */
    preflight?: boolean;
};
/**
 * @fileoverview 内置可选中间件（opt-in，默认不启用）
 *
 * 用法：`router.use(Middleware.cors()); router.use(Middleware.accessLog());`
 * 或在分组内 `group.use(...)` 只作用于该分组。
 */
/**
 * @typedef {(ctx: any, next: () => Promise<void>) => any} MiddlewareFn 中间件函数签名
 * @typedef {object} CorsOptions 跨域中间件选项（默认开放来源、不携带凭证）
 * @property {string} [origin] 允许的来源，默认 '*'（无凭证时的开放策略）
 * @property {string} [methods] 允许的方法
 * @property {string} [headers] 允许的请求头
 * @property {boolean} [credentials] 是否允许携带凭证；为 true 时必须显式指定非 '*' 的 origin，否则构造时抛错
 * @property {number} [maxAge] 预检结果缓存秒数
 * @property {boolean} [preflight] 是否短路 OPTIONS 预检
 */
/**
 * 内置可选中间件工厂（全静态方法，不调用即不生效）
 *
 * 三者职责：
 * - cors：跨域响应头 + OPTIONS 预检短路（204，不进入处理器）；
 * - accessLog：在响应 `finish` 时输出一行访问日志（状态码取最终值，异常路径同样记录）；
 * - requestId：把请求标识回写到响应头，便于前后端与日志三方关联。
 *
 * 完整约定（各选项默认值与预检行为）见本文件顶部 `@fileoverview` 与 docs/httpServer.md 的「内置中间件」。
 *
 * 常用入口：cors / accessLog / requestId
 */
export declare class Middleware {
    /**
     * 跨域中间件
     *
     * 默认 `origin: '*'`（不带凭证）。`credentials: true` 时必须显式指定非 `'*'` 的 origin，
     * 否则构造中间件时抛 Error（启动期配置错误），避免"任意站点可携带凭证调用本 API"。
     *
     * @default options = {}
     * @param {CorsOptions} [options] 选项
     * @returns {MiddlewareFn} 中间件
     * @throws {Error} credentials 为 true 但未显式指定非 `'*'` 的 origin
     */
    static cors(options?: CorsOptions): MiddlewareFn;
    /**
     * 访问日志中间件（响应结束时输出，状态码为最终值）
     *
     * 是否记录由所属 HttpServer 实例的 ServerLogger 等级决定（见 `HttpServer` 的 `logLevel`），
     * 因此不同服务的访问日志等级互不影响。
     *
     * @returns {MiddlewareFn} 中间件
     */
    static accessLog(): MiddlewareFn;
    /**
     * 请求标识中间件（回写响应头）
     *
     * @default options = {}
     * @param {object} [options] 选项
     * @param {string} [options.header] 响应头名
     * @returns {MiddlewareFn} 中间件
     */
    static requestId(options?: {
        header?: string;
    }): MiddlewareFn;
}
