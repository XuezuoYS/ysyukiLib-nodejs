/**
 * @fileoverview YAML 构造器（节点图 → JS 值）
 *
 * 节点图来自 composer；本层负责把它变成宿主可直接用的 JS 值，并守住几条安全边界：
 *
 * - **别名共享**：带锚点的节点只构造一次，别名（`*a`）得到**同一个对象引用**，
 *   因此环状结构（`&a [*a]`）能落地，`maxAliasCount` 也不会因为共享而失效；
 * - **原型污染防护**：所有属性写入一律走 `Object.defineProperty`，
 *   文档里的 `__proto__` / `constructor` 键只会成为普通自有属性，不会改写原型；
 * - **重复键**：默认报错（`uniqueKeys: false` 时后值覆盖）；合并键来源不算重复，显式键覆盖合并值；
 * - **合并键**（`<<`，YAML 1.1 遗留语法）：值是映射或映射序列，序列中靠前者优先，
 *   展开的条目数与别名共用 `maxAliasCount` 预算，避免"合并放大"。
 */
/**
 * 构造文档值为 JS 值
 *
 * @param {any} node 节点图根（`null` 表示空文档）
 * @param {Readonly<Record<string, any>>} options 解析选项
 * @returns {any} JS 值
 */
export declare function constructDocument(node: any, options: Readonly<Record<string, any>>): any;
