// src/store.ts · InMemoryStore — mock 的 CRUD 引擎（带 model 校验 + 完整错误码）
import { z } from "zod";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import { createSchema, updateSchema } from "@vibe-purchase/model-core";
import type { IFilter, IFilterOp } from "@vibe-purchase/db-core";
import type { TErrorKind } from "@vibe-purchase/types";

interface IStoreTable {
  rows: Map<string, Record<string, unknown>>;
  primaryKey: string;
  primaryKeyLogical: string;
  uniqueCols: Set<string>;          // snake_case
  fks: Array<{ col: string; refTable: string; refCol: string }>;
  createSchema?: z.ZodObject<Record<string, z.ZodTypeAny>>;
  updateSchema?: z.ZodObject<Record<string, z.ZodTypeAny>>;
}

export interface IMockError { code: TErrorKind; message: string; status: number; }
export type TResult<T> = { ok: true; value: T } | { ok: false; error: IMockError };

function snakeKeysToCamel(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = v;
  }
  return out;
}
function camelKeysToSnake(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = v;
  }
  return out;
}

// ─── IFilter 求值 ────────────────────────────────────────────────────────
function toFilterOp(filter: Record<string, unknown> | IFilter | undefined): IFilter | undefined {
  if (!filter) return undefined;
  if ("field" in filter && "op" in filter) return filter as IFilter;
  if ("and" in filter || "or" in filter) return filter as IFilter;
  // Record<string, unknown> → AND of eq
  const entries = Object.entries(filter);
  if (entries.length === 0) return undefined;
  if (entries.length === 1) {
    const [field, value] = entries[0]!;
    return { field, op: "eq", value } satisfies IFilter;
  }
  return { and: entries.map(([field, value]) => ({ field, op: "eq" as IFilterOp, value })) } satisfies IFilter;
}

