// errors.ts · ApiError + 统一映射
import type { TErrorKind } from "@vibe-purchase/types";

export class ApiError extends Error {
  public readonly status: number;
  public readonly kind: TErrorKind;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(opts: {
    status: number;
    kind: TErrorKind;
    code?: string;
    message?: string;
    details?: unknown;
  }) {
    super(opts.message ?? opts.kind);
    this.status = opts.status;
    this.kind = opts.kind;
    this.code = opts.code ?? opts.kind;
    this.details = opts.details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

// 常用便捷方法
export const apiErrors = {
  badRequest: (message?: string, details?: unknown) =>
    new ApiError({ status: 400, kind: "validation", message, details }),
  unauthorized: (message?: string) =>
    new ApiError({ status: 401, kind: "auth", message }),
  forbidden: (message?: string) =>
    new ApiError({ status: 403, kind: "permission", message }),
  notFound: (message?: string, details?: unknown) =>
    new ApiError({ status: 404, kind: "notFound", message, details }),
  conflict: (message?: string, details?: unknown) =>
    new ApiError({ status: 409, kind: "conflict", message, details }),
  server: (message?: string, details?: unknown) =>
    new ApiError({ status: 500, kind: "server", message, details }),
};

/**
 * 把底层 repo / db 抛出来的 Error 映射成 ApiError
 * （避免 handler 到处写 try/catch）
 */
export function mapToApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;

  const anyErr = err as {
    status?: number; code?: string; message?: string; kind?: string;
    details?: unknown; issues?: unknown[]; flatten?: () => unknown;
  };

  // ZodError：repo 的 createSchema/updateSchema 抛
  if (Array.isArray(anyErr.issues) || typeof anyErr.flatten === "function") {
    return apiErrors.badRequest(anyErr.message ?? "数据校验失败", anyErr.issues ?? anyErr.flatten?.());
  }

  if (anyErr.status) {
    const status = anyErr.status;
    if (status === 404) return apiErrors.notFound(anyErr.message, anyErr.details);
    if (status === 409) return apiErrors.conflict(anyErr.message, anyErr.details);
    if (status >= 400 && status < 500) {
      return new ApiError({
        status,
        kind: (anyErr.code as TErrorKind) ?? "validation",
        message: anyErr.message ?? "请求错误",
        details: anyErr.details,
      });
    }
  }

  return apiErrors.server(anyErr.message ?? "内部错误", err);
}
