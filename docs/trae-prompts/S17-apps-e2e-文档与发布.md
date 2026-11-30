只完成 S17，创建 apps/e2e（@vibe-purchase/e2e，Playwright）。
配置：
- workers:1、fullyParallel:false、timeout 45s、expect 10s；
- trace retain-on-failure、screenshot only-on-failure、video off；
- 双 webServer：8787 BFF（先 build runtime-mock + server 再 start）、4173 preview
  （VITE_MOCK_MODE=off + VITE_API_BASE_URL=http://127.0.0.1:8787/api/ + build + preview）；
- baseURL http://127.0.0.1:4173；仅当 E2E_CHROMIUM_PATH 非空时传 executablePath，否则用 Playwright 自带 Chromium。
目录按业务域：auth / navigation / dashboard / suppliers / categories / materials / pricing / contracts。
13 条 P0：
AUTH-01 注册即登录+刷新保持；AUTH-02 退出后深链登录回跳；
NAV-01 六菜单；NAV-02 404；DASH-01 五卡与列表 total 一致；
SUP-01 / CAT-01 / MAT-01 / PRC-01 / CON-01 CRUD；
CON-02 提交 draft→submitted；CON-03 行内导出；CON-04 顶部选择导出。
要求：
- 每个业务用例通过页面注册唯一账号，不注入 token；
- 唯一编码 SUP95xx / CAT95xx / MAT-95xx / PO-2026-95xxxx 隔离数据；
- 选择器优先 role/label；Antd 自定义 Select 用 Form.Item 容器 + .ant-select；
- 双汉字按钮用正则 /编\s*辑/ 等；
- 下载用 waitForEvent('download') 并读取 HTML 断言合同号与占位符。
完成后跑 typecheck 与 test:e2e，报告 passed 数量与耗时。
