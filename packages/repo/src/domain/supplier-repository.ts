// src/domain/supplier-repository.ts · findByCreditCode
import type { IResolvedModel } from "@vibe-purchase/model-core";
import type { IDbClient } from "@vibe-purchase/db-core";
import { fromRow } from "@vibe-purchase/model-core";
import { createModelRepository, type IModelRepository } from "../core/model-repository.js";

export interface ISupplierRepository extends IModelRepository<Record<string, unknown>> {
  findByCreditCode(creditCode: string): Promise<Record<string, unknown> | null>;
}

export function createSupplierRepository(
  supplierModel: IResolvedModel,
  client: IDbClient,
): ISupplierRepository {
  const base = createModelRepository({ model: supplierModel, client });

  async function findByCreditCode(creditCode: string): Promise<Record<string, unknown> | null> {
    const res = await client.selectOne(supplierModel.tableName, {
      field: "credit_code",
      op: "eq",
      value: creditCode,
    });
    if (!res.ok || !res.value) return null;
    return fromRow(supplierModel, res.value);
  }

  return { ...base, findByCreditCode };
}
