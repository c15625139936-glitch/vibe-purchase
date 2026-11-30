// db-core.test.ts · query-plan / client 错误分类 / DDL / migration / index-coverage
import { describe, it, expect } from "vitest";
import { z } from "zod";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import { defineModel } from "@vibe-purchase/model-core";
import {
  planQuery,
  MAX_PAGE_SIZE,
  fromModelSpec,
  generateSchemaDDL,
  classifyPgError,
  diffSnapshots,
  DestructiveChangeError,
  assertIndexCoverage,
} from "./index.js";

// ──────────── 测试用 model spec ────────────
const supplierSpec: IResolvedModel = defineModel({
  tableName: "supplier",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    { logicalName: "supplierCode", zodSchema: z.string().regex(/^SUP\d{4}$/).max(16), column: { unique: true } },
    { logicalName: "creditCode", zodSchema: z.string().max(18), column: { unique: true } },
    { logicalName: "name", zodSchema: z.string().max(100) },
    { logicalName: "grade", zodSchema: z.enum(["A", "B", "C", "D"]), column: { type: "varchar", length: 1 } },
    { logicalName: "status", zodSchema: z.enum(["draft", "active", "inactive", "blacklisted"]) },
    { logicalName: "creditLimit", zodSchema: z.number().int(), column: { type: "numeric", precision: 18, scale: 4 } },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
  ],
  indexes: [
    { name: "idx_supplier_status", columns: ["status"] },
    { name: "idx_supplier_grade", columns: ["grade"] },
  ],
});

const contractSpec: IResolvedModel = defineModel({
  tableName: "contract",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    { logicalName: "contractNo", zodSchema: z.string().regex(/^(NDA|PO)-\d{4}-\d{6}$/), column: { unique: true } },
    { logicalName: "contractType", zodSchema: z.enum(["NDA", "PO"]) },
    { logicalName: "supplierId", zodSchema: z.string().uuid(), column: { references: { table: "supplier", column: "id" } } },
    { logicalName: "totalAmount", zodSchema: z.string().regex(/^\d+\.\d{2}$/), column: { type: "numeric", precision: 16, scale: 2 } },
  ],
  indexes: [
    { name: "idx_contract_supplier", columns: ["supplier_id"] },
    { name: "idx_contract_po_supplier", columns: ["supplier_id"], partialCondition: "contract_type = 'PO'" },
  ],
});

// ══════════════════════════════════════════════════════
// query-plan
// ══════════════════════════════════════════════════════
describe("planQuery", () => {
  it("pageSize 超限 → MAX_PAGE_SIZE", () => {
    const p = planQuery({ pageSize: 9999 });
    expect(p.limit).toBe(MAX_PAGE_SIZE);
  });
  it("负数 page → 修正为 1", () => {
    const p = planQuery({ page: -5 });
    expect(p.offset).toBe(0);
  });
  it("负数 pageSize → 修正为 1", () => {
    const p = planQuery({ pageSize: -1 });
    expect(p.limit).toBe(1);
  });
  it("全默认值", () => {
    const p = planQuery({});
    expect(p.sortBy).toBe("");
    expect(p.sortOrder).toBe("asc");
    expect(p.limit).toBe(20);
    expect(p.offset).toBe(0);
    expect(p.filterNormalized).toBeNull();
  });
  it("offset 正确计算 (page=3, pageSize=20)", () => {
    const p = planQuery({ page: 3, pageSize: 20 });
    expect(p.offset).toBe(40);
  });
  it("sortOrder desc 保留", () => {
    const p = planQuery({ sortOrder: "desc" });
    expect(p.sortOrder).toBe("desc");
  });
  it("filter 直接透传", () => {
    const f = { field: "status", op: "eq" as const, value: "active" };
    const p = planQuery({ filter: f });
    expect(p.filterNormalized).toBe(f);
  });
});

