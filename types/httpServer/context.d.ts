export type HttpBodySource = 'json' | 'form';
export type HttpContext = {
    /**
     * 原始请求对象
     */
    req: import('node:http').IncomingMessage;
    /**
     * 原始响应对象
     */
    res: import('node:http').ServerResponse;
    /**
     * HTTP 方法（大写）
     */
    method: string;
    /**
     * 归一化后的请求路径
     */
    path: string;
    /**
     * 路径参数（按模板类型转换）
     */
    params: Record<string, string | number | boolean>;
    /**
     * 查询参数
     */
    query: URLSearchParams;
    /**
     * 请求体（已解析；空体/无体为空对象）
     */
    body: Record<string, any>;
    /**
     * 请求体来源（内部使用，决定取值校验语义）
     */
    bodySource: HttpBodySource;
    /**
     * 请求体原始文本
     */
    rawBody: string;
    /**
     * 请求标识（日志与排障关联用）
     */
    requestId: string;
    /**
     * 中间件共享状态（约定键名，避免互踩）
     */
    state: Record<string, any>;
    /**
     * 请求级日志
     */
    logger: import('./serverLogger.js').ServerLoggerRequestLog;
    /**
     * Cookie 惰性解析缓存（内部使用）
     */
    cookies?: Record<string, string>;
    /**
     * 是否已由 HttpRes 写出过响应（内部使用，供入口识别短路中间件）
     */
    responded?: boolean;
    /**
     * 路由处理器是否已被派发执行（内部使用，供入口把
     * "处理器无输出"这一文档化正常路径与"中间件漏调 next()"区分开）
     */
    dispatched?: boolean;
};
/**
 * 在指定请求上下文中执行处理链（框架内部使用）
 *
 * @template T
 * @param {HttpContext} ctx 请求上下文
 * @param {() => T} handler 处理函数（可返回 Promise）
 * @returns {T} handler 的返回值
 */
export declare function runWithContext<T>(ctx: HttpContext, handler: () => T): T;
/**
 * 读取当前请求上下文
 *
 * @returns {HttpContext} 当前请求上下文
 * @throws {Error} 不在请求上下文中时抛出（避免静默返回脏数据）
 */
export declare function getCurrentContext(): HttpContext;
/**
 * 读取当前请求上下文（不存在时返回 null，供可选场景判定）
 *
 * @returns {HttpContext|null} 当前请求上下文或 null
 */
export declare function tryGetCurrentContext(): HttpContext | null;
