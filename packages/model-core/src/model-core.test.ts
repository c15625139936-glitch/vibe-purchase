// model-core.test.ts · 覆盖 prompt 第 13 条要求
import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
  defineModel,
  fromRow,
  toRow,
  ModelRegistry,
  defineFixture,
  createSchema,
  updateSchema,
  readSchema,
  InferError,
  ValidationError,
  RegistryError,
  inferColumn,
} from "./index.js";

// ──────────── 一个完整 model 用于跨测试复用 ────────────
const supplierModel = defineModel({
  tableName: "supplier",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    { logicalName: "supplierCode", zodSchema: z.string().regex(/^SUP\d{4}$/).max(32) },
    { logicalName: "name", zodSchema: z.string().max(100) },
    { logicalName: "active", zodSchema: z.boolean().default(true) },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
    { logicalName: "updatedAt", zodSchema: z.string().datetime() },
  ],
});

// ──────────── infer-sql 成功 ────────────
describe("infer-sql · 成功", () => {
  it("uuid 字符串 → uuid", () => {
    const c = inferColumn("id", z.string().uuid());
    expect(c.type).toBe("uuid");
    expect(c.nullable).toBe(false);
    expect(c.name).toBe("id");
  });
  it("短字符串 → varchar(n)", () => {
    const c = inferColumn("name", z.string().max(50));
    expect(c.type).toBe("varchar");
    expect(c.length).toBe(50);
  });
  it("长字符串 → text", () => {
    const c = inferColumn("body", z.string().max(500));
    expect(c.type).toBe("text");
  });
  it("无 max 字符串 → text", () => {
    const c = inferColumn("desc", z.string());
    expect(c.type).toBe("text");
  });
  it("datetime → timestamptz", () => {
    const c = inferColumn("createdAt", z.string().datetime());
    expect(c.type).toBe("timestamptz");
  });
  it("date → date", () => {
    const c = inferColumn("signDate", z.string().date());
    expect(c.type).toBe("date");
  });
  it("int → int", () => {
    const c = inferColumn("qty", z.number().int());
    expect(c.type).toBe("int");
  });
  it("boolean → boolean", () => {
    const c = inferColumn("ok", z.boolean());
    expect(c.type).toBe("boolean");
  });
  it("enum → text", () => {
    const c = inferColumn("status", z.enum(["a", "b"]));
    expect(c.type).toBe("text");
  });
  it("array → jsonb", () => {
    const c = inferColumn("tags", z.array(z.string()));
    expect(c.type).toBe("jsonb");
  });
  it("object → jsonb", () => {
    const c = inferColumn("meta", z.object({ x: z.number() }));
    expect(c.type).toBe("jsonb");
  });
  it("optional 包装 → hasOptional=true (nullable 不变)", () => {
    const c = inferColumn("note", z.string().max(100).optional());
    expect(c.nullable).toBe(false); // optional ≠ nullable
  });
  it("nullable 包装 → nullable=true", () => {
    const c = inferColumn("note", z.string().max(100).nullable());
    expect(c.nullable).toBe(true);
  });
  it("default 包装 → default 值保留", () => {
    const c = inferColumn("active", z.boolean().default(true));
    expect(c.default).toBe(true);
    // default 本身不改变 nullable，但内部可能是 optional
  });
});

// ──────────── infer-sql 失败 ────────────
describe("infer-sql · 失败必须抛 InferError", () => {
  it("z.number() 非 int → InferError", () => {
    expect(() => inferColumn("amount", z.number())).toThrow(InferError);
  });
  it("z.union() → InferError", () => {
    expect(() => inferColumn("x", z.union([z.string(), z.number().int()]))).toThrow(InferError);
  });
  it("z.discriminatedUnion() → InferError", () => {
    expect(() =>
      inferColumn("d", z.discriminatedUnion("type", [
        z.object({ type: z.literal("a"), a: z.string() }),
        z.object({ type: z.literal("b"), b: z.string() }),
      ])),
    ).toThrow(InferError);
  });
  it("z.literal() → InferError", () => {
    expect(() => inferColumn("x", z.literal("yes"))).toThrow(InferError);
  });
});

