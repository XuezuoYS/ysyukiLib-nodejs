# 更新日志

## [0.4.0] - 2026-12-16

feat: Config 与 Yaml 文件读取改为异步，新增 Config.init/reload 与 Logger 队列刷盘接口

## [0.3.0] - 2026-12-14

feat: 新增 TypeScript 类型声明支持：JSDoc 经 `tsc -p tsconfig.types.json` 生成 `types/*.d.ts`，入库并随包发布
feat: `package.json` 的 `exports` 各入口补 `types` 条件与顶层 `types`，`files` 纳入 `types`（`./*` 与 `./yaml/*` 通配同步覆盖）
feat: 新增 `pnpm types:build` / `pnpm types:check` 与 `ci/typecheck/` 宿主视角类型冒烟夹具；CI typecheck 作业增加「类型产物与源码同步」门禁

## [0.2.0] - 2026-09-13

feat: Config 新增 choiceFormat 支持 yaml/json，默认读取 config.yaml
feat: Config 新增 getenv/getcfg/isdev 全小写便捷包装
feat: 新增 YAML 1.2 读取/写出模块并接入包入口与子路径导出

## [0.1.2] - 2026-09-13

fix: 404/405 兜底响应字段 error 统一为 status: message 以与其它报错返回预期一致

## [0.1.1] - 2026-09-10

docs: 修复类注释在 IDE 中无法悬浮快捷查看的问题
