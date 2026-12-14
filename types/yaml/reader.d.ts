/**
 * @fileoverview YAML 字符流读取器
 *
 * 扫描器只通过本类接触输入文本，负责三件事：
 * 1. **归一**：剔除流首 UTF-8 BOM；把 `\r\n` / `\r` / NEL / LS / PS 统一成 `\n`
 *    （规范里标量内容中的换行本身就要归一成 LF，提前归一让上层只需处理一种换行）；
 * 2. **校验**：按规范的 c-printable 集合检查每个码位，非法控制字符与孤立代理项在读取阶段就报错；
 * 3. **定位**：维护 `index`（0 起）、`line`（1 起）、`column`（**0 起**，按 UTF-16 码元计，
 *    与 `index` 同步；对外错误里再 +1 转成 1 起）。
 *
 * 位置按**归一化后**的文本计：CRLF 视为单个换行，故 `offset` 与原始字节偏移在有 CRLF 时不同。
 */
/**
 * YAML 字符流
 *
 * 契约摘要：全部位置基于归一化文本；`column` 为 0 起；`peek()` 越过流末尾返回空串
 * （扫描器据此判断"行结束或流结束"）。
 *
 * 常用入口：peek / forward / mark / slice / eof。
 */
export declare class Reader {
    #private;
    /**
     * @param {string} text 输入文本
     */
    constructor(text: string);
    /**
     * 当前字符偏移（0 起，归一化文本）
     * @returns {number} 偏移
     */
    get index(): number;
    /**
     * 当前行号（1 起）
     * @returns {number} 行号
     */
    get line(): number;
    /**
     * 当前列号（0 起）
     * @returns {number} 列号
     */
    get column(): number;
    /**
     * 是否已到流末尾
     * @returns {boolean} 结束返回 true
     */
    eof(): boolean;
    /**
     * 读取当前或后续字符
     *
     * @default offset = 0
     * @param {number} [offset] 相对当前位置的偏移（不改动读取位置）
     * @returns {string} 单个字符（按 UTF-16 码元），越过流末尾返回空串
     */
    peek(offset?: number): string;
    /**
     * 前进若干字符（跨行时更新行列）
     *
     * @default count = 1
     * @param {number} [count] 前进的码元数
     * @returns {void}
     */
    forward(count?: number): void;
    /**
     * 记录当前位置
     *
     * @returns {{index: number, line: number, column: number}} 位置快照
     */
    mark(): {
        index: number;
        line: number;
        column: number;
    };
    /**
     * 截取文本片段（用于锚点名、标签、指令等词法片段）
     *
     * @param {number} start 起始偏移
     * @param {number} end 结束偏移（不含）
     * @returns {string} 片段
     */
    slice(start: number, end: number): string;
}
