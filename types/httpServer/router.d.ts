export type RouteMiddleware = (ctx: any, next: () => Promise<void>) => any;
export type RouteOptions = {
    name?: string | null;
    middleware?: RouteMiddleware[];
};
export type RouteEntry = {
    /**
     * 允许的方法（`*` / `any()` 已在注册期展开为 `HTTP_METHODS`，故永不含 `*`）
     */
    methods: string[];
    /**
     * 注册时的路由模式
     */
    route: string;
    /**
     * 处理器
     */
    target: Function;
    /**
     * 路由名
     */
    name: string | null;
    /**
     * 编译后的正则（无占位符时为 null）
     */
    regex: RegExp | null;
    /**
     * 各路径参数的类型
     */
    paramTypes: Record<string, string>;
    /**
     * 该路由绑定的中间件
     */
    middleware: RouteMiddleware[];
};
export type BadParam = {
    name: string;
    type: string;
};
export type RouteMatch = {
    status: 'hit' | 'methodNotAllowed' | 'badParam' | 'notFound';
    target: Function | null;
    params: Record<string, string | number | boolean>;
    name: string | null;
    allowed: string[];
    badParam: BadParam | null;
    middleware: RouteMiddleware[];
};
export type SegmentMatch = {
    params: Record<string, string | number | boolean>;
    badParam: BadParam | null;
};
/**
 * 标准 HTTP 方法集合（RFC 9110 §9 + PATCH）
 *
 * `*`（即 `any()`）在注册期展开成这份列表，而不是"接受任意方法"：通配方法的路由
 * 会让非标准动词（`BLOB`、拼错的 `DELEET`）也静默进入处理器，且 405 对其永不触发。
 * 自定义 / WebDAV 动词请显式注册（`map('PROPFIND', ...)`）。
 *
 * @type {readonly string[]}
 */
export declare const HTTP_METHODS: readonly string[];
/**
 * URL 参数编码（反向路由与手工拼 URL 共用）
 *
 * 把变量安全地拼进 URL：编码后 `#` / `?` / `/` / 空格等结构字符变成 `%XX`，
 * 不会再被解析成 URL 结构（`#` 之后的内容原本根本不会发给服务器）。
 * 默认整段编码；`keepSlash: true` 保留 `/` 作为分隔符（跨斜杠类型 `{path:path}` / `{rest:all}` 用）。
 *
 * @default options = {}
 * @param {any} value 原始值（非字符串经 String() 转换）
 * @param {object} [options] 选项
 * @param {boolean} [options.keepSlash] 是否保留斜杠作为路径分隔符
 * @returns {string} 已编码的 URL 片段
 */
export declare function encodeUrlParam(value: any, options?: {
    keepSlash?: boolean;
}): string;
/**
 * 路由表（注册、匹配与反向生成）
 *
 * 契约摘要：匹配按注册顺序、先注册先命中；`match` 返回 `status` 为
 * hit / methodNotAllowed / badParam / notFound 的匹配结果；路径命中而方法不符时给出 `allowed`（405 用）；
 * `int` / `float` 段仅在结果能精确表示该十进制文本时才转 number，否则判为 badParam。
 *
 * 完整约定（模板语法、注册期语法与正则护栏、安全红线、中间件绑定）见本文件顶部 `@fileoverview` 与 docs/httpServer.md。
 *
 * 常用入口：get / post / put / patch / delete / map / any / use / group / match / generate / addMatchTypes
 */
