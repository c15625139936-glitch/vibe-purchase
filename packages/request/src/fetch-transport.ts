// fetch-transport.ts · 基于原生 fetch 的 transport
import type { IHttpTransport, IHttpRequest, IHttpResponse } from "./types.js";

export function createFetchTransport(): IHttpTransport {
  return {
    async request(req: IHttpRequest): Promise<IHttpResponse> {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Request-Id": req.requestId,
        ...(req.headers ?? {}),
      };

      // 如果已经有 body，不要再走 stringify（允许调用方传 string）
      let body: BodyInit | undefined;
      if (req.body !== undefined) {
        body = typeof req.body === "string"
          ? req.body
          : JSON.stringify(req.body);
      }

      const resp = await fetch(req.url, {
        method: req.method,
        headers,
        body,
        signal: req.signal,
      });

      const respHeaders: Record<string, string> = {};
      resp.headers.forEach((v, k) => { respHeaders[k.toLowerCase()] = v; });

      let data: unknown;
      const ct = respHeaders["content-type"] ?? "";
      if (ct.includes("application/json")) {
        try { data = await resp.json(); } catch { data = await resp.text(); }
      } else {
        data = await resp.text();
      }

      return {
        status: resp.status,
        headers: respHeaders,
        data,
        requestId: req.requestId,
      };
    },
  };
}
