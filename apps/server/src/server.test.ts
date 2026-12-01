// src/server.test.ts · S13 BFF e2e — 每个测试独立 createServer + 监听随机端口
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { createServer } from "./server.js";
import { authStore } from "./auth.js";
import type { IncomingMessage } from "node:http";

// contracts.loginSchema password min=8
const GOOD_PW = "password123";
const BAD_PW = "wrongpassword";

let PORT = 0;
let server: http.Server;

async function req(path: string, method: string = "GET", body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: any; headers: Record<string, string>; }> {
  return new Promise((resolve, reject) => {
    const data = body !== undefined ? JSON.stringify(body) : undefined;
    const req = http.request({ hostname: "localhost", port: PORT, path, method, headers: { ...headers, "content-type": "application/json" } }, (res: IncomingMessage) => {
      const chunks: Buffer[] = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf-8");
        let parsed: any = raw;
        try { parsed = raw ? JSON.parse(raw) : null; } catch { /* 保留 raw */ }
        resolve({
          status: res.statusCode ?? 0,
          body: parsed,
          headers: Object.fromEntries(Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v[0] ?? "" : v ?? ""])),
        });
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

beforeAll(async () => {
  authStore.clear();
  server = createServer();
  await new Promise<void>((r) => server.listen(0, () => { const a = server.address(); if (a && typeof a === "object") PORT = a.port; r(); }));
});
afterAll(async () => { await new Promise<void>((r) => server.close(() => r())); });

// ─── health ───
describe("S13 BFF — /health", () => {
  it("GET → 200 + ok + x-request-id", async () => {
    const r = await req("/health");
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
    expect(r.headers["x-request-id"]).toBeTruthy();
  });
});

// ─── openapi.json ───
describe("S13 BFF — /api/openapi.json", () => {
  it("GET → 200 + openapi=3.0.3 + paths", async () => {
    const r = await req("/api/openapi.json");
    expect(r.status).toBe(200);
    expect(r.body.openapi).toBe("3.0.3");
    expect(typeof r.body.paths).toBe("object");
    expect(Object.keys(r.body.paths).length).toBeGreaterThanOrEqual(10);
  });
});

// ─── /api/docs ───
describe("S13 BFF — /api/docs", () => {
  it("GET → 200 HTML + swagger", async () => {
    const r = await req("/api/docs");
    expect(r.status).toBe(200);
    expect(typeof r.body).toBe("string");
    expect((r.body as string)).toContain("swagger-ui");
  });
});

// ─── scenario ───
describe("S13 BFF — scenario", () => {
  it("GET /scenario/empty → 200 + null", async () => {
    const r = await req("/scenario/empty");
    expect(r.status).toBe(200);
    expect(r.body).toBeNull();
  });
  it("GET /scenario/error500 → 500 + errorBody", async () => {
    const r = await req("/scenario/error500");
    expect(r.status).toBe(500);
    expect(r.body.code).toBe("server");
    expect(r.headers["x-request-id"]).toBeTruthy();
  });
  it("GET /scenario/slow → 200 + ok (≥2s)", async () => {
    const start = Date.now();
    const r = await req("/scenario/slow");
    const dur = Date.now() - start;
    expect(r.status).toBe(200);
    expect(dur).toBeGreaterThanOrEqual(1800);
  });
});

// ─── auth register ───
describe("S13 BFF — /api/auth/register", () => {
  it("POST 合法 → 201 + user", async () => {
    const r = await req("/api/auth/register", "POST", { username: "alice_bff", password: GOOD_PW, displayName: "Alice" });
    expect(r.status).toBe(201);
    expect(r.body.data.username).toBe("alice_bff");
    expect(r.body.data.id).toBeTruthy();
  });
  it("POST 重复 → 409", async () => {
    const r = await req("/api/auth/register", "POST", { username: "alice_bff", password: GOOD_PW });
    expect(r.status).toBe(409);
  });
  it("POST 缺字段 → 400 validation", async () => {
    const r = await req("/api/auth/register", "POST", { username: "x" });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe("validation");
  });
});

// ─── auth login ───
describe("S13 BFF — /api/auth/login + Bearer", () => {
  it("POST 正确密码 → 200 + session", async () => {
    const r = await req("/api/auth/login", "POST", { username: "alice_bff", password: GOOD_PW });
    expect(r.status).toBe(200);
    expect(r.body.data.accessToken).toBeTruthy();
    expect(r.body.data.expiresIn).toBeGreaterThan(0);
  });
  it("POST 错误密码 → 401", async () => {
    const r = await req("/api/auth/login", "POST", { username: "alice_bff", password: BAD_PW });
    expect(r.status).toBe(401);
  });
  it("GET /api/auth/me 无 Bearer → 401", async () => {
    const r = await req("/api/auth/me");
    expect(r.status).toBe(401);
  });
  it("GET /api/auth/me 有 Bearer → 200", async () => {
    const login = await req("/api/auth/login", "POST", { username: "alice_bff", password: GOOD_PW });
    const token = login.body.data.accessToken;
    const r = await req("/api/auth/me", "GET", undefined, { Authorization: `Bearer ${token}` });
    expect(r.status).toBe(200);
    expect(r.body.data.username).toBe("alice_bff");
  });
});

// ─── 资源透传 ───
describe("S13 BFF — /api/* 透传", () => {
  let token: string;
  beforeAll(async () => {
    await req("/api/auth/register", "POST", { username: "bob_bff", password: GOOD_PW, displayName: "Bob" });
    const l = await req("/api/auth/login", "POST", { username: "bob_bff", password: GOOD_PW });
    token = l.body.data.accessToken;
  });

  it("GET /api/suppliers → 200 + items + total + Bearer 必需", async () => {
    const nf = await req("/api/suppliers");
    expect(nf.status).toBe(401);

    const r = await req("/api/suppliers", "GET", undefined, { Authorization: `Bearer ${token}` });
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.items)).toBe(true);
    expect(typeof r.body.total).toBe("number");
  });

  it("POST /api/suppliers 非法 → 400 validation", async () => {
    const r = await req("/api/suppliers", "POST", { supplierCode: "BAD" }, { Authorization: `Bearer ${token}` });
    expect(r.status).toBe(400);
  });
});

// ─── Idempotency-Key ───
describe("S13 BFF — Idempotency-Key", () => {
  let token: string;
  beforeAll(async () => {
    await req("/api/auth/register", "POST", { username: "carol_bff", password: GOOD_PW, displayName: "Carol" });
    const l = await req("/api/auth/login", "POST", { username: "carol_bff", password: GOOD_PW });
    token = l.body.data.accessToken;
  });

  it("相同 key 两次 POST → 第二次 x-idempotent-replayed=1", async () => {
    const key = "idem-001-" + Date.now();
    const headers = { Authorization: `Bearer ${token}`, "Idempotency-Key": key };
    const body = { supplierCode: "SUP9901", creditCode: "91999999999999999X", name: "幂等供应商", grade: "A", status: "draft" };
    const first = await req("/api/suppliers", "POST", body, headers);
    expect(first.status).toBe(201);
    expect(first.headers["x-idempotent-replayed"]).toBe("0");

    const second = await req("/api/suppliers", "POST", body, headers);
    expect(second.status).toBe(first.status);
    expect(second.headers["x-idempotent-replayed"]).toBe("1");
    expect(second.body.supplierCode).toBe("SUP9901");
  });
});

// ─── 404 兜底 ───
describe("S13 BFF — 404", () => {
  it("不存在路径 → 404 + errorBody", async () => {
    const r = await req("/no-such-path");
    expect(r.status).toBe(404);
    expect(r.body.code).toBe("notFound");
    expect(r.headers["x-request-id"]).toBeTruthy();
  });
});
