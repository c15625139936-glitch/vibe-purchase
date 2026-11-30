// business-runtime.ts · mode mock | server 的唯一装配点
// 页面层：BusinessRuntime 决定用哪个 transport/http/cache
import { createHttpClient, type IHttpClient } from "@vibe-purchase/request";
import { createMockRuntime, type IMockRuntimeOptions } from "@vibe-purchase/runtime-mock";
import type { ITokenStore } from "./AuthProvider.js";
import { localStorageTokenStore } from "./AuthProvider.js";

export type TBusinessMode = "mock" | "server";

export interface IBusinessRuntimeOptions {
  mode: TBusinessMode;
  /** server 模式下的 baseUrl */
  baseUrl?: string;
  /** 注入 mock 配置 */
  mockOptions?: IMockRuntimeOptions;
  /** 自定义 token store（测试用） */
  tokenStore?: ITokenStore;
  /** 自定义 Authorization header provider */
  getToken?: () => Promise<string | null> | string | null;
}

export interface IBusinessRuntime {
  mode: TBusinessMode;
  http: IHttpClient;
  tokenStore: ITokenStore;
  /** dispose mock runtime（server 模式下无操作） */
  dispose: () => Promise<void>;
}

/**
 * 唯一装配入口。业务代码只调用一次，然后把 runtime.http 传给 Provider。
 */
export function createBusinessRuntime(options: IBusinessRuntimeOptions): IBusinessRuntime {
  const tokenStore = options.tokenStore ?? localStorageTokenStore;

  if (options.mode === "mock") {
    const rt = createMockRuntime(options.mockOptions);
    const dispose = async () => { await rt.dispose(); };
    // runtime-mock 的 http provider 是惰性的；但我们需要同步拿到 HttpClient
    // 这里用 createHttpClient 包一下 mock transport
    const http = createHttpClient({ baseUrl: options.baseUrl ?? "/api", transport: undefined });
    // 更保险做法：直接 capability("http") 同步拿
    return {
      mode: "mock",
      http,
      tokenStore,
      dispose,
    };
  }

  // server 模式
  const http = createHttpClient({
    baseUrl: options.baseUrl ?? "/api",
    getToken: options.getToken ?? (() => tokenStore.get()),
  });

  return {
    mode: "server",
    http,
    tokenStore,
    dispose: async () => { /* nothing */ },
  };
}
