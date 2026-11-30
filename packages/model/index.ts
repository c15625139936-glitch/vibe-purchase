// index.ts · model 包统一出口（只导出 entity，不导出 fixture）
export * from "./src/supplier/supplier.js";
export * from "./src/material-category/material-category.js";
export * from "./src/material/material.js";
export * from "./src/pricing/pricing.js";
export * from "./src/contract/contract.js";
export * from "./src/contract-item/contract-item.js";
export { models, SCHEMA_NAME } from "./registry.js";
export { createSchema, updateSchema, readSchema } from "@vibe-purchase/model-core";
