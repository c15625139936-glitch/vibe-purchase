// entity-api.ts · 模型 → REST CRUD，响应用 fromRow 转换
import type { IHttpClient } from "@vibe-purchase/request";
import { fromRow } from "@vibe-purchase/model-core";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import { snakeToCamel, camelToSnake } from "./case-utils.js";

/** REST 资源名规则：tableName 下划线→连字符 + 复数（supplier→suppliers, material_category→material-categories, category→categories） */
export function resourcePath(model: IResolvedModel): string {
  const base = model.tableName.replaceAll("_", "-");
  // 特殊 case：pricing 保持单数（server 注册的 resource name 是 "pricing" 不是 "pricings"）
  if (base === "pricing") return "/pricing";
  // 复数规则：以 y 结尾（非元音+y）→ 变 ies
  const plural = /[^aeiou]y$/.test(base)
    ? base.slice(0, -1) + "ies"
    : base + "s";
  return `/${plural}`;
}

export function toSnake<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[camelToSnake(k)] = v;
  }
  return out;
}

export interface IListResult<T> {
  items: T[];
  total: number;
}

export interface IEntityApi<T> {
  list(params?: Record<string, unknown>): Promise<IListResult<T>>;
  detail(id: string): Promise<T | null>;
  create(data: unknown, headers?: Record<string, string>): Promise<T>;
  update(id: string, data: unknown, headers?: Record<string, string>): Promise<T>;
  remove(id: string, headers?: Record<string, string>): Promise<void>;
}

/**
 * 把后端返回的单行记录（可能 snake_case 也可能 camelCase）+ fromRow 转成前端 T
 */
function adaptRow<T extends Record<string, unknown>>(model: IResolvedModel, row: unknown): T | null {
  if (row == null) return null;
  if (typeof row !== "object") return null;
  const obj = row as Record<string, unknown>;
  const firstKey = Object.keys(obj)[0];
  const converted: Record<string, unknown> = firstKey && /[a-z]_[a-z]/.test(firstKey)
    ? Object.fromEntries(Object.entries(obj).map(([k, v]) => [snakeToCamel(k), v]))
    : obj;
  return fromRow(model, converted) as T;
}

export function createEntityApi<T extends Record<string, unknown>>(
  model: IResolvedModel,
  http: IHttpClient,
): IEntityApi<T> {
  const path = resourcePath(model);

  return {
    async list(params) {
      const filtered = params
        ? Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""))
        : undefined;
      const qs = filtered ? "?" + new URLSearchParams(filtered as Record<string, string>).toString() : "";
      const data = await http.get<IListResult<unknown>>(`${path}${qs}`);
      const items = data.items
        .map((row) => adaptRow<T>(model, row))
        .filter((r): r is T => r !== null);
      return { items, total: data.total };
    },
    async detail(id) {
      const row = await http.get<unknown>(`${path}/${id}`);
      return adaptRow<T>(model, row);
    },
    async create(data, headers) {
      // 直接传 camelCase（server API 期望 camelCase）
      const row = await http.post<unknown>(path, data, headers ? { headers } : undefined);
      const result = adaptRow<T>(model, row);
      if (!result) throw new Error("create 返回空数据");
      return result;
    },
    async update(id, data, headers) {
      const row = await http.put<unknown>(`${path}/${id}`, data, headers ? { headers } : undefined);
      const result = adaptRow<T>(model, row);
      if (!result) throw new Error("update 返回空数据");
      return result;
    },
    async remove(id, headers) {
      await http.delete(`${path}/${id}`, headers ? { headers } : undefined);
    },
  };
}
