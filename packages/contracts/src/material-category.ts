// material-category.ts · 物料品类 schema（对照 domain.md §2）
import { z } from "zod";

export const categoryStatusSchema = z.enum(["draft", "active", "inactive"]);

export const materialCategorySchema = z.object({
  id: z.string().uuid(),
  categoryCode: z.string().regex(/^CAT\d{4}$/),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  status: categoryStatusSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type IMaterialCategory = z.infer<typeof materialCategorySchema>;

export const materialCategoryCreateSchema = materialCategorySchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const materialCategoryUpdateSchema = materialCategorySchema.partial().extend({
  id: z.string().uuid(),
});
