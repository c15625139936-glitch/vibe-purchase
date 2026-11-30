// src/supplier/supplier-fixture.ts
import { defineFixture } from "@vibe-purchase/model-core";
import { supplier } from "./supplier.js";

export const supplierFixture = defineFixture(supplier, () => ({
  supplierCode: "SUP0001",
  name: "测试供应商",
  creditCode: "91110000MA0000000X",
  grade: "A" as const,
  status: "active" as const,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}));
