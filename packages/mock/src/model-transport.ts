// src/model-transport.ts · REST → InMemoryStore 的 IHttpTransport 实现
// 与 S12 ResourceRegistry 对齐的 kebab-case 路径映射
import type { IHttpTransport, IHttpRequest, IHttpResponse } from "@vibe-purchase/request";
import { InMemoryStore } from "./store.js";

// ─── 路径 ↔ 表名 ↔ readonly 映射（与 S12 resource 注册严格一致） ───
const PATH_TO_TABLE: Record<string, string> = {
  suppliers: "supplier",
  "material-categories": "material_category",
  materials: "material",
  pricing: "pricing",
  contracts: "contract",
  "contract-items": "contract_item",
};
const TABLE_TO_PATH: Record<string, string> = Object.fromEntries(
  Object.entries(PATH_TO_TABLE).map(([p, t]) => [t, p]),
);
const READONLY_TABLES = new Set<string>(["contract_item"]);
const CUSTOM_ACTIONS: Record<string, string[]> = {
  contract: ["submit", "export"],
};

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createModelTransport(store: InMemoryStore): IHttpTransport {
  return {
    async request(req: IHttpRequest): Promise<IHttpResponse> {
      const url = new URL(req.url.startsWith("/") ? `http://mock${req.url}` : req.url);
      const path = url.pathname.replace(/^\/api\//, "");
      const parts = path.split("/").filter(Boolean);
      const method = req.method.toUpperCase();
      const requestId = req.requestId;

      // ─── 路径解析 ───
      if (parts.length < 1 || parts.length > 3) {
        return { status: 404, headers: {}, data: { message: "not found" }, requestId };
      }
      const table = PATH_TO_TABLE[parts[0]!];
      if (!table) {
        return { status: 404, headers: {}, data: { message: "not found" }, requestId };
      }
      const id = parts[1];
      const action = parts[2];

      // ─── 1 segment: /api/<resource> ───
      if (!id) {
        if (method === "GET") {
          // list：limit / offset / q / sort
          const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") ?? 20)));
          const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
          const q = url.searchParams.get("q")?.trim();
          const sort = url.searchParams.get("sort");  // 如 "-createdAt"

          const filter: Record<string, unknown> = {};
          for (const [k, v] of url.searchParams) {
            if (k === "limit" || k === "offset" || k === "q" || k === "sort") continue;
            const sn = camelToSnake({ [k]: v } as Record<string, unknown>);
            filter[Object.keys(sn)[0]!] = v;
          }

          // keyword filter：如果有 q，用 like 加在 filter 里 — 这里简单实现：搜索 table 的所有 unique 字段
          const rowsRes = store.select(table, filter);
          if (!rowsRes.ok) return { status: rowsRes.error.status, headers: {}, data: { message: rowsRes.error.message }, requestId };
          let allRows = rowsRes.value;

          if (q) {
            const ql = q.toLowerCase();
            allRows = allRows.filter((r) =>
              Object.values(r).some((v) => typeof v === "string" && v.toLowerCase().includes(ql)),
            );
          }

          // sort："-field" 降序
          if (sort) {
            const desc = sort.startsWith("-");
            const field = camelToSnake({ [desc ? sort.slice(1) : sort]: "" } as Record<string, unknown>);
            const sortField = Object.keys(field)[0]!;
            allRows = [...allRows].sort((a, b) => {
              const av = a[sortField];
              const bv = b[sortField];
              if (av == null && bv == null) return 0;
              if (av == null) return desc ? 1 : -1;
              if (bv == null) return desc ? -1 : 1;
              if (typeof av === "number" && typeof bv === "number") return desc ? bv - av : av - bv;
              return desc ? String(bv).localeCompare(String(av)) : String(av).localeCompare(String(bv));
            });
          }

          const total = allRows.length;
          const items = allRows.slice(offset, offset + limit).map(snakeToCamel);

          return { status: 200, headers: {}, requestId, data: { items, total, limit, offset } };
        }

        if (method === "POST") {
          if (READONLY_TABLES.has(table)) {
            return { status: 403, headers: {}, data: { message: "readonly resource" }, requestId };
          }
          const raw = (typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {})) as Record<string, unknown>;
          const res = store.insert(table, camelToSnake(raw));
          if (!res.ok) return { status: res.error.status, headers: {}, data: { message: res.error.message }, requestId };
          const idVal = String(res.value.id ?? res.value[Object.keys(res.value)[0]!]);
          return {
            status: 201,
            headers: { Location: `/api/${TABLE_TO_PATH[table]}/${idVal}` },
            data: snakeToCamel(res.value),
            requestId,
          };
        }

        return { status: 404, headers: {}, data: { message: "method not allowed" }, requestId };
      }

      // ─── 3 segments: /api/<resource>/:id/<action> ───
      if (action) {
        const customActions = CUSTOM_ACTIONS[table];
        if (!customActions?.includes(action)) {
          return { status: 404, headers: {}, data: { message: "custom action not found" }, requestId };
        }

        if (action === "submit") {
          if (method !== "POST") {
            return { status: 405, headers: {}, data: { message: "method not allowed" }, requestId };
          }
          const existing = store.selectOne(table, { id });
          if (!existing.ok || !existing.value) {
            return { status: 404, headers: {}, data: { message: "not found" }, requestId };
          }
          const currentStatus = existing.value.status as string;
          if (currentStatus !== "draft") {
            return {
              status: 409, headers: {}, requestId,
              data: { message: `状态流转非法：${currentStatus} → submitted（只允许 draft）` },
            };
          }
          const updated = store.update(table, { id }, { status: "submitted" });
          if (!updated.ok) {
            return { status: updated.error.status, headers: {}, data: { message: updated.error.message }, requestId };
          }
          const fetched = store.selectOne(table, { id });
          if (!fetched.ok || !fetched.value) {
            return { status: 500, headers: {}, data: { message: "re-fetch failed" }, requestId };
          }
          return { status: 200, headers: {}, data: snakeToCamel(fetched.value), requestId };
        }

        if (action === "export") {
          if (method !== "GET") {
            return { status: 405, headers: {}, data: { message: "method not allowed" }, requestId };
          }
          const existing = store.selectOne(table, { id });
          if (!existing.ok || !existing.value) {
            return { status: 404, headers: {}, data: { message: "not found" }, requestId };
          }
          const row = existing.value;
          const filename = `${row.contract_no ?? row.id}.csv`;
          const content = `contractNo,title,totalAmount,status\n${row.contract_no ?? ""},${row.title ?? ""},${row.total_amount ?? ""},${row.status ?? ""}\n`;
          return {
            status: 200, headers: { "Content-Type": "text/csv" }, requestId,
            data: { filename, content, contentType: "text/csv" },
          };
        }
      }

      // ─── 2 segments: /api/<resource>/:id ───
      if (method === "GET") {
        const r = store.selectOne(table, { id });
        if (!r.ok || !r.value) return { status: 404, headers: {}, data: { message: "not found" }, requestId };
        return { status: 200, headers: {}, data: snakeToCamel(r.value), requestId };
      }

      if (method === "PATCH" || method === "PUT") {
        if (READONLY_TABLES.has(table)) {
          return { status: 403, headers: {}, data: { message: "readonly resource" }, requestId };
        }
        const existing = store.selectOne(table, { id });
        if (!existing.ok || !existing.value) {
          return { status: 404, headers: {}, data: { message: "not found" }, requestId };
        }
        const raw = (typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {})) as Record<string, unknown>;
        // 禁止改 id
        const patch = { ...raw };
        delete patch.id;
        const updated = store.update(table, { id }, camelToSnake(patch));
        if (!updated.ok) {
          return { status: updated.error.status, headers: {}, data: { message: updated.error.message }, requestId };
        }
        const fetched = store.selectOne(table, { id });
        if (!fetched.ok || !fetched.value) {
          return { status: 500, headers: {}, data: { message: "re-fetch" }, requestId };
        }
        return { status: 200, headers: {}, data: snakeToCamel(fetched.value), requestId };
      }

      if (method === "DELETE") {
        if (READONLY_TABLES.has(table)) {
          return { status: 403, headers: {}, data: { message: "readonly resource" }, requestId };
        }
        const existing = store.selectOne(table, { id });
        if (!existing.ok || !existing.value) {
          return { status: 404, headers: {}, data: { message: "not found" }, requestId };
        }
        const removed = store.remove(table, { id });
        if (!removed.ok) {
          return { status: removed.error.status, headers: {}, data: { message: removed.error.message }, requestId };
        }
        return { status: 204, headers: {}, data: null, requestId };
      }

      return { status: 404, headers: {}, data: { message: "method not allowed" }, requestId };
    },
  };
}

// 导出方便测试访问
export const _UUID_RE = UUID_RE;
