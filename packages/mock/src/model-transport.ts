// src/model-transport.ts · REST → InMemoryStore 的 IHttpTransport 实现
import type { IHttpTransport, IHttpRequest, IHttpResponse } from "@vibe-purchase/request";
import { InMemoryStore } from "./store.js";
import { models } from "@vibe-purchase/model";

const TABLE_TO_PATH: Record<string, string> = {};
for (const m of models) TABLE_TO_PATH[m.tableName] = `${m.tableName}s`;
const PATH_TO_TABLE: Record<string, string> = Object.fromEntries(
  Object.entries(TABLE_TO_PATH).map(([t, p]) => [p, t]),
);

function snakeToCamel(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  return out;
}
function camelToSnake(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = v;
  }
  return out;
}

function parseFilter(query: URLSearchParams): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of query) {
    if (k.startsWith("filter[")) {
      const field = k.slice(7, -1);
      out[field] = v.includes(":") ? v.split(":")[1]! : v;
    }
  }
  return camelToSnake(out);
}

export function createModelTransport(store: InMemoryStore): IHttpTransport {
  return {
    async request(req: IHttpRequest): Promise<IHttpResponse> {
      const url = new URL(req.url.startsWith("/") ? `http://mock${req.url}` : req.url);
      const path = url.pathname.replace(/^\/api\//, "");
      const parts = path.split("/").filter(Boolean);
      const method = req.method.toUpperCase();
      const requestId = req.requestId;

      if (parts.length === 1) {
        const table = PATH_TO_TABLE[parts[0]!];
        if (!table) return { status: 404, headers: {}, data: { message: "not found" }, requestId };

        if (method === "GET") {
          const filter = parseFilter(url.searchParams);
          const rows = store.select(table, filter);
          if (!rows.ok) return { status: rows.error.status, headers: {}, data: { message: rows.error.message }, requestId };
          const countRes = store.count(table, filter);
          const total = countRes.ok ? countRes.value : rows.value.length;
          return {
            status: 200, headers: {}, requestId,
            data: { items: rows.value.map(snakeToCamel), total },
          };
        }
        if (method === "POST") {
          const raw = (typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {})) as Record<string, unknown>;
          const res = store.insert(table, camelToSnake(raw));
          if (!res.ok) return { status: res.error.status, headers: {}, data: { message: res.error.message }, requestId };
          return { status: 201, headers: {}, data: snakeToCamel(res.value), requestId };
        }
      }

      if (parts.length === 2) {
        const table = PATH_TO_TABLE[parts[0]!];
        const id = parts[1]!;
        if (!table) return { status: 404, headers: {}, data: { message: "not found" }, requestId };

        if (method === "GET") {
          const r = store.selectOne(table, { id });
          if (!r.ok || !r.value) return { status: 404, headers: {}, data: { message: "not found" }, requestId };
          return { status: 200, headers: {}, data: snakeToCamel(r.value), requestId };
        }
        if (method === "PATCH" || method === "PUT") {
          const existing = store.selectOne(table, { id });
          if (!existing.ok || !existing.value) return { status: 404, headers: {}, data: { message: "not found" }, requestId };
          const raw = (typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {})) as Record<string, unknown>;
          const updated = store.update(table, { id }, camelToSnake(raw));
          if (!updated.ok) return { status: updated.error.status, headers: {}, data: { message: updated.error.message }, requestId };
          const fetched = store.selectOne(table, { id });
          if (!fetched.ok || !fetched.value) return { status: 500, headers: {}, data: { message: "re-fetch" }, requestId };
          return { status: 200, headers: {}, data: snakeToCamel(fetched.value), requestId };
        }
        if (method === "DELETE") {
          const existing = store.selectOne(table, { id });
          if (!existing.ok || !existing.value) return { status: 404, headers: {}, data: { message: "not found" }, requestId };
          const removed = store.remove(table, { id });
          if (!removed.ok) return { status: removed.error.status, headers: {}, data: { message: removed.error.message }, requestId };
          return { status: 204, headers: {}, data: null, requestId };
        }
      }

      return { status: 404, headers: {}, data: { message: "not found" }, requestId };
    },
  };
}