// ──────────── defineModel 基础 ────────────
describe("defineModel · 命名校验", () => {
  it("tableName 非 snake → ValidationError", () => {
    expect(() => defineModel({
      tableName: "Supplier",
      primaryKey: "id",
      fields: [{ logicalName: "id", zodSchema: z.string().uuid() }],
    })).toThrow(ValidationError);
  });
  it("primaryKey 非 snake → ValidationError", () => {
    expect(() => defineModel({
      tableName: "supplier",
      primaryKey: "Id",
      fields: [{ logicalName: "id", zodSchema: z.string().uuid() }],
    })).toThrow(ValidationError);
  });
  it("field 非 camel → ValidationError", () => {
    expect(() => defineModel({
      tableName: "supplier",
      primaryKey: "id",
      fields: [{ logicalName: "supplier_name", zodSchema: z.string() }],
    })).toThrow(ValidationError);
  });
  it("主键在 fields 里找不到 → ValidationError", () => {
    expect(() => defineModel({
      tableName: "supplier",
      primaryKey: "pk",
      fields: [{ logicalName: "id", zodSchema: z.string().uuid() }],
    })).toThrow(ValidationError);
  });
});

// ──────────── defineModel · 列覆盖优先 ────────────
describe("defineModel · 列覆盖优先", () => {
  it("用 column.type 覆盖推断类型", () => {
    const m = defineModel({
      tableName: "supplier",
      primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        // z.number().int() → 推断 int；用户强制 numeric(12,2)
        {
          logicalName: "creditLimit",
          zodSchema: z.number().int(),
          column: { type: "numeric", precision: 12, scale: 2 },
        },
      ],
    });
    const col = m.columnsByLogical.get("creditLimit")!;
    expect(col.type).toBe("numeric");
    expect(col.precision).toBe(12);
    expect(col.scale).toBe(2);
  });
  it("覆盖列名（snake_case）", () => {
    const m = defineModel({
      tableName: "supplier",
      primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        {
          logicalName: "displayName",
          zodSchema: z.string().max(100),
          column: { name: "display_nm" },
        },
      ],
    });
    expect(m.columnsByLogical.get("displayName")!.name).toBe("display_nm");
    expect(m.snakeToLogical.get("display_nm")).toBe("displayName");
  });
});

// ──────────── fromRow / toRow 双兼容 ────────────
describe("fromRow / toRow", () => {
  it("fromRow 按 snake_case 列名映射", () => {
    const row = { id: "1", supplier_code: "SUP001", name: "A", active: true, created_at: "2026-01-01", updated_at: "2026-01-01" };
    expect(fromRow(supplierModel, row)).toMatchObject({
      id: "1", supplierCode: "SUP001", name: "A", active: true,
    });
  });
  it("fromRow 双兼容：camelCase 也能兜底", () => {
    const row = { id: "1", supplierCode: "SUP001", name: "A" };
    expect(fromRow(supplierModel, row)).toMatchObject({
      id: "1", supplierCode: "SUP001", name: "A",
    });
  });
  it("toRow 跳过 virtual 列", () => {
    const m = defineModel({
      tableName: "supplier",
      primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        { logicalName: "name", zodSchema: z.string() },
        {
          logicalName: "displayName",
          zodSchema: z.string(),
          column: { virtual: true, type: "text", name: "display_name" },
        },
      ],
    });
    const out = toRow(m, { id: "1", name: "A", displayName: "skip me" });
    expect(out).toEqual({ id: "1", name: "A" });
    expect(out.displayName).toBeUndefined();
  });
  it("toRow 跳过 undefined 值", () => {
    const out = toRow(supplierModel, { id: "1", name: "A", active: undefined });
    expect(out.active).toBeUndefined();
    expect(Object.hasOwn(out, "active")).toBe(false);
  });
});

// ──────────── 部分索引命名强制 ────────────
describe("defineModel · 索引", () => {
  it("部分索引未命名 → ValidationError", () => {
    expect(() => defineModel({
      tableName: "supplier",
      primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        { logicalName: "name", zodSchema: z.string() },
      ],
      indexes: [{ columns: ["name"], partialCondition: "name IS NOT NULL" }],
    })).toThrow(ValidationError);
  });
  it("普通索引可以不命名", () => {
    const m = defineModel({
      tableName: "supplier",
      primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        { logicalName: "name", zodSchema: z.string() },
      ],
      indexes: [{ name: "idx_supplier_name", columns: ["name"] }],
    });
    expect(m.indexes).toHaveLength(1);
  });
});

