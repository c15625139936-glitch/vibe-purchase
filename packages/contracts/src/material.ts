// material.ts · 物料 schema（对照 domain.md §3）
import { z } from "zod";

export const materialStatusSchema = z.enum(["draft", "active", "inactive"]);

export const materialSchema = z.object({
  id: z.string().uuid(),
  materialCode: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  categoryId: z.string().uuid(),
  spec: z.string().max(200).optional(),
  unit: z.string().min(1).max(20),
  status: materialStatusSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type IMaterial = z.infer<typeof materialSchema>;

export const materialCreateSchema = materialSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const materialUpdateSchema = materialSchema.partial().extend({
  id: z.string().uuid(),
});
