// src/server.ts · Node http server + 全部 BFF 路由
import http from "node:http";
import { URL } from "node:url";
import { createLogger, type ILogger } from "@vibe-purchase/log";
import { nodeEnvSource, defineEnv } from "@vibe-purchase/env-config";
import { z } from "zod";

import { createRepositories } from "@vibe-purchase/repo";
import { registerAllResources, createApi, generateOpenAPI } from "@vibe-purchase/api";
import { dataset, DATASET_ORDER } from "@vibe-purchase/mock";
import type { IHttpRequest, IHttpResponse } from "@vibe-purchase/api";
import type { IApiErrorBody, IApiSuccess } from "@vibe-purchase/contracts";
import { registerSchema, loginSchema, type IAuthUser } from "@vibe-purchase/contracts";

import { authStore } from "./auth.js";

// ─── 类型别名 ───
type Headers = Record<string, string>;

// ─── helper：读 body ───
function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf-8");
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve(raw); }
    });
    req.on("error", () => resolve({}));
  });
}

// ─── helper：写响应 ───
function write(res: http.ServerResponse, status: number, body: unknown, headers: Headers = {}) {
  const isObj = body !== null && body !== undefined && typeof body === "object";
  const serialized = isObj ? JSON.stringify(body) : (body == null ? "" : String(body));
  const outHeaders: Headers = {
    "content-type": isObj ? "application/json; charset=utf-8" : "text/plain; charset=utf-8",
    "content-length": String(Buffer.byteLength(serialized)),
    ...headers,
  };
  res.writeHead(status, outHeaders);
  res.end(serialized);
}

function errorBody(code: string, message: string, requestId: string, fields?: Record<string, string[]>): IApiErrorBody {
  return { code: code as never, message, requestId, fields };
}

// ─── 路由正则 ───
const AUTH_REGISTER = /^\/api\/auth\/register$/;
const AUTH_LOGIN = /^\/api\/auth\/login$/;
const AUTH_ME = /^\/api\/auth\/me$/;
const OPENAPI = /^\/api\/openapi\.json$/;
const DOCS = /^\/api\/docs$/;
const HEALTH = /^\/health$/;
const SCENARIO = /^\/scenario\/(empty|error500|slow)$/;

// ─── createApp：装配所有依赖 ───
export interface IAppOptions {
  env?: "dev" | "prod" | "test";
  log?: ILogger;
}

export function createApp(opts: IAppOptions = {}) {
  const env = opts.env ?? (nodeEnvSource()().NODE_ENV as "dev" | "prod" | "test" | undefined) ?? "dev";
  const log = opts.log ?? createLogger({ base: "server", minLevel: env === "prod" ? "info" : "debug" });

  // 装配 repo + api
  const { client, repos } = createRepositories();
  const registry = registerAllResources();

  const api = createApi({
    ctx: { env, log, db: client as unknown as import("@vibe-purchase/db-core").IDbClient, actor: null, requestId: "" },
    registry,
    repos,
  });

  return { env, log, client, repos, registry, api };
}

// ─── seedDemoData：把 packages/mock 的固定 seed 灌进内存库 ───
// dataset 里每行都是 snake_case（store 内部格式），按外键拓扑顺序插入即可。
export async function seedDemoData(client: {
  insert(table: string, row: Record<string, unknown>): Promise<{ ok: boolean; error?: unknown }>;
}): Promise<{ table: string; count: number }[]> {
  const summary: { table: string; count: number }[] = [];
  for (const table of DATASET_ORDER) {
    const rows = (dataset as unknown as Record<string, Record<string, unknown>[]>)[table] ?? [];
    let ok = 0;
    for (const row of rows) {
      const res = await client.insert(table, { ...row });
      if (res.ok) ok += 1;
    }
    summary.push({ table, count: ok });
  }
  return summary;
}

