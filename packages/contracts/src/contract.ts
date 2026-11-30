// contract.ts · 合同 + 合同明细 schema（对照 domain.md §5-§6）
import { z } from "zod";

export const contractStatusSchema = z.enum([
  "draft",
  "submitted",
  "effective",
  "archived",
  "rejected",
  "void",
]);

export const contractTypeSchema = z.enum(["NDA", "PO"]);

export const contractSchema = z.object({
  id: z.string().uuid(),
  contractNo: z.string().regex(/^(NDA|PO)-\d{4}-\d{6}$/),
  contractType: contractTypeSchema,
  supplierId: z.string().uuid(),
  title: z.string().min(1).max(200),
  // 合同总额：字符串形式，2 位小数
  totalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  signDate: z.string().date().optional(),
  effectiveDate: z.string().date().optional(),
  expiryDate: z.string().date().optional(),
  status: contractStatusSchema,
  remark: z.string().max(500).optional(),
  createdBy: z.string().uuid(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type IContract = z.infer<typeof contractSchema>;

export const contractCreateSchema = contractSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const contractUpdateSchema = contractSchema.partial().extend({
  id: z.string().uuid(),
});

// ────────── 合同明细 ──────────

export const contractLineSchema = z.object({
  id: z.string().uuid(),
  contractId: z.string().uuid(),
  lineNo: z.number().int().positive(),
  materialId: z.string().uuid(),
  pricingId: z.string().uuid().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  unitPrice: z.string().regex(/^\d+(\.\d{1,4})?$/),
  lineAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  remark: z.string().max(500).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type IContractLine = z.infer<typeof contractLineSchema>;

export const contractLineCreateSchema = contractLineSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
