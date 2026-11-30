// src/pricing/pricing-fixture.ts
import { defineFixture } from "@vibe-purchase/model-core";
import { pricing } from "./pricing.js";

export const pricingFixture = defineFixture(pricing, () => ({
  supplierId: "123e4567-e89b-12d3-a456-426614174000",
  materialId: "123e4567-e89b-12d3-a456-426614174002",
  unitPrice: "0.1235",
  effectiveFrom: "2026-01-01",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}));
