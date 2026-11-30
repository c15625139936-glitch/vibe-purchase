// src/domain/material-repository.ts · 通用 CRUD 透传
import type { IResolvedModel } from "@vibe-purchase/model-core";
import type { IDbClient } from "@vibe-purchase/db-core";
import { createModelRepository } from "../core/model-repository.js";

export function createMaterialRepository(
  model: IResolvedModel,
  client: IDbClient,
) {
  return createModelRepository({ model, client });
}
