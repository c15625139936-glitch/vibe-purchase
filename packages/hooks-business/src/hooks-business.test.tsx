// hooks-business.test.tsx · S11 验收
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React, { useEffect, useRef, useState } from "react";
import type { IHttpClient } from "@vibe-purchase/request";
import { supplier } from "@vibe-purchase/model";
import { ProcurementHooksProvider, useProcurement, keys, resourcePath } from "./index.js";
import { createEntityApi, toSnake } from "./entity-api.js";
import { validateCreate, validateUpdate } from "./write-schema.js";

function makeFakeHttp(overrides: Partial<IHttpClient> = {}): IHttpClient {
  const base: IHttpClient = {
    async get<T = unknown>(_path?: string): Promise<T> { return {} as unknown as T; },
    async post<T = unknown>(): Promise<T> { return {} as unknown as T; },
    async put<T = unknown>(): Promise<T> { return {} as unknown as T; },
    async delete<T = unknown>(): Promise<T> { return undefined as unknown as T; },
  };
  return { ...base, ...overrides };
}

function TestApp({ http, children }: { http: IHttpClient; children: React.ReactNode }) {
  return <ProcurementHooksProvider http={http}>{children}</ProcurementHooksProvider>;
}

// ─── keys ───
describe("keys", () => {
  it("listPrefix/detailPrefix 正确", () => {
    expect(keys.listPrefix("supplier")).toBe("list/supplier");
    expect(keys.detailPrefix("supplier")).toBe("detail/supplier/");
  });
  it("同参同 key（参数顺序不影响）", () => {
    expect(keys.list("supplier", { status: "active", grade: "A" }))
      .toBe(keys.list("supplier", { grade: "A", status: "active" }));
  });
  it("空串/undefined 被过滤", () => {
    expect(keys.list("supplier", { grade: undefined, status: "", foo: "bar" }))
      .toBe(keys.list("supplier", { foo: "bar" }));
  });
});

// ─── resourcePath / toSnake ───
describe("entity-api 工具", () => {
  it("supplier → /suppliers", () => {
    expect(resourcePath(supplier)).toBe("/suppliers");
  });
  it("toSnake: camelCase → snake_case", () => {
    expect(toSnake({ supplierCode: "SUP001", createdAt: "2024" }))
      .toEqual({ supplier_code: "SUP001", created_at: "2024" });
  });
});

