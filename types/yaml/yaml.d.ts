/**
 * @fileoverview YAML 读取 / 写出入口
 *
 * 本文件是"读文件 + 解析 + 构造 + 序列化"的对外门面；解析细节分在 `reader` / `scanner` /
 * `parser` / `composer` / `constructor` / `stringify` 各层，每一层都能被单独测试。
 *
 * 文件读取约定：
 * - 绝对路径原样使用；相对路径经 `Config.resolveFromRoot()` 基于**宿主项目根**解析
 *   （与 `.env` / `config.json` 同一套路径规则）；
 * - 只读文件，不写入；文件不存在 / 无权限 / 是 UTF-16 编码时抛 `YamlError`（kind 为 `file`），
 *   消息只带路径与 errno 码，**不带文件内容**（避免密钥进日志）。
 *
 * 错误消息纪律见 yamlError.js：解析失败只报"第几行第几列 + 固定原因"，不报原文片段。
 */
/**
 * YAML 1.2 读取 / 写出
 *
 * 契约摘要：解析失败与文件错误统一抛 `YamlError`（带 `kind` 与行列定位，消息不含原文片段）；
 * 选项非法抛 `TypeError`；`stringify` 的输出可被 `parse` 回等价值。
 *
 * 完整约定（支持的语法、四张隐式类型表、选项表、安全限额、round-trip 例外清单）
 * 见 [docs/yaml.md](../../docs/yaml.md) 与 README。
 *
 * 常用入口：
 * - parse / parseAll：解析文本
 * - parseFile / parseFileAll：读文件并解析（相对路径基于宿主项目根）
 * - stringify / stringifyAll：序列化
 */
export declare class Yaml {
    /**
     * 解析单个文档
     *
     * 空输入（空串 / 只有注释）返回 `null`；输入包含多个文档时抛错，请改用 `parseAll`。
     *
     * @default options = {}
     * @param {string} text YAML 文本
     * @param {Record<string, any>} [options] 解析选项
     * @returns {any} 解析结果
     */
    static parse(text: string, options?: Record<string, any>): any;
    /**
     * 解析全部文档
     *
     * @default options = {}
     * @param {string} text YAML 文本
     * @param {Record<string, any>} [options] 解析选项
     * @returns {Array<any>} 文档结果数组（空输入为空数组）
     */
    static parseAll(text: string, options?: Record<string, any>): Array<any>;
    /**
     * 读取文件并解析单个文档
     *
     * @default options = {}
     * @param {string} file 文件路径（相对路径基于宿主项目根）
     * @param {Record<string, any>} [options] 解析选项
     * @returns {Promise<any>} 解析结果
     */
    static parseFile(file: string, options?: Record<string, any>): Promise<any>;
    /**
     * 读取文件并解析全部文档
     *
     * @default options = {}
     * @param {string} file 文件路径（相对路径基于宿主项目根）
     * @param {Record<string, any>} [options] 解析选项
     * @returns {Promise<Array<any>>} 文档结果数组
     */
    static parseFileAll(file: string, options?: Record<string, any>): Promise<Array<any>>;
    /**
     * 序列化为 YAML 文本
     *
     * @default options = {}
     * @param {any} value 要写出的值
     * @param {Record<string, any>} [options] 序列化选项
     * @returns {string} YAML 文本（恒以 `\n` 结尾）
     */
    static stringify(value: any, options?: Record<string, any>): string;
    /**
     * 序列化为多文档 YAML 文本（每个文档以 `---` 开头）
     *
     * @default options = {}
     * @param {Array<any>} values 值数组
     * @param {Record<string, any>} [options] 序列化选项
     * @returns {string} YAML 多文档文本
     */
    static stringifyAll(values: Array<any>, options?: Record<string, any>): string;
}
