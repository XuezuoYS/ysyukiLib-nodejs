/**
 * @fileoverview 请求侧一行式取值门面（静态，读当前请求上下文）
 *
 * 一行式：`HttpReq.getPostData('key', 'int', 0)`；
 * 字段不存在（或值为 null）时：显式传入默认值则返回默认值，否则抛
 * AppError(400, '参数错误')，由入口唯一兜底出口输出 `{ "status": message }`。
 * 字段存在但类型不符时始终抛错（默认值不生效）。
 *
 * 类型语义：
 * - string：字符串
 * - int：整数（拒绝小数、数字字符串、布尔）
 * - bool：布尔值
 * - array：数组（JSON 对象一并接受，结构语义）
 * - float：数字（允许数字字符串并强转）
 * - none：不校验
 *
 * 字符串来源（query / param）的值天然是字符串，故 int / float / bool
 * 允许从字符串强转（int 仅接受整数形式，bool 接受 true/false/1/0）；
 * 路径参数还会被 Router 预先按模板类型转换（int / float → number，bool → boolean），
 * getParam 在已转换值之上再校验一次，两种来源写法一致。
 *
 * `application/x-www-form-urlencoded` 请求体同样是字符串来源（见 `parseFormBody`），
 * 因此 `getPostData` 按 bodySource 选择语义：JSON 体走严格校验（数字必须是数字），
 * 表单体走字符串强转（`'42'` 可取 int、`'true'` 可取 bool）。
 * 两种请求体的调用写法完全一致：`HttpReq.getPostData('page', 'int', 1)`。
 *
 * 取值类型保证：声明了 type 的取值一律返回该类型（string → string、int / float → number、
 * bool → boolean、array → array）。字符串来源（请求体表单 / query / param / header / cookie）
 * 按字符串来源语义强转；值缺失时返回显式缺省值，未显式传缺省值则返回该类型的零值
 * （bool → false、int / float → 0、array → []、string / none → ''）。
 * getHeader / getCookie 的第二参为 type（默认 none），不是已知类型名时按缺省值处理，
 * 兼容旧写法 `getHeader('x-missing', 'def')` / `getCookie('sid', 'def')`；
 * 注意 `'none'` 等已知类型名作为第二参会被当作类型声明，不再能当缺省值字面量使用
 * （旧写法 `getCookie('sid', 'none')` 已改为返回该类型的零值，缺省值请用第三参）。
 *
 * 常用函数：
 * - getPostData(name, type, default?)：请求体取值
 * - getQuery(name, type, default?)：查询串取值
 * - getParam(name, type, default?)：路径参数取值
 * - getHeader(name, type, default?) / getCookie(name, type, default?) / getIp()
 * - getRawBody() / getBody() / getMethod() / getPath() / getRequestId() / current()
 */
/**
 * 请求侧取值门面（全静态方法，读当前请求上下文）
 *
 * 契约摘要：一行式 `HttpReq.getPostData('key', 'int', 0)`；字段不存在（或值为 null）时——
 * 显式传入默认值则返回默认值，否则抛 AppError(400, '参数错误')；
 * 字段存在但类型不符时始终抛错（默认值不生效）；声明了 type 的取值一律返回该类型。
 *
 * 完整约定（类型语义、字符串来源强转、表单体与 JSON 体的差异）见本文件顶部 `@fileoverview` 与 docs/httpServer.md。
 *
 * 常用入口：getPostData / getQuery / getParam / getHeader / getCookie / getIp / getRawBody / getBody / getMethod / getPath / getRequestId
 */
