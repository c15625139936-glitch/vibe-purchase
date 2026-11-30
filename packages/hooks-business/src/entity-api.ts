// entity-api.ts · 模型 → REST CRUD，响应用 fromRow 转换
import type { IHttpClient } from "@vibe-purchase/request";
import { fromRow } from "@vibe-purchase/model-core";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import { snakeToCamel, camelToSnake } from "./case-utils.js";

/** REST 资源名规则：tableName + "s"（supplier → /suppliers） */
export function resourcePath(model: IResolvedModel): string {
  return `/${model.tableName}s`;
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
      const snakeBody = toSnake(data as Record<string, unknown>);
      const row = await http.post<unknown>(path, snakeBody, headers ? { headers } : undefined);
      const result = adaptRow<T>(model, row);
      if (!result) throw new Error("create 返回空数据");
      return result;
    },
    async update(id, data, headers) {
      const snakeBody = toSnake(data as Record<string, unknown>);
      const row = await http.put<unknown>(`${path}/${id}`, snakeBody, headers ? { headers } : undefined);
      const result = adaptRow<T>(model, row);
      if (!result) throw new Error("update 返回空数据");
      return result;
    },
    async remove(id, headers) {
      await http.delete(`${path}/${id}`, headers ? { headers } : undefined);
    },
  };
}
