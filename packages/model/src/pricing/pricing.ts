// src/pricing/pricing.ts · 定价模型
import { z } from "zod";
import { defineModel } from "@vibe-purchase/model-core";

export const pricing = defineModel({
  tableName: "pricing",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    {
      logicalName: "supplierId",
      zodSchema: z.string().uuid(),
      column: { references: { table: "supplier", column: "id" } },
    },
    {
      logicalName: "materialId",
      zodSchema: z.string().uuid(),
      column: { references: { table: "material", column: "id" } },
    },
    {
      // 单价 regex：整数部分 1-8 位 + 小数点 + 4 位小数
      logicalName: "unitPrice",
      zodSchema: z.string().regex(/^\d{1,8}\.\d{4}$/),
    },
    { logicalName: "effectiveFrom", zodSchema: z.string().date() },
    { logicalName: "effectiveTo", zodSchema: z.string().date().optional() },
    { logicalName: "remark", zodSchema: z.string().max(500).optional() },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
    { logicalName: "updatedAt", zodSchema: z.string().datetime() },
  ],
  indexes: [
    { name: "idx_pricing_supplier", columns: ["supplier_id"] },
    { name: "idx_pricing_material", columns: ["material_id"] },
  ],
});
