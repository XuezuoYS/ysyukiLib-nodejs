/**
 * @fileoverview YAML 解析器（token → event）
 *
 * 在 scanner 的 token 流上做递归下降，产出与规范第 5–8 章产生式对应的 **event 流**：
 *
 * ```
 * STREAM_START  DOCUMENT_START? SCALAR | SEQUENCE_START ... SEQUENCE_END | MAPPING_START ... MAPPING_END | ALIAS ...
 * ```
 *
 * 事件流与文档信息（`%YAML` 版本、`%TAG` 句柄表、是否显式 `---`）一起交给 composer，
 * 由 composer 负责锚点 / 标签解析并组装成节点图——分层是为了让每一层都能被单独测试。
 *
 * 本层负责的语法约束：
 * - 指令之后必须紧跟 `---`；
 * - 首个文档之后，新文档必须用 `---` 显式分隔；
 * - `? key` 显式键、流式里的"单键隐式映射"（`[a: b]`）、空键 / 空值节点；
 * - `maxDepth` 嵌套深度保护（超限抛 `YamlError` 而不是让调用方吃 `RangeError`）。
 */
/**
 * event 类型
 * @type {Readonly<Record<string, string>>}
 */
export declare const EVENT: Readonly<Record<string, string>>;
/**
 * YAML 解析器
 *
 * 契约摘要：`documents()` 一次产出全部文档（每个文档含事件流、指令信息与位置），
 * 语法错误统一抛 `YamlError`（kind 为 `parse`）。
 *
 * 常用入口：documents / events。
 */
export declare class Parser {
    #private;
    /**
     * @default options = {}
     * @param {string} text 输入文本
     * @param {Record<string, any>} [options] 解析选项（见 options.js）
     */
    constructor(text: string, options?: Record<string, any>);
    /**
     * 解析全部文档
     *
     * @returns {Array<{events: Array<any>, tagDirectives: Map<string, string>, version: {major: number, minor: number}|null, explicitStart: boolean, start: {index: number, line: number, column: number}, end: {index: number, line: number, column: number}}>} 文档数组
     */
    documents(): Array<{
        events: Array<any>;
        tagDirectives: Map<string, string>;
        version: {
            major: number;
            minor: number;
        } | null;
        explicitStart: boolean;
        start: {
            index: number;
            line: number;
            column: number;
        };
        end: {
            index: number;
            line: number;
            column: number;
        };
    }>;
    /**
     * 展平的 event 流（含流与文档边界，便于逐事件断言）
     *
     * @returns {Array<any>} event 数组
     */
    events(): Array<any>;
}
