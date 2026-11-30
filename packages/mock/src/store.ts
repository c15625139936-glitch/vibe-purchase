// src/store.ts · InMemoryStore — mock 的 CRUD 引擎
import type { IResolvedModel } from "@vibe-purchase/model-core";
import type { IAppError, TErrorKind } from "@vibe-purchase/types";

interface IStoreTable {
  rows: Map<string, Record<string, unknown>>;
  primaryKey: string;
  uniqueCols: Set<string>;
  fks: Array<{ col: string; refTable: string; refCol: string }>;
}

export interface IMockError { code: TErrorKind; message: string; status: number; }
export type TResult<T> = { ok: true; value: T } | { ok: false; error: IMockError };

export class InMemoryStore {
  private tables = new Map<string, IStoreTable>();

  constructor(models: IResolvedModel[]) {
    for (const m of models) {
      const uniqueCols = new Set<string>();
      const fks: Array<{ col: string; refTable: string; refCol: string }> = [];
      for (const col of m.columnsByLogical.values()) {
        if (col.unique) uniqueCols.add(col.name);
        if (col.references) fks.push({ col: col.name, refTable: col.references.table, refCol: col.references.column });
      }
      this.tables.set(m.tableName, { rows: new Map(), primaryKey: m.primaryKey, uniqueCols, fks });
    }
  }

  getTableNames() { return [...this.tables.keys()]; }

  private error(code: TErrorKind, message: string, status: number) {
    return { ok: false, error: { code, message, status } } as const;
  }

  private match(row: Record<string, unknown>, filter?: Record<string, unknown>): boolean {
    if (!filter) return true;
    for (const [k, v] of Object.entries(filter)) {
      if (row[k] !== v) return false;
    }
    return true;
  }

  insert(table: string, data: Record<string, unknown>): TResult<Record<string, unknown>> {
    const t = this.tables.get(table);
    if (!t) return this.error("server", `表不存在：${table}`, 500);

    for (const col of t.uniqueCols) {
      if (data[col] === undefined) continue;
      for (const r of t.rows.values()) {
        if (r[col] === data[col]) return this.error("conflict", `唯一键冲突：${col}`, 409);
      }
    }
    for (const fk of t.fks) {
      if (data[fk.col] == null) continue;
      const ref = this.tables.get(fk.refTable);
      if (!ref) continue;
      let found = false;
      for (const r of ref.rows.values()) { if (r[fk.refCol] === data[fk.col]) { found = true; break; } }
      if (!found) return this.error("validation", `外键不存在：${fk.col}`, 400);
    }

    const pk = (data[t.primaryKey] as string | undefined) ?? crypto.randomUUID();
    const row = { ...data, [t.primaryKey]: pk };
    t.rows.set(pk, row);
    return { ok: true, value: row };
  }

  select(table: string, filter?: Record<string, unknown>): TResult<Record<string, unknown>[]> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: [] };
    const rows = [...t.rows.values()].filter((r) => this.match(r, filter));
    return { ok: true, value: rows };
  }

  selectOne(table: string, filter: Record<string, unknown>): TResult<Record<string, unknown> | null> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: null };
    const row = [...t.rows.values()].find((r) => this.match(r, filter));
    return { ok: true, value: row ?? null };
  }

  count(table: string, filter?: Record<string, unknown>): TResult<number> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 };
    let n = 0;
    for (const r of t.rows.values()) if (this.match(r, filter)) n++;
    return { ok: true, value: n };
  }

  update(table: string, filter: Record<string, unknown>, patch: Record<string, unknown>): TResult<number> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 };

    let n = 0;
    for (const [id, row] of t.rows) {
      if (!this.match(row, filter)) continue;
      for (const col of t.uniqueCols) {
        if (patch[col] === undefined || patch[col] === row[col]) continue;
        for (const [oid, r] of t.rows) {
          if (oid === id) continue;
          if (r[col] === patch[col]) return this.error("conflict", `唯一键冲突：${col}`, 409);
        }
      }
      t.rows.set(id, { ...row, ...patch });
      n++;
    }
    return { ok: true, value: n };
  }

  remove(table: string, filter: Record<string, unknown>): TResult<number> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 };

    const toDelIds: string[] = [];
    for (const [id, row] of t.rows) if (this.match(row, filter)) toDelIds.push(id);

    for (const [otherName, other] of this.tables) {
      if (otherName === table) continue;
      for (const fk of other.fks) {
        if (fk.refTable !== table) continue;
        for (const r of other.rows.values()) {
          if (toDelIds.includes(String(r[fk.col]))) {
            return this.error("permission", `被引用无法删除（${otherName}.${fk.col}）`, 403);
          }
        }
      }
    }

    let n = 0;
    for (const id of toDelIds) if (t.rows.delete(id)) n++;
    return { ok: true, value: n };
  }
}
