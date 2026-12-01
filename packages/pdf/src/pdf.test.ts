// src/pdf.test.ts · 模板引擎 + 合同渲染验收
import { describe, it, expect } from "vitest";
import { renderTemplate, escapeHtml } from "./engine.js";
import { renderContractHtml, DEFAULT_CONTRACT_TEMPLATE } from "./contract-template.js";

describe("@vibe-purchase/pdf · engine", () => {
  it("escapeHtml 基础字符", () => {
    expect(escapeHtml('a&b<c>d"e\'f')).toBe("a&amp;b&lt;c&gt;d&quot;e&#39;f");
  });

  it("{{var}} 变量替换 + escape", () => {
    expect(renderTemplate("Hello {{name}}", { name: "World" })).toBe("Hello World");
    expect(renderTemplate("{{name}}", { name: "<script>" })).toBe("&lt;script&gt;");
  });

  it("{{{var}}} 三花不 escape", () => {
    expect(renderTemplate("{{{html}}}", { html: "<b>bold</b>" })).toBe("<b>bold</b>");
  });

  it("路径嵌套 {{a.b.c}}", () => {
    expect(renderTemplate("{{a.b.c}}", { a: { b: { c: "ok" } } })).toBe("ok");
    expect(renderTemplate("{{a.b.x}}", { a: { b: {} } })).toBe("");
    expect(renderTemplate("{{a.b.x}}", { a: null })).toBe("");
  });

  it("{{#each arr}} ... {{/each}} 数组迭代 + @index + @first + @last + this 兜底", () => {
    // items 是对象数组（核心场景）
    const tpl = "{{#each items}}[{{@index}}:{{val}}]{{/each}}";
    expect(renderTemplate(tpl, { items: [{ val: "a" }, { val: "b" }, { val: "c" }] })).toBe("[0:a][1:b][2:c]");

    const firstLast = "{{#each items}}{{#if @first}}F{{/if}}{{#if @last}}L{{/if}}{{val}}{{/each}}";
    expect(renderTemplate(firstLast, { items: [{ val: 1 }, { val: 2 }, { val: 3 }] })).toBe("F12L3");
  });

  it("{{#each arr}} 内访问对象字段", () => {
    const tpl = "{{#each items}}{{name}}:{{val}};{{/each}}";
    const data = { items: [{ name: "a", val: 1 }, { name: "b", val: 2 }] };
    expect(renderTemplate(tpl, data)).toBe("a:1;b:2;");
  });

  it("{{#each empty}} 返回空", () => {
    expect(renderTemplate("X{{#each arr}}{{this}}{{/each}}Y", { arr: [] })).toBe("XY");
    expect(renderTemplate("X{{#each arr}}{{this}}{{/each}}Y", {})).toBe("XY");
  });

  it("{{#if cond}} ... {{else}} ... {{/if}}", () => {
    expect(renderTemplate("{{#if ok}}YES{{else}}NO{{/if}}", { ok: true })).toBe("YES");
    expect(renderTemplate("{{#if ok}}YES{{else}}NO{{/if}}", { ok: false })).toBe("NO");
    expect(renderTemplate("{{#if ok}}YES{{/if}}", { ok: true })).toBe("YES");
    expect(renderTemplate("{{#if ok}}YES{{/if}}", { ok: undefined })).toBe("");
  });

  it("{{#if}} 空数组 falsy · 非空 truthy", () => {
    expect(renderTemplate("{{#if list}}有{{else}}无{{/if}}", { list: [] })).toBe("无");
    expect(renderTemplate("{{#if list}}有{{else}}无{{/if}}", { list: [1] })).toBe("有");
  });

  it("嵌套 #each + #if", () => {
    const tpl = "{{#each groups}}{{name}}:{{#each items}}{{#if active}}{{val}}{{/if}},{{/each}};{{/each}}";
    const data = {
      groups: [
        { name: "g1", items: [{ active: true, val: "A" }, { active: false, val: "B" }] },
        { name: "g2", items: [{ active: true, val: "C" }] },
      ],
    };
    expect(renderTemplate(tpl, data)).toBe("g1:A,,;g2:C,;");
  });
});

describe("@vibe-purchase/pdf · contract-template 验收", () => {
  const sampleData = {
    supplier: {
      name: "上海某某有限公司", supplierCode: "SUP0001",
      contactName: "张三", address: "上海市浦东新区xxx", taxId: "91310000MA0000000X",
    },
    buyer: { name: "Vibe Purchase", companyName: "Vibe Inc.", address: "北京市xxx", taxId: "xxx" },
    contract: { contractNo: "PO-2026-000001", title: "原材料年度采购合同", totalAmount: "1234567.89", contractType: "PO" as const },
    signDate: "2026-12-01", effectiveDate: "2027-01-01", expiryDate: "2027-12-31",
    itemList: "",
    items: [
      { lineNo: 1, materialCode: "MAT-A001", materialName: "铝合金型材 A", spec: "6063-T5", unit: "米", quantity: 1000, unitPrice: "25.50", amount: "25500.00" },
      { lineNo: 2, materialCode: "MAT-B002", materialName: "不锈钢螺丝", spec: "M6×20", unit: "个", quantity: 5000, unitPrice: "0.15", amount: "750.00" },
    ],
  };

  it("renderContractHtml 渲染出完整 HTML 文档", () => {
    const html = renderContractHtml(sampleData);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<html lang=\"zh-CN\">");
    expect(html).toContain("@media print");
    expect(html).toContain("@page");
  });

  it("HTML 含合同关键信息", () => {
    const html = renderContractHtml(sampleData);
    expect(html).toContain("PO-2026-000001");               // 合同号
    expect(html).toContain("PO-2026-000001");               // 合同号在 title
    expect(html).toContain("PO-2026-000001");               // 合同号在 content
    expect(html).toContain("1234567.89");                   // 合同金额
    expect(html).toContain("上海某某有限公司");               // 供应商
    expect(html).toContain("SUP0001");                       // 供应商编码
    expect(html).toContain("原材料年度采购合同");             // 合同标题
  });

  it("明细 items 全部渲染", () => {
    const html = renderContractHtml(sampleData);
    expect(html).toContain("MAT-A001");
    expect(html).toContain("铝合金型材 A");
    expect(html).toContain("MAT-B002");
    expect(html).toContain("不锈钢螺丝");
    // 确认表格行：每个 #each 项
    const trCount = (html.match(/<tr>/g) ?? []).length;
    expect(trCount).toBeGreaterThanOrEqual(3); // 表头 + 2 数据行
  });

  it("可选字段 #if 不渲染 if 块（无 buyer.address）", () => {
    const minimal = {
      supplier: { name: "A", supplierCode: "SUP0001" },
      buyer: { name: "B" },
      contract: { contractNo: "PO-2026-000001", title: "t", totalAmount: "0.00", contractType: "PO" as const },
      itemList: "",
    };
    const html = renderContractHtml(minimal);
    // 不应该出现未提供的字段文案
    expect(html).not.toContain("联系人：");
  });

  it("默认模板占位符可被引擎替换", () => {
    const html = renderTemplate(DEFAULT_CONTRACT_TEMPLATE, sampleData);
    expect(html).toContain("PO-2026-000001");
    expect(html).toContain("上海某某有限公司");
    expect(html).toContain("MAT-A001");
  });
});
