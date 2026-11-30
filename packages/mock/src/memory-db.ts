// src/memory-db.ts · 实现 db-core.IDbClient
import type { IDbClient, IFilter, IQueryResult } from "@vibe-purchase/db-core";
import type { TResult, IAppError, TErrorKind } from "@vibe-purchase/types";
import { InMemoryStore } from "./store.js";

function filterToObj(f?: IFilter): Record<string, unknown> | undefined {
  if (!f) return undefined;
  if ("field" in f) return { [f.field]: f.value };
  if ("and" in f && f.and) {
    const out: Record<string, unknown> = {};
    for (const sub of f.and) Object.assign(out, filterToObj(sub));
    return out;
  }
  return undefined;
}

function fail<T>(code: TErrorKind, message: string, status?: number): TResult<T> {
  const e: IAppError & { details?: { status?: number } } = {
    kind: code, code, message,
    details: status !== undefined ? { status } : undefined,
  };
  return { ok: false, error: e };
}

export class MemoryDbClient implements IDbClient {
  constructor(public store: InMemoryStore) {}

  async select(table: string, filter?: IFilter): Promise<TResult<IQueryResult>> {
    const res = this.store.select(table, filterToObj(filter));
    if (!res.ok) return fail(res.error.code, res.error.message, res.error.status);
    return { ok: true, value: { rows: res.value, rowCount: res.value.length } };
  }

  async selectOne(table: string, filter?: IFilter): Promise<TResult<Record<string, unknown> | null>> {
    const res = this.store.selectOne(table, filterToObj(filter) ?? {});
    if (!res.ok) return fail(res.error.code, res.error.message, res.error.status);
    return { ok: true, value: res.value };
  }

  async count(table: string, filter?: IFilter): Promise<TResult<number>> {
    const res = this.store.count(table, filterToObj(filter));
    if (!res.ok) return fail(res.error.code, res.error.message, res.error.status);
    return { ok: true, value: res.value };
  }

  async insert(table: string, data: Record<string, unknown>): Promise<TResult<Record<string, unknown>>> {
    const res = this.store.insert(table, data);
    if (!res.ok) return fail(res.error.code, res.error.message, res.error.status);
    return { ok: true, value: res.value };
  }

  async update(table: string, filter: IFilter, data: Record<string, unknown>): Promise<TResult<number>> {
    const res = this.store.update(table, filterToObj(filter) ?? {}, data);
    if (!res.ok) return fail(res.error.code, res.error.message, res.error.status);
    return { ok: true, value: res.value };
  }

  async remove(table: string, filter: IFilter): Promise<TResult<number>> {
    const res = this.store.remove(table, filterToObj(filter) ?? {});
    if (!res.ok) return fail(res.error.code, res.error.message, res.error.status);
    return { ok: true, value: res.value };
  }

  async transaction<T>(fn: (tx: IDbClient) => Promise<T>): Promise<TResult<T>> {
    try {
      return { ok: true, value: await fn(this) };
    } catch (e) {
      return fail<T>("server", e instanceof Error ? e.message : String(e));
    }
  }
}
