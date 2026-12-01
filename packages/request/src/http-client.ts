// http-client.ts · createHttpClient 主函数：重试 + 超时 + requestId 贯穿
import { createLogger } from "@vibe-purchase/log";
import type {
  IHttpClient,
  IHttpClientOptions,
  IHttpResponse,
  IHttpRequest,
  THttpMethod,
} from "./types.js";
import { createFetchTransport } from "./fetch-transport.js";
import { HttpError, statusToCode } from "./errors.js";

// 默认值
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRYABLE_METHODS: THttpMethod[] = ["GET", "PUT", "DELETE"];
const DEFAULT_RETRYABLE_STATUSES = [408, 429, 500, 502, 503, 504];

function joinUrl(base: string | undefined, path: string): string {
  if (!base) return path;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

function genRequestId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseRetryAfter(header: string | undefined): number | undefined {
  if (!header) return undefined;
  // HTTP date 格式：Retry-After: Fri, 31 Dec 2026 23:59:59 GMT
  // 或秒数：Retry-After: 60
  const n = Number(header);
  if (!Number.isNaN(n)) return Math.round(n * 1000);
  const ms = Date.parse(header);
  if (!Number.isNaN(ms)) {
    return Math.max(0, ms - Date.now());
  }
  return undefined;
}

function backoff(attempt: number): number {
  // 指数退避：100ms, 200ms, 400ms, 800ms
  return 100 * (2 ** attempt);
}

export function createHttpClient(options: IHttpClientOptions = {}): IHttpClient {
  const transport = options.transport ?? createFetchTransport();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT;
  const retries = options.retries ?? DEFAULT_RETRIES;
  const retryableMethods = options.retryableMethods ?? DEFAULT_RETRYABLE_METHODS;
  const retryableStatuses = options.retryableStatuses ?? DEFAULT_RETRYABLE_STATUSES;
  const getToken = options.getToken;
  const logger = options.logger ?? createLogger();

  const isRetryableMethod = (m: THttpMethod) => retryableMethods.includes(m);
  const isRetryableStatus = (s: number) => retryableStatuses.includes(s);

  async function doRequest<T = unknown>(
    method: THttpMethod,
    path: string,
    body?: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<T> {
    const url = joinUrl(options.baseUrl, path);
    const requestId = genRequestId();
    const headers: Record<string, string> = { ...(extraHeaders ?? {}) };

    // token 注入
    if (getToken) {
      try {
        const token = await getToken();
        if (token) headers["Authorization"] = `Bearer ${token}`;
      } catch (e) {
        logger.warn("getToken 失败", { error: e, requestId });
      }
    }

    const maxAttempts = retries + 1;
    let lastError: HttpError | undefined;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // 每次 attempt 独立 AbortController
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), timeoutMs);

      const req: IHttpRequest = {
        url,
        method,
        headers,
        body,
        requestId,
        signal: ac.signal,
      };

      try {
        const resp = await transport.request(req);
        clearTimeout(timer);

        // 成功 → 直接返回
        if (resp.status >= 200 && resp.status < 300) {
          return resp.data as T;
        }

        // 需要重试？
        if (
          attempt < retries
          && isRetryableMethod(method)
          && isRetryableStatus(resp.status)
        ) {
          const retryAfter = parseRetryAfter(resp.headers["retry-after"]);
          logger.debug("HTTP 重试", {
            requestId, attempt: attempt + 1, method, status: resp.status,
            waitMs: retryAfter ?? backoff(attempt),
          });
          await new Promise((r) => setTimeout(r, retryAfter ?? backoff(attempt)));
          continue;
        }

        // 不重试：归一化错误
        const code = statusToCode(resp.status);
        const retryAfterMs = parseRetryAfter(resp.headers["retry-after"]);
        throw new HttpError({
          code,
          status: resp.status,
          requestId,
          retryAfterMs,
          message: (resp.data as { message?: string } | undefined)?.message,
          data: resp.data,
        });
      } catch (e) {
        clearTimeout(timer);

        // AbortError → 超时
        if (e instanceof DOMException && e.name === "AbortError") {
          lastError = new HttpError({
            code: "timeout",
            requestId,
            message: `请求超时（${timeoutMs}ms）`,
          });
          // 超时也看 method/status 决定是否重试
          if (attempt < retries && isRetryableMethod(method)) {
            logger.debug("HTTP 超时重试", { requestId, attempt: attempt + 1, method });
            await new Promise((r) => setTimeout(r, backoff(attempt)));
            continue;
          }
          throw lastError;
        }

        // 已经是 HttpError — 直接透传（判断重试在上面已经做了）
        if (e instanceof HttpError) throw e;

        // 其他网络错误
        lastError = new HttpError({
          code: "network",
          requestId,
          message: e instanceof Error ? e.message : String(e),
        });
        if (attempt < retries && isRetryableMethod(method)) {
          logger.debug("HTTP 网络错误重试", { requestId, attempt: attempt + 1, method });
          await new Promise((r) => setTimeout(r, backoff(attempt)));
          continue;
        }
        throw lastError;
      }
    }

    throw lastError ?? new HttpError({ code: "server", requestId });
  }

  return {
    get: (path, opts) => doRequest("GET", path, undefined, opts?.headers),
    post: (path, body, opts) => doRequest("POST", path, body, opts?.headers),
    put: (path, body, opts) => doRequest("PUT", path, body, opts?.headers),
    delete: (path, opts) => doRequest("DELETE", path, undefined, opts?.headers),
  };
}

/** 导出 transport 给测试和其他包直接用 */
export { createFetchTransport };
export type { IHttpTransport, IHttpResponse, IHttpRequest, IHttpClient, THttpMethod } from "./types.js";
