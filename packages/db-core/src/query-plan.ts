// query-plan.ts · 查询规划（纯函数，零 IO）
import { MAX_PAGE_SIZE as _MAX_PAGE_SIZE } from "@vibe-purchase/utils";

export const MAX_PAGE_SIZE = _MAX_PAGE_SIZE;

// ──────────── 过滤条件 ────────────
export type IFilterOp =
  | "eq" | "ne"
  | "gt" | "gte" | "lt" | "lte"
  | "in"
  | "like"
  | "isNull" | "isNotNull";

export interface IFilterCondition {
  field: string;
  op: IFilterOp;
  value?: unknown;
}

export type IFilter =
  | IFilterCondition
  | { and: IFilter[] }
  | { or: IFilter[] };

// ──────────── 排序 / 分页 ────────────
export interface IListQuery {
  filter?: IFilter;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface IQueryPlan {
  filterNormalized: IFilter | null;
  sortBy: string;
  sortOrder: "asc" | "desc";
  limit: number;
  offset: number;
}

export interface IPlanQueryDefaults {
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

/** 归一 + 边界裁剪：limit ∈ [1, MAX_PAGE_SIZE]，offset ≥ 0，page ≥ 1 */
export function planQuery(
  raw: IListQuery,
  defaults: IPlanQueryDefaults = {},
): IQueryPlan {
  const page = Math.max(1, Math.floor(raw.page ?? 1));
  const rawSize = raw.pageSize ?? 20;
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(rawSize)));

  const sortOrder = (raw.sortOrder ?? defaults.sortOrder ?? "asc").toLowerCase() === "desc"
    ? "desc" : "asc";

  return {
    filterNormalized: raw.filter ?? null,
    sortBy: raw.sortBy ?? defaults.sortBy ?? "",
    sortOrder: sortOrder as "asc" | "desc",
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };
}
