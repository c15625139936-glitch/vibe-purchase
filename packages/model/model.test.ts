// model.test.ts · 六表 schema parse + 外键拓扑顺序
import { describe, it, expect } from "vitest";
import {
  supplier,
  materialCategory,
  material,
  pricing,
  contract,
  contractItem,
  models,
  createSchema,
} from "./index.js";

// ──────────── 六表 schema parse accept ────────────
describe("六表 schema parse", () => {
  it("supplier 可构建 createSchema", () => {
    const schema = createSchema(supplier);
    expect(schema.parse({
      supplierCode: "SUP0001",
      name: "测试供应商",
      creditCode: "91110000MA0000000X",
      grade: "A",
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    })).toBeTruthy();
  });

  it("materialCategory 可构建 createSchema", () => {
    const schema = createSchema(materialCategory);
    expect(schema.parse({
      categoryCode: "CAT0001",
      name: "电子元器件",
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    })).toBeTruthy();
  });

  it("material 可构建 createSchema", () => {
    const schema = createSchema(material);
    expect(schema.parse({
      materialCode: "MAT-001",
      name: "电阻 10kΩ",
      categoryId: "123e4567-e89b-12d3-a456-426614174000",
      unit: "个",
      status: "active",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    })).toBeTruthy();
  });

  it("pricing 可构建 createSchema", () => {
    const schema = createSchema(pricing);
    expect(schema.parse({
      supplierId: "123e4567-e89b-12d3-a456-426614174000",
      materialId: "123e4567-e89b-12d3-a456-426614174001",
      unitPrice: "0.1235",
      effectiveFrom: "2026-01-01",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    })).toBeTruthy();
  });

  it("contract 可构建 createSchema", () => {
    const schema = createSchema(contract);
    expect(schema.parse({
      contractNo: "PO-2026-000001",
      contractType: "PO",
      supplierId: "123e4567-e89b-12d3-a456-426614174000",
      title: "2026 采购框架",
      totalAmount: "100000.00",
      status: "draft",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    })).toBeTruthy();
  });

  it("contractItem 可构建 createSchema", () => {
    const schema = createSchema(contractItem);
    expect(schema.parse({
      contractId: "123e4567-e89b-12d3-a456-426614174002",
      lineNo: 1,
      materialId: "123e4567-e89b-12d3-a456-426614174001",
      quantity: "100.000",
      unitPrice: "0.1235",
      amount: "12.35",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    })).toBeTruthy();
  });
});

// ──────────── 关键字段约束 ────────────
describe("关键字段正则/枚举", () => {
  it("supplierCode 正则 SUP\\d{4}", () => {
    const schema = createSchema(supplier);
    expect(() => schema.parse({
      supplierCode: "SUPABC",
      name: "A", creditCode: "91110000MA0000000X",
      grade: "A", status: "active",
      createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    })).toThrow();
  });

  it("contractNo 正则", () => {
    const schema = createSchema(contract);
    expect(() => schema.parse({
      contractNo: "BAD-1", contractType: "PO",
      supplierId: "123e4567-e89b-12d3-a456-426614174000",
      title: "A", totalAmount: "0.00", status: "draft",
      createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    })).toThrow();
  });

  it("pricing.unitPrice 4 位小数 regex", () => {
    const schema = createSchema(pricing);
    expect(() => schema.parse({
      supplierId: "123e4567-e89b-12d3-a456-426614174000",
      materialId: "123e4567-e89b-12d3-a456-426614174001",
      unitPrice: "0.12345", effectiveFrom: "2026-01-01",
      createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    })).toThrow();
  });
});

// ──────────── 外键拓扑顺序 ────────────
describe("models 外键拓扑排序", () => {
  const names = models.map((m) => m.tableName);

  it("6 张表全注册", () => {
    expect(models).toHaveLength(6);
  });

  it("supplier 在 pricing / contract 之前", () => {
    expect(names.indexOf("supplier")).toBeLessThan(names.indexOf("pricing"));
    expect(names.indexOf("supplier")).toBeLessThan(names.indexOf("contract"));
  });

  it("material_category 在 material 之前", () => {
    expect(names.indexOf("material_category")).toBeLessThan(names.indexOf("material"));
  });

  it("material 在 pricing / contract_item 之前", () => {
    expect(names.indexOf("material")).toBeLessThan(names.indexOf("pricing"));
    expect(names.indexOf("material")).toBeLessThan(names.indexOf("contract_item"));
  });

  it("contract 在 contract_item 之前", () => {
    expect(names.indexOf("contract")).toBeLessThan(names.indexOf("contract_item"));
  });

  it("contract_item 必须是最后一个（被 contract + material 同时依赖）", () => {
    expect(names[names.length - 1]).toBe("contract_item");
  });
});

// ──────────── 部分索引 + 复合唯一 ────────────
describe("索引声明", () => {
  it("contract 的部分索引 idx_contract_po_supplier 有 name + partialCondition", () => {
    const idx = contract.indexes.find((i) => i.name === "idx_contract_po_supplier");
    expect(idx).toBeDefined();
    expect(idx!.partialCondition).toBe("contract_type = 'PO'");
  });

  it("contract_item 的 (contractId, lineNo) 复合唯一", () => {
    const idx = contractItem.indexes.find((i) => i.name === "idx_contract_item_contract_line");
    expect(idx).toBeDefined();
    expect(idx!.unique).toBe(true);
    expect(idx!.columns).toEqual(["contract_id", "line_no"]);
  });
});
