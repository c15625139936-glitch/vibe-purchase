// src/mock.test.ts · 覆盖 store / transport / memory-db 所有错误码和资源
import { describe, it, expect, beforeEach } from "vitest";
import { createMockTransport, seedDataset, InMemoryStore, createModelTransport, MemoryDbClient } from "./index.js";
import { models } from "@vibe-purchase/model";
import type { IHttpTransport, THttpMethod } from "@vibe-purchase/request";

function uuid() { return crypto.randomUUID(); }

// 每个 describe 独立 store，不共享状态
function freshStore(): InMemoryStore {
  return new InMemoryStore(models);
}
function seedFresh(): { transport: IHttpTransport; store: InMemoryStore } {
  const store = freshStore();
  seedDataset(store);
  return { store, transport: createModelTransport(store) };
}

const BASE = "http://mock";
const req = (transport: IHttpTransport, path: string, method: THttpMethod = "GET", body?: unknown) =>
  transport.request({ url: `${BASE}${path}`, method, body: body as Record<string, unknown> | undefined, requestId: uuid() });

// ─── 1. store 错误码 ────────────────────────────────────────────
describe("mock · store 错误码", () => {
  it("unique 冲突 → 409", () => {
    const s = freshStore();
    s.insert("supplier", { id: uuid(), supplier_code: "SUP0001", credit_code: "91X", name: "A", grade: "A", status: "active", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    const r = s.insert("supplier", { id: uuid(), supplier_code: "SUP0001", credit_code: "91Y", name: "B", grade: "B", status: "draft", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    expect(r).toMatchObject({ ok: false, error: { status: 409 } });
  });

  it("pk 重复 → 409", () => {
    const s = freshStore();
    const id = uuid();
    s.insert("supplier", { id, supplier_code: "SUP0001", credit_code: "91X", name: "A", grade: "A", status: "active", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    const r = s.insert("supplier", { id, supplier_code: "SUP0002", credit_code: "91Y", name: "B", grade: "B", status: "draft", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    expect(r).toMatchObject({ ok: false, error: { status: 409, code: "conflict" } });
  });

  it("非法 body (schema) → 400", () => {
    const s = freshStore();
    // supplier_code 正则 /^SUP\d{4}$/，这里 SUP000 不合规
    const r = s.insert("supplier", { id: uuid(), supplier_code: "SUP000", credit_code: "91X", name: "A", grade: "A", status: "active", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    expect(r).toMatchObject({ ok: false, error: { status: 400, code: "validation" } });
  });

  it("外键不存在 → 400", () => {
    const s = freshStore();
    const fakeUuid = uuid();
    const r = s.insert("material", { id: uuid(), material_code: "M1", name: "x", category_id: fakeUuid, unit: "kg", status: "draft", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    expect(r).toMatchObject({ ok: false, error: { status: 400, code: "validation" } });
  });

  it("get/update/remove 不存在 → 404", () => {
    const s = freshStore();
    const fake = uuid();
    // update 找不到
    const u = s.update("supplier", { id: fake }, { name: "new" });
    expect(u).toMatchObject({ ok: false, error: { status: 404 } });
    // remove 找不到
    const r = s.remove("supplier", { id: fake });
    expect(r).toMatchObject({ ok: false, error: { status: 404 } });
  });

  it("remove 被外键引用 → 403", () => {
    const { store } = seedFresh();
    const list = store.select("supplier");
    expect(list.ok).toBe(true);
    if (!list.ok) throw new Error("no supplier");
    expect(list.value.length).toBeGreaterThan(0);
    const firstId = list.value[0]!.id;
    const r = store.remove("supplier", { id: firstId });
    expect(r).toMatchObject({ ok: false, error: { status: 403 } });
  });
});

// ─── 2. memory-db 完整 IFilter 支持 ────────────────────────────
describe("mock · memory-db IFilter", () => {
  it("eq / ne / in / like / isNull 全部支持", async () => {
    const { store } = seedFresh();
    const client = new MemoryDbClient(store);

    // eq
    const eq = await client.select("supplier", { field: "supplier_code", op: "eq", value: "SUP0001" });
    expect(eq.ok && eq.value.rows.length).toBe(1);

    // ne
    const ne = await client.select("supplier", { field: "supplier_code", op: "ne", value: "SUP0001" });
    expect(ne.ok && ne.value.rows.length).toBeGreaterThan(0);

    // in
    const inr = await client.select("supplier", { field: "supplier_code", op: "in", value: ["SUP0001", "SUP0002"] });
    expect(inr.ok && inr.value.rows.length).toBe(2);

    // like
    const like = await client.select("supplier", { field: "name", op: "like", value: "北京" });
    expect(like.ok && like.value.rows.length).toBe(1);

    // isNull — material_category.parent_id 是 nullable 自引用
    const isNull = await client.selectOne("material_category", { field: "parent_id", op: "isNull" });
    expect(isNull.ok).toBe(true);
  });

  it("and / or 组合 filter", async () => {
    const { store } = seedFresh();
    const client = new MemoryDbClient(store);

    const andR = await client.select("supplier", {
      and: [
        { field: "grade", op: "eq", value: "A" },
        { field: "status", op: "eq", value: "active" },
      ],
    });
    expect(andR.ok && andR.value.rows.length).toBe(1);  // SUP0001 是 A/active

    const orR = await client.select("supplier", {
      or: [
        { field: "grade", op: "eq", value: "A" },
        { field: "grade", op: "eq", value: "B" },
      ],
    });
    expect(orR.ok && orR.value.rows.length).toBe(2);
  });
});

// ─── 3. 六张表 list/get 覆盖 ────────────────────────────────────
describe("mock · transport — 六张表 list/get", () => {
  let t: IHttpTransport;
  beforeEach(() => { ({ transport: t } = seedFresh()); });

  const SIX_TABLES: Array<{ path: string; minTotal: number }> = [
    { path: "/api/suppliers", minTotal: 2 },
    { path: "/api/material-categories", minTotal: 2 },
    { path: "/api/materials", minTotal: 2 },
    { path: "/api/pricing", minTotal: 2 },
    { path: "/api/contracts", minTotal: 2 },
    { path: "/api/contract-items", minTotal: 2 },
  ];

  for (const { path, minTotal } of SIX_TABLES) {
    it(`GET ${path} → 200 + items + total >= ${minTotal}`, async () => {
      const r = await req(t, path);
      expect(r.status).toBe(200);
      const d = r.data as { items: unknown[]; total: number; limit: number; offset: number };
      expect(Array.isArray(d.items)).toBe(true);
      expect(d.total).toBeGreaterThanOrEqual(minTotal);
      expect(typeof d.limit).toBe("number");
      expect(typeof d.offset).toBe("number");
    });
  }

  it("GET 每张表第一个 :id → 200，不存在 → 404", async () => {
    for (const { path } of SIX_TABLES) {
      const list = await req(t, path);
      const items = (list.data as { items: Record<string, unknown>[] }).items;
      expect(items.length).toBeGreaterThan(0);
      const id = items[0]!.id as string;
      const got = await req(t, `${path}/${id}`);
      expect(got.status).toBe(200);

      const nf = await req(t, `${path}/${uuid()}`);
      expect(nf.status).toBe(404);
    }
  });
});

// ─── 4. create / update / remove 全量 ────────────────────────────
describe("mock · transport — 写操作", () => {
  let t: IHttpTransport;
  beforeEach(() => { ({ transport: t } = seedFresh()); });

  it("POST /suppliers → 201 + Location header", async () => {
    const body = { supplierCode: "SUP9999", creditCode: "91999999999999999X", name: "新供应商", grade: "C", status: "draft" };
    const r = await req(t, "/api/suppliers", "POST", body);
    expect(r.status).toBe(201);
    expect(r.headers).toHaveProperty("Location");
    const d = r.data as Record<string, unknown>;
    expect(d.supplierCode).toBe("SUP9999");
  });

  it("POST schema 非法 → 400", async () => {
    // supplierCode 不是 SUP\d{4} → 正则失败
    const r = await req(t, "/api/suppliers", "POST", { supplierCode: "BAD", creditCode: "91X", name: "x" });
    expect(r.status).toBe(400);
  });

  it("PUT /suppliers/:id → 200；不存在 → 404", async () => {
    const list = await req(t, "/api/suppliers");
    const id = (list.data as { items: Record<string, unknown>[] }).items[0]!.id as string;
    const r = await req(t, `/api/suppliers/${id}`, "PUT", { name: "改名供应商" });
    expect(r.status).toBe(200);
    const nf = await req(t, `/api/suppliers/${uuid()}`, "PUT", { name: "x" });
    expect(nf.status).toBe(404);
  });

  it("DELETE /suppliers/:id (空 store) → 204", async () => {
    const empty = new InMemoryStore(models);
    const et = createModelTransport(empty);
    empty.insert("supplier", { id: uuid(), supplier_code: "SUP1111", credit_code: "911", name: "alone", grade: "A", status: "active", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    const list = await req(et, "/api/suppliers");
    const id = (list.data as { items: Record<string, unknown>[] }).items[0]!.id as string;
    const r = await req(et, `/api/suppliers/${id}`, "DELETE");
    expect(r.status).toBe(204);
  });

  it("DELETE 不存在 → 404", async () => {
    const r = await req(t, `/api/suppliers/${uuid()}`, "DELETE");
    expect(r.status).toBe(404);
  });
});

// ─── 5. readonly 资源 (contract-items) → 403 ────────────────────
describe("mock · transport — readonly 资源", () => {
  let t: IHttpTransport;
  beforeEach(() => { ({ transport: t } = seedFresh()); });

  it("POST /contract-items → 403", async () => {
    const r = await req(t, "/api/contract-items", "POST", {});
    expect(r.status).toBe(403);
  });
  it("PUT /contract-items/:id → 403", async () => {
    const list = await req(t, "/api/contract-items");
    const id = (list.data as { items: Record<string, unknown>[] }).items[0]!.id as string;
    const r = await req(t, `/api/contract-items/${id}`, "PUT", { remark: "no" });
    expect(r.status).toBe(403);
  });
  it("DELETE /contract-items/:id → 403", async () => {
    const list = await req(t, "/api/contract-items");
    const id = (list.data as { items: Record<string, unknown>[] }).items[0]!.id as string;
    const r = await req(t, `/api/contract-items/${id}`, "DELETE");
    expect(r.status).toBe(403);
  });
});

// ─── 6. 分页 + keyword ──────────────────────────────────────────
describe("mock · transport — 分页/q", () => {
  let t: IHttpTransport;
  beforeEach(() => { ({ transport: t } = seedFresh()); });

  it("limit + offset 生效", async () => {
    const all = await req(t, "/api/suppliers");
    const total = (all.data as { total: number }).total;
    const page = await req(t, "/api/suppliers?limit=1&offset=0");
    const d = page.data as { items: unknown[]; total: number; limit: number; offset: number };
    expect(d.items.length).toBe(1);
    expect(d.total).toBe(total);
    expect(d.limit).toBe(1);
    expect(d.offset).toBe(0);
  });

  it("q keyword 过滤", async () => {
    const r = await req(t, "/api/suppliers?q=北京");
    const d = r.data as { items: Record<string, unknown>[] };
    expect(d.items.length).toBe(1);
    expect(d.items[0]!.name).toContain("北京");
  });

  it("sort 降序", async () => {
    const r = await req(t, "/api/suppliers?sort=-supplierCode");
    const items = (r.data as { items: Record<string, unknown>[] }).items;
    expect(items[0]!.supplierCode).toBe("SUP0002");  // 数字大的在前
  });
});

// ─── 7. contract submit / export 自定义动作 ──────────────────────
describe("mock · transport — contract custom actions", () => {
  let t: IHttpTransport;
  beforeEach(() => { ({ transport: t } = seedFresh()); });

  it("POST /contracts/:id/submit (draft) → 200 + status=submitted", async () => {
    // seed 里 CTR1 是 draft
    const list = await req(t, "/api/contracts");
    const items = (list.data as { items: Record<string, unknown>[] }).items;
    const draft = items.find((c) => c.status === "draft")!;
    const r = await req(t, `/api/contracts/${draft.id}/submit`, "POST");
    expect(r.status).toBe(200);
    const got = r.data as Record<string, unknown>;
    expect(got.status).toBe("submitted");
  });

  it("POST /contracts/:id/submit (already submitted) → 409", async () => {
    const list = await req(t, "/api/contracts");
    const items = (list.data as { items: Record<string, unknown>[] }).items;
    const sub = items.find((c) => c.status === "submitted")!;
    const r = await req(t, `/api/contracts/${sub.id}/submit`, "POST");
    expect(r.status).toBe(409);
  });

  it("GET /contracts/:id/export → 200 + filename + content", async () => {
    const list = await req(t, "/api/contracts");
    const items = (list.data as { items: Record<string, unknown>[] }).items;
    const r = await req(t, `/api/contracts/${items[0]!.id}/export`, "GET");
    expect(r.status).toBe(200);
    const d = r.data as { filename: string; content: string; contentType: string };
    expect(d.filename).toMatch(/\.csv$/);
    expect(d.contentType).toBe("text/csv");
    expect(d.content.length).toBeGreaterThan(0);
  });
});
