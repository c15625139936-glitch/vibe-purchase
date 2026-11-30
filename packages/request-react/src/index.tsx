// request-react · QueryCache + useQuery + useMutation
import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode } from "react";
import type { IHttpClient } from "@vibe-purchase/request";

// ── types（内联，避免 types 依赖）──
type TErrorKind = "network" | "validation" | "auth" | "permission" | "notFound" | "conflict" | "server";
interface IAppError {
  kind: TErrorKind;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
interface ICacheEntry<T> {
  data: T;
  fetchedAt: number;
  refs: number; // 订阅者数量
  inflight?: Promise<T>;
  abort?: AbortController;
}

interface IQueryCache {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlMs?: number): void;
  has(key: string): boolean;
  invalidate(key: string): void;
  invalidatePrefix(prefix: string): void;
  isStale(key: string): boolean;
  // 内部：引用计数
  acquire(key: string): void;
  release(key: string): void;
  // 内部：in-flight 管理
  getInflight<T>(key: string): Promise<T> | undefined;
  setInflight<T>(key: string, p: Promise<T>, abort?: AbortController): void;
  clearInflight(key: string): void;
}

interface IUseQueryOptions<T> {
  ttlMs?: number;
  enabled?: boolean;
}

// ── QueryCache 实现 ──
export class QueryCache implements IQueryCache {
  private entries = new Map<string, ICacheEntry<unknown>>();
  private ttl = new Map<string, number>();
  private listeners = new Set<() => void>();

  subscribe(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { this.listeners.forEach((l) => l()); }

  get<T>(key: string): T | undefined {
    const e = this.entries.get(key);
    if (!e) return undefined;
    const ttl = this.ttl.get(key);
    if (ttl !== undefined && Date.now() - e.fetchedAt > ttl) return undefined;
    return e.data as T;
  }
  set<T>(key: string, value: T, ttlMs?: number) {
    const existing = this.entries.get(key);
    this.entries.set(key, {
      data: value,
      fetchedAt: Date.now(),
      refs: existing?.refs ?? 0,
    });
    if (ttlMs !== undefined) this.ttl.set(key, ttlMs);
    this.emit();
  }
  has(key: string): boolean { return this.entries.has(key); }
  invalidate(key: string) { this.entries.delete(key); this.ttl.delete(key); this.emit(); }
  invalidatePrefix(prefix: string) {
    for (const k of [...this.entries.keys()]) {
      if (k.startsWith(prefix)) { this.entries.delete(k); this.ttl.delete(k); }
    }
    this.emit();
  }
  isStale(key: string): boolean {
    const ttl = this.ttl.get(key);
    if (ttl === undefined) return false;
    const e = this.entries.get(key);
    if (!e) return true;
    return Date.now() - e.fetchedAt > ttl;
  }
  acquire(key: string) {
    const e = this.entries.get(key);
    if (e) e.refs++;
  }
  release(key: string) {
    const e = this.entries.get(key);
    if (!e) return;
    e.refs--;
    if (e.refs <= 0) {
      e.abort?.abort();
      this.entries.delete(key);
      this.ttl.delete(key);
    }
  }
  getInflight<T>(key: string): Promise<T> | undefined {
    return (this.entries.get(key)?.inflight as Promise<T> | undefined);
  }
  setInflight<T>(key: string, p: Promise<T>, abort?: AbortController) {
    const existing = this.entries.get(key);
    if (existing) { existing.inflight = p; existing.abort = abort; return; }
    // 自动创建 entry（首次 inflight 场景）
    this.entries.set(key, { data: undefined as unknown as T, fetchedAt: Date.now(), refs: 0, inflight: p, abort });
  }
  clearInflight(key: string) {
    const e = this.entries.get(key);
    if (e) { e.inflight = undefined; e.abort = undefined; }
  }
}

// ── Context ──
const CacheCtx = createContext<QueryCache | null>(null);
const HttpClientCtx = createContext<IHttpClient | null>(null);

export function QueryCacheProvider(props: { cache?: QueryCache; client?: IHttpClient; children: ReactNode }) {
  const cacheRef = useRef(props.cache ?? new QueryCache());
  return (
    <CacheCtx.Provider value={cacheRef.current}>
      <HttpClientCtx.Provider value={props.client ?? null}>
        {props.children}
      </HttpClientCtx.Provider>
    </CacheCtx.Provider>
  );
}

export function useQueryCache(): QueryCache {
  const c = useContext(CacheCtx);
  if (!c) throw new Error("useQueryCache 必须在 QueryCacheProvider 内");
  return c;
}
export function useHttpClient(): IHttpClient {
  const c = useContext(HttpClientCtx);
  if (!c) throw new Error("useHttpClient 必须在 QueryCacheProvider 内");
  return c;
}

// ── useQuery ──
export function useQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  opts?: IUseQueryOptions<T>,
) {
  const cache = useQueryCache();
  const [data, setData] = useState<T | undefined>(() => cache.get<T>(key));
  const [error, setError] = useState<IAppError | null>(null);
  const [loading, setLoading] = useState(data === undefined);

  useEffect(() => {
    if (opts?.enabled === false) return;

    cache.acquire(key);
    const unsub = cache.subscribe(() => {
      setData(cache.get<T>(key));
    });

    // TTL 命中 or 已有 inflight 复用
    const existing = cache.getInflight<T>(key);
    if (existing && data === undefined) {
      setLoading(true);
      existing.then(
        (v) => { setData(v); setLoading(false); },
        (e) => { setError(e); setLoading(false); },
      );
      return () => { unsub(); cache.release(key); };
    }

    if (data !== undefined && !cache.isStale(key)) {
      setLoading(false);
      return () => { unsub(); cache.release(key); };
    }

    setLoading(true);
    setError(null);
    const ac = new AbortController();
    const p = Promise.resolve().then(fetcher);
    cache.setInflight(key, p, ac);

    p.then((v) => {
      cache.set(key, v, opts?.ttlMs);
      cache.clearInflight(key);
      setLoading(false);
      setData(v);
    }).catch((e: unknown) => {
      cache.clearInflight(key);
      setLoading(false);
      setError(toAppError(e));
    });

    return () => { unsub(); cache.release(key); };
  }, [key]);

  const refetch = useCallback(() => {
    setLoading(true);
    cache.invalidate(key);
    Promise.resolve().then(fetcher).then(
      (v) => { cache.set(key, v, opts?.ttlMs); setData(v); setLoading(false); },
      (e) => { setError(toAppError(e)); setLoading(false); },
    );
  }, [key]);

  return { data, error, loading, refetch };
}

