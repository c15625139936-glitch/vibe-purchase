// src/contract-item/contract-item.ts · 合同明细模型
import { z } from "zod";
import { defineModel } from "@vibe-purchase/model-core";

export const contractItem = defineModel({
  tableName: "contract_item",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    {
      logicalName: "contractId",
      zodSchema: z.string().uuid(),
      column: { references: { table: "contract", column: "id" } },
    },
    {
      logicalName: "lineNo",
      zodSchema: z.number().int().positive(),
    },
    {
      logicalName: "materialId",
      zodSchema: z.string().uuid(),
      column: { references: { table: "material", column: "id" } },
    },
    {
      // 数量 3 位小数
      logicalName: "quantity",
      zodSchema: z.string().regex(/^\d+(\.\d{1,3})?$/),
    },
    {
      // 单价 4 位小数
      logicalName: "unitPrice",
      zodSchema: z.string().regex(/^\d+(\.\d{1,4})?$/),
    },
    {
      // 行金额 2 位小数
      logicalName: "amount",
      zodSchema: z.string().regex(/^\d+\.\d{2}$/),
    },
    { logicalName: "remark", zodSchema: z.string().max(500).optional() },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
    { logicalName: "updatedAt", zodSchema: z.string().datetime() },
  ],
  indexes: [
    {
      // 复合唯一索引：合同内行号不能重复
      name: "idx_contract_item_contract_line",
      columns: ["contract_id", "line_no"],
      unique: true,
    },
    { name: "idx_contract_item_material", columns: ["material_id"] },
  ],
});