// ══════════════════════════════════════════════════════
// classifyPgError
// ══════════════════════════════════════════════════════
describe("classifyPgError", () => {
  it("23505 → conflict（唯一/外键冲突）", () => {
    const e = classifyPgError({ code: "23505", message: "duplicate key" });
    expect(e.code).toBe("conflict");
  });
  it("23503 → conflict（外键引用）", () => {
    const e = classifyPgError({ code: "23503", message: "foreign key constraint fails" });
    expect(e.code).toBe("conflict");
  });
  it("23502 → validation（NOT NULL）", () => {
    const e = classifyPgError({ code: "23502", message: "not-null constraint" });
    expect(e.code).toBe("validation");
  });
  it("42501 → permission", () => {
    const e = classifyPgError({ code: "42501", message: "permission denied" });
    expect(e.code).toBe("permission");
  });
  it("42P01 → notFound（表不存在）", () => {
    const e = classifyPgError({ code: "42P01", message: "relation does not exist" });
    expect(e.code).toBe("notFound");
  });
  it("未知错误码 → server", () => {
    const e = classifyPgError({ code: "XXXXX", message: "weird" });
    expect(e.code).toBe("server");
  });
});

// ══════════════════════════════════════════════════════
// DDL 生成
// ══════════════════════════════════════════════════════
describe("generateSchemaDDL", () => {
  it("CREATE TABLE 基本结构：表名双引号、NOT NULL、UNIQUE", () => {
    const tables = [fromModelSpec(supplierSpec)];
    const ddl = generateSchemaDDL(tables);
    expect(ddl[0]).toContain('CREATE TABLE "supplier"');
    expect(ddl[0]).toContain('PRIMARY KEY ("id")');
    expect(ddl[0]).toContain('"supplier_code"');
    expect(ddl[0]).toContain('UNIQUE');
  });
  it("numeric(18,4) 精度正确传递", () => {
    const tables = [fromModelSpec(supplierSpec)];
    const ddl = generateSchemaDDL(tables);
    expect(ddl[0]).toContain('credit_limit');
    expect(ddl[0]).toContain("numeric(18,4)");
  });
  it("外键约束", () => {
    const tables = [fromModelSpec(contractSpec)];
    const ddl = generateSchemaDDL(tables);
    expect(ddl[0]).toContain('FOREIGN KEY ("supplier_id") REFERENCES "supplier"("id")');
  });
  it("部分索引带 WHERE 子句", () => {
    const tables = [fromModelSpec(contractSpec)];
    const ddl = generateSchemaDDL(tables);
    const partialIdx = ddl.find((s) => s.includes("idx_contract_po_supplier"));
    expect(partialIdx).toBeDefined();
    expect(partialIdx).toContain("WHERE contract_type = 'PO'");
  });
  it("CREATE INDEX 单列 + 部分索引各生成一行", () => {
    const tables = [fromModelSpec(contractSpec)];
    const ddl = generateSchemaDDL(tables);
    const idxLines = ddl.filter((s) => s.startsWith("CREATE"));
    expect(idxLines.length).toBeGreaterThanOrEqual(2);
  });
});

