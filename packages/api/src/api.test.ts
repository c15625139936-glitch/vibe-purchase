// api.test.ts · S12 验收
import { describe, it, expect } from "vitest";
import {
  createContext, createApi, registerAllResources, generateOpenAPI,
  apiErrors, mapToApiError, matchRoute, parseQueryString, applyResourcePolicy,
} from "./index.js";
import type { IHttpRequest } from "./types.js";

// ── 统一 req builder ──
function req(method: IHttpRequest["method"], path: string, body?: unknown, query?: Record<string, string>): IHttpRequest {
  return {
    method, path, query: query ?? {}, headers: {}, body: body ?? undefined, requestId: "test-001",
  };
}

// ── Fake repo：内存存储，完全可控 ──
interface IFakeRepo {
  list(filter?: unknown, pagination?: { page?: number; pageSize?: number }): Promise<{ items: unknown[]; total: number }>;
  get(id: string): Promise<unknown | null>;
  create(data: Record<string, unknown>): Promise<unknown>;
  update(id: string, data: Record<string, unknown>): Promise<unknown | null>;
  remove(id: string): Promise<number>;
}

function makeFakeRepo(initial: Record<string, unknown>[] = []): IFakeRepo {
  let items = [...initial];
  return {
    async list(_filter?: unknown, pagination?) {
      const page = pagination?.page ?? 1;
      const pageSize = pagination?.pageSize ?? 20;
      const start = (page - 1) * pageSize;
      return { items: items.slice(start, start + pageSize), total: items.length };
    },
    async get(id: string) { return items.find((i) => (i as { id: string }).id === id) ?? null; },
    async create(data: Record<string, unknown>) {
      const id = (data.id as string) ?? `gen-${Math.random().toString(36).slice(2, 10)}`;
      const created = { ...data, id };
      items.push(created);
      return created;
    },
    async update(id: string, patch: Record<string, unknown>) {
      const idx = items.findIndex((i) => (i as { id: string }).id === id);
      if (idx < 0) return null;
      const merged = { ...(items[idx] as Record<string, unknown>), ...patch, id };
      items[idx] = merged;
      return merged;
    },
    async remove(id: string) {
      const before = items.length;
      items = items.filter((i) => (i as { id: string }).id !== id);
      return before - items.length;
    },
  };
}

function makeApi(fakes: Record<string, IFakeRepo>) {
  const ctx = createContext({ env: "dev", db: {} as never });
  const registry = registerAllResources();
  return createApi({ ctx, registry, repos: fakes });
}

const SUPPLIER_UUID = "550e8400-e29b-41d4-a716-446655440000";

function supplierFakes() {
  return makeFakeRepo([
    { id: SUPPLIER_UUID, supplierCode: "SUP0001", creditCode: "911100000001", name: "测试供应商", grade: "A", status: "draft" },
    { id: "2", supplierCode: "SUP0002", creditCode: "911100000002", name: "其他供应商", grade: "B", status: "active" },
  ]);
}

function contractFakes() {
  return makeFakeRepo([
    { id: "CT-001", contractNo: "PO-2026-000001", title: "合同 1", supplierId: SUPPLIER_UUID, totalAmount: "100000.00", currency: "CNY", status: "draft" },
  ]);
}

// ─── router 纯函数 ───
describe("matchRoute", () => {
  it("GET /api/suppliers → list", () => {
    expect(matchRoute("GET", "/api/suppliers")).toEqual({ resource: "suppliers", actionKey: "list" });
  });
  it("GET /api/suppliers/{id} → get", () => {
    expect(matchRoute("GET", "/api/suppliers/" + SUPPLIER_UUID)?.actionKey).toBe("get");
  });
  it("POST /api/suppliers → create", () => {
    expect(matchRoute("POST", "/api/suppliers")?.actionKey).toBe("create");
  });
  it("POST /api/contracts/{id}/submit → custom:submit", () => {
    const m = matchRoute("POST", "/api/contracts/CT-001/submit");
    expect(m?.actionKey).toBe("custom:submit");
  });
  it("不以 /api/ 开头 → undefined", () => {
    expect(matchRoute("GET", "/suppliers")).toBeUndefined();
  });
});

// ─── query 解析 ───
describe("parseQueryString + applyResourcePolicy", () => {
  it("limit/offset/q 提取正确", () => {
    const q = parseQueryString({ limit: "10", offset: "0", q: "test" });
    expect(q.limit).toBe(10); expect(q.offset).toBe(0); expect(q.q).toBe("test");
  });
  it("unknown filter 进 filters", () => {
    expect(parseQueryString({ status: "active" }).filters).toEqual({ status: "active" });
  });
  it("maxLimit 裁剪", () => {
    const r = applyResourcePolicy(parseQueryString({ limit: "5000" }), { maxLimit: 100 });
    expect(r.pageSize).toBe(100);
  });
  it("非法 limit → 抛 ApiError 400", () => {
    expect(() => parseQueryString({ limit: "abc" })).toThrow();
  });
});