function evalCondition(row: Record<string, unknown>, c: IFilter): boolean {
  if (!("field" in c)) return true;
  const cond = c as { field: string; op: IFilterOp; value?: unknown };
  const v = row[cond.field];
  switch (cond.op) {
    case "eq":    return v === cond.value;
    case "ne":    return v !== cond.value;
    case "gt":    return typeof v === "number" && typeof cond.value === "number" ? v > cond.value : String(v) > String(cond.value ?? "");
    case "gte":   return typeof v === "number" && typeof cond.value === "number" ? v >= cond.value : String(v) >= String(cond.value ?? "");
    case "lt":    return typeof v === "number" && typeof cond.value === "number" ? v < cond.value : String(v) < String(cond.value ?? "");
    case "lte":   return typeof v === "number" && typeof cond.value === "number" ? v <= cond.value : String(v) <= String(cond.value ?? "");
    case "in":    return Array.isArray(cond.value) && cond.value.includes(v);
    case "like":  return typeof v === "string" && typeof cond.value === "string" && v.includes(cond.value);
    case "isNull":    return v === null || v === undefined;
    case "isNotNull": return v !== null && v !== undefined;
    default: return true;
  }
}
function evalFilter(row: Record<string, unknown>, f: IFilter): boolean {
  if ("and" in f && f.and) return f.and.every((sub) => evalFilter(row, sub));
  if ("or" in f && f.or) return f.or.some((sub) => evalFilter(row, sub));
  return evalCondition(row, f);
}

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
      this.tables.set(m.tableName, {
        rows: new Map(),
        primaryKey: m.primaryKey,
        primaryKeyLogical: m.primaryKeyLogical,
        uniqueCols,
        fks,
        createSchema: createSchema(m),
        updateSchema: updateSchema(m),
      });
    }
  }

  /** 清空所有表 */
  clear(): void {
    for (const t of this.tables.values()) t.rows.clear();
  }

  getTableNames(): string[] { return [...this.tables.keys()]; }

  private error(code: TErrorKind, message: string, status: number): TResult<never> {
    return { ok: false, error: { code, message, status } };
  }

  // ─── insert ───────────────────────────────────────────────────────
  insert(table: string, data: Record<string, unknown>): TResult<Record<string, unknown>> {
    const t = this.tables.get(table);
    if (!t) return this.error("server", `表不存在：${table}`, 500);

    // 1) model 校验
    if (t.createSchema) {
      const camel = snakeKeysToCamel(data);
      const parsed = t.createSchema.safeParse(camel);
      if (!parsed.success) {
      const issues = parsed.error.issues.map((i: unknown) => {
        const x = i as { path: Array<unknown>; message: string };
        return `${x.path.join(".")}:${x.message}`;
      }).join("; ");
        return this.error("validation", `字段校验失败：${issues}`, 400);
      }
      Object.assign(data, camelKeysToSnake(parsed.data as Record<string, unknown>));
    }

    // 2) pk 已存在 → 409
    const pkVal = data[t.primaryKey];
    if (pkVal !== undefined && t.rows.has(String(pkVal))) {
      return this.error("conflict", `主键已存在：${t.primaryKey}=${pkVal}`, 409);
    }

    // 3) 唯一键冲突 → 409
    for (const col of t.uniqueCols) {
      if (data[col] === undefined || data[col] === null) continue;
      for (const r of t.rows.values()) {
        if (r[col] === data[col]) return this.error("conflict", `唯一键冲突：${col}`, 409);
      }
    }

    // 4) 外键不存在 → 400
    for (const fk of t.fks) {
      if (data[fk.col] == null) continue;
      const ref = this.tables.get(fk.refTable);
      if (!ref) continue;
      let found = false;
      for (const r of ref.rows.values()) { if (r[fk.refCol] === data[fk.col]) { found = true; break; } }
      if (!found) return this.error("validation", `外键不存在：${fk.col}`, 400);
    }

    const pk = (pkVal as string | undefined) ?? crypto.randomUUID();
    const row = { ...data, [t.primaryKey]: pk };
    t.rows.set(pk, row);
    return { ok: true, value: row };
  }

  // ─── select / selectOne / count ───────────────────────────────────
  select(table: string, filter?: Record<string, unknown> | IFilter): TResult<Record<string, unknown>[]> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: [] };
    const f = toFilterOp(filter);
    const rows = [...t.rows.values()];
    return { ok: true, value: f ? rows.filter((r) => evalFilter(r, f)) : rows };
  }

  selectOne(table: string, filter: Record<string, unknown> | IFilter): TResult<Record<string, unknown> | null> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: null };
    const f = toFilterOp(filter);
    const row = [...t.rows.values()].find((r) => !f || evalFilter(r, f));
    return { ok: true, value: row ?? null };
  }

  count(table: string, filter?: Record<string, unknown> | IFilter): TResult<number> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 };
    const f = toFilterOp(filter);
    let n = 0;
    for (const r of t.rows.values()) if (!f || evalFilter(r, f)) n++;
    return { ok: true, value: n };
  }

  // ─── update ────────────────────────────────────────────────────────
  update(table: string, filter: Record<string, unknown> | IFilter, patch: Record<string, unknown>): TResult<number> {
    const t = this.tables.get(table);
    if (!t) return { ok: true, value: 0 };

    const f = toFilterOp(filter);
    const matches: Array<[string, Record<string, unknown>]> = [];
    for (const [id, row] of t.rows) if (!f || evalFilter(row, f)) matches.push([id, row]);
    if (matches.length === 0) return this.error("notFound", `未找到可更新的记录`, 404);

    const updates: Array<[string, Record<string, unknown>]> = [];
    for (const [id, row] of matches) {
      if (t.updateSchema) {
        const rowCamel = snakeKeysToCamel(row);
        const patchCamel = snakeKeysToCamel(patch);
        const merged = { ...rowCamel, ...patchCamel, [t.primaryKeyLogical]: rowCamel[t.primaryKeyLogical] };
        const parsed = t.updateSchema.safeParse(merged);
        if (!parsed.success) {
        const issues = parsed.error.issues.map((i: unknown) => {
        const x = i as { path: Array<unknown>; message: string };
        return `${x.path.join(".")}:${x.message}`;
      }).join("; ");
          return this.error("validation", `字段校验失败：${issues}`, 400);
        }
        const finalSnake = camelKeysToSnake(parsed.data as Record<string, unknown>);
        const filteredSnake: Record<string, unknown> = {};
        for (const k of Object.keys(patch)) filteredSnake[k] = finalSnake[k];
        patch = filteredSnake;
      }

      for (const col of t.uniqueCols) {
        if (patch[col] === undefined || patch[col] === row[col]) continue;
        for (const [oid, r] of t.rows) {
          if (oid === id) continue;
          if (r[col] === patch[col]) return this.error("conflict", `唯一键冲突：${col}`, 409);
        }
      }
      updates.push([id, { ...row, ...patch }]);
    }

    for (const [id, merged] of updates) t.rows.set(id, merged);
    return { ok: true, value: updates.length };
  }

  // ─── remove ────────────────────────────────────────────────────────
  remove(table: string, filter: Record<string, unknown> | IFilter): TResult<number> {
    const t = this.tables.get(table);
    if (!t) return this.error("notFound", `表不存在：${table}`, 404);

    const f = toFilterOp(filter);
    const toDelIds: string[] = [];
    for (const [id, row] of t.rows) if (!f || evalFilter(row, f)) toDelIds.push(id);
    if (toDelIds.length === 0) return this.error("notFound", `未找到可删除的记录`, 404);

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
