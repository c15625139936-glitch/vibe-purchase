// src/business/business.spec.ts · 7 条业务 CRUD + CON submit/export
import { test, expect } from "@playwright/test";
import {
  registerAndLogin,
  uniqueSupplierCode,
  uniqueCreditCode,
  uniqueCategoryCode,
  uniqueMaterialCode,
  uniqueContractNo,
  selectModalOption,
  selectModalByLabel,
  rowButton,
  clickModalOk,
} from "../fixtures/base.js";

const NAV_CAT = /📁|物料分类/;
const NAV_MAT = /📦\s*物料/;
const NAV_SUP = /供应商/;
const NAV_PRC = /定价/;
const NAV_CON = /合同/;

/** 点行内删除 → 等 Popconfirm → 确认 */
async function deleteRow(page: any, row: any) {
  await rowButton(row, /删\s*除/).click();
  await page.locator(".ant-popconfirm button.ant-btn-primary").click();
  await page.waitForLoadState("networkidle");
}

/** 导航 + 等页面加载 */
async function goTo(page: any, name: RegExp) {
  await page.getByRole("menuitem", { name }).click();
  await page.waitForLoadState("networkidle");
}

// ─── CAT-01 物料分类 CRUD ──────────────────────────────────
test.describe("CAT", () => {
  test("CAT-01 CRUD", async ({ page }) => {
    await registerAndLogin(page);
    await goTo(page, NAV_CAT);

    const code = uniqueCategoryCode();
    const name = `E2E 分类 ${code}`;

    await page.getByRole("button", { name: /新建分类/ }).click();
    await page.getByLabel(/编码/).fill(code);
    await page.getByLabel(/名称/).fill(name);
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: code })).toHaveCount(1, { timeout: 10000 });

    const row = page.getByRole("row").filter({ hasText: code }).first();
    await deleteRow(page, row);
    await expect(page.getByRole("row").filter({ hasText: code })).toHaveCount(0, { timeout: 5000 });
  });
});

// ─── SUP-01 供应商 CRUD ──────────────────────────────────────
test.describe("SUP", () => {
  test("SUP-01 CRUD", async ({ page }) => {
    await registerAndLogin(page);
    await goTo(page, NAV_SUP);

    const code = uniqueSupplierCode();
    const name = `E2E 供应商 ${code}`;

    await page.getByRole("button", { name: /新建供应商/ }).click();
    await page.getByLabel(/编码/).fill(code);
    await page.getByLabel(/统一社会信用代码/).fill(uniqueCreditCode());
    await page.getByLabel(/名称/).fill(name);
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: code })).toHaveCount(1, { timeout: 10000 });

    const row = page.getByRole("row").filter({ hasText: code }).first();
    await deleteRow(page, row);
    await expect(page.getByRole("row").filter({ hasText: code })).toHaveCount(0, { timeout: 5000 });
  });
});

// ─── MAT-01 物料 CRUD ────────────────────────────────────────
test.describe("MAT", () => {
  test("MAT-01 CRUD", async ({ page }) => {
    await registerAndLogin(page);

    // 先建分类
    await goTo(page, NAV_CAT);
    const catCode = uniqueCategoryCode();
    await page.getByRole("button", { name: /新建分类/ }).click();
    await page.getByLabel(/编码/).fill(catCode);
    await page.getByLabel(/名称/).fill(`E2E Cat ${catCode}`);
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: catCode })).toHaveCount(1, { timeout: 10000 });

    // 建物料 —— 跳 Material 页面后 reload 让 category hooks 重拉
    await goTo(page, NAV_MAT);
    await page.reload();
    await page.waitForLoadState("networkidle");
    const matCode = uniqueMaterialCode();
    await page.getByRole("button", { name: /新建物料/ }).click();
    await page.getByLabel(/编码/).fill(matCode);
    await page.getByLabel(/名称/).fill(`E2E Mat ${matCode}`);
    // categoryId Select
    await selectModalOption(page, 0, 0);
    // unit
    await page.getByLabel(/单位/).fill("pcs");
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: matCode })).toHaveCount(1, { timeout: 10000 });
  });
});

