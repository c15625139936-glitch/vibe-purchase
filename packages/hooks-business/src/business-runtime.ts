// business-runtime.ts · mode mock | server 的唯一装配点
// 页面层：BusinessRuntime 决定用哪个 transport/http/cache
//import { createHttpClient, type IHttpClient } from "@vibe-purchase/request";
import {
  createHttpClient,
  type IHttpClient,
  type IRequestOptions,
} from "@vibe-purchase/request";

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
  const rt = createMockRuntime({
    ...(options.mockOptions ?? {}),
    env: (options.mockOptions?.env ?? { APP_ENV: "local" }) as unknown as IMockRuntimeOptions["env"],
    getToken: () => tokenStore.get() ?? undefined,
  });

  /**
   * runtime.resolve 是异步的，但页面组合根需要同步拿到 http。
   * 这里返回一个懒代理：每次请求才 resolve mock runtime 的 http，
   * 请求本身不会走 fetch，而是走 runtime-mock 的 transport。
   */
  const http: IHttpClient = {
    get: <T>(path: string, opts?: IRequestOptions) =>
      rt.resolve("http").then((client) => client.get<T>(path, opts)),

    post: <T>(path: string, body?: unknown, opts?: IRequestOptions) =>
      rt.resolve("http").then((client) => client.post<T>(path, body, opts)),

    put: <T>(path: string, body?: unknown, opts?: IRequestOptions) =>
      rt.resolve("http").then((client) => client.put<T>(path, body, opts)),

    patch: <T>(path: string, body?: unknown, opts?: IRequestOptions) =>
      rt.resolve("http").then((client) => client.patch<T>(path, body, opts)),

    delete: <T>(path: string, opts?: IRequestOptions) =>
      rt.resolve("http").then((client) => client.delete<T>(path, opts)),
  };

  return {
    mode: "mock",
    http,
    tokenStore,
    dispose: async () => {
      await rt.dispose();
    },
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
