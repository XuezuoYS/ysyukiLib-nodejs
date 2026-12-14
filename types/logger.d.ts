/**
 * 子 logger（等级独立；日期源与输出通道跟随 Logger 入口）
 *
 * 由 `Logger.create({ level })` 创建。等级为阈值语义：
 * warn 记 warn+error，info 记全部，error 只记 error。
 */
export declare class SubLogger {
    #private;
    /**
     * @default options = {}
     * @param {object} [options] 选项
     * @param {'info'|'warn'|'error'} [options.level] 记录等级；省略时跟随 Logger.defaultLevel
     */
    constructor(options?: {
        level?: 'info' | 'warn' | 'error';
    });
    /**
     * 当前记录等级（阈值）
     * @returns {'info'|'warn'|'error'} 等级
     */
    get level(): 'info' | 'warn' | 'error';
    /**
     * 设置记录等级；传 null 恢复跟随 Logger.defaultLevel
     * @param {'info'|'warn'|'error'|null} level 等级
     * @throws {Error} 未知等级
     */
    set level(level: 'info' | 'warn' | 'error' | null);
    /**
     * 记录 info 级别日志
     * @param {string} message 日志消息
     * @param {Record<string, any>} [fields] 附加字段
     */
    info(message: string, fields?: Record<string, any>): void;
    /**
     * 记录 warn 级别日志
     * @param {string} message 日志消息
     * @param {Record<string, any>} [fields] 附加字段
     */
    warn(message: string, fields?: Record<string, any>): void;
    /**
     * 记录 error 级别日志
     * @param {string} message 日志消息
     * @param {Record<string, any>} [fields] 附加字段（Error 对象放入 err 字段）
     */
    error(message: string, fields?: Record<string, any>): void;
}
/**
 * 结构化日志入口（根 logger，全静态方法）：stdout + 宿主根 log/ 双通道
 *
 * 契约摘要：记录日志**永不抛错**（序列化与写通道全程受保护）；等级为阈值语义
 * （info 全部、warn 记 warn+error、error 只记 error）；等级与目录的配置分层见文件顶部说明。
 *
 * 完整约定（行格式、配置分层、文件落盘与滚动、默认等级求值）见本文件顶部 `@fileoverview` 与 README。
 *
 * 常用入口：create / info / warn / error / now / logDir / defaultLevel / cleanup
 */
export declare class Logger {
    /**
     * 时间源（测试可注入固定时钟以驱动跨日滚动）
     *
     * 记录日期仅通过本入口配置，子 logger 不提供日期设置。
     *
     * @returns {Date} 当前时间
     */
    static now: () => Date;
    /**
     * 日志目录（默认宿主项目根下 log/，随宿主根解析，可显式赋值重定向）
     *
     * 目录不必预先存在：赋值后由**下一次写入**负责创建（见 `writeToFile` 的滚动判定）。
     *
     * @returns {string} 日志目录绝对路径
     */
    static get logDir(): string;
    /**
     * 重定向日志目录；传 null 恢复默认的宿主根下 log/
     *
     * 当日改目录同样会在新目录首写时建目录并按新目录清理，不需要额外重置状态；
     * `Config.setRootDir()` 改变默认目录时同理。
     *
     * @param {string|null} dir 日志目录
     */
    static set logDir(dir: string | null);
    /**
     * 默认等级（宿主根存在当前格式的开发配置文件即 info，否则 warn）
     *
     * 开发配置文件由 `Config.devConfigFile` 给出：默认是宿主根下 `dev.config.yaml`（yaml 格式）
     * 或 `dev.config.json`（json 格式），见 `Config.choiceFormat()`。
     *
     * 结果按**开发配置路径**缓存：写日志是热路径，而 `Config.isDev()` 每次都要
     * `existsSync` 同步 stat（实测 9µs/次，占每条被丢弃日志 100% 的开销，且阻塞事件循环）。
     * 缓存随 `Config.devConfigFile` 路径变化自动失效；`Config.setRootDir()`、`Config.choiceFormat()`
     * 与显式改 `Config.devConfigFile` 会主动调用 `Logger.resetDevCache()`，因此切换宿主根 /
     * 切换配置格式 / 换开发配置路径后立即重新评估。
     *
     * 取舍：进程运行期在**同一路径**上增删该 dev 文件不再即时生效，
     * 需重启进程、重新 `setRootDir()` / `choiceFormat()`，或显式调用 `Logger.resetDevCache()`
     * （生产环境该文件恒不存在，无影响）。
     *
     * @returns {'info'|'warn'} 默认等级
     */
    static get defaultLevel(): 'info' | 'warn';
    /**
     * 失效默认等级缓存（宿主根 / 配置格式 / 开发配置路径变更后调用）
     *
     * 下一次读取 `Logger.defaultLevel` 时重新检查开发配置文件是否存在。
     *
     * @returns {void}
     */
    static resetDevCache(): void;
    /**
     * 创建等级独立的子 logger
     *
     * @default options = {}
     * @param {object} [options] 选项
     * @param {'info'|'warn'|'error'} [options.level] 记录等级；省略时跟随 Logger.defaultLevel
     * @returns {SubLogger} 子 logger
     */
    static create(options?: {
        level?: 'info' | 'warn' | 'error';
    }): SubLogger;
    /**
     * 清理超出保留数量的旧日期文件（滚动时自动调用，亦可手动调用）
     *
     * 仅匹配 app-YYYY-MM-DD.log 命名，目录内其他文件不受影响；
     * 目录缺失或不可读时静默返回（公开方法，不应因环境状态抛错）。
     */
    static cleanup(): void;
    /**
     * 根 logger：记录 info 级别日志（跟随 Logger.defaultLevel）
     *
     * @param {string} message 日志消息
     * @param {Record<string, any>} [fields] 附加字段
     */
    static info(message: string, fields?: Record<string, any>): void;
    /**
     * 根 logger：记录 warn 级别日志（跟随 Logger.defaultLevel）
     *
     * @param {string} message 日志消息
     * @param {Record<string, any>} [fields] 附加字段
     */
    static warn(message: string, fields?: Record<string, any>): void;
    /**
     * 根 logger：记录 error 级别日志（跟随 Logger.defaultLevel）
     *
     * @param {string} message 日志消息
     * @param {Record<string, any>} [fields] 附加字段（Error 对象放入 err 字段）
     */
    static error(message: string, fields?: Record<string, any>): void;
}