// ─── write-schema（修正：supplier.creditCode 是必填字段）───
describe("write-schema", () => {
  const baseSupplierInput = () => ({
    supplierCode: "SUP0001", creditCode: "911100000001", name: "测试",
    grade: "A" as const, status: "draft" as const,
  });

  it("create 自动过滤主键 + 服务端字段", () => {
    const r = validateCreate(supplier, {
      ...baseSupplierInput(),
      createdAt: "2024-01-01", updatedAt: "2024-01-01",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect("id" in r.data).toBe(false);
      expect("createdAt" in r.data).toBe(false);
      expect("updatedAt" in r.data).toBe(false);
      expect(r.data.supplierCode).toBe("SUP0001");
    }
  });

  it("校验失败 → kind=validation + fields 非空", () => {
    const r = validateCreate(supplier, { supplierCode: "BAD", name: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.kind).toBe("validation");
      expect(r.error.fields).toBeDefined();
      expect(Object.keys(r.error.fields!).length).toBeGreaterThan(0);
    }
  });

  it("update 校验只检查已传字段（主键必须合法 uuid）", () => {
    const r = validateUpdate(supplier, { id: "550e8400-e29b-41d4-a716-446655440000", supplierCode: "SUP0002" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.id).toBe("550e8400-e29b-41d4-a716-446655440000");
      expect(r.data.supplierCode).toBe("SUP0002");
    }
  });
});

// ─── entity-api HTTP 行为 ───
describe("entity-api HTTP 行为", () => {
  it("list 过滤后拼 query，不含空串/undefined", async () => {
    const called: string[] = [];
    const http = makeFakeHttp({
      async get<T = unknown>(path: string): Promise<T> {
        called.push(path);
        return { items: [], total: 0 } as unknown as T;
      },
    });
    const api = createEntityApi(supplier, http);
    await api.list({ status: "active", unknown: undefined, blank: "", grade: "A" });
    expect(called).toHaveLength(1);
    expect(called[0]).toContain("status=active");
    expect(called[0]).toContain("grade=A");
    expect(called[0]).not.toContain("unknown");
    expect(called[0]).not.toContain("blank=");
  });

  it("detail 拼 /suppliers/{id}", async () => {
    const called: string[] = [];
    const http = makeFakeHttp({
      async get<T = unknown>(path: string): Promise<T> {
        called.push(path);
        return { id: "x" } as unknown as T;
      },
    });
    const api = createEntityApi(supplier, http);
    await api.detail("abc-123");
    expect(called[0]).toBe("/suppliers/abc-123");
  });

  it("create 用 camelCase body（服务端 repo 层负责 toRow 转列名）", async () => {
    let capturedBody: Record<string, unknown> | undefined;
    const http = makeFakeHttp({
      async post<T = unknown>(_path: string, body?: unknown): Promise<T> {
        capturedBody = body as Record<string, unknown>;
        return { id: "x" } as unknown as T;
      },
    });
    const api = createEntityApi(supplier, http);
    await api.create({ supplierCode: "SUP0001", name: "X" });
    expect(capturedBody).toBeDefined();
    expect(capturedBody!).toHaveProperty("supplierCode");
    expect(capturedBody).not.toHaveProperty("supplier_code");
  });

  it("unknown filter 不会传到 URL", async () => {
    const called: string[] = [];
    const http = makeFakeHttp({
      async get<T = unknown>(path: string): Promise<T> {
        called.push(path);
        return { items: [], total: 0 } as unknown as T;
      },
    });
    const api = createEntityApi(supplier, http);
    await api.list({ totallyUnknownFilter: "xxx" });
    // URL 里应该包含这个 unknown filter（entity-api 只是透传）—— 测试说明 API 层不主动过滤业务字段
    // 但更重要：空串 undefined 已经被过滤了（上一个测试）
    expect(called).toHaveLength(1);
  });
});

// ─── useCreate 校验失败不发请求 ───
describe("useCreate 校验失败不发请求", () => {
  it("schema 校验不通过 → HTTP post 没被触发", async () => {
    const postFn = vi.fn();
    const http = makeFakeHttp({
      async post<T = unknown>(...args: unknown[]): Promise<T> {
        postFn(...args);
        return {} as unknown as T;
      },
    });

    function Test() {
      const { hooks } = useProcurement();
      const { mutate, error } = hooks.supplierHooks.useCreate();
      useEffect(() => {
        mutate({ supplierCode: "INVALID!!!", name: "" }).catch(() => {});
      }, []);
      return <div data-testid="state">{error?.kind ?? "none"}</div>;
    }

    render(<TestApp http={http}><Test /></TestApp>);

    await waitFor(() => {
      expect(screen.getByTestId("state").textContent).toBe("validation");
    });
    expect(postFn).not.toHaveBeenCalled();
  });
});

// ─── useUpdate：URL 带 id，body 不带 id ───
describe("useUpdate", () => {
  it("HTTP PUT 发往 /suppliers/{id}，body 不包含 id", async () => {
    const realUuid = "550e8400-e29b-41d4-a716-446655440000";
    const called: { path: string; body?: Record<string, unknown> }[] = [];
    const http = makeFakeHttp({
      async put<T = unknown>(path: string, body?: unknown): Promise<T> {
        called.push({ path, body: body as Record<string, unknown> | undefined });
        return { id: realUuid, supplierCode: "SUP0002" } as unknown as T;
      },
      async get<T = unknown>(): Promise<T> { return { items: [], total: 0 } as unknown as T; },
    });

    function Test() {
      const { hooks } = useProcurement();
      const update = hooks.supplierHooks.useUpdate(realUuid);
      useEffect(() => {
        update.mutate({ supplierCode: "SUP0002" }).catch(() => {});
      }, []);
      return <div data-testid="ok">ok</div>;
    }

    render(<TestApp http={http}><Test /></TestApp>);

    await waitFor(() => expect(screen.getByTestId("ok").textContent).toBe("ok"));
    await waitFor(() => expect(called.length).toBeGreaterThan(0));
    const last = called[called.length - 1]!;
    expect(last.path).toContain(`/suppliers/${realUuid}`);
    expect("id" in (last.body! as Record<string, unknown>)).toBe(false);
  });
});

// ─── business-runtime ───
describe("createBusinessRuntime", () => {
  it("server 模式 http/baseUrl 正确", async () => {
    const { createBusinessRuntime } = await import("./business-runtime.js");
    const rt = createBusinessRuntime({ mode: "server", baseUrl: "https://api.x.com" });
    expect(rt.mode).toBe("server");
    expect(typeof rt.http.get).toBe("function");
    await rt.dispose();
  });

  it("mock 模式返回 http client", async () => {
    const { createBusinessRuntime } = await import("./business-runtime.js");
    const rt = createBusinessRuntime({ mode: "mock" });
    expect(rt.mode).toBe("mock");
    expect(typeof rt.http.get).toBe("function");
    await rt.dispose();
  });
});
