// src/supplier/supplier.ts · 供应商模型
import { z } from "zod";
import { defineModel } from "@vibe-purchase/model-core";

export const supplier = defineModel({
  tableName: "supplier",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    {
      logicalName: "supplierCode",
      zodSchema: z.string().regex(/^SUP\d{4,}$/).max(16),
      column: { unique: true },
    },
    {
      logicalName: "creditCode",
      zodSchema: z.string().max(18),
      column: { unique: true },
    },
    { logicalName: "name", zodSchema: z.string().max(100) },
    { logicalName: "grade", zodSchema: z.enum(["A", "B", "C", "D"]) },
    {
      logicalName: "status",
      zodSchema: z.enum(["draft", "active", "inactive", "blacklisted"]),
    },
    {
      logicalName: "createdAt",
      zodSchema: z.string().datetime(),
    },
    {
      logicalName: "updatedAt",
      zodSchema: z.string().datetime(),
    },
  ],
  indexes: [
    { name: "idx_supplier_status", columns: ["status"] },
    { name: "idx_supplier_grade", columns: ["grade"] },
  ],
});
