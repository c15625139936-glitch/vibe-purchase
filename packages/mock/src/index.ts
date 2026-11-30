// src/index.ts · createMockTransport 一步到位
import { models } from "@vibe-purchase/model";
import { InMemoryStore } from "./store.js";
import { MemoryDbClient } from "./memory-db.js";
import { createModelTransport } from "./model-transport.js";
import type { IHttpTransport } from "@vibe-purchase/request";

export function createMockTransport(): {
  transport: IHttpTransport;
  store: InMemoryStore;
  client: MemoryDbClient;
  models: typeof models;
} {
  const store = new InMemoryStore(models);
  const client = new MemoryDbClient(store);
  const transport = createModelTransport(store);
  return { transport, store, client, models };
}

export { InMemoryStore } from "./store.js";
export { MemoryDbClient } from "./memory-db.js";
export { createModelTransport } from "./model-transport.js";
