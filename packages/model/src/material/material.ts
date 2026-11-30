// src/material/material.ts · 物料模型
import { z } from "zod";
import { defineModel } from "@vibe-purchase/model-core";

export const material = defineModel({
  tableName: "material",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    {
      logicalName: "materialCode",
      zodSchema: z.string().max(50),
      column: { unique: true },
    },
    { logicalName: "name", zodSchema: z.string().max(200) },
    {
      logicalName: "categoryId",
      zodSchema: z.string().uuid(),
      column: { references: { table: "material_category", column: "id" } },
    },
    {
      logicalName: "spec",
      zodSchema: z.string().max(200).optional(),
    },
    { logicalName: "unit", zodSchema: z.string().max(20) },
    {
      logicalName: "status",
      zodSchema: z.enum(["draft", "active", "inactive"]),
    },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
    { logicalName: "updatedAt", zodSchema: z.string().datetime() },
  ],
  indexes: [
    { name: "idx_material_category", columns: ["category_id"] },
  ],
});
