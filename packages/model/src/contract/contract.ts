// src/contract/contract.ts · 合同模型
import { z } from "zod";
import { defineModel } from "@vibe-purchase/model-core";

export const contract = defineModel({
  tableName: "contract",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    {
      logicalName: "contractNo",
      zodSchema: z.string().regex(/^(NDA|PO)-\d{4}-\d{6}$/),
      column: { unique: true },
    },
    {
      logicalName: "contractType",
      zodSchema: z.enum(["NDA", "PO"]),
    },
    {
      logicalName: "supplierId",
      zodSchema: z.string().uuid(),
      column: { references: { table: "supplier", column: "id" } },
    },
    { logicalName: "title", zodSchema: z.string().max(200) },
    {
      logicalName: "totalAmount",
      zodSchema: z.string().regex(/^\d+\.\d{2}$/),
    },
    {
      logicalName: "status",
      zodSchema: z.enum([
        "draft", "submitted", "effective", "archived", "rejected", "void",
      ]),
    },
    { logicalName: "signDate", zodSchema: z.string().date().optional() },
    { logicalName: "effectiveDate", zodSchema: z.string().date().optional() },
    { logicalName: "expiryDate", zodSchema: z.string().date().optional() },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
    { logicalName: "updatedAt", zodSchema: z.string().datetime() },
  ],
  indexes: [
    { name: "idx_contract_supplier", columns: ["supplier_id"] },
    { name: "idx_contract_type", columns: ["contract_type"] },
    {
      // 部分索引：PO 类型合同按 supplier 查
      name: "idx_contract_po_supplier",
      columns: ["supplier_id"],
      partialCondition: "contract_type = 'PO'",
    },
  ],
});
