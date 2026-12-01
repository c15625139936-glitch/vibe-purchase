// src/navigation/navigation.spec.ts · NAV-01 + NAV-02
import { test, expect } from "@playwright/test";
import { registerAndLogin } from "../fixtures/base.js";

test.describe("NAV", () => {
  test.beforeEach(async ({ page }) => {
    await registerAndLogin(page);
  });

  test("NAV-01 六菜单全部可点击跳转", async ({ page }) => {
    const menu: Array<{ label: RegExp; url: RegExp }> = [
      { label: /工作台/, url: /\/dashboard/ },
      { label: /供应商/, url: /\/suppliers/ },
      { label: /物料分类|material-categories|📁/, url: /\/material-categories/ },
      { label: /📦\s*物料/, url: /\/materials/ },
      { label: /定价/, url: /\/pricing/ },
      { label: /合同/, url: /\/contracts/ },
    ];
    for (const m of menu) {
      await page.getByRole("menuitem", { name: m.label }).click();
      await expect(page).toHaveURL(m.url);
    }
  });

  test("NAV-02 404 页面仍保留 Sider/Menu", async ({ page }) => {
    await page.goto("/does-not-exist-xyz");
    // Sider 应该仍然渲染 —— 通过 MenuItem 可见来确认
    await expect(page.getByRole("menuitem", { name: /工作台/ })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /供应商/ })).toBeVisible();
    await expect(page.getByText(/404|not found|页面未找到/i)).toBeVisible();
  });
});
