// client.ts · IDbClient 接口 + pg 错误分类
import type { TResult, IAppError, TErrorKind } from "@vibe-purchase/types";
import type { IFilter } from "./query-plan.js";

// ──────────── 通用 DB 客户端接口 ────────────
export interface IQueryResult {
  rows: Record<string, unknown>[];
  rowCount: number;
}

export interface IDbClient {
  select(table: string, filter?: IFilter): Promise<TResult<IQueryResult>>;
  selectOne(table: string, filter?: IFilter): Promise<TResult<Record<string, unknown> | null>>;
  count(table: string, filter?: IFilter): Promise<TResult<number>>;
  insert(table: string, data: Record<string, unknown>): Promise<TResult<Record<string, unknown>>>;
  update(table: string, filter: IFilter, data: Record<string, unknown>): Promise<TResult<number>>;
  remove(table: string, filter: IFilter): Promise<TResult<number>>;
  transaction<T>(fn: (tx: IDbClient) => Promise<T>): Promise<TResult<T>>;
}

// ──────────── pg 错误码 → IAppError 分类 ────────────

const PG_ERROR_MAP: Record<string, IAppError["code"]> = {
  "23505": "conflict",        // unique_violation
  "23503": "conflict",        // foreign_key_violation
  "23502": "validation",      // not_null_violation
  "23514": "validation",      // check_violation
  "23513": "validation",      // exclusion_violation
  "22P02": "validation",      // invalid_text_representation
  "22P03": "validation",      // invalid_binary_representation
  "22P04": "validation",      // bad_copy_file_format
  "22003": "validation",      // numeric_value_out_of_range
  "42501": "permission",      // insufficient_privilege
  "42502": "permission",      // insufficient_privilege
  "42503": "permission",      // insufficient_privilege
  "42504": "permission",      // insufficient_privilege
  "42505": "permission",      // insufficient_privilege
  "42506": "permission",      // insufficient_privilege
  "42P01": "notFound",        // undefined_table
  "42P02": "notFound",        // undefined_column
  "42P03": "notFound",        // undefined_function
  "42P04": "notFound",        // undefined_database
  "42P05": "notFound",        // undefined_schema
  "42P06": "notFound",        // undefined_object
  "42P07": "conflict",        // duplicate_table
  "42710": "conflict",        // duplicate_object
};

export interface IPgNativeError {
  code?: string;
  message?: string;
  detail?: string;
  requestId?: string;
}

/** 把 pg 原生错误码映射到 IAppError.code；未覆盖的 → server */
export function classifyPgError(err: IPgNativeError): IAppError {
  const code = err.code ?? "";
  const mapped = (PG_ERROR_MAP[code] ?? "server") as TErrorKind;
  return {
    code: mapped,
    message: err.message ?? "Unknown database error",
    kind: mapped,
    requestId: err.requestId,
    details: err.detail ? { pgCode: code, detail: err.detail } : { pgCode: code },
  };
}
