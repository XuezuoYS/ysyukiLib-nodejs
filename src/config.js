import { access, readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { basename, dirname, join, resolve, sep } from 'node:path';

import { Logger } from './logger.js';
import { Yaml } from './yaml/yaml.js';
import { YamlError } from './yaml/yamlError.js';

/**
 * @fileoverview 读取配置功能库
 *
 * 使用 Config.getEnv(key) 获取环境变量（系统环境 + `.env` 文件，系统环境优先）
 *
 * 使用 Config.getConfig(key) 获取配置文件中的配置项；配置格式由
 * `Config.choiceFormat('yaml' | 'json')` 决定（**默认 `'yaml'`**，当前值读 `Config.configFormat`）：
 * - `yaml`：`config.yaml` / `dev.config.yaml`，用本库自研的 YAML 1.2 解析器读取；
 * - `json`：`config.json` / `dev.config.json`，用 `JSON.parse` 读取。
 *
 * 两种格式**严格按所选格式读**：主配置与开发配置文件都只换扩展名，不做跨格式回退
 * （宿主若沿用旧 `config.json`，需显式 `Config.choiceFormat('json')`）。
 * 切换格式会立即重置配置缓存、dev 配置缓存与"已告警"标记，并调用 Logger.resetDevCache()；
 * 它与 setRootDir() 互不重置对方（宿主根与格式是两个独立设置）。
 *
 * 文件缺失、解析失败，或解析结果不是对象（文件内容整体是 null / 数字 / 字符串等）时，
 * getConfig 一律返回 false，并**经 Logger.warn 记录一次**警告
 * （同一宿主根只告警一次；静默失败会让人误以为"配置生效了"）。
 * 该警告只记录路径与脱敏后的失败类别，绝不记录异常 message 或文件内容（防密钥入日志）：
 * JSON 走"固定类别 + SyntaxError 说明"，YAML 走"错误类别 + 行列"，两者都不带原文片段。
 * 任何情况下 getConfig 都不因配置数据形态而抛 TypeError。
 * YAML 的多文档输入按解析失败处理（配置文件应当是单文档）。
 *
 * 开发环境：宿主项目根存在**当前格式对应**的开发配置文件
 * （yaml → `dev.config.yaml`，json → `dev.config.json`）时 Config.isDev() 为 true，
 * 取值优先级：dev 文件[name] > 配置文件[`${name}.dev`] > 配置文件[name]；
 * dev 文件缺失/解析失败/内容不是对象时静默回退普通取值。
 *
 * 宿主项目根（"根目录"）解析优先级（入口脚本目录在模块加载时异步探测）：
 * 1. Config.setRootDir(dir) 显式指定；
 * 2. 环境变量 `YUKI_PROJECT_ROOT`；
 * 3. 入口脚本 `process.argv[1]` 所在目录向上最近的含 package.json 的目录；
 * 4. `process.cwd()`。
 *
 * 作为通用库，本库不假定自身文件位置即宿主位置；应用内所有相对路径
 * （`.env`、`config.yaml` / `config.json`、开发配置文件、`CA/cacert.pem`、邮件模板、日志目录）
 * 一律经 Config.resolveFromRoot(...) 基于宿主项目根解析。
 *
 * 全部方法为静态，配置经 await Config.init() 加载并在进程生命周期内缓存；
 * 项目为常驻进程，缓存跨请求有效。setRootDir() 会重置根目录缓存、配置缓存、
 * 开发配置路径的显式指定与"已告警"标记（切换宿主根后重新评估是否需要告警）；
 * choiceFormat() 会重置配置缓存与"已告警"标记（切换格式后按新格式重读）。
 *
 * 三个全小写便捷包装与对应方法完全等价（转发调用，不是函数快照）：
 * `Config.getenv(key)` → `getEnv`、`Config.getcfg(key)` → `getConfig`、`Config.isdev()` → `isDev`。
 *
 * `.env` 用 `util.parseEnv()` 原生加载（Node 20.6+），
 * 其语义为"已存在的 `process.env` 键不被覆盖"，即系统环境变量优先，文件缺失时忽略；
 * 生产环境全部由 Windows 系统/服务环境提供，不依赖 `.env`。
 * 解析前统一剥离 UTF-8 BOM。
 * UTF-16 编码的 `.env` 不支持（Node 按 UTF-8 读，失效形态是整个文件全键取不到）。
 *
 */

/**
 * 环境变量键名：显式指定宿主项目根目录
 * @type {string}
 */
const ROOT_ENV_KEY = 'YUKI_PROJECT_ROOT';

/**
 * 支持的配置格式
 *
 * `yaml`（默认）读 `config.yaml` / `dev.config.yaml`；`json` 读 `config.json` / `dev.config.json`。
 *
 * @type {ReadonlyArray<string>}
 */
const CONFIG_FORMATS = Object.freeze(['yaml', 'json']);

/**
 * 主配置文件名
 *
 * @param {string} format 配置格式
 * @returns {string} 文件名
 */
function configFileName(format) {
    return `config.${format}`;
}

/**
 * 开发配置文件名
 *
 * @param {string} format 配置格式
 * @returns {string} 文件名
 */
function devConfigFileName(format) {
    return `dev.config.${format}`;
}

/**
 * 取异常的"可安全记录标识"
 *
 * 只用 errno `code`（ENOENT / EACCES / EISDIR 等）；没有 code 时退化为错误类型名。
 * 二者都与被读出的内容无关，而 `message` 不满足这一点，故这里刻意不去取它。
 * 非 Error 的抛出值只报 `typeof`：不能对未知值调用 `String(err)`（它可能就是内容本身）。
 *
 * @param {any} err 捕获到的异常
 * @returns {string} 错误码，或错误类型名
 */
function errorLabel(err) {
    const code = err !== null && typeof err === 'object' ? /** @type {any} */ (err).code : undefined;
    if (typeof code === 'string' && code !== '') {
        return code;
    }
    if (err instanceof Error) {
        return err.name;
    }
    return typeof err;
}

/**
 * 用固定文案描述非法的格式参数
 *
 * 与 options.js 同一纪律：不回显任意长文本，只给类型或截断后的短值。
 *
 * @param {any} value 非法取值
 * @returns {string} 描述
 */
function describeFormatArgument(value) {
    if (typeof value === 'string') {
        return value.length <= 24 ? JSON.stringify(value) : `字符串（${value.length} 字符）`;
    }
    return value === null ? 'null' : typeof value;
}

/**
 * 配置文本的解析结果
 *
 * @typedef {object} ConfigParseResult
 * @property {boolean} ok 是否解析成功
 * @property {any} [value] 解析结果（成功时）
 * @property {string} [reason] 脱敏后的失败原因（失败时；不含文件内容）
 */

/**
 * 解析 JSON 配置文本
 *
 * @param {string} content 文件内容
 * @returns {ConfigParseResult} 解析结果
 */
function parseJsonConfig(content) {
    try {
        return { ok: true, value: JSON.parse(stripBom(content)) };
    } catch (err) {
        return { ok: false, reason: parseJsonFailureReason(err) };
    }
}

/**
 * 解析 YAML 配置文本
 *
 * 用本库自研的 YAML 1.2 解析器；BOM / 换行由解析器内部处理。
 * 多文档输入按失败处理（配置文件应当是单文档）——`Yaml.parse` 本身就会抛错。
 *
 * @param {string} content 文件内容
 * @param {string} file 文件绝对路径（仅用于错误定位）
 * @returns {ConfigParseResult} 解析结果
 */
function parseYamlConfig(content, file) {
    try {
        return { ok: true, value: Yaml.parse(content, { filename: file }) };
    } catch (err) {
        return { ok: false, reason: parseYamlFailureReason(err) };
    }
}

/**
 * 按格式解析配置文本
 *
 * @param {string} content 文件内容
 * @param {'yaml'|'json'} format 配置格式
 * @param {string} file 文件绝对路径（仅用于错误定位）
 * @returns {ConfigParseResult} 解析结果
 */
function parseConfigContent(content, format, file) {
    return format === 'json' ? parseJsonConfig(content) : parseYamlConfig(content, file);
}

/**
 * JSON.parse 失败原因（脱敏）
 *
 * V8 的 SyntaxError 消息会把**出错位置附近的原文片段**放进引号里：
 * ```
 * SyntaxError: Unexpected token 'D', "DB_PASSWOR"... is not valid JSON
 * ```
 * 输入较短时给出的甚至是全文（`Unexpected token '}', "{"a": tru}" is not valid JSON`）。
 * 配置文件里通常是数据库口令、第三方密钥，把 message 原样写进 WARN 等于
 * 把密钥同时抄进 stdout 和日志文件，因此整条 message 一律丢弃，只给出固定类别。
 *
 * @param {any} err JSON.parse 抛出的异常
 * @returns {string} 不含文件内容的失败原因
 */
function parseJsonFailureReason(err) {
    if (err instanceof SyntaxError) {
        return 'SyntaxError: 不是合法 JSON（原始消息可能含文件内容片段，已省略以免泄漏密钥）';
    }
    // 理论上到不了这里（JSON.parse 只抛 SyntaxError），保留兜底以策安全
    return errorLabel(err);
}

/**
 * YAML 配置解析失败原因（脱敏）
 *
 * 与 {@link parseJsonFailureReason} 同一纪律：只给"错误类别 + 行列"，
 * 绝不把 YamlError 的 message 或原文片段写进日志。
 *
 * @param {any} err 捕获到的异常
 * @returns {string} 不含文件内容的失败原因
 */
function parseYamlFailureReason(err) {
    if (err instanceof YamlError) {
        const at = typeof err.line === 'number' && typeof err.column === 'number'
            ? `，第 ${err.line} 行第 ${err.column} 列`
            : '';
        return `YAML ${err.kind} 错误${at}（原文片段与值一律省略以免泄漏密钥）`;
    }
    return errorLabel(err);
}

/**
 * 去除 UTF-8 BOM（JSON 文本）
 *
 * Windows 记事本、PowerShell 5.1 等写出的 JSON 常带 BOM，
 * 而 JSON.parse 不接受行首 BOM（会静默解析失败）；
 * 作为通用库在此统一剥离，避免"文件明明存在却取值全为 false"。
 *
 * @param {string} text 文件内容
 * @returns {string} 去 BOM 后的内容
 */
function stripBom(text) {
    return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
}

/** @param {any} data 配置值，数组也可按下标取值。 */
function isKeyableObject(data) {
    return data !== null && typeof data === 'object';
}

/**
 * 从入口脚本路径向上探测宿主项目根（最近的含 package.json 的目录）
 *
 * 入口为 node 自身（`--test`/`--eval` 等场景）或探测不到时返回 null。
 *
 * @param {string|undefined} entry 入口脚本路径（process.argv[1]）
 * @returns {Promise<string|null>} 根目录绝对路径（无尾分隔符），探测失败返回 null
 */
async function detectRootFromEntry(entry) {
    if (typeof entry !== 'string' || entry === '') {
        return null;
    }

    let dir = dirname(resolve(entry));

    // node 安装目录（--test 的内部入口等）不作为候选
    if (dir.toLowerCase().startsWith(dirname(process.execPath).toLowerCase())) {
        return null;
    }

    for (;;) {
        if (await access(join(dir, 'package.json')).then(() => true, () => false)) {
            return dir;
        }
        const parent = dirname(dir);
        if (parent === dir) {
            return null;
        }
        dir = parent;
    }
}

const ENTRY = process.argv[1];
const ENTRY_ROOT = await detectRootFromEntry(ENTRY);

/**
 * 读取配置并保留脱敏错误类别。
 *
 * @param {string} file 文件路径
 * @param {'yaml'|'json'} format 文件格式
 */
async function readConfig(file, format) {
    try {
        const result = parseConfigContent(await readFile(file, 'utf8'), format, file);
        if (!result.ok) {
            return { exists: true, reason: result.reason };
        }
        if (!isKeyableObject(result.value)) {
            return { exists: true, reason: `${basename(file)} 内容不是对象（实际为 ${result.value === null ? 'null' : typeof result.value}）` };
        }
        return { exists: true, data: result.value };
    } catch (err) {
        const code = errorLabel(err);
        return { exists: code !== 'ENOENT' && await access(file).then(() => true, () => false), reason: code };
    }
}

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
export class Config {
    /**
     * 标记 .env 是否已经被加载
     * @type {boolean}
     */
    static isEnvLoaded = false;

    /**
     * 标记主配置文件是否已经被加载
     * @type {boolean}
     */
    static isConfigLoaded = false;

    /**
     * 配置文件集合，需运行 configRead() 获取
     *
     * 本库只在解析结果是对象时写入（读取失败保持 `{}`）；
     * 外部赋成非对象时 getConfig 按"不可用"处理（返回 false，不抛错）。
     *
     * @type {Record<string, any>}
     */
    static configData = {};

    /**
     * 标记开发配置文件是否已经被加载
     * @type {boolean}
     */
    static isDevConfigLoaded = false;

    /**
     * 开发环境配置集合，需运行 devConfigRead() 获取
     *
     * 同 configData：本库只在解析结果是对象时写入，非对象一律按"不可用"回退普通取值。
     *
     * @type {Record<string, any>}
     */
    static devConfigData = {};

    /**
     * 配置格式（`'yaml'` 默认 / `'json'`），由 choiceFormat() 切换
     * @type {'yaml'|'json'}
     */
    static #format = 'yaml';

    /**
     * 显式指定的宿主项目根目录（null 表示按优先级自动解析）
     * @type {string|null}
     */
    static #rootDir = null;

    /**
     * 自动解析结果缓存（不含显式指定值）
     * @type {string|null}
     */
    static #detectedRootDir = null;

    /**
     * 显式指定的开发环境配置文件路径（null 表示取宿主根下当前格式的 dev.config.*）
     * @type {string|null}
     */
    static #devConfigFile = null;

    /**
     * 是否已就"配置文件不可用"告警过（每次 setRootDir / choiceFormat 重置）
     * @type {boolean}
     */
    static #hasWarnedConfig = false;

    /**
     * 当前配置格式（只读）
     *
     * @returns {'yaml'|'json'} 当前格式
     */
    static get configFormat() {
        return Config.#format;
    }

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
    static choiceFormat(format) {
        if (typeof format !== 'string' || !CONFIG_FORMATS.includes(format)) {
            throw new TypeError(`Config.choiceFormat 只接受 ${CONFIG_FORMATS.map((item) => `'${item}'`).join(' / ')}，实际为 ${describeFormatArgument(format)}`);
        }

        Config.#format = format;
        Config.#hasWarnedConfig = false;
        Config.#invalidate();
        Config.isConfigLoaded = false;
        Config.isDevConfigLoaded = false;
        Config.configData = {};
        Config.devConfigData = {};
    }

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
    static setRootDir(dir = null) {
        Config.#rootDir = dir === null || dir === undefined ? null : resolve(String(dir));
        Config.#detectedRootDir = null;
        Config.#devConfigFile = null;
        Config.#hasWarnedConfig = false;
        Config.#invalidate();
        Config.isEnvLoaded = false;
        Config.isConfigLoaded = false;
        Config.isDevConfigLoaded = false;
        Config.configData = {};
        Config.devConfigData = {};
    }

    /**
     * 获取宿主项目根目录（绝对路径，无尾分隔符）
     *
     * 优先级见模块说明；结果在首次调用时解析并缓存，
     * 直到 setRootDir() 重置（环境变量与入口脚本在进程内视为不变）。
     *
     * @returns {string} 宿主项目根目录
     */
    static getRootDir() {
        if (Config.#rootDir !== null) {
            return Config.#rootDir;
        }
        if (Config.#detectedRootDir !== null) {
            return Config.#detectedRootDir;
        }

        const fromEnv = process.env[ROOT_ENV_KEY];
        const detected = typeof fromEnv === 'string' && fromEnv !== ''
            ? resolve(fromEnv)
            : ((ENTRY === process.argv[1] ? ENTRY_ROOT : null) ?? process.cwd());

        Config.#detectedRootDir = detected;
        return detected;
    }

    /**
     * 将宿主项目根相对路径解析为绝对路径
     *
     * 应用内所有相对路径（`.env`、`config.yaml` / `config.json`、开发配置文件、
     * `CA/cacert.pem`、邮件模板、日志目录）一律基于宿主项目根解析。
     *
     * @param {...string} segments 相对路径分段；不传时返回带尾分隔符的根目录
     * @returns {string} 绝对路径
     */
    static resolveFromRoot(...segments) {
        if (segments.length === 0) {
            return Config.getRootDir() + sep;
        }
        return resolve(Config.getRootDir(), ...segments);
    }

    /**
     * 开发环境配置文件路径
     *
     * 默认取宿主根下当前格式对应的文件名（yaml → `dev.config.yaml`，json → `dev.config.json`）；
     * 可显式赋值重定向（测试夹具等）；赋值 null 恢复默认解析。
     * 显式赋的值不受 choiceFormat() 影响，也不随格式变化重新推导。
     *
     * @returns {string} 开发环境配置文件绝对路径
     */
    static get devConfigFile() {
        return Config.#devConfigFile ?? Config.resolveFromRoot(devConfigFileName(Config.#format));
    }

    /**
     * @param {string|null} file 开发环境配置文件路径
     */
    static set devConfigFile(file) {
        Config.#devConfigFile = file === null ? null : String(file);
        Config.#invalidate();
    }

    static #dev = false;
    static #version = 0;
    /** @type {Promise<boolean>|undefined} */
    static #envTask;
    /** @type {Promise<boolean>|undefined} */
    static #configTask;
    /** @type {Promise<Awaited<ReturnType<typeof readConfig>>>|undefined} */
    static #devTask;

    /** 废弃旧宿主的进行中读取。 */
    static #invalidate() {
        Config.#version++;
        Config.#envTask = Config.#configTask = Config.#devTask = undefined;
        Config.#dev = Config.isDevConfigLoaded = false;
        Config.devConfigData = {};
        Logger.resetDevCache();
    }

    /** 初始化环境和配置，返回主配置是否可用。 */
    static async init() {
        const version = Config.#version;
        const [loaded, current] = await Promise.all([Config.configRead(), Config.envRead()]);
        return version === Config.#version && loaded && current;
    }

    /** 重新读取文件，发布前保留原配置。已存在的环境变量优先。 */
    static reload() {
        Config.#version++;
        Config.#envTask = Config.#configTask = Config.#devTask = undefined;
        Config.isEnvLoaded = Config.#hasWarnedConfig = false;
        return Config.init();
    }

    /** 异步加载 .env，系统环境优先。 */
    static envRead() {
        return Config.#envTask ??= Config.#loadEnv(Config.#version);
    }

    /** @param {number} version 配置版本 */
    static async #loadEnv(version) {
        if (Config.isEnvLoaded) {
            return true;
        }
        const file = Config.resolveFromRoot('.env');
        const text = await readFile(file, 'utf8').catch(() => '');
        if (version !== Config.#version) {
            return false;
        }
        for (const [key, value] of Object.entries(parseEnv(stripBom(text)))) {
            if (process.env[key] === undefined) {
                process.env[key] = value;
            }
        }
        Config.isEnvLoaded = true;
        return true;
    }

    /** 异步读取主配置和开发配置，失败结果缓存至 reload。 */
    static configRead() {
        return Config.#configTask ??= Config.#loadConfig(Config.#version);
    }

    /** @param {number} version 配置版本 */
    static async #loadConfig(version) {
        const format = Config.#format;
        const file = Config.resolveFromRoot(configFileName(format));
        const [main, dev] = await Promise.all([
            readConfig(file, format), Config.#readDev(),
        ]);
        if (version !== Config.#version) {
            return false;
        }
        Config.configData = main.data ?? {};
        Config.isConfigLoaded = main.data !== undefined;
        Config.#applyDev(dev);
        if (!Config.isConfigLoaded) {
            Config.#warnConfigUnavailable(file, basename(file), main.reason, main.reason === 'ENOENT');
        }
        return Config.isConfigLoaded;
    }

    /** 合并同一版本的并发读取。 */
    static #readDev() {
        return Config.#devTask ??= readConfig(Config.devConfigFile, Config.#format);
    }

    /** @param {Awaited<ReturnType<typeof readConfig>>} dev 开发配置快照 */
    static #applyDev(dev) {
        Config.#dev = dev.exists;
        Config.devConfigData = dev.data ?? {};
        Config.isDevConfigLoaded = dev.data !== undefined;
        Logger.resetDevCache();
        return Config.isDevConfigLoaded;
    }

    /**
     * 主配置文件不可用时的单次警告
     *
     * 同一次解析（同一宿主根 + 同一格式）只告警一次：`isConfigLoaded` 在失败时保持 false，
     * 显式 reload 后允许再次告警。
     *
     * `reason` 必须是调用方已经确认**不含文件内容**的文本（errno 码、固定文案、typeof、YAML 行列），
     * 不得再把异常的 `message` 直接传进来：见 {@link parseJsonFailureReason} 与
     * {@link parseYamlFailureReason}。
     *
     * @default missing = false
     * @param {string} file 配置文件绝对路径
     * @param {string} name 配置文件名（进文案，让日志一眼看出读的是 yaml 还是 json）
     * @param {string} reason 脱敏后的失败原因
     * @param {boolean} [missing] 是否为"文件不存在"（决定告警文案）
     */
    static #warnConfigUnavailable(file, name, reason, missing = false) {
        if (Config.#hasWarnedConfig) {
            return;
        }
        Config.#hasWarnedConfig = true;

        Logger.warn(missing ? `${name} 不存在，Config.getConfig 将一律返回 false` : `${name} 读取或解析失败，Config.getConfig 将一律返回 false`, {
            file,
            reason,
        });
    }

    /**
     * 是否开发环境：宿主项目根存在**当前格式对应**的开发配置文件
     *
     * 读取最近加载时的文件状态；
     * yaml 模式查 `dev.config.yaml`，json 模式查 `dev.config.json`（见 choiceFormat）。
     * 显式给 `Config.devConfigFile` 赋值时以该路径为准（测试夹具用）。
     *
     * @returns {boolean} 存在返回 true，否则 false
     */
    static isDev() {
        return Config.#dev;
    }

    /** 单独加载开发配置，完整初始化后复用快照。 */
    static async devConfigRead() {
        const version = Config.#version;
        if (Config.#configTask) {
            await Config.#configTask;
            return version === Config.#version && Config.isDevConfigLoaded;
        }
        const dev = await Config.#readDev();
        return version === Config.#version && Config.#applyDev(dev);
    }

    /**
     * 获取环境变量
     *
     * @param {string} key 环境变量键名
     * @returns {string|false} 获取成功返回环境变量值，失败返回 false
     */
    static getEnv(key) {
        const value = process.env[key];
        return value === undefined ? false : value;
    }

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
    static getConfig(key) {
        const success = Config.isConfigLoaded;
        if (!success || !isKeyableObject(Config.configData)) {
            return false;
        }

        if (Config.isDev() && Config.isDevConfigLoaded && isKeyableObject(Config.devConfigData)) {
            if (Object.prototype.hasOwnProperty.call(Config.devConfigData, key)) {
                return Config.devConfigData[key];
            }
            const devAlias = `${key}.dev`;
            if (Object.prototype.hasOwnProperty.call(Config.configData, devAlias)) {
                return Config.configData[devAlias];
            }
        }

        return Object.prototype.hasOwnProperty.call(Config.configData, key) ? Config.configData[key] : false;
    }

    /**
     * `getEnv()` 的全小写便捷包装
     *
     * 与 `getEnv()` 完全等价——**每次调用转发**过去，而不是把函数引用存成快照，
     * 因此宿主替换 `Config.getEnv` 后包装同样跟着变。
     *
     * @param {string} key 环境变量键名
     * @returns {string|false} 获取成功返回环境变量值，失败返回 false
     */
    static getenv(key) {
        return Config.getEnv(key);
    }

    /**
     * `getConfig()` 的全小写便捷包装
     *
     * 与 `getConfig()` 完全等价（同上，转发而非快照）。
     *
     * @param {string} key 配置项键名
     * @returns {any|false} 获取成功返回配置项值（可为字符串/数字/布尔/对象），失败返回 false
     */
    static getcfg(key) {
        return Config.getConfig(key);
    }

    /**
     * `isDev()` 的全小写便捷包装
     *
     * 与 `isDev()` 完全等价（同上，转发而非快照）。
     *
     * @returns {boolean} 存在当前格式的开发配置文件返回 true，否则 false
     */
    static isdev() {
        return Config.isDev();
    }
}
