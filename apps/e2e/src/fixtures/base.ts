// src/fixtures/base.ts · 测试辅助：注册唯一用户 + 唯一编码生成器
import { type Page, type Locator } from "@playwright/test";

export function uniqueSuffix(tag: string): string {
  const s = Date.now().toString().slice(-5);
  const r = Math.floor(Math.random() * 900 + 100);
  return `${tag}${s}${r}`;
}

export function uniqueUsername(prefix = "e2e"): string {
  return `${prefix}_${uniqueSuffix("u")}`;
}

export function uniqueSupplierCode(): string {
  return `SUP${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
}
export function uniqueCreditCode(): string {
  // 正好 18 位统一社会信用代码格式
  const prefix = "91310000"; // 8 位
  const ts = Date.now().toString().slice(-6); // 6 位
  const rand = String(Math.floor(Math.random() * 1000)).padStart(3, "0"); // 3 位
  const suffix = "X"; // 1 位
  return prefix + ts + rand + suffix; // 8+6+3+1 = 18 位
}
export function uniqueCategoryCode(): string {
  return `CAT${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
}
export function uniqueMaterialCode(): string {
  const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  const num = Date.now().toString().slice(-4);
  return `MAT-${letter}${num}`;
}
export function uniqueContractNo(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  // 6 位 seq —— 匹配 Contract model regex /^(NDA|PO)-\d{4}-\d{6}$/
  const seq = String(Date.now()).slice(-6);
  return `PO-${yyyy}-${seq}`;
}

export async function registerAndLogin(page: Page) {
  const username = uniqueUsername();
  const password = "e2eTest#1";
  await page.goto("/register");
  await page.getByRole("textbox", { name: /用户名/ }).fill(username);
  await page.getByRole("textbox", { name: /密码/ }).fill(password);
  await page.getByRole("button", { name: /注册并登录/ }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
  return { username, password };
}

export async function logout(page: Page) {
  // 先点 Dropdown trigger（Header 里的用户名区域）
  await page.locator(".ant-dropdown-trigger").first().click();
  // 再点弹出菜单里的"退出登录"
  await page.getByRole("menuitem", { name: /退出登录/ }).click();
  await page.waitForURL(/\/login/, { timeout: 10_000 });
}

type LabelMatch = string | RegExp;

/**
 * 通用 Select：定位 Form.Item label → 点 .ant-select-selector → 点下拉项
 * label 可以是 string 或 RegExp；optionText 可以是 string 或 RegExp
 * 优先用 getByLabel（antd Form.Item label 关联），fallback 用 hasText 找 Form.Item
 */
export async function selectOption(
  page: Page,
  label: LabelMatch,
  optionText: LabelMatch,
) {
  // 1. 先试 getByLabel
  let select: Locator;
  try {
    const lbl = page.getByLabel(label).first();
    select = lbl.locator(".ant-select-selector");
    await select.click({ timeout: 3000 });
  } catch {
    // 2. fallback：从 .ant-form-item 里用 hasText 找 label 所在 Form.Item
    const formItem = page.locator(".ant-form-item").filter({ hasText: label }).first();
    select = formItem.locator(".ant-select-selector");
    await select.click({ timeout: 3000 });
  }
  // 3. 点选项
  await page.getByRole("option", { name: optionText as string }).first().click();
}

const SELECT_ITEM = ".ant-select-item-option";

/**
 * 从"当前真正打开的那个" dropdown 里挑第 N 项。
 * 关键点：antd 会把关掉的 dropdown 留在 DOM 里（加 .ant-select-dropdown-hidden），
 * 所以不能直接取 .last()，否则会拿到上一个 Select 的僵尸面板，等 60 秒也等不到选项。
 */
async function pickFromOpenDropdown(page: Page, optionIndex: number) {
  const dropdown = page.locator(".ant-select-dropdown:not(.ant-select-dropdown-hidden)").last();
  const item = dropdown.locator(SELECT_ITEM).nth(optionIndex);
  await item.waitFor({ state: "visible", timeout: 15_000 });
  await item.scrollIntoViewIfNeeded();
  await item.click();
}

/**
 * Modal 内 Select 选择
 * @param page Playwright page
 * @param index Modal 内第几个 Select（0-based）
 * @param optionIndex 选第几个 option（0-based）
 */
export async function selectModalOption(
  page: Page,
  index: number = 0,
  optionIndex: number = 0,
) {
  // 先等 Modal 真正挂载完，避免点到动画中的表单
  await page.locator(".ant-modal-content").last().waitFor({ state: "visible", timeout: 10_000 });
  await page.locator(".ant-modal .ant-select-selector").nth(index).click();
  await pickFromOpenDropdown(page, optionIndex);
}

/**
 * Modal 内 Select 选择按 label 文本定位（更可靠）
 * @param labelRegex Form.Item label 文本的正则，如 /类型/ /供应商/ /品类/
 * @param optionIndex 选第几个 option（0-based）
 */
export async function selectModalByLabel(
  page: Page,
  labelRegex: RegExp,
  optionIndex: number = 0,
) {
  await page.locator(".ant-modal-content").last().waitFor({ state: "visible", timeout: 10_000 });
  const formItem = page.locator(".ant-modal .ant-form-item").filter({ hasText: labelRegex }).first();
  await formItem.locator(".ant-select-selector").first().click();
  await pickFromOpenDropdown(page, optionIndex);
}

/** 点表格行内按钮（可以是 <button> 或 <a>，文字可用正则匹配，如 /编\s*辑/ /删\s*除/ /提\s*交/ /导\s*出/） */
export function rowButton(
  row: Locator,
  text: RegExp,
): Locator {
  return row.locator("button, a").filter({ hasText: text }).first();
}

export async function clickModalOk(page: Page) {
  // antd Modal 底部按钮 textContent 是 "确 定"（中间有空格）
  await page.getByRole("button", { name: /确\s*定/ }).click();
}

/** 等表格行出现包含某文字 */
export function rowByText(page: Page, text: string): Locator {
  return page.getByRole("row").filter({ hasText: text }).first();
}
