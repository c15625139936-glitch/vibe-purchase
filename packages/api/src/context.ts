// context.ts · IAppContext 统一装配入口
import type { IDbClient } from "@vibe-purchase/db-core";
import type { ILogger } from "@vibe-purchase/log";
import { createLogger } from "@vibe-purchase/log";

export interface IAppContext {
  env: "dev" | "test" | "prod";
  log: ILogger;
  db: IDbClient;
  actor: unknown;              // 认证后用户对象；请求级覆盖
  requestId: string;
}

export interface ICreateContextOptions {
  env?: "dev" | "test" | "prod";
  log?: ILogger;
  db: IDbClient;
}

/** 应用级根 context（一个进程一个实例） */
export function createContext(opts: ICreateContextOptions): IAppContext {
  return {
    env: opts.env ?? "dev",
    log: opts.log ?? createLogger(),
    db: opts.db,
    actor: null,
    requestId: crypto.randomUUID(),
  };
}

/** 为单次请求派生 context（设置 actor / requestId / 临时 logger） */
export function withRequest(ctx: IAppContext, overrides: { actor?: unknown; requestId?: string }): IAppContext {
  return {
    ...ctx,
    actor: overrides.actor ?? ctx.actor,
    requestId: overrides.requestId ?? crypto.randomUUID(),
  };
}
