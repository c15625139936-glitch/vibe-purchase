// pricing.ts · 定价 schema（对照 domain.md §4）
import { z } from "zod";

export const pricingSchema = z.object({
  id: z.string().uuid(),
  supplierId: z.string().uuid(),
  materialId: z.string().uuid(),
  // 单价：字符串形式，允许 4 位小数
  unitPrice: z.string().regex(/^\d+(\.\d{1,4})?$/),
  effectiveFrom: z.string().date(),
  effectiveTo: z.string().date().optional(),
  remark: z.string().max(500).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type IPricing = z.infer<typeof pricingSchema>;

export const pricingCreateSchema = pricingSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const pricingUpdateSchema = pricingSchema.partial().extend({
  id: z.string().uuid(),
});
