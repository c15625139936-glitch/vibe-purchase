import { describe, it, expect } from "vitest";
import { createMockRuntime } from "./runtime-mock.js";

describe("runtime-mock", () => {
  it("health 返回 provider 列表", async () => {
    const rt = createMockRuntime();
    const health = await rt.health();
    expect(Array.isArray(health)).toBe(true);
    expect(health.length).toBeGreaterThan(0);
    await rt.dispose();
  });

  it("惰性 + 缓存", async () => {
    const rt = createMockRuntime();
    const db = await rt.capability("db");
    const db2 = await rt.capability("db");
    expect(db).toBe(db2);
    await rt.dispose();
  });

  it("db 能跑 selectOne", async () => {
    const rt = createMockRuntime();
    const db = (await rt.capability("db")) as import("@vibe-purchase/db-core").IDbClient;
    const r = await db.selectOne("supplier", { field: "id", op: "eq", value: "nonexistent" });
    expect(r.ok).toBe(true);
    await rt.dispose();
  });

  it("http 能跑 GET", async () => {
    const rt = createMockRuntime();
    const http = (await rt.capability("http")) as import("@vibe-purchase/request").IHttpClient;
    const data = await http.get<{ items: unknown[]; total: number }>("/suppliers");
    expect(Array.isArray(data.items)).toBe(true);
    await rt.dispose();
  });

  it("dispose 后 capability 拒取", async () => {
    const rt = createMockRuntime();
    await rt.dispose();
    await expect(rt.capability("db")).rejects.toThrow();
  });
});
