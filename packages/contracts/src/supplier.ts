// supplier.ts · 供应商 schema（对照 domain.md §1）
import { z } from "zod";

export const supplierStatusSchema = z.enum(["draft", "active", "inactive", "blacklisted"]);

export const supplierSchema = z.object({
  id: z.string().uuid(),
  supplierCode: z.string().regex(/^SUP\d{4}$/),
  name: z.string().min(1).max(100),
  shortName: z.string().max(50).optional(),
  contactName: z.string().max(50).optional(),
  contactPhone: z.string().max(30).optional(),
  contactEmail: z.string().email().optional(),
  taxId: z.string().max(30).optional(),
  address: z.string().max(200).optional(),
  status: supplierStatusSchema,
  remark: z.string().max(500).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ISupplier = z.infer<typeof supplierSchema>;

export const supplierCreateSchema = supplierSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type ISupplierCreate = z.infer<typeof supplierCreateSchema>;

export const supplierUpdateSchema = supplierSchema.partial().extend({
  id: z.string().uuid(),
});
export type ISupplierUpdate = z.infer<typeof supplierUpdateSchema>;
