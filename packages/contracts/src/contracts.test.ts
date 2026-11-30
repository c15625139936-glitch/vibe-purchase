// contracts.test.ts · 每个 schema ≥1 accept + ≥1 reject
import { describe, it, expect } from "vitest";
import {
  supplierSchema,
  supplierCreateSchema,
  materialCategorySchema,
  materialSchema,
  pricingSchema,
  contractSchema,
  contractLineSchema,
  registerSchema,
  loginSchema,
  CONTRACT_TEMPLATE_PLACEHOLDERS,
  extractPlaceholders,
  EApiErrorCode,
} from "./index.js";

// ──────────── 测试辅助：构造一个最小可通过的完整对象 ────────────
function baseSupplier() {
  return {
    id: "123e4567-e89b-12d3-a456-426614174000",
    supplierCode: "SUP0001",
    name: "测试供应商",
    status: "active" as const,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

function baseCategory() {
  return {
    id: "123e4567-e89b-12d3-a456-426614174000",
    categoryCode: "CAT0001",
    name: "电子元器件",
    status: "active" as const,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

function baseMaterial() {
  return {
    id: "123e4567-e89b-12d3-a456-426614174001",
    materialCode: "MAT-001",
    name: "电阻 10kΩ",
    categoryId: "123e4567-e89b-12d3-a456-426614174002",
    unit: "个",
    status: "active" as const,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

function basePricing() {
  return {
    id: "123e4567-e89b-12d3-a456-426614174003",
    supplierId: "123e4567-e89b-12d3-a456-426614174000",
    materialId: "123e4567-e89b-12d3-a456-426614174001",
    unitPrice: "0.1235",
    effectiveFrom: "2026-01-01",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

function baseContract() {
  return {
    id: "123e4567-e89b-12d3-a456-426614174004",
    contractNo: "PO-2026-000001",
    contractType: "PO" as const,
    supplierId: "123e4567-e89b-12d3-a456-426614174000",
    title: "2026 电子元器件框架采购",
    totalAmount: "100000.00",
    status: "draft" as const,
    createdBy: "123e4567-e89b-12d3-a456-426614174005",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

// ──────────── supplier ────────────
describe("supplierSchema", () => {
  it("accept 标准对象", () => expect(supplierSchema.parse(baseSupplier())).toBeTruthy());
  it("reject 非法 supplierCode", () => {
    expect(() => supplierSchema.parse({ ...baseSupplier(), supplierCode: "SUPABC" })).toThrow();
  });
  it("reject 非法 status", () => {
    expect(() => supplierSchema.parse({ ...baseSupplier(), status: "unknown" })).toThrow();
  });
  it("accept createSchema 省略 id/时间", () => {
    expect(supplierCreateSchema.safeParse({
      supplierCode: "SUP0002", name: "B", status: "draft",
    }).success).toBe(true);
  });
});

// ──────────── material-category ────────────
describe("materialCategorySchema", () => {
  it("accept", () => expect(materialCategorySchema.parse(baseCategory())).toBeTruthy());
  it("reject 非法 categoryCode", () => {
    expect(() => materialCategorySchema.parse({ ...baseCategory(), categoryCode: "CAT-001" })).toThrow();
  });
});

// ──────────── material ────────────
describe("materialSchema", () => {
  it("accept", () => expect(materialSchema.parse(baseMaterial())).toBeTruthy());
  it("reject 空 name", () => {
    expect(() => materialSchema.parse({ ...baseMaterial(), name: "" })).toThrow();
  });
  it("reject 空 unit", () => {
    expect(() => materialSchema.parse({ ...baseMaterial(), unit: "" })).toThrow();
  });
});

// ──────────── pricing ────────────
describe("pricingSchema", () => {
  it("accept", () => expect(pricingSchema.parse(basePricing())).toBeTruthy());
  it("reject 单价超过 4 位小数", () => {
    expect(() => pricingSchema.parse({ ...basePricing(), unitPrice: "0.12345" })).toThrow();
  });
  it("reject 单价负数", () => {
    expect(() => pricingSchema.parse({ ...basePricing(), unitPrice: "-1.00" })).toThrow();
  });
});

// ──────────── contract ────────────
describe("contractSchema", () => {
  it("accept PO", () => expect(contractSchema.parse(baseContract())).toBeTruthy());
  it("accept NDA", () => {
    expect(contractSchema.parse({ ...baseContract(), contractNo: "NDA-2026-000001", contractType: "NDA" })).toBeTruthy();
  });
  it("reject contractNo 格式错", () => {
    expect(() => contractSchema.parse({ ...baseContract(), contractNo: "PO-26-1" })).toThrow();
  });
  it("reject totalAmount 超过 2 位小数", () => {
    expect(() => contractSchema.parse({ ...baseContract(), totalAmount: "100.001" })).toThrow();
  });
  it("reject 非法 status", () => {
    expect(() => contractSchema.parse({ ...baseContract(), status: "cancelled" })).toThrow();
  });
});

describe("contractLineSchema", () => {
  const line = {
    id: "123e4567-e89b-12d3-a456-426614174010",
    contractId: "123e4567-e89b-12d3-a456-426614174004",
    lineNo: 1,
    materialId: "123e4567-e89b-12d3-a456-426614174001",
    quantity: "100.000",
    unitPrice: "0.1235",
    lineAmount: "12.35",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
  it("accept", () => expect(contractLineSchema.parse(line)).toBeTruthy());
  it("reject quantity 超过 3 位小数", () => {
    expect(() => contractLineSchema.parse({ ...line, quantity: "1.2345" })).toThrow();
  });
  it("reject 非正整数 lineNo", () => {
    expect(() => contractLineSchema.parse({ ...line, lineNo: 0 })).toThrow();
  });
});

// ──────────── auth ────────────
describe("registerSchema", () => {
  it("accept 标准注册", () => {
    expect(registerSchema.safeParse({
      username: "alice", password: "secure-pass-1", displayName: "Alice",
    }).success).toBe(true);
  });
  it("reject username 过短（<3）", () => {
    expect(() => registerSchema.parse({ username: "ab", password: "secure-pass-1" })).toThrow();
  });
  it("reject password 过短（<8）", () => {
    expect(() => registerSchema.parse({ username: "alice", password: "1234" })).toThrow();
  });
  it("reject username 过长（>32）", () => {
    expect(() => registerSchema.parse({ username: "a".repeat(33), password: "secure-pass-1" })).toThrow();
  });
  it("reject password 过长（>72）", () => {
    expect(() => registerSchema.parse({ username: "alice", password: "p".repeat(73) })).toThrow();
  });
});

describe("loginSchema", () => {
  it("accept", () => expect(loginSchema.safeParse({ username: "alice", password: "secure-pass-1" }).success).toBe(true));
  it("reject 缺 password", () => {
    expect(() => loginSchema.parse({ username: "alice" })).toThrow();
  });
});

// ──────────── api ────────────
describe("EApiErrorCode", () => {
  it("包含全部 7 种错误类别", () => {
    expect(Object.values(EApiErrorCode).sort()).toEqual([
      "auth", "conflict", "network", "notFound", "permission", "server", "validation",
    ]);
  });
});

// ──────────── contract-template ────────────
describe("CONTRACT_TEMPLATE_PLACEHOLDERS", () => {
  it("至少 10 个占位符", () => expect(CONTRACT_TEMPLATE_PLACEHOLDERS.length).toBeGreaterThanOrEqual(10));
  it("全部是 {{...}} 格式", () => {
    for (const p of CONTRACT_TEMPLATE_PLACEHOLDERS) {
      expect(p).toMatch(/^\{\{[\w.]+\}\}$/);
    }
  });
});

describe("extractPlaceholders", () => {
  it("提取多个", () => {
    expect(extractPlaceholders("{{supplier.name}} + {{contract.totalAmount}}")).toEqual([
      "supplier.name", "contract.totalAmount",
    ]);
  });
  it("去重", () => {
    expect(extractPlaceholders("{{x}} {{x}} {{y}}")).toEqual(["x", "y"]);
  });
  it("无占位符返回空", () => {
    expect(extractPlaceholders("hello world")).toEqual([]);
  });
});
