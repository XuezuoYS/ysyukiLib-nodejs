/**
 * @fileoverview YAML 错误类型
 *
 * 解析 / 序列化失败的统一错误类型：只携带"类别 + 位置"，不携带源文本片段或值本身。
 *
 * 为什么不含源文本：本库是宿主进程里的共用库，错误对象常被上层 catch 后直接写进
 * 共享日志（与 config.js 同一脱敏纪律）。YAML 文件里通常是口令、密钥，
 * 把出错的原文片段塞进 message 等于把它们抄进日志与 stdout。
 * 需要上下文时请由调用方自己在受控终端里打印输入，而不是让库把文件内容写进日志。
 *
 * 与常见 YAML 库（js-yaml / yaml）的报错体验因此不同：这里给"第几行第几列 + 固定原因"，
 * 不给带引号的原文摘录。
 */
export type YamlErrorKind = 'stream' | 'scan' | 'parse' | 'compose' | 'construct' | 'stringify' | 'file';
export type YamlErrorPosition = {
    /**
     * 行号（1 起）
     */
    line?: number | null;
    /**
     * 列号（1 起）
     */
    column?: number | null;
    /**
     * 字符偏移（0 起，按归一化后的文本计）
     */
    offset?: number | null;
    /**
     * 文件绝对路径
     */
    file?: string | null;
    /**
     * 序列化路径（如 `['a', 0]`）
     */
    path?: Array<string | number> | null;
};
/**
 * YAML 错误
 *
 * 契约摘要：`kind` 给出失败阶段，`line` / `column` / `offset` / `file` / `path` 给出定位，
 * `message` 只含位置与固定原因，绝不包含源文本片段或值本身。
 *
 * 常用入口：`typeof err.kind === 'string'` 判定阶段；`instanceof YamlError` 判定类型。
 */
export declare class YamlError extends Error {
    /** @type {YamlErrorKind} */
    kind: YamlErrorKind;
    /** @type {string} */
    reason: string;
    /** @type {number|null} */
    line: number | null;
    /** @type {number|null} */
    column: number | null;
    /** @type {number|null} */
    offset: number | null;
    /** @type {string|null} */
    file: string | null;
    /** @type {Array<string|number>|null} */
    path: Array<string | number> | null;
    /**
     * @default position = null
     * @param {YamlErrorKind} kind 错误类别
     * @param {string} reason 固定失败原因（不含源文本与值）
     * @param {YamlErrorPosition|null} [position] 位置信息
     */
    constructor(kind: YamlErrorKind, reason: string, position?: YamlErrorPosition | null);
}
