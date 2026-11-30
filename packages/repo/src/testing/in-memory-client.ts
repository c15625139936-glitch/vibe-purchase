// src/testing/in-memory-client.ts · 实现 db-core.IDbClient 供 repo 单测使用
import type { IDbClient, IFilter, IQueryResult } from "@vibe-purchase/db-core";
import type { IAppError, TErrorKind, TResult } from "@vibe-purchase/types";

interface IStoreTable {
  rows: Map<string, Record<string, unknown>>;
  primaryKey: string;
  uniqueColumns: Set<string>;
  foreignKeys: Array<{ column: string; refTable: string; refColumn: string }>;
}

export class InMemoryClient implements IDbClient {
  private tables = new Map<string, IStoreTable>();

  registerTable(params: {
    tableName: string;
    primaryKey: string;
    uniqueColumns?: string[];
    foreignKeys?: Array<{ column: string; refTable: string; refColumn: string }>;
  }) {
    this.tables.set(params.tableName, {
      rows: new Map(),
      primaryKey: params.primaryKey,
      uniqueColumns: new Set(params.uniqueColumns ?? []),
      foreignKeys: params.foreignKeys ?? [],
    });
  }

  registerRows(tableName: string, rows: Record<string, unknown>[]) {
    let t = this.tables.get(tableName);
    if (!t) {
      t = { rows: new Map(), primaryKey: "id", uniqueColumns: new Set(), foreignKeys: [] };
      this.tables.set(tableName, t);
    }
    for (const r of rows) {
      const pk = (r[t.primaryKey] ?? crypto.randomUUID()) as string;
      t.rows.set(pk, { ...r, [t.primaryKey]: pk });
    }
  }

  getStore(): Map<string, IStoreTable> { return this.tables; }

  private matchRow(row: Record<string, unknown>, filter: IFilter): boolean {
    if ("and" in filter && filter.and) {
      return filter.and.every((f) => this.matchRow(row, f));
    }
    if ("or" in filter && filter.or) {
      return filter.or.some((f) => this.matchRow(row, f));
    }
    const { field, op, value } = filter as { field: string; op: string; value?: unknown };
    const v = row[field];
    switch (op) {
      case "eq": return v === value;
      case "ne": return v !== value;
      case "gt": return v !== null && v !== undefined && Number(v) > Number(value);
      case "gte": return v !== null && v !== undefined && Number(v) >= Number(value);
      case "lt": return v !== null && v !== undefined && Number(v) < Number(value);
      case "lte": return v !== null && v !== undefined && Number(v) <= Number(value);
      case "in": return Array.isArray(value) && value.includes(v);
      case "like": return typeof v === "string" && typeof value === "string"
        && v.toLowerCase().includes(value.toLowerCase());
      case "isNull": return v === null || v === undefined;
      case "isNotNull": return v !== null && v !== undefined;
      default: return false;
    }
  }

  private errorResult<T = never>(code: TErrorKind, message: string, status?: number): TResult<T> {
    const err: IAppError & { details?: { status?: number } } = {
      kind: code, code, message,
      details: status !== undefined ? { status } : undefined,
    };
    return { ok: false, error: err };
  }

  async select(table: string, filter?: IFilter) {
    const t = this.tables.get(table);
    if (!t) {
      const qr: IQueryResult = { rows: [], rowCount: 0 };
      return { ok: true, value: qr } as const;
    }
    let rows = [...t.rows.values()];
    if (filter) rows = rows.filter((r) => this.matchRow(r, filter));
    const qr: IQueryResult = { rows, rowCount: rows.length };
    return { ok: true, value: qr } as const;
  }

  async selectOne(table: string, filter?: IFilter) {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: null } as const;
    const row = [...t.rows.values()].find((r) => !filter || this.matchRow(r, filter));
    return { ok: true, value: row ?? null } as const;
  }

  async count(table: string, filter?: IFilter) {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 } as const;
    let n = 0;
    for (const r of t.rows.values()) {
      if (!filter || this.matchRow(r, filter)) n++;
    }
    return { ok: true, value: n } as const;
  }

  async insert(table: string, data: Record<string, unknown>) {
    let t = this.tables.get(table);
    if (!t) {
      t = { rows: new Map(), primaryKey: "id", uniqueColumns: new Set(), foreignKeys: [] };
      this.tables.set(table, t);
    }

    for (const col of t.uniqueColumns) {
      if (data[col] === undefined) continue;
      for (const r of t.rows.values()) {
        if (r[col] === data[col]) {
          return this.errorResult("conflict", `唯一键冲突：${col}=${data[col]}`, 409);
        }
      }
    }

    for (const fk of t.foreignKeys) {
      if (data[fk.column] === undefined || data[fk.column] === null) continue;
      const ref = this.tables.get(fk.refTable);
      if (!ref) continue;
      let found = false;
      for (const r of ref.rows.values()) {
        if (r[fk.refColumn] === data[fk.column]) { found = true; break; }
      }
      if (!found) {
        return this.errorResult("validation", `外键不存在：${fk.column}=${data[fk.column]}`, 400);
      }
    }

    const pk = (data[t.primaryKey] as string | undefined) ?? crypto.randomUUID();
    const full = { ...data, [t.primaryKey]: pk };
    t.rows.set(pk, full);
    return { ok: true, value: full } as const;
  }

  async update(table: string, filter: IFilter, data: Record<string, unknown>) {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 } as const;

    let affected = 0;
    for (const [id, row] of t.rows) {
      if (!this.matchRow(row, filter)) continue;

      for (const col of t.uniqueColumns) {
        if (data[col] === undefined || data[col] === row[col]) continue;
        for (const [oid, r] of t.rows) {
          if (oid === id) continue;
          if (r[col] === data[col]) {
            return this.errorResult("conflict", `唯一键冲突：${col}=${data[col]}`, 409);
          }
        }
      }

      for (const fk of t.foreignKeys) {
        const val = data[fk.column];
        if (val === undefined || val === null) continue;
        const ref = this.tables.get(fk.refTable);
        if (!ref) continue;
        let found = false;
        for (const r of ref.rows.values()) {
          if (r[fk.refColumn] === val) { found = true; break; }
        }
        if (!found) {
          return this.errorResult("validation", `外键不存在：${fk.column}=${val}`, 400);
        }
      }

      const merged = { ...row, ...data };
      t.rows.set(id, merged);
      affected++;
    }
    return { ok: true, value: affected } as const;
  }

  async remove(table: string, filter: IFilter) {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 } as const;

    const toDeleteIds: string[] = [];
    for (const [id, row] of t.rows) {
      if (this.matchRow(row, filter)) toDeleteIds.push(id);
    }

    for (const [otherName, other] of this.tables) {
      if (otherName === table) continue;
      for (const fk of other.foreignKeys) {
        if (fk.refTable !== table) continue;
        for (const r of other.rows.values()) {
          if (toDeleteIds.includes(String(r[fk.column]))) {
            return this.errorResult(
              "permission",
              `被其他表引用，不允许删除（${otherName}.${fk.column} 引用 ${table}.${fk.refColumn}）`,
              403,
            );
          }
        }
      }
    }

    let n = 0;
    for (const id of toDeleteIds) {
      if (t.rows.delete(id)) n++;
    }
    return { ok: true, value: n } as const;
  }

  async transaction<T>(fn: (tx: IDbClient) => Promise<T>) {
    try {
      const v = await fn(this as unknown as IDbClient);
      return { ok: true, value: v } as const;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return { ok: false, error: { kind: "server", code: "server", message: msg } } as const;
    }
  }
}
