// ProcurementHooksProvider.tsx · React 树装配
// QueryCacheProvider → AuthProvider → 自定义 ProcurementCtx 暴露所有 hooks
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { QueryCache, QueryCacheProvider } from "@vibe-purchase/request-react";
import { createProcurementHooks, type IProcurementHooks } from "./procurement-hooks.js";
import { AuthProvider } from "./AuthProvider.js";
import type { IHttpClient } from "@vibe-purchase/request";

interface IProcurementCtx {
  hooks: IProcurementHooks;
  http: IHttpClient;
}

const ProcurementCtx = createContext<IProcurementCtx | null>(null);

export function ProcurementHooksProvider(props: {
  http: IHttpClient;
  /** 自定义 token store（测试用） */
  tokenStore?: import("./AuthProvider.js").ITokenStore;
  children: ReactNode;
}) {
  const hooks = useMemo(() => createProcurementHooks(props.http), [props.http]);
  const cache = useMemo(() => new QueryCache(), []);

  const ctxValue = useMemo<IProcurementCtx>(() => ({ hooks, http: props.http }), [hooks, props.http]);

  return (
    <QueryCacheProvider cache={cache} client={props.http}>
      <AuthProvider http={props.http} tokenStore={props.tokenStore}>
        <ProcurementCtx.Provider value={ctxValue}>
          {props.children}
        </ProcurementCtx.Provider>
      </AuthProvider>
    </QueryCacheProvider>
  );
}

export function useProcurement(): IProcurementCtx {
  const c = useContext(ProcurementCtx);
  if (!c) throw new Error("useProcurement 必须在 ProcurementHooksProvider 内");
  return c;
}
