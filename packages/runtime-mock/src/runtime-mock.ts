// runtime-mock · 一步到位组合根
import { createRuntime, type TProviderFn, type IRuntime } from "@vibe-purchase/runtime-core";
import { createMockTransport, MemoryDbClient } from "@vibe-purchase/mock";
import { createHttpClient } from "@vibe-purchase/request";
import { createLogger } from "@vibe-purchase/log";

export interface IMockRuntimeOptions {
  baseUrl?: string;
}

/**
 * 创建一个完整的 mock runtime 运行时：
 * - db: 内存 DB（mock.MemoryDbClient）
 * - http: HttpClient + mock transport
 * - log: console logger
 * - clock: Date.now()
 */
export function createMockRuntime(options: IMockRuntimeOptions = {}): IRuntime {
  const providers: Record<string, TProviderFn<unknown>> = {
    store: async () => {
      const m = createMockTransport();
      return { store: m.store, transport: m.transport, client: m.client };
    },
    db: async (ctx) => {
      const st = await ctx.capability("store") as { client: MemoryDbClient };
      return st.client;
    },
    http: async (ctx) => {
      const st = await ctx.capability("store") as { transport: import("@vibe-purchase/request").IHttpTransport };
      return createHttpClient({ baseUrl: options.baseUrl ?? "/api", transport: st.transport });
    },
    log: async () => createLogger({ minLevel: "info" }),
    clock: async () => ({ now: () => Date.now(), date: () => new Date() }),
  };
  return createRuntime(providers);
}
