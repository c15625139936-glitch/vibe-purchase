// core/router.ts · 纯函数：path + method → route params
import type { TMethod, IRouteParams } from "../types.js";

// 匹配 /api/:resource[/:id[/:action]]
// id 可以是 uuid、字母数字、短横线组合
const ROUTE_RE = /^\/api\/([a-z][a-z0-9-]*)(?:\/([a-zA-Z0-9_-]+))?(?:\/([a-z][a-z0-9-]+))?$/i;

export interface IMatchedRoute {
  resource: string;    // URL 名
  id?: string;
  action?: string;
  actionKey: string;   // list / get / create / update / remove / custom
}

/**
 * 解析 method + path，返回 actionKey。
 * 找不到 resource（空）返回 undefined，resource 不匹配返回 null。
 */
export function matchRoute(method: TMethod, path: string): IMatchedRoute | null | undefined {
  if (!path.startsWith("/api/")) return undefined;

  const m = path.match(ROUTE_RE);
  if (!m) return null;
  const [, resource, id, action] = m;
  if (!resource) return null;
  const params: IMatchedRoute = { resource, id, action, actionKey: "list" };

  // 先判 custom action（/contracts/:id/submit）
  if (id && action) {
    params.actionKey = `custom:${action}`;
    return params;
  }

  // 再判 REST 标准
  switch (method) {
    case "GET":
      params.actionKey = id ? "get" : "list";
      break;
    case "POST":
      params.actionKey = "create";
      break;
    case "PUT":
    case "PATCH":
      params.actionKey = "update";
      break;
    case "DELETE":
      params.actionKey = "remove";
      break;
  }

  return params;
}

export function actionKeyToPolicyAction(key: string): string | undefined {
  if (key.startsWith("custom:")) return key.slice("custom:".length);
  return key; // list/get/create/update/remove 直接对应 policy.actions
}
