// src/domain/pricing-repository.ts · 同供应商+物料区间不重叠 + findEffective
import type { IResolvedModel } from "@vibe-purchase/model-core";
import type { IDbClient, IFilter } from "@vibe-purchase/db-core";
import { fromRow } from "@vibe-purchase/model-core";
import { createModelRepository, type IModelRepository } from "../core/model-repository.js";

export interface IPricingRepository extends IModelRepository<Record<string, unknown>> {
  create(data: Record<string, unknown>): Promise<Record<string, unknown>>;
  update(id: string, data: Record<string, unknown>): Promise<Record<string, unknown> | null>;
  findEffective(
    supplierId: string,
    materialId: string,
    date: string,
  ): Promise<Record<string, unknown> | null>;
}

export interface IPricingRepositoryParams {
  pricingModel: IResolvedModel;
  client: IDbClient;
}

/** [from, to) 左闭右开；to=null → +∞ */
function rangesOverlap(
  aFrom: string, aTo: string | null | undefined,
  bFrom: string, bTo: string | null | undefined,
): boolean {
  const INF = "9999-12-31";
  const aToFinal = (aTo ?? INF) as string;
  const bToFinal = (bTo ?? INF) as string;
  return aFrom < bToFinal && aToFinal > bFrom;
}

export function createPricingRepository(params: IPricingRepositoryParams): IPricingRepository {
  const { pricingModel, client } = params;
  const base = createModelRepository({ model: pricingModel, client });

  async function checkNoOverlap(
    supplierId: string,
    materialId: string,
    from: string,
    to: string | null | undefined,
    excludeId?: string,
  ): Promise<void> {
    const res = await client.select(pricingModel.tableName, {
      and: [
        { field: "supplier_id", op: "eq", value: supplierId },
        { field: "material_id", op: "eq", value: materialId },
      ],
    });
    if (!res.ok) return;
    for (const row of res.value.rows) {
      if (excludeId && row.id === excludeId) continue;
      const ef = row.effective_from as string;
      const et = (row.effective_to as string | null) ?? null;
      if (rangesOverlap(from, to, ef, et)) {
        throw Object.assign(
          new Error("同供应商+物料的定价区间不允许重叠"),
          { code: "conflict", status: 409 },
        );
      }
    }
  }

  async function create(data: Record<string, unknown>): Promise<Record<string, unknown>> {
    await checkNoOverlap(
      data.supplierId as string,
      data.materialId as string,
      data.effectiveFrom as string,
      (data.effectiveTo as string | null | undefined) ?? null,
    );
    return base.create(data);
  }

  async function update(id: string, data: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    const existing = await base.get(id);
    if (!existing) return null;

    const supplierId = (data.supplierId ?? existing.supplierId) as string;
    const materialId = (data.materialId ?? existing.materialId) as string;
    const from = (data.effectiveFrom ?? existing.effectiveFrom) as string;
    const to = ((data.effectiveTo ?? existing.effectiveTo) ?? null) as string | null;

    await checkNoOverlap(supplierId, materialId, from, to, id);
    return base.update(id, data);
  }

  async function findEffective(
    supplierId: string,
    materialId: string,
    date: string,
  ): Promise<Record<string, unknown> | null> {
    const res = await client.select(pricingModel.tableName, {
      and: [
        { field: "supplier_id", op: "eq", value: supplierId },
        { field: "material_id", op: "eq", value: materialId },
      ],
    });
    if (!res.ok) return null;

    const INF = "9999-12-31";
    const effectiveRows = res.value.rows.filter((r) => {
      const f = r.effective_from as string;
      const t = (r.effective_to as string | null) ?? INF;
      return f <= date && date < (t as string);
    });

    effectiveRows.sort((a, b) =>
      (b.effective_from as string).localeCompare(a.effective_from as string),
    );

    if (effectiveRows.length === 0) return null;
    return fromRow(pricingModel, effectiveRows[0]!);
  }

  return { ...base, create, update, findEffective };
}