// ─── ApiError 映射 ───
describe("apiErrors + mapToApiError", () => {
  it("ApiError 构造正确", () => {
    const e = apiErrors.conflict("已存在", { field: "supplierCode" });
    expect(e.status).toBe(409); expect(e.kind).toBe("conflict");
  });
  it("mapToApiError 透传 ApiError", () => {
    const e = apiErrors.notFound();
    expect(mapToApiError(e)).toBe(e);
  });
  it("status 404 → kind notFound", () => {
    expect(mapToApiError({ status: 404, message: "不在这里" }).kind).toBe("notFound");
  });
  it("ZodError → kind validation", () => {
    const zodLike = { issues: [{ path: ["name"], message: "Required" }] };
    const mapped = mapToApiError(zodLike);
    expect(mapped.kind).toBe("validation"); expect(mapped.status).toBe(400);
  });
});

// ─── ResourceRegistry ───
describe("ResourceRegistry", () => {
  it("URL 名 → def", () => {
    const reg = registerAllResources();
    expect(reg.findByName("suppliers")?.tableName).toBe("supplier");
    expect(reg.findByName("contract-items")?.policy.actions).toEqual(["list", "get"]);
  });
});

// ─── End-to-end API 行为（fake repo） ───
describe("createApi 端到端", () => {
  it("GET /api/suppliers → 200 + items", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("GET", "/api/suppliers", undefined, { limit: "20" }));
    expect(resp.status).toBe(200);
    const body = resp.body as { items: unknown[]; total: number };
    expect(body.total).toBe(2); expect(body.items).toHaveLength(2);
  });

  it("GET /api/suppliers/{id} 存在 → 200", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("GET", `/api/suppliers/${SUPPLIER_UUID}`));
    expect(resp.status).toBe(200);
  });

  it("GET /api/suppliers/{id} 不存在 → 404", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("GET", `/api/suppliers/00000000-0000-0000-0000-000000000000`));
    expect(resp.status).toBe(404);
    expect((resp.body as { kind: string }).kind).toBe("notFound");
  });

  it("POST /api/suppliers → 201 + Location header", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("POST", "/api/suppliers", { supplierCode: "SUP0099" }));
    expect(resp.status).toBe(201);
    expect(resp.headers?.location).toMatch(/^\/api\/suppliers\//);
    expect((resp.body as { id: string }).id).toBeTruthy();
  });

  it("PUT /api/suppliers/{id} body 不含 id（url 已带）", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("PUT", `/api/suppliers/${SUPPLIER_UUID}`, { id: SUPPLIER_UUID, name: "改名" }));
    expect(resp.status).toBe(200);
    expect((resp.body as { name: string }).name).toBe("改名");
  });

  it("DELETE /api/suppliers/{id} → 204", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("DELETE", `/api/suppliers/${SUPPLIER_UUID}`));
    expect(resp.status).toBe(204);
  });

  it("contract-items 只读 → POST 404", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("POST", "/api/contract-items", { name: "X" }));
    expect(resp.status).toBe(404);
  });

  it("POST /api/contracts/{id}/submit → custom handler → 200", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("POST", `/api/contracts/CT-001/submit`, {}));
    expect(resp.status).toBe(200);
  });

  it("GET /api/contracts/{id}/export → 200 + filename", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("GET", `/api/contracts/CT-001/export`));
    expect(resp.status).toBe(200);
    expect((resp.body as { filename: string }).filename).toMatch(/\.csv$/);
  });

  it("invalid path → 404", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    expect((await api.handle(req("GET", "/health"))).status).toBe(404);
  });

  it("dev 环境自动注入 _meta", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("GET", "/api/suppliers"));
    const body = resp.body as { _meta?: Record<string, unknown> };
    expect(body._meta?.resource).toBe("suppliers");
  });

  it("未知 resource → 404 + kind=notFound", async () => {
    const api = makeApi({ supplier: supplierFakes(), materialCategory: makeFakeRepo(), material: makeFakeRepo(), pricing: makeFakeRepo(), contract: contractFakes(), contractItem: makeFakeRepo() });
    const resp = await api.handle(req("GET", "/api/unknown"));
    expect(resp.status).toBe(404);
    expect((resp.body as { kind: string }).kind).toBe("notFound");
  });
});

// ─── OpenAPI 生成 ───
describe("generateOpenAPI", () => {
  it("生成 OpenAPI 3.0.3 JSON", () => {
    const reg = registerAllResources();
    const spec = generateOpenAPI(reg);
    expect(spec.openapi).toBe("3.0.3");
    expect(spec.info.title).toBeTruthy();
    expect(spec.paths["/api/suppliers"]?.get).toBeDefined();
    expect(spec.paths["/api/suppliers"]?.post).toBeDefined();
    expect(spec.paths["/api/contracts/{id}/submit"]).toBeDefined();
    expect(spec.paths["/api/contracts/{id}/export"]).toBeDefined();
    expect(spec.paths["/api/contract-items"]?.post).toBeUndefined();
    expect(spec.paths["/api/contract-items/{id}"]?.get).toBeDefined();
    expect(spec.components?.schemas).toBeDefined();
  });
});