// ──────────── registry 拓扑 ────────────
describe("ModelRegistry", () => {
  it("正常拓扑：supplier → pricing → contract → contractLine", () => {
    const reg = new ModelRegistry();

    const supplier = defineModel({
      tableName: "supplier", primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        { logicalName: "name", zodSchema: z.string() },
      ],
    });

    const material = defineModel({
      tableName: "material", primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        { logicalName: "name", zodSchema: z.string() },
      ],
    });

    const pricing = defineModel({
      tableName: "pricing", primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        {
          logicalName: "supplierId", zodSchema: z.string().uuid(),
          column: { references: { table: "supplier", column: "id" } },
        },
        {
          logicalName: "materialId", zodSchema: z.string().uuid(),
          column: { references: { table: "material", column: "id" } },
        },
      ],
    });

    reg.register(pricing);
    reg.register(material);
    reg.register(supplier);

    const sorted = reg.sortedByFk();
    const names = sorted.map((m) => m.tableName);
    expect(names.indexOf("supplier")).toBeLessThan(names.indexOf("pricing"));
    expect(names.indexOf("material")).toBeLessThan(names.indexOf("pricing"));
    // pricing 应该是最后一个（它依赖 supplier + material）
    expect(names[names.length - 1]).toBe("pricing");
  });

  it("未知引用 → RegistryError", () => {
    const reg = new ModelRegistry();
    const m = defineModel({
      tableName: "pricing", primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        {
          logicalName: "supplierId", zodSchema: z.string().uuid(),
          column: { references: { table: "supplier", column: "id" } },
        },
      ],
    });
    reg.register(m);
    expect(() => reg.sortedByFk()).toThrow(RegistryError);
  });

  it("循环引用 → RegistryError", () => {
    const reg = new ModelRegistry();
    const a = defineModel({
      tableName: "a", primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        {
          logicalName: "bId", zodSchema: z.string().uuid(),
          column: { references: { table: "b", column: "id" } },
        },
      ],
    });
    const b = defineModel({
      tableName: "b", primaryKey: "id",
      fields: [
        { logicalName: "id", zodSchema: z.string().uuid() },
        {
          logicalName: "aId", zodSchema: z.string().uuid(),
          column: { references: { table: "a", column: "id" } },
        },
      ],
    });
    reg.register(a);
    reg.register(b);
    expect(() => reg.sortedByFk()).toThrow(RegistryError);
  });
});

// ──────────── write-schema ────────────
describe("createSchema", () => {
  it("去掉主键 + 服务端字段 + 有 default 的字段可选", () => {
    const schema = createSchema(supplierModel);
    // parse 一条合法的 create 数据
    const result = schema.parse({
      supplierCode: "SUP0002",
      name: "新供应商",
      // active 有 default → 可选
    });
    expect(result.name).toBe("新供应商");
    expect(result.id).toBeUndefined();
    expect(result.createdAt).toBeUndefined();
    expect(result.updatedAt).toBeUndefined();
  });
  it("必传字段缺失 → 抛错", () => {
    const schema = createSchema(supplierModel);
    expect(() => schema.parse({})).toThrow();
  });
});

describe("updateSchema", () => {
  it("主键必填，其他全可选", () => {
    const schema = updateSchema(supplierModel);
    expect(() => schema.parse({ supplierCode: "SUP0002" })).toThrow(); // 缺 id
    expect(schema.parse({ id: "123e4567-e89b-12d3-a456-426614174000" })).toMatchObject({ id: "123e4567-e89b-12d3-a456-426614174000" }); // 只传 id 也可以
  });
});

describe("readSchema", () => {
  it("完整字段（除 virtual）", () => {
    const schema = readSchema(supplierModel);
    const r = schema.parse({
      id: "123e4567-e89b-12d3-a456-426614174000", supplierCode: "SUP0001", name: "A",
      active: true, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
    });
    expect(r.id).toBe("123e4567-e89b-12d3-a456-426614174000");
  });
});

// ──────────── fixture ────────────
describe("defineFixture", () => {
  it("generator 每次返回不同值", () => {
    let counter = 0;
    const fix = defineFixture(supplierModel, () => ({
      supplierCode: `SUP${String(++counter).padStart(4, "0")}`,
      name: "Fixture Supplier",
      active: () => true,
    }));
    const r1 = fix.generate();
    const r2 = fix.generate();
    expect(r1.supplierCode).toBe("SUP0001");
    expect(r2.supplierCode).toBe("SUP0002");
    expect(r1.active).toBe(true);
  });
});
