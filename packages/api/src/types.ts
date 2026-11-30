// types.ts · HTTP 请求/响应/handler 内部类型
export type TMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface IHttpRequest {
  method: TMethod;
  path: string;                 // 例如 /api/suppliers/abc-123
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown;                // JSON.parse 后的值
  requestId?: string;
  actor?: unknown;              // 认证后的 actor
}

export interface IHttpResponse {
  status: number;
  headers?: Record<string, string>;
  body?: unknown;
}

/** handler 签名：(ctx, params) => IHttpResponse */
export type TApiHandler = (
  ctx: IHandlerContext,
  params: IRouteParams,
) => Promise<IHttpResponse> | IHttpResponse;

export interface IRouteParams {
  resource: string;     // URL 别名：suppliers → supplier
  id?: string;
  action?: string;      // submit / export
}

export interface IHandlerContext {
  req: IHttpRequest;
  /** IAppContext 里的 actor / db / log 等 */
  actor?: unknown;
  db: import("@vibe-purchase/db-core").IDbClient;
  /** 查不到就扔 404 */
  notFound(message?: string): void;
  /** 访问控制不让 → 扔 403 */
  forbidden(message?: string): void;
}
