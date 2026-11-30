只完成 S16。
apps/storybook：Storybook 10 + react-vite；装饰器注入 QueryCacheProvider + ProcurementProvider + 真 mock runtime；
7 个组件 20 个 story（选择器、名称详情、查询面板、DataTable、StatusTag、MoneyText）。
packages/pdf：模板编译（变量、{{#each}}、{{#if}}、{{else}}、HTML 转义）+ 打印排版；
不引 Chromium 到前端包；只导出纯函数与类型。
apps/web 接入合同模板导出（已在 S15 实现则只补测试）。
验收：storybook build 通过；模板函数对合同数据渲染出含合同号/供应商/金额/明细的 HTML。
