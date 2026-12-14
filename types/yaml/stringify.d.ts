/**
 * @fileoverview YAML 序列化（JS 值 → YAML 文本）
 *
 * 输出目标：**能被本库 parse 回等价值**。为此：
 * - 标量样式按"必要才加引号"选择：plain → 单引号 → 双引号 → 块字面量；
 *   判定"照原样写会不会被解析成别的类型"直接复用 schema.js 的 `wouldResolveAsNonString`，
 *   保证写与读用的是同一张真值表；
 * - 环状结构与重复引用的对象用锚点 / 别名表达（`&ref1` / `*ref1`），环状结构**必须**用锚点；
 * - `Map` → `!!omap`（保留精确键与顺序）、`Set` → `!!set`、`Buffer` / `Uint8Array` → `!!binary`、
 *   `Date` → `!!timestamp`；`undefined` / 函数 / `symbol` 一律写成 `null`；
 * - 行宽折行只发生在"折了也不会改变语义"的位置（流式集合换行、双引号标量的 `\` 续行、
 *   plain / 单引号标量在空格处折行），并由 round-trip 用例兜住。
 */
export type FormattedNode = {
    /**
     * 单行文本
     */
    inline?: string;
    /**
     * 多行值的首行头部
     */
    head?: string;
    /**
     * 多行值的正文
     */
    body?: string;
};
/**
 * 一个值的格式化结果
 *
 * 二选一：
 * - 只有 `inline`：单行值，接在 `key: ` / `- ` 之后，或单独成行；
 * - 有 `head` / `body`：多行值，`head`（标签 / 锚点，可为空串）接在 `key: ` 之后，
 *   `body` 是已带缩进的正文行（自身不含结尾换行）。
 *
 * @typedef {object} FormattedNode
 * @property {string} [inline] 单行文本
 * @property {string} [head] 多行值的首行头部
 * @property {string} [body] 多行值的正文
 */
/**
 * 序列化单个值
 *
 * @default options = {}
 * @param {any} value JS 值
 * @param {Record<string, any>} [options] 序列化选项（见 options.js）
 * @returns {string} YAML 文本（恒以 `\n` 结尾）
 */
export declare function stringifyDocument(value: any, options?: Record<string, any>): string;
/**
 * 序列化为多文档文本
 *
 * 每个文档都以 `---` 开头（与 `Yaml.parseAll` 对称）；每个文档都新建一个序列化器，
 * 锚点编号不跨文档复用。
 *
 * @default options = {}
 * @param {Array<any>} values 值数组
 * @param {Record<string, any>} [options] 序列化选项
 * @returns {string} YAML 多文档文本
 */
export declare function stringifyDocuments(values: Array<any>, options?: Record<string, any>): string;
