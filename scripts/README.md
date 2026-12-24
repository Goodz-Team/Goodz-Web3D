# scripts

本目录存放仓库维护与开发辅助脚本。

## 脚本说明

- `check-debug-docs.cjs`：通过 `npm run docs:debug:check` 运行，校验 `src/debug/README.md` 已覆盖 `src/debug/options.ts` 中定义的全部 debug URL 参数。
- `ts-nav.cjs`：基于 TypeScript Language Service 的轻量代码导航工具，支持以下 npm 脚本：
  - `npm run ts:def -- <file:line:column>`：查定义
  - `npm run ts:refs -- <file:line:column>`：查引用
  - `npm run ts:info -- <file:line:column>`：查类型悬浮信息
  - `npm run ts:symbols -- <file>`：查文件符号
  - `npm run ts:diag`：查全量 TS 诊断
  - `npm run ts:workspace-symbols -- <query>`：查工作区符号
