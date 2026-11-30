只完成 S01，不创建业务包。当前目录为空仓库。
请创建：
- package.json（private, type=module, packageManager pnpm@11, engines node>=22）
- pnpm-workspace.yaml（apps/*、packages/*；catalog 统一 typescript/vitest/zod/react/antd/vite 版本）
- tsconfig.base.json（strict、noUncheckedIndexedAccess、moduleResolution Bundler、verbatimModuleSyntax）
- .gitignore
- AGENTS.md（按我给的规则展开）
- packages/types：package.json / tsconfig.json / tsconfig.dts.json / vite.config.ts / src/index.ts
- scripts/check-conventions.mjs：校验包名、文件名、跨包相对引用、依赖白名单

types 只放 TResult / IPage / IPagination / IAppError / TErrorKind，不出现任何采购业务词汇。
库包构建必须是 Vite lib ESM + tsc 只出 d.ts；依赖一律 external。
完成后运行 pnpm install、pnpm -r build、pnpm check:conventions，并报告结果。