// ─── PRC-01 定价 CRUD ────────────────────────────────────────
test.describe("PRC", () => {
  test("PRC-01 CRUD", async ({ page }) => {
    await registerAndLogin(page);

    // Supplier
    await goTo(page, NAV_SUP);
    const supCode = uniqueSupplierCode();
    await page.getByRole("button", { name: /新建供应商/ }).click();
    await page.getByLabel(/编码/).fill(supCode);
    await page.getByLabel(/统一社会信用代码/).fill(uniqueCreditCode());
    await page.getByLabel(/名称/).fill(`E2E Sup ${supCode}`);
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: supCode })).toHaveCount(1, { timeout: 10000 });

    // Category + Material
    await goTo(page, NAV_CAT);
    const catCode = uniqueCategoryCode();
    await page.getByRole("button", { name: /新建分类/ }).click();
    await page.getByLabel(/编码/).fill(catCode);
    await page.getByLabel(/名称/).fill(`E2E Cat ${catCode}`);
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: catCode })).toHaveCount(1, { timeout: 10000 });

    await goTo(page, NAV_MAT);
    await page.reload();
    await page.waitForLoadState("networkidle");
    const matCode = uniqueMaterialCode();
    await page.getByRole("button", { name: /新建物料/ }).click();
    await page.getByLabel(/编码/).fill(matCode);
    await page.getByLabel(/名称/).fill(`E2E Mat ${matCode}`);
    await selectModalOption(page, 0, 0);
    await page.getByLabel(/单位/).fill("pcs");
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: matCode })).toHaveCount(1, { timeout: 10000 });

    // Pricing —— 跳到页面后 reload 让 hooks 重新拉数据
    await goTo(page, NAV_PRC);
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /新建定价/ }).click();
    // supplier Select 搜 supCode —— 但 pricing Modal 里 supplier 是 Select
    await selectModalByLabel(page, /供应商/);
    await selectModalByLabel(page, /物料/);
    await page.getByLabel(/单价/).fill("123.4567");
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: /123\.\d+/ })).toHaveCount(1, { timeout: 10000 });
  });
});

// ─── CON 系列 ────────────────────────────────────────────────
test.describe("CON", () => {
  let contractNo = "";

  test.beforeEach(async ({ page }) => {
    await registerAndLogin(page);

    // 建供应商
    await goTo(page, NAV_SUP);
    contractNo = uniqueContractNo();
    const supCode = uniqueSupplierCode();
    await page.getByRole("button", { name: /新建供应商/ }).click();
    await page.getByLabel(/编码/).fill(supCode);
    await page.getByLabel(/统一社会信用代码/).fill(uniqueCreditCode());
    await page.getByLabel(/名称/).fill(`E2E Sup ${supCode}`);
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: supCode })).toHaveCount(1, { timeout: 10000 });

    // 存 supCode 到 global
    (globalThis as any).__E2E_SUP_CODE__ = supCode;

    // 跳到合同页 + reload 让 supplier hooks 重新拉
    await goTo(page, NAV_CON);
    await page.reload();
    await page.waitForLoadState("networkidle");
  });

  test("CON-01 合同 CRUD", async ({ page }) => {
    await page.getByRole("button", { name: /新建合同/ }).click();
    await page.getByLabel(/合同号/).fill(contractNo);
    // contractType 选 PO（第一个 option）
    await selectModalOption(page, 0, 0);
    // supplierId 选第一个供应商
    await selectModalOption(page, 1, 0);
    await page.getByLabel(/标题/).fill(`E2E 合同 ${contractNo}`);
    await page.getByLabel(/金额/).fill("123456.78");
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: contractNo })).toHaveCount(1, { timeout: 10000 });
  });

  test("CON-02 draft 提交为 submitted", async ({ page }) => {
    await page.getByRole("button", { name: /新建合同/ }).click();
    await page.getByLabel(/合同号/).fill(contractNo);
    await selectModalOption(page, 0, 0);
    await selectModalOption(page, 1, 0);
    await page.getByLabel(/标题/).fill(`E2E 提交 ${contractNo}`);
    await page.getByLabel(/金额/).fill("100.00");
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: contractNo })).toHaveCount(1, { timeout: 10000 });

    const row = page.getByRole("row").filter({ hasText: contractNo }).first();
    await rowButton(row, /提\s*交/).click();
    await expect(row.getByText(/submitted|已提交/i)).toBeVisible({ timeout: 10000 });
  });

  test("CON-03 / CON-04 导出触发下载", async ({ page }) => {
    await page.getByRole("button", { name: /新建合同/ }).click();
    await page.getByLabel(/合同号/).fill(contractNo);
    await selectModalOption(page, 0, 0);
    await selectModalOption(page, 1, 0);
    await page.getByLabel(/标题/).fill(`E2E 导出 ${contractNo}`);
    await page.getByLabel(/金额/).fill("99999.99");
    await clickModalOk(page);
    await expect(page.getByRole("row").filter({ hasText: contractNo })).toHaveCount(1, { timeout: 10000 });

    const row = page.getByRole("row").filter({ hasText: contractNo }).first();
    const dlPromise = page.waitForEvent("download", { timeout: 10000 });
    await rowButton(row, /导\s*出/).click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toMatch(/csv|html|txt/i);
  });
});
