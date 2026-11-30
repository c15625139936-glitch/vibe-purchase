// registry.ts · 汇总六张表 + 外键拓扑排序
import { ModelRegistry } from "@vibe-purchase/model-core";
import { supplier } from "./src/supplier/supplier.js";
import { materialCategory } from "./src/material-category/material-category.js";
import { material } from "./src/material/material.js";
import { pricing } from "./src/pricing/pricing.js";
import { contract } from "./src/contract/contract.js";
import { contractItem } from "./src/contract-item/contract-item.js";

/** schema 名 —— 后续建表 / 权限控制 / 审计日志用 */
export const SCHEMA_NAME = "vibe_purchase";

const reg = new ModelRegistry();
reg.register(supplier);
reg.register(materialCategory);
reg.register(material);
reg.register(pricing);
reg.register(contract);
reg.register(contractItem);

/** 按外键拓扑排序：被依赖的先返回，方便 CREATE TABLE 顺序 */
export const models = reg.sortedByFk();