// ── useMutation ──
export interface IUseMutationOptions<T, R> {
  mutationFn: (arg: T) => Promise<R>;
  invalidates?: string[];
}
export function useMutation<T = void, R = unknown>(opts: IUseMutationOptions<T, R>) {
  const cache = useQueryCache();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<IAppError | null>(null);
  const lastAbort = useRef<AbortController | null>(null);

  const mutate = useCallback(async (arg: T): Promise<R> => {
    // 连点只让最后一次写状态
    if (lastAbort.current) lastAbort.current.abort();
    const ac = new AbortController();
    lastAbort.current = ac;

    setPending(true);
    setError(null);
    try {
      const result = await opts.mutationFn(arg);
      opts.invalidates?.forEach((p) => cache.invalidatePrefix(p));
      if (lastAbort.current === ac) setPending(false);
      return result;
    } catch (e) {
      const appErr = toAppError(e);
      if (lastAbort.current === ac) { setError(appErr); setPending(false); }
      throw appErr;
    }
  }, [opts.mutationFn]);

  return { mutate, pending, error };
}

// ── toAppError ──
export function toAppError(err: unknown): IAppError {
  if (err && typeof err === "object") {
    const e = err as { code?: string; message?: string; status?: number };
    const codeMap: Record<string, IAppError["code"]> = {
      400: "validation", 401: "auth", 403: "permission", 404: "notFound",
      409: "conflict", 408: "network", 429: "network",
      500: "server", 502: "server", 503: "server", 504: "server",
      network: "network", timeout: "network", validation: "validation",
      auth: "auth", permission: "permission", notFound: "notFound",
      conflict: "conflict", server: "server",
    };
    return {
      kind: (codeMap[e.code ?? String(e.status)] ?? "server") as TErrorKind,
      code: e.code ?? String(e.status ?? "server"),
      message: e.message ?? String(err),
      details: e.status !== undefined ? { status: e.status } : undefined,
    };
  }
  return { kind: "server" as const, code: "server", message: String(err) };
}

// ── 统一 re-export（类型别名）──
export type { ICacheEntry, IQueryCache, IUseQueryOptions };
