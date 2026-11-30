// src/material/material-fixture.ts
import { defineFixture } from "@vibe-purchase/model-core";
import { material } from "./material.js";

export const materialFixture = defineFixture(material, () => ({
  materialCode: "MAT-001",
  name: "电阻 10kΩ",
  categoryId: "123e4567-e89b-12d3-a456-426614174001",
  unit: "个",
  status: "active" as const,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}));
