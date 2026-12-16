export type ConfigParseResult = {
    /**
     * 是否解析成功
     */
    ok: boolean;
    /**
     * 解析结果（成功时）
     */
    value?: any;
    /**
     * 脱敏后的失败原因（失败时；不含文件内容）
     */
    reason?: string;
};
/**
 * 配置读取入口（全静态方法，无实例）
 *
 * 契约摘要：取值失败一律返回 false 且不抛错；`.env` 与当前格式的配置文件
 * （默认 `config.yaml` / `dev.config.yaml`）经 await Config.init() 加载并在进程内缓存；
 * 应用内相对路径一律基于宿主项目根解析。
 *
 * 完整约定（格式选择、宿主根解析优先级、dev 取值优先级、`.env` BOM 与编码限制、告警脱敏纪律）
 * 见本文件顶部 `@fileoverview` 与 README。
 *
 * 常用入口：init / reload / getEnv / getConfig / isDev / getRootDir / setRootDir / resolveFromRoot /
 * choiceFormat / configFormat；全小写便利写法 getenv / getcfg / isdev
 */
export declare class Config {
    #private;
    /**
     * 标记 .env 是否已经被加载
     * @type {boolean}
     */
    static isEnvLoaded: boolean;
    /**
     * 标记主配置文件是否已经被加载
     * @type {boolean}
     */
    static isConfigLoaded: boolean;
    /**
     * 配置文件集合，需运行 configRead() 获取
     *
     * 本库只在解析结果是对象时写入（读取失败保持 `{}`）；
     * 外部赋成非对象时 getConfig 按"不可用"处理（返回 false，不抛错）。
     *
     * @type {Record<string, any>}
     */
    static configData: Record<string, any>;
    /**
     * 标记开发配置文件是否已经被加载
     * @type {boolean}
     */
    static isDevConfigLoaded: boolean;
    /**
     * 开发环境配置集合，需运行 devConfigRead() 获取
     *
     * 同 configData：本库只在解析结果是对象时写入，非对象一律按"不可用"回退普通取值。
     *
     * @type {Record<string, any>}
     */
    static devConfigData: Record<string, any>;
    /**
     * 当前配置格式（只读）
     *
     * @returns {'yaml'|'json'} 当前格式
     */
    static get configFormat(): 'yaml' | 'json';
    /**
     * 选择配置格式
     *
     * 支持 `'yaml'`（默认）与 `'json'`；格式决定主配置文件与开发配置文件的扩展名，
     * 也决定用哪个解析器：
     * - `'yaml'` → `config.yaml` / `dev.config.yaml`，走本库的 YAML 1.2 解析器；
     * - `'json'` → `config.json` / `dev.config.json`，走 `JSON.parse`。
     *
     * 只换扩展名，**不做跨格式回退**。切换后会立即失效配置缓存、dev 配置缓存与
     * "已告警"标记，并调用 Logger.resetDevCache()（默认日志等级取决于 dev 文件是否存在，
     * 必须一起失效）；宿主根不受影响，setRootDir() 也不会把格式重置回默认值。
     *
     * 非法取值抛 TypeError（调用方写错了代码，与"配置数据不可用"区分开）。
     *
     * @param {'yaml'|'json'} format 配置格式
     * @returns {void}
     */
    static choiceFormat(format: 'yaml' | 'json'): void;
    /**
     * 显式指定宿主项目根目录（测试、非标准部署目录等场景）
     *
     * 会重置根目录缓存、配置缓存与 devConfigFile 显式指定值，
     * 使后续取值全部基于新的根目录；传 null 恢复自动解析。
     * **不重置配置格式**（格式是进程级设置，见 choiceFormat）。
     *
     * @default dir = null
     * @param {string|null} [dir] 根目录绝对路径；null 表示恢复自动解析
     * @returns {void}
     */
    static setRootDir(dir?: string | null): void;
    /**
     * 获取宿主项目根目录（绝对路径，无尾分隔符）
     *
     * 优先级见模块说明；结果在首次调用时解析并缓存，
     * 直到 setRootDir() 重置（环境变量与入口脚本在进程内视为不变）。
     *
     * @returns {string} 宿主项目根目录
     */
    static getRootDir(): string;
    /**
     * 将宿主项目根相对路径解析为绝对路径
     *
     * 应用内所有相对路径（`.env`、`config.yaml` / `config.json`、开发配置文件、
     * `CA/cacert.pem`、邮件模板、日志目录）一律基于宿主项目根解析。
     *
     * @param {...string} segments 相对路径分段；不传时返回带尾分隔符的根目录
     * @returns {string} 绝对路径
     */
    static resolveFromRoot(...segments: string[]): string;
    /**
     * 开发环境配置文件路径
     *
     * 默认取宿主根下当前格式对应的文件名（yaml → `dev.config.yaml`，json → `dev.config.json`）；
     * 可显式赋值重定向（测试夹具等）；赋值 null 恢复默认解析。
     * 显式赋的值不受 choiceFormat() 影响，也不随格式变化重新推导。
     *
     * @returns {string} 开发环境配置文件绝对路径
     */
    static get devConfigFile(): string;
    /**
     * @param {string|null} file 开发环境配置文件路径
     */
    static set devConfigFile(file: string | null);
    /** 初始化环境和配置，返回主配置是否可用。 */
    static init(): Promise<boolean>;
    /** 重新读取文件，发布前保留原配置。已存在的环境变量优先。 */
    static reload(): Promise<boolean>;
    /** 异步加载 .env，系统环境优先。 */
    static envRead(): Promise<boolean>;
    /** 异步读取主配置和开发配置，失败结果缓存至 reload。 */
    static configRead(): Promise<boolean>;
    /**
     * 是否开发环境：宿主项目根存在**当前格式对应**的开发配置文件
     *
     * 读取最近加载时的文件状态；
     * yaml 模式查 `dev.config.yaml`，json 模式查 `dev.config.json`（见 choiceFormat）。
     * 显式给 `Config.devConfigFile` 赋值时以该路径为准（测试夹具用）。
     *
     * @returns {boolean} 存在返回 true，否则 false
     */
    static isDev(): boolean;
    /** 单独加载开发配置，完整初始化后复用快照。 */
    static devConfigRead(): Promise<boolean>;
    /**
     * 获取环境变量
     *
     * @param {string} key 环境变量键名
     * @returns {string|false} 获取成功返回环境变量值，失败返回 false
     */
    static getEnv(key: string): string | false;
    /**
     * 获取配置项
     *
     * 开发环境（当前格式的开发配置文件存在且可读）下优先取 dev 文件同名键，
     * 其次取主配置文件的 `${key}.dev` 键，最后回退主配置文件普通键。
     *
     * 配置缓存形态异常（被赋值为 null / 非对象）时同样返回 false，不抛 TypeError。
     *
     * @param {string} key 配置项键名
     * @returns {any|false} 获取成功返回配置项值（可为字符串/数字/布尔/对象），失败返回 false
     */
    static getConfig(key: string): any | false;
    /**
     * `getEnv()` 的全小写便捷包装
     *
     * 与 `getEnv()` 完全等价——**每次调用转发**过去，而不是把函数引用存成快照，
     * 因此宿主替换 `Config.getEnv` 后包装同样跟着变。
     *
     * @param {string} key 环境变量键名
     * @returns {string|false} 获取成功返回环境变量值，失败返回 false
     */
    static getenv(key: string): string | false;
    /**
     * `getConfig()` 的全小写便捷包装
     *
     * 与 `getConfig()` 完全等价（同上，转发而非快照）。
     *
     * @param {string} key 配置项键名
     * @returns {any|false} 获取成功返回配置项值（可为字符串/数字/布尔/对象），失败返回 false
     */
    static getcfg(key: string): any | false;
    /**
     * `isDev()` 的全小写便捷包装
     *
     * 与 `isDev()` 完全等价（同上，转发而非快照）。
     *
     * @returns {boolean} 存在当前格式的开发配置文件返回 true，否则 false
     */
    static isdev(): boolean;
}
