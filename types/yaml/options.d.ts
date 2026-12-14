/**
 * @fileoverview YAML 选项默认值与校验
 *
 * 解析与序列化选项在此集中定义、集中校验：非法选项一律抛 `TypeError`（调用方写错了代码，
 * 不是输入数据的问题，故与 `YamlError` 区分），消息里带选项名与期望形状。
 *
 * 返回的选项对象是冻结的新对象，调用方传入的 options 不会被修改。
 */
/**
 * 隐式类型解析表名称
 *
 * - `failsafe`：全部标量为字符串；
 * - `json`：只识别 JSON 能表达的类型（null / bool / number / string）；
 * - `core`：YAML 1.2 core schema（默认）；
 * - `yaml11`：core + YAML 1.1 遗留（yes/no/on/off、0NNN 八进制、时间戳）。
 *
 * @type {ReadonlyArray<string>}
 */
export declare const SCHEMA_NAMES: ReadonlyArray<string>;
/**
 * 未知显式标签的处理策略
 * @type {ReadonlyArray<string>}
 */
export declare const UNKNOWN_TAG_POLICIES: ReadonlyArray<string>;
/**
 * 解析选项默认值
 * @type {Readonly<Record<string, any>>}
 */
export declare const PARSE_DEFAULTS: Readonly<Record<string, any>>;
/**
 * 序列化选项默认值
 * @type {Readonly<Record<string, any>>}
 */
export declare const STRINGIFY_DEFAULTS: Readonly<Record<string, any>>;
/**
 * 校验并冻结解析选项
 *
 * `schemaExplicit` 记录调用方是否显式指定了 schema：未显式指定时，
 * 文档里的 `%YAML 1.1` 指令会把隐式解析表切到 `yaml11`（见 composer.js）。
 *
 * @default options = {}
 * @param {Record<string, any>} [options] 调用方选项
 * @returns {Readonly<Record<string, any>>} 冻结后的完整选项
 */
export declare function normalizeParseOptions(options?: Record<string, any>): Readonly<Record<string, any>>;
/**
 * 校验并冻结序列化选项
 *
 * @default options = {}
 * @param {Record<string, any>} [options] 调用方选项
 * @returns {Readonly<Record<string, any>>} 冻结后的完整选项
 */
export declare function normalizeStringifyOptions(options?: Record<string, any>): Readonly<Record<string, any>>;
