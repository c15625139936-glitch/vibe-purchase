// 本包只放跨包共享的基础类型。
// 禁止出现任何采购业务词汇（Supplier / Contract / Material / Pricing …）。

/** 错误类别枚举（字面量联合） */
export type TErrorKind =
  | "network"
  | "validation"
  | "auth"
  | "permission"
  | "notFound"
  | "conflict"
  | "server";

/** 统一错误结构 —— 前后端约定 */
export interface IAppError {
  code: string;
  message: string;
  kind: TErrorKind;
  requestId?: string;
  details?: unknown;
}

/** Result 类型：成功或失败 */
export type TResult<T, E = IAppError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

/** 分页参数 */
export interface IPagination {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

/** 分页容器 */
export interface IPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
