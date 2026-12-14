/**
 * 响应输出门面（全静态方法，写当前请求上下文）
 *
 * 契约摘要：全项目响应都经本门面写出，体输出等价 PHP
 * `json_encode($data, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)`；
 * 响应修饰（header / cookie / status）必须在写出响应之前调用；
 * 无响应体形态（`jsonRes(null)` / `fastResEmpty` / `fastResRedirect`）不设 Content-Type、不写响应体。
 *
 * 完整约定（状态日志分级、HEAD 一致性、省略 data 与显式 null 的区别）见本文件顶部 `@fileoverview`。
 *
 * 常用入口：jsonRes / fastResEmpty / fastResRedirect / fastResError / header / cookie / status
 */
export declare class HttpRes {
    #private;
    /**
     * 返回 JSON 数据（统一出口）
     *
     * @default headers = null
     * @param {any} data 响应数据；显式传 null 表示无响应体且不声明 Content-Type
     * @param {number} [httpCode] HTTP 状态码；省略时沿用当前状态码（新建响应为 200），
     * 因此 `status(201)` 之后调用 `jsonRes(data)` 不会把状态码打回 200
     * @param {Record<string, string>|null} [headers] 附加响应头；先于 Content-Type 设置，
     * 同名时由本方法覆盖
     */
    static jsonRes(data: any, httpCode?: number, headers?: Record<string, string> | null): void;
    /**
     * 返回无响应体（空 200/204 等）
     *
     * @param {number} [httpCode] HTTP 状态码；省略时沿用当前状态码
     */
    static fastResEmpty(httpCode?: number): void;
    /**
     * 快速返回重定向响应
     *
     * 307 语义：客户端必须以相同方法与请求体重放到目标地址；
     * 若希望浏览器改用 GET 重放，显式传 303（302 在各实现中对 POST 处理不一致，不推荐）。
     *
     * 与 fastResError 不同：本方法不抛异常、**不终止控制流**，调用后必须自行 `return`。
     *
     * @default httpCode = 307
     * @param {string} url 重定向目标；站内跳转用相对路径，完整 URL 不得回填内部监听地址
     * @param {number} [httpCode] HTTP 3xx 状态码
     */
    static fastResRedirect(url: string, httpCode?: number): void;
    /**
     * 快速返回错误信息
     *
     * throw AppError，由入口唯一兜底出口输出 `{ "status": message }`。
     *
     * @default message = '参数错误', httpCode = 400
     * @param {string} [message] 错误信息
     * @param {number} [httpCode] HTTP 状态码
     */
    static fastResError(message?: string, httpCode?: number): void;
    /**
     * 设置响应状态码（须在写出响应之前调用）
     *
     * @param {number} httpCode HTTP 状态码
     */
    static status(httpCode: number): void;
    /**
     * 设置响应头（须在写出响应之前调用）
     *
     * @param {string} name 头名
     * @param {string|string[]} value 头值
     */
    static header(name: string, value: string | string[]): void;
    /**
     * 追加 Set-Cookie（同名 Cookie 可多次调用，互不覆盖）
     *
     * 所有属性先校验再写出：非法值抛普通 Error（服务端配置错误 → 入口兜底出口记 error 日志并输出 500），
     * 不会把畸形属性写进 Set-Cookie；空值（`undefined` / `null` / `''` / `false`）一律视为未设置。
     *
     * @default options = {}
     * @param {string} name Cookie 名（须为 RFC 6265 token）
     * @param {string} value Cookie 值（自动 URL 编码）
     * @param {object} [options] 属性
     * @param {string|null|false} [options.path] 路径，默认 '/'（须以 `/` 开头、只含可打印 ASCII、不含 `;`）
     * @param {number|null|false} [options.maxAge] 有效期（秒，须为有限数字；<= 0 表示删除）
     * @param {string|Date|null|false} [options.expires] 过期时间（Date / ISO 字符串 / 时间戳）
     * @param {string|null|false} [options.domain] 作用域（合法主机名，可带前导点；IDN 请先转 punycode）
     * @param {boolean} [options.secure] 仅 HTTPS
     * @param {boolean} [options.httpOnly] 禁止脚本读取，默认 true
     * @param {string|null|false} [options.sameSite] SameSite 策略，默认 'Lax'（大小写不敏感的
     * Strict / Lax / None；`None` 需同时 `secure: true`，这是浏览器要求，库不强制）
     * @throws {Error} Cookie 名或任一属性值非法（服务端编程/配置错误，非 AppError）
     */
    static cookie(name: string, value: string, options?: {
        path?: string | null | false;
        maxAge?: number | null | false;
        expires?: string | Date | null | false;
        domain?: string | null | false;
        secure?: boolean;
        httpOnly?: boolean;
        sameSite?: string | null | false;
    }): void;
}