// ─── createServer：返回 Node http.Server ───
export function createServer(app = createApp()) {
  const openapiSpec = generateOpenAPI(app.registry);

  const server = http.createServer(async (req, res) => {
    // ─── CORS 头（所有响应 + preflight） ───
    const origin = req.headers.origin as string | undefined;
    if (origin) {
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("access-control-allow-credentials", "true");
      res.setHeader("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.setHeader("access-control-allow-headers", "content-type,authorization,x-request-id,idempotency-key");
      res.setHeader("access-control-max-age", "86400");
    }
    if ((req.method ?? "GET").toUpperCase() === "OPTIONS") {
      res.writeHead(204); res.end(); return;
    }

    const requestId = req.headers["x-request-id"] as string | undefined ?? crypto.randomUUID();
    res.setHeader("x-request-id", requestId);

    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const pathname = url.pathname;
    const method = (req.method ?? "GET").toUpperCase();

    app.log.debug(`→ ${method} ${pathname}`, { requestId });

    try {
      // ─── 1. Bearer 解析（除公开路由） ───
      const publicPaths = [
        AUTH_REGISTER, AUTH_LOGIN, HEALTH, OPENAPI, DOCS,
        /^\/api\/openapi\.json$/,
        /^\/scenario\//,
      ];
      const isPublic = publicPaths.some((re) => re.test(pathname));
      let actor: IAuthUser | null = null;
      if (!isPublic) {
        actor = authStore.resolveBearer(req.headers.authorization as string | undefined);
      }

      // ─── 2. /health ───
      if (HEALTH.test(pathname)) {
        if (method !== "GET") return write(res, 405, errorBody("notFound", "method not allowed", requestId));
        return write(res, 200, { ok: true, uptime: process.uptime(), env: app.env, requestId });
      }

      // ─── 3. /api/openapi.json ───
      if (OPENAPI.test(pathname)) {
        if (method !== "GET") return write(res, 405, errorBody("notFound", "method not allowed", requestId));
        return write(res, 200, openapiSpec);
      }

      // ─── 4. /api/docs ─── （内置简易 Swagger UI HTML）
      if (DOCS.test(pathname)) {
        if (method !== "GET") return write(res, 405, errorBody("notFound", "method not allowed", requestId));
        const html = docsHtml("/api/openapi.json");
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": String(Buffer.byteLength(html)) });
        return res.end(html);
      }

      // ─── 5. /api/auth/register ───
      if (AUTH_REGISTER.test(pathname) && method === "POST") {
        const body = await readJsonBody(req);
        const parsed = registerSchema.safeParse(body);
        if (!parsed.success) {
          const fields: Record<string, string[]> = {};
          for (const iss of parsed.error.issues) {
            const f = iss.path.join(".") || "body";
            (fields[f] ??= []).push(iss.message);
          }
          return write(res, 400, errorBody("validation", "字段校验失败", requestId, fields));
        }
        const r = authStore.register(parsed.data);
        if (!r.ok) return write(res, 409, errorBody("conflict", r.message, requestId));
        // 注册后自动登录：直接返回 token + user（扁平结构，跟 api 包资源端点一致）
        const session = authStore.login(parsed.data.username, parsed.data.password);
        const accessToken = session?.accessToken ?? authStore.login(parsed.data.username, parsed.data.password)?.accessToken ?? "no-token";
        const refreshToken = session?.refreshToken ?? "no-refresh";
        return write(res, 201, { token: accessToken, refreshToken, user: r.user });
      }

      // ─── 6. /api/auth/login ───
      if (AUTH_LOGIN.test(pathname) && method === "POST") {
        const body = await readJsonBody(req);
        const parsed = loginSchema.safeParse(body);
        if (!parsed.success) {
          const fields: Record<string, string[]> = {};
          for (const iss of parsed.error.issues) {
            const f = iss.path.join(".") || "body";
            (fields[f] ??= []).push(iss.message);
          }
          return write(res, 400, errorBody("validation", "字段校验失败", requestId, fields));
        }
        const session = authStore.login(parsed.data.username, parsed.data.password);
        if (!session) return write(res, 401, errorBody("auth", "用户名或密码错误", requestId));
        // 扁平结构：{ token, refreshToken, expiresIn, user }
        return write(res, 200, { token: session.accessToken, refreshToken: session.refreshToken, expiresIn: session.expiresIn, user: session.user });
      }

      // ─── 7. /api/auth/me ───
      if (AUTH_ME.test(pathname) && method === "GET") {
        if (!actor) return write(res, 401, errorBody("auth", "未登录", requestId));
        // 扁平结构：直接返回 user
        return write(res, 200, actor);
      }

      // ─── 8. /scenario/* ───
      const scenarioMatch = pathname.match(SCENARIO);
      if (scenarioMatch) {
        const kind = scenarioMatch[1]!;
        if (method !== "GET") return write(res, 405, errorBody("notFound", "method not allowed", requestId));
        if (kind === "empty") return write(res, 200, null);
        if (kind === "error500") {
          return write(res, 500, errorBody("server", "模拟服务异常", requestId));
        }
        if (kind === "slow") {
          await new Promise((r) => setTimeout(r, 2000));
          return write(res, 200, { ok: true, delayMs: 2000, requestId });
        }
      }

      // ─── 9. /api/* 透传给 api 包 ───
      if (pathname.startsWith("/api/")) {
        // 需要登录但没 Bearer → 401（openapi.json / docs 已在前面匹配过）
        if (!actor && !isPublic) {
          // 资源透传路由要求 Bearer
          if (pathname !== "/api/openapi.json" && pathname !== "/api/docs" && !AUTH_REGISTER.test(pathname) && !AUTH_LOGIN.test(pathname)) {
            return write(res, 401, errorBody("auth", "需要 Bearer Token", requestId));
          }
        }

        // Idempotency-Key（只对写方法生效）
        const idempotencyKey = req.headers["idempotency-key"] as string | undefined;
        const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
        if (isWrite && idempotencyKey) {
          const cached = authStore.checkIdempotency(idempotencyKey);
          if (cached.hit) {
            return write(res, cached.cached.status, cached.cached.body, { ...cached.cached.headers, "x-idempotent-replayed": "1" });
          }
        }

        // Node req → api.IHttpRequest
        const urlObj = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
        const body = await readJsonBody(req);
        const apiReq: IHttpRequest = {
          method: method as IHttpRequest["method"],
          path: pathname,
          query: Object.fromEntries(urlObj.searchParams.entries()),
          headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v[0] ?? "" : v ?? ""])),
          body,
          requestId,
          actor,
        };

        const apiResp: IHttpResponse = await app.api.handle(apiReq);
        const outHeaders: Headers = { ...(apiResp.headers ?? {}) };
        if (isWrite && idempotencyKey && apiResp.status >= 200 && apiResp.status < 500) {
          authStore.recordIdempotency(idempotencyKey, { status: apiResp.status, body: apiResp.body, headers: outHeaders });
          outHeaders["x-idempotent-replayed"] = "0";
        }
        return write(res, apiResp.status, apiResp.body, outHeaders);
      }

      // 404
      return write(res, 404, errorBody("notFound", `路径未找到：${pathname}`, requestId));
    } catch (err) {
      app.log.error("[server] 未捕获异常", err);
      return write(res, 500, errorBody("server", err instanceof Error ? err.message : "unknown", requestId));
    }
  });

  return server;
}

// ─── 内置简易 Swagger UI ───
export function docsHtml(specUrl: string): string {
  return `<!doctype html>
<html><head><meta charset="utf-8">
<title>Vibe Purchase API · Docs</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
<style>body{margin:0;padding:16px}.info{{margin-bottom:16px;font-size:13px;color:#666}}</style>
</head><body>
<div class="info">OpenAPI JSON: <a href="${specUrl}">${specUrl}</a></div>
<div id="swagger-ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:"${specUrl}",dom_id:"#swagger-ui",presets:[SwaggerUIBundle.presets.apis]})</script>
</body></html>`;
}

// 自启动由 apps/server/src/index.ts 统一处理 —— 这里不 listen
