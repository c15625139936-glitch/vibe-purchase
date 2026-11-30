// types.ts · request 包共享接口
import type { ILogger } from "@vibe-purchase/log";

export type THttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

export interface IHttpRequest {
  url: string;
  method: THttpMethod;
  headers?: Record<string, string>;
  body?: unknown;
  requestId: string;
  signal?: AbortSignal;
}

export interface IHttpResponse {
  status: number;
  headers: Record<string, string>;
  data: unknown;
  requestId: string;
}

export interface IHttpTransport {
  request(req: IHttpRequest): Promise<IHttpResponse>;
}

export interface IHttpClientOptions {
  baseUrl?: string;
  transport?: IHttpTransport;
  timeoutMs?: number;
  retries?: number;
  /** 只有这些 method 会重试（POST 默认不在内） */
  retryableMethods?: THttpMethod[];
  /** 这些 status 会重试 */
  retryableStatuses?: number[];
  getToken?: () => Promise<string | null> | string | null;
  logger?: ILogger;
}

export interface IHttpClient {
  get<T = unknown>(path: string, opts?: { headers?: Record<string, string> }): Promise<T>;
  post<T = unknown>(path: string, body?: unknown, opts?: { headers?: Record<string, string> }): Promise<T>;
  put<T = unknown>(path: string, body?: unknown, opts?: { headers?: Record<string, string> }): Promise<T>;
  delete<T = unknown>(path: string, opts?: { headers?: Record<string, string> }): Promise<T>;
}
