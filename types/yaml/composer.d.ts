/**
 * @fileoverview YAML 合成器（event → 节点图）
 *
 * 把 parser 的事件流组装成节点图，并在此完成两件只有"看到全局"才能做的事：
 *
 * 1. **锚点 / 别名**：锚点在解析其子节点**之前**登记，因此 `&a [*a]` 这类自引用（环状结构）
 *    能成立；别名只允许引用**先前**出现过的锚点（前向引用报错）；锚点重定义按"最近定义生效"。
 * 2. **标签解析**：`!!int` / `!foo!bar` / `!<verbatim>` 通过当前文档的 `%TAG` 句柄表展开成完整标签；
 *    未知或本地标签按 `unknownTags` 策略处理（默认报错，绝不尝试构造任意对象）。
 *
 * 标签只在这里定下来，值由 constructor.js 构造——这样"扩成什么类型"与"值怎么造"可以分别测试。
 */
/**
 * 依文档声明与调用方选项决定隐式解析表
 *
 * 未显式传 `schema` 时，`%YAML 1.1`（或更早）的文档按 YAML 1.1 解析表处理：
 * 显式声明了老版本的文件，里面出现 `yes` / `12:30` 这类写法应当按 1.1 的类型理解。
 *
 * @param {any} document 文档（parser.documents() 的元素）
 * @param {Readonly<Record<string, any>>} options 解析选项
 * @returns {string} 解析表名称
 */
export declare function schemaForDocument(document: any, options: Readonly<Record<string, any>>): string;
/**
 * 合成单个文档
 *
 * @param {any} document 文档（parser.documents() 的元素）
 * @param {Readonly<Record<string, any>>} options 解析选项
 * @returns {any} 节点图根节点（空文档为 null）
 */
export declare function composeDocument(document: any, options: Readonly<Record<string, any>>): any;
