/**
 * @fileoverview YAML 扫描器（字符流 → token）
 *
 * 结构对照 libyaml 的 scanner：一次扫描产出 token 队列，维护缩进栈、流式层级与"可能的简单键"，
 * 由 parser.js 在其上做产生式归约。
 *
 * 几个必须记住的机制：
 * - **缩进栈**：`#rollIndent()` / `#unrollIndent()` 在列的边界处产出块集合的起止 token；
 * - **简单键**：`key: value` 里的 `key` 只有在同行、且长度 ≤1024 字符时才是简单键；
 *   发现 `:` 时把 KEY token **插回**队列里键开始的位置，并在块上下文补 BLOCK_MAPPING_START；
 *   键没等到 `:` 就跨行 / 超长时，若该键是必需的（列与块缩进一致）则报错；
 * - **制表符**：只允许出现在不参与缩进的位置（行内、流式上下文）；
 * - **块标量**：`|` / `>` + chomping（clip / `-` / `+`）+ 显式缩进指示符，
 *   自动缩进由首个非空行决定，缩进不足即终止（该行不属于块标量，不能提前消费）；
 * - **行内列号 0 起**：与规范一致；对外错误里再 +1 转成 1 起（见 YamlError）。
 */
/**
 * token 类型
 * @type {Readonly<Record<string, string>>}
 */
export declare const TOKEN: Readonly<Record<string, string>>;
/**
 * YAML 扫描器
 *
 * 契约摘要：token 只由 `peekToken()` / `getToken()` 取出，二者都会按需继续扫描；
 * 语法错误统一抛 `YamlError`（kind 为 `scan`）。
 *
 * 常用入口：peekToken / getToken。
 */
export declare class Scanner {
    #private;
    /**
     * @default options = {}
     * @param {string} text 输入文本
     * @param {{filename?: string|null}} [options] 扫描选项（仅文件名，用于错误定位）
     */
    constructor(text: string, options?: {
        filename?: string | null;
    });
    /**
     * 取下一个 token（不消费）
     *
     * @returns {any} token；流已结束且队列已空时返回 null
     */
    peekToken(): any;
    /**
     * 取下一个 token（消费）
     *
     * @returns {any} token；流已结束且队列已空时返回 null
     */
    getToken(): any;
}