export declare class Router {
    #private;
    /**
     * 全部路由
     * @type {RouteEntry[]}
     */
    routes: RouteEntry[];
    /**
     * 命名路由表（routeName -> route）
     * @type {Record<string, string>}
     */
    namedRoutes: Record<string, string>;
    /**
     * 忽略请求 URL 的开头部分（应用位于子目录时）
     * @type {string}
     */
    basePath: string;
    /**
     * 尾斜杠策略：ignore（默认，忽略）/ strict（严格）
     * @type {'ignore'|'strict'}
     */
    trailingSlash: 'ignore' | 'strict';
    /**
     * 类型表
     * @type {Record<string, string>}
     */
    matchTypes: Record<string, string>;
    /**
     * 全局中间件（分发时组合，注册顺序即执行顺序）
     * @type {RouteMiddleware[]}
     */
    globalMiddleware: RouteMiddleware[];
    /**
     * @default options = {}
     * @param {object} [options] 选项
     * @param {Array<[string, string, Function, (string|RouteOptions)?]>} [options.routes] 批量路由
     * @param {string} [options.basePath] 基础路径
     * @param {'ignore'|'strict'} [options.trailingSlash] 尾斜杠策略
     * @param {Record<string, string>} [options.types] 追加/覆盖的匹配类型
     */
    constructor(options?: {
        routes?: Array<[string, string, Function, (string | RouteOptions)?]>;
        basePath?: string;
        trailingSlash?: 'ignore' | 'strict';
        types?: Record<string, string>;
    });
    /**
     * 获取全部路由（只读视图）
     * @returns {RouteEntry[]} 全部路由
     */
    getRoutes(): RouteEntry[];
    /**
     * 从数组批量添加路由，格式：[[method, route, target, options], ...]
     *
     * @param {Array<[string, string, Function, (string|RouteOptions)?]>} routes 路由数组
     */
    addRoutes(routes: Array<[string, string, Function, (string | RouteOptions)?]>): void;
    /**
     * 设置基础路径（应用运行于子目录时有用）
     *
     * @param {string} basePath 基础路径
     */
    setBasePath(basePath: string): void;
    /**
     * 追加命名匹配类型（同名键会被覆盖）
     *
     * 类型名与片段在注册期即校验：含空格/`:`/`?`/`}` 的名字在模板里根本写不出来，
     * 空片段会编译成匹配空串的 `(?<v>)`，两者都是静默失效的陷阱。
     *
     * @param {Record<string, string>} matchTypes 类型表，键为名称，值为正则片段
     * @throws {Error} 类型名不合法，或正则片段为空
     */
    addMatchTypes(matchTypes: Record<string, string>): void;
    /**
     * 注册中间件（全局；在 `group()` 内注册则绑定该分组）
     *
     * @param {...RouteMiddleware} middlewares 中间件
     */
    use(...middlewares: RouteMiddleware[]): void;
    /**
     * 注册分组（共享路径前缀与中间件）
     *
     * @param {string} prefix 路径前缀
     * @param {(router: Router) => void} callback 分组内注册回调（可嵌套）
     */
    group(prefix: string, callback: (router: Router) => void): void;
    /**
     * 将路由映射到目标处理器
     *
     * @default options = null
     * @param {string} method HTTP 方法，或 `|` 分隔的多方法（GET|POST），`*` 展开为 `HTTP_METHODS`
     * @param {string} route 路由模式
     * @param {Function} target 处理器 `(ctx) => any`
     * @param {string|RouteOptions|null} [options] 路由名（字符串）或选项对象 `{ name, middleware }`
     * @throws {Error} 方法声明为空/非法，或 `*` 与其他方法并列
     */
    map(method: string, route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 注册 GET 路由
     *
     * @default options = null
     * @param {string} route 路由模式
     * @param {Function} target 处理器
     * @param {string|RouteOptions|null} [options] 路由名或选项
     */
    get(route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 注册 POST 路由
     *
     * @default options = null
     * @param {string} route 路由模式
     * @param {Function} target 处理器
     * @param {string|RouteOptions|null} [options] 路由名或选项
     */
    post(route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 注册 PUT 路由
     *
     * @default options = null
     * @param {string} route 路由模式
     * @param {Function} target 处理器
     * @param {string|RouteOptions|null} [options] 路由名或选项
     */
    put(route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 注册 PATCH 路由
     *
     * @default options = null
     * @param {string} route 路由模式
     * @param {Function} target 处理器
     * @param {string|RouteOptions|null} [options] 路由名或选项
     */
    patch(route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 注册 DELETE 路由
     *
     * @default options = null
     * @param {string} route 路由模式
     * @param {Function} target 处理器
     * @param {string|RouteOptions|null} [options] 路由名或选项
     */
    delete(route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 注册任意**标准**方法的路由（`HTTP_METHODS`：GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS/TRACE/CONNECT）
     *
     * 非标准动词不会命中本路由而是得到 405；需要放行自定义动词（WebDAV 的 `PROPFIND` 等）
     * 请显式 `map('PROPFIND', route, target, options)`。
     *
     * @default options = null
     * @param {string} route 路由模式
     * @param {Function} target 处理器
     * @param {string|RouteOptions|null} [options] 路由名或选项
     */
    any(route: string, target: Function, options?: string | RouteOptions | null): void;
    /**
     * 反向路由：按名称与参数生成 URL
     *
     * 必填参数缺失时抛错（避免静默生成错误 URL）；可选段缺失时连同分隔符一起剥离；
     * 参数值默认经 `encodeUrlParam` 编码（可用 `options.encode: false` 关闭）。
     *
     * @default params = {}, options = {}
     * @param {string} routeName 路由名称
     * @param {Record<string, any>} [params] 替换占位符的参数
     * @param {object} [options] 选项
     * @param {boolean} [options.encode] 是否编码参数值，默认 true
     * @returns {string} 生成的 URL
     * @throws {Error} 路由名不存在、必填参数缺失，或对 `@` 自定义正则路由调用时抛出
     */
    generate(routeName: string, params?: Record<string, any>, options?: {
        encode?: boolean;
    }): string;
    /**
     * 匹配请求 URL 与路由表
     *
     * 定夺优先级：hit > methodNotAllowed > badParam > notFound。
     * 路径命中但 `int` / `float` 参数超出可精确表示范围时记下首个 badParam 并**继续扫描**
     * （后面的 `string` 段路由或 `*` 兜底路由仍可正常命中）。
     *
     * @param {string} requestUrl 请求路径（可含查询串，会剥离）
     * @param {string} requestMethod HTTP 方法（大小写不敏感）
     * @returns {RouteMatch} 匹配结果
     */
    match(requestUrl: string, requestMethod: string): RouteMatch;
    /**
     * 编译路由的正则（map 时调用一次并缓存）
     *
     * 无占位符且非 `@` 自定义正则时返回 regex: null（走字符串比较）；
     * `@` 模式缺锚定时自动补 `^...$`，并对模式与自定义类型片段做注册期护栏；
     * 模板模式下块外字面量段经 `escapeRegexLiteral` 转义，只有占位块参与正则语义；
     * 占位符本身在编译前先过语法/参数名校验，正则编译失败统一包成中文错误
     * （原始异常留在 `cause`），不让英文 `SyntaxError` 裸抛到启动日志里。
     *
     * @param {string} route 路由模式
     * @returns {{regex: RegExp|null, paramTypes: Record<string, string>}} 锚定正则与参数类型表
     * @throws {Error} 占位符语法错误、参数名非法/重复、未知类型、正则过长或编译失败
     */
    compileRoute(route: string): {
        regex: RegExp | null;
        paramTypes: Record<string, string>;
    };
}
