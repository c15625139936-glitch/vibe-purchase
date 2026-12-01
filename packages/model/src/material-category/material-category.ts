// src/material-category/material-category.ts · 物料品类模型（自引用 parentId）
import { z } from "zod";
import { defineModel } from "@vibe-purchase/model-core";

export const materialCategory = defineModel({
  tableName: "material_category",
  primaryKey: "id",
  fields: [
    { logicalName: "id", zodSchema: z.string().uuid() },
    {
      logicalName: "categoryCode",
      zodSchema: z.string().regex(/^CAT\d{4,}$/).max(16),
      column: { unique: true },
    },
    { logicalName: "name", zodSchema: z.string().max(100) },
    {
      // 自引用：允许 parentId 指向本表 id
      logicalName: "parentId",
      zodSchema: z.string().uuid().optional(),
      column: {
        references: { table: "material_category", column: "id" },
      },
    },
    {
      logicalName: "status",
      zodSchema: z.enum(["draft", "active", "inactive"]).default("active"),
    },
    { logicalName: "createdAt", zodSchema: z.string().datetime() },
    { logicalName: "updatedAt", zodSchema: z.string().datetime() },
  ],
  indexes: [
    { name: "idx_material_category_parent", columns: ["parent_id"] },
  ],
});
