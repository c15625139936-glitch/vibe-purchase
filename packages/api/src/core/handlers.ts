// core/handlers.ts · 默认 CRUD 句柄 + 错误映射
import type { TApiHandler, IHandlerContext, IRouteParams, IHttpResponse } from "../types.js";
import type { IModelRepository } from "@vibe-purchase/repo";
import { ApiError, apiErrors, mapToApiError } from "../errors.js";
import { parseQueryString, applyResourcePolicy, type IListQuery } from "./query.js";
import type { IResourceDef } from "./resource.js";

/** 允许 repo 的通用方法签名 */
interface IGenericRepo {
  list(filter?: unknown, pagination?: { page?: number; pageSize?: number }): Promise<{ items: unknown[]; total: number }>;
  get(id: string): Promise<unknown | null>;
  create(data: Record<string, unknown>): Promise<unknown>;
  update(id: string, data: Record<string, unknown>): Promise<unknown | null>;
  remove(id: string): Promise<number>;
}

export interface IHandlerOptions {
  repo: IGenericRepo;
  resource: IResourceDef;
  /** URL path（用于 create 成功后拼 Location header） */
  urlPath: string;
}

function json(status: number, body: unknown, headers?: Record<string, string>): IHttpResponse {
  return { status, headers: { "content-type": "application/json", ...headers }, body };
}

export function handleList(opts: IHandlerOptions): TApiHandler {
  return async (ctx: IHandlerContext, _params: IRouteParams) => {
    const { repo, resource } = opts;
    const qs = parseQueryString(ctx.req.query);
    const policy = resource.policy;
    const q = applyResourcePolicy(qs, {
      maxLimit: policy.maxLimit,
      searchFields: policy.searchFields,
    });

    // 把 filters 转成 repo 能吃的 IFilterCondition（or/and）
    const filterConds: unknown[] = [];
    for (const [k, v] of Object.entries(qs.filters)) {
      filterConds.push({ field: k, op: "eq", value: v });
    }
    let filter: unknown = undefined;
    if (filterConds.length > 0) {
      filter = filterConds.length === 1 ? filterConds[0] : { and: filterConds };
    }
    if (q.keywordFilter) {
      filter = filter ? { and: [filter, q.keywordFilter] } : q.keywordFilter;
    }

    // sort 交给 handler 内部手动 sort（repo 的 list 不支持 sortDir）
    const page = Math.floor(q.offset / Math.max(1, q.pageSize)) + 1;
    const pageSize = q.pageSize;

    try {
      const { items, total } = await repo.list(filter as never, { page, pageSize });

      let sorted = items;
      if (q.sortField && q.sortDir) {
        const dir = q.sortDir === "desc" ? -1 : 1;
        sorted = [...sorted].sort((a, b) => {
          const av = (a as Record<string, unknown>)[q.sortField!];
          const bv = (b as Record<string, unknown>)[q.sortField!];
          if (av == null) return 1;
          if (bv == null) return -1;
          if (av < bv) return -1 * dir;
          if (av > bv) return 1 * dir;
          return 0;
        });
      }

      return json(200, { items: sorted, total });
    } catch (err) {
      throw mapToApiError(err);
    }
  };
}

export function handleGet(opts: IHandlerOptions): TApiHandler {
  return async (_ctx: IHandlerContext, params: IRouteParams) => {
    if (!params.id) throw apiErrors.badRequest("缺少资源 id");
    try {
      const item = await opts.repo.get(params.id);
      if (!item) throw apiErrors.notFound(`${opts.resource.name}#${params.id} 不存在`);
      return json(200, item);
    } catch (err) {
      throw mapToApiError(err);
    }
  };
}

export function handleCreate(opts: IHandlerOptions): TApiHandler {
  return async (ctx: IHandlerContext) => {
    const body = ctx.req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== "object") throw apiErrors.badRequest("body 必须是对象");

    // writable 字段过滤
    let payload: Record<string, unknown> = { ...body };
    const writable = opts.resource.policy.writable;
    if (writable && writable.length > 0) {
      payload = Object.fromEntries(Object.entries(payload).filter(([k]) => writable.includes(k)));
    }

    try {
      const created = await opts.repo.create(payload);
      const id = (created as Record<string, unknown>)?.id;
      const location = id ? `${opts.urlPath}/${id}` : opts.urlPath;
      return json(201, created, { location });
    } catch (err) {
      throw mapToApiError(err);
    }
  };
}

export function handleUpdate(opts: IHandlerOptions): TApiHandler {
  return async (ctx: IHandlerContext, params: IRouteParams) => {
    if (!params.id) throw apiErrors.badRequest("缺少资源 id");
    const body = ctx.req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== "object") throw apiErrors.badRequest("body 必须是对象");

    let patch: Record<string, unknown> = { ...body };
    const writable = opts.resource.policy.writable;
    if (writable && writable.length > 0) {
      patch = Object.fromEntries(Object.entries(patch).filter(([k]) => writable.includes(k)));
    }

    // 不允许前端传 id 覆盖
    delete patch.id;

    try {
      const item = await opts.repo.update(params.id, patch);
      if (!item) throw apiErrors.notFound(`${opts.resource.name}#${params.id} 不存在`);
      return json(200, item);
    } catch (err) {
      throw mapToApiError(err);
    }
  };
}

export function handleRemove(opts: IHandlerOptions): TApiHandler {
  return async (_ctx: IHandlerContext, params: IRouteParams) => {
    if (!params.id) throw apiErrors.badRequest("缺少资源 id");
    try {
      const n = await opts.repo.remove(params.id);
      if (n === 0) throw apiErrors.notFound(`${opts.resource.name}#${params.id} 不存在`);
      return { status: 204 };
    } catch (err) {
      throw mapToApiError(err);
    }
  };
}

/** 组装一组默认 CRUD handlers（只注册 policy.actions 里有的） */
export function buildDefaultHandlers(opts: IHandlerOptions): Record<string, TApiHandler> {
  const handlers: Record<string, TApiHandler> = {};
  const a = opts.resource.policy.actions;
  if (a.includes("list")) handlers.list = handleList(opts);
  if (a.includes("get")) handlers.get = handleGet(opts);
  if (a.includes("create")) handlers.create = handleCreate(opts);
  if (a.includes("update")) handlers.update = handleUpdate(opts);
  if (a.includes("remove")) handlers.remove = handleRemove(opts);
  return handlers;
}