// ══════════════════════════════════════════════════════
// migration diff
// ══════════════════════════════════════════════════════
describe("diffSnapshots", () => {
  it("新增表 → 进入 addTables", () => {
    const before = { tables: {} };
    const after = { tables: { supplier: fromModelSpec(supplierSpec) } };
    const r = diffSnapshots(before, after);
    expect(r.addTables.length).toBe(1);
    expect(r.addTables[0]?.tableName).toBe("supplier");
  });
  it("新增列 → 进入 addColumns", () => {
    const colsBefore = fromModelSpec(supplierSpec).columns.filter((c) => c.name !== "credit_limit");
    const before = { tables: { supplier: { ...fromModelSpec(supplierSpec), columns: colsBefore } } };
    const after = { tables: { supplier: fromModelSpec(supplierSpec) } };
    const r = diffSnapshots(before, after);
    expect(r.addColumns.length).toBe(1);
    expect(r.addColumns[0]?.column.name).toBe("credit_limit");
  });
  it("删表 → 抛 DestructiveChangeError", () => {
    const before = { tables: { supplier: fromModelSpec(supplierSpec) } };
    const after = { tables: {} };
    expect(() => diffSnapshots(before, after)).toThrow(DestructiveChangeError);
    try { diffSnapshots(before, after); } catch (e) {
      const de = e as DestructiveChangeError;
      expect(de.changes[0]?.kind).toBe("dropTable");
      expect(de.changes[0]?.table).toBe("supplier");
    }
  });
  it("改类型 → 抛 DestructiveChangeError", () => {
    const before = { tables: { supplier: fromModelSpec(supplierSpec) } };
    const after = { tables: {
      supplier: {
        ...fromModelSpec(supplierSpec),
        columns: fromModelSpec(supplierSpec).columns.map((c) =>
          c.name === "name" ? { ...c, type: "varchar(10)" } : c,
        ),
      },
    } };
    expect(() => diffSnapshots(before, after)).toThrow(DestructiveChangeError);
  });
  it("删列 → 抛 DestructiveChangeError", () => {
    const colsBefore = fromModelSpec(supplierSpec).columns;
    const colsAfter = colsBefore.filter((c) => c.name !== "credit_code");
    const before = { tables: { supplier: { ...fromModelSpec(supplierSpec), columns: colsBefore } } };
    const after = { tables: { supplier: { ...fromModelSpec(supplierSpec), columns: colsAfter } } };
    expect(() => diffSnapshots(before, after)).toThrow(DestructiveChangeError);
    try { diffSnapshots(before, after); } catch (e) {
      const de = e as DestructiveChangeError;
      expect(de.changes[0]?.kind).toBe("dropColumn");
      expect(de.changes[0]?.column).toBe("credit_code");
    }
  });
  it("同一张表 schema 完全相同 → 空计划，无抛错", () => {
    const before = { tables: { supplier: fromModelSpec(supplierSpec) } };
    const after = { tables: { supplier: fromModelSpec(supplierSpec) } };
    const r = diffSnapshots(before, after);
    expect(r.addTables).toHaveLength(0);
    expect(r.addColumns).toHaveLength(0);
    expect(r.addIndexes).toHaveLength(0);
  });
});

// ══════════════════════════════════════════════════════
// index-coverage
// ══════════════════════════════════════════════════════
describe("assertIndexCoverage", () => {
  const indexes = [
    { name: "idx_supplier_status", columns: ["status"] },
    { name: "idx_supplier_grade", columns: ["grade"] },
    { name: "idx_contract_po_supplier", columns: ["supplier_id"], partialCondition: "contract_type = 'PO'" },
  ];

  it("单列精确命中 → covered", () => {
    const r = assertIndexCoverage({ field: "status", op: "eq", value: "active" }, indexes);
    expect(r.covered).toContain("status");
    expect(r.missing).toHaveLength(0);
  });

  it("嵌套 and 中的多字段，各被不同索引命中", () => {
    const r = assertIndexCoverage({
      and: [
        { field: "status", op: "eq", value: "active" },
        { field: "grade", op: "eq", value: "A" },
      ],
    }, indexes);
    expect(r.covered).toContain("status");
    expect(r.covered).toContain("grade");
  });

  it("部分索引匹配 → partialHit", () => {
    // partialCondition = "contract_type = 'PO'" 包含 contract_type 字段，触发 partialHit
    // 注意：contract_type 不是任何索引的最左前缀，所以 covered 不会命中它
    const r = assertIndexCoverage(
      { field: "contract_type", op: "eq", value: "PO" },
      indexes,
    );
    expect(r.partialHit).toBe("idx_contract_po_supplier");
  });

  it("完全没覆盖的字段 → missing 列表", () => {
    const r = assertIndexCoverage(
      { field: "name", op: "eq", value: "A" },
      indexes,
    );
    expect(r.missing).toContain("name");
  });

  it("忽略未在 indexes 里的索引", () => {
    const r = assertIndexCoverage(
      { field: "status", op: "eq", value: "active" },
      indexes,
      { ignoredIndexes: ["idx_supplier_status"] },
    );
    expect(r.covered).not.toContain("status");
  });

  it("filter 为 undefined → 空结果", () => {
    const r = assertIndexCoverage(undefined, indexes);
    expect(r.covered).toHaveLength(0);
    expect(r.missing).toHaveLength(0);
  });
});
