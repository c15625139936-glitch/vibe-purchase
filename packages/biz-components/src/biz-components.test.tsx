// src/biz-components.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SupplierSelect } from "./BusinessSelects.js";
import { SupplierName, MaterialName } from "./NameComponents.js";
import { SupplierQueryPanel } from "./QueryPanel.js";

// ─── SupplierSelect ──────────────────────────────────────────
describe("biz-components · SupplierSelect", () => {
  const options = [
    { id: "s1", supplierCode: "SUP0001", name: "北京供应商", creditCode: "911", grade: "A", status: "active" },
    { id: "s2", supplierCode: "SUP0002", name: "上海供应商", creditCode: "912", grade: "B", status: "draft" },
  ];

  it("回填 value=string id", () => {
    const { container } = render(<SupplierSelect options={options as any} value="s1" />);
    expect(container.textContent).toContain("SUP0001 · 北京供应商");
  });
  it("回填 value=完整对象", () => {
    const { container } = render(<SupplierSelect options={options as any} value={options[0]} />);
    expect(container.textContent).toContain("SUP0001 · 北京供应商");
  });
  it("display=name 只显示名称", () => {
    const { container } = render(<SupplierSelect options={options as any} value="s2" display="name" />);
    expect(container.textContent).toContain("上海供应商");
  });
  it("点击打开下拉 → 搜索框出现", () => {
    const { container } = render(<SupplierSelect options={options as any} value="s1" />);
    const btn = container.querySelector("button");
    expect(btn).not.toBeNull();
    fireEvent.click(btn!);
    expect(screen.getByPlaceholderText("搜索…")).toBeTruthy();
  });
  it("disabled → button.disabled=true", () => {
    const { container } = render(<SupplierSelect options={options as any} value="s1" disabled />);
    const btn = container.querySelector("button") as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.disabled).toBe(true);
  });
});

// ─── Name 组件 ──────────────────────────────────────────────
describe("biz-components · Name 组件", () => {
  it("SupplierName 短名称 + grade badge", () => {
    const { container } = render(<SupplierName name="北京供应商" supplierCode="SUP0001" grade="A" />);
    expect(container.textContent).toContain("北京供应商");
    expect(container.textContent).toContain("GA");
  });
  it("MaterialName 单位 badge", () => {
    const { container } = render(<MaterialName name="标准钢材 A" unit="kg" />);
    expect(container.textContent).toContain("标准钢材 A");
    expect(container.textContent).toContain("kg");
  });
});

// ─── QueryPanel ──────────────────────────────────────────────
describe("biz-components · QueryPanel", () => {
  it("SupplierQueryPanel 有筛选 + 查询/重置按钮 + 输入触发 onChange", () => {
    const onSearch = vi.fn();
    const { container } = render(<SupplierQueryPanel onSearch={onSearch} />);
    expect(screen.getByText("供应商筛选")).toBeTruthy();
    expect(screen.getByText("查询")).toBeTruthy();
    expect(screen.getByText("重置")).toBeTruthy();

    // 直接找 text input
    const firstInput = container.querySelector('input[type="text"], input:not([type])') as HTMLInputElement | null;
    expect(firstInput, "QueryPanel 里应该有 text input").not.toBeNull();
    fireEvent.change(firstInput!, { target: { value: "SUP" } });
    fireEvent.click(screen.getByText("查询"));
    expect(onSearch).toHaveBeenCalledWith({ supplierCode: "SUP" });
  });

  it("重置清空输入", () => {
    const { container } = render(<SupplierQueryPanel />);
    const firstInput = container.querySelector('input[type="text"], input:not([type])') as HTMLInputElement | null;
    expect(firstInput, "QueryPanel 里应该有 text input").not.toBeNull();
    fireEvent.change(firstInput!, { target: { value: "XXX" } });
    expect(firstInput!.value).toBe("XXX");
    // 第二个 button 是重置（第一个是查询）
    const resetBtn = container.querySelectorAll("button")[1];
    fireEvent.click(resetBtn!);
    expect(firstInput!.value).toBe("");
  });
});
