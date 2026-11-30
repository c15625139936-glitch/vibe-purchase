// api.ts · createApi 主入口；action 矩阵；统一错误映射
import type { IHttpRequest, IHttpResponse, IRouteParams, TApiHandler, TMethod } from "./types.js";
import { matchRoute } from "./core/router.js";
import { ResourceRegistry } from "./core/resource.js";
import { buildDefaultHandlers, type IHandlerOptions } from "./core/handlers.js";
import { ApiError, apiErrors, mapToApiError } from "./errors.js";
import type { IAppContext } from "./context.js";
import type { IRepositories } from "@vibe-purchase/repo";
import type { IContractRepository } from "@vibe-purchase/repo";
import { handleContractSubmit, handleContractExport } from "./contract-actions.js";

export interface ICreateApiOptions {
  ctx: IAppContext;
  registry: ResourceRegistry;
  repos: Partial<IRepositories>;
}

export interface IApi {
  handle(req: IHttpRequest): Promise<IHttpResponse>;
}

function notFound(body: unknown): IHttpResponse {
  return { status: 404, body };
}

function methodNotAllowed(): IHttpResponse {
  return { status: 405, body: { kind: "notFound", message: "方法不允许" } };
}

/**
 * 把 repo map 按 URL resource 名挂好
 */
function buildRepoMap(repos: Partial<IRepositories>): Record<string, unknown> {
  return {
    suppliers: repos.supplier,
    "material-categories": repos.materialCategory,
    materials: repos.material,
    pricing: repos.pricing,
    contracts: repos.contract,
    "contract-items": repos.contractItem,
  };
}

/**
 * 统一创建 Api 实例
 */
export function createApi(opts: ICreateApiOptions): IApi {
  const repoMap = buildRepoMap(opts.repos);

  return {
    async handle(req) {
      const route = matchRoute(req.method, req.path);
      if (route === undefined) return notFound({ kind: "notFound", message: "路径必须以 /api/ 开头" });
      if (route === null) return notFound({ kind: "notFound", message: `路径不匹配：${req.path}` });

      const def = opts.registry.findByName(route.resource);
      if (!def) return notFound({ kind: "notFound", message: `未知资源：${route.resource}` });

      const repo = repoMap[route.resource] as unknown;
      if (!repo) {
        opts.ctx.log?.warn?.(`[api] repo 未挂载：${route.resource}`);
        return { status: 500, body: { kind: "server", message: "内部配置错误" } };
      }

      const actionKey = route.actionKey;
      const policy = def.policy;

      let handler: TApiHandler | undefined;

      // custom action（contracts/:id/submit / export）
      if (actionKey.startsWith("custom:")) {
        const action = actionKey.slice("custom:".length);
        // 默认 custom action 用 IContractRepository（只有 contract resource 注册了）
        if (route.resource === "contracts") {
          const contractRepo = repo as IContractRepository;
          if (action === "submit") handler = handleContractSubmit(contractRepo);
          else if (action === "export") handler = handleContractExport();
        }
        if (!handler) return { status: 404, body: { kind: "notFound", message: `未暴露动作：${route.resource}/${action}` } };
      } else {
        // REST 标准
        if (!policy.actions.includes(actionKey as never)) {
          return { status: 404, body: { kind: "notFound", message: `未暴露动作：${actionKey}` } };
        }
        const urlPath = `/api/${def.name}`;
        const hOpts: IHandlerOptions = {
          repo: repo as never,
          resource: def,
          urlPath,
        };
        const defaults = buildDefaultHandlers(hOpts);
        handler = defaults[actionKey];
      }

      if (!handler) return methodNotAllowed();

      const routeParams: IRouteParams = {
        resource: route.resource,
        id: route.id,
        action: route.action,
      };

      const ctx = {
        req,
        actor: opts.ctx.actor,
        db: opts.ctx.db,
        notFound: (msg?: string) => { throw apiErrors.notFound(msg); },
        forbidden: (msg?: string) => { throw apiErrors.forbidden(msg); },
      };

      try {
        const resp = await handler(ctx, routeParams);

        // dev 环境加 _meta（schema 片段）
        if (opts.ctx.env !== "prod") {
          if (resp.body && typeof resp.body === "object" && resp.status >= 200 && resp.status < 300) {
            resp.body = {
              ...(resp.body as Record<string, unknown>),
              _meta: {
                resource: def.name,
                tableName: def.tableName,
                action: actionKey,
                requestId: req.requestId ?? opts.ctx.requestId,
              },
            };
          }
        }

        return resp;
      } catch (err) {
        if (err instanceof ApiError) {
          return {
            status: err.status,
            headers: { "content-type": "application/json" },
            body: {
              kind: err.kind,
              code: err.code,
              message: err.message,
              details: err.details,
              requestId: req.requestId ?? opts.ctx.requestId,
            },
          };
        }
        const mapped = mapToApiError(err);
        return {
          status: mapped.status,
          headers: { "content-type": "application/json" },
          body: {
            kind: mapped.kind,
            code: mapped.code,
            message: mapped.message,
            requestId: req.requestId ?? opts.ctx.requestId,
          },
        };
      }
    },
  };
}
