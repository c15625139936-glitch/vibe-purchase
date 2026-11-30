// src/mock.test.ts
import { describe, it, expect } from "vitest";
import { createMockTransport } from "./index.js";
import type { IHttpTransport } from "@vibe-purchase/request";

function uuid() { return crypto.randomUUID(); }

describe("mock · store 状态码", () => {
  it("unique 冲突返回 409", () => {
    const { store } = createMockTransport();
    const code = `SUP${Math.floor(Math.random() * 9000 + 1000)}`;
    store.insert("supplier", { supplier_code: code, name: "A", credit_code: "91X" });
    const r = store.insert("supplier", { supplier_code: code, name: "B", credit_code: "91Y" });
    expect(r).toMatchObject({ ok: false, error: { status: 409 } });
  });

  it("外键不存在返回 400", () => {
    const { store } = createMockTransport();
    const r = store.insert("material", {
      material_code: "M1", name: "x", category_id: uuid(), unit: "kg",
    });
    expect(r).toMatchObject({ ok: false, error: { status: 400 } });
  });

  it("删除被引用返回 403", () => {
    const { store } = createMockTransport();
    const supId = uuid();
    store.insert("supplier", { id: supId, supplier_code: "SUP0001", name: "A", credit_code: "91X" });
    const catId = uuid();
    store.insert("material_category", { id: catId, category_code: "CAT0001", name: "x" });
    const matId = uuid();
    store.insert("material", { id: matId, material_code: "M1", name: "x", category_id: catId, unit: "kg" });
    store.insert("pricing", { id: uuid(), supplier_id: supId, material_id: matId, unit_price: "100.0000", effective_from: "2026-01-01" });
    const r = store.remove("material", { id: matId });
    expect(r).toMatchObject({ ok: false, error: { status: 403 } });
  });
});

describe("mock · model-transport REST", () => {
  async function create(): Promise<{ transport: IHttpTransport; requestId: string }> {
    const { transport } = createMockTransport();
    // 先 seed 一个 supplier
    await transport.request({
      url: "http://mock/api/suppliers",
      method: "POST",
      body: { supplierCode: "SUP0001", name: "A", creditCode: "91X" },
      requestId: uuid(),
    });
    return { transport, requestId: uuid() };
  }

  it("POST /suppliers → 201", async () => {
    const { transport } = await create();
    const r = await transport.request({
      url: "http://mock/api/suppliers",
      method: "POST", body: { supplierCode: "SUP0002", name: "B", creditCode: "91Y" },
      requestId: uuid(),
    });
    expect(r.status).toBe(201);
    const d = r.data as Record<string, unknown>;
    expect(d.supplierCode).toBe("SUP0002");
  });

  it("GET /suppliers → 200 + items", async () => {
    const { transport } = await create();
    const r = await transport.request({
      url: "http://mock/api/suppliers",
      method: "GET", requestId: uuid(),
    });
    expect(r.status).toBe(200);
    const d = r.data as { items: unknown[]; total: number };
    expect(d.items.length).toBeGreaterThanOrEqual(1);
  });

  it("GET /suppliers/:id → 200；不存在 → 404", async () => {
    const { transport } = await create();
    const list = await transport.request({ url: "http://mock/api/suppliers", method: "GET", requestId: uuid() });
    const items = (list.data as { items: Record<string, unknown>[] }).items;
    const id = items[0]!.id as string;
    const r = await transport.request({ url: `http://mock/api/suppliers/${id}`, method: "GET", requestId: uuid() });
    expect(r.status).toBe(200);

    const nf = await transport.request({ url: "http://mock/api/suppliers/nope", method: "GET", requestId: uuid() });
    expect(nf.status).toBe(404);
  });

  it("DELETE /suppliers/:id → 204", async () => {
    const { transport } = await create();
    const list = await transport.request({ url: "http://mock/api/suppliers", method: "GET", requestId: uuid() });
    const id = (list.data as { items: Record<string, unknown>[] }).items[0]!.id as string;
    const r = await transport.request({ url: `http://mock/api/suppliers/${id}`, method: "DELETE", requestId: uuid() });
    expect(r.status).toBe(204);
  });
});
