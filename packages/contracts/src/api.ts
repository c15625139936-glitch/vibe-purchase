// api.ts · 前后端统一响应契约（prompt 第 2 条）

/** 错误类别（与 types.TErrorKind 对齐，contracts 独立定义便于前端单独 import） */
export const EApiErrorCode = {
  NETWORK: "network",
  VALIDATION: "validation",
  AUTH: "auth",
  PERMISSION: "permission",
  NOT_FOUND: "notFound",
  CONFLICT: "conflict",
  SERVER: "server",
} as const;
export type EApiErrorCode = typeof EApiErrorCode[keyof typeof EApiErrorCode];

/** 统一错误响应体 */
export interface IApiErrorBody {
  code: EApiErrorCode;
  message: string;
  requestId?: string;
  /** 字段级错误：fieldName → 错误信息数组 */
  fields?: Record<string, string[]>;
}

/** 分页响应（后端返回） */
export interface IPageResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 带 metadata 的成功响应（可选） */
export interface IApiSuccess<T> {
  data: T;
  requestId?: string;
}
