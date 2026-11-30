// src/contract/contract-fixture.ts
import { defineFixture } from "@vibe-purchase/model-core";
import { contract } from "./contract.js";

export const contractFixture = defineFixture(contract, () => ({
  contractNo: "PO-2026-000001",
  contractType: "PO" as const,
  supplierId: "123e4567-e89b-12d3-a456-426614174000",
  title: "2026 电子元器件框架采购",
  totalAmount: "100000.00",
  status: "draft" as const,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}));
