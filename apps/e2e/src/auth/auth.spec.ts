// src/auth/auth.spec.ts · AUTH-01 + AUTH-02
import { test, expect } from "@playwright/test";
import { registerAndLogin, logout, uniqueUsername } from "../fixtures/base.js";

test.describe("AUTH", () => {
  test("AUTH-01 注册后自动登录并在刷新后保持", async ({ page }) => {
    const { username } = await registerAndLogin(page);
    await expect(page).toHaveURL(/\/dashboard/);
    // Header 里显示注册的用户名
    await expect(page.getByText(username, { exact: false }).first()).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    // 刷新后 session 保持
    await expect(page.getByText(/工作台/).first()).toBeVisible();
  });

  test("AUTH-02 退出后带 from 深链访问 → 登录 → 回到原目标页", async ({ page }) => {
    const { username, password } = await registerAndLogin(page);
    await page.goto("/suppliers");
    await expect(page).toHaveURL(/\/suppliers/);
    await logout(page);
    // 退出后再访问 suppliers → 被 AuthGuard 重定向到 login?from=%2Fsuppliers
    await page.goto("/suppliers");
    await expect(page).toHaveURL(/\/login\?from=/);
    // Login 页面：用之前注册的用户名密码登录
    await page.getByRole("textbox", { name: /用户名/ }).fill(username);
    await page.getByRole("textbox", { name: /密码/ }).fill(password);
    await page.getByRole("button", { name: /登\s*录/ }).click();
    await expect(page).toHaveURL(/\/suppliers/, { timeout: 15_000 });
  });
});
