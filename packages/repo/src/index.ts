// src/index.ts · createRepositories 工厂
import { models } from "@vibe-purchase/model";
import { InMemoryClient } from "./testing/in-memory-client.js";
import { createModelRepository } from "./core/model-repository.js";
import { createContractRepository } from "./domain/contract-repository.js";
import { createPricingRepository } from "./domain/pricing-repository.js";
import { createSupplierRepository } from "./domain/supplier-repository.js";
import { createMaterialRepository } from "./domain/material-repository.js";

function findModel(tableName: string) {
  return models.find((m) => m.tableName === tableName)!;
}

export interface IRepositories {
  supplier: ReturnType<typeof createSupplierRepository>;
  materialCategory: ReturnType<typeof createModelRepository>;
  material: ReturnType<typeof createMaterialRepository>;
  pricing: ReturnType<typeof createPricingRepository>;
  contract: ReturnType<typeof createContractRepository>;
  contractItem: ReturnType<typeof createModelRepository>;
}

export function createRepositories(options?: {
  client?: InMemoryClient;
  registerTables?: boolean;
}): { client: InMemoryClient; repos: IRepositories } {
  const client = options?.client ?? new InMemoryClient();

  if (options?.registerTables !== false) registerAllTables(client);

  const supplierModel = findModel("supplier");
  const materialCategoryModel = findModel("material_category");
  const materialModel = findModel("material");
  const pricingModel = findModel("pricing");
  const contractModel = findModel("contract");
  const contractItemModel = findModel("contract_item");

  return {
    client,
    repos: {
      supplier: createSupplierRepository(supplierModel, client as unknown as import("@vibe-purchase/db-core").IDbClient),
      materialCategory: createModelRepository({ model: materialCategoryModel, client: client as unknown as import("@vibe-purchase/db-core").IDbClient }),
      material: createMaterialRepository(materialModel, client as unknown as import("@vibe-purchase/db-core").IDbClient),
      pricing: createPricingRepository({ pricingModel, client: client as unknown as import("@vibe-purchase/db-core").IDbClient }),
      contract: createContractRepository({ contractModel, contractItemModel, client: client as unknown as import("@vibe-purchase/db-core").IDbClient }),
      contractItem: createModelRepository({ model: contractItemModel, client: client as unknown as import("@vibe-purchase/db-core").IDbClient }),
    },
  };
}

export function registerAllTables(client: InMemoryClient) {
  for (const m of models) {
    const uniqueCols: string[] = [];
    const fks: Array<{ column: string; refTable: string; refColumn: string }> = [];
    for (const col of m.columnsByLogical.values()) {
      if (col.unique) uniqueCols.push(col.name);
      if (col.references) {
        fks.push({
          column: col.name,
          refTable: col.references.table,
          refColumn: col.references.column,
        });
      }
    }
    client.registerTable({
      tableName: m.tableName,
      primaryKey: m.primaryKey,
      uniqueColumns: uniqueCols,
      foreignKeys: fks,
    });
  }
}

export { InMemoryClient } from "./testing/in-memory-client.js";
export { createModelRepository, type IModelRepository } from "./core/model-repository.js";
export { createContractRepository, type IContractRepository } from "./domain/contract-repository.js";
export { createPricingRepository, type IPricingRepository } from "./domain/pricing-repository.js";
export { createSupplierRepository, type ISupplierRepository } from "./domain/supplier-repository.js";
export { createMaterialRepository } from "./domain/material-repository.js";
