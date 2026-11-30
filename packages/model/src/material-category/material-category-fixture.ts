// src/material-category/material-category-fixture.ts
import { defineFixture } from "@vibe-purchase/model-core";
import { materialCategory } from "./material-category.js";

export const materialCategoryFixture = defineFixture(materialCategory, () => ({
  categoryCode: "CAT0001",
  name: "电子元器件",
  status: "active" as const,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}));