export declare class HttpReq {
    /**
     * 获取请求体数据项
     *
     * 校验语义随请求体来源（ctx.bodySource）：
     * JSON 体为严格校验；`application/x-www-form-urlencoded` 体为字符串强转，
     * 调用方无需区分来源，写法一致。
     *
     * @default type = 'none'
     * @param {string} name 字段名
     * @param {string} [type] 类型，none 则不校验
     * @param {...any} rest 默认值（仅当显式传入时生效，用参数个数判断，支持默认值本身为 null）
     * @returns {any} 字段值或默认值
     */
    static getPostData(name: string, type?: string, ...rest: any[]): any;
    /**
     * 获取查询串数据项
     *
     * @default type = 'none'
     * @param {string} name 参数名
     * @param {string} [type] 类型，none 则不校验
     * @param {...any} rest 默认值（仅当显式传入时生效）
     * @returns {any} 参数值或默认值
     */
    static getQuery(name: string, type?: string, ...rest: any[]): any;
    /**
     * 获取路径参数数据项
     *
     * @default type = 'none'
     * @param {string} name 参数名
     * @param {string} [type] 类型，none 则不校验
     * @param {...any} rest 默认值（仅当显式传入时生效）
     * @returns {any} 参数值或默认值
     */
    static getParam(name: string, type?: string, ...rest: any[]): any;
    /**
     * 获取请求头（键名大小写不敏感）
     *
     * 请求头值天然是字符串，故按字符串来源语义转换（与 query 一致）：
     * `getHeader('x-num', 'int')` 得到 number。第二参不是已知类型名时按"缺省值"处理
     * （兼容旧写法 `getHeader('x-missing', 'def')`）。
     * 头缺失时返回缺省值；未显式传缺省值时按 type 返回零值（bool → false、
     * int / float → 0、array → []、string / none / 其它 → ''）。
     *
     * @default type = 'none', defaultValue = undefined
     * @param {string} name 头名
     * @param {string} [type] 类型，none 则不校验（非已知类型名时视为缺省值）
     * @param {any} [defaultValue] 缺省值；省略时按 type 取零值
     * @returns {any} 头值（同名多值以 `, ` 连接）按 type 转换后的值，或缺省值
     */
    static getHeader(name: string, type?: string, defaultValue?: any): any;
    /**
     * 获取 Cookie（按需解析 `Cookie` 头，结果缓存在本次请求上下文）
     *
     * Cookie 值天然是字符串，故按字符串来源语义转换（与 query 一致）：
     * `getCookie('ci', 'int')` 得到 number、`getCookie('cb', 'bool')` 得到 boolean。
     * 第二参不是已知类型名时按"缺省值"处理（兼容旧写法 `getCookie('sid', 'def')`）。
     * Cookie 缺失时返回缺省值；未显式传缺省值时按 type 返回零值（bool → false、
     * int / float → 0、array → []、string / none / 其它 → ''）。
     *
     * @default type = 'none', defaultValue = undefined
     * @param {string} name Cookie 名
     * @param {string} [type] 类型，none 则不校验（非已知类型名时视为缺省值）
     * @param {any} [defaultValue] 缺省值；省略时按 type 取零值
     * @returns {any} Cookie 值按 type 转换后的值，或缺省值
     */
    static getCookie(name: string, type?: string, defaultValue?: any): any;
    /**
     * 获取客户端 IP
     *
     * 优先取 `x-forwarded-for` 首项（反代场景），否则取 socket 远端地址。
     *
     * @returns {string} 客户端 IP（取不到时为空串）
     */
    static getIp(): string;
    /**
     * 获取请求体原始文本
     * @returns {string} 请求体文本（无体时为空串）
     */
    static getRawBody(): string;
    /**
     * 获取整个请求体对象
     * @returns {Record<string, any>} 已解析的请求体
     */
    static getBody(): Record<string, any>;
    /**
     * 获取 HTTP 方法（大写）
     * @returns {string} 方法名
     */
    static getMethod(): string;
    /**
     * 获取归一化后的请求路径
     * @returns {string} 路径
     */
    static getPath(): string;
    /**
     * 获取请求标识
     * @returns {string} requestId
     */
    static getRequestId(): string;
    /**
     * 获取当前请求上下文（进阶用法：直接操作 req/res/state）
     * @returns {import('./context.js').HttpContext} 请求上下文
     */
    static current(): import('./context.js').HttpContext;
}
