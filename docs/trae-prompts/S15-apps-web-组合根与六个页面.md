只完成 S15，创建 apps/web，依赖 components/biz-components/contracts/env-config/log/request-react/hooks-business/react/react-dom/antd/react-router-dom。
实现：
- main.tsx：BrowserRouter + StrictMode
- env.ts：viteEnvSource + defineEnv，导出 env/logger
- auth/token-store.ts：localStorage key vibe-purchase.auth.token；localStorage 抛错时内存兜底
- AppProvider.tsx：QueryCacheProvider → ProcurementProvider → AntApp → AuthProvider；
  runtime useMemo 只建一次；mode mock|server；getToken 与传输层共用 tokenStore；
  不要把 runtime.dispose() 挂在 React effect cleanup（StrictMode 会二次挂载复用已销毁对象）
- App.tsx：RequireAuth（checking/anonymous/unavailable 四态）、PublicOnly（已登录回跳 from）、404 套 AppShell
- AppShell.tsx：Sider 六菜单 + Header 用户/退出 + Content Outlet
- pages：Login/Register/Dashboard/Suppliers/MaterialCategories/Materials/Pricing/Contracts/PageHeader
- 表单：供应商 code SUP+4、creditCode 18；品类 CAT+4、父级排除自身；物料品类回填；
  定价单价 4 位默认 CNY/active/起始日当天；合同号正则、金额 2 位
- 合同页：头部 CRUD、提交、行内/顶部导出模板；导出用 Blob 下载
- 测试：auth/token-store、auth 路由守卫、供应商页、品类页、五域全链路集成
完成后跑 pnpm --filter @vibe-purchase/web typecheck/test/build。
