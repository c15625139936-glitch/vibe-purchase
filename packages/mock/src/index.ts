// src/index.ts · createMockTransport 一步到位
import { models } from "@vibe-purchase/model";
import { InMemoryStore } from "./store.js";
import { MemoryDbClient } from "./memory-db.js";
import { createModelTransport } from "./model-transport.js";
import { dataset, DATASET_ORDER, seedDataset } from "./dataset.js";
import type { IHttpTransport } from "@vibe-purchase/request";

export function createMockTransport(opts: { seed?: boolean } = {}): {
  transport: IHttpTransport;
  store: InMemoryStore;
  client: MemoryDbClient;
  models: typeof models;
  seed: typeof dataset;
} {
  const store = new InMemoryStore(models);
  if (opts.seed !== false) seedDataset(store);
  const client = new MemoryDbClient(store);
  const transport = createModelTransport(store);
  return { transport, store, client, models, seed: dataset };
}

export { InMemoryStore } from "./store.js";
export { MemoryDbClient } from "./memory-db.js";
export { createModelTransport } from "./model-transport.js";
export { dataset, DATASET_ORDER, seedDataset } from "./dataset.js";
