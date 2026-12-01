// src/dashboard/dashboard.spec.ts · DASH-01
import { test, expect } from "@playwright/test";
import { registerAndLogin } from "../fixtures/base.js";

test.describe("DASH", () => {
  test("DASH-01 工作台统计卡显示", async ({ page }) => {
    await registerAndLogin(page);
    // Dashboard PageHeader 的"工作台"标题
    await expect(page.locator("h1, h2, h3, [class*='page-header']").filter({ hasText: /工作台/ }).first()).toBeVisible();
    // 四个 Statistic title（在 Card 里，且这些文字不会出现在 Sider Menu 里带 emoji 的菜单项上）
    const cardTitles = ["供应商", "物料", "合同", "合同总金额"];
    for (const title of cardTitles) {
      // 用 Statistic 的 title prop（antd 渲染成 .ant-statistic-title）
      await expect(page.locator(".ant-statistic-title").filter({ hasText: new RegExp(title) }).first()).toBeVisible();
    }
  });
});
