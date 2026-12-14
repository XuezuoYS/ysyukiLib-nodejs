export type HttpClientRawInfo = {
    /**
     * 最终 URL（重定向后）
     */
    url: string;
    /**
     * 最终响应状态码
     */
    http_code: number;
    /**
     * 响应 Content-Type（缺省空串）
     */
    content_type: string;
    /**
     * 实际跟随的重定向次数
     */
    num_redirects: number;
    /**
     * 总耗时（秒）
     */
    total_time: number;
};
/**
 * HTTP 客户端（node:http / node:https 自研封装，实例化调用）
 *
 * 契约摘要：`requireHttp(method, url, headers, data)` 返回 `{ status, headers, body, rawInfo }`；
 * 失败一律抛 `HTTP Request Failed: <原因>`（原始异常留在 `cause`）；3xx 自动重定向，
 * 且只跟随 `allowedRedirectProtocols` 白名单内的协议；每次请求用本次私有的头集合，
 * 实例累积头只作默认值（同实例并发请求互不污染）。
 *
 * 完整约定（超时、自定义 CA、响应体上限、SSL 校验）见本文件顶部 `@fileoverview` 与 README。
 *
 * 常用入口：requireHttp / get / post / put / delete / headerAdd / clearHeader / closeAgents
 */
export declare class HttpClient {
    #private;
    /**
     * 最近一次请求的 URL（实例状态，便于排障时查看）
     *
     * 仅为观测值：同实例并发请求由最后写入者决定，不保证归属于某一次请求；
     * 某次请求的最终 URL 取该次返回值的 `rawInfo.url`。
     * @type {string}
     */
    url: string;
    /**
     * 累积请求头（实例级默认头：跨方法合并，单次请求结束清空）
     *
     * 请求发起时只被读取（快照进本次请求私有的头集合），调用方头不回写到此处，
     * 因此同实例并发请求之间不会互相污染。
     * @type {Record<string, any>}
     */
    headers: Record<string, any>;
    /**
     * 最近一次请求是否为 SSL（实例状态，随每一跳更新；
     * 重定向跨协议时以最后一跳为准；并发请求下同样是观测值，不作为发请求的依据——
     * 每一跳实际用 http 还是 https 由该跳 URL 的协议在请求私有上下文里判定）
     * @type {boolean}
     */
    ssl: boolean;
    /**
     * 自定义 CA 证书路径（默认宿主项目根下 `CA/cacert.pem`，可显式赋值重定向）
     *
     * 赋值后下一次 HTTPS 请求即按新路径重新加载 CA 并重建 Agent，
     * 无需再手动调用 `closeAgents()`；若只是**同一路径下替换了证书内容**，
     * 仍需 `closeAgents()` 才会重新读取。
     *
     * @returns {string} 证书文件绝对路径
     */
    static get caFilePath(): string;
    /**
     * @param {string|null} file 证书文件路径
     */
    static set caFilePath(file: string | null);
    /**
     * 单个响应体大小上限（MB），0 表示无限制（默认）
     *
     * 按单个响应计：重定向链的每一跳各自适用；超限抛
     * `HTTP Request Failed: 响应体过大（上限 N MB）`，超出部分不会读入内存。
     * @type {number}
     */
    static maxBodyMb: number;
    /**
     * 允许跟随的重定向协议（默认 `['http:', 'https:']`，与浏览器一致）
     *
     * 比对的是 `URL#protocol` 的形式（小写、带尾部冒号）；赋值时的各种写法
     * （`http` / `HTTPS` / `https://` / 逗号或空白分隔的字符串 / `Set`）都会被归一化。
     * 赋 `null` 恢复默认值；赋 `[]` 表示**不跟随任何重定向**（所有 3xx 跳转都会被拒绝）。
     *
     * **只能收窄，不能放宽**：本客户端的传输层只有 node http/https，
     * 白名单里出现 `http` / `https` 之外的协议一律在赋值时抛错——否则
     * "配置一下就能把 `gopher://` 当明文 HTTP 发出去"，任意 host:port 探测面又回来了。
     *
     * 只作用于**重定向跳**：初始 URL 经 `safeUrl` 恒为 http/https，不受本项影响。
     * 按每一跳读取，运行期改配置即时生效（与 `maxBodyMb` 同）。
     *
     * @returns {string[]} 当前生效的协议白名单（副本，改动它不影响生效值）
     */
    static get allowedRedirectProtocols(): string[];
    /**
     * @param {Array<string>|Set<string>|string|null} value 协议列表（`null` 表示恢复默认）
     * @throws {Error} 列表中出现 http/https 之外的协议，或写法无法归一化
     */
    static set allowedRedirectProtocols(value: Array<string> | Set<string> | string | null);
    /**
     * 安全化URL处理函数
     *
     * 该函数用于确保URL具有正确的协议前缀，如果URL没有http或https协议，则默认添加http协议前缀
     *
     * 入参按 `String()` 归一化，`URL` 对象、数字等非字符串入参不会抛 `url.trim is not a function`；
     * 空串/null 补前缀后成为 `http://`，交由后续 `new URL()` 报出明确的 URL 解析错误。
     *
     * @param {string|URL|any} url 需要处理的URL（URL 对象等会先转字符串）
     * @returns {string} 处理后的安全URL
     */
    safeUrl(url: string | URL | any): string;
    /**
     * 检查URL是否使用SSL加密协议
     *
     * 通过正则匹配URL是否以https://开头来判断是否为SSL加密连接，
     * 并把判断结果写回实例状态（http 会把 ssl 复位为 false，不保留上一次的 https 状态）
     *
     * @param {string|URL|any} url 待检查URL（非字符串入参会先转字符串）
     * @returns {boolean} 返回true表示URL使用SSL加密，false表示未使用SSL加密
     */
    isSSL(url: string | URL | any): boolean;
    /**
     * 添加HTTP请求头（实例级默认头）
     *
     * 该函数用于添加HTTP请求头，参数为对象，键为请求头名称，值为请求头值；
     * 亦接受数组形式（元素为 "名称: 值" 原始行）
     *
     * 累积头是**该实例下一次请求的默认头**：请求发起时按只读快照取用，
     * 请求结束（含失败）后清空，不跨请求保留。只属于某一次请求的头
     * （租户密钥、单次凭据等）应经 `requireHttp`/`get`/`post` 的 headers 入参传入，
     * 而不要写进这里——实例头是共享状态，同一实例上并发的其它请求会取到它。
     *
     * @param {Record<string, any>|Array<string>} headers 请求头
     * @returns {boolean} 添加成功返回true，失败返回false
     */
    headerAdd(headers: Record<string, any> | Array<string>): boolean;
    /**
     * 清空请求头
     */
    clearHeader(): void;
    /**
     * 发起HTTP请求（含自动重定向）
     *
     * 并发安全：同一实例可同时发起多个请求，各自的 headers 入参只作用于本次请求
     * （详见类注释的行为约定）。
     *
     * @default headers = null, data = null
     * @param {string} method 请求方法，如GET、POST、PUT、DELETE等
     * @param {string|URL|any} url 请求URL（URL 对象等非字符串会经 safeUrl 归一化）
     * @param {Record<string, any>|Array<string>|null} [headers] 添加请求头，为 null 时使用实例累积的请求头
     * @param {string|Buffer|null} [data] 请求数据，字符串/Buffer 原样发送；GET 方法不发送请求体
     * @returns {Promise<{status: number, headers: Record<string, string>, body: string, rawInfo: HttpClientRawInfo}>} 请求结果
     */
    requireHttp(method: string, url: string | URL | any, headers?: Record<string, any> | Array<string> | null, data?: string | Buffer | null): Promise<{
        status: number;
        headers: Record<string, string>;
        body: string;
        rawInfo: HttpClientRawInfo;
    }>;
    /**
     * 发送GET请求
     *
     * 该函数用于发送GET请求，参数为URL和请求头，返回请求结果
     *
     * @default headers = null
     * @param {string|URL|any} url 请求URL（URL 对象等非字符串会经 safeUrl 归一化）
     * @param {Record<string, any>|Array<string>|null} [headers] 请求头，为 null 时使用实例累积的请求头
     * @returns {Promise<{status: number, headers: Record<string, string>, body: string, rawInfo: HttpClientRawInfo}>} 请求结果
     */
    get(url: string | URL | any, headers?: Record<string, any> | Array<string> | null): Promise<{
        status: number;
        headers: Record<string, string>;
        body: string;
        rawInfo: HttpClientRawInfo;
    }>;
    /**
     * 发送POST请求
     *
     * 该函数用于发送POST请求，参数为URL、数据、数据类型和请求头，返回请求结果
     *
     * @default data = [], dataType = 'json', headers = null
     * @param {string|URL|any} url 请求URL（URL 对象等非字符串会经 safeUrl 归一化）
     * @param {any} [data] 请求数据，对象/数组按 dataType 自动转换，字符串原样发送
     * @param {string} [dataType] 数据类型，可选 "json" 或 "form"
     * @param {Record<string, any>|Array<string>|null} [headers] 请求头，为 null 时使用实例累积的请求头
     * @returns {Promise<{status: number, headers: Record<string, string>, body: string, rawInfo: HttpClientRawInfo}>} 请求结果
     */
    post(url: string | URL | any, data?: any, dataType?: string, headers?: Record<string, any> | Array<string> | null): Promise<{
        status: number;
        headers: Record<string, string>;
        body: string;
        rawInfo: HttpClientRawInfo;
    }>;
    /**
     * 发送PUT请求
     *
     * 该函数用于发送PUT请求，参数为URL、数据、数据类型和请求头，返回请求结果
     *
     * @default data = [], dataType = 'json', headers = null
     * @param {string|URL|any} url 请求URL（URL 对象等非字符串会经 safeUrl 归一化）
     * @param {any} [data] 请求数据，对象/数组按 dataType 自动转换，字符串原样发送
     * @param {string} [dataType] 数据类型，可选 "json" 或 "form"
     * @param {Record<string, any>|Array<string>|null} [headers] 请求头，为 null 时使用实例累积的请求头
     * @returns {Promise<{status: number, headers: Record<string, string>, body: string, rawInfo: HttpClientRawInfo}>} 请求结果
     */
    put(url: string | URL | any, data?: any, dataType?: string, headers?: Record<string, any> | Array<string> | null): Promise<{
        status: number;
        headers: Record<string, string>;
        body: string;
        rawInfo: HttpClientRawInfo;
    }>;
    /**
     * 发送DELETE请求
     *
     * 该函数用于发送DELETE请求，参数为URL和请求头，返回请求结果
     *
     * @default headers = null
     * @param {string|URL|any} url 请求URL（URL 对象等非字符串会经 safeUrl 归一化）
     * @param {Record<string, any>|Array<string>|null} [headers] 请求头，为 null 时使用实例累积的请求头
     * @returns {Promise<{status: number, headers: Record<string, string>, body: string, rawInfo: HttpClientRawInfo}>} 请求结果
     */
    delete(url: string | URL | any, headers?: Record<string, any> | Array<string> | null): Promise<{
        status: number;
        headers: Record<string, string>;
        body: string;
        rawInfo: HttpClientRawInfo;
    }>;
    /**
     * 释放进程级连接复用 Agent（优雅退出/测试收尾时调用）
     *
     * HTTPS Agent 与 CA 缓存一并重置：宿主根变化、或**同一路径下证书内容被替换**后，
     * 下次请求会重新读取证书文件。仅改 `HttpClient.caFilePath` 无需调用本方法
     * （赋值时已自动失效）。
     *
     * @returns {void}
     */
    static closeAgents(): void;
}
