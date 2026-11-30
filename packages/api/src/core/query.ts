// core/query.ts · URL query → list 参数；limit/offset/sort/fields 过滤/关键字
import { apiErrors } from "../errors.js";

export interface IListQuery {
  limit?: number;
  offset?: number;
  sort?: string;           // "-createdAt" 表示 desc
  fields?: string[];       // 投影字段
  q?: string;              // 关键字（resource.searchFields 内搜）
  /** 剩余的字段过滤（{ status: active, grade: A }） */
  filters: Record<string, string>;
}

/** 把 URLSearchParams → IListQuery */
export function parseQueryString(raw: Record<string, string | string[]>): IListQuery {
  const getFirst = (v: unknown): string | undefined => Array.isArray(v) ? v[0] : (v as string | undefined);

  const filters: Record<string, string> = {};
  let result: Omit<IListQuery, "filters"> = {};

  for (const [k, v] of Object.entries(raw)) {
    const first = getFirst(v);
    if (first === undefined || first === "") continue;

    switch (k) {
      case "limit": {
        const n = parseInt(first, 10);
        if (Number.isNaN(n) || n < 0) throw apiErrors.badRequest("limit 必须是非负整数");
        result.limit = n;
        break;
      }
      case "offset": {
        const n = parseInt(first, 10);
        if (Number.isNaN(n) || n < 0) throw apiErrors.badRequest("offset 必须是非负整数");
        result.offset = n;
        break;
      }
      case "sort":
        result.sort = first;
        break;
      case "fields":
        result.fields = first.split(",").map((s) => s.trim()).filter(Boolean);
        break;
      case "q":
        result.q = first;
        break;
      default:
        filters[k] = first;
    }
  }

  return { ...result, filters };
}

/** 应用 maxLimit + sort whitelist + searchFields 关键字转 IFilter（db-core 的 IFilterCondition） */
export function applyResourcePolicy(
  q: IListQuery,
  opts: { maxLimit?: number; sortWhitelist?: string[]; searchFields?: string[] },
): { pageSize: number; offset: number; sortField?: string; sortDir?: "asc" | "desc"; keywordFilter?: unknown } {
  // limit 裁剪
  let pageSize = q.limit ?? 20;
  if (opts.maxLimit !== undefined) pageSize = Math.min(pageSize, opts.maxLimit);

  // sort
  let sortField: string | undefined;
  let sortDir: "asc" | "desc" | undefined;
  if (q.sort) {
    const raw = q.sort;
    if (raw.startsWith("-")) {
      sortField = raw.slice(1);
      sortDir = "desc";
    } else {
      sortField = raw;
      sortDir = "asc";
    }
    if (opts.sortWhitelist && sortField && !opts.sortWhitelist.includes(sortField)) {
      throw apiErrors.badRequest(`不允许排序字段：${sortField}`);
    }
  }

  // 关键字（如果 resource 有 searchFields）
  let keywordFilter: unknown;
  if (q.q && opts.searchFields && opts.searchFields.length > 0) {
    keywordFilter = {
      or: opts.searchFields.map((f) => ({ field: f, op: "like" as const, value: `%${q.q}%` })),
    };
  }

  return { pageSize, offset: q.offset ?? 0, sortField, sortDir, keywordFilter };
}
