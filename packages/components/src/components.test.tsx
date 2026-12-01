// src/components.test.tsx · DataTable / MoneyText / StatusTag 核心单测
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DataTable, MoneyText, StatusTag, TOKENS_CSS } from "./index.js";

// ─── MoneyText ────────────────────────────────────────────
describe("components · MoneyText", () => {
  it("正常金额 2 精度 + ¥", () => {
    const { container } = render(<MoneyText value={12345.678} />);
    expect(container.textContent).toContain("¥");
    expect(container.textContent).toContain("12,345.68"); // 四舍五入
  });
  it("字符串金额", () => {
    const { container } = render(<MoneyText value="99.99" precision={2} />);
    expect(container.textContent).toContain("99.99");
  });
  it("4 精度", () => {
    const { container } = render(<MoneyText value={12.3456789} precision={4} />);
    expect(container.textContent).toContain("12.3457");
  });
  it("负数红色", () => {
    const { container } = render(<MoneyText value={-500} negativeRed />);
    const span = container.querySelector("span");
    expect(span).toBeTruthy();
    expect(span?.style.color).toBe("rgb(255, 77, 79)");
  });
  it("空值 → fallback", () => {
    const { container } = render(<MoneyText value={null} fallback="—" />);
    expect(container.textContent).toBe("—");
  });
  it("自定义货币符号", () => {
    const { container } = render(<MoneyText value={100} currency="$" />);
    expect(container.textContent).toContain("$100.00");
  });
});

// ─── StatusTag ────────────────────────────────────────────
describe("components · StatusTag", () => {
  const labels = {
    active: { label: "启用", color: "#52c41a" },
    draft: { label: "草稿" },
  };
  it("命中 label + color", () => {
    const { container } = render(<StatusTag value="active" labels={labels} />);
    expect(container.textContent).toContain("启用");
    const span = container.querySelector("span");
    expect(span?.style.background).toBe("rgb(82, 196, 26)");
  });
  it("未命中 → fallback", () => {
    const { container } = render(<StatusTag value="unknown" labels={labels} fallback="未知" />);
    expect(container.textContent).toBe("未知");
  });
  it("未命中无 fallback → 用 value 字符串", () => {
    const { container } = render(<StatusTag value="xxx" labels={labels} />);
    expect(container.textContent).toBe("xxx");
  });
});

// ─── DataTable ────────────────────────────────────────────
describe("components · DataTable", () => {
  type Row = { id: string; name: string; amount: number };
  const columns = [
    { title: "ID", dataIndex: "id" as const },
    { title: "名称", dataIndex: "name" as const },
    { title: "金额", dataIndex: "amount" as const, align: "right" as const, render: (v: unknown) => `$${v}` },
  ];

  it("空态", () => {
    const { container } = render(
      <DataTable<Row> columns={columns} dataSource={[]} rowKey="id" />,
    );
    expect(container.textContent).toContain("暂无数据");
  });
  it("loading 态", () => {
    const { container } = render(
      <DataTable<Row> columns={columns} dataSource={[{ id: "1", name: "A", amount: 1 }]} rowKey="id" loading />,
    );
    expect(container.textContent).toContain("加载中");
    expect(container.querySelector("table")).toBeNull();
  });
  it("行渲染 + rowKey", () => {
    const rows: Row[] = [
      { id: "a1", name: "苹果", amount: 10 },
      { id: "b2", name: "香蕉", amount: 20 },
    ];
    const { container, getAllByRole } = render(
      <DataTable<Row> columns={columns} dataSource={rows} rowKey="id" />,
    );
    const trs = container.querySelectorAll("tbody tr");
    expect(trs.length).toBe(2);
    // render 函数列
    expect(trs[1]?.textContent).toContain("$20");
  });
  it("自定义 emptyText", () => {
    const { container } = render(
      <DataTable<Row> columns={columns} dataSource={[]} rowKey="id" emptyText="（空）" />,
    );
    expect(container.textContent).toBe("（空）");
  });
});

// ─── TOKENS_CSS ────────────────────────────────────────────
describe("components · TOKENS_CSS", () => {
  it("基础字段存在", () => {
    expect(TOKENS_CSS.color.primary).toBeTruthy();
    expect(TOKENS_CSS.radius.md).toBeTruthy();
    expect(TOKENS_CSS.spacing.md).toBeTruthy();
    expect(TOKENS_CSS.font.family).toContain("-apple-system");
  });
});
