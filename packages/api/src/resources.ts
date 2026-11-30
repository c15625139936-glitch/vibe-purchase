// resources.ts · 显式注册六套 resource + contract submit/export override
import { createResourceRegistry, type IResourceDef, type IResourcePolicy } from "./core/resource.js";

const WRITABLE_FIELDS = (supplier: boolean) => {
  // 每个 resource 的 writable 字段（去掉 id/createdAt/updatedAt）
  // 实际可以直接给空数组让 repo 自己按 createSchema 过滤；这里给明确白名单
  if (supplier) return ["supplierCode", "creditCode", "name", "grade", "status"];
  return [];
};

const READONLY_ACTIONS: IResourcePolicy = {
  actions: ["list", "get"] as const,
  maxLimit: 100,
  writable: [],
  readable: [],
};

const FULL_ACTIONS: IResourcePolicy = {
  actions: ["list", "get", "create", "update", "remove"] as const,
  maxLimit: 100,
  writable: [],
  readable: [],
};

const SUPPLIER: IResourceDef = {
  name: "suppliers",
  tableName: "supplier",
  policy: { ...FULL_ACTIONS, searchFields: ["supplierCode", "name", "creditCode"] },
};

const MATERIAL_CATEGORIES: IResourceDef = {
  name: "material-categories",
  tableName: "material_category",
  policy: FULL_ACTIONS,
};

const MATERIALS: IResourceDef = {
  name: "materials",
  tableName: "material",
  policy: FULL_ACTIONS,
};

const PRICING: IResourceDef = {
  name: "pricing",
  tableName: "pricing",
  policy: FULL_ACTIONS,
};

const CONTRACTS: IResourceDef = {
  name: "contracts",
  tableName: "contract",
  policy: { ...FULL_ACTIONS, customActions: ["submit", "export"], searchFields: ["contractNo", "name"] },
};

const CONTRACT_ITEMS_READONLY: IResourceDef = {
  name: "contract-items",
  tableName: "contract_item",
  policy: READONLY_ACTIONS,
};

/** 一次性注册所有 resource */
export function registerAllResources() {
  const reg = createResourceRegistry();
  reg.register(SUPPLIER);
  reg.register(MATERIAL_CATEGORIES);
  reg.register(MATERIALS);
  reg.register(PRICING);
  reg.register(CONTRACTS);
  reg.register(CONTRACT_ITEMS_READONLY);
  return reg;
}

// 方便 openapi.ts 访问
export const RESOURCE_DEFS = {
  SUPPLIER, MATERIAL_CATEGORIES, MATERIALS, PRICING, CONTRACTS, CONTRACT_ITEMS_READONLY,
};
