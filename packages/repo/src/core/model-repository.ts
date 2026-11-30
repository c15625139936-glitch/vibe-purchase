// core/model-repository.ts · 通用 CRUD：list/get/create/update/remove
import type { ILogger } from "@vibe-purchase/log";
import type { IDbClient, IFilter } from "@vibe-purchase/db-core";
import { planQuery } from "@vibe-purchase/db-core";
import { fromRow, toRow, createSchema, updateSchema } from "@vibe-purchase/model-core";
import type { IResolvedModel } from "@vibe-purchase/model-core";

export interface IModelRepository<T> {
  list(filter?: IFilter, pagination?: { page?: number; pageSize?: number }): Promise<{ items: T[]; total: number }>;
  get(id: string): Promise<T | null>;
  create(data: Record<string, unknown>): Promise<T>;
  update(id: string, data: Record<string, unknown>): Promise<T | null>;
  remove(id: string): Promise<number>;
}

export interface ICreateRepositoryOptions {
  sortWhitelist?: string[];
  writableFields?: string[];
  readableFields?: string[];
  maxLimit?: number;
}

export interface ICreateModelRepositoryParams {
  model: IResolvedModel;
  client: IDbClient;
  logger?: ILogger;
  options?: ICreateRepositoryOptions;
}

export function createModelRepository<T = Record<string, unknown>>(
  params: ICreateModelRepositoryParams,
): IModelRepository<T> {
  const { model, client } = params;
  const sortWhitelist = new Set(params.options?.sortWhitelist ?? []);
  const writableFields = new Set(params.options?.writableFields);
  const readableFields = new Set(params.options?.readableFields);

  const createSchemaFn = createSchema(model);
  const updateSchemaFn = updateSchema(model);

  const idCol = model.columnsByLogical.get(model.primaryKeyLogical!)!;

  async function list(
    filter?: IFilter,
    pagination?: { page?: number; pageSize?: number },
  ): Promise<{ items: T[]; total: number }> {
    const p = planQuery({ filter, ...pagination });

    if (p.sortBy && sortWhitelist.size > 0 && !sortWhitelist.has(p.sortBy)) {
      throw new Error(`不允许排序字段：${p.sortBy}`);
    }

    const countRes = await client.count(model.tableName, filter);
    if (!countRes.ok) throw mapError(countRes.error!);
    const total = countRes.value;

    const rowsRes = await client.select(model.tableName, filter);
    if (!rowsRes.ok) throw mapError(rowsRes.error!);

    let rows = rowsRes.value.rows;
    if (p.sortBy) {
      const dir = p.sortOrder === "desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const av = a[p.sortBy!];
        const bv = b[p.sortBy!];
        if (av == null) return 1;
        if (bv == null) return -1;
        if (av < bv) return -1 * dir;
        if (av > bv) return 1 * dir;
        return 0;
      });
    }
    rows = rows.slice(p.offset, p.offset + p.limit);

    const items = rows.map((r) => fromRow(model, r)) as T[];
    return { items, total };
  }

  async function get(id: string): Promise<T | null> {
    const res = await client.selectOne(model.tableName, {
      field: model.primaryKeyLogical!,
      op: "eq",
      value: id,
    });
    if (!res.ok) throw mapError(res.error!);
    if (!res.value) return null;
    return fromRow(model, res.value) as T;
  }

  async function create(data: Record<string, unknown>): Promise<T> {
    const filtered = writableFields.size > 0 ? pickWritable(data) : { ...data };
    const parsed = createSchemaFn.parse(filtered);

    const now = new Date().toISOString();
    parsed.createdAt ??= now;
    parsed.updatedAt ??= now;

    const row = toRow(model, parsed);
    if (!row[model.primaryKey]) {
      row[model.primaryKey] = crypto.randomUUID();
    }

    const res = await client.insert(model.tableName, row);
    if (!res.ok) throw mapError(res.error!);

    const full = await get(res.value[idCol.name] as string);
    if (!full) throw new Error("insert 后查不到自己");
    return full;
  }

  async function update(id: string, data: Record<string, unknown>): Promise<T | null> {
    const existing = await get(id);
    if (!existing) return null;

    const filtered = writableFields.size > 0 ? pickWritable(data) : { ...data };
    const parsed = updateSchemaFn.parse({ ...filtered, id });

    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    for (const [k, v] of Object.entries(parsed)) {
      if (v !== undefined && k !== model.primaryKeyLogical) {
        const col = model.columnsByLogical.get(k);
        if (col && !col.virtual) patch[col.name] = v;
      }
    }

    const res = await client.update(model.tableName, {
      field: model.primaryKeyLogical!, op: "eq", value: id,
    }, patch);
    if (!res.ok) throw mapError(res.error!);

    return get(id);
  }

  async function remove(id: string): Promise<number> {
    const res = await client.remove(model.tableName, {
      field: model.primaryKeyLogical!, op: "eq", value: id,
    });
    if (!res.ok) throw mapError(res.error!);
    return res.value;
  }

  function pickWritable(data: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (writableFields.has(k)) out[k] = v;
    }
    return out;
  }

  function mapError(err: { kind?: string; code?: string; message: string; status?: number; details?: unknown }): Error {
    const e = new Error(err.message);
    (e as { code?: string; status?: number }).code = err.code ?? err.kind;
    (e as { code?: string; status?: number }).status = err.status
      ?? (err.details && typeof err.details === "object" && "status" in err.details ? (err.details as { status: number }).status : undefined);
    return e;
  }

  return { list, get, create, update, remove };
}
