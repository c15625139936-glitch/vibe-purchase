// procurement-hooks.ts · 六套业务 entity hooks 的装配
// 用法：const { supplierHooks, materialHooks, ... } = createProcurementHooks(http)
import type { IHttpClient } from "@vibe-purchase/request";
import { supplier } from "@vibe-purchase/model";
import { materialCategory } from "@vibe-purchase/model";
import { material } from "@vibe-purchase/model";
import { pricing } from "@vibe-purchase/model";
import { contract } from "@vibe-purchase/model";
import { contractItem } from "@vibe-purchase/model";
import { createEntityHooks } from "./create-entity-hooks.js";
import type { IUseListReturn, IUseDetailReturn, IUseMutateReturn } from "./create-entity-hooks.js";

export interface IEntityHooksBundle<T extends Record<string, unknown>> {
  keys: { resource: string; listPrefix: string; detailPrefix: string };
  writeSchema: { create: import("zod").ZodObject<Record<string, import("zod").ZodTypeAny>>; update: import("zod").ZodObject<Record<string, import("zod").ZodTypeAny>> };
  useList: (params?: Record<string, unknown>) => IUseListReturn<T>;
  useDetail: (id: string | undefined) => IUseDetailReturn<T>;
  useCreate: () => IUseMutateReturn<T>;
  useUpdate: (id?: string) => IUseMutateReturn<T>;
  useRemove: () => IUseMutateReturn<void>;
}

export interface IProcurementHooks {
  supplierHooks: IEntityHooksBundle<Record<string, unknown>>;
  materialCategoryHooks: IEntityHooksBundle<Record<string, unknown>>;
  materialHooks: IEntityHooksBundle<Record<string, unknown>>;
  pricingHooks: IEntityHooksBundle<Record<string, unknown>>;
  contractHooks: IEntityHooksBundle<Record<string, unknown>>;
  contractItemHooks: IEntityHooksBundle<Record<string, unknown>>;
}

/**
 * 一次性装配六套 procurement entity hooks。
 * 调用点：ProcurementHooksProvider 内部
 */
export function createProcurementHooks(http: IHttpClient): IProcurementHooks {
  return {
    supplierHooks: createEntityHooks(supplier, http),
    materialCategoryHooks: createEntityHooks(materialCategory, http),
    materialHooks: createEntityHooks(material, http),
    pricingHooks: createEntityHooks(pricing, http),
    contractHooks: createEntityHooks(contract, http),
    contractItemHooks: createEntityHooks(contractItem, http),
  };
}
