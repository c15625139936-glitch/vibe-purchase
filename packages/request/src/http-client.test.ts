// http-client.test.ts · 超时/重试/不重试 POST/错误形状
import { describe, it, expect, vi } from "vitest";
import { createHttpClient, type IHttpTransport, type IHttpResponse } from "./index.js";
import { HttpError } from "./errors.js";

function makeTransport(
  handler: (req: { status: number; headers?: Record<string, string>; data?: unknown; signal?: AbortSignal }) => IHttpResponse | Promise<IHttpResponse>,
): IHttpTransport {
  return {
    async request(req) {
      return handler({ status: 200, signal: req.signal });
    },
  };
}

// ──────────── 成功场景 ────────────
describe("createHttpClient · 成功", () => {
  it("GET 200 直接返回 data", async () => {
    const t: IHttpTransport = {
      async request() {
        return { status: 200, headers: {}, data: { ok: true }, requestId: "" };
      },
    };
    const client = createHttpClient({ transport: t });
    const r = await client.get<{ ok: boolean }>("/api/test");
    expect(r).toEqual({ ok: true });
  });

  it("baseUrl + path 正确拼接", async () => {
    let capturedUrl = "";
    const t: IHttpTransport = {
      async request(req) {
        capturedUrl = req.url;
        return { status: 200, headers: {}, data: {}, requestId: req.requestId };
      },
    };
    const client = createHttpClient({ transport: t, baseUrl: "https://api.example.com/" });
    await client.get("/users");
    expect(capturedUrl).toBe("https://api.example.com/users");
  });

  it("getToken 注入 Authorization header", async () => {
    let capturedHeaders: Record<string, string> = {};
    const t: IHttpTransport = {
      async request(req) {
        capturedHeaders = req.headers ?? {};
        return { status: 200, headers: {}, data: {}, requestId: req.requestId };
      },
    };
    const client = createHttpClient({
      transport: t,
      getToken: async () => "mytoken",
    });
    await client.get("/x");
    expect(capturedHeaders["Authorization"]).toBe("Bearer mytoken");
  });
});

// ──────────── 超时 ────────────
describe("createHttpClient · 超时", () => {
  it("AbortError → HttpError.code='timeout'", async () => {
    const t: IHttpTransport = {
      async request(req) {
        // 不 resolve，让调用方的 AbortController 超时后抛 AbortError
        await new Promise<void>((_, reject) => {
          req.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        });
        return { status: 200, headers: {}, data: {}, requestId: req.requestId };
      },
    };
    const client = createHttpClient({ transport: t, timeoutMs: 10 });
    await expect(client.get("/slow")).rejects.toMatchObject({ code: "timeout" });
  });
});

// ──────────── 重试 ────────────
describe("createHttpClient · 重试策略", () => {
  it("GET 500 → 重试 retries 次后抛 HttpError", async () => {
    let callCount = 0;
    const t: IHttpTransport = {
      async request(req) {
        callCount++;
        return {
          status: 500,
          headers: {},
          data: { message: "boom" },
          requestId: req.requestId,
        };
      },
    };
    const client = createHttpClient({ transport: t, retries: 2 });
    await expect(client.get("/boom")).rejects.toBeInstanceOf(HttpError);
    expect(callCount).toBe(3); // 1 initial + 2 retries
  });

  it("GET 第一次 500 第二次 200 → 成功（重试生效）", async () => {
    let callCount = 0;
    const t: IHttpTransport = {
      async request(req) {
        callCount++;
        if (callCount === 1) {
          return { status: 500, headers: {}, data: {}, requestId: req.requestId };
        }
        return { status: 200, headers: {}, data: { ok: true }, requestId: req.requestId };
      },
    };
    const client = createHttpClient({ transport: t, retries: 2 });
    const r = await client.get("/recovers");
    expect(r).toEqual({ ok: true });
    expect(callCount).toBe(2);
  });

  it("POST 500 → 不重试（POST 默认不在 retryableMethods 内）", async () => {
    let callCount = 0;
    const t: IHttpTransport = {
      async request(req) {
        callCount++;
        return { status: 500, headers: {}, data: {}, requestId: req.requestId };
      },
    };
    const client = createHttpClient({ transport: t, retries: 2 });
    await expect(client.post("/boom")).rejects.toBeInstanceOf(HttpError);
    expect(callCount).toBe(1); // 只调一次
  });

  it("429 → 读 Retry-After header → retryAfterMs 正确", async () => {
    const t: IHttpTransport = {
      async request(req) {
        return {
          status: 429,
          headers: { "retry-after": "60" }, // 60 秒
          data: {},
          requestId: req.requestId,
        };
      },
    };
    const client = createHttpClient({ transport: t, retries: 0 });
    try {
      await client.get("/rate-limited");
    } catch (e) {
      const he = e as HttpError;
      expect(he).toBeInstanceOf(HttpError);
      expect(he.status).toBe(429);
      expect(he.retryAfterMs).toBe(60000);
    }
  });
});

// ──────────── 错误形状归一 ────────────
describe("createHttpClient · HttpError 形状 + status 映射", () => {
  const mk = (status: number) => {
    const t: IHttpTransport = {
      async request(req) {
        return { status, headers: {}, data: {}, requestId: req.requestId };
      },
    };
    return createHttpClient({ transport: t, retries: 0 });
  };

  it("401 → code='auth'", async () => {
    await expect(mk(401).get("/")).rejects.toMatchObject({ code: "auth", status: 401 });
  });
  it("403 → code='permission'", async () => {
    await expect(mk(403).get("/")).rejects.toMatchObject({ code: "permission", status: 403 });
  });
  it("404 → code='notFound'", async () => {
    await expect(mk(404).get("/")).rejects.toMatchObject({ code: "notFound", status: 404 });
  });
  it("409 → code='conflict'", async () => {
    await expect(mk(409).get("/")).rejects.toMatchObject({ code: "conflict", status: 409 });
  });
  it("500 → code='server'", async () => {
    await expect(mk(500).get("/")).rejects.toMatchObject({ code: "server", status: 500 });
  });
});

// ──────────── requestId 贯穿 ────────────
describe("createHttpClient · requestId", () => {
  it("requestId 生成并透传到 HttpError", async () => {
    let capturedRequestId = "";
    const t: IHttpTransport = {
      async request(req) {
        capturedRequestId = req.requestId;
        return { status: 500, headers: {}, data: {}, requestId: req.requestId };
      },
    };
    const client = createHttpClient({ transport: t, retries: 0 });
    try {
      await client.get("/");
    } catch (e) {
      const he = e as HttpError;
      expect(he.requestId).toBe(capturedRequestId);
      expect(he.requestId).toBeTruthy();
    }
  });
});
