/**
 * @fileoverview YAML 标签与类型推断
 *
 * 两件事：
 * 1. **隐式解析**（`resolvePlainTag`）：只有 plain 标量参与类型推断，引号标量与块标量恒为字符串；
 *    四张表对应规范的 failsafe / JSON / core schema，外加一个 `yaml11` 兼容档
 *    （yes/no/on/off、0NNN 八进制、0b 二进制、下划线数字、时间戳）。
 * 2. **显式标签构造**（`constructScalarValue`）：`!!int` / `!!float` / `!!binary` / `!!timestamp` …
 *    只映射到内建 JS 类型，**绝不构造任意对象或执行代码**；未知标签由调用方按策略处理。
 *
 * 同一个 `resolvePlainTag` 也被 stringify.js 复用：判断"这个字符串照原样写出会不会被解析成
 * 别的类型"，从而决定是否加引号——判定只有一个真值来源，round-trip 才不会自相矛盾。
 */
/**
 * 标准标签（YAML 1.2 type repository）
 * @type {Readonly<Record<string, string>>}
 */
export declare const TAG: Readonly<Record<string, string>>;
/**
 * 已知标签集合（未知标签走 unknownTags 策略）
 * @type {ReadonlySet<string>}
 */
export declare const KNOWN_TAGS: ReadonlySet<string>;
/**
 * 非特定标签 `!` 的标记（"按节点种类取默认类型"）
 * @type {string}
 */
export declare const NON_SPECIFIC_TAG: string;
/**
 * 判断 plain 标量在给定解析表下的隐式标签
 *
 * @param {string} text plain 标量文本
 * @param {string} schema 解析表名称
 * @returns {string} 隐式标签（TAG.* 之一）
 */
export declare function resolvePlainTag(text: string, schema: string): string;
/**
 * 判断字符串照 plain 样式写出后是否会被隐式解析成非字符串
 *
 * @param {string} text 字符串
 * @param {string} schema 解析表名称
 * @returns {boolean} 会被解析成非字符串返回 true
 */
export declare function wouldResolveAsNonString(text: string, schema: string): boolean;
/**
 * 解析标签引用为完整标签
 *
 * @param {string|null} handle 句柄（verbatim 标签为 null）
 * @param {string} suffix 后缀（verbatim 标签时即完整标签）
 * @param {Map<string, string>|null} tagDirectives 当前文档的 `%TAG` 句柄表
 * @returns {string} 完整标签，或 NON_SPECIFIC_TAG（`!`）
 */
export declare function resolveTagReference(handle: string | null, suffix: string, tagDirectives: Map<string, string> | null): string;
/**
 * 解析时间戳
 *
 * 未匹配返回 null。带时区（`Z` / `±HH[:MM]`）时按绝对时刻构造；
 * 只有日期时按 UTC 零点；带时间但无时区时按**本地时间**（与常见 YAML 实现一致）。
 *
 * @param {string} text 文本
 * @returns {Date|null} 时间对象，未匹配返回 null
 */
export declare function parseTimestamp(text: string): Date | null;
/**
 * 构造显式标签 / 隐式标签对应的 JS 值
 *
 * @default options = {}
 * @param {string} text 标量文本（plain 时为原文；引号 / 块标量为已解码的内容）
 * @param {string} tag 标签
 * @param {{intAsBigInt?: boolean}} [options] 构造选项
 * @returns {any} JS 值
 */
export declare function constructScalarValue(text: string, tag: string, options?: {
    intAsBigInt?: boolean;
}): any;
