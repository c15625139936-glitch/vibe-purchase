// repo.test.ts · 完整仓储层测试（基于 InMemoryClient）
import { describe, it, expect } from "vitest";
import { createRepositories } from "./index.js";

function uuid() { return crypto.randomUUID(); }

type R = Record<string, unknown>;

describe("repo · 基础 CRUD", () => {
  it("supplier create/get + unique 字段", async () => {
    const { repos } = createRepositories();
    const code = `SUP${Math.floor(Math.random() * 9000 + 1000)}`;
    const s = (await repos.supplier.create({
      supplierCode: code, name: "测试供应商",
      creditCode: "91110000MA0000000X", grade: "A", status: "active",
    })) as R;
    expect(s.supplierCode).toBe(code);
    expect(s.createdAt).toBeTruthy();

    const found = (await repos.supplier.get(s.id as string)) as R | null;
    expect(found?.id).toBe(s.id);

    const byCredit = (await repos.supplier.findByCreditCode("91110000MA0000000X")) as R | null;
    expect(byCredit?.id).toBe(s.id);
  });

  it("unique 字段冲突返回 409", async () => {
    const { repos } = createRepositories();
    const code = `SUP${Math.floor(Math.random() * 9000 + 1000)}`;
    const credit = "91110000MA0000000X";
    await repos.supplier.create({ supplierCode: code, name: "A", creditCode: credit, grade: "A", status: "active" });
    await expect(repos.supplier.create({ supplierCode: `SUP${Math.floor(Math.random() * 9000 + 1000)}`, name: "B", creditCode: credit, grade: "A", status: "active" }))
      .rejects.toMatchObject({ code: "conflict", status: 409 });
  });

  it("material create 需要 categoryId 外键存在", async () => {
    const { repos } = createRepositories();
    const cat = (await repos.materialCategory.create({ categoryCode: "CAT0001", name: "原材料", status: "active" })) as R;
    const m = (await repos.material.create({ categoryId: cat.id, materialCode: "MAT-001", name: "钢板", unit: "kg", status: "active" })) as R;
    expect(m.categoryId).toBe(cat.id);

    await expect(repos.material.create({ categoryId: uuid(), materialCode: "MAT-002", name: "x", unit: "kg", status: "active" }))
      .rejects.toMatchObject({ code: "validation", status: 400 });
  });

  it("list + count", async () => {
    const { repos } = createRepositories();
    await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" });
    await repos.supplier.create({ supplierCode: "SUP0002", name: "B", creditCode: "91A000000000000001", grade: "B", status: "active" });
    await repos.supplier.create({ supplierCode: "SUP0003", name: "C", creditCode: "91A000000000000002", grade: "C", status: "inactive" });

    const { items, total } = await repos.supplier.list({ field: "status", op: "eq", value: "active" });
    expect(total).toBe(2);
    expect(items.length).toBe(2);
  });

  it("主键不存在的 get/update 返回 null", async () => {
    const { repos } = createRepositories();
    expect(await repos.supplier.get(uuid())).toBeNull();
    expect(await repos.supplier.update(uuid(), { name: "x" })).toBeNull();
  });

  it("删除被引用时返回 403", async () => {
    const { repos } = createRepositories();
    const sup = (await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" })) as R;
    const cat = (await repos.materialCategory.create({ categoryCode: "CAT0001", name: "原材料", status: "active" })) as R;
    const mat = (await repos.material.create({ categoryId: cat.id, materialCode: "MAT-001", name: "钢板", unit: "kg", status: "active" })) as R;
    await repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "100.0000", effectiveFrom: "2026-01-01" });
    await expect(repos.material.remove(mat.id as string))
      .rejects.toMatchObject({ status: 403 });
  });
});

