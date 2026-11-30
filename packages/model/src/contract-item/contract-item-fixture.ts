// src/contract-item/contract-item-fixture.ts
import { defineFixture } from "@vibe-purchase/model-core";
import { contractItem } from "./contract-item.js";

export const contractItemFixture = defineFixture(contractItem, () => ({
  contractId: "123e4567-e89b-12d3-a456-426614174003",
  lineNo: 1,
  materialId: "123e4567-e89b-12d3-a456-426614174002",
  quantity: "100.000",
  unitPrice: "0.1235",
  amount: "12.35",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}));
