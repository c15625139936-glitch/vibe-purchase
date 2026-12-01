// errors.ts · request 专属 HttpError
export type THttpErrorCode =
  | "network"
  | "timeout"
  | "validation"
  | "auth"
  | "permission"
  | "notFound"
  | "conflict"
  | "server";

const STATUS_TO_CODE: Record<number, THttpErrorCode> = {
  400: "validation",
  401: "auth",
  403: "permission",
  404: "notFound",
  409: "conflict",
  422: "validation",
};

export class HttpError extends Error {
  public code: THttpErrorCode;
  public status?: number;
  public requestId: string;
  public retryAfterMs?: number;
  public data?: unknown;

  constructor(params: {
    code: THttpErrorCode;
    message?: string;
    status?: number;
    requestId: string;
    retryAfterMs?: number;
    data?: unknown;
  }) {
    const msg = params.message ?? defaultMessage(params.code, params.status);
    super(msg);
    this.code = params.code;
    this.status = params.status;
    this.requestId = params.requestId;
    this.retryAfterMs = params.retryAfterMs;
    this.data = params.data;
    this.name = "HttpError";
  }
}

function defaultMessage(code: THttpErrorCode, status?: number): string {
  if (status !== undefined) return `HTTP ${status}: ${code}`;
  return code;
}

/** 把 HTTP status 映射到 THttpErrorCode */
export function statusToCode(status: number): THttpErrorCode {
  if (STATUS_TO_CODE[status]) return STATUS_TO_CODE[status]!;
  if (status >= 500) return "server";
  return "server";
}