describe("repo · pricing 区间不重叠", () => {
  it("同供应商+物料不同日期间隔 OK", async () => {
    const { repos } = createRepositories();
    const sup = (await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" })) as R;
    const cat = (await repos.materialCategory.create({ categoryCode: "CAT0001", name: "x", status: "active" })) as R;
    const mat = (await repos.material.create({ categoryId: cat.id, materialCode: "M1", name: "x", unit: "kg", status: "active" })) as R;

    await repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "100.0000", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" });
    const r2 = (await repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "120.0000", effectiveFrom: "2026-07-01", effectiveTo: "2026-12-31" })) as R;
    expect(r2.id).toBeTruthy();
  });

  it("重叠返回 409", async () => {
    const { repos } = createRepositories();
    const sup = (await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" })) as R;
    const cat = (await repos.materialCategory.create({ categoryCode: "CAT0001", name: "x", status: "active" })) as R;
    const mat = (await repos.material.create({ categoryId: cat.id, materialCode: "M1", name: "x", unit: "kg", status: "active" })) as R;

    await repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "100.0000", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" });
    await expect(repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "150.0000", effectiveFrom: "2026-05-01", effectiveTo: "2026-08-31" }))
      .rejects.toMatchObject({ code: "conflict", status: 409 });
  });

  it("findEffective 返回正确的定价", async () => {
    const { repos } = createRepositories();
    const sup = (await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" })) as R;
    const cat = (await repos.materialCategory.create({ categoryCode: "CAT0001", name: "x", status: "active" })) as R;
    const mat = (await repos.material.create({ categoryId: cat.id, materialCode: "M1", name: "x", unit: "kg", status: "active" })) as R;

    await repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "100.0000", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" });
    await repos.pricing.create({ supplierId: sup.id, materialId: mat.id, unitPrice: "120.0000", effectiveFrom: "2026-07-01", effectiveTo: "2026-12-31" });

    const r1 = await repos.pricing.findEffective(sup.id as string, mat.id as string, "2026-03-15");
    expect((r1 as R | null)?.unitPrice).toBe("100.0000");
    const r2 = await repos.pricing.findEffective(sup.id as string, mat.id as string, "2026-09-01");
    expect((r2 as R | null)?.unitPrice).toBe("120.0000");
    const r3 = await repos.pricing.findEffective(sup.id as string, mat.id as string, "2027-01-01");
    expect(r3).toBeNull();
  });
});

describe("repo · contract submit + listWithItems", () => {
  it("draft→submitted OK；非 draft 提交 409", async () => {
    const { repos } = createRepositories();
    const sup = (await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" })) as R;
    const c = (await repos.contract.create({
      contractNo: "PO-2026-000001", contractType: "PO",
      supplierId: sup.id, title: "钢板采购合同", totalAmount: "1000.00", status: "draft",
    })) as R;
    const submitted = (await repos.contract.submit(c.id as string)) as R;
    expect(submitted.status).toBe("submitted");

    await expect(repos.contract.submit(c.id as string)).rejects.toMatchObject({ code: "conflict", status: 409 });
    await expect(repos.contract.submit(uuid())).rejects.toMatchObject({ code: "notFound", status: 404 });
  });

  it("listWithItems 自动拼装明细", async () => {
    const { repos } = createRepositories();
    const sup = (await repos.supplier.create({ supplierCode: "SUP0001", name: "A", creditCode: "91A000000000000000", grade: "A", status: "active" })) as R;
    const cat = (await repos.materialCategory.create({ categoryCode: "CAT0001", name: "x", status: "active" })) as R;
    const mat = (await repos.material.create({ categoryId: cat.id, materialCode: "M1", name: "钢板", unit: "kg", status: "active" })) as R;

    const c = (await repos.contract.create({
      contractNo: "PO-2026-000002", contractType: "PO",
      supplierId: sup.id, title: "钢板采购合同", totalAmount: "1000.00", status: "effective",
    })) as R;
    await repos.contractItem.create({
      contractId: c.id, lineNo: 1, materialId: mat.id,
      quantity: "100.000", unitPrice: "10.0000", amount: "1000.00",
    });

    const { items } = await repos.contract.listWithItems();
    const found = items.find((i) => i.id === c.id);
    expect(found?.items).toHaveLength(1);
    expect(found?.items[0]?.lineNo).toBe(1);

    const got = await repos.contract.getWithItems(c.id as string);
    expect(got?.items).toHaveLength(1);
  });
});
